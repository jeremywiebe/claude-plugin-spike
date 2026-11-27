// Throwaway MCP server for the Perseus plugin deployment spike (PER-4748).
//
// Zero dependencies: speaks MCP's newline-delimited JSON-RPC over stdio by
// hand, so the bundle needs no node_modules. It answers two questions:
//   1. Which Node runs the MCP server the plugin's launcher starts?
//   2. Can a server started this way open a localhost page in the browser?
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const readline = require("node:readline");

// The server lives in <plugin-root>/server/.
function pluginVersion() {
    try {
        const manifest = path.join(__dirname, "..", ".claude-plugin", "plugin.json");
        return JSON.parse(fs.readFileSync(manifest, "utf8")).version;
    } catch {
        return "unknown";
    }
}

const SERVER_INFO = {name: "perseus", version: "0.1.0"};
let previewServer = null;

function runtimeInfo() {
    return {
        pluginVersion: pluginVersion(),
        entrypoint: process.env.CLAUDE_CODE_ENTRYPOINT ?? null,
        execPath: process.execPath,
        nodeVersion: process.version,
        platform: `${process.platform}-${process.arch}`,
        dirname: __dirname,
        cwd: process.cwd(),
        pathEnv: process.env.PATH,
        claudePluginRoot: process.env.CLAUDE_PLUGIN_ROOT ?? null,
        claudePluginData: process.env.CLAUDE_PLUGIN_DATA ?? null,
    };
}

function startPreview() {
    if (previewServer) {
        return Promise.resolve(previewServer.address().port);
    }
    return new Promise((resolve, reject) => {
        previewServer = http.createServer((req, res) => {
            res.writeHead(200, {"Content-Type": "text/html; charset=utf-8"});
            res.end(
                "<!doctype html><title>Spike preview</title>" +
                    "<h1>Hello from the spike preview server</h1>" +
                    `<pre>${JSON.stringify(runtimeInfo(), null, 2)}</pre>`,
            );
        });
        previewServer.on("error", reject);
        // Port 0 asks the OS for a random free port.
        previewServer.listen(0, "127.0.0.1", () => {
            resolve(previewServer.address().port);
        });
    });
}

const TOOLS = [
    {
        name: "runtime_info",
        description:
            "Report which Node binary and version run this MCP server, " +
            "plus its paths and plugin environment variables.",
        inputSchema: {type: "object", properties: {}},
    },
    {
        name: "hello_preview",
        description:
            "Start (or reuse) a local preview page on 127.0.0.1 with a " +
            "random port and return its URL.",
        inputSchema: {type: "object", properties: {}},
    },
];

async function callTool(name) {
    if (name === "runtime_info") {
        return JSON.stringify(runtimeInfo(), null, 2);
    }
    if (name === "hello_preview") {
        const port = await startPreview();
        return `Preview running at http://127.0.0.1:${port}/`;
    }
    throw new Error(`Unknown tool: ${name}`);
}

function send(message) {
    process.stdout.write(JSON.stringify(message) + "\n");
}

async function handle(message) {
    const {id, method, params} = message;
    // Notifications (no id) need no reply.
    if (id === undefined) {
        return;
    }
    try {
        let result;
        if (method === "initialize") {
            result = {
                protocolVersion: params?.protocolVersion ?? "2025-06-18",
                capabilities: {tools: {}},
                serverInfo: SERVER_INFO,
            };
        } else if (method === "tools/list") {
            result = {tools: TOOLS};
        } else if (method === "tools/call") {
            const text = await callTool(params.name);
            result = {content: [{type: "text", text}]};
        } else if (method === "ping") {
            result = {};
        } else {
            send({
                jsonrpc: "2.0",
                id,
                error: {code: -32601, message: `Method not found: ${method}`},
            });
            return;
        }
        send({jsonrpc: "2.0", id, result});
    } catch (error) {
        send({
            jsonrpc: "2.0",
            id,
            result: {
                content: [{type: "text", text: String(error)}],
                isError: true,
            },
        });
    }
}

// Log to stderr so it never corrupts the stdio protocol stream.
console.error(`perseus starting: ${JSON.stringify(runtimeInfo())}`);

// Spike instrumentation: the launcher passes its log file and start time.
const launchLog = process.env.PERSEUS_LAUNCH_LOG;
if (launchLog) {
    const launchStart = Number(process.env.PERSEUS_LAUNCH_START_MS);
    const now = Date.now();
    fs.appendFileSync(
        launchLog,
        `${now} server ready (${now - launchStart} ms after launch, ` +
            `${process.execPath} ${process.version})\n`,
    );
}

readline
    .createInterface({input: process.stdin})
    .on("line", (line) => {
        if (line.trim() === "") {
            return;
        }
        let message;
        try {
            message = JSON.parse(line);
        } catch {
            console.error(`perseus: unparseable line: ${line}`);
            return;
        }
        handle(message);
    });
