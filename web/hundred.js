/* SharkLeash "Your beach just hit 100!" megaphone, version 1.0 (Dec 15, 2026)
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
    '#sl100 .mg{position:relative;display:inline-block;font-size:86px;line-height:1;margin:4px 0 8px;transform-origin:70% 60%;'+
    'animation:sl100shake .5s ease-in-out 0s 6}'+
    '#sl100 .wv{position:absolute;left:-30px;top:50%;width:44px;height:44px;margin-top:-22px;border:4px solid #6ee7ff;border-left:0;'+
    'border-top-color:transparent;border-bottom-color:transparent;border-radius:50%;opacity:0;animation:sl100wave 1s ease-out infinite}'+
    '#sl100 .wv.b{animation-delay:.33s}#sl100 .wv.c{animation-delay:.66s}'+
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
    '@keyframes sl100wave{0%{opacity:0;transform:translateX(150px) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translateX(200px) scale(1.5)}}'+
    '@keyframes sl100pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}'+
    '@media (prefers-reduced-motion:reduce){#sl100,#sl100 .mg,#sl100 .sc{animation:none}#sl100 .wv{display:none}}';

  function close(spot,how){var o=document.getElementById('sl100');if(!o)return;o.parentNode.removeChild(o);
    document.removeEventListener('keydown',onKey);ev('hundred_close',{spot:spot,how:how});}
  var curSpot='';function onKey(e){if(e.key==='Escape')close(curSpot,'esc');}

  function show(c){
    if(document.getElementById('sl100'))return;
    if(!document.getElementById('sl100-css')){var s=document.createElement('style');s.id='sl100-css';s.textContent=CSS;document.head.appendChild(s);}
    var name=String(c.beach||'your beach').replace(/,\s*[A-Z]{2}$/,'');curSpot=c.beachId||name;
    var o=document.createElement('div');o.id='sl100';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
    o.setAttribute('aria-label','Your beach just hit 100');
    o.innerHTML='<div class="bx"><div class="mg" aria-hidden="true"><span class="wv"></span><span class="wv b"></span><span class="wv c"></span>📣</div>'+
      '<h2>Your beach just hit 100!</h2>'+
      '<div class="sc">Drop Score 100</div>'+
      '<p><b>'+esc(name)+'</b> is as good as it gets tonight. Rig up and go fish.</p>'+
      '<button type="button">Let’s go 🦈</button><span class="x">Tap anywhere to close</span></div>';
    o.addEventListener('click',function(e){close(curSpot,e.target.tagName==='BUTTON'?'button':'tap');});
    document.addEventListener('keydown',onKey);
    document.body.appendChild(o);
    try{o.querySelector('button').focus({preventScroll:true});}catch(e){}
    ev('hundred_shown',{spot:curSpot});
  }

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
})();
