/* =====================================================================
   ROOM KIT — floors, walls, doors, obstacles, traps, props + room scenes.

   ROOM: 15x9 tiles (960x576). Floor = 13x7 tiles at (64,64)-(896,512).
   ART.ROOMS.setSize(cols, rows) switches every room drawing to another
   room size (cols x rows FLOOR tiles, odd numbers so doors sit on a tile
   center). The default is 13x7; mobile.html uses bigger rooms.
   3/4 view: tall top wall face, slanted side faces, thin bottom face,
   dark cap ring around everything.
   ORIGINS
     tiles / decals / wall pieces -> top-left (0,0)
     obstacles / traps / props    -> ground contact center. For a floor
                                     tile (tx,ty) that is (tile center x,
                                     tile bottom - 6) — see ART.ROOMS.tile()
     doors / wall turret          -> center of the doorway on the floor edge,
                                     local -y points into the wall
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const T = 64;
  let W = 15, H = 9, RW = T * W, RH = T * H, NC = 13, NR = 7; // NC x NR = floor tiles
  const FL = { x0: 64, y0: 64, x1: 896, y1: 512 };
  const CAP = { x0: 14, y0: 10, x1: 946, y1: 534 };
  // pillars / beams / lights along a wall of n tiles: near both ends, plus an
  // inner pair on long walls (keeps the original 13x7 look exactly)
  const spots = (n, edge, long, gap) => (n >= long ? [edge, n / 2 - gap, n / 2 + gap, n - edge] : [edge, n - edge]);
  const lerp = A.lerp;
  const h2 = (x, y, s = 0) => A.hash(x * 131.71 + y * 71.37 + s * 17.93 + 0.5);
  const TH = (id) => P.themes[id] || P.themes.hangar;

  /* ------------------------------------------------------------ RAMPS */
  const R = {
    cargo: { dd: '#2d221a', d: '#473629', b: '#67533d', l: '#826b50', ll: '#9e8669' },
    plate: { dd: '#24262d', d: '#383b44', b: '#545862', l: '#707580', ll: '#939aa5' },
    block: { dd: '#16181e', d: '#252932', b: '#3b414d', l: '#545c6a', ll: '#77808f' },
    rust: { dd: '#3a1e12', d: '#5e301a', b: '#8a4a26', l: '#b06a3a', ll: '#d0905a' },
    wood: { dd: '#2e1c10', d: '#4a2e1a', b: '#6e4526', l: '#8e5e36', ll: '#ae7a4c' },
    toxic: { dd: '#2a2e12', d: '#454e1e', b: '#66712c', l: '#86923e', ll: '#a9b65a' },
    concrete: { dd: '#29282c', d: '#403e44', b: '#5c5960', l: '#7a777e', ll: '#9c99a0' },
    spike: { dd: '#4a505c', d: '#7d8594', b: '#c3cad6', l: '#eef2f8', ll: '#ffffff' },
    hazard: { dd: '#6a4a0a', d: P.hazard.d, b: P.hazard.b, l: P.hazard.l, ll: '#fff4c0' },
    egg: { dd: '#4a2a12', d: '#8a5424', b: '#c4874e', l: '#e4ae78', ll: '#ffe0bd' },
    voidc: '#06050b',
  };
  const TECH = '86,196,214', FLESH = '235,110,170', ACID = P.acid.rgb, ALARM = P.alarm.rgb, GOLD = P.heroShot.rgb;
  const up1 = (r) => ({ dd: r.d, d: r.b, b: r.l, l: r.ll || r.l, ll: r.ll || r.l }); // a ramp one step lighter (top faces)
  const dn1 = (r) => ({ dd: r.dd, d: r.dd, b: r.d, l: r.b, ll: r.l });

  const LOOK = {
    hangar: { frame: R.plate, panel: { dd: '#24252c', d: '#33353d', b: '#474a54', l: '#5d616c', ll: '#7a7e88' }, wallPanel: { d: '#26262d', b: '#3c3b46', l: '#4d4c58' } },
    mines: { frame: R.plate, panel: R.rust, wallPanel: null },
    reactor: { frame: { dd: '#0e1a1d', d: '#1b2c31', b: '#2a4249', l: '#3c5c64', ll: '#567c85' }, panel: { dd: '#0b1214', d: '#142024', b: '#1f3036', l: '#2d454c', ll: '#41626a' }, wallPanel: { d: '#132024', b: '#1f2f34', l: '#2b3f45' } },
    hive: { frame: P.chitin, panel: dn1(P.flesh), wallPanel: null },
  };

  /* keep light upper-left in world space under a rotation */
  function withLight(rot, fn) {
    const L = D.LIGHT, ox = L[0], oy = L[1];
    const cs = Math.cos(-rot), sn = Math.sin(-rot);
    L[0] = cs * ox - sn * oy; L[1] = sn * ox + cs * oy;
    try { fn(); } finally { L[0] = ox; L[1] = oy; }
  }

  /* --------------------------------------------------------- HELPERS */
  function rivet(c, x, y, F, r = 1.5) {
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = F.d; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.35, y - r * 0.35, r * 0.45); c.fillStyle = F.l; c.fill();
  }
  function bolt(c, x, y, r = 1.8, col = P.cream.d) {
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.38); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
  }
  // diagonal hazard stripes filling the current clip region bbox
  function hazardFill(c, x, y, w, h, col = P.hazard.b, ink = P.ink, gap = 7, alpha = 1) {
    c.save(); c.globalAlpha *= alpha;
    c.fillStyle = col; c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    for (let k = -h - gap * 2; k < w + h; k += gap * 2) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + gap, y + h); c.lineTo(x + k + gap + h, y); c.lineTo(x + k + h, y); c.closePath(); c.fill(); }
    c.restore();
  }
  function dust(c, x, y, r, a, col = '#7a7480') {
    if (a <= 0.01 || r <= 0) return;
    c.save(); c.globalAlpha *= a;
    c.beginPath(); D.circ(c, x, y, r); D.circ(c, x + r * 0.75, y + r * 0.2, r * 0.68); D.circ(c, x - r * 0.65, y + r * 0.28, r * 0.6);
    c.fillStyle = col; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.25, y - r * 0.3, r * 0.48); c.fillStyle = D.mix(col, '#ffffff', 0.25); c.fill();
    c.restore();
  }
  // ballistic debris. draw(c, x, y, rot, i, r1, r2, r3, landed)
  function debris(c, p, seed, n, draw, o = {}) {
    const g = 300, spread = o.spread ?? 1, lift = o.lift ?? 1, y0b = o.y0 ?? -20;
    D.burst(n, seed, (i, r1, r2, r3) => {
      const vx = (r1 - 0.5) * 130 * spread, vy = -(55 + r2 * 85) * lift;
      const y0 = y0b - r3 * 14, yEnd = 1 + (r3 - 0.5) * 18 + (o.yEnd || 0);
      const disc = vy * vy - 2 * g * (y0 - yEnd);
      const tl = (-vy + Math.sqrt(Math.max(0, disc))) / g;
      const tt = Math.min(p * 0.95, tl);
      const x = vx * tt, y = y0 + vy * tt + 0.5 * g * tt * tt;
      const rot = (r1 - 0.5) * 14 * tt + r3 * TAU;
      draw(c, x, y, rot, i, r1, r2, r3, tt >= tl);
    });
  }
  // cartoon fireball (outlined puffs). q 0..1
  function boom(c, x, y, q, sc = 1) {
    if (q <= 0 || q >= 1) return;
    const grow = A.easeOut(A.seg(q, 0, 0.35)), fade = A.seg(q, 0.35, 1);
    D.glow(c, x, y - 10 * sc, 90 * sc * (0.5 + grow), GOLD, 1 - fade);
    // shockwave
    c.save(); c.beginPath(); D.ell(c, x, y, 18 * sc + q * 80 * sc, (18 * sc + q * 80 * sc) * 0.42);
    c.lineWidth = 4 * (1 - q) * sc; c.strokeStyle = `rgba(255,236,190,${0.8 * (1 - q)})`; c.stroke(); c.restore();
    const cols = [P.heroShot.core, P.heroShot.b, '#ff8a3a', '#6b6470'];
    const stage = Math.min(3, Math.floor(fade * 3.2 + grow * 0.6));
    D.burst(8, 91, (i, r1, r2, r3) => {
      const a = r1 * TAU, d = (6 + r2 * 18) * sc * (0.4 + grow * 0.9);
      const px = x + Math.cos(a) * d, py = y - 18 * sc + Math.sin(a) * d * 0.75 - fade * 26 * sc * (0.5 + r3);
      const r = (10 + r3 * 9) * sc * (0.5 + grow * 0.8) * (1 - fade * 0.55);
      const col = cols[Math.min(3, stage + (i % 3 === 0 ? 1 : 0))];
      c.save(); c.globalAlpha *= 1 - A.seg(fade, 0.6, 1);
      D.flat(c, (c) => D.circ(c, px, py, r), col, { lw: 2.2 * sc });
      c.restore();
    });
    if (q < 0.16) { const f = 1 - q / 0.16; c.beginPath(); D.circ(c, x, y - 16 * sc, 30 * sc * (0.6 + f)); c.fillStyle = `rgba(255,252,236,${f})`; c.fill(); }
  }
  function scorch(c, x, y, r, a = 0.55) {
    c.save(); c.globalAlpha *= a;
    D.fill(c, (c) => D.radialBlob(c, x, y, r, r * 0.42, 9, (i) => 0.75 + 0.45 * A.hash(i * 3.3 + 7)), '#120f12');
    D.fill(c, (c) => D.radialBlob(c, x, y, r * 0.6, r * 0.25, 7, (i) => 0.8 + 0.3 * A.hash(i * 5.1 + 2)), '#060508');
    c.restore();
  }
  function lampGlow(c, x, y, rgb, on, r = 3) {
    D.solid(c, (c) => D.circ(c, x, y, r + 1.6), P.charcoal, { k: 1, h: 0, lw: 1.6 });
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = on ? `rgb(${rgb})` : '#2a2730'; c.fill();
    if (on) { D.glow(c, x, y, r * 6, rgb, on); c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.4); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill(); }
  }

  /* ============================================================ FLOORS */
  function plateBase(c, F, seed) {
    c.fillStyle = F.b; c.fillRect(0, 0, T, T);
    const n = (A.hash(seed) - 0.5) * 0.035;
    c.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.6})` : `rgba(0,0,0,${-n})`; c.fillRect(0, 0, T, T);
    c.fillStyle = D.rgba(F.l, 0.26); c.fillRect(1.4, 1.4, T - 2.8, 1.2); c.fillRect(1.4, 1.4, 1.2, T - 2.8);
    c.fillStyle = D.rgba(F.d, 0.55); c.fillRect(1.4, T - 2.6, T - 2.8, 1.2); c.fillRect(T - 2.6, 1.4, 1.2, T - 2.8);
    c.fillStyle = F.dd; c.fillRect(-0.7, -0.7, 1.4, T + 0.7); c.fillRect(-0.7, -0.7, T + 0.7, 1.4);
  }
  function mottle(c, F, seed, n = 5, a1 = 0.3, a2 = 0.16) {
    for (let i = 0; i < n; i++) {
      const r = 5 + A.hash(seed + i * 9.3) * 9;
      const x = r + A.hash(seed + i * 3.1) * (T - r * 2), y = r + A.hash(seed + i * 5.7) * (T - r * 2);
      c.beginPath(); D.ell(c, x, y, r, r * 0.7); c.fillStyle = i % 2 ? D.rgba(F.d, a1) : D.rgba(F.l, a2); c.fill();
    }
  }
  function grate(c, x, y, w, h, F, glow, t = 0) {
    D.fill(c, (c) => D.rr(c, x - 1.5, y - 1.5, w + 3, h + 3, 4), F.dd);
    D.fill(c, (c) => D.rr(c, x, y, w, h, 3), glow ? '#0b0a0e' : D.mix(F.dd, '#000000', 0.35));
    if (glow) D.glow(c, x + w / 2, y + h / 2, Math.max(w, h) * 0.8, glow, 0.55 + 0.25 * Math.sin(t * 2.4));
    const n = Math.floor(h / 5.2);
    for (let i = 0; i < n; i++) {
      const yy = y + 2.4 + i * ((h - 3) / n);
      c.fillStyle = F.d; c.fillRect(x + 2, yy, w - 4, 2.2);
      c.fillStyle = D.rgba(F.l, 0.6); c.fillRect(x + 2, yy, w - 4, 0.7);
    }
    c.fillStyle = D.rgba(F.l, 0.5); c.fillRect(x - 1.5, y - 1.5, w + 3, 1);
  }
  // calm floor detail helpers (never near-black, never object-like)
  function softVent(c, x, y, w, h, F) {
    D.fill(c, (c) => D.rr(c, x, y, w, h, 3), D.mix(F.b, F.d, 0.32));
    const n = Math.floor(h / 6);
    for (let i = 0; i < n; i++) { const yy = y + 3 + i * ((h - 4) / n); c.fillStyle = D.rgba(F.d, 0.5); c.fillRect(x + 3, yy, w - 6, 1.5); c.fillStyle = D.rgba(F.l, 0.18); c.fillRect(x + 3, yy + 1.6, w - 6, 0.7); }
    c.fillStyle = D.rgba(F.l, 0.3); c.fillRect(x, y + h - 0.8, w, 0.8);
  }
  function softPebble(c, x, y, r, F, seed) {
    D.solid(c, (c) => D.radialBlob(c, x, y, r, r * 0.72, 6, (i) => 0.8 + 0.35 * A.hash(seed + i * 1.7)), { d: D.mix(F.b, F.d, 0.6), b: D.mix(F.b, F.l, 0.35), l: D.mix(F.b, F.ll, 0.4) }, { k: 0.8, h: 0.4, lw: 0.9, ink: D.mix(F.d, F.dd, 0.5) });
  }
  function softCrack(c, x, y, seed, len, F, segs = 5) {
    c.save(); c.globalAlpha *= 0.55; crack(c, x, y, seed, len, F, segs); c.restore();
  }
  function pebble(c, x, y, r, F, seed) {
    D.solid(c, (c) => D.radialBlob(c, x, y, r, r * 0.72, 6, (i) => 0.8 + 0.35 * A.hash(seed + i * 1.7)), { d: F.d, b: F.l, l: F.ll }, { k: 0.9, h: 0.5, lw: 1.1 });
  }
  function crack(c, x, y, seed, len, F, segs = 5) {
    const r = A.rng(Math.floor(seed * 9973) + 3);
    let a = r() * TAU, px = x, py = y;
    const pts = [[px, py]];
    for (let i = 0; i < segs; i++) { a += (r() - 0.5) * 1.4; px += Math.cos(a) * len / segs; py += Math.sin(a) * len / segs * 0.8; pts.push([px, py]); }
    const pathOf = (dx, dy) => { c.beginPath(); pts.forEach(([u, v], i) => (i ? c.lineTo(u + dx, v + dy) : c.moveTo(u + dx, v + dy))); };
    pathOf(0.8, 0.8); c.lineWidth = 1; c.strokeStyle = D.rgba(F.l, 0.55); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
    pathOf(0, 0); c.lineWidth = 1.5; c.strokeStyle = F.dd; c.stroke();
  }
  function vein(c, x0, y0, x1, y1, bend, col, lw) {
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2 - bend * 0.6, x1, y1);
    c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
  }

  /* Floors are calm backdrops: base material + soft seams, details are rare
     (~1 in 12) and stay within a few % of the base tone. Variant names are
     kept for the art bible; retired variants draw as plain tiles. */
  const FLOOR = {
    hangar: {
      names: ['plain', 'grate', 'scuffed', 'hazard', 'split', 'stain', 'arrow'],
      weights: [12, 0.7, 0.9, 0, 1.2, 0, 0],
      draw(c, v, t, seed) {
        const F = P.deck; plateBase(c, F, seed);
        if (v !== 4) [[6, 6], [58, 6], [6, 58], [58, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.3));
        switch (v) {
          case 1: softVent(c, 16, 20, 32, 24, F); break;
          case 2:
            c.strokeStyle = D.rgba(F.l, 0.22); c.lineWidth = 0.8; c.lineCap = 'round';
            for (let i = 0; i < 3; i++) { const x = 12 + A.hash(seed + i) * 34, y = 14 + A.hash(seed + i * 2.3) * 32; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + i * 2, y - 3 - i); c.stroke(); }
            break;
          case 4:
            c.fillStyle = D.rgba(F.d, 0.7); c.fillRect(2, 31.4, 60, 1.2);
            c.fillStyle = D.rgba(F.l, 0.22); c.fillRect(2, 32.6, 60, 0.9);
            [[6, 6], [58, 6], [6, 26], [58, 26], [6, 38], [58, 38], [6, 58], [58, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.2));
            break;
        }
      },
    },
    mines: {
      names: ['ground', 'cracked', 'slab', 'ore', 'puddle', 'gravel'],
      weights: [12, 1, 0.7, 0, 0, 0.8],
      draw(c, v, t, seed) {
        const F = P.rock;
        c.fillStyle = F.b; c.fillRect(0, 0, T, T);
        mottle(c, F, seed, 3, 0.14, 0.06);
        if (A.hash(seed * 3) < 0.35) softPebble(c, 9 + A.hash(seed * 1.9) * 46, 9 + A.hash(seed * 3.7) * 46, 2 + A.hash(seed * 2.2) * 1.4, F, seed);
        switch (v) {
          case 1: softCrack(c, 14 + A.hash(seed) * 10, 16, seed, 34, F, 5); break;
          case 2: {
            const slab = (c) => D.rpoly(c, [10, 12, 44, 9, 54, 30, 46, 53, 15, 51, 8, 33], [6, 7, 6, 7, 6, 6]);
            D.fill(c, slab, D.mix(F.b, F.l, 0.14));
            D.stroke(c, slab, D.rgba(F.d, 0.7), 1.1);
            break;
          }
          case 5: for (let i = 0; i < 5; i++) softPebble(c, 8 + A.hash(seed + i * 1.9) * 48, 8 + A.hash(seed + i * 3.7) * 48, 1.1 + A.hash(seed + i * 4.4) * 1.1, F, seed + i); break;
        }
      },
    },
    reactor: {
      names: ['plate', 'conduit', 'hexgrate', 'fan', 'inset', 'warning'],
      weights: [12, 0, 0.6, 0.35, 1.2, 0],
      draw(c, v, t, seed) {
        const F = P.themes.reactor.floor; plateBase(c, F, seed);
        [[6, 6], [58, 6], [6, 58], [58, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.2));
        switch (v) {
          case 2: {
            const hex = (c, r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; pts.push(32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.86); } D.poly(c, pts); };
            D.fill(c, (c) => hex(c, 20), D.mix(F.b, F.d, 0.6));
            c.save(); c.beginPath(); hex(c, 18); c.clip();
            c.strokeStyle = D.rgba(F.d, 0.8); c.lineWidth = 1.6;
            for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(32 + i * 6 - 20, 12); c.lineTo(32 + i * 6 + 20, 52); c.stroke(); }
            c.restore();
            D.stroke(c, (c) => hex(c, 20), D.rgba(F.l, 0.35), 0.9);
            break;
          }
          case 3: {
            D.fill(c, (c) => D.circ(c, 32, 32, 17), D.mix(F.b, F.d, 0.6));
            c.save(); c.translate(32, 32); c.rotate(seed * 3);
            for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(8, -8, 13, -3); c.lineTo(12, 2); c.quadraticCurveTo(6, -2, 0, 2); c.closePath(); c.fillStyle = D.mix(F.b, F.l, 0.3); c.fill(); }
            c.restore();
            D.stroke(c, (c) => D.circ(c, 32, 32, 17), D.rgba(F.l, 0.3), 0.9);
            break;
          }
          case 4:
            D.fill(c, (c) => D.rr(c, 12, 12, 40, 40, 4), D.mix(F.b, F.d, 0.25));
            c.fillStyle = D.rgba(F.l, 0.28); c.fillRect(13, 51, 38, 1); c.fillRect(51, 13, 1, 38);
            break;
        }
      },
    },
    hive: {
      names: ['flesh', 'bumps', 'pores', 'membrane', 'overgrown', 'remains'],
      weights: [12, 0.9, 0.45, 0.7, 0, 0],
      draw(c, v, t, seed) {
        const F = P.hive;
        c.fillStyle = F.b; c.fillRect(0, 0, T, T);
        mottle(c, F, seed, 3, 0.18, 0.06);
        if (A.hash(seed * 7) < 0.3) vein(c, 6 + A.hash(seed) * 10, 10 + A.hash(seed * 2) * 40, 54 - A.hash(seed * 3) * 10, 12 + A.hash(seed * 4) * 40, (A.hash(seed * 5) - 0.5) * 30, D.rgba(P.flesh.d, 0.3), 1.3);
        switch (v) {
          case 1:
            for (let i = 0; i < 3; i++) { const r = 2 + A.hash(seed + i * 2.1) * 1.8; D.solid(c, (c) => D.circ(c, 10 + A.hash(seed + i * 1.3) * 44, 10 + A.hash(seed + i * 3.3) * 44, r), { d: F.d, b: D.mix(F.b, F.l, 0.35), l: D.mix(F.b, F.l, 0.7) }, { k: 0.9, h: 0.5, lw: 0.9, ink: F.d }); }
            break;
          case 2: {
            const x = 18 + A.hash(seed * 4.1) * 28, y = 18 + A.hash(seed * 6.7) * 28, r = 3.2;
            D.glow(c, x, y, r * 3.2, FLESH, 0.18);
            D.solid(c, (c) => D.ell(c, x, y, r + 1.6, (r + 1.6) * 0.8), { d: F.d, b: D.mix(F.b, F.l, 0.45), l: F.l }, { k: 0.9, h: 0.5, lw: 0.9, ink: F.d });
            c.beginPath(); D.ell(c, x, y + 0.4, r * 0.6, r * 0.42); c.fillStyle = D.mix(P.flesh.d, F.b, 0.3); c.fill();
            break;
          }
          case 3:
            c.beginPath(); D.radialBlob(c, 32, 33, 18, 12, 9, (i) => 0.8 + 0.3 * A.hash(seed + i)); c.fillStyle = D.rgba(P.flesh.d, 0.22); c.fill();
            break;
          case 4: {
            const S = P.deck;
            c.save(); c.beginPath(); D.radialBlob(c, 18, 18, 22, 20, 9, (i) => 0.75 + 0.35 * A.hash(seed + i * 2)); c.clip();
            c.fillStyle = D.mix(S.b, F.b, 0.35); c.fillRect(0, 0, 40, 40);
            c.fillStyle = D.rgba(S.dd, 0.6); c.fillRect(-0.7, -0.7, 1.4, 40); c.fillRect(-0.7, -0.7, 40, 1.4);
            c.restore();
            c.beginPath(); D.radialBlob(c, 18, 18, 22, 20, 9, (i) => 0.75 + 0.35 * A.hash(seed + i * 2)); c.lineWidth = 1.4; c.strokeStyle = D.rgba(F.l, 0.6); c.stroke();
            break;
          }
        }
      },
    },
  };

  function drawFloorTile(c, theme, v, t, seed) { (FLOOR[theme] || FLOOR.hangar).draw(c, v, t, seed); }
  function pickVariant(theme, seed) {
    const w = FLOOR[theme].weights, sum = w.reduce((a, b) => a + b, 0);
    let r = A.hash(seed) * sum;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }

  /* ============================================================ DECALS (128x128) */
  const DECALS = {
    hangar: {
      markings(c, t) {
        c.save(); c.globalAlpha = 0.32;
        c.strokeStyle = P.hazard.b; c.lineWidth = 4;
        c.beginPath(); D.ell(c, 64, 64, 46, 46); c.stroke();
        c.fillStyle = P.cream.b;
        [[64, 22, 0], [106, 64, PI / 2], [64, 106, PI], [22, 64, -PI / 2]].forEach(([x, y, r]) => { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.moveTo(-8, 5); c.lineTo(0, -4); c.lineTo(8, 5); c.lineTo(4, 5); c.lineTo(0, 1); c.lineTo(-4, 5); c.closePath(); c.fill(); c.restore(); });
        c.restore();
      },
      cables(c, t) {
        const cable = (pts, col, lw) => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); c.lineCap = 'round'; c.lineWidth = lw + 2.6; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); c.lineWidth = lw * 0.3; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(); };
        D.shadow(c, 64, 70, 58, 16, 0.18);
        cable([4, 40, 50, 20, 70, 110, 124, 86], P.charcoal.b, 4.2);
        cable([6, 52, 44, 44, 86, 104, 122, 98], '#7a2a24', 3.2);
        cable([10, 30, 60, 6, 80, 80, 120, 70], P.charcoal.l, 3);
        [[38, 46], [96, 88]].forEach(([x, y]) => D.solid(c, (c) => D.rr(c, x - 5, y - 6, 10, 12, 2), P.charcoal, { k: 1, h: 0.5, lw: 1.6, decal: (c) => { c.fillStyle = P.hazard.b; c.fillRect(x - 5, y - 1, 10, 2); } }));
      },
    },
    mines: {
      rails(c, t) {
        for (let x = 6; x < 128; x += 16) D.solid(c, (c) => D.rr(c, x, 46, 9, 36, 2), R.wood, { k: 1.2, h: 0.6, lw: 1.3 });
        [54, 74].forEach((y) => { D.solid(c, (c) => D.rr(c, -2, y - 2.5, 132, 5, 1.5), R.plate, { k: 1, h: 0.8, lw: 1.4 }); });
        for (let x = 10; x < 128; x += 16) { bolt(c, x, 54, 1.1, R.plate.l); bolt(c, x, 74, 1.1, R.plate.l); }
      },
      cracks(c, t) {
        const F = P.rock;
        c.beginPath(); D.radialBlob(c, 64, 64, 22, 14, 9, (i) => 0.7 + 0.5 * A.hash(i * 3 + 1)); c.fillStyle = 'rgba(10,6,6,0.45)'; c.fill();
        for (let i = 0; i < 6; i++) crack(c, 64 + Math.cos(i) * 10, 64 + Math.sin(i) * 6, 7.3 + i, 40 + A.hash(i) * 16, F, 6);
      },
    },
    reactor: {
      conduit(c, t) {
        const pulse = (k) => 0.55 + 0.45 * Math.sin(t * 3 - k);
        [[0, 60, 128, 8], [60, 0, 8, 128]].forEach(([x, y, w, h], k) => {
          c.fillStyle = '#081013'; c.fillRect(x, y, w, h);
          c.fillStyle = `rgba(${TECH},${0.6 * pulse(k)})`; c.fillRect(x + (w > h ? 0 : 3), y + (w > h ? 3 : 0), w > h ? w : 2, w > h ? 2 : h);
        });
        D.glow(c, 64, 64, 50, TECH, 0.6 * pulse(0));
        D.solid(c, (c) => D.rr(c, 52, 52, 24, 24, 5), P.themes.reactor.wall, { k: 1.6, h: 0.8, lw: 1.8, decal: (c) => { c.fillStyle = `rgba(${TECH},${pulse(2)})`; c.beginPath(); D.circ(c, 64, 64, 4); c.fill(); } });
      },
      ring(c, t) {
        c.save(); c.globalAlpha = 0.45;
        c.beginPath(); D.ell(c, 64, 64, 50, 50); D.ell(c, 64, 64, 40, 40); c.save(); c.clip('evenodd');
        hazardFill(c, 0, 0, 128, 128, D.mix(P.hazard.b, '#202d31', 0.45), '#0f1719', 6); c.restore();
        c.restore();
      },
    },
    hive: {
      creep(c, t) {
        const F = P.hive;
        const shape = (c) => D.radialBlob(c, 64, 64, 58, 50, 14, (i) => 0.7 + 0.35 * A.hash(i * 2.7 + 4));
        D.solid(c, shape, { d: F.d, b: D.mix(F.b, F.l, 0.35), l: F.l }, { k: 3, h: 1.2, lw: 1.8 });
        for (let i = 0; i < 5; i++) vein(c, 64, 64, 64 + Math.cos(i * 1.3) * 46, 64 + Math.sin(i * 1.3) * 38, (A.hash(i) - 0.5) * 20, D.rgba(P.flesh.d, 0.7), 2);
        for (let i = 0; i < 4; i++) {
          const x = 64 + Math.cos(i * 1.9 + 0.5) * 26, y = 64 + Math.sin(i * 1.9 + 0.5) * 20;
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
          D.glow(c, x, y, 14, FLESH, 0.4 + 0.4 * pulse);
          D.solid(c, (c) => D.circ(c, x, y, 4.2), { d: F.dd, b: F.l, l: F.ll }, { k: 1, h: 0.5, lw: 1.1 });
          c.beginPath(); D.circ(c, x, y + 0.4, 2); c.fillStyle = D.mix(P.flesh.d, P.flesh.ll, pulse); c.fill();
        }
      },
      veins(c, t) {
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU + 0.4, L = 40 + A.hash(i * 3) * 20;
          vein(c, 64, 64, 64 + Math.cos(a) * L, 64 + Math.sin(a) * L * 0.8, (A.hash(i + 2) - 0.5) * 34, D.rgba(P.hive.dd, 0.8), 3.6);
          vein(c, 64, 64, 64 + Math.cos(a) * L, 64 + Math.sin(a) * L * 0.8, (A.hash(i + 2) - 0.5) * 34, D.rgba(P.flesh.d, 0.75), 1.8);
        }
        const pulse = 0.5 + 0.5 * Math.sin(t * 2);
        D.glow(c, 64, 64, 18, FLESH, 0.3 + 0.3 * pulse);
        D.solid(c, (c) => D.ell(c, 64, 64, 7, 5.5), P.flesh, { k: 1.4, h: 0.7, lw: 1.4, ink: P.hive.dd });
      },
    },
  };

  /* ============================================================ WALLS */
  const FACE = {
    top: (u, v) => [lerp(lerp(CAP.x0, CAP.x1, u), lerp(FL.x0, FL.x1, u), v), lerp(CAP.y0, FL.y0, v)],
    bottom: (u, v) => [lerp(lerp(CAP.x0, CAP.x1, u), lerp(FL.x0, FL.x1, u), v), lerp(CAP.y1, FL.y1, v)],
    left: (u, v) => [lerp(CAP.x0, FL.x0, v), lerp(lerp(CAP.y0, CAP.y1, u), lerp(FL.y0, FL.y1, u), v)],
    right: (u, v) => [lerp(CAP.x1, FL.x1, v), lerp(lerp(CAP.y0, CAP.y1, u), lerp(FL.y0, FL.y1, u), v)],
  };
  const FLEN = { top: 832, bottom: 832, left: 448, right: 448 };
  const lightsAt = (v, kind) => spots(NC, 2.5, 19, 4.5).map((u) => ['top', u / NC, v, kind].slice(0, kind ? 4 : 3));
  const quadPts = (f, u0, u1, v0, v1) => { const a = FACE[f](u0, v0), b = FACE[f](u1, v0), d = FACE[f](u1, v1), e = FACE[f](u0, v1); return [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]; };
  const fq = (f, u0, u1, v0, v1, r = 0) => (c) => (r ? D.rpoly(c, quadPts(f, u0, u1, v0, v1), r) : D.poly(c, quadPts(f, u0, u1, v0, v1)));
  const faceAll = (f) => fq(f, 0, 1, 0, 1);
  // slit along the face's u direction centered at (u,v)
  function faceSlits(c, f, u, v, n, len, gap, col = P.ink, lw = 1.6) {
    const du = len / FLEN[f] / 2;
    for (let i = 0; i < n; i++) { const vv = v + (i - (n - 1) / 2) * gap; const a = FACE[f](u - du, vv), b = FACE[f](u + du, vv); D.line(c, a[0], a[1], b[0], b[1], col, lw); }
  }
  function hazardStrip(c, f, v0, v1, Wr, alpha = 0.85) {
    c.save(); c.beginPath(); fq(f, 0, 1, v0, v1)(c); c.clip();
    hazardFill(c, 0, 0, RW, RH, D.mix(P.hazard.b, Wr.b, 0.3), D.mix(P.ink, Wr.dd, 0.3), 7, alpha);
    c.restore();
    D.stroke(c, fq(f, 0, 1, v0, v1), D.rgba(P.ink, 0.5 + alpha * 0.5), 1.2);
  }

  const WALL = {
    hangar: {
      face(c, f, t, o) {
        const Wr = TH('hangar').wall, pan = LOOK.hangar.wallPanel;
        if (f === 'bottom') {
          for (let i = 1; i < NC; i++) { const a = FACE.bottom(i / NC, 0), b = FACE.bottom(i / NC, 1); D.line(c, a[0], a[1], b[0], b[1], D.rgba(P.ink, 0.6), 1.2); }
          return;
        }
        D.fill(c, fq(f, 0, 1, 0, 0.1), 'rgba(0,0,0,0.35)');
        const n = f === 'top' ? NC : NR;
        for (let i = 0; i < n; i++) {
          const u0 = i / n + 0.012 * (13 / FLEN[f] * 64), u1 = (i + 1) / n - 0.012 * (13 / FLEN[f] * 64);
          D.solid(c, fq(f, u0, u1, 0.16, 0.72, 3), pan, { k: 1.8, h: 0.9, lw: 1.5 });
          const hh = A.hash(i * 7.3 + (f === 'top' ? 1 : f === 'left' ? 2 : 3));
          const um = (u0 + u1) / 2;
          if (i % 3 === 1) faceSlits(c, f, um, 0.44, 2, 16, 0.12, D.rgba(P.ink, 0.6), 1.4);
        }
        hazardStrip(c, f, 0.82, 0.95, Wr, 0.5);
      },
      cap(c, t) {
        const Wr = TH('hangar').wall;
        for (let x = 40; x < RW; x += 64) { bolt(c, x, 5, 1.4, Wr.l); bolt(c, x, RH - 20, 1.4, Wr.l); }
        for (let y = 40; y < RH; y += 64) { bolt(c, 7, y, 1.4, Wr.l); bolt(c, RW - 7, y, 1.4, Wr.l); }
      },
      get lights() { return lightsAt(0.42); },
    },
    mines: {
      face(c, f, t, o) {
        const Wr = TH('mines').wall, rk = { d: Wr.d, b: Wr.l, l: Wr.ll };
        c.save(); c.beginPath(); faceAll(f)(c); c.clip();
        const rows = f === 'bottom' ? [[0.5, 0.7]] : [[0.3, 0.75], [0.72, 1]];
        rows.forEach(([v, sz], ri) => {
          const N = Math.round(FLEN[f] / (f === 'bottom' ? 30 : 44));
          for (let k = 0; k < N; k++) {
            const sd = k * 3.7 + ri * 11 + (f.length * 5);
            const u = (k + 0.5 + (A.hash(sd) - 0.5) * 0.5) / N;
            const vv = v + (A.hash(sd + 1) - 0.5) * 0.18;
            const p = FACE[f](u, vv);
            const r = (9 + A.hash(sd + 2) * 9) * sz * (f === 'top' ? 1 : 0.9);
            D.solid(c, (c) => D.radialBlob(c, p[0], p[1], r * 1.15, r, 7, (i) => 0.8 + 0.32 * A.hash(sd + i * 1.3)), rk, { k: 2, h: 0.8, lw: 1.3, ink: D.mix(P.ink, Wr.dd, 0.4) });
          }
        });
        c.restore();
        if (f === 'bottom') return;
        // timber supports + header
        const beams = f === 'top' ? spots(NC, 2.5, 19, 4.5).map((u) => u / NC) : spots(NR, 1.5, 11, 3).map((u) => u / NR);
        D.solid(c, fq(f, 0, 1, 0.0, 0.13), R.wood, { k: 1.6, h: 0.8, lw: 1.8 });
        beams.forEach((u) => {
          const du = 6 / FLEN[f];
          D.solid(c, fq(f, u - du, u + du, 0.08, 1, 1.5), R.wood, { k: 1.6, h: 0.8, lw: 1.8 });
          const a = FACE[f](u, 0.07); bolt(c, a[0], a[1], 1.6, R.plate.l);
          const b = FACE[f](u, 0.6); bolt(c, b[0], b[1], 1.4, R.plate.l);
        });
      },
      cap(c, t) {
        const Wr = TH('mines').wall;
        const NP = Math.max(15, Math.round(W)); // pebbles per side
        for (let i = 0; i < NP * 4; i++) {
          const side = i % 4, k = Math.floor(i / 4) / NP + A.hash(i) * 0.05;
          const x = side < 2 ? k * RW : side === 2 ? 5 : RW - 5, y = side === 0 ? 4 : side === 1 ? RH - 20 : k * RH;
          c.beginPath(); D.ell(c, x, y, 5 + A.hash(i * 2) * 4, 3 + A.hash(i * 3) * 2); c.fillStyle = Wr.d; c.fill();
        }
      },
      get lights() { return lightsAt(0.32, 'lantern'); },
    },
    reactor: {
      face(c, f, t, o) {
        const Wr = TH('reactor').wall, pan = LOOK.reactor.wallPanel;
        if (f === 'bottom') {
          for (let i = 1; i < NC; i++) { const a = FACE.bottom(i / NC, 0), b = FACE.bottom(i / NC, 1); D.line(c, a[0], a[1], b[0], b[1], D.rgba(P.ink, 0.6), 1.2); }
          return;
        }
        D.fill(c, fq(f, 0, 1, 0, 0.1), 'rgba(0,0,0,0.4)');
        const n = f === 'top' ? NC : NR;
        for (let i = 0; i < n; i++) {
          const u0 = i / n + 0.012 * (13 / FLEN[f] * 64), u1 = (i + 1) / n - 0.012 * (13 / FLEN[f] * 64), um = (u0 + u1) / 2;
          D.solid(c, fq(f, u0, u1, 0.14, 0.4, 2.5), pan, { k: 1.4, h: 0.8, lw: 1.3 });
          D.solid(c, fq(f, u0, u1, 0.56, 0.86, 2.5), pan, { k: 1.4, h: 0.8, lw: 1.3 });
        }
        // glowing conduit band
        D.fill(c, fq(f, 0, 1, 0.43, 0.53), '#061012');
        D.stroke(c, fq(f, 0, 1, 0.43, 0.53), P.ink, 1.3);
        for (let k = 0; k < 2; k++) {
          const u = ((t * 0.08 + k / 2 + (f === 'left' ? 0.3 : 0)) % 1);
          const p = FACE[f](u, 0.48); D.glow(c, p[0], p[1], 20, TECH, 0.45);
        }
        c.save(); c.globalCompositeOperation = 'lighter';
        const a = FACE[f](0, 0.48), b = FACE[f](1, 0.48);
        D.line(c, a[0], a[1], b[0], b[1], `rgba(${TECH},${0.38 + 0.1 * Math.sin(t * 2)})`, 1.6);
        c.restore();
      },
      cap(c, t) {
        const Wr = TH('reactor').wall;
        for (let x = 40; x < RW; x += 64) { bolt(c, x, 5, 1.3, Wr.ll); bolt(c, x, RH - 20, 1.3, Wr.ll); }
        for (let y = 40; y < RH; y += 64) { bolt(c, 7, y, 1.3, Wr.ll); bolt(c, RW - 7, y, 1.3, Wr.ll); }
      },
      get lights() { return lightsAt(0.25, 'tech'); },
    },
    hive: {
      face(c, f, t, o) {
        const Wr = TH('hive').wall;
        c.save(); c.beginPath(); faceAll(f)(c); c.clip();
        // membrane veins
        const tb = f === 'top' || f === 'bottom', nV = tb ? Math.round(14 * NC / 13) : Math.round(8 * NR / 7), vs = tb ? 1 / (nV / 14) : 1.75 / (nV / 8);
        for (let i = 0; i < nV; i++) {
          const a = FACE[f]((i + 0.2) / 14 * vs, 0.1), b = FACE[f]((i + 0.9) / 14 * vs, 0.95);
          vein(c, a[0], a[1], b[0], b[1], (A.hash(i + f.length) - 0.5) * 18, D.rgba(P.flesh.d, 0.32), 1.5);
        }
        if (f !== 'bottom') {
          const n = f === 'top' ? Math.round(9 * NC / 13) : Math.round(5 * NR / 7);
          const rib = { d: P.chitin.d, b: P.chitin.l, l: P.chitin.ll };
          for (let k = 0; k <= n; k++) {
            const u = k / n;
            const w0 = 9 / FLEN[f], w1 = 13 / FLEN[f];
            const pts = [];
            const A0 = FACE[f](u - w0, -0.05), A1 = FACE[f](u + w0, -0.05), B1 = FACE[f](u + w1 * 0.6, 0.55), C1 = FACE[f](u + w1, 1.05), C0 = FACE[f](u - w1, 1.05), B0 = FACE[f](u - w1 * 0.6, 0.55);
            pts.push(A0[0], A0[1], A1[0], A1[1], B1[0], B1[1], C1[0], C1[1], C0[0], C0[1], B0[0], B0[1]);
            D.solid(c, (c) => D.rpoly(c, pts, 5), rib, { k: 2.2, h: 1, lw: 1.8 });
          }
          for (let k = 0; k < n; k++) {
            if (k % 2) continue;
            const u = (k + 0.5) / n, p = FACE[f](u, 0.38 + A.hash(k + f.length) * 0.3);
            const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + k * 1.9);
            const r = 4.5 + A.hash(k * 3 + f.length) * 2.5;
            D.glow(c, p[0], p[1], r * 3, FLESH, 0.2 + 0.2 * pulse);
            D.solid(c, (c) => D.ell(c, p[0], p[1], r, r * 0.85), P.flesh, { k: 1.6, h: 0.8, lw: 1.5 });
            c.beginPath(); D.ell(c, p[0], p[1] + 0.5, r * 0.45, r * 0.35); c.fillStyle = D.mix(P.flesh.l, '#ffe6f2', pulse); c.fill();
          }
        }
        c.restore();
      },
      cap(c, t) {
        const ch = P.chitin;
        const bump = (x, y, r) => D.solid(c, (c) => D.ell(c, x, y, r, r * 0.8), { d: ch.d, b: ch.b, l: ch.l }, { k: 1.4, h: 0.6, lw: 1.3 });
        for (let x = 24; x < RW; x += 48) { bump(x + A.hash(x) * 10, 4, 4 + A.hash(x * 2) * 2); bump(x + A.hash(x * 3) * 10, RH - 18, 5 + A.hash(x * 4) * 3); }
        for (let y = 30; y < RH - 40; y += 48) { bump(6, y + A.hash(y) * 10, 4 + A.hash(y * 2) * 2); bump(RW - 6, y + A.hash(y * 3) * 10, 4 + A.hash(y * 5) * 2); }
      },
      lights: [],
    },
  };

  function faceTone(theme, f) {
    const Wr = TH(theme).wall;
    if (f === 'top') return Wr.b;
    if (f === 'left') return D.mix(Wr.b, Wr.d, 0.6);
    if (f === 'right') return D.mix(Wr.b, Wr.l, 0.4);
    return Wr.d;
  }
  function capRing(c, theme, part) {
    const Wr = TH(theme).wall;
    c.save(); c.beginPath();
    if (part === 'back') { c.rect(0, 0, RW, CAP.y1); c.rect(CAP.x0, CAP.y0, CAP.x1 - CAP.x0, CAP.y1 - CAP.y0); }
    else { c.rect(0, CAP.y1, RW, RH - CAP.y1); }
    c.fillStyle = Wr.dd; c.fill('evenodd');
    c.restore();
  }

  /* ============================================================ DOORS */
  const DOOR_SIDES = {
    top: { x: 480, y: 64, rot: 0, dep: 54 },
    bottom: { x: 480, y: 512, rot: PI, dep: 22 },
    left: { x: 64, y: 288, rot: -PI / 2, dep: 50 },
    right: { x: 896, y: 288, rot: PI / 2, dep: 50 },
  };
  const DIR2SIDE = { up: 'top', down: 'bottom', left: 'left', right: 'right' };

  function emblem(c, type, x, y, sc, t, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sc, sc);
    if (type === 'treasure') {
      D.glow(c, 0, 0, 22, GOLD, 0.5 + 0.3 * Math.sin(t * 2.5)); D.star(c, 0, 0, 12.5, P.ink, 4, 0.46); D.star(c, 0, 0, 10, P.credit.l, 4, 0.42); D.star(c, -0.8, -1, 4.6, P.credit.ll, 4, 0.4);
    } else if (type === 'boss') {
      const eye = (c) => { c.moveTo(-11, 0); c.quadraticCurveTo(0, -11, 11, 0); c.quadraticCurveTo(0, 11, -11, 0); c.closePath(); };
      D.flat(c, eye, P.flesh.b, { lw: 1.8 });
      const look = Math.sin(t * 1.3) * 2.2;
      c.save(); c.beginPath(); eye(c); c.clip();
      D.glow(c, look, 0, 10, ACID, 0.8);
      c.beginPath(); D.circ(c, look, 0, 5); c.fillStyle = P.acid.b; c.fill();
      c.beginPath(); D.ell(c, look, 0, 1.3, 4.4); c.fillStyle = P.ink; c.fill();
      c.restore();
    } else if (type === 'shop') {
      const hex = (c, r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; pts.push(Math.cos(a) * r, Math.sin(a) * r); } D.poly(c, pts); };
      D.solid(c, (c) => hex(c, 10), P.credit, { k: 1.6, h: 0.8, lw: 1.8 });
      c.beginPath(); c.arc(0, 0, 5, 0.75, TAU - 0.75); c.lineWidth = 2.2; c.strokeStyle = P.credit.dd; c.lineCap = 'round'; c.stroke();
      D.line(c, 0.5, -7, 0.5, 7, P.credit.dd, 1.6);
    } else if (type === 'challenge') {
      D.flat(c, (c) => D.rpoly(c, [0, -11, 11, 8, -11, 8], 2.5), P.hazard.b, { lw: 1.8 });
      c.fillStyle = P.ink; c.beginPath(); D.rr(c, -1.5, -5, 3, 8, 1.2); c.fill(); c.beginPath(); D.circ(c, 0, 5.4, 1.6); c.fill();
    }
    c.restore();
  }

  // draws one door in local space. o: {theme, dep, open(0..1), t, state, p, context}
  function doorLocal(c, type, o) {
    const dep = o.dep, th = o.theme || 'hangar', L = LOOK[th] || LOOK.hangar, t = o.t || 0;
    const Fl = TH(th).floor, Wr = TH(th).wall;
    if (o.context) {
      D.fill(c, (c) => c.rect(-76, 0, 152, 26), Fl.b);
      c.fillStyle = Fl.dd; c.fillRect(-76, 0, 152, 1.3); for (let x = -64; x < 76; x += 64) c.fillRect(x, 0, 1.3, 26);
      D.fill(c, (c) => c.rect(-76, -dep, 152, dep), faceTone(th, 'top'));
      D.fill(c, (c) => c.rect(-76, -dep - 12, 152, 12), Wr.dd);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-76, 0, 152, 6);
      D.line(c, -76, 0, 76, 0, P.ink, 2.2);
      D.line(c, -76, -dep, 76, -dep, P.ink, 1.6);
    }
    if (type === 'secret_crack') return secretLocal(c, o);
    let frame = L.frame, panel = L.panel, hw = 46;
    if (type === 'treasure') { frame = P.credit; panel = { dd: '#3e2a08', d: '#6a4810', b: '#946a1a', l: '#b8882a', ll: '#d8a840' }; }
    if (type === 'boss') { frame = P.alarm; panel = P.chitin; hw = 50; }
    if (type === 'shop') { frame = P.tech; panel = LOOK.hangar.panel; }
    if (type === 'challenge') { frame = R.hazard; }
    // any door can be keycard-locked (o.locked): it keeps its own look (gold item room,
    // teal shop) and gets a hazard bar with a keycard plate across it
    const lockedBar = type === 'locked_keycard' || !!o.locked;
    let openRaw = o.open, bar = 0, open = openRaw;
    if (lockedBar) { bar = A.smooth(A.seg(openRaw, 0, 0.4)); open = A.easeInOut(A.seg(openRaw, 0.4, 1)); }
    const ih = hw - 15, top = -dep - 4, oy = top + 10;
    const framePath = (c) => D.rpoly(c, [-hw, 3, -hw, top + Math.max(10, dep * 0.32), -hw + 9, top, hw - 9, top, hw, top + Math.max(10, dep * 0.32), hw, 3], [2, 4, 4, 4, 4, 2]);
    const openPath = (c) => D.rpoly(c, [-ih, 3, -ih, oy + 7, -ih + 6, oy, ih - 6, oy, ih, oy + 7, ih, 3], [1, 3, 3, 3, 3, 1]);
    // sill on the floor
    D.solid(c, (c) => D.rr(c, -ih - 5, -2, (ih + 5) * 2, 10, 2.5), dn1(frame), { k: 1.3, h: 0.7, lw: 1.8 });
    // frame
    D.solid(c, framePath, frame, {
      k: 2.4, h: 1.2,
      decal: (c) => {
        if (type === 'boss') {
          c.save(); c.beginPath(); c.rect(-hw, top, 11, dep + 8); c.rect(hw - 11, top, 11, dep + 8); c.clip();
          hazardFill(c, -hw, top - 4, hw * 2, dep + 12, P.hazard.b, P.ink, 4.5); c.restore();
        }
        if (type === 'challenge') { c.save(); c.globalAlpha = 0.9; c.beginPath(); c.rect(-hw, top, hw * 2, dep + 8); c.clip(); hazardFill(c, -hw, top - 4, hw * 2, dep + 12, P.hazard.b, P.ink, 5); c.restore(); }
        if (type === 'treasure') { c.fillStyle = P.credit.ll; c.fillRect(-hw + 9, top + 2.5, hw * 2 - 18, 1.6); }
      },
    });
    [[-hw + 5, top + 6], [hw - 5, top + 6], [-hw + 5, -2], [hw - 5, -2]].forEach(([x, y]) => bolt(c, x, y, 1.6, frame.l));
    // corridor
    c.save(); c.beginPath(); openPath(c); c.clip();
    c.fillStyle = R.voidc; c.fillRect(-ih - 2, oy - 2, ih * 2 + 4, -oy + 6);
    const g = c.createLinearGradient(0, 3, 0, oy);
    g.addColorStop(0, Fl.d); g.addColorStop(1, '#050408');
    c.fillStyle = g; c.beginPath(); c.moveTo(-ih, 4); c.lineTo(ih, 4); c.lineTo(ih * 0.5, oy + 3); c.lineTo(-ih * 0.5, oy + 3); c.closePath(); c.fill();
    D.glow(c, 0, oy + 4, ih * 1.2, TH(th).light, 0.35);
    // panels
    const sl = open * (ih + 3);
    if (open < 1) {
      for (const sd of [-1, 1]) {
        c.save(); c.translate(sd * sl, 0);
        const px = sd < 0 ? -ih - 3 : 0;
        const pp = (c) => D.rr(c, px, oy - 2, ih + 3, -oy + 6, 0);
        D.solid(c, pp, panel, {
          k: 1.8, h: 0.8, lw: 1.6,
          decal: (c) => {
            if (type === 'normal' || type === 'locked_keycard') {
              if (th === 'hive') { vein(c, sd * 3, oy + 2, sd * (ih - 4), -2, sd * 6, D.rgba(P.flesh.l, 0.5), 1.4); vein(c, sd * 2, oy * 0.4, sd * (ih - 2), oy * 0.7, -sd * 4, D.rgba(P.flesh.l, 0.4), 1.2); }
              else { c.save(); c.beginPath(); c.rect(sd < 0 ? -9 : 0, oy, 9, -oy + 4); c.clip(); hazardFill(c, -9, oy - 2, 18, -oy + 8, D.mix(P.hazard.b, panel.b, 0.15), P.ink, 3.5); c.restore(); }
            }
            if (type === 'treasure' || type === 'boss' || type === 'shop' || type === 'challenge') emblem(c, type, 0, (oy + 3) / 2, Math.min(1, dep / 46), t, -(o.rot || 0));
            if (type === 'treasure') { c.fillStyle = P.credit.b; c.fillRect(sd < 0 ? -2.5 : 0, oy, 2.5, -oy + 4); }
          },
        });
        c.restore();
      }
      D.line(c, sl * -1, oy, sl * -1, 3, P.ink, 1.3); D.line(c, sl, oy, sl, 3, P.ink, 1.3);
    }
    if (lockedBar && bar < 1) {
      const by = lerp((oy + 3) / 2, oy - dep * 0.5, bar);
      c.save(); c.beginPath(); c.rect(-ih - 6, by - 4.5, ih * 2 + 12, 9); c.clip();
      D.solid(c, (c) => D.rr(c, -ih - 6, by - 4.5, ih * 2 + 12, 9, 2), R.hazard, { k: 1.2, h: 0.6, lw: 1.8, decal: (c) => hazardFill(c, -ih - 6, by - 4.5, ih * 2 + 12, 9, P.hazard.b, P.ink, 4) });
      c.restore();
      D.stroke(c, (c) => D.rr(c, -ih - 6, by - 4.5, ih * 2 + 12, 9, 2), P.ink, 1.8);
      // keycard plate riveted to the middle of the bar: this door takes a KEYCARD
      if (bar < 0.4) {
        c.save(); c.globalAlpha *= 1 - bar / 0.4; c.translate(0, by);
        D.solid(c, (c) => D.rr(c, -13, -11, 26, 22, 4), P.charcoal, { k: 1.4, h: 0.7, lw: 2 });
        if (ART.HUD && ART.HUD.icon) ART.HUD.icon(c, 0, 0.5, 'keycard', 0.82);
        c.restore();
      }
    }
    c.restore();
    D.stroke(c, openPath, P.ink, 2);
    if (type === 'boss') {
      for (let i = 0; i < 5; i++) {
        const x = -ih + 6 + i * ((ih * 2 - 12) / 4), hh = (i % 2 ? 6 : 8) * Math.min(1, dep / 46);
        D.solid(c, (c) => D.poly(c, [x - 3.4, oy - 1, x + 3.4, oy - 1, x, oy - 1 + hh]), { d: P.tooth.d, b: P.tooth.b, l: P.tooth.l }, { k: 1, h: 0.5, lw: 1.4 });
      }
    }
    if (lockedBar) {
      const kx = hw - 5, ky = top + dep * 0.5 + 4;
      D.solid(c, (c) => D.rr(c, kx - 6, ky - 9, 12, 18, 2.5), P.charcoal, { k: 1.2, h: 0.6, lw: 1.8, decal: (c) => { c.fillStyle = P.ink; c.fillRect(kx - 3.5, ky - 1, 7, 1.6); } });
      lampGlow(c, kx, ky - 5, openRaw > 0.05 ? ACID : ALARM, 1, 1.8);
    }
    // lintel lamps
    const lampRgb = type === 'boss' ? ALARM : type === 'treasure' ? GOLD : type === 'challenge' && openRaw < 0.5 ? '255,150,40' : openRaw > 0.5 ? ACID : ALARM;
    const blink = type === 'boss' ? 0.65 + 0.35 * Math.sin(t * 5) : type === 'challenge' && openRaw < 0.5 ? (Math.floor(t * 4) % 2 ? 1 : 0.25) : 1;
    lampGlow(c, -hw + 14, top + 4.5, lampRgb, blink, 2.2);
    lampGlow(c, hw - 14, top + 4.5, lampRgb, blink, 2.2);
    // opening dust
    if (o.state === 'opening' && o.p > 0.05 && o.p < 0.8) for (let i = 0; i < 3; i++) { const q = A.seg(o.p, 0.05 + i * 0.08, 0.6 + i * 0.08); dust(c, (i - 1) * 18 + (i - 1) * q * 14, 2 - q * 5, 3 + q * 5, 0.55 * A.bump(q)); }
  }

  function secretLocal(c, o) {
    const dep = o.dep, th = o.theme || 'hangar', Wr = TH(th).wall, Fl = TH(th).floor, t = o.t || 0;
    const cy = -dep * 0.48;
    const holePts = [];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const r = 0.75 + 0.3 * A.hash(i * 2.3 + 1); holePts.push(Math.cos(a) * 30 * r, cy + Math.sin(a) * dep * 0.46 * r + (Math.sin(a) > 0 ? 6 : 0)); }
    const hole = (k) => (c) => { const pts = holePts.map((v, i) => (i % 2 ? cy + (v - cy) * k : v * k)); D.blobPath(c, pts, 0.6); };
    const open = o.open;
    if (open < 0.02) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + 0.3;
        const ex = Math.cos(a) * 26, ey = cy + Math.sin(a) * dep * 0.42;
        const r = A.rng(i * 77 + 5); let px = (r() - 0.5) * 4, py = cy + (r() - 0.5) * 4;
        c.beginPath(); c.moveTo(px, py);
        for (let k = 1; k <= 4; k++) { px = lerp(0, ex, k / 4) + (r() - 0.5) * 6; py = lerp(cy, ey, k / 4) + (r() - 0.5) * 4; c.lineTo(px, py); }
        c.lineWidth = 2.2 - i * 0.15; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
        c.save(); c.translate(0.9, 0.9); c.lineWidth = 0.8; c.strokeStyle = D.rgba(Wr.ll, 0.7); c.stroke(); c.restore();
      }
      c.beginPath(); D.circ(c, 0, cy, 3); c.fillStyle = P.ink; c.fill();
      return;
    }
    const k = A.easeOut(A.seg(open, 0, 0.6));
    D.solid(c, hole(k * 1.08 + 0.001), { d: Wr.d, b: Wr.l, l: Wr.ll }, { k: 2, h: 1, lw: 2.2 });
    c.save(); c.beginPath(); hole(k + 0.001)(c); c.clip();
    c.fillStyle = R.voidc; c.fillRect(-40, -dep - 10, 80, dep + 20);
    D.glow(c, 0, cy + 6, 30, TH(th).light, 0.3 * k);
    c.restore();
    D.stroke(c, hole(k + 0.001), P.ink, 2);
    // rubble on the sill
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 11 + (A.hash(i) - 0.5) * 5, r = 3 + A.hash(i * 2) * 3; D.solid(c, (c) => D.radialBlob(c, x, 1 - r * 0.4, r * 1.2, r, 6, (j) => 0.8 + 0.3 * A.hash(i * 9 + j)), { d: Wr.d, b: Wr.l, l: Wr.ll }, { k: 1.2, h: 0.6, lw: 1.5 }); }
    if (o.state === 'opening') {
      debris(c, o.p, 21, 8, (c, x, y, rot, i) => { c.save(); c.translate(x, y + cy * 0.4); c.rotate(rot); D.solid(c, (c) => D.rpoly(c, [-4, -3, 4, -4, 5, 3, -3, 4], 1.5), { d: Wr.d, b: Wr.l, l: Wr.ll }, { k: 1, h: 0.5, lw: 1.4 }); c.restore(); }, { y0: cy * 0.4, lift: 0.6 });
      for (let i = 0; i < 4; i++) { const q = A.seg(o.p, i * 0.06, 0.7 + i * 0.05); dust(c, (i - 1.5) * 14 * (1 + q), cy * (1 - q) + 4, 5 + q * 8, 0.7 * A.bump(q)); }
    }
  }

  function drawDoorAt(c, side, type, o) {
    const S = DOOR_SIDES[side];
    c.save(); c.translate(S.x, S.y); c.rotate(S.rot);
    withLight(S.rot, () => doorLocal(c, type, Object.assign({ dep: S.dep, rot: S.rot }, o)));
    c.restore();
  }
  function openAmount(state, p) { return state === 'open' ? 1 : state === 'opening' ? A.easeInOut(p) : state === 'closing' ? 1 - A.easeInOut(p) : 0; }

  /* ============================================================ OBSTACLES */
  function box3(c, w, ht, hf, top, front, o = {}) {
    D.solid(c, (c) => D.rr(c, -w / 2, -hf - ht, w, ht + 4, o.r ?? 4), top, { k: 1.4, h: 1, decal: o.topDecal });
    D.solid(c, (c) => D.rr(c, -w / 2, -hf, w, hf, o.r ?? 4), front, { decal: o.frontDecal });
    if (o.after) o.after(c);
  }

  function crateBody(c, v, theme) {
    if (theme === 'hive') return podCrateBody(c, v);
    if (theme === 'mines') return oreCrateBody(c, v);
    const Cr = R.cargo, w = 54, hf = 35, ht = 15;
    box3(c, w, ht, hf, up1(Cr), Cr, {
      topDecal: (c) => {
        c.fillStyle = Cr.b; c.fillRect(-9.5, -hf - ht, 1.3, ht + 4); c.fillRect(8.2, -hf - ht, 1.3, ht + 4);
        c.fillStyle = P.charcoal.b; c.fillRect(-w / 2, -hf - ht, 7, ht + 4); c.fillRect(w / 2 - 7, -hf - ht, 7, ht + 4);
      },
      frontDecal: (c) => {
        c.fillStyle = Cr.d; c.fillRect(-w / 2, -hf + 11.5, w, 1.3); c.fillRect(-w / 2, -hf + 23, w, 1.3);
        c.fillStyle = P.charcoal.b; c.fillRect(-w / 2, -hf, 7, hf); c.fillRect(w / 2 - 7, -hf, 7, hf);
        c.fillStyle = P.charcoal.l; c.fillRect(-w / 2 + 1.4, -hf + 1.5, 1.1, hf - 3); c.fillRect(w / 2 - 5.6, -hf + 1.5, 1.1, hf - 3);
        c.fillStyle = D.rgba(P.cream.b, 0.55);
        if (v % 3 === 0) { c.beginPath(); c.moveTo(-7, -11); c.lineTo(0, -25); c.lineTo(7, -11); c.lineTo(3, -11); c.lineTo(3, -6); c.lineTo(-3, -6); c.lineTo(-3, -11); c.closePath(); c.fill(); }
        else if (v % 3 === 1) { c.beginPath(); D.rpoly(c, [0, -27, 9, -17, 0, -7, -9, -17], 1.5); c.fill(); c.fillStyle = Cr.b; c.beginPath(); D.rr(c, -1.3, -22, 2.6, 6, 1); D.circ(c, 0, -12.5, 1.5); c.fill(); }
        else { for (let i = 0; i < 3; i++) { c.beginPath(); D.rr(c, -13 + i * 7, -20, 4.5, 8, 1); c.fill(); } c.beginPath(); D.rr(c, -13, -9, 25, 2.2, 1); c.fill(); }
      },
      after: (c) => { [[-w / 2 + 3.5, -hf + 4], [w / 2 - 3.5, -hf + 4], [-w / 2 + 3.5, -4], [w / 2 - 3.5, -4]].forEach(([x, y]) => bolt(c, x, y, 1.2, P.cream.dd)); D.line(c, -w / 2 + 7, -hf + 1, -w / 2 + 7, -1, P.ink, 1.1); D.line(c, w / 2 - 7, -hf + 1, w / 2 - 7, -1, P.ink, 1.1); },
    });
  }
  // hive: chitin-shelled supply crate sealed with amber resin (same footprint as the crate)
  function podCrateBody(c, v) {
    const Ch = P.chitin, Rs = { dd: '#3f2a14', d: '#6b4a22', b: '#94703a', l: '#b8925a', ll: '#d8b680' }, w = 54, hf = 35, ht = 15;
    box3(c, w, ht, hf, up1(Ch), Ch, {
      r: 7,
      topDecal: (c) => {
        c.fillStyle = D.rgba(Rs.b, 0.75); c.fillRect(-4, -hf - ht, 8, ht + 4);
        c.fillStyle = D.rgba(Ch.ll, 0.35); c.fillRect(-w / 2 + 6, -hf - ht + 4, w - 12, 1.2);
      },
      frontDecal: (c) => {
        // segmented chitin plates
        c.fillStyle = D.rgba(Ch.dd, 0.7); c.fillRect(-w / 2, -hf + 12, w, 1.4); c.fillRect(-w / 2, -hf + 24, w, 1.4);
        // resin seal band down the middle
        D.fill(c, (c) => D.rr(c, -5, -hf, 10, hf, 2), Rs.b);
        c.fillStyle = D.rgba(Rs.ll, 0.55); c.fillRect(-3.5, -hf + 2, 1.6, hf - 5);
        c.fillStyle = D.rgba(Rs.d, 0.8); c.fillRect(-5, -6, 10, 6);
        // faint acid glint in the resin
        D.glow(c, 0, -hf * 0.55 + (v % 3) * 4, 8, ACID, 0.25);
      },
      after: (c) => { D.stroke(c, (c) => D.rr(c, -5, -hf, 10, hf, 2), P.ink, 1.1); },
    });
  }
  // mines: steel-banded ore crate with a few ore chunks on top (same footprint as the crate)
  function oreCrateBody(c, v) {
    const Pl = { dd: '#22242a', d: '#33363e', b: '#4a4d56', l: '#62666f', ll: '#80848d' }, Rt = { dd: '#2e1c14', d: '#4a2c1c', b: '#6a432a', l: '#86593a', ll: '#a2744e' }, w = 54, hf = 35, ht = 15;
    box3(c, w, ht, hf, up1(Rt), Rt, {
      topDecal: (c) => {
        c.fillStyle = D.mix(Rt.d, '#1a1512', 0.3); c.fillRect(-w / 2 + 6, -hf - ht + 2, w - 12, ht - 1);
        [[-12, -hf - ht + 8, 5, 0.2], [-3, -hf - ht + 6, 6, -0.3], [8, -hf - ht + 8, 4.5, 0.5], [15, -hf - ht + 6, 4, -0.1]].forEach(([x, y, r, a], i) => {
          c.save(); c.translate(x, y); c.rotate(a);
          D.solid(c, (c) => D.poly(c, [-r, r * 0.45, -r * 0.6, -r * 0.6, r * 0.4, -r * 0.75, r, r * 0.3]), (i + v) % 3 === 0 ? { d: '#1f5560', b: '#3d8794', l: '#7cc0c8' } : { d: '#2e2a2c', b: '#4a4446', l: '#6a6264' }, { k: 0.9, h: 0.5, lw: 1.2 });
          c.restore();
        });
      },
      frontDecal: (c) => {
        c.fillStyle = Rt.d; c.fillRect(-w / 2, -hf + 11.5, w, 1.2); c.fillRect(-w / 2, -hf + 23, w, 1.2);
        c.fillStyle = Pl.b; c.fillRect(-w / 2, -hf + 2, w, 5); c.fillRect(-w / 2, -9, w, 5);
        c.fillStyle = Pl.l; c.fillRect(-w / 2, -hf + 2, w, 1); c.fillRect(-w / 2, -9, w, 1);
      },
      after: (c) => { [[-w / 2 + 4, -hf + 4.5], [w / 2 - 4, -hf + 4.5], [-w / 2 + 4, -6.5], [w / 2 - 4, -6.5]].forEach(([x, y]) => bolt(c, x, y, 1.2, Pl.l)); },
    });
  }
  function plank(c, x, y, rot, i) {
    c.save(); c.translate(x, y); c.rotate(rot);
    const L = 9 + (i % 3) * 3;
    D.solid(c, (c) => D.rpoly(c, [-L, -2.6, L - 2, -3, L, 0.5, L - 3, 2.8, -L, 2.4], 1), i % 4 === 0 ? { d: P.charcoal.d, b: P.charcoal.b, l: P.charcoal.l } : R.cargo, { k: 1, h: 0.5, lw: 1.5 });
    c.restore();
  }
  const breakAnim = (bodyFn, pieceFn, seed, n, dustCol) => (c, s, v) => {
    const p = s.state === 'broken' ? 1 : s.p;
    if (p < 0.12) { const q = p / 0.12; c.save(); c.scale(1 + q * 0.25, 1 - q * 0.45); c.globalAlpha = 1 - q * 0.6; bodyFn(c, v); c.restore(); }
    debris(c, p, seed + v, n, pieceFn, { y0: -22 });
    for (let i = 0; i < 5; i++) { const q = A.seg(p, 0.02 + i * 0.03, 0.55 + i * 0.05); dust(c, Math.cos(i * 1.3) * (8 + q * 26), -14 - q * 16 + Math.sin(i * 2) * 6, 5 + q * 8, 0.75 * A.bump(q), dustCol); }
  };

  /* ---- heavy crate ---- */
  function heavyBody(c) {
    const w = 56, hf = 38, ht = 15, M = R.plate;
    box3(c, w, ht, hf, up1(M), M, {
      topDecal: (c) => { D.fill(c, (c) => D.rr(c, -16, -hf - ht + 3.5, 32, ht - 3, 2.5), M.d); c.fillStyle = M.l; c.fillRect(-16, -hf - 2.4, 32, 1); D.fill(c, (c) => D.rr(c, -6, -hf - ht + 6, 12, 3.2, 1.6), P.charcoal.b); },
      frontDecal: (c) => {
        c.save(); c.beginPath(); c.rect(-w / 2, -24, w, 11); c.clip(); hazardFill(c, -w / 2, -26, w, 15, P.hazard.b, P.ink, 5); c.restore();
        c.fillStyle = M.d; c.fillRect(-w / 2, -25.5, w, 1.5); c.fillRect(-w / 2, -12.9, w, 1.5);
        c.fillStyle = P.charcoal.b; c.fillRect(-w / 2, -hf, 6, hf); c.fillRect(w / 2 - 6, -hf, 6, hf); c.fillRect(-w / 2, -5.5, w, 5.5);
      },
      after: (c) => { [[-w / 2 + 3, -hf + 4], [w / 2 - 3, -hf + 4], [-w / 2 + 3, -3], [w / 2 - 3, -3], [-9, -31], [9, -31]].forEach(([x, y]) => bolt(c, x, y, 1.8, P.cream.d)); D.stroke(c, (c) => D.rr(c, -w / 2, -24, w, 11, 0), P.ink, 1.4); },
    });
  }
  function shard(c, x, y, rot, i) {
    c.save(); c.translate(x, y); c.rotate(rot);
    const k = 3 + (i % 3) * 1.6;
    D.solid(c, (c) => D.poly(c, [-k, -k * 0.6, k * 0.9, -k * 0.8, k * 0.6, k * 0.7, -k * 0.7, k * 0.5]), i % 3 === 0 ? R.hazard : R.plate, { k: 1, h: 0.5, lw: 1.4 });
    c.restore();
  }

  /* ---- metal block ---- */
  function blockBody(c) {
    const w = 58, hf = 38, ht = 18, M = R.block;
    box3(c, w, ht, hf, up1(M), M, {
      r: 3,
      topDecal: (c) => { D.solid(c, (c) => D.rr(c, -19, -hf - ht + 3.5, 38, ht - 4, 2), M, { k: 1.2, h: 0.6, lw: 1.3 }); },
      frontDecal: (c) => {
        D.fill(c, (c) => D.rr(c, -w / 2 + 7, -hf + 6, w - 14, hf - 13, 2.5), M.d);
        c.save(); c.beginPath(); D.rr(c, -w / 2 + 7, -hf + 6, w - 14, hf - 13, 2.5); c.clip();
        for (let yy = -hf + 9, r = 0; yy < -6; yy += 5.5, r++) for (let xx = -w / 2 + 9 + (r % 2) * 4; xx < w / 2 - 6; xx += 8) {
          c.save(); c.translate(xx, yy); c.rotate(r % 2 ? 0.6 : -0.6); c.beginPath(); D.rr(c, -2.4, -0.8, 4.8, 1.6, 0.8); c.fillStyle = M.l; c.fill(); c.restore();
        }
        c.restore();
        c.fillStyle = M.dd; c.fillRect(-w / 2 + 7, -hf + 6, w - 14, 1.3); c.fillStyle = M.l; c.fillRect(-w / 2 + 7, -7.3, w - 14, 1);
        c.fillStyle = M.dd; c.fillRect(-w / 2, -4, w, 4);
      },
      after: (c) => { [[-w / 2 + 4.5, -hf - ht + 4.5], [w / 2 - 4.5, -hf - ht + 4.5], [-w / 2 + 4.5, -hf + 4.5], [w / 2 - 4.5, -hf + 4.5]].forEach(([x, y]) => bolt(c, x, y, 2.2, M.ll)); },
    });
  }

  /* ---- egg cluster ---- */
  function egg(c, x, y, sc, burst, t, ph) {
    const pulse = burst ? 0 : Math.sin(t * 2.4 + ph) * 0.035;
    const rx = 10.5 * sc * (1 + pulse), ry = 13.5 * sc * (1 - pulse * 0.6);
    const cy = y - ry;
    if (!burst) {
      D.solid(c, (c) => D.ell(c, x, cy, rx, ry), R.egg, {
        k: 2.4, h: 1.2,
        decal: (c) => {
          vein(c, x - rx * 0.6, cy + ry * 0.7, x - rx * 0.2, cy - ry * 0.3, -3, D.rgba(P.flesh.d, 0.7), 1.3);
          vein(c, x + rx * 0.7, cy + ry * 0.5, x + rx * 0.15, cy - ry * 0.25, 3, D.rgba(P.flesh.d, 0.7), 1.3);
          const g = 0.55 + 0.45 * Math.sin(t * 2.4 + ph);
          D.glow(c, x, cy - ry * 0.65, rx * 1.3, ACID, 0.45 + 0.35 * g);
        },
      });
      c.beginPath(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; c.moveTo(x, cy - ry * 0.62); c.lineTo(x + Math.cos(a) * rx * 0.42, cy - ry * 0.62 + Math.sin(a) * ry * 0.22); }
      c.lineWidth = 1.5; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke();
      D.glint(c, x - rx * 0.45, cy - ry * 0.35, rx * 0.16, ry * 0.3, 0.3, 'rgba(255,245,225,0.55)');
    } else {
      // opened egg: lower cup + peeled petals + goo
      D.solid(c, (c) => { c.moveTo(x - rx, cy + ry * 0.05); c.quadraticCurveTo(x - rx, y, x, y); c.quadraticCurveTo(x + rx, y, x + rx, cy + ry * 0.05); c.lineTo(x + rx * 0.5, cy - ry * 0.05); c.lineTo(x, cy + ry * 0.12); c.lineTo(x - rx * 0.5, cy - ry * 0.05); c.closePath(); }, R.egg, { k: 2, h: 1 });
      D.fill(c, (c) => D.ell(c, x, cy + ry * 0.12, rx * 0.78, ry * 0.26), '#1a0c14');
      D.fill(c, (c) => D.ell(c, x, cy + ry * 0.18, rx * 0.6, ry * 0.15), D.rgba(P.bile.b, 0.75));
      for (const sd of [-1, 1]) {
        c.save(); c.translate(x + sd * rx * 0.9, cy - ry * 0.05); c.rotate(sd * 0.9);
        D.solid(c, (c) => { c.moveTo(-3, 2); c.quadraticCurveTo(sd * 2, -ry * 0.6, sd * 5, -ry * 0.7); c.quadraticCurveTo(sd * 4, -2, 3, 2); c.closePath(); }, R.egg, { k: 1, h: 0.5, lw: 1.6 });
        c.restore();
      }
      c.beginPath(); c.moveTo(x + rx * 0.4, cy + ry * 0.2); c.quadraticCurveTo(x + rx * 0.55, cy + ry * 0.7, x + rx * 0.5, y - 1);
      c.lineWidth = 2.2; c.strokeStyle = P.bile.l; c.lineCap = 'round'; c.stroke();
    }
  }
  function eggCluster(c, stage, t, squish = 0) {
    const sx = 1 + squish * 0.12, sy = 1 - squish * 0.12;
    c.save(); c.scale(sx, sy);
    D.shadow(c, 0, 1, 30, 7, 0.35);
    const base = (c) => D.radialBlob(c, 0, -6, 31, 10, 10, (i) => 0.82 + 0.25 * A.hash(i * 4.1 + 2));
    D.solid(c, base, { d: P.hive.d, b: D.mix(P.hive.b, P.hive.l, 0.4), l: P.hive.l }, { k: 2, h: 1, lw: 2.1,
      decal: (c) => { for (let i = 0; i < 3; i++) { const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i * 2); c.beginPath(); D.circ(c, -18 + i * 18, -4 + (i % 2) * 2, 1.8); c.fillStyle = D.mix(P.flesh.d, P.flesh.l, pulse); c.fill(); } } });
    const eggs = [[-12, -10, 0.92, 0.4], [12, -12, 1.0, 1.7], [-3, -2, 1.1, 2.9], [16, -2, 0.72, 4.1]];
    const burstOrder = [3, 0, 2, 1];
    const burst = new Set(burstOrder.slice(0, stage));
    eggs.forEach(([x, y, s2, ph], i) => { if (stage >= 3 && i !== 1) { if (burst.has(i)) egg(c, x, y, s2 * 0.85, true, t, ph); return; } egg(c, x, y, s2, burst.has(i), t, ph); });
    if (stage >= 1) { c.beginPath(); D.radialBlob(c, 10, -2, 14, 4, 8, (i) => 0.7 + 0.4 * A.hash(i + 9)); c.fillStyle = D.rgba(P.bile.b, 0.55); c.fill(); }
    c.restore();
  }

  /* ---- plasma vent ---- */
  function flame(c, x, y, h, w, t, E, ph = 0) {
    const tipX = x + Math.sin(t * 9 + ph) * w * 0.35, tipY = y - h * (0.9 + 0.1 * Math.sin(t * 13 + ph));
    c.beginPath(); c.moveTo(x - w, y);
    c.quadraticCurveTo(x - w * 1.15, y - h * 0.5 + Math.sin(t * 11 + ph) * 2, tipX, tipY);
    c.quadraticCurveTo(x + w * 1.15, y - h * 0.45 + Math.sin(t * 7 + ph) * 2, x + w, y);
    c.quadraticCurveTo(x, y + w * 0.6, x - w, y); c.closePath();
  }
  function ventBody(c, t, lit, variant, hit = 0) {
    const E = variant ? P.enemyShot : P.plasma, rgb = E.rgb;
    D.solid(c, (c) => D.ell(c, 0, -9, 23, 9.5), R.plate, { k: 2, h: 1 });
    D.fill(c, (c) => D.ell(c, 0, -9.5, 15, 5.6), '#08070c');
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; bolt(c, Math.cos(a) * 19.5, -9 + Math.sin(a) * 7.8, 1.2, R.plate.l); }
    if (lit) D.glow(c, 0, -10, 18, rgb, 0.8);
    c.strokeStyle = P.charcoal.l; c.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 6, -14.5); c.lineTo(i * 6, -4.5); c.stroke(); }
    D.stroke(c, (c) => D.ell(c, 0, -9.5, 15, 5.6), P.ink, 1.4);
    if (!lit) return;
    const k = 1 - hit * 0.55;
    D.glow(c, 0, -26 * k, 46 * k, rgb, 0.9);
    c.save(); c.globalCompositeOperation = 'source-over';
    [[-9, 0.55, 1.7], [9, 0.6, 3.1]].forEach(([dx, s, ph]) => { flame(c, dx * k, -10, 26 * s * k, 6 * s * 1.4, t, E, ph); c.fillStyle = E.d; c.fill(); });
    flame(c, 0, -9, 44 * k, 12, t, E); c.fillStyle = E.d; c.fill();
    flame(c, 0, -9, 36 * k, 9.5, t, E, 0.4); c.fillStyle = E.b; c.fill();
    flame(c, 0, -10, 20 * k, 5.5, t, E, 0.9); c.fillStyle = E.core; c.fill();
    c.restore();
    for (let i = 0; i < 6; i++) { const q = (t * 0.9 + i / 6) % 1; const x = Math.sin(i * 3 + q * 5) * 9, y = -14 - q * 58 * k; c.beginPath(); D.circ(c, x, y, 1.8 * (1 - q) + 0.3); c.fillStyle = i % 2 ? E.core : E.b; c.globalAlpha = 1 - q; c.fill(); c.globalAlpha = 1; }
  }

  /* ---- explosive canister ---- */
  function canisterBody(c, t, armed = 0) {
    const Rr = P.alarm;
    const shake = armed ? Math.sin(t * 70) * 1.2 * armed : 0;
    c.save(); c.translate(shake, 0);
    D.solid(c, (c) => D.rr(c, -13.5, -44, 27, 44, 7), Rr, {
      k: 2.6, h: 1.2,
      decal: (c) => {
        c.fillStyle = P.charcoal.b; c.fillRect(-14, -37, 28, 3.2); c.fillRect(-14, -9, 28, 3.2);
        c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(-9, -40, 3, 28);
        D.flat(c, (c) => D.rpoly(c, [0, -31, 9, -22.5, 0, -14, -9, -22.5], 1.8), P.hazard.b, { lw: 1.4 });
        c.fillStyle = P.ink; c.beginPath(); D.rr(c, -1.3, -27.5, 2.6, 6.5, 1); c.fill(); c.beginPath(); D.circ(c, 0, -18, 1.4); c.fill();
      },
    });
    D.solid(c, (c) => D.ell(c, 0, -44, 13.5, 4.8), up1(Rr), { k: 1.3, h: 0.7, lw: 2 });
    D.solid(c, (c) => D.rr(c, -3.2, -52, 6.4, 8, 1.5), P.charcoal, { k: 1, h: 0.5, lw: 1.6 });
    c.beginPath(); D.ell(c, 0, -52.5, 6, 2); c.lineWidth = 3.4; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = P.charcoal.l; c.stroke();
    const on = armed ? Math.floor(t * 12) % 2 === 0 : Math.floor(t * 1.6) % 2 === 0;
    lampGlow(c, 8, -46, ALARM, on ? 1 : 0, 1.6);
    c.restore();
    if (armed) D.glow(c, 0, -22, 40, ALARM, 0.25 + 0.25 * Math.sin(t * 24));
  }

  /* ---- barrel ---- */
  function barrelBody(c, v, t, dent = 0) {
    const M = v ? R.toxic : R.rust;
    D.solid(c, (c) => D.rr(c, -15.5, -38, 31, 38, 6), M, {
      k: 2.6, h: 1.2,
      decal: (c) => {
        c.fillStyle = M.d; c.fillRect(-16, -28, 32, 3); c.fillRect(-16, -13, 32, 3);
        c.fillStyle = D.rgba(M.ll, 0.6); c.fillRect(-16, -28, 32, 0.8); c.fillRect(-16, -13, 32, 0.8);
        c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-10, -36, 3, 34);
        if (v) {
          D.flat(c, (c) => D.rpoly(c, [0, -24.5, 6.5, -15, -6.5, -15], 1.5), P.acid.b, { lw: 1.3 });
          c.fillStyle = P.ink; c.beginPath(); c.moveTo(0, -22); c.quadraticCurveTo(2.2, -18.5, 0, -17); c.quadraticCurveTo(-2.2, -18.5, 0, -22); c.fill();
        } else { c.fillStyle = D.rgba(P.cream.b, 0.8); c.fillRect(-16, -22, 32, 4); c.fillStyle = M.b; c.fillRect(-4, -22, 8, 4); }
      },
    });
    D.solid(c, (c) => D.ell(c, 0, -38, 15.5, 5.4), up1(M), { k: 1.3, h: 0.7, lw: 2, decal: (c) => { c.beginPath(); D.ell(c, 0, -38, 11.5, 3.6); c.lineWidth = 1.2; c.strokeStyle = M.d; c.stroke(); } });
    D.solid(c, (c) => D.ell(c, 6, -39, 2.6, 1.2), P.charcoal, { k: 0.6, h: 0, lw: 1.2 });
    if (v) {
      const q = (t * 0.6) % 1;
      D.glow(c, -9, -36, 10, ACID, 0.6);
      c.beginPath(); c.moveTo(-12, -38); c.quadraticCurveTo(-15.5, -30, -14, -24 + q * 4); c.lineWidth = 3.2; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = P.acid.b; c.stroke();
      c.beginPath(); D.circ(c, -14, -22 + q * 18, 1.6 * (1 - q)); c.fillStyle = P.acid.b; c.fill();
    }
  }
  function puddle(c, x, y, rx, ry, col, glow, t = 0) {
    if (glow) D.glow(c, x, y, rx * 1.4, glow, 0.5 + 0.2 * Math.sin(t * 2));
    D.flat(c, (c) => D.radialBlob(c, x, y, rx, ry, 9, (i) => 0.8 + 0.3 * A.hash(i * 2.2 + rx)), col.b, { lw: 1.6 });
    c.beginPath(); D.ell(c, x - rx * 0.3, y - ry * 0.25, rx * 0.35, ry * 0.25); c.fillStyle = col.l; c.fill();
  }

  /* ---- rubble ---- */
  function rubbleBody(c, v, theme) {
    if (theme === 'hive') v = 2; else if (theme === 'mines') v = 1;
    const M = v === 2 ? { dd: P.chitin.dd, d: P.chitin.d, b: P.chitin.b, l: P.chitin.l, ll: P.chitin.ll } : v ? P.rock : R.concrete;
    D.shadow(c, 0, 1, 30, 7, 0.38);
    const rk = (x, y, r, sd) => D.solid(c, (c) => D.rpoly(c, (() => { const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + sd; const m = 0.75 + 0.35 * A.hash(sd * 7 + i); pts.push(x + Math.cos(a) * r * 1.15 * m, y + Math.sin(a) * r * m); } return pts; })(), 2.5), M, { k: 2, h: 1, lw: 2.1 });
    if (!v) { c.lineCap = 'round'; [[-10, -20, -16, -34], [6, -22, 13, -36]].forEach(([a, b, d, e]) => { D.line(c, a, b, d, e, P.ink, 3.2); D.line(c, a, b, d, e, R.rust.l, 1.6); }); }
    rk(-12, -14, 11, 0.3); rk(11, -16, 12, 1.1); rk(0, -24, 10, 2.2); rk(-17, -6, 8, 3.1); rk(16, -6, 8.5, 4.4); rk(1, -6, 11, 5.3);
  }

  /* ---- hull-breach pit ---- */
  function pitBody(c, t, v, join = {}) {
    // tile occupies x -32..32, y -58..6. Hole = jittered superellipse; joined sides run past the tile edge.
    const x0 = -32, y0 = -58, x1 = 32, y1 = 6, cy = -26;
    const rng = A.rng(31 + v * 101), M = 26, pts = [], rimPts = [];
    for (let i = 0; i < M; i++) {
      const a = (i / M) * TAU, dx = Math.cos(a), dy = Math.sin(a);
      const jl = dx < 0 && join.l, jr = dx > 0 && join.r, jt = dy < 0 && join.t, jb = dy > 0 && join.b;
      const ex = (jl || jr) ? 44 : 23 + (v === 2 ? 4 : v === 1 ? -3 : 0), ey = (jt || jb) ? 44 : 22 + (v === 1 ? -3 : 0);
      const n = 4.5;
      let r = 1 / Math.pow(Math.pow(Math.abs(dx) / ex, n) + Math.pow(Math.abs(dy) / ey, n), 1 / n);
      const free = !((jl || jr) && Math.abs(dx) > 0.5) && !((jt || jb) && Math.abs(dy) > 0.5);
      if (free) r *= 0.9 + 0.16 * rng(); else rng();
      pts.push(dx * r, cy + dy * r);
      const rr = free ? r + 4.5 : r;
      rimPts.push(dx * rr, cy + dy * rr);
    }
    const hole = (c) => D.rpoly(c, pts, 1.5);
    const rim = (c) => D.rpoly(c, rimPts, 2);
    const tileClip = (c) => c.rect(x0 - (join.l ? 0 : 12), y0 - (join.t ? 0 : 12), 64 + (join.l ? 0 : 12) + (join.r ? 0 : 12), 64 + (join.t ? 0 : 12) + (join.b ? 0 : 12));
    c.save(); c.beginPath(); tileClip(c); c.clip();
    D.solid(c, rim, { d: P.deck.d, b: P.deck.l, l: P.deck.ll }, { k: 1.6, h: 0.8, lw: 1.8 });
    c.save(); c.beginPath(); hole(c); c.clip();
    c.fillStyle = R.voidc; c.fillRect(x0 - 8, y0 - 8, 80, 80);
    c.fillStyle = 'rgba(70,40,110,0.16)'; c.fillRect(x0 - 8, y0 - 8, 80, 80);
    for (let i = 0; i < 12; i++) {
      const sx = x0 + A.hash(i * 3.3 + v) * 64, sy = y0 + 10 + A.hash(i * 5.9 + v) * 54;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + A.hash(i)) * 2 + i));
      if (i % 5 === 0) D.star(c, sx, sy, 2.2 * tw + 0.5, `rgba(255,248,220,${tw})`, 4, 0.3); else { c.beginPath(); D.circ(c, sx, sy, 0.7 + A.hash(i * 7) * 0.6); c.fillStyle = `rgba(230,240,255,${0.4 + 0.6 * tw})`; c.fill(); }
    }
    c.restore();
    if (!join.t) {
      c.save(); c.beginPath(); hole(c); c.clip();
      c.beginPath(); c.rect(x0 - 8, y0 - 8, 80, 80); c.translate(0, 10); hole(c); c.translate(0, -10);
      const lg = c.createLinearGradient(0, y0, 0, y0 + 20); lg.addColorStop(0, P.steel.l); lg.addColorStop(1, P.steel.dd);
      c.fillStyle = lg; c.fill('evenodd');
      c.restore();
    }
    for (let i = 0; i < pts.length; i += 2) {
      if (A.hash(i * 1.7 + v) < 0.7) continue;
      const px = pts[i], py = pts[i + 1];
      if ((join.t && py < y0 + 2) || (join.b && py > y1 - 2) || (join.l && px < x0 + 2) || (join.r && px > x1 - 2)) continue;
      const a = Math.atan2(-26 - py, -px);
      c.save(); c.translate(px, py); c.rotate(a);
      D.solid(c, (c) => D.poly(c, [-1, -3, 5, -0.5, -1, 3]), { d: P.deck.b, b: P.deck.ll, l: '#7a7472' }, { k: 0.6, h: 0, lw: 1.1 });
      c.restore();
    }
    D.stroke(c, hole, P.ink, 2.2);
    c.restore();
  }

  /* ---- traps ---- */
  function floorPlate(c, M, x0 = -30, y0 = -56, w = 60, h = 60) {
    D.solid(c, (c) => D.rr(c, x0, y0, w, h, 6), M, { k: 1.6, h: 0.9, lw: 1.8 });
  }
  function spike(c, x, y, h) {
    if (h <= 0.2) return;
    D.solid(c, (c) => { c.moveTo(x - 4.6, y); c.lineTo(x - 0.8, y - h); c.quadraticCurveTo(x, y - h - 1.2, x + 0.8, y - h); c.lineTo(x + 4.6, y); c.quadraticCurveTo(x, y + 2.4, x - 4.6, y); c.closePath(); }, R.spike, { k: 1.4, h: 0.8, lw: 1.6 });
  }
  function spikesBody(c, state, p, t) {
    floorPlate(c, dn1(R.plate));
    let up = state === 'up' ? 1 : 0, warn = 0;
    if (state === 'cycle') {
      up = A.easeOutBack(A.seg(p, 0.5, 0.58), 2.4) * (1 - A.easeIn(A.seg(p, 0.86, 0.96)));
      warn = A.bump(A.seg(p, 0.3, 0.52));
    }
    const rows = [-44, -28, -12], cols = [-17, 0, 17];
    rows.forEach((y, ri) => cols.forEach((x, ci) => {
      const ox = ri % 2 ? 0 : 0;
      c.beginPath(); D.ell(c, x + ox, y, 5.4, 2.4); c.fillStyle = '#09080c'; c.fill();
      if (warn > 0) { D.glow(c, x, y, 9, ALARM, warn); c.beginPath(); D.ell(c, x + ox, y, 4, 1.6); c.fillStyle = `rgba(${ALARM},${warn})`; c.fill(); }
    }));
    rows.forEach((y) => cols.forEach((x) => spike(c, x, y, 15 * up)));
  }
  function bolt3(c, x0, y0, x1, y1, seed, amp, n = 7) {
    const r = A.rng(seed);
    c.beginPath(); c.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const q = i / n; c.lineTo(lerp(x0, x1, q) + (r() - 0.5) * 3, lerp(y0, y1, q) + (r() - 0.5) * amp); }
    c.lineTo(x1, y1);
  }
  function gratingBody(c, on, t) {
    floorPlate(c, dn1(R.plate));
    D.fill(c, (c) => D.rr(c, -24, -50, 48, 48, 4), '#09080c');
    if (on) D.glow(c, 0, -26, 34, P.plasma.rgb, 0.55 + 0.3 * Math.sin(t * 30));
    for (let i = 0; i < 8; i++) { c.fillStyle = R.plate.d; c.fillRect(-22, -48 + i * 6, 44, 2.6); c.fillStyle = D.rgba(R.plate.l, 0.6); c.fillRect(-22, -48 + i * 6, 44, 0.7); }
    D.stroke(c, (c) => D.rr(c, -24, -50, 48, 48, 4), P.ink, 1.4);
    for (const sd of [-1, 1]) {
      D.solid(c, (c) => D.rr(c, sd * 27 - 4, -34, 8, 16, 2.5), P.charcoal, { k: 1, h: 0.5, lw: 1.8 });
      lampGlow(c, sd * 27, -26, P.plasma.rgb, on ? 1 : 0.15, 1.8);
    }
    if (!on) return;
    const fr = Math.floor(t * 22);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      const yy = -26 + (A.hash(fr + k * 9) - 0.5) * 30;
      bolt3(c, -25, -26, 25, yy * 0.4 - 15.6, fr * 7 + k, 14);
      c.lineWidth = 4; c.strokeStyle = `rgba(${P.plasma.rgb},0.35)`; c.lineJoin = 'round'; c.stroke();
      c.lineWidth = 1.6; c.strokeStyle = P.plasma.core; c.stroke();
    }
    c.restore();
  }
  function turretBody(c, state, p, t) {
    const dep = 54;
    // wall mount plate
    D.solid(c, (c) => D.rpoly(c, [-20, -dep + 4, 20, -dep + 4, 24, -26, 14, -10, -14, -10, -24, -26], 3), R.plate, { k: 2, h: 1 });
    [[-16, -dep + 9], [16, -dep + 9], [-12, -14], [12, -14]].forEach(([x, y]) => bolt(c, x, y, 1.4, R.plate.l));
    const fire = state === 'fire';
    const rc = fire ? (p < 0.1 ? p / 0.1 : 1 - A.easeOut(A.seg(p, 0.1, 0.8))) : 0;
    // barrel pointing toward camera (down)
    D.solid(c, (c) => D.rr(c, -5.5, -26 - rc * 3, 11, 20, 3), P.charcoal, { k: 1.4, h: 0.6, lw: 2 });
    D.solid(c, (c) => D.ell(c, 0, -7 - rc * 3, 6.4, 3.6), P.charcoal, { k: 1, h: 0.6, lw: 2 });
    D.fill(c, (c) => D.ell(c, 0, -7 - rc * 3, 3, 1.6), '#06050a');
    // dome
    D.solid(c, (c) => { c.moveTo(-15, -28); c.quadraticCurveTo(-15, -50, 0, -50); c.quadraticCurveTo(15, -50, 15, -28); c.closePath(); }, P.charcoal, { k: 2, h: 1 });
    const scan = state === 'idle' ? Math.sin(t * 1.8) * 6 : 0;
    const eyeA = fire ? 1 : 0.6 + 0.4 * Math.sin(t * 4);
    D.fill(c, (c) => D.rr(c, -10, -40, 20, 6, 3), '#120a0e');
    D.glow(c, scan, -37, 14, ALARM, eyeA);
    D.fill(c, (c) => D.rr(c, scan - 3.5, -39, 7, 4, 2), P.alarm.l);
    if (fire && p < 0.25) { const f = 1 - p / 0.25; D.glow(c, 0, -2, 24 * f + 6, P.enemyShot.rgb, f); D.star(c, 0, 0, 9 * f + 3, P.enemyShot.b, 4, 0.35, PI / 4); D.star(c, 0, 0, 4.5 * f + 1.5, P.enemyShot.core, 4, 0.35, PI / 4); }
    if (fire) { const q = A.seg(p, 0.05, 1); if (q > 0 && q < 1) D.orb(c, 0, 4 + q * 40, 4.6, P.enemyShot, 1 - A.seg(q, 0.7, 1)); }
  }
  function tripwireBody(c, state, t) {
    const on = state !== 'off', trip = state === 'tripped';
    const flick = trip ? (Math.floor(t * 16) % 2 ? 1 : 0.5) : 0.75 + 0.25 * Math.sin(t * 40);
    for (const sd of [-1, 1]) {
      const x = sd * 60;
      D.shadow(c, x, 1, 9, 3);
      D.solid(c, (c) => D.rr(c, x - 7, -6, 14, 7, 2.5), P.charcoal, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, (c) => D.rr(c, x - 4, -24, 8, 20, 2.5), R.plate, { k: 1.2, h: 0.6, lw: 1.8 });
      D.solid(c, (c) => D.rr(c, x - 5, -28, 10, 7, 2.5), P.charcoal, { k: 1, h: 0.5, lw: 1.8 });
      lampGlow(c, x - sd * 4.5, -17, trip ? '255,255,255' : ALARM, on ? 1 : 0, 2);
    }
    if (!on) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    const col = trip ? '255,240,240' : ALARM;
    c.lineCap = 'round';
    D.line(c, -55.5, -17, 55.5, -17, `rgba(${col},${0.25 * flick})`, 7);
    D.line(c, -55.5, -17, 55.5, -17, `rgba(${col},${0.7 * flick})`, 3);
    D.line(c, -55.5, -17, 55.5, -17, `rgba(255,230,230,${0.9 * flick})`, 1.2);
    c.restore();
    c.save(); c.globalAlpha = 0.35 * flick; D.line(c, -55, 0, 55, 0, P.alarm.b, 2); c.restore();
  }

  /* ---- props ---- */
  function pedestalBody(c, t, empty, theme = 'hangar') {
    D.shadow(c, 0, 1, 27, 7, 0.4);
    // base step
    D.solid(c, (c) => D.rpoly(c, [-26, -7, -14, -14, 14, -14, 26, -7, 14, 0, -14, 0], 4), P.charcoal, { k: 1.6, h: 0.8 });
    const topHex = [-21, -27, -11, -33, 11, -33, 21, -27, 11, -21, -11, -21];
    // front faces
    D.solid(c, (c) => D.poly(c, [-21, -27, -11, -21, -11, -6, -21, -11]), { d: R.plate.b, b: R.plate.l, l: R.plate.ll }, { k: 0.8, h: 0, lw: 2 });
    D.solid(c, (c) => D.poly(c, [-11, -21, 11, -21, 11, -6, -11, -6]), R.plate, { k: 1, h: 0, lw: 2, decal: (c) => { c.fillStyle = P.credit.b; c.fillRect(-11, -21, 22, 2.2); c.fillStyle = R.plate.d; c.fillRect(-6, -16, 12, 7); c.fillStyle = `rgba(${GOLD},${empty ? 0.2 : 0.5 + 0.3 * Math.sin(t * 2.5)})`; c.fillRect(-4.5, -14.5, 9, 1.4); c.fillRect(-4.5, -12, 9, 1.4); } });
    D.solid(c, (c) => D.poly(c, [11, -21, 21, -27, 21, -11, 11, -6]), { d: R.plate.dd, b: R.plate.d, l: R.plate.b }, { k: 0.8, h: 0, lw: 2 });
    D.solid(c, (c) => D.poly(c, topHex), up1(R.plate), { k: 1.4, h: 0.8, lw: 2.2, decal: (c) => { c.beginPath(); D.ell(c, 0, -27, 12, 4.2); c.fillStyle = '#121016'; c.fill(); } });
    if (empty) return;
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.5);
    D.glow(c, 0, -28, 30, GOLD, 0.6 * pulse);
    c.save(); c.beginPath(); D.ell(c, 0, -27, 11, 3.8); c.lineWidth = 2; c.strokeStyle = `rgba(${GOLD},${0.6 + 0.4 * pulse})`; c.stroke(); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, -27, 0, -78); g.addColorStop(0, `rgba(${GOLD},${0.32 * pulse})`); g.addColorStop(1, `rgba(${GOLD},0)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-11, -27); c.lineTo(-15, -78); c.lineTo(15, -78); c.lineTo(11, -27); c.closePath(); c.fill(); c.restore();
    for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; D.star(c, Math.sin(i * 2.3 + q * 3) * 9, -28 - q * 44, 1.8 * A.bump(q) + 0.2, P.cream.l, 4, 0.3); }
  }
  function priceTag(c, x, y, price) {
    c.save(); c.translate(x, y); c.rotate(-0.05);
    D.line(c, 0, -10, 0, -4, P.ink, 1.2);
    D.solid(c, (c) => D.rpoly(c, [-13, -4, 13, -4, 15, 2, 13, 8, -13, 8, -15, 2], 2.5), P.cream, { k: 1.2, h: 0.6, lw: 1.8 });
    const hex = (c, r, x0, y0) => { const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; pts.push(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r); } D.poly(c, pts); };
    D.flat(c, (c) => hex(c, 3.6, -7.5, 2), P.credit.b, { lw: 1.2 });
    c.font = '900 9px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = P.ink;
    c.fillText(String(price), 3.5, 2.4);
    c.restore();
  }
  function shopPedestalBody(c, t, price) {
    D.shadow(c, 0, 1, 24, 6, 0.4);
    box3(c, 40, 12, 18, up1(LOOK.reactor.frame), LOOK.reactor.frame, {
      r: 3,
      topDecal: (c) => { c.beginPath(); D.ell(c, 0, -24, 11, 3.2); c.fillStyle = '#0c1214'; c.fill(); },
      frontDecal: (c) => { c.fillStyle = `rgba(${TECH},${0.45 + 0.3 * Math.sin(t * 3)})`; c.fillRect(-20, -6, 40, 1.4); },
    });
    D.glow(c, 0, -24, 18, TECH, 0.35);
    priceTag(c, 0, 6, price);
  }
  function hatchBody(c, state, p, t) {
    const cy = -26, open = state === 'open' ? 1 : state === 'opening' ? A.easeInOut(A.seg(p, 0.1, 0.85)) : 0;
    const ring = (c) => D.ell(c, 0, cy, 29, 24);
    const inner = (c) => D.ell(c, 0, cy, 21, 17);
    D.shadow(c, 0, cy + 4, 31, 26, 0.3);
    D.solid(c, ring, R.plate, { k: 2, h: 1, decal: (c) => { c.save(); c.beginPath(); ring(c); inner(c); c.clip('evenodd'); hazardFill(c, -30, cy - 26, 60, 52, P.hazard.b, P.ink, 5); c.restore(); } });
    D.stroke(c, inner, P.ink, 1.8);
    c.save(); c.beginPath(); inner(c); c.clip();
    c.fillStyle = '#050407'; c.fillRect(-22, cy - 18, 44, 36);
    if (open > 0) {
      for (let i = 0; i < 6; i++) {
        const q = i / 6, y = cy - 10 + q * 22, w = 12 * (1 - q * 0.55), a = 1 - q * 0.8;
        c.fillStyle = `rgba(160,150,170,${a})`; c.fillRect(-w, y, w * 2, 2.2);
        c.fillStyle = `rgba(60,55,70,${a})`; c.fillRect(-w - 1, y - 6, 2.2, 8); c.fillRect(w - 1, y - 6, 2.2, 8);
      }
      D.glow(c, 0, cy + 8, 16, GOLD, 0.25 * open);
    }
    const sl = open * 22;
    for (const sd of [-1, 1]) {
      c.save(); c.translate(sd * sl, 0);
      D.solid(c, (c) => D.rr(c, sd < 0 ? -22 : 0, cy - 18, 22, 36, 0), up1(R.plate), {
        k: 1.4, h: 0.8, lw: 1.6,
        decal: (c) => {
          c.fillStyle = R.plate.d;
          for (let k = 0; k < 2; k++) { const yy = cy - 6 + k * 9; c.beginPath(); c.moveTo(sd * 3, yy + 4); c.lineTo(sd * 3 + sd * 9, yy - 1); c.lineTo(sd * 3 + sd * 9, yy + 2); c.lineTo(sd * 3, yy + 7); c.closePath(); c.fill(); }
        },
      });
      c.restore();
    }
    c.restore();
    D.stroke(c, inner, P.ink, 1.8);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; bolt(c, Math.cos(a) * 25, cy + Math.sin(a) * 20.5, 1.5, R.plate.l); }
    if (open >= 1) {
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU + PI / 4, q = (t * 1.2 + i * 0.25) % 1;
        const r = 40 - q * 12;
        c.save(); c.translate(Math.cos(a) * r, cy + Math.sin(a) * r * 0.8); c.rotate(a + PI / 2);
        c.globalAlpha = A.bump(q);
        D.flat(c, (c) => D.poly(c, [-5, -2, 0, 3, 5, -2, 5, 1, 0, 6, -5, 1]), P.heroShot.b, { lw: 1.2 });
        c.restore();
      }
    }
  }
  function portalBody(c, t) {
    const pulse = 0.75 + 0.25 * Math.sin(t * 3);
    D.glow(c, 0, -8, 50, GOLD, 0.8 * pulse);
    c.save(); c.globalCompositeOperation = 'lighter';
    const W2 = 22 + 3 * Math.sin(t * 5);
    const g = c.createLinearGradient(-W2, 0, W2, 0);
    g.addColorStop(0, `rgba(${GOLD},0)`); g.addColorStop(0.5, `rgba(255,246,214,${0.75 * pulse})`); g.addColorStop(1, `rgba(${GOLD},0)`);
    c.fillStyle = g; c.fillRect(-W2, -210, W2 * 2, 206);
    const g2 = c.createLinearGradient(-8, 0, 8, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, `rgba(255,255,250,${0.6 * pulse})`); g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2; c.fillRect(-8, -210, 16, 206);
    c.restore();
    D.solid(c, (c) => { D.ell(c, 0, -4, 30, 10); }, R.plate, { k: 2, h: 1, decal: (c) => { c.beginPath(); D.ell(c, 0, -4.5, 22, 6.6); c.fillStyle = '#16121a'; c.fill(); } });
    c.save(); c.beginPath(); D.ell(c, 0, -4.5, 22, 6.6); c.lineWidth = 2.4; c.strokeStyle = `rgba(${GOLD},${pulse})`; c.stroke(); c.restore();
    for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; c.save(); c.beginPath(); D.ell(c, 0, -4.5, 22 + q * 22, 6.6 + q * 7); c.lineWidth = 2 * (1 - q); c.strokeStyle = `rgba(${GOLD},${1 - q})`; c.stroke(); c.restore(); }
    for (let i = 0; i < 9; i++) { const q = (t * 0.6 + i / 9) % 1; D.star(c, Math.sin(i * 2.7) * 15, -8 - q * 190, 2.6 * A.bump(q) + 0.3, P.cream.l, 4, 0.3); }
  }
  function wallLightBody(c, state, t, variant) {
    const lantern = variant === 'lantern' || variant === 1, tech = variant === 'tech' || variant === 2;
    if (lantern) {
      D.line(c, 0, -14, 0, -4, P.ink, 2.4);
      D.solid(c, (c) => D.rr(c, -6, -6, 12, 4, 1.5), P.charcoal, { k: 0.8, h: 0.4, lw: 1.6 });
      const on = state === 'off' ? 0 : 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7);
      D.glow(c, 0, 4, 30, '255,170,90', on);
      D.solid(c, (c) => D.rr(c, -5, -2, 10, 12, 3), { d: '#a8661c', b: on ? '#ffd27a' : '#5a4a3a', l: '#fff0c0' }, { k: 1.2, h: 0.6, lw: 1.8, decal: (c) => { c.fillStyle = P.charcoal.b; c.fillRect(-5, 2.8, 10, 1.4); c.fillRect(-0.7, -2, 1.4, 12); } });
      D.solid(c, (c) => D.rr(c, -6, 9, 12, 3, 1.2), P.charcoal, { k: 0.6, h: 0, lw: 1.6 });
      return;
    }
    D.solid(c, (c) => D.rr(c, -9, -6, 18, 12, 3), P.charcoal, { k: 1.2, h: 0.6, lw: 2 });
    let rgb = tech ? TECH : '255,206,120', on = 1;
    if (state === 'off') on = 0;
    if (state === 'alarm') rgb = ALARM;
    if (state === 'on') on = 0.82 + 0.18 * (A.hash(Math.floor(t * 9)) > 0.93 ? 0 : 1);
    if (state === 'alarm') {
      const a = t * 4;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const sd of [0, PI]) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 46); g.addColorStop(0, `rgba(${ALARM},0.5)`); g.addColorStop(1, `rgba(${ALARM},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 46, a + sd - 0.35, a + sd + 0.35); c.closePath(); c.fill(); }
      c.restore();
    }
    D.glow(c, 0, 2, 26, rgb, on);
    D.solid(c, (c) => D.rr(c, -6, -3, 12, 7, 2.5), { d: `rgb(${rgb})`, b: on ? `rgb(${rgb})` : '#3a3640', l: '#ffffff' }, { k: 1, h: 0.6, lw: 1.6, decal: (c) => { if (on) { c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(-4, -2, 5, 1.6); } } });
    D.line(c, -3, -3, -3, 4, P.ink, 1); D.line(c, 3, -3, 3, 4, P.ink, 1);
  }

  /* ============================================================ ROOM DRAWING */
  function floorAO(c) {
    const gs = [[FL.x0, FL.y0, FL.x1, FL.y0, 0, 1, 46, 0.5], [FL.x0, FL.y0, FL.x0, FL.y1, 1, 0, 34, 0.38], [FL.x1, FL.y0, FL.x1, FL.y1, -1, 0, 26, 0.22], [FL.x0, FL.y1, FL.x1, FL.y1, 0, -1, 20, 0.2]];
    gs.forEach(([ax, ay, bx, by, nx, ny, d, a]) => {
      const g = c.createLinearGradient(ax, ay, ax + nx * d, ay + ny * d);
      g.addColorStop(0, `rgba(4,3,8,${a})`); g.addColorStop(1, 'rgba(4,3,8,0)');
      c.fillStyle = g;
      c.fillRect(Math.min(ax, ax + nx * d, bx), Math.min(ay, ay + ny * d, by), Math.abs(bx - ax) + Math.abs(nx * d), Math.abs(by - ay) + Math.abs(ny * d));
    });
  }
  function decalsFor(theme, seed) {
    const names = Object.keys(DECALS[theme]);
    const out = [];
    for (let i = 0; i < 2; i++) {
      const tx = 1 + Math.floor(A.hash(seed + i * 7.7) * (NC - 4)), ty = Math.floor(A.hash(seed + i * 3.9) * (NR - 2));
      out.push({ name: names[i % names.length], x: FL.x0 + tx * T + (i ? 32 : 0), y: FL.y0 + ty * T });
    }
    return out;
  }
  function drawFloor(c, theme, o = {}) {
    const t = o.t || 0, seed = o.seed ?? 7;
    c.save(); c.beginPath(); c.rect(FL.x0, FL.y0, FL.x1 - FL.x0, FL.y1 - FL.y0); c.clip();
    for (let ty = 0; ty < NR; ty++) for (let tx = 0; tx < NC; tx++) {
      const sd = h2(tx, ty, seed) * 1000;
      let v = pickVariant(theme, sd);
      c.save(); c.translate(FL.x0 + tx * T, FL.y0 + ty * T); drawFloorTile(c, theme, v, t, sd); c.restore();
    }
    const decals = Array.isArray(o.decals) ? o.decals : o.decals === true ? decalsFor(theme, seed) : []; // decals are opt-in
    decals.forEach((d) => { const fn = DECALS[theme][d.name]; if (fn) { c.save(); c.translate(d.x, d.y); fn(c, t); c.restore(); } });
    floorAO(c);
    c.restore();
  }
  function drawWallsBack(c, theme, o = {}) {
    const t = o.t || 0, Wk = WALL[theme] || WALL.hangar;
    ['top', 'left', 'right'].forEach((f) => { D.fill(c, faceAll(f), faceTone(theme, f)); Wk.face(c, f, t, o); });
    capRing(c, theme, 'back');
    Wk.cap(c, t);
    // edges
    c.save(); c.lineJoin = 'round';
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y0); c.lineTo(FL.x0, FL.y0); c.moveTo(CAP.x1, CAP.y0); c.lineTo(FL.x1, FL.y0); }, P.ink, 1.6);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(CAP.x0, CAP.y0); c.lineTo(CAP.x1, CAP.y0); c.lineTo(CAP.x1, CAP.y1); }, P.ink, 2.2);
    D.stroke(c, (c) => { c.moveTo(FL.x0, FL.y1); c.lineTo(FL.x0, FL.y0); c.lineTo(FL.x1, FL.y0); c.lineTo(FL.x1, FL.y1); }, P.ink, 2.4);
    c.restore();
    (Wk.lights || []).forEach(([f, u, v, kind]) => {
      if (o.doors && o.doors.top && Math.abs(u - 0.5) < 0.08) return;
      const p = FACE[f](u, v);
      c.save(); c.translate(p[0], p[1]); wallLightBody(c, o.alarm ? 'alarm' : 'on', t, kind); c.restore();
    });
    const doors = o.doors || {};
    ['top', 'left', 'right'].forEach((side) => { if (doors[side]) drawDoorAt(c, side, doors[side], doorOpts(theme, side, o)); });
  }
  function doorOpts(theme, side, o) {
    const st = (o.doorStates && o.doorStates[side]) || o.state || 'closed';
    return { theme, t: o.t || 0, state: st, p: o.doorP ?? 1, open: openAmount(st, o.doorP ?? 1), locked: !!(o.doorLocks && o.doorLocks[side]) };
  }
  function drawWallsFront(c, theme, o = {}) {
    const t = o.t || 0, Wk = WALL[theme] || WALL.hangar;
    D.fill(c, faceAll('bottom'), faceTone(theme, 'bottom'));
    Wk.face(c, 'bottom', t, o);
    capRing(c, theme, 'front');
    Wk.cap(c, t);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(FL.x0, FL.y1); c.moveTo(CAP.x1, CAP.y1); c.lineTo(FL.x1, FL.y1); }, P.ink, 1.6);
    D.stroke(c, (c) => { c.moveTo(FL.x0, FL.y1); c.lineTo(FL.x1, FL.y1); }, P.ink, 2.4);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(CAP.x1, CAP.y1); }, P.ink, 2.2);
    if (o.doors && o.doors.bottom) drawDoorAt(c, 'bottom', o.doors.bottom, doorOpts(theme, 'bottom', o));
    c.save(); c.lineWidth = 3; c.strokeStyle = P.ink; c.strokeRect(1.5, 1.5, RW - 3, RH - 3); c.restore();
  }
  function drawLighting(c, theme, o = {}) {
    const lk = Math.max(RW / 960, RH / 576);
    const g = c.createRadialGradient(RW / 2, RH / 2 + 20, 200 * lk, RW / 2, RH / 2, 600 * lk);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,2,10,0.45)');
    c.fillStyle = g; c.fillRect(0, 0, RW, RH);
    const Wk = WALL[theme] || WALL.hangar;
    (Wk.lights || []).forEach(([f, u, v]) => { const p = FACE[f](u, 1); D.glow(c, p[0], p[1] + 40, 150, TH(theme).light, 0.16); });
    D.glow(c, RW / 2, RH / 2, 380 * lk, TH(theme).light, 0.06);
  }

  const FLAT = ['obstacle.pit', 'trap.spikes', 'trap.electric_grate', 'prop.hatch'];
  const tileXY = (tx, ty) => [FL.x0 + tx * T + 32, FL.y0 + ty * T + 58];
  const actorXY = (tx, ty) => [FL.x0 + tx * T + 32, FL.y0 + ty * T + 46];
  function drawObject(c, ob, t) {
    const a = ART.byId[ob.id];
    if (!a) return;
    const [x, y] = ob.x != null ? [ob.x, ob.y] : (a.cat === 'rooms' ? tileXY(ob.tx, ob.ty) : actorXY(ob.tx, ob.ty));
    const stName = ob.state && a.states[ob.state] ? ob.state : a.states.idle ? 'idle' : Object.keys(a.states)[0];
    const s = ART.makeState(a, stName, (ob.t0 || 0) + t, Object.assign({ dir: ob.dir || 'down', variant: ob.variant || 0, fx: !!ob.fx }, ob.extra || {}));
    ART.draw(c, a, s, x, y, ob.scale || 1);
  }
  function objY(ob) {
    const a = ART.byId[ob.id]; if (!a) return 0;
    if (ob.y != null) return ob.y + (ob.z || 0);
    return (a.cat === 'rooms' ? tileXY(ob.tx, ob.ty)[1] : actorXY(ob.tx, ob.ty)[1]) + (ob.z || 0);
  }
  function drawRoom(c, theme, o = {}) {
    theme = P.themes[theme] ? theme : 'hangar';
    const t = o.t || 0;
    c.save();
    drawFloor(c, theme, o);
    drawWallsBack(c, theme, o);
    const objs = (o.objects || []).filter((ob) => ART.byId[ob.id]);
    objs.filter((ob) => FLAT.includes(ob.id) || ob.flat).forEach((ob) => drawObject(c, ob, t));
    objs.filter((ob) => !(FLAT.includes(ob.id) || ob.flat)).sort((a, b) => objY(a) - objY(b)).forEach((ob) => drawObject(c, ob, t));
    drawWallsFront(c, theme, o);
    if (o.lighting !== false) drawLighting(c, theme, o);
    c.restore();
  }

  // switch room size: cols x rows floor tiles (default 13 x 7). Mutates FL, CAP and
  // the door spots in place, so anything holding ROOMS.FLOOR / CAP stays current.
  function setSize(cols = 13, rows = 7) {
    if (cols === NC && rows === NR) return;
    NC = cols; NR = rows; W = NC + 2; H = NR + 2; RW = T * W; RH = T * H;
    Object.assign(FL, { x0: T, y0: T, x1: T + NC * T, y1: T + NR * T });
    Object.assign(CAP, { x0: 14, y0: 10, x1: RW - 14, y1: RH - 42 });
    Object.assign(FLEN, { top: NC * T, bottom: NC * T, left: NR * T, right: NR * T });
    Object.assign(DOOR_SIDES.top, { x: RW / 2, y: FL.y0 }); Object.assign(DOOR_SIDES.bottom, { x: RW / 2, y: FL.y1 });
    Object.assign(DOOR_SIDES.left, { x: FL.x0, y: (FL.y0 + FL.y1) / 2 }); Object.assign(DOOR_SIDES.right, { x: FL.x1, y: (FL.y0 + FL.y1) / 2 });
    Object.assign(ART.ROOMS, { W, H, WIDTH: RW, HEIGHT: RH, COLS: NC, ROWS: NR });
  }
  ART.ROOMS = {
    TILE: T, W, H, WIDTH: RW, HEIGHT: RH, COLS: NC, ROWS: NR, FLOOR: FL, CAP, PEDESTAL_ITEM_Y: -60, SHOP_ITEM_Y: -40, setSize,
    drawRoom, drawFloor, drawWallsBack, drawWallsFront, drawLighting, drawObject, drawDoor: drawDoorAt,
    tile: tileXY, actor: actorXY, doorPos: (side) => Object.assign({}, DOOR_SIDES[side]),
    floorTile: drawFloorTile, decals: DECALS, themes: Object.keys(FLOOR),
  };

  /* ============================================================ REGISTER */
  const reg = (d) => ART.register(Object.assign({ cat: 'rooms' }, d));

  // floor tiles, decals, wall pieces per theme
  Object.keys(FLOOR).forEach((th) => {
    const F = FLOOR[th];
    const animated = th === 'reactor' || th === 'hive' || th === 'mines';
    const states = {}; F.names.forEach((n) => (states[n] = { dur: 2.4, loop: true, frames: animated ? 4 : 1 }));
    reg({
      id: `tile.${th}.floor`, name: `${TH(th).name} · Floor`, role: `Floor tile variants for ${TH(th).name}. drawRoom mixes them by weight.`,
      box: [0, 0, 64, 64], states,
      draw(c, s) { let v = F.names.indexOf(s.state); if (v < 0) v = s.variant | 0; c.save(); c.beginPath(); c.rect(0, 0, T, T); c.clip(); drawFloorTile(c, th, v, s.time ?? s.t, 3 + v * 1.7); c.restore(); },
    });
    const dn = Object.keys(DECALS[th]); const ds = {}; dn.forEach((n) => (ds[n] = { dur: 2.4, loop: true, frames: 4 }));
    reg({
      id: `tile.${th}.decal`, name: `${TH(th).name} · Floor Decals`, role: '2x2-tile overlays drawn over the floor (under everything else).',
      box: [0, 0, 128, 128], states: ds,
      draw(c, s) {
        c.save(); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
        for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.save(); c.translate(x * T, y * T); drawFloorTile(c, th, 0, 0, x * 3 + y * 7 + 1); c.restore(); }
        c.restore();
        DECALS[th][s.state](c, s.time ?? s.t);
      },
    });
    const wins = { top: [192, 0], corner: [0, 0], side: [0, 192], bottom: [192, 512], door: [448, 0] };
    const ws = {}; Object.keys(wins).forEach((n) => (ws[n] = { dur: 2.4, loop: true, frames: th === 'reactor' || th === 'hive' ? 4 : 1 }));
    reg({
      id: `tile.${th}.wall`, name: `${TH(th).name} · Walls`, role: 'Wall pieces cut from the procedural room walls (top face, corner, side, bottom lip, door bay).',
      box: [0, 0, 64, 64], states: ws,
      draw(c, s) {
        const [wx, wy] = wins[s.state];
        c.save(); c.beginPath(); c.rect(0, 0, 64, 64); c.clip(); c.translate(-wx, -wy);
        const o = { t: s.time ?? s.t, doors: s.state === 'door' ? { top: 'normal' } : {} };
        c.fillStyle = TH(th).floor.b; c.fillRect(wx, wy, 64, 64); drawWallsBack(c, th, o); drawWallsFront(c, th, o);
        c.restore();
      },
    });
  });

  // doors
  const DOOR_TYPES = {
    normal: ['Standard Door', 'Regular room-to-room bulkhead. Locks during combat.'],
    treasure: ['Treasure Door', 'Gold bulkhead: leads to an upgrade on a pedestal.'],
    boss: ['Boss Door', 'Red hazard maw with an alien eye. The floor boss is behind it.'],
    shop: ['Shop Door', 'Credit emblem: leads to the quartermaster shop.'],
    secret_crack: ['Secret Wall', 'Cracked wall segment. A grenade blows it open.'],
    locked_keycard: ['Keycard Door', 'Barred bulkhead with a reader. Spend a keycard to open.'],
    challenge: ['Ambush Door', 'Hazard-striped: wave-fight room. Flashes until cleared.'],
  };
  Object.entries(DOOR_TYPES).forEach(([type, [name, role]]) => {
    reg({
      id: `door.${type}`, name, role,
      box: [-66, -66, 66, 66],
      states: {
        closed: { dur: 1.6, loop: true, dirs: true, dirList: ['up', 'right', 'down', 'left'], frames: 1 },
        opening: { dur: type === 'locked_keycard' ? 0.9 : 0.6, loop: false, dirs: true, dirList: ['up', 'right', 'down', 'left'], frames: 8 },
        open: { dur: 1.6, loop: true, dirs: true, dirList: ['up', 'right', 'down', 'left'], frames: 1 },
        closing: { dur: 0.5, loop: false, dirs: true, dirList: ['up', 'right', 'down', 'left'], frames: 6 },
      },
      draw(c, s) {
        const side = DIR2SIDE[s.dir] || 'top', S = DOOR_SIDES[side];
        c.save(); c.rotate(S.rot);
        withLight(S.rot, () => doorLocal(c, type, { theme: s.theme || 'hangar', dep: S.dep, rot: S.rot, t: s.time ?? s.t, state: s.state, p: s.p, open: openAmount(s.state, s.p), context: s.context !== false }));
        c.restore();
      },
    });
  });

  // obstacles
  const breakStates = { idle: { dur: 2, loop: true, frames: 1 }, break: { dur: 0.75, loop: false, frames: 8 }, broken: { dur: 2, loop: true, frames: 1 } };
  const crateBreaks = {};
  const crateBreak = (c, s, v) => { const th = s.theme === 'hive' || s.theme === 'mines' ? s.theme : 'hangar'; if (!crateBreaks[th]) crateBreaks[th] = breakAnim((c2, vv) => crateBody(c2, vv, th), plank, 13, 8, th === 'hive' ? '#6a4a62' : '#8a7a68'); return crateBreaks[th](c, s, v); };
  reg({
    id: 'obstacle.supply_crate', name: 'Supply Crate', role: 'Common blocker. Breaks to grenades/explosions; can hide a pickup. 3 stencil variants (s.variant). s.theme hive = resin-sealed chitin pod, mines = ore crate.',
    box: [-72, -84, 72, 26], states: Object.assign({}, breakStates, { idle: { dur: 2, loop: true, frames: 1 }, idle_b: { dur: 2, loop: true, frames: 1 }, idle_c: { dur: 2, loop: true, frames: 1 } }),
    draw(c, s) {
      const v = s.state === 'idle_b' ? 1 : s.state === 'idle_c' ? 2 : s.variant | 0;
      if (s.state === 'break' || s.state === 'broken') return crateBreak(c, s, v);
      D.shadow(c, 2, 1, 31, 6.5, 0.4); crateBody(c, v, s.theme);
    },
  });
  const heavyBreak = breakAnim(heavyBody, shard, 41, 10, '#6a6670');
  reg({
    id: 'obstacle.heavy_crate', name: 'Reinforced Crate', role: 'Hazard-banded crate. Only explosions break it; often hides better loot.',
    box: [-74, -92, 74, 26], states: breakStates,
    draw(c, s) {
      if (s.state === 'break' || s.state === 'broken') {
        if (s.state === 'break') boom(c, 0, -14, A.seg(s.p, 0, 0.9), 0.55);
        if (s.state === 'broken' || s.p > 0.5) scorch(c, 0, 0, 30, 0.5);
        return heavyBreak(c, s, 0);
      }
      D.shadow(c, 2, 1, 32, 7, 0.4); heavyBody(c);
    },
  });
  reg({
    id: 'obstacle.metal_block', name: 'Bulkhead Block', role: 'Indestructible structural block. Shapes room layouts.',
    box: [-34, -62, 34, 10], states: { idle: { dur: 2, loop: true, frames: 1 } },
    draw(c, s) { D.shadow(c, 2, 1, 33, 7, 0.45); blockBody(c); },
  });
  reg({
    id: 'obstacle.egg_cluster', name: 'Hive Egg Cluster', role: 'Destructible in 4 hits (s.variant = damage stage 0-3). Can spawn a hatchling or drop a pickup.',
    box: [-40, -44, 40, 14],
    states: { idle: { dur: 2.6, loop: true, frames: 6 }, stage1: { dur: 2.6, loop: true, frames: 4 }, stage2: { dur: 2.6, loop: true, frames: 4 }, stage3: { dur: 2.6, loop: true, frames: 4 }, hit: { dur: 0.35, loop: false, frames: 5 }, burst: { dur: 0.7, loop: false, frames: 8 } },
    draw(c, s) {
      const t = s.time ?? s.t;
      const stage = s.state.startsWith('stage') ? +s.state[5] : s.variant | 0;
      if (s.state === 'hit') return eggCluster(c, stage, t, A.wobble(s.t, 3, 8));
      if (s.state === 'burst') {
        const p = s.p;
        if (p < 0.15) eggCluster(c, 3, t, p / 0.15);
        puddle(c, 0, -3, 30 * A.easeOut(A.seg(p, 0.05, 0.4)) + 0.1, 9 * A.easeOut(A.seg(p, 0.05, 0.4)) + 0.1, P.bile, ACID, t);
        debris(c, p, 63, 9, (c, x, y, rot, i) => { c.save(); c.translate(x, y); c.rotate(rot); D.flat(c, (c) => D.ell(c, 0, 0, 3 + (i % 3), 2.2), i % 2 ? P.bile.b : R.egg.b, { lw: 1.2 }); c.restore(); }, { y0: -16 });
        return;
      }
      eggCluster(c, stage, t);
    },
  });
  reg({
    id: 'obstacle.plasma_vent', name: 'Plasma Vent', role: 'Burning floor vent (contact damage). Shoot it out. variant 1 = hostile magenta vent that also fires.',
    box: [-34, -78, 34, 10],
    states: { lit: { dur: 0.6, loop: true, frames: 6 }, hostile: { dur: 0.6, loop: true, frames: 6 }, hit: { dur: 0.4, loop: false, frames: 5 }, out: { dur: 2, loop: true, frames: 4 } },
    draw(c, s) {
      const t = s.time ?? s.t, v = s.state === 'hostile' ? 1 : s.variant | 0;
      if (s.state === 'out') {
        ventBody(c, t, false, v);
        D.glow(c, 0, -9, 12, ALARM, 0.25 + 0.1 * Math.sin(t * 3));
        for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; dust(c, Math.sin(q * 5 + i) * 4, -12 - q * 40, 3 + q * 5, 0.55 * A.bump(q), '#5a5560'); }
        return;
      }
      ventBody(c, t, true, v, s.state === 'hit' ? A.bump(s.p) : 0);
    },
  });
  reg({
    id: 'obstacle.explosive_canister', name: 'Volatile Canister', role: 'Blows up when shot: area damage, breaks nearby blockers.',
    box: [-70, -96, 70, 30],
    states: { idle: { dur: 1.25, loop: true, frames: 4 }, armed: { dur: 0.5, loop: true, frames: 6 }, explode: { dur: 0.9, loop: false, frames: 10 }, remains: { dur: 2, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t;
      if (s.state === 'explode' || s.state === 'remains') {
        const p = s.state === 'remains' ? 1 : s.p;
        if (p > 0.08) scorch(c, 0, 0, 36, 0.6 * A.seg(p, 0.08, 0.3));
        if (p > 0.12) { D.solid(c, (c) => D.rpoly(c, [-13, -6, -8, -10, -2, -6, 4, -11, 9, -7, 13, -9, 13.5, 0, -13.5, 0], 1.5), P.alarm, { k: 1.4, h: 0.5, lw: 1.8 }); }
        if (p < 0.08) { c.save(); c.scale(1 + p * 2, 1 - p * 1.5); canisterBody(c, t, 1); c.restore(); }
        debris(c, p, 77, 9, (c, x, y, rot, i) => { c.save(); c.translate(x * 1.4, y); c.rotate(rot); D.solid(c, (c) => D.poly(c, [-4, -3, 4, -4, 3, 3, -4, 2]), i % 3 ? P.alarm : P.charcoal, { k: 1, h: 0.4, lw: 1.4 }); c.restore(); }, { y0: -30, lift: 1.3, spread: 1.4 });
        boom(c, 0, -10, p < 1 ? p : 1, 1);
        return;
      }
      D.shadow(c, 0, 1, 18, 5, 0.42);
      canisterBody(c, t, s.state === 'armed' ? 1 : 0);
    },
  });
  const barrelBreak = (v) => breakAnim((c) => barrelBody(c, v, 0), (c, x, y, rot, i) => { c.save(); c.translate(x, y); c.rotate(rot); D.solid(c, (c) => D.rpoly(c, [-5, -3, 5, -4, 6, 3, -5, 3], 1.5), v ? R.toxic : R.rust, { k: 1, h: 0.5, lw: 1.5 }); c.restore(); }, 53, 7, '#7a6a60');
  reg({
    id: 'obstacle.barrel', name: 'Fuel Drum', role: 'Breakable drum. variant 1 = toxic drum that leaves an acid puddle when broken.',
    box: [-72, -84, 72, 26],
    states: { idle: { dur: 1.6, loop: true, frames: 1 }, toxic: { dur: 1.6, loop: true, frames: 4 }, break: { dur: 0.75, loop: false, frames: 8 }, broken: { dur: 2, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t, v = s.state === 'toxic' ? 1 : s.variant | 0;
      if (s.state === 'break' || s.state === 'broken') {
        if (v) puddle(c, 2, -2, 26 * A.easeOut(A.seg(s.state === 'broken' ? 1 : s.p, 0.1, 0.6)) + 0.1, 8 * A.easeOut(A.seg(s.state === 'broken' ? 1 : s.p, 0.1, 0.6)) + 0.1, { b: P.acid.d, l: P.acid.l }, ACID, t);
        return barrelBreak(v)(c, s, v);
      }
      D.shadow(c, 1, 1, 19, 5.5, 0.42);
      if (v) puddle(c, -14, 0, 9, 3, { b: P.acid.d, l: P.acid.l }, ACID, t);
      barrelBody(c, v, t);
    },
  });
  const rubbleBreak = (v) => breakAnim((c) => rubbleBody(c, v), (c, x, y, rot, i) => { c.save(); c.translate(x, y); c.rotate(rot); D.solid(c, (c) => D.rpoly(c, [-3.5, -3, 3.5, -3.5, 4, 3, -3, 3.4], 1.5), v ? P.rock : R.concrete, { k: 1, h: 0.5, lw: 1.4 }); c.restore(); }, 97, 9, '#8a8088');
  reg({
    id: 'obstacle.rubble', name: 'Rubble Pile', role: 'Breakable debris pile (rock role). variant 1 = mine rock. s.theme mines = rock, hive = chitin.',
    box: [-72, -84, 72, 26],
    states: { idle: { dur: 2, loop: true, frames: 1 }, rock: { dur: 2, loop: true, frames: 1 }, break: { dur: 0.75, loop: false, frames: 8 }, broken: { dur: 2, loop: true, frames: 1 } },
    draw(c, s) {
      const v = s.state === 'rock' ? 1 : s.variant | 0;
      if (s.state === 'break' || s.state === 'broken') return rubbleBreak(v)(c, s, v);
      rubbleBody(c, v, s.theme);
    },
  });
  reg({
    id: 'obstacle.pit', name: 'Hull Breach', role: 'Pit: blocks walking (flyers cross). Open space below. Tile-sized; s.join {t,r,b,l} merges neighbours.',
    box: [-40, -66, 40, 12],
    states: { idle: { dur: 3, loop: true, frames: 4 }, small: { dur: 3, loop: true, frames: 1 }, wide: { dur: 3, loop: true, frames: 1 } },
    draw(c, s) {
      const v = s.state === 'small' ? 1 : s.state === 'wide' ? 2 : s.variant | 0;
      pitBody(c, s.time ?? s.t, v, s.join || {});
    },
  });

  // traps
  reg({
    id: 'trap.spikes', name: 'Floor Spikes', role: 'Retracting spike plate. Holes glow red right before the spikes fire.',
    box: [-34, -78, 34, 8],
    states: { down: { dur: 1, loop: true, frames: 1 }, up: { dur: 1, loop: true, frames: 1 }, cycle: { dur: 2.4, loop: true, frames: 12 } },
    draw(c, s) { spikesBody(c, s.state, s.p, s.time ?? s.t); },
  });
  reg({
    id: 'trap.electric_grate', name: 'Shock Grate', role: 'Electrified floor grate. Toggles on/off on a timer.',
    box: [-36, -62, 36, 8],
    states: { on: { dur: 0.5, loop: true, frames: 6 }, off: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) { gratingBody(c, s.state === 'on', s.time ?? s.t); },
  });
  reg({
    id: 'trap.wall_turret', name: 'Wall Turret', role: 'Mounted on the top wall face (origin = floor edge). Scans, then fires enemy shots.',
    box: [-30, -64, 30, 56],
    states: { idle: { dur: 2, loop: true, frames: 6 }, fire: { dur: 0.45, loop: true, frames: 6 } },
    draw(c, s) {
      if (s.context !== false) { D.fill(c, (c) => c.rect(-30, -54, 60, 54), faceTone('hangar', 'top')); D.line(c, -30, 0, 30, 0, P.ink, 2.2); }
      turretBody(c, s.state, s.p, s.time ?? s.t);
    },
  });
  reg({
    id: 'trap.laser_tripwire', name: 'Laser Tripwire', role: 'Two emitters with a beam between. Crossing it triggers an alarm/ambush.',
    box: [-76, -40, 76, 10],
    states: { on: { dur: 0.5, loop: true, frames: 4 }, tripped: { dur: 0.6, loop: true, frames: 6 }, off: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) { tripwireBody(c, s.state, s.time ?? s.t); },
  });

  // props
  reg({
    id: 'prop.item_pedestal', name: 'Holo Pedestal', role: 'Upgrade altar. Items float at y = ART.ROOMS.PEDESTAL_ITEM_Y above it.',
    box: [-34, -84, 34, 10],
    states: { idle: { dur: 2.5, loop: true, frames: 8 }, empty: { dur: 2.5, loop: true, frames: 1 } },
    draw(c, s) {
      pedestalBody(c, s.time ?? s.t, s.state === 'empty');
      if (s.state === 'idle' && s.item && ART.byId[s.item]) { const it = ART.byId[s.item]; ART.draw(c, it, ART.makeState(it, Object.keys(it.states)[0], s.time ?? s.t), 0, -60 + Math.sin((s.time ?? s.t) * 2.2) * 2.5, 0.85); }
    },
  });
  reg({
    id: 'prop.shop_pedestal', name: 'Shop Stand', role: 'Shop display with price tag (s.price). Items sit at y = ART.ROOMS.SHOP_ITEM_Y.',
    box: [-30, -44, 30, 20],
    states: { idle: { dur: 2, loop: true, frames: 4 }, cheap: { dur: 2, loop: true, frames: 1 }, pricey: { dur: 2, loop: true, frames: 1 } },
    draw(c, s) { shopPedestalBody(c, s.time ?? s.t, s.price ?? (s.state === 'cheap' ? 5 : s.state === 'pricey' ? 30 : 15)); },
  });
  reg({
    id: 'prop.hatch', name: 'Drop Hatch', role: 'Exit to the next floor (appears after the boss). Tile-sized floor hatch.',
    box: [-34, -60, 34, 8],
    states: { closed: { dur: 1.6, loop: true, frames: 1 }, opening: { dur: 0.9, loop: false, frames: 8 }, open: { dur: 1.6, loop: true, frames: 6 } },
    draw(c, s) { hatchBody(c, s.state, s.p, s.time ?? s.t); },
  });
  reg({
    id: 'prop.beam_portal', name: 'Extraction Beam', role: 'Appears when a boss dies: step in to leave the floor (alt exit).',
    box: [-56, -214, 56, 12],
    states: { idle: { dur: 2, loop: true, frames: 8 } },
    draw(c, s) { portalBody(c, s.time ?? s.t); },
  });
  reg({
    id: 'prop.wall_light', name: 'Wall Lights', role: 'Wall-mounted lamps (origin = mount). alarm = red rotating beacon for ambushes.',
    box: [-48, -48, 48, 48],
    states: { on: { dur: 1.2, loop: true, frames: 4 }, off: { dur: 1, loop: true, frames: 1 }, alarm: { dur: 1.6, loop: true, frames: 8 }, lantern: { dur: 1.2, loop: true, frames: 4 }, tech: { dur: 1.2, loop: true, frames: 4 } },
    draw(c, s) {
      if (s.context !== false) { D.fill(c, (c) => c.rect(-48, -48, 96, 96), faceTone(s.state === 'tech' ? 'reactor' : s.state === 'lantern' ? 'mines' : 'hangar', 'top')); }
      wallLightBody(c, s.state === 'lantern' || s.state === 'tech' ? 'on' : s.state, s.time ?? s.t, s.state === 'lantern' ? 'lantern' : s.state === 'tech' ? 'tech' : 0);
    },
  });

  /* ============================================================ SCENES */
  const findAsset = (prefs, cat, test) => {
    for (const id of prefs) if (ART.byId[id]) return ART.byId[id].id;
    const l = ART.assets.filter((a) => a.cat === cat && (!test || test(a)) && !/faces|turnaround|portrait/.test(a.id));
    return l.length ? l[0].id : null;
  };
  const pickState = (id, prefs) => { const a = ART.byId[id]; if (!a) return null; for (const p of prefs) if (a.states[p]) return p; return Object.keys(a.states)[0]; };
  function actors(list) {
    // list: [{kind:'hero'|'enemy'|'boss'|'item'|'pickup', prefs, tx, ty, state, dir, ...}]
    const out = [];
    const used = new Set();
    list.forEach((e) => {
      let id = null;
      if (e.kind === 'hero') id = ART.byId['hero.ranger'] ? 'hero.ranger' : null;
      else {
        const cat = { enemy: 'enemies', boss: 'bosses', item: 'items', pickup: 'pickups' }[e.kind];
        const prefs = (e.prefs || []).filter((p) => !used.has(p));
        id = findAsset(prefs, cat, (a) => !used.has(a.id) && (!e.test || e.test(a)));
      }
      if (!id) return;
      if (e.kind === 'enemy') used.add(id);
      out.push(Object.assign({}, e, { id, state: pickState(id, e.states || ['idle']) }));
    });
    return out;
  }
  const O = (id, tx, ty, extra = {}) => Object.assign({ id, tx, ty }, extra);

  function sceneFn(theme, cfg) {
    return (c, s) => {
      const t = s.time ?? s.t ?? 0;
      const objs = cfg.objects(t).concat(actors(cfg.actors ? cfg.actors(t) : []));
      drawRoom(c, theme, { t, doors: cfg.doors, state: cfg.state || 'closed', doorStates: cfg.doorStates, seed: cfg.seed, objects: objs, decals: cfg.decals, alarm: cfg.alarm });
    };
  }

  const HERO_SHOOT = (dir, tx, ty) => ({ kind: 'hero', tx, ty, states: ['walk_shoot', 'shoot'], dir, fx: true, extra: { aim: 'up' } });
  const ENEMY_PREFS = ['enemy.shambler', 'enemy.husk_trooper', 'enemy.gloop', 'enemy.buzzlet', 'enemy.spitter', 'enemy.larva', 'enemy.skitter', 'enemy.polyp', 'enemy.leaper', 'enemy.broodsac'];

  ART.scene({
    id: 'scene.hangar', name: 'Room · Hangar Deck', w: RW, h: RH,
    draw: sceneFn('hangar', {
      seed: 11, doors: { top: 'normal', left: 'normal', right: 'locked_keycard', bottom: 'normal' }, state: 'closed',
      objects: () => [
        O('obstacle.supply_crate', 1, 1), O('obstacle.supply_crate', 2, 1, { variant: 1 }), O('obstacle.supply_crate', 1, 2, { variant: 2 }),
        O('obstacle.supply_crate', 11, 5), O('obstacle.supply_crate', 10, 5, { variant: 1 }), O('obstacle.heavy_crate', 11, 4),
        O('obstacle.explosive_canister', 9, 1), O('obstacle.barrel', 10, 1), O('obstacle.barrel', 3, 5, { state: 'toxic', variant: 1 }),
        O('trap.spikes', 6, 3, { state: 'cycle' }), O('obstacle.metal_block', 2, 5),
      ],
      actors: () => [HERO_SHOOT('right', 6, 5), { kind: 'enemy', prefs: ENEMY_PREFS, tx: 4, ty: 2, states: ['move', 'walk', 'idle'], dir: 'down' }, { kind: 'enemy', prefs: ENEMY_PREFS, tx: 8, ty: 2, states: ['idle', 'move'], dir: 'left' }, { kind: 'enemy', prefs: ['enemy.buzzlet', 'enemy.stinger'], tx: 7, ty: 1, states: ['idle', 'move'] }],
    }),
  });
  ART.scene({
    id: 'scene.mines', name: 'Room · Mining Shafts', w: RW, h: RH,
    draw: sceneFn('mines', {
      seed: 23, doors: { top: 'normal', left: 'secret_crack', right: 'normal', bottom: 'normal' }, state: 'open', doorStates: { left: 'closed' },
      objects: () => [
        O('obstacle.rubble', 1, 1, { variant: 1 }), O('obstacle.rubble', 2, 1, { variant: 1 }), O('obstacle.rubble', 1, 2), O('obstacle.rubble', 10, 1, { variant: 1 }), O('obstacle.rubble', 11, 1),
        O('obstacle.pit', 5, 2, { extra: { join: { r: true, b: true } } }), O('obstacle.pit', 6, 2, { extra: { join: { l: true, r: true, b: true } } }), O('obstacle.pit', 7, 2, { extra: { join: { l: true, b: true } } }),
        O('obstacle.pit', 5, 3, { extra: { join: { t: true, r: true } } }), O('obstacle.pit', 6, 3, { extra: { join: { t: true, l: true, r: true } } }), O('obstacle.pit', 7, 3, { extra: { join: { t: true, l: true } } }),
        O('obstacle.plasma_vent', 2, 5, { state: 'lit' }), O('obstacle.plasma_vent', 10, 5, { state: 'lit', t0: 0.3 }), O('obstacle.supply_crate', 11, 5, { variant: 2 }), O('obstacle.metal_block', 1, 5),
      ],
      actors: () => [{ kind: 'hero', tx: 6, ty: 5, states: ['walk'], dir: 'up' }, { kind: 'enemy', prefs: ['enemy.leaper', 'enemy.larva', 'enemy.skitter'], tx: 3, ty: 3, states: ['move', 'idle'], dir: 'right' }, { kind: 'enemy', prefs: ['enemy.skitter', 'enemy.larva', 'enemy.leaper'], tx: 9, ty: 3, states: ['move', 'idle'], dir: 'left' }],
    }),
  });
  ART.scene({
    id: 'scene.reactor', name: 'Room · Reactor Core', w: RW, h: RH,
    draw: sceneFn('reactor', {
      seed: 5, doors: { top: 'challenge', left: 'normal', right: 'normal', bottom: 'normal' }, state: 'closed', alarm: false,
      objects: (t) => [
        O('obstacle.metal_block', 2, 2), O('obstacle.metal_block', 10, 2), O('obstacle.metal_block', 2, 4), O('obstacle.metal_block', 10, 4),
        O('trap.electric_grate', 5, 3, { state: 'on' }), O('trap.electric_grate', 7, 3, { state: 'on' }),
        O('trap.wall_turret', 0, 0, { x: 288, y: 64, state: 'fire', extra: { context: false } }), O('trap.wall_turret', 0, 0, { x: 672, y: 64, state: 'idle', extra: { context: false } }),
        O('obstacle.plasma_vent', 6, 1, { state: 'hostile' }), O('obstacle.heavy_crate', 0, 6), O('obstacle.heavy_crate', 12, 6),
        O('trap.laser_tripwire', 0, 0, { x: FL.x0 + 6.5 * T, y: FL.y0 + 5 * T + 20, state: 'on' }),
      ],
      actors: () => [HERO_SHOOT('left', 6, 6), { kind: 'enemy', prefs: ['enemy.polyp', 'enemy.shellback', 'enemy.spitter'], tx: 4, ty: 1, states: ['attack', 'idle'] }, { kind: 'enemy', prefs: ['enemy.shellback', 'enemy.polyp', 'enemy.volatile'], tx: 8, ty: 1, states: ['idle', 'attack'] }],
    }),
  });
  ART.scene({
    id: 'scene.hive', name: 'Room · The Hive', w: RW, h: RH,
    draw: sceneFn('hive', {
      seed: 31, doors: { top: 'normal', left: 'normal', right: 'normal', bottom: 'normal' }, state: 'closed',
      decals: [{ name: 'creep', x: 160, y: 120 }, { name: 'creep', x: 640, y: 320 }, { name: 'veins', x: 420, y: 200 }],
      objects: () => [
        O('obstacle.egg_cluster', 1, 1), O('obstacle.egg_cluster', 2, 1, { state: 'stage1' }), O('obstacle.egg_cluster', 11, 1, { state: 'stage2' }), O('obstacle.egg_cluster', 11, 5),
        O('obstacle.egg_cluster', 1, 5, { state: 'stage3' }), O('obstacle.pit', 9, 3), O('obstacle.pit', 3, 3, { variant: 1 }),
      ],
      actors: () => [{ kind: 'hero', tx: 6, ty: 4, states: ['walk_shoot', 'shoot'], dir: 'down', fx: true, extra: { aim: 'up' } }, { kind: 'enemy', prefs: ['enemy.broodsac', 'enemy.gloop', 'enemy.spitter'], tx: 6, ty: 1, states: ['idle', 'move'] }, { kind: 'enemy', prefs: ['enemy.buzzlet', 'enemy.stinger', 'enemy.volatile'], tx: 4, ty: 2, states: ['idle', 'move'] }, { kind: 'enemy', prefs: ['enemy.stinger', 'enemy.buzzlet', 'enemy.volatile'], tx: 8, ty: 2, states: ['idle', 'move'] }],
    }),
  });
  ART.scene({
    id: 'scene.treasure', name: 'Treasure Room', w: RW, h: RH,
    draw: (c, s) => {
      const t = s.time ?? s.t ?? 0;
      const it = findAsset(['item.overclock', 'item.tri_barrel', 'item.seeker', 'item.plasma_lance'], 'items');
      const objs = [O('prop.item_pedestal', 6, 3, { extra: { item: it } }), O('obstacle.metal_block', 4, 2), O('obstacle.metal_block', 8, 2), O('obstacle.metal_block', 4, 4), O('obstacle.metal_block', 8, 4)];
      objs.push(...actors([{ kind: 'hero', tx: 6, ty: 6, states: ['idle'], dir: 'up' }]));
      drawRoom(c, 'hangar', { t, seed: 3, doors: { bottom: 'treasure' }, state: 'open', objects: objs, decals: [{ name: 'markings', x: 416, y: 224 }] });
    },
  });
  ART.scene({
    id: 'scene.shop', name: 'Quartermaster Shop', w: RW, h: RH,
    draw: (c, s) => {
      const t = s.time ?? s.t ?? 0;
      const objs = [];
      const wares = [
        [findAsset(['item.hollow_point', 'item.servo_boots', 'item.overclock'], 'items'), 15, 0.8],
        [findAsset(['pickup.health', 'pickup.med_cell', 'pickup.health_full'], 'pickups', (a) => /health|med|heart/.test(a.id)), 3, 1.1],
        [findAsset(['pickup.grenade', 'pickup.grenade_1'], 'pickups', (a) => /grenade|bomb/.test(a.id)), 5, 1.1],
        [findAsset(['pickup.keycard'], 'pickups', (a) => /key/.test(a.id)), 5, 1.1],
        [findAsset(['item.reroll_cube', 'item.emp', 'item.stim'], 'items', (a) => /reroll|emp|stim|beacon/.test(a.id)), 30, 0.8],
      ];
      wares.forEach(([id, price, sc], i) => {
        const tx = 2 + i * 2, [x, y] = tileXY(tx, 3);
        objs.push(O('prop.shop_pedestal', tx, 3, { extra: { price } }));
        if (id) objs.push({ id, x, y: y - 40 + Math.sin(t * 2 + i) * 1.5, z: 1, scale: sc });
      });
      objs.push(O('obstacle.supply_crate', 1, 1), O('obstacle.supply_crate', 11, 1, { variant: 1 }), O('obstacle.barrel', 12, 1), O('obstacle.barrel', 0, 1));
      objs.push(...actors([{ kind: 'hero', tx: 6, ty: 5, states: ['idle'], dir: 'up' }]));
      drawRoom(c, 'reactor', { t, seed: 9, doors: { bottom: 'shop' }, state: 'open', objects: objs, decals: false });
    },
  });
  ART.scene({
    id: 'scene.boss', name: 'Boss Arena', w: RW, h: RH,
    draw: (c, s) => {
      const t = s.time ?? s.t ?? 0;
      const b = findAsset(['boss.gorger', 'boss.brood_queen', 'boss.hive_matriarch', 'boss.overseer', 'boss.warden'], 'bosses');
      const objs = [O('obstacle.egg_cluster', 0, 0), O('obstacle.egg_cluster', 12, 0, { state: 'stage1' }), O('obstacle.egg_cluster', 0, 6, { state: 'stage2' }), O('obstacle.egg_cluster', 12, 6)];
      if (b) { const bs = pickState(b, ['idle', 'move']); objs.push({ id: b, x: 480, y: 270, state: bs }); }
      objs.push(...actors([HERO_SHOOT('down', 6, 6)]));
      drawRoom(c, 'hive', { t, seed: 41, doors: { bottom: 'boss' }, state: 'closed', objects: objs, decals: [{ name: 'creep', x: 380, y: 170 }, { name: 'veins', x: 150, y: 300 }, { name: 'creep', x: 680, y: 120 }] });
    },
  });
  ART.scene({
    id: 'scene.boss_cleared', name: 'Boss Arena · Cleared', w: RW, h: RH,
    draw: (c, s) => {
      const t = s.time ?? s.t ?? 0;
      const it = findAsset(['item.charge_beam', 'item.plasma_lance', 'item.rocket_pod', 'item.overclock'], 'items');
      const objs = [O('prop.hatch', 6, 1, { state: 'open' }), O('prop.beam_portal', 9, 3), O('prop.item_pedestal', 6, 3, { extra: { item: it } }),
        O('obstacle.egg_cluster', 0, 0, { state: 'stage3' }), O('obstacle.egg_cluster', 12, 0, { state: 'stage3' }), O('obstacle.egg_cluster', 0, 6, { state: 'stage2' }), O('obstacle.egg_cluster', 12, 6, { state: 'stage3' })];
      objs.push(...actors([{ kind: 'hero', tx: 6, ty: 5, states: ['victory', 'idle'], dir: 'down' }]));
      drawRoom(c, 'hive', { t, seed: 41, doors: { bottom: 'boss' }, state: 'open', objects: objs, decals: [{ name: 'creep', x: 380, y: 170 }, { name: 'veins', x: 150, y: 300 }] });
    },
  });
})();
