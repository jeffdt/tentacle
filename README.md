# tentacle

Tentacle brings browser context to your terminal instead of making your
terminal go find it. Normally you are the courier: copy a URL, open a
terminal, start the agent, explain what you are looking at. Tentacle puts a
button on the page you are already looking at, and one click delivers that
page's context to a workflow on your machine. It was built so a terminal
agent could receive work rather than only pull it, but the host side is
yours: a click can just as well check out a PR branch for manual review,
kick off a smoke test, or run any other automation that wants to know what
you had on screen.

A private MV3 extension for Chrome and Firefox that adds buttons to GitHub pull request,
GitHub file/directory, Sentry issue, and Linear ticket pages. Clicking one
fires a `hammerspoon://tentacle` deep link; a Hammerspoon skeleton on your
machine renders it into a terminal workflow using buttons you define in a
JSON config file, no Lua required for the common case.

## Install (Chrome / Arc)

1. Clone this repo somewhere stable (the extension loads from the folder on disk):
   ```
   git clone <repo-url> && cd tentacle
   ```
2. Open `chrome://extensions` (or `arc://extensions`).
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the cloned `tentacle` folder.
5. Visit a GitHub PR, GitHub file, Sentry issue, or Linear ticket page; you
   should see the buttons once the host side (below) is wired up.

After pulling updates, click the reload icon on the Tentacle tile in
`chrome://extensions` and hard-reload the page.

## Install (Firefox)

The same folder loads in Firefox; there is no separate build. Clone the repo
as above, then:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select the clone's `manifest.json`.
3. Open `about:addons`, click Tentacle, and on its **Permissions** tab allow
   access to `127.0.0.1`. Firefox treats that host permission as opt-in;
   without it, pages show the dead-tentacle button.
4. The first time you click a Tentacle button, Firefox asks which application
   should open `hammerspoon://` links. Pick Hammerspoon and tick "always".

Firefox removes temporary add-ons when it quits, so repeat steps 1 to 3 after
a restart. To keep it installed, use Firefox Developer Edition or Nightly: set
`xpinstall.signatures.required` to `false` in `about:config`, build an archive
with `git archive --format=zip -o ../tentacle.xpi HEAD` from the clone, and
install that file from `about:addons` (gear menu, **Install Add-on From
File**). Rebuild and reinstall the archive after pulling updates. A signed
build that installs in release Firefox is tracked in issue #2.

After pulling updates to a temporary add-on, click **Reload** on its entry in
`about:debugging` and hard-reload the page.

## Host-side wiring (required for buttons to work)

Clicking a button fires a `hammerspoon://tentacle?surface=...&action=...&url=...`
URL. Without Hammerspoon running the skeleton in this repo, clicks are no-ops
and pages show a grey dead-tentacle button instead of live ones.

The fastest path: open this repo in Claude Code and run `/onboard`. It
installs [Hammerspoon](https://www.hammerspoon.org/) wiring (auto-registers
the `hammerspoon://` scheme on install), copies `onboarding/tentacle.lua` to
`~/.hammerspoon/tentacle.lua` and the shipped example config to
`~/.hammerspoon/tentacle_config.json`, generates a launcher script for your
terminal and agent, and smoke-tests the whole chain. See `ONBOARDING.md` for
the same steps by hand, plus uninstall instructions, and `AGENTS.md` for the
full URL contract and repo layout.

Buttons, prompts, working directories, and color all live in
`~/.hammerspoon/tentacle_config.json`, a plain JSON file you (or an agent)
can edit directly; no code in this repo needs to change to add, remove, or
relabel a button.

## Optional: customize

Open the extension's options page (toolbar icon, or Details > Extension
options) to see live status against Hammerspoon, documentation for every
surface, and a port override if your Hammerspoon config server runs on a
non-default port. There is no form editor there; edit
`tentacle_config.json` and reload the page to apply.
