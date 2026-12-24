/* Boat page: fly over the V3 carrier board (section #model). media/v3-carrier.glb is exported from our KiCad layout;
   the stops are the same callouts as the flat picture above it: their places come from media/v3-carrier-callouts.json,
   whose x and y are fractions of the board's outline seen from the top, and their words from the picture itself.
   three.js (pinned by the import map in boat.html) loads only when the section comes near the screen. */
const $ = (id) => document.getElementById(id);
const stage = $('bt-stage');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STAY = 5200;                                         // how long the tour waits at each stop, ms
const WIDE = { picos: 1.75, pi5: 1.45, 'power-in': 1.25 }; // bigger parts, seen from further back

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
    import('three/addons/environments/RoomEnvironment.js'), fetch('media/v3-carrier-callouts.json?v=3c12ca85').then(r => r.json())]);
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
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('media/v3-carrier.glb?v=55f6283e');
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

  /* a ring round the part the camera is on */
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.0068, 0.0074, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FF4A60', side: THREE.DoubleSide, transparent: true, opacity: 0, depthTest: false }));
  ring.renderOrder = 5; scene.add(ring);

  /* ---------- camera ---------- */
  const corners = [];
  for (const x of [slab.min.x, slab.max.x]) for (const z of [slab.min.z, slab.max.z]) for (const y of [mid.y - 0.008, mid.y + 0.014]) corners.push(new THREE.Vector3(x, y, z));
  const cam = new THREE.PerspectiveCamera(), q = new THREE.Vector3();
  const whole = (up) => {                                  // the whole board, fitted to the stage
    const dir = new THREE.Vector3(up > 0 ? -0.42 : 0.3, 0.86 * up, 0.72).normalize();
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = 0.01; cam.far = 5; cam.updateProjectionMatrix();
    let lo = 0.1, hi = 2;
    for (let k = 0; k < 24; k++) {
      const d = (lo + hi) / 2; cam.position.copy(mid).addScaledVector(dir, d); cam.lookAt(mid); cam.updateMatrixWorld();
      const m = Math.max(...corners.map(c => { q.copy(c).project(cam); return Math.max(Math.abs(q.x), Math.abs(q.y)); }));
      if (m <= 0.86) hi = d; else lo = d;
    }
    return { pos: mid.clone().addScaledVector(dir, hi), target: mid.clone() };
  };
  const close = (s) => {                                   // one part, from the front and a little to one side
    const side = (s.x - 0.5) * -0.5, dir = new THREE.Vector3(side, 0.86 * s.up, 0.7).normalize();
    const wide = WIDE[s.id] || 1, target = s.at.clone().lerp(mid, wide > 1.6 ? 0.22 : 0.06);
    return { pos: target.clone().addScaledVector(dir, 0.1 * wide * Math.max(1, 1.25 / camera.aspect)), target };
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
  /* room for the longest description, so nothing below moves when one opens */
  const reserve = () => { list.style.minHeight = ''; if (!list.offsetParent) return; const open = rows.find(r => r.classList.contains('on')); open?.classList.remove('on');
    list.style.minHeight = `${Math.ceil(rows.reduce((h, r) => h + r.firstElementChild.offsetHeight + 1, 1) + Math.max(...rows.map(r => r.querySelector('p').scrollHeight)))}px`; open?.classList.add('on'); };
  const show = (i, instant) => {
    at = i; controls.autoRotate = false;
    rows.forEach((r, k) => { r.classList.toggle('on', k === i); r.firstElementChild.setAttribute('aria-current', String(k === i)); });
    pins.forEach((p, k) => p.classList.toggle('on', k === i));
    stage.classList.toggle('near', i >= 0);
    if (i < 0) { now.innerHTML = '<strong>The whole board</strong>Tap a number to fly there, or play the tour.'; fly(whole(under ? -1 : 1), instant); ring.material.opacity = 0; }
    else {
      const s = stops[i]; under = s.up < 0;
      now.innerHTML = `<strong>${i + 1}. ${esc(s.label)}</strong>${esc(s.detail)}`;
      ring.position.copy(s.at).y += 0.0006 * s.up; fly(close(s), instant);
    }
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
  const place = () => {
    const w = stage.clientWidth, h = stage.clientHeight, side = camera.position.y > mid.y ? 1 : -1;
    stops.forEach((s, i) => {
      v.copy(s.at).project(camera);
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h, on = s.up === side && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.96;
      pins[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; pins[i].classList.toggle('away', !on); pins[i].tabIndex = on ? 0 : -1;
    });
  };
  let seen = true, last = performance.now(), glow = 0;
  function frame(t) {
    if (!seen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    let moving = step(t);
    if (controls.update(dt)) moving = true;
    const want = at >= 0 && !tween && (WIDE[stops[at].id] || 1) < 1.6 ? 1 : 0;   // no ring where the part fills the view
    if (Math.abs(want - glow) > 0.005) { glow += (want - glow) * (1 - Math.exp(-dt * 7)); ring.material.opacity = glow * 0.95; ring.scale.setScalar(1 + (1 - glow) * 0.7); moving = true; }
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
