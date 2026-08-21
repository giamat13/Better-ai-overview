const frame = document.getElementById("pplxFrame");
const emptyState = document.getElementById("emptyState");
const openExternalBtn = document.getElementById("openExternal");
const toggleSettingsBtn = document.getElementById("toggleSettings");
const settingsPanel = document.getElementById("settingsPanel");

const settingsEls = {
  enabled: document.getElementById("enabled"),
  splitEnabled: document.getElementById("splitEnabled"),
  renameEnabled: document.getElementById("renameEnabled"),
  customLabels: document.getElementById("customLabels"),
};

let currentQuery = null;

function showQuery(query) {
  currentQuery = query;
  if (!query) {
    frame.src = "about:blank";
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;
  frame.src = perplexitySearchUrl(query);
}

openExternalBtn.addEventListener("click", () => {
  if (currentQuery) chrome.tabs.create({ url: perplexitySearchUrl(currentQuery) });
});

toggleSettingsBtn.addEventListener("click", () => {
  settingsPanel.hidden = !settingsPanel.hidden;
});

function loadSettings() {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    settingsEls.enabled.checked = settings.enabled;
    settingsEls.splitEnabled.checked = settings.splitEnabled;
    settingsEls.renameEnabled.checked = settings.renameEnabled;
    settingsEls.customLabels.value = (settings.customLabels || []).join("\n");
  });
}

function saveSettings() {
  chrome.storage.sync.set({
    enabled: settingsEls.enabled.checked,
    splitEnabled: settingsEls.splitEnabled.checked,
    renameEnabled: settingsEls.renameEnabled.checked,
    customLabels: settingsEls.customLabels.value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  });
}

settingsEls.enabled.addEventListener("change", saveSettings);
settingsEls.splitEnabled.addEventListener("change", saveSettings);
settingsEls.renameEnabled.addEventListener("change", saveSettings);
settingsEls.customLabels.addEventListener("blur", saveSettings);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "query-update" && message.query) showQuery(message.query);
});

loadSettings();
chrome.storage.session.get({ currentQuery: null }, (state) => showQuery(state.currentQuery));
