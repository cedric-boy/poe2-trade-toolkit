// POE2 Trade Watch v0.1.0 — service worker.
// Polls the trade2 REST API in each watched trade2 search tab (same-origin
// fetch performed by content.js), diffs new listing ids, fetches listing
// details, evaluates filters and (when armed + auto-teleport) fires the
// trade site's own Travel to Hideout request: POST /api/trade2/whisper.
importScripts("./lib/filter.js");
const evaluate = globalThis.Poe2Filter.evaluate;
const describe = globalThis.Poe2Filter.describe;

const SETTINGS_KEY = "settings_v1";
const STATE_KEY = "watch_v1";
const LOG_KEY = "log_v1";

const DEFAULT_SETTINGS = {
  enabled: false,          // arm switch (HUD checkbox / popup)
  autoTeleport: false,     // false = dry-run (log WOULD teleport)
  cooldownMs: 7000,        // customizable between teleports
  pollMs: 6000,            // poll interval (jittered ±15%)
  autoContinue: true,      // in-demand: send the second `continue` request automatically
  sound: true,             // sound cue when a teleport is fired / fails
  soundDryRun: false,      // softer blip on a dry-run match
  liveSearch: true,        // use the Live Search WebSocket on pathofexile2.com
  rules: { maxPrice: {}, excludeAccounts: [] },
};

const MAX_SEARCH_PER_MIN = 9;  // IP cap is 15/60s — leave room for the user's own searches
const MAX_LOG = 120;

// ---------------- storage helpers ----------------
async function getSettings() {
  const o = await chrome.storage.local.get(SETTINGS_KEY);
  const s = o[SETTINGS_KEY] || {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    rules: { ...DEFAULT_SETTINGS.rules, ...(s.rules || {}) },
  };
}

async function patchSettings(patch) {
  const cur = await getSettings();
  const next = { ...cur, ...patch };
  if (patch && patch.rules) next.rules = { ...cur.rules, ...patch.rules };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

async function getState() {
  const o = await chrome.storage.local.get(STATE_KEY);
  const st = o[STATE_KEY] || {};
  if (!st.tabs) st.tabs = {};
  if (typeof st.lastTeleportAt !== "number") st.lastTeleportAt = 0;
  if (!Array.isArray(st.searchStamps)) st.searchStamps = [];
  if (typeof st.penaltyUntil !== "number") st.penaltyUntil = 0;
  if (typeof st.backoffUntil !== "number") st.backoffUntil = 0;
  if (typeof st.consecutive429 !== "number") st.consecutive429 = 0;
  if (typeof st.last429At !== "number") st.last429At = 0;
  if (typeof st.lastSearchAt !== "number") st.lastSearchAt = 0;
  return st;
}
const saveState = (st) => chrome.storage.local.set({ [STATE_KEY]: st });

async function getLog() {
  const o = await chrome.storage.local.get(LOG_KEY);
  return Array.isArray(o[LOG_KEY]) ? o[LOG_KEY] : [];
}
async function addLog(entry) {
  try {
    const arr = await getLog();
    arr.push({ ts: Date.now(), ...entry });
    while (arr.length > MAX_LOG) arr.shift();
    await chrome.storage.local.set({ [LOG_KEY]: arr });
  } catch {}
}

// ---------------- offscreen ticker ----------------
async function ensureOffscreen() {
  try {
    if (chrome.offscreen && chrome.offscreen.hasDocument) {
      if (await chrome.offscreen.hasDocument()) return;
    } else if (chrome.runtime.getContexts) {
      const ctxs = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
      if (ctxs && ctxs.length) return;
    }
  } catch {}
  const reasonSets = [
    ["WORKERS", "AUDIO_PLAYBACK"],
    ["AUDIO_PLAYBACK", "LOCAL_STORAGE"],
    ["LOCAL_STORAGE", "AUDIO_PLAYBACK"],
  ];
  for (const reasons of reasonSets) {
    try {
      await chrome.offscreen.createDocument({
        url: "offscreen.html",
        reasons,
        justification: "1 s ticker that wakes the service worker to poll the trade2 API",
      });
      return;
    } catch (e) { /* try next reason */ }
  }
}

function playSound(sound) {
  try { chrome.runtime.sendMessage({ type: "play-sound", sound }).catch(() => {}); } catch {}
}

// ---------------- messaging to content script ----------------
async function sendToTab(tabId, msg) {
  try {
    return await chrome.tabs.sendMessage(tabId, msg);
  } catch (e) {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
      return await chrome.tabs.sendMessage(tabId, msg);
    } catch (e2) {
      return { ok: false, err: String(e2 || e) };
    }
  }
}

