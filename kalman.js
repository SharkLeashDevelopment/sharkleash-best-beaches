// SharkLeash Kalman filter, SHADOW RUN (Dec 29, 2026). Record keeping only: nothing here changes a score.
// Runs after score.js, beside the sensor trains (trains.js), on the same raw sensor readings, and grades both the same way so David can
// decide when to cut over. One filter covers every sensor: its uncertainty grows between runs at each sensor's own pace, a new reading
// pulls it back, and nearby sensors share movement, so a missing sensor keeps moving with its neighbours.
//   data/shadow/sensor-readings-YYYY-MM.jsonl   every run's raw readings, one line a run (both methods are replayed from this, so nothing can drift)
//   data/shadow/kalman-tests-YYYY-MM.csv        every graded guess: time, kind (hidden = a sensor hidden on purpose; real = a real dropout that came back), hours missing, sensor, truth, train, filter, filter's stated +/- (95%)
//   data/shadow/kalman-grade.json               the scorecard and the cutover checks
//   data/shadow/kalman-now.json                 what both say right now for sensors that are missing
// Weights were learned on Nov 19 to Dec 13, 2026 and are locked in kalman-weights.json.
const fs = require('fs'), trains = require('./trains.js');
const W = JSON.parse(fs.readFileSync(__dirname + '/kalman-weights.json', 'utf8')), P = W.settings;
const DIR = 'data/shadow/', H = 36e5, DAYS = 14, GAPS = [6, 12, 24, 36], EVERY_H = 12, REAL_H = 2.5, SPEC_F = 2;
const START = '2026-12-29', MIN_DAYS = 14, MIN_REAL = 30;

const km = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(Math.min(1, h))); };

function model(pos) {                                          // pos: { id: [lat, lon] }
  const ids = Object.keys(pos).sort(), n = ids.length, ix = {}, Q = new Float64Array(n * n); ids.forEach((k, i) => { ix[k] = i; });
  const s = ids.map(k => Math.sqrt((W.sensors[k] || [0, 0, W.pool])[2]));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) Q[i * n + j] = (i === j ? 1 : P.shared * Math.exp(-km(pos[ids[i]], pos[ids[j]]) / P.reachKm)) * s[i] * s[j];
  return { ids, ix, n, Q };
}
function start(m) { const x = new Float64Array(m.n).fill(60), C = new Float64Array(m.n * m.n); for (let i = 0; i < m.n; i++) C[i * m.n + i] = 400; return { x, C, t: null, held: {} }; }
const copy = f => ({ x: f.x.slice(), C: f.C.slice(), t: f.t, held: JSON.parse(JSON.stringify(f.held)) });

