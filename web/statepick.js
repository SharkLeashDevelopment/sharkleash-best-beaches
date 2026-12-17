/* SharkLeash: state rules picker (Shore Shark Fishing Laws section, #slm).
 * Replaces the row of 18 state buttons with one "State" dropdown, set automatically to the
 * state of the beach the angler picked. The map and the Drop Score layer are untouched.
 * The original buttons stay in the page (hidden) and still do the work: the dropdown clicks them,
 * and tapping a state on the map updates the dropdown. Added Dec 17, 2026.
 */
(function () {
  var tries = 0, picked = false, sel = null;
  function chips() { return Array.prototype.slice.call(document.querySelectorAll('#slm-chips button')); }
  function current() { var b = chips().filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; })[0]; return b ? b.textContent.trim() : ''; }
  function syncSel() { if (sel) { var c = current(); if (sel.value !== c) sel.value = c; } } // '' = nothing picked yet: shows "Pick a state"
  function beachState() {
    var L = window.SLMC_LAST, n = L && (L.beach || L.where) || '';
    var m = String(n).match(/,\s*([A-Z]{2})\s*$/); return m ? m[1] : '';
  }
  function auto() {
    if (picked || !sel) return;
    var st = beachState(); if (!st || st === current()) return;
    if (chips().some(function (b) { return b.textContent.trim() === st; }) && window.slmSelectState) { window.slmSelectState(st); syncSel(); }
  }
  function build() {
    var box = document.getElementById('slm-chips'), list = chips();
    if (!box || !list.length) { if (++tries < 60) setTimeout(build, 250); return; }
    if (document.getElementById('slm-pick')) return;
    var wrap = document.createElement('div');
    wrap.id = 'slm-pick';
    wrap.style.cssText = 'display:flex;align-items:center;gap:10px;margin:0 0 12px;font:inherit';
    var lab = document.createElement('label');
    lab.htmlFor = 'slm-pick-sel'; lab.textContent = 'State';
    lab.style.cssText = 'font-weight:900;font-size:14px;color:#fff;letter-spacing:.02em';
    sel = document.createElement('select');
    sel.id = 'slm-pick-sel';
    sel.style.cssText = 'flex:0 1 260px;min-width:0;font:inherit;font-size:16px;font-weight:800;color:#fff;background:#0b1a24;border:1px solid rgba(110,231,255,.45);border-radius:12px;padding:9px 12px';
    var ph = document.createElement('option'); ph.value = ''; ph.textContent = 'Pick a state'; ph.disabled = true; sel.appendChild(ph);
    list.forEach(function (b) {
      var o = document.createElement('option'); o.value = b.textContent.trim();
      o.textContent = (b.getAttribute('title') || b.getAttribute('data-n') || o.value);
      sel.appendChild(o);
    });
    sel.onchange = function () {
      if (!sel.value) return;
      picked = true;
      var b = chips().filter(function (x) { return x.textContent.trim() === sel.value; })[0];
      if (b) b.click();
      try { if (window.gtag) gtag('event', 'state_pick', { state: sel.value }); } catch (e) {}
    };
    wrap.appendChild(lab); wrap.appendChild(sel);
    box.parentNode.insertBefore(wrap, box);
    box.style.display = 'none';
    syncSel();
    // map taps and any other change of state keep the dropdown in step
    if (window.MutationObserver) new MutationObserver(syncSel).observe(box, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    var sub = document.querySelector('#slm header p.sub');
    if (sub && /Tap a state/.test(sub.textContent)) sub.textContent = 'Rules for your state, set from the beach you picked. Change it anytime. Brought to you by SharkLeash.';
    auto();
  }
  window.addEventListener('slmc:conditions', function () { setTimeout(auto, 0); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
