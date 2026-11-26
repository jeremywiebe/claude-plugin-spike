# PER-4748 spike notes

Findings from testing the throwaway plugin. These feed the PER-4748 ticket
and the design doc at the end of the spike.

## Runtime test (macOS, Claude Code 2.1.331)

| # | Finding | Result |
| --- | --- | --- |
| 1 | An `.mcpb` server listed in `plugin.json` (`mcpServers`) starts from an installed plugin. `${__dirname}` resolves to the extracted bundle (`~/.claude/plugins/mcpb/<hash>/`). `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` are set. | ✔ |
| 2 | The server runs on the `node` found on `PATH`, not Claude Desktop's built-in Node. With no `node` on `PATH`, the server fails to start (`plugin:perseus:perseus` failed to connect). **Decision:** the plugin downloads a pinned Node release into `${CLAUDE_PLUGIN_DATA}` on first run. The "Desktop's built-in Node" idea came from the MCPB README, which describes Claude Desktop extensions, not Claude Code plugins. | ✘ |
| 3 | The preview server on `127.0.0.1` with a random port opens in the browser. | ✔ |
| 4 | Desktop "Plugins → + Add" adds a local-path marketplace. Its install menu offers "Install for me" (user), "project (shared)" and "project (personal)". Authors must pick "Install for me": project-scope plugins from a repo skip `.mcpb` servers. | ✔ |
| 5 | Installing from Desktop shows a trust dialog: the plugin "may run code there without asking". | ℹ |
| 6 | Each plugin MCP tool prompts separately. "Always allow" saves one rule per tool to `<session folder>/.claude/settings.local.json`, so approvals don't carry across folders. | ℹ |
| 7 | `allowed-tools: mcp__plugin_<plugin>_<server>__*` in a skill replaces the per-tool prompts with one prompt to run the skill. | ✔ |
| 8 | CLI installs show up in the Desktop Code tab, and the reverse. A local-directory marketplace is read in place, so a rebuild needs only `/reload-plugins`. | ✔ |
| 9 | `claude plugin validate --strict` flags `perseus-claude-plugin` as reading like an Anthropic plugin and rejects non-kebab-case names such as `@khanacademy/perseus`. Chosen: plugin `perseus` in marketplace `khanacademy` (settings key `perseus@khanacademy`). | ✔ |
| 10 | The MCP server name comes from `name` in the bundle's `manifest.json` and is scoped by the plugin: tools are `mcp__plugin_<plugin>_<server>__<tool>`. Chosen: server `perseus`, so one rule (`mcp__plugin_perseus_perseus`) covers all tools. | ✔ |
| 11 | "Use the perseus skill" was ambiguous with the user's own `perseus-*` skills. Real skill names and descriptions must be distinct. | ℹ |
| 12 | The plugin icon at `.claude-plugin/icon.png` isn't shown in Desktop's plugin list. | ℹ |

## Notes for later tasks

- PER-4749: Perseus's `pnpm build` (`config/build/build-packages.ts`) builds every `packages/*` directory as a browser library and requires `exports`. Skip the plugin package there, and build the MCP server with its own Vite config (Node target, all dependencies bundled).
- `claude plugin validate` needs a Claude Code install, so CI needs one to run it.
- The install instructions include a manual "turn on auto-update" step (managed settings deferred).