function solve(A, B, k, c) {                                   // A (k x k, symmetric positive definite) X = B (k x c), Cholesky, in place
  for (let j = 0; j < k; j++) {
    let d = A[j * k + j]; for (let p = 0; p < j; p++) d -= A[j * k + p] ** 2; if (!(d > 0)) throw new Error('filter matrix broke'); d = Math.sqrt(d); A[j * k + j] = d;
    for (let i = j + 1; i < k; i++) { let v = A[i * k + j]; for (let p = 0; p < j; p++) v -= A[i * k + p] * A[j * k + p]; A[i * k + j] = v / d; }
  }
  for (let i = 0; i < k; i++) { for (let p = 0; p < i; p++) { const l = A[i * k + p]; if (l) for (let q = 0; q < c; q++) B[i * c + q] -= l * B[p * c + q]; } const d = A[i * k + i]; for (let q = 0; q < c; q++) B[i * c + q] /= d; }
  for (let i = k - 1; i >= 0; i--) { for (let p = i + 1; p < k; p++) { const l = A[p * k + i]; if (l) for (let q = 0; q < c; q++) B[i * c + q] -= l * B[p * c + q]; } const d = A[i * k + i]; for (let q = 0; q < c; q++) B[i * c + q] /= d; }
  return B;
}
function step(m, f, run, hide) {
  const n = m.n, dt = f.t == null ? 0 : (run.t - f.t) / H, C = f.C, r = P.noiseF ** 2; f.t = run.t;
  if (dt) for (let i = 0; i < n * n; i++) C[i] += m.Q[i] * dt;
  const k = [], y = []; for (const id in run.r) if (id !== hide && id in m.ix) { k.push(m.ix[id]); y.push(run.r[id]); }
  const c = k.length; if (!c) return;
  for (let a = 0; a < c; a++) {                                // David's qualify rule: 3 odd readings in a row that agree within 2F are real water, so take them
    const q = k[a], d = Math.abs(y[a] - f.x[q]), b = d / Math.sqrt(C[q * n + q] + r), h = (f.held[q] || []).filter(v => f.t - v[0] <= 24 * H && Math.abs(v[1] - y[a]) <= 2);
    if (b > P.gate || (h.length && d > 1)) { h.push([f.t, y[a]]); if (h.length >= P.qualify) { C[q * n + q] += (y[a] - f.x[q]) ** 2; f.held[q] = []; } else f.held[q] = h; } else delete f.held[q];
  }
  const V = new Float64Array(c * c), B = new Float64Array(c * n), e = y.map((v, a) => v - f.x[k[a]]);
  for (let a = 0; a < c; a++) { const o = k[a] * n; for (let b = 0; b < c; b++) V[a * c + b] = C[o + k[b]]; V[a * c + a] += r; for (let j = 0; j < n; j++) B[a * n + j] = C[o + j]; }
  for (let a = 0; a < c; a++) { const s = V[a * c + a], g = Math.max(1, Math.abs(e[a]) / Math.sqrt(s) / P.gate); V[a * c + a] = s * g * g; }   // a reading far outside its expected range counts for less
  const G = B.slice(); solve(V, G, c, n);                      // G = V^-1 * C[k,:], so the gain is its transpose
  for (let a = 0; a < c; a++) for (let i = 0; i < n; i++) f.x[i] += G[a * n + i] * e[a];
  for (let a = 0; a < c; a++) for (let i = 0; i < n; i++) { const g = G[a * n + i]; if (g) for (let j = 0; j < n; j++) C[i * n + j] -= g * B[a * n + j]; }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) C[i * n + j] = C[j * n + i] = (C[i * n + j] + C[j * n + i]) / 2;
}
function guess(m, f, id) { const i = m.ix[id], s = Math.sqrt(f.C[i * m.n + i] + P.noiseF ** 2) * P.widen * (P.wide[id] || 1); return { f: f.x[i], pm: 1.96 * s }; }

/* ---- the log ---- */
const month = t => new Date(t).toISOString().slice(0, 7), r2 = x => x == null ? null : Math.round(x * 100) / 100;
function readLog(now) {
  const from = now - DAYS * 24 * H, out = [], pos = {}; for (const k in W.sensors) pos[k] = W.sensors[k].slice(0, 2);
  [...new Set([month(from), month(now)])].forEach(mo => { let s; try { s = fs.readFileSync(DIR + 'sensor-readings-' + mo + '.jsonl', 'utf8'); } catch (e) { return; }
    s.split('\n').forEach(l => { if (!l) return; let j; try { j = JSON.parse(l); } catch (e) { return; } if (j.pos) Object.assign(pos, j.pos); if (j.t >= from && j.t <= now) out.push(j); }); });
  return { runs: out.sort((a, b) => a.t - b.t), pos };
}
const asStations = (run, pos, hide) => Object.keys(run.r).filter(id => id !== hide && pos[id]).map(id => ({ id, lat: pos[id][0], lon: pos[id][1], wt: (run.r[id] - 32) * 5 / 9 }));
const cur = (run, hide) => { const o = {}; for (const id in run.r) if (id !== hide) o[id] = run.r[id]; return o; };

