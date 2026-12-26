/* Boat page: the V3 boat in 3D (section #explore).
   media/boat-v3.glb is converted from a STEP export of our SolidWorks model: nine parts, metres, Y up; the
   colours are set here. media/drive.glb is one drive from our SolidWorks part of it (tools/make_models.py builds it
   in the port hull's place), and goes on both hulls. Rotate the boat, pull it apart, slice it bow to stern or port
   to starboard, float it at its design waterline, run its drives, see the wake it leaves (media/wake.bin, from
   tools/make_wake.py), and read why each part is built the way it is.
   three.js (pinned by the import map in boat.html) loads only when the section comes near the screen. */

/* ---------- content ---------- */
const SWATCH = { hull: '#C00000', deck: '#F2F4F5', bridge: '#FFC0C0', truss: '#8C939B', bracket: '#A9B0B7', name: '#E4E4E4', drive: '#39404A', white: '#F2F4F5' };
const GROUPS = [
  { name: 'Hulls', ids: ['hull-port', 'hull-stbd'] },
  { name: 'Deck plates', ids: ['deck-port', 'deck-stbd'] },
  { name: 'Bridge', ids: ['bridge'] },
  { name: 'Trusses', ids: ['truss-front', 'truss-back'] },
  { name: 'Brackets', ids: ['brackets'] },
  { name: 'Drives', ids: ['drive-port', 'drive-stbd'] },
  { name: 'Name', ids: ['name'] },
];
const HULL = {
  why: [
    'Two hulls instead of one. A catamaran sits level and is hard to tip over, which keeps the sensors steady while the boat samples.',
    'Printed in one piece, standing on end. The large-format printer we use builds up to 1000 mm tall, so the 940 mm hull fits with 60 mm to spare, and there are no joints along the hull to seal.',
    '220 mm wide. In our sizing model, narrower hulls sat too low in the water once the batteries and electronics were aboard.',
    'Hollow, with 6 mm walls, so the batteries and electronics can ride inside, low down where their weight steadies the boat.',
    'A deep V bottom, about 26°, and a keel that sweeps up at the bow, to help it hold a straight line and ride over small waves.',
  ],
  history: [
    ['V1', 'PLA hulls, printed in sections and brushed with marine epoxy.'],
    ['V2', 'Printed in sections, then covered with fiberglass and epoxy for stiffness.'],
    ['V3', 'One piece per hull, sealed with epoxy. No fiberglass on the first boat.'],
  ],
};
const DECK = {
  facts: [['Length', '963 mm'], ['Width', '233 mm'], ['Thickness', '12 mm'], ['Overlap', '23 mm longer']],
  why: [
    'Closes the top of the hull and screws down around its edge, so it can come off whenever we need to reach the batteries and electronics.',
    'It’s slightly bigger than the hull, 963 × 233 mm over a 940 × 221 mm hull, so it covers the hull’s top edge all the way round.',
    'The bridge stands on the two deck plates.',
  ],
  history: [['V3', 'New: each hull gets its own removable plate.']],
};
const TRUSS = {
  facts: [['Span', '559 mm'], ['Height', '93 mm'], ['Band', '45 mm deep'], ['Material', '6061-T6 aluminum']],
  why: [
    'Printed plastic alone isn’t stiff or strong enough to hold two hulls together in waves. Two aluminum trusses inside the bridge do that job: they stop the hulls twisting when one meets a wave first, and stop them spreading apart or folding in.',
    'A Warren truss across the middle: ten diagonals zig-zag between 6 mm edges, the pattern a computer optimization picked for these loads.',
    'Three 18 mm holes along the middle of each curve, where the metal carries the least. Every inside corner is rounded, because cracks start at sharp corners.',
    'In our stress check, the highest stress is about a quarter of what it takes to bend this aluminum for good.',
    '2 mm smaller than the inside of the bridge all round, so the printed halves can slide over it.',
  ],
  history: [['V3', 'New: aluminum trusses inside a printed bridge.']],
};
const DRIVE = {
  facts: [['Belt', '15 mm wide, toothed'], ['Pulleys', '15 and 30 teeth'], ['Gearing', '2 : 1'], ['Propeller', 'Three-loop toroidal']],
  why: [
    'The motor sits up on the stern, out of the water. A toothed belt runs from it down the back of the hull to the propeller, so no motor has to be sealed underwater.',
    'The propeller’s pulley has twice the teeth of the motor’s, so the propeller turns at half the motor’s speed with twice its turning force.',
    'A toroidal propeller: its three blades are closed loops. Nearly 50 flow simulations (CFD) cut the power it needs at our 2.5-knot cruising speed from about 47 W to about 26 W.',
    'The mount, the leg and the propeller are 3D printed. The plate, white here, holds the two pulleys in line.',
    'There’s a drive on each hull and no rudder. The boat steers by running one faster than the other.',
  ],
  history: [
    ['V1', 'We tried a jet drive first and dropped it. V1 ran on a belt drive like this one.'],
    ['V3', 'The same idea, redrawn around a new propeller and geared 2 : 1.'],
  ],
};
const PARTS = {
  'hull-port': { group: 'Hull', side: 'Port', title: 'Port hull', kind: 'hull',
    facts: [['Length', '940 mm'], ['Width', '220 mm'], ['Depth', '248 mm'], ['Walls', '6 mm']], why: HULL.why, history: HULL.history },
  'hull-stbd': { group: 'Hull', side: 'Starboard', title: 'Starboard hull', kind: 'hull',
    facts: [['Length', '940 mm'], ['Width', '220 mm'], ['Depth', '248 mm'], ['Walls', '6 mm']],
    why: [...HULL.why, 'A row of bosses inside takes the screws that hold the deck plate down.', 'Pockets in its rim hold the aluminum brackets the trusses bolt to.', 'It carries the boat’s name near the stern.'],
    history: HULL.history },
  'deck-port': { group: 'Deck plate', side: 'Port', title: 'Port deck plate', kind: 'deck', ...DECK },
  'deck-stbd': { group: 'Deck plate', side: 'Starboard', title: 'Starboard deck plate', kind: 'deck', ...DECK },
  'bridge': { group: 'Bridge', side: 'Across the hulls', title: 'Bridge', kind: 'bridge',
    facts: [['Span', '596 mm'], ['Length', '330 mm'], ['Height', '118 mm above deck'], ['Walls', '10 mm']],
    why: [
      'The bridge arches from hull to hull instead of lying flat, so it stays high above the water and leaves the space between the hulls open.',
      'The look comes from commercial survey catamarans such as the EvoLogics Sonobot.',
      'A hollow shell with 10 mm walls. Each end stands on a hull’s deck plate.',
      'Two aluminum trusses inside it carry the loads that hold the hulls together, so the printed shell only has to cover them.',
      'It splits into front and back halves that slide over the trusses from either end and meet in the middle.',
      'It sits toward the stern, from 22 mm ahead of the middle of the hulls to 308 mm behind it.',
    ],
    history: [['V1', 'A clear acrylic deck tied the hulls together and carried the winch.'], ['V3', 'A raised arch with two aluminum trusses inside.']] },
  'truss-front': { group: 'Truss', side: 'Front', title: 'Front truss', kind: 'truss', facts: TRUSS.facts,
    why: [...TRUSS.why, 'Fourteen M4 bolts hold the bridge’s front half to this truss, into brass inserts in pegs on the bridge’s walls.'], history: TRUSS.history },
  'truss-back': { group: 'Truss', side: 'Back', title: 'Back truss', kind: 'truss', facts: TRUSS.facts,
    why: [...TRUSS.why, 'Cut the same as the front truss. The back half of the bridge is held by screws along its seam with the front half, so it isn’t bolted to this truss.'], history: TRUSS.history },
  'brackets': { group: 'Brackets', side: 'Starboard hull', title: 'Hull brackets', kind: 'bracket',
    facts: [['Plate', '6.3 mm aluminum'], ['Front', '206 × 117 mm'], ['Back', '204 × 100 mm']],
    why: [
      'Each truss foot bolts down through the deck plate into one of these brackets.',
      'They sit flush in pockets in the hull’s rim, so the deck plate still closes flat and seals on its foam gasket.',
      'Only the starboard hull’s pair is drawn so far.',
    ],
    history: [['V3', 'New, with the trusses.']] },
  'drive-port': { group: 'Drive', side: 'Port', title: 'Port drive', kind: 'drive', ...DRIVE },
  'drive-stbd': { group: 'Drive', side: 'Starboard', title: 'Starboard drive', kind: 'drive', ...DRIVE },
  'name': { group: 'Name', side: 'Starboard', title: 'Dr. Eams', kind: 'name',
    facts: [['Letters', '7'], ['Height', '30 mm'], ['Raised', '5 mm'], ['Length', '190 mm']],
    why: ['The boat’s name, a play on D.R.E.A.M.S.', 'Raised letters near the stern on the starboard hull.'], history: [] },
};
/* the hulls, deck and bridge; the drives reach further aft */
const OVERVIEW = [['Length', '963 mm'], ['Beam', '733 mm'], ['Height', '365 mm'], ['Hulls', '940 mm long'], ['Hull spacing', '500 mm'], ['Clear between', '280 mm']];

