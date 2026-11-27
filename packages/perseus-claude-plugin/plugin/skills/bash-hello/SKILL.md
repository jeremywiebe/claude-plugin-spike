---
name: bash-hello
description: Use when the user asks to run the spike plugin's Bash test, or to check which Node runs the plugin's scripts through Bash.
allowed-tools: Bash(${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node:*)
---

# Spike Bash check

1. Show the user the two paths below exactly as they appear in this skill,
   so we can see whether Claude Code replaced the variables:
   - Plugin root: `${CLAUDE_PLUGIN_ROOT}`
   - Plugin data: `${CLAUDE_PLUGIN_DATA}`
2. Run this command with the Bash tool, unchanged:

   ```
   ${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/hello.js
   ```

3. Show the user its output, and say whether the Bash call asked for
   permission.
