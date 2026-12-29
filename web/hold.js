/* SharkLeash trip box ("How'd it go?"), version 1.0 of the hosted copy (Dec 15, 2026)
   Same box as claude/code/hold-embed.html (Dec 12 trip updates + Dec 15 hours fished and main bait), served from
   jsDelivr instead of pasted into the Webflow embed. On load it swaps the old box (#slhold, from the page's embed) for
   this one in the same spot, then fires "slhold:ready" so other add-ons (morning.js) can re-attach.
   Needs the reports Apps Script v19 (deployment version 26, Dec 15 2026). Reports carry src:'box'.
   1.1 (Dec 16 2026, needs Apps Script v20): "When'd it bite?" one optional tap, shown only after Landed one or
   Hooked, lost it (before dark / dark to 9 / 9 to midnight / after midnight), saved as bite_time. */
(function(){
if(window.__slHold)return;window.__slHold=1;
var HTML="<style>\n#slhold{color:#fff;font-size:14.5px;line-height:1.45;border-radius:20px;padding:20px 18px 18px;margin:0 0 22px;border:1px solid rgba(110,231,255,.28);background:rgba(0,194,255,.05);scroll-margin-top:120px}\n#slhold *{box-sizing:border-box}\n#slhold svg{flex:none}\n#slhold-pick button>svg{width:30px;height:30px}\n#slhold-pick button>span[aria-hidden]{font-size:28px!important;line-height:30px!important;height:30px!important}\n#slhold h3{margin:0 0 4px;font-size:22px;font-weight:900;line-height:1.2;color:#fff;letter-spacing:-.01em}\n#slhold .sub{margin:0 0 16px;color:rgba(255,255,255,.65);font-size:13.5px}\n#slhold .big{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n#slhold .big button{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:10px;min-height:84px;padding:14px;border-radius:16px;border:1px solid rgba(255,255,255,.18);background:#0f1c26;color:#fff;font:inherit;font-size:16px;font-weight:800;line-height:1.2;text-align:left;cursor:pointer}\n#slhold .big button.on{border-color:#6ee7ff;background:#123040}\n#slhold .q{margin:18px 0 8px;font-weight:800;font-size:14px}\n#slhold .q span{font-weight:600;color:rgba(255,255,255,.5)}\n#slhold .row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n#slhold .row3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n#slhold .o{min-height:44px;padding:8px 6px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:#0f1c26;color:#fff;font:inherit;font-size:14px;font-weight:700;line-height:1.2;cursor:pointer}\n#slhold .o.on{background:#6ee7ff;color:#02080d;border-color:#6ee7ff}\n#slhold label.f{display:flex;flex-direction:column;gap:8px;font-weight:800;font-size:14px;margin:0}\n#slhold select{width:100%;min-height:44px;border-radius:12px;padding:0 12px;background:#0f1c26;color:#fff;border:1px solid rgba(255,255,255,.18);font:inherit;font-size:15px;font-weight:600}\n#slhold .got{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:rgba(126,231,135,.1);border:1px solid rgba(126,231,135,.45)}\n#slhold .got b{display:block;font-size:16px;font-weight:800}\n#slhold .got small{display:block;color:rgba(255,255,255,.7);font-size:13px}\n#slhold .got button{margin-left:auto;background:none;border:none;color:#6ee7ff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:10px 0 10px 8px}\n#slhold .save{display:block;width:100%;min-height:50px;margin-top:20px;border:none;border-radius:14px;color:#fff;background:linear-gradient(135deg,#ff2b2b,#ff6a00);font:inherit;font-size:16px;font-weight:900;cursor:pointer}\n#slhold .skip{display:block;margin:6px auto 0;background:none;border:none;color:rgba(255,255,255,.65);font:inherit;font-size:14px;font-weight:700;cursor:pointer;padding:10px}\n#slhold .ok{font-weight:800;color:#7ee787;font-size:15px}\n#slhold .ok small{display:block;margin-top:4px;font-weight:600;font-size:13.5px;color:rgba(255,255,255,.75)}\n#slhold .idl{display:block;text-align:center;margin:14px 0 0;font-size:15px;font-weight:900;color:#fff!important;background:#123040;border:1px solid #6ee7ff;border-radius:14px;padding:11px 14px;text-decoration:none}\n#slhold .sum{margin:12px 0 0;padding:12px 14px;border-radius:14px;background:#0f1c26;border:1px solid rgba(255,255,255,.14);font-weight:700;font-size:14px;color:#fff}\n#slhold .sum span{display:block;font-size:12px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#6ee7ff;margin:0 0 4px}\n#slhold .upd{display:block;width:100%;min-height:48px;margin-top:12px;border-radius:14px;border:1px solid #6ee7ff;background:rgba(110,231,255,.1);color:#6ee7ff;font:inherit;font-size:15px;font-weight:900;cursor:pointer}\n#slhold .lnk{display:block;margin:10px auto 0;background:none;border:none;color:#6ee7ff;font:inherit;font-size:14px;font-weight:800;cursor:pointer;padding:8px;text-decoration:underline}\n#slqr-btn{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:9998;display:flex;align-items:center;gap:6px;border:none;border-radius:999px;padding:11px 16px;font:800 15px -apple-system,Segoe UI,Arial,sans-serif;color:#fff;background:linear-gradient(135deg,#ff2b2b,#ff6a00);box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;transition:opacity .2s,transform .2s}\n#slqr-btn.away{opacity:0;transform:translateY(12px);pointer-events:none}\n#slqr-sheet{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#061923;border-top:1px solid rgba(110,231,255,.35);border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.6);font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#fff}\n#slqr-sheet .t{font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#6ee7ff;margin:0 0 10px}\n#slqr-sheet button{display:block;width:100%;margin:0 0 8px;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font:800 16px -apple-system,Segoe UI,Arial,sans-serif;text-align:left;cursor:pointer}\n#slqr-sheet button span{display:block;opacity:.6;font-weight:600;font-size:13px;margin-top:2px}\n#slqr-sheet button.x{text-align:center;background:none;border:none;color:rgba(255,255,255,.6);margin:0}\n#slqr-sheet .m{font-size:13px;color:#ffb020;font-weight:700;margin:0 0 8px;min-height:1em}\n.slqr-flash{animation:slqrFlash 1.6s ease-out}\n@keyframes slqrFlash{0%,40%{box-shadow:0 0 0 3px #6ee7ff}100%{box-shadow:0 0 0 0 rgba(110,231,255,0)}}\n</style>\n<h3 id=\"slhold-h\">How'd it go tonight?</h3>\n<div id=\"slhold-form\">\n  <div id=\"slhold-pick\">\n    <p class=\"sub\" id=\"slhold-sub\">One tap logs tonight's conditions.</p>\n    <p class=\"sub\" style=\"margin-top:-10px;font-size:14.5px\"><span style=\"font-size:20px;vertical-align:-2px\">&#128274;</span> <b>Your spot stays yours.</b> Reports are filed under the public beach name only: never your GPS location, never your name. Your catch is never shown to other anglers. Beach totals may be, never with names.</p>\n    <div class=\"big\">\n      <button type=\"button\" data-v=\"landed\"><svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#7ee787\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 12.5l2.5 2.5L16 9.5\"/></svg><span class=\"bl\">Landed one</span></button>\n      <button type=\"button\" data-v=\"lost\"><img src=\"https://cdn.jsdelivr.net/gh/SharkLeashDevelopment/sharkleash-best-beaches@6decbe4a575025060689b08e11f8e5519701b87c/web/circle-hook.png\" width=\"30\" height=\"30\" alt=\"\" aria-hidden=\"true\" style=\"display:block;width:30px;height:30px\"><span class=\"bl\">Hooked, lost it</span></button>\n      <button type=\"button\" data-v=\"no\"><span aria-hidden=\"true\" style=\"font-size:22px;line-height:24px;height:24px;display:block\">🦨</span><span class=\"bl\">No bites</span></button>\n      <button type=\"button\" data-v=\"rig_broke\"><span aria-hidden=\"true\" style=\"font-size:22px;line-height:24px;height:24px;display:block\">😡</span><span class=\"bl\">Rig broke</span></button>\n    </div>\n    <button type=\"button\" class=\"lnk\" id=\"slhold-det\" style=\"display:none\">Nothing new, just add weight or details</button>\n    <button type=\"button\" class=\"skip\" id=\"slhold-cancel\" style=\"display:none\">Never mind</button>\n  </div>\n  <div id=\"slhold-more\" style=\"display:none\">\n    <div class=\"got\">\n      <svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#7ee787\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 12.5l2.5 2.5L16 9.5\"/></svg>\n      <div><b id=\"slhold-got\"></b><small>Add details if you want. It saves either way.</small></div>\n      <button type=\"button\" id=\"slhold-change\">Change</button>\n    </div>\n    <div id=\"slhold-sp\" style=\"display:none\">\n      <label class=\"f\" style=\"margin-top:18px\">Which shark? <select id=\"slhold-species\"><option value=\"\">Pick one (optional)</option><option>Blacktip</option><option>Spinner</option><option>Atlantic sharpnose</option><option>Bonnethead</option><option>Bull</option><option>Tiger</option><option>Lemon</option><option>Hammerhead</option><option>Nurse</option><option>Finetooth</option><option>Blacknose</option><option>Sandbar (release)</option><option>Sand tiger (release)</option><option>Dusky (release)</option><option>Smooth dogfish</option><option>Spiny dogfish</option><option value=\"not sure\">Not sure</option></select></label>\n    </div>\n    <div id=\"slhold-bite\" style=\"display:none\">\n      <div class=\"q\">When'd it bite? <span>Optional</span></div>\n      <div class=\"row2 opts\" data-k=\"bite\">\n        <button type=\"button\" class=\"o\" data-v=\"before_dark\">Before dark</button>\n        <button type=\"button\" class=\"o\" data-v=\"dark_9\">Dark to 9 PM</button>\n        <button type=\"button\" class=\"o\" data-v=\"9_midnight\">9 PM to midnight</button>\n        <button type=\"button\" class=\"o\" data-v=\"after_midnight\">After midnight</button>\n      </div>\n    </div>\n    <div id=\"slhold-rig\" style=\"display:none\">\n      <div class=\"q\">Was it a SharkLeash rig?</div>\n      <div class=\"row2 opts\" data-k=\"sl_rig\">\n        <button type=\"button\" class=\"o\" data-v=\"yes\">Yes</button>\n        <button type=\"button\" class=\"o\" data-v=\"no\">No</button>\n      </div>\n    </div>\n    <a class=\"idl\" href=\"/shark-id\" style=\"display:none\">Identify your shark &rarr;</a>\n    <div class=\"q\">Did your weight hold? <span>Optional</span></div>\n    <div class=\"row3 opts\" data-k=\"result\">\n      <button type=\"button\" class=\"o\" data-v=\"held\">Held</button>\n      <button type=\"button\" class=\"o\" data-v=\"dragged\">Dragged</button>\n      <button type=\"button\" class=\"o\" data-v=\"broke_free\">Broke loose</button>\n    </div>\n    <div class=\"row2\" style=\"margin-top:18px\">\n      <label class=\"f\">Weight used <select id=\"slhold-oz\"><option value=\"\">Pick</option></select></label>\n      <label class=\"f\">Distance out <select id=\"slhold-yd\"><option value=\"\">Pick</option><option value=\"50\">50 yd</option><option value=\"100\">100 yd</option><option value=\"150\">150 yd</option><option value=\"200\">200 yd</option><option value=\"250\">250 yd</option><option value=\"300\">300 yd</option><option value=\"400\">400 yd</option><option value=\"500\">500 yd</option><option value=\"700\">700 yd</option><option value=\"1000\">1,000+ yd</option></select></label><div id=\"slhold-ydhint\" style=\"grid-column:1/-1;font-size:13px;opacity:.85;margin-top:-2px\"></div>\n    </div>\n    <div class=\"q\">How long did you fish? <span>Optional</span></div>\n    <div class=\"row3 opts\" data-k=\"hours\">\n      <button type=\"button\" class=\"o\" data-v=\"under_2\">Under 2 hrs</button>\n      <button type=\"button\" class=\"o\" data-v=\"2_4\">2\u20134 hrs</button>\n      <button type=\"button\" class=\"o\" data-v=\"4_plus\">4+ hrs</button>\n    </div>\n    <div class=\"q\">Main bait? <span>Optional</span></div>\n    <div class=\"row3 opts\" data-k=\"bait\">\n      <button type=\"button\" class=\"o\" data-v=\"mullet\">Mullet</button>\n      <button type=\"button\" class=\"o\" data-v=\"bonito\">Bonito</button>\n      <button type=\"button\" class=\"o\" data-v=\"stingray\">Stingray</button>\n      <button type=\"button\" class=\"o\" data-v=\"jack\">Jack</button>\n      <button type=\"button\" class=\"o\" data-v=\"bonnethead\">Bonnethead</button>\n      <button type=\"button\" class=\"o\" data-v=\"other\">Other</button>\n    </div>\n    <div class=\"q\">Bait drift where the app said? <span>Optional</span></div>\n    <div class=\"row3 opts\" data-k=\"drift\">\n      <button type=\"button\" class=\"o\" data-v=\"yes\">Yes</button>\n      <button type=\"button\" class=\"o\" data-v=\"no\">No</button>\n      <button type=\"button\" class=\"o\" data-v=\"not_sure\">Not sure</button>\n    </div>\n    <button type=\"button\" class=\"save\" id=\"slhold-send\">Save details</button>\n    <button type=\"button\" class=\"skip\" id=\"slhold-skip\">Skip, I'm done</button>\n  </div>\n</div>\n<div id=\"slhold-done\" class=\"ok\" style=\"display:none\"></div>\n";
function run(){
(function(){
/* reports go to the SharkLeash Reports sheet (same Apps Script as the water clarity buttons).
   Dec 12 2026 (needs Apps Script v18): one report per trip that can be UPDATED. After it's sent, the box shows the
   night so far with "Update tonight's report", so a later catch, a lost fish, a broken rig or the weight can be added.
   The phone keeps tonight's report (sl_trip: beach, night, counts, details) and every update sends the whole night,
   so the Sheet changes that night's row instead of adding a second one.
   Dec 15 2026 (needs Apps Script v19): two optional one-tap answers, hours fished and main bait. */
var REPORT_URL='https://script.google.com/macros/s/AKfycbzO-9-krA8DIvmFRk1N-uIw6rYV1O75beHxxIi9IRthrOnoGBBSci6MONJU9apbPecACA/exec';
/* the first tap is the report; it's sent on Save, Skip, leaving the page, or after this long with no taps */
var IDLE_MS=120000,TK='sl_trip';
var box=document.getElementById('slhold'),oz=document.getElementById('slhold-oz'),yd=document.getElementById('slhold-yd'),sp=document.getElementById('slhold-species');
var form=document.getElementById('slhold-form'),pick=document.getElementById('slhold-pick'),more=document.getElementById('slhold-more'),doneEl=document.getElementById('slhold-done');
var A={},SUG=null,sent=true,idle=null,SHOWN='';
var LABEL={landed:'Landed one',lost:'Hooked, lost it',no:'No bites',rig_broke:'Rig broke',details:'Adding details'};
var HRS={'under_2':'under 2 hrs','2_4':'2–4 hrs','4_plus':'4+ hrs'};
var BITE={before_dark:'bit before dark',dark_9:'bit dark to 9 PM','9_midnight':'bit 9 PM to midnight',after_midnight:'bit after midnight'};
for(var w=4;w<=24;w+=2){var o=document.createElement('option');o.value=w;o.textContent=w+' oz';oz.appendChild(o);}
/* tonight's report on this phone. A night runs noon to noon, like the Sheet. */
function pad(n){return ('0'+n).slice(-2);}
function nightKey(t){var d=new Date(t-12*3600e3);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function tripGet(beach){try{var t=JSON.parse(localStorage.getItem(TK)||'null');if(t&&t.b===beach&&t.n===nightKey(Date.now())&&t.sent)return t;}catch(e){}return null;}
function tripPut(t){try{localStorage.setItem(TK,JSON.stringify(t));}catch(e){}}
function best(t){return t.landed?'landed':t.lost?'lost':t.rig?'rig_broke':'no';}
function summary(t){var p=[];if(t.landed)p.push('Landed '+t.landed+(t.sp&&t.landed===1?' ('+t.sp+')':''));if(t.lost)p.push('Lost '+t.lost);if(t.rig)p.push('Rig broke');if(!p.length)p.push('No bites');
  var d=[];if(t.oz)d.push(t.oz+' oz');if(t.yd)d.push(t.yd>=1000?'1,000+ yd':t.yd+' yd');if(t.held)d.push(t.held==='held'?'weight held':t.held==='dragged'?'weight dragged':'weight broke loose');
  if(t.hours&&HRS[t.hours])d.push(HRS[t.hours]);if(t.bite&&BITE[t.bite])d.push(BITE[t.bite]);if(t.bait)d.push(t.bait==='other'?'other bait':t.bait);
  return p.join(' · ')+(d.length?'<br><span style="display:inline;font-size:13px;letter-spacing:0;text-transform:none;font-weight:700;color:rgba(255,255,255,.7)">'+d.join(' · ')+'</span>':'');}
function short(b){return String(b||'').replace(/,\s*[A-Z]{2}$/,'');}
/* read the weight Drop Assist suggested ("start around 9 oz") */
function suggested(){var el=document.getElementById('sldrop-out');if(!el)return null;var m=el.textContent.match(/start around\s*([\d.]+)\s*oz/i);return m?+m[1]:null;}
/* show the form once a beach is picked (conditions loaded) or Drop Assist has a suggestion */
function refresh(){var s=suggested(),c=window.SLMC_LAST;if(s===null&&!(c&&c.lat!=null))return;box.style.display='';showQB();
  if(s!==null){SUG=s;if(!A.touched&&!oz.value){var n=Math.max(4,Math.min(24,Math.round(s/2)*2));oz.value=n;}}
  var b=c&&c.beach||'';if(b!==SHOWN&&(sent||!A.ev))fresh(b);ydHint();}
/* Drop Assist fills in a moment after a beach is picked, so check a few times */
function watch(){var n=0,t=setInterval(function(){refresh();if(++n>20)clearInterval(t);},500);}
/* a different beach picked mid-report: send what was started first (for the beach it was about) */
window.addEventListener('slmc:conditions',function(){var c=window.SLMC_LAST||{};if(A.ev&&!sent&&A.beach&&A.beach!==c.beach)send(false,true);watch();});watch();
/* Shark ID link, pre-filled with this state, month and the sharks that fit the water here */
function idUrl(){var c=window.SLMC_LAST||{},S=window.SLSW;try{var ab=S&&S.stateAt?S.stateAt(c.lat,c.lon):null,t=S&&S.tempAt?S.tempAt(c.lat,c.lon):null;if(ab&&S.idLink)return S.idLink(ab,S.month,t?t.t:70);}catch(e){}return '/shark-id';}
function idShow(on){Array.prototype.forEach.call(box.querySelectorAll('.idl'),function(l){l.style.display=on?'':'none';if(on)l.href=idUrl();});}
box.addEventListener('click',function(e){var l=e.target.closest&&e.target.closest('.idl');if(l&&window.gtag)gtag('event','shark_id_open',{source:'did_it_hold'});});
function poke(){if(sent||!A.ev)return;clearTimeout(idle);idle=setTimeout(function(){send(false);},IDLE_MS);}
function clearOpts(){Array.prototype.forEach.call(box.querySelectorAll('.o.on'),function(x){x.classList.remove('on');});}
function setOpt(k,v){var g=box.querySelector('.opts[data-k="'+k+'"]');if(!g||!v)return;var b=g.querySelector('.o[data-v="'+v+'"]');if(b)b.classList.add('on');}
/* the view for a beach: tonight's report if this phone already sent one, otherwise the four big buttons */
function fresh(beach){SHOWN=beach;var t=tripGet(beach);clearTimeout(idle);A={};sent=true;
  if(t){showDone(t,'');return;}
  doneEl.style.display='none';form.style.display='';more.style.display='none';pick.style.display='';
  document.getElementById('slhold-h').textContent="How'd it go tonight?";document.getElementById('slhold-sub').textContent="One tap logs tonight's conditions.";
  setUpdateMode(false,null);clearOpts();sp.value='';yd.value='';
  Array.prototype.forEach.call(box.querySelectorAll('.big button'),function(x){x.classList.remove('on');});}
function setUpdateMode(on,t){var bs=box.querySelectorAll('.big button');Array.prototype.forEach.call(bs,function(b){var v=b.getAttribute('data-v');
    b.style.display=on&&v==='no'?'none':'';b.querySelector('.bl').textContent=on&&v==='landed'&&t&&t.landed?'Landed another':on&&v==='lost'&&t&&t.lost?'Lost another':LABEL[v];});
  document.getElementById('slhold-det').style.display=on?'':'none';document.getElementById('slhold-cancel').style.display=on?'':'none';}
/* the night so far + Update button */
function showDone(t,msg,note){form.style.display='none';doneEl.style.display='';
  document.getElementById('slhold-h').textContent='Tonight at '+short(t.b);
  doneEl.innerHTML='';if(msg){var m=document.createElement('div');m.textContent=msg;doneEl.appendChild(m);}
  if(note){var s=document.createElement('small');s.textContent=note;doneEl.appendChild(s);}
  var sm=document.createElement('div');sm.className='sum';sm.innerHTML='<span>Your report</span>'+summary(t);doneEl.appendChild(sm);
  var u=document.createElement('button');u.type='button';u.className='upd';u.textContent='Something else happen? Update tonight’s report';
  u.onclick=function(){startUpdate(t);if(window.gtag)gtag('event','trip_update_open',{beach:t.b});};doneEl.appendChild(u);
  if(t.landed){var l=document.createElement('a');l.className='idl';l.href=idUrl();l.innerHTML='Identify your shark &rarr;';doneEl.appendChild(l);}}
function startUpdate(t){A={upd:true};sent=true;doneEl.style.display='none';form.style.display='';more.style.display='none';pick.style.display='';
  document.getElementById('slhold-sub').textContent='What else happened? Your report so far: '+summary(t).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()+'.';
  setUpdateMode(true,t);Array.prototype.forEach.call(box.querySelectorAll('.big button'),function(x){x.classList.remove('on');});
  /* the details sent before are filled back in */
  clearOpts();setOpt('result',t.held);setOpt('drift',t.drift);setOpt('sl_rig',t.sl_rig);setOpt('hours',t.hours);setOpt('bait',t.bait);setOpt('bite',t.bite);
  oz.value=t.oz?String(t.oz):'';yd.value=t.yd?String(t.yd):'';sp.value=t.sp||'';if(t.oz)A.touched=1;}
document.getElementById('slhold-cancel').addEventListener('click',function(){var t=tripGet(SHOWN);if(t)showDone(t,'');});
/* conditions right now, saved with the report (the Sheet keeps the first report's conditions for the night) */
function conds(){var c=window.SLMC_LAST||{},w=c.w||{},st=null;
  try{st=window.SLSW&&window.SLSW.stateAt?window.SLSW.stateAt(c.lat,c.lon):null;}catch(e){}st=st||c.state||null;
  var drone='';try{drone=localStorage.getItem('sldrop_drone')||'';}catch(e){}
  var out=document.getElementById('sldrop-out'),txt=out?out.textContent:'';
  var wt=null;try{var x=window.SLSW&&window.SLSW.tempAt?window.SLSW.tempAt(c.lat,c.lon):null;wt=x?x.t:(c.wt&&c.wt.f)||null;}catch(e){}
  var cm=txt.match(/(ebbing|flooding)[^.]*?about ([\d.]+) kn/i),cur=cm?cm[1].toLowerCase()+' '+cm[2]+' kn':/near slack/i.test(txt)?'slack':'none';
  var sk='';if(out){Array.prototype.forEach.call(out.querySelectorAll('.row'),function(r){var t=r.textContent;if(/^\s*Likely sharks:/.test(t))sk=t.replace(/^\s*Likely sharks:\s*/,'').replace(/\s*\((release only|check state rules)\)/g,'').replace(/\d\.\s*/g,'').replace(/\s*·\s*/g,', ').trim();});}
  return {beach:c.beach||'',state:st||'unknown',waves_ft:c.wv&&c.wv.now!=null?Math.round(c.wv.now*2)/2:'none',wind:String(w.spd||''),wind_dir:String(w.dir||''),drone:drone,
    water_f:wt!==null?Math.round(wt):'none',current:cur,sharks:(sk||'none').slice(0,100),deep10_yd:deep10(),drop_score:c.ds!=null?c.ds:'none',clarity:c.cl||'none'};}
/* the one required tap (an update can also be "just add details") */
function tap(v){var c=window.SLMC_LAST||{};A.ev=v;A.beach=A.beach||SHOWN||c.beach||'';A.cond=A.cond||conds();A.at=A.at||Date.now();sent=false;
  Array.prototype.forEach.call(box.querySelectorAll('.big button'),function(x){x.classList.toggle('on',x.getAttribute('data-v')===v);});
  document.getElementById('slhold-got').textContent=v==='landed'&&A.upd?'Landed another':v==='lost'&&A.upd?'Lost another':LABEL[v];
  document.getElementById('slhold-sp').style.display=v==='landed'?'':'none';
  /* when it bit: only asked when something bit */
  var bt=v==='landed'||v==='lost';document.getElementById('slhold-bite').style.display=bt?'':'none';if(!bt){A.bite='';Array.prototype.forEach.call(box.querySelectorAll('.opts[data-k="bite"] .o'),function(x){x.classList.remove('on');});}
  var t=A.upd?tripGet(A.beach):null;
  document.getElementById('slhold-rig').style.display=v==='rig_broke'||(t&&t.rig)?'':'none';
  idShow(v==='landed');pick.style.display='none';more.style.display='';poke();}
Array.prototype.forEach.call(box.querySelectorAll('.big button'),function(b){b.addEventListener('click',function(){tap(b.getAttribute('data-v'));});});
document.getElementById('slhold-det').addEventListener('click',function(){tap('details');});
document.getElementById('slhold-change').addEventListener('click',function(){more.style.display='none';pick.style.display='';poke();});
/* optional answers */
Array.prototype.forEach.call(box.querySelectorAll('.opts'),function(g){g.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
  var k=g.getAttribute('data-k'),on=b.classList.contains('on');
  Array.prototype.forEach.call(g.querySelectorAll('.o'),function(x){x.classList.remove('on');});
  if(on){A[k]='';}else{b.classList.add('on');A[k]=b.getAttribute('data-v');}poke();});});
oz.addEventListener('change',function(){A.touched=1;poke();});
yd.addEventListener('change',poke);yd.addEventListener('change',ydHint);sp.addEventListener('change',poke);
document.getElementById('slhold-send').addEventListener('click',function(){send(false);});
document.getElementById('slhold-skip').addEventListener('click',function(){send(false);});
/* closing the tab or switching apps still saves the tap; coming back shows the night with Update */
window.addEventListener('pagehide',function(){send(true);});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')send(true);});
/* the app's deep-water distance for this spot, from the map summary card */
/* 1.2 (Dec 18 2026): under Distance out, show where sandbars usually end at this beach (read from the same Drop Assist summary as deep10) */
function bars(){var e=document.querySelector('#slsw-info .slsw-sum'),m=e&&e.textContent.match(/Sandbars usually end about\s*([\d,]+)\s*yd/);return m?+m[1].replace(/,/g,''):0;}
function ydHint(){var h=document.getElementById('slhold-ydhint');if(!h)return;var b=bars(),v=+yd.value||0;
  h.textContent=b?'🏖️ Sandbars usually end about '+b.toLocaleString()+' yd out here.'+(v?(v>=b?' Your drop: past the bars.':' Your drop: inside the bars.'):''):'';}
function deep10(){var e=document.querySelector('#slsw-info .slsw-sum'),m=e&&e.textContent.match(/about\s*([\d,]+)\s*yd\s*out/);return m?+m[1].replace(/,/g,''):'none';}
function device(){var d=null;try{d=localStorage.getItem('sl_device');if(!d){d=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('sl_device',d);}}catch(e){}return d||('x'+Math.random().toString(36).slice(2));}
/* ===== Quick report button (home screen app only; appears once a beach is picked) ===== */
var qbReady=false;
function showQB(){var b=document.getElementById('slqr-btn');if(!b||qbReady)return;qbReady=true;b.style.display='';
  /* room at the bottom of the page so the button never covers the last section */
  try{var pb=parseFloat(getComputedStyle(document.body).paddingBottom)||0;document.body.style.paddingBottom=(pb+76)+'px';}catch(e){}}
if(window.SL_APP&&!document.getElementById('slqr-btn')){
  var qb=document.createElement('button');qb.id='slqr-btn';qb.type='button';qb.style.display='none';
  qb.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>Report';
  document.body.appendChild(qb);
  /* hide it while the trip report is already on screen */
  if('IntersectionObserver' in window){new IntersectionObserver(function(es){es.forEach(function(en){qb.classList.toggle('away',en.isIntersecting);});},{threshold:.25}).observe(box);}
  var qs=document.createElement('div');qs.id='slqr-sheet';qs.style.display='none';
  qs.innerHTML='<div class="t">Report from the beach</div><div class="m"></div><button type="button" data-go="cl">How’s the water?<span>Clean / Stained / Dirty</span></button><button type="button" data-go="trip">How’d it go?<span>Catch, skunk, weight</span></button><button type="button" class="x" data-go="x">Cancel</button>';
  document.body.appendChild(qs);
  var openS=function(o){qs.style.display=o?'':'none';qb.style.display=o?'none':'';qs.querySelector('.m').textContent='';};
  var flash=function(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.remove('slqr-flash');void el.offsetWidth;el.classList.add('slqr-flash');};
  qb.onclick=function(){openS(true);if(window.gtag)gtag('event','quick_report_open');};
  qs.onclick=function(e){var b=e.target.closest('button');if(!b)return;var g=b.getAttribute('data-go');if(g==='x'){openS(false);return;}
    var el=g==='cl'?document.getElementById('slmc-cl'):document.getElementById('slhold');
    if(!el||el.style.display==='none'||!el.offsetParent){qs.querySelector('.m').textContent='Pick your beach first (Use my location works best), then tap Report again.';
      var c=document.getElementById('slmc');if(c)setTimeout(function(){openS(false);c.scrollIntoView({behavior:'smooth',block:'start'});},1400);return;}
    openS(false);flash(el);if(window.gtag)gtag('event','quick_report_pick',{report:g});};
}
/* why the report mattered: names the beach it was sent for */
function why(beach){var n=short(beach);return 'Reports like yours are how the Drop Score'+(n?' at '+n:'')+' gets more accurate.';}
/* sends the WHOLE night so far (counts + details), so an update changes the Sheet row instead of adding one */
function send(leaving,quiet){
  if(sent||!A.ev)return;sent=true;clearTimeout(idle);
  var beach=A.beach||'',night=nightKey(A.at||Date.now());
  var prev=tripGet(beach),isUp=!!prev;
  var t=prev?JSON.parse(JSON.stringify(prev)):{b:beach,n:night,landed:0,lost:0,rig:false};
  if(A.ev==='landed')t.landed=(t.landed||0)+1;else if(A.ev==='lost')t.lost=(t.lost||0)+1;else if(A.ev==='rig_broke')t.rig=true;
  if(A.ev==='landed'&&sp.value)t.sp=sp.value;
  if(oz.value)t.oz=+oz.value;if(yd.value)t.yd=+yd.value;
  if(A.result)t.held=A.result;if(A.drift)t.drift=A.drift;if(A.sl_rig)t.sl_rig=A.sl_rig;
  if(A.hours)t.hours=A.hours;if(A.bait)t.bait=A.bait;if(A.bite&&(A.ev==='landed'||A.ev==='lost'))t.bite=A.bite;
  t.sent=true;tripPut(t);
  var k=A.cond||conds(),v=best(t),app=!!window.SL_APP;
  var p={suggested_oz:SUG,used_oz:t.oz||'skipped',result:t.held||'skipped',drift_ok:t.drift||'skipped',state:k.state,waves_ft:k.waves_ft,wind:k.wind,wind_dir:k.wind_dir,drone:k.drone,
    water_f:k.water_f,current:k.current,sharks:k.sharks,drop_yd:t.yd||'skipped',deep10_yd:k.deep10_yd,hooked:v,species:t.landed?(t.sp||'skipped'):'n/a',
    sharkleash_rig:t.rig?(t.sl_rig||'skipped'):'n/a',drop_score:k.drop_score,clarity:k.clarity,update:isUp?1:0,event:A.ev,hours_fished:t.hours||'skipped',bait:t.bait||'skipped',bite_time:t.bite||'skipped'};
  if(window.gtag)gtag('event',isUp?'trip_update':'drop_hold_report',p);
  var body={type:'session',src:'box',beach:beach,value:v,device:device(),app:app,night_of:t.n,update:isUp,counts:{landed:t.landed,lost:t.lost,rig_broke:!!t.rig},
    f:{species:p.species,held:p.result,drop_score:p.drop_score,clarity:p.clarity,water_f:p.water_f,waves_ft:p.waves_ft,wind:p.wind,wind_dir:p.wind_dir,used_oz:p.used_oz,suggested_oz:SUG==null?'none':SUG,drop_yd:p.drop_yd,deep10_yd:p.deep10_yd,drift_ok:p.drift_ok,current:p.current,sl_rig:p.sharkleash_rig,drone:k.drone||'none',state:p.state,hours_fished:p.hours_fished,bait:p.bait,bite_time:p.bite_time}};
  try{var GC=JSON.parse(localStorage.getItem('sl_guide')||'null');if(GC&&GC.code)body.guide=GC.code;}catch(e){}
  var mine=SHOWN===beach&&!quiet;
  function done(msg,note){if(mine)showDone(t,msg,note);}
  fetch(REPORT_URL,{method:'POST',keepalive:!!leaving,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)}).then(function(r){return r.json();})
    .then(function(j){if(j.queued)done('Thanks! Weak signal, so it’s saved on your phone and will send when you have signal.',why(beach)); /* offline outbox (offline.js) */
      else if(j.ok)done(isUp?'Updated. Thanks!':'Thanks! Logged. Tight lines.',why(beach));
      else if(j.error==='already reported')done('Thanks! This beach already has a report from this phone tonight.');
      else done('Thanks! (Couldn’t save it this time. Try again later.)');})
    .catch(function(){try{var q=JSON.parse(localStorage.getItem('sl_q')||'[]');q.push({id:Date.now()+'_h',at:Date.now(),body:body});localStorage.setItem('sl_q',JSON.stringify(q));}catch(e){}
      if(!leaving)done('Thanks! Weak signal, so it’s saved on your phone and will send when you have signal.',why(beach));});
  /* leaving the page: show the night with Update right away, so coming back isn't a blank form */
  if(leaving&&mine)showDone(t,'Saved.');
}
})();
}
function mount(){var old=document.getElementById('slhold');if(!old||old.__v19)return !!old;
  /* the old box's quick Report button and sheet: removed so this box makes its own (and the bottom padding isn't doubled) */
  var qb=document.getElementById('slqr-btn'),qs=document.getElementById('slqr-sheet');
  if(qb){if(qb.style.display!=='none'){try{var pb=parseFloat(getComputedStyle(document.body).paddingBottom)||0;document.body.style.paddingBottom=Math.max(0,pb-76)+'px';}catch(e){}}qb.remove();}
  if(qs)qs.remove();
  var n=document.createElement('div');n.id='slhold';n.style.display='none';n.__v19=1;if(old.__moved)n.__moved=1;n.innerHTML=HTML;
  old.parentNode.replaceChild(n,old);
  run();
  try{guideUI(n);}catch(e){}
  try{window.dispatchEvent(new Event('slhold:ready'));}catch(e){}
  try{if(window.gtag)gtag('event','trip_box_ready',{version:'1.1'});}catch(e){}
  return true;}
