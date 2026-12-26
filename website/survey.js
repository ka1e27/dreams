/* Home page: map a real pond (section #try). A satellite map you can move and search, like V1's route planner: tap the water
   to lay a path, and the boat drives it, reading depth and temperature, while the pond's bottom shows up behind it.
   What's real: the map, every shoreline, and the depths of the 264 ponds Massachusetts has measured. Other depths, and every
   temperature, are made up, and the page says which. The boat is the team's V3 model (media/boat-lite.glb, from
   tools/make_models.py), drawn larger than life so it can be seen.
   MapLibre draws the map. three.js (pinned by the import map in index.html) draws the water, the bottom and the boat on a
   canvas over it, through the same camera. Both load only when the section comes near the screen. */

/* ---------- where the map comes from: all free to use with credit, which the section's credit line gives ---------- */
const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl.js', SRI = 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF';
const PICTURES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false';   // Esri's satellite pictures
const SHORES = 'https://tiles.openfreemap.org/planet';     // OpenStreetMap's ponds, lakes and rivers, as map tiles
const TILE_READER = ['https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm', 'https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.3/+esm'];
const DEPTHS = 'https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/AGOL/MassWildlife_Inland_Bathymetry/FeatureServer/0/query';   // MassGIS: the state's depth lines
const SEARCH = 'https://nominatim.openstreetmap.org/search';

/* ---------- the ponds that are ready to go: their shorelines and depth lines are in media/ponds.json, from tools/build_ponds.py ---------- */
const PLACES = {
  walden: { name: 'Walden Pond', hello: 'Walden Pond, Concord. Thoreau measured it by hand in 1846. Your turn: tap the water.',
    start: [-71.33545, 42.4391], demo: [[-71.3377, 42.4392], [-71.3399, 42.44], [-71.3418, 42.43895], [-71.3437, 42.4391]] },
  jamaica: { name: 'Jamaica Pond', hello: 'Jamaica Pond, Boston. Its water runs into the Muddy River. Tap it to lay a path.',
    start: [-71.11835, 42.3162], demo: [[-71.11956, 42.31549], [-71.12155, 42.31647], [-71.12, 42.3176], [-71.1207, 42.3199]] },
  muddy: { name: 'Leverett Pond', hello: 'Leverett Pond, part of the Muddy River in Boston, the river we’ll test on first. Tap it to lay a path.',
    start: [-71.1146, 42.3278], demo: [[-71.11405, 42.32845], [-71.1137, 42.3292], [-71.1134, 42.33]] },
};

/* ---------- sizes. The drawing is in units, not metres: a pond is about 120 units long whatever its real size, so the boat,
   its wake and the strip it maps always look right. pond.k says how many metres a unit is ---------- */
const LONG = 120, SWATH = 7.2;                             // SWATH: how wide a strip one pass maps
const SPEED = 1.29, PACE = 14.2, PACE_WHOLE = 20.6;        // 2.5 knots, our planned cruise, in m/s; and how fast that's drawn, in units a second (more for the whole pond)
const BOAT_SIZE = 12;                                      // units to a metre of boat
const WATERLINE = -0.13;                                   // the design waterline, from the top of the hulls (118 mm draft)
const DEEP = 5, RELIEF = 1.6;                              // every pond's deepest spot is drawn DEEP * RELIEF units down
const TEMP = [13, 20];
const REACH = 800;                                         // on big water, how far from the launch the survey goes, in metres
const FOV = 28;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hump = (x, z, [cx, cz], s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
const rough = (x, z) => Math.sin(x * 0.31 + 1.3 * Math.sin(z * 0.17)) * Math.cos(z * 0.27 - 0.8 * Math.cos(x * 0.13)) * 0.6 + Math.sin(x * 0.71 - z * 0.53) * 0.25;
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* the flat map, 0 to 1 across the world (Web Mercator) */
const AROUND = 40075016.7, lonX = (lng) => (lng + 180) / 360, latY = (lat) => 0.5 - Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) / 2 / Math.PI;
const xLon = (x) => x * 360 - 180, yLat = (y) => Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) * 2 / RAD - 90;

/* ---------- page ---------- */
const $ = (id) => document.getElementById(id);
const stage = $('sv-stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (stage) {
  const go = () => start().catch(() => { stage.insertAdjacentHTML('afterbegin', stage.querySelector('noscript').textContent); stage.classList.add('off'); $('sv-status').textContent = 'This browser can’t run the 3D survey. The planner and the command center below work without it.'; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '700px 0px' });
    io.observe(stage);
  } else go();
}

/* ---------- real water, turned into something the boat can drive on ---------- */
const pause = () => new Promise(r => setTimeout(r));          // heavy work goes in short pieces, so the page keeps scrolling
const get = async (url, ms = 9000) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status); return r; };

/* which cells of a grid are water. shapes: outlines on the flat map, each a list of rings; (x0, y0) is the grid's corner and step its cell */
const wetCells = (shapes, x0, y0, step, W, H) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const rings of shapes) {
    g.beginPath();
    for (const r of rings) { r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) / step, (y - y0) / step)); g.closePath(); }
    g.fill('evenodd');
  }
  const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  return m;
};
const nearestWet = (m, W, H, x, y, far) => {
  let best = -1, near = far * far;
  for (let j = Math.max(0, Math.floor(y - far)); j < Math.min(H, y + far + 1); j++) for (let i = Math.max(0, Math.floor(x - far)); i < Math.min(W, x + far + 1); i++) if (m[j * W + i]) { const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2; if (d < near) { near = d; best = j * W + i; } }
  return best;
};
/* only the water joined to one cell, and how far it reaches */
const joined = (m, W, H, first) => {
  const on = new Uint8Array(W * H), todo = [first], b = { x0: W, x1: 0, y0: H, y1: 0 }; on[first] = 1;
  while (todo.length) {
    const i = todo.pop(), x = i % W, y = (i - x) / W;
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
    if (x > 0 && m[i - 1] && !on[i - 1]) { on[i - 1] = 1; todo.push(i - 1); }
    if (x < W - 1 && m[i + 1] && !on[i + 1]) { on[i + 1] = 1; todo.push(i + 1); }
    if (y > 0 && m[i - W] && !on[i - W]) { on[i - W] = 1; todo.push(i - W); }
    if (y < H - 1 && m[i + W] && !on[i + W]) { on[i + W] = 1; todo.push(i + W); }
  }
  b.edge = b.x0 === 0 || b.y0 === 0 || b.x1 === W - 1 || b.y1 === H - 1;
  return [on, b];
};
/* distance from every cell to the nearest one marked 0, in cells (Felzenszwalb and Huttenlocher's way) */
const distances = (mark, W, H) => {
  const f = Float64Array.from(mark, v => (v ? 1e12 : 0)), n = Math.max(W, H), g = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (at, step, m) => {
    for (let i = 0; i < m; i++) g[i] = f[at + i * step];
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < m; q++) {
      let s; for (;;) { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * (q - r)); if (s > z[k] || k === 0) break; k--; }
      if (s <= z[k]) { v[0] = q; continue; }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; f[at + q * step] = (q - v[k]) ** 2 + g[v[k]]; }
  };
  for (let x = 0; x < W; x++) line(x, W, H);
  for (let y = 0; y < H; y++) line(y * W, 1, W);
  return f.map(Math.sqrt);
};
/* a smooth surface through the cells that are known (the rest are NaN): solved small first, then refined */
const surface = (known, W, H) => {
  const u = new Float32Array(W * H);
  if (Math.min(W, H) > 10) {
    const w = (W + 1) >> 1, h = (H + 1) >> 1, v = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = known[y * W + x]; if (a === a) { const j = (y >> 1) * w + (x >> 1); v[j] += a; n[j]++; } }
    for (let j = 0; j < v.length; j++) v[j] = n[j] ? v[j] / n[j] : NaN;
    const c = surface(v, w, h);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) u[y * W + x] = c[(y >> 1) * w + (x >> 1)];
  } else { let s = 0, n = 0; for (const a of known) if (a === a) { s += a; n++; } u.fill(n ? s / n : 0); }
  for (let i = 0; i < u.length; i++) if (known[i] === known[i]) u[i] = known[i];
  for (let k = 0; k < 28; k++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (known[i] !== known[i]) u[i] = (u[x ? i - 1 : i] + u[x < W - 1 ? i + 1 : i] + u[y ? i - W : i] + u[y < H - 1 ? i + W : i]) / 4;
  }
  return u;
};

/* one pond: a grid of distance to the shore (units, minus on land), depth (metres) and temperature.
   box: its corners on the flat map; seed: a point in it; lines: depth lines [{ m, pts }], or none */
