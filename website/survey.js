/* Home page: run a survey (section #try). A made-up pond with a hidden bottom. Tap the water and the boat drives there,
   reading depth and temperature as it goes, and the map appears under it. The boat is the team's V3 model
   (media/boat-lite.glb, from tools/make_models.py), drawn larger than life so it can be seen.
   three.js (pinned by the import map in index.html) loads only when the section comes near the screen. */

/* ---------- the pond (metres; +x east, +z south, y up) ---------- */
const HALF_L = 60, HALF_W = 35, GROUND = [196, 130];       // the pond's half sizes, and the ground drawn around it
const RELIEF = 2.3;                                        // depths and banks are drawn this much taller
const START = { x: -49, z: -1.5, heading: Math.PI / 2 };   // heading 0 is north (-z), clockwise
const DEMO = [[-29, 7], [-9, -7], [12, 9], [31, -9]];      // the short route it drives by itself the first time it's seen
const SWATH = 7.2;                                         // how wide a strip one pass maps
const SPEED = 1.29, FASTER = 11, FASTER_WHOLE = 16;        // 2.5 knots, our planned cruise, sped up (more so for the whole pond; the note on the page says both)
const BOAT_SCALE = 12;
const WATERLINE = -0.13;                                   // the design waterline, from the top of the hulls (118 mm draft)
const DEPTH_MAX = 5, TEMP = [13, 20];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hump = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
const rough = (x, z) => Math.sin(x * 0.31 + 1.3 * Math.sin(z * 0.17)) * Math.cos(z * 0.27 - 0.8 * Math.cos(x * 0.13)) * 0.6 + Math.sin(x * 0.71 - z * 0.53) * 0.25;
const shore = (th) => 1 + 0.11 * Math.sin(2 * th + 0.6) + 0.075 * Math.sin(3 * th - 1.1) + 0.045 * Math.sin(5 * th + 2);
const inside = (x, z) => 1 - Math.hypot(x / HALF_L, z / HALF_W) / shore(Math.atan2(z / HALF_W, x / HALF_L));   // > 0 in the water, 0 at the shore
const depthAt = (x, z) => {
  const t = inside(x, z);
  if (t <= 0) return 0;
  const d = 3 * (1 - Math.exp(-3.4 * t)) + 2.5 * hump(x, z, 19, -10, 8) + 1.2 * hump(x, z, -27, 5, 10) - 1.7 * hump(x, z, -3, 6, 7) - 0.8 * hump(x, z, 38, 9, 9) + 0.2 * rough(x, z);
  return Math.max(0.05, d) * smooth(0, 0.15, t);
};
const tempAt = (x, z) => Math.min(TEMP[1], Math.max(TEMP[0], 16.4 + 3.1 * Math.exp(-0.75 * depthAt(x, z)) - 3.4 * hump(x, z, 33, 6, 10) + 0.8 * hump(x, z, -40, 0, 12) + 0.25 * rough(z, x)));
const bankAt = (x, z) => { const t = inside(x, z); return 6 * (1 - Math.exp(1.7 * Math.min(0, t))) + 0.7 * rough(x * 0.6, z * 0.6) * smooth(0, -0.4, t); };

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

