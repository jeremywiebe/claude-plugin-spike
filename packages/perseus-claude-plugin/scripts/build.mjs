// Assembles the plugin into dist/marketplace/:
//   dist/marketplace/
//   ├── .claude-plugin/marketplace.json   dev marketplace, relative source
//   └── perseus/                          the built plugin
import fs from "node:fs";
import path from "node:path";

import {build} from "vite";

const packageDir = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(
    fs.readFileSync(path.join(packageDir, "package.json"), "utf8"),
);

const PLUGIN_NAME = "perseus";
const MARKETPLACE_NAME = "khanacademy";

const marketplaceDir = path.join(packageDir, "dist", "marketplace");
const pluginDir = path.join(marketplaceDir, PLUGIN_NAME);

fs.rmSync(path.join(packageDir, "dist"), {recursive: true, force: true});

// 1. Plugin files: manifest, .mcp.json, launcher, server and skills.
fs.cpSync(path.join(packageDir, "plugin"), pluginDir, {recursive: true});

// 2. Bundle perseus-check (Perseus inlined) into the plugin's scripts/.
await build({
    configFile: path.join(packageDir, "vite.scripts.config.mjs"),
    logLevel: "warn",
});
fs.copyFileSync(
    path.join(packageDir, "dist", "scripts", "perseus-check.mjs"),
    path.join(pluginDir, "scripts", "perseus-check.mjs"),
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
