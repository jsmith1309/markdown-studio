# Markdown Studio: handover

Markdown Studio is a Markdown editor with a live preview, a Clean tool and a Beautify tool. It was built on 2026-12-13 in an earlier session. That session's memory does not carry over, so this file holds what a new session needs.

## What it is

- The tool is `index.html`, about 2600 lines of vanilla HTML, CSS and JS, plus the libraries and fonts in `vendor/`. It has no build step.
- It runs from `file://` or from any static web server. To deploy it, copy `vendor/`, `mdstudio-viewer.js` and `index.html` to the server, in that order.
- `index.html?view` is the read-only viewer that other apps use to show reports; see "Viewer mode" below.

| File | What it is |
|---|---|
| `index.html` | the editor and the viewer |
| `vendor/` | libraries, fonts, `LICENSES.txt` |
| `mdstudio-viewer.js` | helper that other apps load to open the viewer |
| `docs/INTEGRATION.md` | guide for those apps, complete on its own |
| `examples/` | demo app page and sample reports; not needed on the site |
- The owner asked for a colourful, modern look with a dark mode.

## Owner decisions (keep these)

- **Wide screens only.** It will not be used on phones, so no mobile layouts are needed. Some mobile and narrow-width CSS rules are still in the file; they are harmless and can be removed.
- **Preview width:** the text is 80% of the preview pane and centred. An earlier 800px max-width was removed because the owner found it too narrow. Since 2026-12-29 the `.md` block is a sheet: `width:80%` with `content-box`, so its padding (up to 5% a side) comes on top.
- **Downloaded HTML:** it uses the same sheet and 80% text width as the preview. `exportDoc()` reuses the preview CSS and adds the page's ground colour and padding. The PDF has no sheet: plain white, full width.
- **Surfaces must be told apart** (2026-12-29): content and empty area have different backgrounds, and tables, quotes, code and headings stand out from the sheet. Dark mode uses the Slate steps `--ground` #0b0e13, `--panel` #212935, `--raised` #2c3542 (bars, buttons), lines #4a576c. The preview has its own copies in `#pvcss` (`--ground`, `--pbg`). Keep at least 1.3:1 between sheet and ground in dark (1.15 in light), 1.2:1 between alternate table rows and the sheet in dark, and 4.5:1 for text on every surface, in all four palettes.
- **PDF export:** a table is not split across two pages. It moves whole to the next page; only a table taller than a page is split, between rows, with its header repeated. The heading and description above a table stay on the same page as the table.

- **Viewer mode** (decided 2026-12-26):
  - Read-only: Clean and Beautify change the text on screen only, and nothing goes back to the app.
  - Separate from the editor: reports never reach its saved tabs, recovery or "open in another window" checks. There is no "Open in editor" button.
  - Any app may use it, but only the window that opened or embeds the viewer can send a report. The header shows the sender's address when it is another site.
  - Each app keeps its own copy of the files.
  - **Compatibility promise:** message format 1, the `?view` parameters, `mdstudioViewer.show()` and the helper's functions keep working in later versions. Options may be added; existing ones keep their meaning.
- **The guide stays generic:** the repo is public, so no names, paths or addresses of the owner's other apps in it.

## Libraries (copies in `vendor/`, so nothing is loaded from the web)

| Library | Version | File |
|---|---|---|
| marked | 15.0.7 | `marked.min.js` |
| DOMPurify | 3.5.0 | `purify.min.js` |
| highlight.js | 11.11.1 | `highlight.min.js` |
| Prettier | 3.6.2 | `prettier.js` (npm: `standalone.js`), `prettier-markdown.js` (npm: `plugins/markdown.js`) |

- The files are unchanged copies; on 2026-12-26 each was compared with a second CDN. `.gitattributes` keeps git from changing their line endings.
- When you upgrade one, update this table and `LICENSES.txt`. File names carry no version, so browsers may hold the old one for a while; add a `?v=` to the address in `index.html` if that matters.
- Prettier is lazy-loaded the first time Beautify is used, and preloaded 2.5 seconds after page load.
- The fonts are Inter, JetBrains Mono and Space Grotesk: variable fonts as Google Fonts serves them, one file per character set, listed in `vendor/fonts.css`. Only a downloaded .html still links to Google Fonts, because it has no `vendor/` beside it.

