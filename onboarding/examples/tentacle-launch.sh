#!/usr/bin/env zsh
# REFERENCE ONLY: Jeff's real ~/.hammerspoon/tentacle-launch.sh, snapshotted
# 2026-09-04. The /onboard wizard does NOT install this file; it generates a
# simpler plain-terminal launcher. This shows one real way to keep the old
# tmux-workspace feel (named windows grouped by kind) under the new config-
# driven contract, where the launcher is a plain script, not Lua: tmux_spawn.lua
# lived in Hammerspoon-land and dispatched per (site, mode) in Lua, but the
# generic launcher here only ever receives a rendered prompt and cwd plus
# TENTACLE_* env vars, so the window naming and session grouping move here.
#
# Contract, from onboarding/tentacle.lua's header:
#   tentacle-launch.sh <prompt> <cwd>
# `cwd` is already an existing directory or "" (tentacle.lua drops a cwd that
# does not exist before calling this script). Every URL param also arrives as
# TENTACLE_<NAME>: TENTACLE_SURFACE, TENTACLE_ACTION, TENTACLE_URL, and
# whatever the surface extracted (TENTACLE_REPO, TENTACLE_NUMBER, ...).

set -u

prompt="$1"
cwd="${2:-$HOME}"

# Workspace (tmux session) and window label per surface, mirroring the
# groupings the old per-site Lua dispatch used to pick by hand.
case "$TENTACLE_SURFACE" in
  github-pr)
    workspace="pr-reviews"
    label="${TENTACLE_ACTION}:${TENTACLE_REPO}#${TENTACLE_NUMBER}"
    ;;
  github-code)
    workspace="workbench"
    label="code:${TENTACLE_REPO}"
    ;;
  sentry-issue)
    workspace="workbench"
    label="sentry:${TENTACLE_ISSUE:-?}"
    ;;
  linear-ticket)
    workspace="workbench"
    label="${TENTACLE_TICKET:-linear}"
    ;;
  *)
    workspace="tentacle"
    label="${TENTACLE_SURFACE}/${TENTACLE_ACTION}"
    ;;
esac

tmux has-session -t "$workspace" 2>/dev/null || tmux new-session -d -s "$workspace" -n placeholder
# The prompt rides in on the window's environment, and the typed command only
# references it. Typing the prompt itself would mean shell-escaping it into
# keystrokes, and an embedded newline would submit the line early.
window_id="$(tmux new-window -t "$workspace" -P -F '#{window_id}' -n "$label" -c "$cwd" \
  -e "TENTACLE_PROMPT=$prompt")"
tmux send-keys -t "$window_id" -l 'claude "$TENTACLE_PROMPT"'
tmux send-keys -t "$window_id" Enter

print -r -- "$(date '+%Y-%m-%dT%H:%M:%S') surface=${TENTACLE_SURFACE:-?} action=${TENTACLE_ACTION:-?} cwd=${cwd}" >> "$HOME/.hammerspoon/tentacle-launch.log"
