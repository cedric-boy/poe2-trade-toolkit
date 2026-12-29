// Builds the shareable package: dist/appello-poe2-trade-watch-<version>.zip
// Run from the repo root:  node tools/build-dist.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const src = path.join(root, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8"));
const version = manifest.version;
const name = `appello-poe2-trade-watch-${version}`;
const distDir = path.join(root, "dist");
const stageRoot = path.join(distDir, name);
fs.rmSync(stageRoot, { recursive: true, force: true });
fs.mkdirSync(path.join(stageRoot, "lib"), { recursive: true });
fs.mkdirSync(path.join(stageRoot, "icons"), { recursive: true });

const files = [
  "manifest.json", "background.js", "content.js",
  "offscreen.html", "offscreen.js",
  "popup.html", "popup.js", "popup.css",
  "lib/filter.js",
  "icons/icon16.png", "icons/icon48.png", "icons/icon128.png",
];
for (const f of files) {
  const from = path.join(src, f);
  if (!fs.existsSync(from)) throw new Error("missing file: " + f);
  fs.copyFileSync(from, path.join(stageRoot, f));
}
const install = path.join(root, "INSTALL.txt");
if (fs.existsSync(install)) fs.copyFileSync(install, path.join(stageRoot, "INSTALL.txt"));

const zipPath = path.join(distDir, `${name}.zip`);
fs.rmSync(zipPath, { force: true });
// Python's zipfile writes forward-slash paths (PowerShell Compress-Archive does not).
try {
  execFileSync("python", [
    "-c",
    [
      "import os,sys,zipfile",
      "root, out = sys.argv[1], sys.argv[2]",
      "parent = os.path.dirname(root)",
      "with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:",
      "    for dp, dn, fn in os.walk(root):",
      "        for f in sorted(fn):",
      "            full = os.path.join(dp, f)",
      "            z.write(full, os.path.relpath(full, parent).replace(os.sep, '/'))",
    ].join("\n"),
    stageRoot, zipPath,
  ], { stdio: "inherit" });
} catch (e) {
  throw new Error("python3 is required to build the zip (python's zipfile writes forward-slash paths)");
}

const size = fs.statSync(zipPath).size;
console.log(`\nBUILT ${zipPath} (${(size / 1024).toFixed(1)} KB)`);
console.log("staged files:", files.join(", "), "+ INSTALL.txt");
