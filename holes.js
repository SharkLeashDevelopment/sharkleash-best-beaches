/* SharkLeash hole check (Dec 29 2026). Runs after score.js on every run. Looks for data that quietly went missing, so it's caught the same day instead of weeks later
   (8 beaches had no wind from Nov 17 to Dec 29; tides vanished at every beach on 5 runs, Dec 26-28). Record keeping and warnings only: it never changes a score.
   Reads data/best-beaches.json. Writes data/hole-check.json (what's blank now, since when, and the warnings) and data/holes/YYYY-MM.csv (one line per run). */
const fs = require('fs');
const FILE = 'data/hole-check.json';
const MANY = 10;          // this many beaches newly blank on one reading = something broke
const LONG_H = 24;        // one beach blank this long = look into it
const STUCK_H = { wind: 30, waves: 30, temp: 120 }; // a number that hasn't moved at all in this long looks frozen (satellite temps only update daily)
const KNOWN = { 'waves:silver-sands-ct': 'no wave source covers Long Island Sound here', 'clarity:silver-sands-ct': 'needs waves' }; // understood, so no daily warning
const T = {
  wind: b => b.w && b.w.avg != null ? '' : 'blank',
  tide: b => b.tide && b.tide.fall != null ? '' : 'blank',
  waves: b => b.wv == null ? 'blank' : '',
  temp: b => b.wt == null ? 'blank' : '',
  score: b => b.score == null || isNaN(b.score) ? 'blank' : '',
  clarity: b => b.clarity ? '' : 'blank',
};
// stand-ins: a number is there, but it isn't this beach's own fresh reading
const S = {
  wind: b => b.w && (b.w.src === 'saved' || b.w.src === 'neighbor'),
  tide: b => b.tide && b.tide.near,
  waves: b => b.wvOld,
  temp: b => b.wtFrom === 'last good reading',
};
const V = { wind: b => b.w && [b.w.avg, b.w.dirDeg, b.w.gust].join('/'), waves: b => b.wv == null ? null : [b.wv, b.wp, b.wd].join('/'), temp: b => b.wt };

function check(J, prev, listed) {
  const at = J.updated, t = Date.parse(at), out = { _readme: 'Missing, stand-in and frozen readings (holes.js). Warnings only, never changes a score.', updated: at, beaches: J.beaches.length, blank: {}, standIn: {}, warnings: [], since: {}, last: {} };
  const P = prev || {}, warn = m => out.warnings.push(m), hrs = x => (t - Date.parse(x)) / 36e5;
  const names = {}; J.beaches.forEach(b => { names[b.id] = b.name; });
  if (listed) { const miss = listed.filter(id => !names[id]); if (miss.length) warn(miss.length + ' listed beaches have no score: ' + miss.slice(0, 8).join(', ')); }
  if (P.updated && hrs(P.updated) > 4) warn('No scoring run for ' + Math.round(hrs(P.updated)) + ' hours before this one');
  for (const k in T) {
    const ids = J.beaches.filter(T[k]).map(b => b.id), fresh = [], long = [];
    out.blank[k] = ids;
    ids.forEach(id => { const key = k + ':' + id, s = (P.since || {})[key] || at; out.since[key] = s; if (KNOWN[key]) return; if (s === at) fresh.push(id); if (hrs(s) >= LONG_H) long.push(id); });
    if (prev && fresh.length >= MANY) warn(k + ' just went missing at ' + fresh.length + ' beaches');
    else if (ids.length >= MANY) warn(k + ' is missing at ' + ids.length + ' beaches');
    if (long.length) warn(k + ' has been missing for over a day at ' + long.length + ': ' + long.slice(0, 8).map(i => names[i]).join('; '));
  }
  for (const k in S) { const ids = J.beaches.filter(S[k]).map(b => b.id); out.standIn[k] = ids; if (ids.length >= MANY) warn(k + ' is a stand-in at ' + ids.length + ' beaches'); }
  for (const k in V) {
    const stuck = [];
    J.beaches.forEach(b => { const v = V[k](b); if (v == null) return; const key = k + ':' + b.id, p = (P.last || {})[key], same = p && p[0] === v; out.last[key] = same ? p : [v, at]; if (same && hrs(p[1]) >= STUCK_H[k]) stuck.push(b.id); });
    if (stuck.length) warn(k + ' has not changed at all in over ' + STUCK_H[k] + ' hours at ' + stuck.length + ': ' + stuck.slice(0, 8).map(i => names[i]).join('; '));
  }
  return out;
}
function main() {
  const J = JSON.parse(fs.readFileSync('data/best-beaches.json', 'utf8'));
  let prev = null; try { prev = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) {}
  let listed = null; try { listed = fs.readFileSync('data/neighbors.csv', 'utf8').split('\n').slice(1).filter(Boolean).map(l => l.split(',')[0]); } catch (e) {}
  if (prev && prev.updated === J.updated) { console.log('Hole check: no new scores this run'); return; }
  const o = check(J, prev, listed);
  fs.writeFileSync(FILE, JSON.stringify(o));
  fs.mkdirSync('data/holes', { recursive: true });
  const f = 'data/holes/' + J.updated.slice(0, 7) + '.csv', B = Object.keys(T), G = Object.keys(S);
  if (!fs.existsSync(f)) fs.writeFileSync(f, ['run_utc', 'beaches'].concat(B.map(k => k + '_blank'), G.map(k => k + '_standin'), 'warnings').join(',') + '\n');
  fs.appendFileSync(f, [J.updated, o.beaches].concat(B.map(k => o.blank[k].length), G.map(k => o.standIn[k].length), '"' + o.warnings.join(' | ').replace(/"/g, '""') + '"').join(',') + '\n');
  console.log('Hole check: ' + B.map(k => k + ' ' + o.blank[k].length).join(', ') + ' blank; stand-ins ' + G.map(k => k + ' ' + o.standIn[k].length).join(', '));
  o.warnings.forEach(w => console.log('::warning title=Hole check::' + w));
}
if (require.main === module) { try { main(); } catch (e) { console.log('::warning title=Hole check::skipped: ' + e.message); } }
module.exports = { check };
