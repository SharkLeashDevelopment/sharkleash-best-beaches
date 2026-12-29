/* SharkLeash Points, version 1.12 (Dec 29, 2026): points per phone after each report, no login.
   1.12: the badges sit on a pale coin with a gold rim (the dark rod and binoculars vanished on the dark strip) and draw 30% bigger.
   1.11: inside the iPhone store app (window.SL_APP on iOS) the optional sign-in is hidden for App Store 1.0 (Apple requires
         in-app account deletion for apps that create accounts). Points still count per phone. Website and Android unchanged.
   1.1: tap the points chip (or the pop-up) for a details panel; the pop-up stays 10 s.
   1.2: the Shark Sage badge (a wizard in David's hammerhead shark hat, web/shark-sage.svg) for the top level.
   1.3: the Local Expert badge (a lighthouse, web/local-expert.svg) the Beach Scout badge (binoculars, web/beach-scout.svg) and the Regular badge (a bent surf rod, web/regular.svg).
   1.4: a level strip above "How's your beach tonight?" (#slbt): badge, level, points, progress, this week / this month / since.
   1.8: no points chip under the beach name (the strip at the top already shows it).
   1.10: after signing in, the "Saved to your account" box offers Alerts (next step), unless this phone already has Alerts.
   1.9: opening the page with ?save=1 (the link in the Alerts welcome email) opens the points panel at "Save your points".
   1.7: Google always asks which account; device codes as a backup (e.g. the iPhone home-screen app when Google sends you to Safari): get a code on a signed-in device, type it in the app.
   1.6.1: clearer sign-in wording (optional, nothing shown publicly, check spam).
   1.6: optional "Save your points" sign-in in the panel (Google or an emailed link, via Firebase Auth loaded only when used).
        Signing in links this phone to the account in the Points script, so the account's points cover every phone it used.
   Loaded on the Shark Conditions page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash).
   Source of truth for points-embed.html. LIVE for everyone since Dec 15, 2026 (1.5). Set LIVE=false to go back to preview-only (?points=1). */
