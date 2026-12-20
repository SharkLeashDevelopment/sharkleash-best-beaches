/* SharkLeash "Something off?" button, version 1.5.1 (Dec 19, 2026)
   1.5.1: the native screenshot can't hang the box (150 ms redraw wait, 8 s limit).
   1.5: in the app (update 1 and later) the phone takes the screenshot itself; the floating buttons and the box are kept out of it.
   1.4.1: the keyboard waits until the note box is tapped (it used to pop up and cover the box).
   1.4: the web-page screenshot timed out (20 s) inside the iPhone app, so iPhones skip it and the box is note-only.
   If the app has a native screenshot plugin (planned for app update 1: Capacitor.Plugins.Screenshot), that is used
   instead, on any phone. Desktop and Android keep the web screenshot.
   1.3: the box opens the moment it's tapped and the screenshot fills in when ready (on the iPhone the tap looked dead).
   1.2: off-screen parts are hidden in the copy instead of removed (1.1 removed them, which shifted the page: dark picture).
   1.1: on David's iPhone the screenshot took over 10 s and was dropped. Now only what's on screen is copied (everything
   scrolled out of view is skipped), html2canvas is fetched as soon as the button appears, images get 2 s, and the
   picture waits up to 20 s with a "Taking the screenshot" note.
   David: "right beside the report button, maybe there's another button. It screen captures it and gives you a place
   to put text in." A small flag button sits just left of the orange Report button (home screen / store app only, same
   as Report). Tapping it:
     1. takes a picture of what's on the screen right now (html2canvas, loaded only when tapped),
     2. opens a sheet with that picture, a box for what looks wrong, and Send,
     3. sends the note, the picture and the beach + Drop Score on screen to the reports Apps Script (type "problem").
   The server saves the picture to a Google Drive folder, adds a row to the "problem" tab and emails David.
   Location is never read or sent: only the beach name that's picked. The angler can remove the picture before sending.
   Needs the reports Apps Script with Problems.gs (Dec 18 2026). If the picture can't be taken, the note still sends. */
