// Builds the Land grower tool page from the game's own code: node tools/land-grower/build.mjs
import { build } from "esbuild";
import fs from "node:fs";
const here = new URL(".", import.meta.url).pathname;
const r = await build({ entryPoints: [here + "main.js"], bundle: true, format: "iife", minify: true, write: false, target: "es2020" });
const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const page = fs.readFileSync(here + "page.html", "utf8").replace("/*BUNDLE*/", () => js);
fs.writeFileSync(here + "../../docs/concepts/land-grower/index.html", page);
console.log("land grower:", Math.round(page.length / 1024), "KB");
