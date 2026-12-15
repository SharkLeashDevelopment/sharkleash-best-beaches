// SharkLeash beach neighbours (Dec 15, 2026)
// Builds data/neighbors.csv from shark-data.json: for every beach, the nearest beaches that face the same way.
// A neighbour must be within MAX_MI and face within MAX_FACE_DEG of the beach. The same south wind can be onshore at one
// beach and offshore at another, so beaches facing different ways are never compared.
// Used for: (1) a sanity check on bad sensors and odd scores (a beach far off its same-facing neighbours gets looked at),
// (2) later, the per-beach blend (a beach with few logged trips borrows from its neighbours).
// Hand flags live in data/neighbor-flags.json ({ "beach-id": "why this beach may disagree with its neighbours" }).
// The SharkLeash Reports sheet shows this file on its "beaches" tab with IMPORTDATA.
const fs = require('fs');
const DATA_URL = 'https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/shark-data.json';
const MAX_MI = 60, MAX_FACE_DEG = 30, MAX_NEIGHBORS = 5, BEND_MI = 15;

const mi = (a, b) => {
  const R = 3958.8, r = x => x * Math.PI / 180, dp = r(b.lat - a.lat), dl = r(b.lon - a.lon);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const ang = (x, y) => { let d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
const q = v => v == null ? '' : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);

function build(beaches, flags) {
  const B = beaches.filter(b => b && b.id && b.lat != null && b.lon != null);
  const head = ['beach_id', 'beach', 'state', 'lat', 'lon', 'faces_deg', 'deep_10ft_yd', 'neighbors_same_facing', 'neighbor_ids',
    'neighbor_count', 'nearest_same_facing_mi', 'nearest_beach_mi', 'nearest_beach_facing_diff_deg', 'auto_check', 'hand_flag'];
  const rows = B.map(b => {
    const oth = B.filter(o => o !== b).map(o => ({ o, d: mi(b, o) })).sort((x, y) => x.d - y.d);
    const same = b.faces == null ? [] : oth.filter(x => x.d <= MAX_MI && x.o.faces != null && ang(b.faces, x.o.faces) <= MAX_FACE_DEG).slice(0, MAX_NEIGHBORS);
    const n0 = oth[0], diff0 = n0 && b.faces != null && n0.o.faces != null ? Math.round(ang(b.faces, n0.o.faces)) : null, chk = [];
    if (b.faces == null) chk.push('no facing in shark-data');
    if (!same.length) chk.push('no same-facing neighbor in ' + MAX_MI + ' mi');
    if (n0 && n0.d <= BEND_MI && diff0 > MAX_FACE_DEG) chk.push('coast bends: nearest beach faces differently');
    if (/inlet/i.test(b.name)) chk.push('inlet in name');
    const dep = b.depth && b.depth.to10ftYd != null ? b.depth.to10ftYd : null;
    return [b.id, b.name, b.state, b.lat, b.lon, b.faces, dep,
      same.map(x => x.o.name + (x.o.state !== b.state ? ', ' + x.o.state : '') + ' (' + Math.round(x.d) + ' mi)').join('; '),
      same.map(x => x.o.id).join(' '), same.length, same.length ? Math.round(same[0].d * 10) / 10 : null,
      n0 ? Math.round(n0.d * 10) / 10 : null, diff0, chk.join('; '), flags[b.id] || ''];
  });
  return [head].concat(rows).map(r => r.map(q).join(',')).join('\n') + '\n';
}

async function main() {
  const r = await fetch(DATA_URL, { signal: AbortSignal.timeout(45000) });
  if (!r.ok) { console.log('Neighbours skipped: shark-data.json HTTP ' + r.status); return; }
  const j = await r.json();
  if (!Array.isArray(j.beaches) || !j.beaches.length) { console.log('Neighbours skipped: no beaches'); return; }
  let flags = {};
  try { flags = JSON.parse(fs.readFileSync('data/neighbor-flags.json', 'utf8')); } catch (e) {}
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/neighbors.csv', build(j.beaches, flags));
  console.log('Neighbours: ' + j.beaches.length + ' beaches written to data/neighbors.csv');
}

if (require.main === module) main().catch(e => console.log('Neighbours skipped: ' + e.message));
module.exports = { build, MAX_MI, MAX_FACE_DEG };
