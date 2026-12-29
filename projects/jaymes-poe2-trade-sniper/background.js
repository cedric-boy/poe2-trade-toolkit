const RULESET_ID = "trade_blocker";

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get("enabled", (result) => {
    const enabled = result.enabled !== false;
    chrome.storage.local.set({ enabled });
    updateBadge(enabled);
    syncRuleset(enabled);
  });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get("enabled", (result) => {
    const enabled = result.enabled !== false;
    updateBadge(enabled);
    syncRuleset(enabled);
  });
});

chrome.action.onClicked.addListener((tab) => {
  chrome.storage.local.get("enabled", (result) => {
    const newState = !(result.enabled !== false);
    chrome.storage.local.set({ enabled: newState }, () => {
      updateBadge(newState);
      syncRuleset(newState);
      if (tab.url && (tab.url.includes("pathofexile.com/trade2") || tab.url.includes("kakaogames.com/trade2"))) {
        chrome.tabs.reload(tab.id);
      }
    });
  });
});

function syncRuleset(enabled) {
  chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds: enabled ? [RULESET_ID] : [],
    disableRulesetIds: enabled ? [] : [RULESET_ID]
  });
}

function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? "ON" : "OFF" });
  chrome.action.setBadgeBackgroundColor({
    color: enabled ? "#2a7d2a" : "#666666"
  });
  chrome.action.setTitle({
    title: enabled ? "PoE2 Trade Sniper: ON (click to disable)" : "PoE2 Trade Sniper: OFF (click to enable)"
  });
}
