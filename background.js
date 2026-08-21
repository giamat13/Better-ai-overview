importScripts("common.js");

const EXT_VERSION = chrome.runtime.getManifest().version;

// Surfaces state on the toolbar icon itself (badge + hover tooltip), since the
// user may not have Chrome DevTools open on the service worker's console.
function setIdleTitle() {
  chrome.action.setTitle({ title: `Perplexity Split View (v${EXT_VERSION} loaded)` }).catch(() => {});
}

function flashBadge(tabId, text, color, ms = 2500) {
  const target = tabId != null ? { tabId } : {};
  chrome.action.setBadgeText({ ...target, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ ...target, color }).catch(() => {});
  if (ms) {
    setTimeout(() => {
      chrome.action.setBadgeText({ ...target, text: "" }).catch(() => {});
    }, ms);
  }
}

function showError(tabId, label, err) {
  console.error(`[perplexity-split] ${label}`, err);
  flashBadge(tabId, "ERR", "#d33d2f", 6000);
  const target = tabId != null ? { tabId } : {};
  chrome.action.setTitle({ ...target, title: `Perplexity Split View — ${label}: ${err?.message || err}` }).catch(() => {});
}

setIdleTitle();

// Primary way to open the panel: an explicit click handler (rather than
// chrome.sidePanel.setPanelBehavior) so a failure here is actually observable —
// setPanelBehavior hands click-handling to Chrome internally and never reports
// back whether it worked, which made this impossible to debug.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  try {
    await chrome.sidePanel.open({ tabId: tab.id });
    flashBadge(tab.id, "OK", "#1a7f37");
  } catch (e) {
    showError(tab.id, "icon click failed to open panel", e);
  }
});

// Keyboard-shortcut fallback (chrome://extensions/shortcuts), independent of the
// toolbar icon above. chrome.commands.onCommand is itself a trusted user gesture.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "open-side-panel") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.sidePanel.open({ tabId: tab.id });
    flashBadge(tab.id, "OK", "#1a7f37");
  } catch (e) {
    showError(tab.id, "shortcut failed to open panel", e);
  }
});

let lastHandledQuery = null;
let lastHandledAt = 0;

// Matches google.com, google.co.il, google.com.br, www.google.de, etc.
const GOOGLE_HOSTNAME_RE = /^([a-z0-9-]+\.)*google\.[a-z]{2,3}(\.[a-z]{2})?$/i;

function isGoogleSearchUrl(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return null;
  }
  if (!GOOGLE_HOSTNAME_RE.test(url.hostname) || url.pathname !== "/search") {
    return null;
  }
  const query = url.searchParams.get("q");
  return query ? query : null;
}

async function showQueryInSidePanel(query, tabId) {
  console.log("[perplexity-split] search detected:", query, "tab", tabId);
  // Visible proof (even with DevTools closed) that this search was detected at
  // all — a blue dot that flashes on the icon for every matched Google search.
  flashBadge(tabId, "●", "#1a73e8", 1500);

  const settings = await getSettings();
  if (!settings.enabled || !settings.splitEnabled) {
    console.log("[perplexity-split] skipped: disabled in settings", settings);
    return;
  }

  await chrome.storage.session.set({ currentQuery: query });

  try {
    await chrome.sidePanel.setOptions({ tabId, path: "sidepanel.html", enabled: true });
  } catch (e) {
    console.error("[perplexity-split] setOptions failed", e);
  }

  // Best-effort only: this call happens outside a user gesture (it's triggered
  // by a navigation event, not a click), so Chrome is expected to reject it with
  // "may only be called in response to a user gesture" — that's normal, not an
  // error condition, which is why it's intentionally not routed through
  // showError(). It only succeeds if the panel is already open in this window.
  chrome.sidePanel.open({ tabId }).catch(() => {});

  // Nudge an already-open panel directly, in case its own storage read raced
  // the write above.
  chrome.runtime.sendMessage({ type: "query-update", query }).catch(() => {});
}

function processQuery(query, tabId) {
  const now = Date.now();
  if (query === lastHandledQuery && now - lastHandledAt < 1500) return;
  lastHandledQuery = query;
  lastHandledAt = now;

  showQueryInSidePanel(query, tabId);
}

function handleNavigation(details) {
  if (details.frameId !== 0) return;
  const query = isGoogleSearchUrl(details.url);
  if (!query) return;
  processQuery(query, details.tabId);
}

chrome.webNavigation.onCompleted.addListener(handleNavigation, {
  url: [{ hostContains: "google." }],
});
chrome.webNavigation.onHistoryStateUpdated.addListener(handleNavigation, {
  url: [{ hostContains: "google." }],
});

// Messages from content.js: "page-click" is the primary way the panel opens
// (see the comment on that branch below); "google-search" is a
// fallback/confirmation signal in case a navigation type slips past the
// webNavigation filters above (e.g. an unusual client-side transition).
chrome.runtime.onMessage.addListener((message, sender) => {
  console.log("[perplexity-split] message received:", message?.type, "from tab", sender.tab?.id);
  if (message?.type === "page-click" && sender.tab?.id != null) {
    // Piggybacks on every click on the results page (see content.js) as a
    // stand-in for clicking the toolbar icon. This call must be the very
    // first thing that runs here, with nothing awaited before it — Chrome's
    // "was this triggered by a real user gesture" window is short-lived, so
    // any await first risks it expiring before we get here.
    const tabId = sender.tab.id;
    chrome.sidePanel
      .open({ tabId })
      .then(() => {
        flashBadge(tabId, "OK", "#1a7f37", 1200);
        chrome.storage.session.set({ lastPageClickResult: "ok", lastPageClickAt: Date.now() });
      })
      .catch((e) => {
        console.log("[perplexity-split] page-click open() didn't take:", e.message);
        chrome.storage.session.set({ lastPageClickResult: "error: " + e.message, lastPageClickAt: Date.now() });
      });
    return;
  }
  if (message?.type === "google-search" && message.query && sender.tab?.id != null) {
    processQuery(message.query, sender.tab.id);
  }
});
