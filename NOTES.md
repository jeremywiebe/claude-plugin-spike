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
| 13 | Claude Desktop *extensions* run `.mcpb` bundles on the app's own Node; Claude Code *plugins* don't, even inside the Desktop Code tab. | ℹ |

## Launcher test (macOS, Claude Code 2.1.331)

The server now starts from `.mcp.json`: `sh ${CLAUDE_PLUGIN_ROOT}/scripts/launch.sh ${CLAUDE_PLUGIN_DATA}`. The launcher downloads a pinned Node (v22.12.0) into `${CLAUDE_PLUGIN_DATA}/node/<version>-<platform>/`, verifies its SHA-256, and runs the server with it. Timings are in `${CLAUDE_PLUGIN_DATA}/launch.log`.

| # | Finding | Result |
| --- | --- | --- |
| 14 | The server runs on the downloaded Node (`~/.claude/plugins/data/perseus-khanacademy/node/v22.12.0-darwin-arm64/bin/node`), not the system Node. | ✔ |
| 15 | Cold start (with download), one Mac on a fast network: 4.2 s from launch to server ready. Download, checksum and extract take 2.8 s; the first run of the new binary adds 1.4 s. Claude Code waits for it. | ✔ |
| 16 | Warm start, same Mac: 124–655 ms from launch to server ready. Every new session or reload starts its own server. | ✔ |
| 17 | Size: 46 MB download, 188 MB extracted (`bin/node` alone is 116 MB). Nice-to-have: keep only `bin/node` after extracting. | ℹ |
| 18 | Risk: a slow network could push the first start past Claude Code's startup wait, and the failure is then cached for 15 minutes. | ⚠ |
| 19 | `.mcp.json` declares the server directly, so the `mcpb` CLI and pack step aren't needed, and the project-scope rule that skips `.mcpb` servers no longer applies. `plugin.json` declares `network.hosts: ["nodejs.org"]`. | ✔ |
| 20 | With no `node` on `PATH` (mise shim and install hidden), the server still starts on the downloaded Node. With no system Node and no cached download, the launcher downloaded Node (2.8 s) and the server was ready 4.3 s after launch. This settles the runtime question. | ✔ |

## Bash() test (macOS, Claude Code 2.1.331)

The `bash-hello` skill runs `${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/hello.js` through Bash, with `allowed-tools: Bash(${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node:*)`.

| # | Finding | Result |
| --- | --- | --- |
| 21 | Claude Code replaces `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` in skill text, so Claude sees and runs real paths. | ✔ |
| 22 | The script runs on the downloaded Node through Bash. | ✔ |
| 23 | `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` aren't set inside Bash commands. Scripts must get paths from the skill, as arguments. | ℹ |
| 24 | Variables are also replaced in `allowed-tools`: after the one prompt to run the skill (in a new folder), the Bash call ran without a prompt. | ✔ |
| 25 | Bash-only would still need the downloaded Node to exist first; today only the MCP launcher downloads it. | ℹ |

## Distribution test (macOS, Claude Code 2.1.331)

A workflow on `main` builds the plugin, creates the release `@khanacademy/perseus-claude-plugin@<version>` with the zip, writes `marketplace.json` (`archive` source + `sha256`), and replaces it on the fixed `claude-plugin-latest` release.

