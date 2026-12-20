// Builds the Homebase simulator page from the game's own code: node tools/homebase-sim/build.mjs
import { build } from "esbuild";
import fs from "node:fs";
const here = new URL(".", import.meta.url).pathname;
const r = await build({ entryPoints: [here + "main.js"], bundle: true, format: "iife", minify: true, write: false, target: "es2020", loader: { ".jsx": "jsx" }, jsx: "automatic", define: { "process.env.NODE_ENV": "\"production\"", "import.meta.env.BASE_URL": "\"https://corbanirby.github.io/homebase/\"" } });
const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const page = fs.readFileSync(here + "page.html", "utf8").replace("/*BUNDLE*/", () => js);
fs.writeFileSync(here + "../../docs/concepts/homebase-sim/index.html", page);
console.log("homebase simulator:", Math.round(page.length / 1024), "KB");
