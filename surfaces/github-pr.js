(function () {
  'use strict';

  const PATH_RE = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)/;

  Tentacle.defineSurface({
    id: 'github-pr',
    site: 'GitHub',
    label: 'Pull request',
    description: 'A pull request page (conversation, commits, checks, or files). Launch anything that starts from a PR: review it, walk through it, address its feedback.',
    placement: 'In the header action row next to the Code button, top right of the PR title.',
    context: {
      url: 'The PR page URL as shown, including the current tab or comment anchor.',
      variables: {
        owner: 'Organization or user that owns the repository (acme).',
        repo: 'Repository name without the owner (widgets).',
        number: 'Pull request number.',
      },
    },
    exampleUrl: 'https://github.com/acme/widgets/pull/123',
    // Mirrors onboarding/tentacle_config.example.json and M.DEFAULTS in onboarding/tentacle.lua; keep all three in sync.
    seed: [
      { action: 'review',      text: '🤖 Review',      prompt: 'Review this PR: {url}',                                   cwd: '~/code/{repo}' },
      { action: 'walkthrough', text: '🚶 Walkthrough', prompt: 'Walk me through this PR: {url}',                          cwd: '~/code/{repo}' },
      { action: 'feedback',    text: '💬 Feedback',    prompt: 'Address the unresolved review feedback on this PR: {url}', cwd: '~/code/{repo}' },
      { action: 'discuss',     text: '✏️ Discuss…',    prompt: '{input}\n\nContext: {url}',                              cwd: '~/code/{repo}', input: true, placeholder: 'What do you want to discuss?' },
    ],
    pathRe: PATH_RE,
    containerId: 'tentacle-github-pr-buttons',
    anchorStrategies: [
      () => document.querySelector('[data-testid="pr-header-actions"]'),
      () => document.querySelector('[data-component="PH_Actions"]'),
      () => document.querySelector('.PageHeader-actions'),
      () => {
        const codeBtn = [...document.querySelectorAll('button, summary, a')]
          .find((el) => el.textContent.trim() === 'Code');
        return codeBtn?.closest('div[class*="HeaderActions"], div[class*="Header"], div');
      },
      () => document.querySelector('.gh-header-actions'),
      () => document.querySelector('.gh-header-meta'),
    ],
    extract() {
      const m = PATH_RE.exec(location.pathname);
      return m ? { owner: m[1], repo: m[2], number: m[3] } : {};
    },
    url() {
      return location.href;
    },
  });
})();
