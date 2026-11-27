// Bundles the plugin's Node scripts into single files with every dependency
// inlined, so the plugin ships no node_modules. Node target, not browser.
import path from "node:path";

import {defineConfig} from "vite";

export default defineConfig({
    build: {
        ssr: path.join(import.meta.dirname, "src/perseus-check.js"),
        outDir: path.join(import.meta.dirname, "dist/scripts"),
        emptyOutDir: true,
        target: "node22",
        minify: false,
        rollupOptions: {
            output: {entryFileNames: "perseus-check.mjs"},
        },
    },
    ssr: {noExternal: true},
});
