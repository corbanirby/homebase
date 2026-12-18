// Builds the Tree decay tool page from the game's own code: node tools/tree-decay/build.mjs
import { build } from "esbuild";
import fs from "node:fs";
const here = new URL(".", import.meta.url).pathname;
const r = await build({ entryPoints: [here + "main.js"], bundle: true, format: "iife", minify: true, write: false, target: "es2020" });
const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
fs.mkdirSync(here + "../../docs/concepts/tree-decay", { recursive: true });
const page = fs.readFileSync(here + "page.html", "utf8").replace("/*BUNDLE*/", () => js);
fs.writeFileSync(here + "../../docs/concepts/tree-decay/index.html", page);
console.log("tree decay:", Math.round(page.length / 1024), "KB");
