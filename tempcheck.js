// SharkLeash water temperature neighbour check (Dec 28, 2026)
// Flags a beach whose water temp is far off the same-facing beaches around it. It only WARNS: it never changes a reading or a score,
// because a real cold upwelling or the Gulf Stream can do this too.
// Rules:
//   - neighbours are within MAX_MI and face within MAX_FACE_DEG (same idea as neighbors.js)
//   - only neighbours on a DIFFERENT sensor count. Five beaches reading one buoy always agree, so that proves nothing.
//   - at least MIN_SOURCES other sensors are needed, or the beach is listed as "can't check"
//   - flagged when it is more than FLAG_F off their distance-weighted average AND more than OUTSIDE_F warmer or colder than every one of them
//     (a beach sitting between a warm neighbour and a cold one is just on the slope)
// Hand notes for beaches that really do differ: data/neighbor-flags.json (their flags are kept, marked "known").
// Run after score.js and neighbors.js. Writes data/temp-check.json.
const fs = require('fs');
const MAX_MI = 60, MAX_FACE_DEG = 30, MIN_SOURCES = 2, MAX_SOURCES = 4, FLAG_F = 4, OUTSIDE_F = 2, OLD = 'last good reading';

const mi = (a, b) => {
  const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 7917.6 * Math.asin(Math.sqrt(h));
};
const ang = (x, y) => { const d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
const r1 = v => Math.round(v * 10) / 10;

// beaches: rows of best-beaches.json; faces: { id: degrees }
function check(beaches, faces) {
  const out = { checked: 0, cantCheck: [], flags: [] };
  for (const b of beaches) {
    if (b.wt == null) continue;
    const src = {};
    if (faces[b.id] != null) for (const o of beaches) {
      if (o === b || o.wt == null || !o.tsrc || o.tsrc === OLD || o.tsrc === b.tsrc || faces[o.id] == null || ang(faces[b.id], faces[o.id]) > MAX_FACE_DEG) continue;
      const d = mi(b, o);
      if (d <= MAX_MI && (!src[o.tsrc] || d < src[o.tsrc].mi)) src[o.tsrc] = { beach: o.name, source: o.tsrc, f: o.wt, mi: d };
    }
    const n = Object.values(src).sort((x, y) => x.mi - y.mi).slice(0, MAX_SOURCES);
    if (n.length < MIN_SOURCES) { out.cantCheck.push(b.id); continue; }
    out.checked++;
    const w = n.map(x => 1 / Math.max(x.mi, 3)), avg = n.reduce((s, x, i) => s + x.f * w[i], 0) / w.reduce((s, x) => s + x, 0);
    const off = b.wt - avg, gap = Math.min(...n.map(x => off > 0 ? b.wt - x.f : x.f - b.wt));
    if (Math.abs(off) > FLAG_F && gap > OUTSIDE_F) out.flags.push({ id: b.id, beach: b.name, f: b.wt, source: b.tsrc, expected: r1(avg), off: r1(off),
      neighbors: n.map(x => ({ beach: x.beach, source: x.source, f: x.f, mi: Math.round(x.mi) })) });
  }
  out.flags.sort((x, y) => Math.abs(y.off) - Math.abs(x.off));
  return out;
}

// faces_deg is column 6 of neighbors.csv; ids never hold commas or quotes, but names can
function facesFrom(csv) {
  const F = {};
  for (const l of csv.split('\n').slice(1)) {
    const c = (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(x => x.replace(/,$/, ''));
    if (c[0] && c[5] !== '' && c[5] != null && !isNaN(+c[5])) F[c[0]] = +c[5];
  }
  return F;
}

function main() {
  const J = JSON.parse(fs.readFileSync('data/best-beaches.json', 'utf8')), FILE = 'data/temp-check.json';
  const res = check(J.beaches, facesFrom(fs.readFileSync('data/neighbors.csv', 'utf8')));
  let prev = {}, known = {};
  try { JSON.parse(fs.readFileSync(FILE, 'utf8')).flags.forEach(f => { prev[f.id] = f; }); } catch (e) {}
  try { known = JSON.parse(fs.readFileSync('data/neighbor-flags.json', 'utf8')); } catch (e) {}
  res.flags.forEach(f => { f.since = prev[f.id] ? prev[f.id].since : J.updated; if (known[f.id]) f.known = known[f.id]; });
  fs.writeFileSync(FILE, JSON.stringify({ _readme: 'Water temps far off their same-facing neighbours on other sensors (tempcheck.js). Warning only, never changes a score.', updated: J.updated, checked: res.checked, cantCheck: res.cantCheck, flags: res.flags }, null, 1));
  console.log('Temp check: ' + res.checked + ' beaches checked, ' + res.cantCheck.length + ' without enough other sensors nearby, ' + res.flags.length + ' flagged');
  res.flags.forEach(f => console.log('  ' + f.beach + ' ' + f.f + 'F (' + f.source + '), neighbours say about ' + f.expected + 'F' + (f.known ? ' [known: ' + f.known + ']' : '')));
}
if (require.main === module) { try { main(); } catch (e) { console.log('Temp check skipped: ' + e.message); } }
module.exports = { check, facesFrom };
