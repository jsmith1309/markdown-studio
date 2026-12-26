# Show Markdown from your app in the Markdown Studio viewer

This guide is for the developer, or the coding agent, of another app. It is all you need: you don't have to read Markdown Studio's source.

The viewer is Markdown Studio in a read-only mode (`index.html?view`). Your app hands it Markdown, and it shows a finished page with search, an outline, Clean, Beautify, copy, downloads, PDF export and light and dark themes. Use it for anything people read: reports, results, manuals, notes. It is not an editor, and nothing done in it comes back to your app.

- Viewer version: **1.0.0**
- Message format: **1**

## Contents

1. [Put a copy in your app](#1-put-a-copy-in-your-app)
2. [Choose a way to hand over the report](#2-choose-a-way-to-hand-over-the-report)
3. [A link](#3-a-link)
4. [A window or an embedded frame, with the helper](#4-a-window-or-an-embedded-frame-with-the-helper)
5. [A desktop app's own web view](#5-a-desktop-apps-own-web-view)
6. [The message format](#6-the-message-format)
7. [What the person sees](#7-what-the-person-sees)
8. [Security](#8-security)
9. [Updating your copy](#9-updating-your-copy)
10. [Check your integration](#10-check-your-integration)
11. [When it doesn't work](#11-when-it-doesnt-work)

## 1. Put a copy in your app

Copy these from the Markdown Studio project into one folder that your app serves, and keep their layout:

```text
markdown-studio/
  index.html
  mdstudio-viewer.js
  vendor/              the whole folder, with its fonts and LICENSES.txt
```

- Serve them as plain static files. The examples below use `/markdown-studio/`; any path works.
- The files need nothing from the internet, so the viewer works offline. Images inside a report still load from wherever they point.
- Don't edit the copy. Change Markdown Studio itself, then copy it again (section 9).
- If your server answers unknown addresses with your app's own page (usual for single-page apps), register the folder before that rule.

For example, with FastAPI:

```python
from fastapi.staticfiles import StaticFiles
app.mount("/markdown-studio", StaticFiles(directory="web/markdown-studio"), name="markdown-studio")
```

If your app sends a Content-Security-Policy for these files, it must allow inline scripts and styles, because `index.html` holds its own: `script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'`.

You can also use a viewer on another site by giving its address. Links (section 3) then don't work for your reports, but the helper (section 4) does.

## 2. Choose a way to hand over the report

| Your case | Use | Section |
| --- | --- | --- |
| The Markdown has an address on the same site as the viewer | A link | 3 |
| Your page has the text, or fetches or builds it | The helper, `openReport` | 4 |
| The report belongs inside your page | The helper, `embedReport` | 4 |
| A desktop app that controls its own web view | A link, or `mdstudioViewer.show()` | 5 |
| You can't load the helper | Your own messages | 6 |

Prefer the link when you can: it needs no script, survives reloads and can be bookmarked.

## 3. A link

```html
<a href="/markdown-studio/index.html?view&src=/api/reports/42.md" target="_blank">Open report</a>
```

The viewer fetches `src` itself, with the person's cookies.

| Parameter | Meaning |
| --- | --- |
| `view` | Required. Turns on the viewer. |
| `src` | The address of the Markdown. It must be on the same site as the viewer (same scheme, host and port). Start it with `/`: a relative address counts from the viewer's page, not from yours. |
| `title` | Shown in the top bar and as the window title. Default: the report's first `#` heading, then the file name. |
| `name` | File name for downloads. Default: the last part of `src`. |
| `base` | Where relative links and images in the report start. Default: the address of the report. |
| `theme` | `light` or `dark`. |
| `palette` | `bright`, `ocean`, `sunset` or `mono`. |
| `#heading-id` | At the end of the address: scrolls to that heading, for example `#main-figures`. |

Encode every value: `'?view&src=' + encodeURIComponent('/api/reports/42.md') + '&title=' + encodeURIComponent('April results')`.

The address must answer with the Markdown as UTF-8 text, for example as `text/markdown; charset=utf-8`. An answer of type `text/html` is refused, because it is nearly always a sign-in page or an app's own page. In FastAPI:

```python
from fastapi import HTTPException
from fastapi.responses import PlainTextResponse

@app.get("/api/reports/{report_id}.md")
def report_markdown(report_id: int):
    text = load_report(report_id)            # your own function
    if text is None:
        raise HTTPException(404)
    return PlainTextResponse(text, media_type="text/markdown")
```

If you serve files by name, look the name up in a list of known reports, or check that the resolved path is still inside the reports folder. Never join a name from the address to a folder unchecked.

To open the report in a window of its own rather than a tab, call this from a click:

```js
window.open('/markdown-studio/index.html?view&src=' + encodeURIComponent(address), '_blank', 'popup,width=1100,height=900');
```

## 4. A window or an embedded frame, with the helper

`mdstudio-viewer.js` has no dependencies. It opens the viewer, waits until it is ready, sends the text, and tells you whether it was shown.

```html
<script src="/markdown-studio/mdstudio-viewer.js"></script>
```

In a bundled app, import it once for its side effect and say where the viewer is:

```js
import './mdstudio-viewer.js';               // a copy in your source tree
window.MarkdownStudio.viewer = '/markdown-studio/index.html';
```

### Open a window

```js
button.onclick = async () => {
  try {
    const report = await MarkdownStudio.openReport({
      text: '# April results\n\n...',
      title: 'April results',
      name: 'april-results.md',
    });
  } catch (e) {
    if (e.code === 'blocked') showMessage('Allow pop-ups for this site, then try again.');
    else showMessage('The report did not open: ' + e.message);
  }
};
```

**Call `openReport` straight from the click.** Browsers block a window that opens later, for example after an `await`. If the text has to be fetched first, pass the promise; the window opens at once and says it is loading:

```js
button.onclick = () => {
  const text = fetch('/api/reports/42').then(r => {
    if (!r.ok) throw new Error('error ' + r.status);
    return r.text();
  });
  MarkdownStudio.openReport({text, title: 'April results'}).catch(showError);
};
```

### Put it inside your page

```js
const report = await MarkdownStudio.embedReport(document.querySelector('#report'), {text, title: 'April results'});
```

The viewer fills the element, so give the element a height.

### Options

| Option | Meaning |
| --- | --- |
| `text` | Required. The Markdown: a string, or a promise of one. |
| `title`, `name`, `theme`, `palette` | As in section 3. |
| `base` | As in section 3. Default: the address of your page. Set it when the report has relative links or images. |
| `viewer` | The viewer's address for this call, instead of `MarkdownStudio.viewer`. |
| `timeout` | How long to wait for the viewer once the text is ready, in milliseconds. Default 15000. |
| `target` | `openReport` only. A window name, such as `'report'`, to reuse one window. Default `'_blank'`: a new window each time. |
| `features` | `openReport` only. The features of `window.open`. Default `'popup,width=1100,height=900'`; use `''` for a normal tab. Don't add `noopener` or `noreferrer`: the viewer could not receive the text. |

### What you get back

Both calls return a promise. It resolves when the report is on screen, with:

| Member | Meaning |
| --- | --- |
| `update({text, ...})` | Shows a newer version. Options you leave out keep their value. Returns a promise. |
| `close()` | Closes the window or removes the frame. |
| `window` | The viewer's window. |
| `frame` | The `<iframe>`, for `embedReport`. |

`update` with the same `name` (or the same `title`, if there is no name) is a newer version of the same report: the scroll position stays, and a short message says the report was updated. With another name it is another report, shown from the top.

If it fails, the promise is rejected with an `Error` that has a `code`:

| Code | Meaning |
| --- | --- |
| `blocked` | The browser refused to open the window. |
| `closed` | The window was closed, or was reused for another report. |
| `timeout` | The viewer did not answer. See section 11. |
| `source` | Your `text` promise failed, or did not give a string. The viewer shows the error's message too, so keep it readable. |
| `report`, `format` | The viewer refused the message. |
| `busy` | The person followed a link in the report to another Markdown file, and that is on screen now. |
| `viewer` | The viewer's address is not set. |

### TypeScript

```ts
interface MarkdownReport {
  text: string | Promise<string>;
  title?: string; name?: string; base?: string | URL;
  theme?: 'light' | 'dark'; palette?: 'bright' | 'ocean' | 'sunset' | 'mono';
  viewer?: string; timeout?: number; target?: string; features?: string;
}
interface MarkdownReportView {
  window: Window; frame: HTMLIFrameElement | null;
  update(report: Partial<MarkdownReport> & Pick<MarkdownReport, 'text'>): Promise<void>;
  close(): void;
}
interface Window {
  MarkdownStudio: {
    readonly version: string; viewer: string | null;
    openReport(report: MarkdownReport): Promise<MarkdownReportView>;
    embedReport(element: Element, report: MarkdownReport): Promise<MarkdownReportView>;
  };
}
```

## 5. A desktop app's own web view

If your app's windows are web pages (Electron, Tauri and the like), sections 3 and 4 may work as they are. That depends on whether your framework lets a page open windows and keep a link to them; if not, use `embedReport`, or this section.

If your app is native and only hosts a web view:

1. Load `index.html?view` in the web view, from a local http address or from whatever your framework offers for local files. Loading it straight from disk (`file:`) works too, but then links with `src` don't.
2. When the page has finished loading, run this script in it:

   ```js
   mdstudioViewer.show({text: "...", title: "April results", name: "april-results.md", base: "http://127.0.0.1:8000/reports/"})
   ```

It takes the same `text` (a string only), `title`, `name`, `base`, `theme` and `palette`. It returns `{ok: true}`, or `{ok: false, error: "..."}`. Call it again to update the report or to show another. After the page is reloaded, call it again.

**Build the argument with your language's JSON encoder.** Never paste the text between quotes yourself: a quote or line break in the report would break the script, or run as code.

```python
# pywebview
window.evaluate_js(f"mdstudioViewer.show({json.dumps(report)})")
```

```csharp
// WebView2
await webView.CoreWebView2.ExecuteScriptAsync($"mdstudioViewer.show({JsonSerializer.Serialize(report)})");
```

```cpp
// Qt WebEngine; report is a QJsonObject
view->page()->runJavaScript("mdstudioViewer.show(" + QJsonDocument(report).toJson(QJsonDocument::Compact) + ")");
```

These three show the idea and were not run as part of Markdown Studio's tests. In a web view, also check what only the host can allow: opening links to other sites (they ask for a new window), downloads, copying and printing.

## 6. The message format

The helper does all of this for you. Use it directly only when you can't load the helper.

Every message is an object sent with `postMessage`, with `mdstudio: 1`, the format number, and a `type`.

From the viewer to your window:

| Type | Fields | Meaning |
| --- | --- | --- |
| `ready` | `version` | The viewer can receive a report. Repeated every half second, for up to 10 seconds, until you answer. Sent again after a reload: answer every `ready` with the latest report. |
| `shown` | `id` | The report with this `id` is on screen. |
| `error` | `id`, `code`, `message` | The report was not shown. Codes: `format`, `report`, `busy`. |

From your window to the viewer:

| Type | Fields | Meaning |
| --- | --- | --- |
| `show` | `text`, and optionally `id`, `title`, `name`, `base`, `theme`, `palette` | Show this report, or this newer version. `id` is a string or number that comes back in the answer. |
| `wait` | | The report is on its way: the viewer says it is loading and stops its own countdown. |
| `fail` | `message` | The report can't be had. The viewer shows the message. |

```js
const viewer = new URL('/markdown-studio/index.html?view', location.href);
const win = window.open(viewer, '_blank', 'popup,width=1100,height=900');
addEventListener('message', e => {
  if (e.source !== win || e.origin !== viewer.origin || e.data?.mdstudio !== 1) return;
  if (e.data.type === 'ready') win.postMessage({mdstudio: 1, type: 'show', id: 1, text, title, base: document.baseURI}, viewer.origin);
});
```

Always name the viewer's origin when you send, as here, not `'*'`. Otherwise the report could go to whatever page is in that window by then.

Without `base`, relative addresses in a sent report start at the root of the sender's site.

**What you can rely on:** later versions of the viewer keep accepting format 1. New optional fields and types may be added, so ignore those you don't know. Existing ones keep their meaning.

## 7. What the person sees

- One report per window, with its title in the top bar and as the window title. If the report came from another site, that site's address is shown beside the title.
- Clean and Beautify change only the text on screen, and so what is copied, downloaded or exported afterwards. Each can be undone. Your app's original is never touched.
- Task boxes are locked.
- A link to a `.md`, `.markdown`, `.mdown` or `.mkd` file on the viewer's own site opens in the viewer, in the same window; Back returns to your report. Other links open in a new tab.
- A sent report survives a reload and is forgotten when the window closes. A very large one (several megabytes) may not fit in the browser's storage; after a reload the viewer then asks your page for it again.
- The person's own choice of theme or palette in a window wins over yours. What you set is never saved as their preference.

### What the viewer renders

GitHub-style Markdown: tables, task lists, strikethrough, fenced code with highlighting. HTML in the Markdown is allowed but filtered: scripts, frames, forms, buttons, `<style>` and `style`, `color` and `bgcolor` attributes are removed. So colour and layout can't come from the report. Images may use `http(s):` or `data:` addresses, not `blob:`. Mermaid diagrams and maths are not supported.

## 8. Security

- The viewer accepts messages only from the window that opened it or the page it is embedded in.
- Report text is sanitised before it is shown, so it can't run scripts. Images in a report can still load from other sites, which tells those sites that it was opened.
- Sent text goes from window to window. It is not in any address and not sent to a server.
- `src` can read only the viewer's own site. The person's cookies go with the request, so your server's access rules apply as usual.
- The viewer keeps its settings in `localStorage` under `mdstudio:prefs` and `color-scheme`. When you serve it from your own site, your app shares that storage: don't use those keys, or anything else that starts with `mdstudio:`.
- Your copy of `index.html` without `?view` is the full editor. If people shouldn't reach that, don't link to it; it can't touch your app's data, only files the person opens.

## 9. Updating your copy

The version is in Settings at the bottom, in `MarkdownStudio.version` and `mdstudioViewer.version`, and in `index.html` as `VERSION='...'`.

1. Replace `index.html`, `mdstudio-viewer.js` and `vendor/` together. If you import the helper into a bundle, replace that copy too.
2. Delete files in `vendor/` that the new version no longer has.
3. Run the checks in section 10.

Record the version you copied in your project, so that an old copy is easy to spot.

## 10. Check your integration

`examples/viewer-demo.html` in the Markdown Studio project shows every way working. Serve that project with `python -m http.server` to try it.

In your app:

- [ ] A report opens from a real click, in every browser you support, with its title in the top bar.
- [ ] Tables, images and links in a real report work. A link to another `.md` report opens in the viewer, and Back returns.
- [ ] Reloading the viewer window shows the report again.
- [ ] If you send updates: the text changes and the scroll position stays.
- [ ] Clean, Beautify, Download and Export PDF work.
- [ ] A missing report gives a clear message in the viewer.
- [ ] With pop-ups blocked, your app says so.
- [ ] With the internet disconnected, everything except remote images still works.

## 11. When it doesn't work

| What you see | Likely cause |
| --- | --- |
| "No report to show" | The window has no link to the page that opened it. Remove `noopener` and `noreferrer` from the link or features. For a plain link, use `src`. |
| "No report arrived", or `timeout` | The two windows can't reach each other. Your page may send the header `Cross-Origin-Opener-Policy: same-origin` while the viewer is on another site or lacks the header: use `same-origin-allow-popups`, or serve the viewer from your own site. Or the viewer's address redirects, for example to `www`: give the final address. |
| `timeout`, and the window shows your own app | The viewer's folder isn't served, and your app answered instead. |
| "This is a web page, not a report" | `src` gave HTML: a wrong address, a sign-in page, or a single-page app answering for everything. |
| "This address can't be opened here" | `src` is on another site. Use the helper instead. |
| An embedded viewer stays empty | A header forbids framing (`X-Frame-Options`, or `frame-ancestors` in a Content-Security-Policy). |
| "The preview libraries did not load" | `vendor/` is missing or not beside `index.html`. |
| Images are missing | `base` is wrong. In a sent report it should be the address the Markdown came from. |
| `blocked` | The call wasn't made directly in a click. Pass a promise as `text` instead of waiting for it first. |