/* geometry, in metres: +x starboard, +y up, -z toward the bow */
const EXPLODE = { 'hull-port': [-0.17, 0, 0], 'hull-stbd': [0.17, 0, 0], 'deck-port': [-0.17, 0.17, 0], 'deck-stbd': [0.17, 0.17, 0], 'bridge': [0, 0.4, 0], 'truss-front': [0, 0.1, -0.08], 'truss-back': [0, 0.1, 0.08], 'brackets': [0.17, 0.085, 0], 'name': [0.23, 0, 0], 'drive-port': [-0.17, 0, 0.11], 'drive-stbd': [0.17, 0, 0.11] };
/* inside a drive: how far each piece moves when pulled apart, and where its two shafts are (the starboard drive is the same part, 0.5 m over) */
const DRIVE_APART = { plate: [0, 0, 0.05], mount: [0, 0.07, 0], leg: [0, -0.05, 0], 'pulley-motor': [0, 0, 0.115], 'pulley-prop': [0, 0, 0.115], prop: [0, 0, 0.19] };
const SHAFT = { motor: [-0.25, 0.035], prop: [-0.25, -0.2305] };
/* The belt isn't in the CAD, and the pulleys in it are plain cylinders, so both are drawn here: the pulleys to the CAD's outer sizes,
   the teeth to those of a 15 mm HTD 3M belt (3 mm from tooth to tooth, 2.4 mm thick). Millimetres; z runs aft, and the belt's
   layers are measured from its pitch line, where 15 and 30 teeth fit round the pulleys exactly. */
const PULLEYS = { 'pulley-motor': { teeth: 15, on: 'motor', rim: 10, hub: 9, z: [483.75, 490.75, 507.75] }, 'pulley-prop': { teeth: 30, on: 'prop', rim: 16.5, hub: 0, z: [490.75, 490.75, 506.75] } };
const BELT = { teeth: 200, z: [491.35, 506.15], back: 0.849, root: -0.381, tip: -1.551 };
const pitchOf = teeth => teeth * 3 / (2 * Math.PI);
/* turns of the propeller a second (the motor makes twice as many): about half what it does at cruising speed, because any faster a
   screen can't keep up and it seems to stop or run backwards */
const SPIN = 7.5, SPIN_CALM = 1.5;
const PACE = 0.64;                                         // how fast the water goes past, metres a second: half of 2.5 knots, like the drives
const TRAIL = [0.5, 0.36, 0.23, 0.11];                      // the propeller's blur: fainter copies of it between one frame and the next
const WATERLINE = -0.13;                                   // the design waterline, from the top of the hulls: 118 mm of hull under water
const VIEWS = { iso: [1, 0.62, -0.62], side: [1, 0.04, 0], bow: [0.3, 0.2, -1], top: [0, 1, 0.012], below: [0.25, -1, 0.05], water: [1, 0.36, -0.72], stern: [0.62, 0.3, 1], wake: [0.4, 0.56, 1], cutz: [0.45, 0.42, -1], cutx: [-1, 0.36, 0.3] };
/* layer views: the cut keeps what lies aft of it (z) or to starboard of it (x) */
const CUTS = { z: { normal: [0, 0, 1], start: 0.143, view: 'cutz' }, x: { normal: [1, 0, 0], start: -0.25, view: 'cutx' } };

/* ---------- page ---------- */
const $ = id => document.getElementById(id);
const stage = $('bx-stage');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg>';
const parts = {};   // part id -> three.js object, once the model has loaded
let selected = null, scene3d = null;

function buildList() {
  $('bx-parts').innerHTML = GROUPS.map(g => `<div class="bx-group"><p class="label"><span>${esc(g.name)}</span><span>×${g.ids.length}</span></p>` +
    g.ids.map(id => { const p = PARTS[id];
      return `<div class="bx-row" data-id="${id}"><button type="button" class="bx-pick" data-id="${id}"><span class="bx-sw" style="--c:${SWATCH[p.kind]}"></span>` +
        `<span class="bx-nm">${esc(p.title)}</span><span class="bx-dm" data-dims="${id}"></span></button>` +
        `<button type="button" class="bx-eye" data-id="${id}" aria-pressed="true" aria-label="Hide ${esc(p.title)}">${EYE}</button></div>`; }).join('') + '</div>').join('');
}

function renderCard(id) {
  const card = $('bx-card'), p = id && PARTS[id];
  if (!p) {
    card.innerHTML = '<div class="bx-top"><p class="label">The whole boat</p><div class="bx-title"><h3>D.R.E.A.M.S V3</h3><span class="chip incad">In CAD</span></div></div>' +
      `<dl class="bx-facts">${OVERVIEW.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` +
      '<p class="bx-hint">Pick a part on the boat or in the list to see what it is and why it’s built that way. Pull the boat apart, float it and run its drives to see its wake, or turn on a layer view and slide the cut to look inside the hulls and the bridge.</p>';
    return;
  }
  const hist = p.history.length ? `<h4>How it changed</h4><ol class="bx-history">${p.history.map(([v, t]) => `<li${v === 'V3' ? ' class="now"' : ''}><span class="v">${v}</span><span>${esc(t)}</span></li>`).join('')}</ol>` : '';
  const hidden = parts[id] && !parts[id].visible;
  card.innerHTML = `<div class="bx-top"><p class="label">${esc(p.group)}&nbsp;· ${esc(p.side)}</p><div class="bx-title"><h3>${esc(p.title)}</h3></div></div>` +
    `<dl class="bx-facts">${p.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` +
    `<h4>Why it’s built this way</h4><ul class="bx-why">${p.why.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${hist}` +
    '<div class="bx-acts"><button type="button" class="bx-tool" data-act="only">Show only this part</button>' +
    `<button type="button" class="bx-tool" data-act="all">Back to the whole boat</button>${hidden ? '<span class="label">Hidden in the model</span>' : ''}</div>`;
}

