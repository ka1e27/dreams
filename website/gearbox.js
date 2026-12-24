/* D.R.E.A.M.S — Boat page, "Later": the arm's cycloidal joint, drawn so it turns (#gearbox).
   Measured off the CAD view in img/arm-disc-900: 18 teeth in the ring, 17 lobes on each of the two discs, so the motor
   turns 17 times for one turn of the arm, the other way. Lengths are pixels of that picture. Drag it round, use the
   slider, or run the motor. If the joint changes in CAD, change TEETH and the lengths below, and the words in boat.html. */
(() => {
  const fig = document.getElementById('gearbox');
  if (!fig) return;
  const TEETH = 18, LOBES = TEETH - 1, R = 336, TOOTH = 23, ECC = 10.8, POCKET = 347, HOUSING = 434;
  const PINS = 6, PIN_R = 211, PIN = 21, HOLE = PIN + ECC, BEARING = 107, CAM = 79, SHAFT = 26;
  const TAU = Math.PI * 2, deg = 180 / Math.PI, f = (n) => n.toFixed(2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the disc's outline: the curve that stays touching the ring's teeth as the disc is pushed round off-centre
  const outline = () => {
    const pts = [], n = LOBES * 40;
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, psi = Math.atan2(Math.sin((1 - TEETH) * t), R / (ECC * TEETH) - Math.cos((1 - TEETH) * t));
      pts.push(`${f(R * Math.cos(t) - TOOTH * Math.cos(t + psi) - ECC * Math.cos(TEETH * t))} ${f(-R * Math.sin(t) + TOOTH * Math.sin(t + psi) + ECC * Math.sin(TEETH * t))}`);
    }
    return `M${pts.join('L')}Z`;
  };
  const ring = (n, r, turn, fn) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * TAU; return fn(r * Math.cos(a), r * Math.sin(a), a * deg); }).join('');
  // the ring: a round body with its teeth pointing in, as one outline
  const body = () => {
    const root = Math.sqrt(POCKET * POCKET - TOOTH * TOOTH), at = (a, x, y) => `${f(x * Math.cos(a) - y * Math.sin(a))} ${f(x * Math.sin(a) + y * Math.cos(a))}`;
    const teeth = Array.from({ length: TEETH }, (_, i) => { const a = i / TEETH * TAU; return `${i ? `A${POCKET} ${POCKET} 0 0 1 ` : 'M'}${at(a, root, -TOOTH)}L${at(a, R, -TOOTH)}A${TOOTH} ${TOOTH} 0 0 0 ${at(a, R, TOOTH)}L${at(a, root, TOOTH)}`; }).join('');
    return `M${HOUSING} 0A${HOUSING} ${HOUSING} 0 1 1 ${-HOUSING} 0A${HOUSING} ${HOUSING} 0 1 1 ${HOUSING} 0Z${teeth}A${POCKET} ${POCKET} 0 0 1 ${at(0, root, -TOOTH)}Z`;
  };
  const hex = (r, round) => {                        // a hexagon with rounded corners, points up and down
    const p = Array.from({ length: 6 }, (_, i) => [r * Math.sin(i / 6 * TAU), -r * Math.cos(i / 6 * TAU)]), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return p.map((c, i) => { const a = mix(c, p[(i + 5) % 6], round), b = mix(c, p[(i + 1) % 6], round); return `${i ? 'L' : 'M'}${f(a[0])} ${f(a[1])}Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}`; }).join('') + 'Z';
  };
  const d = outline(), INK = '#17303F';
  const holes = ring(PINS, PIN_R, 0.5, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(HOLE)}"/>`);
  const disc = (name, fill, hole) => `<g data-${name}><path d="${d}" fill="${fill}" data-lobes/><g fill="${hole}" data-holes>${holes}</g></g>`;
  fig.querySelector('[data-drawing]').innerHTML = `<svg viewBox="-446 -446 892 892" role="img" aria-label="Inside one joint of the arm: a ring with 18 teeth, two discs with 17 lobes inside it, an off-centre cam in the middle that the motor turns, and six pins that carry the arm">
    <defs><linearGradient id="gb-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D3E7F1"/><stop offset="1" stop-color="#8FB0C2"/></linearGradient></defs>
    <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round">
      <circle r="${POCKET + 6}" fill="#E6EDF0" stroke="none"/>
      ${disc('back', '#6E9FBB', '#4F7E99')}
      ${disc('front', '#9CCBE3', '#4F7E99')}
      <path d="${body()}" fill="url(#gb-body)" fill-rule="evenodd"/><circle r="${HOUSING - 17}" fill="none" stroke-opacity=".45"/>
      ${ring(4, 394, 0.5, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="13" fill="#6D8A9B"/>`)}
      <g data-out><path d="${hex(262, 0.1)}${hex(158, 0.1)}" fill="#fff" fill-opacity=".42" fill-rule="evenodd" stroke="#C48A0C" stroke-width="4"/>
        ${ring(PINS, PIN_R, 0.5, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${PIN}" fill="#E3A51A"/>`)}<circle cx="0" cy="${-PIN_R}" r="9" fill="#D7263D" stroke="#fff" stroke-width="3"/></g>
      <g data-cam><circle r="${BEARING}" fill="#8D969B"/><circle r="${CAM}" fill="#E3A51A"/></g>
      <g data-shaft><path d="M-15 -21.200A${SHAFT} ${SHAFT} 0 1 0 15 -21.200Z" fill="#C98F0A"/><circle cx="0" cy="58" r="9" fill="#D7263D" stroke="#fff" stroke-width="3"/></g>
    </g></svg>`.replaceAll('.200', '.2');

  const q = (s) => fig.querySelector(s), svg = q('svg'), slide = q('input'), run = q('[data-run]'), say = q('[data-turns]'), arm = q('[data-arm]');
  const put = (el, x, y, a) => el.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${a.toFixed(3)})`);
  const parts = ['front', 'back'].map(n => { const g = q(`[data-${n}]`); return { lobes: g.querySelector('[data-lobes]'), holes: g.querySelector('[data-holes]') }; });
  const out = q('[data-out]'), cam = q('[data-cam]'), shaft = q('[data-shaft]');
  let motor = 0, going = false, until = 0, last = 0, held = null;
  const START = Math.PI / 2;                          // the cam points down, as it does in the CAD picture
  const draw = () => {
    const th = motor + START, turned = -motor / LOBES * deg;
    parts.forEach((p, i) => {
      const t = th + i * Math.PI, x = ECC * Math.cos(t), y = ECC * Math.sin(t);
      put(p.lobes, x, y, -t / LOBES * deg); put(p.holes, x, y, turned);
    });
    put(out, 0, 0, turned); put(cam, ECC * Math.cos(th), ECC * Math.sin(th), 0); put(shaft, 0, 0, motor * deg);
    const turns = motor / TAU, whole = Math.abs(turns) > 0.01 && Math.abs(turns / LOBES - Math.round(turns / LOBES)) < 1e-6;      // exactly once round
    const round = whole ? LOBES : ((turns % LOBES) + LOBES) % LOBES;
    if (document.activeElement !== slide || held || going) slide.value = round;
    say.textContent = `${Math.abs(turns) < 0.05 ? '0.0' : turns.toFixed(1).replace('-', '−')} turns`;
    const a = whole ? -360 * Math.sign(turns) : Math.round(turned) % 360; arm.textContent = `${a === 0 ? 0 : String(a).replace('-', '−')}°`;
    slide.setAttribute('aria-valuetext', `Motor ${round.toFixed(1)} turns, arm ${Math.abs(a)} degrees`);
  };
  const label = () => { run.textContent = going && !until ? 'Stop the motor' : 'Run the motor'; run.setAttribute('aria-pressed', going && !until); };
  const step = (now) => {
    if (!going) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!document.hidden) motor += dt * TAU * (until ? 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0.05, 1 - (until - now) / 4200))) : 0.9);
    if (until && now >= until) { going = false; until = 0; label(); }
    draw(); requestAnimationFrame(step);
  };
  const go = (ms) => { const idle = !going; going = true; until = ms ? performance.now() + ms : 0; label(); if (idle) { last = performance.now(); requestAnimationFrame(step); } };
  const stop = () => { going = false; until = 0; label(); };
  run.addEventListener('click', () => (going && !until ? stop() : go(0)));
  slide.max = LOBES;
  slide.addEventListener('input', () => { stop(); motor = +slide.value * TAU; draw(); });

  // drag: the motor's shaft follows the pointer round the middle
  const angle = (e) => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  svg.addEventListener('pointerdown', (e) => { if (e.button) return; stop(); held = angle(e); svg.setPointerCapture(e.pointerId); fig.classList.add('held'); });
  svg.addEventListener('pointermove', (e) => { if (held === null) return; const a = angle(e); motor += ((a - held + Math.PI * 3) % TAU) - Math.PI; held = a; draw(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => svg.addEventListener(n, () => { held = null; fig.classList.remove('held'); }));

  fig.classList.add('ready'); draw(); label();
  // it turns by itself once, for four seconds, the first time it's seen; and never runs off screen
  let seen = false;
  new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) { if (going) stop(); return; }
    if (!seen && !reduce && en.intersectionRatio > 0.55) { seen = true; go(4200); }
  }, { threshold: [0, 0.6] }).observe(svg);
})();
