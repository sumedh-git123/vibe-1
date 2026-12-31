/* BidMate site. Plain JS, no dependencies. */
(() => {
  'use strict';

  /* =====================================================================
     EDIT HERE. The numbers and sample data behind the ROI calculator and
     the demo live in this one block, so nothing has to be hunted for.
     ===================================================================== */

  // ROI calculator. Every output number traces back to one of these.
  const ASSUMPTIONS = {
    margin: 0.06,              // typical net margin on an electrical bid (6%)
    bidmateCapacityLift: 1.5,  // x more sets bid in the same hours with BidMate doing the counting groundwork.
                               // This is the biggest lever in the whole result. The spec started at 2.5; 1.5 is the
                               // cautious pick because 2.5 shows an eye-rolling number at the default inputs. Tune it.
    handHoursPerSet: 5,        // hours to take off one set by hand (placeholder, confirm)
    reviewShare: 0.4,          // share of that time still spent reviewing and approving with BidMate (placeholder, confirm)
    roundTo: 1000              // headline dollars are rounded to this, to avoid false precision
  };
  // FOUNDER: swap for your own blog post when you have one.
  const ARTICLE_URL = 'https://www.simprogroup.com/blog/ai-for-electrical-estimating';

  // The tour's sample buildings, prices and rates live at the top of tour.js.

  // Analytics hook. The site has no analytics yet: events go to window.dataLayer if you add Google Tag Manager,
  // and do nothing otherwise. Swap in your own tracker here.
  const track = (name, data = {}) => {
    try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: name }, data)); } catch (_) { /* ignore */ }
  };
  const money = v => '$' + Math.round(v).toLocaleString('en-US');


  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ramp = (v, a, b) => clamp((v - a) / (b - a));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 640px), (pointer: coarse)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);

  /* ---------- Nav ---------- */
  const nav = $('[data-nav]');
  const onNav = () => nav.classList.toggle('is-solid', scrollY > 40);
  addEventListener('scroll', onNav, { passive: true });
  onNav();

  /* ---------- Hero: the drawn sheet ---------- */
  const plan = $('[data-plan]');
  const circuits = [];

  function buildPlan() {
    const g = el('g', {}, plan);
    for (let x = 0; x <= 1600; x += 50) el('line', { x1: x, y1: 0, x2: x, y2: 1000, class: 'grid' }, g);
    for (let y = 0; y <= 1000; y += 50) el('line', { x1: 0, y1: y, x2: 1600, y2: y, class: 'grid' }, g);

    const rooms = [
      [200, 150, 600, 450], [600, 150, 1000, 450], [1000, 150, 1400, 450],
      [200, 550, 520, 850], [520, 550, 880, 850], [880, 550, 1150, 850], [1150, 550, 1400, 850]
    ];
    el('rect', { x: 200, y: 150, width: 1200, height: 700, class: 'wall' }, g);
    rooms.forEach(([x1, y1, x2, y2]) => el('rect', { x: x1, y: y1, width: x2 - x1, height: y2 - y1, class: 'wall-thin' }, g));
    el('path', { d: 'M200 450H1400M200 550H1400', class: 'wall' }, g);
    // doors
    rooms.forEach(([x1, y1, x2, y2]) => {
      const cx = (x1 + x2) / 2, top = y1 < 500;
      const y = top ? 450 : 550, r = 34, dir = top ? -1 : 1;
      el('path', { d: `M${cx - r} ${y}A${r} ${r} 0 0 ${top ? 1 : 0} ${cx} ${y + dir * r}V${y}`, class: 'wall-thin' }, g);
    });

    const panel = [250, 500];
    el('rect', { x: panel[0] - 22, y: panel[1] - 14, width: 44, height: 28, rx: 3, class: 'panel' }, g);

    const runs = el('g', {}, plan);
    const fxLayer = el('g', {}, plan);

    rooms.forEach(([x1, y1, x2, y2], i) => {
      const cols = Math.max(2, Math.round((x2 - x1) / 130));
      const rowsN = 2;
      const pts = [];
      for (let r = 0; r < rowsN; r++) {
        const row = [];
        for (let c = 0; c < cols; c++) {
          row.push([x1 + (x2 - x1) * (c + .5) / cols, y1 + (y2 - y1) * (r + .5) / rowsN]);
        }
        const top = y1 < 500;
        // snake so the run starts near the door
        const order = top ? rowsN - 1 - r : r;
        pts[order] = (order % 2) ? row.reverse() : row;
      }
      const fixtures = pts.flat();
      const top = y1 < 500;
      const doorX = (x1 + x2) / 2;
      const verts = [panel, [panel[0], 500], [doorX, 500], [doorX, fixtures[0][1]], [fixtures[0][0], fixtures[0][1]]];
      fixtures.slice(1).forEach(([fx, fy]) => {
        const last = verts[verts.length - 1];
        if (last[1] !== fy) verts.push([last[0], fy]);
        verts.push([fx, fy]);
      });
      // cumulative lengths to place each fixture's glow moment
      let total = 0; const cum = [0];
      for (let k = 1; k < verts.length; k++) {
        total += Math.hypot(verts[k][0] - verts[k - 1][0], verts[k][1] - verts[k - 1][1]);
        cum.push(total);
      }
      const d = 'M' + verts.map(v => v.join(' ')).join('L');
      el('path', { d, class: 'run-ghost' }, runs);
      const path = el('path', { d, class: 'run', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, runs);

      const fxEls = fixtures.map(([fx, fy]) => {
        const glow = el('circle', { cx: fx, cy: fy, r: 20, class: 'fx-glow' }, fxLayer);
        const sym = el('g', { class: 'fx' }, fxLayer);
        el('circle', { cx: fx, cy: fy, r: 14 }, sym);
        el('path', { d: `M${fx - 10} ${fy - 10}l20 20M${fx + 10} ${fy - 10}l-20 20` }, sym);
        const vi = verts.findIndex(v => v[0] === fx && v[1] === fy);
        return { glow, sym, at: cum[vi] / total, on: false };
      });

      // receptacles along the walls, drawn but never lit
      const ry = top ? y1 + 16 : y2 - 16;
      for (let k = 1; k < 3; k++) {
        const rx = x1 + (x2 - x1) * k / 3;
        const s = el('g', { class: 'fx' }, fxLayer);
        el('circle', { cx: rx, cy: ry, r: 8 }, s);
        el('path', { d: `M${rx - 3} ${ry - 5}v10M${rx + 3} ${ry - 5}v10` }, s);
      }

      circuits.push({ path, fx: fxEls, a: .1 + i * .095, b: .1 + i * .095 + .17, last: -1 });
    });
  }

  function drawPlan(p) {
    // camera glide: steep and close, easing to a calm overview
    const e = 1 - Math.pow(1 - p, 2);
    const rx = 58 - e * 24, rz = -16 + e * 11, sc = 1.32 - e * .3;
    const tx = 9 - e * 5, ty = 7 - e * 7;
    plan.style.transform = `translate(-50%,-50%) translate3d(${tx}%,${ty}%,0) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${sc})`;
    circuits.forEach(c => {
      const k = Math.round(ramp(p, c.a, c.b) * 1000) / 1000;
      if (k === c.last) return;
      c.last = k;
      c.path.setAttribute('stroke-dashoffset', 1 - k);
      c.fx.forEach(f => {
        const on = k >= f.at - .001 && k > 0;
        if (on !== f.on) {
          f.on = on;
          f.sym.classList.toggle('on', on);
          f.glow.classList.toggle('on', on);
        }
      });
    });
  }

  buildPlan();

  /* ---------- Split headings into words for the rising, unblurring entrance ---------- */
  function splitWords(root) {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const parts = ch.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(t => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.textContent = t; s.style.setProperty('--wi', i++);
            frag.appendChild(s);
          });
          node.replaceChild(frag, ch);
        } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
      });
    };
    walk(root);
  }
  $$('[data-reveal="mask"]').forEach(splitWords);

  /* ---------- The film: one image sequence behind the whole site ----------
     Frames are plain images drawn to a fixed canvas, so they work in every
     browser and on phones. Fallback when the video can't play. */
  const hero = $('[data-hero]');
  const root = document.documentElement;
  const staticHero = reduced;
  const FILM = small ? { dir: 'm', n: 53 } : { dir: 'd', n: 79 };
  const canvas = $('[data-film]'), ctx = canvas.getContext('2d'), veil = $('[data-veil]');
  const frames = new Array(FILM.n);
  let filmReady = false, drawnIdx = -1, cw = 0, ch = 0;

  const noFilm = () => root.classList.add('no-film');
  if (staticHero) { root.classList.add('static-hero'); drawPlan(1); }

  function sizeCanvas() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cw = Math.round(innerWidth * dpr); ch = Math.round(innerHeight * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; drawnIdx = -1; }
  }
  function nearest(i) {
    for (let d = 0; d < FILM.n; d++) {
      if (frames[i - d]) return i - d;
      if (frames[i + d]) return i + d;
    }
    return -1;
  }
  function paint(im, alpha) {
    const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    const x = (cw - w) * (small ? .62 : .5), y = (ch - h) / 2;   // phones keep the lit circuit in view
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, x, y, w, h);
    ctx.globalAlpha = 1;
  }
  // Float frame position: the two neighbouring frames are cross-blended,
  // so motion stays smooth however slowly the page is scrolled.
  let lastFi = 0;
  function drawFrame(fi) {
    lastFi = fi;
    const i0 = Math.floor(fi), i1 = Math.min(FILM.n - 1, i0 + 1), frac = fi - i0;
    const key = i0 + Math.round(frac * 24) / 24;
    if (key === drawnIdx) return;
    const a = frames[i0], b = frames[i1];
    if (a && b) {
      drawnIdx = key;
      paint(a, 1);
      if (frac > .02 && i1 !== i0) paint(b, frac);
      return;
    }
    const k = nearest(Math.round(fi));
    if (k < 0) return;
    drawnIdx = -2 - k;
    paint(frames[k], 1);
  }

  function loadFrame(i) {
    return new Promise(res => {
      if (frames[i]) return res();
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { frames[i] = im; res(); };
      im.onerror = () => res();
      im.src = `assets/film/${FILM.dir}/${String(i + 1).padStart(3, '0')}.webp`;
    });
  }
  async function loadFilm() {
    const loader = $('[data-loader]'), bar = $('[data-loader-bar]');
    const showTimer = setTimeout(() => { loader.hidden = false; }, 600);
    await loadFrame(0);
    if (!frames[0]) { clearTimeout(showTimer); loader.hidden = true; noFilm(); render(); return; }
    sizeCanvas();
    filmReady = true;
    root.classList.add('has-film');
    render();
    drawnIdx = -1; drawFrame(0);
    if (staticHero) {                       // reduced motion: rest on the finished frame
      await loadFrame(FILM.n - 1); drawnIdx = -1; drawFrame(FILM.n - 1);
      clearTimeout(showTimer); loader.hidden = true; return;
    }
    // coarse pass first so scrubbing works almost at once, then fill the gaps
    const order = [], seen = new Set([0]);
    for (const step of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < FILM.n; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    }
    if (!seen.has(FILM.n - 1)) order.push(FILM.n - 1);
    const firstPass = Math.ceil(FILM.n / 8);
    let done = 0, next = 0;
    const worker = async () => {
      while (next < order.length) {
        await loadFrame(order[next++]);
        done++;
        if (done <= firstPass) bar.style.strokeDashoffset = 1 - done / firstPass;
        if (done === firstPass) { clearTimeout(showTimer); loader.hidden = true; }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    clearTimeout(showTimer); loader.hidden = true;
    // loop the shot there and back (no jump), only while the first screen is in view
    const cycle = 13000;
    let acc = 0, prev = performance.now();
    const step = t => {
      const dt = Math.min(100, t - prev); prev = t;
      if (heroInView()) {
        acc = (acc + dt) % cycle;
        const k = acc / (cycle / 2);
        drawFrame((k <= 1 ? k : 2 - k) * (FILM.n - 1));
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // The background is the same on every section: it never zooms or shifts with scrolling.
  // On the first screen the film shows at full strength; over that first
  // screen of scrolling it eases to a soft backdrop, then never changes again.
  const VEIL_TOP = .06, VEIL = .6;
  function render() {
    if (!filmReady) { veil.style.opacity = 1; return; }
    const k = clamp(scrollY / (innerHeight * .9)), e = k * k * (3 - 2 * k);
    veil.style.opacity = (VEIL_TOP + (VEIL - VEIL_TOP) * e).toFixed(3);
  }
  let veilQueued = false;
  addEventListener('scroll', () => {
    if (veilQueued) return; veilQueued = true;
    requestAnimationFrame(() => { veilQueued = false; render(); });
  }, { passive: true });

  /* The clean film loops on the first screen (muted, no audio track; the file
     plays forward then backward, so the loop has no jump). It pauses once the
     visitor scrolls past the first screen. A watchdog checks that the video
     is really moving; if not, the same shot plays from still frames instead. */
  const vid = $('[data-hero-video]');
  const heroInView = () => scrollY < innerHeight * .9;
  function startFilm() {
    if (saveData) { vid.remove(); noFilm(); render(); drawPlan(1); return; }
    if (staticHero) { vid.remove(); loadFilm(); return; }   // reduced motion: the finished drawing, no playback
    let settled = false;
    const fallback = () => {
      if (settled) return; settled = true;
      try { vid.pause(); } catch (_) {}
      vid.remove(); root.classList.remove('has-video'); loadFilm();
    };
    const mp4 = vid.canPlayType('video/mp4; codecs="avc1.640033"');
    vid.muted = true; vid.defaultMuted = true; vid.volume = 0; vid.loop = true;
    vid.setAttribute('autoplay', '');
    vid.src = mp4 ? 'assets/media/film.mp4' : 'assets/media/film.webm';
    vid.addEventListener('error', fallback, { once: true });
    const tryPlay = () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}); };
    vid.addEventListener('loadeddata', tryPlay, { once: true });
    tryPlay();
    // watchdog: the video must actually be moving within 6 seconds
    const t0 = vid.currentTime;
    setTimeout(() => {
      if (settled) return;
      if (vid.currentTime > t0 + .2) {
        settled = true; filmReady = true;
        root.classList.add('has-film', 'has-video'); render();
      } else fallback();
    }, 6000);
    vid.addEventListener('playing', () => {
      if (settled) return;
      filmReady = true; root.classList.add('has-film', 'has-video'); render();
    }, { once: true });
    // pause below the first screen, resume back at the top
    addEventListener('scroll', () => {
      if (!vid.isConnected) return;
      if (heroInView()) { if (vid.paused) tryPlay(); } else if (!vid.paused) vid.pause();
    }, { passive: true });
  }
  addEventListener('resize', () => { if (filmReady && !root.classList.contains('has-video')) { sizeCanvas(); drawnIdx = -1; drawFrame(lastFi); } });
  render();
  startFilm();

  /* ---------- Reveals ---------- */
  $$('.step-art .draw > *').forEach(n => n.setAttribute('pathLength', 1));
  const groups = new Map();
  $$('[data-reveal]').forEach(n => {
    const list = groups.get(n.parentElement) || [];
    list.push(n); groups.set(n.parentElement, list);
    n.style.setProperty('--d', (list.length - 1) * .08 + 's');
  });
  if (reduced || !('IntersectionObserver' in window)) {
    $$('[data-reveal]').forEach(n => n.classList.add('in'));
  } else {
    // A masked element has no visible area yet, so it is triggered by its parent.
    const targets = new Map();
    $$('[data-reveal]').forEach(n => {
      const t = n.dataset.reveal === 'mask' ? n.parentElement : n;
      targets.set(t, (targets.get(t) || []).concat(n));
    });
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        (targets.get(en.target) || []).forEach(n => n.classList.add('in'));
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    targets.forEach((_, t) => io.observe(t));
  }

  /* ---------- Stat numbers count up once, from a visible resting value ---------- */
  if (!reduced && 'IntersectionObserver' in window) {
    const nums = $$('[data-count]');
    const run = n => {
      const end = +n.dataset.count, t0 = performance.now(), dur = 1300;
      const step = t => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        n.textContent = Math.round(end * e);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const so = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      so.unobserve(en.target);
      $$('[data-count]', en.target).forEach(run);
    }), { threshold: .4 });
    $$('.stat').forEach(s => so.observe(s));
  }

  /* ---------- The copper thread down the page ---------- */
  const rest = $('.rest'), thread = $('[data-thread]'), tpath = $('[data-thread-path]');
  let nodes = [];
  function layoutThread() {
    if (getComputedStyle(thread).display === 'none') return;
    const rr = rest.getBoundingClientRect();
    const wrap = $('.section .wrap:not(.narrow)') || $('.section .wrap');
    const wx = wrap.getBoundingClientRect().left - rr.left;
    const x = Math.max(18, wx - 34);
    thread.setAttribute('viewBox', `0 0 ${rr.width} ${rest.offsetHeight}`);
    $$('circle', thread).forEach(c => c.remove());
    let d = `M${x} 0`;
    nodes = $$('[data-node]').map(sec => {
      const eb = $('.eyebrow', sec) || sec;
      const y = eb.getBoundingClientRect().top - rr.top + 7;
      d += `V${y}h14m-14 0`;
      const c = el('circle', { cx: x, cy: y, r: 4.5, fill: '#F6F1E7', stroke: '#1D5BD8', 'stroke-width': 1.5, opacity: .35 }, thread);
      return { y, c, on: false };
    });
    d += `V${rest.offsetHeight - 40}`;
    tpath.setAttribute('d', d);
    onThread();
  }
  function onThread() {
    if (!nodes.length) return;
    const rr = rest.getBoundingClientRect();
    const reach = innerHeight * .62 - rr.top;
    tpath.style.strokeDashoffset = 1 - clamp(reach / rest.offsetHeight);
    nodes.forEach(n => {
      const on = reach >= n.y;
      if (on !== n.on) { n.on = on; n.c.setAttribute('opacity', on ? 1 : .35); n.c.setAttribute('fill', on ? '#1D5BD8' : '#F6F1E7'); }
    });
  }
  addEventListener('scroll', onThread, { passive: true });
  addEventListener('resize', layoutThread);
  addEventListener('load', layoutThread);
  if (document.fonts) document.fonts.ready.then(layoutThread);
  layoutThread();

  /* ---------- Dust: whisper-level drift ---------- */
  const cv = $('.dust');
  if (!reduced && cv.getContext) {
    const ctx = cv.getContext('2d');
    let w, h, dots = [], dpr = Math.min(2, devicePixelRatio || 1), live = true;
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = Array.from({ length: small ? 18 : 42 }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.3 + .3,
        vx: (Math.random() - .5) * .08, vy: -Math.random() * .12 - .02, a: Math.random() * .35 + .08,
        warm: Math.random() < .25
      }));
    };
    const frame = () => {
      if (!live) return;
      ctx.clearRect(0, 0, w, h);
      dots.forEach(d => {
        d.x += d.vx; d.y += d.vy;
        if (d.y < -4) { d.y = h + 4; d.x = Math.random() * w; }
        if (d.x < -4) d.x = w + 4; else if (d.x > w + 4) d.x = -4;
        ctx.globalAlpha = d.a;
        ctx.fillStyle = d.warm ? '#1D5BD8' : '#7F9CC4';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      });
      requestAnimationFrame(frame);
    };
    size(); addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => {
      live = !document.hidden; if (live) requestAnimationFrame(frame);
    });
    requestAnimationFrame(frame);
  }

  /* ---------- ROI calculator: four ranged estimates, a dollar figure ---------- */
  const roi = $('[data-roi]');
  if (roi) {
    const FIELDS = [
      { key: 'setsReceived', label: 'Bid sets you receive a month', min: 5, max: 80, step: 1, value: 25, kind: 'int' },
      { key: 'setsBid', label: 'How many you actually get to bid', min: 1, max: 80, step: 1, value: 10, kind: 'int' },
      { key: 'avgJobValue', label: 'Average job size you bid', min: 50000, max: 3000000, step: 50000, value: 600000, kind: 'usd' },
      { key: 'winRate', label: 'Your win rate on bids you submit', min: 5, max: 60, step: 1, value: 20, kind: 'pct' }
    ];
    const S = {};
    FIELDS.forEach(f => { S[f.key] = f.value; });
    const textOf = { int: v => String(v), usd: v => Math.round(v).toLocaleString('en-US'), pct: v => String(v) };
    const speak = { int: v => v + ' sets', usd: v => money(v), pct: v => v + ' percent' };
    const refs = {};
    const box = $('[data-roi-fields]', roi);

    FIELDS.forEach(f => {
      const wrap = document.createElement('div');
      wrap.className = 'roi-field';
      const id = 'roi-' + f.key;
      wrap.innerHTML =
        '<div class="roi-field-head"><label></label><span class="roi-num-wrap"><span class="roi-aff roi-pre"></span>' +
        '<input class="roi-num" type="text" inputmode="numeric" autocomplete="off"><span class="roi-aff roi-post"></span></span></div>' +
        '<input class="roi-range" type="range">';
      const label = $('label', wrap), num = $('.roi-num', wrap), rng = $('.roi-range', wrap);
      label.textContent = f.label; label.htmlFor = id; num.id = id;
      if (f.kind === 'usd') $('.roi-pre', wrap).textContent = '$';
      if (f.kind === 'pct') $('.roi-post', wrap).textContent = '%';
      num.style.width = f.kind === 'usd' ? '9.6ch' : '3.4ch';   // wide enough for the largest value
      rng.min = f.min; rng.max = f.max; rng.step = f.step;
      rng.setAttribute('aria-label', f.label + ', slider');
      refs[f.key] = { f, num, rng };
      rng.addEventListener('input', () => set(f.key, +rng.value, false));
      num.addEventListener('input', () => {
        const d = num.value.replace(/[^0-9]/g, '');
        if (d === '' || +d < f.min) return;            // wait for a complete number before acting on it
        set(f.key, +d, true);
      });
      num.addEventListener('blur', () => sync());
      num.addEventListener('keydown', e => { if (e.key === 'Enter') num.blur(); });
      box.appendChild(wrap);
    });

    function set(key, v, typing) {
      const f = refs[key].f;
      S[key] = clamp(Math.round(v), f.min, f.max);
      // Sets bid can never be more than sets received: push one with the other.
      if (key === 'setsBid' && S.setsBid > S.setsReceived) S.setsReceived = S.setsBid;
      if (key === 'setsReceived' && S.setsBid > S.setsReceived) S.setsBid = S.setsReceived;
      sync(typing ? key : null);
      update();
    }
    function sync(except) {
      FIELDS.forEach(f => {
        const r = refs[f.key], v = S[f.key];
        if (f.key !== except) r.num.value = textOf[f.kind](v);
        r.rng.value = v;
        r.rng.style.setProperty('--p', ((v - f.min) / (f.max - f.min) * 100).toFixed(1) + '%');
        r.rng.setAttribute('aria-valuetext', speak[f.kind](v));
      });
    }

    // The math. Annual figures. See ASSUMPTIONS at the top of this file.
    function calc(s) {
      const A = ASSUMPTIONS;
      const curWins = s.setsBid * 12 * s.winRate / 100;
      const potSets = Math.min(s.setsReceived, s.setsBid * A.bidmateCapacityLift);   // never more than they receive
      const potWins = potSets * 12 * s.winRate / 100;
      const extraRevenue = (potWins - curWins) * s.avgJobValue;
      return {
        extraRevenue,
        extraProfit: extraRevenue * A.margin,
        extraJobs: potWins - curWins,
        hoursBack: s.setsBid * A.handHoursPerSet * (1 - A.reviewShare)
      };
    }
    const roundTo = (v, n) => Math.round(v / n) * n;

    const heroEl = $('[data-roi-hero]', roi);
    let shown = null, tracked = 0;
    function tween(to) {
      const from = shown == null ? to : shown;
      shown = to;
      if (reduced || from === to) { heroEl.textContent = money(to); return; }
      const t0 = performance.now(), dur = 600;
      const step = t => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        heroEl.textContent = money(from + (to - from) * e);
        if (k < 1 && shown === to) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    function update() {
      const r = calc(S), A = ASSUMPTIONS;
      const none = r.extraRevenue < 500;
      const jobs = Math.floor(r.extraJobs + 1e-9);
      const hero = none ? 0 : roundTo(r.extraRevenue, A.roundTo);
      const profit = none ? 0 : (r.extraProfit >= 10000 ? roundTo(r.extraProfit, A.roundTo) : roundTo(r.extraProfit, 100));
      tween(hero);

      const jobsEl = $('[data-roi-jobs]', roi), profEl = $('[data-roi-profit]', roi), hoursEl = $('[data-roi-hours]', roi);
      const hrs = Math.round(r.hoursBack);
      if (none) {
        jobsEl.innerHTML = 'You already bid nearly every set you receive.';
        profEl.innerHTML = 'For you, BidMate is about time, not volume.';
      } else {
        jobsEl.innerHTML = jobs >= 1
          ? `About <strong>${jobs} more job${jobs === 1 ? '' : 's'}</strong> a year, at your ${S.winRate}% win rate.`
          : `Less than <strong>one more job</strong> a year, at your ${S.winRate}% win rate.`;
        profEl.innerHTML = `About <strong>${money(profit)}</strong> of that is profit, at a ${Math.round(A.margin * 100)}% margin.`;
      }
      hoursEl.innerHTML = `About <strong>${hrs} hours</strong> a month of counting handed back on the sets you already bid.`;

      const why = $('[data-roi-why-text]', roi);
      why.innerHTML = none
        ? `<p><strong>Why this number is what it is.</strong></p>
           <p>You get about ${S.setsReceived} sets a month and you already bid ${S.setsBid} of them. There isn't much left to win.</p>
           <p>For a shop like yours, BidMate is about the hours: the counting groundwork gets done for you, and every number still waits for your approval.</p>`
        : `<p><strong>Why this number is real.</strong></p>
           <p>You get about ${S.setsReceived} sets a month. You can only take off ${S.setsBid} of them by hand, because there aren't enough hours. Every set you don't bid is a job you had no chance of winning.</p>
           <p>At your win rate of ${S.winRate}%, the sets you're turning away would have won you about ${jobs >= 1 ? jobs : 'a fraction of a'} more job${jobs === 1 ? '' : 's'} a year. That's ${money(hero)} in work you never quoted.</p>
           <p>BidMate does the counting groundwork so the same people can get through more sets, without hiring and without trusting a number nobody checked.</p>`;

      clearTimeout(tracked);
      tracked = setTimeout(() => track('roi_calculated', Object.assign({ extra_revenue: hero }, S)), 1500);
    }

    // Accordion: "Why am I losing this much?"
    const whyBtn = $('[data-roi-why]', roi), panel = $('[data-roi-panel]', roi);
    let whyOpened = false;
    whyBtn.addEventListener('click', () => {
      const open = whyBtn.getAttribute('aria-expanded') !== 'true';
      whyBtn.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
      panel.inert = !open;
      panel.setAttribute('aria-hidden', String(!open));
      if (open && !whyOpened) { whyOpened = true; track('roi_why_expanded'); }
    });
    $('[data-roi-article]', roi).href = ARTICLE_URL;

    // "See the assumptions": show the math so a sharp estimator can check it.
    const A = ASSUMPTIONS, list = $('[data-roi-assumptions]');
    if (list) {
      [
        `Net margin on an electrical bid: ${Math.round(A.margin * 100)}%.`,
        `With BidMate doing the counting groundwork, the same people can bid up to ${A.bidmateCapacityLift}x the sets, never more than you receive.`,
        'The extra sets win at the same rate as the ones you bid today.',
        `A set takes about ${A.handHoursPerSet} hours to take off by hand. With BidMate you spend about ${Math.round(A.reviewShare * 100)}% of that reviewing and approving.`,
        `Dollar figures are rounded to the nearest ${money(A.roundTo)}.`
      ].forEach(t => { const li = document.createElement('li'); li.textContent = t; list.appendChild(li); });
    }

    sync();
    update();
  }

  /* ---------- Take a tour: pick a sample or open your own PDF, leave details, then the 3D model and the workbook ----------
     The model, workbook and PDF reader are in tour.js. A visitor's file is read in the browser and never sent. */
  const demo = $('[data-demo]'), T = window.BidMateTour;
  if (demo && T) {
    const panels = { entry: $('[data-state="entry"]', demo), process: $('[data-state="process"]', demo), gate: $('[data-state="gate"]', demo), app: $('[data-state="app"]', demo) };
    const appEl = panels.app, S = { project: null, file: null, pdf: null, view: '3d', viewer: null, sheets: null, model: null, run: 0 };
    const view = v => $(`[data-pane="${v}"]`, appEl);

    function show(name) {
      Object.keys(panels).forEach(k => { panels[k].hidden = k !== name; });
      const top = demo.getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * .55) demo.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(layoutThread, 80);
    }

    /* ---- Entry ---- */
    T.projects.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'demo-sample';
      b.innerHTML = '<span><span class="demo-sample-name"></span><span class="demo-sample-sub"></span></span><span class="demo-sample-go" aria-hidden="true">&rarr;</span>';
      $('.demo-sample-name', b).textContent = p.name;
      $('.demo-sample-sub', b).textContent = p.sub;
      b.addEventListener('click', () => start(i, null));
      $('[data-samples]', demo).appendChild(b);
    });
    const fileIn = $('[data-file]', demo), drop = $('[data-drop]', demo), fileName = $('[data-file-name]', demo), runFile = $('[data-run-file]', demo), fileErr = $('[data-file-err]', demo);
    const sizeOf = f => f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB';
    function setFile(f) {
      S.file = f || null;
      fileErr.hidden = true;
      fileName.textContent = f ? `${f.name} (${sizeOf(f)})` : 'PDF, up to 80 MB';
      runFile.disabled = !f;
      drop.classList.toggle('has-file', !!f);
      if (f) track('demo_file_chosen');
    }
    fileIn.addEventListener('change', () => setFile(fileIn.files[0]));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) setFile(f); });
    runFile.addEventListener('click', () => start(0, S.file));

    function start(i, file) {
      closeApp();
      S.project = T.projects[i]; S.pdf = null;
      const run = ++S.run;
      track('demo_started', { project: S.project.id, own_file: !!file });
      show('process');
      if (file) readOwn(file, run); else playSample(run);
    }

    /* ---- Reading. For a sample this is a short scripted run. For a visitor's PDF it reports what is really happening. ---- */
    const bar = $('[data-bar]', demo), status = $('[data-status]', demo), skip = $('[data-skip]', demo), readHead = $('[data-read-h]', demo);
    const line = t => { const p = status.lastElementChild; if (p) p.classList.add('done'); const li = document.createElement('li'); li.textContent = t; status.appendChild(li); };
    function playSample(run) {
      const lines = ['Reading the sheets', 'Finding the legend', 'Counting devices', "Flagging what it can't confirm", 'Building the 3D model'];
      readHead.textContent = 'Reading the sample documents'; status.textContent = ''; bar.style.width = '0%'; skip.hidden = false;
      const total = reduced ? 1400 : 5000, t0 = performance.now();
      let shown = 0;
      const tick = () => {
        if (run !== S.run) return;
        const k = Math.min(1, (performance.now() - t0) / total), want = Math.min(lines.length, Math.floor(k * lines.length) + 1);
        bar.style.width = (k * 100).toFixed(1) + '%';
        while (shown < want) line(lines[shown++]);
        if (k >= 1) finishRead(); else requestAnimationFrame(tick);
      };
      tick();
    }
    async function readOwn(file, run) {
      readHead.textContent = 'Opening your drawings'; status.textContent = ''; bar.style.width = '0%'; skip.hidden = true;
      line('Reading your PDF here in the browser');
      const li = status.lastElementChild;
      try {
        const pdf = await T.readPdf(file, (text, k) => { if (run === S.run) { li.textContent = text; bar.style.width = (k * 100).toFixed(1) + '%'; } });
        if (run !== S.run) { pdf.doc.destroy(); return; }
        S.pdf = pdf;
        finishRead();
      } catch (e) {
        if (run !== S.run) return;
        show('entry'); fileErr.textContent = e.message || "That file didn't open. Try another PDF."; fileErr.hidden = false;
      }
    }
    function finishRead() {
      S.run++;
      if (S.unlocked) { enterApp(); return; }
      $('[data-gate-ok]', demo).textContent = S.pdf ? 'Your drawings are open' : 'The sample takeoff is ready';
      show('gate');
      $('.demo-h', panels.gate).focus({ preventScroll: true });
      $('.gate-card', panels.gate).scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
    skip.addEventListener('click', finishRead);

    /* ---- Details gate: first name + email (+ optional phone), sent to the same Formspree form as the demo request ---- */
    const gateForm = $('[data-gate]', demo), gateErr = $('[data-gate-err]', demo);
    gateForm.addEventListener('submit', async e => {
      e.preventDefault();
      const f = gateForm.elements, first = f.first.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim();
      if (!first || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        gateErr.textContent = !first ? 'Add your first name to continue.' : 'Add a valid email to continue.';
        gateErr.hidden = false; (!first ? f.first : f.email).focus(); return;
      }
      gateErr.hidden = true;
      const btn = $('button[type=submit]', gateForm); btn.disabled = true; btn.textContent = 'Opening...';
      const endpoint = $('[data-form]') && $('[data-form]').dataset.endpoint;
      // A failed send never blocks the tour; it is only a lead we may miss.
      try {
        if (endpoint) {
          const fd = new FormData();
          fd.append('name', first); fd.append('email', email); if (phone) fd.append('phone', phone);
          fd.append('project', S.pdf ? 'Opened their own PDF' : S.project.name); fd.append('_subject', 'Tour access: ' + first);
          await fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
        }
      } catch (_) { /* carry on */ }
      track('tour_unlocked', { phone: !!phone });
      S.unlocked = true; btn.disabled = false; btn.textContent = 'Open the tour';
      enterApp();
    });

    /* ---- The limited app: 3D model, workbook and, for an upload, the visitor's own sheets ---- */
    function closeApp() {
      if (S.viewer) S.viewer.destroy();
      if (S.sheets) S.sheets.destroy();
      S.viewer = S.sheets = null;
    }
    async function enterApp() {
      closeApp();
      const run = ++S.run, M = S.model = T.build(S.project);
      $('[data-proj-name]', appEl).textContent = S.project.name;
      $('[data-view="sheets"]', appEl).hidden = !S.pdf;
      show('app');
      T.createWorkbook(view('workbook'), M, { track, see: (...a) => { if (S.viewer) S.viewer.showItem(...a); setView('3d'); } });
      if (S.pdf) S.sheets = T.createSheets(view('sheets'), S.pdf, S.project.name);
      setView(S.pdf ? 'sheets' : '3d');
      const v = await T.mount3d($('[data-viewer]', appEl), M, { reduced, track });
      if (run !== S.run) { if (v) v.destroy(); return; }
      S.viewer = v;
    }
    function setView(v) {
      S.view = v;
      ['3d', 'workbook', 'sheets'].forEach(k => { view(k).hidden = k !== v; });
      $$('.nav-i[data-view]', appEl).forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
      if (v !== '3d' && S.viewer) S.viewer.stop();
      const h = $('.app-h', view(v)); if (h) h.focus({ preventScroll: true });
      const top = appEl.getBoundingClientRect().top;
      if (top < 60 || top > innerHeight * .5) appEl.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(layoutThread, 80);
      track('demo_view', { view: v });
    }
    appEl.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'goto') setView(b.dataset.view);
      else if (b.dataset.act === 'back') { S.run++; closeApp(); show('entry'); }
    });
  }

  /* ---------- Demo form: posts to Formspree when data-endpoint is set ---------- */
  const form = $('[data-form]');
  const errEl = $('[data-form-error]');
  const errText = errEl.textContent;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const req = ['name', 'company', 'email'].map(n => form.elements[n]);
    let ok = true;
    req.forEach(inp => {
      const bad = !inp.value.trim() || (inp.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inp.value.trim()));
      inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) ok = false;
    });
    errEl.textContent = errText;
    errEl.hidden = ok;
    if (!ok) { req.find(i => i.getAttribute('aria-invalid') === 'true').focus(); return; }
    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      const btn = $('button[type=submit]', form);
      btn.disabled = true; btn.textContent = 'Sending';
      try {
        const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('send failed');
      } catch (_) {
        btn.disabled = false; btn.textContent = 'Book a demo';
        errEl.textContent = "That didn't send. Check your connection and try again.";
        errEl.hidden = false;
        return;
      }
    }
    $('.form-fields', form).hidden = true;
    const cal = form.dataset.calendly;
    submitted = true;
    if (cal) { openCalendly(cal); return; }
    showDone();
  });

  function showDone(title, text) {
    const done = $('[data-form-done]');
    if (title) $('h3', done).textContent = title;
    if (text) $('p', done).textContent = text;
    done.hidden = false;
    done.focus();
  }

  /* Calendly opens in a modal on this page (the page stays put behind it), prefilled with
     what the visitor just typed. Calendly then books the slot, creates the Zoom link and
     emails both sides. Nothing ever navigates away. */
  const modal = $('[data-cal-modal]'), holder = $('[data-book-cal]');
  let calUrl = '', lastFocus = null;
  function closeCal() {
    modal.hidden = true;
    document.documentElement.classList.remove('cal-open');
    if (lastFocus) lastFocus.focus();
  }
  function showCal() {
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.documentElement.classList.add('cal-open');
    $('[data-cal-close]').focus();
  }
  $('[data-cal-close]').addEventListener('click', () => { closeCal(); afterClose(); });
  modal.addEventListener('click', e => { if (e.target === modal) { closeCal(); afterClose(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) { closeCal(); afterClose(); } });
  $('[data-cal-reopen]').addEventListener('click', () => showCal());
  let submitted = false;
  function afterClose() {
    // Closed without booking after filling the form: let them reopen the calendar.
    if (!submitted) return;
    if ($('[data-form-done]').hidden) showDone('Details received.', 'Pick a time whenever you are ready.');
    $('[data-cal-reopen]').hidden = false;
  }
  function openCalendly(base) {
    const f = form.elements;
    const q = new URLSearchParams({
      name: f.name.value.trim(),
      email: f.email.value.trim(),
      a1: f.company.value.trim(),
      a2: f.volume.value,
      hide_gdpr_banner: '1',
      background_color: '141414',
      text_color: 'ffffff',
      primary_color: 'ffffff'
    });
    if (!f.name.value.trim()) q.delete('a2');   // untouched form: nothing to prefill
    [...q.keys()].forEach(k => { if (!q.get(k)) q.delete(k); });
    calUrl = base + (base.includes('?') ? '&' : '?') + q.toString();
    $('[data-cal-alt]').href = calUrl;
    showCal();
    const mount = () => {
      holder.innerHTML = '';
      try { window.Calendly.initInlineWidget({ url: calUrl, parentElement: holder }); } catch (_) {}
    };
    if (window.Calendly) return mount();
    const sc = document.createElement('script');
    sc.src = 'https://assets.calendly.com/assets/external/widget.js';
    sc.async = true;
    sc.onload = mount;
    // Some hosts (like the preview sandbox) block Calendly's script: say so and offer the booking page.
    const blocked = () => {
      if (window.Calendly) return;
      holder.innerHTML = '<div class="cal-blocked"><p>The calendar can\'t be shown inside this page here.</p><a class="btn" target="_blank" rel="noopener">Choose a time</a></div>';
      $('a', holder).href = calUrl;
    };
    sc.onerror = blocked;
    setTimeout(blocked, 6000);
    document.head.appendChild(sc);
  }
  // Every "Book a demo" button opens the calendar straight away, on this page.
  // Delegated, so buttons the demo draws later (Download estimate, the chat nudge) work too.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href="#demo"].btn');
    if (!a) return;
    const cal = form.dataset.calendly;
    if (!cal) return;
    e.preventDefault();
    track('cta_calendly_click', { where: a.dataset.cta || 'page' });
    openCalendly(cal);
  });
  addEventListener('message', e => {
    if (e.origin !== 'https://calendly.com' || !e.data || e.data.event !== 'calendly.event_scheduled') return;
    closeCal();
    $('[data-cal-reopen]').hidden = true;
    showDone("You're booked.", 'Check your inbox for the calendar invite and Zoom link. Bring a set you have already bid.');
  });
})();
