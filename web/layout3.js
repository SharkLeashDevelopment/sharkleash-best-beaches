/* SharkLeash conditions page: simpler layout, version 1.3 (Dec 15, 2026)
   1.3: the laws map section gets shorter on phones. In the state rules panel, the top stays (state, drone rule, permit
        line, Gear up button); the full rules list, official sources, last-verified date and coast-wide basics fold into
        "📜 Full <state> rules: permit, gear, limits, sources". Under the map, the beach card keeps conditions, the sharks
        you could hook and the bait running; the bait-catching rules, sharks out of season and the map key fold into
        "More: bait rules, sharks out of season, map key". Both re-fold when the state or beach changes; one you opened
        stays open. Everything stays on the page (search engines still read it).
   1.2: the "🔴 Night" button (red screen for night vision) reads "🔴 Red light", so it isn't mistaken for a time setting.
   1.1: Drop Assist starts at 2 lines (not 1) for anyone who hasn't picked a number yet, so the top-down spread
        picture shows. Someone who already picked 1, 3 or 4 keeps their choice.
   Works next to the existing layout embed (v2, SL_LAYOUT), which still orders the results.
   1. One pinned bar: the "Updated · Get SharkLeash · Night · Refresh" bar (#slrf) no longer follows you down the page.
      It stays at the top where it sits; the site menu is the only thing pinned.
   2. One beach picker: the second picker inside the conditions (List / Map tabs, state and beach dropdowns) folds into
      "Change beach (list or map)". The big "Check where I am / Pick a beach" box at the top is the picker; tapping
      "Pick a beach" opens the fold. My beaches stays visible.
   3. "More for this beach": the extras under the results (beach mode, past years, share and copy buttons, the data
      sources note) fold into one tap-to-open section. Reports (water, grass, bait), the rules and the alerts stay out.
   Loaded on the Shark Conditions page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash). */
