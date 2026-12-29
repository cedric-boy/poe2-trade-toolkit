// Pure filter rules for POE2 Trade Watch. Works in the service worker
// (importScripts -> globalThis.Poe2Filter) and in node (module.exports).
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Poe2Filter = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DEFAULT_RULES = { maxPrice: {}, excludeAccounts: [] };

  function currencyCaps(rules) {
    const out = {};
    const mp = (rules && rules.maxPrice) || {};
    for (const k of Object.keys(mp)) {
      const v = Number(mp[k]);
      if (Number.isFinite(v) && v > 0) out[String(k).toLowerCase()] = v;
    }
    return out;
  }

  function accountBase(name) {
    return String(name || "").split("#")[0].toLowerCase();
  }

  // listing = fetch result listing object; item = fetch result item object
  function evaluate(listing, item, rules) {
    const r = rules || DEFAULT_RULES;
    const l = listing || {};

    const caps = currencyCaps(r);
    const capKeys = Object.keys(caps);

    // excluded accounts (match full "name#tag" or the part before #)
    const acct = (l.account && l.account.name) || "";
    const ex = (Array.isArray(r.excludeAccounts) ? r.excludeAccounts : [])
      .map((s) => String(s).trim().toLowerCase())
      .filter(Boolean);
    if (acct && ex.length) {
      const full = acct.toLowerCase();
      if (ex.includes(full) || ex.includes(accountBase(acct))) {
        return { ok: false, reason: "excluded account " + acct };
      }
    }

    // price caps per currency (any listed cap enables the rule)
    if (capKeys.length) {
      const p = l.price;
      if (!p) return { ok: false, reason: "no price" };
      const cur = String(p.currency || "").toLowerCase();
      if (!(cur in caps)) return { ok: false, reason: "currency " + (cur || "?") + " not allowed" };
      const amount = Number(p.amount);
      if (!Number.isFinite(amount)) return { ok: false, reason: "bad price amount" };
      if (amount > caps[cur]) return { ok: false, reason: "price " + amount + " " + cur + " > " + caps[cur] };
    }

    return { ok: true, reason: "ok" };
  }

  function describe(listing, item) {
    const l = listing || {};
    const it = item || {};
    const price = l.price ? `${l.price.amount} ${l.price.currency}` : "?";
    const name = it.name || it.typeLine || it.baseType || "item";
    const acct = (l.account && l.account.name) || "?";
    return { name: String(name).slice(0, 80), price, account: String(acct).slice(0, 60) };
  }

  return { evaluate, currencyCaps, describe, DEFAULT_RULES };
});
