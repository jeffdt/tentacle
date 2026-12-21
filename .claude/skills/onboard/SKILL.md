---
name: onboard
description: Set up the Tentacle browser extension (Chrome or Firefox) on this machine - installs the Hammerspoon skeleton and example config, generates a personal launcher script, and walks through loading the extension with a live smoke test. Use when someone wants to install, set up, try out, or onboard onto tentacle.
---

# Tentacle onboarding wizard

Get the user from zero to a working Tentacle button click. Tentacle is an MV3
extension for Chrome and Firefox that injects launcher buttons on GitHub, Sentry, and Linear
pages; each click fires a `hammerspoon://tentacle?surface=...&action=...&url=...`
deep link. A Hammerspoon skeleton serves a config file to the extension over
localhost (so buttons, prompts, and colors are configured declaratively, no
Lua) and turns each click into a run of the user's launcher script.

The extension repo is the clone this skill is running from. Paths below like
`onboarding/tentacle.lua` are repo-relative; resolve them against the repo root.

## Rules

- Six phases, in order. Do not advance to phase N+1 until phase N's checks pass.
- Everything written outside the repo goes to `~/.hammerspoon/` and is listed in
  the final summary so the user knows exactly what was installed.
- Never ask per-button questions. Buttons, prompts, and cwd templates live in
  `tentacle_config.json`, which the wizard seeds from the shipped example and
  then leaves alone; editing it is the user's job afterward, not the wizard's.
- The generated launcher script is the user's to edit afterward. Say so
  explicitly at the end, and point at `onboarding/examples/` for Jeff's real
  (tmux-based) launcher as reference.
- If the user already has part of the setup (Hammerspoon installed, init.lua
  present, an existing `tentacle_config.json`), work with it, never clobber
  silently.

## Phase 1: Preflight

Check, fixing as you go (ask before installing anything):

1. `uname` is `Darwin`. If not, stop: Hammerspoon is macOS-only.
2. Hammerspoon installed: `ls /Applications/Hammerspoon.app`. If missing,
   offer `brew install --cask hammerspoon`.
3. Hammerspoon running: `pgrep -x Hammerspoon`. If not, `open -a Hammerspoon`
   and tell the user to grant accessibility permissions when macOS asks (the
   one manual system step). Wait for confirmation.
4. Note whether `~/.hammerspoon/init.lua` exists (create it in phase 2 if not).
5. Note whether `~/.hammerspoon/tentacle_config.json` already exists (skip
   writing it in phase 2 if so).

## Phase 2: Skeleton and config install

1. Copy `onboarding/tentacle.lua` from the repo to `~/.hammerspoon/tentacle.lua`.
   - If the target exists and differs, show a diff and ask before overwriting;
     back up the existing file to `tentacle.lua.bak` first.
2. If `~/.hammerspoon/tentacle_config.json` does not already exist, copy
   `onboarding/tentacle_config.example.json` to it. If it does exist, leave it
   untouched and say so, since it is the user's file from this point on.
3. Append this stanza to `~/.hammerspoon/init.lua` (create the file if needed),
   wrapped in marker comments so re-runs are idempotent:

   ```lua
   -- >>> tentacle onboarding >>>
   local ok_tentacle, tentacle = pcall(require, "tentacle")
   if not ok_tentacle then
     hs.alert.show("tentacle module failed to load: " .. tostring(tentacle))
   else
     tentacle.start()
   end
   -- <<< tentacle onboarding <<<
   ```

   If the markers are already present, skip and say so.
4. Tell the user to reload Hammerspoon (menu bar icon -> Reload Config), or run
   `hs -c 'hs.reload()'` if the `hs` CLI already works.

## Phase 3: Interview

One `AskUserQuestion` round, up to four questions, each listing the
recommended default first. No per-button questions.

1. **Launch style**: new terminal window per click (default) / new window in
   a tmux session named `tentacle` / new window in whichever tmux session was
   most recently active. List all three with their tradeoff, so the user is
   choosing an experience deliberately rather than defaulting past it:
   - *New terminal window*: simplest, works with any terminal app, no tmux
     required.
   - *Fixed tmux session (`tentacle`)*: every click lands in the same place,
     predictable, but separate from wherever you were already working.
   - *Most recently active tmux session*: a click lands in the session you
     were last looking at (via `tmux list-clients`, most recent client
     activity), which keeps it close to your current context but is less
     predictable, since a click can land wherever you happened to be looking
     rather than somewhere fixed; falls back to a `tentacle` session when
     nothing is currently attached.

   Ask this before the terminal-app question, since it changes what that
   question means: a tmux user is naming the terminal they attach to a
   session from, not the app each click opens.
2. **Terminal app**: Ghostty / iTerm2 / Terminal.app / other (free text).
   Only drives phase 4's `open` invocation when launch style is "new window
   per click"; irrelevant to the tmux path.
