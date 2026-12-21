---
name: smoke-test
description: Verify the Tentacle host-and-extension pipeline end to end - Hammerspoon alive, config server serving valid JSON, a synthetic click reaching the launcher (plain and input-style actions), the options page reading live config, and a real click on a real page. Use standalone after changing tentacle.lua, the extension, or the config schema, or when /onboard invokes it as its final phase.
---

# Tentacle smoke test

Verifies the whole host-and-extension pipeline against the user's real
`~/.hammerspoon`: config server up, config valid, a synthetic
`hammerspoon://tentacle` click actually reaching Hammerspoon and firing the
launcher, the options page reading live config, and a real click on a real
page. This is the same check `/onboard` runs as its last phase; run it
standalone any time you change `onboarding/tentacle.lua`, the extension, or
the config schema and want to confirm nothing broke, without going through
onboarding's install/interview/launcher-generation phases.

The extension repo is the clone this skill is running from. Paths below like
`onboarding/tentacle.lua` are repo-relative; resolve them against the repo
root.

Always runs against the real `~/.hammerspoon` (config, logs, launcher). There
is no scratch-instance mode; this assumes Tentacle is already installed
there (true whenever `/onboard` reaches this phase, and true for anyone who
has onboarded before). If nothing is installed yet, run `/onboard` instead.

## Args

Optional. A caller can force which surface/action stage 2's plain-style check
fires against by passing query-string-style args, e.g. `surface=sentry-issue
action=triage`. Anything not specified (`url`, extracted vars) is filled in
from the fixture table below for that surface. With no args, stage 2 derives
its own pick from the live config (see stage 2). Useful when you've only
touched one surface and want to target it specifically rather than whatever
stage 2 would otherwise pick.

## Rules

- Five stages, in order. Do not skip ahead: a failure at stage N means
  something before N is broken.
- Never assume any particular surface or action is configured. Buttons are
  user-owned (`~/.hammerspoon/tentacle_config.json`); a user may have
  renamed or deleted any seed, or only use one or two of the four surfaces.
  Stage 2 derives real surface/action pairs from the live config rather than
  hardcoding `github-pr`/`review`.

## Stage 0: Hammerspoon alive, config server up

Check: `timeout 10 hs -c 'local s = require("tentacle").status(); print(s.loaded, s.server_running)'`.
`hs -c` has been observed to hang indefinitely even after it already ran the
command; if the `timeout` fires with no output, retry once before treating it
as a real failure. Expect `true true`.

Failures: `hs` errors about the module -> syntax error in `tentacle.lua`
(the error text names the file:line); `server_running` is false -> port
`42817` is probably already taken by a stale Hammerspoon instance; quit and
relaunch Hammerspoon.

## Stage 1: config server serves valid config

Run: `curl -s http://127.0.0.1:42817/config`. Expect valid JSON with
`config_file_found: true`, `config.version: 2`, an empty `errors` array, and
`config.surfaces` containing per-surface `buttons` arrays (each button an
object with at least `action`, and `input: true` on the ones that pop an
input popover). Also note the top-level `overrides` array (each entry a
`"surface/action"` key served by the user's optional
`~/.hammerspoon/tentacle_dispatch.lua`) - stage 2 needs it. Keep this
response around; stage 2 reads it.

Failures: connection refused -> stage 0 did not actually pass, recheck;
non-empty `errors` -> the user's `tentacle_config.json` has a validation
problem, read the error text, which names the offending line;
`config_file_found: false` -> no config file at
`~/.hammerspoon/tentacle_config.json`.

## Stage 2: launcher fires

Derive two surface/action pairs from stage 1's response, then fire each as a
synthetic click:

1. **Plain-action pick.** If args gave an explicit `surface`/`action`,
   confirm that button actually exists in the live config (fail with a clear
   message if not - that means the args were wrong, not the pipeline).
   Otherwise, walk surfaces in this order: `github-pr`, `github-code`,
   `sentry-issue`, `linear-ticket`, and take the first button found on the
   first surface that has any. If every surface has zero buttons
   configured, stop here and report that distinctly from a pipeline
   failure: the config is valid but there is nothing to smoke test until
   the user adds a button.
