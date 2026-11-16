(function () {
  'use strict';

  const root = (typeof window !== 'undefined') ? window : globalThis;
  root.Tentacle = root.Tentacle || {};
  root.Tentacle.surfaces = root.Tentacle.surfaces || {};

  const REQUIRED = [
    'id', 'site', 'label', 'description', 'placement', 'context', 'exampleUrl',
    'seed', 'pathRe', 'containerId', 'anchorStrategies', 'extract', 'url',
  ];

  /**
   * Register one surface. A surface file is the single home for everything
   * the extension knows about one kind of page:
   *
   *   id               flat kebab id sent as the `surface` URL param
   *   site             grouping label for the options page (GitHub, Sentry)
   *   label            short human name
   *   description      one line: what the page is and why you would launch from it
   *   placement        where the button appears, in words
   *   context          { url: what the `url` param carries, variables: { name: meaning } }
   *   exampleUrl       a real-shaped URL the surface matches
   *   seed             default buttons, mirroring tentacle_config.example.json
   *   pathRe           regex on location.pathname that gates injection
   *   containerId      DOM id of the injected container
   *   containerStyle   optional inline style for the container
   *   anchorStrategies ordered list of functions returning the host element or null
   *   extract()        surface-specific variables for the current page, sent as extra URL params
   *   url()            the context URL for the current page (usually location.href)
   *
   * Registering does not inject anything; lib/boot.js installs registered
   * surfaces at the end of each content-script bundle, so the options page can
   * load surface files purely for their metadata and seeds.
   */
  function defineSurface(def) {
    const missing = REQUIRED.filter((key) => def[key] === undefined);
    if (missing.length > 0) {
      throw new Error(`[tentacle] surface ${def.id || '(no id)'} is missing: ${missing.join(', ')}`);
    }
    root.Tentacle.surfaces[def.id] = def;
    return def;
  }

  root.Tentacle.defineSurface = defineSurface;
})();
