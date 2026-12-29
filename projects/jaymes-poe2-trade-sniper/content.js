(function () {
  "use strict";

  chrome.storage.local.get("enabled", (result) => {
    if (result.enabled === false) return;
    document.documentElement.classList.add("sniper-enabled");
    boot();
  });

  function boot() {
    const earlyStyle = document.createElement("style");
    earlyStyle.textContent =
      "*, *::before, *::after { transition: none !important; animation-duration: 0.001s !important; }" +
      ".sniper-new, .sniper-new *, .sniper-new::before, .sniper-new::after { animation-duration: 1.5s !important; }";
    (document.head || document.documentElement).appendChild(earlyStyle);

    if (Notification.permission === "default") {
      Notification.requestPermission();
    }

    function onNewListing() {
      if (!document.hasFocus() && Notification.permission === "granted") {
        new Notification("Trade Sniper", { body: "New listing!", requireInteraction: false });
      }
    }

    // =======================================================
    // 1. STRIP HEAVY DOM ELEMENTS
    // =======================================================

    const STRIP_SELECTORS = [
      ".wrapper > .logo",
      ".wrapper > .linkBack",
      ".wrapper > .language-select",
      ".news-banner",
      ".wrapper > .clear",
      "footer",
      ".top-bar-last-realm-label",
      ".top-bar-last-realm"
    ];

    function stripOnce() {
      for (const sel of STRIP_SELECTORS) {
        const el = document.querySelector(sel);
        if (el) el.remove();
      }
    }

    // =======================================================
    // 2. WATCH FOR NEW LIVE SEARCH RESULTS
    // =======================================================

    let resultsetObserver = null;
    let isLiveSearchActive = false;

    function onNewRow(row) {
      if (!row.classList.contains("row")) return;
      if (row.classList.contains("controls")) return;
      if (!isLiveSearchActive) return;

      row.classList.add("sniper-new");
      row.addEventListener("animationend", () => {
        row.classList.remove("sniper-new");
      }, { once: true });

      onNewListing();
      row.scrollIntoView({ behavior: "instant", block: "start" });
    }

    function watchResultset() {
      const resultset = document.querySelector(".resultset");
      if (!resultset || resultsetObserver) return;

      resultsetObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) onNewRow(node);
          }
        }
      });
      resultsetObserver.observe(resultset, { childList: true });
    }

    // =======================================================
    // 3. WATCH FOR CONFIRMATION POPUPS
    // =======================================================

    function watchPopups() {
      const pm = document.querySelector(".popup-manager");
      if (!pm) return;

      new MutationObserver(() => {
        if (pm.children.length === 0) return;

        const popup =
          pm.querySelector(".popup") ||
          pm.querySelector(".modal") ||
          pm.querySelector("[class*='dialog']") ||
          pm.firstElementChild;
        if (!popup) return;

        const confirmBtn =
          popup.querySelector(".btn-primary") ||
          popup.querySelector("button.btn-default:first-of-type") ||
          popup.querySelector("button");
        if (confirmBtn) {
          confirmBtn.focus();
          confirmBtn.style.outline = "3px solid #4cff4c";
          confirmBtn.style.outlineOffset = "2px";
        }
      }).observe(pm, { childList: true, subtree: true });
    }

    // =======================================================
    // 4. DETECT LIVE SEARCH ACTIVATION
    // =======================================================

    function checkLiveSearchState() {
      const btn = document.querySelector(".livesearch-btn");
      if (!btn) return;
      const text = btn.textContent.trim().toLowerCase();
      isLiveSearchActive =
        text.includes("cancel") ||
        text.includes("stop") ||
        text.includes("deactivate") ||
        btn.classList.contains("active") ||
        btn.classList.contains("live");
    }

    function watchLiveSearchButton() {
      const btn = document.querySelector(".livesearch-btn");
      if (!btn) return;

      new MutationObserver(checkLiveSearchState).observe(btn, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
      });

      btn.addEventListener("click", () => {
        setTimeout(checkLiveSearchState, 300);
        setTimeout(checkLiveSearchState, 1000);
        setTimeout(checkLiveSearchState, 2000);
      });
    }

    // =======================================================
    // 5. BOOTSTRAP
    // =======================================================

    let watching = { resultset: false, popups: false, liveBtn: false };

    function tryInit() {
      stripOnce();

      const resultset = document.querySelector(".resultset");
      const pm = document.querySelector(".popup-manager");
      const liveBtn = document.querySelector(".livesearch-btn");

      if (resultset && !watching.resultset) { watchResultset(); watching.resultset = true; }
      if (pm && !watching.popups) { watchPopups(); watching.popups = true; }
      if (liveBtn && !watching.liveBtn) { watchLiveSearchButton(); watching.liveBtn = true; }

      return !!(resultset && pm && liveBtn);
    }

    function watchApp() {
      const app = document.querySelector("#app");
      if (!app) return;
      new MutationObserver(() => {
        tryInit();
        checkLiveSearchState();
      }).observe(app, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        if (!tryInit()) {
          const interval = setInterval(() => {
            if (tryInit()) clearInterval(interval);
          }, 200);
          setTimeout(() => clearInterval(interval), 30000);
        }
        watchApp();
      });
    } else {
      if (!tryInit()) {
        const interval = setInterval(() => {
          if (tryInit()) clearInterval(interval);
        }, 200);
        setTimeout(() => clearInterval(interval), 30000);
      }
      watchApp();
    }
  }
})();