2. **Input-style pick.** Scan the same live config for buttons with
   `input: true`, preferring one whose `"surface/action"` key is *not* in
   `overrides`: an overridden key is dispatched entirely by
   `tentacle_dispatch.lua` (see `AGENTS.md`'s dispatch escape hatch), which
   can bypass the config's `prompt`/`{input}` template rendering altogether
   - firing it would look like a pass without actually exercising the
   template path this check exists to verify. If args explicitly named an
   input-style action, use that regardless of override status (the caller
   asked for it specifically). If every `input: true` button is overridden,
   fall through to the first one anyway but report explicitly that template
   rendering could not be verified this run, since dispatch tables are
   opaque to this skill (it can name the override key, not what the
   override function does with it). If no `input: true` button exists
   anywhere, skip this half of stage 2 and say so explicitly (not a failure
   - the user simply has no input-style button configured right now).
3. For whichever surface each pick landed on, build its synthetic URL and
   vars from this fixture table. The Sentry and Linear rows mirror each
   surface's `exampleUrl`/`context.variables` in `surfaces/*.js`. The GitHub
   rows use this clone's own repo instead, so a `cwd` template like
   `<root>/{repo}` can resolve to a directory that exists: take `<owner>`
   and `<repo>` from `git remote get-url origin` (handles both
   `git@github.com:<owner>/<repo>.git` and
   `https://github.com/<owner>/<repo>(.git)`), falling back to `acme` and
   `widgets` when there is no GitHub remote.

   | surface        | url                                                   | vars                                       |
   |----------------|-------------------------------------------------------|--------------------------------------------|
   | `github-pr`    | `https://github.com/<owner>/<repo>/pull/1`            | `owner=<owner>&repo=<repo>&number=1`       |
   | `github-code`  | `https://github.com/<owner>/<repo>/blob/main/README.md` | `owner=<owner>&repo=<repo>`              |
   | `sentry-issue` | `https://acme.sentry.io/issues/123456/`               | `org=acme&issue=123456`                    |
   | `linear-ticket`| `https://linear.app/acme/issue/ENG-123/short-title`   | `workspace=acme&team=ENG&ticket=ENG-123`   |

   Any `url`/vars the caller passed explicitly in args override the fixture
   for that pick.

4. Fire the plain pick: `open 'hammerspoon://tentacle?surface=<id>&action=<id>&url=<url>&<vars>'`.
   Then grep `~/.hammerspoon/tentacle.log` for `recv surface=<id>
   action=<action>`, and `~/.hammerspoon/tentacle-launch.log` for a fresh
   marker line; ask the user whether a terminal window (or tmux window)
   appeared running the agent.
5. If an input-style pick was found, fire it the same way with
   `&input=test%20discussion` appended (unless args already supplied an
   `input=` value, which takes precedence). If the pick is not overridden,
   confirm the launched prompt actually contains that text wherever the
   action's template places `{input}` - do not skip this check, it exercises
   a different code path (rendering `{input}` into the prompt template) than
   the plain pick. If the pick is overridden (only reached when every
   `input: true` button is overridden), just confirm the launch fires at all
   and note that template-rendering verification was skipped for the reason
   above.

Failures: no `tentacle.log` line -> URL scheme not registered (Hammerspoon
fully quit and relaunch it; check accessibility perms) or the init.lua
stanza is missing; receipt logged but no launch marker -> the launcher
script errored (check it is `+x`, run it by hand from a shell to see the
error; if launch style is tmux-based, check `PATH` is set in the script and
that `tmux` is called directly rather than through a wrapper that assumes an
attached client); marker logged but no window -> terminal app name or args
wrong for their app (new-window style), or no terminal is attached to see
the window (tmux styles: attach to see it).

## Stage 3: options page reads live

Open the extension's options page (toolbar icon, or Details > Extension
options from `chrome://extensions`; in Firefox, the toolbar icon or
`about:addons` > Tentacle > Preferences). Confirm the status panel shows the
server reachable and "Config in use: live from Hammerspoon", and that
"Buttons per surface" matches stage 1's counts. Click "Refetch now" if it
still shows a stale result from before Hammerspoon reloaded.

Failures: unreachable -> re-check stage 0/1, and in Firefox also confirm the
served `skeleton_version` is 3 or later (older skeletons refuse
`moz-extension://` origins) and that the `127.0.0.1` permission is allowed on
Tentacle's Permissions tab in `about:addons`; live but a validation error is
listed -> read it, it names the offending line in `tentacle_config.json`.

## Stage 4: real click

User opens a real page on whichever surface they actually use (a GitHub PR,
a Sentry issue, a Linear ticket, a GitHub file/directory - does not need to
match stage 2's picks). Button visible? If not, the problem is
extension-side: reload the Tentacle tile in `chrome://extensions` (Firefox:
Reload in `about:debugging`),
hard-reload the page, check DevTools console filtered to
`[tentacle:<surfaceId>]` for which anchor strategy matched. Then click the
button: terminal should spawn with the expected prompt, and `tentacle.log`
should show the same `recv` line as stage 2 with the real page's `url`.

## Report

Summarize pass/fail per stage, calling out explicitly:

- Which surface/action stage 2 actually exercised for each pick, and why
  (explicit args, or the first-configured-button fallback).
- Whether the input-style check ran at all, was skipped for lack of any
  configured input-style button, or ran against an overridden action without
  verifying template rendering (name the override key in that case).
- Whether stage 2 stopped early because no buttons are configured anywhere.