const makePond = async ({ shapes, seed, box, lines, circle, grid }) => {
  const perM = 1 / AROUND / Math.cos(yLat(seed[1]) * RAD), wide = (box[2] - box[0]) / perM, high = (box[3] - box[1]) / perM, long = Math.max(wide, high);
  const pad = long * 0.045, cellM = (long + pad * 2) / grid, FW = Math.ceil((wide + pad * 2) / cellM), FH = Math.ceil((high + pad * 2) / cellM);
  const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, x0 = mx - FW * cellM * perM / 2, y0 = my - FH * cellM * perM / 2;
  /* twice as fine for the shoreline, so its curves come out smooth */
  const W2 = FW * 2, H2 = FH * 2, step2 = cellM * perM / 2;
  let wet = wetCells(shapes, x0, y0, step2, W2, H2);
  if (circle) for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) if (Math.hypot(x0 + (i + 0.5) * step2 - circle[0], y0 + (j + 0.5) * step2 - circle[1]) > circle[2] * perM) wet[j * W2 + i] = 0;
  const first = nearestWet(wet, W2, H2, (seed[0] - x0) / step2, (seed[1] - y0) / step2, W2 + H2);
  if (first < 0) return null;
  [wet] = joined(wet, W2, H2, first);
  await pause(); const inD = distances(wet, W2, H2);
  await pause(); const outD = distances(wet.map(v => 1 - v), W2, H2), sd = new Float32Array(FW * FH);
  await pause();
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (j * 2 + b) * W2 + i * 2 + a; s += wet[k] ? inD[k] - 0.5 : 0.5 - outD[k]; } sd[j * FW + i] = s / 8 * cellM; }
  let broad = 0; for (const s of sd) broad = Math.max(broad, s);       // from the middle of its widest part to the shore, in metres
  const k = Math.max(0.15, Math.min(long / LONG, broad / 11));
  const P = { k, perU: k * perM, mx, my, FW, FH, W: FW * cellM / k, H: FH * cellM / k, cell: cellM / k, sd: sd.map(v => v / k), dep: null, tmp: new Float32Array(FW * FH), real: false };
  const read = (a) => (x, z) => {
    const u = clamp((x / P.W + 0.5) * FW - 0.5, 0, FW - 1.001), v = clamp((z / P.H + 0.5) * FH - 0.5, 0, FH - 1.001), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, n = j * FW + i;
    return (a[n] * (1 - fx) + a[n + 1] * fx) * (1 - fz) + (a[n + FW] * (1 - fx) + a[n + FW + 1] * fx) * fz;
  };
  P.clear = read(P.sd);
  const at = (i, j) => [((i + 0.5) / FW - 0.5) * P.W, ((j + 0.5) / FH - 0.5) * P.H], water = [];
  for (let i = 0; i < sd.length; i++) if (P.sd[i] > 2.5) water.push(i);
  if (!water.length) return null;
  const pick = (n) => { const i = water[Math.floor(((Math.sin(mx * 91731 + my * 37717 + n * 12.9898) * 43758.5453) % 1 + 1) % 1 * water.length)]; return at(i % FW, Math.floor(i / FW)); };

  /* the bottom: the state's own depth lines where there are any, otherwise a plausible pond */
  if (lines?.length) {
    const known = new Float32Array(FW * FH).fill(NaN); let on = 0, all = 0, most = 0;
    for (let i = 0; i < sd.length; i++) if (sd[i] <= 0) known[i] = 0;
    for (const { m, pts } of lines) for (let i = 1; i < pts.length; i++) {
      const a = [(pts[i - 1][0] - x0) / perM / cellM, (pts[i - 1][1] - y0) / perM / cellM], b = [(pts[i][0] - x0) / perM / cellM, (pts[i][1] - y0) / perM / cellM], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1;
      for (let s = 0; s <= n; s++) { const x = Math.floor(a[0] + (b[0] - a[0]) * s / n), y = Math.floor(a[1] + (b[1] - a[1]) * s / n); all++; if (x < 0 || y < 0 || x >= FW || y >= FH || sd[y * FW + x] <= 0) continue; on++; known[y * FW + x] = m; most = Math.max(most, m); }
    }
    if (on > 40 && most > 0) {
      await pause(); P.dep = surface(known, FW, FH); P.real = true; await pause();
      /* inside its last line a pond is a little deeper still */
      const off = distances(known.map(v => (v === v ? 0 : 1)), FW, FH);
      for (let i = 0; i < sd.length; i++) if (P.dep[i] > most * 0.998) P.dep[i] += 0.9 * Math.min(1, off[i] * cellM / 30);
    }
  }
  if (!P.dep) {
    P.dep = new Float32Array(FW * FH);
    const most = 1 + 0.55 * Math.sqrt(broad), hole = pick(1), shoal = pick(2), size = broad / k;       // bigger ponds are deeper, as a rule
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const n = j * FW + i; if (sd[n] <= 0) continue; const [x, z] = at(i, j), t = sd[n] / broad; P.dep[n] = Math.max(0.05, most * ((1 - Math.exp(-2.6 * t)) * 1.05 + smooth(0, 0.25, t) * (0.3 * hump(x, z, hole, size * 0.5) - 0.25 * hump(x, z, shoal, size * 0.3) + 0.06 * rough(x, z)))); }
  }
  await pause();
  for (let r = 0; r < 2; r++) { const d = P.dep.slice(); for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) { const n = j * FW + i; P.dep[n] = (d[n] * 4 + d[n - 1] + d[n + 1] + d[n - FW] + d[n + FW]) / 8; } }
  P.deepest = { d: 0 };
  for (const i of water) if (P.dep[i] > P.deepest.d) { const [x, z] = at(i % FW, Math.floor(i / FW)); P.deepest = { x, z, d: P.dep[i] }; }
  P.max = P.deepest.d;
  P.depth = read(P.dep);

  /* temperature: warmer in the shallows, with a cold spring and a warm corner */
  await pause();
  const spring = pick(3), warm = pick(4);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const n = j * FW + i, [x, z] = at(i, j); P.tmp[n] = clamp(16.4 + 3.1 * Math.exp(-0.75 * P.dep[n] / P.max * DEEP) - 3.4 * hump(x, z, spring, 10) + 0.8 * hump(x, z, warm, 12) + 0.25 * rough(z, x), ...TEMP); }
  P.temp = read(P.tmp);

  /* its outermost points, to frame it by; and which way it runs, for the map's turn and the boat's lanes */
  const out = Array.from({ length: 48 }, () => [-1e9, 0, 0]); let sx = 0, sz = 0, xx = 0, zz = 0, xz = 0, n = 0;
  const ways = out.map((_, i) => [Math.cos(i / 48 * 2 * Math.PI), Math.sin(i / 48 * 2 * Math.PI)]);
  for (let i = 0; i < sd.length; i++) if (P.sd[i] > 0) {
    const [x, z] = at(i % FW, Math.floor(i / FW)); sx += x; sz += z; xx += x * x; zz += z * z; xz += x * z; n++;
    if (P.sd[i] < P.cell * 1.5) ways.forEach(([a, b], w) => { const s = x * a + z * b; if (s > out[w][0]) out[w] = [s, x, z]; });
  }
  P.rim = out.filter(o => o[0] > -1e8).map(o => [o[1], o[2]]);
  sx /= n; sz /= n; xx = xx / n - sx * sx; zz = zz / n - sz * sz; xz = xz / n - sx * sz;
  const half = Math.hypot((xx - zz) / 2, xz), mean = (xx + zz) / 2;
  P.run = 0.5 * Math.atan2(2 * xz, xx - zz);              // its long way, as an angle from east towards south
  P.slim = Math.sqrt((mean + half) / Math.max(1e-6, mean - half));
  P.toMap = (x, z) => [xLon(mx + x * P.perU), yLat(my + z * P.perU)];
  P.fromMap = (lng, lat) => [(lonX(lng) - mx) / P.perU, (latY(lat) - my) / P.perU];
  return P;
};