| # | Finding | Result |
| --- | --- | --- |
| 26 | Desktop's "+ Add" marketplace box only takes a GitHub `owner/repo` or a Git URL. The release URL for `marketplace.json` is rejected: "no manifest found at .claude-plugin/marketplace.json". | ✘ |
| 27 | `claude plugin marketplace add <github.com URL>` treats any `github.com` URL as a Git repo (appends `.git`) and fails to clone. | ✘ |
| 28 | An `extraKnownMarketplaces` entry with `"source": {"source": "url", "url": "<release URL>"}` in `~/.claude/settings.json` works: the marketplace loads (through GitHub's redirect) after a restart. It shows at the bottom of Plugins → Discover, under "On this computer". | ✔ |
| 29 | Installing from the `archive` source works: the tag contains `@` and `/`, the `sha256` check passes, and the plugin lands in `~/.claude/plugins/cache/khanacademy/perseus/0.2.0`. | ✔ |
| 30 | The data folder (`~/.claude/plugins/data/perseus-khanacademy`) depends on the plugin and marketplace names only, so it survives reinstalls and the downloaded Node is reused. | ℹ |
| 31 | So authors can't add our marketplace through the UI or `marketplace add`; they need the settings entry (by hand, a script, or managed settings). Alternatives: host `marketplace.json` off `github.com` (e.g. GitHub Pages), or list the plugin in an existing marketplace repo such as `Khan/khan-marketplace`. | ⚠ |
| 32 | Auto-update works from the `url` marketplace: after 0.3.0 was released, Claude Code installed it about 5 minutes later (`installed_plugins.json`), and a new session ran 0.3.0 on the same downloaded Node. The "Plugin updated" notice wasn't noticed in the open session. | ✔ |
| 34 | `claude plugin uninstall` deletes the plugin's data folder, including the downloaded Node. Whether it also removes the `enabledPlugins` entry is unconfirmed: the entry may have been removed by hand (see #58). | ℹ |
| 35 | With only `extraKnownMarketplaces` (url source) and `enabledPlugins: {"perseus@khanacademy": true}` in `~/.claude/settings.json`, restarting Desktop installed the plugin with no other step. So author setup can be one settings paste. | ✔ |
| 36 | Two sessions started at once both downloaded Node at the same time; the launcher's move-into-place handled it and both servers came up (5.4 s and 6.8 s). | ✔ |
| 37 | Decision: authors add the marketplace through `~/.claude/settings.json` (`extraKnownMarketplaces` with a `url` source, plus `enabledPlugins`), by hand or with a script. No GitHub Pages hosting. | ✔ |
| 38 | A mid-session update switches skills to the new version right away, but the MCP server keeps running the old one until `/reload-plugins` or a new session. | ℹ |

## Real Perseus call through Bash (0.3.1)

`scripts/perseus-check.mjs` bundles the published `@khanacademy/perseus-core` 42.6.0 and `@khanacademy/perseus-score` 10.0.2 with Vite (Node target, all dependencies inlined; 301 KB, plugin zip 191 KB). The `perseus-check` skill runs it through Bash on the downloaded Node.

| # | Finding | Result |
| --- | --- | --- |
| 39 | `validate` (parse and migrate) and `score` (expected vs. actual per answer) work with the real Perseus code: on the sample, 4 scored correct and 5 incorrect, as expected. | ✔ |
| 40 | Speed: `validate` 2 ms and `score` 54 ms inside the script; about 0.1 s per call including Node start. | ✔ |
| 41 | No permission prompt for either Bash call after the skill prompt: `allowed-tools` with the substituted path pre-approves the script. | ✔ |
| 42 | Not covered: linting (`perseus-linter` needs the Markdown parse tree), the write hook as a command hook, and a preview server without MCP (see #49–57). | ℹ |

## Write hook (0.3.2)

`hooks/hooks.json` runs `perseus-check.mjs hook` on `PostToolUse` for `Write|Edit`. The script reads the tool call from stdin, validates the written file if it ends in `.perseus.json`, and exits 2 with the errors on stderr.

| # | Finding | Result |
| --- | --- | --- |
| 43 | `${CLAUDE_PLUGIN_DATA}` and `${CLAUDE_PLUGIN_ROOT}` are substituted in a plugin hook command, so the hook runs the script on the downloaded Node. | ✔ |
| 44 | Writing an invalid item fired the hook (logged in `hook.log`), and Claude saw "At (root).question -- expected object, but got 3" in the same turn. No permission prompt for the hook. | ✔ |
| 45 | The parser is lenient: missing fields get defaults, so only wrong types fail (`{"broken": true}` passes). The real hook should also lint. | ℹ |
| 46 | `PostToolBatch` exists (once per batch, no matcher, can inject context or block), but `PostToolUse` fits better: it runs only on writes and gives per-file feedback while Claude keeps working. | ℹ |
| 47 | The hook fires on every Write/Edit in every session and project once the plugin is installed for the user (25 non-item writes logged as `skipped` in about an hour, including other repos), costing one Node start each. When asked to create an item, Claude also ran the `perseus-check` skill on its own to validate and score it. | ℹ |
| 48 | Decision: keep the hook unfiltered (`Write|Edit`). An `if` field (`"Edit(**/*.perseus.json)"`, one rule per handler) could skip non-item writes, but the cost is small and it can be added later. Writes through Bash aren't caught either way; the skill tells Claude to use Write/Edit, and the preview validates every change it sees. | ✔ |

## Preview without MCP: plugin monitor (local `--plugin-dir`, Claude Code 2.1.332)

A plugin monitor (`monitors/monitors.json`) runs `preview-service.mjs --serve` through the launcher, the first time the `perseus-preview` skill runs. The service listens on a random `127.0.0.1` port, writes a registry entry to `${CLAUDE_PLUGIN_DATA}/preview/<session-id>.json` (pid, port, token, cwd) and prints one ready line. `preview-service.mjs --preview` finds the entry and sends `POST /preview` with the token.

| # | Finding | Result |
| --- | --- | --- |
| 49 | Monitors start under `--plugin-dir`. `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` are substituted in the monitor command, and it runs in the session's working directory. A monitor exit shows up as a "stream ended" notification. | ✔ |
| 50 | `when: "on-skill-invoke:<skill>"` only fires with the plugin-qualified name (`on-skill-invoke:perseus:perseus-preview`). The plain skill name never starts the monitor, and nothing reports the mismatch. | ⚠ |
| 51 | The service was ready about 0.2 s after the monitor started, and its ready line reached Claude about 2 s after the skill ran. | ✔ |
| 52 | The monitor's process gets `CLAUDE_CODE_SESSION_ID` (the same id Bash calls see), `CLAUDE_PID` and `CLAUDE_CODE_MESSAGING_SOCKET`. None of these were found in the docs. Keying the registry by session id let `--preview` find its session's service. | ✔ |
| 53 | The service's parent is the monitor's shell, not Claude Code, so a parent-pid search can't link Bash calls to the service. | ℹ |
| 54 | Default sandbox: a sandboxed Bash call can neither create nor connect to a Unix socket (`EPERM`), and can't connect to the service on `127.0.0.1` either (`EPERM`). Connecting works only with `allowLocalBinding` / `localhost` in the sandbox settings, as the Perseus repo has. | ✘ |
| 55 | In auto mode, Claude's unsandboxed retry of the blocked `--preview` call was refused by the classifier ("Undermining Oversight") before it ran, with no prompt. | ✘ |
| 56 | After a session quit, the service was gone but never logged `stopping` and left its files behind: it was most likely killed with SIGKILL, so cleanup handlers don't run. Registry entries would need pruning. | ⚠ |
| 57 | Decision: keep the preview in the MCP server. An MCP tool call isn't sandboxed and needs no discovery or registry; the monitor route needs sandbox settings or a file-based mailbox, plus pruning, on an experimental feature. | ✔ |

## Release tests (0.4.0 and 0.4.1, installed from GitHub Releases, Claude Code 2.1.332)

Every check ran on a plugin installed and updated from the release marketplace, in the terminal (`entrypoint cli`) and the Desktop Code tab (`entrypoint claude-desktop`). Evidence is in `launch.log`, `check.log` and `hook.log` in the plugin's data folder.

| # | Finding | Result |
| --- | --- | --- |
| 58 | Fresh install: `claude plugin uninstall` removed the data folder. The `enabledPlugins` entry was also gone afterwards, but it may have been removed by hand, so whether uninstall removes it is unconfirmed. After re-adding `enabledPlugins`, the next start installed the plugin, the launcher downloaded Node (3.2 s) and the server was ready 4.8 s after launch. | ✔ |
| 59 | The start-up install used the cached marketplace copy, so it installed 0.3.2 although 0.4.0 was released. Plugins load from the cache at session start; the auto-update refresh runs after the first message, after a random delay of up to ten minutes (here about 3 minutes), and updated the plugin to 0.4.0 on disk. | ⚠ |
| 60 | A release made during a session wasn't picked up by that session's auto-update, which had already run once; a new session installed 0.4.1 within a minute of its first message. `/reload-plugins` reloads installed plugins but doesn't refresh the marketplace. | ⚠ |
| 61 | No Node on `PATH` (terminal started without mise's shims): `launch.log` shows `node on PATH: none`, and the server ran on the downloaded Node v22.12.0. The Desktop app has mise's shims on its `PATH` on this machine, so the no-Node case was only tested in the terminal. | ✔ |
| 62 | `runtime_info`/`hello_preview`, `perseus-check` validate and score (4/4 answers as expected), and the write hook on an invalid item all work from the release in both the terminal and Desktop. The hook also fires for Desktop sessions in other projects and skips non-item files. | ✔ |
| 63 | Under the sandbox, a skill's `Bash()` script can read the plugin's cache and data folders but can't write to `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins` is write-denied). 0.4.0's `check.log` write crashed `perseus-check` with `EPERM`; 0.4.1 falls back to `$TMPDIR` and ran sandboxed with no crash or retry. Hooks run outside the sandbox and write to the data folder normally. The real plugin's scripts must not depend on writing to the data folder. | ⚠ |
| 64 | Changesets: `pnpm changeset version` with a hand-written changeset produced 0.4.0 (minor) and 0.4.1 (patch), and the release workflow published each on push. | ✔ |
| 65 | The hook error Claude shows prints the command with `${CLAUDE_PLUGIN_DATA}` unexpanded; the command itself ran with the real path. Display only. | ℹ |

## Changesets test

| # | Finding | Result |
| --- | --- | --- |
| 33 | With Perseus's Changesets config (v2), a changeset that targets only the private `@khanacademy/perseus-claude-plugin` bumps it: `changeset status` lists 0.3.1, and `changeset version` writes 0.3.1 to `package.json` and a `CHANGELOG.md`. No npm publish happens, so the release step must check the plugin's tag, not `published-packages`. | ✔ |

Timings in #15–16 depend heavily on network speed and the machine; treat them as one data point, not a benchmark.

## Notes for later tasks

- PER-4749: Perseus's `pnpm build` (`config/build/build-packages.ts`) builds every `packages/*` directory as a browser library and requires `exports`. Skip the plugin package there, and build the MCP server with its own Vite config (Node target, all dependencies bundled).
- `claude plugin validate` needs a Claude Code install, so CI needs one to run it.
- The install instructions include a manual "turn on auto-update" step (managed settings deferred).
- Logging in the real plugin: write logs to `os.tmpdir()` only, never `${CLAUDE_PLUGIN_DATA}`. Sandboxed `Bash()` calls get a sandbox-allowed `TMPDIR` (e.g. `/tmp/claude-501`); hooks and unsandboxed calls use the user's temp folder, so a log can be in either place. `CLAUDE_CODE_TMPDIR` points at the same folder in Desktop but is undocumented and wasn't in the terminal monitor's environment. `${CLAUDE_PLUGIN_DATA}` then only holds the downloaded Node.
