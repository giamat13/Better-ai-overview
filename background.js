importScripts("common.js");

// Runs every time the service worker starts (not just on install/update), since
// that's the only reliable way to make sure this setting actually took effect —
// relying solely on chrome.runtime.onInstalled can silently no-op on a manual
// "Reload" of an unpacked extension in chrome://extensions. Guarded with a
// try/catch too: a synchronous throw here (e.g. on a Chrome too old to have
// chrome.sidePanel) would otherwise stop every listener below from registering.
try {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
} catch {
  // chrome.sidePanel unavailable — requires Chrome 114+.
}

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
  const settings = await getSettings();
  if (!settings.enabled || !settings.splitEnabled) return;

  await chrome.storage.session.set({ currentQuery: query });

  try {
    await chrome.sidePanel.setOptions({ tabId, path: "sidepanel.html", enabled: true });
  } catch {
    // Tab may already be gone by the time this resolves — nothing to do.
  }

  // Only works if the panel is already open (or this call happens to still be
  // inside the user gesture that triggered the navigation); Chrome requires a
  // user gesture to auto-open the panel, so the user opens it once via the
  // toolbar icon and it then stays in sync with every search automatically.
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

// Fallback/confirmation signal from content.js, in case a navigation type slips
// past the webNavigation filters above (e.g. an unusual client-side transition).
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "google-search" && message.query && sender.tab?.id != null) {
    processQuery(message.query, sender.tab.id);
  }
});
