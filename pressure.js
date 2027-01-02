/* pressure.js (Jan 2, 2027, David: "we got to collect that ... there is going to be a signal there").
 * Record keeping only. It never changes a score.
 * For every beach and every night it saves the measured barometric pressure: data/pressure/YYYY-MM.csv
 * Join to trip reports (session tab) or data/history on date (the fishing night) + beach_id.
 *   mb        average over the evening window (2 h before sunset to 4 h after, same as the Drop Score), sea level, millibars
 *   chg_3h / chg_12h / chg_24h   change INTO the window start (minus = falling)
 *   chg_win   change from window start to window end
 *   station / miles   the NOAA coastal station or buoy used (nearest with enough readings, within MAX_KM)
 * Blank = not measured well enough; nothing is ever guessed.
 * Source: NOAA NDBC archive on CoastWatch ERDDAP. Runs a few times each morning; fills any missing night since START,
 * and redoes the last REDO nights in case readings arrived late.
 *   FROM=2026-09-01 TO=2026-10-31 node pressure.js   fill (or redo) older nights by hand
 */
const fs = require('fs');
const DIR = 'data/pressure', START = '2026-11-01', REDO = 2, MAX_KM = 100, ODD_MB = 4, H = 36e5;
const COLS = ['date', 'beach_id', 'mb', 'chg_3h', 'chg_12h', 'chg_24h', 'chg_win', 'station', 'miles'];
const UA = { 'User-Agent': 'SharkLeash Best Beaches (sharkleashfishing.com)' };
const BEACHES = 'https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const etDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t || new Date());
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r1 = v => v == null ? '' : (Math.round(v * 10) / 10 || 0);
function km(a, b, c, d) { const q = Math.PI / 180, x = Math.sin((c - a) * q / 2) ** 2 + Math.cos(a * q) * Math.cos(c * q) * Math.sin((d - b) * q / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

/* sunset (ms, UTC) on the evening of local date d; good to a couple of minutes */
function sunset(d, lat, lon) {
  const q = Math.PI / 180, n = Math.round((Date.parse(d + 'T12:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5), J = n - lon / 360;
  const M = (357.5291 + 0.98560028 * J) % 360, C = 1.9148 * Math.sin(M * q) + 0.02 * Math.sin(2 * M * q) + 0.0003 * Math.sin(3 * M * q);
  const L = (M + C + 180 + 102.9372) % 360, T = J + 0.0053 * Math.sin(M * q) - 0.0069 * Math.sin(2 * L * q), dec = Math.asin(Math.sin(L * q) * Math.sin(23.44 * q));
  const w = Math.acos((Math.sin(-0.833 * q) - Math.sin(lat * q) * Math.sin(dec)) / (Math.cos(lat * q) * Math.cos(dec))) / q;
  return Date.UTC(2000, 0, 1, 12) + (T + w / 360) * 864e5;
}
const winStart = (d, b) => Math.round((sunset(d, b.lat, b.lon) - 2 * H) / H) * H;

/* rows [station, lat, lon, ms, mb] -> { id: {id, lat, lon, h: {hour: average of the readings within 30 min} } } */
function toHours(rows) {
  const S = {};
  rows.forEach(([id, lat, lon, t, p]) => { if (p == null || isNaN(p) || p < 900 || p > 1070) return;
    const s = S[id] = S[id] || { id, lat, lon, q: {}, h: {} }, k = Math.round(t / H) * H; (s.q[k] = s.q[k] || []).push(p); });
  Object.values(S).forEach(s => { Object.keys(s.q).forEach(k => { s.h[k] = mean(s.q[k]); }); delete s.q; });
  return S;
}
function read(s, d, b) {                               // one station's numbers for one beach-night
  const t0 = winStart(d, b), at = t => s.h[t] != null ? s.h[t] : s.h[t - H] != null && s.h[t + H] != null ? (s.h[t - H] + s.h[t + H]) / 2 : null;
  const w = []; for (let i = 0; i <= 6; i++) { const v = at(t0 + i * H); if (v != null) w.push(v); }
  if (w.length < 5) return null;
  const a = at(t0), e = at(t0 + 6 * H), c = n => { const v = at(t0 - n * H); return a == null || v == null ? null : a - v; };
  return { mb: mean(w), c3: c(3), c12: c(12), c24: c(24), cw: a == null || e == null ? null : e - a };
}
function forBeach(b, d, S) {
  const L = Object.values(S).map(s => ({ s, km: km(b.lat, b.lon, s.lat, s.lon) })).filter(x => x.km <= MAX_KM).sort((x, y) => x.km - y.km)
    .map(x => Object.assign(x, { r: read(x.s, d, b) })).filter(x => x.r);
  if (!L.length) return null;
  const near = L.slice(0, 6), mid = median(near.map(x => x.r.mb)), good = near.length >= 3 ? L.filter(x => Math.abs(x.r.mb - mid) <= ODD_MB) : L; // a station far off its neighbours is a bad gauge
  const full = good.find(x => x.r.c3 != null && x.r.c12 != null && x.r.c24 != null && x.r.cw != null);
  return full || good[0] || null;
}
function nightRows(d, beaches, S) {
  return beaches.map(b => { const x = forBeach(b, d, S); if (!x) return null; const r = x.r;
    return [d, b.id, r1(r.mb), r1(r.c3), r1(r.c12), r1(r.c24), r1(r.cw), x.s.id, Math.round(x.km * 0.6214)].join(','); }).filter(Boolean);
}
async function pull(d, d2) {                           // every coastal station for nights d to d2, with the 24 h before
  const q = ['station,latitude,longitude,time,BAR', 'time>=' + addDays(d, -1) + 'T15:00:00Z', 'time<=' + addDays(d2, 1) + 'T07:00:00Z', 'latitude>=24', 'latitude<=45.5', 'longitude>=-98.5', 'longitude<=-66', 'BAR>900'].map(encodeURIComponent).join('&');
  let why = '';
  for (let k = 0; k < 4; k++) { try {
    const r = await fetch('https://coastwatch.pfeg.noaa.gov/erddap/tabledap/cwwcNDBCMet.json?' + q, { headers: UA, signal: AbortSignal.timeout(180000) });
    if (r.ok) { const t = (await r.json()).table, I = n => t.columnNames.indexOf(n); return t.rows.map(x => [String(x[I('station')]), x[I('latitude')], x[I('longitude')], Date.parse(x[I('time')]), x[I('BAR')]]); }
    why = 'HTTP ' + r.status; } catch (e) { why = e.message; } await sleep(4000 * (k + 1)); }
  throw new Error(why);
}
const file = d => DIR + '/' + d.slice(0, 7) + '.csv';
const saved = d => fs.existsSync(file(d)) ? fs.readFileSync(file(d), 'utf8').trim().split('\n').slice(1).filter(Boolean) : [];
function save(d, rows) {
  fs.mkdirSync(DIR, { recursive: true });
  const all = saved(d).filter(l => !l.startsWith(d + ',')).concat(rows).sort();
  fs.writeFileSync(file(d), [COLS.join(','), ...all].join('\n') + '\n');
}
async function main() {
  const last = addDays(etDay(), -1), from = process.env.FROM || START, to = process.env.TO && process.env.TO < last ? process.env.TO : last, hand = !!process.env.FROM, todo = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { const n = saved(d).filter(l => l.startsWith(d + ',')).length; if (hand || !n || d > addDays(last, -REDO)) todo.push([d, n]); }
  const beaches = (await (await fetch(BEACHES, { headers: UA })).json()).beaches;
  let bad = 0;
  for (let i = 0; i < todo.length;) {                  // up to 3 nights in a row per request
    let j = i; while (j + 1 < todo.length && j - i < 2 && todo[j + 1][0] === addDays(todo[j][0], 1)) j++;
    const g = todo.slice(i, j + 1); i = j + 1;
    try { const S = toHours(await pull(g[0][0], g[g.length - 1][0]));
      for (const [d, n] of g) { const rows = nightRows(d, beaches, S);
        if (rows.length < beaches.length * 0.5 || rows.length < n) { console.log(d + ': only ' + rows.length + ' beaches, ' + (n ? 'keeping the ' + n + ' saved' : 'will try again')); continue; }
        save(d, rows); console.log(d + ': ' + rows.length + ' of ' + beaches.length + ' beaches, ' + rows.filter(l => l.split(',').slice(2, 7).every(v => v !== '')).length + ' complete'); }
    } catch (e) { bad += g.length; console.log(g[0][0] + ': ' + e.message); }
    await sleep(1000);
  }
  if (bad && bad === todo.length) process.exitCode = 1;
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { sunset, winStart, toHours, forBeach, nightRows, saved, save };