3. **Agent command**: `claude` (default) / `codex` / other / plain shell (no
   agent, just open a terminal with the prompt printed).
4. **Checkout root**: the directory your git repos are cloned under, so a
   GitHub click opens in `<root>/<repo>`. Offer `~/code` (default), `~/src`,
   `~/projects`, or other (free text). Only ask this when phase 2 just
   copied the example config; skip it when the user already had a
   `tentacle_config.json`, since that file is theirs.

Record the answers; launch style, terminal app, and agent parameterize
phase 4. If the checkout root is anything other than `~/code`, replace every
`~/code/{repo}` in `~/.hammerspoon/tentacle_config.json` with
`<root>/{repo}` now (a plain text substitution; the shipped example uses that
string only in `cwd` fields).

## Phase 4: Generate the launcher script

Write `~/.hammerspoon/tentacle-launch.sh` (chmod +x), adapted to the interview
answers. This is the only file phase 4 writes; there is no dispatch table to
generate; the config-driven path in `tentacle.lua` covers every button by
default.

**Gotchas that apply to anything this script shells out to**, discovered
migrating Jeff's real setup onto this wizard's output: Hammerspoon runs
`hs.task` processes under launchd's bare `PATH`, not a login shell, so a
Homebrew-installed binary (`tmux`, `gh`, ...) called directly at the top of
the script may not be found. Set `PATH` explicitly at the top of the script,
for example `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"`, whenever
the script calls anything beyond `open`, `zsh`, or other binaries guaranteed
to be on the system default path. Separately, never call a tool that assumes
it is already running inside an attached tmux client, typically because it
checks or relies on `$TMUX` being set: that assumption is never true for an
`hs.task`-spawned process, so such a tool fails silently or errors depending
on how it handles the missing variable. Call `tmux` itself directly instead
of routing through a personal wrapper around it.

Contract, per `onboarding/tentacle.lua`'s header: `tentacle-launch.sh <prompt>
<cwd>`. Every URL param also arrives as an environment variable
`TENTACLE_<NAME>` (uppercased, non-alphanumerics to underscores):
`TENTACLE_SURFACE`, `TENTACLE_ACTION`, `TENTACLE_URL`, and whatever the
surface extracted (`TENTACLE_REPO`, `TENTACLE_NUMBER`, ...). It must:

1. Append a marker line to `~/.hammerspoon/tentacle-launch.log` (timestamp,
   surface/action, cwd target). The smoke test greps for this.
2. Launch per the "launch style" interview answer:
   - **New window per click**: open the user's terminal app running their
     agent with the prompt. Use
     `open -na <App> --args -e zsh -lc 'cd "$1" && exec claude "$2"' zsh "<dir>" "<prompt>"`
     adjusted per app. The `-lc` script is a fixed literal; the directory
     and prompt arrive as positional arguments, so neither is ever quoted
     into it (Terminal.app wants `open -a Terminal`; Ghostty and
     iTerm2 both accept `-e` via `open -na <App> --args ...`).
   - **Fixed tmux session**: set `PATH` per the gotcha above, then
     `tmux has-session -t tentacle 2>/dev/null || tmux new-session -d -s tentacle`
     followed by `tmux new-window -t tentacle -c "<dir or $HOME>" -- <agent> "<prompt>"`.
     Passing the agent and prompt as separate arguments after `--` avoids
     needing any shell quoting, the same way `hs.task` itself avoids it. Tell
     the user in the wrap-up that they need a terminal attached to the
     session once (`tmux attach -t tentacle`) to see new windows appear.
   - **Most recently active tmux session**: set `PATH` per the gotcha above,
     then compute the target before opening the window:
     ```sh
     target=$(tmux list-clients -F '#{client_activity} #{session_name}' 2>/dev/null | sort -rn | head -1 | awk '{print $2}')
     if [ -z "$target" ]; then
       tmux has-session -t tentacle 2>/dev/null || tmux new-session -d -s tentacle
       target=tentacle
     fi
     tmux new-window -t "$target" -c "<dir or $HOME>" -- <agent> "<prompt>"
     ```
     Same `--` argument passing as the fixed-session case. Tell the user in
     the wrap-up that this falls back to a `tentacle` session (created if
     needed) whenever no tmux client is currently attached anywhere, and that
     they should attach to that one to see clicks in that case.
   - **Plain shell** (either launch style): just print the prompt instead of
     launching an agent.
3. If launch style is either tmux option, append this commented-out scaffold
   near the bottom of the script, after the real launch logic: a generic,
   copy-pasteable pattern for routing different surfaces to different tmux
   sessions, keyed off the env vars every launcher already receives. This is
   documentation, not a feature the wizard wires up: no per-button questions,
   nothing active by default, just the shape of a routing table so a user who
   wants `github-pr` clicks in one session and everything else in another has
   something concrete to uncomment and extend, instead of reverse-engineering
   it from someone else's personal launcher in `onboarding/examples/`.

   ```sh
   # Optional: route different surfaces to different tmux sessions instead of
   # the single session above. Uncomment and extend as needed.
   # case "$TENTACLE_SURFACE" in
   #   github-pr) session=pr-reviews ;;
   #   *)         session=tentacle ;;
   # esac
   # tmux has-session -t "$session" 2>/dev/null || tmux new-session -d -s "$session"
   # tmux new-window -t "$session" -c "<dir or $HOME>" -- <agent> "<prompt>"
   ```
4. Never build a shell string that contains the prompt, URL, or any other
   `TENTACLE_*` value, whether by `printf '%q'`, `'\''` escaping, or
   interpolation into double quotes. Pass values as real arguments (`zsh -lc
   '<fixed script>' zsh "$dir" "$prompt"`, `tmux new-window -- <agent>
   "$prompt"`), so `$1` (the prompt) reaches the agent untouched, newlines
   included. If the command has to be typed into an interactive shell
   (`tmux send-keys`, typically because it calls a shell function or alias
   that only exists there), put the values in that window's environment and
   type a fixed command that references them:
   ```sh
   wid=$(tmux new-window -t "$session" -P -F '#{window_id}' -c "<dir or $HOME>" -e "TENTACLE_PROMPT=$prompt")
   tmux send-keys -t "$wid" -l '<agent> "$TENTACLE_PROMPT"'
   tmux send-keys -t "$wid" Enter
   ```
5. `cd` into `$2` only if it is non-empty; `tentacle.lua` already drops a
   `cwd` that does not exist on disk before calling the launcher, so a blank
   second argument is the only case to handle here.

If `~/.hammerspoon/tentacle-launch.sh` already exists and was not generated by
this wizard (no marker comment), stop and ask before overwriting.

Reload Hammerspoon afterward (`hs -c 'hs.reload()'` or ask the user).

## Phase 5: Extension install

Ask which browser they use, then walk them through loading the extension
from this clone. The same folder serves both; there is no separate build.

Chrome, Arc, or another Chromium browser:

1. Open `chrome://extensions` (or `arc://extensions`).
2. Enable Developer mode (top right).
3. Click "Load unpacked", select the repo clone path.
4. Confirm the Tentacle tile appears.

