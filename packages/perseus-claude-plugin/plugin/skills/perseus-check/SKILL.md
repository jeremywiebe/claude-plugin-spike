---
name: perseus-check
description: Use when the user asks to validate or score a .perseus.json item with the spike plugin's Bash-based checker.
allowed-tools: Bash(${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/perseus-check.mjs:*)
---

# Check a Perseus item through Bash

This skill runs the real Perseus parser and scorer as a script, without an
MCP tool. Run every command exactly as shown, with the item's absolute path.

## Validate

```
${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/perseus-check.mjs validate ${CLAUDE_PLUGIN_DATA} <item path>
```

## Score

Pass a JSON array of answers. Each answer has `expect` (`"correct"` or
`"incorrect"`) and `input`, the item's user input map. For a numeric-input
widget the input is `{"<widget id>": {"currentValue": "<typed text>"}}`.

```
${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/perseus-check.mjs score ${CLAUDE_PLUGIN_DATA} <item path> '<answers JSON>'
```

Report `ok`, any `errors`, each result's `expect`/`actual`/`matches`, and
`elapsedMs`. Say whether any Bash call asked for permission.
