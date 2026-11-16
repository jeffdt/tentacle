#!/usr/bin/env bash
# Point a stable symlink at the current worktree so Chrome's
# unpacked-extension load reflects this branch. Reload the Tentacle tile
# in chrome://extensions after running.
#
# Default link path: a sibling of the main worktree named "<repo>-loaded"
# (e.g. /home/foo/code/tentacle-loaded if the main worktree is
# /home/foo/code/tentacle). Override with TENTACLE_LOAD_PATH if you
# want it somewhere else.
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$repo_root" ]]; then
  echo "Not inside a git repo." >&2
  exit 1
fi

if [[ ! -f "$repo_root/manifest.json" ]] || ! grep -q '"name": "Tentacle"' "$repo_root/manifest.json"; then
  echo "Not inside a tentacle worktree (no Tentacle manifest at $repo_root)." >&2
  exit 1
fi

main_worktree="$(git worktree list --porcelain | awk '/^worktree / { sub(/^worktree /, ""); print; exit }')"
default_link="${main_worktree}-loaded"
link_path="${TENTACLE_LOAD_PATH:-$default_link}"

if [[ -e "$link_path" && ! -L "$link_path" ]]; then
  echo "$link_path exists and is not a symlink; refusing to overwrite." >&2
  exit 1
fi

ln -snf "$repo_root" "$link_path"

echo "$link_path -> $(readlink "$link_path")"
echo "Reload the Tentacle tile in chrome://extensions to pick up changes."
