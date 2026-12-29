/* forecastlog.js (Dec 29, 2026, David: "measure actual score against predicted score over time").
 * Record keeping only. It never changes a score.
 *   1. Once a day it saves what the app's "next 7 evenings" said for every beach:  data/forecast-log/YYYY-MM.csv
 *      one row per beach per day made; s0..s6 = the score forecast for tonight, tomorrow ... 6 nights out; w = wind mph, h = wave ft
 *   2. It grades every night that has passed against the real Drop Score saved that night (data/history):  data/forecast-grade.json
 * The forecast math is the app's own (weekly.js cuts it out of conditions.js), so this grades what anglers actually see.
 * "same" = the plain guess to beat: the score stays what it was the night before the forecast was made.
 * Cpk (David, Dec 29): spec = the forecast lands within SPEC points of the real score. Cpk = (SPEC - |average gap|) / (3 x spread of the gaps).
 *   By nights out (all beaches together), and for each beach one, two and three nights out. A beach needs CPK_MIN nights for a first number and CPK_OK for a solid one.
 *   node forecastlog.js          save today's (once a day), then grade
 *   GRADE=1 node forecastlog.js  only grade
 */
const fs = require('fs'), crypto = require('crypto');
const DIR = 'data/forecast-log', OUT = 'data/forecast-grade.json', N = 7, SPEC = 10, CPK_MIN = 10, CPK_OK = 25;
const COLS = ['made', 'formula', 'beach_id', ...['s', 'w', 'h'].flatMap(k => Array.from({ length: N }, (_, i) => k + i))];
const etDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t || new Date());
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const num = v => v === '' || v == null || isNaN(+v) ? null : +v;
function csvSplit(l) { const o = []; let c = '', q = false; for (const x of l) { if (x === '"') q = !q; else if (x === ',' && !q) { o.push(c); c = ''; } else c += x; } o.push(c); return o; }
const months = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^\d{4}-\d\d\.csv$/.test(f)).sort().map(f => dir + '/' + f) : [];

function rowOf(made, formula, id, all) {              // all = nights(): [{date,score,wind,wv}]
  const by = {}; all.forEach(n => { by[n.date] = n; });
  const pick = k => Array.from({ length: N }, (_, i) => { const n = by[addDays(made, i)]; return n && n[k] != null ? n[k] : ''; });
  return [made, formula, id, ...pick('score'), ...pick('wind'), ...pick('wv')].join(',');
}
function saveRows(made, rows) {
  const f = DIR + '/' + made.slice(0, 7) + '.csv'; fs.mkdirSync(DIR, { recursive: true });
  const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).filter(l => l && !l.startsWith(made + ',')) : [];
  fs.writeFileSync(f, [COLS.join(','), ...old, ...rows].join('\n') + '\n');
}
const isLogged = made => { const f = DIR + '/' + made.slice(0, 7) + '.csv'; return fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('\n' + made + ','); };

