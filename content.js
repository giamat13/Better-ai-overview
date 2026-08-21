// Runs on Google search results pages.
// 1) Relabels the "AI Overview" box as "Gemini".
// 2) Tells the background worker which query to show in the Perplexity side window.

const NEW_LABEL = "Gemini";
const MAX_LABEL_LENGTH = 40;

// Known "AI Overview" heading strings across a few locales. Google doesn't expose
// a stable data attribute for this box, so matching is text-based and best-effort.
// Users can add their own exact strings from Settings if their locale isn't covered.
const BUILTIN_LABEL_PATTERNS = [
  /^AI overview$/i,
  /^AI overviews$/i,
  /^AI-generated overview$/i,
  /^generative AI overview$/i,
  /^סקירה כללית של AI$/,
  /^סקירה כללית מאת AI$/,
  /^סקירה כללית שנוצרה על ידי AI$/,
  /^סקירת AI$/,
  /^תקציר AI$/,
];

let customPatterns = [];

function isLabelMatch(text) {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > MAX_LABEL_LENGTH || trimmed === NEW_LABEL) return false;
  return (
    BUILTIN_LABEL_PATTERNS.some((re) => re.test(trimmed)) ||
    customPatterns.some((re) => re.test(trimmed))
  );
}

function renameLabelsIn(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parentTag = node.parentElement?.tagName;
      if (parentTag === "SCRIPT" || parentTag === "STYLE") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const toRename = [];
  let node;
  while ((node = walker.nextNode())) {
    if (isLabelMatch(node.textContent)) toRename.push(node);
  }
  for (const textNode of toRename) {
    textNode.textContent = NEW_LABEL;
  }

  root.querySelectorAll?.("[aria-label]").forEach((el) => {
    const label = el.getAttribute("aria-label");
    if (label && isLabelMatch(label)) el.setAttribute("aria-label", NEW_LABEL);
  });
}

function startObserving() {
  renameLabelsIn(document.body);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const added of mutation.addedNodes) {
        if (added.nodeType === Node.ELEMENT_NODE || added.nodeType === Node.TEXT_NODE) {
          renameLabelsIn(added.nodeType === Node.TEXT_NODE ? added.parentElement ?? document.body : added);
        }
      }
      if (mutation.type === "characterData" && mutation.target.nodeType === Node.TEXT_NODE) {
        if (isLabelMatch(mutation.target.textContent)) {
          mutation.target.textContent = NEW_LABEL;
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function notifyBackgroundOfQuery() {
  const query = new URLSearchParams(window.location.search).get("q");
  if (query) chrome.runtime.sendMessage({ type: "google-search", query }).catch(() => {});
}

// Chrome only allows the side panel to auto-open in direct response to a real
// user gesture — never from a background script reacting to a page load. A
// click anywhere on this page IS such a gesture, so piggyback on every click
// (without interfering with it — no preventDefault/stopPropagation, so normal
// links, buttons and search results keep working exactly as before) to ask the
// background worker to open the panel. This makes "click anywhere on the
// results page" effectively open it, instead of requiring the toolbar icon.
function armClickToOpenPanel() {
  document.addEventListener(
    "click",
    () => {
      console.log("[perplexity-split] click seen, notifying background");
      chrome.runtime.sendMessage({ type: "page-click" }).catch((e) => console.log("[perplexity-split] sendMessage failed", e));
    },
    { capture: true }
  );
}

chrome.storage.sync.get({ enabled: true, renameEnabled: true, customLabels: [] }, (settings) => {
  customPatterns = (settings.customLabels || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"));

  if (settings.enabled && settings.renameEnabled) startObserving();
});

notifyBackgroundOfQuery();
armClickToOpenPanel();
