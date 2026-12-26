/* Boat page: fly over the V3 carrier board (section #model). media/v3-carrier.glb is exported from our KiCad layout;
   the stops are the same callouts as the flat picture above it. Their places come from media/v3-carrier-callouts.json:
   x and y are fractions of the board's outline seen from the top, and "boxes" are the parts themselves in mm, read off the
   layout by tools/callout_boxes.py. Their words come from the picture itself.
   three.js (pinned by the import map in boat.html) loads only when the section comes near the screen. */
const $ = (id) => document.getElementById(id);
const stage = $('bt-stage');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STAY = 5200;                                         // how long the tour waits at each stop, ms
const NEAREST = 0.1, FILL = 0.6;                           // the camera comes no closer than this (m), and further back for parts that would fill more of the view than this
const STEEP = { 'power-monitors': 2.1 };                   // flat parts behind tall ones, seen from higher up

if (stage) {
  const go = () => start().catch(() => { stage.classList.add('off'); $('bt-now').textContent = 'This browser can’t show the 3D board. The numbered picture above shows the same parts.'; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '600px 0px' });
    io.observe(stage);
  } else go();
}

async function start() {
  const [THREE, { OrbitControls }, { GLTFLoader }, { DRACOLoader }, { RoomEnvironment }, stops] = await Promise.all([
    import('three'), import('three/addons/controls/OrbitControls.js'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'),
    import('three/addons/environments/RoomEnvironment.js'), fetch('media/v3-carrier-callouts.json?v=ac3d75db').then(r => r.json())]);
  const canvas = $('bt-view'), list = $('bt-list'), pinBox = $('bt-pins');
  for (const s of stops) {
    const tip = $('tip-' + s.id);                          // the numbered picture's own words, so the two always say the same
    if (tip) s.detail = tip.textContent.slice(tip.firstElementChild.textContent.length).trim();
    s.detail = s.detail.replace(/\s*Only their header holes show here\./, '');   // true of the flat picture; the camera here goes round to the underside
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.004, 3);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, enableZoom: false, minDistance: 0.045, maxDistance: 0.6, autoRotate: !reduceMotion, autoRotateSpeed: 0.55 });
  canvas.style.touchAction = 'pan-y';                      // up and down scrolls the page; sideways turns the board

  /* the model */
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('media/v3-carrier.glb?v=42815dd5');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  /* the bare board is the widest flat piece; callouts are measured from its outline */
  const slab = new THREE.Box3(), b0 = new THREE.Box3(), s0 = new THREE.Vector3(); let widest = 0;
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (o.isInstancedMesh) return;
    b0.setFromObject(o).getSize(s0);
    if (s0.y < 0.0025 && s0.x * s0.z > widest) { widest = s0.x * s0.z; slab.copy(b0); }
  });
  if (!widest) slab.setFromObject(root);
  const mid = slab.getCenter(new THREE.Vector3()), W = slab.max.x - slab.min.x, H = slab.max.z - slab.min.z;
  scene.add(root);
  for (const [x, y, z, k] of [[-0.09, 0.2, -0.07, 2.4], [0.1, -0.2, 0.08, 1.1]]) {
    const sun = new THREE.DirectionalLight(0xffffff, k); sun.position.copy(mid).add(new THREE.Vector3(x, y, z)); sun.target.position.copy(mid);
    if (y > 0) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.0002; sun.shadow.radius = 5; const c = sun.shadow.camera; c.left = c.bottom = -0.09; c.right = c.top = 0.09; c.near = 0.05; c.far = 0.4; c.updateProjectionMatrix(); }
    scene.add(sun, sun.target);
  }

  /* each stop sits on top of its part: look down (or up, for the underside) and take the first thing hit */
  const ray = new THREE.Raycaster();
  for (const s of stops) {
    const x = slab.min.x + s.x * W, z = slab.min.z + s.y * H, up = s.side === 'bottom' ? -1 : 1;
    ray.set(new THREE.Vector3(x, mid.y + 0.08 * up, z), new THREE.Vector3(0, -up, 0));
    const hit = ray.intersectObject(root, true)[0];
    s.at = new THREE.Vector3(x, hit ? hit.point.y : mid.y, z); s.up = up;
  }

  /* the corners of every part a stop is about, in the groups that get one outline each. The layout gives a part's place and
     size; how tall it stands is measured off the model: the furthest point from the board inside its box */
  const boxes = [];
  for (const s of stops) s.groups = s.boxes.map(g => g.map(([x0, y0, x1, y1]) => {
    const b = { x0: slab.min.x + x0 / 1000, x1: slab.min.x + x1 / 1000, z0: slab.min.z + y0 / 1000, z1: slab.min.z + y1 / 1000, up: s.up, tall: 0 };
    boxes.push(b); return b;
  }));
  const m4 = new THREE.Matrix4(), p0 = new THREE.Vector3(), face = (up) => (up > 0 ? slab.max.y : slab.min.y);
  root.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      m4.copy(o.matrixWorld); if (o.isInstancedMesh) { const one = new THREE.Matrix4(); o.getMatrixAt(k, one); m4.multiply(one); }
      for (let i = 0; i < pos.count; i++) {
        p0.fromBufferAttribute(pos, i).applyMatrix4(m4);
        for (const b of boxes) if (p0.x > b.x0 && p0.x < b.x1 && p0.z > b.z0 && p0.z < b.z1) b.tall = Math.max(b.tall, (p0.y - face(b.up)) * b.up);
      }
    }
  });
  for (const s of stops) {
    s.groups = s.groups.map(g => g.flatMap(b => [b.x0, b.x1].flatMap(x => [b.z0, b.z1].flatMap(z => [0, b.tall].map(h => new THREE.Vector3(x, face(b.up) + h * b.up, z))))));
    s.middle = new THREE.Box3().setFromPoints(s.groups.flat()).getCenter(new THREE.Vector3());
  }

  /* ---------- camera ---------- */
  const corners = [];
  for (const x of [slab.min.x, slab.max.x]) for (const z of [slab.min.z, slab.max.z]) for (const y of [mid.y - 0.008, mid.y + 0.014]) corners.push(new THREE.Vector3(x, y, z));
  const cam = new THREE.PerspectiveCamera(), q = new THREE.Vector3();
  const fit = (pts, target, dir, share) => {               // how far back to stand for these points to fill this share of the view
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = 0.01; cam.far = 5; cam.updateProjectionMatrix();
    let lo = 0.05, hi = 2;
    for (let k = 0; k < 24; k++) {
      const d = (lo + hi) / 2; cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld();
      const m = Math.max(...pts.map(c => { q.copy(c).project(cam); return Math.max(Math.abs(q.x), Math.abs(q.y)); }));
      if (m <= share) hi = d; else lo = d;
    }
    return hi;
  };
  const whole = (up) => {                                  // the whole board, fitted to the stage
    const dir = new THREE.Vector3(up > 0 ? -0.42 : 0.3, 0.86 * up, 0.72).normalize();
    return { pos: mid.clone().addScaledVector(dir, fit(corners, mid, dir, 0.86)), target: mid.clone() };
  };
  const close = (s) => {                                   // one stop's parts, from the front and a little to one side
    const dir = new THREE.Vector3((s.x - 0.5) * -0.5, (STEEP[s.id] || 0.86) * s.up, 0.7).normalize(), target = s.middle.clone().lerp(mid, 0.06), all = s.groups.flat();
    return { pos: target.clone().addScaledVector(dir, Math.max(NEAREST * Math.max(1, 1.25 / camera.aspect), fit(all, target, dir, FILL))), target };
  };
  let tween = null, needs = true;
  const fly = (to, now) => {
    tween = { from: camera.position.clone().sub(controls.target), to: to.pos.clone().sub(to.target), fromT: controls.target.clone(), toT: to.target, t0: performance.now(), dur: now || reduceMotion ? 0 : 1250 };
  };
  const step = (now) => {
    if (!tween) return false;
    const k = tween.dur ? Math.min(1, (now - tween.t0) / tween.dur) : 1, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const a = tween.from, b = tween.to, la = a.length(), lb = b.length(), arc = 1 + Math.sin(Math.PI * k) * 0.16 * (tween.fromT.distanceTo(tween.toT) > 0.01 ? 1 : 0);
    const d = a.clone().normalize().lerp(b.clone().normalize(), e);
    if (d.lengthSq() < 0.02) d.x += 0.2;                   // straight over the edge when it flips to the underside
    controls.target.lerpVectors(tween.fromT, tween.toT, e);
    camera.position.copy(controls.target).addScaledVector(d.normalize(), (la + (lb - la) * e) * arc);
    if (k >= 1) tween = null;
    return true;
  };

  /* ---------- the stops ---------- */
  let at = -1, under = false, timer = 0, touring = false;
  list.innerHTML = stops.map((s, i) => `<li><button type="button" data-i="${i}"><b>${i + 1}</b><span>${esc(s.label)}</span></button><div><p>${esc(s.detail)}</p></div></li>`).join('');
  pinBox.innerHTML = stops.map((s, i) => `<button type="button" data-i="${i}" aria-label="${i + 1}: ${esc(s.label)}">${i + 1}</button>`).join('');
  const rows = [...list.children], pins = [...pinBox.children], now = $('bt-now');
  const marks = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); marks.setAttribute('class', 'bt-marks'); marks.setAttribute('aria-hidden', 'true'); pinBox.before(marks);
  /* room for the longest description, so nothing below moves when one opens */
  const reserve = () => { list.style.minHeight = ''; if (!list.offsetParent) return; const open = rows.find(r => r.classList.contains('on')); open?.classList.remove('on');
    list.style.minHeight = `${Math.ceil(rows.reduce((h, r) => h + r.firstElementChild.offsetHeight + 1, 1) + Math.max(...rows.map(r => r.querySelector('p').scrollHeight)))}px`; open?.classList.add('on'); };
  const show = (i, instant) => {
    at = i; controls.autoRotate = false;
    rows.forEach((r, k) => { r.classList.toggle('on', k === i); r.firstElementChild.setAttribute('aria-current', String(k === i)); });
    pins.forEach((p, k) => p.classList.toggle('on', k === i));
    stage.classList.toggle('near', i >= 0);
    if (i < 0) { now.innerHTML = '<strong>The whole board</strong>Tap a number to fly there, or play the tour.'; fly(whole(under ? -1 : 1), instant); }
    else {
      const s = stops[i]; under = s.up < 0;
      now.innerHTML = `<strong>${i + 1}. ${esc(s.label)}</strong>${esc(s.detail)}`;
      fly(close(s), instant);
    }
    marks.innerHTML = i < 0 ? '' : stops[i].groups.map(() => '<path class="under" pathLength="1"/><path pathLength="1"/>').join('');
    $('bt-flip').textContent = under ? 'Top side' : 'Underside';
    needs = true;
  };
  const tour = (on) => {
    touring = on; clearTimeout(timer);
    $('bt-play').setAttribute('aria-pressed', String(on)); $('bt-play').querySelector('span').textContent = on ? 'Pause the tour' : 'Play the tour';
    if (on) { const next = () => { if (at + 1 >= stops.length) { show(-1); return tour(false); } show(at + 1); timer = setTimeout(next, STAY); }; next(); }
  };
  const pick = (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; tour(false); const i = +b.dataset.i; show(i === at ? -1 : i); };
  list.addEventListener('click', pick); pinBox.addEventListener('click', pick);
  $('bt-prev').addEventListener('click', () => { tour(false); show(at <= 0 ? stops.length - 1 : at - 1); });
  $('bt-next').addEventListener('click', () => { tour(false); show((at + 1) % stops.length); });
  $('bt-play').addEventListener('click', () => { if (!touring && at === stops.length - 1) at = -1; tour(!touring); });
  $('bt-flip').addEventListener('click', () => { tour(false); under = !under; show(-1); });
  $('bt-whole').addEventListener('click', () => { tour(false); under = false; show(-1); });
  controls.addEventListener('start', () => { tween = null; controls.autoRotate = false; tour(false); });

  /* ---------- loop: draws only while something moves and the board is on screen ---------- */
  const size = () => { reserve(); const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); fly(at < 0 ? whole(under ? -1 : 1) : close(stops[at]), true); needs = true; };
  const v = new THREE.Vector3();
  /* a line drawn round some points on the screen, r px clear of them, with rounded corners. It starts at the top left, where the number sits */
  const lasso = (pts, r) => {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    let h = [...half(pts), ...half(pts.slice().reverse())];                // their hull, clockwise on the screen
    const first = h.reduce((m, p, i) => (p[0] + p[1] < h[m][0] + h[m][1] ? i : m), 0);
    h = [...h.slice(first), ...h.slice(0, first)];
    const tag = [h[0][0] - r * Math.SQRT1_2, h[0][1] - r * Math.SQRT1_2], n = (k) => k.toFixed(1), arc = (p) => `A${r} ${r} 0 0 1 ${n(p[0])} ${n(p[1])}`;
    let d = `M${n(tag[0])} ${n(tag[1])}`;
    h.forEach((a, i) => { const b = h[(i + 1) % h.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / len * r, oy = -(b[0] - a[0]) / len * r; d += `${arc([a[0] + ox, a[1] + oy])}L${n(b[0] + ox)} ${n(b[1] + oy)}`; });
    return { d: `${d}${arc(tag)}Z`, tag };
  };
  const place = () => {
    const w = stage.clientWidth, h = stage.clientHeight, side = camera.position.y > mid.y ? 1 : -1;
    const spot = (p) => { v.copy(p).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    let tag = null;
    if (at >= 0) stops[at].groups.forEach((g, i) => {
      const line = lasso(g.map(spot), Math.min(13, w / 45)); tag = tag || line.tag;
      marks.children[i * 2].setAttribute('d', line.d); marks.children[i * 2 + 1].setAttribute('d', line.d);
    });
    marks.classList.toggle('away', at >= 0 && stops[at].up !== side);
    stops.forEach((s, i) => {
      const [x, y] = i === at ? tag : spot(s.at), on = s.up === side && x > w * 0.01 && x < w * 0.99 && y > h * 0.02 && y < h * 0.98;
      pins[i].style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;       // not "transform": shrinking a number would move it as well
      pins[i].classList.toggle('away', !on); pins[i].tabIndex = on ? 0 : -1;
    });
  };
  let seen = true, last = performance.now();
  function frame(t) {
    if (!seen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    let moving = step(t);
    if (controls.update(dt)) moving = true;
    if (moving || needs) { needs = false; renderer.render(scene, camera); place(); }
  }
  new ResizeObserver(size).observe(stage);
  size(); show(-1, true); controls.autoRotate = !reduceMotion;
  renderer.shadowMap.needsUpdate = true;
  new IntersectionObserver((es) => { const was = seen; seen = es[es.length - 1].isIntersecting; if (!seen) tour(false); if (seen && !was) { last = performance.now(); needs = true; requestAnimationFrame(frame); } }).observe(stage);
  requestAnimationFrame(frame);
  stage.classList.add('ready');
  draco.dispose();
}
