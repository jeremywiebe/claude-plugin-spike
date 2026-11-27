// Spike preview service for PER-4748: can a plugin monitor run the preview
// server instead of an MCP server?
//
// Usage:
//   node preview-service.mjs --serve <plugin-data-dir>
//   node preview-service.mjs --preview <plugin-data-dir> <item path>
//
// --serve starts an HTTP server on a random localhost port, writes a registry
// entry so --preview can find it, then prints one ready line. A plugin
// monitor sends every stdout line to Claude as a notification, so stdout
// carries only that line; diagnostics go to <plugin-data-dir>/preview.log.
//
// --preview finds this session's service through the registry and asks it to
// show an item. It prints one JSON object.
//
// Registry entries live in <plugin-data-dir>/preview/<key>.json, where <key>
// is $CLAUDE_CODE_SESSION_ID when Claude Code sets it, else the service pid.
// Control requests must carry the entry's token, so other local processes
// (a web page, say) can't drive the service.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const TOKEN_HEADER = "x-perseus-token";

function registryDir(dataDir) {
    return path.join(dataDir, "preview");
}

function serve(dataDir) {
    const sessionId = process.env.CLAUDE_CODE_SESSION_ID ?? null;
    const key = sessionId ?? String(process.pid);
    const entryPath = path.join(registryDir(dataDir), `${key}.json`);
    const logPath = path.join(dataDir, "preview.log");
    const token = crypto.randomBytes(16).toString("hex");
    const items = [];
    fs.mkdirSync(registryDir(dataDir), {recursive: true});

    function log(line) {
        fs.appendFileSync(
            logPath,
            `${new Date().toISOString()} pid ${process.pid} ${line}\n`,
        );
    }

    log(
        `starting (ppid ${process.ppid}, cwd ${process.cwd()}, ` +
            `session ${sessionId ?? "unknown"})`,
    );

    function page() {
        const list = items
            .map((item) => `<li>${item.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</li>`)
            .join("");
        return (
            `<!doctype html><title>Perseus preview</title>` +
            `<h1>Perseus preview service</h1>` +
            `<p>pid ${process.pid}, started from ${process.cwd()}</p>` +
            `<h2>Previewed items</h2><ul>${list}</ul>`
        );
    }

    function handlePreview(req, res, url) {
        if (req.headers[TOKEN_HEADER] !== token) {
            res.writeHead(403).end();
            return;
        }
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
            let itemPath;
            try {
                itemPath = JSON.parse(body).path;
            } catch {
                itemPath = undefined;
            }
            res.writeHead(200, {"content-type": "application/json"});
            if (typeof itemPath !== "string" || !fs.existsSync(itemPath)) {
                res.end(JSON.stringify({ok: false, error: "no such file"}));
                return;
            }
            if (!items.includes(itemPath)) {
                items.push(itemPath);
            }
            log(`preview ${itemPath}`);
            res.end(JSON.stringify({ok: true, url: url.href}));
        });
    }

    const server = http.createServer((req, res) => {
        const url = new URL(req.url, `http://${req.headers.host}`);
        if (req.method === "POST" && url.pathname === "/preview") {
            handlePreview(req, res, new URL("/", url));
        } else if (req.method === "GET" && url.pathname === "/") {
            res.writeHead(200, {"content-type": "text/html; charset=utf-8"});
            res.end(page());
        } else {
            res.writeHead(404).end();
        }
    });

    function shutdown(reason) {
        log(`stopping: ${reason}`);
        fs.rmSync(entryPath, {force: true});
        process.exit(0);
    }
    for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) {
        process.on(signal, () => shutdown(signal));
    }
    // A closed stdout means the monitor's reader is gone.
    process.stdout.on("error", () => shutdown("stdout closed"));

    server.on("error", (error) => {
        log(`failed to start HTTP server: ${error.message}`);
        console.log(`Perseus preview service failed to start: ${error.message}`);
        process.exit(1);
    });

    server.listen(0, "127.0.0.1", () => {
        const {port} = server.address();
        const entry = {pid: process.pid, port, token, cwd: process.cwd(), sessionId};
        fs.writeFileSync(entryPath, JSON.stringify(entry, null, 4) + "\n", {
            mode: 0o600,
        });
        const url = `http://127.0.0.1:${port}/`;
        log(`ready: ${url} ${entryPath}`);
        console.log(`Perseus preview service ready: url=${url} registry=${entryPath}`);
    });
}

// Finds this session's registry entry: by session id when Claude Code sets
// it, else the entries started from this working directory.
function findEntry(dataDir) {
    const sessionId = process.env.CLAUDE_CODE_SESSION_ID;
    const dir = registryDir(dataDir);
    if (sessionId) {
        const entryPath = path.join(dir, `${sessionId}.json`);
        if (fs.existsSync(entryPath)) {
            return {entry: JSON.parse(fs.readFileSync(entryPath, "utf8")), via: "session id"};
        }
    }
    const matches = fs.existsSync(dir)
        ? fs
              .readdirSync(dir)
              .filter((name) => name.endsWith(".json"))
              .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")))
              .filter((entry) => entry.cwd === process.cwd())
        : [];
    if (matches.length === 1) {
        return {entry: matches[0], via: "cwd"};
    }
    return {
        error:
            matches.length === 0
                ? "no preview service found for this session"
                : `${matches.length} preview services match this directory`,
    };
}

async function preview(dataDir, itemPath) {
    const found = findEntry(dataDir);
    if (found.error) {
        return {ok: false, error: found.error};
    }
    const {entry, via} = found;
    try {
        const res = await fetch(`http://127.0.0.1:${entry.port}/preview`, {
            method: "POST",
            headers: {[TOKEN_HEADER]: entry.token},
            body: JSON.stringify({path: path.resolve(itemPath)}),
        });
        return {...(await res.json()), foundVia: via};
    } catch (error) {
        return {ok: false, error: `service not reachable: ${error.cause?.code ?? error.message}`, foundVia: via};
    }
}

const [command, dataDir, itemPath] = process.argv.slice(2);
if (command === "--serve" && dataDir) {
    serve(dataDir);
} else if (command === "--preview" && dataDir && itemPath) {
    console.log(JSON.stringify(await preview(dataDir, itemPath), null, 2));
} else {
    console.error(
        "usage: preview-service.mjs --serve <plugin-data-dir>\n" +
            "       preview-service.mjs --preview <plugin-data-dir> <item path>",
    );
    process.exit(1);
}