(function(){
  if(window.__slLayout3)return;window.__slLayout3=1;
  var $=function(i){return document.getElementById(i);};
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  var SUM='cursor:pointer;padding:13px 16px;margin:10px 0;border-radius:14px;border:1px solid rgba(110,231,255,.4);background:rgba(110,231,255,.07);color:#fff;font:800 15px -apple-system,Segoe UI,Arial,sans-serif;list-style-position:inside';
  function fold(id,label){var d=$(id);if(d)return d;d=document.createElement('details');d.id=id;var s=document.createElement('summary');s.textContent=label;s.style.cssText=SUM;d.appendChild(s);
    d.addEventListener('toggle',function(){if(d.open)ev('layout_fold_open',{fold:id});});return d;}

  /* 1. the second pinned bar stays put */
  if(!$('sll3-css')){var c=document.createElement('style');c.id='sll3-css';
    c.textContent='#slrf.fl{position:static!important;top:auto!important;left:auto!important;right:auto!important;transform:none!important;box-shadow:none!important;width:auto!important}'
      +'#slrf.fl #slrf-up{display:none!important}'; /* its back-to-top button only makes sense while the bar floats */
    document.head.appendChild(c);}

  /* 2. one beach picker */
  function picker(){var mc=$('slmc'),ctl=mc&&mc.querySelector('.ctl');if(!ctl)return;
    var d=fold('sll3-pick','🔎 Change beach (list or map)');
    var parts=[mc.querySelector('.sltabs'),ctl,$('slmc-mapslot')].filter(Boolean);
    if(!d.parentNode)parts[0].parentNode.insertBefore(d,parts[0]);
    parts.forEach(function(p){if(p.parentNode!==d)d.appendChild(p);});
    /* first visit with no beach loaded yet: open */
    if(!(window.SLMC_LAST&&window.SLMC_LAST.beach)&&!d.__seen){d.open=true;}d.__seen=1;}
  /* "Pick a beach" (top box), and anything that scrolls to the picker, opens it */
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button,a');if(!b)return;
    if(/pick a beach|change beach|pick a state/i.test(b.textContent||'')){var d=$('sll3-pick');if(d&&!d.contains(b))d.open=true;}},true);

  /* 3. More for this beach */
  var MORE=['slbm-top','sllay-past','slshare','sl-tt-copy','sl-grp-copy','slbmb'];
  function more(){var out=$('slmc-out'),mc=$('slmc');if(!out||!mc)return;
    var d=fold('sll3-more','➕ More for this beach: past years, share, beach mode');
    var items=MORE.map($).filter(Boolean),foot=mc.querySelector(':scope > p.foot')||d.querySelector(':scope > p.foot');if(foot)items.push(foot);
    if(!items.length)return;
    /* the fold sits right after the results block */
    if(d.parentNode!==mc||d.previousElementSibling!==out)mc.insertBefore(d,out.nextSibling);
    /* always in the same order: beach mode, past years, share, copy buttons, sources */
    var cur=[].slice.call(d.children,1);if(cur.length!==items.length||items.some(function(e,i){return cur[i]!==e;}))items.forEach(function(e){d.appendChild(e);});}

  /* 1.1: Drop Assist "lines" default 2 when this phone never picked one (the embed saves a pick as sldrop_lines) */
  (function lines(n){var s=$('sldrop-lines');if(!s){if(n<80)setTimeout(function(){lines(n+1);},250);return;}
    try{if(localStorage.getItem('sldrop_lines')!==null||s.value!=='1')return;}catch(e){return;}
    s.value='2';try{s.dispatchEvent(new Event('change',{bubbles:true}));}catch(e){}ev('drop_lines_default',{lines:2});})(0);

  /* 1.2: "Night" -> "Red light" on the red-screen button; the page's own script rewrites the label on each tap, so keep watching */
  (function red(n){var b=$('slrf-night');if(!b){if(n<80)setTimeout(function(){red(n+1);},250);return;}
    var fix=function(){if(/\bNight\b/.test(b.textContent))b.textContent=b.textContent.replace(/\bNight\b/,'Red light');
      if(!b.title)b.title='Turns the screen red to save your night vision';};
    fix();if('MutationObserver' in window)new MutationObserver(fix).observe(b,{childList:true,characterData:true,subtree:true});})(0);

  /* 1.3: laws panel + map beach card folds */
  var openRules=false,openInfo=false;
  function rules(){var p=$('slm-panel');if(!p)return;var h2=p.querySelector('h2'),st=h2?h2.textContent.trim():'';
    var parts=[p.querySelector(':scope > dl'),p.querySelector(':scope > .src'),p.querySelector(':scope > .meta'),p.querySelector(':scope > .uni')].filter(Boolean);
    if(!parts.length)return;var d=$('sll3-rules');
    if(d&&d.parentNode===p&&parts.every(function(x){return x.parentNode===d;}))return;
    if(!d){d=fold('sll3-rules','');d.open=openRules;d.addEventListener('toggle',function(){openRules=d.open;});}
    d.querySelector('summary').textContent='📜 Full '+(st?st.charAt(0)+st.slice(1).toLowerCase():'state')+' rules: permit, gear, limits, sources';
    var first=parts.filter(function(x){return x.parentNode===p;})[0];p.insertBefore(d,first||null);
    parts.forEach(function(x){d.appendChild(x);});
    var cta=p.querySelector(':scope > .cta');if(cta)p.insertBefore(cta,d); /* "Gear up" stays visible, above the fold */}
  function info(){var b=$('slsw-info');if(!b)return;
    var parts=[].filter.call(b.children,function(c){var t=(c.textContent||'').trim();
      return c.tagName==='SMALL'||/^(Catching bait in|Gone for the season|Not in yet)/.test(t);});
    if(!parts.length)return;var d=$('sll3-info');
    if(d&&d.parentNode===b&&parts.every(function(x){return x.parentNode===d;})&&b.lastElementChild===d)return;
    if(!d){d=fold('sll3-info','More: bait rules, sharks out of season, map key');d.open=openInfo;d.addEventListener('toggle',function(){openInfo=d.open;});}
    b.appendChild(d);parts.forEach(function(x){d.appendChild(x);});}
  var lbusy=false;
  function laws(){if(lbusy)return;lbusy=true;try{rules();info();}catch(e){}lbusy=false;}
  (function lboot(n){var p=$('slm-panel'),b=$('slsw-info');if(!p&&!b){if(n<80)setTimeout(function(){lboot(n+1);},250);return;}
    laws();var t=null,go=function(){clearTimeout(t);t=setTimeout(laws,80);};
    if('MutationObserver' in window){[p,b].forEach(function(x){if(x)new MutationObserver(go).observe(x,{childList:true});});}
    if(!b&&n<80)setTimeout(function(){lboot2(0);},500);})(0);
  function lboot2(n){var b=$('slsw-info');if(!b){if(n<80)setTimeout(function(){lboot2(n+1);},250);return;}laws();
    if('MutationObserver' in window)new MutationObserver(function(){setTimeout(laws,80);}).observe(b,{childList:true});}

  var busy=false;
  function all(){if(busy)return;busy=true;try{picker();more();}catch(e){}busy=false;}
  window.addEventListener('slmc:conditions',function(){setTimeout(all,100);setTimeout(all,1700);setTimeout(all,4200);});
  (function boot(n){if(!$('slmc')||!$('slmc-out')){if(n<80)setTimeout(function(){boot(n+1);},250);return;}
    all();setTimeout(all,1700);setTimeout(all,4200);
    /* the older layout embed re-appends some of these to the results on each refresh: fold them back */
    if('MutationObserver' in window){var t=null;new MutationObserver(function(){clearTimeout(t);t=setTimeout(all,120);}).observe($('slmc-out'),{childList:true});}
    ev('layout3_ready',{});})(0);
})();
