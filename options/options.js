(function () {
  'use strict';

  const { DEFAULT_PORT, EXPECTED_SKELETON_VERSION, getPort, setPort } = window.Tentacle;
  const DEFAULT_COLOR = '#6B4C9A';
  const IS_FIREFOX = location.protocol === 'moz-extension:';

  const byId = (id) => document.getElementById(id);
  const SOURCE_LABELS = {
    live: 'live from Hammerspoon',
    cache: 'cached copy of the last good response',
    none: 'nothing (pages show a dead tentacle)',
  };

  /** Button count for one surface: the live config's list, or the shipped seed when the surface is missing from the response. */
  function buttonCount(def, config) {
    const served = config && config.surfaces && config.surfaces[def.id];
    return served && Array.isArray(served.buttons) ? served.buttons.length : def.seed.length;
  }

  function renderList(container, items, emptyText) {
    container.textContent = '';
    if (items.length === 0) {
      container.textContent = emptyText;
      return;
    }
    const ul = document.createElement('ul');
    ul.className = 'errors';
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item;
      ul.appendChild(li);
    }
    container.appendChild(ul);
  }

  /** Ask the service worker to fetch the config and show what came back. */
  async function refresh() {
    byId('status-server').textContent = 'checking…';
    const result = await chrome.runtime.sendMessage({ type: 'tentacle:fetch-config' });
    const where = `127.0.0.1:${result.port}`;
    const response = result.response;
    const config = response && response.config;

    const serverEl = byId('status-server');
    serverEl.textContent = result.source === 'live' ? `reachable on ${where}` : `unreachable on ${where} (${result.error || 'no config yet'})`;
    if (result.source !== 'live' && IS_FIREFOX) {
      // Two Firefox-only causes look identical from here: a skeleton older
      // than 3 omits the CORS header for moz-extension:// origins, and
      // Firefox treats the 127.0.0.1 host permission as opt-in.
      const hint = document.createElement('span');
      hint.className = 'warning';
      hint.textContent = ' Firefox needs skeleton version 3 or later (re-run /onboard\'s skeleton install) and the 127.0.0.1 permission allowed on Tentacle\'s Permissions tab in about:addons.';
      serverEl.appendChild(hint);
    }
    byId('status-source').textContent = SOURCE_LABELS[result.source] || result.source;
    byId('status-path').textContent = (response && response.config_path) || 'unknown';
    byId('status-fetched').textContent = result.fetchedAt ? new Date(result.fetchedAt).toLocaleString() : 'never';

    const skeletonEl = byId('status-skeleton');
    if (response && response.skeleton_version) {
      skeletonEl.textContent = response.skeleton_version;
      if (response.skeleton_version !== EXPECTED_SKELETON_VERSION) {
        const warning = document.createElement('span');
        warning.className = 'warning';
        warning.textContent = ` (extension expects ${EXPECTED_SKELETON_VERSION}; re-run /onboard's skeleton install)`;
        skeletonEl.appendChild(warning);
      }
    } else {
      skeletonEl.textContent = 'unknown';
    }

    renderList(byId('status-errors'), (response && response.errors) || [], 'none');

    const countsEl = byId('status-counts');
    countsEl.textContent = '';
    const countsList = document.createElement('ul');
    countsList.className = 'errors';
    for (const def of Object.values(window.Tentacle.surfaces)) {
      const li = document.createElement('li');
      li.textContent = `${def.id}: ${buttonCount(def, config)}`;
      countsList.appendChild(li);
    }
    countsEl.appendChild(countsList);

    renderList(byId('status-overrides'), (response && response.overrides) || [], response ? 'none' : 'unknown');

    const color = (config && config.color) || DEFAULT_COLOR;
    byId('color-swatch').style.background = color;
    if (response && response.config_path) {
      byId('config-path').textContent = response.config_path;
    }
  }

  /** Build the static per-surface documentation from the Tentacle.surfaces registry, grouped by site. Runs once; unrelated to the live fetch. */
  function renderSurfaceDocs() {
    const bySite = new Map();
    for (const def of Object.values(window.Tentacle.surfaces)) {
      if (!bySite.has(def.site)) bySite.set(def.site, []);
      bySite.get(def.site).push(def);
    }

    const container = byId('surfaces');
    container.textContent = '';
    for (const [site, defs] of bySite) {
      const group = document.createElement('div');
      group.className = 'site-group';

      const heading = document.createElement('h3');
      heading.textContent = site;
      group.appendChild(heading);

      for (const def of defs) {
        const el = document.createElement('div');
        el.className = 'surface';

        const title = document.createElement('h4');
        title.textContent = def.label;
        el.appendChild(title);

        const description = document.createElement('p');
        description.textContent = def.description;
        el.appendChild(description);

        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Placement, context, example URL';
        details.appendChild(summary);

        const dl = document.createElement('dl');

        const placementDt = document.createElement('dt');
        placementDt.textContent = 'Placement';
        const placementDd = document.createElement('dd');
        placementDd.textContent = def.placement;
        dl.appendChild(placementDt);
        dl.appendChild(placementDd);

        const contextDt = document.createElement('dt');
        contextDt.textContent = 'url';
        const contextDd = document.createElement('dd');
        contextDd.textContent = def.context.url;
        dl.appendChild(contextDt);
        dl.appendChild(contextDd);

        const varsDt = document.createElement('dt');
        varsDt.textContent = 'Variables';
        const varsDd = document.createElement('dd');
        const varNames = Object.keys(def.context.variables);
        if (varNames.length === 0) {
          varsDd.textContent = 'none';
        } else {
          const ul = document.createElement('ul');
          ul.className = 'variables';
          for (const name of varNames) {
            const li = document.createElement('li');
            const code = document.createElement('code');
            code.textContent = name;
            li.appendChild(code);
            li.append(`: ${def.context.variables[name]}`);
            ul.appendChild(li);
          }
          varsDd.appendChild(ul);
        }
        dl.appendChild(varsDt);
        dl.appendChild(varsDd);

        const exampleDt = document.createElement('dt');
        exampleDt.textContent = 'Example URL';
        const exampleDd = document.createElement('dd');
        const exampleCode = document.createElement('code');
        exampleCode.textContent = def.exampleUrl;
        exampleDd.appendChild(exampleCode);
        dl.appendChild(exampleDt);
        dl.appendChild(exampleDd);

        details.appendChild(dl);
        el.appendChild(details);
        group.appendChild(el);
      }

      container.appendChild(group);
    }
  }

  function flash(text) {
    byId('port-status').textContent = text;
    setTimeout(() => { byId('port-status').textContent = ''; }, 4000);
  }

  byId('refetch').addEventListener('click', refresh);

  byId('save-port').addEventListener('click', async () => {
    const value = Number(byId('port').value);
    await setPort(value);
    byId('port').value = await getPort();
    flash('Saved.');
    refresh();
  });

  byId('reset-port').addEventListener('click', async () => {
    await setPort(null);
    byId('port').value = DEFAULT_PORT;
    flash('Using default port.');
    refresh();
  });

  getPort().then((port) => { byId('port').value = port; });
  renderSurfaceDocs();
  refresh();
})();
