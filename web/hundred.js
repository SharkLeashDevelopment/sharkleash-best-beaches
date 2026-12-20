/* SharkLeash "Your beach just hit 100!" megaphone, version 1.5 (Dec 20, 2026)
   1.5: replay for testing. Tap the "Drop Score tonight: 100" line 5 times fast and the card shows again, sound and
        all, skipping only the once-per-night rule. Works only when that beach really is at 100 (nothing faked).
        Works in the app and on the web. GA: hundred_shown gets replay:true.
   1.4.1: in the app (sound allowed without a tap) the card could already be playing when the first tap came;
        that tap re-muted and restarted it. The first-tap step now leaves a playing sound alone.
   1.4: 1.3's sound was silent on David's iPhone: phones only play sound started by a tap, and the card opens on
        its own after the beach loads. Now the visitor's first tap on the page (Pick a beach, Check my beach...)
        quietly readies the sound, muted, and the card then plays that same readied sound.
   1.3: the card plays a screaming reel drag (David's own recording, web/sl_drag.mp3, same commit as this file).
        It stops when the card closes. If the browser blocks sound (no recent tap), the card shows silently.
   1.2: the Top 5 cards and the See-all table (#slbb, its own Webflow embed) printed the uncapped tie-break number
        (Naples 105). They now show 100 max like the rest of the app; the order still uses the full number, so a
        front or high tide still breaks ties at the top. Their intro line no longer says scores can go past 100.
   1.1: the megaphone is a drawn picture instead of the 📣 emoji. iPhones draw that emoji facing left, so the sound
        waves came out of the handle end. The drawing faces right on every phone, with the waves out of the bell.
   When the beach someone opens on the Shark Conditions page has a Drop Score of 100 tonight, a big arcade-style
   megaphone pops up: "YOUR BEACH JUST HIT 100! Go fish." Tap anywhere (or the button) to close it.
   - Shows once per beach per night on this phone (localStorage sl_100 holds "beach|night"; nights run noon to noon).
   - Skips the quiet background map sync (fromMapSync), so it only fires for a beach the visitor actually opened.
   - Respects "reduce motion": no shaking or pulsing, same message.
   - GA events: hundred_shown {spot}, hundred_close {spot, how}.
   - Test on one phone without waiting for a 100: localStorage.setItem('sl_100_test','1') then open any beach.
   Loaded on the Shark Conditions page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash). */
