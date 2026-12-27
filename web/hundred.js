/* SharkLeash "Your beach just hit 100!" megaphone, version 1.6.3 (Dec 27, 2026)
   1.6.3: Answer always plays the drag from the start on a brand new player (a call or another app can leave the old one dead on iPhone; 1.6.2 was
        never put on the live page). The blue box around Answer only shows for keyboard users, as a ring on the green circle.
   1.6.2: Answer restarts the drag if it isn't actually playing (David's recording: it cut out after 0.5 s and Answer stayed silent).
   1.6.1: stays quiet when the phone's "Reel drag sound" switch (push.js) is off.
   1.6: "Sharks are calling": the card looks like an incoming call (Answer / Decline). Answer plays the drag if the
        browser held it back, then shows the details. GA: hundred_answer {spot, rang}; hundred_close how=decline/end/button.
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

  /* 1.6 (Dec 20, 2026, David): the card looks like an incoming call, "Sharks are calling". Our own design, not a copy
     of the phone's call screen. The drag rings when the card opens (always in the app; on the web only after a tap).
     Answer plays it if it was blocked (that tap counts), then shows the details. Decline closes. */
  var PH='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z"/></svg>';
  var CSS='#sl100{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:space-between;'+
    'padding:max(9vh,48px) 24px max(7vh,40px);text-align:center;color:#fff;font-family:-apple-system,Segoe UI,Arial,sans-serif;'+
    'background:linear-gradient(180deg,#04111a 0%,#0a2636 55%,#0f3d52 100%);animation:sl100in .25s ease-out}'+
    '#sl100 .top{display:flex;flex-direction:column;align-items:center;gap:6px}'+
    '#sl100 .lb{font-size:13px;letter-spacing:3px;text-transform:uppercase;color:rgba(110,231,255,.75);font-weight:700}'+
    '#sl100 h2{margin:6px 0 0;font-size:34px;line-height:1.1;font-weight:800;letter-spacing:.2px}'+
    '#sl100 .sb{font-size:18px;color:#c9d6de;max-width:320px;line-height:1.35}'+
    '#sl100 .sc{display:inline-block;margin-top:8px;padding:5px 14px;border-radius:999px;background:#ffb020;color:#1d2328;font-weight:900;font-size:17px}'+
    '#sl100 .av{position:relative;width:132px;height:132px;border-radius:50%;display:flex;align-items:center;justify-content:center;'+
    'font-size:70px;background:radial-gradient(circle at 35% 30%,#1d5a73,#0b2a3a);box-shadow:0 0 0 3px rgba(110,231,255,.35)}'+
    '#sl100 .av:before,#sl100 .av:after{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid rgba(110,231,255,.55);animation:sl100ring 1.8s ease-out infinite}'+
    '#sl100 .av:after{animation-delay:.9s}'+
    '#sl100 .bt{display:flex;justify-content:space-around;width:100%;max-width:340px}'+
    '#sl100 .bt button{appearance:none;border:0;background:none;color:#fff;font:inherit;font-size:15px;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;padding:0}'+
    '#sl100 .bt i{width:74px;height:74px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.35)}'+
    '#sl100 .bt i svg{width:34px;height:34px}'+
    '#sl100 .no i{background:#e5484d}#sl100 .no i svg{transform:rotate(135deg)}'+
    '#sl100 .ok i{background:#30a46c;animation:sl100bob 1.1s ease-in-out infinite}'+
    '#sl100 .bt button:focus,#sl100 .bt button:focus-visible{outline:none}#sl100.kb .bt button:focus i,#sl100.kb .bt button.go:focus,#sl100.kb .bt button.end:focus{outline:3px solid #6ee7ff;outline-offset:4px}'+
    '#sl100 .bt .go{appearance:none;border:0;border-radius:14px;background:#ffb020;color:#1d2328;font:inherit;font-weight:900;font-size:19px;'+
    'padding:15px 22px;width:100%;max-width:340px;cursor:pointer;box-shadow:0 4px 0 #b56f00}'+
    '#sl100 .bt .end{appearance:none;border:0;background:none;color:#ff8a8e;font:inherit;font-size:15px;margin-top:14px;cursor:pointer}'+
    '@keyframes sl100in{from{opacity:0}to{opacity:1}}'+
    '@keyframes sl100ring{0%{transform:scale(1);opacity:.9}100%{transform:scale(1.55);opacity:0}}'+
    '@keyframes sl100bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}'+
    '@media (prefers-reduced-motion:reduce){#sl100,#sl100 .ok i,#sl100 .av:before,#sl100 .av:after{animation:none}}';

  function close(spot,how){var o=document.getElementById('sl100');if(!o)return;o.parentNode.removeChild(o);hush();
    try{if(navigator.vibrate)navigator.vibrate(0);}catch(e){}
    document.removeEventListener('keydown',onKey);ev('hundred_close',{spot:spot,how:how});}
  var curSpot='';function onKey(e){var k=document.getElementById('sl100');if(k)k.classList.add('kb');if(e.key==='Escape')close(curSpot,'esc');}

  function show(c){
    if(document.getElementById('sl100'))return;
    if(!document.getElementById('sl100-css')){var s=document.createElement('style');s.id='sl100-css';s.textContent=CSS;document.head.appendChild(s);}
    var name=String(c.beach||'your beach').replace(/,\s*[A-Z]{2}$/,'');curSpot=c.beachId||name;
    var o=document.createElement('div');o.id='sl100';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
    o.setAttribute('aria-label','Sharks are calling: '+name+' hit 100');
    o.innerHTML='<div class="top"><div class="lb">SharkLeash · incoming</div><h2>Sharks are calling</h2>'+
      '<div class="sb">'+esc(name)+' hit 100 tonight</div><span class="sc">Drop Score 100</span></div>'+
      '<div class="av" aria-hidden="true">🦈</div>'+
      '<div class="bt"><button type="button" class="no"><i>'+PH+'</i>Decline</button>'+
      '<button type="button" class="ok"><i>'+PH+'</i>Answer</button></div>';
    o.querySelector('.no').addEventListener('click',function(){close(curSpot,'decline');});
    o.querySelector('.ok').addEventListener('click',function(){
      hush();SND=null;drag(); /* this tap is allowed to make sound: always a fresh player, from the start */
      var t0=Date.now(),lb=o.querySelector('.lb');
      lb.textContent='SharkLeash · 0:00';var tm=setInterval(function(){if(!o.isConnected){clearInterval(tm);return;}
        var n=Math.floor((Date.now()-t0)/1000);lb.textContent='SharkLeash · '+Math.floor(n/60)+':'+pad(n%60);},1000);
      o.querySelector('h2').textContent=name;
      o.querySelector('.sb').textContent='As good as it gets tonight. Rig up and go fish.';
      var bt=o.querySelector('.bt');bt.outerHTML='<div class="bt" style="flex-direction:column;align-items:center">'+
        '<button type="button" class="go">Let’s go 🦈</button><button type="button" class="end">End call</button></div>';
      o.querySelector('.go').addEventListener('click',function(){close(curSpot,'button');});
      o.querySelector('.end').addEventListener('click',function(){close(curSpot,'end');});
      ev('hundred_answer',{spot:curSpot,rang:ON});
    });
    document.addEventListener('keydown',onKey);
    document.body.appendChild(o);
    try{o.querySelector('.ok').focus({preventScroll:true});}catch(e){}
    try{if(navigator.vibrate)navigator.vibrate([400,200,400,200,400,200,400]);}catch(e){}
    ev('hundred_shown',{spot:curSpot,replay:!!c.replay});
    drag();
  }

  /* 1.3: the reel drag. The file sits next to this script on jsDelivr (same pinned commit). */
  var SND=null,SRC=(function(){try{var s=document.currentScript&&document.currentScript.src;return s?s.replace(/hundred\.js(\?.*)?$/,'sl_drag.mp3'):'';}catch(e){return '';}})();
  var READY=false,ON=false;
  function ready(){if(READY||!SRC)return;READY=true;
    if(document.getElementById('sl100')||(SND&&!SND.paused))return; /* already playing (app): leave it alone */ /* runs inside the visitor's first tap, so the phone allows this sound later */
    try{SND=SND||new Audio(SRC);SND.preload='auto';SND.muted=true;var p=SND.play();
      var done=function(){try{if(!document.getElementById('sl100')){SND.pause();SND.currentTime=0;}SND.muted=false;}catch(e){}};
      if(p&&p.then)p.then(done,function(){READY=false;try{SND.muted=false;}catch(e){}});else done();}catch(e){READY=false;}}
  ['touchend','click','keydown'].forEach(function(t){document.addEventListener(t,ready,true);});
  function drag(){if(!SRC||get('sl_push_drag')==='0')return; /* 1.6.1: phone alerts' reel drag switch is off */try{SND=SND||new Audio(SRC);SND.muted=false;SND.volume=0.9;try{SND.currentTime=0;}catch(e){}var p=SND.play();
    if(p&&p.then)p.then(function(){ON=true;ev('hundred_sound',{played:true,ready:READY});},function(){ev('hundred_sound',{played:false,ready:READY});});}catch(e){}}
  function hush(){ON=false;try{if(SND){SND.pause();SND.currentTime=0;}}catch(e){}}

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
