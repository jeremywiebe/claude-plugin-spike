---
name: hello-skill
description: Use when the user asks to test the spike plugin, check which Node runs its MCP server, or open the spike preview page.
allowed-tools: mcp__plugin_perseus_spike-hello__*
---

# Spike plugin check

1. Call the `runtime_info` tool and show the user `execPath` and `nodeVersion`.
2. Call the `hello_preview` tool and give the user the URL it returns.
