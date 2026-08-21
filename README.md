# Google Search + Perplexity Split View

A Chrome extension (Manifest V3) that:

1. **Shows a Perplexity answer in Chrome's native side panel for every Google
   search.** Whenever you search on Google, the panel updates to the same
   query answered on [perplexity.ai](https://www.perplexity.ai), docked to
   the side of the browser window (not a separate popup window).
2. **Renames Google's "AI Overview" box to "Gemini".**
   The label at the top of Google's AI-generated overview box is rewritten to
   "Gemini" wherever it appears on the search results page.

## Install (unpacked, for development/testing)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this repo's folder (the one containing
   `manifest.json`).
4. Click the extension's icon in the toolbar **once** — this opens the side
   panel (Chrome requires a real click the first time; after that it updates
   itself automatically). Then go to `google.com` and run a search: the panel
   updates with the Perplexity answer, and any "AI Overview" box reads
   "Gemini".

## Settings

Open the side panel and click the ⚙ button in its header to reveal:

- Turn the whole extension on/off.
- Turn side-panel syncing on/off independently.
- Turn the "AI Overview" → "Gemini" rename on/off independently.
- Add extra exact label strings to catch, if Google's "AI Overview" heading
  in your language/locale isn't already recognized (see below).

The panel also has an ⧉ button to open the current answer in a full browser
tab.

## How it works

- `background.js` (service worker) listens for navigations to a Google
  `/search` results page (via `chrome.webNavigation`), reads the `q` query
  parameter, and calls `chrome.sidePanel.setOptions()`/stores the query so
  the panel updates to `https://www.perplexity.ai/search?q=...`.
- `sidepanel.html`/`sidepanel.js` is the panel itself: an `<iframe>` pointed
  at Perplexity's search results for the current query, plus the settings UI
  (backed by `chrome.storage.sync`).
- `rules.json` (loaded via `declarativeNetRequest`) strips the
  `X-Frame-Options`/`Content-Security-Policy` response headers on requests to
  perplexity.ai's `sub_frame` (iframe) loads, since most sites — including
  Perplexity — otherwise block being framed by third-party pages. This only
  affects how the page renders inside our own extension's panel; nothing
  else about the site is modified. If Perplexity ever adds JavaScript-based
  frame-busting on top of those headers, the panel's ⧉ "open in a new tab"
  button is the fallback.
- `content.js` runs on Google search pages and:
  - Sends the current query to the background worker as a fallback signal
    (in addition to the `webNavigation` listener), to also catch unusual
    client-side navigations.
  - Watches the page (via `MutationObserver`) for Google's "AI Overview"
    heading text and rewrites it to "Gemini". Since Google doesn't expose a
    stable attribute for this box, matching is done against a list of known
    label strings (English + a few Hebrew variants) — extend the list from
    the side panel's settings if your locale shows different exact wording.

## Known limitations

- Chrome only allows an extension to auto-open its side panel in direct
  response to a user gesture (like a toolbar icon click) — a background
  script reacting to a page navigation doesn't count. So the panel has to be
  opened once, manually, via the extension's icon; from then on it stays
  open and updates itself on every subsequent Google search automatically.
- Matching Google's "AI Overview" label is text-based and best-effort, since
  Google doesn't expose a stable selector for it and the wording varies by
  locale and changes over time. Use the "extra labels" field in the side
  panel's settings to add your exact locale's wording if it isn't caught out
  of the box.
