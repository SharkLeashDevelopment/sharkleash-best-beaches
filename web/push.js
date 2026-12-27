/* SharkLeash push alerts (page script). Registered on Webflow (shark-fishing-laws) Dec 17, 2026.
 * Runs on the conditions page. Does nothing in a normal browser; only inside the
 * SharkLeash iPhone / Android app (Capacitor), where it:
 *   1. shows a "Get Drop Score alerts on this phone" card under My beaches,
 *   2. asks for notification permission when the angler taps it (never on page load),
 *   3. gets the phone's Firebase Cloud Messaging token,
 *   4. sends the token, platform, phone code (scrambled on the server), ONE beach and the
 *      score to the push endpoint (PUSH_API), and re-sends when they change.
 * Free tier (decided Dec 17, 2026): one beach, "it's hot tonight" alerts. The paid planner
 * ($5.99/mo: days-ahead heads-ups, best beach in driving range, more beaches, rules watch)
 * is sold on the website and unlocked by the server, not by this script.
 * Tapping a notification opens the beach it is about (?alert=<beach name>; 1.2, Dec 19 2026).
 * Recent alerts (1.4, Dec 21 2026): inside the alerts card, folded away until opened. The last 14 days of
 * alerts this phone got, newest first, 5 shown; each beach taps through like the notification. The list
 * comes from the server's Push log (POST push_register with inbox:true), since an alert nobody tapped never reaches the app.
 * 1.5 (Dec 26 2026): "Find my closest beach" (asks for location only on that tap; it stays on the phone, only the
 *   beach name is used) and the beach's range in plain words. Beaches with a shark fishing ban are skipped: they never alert.
 * 1.6 (Dec 27 2026): free Sunday push, "your beach's best evening this week" (one beach, same as the tonight alert).
 *   While it's off, one line under the card's title offers it for the beach on screen (or the tonight alert's beach). Once it's on,
 *   the line moves inside the opened card with its Turn off. Works with the tonight alert on or off.
 * 1.7 (Dec 27 2026, David): one Turn on for both alerts (the tonight alert and the Sunday heads-up); each can still be turned off by itself.
 *   A first-timer with no beach yet now reads what they'd get ("Know your beach's best night, every Sunday"). "Sunday" instead of
 *   "Sunday evening": on a Sunday when the beach hits its score, that alert carries the week's best evening, so there is one push, not two.
 *   The closest beach is picked for them: on its own when the phone already lets SharkLeash use its location, else in the same tap as Turn on.
 *   "Change beach" moves whichever alerts are on (closest, or the beach on screen) without turning them off first.
 *   WEEK_LIVE false = only the owner's phone (sl_me) sees it, for testing. Live for everyone Dec 27 2026.
 */
