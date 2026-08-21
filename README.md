# Google Search + Perplexity Split View

A Chrome extension (Manifest V3) that:

1. **Opens a small Perplexity answer window next to every Google search —
   fully automatically, no click required.** Whenever you search on Google,
   a small popup window is docked to the side of your screen with the same
   query answered on [perplexity.ai](https://www.perplexity.ai). The window
   is reused and updated in place for each new search, instead of piling up
   new windows.
2. **Renames Google's "AI Overview" box to "Gemini".**
   The label at the top of Google's AI-generated overview box is rewritten to
   "Gemini" wherever it appears on the search results page.

This uses a real, separate popup window rather than Chrome's side panel,
specifically because opening a side panel requires a manual click every
session (Chrome will not let an extension auto-open its side panel from a
background script — only a real popup window can open with zero clicks).

## Install (unpacked, for development/testing)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this repo's folder (the one containing
   `manifest.json`).
4. Go to `google.com` and run a search — the Perplexity window opens on the
   side automatically, and any "AI Overview" box will read "Gemini". No
   clicking the extension's icon is needed.

## Settings

Click the extension's icon in the toolbar to open its settings popup:

- Turn the whole extension on/off.
- Turn the Perplexity side window on/off independently.
- Turn the "AI Overview" → "Gemini" rename on/off independently.
- Set the side window's width (small, by default 420px).
- Optionally also resize/move the Google window itself, so the two sit in a
  true side-by-side split (off by default, since it takes over your main
  browser window's position).
- Add extra exact label strings to catch, if Google's "AI Overview" heading
  in your language/locale isn't already recognized (see below).

## How it works

- `background.js` (service worker) listens for navigations to a Google
  `/search` results page (via `chrome.webNavigation`), reads the `q` query
  parameter, and opens/updates a small popup window pointed at
  `https://www.perplexity.ai/search?q=...`, positioned at the edge of the
  current display using `chrome.system.display`. None of this needs a user
  gesture, which is what makes the fully-automatic behavior possible.
- `content.js` runs on Google search pages and:
  - Sends the current query to the background worker as a fallback signal
    (in addition to the `webNavigation` listener), to also catch unusual
    client-side navigations.
  - Watches the page (via `MutationObserver`) for Google's "AI Overview"
    heading text and rewrites it to "Gemini". Since Google doesn't expose a
    stable attribute for this box, matching is done against a list of known
    label strings (English + a few Hebrew variants) — extend the list from
    the extension's popup if your locale shows different exact wording.
- `popup.html`/`popup.js` is the settings UI, backed by `chrome.storage.sync`.

## Known limitations

- The Perplexity window is a real, separate popup window (not an embedded
  `<iframe>` in a side panel), since most sites — including Perplexity —
  block being framed by third-party pages for security reasons, and Chrome's
  side panel can't be opened automatically without a click. A real popup
  window has neither restriction.
- Matching Google's "AI Overview" label is text-based and best-effort, since
  Google doesn't expose a stable selector for it and the wording varies by
  locale and changes over time. Use the "extra labels" field in the popup to
  add your exact locale's wording if it isn't caught out of the box.
