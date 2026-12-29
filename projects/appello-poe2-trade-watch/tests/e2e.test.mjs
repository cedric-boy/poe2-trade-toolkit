// End-to-end test of Appello POE2 Trade Watch against a local mock trade2 API.
// Verifies: query decode from URL blob → poll → baseline → new listing detection
// → dry-run log → auto-teleport whisper → in-demand continue → cooldown.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { WebSocketServer } from "ws";
import zlib from "node:zlib";
import puppeteer from "puppeteer-core";

import { findChrome } from "../tools/chrome-path.mjs";
const exe = findChrome();
if (!exe) { console.log("no Chromium/Chrome for Testing binary found (set CHROME_PATH)"); process.exit(2); }

const PORT = 8896;
const BASE = `http://127.0.0.1:${PORT}`;
const query = { status: { option: "securable" }, stats: [{ type: "and", filters: [] }] };
const blob = zlib.gzipSync(Buffer.from(JSON.stringify(query))).toString("base64url");
const PAGE_URL = `${BASE}/trade2/search/poe2/Standard/${blob}`;
const query2 = { ...query, filters: { type_filters: { filters: { category: { option: "weapon.staff" } } } } };
const blob2 = zlib.gzipSync(Buffer.from(JSON.stringify(query2))).toString("base64url");
const PAGE_URL2 = `${BASE}/trade2/search/poe2/Standard/${blob2}`;

// ---- mock state ----
const mock = {
  ids: ["old1", "old2"],
  listings: {
    old1: { price: { amount: 5, currency: "chaos" }, account: { name: "old#1", online: null }, indexed: "2026-12-27T00:00:00Z", hideout_token: "OLD1" },
    old2: { price: { amount: 9, currency: "chaos" }, account: { name: "old#2", online: null }, indexed: "2026-12-27T00:00:01Z", hideout_token: "OLD2" },
  },
  searchPosts: 0,
  searchTimes: [],
  fetchGets: 0,
  force429: 0,
  whisperPosts: [],
  lastSearchBody: null,
  wsConns: 0,
  wsSockets: [],
};

const itemFor = (id) => ({ name: "Test Item " + id, typeLine: "Diamond", baseType: "Diamond", rarity: "Unique" });

