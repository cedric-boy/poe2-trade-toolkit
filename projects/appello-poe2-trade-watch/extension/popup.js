const $ = (id) => document.getElementById(id);

let settings = null;
let status = { tabs: [], log: [], lastTeleportAt: 0 };

const fmtTime = (ts) => {
  if (!ts) return "–";
  const d = new Date(ts);
  return d.toLocaleTimeString() + "." + String(d.getMilliseconds()).padStart(3, "0");
};

const send = (msg) => new Promise((resolve) => {
  try {
    chrome.runtime.sendMessage(msg, (res) => { void chrome.runtime.lastError; resolve(res || null); });
  } catch (e) { resolve(null); }
});

const getCap = (cur) => {
  const v = $({ chaos: "capChaos", divine: "capDivine", exalted: "capExalted" }[cur]).value;
  const n = Number(v);
  return v !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

const applySettingsToUi = () => {
  if (!settings) return;
  $("enabled").checked = !!settings.enabled;
  $("autoTeleport").checked = !!settings.autoTeleport;
  $("autoContinue").checked = !!settings.autoContinue;
  $("sound").checked = settings.sound !== false;
  $("soundDryRun").checked = !!settings.soundDryRun;
  $("cooldown").value = Math.round((settings.cooldownMs || 0) / 1000);
  $("poll").value = ((settings.pollMs || 0) / 1000).toFixed(1).replace(/\.0$/, "");
  const mp = (settings.rules && settings.rules.maxPrice) || {};
  $("capChaos").value = mp.chaos != null ? mp.chaos : "";
  $("capDivine").value = mp.divine != null ? mp.divine : "";
  $("capExalted").value = mp.exalted != null ? mp.exalted : "";
  $("excludeAccounts").value = ((settings.rules && settings.rules.excludeAccounts) || []).join("\n");
};

const pushRules = async () => {
  const maxPrice = {};
  const c = getCap("chaos"); if (c != null) maxPrice.chaos = c;
  const d = getCap("divine"); if (d != null) maxPrice.divine = d;
  const x = getCap("exalted"); if (x != null) maxPrice.exalted = x;
  const excludeAccounts = $("excludeAccounts").value.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  await send({ type: "SET_SETTING", patch: { rules: { maxPrice, excludeAccounts } } });
  await refresh();
};

const refresh = async () => {
  const res = await send({ type: "GET_STATUS" });
  if (!res || !res.ok) { $("status").textContent = "no response from worker"; return; }
  settings = res.settings;
  status = res;
  applySettingsToUi();

  const tabs = res.tabs || [];
  const watching = tabs.length ? tabs[0] : null;
  const armed = settings.enabled;
  const mode = !armed ? "OFF" : (settings.autoTeleport ? "ARMED" : "DRY-RUN");
  const penLeft = Math.max(0, Math.ceil(((res.penaltyUntil || 0) - Date.now()) / 1000));
  $("status").textContent = `${mode} · ${tabs.length} trade2 tab(s)` + (watching && watching.total != null ? ` · ${watching.total} results` : "") + (penLeft ? ` · rate-limited ${penLeft}s` : "");
  $("status").className = "statusbar " + (!armed ? "off" : (settings.autoTeleport ? "armed" : "dry"));

  const wsLabel = (t) => {
    if (t.newHost === false) return settings.liveSearch === false ? "live search off" : "polling (old host — use pathofexile2.com for Live Search)";
    if (t.wsStatus === "live") return "LIVE (websocket)";
    if (t.wsStatus === "connecting") return "WS connecting…";
    if (t.wsStatus === "blocked") return "WS rate-limited — polling";
    if (t.wsStatus === "failed") return "WS failed — polling";
    return "polling";
  };
  $("watchInfo").textContent = tabs.length
    ? tabs.map((t) => `tab ${t.tabId}: ${t.baselineDone ? "baseline ready" : "waiting for first poll"} · ${wsLabel(t)} · last poll ${fmtTime(t.lastPollAt)} · fails ${t.failures}`).join(" | ")
    : "no trade2 search tab open";
  const liveTab = tabs.find((t) => t.wsStatus === "live");
  if (liveTab) $("status").textContent += " · LIVE";

  const log = (res.log || []).slice().reverse();
  const el = $("log");
  el.innerHTML = "";
  for (const e of log.slice(0, 25)) {
    const row = document.createElement("div");
    row.className = "logrow " + (e.kind || "");
    const t = document.createElement("span"); t.className = "t"; t.textContent = fmtTime(e.ts);
    const k = document.createElement("span"); k.className = "k"; k.textContent = e.kind || "?";
    const m = document.createElement("span"); m.className = "m";
    m.textContent = logLine(e);
    row.append(t, k, m);
    el.appendChild(row);
  }
};

const logLine = (e) => {
  const bits = [];
  if (e.kind === "live-connected") return "Live Search WebSocket connected — acting on pushed listings";
  if (e.kind === "live-blocked") return "Live Search rate-limited (close 1013) — polling only until you re-arm";
  if (e.kind === "live-failed") return "Live Search socket failed (close " + (e.code || "?") + ") — falling back to polling";
  if (e.via === "live") bits.push("[live]");
  if (e.name) bits.push(e.name);
  if (e.price) bits.push(e.price);
  if (e.account) bits.push(e.account);
  if (e.reason) bits.push("(" + e.reason + ")");
  if (e.result) bits.push("→ " + e.result);
  if (e.message) bits.push(e.message);
  if (e.count != null) bits.push(e.count + " ids");
  if (e.total != null) bits.push("total " + e.total);
  if (e.err) bits.push(e.err);
  if (e.text) bits.push(e.text);
  if (e.status && !e.result) bits.push("status " + e.status);
  if (e.waitSec) bits.push("wait " + e.waitSec + "s");
  if (e.remainingMs != null) bits.push("cooldown " + Math.round(e.remainingMs / 1000) + "s left");
  if (e.note) bits.push(e.note);
  return bits.join(" ");
};

// ---------------- wiring ----------------
$("enabled").addEventListener("change", async () => {
  await send({ type: "SET_SETTING", patch: { enabled: $("enabled").checked } });
  await refresh();
});
$("autoTeleport").addEventListener("change", async () => {
  await send({ type: "SET_SETTING", patch: { autoTeleport: $("autoTeleport").checked } });
  await refresh();
});
$("autoContinue").addEventListener("change", async () => {
  await send({ type: "SET_SETTING", patch: { autoContinue: $("autoContinue").checked } });
  await refresh();
});
$("sound").addEventListener("change", async () => {
  await send({ type: "SET_SETTING", patch: { sound: $("sound").checked } });
  await refresh();
});
$("soundDryRun").addEventListener("change", async () => {
  await send({ type: "SET_SETTING", patch: { soundDryRun: $("soundDryRun").checked } });
  await refresh();
});
$("testSound").addEventListener("click", () => {
  try { chrome.runtime.sendMessage({ type: "play-sound", sound: "teleport" }); } catch {}
});
$("cooldown").addEventListener("change", async () => {
  const sec = Math.max(0, Number($("cooldown").value) || 0);
  await send({ type: "SET_SETTING", patch: { cooldownMs: Math.round(sec * 1000) } });
  await refresh();
});
$("poll").addEventListener("change", async () => {
  const sec = Math.max(3, Number($("poll").value) || 6);
  await send({ type: "SET_SETTING", patch: { pollMs: Math.round(sec * 1000) } });
  await refresh();
});
for (const id of ["capChaos", "capDivine", "capExalted", "excludeAccounts"]) {
  $(id).addEventListener("change", pushRules);
}
$("openTrade").addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.pathofexile.com/trade2/search/poe2/Standard" });
});
$("forcePoll").addEventListener("click", async () => { await send({ type: "FORCE_POLL" }); setTimeout(refresh, 500); });
$("reset").addEventListener("click", async () => { await send({ type: "RESET_SESSIONS" }); await refresh(); });
$("clearLog").addEventListener("click", async () => { await send({ type: "CLEAR_LOG" }); await refresh(); });

refresh();
setInterval(refresh, 1200);
