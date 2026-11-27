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

const [command, path, answers] = process.argv.slice(2);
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
