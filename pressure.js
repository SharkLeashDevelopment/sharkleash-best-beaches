/* pressure.js (Jan 2, 2027, David: "we got to collect that ... there is going to be a signal there").
 * Record keeping only. It never changes a score.
 * For every beach and every night it saves the measured barometric pressure: data/pressure/YYYY-MM.csv
 * Join to trip reports (session tab) or data/history on date (the fishing night) + beach_id.
 *   mb        average over the evening window (2 h before sunset to 4 h after, same as the Drop Score), sea level, millibars
 *   chg_3h / chg_12h / chg_24h   change INTO the window start (minus = falling)
 *   chg_win   change from window start to window end
 *   (first loaded Jan 2, 2027: every night since Nov 17, 2021)
 *   station / miles   the NOAA coastal station or buoy used (nearest with enough readings, within MAX_KM)
 * Blank = not measured well enough; nothing is ever guessed.
 * Source: NOAA NDBC station files. Each morning: the 5-day files (or the 45-day ones if a night further back is missing); the last REDO nights are
 * redone in case readings arrived late. The first run, or BACKFILL=1, also loads every year since START from the yearly and monthly archive files.
 */
const fs = require('fs'), zlib = require('zlib');
const DIR = 'data/pressure', START = '2021-11-17', REDO = 2, MAX_KM = 100, ODD_MB = 4, NEAR = 6, H = 36e5;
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
const SITE = 'https://www.ndbc.noaa.gov/', MC = '123456789abc', MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
async function text(u) {                               // null = NOAA has no such file
  let why = '';
  for (let k = 0; k < 3; k++) { try {
    const r = await fetch(SITE + u, { headers: UA, signal: AbortSignal.timeout(60000) });
    if (r.status === 404) return null;
    if (r.ok) { let b = Buffer.from(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b); return b.toString('latin1'); }
    why = 'HTTP ' + r.status; } catch (e) { why = e.message; } await sleep(2000 * (k + 1)); }
  FAILED.push(u + ' ' + why); return null;
}
const FAILED = [];
function parse(s, t) {                                 // one NDBC station file -> [[id, lat, lon, ms, mb]]
  if (!t || t[0] !== '#') return []; const L = t.split('\n'), I = L[0].replace('#', '').trim().split(/\s+/).indexOf('PRES'), o = []; if (I < 5) return [];
  for (let i = 1; i < L.length; i++) { if (!L[i] || L[i][0] === '#') continue; const r = L[i].trim().split(/\s+/); if (r.length <= I) continue; o.push([s.id, s.lat, s.lon, Date.UTC(+r[0], +r[1] - 1, +r[2], +r[3], +r[4]), +r[I]]); }
  return o;
}
async function stations(beaches) {                     // the NEAR closest weather stations to each beach
  const x = await text('activestations.xml'); if (!x) throw new Error('No station list: ' + FAILED.join('; '));
  const A = (x.match(/<station [^>]*>/g) || []).map(t => { const g = n => (t.match(new RegExp('\\b' + n + '="([^"]*)"')) || [])[1]; return { id: (g('id') || '').toUpperCase(), lat: +g('lat'), lon: +g('lon'), met: g('met') }; }).filter(s => s.id && s.met === 'y');
  const K = {}; beaches.forEach(b => A.map(s => [km(b.lat, b.lon, s.lat, s.lon), s]).filter(q => q[0] <= MAX_KM).sort((p, q) => p[0] - q[0]).slice(0, NEAR).forEach(q => { K[q[1].id] = q[1]; }));
  return Object.values(K);
}
async function load(ST, files, S) {                    // files(station) -> paths; adds hourly readings to S
  let n = 0; const jobs = ST.flatMap(s => files(s).map(u => [s, u]));
  await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = jobs.shift());) { const t = await text(j[1]), q = toHours(parse(j[0], t)); if (t) n++; Object.values(q).forEach(x => { if (S[x.id]) Object.assign(S[x.id].h, x.h); else S[x.id] = x; }); } }));
  return n;
}
const file = d => DIR + '/' + d.slice(0, 7) + '.csv';
const saved = d => fs.existsSync(file(d)) ? fs.readFileSync(file(d), 'utf8').trim().split('\n').slice(1).filter(Boolean) : [];
function write(nights, beaches, S) {
  const out = {}; let n = 0, c = 0, few = 0;
  for (const d of nights) { const rows = nightRows(d, beaches, S), had = (HAVE[d] || 0); if (rows.length < beaches.length * 0.4 || rows.length < had) { few++; if (nights.length < 10) say(d + ': only ' + rows.length + ' beaches, not saved (have ' + had + ')'); continue; }
    (out[d.slice(0, 7)] = out[d.slice(0, 7)] || {})[d] = rows; n++; c += rows.length; }
  fs.mkdirSync(DIR, { recursive: true });
  Object.keys(out).forEach(m => { const d0 = m + '-01', keep = saved(d0).filter(l => !out[m][l.slice(0, 10)]); fs.writeFileSync(file(d0), [COLS.join(','), ...keep.concat(...Object.values(out[m])).sort()].join('\n') + '\n'); });
  say((nights[0] || '') + ' to ' + (nights[nights.length - 1] || '') + ': ' + n + ' nights saved, about ' + (n ? Math.round(c / n) : 0) + ' of ' + beaches.length + ' beaches a night' + (few ? ', ' + few + ' nights short of readings' : ''));
}
const HAVE = {}, LOG = [], say = t => { console.log(t); LOG.push(t); };
const range = (a, b) => { const o = []; for (let d = a; d <= b; d = addDays(d, 1)) o.push(d); return o; };
async function main() {
  const last = addDays(etDay(), -1), first = !!process.env.BACKFILL || !fs.existsSync(DIR + '/2021-12.csv');
  if (fs.existsSync(DIR)) fs.readdirSync(DIR).filter(f => /^\d{4}-\d\d\.csv$/.test(f)).forEach(f => saved(f.slice(0, 7) + '-01').forEach(l => { const d = l.slice(0, 10); HAVE[d] = (HAVE[d] || 0) + 1; }));
  const beaches = (await (await fetch(BEACHES, { headers: UA })).json()).beaches, ST = await stations(beaches);
  say(ST.length + ' stations near ' + beaches.length + ' beaches');
  if (first) { let S = {}; const y1 = +last.slice(0, 4);
    for (let y = +START.slice(0, 4); y <= y1; y++) { // Dec 31 needs Jan 1, so each round ends Dec 30 and the next picks up the 31st
      let n = await load(ST, s => ['data/historical/stdmet/' + s.id.toLowerCase() + 'h' + y + '.txt.gz'], S);
      if (y >= y1 - 1) { n += await load(ST, s => MN.flatMap((m, i) => ['data/stdmet/' + m + '/' + s.id.toLowerCase() + MC[i] + y + '.txt.gz']), S); }
      if (y >= y1 - 1) n += await load(ST, s => ['data/realtime2/' + s.id + '.txt'], S);
      say(y + ': ' + n + ' station files');
      write(range(y === +START.slice(0, 4) ? START : (y - 1) + '-12-31', y === y1 ? last : y + '-12-30'), beaches, S);
      const cut = Date.UTC(y, 11, 28); Object.values(S).forEach(s => { Object.keys(s.h).forEach(k => { if (+k < cut) delete s.h[k]; }); });
    }
  } else { const todo = range(addDays(last, -40), last).filter(d => !HAVE[d] || d > addDays(last, -REDO)), S = {}, far = todo[0] < addDays(last, -2);
    await load(ST, s => [far ? 'data/realtime2/' + s.id + '.txt' : 'data/5day2/' + s.id + '_5day.txt'], S); write(todo, beaches, S); }
  if (FAILED.length) say(FAILED.length + ' files failed: ' + FAILED.slice(0, 5).join('; '));
  fs.writeFileSync(DIR + '/last-run.txt', new Date().toISOString() + '\n' + LOG.join('\n') + '\n');
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { sunset, winStart, toHours, forBeach, nightRows, saved, parse };
