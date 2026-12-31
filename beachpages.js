// SharkLeash beach pages: one plain web page per beach, built for Google search.
// Run after score.js (every hour). Reads tonight's scores (data/best-beaches.json), the past-nights files (data/past/<id>.json)
// and the shared data file (shark-data.json), then writes a small static site into the folder given on the command line:
//   index.html               every beach, grouped by state, with tonight's score
//   <st>/index.html           one page per state: its rules and its beaches
//   <beach-id>/index.html     one page per beach: tonight, deep water, sharks and bait by month, past scores by month, the rules
//   sitemap.xml, robots.txt, 404.html, CNAME, .nojekyll
// The workflow publishes that folder to the "site" branch, which GitHub Pages serves at SITE below.
// Beach names only: no GPS coordinates are ever written to these pages.
'use strict';
const fs = require('fs');
const path = require('path');

const SITE = 'https://beaches.sharkleashfishing.com';            // where GitHub Pages serves the site (custom domain)
const APP = 'https://www.sharkleashfishing.com/shark-fishing-laws'; // the full app; ?beach=<id> opens one beach
const ALERTS = 'https://www.sharkleashfishing.com/alerts';
const IOS = 'https://apps.apple.com/app/sharkleash/id6848730847';
// Apple campaign tags (Dec 31 2026, David): App Store Connect > Analytics > Campaigns shows downloads by ct once a tag has 5 installs. pt is SharkLeash's own ID from Apple.
const IOS_PT = '130016963';
const iosTag = ct => `${IOS}?pt=${IOS_PT}&ct=${ct}&mt=8`;
const ANDROID = 'https://play.google.com/store/apps/details?id=com.sharkleashfishing.app';
const STORES = `<p style="text-align:center;margin:8px 0"><b>Get the free SharkLeash app:</b> <a href="${iosTag('beachpages')}" rel="noopener">App Store</a> · <a href="${ANDROID}&utm_source=beachpages&utm_medium=organic" rel="noopener">Google Play</a></p>`;
const SHOP = 'https://shop.sharkleashfishing.com';
const SHARED_URL = 'https://sharkleashdevelopment.github.io/sharkleash-data/shark-data.json';
const GA_ID = 'G-43HGHLWLB5';   // SharkLeash Google Analytics (same ID as the main site and /app/); counts visits to these pages. Added Dec 26 2026 (David)
const UTM = 'utm_source=beachpages&utm_medium=organic&utm_campaign=seo';
// Shopify product handles (shop.sharkleashfishing.com/products/<handle>). Update here if a product's URL changes.
const GEN2 = 'sharkleash-gen-2-land-based-shark-leader-1';
const COASTAL = 'sharkleash-coastal-drop-red-drum-drone-kayak-drop-rig';
const GULF_STATES = ['TX', 'LA', 'MS', 'AL'];
// Drone page (/shark-fishing-drone/): states whose drone status is disputed are left out of "drone beaches tonight" even though
// shark-data.json doesn't mark them banned. TX: TPWD says drone drops break the federal Airborne Hunting Act. LA: state law bans aircraft-assisted fishing.
const DRONE_UNCLEAR = ['TX', 'LA'];
const DRONE_PATH = 'shark-fishing-drone';
const BOOKER_PATH = 'book-the-bite', OLD_BOOKER_PATH = 'sharkbooker';
const CHARTERS_URL = 'https://sharkleashdevelopment.github.io/sharkleash-data/charters.json';
const GUIDE_IG = 'https://www.instagram.com/sharkleash/';
const GULF_REGIONS = ['FL-SW', 'FL-PAN'];   // Florida's Gulf side in shark-data.json

const SPN = {sk:'Silky',bn:'Blacknose',sb:'Sandbar',st:'Sand tiger',du:'Dusky',bt:'Blacktip',sp:'Spinner',sn:'Atlantic sharpnose',bo:'Bonnethead',
  ft:'Finetooth',bu:'Bull',le:'Lemon',ti:'Tiger',nu:'Nurse',sh:'Scalloped hammerhead',gh:'Great hammerhead',sm:'Smooth dogfish',sd:'Spiny dogfish',wh:'White shark'};
