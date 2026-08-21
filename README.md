# Google Search + Perplexity Split View

A Chrome extension (Manifest V3) that:

1. **Shows a Perplexity answer in Chrome's native side panel for every Google
   search — without ever having to deliberately click the toolbar icon.**
   The panel opens the first time you click *anywhere* on a Google search
   results page (any normal click — a search result, a link, anywhere on the
   page — works; you don't need to aim for the extension's icon). From then
   on it stays open and updates itself to the current query automatically,
   docked to the side of the browser window.
2. **Renames Google's "AI Overview" box to "Gemini".**
   The label at the top of Google's AI-generated overview box is rewritten to
   "Gemini" wherever it appears on the search results page.

## Why "click anywhere" instead of fully automatic

Chrome will not let an extension open its side panel except in direct
response to a real user gesture — a background script reacting to a page
load never counts, no matter how it's wired. There's no way around this.
What *does* count as a gesture is any real click on the page itself, so this
extension listens for a click anywhere on the Google results page (without
interfering with it — it doesn't call `preventDefault`/`stopPropagation`, so
every normal link, button, and search result keeps working exactly as
before) and uses that as the trigger to open the panel. In practice this
means the panel opens the moment you do anything on the results page, not
just when you click the extension's icon.

## Install (unpacked, for development/testing)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this repo's folder (the one containing
   `manifest.json`).
4. Go to `google.com`, run a search, and click anywhere on the results page —
   the Perplexity side panel opens with that query, and any "AI Overview" box
   reads "Gemini". Every search after that updates the same panel
   automatically, no more clicking required.

## Settings

Open the side panel and click the ⚙ button in its header to reveal:

- Turn the whole extension on/off.
- Turn side-panel syncing on/off independently.
- Turn the "AI Overview" → "Gemini" rename on/off independently.
- Add extra exact label strings to catch, if Google's "AI Overview" heading
  in your language/locale isn't already recognized (see below).

The panel also has an ⧉ button to open the current answer in a full browser
tab. The toolbar icon and the `Ctrl+Shift+Y` / `Cmd+Shift+Y` keyboard
shortcut (customizable at `chrome://extensions/shortcuts`) also open the
panel directly, as extra ways in alongside "click anywhere".

## How it works

- `content.js` runs on Google search pages and:
  - Listens for a click anywhere on the page (capture phase, passive — it
    never blocks the click's normal effect) and messages the background
    worker to open the panel. The background worker's handler calls
    `chrome.sidePanel.open()` as the very first, synchronous line of that
    message handler, with nothing awaited first — Chrome's "was this
    triggered by a real gesture" window is short-lived, and any delay first
    risks it expiring before the call runs.
  - Sends the current query to the background worker (in addition to the
    `webNavigation` listener below), to also catch unusual client-side
    navigations.
  - Watches the page (via `MutationObserver`) for Google's "AI Overview"
    heading text and rewrites it to "Gemini". Since Google doesn't expose a
    stable attribute for this box, matching is done against a list of known
    label strings (English + a few Hebrew variants) — extend the list from
    the side panel's settings if your locale shows different exact wording.
- `background.js` (service worker) listens for navigations to a Google
  `/search` results page (via `chrome.webNavigation`), reads the `q` query
  parameter, and stores it so the panel updates to
  `https://www.perplexity.ai/search?q=...`. It also surfaces state on the
  toolbar icon itself (a badge and hover tooltip) — useful for diagnosing
  without opening DevTools: hovering the icon after a reload shows
  `Perplexity Split View (v<version> loaded)`, confirming the reload
  actually picked up the latest code; a failed open attempt shows a red
  "ERR" badge with the exact error message in the tooltip.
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

## Known limitations

- Matching Google's "AI Overview" label is text-based and best-effort, since
  Google doesn't expose a stable selector for it and the wording varies by
  locale and changes over time. Use the "extra labels" field in the side
  panel's settings to add your exact locale's wording if it isn't caught out
  of the box.
