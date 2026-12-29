/* weekly.js (Dec 27, 2026, David): best evening this week for every beach, for the free Sunday push.
 * Writes data/weekly.json. Runs Sundays from .github/workflows/weekly.yml; the Alerts script reads the file and sends.
 *
 * It does not have its own scoring. It takes the scoring functions straight out of the app's own conditions.js, so the Sunday
 * number is worked out the same way as the "next 7 evenings" tiles on the beach page. If a function is renamed there, this
 * stops with an error instead of sending a wrong number.
 *
 * Nights scored: the coming Monday to Saturday evenings (tonight has its own alert).
 *   node weekly.js            all beaches (skips if this week's file is already there)
 *   FORCE=1 node weekly.js    redo it
 *   ONLY=palm-beach-fl,...    a few beaches, printed, nothing saved
 */
const fs = require('fs'), vm = require('vm');
const RAW = 'https://raw.githubusercontent.com/SharkLeashDevelopment/';
const UA = { 'User-Agent': 'weekly-score-job', Accept: 'application/geo+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(u, tries = 4) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(25000) });
      if (r.ok) return await r.json();
      throw new Error(r.status + ' ' + u);
    } catch (e) { if (k >= tries - 1 || /^404/.test(e.message)) throw e; }
    await sleep(1500 * (k + 1));
  }
}

/* one "function name(...){...}" cut out of the source: the shortest piece ending in } that is valid code */
function cutFn(src, name) {
  const at = src.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('conditions.js no longer has ' + name + '()');
  for (let end = src.indexOf('}', at); end > 0 && end - at < 20000; end = src.indexOf('}', end + 1)) {
    const code = src.slice(at, end + 1);
    try { new vm.Script('(' + code + ')'); return code; } catch (e) {}
  }
  throw new Error('could not read ' + name + '()');
}
function cutVar(src, name) { // var NAME=...;  or inside a "var a=..,NAME=.." list
  const m = new RegExp('(?:var |,)' + name + '=').exec(src);
  if (!m) throw new Error('conditions.js no longer has ' + name);
  const from = m.index + m[0].length;
  for (let i = from + 1; i < from + 5000; i++) {
    if (src[i] !== ',' && src[i] !== ';') continue;
    const v = src.slice(from, i);
    try { new vm.Script('(' + v + ')'); return 'var ' + name + '=' + v + ';'; } catch (e) {}
  }
  throw new Error('could not read ' + name);
}

const FNS = ['km', 'ymd', 'fmtT', 'durMs', 'waveAt', 'sunTimes', 'eveS', 'eveNext', 'fcLv', 'fcDirF', 'fcPrefF', 'fcOnF', 'fcScore', 'fcDeep', 'fcMax', 'fcDays'];
const VARS = ['FC_DIRS', 'FC_SPX', 'FC_TGT', 'FC_NOTGT_CAP', 'FC_PREF', 'FC_DIRDEG'];

function engine(src, sd) {
  const box = { Date, Math };
  vm.createContext(box);
  let code = 'var FC_ROWS=null,FC_SPM={},FC_REG={},FC_BAIT={};\n';
  VARS.forEach(v => { code += cutVar(src, v) + '\n'; });
  code += 'FC_DIRS.forEach(function(d,i){FC_DIRDEG[d]=i*22.5;});\n';
  FNS.forEach(f => { code += cutFn(src, f) + '\n'; });
  vm.runInContext(code, box);
  box.FC_SPM = sd.speciesByMonth || {}; box.FC_REG = sd.speciesByRegion || {}; box.FC_BAIT = sd.baitByRegion || {};
  return box;
}

