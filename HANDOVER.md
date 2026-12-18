# Markdown Studio: handover

Markdown Studio is a Markdown editor with a live preview, a Clean tool and a Beautify tool. It was built on 2026-12-13 in an earlier session. That session's memory does not carry over, so this file holds what a new session needs.

## What it is

- The whole tool is one file, `index.html`, about 1880 lines of vanilla HTML, CSS and JS. It has no build step.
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
- Closing a tab deletes its text from storage; the toast offers Undo. Closing the last tab leaves one blank tab. A tab with unsaved changes asks Save / Don't save / Cancel first (`requestClose()`), unless another window has the same document open.
- Double-click a tab (or F2) to rename it; the name is used for downloads. Middle-click closes. Arrow keys, Home, End and Delete work in the tab list.
- Beautify is cancelled if the user switches tab or edits while Prettier is loading.

### Saving, recovery and several windows (added 2026-12-17)

- **Save** (Ctrl+S) and **Save as** (Ctrl+Shift+S) use the File System Access API (`showOpenFilePicker`, `showSaveFilePicker`, and `getAsFileSystemHandle()` on drop, which must be called inside the drop event). Handles are kept in IndexedDB (database `mdstudio`, store `h`, key = tab id) so Save still writes to the same file after a restart; Chrome asks for write permission on the first save.
- Before writing, `save()` compares the file's `lastModified` with the time it was opened or last saved; if the file changed on disk and its text differs, it asks Replace / Save as / Cancel.
- Unsaved = `hash(text) !== tab.savedHash` (cyrb53). A dirty tab shows a coral dot in place of its ×, and the status bar says "Unsaved changes". `beforeunload` warns when any tab is dirty and not open in another window.
- **Windows:** each browser tab or window has an id (sessionStorage `mdstudio:win`, so it survives a reload) and holds a Web Lock named `mdstudio:win:<id>` while open. Its tab list is `mdstudio:win:<id>` in localStorage. At start-up (`start()`, under the lock `mdstudio:start`) a window takes over the lists of windows whose lock is gone (closed or crashed); several copies of the same file keep the most recently changed one (`changedAt`). A copied browser tab gets a new id because its id's lock is taken.
- **Recovery:** after start-up, dirty tabs that were taken over, or all dirty tabs unless the page was reloaded, are listed in the `#rec` dialog with a Save button each.
- **Same document in two windows:** windows talk over a BroadcastChannel (`mdstudio`): `hello`, `state` (the window's `fileKey`s), `bye`, `edit` and `saved`. `fileKey` identifies a document across windows: the same file handle (checked with `isSameEntry`) gets the same key; without file access it is name + hash of the opened text. A shared document is mirrored: every committed edit is sent, and `applyRemote()` splices it in and adds the changed lines to `tab.marks`. When a second window opens a document, the window that opened it first sends its text over. Marks are drawn as tinted bars over the editor (`#chg`, positioned with `edTops()`) and as `data-chg` on preview blocks, and are moved through later edits by `lineDiff()`/`shiftMarks()`. The `#note` bar warns while the document is shared; "Clear highlights" removes marks.

- **Changes on disk** (for example the file was saved from another browser, which shares no storage with this one): `checkDisk()` runs when the window gets the focus back and reads each linked file it has read permission for; reopening a file that is already open runs the same check with the fresh handle. `diskChanged()` ignores a file that still matches what the tab last loaded or saved (`savedHash`). Otherwise a tab without unsaved changes loads the file (`loadFromDisk()`, with Undo, changed lines highlighted and the `#note` bar saying it changed on disk); a tab with unsaved changes asks Load the file from disk / Keep this tab's version, and is not asked again for the same change.
- Opening a file when a tab of the same name is open but not linked to a file (opened in a browser without file access, or before Save existed) asks whether to use that tab with the file, open a new tab, or cancel.
- After a restart Chrome keeps read permission only if the user chose "Allow on every visit"; otherwise the focus check skips that file until it is opened again or saved.

### Other browsers

- Firefox and Safari have no File System Access API. There, Open uses the file input, and Save / Save as download the document (the download is the saved copy) and mark it saved. Everything else, including the warnings, recovery and two-window mirroring, works the same.
- Inactive tabs' textareas are hidden with `visibility:hidden` in the shared grid cell. `display:none`, or switching them to `position:absolute`, makes Firefox drop the text box's undo history.

### Editor and gutter

- Each editor is a `<textarea class="ed">` with a formatting toolbar (`#fmt`).
- Edits go through `document.execCommand('insertText')` so that native undo keeps working. `setRangeText` is the fallback.
- A draggable gutter (`#gut`) sits between the editor and the preview. It also responds to arrow keys, and a double-click resets it.
- On a portrait screen wider than 760px (a vertical monitor), Split stacks the editor above the preview and the gutter runs across (`@media (orientation:portrait) and (min-width:761px)`, and `portrait` in the script). Each layout keeps its own split: `P.split` (side by side, `--split`) and `P.splitV` (stacked, `--split-v`). Up/Down arrows move the stacked gutter. Added 2026-12-18.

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
  - There is a sync-scroll toggle (`#b-sync`). Sync matches content, not scroll percentage (changed 2026-12-17):
    - `parseWithLines()` lexes with marked and inserts a marker before each top-level block; `tagLines()` moves the block's source line onto the rendered element as `data-line`, and also numbers list items and table rows. `exportFragment()` strips `data-line`.
    - `syncMap()` pairs each tagged element's top in the preview with that line's top in the editor. Editor line tops come from `edTops()`, which lays the text out in a hidden mirror div with the textarea's width and font, so wrapped lines count. Scrolling interpolates between the pairs (`interp()`).
    - The map is rebuilt lazily after a render, a resize, an image load, a font load, a view change or a preview text-size change. Copy font longhands to the mirror: the `font` shorthand reads as empty because of `font-variant-ligatures:none`.
    - After each render the preview re-aligns to the editor.
  - Search the preview (added 2026-12-17): the magnifier button (`#b-find`) or Ctrl+F opens a floating bar (`#find`) over the preview. Ctrl+F pressed in the search box falls through to the browser's own find.
    - `findAll()` joins the preview's text nodes, with a newline between blocks so a match never spans two blocks, and turns regex matches into Ranges. The query is matched literally. Results are capped at 5000.
    - Matches are painted with the CSS Custom Highlight API (`pv-find`, `pv-find-cur`), so the preview DOM is not changed. The `::highlight` styles are a separate `<style>` in the shadow root, kept out of `#pvcss` so the HTML export does not carry them.
    - Enter / Shift+Enter step through matches; the preview jumps (not smooth, which fought scroll sync) and the editor follows by sync. A match in a closed `<details>` opens it; a match off the side of a code block or table scrolls it sideways.
    - The search re-runs after every render, so it follows edits and tab switches. Match case is saved in prefs (`findCase`).

### Clean engine

- The Clean engine sits between `/*CLEAN-START*/` and `/*CLEAN-END*/` (lines 513–655).
- `RULES` lists every rule with its id, label and whether it is on by default:
  - On by default: invisible, nbsp, trailing, tabs, blank, spacing, atx, closing, setext, bullets, renumber, fences.
  - Off by default: quotes, shift, comments.
- `segment()` separates fenced code and YAML front matter from the text so that Clean leaves them untouched.
- `clean(src, on)` returns `{out, n}`, where `n` holds the count for each rule. These counts feed the toast ("Fixed N issues", with an Undo button).

### Sample, storage and dark mode

- The sample document is in `<script type="text/markdown" id="sample">`. It includes a "messy section" for showing off Clean.
- localStorage keys: `mdstudio:win:<window id>` (JSON `{active, tabs:[{id,name,fileKey,savedHash,mtime,openedAt,changedAt}]}`, one per window), `mdstudio:doc:<tab id>` (one per tab), `mdstudio:prefs` and `color-scheme`. File handles are in IndexedDB `mdstudio`. Keep these names so saved work survives a move to another host.
- `mdstudio:tabs` (the single shared tab list used before 2026-12-17) is taken over once at start-up and then deleted.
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
  - Ctrl+S saves to the file, Ctrl+Shift+S saves as a new file (Download .md is in the File menu)
  - Alt+Shift+C runs Clean
  - Alt+Shift+F runs Beautify
  - Ctrl+F searches the preview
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
- Cross-browser test run on 2026-12-17 with Playwright (Chromium 160, Firefox 162, WebKit 27.2), five harness pages (the fifth, disk changes: 13 checks, 6 outside Chromium) driving `index.html` in iframes: tabs 23, scroll sync 7, search 21, save/windows/recovery 30 checks (27 outside Chromium, which has no disk-change case). All passed in all three. The save test stands Chrome's private origin file system (OPFS) in for disk files and replaces only the two pickers; outside Chromium it catches downloads. Headless Chrome's `--virtual-time-budget` never finishes OPFS calls, so run these in real time (Playwright).
- Tabs were tested on 2026-12-17 with a harness page that drives `index.html` in an iframe (23 checks: migration, new/switch/close/undo-close, per-tab undo, multi-file open, rename, reload restore, Clean). Run headless Chrome with `--virtual-time-budget=60000 --dump-dom`; in real time it stalls on the CDN loads.
- Nothing has been tested in Safari or Firefox.
- On Windows, `npx` can fail from Git Bash because its install path contains a space. Run it from PowerShell as `npx.cmd`.

## Ideas not taken up yet

- Vendor the CDN libraries locally.
- Remove the leftover mobile CSS.