function select(id) {
  selected = id && PARTS[id] ? id : null;
  document.querySelectorAll('.bx-row').forEach(r => r.setAttribute('aria-current', String(r.dataset.id === selected)));
  renderCard(selected);
  if (scene3d) scene3d.highlight(selected);
}

function setVisible(id, on) {
  if (!parts[id]) return;
  parts[id].visible = on;
  const row = document.querySelector(`.bx-row[data-id="${id}"]`), eye = row && row.querySelector('.bx-eye');
  if (row) { row.classList.toggle('off', !on); eye.setAttribute('aria-pressed', String(on)); eye.setAttribute('aria-label', `${on ? 'Hide' : 'Show'} ${PARTS[id].title}`); }
  if (id === selected) renderCard(id);
  if (scene3d) scene3d.redraw();
}

function fail(msg) {
  const s = $('bx-status');
  s.textContent = msg; s.classList.add('error'); s.hidden = false;
}

if (stage) {
  buildList();
  renderCard(null);
  $('bx-parts').addEventListener('click', e => {
    const eye = e.target.closest('.bx-eye'), pick = e.target.closest('.bx-pick');
    if (eye) setVisible(eye.dataset.id, !(parts[eye.dataset.id] && parts[eye.dataset.id].visible));
    else if (pick) select(selected === pick.dataset.id ? null : pick.dataset.id);
  });
  $('bx-show-all').addEventListener('click', () => { Object.keys(parts).forEach(id => setVisible(id, true)); if (scene3d) scene3d.frame(); });
  $('bx-card').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || !selected) return;
    if (b.dataset.act === 'only') Object.keys(parts).forEach(id => setVisible(id, id === selected));
    else { Object.keys(parts).forEach(id => setVisible(id, true)); select(null); }
    if (scene3d) scene3d.frame();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && selected) select(null); });

  const go = () => start().catch(() => fail('This browser can’t show the 3D model. The picture shows the boat as it stands in CAD.'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => { if (entries.some(en => en.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '600px 0px' });
    io.observe(stage);
  } else go();
}

/* ---------- 3D ---------- */
async function start() {
  const [THREE, { OrbitControls }, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
    import('three'), import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/environments/RoomEnvironment.js')]);
  const canvas = $('bx-view'), tip = $('bx-tip');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.95;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.7;
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 14;
  sun.shadow.blurSamples = 20;
  scene.add(sun, sun.target);

  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const MATS = {
    hull: new THREE.MeshPhysicalMaterial({ color: SWATCH.hull, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.1 }),   // epoxy gloss
    deck: new THREE.MeshStandardMaterial({ color: SWATCH.deck, roughness: 0.5 }),
    bridge: new THREE.MeshStandardMaterial({ color: SWATCH.bridge, roughness: 0.46 }),
    truss: new THREE.MeshStandardMaterial({ color: SWATCH.truss, roughness: 0.38, metalness: 0.65 }),
    bracket: new THREE.MeshStandardMaterial({ color: SWATCH.bracket, roughness: 0.38, metalness: 0.65 }),
    name: new THREE.MeshStandardMaterial({ color: SWATCH.name, roughness: 0.32, metalness: 0.15 }),
    drive: new THREE.MeshStandardMaterial({ color: SWATCH.drive, roughness: 0.6 }),
    white: new THREE.MeshStandardMaterial({ color: SWATCH.white, roughness: 0.42 }),
    pulley: new THREE.MeshStandardMaterial({ color: SWATCH.white, roughness: 0.42 }),
    belt: new THREE.MeshStandardMaterial({ color: '#1A2127', roughness: 0.78, transparent: true }),   // the gaps between its teeth are see-through
  };
  TRAIL.forEach((opacity, k) => { MATS[`trail${k}`] = new THREE.MeshStandardMaterial({ color: SWATCH.drive, roughness: 0.6, transparent: true, opacity, depthWrite: false }); });
  MATS.veil = new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false });   // drawn just before each copy, so a copy never shows through itself
  for (const m of Object.values(MATS)) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clipShadows: true });
  const edgeMat = new THREE.LineBasicMaterial({ color: '#1C6E9E', transparent: true, opacity: 0.95 });
  /* where a layer view cuts a wall, the wall's inside shows, drawn flat in ink so the section reads like a drawing */
  const capMat = new THREE.MeshBasicMaterial({ color: '#0D2E44', side: THREE.BackSide, clippingPlanes: [cutPlane] });

  const meshes = [], caps = [], edgeCache = {}, pieces = [], props = [];
  const box = new THREE.Box3();
  let ptsAll = [], ptsApart = [], owner = [], chase = null, needs = true, explodeTarget = 0, explode = 0, tween = null, cutAxis = null, sweeping = false, edgesShown = null, aim = null;

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    needs = true;
  }
  new ResizeObserver(size).observe(stage);
  size();

  /* a camera placement that frames these points, centred, to margin m of the view's width, and clear of the buttons
     along its top and bottom */
  function frameFor(dirArr, m, pts) {
    const my = Math.max(0.56, 1 - 128 / Math.max(1, stage.clientHeight));
    const dir = new THREE.Vector3(...dirArr).normalize(), q = new THREE.Vector3();
    const cam = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.01, 200);
    const target = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    const place = d => { cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(); };
    const extent = () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { q.copy(p).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return [x0, x1, y0, y1]; };
    let dist = 5;
    for (let pass = 0; pass < 3; pass++) {
      let lo = 0.05, hi = 60;
      for (let k = 0; k < 32; k++) { const d = (lo + hi) / 2; place(d); const [x0, x1, y0, y1] = extent(); if (Math.max(-x0, x1) <= m && Math.max(-y0, y1) <= my) hi = d; else lo = d; }
      dist = hi; place(dist);
      const [x0, x1, y0, y1] = extent(), halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, (x0 + x1) / 2 * halfH * cam.aspect).addScaledVector(up, (y0 + y1) / 2 * halfH);
    }
    place(dist);
    return { pos: cam.position.clone(), target };
  }

  /* the model's points as they sit when it's pulled apart by v; hidden parts and whatever a layer view cuts away are left out */
  function pointsAt(v, every) {
    const s = v * v * (3 - 2 * v), out = [];
    for (let i = 0; i < ptsAll.length; i += every) if (parts[owner[i]]?.visible !== false) out.push(ptsAll[i].clone().lerp(ptsApart[i], s));
    const kept = cutAxis ? out.filter(p => cutPlane.distanceToPoint(p) >= 0) : out;
    return kept.length ? kept : ptsAll;
  }
  /* keep what's shown in the frame, from wherever the camera is now */
  function follow() {
    if (floating) return;
    tween = null;
    chase = { ...frameFor(camera.position.clone().sub(controls.target).toArray(), 0.84, pointsAt(explodeTarget, 5)), until: performance.now() + 1600 };
    needs = true;
  }

  function goTo(name, instant) {
    const pts = pointsAt(explodeTarget, 1);
    if (floating && running && wakeMap) for (const x of [-1, 1]) pts.push(new THREE.Vector3(x * 0.25, 0, -0.6), new THREE.Vector3(x * 0.6, WATERLINE, 1.3));   // with its bow wave and some of its wake
    const f = frameFor(VIEWS[name], 0.84, pts);
    chase = null; aim = name;
    document.querySelectorAll('.bx-views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
    tween = { from: camera.position.clone(), to: f.pos, fromT: controls.target.clone(), toT: f.target, t0: performance.now(), dur: instant || reduceMotion ? 0 : 750 };
  }
  function stepTween(now) {
    if (!tween) return false;
    const k = tween.dur ? Math.min(1, (now - tween.t0) / tween.dur) : 1;
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const a = tween.from.clone().sub(tween.fromT), b = tween.to.clone().sub(tween.toT), la = a.length(), lb = b.length();
    const d = a.normalize().lerp(b.normalize(), e);
    if (d.lengthSq() < 1e-6) d.copy(b);
    const t = tween.fromT.clone().lerp(tween.toT, e);
    camera.position.copy(t).addScaledVector(d.normalize(), la + (lb - la) * e);
    controls.target.copy(t);
    if (k >= 1) tween = null;
    return true;
  }

  function applyExplode() {
    const s = explode * explode * (3 - 2 * explode);
    for (const [id, o] of Object.entries(parts)) {
      const off = EXPLODE[id] || [0, 0, 0], b = o.userData.base;
      o.position.set(b.x + off[0] * s, b.y + off[1] * s, b.z + off[2] * s);
    }
    for (const { node, home, off } of pieces) node.position.set(home.x + off[0] * s, home.y + off[1] * s, home.z + off[2] * s);
    needs = true;
  }
  function setExplode(v) {
    explodeTarget = v;
    const txt = v < 0.02 ? 'Assembled' : v > 0.98 ? 'Fully apart' : 'Apart';
    $('bx-explode').value = String(Math.round(v * 100)); $('bx-explode').setAttribute('aria-valuetext', txt); $('bx-explode-out').textContent = txt;
  }

  /* layer views */
  const cutRange = axis => axis === 'z' ? [box.min.z + 0.002, box.max.z - 0.002] : [box.min.x + 0.002, box.max.x - 0.002];
  function cutLabel(axis, at) {
    if (axis === 'z') return `${Math.round((at - box.min.z) * 1000)} mm aft of the bow`;
    const mm = Math.round(Math.abs(at) * 1000);
    return mm < 2 ? 'On the centreline' : `${mm} mm to ${at < 0 ? 'port' : 'starboard'} of the centreline`;
  }
  function setCutAt(at) {
    const [lo, hi] = cutRange(cutAxis);
    at = Math.min(hi, Math.max(lo, at));
    cutPlane.constant = -at;   // keeps points where normal · p >= at
    const txt = cutLabel(cutAxis, at);
    $('bx-cut').value = String(Math.round((at - lo) / (hi - lo) * 1000)); $('bx-cut').setAttribute('aria-valuetext', txt); $('bx-cut-out').textContent = txt;
    needs = true;
  }
  function setCut(axis, moveCamera) {
    cutAxis = axis === 'off' ? null : axis;
    const on = !!cutAxis;
    for (const m of [...Object.values(MATS), edgeMat]) { m.clippingPlanes = on ? [cutPlane] : []; m.needsUpdate = true; }
    caps.forEach(c => { c.visible = on; });
    document.querySelectorAll('.bx-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cut === (cutAxis || 'off'))));
    $('bx-cut-row').hidden = !on;
    needs = true;
    if (!on) { sweep(false); return; }
    cutPlane.normal.set(...CUTS[cutAxis].normal);
    setCutAt(CUTS[cutAxis].start);
    if (moveCamera) goTo(CUTS[cutAxis].view);
  }
  function sweep(on) {
    sweeping = on && !!cutAxis;
    $('bx-sweep').setAttribute('aria-pressed', String(sweeping));
    $('bx-sweep').textContent = sweeping ? 'Stop' : 'Sweep';
  }

  function edgesFor(id) {
    if (edgeCache[id]) return edgeCache[id];
    const ms = [];
    parts[id].traverse(o => { if (o.isMesh && !o.userData.cap) ms.push(o); });
    return (edgeCache[id] = ms.map(m => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 24), edgeMat); e.raycast = () => {}; m.add(e); return e; }));
  }
  const partOf = obj => { while (obj) { if (obj.userData && PARTS[obj.userData.id]) return obj.userData.id; obj = obj.parent; } return null; };
  const shown = obj => { while (obj) { if (!obj.visible) return false; obj = obj.parent; } return true; };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickAt(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const h of ray.intersectObjects(meshes, false)) {
      if (!shown(h.object) || (cutAxis && cutPlane.distanceToPoint(h.point) < 0)) continue;   // hidden, or cut away
      return partOf(h.object);
    }
    return null;
  }
  const stopSpin = () => { controls.autoRotate = false; $('bx-spin').setAttribute('aria-pressed', 'false'); };

  /* one drive: the CAD's pieces, with the propeller on a pivot at its shaft, and the pulleys and belt drawn in */
  function addDrive(id, dx, src) {
    const g = new THREE.Group();
    g.userData = { id, base: new THREE.Vector3(dx, 0, 0) }; g.position.x = dx;
    const put = (node, pid) => { pieces.push({ node, home: node.position.clone(), off: DRIVE_APART[pid] }); g.add(node); };
    src.updateMatrixWorld(true);
    const list = []; src.traverse(o => { if (o.userData && DRIVE_APART[o.userData.id] && !PULLEYS[o.userData.id]) list.push(o); });
    for (const o of list) {
      const p = o.clone(true), pid = o.userData.id;
      p.userData = {};
      if (pid !== 'prop') { put(p, pid); p.traverse(m => { if (m.isMesh) dress(m, MATS[o.userData.kind === 'white' ? 'white' : 'drive']); }); continue; }
      const [x, y] = SHAFT.prop, node = new THREE.Group(), trail = new THREE.Group();
      node.position.set(x, y, 0); p.position.set(-x, -y, 0); trail.visible = false;
      TRAIL.forEach((_, k) => {
        const copy = new THREE.Group(); trail.add(copy);
        for (const [mat, order] of [[MATS.veil, 0], [MATS[`trail${k}`], 0.1]]) { const c = p.clone(true); c.traverse(m => { m.userData = { cap: true }; if (m.isMesh) { m.material = mat; m.renderOrder = 1 + k * 0.2 + order; m.raycast = () => {}; } }); copy.add(c); }
      });
      p.traverse(m => { if (m.isMesh) dress(m, MATS.drive); });
      node.add(p, trail); put(node, pid); props.push({ node, trail });
    }
    for (const pid of Object.keys(PULLEYS)) put(dress(new THREE.Mesh(shapes[pid]), MATS.pulley), pid);
    const belt = dress(new THREE.Mesh(shapes.belt), MATS.belt); belt.renderOrder = 0.5; put(belt, 'pulley-prop');   // after the ground's shadow, which shows between its teeth
    parts[id] = g; root.add(g);
  }
  function dress(m, material) { m.material = material; m.castShadow = true; meshes.push(m); return m; }

  /* Strips of quads, in millimetres. Each row of a strip has its two points, the way it faces, and what the shader has to know at
     each point (`aRun`: how far along in teeth, how far across, what kind of surface, teeth in one turn). */
  function surface(strips) {
    const pos = [], nor = [], run = [], idx = [], v = (a, b) => new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (const rows of strips) rows.forEach(([p, q, n, a, b], i) => {
      const k = pos.length / 3; pos.push(...p, ...q); nor.push(...n, ...n); run.push(...a, ...b);
      if (!i) return;
      const [p0, q0] = rows[i - 1], out = v(p0, q0).add(v(p, q)).cross(v(p0, p).add(v(q0, q))).dot(new THREE.Vector3(...n)) > 0;
      idx.push(...(out ? [k - 2, k - 1, k, k, k - 1, k + 1] : [k - 2, k, k - 1, k, k + 1, k - 1]));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map(x => x / 1000), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4)); g.setIndex(idx);
    return g;
  }
  const mm = ([x, y]) => [x * 1000, y * 1000];
  /* The belt goes round clockwise seen from behind, down the starboard side first. Along it counts teeth from the top of the motor's pulley.
     Where it's on a pulley its teeth are down in the grooves, so only the band above them is drawn there. */
  function beltShape() {
    const [cx, top] = mm(SHAFT.motor), [, low] = mm(SHAFT.prop), r = pitchOf(15), R = pitchOf(30), lean = Math.asin((R - r) / (top - low)), [z0, z1] = BELT.z;
    const arc = (cy, rad, from, to, n) => Array.from({ length: n + 1 }, (_, i) => [cy, rad, from + (to - from) * i / n]);
    const first = arc(top, r, Math.PI / 2, lean, 20), round = arc(low, R, lean, -Math.PI - lean, 56), last = arc(top, r, Math.PI - lean, Math.PI / 2, 20);
    const runs = [first, [first[20], round[0]], round, [round[56], last[0]], last], pt = ([cy, rad, a], h, z, d = 0) => [cx + (rad + h) * Math.cos(a) + d * Math.sin(a), cy + (rad + h) * Math.sin(a) - d * Math.cos(a), z];
    const clear = rad => Math.sqrt((rad + BELT.root) ** 2 - (rad + BELT.tip) ** 2) - 0.1;   // how far a straight run goes before its teeth are out of the pulley
    let sum = 0; const along = runs.map(run => run.map((s, i) => { if (i) { const p = pt(s, 0, 0), q = pt(run[i - 1], 0, 0); sum += Math.hypot(p[0] - q[0], p[1] - q[1]); } return sum; }));
    return surface(runs.flatMap((run, k) => {
      const [h, y] = k % 2 ? [BELT.tip, 0] : [BELT.root + 0.01, 0.49];
      const strip = (kind, a, b, face) => run.map((s, i) => {
        const d = k % 2 && kind === 2 ? (i ? -1 : 1) * clear(s[1]) : 0, u = (along[k][i] + d) / sum * BELT.teeth;
        return [pt(s, a[0], a[1], d), pt(s, b[0], b[1], d), face(Math.cos(s[2]), Math.sin(s[2])), [u, a[2], kind, 1], [u, b[2], kind, 1]];
      });
      return [strip(1, [BELT.back, z1, 0], [BELT.back, z0, 1], (c, s) => [c, s, 0]), strip(2, [h, z0, 0], [h, z1, 1], (c, s) => [-c, -s, 0]),
        strip(3, [h, z0, y], [BELT.back, z0, 1], () => [0, 0, -1]), strip(3, [h, z1, y], [BELT.back, z1, 1], () => [0, 0, 1])];
    }));
  }
  /* a pulley, turned from its outline: hub, a thin flange each side, and the toothed tread between them */
  function pulleyShape({ teeth, on, rim, hub, z: [z0, z1, z2] }) {
    const [cx, cy] = mm(SHAFT[on]), tread = pitchOf(teeth) + BELT.root, wrap = on === 'motor' ? Math.PI / 2 : -Math.PI / 2, N = 72;
    const line = [[0, z0], ...(hub ? [[hub, z0], [hub, z1]] : []), [rim, z1], [rim, z1 + 0.5], [tread, z1 + 0.5], [tread, BELT.z[1] + 0.1, 4], [rim - 0.3, BELT.z[1] + 0.1], [rim, BELT.z[1] + 0.3], [rim, z2 - 0.3], [rim - 0.3, z2], [0, z2, 5]];
    return surface(line.slice(1).map(([r1, b, kind = 0], i) => {
      const [r0, a] = line[i], len = Math.hypot(r1 - r0, b - a);
      return Array.from({ length: N + 1 }, (_, j) => {
        const t = j / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), u = (wrap - t) / (Math.PI * 2) * teeth;
        const know = r => kind === 5 ? [r * c, r * s, 5, teeth] : [u, 0, kind, teeth];
        return [[cx + r0 * c, cy + r0 * s, a], [cx + r1 * c, cy + r1 * s, b], [(b - a) / len * c, (b - a) / len * s, (r0 - r1) / len], know(r0), know(r1)];
      });
    }));
  }
  const shapes = { belt: beltShape(), 'pulley-motor': pulleyShape(PULLEYS['pulley-motor']), 'pulley-prop': pulleyShape(PULLEYS['pulley-prop']) };

  /* What moves on the belt and pulleys is painted by this shader: their shapes are the same all the way round, so only the teeth, the
     printing and the marks on the pulleys' faces have to go round. Everything is averaged over the distance it moves in one frame
     (`uBlur`, in teeth), so fast teeth blur as they would to the eye instead of flickering or seeming to run backwards. */
  const moving = { uTravel: { value: 0 }, uBlur: { value: 0 }, uPrint: { value: null }, uPrintW: { value: 0.2 } };
  {
    const c = document.createElement('canvas'), x = c.getContext('2d'), words = 'HTD 3M-15'; c.width = 1024; c.height = 204;   // 25 teeth of belt
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 204); x.fillStyle = '#fff'; x.font = '600 74px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(words, 512, 104);
    const t = moving.uPrint.value = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    moving.uPrintW.value = x.measureText(words).width / 2048;
  }
  for (const m of [MATS.belt, MATS.pulley]) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, moving);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRun; varying vec4 vRun; varying vec3 vAlong;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = aRun; vAlong = normalMatrix * cross(normal, vec3(0., 0., 1.));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vRun; varying vec3 vAlong; uniform float uTravel, uBlur, uPrintW; uniform sampler2D uPrint; float slope = 0.;
        float upTo(float x, float w) { return floor(x) * 2. * w + clamp(fract(x) - .5 + w, 0., 2. * w); }
        float marks(float x, float w, float b) { return (upTo(x + b * .5, w) - upTo(x - b * .5, w)) / b; }   // one mark a unit, 2w wide, seen through a window b wide
        float tooth(float x) { x = (fract(x) - .5) / .31; return sqrt(max(0., 1. - x * x)); }                 // a round tooth's height, 0 to 1
        float half_(float r, float at, float size) { return acos(clamp((r * r + at * at - size * size) / (2. * r * at), -1., 1.)) / 6.2832; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float kind = vRun.z, u = vRun.x - uTravel, near = fwidth(vRun.x), b = max(max(near * 1.3, uBlur), .004), across = fwidth(vRun.y);
          float ink = texture2D(uPrint, vec2(u / 25., vRun.y)).r;
          if (kind > .5 && kind < 1.5) {                                       // the belt's back, with its printing
            float smear = marks(u / 25., uPrintW, max(b, .5) / 25.) * smoothstep(.3, .42, vRun.y) * smoothstep(.7, .58, vRun.y) * .36;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .72), mix(ink, smear, clamp(uBlur * 1.4, 0., 1.)) * .85);
          } else if (kind > 2.5 && kind < 3.5) {                               // its edges: solid along the back, then teeth and the gaps between them
            float down = 1. - vRun.y / .4875, w = .31 * sqrt(max(0., 1. - down * down));
            diffuseColor.a *= mix(marks(u, max(w, .001), b), 1., smoothstep(.4875 - across, .4875 + across, vRun.y));
            if (diffuseColor.a < .01) discard;
          } else if (kind > 1.5 && kind < 4.5) {                               // teeth: the belt's inside, and round each pulley
            slope = (tooth(u + b * .5) - tooth(u - b * .5)) / b * .39;
            float t = marks(u, .31, b); diffuseColor.rgb *= kind < 2.5 ? .55 + .75 * t : 1. - .5 * t;
          } else if (kind > 4.5) {                                             // a pulley's face: the end of its shaft, with one flat side, and a timing dot
            float r = length(vRun.xy), px = fwidth(r), q = -atan(vRun.y, vRun.x) / 6.2832 - uTravel / vRun.w, bq = max(max(px / (6.2832 * max(r, .2)) * 1.3, uBlur * .5 / vRun.w), .002);
            vec3 steel = mix(vec3(.36, .40, .44), vec3(.03), r > 2. ? marks(q, acos(min(2. / r, 1.)) / 6.2832, bq) : 0.);
            diffuseColor.rgb = mix(steel, diffuseColor.rgb, smoothstep(2.5 - px, 2.5 + px, r));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.53, 0., 0.), marks(q, half_(max(r, .1), vRun.w > 20. ? 13.6 : 7.6, 1.), bq));
          }
        }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vAlong * slope);');
    };
  }

  /* load the model */
  const loader = new GLTFLoader();
  const [gltf, driveGltf, wakeData] = await Promise.all([loader.loadAsync('media/boat-v3.glb?v=1129fcf5').catch(() => null), loader.loadAsync('media/drive.glb?v=26b37232').catch(() => null),
    fetch('media/wake.bin?v=7b119648').then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]);
  if (!gltf) { fail('The 3D model didn’t load. Reload the page to try again.'); return; }
  const root = gltf.scene;
  root.traverse(o => {
    if (o.userData && PARTS[o.userData.id]) parts[o.userData.id] = o;
    if (o.isMesh) { o.castShadow = true; meshes.push(o); }
  });
  for (const [id, o] of Object.entries(parts)) {
    o.traverse(m => { if (m.isMesh) m.material = MATS[PARTS[id].kind]; });
    o.userData.base = o.position.clone();
    const s = o.userData.size_mm, cell = document.querySelector(`[data-dims="${id}"]`);
    if (s && cell) cell.textContent = `${Math.round(s.length)} × ${Math.round(s.beam)} × ${Math.round(s.height)}`;
  }
  if (driveGltf) { addDrive('drive-port', 0, driveGltf.scene); addDrive('drive-stbd', 0.5, driveGltf.scene); }
  else ['drive-port', 'drive-stbd'].forEach(id => { document.querySelector(`.bx-row[data-id="${id}"]`).hidden = true; });
  for (const m of meshes) { const cap = new THREE.Mesh(m.geometry, capMat); cap.userData.cap = true; cap.visible = false; cap.raycast = () => {}; m.add(cap); caps.push(cap); }
  scene.add(root);
  box.setFromObject(root);
  const center = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  const outline = (list, ids) => {
    root.updateMatrixWorld(true);
    for (const m of meshes) {
      const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 600)), id = partOf(m);
      for (let i = 0; i < p.count; i += step) { list.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); if (ids) ids.push(id); }
    }
  };
  explode = 1; applyExplode(); outline(ptsApart);
  explode = 0; applyExplode(); outline(ptsAll, owner);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(radius * 3, radius * 3), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = Math.min(box.min.y, SHAFT.prop[1] - 0.058) - 0.002; ground.receiveShadow = true;
  scene.add(ground);
  sun.position.copy(center).add(new THREE.Vector3(0.9, 2.6, -0.7).multiplyScalar(radius));
  sun.target.position.copy(center);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -radius * 1.6; sc.right = sc.top = radius * 1.6; sc.near = 0.1; sc.far = radius * 8; sc.updateProjectionMatrix();
  controls.minDistance = radius * 0.3; controls.maxDistance = radius * 10;

  /* ---------- on the water ---------- */
  /* The wake: the waves our two hulls make at 2.5 knots, worked out from their shape by tools/make_wake.py. It travels with the boat, so
     here it stands still and the water runs through it. Each point holds the water's height, its slope across and along, and its foam. */
  const wakeMap = wakeData && (() => {
    const [nx, nz, step, z0] = new Float32Array(wakeData, 0, 4), n = nx * nz, high = new Int16Array(wakeData, 16, n), foam = new Uint8Array(wakeData, 16 + 2 * n, n);
    const at = (i, j) => high[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.abs(i))] * 1e-5, px = new Uint16Array(n * 4), half = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < n; k++) {
      const i = k % nx, j = (k - i) / nx;
      px.set([at(i, j), (at(i + 1, j) - at(i - 1, j)) / (2 * step), (at(i, j + 1) - at(i, j - 1)) / (2 * step), foam[k] / 255].map(half), k * 4);
    }
    const map = new THREE.DataTexture(px, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    return { map, grid: new THREE.Vector4(nx, nz, step, z0) };
  })();
  /* the water drawn: this far round the boat, and this much further aft once there's a wake to show */
  const POND = 1.5, LANE = 2;
  const waterU = {
    uT: { value: 0 }, uFlow: { value: 0 }, uOn: { value: 0 }, uMid: { value: new THREE.Vector2(0, center.z) }, uSun: { value: new THREE.Vector3(-0.5, 0.8, -0.35).normalize() },
    uWake: { value: wakeMap?.map ?? null }, uGrid: { value: wakeMap?.grid ?? new THREE.Vector4(1, 1, 1, 0) }, uRise: { value: 0 }, uLaid: { value: 0 }, uLane: { value: 0 },
  };
  /* the way each size of ripple heads. Neighbours in size never cross squarely, or they'd draw a grid */
  const HEAD = [2.4, 1.57, 2.78, 1.95, 3.16, 2.33, 1.64, 0.81, 2.02, 1.19, 2.4].map(a => `vec2(${Math.cos(a).toFixed(4)}, ${Math.sin(a).toFixed(4)})`);
  /* the water, with this many sizes of ripple: its shape needs only the biggest ones, its shading needs them all */
  const WATER = sizes => `uniform float uT, uFlow, uRise, uLaid, uLane; uniform sampler2D uWake; uniform vec4 uGrid; uniform vec2 uMid; varying vec3 vP;
    const vec2 HEAD[${HEAD.length}] = vec2[](${HEAD});
    vec3 ripples(vec2 p) {                                 // a light breeze's ripples: their height, then their slope across and along
      vec3 r = vec3(0.); float k = 12., steep = .09; p.y -= uFlow;
      p += .03 * sin(vec2(p.y * 5.3 + uT * .3 + 1.3 * sin(p.x * 3.1), p.x * 6.7 - uT * .25 + 1.3 * sin(p.y * 2.7)));   // their crests bend a little
      for (int i = 0; i < ${sizes}; i++) {                 // biggest first, each sharper at its crest than its trough
        vec2 d = HEAD[i];
        float x = dot(p, d) * k + uT * (.6 + .5 * sqrt(k)) + float(i) * 2.3, e = exp(sin(x) - 1.), s = e * cos(x);
        r += steep * vec3(e / k, d * s); p -= d * s * .38 / k; k *= 1.27; steep *= .93;
      }
      return r;
    }
    vec4 wake(vec2 p) {                                    // behind the boat there's only as much of it as the boat has laid
      if (uRise == 0.) return vec4(0.);
      vec4 w = texture2D(uWake, (vec2(abs(p.x), p.y - uGrid.w) / uGrid.z + .5) / uGrid.xy); w.y *= sign(p.x);
      return w * uRise * smoothstep(0., .7, uLaid - p.y + .2);
    }
    float shore(vec2 q) { q -= uMid; return smoothstep(1., .5, length(q / vec2(${POND.toFixed(2)} * (1. + .25 * uLane), ${POND.toFixed(2)} + (q.y > 0. ? ${LANE.toFixed(2)} * uLane : 0.)))); }`;   // it fades out toward its edge
  const rises = `invariant gl_Position; ${WATER(6)} void main() { vec4 w = modelMatrix * vec4(position, 1.); w.y += ripples(w.xz).x - .011 + wake(w.xz).x; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(POND * 2.5, POND * 2 + LANE, 150, 200).rotateX(-Math.PI / 2).translate(0, 0, LANE / 2), new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: rises,
    fragmentShader: `${WATER(HEAD.length)} uniform float uOn; uniform vec3 uSun;
    float hash(vec2 p) { p = fract(mod(p, 128.) * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
    void main() {
      vec2 p = vP.xz; float edge = shore(p) * uOn; if (edge < .004) discard;
      vec4 w = wake(p); vec2 g = ripples(p).yz * (1. - .3 * uRise);
      vec3 n = normalize(vec3(-g.x - w.y * 1.25, 1., -g.y - w.z * 1.25)), v = normalize(cameraPosition - vP);
      float f = pow(1. - abs(dot(n, v)), 2.4), foam = 0.;
      float glint = pow(max(dot(normalize(n - vec3(g.x, 0., g.y) * 4.), normalize(v + uSun)), 0.), 600.) * .5;
      if (w.w > .01) {                                     // foam: solid where it's thick, a web of bubbles that breaks up as it thins, carried aft by the water
        vec2 s = vec2(p.x * 34., (p.y - uFlow * 1.25) * 22.); s += 1.5 * vec2(noise(s * .37 + uT * .2), noise(s * .37 + 9.3 - uT * .17));
        vec3 web = 1. - abs(2. * vec3(noise(s), noise(s * 2.2 + 4.), noise(s * 5.1 + 7.)) - 1.);
        foam = smoothstep(1. - w.w * 1.12, 1.42 - w.w * 1.12, dot(web * web, vec3(.42, .34, .24))) * min(1., w.w * 3.);
      }
      const vec2 d = vec2(.04, 0.);                        // the waves are lit by eye: paler where the water is high, slopes down to the bow or comes to a crest
      float crest = 4. * w.x - wake(p + d.xy).x - wake(p - d.xy).x - wake(p + d.yx).x - wake(p - d.yx).x;
      vec3 c = mix(vec3(.02, .18, .33), vec3(.62, .84, .92), smoothstep(-.35, 1., .1 + f + (g.x * .8 - g.y) * 1.8 + w.x * 5. + w.z * 3.2 + crest * 45.));
      c = mix(mix(c, vec3(.62, .85, .93), w.w * .55), vec3(1.), foam * .96);   // water full of bubbles is paler, even between them
      gl_FragColor = vec4(c + glint, clamp((max(.46 + .14 * uRise + .34 * f, foam * .96) + glint) * edge, 0., 1.));
      #include <colorspace_fragment>
    }` }));
  water.position.set(0, WATERLINE, center.z); water.visible = false; water.renderOrder = 3;
  scene.add(water);
  /* its depth first, so where waves overlap from low down only the nearest one shows */
  const front = new THREE.Mesh(water.geometry, new THREE.ShaderMaterial({ uniforms: waterU, transparent: true, colorWrite: false, side: THREE.DoubleSide, vertexShader: rises, fragmentShader: `${WATER(0)} void main() { if (shore(vP.xz) < .4) discard; gl_FragColor = vec4(0.); }` }));
  front.renderOrder = 2.9; water.add(front);
  /* Two things cut from the hulls themselves, level all the way round: a line where still water meets each one, and an unseen lid inside
     it that hides the water from in there, for when the deck plates are off. */
  const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }), lidMat = new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, side: THREE.DoubleSide });
  function sliceOf(id, y) {
    const cut = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    parts[id]?.traverse(m => {
      if (!m.isMesh || m.userData.cap) return;
      const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
      for (let i = 0; i < n; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
        const hit = [];
        for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p.y - y) * (q.y - y) < 0) hit.push(p.clone().lerp(q, (y - p.y) / (q.y - p.y)));
        if (hit.length === 2) cut.push(...hit);
      }
    });
    return cut;
  }
  for (const [id, x] of [['hull-port', -0.25], ['hull-stbd', 0.25]]) {
    const ring = sliceOf(id, WATERLINE), rim = sliceOf(id, -0.03), lid = [], shape = pts => new THREE.BufferGeometry().setFromPoints(pts.map(v => parts[id].worldToLocal(v.clone())));
    if (!ring.length) continue;
    for (let i = 0; i < rim.length; i += 2) { const [p, q] = [rim[i], rim[i + 1]], [r, s] = [p, q].map(v => new THREE.Vector3(x, v.y, v.z)); lid.push(p, q, s, p, s, r); }   // from the hull's side in to its centreline
    const line = new THREE.LineSegments(shape(ring), lineMat), cover = new THREE.Mesh(shape(lid), lidMat); cover.userData.cap = true; cover.renderOrder = 2.5;
    for (const o of [line, cover]) { o.raycast = () => {}; parts[id].add(o); }
  }
  let floating = false, running = false, run = 0, clock = 0, rise = 0, laid = 0;
  const readout = document.querySelector('.bx-readout'), dry = readout.innerHTML;
  /* top right: the speed or the waterline while it floats, else the part that's picked, else the whole boat */
  function read() {
    const mm = selected && parts[selected] && parts[selected].userData.size_mm;
    readout.innerHTML = floating && running && wakeMap ? '<span class="label">At cruising speed</span><b>2.5&nbsp;knots, shown at half speed</b>'
      : floating ? '<span class="label">Design waterline</span><b>118&nbsp;mm of each hull under water</b>'
      : mm ? `<span class="label">${esc(PARTS[selected].title)}</span><b>${[mm.length, mm.beam, mm.height].map(Math.round).join('&nbsp;×&nbsp;')}&nbsp;mm</b>` : dry;
  }
  function setFloat(on) {
    floating = on; $('bx-float').setAttribute('aria-pressed', String(on));
    read();
    if (on) { setExplode(0); setCut('off'); water.visible = true; ground.visible = false; stopSpin(); goTo(running && wakeMap ? 'wake' : 'water'); }
    else { needs = true; if (aim && running && wakeMap) goTo(aim === 'wake' ? 'stern' : aim); }
  }
  function setRun(on) {
    running = on; $('bx-run').setAttribute('aria-pressed', String(on)); needs = true;
    read();
    if (on && (!floating || wakeMap) && explodeTarget < 0.02) { stopSpin(); goTo(floating ? 'wake' : 'stern'); } else if (!on && aim && floating && wakeMap) goTo(aim === 'wake' ? 'water' : aim);   // back to the boat, now there's no wake to show
  }
  $('bx-float').addEventListener('click', () => setFloat(!floating));
  $('bx-run').addEventListener('click', () => setRun(!running));
  if (!driveGltf) $('bx-run').hidden = true;

  scene3d = {
    redraw: () => { needs = true; },
    frame: follow,
    highlight: id => {
      if (edgesShown && edgeCache[edgesShown]) edgeCache[edgesShown].forEach(e => { e.visible = false; });
      edgesShown = id;
      if (id) edgesFor(id).forEach(e => { e.visible = true; });
      read(); needs = true;
    },
  };

  /* controls */
  controls.addEventListener('start', () => { stopSpin(); tween = chase = aim = null; });
  let down = null, hoverQueued = false;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 600;
    down = null;
    if (moved < 6 && quick) select(pickAt(e.clientX, e.clientY));
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      const id = e.buttons ? null : pickAt(e.clientX, e.clientY), r = stage.getBoundingClientRect();
      tip.hidden = !id;
      if (id) { tip.textContent = PARTS[id].title; tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`; }
      canvas.style.cursor = id ? 'pointer' : '';
    });
  });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
  document.querySelector('.bx-views').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) { stopSpin(); goTo(b.dataset.view); } });
  $('bx-explode').addEventListener('input', e => { stopSpin(); if (floating) setFloat(false); setExplode(Number(e.target.value) / 100); follow(); });
  $('bx-spin').addEventListener('click', () => { controls.autoRotate = !controls.autoRotate; $('bx-spin').setAttribute('aria-pressed', String(controls.autoRotate)); needs = true; });
  $('bx-reset').addEventListener('click', () => { setFloat(false); setRun(false); setExplode(0); setCut('off'); Object.keys(parts).forEach(id => setVisible(id, true)); select(null); goTo('iso'); });
  document.querySelector('.bx-seg').addEventListener('click', e => { const b = e.target.closest('button[data-cut]'); if (b) { stopSpin(); if (floating) setFloat(false); setCut(b.dataset.cut, true); } });
  $('bx-cut').addEventListener('input', e => { if (!cutAxis) return; sweep(false); const [lo, hi] = cutRange(cutAxis); setCutAt(lo + (hi - lo) * Number(e.target.value) / 1000); });
  $('bx-sweep').addEventListener('click', () => { stopSpin(); sweep(!sweeping); });

  /* Turn the drives by this much of a turn of the propeller. The belt and both pulleys go by the same count of teeth, 30 to a turn, so
     they always mesh. Right-handed: clockwise from behind drives the boat forward. */
  function spinDrives(turn) {
    const u = moving.uTravel; u.value = (u.value + turn * 30) % 600; moving.uBlur.value = turn * 30;
    const fade = THREE.MathUtils.smoothstep(turn, 0.02, 0.07);
    TRAIL.forEach((o, k) => { MATS[`trail${k}`].opacity = o * fade; });
    for (const p of props) { p.node.rotation.z = -u.value / 30 * Math.PI * 2; p.trail.visible = fade > 0.02; p.trail.children.forEach((c, k) => { c.rotation.z = turn * Math.PI * 2 * (k + 1) / (TRAIL.length + 1); }); }
  }

  /* loop: draw only when something changed */
  let last = performance.now(), seen = true, wet = 0;
  function frame(now) {
    if (!seen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let busy = false;
    if (running || run > 1e-3) {
      run += ((running ? 1 : 0) - run) * (1 - Math.exp(-dt * 2.2));
      if (!running && run < 1e-3) run = 0;
      spinDrives(Math.min(dt * (reduceMotion ? SPIN_CALM : SPIN) * run, 0.13));   // never over an eighth of a turn a frame, however slow the screen
      waterU.uFlow.value += dt * PACE * run * (reduceMotion ? SPIN_CALM / SPIN : 1); busy = true;
    }
    if (floating || wet > 1e-3) {
      wet += ((floating ? 1 : 0) - wet) * (1 - Math.exp(-dt * 5)); if (!floating && wet < 0.01) { wet = rise = waterU.uLane.value = 0; water.visible = false; ground.visible = true; }
      if (!reduceMotion) clock += dt;
      const going = floating && running && wakeMap ? 1 : 0;
      rise += (going - rise) * (1 - Math.exp(-dt * (going ? 1.6 : 1.1))); laid = rise < (going ? 0.01 : 0.06) ? 0 : reduceMotion ? 4.6 : Math.min(4.6, laid + dt * PACE * 1.25 * run);
      waterU.uRise.value = rise; waterU.uLaid.value = laid; waterU.uLane.value += (going - waterU.uLane.value) * (1 - Math.exp(-dt * 2.5));
      waterU.uT.value = clock; waterU.uOn.value = wet; lineMat.opacity = wet * (0.85 - 0.6 * rise);
      const k = reduceMotion ? 0 : wet;
      root.position.y = Math.sin(clock * 1.5) * 0.003 * k;
      root.rotation.set((Math.sin(clock * 1.1) * 0.006 + run * 0.008) * k, 0, Math.sin(clock * 0.9 + 1) * 0.007 * k);
      busy = busy || !reduceMotion || Math.abs((floating ? 1 : 0) - wet) > 1e-3;
    }
    if (Math.abs(explodeTarget - explode) > 1e-4) { explode += (explodeTarget - explode) * (1 - Math.exp(-dt * 9)); applyExplode(); busy = true; }
    else if (explode !== explodeTarget) { explode = explodeTarget; applyExplode(); }
    if (sweeping && cutAxis) { const [lo, hi] = cutRange(cutAxis); let at = -cutPlane.constant + dt * 0.12; if (at > hi) at = lo; setCutAt(at); busy = true; }
    busy = stepTween(now) || busy;
    if (chase) {
      const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 6); controls.target.lerp(chase.target, k); camera.position.lerp(chase.pos, k); busy = true;
      if (now > chase.until || camera.position.distanceTo(chase.pos) < 2e-4) chase = null;
    }
    if (controls.update()) busy = true;
    if (needs || busy) { renderer.render(scene, camera); needs = false; }
  }
  new IntersectionObserver(es => { const was = seen; seen = es[es.length - 1].isIntersecting; if (seen && !was) { last = performance.now(); needs = true; requestAnimationFrame(frame); } }).observe(stage);
  goTo('iso', true);
  /* get the hidden things ready as well (the water, the propellers' blur) and draw them once unseen, so their first showing doesn't stall */
  renderer.compileAsync(scene, camera).then(() => {
    if (run || floating) return;
    water.visible = true; props.forEach(p => { p.trail.visible = true; });
    renderer.render(scene, camera);
    water.visible = false; spinDrives(0); needs = true;
  }, () => {});
  if (selected) scene3d.highlight(selected);
  requestAnimationFrame(frame);
  $('bx-status').hidden = true;
  stage.classList.add('ready');
  const hashId = location.hash.slice(1);
  if (PARTS[hashId]) select(hashId);
}
