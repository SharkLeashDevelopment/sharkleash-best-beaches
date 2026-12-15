/* SharkLeash Points, version 1.1 (Dec 15, 2026): points per phone after each report, no login.
   1.1: tap the points chip (or the pop-up) for a details panel; the pop-up stays 10 s.
   Loaded on the Shark Conditions page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash).
   Source of truth for points-embed.html. PREVIEW until LIVE is true: open the page once with ?points=1 (?points=0 to stop). */
(function(){
  var POINTS_URL='https://script.google.com/macros/s/AKfycbx8bkklh08F3kKbTcSJT3ZszwCBAUilCSQy65df3CHoWhB4EaUyP_kh-2gMHNfuO4dwTw/exec'; /* the SharkLeash Points web app's /exec URL */
  var LIVE=false;                              /* true = everyone sees it; false = only phones opened with ?points=1 */
  var TYPES=/^(session|clarity|grass|bait|rule|stamp)$/;
  if(window.__slPoints)return;window.__slPoints=1;
  var q=location.search,PV=false;
  try{if(/[?&]points=1(&|$)/.test(q))localStorage.setItem('sl_points','1');if(/[?&]points=0(&|$)/.test(q))localStorage.removeItem('sl_points');PV=localStorage.getItem('sl_points')==='1';}catch(e){}
  if(!(LIVE||PV)||!/^https:\/\/script\.google\.com\/macros\/s\//.test(POINTS_URL))return;
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}
  function dev(){return ls('sl_device')||'';}
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  function E(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function last(){try{return JSON.parse(ls('sl_pts')||'null');}catch(e){return null;}}
  function fromLast(l){return l?{points:l.p,reports:l.r,nights:l.n,level:l.l,trips:l.t,onSite:l.o}:null;}
  var LEVELS=[[0,'New angler'],[5,'Regular'],[15,'Beach scout'],[40,'Local expert'],[100,'Shark sage']]; /* same as the Points script */
  function get(fresh){var d=dev();if(!d)return Promise.resolve(null);
    return fetch(POINTS_URL+'?device='+encodeURIComponent(d)+(fresh?'&fresh=1':'')).then(function(r){return r.ok?r.json():null;})
      .then(function(j){if(j&&j.ok){ls('sl_pts',JSON.stringify({p:j.points,r:j.reports,n:j.nights,l:j.level,t:j.trips,o:j.onSite,at:Date.now()}));return j;}return null;}).catch(function(){return null;});}

  if(!document.getElementById('slpts-css')){var c=document.createElement('style');c.id='slpts-css';
    c.textContent='#slpts-t{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));z-index:9997;width:calc(100% - 24px);max-width:420px;box-sizing:border-box;padding:12px 16px;border-radius:16px;border:1px solid rgba(255,176,32,.6);background:linear-gradient(135deg,#1c1407,#07202c);box-shadow:0 12px 36px rgba(0,0,0,.55);color:#fff;font-family:-apple-system,Segoe UI,Arial,sans-serif}'
      +'#slpts-t b{font-size:17px;font-weight:900;color:#ffb020}#slpts-t small{display:block;margin-top:3px;font-size:12.5px;color:rgba(255,255,255,.72)}'
      +'#slpts-c{display:inline-block;margin:0 0 10px 8px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,176,32,.55);background:transparent;color:#ffb020;font:inherit;font-weight:800;font-size:13px;vertical-align:top;cursor:pointer;min-height:0}'
      +'#slpts-c i{font-style:normal;opacity:.7;margin-left:4px}#slpts-t{cursor:pointer}'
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
      +'#slpts-m .lv{display:flex;flex-wrap:wrap;gap:6px}#slpts-m .lv span{padding:5px 10px;border-radius:99px;border:1px solid rgba(255,255,255,.18);font-size:12.5px;font-weight:800;color:rgba(255,255,255,.7)}'
      +'#slpts-m .lv span.on{border-color:#ffb020;color:#fff;background:rgba(255,176,32,.16)}#slpts-m .lv span.dn{color:#7ee787;border-color:rgba(126,231,135,.4)}'
      +'#slpts-m p{margin:6px 0;font-size:13.5px;line-height:1.45;color:rgba(255,255,255,.85)}#slpts-m .pv{font-size:12px;color:rgba(255,255,255,.6)}';
    document.head.appendChild(c);}

  function toast(j,before){var old=document.getElementById('slpts-t');if(old)old.remove();
    var gain=before&&before.p!=null?j.points-before.p:null,t=document.createElement('div');t.id='slpts-t';t.setAttribute('role','status');
    t.innerHTML='<b>⭐ '+(gain>0?'+'+gain+' point'+(gain>1?'s':'')+' · ':'')+j.points+' total</b>'
      +'<small>'+E(j.level)+' · '+j.reports+' report'+(j.reports===1?'':'s')+' over '+j.nights+' night'+(j.nights===1?'':'s')+'. Tap for details.</small>';
    document.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.remove();},10000);
    t.addEventListener('click',function(){t.remove();panel(j);ev('points_panel_open',{from:'toast'});});ev('points_toast',{gain:gain==null?0:gain,points:j.points});chip(j);}

  function chip(j){var out=document.getElementById('slmc-out'),old=document.getElementById('slpts-c');
    if(!out||!j||!(j.points>0)){if(old)old.remove();return;}
    var w=out.querySelector('.where');if(!w)return;
    var h='⭐ '+j.points+' pts · '+E(j.level)+'<i>ⓘ</i>';
    if(old){old.innerHTML=h;return;}
    var s=document.createElement('button');s.type='button';s.id='slpts-c';s.innerHTML=h;s.title='Your report points: tap for details';s.setAttribute('aria-label','Your report points. Tap for details');
    s.addEventListener('click',function(){var l=fromLast(last());panel(l||j);ev('points_panel_open',{from:'chip'});get(false).then(function(x){if(x&&document.getElementById('slpts-m'))panel(x);});});
    var bm=document.getElementById('slbm-top');if(bm&&bm.parentNode===w.parentNode)bm.parentNode.insertBefore(s,bm.nextSibling);else w.parentNode.insertBefore(s,w.nextSibling);}

  /* details panel: this phone's totals, how points are earned, the levels, and what the points are for */
  function panel(j){if(!j)return;var old=document.getElementById('slpts-m');if(old)old.remove();
    var pts=j.points||0,cur=0;LEVELS.forEach(function(l,i){if(pts>=l[0])cur=i;});var nx=LEVELS[cur+1];
    var pct=nx?Math.round(100*(pts-LEVELS[cur][0])/(nx[0]-LEVELS[cur][0])):100;
    var m=document.createElement('div');m.id='slpts-m';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-label','Your SharkLeash points');
    var n=function(v){return v==null?'–':v;};
    m.innerHTML='<div class="bx"><button type="button" class="x" aria-label="Close">✕</button>'
      +'<h3>⭐ Your SharkLeash points</h3><div class="big">'+pts+'<span>points · '+E(j.level||LEVELS[cur][1])+'</span></div>'
      +'<div class="bar"><i style="width:'+Math.max(3,Math.min(100,pct))+'%"></i></div>'
      +'<div class="nx">'+(nx?(nx[0]-pts)+' more point'+(nx[0]-pts===1?'':'s')+' to '+nx[1]:'Top level. You’re one of the anglers keeping this app honest.')+'</div>'
      +'<div class="gr"><div><b>'+n(j.reports)+'</b><small>reports</small></div><div><b>'+n(j.trips)+'</b><small>trip reports</small></div><div><b>'+n(j.nights)+'</b><small>nights</small></div><div><b>'+n(j.onSite)+'</b><small>from the beach</small></div></div>'
      +'<h4>How you earn points</h4><table>'
      +'<tr><td>Trip report: how’d it go (landed, lost, no bites)</td><td>+3</td></tr>'
      +'<tr><td>Water clarity, grass or bait report</td><td>+1</td></tr>'
      +'<tr><td>Rule report or catch stamp</td><td>+1</td></tr>'
      +'<tr><td>Sent from the beach itself</td><td>+1 bonus</td></tr>'
      +'<tr><td>Rating the app</td><td>0</td></tr></table>'
      +'<p class="pv">One trip report per beach per night. Updating it later (say, no bites became a blacktip) doesn’t add points.</p>'
      +'<h4>Levels</h4><div class="lv">'+LEVELS.map(function(l,i){return '<span class="'+(i===cur?'on':i<cur?'dn':'')+'">'+(i<cur?'✓ ':'')+E(l[1])+' · '+l[0]+'</span>';}).join('')+'</div>'
      +'<h4>Why it matters</h4><p>Every report tells the SharkLeash Drop Score what’s really happening on the sand. The more anglers report, especially the nights nothing bit, the more honest the score gets at your beaches.</p>'
      +'<h4>Privacy</h4><p class="pv">🔒 Points belong to this phone’s anonymous code, not your name. No login, and your location is never sent. Clearing this browser’s data starts the count over.</p>'
      +'</div>';
    document.body.appendChild(m);
    function close(){m.remove();document.removeEventListener('keydown',key);}
    function key(e){if(e.key==='Escape')close();}
    m.addEventListener('click',function(e){if(e.target===m||e.target.closest('.x'))close();});document.addEventListener('keydown',key);
    var b=m.querySelector('.x');if(b)b.focus();}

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
  ev('points_ready',{preview:!LIVE});
})();