## How the file is laid out

### Header

The header bar contains:

- the logo
- the Write / Split / Preview switch
- Clean and Beautify
- the Copy menu (Markdown, HTML, formatted text)
- the File menu (Open files, New, Open the sample, Close this tab, Download .md, Download .html, Export PDF)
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
- **Line endings** (2026-12-29): a text box holds only `\n`, so `readDoc()` turns a file's text into that form before anything compares or hashes it, and notes the file's own kind in `tab.eol` (the more common one in a mixed file). Save and Download .md write it back with `withEol()`. New documents use `\n`. Always read a file through `readDoc()`: hashing the raw text made every Windows file look changed. `restore()` repairs tabs saved before this.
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
    - The map is rebuilt lazily after a render, a resize, an image load, a font load, a view change or a change to the preview or editor text size (the editor size is the `--ed-size` variable on the root element; `P.edSize`, 12–22 px, default 15). Copy font longhands to the mirror: the `font` shorthand reads as empty because of `font-variant-ligatures:none`.
    - After each render the preview re-aligns to the editor.
  - Search the preview (added 2026-12-17): the magnifier button (`#b-find`) or Ctrl+F opens a floating bar (`#find`) over the preview. Ctrl+F pressed in the search box falls through to the browser's own find.
    - `findAll()` joins the preview's text nodes, with a newline between blocks so a match never spans two blocks, and turns regex matches into Ranges. The query is matched literally. Results are capped at 5000.
    - Matches are painted with the CSS Custom Highlight API (`pv-find`, `pv-find-cur`), so the preview DOM is not changed. The `::highlight` styles are a separate `<style>` in the shadow root, kept out of `#pvcss` so the HTML export does not carry them.
    - Enter / Shift+Enter step through matches; the preview jumps (not smooth, which fought scroll sync) and the editor follows by sync. A match in a closed `<details>` opens it; a match off the side of a code block or table scrolls it sideways.
    - The search re-runs after every render, so it follows edits and tab switches. Match case is saved in prefs (`findCase`).

### Pictures from a folder (added 2026-12-29)