const server = http.createServer((req, res) => {
  let url = new URL(req.url, BASE);
  // new host (pathofexile2.com) uses the same handlers under /api/trade/...
  if (url.pathname.startsWith("/api/trade/")) {
    url = new URL(url.pathname.replace(/^\/api\/trade\//, "/api/trade2/") + url.search, BASE);
  }
  const json = (code, body) => {
    res.writeHead(code, {
      "content-type": "application/json",
      "x-rate-limit-account": "3:5:60",
      "x-rate-limit-account-state": "1:5:0",
      "x-rate-limit-ip": "8:10:60,15:60:120,60:300:1800,600:10800:3600",
      "x-rate-limit-ip-state": "1:10:0",
    });
    res.end(JSON.stringify(body));
  };

  if (req.method === "POST" && url.pathname === "/api/trade2/search/poe2/Standard") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      mock.searchPosts++;
      mock.searchTimes.push(Date.now());
      try { mock.lastSearchBody = JSON.parse(body); } catch {}
      if (mock.force429 > 0) {
        mock.force429--;
        res.writeHead(429, { "content-type": "application/json", "retry-after": "5",
          "x-rate-limit-ip": "8:10:60,15:60:120,60:300:1800,600:10800:3600",
          "x-rate-limit-ip-state": "8:10:120,15:60:120,60:300:0,600:10800:0" });
        res.end(JSON.stringify({ error: { code: 3, message: "Rate limit exceeded" } }));
        return;
      }
      json(200, { id: blob, complexity: 1, result: mock.ids.slice(), total: mock.ids.length });
    });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/trade2/fetch/")) {
    mock.fetchGets++;
    const ids = url.pathname.split("/").pop().split(",");
    const result = ids.map((id) => ({
      id,
      listing: mock.listings[id] || null,
      item: itemFor(id),
    })).filter((r) => r.listing);
    json(200, { result });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/trade2/whisper") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let parsed = null;
      try { parsed = JSON.parse(body); } catch {}
      mock.whisperPosts.push({ body: parsed, headers: req.headers });
      if (parsed && typeof parsed.continue === "string") {
        // real contract: { token: <original hideout_token>, continue: <continue token string> }
        if (parsed.token === "INDEMAND" && parsed.continue === "CONT1") return json(200, { success: true });
        return json(200, { error: { code: 2, message: "Invalid query" } });
      }
      if (parsed && parsed.token === "INDEMAND") return json(200, { continue: "CONT1" });
      if (parsed && (parsed.token === "TOK1" || parsed.token === "TOK2")) return json(200, { success: true });
      json(200, { error: { code: 7, message: "unknown token" } });
    });
    return;
  }

  if (url.pathname.startsWith("/trade2/") || url.pathname.startsWith("/trade/")) {
    res.writeHead(200, { "content-type": "text/html" });
    res.end("<!doctype html><html><head><title>mock trade</title></head><body><h1>mock trade2</h1></body></html>");
    return;
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("not found " + url.pathname);
});
const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  if (req.url && req.url.startsWith("/api/trade/live/poe2/")) {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  } else {
    socket.destroy();
  }
});
wss.on("connection", (ws) => {
  mock.wsConns++;
  mock.wsSockets.push(ws);
  ws.send(JSON.stringify({ auth: true }));
  ws.on("close", () => { mock.wsSockets = mock.wsSockets.filter((s) => s !== ws); });
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

// ---- test extension copy (same code, localhost matches) ----
const src = path.resolve("extension");
const testDir = path.resolve(".ext-e2e");
fs.rmSync(testDir, { recursive: true, force: true });
fs.mkdirSync(path.join(testDir, "lib"), { recursive: true });
fs.mkdirSync(path.join(testDir, "icons"), { recursive: true });
for (const f of ["manifest.json", "background.js", "content.js", "offscreen.html", "offscreen.js", "popup.html", "popup.js", "popup.css"]) {
  fs.copyFileSync(path.join(src, f), path.join(testDir, f));
}
fs.copyFileSync(path.join(src, "lib/filter.js"), path.join(testDir, "lib/filter.js"));
for (const f of ["icon16.png", "icon48.png", "icon128.png"]) {
  fs.copyFileSync(path.join(src, "icons", f), path.join(testDir, "icons", f));
}
const manifest = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8"));
manifest.host_permissions = ["http://127.0.0.1:8896/*"];
manifest.content_scripts = manifest.content_scripts.map((c) => ({ ...c, matches: ["http://127.0.0.1:8896/*"] }));
fs.writeFileSync(path.join(testDir, "manifest.json"), JSON.stringify(manifest, null, 2));

// ---- launch ----
const profile = path.resolve(".profile-e2e");
fs.rmSync(profile, { recursive: true, force: true });
const browser = await puppeteer.launch({
  executablePath: exe,
  headless: false,
  userDataDir: profile,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--no-sandbox", `--disable-extensions-except=${testDir}`, `--load-extension=${testDir}`, "--window-size=900,600"],
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, timeoutMs, label) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await fn()) return true;
    await sleep(300);
  }
  console.log("TIMEOUT waiting for", label);
  return false;
};

await sleep(2500);
const targets = await browser.targets();
const sw = targets.find((t) => t.type() === "service_worker");
if (!sw) { console.log("FAIL: no service worker (extension did not load)"); await browser.close(); server.close(); process.exit(1); }
const extId = new URL(sw.url()).host;
console.log("extension id:", extId);