(function () {
  var PUSH_API = 'https://script.google.com/macros/s/AKfycbxM5jbxtDDg0LyFtJP69RdxaIDxw13cuBoLInWyOfxtxXYcaSuHtPVTprwMWKZ3Um0/exec'; // SharkLeash Alerts web app
  var CAP = window.Capacitor;
  if (!CAP || !CAP.isNativePlatform || !CAP.isNativePlatform()) return;
  var FM = CAP.Plugins && CAP.Plugins.FirebaseMessaging;
  if (!FM || !PUSH_API) return;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function dev() { var d = ls('sl_device'); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); ls('sl_device', d); } return ls('sl_device') || ''; }
  function favs() { try { var a = JSON.parse(ls('sl_favs') || '[]'); return Array.isArray(a) ? a.filter(function (n) { return typeof n === 'string'; }).slice(0, 5) : []; } catch (e) { return []; } }
  // the one free beach: the one chosen when alerts were turned on; else the beach on screen; else the first saved beach
  function cur() { var c = ls('slmc_beach'); return typeof c === 'string' && c ? c : ''; }
  function beach() { return ls('sl_push_beach') || cur() || favs()[0] || ''; }
  function ev(n, p) { try { if (window.gtag) gtag('event', n, p || {}); } catch (e) {} }
  // suggested score per beach and month (push-suggest.json: the score this beach tops on about 3 nights a month this time of year, 5 years of history). Added Dec 18, 2026.
  var SUG = null;
  fetch('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/push-suggest.json').then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      SUG = j && j.b ? j : null; if (!SUG) return; redraw();
      if (ls('sl_push_on') === '1' && !manual()) FM.getToken().then(function (r) { send(r.token); }).catch(function () {}); // Auto: server follows this month's suggestion
    }).catch(function () {});
  function slug(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function sugFor(name) { var r = SUG && SUG.b[slug(name)], t = r && r[new Date().getMonth()]; return t >= 50 && t <= 100 ? t : 0; }
  function sugNights(name) { var r = SUG && SUG.n && SUG.n[slug(name)]; return r ? r[new Date().getMonth()] || 0 : 0; }
  function manual() { var m = parseInt(ls('sl_push_min') || '', 10); return m >= 50 && m <= 100; } // picked a number; otherwise Auto
  function minScore() { var m = parseInt(ls('sl_push_min') || '', 10); if (m >= 50 && m <= 100) return m; var t = sugFor(beach()); return t || 80; }

  var WEEK_LIVE = true;
  function weekShow() { return WEEK_LIVE || ls('sl_me') === '1'; }
  function weekOn() { return ls('sl_push_week') === '1'; }
  function send(token) {
    var body = { action: 'push_register', token: token, platform: CAP.getPlatform(), device: dev(), beach: beach(), min: minScore(), on: ls('sl_push_on') === '1', weekly: weekOn(), weekBeach: weekOn() ? ls('sl_week_beach') || '' : '', drag: ls('sl_push_drag') !== '0' };
    if (ls('sl_alerts_t')) body.t = ls('sl_alerts_t');
    var sig = JSON.stringify([body.token, body.beach, body.min, body.on, body.t || '', body.drag, body.weekly, body.weekBeach]);
    if (sig === ls('sl_push_sent')) return Promise.resolve();
    return fetch(PUSH_API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok) ls('sl_push_sent', sig); return j; })
      .catch(function () {});
  }

  function enable() {
    return FM.requestPermissions().then(function (p) {
      if (!p || p.receive !== 'granted') { ev('push_denied'); throw new Error('denied'); }
      ls('sl_push_on', '1');
      ls('sl_push_beach', cur() || favs()[0] || '');
      return FM.getToken();
    }).then(function (r) { ev('push_on', { beach: beach(), min: minScore() }); return send(r.token); }).then(function (j) { loadInbox(); return j; });
  }

  // 1.7: both alerts with one tap, same beach
  function enableBoth(name) {
    return FM.requestPermissions().then(function (p) {
      if (!p || p.receive !== 'granted') { ev('push_denied', { from: 'both' }); throw new Error('denied'); }
      ls('sl_push_on', '1'); ls('sl_push_beach', name); ls('sl_week_beach', name); ls('sl_push_week', '1');
      return FM.getToken();
    }).then(function (r) { ev('push_on', { beach: name, min: minScore() }); ev('push_week_on', { beach: name }); return send(r.token); }).then(function (j) { loadInbox(); return j; });
  }

  function setMin(m) {
    if (m) ls('sl_push_min', String(m)); else { try { localStorage.removeItem('sl_push_min'); } catch (e) {} } // 0 = Auto
    ev('push_min', { min: m });
    if (ls('sl_push_on') !== '1') return Promise.resolve();
    return FM.getToken().then(function (r) { return send(r.token); }).catch(function () {});
  }

  // Sunday push: its own switch. Asks for notifications only when tapped, and uses the same one beach as the tonight alert
  function setWeek(v, name) {
    if (!v) { ls('sl_push_week', '0'); ev('push_week_off'); return FM.getToken().then(function (r) { return send(r.token); }).catch(function () {}); }
    return FM.requestPermissions().then(function (p) {
      if (!p || p.receive !== 'granted') { ev('push_denied', { from: 'week' }); throw new Error('denied'); }
      ls('sl_week_beach', name);
      ls('sl_push_week', '1');
      return FM.getToken();
    }).then(function (r) { ev('push_week_on', { beach: name }); return send(r.token); });
  }

  function disable() {
    ls('sl_push_on', '0');
    ev('push_off');
    return FM.getToken().then(function (r) { return send(r.token); }).catch(function () {});
  }

  // keep the server in step: token refresh, and saved beaches / score changes on each open
  FM.addListener('tokenReceived', function (e) { if ((ls('sl_push_on') === '1' || weekOn()) && e && e.token) send(e.token); });
  FM.addListener('notificationActionPerformed', function (e) {
    var d = (e && e.notification && e.notification.data) || {};
    ev('push_open', { beach: d.beach || '' });
    ls('sl_inbox_seen', new Date().toISOString());
    if (d.beach) location.href = '/shark-fishing-laws?alert=' + encodeURIComponent(d.beach); // 1.2: ?alert= (not ?b=) so the page doesn't show the "a buddy sent you" card
  });
  if (ls('sl_push_on') === '1' || weekOn()) FM.getToken().then(function (r) { send(r.token); }).catch(function () {});

  // 1.4: Recent alerts (from the server's Push log; beach names only)
  var INBOX = null, inboxAll = false, dotSince = null; // dotSince: what counted as new when the card was opened
  function loadInbox() {
    if (ls('sl_push_on') !== '1') { INBOX = null; return; }
    fetch(PUSH_API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'push_register', inbox: true, device: dev() }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { var clr = ls('sl_inbox_cleared') || ''; INBOX = j && j.ok && Array.isArray(j.items) ? j.items.filter(function (x) { return x.sent > clr; }) : INBOX; if (opened && INBOX && INBOX.length) { if (dotSince === null) dotSince = ls('sl_inbox_seen') || ''; ls('sl_inbox_seen', INBOX[0].sent); } redraw(); })
      .catch(function () {});
  }
  function newCount() { var seen = ls('sl_inbox_seen') || ''; return (INBOX || []).filter(function (x) { return x.sent > seen; }).length; }
  function nightLabel(x) { var d = new Date((x.night || String(x.sent).slice(0, 10)) + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  loadInbox();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) loadInbox(); });

  // email Alerts subscribers who linked this phone: the phone follows their subscription (one set of settings)
  var API_GET = PUSH_API + '?action=get&t=', subInfo = null, subFor = '', subWait = false;
  // remember the linked area on this phone, so the card never flashes the beach on screen first (fix Dec 18, 2026)
  function subCache(p) { try { if (p === undefined) { var c = JSON.parse(ls('sl_alerts_prefs') || 'null'); return c && c.homeBeach ? c : null; } if (p) localStorage.setItem('sl_alerts_prefs', JSON.stringify(p)); else localStorage.removeItem('sl_alerts_prefs'); } catch (e) { return null; } }
  function prettyBeach(id) { var m = String(id || '').match(/^(.*)-([a-z]{2})$/); return m ? m[1].replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }) + ', ' + m[2].toUpperCase() : ''; }
  function areaLine(p) { var h = prettyBeach(p.homeBeach); return p.scopeType === 'state' ? 'all of ' + h.slice(-2) : p.scopeType === 'radius' ? h + ' + ' + p.radiusMi + ' mi' : h; }
  function loadSub() {
    var t = ls('sl_alerts_t'); if (!t) { subInfo = null; subCache(null); return; }
    if (subFor === t) return; subFor = t;
    if (!subInfo) subInfo = subCache();
    subWait = !subInfo; // linked but nothing remembered yet: hold the card until the settings arrive
    fetch(API_GET + encodeURIComponent(t)).then(function (r) { return r.json(); }).then(function (j) {
      // owner's phone (linked to an @sharkleashfishing.com subscription): same as ?me=1, so David isn't counted in Analytics
      if (j && j.ok && /@sharkleashfishing\.com$/i.test(j.email || '')) { try { if (localStorage.getItem('sl_me') !== '1') { localStorage.setItem('sl_me', '1'); window['ga-disable-G-43HGHLWLB5'] = true; window.slMe = true; } } catch (e) {} }
      subInfo = j && j.ok && /^(active|comp)$/.test(j.status) && j.prefs && j.prefs.scoreOn ? j.prefs : null; subCache(subInfo); subWait = false; redraw();
    }).catch(function () { subWait = false; redraw(); });
  }
  window.addEventListener('sl:alerts-linked', function () {
    loadSub(); if (ls('sl_push_on') === '1') FM.getToken().then(function (r) { send(r.token); }).catch(function () {});
  });
  loadSub();

  // 1.5: beach list (name, spot, shark fishing ban), for the closest-beach button and the range line
  var shown = null; // the beach the card is on (see the timer at the end)
  var BL = null, blP = null, NEAR = null, nearMsg = '', nearBusy = false;
  function beaches() {
    if (!blP) blP = fetch('https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-best-beaches/main/data/best-beaches.json').then(function (r) { if (!r.ok) throw new Error('list'); return r.json(); })
      .then(function (j) { BL = (j && j.beaches || []).map(function (x) { return { name: x.name, lat: +x.lat, lon: +x.lon, ban: /^shark fishing banned/i.test(x.flag || '') }; }); return BL; })
      .catch(function (e) { blP = null; throw e; });
    return blP;
  }
  function banned(name) { return !!(BL && BL.some(function (x) { return x.ban && x.name === name; })); }
  function miles(a, b, c, d) { var p = Math.PI / 180, h = Math.pow(Math.sin((c - a) * p / 2), 2) + Math.cos(a * p) * Math.cos(c * p) * Math.pow(Math.sin((d - b) * p / 2), 2); return 7918 * Math.asin(Math.sqrt(h)); }
  function shortB(n) { return String(n).replace(/, [A-Z]{2}$/, ''); }
  // 1.7: move the alerts that are on to another beach
  function switchBeach(name) {
    if (ls('sl_push_on') === '1' && !subInfo) ls('sl_push_beach', name);
    if (weekOn()) ls('sl_week_beach', name);
    changing = false; ev('push_beach_change', { beach: name });
    return FM.getToken().then(function (t) { return send(t.token); }).catch(function () {});
  }
  // how: 'on' = then turn on both alerts, 'auto' = picked without a tap (location was already allowed), else just pick it
  var changing = false, OFFMSG = 'Notifications are off for SharkLeash. Turn them on in your phone\'s Settings, then try again.';
  function findClosest(how) {
    if (nearBusy) return; nearBusy = true; nearMsg = ''; if (how !== 'auto') { opened = true; ev('push_closest_tap', { turn_on: how === 'on' }); } redraw();
    var pos = new Promise(function (ok, no) {
      if (!navigator.geolocation) { no({ code: 2 }); return; }
      navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
    });
    Promise.all([pos, beaches()]).then(function (r) {
      var c = r[0].coords, best = null, bd = 1e9;
      r[1].forEach(function (x) { if (x.ban || !isFinite(x.lat) || !isFinite(x.lon)) return; var d = miles(c.latitude, c.longitude, x.lat, x.lon); if (d < bd) { bd = d; best = x; } });
      nearBusy = false;
      if (!best || bd > 300) { nearMsg = 'No beach we cover is within 300 miles. Pick a state and beach above.'; ev('push_closest_far'); redraw(); return; }
      NEAR = { name: best.name, mi: Math.round(bd) };
      ls('slmc_beach', best.name); shown = best.name;
      if (ls('sl_push_on') === '1' || weekOn()) switchBeach(best.name);
      ev('push_closest_set', { beach: best.name, auto: how === 'auto' });
      if (window.slmcRun) window.slmcRun(best.lat, best.lon, best.name, { src: 'closest' }); // open its conditions too
      redraw();
      if (how === 'on') enableBoth(best.name).then(redraw, function () { nearMsg = OFFMSG; redraw(); });
    }).catch(function (e) {
      nearBusy = false; if (how === 'auto') { redraw(); return; }
      nearMsg = e && e.code === 1 ? 'Location is off for SharkLeash. Turn it on in your phone\'s Settings, or pick a state and beach above.' : 'Couldn\'t find you just now. Try again, or pick a state and beach above.';
      ev('push_closest_fail', { code: e && e.code || 0 }); redraw();
    });
  }
  // the beach's range: its best-night score by month (push-suggest.json), in plain words
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function rangeLine(name) {
    var r = SUG && SUG.b[slug(name)]; if (!r || r.length !== 12) return '';
    var top = Math.max.apply(null, r); if (!(top >= 50)) return '';
    var m = new Date().getMonth(), n = SUG.n && SUG.n[slug(name)], runs = [], hot = r.map(function (v) { return v >= top - 5; }), all = hot.every(Boolean); // hot: within 5 of its top, so one 95 month doesn't split a season
    var low = Math.min.apply(null, r.filter(function (v, k) { return hot[k]; }));
    if (!all) for (var i = 0; i < 12; i++) if (hot[i] && !hot[(i + 11) % 12]) { var j = i; while (hot[(j + 1) % 12]) j = (j + 1) % 12; runs.push(i === j ? MON[i] : MON[i] + ' to ' + MON[j]); }
    var when = all ? ' all year' : hot.filter(Boolean).length > 9 ? ' most of the year' : runs.length > 2 ? ' in its best months' : (runs.length === 1 && / to /.test(runs[0]) ? ' from ' : runs.length === 1 ? ' in ' : ', ') + runs.join(' and ');
    var now = hot[m] ? '' : n && n[m] < 1 ? ' In ' + MON[m] + ' it rarely reaches ' + r[m] + '.' : ' In ' + MON[m] + ' they\'re around ' + r[m] + '.';
    return shortB(name) + '\'s best nights hit ' + (low < top ? low + ' to ' : '') + top + when + '.' + now;
  }

  // the card
  var opened = null; // null: not tapped yet. Starts open only while no beach is set, so a first-timer sees the button
  function card() {
    if (document.getElementById('slpush') || subWait) return;
    var anchor = document.getElementById('slbt'); // "How's your beach tonight?"
    if (!anchor) return;
    var on = ls('sl_push_on') === '1', b0 = on ? beach() : (cur() || favs()[0] || '');
    var isOpen = opened === null ? !on && !b0 && !subInfo : opened, ban = !subInfo && banned(b0);
    var both = weekShow() && !on && !weekOn() && !subInfo && !!b0 && !ban; // neither alert is on yet: one button turns on the two
    var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var el = document.createElement('div');
    el.id = 'slpush';
    el.style.cssText = 'margin:10px 0;padding:12px 14px;border-radius:10px;background:#ecfeff;border:1px solid #a5f3fc;font:15px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a';
    // 1.7: change the beach without turning anything off
    var chg = '', tb = on && !subInfo ? beach() : weekOn() ? ls('sl_week_beach') || '' : '';
    if (tb && !banned(tb)) {
      var cb = cur();
      chg = changing ? '<div style="margin-top:10px;padding-top:8px;border-top:1px solid #a5f3fc"><b>Change beach</b>' +
          (cb && cb !== tb && !banned(cb) ? '<button id="slpush-swap" style="display:block;width:100%;margin-top:8px;min-height:44px;padding:8px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:700;font-size:16px">Switch to ' + esc(shortB(cb)) + '</button>' : '') +
          '<button id="slpush-near3" style="display:block;width:100%;margin-top:8px;min-height:44px;padding:8px 12px;border:1px solid #0e7490;border-radius:8px;background:#fff;color:#0e7490;font-weight:700;font-size:16px">' + (nearBusy ? 'Finding your closest beach…' : '📍 Use my closest beach') + '</button>' +
          '<div style="margin-top:6px;font-size:13px;color:#475569">' + (cb && cb !== tb ? '' : 'Or pick another beach at the top of this page, then switch to it here.') + '</div>' + (nearMsg ? '<div style="margin-top:6px;color:#b91c1c">' + esc(nearMsg) + '</div>' : '') + '</div>'
        : on && !subInfo ? '' : '<div style="margin-top:10px"><a href="#" id="slpush-change" style="color:#0e7490;font-weight:600">📍 Change beach' + (subInfo ? ' for the weekly heads-up' : '') + '</a></div>';
    }
    var full = on
      ? '<b>🔔 Alerts on for ' + esc(b0) + '.</b> You\'ll get a notification the night it hits <b>' + minScore() + '+</b>. <a href="#" id="slpush-off" style="color:#0e7490">Turn off</a>' + (changing || !tb || banned(tb) ? '' : ' · <a href="#" id="slpush-change" style="color:#0e7490">Change beach</a>') + chg
      : both ? '<b>🔔 Tonight alert:</b> the night ' + esc(shortB(b0)) + ' hits <b>' + minScore() + '+</b>.'
      : b0 ? '<b>🔔 Get a free alert when ' + esc(b0) + ' hits ' + minScore() + '+ tonight.</b> <button id="slpush-on" style="margin-left:6px;padding:6px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:600">Turn on</button>'
      : weekShow() && !weekOn() ? 'Free: one notification every Sunday with the best evening to fish that week, plus an alert the night your beach is at its best.'
      : '<b>🔔 Free Drop Score alerts on this phone.</b> We\'ll set it to the nights your beach is at its best.';
    if (ban) full = '<b>🔔 Shark fishing is banned at ' + esc(shortB(b0)) + ', so it never sends alerts.</b>' + (on ? ' <a href="#" id="slpush-off" style="color:#0e7490">Turn off</a>' : ' Pick another beach above, or:');
    else if (NEAR && NEAR.name === b0 && !on) full = '<div style="margin-bottom:4px">📍 Closest to you: <b>' + esc(b0) + '</b>, about ' + Math.max(1, NEAR.mi) + ' mile' + (NEAR.mi > 1 ? 's' : '') + '.</div>' + full;
    var mm = minScore(), sg = sugFor(b0), auto = !manual() && !!sg, nn = sugNights(b0);
    var opts = sg ? (sg >= 100 ? [90, 95, 100] : [Math.max(50, sg - 10), sg, sg + 5]) : [70, 80, 90];
    if (!auto && opts.indexOf(mm) < 0) opts = opts.concat([mm]).sort(function (a, z) { return a - z; });
    var btn = function (val, label, sel) { return '<button data-slmin="' + val + '" style="margin:3px 4px 0 0;padding:5px 12px;border-radius:8px;font-weight:600;border:1px solid #0e7490;' +
        (sel ? 'background:#0e7490;color:#fff' : 'background:#fff;color:#0e7490') + '">' + label + '</button>'; };
    var pick = '<div style="margin-top:8px">Alert me at: ' + (sg ? btn(0, 'Auto (' + sg + '+)', auto) : '') +
      opts.map(function (m) { return btn(m, m + '+', !auto && m === mm); }).join('') + '</div>' +
      (sg ? '<div style="margin-top:6px;font-size:13px;color:#475569">Auto picks the score ' + esc(b0) + ' hits on its best nights this time of year' +
        (nn >= 1 ? ', about ' + Math.round(nn) + ' nights a month' : '') + (sg >= 100 ? ' (100 is the top score)' : '') + ', and adjusts each month.</div>' : '');
    var rl = rangeLine(b0);
    if (b0 && !ban) full += (rl ? '<div style="margin-top:8px">📈 ' + esc(rl) + '</div>' : '') + pick;
    // closest beach: a big button while no beach is set (or the beach is banned), a small link after that
    var near = on && !ban ? '' : nearBusy ? '<div style="margin-top:10px;color:#475569">Finding your closest beach…</div>'
      : !b0 && weekShow() && !subInfo && !on && !weekOn() ? '<button id="slpush-nearon" style="display:block;width:100%;margin-top:10px;min-height:44px;padding:10px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:700;font-size:16px">📍 Turn on for my closest beach</button>' +
        '<div style="margin-top:6px;font-size:13px;color:#475569">Or pick a beach above. You can change it anytime. Your location stays on your phone.</div>'
      : !b0 || ban ? '<button id="slpush-near" style="display:block;width:100%;margin-top:10px;min-height:44px;padding:10px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:700;font-size:16px">📍 Find my closest beach</button>' +
        (b0 ? '' : '<div style="margin-top:6px;font-size:13px;color:#475569">Or pick a state and beach above. Your location stays on your phone.</div>')
      : both || weekOn() || (NEAR && NEAR.name === b0) ? '' : '<div style="margin-top:8px;font-size:14px">Not your beach? <a href="#" id="slpush-near" style="color:#0e7490;font-weight:600">📍 Find my closest</a></div>';
    full += near + (nearMsg && !both && !changing ? '<div style="margin-top:6px;color:#b91c1c">' + esc(nearMsg) + '</div>' : '');
    if (subInfo) { // linked: no separate beach or score here; it uses the email Alerts settings
      b0 = areaLine(subInfo);
      full = (on ? '<b>🔔 Phone alerts on.</b> ' : '<b>🔔 Get your email alerts on this phone too.</b> ') +
        'Same area and score as your email alerts: <b>' + esc(b0) + ' · ' + subInfo.threshold + '+</b>. ' +
        '<a href="/alerts?src=app" style="color:#0e7490">Change them</a> and both follow.<div style="margin-top:8px">' +
        (on ? '<a href="#" id="slpush-off" style="color:#0e7490">Turn off phone alerts</a>' : '<button id="slpush-on" style="padding:6px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:600">Turn on</button>') + '</div>';
    }
    // 1.3 (Dec 20 2026): the reel drag on a perfect 100 can be turned off (alerts then use the normal sound;
    // the 100 card in the app stays quiet too). On by default.
    if (on) { var dOn = ls('sl_push_drag') !== '0';
      full += '<div style="margin-top:10px">🎣 Reel drag sound on a perfect 100: <button id="slpush-drag" style="margin-left:4px;padding:4px 12px;border-radius:8px;font-weight:700;border:1px solid #0e7490;' +
        (dOn ? 'background:#0e7490;color:#fff">On' : 'background:#fff;color:#0e7490">Off') + '</button></div>'; }
    if (on && INBOX) { // 1.4: Recent alerts, only inside the opened card
      var shownItems = inboxAll ? INBOX : INBOX.slice(0, 5), seen0 = dotSince !== null ? dotSince : (ls('sl_inbox_seen') || '');
      full += '<div style="margin-top:12px;padding-top:8px;border-top:1px solid #a5f3fc"><b>Recent alerts</b>' +
        (INBOX.length ? '' : '<div style="font-size:13px;color:#475569;margin-top:2px">None in the last 2 weeks yet. When one comes in, it shows up here.</div>') +
        shownItems.map(function (x) {
          var isNew = x.sent > seen0; // seen ones stay, faded, so last Saturday's 92 is still there
          return '<div style="margin-top:6px;font-size:14px;' + (isNew ? '' : 'opacity:.6') + '">' + (isNew ? '<span style="color:#dc2626;font-weight:700">● </span>' : '') +
            '<span style="color:#475569">' + esc(nightLabel(x)) + ':</span> ' + (x.beaches || []).map(function (c) {
              return '<a href="#" data-slinbox="' + esc(c.name) + '" style="color:#0e7490;font-weight:700;white-space:nowrap">' + esc(String(c.name).replace(/, [A-Z]{2}$/, '')) + ' ' + (+c.score || 0) + '</a>';
            }).join(' · ') + '</div>';
        }).join('') +
        (INBOX.length ? '<div style="margin-top:6px;font-size:13px">' + (INBOX.length > 5 && !inboxAll ? '<a href="#" id="slinbox-more" style="color:#0e7490">Show all ' + INBOX.length + '</a> · ' : '') +
          '<a href="#" id="slinbox-clear" style="color:#64748b">Clear all</a></div>' : '') + '</div>';
    }
    // 1.6: the Sunday push
    var wk = '', wb = on && !subInfo ? beach() : (cur() || favs()[0] || '');
    if (weekShow()) {
      if (weekOn()) full += '<div style="margin-top:10px;padding-top:8px;border-top:1px solid #a5f3fc">✅ <b>Weekly heads-up is on for ' + esc(shortB(ls('sl_week_beach') || '')) + '.</b> Every Sunday you\'ll get the best evening to fish there that week and its Drop Score. Tap it to see the conditions. <a href="#" id="slpush-week-off" style="color:#0e7490">Turn off</a></div>';
      else if (both) wk = '<div style="margin-top:8px;padding-top:8px;border-top:1px solid #a5f3fc"><b>📅 Know ' + esc(shortB(b0)) + '\'s best night, every Sunday.</b><div style="font-size:14px;color:#334155;margin-top:2px">Plus an alert the night it hits ' + minScore() + '+. Both free.</div>' +
        '<button id="slpush-both" style="display:block;width:100%;margin-top:8px;min-height:44px;padding:10px 12px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:700;font-size:16px">Turn on</button>' +
        (nearMsg ? '<div style="margin-top:6px;color:#b91c1c">' + esc(nearMsg) + '</div>' : '') +
        (NEAR && NEAR.name === b0 ? '<div style="margin-top:6px;font-size:13px;color:#475569">📍 Your closest beach. Want another? Pick it above.</div>' : '<div style="margin-top:8px;font-size:14px">Not your beach? <a href="#" id="slpush-near2" style="color:#0e7490;font-weight:600">📍 Use my closest</a> or pick one above.</div>') + '</div>';
      else if (wb && !banned(wb)) wk = '<div style="margin-top:8px;padding-top:8px;border-top:1px solid #a5f3fc;display:flex;justify-content:space-between;align-items:center;gap:10px"><span>📅 <b>Plan your week at ' + esc(shortB(wb)) + '.</b><br><span style="font-size:14px;color:#334155">Every Sunday, get the best evening to fish that week. Free.</span></span>' +
        '<button id="slpush-week" style="flex:none;min-height:36px;padding:6px 14px;border:0;border-radius:8px;background:#0e7490;color:#fff;font-weight:600">Turn on</button></div>';
    }
    if (!(on && !subInfo)) full += chg;
    // collapsed by default: one line that opens the card
    var head = subInfo ? (on ? '🔔 <b>Alerts on</b> · ' + esc(b0) + ' · ' + subInfo.threshold + '+' : '🔔 <b>Phone alerts for your area</b>')
      : on ? '🔔 <b>Alerts on</b> · ' + esc(b0) + ' · ' + minScore() + '+'
      : weekOn() ? '📅 <b>Weekly heads-up on</b> · ' + esc(shortB(ls('sl_week_beach') || ''))
      : weekShow() && !b0 ? '🔔 <b>Know your beach\'s best night, every Sunday</b>' : '🔔 <b>Free Drop Score alerts</b>';
    var nc = on && INBOX ? newCount() : 0; if (nc) head += ' <span style="color:#dc2626;font-weight:700">· ' + nc + ' new</span>';
    el.style.padding = '8px 14px';
    el.innerHTML = '<div id="slpush-head" role="button" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">' +
      '<span>' + head + '</span><span style="color:#0e7490;font-weight:700">' + (isOpen ? '▴' : '▾') + '</span></div>' +
      (isOpen ? '<div style="margin-top:8px">' + full + '</div>' : '') + wk;
    anchor.parentNode.insertBefore(el, anchor.nextSibling);
    el.querySelector('#slpush-head').onclick = function () { opened = !isOpen; ev('push_card', { open: opened });
      // seen as soon as it's opened: the "N new" badge clears right away; the red dots stay on this one view, then they're gone too
      if (opened && INBOX && INBOX.length) { ev('push_inbox_open', { n: INBOX.length, new: newCount() }); dotSince = ls('sl_inbox_seen') || ''; ls('sl_inbox_seen', INBOX[0].sent); }
      if (!opened) dotSince = null;
      redraw(); };
    Array.prototype.forEach.call(el.querySelectorAll('[data-slmin]'), function (x) {
      x.onclick = function () { setMin(+x.getAttribute('data-slmin')).then(redraw); redraw(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-slinbox]'), function (x) {
      x.onclick = function (e) { e.preventDefault(); var n = x.getAttribute('data-slinbox'); ev('push_inbox_tap', { beach: n }); location.href = '/shark-fishing-laws?alert=' + encodeURIComponent(n); };
    });
    var im = document.getElementById('slinbox-more'); if (im) im.onclick = function (e) { e.preventDefault(); inboxAll = true; redraw(); };
    var ic = document.getElementById('slinbox-clear'); if (ic) ic.onclick = function (e) { e.preventDefault(); if (INBOX && INBOX.length) { ls('sl_inbox_cleared', INBOX[0].sent); ls('sl_inbox_seen', INBOX[0].sent); } ev('push_inbox_clear', { n: (INBOX || []).length }); INBOX = []; inboxAll = false; redraw(); };
    var nb = document.getElementById('slpush-near'); if (nb) nb.onclick = function (e) { e.preventDefault(); findClosest(); };
    var dg = document.getElementById('slpush-drag');
    if (dg) dg.onclick = function () { var nowOn = ls('sl_push_drag') === '0'; ls('sl_push_drag', nowOn ? '1' : '0'); ev('push_drag', { on: nowOn });
      FM.getToken().then(function (r) { return send(r.token); }).catch(function () {}); redraw(); };
    var off = OFFMSG;
    var w1 = document.getElementById('slpush-week'), w0 = document.getElementById('slpush-week-off');
    if (w1) w1.onclick = function () { w1.disabled = true; setWeek(true, wb).then(function () { opened = true; redraw(); }, function () { w1.disabled = false; el.insertAdjacentHTML('beforeend', '<div style="margin-top:6px;color:#b91c1c">' + off + '</div>'); }); };
    if (w0) w0.onclick = function (e) { e.preventDefault(); setWeek(false).then(redraw); };
    var tap = function (id, fn) { var x = document.getElementById(id); if (x) x.onclick = function (e) { e.preventDefault(); fn(); }; };
    tap('slpush-nearon', function () { findClosest('on'); });
    tap('slpush-near2', function () { findClosest(); });
    tap('slpush-near3', function () { findClosest(); });
    tap('slpush-change', function () { changing = true; shown = cur() || favs()[0] || ''; redraw(); });
    tap('slpush-swap', function () { switchBeach(cur()).then(redraw); redraw(); });
    var bo = document.getElementById('slpush-both');
    if (bo) bo.onclick = function () { bo.disabled = true; enableBoth(b0).then(function () { opened = true; redraw(); }, function () { bo.disabled = false; el.insertAdjacentHTML('beforeend', '<div style="margin-top:6px;color:#b91c1c">' + off + '</div>'); }); };
    var b = document.getElementById('slpush-on'), o = document.getElementById('slpush-off');
    if (b) b.onclick = function () { b.disabled = true; enable().then(redraw, function () { b.disabled = false; el.insertAdjacentHTML('beforeend', '<div style="margin-top:6px;color:#b91c1c">' + off + '</div>'); }); };
    if (o) o.onclick = function (e) { e.preventDefault(); disable().then(redraw); };
  }
  function redraw() { var el = document.getElementById('slpush'); if (el) el.remove(); card(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', card); else card();
  beaches().then(redraw, function () {}); // so a banned beach never offers an alert
  setTimeout(card, 2500); // the beach picker builds late
  // 1.7: no beach yet and location already allowed: pick the closest one, no tap and no pop-up. Never over a beach that a link or alert opened
  setTimeout(function () {
    if (cur() || favs()[0] || ls('sl_push_on') === '1' || weekOn() || subInfo || /[?&](b|alert)=/.test(location.search) || !navigator.permissions || !navigator.permissions.query) return;
    navigator.permissions.query({ name: 'geolocation' }).then(function (st) { if (st && st.state === 'granted' && !cur()) findClosest('auto'); }).catch(function () {});
  }, 3000);
  // follow the beach on screen: when alerts are off and the angler picks another beach,
  // the card switches to it
  setInterval(function () {
    if (!changing && (ls('sl_push_on') === '1' || subInfo) && (!weekShow() || weekOn())) return;
    var b = cur() || favs()[0] || '';
    if (shown === null) { shown = b; return; }
    if (b !== shown) { shown = b; redraw(); }
  }, 1000);
})();
