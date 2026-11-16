-- tentacle_dispatch.example.lua
--
-- Optional Lua overrides for tentacle. Most buttons need no Lua at all: they
-- are declared in ~/.hammerspoon/tentacle_config.json as a prompt template
-- plus an optional cwd template, and the skeleton (tentacle.lua) renders them
-- and calls tentacle-launch.sh. Create ~/.hammerspoon/tentacle_dispatch.lua
-- only when a button needs something the templates cannot express: a picker
-- dialog, a computed prompt, a different launcher, and so on.
--
-- The file returns a table mapping "surface/action" to a function. When a
-- click arrives whose key is in this table, the function runs instead of the
-- config-driven path. It receives two arguments:
--
--   params  the form-decoded URL params: params.surface, params.action,
--           params.url, params.input (for input-style buttons) and any
--           variables the surface extracted from the page (params.repo, ...)
--   button  the matching button object from tentacle_config.json (or the
--           shipped default), or nil if the config has no such button. Handy
--           for reusing its `cwd` template so the checkout root is declared
--           in one place.
--
-- Keys in this table are reported to the extension as overrides, so the
-- options page can show which buttons are Lua-backed. The skeleton logs every
-- event to ~/.hammerspoon/tentacle.log and alerts when an override raises, so
-- a broken entry fails loud.

local tentacle = require("tentacle")

return {
  -- Computed prompt, shared launcher: ask which engine to use, then hand the
  -- result to the same tentacle-launch.sh the config-driven buttons use.
  -- tentacle.launch(prompt, cwd, params) expands `~`, drops a cwd that does
  -- not exist (with an alert), and exports every param as TENTACLE_<NAME>.
  ["github-pr/feedback"] = function(params, button)
    local choice = hs.dialog.blockAlert("PR feedback: which engine?", "", "Claude", "GPT")
    local prompt = string.format("Address the unresolved review feedback on this PR using %s: %s", choice, params.url)
    local cwd = button and button.cwd and tentacle.render(button.cwd, params) or ""
    tentacle.launch(prompt, cwd, params)
  end,

  -- Fully custom: bypass the launcher and run your own program. hs.task takes
  -- an argument list, so nothing needs shell quoting.
  ["sentry-issue/triage"] = function(params)
    hs.task.new(os.getenv("HOME") .. "/bin/sentry-triage", nil, { params.url }):start()
  end,
}
