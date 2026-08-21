// Shared constants/helpers for background.js and popup.js.

const DEFAULT_SETTINGS = {
  enabled: true, // master on/off switch
  splitEnabled: true, // open a Perplexity answer window next to Google search
  renameEnabled: true, // relabel Google's "AI Overview" box as "Gemini"
  panelWidth: 420, // px, width of the Perplexity side window
  resizeMainWindow: false, // also shrink+move the Google window for a true side-by-side split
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
// the background service worker and the popup page without bundling.
if (typeof module !== "undefined") {
  module.exports = { DEFAULT_SETTINGS, getSettings, perplexitySearchUrl };
}
