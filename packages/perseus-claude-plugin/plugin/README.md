# Perseus (spike)

Placeholder plugin for the Perseus Claude plugin deployment spike
(PER-4748). It is not the real Perseus authoring plugin.

It ships one skill, `hello-skill`, and one MCP server, `perseus`, started by
a launcher that downloads its own Node on first run. The server reports which
Node runtime runs it and can start a local preview page on `127.0.0.1` to
check that the author's browser can open it.

No setup is needed beyond installing the plugin from its marketplace.