let E;
/* same as waveFrom() on the page */
function wavesFrom(g) {
  const pr = g.properties, wh = pr.waveHeight, k = wh && wh.uom && /ft|foot/i.test(wh.uom) ? 1 : 3.28084;
  const gv = n => pr[n] && pr[n].values ? pr[n].values.filter(v => v.value !== null) : [];
  const vals = gv('waveHeight'), pv = gv('wavePeriod'), gu = gv('windGust'); let dv = gv('waveDirection');
  if (!dv.length) dv = gv('primarySwellDirection');
  const now = E.waveAt(vals, Date.now());
  if (now === null || now <= 0) return null;
  return { vals, k, pv: pv.length ? pv : null, dv: dv.length ? dv : null, gu: gu.length ? gu : null };
}
const OFF = [[0, 0.05], [-0.05, 0], [0, -0.05], [0, 0.12], [-0.12, 0], [0, -0.12]];
const pointsUrl = (a, o) => 'https://api.weather.gov/points/' + (+a.toFixed(4)) + ',' + (+o.toFixed(4));

async function pullBeach(b) {
  let p = (await get(pointsUrl(b.lat, b.lon))).properties, P = null;
  try { P = (await get(p.forecastHourly)).properties.periods; } catch (e) {
    // a few island and point beaches sit on a water-only square with no hourly forecast: use the nearest square that has one
    for (const o of [...OFF, [0.12, 0], [0.05, 0], [0.2, 0], [0, 0.2], [0, -0.2], [0.3, 0]]) {
      try { const q = (await get(pointsUrl(b.lat + o[0], b.lon + o[1]), 2)).properties; P = (await get(q.forecastHourly, 2)).properties.periods; console.log('nearby forecast: ' + b.id + ' ' + o); break; } catch (e2) {}
    }
    if (!P) throw e;
  }
  let wv = null; try { wv = wavesFrom(await get(p.forecastGridData)); } catch (e) {}
  for (const o of OFF) {
    if (wv) break;
    try { const q = (await get(pointsUrl(b.lat + o[0], b.lon + o[1]), 2)).properties; wv = wavesFrom(await get(q.forecastGridData, 2)); } catch (e) {}
  }
  return { tz: p.timeZone, P, wv };
}

/* the page's tide station rule: the beach's own open-coast station, else the nearest listed one */
function station(b, TS) {
  const own = TS.beaches && TS.beaches[b.name + ', ' + b.state]; if (own) return String(own.id);
  let best = null, bd = 1e9; TS.stations.forEach(s => { const d = E.km(b.lat, b.lon, s[2], s[3]); if (d < bd) { bd = d; best = s; } });
  return best && String(best[0]);
}
async function tides(id) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const j = await get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=SharkLeash&datum=MLLW&interval=hilo&units=english&time_zone=lst_ldt&format=json&range=192&station=' + id + '&begin_date=' + E.ymd(d0));
  if (!j.predictions) throw new Error('no predictions');
  return j.predictions.map(p => { const f = E.fmtT(p.t); f.type = p.type; return f; });
}