/* OpenStreetMap's water round a place, from the map tiles that cover it */
const ZOOM = 14, tiles = new Map(); let tileUrl = null;
const waterTile = (x, y) => {
  const key = `${x}/${y}`;
  if (!tiles.has(key)) tiles.set(key, (async () => {
    tileUrl = tileUrl || get(SHORES).then(r => r.json()).then(j => j.tiles[0]);
    const [{ default: Pbf }, { VectorTile }, url] = await Promise.all([...TILE_READER.map(u => import(u)), tileUrl]);
    const r = await get(url.replace('{z}', ZOOM).replace('{x}', x).replace('{y}', y)), n = 2 ** ZOOM, { layers } = new VectorTile(new Pbf(new Uint8Array(await r.arrayBuffer())));
    const each = (layer, f) => { for (let i = 0; i < (layer?.length || 0); i++) f(layer.feature(i)); }, spots = (f) => f.loadGeometry().map(ring => ring.map(p => [(x + p.x / f.extent) / n, (y + p.y / f.extent) / n]));
    const shapes = [], names = [];
    each(layers.water, f => shapes.push(spots(f)));
    each(layers.water_name, f => { const name = f.properties['name:en'] || f.properties.name; if (name) names.push({ name, at: spots(f).flat() }); });
    return { shapes, names };
  })().catch((e) => { tiles.delete(key); tileUrl = null; throw e; }));
  return tiles.get(key);
};
/* the pond, lake or stretch of river nearest a point, no more than `near` metres from it */
const findWater = async (lng, lat, near) => {
  const x = lonX(lng), y = latY(lat), perM = 1 / AROUND / Math.cos(lat * RAD), n = 2 ** ZOOM, N = 500;
  for (const R of [260, 700, 1700]) {
    if (near > R * 0.9 && R < 1700) continue;
    const jobs = []; for (let i = Math.floor((x - R * perM) * n); i <= (x + R * perM) * n; i++) for (let j = Math.floor((y - R * perM) * n); j <= (y + R * perM) * n; j++) jobs.push(waterTile(i, j));
    const got = await Promise.all(jobs), shapes = got.flatMap(t => t.shapes), step = 2 * R * perM / N, x0 = x - R * perM, y0 = y - R * perM;
    const wet = wetCells(shapes, x0, y0, step, N, N), first = nearestWet(wet, N, N, N / 2, N / 2, Math.max(3, near / R * N / 2));
    if (first < 0) { if (R < 1700 && near > R * 0.9) continue; return null; }
    const [on, b] = joined(wet, N, N, first), seed = [x0 + (first % N + 0.5) * step, y0 + (Math.floor(first / N) + 0.5) * step];
    if (b.edge && R < 1700) continue;
    const name = got.flatMap(t => t.names).map(w => ({ name: w.name, hits: w.at.filter(([a, c]) => on[Math.floor((c - y0) / step) * N + Math.floor((a - x0) / step)] && a > x0 && a < x0 + N * step).length })).sort((a, c) => c.hits - a.hits)[0];
    const spec = { shapes, seed, name: name?.hits ? name.name : '' };
    const big = b.edge || Math.max(b.x1 - b.x0, b.y1 - b.y0) * step / perM > 2600;                     // too big to do in one go: the part round the launch
    if (big) return { ...spec, circle: [seed[0], seed[1], REACH], box: [seed[0] - REACH * perM, seed[1] - REACH * perM, seed[0] + REACH * perM, seed[1] + REACH * perM] };
    return { ...spec, box: [x0 + b.x0 * step, y0 + b.y0 * step, x0 + (b.x1 + 1) * step, y0 + (b.y1 + 1) * step] };
  }
  return null;
};
/* Massachusetts has measured 264 of its ponds: ask for this one's depth lines */
const FOOT = 0.3048;
const stateLines = async ([x0, y0, x1, y1]) => {
  const w = xLon(x0), e = xLon(x1), n = yLat(y0), s = yLat(y1);
  if (e < -73.6 || w > -69.8 || n < 41.2 || s > 42.95) return null;
  const ask = new URLSearchParams({ where: 'SHORE=0 AND Shape__Length>25', geometry: [w, s, e, n].map(v => v.toFixed(5)).join(), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, outFields: 'DEPTH', maxAllowableOffset: ((e - w) / 500).toFixed(7), geometryPrecision: 6, f: 'geojson' });
  const { features = [] } = await (await get(`${DEPTHS}?${ask}`, 7000)).json();
  return features.flatMap(({ geometry: g, properties: p }) => (g.type === 'LineString' ? [g.coordinates] : g.coordinates).map(c => ({ m: p.DEPTH * FOOT, pts: c.map(([a, b]) => [lonX(a), latY(b)]) })));
};
/* the ready-made ponds: whole numbers of 1/100,000 degree, each the change from the last */
const unpack = (a) => { const pts = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; pts.push([lonX(x / 1e5), latY(y / 1e5)]); } return pts; };
let ready = null;
const ownPond = async (key) => {
  ready = ready || get('media/ponds.json?v=20ad3186').then(r => r.json());
  const { shore, feet } = (await ready)[key], rings = shore.map(unpack), xs = rings[0].map(p => p[0]), ys = rings[0].map(p => p[1]);
  return { shapes: [rings], seed: [lonX(PLACES[key].start[0]), latY(PLACES[key].start[1])], box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    lines: feet && Object.entries(feet).flatMap(([f, ls]) => ls.map(l => ({ m: f * FOOT, pts: unpack(l) }))) };
};
const mapLibrary = () => new Promise((ok, no) => {
  document.head.append(Object.assign(document.createElement('script'), { src: MAPLIBRE, integrity: SRI, crossOrigin: 'anonymous', onload: () => ok(window.maplibregl), onerror: no }));
});