Firefox:

1. Have them download `tentacle.xpi` from
   https://github.com/jeffdt/tentacle/releases/latest and install it from
   `about:addons` > gear menu > "Install Add-on From File". It is a signed,
   unlisted build, so release Firefox accepts it and it auto-updates.
2. In `about:addons` > Tentacle > Permissions, make sure access to
   `127.0.0.1` is allowed (opt-in in Firefox; without it pages show the
   dead-tentacle button).
3. Tell them the first button click will ask which app opens
   `hammerspoon://` links: pick Hammerspoon and tick "always".

If they want to run from the clone instead (to develop or test a branch),
point them at README.md's "Install (Firefox)" section for the temporary
add-on route.

Wait for the user's confirmation before phase 6.

## Phase 6: Smoke test

Invoke the `smoke-test` skill now, with no args - the config just seeded in
phase 2 is an untouched copy of the example, so `smoke-test`'s own
config-driven derivation will land on `github-pr`/`review` for its plain
check and `github-pr`/`discuss` for its input-style check, the same pair
this phase used to hardcode. Wait for it to report pass/fail on all five
stages before moving to Wrap up. A stage-1 validation error would be
unexpected here specifically (an untouched copy of the example should always
validate); anything else follows `smoke-test`'s own failure playbooks.

## Wrap up

End with:

- The exact list of files created/modified outside the repo:
  `~/.hammerspoon/tentacle.lua`, `tentacle_config.json` (only if it did not
  already exist), `tentacle-launch.sh`, the `init.lua` marker block, and the
  two log files.
- "Your launcher script is yours now. Edit it freely. Add, remove, or reorder
  buttons in `tentacle_config.json`, no Lua required; Jeff's real launcher in
  `onboarding/examples/` shows a tmux-based setup that also routes different
  surfaces to different tmux sessions (GitHub PR clicks into a dedicated
  session, everything else into a catch-all one), if you want ideas past what
  this wizard generates. `onboarding/tentacle_dispatch.example.lua` shows the
  Lua escape hatch for a button that needs more than a prompt and cwd
  template."
- If launch style was the fixed tmux session: remind the user to run
  `tmux attach -t tentacle` once so future clicks are visible, since a
  detached session's new windows are otherwise invisible until they attach.
  If it was the most-recently-active style: no attach step needed in the
  normal case, since clicks land wherever they were already attached; mention
  that it falls back to a `tentacle` session (same attach reminder applies)
  only when nothing is attached anywhere at click time.
- Uninstall pointer: `ONBOARDING.md` documents the reversal.
