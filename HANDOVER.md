# Markdown Studio: handover

Markdown Studio is a Markdown editor with a live preview, a Clean tool and a Beautify tool. It was built on 2026-12-13 in an earlier session. That session's memory does not carry over, so this file holds what a new session needs.

## What it is

- The whole tool is one file, `index.html`, about 1350 lines of vanilla HTML, CSS and JS. It has no build step.
- It runs from `file://` or from any static web server. To deploy it, copy the file to the server.
- The owner asked for a colourful, modern look with a dark mode.

## Owner decisions (keep these)

- **Wide screens only.** It will not be used on phones, so no mobile layouts are needed. Some mobile and narrow-width CSS rules are still in the file; they are harmless and can be removed.
- **Preview width:** the `.md` block is `width:80%` of the preview pane and centred (`#pvcss`, around line 376). An earlier 800px max-width was removed because the owner found it too narrow.
- **Downloaded HTML:** it uses the same 80% width as the preview. `exportDoc()` (around line 923) reuses the preview CSS and only adds `.md{padding-bottom:64px}`.

## Libraries (pinned on CDNs, each checked to return 200)

| Library | Version | URL |
|---|---|---|
| marked | 15.0.7 | `https://cdn.jsdelivr.net/npm/marked@15.0.7/marked.min.js` |
| DOMPurify | 3.5.0 | `https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js` |
| highlight.js | 11.11.1 | `https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js` |
| Prettier | 3.6.2 | `standalone.js` and `plugins/markdown.js` from jsDelivr |

- Prettier is lazy-loaded the first time Beautify is used, and preloaded 2.5 seconds after page load.
- The fonts are Inter, JetBrains Mono and Space Grotesk from Google Fonts.
- Vendoring these files locally was offered but has not been done.

## How the file is laid out

### Header

The header bar contains:

- the logo
- the Write / Split / Preview switch
- Clean and Beautify
- the Copy menu (Markdown, HTML, formatted text)
- the File menu (Open files, New, Open the sample, Close this tab, Download .md, Download .html)
- the Settings dialog
- the theme toggle

### Document tabs

- A tab bar (`#tabs`, `role=tablist`) sits between the header and the panes. Added 2026-12-17.
- Each tab owns its own `<textarea class="ed">`, created by `makeEd()`; inactive ones are `hidden`. This keeps native undo, cursor and scroll separate per document. The global `ed` is reassigned by `activate()`, so all editing code keeps using `ed`.
- `addTab()`, `activate()`, `closeTab()`, `rename()` and `openFiles()` live under `/* ---------- tabs ---------- */`.
- Open and drop accept several files; each opens in its own tab. A blank untitled tab is reused, and a file already open with identical text is just shown.
- Closing a tab deletes its text from storage; the toast offers Undo. Closing the last tab leaves one blank tab.
- Double-click a tab (or F2) to rename it; the name is used for downloads. Middle-click closes. Arrow keys, Home, End and Delete work in the tab list.
- Beautify is cancelled if the user switches tab or edits while Prettier is loading.

### Editor and gutter

- Each editor is a `<textarea class="ed">` with a formatting toolbar (`#fmt`).
- Edits go through `document.execCommand('insertText')` so that native undo keeps working. `setRangeText` is the fallback.
- A draggable gutter (`#gut`) sits between the editor and the preview. It also responds to arrow keys, and a double-click resets it.

### Preview

- The preview renders inside a shadow root (`#pv`). Its CSS lives in `<template id="pvcss">`.
- Colours are set with `:host` variables. There are four palettes: `:host([data-pal=ocean|sunset|mono])` plus the default, bright.
- For the HTML export, `:host(...)` is rewritten to `:root`.
- Sanitising uses DOMPurify:
  - It forbids `style`, `form`, `button`, `select`, `textarea`, `option` and `dialog` tags, and `style`, `color` and `bgcolor` attributes.
  - A hook gives external links `target=_blank rel=noopener` and turns inputs into disabled checkboxes.
- In the live preview, task checkboxes are re-enabled. Clicking one toggles `[ ]`/`[x]` in the source (`toggleTask`).
- Headings get slug ids. The outline menu (`#ol`) uses them.
- Other preview controls:
  - Code blocks get a language chip and a Copy button.
  - There is a sync-scroll toggle (`#b-sync`).

### Clean engine

- The Clean engine sits between `/*CLEAN-START*/` and `/*CLEAN-END*/` (lines 513–655).
- `RULES` lists every rule with its id, label and whether it is on by default:
  - On by default: invisible, nbsp, trailing, tabs, blank, spacing, atx, closing, setext, bullets, renumber, fences.
  - Off by default: quotes, shift, comments.
- `segment()` separates fenced code and YAML front matter from the text so that Clean leaves them untouched.
- `clean(src, on)` returns `{out, n}`, where `n` holds the count for each rule. These counts feed the toast ("Fixed N issues", with an Undo button).

### Sample, storage and dark mode

- The sample document is in `<script type="text/markdown" id="sample">`. It includes a "messy section" for showing off Clean.
- localStorage keys: `mdstudio:tabs` (JSON `{active, list:[{id,name}]}`), `mdstudio:doc:<id>` (one per tab), `mdstudio:prefs` and `color-scheme`. Keep these names so saved drafts survive a move to another host.
- The pre-tabs keys `mdstudio:doc` and `mdstudio:name` are read once, when `mdstudio:tabs` is missing, to turn an old draft into the first tab. They are not written or deleted any more.
- Dark mode works like this:
  - `<meta name="color-scheme">` is set by an inline script in `<head>` so the page does not flash the wrong theme.
  - Colours use `light-dark()`.
  - The toggle has two states. Choosing the theme that matches the system setting clears the stored value.
  - Open tabs stay in sync through the `storage` event.

## Shortcuts

- **Editor:**
  - Ctrl+B, I, K and E for bold, italic, link and code
  - Tab / Shift+Tab to indent and outdent (press Esc, then Tab, to leave the editor)
  - Enter continues a list
- **Global:**
  - Ctrl+S downloads the .md file
  - Alt+Shift+C runs Clean
  - Alt+Shift+F runs Beautify
  - Alt+Shift+N opens a new tab, Alt+Shift+W closes the current tab, Alt+Shift+Left/Right switch tabs
  - Esc closes menus

## Testing notes (Windows machine)

- The Chrome extension was not connected, so testing used headless Chrome from the command line: `chrome --headless=new --screenshot=out.png --window-size=1920,1080 <url>`.
  - Serve the folder with `python -m http.server` so that the page has an http origin.
  - Headless Chrome will not go narrower than about 500px.
- The last full check passed:
  - The libraries loaded and the sample rendered.
  - Highlighting worked and the task-box toggle worked.
  - Clean fixed 11 issues on the sample, a second run changed nothing, and Undo restored the text.
  - Beautify through Prettier worked.
- The change to the export CSS was not re-tested.
- Tabs were tested on 2026-12-17 with a harness page that drives `index.html` in an iframe (23 checks: migration, new/switch/close/undo-close, per-tab undo, multi-file open, rename, reload restore, Clean). Run headless Chrome with `--virtual-time-budget=60000 --dump-dom`; in real time it stalls on the CDN loads.
- Nothing has been tested in Safari or Firefox.
- On Windows, `npx` can fail from Git Bash because its install path contains a space. Run it from PowerShell as `npx.cmd`.

## Ideas not taken up yet

- Vendor the CDN libraries locally.
- Remove the leftover mobile CSS.