async function pushHud(tabId, s, ts) {
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: "HUD_UPDATE",
      state: { enabled: s.enabled, autoTeleport: s.autoTeleport, total: ts && ts.total != null ? ts.total : null, note: (ts && ts.wsNote) || "" },
    });
  } catch {}
}

async function broadcastHud(s) {
  try {
    const st = await getState();
    for (const key of Object.keys(st.tabs)) {
      const tabId = Number(key);
      if (!Number.isFinite(tabId)) continue;
      const ts = st.tabs[key];
      await pushHud(tabId, s, ts);
    }
  } catch {}
}

// ---------------- polling ----------------
const isTradeSearchUrl = (url) => /\/trade2?\/search\/poe2\/[^/]+\/[^/?#]+/i.test(url || "");
// new host: pathofexile2.com/trade/search/... (old host: .../trade2/search/...)
const isNewTradeUrl = (url) => /\/trade\/search\/poe2\//i.test(url || "");

function newTabState(url) {
  return {
    href: url, sessionKey: null, searchId: null, total: null,
    baselineDone: false, seen: [], nextPollAt: 0, pausedUntil: 0,
    failures: 0, lastPollAt: 0,
    // Live Search WebSocket state (new host only)
    wsStatus: "off", wsSearchId: null, wsAttempts: 0, wsNextConnectAt: 0, wsNote: "",
  };
}

function scheduleNext(ts, s, now, st) {
  let base = Math.max(3000, Math.min(30000, Number(s.pollMs) || 6000));
  if (st && now < (st.backoffUntil || 0)) base = Math.max(base, 9000);
  const jitter = 1 + (Math.random() * 0.3 - 0.15);
  ts.nextPollAt = now + Math.round(base * jitter);
}

// "1:10:0,3:60:0,4:300:0,131:10800:0" -> {10:1, 60:3, 300:4, 10800:131}
function parseRateWindows(headerValue) {
  const out = {};
  for (const part of String(headerValue || "").split(",")) {
    const [used, windowSec] = part.split(":").map(Number);
    if (Number.isFinite(used) && Number.isFinite(windowSec)) out[windowSec] = used;
  }
  return out;
}

// Header-driven pacing: slow down before GGG's sliding windows are saturated.
// x-rate-limit-ip:       "5:10:60,15:60:300,30:300:1800,600:21600:3600"  (max:window:penalty)
// x-rate-limit-ip-state: "1:10:0,1:60:0,7:300:0,709:21600:0"             (used:window:penalty)
function paceFromRateHeaders(ts, resp, now) {
  try {
    const r = resp.rate || {};
    const ipMax = parseRateWindows(r["x-rate-limit-ip"]);
    const ipUsed = parseRateWindows(r["x-rate-limit-ip-state"]);
    const accMax = parseRateWindows(r["x-rate-limit-account"]);
    const accUsed = parseRateWindows(r["x-rate-limit-account-state"]);
    const ratio = (used, max) => (max > 0 && typeof used === "number" ? used / max : null);
    const r60 = ratio(ipUsed[60], ipMax[60]);
    const r10 = ratio(ipUsed[10], ipMax[10]);
    const r5 = ratio(ipUsed[5], ipMax[5]);
    if (r60 != null) {
      if (r60 >= 0.85) ts.nextPollAt = Math.max(ts.nextPollAt, now + 15000);
      else if (r60 >= 0.65) ts.nextPollAt = Math.max(ts.nextPollAt, now + 9000);
    }
    if (r10 != null && r10 >= 0.6) ts.nextPollAt = Math.max(ts.nextPollAt, now + 4000);
    if (r5 != null && r5 >= 0.6) ts.nextPollAt = Math.max(ts.nextPollAt, now + 2500);
    const acc60 = ratio(accUsed[60], accMax[60]);
    const acc5 = ratio(accUsed[5], accMax[5]);
    if (acc5 != null && acc5 >= 0.67) ts.nextPollAt = Math.max(ts.nextPollAt, now + 2500);
    if (acc60 != null && acc60 >= 0.8) ts.nextPollAt = Math.max(ts.nextPollAt, now + 12000);
  } catch {}
}

// A 429 is an account/IP penalty: pause EVERYTHING and escalate on repeats.
// GGG's penalty for the search 15/60 s bucket is 120 s on the old host and
// 300 s on pathofexile2.com, and Retry-After can be shorter than the real
// penalty, so wait at least the 300 s floor + 10 s cushion, multiplied by the
// escalation, and never less than Retry-After (it can be 3600 for the 6 h bucket).
const PENALTY_FLOOR_SEC = 300;
const PENALTY_CUSHION_SEC = 10;
function applyGlobalPenalty(st, retryAfter, now) {
  st.consecutive429 = (st.consecutive429 || 0) + 1;
  st.last429At = now;
  const ra = Number(retryAfter) || 0;
  const mult = Math.min(4, Math.max(1, st.consecutive429));
  const wait = Math.min(7200, (Math.max(ra, PENALTY_FLOOR_SEC) + PENALTY_CUSHION_SEC) * mult);
  st.penaltyUntil = Math.max(st.penaltyUntil || 0, now + wait * 1000);
  st.backoffUntil = now + (wait + 45) * 1000;
  return wait;
}

function resultKind(r) {
  const j = (r && r.json) || {};
  if (j.success) return "success";
  if (j.continue) return "in-demand (continue token returned)";
  if (j.error) return `error ${j.error.code}: ${j.error.message}`;
  return r && r.status ? "status " + r.status : "no response";
}

async function teleport(tab, row, s, st, label) {
  const listing = row.listing || {};
  const token = listing.hideout_token || listing.whisper_token;
  if (!token) { await addLog({ kind: "no-token", ...label, id: row.id }); return; }

  if (s.sound) playSound("teleport");
  const r1 = await sendToTab(tab.id, { type: "WHISPER", token });
  const j1 = (r1 && r1.json) || {};
  await addLog({ kind: "whisper", status: r1 && r1.status, result: resultKind(r1), ...label, id: row.id });

  if (r1 && r1.status === 429) {
    const wait = applyGlobalPenalty(st, r1.retryAfter, Date.now());
    await addLog({ kind: "rate-limited", scope: "whisper", waitSec: wait });
    return;
  }
  if (j1.success) { st.lastTeleportAt = Date.now(); return; }

  if (j1.continue) {
    if (!s.autoContinue) {
      await addLog({ kind: "in-demand", note: "continue token returned; autoContinue is off", ...label });
      return;
    }
    // body must be { token: <original hideout_token>, continue: <continue token string> }
    const r2 = await sendToTab(tab.id, { type: "WHISPER", token, continueToken: j1.continue });
    const j2 = (r2 && r2.json) || {};
    await addLog({ kind: "whisper-continue", status: r2 && r2.status, result: resultKind(r2), ...label, id: row.id });
    if (j2.success) { st.lastTeleportAt = Date.now(); return; }
    if (j2.error) {
      await addLog({ kind: "whisper-error", code: j2.error.code, message: j2.error.message, ...label });
      if (s.sound) playSound("error");
    }
    return;
  }

  if (j1.error) {
    await addLog({ kind: "whisper-error", code: j1.error.code, message: j1.error.message, ...label });
    if (s.sound) playSound("error");
    if (j1.error.code === 8 || (r1 && r1.status === 401)) await addLog({ kind: "not-logged-in" });
  }
}

// serialise listing processing (poll results and live WS pushes must not interleave)
let processChain = Promise.resolve();
function withProcessLock(fn) {
  const run = processChain.then(fn, fn);
  processChain = run.then(() => {}, () => {});
  return run;
}

// Fetch listing details for new ids and act on them (filters -> cooldown -> whisper).
async function fetchAndAct(tab, ts, s, st, newIds) {
  for (let i = 0; i < newIds.length; i += 10) {
    const chunk = newIds.slice(i, i + 10);
    const fr = await sendToTab(tab.id, { type: "FETCH", ids: chunk, searchId: ts.searchId });
    if (!fr || !fr.ok || fr.status !== 200 || !fr.json || !Array.isArray(fr.json.result)) {
      await addLog({ kind: "fetch-fail", status: fr && fr.status, text: String((fr && fr.text) || "").slice(0, 160) });
      continue;
    }
    // arrival order: oldest indexed first
    const rows = fr.json.result.filter(Boolean).slice().sort((a, b) =>
      String((a.listing && a.listing.indexed) || "").localeCompare(String((b.listing && b.listing.indexed) || ""))
    );
    for (const row of rows) {
      const listing = row.listing || {};
      const item = row.item || {};
      const label = describe(listing, item);
      const ev = evaluate(listing, item, s.rules);
      if (!ev.ok) {
        await addLog({ kind: "skip", reason: ev.reason, ...label, id: row.id });
        continue;
      }
      if (!s.autoTeleport) {
        await addLog({ kind: "would-teleport", ...label, id: row.id, via: ts.wsStatus === "live" ? "live" : "poll" });
        if (s.sound && s.soundDryRun) playSound("blip");
        break; // one decision per cycle
      }
      const cd = Math.max(0, Number(s.cooldownMs) || 0);
      const since = st.lastTeleportAt ? Date.now() - st.lastTeleportAt : Infinity;
      if (since < cd) {
        await addLog({ kind: "cooldown-skip", remainingMs: cd - since, ...label, id: row.id });
        break;
      }
      await teleport(tab, row, s, st, label);
      break; // one action per cycle
    }
  }
}

// A Live Search WebSocket frame carried new listing ids -> act immediately.
async function handleLiveIds(tabId, ids) {
  const s = await getSettings();
  const st = await getState();
  const ts = st.tabs[String(tabId)];
  if (!ts || !s.enabled || !ts.baselineDone) return;
  const seen = new Set(ts.seen || []);
  const fresh = (ids || []).filter((id) => id && !seen.has(id));
  if (!fresh.length) return;
  ts.seen = [...(ts.seen || []), ...fresh].slice(-800);
  await saveState(st);

  const tabs = await chrome.tabs.query({});
  const tab = tabs.find((t) => String(t.id) === String(tabId));
  if (!tab) return;
  await withProcessLock(() => fetchAndAct(tab, ts, s, st, fresh));
  await saveState(st);
  await pushHud(tab.id, s, ts);
}

async function pollTab(tab, ts, s, st, now) {
  ts.lastPollAt = now;
  const resp = await sendToTab(tab.id, { type: "POLL" });

  if (!resp || !resp.ok) {
    ts.failures = (ts.failures || 0) + 1;
    scheduleNext(ts, s, now, st);
    await addLog({ kind: "poll-fail", err: (resp && resp.err) || "no response" });
    return;
  }
  if (resp.status === 429) {
    const wait = applyGlobalPenalty(st, resp.retryAfter, now);
    ts.pausedUntil = st.penaltyUntil;
    ts.nextPollAt = st.penaltyUntil + 1500;
    await addLog({ kind: "rate-limited", scope: "search", waitSec: wait, rate: resp.rate || null });
    return;
  }
  if (resp.status !== 200 || !resp.json || !Array.isArray(resp.json.result)) {
    ts.failures = (ts.failures || 0) + 1;
    ts.nextPollAt = now + Math.min(15000, 2000 * (ts.failures + 1));
    await addLog({ kind: "poll-fail", status: resp.status, text: String(resp.text || "").slice(0, 160) });
    return;
  }

  ts.failures = 0;
  if (now - (st.last429At || 0) > 5 * 60 * 1000) st.consecutive429 = 0;

  // the tab navigated to a different search -> reset baseline
  if (resp.sessionKey && ts.sessionKey && resp.sessionKey !== ts.sessionKey) {
    ts.baselineDone = false;
    ts.seen = [];
    ts.searchId = null;
    ts.total = null;
  }
  if (resp.sessionKey) ts.sessionKey = resp.sessionKey;

  const json = resp.json;
  const ids = json.result;
  ts.searchId = json.id || ts.searchId;
  if (typeof json.total === "number") ts.total = json.total;

  if (!ts.baselineDone) {
    ts.baselineDone = true;
    ts.seen = ids.slice(-800);
    scheduleNext(ts, s, now, st);
    paceFromRateHeaders(ts, resp, now);
    await addLog({ kind: "baseline", count: ids.length, total: ts.total == null ? null : ts.total });
    return;
  }

  const seenSet = new Set(ts.seen || []);
  const newIds = ids.filter((id) => !seenSet.has(id));
  if (newIds.length) ts.seen = [...(ts.seen || []), ...newIds].slice(-800);

  if (!newIds.length) { scheduleNext(ts, s, now, st); return; }

  await withProcessLock(() => fetchAndAct(tab, ts, s, st, newIds));
  scheduleNext(ts, s, now, st);
  paceFromRateHeaders(ts, resp, now);
}

let tickBusy = false;
async function onTick() {
  if (tickBusy) return;
  tickBusy = true;
  try {
    const s = await getSettings();
    const st = await getState();
    const tabs = await chrome.tabs.query({});
    const now = Date.now();
    let dirty = false;
    const live = new Set();
    const all = [];

    for (const tab of tabs) {
      const url = tab.url || "";
      if (!isTradeSearchUrl(url)) continue;
      const key = String(tab.id);
      live.add(key);
      let ts = st.tabs[key];
      if (!ts) { ts = st.tabs[key] = newTabState(url); dirty = true; }
      if (ts.href !== url) { ts.href = url; }
      all.push({ tab, ts, key });
    }

    // Group every watched tab by search session (league|query blob). Tabs that
    // have not polled yet form their own group until they report a sessionKey.
    const groups = new Map();
    for (const d of all) {
      const gk = d.ts.sessionKey || ("tab:" + d.key);
      if (!groups.has(gk)) groups.set(gk, []);
      groups.get(gk).push(d);
    }

    for (const list of groups.values()) {
      // primary: the active tab in its window, else most recently accessed one
      list.sort((a, b) =>
        (Number(!!b.tab.active) - Number(!!a.tab.active)) ||
        ((b.tab.lastAccessed || 0) - (a.tab.lastAccessed || 0))
      );
      const primary = list[0];

      // Secondary tabs of the same search never poll: they mirror the primary.
      let changedSecondary = false;
      for (const d of list.slice(1)) {
        const changed =
          d.ts.sessionKey !== primary.ts.sessionKey ||
          d.ts.searchId !== primary.ts.searchId ||
          d.ts.total !== primary.ts.total ||
          d.ts.baselineDone !== primary.ts.baselineDone ||
          d.ts.nextPollAt !== primary.ts.nextPollAt ||
          d.ts.pausedUntil !== primary.ts.pausedUntil ||
          d.ts.wsStatus !== primary.ts.wsStatus ||
          d.ts.wsNote !== primary.ts.wsNote;
        d.ts.sessionKey = primary.ts.sessionKey;
        d.ts.searchId = primary.ts.searchId;
        d.ts.total = primary.ts.total;
        d.ts.baselineDone = primary.ts.baselineDone;
        d.ts.pausedUntil = primary.ts.pausedUntil;
        d.ts.nextPollAt = primary.ts.nextPollAt;
        d.ts.wsStatus = primary.ts.wsStatus;
        d.ts.wsNote = primary.ts.wsNote;
        if (!changed) d.ts.seen = primary.ts.seen || [];
        else {
          d.ts.seen = (primary.ts.seen || []).slice();
          changedSecondary = true;
        }
      }
      if (changedSecondary) dirty = true;

      // ---- Live Search WebSocket (only exists on pathofexile2.com) ----
      const newHost = isNewTradeUrl(primary.ts.href || primary.tab.url || "");
      const wsPossible = s.enabled && s.liveSearch !== false && newHost && primary.ts.baselineDone && primary.ts.searchId;
      if (!wsPossible) {
        if (primary.ts.wsStatus === "live" || primary.ts.wsStatus === "connecting") {
          await sendToTab(primary.tab.id, { type: "WS_STOP" });
        }
        if (primary.ts.wsStatus !== "off" || primary.ts.wsNote) {
          primary.ts.wsStatus = "off"; primary.ts.wsSearchId = null; primary.ts.wsAttempts = 0;
          primary.ts.wsNextConnectAt = 0; primary.ts.wsNote = "";
          dirty = true;
        }
      } else {
        if (primary.ts.wsSearchId && primary.ts.wsSearchId !== primary.ts.searchId) {
          if (primary.ts.wsStatus === "live" || primary.ts.wsStatus === "connecting") {
            await sendToTab(primary.tab.id, { type: "WS_STOP" });
          }
          primary.ts.wsStatus = "off"; primary.ts.wsAttempts = 0; primary.ts.wsNextConnectAt = 0;
          primary.ts.wsSearchId = null; primary.ts.wsNote = "";
          dirty = true;
        }
        if (primary.ts.wsStatus === "off" && now >= (primary.ts.wsNextConnectAt || 0) &&
            (primary.ts.wsAttempts || 0) < 5 && now >= (st.penaltyUntil || 0)) {
          const league = String(primary.ts.sessionKey || "").split("|")[0] || "";
          primary.ts.wsStatus = "connecting";
          primary.ts.wsSearchId = primary.ts.searchId;
          primary.ts.wsNote = "WS…";
          dirty = true;
          await sendToTab(primary.tab.id, { type: "WS_START", searchId: primary.ts.searchId, league });
        }
      }

      if (!s.enabled) continue;
      if (now < (st.penaltyUntil || 0)) continue;
      if (now < (primary.ts.pausedUntil || 0)) continue;
      if (now < (primary.ts.nextPollAt || 0)) continue;

      st.searchStamps = (st.searchStamps || []).filter((t) => now - t < 60000);
      if (st.searchStamps.length >= MAX_SEARCH_PER_MIN) {
        // rolling-minute budget used up: wait until the oldest stamp leaves the
        // window (never re-arm every tick — that would stall polling)
        const oldest = Math.min(...st.searchStamps);
        const wait = Math.max(1000, oldest + 60000 - now + 200);
        primary.ts.nextPollAt = now + wait;
        for (const d of list.slice(1)) d.ts.nextPollAt = primary.ts.nextPollAt;
        dirty = true;
        continue;
      }
      // never fire two search POSTs closer than 1.5 s apart (even across
      // different searches/tabs) so a burst can't tip the IP bucket over
      if (st.lastSearchAt && now - st.lastSearchAt < 1500) {
        primary.ts.nextPollAt = st.lastSearchAt + 1500 + Math.floor(Math.random() * 300);
        for (const d of list.slice(1)) d.ts.nextPollAt = primary.ts.nextPollAt;
        dirty = true;
        continue;
      }
      st.searchStamps.push(now);
      st.lastSearchAt = now;

      await pollTab(primary.tab, primary.ts, s, st, now);
      dirty = true;

      // after the poll the sessionKey is known — re-sync the secondary tabs
      for (const d of list.slice(1)) {
        d.ts.sessionKey = primary.ts.sessionKey;
        d.ts.searchId = primary.ts.searchId;
        d.ts.total = primary.ts.total;
        d.ts.baselineDone = primary.ts.baselineDone;
        d.ts.seen = (primary.ts.seen || []).slice();
        d.ts.nextPollAt = primary.ts.nextPollAt;
        d.ts.pausedUntil = primary.ts.pausedUntil;
        d.ts.wsStatus = primary.ts.wsStatus;
        d.ts.wsNote = primary.ts.wsNote;
      }
      for (const d of list) await pushHud(d.tab.id, s, d.ts);
    }

    for (const key of Object.keys(st.tabs)) {
      if (!live.has(key)) { delete st.tabs[key]; dirty = true; }
    }
    if (dirty) await saveState(st);
  } catch (e) {
    // never let a tick error kill the loop
  } finally {
    tickBusy = false;
  }
}

// ---------------- events / messages ----------------
chrome.runtime.onInstalled.addListener(() => {
  (async () => {
    const s = await getSettings();
    await chrome.storage.local.set({ [SETTINGS_KEY]: s });
    ensureOffscreen();
  })();
});
chrome.runtime.onStartup.addListener(() => { ensureOffscreen(); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "tick") { onTick(); return; }

  if (msg.type === "GET_STATUS") {
    (async () => {
      const s = await getSettings();
      const st = await getState();
      const log = await getLog();
      const tabId = sender && sender.tab ? String(sender.tab.id) : null;
      const ts = tabId && st.tabs[tabId] ? st.tabs[tabId] : null;
      sendResponse({
        ok: true,
        hud: {
          enabled: s.enabled,
          autoTeleport: s.autoTeleport,
          total: ts && ts.total != null ? ts.total : null,
        },
        settings: s,
        tabs: Object.keys(st.tabs).map((k) => ({
          tabId: k,
          href: st.tabs[k].href,
          baselineDone: !!st.tabs[k].baselineDone,
          total: st.tabs[k].total == null ? null : st.tabs[k].total,
          lastPollAt: st.tabs[k].lastPollAt || 0,
          failures: st.tabs[k].failures || 0,
          pausedUntil: st.tabs[k].pausedUntil || 0,
          wsStatus: st.tabs[k].wsStatus || "off",
          wsNote: st.tabs[k].wsNote || "",
          newHost: isNewTradeUrl(st.tabs[k].href || ""),
        })),
        lastTeleportAt: st.lastTeleportAt || 0,
        penaltyUntil: st.penaltyUntil || 0,
        log: log.slice(-40),
      });
    })();
    return true;
  }

  if (msg.type === "WS_EVENT") {
    (async () => {
      try {
        const tabId = sender && sender.tab ? String(sender.tab.id) : null;
        if (!tabId) { sendResponse({ ok: true }); return; }
        if (msg.event === "results") {
          await handleLiveIds(tabId, msg.ids || []);
          sendResponse({ ok: true });
          return;
        }
        const st = await getState();
        const ts = st.tabs[tabId];
        if (!ts) { sendResponse({ ok: true }); return; }
        const now = Date.now();
        if (msg.event === "open") {
          ts.wsStatus = "connecting";
          ts.wsNote = "WS…";
        } else if (msg.event === "auth") {
          ts.wsStatus = "live";
          ts.wsAttempts = 0;
          ts.wsNote = "LIVE";
          ts.nextPollAt = now + 45000; // safety poll only while live
          await addLog({ kind: "live-connected", searchId: msg.searchId });
        } else if (msg.event === "error") {
          ts.wsNote = "WS error";
        } else if (msg.event === "close") {
          const code = Number(msg.code) || 0;
          if (code === 1013) {
            ts.wsStatus = "blocked";
            ts.wsAttempts = 5;
            ts.wsNote = "WS rate-limited";
            ts.nextPollAt = 0;
            await addLog({ kind: "live-blocked", code });
          } else if (code === 1012) {
            ts.wsStatus = "off";
            ts.wsNextConnectAt = now + 30000;
            ts.wsNote = "WS restart";
            ts.nextPollAt = 0;
          } else {
            ts.wsAttempts = (ts.wsAttempts || 0) + 1;
            if (ts.wsAttempts >= 5) {
              ts.wsStatus = "failed";
              ts.wsNote = "polling";
              ts.nextPollAt = 0;
              await addLog({ kind: "live-failed", code });
            } else {
              ts.wsStatus = "off";
              ts.wsNextConnectAt = now + Math.min(10 + ts.wsAttempts * 5, 60) * 1000;
              ts.wsNote = "WS retry " + Math.round((ts.wsNextConnectAt - now) / 1000) + "s";
              ts.nextPollAt = 0; // poll as fallback while the socket is down
            }
          }
        } else if (msg.event === "stopped") {
          ts.wsStatus = "off";
        }
        await saveState(st);
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, err: String(e) });
      }
    })();
    return true;
  }

  if (msg.type === "SET_SETTING") {
    (async () => {
      const next = await patchSettings(msg.patch || {});
      if (next.enabled) ensureOffscreen();
      await broadcastHud(next);
      sendResponse({ ok: true, settings: next });
    })();
    return true;
  }

  if (msg.type === "CLEAR_LOG") {
    (async () => {
      await chrome.storage.local.set({ [LOG_KEY]: [] });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "RESET_SESSIONS") {
    (async () => {
      await chrome.storage.local.set({ [STATE_KEY]: { tabs: {}, lastTeleportAt: 0, searchStamps: [] } });
      for (const tab of (await chrome.tabs.query({})).filter((t) => isTradeSearchUrl(t.url || ""))) {
        await sendToTab(tab.id, { type: "WS_STOP" });
      }
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "FORCE_POLL") {
    (async () => {
      const st = await getState();
      for (const key of Object.keys(st.tabs)) st.tabs[key].nextPollAt = 0;
      await saveState(st);
      sendResponse({ ok: true });
      onTick();
    })();
    return true;
  }
});

// make sure the ticker exists on every worker wake
ensureOffscreen();
