// Finds a Chromium-based browser binary for the e2e test.
// Chrome for Testing / Chromium / Brave prefer: --load-extension works there
// (branded Google Chrome ignores that flag, so the test needs another binary).
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

function globChromeForTesting() {
  const base = path.join(os.homedir(), ".cache", "puppeteer", "chrome");
  if (!fs.existsSync(base)) return [];
  const out = [];
  for (const d of fs.readdirSync(base)) {
    for (const sub of ["chrome-win64", "chrome-win32", "chrome-linux64", "chrome-mac-arm64", "chrome-mac-x64"]) {
      const exe = sub.startsWith("chrome-win") ? "chrome.exe" : "chrome";
      const p = path.join(base, d, sub, exe);
      if (fs.existsSync(p)) out.push(p);
    }
  }
  return out;
}

export function findChrome() {
  const env = process.env.CHROME_PATH;
  if (env && fs.existsSync(env)) return env;
  const cands = [
    ...globChromeForTesting(),
    "C:/Program Files/Google/Chrome for Testing/Application/chrome.exe",
    "C:/Program Files/Chromium/Application/chrome.exe",
    "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/brave-browser",
  ];
  return cands.find((p) => p && fs.existsSync(p));
}
