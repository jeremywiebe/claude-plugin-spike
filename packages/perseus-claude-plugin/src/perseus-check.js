// Spike CLI for the "Direct calls instead of MCP tools" question (PER-4748):
// validates and scores a .perseus.json item with the real Perseus packages,
// so a skill can call it through Bash() instead of an MCP tool.
//
// Usage:
//   node perseus-check.mjs validate <plugin-data-dir> <item.perseus.json>
//   node perseus-check.mjs score <plugin-data-dir> <item.perseus.json> '<answers JSON>'
//   node perseus-check.mjs hook <plugin-data-dir>
//
// <answers JSON> is an array of {expect: "correct" | "incorrect", input},
// where `input` is the item's user input map (widget id → user input).
// validate and score print one JSON object to stdout. Every run is logged to
// <plugin-data-dir>/check.log or hook.log with the plugin version (spike
// instrumentation).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
    isFailure,
    parseAndMigratePerseusItem,
} from "@khanacademy/perseus-core";
import {scorePerseusItem} from "@khanacademy/perseus-score";

// The bundled script lives in <plugin-root>/scripts/.
const PLUGIN_VERSION = (() => {
    try {
        const manifest = path.join(
            import.meta.dirname,
            "..",
            ".claude-plugin",
            "plugin.json",
        );
        return JSON.parse(fs.readFileSync(manifest, "utf8")).version;
    } catch {
        return "unknown";
    }
})();

// Logging is best-effort: a sandboxed Bash call can't write to the plugin's
// data folder, so fall back to the temp folder, and never fail a check
// because of logging. Returns the file written, or null.
function appendLog(dataDir, file, line) {
    const entry =
        `${new Date().toISOString()} plugin ${PLUGIN_VERSION} ` +
        `entrypoint ${process.env.CLAUDE_CODE_ENTRYPOINT ?? "unknown"} ` +
        `${line}\n`;
    for (const logPath of [
        path.join(dataDir, file),
        path.join(os.tmpdir(), `perseus-${file}`),
    ]) {
        try {
            fs.mkdirSync(path.dirname(logPath), {recursive: true});
            fs.appendFileSync(logPath, entry);
            return logPath;
        } catch {
            // Try the next location.
        }
    }
    return null;
}

function readItem(path) {
    const result = parseAndMigratePerseusItem(fs.readFileSync(path, "utf8"));
    if (isFailure(result)) {
        return {ok: false, error: result.detail.message};
    }
    return {ok: true, item: result.value};
}

function validate(path) {
    const parsed = readItem(path);
    return parsed.ok ? {ok: true} : {ok: false, errors: [parsed.error]};
}

function score(path, answersJson) {
    const parsed = readItem(path);
    if (!parsed.ok) {
        return {ok: false, errors: [parsed.error]};
    }
    const answers = JSON.parse(answersJson);
    const results = answers.map(({expect, input}) => {
        const outcome = scorePerseusItem(parsed.item.question, input, "en");
        const correct =
            outcome.type === "points" && outcome.earned === outcome.total;
        const actual = correct ? "correct" : "incorrect";
        return {
            expect,
            actual: outcome.type === "invalid" ? "invalid" : actual,
            matches: expect === actual,
            score: outcome,
        };
    });
    return {ok: results.every((r) => r.matches), results};
}

// PostToolUse hook mode: Claude Code passes the tool call as JSON on stdin.
// Validates the written file if it's a .perseus.json item. Exit code 2 sends
// stderr back to Claude in the same turn.
function hook(dataDir) {
    const event = JSON.parse(fs.readFileSync(0, "utf8"));
    const filePath = event.tool_input?.file_path ?? "";
    const log = (line) =>
        appendLog(dataDir, "hook.log", `${event.tool_name} ${filePath} ${line}`);
    if (!filePath.endsWith(".perseus.json")) {
        log("skipped");
        process.exit(0);
    }
    const result = validate(filePath);
    if (result.ok) {
        log("valid");
        process.exit(0);
    }
    log(`invalid: ${result.errors.join("; ")}`);
    console.error(
        `Perseus validation failed for ${filePath}:\n${result.errors.join("\n")}`,
    );
    process.exit(2);
}

const [command, dataDir, itemPath, answers] = process.argv.slice(2);
if (command === "hook" && dataDir) {
    hook(dataDir);
}
const start = performance.now();
let output;
if (command === "validate" && dataDir && itemPath) {
    output = validate(itemPath);
} else if (command === "score" && dataDir && itemPath && answers) {
    output = score(itemPath, answers);
} else {
    output = {
        ok: false,
        errors: [
            "usage: validate <data-dir> <file> | " +
                "score <data-dir> <file> <answers> | hook <data-dir>",
        ],
    };
}
output.elapsedMs = Math.round(performance.now() - start);
if (dataDir) {
    output.log = appendLog(
        dataDir,
        "check.log",
        `${command} ${itemPath ?? ""} ok=${output.ok} ${output.elapsedMs} ms`,
    );
}
console.log(JSON.stringify(output, null, 2));