- The browser hands over a document without its folder, so a relative address such as `img/chart.png` finds nothing. When that happens, a bar (`#pics`) over the preview offers "Choose folder…". The code is under `/* ---------- pictures from a folder ---------- */`.
- `chooseDir()` opens `showDirectoryPicker` (read only, starting at the document). `resolve()` must find the document inside the folder; otherwise the person is asked to choose again. The folder's handle is kept in IndexedDB (key and id `d:<id>`, handle in `dir`) and serves every document inside it.
- `localPics()` runs in `render()` before the new preview is on the page. It keeps the original address in `data-mds-src` / `data-mds-srcset` (removed from a document's own HTML) and puts in a `blob:` address. Pictures already read are set at once, so typing causes no flicker or scroll jump. Covers `img` and `picture > source`; an address starting with `/` counts from the chosen folder. If several chosen folders hold the document, the outermost is tried first.
- A picture no folder has keeps its original address, so it is looked for beside `index.html`, as before.
- Only files with a picture extension are read (`PIC_EXT`), so a document cannot pull another file from the folder into an export.
- The bar has six messages: `choose` (no folder yet), `allow` (the browser wants permission again after a restart), `again` (it did not ask, or refused: choose the folder once more, which needs no question; the `allow` bar has that button too), `plain` (see Dia below), `outside` (the address leads out of the chosen folder) and `missing` (names the picture, no button). × hides that message for that tab until a reload.
- When the window gets the focus back, `checkPics()` picks up pictures added or changed on disk, and folders chosen in another window.
- **Allow can go unanswered** (reported 2026-12-29): the button seemed dead after a restart. `allowDir()` switches the bar to `again` when the request is refused, or when the window still has the focus a second later, because the browser's question would have taken it. In automated Chrome 159, permission calls and `resolve()` never answered at all, so every such call here goes through `within()` with a time limit. The exact cause in the owner's browser is not known.
- Use the live folder handle while there is one (`dirLive`): in a test, Chrome did not treat the copy read back from IndexedDB as allowed. Its folders are read without asking `queryPermission()` first; a read that is refused takes them off the list.
- **Dia** (Chromium based, reported 2026-12-29): the folder window opens, but the page never gets the folder, and the next try fails with "File picker already active". `chooseDir()` notices either sign and calls `goPlain()`, which remembers it for this browser version (`P.plain`). The bar then asks for the folder to be dragged onto the page, and its button uses a file input with `webkitdirectory` instead (`pickPlain()`).
- A dropped folder (any Chromium browser) is read through `webkitGetAsEntry()`, which needs no permission question (on a `file://` page that is blocked, so the dropped folder's handle is used there). `looseDir()` makes it answer like a folder handle; the document is found in it by name plus date or text. It cannot be kept: after a reload it has to be dropped again.
- Exports: Download .html and Copy formatted text carry the pictures inside as `data:` addresses (`embedPics()`); Copy HTML puts the original addresses back; the PDF frame uses the `blob:` ones. Exports wait for pictures still being read (`picWait`).
- No bar in Firefox and Safari (no folder access), in the viewer (it has a base address), or for a document that is not linked to a file; saving it to a file is enough.

### PDF export (added 2026-12-25)

- File > Export PDF or Ctrl+P runs `exportPdf()`. It puts `exportDoc(true)` in a hidden iframe (`srcdoc`), waits for images (10 s at most) and fonts (4 s at most), and opens the browser's print window, where the user picks "Save as PDF". No PDF library is used, so text stays selectable and links work.
- `PRINT_CSS` holds the paper styles: always the light colours, 11pt text, 16mm margins, wrapped code lines, and the page-break rules. The palette is the one chosen for the preview; the preview text size is not used.
- The iframe is laid out 178mm wide (A4 inside its margins). A table too wide for that gets the class `wide`: smaller text, and words may break. The iframe must not be `display:none`, or its fonts do not load.
- `keepTables()` wraps each table with the blocks above it, back to the nearest heading, in a `.keep` div that is not split. If the group is taller than a page, or there is no heading, only the block just above the table is kept with it. A table taller than a page gets the class `tall`, so it starts right under its text and splits between rows.
- Closed `<details>` are opened, and task boxes are enabled so they print in colour.
- `document.title` is set to the document's name while the print window is open, because browsers use it as the suggested file name.
- Tested with real PDFs from Chrome (`--kiosk-printing` with "Save as PDF" preselected, over http and `file://`). In such tests, let Chrome run for about 3 seconds before printing: with `--kiosk-printing`, any page (even a blank one) freezes if it prints right after Chrome starts. In Firefox and WebKit only the steps up to `print()` were tested.

### Viewer mode (added 2026-12-26)

- `?view` in the address sets `data-mode=view` on `<html>` in the head script, and `VIEW` in the main script. CSS hides `.ed-only` elements there, and `.vw-only` ones in the editor. A new control needs one of these classes if it belongs to one mode only.
- `startViewer()` runs instead of `start()`. It makes one tab with `addTab()` and never sets `winId`, so the editor's code for rendering, Clean, Beautify, search and export works unchanged on a hidden text box.
- `store` refuses every key but `mdstudio:prefs` and `color-scheme` in this mode, there is no BroadcastChannel, and `savePrefs()` writes only the settings the person changed (`VKEYS`).
- A report arrives by `vLoad()` (`?src=`, same site only), by a message (`show`, `wait`, `fail`), or by `mdstudioViewer.show()` for native web views. All end in `vShow()`. `docs/INTEGRATION.md` holds the formats.
- For this window only, sessionStorage keeps `mdstudio:view:doc` (the sent report, used after a reload or Back), `mdstudio:view:theme` and `mdstudio:view:pal` (the person's choice, which wins over the app's).
- `rebase()` makes relative links and images absolute, from `docBase`. Links to Markdown files on the same site become viewer links (`viewerLink()`); the original address stays in `data-md`, which exports put back. `data-md` in a report's own HTML is removed.
- `VERSION` in `index.html` and in `mdstudio-viewer.js`, and the two numbers at the top of the guide, go up together when something changes for the apps.
- `file:` pages have the origin `null` or `file://`, depending on the browser and on who asks. The helper compares origins only for http(s) viewers, and always checks the window.

### Clean engine

- The Clean engine sits between `/*CLEAN-START*/` and `/*CLEAN-END*/` in `index.html`.
- `RULES` lists every rule with its id, label and whether it is on by default:
  - On by default: invisible, nbsp, trailing, tabs, blank, spacing, atx, closing, setext, bullets, renumber, fences.
  - Off by default: quotes, shift, comments.
- `segment()` separates fenced code and YAML front matter from the text so that Clean leaves them untouched.
- `clean(src, on)` returns `{out, n}`, where `n` holds the count for each rule. These counts feed the toast ("Fixed N issues", with an Undo button).

### Sample, storage and dark mode

- The sample document is in `<script type="text/markdown" id="sample">`. It includes a "messy section" for showing off Clean.
- localStorage keys: `mdstudio:win:<window id>` (JSON `{active, tabs:[{id,name,fileKey,savedHash,eol,mtime,openedAt,changedAt}]}`, one per window), `mdstudio:doc:<tab id>` (one per tab), `mdstudio:prefs`, `mdstudio:pos` and `color-scheme`. File handles are in IndexedDB `mdstudio`. Keep these names so saved work survives a move to another host.
- `mdstudio:tabs` (the single shared tab list used before 2026-12-17) is taken over once at start-up and then deleted.
- Place memory (`posFlush`, `posApply`): `mdstudio:pos` maps a document to `{e, v, s:[start,end], at}`, holding the editor scroll, the preview scroll and the selection. It keeps the 300 most recent entries. The key is the tab's fileKey. Files without a handle use `n:<name>` instead, because their fileKey includes a hash of the text. A tab with a file handle leaves an IndexedDB entry `c:<fileKey>` when it closes. `fileKeyFor` matches it, so the reopened file gets the same fileKey and so its place. The 200 newest of these entries are kept. A restored place (`tab.want`) is applied again on font loads, image loads, resizes and view changes. It stops when the person presses a pointer, scrolls the wheel, touches, or presses a key in the panes.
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
  - Ctrl+P exports a PDF (or prints)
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
- Viewer tests on 2026-12-26 with Playwright 1.66.0 (Chromium 160, Firefox 162, WebKit 27.2), with all outside addresses blocked: 96 checks per browser, all passed. They cover a short editor check, links, errors, windows, frames, another site as the sender, updates, reload and Back, sanitising, `file://`, and that nothing is written to the editor's storage. In the PDF check `print()` was replaced, so only the steps before it ran. The native web view examples in the guide were not run in real hosts.
- Picture folder tests on 2026-12-29 with Playwright for Python: Chromium headless over http and `file://`, with real files and folders handed over by simulated drops (`Input.dispatchDragEvent`), and Chrome's private file system for the restart; Firefox and WebKit only for "no bar" and the .html export. All passed. The folder picker itself and Chrome's permission prompt were replaced, so those two were not tested. The Dia case was imitated (a folder window that never answers), also in a real Chrome 159 window; the owner confirmed on the same day that dragging a folder works in Dia itself. In the PDF check `print()` was replaced too.
- Line-ending tests on 2026-12-29 (Chromium with its private file system, Firefox and WebKit with downloads): Windows, Unix, mixed and one-line files, changes on disk, a restart, and a tab left by the version before. All passed.
- On Windows, `npx` can fail from Git Bash because its install path contains a space. Run it from PowerShell as `npx.cmd`.

## Ideas not taken up yet

- Remove the leftover mobile CSS.
