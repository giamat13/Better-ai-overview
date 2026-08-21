// Shared constants/helpers for background.js and sidepanel.js.

const DEFAULT_SETTINGS = {
  enabled: true, // master on/off switch
  splitEnabled: true, // keep the side panel synced to the current Google search
  renameEnabled: true, // relabel Google's "AI Overview" box as "Gemini"
  customLabels: [], // extra exact-match label strings to catch other locales
};

async function getSettings() {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

function perplexitySearchUrl(query) {
  return `https://www.perplexity.ai/search?q=${encodeURIComponent(query)}`;
}

// Node-style export guard so the same file can be <script>-included by both
// the background service worker and the side panel page without bundling.
if (typeof module !== "undefined") {
  module.exports = { DEFAULT_SETTINGS, getSettings, perplexitySearchUrl };
}
