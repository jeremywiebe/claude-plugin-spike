---
name: perseus-preview
description: Use when the user asks to start the spike plugin's preview service or to preview a .perseus.json item with it.
allowed-tools: Bash(${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/preview-service.mjs:*)
---

# Preview a Perseus item

Running this skill starts the `preview` monitor, which runs the preview
service. The service prints one line, `Perseus preview service ready:
url=<url> registry=<path>`, which arrives as a notification from that
monitor.

## Start the service

When the ready notification arrives, give the user the URL and the registry
path exactly as printed, and say how long after this skill ran it arrived.

## Preview an item

Run this exactly as shown, with the item's absolute path:

```
${CLAUDE_PLUGIN_DATA}/node/v22.12.0-darwin-arm64/bin/node ${CLAUDE_PLUGIN_ROOT}/scripts/preview-service.mjs --preview ${CLAUDE_PLUGIN_DATA} <item path>
```

It prints JSON. Report `ok`, `url` or `error`, and `foundVia`. Say whether
the Bash call asked for permission and whether it ran sandboxed.
