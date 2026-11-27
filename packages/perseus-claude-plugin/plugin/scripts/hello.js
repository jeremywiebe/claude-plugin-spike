// Spike script for the "Direct calls instead of MCP tools" question
// (PER-4748): Claude runs it through Bash() on the plugin's downloaded Node.
// It reports which Node runs it and which plugin variables Bash passes on.
console.log(
    JSON.stringify(
        {
            execPath: process.execPath,
            nodeVersion: process.version,
            scriptPath: __filename,
            cwd: process.cwd(),
            claudePluginRoot: process.env.CLAUDE_PLUGIN_ROOT ?? null,
            claudePluginData: process.env.CLAUDE_PLUGIN_DATA ?? null,
        },
        null,
        2,
    ),
);
