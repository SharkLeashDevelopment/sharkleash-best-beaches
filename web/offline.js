/* SharkLeash offline helper (page script), Dec 17, 2026.
 * Beaches are often dead zones. This makes the conditions page cope with weak or no signal:
 *
 * 1. Reports never get lost. If a report (trip, clarity, bait, grass, rule, stamp, rating) can't reach
 *    the server, it is saved on the phone ("outbox") and sent automatically when signal comes back
 *    (on reconnect, when the page opens, and every 45 s while it's open). The angler sees
 *    "No signal. Your report is saved and will send on its own."
 *    Old live reports are dropped instead of sent late, so a stale water-clarity tap can't skew tonight:
 *    clarity / bait / grass after 2 h, trip reports after 30 h, everything else after 7 days.
 * 2. Last good data. Every time shark-data.json, best-beaches.json and the other SharkLeash data files
 *    load, a copy is kept on the phone. If one fails to load later, the saved copy is used and a banner
 *    says "No signal. Showing scores from 7:43 PM."
 * 3. In the iPhone / Android app: a short summary (saved beaches + tonight's top 5) is also stored in
 *    the app's own storage, so the app's offline screen can show it even when the page can't load at all.
 *
 * 1.1 (Dec 27, 2026, David: "be sure that trip reports also just save to the phone if they don't have a good signal"): with ONE weak bar a report used to hang
 *    and was lost if the app was closed. Now every angler report is saved on the phone BEFORE it is sent and removed once the server answers. After 8 s without an
 *    answer the angler is told it's saved. A busy server (5xx) keeps it too. A trip report that says which night it's for is kept 7 days instead of 30 h.
 *
 * 1.1.1 (Dec 27, 2026): only the files the page needs to open are kept. The past-seasons files (one per beach, up to 73 KB each) and alert-suggest.json filled the
 *    phone's 5 MB allowance after about 50 beaches, which could push out the scores and waiting reports. Old copies are cleaned up.
 *
 * Location is never read here. Nothing new is sent anywhere.
 */