/* one guess by each method for sensor id at the last run, with that sensor hidden from run a on */
function duel(m, runs, pos, id, a, fs0, tr0) {
  const f = copy(fs0), T = JSON.parse(JSON.stringify(tr0)), z = runs.length - 1;
  for (let i = a; i < z; i++) { step(m, f, runs[i], id); trains.apply(asStations(runs[i], pos, id), T, runs[i].t); }
  const e = trains.estimate(T, id, runs[z].t, cur(runs[z], id)); step(m, f, runs[z], id);
  return { train: e ? e.f : null, kf: guess(m, f, id) };
}
function grade(runs, pos, hiddenToo) {                         // rows of [kind, hours, id, truth, train, filter, pm] for the newest run, plus what is missing now
  const m = model(pos), z = runs.length - 1, now = runs[z].t, at = {}, rows = [], lastSeen = {};
  runs.slice(0, z).forEach((q, i) => { for (const id in q.r) lastSeen[id] = i; });
  const want = new Set(); if (hiddenToo) GAPS.forEach(g => { const a = runs.findIndex(q => q.t > now - (g + 0.5) * H); if (a > 0 && a <= z) { at[g] = a; want.add(a); } });
  const back = Object.keys(runs[z].r).filter(id => id in lastSeen && lastSeen[id] < z - 1 /* missing while others reported, not just a gap between runs */ && now - runs[lastSeen[id]].t > REAL_H * H && now - runs[lastSeen[id]].t <= 96 * H), gone = Object.keys(lastSeen).filter(id => !(id in runs[z].r) && now - runs[lastSeen[id]].t <= 96 * H);
  back.concat(gone).forEach(id => want.add(lastSeen[id] + 1));
  const f = start(m), T = {}, snap = {};
  for (let i = 0; i <= z; i++) { if (want.has(i)) snap[i] = [copy(f), JSON.parse(JSON.stringify(T))]; if (i < z) { step(m, f, runs[i]); trains.apply(asStations(runs[i], pos), T, runs[i].t); } }
  const add = (kind, id, a) => { const h = a - 1 >= 0 && id in runs[a - 1].r ? a - 1 : runs.slice(0, a).map(q => id in q.r).lastIndexOf(true); if (h < 0) return; const d = duel(m, runs, pos, id, a, snap[a][0], snap[a][1]);
    rows.push([kind, r2((now - runs[h].t) / H), id, r2(runs[z].r[id]), r2(d.train), r2(d.kf.f), r2(d.kf.pm)]); return d; };
  for (const g in at) for (const id in runs[z].r) if (runs[at[g] - 1].r[id] != null) add('hidden' + g, id, at[g]);
  back.forEach(id => add('real', id, lastSeen[id] + 1));
  const missing = gone.map(id => { const a = lastSeen[id] + 1, d = duel(m, runs, pos, id, a, snap[a][0], snap[a][1]); return { id, hours: r2((now - runs[lastSeen[id]].t) / H), last: runs[lastSeen[id]].r[id], train: r2(d.train), filter: r2(d.kf.f), pm: r2(d.kf.pm) }; });
  return { rows, missing };
}