/* the same steps as the tiles in fcStrip() */
function nights(b, raw, full, match) {
  E.FC_ROWS = b.speciesRegion ? (E.FC_REG[b.speciesRegion] || null) : null;
  const dp = E.fcDeep(b), wt = match && match.wt != null ? +match.wt : null, wv = raw.wv, H = 36e5;
  return E.fcDays(raw.P, b.lat, b.lon).map(d => {
    const s = d.start.getTime(), mid = s + 3 * H;
    let wf = wv ? E.waveAt(wv.vals, mid) : null; wf = wf != null && wf > 0 ? wf * wv.k : null;
    const wp = wv && wv.pv ? E.waveAt(wv.pv, mid) : null; let wd = wv && wv.dv ? E.waveAt(wv.dv, mid) : null;
    if (wd != null && !isNaN(wd) && b.faces != null) { let x = Math.abs(wd - b.faces) % 360; if (x > 180) x = 360 - x; if (x > 90) wd = match && match.wd != null ? match.wd : null; }
    const hi = full.some(e => { const x = e.date.getTime(); return e.type === 'H' && x >= s && x <= s + 6 * H; });
    if (wv && wv.gu) { const gs = []; for (let h = 0; h < 6; h++) { const g = E.waveAt(wv.gu, s + h * H + H / 2); if (g != null) gs.push(g * 0.621371); } d.gust = gs.length ? Math.round(gs.reduce((p, q) => p + q, 0) / gs.length) : null; }
    let nf = 0, nh = 0;
    for (let h = 0; h < 6; h++) { const t = s + h * H + H / 2; let last = null; full.forEach(e => { const x = e.date.getTime(); if (x <= t && (!last || x > last.date.getTime())) last = e; }); if (last) { nh++; if (last.type === 'H') nf++; } }
    const S = E.fcScore(b.state, b.lat, d, wf, wt, dp, d.start.getMonth(), wp, wd, b.faces, b.speciesRegion, hi, { fall: nh ? nf / nh : null });
    return { date: E.ymd(d.start).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'), dow: d.start.getDay(), today: d.start.toDateString() === new Date().toDateString(), score: Math.min(100, S.tot), wind: d.avg, dir: d.dir, wv: wf == null ? null : Math.round(wf * 2) / 2, storm: !!d.storm };
  });
}
async function pool(items, n, fn) { const q = items.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

async function main() {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
  const week = p.year + '-' + p.month + '-' + p.day; // the Sunday it is made
  const OUT = 'data/weekly.json', only = (process.env.ONLY || '').split(',').filter(Boolean);
  if (!only.length && !process.env.FORCE) {
    if (p.weekday !== 'Sun') { console.log('Not Sunday in Eastern time, nothing to do.'); return; }
    try { if (JSON.parse(fs.readFileSync(OUT, 'utf8')).week === week) { console.log('Already done for ' + week); return; } } catch (e) {}
  }
  const r = await fetch(RAW + 'sharkleash-data/main/conditions.js?t=' + Date.now()); if (!r.ok) throw new Error('conditions.js ' + r.status);
  const src = await r.text(), sd = await get(RAW + 'sharkleash-data/main/shark-data.json'), TS = await get(RAW + 'sharkleash-data/main/tide-stations.json');
  const bb = JSON.parse(fs.readFileSync('data/best-beaches.json', 'utf8')), byId = {}; bb.beaches.forEach(x => { byId[x.id] = x; });
  E = engine(src, sd);
  const list = sd.beaches.filter(b => !only.length || only.includes(b.id)), raw = {}, out = {}; let bad = 0;

  // 1. forecasts, a few beaches at a time
  await pool(list, 5, async b => { try { raw[b.id] = await pullBeach(b); } catch (e) { bad++; console.log('no forecast: ' + b.id + ' ' + e.message); } });

  // 2. scores, one time zone at a time (the page works in the angler's local time)
  for (const tz of [...new Set(Object.values(raw).map(x => x.tz))]) {
    process.env.TZ = tz;
    const L = list.filter(b => raw[b.id] && raw[b.id].tz === tz), T = {};
    await pool([...new Set(L.map(b => station(b, TS)).filter(Boolean))], 5, async id => { try { T[id] = await tides(id); } catch (e) { console.log('no tides: ' + id + ' ' + e.message); } });
    for (const b of L) {
      const all = nights(b, raw[b.id], T[station(b, TS)] || [], byId[b.id]);
      if (only.length) console.log(b.id, tz, all.map(n => n.date.slice(5) + ':' + n.score + (n.storm ? 'storm' : '')).join(' '));
      const days = all.filter(n => !n.today && (n.dow !== 0 || only.length));
      if (days.length < 4) { console.log('too few nights: ' + b.id); continue; }
      // best score; on a tie, a night without storms, then the sooner one
      const best = days.slice().sort((x, y) => y.score - x.score || x.storm - y.storm || (x.date < y.date ? -1 : 1))[0];
      out[b.name + ', ' + b.state] = { id: b.id, date: best.date, score: best.score, wind: best.wind, dir: best.dir, wv: best.wv, storm: best.storm, days: days.map(n => [n.date, n.score]) };
    }
  }
  const n = Object.keys(out).length; console.log('Scored ' + n + ' of ' + list.length + ' beaches, ' + bad + ' without a forecast');
  if (only.length) return;
  if (n < list.length * 0.8) throw new Error('Too many beaches missing, not saving'); // the next run tries again
  fs.writeFileSync(OUT, JSON.stringify({ week, updated: new Date().toISOString(), beaches: out }));
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { engine, get, pullBeach, station, tides, nights, pool, RAW, setEngine: e => { E = e; } }; // forecastlog.js uses the same steps