const PROT_ALL = ['sb','st','du'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const LVL = ['', 'Occasional', 'Common', 'Peak'];
const DIRS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => (v == null || v === '' || isNaN(+v)) ? null : +v;
const compass = deg => DIRS[Math.round(((+deg % 360) + 360) % 360 / 22.5) % 16];

function nyTime(iso) {
  try { return new Date(iso).toLocaleString('en-US', {timeZone:'America/New_York', weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}) + ' ET'; }
  catch (e) { return ''; }
}

async function loadShared() {
  if (process.env.SHARED_FILE) return JSON.parse(fs.readFileSync(process.env.SHARED_FILE, 'utf8'));
  for (let t = 0; t < 3; t++) {
    try { const r = await fetch(SHARED_URL + '?t=' + Date.now()); if (r.ok) return await r.json(); } catch (e) {}
    await new Promise(z => setTimeout(z, 1500));
  }
  throw new Error('could not load shark-data.json');
}

/* Book the Bite guides: only charters marked live in charters.json (previews stay hidden) */
async function loadCharters() {
  try {
    if (process.env.CHARTERS_FILE) return (JSON.parse(fs.readFileSync(process.env.CHARTERS_FILE, 'utf8')).charters || []).filter(c => c.live);
    const r = await fetch(CHARTERS_URL + '?t=' + Date.now()); if (r.ok) return ((await r.json()).charters || []).filter(c => c.live);
  } catch (e) {}
  return [];
}
const telFmt = p => { p = String(p || '').replace(/\D/g, ''); return p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p; };

/* average past score, water temp and share of 70+ nights for each calendar month, from data/past/<id>.json */
function pastByMonth(id) {
  const f = 'data/past/' + id + '.json';
  if (!fs.existsSync(f)) return null;
  let p; try { p = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; }
  const fi = p.fields || ['score','wind_mph','wind_dir','waves_ft','water_f','high_tide_in_window'];
  const iS = fi.indexOf('score'), iW = fi.indexOf('water_f');
  const m = MON.map(() => ({n:0, s:0, g:0, h:0, wn:0, w:0}));
  let first = null, last = null;
  Object.keys(p.days || {}).forEach(d => {
    const row = p.days[d]; if (!Array.isArray(row)) return;
    const sc = num(row[iS]); if (sc == null) return;
    const k = +d.slice(5, 7) - 1; if (!(k >= 0 && k < 12)) return;
    const x = m[k]; x.n++; x.s += Math.min(sc, 100); if (sc >= 70) x.g++; if (sc >= 90) x.h++;
    const wt = num(row[iW]); if (wt != null) { x.wn++; x.w += wt; }
    if (!first || d < first) first = d; if (!last || d > last) last = d;
  });
  if (!first) return null;
  return {first, last, m: m.map(x => x.n ? {avg: Math.round(x.s / x.n), good: Math.round(100 * x.g / x.n), great: Math.round(100 * x.h / x.n), wt: x.wn ? Math.round(x.w / x.wn) : null, n: x.n} : null)};
}

const CSS = `*{box-sizing:border-box}body{margin:0;background:#07131c;color:#e8f4fa;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
a{color:#6ee7ff}main{max-width:820px;margin:0 auto;padding:18px 16px 40px}header.top{background:#000;border-bottom:1px solid #1a1a1a}
header.top div{max-width:820px;margin:0 auto;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px}
header.top a.brand{display:flex;align-items:center;gap:10px;text-decoration:none}header.top .wm{position:relative;display:inline-block;font:900 24px/1 Arial,Helvetica,sans-serif;letter-spacing:-1.4px;color:#fff}.top .wm:after{content:'';position:absolute;left:0;right:0;top:52%;height:3px;margin-top:-1.5px;background:#ff0000}.top a.brand small{color:#9fb3c4;font:700 12px Arial,Helvetica,sans-serif;letter-spacing:.04em}
nav.crumb{font-size:13.5px;color:#9fb8c6;margin:4px 0 10px}nav.crumb a{color:#9fb8c6}
h1{font-size:28px;line-height:1.2;margin:6px 0 6px;color:#fff}h2{font-size:21px;margin:30px 0 10px;color:#fff}h3{font-size:17px;margin:18px 0 6px;color:#fff}
.lead{color:#c3d8e3;margin:0 0 14px}.card{background:#0d2332;border:1px solid #1b4256;border-radius:16px;padding:16px;margin:12px 0}
.score{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.big{font-size:52px;font-weight:900;line-height:1;color:#fff}.big small{font-size:18px;color:#9fb8c6;font-weight:700}
.pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:800;background:#123a4d;color:#6ee7ff;margin:2px 4px 2px 0}
.pill.red{background:#3a1416;color:#ff8a8a}.pill.grn{background:#12341f;color:#7ee787}
dl.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px;margin:12px 0 0}dl.facts div{background:#0a1c28;border-radius:12px;padding:8px 10px}
dl.facts dt{font-size:12.5px;color:#9fb8c6;text-transform:uppercase;letter-spacing:.04em}dl.facts dd{margin:2px 0 0;font-weight:800;color:#fff}
.flag{background:#3a1416;border:1px solid #6b2226;color:#ffd0d0;border-radius:12px;padding:10px 12px;margin:12px 0 0;font-weight:700}
table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}table.mo{font-size:13px}table.mo td,table.mo th{padding:5px 2px;text-align:center}table.mo th:first-child,table.mo td:first-child{text-align:left;padding-right:6px}.pill.sm{font-size:10.5px;padding:1px 6px}th,td{padding:6px 6px;border-bottom:1px solid #16384a;text-align:left;vertical-align:top}
th{color:#9fb8c6;font-weight:700;font-size:12.5px;text-transform:uppercase;letter-spacing:.03em}.wrap{overflow-x:auto}
td.l3{color:#7ee787;font-weight:800}td.l2{color:#c8f5cf}td.l1{color:#9fb8c6}.muted{color:#9fb8c6;font-size:14px}
ul.rules{padding-left:18px}ul.rules li{margin:6px 0}.cta{display:block;text-align:center;font-weight:900;font-size:17px;color:#fff;text-decoration:none;border-radius:14px;padding:14px;margin:10px 0;background:linear-gradient(135deg,#ff2b2b,#ff6a00)}
.cta.alt{background:#123040;border:1px solid #6ee7ff;color:#6ee7ff}ul.list{list-style:none;padding:0;margin:0;columns:2 240px}ul.list li{margin:4px 0;break-inside:avoid}
.sc{display:inline-block;min-width:34px;text-align:center;font-weight:900;border-radius:8px;padding:0 6px;margin-right:6px;background:#123a4d;color:#fff}
.sc.hi{background:#1f6b35}.sc.md{background:#6b5a12}.sc.lo{background:#3a2a2a}footer{color:#7f98a6;font-size:13px;margin-top:36px;border-top:1px solid #16384a;padding-top:14px}`;

function page({title, desc, canon, body, crumbs, app, image}) {
  const ga = GA_ID ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');</script>` : '';
  const ld = crumbs && crumbs.length ? `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c[0],item:c[1]}))})}</script>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canon}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}"><meta property="og:type" content="website">${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">` : ''}
<meta name="apple-itunes-app" content="app-id=6848730847, affiliate-data=pt=${IOS_PT}&amp;ct=smartbanner&amp;mt=8, app-argument=${esc(app || APP)}"><meta name="theme-color" content="#07131c"><style>${CSS}</style>${ga}${ld}</head><body>
<div id="slab" hidden style="background:#111;border-bottom:1px solid #262626;font-family:Arial,Helvetica,sans-serif"><div style="max-width:820px;margin:0 auto;padding:8px 12px;display:flex;align-items:center;gap:10px"><button type="button" id="slab-x" aria-label="Close" style="background:none;border:0;color:#8a8a8a;font-size:20px;line-height:1;padding:4px 6px;cursor:pointer">&times;</button><img src="https://sharkleashdevelopment.github.io/sharkleash-data/app-icon-120.png" alt="" width="44" height="44" style="border-radius:10px;flex:0 0 auto"><div style="flex:1;min-width:0;line-height:1.25"><b style="color:#fff;font-size:15px">SharkLeash</b><br><span style="color:#a8a8a8;font-size:12.5px">Free on Google Play</span></div><a id="slab-go" href="${ANDROID}&utm_source=beachpages&utm_medium=androidbanner" style="flex:0 0 auto;background:#ff2b2b;color:#fff;font-weight:900;font-size:14px;text-decoration:none;padding:8px 16px;border-radius:18px">Get</a></div></div>
<header class="top"><div><a class="brand" href="${SITE}/" aria-label="SharkLeash Beach Conditions home"><span class="wm">SharkLeash</span><small>Beach Conditions</small></a><a id="openapp" href="${app || APP + '?' + UTM}">Open the app</a></div></header>
<script>/* Dec 22 2026: phones go to their store page, which shows Open when the app is installed and Get/Install when it is not. iPhone Safari also shows Apple's Smart App Banner (meta apple-itunes-app). Computers keep the web app. */(function(){var a=document.getElementById('openapp'),u=navigator.userAgent||'';if(!a)return;if(/Android/i.test(u)){a.href='${ANDROID}&utm_source=beachpages&utm_medium=openapp';var bn=document.getElementById('slab'),cl=0;try{cl=+localStorage.getItem('slab_x')||0;}catch(e){}if(bn&&Date.now()-cl>7*864e5){bn.hidden=false;document.getElementById('slab-x').onclick=function(){bn.hidden=true;try{localStorage.setItem('slab_x',Date.now());}catch(e){}};}}else if(/iPhone|iPad|iPod/i.test(u))a.href='${iosTag('beachpages')}';})();/* Dec 22 2026: every App Store / Google Play tap is counted (app_store_tap: store, spot) */(function(){if(window.__slAst)return;window.__slAst=1;document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.href||'',st=/apps\.apple\.com|itunes\.apple\.com/.test(h)?'app_store':/play\.google\.com/.test(h)?'google_play':'';if(!st)return;var s=a.id||((a.closest('[id]')||{}).id)||'link';try{if(window.gtag)gtag('event','app_store_tap',{store:st,spot:s,page_kind:'beach_page'});}catch(x){}},true);})();</script>
<main>${body}
${STORES}
<footer>Drop Score and conditions come from NOAA and National Weather Service data, rescored every hour by SharkLeash. The Drop Score estimates how good the conditions are; the sharks still decide.
Rules are summarized from posted law and official pages only; always check the linked source before you fish. Free to use. Built by <a href="https://www.sharkleashfishing.com/?${UTM}">SharkLeash</a>, hand-tied shark rigs from Virginia.</footer>
</main></body></html>`;
}

/* "Apr–Jun, Oct–Nov" from a 12-digit month string (2+ = running), wrapping Dec into Jan */
function monthRuns(p) {
  const on = MON.map((m, i) => +String(p).charAt(i) >= 2);
  if (on.every(Boolean)) return 'year-round';
  if (!on.some(Boolean)) return 'occasional';
  let start = on.indexOf(false); const runs = [];
  for (let k = 1; k <= 12; k++) { const i = (start + k) % 12; if (on[i] && !on[(i + 11) % 12]) runs.push([i, i]); if (on[i]) runs[runs.length - 1][1] = i; }
  return runs.map(r => r[0] === r[1] ? MON[r[0]] : MON[r[0]] + '–' + MON[r[1]]).join(', ');
}
function scoreClass(s) { return s >= 75 ? 'hi' : s >= 55 ? 'md' : 'lo'; }

async function build(outDir) {
  const J = await loadShared();
  const GUIDES = await loadCharters();
  const BB = JSON.parse(fs.readFileSync('data/best-beaches.json', 'utf8'));
  const tonight = {}; (BB.beaches || []).forEach(b => { tonight[b.id] = b; });
  const STATES = {}; (J.states || []).forEach(s => { STATES[s.ab] = s; });
  const SPM = Object.assign({}, J.speciesByMonth || {}, J.speciesByRegion || {});
  const BAITM = J.baitByRegion || {};
  const BAITN = {}; (J.baitSpecies || []).forEach(b => { BAITN[b.code] = b.short || b.name; });
  const PROT = J.protected || {};
  const DL = J.droneLabels || {};
  const updated = BB.updated ? nyTime(BB.updated) : '';
  const beaches = (J.beaches || []).filter(b => b.id && b.name && b.state);
  const byState = {};
  beaches.forEach(b => { (byState[b.state] = byState[b.state] || []).push(b); });
  const BYID = {}; beaches.forEach(b => { BYID[b.id] = b; });
  // Pinned guides first ("pin": 1, 2, ... in charters.json, lowest first), the rest A to Z. The first pinned guide's photo is
  // the Book the Bite share image. Gillikin's (Chip) is pin 1 (David, Dec 22, 2026).
  const pinOf = g => +g.pin > 0 ? +g.pin : 1e9;
  const guideOrder = (a, c) => pinOf(a) - pinOf(c) || a.name.localeCompare(c.name);
  const gLink = g => g.url ? `${esc(g.url)}${g.url.indexOf('?') < 0 ? '?' : '&'}utm_source=bookthebite&utm_medium=referral` : (g.phone ? `tel:${String(g.phone).replace(/\D/g, '')}` : '');
  function guideMini(g) {
    return `<div style="display:flex;gap:12px;align-items:center;margin:10px 0">${g.photo ? `<img src="${esc(g.photo)}" alt="${esc(g.name)}" width="88" height="70" loading="lazy" style="width:88px;height:70px;object-fit:cover;border-radius:10px;flex:0 0 auto">` : ''}<div><a href="${gLink(g)}" rel="noopener"><b>${esc(g.name)}</b></a>${g.phone ? ` · <a href="tel:${String(g.phone).replace(/\D/g, '')}">${esc(telFmt(g.phone))}</a>` : ''}<div class="muted">${esc(g.blurb || '')}</div></div></div>`;
  }
  const stateOrder = (J.states || []).map(s => s.ab).filter(ab => byState[ab]);
  Object.keys(byState).forEach(ab => { if (stateOrder.indexOf(ab) < 0) stateOrder.push(ab); });
  const stName = ab => (STATES[ab] && STATES[ab].name) || ab;
  const urls = [];
  const write = (rel, html) => { const f = path.join(outDir, rel); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, html); };

  function rulesBlock(b, st) {
    const S = STATES[st] || {}; let h = '';
    if (S.summary) h += `<p class="lead">${esc(S.summary)}</p>`;
    const items = [];
    (S.rules || []).forEach(r => items.push(`<li><b>${esc(r.label)}:</b> ${esc(r.text)}</li>`));
    if (S.drone) items.push(`<li><b>${esc(DL[S.drone.status] || 'Drone bait drops')}.</b> ${esc(S.drone.note || '')} <a href="${SITE}/${DRONE_PATH}/">Drone rules for every state</a></li>`);
    if (b && b.localRules) items.push(`<li><b>At ${esc(b.name)}:</b> ${esc(b.localRules)}</li>`);
    if (b && b.noDrones) items.push(`<li><b>No drones:</b> ${esc(b.noDrones)}.</li>`);
    if (b && b.localBan) items.push(`<li><b>Local ban:</b> ${esc(typeof b.localBan === 'string' ? b.localBan : 'shark fishing is restricted here, see the source below')}</li>`);
    if (J.coastWide) items.push(`<li><b>Everywhere:</b> ${esc(J.coastWide)}</li>`);
    if (items.length) h += `<ul class="rules">${items.join('')}</ul>`;
    const src = (S.sources || []).filter(x => x && x.url);
    if (src.length) h += `<p class="muted">Sources: ${src.map(x => `<a href="${esc(x.url)}" rel="nofollow noopener" target="_blank">${esc(x.title || x.url)}</a>`).join(' · ')}</p>`;
    const chk = (b && b.rulesChecked) || S.lastVerified;
    if (chk) h += `<p class="muted">Last checked against posted law: ${esc(chk)}. Rules change, so check the source before you fish.</p>`;
    return h;
  }

  /* ---------- beach pages ---------- */
  beaches.forEach(b => {
    const st = b.state, S = STATES[st] || {}, T = tonight[b.id] || null;
    const full = `${b.name}, ${st}`, url = `${SITE}/${b.id}/`;
    const rk = b.speciesRegion && SPM[b.speciesRegion] ? b.speciesRegion : st;
    const prot = PROT_ALL.concat(PROT[st] || []);
    const past = pastByMonth(b.id);
    const appLink = `${APP}?beach=${encodeURIComponent(b.id)}&${UTM}`;
    let body = `<nav class="crumb"><a href="${SITE}/">All beaches</a> › <a href="${SITE}/${st.toLowerCase()}/">${esc(stName(st))}</a> › ${esc(b.name)}</nav>
