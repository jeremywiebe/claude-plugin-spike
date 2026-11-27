---
name: perseus-preview
description: Use when the user asks to start or open the spike plugin's preview service.
---

# Start the preview service

Running this skill starts the `preview` monitor, which runs the preview
service. The service prints one line, `Perseus preview service ready:
url=<url> socket=<path>`, which arrives as a notification from that monitor.

When the notification arrives, give the user the URL and the socket path,
exactly as printed. Say how long after this skill ran it arrived.
