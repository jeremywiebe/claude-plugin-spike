# Perseus (spike)

Placeholder plugin for the Perseus Claude plugin deployment spike
(PER-4748). It is not the real Perseus authoring plugin.

It ships:

- `perseus-check`: a skill that validates and scores a `.perseus.json` item
  with the real Perseus packages, through a bundled script run with `Bash()`.
- A `PostToolUse` hook that validates every `.perseus.json` file Claude writes.
- `hello-skill` and the `perseus` MCP server, which report the Node runtime
  and open a local preview page on `127.0.0.1`.

A launcher downloads the plugin's own Node on first run. Logs go to the
plugin's data folder: `launch.log`, `check.log` and `hook.log`.