async function start() {
  const small = Math.min(innerWidth, innerHeight) < 700, GRID = small ? 280 : 384;
  const [THREE, { RoomEnvironment }, maplibregl, gltf, first] = await Promise.all([
    import('three'), import('three/addons/environments/RoomEnvironment.js'), mapLibrary(),
    import('three/addons/loaders/GLTFLoader.js').then(m => new m.GLTFLoader().loadAsync('media/boat-lite.glb?v=64e04645')), ownPond('walden')]);
  const canvas = $('sv-view'), pinBox = $('sv-pins');

  /* ---------- the map ---------- */
  const map = new maplibregl.Map({
    container: 'sv-map', attributionControl: false, cooperativeGestures: true, doubleClickZoom: false, maxPitch: 62, minZoom: 2, maxZoom: 19, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio || 1, small ? 1.75 : 2),
    center: PLACES.walden.start, zoom: 13, locale: { 'Map.Title': 'Satellite map. Arrow keys move it, plus and minus zoom, and Enter adds a stop in the middle' },
    style: { version: 8, sources: { sat: { type: 'raster', tiles: [PICTURES], tileSize: 256, maxzoom: 18 } }, layers: [
      { id: 'night', type: 'background', paint: { 'background-color': '#0D2E44' } },
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.28, 'raster-brightness-max': 0.86, 'raster-contrast': 0.06, 'raster-fade-duration': 200 } }] },
  });
  map.setVerticalFieldOfView(FOV);
  map.on('error', () => {});                               // a missing picture tile isn't worth a message: the one under it shows

  await pause();

  /* ---------- the drawing over it ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.debug.checkShaderErrors = false;                // reading them back stops the page while they're built
  await pause();
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  await pause();
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 900);

  let P = null;                                            // the pond the boat is on
  const WAKES = small ? 9 : 14, blank = new THREE.Texture();
  const uniforms = {
    uField: { value: blank }, uSeen: { value: blank }, uTexel: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uLayer: { value: 0 }, uDone: { value: 0 },
    uMax: { value: 5 }, uStep: { value: 1 }, uSlope: { value: 2 }, uSun: { value: new THREE.Vector3() }, uBoat: { value: new THREE.Vector4() }, uWake: { value: Array.from({ length: WAKES }, () => new THREE.Vector4(0, 0, -99, 0)) },
  };
  const VERT = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const col = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };

  /* the bottom: dots until it's been read, then coloured by depth or temperature with depth lines. It lies below the map, so it only
     shows where the line of sight passes through the water: that's what makes the pond look cut into the picture */
  const ground = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms, transparent: true, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv; varying vec3 vP;
    uniform sampler2D uField, uSeen; uniform vec2 uTexel, uSize; uniform float uTime, uLayer, uDone, uMax, uStep, uSlope; uniform vec3 uSun; uniform vec4 uBoat;
    vec3 ramp(float x, vec3 a, vec3 b, vec3 c, vec3 d) { x = clamp(x, 0., 1.) * 3.; return x < 1. ? mix(a, b, x) : x < 2. ? mix(b, c, x - 1.) : mix(c, d, x - 2.); }
    float iso(float v, float w) { float f = abs(fract(v - .5) - .5) / max(fwidth(v), 1e-4); return 1. - smoothstep(w, w + 1., f); }
    void main() {
      vec2 top = vP.xz + (cameraPosition.xz - vP.xz) * -vP.y / max(cameraPosition.y - vP.y, 1e-3);
      float shore = texture2D(uField, vec2(.5 + top.x / uSize.x, .5 - top.y / uSize.y)).b;
      if (shore < -.05) discard;
      vec4 F = texture2D(uField, vUv);
      vec2 s = vec2(texture2D(uField, vUv + vec2(uTexel.x, 0.)).r - texture2D(uField, vUv - vec2(uTexel.x, 0.)).r, texture2D(uField, vUv + vec2(0., uTexel.y)).r - texture2D(uField, vUv - vec2(0., uTexel.y)).r) * uSlope;
      float light = .74 + .52 * max(dot(normalize(vec3(-s.x, 1., s.y)), uSun), 0.);
      float d = -F.r / ${DEEP.toFixed(1)}, m = d * uMax / uStep, q = texture2D(uSeen, vUv).r * F.a, know = max(smoothstep(.16, .62, q), uDone * F.a);
      vec3 deep = ramp(d, ${col('#FFEBC0')}, ${col('#63DCC2')}, ${col('#1F96EA')}, ${col('#4A35D6')});
      vec3 warm = ramp(F.g, ${col('#2F62D8')}, ${col('#4FC6C9')}, ${col('#FFD873')}, ${col('#F0513F')});
      float lines = mix(max(iso(m * 2., .15) * .3, iso(m, .55) * .55), iso(F.g * 7., .4) * .5, uLayer);
      vec3 chart = mix(mix(deep, warm, uLayer) * light, vec3(1.), lines);
      chart += ${col('#8FE0FF')} * smoothstep(.02, .2, q) * (1. - smoothstep(.2, .62, q)) * .3 * (1. - uDone * F.a);
      vec2 cell = fract(vP.xz / 3.2) - .5;
      float dot1 = (1. - smoothstep(.045, .085, length(cell))) * .5;
      float r = length(vP.xz - uBoat.xy), ping = fract(uTime * .8), ring = (1. - smoothstep(0., .5, abs(r - ping * ${SWATH.toFixed(1)}))) * (1. - ping) * uBoat.z * .8;
      vec4 c = mix(vec4(${col('#A9DDF2')}, dot1), vec4(chart, 1.), know);
      c = mix(c, vec4(${col('#BFEFFF')}, 1.), ring);
      gl_FragColor = vec4(c.rgb, c.a * smoothstep(-.05, .1, shore));
      #include <colorspace_fragment>
    }` }));
  ground.renderOrder = 0;

  /* the water: nearly clear where the bottom is known; ripples, and rings that spread from the boat */
  const water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv; varying vec3 vP;
    uniform sampler2D uField, uSeen; uniform vec2 uSize; uniform float uTime, uDone; uniform vec3 uSun; uniform vec4 uWake[${WAKES}];
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
    float swell(vec2 p) { return noise(p * .5 + vec2(uTime * .32, uTime * .18)) + .55 * noise(p * 1.25 - vec2(uTime * .42, -uTime * .3)) + .3 * noise(p * 2.9 + vec2(-uTime * .5, uTime * .7)); }
    void main() {
      float t = texture2D(uField, vUv).b;
      if (t < -1.2) discard;
      vec2 p = vP.xz; float h0 = swell(p), foam = 0.;
      vec2 g = vec2(swell(p + vec2(.3, 0.)) - h0, swell(p + vec2(0., .3)) - h0) * .34;
      for (int i = 0; i < ${WAKES}; i++) {
        float age = uTime - uWake[i].z; if (age < 0. || age > 4.5) continue;
        vec2 q = p - uWake[i].xy; float r = length(q) + 1e-3, x = r - age * 3.4;
        g += q / r * cos(x * 1.9) * exp(-x * x * .16) * exp(-age * .8) * uWake[i].w * .16;
        foam += exp(-r * r / (1.6 + age * 3.2)) * exp(-age * 1.05) * uWake[i].w;
      }
      vec3 v = normalize(cameraPosition - vP), n = normalize(vec3(-g.x, 1., -g.y)), h = normalize(v + uSun);
      float edge = pow(1. - max(dot(n, v), 0.), 3.), glint = pow(max(dot(n, h), 0.), 420.) * .9;
      vec2 below = v.xz / max(v.y, .2) * max(-texture2D(uField, vUv).r, 0.) * ${RELIEF.toFixed(1)};
      vec2 at = vUv + vec2(-below.x, below.y) / uSize;
      float know = max(smoothstep(.16, .62, texture2D(uSeen, at).r), uDone) * texture2D(uField, at).a;
      float shine = clamp((g.x * .5 - g.y) * 1.5, -.5, .5);
      vec3 c = mix(${col('#0B2D45')}, ${col('#BFE3F0')}, clamp(edge * .7 + max(shine, 0.) * .5, 0., 1.));
      float a = mix(.34, .03, know) + edge * .2 + abs(shine) * .2 + glint;
      foam = min(foam * (.55 + .7 * noise(p * 1.7 + uTime * .4)), 1.) * .42;
      c = mix(c, ${col('#EAF6FB')}, foam); a = max(a, foam);
      float line = 1. - smoothstep(.8, 2., abs(t) / max(fwidth(t), 1e-5));
      c = mix(c, ${col('#EAF6FB')}, line); a = max(a * smoothstep(-.05, .05, t), line * .92);
      gl_FragColor = vec4(c + glint, clamp(a, 0., 1.));
      #include <colorspace_fragment>
    }` }));
  water.renderOrder = 2;
  ground.frustumCulled = water.frustumCulled = false;
  scene.add(ground, water);

  /* where the boat has been: white is mapped */
  const seen = document.createElement('canvas'), pen = seen.getContext('2d'); let seenTex = null, PX = 4;
  const wipe = () => { pen.globalCompositeOperation = 'source-over'; pen.fillStyle = '#000'; pen.fillRect(0, 0, seen.width, seen.height); pen.globalCompositeOperation = 'lighten'; seenTex.needsUpdate = true; };
  const mapHere = (x, z) => {
    const cx = (x + P.W / 2) * PX, cy = (z + P.H / 2) * PX, r = SWATH * PX, g = pen.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#000');
    pen.fillStyle = g; pen.fillRect(cx - r, cy - r, r * 2, r * 2); seenTex.needsUpdate = true;
  };

  /* the route still to drive: a dashed ribbon on the water */
  const MAX_WP = 90, ribbon = new THREE.BufferGeometry(), rp = new Float32Array(MAX_WP * 6 * 3), rl = new Float32Array(MAX_WP * 6);
  ribbon.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); ribbon.setAttribute('along', new THREE.BufferAttribute(rl, 1).setUsage(THREE.DynamicDrawUsage));
  const routeMesh = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float a; void main() { if (fract(a / 2.6) > .58) discard; gl_FragColor = vec4(${col('#FF5A6E')}, 1.);\n#include <colorspace_fragment>\n}` }));
  routeMesh.frustumCulled = false; routeMesh.renderOrder = 3;
  scene.add(routeMesh);

  /* the sonar beam under the boat */
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 1, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying float y; void main() { y = position.y + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float y; uniform float uOn; void main() { gl_FragColor = vec4(${col('#8FE0FF')}, uOn * mix(.05, .3, y * y));\n#include <colorspace_fragment>\n}` }));
  beam.renderOrder = 1;
  scene.add(beam);

  /* the boat */
  const boat = new THREE.Group(), body = new THREE.Group(), props = [];
  scene.add(boat); boat.add(body);
  const std = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const MATS = { hull: new THREE.MeshPhysicalMaterial({ color: '#C8102E', roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.12 }), deck: std('#F6F8F9', 0.5), bridge: std('#FFC6C6', 0.5), name: std('#F2F2F2', 0.4), white: std('#F4F5F6', 0.4), printed: std('#39404A', 0.6) };
  for (const part of [...gltf.scene.children[0]?.children?.length && gltf.scene.children.length === 1 ? gltf.scene.children[0].children : gltf.scene.children]) {
    const { id, kind, side } = part.userData;
    if (!MATS[kind]) continue;
    part.traverse(o => { if (o.isMesh) o.material = MATS[kind]; });
    for (const dx of side ? [0, 0.5] : [0]) {
      const p = part.clone(true);
      if (id === 'prop') {                                 // spins on its own shaft, not the boat's middle
        const pivot = new THREE.Group(); pivot.position.set(-0.25 + dx, -0.2305, 0); p.position.set(0.25, 0.2305, 0); pivot.add(p); body.add(pivot); props.push(pivot);
      } else { p.position.x += dx; body.add(p); }
    }
  }
  body.scale.setScalar(BOAT_SIZE);
  body.position.y = -WATERLINE * BOAT_SIZE;

  /* ---------- finding a way ---------- */
  const sees = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8); for (let i = 1; i < n; i++) if (P.clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < 1.2) return false; return true; };
  const offShore = (x, z, want = 2.4) => {                 // the nearest spot with this much water round it
    for (let i = 0; i < 60; i++) {
      const c = P.clear(x, z); if (c >= want) return [x, z];
      const gx = P.clear(x + 0.7, z) - P.clear(x - 0.7, z), gz = P.clear(x, z + 0.7) - P.clear(x, z - 0.7), g = Math.hypot(gx, gz);
      if (g < 1e-3) break;
      x += gx / g * 0.6; z += gz / g * 0.6;
    }
    return P.clear(x, z) > 1.3 ? [x, z] : null;
  };
  /* straight there if it can be, otherwise round the land (A*). Points only passed on the way are marked with a 1 */
  const navAt = (p) => clamp(Math.floor((p[1] / P.H + 0.5) * P.nav.h), 0, P.nav.h - 1) * P.nav.w + clamp(Math.floor((p[0] / P.W + 0.5) * P.nav.w), 0, P.nav.w - 1);
  const way = (a, b) => {
    if (sees(a, b)) return [[b[0], b[1]]];
    const { nav } = P, spot = (i) => [((i % nav.w + 0.5) / nav.w - 0.5) * P.W, ((Math.floor(i / nav.w) + 0.5) / nav.h - 0.5) * P.H];
    const from = navAt(a), to = navAt(b), cost = new Float32Array(nav.open.length).fill(1e9), back = new Int32Array(nav.open.length).fill(-1), heap = [[0, from]], end = [to % nav.w, Math.floor(to / nav.w)]; cost[from] = 0;
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) {
      const [, i] = pop(); if (i === to) break;
      const x = i % nav.w, y = Math.floor(i / nav.w);
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * nav.w + nx;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= nav.w || ny >= nav.h || (nav.open[j] < 1.2 && j !== to)) continue;
        const c = cost[i] + Math.hypot(dx, dy) * (1 + 2 / Math.max(0.5, nav.open[j]));
        if (c < cost[j] - 1e-4) { cost[j] = c; back[j] = i; push([c + Math.hypot(nx - end[0], ny - end[1]), j]); }
      }
    }
    if (back[to] < 0) return null;
    const pts = [[b[0], b[1]]]; for (let i = back[to]; i !== from && i >= 0; i = back[i]) pts.unshift([...spot(i), 1]);
    const out = []; let at = a;
    for (let i = 0; i < pts.length;) { let j = pts.length - 1; while (j > i && !sees(at, pts[j])) j--; out.push(pts[j]); at = pts[j]; i = j + 1; }
    return out;
  };

  /* ---------- the survey ---------- */
  let cells = []; const CELL = 2;
  const S = { x: 0, z: 0, heading: 0, speed: 0, stops: [], route: [], mapped: 0, metres: 0, deep: null, touched: false, whole: false, told: false };
  const readAt = (x, z) => {
    mapHere(x, z);
    for (const c of cells) if (!c.on && (c.x - x) ** 2 + (c.z - z) ** 2 < (SWATH * 0.8) ** 2) { c.on = true; S.mapped++; }
    const d = P.depth(x, z);
    if (!S.deep || d > S.deep.d) S.deep = { x, z, d };
  };
  const pins = [], flag = $('sv-deep');
  const plan = () => {                                     // from the boat, through every stop, round any land
    S.route = []; let at = [S.x, S.z];
    S.stops = S.stops.filter(s => { const leg = way(at, s); if (leg) { S.route.push(...leg); at = s; } return leg; });
    S.leg = null; drawPins();
  };
  const drawPins = () => {
    while (pins.length < S.stops.length) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sv-pin'; pinBox.appendChild(b); pins.push(b); b.addEventListener('click', () => { S.stops.splice(pins.indexOf(b), 1); plan(); tell(); }); }
    pins.forEach((b, i) => { b.hidden = i >= S.stops.length || S.whole; b.textContent = i + 1; b.setAttribute('aria-label', `Remove stop ${i + 1}`); });
  };
  const lanes = () => {                                    // back and forth along the pond's long way, one strip apart, round its islands
    const ux = Math.cos(P.run), uz = Math.sin(P.run), gap = SWATH * 1.56, R = Math.hypot(P.W, P.H) / 2, rows = [];
    let lo = 1e9, hi = -1e9; for (const c of cells) { const v = c.z * ux - c.x * uz; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const n = Math.max(1, Math.round((hi - lo - 6) / gap)), step = Math.max(1, hi - lo - 6) / n;
    for (let r = 0; r <= n; r++) {
      const v = lo + 3 + step * r; let a = null;
      for (let u = -R; u <= R; u += 0.8) { const x = u * ux - v * uz, z = u * uz + v * ux, on = P.clear(x, z) > 2.6; if (on && a === null) a = u; if (a !== null && (!on || u + 0.8 > R)) { if (u - a > 4) rows.push({ r, a: [a * ux - v * uz, a * uz + v * ux], b: [(u - 0.8) * ux - v * uz, (u - 0.8) * uz + v * ux] }); a = null; } }
    }
    const out = []; let at = [S.x, S.z], row = (S.z * ux - S.x * uz) < (lo + hi) / 2 ? 0 : n;
    while (rows.length) {                                  // the next lane is the nearest end of one not done yet
      let best = 0, low = 1e9, flip = false;
      rows.forEach((l, i) => [l.a, l.b].forEach((e, f) => { const c = Math.hypot(e[0] - at[0], e[1] - at[1]) + Math.abs(l.r - row) * gap * (out.length ? 0.6 : 4); if (c < low) { low = c; best = i; flip = !!f; } }));
      const [l] = rows.splice(best, 1), [p, q] = flip ? [l.b, l.a] : [l.a, l.b], leg = way(at, p);
      if (!leg) continue;
      out.push(...leg, q); at = q; row = l.r;
    }
    return out;
  };
  const nextGap = () => {                                  // the nearest spot the lanes missed, from just off the shore
    for (let tries = 0; tries < 12; tries++) {
      let best = null, near = 1e9;
      for (const c of cells) if (!c.on && !c.skip) { const d = (c.x - S.x) ** 2 + (c.z - S.z) ** 2; if (d < near) { near = d; best = c; } }
      if (!best) return null;
      const p = offShore(best.x, best.z), leg = p && way([S.x, S.z], p);
      if (leg) { S.gap = best; return leg; }
      best.skip = true;
    }
    return null;
  };
  const say = (t) => { $('sv-status').textContent = t; };
  const far = (m) => (m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
  const long = (s) => (s < 90 ? `${Math.round(s)} seconds` : s < 3570 ? `${Math.round(s / 60)} minutes` : `${Math.floor(s / 3600 + 0.01)} h ${String(Math.round(s / 60) % 60).padStart(2, '0')} min`);
  const togo = () => { let m = 0, a = [S.x, S.z]; for (const p of S.route) { m += Math.hypot(p[0] - a[0], p[1] - a[1]); a = p; } return m * P.k; };
  const tell = () => { const n = S.stops.length; if (!n) return say('Tap the water to lay a path.'); const m = togo(); say(`${n} stop${n > 1 ? 's' : ''}, ${far(m)}: ${long(m / SPEED)} at 2.5 knots. ${n > 1 ? 'Tap a number to remove it.' : 'Tap again to add the next one.'}`); };
  const begin = () => { if (!S.touched) { S.touched = true; S.stops = []; S.route = []; } };
  const reset = (touched = true) => {
    wipe(); cells.forEach(c => { c.on = c.skip = false; });
    const [x, z] = P.start;
    Object.assign(S, { x, z, heading: P.heading, speed: 0, stops: [], route: [], mapped: 0, metres: 0, deep: null, touched, whole: false, told: false, gaps: 0, gap: null, last: null, leg: null });
    boat.position.set(x, 0, z); boat.rotation.set(0, -P.heading, 0, 'YXZ');
    uniforms.uDone.value = 0; readAt(x, z); drawPins(); uniforms.uWake.value.forEach(w => { w.z = -99; }); needs = true;
  };

  /* ---------- put a pond on the map ---------- */
  const half = THREE.DataUtils.toHalfFloat, nice = (v) => [0.1, 0.25, 0.5, 1, 2, 5, 10, 20].find(s => v / s <= 8) || 50;
  const show = (pond, o) => {
    P = pond; Object.assign(P, o);
    const { FW, FH, W, H } = P, field = new Uint16Array(FW * FH * 4), long2 = Math.max(W, H), step = Math.max(1.5, long2 / 220);
    P.start = offShore(...(P.launch ? P.fromMap(...P.launch) : [(P.seed[0] - P.mx) / P.perU, (P.seed[1] - P.my) / P.perU]), 4) || [P.deepest.x, P.deepest.z];
    P.heading = Math.atan2(P.deepest.x - P.start[0], -(P.deepest.z - P.start[1]));
    /* a coarse grid to find ways on */
    const nav = P.nav = { w: Math.ceil(W / step), h: Math.ceil(H / step) }; nav.open = new Float32Array(nav.w * nav.h);
    for (let j = 0; j < nav.h; j++) for (let i = 0; i < nav.w; i++) nav.open[j * nav.w + i] = P.clear(((i + 0.5) / nav.w - 0.5) * W, ((j + 0.5) / nav.h - 0.5) * H);
    /* what the boat can get to, plus the strip its sonar reaches beside it (through water, not over land). The rest doesn't count, and stays blank at the end */
    const cell = (x, z) => clamp(Math.floor((z / H + 0.5) * FH), 0, FH - 1) * FW + clamp(Math.floor((x / W + 0.5) * FW), 0, FW - 1), [there] = joined(P.sd.map(v => (v > 1.2 ? 1 : 0)), FW, FH, cell(...P.start));
    for (let r = 0; r < SWATH * 0.8 / P.cell; r++) { const now = there.slice(), by = r % 3 ? [1, -1, FW, -FW] : [1, -1, FW, -FW, FW + 1, FW - 1, 1 - FW, -1 - FW]; for (let i = 0; i < now.length; i++) if (!now[i] && P.sd[i] > -P.cell && by.some(d => now[i + d])) there[i] = 1; }
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      const a = (FH - 1 - j) * FW + i, k = (j * FW + i) * 4;  // the texture's first row is the south edge
      field[k] = half(-P.dep[a] / P.max * DEEP); field[k + 1] = half((P.tmp[a] - TEMP[0]) / (TEMP[1] - TEMP[0])); field[k + 2] = half(clamp(P.sd[a], -40, 60)); field[k + 3] = half(there[a]);
    }
    uniforms.uField.value.dispose(); uniforms.uSeen.value.dispose();
    const tex = new THREE.DataTexture(field, FW, FH, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    PX = Math.min(4, 1100 / Math.max(W, H)); seen.width = Math.round(W * PX); seen.height = Math.round(H * PX);
    seenTex = new THREE.CanvasTexture(seen); seenTex.minFilter = THREE.LinearFilter; seenTex.generateMipmaps = false;
    uniforms.uField.value = tex; uniforms.uSeen.value = seenTex; uniforms.uTexel.value.set(1 / FW, 1 / FH); uniforms.uSize.value.set(W, H);
    uniforms.uMax.value = P.max; uniforms.uStep.value = nice(P.max); uniforms.uSlope.value = 1.05 / P.cell;
    const fine = small ? 170 : 250;
    ground.geometry.dispose(); water.geometry.dispose();
    ground.geometry = new THREE.PlaneGeometry(W, H, Math.ceil(W / long2 * fine), Math.ceil(H / long2 * fine)).rotateX(-Math.PI / 2);
    const gp = ground.geometry.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, -Math.max(0, P.depth(gp.getX(i), gp.getZ(i))) / P.max * DEEP * RELIEF);
    water.geometry = new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2);
    cells = []; for (let z = -H / 2; z < H / 2; z += CELL) for (let x = -W / 2; x < W / 2; x += CELL) if (P.clear(x, z) > 0.9 && there[cell(x, z)]) cells.push({ x, z, on: false });
    $('sv-max').textContent = `${P.max < 10 ? P.max.toFixed(1) : Math.round(P.max)} m`;
    const times = (v) => (v < 20 ? Math.round(v) : Math.round(v / 5) * 5);
    $('sv-note').textContent = `This is a simulation on a real map. ${P.real ? `${P.name}’s shoreline and depths are real` : 'The shoreline is real, but the depths here are made up'}${P.real ? '; the temperatures are made up.' : ', and so are the temperatures.'} The boat is our real V3 model, drawn ${times(BOAT_SIZE * P.k)} times its size and sped up ${times(PACE * P.k / SPEED)} times.`;
    reset(false);
  };

  /* ---------- camera ---------- */
  let tall = false, flat = false, moved = false, wide = 1, high = 1;
  const q = new THREE.Vector3(), aim = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1e5);
  const stand = (cam, x, z, d, pitch, turn) => {           // d units from a point on the water, tilted and turned like the map
    cam.position.set(x - Math.sin(turn) * Math.sin(pitch) * d, Math.cos(pitch) * d, z + Math.cos(turn) * Math.sin(pitch) * d); cam.rotation.set(pitch - Math.PI / 2, -turn, 0, 'YXZ');
    cam.near = d * 0.04; cam.far = d * 12; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const pxAway = () => high / 2 / Math.tan(FOV * RAD / 2);
  const sync = () => { const c = map.getCenter(); stand(camera, (lonX(c.lng) - P.mx) / P.perU, (latY(c.lat) - P.my) / P.perU, pxAway() / (512 * 2 ** map.getZoom() * P.perU), map.getPitch() * RAD, map.getBearing() * RAD); };
  const light = () => { const b = map.getBearing() * RAD, c = Math.cos(b), s = Math.sin(b); uniforms.uSun.value.set(-0.55 * c + 0.45 * s, 0.7, -0.55 * s - 0.45 * c).normalize(); sun.position.copy(uniforms.uSun.value); };      // always from the top left of the screen, as maps are lit
  const shot = () => {                                     // where the map has to be to fit the pond into the part of the stage the words don't cover
    const w = wide, h = high, cs = getComputedStyle(stage), pad = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
    const L = pad('--sv-l') / w, R = pad('--sv-r') / w, T = pad('--sv-t') / h, B = pad('--sv-b') / h, cx = L - R, cy = B - T, rw = 1 - L - R, rh = 1 - T - B;
    const east = 90 + P.run / RAD;                         // which way it runs, clockwise from north
    let turn = P.slim < 1.3 ? -16 : tall ? east : east - 90; while (turn > 90) turn -= 180; while (turn <= -90) turn += 180;
    if (flat && !(tall && P.slim > 1.5)) turn = 0;         // north up from straight above, unless a long pond needs the turn to fit a phone
    const pitch = flat ? 0 : tall ? 40 : 50, b = turn * RAD, tan = Math.tan(FOV * RAD / 2);
    aim.aspect = w / h; let x = 0, z = 0, d = 250;
    for (let i = 0; i < 10; i++) {
      stand(aim, x, z, d, pitch * RAD, b);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of P.rim) { q.set(p[0], 0, p[1]).project(aim); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const dx = ((x0 + x1) / 2 - cx) * tan * d * aim.aspect, dy = ((y0 + y1) / 2 - cy) * tan * d / Math.cos(pitch * RAD);
      x += Math.cos(b) * dx + Math.sin(b) * dy; z += Math.sin(b) * dx - Math.cos(b) * dy;
      d *= Math.max((x1 - x0) / 2 / rw, (y1 - y0) / 2 / rh);
    }
    return { center: P.toMap(x, z), zoom: Math.min(18.8, Math.log2(pxAway() / d / 512 / P.perU)), pitch, bearing: turn };
  };
  const frameIt = (how = 'easeTo', o = {}) => { moved = false; map[how]({ ...shot(), ...o }); };
  const size = () => {
    wide = stage.clientWidth; high = stage.clientHeight; tall = wide / high < 0.95;
    renderer.setSize(wide, high, false); camera.aspect = wide / high; map.resize();
    if (P && !moved) frameIt('jumpTo'); else if (P) sync();
    needs = true;
  };
  const toScreen = (el, x, z, y = 0) => { q.set(x, y, z).project(camera); const on = q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1; el.style.visibility = on ? '' : 'hidden'; if (on) el.style.transform = `translate(${((q.x + 1) / 2 * wide).toFixed(1)}px, ${((1 - q.y) / 2 * high).toFixed(1)}px) translate(-50%, -50%)`; };

  /* ---------- going to other water ---------- */
  let job = 0;
  const chips = [...document.querySelectorAll('[data-sv-place]')], chip = (key) => chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.svPlace === key)));
  const settle = (key, spec, pond, o) => {                 // swap the pond while the map flies there
    chip(key); show(pond, { ...o, seed: spec.seed });
    const far = Math.hypot(...P.fromMap(...map.getCenter().toArray())) * P.k > 3000;
    frameIt(far ? 'flyTo' : 'easeTo', { duration: far ? 4200 : 1500, ...(far && { curve: 1.5 }) });
    started = true; S.touched = true;
  };
  const visit = async (key) => {
    const id = ++job; hits.hidden = true;
    const spec = await ownPond(key).catch(() => { ready = null; }); if (id !== job) return;
    if (!spec) return say('Couldn’t load that pond just now. Try again in a moment.');
    const pond = await makePond({ ...spec, grid: GRID }); if (id !== job) return;
    settle(key, spec, pond, { name: PLACES[key].name, launch: PLACES[key].start }); say(PLACES[key].hello);
  };
  const launch = async (lng, lat, near, name) => {
    const id = ++job; hits.hidden = true; say('Finding the shoreline…');
    try {
      const spec = await findWater(lng, lat, near); if (id !== job) return false;
      if (!spec) { say(near > 100 ? 'No water found close to there. Move the map and tap some.' : 'That’s land. Tap a pond, a lake or a river.'); return false; }
      spec.lines = await stateLines(spec.box).catch(() => null); if (id !== job) return false;
      const pond = await makePond({ ...spec, grid: GRID }); if (id !== job) return false;
      if (!pond) { say('That water’s too small for the boat. Try somewhere wider.'); return false; }
      const title = name || spec.name || 'This water';
      settle(null, spec, pond, { name: title });
      say(`${name || spec.name ? `${title}. ` : ''}${spec.circle ? `It’s big, so this is the ${REACH} m round the boat. ` : ''}${P.real ? 'Massachusetts has measured this one, so its depths are real.' : 'The shoreline is real; the depths are made up.'} Tap to lay a path.`);
      return true;
    } catch { if (id === job) say('Couldn’t load that shoreline just now. The ponds listed here always work.'); return false; }
  };
  const hits = $('sv-hits'), find = $('sv-find');
  find.addEventListener('submit', async (e) => {
    e.preventDefault(); const text = $('sv-q').value.trim(); if (!text) return;
    const spot = text.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/), id = ++job;
    if (spot) return launch(+spot[2], +spot[1], 700);
    say('Searching…');
    try {
      const all = await (await get(`${SEARCH}?${new URLSearchParams({ q: text, format: 'jsonv2', limit: 15, 'accept-language': 'en' })}`)).json(); if (id !== job) return;
      const wet = (h) => ['water', 'waterway'].includes(h.category) || (h.category === 'natural' && ['water', 'bay', 'strait', 'spring'].includes(h.type)) || (h.category === 'landuse' && ['reservoir', 'basin'].includes(h.type));
      const words = (h) => h.display_name.split(', ').slice(0, 4).join(', '), water = all.filter(wet), shown = new Set(water.map(words));
      const list = [...water, ...all.filter(h => !wet(h) && !shown.has(words(h)))].slice(0, 5);      // a park named after its pond reads the same as the pond, so it's left out
      if (!list.length) return say(`Nothing found for “${text}”. Try the town as well.`);
      hits.replaceChildren(...list.map(h => {
        const li = document.createElement('li'), b = document.createElement('button'), [name, ...rest] = h.display_name.split(', '); b.type = 'button';
        b.append(Object.assign(document.createElement('strong'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: rest.slice(0, 3).join(', ') }));
        b.addEventListener('click', async () => {
          hits.hidden = true;
          if (wet(h) && await launch(+h.lon, +h.lat, 700, name)) return;
          if (!wet(h)) { job++; moved = true; map.flyTo({ center: [+h.lon, +h.lat], zoom: 14, pitch: 0, bearing: 0, duration: 4000 }); say(`${name}. Tap any water to put the boat in.`); }
        });
        li.append(b); return li;
      }));
      hits.hidden = false; say('Pick one.'); hits.querySelector('button').focus({ preventScroll: true });
    } catch { if (id === job) say('The search isn’t answering just now. You can move the map and tap any water.'); }
  });
  find.parentElement.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !hits.hidden) { hits.hidden = true; $('sv-q').focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!hits.hidden && !e.target.closest('.sv-places')) hits.hidden = true; });
  $('sv-near').addEventListener('click', () => {
    if (!navigator.geolocation) return say('This browser can’t share your location. Search for a place instead.');
    say('Asking your browser where you are…');
    navigator.geolocation.getCurrentPosition(async ({ coords: c }) => { if (!await launch(c.longitude, c.latitude, 1600)) { moved = true; map.flyTo({ center: [c.longitude, c.latitude], zoom: 13, pitch: 0, bearing: 0 }); } }, () => say('No location shared. Search for a place instead.'), { timeout: 10000, maximumAge: 600000 });
  });
  chips.forEach(b => b.addEventListener('click', () => visit(b.dataset.svPlace)));

  /* ---------- input ---------- */
  const addStop = (lng, lat) => {
    const [x, z] = P.fromMap(lng, lat), inside = Math.abs(x) < P.W / 2 && Math.abs(z) < P.H / 2 ? P.clear(x, z) : -99;
    if (inside < -3.5) return launch(lng, lat, 14);        // somewhere else: if it's water, the boat goes in there
    const p = offShore(x, z); if (!p) return say('Too tight for the boat there. Tap nearer the middle.');
    begin();
    if (S.whole) { S.route = []; S.whole = false; S.gap = null; }
    if (S.stops.length >= 12) return say('That’s 12 stops. Let the boat reach a few, then add more.');
    const leg = way(S.stops[S.stops.length - 1] || [S.x, S.z], p); if (!leg) return say('The boat can’t get there from here.');
    S.stops.push(p); S.route.push(...leg); drawPins(); tell();
  };
  map.on('click', (e) => addStop(e.lngLat.lng, e.lngLat.lat));
  map.on('mousemove', (e) => { const [x, z] = P.fromMap(e.lngLat.lng, e.lngLat.lat); map.getCanvas().style.cursor = Math.abs(x) < P.W / 2 && Math.abs(z) < P.H / 2 && P.clear(x, z) > 0 ? 'crosshair' : ''; });
  for (const n of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) map.on(n, (e) => { if (e.originalEvent) moved = true; });
  map.getCanvas().addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = map.getCenter(); addStop(c.lng, c.lat); } });
  const press = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(on(b))));
  document.querySelectorAll('[data-sv-layer]').forEach(b => b.addEventListener('click', () => { layerGoal = b.dataset.svLayer === 'temp' ? 1 : 0; press('[data-sv-layer]', x => x === b); stage.closest('.survey').dataset.layer = b.dataset.svLayer; needs = true; }));
  document.querySelectorAll('[data-sv-view]').forEach(b => b.addEventListener('click', () => { flat = b.dataset.svView === 'map'; press('[data-sv-view]', x => x === b); frameIt('easeTo', { duration: 900 }); }));
  $('sv-in').addEventListener('click', () => { moved = true; map.zoomIn(); });
  $('sv-out').addEventListener('click', () => { moved = true; map.zoomOut(); });
  $('sv-back').addEventListener('click', () => frameIt('easeTo', { duration: 1200 }));
  $('sv-all').addEventListener('click', () => {
    if (S.told) reset(); begin(); S.stops = []; S.whole = true; S.gaps = 0; S.route = lanes(); if (!S.route.length) S.route = nextGap() || []; S.leg = null; drawPins(); S.told = false; if (moved) frameIt('easeTo', { duration: 1200 });
    const m = togo(); say(`Back and forth until it’s all mapped: ${far(m)}, ${long(m / SPEED)} at 2.5 knots.`);
  });
  $('sv-reset').addEventListener('click', () => { reset(); frameIt('easeTo', { duration: 900 }); say('Tap the water to lay a path.'); });

  /* ---------- loop ---------- */
  let needs = true, layerGoal = 0, visible = false, last = performance.now(), clock = 0, wakeAt = 0, wakeN = 0, readAtM = 0, hudAt = 0, started = false, drawn = false;
  const turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const finish = () => { S.told = true; S.mapped = cells.length; S.deep = P.deepest; S.stops = []; S.route = []; S.whole = false; drawPins(); say(`${P.name === 'This water' ? 'All' : P.name} mapped: ${far(S.metres)} driven in ${long(S.metres / SPEED)} at 2.5 knots, one reading a second.`); };
  const drive = (dt) => {
    const wp = S.route[0];
    if (!wp) { S.speed += (0 - S.speed) * (1 - Math.exp(-dt * 2.4)); if (S.speed < 0.05) { S.speed = 0; return; } }
    else {
      /* steer for a point a little way ahead on the line between the two stops, so it holds its lane after a turn */
      if (S.leg !== wp) { S.from = S.last || [S.x, S.z]; S.leg = wp; S.last = null; }
      const lx = wp[0] - S.from[0], lz = wp[1] - S.from[1], len = Math.hypot(lx, lz) || 1;
      const t = Math.min(1, Math.max(0, ((S.x - S.from[0]) * lx + (S.z - S.from[1]) * lz) / (len * len)) + 6.5 / len);
      const dist = Math.hypot(wp[0] - S.x, wp[1] - S.z), err = turnTo(Math.atan2(S.from[0] + lx * t - S.x, -(S.from[1] + lz * t - S.z)) - S.heading);
      const rate = S.whole ? 3 : 2.3;
      S.heading = turnTo(S.heading + Math.max(-rate * dt, Math.min(rate * dt, err * 3.4 * dt)));
      const want = (S.whole ? PACE_WHOLE : PACE) * Math.max(0.12, Math.cos(Math.min(Math.abs(err), Math.PI / 2))) * (S.route.length > 1 ? 1 : Math.min(1, dist / 7 + 0.15));
      S.speed += (want - S.speed) * (1 - Math.exp(-dt * 2.6));
      if (dist < 2.4) {
        S.last = S.route.shift(); if (!wp[2] && !S.whole && !S.gap) { S.stops.shift(); drawPins(); }
        if (S.gap && !S.route.length) { mapHere(S.gap.x, S.gap.z); for (const c of cells) if (!c.on && (c.x - S.gap.x) ** 2 + (c.z - S.gap.z) ** 2 < (SWATH * 0.8) ** 2) { c.on = true; S.mapped++; } S.gap = null; }
        if (!S.route.length && S.told) say('There. Tap somewhere else, or try another pond.');
        else if (!S.route.length && S.touched) {
          const gap = S.whole && S.gaps++ < 300 ? nextGap() : null;
          if (gap) { S.route.push(...gap); say('Going back for the edges it missed.'); } else if (S.whole) finish(); else say('Path done. Tap somewhere new, or map the whole pond.');
        }
      }
    }
    const step = S.speed * dt;
    let nx = S.x + Math.sin(S.heading) * step, nz = S.z - Math.cos(S.heading) * step;
    if (P.clear(nx, nz) < 1) { const p = offShore(nx, nz, 1.05); if (p) [nx, nz] = p; }     // hugs the shore rather than climbing it
    S.x = nx; S.z = nz; S.metres += step * P.k;
    readAtM += step;
    if (readAtM > 0.8) { readAtM = 0; readAt(S.x, S.z); }
    wakeAt += step;
    if (wakeAt > 2.2) { wakeAt = 0; uniforms.uWake.value[wakeN].set(S.x - Math.sin(S.heading) * 6.5, S.z + Math.cos(S.heading) * 6.5, clock, Math.min(1, S.speed / 12)); wakeN = (wakeN + 1) % WAKES; }
    if (!S.told && S.touched && S.mapped / cells.length > 0.97) finish();
  };
  const ribbonPts = () => {
    const pts = [[S.x, S.z], ...S.route.slice(0, MAX_WP - 1)]; let n = 0, total = 0;
    /* measured back from the end, so the dashes stay put while the boat eats the first one */
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let along = -total;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az) || 1, w = S.whole ? 0.22 : 0.36, ox = -(bz - az) / len * w, oz = (bx - ax) / len * w;
      for (const [x, z, s, l] of [[ax, az, 1, along], [ax, az, -1, along], [bx, bz, 1, along + len], [bx, bz, 1, along + len], [ax, az, -1, along], [bx, bz, -1, along + len]]) { rp.set([x + ox * s, 0.25, z + oz * s], n * 3); rl[n++] = l + 10000; }
      along += len;
    }
    ribbon.setDrawRange(0, n); ribbon.attributes.position.needsUpdate = ribbon.attributes.along.needsUpdate = true;
  };
  const hud = () => {
    $('sv-depth').textContent = P.depth(S.x, S.z).toFixed(1); $('sv-temp').textContent = P.temp(S.x, S.z).toFixed(1);
    $('sv-read').textContent = Math.round(S.metres / SPEED).toLocaleString('en-US'); $('sv-pct').textContent = Math.min(100, Math.round(S.mapped / cells.length * 100));
    const best = S.deep.d > P.deepest.d * 0.985; flag.hidden = false; flag.classList.toggle('best', best); flag.textContent = `${S.deep.d.toFixed(1)} m${best ? ', the deepest spot' : ' deepest so far'}`; flag.classList.toggle('faded', !best && Math.hypot(S.deep.x - S.x, S.deep.z - S.z) < 11);
    q.set(S.x, 0, S.z).project(camera); $('sv-back').hidden = q.z < 1 && Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.96;
  };
  const paint = () => {                                    // through the map's camera, as it stands now
    sync(); light(); S.stops.forEach((w, i) => { if (!S.whole) toScreen(pins[i], w[0], w[1]); }); if (S.deep) toScreen(flag, S.deep.x, S.deep.z, -S.deep.d / P.max * DEEP * RELIEF);
    renderer.render(scene, camera);
  };
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    requestAnimationFrame(frame);
    clock += dt;
    const moving = S.route.length || S.speed > 0;
    if (moving) drive(dt);
    const L0 = uniforms.uLayer.value; uniforms.uLayer.value += (layerGoal - L0) * (1 - Math.exp(-dt * 7));
    const filling = S.told && uniforms.uDone.value < 1;     // like real survey software, fill in between the passes once they're done
    if (filling) uniforms.uDone.value = Math.min(1, uniforms.uDone.value + (reduceMotion ? 1 : dt / 1.6));
    if (now - hudAt > 90) { hudAt = now; hud(); }
    if (reduceMotion && !moving && !needs && !filling && Math.abs(layerGoal - L0) < 1e-3) return;      // hold still when asked to
    needs = false;
    uniforms.uTime.value = reduceMotion ? 1 : clock;
    const run = Math.min(1, S.speed / 10), bob = reduceMotion ? 0 : 1;
    boat.position.set(S.x, 0, S.z);
    boat.rotation.set(bob * Math.sin(clock * 1.3) * 0.012 + run * 0.03, -S.heading, bob * Math.sin(clock * 1.05 + 1) * 0.02, 'YXZ');
    body.position.y = -WATERLINE * BOAT_SIZE + bob * Math.sin(clock * 1.7) * 0.09;
    for (const p of props) p.rotation.z -= dt * (1.5 * bob + run * 26);      // right-handed: clockwise from behind drives it forward
    const d = P.depth(S.x, S.z) / P.max * DEEP * RELIEF;
    beam.scale.set(SWATH * 0.62, d, SWATH * 0.62); beam.position.set(S.x, -d / 2, S.z); beam.material.uniforms.uOn.value += ((moving ? 1 : 0.45) - beam.material.uniforms.uOn.value) * (1 - Math.exp(-dt * 4));
    uniforms.uBoat.value.set(S.x, S.z, reduceMotion ? 0 : moving ? 1 : 0.35, 0);
    ribbonPts();
    if (!drawn) paint();                                   // unless the map just moved, and drew it already
    drawn = false;
  }

  await pause();
  const pond = await makePond({ ...first, grid: GRID });
  await pause();
  show(pond, { name: PLACES.walden.name, launch: PLACES.walden.start, seed: first.seed });
  size(); sync(); hud(); await pause();
  await renderer.compileAsync(scene, camera);
  /* the one bit of show: it starts higher up, facing another way, and comes down to the pond when it's first seen */
  if (!reduceMotion) { const s = shot(); map.jumpTo({ ...s, zoom: s.zoom - 1.1, pitch: 12, bearing: s.bearing - 34 }); }
  map.on('render', () => { paint(); drawn = true; });
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver((es) => {
    const e = es[es.length - 1], was = visible;
    visible = e.isIntersecting && !document.hidden;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
    if (e.intersectionRatio > 0.45 && !started) {
      started = true; if (reduceMotion) return;
      frameIt('easeTo', { duration: 3200 });
      if (!S.touched) { S.stops = PLACES.walden.demo.map(p => P.fromMap(...p)); plan(); }
    }
  }, { threshold: [0, 0.45, 0.6] }).observe(stage);
  document.addEventListener('visibilitychange', () => { const was = visible, r = stage.getBoundingClientRect(); visible = !document.hidden && r.bottom > 0 && r.top < innerHeight; if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); } });
  stage.classList.add('ready');
  say(PLACES.walden.hello);
}
