importScripts("common.js");

const SESSION_KEYS = ["pplxWindowId", "pplxTabId"];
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

async function findDisplayForWindow(win) {
  const displays = await chrome.system.display.getInfo();
  const centerX = (win.left ?? 0) + (win.width ?? 0) / 2;
  const centerY = (win.top ?? 0) + (win.height ?? 0) / 2;
  const match = displays.find((d) => {
    const b = d.workArea;
    return centerX >= b.left && centerX <= b.left + b.width && centerY >= b.top && centerY <= b.top + b.height;
  });
  return match || displays[0];
}

async function openOrUpdatePerplexity(query, sourceTabId) {
  const settings = await getSettings();
  if (!settings.enabled || !settings.splitEnabled) return;

  let sourceTab;
  try {
    sourceTab = await chrome.tabs.get(sourceTabId);
  } catch {
    return;
  }
  let sourceWindow;
  try {
    sourceWindow = await chrome.windows.get(sourceTab.windowId);
  } catch {
    return;
  }

  const display = await findDisplayForWindow(sourceWindow);
  const work = display.workArea;
  const panelWidth = Math.min(settings.panelWidth, Math.round(work.width * 0.6));

  const pplxRect = {
    left: work.left + work.width - panelWidth,
    top: work.top,
    width: panelWidth,
    height: work.height,
  };

  if (settings.resizeMainWindow) {
    const mainRect = {
      left: work.left,
      top: work.top,
      width: work.width - panelWidth,
      height: work.height,
    };
    chrome.windows.update(sourceWindow.id, mainRect).catch(() => {});
  }

  const url = perplexitySearchUrl(query);
  const session = await chrome.storage.session.get(SESSION_KEYS);

  if (session.pplxWindowId) {
    try {
      await chrome.windows.get(session.pplxWindowId);
      await chrome.tabs.update(session.pplxTabId, { url });
      await chrome.windows.update(session.pplxWindowId, {
        left: pplxRect.left,
        top: pplxRect.top,
        width: pplxRect.width,
        height: pplxRect.height,
      });
      return;
    } catch {
      // Stale window/tab id (user closed it) — fall through and create a new one.
    }
  }

  const created = await chrome.windows.create({
    url,
    type: "popup",
    left: pplxRect.left,
    top: pplxRect.top,
    width: pplxRect.width,
    height: pplxRect.height,
    focused: false,
  });

  await chrome.storage.session.set({
    pplxWindowId: created.id,
    pplxTabId: created.tabs[0].id,
  });
}

function processQuery(query, tabId) {
  const now = Date.now();
  if (query === lastHandledQuery && now - lastHandledAt < 1500) return;
  lastHandledQuery = query;
  lastHandledAt = now;

  openOrUpdatePerplexity(query, tabId);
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

chrome.windows.onRemoved.addListener(async (windowId) => {
  const session = await chrome.storage.session.get(SESSION_KEYS);
  if (session.pplxWindowId === windowId) {
    await chrome.storage.session.remove(SESSION_KEYS);
  }
});
