/* SharkLeash: "Already have email alerts? Link this phone" (store app only). Added Dec 17, 2026.
 * The app keeps its own storage, so someone who signed up for email Alerts on the website
 * still sees the sales pitch in the app. Under that pitch (#slaln) this adds a small link:
 * type your email, get a 6-digit code by email, type it in. The Alerts script answers with the
 * same private link code the /alerts page saves (sl_alerts_t), so the pitch turns into
 * "Your SharkLeash alerts" here and everywhere else that checks it.
 */
(function () {
  var C = window.Capacitor;
  if (!(C && C.isNativePlatform && C.isNativePlatform())) return;
  var API = 'https://script.google.com/macros/s/AKfycbxM5jbxtDDg0LyFtJP69RdxaIDxw13cuBoLInWyOfxtxXYcaSuHtPVTprwMWKZ3Um0/exec';
  var MANAGE = '/alerts';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function ev(n, p) { try { if (window.gtag) gtag('event', n, p || {}); } catch (e) {} }
  function post(b) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json(); });
  }
  var email = '';
  function linked(t) {
    ls('sl_alerts_t', t); ev('alerts_app_linked');
    var a = document.getElementById('slaln');
    if (a) { a.className = 'mine'; a.href = MANAGE + '?src=nudge'; a.innerHTML = '🔔 Your SharkLeash alerts <span class="ar">›</span>'; }
    var w = document.getElementById('sllink'); if (w) w.remove();
    try { window.dispatchEvent(new Event('sl:alerts-linked')); } catch (e) {} // phone alerts switch to the email settings
  }
  function add() {
    if (ls('sl_alerts_t')) return;
    var a = document.getElementById('slaln');
    if (!a || a.classList.contains('mine') || document.getElementById('sllink')) return;
    var w = document.createElement('div');
    w.id = 'sllink';
    w.style.cssText = 'margin:-6px 0 12px;font-size:13px;color:rgba(255,255,255,.75)';
    w.innerHTML = '<a href="#" id="sllink-open" style="color:#6ee7ff;text-decoration:none;font-weight:700">Already have email alerts? Link this phone ›</a>' +
      '<div id="sllink-box" style="display:none;margin-top:8px"></div>';
    a.parentNode.insertBefore(w, a.nextSibling);
    document.getElementById('sllink-open').onclick = function (e) { e.preventDefault(); step1(); ev('alerts_link_open'); };
  }
  var IN = 'font:inherit;font-size:16px;padding:9px 11px;border-radius:10px;border:1px solid rgba(110,231,255,.45);background:#0b1a24;color:#fff;';
  var BT = 'font:inherit;font-size:15px;font-weight:800;padding:9px 14px;border:0;border-radius:10px;background:#6ee7ff;color:#02080d;margin-left:6px';
  function box(html) { var b = document.getElementById('sllink-box'); b.style.display = 'block'; b.innerHTML = html; return b; }
  function err(t) { var m = document.getElementById('sllink-msg'); if (m) { m.style.color = '#fca5a5'; m.textContent = t; } }
  function step1() {
    box('<div>The email you signed up with:</div><div style="display:flex;margin-top:6px"><input id="sllink-em" type="email" autocomplete="email" placeholder="you@email.com" style="' + IN + 'flex:1;min-width:0" value="' + email.replace(/"/g, '') + '"><button id="sllink-go" style="' + BT + '">Send code</button></div><div id="sllink-msg" style="margin-top:6px"></div>');
    document.getElementById('sllink-go').onclick = function () {
      var b = this; email = (document.getElementById('sllink-em').value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return err('Check your email address.');
      b.disabled = true; b.textContent = 'Sending…';
      post({ action: 'link_start', email: email }).then(function (r) {
        if (!r.ok) { b.disabled = false; b.textContent = 'Send code'; return err(r.error || 'Something went wrong. Try again.'); }
        ev('alerts_link_code_sent'); step2();
      }).catch(function () { b.disabled = false; b.textContent = 'Send code'; err('No connection. Try again in a minute.'); });
    };
  }
  function step2() {
    box('<div>If ' + email.replace(/[<>&"]/g, '') + ' has SharkLeash Alerts, a 6-digit code is on its way. Type it here:</div>' +
      '<div style="display:flex;margin-top:6px"><input id="sllink-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" style="' + IN + 'width:9em;letter-spacing:3px"><button id="sllink-ok" style="' + BT + '">Link</button></div>' +
      '<div id="sllink-msg" style="margin-top:6px"></div><a href="#" id="sllink-back" style="color:#6ee7ff;text-decoration:none">Use a different email</a>');
    document.getElementById('sllink-back').onclick = function (e) { e.preventDefault(); step1(); };
    document.getElementById('sllink-ok').onclick = function () {
      var b = this, code = (document.getElementById('sllink-code').value || '').replace(/\D/g, '');
      if (code.length !== 6) return err('The code is 6 digits.');
      b.disabled = true; b.textContent = 'Checking…';
      post({ action: 'link_finish', email: email, code: code }).then(function (r) {
        if (r.ok && r.t) return linked(r.t);
        b.disabled = false; b.textContent = 'Link'; err(r.error || 'That didn\'t work. Try again.');
      }).catch(function () { b.disabled = false; b.textContent = 'Link'; err('No connection. Try again in a minute.'); });
    };
  }
  // the pitch is drawn a moment after each beach loads
  window.addEventListener('slmc:conditions', function () { setTimeout(add, 900); setTimeout(add, 2500); });
  setTimeout(add, 3000);
})();