/* ---- the scorecard ---- */
function stats(e) { const n = e.length; if (!n) return null; const m = e.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1)); return { n, miss: r2(e.reduce((a, b) => a + Math.abs(b), 0) / n), lean: r2(m), over3F: r2(100 * e.filter(x => Math.abs(x) > 3).length / n), cpk: n >= 20 && s > 0 ? r2((SPEC_F - Math.abs(m)) / (3 * s)) : null }; }
function scorecard(R, now) {                                   // R: [[time, kind, hours, id, truth, train, filter, pm]]
  const both = R.filter(x => x[5] != null), by = k => both.filter(x => x[1] === k), pair = a => ({ train: stats(a.map(x => x[5] - x[4])), filter: stats(a.map(x => x[6] - x[4])) });
  const g = {}; GAPS.forEach(h => { g[h + 'h'] = pair(by('hidden' + h)); }); const real = pair(by('real')), only = R.filter(x => x[5] == null);
  const days = {}; both.filter(x => x[1] !== 'real').forEach(x => { const d = days[x[0].slice(0, 10)] = days[x[0].slice(0, 10)] || [0, 0]; d[0] += Math.abs(x[5] - x[4]); d[1] += Math.abs(x[6] - x[4]); });
  const dk = Object.keys(days), won = dk.filter(d => days[d][1] < days[d][0]).length, cover = R.length ? r2(100 * R.filter(x => Math.abs(x[6] - x[4]) <= x[7]).length / R.length) : null;
  const all = pair(both.filter(x => x[1] !== 'real')), le = (h, slack) => { const q = g[h]; return !!(q.train && q.filter.miss <= q.train.miss + slack); };
  const checks = {
    'At least 14 days graded': dk.length >= MIN_DAYS,
    'Beats the train when a sensor is out 24 and 36 hours': !!(g['24h'].train && g['36h'].train && g['24h'].filter.miss < g['24h'].train.miss && g['36h'].filter.miss < g['36h'].train.miss),
    'No worse than the train at 6 and 12 hours (within 0.05F)': le('6h', 0.05) && le('12h', 0.05),
    'No more big misses (over 3F) than the train': !!(all.train && all.filter.over3F <= all.train.over3F),
    'Wins at least 7 days in 10': dk.length > 0 && won / dk.length >= 0.7,
    'At least 30 real dropouts, and no worse on them (within 0.05F)': !!(real.train && real.train.n >= MIN_REAL && real.filter.miss <= real.train.miss + 0.05),
    'Its stated range holds at least 93% of the time': cover != null && cover >= 93
  };
  const sen = {}; both.forEach(x => { const s = sen[x[3]] = sen[x[3]] || []; s.push(x); });
  const sensors = Object.keys(sen).map(id => { const q = pair(sen[id]); return { id, n: q.train.n, train: q.train.miss, filter: q.filter.miss }; }).sort((a, b) => (b.filter - b.train) - (a.filter - a.train));
  return { updated: new Date(now).toISOString(), note: 'SHADOW ONLY, no scores use this. miss = average F off from the real reading; lean + = ran warm; over3F = % of guesses more than 3F off; cpk uses a spec of +/- ' + SPEC_F + 'F. Hidden = the sensor was hidden on purpose for that long. Hidden tests repeat every ' + EVERY_H + ' h.',
    started: START, daysGraded: dk.length, daysFilterWon: won, readyToCutOver: Object.values(checks).every(Boolean), checks, hidden: g, realDropouts: real, statedRangeHeldPct: cover, trainHadGivenUp: { n: only.length, filter: stats(only.map(x => x[6] - x[4])) }, sensorsFilterWorstFirst: sensors };
}
function readTests() {
  const R = []; let f = []; try { f = fs.readdirSync(DIR).filter(x => /^kalman-tests-.*\.csv$/.test(x)); } catch (e) {}
  f.forEach(x => fs.readFileSync(DIR + x, 'utf8').split('\n').slice(1).forEach(l => { if (!l) return; const c = l.split(','); R.push([c[0], c[1], +c[2], c[3], +c[4], c[5] === '' ? null : +c[5], +c[6], +c[7]]); })); return R;
}
function main() {
  const j = JSON.parse(fs.readFileSync(DIR + 'sensors-now.json', 'utf8')), now = j.t; if (Date.now() - now > 3 * H) { console.log('Kalman shadow: no fresh sensor readings, skipped'); return; }
  const lf = DIR + 'sensor-readings-' + month(now) + '.jsonl'; let L = readLog(now);
  if (!L.runs.some(q => q.t === now)) {
    const r = {}, np = {}; j.raw.forEach(p => { r[p.id] = r2(p.f); if (!L.pos[p.id]) np[p.id] = [p.lat, p.lon]; });
    const line = { t: now, r }; if (Object.keys(np).length) line.pos = np; fs.appendFileSync(lf, JSON.stringify(line) + '\n'); L = readLog(now);
  }
  const tf = DIR + 'kalman-tests-' + month(now) + '.csv', old = readTests(), lastHid = old.filter(x => x[1] !== 'real').map(x => Date.parse(x[0])).sort((a, b) => b - a)[0], due = !lastHid || now - lastHid >= (EVERY_H - 0.5) * H;
  const G = grade(L.runs, L.pos, due), iso = new Date(now).toISOString();
  if (G.rows.length && !old.some(x => x[0] === iso)) { if (!fs.existsSync(tf)) fs.writeFileSync(tf, 'time,kind,hours,sensor,truth,train,filter,pm95\n'); fs.appendFileSync(tf, G.rows.map(x => [iso].concat(x.map(v => v == null ? '' : v)).join(',')).join('\n') + '\n'); }
  const S = scorecard(readTests(), now); fs.writeFileSync(DIR + 'kalman-grade.json', JSON.stringify(S, null, 1)); fs.writeFileSync(DIR + 'kalman-now.json', JSON.stringify({ at: iso, note: 'SHADOW ONLY', missing: G.missing }, null, 1));
  console.log('Kalman shadow: ' + L.runs.length + ' runs replayed, ' + G.rows.length + ' guesses graded, ' + G.missing.length + ' sensors missing now, ' + S.daysGraded + ' days graded, ready to cut over: ' + (S.readyToCutOver ? 'YES' : 'no'));
}
if (require.main === module) main();
module.exports = { model, start, step, copy, guess, grade, scorecard, readLog };