// extension page to read/write storage
const ep = await browser.newPage();
await ep.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: "domcontentloaded" });
const setSettings = async (patch) => {
  await ep.evaluate(async (p) => {
    const cur = (await chrome.storage.local.get("settings_v1")).settings_v1 || {};
    const next = { ...cur, ...p };
    await chrome.storage.local.set({ settings_v1: next });
  }, patch);
};
const getLog = () => ep.evaluate(async () => (await chrome.storage.local.get("log_v1")).log_v1 || []);
await ep.evaluate(() => {
  window.__sounds = [];
  chrome.runtime.onMessage.addListener((m) => { if (m && m.type === "play-sound") window.__sounds.push(m.sound); });
});
const getState = () => ep.evaluate(async () => (await chrome.storage.local.get("watch_v1")).watch_v1 || {});

// open the mock trade page
const trade = await browser.newPage();
await trade.goto(PAGE_URL, { waitUntil: "domcontentloaded" });

// settings: armed, dry-run, fast poll
await setSettings({ enabled: true, autoTeleport: false, autoContinue: true, cooldownMs: 4000, pollMs: 3000, rules: {} });

// 1) baseline
const gotBaseline = await waitFor(async () => (await getLog()).some((e) => e.kind === "baseline"), 12000, "baseline");
console.log(gotBaseline ? "PASS baseline" : "FAIL baseline", "searchPosts:", mock.searchPosts);
const st1 = await getState();
console.log("state after baseline:", JSON.stringify(Object.values(st1.tabs)[0] && { baselineDone: Object.values(st1.tabs)[0].baselineDone, seen: Object.values(st1.tabs)[0].seen }));

// 2) new listing while dry-run
mock.ids.unshift("NEW1");
mock.listings.NEW1 = { price: { amount: 12, currency: "chaos" }, account: { name: "seller#1", online: null }, indexed: "2026-12-27T01:00:00Z", hideout_token: "TOK1" };
const gotWould = await waitFor(async () => (await getLog()).some((e) => e.kind === "would-teleport" && e.id === "NEW1"), 12000, "would-teleport");
console.log(gotWould ? "PASS dry-run would-teleport" : "FAIL would-teleport", "whisperPosts:", mock.whisperPosts.length);
console.log("log:", (await getLog()).map((e) => e.kind + (e.id ? ":" + e.id : "")).join(", "));

// 3) filters: set chaos cap 10 -> NEW1 (12c) must be skipped
await setSettings({ rules: { maxPrice: { chaos: 10 }, excludeAccounts: [] } });
mock.ids.unshift("NEW2");
mock.listings.NEW2 = { price: { amount: 12, currency: "chaos" }, account: { name: "seller#2", online: null }, indexed: "2026-12-27T01:00:01Z", hideout_token: "TOK2" };
const gotSkip = await waitFor(async () => (await getLog()).some((e) => e.kind === "skip" && e.id === "NEW2"), 12000, "skip over cap");
console.log(gotSkip ? "PASS price cap skip" : "FAIL price cap skip");

// 4) auto-teleport: listing under the cap, in-demand response
await setSettings({ autoTeleport: true, cooldownMs: 20000, rules: { maxPrice: { chaos: 20 }, excludeAccounts: [] } });
mock.ids.unshift("NEW3");
mock.listings.NEW3 = { price: { amount: 9, currency: "chaos" }, account: { name: "seller#3", online: null }, indexed: "2026-12-27T01:00:02Z", hideout_token: "INDEMAND" };
const gotWhisper = await waitFor(async () => mock.whisperPosts.length >= 2, 14000, "whisper + continue");
console.log(gotWhisper ? "PASS whisper in-demand flow" : "FAIL whisper flow");
console.log("whisper posts:", JSON.stringify(mock.whisperPosts.map((w) => ({ body: w.body, xrw: w.headers["x-requested-with"], ct: w.headers["content-type"] }))));
const logNow = (await getLog()).map((e) => e.kind + (e.result ? "(" + e.result + ")" : ""));
console.log("log tail:", logNow.slice(-8).join(", "));

