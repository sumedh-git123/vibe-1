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

  // The one-sheet email box under the demo result. Off until a real PDF exists, so nobody signs up for something that isn't there.
  const LEAD_MAGNET = { enabled: false, subject: 'One-sheet request' };

  // Demo: a simplified, canned copy of the real BidMate platform. Everything below is INVENTED sample content.
  // It must never contain a real customer's project name, client, sheet set, specs or numbers. Edit the sample here, in one place.
  // FOUNDER: swap the drawn sheet for a real sample sheet image (an <image> in the viewer svg) and set item pts to match,
  // but only an image and data you own or have permission to show publicly.
  // LIVE HOOK: when BidMate has an API, replace DEMO.items, DEMO.plan and DEMO.estimate with the result of a real run.
  const DEMO = {
    firm: 'Sample Electric Co.',
    laborRate: 62,        // $ per labor hour, used for the direct cost card
    markup: 1.28,         // overhead and profit applied to approved direct cost in the sample bid
    projects: [           // three invented sample projects; they share the same sample sheet and items
      { id: 'cedar', name: 'Cedar Ridge Medical Office', client: 'Example Builders', due: 'Due in 21 days', sheets: 9, baseBid: 218400, sub: 'Medical office. 9 sheets.' },
      { id: 'harbor', name: 'Harbor Point Warehouse', client: 'Sample Construction Co.', due: 'Due in 12 days', sheets: 7, baseBid: 164700, sub: 'Warehouse lighting and power. 7 sheets.' },
      { id: 'larkspur', name: 'Larkspur Retail Fit-Out', client: 'Demo Contracting', due: 'Due in 30 days', sheets: 8, baseBid: 132900, sub: 'Retail fit-out. 8 sheets.' }
    ],
    nav: [   // the real tool's sections; the ones the demo does not build are shown greyed out
      { label: 'Overview', off: true },
      { group: 'Evidence', items: [{ label: 'Documents', off: true }, { label: 'Notes & assumptions', off: true }, { label: 'Project plan', view: 'plan' }] },
      { group: 'Takeoff', items: [{ label: 'Blueprint takeoff', view: 'blueprint' }, { label: 'Takeoff spreadsheet', view: 'sheet' }] },
      { group: 'Cost', items: [{ label: 'Assemblies', off: true }, { label: 'Labor', off: true }, { label: 'Material pricing', off: true }, { label: 'Phases and schedule', off: true }, { label: 'Estimate summary', view: 'estimate' }] },
      { group: 'Close out', items: [{ label: 'Revisions', off: true }] }
    ],
    plan: {
      intro: 'What the documents say this bid is. Confirm each line, correct it, or dismiss it; the takeoff reads what you leave standing.',
      groups: [
        { title: 'Scope stated in the documents', rows: [
          { id: 'p1', code: 'Scope', title: 'Lighting, power and data for levels 1 and 2', src: 'Bid Instructions.pdf', quote: 'The base bid includes all electrical work shown on the E-series drawings.', amount: 0 },
          { id: 'p2', code: 'Scope', title: 'Alternate 1: exterior site lighting', src: 'Bid Instructions.pdf', quote: 'Alternate 1 is priced separately and is not part of the base bid.', amount: 0 }
        ] },
        { title: 'Specification sections', rows: [
          { id: 'p3', code: '26 27 26', title: 'WIRING DEVICES', src: 'Specifications.pdf', quote: 'Provide receptacles and switches as shown on the drawings, with matching cover plates.', amount: 0 },
          { id: 'p4', code: '26 24 16', title: 'PANELBOARDS', src: 'Specifications.pdf', quote: 'Panelboards are as scheduled on the panel schedule sheet.', amount: 0 },
          { id: 'p5', code: '26 51 00', title: 'INTERIOR LIGHTING', src: 'Specifications.pdf', quote: 'Provide luminaires as scheduled, complete with lamps and drivers.', amount: 36200 },
          { id: 'p6', code: '26 09 23', title: 'LIGHTING CONTROL DEVICES', src: 'Specifications.pdf', quote: 'Provide occupancy sensors where shown on the lighting plans.', amount: 18700 }
        ] }
      ],
      choices: ['Included in this price', 'Excluded', 'By others']
    },
    sheets: [   // only E-201 is live in the demo; the rest are shown so it reads as a full tool
      { code: 'E-001', title: 'Symbols and abbreviations', badges: ['Legend'], tags: ['electrical'] },
      { code: 'E-101', title: 'Lighting plan, level 1', badges: ['Reviewed'], tags: ['electrical', 'reviewed'] },
      { code: 'E-102', title: 'Lighting plan, level 2', badges: ['2 warnings', 'Reviewed'], tags: ['electrical', 'attention', 'reviewed'] },
      { code: 'E-201', title: 'Power plan, level 1', live: true, tags: ['electrical'] },
      { code: 'E-202', title: 'Power plan, level 2', tags: ['electrical'] },
      { code: 'E-301', title: 'Panel schedules', tags: ['electrical'] }
    ],
    // The items on the live sheet. status: ready | approved | attention | missing. base is where Undo returns to.
    // kind picks the symbol: square, tri, circle-x, circle-text (draws item.tag), run (a traced path).
    items: [
      { id: 'sw', name: 'Duplex receptacle, 20A', qty: 18, unit: 'ea', cls: 'Power', sheet: 'E-201', status: 'ready', base: 'ready', material: 190, hours: 5, kind: 'circle-text', tag: 'R',
        evidence: 'Counted from the drawing at 18 locations, E-201',
        note: 'Matches the legend symbol for a duplex receptacle. Counted at every place it appears.',
        pts: [[72, 110], [72, 300], [308, 110], [308, 300], [548, 110], [548, 300]] },
      { id: 'jb', name: 'Exit sign, edge-lit', qty: 6, unit: 'ea', cls: 'Lighting', sheet: 'E-201', status: 'ready', base: 'ready', material: 420, hours: 3, kind: 'tri',
        evidence: 'Counted from the drawing at 6 locations, E-201',
        note: 'Matches the legend symbol for an exit sign. Counted at every place it appears.',
        pts: [[150, 40], [250, 40], [420, 40], [150, 360], [250, 360], [420, 360]] },
      { id: 'lf', name: 'LED troffer, 2x4, Type A', qty: 24, unit: 'ea', cls: 'Lighting', sheet: 'E-201', status: 'approved', base: 'ready', material: 2640, hours: 18, kind: 'circle-x',
        evidence: 'Counted from the drawing at 24 locations, E-201',
        note: 'Matches the luminaire schedule. Counted at every place the type tag appears.',
        pts: [[140, 110], [220, 110], [140, 190], [220, 190], [380, 110], [460, 110]] },
      { id: 'do', name: 'Occupancy sensor, ceiling', qty: 9, unit: 'ea', cls: 'Lighting', sheet: 'E-201', status: 'approved', base: 'ready', material: 612, hours: 5, kind: 'square',
        evidence: 'Counted from the drawing at 9 locations, E-201',
        note: 'Matches the legend symbol for a ceiling occupancy sensor. Counted at every place it appears.',
        pts: [[100, 250], [180, 300], [260, 250], [360, 300], [440, 250], [520, 300]] },
      { id: 'px', name: 'Unclassified symbol (Q)', qty: 5, unit: 'ea', cls: 'Unknown', sheet: 'E-201', status: 'attention', base: 'attention', material: 0, hours: 0, kind: 'circle-text', tag: 'Q', warn: true,
        evidence: 'Counted from the drawing at 5 locations, E-201',
        note: 'Tag Q shows up 5 times on this sheet and is not a device in the legend, so it may be a label for something else.',
        flag: 'Not in the legend as a device, so it is held for your decision. It carries no price until it is classified.',
        pts: [[330, 200], [420, 200], [300, 260], [480, 260]] },
      { id: 'cd', name: 'Feeder conduit, 1" EMT', qty: null, fixQty: 860, unit: 'ft', cls: 'Power', sheet: 'E-201', status: 'missing', base: 'missing', material: 2150, hours: 22, kind: 'run', warn: true,
        evidence: 'Run traced on the drawing, E-201',
        note: "This sheet has no drawing scale, so the footage can't be measured. Add it from the title block to bring it into the count.",
        flag: 'Scale missing on E-201. This footage stays out of the total until you add it.',
        run: 'M60 215H300V335H540', pts: [] }
    ],
    rejectReasons: ['Existing to remain', 'Not a device', 'Duplicate count'],
    classes: ['Lighting', 'Power', 'Data', 'Unknown'],
    estimate: {   // listed on the estimate summary with a plain-English reason each
      assumed: [
        { title: 'Fire alarm by others', reason: 'No document addressed fire alarm, and this estimate excluded it. Standard exclusion.' },
        { title: 'Temporary power by the general contractor', reason: 'The documents are silent on temporary power. Assumed provided by the GC and not priced.' },
        { title: 'Utility service and metering', reason: 'Assumed by the utility and the owner. Not priced here.' },
        { title: 'Lighting controls programming', reason: 'Assumed by the controls vendor, as the specifications place it outside the electrical scope.' },
        { title: 'Final connections to owner equipment', reason: 'No equipment list was provided. Assumed by others.' },
        { title: 'Firestopping at rated penetrations', reason: 'Assumed by the general contractor, as is usual.' }
      ]
    },
    chat: {
      title: 'Ask about this project',
      chips: ['Why is this item flagged?', 'Where did this count come from?', "What's excluded from this bid?"],
      excluded: 'Fire alarm, temporary power, utility service and metering, controls programming, owner-equipment connections and firestopping. Each one is listed on the estimate summary with the reason it was left out.',
      nudge: "Good question. That's exactly the kind of thing we'll walk through live. Want to book a call?"
    }
  };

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

  /* ---------- Demo: a simplified, scripted copy of the real platform ----------
     Nothing is uploaded or read: a chosen file is only named, and every run shows the same sample project.
     Sections: entry, reading, then an app shell with Project plan, Blueprint takeoff, Takeoff spreadsheet,
     Estimate summary and a scripted chat. */
  const demo = $('[data-demo]');
  if (demo) {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ST = {
      ready: { label: 'Ready to review', c: '#2A6FDB' }, approved: { label: 'Estimator approved', c: '#1E9A68' },
      attention: { label: 'Needs attention', c: '#C98A12' }, missing: { label: 'Missing information', c: '#D4462F' },
      rejected: { label: 'Rejected', c: '#6C7585' }
    };
    const pill = s => `<span class="pill s-${s}">${ST[s].label}</span>`;
    const qtyText = it => it.qty == null ? 'Not measured' : it.qty.toLocaleString('en-US') + ' ' + it.unit;
    const panels = { entry: $('[data-state="entry"]', demo), process: $('[data-state="process"]', demo), gate: $('[data-state="gate"]', demo), app: $('[data-state="app"]', demo) };
    const appEl = panels.app;
    const S = { project: null, file: null, view: 'plan', sel: null, zoom: 1, items: [], plan: {}, hist: [], hp: 0,
      chat: [], chatOpen: false, sf: 'all', sq: '', tool: null, note: '', ping: 0, changing: false, ssf: 'all', ssq: '', cols: true, hint: false };
    const byId = id => S.items.find(i => i.id === id);
    const cost = it => (it.material || 0) + (it.hours || 0) * DEMO.laborRate;
    const okItems = () => S.items.filter(i => i.status === 'approved');
    const direct = () => okItems().reduce((s, i) => s + cost(i), 0);
    const excluded = () => DEMO.plan.groups.reduce((s, g) => s + g.rows.reduce((t, r) => { const p = S.plan[r.id]; return t + (p && (p.dismissed || p.choice) ? r.amount : 0); }, 0), 0);
    const bidNumber = () => Math.round((S.project.baseBid + direct() * DEMO.markup - excluded()) / 100) * 100;
    const view = v => $(`[data-pane="${v}"]`, appEl);

    /* ---- history for undo and redo ---- */
    const snap = () => JSON.stringify(S.items.map(i => [i.id, i.status, i.cls, i.qty, i.reason || null]));
    const restore = s => JSON.parse(s).forEach(([id, st, cls, qty, reason]) => { const it = byId(id); it.status = st; it.cls = cls; it.qty = qty; it.reason = reason; });
    function commit() { S.hist = S.hist.slice(0, S.hp + 1); S.hist.push(snap()); S.hp = S.hist.length - 1; }

    /* ---- keep the keyboard place when a region is re-drawn ---- */
    function keepFocus(fn) {
      const a = document.activeElement, fk = a && a.dataset && a.dataset.fk && demo.contains(a) ? a.dataset.fk : null;
      fn();
      if (fk) {
        const n = demo.querySelector(`[data-fk="${fk}"]`);
        if (n) { n.focus({ preventScroll: true }); if (n.setSelectionRange && /^(text|search)$/.test(n.type)) { const l = n.value.length; n.setSelectionRange(l, l); } }
      }
    }

    function show(name) {
      Object.keys(panels).forEach(k => { panels[k].hidden = k !== name; });
      const top = demo.getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * .55) demo.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(layoutThread, 80);
    }

    /* ================= Entry ================= */
    const nameIn = $('[data-demo-name]', demo), sBox = $('[data-samples]', demo);
    DEMO.projects.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'demo-sample';
      b.innerHTML = '<span><span class="demo-sample-name"></span><span class="demo-sample-sub"></span></span><span class="demo-sample-go" aria-hidden="true">&rarr;</span>';
      $('.demo-sample-name', b).textContent = p.name;
      $('.demo-sample-sub', b).textContent = p.sub;
      b.addEventListener('click', () => start(i));
      sBox.appendChild(b);
    });
    const fileIn = $('[data-file]', demo), drop = $('[data-drop]', demo);
    const fileName = $('[data-file-name]', demo), runFile = $('[data-run-file]', demo);
    const sizeOf = f => f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB';
    function setFile(f) {
      S.file = f || null;
      fileName.textContent = f ? `${f.name} (${sizeOf(f)})` : 'PDF, DWG or images';
      runFile.disabled = !f;
      drop.classList.toggle('has-file', !!f);
      if (f) track('demo_file_chosen');
    }
    fileIn.addEventListener('change', () => setFile(fileIn.files[0]));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) setFile(f); });
    runFile.addEventListener('click', () => start(0));

    function start(i) {
      const typed = nameIn.value.trim();
      S.project = Object.assign({}, DEMO.projects[i]);
      if (typed) S.project.name = typed;
      else if (S.file) S.project.name = S.file.name.replace(/\.[^.]+$/, '');
      S.items = DEMO.items.map(it => Object.assign({}, it));
      S.plan = {}; S.sel = null; S.zoom = 1; S.chat = []; S.chatOpen = false; S.changing = false; S.note = ''; S.hint = false;
      S.hist = [snap()]; S.hp = 0;
      track('demo_started', { project: DEMO.projects[i].id, own_file: !!S.file });
      show('process');
      runProcess();
    }

    /* ================= Reading (the black box) ================= */
    const bar = $('[data-bar]', demo), status = $('[data-status]', demo);
    let anim = 0;
    function runProcess() {
      const lines = ['Reading the sheets', 'Finding the legend', 'Counting devices', "Flagging what it can't confirm"];
      status.textContent = '';
      bar.style.width = '0%';
      const total = reduced ? 1400 : 5000, t0 = performance.now();
      let shown = 0;
      cancelAnimationFrame(anim);
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / total);
        bar.style.width = (k * 100).toFixed(1) + '%';
        const want = Math.min(lines.length, Math.floor(k * lines.length) + 1);
        while (shown < want) {
          const prev = status.lastElementChild;
          if (prev) prev.classList.add('done');
          const li = document.createElement('li');
          li.textContent = lines[shown];
          status.appendChild(li);
          shown++;
        }
        if (k >= 1) { finishRead(); return; }
        anim = requestAnimationFrame(tick);
      };
      anim = requestAnimationFrame(tick);
    }
    function finishRead() {
      cancelAnimationFrame(anim);
      $$('li', status).forEach(li => li.classList.add('done'));
      if (S.unlocked) enterApp(); else { show('gate'); const h = $('.demo-h', panels.gate); if (h) h.focus({ preventScroll: true }); $('.gate-card', panels.gate).scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
    }
    $('[data-skip]', demo).addEventListener('click', finishRead);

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
          fd.append('project', S.project ? S.project.name : ''); fd.append('_subject', 'Tour access: ' + first);
          await fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
        }
      } catch (_) { /* carry on */ }
      track('tour_unlocked', { phone: !!phone });
      S.unlocked = true; btn.disabled = false; btn.textContent = 'Open the takeoff';
      enterApp();
    });

    /* ================= App shell ================= */
    const TITLES = { plan: 'Project plan', blueprint: 'Blueprint takeoff', sheet: 'Takeoff spreadsheet', estimate: 'Estimate summary' };
    function enterApp() {
      $('[data-firm]', appEl).textContent = DEMO.firm;
      $('[data-proj-name]', appEl).textContent = S.project.name;
      $('[data-proj-client]', appEl).textContent = S.project.client;
      $('[data-proj-due]', appEl).textContent = S.project.due;
      $('[data-proj-sheets]', appEl).textContent = S.project.sheets + ' sheets';
      buildNav(); buildBlueprint(); buildChat();
      show('app');
      setView('plan');
    }
    function buildNav() {
      const item = n => n.view
        ? `<li><button type="button" class="nav-i" data-act="goto" data-view="${n.view}" data-fk="nav-${n.view}">${esc(n.label)}</button></li>`
        : `<li><span class="nav-i is-off" aria-disabled="true" title="In the full tool">${esc(n.label)}</span></li>`;
      $('[data-nav]', appEl).innerHTML = '<ul>' + DEMO.nav.map(n => n.group
        ? `<li class="nav-g"><p>${esc(n.group)}</p><ul>${n.items.map(item).join('')}</ul></li>` : item(n)).join('') + '</ul>';
    }
    function setView(v, focus = true) {
      S.view = v;
      Object.keys(TITLES).forEach(k => { view(k).hidden = k !== v; });
      $$('.nav-i[data-view]', appEl).forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
      ({ plan: renderPlan, blueprint: paintBlueprint, sheet: renderSheet, estimate: renderEstimate })[v]();
      paintChrome();
      const h = $('.app-h', view(v));
      if (focus && h) h.focus({ preventScroll: true });
      const top = appEl.getBoundingClientRect().top;
      if (top < 60 || top > innerHeight * .5) appEl.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(layoutThread, 80);
      track('demo_view', { view: v });
    }
    function paintChrome() {
      const ok = okItems().length, n = S.items.length;
      $('[data-prog-bar]', appEl).style.width = (ok / n * 100).toFixed(0) + '%';
      $('[data-prog-text]', appEl).textContent = `${ok} of ${n} items approved`;
      $('[data-top-title]', appEl).textContent = TITLES[S.view];
      const open = S.items.some(i => i.status !== 'approved' && i.status !== 'rejected');
      const chip = $('[data-top-chip]', appEl);
      chip.className = 'pill s-' + (open ? 'ready' : 'approved');
      chip.textContent = open ? 'Ready to review' : 'Reviewed';
      $('[data-undo]', appEl).disabled = S.hp <= 0;
      $('[data-redo]', appEl).disabled = S.hp >= S.hist.length - 1;
      $('[data-finish]', appEl).hidden = S.view !== 'blueprint';
      $('[data-hint]', appEl).hidden = !S.hint;
      $('[data-chat-ctx]', appEl).textContent = chatContext();
    }

    /* ================= Project plan ================= */
    function planRow(r) {
      const st = S.plan[r.id] || (S.plan[r.id] = { choice: 0, dismissed: false, src: false, corr: false });
      const badge = st.dismissed ? '<span class="pill s-rejected">Dismissed</span>'
        : (st.choice ? `<span class="pill s-attention">${esc(DEMO.plan.choices[st.choice])}</span>` : '<span class="pill s-approved">Confirmed</span>');
      const opts = DEMO.plan.choices.map((c, i) => `<option value="${i}"${i === st.choice ? ' selected' : ''}>${esc(c)}</option>`).join('');
      return `<article class="plan-row${st.dismissed ? ' is-off' : ''}">
        <div class="plan-top">${badge}<h5><span class="plan-code">${esc(r.code)}</span> ${esc(r.title)}</h5></div>
        <div class="plan-ctl"><label>This work is <select data-act="choice" data-id="${r.id}" data-fk="c-${r.id}"${st.dismissed ? ' disabled' : ''}>${opts}</select></label>
          <p>What the estimate prices. Anything other than included is left out of the number.</p></div>
        <div class="plan-btns">
          <button type="button" class="mini" data-act="pcorrect" data-id="${r.id}" data-fk="pc-${r.id}">Correct</button>
          <button type="button" class="mini" data-act="pdismiss" data-id="${r.id}" data-fk="pd-${r.id}"${st.dismissed ? ' disabled' : ''}>Dismiss</button>
          <button type="button" class="mini" data-act="preopen" data-id="${r.id}" data-fk="pr-${r.id}"${st.dismissed ? '' : ' disabled'}>Reopen</button>
          <button type="button" class="mini" data-act="psource" data-id="${r.id}" data-fk="ps-${r.id}" aria-expanded="${st.src}">View source</button>
        </div>
        ${st.corr ? '<p class="plan-note">Corrections are made here in the full tool. This sample keeps the line as BidMate read it.</p>' : ''}
        ${st.src ? `<blockquote class="plan-src">${esc(r.quote)}<cite>${esc(r.src)} &middot; Open document</cite></blockquote>` : ''}
      </article>`;
    }
    function renderPlan() {
      keepFocus(() => {
        view('plan').innerHTML =
          `<h3 class="app-h" tabindex="-1">Project plan</h3><p class="app-intro">${esc(DEMO.plan.intro)}</p>` +
          DEMO.plan.groups.map(g => `<section class="plan-group"><h4>${esc(g.title)}</h4>${g.rows.map(planRow).join('')}</section>`).join('') +
          '<div class="app-next"><p>First, BidMate reads your specs and lists what the bid includes. You confirm each line.</p>' +
          '<button class="btn" type="button" data-act="goto" data-view="blueprint">Next: Blueprint takeoff &rarr;</button></div>';
      });
      paintChrome();
    }

    /* ================= Blueprint takeoff (the main event) =================
       Laid out like the real review screen: sheets rail, toolbar and canvas, review panel, summary drawer.
       All content is invented sample data. */
    const PC = { ready: '#23528f', attention: '#9c5f06', missing: '#b0322a', approved: '#1c6f47', rejected: '#86827a' };
    const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const bpill = s => `<span class="bpill b-${s}">${ST[s].label}</span>`;
    function buildBlueprint() {
      const chips = [['all', 'All'], ['electrical', 'Electrical'], ['attention', 'Needs attention'], ['reviewed', 'Reviewed']]
        .map(([k, l]) => `<button type="button" class="bchip" data-act="sf" data-f="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('');
      const tool = (k, l, d) => `<button type="button" class="btool" data-act="tool" data-t="${k}" aria-pressed="false" aria-label="${l}" title="${l}">${ic(d)}</button>`;
      view('blueprint').innerHTML =
        `<div class="bpx">
          <h3 class="sr" tabindex="-1">Blueprint takeoff</h3>
          <nav class="bpx-rail" aria-label="Sheets">
            <div class="bpx-search">${ic('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>')}<input id="bp-search" type="search" data-act="ssearch" placeholder="Search sheets" aria-label="Search sheets" autocomplete="off"></div>
            <div class="bpx-chips" role="group" aria-label="Filter sheets">${chips}</div>
            <ul class="bpx-list" data-bp-cards></ul>
          </nav>
          <section class="bpx-main" aria-label="Drawing">
            <div class="bpx-bar" role="toolbar" aria-label="Drawing tools">
              ${tool('hand', 'Pan', '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5m0-1V4.5a1.5 1.5 0 0 1 3 0V10m0-.5a1.5 1.5 0 0 1 3 0V14c0 4-2 6-5 6s-4.5-1.5-6-4l-2-3.5a1.5 1.5 0 0 1 2.5-1.5L8 13"/>')}
              ${tool('measure', 'Calibrate scale', '<path d="M3 17 17 3l4 4L7 21z M7 13l2 2m1-5 2 2m1-5 2 2"/>')}
              <span class="bsep" aria-hidden="true"></span>
              <button type="button" class="btool" data-act="zoomout" aria-label="Zoom out">&minus;</button>
              <span class="bzoom" data-bp-zoom>100%</span>
              <button type="button" class="btool" data-act="zoomin" aria-label="Zoom in">+</button>
              <button type="button" class="bbtn" data-act="fit">Fit</button>
              <span class="bsep" aria-hidden="true"></span>
              ${tool('search', 'Find on sheet', '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>')}
              <button type="button" class="bbtn" data-act="layers" aria-expanded="false">${ic('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>')}Layers</button>
              <span class="bscale" data-bp-scale>Scale 1/8" = 1'-0"</span>
            </div>
            <div class="bpx-view">
              <div class="bpx-banner" data-bp-banner hidden role="status">${ic('<path d="M12 3 2 20h20z"/><path d="M12 10v4m0 3h.01"/>')}<span>No scale on this sheet. Footage can't be measured until you add one.</span></div>
              <!-- FOUNDER: put a real sample sheet image behind the markers here (an <image> as the first child of this svg), and move each item's pts in DEMO.items to match. -->
              <svg class="bp-svg" data-bp-svg viewBox="0 0 600 400" role="group" aria-label="Sample sheet E-201, power plan, level 1. Simplified for this demo."></svg>
              <div class="bpx-legend" aria-label="Legend">
                <p>Review status</p>
                <ul><li><i style="background:${PC.missing}"></i>Missing information</li><li><i style="background:${PC.attention}"></i>Needs attention</li><li><i style="background:${PC.ready}"></i>Ready to review</li><li><i style="background:${PC.approved}"></i>Estimator approved</li></ul>
              </div>
              <svg class="bp-mini" data-bp-mini viewBox="0 0 120 80" aria-hidden="true"><rect class="mm-bg" x=".5" y=".5" width="119" height="79" rx="3"/><path class="mm-w" d="M8 6H112V74H8ZM8 40H112M60 6V40"/><rect class="mm-vp" data-mm-vp x="0" y="0" width="120" height="80"/></svg>
              <div class="bpx-pop" data-bp-pop hidden><p>Layers</p><label><input type="checkbox" checked disabled> Review markers</label><label><input type="checkbox" checked disabled> Measured runs</label><label><input type="checkbox" disabled> Sheet text</label></div>
            </div>
            <p class="bp-note" data-bp-note aria-live="polite"></p>
          </section>
          <aside class="bpx-detail" data-bp-panel aria-label="Review panel"></aside>
          <footer class="bpx-drawer" data-bp-status></footer>
        </div>`;
    }

    function glyph(it, x, y, c, st, sel) {
      let s = `<circle cx="${x}" cy="${y}" r="15" fill="transparent"/>`;
      if (sel) s += `<circle cx="${x}" cy="${y}" r="16.5" fill="none" stroke="#23528f" stroke-width="1.6"/>`;
      if (st === 'approved') return s + `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/><path d="M${x - 4.5} ${y}l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (st === 'rejected') return s + `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 3"/><path d="M${x - 4} ${y - 4}l8 8m0-8-8 8" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
      const txt = t => `<text x="${x}" y="${y + 3.6}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="${c}">${t}</text>`;
      const ring = `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="${c}" stroke-width="2"/>`;
      if (it.kind === 'square') s += `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" rx="2" fill="#fff" stroke="${c}" stroke-width="2"/>`;
      else if (it.kind === 'tri') s += `<path d="M${x} ${y - 9}L${x + 9} ${y + 7}H${x - 9}Z" fill="#fff" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
      else if (it.kind === 'circle-x') s += ring + `<path d="M${x - 5.5} ${y - 5.5}l11 11m0-11-11 11" stroke="${c}" stroke-width="1.4"/>`;
      else if (it.kind === 'circle-text') s += ring + txt(esc(it.tag || ''));
      else s += ring;
      if (it.warn && (st === 'attention' || st === 'missing')) s += `<circle cx="${x + 9}" cy="${y - 9}" r="4.5" fill="#9c5f06" stroke="#fff" stroke-width="1.2"/>`;
      return s;
    }
    function markerSvg(it) {
      const st = it.status, c = PC[st], sel = S.sel === it.id;
      const cls = 'mk' + (sel ? ' is-sel' : '') + (S.sel && !sel ? ' is-dim' : '') + (S.ping && sel ? ' is-ping' : '');
      const label = `${it.name}, ${ST[st].label}${it.qty != null ? ', ' + qtyText(it) : ''}. Press Enter to open its details.`;
      let g = `<g class="${cls}" data-act="select" data-id="${it.id}" data-fk="m-${it.id}" tabindex="0" role="button" aria-label="${esc(label)}">`;
      if (it.run) {
        const dash = st === 'missing' ? ' stroke-dasharray="7 5"' : (st === 'rejected' ? ' stroke-dasharray="2 5"' : '');
        g += `<path d="${it.run}" fill="none" stroke="transparent" stroke-width="20"/>`;
        if (sel) g += `<path d="${it.run}" fill="none" stroke="#23528f" stroke-opacity=".2" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;
        g += `<path d="${it.run}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
        if (it.warn && (st === 'attention' || st === 'missing')) g += '<circle cx="60" cy="215" r="5" fill="#9c5f06" stroke="#fff" stroke-width="1.2"/>';
      }
      it.pts.forEach(([x, y]) => { g += glyph(it, x, y, c, st, sel); });
      return g + '</g>';
    }
    function viewBoxNow() {
      const z = S.zoom, w = 600 / z, h = 400 / z, it = S.sel && byId(S.sel);
      const [cx, cy] = it ? (it.pts[0] || [300, 215]) : [300, 200];
      return { x: clamp(cx - w / 2, 0, 600 - w), y: clamp(cy - h / 2, 0, 400 - h), w, h };
    }
    function paintSheetSvg() {
      const svg = $('[data-bp-svg]', appEl), b = viewBoxNow();
      svg.setAttribute('viewBox', `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}`);
      svg.innerHTML = '<rect x="0" y="0" width="600" height="400" fill="#fdfcf9"/>' +
        '<path d="M40 20H580V380H40Z" class="w"/><path d="M40 210H580M40 260H580M300 20V210M200 260V380M380 260V380" class="w2"/><rect x="500" y="350" width="76" height="26" class="w2"/>' +
        '<text x="508" y="367" font-size="8" fill="#8a857c" font-family="IBM Plex Mono, monospace">E-201</text>' +
        S.items.map(markerSvg).join('');
      const vp = $('[data-mm-vp]', appEl);
      vp.setAttribute('x', (b.x / 5).toFixed(1)); vp.setAttribute('y', (b.y / 5).toFixed(1));
      vp.setAttribute('width', (b.w / 5).toFixed(1)); vp.setAttribute('height', (b.h / 5).toFixed(1));
      const z = $('[data-bp-zoom]', appEl); if (z) z.textContent = Math.round(S.zoom * 100) + '%';
      const miss = S.items.some(i => i.id === 'cd' && i.status === 'missing');
      $('[data-bp-banner]', appEl).hidden = !miss;
      $('[data-bp-scale]', appEl).textContent = miss ? 'Scale not set' : 'Scale 1/8" = 1\'-0"';
    }
    function paintCards() {
      const open = S.items.filter(i => i.status !== 'approved' && i.status !== 'rejected').length;
      const warn = S.items.filter(i => i.warn && (i.status === 'attention' || i.status === 'missing')).length;
      const hasAttn = S.items.some(i => i.status === 'attention' || i.status === 'missing');
      const list = DEMO.sheets.filter(s => {
        const tags = s.live ? ['electrical'].concat(hasAttn ? ['attention'] : [], open ? [] : ['reviewed']) : s.tags;
        if (S.sf !== 'all' && !tags.includes(S.sf)) return false;
        const q = S.sq.trim().toLowerCase();
        return !q || (s.code + ' ' + s.title).toLowerCase().includes(q);
      });
      $('[data-bp-cards]', appEl).innerHTML = list.map(s => {
        const b = [];
        if (s.live) { b.push('Rev 3'); if (warn) b.push(`<i class="warn">${warn} warning${warn > 1 ? 's' : ''}</i>`); if (!open) b.push('<i class="done">&#10003; Reviewed</i>'); }
        else (s.badges || []).forEach(x => b.push(/warning/.test(x) ? `<i class="warn">${esc(x)}</i>` : x === 'Reviewed' ? '<i class="done">&#10003; Reviewed</i>' : esc(x)));
        const dots = s.live ? S.items.slice(0, 6).map((it, k) => `<circle cx="${150 + k * 120}" cy="${300 + (k % 2) * 80}" r="34" fill="${PC[it.status]}"/>`).join('') : '';
        return `<li><button type="button" class="bpx-row" data-act="sheetcard" data-code="${s.code}" aria-current="${s.live ? 'true' : 'false'}">
          <span class="bpx-thumb" aria-hidden="true"><svg viewBox="0 0 1000 750"><rect x="80" y="80" width="840" height="520" fill="none" stroke="#c2beb4" stroke-width="26"/>${dots}</svg></span>
          <span class="bpx-meta"><strong>${esc(s.code)}</strong><span class="bpx-t">${esc(s.title)}</span><span class="bpx-b">${b.map(x => x.startsWith('<i') ? x : `<i>${x}</i>`).join('')}</span></span></button></li>`;
      }).join('') || '<li class="bpx-none">No sheets match that search. Clear the search to see all sheets.</li>';
      $$('[data-act="sf"]', appEl).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === S.sf)));
    }
    function paintPanel() {
      const n = S.items.length, ok = okItems().length, done = S.items.filter(i => i.status === 'approved' || i.status === 'rejected').length;
      const cnt = s => S.items.filter(i => i.status === s).length;
      const it = S.sel && byId(S.sel);
      let h = '';
      if (!it) {
        h += `<div class="bpd-head"><h4 class="bp-prog-h">Review progress &mdash; <strong>${ok} of ${n}</strong> items approved</h4>
          <div class="bpd-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}"><span style="width:${n ? done / n * 100 : 0}%"></span></div>
          <ul class="bpd-counts">${['missing', 'attention', 'ready', 'approved', 'rejected'].map(s => `<li>${bpill(s)}<b>${cnt(s)}</b></li>`).join('')}</ul></div>
          <div class="bpd-body"><p class="bp-prompt">Select a symbol on the drawing to review it, or press J to step through the items.</p>
          <button class="bbtn primary" type="button" data-act="next" data-fk="bp-start">Start with the first item</button></div>`;
      } else {
        const idx = S.items.indexOf(it), decided = it.status === 'approved' || it.status === 'rejected', blocked = it.status === 'missing';
        h += `<div class="bpd-head"><p class="bpd-sys">${esc(it.cls)}</p><h4>${esc(it.name)}</h4><p>${bpill(it.status)}</p></div><div class="bpd-body">`;
        if (it.warn && !decided) {
          h += `<div class="bpd-warn"><p class="bpd-wt">${ic('<path d="M12 3 2 20h20z"/><path d="M12 10v4m0 3h.01"/>')}Warning</p>
            <dl><div><dt>What BidMate saw</dt><dd>${esc(it.note)}</dd></div><div><dt>Why it matters</dt><dd>${esc(it.flag)}</dd></div>
            <div><dt>What it assumed</dt><dd>${blocked ? 'Nothing. No footage is counted.' : 'Nothing. It is held out of the count.'}</dd></div>
            <div><dt>What you can do</dt><dd>${blocked ? 'Add the scale from the title block.' : 'Say what it is, or reject it as not a device.'}</dd></div></dl></div>`;
        } else h += `<p class="bp-ai"><span>BidMate note</span>${esc(it.note)}</p>`;
        if (decided) {
          h += `<div class="bpd-dec"><button type="button" class="bbtn" data-act="reopen" data-fk="bp-reopen">Undo decision</button></div>`;
          if (it.status === 'rejected') h += `<label class="bpd-field">Reason<select data-act="reason" data-fk="bp-reason">${DEMO.rejectReasons.map(r => `<option${r === it.reason ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
        } else {
          if (it.id === 'px') h += `<div class="bpd-what"><p class="bpd-q">What is this?</p><div class="bpd-chips">${['Not a device', 'Existing to remain'].map(r => `<button type="button" class="bchip" data-act="reject" data-reason="${r}" data-fk="bp-r-${r.length}">${r}</button>`).join('')}</div><p class="bpd-help">Say what it is, or pick one above.</p></div>`;
          h += `<div class="bpd-dec"><button type="button" class="bbtn primary" data-act="accept" data-fk="bp-accept"${blocked ? ' disabled' : ''}>Accept <kbd>A</kbd></button>
            <button type="button" class="bbtn" data-act="reject" data-fk="bp-reject">Reject <kbd>R</kbd></button>
            <button type="button" class="bbtn" data-act="change" data-fk="bp-change" aria-expanded="${S.changing}">Change <kbd>E</kbd></button></div>`;
          if (blocked) h += '<p class="bp-hint">Add the scale first. Nothing counts until it is measured and you approve it.</p><button type="button" class="bbtn primary" data-act="fixscale" data-fk="bp-fix">Add the scale from the title block</button>';
          if (S.changing) h += `<div class="bpd-change"><label class="bpd-field">Classification<select data-fk="bp-cls" data-cls>${DEMO.classes.map(c => `<option${c === it.cls ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><button type="button" class="bbtn primary" data-act="applychange" data-fk="bp-apply">Apply</button></div>`;
        }
        h += `<dl class="bpd-facts"><div><dt>Quantity</dt><dd>${esc(qtyText(it))}</dd></div><div><dt>Classification</dt><dd>${esc(it.cls)}</dd></div>
          <div><dt>Location</dt><dd>Sheet ${esc(it.sheet)}</dd></div>
          <div><dt>Source evidence</dt><dd><button type="button" class="link" data-act="evidence" data-fk="bp-ev">${esc(it.evidence)}</button></dd></div></dl></div>
          <div class="bpd-foot"><button type="button" class="bbtn" data-act="prev" data-fk="bp-prev" aria-label="Previous item">&larr; Previous <kbd>K</kbd></button><span>${idx + 1} of ${n}</span><button type="button" class="bbtn" data-act="next" data-fk="bp-next" aria-label="Next item">Next <kbd>J</kbd> &rarr;</button></div>`;
      }
      $('[data-bp-panel]', appEl).innerHTML = h;
    }
    function paintStatus() {
      const c = s => S.items.filter(i => i.status === s).length;
      const remaining = S.items.filter(i => i.status !== 'approved' && i.status !== 'rejected').length;
      const units = okItems().filter(i => i.unit === 'ea').reduce((s, i) => s + i.qty, 0);
      const ft = okItems().filter(i => i.unit === 'ft').reduce((s, i) => s + i.qty, 0);
      const sys = {}; okItems().forEach(i => { sys[i.cls] = (sys[i.cls] || 0) + (i.qty || 0); });
      const tot = Object.keys(sys).map(k => `<li><span>${esc(k)}</span><b>${sys[k].toLocaleString('en-US')}</b></li>`).join('') || '<li><span>Nothing approved yet</span></li>';
      $('[data-bp-status]', appEl).innerHTML =
        `<div class="bpf-stats"><span>Approved <strong>${c('approved')}</strong></span><span>Remaining <strong>${remaining}</strong></span><span>Needs attention <strong>${c('attention')}</strong></span>` +
        `<span>Missing information <strong>${c('missing')}</strong></span><span>Approved units <strong>${units.toLocaleString('en-US')} ea${ft ? ' + ' + ft.toLocaleString('en-US') + ' ft' : ''}</strong></span>` +
        `<button type="button" class="bbtn" data-act="drawer" data-fk="bp-drawer" aria-expanded="${!!S.drawer}">System totals</button></div>` +
        (S.drawer ? `<ul class="bpf-sys">${tot}</ul>` : '');
    }
    function paintBlueprint() {
      keepFocus(() => { paintCards(); paintSheetSvg(); paintPanel(); paintStatus(); });
      $('[data-bp-note]', appEl).textContent = S.note;
      $$('[data-act="tool"]', appEl).forEach(b => b.setAttribute('aria-pressed', String(S.tool === b.dataset.t)));
    }

    /* ================= Takeoff spreadsheet ================= */
    function renderSheet() {
      const needs = S.items.filter(i => i.status !== 'approved' && i.status !== 'rejected').length;
      const hrs = okItems().reduce((s, i) => s + i.hours, 0), q = S.ssq.trim().toLowerCase();
      const rows = S.items.filter(i => (S.ssf === 'all' || i.status === S.ssf) && (!q || i.name.toLowerCase().includes(q)));
      const tabs = [['all', 'All statuses'], ['ready', 'Ready'], ['attention', 'Attention'], ['missing', 'Missing'], ['approved', 'Approved']]
        .map(([k, l]) => `<button type="button" data-act="ssf" data-f="${k}" data-fk="ssf-${k}" aria-pressed="${k === S.ssf}">${l}</button>`).join('');
      const body = rows.map(i => `<tr>
        <td data-l="Status">${pill(i.status)}</td><td data-l="Item"><strong>${esc(i.name)}</strong></td><td data-l="System">${esc(i.cls)}</td>
        <td data-l="Quantity">${esc(qtyText(i))}</td><td data-l="Approved quantity">${i.status === 'approved' ? esc(qtyText(i)) : '&mdash;'}</td>
        <td data-l="Sheet">${esc(i.sheet)}</td><td data-l="Material" class="col-mat">${i.material ? money(i.material) : '&mdash;'}</td></tr>`).join('')
        || '<tr><td colspan="7" class="ss-none">No items match.</td></tr>';
      keepFocus(() => {
        view('sheet').innerHTML =
          `<h3 class="app-h" tabindex="-1">Takeoff spreadsheet</h3>
          <div class="ss-card"><p class="ss-lab">Estimated total direct cost</p><p class="ss-num">${money(direct())}</p>
            <p class="ss-sub">${S.items.length} items &middot; ${hrs} labor hrs &middot; ${needs} need review &middot; material and labor only</p></div>
          <div class="ss-bar"><label class="sr" for="ss-q">Search items</label><input id="ss-q" type="search" data-act="ssq" data-fk="ss-q" placeholder="Search items" value="${esc(S.ssq)}" autocomplete="off">
            <div class="bp-tabs" role="group" aria-label="Filter by status">${tabs}</div>
            <button type="button" class="mini" data-act="cols" data-fk="ss-cols" aria-pressed="${S.cols}">Columns</button></div>
          <div class="ss-wrap${S.cols ? '' : ' no-mat'}"><table class="ss"><thead><tr><th>Status</th><th>Item</th><th>System</th><th>Quantity</th><th>Approved quantity</th><th>Sheet</th><th class="col-mat">Material</th></tr></thead><tbody>${body}</tbody></table></div>
          <div class="app-next"><p>Every approved count rolls up here, priced.</p><button class="btn" type="button" data-act="goto" data-view="estimate">See the bid &rarr;</button></div>`;
      });
      paintChrome();
    }

    /* ================= Estimate summary + the handoff ================= */
    function renderEstimate() {
      const dyn = [];
      S.items.forEach(i => {
        if (i.status === 'approved') { if (!cost(i)) dyn.push({ tag: 'NO PRICE', title: `${i.name}, approved`, reason: 'It is counted but not classified yet, so it carries no price and is not in this number.' }); }
        else if (i.status === 'rejected') dyn.push({ tag: 'REJECTED', title: i.name, reason: `Rejected: ${i.reason || DEMO.rejectReasons[0]}. Not in the count.` });
        else dyn.push({ tag: 'NOT APPROVED', title: i.name, reason: 'Waiting on your review. Nothing counts until you approve it, so it is not in this number.' });
      });
      DEMO.plan.groups.forEach(g => g.rows.forEach(r => {
        const p = S.plan[r.id];
        if (p && (p.dismissed || p.choice)) dyn.push({ tag: 'LEFT OUT', title: `${r.code} ${r.title}`, reason: p.dismissed ? 'You dismissed this line on the project plan, so it is not priced.' : `You set this work to "${DEMO.plan.choices[p.choice]}", so it is not priced.` });
      }));
      const asm = DEMO.estimate.assumed, np = dyn.length;
      const lineText = `${asm.length} lines are assumed; every one is listed below. ` +
        (np ? `${np} ${np === 1 ? 'line carries' : 'lines carry'} no price and ${np === 1 ? 'is' : 'are'} not in this number.` : 'Every counted line is priced.');
      const li = (tag, t, r, cls) => `<li><span class="tag ${cls}">${tag}</span><div><strong>${esc(t)}</strong><p>${esc(r)}</p></div></li>`;
      const lead = LEAD_MAGNET.enabled
        ? `<form class="demo-lead" data-lead novalidate><p>Not ready? Grab the one-sheet: 12 things estimators miss.</p>
           <div class="demo-lead-row"><label class="sr" for="lead-email">Email</label><input id="lead-email" type="email" name="email" placeholder="you@company.com" autocomplete="email"><button class="mini primary" type="submit">Send it</button></div>
           <p class="demo-lead-msg" data-lead-msg role="status"></p></form>` : '';
      view('estimate').innerHTML =
        `<div class="est-head"><p class="est-tag">Rough order of magnitude &middot; Electrical</p>
          <a class="btn btn-ghost btn-small" href="#demo" data-cta="demo-download">Download estimate</a></div>
        <h3 class="app-h" tabindex="-1">Estimate summary</h3>
        <p class="est-proj">${esc(S.project.name)} &middot; ${S.project.sheets} electrical sheets</p>
        <p class="est-bid">${money(bidNumber())}<span class="est-sample">Sample</span></p>
        <p class="est-lines">${lineText}</p>
        <section class="est-scope"><h4>Scope</h4><ul>${dyn.map(d => li(d.tag, d.title, d.reason, 'is-np')).join('')}${asm.map(a => li('ASSUMED', a.title, a.reason, '')).join('')}</ul></section>
        <p class="demo-note">Sample estimate on example data. Numbers are illustrative.</p>
        <div class="demo-handoff"><h4>That's the sample. Now run it on a job you've actually bid.</h4>
          <p>Book a demo and we'll walk you through a live bid of your choice. Your drawings, your numbers, line by line.</p>
          <a class="btn" href="#demo" data-cta="demo-result">Book a demo call &rarr;</a></div>
        ${lead}
        <button class="mini quiet demo-again" type="button" data-act="again">Run another sample</button>`;
      paintChrome();
      track('demo_bid_reached', { approved: okItems().length });
    }

    /* ================= Chat: scripted, never a live model ================= */
    function chatContext() {
      const it = S.sel && byId(S.sel);
      if (S.view === 'blueprint') return it ? `Blueprint takeoff · ${it.name} selected` : 'Blueprint takeoff · No item selected';
      if (S.view === 'sheet') return 'Spreadsheet · ' + (it ? `${it.name} selected` : 'All items');
      if (S.view === 'plan') return 'This project · Project plan';
      return 'This project · Estimate summary';
    }
    function buildChat() {
      const chips = DEMO.chat.chips.map((c, i) => `<button type="button" class="chip-q" data-act="chip" data-i="${i}">${esc(c)}</button>`).join('');
      $('[data-chat]', appEl).innerHTML =
        `<div class="chat-head"><h4 id="chat-title">${esc(DEMO.chat.title)}</h4><button type="button" class="chat-x" data-act="chatclose" aria-label="Close chat">&times;</button></div>
        <p class="chat-ctx" data-chat-ctx></p>
        <ul class="chat-msgs" data-chat-msgs aria-live="polite"></ul>
        <div class="chat-chips" role="group" aria-label="Suggested questions">${chips}</div>
        <form class="chat-form" data-chat-form><label class="sr" for="chat-in">Ask a question</label><input id="chat-in" type="text" placeholder="Ask a question" autocomplete="off" maxlength="200"><button class="mini primary" type="submit">Send</button></form>`;
    }
    function paintChat() {
      const box = $('[data-chat]', appEl);
      box.hidden = !S.chatOpen;
      $('[data-chat-btn]', appEl).setAttribute('aria-expanded', String(S.chatOpen));
      const list = $('[data-chat-msgs]', appEl);
      list.innerHTML = S.chat.map(m => `<li class="msg ${m.who}">${m.html}</li>`).join('');
      list.scrollTop = list.scrollHeight;
      $('[data-chat-ctx]', appEl).textContent = chatContext();
    }
    function chatAnswer(i) {
      const it = S.sel && byId(S.sel);
      if (i === 0) return it
        ? (it.flag && (it.status === 'attention' || it.status === 'missing') ? it.flag : `Nothing is flagged on ${it.name.toLowerCase()}. It is waiting for your review, and nothing counts until you approve it.`)
        : 'Select a symbol on the drawing and I will tell you what was found and what needs your decision.';
      if (i === 1) return it ? `${it.evidence}. Use the source evidence link on the item to see every spot on the sheet.` : 'Every count links back to the sheet it came from. Select an item to see where.';
      return DEMO.chat.excluded;
    }
    function say(who, html) { S.chat.push({ who, html }); paintChat(); }
    function openChat(on) {
      S.chatOpen = on;
      if (on && !S.chat.length) S.chat.push({ who: 'bm', html: 'Ask me about this project. I answer from what is on the drawings and in the documents.' });
      paintChat();
      if (on) { track('demo_chat_opened'); setTimeout(() => { const i = $('#chat-in', appEl); if (i) i.focus({ preventScroll: true }); }, 30); }
      else { const b = $('[data-chat-btn]', appEl); if (b) b.focus({ preventScroll: true }); }
    }
    function ask(text, chip) {
      say('you', esc(text));
      track('demo_chat_question', { chip: chip != null });
      setTimeout(() => {
        if (chip != null) say('bm', esc(chatAnswer(chip)));
        else say('bm', esc(DEMO.chat.nudge) + ' <a class="btn btn-small" href="#demo" data-cta="chat">Book a demo call</a>');
      }, reduced ? 0 : 450);
    }

    /* ================= Actions ================= */
    function select(id) { S.sel = id; S.changing = false; S.ping = 0; S.note = ''; paintBlueprint(); paintChrome(); }
    function step(d) {
      const n = S.items.length, i = S.sel ? S.items.findIndex(x => x.id === S.sel) : (d > 0 ? -1 : 0);
      select(S.items[(i + d + n) % n].id);
    }
    function decide(kind, reason) {
      const it = S.sel && byId(S.sel);
      if (!it) return;
      if (kind === 'accept') { it.status = 'approved'; track('demo_item_accepted', { item: it.id }); }
      if (kind === 'reject') { it.status = 'rejected'; it.reason = reason || (it.id === 'px' ? 'Not a device' : DEMO.rejectReasons[0]); track('demo_item_rejected', { item: it.id }); }
      if (kind === 'reopen') { it.status = it.base; it.reason = null; }
      S.changing = false;
      commit(); paintBlueprint(); paintChrome();
    }
    function undoRedo(d) {
      const p = S.hp + d;
      if (p < 0 || p > S.hist.length - 1) return;
      S.hp = p; restore(S.hist[p]);
      if (S.view === 'blueprint') paintBlueprint(); else if (S.view === 'sheet') renderSheet(); else if (S.view === 'estimate') renderEstimate();
      paintChrome();
    }
    function zoom(z) { S.zoom = clamp(z, 1, 3); paintSheetSvg(); }
    const TOOL_NOTES = { hand: 'Pan tool. In the full tool you drag the sheet to move around.', measure: 'Calibrate. In the full tool you click two known points to set the scale.', search: 'Find. In the full tool you search the sheet text and jump to a match.' };

    appEl.addEventListener('click', e => {
      const t = e.target.closest('[data-act]');
      if (!t || !appEl.contains(t)) return;
      const a = t.dataset.act, id = t.dataset.id;
      if (a === 'goto') setView(t.dataset.view);
      else if (a === 'back') show('entry');
      else if (a === 'undo') undoRedo(-1);
      else if (a === 'redo') undoRedo(1);
      else if (a === 'help') { S.hint = !S.hint; paintChrome(); }
      else if (a === 'finish') setView('sheet');
      else if (a === 'chat') openChat(!S.chatOpen);
      else if (a === 'chatclose') openChat(false);
      else if (a === 'chip') { const i = +t.dataset.i; ask(DEMO.chat.chips[i], i); }
      else if (a === 'select') select(id);
      else if (a === 'next') step(1);
      else if (a === 'prev') step(-1);
      else if (a === 'accept' || a === 'reject' || a === 'reopen') decide(a, t.dataset.reason);
      else if (a === 'drawer') { S.drawer = !S.drawer; paintStatus(); }
      else if (a === 'layers') { const pop = $('[data-bp-pop]', appEl); pop.hidden = !pop.hidden; t.setAttribute('aria-expanded', String(!pop.hidden)); }
      else if (a === 'change') { S.changing = !S.changing; paintBlueprint(); }
      else if (a === 'applychange') {
        const it = byId(S.sel), v = $('[data-cls]', appEl);
        if (it && v) { it.cls = v.value; S.changing = false; commit(); paintBlueprint(); paintChrome(); }
      } else if (a === 'fixscale') {
        const it = byId(S.sel);
        if (it) { it.qty = it.fixQty; it.status = 'ready'; it.base = 'ready'; S.note = 'Scale added. The run is measured at 1,240 ft and is ready for your review.'; commit(); paintBlueprint(); paintChrome(); }
      } else if (a === 'evidence') {
        S.ping = 1; S.note = ''; paintSheetSvg();
        setTimeout(() => { S.ping = 0; if (S.view === 'blueprint') paintSheetSvg(); }, 1800);
      } else if (a === 'sf') { S.sf = t.dataset.f; paintCards(); }
      else if (a === 'sheetcard') {
        S.note = DEMO.sheets.find(s => s.code === t.dataset.code).live ? '' : 'Sample only. The full tool opens every sheet on the set.';
        $('[data-bp-note]', appEl).textContent = S.note;
      } else if (a === 'tool') { S.tool = S.tool === t.dataset.t ? null : t.dataset.t; S.note = S.tool ? TOOL_NOTES[S.tool] : ''; paintBlueprint(); }
      else if (a === 'zoomin') zoom(S.zoom + .5);
      else if (a === 'zoomout') zoom(S.zoom - .5);
      else if (a === 'fit') zoom(1);
      else if (a === 'pcorrect') { S.plan[id].corr = !S.plan[id].corr; renderPlan(); }
      else if (a === 'pdismiss') { S.plan[id].dismissed = true; renderPlan(); }
      else if (a === 'preopen') { S.plan[id].dismissed = false; renderPlan(); }
      else if (a === 'psource') { S.plan[id].src = !S.plan[id].src; renderPlan(); }
      else if (a === 'ssf') { S.ssf = t.dataset.f; renderSheet(); }
      else if (a === 'cols') { S.cols = !S.cols; renderSheet(); }
      else if (a === 'again') show('entry');
    });
    appEl.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.act === 'choice') { S.plan[t.dataset.id].choice = +t.value; renderPlan(); }
      else if (t.dataset.act === 'reason') { const it = byId(S.sel); if (it) { it.reason = t.value; commit(); paintChrome(); } }
    });
    appEl.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.act === 'ssearch') { S.sq = t.value; paintCards(); }
      else if (t.dataset.act === 'ssq') { S.ssq = t.value; renderSheet(); }
    });
    appEl.addEventListener('keydown', e => {
      const t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.dataset && t.dataset.act === 'select') { e.preventDefault(); select(t.dataset.id); }
      if (e.key === 'Escape' && S.chatOpen) { e.preventDefault(); openChat(false); }
    });
    appEl.addEventListener('submit', async e => {
      e.preventDefault();
      if (e.target.matches('[data-chat-form]')) {
        const inp = $('#chat-in', appEl), v = inp.value.trim();
        if (!v) return;
        inp.value = '';
        ask(v, null);
      } else if (e.target.matches('[data-lead]')) {
        const form = e.target, email = form.elements.email.value.trim(), msg = $('[data-lead-msg]', form);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Add a work email so we know where to send it.'; return; }
        const endpoint = $('[data-form]') && $('[data-form]').dataset.endpoint;
        try {
          if (endpoint) {
            const fd = new FormData();
            fd.append('email', email); fd.append('_subject', LEAD_MAGNET.subject);
            const res = await fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('send failed');
          }
          msg.textContent = 'Thanks. It is on its way.';
          form.elements.email.value = '';
          track('leadmagnet_submitted');
        } catch (_) { msg.textContent = "That didn't send. Try again in a moment."; }
      }
    });
    // J and K step through items, like the real tool. Arrow keys do the same inside the viewer or the review panel.
    document.addEventListener('keydown', e => {
      if (S.view !== 'blueprint' || appEl.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && t.matches && t.matches('input, select, textarea')) return;
      const r = demo.getBoundingClientRect(), visible = r.top < innerHeight * .8 && r.bottom > innerHeight * .2;
      const k = e.key.toLowerCase();
      if ((k === 'j' || k === 'k') && visible) { e.preventDefault(); step(k === 'j' ? 1 : -1); }
      else if ((k === 'a' || k === 'r' || k === 'e') && visible && S.sel && !(t.matches && t.matches('button')) ) {
        const it = byId(S.sel);
        if (it && it.status !== 'approved' && it.status !== 'rejected') {
          e.preventDefault();
          if (k === 'a' && it.status !== 'missing') decide('accept'); else if (k === 'r') decide('reject'); else if (k === 'e') { S.changing = !S.changing; paintBlueprint(); }
        }
      }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && t.closest && t.closest('.bpx-main, .bpx-detail')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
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