/* ===== 1.3 (Dec 22 2026): guide code. In the store app only (David: guides must have the app).
   A guide types the code David sends them (e.g. TRIDENT-7KQ2M) once; it's checked by the Reports script and kept
   on the phone (sl_guide). Every trip report after that carries it, and the script also logs it to the guide_trips tab.
   Testing on the web: open the page once with ?guidecode=1 (?guidecode=0 stops). ===== */
function guideUI(root){
  try{var q=location.search;if(/[?&]guidecode=1/.test(q))localStorage.setItem('sl_gtest','1');if(/[?&]guidecode=0/.test(q))localStorage.removeItem('sl_gtest');}catch(e){}
  var GC=null,T=false;try{GC=JSON.parse(localStorage.getItem('sl_guide')||'null');T=localStorage.getItem('sl_gtest')==='1';}catch(e){}
  if(!window.SL_APP&&!T&&!GC)return;
  var w=document.createElement('div');w.id='slhold-gd';w.style.cssText='margin:16px 0 0;padding:14px;border-radius:16px;border:1px solid rgba(110,231,255,.35);background:linear-gradient(135deg,rgba(110,231,255,.12),rgba(110,231,255,.03));font-size:14px;color:rgba(255,255,255,.8)';
  root.appendChild(w);
  var esc=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  var btn='background:none;border:none;color:#6ee7ff;font:inherit;font-weight:800;cursor:pointer;padding:6px 0';
  function draw(msg){
    if(GC&&GC.code){w.innerHTML=(msg?'<div style="color:#7ee787;font-weight:800;margin-bottom:4px">'+msg+'</div>':'')+'🎣 Reporting as <b style="color:#fff">'+esc(GC.name)+'</b> (guide) <button type="button" data-g="off" style="'+btn+';margin-left:6px">Not you?</button>';return;}
    /* 1.4 (Dec 27 2026, David: the one-line link was weak): says what a guide gets, and one without a code can get listed.
       The .slgl-go button opens the existing "Get listed free" form from conditions.js in the .slgl-f box beside it. */
    var b2='flex:1 1 130px;min-height:46px;padding:0 12px;border-radius:12px;font:inherit;font-size:15px;font-weight:900;cursor:pointer;';
    w.innerHTML='<div style="display:flex;gap:12px;align-items:center"><span aria-hidden="true" style="flex:none;font-size:28px;line-height:1">🎣</span><div><div style="font-size:17px;font-weight:900;color:#fff;line-height:1.2">Are you a shark guide?</div>'+
      '<div style="margin-top:3px;font-size:13.5px;line-height:1.4">Get listed free so anglers on your beaches can reach you. Already listed? Enter your code.</div></div></div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><button type="button" class="slgl-go" data-g="list" style="'+b2+'border:none;background:#6ee7ff;color:#04131b">Get listed free</button>'+
      '<button type="button" data-g="open" style="'+b2+'border:1px solid rgba(110,231,255,.55);background:none;color:#fff">Enter my code</button><div class="slgl-f" style="flex:1 1 100%"></div></div>';
  }
  function form(err){
    w.innerHTML='<div style="font-weight:800;color:#fff;margin-bottom:6px">Enter your guide code</div>'+
      '<div style="display:flex;gap:8px"><input id="slhold-gcode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. TRIDENT-7KQ2M" style="flex:1;min-width:0;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:#0f1c26;color:#fff">'+
      '<button type="button" data-g="save" style="min-height:44px;padding:0 16px;border:none;border-radius:12px;background:#6ee7ff;color:#04131b;font:inherit;font-weight:900;cursor:pointer">Save</button></div>'+
      '<div style="margin-top:6px;font-size:12.5px;color:'+(err?'#ff8a5c':'rgba(255,255,255,.6)')+'">'+(err||'SharkLeash sends listed guides their code. Your reports then count as guide reports for your beaches.')+'</div>'+
      '<button type="button" data-g="cancel" style="'+btn+';font-weight:700;color:rgba(255,255,255,.6)">Cancel</button>';
    var i=w.querySelector('input');if(i)i.focus();
  }
  w.addEventListener('click',function(e){var b=e.target.closest('button[data-g]');if(!b)return;var g=b.getAttribute('data-g');
    if(g==='open')form();
    else if(g==='list'){var f=w.querySelector('.slgl-f'),had=!!f.innerHTML;if(had&&f.querySelector('[data-pick]'))f.innerHTML='',had=false;
      setTimeout(function(){if(!had&&!f.innerHTML)f.innerHTML='<div data-pick="1" style="font-size:13.5px;color:#ffb020;font-weight:700">Pick a beach you guide on at the top first, then tap this again.</div>';},60);}else if(g==='cancel')draw();
    else if(g==='off'){GC=null;try{localStorage.removeItem('sl_guide');}catch(e){}draw();}
    else if(g==='save'){var code=(w.querySelector('input').value||'').toUpperCase().replace(/\s+/g,'');if(!code){form('Type your code first.');return;}
      b.disabled=true;b.textContent='…';
      fetch('https://script.google.com/macros/s/AKfycbzO-9-krA8DIvmFRk1N-uIw6rYV1O75beHxxIi9IRthrOnoGBBSci6MONJU9apbPecACA/exec',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({type:'guide_code',code:code,device:(function(){try{return localStorage.getItem('sl_device')||'x';}catch(e){return 'x';}})(),app:!!window.SL_APP})})
        .then(function(r){return r.json();}).then(function(j){
          if(j&&j.ok){GC={code:code,id:j.id,name:j.name};try{localStorage.setItem('sl_guide',JSON.stringify(GC));}catch(e){}draw('✅ Got it. Your trip reports now count as guide reports.');if(window.gtag)gtag('event','guide_code_set',{guide:j.id});}
          else form(j&&j.error==='too many tries'?'Too many tries. Try again in an hour.':'That code didn’t match. Check it and try again.');})
        .catch(function(){form('No signal. Try again in a minute.');});}
  });
  draw();
}
(function boot(k){if(mount())return;if(k<80)setTimeout(function(){boot(k+1);},250);})(0);
})();
