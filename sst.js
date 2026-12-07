// sst.js: satellite water temps for the Shark Water map, fetched once here instead of on every visitor's phone.
// Downloads the same NOAA MUR satellite tiles the map embed asks for (same coastline, same tile boxes, same query)
// and saves them in one file, data/sst-tiles.json. conditions.js hands these to the map, so it colors the coast in
// about a second. For any tile missing here or more than 36 hours old, the map falls back to fetching NOAA itself.
// MUR updates once a day, so this only re-downloads when the saved copy is over 11 hours old (about twice a day, keeping the repo small).
const fs = require('fs');
const COAST_URL = 'https://raw.githubusercontent.com/SharkLeashDevelopment/sharkleash-data/main/coastline.json';
const SST_URL = 'https://coastwatch.pfeg.noaa.gov/erddap/griddap/jplMURSST41F.json?';
const STRIDE = 10, TILE = 3;          // must match the embed (STRIDE, TILE)
const REFRESH_H = 11, BUDGET_MS = 6 * 60e3;
const UA = { 'User-Agent': 'SharkLeash Best Beaches (sharkleashfishing.com)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* same parsing and tile boxes as the embed's parseCoast() and tiles() */
function points(coast) {
  const PTS = [];
  coast.split('|').forEach(l => { const t = l.split('~'); let a = 0, o = 0; const line = [];
    t[1].split(' ').forEach(s => { const q = s.split(','); a += +q[0]; o += +q[1]; line.push([a / 100, o / 100]); }); PTS.push(line); });
  return PTS;
}
function tiles(PTS) {
  const t = {};
  PTS.forEach(l => l.forEach(p => { const k = Math.floor(p[0] / TILE) + ',' + Math.floor(p[1] / TILE), b = t[k] || (t[k] = { s: 90, n: -90, w: 180, e: -180 });
    b.s = Math.min(b.s, p[0]); b.n = Math.max(b.n, p[0]); b.w = Math.min(b.w, p[1]); b.e = Math.max(b.e, p[1]); }));
  return Object.keys(t).map(k => { const b = t[k]; return [+(b.s - 0.3).toFixed(2), +(b.n + 0.3).toFixed(2), +(b.w - 0.3).toFixed(2), +(b.e + 0.3).toFixed(2)]; });
}
/* the exact query text the embed builds, used as the lookup key */
function query(b) { return 'analysed_sst[(last)][(' + b[0] + '):' + STRIDE + ':(' + b[1] + ')][(' + b[2] + '):' + STRIDE + ':(' + b[3] + ')]'; }

async function getJ(u, tries = 2) {
  let why = '';
  for (let k = 0; k < tries; k++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(45000) }); if (r.ok) return await r.json(); why = 'HTTP ' + r.status; }
    catch (e) { why = e.message; }
    await sleep(2000 * (k + 1));
  }
  throw new Error(why || 'failed');
}
/* same filtering as the embed's loadTile() */
function cellsOf(j) {
  const cn = j.table.columnNames, it = cn.indexOf('time'), ila = cn.indexOf('latitude'), ilo = cn.indexOf('longitude'), iv = cn.indexOf('analysed_sst'), out = { day: '', cells: [] };
  j.table.rows.forEach(r => { const v = r[iv]; if (v === null || isNaN(v) || v < 28 || v > 98) return; out.day = r[it]; out.cells.push([+(+r[ila]).toFixed(2), +(+r[ilo]).toFixed(2), +(+v).toFixed(1)]); });
  return out;
}

module.exports = async function (file, opt) {
  opt = opt || {};
  const get = opt.getJ || getJ;
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
  const coast = (await get(COAST_URL)).coast;
  const list = tiles(points(coast)), keys = list.map(query);
  const old = k => !(prev && prev.tiles && prev.tiles[k] && Date.now() - new Date(prev.tiles[k].at) < REFRESH_H * 36e5);
  if (!opt.force && !keys.some(old)) return 'saved copy is fresh, skipped';
  const out = {}, t0 = Date.now(); let ok = 0, kept = 0, failed = 0, i = 0;
  async function worker() {
    while (i < list.length) {
      const k = keys[i++];
      if (Date.now() - t0 > BUDGET_MS) { if (prev && prev.tiles && prev.tiles[k]) { out[k] = prev.tiles[k]; kept++; } else failed++; continue; }
      try { const c = cellsOf(await get(SST_URL + encodeURIComponent(k))); if (!c.cells.length) throw new Error('empty'); c.at = new Date().toISOString(); out[k] = c; ok++; }
      catch (e) { if (prev && prev.tiles && prev.tiles[k]) { out[k] = prev.tiles[k]; kept++; } else failed++; }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (!ok && !kept) return 'NOAA satellite feed unreachable, nothing saved';
  /* each tile keeps the time it was downloaded: a tile kept from an earlier run keeps its old time, so the map can tell its age */
  fs.writeFileSync(file, JSON.stringify({ _readme: 'Satellite water temp tiles for the Shark Water map (written by sst.js). Keys are the map\'s own NOAA queries; cells are [lat, lon, °F]; at = when that tile was downloaded.', updated: new Date().toISOString(), tiles: out }));
  return ok + ' tiles fresh' + (kept ? ', ' + kept + ' kept from the last good copy' : '') + (failed ? ', ' + failed + ' missing' : '');
};
module.exports.tiles = tiles; module.exports.points = points; module.exports.query = query;