<h1>${esc(b.name)}, ${esc(st)} shark fishing</h1>
<p class="lead">Tonight's shark fishing conditions at ${esc(b.name)}, how far out the deep water is, which sharks and baits show up each month, and the shark fishing rules for ${esc(b.name)} and ${esc(stName(st))}.</p>`;

    // tonight
    if (T) {
      const w = T.w || {}, cl = T.clarity || {};
      const facts = [];
      if (num(w.avg) != null) facts.push(['Wind', `${Math.round(w.avg)} mph ${esc(w.dir || '')}`]);
      if (num(T.wv) != null) facts.push(['Waves', `${(+T.wv).toFixed(1).replace(/\.0$/, '')} ft`]);
      if (num(T.wt) != null) facts.push(['Water temp', `${Math.round(T.wt)}°F`]);
      if (cl.rating) facts.push(['Water clarity', `${esc(cl.rating)}${Array.isArray(cl.vis) ? ` (${cl.vis[0]}–${cl.vis[1]} ft)` : ''}`]);
      if (T.tide && T.tide.high) facts.push(['High tide', esc(nyTime(T.tide.high).replace(/^\w+, /, ''))]);
      if (w.front) facts.push(['Front', 'Coming in the window']);
      const pills = [], rel = T.release || [];
      (T.sharks || []).filter(n => rel.indexOf(n) < 0).forEach(n => pills.push(`<span class="pill grn">${esc(n)}</span>`));
      (T.maybe || []).filter(n => rel.indexOf(n) < 0).forEach(n => pills.push(`<span class="pill">${esc(n)} (maybe)</span>`));
      (T.release || []).forEach(n => pills.push(`<span class="pill red">${esc(n)} (release)</span>`));
      body += `<section class="card"><h2 style="margin-top:0">Tonight at ${esc(b.name)}</h2>
<div class="score"><div class="big">${esc(T.score)}<small>/100</small></div><div><b>SharkLeash Drop Score</b><br><span class="muted">For the evening window${w.start ? ' starting ' + esc(nyTime(w.start)) : ''}. Updated ${esc(updated)}.</span></div></div>
<dl class="facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>
${pills.length ? `<h3>Sharks in the water temperature range tonight</h3><div>${pills.join('')}</div>` : `<p class="muted">No target sharks in range for tonight's water temperature.</p>`}
${(T.bait || []).length ? `<p class="muted"><b>Bait running:</b> ${T.bait.map(x => esc(Array.isArray(x) ? x[0] : x)).join(', ')}</p>` : ''}
${T.flag ? `<div class="flag">⚠️ ${esc(T.flag)}</div>` : ''}
<a class="cta" href="${appLink}">See the live map, tide and wind for ${esc(b.name)}</a></section>`;
    } else {
      body += `<section class="card"><p>Tonight's score for ${esc(b.name)} isn't available right now.</p><a class="cta" href="${appLink}">Open ${esc(b.name)} in the app</a></section>`;
    }

    // deep water
    const dp = b.depth || {};
    if (dp.to10ftYd != null || dp.to15ftYd != null) {
      const yd = v => String(v).startsWith('>') ? `more than ${String(v).slice(1)} yards` : `about ${v} yards`;
      body += `<h2>How far out is the deep water?</h2><p>From the low-tide waterline at ${esc(b.name)}, the bottom reaches 10 feet ${dp.to10ftYd != null ? yd(dp.to10ftYd) : 'at an unknown distance'} out${dp.to15ftYd != null ? ` and 15 feet ${yd(dp.to15ftYd)} out` : ''}.${num(b.faces) != null ? ` The beach faces ${compass(b.faces)}, so ${compass(b.faces)} winds blow straight onshore.` : ''}</p>
<p class="muted">Measured from ${dp.src ? `${esc(dp.src)}${dp.srcFor ? ' (10 ft) and the NOAA seafloor map (15 ft)' : ''}` : 'NOAA seafloor depth data'}${dp.confidence ? ` (confidence: ${esc(dp.confidence)})` : ''}. Sandbars move, so use it as a guide for how far to drop or kayak a bait.</p>`;
    }

    // sharks by month
    const sp = SPM[rk] || [];
    if (sp.length) {
      const rows = sp.filter(r => SPN[r[0]]).map(r => {
        const isP = prot.indexOf(r[0]) >= 0;
        return `<tr><th scope="row">${esc(SPN[r[0]])}${isP ? '<br><span class="pill red sm">release</span>' : ''}</th>${MON.map((m, i) => { const l = +String(r[1]).charAt(i) || 0; return `<td class="l${l}" title="${LVL[l] || 'Not usually'}">${l ? ['', '·', '●', '★'][l] : ''}</td>`; }).join('')}</tr>`;
      }).join('');
      body += `<h2>Which sharks are at ${esc(b.name)}, month by month</h2>
<p class="muted">★ peak · ● common · · occasional. Sharks marked "release" are prohibited in ${esc(stName(st))} waters and must be released.</p>
<div class="wrap"><table class="mo"><thead><tr><th>Shark</th>${MON.map(m => `<th title="${m}">${m.charAt(0)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }

    // past scores by month
    if (past && past.m.some(Boolean)) {
      const y0 = past.first.slice(0, 4), y1 = past.last.slice(0, 4);
      const best = past.m.map((x, i) => [x ? x.avg : -1, i]).sort((a, c) => c[0] - a[0]).slice(0, 3).filter(x => x[0] >= 0).map(x => MON[x[1]]);
      body += `<h2>Best months to shark fish ${esc(b.name)}</h2>
<p>Based on every evening from ${esc(y0)} to ${esc(y1)}, scored with today's Drop Score formula, the best months at ${esc(b.name)} are usually <b>${best.join(', ')}</b>.</p>
<div class="wrap"><table><thead><tr><th>Month</th><th>Avg Drop Score</th><th>Evenings 70+</th><th>Avg water temp</th></tr></thead><tbody>
${past.m.map((x, i) => x ? `<tr><td>${MON[i]}</td><td><span class="sc ${scoreClass(x.avg)}">${x.avg}</span></td><td>${x.good}%</td><td>${x.wt != null ? x.wt + '°F' : '–'}</td></tr>` : '').join('')}
</tbody></table></div><p class="muted">Past scores are rebuilt from archived NOAA and weather model data, not from catches.</p>`;
    }

    // bait
    const bt = BAITM[rk] || BAITM[st] || [];
    if (bt.length) {
      const mo = new Date().getMonth();
      const now = bt.filter(r => +String(r[1]).charAt(mo) >= 2).map(r => BAITN[r[0]] || r[0]);
      body += `<h2>Shark bait at ${esc(b.name)}</h2>
<p>${now.length ? `Running in ${MON[mo]}: <b>${esc(now.join(', '))}</b>.` : `Not much fresh bait running in ${MON[mo]}.`} By season: ${bt.map(r => `${esc(BAITN[r[0]] || r[0])} (${monthRuns(r[1])})`).join('; ')}.</p>`;
      const br = (J.baitRules || {})[st];
      if (br && br.length) body += `<p class="muted">Bait rules in ${esc(stName(st))}: ${esc(br.join(' '))}</p>`;
    }

    // Book the Bite: local guides who fish this beach
    const here = b.localBan ? [] : GUIDES.filter(g => (g.beaches || []).indexOf(b.id) >= 0).sort(guideOrder);
    if (here.length) body += `<h2>Shark fishing guides at ${esc(b.name)}</h2>
<section class="card"><div style="font-weight:900;font-size:20px">&#129416; Book the Bite</div><p class="muted" style="margin:2px 0 8px">Land-based shark guides who fish ${esc(b.name)}.</p>${here.map(guideMini).join('')}
<p><a href="${SITE}/${BOOKER_PATH}/">See every land-based shark fishing guide</a></p></section>`;

    // rules
    body += `<h2>Shark fishing rules at ${esc(b.name)}</h2>${rulesBlock(b, st)}`;

    // rigs: Gen 2 on every beach page; Gulf beaches also get the Coastal Drop (red drum only, never pitched for sharks)
    const gulf = GULF_STATES.indexOf(st) >= 0 || GULF_REGIONS.indexOf(b.speciesRegion) >= 0;
    body += `<h2>Rigs for ${esc(b.name)}</h2>
<section class="card"><h3 style="margin-top:0">Fishing sharks here? SharkLeash Gen 2</h3>
<p>Hand-tied land-based shark leader: 49-strand stainless wire, a barbless circle hook we crush and sharpen by hand, and a bite section you can swap when a shark swallows deep. Built for drone and kayak drops.</p>
<a class="cta" href="${SHOP}/products/${GEN2}?${UTM}&utm_content=gen2">Shop the Gen 2</a></section>
${gulf ? `<section class="card"><h3 style="margin-top:0">After bull reds? SharkLeash Coastal Drop</h3>
<p>A drone and kayak drop rig made for red drum, one of the Gulf's most popular surf targets. It's built for fish without teeth, so use the Gen 2 for sharks.</p>
<a class="cta alt" href="${SHOP}/products/${COASTAL}?${UTM}&utm_content=coastal">Shop the Coastal Drop</a></section>` : ''}
<a class="cta alt" href="${ALERTS}?${UTM}">Get an email when ${esc(b.name)} lights up</a>`;

    // nearby
    const others = byState[st].filter(x => x.id !== b.id).sort((a, c) => ((tonight[c.id] || {}).score || 0) - ((tonight[a.id] || {}).score || 0));
    if (others.length) body += `<h2>Other ${esc(stName(st))} beaches tonight</h2><ul class="list">${others.map(x => { const s = (tonight[x.id] || {}).score; return `<li>${s != null ? `<span class="sc ${scoreClass(s)}">${s}</span>` : ''}<a href="${SITE}/${x.id}/">${esc(x.name)}</a></li>`; }).join('')}</ul>`;


    const desc = T ? `${full} shark fishing tonight: Drop Score ${T.score}/100${num(T.wt) != null ? `, ${Math.round(T.wt)}°F water` : ''}, wind, waves, sharks running, how far out the deep water is, and the shark fishing rules. Updated every hour.`
                   : `${full} shark fishing: conditions, deep water distance, sharks and bait by month, and the shark fishing rules.`;
    write(`${b.id}/index.html`, page({title: `${full} Shark Fishing: Tonight's Conditions & Rules | SharkLeash`, desc, canon: url, body, app: appLink,
      crumbs: [['All beaches', SITE + '/'], [stName(st), `${SITE}/${st.toLowerCase()}/`], [b.name, url]]}));
    urls.push(url);
  });

  /* ---------- state pages ---------- */
  stateOrder.forEach(ab => {
    const list = byState[ab].slice().sort((a, c) => ((tonight[c.id] || {}).score || 0) - ((tonight[a.id] || {}).score || 0));
    const url = `${SITE}/${ab.toLowerCase()}/`, nm = stName(ab);
    const body = `<nav class="crumb"><a href="${SITE}/">All beaches</a> › ${esc(nm)}</nav><h1>${esc(nm)} shark fishing: beaches and rules</h1>
<p class="lead">Tonight's SharkLeash Drop Score for ${list.length} ${esc(nm)} beach${list.length === 1 ? '' : 'es'}, best first. Updated ${esc(updated)}.</p>
<ul class="list">${list.map(x => { const s = (tonight[x.id] || {}).score; return `<li>${s != null ? `<span class="sc ${scoreClass(s)}">${s}</span>` : ''}<a href="${SITE}/${x.id}/">${esc(x.name)}</a></li>`; }).join('')}</ul>
<h2>${esc(nm)} shark fishing rules</h2>${rulesBlock(null, ab)}
<a class="cta" href="${APP}?${UTM}">Open the free SharkLeash app</a>`;
    write(`${ab.toLowerCase()}/index.html`, page({title: `${nm} Shark Fishing: Beaches, Conditions & Rules | SharkLeash`,
      desc: `Shark fishing in ${nm}: tonight's Drop Score for ${list.length} beaches, plus ${nm}'s shark fishing and drone bait-drop rules. Updated every hour.`,
      canon: url, body, crumbs: [['All beaches', SITE + '/'], [nm, url]]}));
    urls.push(url);
  });

  /* ---------- drone page: shark fishing with a drone ---------- */
  {
    const url = `${SITE}/${DRONE_PATH}/`;
    const st = ab => (STATES[ab] && STATES[ab].drone) || {};
    const LBL = {ban: ['Banned', 'red'], limit: ['Restricted', ''], none: ['No state ban', 'grn']};
    const banned = stateOrder.filter(ab => st(ab).status === 'ban');
    const limited = stateOrder.filter(ab => st(ab).status === 'limit');
    const ok = b => st(b.state).status !== 'ban' && DRONE_UNCLEAR.indexOf(b.state) < 0 && !b.noDrones && !b.localBan;
    const dronePick = beaches.filter(b => ok(b) && tonight[b.id] && !/shark fishing banned/i.test(tonight[b.id].flag || '') && !tonight[b.id].redtide)
      .sort((a, c) => (tonight[c.id].raw || 0) - (tonight[a.id].raw || 0)).slice(0, 10);
    const noDr = beaches.filter(b => b.noDrones);
    const okCount = beaches.filter(ok).length;
    const yd = v => v == null ? '' : String(v).startsWith('>') ? `${String(v).slice(1)}+ yd` : `${v} yd`;
    const names = arr => arr.map(stName);
    const list = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    const fl = st('FL').note || '';
    const faq = [
      ['Is shark fishing with a drone legal?', `It depends on the state and the beach. ${list(names(banned))} ban drone bait drops from shore. ${list(names(limited.filter(ab => DRONE_UNCLEAR.indexOf(ab) < 0)))} allow them with limits. In ${list(names(DRONE_UNCLEAR))} they're disputed. The other states have no state drone fishing rule, but parks, National Seashores and some towns still ban drones, and FAA drone rules apply everywhere. ${okCount} of the ${beaches.length} beaches SharkLeash scores have no drone ban we know of.`],
      ['Which states ban drone fishing for sharks?', `${list(names(banned))}. ${banned.map(ab => `${stName(ab)}: ${st(ab).note}`).join(' ')}`],
      ['Do I need a permit to drone drop for sharks in Florida?', fl || 'Check Florida FWC rules before you fish.'],
      ['Can you fly a drone at a National Seashore?', 'No. Drones are banned in every National Seashore, including Cape Hatteras, Canaveral, Gulf Islands, Padre Island and Assateague.'],
      ['How far out should I drop a shark bait with a drone?', 'Past the sandbar and into deeper water, where sharks travel. Every SharkLeash beach page shows how far out the bottom reaches 10 and 15 feet at that beach, measured from NOAA seafloor data.'],
    ];
    const ld = {'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(q => ({'@type': 'Question', name: q[0], acceptedAnswer: {'@type': 'Answer', text: q[1]}}))};
    let body = `<nav class="crumb"><a href="${SITE}/">All beaches</a> › Shark fishing with a drone</nav>
<h1>Shark fishing with a drone: where it's legal and where to drop tonight</h1>
<p class="lead">Drone drops get a shark bait past the bar and into deep water without a kayak. Here's where drone bait drops are legal, state by state, the beaches where drones aren't allowed, and tonight's best beaches to fly a bait out. Updated ${esc(updated)}.</p>
<section class="card"><h2 style="margin-top:0">Tonight's best drone beaches</h2>
<p class="muted">Top Drop Scores tonight at beaches with no known drone ban. ${esc(list(names(banned)))} are left out for their drone bans, and ${esc(list(names(DRONE_UNCLEAR)))} because drone drops there are disputed.</p>
<div class="wrap"><table><thead><tr><th>Score</th><th>Beach</th><th>10 ft deep</th><th>Wind</th></tr></thead><tbody>
${dronePick.map(x => { const T = tonight[x.id], w = T.w || {}, d = (x.depth || {}).to10ftYd; return `<tr><td><span class="sc ${scoreClass(T.score)}">${T.score}</span></td><td><a href="${SITE}/${x.id}/">${esc(x.name)}, ${esc(x.state)}</a>${x.state === 'FL' ? ' <span class="pill sm">permit</span>' : ''}</td><td>${d != null ? esc(yd(d)) : '–'}</td><td>${num(w.avg) != null ? `${Math.round(w.avg)} mph ${esc(w.dir || '')}` : '–'}</td></tr>`; }).join('')}
</tbody></table></div>
<p class="muted">"10 ft deep" is how far out from the low-tide line the bottom reaches 10 feet. Florida drone drops need the state's shore-based shark fishing permit.</p>
<a class="cta" href="${APP}?${UTM}&utm_content=drone">Check the score for your beach</a>
<div style="display:flex;gap:8px"><a class="cta alt" style="flex:1;margin:0" href="${iosTag('beachpages')}" rel="noopener">App Store</a><a class="cta alt" style="flex:1;margin:0" href="${ANDROID}&utm_source=beachpages&utm_medium=organic&utm_content=drone" rel="noopener">Google Play</a></div></section>
<h2>Drone bait drop rules by state</h2>
<div class="wrap"><table><thead><tr><th>State</th><th>Drone drops</th><th>What to know</th></tr></thead><tbody>
${stateOrder.map(ab => { const d = st(ab), L = LBL[d.status] || ['Unknown', '']; return `<tr><td><a href="${SITE}/${ab.toLowerCase()}/">${esc(stName(ab))}</a></td><td><span class="pill ${L[1]}">${L[0]}</span></td><td>${esc(d.note || '')}</td></tr>`; }).join('')}
</tbody></table></div>
${J.coastWide ? `<p><b>Everywhere:</b> ${esc(J.coastWide)}</p>` : ''}<p class="muted">Summarized from posted law and official pages. Rules change, so check your state's page and its sources before you fly.</p>
<h2>Beaches where drones aren't allowed</h2>
<p>${noDr.length} beaches SharkLeash scores have their own no-drone rule, usually a National Seashore, a state or federal park, or a town rule, even where the state allows drone drops.</p>
${stateOrder.filter(ab => noDr.some(b => b.state === ab)).map(ab => { const L = noDr.filter(b => b.state === ab); return `<details class="card"><summary><b>${esc(stName(ab))}</b> <span class="muted">(${L.length})</span></summary><ul class="rules">${L.map(b => `<li><a href="${SITE}/${b.id}/">${esc(b.name)}</a> · ${esc(b.noDrones)}</li>`).join('')}</ul></details>`; }).join('')}
<h2>Drone drop tips</h2>
<ul class="rules">
<li><b>Check the score first.</b> The Drop Score weighs wind, waves, water temperature, tide and clarity for tonight's evening window. Strong onshore wind also makes the flight back harder.</li>
<li><b>Know how far to fly.</b> Every beach page shows how far out the bottom reaches 10 and 15 feet. That's where sharks cruise, usually past the outer bar.</li>
<li><b>Fly by the FAA rules.</b> Recreational flyers need to pass the free TRUST test, register drones over 250 grams, stay under 400 feet and keep the drone in sight. Don't fly over swimmers.</li>
<li><b>Use a leader built for the drop.</b> Heavy wire, a circle hook and a light enough rig for the drone to carry. Most states require non-offset circle hooks for sharks with natural bait.</li>
<li><b>Plan the release.</b> Sandbar, sand tiger and dusky sharks are the most common from shore and must be released. Keep them in the water.</li>
</ul>
<section class="card"><h3 style="margin-top:0">SharkLeash Gen 2, built for drone and kayak drops</h3>
<p>Hand-tied land-based shark leader: 49-strand stainless wire, a barbless circle hook we crush and sharpen by hand, and a bite section you can swap when a shark swallows deep.</p>
<a class="cta" href="${SHOP}/products/${GEN2}?${UTM}&utm_content=drone_gen2">Shop the Gen 2</a></section>
<h2>Shark fishing with a drone: questions</h2>
${faq.map(q => `<h3>${esc(q[0])}</h3><p>${esc(q[1])}</p>`).join('')}
<a class="cta alt" href="${ALERTS}?${UTM}&utm_content=drone">Get an email when your beach lights up</a>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
    write(`${DRONE_PATH}/index.html`, page({title: 'Shark Fishing with a Drone: Where It\'s Legal & Tonight\'s Best Beaches | SharkLeash',
      desc: `Shark fishing with a drone: drone bait drop rules for every state from Maine to Texas, ${noDr.length} beaches where drones aren't allowed, and tonight's best drone beaches by Drop Score. Updated every hour.`,
      canon: url, body, crumbs: [['All beaches', SITE + '/'], ['Shark fishing with a drone', url]]}));
    urls.push(url);
  }

  /* ---------- Book the Bite: every land-based shark fishing guide ---------- */
  {
    const url = `${SITE}/${BOOKER_PATH}/`;
    const list = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
    const gs = GUIDES.slice().sort(guideOrder);
    const PB = {}; const pbOf = id => (id in PB ? PB[id] : (PB[id] = pastByMonth(id)));
    const gBeaches = [...new Set(gs.flatMap(g => g.beaches || []))].filter(id => BYID[id] && !BYID[id].localBan);
    const monthPlan = gBeaches.map(id => { const p = pbOf(id); if (!p) return null; const x = BYID[id];
      return {n: `${x.name}, ${x.state}`, u: `${SITE}/${id}/`, g: gs.filter(g => (g.beaches || []).indexOf(id) >= 0).map(g => g.name), m: p.m.map(v => v && v.n >= 10 ? [v.great, v.avg] : null)}; }).filter(Boolean);
    const bestMonths = ids0 => { const ids = ids0.filter(id => BYID[id] && !BYID[id].localBan); const t = MON.map(() => ({g: 0, n: 0}));
      ids.forEach(id => { const p = pbOf(id); if (p) p.m.forEach((v, k) => { if (v && v.n >= 10) { t[k].g += v.great * v.n; t[k].n += v.n; } }); });
      return t.map((x, k) => x.n ? {k, pct: Math.round(x.g / x.n)} : null).filter(Boolean).sort((a, c) => c.pct - a.pct).slice(0, 3).sort((a, c) => a.k - c.k); };
    const stOf = g => [...new Set((g.beaches || []).map(id => (BYID[id] || {}).state).filter(Boolean))];
    const statesAll = stateOrder.filter(ab => gs.some(g => stOf(g).indexOf(ab) >= 0));
    const best = g => (g.beaches || []).map(id => BYID[id] && tonight[id] && !/shark fishing banned/i.test(tonight[id].flag || '') ? {b: BYID[id], s: tonight[id].score} : null).filter(Boolean).sort((a, c) => c.s - a.s)[0];
    const faq = [
      ['How do I book a land-based shark fishing charter?', 'Pick a guide below who fishes the beach you want, then call, text or book through their website. Each guide sets their own prices, dates and what is included.'],
      ['What is land-based shark fishing?', 'Fishing for sharks from the beach, pier or jetty instead of a boat. Baits are dropped past the sandbar by kayak or drone, and sharks are landed in the surf and released.'],
      ['When is the best night to go?', `Check the SharkLeash Drop Score for the beach. It rates tonight's evening window from 0 to 100 using wind, waves, water temperature, tide, clarity and which sharks are running, and it updates every hour.`],
      ['I run shark trips from the beach. How do I get listed?', `Book the Bite listings are free. Message SharkLeash on Instagram @sharkleash with your name, the beaches you fish, your website or booking link, and a photo.`],
    ];
    const ld = [{'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(q => ({'@type': 'Question', name: q[0], acceptedAnswer: {'@type': 'Answer', text: q[1]}}))},
      {'@context': 'https://schema.org', '@type': 'ItemList', name: 'Land-based shark fishing guides', itemListElement: gs.map((g, i) => ({'@type': 'ListItem', position: i + 1, item: Object.assign({'@type': 'LocalBusiness', name: g.name}, g.url ? {url: g.url} : {}, g.phone ? {telephone: '+1' + String(g.phone).replace(/\D/g, '')} : {}, g.photo ? {image: g.photo} : {}, {areaServed: (g.beaches || []).map(id => BYID[id] ? `${BYID[id].name}, ${BYID[id].state}` : null).filter(Boolean)})}))}];
    let body = `<nav class="crumb"><a href="${SITE}/">All beaches</a> › Book the Bite</nav>
<h1>Book the Bite: land-based shark fishing guides</h1>
<img src="https://sharkleashdevelopment.github.io/sharkleash-data/tiger-banner.jpg" alt="Open jaws of a tiger shark caught on a SharkLeash Moby Dick rig" width="780" height="310" style="display:block;width:100%;max-width:780px;height:auto;border-radius:12px;margin:8px 0 14px">
<p class="lead">Shark fishing charters from the beach, not a boat. Every guide here runs land-based shark trips, and each one is matched to the beaches they fish, with tonight's SharkLeash Drop Score so you can pick your night. ${gs.length} guides in ${list(statesAll.map(stName))}. Updated ${esc(updated)}.</p>
${gs.map(g => { const bb = (g.beaches || []).map(id => BYID[id]).filter(Boolean), t = best(g);
  return `<section class="card">${g.photo ? `<img src="${esc(g.photo)}" alt="${esc(g.name)} shark fishing" loading="lazy" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px">` : ''}
<h2 style="margin:10px 0 4px">${esc(g.name)}</h2><p style="margin:0 0 8px">${esc(g.blurb || '')}</p>
<p class="muted" style="margin:0 0 6px"><b>Beaches:</b> ${bb.map(x => `<a href="${SITE}/${x.id}/">${esc(x.name)}, ${esc(x.state)}</a>`).join(' · ')}</p>
${(bm => bm.length ? `<p class="muted" style="margin:0 0 6px"><b>Best months on their beaches:</b> ${bm.map(x => `${MON[x.k]} (${x.pct}% of nights 90+)`).join(' · ')}</p>` : '')(bestMonths(g.beaches || []))}
${t ? `<p style="margin:0 0 8px">Best Drop Score tonight on their beaches: <span class="sc ${scoreClass(t.s)}">${t.s}</span> ${esc(t.b.name)}</p>` : ''}
${g.url ? `<a class="cta" href="${gLink(g)}" rel="noopener">Book with ${esc(g.name)}</a>` : ''}${g.phone ? `<a class="cta alt" href="tel:${String(g.phone).replace(/\D/g, '')}">Call ${esc(telFmt(g.phone))}</a>` : ''}</section>`; }).join('')}
<h2>Plan by month: best guided beaches</h2>
<p class="muted">Booking ahead? Pick the month. Beaches are ranked by the share of nights that scored 90 or better in past years: the SharkLeash Drop Score run on each beach's weather and water records since 2021.</p>
<div id="sbm-tabs" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${MON.map((m, i) => `<button type="button" data-m="${i}" style="font:inherit;font-weight:800;padding:6px 10px;border-radius:999px;border:1px solid #1b4256;background:#0d2332;color:#c3d8e3;cursor:pointer">${m}</button>`).join('')}</div>
<div id="sbm-out"></div>
<script>(function(){var D=${JSON.stringify(monthPlan).replace(/</g, '\\u003c')},M=${JSON.stringify(MON)},F=['January','February','March','April','May','June','July','August','September','October','November','December'];
function draw(m){var r=D.filter(function(x){return x.m[m];}).sort(function(a,b){return b.m[m][0]-a.m[m][0]||b.m[m][1]-a.m[m][1];}).slice(0,10);
[].forEach.call(document.querySelectorAll('#sbm-tabs button'),function(b){var on=+b.getAttribute('data-m')===m;b.style.background=on?'#6ee7ff':'#0d2332';b.style.color=on?'#02080d':'#c3d8e3';});
document.getElementById('sbm-out').innerHTML=r.length?'<div class="wrap"><table><thead><tr><th>Beach</th><th>Nights 90+ in '+F[m]+'</th><th>Avg score</th><th>Guides</th></tr></thead><tbody>'+r.map(function(x){return '<tr><td><a href="'+x.u+'">'+x.n+'</a></td><td><b>'+x.m[m][0]+'%</b></td><td>'+x.m[m][1]+'</td><td>'+x.g.join(', ')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="muted">No history for '+F[m]+' yet.</p>';}
document.getElementById('sbm-tabs').addEventListener('click',function(e){var b=e.target.closest('button');if(b)draw(+b.getAttribute('data-m'));});
draw(new Date().getMonth());})();</script>
<h2>Shark fishing guides by state</h2>
${statesAll.map(ab => `<p><b><a href="${SITE}/${ab.toLowerCase()}/">${esc(stName(ab))}</a>:</b> ${gs.filter(g => stOf(g).indexOf(ab) >= 0).map(g => esc(g.name)).join(', ')}</p>`).join('')}
<section class="card"><h3 style="margin-top:0">Run land-based shark trips?</h3><p>Get your free Book the Bite listing on every beach you fish. Anglers checking the Drop Score for your beach see you and can book. Message us on <a href="${GUIDE_IG}" rel="noopener">Instagram @sharkleash</a>.</p></section>
<h2>Book the Bite questions</h2>
${faq.map(q => `<h3>${esc(q[0])}</h3><p>${esc(q[1])}</p>`).join('')}
<a class="cta" href="${APP}?${UTM}&utm_content=bookthebite">Check the score for your beach</a>
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('')}`;
    if (gs.length) {
      write(`${BOOKER_PATH}/index.html`, page({title: 'Book the Bite: Land-Based Shark Fishing Guides & Charters by Beach | SharkLeash',
        desc: `Book a land-based shark fishing guide. ${gs.length} beach shark fishing charters in ${statesAll.map(stName).join(', ')}, matched to the beaches they fish, with tonight's Drop Score.`,
        canon: url, body, crumbs: [['All beaches', SITE + '/'], ['Book the Bite', url]],
        image: (gs.find(g => g.photo) || {}).photo}));
      urls.push(url);
      /* Dec 22 2026: renamed from SharkBooker (too close to FishingBooker's "Booker" names). The old address forwards here and stays out of the sitemap. */
      write(`${OLD_BOOKER_PATH}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Book the Bite | SharkLeash</title><link rel="canonical" href="${url}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${url}"></head><body><p>Moved to <a href="${url}">Book the Bite</a>.</p></body></html>`);
    }
  }

  /* ---------- home page ---------- */
  /* same pick as the app's Top 5: no shark-fishing-ban or red-tide beaches, ranked by the raw score (no-drone beaches stay in) */
  const all = beaches.filter(b => tonight[b.id] && !/shark fishing banned/i.test(tonight[b.id].flag || '') && !tonight[b.id].redtide).sort((a, c) => (tonight[c.id].raw || 0) - (tonight[a.id].raw || 0)).slice(0, 5);
  let home = `<h1>Shark fishing conditions for ${beaches.length} beaches, Maine to Texas</h1>
<p class="lead">Every beach gets a SharkLeash Drop Score for tonight's evening window, rescored every hour from NOAA and National Weather Service data, plus how far out the deep water is, which sharks and baits show up each month, and the shark fishing rules. Updated ${esc(updated)}.</p>
<section class="card"><h2 style="margin-top:0">Tonight's top 5</h2><ul class="list" style="columns:1">${all.map(x => `<li><span class="sc ${scoreClass(tonight[x.id].score)}">${tonight[x.id].score}</span><a href="${SITE}/${x.id}/">${esc(x.name)}, ${esc(x.state)}</a></li>`).join('')}</ul>
<a class="cta" href="${APP}?${UTM}">Open the free SharkLeash app</a></section>
<p><a href="${SITE}/${DRONE_PATH}/"><b>Shark fishing with a drone:</b> where it's legal, state by state, and tonight's best drone beaches</a></p>
${GUIDES.length ? `<p><a href="${SITE}/${BOOKER_PATH}/"><b>&#129416; Book the Bite:</b> land-based shark fishing guides</a></p>` : ''}`;
  stateOrder.forEach(ab => {
    home += `<h2><a href="${SITE}/${ab.toLowerCase()}/" style="color:#fff">${esc(stName(ab))}</a></h2><ul class="list">${byState[ab].map(x => { const s = (tonight[x.id] || {}).score; return `<li>${s != null ? `<span class="sc ${scoreClass(s)}">${s}</span>` : ''}<a href="${SITE}/${x.id}/">${esc(x.name)}</a></li>`; }).join('')}</ul>`;
  });
  write('index.html', page({title: 'Shark Fishing Conditions by Beach, Maine to Texas | SharkLeash',
    desc: `Tonight's shark fishing Drop Score for ${beaches.length} East Coast and Gulf beaches, with deep water distance, sharks by month and shark fishing rules. Free, updated every hour.`,
    canon: SITE + '/', body: home}));
  urls.unshift(SITE + '/');

  write('404.html', page({title: 'Page not found | SharkLeash', desc: 'That beach page does not exist.', canon: SITE + '/', body: `<h1>That page isn't here</h1><p><a href="${SITE}/">See every beach</a></p>`}));
  const today = new Date().toISOString().slice(0, 10);
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // Dec 22 2026 (David): one link for bios (TikTok allows one). iPhone -> App Store, Android -> Google Play, computers -> the web app.
  write('app/index.html', `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Get the free SharkLeash app</title><meta name="description" content="Free shark fishing conditions, Drop Score and rules for every beach, Maine to Texas. iPhone and Android.">
<meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/app/">
<meta property="og:title" content="Get the free SharkLeash app"><meta property="og:description" content="Check the score: tonight's Drop Score for your beach.">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-43HGHLWLB5"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-43HGHLWLB5');
(function(){var u=navigator.userAgent||'',ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1),and=/Android/.test(u);
var rf=document.referrer||'',src=/Instagram/.test(u)||/instagram\\.com/.test(rf)?'instagram':/FBAN|FBAV|FB_IAB/.test(u)||/facebook\\.com/.test(rf)?'facebook':/musical_ly|Bytedance|TikTok|trill/i.test(u)||/tiktok\\.com/.test(rf)?'tiktok':'other';
var to=ios?'${iosTag('bio_')}'.replace('ct=bio_','ct=bio_'+src):and?'${ANDROID}&utm_source=bio&utm_medium=social&utm_content='+src:'${APP}?utm_source=bio&utm_medium=social';
var go=function(){if(go.d)return;go.d=1;location.replace(to);};
try{gtag('event','app_link',{store:ios?'app_store':and?'google_play':'web',from:src,transport_type:'beacon',event_callback:go});}catch(e){}
setTimeout(go,400);})();</script>
<style>body{margin:0;background:#07131b;color:#fff;font:17px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;text-align:center;padding:48px 20px}a.b{display:block;max-width:320px;margin:12px auto;padding:14px;border-radius:14px;background:#ff3b30;color:#fff;font-weight:800;text-decoration:none}a.w{color:#6ee7ff}</style></head>
<body><h1 style="font-size:24px">🦈 SharkLeash</h1><p>Opening the app store…</p>
<a class="b" href="${iosTag('bio_other')}">Download on the App Store</a><a class="b" href="${ANDROID}&utm_source=bio&utm_medium=social">Get it on Google Play</a>
<p><a class="w" href="${APP}">Or use it in your browser</a></p><p style="opacity:.6;font-size:13px">Check the score.</p></body></html>
`);
  write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  write('CNAME', SITE.replace(/^https?:\/\//, '') + '\n');
  write('.nojekyll', '');
  return urls.length;
}

if (require.main === module) {
  const out = process.argv[2] || 'site';
  build(out).then(n => console.log('Beach pages written: ' + n + ' pages')).catch(e => { console.log('Beach pages skipped: ' + e.message); });
}
module.exports = build;
