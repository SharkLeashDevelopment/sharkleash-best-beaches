/* pressuretrend.js (Jan 2, 2027, David: "I want to capture trends on it just like we did with temperature"). WATCH ONLY, never changes a score.
 * Same control chart as the water temp one (spc.js): each beach against its own normal for the date, built from data/pressure/*.csv.
 * Writes data/pressure/trend/YYYY-MM.csv, one row per beach-night since START. Join to trip reports on date + beach_id.
 *   normal / off / z   the beach's usual mb for the date, how far off that night was, and how many of its usual spreads that is
 *   trend     over the 24 h into the evening, against the beach's usual 24 h change for the season:
 *             steady (inside 1 spread), falling / rising (1 to 2), falling_fast / rising_fast (2 or more)
 *   run       nights in a row the reading has gone the same way (minus = dropping, plus = climbing)
 *   we        Western Electric rules on that night (1 one past 3 sd, 2 two of three past 2, 3 four of five past 1, 4 eight on one side)
 * Needs about 400 saved nights per beach before it writes anything for that beach.
 */
const fs = require('fs'), { chart, western, doyOf } = require('./spc.js');
const DIR = 'data/pressure', OUT = DIR + '/trend', START = '2026-11-01', DAY = 864e5;
const COLS = ['date', 'beach_id', 'mb', 'normal', 'off', 'z', 'chg_24h', 'trend', 'run', 'we'];
const r1 = v => v == null || isNaN(v) ? '' : (Math.round(v * 10) / 10 || 0);
function spreads(L) {                                  // usual size of a 24 h change by day of year (+-22 days)
  const by = Array.from({ length: 367 }, () => [0, 0]); L.forEach(x => { if (x.c != null) { by[doyOf(x.d)][0] += x.c * x.c; by[doyOf(x.d)][1]++; } });
  return doy => { let s = 0, n = 0; for (let k = -22; k <= 22; k++) { const q = by[(doy + k + 364) % 365 + 1]; s += q[0]; n += q[1]; } return n >= 30 ? Math.sqrt(s / n) : null; };
}
function trendOf(c, sd) { if (c == null || !sd) return ''; const q = Math.abs(c) / sd; return q < 1 ? 'steady' : (c < 0 ? 'falling' : 'rising') + (q >= 2 ? '_fast' : ''); }
function runOf(L, i) { let n = 0, g = 0; for (; i > 0; i--) { if (Date.parse(L[i].d) - Date.parse(L[i - 1].d) > DAY) break; const s = Math.sign(L[i].t - L[i - 1].t); if (!s || (g && s !== g)) break; g = s; n += s; } return n; }
function beach(id, R) {                                // R: [{d, t (mb), c (24 h change)}] in date order
  const days = {}; R.forEach(x => { days[x.d] = [0, 0, 0, 0, x.t]; }); const C = chart(days); if (!C) return [];
  const c = {}; R.forEach(x => { c[x.d] = x.c; }); const sd = spreads(R), L = C.L, out = [];
  L.forEach((x, i) => { if (x.d < START) return; const w = L.slice(Math.max(0, i - 7), i + 1), ok = w.length === 8 && Date.parse(x.d) - Date.parse(w[0].d) <= 8 * DAY;
    out.push([x.d, id, r1(x.t), r1(x.n), r1(x.a), r1(x.z), r1(c[x.d]), trendOf(c[x.d], sd(x.doy)), runOf(L, i), ok ? western(w).join('') : ''].join(',')); });
  return out;
}
function main() {
  const B = {}; fs.readdirSync(DIR).filter(f => /^\d{4}-\d\d\.csv$/.test(f)).sort().forEach(f => fs.readFileSync(DIR + '/' + f, 'utf8').trim().split('\n').slice(1).forEach(l => {
    const r = l.split(','); (B[r[1]] = B[r[1]] || []).push({ d: r[0], t: +r[2], c: r[5] === '' ? null : +r[5] }); }));
  const M = {}; let n = 0, last = ''; const now = {};
  Object.keys(B).sort().forEach(id => { const o = beach(id, B[id].sort((a, b) => a.d < b.d ? -1 : 1)); if (o.length) n++; o.forEach(l => { const d = l.slice(0, 10); (M[d.slice(0, 7)] = M[d.slice(0, 7)] || []).push(l); if (d > last) last = d; }); });
  if (!n) { console.log('Pressure trends: not enough saved nights yet'); return; }
  fs.mkdirSync(OUT, { recursive: true });
  Object.keys(M).forEach(m => { M[m].sort(); M[m].forEach(l => { if (l.startsWith(last)) { const t = l.split(',')[7] || 'unknown'; now[t] = (now[t] || 0) + 1; } }); fs.writeFileSync(OUT + '/' + m + '.csv', [COLS.join(','), ...M[m]].join('\n') + '\n'); });
  console.log('Pressure trends: ' + n + ' beaches; ' + last + ' ' + JSON.stringify(now));
}
if (require.main === module) main();
module.exports = { beach, trendOf, runOf };