function readActual() {                               // id|date -> the real score that night
  const A = {}; months('data/history').forEach(f => { const L = fs.readFileSync(f, 'utf8').trim().split('\n'), H = csvSplit(L[0]), I = n => H.indexOf(n);
    if (I('beach_id') < 0) return; L.slice(1).forEach(l => { const r = csvSplit(l), id = r[I('beach_id')], s = num(r[I('score')]); if (id && s != null) A[id + '|' + r[I('date')]] = { s: Math.min(100, s), w: num(r[I('wind_mph')]), h: num(r[I('waves_ft')]) }; }); });
  return A;
}
function grade(today) {
  const A = readActual(), P = [];
  months(DIR).forEach(f => { const L = fs.readFileSync(f, 'utf8').trim().split('\n'), H = L[0].split(','), I = n => H.indexOf(n);
    L.slice(1).forEach(l => { const r = l.split(','), made = r[0], id = r[2], prev = A[id + '|' + addDays(made, -1)];
      for (let i = 0; i < N; i++) { const night = addDays(made, i), s = num(r[I('s' + i)]), a = A[id + '|' + night]; if (s == null || !a || night >= today) continue;
        const w = num(r[I('w' + i)]), h = num(r[I('h' + i)]);
        P.push({ i, night, id, d: s - a.s, w: w != null && a.w != null ? w - a.w : null, h: h != null && a.h != null ? h - a.h : null, p: prev ? prev.s - a.s : null }); } }); });
  const r1 = x => x == null ? null : Math.round(x * 10) / 10, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, mis = (a, k) => r1(mean(a.filter(x => x[k] != null).map(x => Math.abs(x[k]))));
  const cpk = a => { if (a.length < CPK_MIN) return null; const v = a.map(x => x.d), m = mean(v), sd = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / (v.length - 1)); return Math.round(100 * (SPEC - Math.abs(m)) / (3 * Math.max(sd, 0.5))) / 100; };
  const nightsOf = a => new Set(a.map(x => x.night)).size;
  const sum = a => ({ n: a.length, nights: new Set(a.map(x => x.night)).size, miss: mis(a, 'd'), lean: r1(mean(a.map(x => x.d))), within10: a.length ? Math.round(100 * a.filter(x => Math.abs(x.d) <= 10).length / a.length) : null, same: mis(a, 'p'), wind: mis(a, 'w'), waves: mis(a, 'h') });
  const byLead = {}, byNight = {}, beach = {};
  for (let i = 0; i < N; i++) { const a = P.filter(x => x.i === i); if (a.length) byLead[i] = Object.assign(sum(a), { cpk: nightsOf(a) >= CPK_MIN ? cpk(a) : null }); }
  const cb = {}; P.filter(x => x.i >= 1 && x.i <= 3).forEach(x => { const q = cb[x.id] = cb[x.id] || { 1: [], 2: [], 3: [] }; q[x.i].push(x); });
  const cpkByBeach = Object.keys(cb).sort().map(id => { const q = cb[id], n = q[1].length; return { id, nights: n, early: n < CPK_OK, lean: r1(mean(q[1].map(x => x.d))), miss: mis(q[1], 'd'), cpk1: cpk(q[1]), cpk2: cpk(q[2]), cpk3: cpk(q[3]) }; });
  P.filter(x => x.i === 1).forEach(x => { (byNight[x.night] = byNight[x.night] || []).push(x); });
  P.filter(x => x.i >= 1 && x.i <= 3).forEach(x => { (beach[x.id] = beach[x.id] || []).push(x); });
  const chart = Object.keys(byNight).sort().map(n => ({ night: n, miss: mis(byNight[n], 'd'), lean: r1(mean(byNight[n].map(x => x.d))) }));
  // control chart on the one-night-out miss: needs 14 earlier nights; a night more than 3 spreads above them is flagged
  chart.forEach((c, k) => { const b = chart.slice(Math.max(0, k - 28), k).map(x => x.miss); if (b.length < 14) return; const m = mean(b), sd = Math.sqrt(mean(b.map(x => (x - m) ** 2))); c.limit = r1(m + 3 * Math.max(sd, 0.5)); if (c.miss > c.limit) c.out = true; });
  const worst = Object.keys(beach).filter(k => beach[k].length >= 9).map(k => Object.assign({ id: k }, sum(beach[k]))).sort((a, b) => b.miss - a.miss).slice(0, 15);
  const g = { updated: new Date().toISOString(), note: 'miss = average points off (forecast vs the real score that night); lean + means the forecast ran high; same = guessing the score stays what it was the night before', spec: SPEC, cpkMinNights: CPK_MIN, cpkSolidNights: CPK_OK, byLead, chart, cpkByBeach, worst };
  fs.writeFileSync(OUT, JSON.stringify(g)); return g;
}

async function log(made) {
  const W = require('./weekly.js');
  const r = await fetch(W.RAW + 'sharkleash-data/main/conditions.js?t=' + Date.now()); if (!r.ok) throw new Error('conditions.js ' + r.status);
  const src = await r.text(), sd = await W.get(W.RAW + 'sharkleash-data/main/shark-data.json'), TS = await W.get(W.RAW + 'sharkleash-data/main/tide-stations.json');
  const byId = {}; JSON.parse(fs.readFileSync('data/best-beaches.json', 'utf8')).beaches.forEach(x => { byId[x.id] = x; });
  const E = W.engine(src, sd), raw = {}, rows = []; W.setEngine(E);
  const formula = crypto.createHash('sha1').update(String(E.fcScore) + String(E.fcPrefF)).digest('hex').slice(0, 6); // changes when the forecast math changes
  await W.pool(sd.beaches, 5, async b => { try { raw[b.id] = await W.pullBeach(b); } catch (e) { console.log('no forecast: ' + b.id + ' ' + e.message); } });
  for (const tz of [...new Set(Object.values(raw).map(x => x.tz))]) {
    process.env.TZ = tz; const L = sd.beaches.filter(b => raw[b.id] && raw[b.id].tz === tz), T = {};
    await W.pool([...new Set(L.map(b => W.station(b, TS)).filter(Boolean))], 5, async id => { try { T[id] = await W.tides(id); } catch (e) { console.log('no tides: ' + id); } });
    for (const b of L) { try { rows.push(rowOf(made, formula, b.id, W.nights(b, raw[b.id], T[W.station(b, TS)] || [], byId[b.id]))); } catch (e) { console.log('not scored: ' + b.id + ' ' + e.message); } }
  }
  console.log('Forecast log: ' + rows.length + ' of ' + sd.beaches.length + ' beaches for ' + made + ' (formula ' + formula + ')');
  if (rows.length < sd.beaches.length * 0.8) throw new Error('Too many beaches missing, not saving');
  saveRows(made, rows);
}
async function main() {
  const made = etDay();
  if (!process.env.GRADE) { if (isLogged(made) && !process.env.FORCE) console.log('Already saved for ' + made); else await log(made); }
  const g = grade(made); Object.keys(g.byLead).forEach(i => { const x = g.byLead[i]; console.log((+i ? i + ' night' + (+i > 1 ? 's' : '') + ' out' : 'same day') + ': off by ' + x.miss + ' on average, ' + x.within10 + '% within 10, n ' + x.n + (x.same == null ? '' : ' (no-change guess: ' + x.same + ')') + (x.cpk == null ? '' : ', Cpk ' + x.cpk)); });
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { rowOf, saveRows, grade, addDays, COLS, isLogged };