(function () {
  if (window.__slProblem) return; window.__slProblem = 1;
  var REPORT_URL = 'https://script.google.com/macros/s/AKfycbzO-9-krA8DIvmFRk1N-uIw6rYV1O75beHxxIi9IRthrOnoGBBSci6MONJU9apbPecACA/exec';
  var H2C = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
  var H2C_SRI = 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H';
  var MAX_W = 720, Q = 0.6, WAIT_MS = 20000;
  function ev(n, p) { try { if (window.gtag) gtag('event', n, p || {}); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function device() { var d = null; try { d = localStorage.getItem('sl_device'); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('sl_device', d); } } catch (e) {} return d || ('x' + Math.random().toString(36).slice(2)); }

  var css = document.createElement('style');
  css.textContent =
    '#slpb-btn{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom));z-index:9998;display:flex;align-items:center;gap:5px;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:9px 12px;font:700 13px -apple-system,Segoe UI,Arial,sans-serif;color:#fff;background:rgba(6,25,35,.92);box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;transition:opacity .2s,transform .2s}' +
    '#slpb-btn.away{opacity:0;transform:translateY(12px);pointer-events:none}' +
    '#slpb-sheet{position:fixed;left:0;right:0;bottom:0;z-index:10000;max-height:88vh;overflow:auto;background:#061923;border-top:1px solid rgba(110,231,255,.35);border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.6);font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#fff}' +
    '#slpb-sheet .t{font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#6ee7ff;margin:0 0 10px}' +
    '#slpb-sheet .shot{display:flex;gap:12px;align-items:flex-start;margin:0 0 12px}' +
    '#slpb-sheet .shot img{width:84px;border-radius:8px;border:1px solid rgba(255,255,255,.25)}' +
    '#slpb-sheet .shot div{font-size:13px;color:rgba(255,255,255,.75);line-height:1.4}' +
    '#slpb-sheet .shot button{margin-top:6px;background:none;border:none;color:#6ee7ff;font:700 13px -apple-system,Segoe UI,Arial,sans-serif;padding:0;cursor:pointer}' +
    '#slpb-sheet textarea{display:block;width:100%;box-sizing:border-box;min-height:90px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);color:#fff;font:500 16px -apple-system,Segoe UI,Arial,sans-serif;padding:12px;margin:0 0 8px;resize:vertical}' +
    '#slpb-sheet .k{font-size:12px;color:rgba(255,255,255,.55);margin:0 0 12px;line-height:1.4}' +
    '#slpb-sheet .go{display:block;width:100%;padding:14px;border-radius:14px;border:none;background:linear-gradient(135deg,#ff2b2b,#ff6a00);color:#fff;font:800 16px -apple-system,Segoe UI,Arial,sans-serif;cursor:pointer;margin:0 0 6px}' +
    '#slpb-sheet .go:disabled{opacity:.5}' +
    '#slpb-sheet .x{display:block;width:100%;padding:10px;background:none;border:none;color:rgba(255,255,255,.6);font:700 15px -apple-system,Segoe UI,Arial,sans-serif;cursor:pointer}' +
    '#slpb-sheet .m{font-size:14px;font-weight:700;margin:0 0 10px;min-height:1em;color:#2ecc71}' +
    '#slpb-sheet .m.err{color:#ffb020}';
  document.head.appendChild(css);

  var btn = null, sheet = null, SHOT = '', CTX = null, WHY = '', SNAP = null;

  /* sits just left of the orange Report button and shows / hides with it */
  function place() {
    var qb = document.getElementById('slqr-btn');
    if (!btn || !qb) return;
    var open = sheet && sheet.style.display !== 'none';
    btn.style.display = qb.style.display === 'none' || open ? 'none' : '';
    btn.classList.toggle('away', qb.classList.contains('away'));
    var r = parseFloat(getComputedStyle(qb).right) || 16;
    btn.style.right = (r + qb.offsetWidth + 8) + 'px';
  }
  function make() {
    var qb = document.getElementById('slqr-btn');
    if (!qb || btn) return !!btn;
    btn = document.createElement('button'); btn.id = 'slpb-btn'; btn.type = 'button';
    btn.setAttribute('aria-label', 'Something off? Send us a screenshot');
    btn.innerHTML = '<span aria-hidden="true">🚩</span>Something off?';
    document.body.appendChild(btn);
    btn.onclick = start;
    /* fetch the screenshot tool now, so the tap only has to take the picture */
    if (!IOS_APP && !nativeShot()) setTimeout(function () { loadH2C().catch(function () {}); }, 3000);
    new MutationObserver(place).observe(qb, { attributes: true, attributeFilter: ['style', 'class'] });
    window.addEventListener('resize', place);
    place();
    return true;
  }

  /* what was on screen: the beach and its numbers, and which part of the page */
  function context() {
    var L = window.SLMC_LAST || {}, c = { beach: L.beach || '', ds: L.ds == null ? '' : L.ds, cl: L.cl || '', state: L.state || '' };
    try {
      var el = document.elementFromPoint(innerWidth / 2, innerHeight / 2), part = '';
      while (el && el !== document.body) { if (el.id && !/^w-/.test(el.id)) { part = el.id; break; } el = el.parentElement; }
      c.screen = part;
    } catch (e) { c.screen = ''; }
    c.page = location.pathname;
    c.vp = innerWidth + 'x' + innerHeight;
    var ua = navigator.userAgent;
    c.os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : 'other';
    c.app = !!window.SL_APP;
    c.at = new Date().toString().slice(0, 33);
    return c;
  }

  var H2P = null;
  function loadH2C() {
    if (H2P) return H2P;
    return H2P = new Promise(function (ok, no) {
      if (window.html2canvas) return ok(window.html2canvas);
      var s = document.createElement('script'); s.src = H2C; s.integrity = H2C_SRI; s.crossOrigin = 'anonymous';
      s.onload = function () { window.html2canvas ? ok(window.html2canvas) : no(new Error('no html2canvas')); };
      s.onerror = function () { H2P = null; no(new Error('load failed')); };
      document.head.appendChild(s);
    });
  }
  /* a picture of the screen as it is, buttons hidden. Gives up after 10 s so the note can still go. */
  var IOS_APP = !!window.SL_APP && /iPhone|iPad|iPod/.test(navigator.userAgent);
  function nativeShot() {
    try { var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Screenshot; return P && typeof P.take === 'function' ? P : null; } catch (e) { return null; }
  }
  /* the phone takes the picture itself (app update 1), shrunk to the same size and quality as the web one */
  function snapNative(P) {
    var t0 = Date.now();
    return P.take().then(function (r) {
      var src = r && (r.base64 ? (/^data:/.test(r.base64) ? r.base64 : 'data:image/png;base64,' + r.base64) : r.url || r.uri || '');
      if (!src) throw new Error('no image');
      return new Promise(function (ok, no) {
        var im = new Image(); im.onload = function () {
          var k = Math.min(1, MAX_W / im.naturalWidth), c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          WHY = 'ok native ' + Math.round((Date.now() - t0) / 100) / 10 + 's'; ok(c.toDataURL('image/jpeg', Q));
        }; im.onerror = function () { no(new Error('bad image')); }; im.src = src;
      });
    }).catch(function (e) { WHY = 'native err ' + String(e && e.message || e).slice(0, 25); return ''; });
  }
  function snap() {
    var P = nativeShot();
    if (P) return snapNative(P);
    if (IOS_APP) { WHY = 'off on iPhone'; return Promise.resolve(''); }
    var restore = function () {};
    var job = loadH2C().then(function (h2c) {
      var sc = Math.min(window.devicePixelRatio || 1, MAX_W / innerWidth, 1.5), H = innerHeight;
      /* 1.2: elements scrolled out of view are hidden in the copy (not removed, so the page layout and scroll spot
         stay the same; removing them in 1.1 shifted the page and gave a dark picture on the iPhone). Hidden parts
         aren't painted and their pictures aren't loaded, which is what made the phone slow. */
      var marked = [];
      try {
        var all = document.body.getElementsByTagName('*');
        for (var i = 0; i < all.length; i++) {
          var e = all[i], pe = e.parentElement;
          if (pe && pe.hasAttribute('data-slpb-off')) { continue; }
          if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT)$/.test(e.tagName)) continue;
          var r = e.getBoundingClientRect();
          if ((r.width || r.height) && (r.bottom < -40 || r.top > H + 40) && getComputedStyle(e).position !== 'fixed') { e.setAttribute('data-slpb-off', ''); marked.push(e); }
        }
      } catch (x) {}
      var unmark = function () { marked.forEach(function (e) { e.removeAttribute('data-slpb-off'); }); };
      return h2c(document.body, { x: scrollX, y: scrollY, width: innerWidth, height: H, windowWidth: innerWidth, windowHeight: H,
        scale: sc, useCORS: true, logging: false, backgroundColor: '#04121a', imageTimeout: 2000,
        ignoreElements: function (e) { return e.id === 'slpb-btn' || e.id === 'slqr-btn' || e.id === 'slpb-sheet' || e.id === 'slqr-sheet'; },
        onclone: function (doc) {
          Array.prototype.forEach.call(doc.querySelectorAll('[data-slpb-off]'), function (e) {
            e.style.setProperty('visibility', 'hidden', 'important'); e.style.setProperty('background-image', 'none', 'important');
            Array.prototype.forEach.call(e.querySelectorAll('img,video,iframe,canvas'), function (m) { if (m.tagName === 'IMG') m.removeAttribute('src'); m.removeAttribute('srcset'); });
            if (e.tagName === 'IMG') { e.removeAttribute('src'); e.removeAttribute('srcset'); }
          });
        } }).then(function (cv) { unmark(); return cv; }, function (err) { unmark(); throw err; });
    }).then(function (cv) { return cv.toDataURL('image/jpeg', Q); });
    var t0 = Date.now();
    var timer = new Promise(function (ok) { setTimeout(function () { WHY = 'timeout'; ok(''); }, WAIT_MS); });
    WHY = '';
    return Promise.race([job, timer]).then(function (u) { restore(); var good = /^data:image\/jpeg;base64,/.test(u || '');
        if (!good && !WHY) WHY = 'empty'; if (good) WHY = 'ok ' + Math.round((Date.now() - t0) / 100) / 10 + 's'; return good ? u : ''; },
      function (e) { restore(); WHY = 'err ' + String(e && e.message || e).slice(0, 30); return ''; });
  }

  function openSheet() {
    if (!sheet) {
      sheet = document.createElement('div'); sheet.id = 'slpb-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Something off?');
      document.body.appendChild(sheet);
    }
    var b = CTX.beach ? String(CTX.beach).replace(/,\s*[A-Z]{2}$/, '') : '';
    sheet.innerHTML = '<div class="t">🚩 Something off?</div>' +
      '<div id="slpb-shot"></div>' +
      '<textarea maxlength="1000" placeholder="What looks wrong? (for example: wind says 8 mph but it\u2019s blowing hard)"></textarea>' +
      '<div class="k">Also sent: ' + (b ? 'the beach (' + esc(b) + '), its Drop Score, ' : '') + 'the time and your phone type. Never your location.</div>' +
      '<div class="m" aria-live="polite"></div>' +
      '<button type="button" class="go" data-a="send">Send</button><button type="button" class="x" data-a="x">Cancel</button>';
    sheet.style.display = '';
    place();
    shotArea();
    var ta = sheet.querySelector('textarea');
    /* 1.4.1 (David): no auto-focus, so the phone keyboard only comes up when the note box is tapped */
    sheet.onclick = function (e) {
      var t = e.target.closest('[data-a]'); if (!t) return;
      var a = t.getAttribute('data-a');
      if (a === 'x') { closeSheet(); ev('problem_cancel'); }
      else if (a === 'rm') { SHOT = ''; WHY = 'removed'; SNAP = null; shotArea(); }
      else if (a === 'send') send(ta.value.trim(), t);
    };
  }
  function closeSheet() { if (sheet) sheet.style.display = 'none'; SHOT = ''; SNAP = null; place(); }

  /* the picture area of the sheet: taking it, the preview, removed, or couldn't */
  function shotArea() {
    var el = sheet && sheet.querySelector('#slpb-shot'); if (!el) return;
    el.innerHTML = SNAP ? '<div class="shot"><div>\ud83d\udcf8 Taking a screenshot of your screen\u2026</div></div>'
      : SHOT ? '<div class="shot"><img alt="Screenshot of your screen" src="' + SHOT + '"><div>We\u2019ll send this screenshot so we can see what you saw.<br><button type="button" data-a="rm">Don\u2019t send the picture</button></div></div>'
      : WHY === 'removed' ? '<div class="k">Picture removed. Only your note goes.</div>'
      : WHY === 'off on iPhone' ? '<div class="k">Tell us what looks wrong and we\u2019ll see the beach and score you\u2019re on.</div>'
      : '<div class="k">Couldn\u2019t grab a picture of the screen, but your note will still reach us.</div>';
  }

  /* 1.3: the box opens right away (it is left out of the picture) and the screenshot fills in when it's ready */
  function start() {
    CTX = context(); SHOT = ''; WHY = '';
    ev('problem_open', { beach: CTX.beach || 'none' });
    /* 1.5 (app update 1): the phone's own screenshot. Hide the two floating buttons, let the screen redraw,
       take the picture, then put the buttons back and open the box (so neither is in the picture). */
    var NP = nativeShot();
    if (NP) {
      var hid = [btn, document.getElementById('slqr-btn')].filter(Boolean);
      hid.forEach(function (e) { e.style.visibility = 'hidden'; });
      var np = SNAP = new Promise(function (ok) {
        /* 1.5.1: wait for the redraw, but never longer than 150 ms (frames can pause), and give up on the picture after 8 s */
        var go = false, run = function () { if (go) return; go = true;
          Promise.race([snapNative(NP), new Promise(function (r) { setTimeout(function () { WHY = 'native timeout'; r(''); }, 8000); })]).then(ok); };
        requestAnimationFrame(function () { requestAnimationFrame(run); }); setTimeout(run, 150);
      });
      var opened = false, show = function () { if (opened) return; opened = true; hid.forEach(function (e) { e.style.visibility = ''; }); openSheet(); };
      setTimeout(show, 1500);
      np.then(function (u) { show(); if (SNAP !== np) return; SNAP = null; SHOT = u; shotArea(); });
      return;
    }
    var p = SNAP = snap();
    openSheet();
    p.then(function (u) { if (SNAP !== p) return; SNAP = null; SHOT = u; shotArea(); });
  }

  function send(note, go) {
    var m = sheet.querySelector('.m');
    if (SNAP) { m.className = 'm'; m.textContent = 'Finishing the screenshot\u2026'; go.disabled = true; SNAP.then(function () { go.disabled = false; setTimeout(function () { send(note, go); }, 0); }); return; }
    if (!note && !SHOT) { m.className = 'm err'; m.textContent = 'Type a quick note about what looks wrong.'; return; }
    go.disabled = true; m.className = 'm'; m.textContent = 'Sending…';
    CTX.screen = (CTX.screen || '') + ' · pic ' + (SHOT ? WHY : (WHY === 'removed' ? 'removed' : WHY || 'none'));
    var body = { type: 'problem', device: device(), app: !!window.SL_APP, note: note.slice(0, 1000), ctx: CTX, shot: SHOT };
    ev('problem_send', { beach: CTX.beach || 'none', picture: SHOT ? 1 : 0 });
    fetch(REPORT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.queued) { m.textContent = 'No signal. It\u2019s saved on your phone and will send on its own.'; }
        else if (j.ok) { m.textContent = 'Got it. Thanks! We\u2019ll take a look.'; }
        else if (j.error === 'already reported') { m.className = 'm err'; m.textContent = 'You\u2019ve sent a few already this hour. Try again a little later.'; go.disabled = false; return; }
        else { m.className = 'm err'; m.textContent = 'Couldn\u2019t send that. Try again in a minute.'; go.disabled = false; return; }
        setTimeout(closeSheet, 1800);
      })
      .catch(function () { m.className = 'm err'; m.textContent = 'Couldn\u2019t send that. Try again in a minute.'; go.disabled = false; });
  }

  /* the Report button is made by hold.js (app only) and shown once a beach is picked; wait for it */
  if (!make()) {
    var tries = 0, iv = setInterval(function () { if (make() || ++tries > 120) clearInterval(iv); }, 1000);
  }
})();
