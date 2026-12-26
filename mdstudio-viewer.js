/*! Markdown Studio viewer helper 1.0.0 (MIT). Shows Markdown from your app in the read-only viewer.
 *
 *   <script src="/markdown-studio/mdstudio-viewer.js"></script>
 *
 *   MarkdownStudio.openReport({text, title: 'Results', name: 'results.md'})     a new window
 *   MarkdownStudio.embedReport(element, {text, title, name})                    inside your page
 *
 * Both return a promise of {window, frame, update(report), close()}. It is rejected with an Error whose `code` says why:
 * 'blocked' (the browser refused the window), 'closed', 'timeout', 'source' (your text promise failed), 'report' or 'format'.
 * The whole interface is described in docs/INTEGRATION.md of Markdown Studio.
 */
(() => {
  const VERSION = '1.0.0', FORMAT = 1, OPTIONS = ['title', 'name', 'base', 'theme', 'palette'];
  const script = globalThis.document?.currentScript?.src;
  const views = new Set();
  let ids = 0;
  const fault = (code, message) => Object.assign(new Error(message), {code});

  function address(report) {
    const at = report.viewer || api.viewer;
    if (!at) throw fault('viewer', 'Set MarkdownStudio.viewer to the address of the viewer\'s index.html');
    const url = new URL(at, document.baseURI);
    url.searchParams.set('view', '');
    // In the address as well, so that the first paint already has the right colours.
    if (report.theme) url.searchParams.set('theme', report.theme);
    return url;
  }

  // One viewer window or frame, and the report it should be showing.
  function connect(win, url, frame, timeout) {
    // A viewer opened from disk or an app's own scheme has no web origin to check or address, and browsers write such
    // origins differently ('null', 'file://'). The window itself is checked in every case.
    const origin = /^https?:$/.test(url.protocol) ? url.origin : null;
    const view = {win, frame, report: null, message: null, waiting: new Map(), ready: false};
    const post = m => { try { win.postMessage({mdstudio: FORMAT, ...m}, origin ?? '*'); } catch {} };
    const settle = (id, error) => {
      const w = view.waiting.get(id);
      if (!w) return;
      view.waiting.delete(id); clearTimeout(w.timer); clearInterval(w.poll);
      error ? w.no(error) : w.ok();
    };
    view.end = error => { views.delete(view); for (const id of [...view.waiting.keys()]) settle(id, error); };
    view.hear = e => {
      if (origin ? e.origin !== origin : /^https?:/.test(e.origin)) return;
      const m = e.data;
      if (m?.mdstudio === undefined) return;
      if (m.type === 'ready') {                        // also after a reload of the viewer: it gets the latest report again
        view.ready = true;
        post(view.failed ? {type: 'fail', message: view.failed} : view.message ?? {type: 'wait'});
      } else if (m.type === 'shown') settle(m.id);
      else if (m.type === 'error') settle(m.id, fault(m.code, m.message));
    };
    view.show = async report => {
      const id = ++ids, send = {};
      for (const k of OPTIONS) if (report[k] != null) send[k] = String(report[k]);
      send.base = new URL(send.base ?? '', document.baseURI).href;
      const done = new Promise((ok, no) => {
        view.waiting.set(id, {ok, no,
          poll: setInterval(() => { if (win.closed) view.end(fault('closed', 'The viewer window was closed')); }, 400)});
      });
      done.catch(() => {});
      view.latest = id;
      Promise.resolve(report.text).then(text => {
        if (!view.waiting.has(id)) return;
        if (typeof text !== 'string') throw new TypeError('The report\'s text must be a string, or a promise of one');
        if (view.latest !== id) return settle(id);     // a newer report was given while this one was loading
        view.failed = null;
        view.message = {...send, type: 'show', id, text};
        if (view.ready) post(view.message);
        view.waiting.get(id).timer = setTimeout(() => settle(id, fault('timeout',
          'The viewer did not answer. Check its address, and that this page is allowed to keep a link to the windows it opens')), timeout);
      }).catch(e => {
        const why = e?.message || String(e);
        if (view.latest === id && !view.message) { view.failed = why; if (view.ready) post({type: 'fail', message: why}); }
        settle(id, Object.assign(fault('source', why), {cause: e}));
      });
      await done;
    };
    for (const v of [...views]) if (v.win === win || v.win.closed) v.end(fault('closed', 'The viewer window was used for another report'));
    views.add(view);
    return view;
  }

  function handle(view) {
    return {
      window: view.win,
      frame: view.frame,
      update: report => views.has(view) && !view.win.closed ? view.show({...view.report, ...report})
        : Promise.reject(fault('closed', 'The viewer window was closed')),
      close() { view.end(fault('closed', 'The viewer was closed')); view.frame ? view.frame.remove() : view.win.close(); },
    };
  }
  // Options are remembered, so update({text}) keeps the title, name and base.
  async function run(view, report) {
    const show = view.show;
    view.show = r => { const {text, ...rest} = r; view.report = rest; return show(r); };
    await view.show(report);
    return handle(view);
  }

  const api = {
    version: VERSION,
    /** Address of the viewer page. Set it when this file is bundled, or is not beside index.html. */
    viewer: script ? new URL('index.html', script).href : null,

    /** Call it straight from the click: browsers block windows opened later. `text` may be a promise, so fetch inside the call. */
    async openReport(report) {
      const {target = '_blank', features = 'popup,width=1100,height=900', timeout = 15000} = report, url = address(report);
      // Some browsers run other work while they open a window; without this, a text promise that has already failed
      // would be reported there as an unhandled error. show() deals with it.
      Promise.resolve(report.text).catch(() => {});
      const win = window.open(url, target, features);
      if (!win) throw fault('blocked', 'The browser blocked the report window');
      const view = connect(win, url, null, timeout);
      try { win.focus(); } catch {}
      return run(view, report);
    },

    /** Puts the viewer inside `element`, filling it. Give the element a height. */
    async embedReport(element, report) {
      const url = address(report), frame = document.createElement('iframe');
      frame.title = report.title || 'Report';
      frame.allow = 'clipboard-write';
      frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
      frame.src = url;
      element.append(frame);
      return run(connect(frame.contentWindow, url, frame, report.timeout ?? 15000), report);
    },
  };

  globalThis.addEventListener?.('message', e => { for (const v of [...views]) if (v.win === e.source) v.hear(e); });
  globalThis.MarkdownStudio = api;
})();
