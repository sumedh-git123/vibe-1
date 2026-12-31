/* BidMate tour: the 3D model, the workbook and the in-browser sheet reader behind "Take a tour".
   Everything about the sample projects is INVENTED. Never put a real customer's building, sheets, names or prices here.
   main.js calls window.BidMateTour. The 3D library and the PDF reader load only when someone opens the tour. */
(() => {
  'use strict';

  /* =====================================================================
     EDIT HERE. Sample buildings, prices and rates.
     Rooms are rectangles in feet: [name, x, y, width, depth, door x, door y, type].
     Every door opens onto the hub (the corridor or main floor), which is how the guided walk finds its way.
     ===================================================================== */
  const PROJECTS = [
    { id: 'cedar', name: 'Cedar Ridge Medical Office', sub: 'Medical office. 12 rooms and a corridor.', w: 120, d: 72, roof: 14,
      hub: ['Corridor', 0, 30, 120, 12, 'corridor'],
      rooms: [
        ['Waiting room', 0, 0, 36, 30, 18, 30, 'open'], ['Reception', 36, 0, 18, 30, 45, 30, 'office'],
        ['Exam 1', 54, 0, 16, 30, 62, 30, 'exam'], ['Exam 2', 70, 0, 16, 30, 78, 30, 'exam'],
        ['Exam 3', 86, 0, 16, 30, 94, 30, 'exam'], ['Exam 4', 102, 0, 18, 30, 111, 30, 'exam'],
        ['Lab', 0, 42, 24, 30, 12, 42, 'exam'], ['Nurse station', 24, 42, 24, 30, 36, 42, 'office'],
        ['Exam 5', 48, 42, 16, 30, 56, 42, 'exam'], ['Office', 64, 42, 18, 30, 73, 42, 'office'],
        ['Staff lounge', 82, 42, 20, 30, 92, 42, 'open'], ['Electrical room', 102, 42, 18, 30, 111, 42, 'elec']],
      exits: [[18, 0, 6], [0, 36, 6], [120, 36, 6]], rtus: [[30, 22], [84, 22], [60, 56]] },
    { id: 'harbor', name: 'Harbor Point Warehouse', sub: 'Warehouse and offices. High bays and dock doors.', w: 200, d: 120, roof: 28,
      hub: ['Warehouse floor', 36, 0, 164, 120, 'highbay'],
      rooms: [
        ['Office', 0, 0, 36, 28, 36, 14, 'office'], ['Conference room', 0, 28, 36, 24, 36, 40, 'office'],
        ['Break room', 0, 52, 36, 24, 36, 64, 'open'], ['Electrical room', 0, 76, 36, 18, 36, 85, 'elec'],
        ['Shipping office', 0, 94, 36, 26, 36, 107, 'office']],
      exits: [[0, 14, 4], [118, 0, 4], [118, 120, 4]], docks: [[200, 24], [200, 48], [200, 72], [200, 96]], rtus: [[18, 20], [18, 62]] },
    { id: 'larkspur', name: 'Larkspur Retail Fit-Out', sub: 'Retail store. Sales floor and back of house.', w: 110, d: 80, roof: 16,
      hub: ['Sales floor', 0, 24, 110, 56, 'retail'],
      rooms: [
        ['Stockroom', 0, 0, 40, 24, 20, 24, 'open'], ['Fitting rooms', 40, 0, 22, 24, 51, 24, 'exam'],
        ['Office', 62, 0, 18, 24, 71, 24, 'office'], ['Break room', 80, 0, 14, 24, 87, 24, 'open'],
        ['Electrical room', 94, 0, 16, 24, 102, 24, 'elec']],
      exits: [[55, 80, 8], [110, 52, 4]], rtus: [[32, 48], [78, 48]] }
  ];
  // Unit prices and labor units are round sample figures, not market prices. per: E = each, C = per 100, M = per 1,000.
  const ITEMS = {
    troffer:  ['Lighting', '2x4 LED troffer', 95, 'E', 1.0, 'E'], highbay: ['Lighting', 'LED high bay', 210, 'E', 1.75, 'E'],
    downlight:['Lighting', 'LED downlight, 6 in', 70, 'E', .8, 'E'], exit: ['Lighting', 'Exit sign with battery', 60, 'E', .75, 'E'],
    switch:   ['Lighting', 'Wall switch, 20A', 6, 'E', .25, 'E'], sensor: ['Lighting', 'Ceiling occupancy sensor', 75, 'E', .5, 'E'],
    recept:   ['Power', 'Duplex receptacle, 20A', 5, 'E', .25, 'E'], rtu: ['Power', 'Rooftop unit connection', 185, 'E', 4, 'E'],
    dock:     ['Power', 'Dock door connection', 120, 'E', 2.5, 'E'], panel: ['Power', 'Panelboard, 42 circuit', 1450, 'E', 14, 'E'],
    xfmr:     ['Power', 'Utility transformer connection', 600, 'E', 8, 'E'],
    data:     ['Low voltage', 'Data outlet, 2 port', 18, 'E', .5, 'E'], ttb: ['Low voltage', 'Telecom backboard', 90, 'E', 2, 'E'],
    horn:     ['Fire alarm', 'Horn strobe', 85, 'E', .75, 'E'], facp: ['Fire alarm', 'Fire alarm panel', 1900, 'E', 16, 'E'],
    emt:      ['Conduit and wire', 'Conduit, 3/4 in EMT', 95, 'C', 4.5, 'C'], fdr: ['Conduit and wire', 'Feeder conduit, 3 in PVC', 420, 'C', 11, 'C'],
    fitting:  ['Conduit and wire', 'EMT couplings and straps', 110, 'C', 3, 'C'],
    w12:      ['Conduit and wire', 'Wire, #12 THHN copper', 190, 'M', 6, 'M'], w10: ['Conduit and wire', 'Wire, #10 THHN copper', 300, 'M', 7, 'M'],
    wfdr:     ['Conduit and wire', 'Feeder wire, #3/0 copper', 4200, 'M', 22, 'M'],
    box:      ['Conduit and wire', 'Outlet box with cover', 4, 'E', .3, 'E']
  };
  // Sample rates. The real app starts these blank so nobody mistakes a sample for their own numbers.
  const RATES = { mtax: 7, stax: 0, ohm: 10, ohl: 10, mum: 8, mul: 8 };   // percent: material tax, sales tax, overhead and markup on material and labor
  const CREW = [['Foreman', 1, 48], ['Journeyman', 3, 42], ['Apprentice', 2, 26]].map(c => ({ name: c[0], share: c[1], rate: c[2], burden: 30, fringe: 12 }));
  const DRAWING = { Lighting: 'E-101', Power: 'E-201', 'Low voltage': 'E-301', 'Fire alarm': 'E-301', 'Conduit and wire': 'E-101, E-201' };
  // Names and colors match the app's own viewer.
  const SYSTEMS = {
    light: { name: 'Lighting', color: '#c79a00' }, recept: { name: 'Receptacles', color: '#1565ff' },
    equip: { name: 'Equipment power', color: '#f07800' }, lowv: { name: 'Data', color: '#00a040' },
    fa: { name: 'Fire alarm', color: '#e000c0' }, feeder: { name: 'Service and feeders', color: '#d6002a' }
  };

  /* ================= Build one model from a floor plan. The 3D view and the workbook both read it. ================= */
  const WALL = 10, EYE = 5.6;
  function build(P) {
    const room = (a, hub) => hub
      ? { name: a[0], x: a[1], y: a[2], w: a[3], d: a[4], type: a[5], hub: true }
      : { name: a[0], x: a[1], y: a[2], w: a[3], d: a[4], door: [a[5], a[6]], type: a[7] };
    const hub = room(P.hub, true), rooms = P.rooms.map(r => room(r)), all = [hub].concat(rooms);
    all.forEach(r => { r.c = [r.x + r.w / 2, r.y + r.d / 2]; r.ceil = r.type === 'highbay' ? 24 : r.type === 'retail' ? 12 : 9; r.level = r.ceil + 1; });

    // Walls: merge the room edges on each line, then cut the openings out.
    const lines = {};
    all.forEach(r => [['h', r.y, r.x, r.x + r.w], ['h', r.y + r.d, r.x, r.x + r.w], ['v', r.x, r.y, r.y + r.d], ['v', r.x + r.w, r.y, r.y + r.d]]
      .forEach(([o, k, a, b]) => (lines[o + k] = lines[o + k] || { o, k, seg: [] }).seg.push([a, b])));
    const gaps = rooms.map(r => [r.door[0], r.door[1], 4, 7]).concat(P.exits.map(e => [e[0], e[1], e[2], 7.5]), (P.docks || []).map(e => [e[0], e[1], 10, 10]));
    const walls = [];
    Object.values(lines).forEach(({ o, k, seg }) => {
      const ext = o === 'h' ? k === 0 || k === P.d : k === 0 || k === P.w, top = ext ? P.roof : WALL;
      const add = (a, b, y0) => { if (b - a > .05) walls.push({ a: o === 'h' ? [a, k] : [k, a], b: o === 'h' ? [b, k] : [k, b], y0, y1: top, ext }); };
      seg.sort((a, b) => a[0] - b[0]);
      const merged = [];
      seg.forEach(s => { const l = merged[merged.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else merged.push(s.slice()); });
      const cuts = gaps.filter(g => (o === 'h' ? g[1] : g[0]) === k).map(g => [o === 'h' ? g[0] : g[1], g[2], g[3]]).sort((a, b) => a[0] - b[0]);
      merged.forEach(([a, b]) => {
        let at = a;
        cuts.filter(c => c[0] > a && c[0] < b).forEach(([m, w, h]) => { add(at, m - w / 2, 0); add(m - w / 2, m + w / 2, h); at = m + w / 2; });
        add(at, b, 0);
      });
    });

    // Devices, by what each kind of room usually has.
    const devices = [], dev = (key, sys, p, z, r, label) => { const v = { key, sys, p, z, room: r.name, level: r.level, label: label || ITEMS[key][1] }; devices.push(v); return v; };
    const spaced = (len, gap) => { const n = Math.max(1, Math.round(len / gap)); return Array.from({ length: n }, (_, i) => len * (i + .5) / n); };
    const elec = all.find(r => r.type === 'elec');
    all.forEach(r => {
      const big = r.type === 'highbay' ? 25 : r.type === 'retail' ? 13 : 11, fx = r.type === 'highbay' ? 'highbay' : r.type === 'retail' || r.type === 'corridor' ? 'downlight' : 'troffer';
      spaced(r.d, big).forEach((y, i) => { const xs = spaced(r.w, big); (i % 2 ? xs.reverse() : xs).forEach(x => dev(fx, 'light', [r.x + x, r.y + y], r.ceil, r)); });
      dev('sensor', 'light', [r.c[0] + 2, r.c[1] + 2], r.ceil, r);
      if (r.door) {
        const inX = Math.sign(r.c[0] - r.door[0]), inY = Math.sign(r.c[1] - r.door[1]), side = r.door[0] === r.x || r.door[0] === r.x + r.w;
        dev('switch', 'light', side ? [r.door[0] + inX * .4, r.door[1] + 3.2] : [r.door[0] + 3.2, r.door[1] + inY * .4], 4, r);
      }
      // receptacles around the walls, clear of the openings
      const gap = r.type === 'highbay' ? 40 : r.type === 'corridor' ? 30 : r.type === 'retail' ? 20 : 11, spots = [];
      spaced(r.w, gap).forEach(x => spots.push([r.x + x, r.y + .4])); spaced(r.d, gap).forEach(y => spots.push([r.x + r.w - .4, r.y + y]));
      spaced(r.w, gap).reverse().forEach(x => spots.push([r.x + x, r.y + r.d - .4])); spaced(r.d, gap).reverse().forEach(y => spots.push([r.x + .4, r.y + y]));
      spots.filter(p => !gaps.some(g => Math.hypot(g[0] - p[0], g[1] - p[1]) < g[2] / 2 + 1.5)).forEach(p => dev('recept', 'recept', p, r.type === 'highbay' ? 4 : 1.5, r));
      if (r.type === 'office' || r.type === 'exam') { dev('data', 'lowv', [r.x + r.w - .4, r.c[1] + 3], 1.5, r); dev('data', 'lowv', [r.x + .4, r.c[1] - 3], 1.5, r); }
      if (r.type !== 'elec') dev('horn', 'fa', r.door ? [r.c[0], r.door[1] === r.y ? r.y + r.d - .4 : r.y + .4] : [r.x + 6, r.y + .4], 7.5, r);
    });
    P.exits.forEach(e => { const r = all.find(q => e[0] >= q.x && e[0] <= q.x + q.w && e[1] >= q.y && e[1] <= q.y + q.d); dev('exit', 'light', [e[0] + Math.sign(P.w / 2 - e[0]) * (e[0] === 0 || e[0] === P.w ? .5 : 0), e[1] + (e[1] === 0 ? .5 : e[1] === P.d ? -.5 : 0)], 8.3, r); });
    P.rtus.forEach((p, i) => { const v = dev('rtu', 'equip', p, P.roof + 2.2, hub, 'RTU-' + (i + 1)); v.level = P.roof - 1; });
    (P.docks || []).forEach((p, i) => { dev('dock', 'equip', [p[0] - .8, p[1] + 6.5], 5, hub, 'Dock door ' + (i + 1)); });

    // Panels stand along the electrical room's wall farthest from its door.
    const panels = {}, side = elec.door[0] === elec.x || elec.door[0] === elec.x + elec.w;
    ['LP', 'RP', 'FACP', 'TTB'].forEach((n, i) => {
      const far = side ? [elec.x + 1, elec.y + elec.d * (i + 1) / 5] : [elec.x + elec.w * (i + 1) / 5, elec.door[1] === elec.y ? elec.y + elec.d - 1 : elec.y + 1];
      panels[n] = dev(n === 'FACP' ? 'facp' : n === 'TTB' ? 'ttb' : 'panel', n === 'FACP' ? 'fa' : n === 'TTB' ? 'lowv' : 'feeder', far, 4.5, elec, n === 'LP' ? 'Panel LP' : n === 'RP' ? 'Panel RP' : n === 'FACP' ? 'Fire alarm panel' : 'Telecom board');
      panels[n].panel = true;
    });

    // Circuits: group each system in room order, then run conduit above the ceiling with one drop at each device.
    const runs = [], circuits = {};
    const len = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
    const plan = [['light', 'LP', 10, '20A 1P'], ['recept', 'RP', 8, '20A 1P'], ['equip', 'RP', 1, '40A 3P'], ['fa', 'FACP', 999, ''], ['lowv', 'TTB', 6, '']];
    const num = { LP: 1, RP: 1, FACP: 1, TTB: 1 };
    plan.forEach(([sys, pn, max, breaker]) => {
      const list = devices.filter(v => v.sys === sys && !v.panel);
      for (let i = 0; i < list.length; i += max) {
        const id = `${pn}-${num[pn]++}`, set = list.slice(i, i + max);
        let from = panels[pn], total = 0, home = 0;
        // nearest next, starting from the panel
        const left = set.slice(), order = [];
        let at = from;
        while (left.length) { left.sort((a, b) => Math.hypot(a.p[0] - at.p[0], a.p[1] - at.p[1]) - Math.hypot(b.p[0] - at.p[0], b.p[1] - at.p[1])); at = left.shift(); order.push(at); }
        order.forEach((v, k) => {
          const L = Math.max(from.level, v.level), p3 = [];
          p3.push(k ? [from.p[0], from.p[1], from.level] : [from.p[0], from.p[1], 7.4]);
          p3.push([from.p[0], from.p[1], L], [v.p[0], from.p[1], L], [v.p[0], v.p[1], L], [v.p[0], v.p[1], v.z]);
          const l = len(p3) + (k ? 0 : 5);
          if (!k) home = l;
          total += l; v.ckt = id;
          runs.push({ sys, ckt: id, kind: k ? 'branch' : 'homerun', p3, len: l });
          from = v;
        });
        const heavy = sys === 'equip' || (home > 100 && (sys === 'light' || sys === 'recept'));
        circuits[id] = { panel: panels[pn].label, breaker, n: set.length, len: total, load: set[0].label + (set.length > 1 && !set.every(v => v.key === set[0].key) ? ' and others' : ''),
          sys, gauge: sys === 'fa' || sys === 'lowv' ? null : heavy ? 'w10' : 'w12', cond: sys === 'equip' ? 4 : 3,
          wire: sys === 'fa' ? 'Fire alarm cable' : sys === 'lowv' ? 'Data cable' : `${sys === 'equip' ? 3 : 2}#${heavy ? 10 : 12}, #${heavy ? 10 : 12}G`, conduit: '3/4 in EMT' };
      }
    });
    // Service: transformer outside, underground to panel RP, then across to LP.
    const tx = [elec.c[0] < P.w / 2 ? -14 : P.w + 14, elec.c[1]], xf = dev('xfmr', 'feeder', tx, 2.6, elec, 'Utility transformer');
    [['RP', xf.p], ['LP', panels.RP.p]].forEach(([n, a], i) => {
      const b = panels[n].p, h = i ? 8.4 : -2, p3 = [[a[0], a[1], i ? 7.4 : 1], [a[0], a[1], h], [b[0], a[1], h], [b[0], b[1], h], [b[0], b[1], i ? 7.4 : 1.5]], id = 'FDR-' + n;
      runs.push({ sys: 'feeder', ckt: id, kind: 'feeder', p3, len: len(p3) });
      circuits[id] = { panel: panels[n].label, breaker: '', n: 0, len: len(p3), load: 'Feeder to ' + panels[n].label, sys: 'feeder', wire: '4#3/0, #6G', conduit: '3 in PVC' };
    });

    // Quantities come from the model above. Takeoff lines are per room; the Extension sheet adds them up per item.
    const lines2 = [], line = (key, area, qty, sys) => { qty = Math.round(qty); if (qty > 0) lines2.push({ key, area, qty, sys, drawing: DRAWING[ITEMS[key][0]] }); };
    const areas = {}; devices.forEach(v => { const a = v.key === 'rtu' ? 'Roof' : v.key === 'xfmr' ? 'Outside' : v.room; (areas[a] = areas[a] || {})[v.key] = (areas[a][v.key] || 0) + 1; });
    Object.entries(areas).forEach(([a, c]) => Object.entries(c).forEach(([k, n]) => line(k, a, n)));
    const ALL = 'Whole building', ftOf = f => runs.filter(f).reduce((t, r) => t + r.len, 0);
    ['light', 'recept', 'equip', 'lowv', 'fa'].forEach(k => line('emt', ALL, ftOf(r => r.sys === k), k));
    const branch = ftOf(r => r.kind !== 'feeder'), fdr = ftOf(r => r.kind === 'feeder'), wire = g => Object.values(circuits).filter(c => c.gauge === g).reduce((t, c) => t + c.len * c.cond, 0) * 1.1;
    line('fitting', ALL, branch / 5); line('w12', ALL, wire('w12')); line('w10', ALL, wire('w10')); line('fdr', ALL, fdr); line('wfdr', ALL, fdr * 4 * 1.1);
    line('box', ALL, devices.filter(v => !v.panel && !['rtu', 'dock', 'xfmr'].includes(v.key)).length);
    const items = {}; lines2.forEach(l => { const I = ITEMS[l.key]; items[l.key] = { cat: I[0], name: I[1], unit: ['emt', 'fdr', 'w12', 'w10', 'wfdr'].includes(l.key) ? 'ft' : 'ea', price: I[2], per: I[3], disc: 0, labor: I[4], lper: I[5] }; });
    return { P, hub, rooms, all, walls, devices, runs, circuits, lines: lines2, items };
  }

  /* ================= Library loading ================= */
  const base = new URL('../vendor/', document.currentScript.src).href;
  let threeP = null;
  const loadThree = () => threeP || (threeP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = base + 'three-r128.min.js';
    s.onload = () => res(window.THREE); s.onerror = () => { threeP = null; s.remove(); rej(new Error('3D library did not load')); };
    document.head.appendChild(s);
  }));

  /* ================= 3D viewer: bird's eye and walk inside ================= */
  const VIEW_HTML = `
    <div class="tv-stage" data-stage>
      <canvas class="tv-canvas" data-cv tabindex="0" aria-label="3D model of the sample building. Use the room buttons to move around."></canvas>
      <div class="tv-seg" role="group" aria-label="View">
        <button type="button" data-t="bird" aria-pressed="true">Bird's eye</button><button type="button" data-t="walk" aria-pressed="false">Walk inside</button>
      </div>
      <div class="tv-zoom"><button type="button" data-t="in" aria-label="Zoom in">+</button><button type="button" data-t="out" aria-label="Zoom out">&minus;</button><button type="button" data-t="full" aria-label="Full screen" title="Full screen">&#x26F6;</button></div>
      <canvas class="tv-mini" data-mini width="360" height="240" hidden aria-label="Floor plan. Click to move there."></canvas>
      <div class="tv-pad" data-pad hidden>
        <button type="button" data-k="turnL" aria-label="Turn left">&#8634;</button><button type="button" data-k="fwd" aria-label="Walk forward">&#9650;</button><button type="button" data-k="turnR" aria-label="Turn right">&#8635;</button>
        <button type="button" data-k="left" aria-label="Step left">&#9664;</button><button type="button" data-k="back" aria-label="Walk back">&#9660;</button><button type="button" data-k="right" aria-label="Step right">&#9654;</button>
      </div>
      <p class="tv-room" data-room aria-live="polite" hidden></p>
      <div class="tv-card" data-card hidden><button type="button" data-t="close" aria-label="Close">&times;</button><h4 data-ct></h4><dl data-cl></dl></div>
      <p class="tv-load" data-load>Loading the 3D model&hellip;</p>
    </div>
    <div class="tv-side">
      <button type="button" class="btn tv-play" data-t="tour">Walk through every room</button>
      <p class="tv-help" data-help></p>
      <h4>Go to a room</h4><div class="tv-chips" data-rooms></div>
      <h4>Systems</h4><div class="tv-sys" data-sys></div>
      <h4>Building</h4>
      <div class="tv-chips"><button type="button" data-t="walls" aria-pressed="false">Solid walls</button><button type="button" data-t="roof" aria-pressed="false">Roof</button><button type="button" data-t="labels" aria-pressed="true">Labels</button><button type="button" data-t="top">Straight down</button><button type="button" data-t="tilt">Angled</button></div>
      <p class="tv-note">Conduit routes are proposed for estimating. This building is invented for the tour.</p>
    </div>`;

  function createViewer(root, M, opts) {
    const THREE = window.THREE, q = s => root.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const reduced = opts.reduced, P = M.P, C = [P.w / 2, P.d / 2], span = Math.max(P.w, P.d * 1.25);
    const cv = q('[data-cv]'), mini = q('[data-mini]');
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141a21);
    const camera = new THREE.PerspectiveCamera(45, 1, .3, 3000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, .95));
    const sun = new THREE.DirectionalLight(0xffffff, .55); sun.position.set(-120, 300, -80); scene.add(sun);
    const orbit = { t: new THREE.Vector3(C[0], 0, C[1]), dist: span * 1.25, phi: .85, theta: -.5 };
    const walk = { x: M.hub.c[0], z: M.hub.c[1], yaw: Math.PI / 2, pitch: -.05, path: [], eye: EYE };
    const st = { mode: 'bird', dirty: true, sel: null, tour: null, walls: false, roof: false, labels: true, visible: true, dead: false }, keys = {}, on = {};
    const mats = {}, runM = [], devM = [], labels = [], offs = [];
    const listen = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); };
    const mesh = (g, m, x, y, z, ry) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; scene.add(o); return o; };

    // ground and the floor plan drawn on it
    mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: 0x232b34 }), C[0], -.1, C[1]).rotation.x = -Math.PI / 2;
    const fc = document.createElement('canvas'), F = Math.min(12, 2048 / Math.max(P.w, P.d)); fc.width = P.w * F; fc.height = P.d * F;
    const x2 = fc.getContext('2d'); x2.fillStyle = '#e9e3d5'; x2.fillRect(0, 0, fc.width, fc.height);
    x2.strokeStyle = 'rgba(42,92,168,.16)'; x2.lineWidth = 1; x2.beginPath();
    for (let i = 0; i <= P.w; i += 4) { x2.moveTo(i * F, 0); x2.lineTo(i * F, fc.height); } for (let i = 0; i <= P.d; i += 4) { x2.moveTo(0, i * F); x2.lineTo(fc.width, i * F); } x2.stroke();
    x2.strokeStyle = '#2a5ca8'; x2.lineWidth = 4; M.walls.forEach(w => { if (w.y0) return; x2.beginPath(); x2.moveTo(w.a[0] * F, w.a[1] * F); x2.lineTo(w.b[0] * F, w.b[1] * F); x2.stroke(); });
    const tex = new THREE.CanvasTexture(fc); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    mesh(new THREE.PlaneGeometry(P.w, P.d), new THREE.MeshBasicMaterial({ map: tex }), C[0], 0, C[1]).rotation.x = -Math.PI / 2;

    // walls and roof
    const wm = { true: new THREE.MeshLambertMaterial({ color: 0xcfd6dd, side: THREE.DoubleSide }), false: new THREE.MeshLambertMaterial({ color: 0xaeb9c4, side: THREE.DoubleSide }) };
    M.walls.forEach(w => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1]; mesh(new THREE.BoxGeometry(Math.hypot(dx, dz), w.y1 - w.y0, .5), wm[w.ext], (w.a[0] + w.b[0]) / 2, (w.y0 + w.y1) / 2, (w.a[1] + w.b[1]) / 2, -Math.atan2(dz, dx)); });
    const roof = mesh(new THREE.BoxGeometry(P.w, .3, P.d), new THREE.MeshLambertMaterial({ color: 0x7d8894 }), C[0], P.roof, C[1]);

    // conduit: one mesh per run, straight cylinders joined end to end
    const up = new THREE.Vector3(0, 1, 0);
    function tube(pts, r) {
      const pos = [], nor = [], idx = [], qt = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), N = 6;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], d = new THREE.Vector3().subVectors(b, a); if (d.length() < .01) continue;
        d.normalize(); qt.setFromUnitVectors(up, d); const o = pos.length / 3;
        for (let e = 0; e < 2; e++) for (let s = 0; s < N; s++) { const t = s / N * Math.PI * 2; n.set(Math.cos(t), 0, Math.sin(t)).applyQuaternion(qt); v.copy(e ? b : a).addScaledVector(d, e ? r : -r).addScaledVector(n, r); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); }
        for (let s = 0; s < N; s++) { const k = (s + 1) % N; idx.push(o + s, o + N + s, o + k, o + k, o + N + s, o + N + k); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
    }
    for (const k in SYSTEMS) { on[k] = true; mats[k] = new THREE.MeshLambertMaterial({ color: SYSTEMS[k].color, emissive: SYSTEMS[k].color, emissiveIntensity: .25, side: THREE.DoubleSide }); }
    const faded = {}; for (const k in SYSTEMS) faded[k] = new THREE.MeshLambertMaterial({ color: SYSTEMS[k].color, transparent: true, opacity: .18, depthWrite: false });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    M.runs.forEach(r => { const pts = r.p3.map(p => new THREE.Vector3(p[0], Math.max(p[2], .12), p[1])); const m = mesh(tube(pts, r.kind === 'feeder' ? .28 : .1), mats[r.sys], 0, 0, 0); m.userData = { run: r, pts, sys: r.sys, ckt: r.ckt }; runM.push(m); });
    const SIZE = { troffer: [4, .3, 2], highbay: [2.2, 1, 2.2], downlight: [.9, .25, .9], exit: [1.3, .75, 1.3], switch: [.45, .7, .45], sensor: [.6, .25, .6], recept: [.55, .8, .55], rtu: [9, 4.4, 6], dock: [.8, 1.6, 1.2], panel: [1.8, 6, 1.8], xfmr: [6, 5.2, 6], data: [.5, .5, .5], ttb: [2.4, 5, 2.4], horn: [.7, .8, .7], facp: [1.6, 2.6, 1.6] };
    M.devices.forEach(v => { const s = SIZE[v.key], m = mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), mats[v.sys], v.p[0], v.z, v.p[1]); m.userData = { dev: v, sys: v.sys, ckt: v.ckt, c: m.position.clone() }; devM.push(m); });

    // labels
    function label(text, size, x, y, z) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), f = '600 40px "IBM Plex Sans", system-ui, sans-serif'; g.font = f;
      c.width = Math.ceil(g.measureText(text).width) + 28; c.height = 60; g.font = f; g.fillStyle = 'rgba(20,26,33,.8)'; g.fillRect(0, 0, c.width, 60); g.fillStyle = '#e9eef3'; g.textBaseline = 'middle'; g.fillText(text, 14, 31);
      const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(size * c.width / 60, size, 1); s.position.set(x, y, z); s.renderOrder = 10; scene.add(s); labels.push(s);
    }
    M.all.forEach(r => label(r.name, span / 48, r.c[0], WALL + 3, r.c[1]));

    const dirty = () => { st.dirty = true; };
    const press = (sel, v) => { const b = q(`[data-t="${sel}"]`); if (b) b.setAttribute('aria-pressed', String(v)); };
    function walls(v) { st.walls = v; for (const k in wm) { const m = wm[k]; m.transparent = !v; m.opacity = v ? 1 : .4; m.depthWrite = v; m.needsUpdate = true; } press('walls', v); dirty(); }
    function setRoof(v) { st.roof = v; roof.visible = v; press('roof', v); dirty(); }
    function vis() { runM.concat(devM).forEach(m => { m.visible = on[m.userData.sys]; }); labels.forEach(s => { s.visible = st.labels && st.mode === 'bird'; }); dirty(); }

    function mode(m) {
      st.mode = m; press('bird', m === 'bird'); press('walk', m === 'walk'); mini.hidden = q('[data-pad]').hidden = q('[data-room]').hidden = m !== 'walk';
      q('[data-help]').textContent = m === 'bird' ? 'Drag to move, right-drag or Shift + drag to tilt and turn. Click any conduit or device to see its circuit.' : 'Click the floor to walk there and drag to look around. Arrow keys or W A S D also work after you click the model.';
      if (m === 'bird') stopTour(); vis(); roomLabel();
    }
    const inside = (r, x, z) => x >= r.x && x <= r.x + r.w && z >= r.y && z <= r.y + r.d;
    const roomAt = () => M.rooms.find(r => inside(r, walk.x, walk.z)) || (inside(M.hub, walk.x, walk.z) ? M.hub : null);
    let lastRoom;
    function roomLabel() {
      const r = roomAt(), n = r ? r.name : 'Outside'; if (n !== lastRoom) { lastRoom = n; q('[data-room]').textContent = n; }
      root.querySelectorAll('[data-go]').forEach(b => b.setAttribute('aria-pressed', String(st.mode === 'walk' && b.dataset.go === n)));
    }
    // Where to stand in a room: just inside the door, looking across it.
    function stand(r) {
      if (!r.door) { const long = r.w >= r.d; return long ? { x: r.x + r.w * .12, z: r.c[1], yaw: -Math.PI / 2 } : { x: r.c[0], z: r.y + r.d * .12, yaw: Math.PI }; }
      const dx = r.c[0] - r.door[0], dz = r.c[1] - r.door[1], l = Math.hypot(dx, dz), k = Math.min(l, 4) / l;
      return { x: r.door[0] + dx * k, z: r.door[1] + dz * k, yaw: Math.atan2(-dx, -dz) };
    }
    function go(r) { stopTour(); const s = stand(r); Object.assign(walk, s, { pitch: -.05, path: [] }); mode('walk'); }
    // Guided walk: out through the door, across the hub, in through the next door.
    const outside = r => { const h = M.hub, dx = r.door[0] - r.c[0], dz = r.door[1] - r.c[1], side = r.door[0] === r.x || r.door[0] === r.x + r.w; return side ? { x: r.door[0] + Math.sign(dx) * Math.min(5, h.w / 2), z: r.door[1] } : { x: r.door[0], z: r.door[1] + Math.sign(dz) * Math.min(5, h.d / 2) }; };
    function legs(a, b) { const p = []; if (a && a.door) p.push({ x: a.door[0], z: a.door[1] }, outside(a)); if (b.door) p.push(outside(b), { x: b.door[0], z: b.door[1] }); const s = stand(b); p.push({ x: s.x, z: s.z }); p[p.length - 1].face = s.yaw; return p; }
    function startTour() {
      const list = [M.hub].concat(M.rooms); go(M.hub); st.tour = { list, i: 0, wait: 1.6 };
      q('[data-t="tour"]').textContent = 'Stop the walk'; opts.track('tour_walkthrough');
    }
    function stopTour() { if (!st.tour) return; st.tour = null; walk.path = []; q('[data-t="tour"]').textContent = 'Walk through every room'; }
    const turn = (to, k) => { let d = (to - walk.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; walk.yaw += d * k; return Math.abs(d); };
    function tourStep(dt) {
      const T = st.tour; if (walk.path.length) return;
      T.wait -= dt; if (!reduced && T.wait > 0) { walk.yaw += Math.sin(T.wait * 2.4) * .22 * dt; dirty(); }
      if (T.wait > 0) return;
      if (T.i >= T.list.length - 1) { stopTour(); return; }
      const a = T.list[T.i], b = T.list[++T.i]; T.wait = reduced ? 3 : 2.2;
      if (reduced) { Object.assign(walk, stand(b)); roomLabel(); dirty(); } else walk.path = legs(a, b);
    }

    // picking: nearest conduit or device to the pointer, in screen pixels
    const A = new THREE.Vector3(), B = new THREE.Vector3();
    const scr = (v, o) => { o.copy(v).project(camera); return o.z < 1 && o.z > -1 ? [(o.x + 1) / 2 * cv.clientWidth, (1 - o.y) / 2 * cv.clientHeight] : null; };
    function pick(x, y) {
      let best = null, bd = 14;
      devM.forEach(m => { if (!m.visible) return; const s = scr(m.userData.c, A); if (!s) return; const d = Math.hypot(s[0] - x, s[1] - y) - 4; if (d < bd) { bd = d; best = m; } });
      runM.forEach(m => { if (!m.visible) return; const pt = m.userData.pts; for (let i = 0; i < pt.length - 1; i++) { const a = scr(pt[i], A), b = scr(pt[i + 1], B); if (!a || !b) continue; const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy, t = L ? clamp(((x - a[0]) * vx + (y - a[1]) * vy) / L, 0, 1) : 0, d = Math.hypot(x - a[0] - t * vx, y - a[1] - t * vy); if (d < bd) { bd = d; best = m; } } });
      return best;
    }
    const paintSel = fn => runM.concat(devM).forEach(m => { const s = m.userData.sys; m.material = !fn ? mats[s] : fn(m.userData) ? white : faded[s]; });
    function card(title, rows, color) { q('[data-ct]').textContent = title; const dl = q('[data-cl]'); dl.textContent = ''; rows.forEach(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; dl.append(t, d); }); q('[data-card]').style.borderLeftColor = color; q('[data-card]').hidden = false; }
    function select(m) {
      dirty(); if (!m) { paintSel(null); q('[data-card]').hidden = true; return; }
      const u = m.userData, c = u.ckt && M.circuits[u.ckt], ft = n => Math.round(n).toLocaleString('en-US') + ' ft';
      paintSel(w => u.ckt ? w.ckt === u.ckt : w === u);
      const rows = [['System', SYSTEMS[u.sys].name]];
      if (u.dev) rows.push(['Room', u.dev.key === 'rtu' ? 'Roof' : u.dev.key === 'xfmr' ? 'Outside' : u.dev.room]); else rows.push(['This run', ft(u.run.len)]);
      if (c) { rows.push(['Circuit', u.ckt], ['Panel', c.panel + (c.breaker ? ', ' + c.breaker : '')], ['Wire', c.wire], ['Conduit', c.conduit], ['Circuit total', ft(c.len) + (c.n ? `, ${c.n} device${c.n > 1 ? 's' : ''}` : '')]); }
      card(u.dev ? u.dev.label : u.run.kind === 'homerun' ? 'Home run to panel' : u.run.kind === 'feeder' ? 'Feeder' : 'Branch conduit', rows, SYSTEMS[u.sys].color);
    }
    // From the workbook: light up everything behind one line.
    function showItem(key, name, qty, area, sys) {
      const g = { w12: u => u.run && M.circuits[u.ckt].gauge === 'w12', w10: u => u.run && M.circuits[u.ckt].gauge === 'w10', emt: u => u.run && u.sys !== 'feeder' && (!sys || u.sys === sys), fitting: u => u.run && u.sys !== 'feeder', fdr: u => u.run && u.sys === 'feeder', wfdr: u => u.run && u.sys === 'feeder', box: u => u.dev && !u.dev.panel && !['rtu', 'dock', 'xfmr'].includes(u.dev.key) }[key] || (u => u.dev && u.dev.key === key && (!area || ['Roof', 'Outside'].includes(area) || u.dev.room === area));
      for (const k in on) on[k] = true; root.querySelectorAll('[data-sy]').forEach(i => { i.checked = true; });
      stopTour(); setRoof(false); mode('bird'); view('tilt'); const rm = M.all.find(r => r.name === area); if (rm) { orbit.t.set(rm.c[0], 0, rm.c[1]); orbit.dist = Math.max(45, Math.max(rm.w, rm.d) * 1.6) * fit(); } paintSel(g); reveal(); card(name, [['Area', area || 'Whole building'], ['In the workbook', qty], ['On the model', 'Shown in white']], '#fff'); dirty();
    }
    const fit = () => camera.aspect < 1 ? 1.3 : 1;
    // The buttons sit under the model, so bring it back into view when one of them moves the camera.
    const reveal = () => { const s = q('[data-stage]'), b = s.getBoundingClientRect(); if (b.height && (b.top < 70 || b.bottom > innerHeight + 40)) s.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); };
    function view(v) { orbit.t.set(C[0], 0, C[1]); orbit.dist = span * 1.25 * fit(); if (v === 'top') { orbit.phi = .001; orbit.theta = 0; } else { orbit.phi = .85; orbit.theta = -.5; } dirty(); }
    const zoom = k => { if (st.mode === 'bird') orbit.dist = clamp(orbit.dist * k, 15, 900); else step(k < 1 ? 5 : -5, 0); dirty(); };
    function step(f, s) { const c = Math.cos(walk.yaw), n = Math.sin(walk.yaw); walk.x = clamp(walk.x - n * f + c * s, -30, P.w + 30); walk.z = clamp(walk.z - c * f - n * s, -30, P.d + 30); walk.path = []; dirty(); }

    // pointer
    const pt = new Map(); let moved = 0, pinch = 0, btn = 0, shift = false;
    listen(cv, 'contextmenu', e => e.preventDefault());
    listen(cv, 'pointerdown', e => { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) moved = 0; btn = e.button; shift = e.shiftKey; });
    listen(cv, 'pointermove', e => {
      const o = pt.get(e.pointerId); if (!o) return;
      const dx = e.clientX - o[0], dy = e.clientY - o[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pt.size === 2) { const a = [...pt.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) { if (st.mode === 'bird') { orbit.dist = clamp(orbit.dist * pinch / d, 15, 900); orbit.theta -= dx * .003; } else step((d - pinch) * .1, 0); } pinch = d; dirty(); return; }
      if (moved < 4) return;
      if (st.mode === 'bird') {
        if (btn === 2 || shift) { orbit.theta -= dx * .006; orbit.phi = clamp(orbit.phi - dy * .006, .001, 1.5); }
        else { const k = orbit.dist * .0017, c = Math.cos(orbit.theta), s = Math.sin(orbit.theta); orbit.t.x = clamp(orbit.t.x - (dx * c + dy * s) * k, -60, P.w + 60); orbit.t.z = clamp(orbit.t.z - (-dx * s + dy * c) * k, -60, P.d + 60); }
      } else { stopTour(); walk.yaw += dx * .005; walk.pitch = clamp(walk.pitch + dy * .005, -1.3, 1.3); }
      dirty();
    });
    const end = e => {
      if (!pt.delete(e.pointerId)) return; pinch = 0;
      if (e.type === 'pointercancel' || moved >= 5 || btn !== 0 || pt.size) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = pick(x, y);
      if (hit) { stopTour(); return select(hit); }
      select(null);
      if (st.mode === 'walk') { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x / r.width * 2 - 1, 1 - y / r.height * 2), camera); const t = -rc.ray.origin.y / rc.ray.direction.y; if (t > 0 && t < 400) { stopTour(); const p = rc.ray.at(t, new THREE.Vector3()); walk.path = [{ x: clamp(p.x, -30, P.w + 30), z: clamp(p.z, -30, P.d + 30), keep: true }]; dirty(); } }
    };
    listen(cv, 'pointerup', end); listen(cv, 'pointercancel', end);
    // The page scrolls past the model as usual. The wheel zooms only once someone has clicked into it.
    listen(cv, 'wheel', e => { if (document.activeElement !== cv) return; e.preventDefault(); if (st.mode === 'bird') orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * .0012), 15, 900); else { stopTour(); step(-e.deltaY * .03, 0); } dirty(); }, { passive: false });
    listen(cv, 'pointerleave', () => { if (!pt.size) cv.blur(); });
    const KM = { ArrowUp: 'fwd', KeyW: 'fwd', ArrowDown: 'back', KeyS: 'back', KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnL', ArrowRight: 'turnR', KeyQ: 'turnL', KeyE: 'turnR' };
    listen(cv, 'keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KM[e.code]; if (k && st.mode === 'walk') { stopTour(); keys[k] = true; e.preventDefault(); } if (e.code === 'Escape') select(null); });
    listen(cv, 'keyup', e => { if (KM[e.code]) keys[KM[e.code]] = false; });
    listen(cv, 'blur', () => { for (const k in keys) keys[k] = false; });
    root.querySelectorAll('[data-k]').forEach(b => {
      const k = b.dataset.k, off = () => { keys[k] = false; };
      listen(b, 'pointerdown', e => { e.preventDefault(); stopTour(); keys[k] = true; }); ['pointerup', 'pointerleave', 'pointercancel', 'blur', 'keyup'].forEach(ev => listen(b, ev, off));
      listen(b, 'contextmenu', e => e.preventDefault());
      listen(b, 'keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); stopTour(); keys[k] = true; } });
    });

    // map
    const ms = Math.min(mini.width / (P.w + 12), mini.height / (P.d + 12));
    listen(mini, 'click', e => { const r = mini.getBoundingClientRect(); stopTour(); walk.path = []; walk.x = clamp((e.clientX - r.left) / r.width * mini.width / ms - 6, 0, P.w); walk.z = clamp((e.clientY - r.top) / r.height * mini.height / ms - 6, 0, P.d); dirty(); });
    function drawMini() {
      const x = mini.getContext('2d'), X = v => (v + 6) * ms; x.clearRect(0, 0, mini.width, mini.height); x.fillStyle = '#26303b'; x.fillRect(X(0), X(0), P.w * ms, P.d * ms);
      x.strokeStyle = '#8f9ca9'; x.lineWidth = 2; M.walls.forEach(w => { if (w.y0) return; x.beginPath(); x.moveTo(X(w.a[0]), X(w.a[1])); x.lineTo(X(w.b[0]), X(w.b[1])); x.stroke(); });
      x.save(); x.translate(X(walk.x), X(walk.z)); x.rotate(-walk.yaw); x.fillStyle = '#ffc933'; x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.fill(); x.restore();
    }

    // buttons
    const acts = { bird: () => mode('bird'), walk: () => { stopTour(); mode('walk'); }, in: () => zoom(.8), out: () => zoom(1.25), walls: () => walls(!st.walls), roof: () => setRoof(!st.roof),
      labels: () => { st.labels = !st.labels; press('labels', st.labels); vis(); }, top: () => { mode('bird'); setRoof(false); view('top'); }, tilt: () => { mode('bird'); view('tilt'); }, close: () => select(null),
      tour: () => st.tour ? stopTour() : (startTour(), reveal()), full: () => { const s = q('[data-stage]'); if (document.fullscreenElement) document.exitFullscreen(); else s.requestFullscreen().catch(() => {}); } };
    listen(root, 'click', e => { const b = e.target.closest('[data-t],[data-go]'); if (!b) return; if (b.dataset.go) { go(M.all.find(r => r.name === b.dataset.go)); reveal(); opts.track('tour_room', { room: b.dataset.go }); } else acts[b.dataset.t](); });
    if (!q('[data-stage]').requestFullscreen) q('[data-t="full"]').hidden = true;
    M.all.forEach(r => { const b = document.createElement('button'); b.type = 'button'; b.dataset.go = r.name; b.textContent = r.name; b.setAttribute('aria-pressed', 'false'); q('[data-rooms]').append(b); });
    Object.keys(SYSTEMS).forEach(k => { const l = document.createElement('label'); l.innerHTML = `<input type="checkbox" checked data-sy="${k}"><i style="background:${SYSTEMS[k].color}"></i>${SYSTEMS[k].name}`; q('[data-sys]').append(l); });
    listen(root, 'change', e => { if (e.target.dataset.sy) { on[e.target.dataset.sy] = e.target.checked; vis(); } });

    function place() {
      if (st.mode === 'bird') {
        const o = orbit, s = Math.sin(o.phi); camera.fov = camera.aspect < 1 ? 62 : 45;
        camera.position.set(o.t.x + o.dist * s * Math.sin(o.theta), o.dist * Math.cos(o.phi), o.t.z + o.dist * s * Math.cos(o.theta));
        if (o.phi > .05) camera.up.set(0, 1, 0); else camera.up.set(-Math.sin(o.theta), 0, -Math.cos(o.theta)); camera.lookAt(o.t);
      } else { const c = Math.cos(walk.pitch); camera.fov = 72; camera.up.set(0, 1, 0); camera.position.set(walk.x, walk.eye, walk.z); camera.lookAt(walk.x - Math.sin(walk.yaw) * c, walk.eye + Math.sin(walk.pitch), walk.z - Math.cos(walk.yaw) * c); }
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }
    let last = 0;
    function loop(t) {
      if (st.dead) return; requestAnimationFrame(loop);
      const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (!st.visible) return;
      if (st.mode === 'walk') {
        const v = 16 * dt; let f = 0, s = 0; if (keys.fwd) f += v; if (keys.back) f -= v; if (keys.left) s -= v; if (keys.right) s += v;
        if (keys.turnL) { walk.yaw += 1.6 * dt; dirty(); } if (keys.turnR) { walk.yaw -= 1.6 * dt; dirty(); } if (f || s) step(f, s);
        if (st.tour) tourStep(dt);
        const g = walk.path[0];
        if (g) {
          const dx = g.x - walk.x, dz = g.z - walk.z, L = Math.hypot(dx, dz), sp = (st.tour ? 13 : 24) * dt;
          let k = 1; if (!g.keep && L > .5) k = turn(Math.atan2(-dx, -dz), Math.min(1, 5 * dt)) > 1 ? .25 : 1;
          if (L <= sp) { walk.x = g.x; walk.z = g.z; if (g.face != null && turn(g.face, Math.min(1, 6 * dt)) > .03) { /* finish turning */ } else walk.path.shift(); } else { walk.x += dx / L * sp * k; walk.z += dz / L * sp * k; }
          walk.pitch += (-.05 - walk.pitch) * (g.keep ? 0 : Math.min(1, 3 * dt)); dirty();
        }
      }
      if (st.dirty) { st.dirty = false; place(); renderer.render(scene, camera); if (st.mode === 'walk') { drawMini(); roomLabel(); } }
    }
    const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; dirty(); };
    const ro = new ResizeObserver(size); ro.observe(q('[data-stage]'));
    const io = new IntersectionObserver(e => { st.visible = e[0].isIntersecting; dirty(); }); io.observe(cv);
    walls(false); setRoof(false); mode('bird'); size(); view('tilt'); q('[data-load]').hidden = true; requestAnimationFrame(loop);
    return { showItem, stop: stopTour, destroy() { st.dead = true; offs.forEach(f => f()); ro.disconnect(); io.disconnect(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } };
  }

  /* ================= Workbook: a cut-down copy of the app's sheets, same names and the same price build-up ================= */
  const DIV = { E: 1, C: 100, M: 1000 }, cents = n => Math.round(n * 100) / 100, usd = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const one = n => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), int = n => n.toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TABS = [['takeoff', 'Takeoff'], ['extension', 'Extension'], ['labor', 'Direct labor'], ['final', 'Final pricing'], ['summary', 'Price summary']];
  const LOCKED = ['Subcontractors', 'General expenses', 'Equipment', 'Bid breakdown', 'Quote pad'];
  function createWorkbook(root, M, opts) {
    const copy = o => JSON.parse(JSON.stringify(o)), fresh = () => ({ lines: copy(M.lines), items: copy(M.items), crew: copy(CREW), rate: copy(RATES) });
    let W = fresh(), tab = 'takeoff', edited = false, area = '';
    const net = i => i.price / DIV[i.per] * (1 - i.disc / 100), hr = i => i.labor / DIV[i.lper], keys = Object.keys(ITEMS).filter(k => M.items[k]);
    // Every number on every sheet, worked out in the order the app does it.
    function model() {
      const o = {}, R = W.rate, q = {}; let mat = 0, hours = 0;
      W.lines.forEach((l, n) => { const i = W.items[l.key]; q[l.key] = (q[l.key] || 0) + l.qty; o['lm' + n] = usd(l.qty * net(i)); o['lh' + n] = one(l.qty * hr(i)); });
      keys.forEach(k => { const i = W.items[k], m = cents(q[k] * net(i)), h = q[k] * hr(i); mat += m; hours += h; o['q' + k] = int(q[k]); o['n' + k] = '$' + net(i).toFixed(net(i) < 1 ? 4 : 2); o['m' + k] = usd(m); o['h' + k] = one(h); });
      const shares = W.crew.reduce((s, c) => s + c.share, 0); let labor = 0, crewH = 0;
      W.crew.forEach((c, n) => { const h = shares ? hours * c.share / shares : 0, sub = cents(h * c.rate), t = cents(sub + cents(sub * c.burden / 100) + cents(h * c.fringe)); labor += t; crewH += h; o['ch' + n] = one(h); o['cs' + n] = usd(sub); o['ct' + n] = usd(t); o['cf' + n] = h ? usd(t / h) : '$0.00'; });
      const mt = cents(mat * R.mtax / 100), cost = mat + mt + labor, ohm = cents(mat * R.ohm / 100), ohl = cents(labor * R.ohl / 100), mum = cents((mat + ohm) * R.mum / 100), mul = cents((labor + ohl) * R.mul / 100), sell = cost + ohm + ohl + mum + mul, st = cents(sell * R.stax / 100);
      const V = { mat, mt, labor, cost, ohm, ohl, mum, mul, sell, st, final: sell + st }; Object.keys(V).forEach(k => { o['v' + k] = usd(V[k]); o['s' + k] = V.final ? (V[k] / V.final * 100).toFixed(1) + '%' : '0.0%'; });
      o.tm = usd(mat); o.th = one(hours); o.tch = one(crewH); return { o, final: V.final, noLabor: hours > 0 && !labor };
    }
    let no; const N = () => `<th class="wb-n">${no++}</th>`, out = (k, c) => `<td class="r ${c || ''}" data-o="${k}"></td>`;
    const cell = (path, v, label) => `<td class="r e"><input type="text" inputmode="decimal" data-c="${path}" value="${v}" aria-label="${esc(label)}"></td>`;
    const grid = (cols, body) => `<table class="wb-t"><thead><tr class="wb-l"><th></th>${cols.map((_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('')}</tr><tr><th class="wb-n">1</th>${cols.map(c => `<th scope="col"${c[1] ? ' class="r"' : ''}>${c[0]}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
    const SHEET = {
      takeoff: () => grid([['Description'], ['Drawing'], ['Area'], ['System'], ['Quantity', 1], ['Material $', 1], ['Hours', 1], ['Source']], W.lines.map((l, n) => { if (area && l.area !== area) return ''; const i = W.items[l.key]; return `<tr>${N()}<td>${esc(i.name)}</td><td>${l.drawing}</td><td>${esc(l.area)}</td><td>${l.sys ? SYSTEMS[l.sys].name : i.cat}</td>${cell(`lines.${n}.qty`, l.qty, `${i.name}, ${l.area}, quantity`)}${out('lm' + n)}${out('lh' + n)}<td><button type="button" class="wb-see" data-see="${n}">See it in 3D</button></td></tr>`; }).join('') + (area ? '' : `<tr class="wb-sum">${N()}<td colspan="5">Total</td>${out('tm')}${out('th')}<td></td></tr>`)),
      extension: () => grid([['Description'], ['Quantity', 1], ['Trade price', 1], ['U'], ['Disc %', 1], ['Net cost', 1], ['Labor', 1], ['U'], ['Total material', 1], ['Total hours', 1]], keys.map(k => { const i = W.items[k]; return `<tr>${N()}<td>${esc(i.name)}</td>${out('q' + k)}${cell(`items.${k}.price`, i.price, i.name + ' trade price')}<td>${i.per}</td>${cell(`items.${k}.disc`, i.disc, i.name + ' discount percent')}${out('n' + k)}${cell(`items.${k}.labor`, i.labor, i.name + ' labor hours')}<td>${i.lper}</td>${out('m' + k)}${out('h' + k)}</tr>`; }).join('') + `<tr class="wb-sum">${N()}<td colspan="8">Total</td>${out('tm')}${out('th')}</tr>`),
      labor: () => grid([['Labor type'], ['Crew share', 1], ['Hours', 1], ['Rate $', 1], ['Subtotal', 1], ['Burden %', 1], ['Fringe $/hr', 1], ['Total', 1], ['Full rate', 1]], W.crew.map((c, n) => `<tr>${N()}<td>${c.name}</td>${cell(`crew.${n}.share`, c.share, c.name + ' crew share')}${out('ch' + n)}${cell(`crew.${n}.rate`, c.rate, c.name + ' rate')}${out('cs' + n)}${cell(`crew.${n}.burden`, c.burden, c.name + ' burden percent')}${cell(`crew.${n}.fringe`, c.fringe, c.name + ' fringe per hour')}${out('ct' + n)}${out('cf' + n)}</tr>`).join('') + `<tr class="wb-sum">${N()}<td colspan="2">Total</td>${out('tch')}<td colspan="4"></td>${out('vlabor')}<td></td></tr>`),
      final: () => { const L = (name, k, r, c) => `<tr class="${c || ''}">${N()}<td>${name}</td>${r ? cell('rate.' + r, W.rate[r], name + ' percent') : '<td></td>'}${out('v' + k)}</tr>`; return grid([['Item'], ['Percent', 1], ['Calculated', 1]], L('Material', 'mat') + L('Material tax', 'mt', 'mtax') + L('Labor', 'labor') + L('Total cost', 'cost', null, 'wb-c') + L('Overhead on material', 'ohm', 'ohm') + L('Overhead on labor', 'ohl', 'ohl') + L('Markup on material', 'mum', 'mum') + L('Markup on labor', 'mul', 'mul') + L('Selling price', 'sell', null, 'wb-c') + L('Sales tax', 'st', 'stax') + L('Final price', 'final', null, 'wb-sum')); },
      summary: () => grid([['Item'], ['Amount', 1], ['Share of price', 1]], [['Material', 'mat'], ['Material tax', 'mt'], ['Labor', 'labor'], ['Overhead on material', 'ohm'], ['Overhead on labor', 'ohl'], ['Markup on material', 'mum'], ['Markup on labor', 'mul'], ['Sales tax', 'st'], ['Final price', 'final', 'wb-sum']].map(([n, k, c]) => `<tr class="${c || ''}">${N()}<td>${n}</td>${out('v' + k)}${out('s' + k)}</tr>`).join(''))
    };
    function calc() {
      const m = model(); root.querySelectorAll('[data-o]').forEach(td => { td.textContent = m.o[td.dataset.o]; });
      root.querySelector('[data-final]').textContent = '$' + int(Math.round(m.final)); root.querySelector('[data-flag]').hidden = !m.noLabor; root.querySelector('[data-reset]').disabled = !edited;
    }
    function paint() {
      no = 2; const names = [...new Set(M.lines.map(l => l.area))];
      root.innerHTML = `<div class="wb-top"><div><h3 class="app-h" tabindex="-1">Workbook</h3><p>Counts and footage come from the 3D model. Change any blue number and the price follows.</p></div><p class="wb-sell"><span>Final price, sample</span><strong data-final></strong><em data-flag hidden>Labor isn't priced. Not ready to bid.</em></p></div>
        ${tab === 'takeoff' ? `<label class="wb-area">Area <select data-area><option value="">All areas</option>${names.map(n => `<option${n === area ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
        <div class="wb"><div class="wb-scroll" tabindex="0" role="region" aria-label="${TABS.find(t => t[0] === tab)[1]} sheet">${SHEET[tab]()}</div>
        <div class="wb-tabs"><div role="group" aria-label="Sheets">${TABS.map(([k, l]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}${LOCKED.map(l => `<span title="In the full app">${l}</span>`).join('')}</div><button type="button" class="wb-reset" data-reset>Reset</button></div></div>
        <p class="demo-note">All prices, labor units and rates are made-up sample values. Grayed-out sheets are in the full app.</p>`;
      calc();
    }
    const at = path => { const p = path.split('.'), k = p.pop(); return [p.reduce((o, x) => o[x], W), k]; };
    const num = v => { const n = parseFloat(String(v).replace(/[$,%\s]/g, '')); return isFinite(n) && n >= 0 ? Math.min(n, 1e7) : null; };
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; paint(); root.querySelector(`[data-tab="${tab}"]`).focus({ preventScroll: true }); opts.track('tour_sheet', { sheet: tab }); }
      else if (b.dataset.see) { const l = W.lines[b.dataset.see], i = W.items[l.key]; opts.see(l.key, i.name, int(l.qty) + ' ' + i.unit, l.area === 'Whole building' ? '' : l.area, l.sys); }
      else if ('reset' in b.dataset) { W = fresh(); edited = false; paint(); }
    };
    root.oninput = e => { const t = e.target; if (!t.dataset.c) return; let n = num(t.value); if (n != null && /disc$/.test(t.dataset.c)) n = Math.min(n, 100); if (n == null) { t.setAttribute('aria-invalid', 'true'); return; } t.removeAttribute('aria-invalid'); const [o, k] = at(t.dataset.c); o[k] = k === 'qty' ? Math.round(n) : n; edited = true; calc(); };
    root.onchange = e => { const t = e.target; if (t.dataset.area != null) { area = t.value; paint(); root.querySelector('[data-area]').focus({ preventScroll: true }); return; } if (!t.dataset.c) return; const [o, k] = at(t.dataset.c); t.value = o[k]; t.removeAttribute('aria-invalid'); };
    root.onkeydown = e => { const t = e.target; if (!t.dataset.c || !['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return; const f = t.dataset.c.split('.').pop(), all = [...root.querySelectorAll('input[data-c]')].filter(i => tab === 'final' || i.dataset.c.endsWith('.' + f)), n = all[all.indexOf(t) + (e.key === 'ArrowUp' ? -1 : 1)]; if (n) { e.preventDefault(); n.focus(); n.select(); } };
    paint();
  }

  /* ================= A visitor's own PDF: opened and read here in the browser, never sent anywhere =================
     This lists the sheets. It does not build a model or a takeoff, and the page says so.
     LIVE HOOK: when BidMate can process a set online, send the file from here and mount the returned model. */
  const MAX_MB = 80, MAX_PAGES = 80, MAX_THUMBS = 24;
  async function readPdf(file, onStep) {
    if (file.size > MAX_MB * 1048576) throw new Error(`That file is over ${MAX_MB} MB. Try a smaller PDF, or bring it to a demo.`);
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('The tour can open PDF files only.');
    onStep('Opening your PDF', 0);
    const lib = await import(base + 'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
    let doc; try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; }
    catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'That PDF is password protected, so the tour can\'t open it.' : 'That file didn\'t open as a PDF. Try another one.'); }
    const n = Math.min(doc.numPages, MAX_PAGES), sheets = [];
    for (let i = 1; i <= n; i++) {
      onStep(`Reading page ${i} of ${n}`, i / n);
      const page = await doc.getPage(i), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
      // The sheet number is normally the largest code in the bottom right corner, in the title block.
      let best = null, chars = 0;
      tc.items.forEach(t => { const s = (t.str || '').trim(); chars += s.length; if (!/^[A-Z]{1,3}[-. ]?\d{1,3}(\.\d{1,2})?[A-Z]?$/.test(s)) return; const [x, y] = vp.convertToViewportPoint(t.transform[4], t.transform[5]), h = Math.hypot(t.transform[2], t.transform[3]); if (x > vp.width * .7 && y > vp.height * .6 && (!best || h > best.h)) best = { s, h }; });
      sheets.push({ page: i, code: best && best.s, scan: chars < 20, elec: !!best && /^E/.test(best.s) }); page.cleanup();
    }
    return { doc, name: file.name, pages: doc.numPages, sheets };
  }
  function createSheets(root, R, sample) {
    const elec = R.sheets.filter(s => s.elec), scans = R.sheets.filter(s => s.scan).length, order = elec.concat(R.sheets.filter(s => !s.elec)), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    root.innerHTML = `<h3 class="app-h" tabindex="-1">Your sheets</h3>
      <p class="app-intro">${esc(R.name)}: ${pl(R.pages, 'page')}${R.pages > R.sheets.length ? `, first ${R.sheets.length} read` : ''}. ${elec.length ? pl(elec.length, 'sheet') + ' numbered as electrical.' : 'No electrical sheet numbers found.'}${scans ? ` ${pl(scans, 'page')} ${scans === 1 ? 'looks' : 'look'} like a scan with no readable text.` : ''}</p>
      <div class="ys-say"><p><strong>This is as far as the tour goes on your own drawings.</strong> The 3D model and workbook here belong to the sample, ${esc(sample)}. We run your set with you on a call. Your file has stayed in this browser.</p><a class="btn btn-small" href="#demo" data-cta="tour-upload">Run my drawings</a></div>
      <div class="ys-grid">${order.slice(0, MAX_THUMBS).map(s => `<figure><canvas data-pg="${s.page}"></canvas><figcaption>${esc(s.code || 'Page ' + s.page)}${s.elec ? ' <span>Electrical</span>' : ''}</figcaption></figure>`).join('')}</div>${order.length > MAX_THUMBS ? `<p class="demo-note">Showing ${MAX_THUMBS} of ${order.length} pages.</p>` : ''}`;
    let dead = false;
    (async () => { for (const c of root.querySelectorAll('canvas')) { if (dead) return; try { const p = await R.doc.getPage(+c.dataset.pg), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 520 / v1.width }); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; p.cleanup(); } catch (_) { c.replaceWith(Object.assign(document.createElement('p'), { textContent: 'This page did not draw.' })); } } })();
    return { destroy() { dead = true; R.doc.destroy(); } };
  }

  window.BidMateTour = {
    projects: PROJECTS, build, readPdf, createSheets, createWorkbook,
    async mount3d(root, M, opts) { root.innerHTML = VIEW_HTML; try { await loadThree(); return createViewer(root, M, opts); } catch (e) { root.querySelector('[data-load]').textContent = 'The 3D model needs WebGL and couldn\'t start in this browser. The workbook still works.'; return null; } }
  };
})();
