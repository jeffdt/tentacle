(function () {
  'use strict';

  const PATH_RE = /^\/([^/]+)\/([^/]+)\/(blob|tree)\/.+/;

  function visible(el) {
    return el && el.offsetParent !== null ? el : null;
  }

  const ANCHOR_SELECTORS = [
    '.react-blob-header-edit-and-raw-actions',
    '.react-blob-header-edit-and-raw-actions-combined',
    '.react-code-view-header-element--wide',
    '.react-code-view-header-element--narrow',
  ];

  Tentacle.defineSurface({
    id: 'github-code',
    site: 'GitHub',
    label: 'File or directory',
    description: 'A file (blob) or directory (tree) view in a repository. Launch with the file you are reading as the starting point.',
    placement: 'In the file header action row next to Raw / Copy / Edit.',
    context: {
      url: 'The blob or tree URL as shown, including any line-range anchor (#L10-L20).',
      variables: {
        owner: 'Organization or user that owns the repository (acme).',
        repo: 'Repository name without the owner (widgets). The ref and path are not split out because branch names may contain slashes; take them from {url}.',
      },
    },
    exampleUrl: 'https://github.com/acme/widgets/blob/main/src/app.py',
    // Mirrors onboarding/tentacle_config.example.json and M.DEFAULTS in onboarding/tentacle.lua; keep all three in sync.
    seed: [
      { action: 'discuss', text: '✏️ Discuss…', prompt: '{input}\n\nContext: {url}', cwd: '~/code/{repo}', input: true, placeholder: 'What do you want to do with this file?' },
    ],
    pathRe: PATH_RE,
    containerId: 'tentacle-github-code-buttons',
    anchorStrategies: ANCHOR_SELECTORS.map(
      (sel) => () => visible(document.querySelector(sel))
    ),
    extract() {
      const m = PATH_RE.exec(location.pathname);
      return m ? { owner: m[1], repo: m[2] } : {};
    },
    url() {
      return location.href;
    },
  });
})();
