// Spike preview service for PER-4748: can a plugin monitor run the preview
// server instead of an MCP server?
//
// Usage:
//   node preview-service.mjs --serve <plugin-data-dir>
//
// --serve starts an HTTP server on a random localhost port and a Unix socket
// for control messages, then prints one line with both addresses. A plugin
// monitor sends every stdout line to Claude as a notification, so stdout
// carries only that line; diagnostics go to <plugin-data-dir>/preview.log.
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";

function serve(dataDir) {
    const socketDir = path.join(dataDir, "preview");
    const socketPath = path.join(socketDir, `${process.pid}.sock`);
    const logPath = path.join(dataDir, "preview.log");
    fs.mkdirSync(socketDir, {recursive: true});

    function log(line) {
        fs.appendFileSync(
            logPath,
            `${new Date().toISOString()} pid ${process.pid} ${line}\n`,
        );
    }

    log(`starting (ppid ${process.ppid}, cwd ${process.cwd()})`);

    const httpServer = http.createServer((req, res) => {
        res.writeHead(200, {"content-type": "text/html; charset=utf-8"});
        res.end(
            `<!doctype html><title>Perseus preview</title>` +
                `<h1>Perseus preview service</h1>` +
                `<p>pid ${process.pid}, started from ${process.cwd()}</p>`,
        );
    });

    const controlServer = net.createServer((conn) => {
        conn.end(JSON.stringify({ok: true, pid: process.pid}) + "\n");
    });

    function shutdown(reason) {
        log(`stopping: ${reason}`);
        fs.rmSync(socketPath, {force: true});
        process.exit(0);
    }
    for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) {
        process.on(signal, () => shutdown(signal));
    }
    // A closed stdout means the monitor's reader is gone.
    process.stdout.on("error", () => shutdown("stdout closed"));

    function fail(what, error) {
        log(`failed to ${what}: ${error.message}`);
        console.log(
            `Perseus preview service failed to ${what}: ${error.message}`,
        );
        process.exit(1);
    }
    httpServer.on("error", (error) => fail("start HTTP server", error));
    controlServer.on("error", (error) => fail("create socket", error));

    httpServer.listen(0, "127.0.0.1", () => {
        controlServer.listen(socketPath, () => {
            const {port} = httpServer.address();
            const url = `http://127.0.0.1:${port}/`;
            log(`ready: ${url} ${socketPath}`);
            console.log(
                `Perseus preview service ready: url=${url} socket=${socketPath}`,
            );
        });
    });
}

const [command, dataDir] = process.argv.slice(2);
if (command === "--serve" && dataDir) {
    serve(dataDir);
} else {
    console.error("usage: preview-service.mjs --serve <plugin-data-dir>");
    process.exit(1);
}