async function start() {
  const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/environments/RoomEnvironment.js')]);
  const canvas = $('sv-view'), pinBox = $('sv-pins');
  const small = Math.min(innerWidth, innerHeight) < 700;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const NIGHT = new THREE.Color('#0D2E44');                // the section's own background, so the ground has no edge
  const scene = new THREE.Scene();
  scene.background = NIGHT;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-40, 70, -30);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 900);

  /* the pond's shape, depth and temperature, baked once into a texture the shaders read */
  const FW = 392, FH = 260, half = THREE.DataUtils.toHalfFloat, field = new Uint16Array(FW * FH * 4);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
    const x = ((i + 0.5) / FW - 0.5) * GROUND[0], z = (0.5 - (j + 0.5) / FH) * GROUND[1], t = inside(x, z), k = (j * FW + i) * 4;
    field[k] = half(t > 0 ? -depthAt(x, z) : bankAt(x, z));
    field[k + 1] = half((tempAt(x, z) - TEMP[0]) / (TEMP[1] - TEMP[0]));
    field[k + 2] = half(t);
    field[k + 3] = half(1);
  }
  const fieldTex = new THREE.DataTexture(field, FW, FH, THREE.RGBAFormat, THREE.HalfFloatType);
  fieldTex.minFilter = fieldTex.magFilter = THREE.LinearFilter; fieldTex.needsUpdate = true;

  /* where the boat has been: white is mapped */
  const seen = document.createElement('canvas'); seen.width = 784; seen.height = 520;
  const pen = seen.getContext('2d'), PX = seen.width / GROUND[0];
  const seenTex = new THREE.CanvasTexture(seen); seenTex.minFilter = THREE.LinearFilter; seenTex.generateMipmaps = false;
  const wipe = () => { pen.globalCompositeOperation = 'source-over'; pen.fillStyle = '#000'; pen.fillRect(0, 0, seen.width, seen.height); pen.globalCompositeOperation = 'lighten'; seenTex.needsUpdate = true; };
  const mapHere = (x, z) => {
    const cx = (x + GROUND[0] / 2) * PX, cy = (z + GROUND[1] / 2) * PX, r = SWATH * PX, g = pen.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#000');
    pen.fillStyle = g; pen.fillRect(cx - r, cy - r, r * 2, r * 2); seenTex.needsUpdate = true;
  };

  const WAKES = small ? 9 : 14;
  const uniforms = {
    uField: { value: fieldTex }, uSeen: { value: seenTex }, uTexel: { value: new THREE.Vector2(1 / FW, 1 / FH) }, uTime: { value: 0 }, uLayer: { value: 0 }, uDone: { value: 0 },
    uNight: { value: NIGHT }, uBoat: { value: new THREE.Vector4(START.x, START.z, 0, 0) }, uWake: { value: Array.from({ length: WAKES }, () => new THREE.Vector4(0, 0, -99, 0)) },
  };
  const VERT = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

  /* the ground: dark and dotted until it's been read, then coloured by depth or temperature with a line every half metre */
  const groundGeo = new THREE.PlaneGeometry(GROUND[0], GROUND[1], small ? 170 : 260, small ? 112 : 172).rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, (inside(x, z) > 0 ? -depthAt(x, z) : bankAt(x, z)) * RELIEF); }
  const col = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };
  scene.add(new THREE.Mesh(groundGeo, new THREE.ShaderMaterial({ uniforms, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 30, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv; varying vec3 vP;
    uniform sampler2D uField, uSeen; uniform vec2 uTexel; uniform float uTime, uLayer, uDone; uniform vec3 uNight; uniform vec4 uBoat;
    vec3 ramp(float x, vec3 a, vec3 b, vec3 c, vec3 d) { x = clamp(x, 0., 1.) * 3.; return x < 1. ? mix(a, b, x) : x < 2. ? mix(b, c, x - 1.) : mix(c, d, x - 2.); }
    float iso(float v, float w) { float f = abs(fract(v - .5) - .5) / max(fwidth(v), 1e-4); return 1. - smoothstep(w, w + 1., f); }
    void main() {
      vec4 F = texture2D(uField, vUv);
      float e = F.r, t = F.b;
      vec2 s = vec2(texture2D(uField, vUv + vec2(uTexel.x, 0.)).r - texture2D(uField, vUv - vec2(uTexel.x, 0.)).r, texture2D(uField, vUv + vec2(0., uTexel.y)).r - texture2D(uField, vUv - vec2(0., uTexel.y)).r);
      float light = .74 + .52 * max(dot(normalize(vec3(-s.x * 2.1, 1., s.y * 2.1)), normalize(vec3(-.62, .62, -.48))), 0.);
      float rim = smoothstep(0., .16, min(min(vUv.x, 1. - vUv.x) * 1.5, min(vUv.y, 1. - vUv.y)));
      vec3 land = uNight * (1. + .5 * (light - 1.05)) + ${col('#7FB6D2')} * iso(e * .8, .1) * .13;
      land = mix(uNight, land, rim);
      float d = -e, know = max(smoothstep(.16, .62, texture2D(uSeen, vUv).r), uDone);
      vec2 cell = fract(vP.xz / 3.2) - .5;
      vec3 dark = ${col('#06192A')} + ${col('#6FB4D6')} * (1. - smoothstep(.05, .08, length(cell))) * .3;
      vec3 deep = ramp(d / ${DEPTH_MAX.toFixed(1)}, ${col('#FFEBC0')}, ${col('#63DCC2')}, ${col('#1F96EA')}, ${col('#4A35D6')});
      vec3 warm = ramp(F.g, ${col('#2F62D8')}, ${col('#4FC6C9')}, ${col('#FFD873')}, ${col('#F0513F')});
      vec3 map = mix(deep, warm, uLayer) * light;
      float lines = mix(max(iso(d * 2., .15) * .3, iso(d, .55) * .55), iso(F.g * 7., .4) * .5, uLayer);
      map = mix(map, vec3(1.), lines);
      vec3 water = mix(dark, map, know);
      float q = texture2D(uSeen, vUv).r; water += ${col('#8FE0FF')} * smoothstep(.02, .2, q) * (1. - smoothstep(.2, .62, q)) * .3 * (1. - uDone);
      float r = length(vP.xz - uBoat.xy), ping = fract(uTime * .8);
      water += ${col('#BFEFFF')} * (1. - smoothstep(0., .5, abs(r - ping * ${SWATH.toFixed(1)}))) * (1. - ping) * uBoat.z * .8;
      gl_FragColor = vec4(mix(land, water, smoothstep(-.002, .002, t)), 1.);
      #include <colorspace_fragment>
    }` })));

  /* the water: nearly clear where the bottom is known, dark where it isn't; ripples, and rings that spread from the boat */
  const water = new THREE.Mesh(new THREE.PlaneGeometry(GROUND[0], GROUND[1]).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv; varying vec3 vP;
    uniform sampler2D uField, uSeen; uniform float uTime, uDone; uniform vec4 uWake[${WAKES}];
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
    float swell(vec2 p) { return noise(p * .5 + vec2(uTime * .32, uTime * .18)) + .55 * noise(p * 1.25 - vec2(uTime * .42, -uTime * .3)) + .3 * noise(p * 2.9 + vec2(-uTime * .5, uTime * .7)); }
    void main() {
      float t = texture2D(uField, vUv).b;
      if (t < -.012) discard;
      vec2 p = vP.xz; float h0 = swell(p), foam = 0.;
      vec2 g = vec2(swell(p + vec2(.3, 0.)) - h0, swell(p + vec2(0., .3)) - h0) * .34;
      for (int i = 0; i < ${WAKES}; i++) {
        float age = uTime - uWake[i].z; if (age < 0. || age > 4.5) continue;
        vec2 q = p - uWake[i].xy; float r = length(q) + 1e-3, x = r - age * 3.4;
        g += q / r * cos(x * 1.9) * exp(-x * x * .16) * exp(-age * .8) * uWake[i].w * .16;
        foam += exp(-r * r / (1.6 + age * 3.2)) * exp(-age * 1.05) * uWake[i].w;
      }
      vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(cameraPosition - vP), h = normalize(v + normalize(vec3(-.5, .75, -.42)));
      float edge = pow(1. - max(dot(n, v), 0.), 3.), glint = pow(max(dot(n, h), 0.), 420.) * .9;
      vec3 e0 = normalize(cameraPosition - vP); vec2 below = e0.xz / max(e0.y, .2) * max(-texture2D(uField, vUv).r, 0.) * ${RELIEF.toFixed(1)};
      float know = max(smoothstep(.16, .62, texture2D(uSeen, vUv + vec2(-below.x, below.y) / vec2(${GROUND[0].toFixed(1)}, ${GROUND[1].toFixed(1)})).r), uDone);
      float shine = clamp((g.x * .5 - g.y) * 1.5, -.5, .5);
      vec3 c = mix(${col('#0B2D45')}, ${col('#BFE3F0')}, clamp(edge * .7 + max(shine, 0.) * .5, 0., 1.));
      float a = mix(.3, .03, know) + edge * .22 + abs(shine) * .22 + glint;
      foam = min(foam * (.55 + .7 * noise(p * 1.7 + uTime * .4)), 1.) * .42;
      c = mix(c, ${col('#EAF6FB')}, foam); a = max(a, foam);
      float line = 1. - smoothstep(.7, 1.9, abs(t) / max(fwidth(t), 1e-5));
      c = mix(c, ${col('#DDEFF7')}, line); a = max(a * smoothstep(-.001, .001, t), line * .85);
      gl_FragColor = vec4(c + glint, clamp(a, 0., 1.));
      #include <colorspace_fragment>
    }` }));
  water.renderOrder = 2;
  scene.add(water);

  /* the route still to drive: a dashed ribbon on the water */
  const MAX_WP = 40, ribbon = new THREE.BufferGeometry(), rp = new Float32Array(MAX_WP * 6 * 3), rl = new Float32Array(MAX_WP * 6);
  ribbon.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); ribbon.setAttribute('along', new THREE.BufferAttribute(rl, 1).setUsage(THREE.DynamicDrawUsage));
  const routeMesh = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float a; void main() { if (fract(a / 2.6) > .58) discard; gl_FragColor = vec4(${col('#FF5A6E')}, .95);\n#include <colorspace_fragment>\n}` }));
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
  const gltf = await new GLTFLoader().loadAsync('media/boat-lite.glb?v=64e04645');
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
  body.scale.setScalar(BOAT_SCALE);
  body.position.y = -WATERLINE * BOAT_SCALE;

  /* ---------- the survey ---------- */
  const cells = [], CELL = 2;
  for (let z = -HALF_W * 1.25; z < HALF_W * 1.25; z += CELL) for (let x = -HALF_L * 1.25; x < HALF_L * 1.25; x += CELL) if (inside(x, z) > 0.02) cells.push({ x, z, on: false });
  let deepest = { d: 0 }; for (const c of cells) { const d = depthAt(c.x, c.z); if (d > deepest.d) deepest = { x: c.x, z: c.z, d }; }
  const S = { x: 0, z: 0, heading: 0, speed: 0, route: [], mapped: 0, metres: 0, readings: 0, deep: null, touched: false, whole: false, told: false };
  const readAt = (x, z) => {
    mapHere(x, z);
    for (const c of cells) if (!c.on && (c.x - x) ** 2 + (c.z - z) ** 2 < (SWATH * 0.8) ** 2) { c.on = true; S.mapped++; }
    const d = depthAt(x, z);
    if (!S.deep || d > S.deep.d) S.deep = { x, z, d };
  };
  const place = (o) => { Object.assign(S, o, { speed: 0 }); boat.position.set(S.x, 0, S.z); boat.rotation.y = -S.heading; };

  const pins = [];
  const drawPins = () => {
    while (pins.length < S.route.length) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sv-pin'; pinBox.appendChild(b); pins.push(b); b.addEventListener('click', () => { S.route.splice(pins.indexOf(b), 1); drawPins(); }); }
    pins.forEach((b, i) => { b.hidden = i >= S.route.length || S.whole; b.textContent = i + 1; b.setAttribute('aria-label', `Remove waypoint ${i + 1}`); });
  };
  const flag = $('sv-deep');

  const lanes = () => {                                    // back and forth along the pond, one swath apart
    const out = [], gap = SWATH * 1.56; let flip = S.x > 0;
    const from = S.z < 0 ? -1 : 1;
    for (let z = from * (HALF_W - 5); from * z > -(HALF_W + 2); z -= from * gap) {
      let a = null, b = null;
      for (let x = -HALF_L * 1.2; x <= HALF_L * 1.2; x += 1) if (inside(x, z) > 0.1) { a = a ?? x; b = x; }
      if (a === null || b - a < 6) continue;
      out.push(...(flip ? [[b, z], [a, z]] : [[a, z], [b, z]])); flip = !flip;
    }
    return out;
  };
  const nextGap = () => {                                  // the nearest strip the lanes missed, from just off the shore
    let best = null, near = 1e9;
    for (const c of cells) if (!c.on) { const d = (c.x - S.x) ** 2 + (c.z - S.z) ** 2; if (d < near) { near = d; best = c; } }
    if (!best) return null;
    S.gap = best;
    let { x, z } = best;
    for (let i = 0; i < 40 && inside(x, z) < 0.085; i++) { x *= 0.985; z *= 0.985; }
    return [x, z];
  };
  const say = (t) => { $('sv-status').textContent = t; };
  const HOW = 'Tap the water and the boat drives there.';
  const begin = () => { if (!S.touched) { S.touched = true; S.route.length = 0; } };
  const reset = () => {
    wipe(); cells.forEach(c => { c.on = false; });
    Object.assign(S, { route: [], mapped: 0, metres: 0, readings: 0, deep: null, touched: true, whole: false, told: false, gaps: 0, gap: null, last: null });
    place(START); uniforms.uDone.value = 0; readAt(S.x, S.z); drawPins(); say(HOW); uniforms.uWake.value.forEach(w => { w.z = -99; }); needs = true;
  };
  const duration = (s) => (s < 90 ? `${Math.round(s)} seconds` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`);

  /* ---------- camera ---------- */
  const rim = Array.from({ length: 72 }, (_, i) => { const th = i / 72 * Math.PI * 2; return new THREE.Vector3(Math.cos(th) * HALF_L * shore(th), 0, Math.sin(th) * HALF_W * shore(th)); });
  let tall = false, top = 0, topGoal = 0, drift = 0;
  const q = new THREE.Vector3(), target = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3();
  const frameShot = () => {                                // fit the shoreline into the part of the stage the words don't cover
    const w = stage.clientWidth, h = stage.clientHeight, cs = getComputedStyle(stage), num = (n) => parseFloat(cs.getPropertyValue(n)), pad = (n) => THREE.MathUtils.lerp(num(n) || 0, num(n + '-map') || num(n) || 0, top);
    const L = pad('--sv-l') / w, R = pad('--sv-r') / w, T = pad('--sv-t') / h, B = pad('--sv-b') / h;
    const cx = L - R, cy = B - T, rw = 1 - L - R, rh = 1 - T - B;
    const lift = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(tall ? 52 : 37, 89.5, top)), turn = (tall ? Math.PI / 2 : 0) + drift * (1 - top);
    dir.set(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
    target.set(0, 0, 0); let dist = 260;
    for (let k = 0; k < 7; k++) {
      camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target); camera.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of rim) { q.copy(p).project(camera); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      target.addScaledVector(right, ((x0 + x1) / 2 - cx) * halfH * camera.aspect).addScaledVector(up, ((y0 + y1) / 2 - cy) * halfH);
      dist *= Math.max((x1 - x0) / 2 / rw, (y1 - y0) / 2 / rh);
    }
    camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target); camera.updateMatrixWorld();
  };
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; tall = w / h < 0.95; camera.updateProjectionMatrix(); frameShot(); needs = true;
  };
  const toScreen = (x, z, el) => { q.set(x, 0, z).project(camera); el.style.transform = `translate(${((q.x + 1) / 2 * stage.clientWidth).toFixed(1)}px, ${((1 - q.y) / 2 * stage.clientHeight).toFixed(1)}px) translate(-50%, -50%)`; };

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) && inside(hit.x, hit.z) > 0.055 ? [hit.x, hit.z] : null;
  };
  let press = null;
  canvas.addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 9) return;
    const p = pick(e);
    if (!p) return;
    begin();
    if (S.whole) { S.route.length = 0; S.whole = false; S.gap = null; }
    if (S.route.length >= 12) return say('That’s 12 stops. Let the boat reach a few, then add more.');
    S.route.push(p); drawPins();
    say(S.route.length > 1 ? `${S.route.length} stops to go. Tap a number to remove it.` : 'On its way. Tap again to add the next stop.');
  });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { canvas.style.cursor = pick(e) ? 'crosshair' : 'default'; if (!reduceMotion) driftGoal = ((e.clientX / innerWidth) - 0.5) * -0.1; } });
  const press1 = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(on(b))));
  document.querySelectorAll('[data-sv-layer]').forEach(b => b.addEventListener('click', () => { layerGoal = b.dataset.svLayer === 'temp' ? 1 : 0; press1('[data-sv-layer]', x => x === b); stage.closest('.survey').dataset.layer = b.dataset.svLayer; needs = true; }));
  document.querySelectorAll('[data-sv-view]').forEach(b => b.addEventListener('click', () => { topGoal = b.dataset.svView === 'map' ? 1 : 0; press1('[data-sv-view]', x => x === b); }));
  $('sv-all').addEventListener('click', () => { if (S.told) reset(); begin(); S.whole = true; S.gaps = 0; S.route = lanes(); drawPins(); S.told = false; say('Driving back and forth until the whole pond is mapped.'); });
  $('sv-reset').addEventListener('click', reset);

  /* ---------- loop ---------- */
  let needs = true, layerGoal = 0, driftGoal = 0, visible = false, last = performance.now(), clock = 0, wakeAt = 0, wakeN = 0, readAtM = 0, hudAt = 0, started = false;
  const turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const drive = (dt) => {
    const wp = S.route[0];
    if (!wp) { S.speed += (0 - S.speed) * (1 - Math.exp(-dt * 2.4)); if (S.speed < 0.05) { S.speed = 0; return; } }
    else {
      /* steer for a point a little way ahead on the line between the two stops, so it holds its lane after a turn */
      if (S.leg !== wp) { S.from = S.last || [S.x, S.z]; S.leg = wp; S.last = null; }
      const lx = wp[0] - S.from[0], lz = wp[1] - S.from[1], len = Math.hypot(lx, lz) || 1;
      const t = Math.min(1, Math.max(0, ((S.x - S.from[0]) * lx + (S.z - S.from[1]) * lz) / (len * len)) + 8.5 / len);
      const dist = Math.hypot(wp[0] - S.x, wp[1] - S.z), err = turnTo(Math.atan2(S.from[0] + lx * t - S.x, -(S.from[1] + lz * t - S.z)) - S.heading);
      const rate = S.whole ? 3 : 2.1;
      S.heading = turnTo(S.heading + Math.max(-rate * dt, Math.min(rate * dt, err * 3.4 * dt)));
      const want = SPEED * (S.whole ? FASTER_WHOLE : FASTER) * Math.max(0.12, Math.cos(Math.min(Math.abs(err), Math.PI / 2))) * (S.route.length > 1 ? 1 : Math.min(1, dist / 7 + 0.15));
      S.speed += (want - S.speed) * (1 - Math.exp(-dt * 2.6));
      if (dist < 2.4) {
        S.last = S.route.shift(); drawPins();
        if (S.gap) { mapHere(S.gap.x, S.gap.z); for (const c of cells) if (!c.on && (c.x - S.gap.x) ** 2 + (c.z - S.gap.z) ** 2 < (SWATH * 0.8) ** 2) { c.on = true; S.mapped++; } S.gap = null; }
        if (!S.route.length && S.touched && !S.told) {
          const gap = S.whole && S.gaps++ < 24 ? nextGap() : null;
          if (gap) { S.route.push(gap); say('Going back for the edges it missed.'); } else { S.whole = false; say('Stop reached. Tap somewhere new.'); }
        }
      }
    }
    const step = S.speed * dt;
    let nx = S.x + Math.sin(S.heading) * step, nz = S.z - Math.cos(S.heading) * step;
    if (inside(nx, nz) < 0.05) { const k = 0.985; nx *= k; nz *= k; }                   // hugs the shore rather than climbing it
    S.x = nx; S.z = nz; S.metres += step; S.readings += step / SPEED;
    readAtM += step;
    if (readAtM > 0.8) { readAtM = 0; readAt(S.x, S.z); }
    wakeAt += step;
    if (wakeAt > 2.2) { wakeAt = 0; uniforms.uWake.value[wakeN].set(S.x - Math.sin(S.heading) * 6.5, S.z + Math.cos(S.heading) * 6.5, clock, Math.min(1, S.speed / 12)); wakeN = (wakeN + 1) % WAKES; }
    const share = S.mapped / cells.length;
    if (!S.told && S.touched && share > 0.97) { S.told = true; S.mapped = cells.length; S.deep = deepest; S.route.length = 0; S.whole = false; drawPins(); say(`Pond mapped: ${Math.round(S.metres)} m driven in ${duration(S.metres / SPEED)} at 2.5 knots, one reading a second.`); }
  };
  const ribbonPts = () => {
    const pts = [[S.x, S.z], ...S.route.slice(0, MAX_WP - 1)]; let n = 0, along = 0;
    /* measured back from the end, so the dashes stay put while the boat eats the first one */
    let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    along = -total;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az) || 1, w = S.whole ? 0.2 : 0.3, ox = -(bz - az) / len * w, oz = (bx - ax) / len * w;
      for (const [x, z, s, l] of [[ax, az, 1, along], [ax, az, -1, along], [bx, bz, 1, along + len], [bx, bz, 1, along + len], [ax, az, -1, along], [bx, bz, -1, along + len]]) { rp.set([x + ox * s, 0.25, z + oz * s], n * 3); rl[n++] = l + 1000; }
      along += len;
    }
    ribbon.setDrawRange(0, n); ribbon.attributes.position.needsUpdate = ribbon.attributes.along.needsUpdate = true;
  };
  const hud = () => {
    $('sv-depth').textContent = depthAt(S.x, S.z).toFixed(1); $('sv-temp').textContent = tempAt(S.x, S.z).toFixed(1);
    $('sv-read').textContent = Math.round(S.readings).toLocaleString('en-US'); $('sv-pct').textContent = Math.min(100, Math.round(S.mapped / cells.length * 100));
    if (S.deep) { const best = S.deep.d > deepest.d * 0.985; flag.hidden = false; flag.classList.toggle('best', best); flag.textContent = `${S.deep.d.toFixed(1)} m${best ? ', the deepest spot' : ' deepest so far'}`; toScreen(S.deep.x, S.deep.z, flag); flag.classList.toggle('faded', !best && Math.hypot(S.deep.x - S.x, S.deep.z - S.z) < 11); }
    else flag.hidden = true;
  };
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    requestAnimationFrame(frame);
    clock += dt;
    const moving = S.route.length || S.speed > 0;
    if (moving) drive(dt);
    const L0 = uniforms.uLayer.value; uniforms.uLayer.value += (layerGoal - L0) * (1 - Math.exp(-dt * 7));
    const camMoves = Math.abs(topGoal - top) > 1e-3 || Math.abs(driftGoal - drift) > 1e-4;
    top += (topGoal - top) * (1 - Math.exp(-dt * 5)); drift += (driftGoal - drift) * (1 - Math.exp(-dt * 2.5));
    if (camMoves) frameShot();
    const filling = S.told && uniforms.uDone.value < 1;     // like real survey software, fill in between the passes once they're done
    if (filling) uniforms.uDone.value = Math.min(1, uniforms.uDone.value + (reduceMotion ? 1 : dt / 1.6));
    if (reduceMotion && !moving && !camMoves && !needs && !filling && Math.abs(layerGoal - L0) < 1e-3) return;      // hold still when asked to
    needs = false;
    uniforms.uTime.value = reduceMotion ? 1 : clock;
    const run = Math.min(1, S.speed / 10), bob = reduceMotion ? 0 : 1;
    boat.position.set(S.x, 0, S.z);
    boat.rotation.set(bob * Math.sin(clock * 1.3) * 0.012 + run * 0.03, -S.heading, bob * Math.sin(clock * 1.05 + 1) * 0.02, 'YXZ');
    body.position.y = -WATERLINE * BOAT_SCALE + bob * Math.sin(clock * 1.7) * 0.09;
    for (const p of props) p.rotation.z -= dt * (1.5 * bob + run * 26);      // right-handed: clockwise from behind drives it forward
    const d = depthAt(S.x, S.z) * RELIEF;
    beam.scale.set(SWATH * 0.62, d, SWATH * 0.62); beam.position.set(S.x, -d / 2, S.z); beam.material.uniforms.uOn.value += ((moving ? 1 : 0.45) - beam.material.uniforms.uOn.value) * (1 - Math.exp(-dt * 4));
    uniforms.uBoat.value.set(S.x, S.z, reduceMotion ? 0 : moving ? 1 : 0.35, 0);
    ribbonPts();
    S.route.forEach((w, i) => { if (!S.whole) toScreen(w[0], w[1], pins[i]); });
    if (now - hudAt > 90) { hudAt = now; hud(); } else if (S.deep) toScreen(S.deep.x, S.deep.z, flag);
    renderer.render(scene, camera);
  }

  new ResizeObserver(size).observe(stage);
  reset(); S.touched = false; size(); hud();
  new IntersectionObserver((es) => {
    const e = es[es.length - 1], was = visible;
    visible = e.isIntersecting && !document.hidden;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
    if (e.intersectionRatio > 0.45 && !started) { started = true; if (!reduceMotion && !S.touched) { S.route = DEMO.map(p => [...p]); drawPins(); } }
  }, { threshold: [0, 0.45, 0.6] }).observe(stage);
  document.addEventListener('visibilitychange', () => { const was = visible, r = stage.getBoundingClientRect(); visible = !document.hidden && r.bottom > 0 && r.top < innerHeight; if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); } });
  renderer.render(scene, camera);
  stage.classList.add('ready');
  say(HOW);
}
