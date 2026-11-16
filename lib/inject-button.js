(function () {
  'use strict';

  const root = (typeof window !== 'undefined') ? window : globalThis;
  root.Tentacle = root.Tentacle || {};

  const STYLE_ID = 'tentacle-style';
  const BTN_CLASS = 'tentacle-btn';
  const ENDPOINT = 'hammerspoon://tentacle';
  const DEFAULT_COLOR = '#6B4C9A';
  const GREY = '#8B949E';
  const GREY_HOVER = '#6E7781';
  const RESERVED_PARAMS = new Set(['surface', 'action', 'url', 'input']);
  const STALE_TITLE = "Tentacle can't reach Hammerspoon, showing last known config";
  const DEAD_TITLE = "Tentacle can't reach Hammerspoon and has no saved config. Click to open Tentacle settings.";

  function ensureStyle(color, hover) {
    const existing = document.getElementById(STYLE_ID);
    if (existing) {
      existing.dataset.color = color;
      existing.dataset.hover = hover;
      existing.textContent = styleText(color, hover);
      return;
    }
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.dataset.color = color;
    s.dataset.hover = hover;
    s.textContent = styleText(color, hover);
    document.head.appendChild(s);
  }

  function styleText(color, hover) {
    return `
    .${BTN_CLASS} {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      background: ${color};
      color: #FFFFFF !important;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      line-height: 20px;
      text-decoration: none !important;
      transition: background 0.15s ease;
      cursor: pointer;
    }
    .${BTN_CLASS}:hover {
      background: ${hover};
    }
    .tentacle-stale .${BTN_CLASS} {
      background: ${GREY};
    }
    .tentacle-stale .${BTN_CLASS}:hover {
      background: ${GREY_HOVER};
    }
    .tentacle-dead {
      background: ${GREY};
      justify-content: center;
    }
    .tentacle-dead:hover {
      background: ${GREY_HOVER};
    }
    .tentacle-dropdown {
      position: relative;
      display: inline-flex;
    }
    .tentacle-trigger {
      width: 56px;
      height: 32px;
      padding: 0 8px;
      justify-content: space-between;
      gap: 2px;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
    }
    .tentacle-trigger:hover {
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.18);
    }
    .tentacle-caret {
      flex-shrink: 0;
      opacity: 0.9;
    }
    .tentacle-menu {
      position: absolute;
      top: 100%;
      right: 0;
      margin-top: 4px;
      background: #FFFFFF;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 6px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 9999;
      min-width: 140px;
      padding: 4px 0;
    }
    .tentacle-menu-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      color: #1F2328 !important;
      text-decoration: none !important;
      font-size: 13px;
      line-height: 1.4;
    }
    .tentacle-menu-item:hover {
      background: rgba(0, 0, 0, 0.05);
    }
    .tentacle-menu-prompt-wrap {
      position: relative;
    }
    .tentacle-menu-prompt-popover {
      position: absolute;
      top: 0;
      right: calc(100% + 6px);
      width: 280px;
      background: #FFFFFF;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 6px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10000;
      padding: 12px;
    }
    .tentacle-menu-prompt-heading {
      font-size: 12px;
      font-weight: 600;
      color: #1F2328;
      margin-bottom: 8px;
    }
    .tentacle-menu-prompt-input {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 4px;
      padding: 6px 8px;
      font: inherit;
      font-family: inherit;
      font-size: 12px;
      line-height: 1.4;
      outline: none;
      background: #FFFFFF;
      color: #1F2328;
      resize: vertical;
      min-height: 70px;
    }
    .tentacle-menu-prompt-input:focus {
      border-color: ${color};
      box-shadow: 0 0 0 2px ${color}26;
    }
    .tentacle-menu-prompt-actions {
      display: flex;
      justify-content: flex-end;
      gap: 6px;
      margin-top: 8px;
    }
    .tentacle-menu-prompt-cancel {
      background: #f6f8fa;
      color: #1F2328;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 5px;
      padding: 4px 10px;
      font-size: 12px;
      cursor: pointer;
    }
    .tentacle-menu-prompt-cancel:hover {
      background: #eaeef2;
    }
    .tentacle-menu-prompt-send {
      background: ${color};
      color: #FFFFFF;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 5px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .tentacle-menu-prompt-send:hover {
      background: ${hover};
    }
  `;
  }

  /** Darken a hex color slightly for hover states. Non-hex input is returned untouched. */
  function deriveHover(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    let r = ((n >> 16) & 0xff) / 255;
    let g = ((n >> 8) & 0xff) / 255;
    let b = (n & 0xff) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }

    const newL = Math.max(0, l - 0.08);
    const hueToRgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let r2, g2, b2;
    if (s === 0) {
      r2 = g2 = b2 = newL;
    } else {
      const q = newL < 0.5 ? newL * (1 + s) : newL + s - newL * s;
      const p = 2 * newL - q;
      r2 = hueToRgb(p, q, h + 1 / 3);
      g2 = hueToRgb(p, q, h);
      b2 = hueToRgb(p, q, h - 1 / 3);
    }
    const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
    return `#${toHex(r2)}${toHex(g2)}${toHex(b2)}`;
  }

  /**
   * Build the hammerspoon://tentacle URL for one click. `context` is the
   * surface's `{ url, vars }` for the current page; `input` is what the user
   * typed into an input-style button, if any. Extracted variables ride along
   * as extra params but never overwrite the four reserved ones.
   */
  function buildLink(surfaceId, action, context, input) {
    const params = new URLSearchParams({ surface: surfaceId, action, url: context.url });
    if (typeof input === 'string' && input.trim()) {
      params.set('input', input.trim());
    }
    for (const [name, value] of Object.entries(context.vars || {})) {
      if (RESERVED_PARAMS.has(name)) {
        console.warn(`[tentacle:${surfaceId}] extract() tried to set reserved param`, name);
        continue;
      }
      if (value === undefined || value === null || value === '') continue;
      params.set(name, String(value));
    }
    return `${ENDPOINT}?${params.toString()}`;
  }

  /** The surface's context URL and variables for the current page; a throwing surface degrades to location.href and no variables. */
  function pageContext(def, tag) {
    let url = location.href;
    let vars = {};
    try {
      url = def.url() || location.href;
    } catch (e) {
      console.warn(tag, 'url() threw:', e);
    }
    try {
      vars = def.extract() || {};
    } catch (e) {
      console.warn(tag, 'extract() threw:', e);
    }
    return { url, vars };
  }

  /**
   * Ask the service worker for the config. Never throws. A content script
   * orphaned by an extension reload reports `{ source: 'orphaned' }` so the
   * caller can retire itself instead of rendering a dead tentacle next to the
   * fresh script's buttons.
   */
  async function requestConfig() {
    try {
      const result = await chrome.runtime.sendMessage({ type: 'tentacle:fetch-config' });
      return result || { source: 'none', error: 'no response from service worker' };
    } catch (e) {
      if (!chrome.runtime || !chrome.runtime.id) return { source: 'orphaned', error: String(e) };
      return { source: 'none', error: String(e.message || e) };
    }
  }

  function findAnchor(tag, strategies) {
    for (let i = 0; i < strategies.length; i++) {
      try {
        const el = strategies[i]();
        if (el) {
          console.log(tag, 'anchor found via strategy', i, el);
          return el;
        }
      } catch (e) {
        console.warn(tag, 'strategy threw:', e);
      }
    }
    console.debug(tag, 'no anchor matched any strategy');
    return null;
  }

  function buildButton({ text, action }, href) {
    const a = document.createElement('a');
    a.className = BTN_CLASS;
    a.href = href;
    a.title = `${text} via Tentacle (action=${action})`;
    a.textContent = text;
    return a;
  }

  function buildDeadButton() {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `${BTN_CLASS} tentacle-trigger tentacle-dead`;
    b.title = DEAD_TITLE;
    b.innerHTML = root.Tentacle.ICONS.tentacle;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.sendMessage({ type: 'tentacle:open-options' }).catch(() => {});
    });
    return b;
  }

  /**
   * Inject a surface's buttons and keep them present across SPA navigation.
   * The config is requested from the service worker once per page URL (initial
   * load and each navigation the href check detects); DOM re-renders on the
   * same URL reuse it. What renders depends on where the config came from:
   * live or cached buttons (cached ones greyed), or a single dead tentacle when
   * neither exists.
   */
  function install(def) {
    const { id: surfaceId, pathRe, anchorStrategies, containerId, containerStyle } = def;
    const tag = `[tentacle:${surfaceId}]`;

    let state = null;
    let pendingHref = null;
    let currentController = null;
    let observer = null;

    function requestFor(href) {
      if (pendingHref === href) return;
      pendingHref = href;
      requestConfig().then((result) => {
        if (pendingHref !== href) return;
        pendingHref = null;
        if (result.source === 'orphaned') {
          if (observer) observer.disconnect();
          console.debug(tag, 'extension reloaded underneath this page, retiring');
          return;
        }
        console.log(tag, 'config source:', result.source, result.error ? `(${result.error})` : '');
        state = { href, result };
        inject();
      });
    }

    function buttonsFor(config) {
      const served = config.surfaces[surfaceId];
      if (served && Array.isArray(served.buttons)) return served.buttons;
      console.log(tag, 'surface absent from served config, using shipped seed');
      return def.seed;
    }

    function render(host, result) {
      const wrap = document.createElement('span');
      wrap.id = containerId;
      wrap.dataset.tentacleHref = location.href;
      wrap.style.cssText = containerStyle || 'margin-left:8px;display:inline-flex;gap:6px;align-items:center;';

      if (result.source === 'none') {
        ensureStyle(GREY, GREY_HOVER);
        wrap.appendChild(buildDeadButton());
        host.appendChild(wrap);
        console.log(tag, 'injected dead tentacle (no config reachable, nothing cached)');
        return;
      }

      const config = result.response.config;
      const buttons = buttonsFor(config);
      const color = typeof config.color === 'string' ? config.color : DEFAULT_COLOR;
      ensureStyle(color, deriveHover(color));

      // An empty marker keeps the href check satisfied so a surface configured
      // with no buttons does not re-run anchor lookup on every DOM mutation.
      if (buttons.length === 0) {
        host.appendChild(wrap);
        console.log(tag, 'no buttons configured for this surface');
        return;
      }

      const stale = result.source === 'cache';
      if (stale) wrap.classList.add('tentacle-stale');
      const context = pageContext(def, tag);
      const link = (action, input) => buildLink(surfaceId, action, context, input);

      if (buttons.length === 1 && !buttons[0].input) {
        const btn = buildButton(buttons[0], link(buttons[0].action));
        if (stale) btn.title = STALE_TITLE;
        wrap.appendChild(btn);
        host.appendChild(wrap);
        console.log(tag, `injected 1 flat button${stale ? ' (stale)' : ''}`);
      } else {
        currentController = new AbortController();
        wrap.appendChild(root.Tentacle.buildDropdown({
          buttons,
          link,
          signal: currentController.signal,
          triggerTitle: stale ? STALE_TITLE : undefined,
        }));
        host.appendChild(wrap);
        console.log(tag, `injected dropdown with ${buttons.length} items${stale ? ' (stale)' : ''}`);
      }
    }

    function inject() {
      const existing = document.getElementById(containerId);
      if (existing) {
        if (existing.dataset.tentacleHref === location.href) return;
        existing.remove();
      }
      if (currentController) {
        currentController.abort();
        currentController = null;
      }
      if (!pathRe.test(location.pathname)) return;
      if (!state || state.href !== location.href) {
        requestFor(location.href);
        return;
      }
      const host = findAnchor(tag, anchorStrategies);
      if (!host) return;
      render(host, state.result);
    }

    inject();
    observer = new MutationObserver(inject);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  root.Tentacle.buildLink = buildLink;
  root.Tentacle.deriveHover = deriveHover;
  root.Tentacle.install = install;
})();
