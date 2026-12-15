/* SharkLeash home page, Dyson-style simplification, version 1.0 (Dec 15, 2026)
   Idea (David, Dec 15): keep all the good information, but one idea per screen and the science one tap deeper,
   like Dyson's product pages. Nothing is deleted from the page; parts move or fold behind a tap.
   1. Hero: one short headline; one proof line (100+ sharks landed, no reported break-offs); the "Tonight's #1 beach"
      card moves below the buy box so the rig shows first.
   2. Proof number updated everywhere: 85+ -> 100+ sharks (David, Dec 15: "It's over a hundred now").
   3. One science section stays (Drop it / Control it / See it + Replace the bite section). Specs, Strong where it
      matters and the strength chart fold into "See the engineering".
   4. Reviews: the first review is already in the hero, so the proof badges repeat less; extra reviews fold.
   5. Videos: the first two stay; the rest fold into "More catch videos".
   6. Coastal Drop and apparel move to a "More from SharkLeash" spot near the bottom.
   1.5: headline "...Cleaner Drops and Smoother Releases" again (David: "I like releases"); the line under it says the barbless hook
        "comes out fast" so release isn't said twice.
   1.4: headline back to "...Cleaner Drops and Smoother Landings"; the line under it names the barbless circle hook
        "for a quick, clean release" (David, Dec 15: mention the barbless hook in the line under the headline).
   1.3: headline "The Shark Rig Built for Cleaner Drops and Smoother Releases" (David, Dec 15: barbless hooks, letting it go);
        menu links (Specs, Why It Works) and any link into a folded section open the fold first.
   1.2: headline "...Cleaner Drops and Smoother Landings".
   LIVE for everyone since Dec 15, 2026 (1.1). Set LIVE=false to go back to preview-only (?home=1).
   Loaded on the home page as a Webflow registered script (jsDelivr, pinned to a commit, with an integrity hash). */
