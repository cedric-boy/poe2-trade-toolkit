// ISOLATED-world content script for Appello POE2 Trade Watch.
// Runs on both trade hosts:
//   old: pathofexile.com/trade2/search/poe2/<league>/<blob>   -> /api/trade2/...
//   new: pathofexile2.com/trade/search/poe2/<league>/<blob>   -> /api/trade/...
// Decodes the search query from the tab URL, performs same-origin API calls on
// request from the service worker, runs the Live Search WebSocket (new host
// only), and renders the in-page HUD badge with the arm checkbox.
(() => {
  if (window.__poe2WatchContent) return;
  window.__poe2WatchContent = true;

  // ---------------- query blob decode ----------------
  async function gunzipB64Url(seg) {
    const b64 = seg.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(stream).text();
  }

  // new host uses /trade/search/..., the legacy host /trade2/search/...
  function pageApiMode() {
    return /^\/trade\//.test(location.pathname) ? "trade" : "trade2";
  }
  function apiBase(mode) {
    return mode === "trade" ? "/api/trade" : "/api/trade2";
  }

  let sessionCache = null; // { href, league, blob, query, mode, error }
  async function getSession(force) {
    const href = location.href;
    if (!force && sessionCache && sessionCache.href === href) return sessionCache;
    const m = location.pathname.match(/^\/(trade2?)\/search\/poe2\/([^/]+)\/([^/?#]+)/);
    if (!m) { sessionCache = { href, error: "not a trade2/trade search URL" }; return sessionCache; }
    const mode = m[1] === "trade" ? "trade" : "trade2";
    const league = decodeURIComponent(m[2]);
    const blob = m[3];
    try {
      const text = await gunzipB64Url(blob);
      const query = JSON.parse(text);
      sessionCache = { href, league, blob, query, mode };
    } catch (e) {
      sessionCache = { href, league, blob, mode, error: "query decode failed: " + String(e) };
    }
    return sessionCache;
  }

  // ---------------- API calls (same-origin, cookies included) ----------------
  const JH = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };

  function pickRate(h) {
    const out = {};
    for (const k of [
      "x-rate-limit-account", "x-rate-limit-account-state",
      "x-rate-limit-ip", "x-rate-limit-ip-state",
      "x-rate-limit-policy", "x-rate-limit-rules", "retry-after",
    ]) {
      const v = h.get(k);
      if (v) out[k] = v;
    }
    return out;
  }

  async function doPoll(session) {
    const mode = session.mode || pageApiMode();
    const url = `${apiBase(mode)}/search/poe2/${encodeURIComponent(session.league)}`;
    const res = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { ...JH, "Content-Type": "application/json" },
      body: JSON.stringify({ query: session.query, sort: { price: "asc" } }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return {
      status: res.status,
      rate: pickRate(res.headers),
      retryAfter: res.headers.get("retry-after"),
      json,
      text: json ? undefined : text.slice(0, 300),
    };
  }

  async function doFetch(ids, searchId) {
    const mode = pageApiMode();
    let url = `${apiBase(mode)}/fetch/${ids.join(",")}?query=${encodeURIComponent(searchId)}`;
    if (mode === "trade") url += "&realm=poe2";
    const res = await fetch(url, { credentials: "include", headers: JH });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return {
      status: res.status,
      rate: pickRate(res.headers),
      retryAfter: res.headers.get("retry-after"),
      json,
      text: json ? undefined : text.slice(0, 300),
    };
  }

  async function doWhisper(token, continueToken) {
    const mode = pageApiMode();
    // in-demand second step: the ORIGINAL action token stays in `token`,
    // `continue` carries the continue-token string GGG returned
    const body = continueToken ? { token, continue: continueToken } : { token };
    const res = await fetch(`${apiBase(mode)}/whisper`, {
      method: "POST",
      credentials: "include",
      headers: { ...JH, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return {
      status: res.status,
      retryAfter: res.headers.get("retry-after"),
      json,
      text: json ? undefined : text.slice(0, 300),
    };
  }

  // ---------------- Live Search WebSocket (new host) ----------------
  // wss://<host>/api/trade/live/poe2/<league>/<searchId>
  // Server frames: {"auth": ...} then {"count": n, "result": [listing ids...]}
  // Close codes (from the site's own handling): 1013 = account rate-limited
  // (do not retry), 1012 = server restarting (retry ~30 s), else back off.
  let ws = null;
  let wsInfo = { searchId: null, status: "off", lastCode: null };

  function wsUrl(searchId, league) {
    const mode = pageApiMode();
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    return `${scheme}//${location.host}${apiBase(mode)}/live/poe2/${encodeURIComponent(league)}/${searchId}`;
  }

  function emitWs(o) {
    try { chrome.runtime.sendMessage({ type: "WS_EVENT", ...o }, () => void chrome.runtime.lastError); } catch {}
  }

  function stopWs(silent) {
    const had = ws;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(1000); } catch {}
    }
    ws = null;
    wsInfo = { searchId: wsInfo.searchId, status: "off", lastCode: null };
    if (had && !silent) emitWs({ event: "stopped" });
  }

  function startWs(searchId, league) {
    stopWs(true);
    if (!searchId || !league) return;
    wsInfo = { searchId, status: "connecting", lastCode: null };
    let sock;
    try {
      sock = new WebSocket(wsUrl(searchId, league));
    } catch (e) {
      emitWs({ event: "close", searchId, code: 0, message: String(e) });
      return;
    }
    ws = sock;
    sock.onopen = () => {
      if (ws !== sock) return;
      wsInfo.status = "open";
      emitWs({ event: "open", searchId });
    };
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      let j = null;
      try { j = JSON.parse(ev.data); } catch { return; }
      if (!j) return;
      if (j.auth) {
        wsInfo.status = "live";
        emitWs({ event: "auth", searchId });
        return;
      }
      if (j.debug) return;
      if (Array.isArray(j.result) || typeof j.count === "number") {
        emitWs({ event: "results", searchId, ids: Array.isArray(j.result) ? j.result : [], count: j.count });
      }
    };
    sock.onerror = () => {
      if (ws !== sock) return;
      emitWs({ event: "error", searchId });
    };
    sock.onclose = (ev) => {
      if (ws !== sock) return;
      ws = null;
      wsInfo = { searchId, status: "closed", lastCode: ev.code };
      emitWs({ event: "close", searchId, code: ev.code });
    };
  }

  // ---------------- HUD badge ----------------
  let hud = null;
  let hudState = { enabled: false, autoTeleport: false, total: null, lastPollAt: null, note: "" };
  let hudHref = "";

  function ensureHud() {
    if (!document.body) return;
    if (hud && document.documentElement.contains(hud)) return;
    hud = document.createElement("div");
    hud.id = "poe2-watch-hud";
    hud.style.cssText = [
      "position:fixed", "right:10px", "bottom:10px", "z-index:2147483646",
      "font:12px/1.35 system-ui,Segoe UI,sans-serif", "color:#e8eaed",
      "background:rgba(20,22,26,.92)", "border:1px solid #3a424e", "border-radius:6px",
      "padding:6px 9px", "display:flex", "gap:7px", "align-items:center",
      "box-shadow:0 2px 8px rgba(0,0,0,.4)", "user-select:none", "max-width:340px",
    ].join(";");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "poe2-watch-arm";
    cb.style.cssText = "margin:0;cursor:pointer;width:14px;height:14px;accent-color:#2d6cdf";
    cb.addEventListener("change", () => {
      chrome.runtime.sendMessage({ type: "SET_SETTING", patch: { enabled: cb.checked } }, () => void chrome.runtime.lastError);
    });
    const txt = document.createElement("span");
    txt.id = "poe2-watch-hud-text";
    hud.appendChild(cb);
    hud.appendChild(txt);
    document.body.appendChild(hud);
  }

  function renderHud() {
    ensureHud();
    if (!hud) return;
    const cb = hud.querySelector("#poe2-watch-arm");
    const txt = hud.querySelector("#poe2-watch-hud-text");
    if (!cb || !txt) return;
    if (document.activeElement !== cb) cb.checked = !!hudState.enabled;
    const mode = !hudState.enabled ? "OFF" : (hudState.autoTeleport ? "ARMED" : "DRY-RUN");
    const bits = ["Appello POE2", mode];
    if (hudState.enabled && hudState.total != null) bits.push(hudState.total + " results");
    if (hudState.note) bits.push(hudState.note);
    txt.textContent = bits.join(" · ");
    txt.style.color = !hudState.enabled ? "#9aa4b2" : (hudState.autoTeleport ? "#7ee08a" : "#f0c674");
  }

  function attachHud() {
    ensureHud();
    renderHud();
    setInterval(() => {
      ensureHud();
      if (location.href !== hudHref) {
        hudHref = location.href;
        stopWs(true);          // navigation -> the worker restarts it for the new session
        sessionCache = null;
        renderHud();
      }
    }, 3000);
  }

  try {
    chrome.runtime.sendMessage({ type: "GET_STATUS" }, (res) => {
      if (res && res.ok && res.hud) { hudState = { ...hudState, ...res.hud }; renderHud(); }
      void chrome.runtime.lastError;
    });
  } catch {}

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attachHud, { once: true });
  } else {
    attachHud();
  }

  // ---------------- message bridge ----------------
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    (async () => {
      try {
        if (msg && msg.type === "GET_SESSION") {
          const s = await getSession(false);
          sendResponse({ ok: true, href: location.href, session: s, ws: wsInfo, mode: pageApiMode() });
          return;
        }
        if (msg && msg.type === "POLL") {
          const s = await getSession(false);
          if (!s || s.error) { sendResponse({ ok: false, err: (s && s.error) || "no session" }); return; }
          const r = await doPoll(s);
          sendResponse({ ok: true, ...r, sessionKey: s.league + "|" + s.blob, searchId: (r.json && r.json.id) || s.blob, mode: s.mode });
          return;
        }
        if (msg && msg.type === "FETCH") {
          sendResponse({ ok: true, ...(await doFetch(msg.ids || [], msg.searchId)) });
          return;
        }
        if (msg && msg.type === "WHISPER") {
          sendResponse({ ok: true, ...(await doWhisper(msg.token, msg.continueToken || null)) });
          return;
        }
        if (msg && msg.type === "WS_START") {
          startWs(msg.searchId, msg.league);
          sendResponse({ ok: true });
          return;
        }
        if (msg && msg.type === "WS_STOP") {
          stopWs();
          sendResponse({ ok: true });
          return;
        }
        if (msg && msg.type === "HUD_UPDATE") {
          hudState = { ...hudState, ...(msg.state || {}) };
          renderHud();
          sendResponse({ ok: true });
          return;
        }
        sendResponse({ ok: false, err: "unknown message" });
      } catch (e) {
        sendResponse({ ok: false, err: String(e) });
      }
    })();
    return true;
  });
})();
