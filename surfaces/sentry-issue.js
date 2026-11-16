(function () {
  'use strict';

  const PATH_RE = /^\/issues\/(\d+)/;
  const ORG_HOST_RE = /^([^.]+)\.sentry\.io$/;

  Tentacle.defineSurface({
    id: 'sentry-issue',
    site: 'Sentry',
    label: 'Issue',
    description: 'A Sentry issue page. Launch a triage or fix with the issue as the starting point.',
    placement: 'In the issue header action row next to Resolve / Archive.',
    context: {
      url: 'The issue page URL as shown, including query params such as the selected project or environment.',
      variables: {
        org: 'Sentry organization slug taken from the subdomain (acme). Absent on sentry.io without a subdomain.',
        issue: 'Numeric issue id.',
      },
    },
    exampleUrl: 'https://acme.sentry.io/issues/123456/',
    // Mirrors onboarding/tentacle_config.example.json and M.DEFAULTS in onboarding/tentacle.lua; keep all three in sync.
    seed: [
      { action: 'triage', text: '🚑 Triage', prompt: 'Triage this Sentry issue: {url}' },
    ],
    pathRe: PATH_RE,
    containerId: 'tentacle-sentry-issue-buttons',
    containerStyle: 'margin:0 8px;display:inline-flex;gap:6px;align-items:center;',
    anchorStrategies: [
      () => document.querySelector('[data-test-id="group-actions"]'),
      () => document.querySelector('[data-test-id="issue-actions"]'),
      () => document.querySelector('[data-test-id="header-actions"]'),
      () => document.querySelector('[aria-label="Issue Actions"]'),
      () => {
        const resolve = [...document.querySelectorAll('button, a')]
          .find((el) => el.textContent.trim() === 'Resolve');
        return resolve?.closest('div[class*="Actions"], div[class*="Header"], div');
      },
    ],
    extract() {
      const path = PATH_RE.exec(location.pathname);
      const host = ORG_HOST_RE.exec(location.hostname);
      return {
        org: host && host[1] !== 'www' ? host[1] : undefined,
        issue: path ? path[1] : undefined,
      };
    },
    url() {
      return location.href;
    },
  });
})();