// 5) cooldown: immediately another listing -> cooldown-skip
mock.ids.unshift("NEW4");
mock.listings.NEW4 = { price: { amount: 8, currency: "chaos" }, account: { name: "seller#4", online: null }, indexed: "2026-12-27T01:00:03Z", hideout_token: "TOK1" };
const before = mock.whisperPosts.length;
const gotCooldown = await waitFor(async () => (await getLog()).some((e) => e.kind === "cooldown-skip"), 12000, "cooldown skip");
const cooldownOk = gotCooldown && mock.whisperPosts.length === before;
console.log(gotCooldown ? "PASS cooldown skip" : "FAIL cooldown skip", "extra whispers:", mock.whisperPosts.length - before);

// 6) two tabs, same search -> one poll per cycle (session dedupe)
// (the rolling-minute budget was consumed by the burst above — reset it so the test window starts clean)
await setSettings({ pollMs: 5000 });
await ep.evaluate(async () => {
  const cur = (await chrome.storage.local.get("watch_v1")).watch_v1 || {};
  cur.searchStamps = [];
  for (const k of Object.keys(cur.tabs || {})) cur.tabs[k].nextPollAt = 0;
  await chrome.storage.local.set({ watch_v1: cur });
});
const trade2 = await browser.newPage();
await trade2.goto(PAGE_URL, { waitUntil: "domcontentloaded" });
await sleep(9000); // let the new tab do its own baseline and merge
const p0 = mock.searchPosts;
await sleep(11000);
const dedupeDelta = mock.searchPosts - p0;
console.log("search posts in 11s with 2 tabs on same search:", dedupeDelta, "(single-tab pace would be ~3-4, undeduped ~7-8)");
const dedupeOk = dedupeDelta <= 3;

// 6b) a second, different search: polls must never be closer than 1.5 s
await ep.evaluate(async () => {
  const cur = (await chrome.storage.local.get("watch_v1")).watch_v1 || {};
  cur.searchStamps = [];
  for (const k of Object.keys(cur.tabs || {})) cur.tabs[k].nextPollAt = 0;
  await chrome.storage.local.set({ watch_v1: cur });
});
const t3 = await browser.newPage();
await t3.goto(PAGE_URL2, { waitUntil: "domcontentloaded" });
await sleep(4000); // let the new tab baseline
const g0 = mock.searchTimes.length;
await sleep(14000);
const gaps = [];
const times = mock.searchTimes.slice(g0);
for (let i = 1; i < times.length; i++) gaps.push(times[i] - times[i - 1]);
const minGap = gaps.length ? Math.min(...gaps) : 99999;
console.log("search POST gaps with 2 different searches (ms):", JSON.stringify(gaps), "min", minGap);
const gapOk = times.length >= 3 && minGap >= 1300;
await t3.close();

