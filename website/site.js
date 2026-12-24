/* D.R.E.A.M.S — shared behaviour for every page.
   Edit NAV, PROJECT and CONTACTS below and every page updates (nav, footer, CTA band).
   Pages work without this file: each page ships a plain <noscript> nav, and all
   content is visible without JS (motion is CSS-only and progressive).
   <body data-page="home|boat|log|partners|team|contact"> marks the current section;
   <body data-cta="off"> hides the bottom contact band. */
(() => {
  const PLANNER = 'https://dreamsv1.kylegtran2007.workers.dev/';
  const DEMO = 'demo/v2-dashboard/';
  const PROJECT = { name: 'D.R.E.A.M.S', email: 'DREAMSboatproject@gmail.com',     // the project's official inbox
                    instagram: 'https://www.instagram.com/dreams.boat.project/' };
  const CONTACTS = [
    { name: 'Kyle Tran', email: 'tran.kyl@northeastern.edu', site: 'https://ka1e27.github.io/Portfolio/' },
    { name: 'Matthew Hong', email: 'hong.matt@northeastern.edu', site: 'https://matthewhong29.github.io/' }
  ];
  const NAV = [
    { id: 'boat', n: '01', label: 'The Boat', href: 'boat.html', ov: 'Everything about the boat on one page', items: [
      { href: 'boat.html#explore', t: 'Take the boat apart', s: 'V3 in 3D, part by part' },
      { href: 'boat.html#how', t: 'How a survey works', s: 'Plan, drive, sample, stream' },
      { href: 'boat.html#system', t: 'The V3 system', s: 'The parts, and what each one does' },
      { href: 'boat.html#model', t: 'Fly over the board', s: 'The V3 carrier in 3D' },
      { href: 'boat.html#later', t: 'Later: arm + sediment', s: 'Where it\'s heading, and a joint to turn' }
    ]},
    { id: 'log', n: '02', label: 'Build Log', href: 'build-log.html', ov: 'Every entry, version and milestone', items: [
      { href: 'build-log.html#log', t: 'The full log', s: 'Every part we designed, built and tested' },
      { href: 'build-log.html#versions', t: 'V1 · V2 · V3', s: 'Three generations, with video' },
      { href: 'build-log.html#broke', t: 'What broke', s: 'The dead ends that shaped V3' },
      { href: 'build-log.html#roadmap', t: 'Roadmap', s: 'From V1 to sample collection' }
    ]},
    { id: 'updates', n: '03', label: 'Updates', href: 'updates.html' },
    { id: 'try', n: '04', label: 'Try It', items: [
      { href: 'index.html#try', t: 'Map a pond', s: 'Drive V3 and uncover the bottom' },
      { href: PLANNER, t: 'V1 waypoint planner', s: 'Plan a survey route on a map', ext: true },
      { href: DEMO, t: 'V2 command center', s: 'A simulated survey in your browser', ext: true }
    ]},
    { id: 'partners', n: '05', label: 'Partners', href: 'partners.html' },
    { id: 'team', n: '06', label: 'Team', href: 'team.html' }
  ];

  const page = document.body.dataset.page || '';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const chev = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
  const ext = (it) => it.ext ? ' target="_blank" rel="noopener"' : '';

  /* ── Nav ─────────────────────────────────────────────────────────────── */
  const header = document.getElementById('nav');
  if (header) {
    const items = NAV.map((g, i) => {
      const cur = g.id === page ? ' aria-current="page"' : '';
      if (!g.items) return `<li><a href="${g.href}"${cur}><b class="nav-n">${g.n}</b>${g.label}</a></li>`;
      return `<li class="has-dd">
        <button class="dd-btn" type="button" aria-expanded="false" aria-controls="dd-${i}"${g.id === page ? ' aria-current="true"' : ''}><span><b class="nav-n">${g.n}</b> ${g.label}</span>${chev}</button>
        <div class="dd" id="dd-${i}" hidden>${g.href ? `<a href="${g.href}"><span class="n">→</span><strong>Overview</strong><small>${g.ov}</small></a>` : ''}${g.items.map((it, k) =>
          `<a href="${it.href}"${ext(it)}><span class="n">${String(k + 1).padStart(2, '0')}</span><strong>${it.t}${it.ext ? ' ↗' : ''}</strong><small>${it.s}</small></a>`).join('')}</div>
      </li>`;
    }).join('');
    header.innerHTML = `<div class="wrap">
      <a class="brand" href="index.html" aria-label="D.R.E.A.M.S home"><img src="img/logo.svg" alt="" width="118" height="44"></a>
      <button class="burger" type="button" aria-expanded="false" aria-controls="nav-list" aria-label="Open menu"><span></span></button>
      <nav aria-label="Primary"><ul class="nav-list" id="nav-list">${items}<li class="nav-cta"><a class="btn btn-signal" href="contact.html"${page === 'contact' ? ' aria-current="page"' : ''}>Contact →</a></li></ul></nav>
    </div>`;

    const burger = header.querySelector('.burger');
    const ddButtons = [...header.querySelectorAll('.dd-btn')];
    const setDD = (btn, open) => { btn.setAttribute('aria-expanded', open); document.getElementById(btn.getAttribute('aria-controls')).hidden = !open; };
    const closeAll = (except) => ddButtons.forEach(b => b !== except && setDD(b, false));
    const setMenu = (open) => {
      header.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.documentElement.style.overflow = open ? 'hidden' : '';
      if (!open) closeAll();
    };
    ddButtons.forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); const open = btn.getAttribute('aria-expanded') !== 'true'; closeAll(btn); setDD(btn, open); });
      btn.parentElement.addEventListener('focusout', (e) => { if (!btn.parentElement.contains(e.relatedTarget) && !header.classList.contains('open')) setDD(btn, false); });
    });
    burger.addEventListener('click', () => setMenu(!header.classList.contains('open')));
    header.addEventListener('click', (e) => { if (e.target.closest('.nav-list a')) setMenu(false); });
    document.addEventListener('click', (e) => { if (!header.contains(e.target)) closeAll(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const openBtn = ddButtons.find(b => b.getAttribute('aria-expanded') === 'true');
      if (openBtn) { setDD(openBtn, false); openBtn.focus(); return; }
      if (header.classList.contains('open')) { setMenu(false); burger.focus(); }
    });
    const solid = () => header.classList.toggle('solid', window.scrollY > 24);
    solid(); window.addEventListener('scroll', solid, { passive: true });
  }

  /* ── Sounding line: the pod goes down its tether as you scroll, past a mark for each section ──
     Built from the page's <section data-nav="Name">; wide screens only (CSS). */
  const sounding = () => {
    const stops = [...document.querySelectorAll('section[data-nav]')];
    if (stops.length < 3) return;
    stops.forEach(x => { if (!x.id) x.id = x.dataset.nav.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
    const line = document.createElement('nav');
    line.className = 'sounding';
    line.setAttribute('aria-label', 'Depth gauge: jump to a section');
    line.innerHTML = `<i class="sd-line"></i><ol>${stops.map(x => `<li><a href="#${x.id}"><span>${esc(x.dataset.nav)}</span></a></li>`).join('')}</ol>
      <svg class="sd-pod" viewBox="0 0 22 44" aria-hidden="true"><path d="M11 0v9" stroke="#0D2E44" stroke-width="1.5"/><rect x="7" y="8" width="8" height="5" rx="1.6" fill="#0D2E44"/><rect x="3" y="12" width="16" height="25" rx="5" fill="#D7263D" stroke="#fff" stroke-width="1.5"/><rect x="6.5" y="17" width="9" height="8" rx="1.8" fill="#fff"/><path d="M8 21.4c1.2-1.6 2 1.6 3.1 0s2 1.6 3.1 0" fill="none" stroke="#1C6E9E" stroke-width="1.3" stroke-linecap="round"/><path d="M7 37v4M11 37v5.5M15 37v4" stroke="#0D2E44" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    header?.after(line);
    const marks = [...line.querySelectorAll('li')], pod = line.querySelector('.sd-pod');
    let at = [], span = 1, y = 0, goal = 0, tilt = 0, live = false;
    const measure = () => {
      span = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const gap = 26 / Math.max(1, line.clientHeight);          // marks keep at least this far apart
      at = stops.map(x => Math.min(1, Math.max(0, (x.getBoundingClientRect().top + scrollY - 96) / span)));
      const put = [...at];
      for (let i = put.length - 2; i >= 0; i--) put[i] = Math.min(put[i], put[i + 1] - gap);
      for (let i = 0; i < put.length; i++) { put[i] = Math.max(put[i], i ? put[i - 1] + gap : gap); marks[i].style.setProperty('--p', put[i].toFixed(4)); }
      at.put = put; move();
    };
    // the pod follows the marks: between two of them it travels with the scroll
    const spot = (s) => { let i = at.findIndex(p => s < p - 1e-4); const p0 = i === 0 ? 0 : i < 0 ? at.at(-1) : at[i - 1], q0 = i === 0 ? 0 : i < 0 ? at.put.at(-1) : at.put[i - 1], p1 = i < 0 ? 1 : at[i], q1 = i < 0 ? 1 : at.put[i]; return p1 - p0 < 1e-4 ? q1 : q0 + (q1 - q0) * (s - p0) / (p1 - p0); };
    const move = () => {
      if (!at.put) return;                                      // scrolled before the first measure, which calls this itself
      const s = Math.min(1, Math.max(0, scrollY / span)); goal = Math.min(1, spot(s));
      let k = -1; at.forEach((p, i) => { if (s >= p - 0.004) k = i; });
      marks.forEach((m, i) => { m.classList.toggle('on', i === k); m.classList.toggle('by', i < k); if (i === k) m.firstElementChild.setAttribute('aria-current', 'true'); else m.firstElementChild.removeAttribute('aria-current'); });
      if (!live) { live = true; requestAnimationFrame(swing); }
    };
    const swing = () => {
      const v = goal - y; y = reduce ? goal : y + v * 0.16; tilt += ((reduce ? 0 : Math.max(-16, Math.min(16, v * -170))) - tilt) * 0.12;
      line.style.setProperty('--y', y.toFixed(4)); pod.style.setProperty('--t', `${tilt.toFixed(2)}deg`);
      live = Math.abs(goal - y) > 2e-4 || Math.abs(tilt) > 0.05;
      if (live) requestAnimationFrame(swing);
    };
    addEventListener('scroll', move, { passive: true });
    new ResizeObserver(measure).observe(document.body);
    addEventListener('resize', measure);
  };
  sounding();

  /* ── CTA band + footer ───────────────────────────────────────────────── */
  const foot = document.getElementById('footer');
  if (foot) {
    const cta = document.body.dataset.cta === 'off' ? '' : `<section class="cta-band" aria-labelledby="cta-h"><div class="wrap">
      <div><span class="kicker">Work with us</span><h2 id="cta-h" style="margin-top:16px">Let's put it on the water together.</h2>
        <p>Funding, a mentor in the field, a fab shop or a place to test: tell us what you could bring. We read every email.</p></div>
      <div class="cta-mails">${[PROJECT, ...CONTACTS].map(c => `<a href="mailto:${c.email}?subject=D.R.E.A.M.S"><div><strong>${c.name}</strong><span>${c.email}</span></div><span aria-hidden="true">→</span></a>`).join('')}</div>
    </div></section>`;
    foot.outerHTML = `${cta}<footer class="footer"><div class="wrap">
      <div class="foot-grid">
        <div class="foot-about"><a class="brand" href="index.html"><img src="img/logo-light.svg" alt="D.R.E.A.M.S" width="129" height="48"></a>
          <p>Data Recovery for Environmental And Marine Surveillance. A modular autonomous survey boat, designed and built by students at Northeastern University.</p></div>
        <div><h2>Explore</h2><ul>
          <li><a href="index.html">Home</a></li><li><a href="boat.html">The Boat</a></li><li><a href="build-log.html">Build Log</a></li><li><a href="updates.html">Weekly updates</a></li>
          <li><a href="partners.html">Partners</a></li><li><a href="team.html">Team</a></li><li><a href="contact.html">Contact</a></li></ul></div>
        <div><h2>Try it</h2><ul>
          <li><a href="index.html#try">Map a pond</a></li>
          <li><a href="boat.html#explore">Take the boat apart</a></li>
          <li><a href="${PLANNER}" target="_blank" rel="noopener">V1 waypoint planner ↗</a></li>
          <li><a href="${DEMO}" target="_blank" rel="noopener">V2 command center ↗</a></li>
          <li><a href="index.html#field">Field-test videos</a></li></ul></div>
        <div><h2>Contact</h2><ul>
          ${[PROJECT, ...CONTACTS].map(c => `<li><a href="mailto:${c.email}">${c.name}\u00a0· ${c.email}</a></li>`).join('')}
          <li><a href="${PROJECT.instagram}" target="_blank" rel="noopener">Instagram · @dreams.boat.project ↗</a></li>
          ${CONTACTS.map(c => `<li><a href="${c.site}" target="_blank" rel="noopener">${c.name.split(' ')[0]}'s portfolio ↗</a></li>`).join('')}</ul></div>
      </div>
      <div class="foot-base"><span>© 2026 D.R.E.A.M.S</span><a href="#main">Back to top ↑</a></div>
    </div></footer>`;
  }

  /* ── Hero video: autoplay unless reduced motion; pause control; pause offscreen ── */
  document.querySelectorAll('[data-hero-video]').forEach(video => {
    const btn = document.querySelector(`[data-toggle="${video.id}"]`);
    let userPaused = reduce;
    const label = () => { if (btn) { btn.textContent = video.paused ? '▶ Play video' : '❚❚ Pause video'; } };
    if (reduce) { video.removeAttribute('autoplay'); video.pause(); }
    video.addEventListener('play', label); video.addEventListener('pause', label);
    if (btn) btn.addEventListener('click', () => { if (video.paused) { userPaused = false; video.play(); } else { userPaused = true; video.pause(); } });
    if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) video.pause(); else if (!userPaused) video.play().catch(() => {});
    }).observe(video);
    label();
  });

  /* ── YouTube: swap the poster button for the player ──────────────────── */
  document.querySelectorAll('.yt[data-yt] button').forEach(btn => btn.addEventListener('click', () => {
    const box = btn.parentElement;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0&playsinline=1`;
    f.title = box.dataset.title || 'Video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    btn.replaceWith(f);
    f.focus();
  }));

  /* ── Our own videos: the poster stays as a backdrop and the video plays over it ── */
  document.querySelectorAll('[data-video] > button').forEach(btn => btn.addEventListener('click', () => {
    const box = btn.parentElement;
    const v = document.createElement('video');
    v.src = box.dataset.video;
    v.controls = true;
    v.autoplay = true;
    v.playsInline = box.clientWidth >= 240;  // small tiles: phones play it full screen
    v.setAttribute('aria-label', box.dataset.title || 'Video');
    box.classList.add('playing');
    btn.tabIndex = -1;
    btn.setAttribute('aria-hidden', 'true');
    box.appendChild(v);
    const started = v.play();
    if (started) started.catch(() => {});
    v.focus();
  }));

  /* ── Build-log strip: buttons + drag to scroll ───────────────────────── */
  document.querySelectorAll('[data-strip]').forEach(strip => {
    const id = strip.id;
    const step = () => (strip.querySelector('.log-card')?.offsetWidth || 280) + 18;
    document.querySelectorAll(`[data-strip-prev="${id}"]`).forEach(b => b.addEventListener('click', () => strip.scrollBy({ left: -step() * 2, behavior: reduce ? 'auto' : 'smooth' })));
    document.querySelectorAll(`[data-strip-next="${id}"]`).forEach(b => b.addEventListener('click', () => strip.scrollBy({ left: step() * 2, behavior: reduce ? 'auto' : 'smooth' })));
    let down = false, startX = 0, startL = 0, moved = false;
    strip.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; startX = e.clientX; startL = strip.scrollLeft; });
    window.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - startX; if (Math.abs(dx) > 4) { moved = true; strip.classList.add('dragging'); } strip.scrollLeft = startL - dx; });
    window.addEventListener('pointerup', () => { if (!down) return; down = false; setTimeout(() => strip.classList.remove('dragging'), 0); });
    strip.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  /* ── Board callouts: tap/click toggles the tip (hover/focus in CSS); Esc dismisses (WCAG 1.4.13) ── */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.pin button[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    document.querySelectorAll('.pins').forEach(p => p.classList.add('tips-off'));
  });
  document.querySelectorAll('.pins').forEach(p => ['pointermove', 'focusin'].forEach(ev => p.addEventListener(ev, () => p.classList.remove('tips-off'))));
  document.querySelectorAll('.pin button').forEach(b => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.pin button[aria-expanded="true"]').forEach(o => o.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', open);
  }));
  document.querySelectorAll('.board-layout').forEach(layout => {
    const pins = [...layout.querySelectorAll('.pin')], rows = [...layout.querySelectorAll('.legend li')];
    const hl = (i, on) => { if (pins[i]) pins[i].classList.toggle('hl', on); if (rows[i]) rows[i].classList.toggle('hl', on); };
    [pins, rows].forEach(list => list.forEach((el, i) => {
      el.addEventListener('pointerenter', () => hl(i, true));
      el.addEventListener('pointerleave', () => hl(i, false));
    }));
  });

  /* ── Weekly updates ───────────────────────────────────────────────────────
     UPDATES.md holds every week, newest first, under "## Week ending <Mon> <day>, <year>" (its Friday):
     one paragraph, then its photos, then the team's bullets. The Updates page shows each week's
     paragraph and photos, and the card opens week.html?w=<YYYY-MM-DD>: the whole week, plus the longer
     write-up in updates/<YYYY-MM-DD>.md if there is one. A week comes out on its Friday at 5 pm Boston
     time; until then neither page shows it. Add ?preview to either page's URL to see it early. */
  const GH_UPD = 'https://github.com/ka1e27/dreams/blob/main/website/UPDATES.md';
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const RELEASE_HOUR = 17;            // 5 pm, Boston time, on the week's Friday
  const toSlug = (date) => {          // "Oct 16, 2026" -> "2026-10-16"
    const m = date.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/i);
    const mo = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
    return mo < 0 ? '' : `${m[3]}-${String(mo + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  };
  const addDays = (slug, n) => { const [y, mo, d] = slug.split('-').map(Number); return new Date(Date.UTC(y, mo - 1, d + n)).toISOString().slice(0, 10); };
  const dayName = (slug, opts) => new Date(`${slug}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
  const boston = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map(p => [p.type, p.value]));
  const today = `${boston.year}-${boston.month}-${boston.day}`;
  const preview = new URLSearchParams(location.search).has('preview');
  const isOut = (slug) => preview || slug < today || (slug === today && +boston.hour >= RELEASE_HOUR);
  const IMG_LINE = /^\s*!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)\s*$/;
  const parseWeeks = (md) => md.replace(/<!--[\s\S]*?-->/g, '').replace(/^# .*$/m, '')
    .split(/^## /m).map(s => s.trim()).filter(Boolean).map(w => {
      const lines = w.split('\n'), title = lines.shift().trim();
      let m = title.match(/^week ending\s+(?:fri(?:day)?,?\s+)?(.+)$/i), slug = m ? toSlug(m[1]) : '';
      if (!slug && (m = title.match(/^week of\s+(.+)$/i)) && toSlug(m[1])) slug = addDays(toSlug(m[1]), 4);   // an old heading, dated by its Monday
      const b = lines.findIndex(l => /^\s*[-*+]\s/.test(l)), top = b < 0 ? lines : lines.slice(0, b);
      return {
        title, slug,
        para: top.filter(l => !IMG_LINE.test(l)).join('\n').trim(),
        pics: top.map(l => l.match(IMG_LINE)).filter(Boolean).map(([, alt, src, cap]) => ({ alt, src, cap: cap || alt })),
        bullets: b < 0 ? '' : lines.slice(b).join('\n').trim(),
      };
    }).filter(w => !w.slug || isOut(w.slug));
  const weekHref = (slug) => `week.html?w=${slug}${preview ? '&preview' : ''}`;
  const getText = (url) => fetch(url, { cache: 'no-cache' }).then(r => (r.ok ? r.text() : null)).catch(() => null);
  const writeUp = (slug) => getText(`updates/${slug}.md`);
  // Photos made by tools/build_images.py come as img/<slug>-1600.jpg plus -900 and .webp copies; anything else is used as is.
  const built = (src) => /^img\/[\w-]+-1600\.jpg$/.test(src);
  const photo = (src, sizes, loading = 'lazy') => {
    if (!built(src)) return `<img src="${esc(src)}" alt="" loading="${loading}" decoding="async">`;
    const b = src.slice(0, -'-1600.jpg'.length);
    return `<picture><source type="image/webp" srcset="${b}-900.webp 900w, ${b}-1600.webp 1600w" sizes="${sizes}">` +
      `<img src="${b}-900.jpg" srcset="${b}-900.jpg 900w, ${b}-1600.jpg 1600w" sizes="${sizes}" alt="" loading="${loading}" decoding="async"></picture>`;
  };

  const fits = (src) => /\.(png|svg)$/i.test(src);       // renders and logos are shown whole, not cropped
  const thumbs = (pics, big) => `<div class="week-pics n${Math.min(3, pics.length)}" aria-hidden="true">${pics.slice(0, 3).map((p, i) =>
    `<div class="wk-pic${fits(p.src) ? ' fit' : ''}">${photo(p.src, big ? `(max-width: 1020px) ${i ? 50 : 100}vw, ${i ? 270 : 520}px` : '(max-width: 680px) 30vw, 150px')}</div>`).join('')}</div>`;
  /* [the opening sentences of a paragraph, as many whole ones as fit in max characters (but never just a short one), and what's left] */
  const opening = (para, max) => {
    const flat = para.replace(/\s+/g, ' ').trim();
    const rest = flat.split(/(?<=[.!?])(?<!\b(?:Dr|St|Mr|Ms|Mrs|vs|No|Fig|approx)\.)\s+(?=[A-Z(“"])/);
    let open = rest.shift();
    while (rest.length && (open.length < 100 || open.length + 1 + rest[0].length <= max)) open += ` ${rest.shift()}`;
    const whole = (t) => (t.match(/\*\*/g) || []).length % 2 === 0 && (t.match(/\[/g) || []).length === (t.match(/\]/g) || []).length;
    return whole(open) ? [open, rest.join(' ')] : [flat, ''];      // never cut through a link or bold words
  };

  const upd = document.querySelector('[data-updates]');
  if (upd) {
    const fail = () => { upd.innerHTML = `<p class="lead">The updates didn't load. Read them <a href="${GH_UPD}">on GitHub</a>.</p>`; };
    getText(upd.dataset.src).then(md => {
      if (md == null || !window.marked) return fail();
      const weeks = parseWeeks(md);
      if (!weeks.length) { upd.innerHTML = '<p class="lead">The first weekly update comes out on Friday.</p>'; return; }
      /* the newest week in full view, then the older ones as rows: the start of each paragraph and its photos */
      upd.innerHTML = weeks.map((w, i) => {
        const top = i === 0, date = w.slug ? dayName(w.slug, { month: 'short', day: 'numeric', year: 'numeric' }) : esc(w.title);
        const more = w.slug ? `<a class="week-more" href="${weekHref(w.slug)}">See the full week →</a>` : '';
        const text = w.para ? `<p>${window.marked.parseInline(opening(w.para, top ? 430 : 270)[0])}</p>` : window.marked.parse(w.bullets);   // no paragraph yet: its bullets
        return `<article class="week${top ? ' top' : ''}${more ? ' has-more' : ''}${w.pics.length ? '' : ' bare'} reveal"${w.slug ? ` data-slug="${w.slug}"` : ''}>` +
          `<div class="week-date">${top ? '<span class="chip built">Newest</span>' : ''}<span class="label">${w.slug ? 'Week ending' : ''}</span><h2>${date}</h2></div>` +
          `<div class="week-body">${text}${more}</div>${w.pics.length ? thumbs(w.pics, top) : ''}</article>`;
      }).join('');
      // a week with no photos of its own borrows its write-up's
      weeks.filter(w => w.slug && !w.pics.length).forEach(w => writeUp(w.slug).then(full => {
        const pics = full ? [...full.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)].map(m => ({ src: m[1] })) : [];
        const card = upd.querySelector(`.week[data-slug="${w.slug}"]`);
        if (pics.length && card) { card.insertAdjacentHTML('beforeend', thumbs(pics, card.classList.contains('top'))); card.classList.remove('bare'); }
      }));
    });
  }

  /* Home page: the newest week that's out, as one card (its paragraph as plain text and its first photo).
     It follows the same Friday 5 pm release as the Updates page, and stays hidden if nothing loads. */
  const latest = document.querySelector('[data-latest]');
  if (latest) {
    getText(latest.dataset.src).then(md => {
      const w = md ? parseWeeks(md).find(x => x.slug && x.para) : null;
      if (!w) return;
      const plain = (s) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim();
      latest.querySelector('[data-latest-date]').textContent = `Week ending ${dayName(w.slug, { month: 'short', day: 'numeric', year: 'numeric' })}`;
      latest.querySelector('[data-latest-para]').textContent = plain(w.para);
      latest.querySelector('[data-latest-link]').href = weekHref(w.slug);
      const box = latest.querySelector('[data-latest-pic]'), pic = w.pics[0];
      if (pic) { box.innerHTML = photo(pic.src, '(max-width: 680px) 90vw, 320px'); box.classList.toggle('fit', fits(pic.src)); }
      else box.remove();
      latest.hidden = false;
    });
  }

  /* ── Photo viewer ─────────────────────────────────────────────────────────
     openPhotos(items, i, thumbOf): items are { src, alt, cap, sub }. The photo grows out of the picture that
     was clicked (where the browser can), arrow keys and swipes step through, Esc or a click beside it closes. */
  let photos = null;
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const openPhotos = (items, start, thumbOf = () => null) => {
    if (!photos) {
      const dlg = document.createElement('dialog');
      dlg.className = 'lightbox';
      dlg.setAttribute('aria-label', 'Photo');
      dlg.innerHTML = `<figure><figcaption></figcaption></figure><span class="lb-count" aria-live="polite"></span>
        <button type="button" class="lb-btn lb-close" aria-label="Close photo">×</button><button type="button" class="lb-btn lb-prev" aria-label="Previous photo">‹</button><button type="button" class="lb-btn lb-next" aria-label="Next photo">›</button>`;
      document.body.appendChild(dlg);
      const $ = (q) => dlg.querySelector(q), fig = $('figure'), cap = $('figcaption'), count = $('.lb-count'), prev = $('.lb-prev'), next = $('.lb-next');
      const img = document.createElement('img');      // added on first open, once it has a src
      const p = photos = { items: [], at: 0, thumbOf: null };
      p.show = (i) => {
        p.at = (i + p.items.length) % p.items.length;
        const it = p.items[p.at], many = p.items.length > 1;
        img.src = it.src; img.alt = it.alt || '';
        cap.innerHTML = (it.sub ? `<strong>${esc(it.cap)}</strong><span>${esc(it.sub)}</span>` : esc(it.cap || ''));
        if (!img.isConnected) fig.prepend(img);
        count.textContent = many ? `${p.at + 1} / ${p.items.length}` : '';
        prev.hidden = next.hidden = !many;
        if (many) [1, -1].forEach(d => { new Image().src = p.items[(p.at + d + p.items.length) % p.items.length].src; });
      };
      /* grow from the thumbnail, and shrink back to it */
      const morph = async (from, to, change) => {
        if (!document.startViewTransition || reduce || !from()) return change();
        const a = from(); a.style.viewTransitionName = 'photo';
        const vt = document.startViewTransition(() => { a.style.viewTransitionName = ''; change(); const b = to(); if (b) b.style.viewTransitionName = 'photo'; });
        await vt.finished.catch(() => {});
        [img, a, to()].forEach(e => { if (e) e.style.viewTransitionName = ''; });
      };
      const thumb = () => { const t = p.thumbOf && p.thumbOf(p.at), r = t && t.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? t : null; };
      p.open = async (i) => {
        p.show(i);
        await Promise.race([img.decode().catch(() => {}), wait(350)]);
        morph(thumb, () => img, () => dlg.showModal());
      };
      const close = () => morph(() => img, thumb, () => dlg.close());
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.tagName === 'FIGURE') close(); });
      $('.lb-close').addEventListener('click', close);
      prev.addEventListener('click', () => p.show(p.at - 1));
      next.addEventListener('click', () => p.show(p.at + 1));
      dlg.addEventListener('keydown', (e) => { if (p.items.length < 2) return; if (e.key === 'ArrowLeft') p.show(p.at - 1); else if (e.key === 'ArrowRight') p.show(p.at + 1); });
      let x0 = null;
      dlg.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
      dlg.addEventListener('touchend', (e) => { if (x0 === null || p.items.length < 2) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 44) p.show(p.at + (dx < 0 ? 1 : -1)); x0 = null; });
    }
    photos.items = items; photos.thumbOf = thumbOf;
    photos.open(start);
  };
  // the weekly pages' photo buttons carry their own full-size picture and caption
  const lightbox = (buttons) => buttons.forEach((b, i) => b.addEventListener('click', () =>
    openPhotos(buttons.map(x => ({ src: x.dataset.full, alt: x.dataset.alt, cap: x.dataset.cap })), i, (k) => buttons[k].querySelector('img'))));

  /* Every still picture on a build-log card, and any <figure data-photo>, opens in the viewer */
  const biggest = (img) => {
    const src = img.closest('picture')?.querySelector('source')?.srcset || img.srcset;
    if (!src) return img.src;
    const all = src.split(',').map(s => s.trim().split(/\s+/));
    return all.sort((a, b) => (parseInt(b[1], 10) || 0) - (parseInt(a[1], 10) || 0))[0][0];
  };
  const shots = [...document.querySelectorAll('.log-card .ph:not([data-video]):not(.blank), figure[data-photo]')].filter(el => el.querySelector('img'));
  shots.forEach(el => {
    const img = el.querySelector('img'), b = document.createElement('button');
    b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-label', `Open photo: ${img.alt}`);
    b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.2 2.8 9 7M6.5 13.5h-4v-4M2.8 13.2 7 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    (img.closest('picture') || img).after(b);
    b.addEventListener('click', () => {
      const box = el.closest('[data-strip], [data-log-grid], [data-photos]');
      const group = box ? shots.filter(x => box.contains(x) && x.offsetParent) : [el];
      openPhotos(group.map(x => {
        const im = x.querySelector('img'), card = x.closest('.log-card');
        if (!card) return { src: x.dataset.full || biggest(im), alt: im.alt, cap: x.dataset.photo || x.querySelector('figcaption')?.textContent || im.alt };
        const when = card.querySelector('.row > span')?.textContent.replace(/\u00a0/g, ' ') || '', chip = card.querySelector('.chip')?.textContent || '';
        return { src: x.dataset.full || biggest(im), alt: im.alt, cap: card.querySelector('h3').textContent, sub: [when, chip].filter(Boolean).join(' · ') };
      }), group.indexOf(el), (k) => group[k].querySelector('img'));
    });
  });

  /* week.html?w=YYYY-MM-DD (the week's Friday) */
  const wk = document.querySelector('[data-week]');
  if (wk) {
    let slug = new URLSearchParams(location.search).get('w') || '';
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(slug);
    if (valid && new Date(`${slug}T12:00:00Z`).getUTCDay() === 1) slug = addDays(slug, 4);   // older links used the week's Monday
    const head = document.querySelector('[data-week-head]');
    const missing = (msg) => { wk.innerHTML = `<p class="lead">${msg} See <a href="updates.html">all the weekly updates</a>.</p>`; };
    Promise.all([getText('UPDATES.md'), valid && isOut(slug) ? writeUp(slug) : Promise.resolve(null)]).then(([md, full]) => {
      if (!window.marked) return missing("This week didn't load.");
      if (valid && !isOut(slug)) return missing(`This week's update comes out on ${dayName(slug, { weekday: 'long', month: 'long', day: 'numeric' })}.`);
      const weeks = md ? parseWeeks(md).filter(w => w.slug) : [];
      const i = weeks.findIndex(w => w.slug === slug);
      const week = weeks[i];
      // a week that ran past its Friday (the one ending Sunday, Dec 6, 2026) keeps its Friday's old link working
      const later = week || full ? null : weeks.filter(w => w.slug > slug && w.slug <= addDays(slug, 6)).pop();
      if (later) return location.replace(weekHref(later.slug));
      if (!week && !full) return missing("We couldn't find that week.");
      const label = `Week ending ${dayName(slug, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}`;
      document.title = `${label} — D.R.E.A.M.S`;
      head.querySelector('[data-wk-kicker]').textContent = label;

      // the write-up, if there is one: "# Headline", then sections; image-only paragraphs become galleries
      const body = document.createElement('div');
      body.innerHTML = full ? window.marked.parse(full) : '';
      const h1 = body.querySelector('h1');
      head.querySelector('[data-wk-title]').textContent = h1 ? h1.textContent : `The week ending ${dayName(slug, { month: 'long', day: 'numeric' })}`;
      if (h1) h1.remove();
      // the lead is the week's paragraph; an older write-up's own opening paragraph gives way to it
      const intro = body.firstElementChild, introText = intro && intro.tagName === 'P' && !intro.querySelector('img');
      const lead = head.querySelector('[data-wk-lead]');
      let rest = '';                                                   // what doesn't fit up there opens the page below
      if (week && week.para) { let open; [open, rest] = opening(week.para, 330); lead.innerHTML = window.marked.parseInline(open); lead.hidden = false; if (introText) intro.remove(); }
      else if (introText) { lead.innerHTML = intro.innerHTML; lead.hidden = false; intro.remove(); }

      const figure = (p, one) => `<figure><button type="button" class="ph" data-full="${esc(p.src)}" data-alt="${esc(p.alt)}" data-cap="${esc(p.cap)}" aria-label="Open photo: ${esc(p.alt || 'photo')}">` +
        `${photo(p.src, one ? '(max-width: 1020px) 100vw, 900px' : '(max-width: 680px) 100vw, 620px')}</button>${p.cap ? `<figcaption>${esc(p.cap)}</figcaption>` : ''}</figure>`;
      const gallery = (pics) => `<div class="gallery${pics.length === 1 ? ' one' : ''}">${pics.map(p => figure(p, pics.length === 1)).join('')}</div>`;
      const shown = new Set((week ? week.pics : []).map(p => p.src));     // a photo the week already shows isn't repeated below
      body.querySelectorAll('p').forEach(p => {
        const imgs = [...p.querySelectorAll('img')];
        if (!imgs.length || p.textContent.trim()) return;
        const pics = imgs.map(im => ({ src: im.getAttribute('src'), alt: im.getAttribute('alt') || '', cap: im.getAttribute('title') || im.getAttribute('alt') || '' })).filter(x => !shown.has(x.src));
        if (!pics.length) return p.remove();
        const g = document.createElement('div');
        g.innerHTML = gallery(pics);
        p.replaceWith(g.firstElementChild);
      });

      /* the rest of the paragraph beside what we did, the week's photos, then the write-up: each "## Section" with
         its heading in the left column */
      const paras = []; while (rest) { const [t, r] = opening(rest, 420); paras.push(`<p>${window.marked.parseInline(t)}</p>`); rest = r; }
      const did = week && week.bullets ? `<div class="wk-short"><h2 class="label">What we did</h2><div class="week-body">${window.marked.parse(week.bullets)}</div></div>` : '';
      const secs = [];
      [...body.children].forEach(el => {
        if (el.tagName === 'H2' || !secs.length) secs.push({ h: el.tagName === 'H2' ? el : null, els: [] });
        if (el.tagName !== 'H2') secs[secs.length - 1].els.push(el.outerHTML);
      });
      wk.innerHTML = (paras.length || did ? `<div class="wk-top${paras.length ? '' : ' one'}">${paras.length ? `<div class="wk-rest">${paras.join('')}</div>` : ''}${did}</div>` : '') +
        (week && week.pics.length ? gallery(week.pics) : '') +
        secs.map(x => `<section class="wk-sec"${x.h ? ` data-nav="${esc(x.h.textContent)}"` : ''}>${x.h ? x.h.outerHTML : ''}<div class="wk-col">${x.els.join('')}</div></section>`).join('') +
        '<nav class="wk-nav" aria-label="Other weeks"></nav>';
      sounding();

      // the first photo moves into the page head's blob (it still opens full size, first in the viewer)
      const first = wk.querySelector('.gallery figure');
      let cover = null;
      if (first) {
        const b = first.querySelector('.ph'), g = first.parentElement;
        first.remove();
        if (!g.children.length) g.remove(); else if (g.children.length === 1) g.classList.add('one');
        const bg = head.querySelector('.bg');
        bg.innerHTML = `<button type="button" class="ph-head" aria-label="${esc(b.getAttribute('aria-label'))}"><img src="${esc(b.dataset.full)}" alt=""></button>`;
        cover = bg.querySelector('.ph-head');
        Object.assign(cover.dataset, b.dataset);
        const hi = cover.querySelector('img');
        const show = () => { if (hi.naturalWidth) head.style.setProperty('--ar', (hi.naturalWidth / hi.naturalHeight).toFixed(3)); bg.hidden = false; };
        if (hi.complete) show(); else hi.addEventListener('load', show, { once: true });
      }
      lightbox([...(cover ? [cover] : []), ...wk.querySelectorAll('.gallery .ph')]);
      // each photo sizes its slot from its own proportions, so a row of mixed photos lines up without cropping
      wk.querySelectorAll('.gallery img').forEach(im => {
        const fit = () => { const ar = im.naturalWidth / im.naturalHeight; if (!ar) return; im.closest('figure').style.setProperty('--ar', ar.toFixed(3)); im.closest('.gallery').classList.toggle('tall', ar < 1.25 && !!im.closest('.gallery.one')); };
        if (im.complete) fit(); else im.addEventListener('load', fit, { once: true });
      });

      // the older and newer weeks that are out
      const link = (w, rel) => w ? `<a class="wk-${rel}" href="${weekHref(w.slug)}"><span class="label">${rel === 'older' ? '← Older' : 'Newer →'}</span><strong>Week ending ${dayName(w.slug, { month: 'short', day: 'numeric' })}</strong></a>` : '<span></span>';
      wk.querySelector('.wk-nav').innerHTML = `${link(i >= 0 ? weeks[i + 1] : null, 'older')}<a class="wk-all btn btn-ghost" href="updates.html">All updates</a>${link(i > 0 ? weeks[i - 1] : null, 'newer')}`;
    });
  }

  /* ── Build-log filters ───────────────────────────────────────────────── */
  const grid = document.querySelector('[data-log-grid]');
  if (grid) {
    const cards = [...grid.querySelectorAll('.log-card')];
    const count = document.querySelector('[data-log-count]');
    const more = document.querySelector('[data-log-more]');
    const LIMIT = 10;  // the rest open with "Show all"
    const state = { v: 'all', s: 'all', all: false };
    const apply = () => {
      let n = 0;
      cards.forEach(c => { const match = (state.v === 'all' || c.dataset.v === state.v) && (state.s === 'all' || c.dataset.s === state.s); c.hidden = !match || (!state.all && n >= LIMIT); if (match) n++; });
      if (count) count.textContent = `${n} of ${cards.length} entries`;
      if (more) { more.hidden = n <= LIMIT; more.textContent = state.all ? 'Show fewer' : `Show all ${n} entries`; more.setAttribute('aria-expanded', state.all); }
    };
    /* the cards that stay glide to their new places, and the others fade (where the browser can) */
    const glide = (change) => {
      if (!document.startViewTransition || reduce) return change();
      const tag = () => cards.forEach((c, i) => { const r = c.getBoundingClientRect(); c.style.viewTransitionName = r.width && r.bottom > 0 && r.top < innerHeight ? `card-${i}` : ''; });
      tag();
      document.startViewTransition(() => { change(); tag(); }).finished.catch(() => {}).then(() => cards.forEach(c => { c.style.viewTransitionName = ''; }));
    };
    if (more) more.addEventListener('click', () => glide(() => { state.all = !state.all; apply(); if (!state.all) grid.scrollIntoView({ block: 'start', behavior: 'instant' }); }));
    document.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
      const [k, v] = btn.dataset.filter.split(':');
      state[k] = v;
      document.querySelectorAll(`[data-filter^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b === btn));
      glide(apply);
    }));
    apply();
  }
})();
