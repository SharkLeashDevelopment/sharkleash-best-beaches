/* SharkLeash Points, version 1 (Dec 15, 2026): points per phone after each report, no login.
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
  function get(fresh){var d=dev();if(!d)return Promise.resolve(null);
    return fetch(POINTS_URL+'?device='+encodeURIComponent(d)+(fresh?'&fresh=1':'')).then(function(r){return r.ok?r.json():null;})
      .then(function(j){if(j&&j.ok){ls('sl_pts',JSON.stringify({p:j.points,r:j.reports,n:j.nights,l:j.level,at:Date.now()}));return j;}return null;}).catch(function(){return null;});}

  if(!document.getElementById('slpts-css')){var c=document.createElement('style');c.id='slpts-css';
    c.textContent='#slpts-t{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));z-index:9997;width:calc(100% - 24px);max-width:420px;box-sizing:border-box;padding:12px 16px;border-radius:16px;border:1px solid rgba(255,176,32,.6);background:linear-gradient(135deg,#1c1407,#07202c);box-shadow:0 12px 36px rgba(0,0,0,.55);color:#fff;font-family:-apple-system,Segoe UI,Arial,sans-serif}'
      +'#slpts-t b{font-size:17px;font-weight:900;color:#ffb020}#slpts-t small{display:block;margin-top:3px;font-size:12.5px;color:rgba(255,255,255,.72)}'
      +'#slpts-c{display:inline-block;margin:0 0 10px 8px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,176,32,.55);color:#ffb020;font-weight:800;font-size:13px;vertical-align:top}';
    document.head.appendChild(c);}

  function toast(j,before){var old=document.getElementById('slpts-t');if(old)old.remove();
    var gain=before&&before.p!=null?j.points-before.p:null,t=document.createElement('div');t.id='slpts-t';t.setAttribute('role','status');
    t.innerHTML='<b>⭐ '+(gain>0?'+'+gain+' point'+(gain>1?'s':'')+' · ':'')+j.points+' total</b>'
      +'<small>'+E(j.level)+' · '+j.reports+' report'+(j.reports===1?'':'s')+' over '+j.nights+' night'+(j.nights===1?'':'s')+'. Points stay on this phone. No login, never your location.</small>';
    document.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.remove();},7000);
    t.addEventListener('click',function(){t.remove();});ev('points_toast',{gain:gain==null?0:gain,points:j.points});chip(j);}

  function chip(j){var out=document.getElementById('slmc-out'),old=document.getElementById('slpts-c');
    if(!out||!j||!(j.points>0)){if(old)old.remove();return;}
    var w=out.querySelector('.where');if(!w)return;
    var h='⭐ '+j.points+' pts · '+E(j.level);
    if(old){old.innerHTML=h;return;}
    var s=document.createElement('span');s.id='slpts-c';s.innerHTML=h;s.title='Your report points on this phone';
    var bm=document.getElementById('slbm-top');if(bm&&bm.parentNode===w.parentNode)bm.parentNode.insertBefore(s,bm.nextSibling);else w.parentNode.insertBefore(s,w.nextSibling);}

  /* after any report that saves, count again (fresh) and show what it earned */
  var of=window.fetch;
  window.fetch=function(u,o){var p=of.apply(this,arguments);
    try{if(typeof u==='string'&&u.indexOf('script.google.com/macros/s/')>=0&&u.indexOf(POINTS_URL)<0&&o&&o.method==='POST'&&typeof o.body==='string'){
      var b=JSON.parse(o.body);if(b&&TYPES.test(b.type)){var before=last();
        p.then(function(r){return r.clone().json();}).then(function(j){if(j&&j.ok)setTimeout(function(){get(true).then(function(x){if(x)toast(x,before);});},1200);}).catch(function(){});}}}catch(e){}
    return p;};

  /* chip under the beach name: from this phone's last count, refreshed once per visit */
  var once=null;
  window.addEventListener('slmc:conditions',function(){setTimeout(function(){var l=last();if(l)chip({points:l.p,level:l.l});
    if(!once)once=get(false).then(function(j){if(j)chip(j);});},600);});
  ev('points_ready',{preview:!LIVE});
})();