(function(){
  if(window.__sl100)return;window.__sl100=1;
  function pad(n){return ('0'+n).slice(-2);}
  function nightKey(t){var d=new Date(t-12*3600e3);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  function get(k){try{return localStorage.getItem(k);}catch(e){return null;}}
  function set(k,v){try{localStorage.setItem(k,v);}catch(e){}}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

  var CSS='#sl100{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;'+
    'background:rgba(8,12,16,.82);font-family:-apple-system,Segoe UI,Arial,sans-serif;animation:sl100in .25s ease-out}'+
    '#sl100 .bx{position:relative;max-width:360px;width:100%;text-align:center;background:#1d2328;border:3px solid #ffb020;'+
    'border-radius:18px;padding:26px 20px 22px;box-shadow:0 0 0 4px rgba(255,176,32,.18),0 0 40px rgba(255,176,32,.35);color:#eef2f5}'+
    '#sl100 .mg{display:block;width:150px;height:110px;margin:0 auto 8px;transform-origin:30% 60%;'+
    'animation:sl100shake .5s ease-in-out 0s 6}'+
    '#sl100 .wv{fill:none;stroke:#6ee7ff;stroke-width:6;stroke-linecap:round;opacity:0;animation:sl100wave 1s ease-out infinite}'+
    '#sl100 .wv.b{animation-delay:.2s}#sl100 .wv.c{animation-delay:.4s}'+
    '#sl100 h2{margin:0 0 6px;font-size:28px;line-height:1.1;font-weight:900;letter-spacing:.5px;color:#ffb020;'+
    'text-shadow:0 2px 0 #c8303a;text-transform:uppercase}'+
    '#sl100 .sc{display:inline-block;margin:6px 0 10px;padding:4px 14px;border-radius:999px;background:#7ee787;color:#0b1a0d;'+
    'font-weight:900;font-size:20px;animation:sl100pulse 1s ease-in-out infinite}'+
    '#sl100 p{margin:0 0 16px;font-size:16px;line-height:1.4;color:#d8dde2}#sl100 p b{color:#fff}'+
    '#sl100 button{appearance:none;font:inherit;border:0;border-radius:12px;background:#ffb020;color:#1d2328;font-weight:900;font-size:18px;'+
    'padding:13px 22px;width:100%;cursor:pointer;box-shadow:0 4px 0 #b56f00}'+
    '#sl100 button:active{transform:translateY(2px);box-shadow:0 2px 0 #b56f00}'+
    '#sl100 .x{display:block;margin-top:10px;font-size:13px;color:#8d969d}'+
    '@keyframes sl100in{from{opacity:0}to{opacity:1}}'+
    '@keyframes sl100shake{0%,100%{transform:rotate(0) scale(1)}25%{transform:rotate(-12deg) scale(1.08)}75%{transform:rotate(10deg) scale(1.08)}}'+
    '@keyframes sl100wave{0%{opacity:0}25%{opacity:1}100%{opacity:0}}'+
    '@keyframes sl100pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}'+
    '@media (prefers-reduced-motion:reduce){#sl100,#sl100 .mg,#sl100 .sc{animation:none}#sl100 .wv{display:none}}';

  function close(spot,how){var o=document.getElementById('sl100');if(!o)return;o.parentNode.removeChild(o);hush();
    document.removeEventListener('keydown',onKey);ev('hundred_close',{spot:spot,how:how});}
  var curSpot='';function onKey(e){if(e.key==='Escape')close(curSpot,'esc');}

  function show(c){
    if(document.getElementById('sl100'))return;
    if(!document.getElementById('sl100-css')){var s=document.createElement('style');s.id='sl100-css';s.textContent=CSS;document.head.appendChild(s);}
    var name=String(c.beach||'your beach').replace(/,\s*[A-Z]{2}$/,'');curSpot=c.beachId||name;
    var o=document.createElement('div');o.id='sl100';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
    o.setAttribute('aria-label','Your beach just hit 100');
    o.innerHTML='<div class="bx"><svg class="mg" viewBox="0 0 150 110" aria-hidden="true">'+
      '<path d="M40 70 L46 92 Q47 96 51 96 L60 96 Q63 96 62 92 L57 70 Z" fill="#9fb3bd"/>'+
      '<rect x="8" y="40" width="22" height="30" rx="5" fill="#c8303a"/>'+
      '<path d="M28 40 L92 12 L92 98 L28 70 Z" fill="#f0483e"/>'+
      '<path d="M28 46 L92 22 L92 32 L28 52 Z" fill="#ff8a3d" opacity=".7"/>'+
      '<ellipse cx="92" cy="55" rx="11" ry="43" fill="#2b6f80" stroke="#b9e6f0" stroke-width="5"/>'+
      '<path class="wv" d="M112 38 Q120 55 112 72"/><path class="wv b" d="M124 26 Q137 55 124 84"/>'+
      '<path class="wv c" d="M136 14 Q154 55 136 96"/></svg>'+
      '<h2>Your beach just hit 100!</h2>'+
      '<div class="sc">Drop Score 100</div>'+
      '<p><b>'+esc(name)+'</b> is as good as it gets tonight. Rig up and go fish.</p>'+
      '<button type="button">Let’s go 🦈</button><span class="x">Tap anywhere to close</span></div>';
    o.addEventListener('click',function(e){close(curSpot,e.target.tagName==='BUTTON'?'button':'tap');});
    document.addEventListener('keydown',onKey);
    document.body.appendChild(o);
    try{o.querySelector('button').focus({preventScroll:true});}catch(e){}
    ev('hundred_shown',{spot:curSpot,replay:!!c.replay});
    drag();
  }

  /* 1.3: the reel drag. The file sits next to this script on jsDelivr (same pinned commit). */
  var SND=null,SRC=(function(){try{var s=document.currentScript&&document.currentScript.src;return s?s.replace(/hundred\.js(\?.*)?$/,'sl_drag.mp3'):'';}catch(e){return '';}})();
  var READY=false;
  function ready(){if(READY||!SRC)return;READY=true;
    if(document.getElementById('sl100')||(SND&&!SND.paused))return; /* already playing (app): leave it alone */ /* runs inside the visitor's first tap, so the phone allows this sound later */
    try{SND=SND||new Audio(SRC);SND.preload='auto';SND.muted=true;var p=SND.play();
      var done=function(){try{if(!document.getElementById('sl100')){SND.pause();SND.currentTime=0;}SND.muted=false;}catch(e){}};
      if(p&&p.then)p.then(done,function(){READY=false;try{SND.muted=false;}catch(e){}});else done();}catch(e){READY=false;}}
  ['touchend','click','keydown'].forEach(function(t){document.addEventListener(t,ready,true);});
  function drag(){if(!SRC)return;try{SND=SND||new Audio(SRC);SND.muted=false;SND.volume=0.9;try{SND.currentTime=0;}catch(e){}var p=SND.play();
    if(p&&p.then)p.then(function(){ev('hundred_sound',{played:true,ready:READY});},function(){ev('hundred_sound',{played:false,ready:READY});});}catch(e){}}
  function hush(){try{if(SND){SND.pause();SND.currentTime=0;}}catch(e){}}

  /* 1.5: 5 fast taps on the "Drop Score tonight" line replay the card (real 100s only) */
  var taps=[];
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest&&e.target.closest('.sldsl');if(!t)return;
    var now=Date.now();taps=taps.filter(function(x){return now-x<3000;});taps.push(now);
    if(taps.length<5)return;taps=[];
    var c=window.SLMC_LAST;if(!c||!c.beach||!(typeof c.ds==='number'&&c.ds>=100))return;
    close(curSpot,'replay');
    var r={};for(var k in c)r[k]=c[k];r.replay=true;show(r);
  });

  function check(){
    var c=window.SLMC_LAST;if(!c||!c.beach||c.fromMapSync)return;
    var test=get('sl_100_test')==='1';
    if(!test&&!(typeof c.ds==='number'&&c.ds>=100))return;
    var key=c.beach+'|'+nightKey(Date.now());
    if(!test&&get('sl_100')===key)return;
    if(!test)set('sl_100',key);
    show(c);
  }
  window.addEventListener('slmc:conditions',function(){setTimeout(check,900);});
  if(window.SLMC_LAST)setTimeout(check,900);
  /* 1.2: Top 5 (#slbb) shows 100 max */
  function cap100(){var root=document.getElementById('slbb');if(!root)return;
    var sub=root.querySelector('.sub');if(sub&&sub.innerHTML.indexOf('can push it past 100')>=0)
      sub.innerHTML=sub.innerHTML.replace('a front coming or a high tide in the window can push it past 100.','a front coming or a high tide in the window breaks ties at the top.');
    var fix=function(n){if(n&&n.nodeType===3){var m=/^(\s*)(\d{3,})(\s*)$/.exec(n.nodeValue);if(m&&+m[2]>100)n.nodeValue=m[1]+'100'+m[3];}};
    root.querySelectorAll('.sc').forEach(function(e){fix(e.firstChild);});
    root.querySelectorAll('#slbb-all tbody tr td:nth-child(2) b').forEach(function(e){fix(e.firstChild);});
    var t=document.getElementById('slbb-post');if(t&&/\((1\d\d)\)/.test(t.value))t.value=t.value.replace(/\((\d{3})\):/g,function(a,n){return +n>100?'(100):':a;});}
  var capT=null;function capSoon(){clearTimeout(capT);capT=setTimeout(cap100,60);}
  function capWatch(){var r=document.getElementById('slbb');if(!r){if(document.readyState!=='complete')setTimeout(capWatch,600);return;}
    cap100();if(window.MutationObserver)new MutationObserver(capSoon).observe(r,{childList:true,subtree:true,characterData:true});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',capWatch);else capWatch();
})();
