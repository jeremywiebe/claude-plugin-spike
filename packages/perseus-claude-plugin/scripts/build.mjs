// Assembles the plugin into dist/marketplace/:
//   dist/marketplace/
//   ├── .claude-plugin/marketplace.json   dev marketplace, relative source
//   └── perseus-claude-plugin/            the built plugin
//
// Run through `pnpm build` so `mcpb` resolves from node_modules/.bin.
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const packageDir = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(
    fs.readFileSync(path.join(packageDir, "package.json"), "utf8"),
);

const PLUGIN_NAME = "perseus";
const MARKETPLACE_NAME = "khanacademy";

const marketplaceDir = path.join(packageDir, "dist", "marketplace");
const pluginDir = path.join(marketplaceDir, PLUGIN_NAME);

fs.rmSync(path.join(packageDir, "dist"), {recursive: true, force: true});

// 1. Static plugin files.
fs.cpSync(path.join(packageDir, "plugin"), pluginDir, {recursive: true});

// 2. Pack the MCP server into the plugin.
fs.mkdirSync(path.join(pluginDir, "servers"), {recursive: true});
execFileSync(
    "mcpb",
    [
        "pack",
        path.join(packageDir, "mcp-server"),
        path.join(pluginDir, "servers", "spike-hello.mcpb"),
    ],
    {stdio: "inherit"},
);

// 3. Stamp the package version into plugin.json.
const pluginJsonPath = path.join(pluginDir, ".claude-plugin", "plugin.json");
const pluginJson = JSON.parse(fs.readFileSync(pluginJsonPath, "utf8"));
fs.writeFileSync(
    pluginJsonPath,
    JSON.stringify({...pluginJson, version: pkg.version}, null, 4) + "\n",
);

// 4. Dev marketplace pointing at the built plugin by relative path.
const marketplace = {
    name: MARKETPLACE_NAME,
    owner: {name: "Khan Academy"},
    description: "Khan Academy plugins for Claude Code.",
    plugins: [
        {
            name: PLUGIN_NAME,
            description: pluginJson.description,
            version: pkg.version,
            source: `./${PLUGIN_NAME}`,
        },
    ],
};
fs.mkdirSync(path.join(marketplaceDir, ".claude-plugin"), {recursive: true});
fs.writeFileSync(
    path.join(marketplaceDir, ".claude-plugin", "marketplace.json"),
    JSON.stringify(marketplace, null, 4) + "\n",
);

console.log(`Built ${PLUGIN_NAME}@${pkg.version} into ${marketplaceDir}`);