(function () {
  if (window.__slOffline) return; window.__slOffline = 1;
  var REPORT_HOST = 'script.google.com/macros/s/AKfycbzO';           // the reports web app
  var DATA_RE = /^https:\/\/(sharkleashdevelopment\.github\.io|raw\.githubusercontent\.com\/SharkLeashDevelopment)\/[^?#]+\.json/;
  var OUTBOX = 'sl_outbox', MAX_OUT = 30;
  var MAX_AGE = { clarity: 2, bait: 2, grass: 2, session: 30, stamp: 24 }; // hours; others 168
  var of = window.fetch.bind(window);

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function ev(n, p) { try { if (window.gtag) gtag('event', n, p || {}); } catch (e) {} }
  function box() { try { var a = JSON.parse(ls(OUTBOX) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveBox(a) { ls(OUTBOX, a.length ? JSON.stringify(a.slice(-MAX_OUT)) : null); }
  function isNetErr(e) { return e && (e.name === 'TypeError' || /network|failed to fetch|load failed|offline/i.test(String(e.message || e))); }
  function hhmm(t) { try { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }

  /* ---------- small notice bar ---------- */
  var bar = null;
  function notice(text, kind) {
    if (!document.body) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'sloffline';
      bar.style.cssText = 'position:fixed;left:8px;right:8px;bottom:12px;z-index:99999;padding:10px 14px;border-radius:10px;font:14px/1.35 -apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25);transition:opacity .3s';
      document.body.appendChild(bar);
    }
    bar.style.background = kind === 'ok' ? '#065f46' : '#1f2937'; bar.style.color = '#fff'; bar.style.opacity = '1';
    bar.textContent = text;
    clearTimeout(bar._t); bar._t = setTimeout(function () { if (bar) bar.style.opacity = '0'; }, kind === 'stay' ? 15000 : 6000);
  }

  /* ---------- 1. outbox ---------- */
  var SAVE_FIRST = /^(session|clarity|bait|grass|rule|stamp)$/, WAIT = 8000, live = {}; // live = reports being sent right now, by body
  function info(body) { try { return JSON.parse(body) || {}; } catch (e) { return {}; } }
  function drop(body) { saveBox(box().filter(function (x) { return x.b !== body; })); }
  function has(body) { return box().some(function (x) { return x.b === body; }); }
  function put(url, opts) { // true when it really is on the phone
    var body = String(opts.body || ''), j = info(body);
    if (has(body)) return true;
    var a = box();
    a.push({ u: url, b: body, h: (opts.headers && opts.headers['Content-Type']) || 'text/plain;charset=utf-8', t: Date.now(), type: j.type || '', n: j.night_of ? 1 : 0 });
    saveBox(a); return has(body);
  }
  function told(type) {
    ev('report_queued', { type: type, waiting: box().length });
    notice('Weak or no signal. Your report is saved on this phone and will send on its own when you have signal.', 'stay');
  }
  function queuedReply() { return new Response(JSON.stringify({ ok: true, queued: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
  function sendReport(url, o) {
    var body = o.body, type = info(body).type || '', saved = put(url, o);
    live[body] = 1;
    return new Promise(function (ok, no) {
      var answered = false, tm = setTimeout(function () { if (!answered && saved) { answered = true; told(type); ok(queuedReply()); } }, WAIT);
      of(url, o).then(function (r) {
        delete live[body]; clearTimeout(tm);
        if (r.status >= 500 || r.status === 429) { if (!answered) { answered = true; if (saved) { told(type); ok(queuedReply()); } else ok(r); } return; }
        drop(body); // the server has answered (logged it, or said why not)
        if (!answered) { answered = true; ok(r); } else notice('Your saved report was sent.', 'ok');
      }, function (e) {
        delete live[body]; clearTimeout(tm); if (answered) return; answered = true;
        if (saved && isNetErr(e)) { told(type); ok(queuedReply()); } else { drop(body); no(e); }
      });
    });
  }
  var flushing = false;
  function flush() {
    if (flushing || !box().length) return;
    flushing = true;
    var now = Date.now(), sent = 0, dropped = 0, a = [];
    box().forEach(function (x) {
      if (live[x.b]) return; // still on its way
      var h = x.type === 'session' && x.n ? 168 : MAX_AGE[x.type] || 168;
      if (now - x.t > h * 3600e3) { dropped++; drop(x.b); } else a.push(x);
    });
    function done() {
      flushing = false;
      if (sent) notice(sent === 1 ? 'Back online. Your saved report was sent.' : 'Back online. ' + sent + ' saved reports were sent.', 'ok');
      if (sent || dropped) ev('report_flushed', { sent: sent, dropped: dropped, left: box().length });
    }
    var i = 0;
    (function next() {
      if (i >= a.length) return done();
      var x = a[i++], ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 25000);
      live[x.b] = 1;
      of(x.u, { method: 'POST', headers: { 'Content-Type': x.h }, body: x.b, signal: ac ? ac.signal : undefined })
        .then(function (r) { clearTimeout(tm); delete live[x.b]; if (!r.ok) throw new Error('http ' + r.status); sent++; drop(x.b); next(); })
        .catch(function (e) { clearTimeout(tm); delete live[x.b]; if (isNetErr(e) || e.name === 'AbortError') return done(); /* still no signal: try again later */ next(); });
    })();
  }

  /* ---------- 2. last good data ---------- */
  function cacheKey(u) { return 'sl_c:' + u.split('?')[0]; }
  var NOKEEP = /\/data\/past\/|alert-suggest\.json/;
  (function () { try { Object.keys(localStorage).forEach(function (x) { if (x.indexOf('sl_c:') === 0 && NOKEEP.test(x)) localStorage.removeItem(x); }); } catch (e) {} })();
  function remember(u, text) {
    if (NOKEEP.test(u)) return;
    var k = cacheKey(u), v = JSON.stringify({ t: Date.now(), d: text });
    try { localStorage.setItem(k, v); }
    catch (e) { // storage full: drop older SharkLeash copies and try once more
      try { Object.keys(localStorage).forEach(function (x) { if (x.indexOf('sl_c:') === 0 && x !== k) localStorage.removeItem(x); }); localStorage.setItem(k, v); } catch (e2) {}
    }
  }
  function cached(u) { try { var c = JSON.parse(ls(cacheKey(u)) || 'null'); return c && c.d ? c : null; } catch (e) { return null; } }
  var shownStale = false;
  function staleBanner(t) {
    if (shownStale) return; shownStale = true;
    ev('offline_cached_data', { age_min: Math.round((Date.now() - t) / 60000) });
    var say = function () { notice('No signal. Showing the scores saved on this phone from ' + hhmm(t) + '. They update when you have signal.', 'stay'); };
    if (document.body) say(); else document.addEventListener('DOMContentLoaded', say);
  }

  /* ---------- 3. app summary for the offline screen ---------- */
  function appSummary(bbText) {
    var C = window.Capacitor, Pref = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Preferences;
    if (!Pref) return;
    try {
      var bb = JSON.parse(bbText), favs = []; try { favs = JSON.parse(ls('sl_favs') || '[]'); } catch (e) {}
      var by = {}; bb.beaches.forEach(function (b) { by[b.name] = b; });
      var pick = function (b) { return b && { n: b.name, s: b.score, w: b.w && b.w.avg, wd: b.w && b.w.dir, wv: b.wv, wt: b.wt != null ? Math.round(b.wt) : null, f: b.flag ? 1 : 0 }; };
      var top = bb.beaches.filter(function (b) { return !b.flag; }).sort(function (a, b) { return (b.raw || b.score) - (a.raw || a.score); }).slice(0, 5).map(pick);
      var mine = (Array.isArray(favs) ? favs : []).map(function (n) { return pick(by[n]); }).filter(Boolean).slice(0, 5);
      var cur = ls('slmc_beach'); if (cur && by[cur] && !mine.some(function (m) { return m.n === cur; })) mine.unshift(pick(by[cur]));
      Pref.set({ key: 'sl_last', value: JSON.stringify({ at: bb.updated, saved: Date.now(), window: bb.windowStart, mine: mine, top: top }) });
    } catch (e) {}
  }

  /* ---------- the fetch wrapper ---------- */
  window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : (u && u.url) || '';
    var post = o && String(o.method || '').toUpperCase() === 'POST';
    if (post && url.indexOf(REPORT_HOST) >= 0 && typeof o.body === 'string') {
      if (SAVE_FIRST.test(info(o.body).type)) return sendReport(url, o);
      return of(u, o).catch(function (e) {
        if (!isNetErr(e) || !put(url, o)) throw e;
        told(info(o.body).type || ''); return queuedReply();
      });
    }
    if (!post && DATA_RE.test(url)) {
      return of(u, o).then(function (r) {
        if (r.ok) r.clone().text().then(function (t) { remember(url, t); if (/best-beaches\.json/.test(url)) appSummary(t); }).catch(function () {});
        else { var c0 = cached(url); if (c0) { staleBanner(c0.t); return new Response(c0.d, { status: 200, headers: { 'Content-Type': 'application/json', 'X-SL-Cached': String(c0.t) } }); } }
        return r;
      }, function (e) {
        var c = cached(url);
        if (!c) throw e;
        staleBanner(c.t);
        return new Response(c.d, { status: 200, headers: { 'Content-Type': 'application/json', 'X-SL-Cached': String(c.t) } });
      });
    }
    return of.apply(window, arguments);
  };

  window.addEventListener('online', function () { setTimeout(flush, 1500); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(flush, 1000); });
  setInterval(function () { if (navigator.onLine !== false) flush(); }, 45000);
  setTimeout(flush, 3000);
  window.slOutbox = { list: box, flush: flush };
})();
