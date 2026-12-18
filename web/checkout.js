/* SharkLeash /alerts: in the store app, the jump to the Stripe payment page can fail on Android
   (an automatic page change isn't always handed to the browser). When the sign-up server answers with a
   payment link, show a "finish on Stripe" card with a real button; a tap always opens the browser.
   Websites are untouched: there the automatic jump works. */
(function () {
  var f = window.fetch; if (!f) return;
  function inApp() { try { return !!(window.SL_APP || (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform())); } catch (e) { return false; } }
  function show(url) {
    if (!/^https:\/\/buy\.stripe\.com\//.test(url)) return;
    var old = document.getElementById('slpay'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'slpay';
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;background:#0f172a;color:#fff;border-radius:14px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.45);font:15px/1.4 -apple-system,Segoe UI,Roboto,sans-serif';
    d.innerHTML = '<div style="font-weight:800;font-size:17px;margin-bottom:4px">One more step</div>'
      + '<div style="opacity:.85;margin-bottom:12px">Your settings are saved. Finish signing up on Stripe\u2019s secure payment page. It opens in your browser.</div>'
      + '<a id="slpay-go" style="display:block;text-align:center;background:#0e7490;color:#fff;text-decoration:none;font-weight:800;font-size:17px;padding:13px;border-radius:10px">Open payment page \u203a</a>'
      + '<button id="slpay-x" type="button" style="display:block;width:100%;margin-top:8px;background:none;border:0;color:#cbd5e1;font:inherit;padding:6px">Not now</button>';
    document.body.appendChild(d);
    var a = document.getElementById('slpay-go'); a.href = url;
    a.addEventListener('click', function () { try { if (window.gtag) gtag('event', 'alerts_checkout_tap'); } catch (e) {} });
    document.getElementById('slpay-x').addEventListener('click', function () { d.remove(); });
  }
  window.slShowPay = show; // for testing
  window.fetch = function (u, o) {
    var p = f.apply(this, arguments);
    try {
      if (inApp() && typeof u === 'string' && u.indexOf('script.google.com/macros/') >= 0 && o && o.method === 'POST') {
        p.then(function (r) { return r.clone().json(); }).then(function (j) { if (j && j.checkout) show(j.checkout); }).catch(function () {});
      }
    } catch (e) {}
    return p;
  };
})();
