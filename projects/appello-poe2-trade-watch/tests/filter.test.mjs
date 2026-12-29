// Unit tests for extension/lib/filter.js against listings captured from the live site.
// Run: node tests/filter.test.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "../extension/lib/filter.js";

const F = globalThis.Poe2Filter;
const here = path.dirname(fileURLToPath(import.meta.url));
const FIX = JSON.parse(fs.readFileSync(path.join(here, "fixtures-listings.json"), "utf8"));

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra ?? ""); }
};

const L = FIX.find((r) => r.listing.price.currency === "chaos");   // 15 chaos
const D = FIX.find((r) => r.listing.price.currency === "divine");  // 1 divine

// no rules -> everything passes
check("no rules passes chaos", F.evaluate(L.listing, L.item, {}).ok);
check("no rules passes divine", F.evaluate(D.listing, D.item, { rules: {} }).ok);

// caps
check("cap chaos 15 passes 15c", F.evaluate(L.listing, L.item, { maxPrice: { chaos: 15 } }).ok);
check("cap chaos 14 rejects 15c", !F.evaluate(L.listing, L.item, { maxPrice: { chaos: 14 } }).ok);
check("cap chaos 14 reason mentions price", /price/.test(F.evaluate(L.listing, L.item, { maxPrice: { chaos: 14 } }).reason));
check("currency not in caps rejected", !F.evaluate(D.listing, D.item, { maxPrice: { chaos: 100 } }).ok);
check("currency not in caps reason mentions currency", /currency/.test(F.evaluate(D.listing, D.item, { maxPrice: { chaos: 100 } }).reason));
check("divine cap 1 passes 1 divine", F.evaluate(D.listing, D.item, { maxPrice: { divine: 1 } }).ok);
check("divine cap 0.5 rejects 1 divine", !F.evaluate(D.listing, D.item, { maxPrice: { divine: 0.5 } }).ok);
check("zero/blank caps are ignored", F.evaluate(D.listing, D.item, { maxPrice: { chaos: 0, divine: null, exalted: "" } }).ok);

// excluded accounts
const acct = L.listing.account.name; // "shift0r#2041"
check("excluded full account rejected", !F.evaluate(L.listing, L.item, { excludeAccounts: [acct] }).ok);
check("excluded base name rejected (case-insensitive)", !F.evaluate(L.listing, L.item, { excludeAccounts: [acct.split("#")[0].toUpperCase()] }).ok);
check("other account passes", F.evaluate(L.listing, L.item, { excludeAccounts: ["someoneelse#1"] }).ok);

// combine
check("excluded + cap pass -> rejected by account", !F.evaluate(L.listing, L.item, { maxPrice: { chaos: 50 }, excludeAccounts: [acct] }).ok);
check("cap + account -> ok", F.evaluate(L.listing, L.item, { maxPrice: { chaos: 20 }, excludeAccounts: ["x#1"] }).ok);

// malformed
check("missing price with caps -> rejected", !F.evaluate({}, {}, { maxPrice: { chaos: 10 } }).ok);
check("missing everything without rules -> ok", F.evaluate({}, {}, {}).ok);

const desc = F.describe(L.listing, L.item);
check("describe returns price+account+name", desc.price === "15 chaos" && desc.account === acct && desc.name === "Megalomaniac", JSON.stringify(desc));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
