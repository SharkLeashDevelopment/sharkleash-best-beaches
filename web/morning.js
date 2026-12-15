/* SharkLeash trip box tweaks (morning trip reports), version 1.2 (Dec 15, 2026)
   1.2: works with the new hosted trip box (web/hold.js): re-attaches when it fires "slhold:ready", and swaps in last
        night's conditions for its first report of the night too (it always sends night_of, so it's marked src:'box').
        Updates to a report already sent are left alone: the Sheet keeps the first report's conditions.
   1.1: the trip box ("How'd it go?") moves up, right under "How's your beach tonight?" (#slbt), instead of near the
        bottom of the page under every state's laws. Its whole Webflow embed block is moved, so nothing inside it changes.
   From 3 AM to noon, someone answering the trip box ("How'd it go?") is almost always reporting on LAST night.
   The report already lands on last night (nights run noon to noon), but the box said "tonight" and saved the
   conditions on screen right now: this morning's wind, surf and Drop Score next to a night trip.
   This add-on, in the morning only:
   1. changes "tonight" to "last night" in the trip box (#slhold);
   2. before a trip report is sent, swaps in last night's conditions for that beach:
      first this phone's own snapshot from last night (sl_lastcheck, same beach and night), else the night's row in
      the Drop Score history (data/past/<beach id>.json: score, wind, direction, surf, water temp). Anything it can't
      fill for last night is sent as "none", never this morning's value. Clarity and current aren't in the history,
      so they're only kept from the phone's own snapshot.
   Reports that already say which night they're about (the next-visit "How'd it go last night?" question) are left alone.
   Loaded on the Shark Conditions page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash). */
(function(){
  if(window.__slMorning)return;window.__slMorning=1;
  var PAST='https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-best-beaches/main/data/past/';
  function pad(n){return ('0'+n).slice(-2);}
  function nightKey(t){var d=new Date(t-12*3600e3);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function morning(){var h=new Date().getHours();return h>=3&&h<12;}
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  var cache={};
  function load(id){if(!id||cache[id])return;cache[id]={wait:true};
    fetch(PAST+encodeURIComponent(id)+'.json').then(function(r){return r.ok?r.json():null;})
      .then(function(j){cache[id]=j&&j.days?{f:j.fields||['score','wind_mph','wind_dir','waves_ft','water_f','high_tide_in_window'],days:j.days}:{none:true};})
      .catch(function(){delete cache[id];});}
  function prep(){if(!morning())return;var c=window.SLMC_LAST||{};load(c.beachId);}
  window.addEventListener('slmc:conditions',function(){setTimeout(prep,300);});prep();

  /* last night's conditions for a beach, or null */
  function lastNight(beach,id){var n=nightKey(Date.now()),out=null;
    try{var L=JSON.parse(localStorage.getItem('sl_lastcheck')||'null');
      if(L&&L.b===beach&&L.n===n)out={src:'phone',drop_score:L.ds,clarity:L.cl,water_f:L.wt,waves_ft:L.wv,wind:L.wind,wind_dir:L.dir};}catch(e){}
    if(out)return out;
    var P=id&&cache[id];if(!P||!P.days)return null;var r=P.days[n];if(!Array.isArray(r))return null;
    var g=function(k){var i=P.f.indexOf(k);return i<0?null:r[i];};
    var w=g('wind_mph'),v=g('waves_ft');
    return {src:'history',drop_score:g('score'),water_f:g('water_f'),waves_ft:v==null?null:Math.round(v*2)/2,wind:w==null?null:Math.round(w)+' mph',wind_dir:g('wind_dir')};}

  /* swap the conditions in a morning trip report */
  var of=window.fetch;
  window.fetch=function(u,o){
    try{if(morning()&&typeof u==='string'&&u.indexOf('script.google.com/macros/s/')>=0&&o&&o.method==='POST'&&typeof o.body==='string'){
      var b=JSON.parse(o.body);
      if(b&&b.type==='session'&&b.f&&!b.update&&(!b.night_of||b.src==='box')){
        var c=window.SLMC_LAST||{},id=c.beach===b.beach?c.beachId:null,k=lastNight(b.beach,id),f=b.f;
        ['drop_score','water_f','waves_ft','wind','wind_dir'].forEach(function(x){f[x]=k&&k[x]!=null&&k[x]!==''?k[x]:'none';});
        f.clarity=k&&k.src==='phone'&&k.clarity?k.clarity:'none';
        f.current='none';
        b.night_of=nightKey(Date.now());
        o=Object.assign({},o,{body:JSON.stringify(b)});
        ev('trip_morning_conditions',{src:k?k.src:'none'});}}}catch(e){}
    return of.call(this,u,o);};

  /* words: "tonight" -> "last night" inside the trip box, mornings only */
  function fix(node){if(!morning())return;var box=document.getElementById('slhold');if(!box)return;
    var w=document.createTreeWalker(node||box,NodeFilter.SHOW_TEXT,null),t,ch=[];
    while((t=w.nextNode()))if(/\btonight/i.test(t.nodeValue))ch.push(t);
    ch.forEach(function(x){x.nodeValue=x.nodeValue.replace(/\b(T|t)onight(['’]s)?/g,function(m,a,s){return (a==='T'?'Last night':'last night')+(s||'');});});}
  /* 1.1: move the trip box's embed block right under the "How's your beach tonight?" block */
  function moveUp(){try{var h=document.getElementById('slhold'),bt=document.getElementById('slbt');if(!h||!bt||h.__moved)return;
    var hw=h.parentElement&&h.parentElement.classList.contains('w-embed')?h.parentElement:h,bw=bt.parentElement&&bt.parentElement.classList.contains('w-embed')?bt.parentElement:bt;
    if(hw.contains(bt)||bw.contains(h))return;bw.parentNode.insertBefore(hw,bw.nextSibling);h.__moved=1;}catch(e){}}
  var mo=null;
  function attach(box){if(!box)return;moveUp();fix(box);
    if('MutationObserver' in window){if(mo)mo.disconnect();mo=new MutationObserver(function(){fix(box);});mo.observe(box,{childList:true,subtree:true,characterData:true});}}
  /* 1.2: the hosted trip box replaces the old one; attach to the new one */
  window.addEventListener('slhold:ready',function(){attach(document.getElementById('slhold'));});
  (function boot(n){var box=document.getElementById('slhold');
    if((!box||!document.getElementById('slbt'))&&n<60){setTimeout(function(){boot(n+1);},250);return;}
    attach(box);})(0);
})();