(function(){
  var LIVE=true;
  if(window.__slHome2)return;window.__slHome2=1;
  var q=location.search,PV=false;
  try{if(/[?&]home=1(&|$)/.test(q))localStorage.setItem('sl_home2','1');if(/[?&]home=0(&|$)/.test(q))localStorage.removeItem('sl_home2');PV=localStorage.getItem('sl_home2')==='1';}catch(e){}
  if(!(LIVE||PV))return;
  var $=function(s,r){return (r||document).querySelector(s);},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s));};
  function ev(n,p){try{if(window.gtag)gtag('event',n,p||{});}catch(e){}}
  function wrap(e){while(e&&e.parentElement&&e.parentElement!==document.body)e=e.parentElement;return e;} /* the page-level embed block */
  if(!$('#slh2-css')){var c=document.createElement('style');c.id='slh2-css';
    c.textContent='.slh2-fold{max-width:1100px;margin:18px auto;padding:0 16px;box-sizing:border-box}'
      +'.slh2-fold>summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 20px;border-radius:18px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(135deg,rgba(255,43,43,.10),rgba(110,231,255,.06));color:#fff;font:800 18px -apple-system,Segoe UI,Arial,sans-serif}'
      +'.slh2-fold>summary::-webkit-details-marker{display:none}.slh2-fold>summary small{display:block;font-weight:600;font-size:13.5px;color:rgba(255,255,255,.65);margin-top:3px}'
      +'.slh2-fold>summary:after{content:"+";font-size:26px;font-weight:400;color:#ff4d4d;flex:none}.slh2-fold[open]>summary:after{content:"\\2212"}'
      +'.slh2-fold .sl-fade-up{opacity:1!important;transform:none!important}'
      +'.slh2-more{max-width:1100px;margin:30px auto 0;padding:0 16px;color:rgba(255,255,255,.6);font:900 13px -apple-system,Segoe UI,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;text-align:center}'
      +'.sl-hero h1.slh2-h1{font-size:clamp(34px,7vw,64px)!important;line-height:1.02!important}';
    document.head.appendChild(c);}
  function fold(id,title,sub){var d=document.getElementById(id);if(d)return d;d=document.createElement('details');d.id=id;d.className='slh2-fold';
    var s=document.createElement('summary');s.innerHTML='<span>'+title+(sub?'<small>'+sub+'</small>':'')+'</span>';d.appendChild(s);
    d.addEventListener('toggle',function(){if(d.open)ev('home_fold_open',{fold:id});});return d;}

  function run(){
    /* 2. proof number */
    var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),t,ch=[];while((t=w.nextNode()))if(/\b85\+/.test(t.nodeValue))ch.push(t);
    ch.forEach(function(x){x.nodeValue=x.nodeValue.replace(/\b85\+/g,'100+');});
    /* 1. hero */
    var h=$('.sl-hero__content');
    if(h){var h1=$('h1',h);if(h1&&!h1.__s){h1.textContent='The Shark Rig Built for Cleaner Drops and Smoother Releases';h1.classList.add('slh2-h1');h1.__s=1;}
      /* 1.4: the line under the headline names the barbless hook (David, Dec 15) */
      var sub=$('.sl-subhead',h);if(sub&&!sub.__s){sub.textContent='A ready-to-fish shark rig for beach, kayak and drone drops: red loop handle, 550 lb red mono leader, a replaceable bite section, and a barbless circle hook that comes out fast.';sub.__s=1;}
      var pr=$('.sl-proof',h);if(pr&&!pr.__s){pr.innerHTML='<span>✓ 100+ sharks landed</span> <span>✓ No reported break-offs</span>';pr.__s=1;}
      var law=$('.sl-lawcard',h),buy=$('.sl-buy-card',h);if(law&&buy&&buy.nextElementSibling!==law)buy.parentNode.insertBefore(law,buy.nextSibling);}
    /* 3. one science section */
    var rig=document.getElementById('rig'),specs=document.getElementById('rig-specs'),why=document.getElementById('why-designed'),ok=document.getElementById('overkill');
    var parts=[specs,why,ok].filter(Boolean).map(wrap);
    if(parts.length){var eng=fold('slh2-eng','🔬 See the engineering','Specs, materials, and how much strength a shark rig really needs');
      if(!eng.parentNode)parts[0].parentNode.insertBefore(eng,parts[0]);parts.forEach(function(p){if(p.parentNode!==eng)eng.appendChild(p);});
      var story=rig&&$('.sl-founder-story',rig);if(story&&story.parentNode!==eng)eng.insertBefore(story,eng.children[1]||null);}
    /* 4. reviews: the badges repeat the hero; extra reviews fold */
    var rv=document.getElementById('reviews');
    if(rv){var bp=$('.sl-proof',rv);if(bp)bp.style.display='none';
      var revs=$$('.sl-review',rv);if(revs.length>2){var mr=fold('slh2-rev','More reviews ('+(revs.length-2)+')');if(!mr.parentNode)revs[2].parentNode.insertBefore(mr,revs[2]);
        revs.slice(2).forEach(function(r){if(r.parentNode!==mr)mr.appendChild(r);});}}
    /* 5. videos */
    var fight=document.getElementById('fight');
    if(fight){var grids=$$('.sl-video-grid',fight);if(grids.length>1){var mv=fold('slh2-vid','▶ More catch videos','Underwater footage, line steals and clean drone drops');
        if(!mv.parentNode)grids[1].parentNode.insertBefore(mv,grids[1]);grids.slice(1).forEach(function(g){if(g.parentNode!==mv)mv.appendChild(g);});}}
    /* 6. other products near the bottom */
    var cd=document.getElementById('coastal-drop'),sh=document.getElementById('shop-shirt'),fw=fight&&wrap(fight);
    if(fw){var lab=document.getElementById('slh2-more');if(!lab){lab=document.createElement('div');lab.id='slh2-more';lab.className='slh2-more';lab.textContent='More from SharkLeash';}
      if(lab.previousElementSibling!==fw)fw.parentNode.insertBefore(lab,fw.nextSibling);
      var after=lab;[cd,sh].filter(Boolean).map(wrap).forEach(function(p){if(after.nextElementSibling!==p)after.parentNode.insertBefore(p,after.nextSibling);after=p;});}
  }
  /* 1.3: a link to a section inside a fold (menu Specs / Why It Works, or /#rig-specs from another page) opens it */
  function openFor(id){var el=id&&document.getElementById(id),f=el&&el.closest('details.slh2-fold');if(!f)return false;
    if(!f.open)f.open=true;setTimeout(function(){var y=el.getBoundingClientRect().top+window.pageYOffset-90;window.scrollTo({top:y,behavior:'smooth'});},60);ev('home_fold_link',{target:id});return true;}
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="#"]');if(!a)return;
    var h=a.getAttribute('href'),m=/^(?:\/|https?:\/\/(?:www\.)?sharkleashfishing\.com\/?)?#([\w-]+)$/.exec(h||'');if(!m)return;
    if(location.pathname!=='/'&&location.pathname!=='')return;if(openFor(m[1])){e.preventDefault();e.stopPropagation();try{history.replaceState(null,'','#'+m[1]);}catch(x){}}},true);
  function hashOpen(){var id=(location.hash||'').slice(1);if(id)openFor(id);}
  window.addEventListener('hashchange',hashOpen);
  function go(){try{run();}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
  setTimeout(function(){go();hashOpen();},1500);
  ev('home2_ready',{preview:!LIVE});
})();