(function(){
  var POINTS_URL='https://script.google.com/macros/s/AKfycbx8bkklh08F3kKbTcSJT3ZszwCBAUilCSQy65df3CHoWhB4EaUyP_kh-2gMHNfuO4dwTw/exec'; /* the SharkLeash Points web app's /exec URL */
  var LIVE=true;                               /* true = everyone sees it; false = only phones opened with ?points=1 */
  var TYPES=/^(session|clarity|grass|bait|rule|stamp)$/;
  if(window.__slPoints)return;window.__slPoints=1;
  var q=location.search,PV=false;
  try{if(/[?&]points=1(&|$)/.test(q))localStorage.setItem('sl_points','1');if(/[?&]points=0(&|$)/.test(q))localStorage.removeItem('sl_points');PV=localStorage.getItem('sl_points')==='1';}catch(e){}
  if(!(LIVE||PV)||!/^https:\/\/script\.google\.com\/macros\/s\//.test(POINTS_URL))return;
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}
  function dev(){var d=ls('sl_device');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);ls('sl_device',d);}return ls('sl_device')||'';} /* same format as the report scripts */
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  function E(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function last(){try{return JSON.parse(ls('sl_pts')||'null');}catch(e){return null;}}
  function fromLast(l){return l?{points:l.p,reports:l.r,nights:l.n,level:l.l,trips:l.t,onSite:l.o,pointsWeek:l.w,pointsMonth:l.m,first:l.f,account:l.a,phones:l.ph}:null;}
  var LEVELS=[[0,'New angler'],[5,'Regular'],[15,'Beach scout'],[40,'Local expert'],[100,'Shark sage']]; /* same as the Points script */
  var SAGE="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Shark Sage\"><circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"#ebe6d8\" stroke=\"#b8862f\" stroke-width=\"7\"/><circle cx=\"60\" cy=\"60\" r=\"51\" fill=\"none\" stroke=\"#fffdf5\" stroke-width=\"2.5\"/><g transform=\"translate(16.0 14.2) scale(0.88)\"><path d=\"M31 64 Q33 96 50 102 Q67 96 69 64 Z\" fill=\"#ffffff\" stroke=\"#9aa5ae\" stroke-width=\"1.4\"/><path d=\"M41 76 Q45 89 50 97 M59 76 Q55 89 50 97\" stroke=\"#c9d1d8\" stroke-width=\"1.5\" fill=\"none\"/><ellipse cx=\"50\" cy=\"64\" rx=\"17\" ry=\"15\" fill=\"#f1c9a5\"/><rect x=\"36.5\" y=\"58\" width=\"12\" height=\"7.5\" rx=\"2\" fill=\"#dfeef7\" fill-opacity=\".25\" stroke=\"#1d2328\" stroke-width=\"1.8\"/><rect x=\"51.5\" y=\"58\" width=\"12\" height=\"7.5\" rx=\"2\" fill=\"#dfeef7\" fill-opacity=\".25\" stroke=\"#1d2328\" stroke-width=\"1.8\"/><line x1=\"48.5\" y1=\"61\" x2=\"51.5\" y2=\"61\" stroke=\"#1d2328\" stroke-width=\"1.8\"/><circle cx=\"42.5\" cy=\"62\" r=\"1.7\" fill=\"#2a1d15\"/><circle cx=\"57.5\" cy=\"62\" r=\"1.7\" fill=\"#2a1d15\"/><path d=\"M40 72 Q50 77 60 72 Q50 74.5 40 72\" fill=\"#ffffff\"/><path d=\"M44 75 Q50 79 56 75\" fill=\"none\" stroke=\"#7a3b2e\" stroke-width=\"1.4\" stroke-linecap=\"round\"/><path d=\"M33 54 Q34 84 50 94 Q66 84 67 54\" fill=\"none\" stroke=\"#1d2328\" stroke-width=\"1\" opacity=\".6\"/><path d=\"M8 40 Q50 72 92 40 Q50 50 8 40 Z\" fill=\"#c8303a\"/><path d=\"M10.0 40.7 L13.1 45.7 L16.2 42.8 Z\" fill=\"#fff\"/><path d=\"M16.2 42.8 L19.3 48.6 L22.4 44.5 Z\" fill=\"#fff\"/><path d=\"M22.4 44.5 L25.5 50.9 L28.6 45.9 Z\" fill=\"#fff\"/><path d=\"M28.6 45.9 L31.7 52.7 L34.8 47.0 Z\" fill=\"#fff\"/><path d=\"M34.8 47.0 L37.9 54.0 L41.0 47.6 Z\" fill=\"#fff\"/><path d=\"M41.0 47.6 L44.1 54.8 L47.2 48.0 Z\" fill=\"#fff\"/><path d=\"M47.2 48.0 L50.3 55.0 L53.4 47.9 Z\" fill=\"#fff\"/><path d=\"M53.4 47.9 L56.5 54.7 L59.6 47.6 Z\" fill=\"#fff\"/><path d=\"M59.6 47.6 L62.7 53.9 L65.8 46.9 Z\" fill=\"#fff\"/><path d=\"M65.8 46.9 L68.9 52.6 L72.0 45.8 Z\" fill=\"#fff\"/><path d=\"M72.0 45.8 L75.1 50.7 L78.2 44.4 Z\" fill=\"#fff\"/><path d=\"M78.2 44.4 L81.3 48.3 L84.4 42.6 Z\" fill=\"#fff\"/><path d=\"M84.4 42.6 L87.5 45.4 L90.6 40.5 Z\" fill=\"#fff\"/><path d=\"M4 40 Q50 22 96 40 Q50 50 4 40 Z\" fill=\"#2b3440\"/><path d=\"M4 40 Q50 50 96 40\" fill=\"none\" stroke=\"#1b222b\" stroke-width=\"1.5\"/><path d=\"M32 38 Q50 43 68 38 L66 32 Q50 36 34 32 Z\" fill=\"#d9c9a3\"/><path d=\"M35 34 Q37 18 50 16 Q63 18 65 34 Q50 38 35 34 Z\" fill=\"#b9c0c6\" stroke=\"#8d969d\" stroke-width=\"1.2\"/><path d=\"M50 17 Q46 3 54 2 Q60 5 55 18 Z\" fill=\"#b9c0c6\" stroke=\"#8d969d\" stroke-width=\"1.2\"/><path d=\"M29 22 Q50 12 71 22\" fill=\"none\" stroke=\"#b9c0c6\" stroke-width=\"7\" stroke-linecap=\"round\"/><circle cx=\"27\" cy=\"22\" r=\"7\" fill=\"#fff\" stroke=\"#8d969d\" stroke-width=\"1.2\"/><circle cx=\"28\" cy=\"23\" r=\"3.4\" fill=\"#111\"/><circle cx=\"73\" cy=\"22\" r=\"7\" fill=\"#fff\" stroke=\"#8d969d\" stroke-width=\"1.2\"/><circle cx=\"72\" cy=\"23\" r=\"3.4\" fill=\"#111\"/></g></svg>";
  var LIGHT="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Local Expert\"><circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"#ebe6d8\" stroke=\"#b8862f\" stroke-width=\"7\"/><circle cx=\"60\" cy=\"60\" r=\"51\" fill=\"none\" stroke=\"#fffdf5\" stroke-width=\"2.5\"/><g transform=\"translate(17.0 14.4) scale(0.86)\"><path d=\"M50 22 L4 8 L4 30 Z\" fill=\"#e0a52e\" opacity=\".75\"/><path d=\"M50 22 L96 8 L96 30 Z\" fill=\"#e0a52e\" opacity=\".75\"/><path d=\"M40 18 Q50 4 60 18 Z\" fill=\"#c8303a\"/><rect x=\"49\" y=\"2\" width=\"2\" height=\"6\" fill=\"#2b3440\"/><rect x=\"40\" y=\"18\" width=\"20\" height=\"10\" rx=\"1.5\" fill=\"#ffe7a3\" stroke=\"#2b3440\" stroke-width=\"1.6\"/><line x1=\"46.5\" y1=\"18\" x2=\"46.5\" y2=\"28\" stroke=\"#2b3440\" stroke-width=\"1.2\"/><line x1=\"53.5\" y1=\"18\" x2=\"53.5\" y2=\"28\" stroke=\"#2b3440\" stroke-width=\"1.2\"/><circle cx=\"50\" cy=\"23\" r=\"3.2\" fill=\"#ffb020\"/><rect x=\"36\" y=\"28\" width=\"28\" height=\"4\" rx=\"1\" fill=\"#2b3440\"/><path d=\"M39 32 L61 32 L66 86 L34 86 Z\" fill=\"#f4f6f8\"/><path d=\"M38.6 42 L61.4 42 L62.3 52 L37.7 52 Z\" fill=\"#c8303a\"/><path d=\"M36.9 62 L63.1 62 L64 72 L36 72 Z\" fill=\"#c8303a\"/><rect x=\"47\" y=\"76\" width=\"6\" height=\"10\" rx=\"3\" fill=\"#2b3440\"/><path d=\"M24 90 Q30 82 40 86 L60 86 Q70 82 76 90 Z\" fill=\"#5b6670\"/><path d=\"M2 92 Q14 86 26 92 T50 92 T74 92 T98 92 L98 104 L2 104 Z\" fill=\"#0e7490\"/><path d=\"M78 92 Q82 80 90 78 Q86 86 88 92 Z\" fill=\"#8d969d\"/><path d=\"M2 98 Q14 94 26 98 T50 98 T74 98 T98 98\" fill=\"none\" stroke=\"#6ee7ff\" stroke-width=\"1.4\" opacity=\".6\"/></g></svg>";
  var SCOUT="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Beach Scout\"><circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"#ebe6d8\" stroke=\"#b8862f\" stroke-width=\"7\"/><circle cx=\"60\" cy=\"60\" r=\"51\" fill=\"none\" stroke=\"#fffdf5\" stroke-width=\"2.5\"/><g transform=\"translate(3.5 -1.0) scale(1.13)\"><path d=\"M18 40 Q50 4 82 40\" fill=\"none\" stroke=\"#c8303a\" stroke-width=\"4\" stroke-linecap=\"round\"/><rect x=\"14\" y=\"36\" width=\"30\" height=\"42\" rx=\"9\" fill=\"#2b3440\"/><rect x=\"56\" y=\"36\" width=\"30\" height=\"42\" rx=\"9\" fill=\"#2b3440\"/><rect x=\"14\" y=\"46\" width=\"30\" height=\"8\" fill=\"#3d4957\"/><rect x=\"56\" y=\"46\" width=\"30\" height=\"8\" fill=\"#3d4957\"/><rect x=\"42\" y=\"44\" width=\"16\" height=\"16\" rx=\"3\" fill=\"#1d2328\"/><rect x=\"45\" y=\"36\" width=\"10\" height=\"10\" rx=\"3\" fill=\"#8d969d\"/><circle cx=\"29\" cy=\"78\" r=\"15\" fill=\"#1d2328\"/><circle cx=\"71\" cy=\"78\" r=\"15\" fill=\"#1d2328\"/><circle cx=\"29\" cy=\"78\" r=\"11\" fill=\"#0e7490\"/><circle cx=\"71\" cy=\"78\" r=\"11\" fill=\"#0e7490\"/><path d=\"M19 80 Q24 76 29 80 T39 80\" fill=\"none\" stroke=\"#6ee7ff\" stroke-width=\"1.6\"/><path d=\"M61 80 Q66 76 71 80 T81 80\" fill=\"none\" stroke=\"#6ee7ff\" stroke-width=\"1.6\"/><path d=\"M25 79 Q28 71 32 70 Q30 75 31 79 Z\" fill=\"#b9c0c6\"/><circle cx=\"24\" cy=\"72\" r=\"3\" fill=\"#fff\" opacity=\".7\"/><circle cx=\"66\" cy=\"72\" r=\"3\" fill=\"#fff\" opacity=\".7\"/></g></svg>";
  var ROD="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Regular\"><circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"#ebe6d8\" stroke=\"#b8862f\" stroke-width=\"7\"/><circle cx=\"60\" cy=\"60\" r=\"51\" fill=\"none\" stroke=\"#fffdf5\" stroke-width=\"2.5\"/><g transform=\"translate(13.0 6.4) scale(0.94)\"><path d=\"M14 96 Q40 50 86 18\" fill=\"none\" stroke=\"#2b3440\" stroke-width=\"6.5\" stroke-linecap=\"round\"/><path d=\"M14 96 Q22 82 30 70\" fill=\"none\" stroke=\"#9a6a2c\" stroke-width=\"7\" stroke-linecap=\"round\"/><circle cx=\"30\" cy=\"76\" r=\"9\" fill=\"#8d969d\" stroke=\"#2b3440\" stroke-width=\"2\"/><circle cx=\"30\" cy=\"76\" r=\"3\" fill=\"#2b3440\"/><circle cx=\"48\" cy=\"54\" r=\"2.2\" fill=\"none\" stroke=\"#2b3440\" stroke-width=\"2.4\"/><circle cx=\"66\" cy=\"36\" r=\"2\" fill=\"none\" stroke=\"#2b3440\" stroke-width=\"2.4\"/><path d=\"M86 18 Q90 40 84 62\" fill=\"none\" stroke=\"#2b3440\" stroke-width=\"2.4\"/><path d=\"M84 62 Q80 74 82 84\" fill=\"none\" stroke=\"#c8303a\" stroke-width=\"5\"/><path d=\"M82 84 a6 6 0 1 0 6 -6\" fill=\"none\" stroke=\"#2b3440\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><path d=\"M40 98 Q52 93 64 98 T88 98 T100 98\" fill=\"none\" stroke=\"#0e7490\" stroke-width=\"2\" opacity=\".7\"/></g></svg>";
  var BADGE={'Shark sage':SAGE,'Local expert':LIGHT,'Beach scout':SCOUT,'Regular':ROD};
  function ico(level,px){return BADGE[level]?'<span class="sg" style="width:'+Math.round(px*1.3)+'px">'+BADGE[level]+'</span>':'⭐';}
  function get(fresh){var d=dev();if(!d)return Promise.resolve(null);
    return fetch(POINTS_URL+'?device='+encodeURIComponent(d)+(fresh?'&fresh=1':'')).then(function(r){return r.ok?r.json():null;})
      .then(function(j){if(j&&j.ok){ls('sl_pts',JSON.stringify({p:j.points,r:j.reports,n:j.nights,l:j.level,t:j.trips,o:j.onSite,w:j.pointsWeek,m:j.pointsMonth,f:j.first,a:!!j.account,ph:j.phones||1,at:Date.now()}));strip(j);return j;}return null;}).catch(function(){return null;});}

  if(!document.getElementById('slpts-css')){var c=document.createElement('style');c.id='slpts-css';
    c.textContent='#slpts-t{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));z-index:9997;width:calc(100% - 24px);max-width:420px;box-sizing:border-box;padding:12px 16px;border-radius:16px;border:1px solid rgba(255,176,32,.6);background:linear-gradient(135deg,#1c1407,#07202c);box-shadow:0 12px 36px rgba(0,0,0,.55);color:#fff;font-family:-apple-system,Segoe UI,Arial,sans-serif}'
      +'#slpts-t b{font-size:17px;font-weight:900;color:#ffb020}#slpts-t small{display:block;margin-top:3px;font-size:12.5px;color:rgba(255,255,255,.72)}'
      +'#slpts-c{display:inline-block;margin:0 0 10px 8px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,176,32,.55);background:transparent;color:#ffb020;font:inherit;font-weight:800;font-size:13px;vertical-align:top;cursor:pointer;min-height:0}'
      +'#slpts-c i{font-style:normal;opacity:.7;margin-left:4px}#slpts-t{cursor:pointer}'
      +'.sg{display:inline-block;vertical-align:middle;line-height:0;margin:-4px 2px 0 0}.sg svg{width:100%;height:auto;display:block}'
      +'#slpts-m .sage{display:flex;align-items:center;gap:12px;margin:10px 0 0;padding:10px 12px;border-radius:14px;background:rgba(255,176,32,.08);border:1px dashed rgba(255,176,32,.45);font-size:13px;line-height:1.4;color:rgba(255,255,255,.85)}'
      +'#slpts-m{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;padding:12px;box-sizing:border-box;font-family:-apple-system,Segoe UI,Arial,sans-serif}'
      +'@media(min-width:640px){#slpts-m{align-items:center}}'
      +'#slpts-m .bx{position:relative;width:100%;max-width:460px;max-height:86vh;overflow:auto;box-sizing:border-box;padding:18px 18px 14px;border-radius:20px;border:1px solid rgba(255,176,32,.55);background:linear-gradient(160deg,#1c1407,#061923 45%);color:#fff;box-shadow:0 18px 50px rgba(0,0,0,.6)}'
      +'#slpts-m .x{position:absolute;top:8px;right:8px;background:none;border:none;color:rgba(255,255,255,.6);font-size:22px;line-height:1;padding:8px;cursor:pointer;min-height:0}'
      +'#slpts-m h3{margin:0 0 2px;font-size:13px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#ffb020}'
      +'#slpts-m .big{font-size:34px;font-weight:900;line-height:1.1}#slpts-m .big span{font-size:16px;color:rgba(255,255,255,.75);font-weight:800;margin-left:6px}'
      +'#slpts-m .bar{height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;margin:10px 0 4px}#slpts-m .bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb020,#ff6a00)}'
      +'#slpts-m .nx{font-size:12.5px;color:rgba(255,255,255,.7);margin:0 0 12px}'
      +'#slpts-m .gr{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0 0 14px}#slpts-m .gr div{background:rgba(255,255,255,.06);border-radius:12px;padding:8px 4px;text-align:center}'
      +'#slpts-m .gr b{display:block;font-size:19px;font-weight:900}#slpts-m .gr small{font-size:10.5px;color:rgba(255,255,255,.65);font-weight:700}'
      +'#slpts-m h4{margin:12px 0 6px;font-size:12px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#6ee7ff}'
      +'#slpts-m table{width:100%;border-collapse:collapse;font-size:13.5px}#slpts-m td{padding:5px 0;border-bottom:1px solid rgba(255,255,255,.08)}#slpts-m td:last-child{text-align:right;font-weight:900;color:#ffb020;white-space:nowrap}'
      +'#slpts-m .lv{display:flex;flex-wrap:wrap;gap:6px}#slpts-m .lv>span{padding:5px 10px;border-radius:99px;border:1px solid rgba(255,255,255,.18);font-size:12.5px;font-weight:800;color:rgba(255,255,255,.7)}'
      +'#slpts-m .lv>span.on{border-color:#ffb020;color:#fff;background:rgba(255,176,32,.16)}#slpts-m .lv>span.dn{color:#7ee787;border-color:rgba(126,231,135,.4)}'
      +'#slpts-s{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;width:100%;box-sizing:border-box;margin:0 0 10px;padding:9px 14px;border-radius:14px;border:1px solid rgba(255,176,32,.45);background:linear-gradient(90deg,rgba(255,176,32,.12),rgba(110,231,255,.06));color:#fff;font:700 13px -apple-system,Segoe UI,Arial,sans-serif;text-align:left;cursor:pointer;min-height:0}'
      +'#slpts-s .lv1{display:flex;align-items:center;gap:6px;font-weight:900;font-size:14px}#slpts-s .lv1 b{color:#ffb020}'
      +'#slpts-s .pg{display:flex;align-items:center;gap:6px;color:rgba(255,255,255,.7);font-size:12px}#slpts-s .pg i{display:block;width:70px;height:6px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden}#slpts-s .pg i u{display:block;height:100%;background:linear-gradient(90deg,#ffb020,#ff6a00)}'
      +'#slpts-s .hs{margin-left:auto;color:rgba(255,255,255,.75);font-size:12px}#slpts-s .hs b{color:#6ee7ff}#slpts-s .go{color:#ffb020;font-weight:900}'
      +'#slpts-m p{margin:6px 0;font-size:13.5px;line-height:1.45;color:rgba(255,255,255,.85)}#slpts-m .pv{font-size:12px;color:rgba(255,255,255,.6)}'
      +'#slpts-m .sv{margin:12px 0 4px;padding:12px;border-radius:14px;border:1px solid rgba(110,231,255,.35);background:rgba(110,231,255,.06)}'
      +'#slpts-m .sv h4{margin:0 0 4px}#slpts-m .sv .bt{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}'
      +'#slpts-m .sv button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:#fff;color:#1d2328;font:800 14px -apple-system,Segoe UI,Arial,sans-serif;cursor:pointer}'
      +'#slpts-m .sv button.em{background:transparent;color:#fff}#slpts-m .sv input{flex:1 1 180px;min-height:40px;box-sizing:border-box;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:#fff;font:600 14px -apple-system,Segoe UI,Arial,sans-serif}'
      +'#slpts-m .sv .st{margin-top:8px;font-size:12.5px;line-height:1.45;color:#7ee787}#slpts-m .sv .st.er{color:#ffb4a8}#slpts-m .sv .st:empty{display:none}'
      +'#slpts-m .ok{margin:12px 0 4px;padding:10px 12px;border-radius:14px;background:rgba(126,231,135,.08);border:1px solid rgba(126,231,135,.35);font-size:13px;color:#cfe9d2}#slpts-m .ok b{color:#7ee787}';
    document.head.appendChild(c);}

  function toast(j,before){var old=document.getElementById('slpts-t');if(old)old.remove();
    var gain=before&&before.p!=null?j.points-before.p:null,t=document.createElement('div');t.id='slpts-t';t.setAttribute('role','status');
    t.innerHTML='<b>'+ico(j.level,26)+' '+(gain>0?'+'+gain+' point'+(gain>1?'s':'')+' · ':'')+j.points+' total</b>'
      +'<small>'+E(j.level)+' · '+j.reports+' report'+(j.reports===1?'':'s')+' over '+j.nights+' night'+(j.nights===1?'':'s')+'. Tap for details.</small>';
    document.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.remove();},10000);
    t.addEventListener('click',function(){t.remove();panel(j);ev('points_panel_open',{from:'toast'});});ev('points_toast',{gain:gain==null?0:gain,points:j.points});chip(j);}

  /* 1.8: the chip under the beach name is gone: the level strip at the top shows the same thing (Dec 15, keep the page simple) */
  function chip(j){var old=document.getElementById('slpts-c');if(old)old.remove();return;
    var out=document.getElementById('slmc-out');if(!out||!j||!(j.points>0)){if(old)old.remove();return;}
    var w=out.querySelector('.where');if(!w)return;
    var h=ico(j.level,22)+' '+j.points+' pts · '+E(j.level)+'<i>ⓘ</i>';
    if(old){old.innerHTML=h;return;}
    var s=document.createElement('button');s.type='button';s.id='slpts-c';s.innerHTML=h;s.title='Your report points: tap for details';s.setAttribute('aria-label','Your report points. Tap for details');
    s.addEventListener('click',function(){var l=fromLast(last());panel(l||j);ev('points_panel_open',{from:'chip'});get(false).then(function(x){if(x&&document.getElementById('slpts-m'))panel(x);});});
    var bm=document.getElementById('slbm-top');if(bm&&bm.parentNode===w.parentNode)bm.parentNode.insertBefore(s,bm.nextSibling);else w.parentNode.insertBefore(s,w.nextSibling);}

  /* level strip above "How's your beach tonight?" (#slbt): who you are, how far to the next level, and your recent points */
  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function md(d){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d||'');return m?MON[+m[2]-1]+' '+(+m[3])+(m[1]!==String(new Date().getFullYear())?', '+m[1]:''):'';}
  function strip(j){var bt=document.getElementById('slbt');if(!bt||!bt.parentNode||!j)return;
    var pts=j.points||0,cur=0;LEVELS.forEach(function(l,i){if(pts>=l[0])cur=i;});var nx=LEVELS[cur+1],lvl=j.level||LEVELS[cur][1];
    var pct=nx?Math.round(100*(pts-LEVELS[cur][0])/(nx[0]-LEVELS[cur][0])):100,h;
    if(!pts)h='<span class="lv1">'+ico(lvl,24)+' '+E(lvl)+'</span><span class="hs">Send a report from your beach tonight to earn your first points <span class="go">›</span></span>';
    else{var hist=[];if(j.pointsWeek)hist.push('<b>+'+j.pointsWeek+'</b> this week');if(j.pointsMonth&&j.pointsMonth!==j.pointsWeek)hist.push('<b>'+j.pointsMonth+'</b> this month');if(j.first)hist.push('since '+md(j.first));
      h='<span class="lv1">'+ico(lvl,24)+' '+E(lvl)+' · <b>'+pts+' pts</b></span>'
       +'<span class="pg"><i><u style="width:'+Math.max(4,Math.min(100,pct))+'%"></u></i>'+(nx?(nx[0]-pts)+' to '+E(nx[1]):'Top level')+'</span>'
       +'<span class="hs">'+hist.join(' · ')+' <span class="go">›</span></span>';}
    var el=document.getElementById('slpts-s');
    if(!el){el=document.createElement('button');el.type='button';el.id='slpts-s';el.setAttribute('aria-label','Your report points and level. Tap for details');
      el.addEventListener('click',function(){var l=fromLast(last());panel(l||{points:0,level:LEVELS[0][1]});ev('points_panel_open',{from:'strip'});});
      bt.parentNode.insertBefore(el,bt);ev('points_strip_shown',{points:pts});}
    if(el.__h!==h){el.innerHTML=h;el.__h=h;}}

  /* details panel: this phone's totals, how points are earned, the levels, and what the points are for */
  function panel(j){if(!j)return;var old=document.getElementById('slpts-m');if(old)old.remove();
    var pts=j.points||0,cur=0;LEVELS.forEach(function(l,i){if(pts>=l[0])cur=i;});var nx=LEVELS[cur+1];
    var pct=nx?Math.round(100*(pts-LEVELS[cur][0])/(nx[0]-LEVELS[cur][0])):100;
    var m=document.createElement('div');m.id='slpts-m';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-label','Your SharkLeash points');
    var n=function(v){return v==null?'–':v;};
    m.innerHTML='<div class="bx"><button type="button" class="x" aria-label="Close">✕</button>'
      +'<h3>'+ico(j.level,22)+' Your SharkLeash points</h3><div class="big">'+pts+'<span>points · '+E(j.level||LEVELS[cur][1])+'</span></div>'
      +'<div class="bar"><i style="width:'+Math.max(3,Math.min(100,pct))+'%"></i></div>'
      +'<div class="nx">'+(nx?(nx[0]-pts)+' more point'+(nx[0]-pts===1?'':'s')+' to '+nx[1]:'Top level. You’re one of the anglers keeping this app honest.')+'</div>'
      +'<div class="gr"><div><b>'+n(j.reports)+'</b><small>reports</small></div><div><b>'+n(j.trips)+'</b><small>trip reports</small></div><div><b>'+n(j.nights)+'</b><small>nights</small></div><div><b>'+n(j.onSite)+'</b><small>from the beach</small></div></div>'
      +saveBox(j)
      +'<h4>How you earn points</h4><table>'
      +'<tr><td>Trip report: how’d it go (landed, lost, no bites)</td><td>+3</td></tr>'
      +'<tr><td>Water clarity, grass or bait report</td><td>+1</td></tr>'
      +'<tr><td>Rule report or catch stamp</td><td>+1</td></tr>'
      +'<tr><td>Sent from the beach itself</td><td>+1 bonus</td></tr>'
      +'<tr><td>Rating the app</td><td>0</td></tr></table>'
      +'<p class="pv">One trip report per beach per night. Updating it later (say, no bites became a blacktip) doesn’t add points.</p>'
      +'<h4>Levels</h4><div class="lv">'+LEVELS.map(function(l,i){return '<span class="'+(i===cur?'on':i<cur?'dn':'')+'">'+(i<cur?'✓ ':'')+(BADGE[l[1]]?ico(l[1],18)+' ':'')+E(l[1])+' · '+l[0]+'</span>';}).join('')+'</div>'
      +'<div class="sage"><span class="sg" style="width:64px;flex:none">'+SAGE+'</span><span>'+(cur===4?'<b style="color:#ffb020">You’re a Shark Sage.</b> The hat is yours. Keep reporting and keep the score honest.':'<b style="color:#ffb020">The Shark Sage</b> wears the hat. Reach 100 points and this badge is yours.')+'</span></div>'
      +'<h4>Why it matters</h4><p>Every report tells the SharkLeash Drop Score what’s really happening on the sand. The more anglers report, especially the nights nothing bit, the more honest the score gets at your beaches.</p>'
      +'<h4>Privacy</h4><p class="pv">🔒 Points belong to this phone’s anonymous code, not your name. '+(window.SL_APP&&/iPhone|iPad|iPod/.test(navigator.userAgent)?'Your reports stay anonymous. Your location is never sent.':'Signing in is optional: it keeps only a scrambled account code linked to your phones, never your name or email, and your reports stay anonymous. Your location is never sent.'+(j.account?'':' Without signing in, clearing this browser’s data starts the count over.'))+'</p>'
      +'</div>';
    document.body.appendChild(m);
    function close(){m.remove();document.removeEventListener('keydown',key);}
    function key(e){if(e.key==='Escape')close();}
    m.addEventListener('click',function(e){if(e.target===m||e.target.closest('.x'))close();});document.addEventListener('keydown',key);
    wireSave(m);
    var b=m.querySelector('.x');if(b)b.focus();}

  /* ---- 1.6: optional sign-in so points survive a new phone or a cleared browser ---- */
  var FB={apiKey:'AIzaSyCHaqCI_w5EJxPwN3YfsRzRSutzIO2tyaE',authDomain:'sharkleash.firebaseapp.com',projectId:'sharkleash',messagingSenderId:'651048905337',appId:'1:651048905337:web:8fe7fd5e2de7b38f2002a8'};
  var FBV='10.14.1',fbP=null;
  function fb(){if(!fbP)fbP=Promise.all([import('https://www.gstatic.com/firebasejs/'+FBV+'/firebase-app.js'),import('https://www.gstatic.com/firebasejs/'+FBV+'/firebase-auth.js')])
      .then(function(m){var app=m[0].initializeApp(FB,'slpoints');return {A:m[1],auth:m[1].getAuth(app)};}).catch(function(e){fbP=null;throw e;});return fbP;}
  var IOS_APP=!!window.SL_APP&&/iPhone|iPad|iPod/.test(navigator.userAgent);
  var APP=(function(){try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;}catch(e){return false;}})();
  var codeRow='<div class="bt"><input type="text" class="ci" placeholder="6-letter code" autocomplete="one-time-code" autocapitalize="characters" maxlength="7" aria-label="Code from your other device"><button type="button" class="cb">Link with code</button></div>';
  /* 1.10: the next step after saving points: Alerts. Shown in the "Saved to your account" box, not to phones that already
     have Alerts (the Alerts page saves sl_alerts_t). Links to /alerts with this beach picked. */
  function alertsOffer(){if(ls('sl_alerts_t'))return '';var c=window.SLMC_LAST||{},b=c.beachId||'',nm=String(c.beach||'').replace(/,\s*[A-Z]{2}$/,'');
    return '<div class="sv" style="margin:10px 0 0"><p><b>🔔 Want us to watch '+(nm?E(nm):'your beach')+' for you?</b> SharkLeash Alerts emails you when it hits the Drop Score you pick, '
      +'plus a heads-up when shark rules change nearby. $5.99/month, cancel anytime. Your points stay saved either way.</p>'
      +'<div class="bt"><a class="al" href="/alerts?'+(b?'b='+encodeURIComponent(b)+'&':'')+'utm_source=points&utm_medium=app&utm_campaign=after_signin" '
      +'style="display:inline-block;padding:10px 14px;border-radius:12px;background:linear-gradient(135deg,#ff2b2b,#ff6a00);color:#fff;font-weight:800;text-decoration:none">See Alerts →</a></div></div>';}
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#slpts-m a.al');if(a)ev('alerts_offer_click',{from:'points_saved'});},true);
  function saveBox(j){var acct=ls('sl_acct');
    if(IOS_APP)return '';
    if(j.account)return '<div class="ok">✅ <b>Saved to your account</b>'+(acct?' ('+E(acct)+')':'')+'. Your points follow you'+(j.phones>1?' · counting '+j.phones+' devices':'')+'.'
      +'<div class="sv" style="margin:10px 0 0"><p><b>Add another device</b> (like the SharkLeash app on your home screen): tap below, then type the code into the points panel on that device.</p>'
      +'<div class="bt"><button type="button" class="gc">Get a code</button></div><div class="st" role="status"></div></div>'+alertsOffer()+'</div>';
    return '<div class="sv"><h4>💾 Save your points (optional)</h4><p>Sign in once and your points and level follow you to any phone or computer, even if you clear your browser. You only do it once on each device.</p>'
      +'<p class="pv">🔒 Your name, email and fishing spots are never shown to anyone. Your reports stay anonymous, and you can keep reporting without signing in.</p>'
      +'<div class="bt"><button type="button" class="gg">Continue with Google</button></div>'
      +'<div class="bt"><input type="email" class="ei" placeholder="or your email" autocomplete="email" inputmode="email" aria-label="Your email"><button type="button" class="em">Email me a link</button></div>'
      +'<p class="pv">No Google? Type your email and we’ll send a sign-in link from noreply@sharkleash.firebaseapp.com. Not there in a minute? Check spam or junk.</p>'
      +'<p class="pv" style="margin-top:10px">'+(APP?'Using the home-screen app and Google sends you to Safari without coming back? Sign in on Safari or your computer instead, tap <b>Get a code</b> there, and type it here:':'Already signed in on another device? Get a code there and type it here:')+'</p>'+codeRow
      +'<div class="st" role="status"></div></div>';}
  function post(b){return of.call(window,POINTS_URL,{method:'POST',body:JSON.stringify(b)}).then(function(r){return r.json();});}
  function wireSave(m){var box=m.querySelector('.sv');if(!box)return;var st=box.querySelector('.st');
    function say(t,er){st.textContent=t;st.className='st'+(er?' er':'');}
    var gc=box.querySelector('.gc');if(gc)gc.addEventListener('click',function(){say('Getting a code…');
      post({action:'code',device:dev()}).then(function(j){if(j&&j.ok){st.innerHTML='Your code: <b style="font-size:22px;letter-spacing:.18em;color:#ffb020">'+E(j.code)+'</b><br>Type it into the points panel on your other device within '+(j.minutes||10)+' minutes. Works once.';st.className='st';ev('points_code_made',{});}
        else say(j&&j.error==='sign in on this device first'?'Sign in on this device first.':'Couldn’t get a code ('+(j&&j.error||'no signal')+'). Try again in a minute.',true);}).catch(function(){say('Couldn’t get a code. Check your signal and try again.',true);});});
    var cb=box.querySelector('.cb');if(cb)cb.addEventListener('click',function(){var c=(box.querySelector('.ci').value||'').trim();
      if(c.replace(/[^A-Za-z0-9]/g,'').length!==6){say('Type the 6-letter code from your other device.',true);return;}
      say('Linking…');post({action:'redeem',code:c,device:dev()}).then(function(j){
        if(j&&j.ok){ev('points_code_linked',{phones:j.phones||1});return get(true).then(function(x){if(x)panel(x);});}
        say(j&&j.error?('That didn’t work: '+j.error+'.'):'That didn’t work. Try again.',true);ev('points_code_fail',{error:j&&j.error||''});}).catch(function(){say('Couldn’t link. Check your signal and try again.',true);});});
    if(!box.querySelector('.gg'))return;
    var F=null;fb().then(function(f){F=f;}).catch(function(){}); /* load now, so the Google window opens right on the tap (phones block late pop-ups) */
    box.querySelector('.gg').addEventListener('click',function(){if(!F){say('Getting sign-in ready… tap again in a second.');fb().then(function(f){F=f;say('Ready. Tap Continue with Google.');}).catch(function(){say('Couldn’t load sign-in. Check your signal and try again.',true);});return;}
      say('Opening Google sign-in…');ev('points_signin_start',{method:'google'});
      F.A.signInWithPopup(F.auth,(function(){var g=new F.A.GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});return g;})()).then(function(r){return linkUser(r.user,'google');})
        .then(function(ok){if(!ok)say('Signed in, but saving didn’t go through. Try again in a minute.',true);})
        .catch(function(e){var c=e&&e.code||'';say(/popup-closed|cancelled/.test(c)?'Sign-in closed. Tap again when you’re ready.':/popup-blocked/.test(c)?'Your browser blocked the sign-in window. Allow pop-ups for this site, or use the email link.':'Couldn’t sign in right now. Check your signal and try again.',true);ev('points_signin_fail',{method:'google',code:c});});});
    box.querySelector('.em').addEventListener('click',function(){var em=(box.querySelector('.ei').value||'').trim();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){say('Type your email first.',true);return;}
      say('Sending…');ev('points_signin_start',{method:'email'});
      fb().then(function(f){return f.A.sendSignInLinkToEmail(f.auth,em,{url:location.origin+location.pathname+'?slsignin=1',handleCodeInApp:true});})
        .then(function(){ls('sl_signin_email',em);say('Sent! Open the email from noreply@sharkleash.firebaseapp.com on this same device and tap the link. Not in your inbox? Check spam or junk.');ev('points_signin_sent',{});})
        .catch(function(e){say('Couldn’t send the link. Check the address and try again.',true);ev('points_signin_fail',{method:'email',code:e&&e.code||''});});});}
  function maskE(e){var m=/^(.)[^@]*(@.+)$/.exec(e||'');return m?m[1]+'•••'+m[2]:'';}
  function linkUser(u,how){return u.getIdToken().then(function(t){
      return of.call(window,POINTS_URL,{method:'POST',body:JSON.stringify({action:'link',token:t,device:dev()})});})
    .then(function(r){return r.json();}).then(function(j){if(!j||!j.ok)return false;
      ls('sl_acct',j.email||maskE(u.email));ev('points_signin_done',{method:how,phones:j.phones||1});
      return get(true).then(function(x){if(x){panel(x);var t=document.getElementById('slpts-t');if(t)t.remove();}return true;});})
    .catch(function(){return false;});}
  /* coming back from the emailed link: finish signing in, tidy the address bar, show the saved points */
  function finishEmail(){var u=location.href;if(!/[?&]oobCode=/.test(u)||!/[?&]mode=signIn/.test(u))return;
    fb().then(function(f){if(!f.A.isSignInWithEmailLink(f.auth,u))return;
      var em=ls('sl_signin_email');
      function done(email){return f.A.signInWithEmailLink(f.auth,email,u).then(function(r){try{localStorage.removeItem('sl_signin_email');}catch(e){}
          try{history.replaceState(null,'',location.pathname);}catch(e){}return linkUser(r.user,'email');})
        .then(function(ok){if(!ok){var l=fromLast(last());panel(l||{points:0,level:LEVELS[0][1]});}});}
      if(em)return done(em);
      /* link opened in a different browser than the one that asked for it: ask which email it was sent to */
      var l=fromLast(last());panel(l||{points:0,level:LEVELS[0][1]});var box=document.querySelector('#slpts-m .sv');if(!box)return;
      box.querySelector('.st').textContent='Finishing sign-in: type the email the link was sent to, then tap the button.';box.querySelector('.st').className='st';
      var b=box.querySelector('.em');b.textContent='Finish sign-in';var nb=b.cloneNode(true);b.parentNode.replaceChild(nb,b);
      nb.addEventListener('click',function(){var v=(box.querySelector('.ei').value||'').trim();if(v)done(v).catch(function(){box.querySelector('.st').textContent='That link didn’t work (it may have expired). Ask for a new one.';box.querySelector('.st').className='st er';});});
    }).catch(function(){});}

  /* after any report that saves, count again (fresh) and show what it earned */
  var of=window.fetch;
  window.fetch=function(u,o){var p=of.apply(this,arguments);
    try{if(typeof u==='string'&&u.indexOf('script.google.com/macros/s/')>=0&&u.indexOf(POINTS_URL)<0&&o&&o.method==='POST'&&typeof o.body==='string'){
      var b=JSON.parse(o.body);if(b&&TYPES.test(b.type)){var before=last();
        p.then(function(r){return r.clone().json();}).then(function(j){if(j&&j.ok)setTimeout(function(){get(true).then(function(x){if(x)toast(x,before);});},1200);}).catch(function(){});}}}catch(e){}
    return p;};

  /* chip under the beach name: from this phone's last count, refreshed once per visit */
  var once=null;
  window.addEventListener('slmc:conditions',function(){setTimeout(function(){var l=last();if(l)chip(fromLast(l));
    if(!once)once=get(false).then(function(j){if(j)chip(j);});},600);});
  (function boot(n){if(!document.getElementById('slbt')){if(n<40)setTimeout(function(){boot(n+1);},250);return;}
    var l=fromLast(last());strip(l||{points:0,level:LEVELS[0][1]});if(!once)once=get(false);})(0);
  finishEmail();
  /* 1.9: ?save=1 (the link in the Alerts welcome email) opens the points panel at "Save your points" */
  if(/[?&]save=1(&|$)/.test(q))(function op(n){if(!document.getElementById('slbt')&&n<40){setTimeout(function(){op(n+1);},250);return;}
    var go=function(){var s=document.querySelector('#slpts-m .sv, #slpts-m .ok');if(s)s.scrollIntoView({block:'center'});};
    var l=fromLast(last());panel(l||{points:0,level:LEVELS[0][1]});setTimeout(go,300);ev('points_panel_open',{from:'save_link'});
    get(false).then(function(x){if(x&&document.getElementById('slpts-m')){panel(x);setTimeout(go,300);}});})(0);
  ev('points_ready',{preview:!LIVE});
})();
