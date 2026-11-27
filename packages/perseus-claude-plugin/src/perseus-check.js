// Spike CLI for the "Direct calls instead of MCP tools" question (PER-4748):
// validates and scores a .perseus.json item with the real Perseus packages,
// so a skill can call it through Bash() instead of an MCP tool.
//
// Usage:
//   node perseus-check.mjs validate <item.perseus.json>
//   node perseus-check.mjs score <item.perseus.json> '<answers JSON>'
//
// <answers JSON> is an array of {expect: "correct" | "incorrect", input},
// where `input` is the item's user input map (widget id → user input).
// Prints one JSON object to stdout.
import fs from "node:fs";

import {
    isFailure,
    parseAndMigratePerseusItem,
} from "@khanacademy/perseus-core";
import {scorePerseusItem} from "@khanacademy/perseus-score";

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
// stderr back to Claude in the same turn. Each run is logged to
// <data-dir>/hook.log so the spike can see that the hook fired.
function hook(dataDir) {
    const event = JSON.parse(fs.readFileSync(0, "utf8"));
    const filePath = event.tool_input?.file_path ?? "";
    const log = (line) =>
        fs.appendFileSync(
            `${dataDir}/hook.log`,
            `${new Date().toISOString()} ${event.tool_name} ${filePath} ${line}\n`,
        );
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

const [command, path, answers] = process.argv.slice(2);
if (command === "hook") {
    hook(path);
}
const start = performance.now();
let output;
if (command === "validate" && path) {
    output = validate(path);
} else if (command === "score" && path && answers) {
    output = score(path, answers);
} else {
    output = {ok: false, errors: ["usage: validate <file> | score <file> <answers>"]};
}
output.elapsedMs = Math.round(performance.now() - start);
console.log(JSON.stringify(output, null, 2));
