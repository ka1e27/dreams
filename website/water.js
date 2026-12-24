/* Home hero: the water in the photo moves. Ripples spread from the pointer (or a tap), and a small one lands now and
   then on its own. A canvas sits exactly over the photo and redraws it, shifting only the pixels the mask
   (img/hero-water-mask.png) marks as water. The photo underneath stays as it is, so without WebGL, or for
   reduced motion, nothing changes. */
(() => {
  const box = document.querySelector('[data-water]');
  const img = box && box.querySelector('img');
  if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const MAX = 14;                       // ripples alive at once
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return;

  const VS = 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  /* The photo looks across the water at a low angle, so ripples are computed on the water's plane and seen in
     perspective: wide and flat, and smaller toward the far quay. HORIZON is where that plane meets eye level. */
  const FS = `precision highp float;
    varying vec2 v; uniform sampler2D photo, mask; uniform float t, aspect; uniform vec4 crop; uniform vec4 drop[${MAX}];
    const float HORIZON = .115;
    void main() {
      vec2 uv = vec2(v.x, 1. - v.y);
      vec2 q = crop.xy + uv * crop.zw;
      float m = texture2D(mask, q).r;
      vec2 g = vec2(0.);
      if (m > .004 && q.y > HORIZON + .02) {
        float z = 1. / (q.y - HORIZON);
        vec2 w = vec2((q.x - .5) * aspect * z, z);
        for (int i = 0; i < ${MAX}; i++) {
          float age = t - drop[i].z;
          if (drop[i].w <= 0. || age < 0. || age > 3.4) continue;
          vec2 d = w - drop[i].xy; float r = length(d) + 1e-4, x = r - age * .82;
          float env = exp(-x * x * 9.) * exp(-age * 1.25) * drop[i].w;
          g += d / r * cos(x * 17.) * env;
        }
        float far = clamp((q.y - HORIZON) * 2.4, .12, 1.);
        g += vec2(sin(w.x * 7. + t * 1.1 + z * 3.), cos(z * 9. - t * 1.4 + w.x * 2.)) * .035;
        g *= far;
      }
      vec3 c = texture2D(photo, q + vec2(g.x, g.y * .6) * .024 * m).rgb;
      c += (g.y * .5 - g.x * .16) * m * (.12 + c * .8);
      gl_FragColor = vec4(c, 1.);
    }`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n), uT = U('t'), uCrop = U('crop'), uDrop = U('drop'), uAspect = U('aspect');
  const texture = (unit, source, name) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    gl.uniform1i(U(name), unit);
  };

  const drops = new Float32Array(MAX * 4), HORIZON = 0.115;
  let next = 0, crop = [0, 0, 1, 1], ratio = 0.8, visible = true, raf = 0;
  const t0 = performance.now(), now = () => (performance.now() - t0) / 1000;
  /* the same crop as the photo's object-fit: cover with its object-position */
  const size = () => {
    const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    ratio = img.naturalWidth / img.naturalHeight;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(s => parseFloat(s) / 100), a = w / h;
    crop = a > ratio ? [0, (1 - ratio / a) * py, 1, ratio / a] : [(1 - a / ratio) * px, 0, a / ratio, 1];
  };
  const add = (x, y, amp) => {             // x, y in the photo, 0 to 1
    if (y < HORIZON + 0.05) return;
    const z = 1 / (y - HORIZON);
    drops.set([(x - 0.5) * ratio * z, z, now(), amp], next * 4); next = (next + 1) % MAX;
  };
  const draw = () => {
    raf = visible ? requestAnimationFrame(draw) : 0;
    gl.uniform1f(uT, now()); gl.uniform4fv(uCrop, crop); gl.uniform1f(uAspect, ratio); gl.uniform4fv(uDrop, drops);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const mask = new Image();
  mask.src = 'img/hero-water-mask.png?v=866d9b06';
  Promise.all([mask.decode(), img.complete && img.naturalWidth ? 0 : new Promise((r, j) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', j, { once: true }); })]).then(() => {
    texture(0, img, 'photo'); texture(1, mask, 'mask');
    size(); box.appendChild(canvas); draw();
    new ResizeObserver(size).observe(box);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; if (visible && !raf) draw(); }).observe(box);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible && !raf) draw(); });

    let lastX = 0, lastY = 0, lastT = 0;
    const at = (e) => { const r = box.getBoundingClientRect(); return [crop[0] + (e.clientX - r.left) / r.width * crop[2], crop[1] + (e.clientY - r.top) / r.height * crop[3]]; };
    box.addEventListener('pointermove', (e) => {
      const far = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (far < 16 || now() - lastT < 0.07) return;
      lastX = e.clientX; lastY = e.clientY; lastT = now();
      add(...at(e), Math.min(0.75, 0.3 + far / 90));
    });
    box.addEventListener('pointerdown', (e) => add(...at(e), 1.5));
    const spots = [[0.2, 0.36], [0.72, 0.3], [0.4, 0.42], [0.86, 0.46], [0.12, 0.48], [0.6, 0.35]];
    let k = 0;
    setInterval(() => { if (visible && now() - lastT > 1.2) { const [x, y] = spots[k++ % spots.length]; add(x, y, 0.7); } }, 2600);
    add(0.3, 0.4, 0.9);
  }).catch(() => {});
})();
