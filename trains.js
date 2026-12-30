// SharkLeash sensor trains (Dec 28, 2026)
// Each water temp sensor is a train of readings. How steady the train has been decides how long its last reading stays good, and a
// reading that breaks from the train has to be confirmed before it is used. (Idea: David Lucas, frequency-based sampling.)
//   - Reading fits the train                         -> measured, use it.
//   - Reading jumps and the neighbours moved with it -> weather, use it.
//   - Reading jumps alone                            -> hold it, use the train's estimate. QUALIFY readings in a row that agree start a new train.
//   - Sensor missing                                 -> the train's estimate until its shelf life runs out: the last reading, and once that is
//                                                       MOVE_H old, moved by how much the neighbours changed since. Then the satellite, as before.
// Every value it fills in is marked est:true, so it can be shown as estimated, never as measured.
const fs = require('fs');
const FILE = 'data/sensor-trains.json', H = 36e5;
const KEEP = 14, KEEP_H = 96;                                  // readings kept per sensor
const STEADY = 0.1, JUMPY = 0.25;                              // average F of change per hour
const SHELF_H = { steady: 48, middle: 36, jumpy: 24 };         // how long an estimate may stand in
const JUMP_F = 3, JUMP_PER_H = 0.15, JUMP_MAX = 6;             // allowed change since the last reading
const QUALIFY = 3, AGREE_F = 2, MOVE_H = 12, NEAR_KM = 200, NEAR_N = 4;

const km = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const lastOf = T => T.r[T.r.length - 1];

function speed(T) {                                            // F per hour over the train, null when it is too short to judge
  let s = 0, n = 0; const a = T.r.slice(-8);
  for (let i = 1; i < a.length; i++) { const h = (a[i][0] - a[i - 1][0]) / H; if (h > 8) continue; s += Math.abs(a[i][1] - a[i - 1][1]); n += h; }
  return n >= 4 ? s / n : null;
}
function grade(T) { const v = speed(T); return v == null ? 'jumpy' : v < STEADY ? 'steady' : v < JUMPY ? 'middle' : 'jumpy'; }
function valueAt(T, t, within) { let b = null; for (const x of T.r) if (Math.abs(x[0] - t) <= within && (!b || Math.abs(x[0] - t) < Math.abs(b[0] - t))) b = x; return b ? b[1] : null; }

// how much the nearest other sensors changed between t0 and now; cur = { id: F } readings of this run
function neighbourChange(S, id, t0, cur) {
  const T = S[id]; let s = 0, w = 0, n = 0;
  const near = Object.keys(cur).filter(k => k !== id && S[k]).map(k => ({ k, d: km(T, S[k]) })).filter(x => x.d <= NEAR_KM).sort((a, b) => a.d - b.d);
  for (const { k, d } of near) { const was = valueAt(S[k], t0, 4 * H); if (was == null) continue; const q = 1 / Math.max(d, 20); s += q * (cur[k] - was); w += q; if (++n >= NEAR_N) break; }
  return n ? { f: s / w, n } : null;
}
function estimate(S, id, now, cur) {
  const T = S[id]; if (!T || !T.r.length) return null;
  const [t0, f0] = lastOf(T), age = (now - t0) / H, g = grade(T); if (age < 0 || age > SHELF_H[g]) return null;
  const c = age > MOVE_H ? neighbourChange(S, id, t0, cur) : null;
  return { f: f0 + (c ? c.f : 0), age, grade: g, moved: !!c };
}

// B: this run's stations [{id,lat,lon,wt (C)}]. Returns the list to score with; S (the saved trains) is updated in place.
function apply(B, S, now) {
  now = now || Date.now(); const ok = p => p.wt != null && !isNaN(p.wt), cur = {}, log = { used: 0, held: [], requalified: [], filled: [] };
  B.forEach(p => { if (ok(p)) cur[p.id] = p.wt * 9 / 5 + 32; });
  const verdict = {};
  B.forEach(p => {                                             // judge every reading against the trains as they stood before this run
    if (!ok(p)) return; const f = cur[p.id], T = S[p.id]; if (!T || !T.r.length) { verdict[p.id] = 'new'; return; }
    const [t0, f0] = lastOf(T), h = (now - t0) / H; if (h > KEEP_H) { verdict[p.id] = 'new'; return; }
    const lim = Math.min(JUMP_MAX, JUMP_F + JUMP_PER_H * h); if (Math.abs(f - f0) <= lim) { verdict[p.id] = 'ok'; return; }
    const c = neighbourChange(S, p.id, t0, cur); if (c && c.n >= 2 && Math.abs(f - (f0 + c.f)) <= lim) { verdict[p.id] = 'ok'; return; }
    const hold = (T.hold || []).filter(x => now - x[0] <= 24 * H && Math.abs(x[1] - f) <= AGREE_F).concat([[now, f]]);
    verdict[p.id] = hold.length >= QUALIFY ? 'requalified' : 'held'; T.hold = hold;
  });
  const out = B.map(p => {
    const v = verdict[p.id]; if (v !== 'held') return p;
    const e = estimate(S, p.id, now, cur); log.held.push({ id: p.id, read: Math.round(cur[p.id] * 10) / 10, using: e ? Math.round(e.f * 10) / 10 : null });
    return Object.assign({}, p, { wt: e ? (e.f - 32) * 5 / 9 : null, est: e ? true : undefined, estAge: e ? e.age : undefined, estMoved: e && e.moved || undefined, held: e ? true : undefined });
  });
  for (const id in S) {                                        // sensors with no reading this run
    if (cur[id] != null) continue; const e = estimate(S, id, now, cur); if (!e) continue;
    const i = out.findIndex(p => p.id === id), x = { wt: (e.f - 32) * 5 / 9, est: true, estAge: e.age, estMoved: e.moved || undefined };
    if (i >= 0) out[i] = Object.assign({}, out[i], x); else out.push(Object.assign({ id, lat: S[id].lat, lon: S[id].lon, wv: null, wp: null, wd: null }, x));
    log.filled.push({ id, f: Math.round(e.f * 10) / 10, age: Math.round(e.age), grade: e.grade });
  }
  B.forEach(p => {
    const v = verdict[p.id]; if (!v || v === 'held') return; const pt = [now, Math.round(cur[p.id] * 100) / 100]; let T = S[p.id];
    if (v === 'requalified') { log.requalified.push(p.id); T.r = T.hold; } else if (v === 'new') { T = S[p.id] = { r: [pt] }; } else T.r.push(pt);
    delete T.hold; T.lat = p.lat; T.lon = p.lon; T.r = T.r.filter(x => now - x[0] <= KEEP_H * H).slice(-KEEP); log.used++;
  });
  for (const id in S) if (!S[id].r.length || now - lastOf(S[id])[0] > KEEP_H * H) delete S[id];
  return { stations: out, log };
}
function load(f) { try { return JSON.parse(fs.readFileSync(f || FILE, 'utf8')).trains || {}; } catch (e) { return {}; } }
function save(S, f) { fs.mkdirSync('data', { recursive: true }); fs.writeFileSync(f || FILE, JSON.stringify({ at: new Date().toISOString(), trains: S })); }
module.exports = { apply, estimate, grade, load, save, SHELF_H };
