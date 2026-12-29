import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";

// (Dec 28, Corban) Each build writes version.json: this build's id, plus notes for players made from the
// commit messages of changes to the game itself (src/ and public/), newest first. The game checks it to
// offer a reload when there's a newer version, and shows What's new.
const BUILD_ID = String(Date.now());
function versionFile() {
  let notes = [];
  try {
    const log = execSync('git log --no-merges -n 120 --format="%H%x1f%ct%x1f%s" -- src public', { encoding: "utf8" });
    notes = log.trim().split("\n").filter(Boolean).map(l => { const [sha, t, text] = l.split("\x1f"); return { id: sha.slice(0, 7), at: Number(t) * 1000, text }; });
  } catch { /* no git history: no notes */ }
  return { name: "homebase-version", generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ v: BUILD_ID, at: Date.now(), notes }) }); } };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  // Relative paths, so the same build works at the site root (Netlify) and under /homebase/ (GitHub Pages)
  base: "./",
  // A fresh number every build, added to sprite URLs so phones don't keep showing old art
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
});
