(function () {
  'use strict';

  const PATH_RE = /^\/([^/]+)\/issue\/(([A-Z][A-Z0-9]*)-\d+)/;

  Tentacle.defineSurface({
    id: 'linear-ticket',
    site: 'Linear',
    label: 'Ticket',
    description: 'A Linear issue page. Launch planning or implementation with the ticket as the starting point.',
    placement: 'In the issue header action row next to the favorite star and the options menu.',
    context: {
      url: 'The issue page URL as shown.',
      variables: {
        workspace: 'Linear workspace slug from the URL (acme).',
        team: 'Team key, the prefix of the identifier (ENG).',
        ticket: 'Issue identifier (ENG-123).',
      },
    },
    exampleUrl: 'https://linear.app/acme/issue/ENG-123/short-title',
    // Mirrors onboarding/tentacle_config.example.json and M.DEFAULTS in onboarding/tentacle.lua; keep all three in sync.
    seed: [
      { action: 'plan',      text: '🧭 Plan',      prompt: 'Plan this ticket: {url}' },
      { action: 'implement', text: '🛠️ Implement', prompt: 'Implement this ticket: {url}' },
    ],
    pathRe: PATH_RE,
    containerId: 'tentacle-linear-ticket-buttons',
    anchorStrategies: [
      () => {
        const dots = document.querySelector('button[aria-label="Issue options"]');
        const star = document.querySelector('button[aria-label$="favorites"]');
        if (!dots || !star) return null;
        let el = dots.parentElement;
        while (el && !el.contains(star)) el = el.parentElement;
        return el;
      },
      () => {
        const dots = document.querySelector('button[aria-label="Issue options"]');
        if (!dots) return null;
        let el = dots.parentElement;
        for (let i = 0; i < 10 && el; i++) {
          if (el.children.length >= 2) return el;
          el = el.parentElement;
        }
        return null;
      },
    ],
    extract() {
      const m = PATH_RE.exec(location.pathname);
      return m ? { workspace: m[1], ticket: m[2], team: m[3] } : {};
    },
    url() {
      return location.href;
    },
  });
})();