// 6c) new host (pathofexile2.com style): /trade/search + Live Search WebSocket
await setSettings({ enabled: true, autoTeleport: true, autoContinue: true, cooldownMs: 0, pollMs: 3000, rules: { maxPrice: { chaos: 20 }, excludeAccounts: [] } });
await ep.evaluate(async () => {
  const cur = (await chrome.storage.local.get("watch_v1")).watch_v1 || {};
  cur.tabs = {}; cur.searchStamps = []; cur.lastSearchAt = 0;
  await chrome.storage.local.set({ watch_v1: cur });
});
const tNh = Date.now();
const nh = await browser.newPage();
await nh.goto(`${BASE}/trade/search/poe2/Standard/${blob}`, { waitUntil: "domcontentloaded" });
const gotBaseNh = await waitFor(async () => (await getLog()).some((e) => e.kind === "baseline" && (e.ts || 0) >= tNh - 500), 12000, "new-host baseline");
const gotLive = await waitFor(async () => (await getLog()).some((e) => e.kind === "live-connected"), 12000, "live search connected");
console.log("new host baseline:", gotBaseNh, "| ws connections:", mock.wsConns, "| live-connected:", gotLive);
mock.listings.WS1 = { price: { amount: 1, currency: "chaos" }, account: { name: "ws#1", online: null }, indexed: "2026-12-27T00:00:09Z", hideout_token: "WSOK" };
const postsBeforeWs = mock.whisperPosts.length;
const tPush = Date.now();
for (const s of mock.wsSockets) s.send(JSON.stringify({ count: 1, result: ["WS1"] }));
const gotWsWhisper = await waitFor(async () => mock.whisperPosts.length > postsBeforeWs, 5000, "ws push -> whisper");
const pushMs = Date.now() - tPush;
const wsBody = mock.whisperPosts[postsBeforeWs] && mock.whisperPosts[postsBeforeWs].body;
console.log(gotWsWhisper ? "PASS live push -> whisper" : "FAIL live push -> whisper", "in", pushMs, "ms", JSON.stringify(wsBody));
const liveOk = gotBaseNh && gotLive && gotWsWhisper && wsBody && wsBody.token === "WSOK";

// 7) 429 -> global penalty: no polling until penalty ends
// (the live socket is up, so polls are slow safety polls: nudge the schedule)
await ep.evaluate(async () => {
  const cur = (await chrome.storage.local.get("watch_v1")).watch_v1 || {};
  for (const k of Object.keys(cur.tabs || {})) cur.tabs[k].nextPollAt = 0;
  await chrome.storage.local.set({ watch_v1: cur });
});
mock.force429 = 1;
const got429 = await waitFor(async () => (await getLog()).some((e) => e.kind === "rate-limited" && e.scope === "search"), 14000, "rate-limited log");
const rlEntry = (await getLog()).filter((e) => e.kind === "rate-limited").pop();
const pAfter = mock.searchPosts;
await sleep(4000);
const duringPenalty = mock.searchPosts - pAfter;
console.log(got429 ? "PASS rate-limited logged" : "FAIL rate-limited log", JSON.stringify(rlEntry));
console.log("searches during penalty window (4s):", duringPenalty, "(expected 0)");

// 8) sound cue broadcast on teleport
const sounds = await ep.evaluate(() => window.__sounds || []);
console.log("sounds broadcast:", JSON.stringify(sounds));
const soundOk = sounds.includes("teleport");
const ctxInfo = await ep.evaluate(() => new Promise((r) => {
  chrome.runtime.getContexts ? chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] }, (c) => r((c || []).map((x) => x.documentUrl))) : r(["n/a"]);
}));
console.log("offscreen contexts:", JSON.stringify(ctxInfo));

// summary
const checks = {
  baseline: gotBaseline,
  dryRun: gotWould,
  priceCapSkip: gotSkip,
  whisperInDemand: gotWhisper,
  whisperBodyOk: mock.whisperPosts[0] && mock.whisperPosts[0].body && mock.whisperPosts[0].body.token === "INDEMAND" && mock.whisperPosts[0].headers["x-requested-with"] === "XMLHttpRequest",
  continueBodyOk: mock.whisperPosts[1] && mock.whisperPosts[1].body && mock.whisperPosts[1].body.continue === "CONT1" && mock.whisperPosts[1].body.token === "INDEMAND",
  cooldown: cooldownOk,
  searchBodyHasQuery: !!(mock.lastSearchBody && mock.lastSearchBody.query && mock.lastSearchBody.query.status),
  dedupeTwoTabs: dedupeOk,
  penaltyLogged: got429 && rlEntry && rlEntry.waitSec >= 310,
  serializedPolls: gapOk,
  livePush: !!liveOk,
  penaltyRespected: duringPenalty === 0,
  soundCue: soundOk,
};
console.log("\nCHECKS", JSON.stringify(checks, null, 2));

await browser.close();
server.close();
process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
