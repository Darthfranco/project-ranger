/* =====================================================================
   UPGRADES — pedestal icons (passive / active) + familiars.
   Icons are built from the hero's kit: olive / teal / charcoal / cream /
   gold, cel-shaded with D.solid, ink outlines. Hero energy = gold.
   Origin (0,0) = icon center. Icons live inside ~54x54.
   Every icon idles with a hover bob + a diagonal glint sweep.
   Def fields: kind ('passive'|'active'|'familiar'), effect (banner text).
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const WL = (ART.HERO && ART.HERO.withLight) || ((r, a, b, fn) => fn());
  const S = D.solid;
  const rotd = (c, x, y, a, fn) => { c.save(); c.translate(x, y); c.rotate(a); WL(a, 1, 1, () => fn(c)); c.restore(); };

  /* ---------- local ramps (item materials) ---------- */
  const R = {
    silver: { dd: '#4a4f5a', d: '#7f8796', b: '#c3cad6', l: '#eef2f7', ll: '#ffffff' },
    ice:    { dd: '#1f4a6e', d: '#4f8fbf', b: '#9fd8f5', l: '#d9f4ff', ll: '#ffffff' },
    nebula: { dd: '#1f1040', d: '#3b1f6e', b: '#6a3fb0', l: '#9a74e0', ll: '#c9b2ff' },
    flame:  { d: '#d2451a', b: '#ff8a2a', l: '#ffd35a', ll: '#fff6d0' },
    fur:    { dd: '#6e3a14', d: '#b5682c', b: '#e89a52', l: '#f8c48a', ll: '#fff0dc' },
    pink:   { d: '#c46a86', b: '#f2a1b8', l: '#ffd0dc' },
    hazard: { d: '#b88a1a', b: '#f2c230', l: '#ffe07a' },
    glass:  'rgba(190,235,255,0.22)',
  };
  const ink = P.ink;

  /* ---------- glint sweep (renders icon to a buffer, sweeps a band) ---------- */
  let gbuf = null, gctx = null;
  function sweep(c, box, fn, sp) {
    if (!(sp > 0 && sp < 1) || typeof document === 'undefined') { fn(c); return; }
    const m = c.getTransform(); const k = Math.max(0.25, Math.hypot(m.a, m.b));
    const [x0, y0, x1, y1] = box; const W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
    if (!gbuf) { gbuf = document.createElement('canvas'); gctx = gbuf.getContext('2d'); }
    if (gbuf.width < W || gbuf.height < H) { gbuf.width = Math.max(gbuf.width, W); gbuf.height = Math.max(gbuf.height, H); }
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.clearRect(0, 0, W, H);
    gctx.globalCompositeOperation = 'source-over'; gctx.globalAlpha = 1;
    gctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    fn(gctx);
    gctx.globalCompositeOperation = 'source-atop';
    const v = A.lerp(-48, 48, sp);
    const g = gctx.createLinearGradient(v - 7, v - 7, v + 7, v + 7);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,252,236,0.62)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = g; gctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    gctx.globalCompositeOperation = 'source-over';
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(gbuf, 0, 0, W, H, x0, y0, W / k, H / k);
  }

  /* ---------- shared parts ---------- */
  // cartridge pointing +x, base at x=0
  function cartridge(c, L, r, o = {}) {
    const caseR = o.caseR || P.gold, tipR = o.tipR || P.charcoal, cl = L * (o.caseFrac || 0.58);
    const tip = (c) => { c.moveTo(cl - 1, -r * 0.92); c.quadraticCurveTo(cl + (L - cl) * 0.78, -r * 0.92, L, 0); c.quadraticCurveTo(cl + (L - cl) * 0.78, r * 0.92, cl - 1, r * 0.92); c.closePath(); };
    S(c, tip, tipR, { k: 1.4, h: 0.8, lw: 2.2, decal: o.tipDecal });
    S(c, (c) => D.rr(c, 0, -r, cl, r * 2, 1.4), caseR, { k: 1.6, h: 0.9, lw: 2.2,
      decal: (c) => { if (o.band) { c.beginPath(); c.fillStyle = o.band; D.rr(c, cl * 0.5, -r, cl * 0.16, r * 2, 0); c.fill(); } c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.35)'; D.rr(c, 2, -r * 0.72, cl - 4, r * 0.3, 0.6); c.fill(); } });
    S(c, (c) => D.rr(c, -2.2, -r - 1, 3.4, r * 2 + 2, 1), caseR, { k: 1, h: 0.5, lw: 2 });
  }
  function frag(c, x, y, r, o = {}) {
    // frag grenade (olive) with cream band, charcoal fuse, gold pin ring
    S(c, (c) => D.rr(c, x - r * 0.18, y - r * 1.38, r * 0.7, r * 0.5, 1), P.charcoal, { k: 0.8, h: 0, lw: 1.8 });
    S(c, (c) => D.rpoly(c, [x + r * 0.3, y - r * 1.25, x + r * 0.95, y - r * 0.9, x + r * 0.85, y - r * 0.2, x + r * 0.55, y - r * 0.75], 1), P.charcoal, { k: 0.8, h: 0, lw: 1.6 });
    c.beginPath(); D.circ(c, x - r * 0.45, y - r * 1.25, r * 0.32); c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 0.9; c.strokeStyle = P.gold.l; c.stroke();
    S(c, (c) => D.circ(c, x, y, r), o.body || P.olive, { k: Math.max(1.4, r * 0.18), h: 0.9, lw: o.lw || 2.2,
      decal: (c) => {
        c.strokeStyle = (o.body || P.olive).d; c.lineWidth = Math.max(0.8, r * 0.09);
        for (const dx of [-0.4, 0.15]) { c.beginPath(); c.moveTo(x + dx * r, y - r); c.lineTo(x + dx * r, y + r); c.stroke(); }
        c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, x - r, y + r * 0.05, r * 2, r * 0.3, 0.5); c.fill();
      } });
  }
  function bolt(c, x1, y1, x2, y2, seed, n, col, w = 2.2) {
    const pts = [[x1, y1]]; const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 1; i < n; i++) { const q = i / n, o = (A.hash(seed + i * 9.1) - 0.5) * L * 0.32; pts.push([x1 + dx * q + nx * o, y1 + dy * q + ny * o]); }
    pts.push([x2, y2]);
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = `rgba(${P.plasma.rgb},0.5)`; c.lineWidth = w * 2.6; c.stroke();
    c.strokeStyle = col || P.plasma.b; c.lineWidth = w; c.stroke();
    c.strokeStyle = P.plasma.core; c.lineWidth = w * 0.4; c.stroke();
    c.restore();
  }
  function flame(c, x, y, L, W, t, ang = -PI / 2, seed = 0) {
    c.save(); c.translate(x, y); c.rotate(ang + PI / 2);
    const f = 0.85 + 0.15 * Math.sin(t * 22 + seed) + 0.08 * Math.sin(t * 37 + seed * 2);
    const l = L * f, wob = Math.sin(t * 15 + seed) * W * 0.25;
    const path = (k) => { c.beginPath(); c.moveTo(-W * k, 0); c.bezierCurveTo(-W * k, -l * 0.45 * k, wob - W * 0.3 * k, -l * 0.7 * k, wob, -l * k); c.bezierCurveTo(wob + W * 0.3 * k, -l * 0.7 * k, W * k, -l * 0.45 * k, W * k, 0); c.quadraticCurveTo(0, W * 0.9 * k, -W * k, 0); c.closePath(); };
    D.glow(c, 0, -l * 0.35, L * 1.1, '255,140,50', 0.8);
    path(1); c.fillStyle = R.flame.d; c.fill(); c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke();
    path(0.72); c.fillStyle = R.flame.b; c.fill();
    path(0.45); c.fillStyle = R.flame.l; c.fill();
    c.restore();
  }
  function screw(c, x, y, r = 1.4) { c.beginPath(); D.circ(c, x, y, r); c.fillStyle = P.charcoal.d; c.fill(); c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.45); c.fillStyle = P.charcoal.l; c.fill(); }
  function bubbles(c, x, y, w, h, t, n, col, seed = 1) {
    for (let i = 0; i < n; i++) {
      const q = (t * (0.5 + A.hash(seed + i) * 0.4) + A.hash(seed + i * 3)) % 1;
      const bx = x + (A.hash(seed + i * 7) - 0.5) * w + Math.sin(q * 9 + i) * 1.2, by = y - q * h, r = 1 + A.hash(seed + i * 5) * 1.6;
      c.save(); c.globalAlpha *= A.bump(q); c.beginPath(); D.circ(c, bx, by, r); c.fillStyle = col; c.fill(); c.lineWidth = 0.8; c.strokeStyle = ink; c.stroke(); c.restore();
    }
  }
  function heartPath(c, x, y, s) {
    c.moveTo(x, y + s * 0.78);
    c.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.62, y - s * 1.0, x, y - s * 0.38);
    c.bezierCurveTo(x + s * 0.62, y - s * 1.0, x + s * 1.25, y - s * 0.05, x, y + s * 0.78);
    c.closePath();
  }
  function hexPath(c, x, y, r, rot = 0) { const pts = []; for (let i = 0; i < 6; i++) { const a = rot + (i / 6) * TAU; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } D.poly(c, pts); }
  function speedLines(c, x, y, n, len, gap, col = P.cream.b, a = 0.9) {
    c.save(); c.globalAlpha *= a; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const yy = y + (i - (n - 1) / 2) * gap, l = len * (i % 2 ? 0.65 : 1); c.beginPath(); c.moveTo(x, yy); c.lineTo(x - l, yy); c.lineWidth = 3.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = col; c.stroke(); }
    c.restore();
  }
  function trail(c, pts, col = P.heroShot.b, dash = [4, 4], w = 2.4) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash);
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = ink; c.lineWidth = w + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.restore();
  }
  function reticle(c, x, y, r, col = P.heroShot.b, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    const ring = () => { c.beginPath(); D.circ(c, 0, 0, r); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35); } };
    ring(); c.lineCap = 'round'; c.lineWidth = 4.2; c.strokeStyle = ink; c.stroke(); ring(); c.lineWidth = 2.2; c.strokeStyle = col; c.stroke();
    c.beginPath(); D.circ(c, 0, 0, 1.8); c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = ink; c.stroke();
    c.restore();
  }

  /* =================================================================
     ICONS — each fn(c, s) draws around (0,0) within ~±27
     ================================================================= */
  const I = {};

  /* ---------------- STAT ---------------- */
  I.overclock = (c, s) => {
    const t = s.t;
    D.glow(c, 0, 0, 34, '255,110,40', 0.45 + 0.25 * Math.sin(t * 5));
    for (let i = 0; i < 4; i++) {
      const o = -10.5 + i * 7;
      for (const [x, y, w, h] of [[o - 1.7, -24, 3.4, 9], [o - 1.7, 15, 3.4, 9], [-24, o - 1.7, 9, 3.4], [15, o - 1.7, 9, 3.4]])
        S(c, (c) => D.rr(c, x, y, w, h, 1.1), P.gold, { k: 0.9, h: 0, lw: 1.7 });
    }
    S(c, (c) => D.rr(c, -17.5, -17.5, 35, 35, 4.5), P.charcoal, { k: 2.4, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.circ(c, -12.6, -12.6, 1.7); c.fill(); } });
    S(c, (c) => D.rr(c, -11.8, -11.8, 23.6, 23.6, 3), P.teal, { k: 1.6, lw: 2,
      decal: (c) => { c.strokeStyle = P.teal.d; c.lineWidth = 1.2; for (const a of [0, 1, 2, 3]) { c.save(); c.rotate(a * PI / 2); c.beginPath(); c.moveTo(-4, -11.8); c.lineTo(-4, -9); c.lineTo(-1, -9); c.moveTo(4, -11.8); c.lineTo(4, -8.6); c.stroke(); c.restore(); } } });
    S(c, (c) => D.rr(c, -7.6, -7.6, 15.2, 15.2, 2.6), P.gold, { k: 1.8, lw: 2,
      decal: (c) => { c.beginPath(); c.fillStyle = ink; D.poly(c, [2, -6.2, -4, 0.9, -0.2, 0.9, -2, 6.2, 4, -0.9, 0.2, -0.9]); c.fill(); } });
    const hot = 0.5 + 0.5 * Math.sin(t * 5);
    D.glow(c, 0, 0, 12, '255,90,40', 0.5 * hot);
    // heat shimmer
    for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1, x = -8 + i * 8; c.save(); c.globalAlpha = 0.7 * (1 - q); c.beginPath(); c.moveTo(x, -20 - q * 12); c.quadraticCurveTo(x + 3, -24 - q * 12, x, -28 - q * 12); c.lineWidth = 1.6; c.strokeStyle = '#ff8a2a'; c.stroke(); c.restore(); }
  };

  I.hollow_point = (c, s) => {
    // magazine behind
    rotd(c, -5, 0, -0.32, (c) => {
      S(c, (c) => D.rpoly(c, [-11, -19, 11, -19, 12.5, 16, -10, 16], [2, 2, 3, 3]), P.olive, { decal: (c) => { c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -9, -4, 20, 2.2, 0); c.fill(); D.rr(c, -9, 3, 20, 2.2, 0); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, 3, -13, 3.2, 9, 1); c.fill(); } });
      S(c, (c) => D.rr(c, -12.5, 14, 26.5, 6, 2), P.charcoal, { k: 1.4, lw: 2 });
    });
    // big hollow-point round in front
    rotd(c, -8, 16, -0.95, (c) => {
      cartridge(c, 34, 6.2, {
        tipR: R.silver, band: P.olive.b, caseFrac: 0.55,
        tipDecal: (c) => { c.beginPath(); c.fillStyle = ink; D.ell(c, 33.2, 0, 1.6, 3.2); c.fill(); c.strokeStyle = R.silver.d; c.lineWidth = 1; c.beginPath(); c.moveTo(25, -4.5); c.lineTo(31.5, -1.6); c.moveTo(25, 4.5); c.lineTo(31.5, 1.6); c.stroke(); },
      });
    });
  };

  I.servo_boots = (c, s) => {
    const t = s.t;
    speedLines(c, -15, 4, 3, 10 + 2 * Math.sin(t * 6), 6.5);
    D.glow(c, -13, 13, 12, P.heroShot.rgb, 0.7 + 0.2 * Math.sin(t * 14));
    S(c, (c) => D.rr(c, -15.5, 8, 5, 8, 1.4), P.charcoal, { k: 1, h: 0, lw: 2 });
    S(c, (c) => D.rpoly(c, [-9, -22, 7, -22, 8, -4, -10, -4], [3, 3, 2, 2]), P.teal, { k: 2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.teal.d; D.rr(c, -9, -12, 18, 2.2, 0); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -6, -19, 3, 6, 1); c.fill(); } });
    S(c, (c) => D.rpoly(c, [-12, -7, 6, -7, 21, 2, 21, 15, -12, 15], [3, 4, 4, 3, 3]), P.olive, {
      decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, 12, 4, 9, 4.4, 1.6); c.fill(); c.beginPath(); c.fillStyle = P.charcoal.b; D.rr(c, -12, 11, 34, 4, 0); c.fill(); } });
    D.line(c, -12, 11, 21, 11, ink, 1.3);
    // gold piston
    S(c, (c) => D.capsule(c, -11, -16, -11, -2, 2.4), P.gold, { k: 1, h: 0.6, lw: 1.8 });
    screw(c, -11, -16); screw(c, -11, -2);
  };

  I.long_barrel = (c) => {
    c.save(); c.scale(1.12, 1.12);
    rotd(c, 0, 0, -0.72, (c) => {
      S(c, (c) => D.rr(c, -28, -4.6, 11, 9.2, 2), P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -25, -4.6, 2, 9.2, 0.6); c.fill(); } });
      S(c, (c) => D.rr(c, 4, -2.6, 18, 5.2, 1.4), P.charcoal, { k: 1.2, h: 0.6, lw: 2.2 });
      S(c, (c) => D.rr(c, -18, -5, 23, 10, 2), P.teal, { k: 1.8,
        decal: (c) => { c.beginPath(); c.fillStyle = ink; for (let i = 0; i < 4; i++) D.rr(c, -14 + i * 4.6, -2.4, 1.6, 4.8, 0.8); c.fill(); } });
      S(c, (c) => D.rr(c, 20, -4.6, 8.5, 9.2, 1.8), P.charcoal, { k: 1.2, decal: (c) => { c.beginPath(); c.fillStyle = ink; D.rr(c, 22.6, -4.6, 1.2, 9.2, 0.5); D.rr(c, 25.2, -4.6, 1.2, 9.2, 0.5); c.fill(); } });
      // gold sight ring
      c.beginPath(); D.ell(c, 8, -6.5, 3.6, 3.6); c.lineWidth = 4.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = P.gold.b; c.stroke();
      S(c, (c) => D.rr(c, 7, -4.6, 2, 3, 0.6), P.gold, { k: 0.5, h: 0, lw: 1.2 });
    });
    D.orb(c, 22, -19, 2.6, P.heroShot, 0.9);
    c.restore();
  };

  I.ration = (c, s) => {
    rotd(c, 0, 1, -0.1, (c) => {
      const pouch = (c) => {
        c.moveTo(-15, -15);
        for (let i = 0; i <= 10; i++) c.lineTo(-15 + i * 3, -18 + (i % 2) * 3);
        c.lineTo(15, -15); c.quadraticCurveTo(17, 4, 14, 19); c.quadraticCurveTo(0, 22, -14, 19); c.quadraticCurveTo(-17, 4, -15, -15); c.closePath();
      };
      S(c, pouch, P.olive, { k: 2.6,
        decal: (c) => { c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -16, -13, 32, 1.8, 0); c.fill(); } });
      S(c, (c) => D.rr(c, -10, -7, 20, 19, 2.6), P.cream, { k: 1.4, lw: 2,
        decal: (c) => { c.beginPath(); heartPath(c, 0, 2, 7.2); c.fillStyle = P.health.b; c.fill(); c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke();
          c.beginPath(); c.fillStyle = P.health.ll; D.ell(c, -2.6, -0.6, 1.6, 1.1, -0.5); c.fill();
          c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -7, 9, 14, 1.4, 0.6); c.fill(); } });
    });
  };

  I.nebula_fizz = (c, s) => {
    const t = s.t;
    bubbles(c, 2, -18, 12, 14, t, 5, P.cream.l, 4);
    rotd(c, 0, 2, 0.12, (c) => {
      S(c, (c) => D.rr(c, -12.5, -16, 25, 34, [3, 3, 6, 6]), R.nebula, { k: 2.6,
        decal: (c) => {
          c.beginPath(); c.fillStyle = 'rgba(255,90,170,0.55)'; D.radialBlob(c, -3, 2, 9, 6, 7, (i) => 0.8 + A.hash(i + 3) * 0.4); c.fill();
          c.fillStyle = 'rgba(90,225,255,0.45)'; c.beginPath(); D.radialBlob(c, 5, -5, 6, 4, 6, (i) => 0.8 + A.hash(i + 9) * 0.4); c.fill();
          for (let i = 0; i < 6; i++) D.star(c, -9 + A.hash(i) * 18, -12 + A.hash(i + 5) * 26, 1.2 + A.hash(i + 2) * 1.2, P.cream.l, 4, 0.35);
          // ringed planet logo
          c.beginPath(); D.circ(c, 0, 4, 4.6); c.fillStyle = P.gold.b; c.fill(); c.lineWidth = 1.4; c.strokeStyle = ink; c.stroke();
          c.beginPath(); D.ell(c, 0, 4, 8, 2.2, -0.35); c.lineWidth = 3.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = P.cream.l; c.stroke();
          c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.3)'; D.rr(c, -10, -14, 3, 28, 1.5); c.fill();
        } });
      S(c, (c) => D.ell(c, 0, -16, 12.5, 4), R.silver, { k: 1.2, h: 0.6, lw: 2.2 });
      S(c, (c) => D.rr(c, -3.4, -18.6, 8, 3.6, 1.6), R.silver, { k: 0.8, h: 0, lw: 1.6, decal: (c) => { c.beginPath(); c.fillStyle = ink; D.circ(c, 2.6, -16.8, 0.9); c.fill(); } });
    });
  };

  I.mutagen = (c, s) => {
    const t = s.t;
    D.glow(c, 0, 6, 24, P.acid.rgb, 0.55 + 0.2 * Math.sin(t * 3));
    const tube = (c) => D.rr(c, -10, -12, 20, 34, [3, 3, 10, 10]);
    // liquid
    D.clipTo(c, tube, (c) => {
      c.fillStyle = P.bile.d; c.fillRect(-12, -2, 24, 26);
      c.beginPath(); c.moveTo(-12, -2); for (let x = -12; x <= 12; x += 2) c.lineTo(x, -3 + Math.sin(x * 0.5 + t * 4) * 1.1); c.lineTo(12, 24); c.lineTo(-12, 24); c.closePath(); c.fillStyle = P.acid.b; c.fill();
      c.fillStyle = P.bile.b; c.fillRect(-12, 10, 24, 14);
      // floating alien cell (eye)
      const ey = 7 + Math.sin(t * 2) * 1.5;
      c.beginPath(); D.circ(c, 0, ey, 4.6); c.fillStyle = P.flesh.b; c.fill(); c.lineWidth = 1.4; c.strokeStyle = ink; c.stroke();
      c.beginPath(); D.circ(c, 0.6, ey + 0.4, 2.2); c.fillStyle = P.acid.l; c.fill();
      c.beginPath(); D.ell(c, 0.8, ey + 0.5, 0.9, 1.8); c.fillStyle = ink; c.fill();
      bubbles(c, 0, 18, 14, 20, t, 5, P.acid.l, 11);
      c.fillStyle = R.glass; c.fillRect(-12, -14, 24, 12);
    });
    c.beginPath(); tube(c); D.ink(c, D.LW);
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); D.rr(c, -7, -9, 2.6, 24, 1.3); c.fill();
    S(c, (c) => D.rr(c, -12.5, -22, 25, 10, 2.4), P.charcoal, { k: 1.6,
      decal: (c) => { c.save(); c.beginPath(); c.rect(-12.5, -19, 25, 4.4); c.clip(); c.fillStyle = R.hazard.b; c.fillRect(-13, -19, 26, 4.4); c.beginPath(); c.fillStyle = ink; for (let i = -16; i < 16; i += 5) { c.beginPath(); c.moveTo(i, -14.6); c.lineTo(i + 2.5, -14.6); c.lineTo(i + 5, -19); c.lineTo(i + 2.5, -19); c.closePath(); c.fill(); } c.restore(); } });
  };

  I.heavy_plating = (c) => {
    const plate = (c) => D.rpoly(c, [-20, -18, 20, -18, 22, 3, 10, 20, -10, 20, -22, 3], [4, 4, 5, 5, 5, 5]);
    c.save(); c.translate(4, 4); S(c, plate, P.teal, { k: 2 }); c.restore();
    S(c, plate, P.olive, { k: 2.8,
      decal: (c) => {
        D.stripes(c, 11, -6, 18, 2.8, 2.2, 2, -1.0, P.cream.b);
        c.strokeStyle = P.cream.b; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-9, -4); c.lineTo(-4, 1.5); c.lineTo(1, -4); c.stroke();
        c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -22, -11, 44, 1.8, 0); c.fill();
      } });
    for (const [x, y] of [[-15, -13], [15, -13], [-16, 4], [16, 4], [0, 15]]) screw(c, x, y, 1.6);
  };

  I.lucky_chip = (c, s) => {
    const t = s.t;
    const sx = 0.82 + 0.18 * Math.cos(t * 1.6);
    c.save(); c.scale(sx, 1);
    S(c, (c) => D.circ(c, 0, 0, 20), P.cream, { k: 2.4,
      decal: (c) => { c.beginPath(); c.fillStyle = P.gold.d; for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); D.rr(c, -2.6, -20.5, 5.2, 6, 1); c.fill(); c.restore(); } } });
    S(c, (c) => D.circ(c, 0, 0, 13.4), P.teal, { k: 1.8, lw: 2,
      decal: (c) => {
        // four-leaf emblem
        c.fillStyle = P.gold.b;
        for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * PI / 2 + PI / 4); c.beginPath(); heartPath(c, 0, -5.6, 4.4); c.fill(); c.restore(); }
        c.fillStyle = P.gold.l; c.beginPath(); D.circ(c, 0, 0, 1.6); c.fill();
      } });
    c.save(); c.lineWidth = 1.3; c.strokeStyle = ink;
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * PI / 2 + PI / 4); c.beginPath(); heartPath(c, 0, -5.6, 4.4); c.stroke(); c.restore(); }
    c.restore();
    c.restore();
  };

  I.adrenal = (c, s) => {
    const t = s.t, beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 6), sc = 1 + 0.07 * beat;
    // hoses
    for (const sg of [-1, 1]) S(c, (c) => { c.moveTo(sg * 2.6, -20); c.quadraticCurveTo(sg * 9, -20, sg * 9, -12); c.lineTo(sg * 5.6, -11); c.quadraticCurveTo(sg * 5.6, -16.6, sg * 2.6, -16.6); c.closePath(); }, P.charcoal, { k: 0.8, h: 0.4, lw: 1.8 });
    c.save(); c.scale(sc, sc);
    D.glow(c, 0, 2, 26, '255,90,160', 0.35 + 0.4 * beat);
    S(c, (c) => D.radialBlob(c, 0, 2, 16, 14, 9, (i) => 0.86 + A.hash(i * 3 + 1) * 0.22), P.flesh, { k: 2.6,
      decal: (c) => {
        c.strokeStyle = P.flesh.d; c.lineWidth = 1.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-9, -2); c.quadraticCurveTo(-3, 2, -6, 9); c.moveTo(-4, 4); c.lineTo(1, 6); c.moveTo(7, -6); c.quadraticCurveTo(4, 2, 9, 7); c.stroke();
        for (const [x, y] of [[-6, -6], [6, 10], [10, -1]]) { c.beginPath(); c.fillStyle = P.acid.b; D.circ(c, x, y, 1.5); c.fill(); }
      } });
    c.restore();
    // clamp band
    S(c, (c) => D.rr(c, -17, -3, 34, 7, 2.6), P.charcoal, { k: 1.4, lw: 2.2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -3, -3, 6, 7, 0); c.fill(); } });
    S(c, (c) => D.rr(c, -3.4, -21, 6.8, 6, 1.6), P.gold, { k: 1, lw: 1.8 });
  };

  /* ---------------- SHOT MODS ---------------- */
  I.tri_barrel = (c, s) => {
    const t = s.t;
    [-0.52, 0, 0.52].forEach((a, i) => {
      rotd(c, 0, 12, -PI / 2 + a, (c) => {
        S(c, (c) => D.rr(c, 2, -5, 19, 10, 2.4), P.teal, { k: 1.6, lw: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = ink; D.rr(c, 8, -1.4, 8, 2.8, 1.2); c.fill(); } });
        S(c, (c) => D.rr(c, 19.5, -5.8, 7, 11.6, 2), P.charcoal, { k: 1, lw: 2.2 });
      });
      const mx = Math.cos(-PI / 2 + a) * 28.5, my = 12 + Math.sin(-PI / 2 + a) * 28.5;
      D.orb(c, mx, my, 2.6 + 0.5 * Math.sin(t * 6 + i), P.heroShot, 0.9);
    });
    S(c, (c) => D.rpoly(c, [-13, 6, 13, 6, 16, 20, -16, 20], [3, 3, 3, 3]), P.olive, { k: 2.2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -10, 12, 20, 2.6, 1); c.fill(); } });
    screw(c, -11, 17); screw(c, 11, 17);
  };

  I.quad_array = (c, s) => {
    const t = s.t;
    S(c, (c) => D.circ(c, 0, 0, 21), P.olive, { k: 2.8,
      decal: (c) => { D.stripes(c, 14, 10, 12, 2.4, 2, 2, -1.0, P.cream.b); } });
    S(c, (c) => D.circ(c, 0, 0, 15.5), P.teal, { k: 2, lw: 2.2 });
    for (const [x, y] of [[-6.6, -6.6], [6.6, -6.6], [-6.6, 6.6], [6.6, 6.6]]) {
      S(c, (c) => D.circ(c, x, y, 5.4), P.charcoal, { k: 1.2, lw: 2 });
      D.fill(c, (c) => D.circ(c, x + 0.3, y + 0.3, 2.8), ink);
      D.glow(c, x, y, 7, P.heroShot.rgb, 0.6 + 0.4 * Math.sin(t * 6 + x));
      D.fill(c, (c) => D.circ(c, x + 0.3, y + 0.3, 1.4), P.heroShot.b);
    }
  };

  I.seeker = (c, s) => {
    const t = s.t;
    trail(c, [[-22, 20], [-24, 6], [-18, -6], [-8, -12]], P.heroShot.b, [3.5, 3.5]);
    rotd(c, 2, -6, 0.42 + 0.06 * Math.sin(t * 3), (c) => {
      // fins
      S(c, (c) => D.poly(c, [-12, -5, -18, -11, -15, -3]), P.olive, { k: 1, lw: 2 });
      S(c, (c) => D.poly(c, [-12, 5, -18, 11, -15, 3]), P.olive, { k: 1, lw: 2 });
      S(c, (c) => D.rr(c, -15, -6, 16, 12, 3), P.teal, { k: 1.6, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -10, -6, 2.6, 12, 0); c.fill(); } });
      S(c, (c) => { c.moveTo(0, -6); c.quadraticCurveTo(15, -6, 17, 0); c.quadraticCurveTo(15, 6, 0, 6); c.closePath(); }, P.cream, { k: 1.4 });
      S(c, (c) => D.circ(c, 8.5, 0, 4.2), P.gold, { k: 1.2, lw: 2,
        decal: (c) => { c.beginPath(); c.fillStyle = ink; D.circ(c, 9.4, 0.4, 1.8); c.fill(); c.beginPath(); c.fillStyle = P.cream.l; D.circ(c, 7.6, -1.4, 1); c.fill(); } });
    });
    D.glow(c, 10, -2, 10, P.heroShot.rgb, 0.4 + 0.3 * Math.sin(t * 8));
    reticle(c, 15, 15, 6.4, P.heroShot.b, t * 0.6);
  };

  I.ricochet = (c, s) => {
    const t = s.t;
    // two wall plates
    S(c, (c) => D.rr(c, -26, -24, 6, 48, 2), P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = R.hazard.b; for (let y = -22; y < 24; y += 8) D.rr(c, -26, y, 6, 3.4, 0); c.fill(); } });
    S(c, (c) => D.rr(c, 20, -24, 6, 48, 2), P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = R.hazard.b; for (let y = -22; y < 24; y += 8) D.rr(c, 20, y, 6, 3.4, 0); c.fill(); } });
    const pts = [[-12, 22], [-19.5, 9], [19.5, -3], [-19.5, -15], [-4, -21]];
    trail(c, pts, P.heroShot.b, [4, 3.4], 2.2);
    for (const [x, y] of pts.slice(1, 4)) { D.star(c, x + (x < 0 ? 3 : -3), y, 4.6 + Math.sin(t * 8 + y) * 0.8, P.cream.l, 4, 0.3); }
    D.orb(c, -2, -21, 4.2, P.heroShot, 1);
  };

  I.piercer = (c, s) => {
    // plate with a hole
    S(c, (c) => D.rpoly(c, [-5, -22, 5, -19, 6, 20, -6, 22], 2), P.teal, { k: 1.8,
      decal: (c) => { c.strokeStyle = ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-1, -5); c.lineTo(-4, -12); c.moveTo(1, 4); c.lineTo(4, 11); c.moveTo(0, -4); c.lineTo(5, -9); c.stroke(); } });
    rotd(c, -26, 9, -0.35, (c) => {
      cartridge(c, 52, 4.4, { caseFrac: 0.34, tipR: P.charcoal, band: P.alarm.b });
    });
    // shards
    D.burst(5, 3, (i, a, b) => { const x = 8 + a * 12, y = -10 + b * 10; S(c, (c) => D.poly(c, [x, y, x + 3, y + 1, x + 1, y + 3]), P.teal, { k: 0.6, h: 0, lw: 1.2 }); });
  };

  I.plasma_lance = (c, s) => {
    const t = s.t;
    rotd(c, -6, 6, -0.45, (c) => {
      const w = 4.2 + Math.sin(t * 30) * 0.8;
      D.glow(c, 22, 0, 18, P.heroShot.rgb, 0.9);
      c.fillStyle = `rgba(${P.heroShot.rgb},0.45)`; c.beginPath(); D.rr(c, 6, -w - 2, 30, (w + 2) * 2, w + 2); c.fill();
      c.fillStyle = P.heroShot.b; c.beginPath(); D.rr(c, 6, -w, 30, w * 2, w); c.fill();
      c.fillStyle = P.heroShot.core; c.beginPath(); D.rr(c, 6, -w * 0.4, 30, w * 0.8, w * 0.4); c.fill();
      S(c, (c) => D.rr(c, -22, -7, 18, 14, 3), P.charcoal, { k: 1.6, decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -22, -7, 12, 5, 0); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -9, -7, 2.4, 14, 0); c.fill(); } });
      for (let i = 0; i < 3; i++) S(c, (c) => D.ell(c, -2 + i * 3.6, 0, 2.6, 8 - i * 0.6), P.teal, { k: 0.8, h: 0.5, lw: 2 });
      S(c, (c) => D.ell(c, 9, 0, 3, 6.4), P.gold, { k: 0.8, h: 0.6, lw: 2 });
    });
  };

  I.charge_coil = (c, s) => {
    const t = s.t, ch = 0.5 + 0.5 * Math.sin(t * 3);
    S(c, (c) => D.rpoly(c, [-15, 15, 15, 15, 17, 24, -17, 24], 2.6), P.olive, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -11, 18, 22, 2.4, 1); c.fill(); } });
    S(c, (c) => D.rr(c, -3.2, -12, 6.4, 28, 2), P.charcoal, { k: 1.2, lw: 2 });
    for (let i = 0; i < 6; i++) {
      const y = 11 - i * 4.4;
      S(c, (c) => D.ell(c, 0, y, 11 - i * 0.6, 2.8), P.gold, { k: 1, h: 0.6, lw: 1.9 });
    }
    D.glow(c, 0, -17, 18 + ch * 8, P.heroShot.rgb, 0.7 + 0.3 * ch);
    S(c, (c) => D.circ(c, 0, -17, 6.6), { d: P.heroShot.d, b: P.heroShot.b, l: P.heroShot.core }, { k: 1.4, lw: 2, decal: (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.8)'; D.circ(c, -2, -19, 1.8); c.fill(); } });
    const f = Math.floor(t * 10);
    if (A.hash(f) > 0.35) { c.save(); c.globalCompositeOperation = 'source-over'; bolt(c, -4, -18, -18, -8 + A.hash(f + 2) * 6, f, 4, P.heroShot.b, 1.4); c.restore(); }
    if (A.hash(f + 7) > 0.4) bolt(c, 4, -18, 18, -22 + A.hash(f + 3) * 6, f + 30, 4, P.heroShot.b, 1.4);
  };

  I.rocket_pod = (c, s) => {
    const t = s.t;
    for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1; c.save(); c.globalAlpha = 0.6 * A.bump(q); D.fill(c, (c) => D.circ(c, -16 - q * 8, 16 + q * 8, 3 + q * 4), '#6b6672'); c.restore(); }
    flame(c, -11, 11, 12, 4.2, t, PI * 0.75, 2);
    rotd(c, 0, 0, -PI / 4, (c) => {
      // fins
      S(c, (c) => D.poly(c, [-14, -5, -20, -11, -20, -3, -12, -1]), P.olive, { k: 1, lw: 2 });
      S(c, (c) => D.poly(c, [-14, 5, -20, 11, -20, 3, -12, 1]), P.olive, { k: 1, lw: 2 });
      S(c, (c) => D.rr(c, -17, -6.5, 22, 13, 3), P.cream, { k: 2, decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -10, -6.5, 3.6, 13, 0); c.fill(); c.beginPath(); c.fillStyle = ink; D.rr(c, -3, -6.5, 1.2, 13, 0); c.fill(); } });
      S(c, (c) => { c.moveTo(4, -6.5); c.quadraticCurveTo(20, -5.5, 23, 0); c.quadraticCurveTo(20, 5.5, 4, 6.5); c.closePath(); }, P.alarm, { k: 1.8 });
      S(c, (c) => D.rr(c, -20.5, -4.4, 4, 8.8, 1.2), P.charcoal, { k: 0.8, lw: 2 });
    });
  };

  I.orbital_uplink = (c, s) => {
    const t = s.t, a = Math.sin(t * 1.4) * 0.08;
    // beam to target
    const bq = 0.6 + 0.4 * Math.sin(t * 9);
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(-2, -4, -14, 18); g.addColorStop(0, `rgba(${P.heroShot.rgb},0.0)`); g.addColorStop(1, `rgba(${P.heroShot.rgb},${0.7 * bq})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-1, -4); c.lineTo(3, -2); c.lineTo(-10, 20); c.lineTo(-17, 17); c.closePath(); c.fill(); c.restore();
    reticle(c, -14, 18, 6.4, P.heroShot.b, -t * 0.8);
    rotd(c, 6, -8, -0.35 + a, (c) => {
      for (const sg of [-1, 1]) {
        S(c, (c) => D.rr(c, sg > 0 ? 7 : -21, -5.5, 14, 11, 1.4), P.teal, { k: 1.4, lw: 2,
          decal: (c) => { c.strokeStyle = P.teal.d; c.lineWidth = 1; const x0 = sg > 0 ? 7 : -21; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x0 + i * 4.6, -5.5); c.lineTo(x0 + i * 4.6, 5.5); c.stroke(); } c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + 14, 0); c.stroke(); } });
      }
      D.line(c, -7, 0, 7, 0, ink, 3.6); D.line(c, -7, 0, 7, 0, P.charcoal.l, 1.4);
      S(c, (c) => D.rr(c, -6, -7, 12, 14, 2.6), P.olive, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -6, -1, 12, 2.2, 0); c.fill(); } });
      S(c, (c) => { c.moveTo(-5, 7); c.quadraticCurveTo(0, 13, 5, 7); c.closePath(); }, R.silver, { k: 1, lw: 2 });
      const blink = Math.floor(t * 2) % 2 === 0;
      D.fill(c, (c) => D.circ(c, 0, -9.5, 1.6), blink ? P.alarm.l : P.alarm.d);
      if (blink) D.glow(c, 0, -9.5, 6, P.alarm.rgb, 1);
      D.line(c, 0, -7, 0, -9, ink, 1.3);
    });
  };

  I.gyro_ring = (c, s) => {
    const t = s.t;
    const ring = (rx, ry, rot, col, back) => {
      c.save(); c.rotate(rot);
      c.beginPath(); D.ell(c, 0, 0, rx, ry, 0, back ? PI : 0, back ? TAU : PI);
      c.lineWidth = 5.6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = col; c.stroke();
      c.restore();
    };
    const rings = [[21, 8, -0.5 + Math.sin(t) * 0.1, P.teal.l], [20, 6.5, 0.7 + Math.sin(t * 1.3) * 0.1, P.cream.b]];
    rings.forEach((r) => ring(r[0], r[1], r[2], r[3], true));
    D.orb(c, 0, 0, 7.4, P.heroShot, 1);
    c.beginPath(); D.circ(c, 0, 0, 7.4); c.lineWidth = 1.6; c.strokeStyle = 'rgba(18,18,20,0.6)'; c.stroke();
    rings.forEach((r) => ring(r[0], r[1], r[2], r[3], false));
    rings.forEach((r, i) => {
      const a = t * (1.8 + i * 0.6) + i * 2;
      const x = Math.cos(a) * r[0], y = Math.sin(a) * r[1];
      const cs = Math.cos(r[2]), sn = Math.sin(r[2]);
      D.orb(c, x * cs - y * sn, x * sn + y * cs, 3, P.heroShot, 1);
    });
  };

  // elemental rounds family: same cartridge, different treatment
  function elementRound(c, s, band, tipR, after) {
    rotd(c, -14, 14, -PI / 4, (c) => cartridge(c, 40, 6.6, { band, tipR, caseFrac: 0.56 }));
    if (after) after(c, s);
  }
  I.cryo = (c, s) => {
    const t = s.t;
    D.glow(c, 10, -10, 22, '160,220,255', 0.6);
    elementRound(c, s, R.ice.d, R.ice);
    // ice shell on the tip
    const shards = [[6, -6, 9, 0.2], [13, -14, 10, -0.6], [15, -4, 7, 0.9], [3, -15, 7, -1.3], [19, -15, 6, 0.1]];
    shards.forEach(([x, y, r, a]) => rotd(c, x, y, a, (c) => S(c, (c) => D.poly(c, [0, -r, r * 0.42, 0, 0, r * 0.62, -r * 0.42, 0]), R.ice, { k: 1, h: 0.8, lw: 1.8 })));
    for (let i = 0; i < 4; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7); D.star(c, [-14, 20, -2, 22][i], [-12, 6, -22, -20][i], 1.4 + tw * 2.2, R.ice.ll, 4, 0.28); }
  };
  I.toxin = (c, s) => {
    const t = s.t;
    D.glow(c, 12, -12, 20, P.acid.rgb, 0.7);
    elementRound(c, s, P.bile.b, P.bile);
    // goo cap + drips
    S(c, (c) => D.radialBlob(c, 13, -13, 7.6, 6.6, 8, (i) => 0.8 + A.hash(i + 21) * 0.35), { d: P.acid.d, b: P.acid.b, l: P.acid.core }, { k: 1.4, lw: 2 });
    for (let i = 0; i < 2; i++) {
      const q = (t * 0.7 + i * 0.5) % 1, x = [9, 17][i], y0 = [-7, -8][i];
      const len = 2 + A.easeIn(A.seg(q, 0, 0.6)) * 4;
      S(c, (c) => D.capsule(c, x, y0, x, y0 + len, 1.6), { d: P.acid.d, b: P.acid.b, l: P.acid.core }, { k: 0.6, h: 0, lw: 1.5 });
      const fq = A.seg(q, 0.6, 1);
      if (fq > 0) { c.save(); c.globalAlpha = 1 - fq; D.flat(c, (c) => D.circ(c, x, y0 + len + fq * 18, 1.8), P.acid.b, { lw: 1.4 }); c.restore(); }
    }
    bubbles(c, 12, -16, 10, 10, t, 3, P.acid.l, 31);
  };
  I.incendiary = (c, s) => {
    const t = s.t;
    elementRound(c, s, P.alarm.b, P.alarm);
    flame(c, 15, -15, 15, 5.4, t, -PI / 4, 0);
    flame(c, 9, -16, 9, 3.4, t * 1.2, -PI / 2.6, 3);
    for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1; c.save(); c.globalAlpha = A.bump(q); D.fill(c, (c) => D.circ(c, 18 + q * 6 + i * 2, -18 - q * 12, 1.2), R.flame.l); c.restore(); }
  };

  I.arc_coil = (c, s) => {
    const t = s.t, f = Math.floor(t * 14);
    D.glow(c, 0, -14, 26, P.plasma.rgb, 0.7);
    for (const sg of [-1, 1]) {
      S(c, (c) => D.capsule(c, sg * 4, 6, sg * 14, -13, 3.4), P.teal, { k: 1.4, lw: 2.2 });
      S(c, (c) => D.circ(c, sg * 14.5, -15, 4.4), R.silver, { k: 1.2, lw: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = '#ffffff'; D.circ(c, sg * 14.5 - 1.4, -16.6, 1.3); c.fill(); } });
    }
    for (let i = 0; i < 3; i++) S(c, (c) => D.ell(c, 0, 8 - i * 3.4, 8.4 - i * 0.8, 2.4), P.gold, { k: 0.8, h: 0.5, lw: 1.8 });
    S(c, (c) => D.rpoly(c, [-7, 10, 7, 10, 5.5, 25, -5.5, 25], 2.4), P.charcoal, { k: 1.6, decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -7, 14, 14, 4, 0); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -1.2, 19, 2.4, 5, 1); c.fill(); } });
    bolt(c, -11, -15, 11, -15, f, 5, P.plasma.b, 2.2);
    if (A.hash(f + 1) > 0.3) bolt(c, 15, -19, 24, -26 + A.hash(f) * 8, f + 40, 3, P.plasma.b, 1.4);
    if (A.hash(f + 2) > 0.3) bolt(c, -15, -19, -24, -26 + A.hash(f + 5) * 8, f + 80, 3, P.plasma.b, 1.4);
  };

  I.splitter = (c, s) => {
    const t = s.t, k = A.bump(s.p) * 2.4;
    const ix = -6, iy = 4;
    trail(c, [[-25, 22], [ix - 3, iy + 3]], P.heroShot.b, [3.4, 3.4], 2.4);
    [-1.25, -0.62, 0].forEach((a, i) => {
      const d = 22 + k, x = ix + Math.cos(a) * d, y = iy + Math.sin(a) * d;
      c.save(); c.lineCap = 'round';
      c.beginPath(); c.moveTo(ix + Math.cos(a) * 7, iy + Math.sin(a) * 7); c.lineTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5);
      c.lineWidth = 4.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = P.heroShot.b; c.stroke(); c.restore();
      D.orb(c, x, y, 4.6, P.heroShot, 1);
      c.beginPath(); D.circ(c, x, y, 4.6); c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke();
    });
    // shell fragments
    for (const [x, y, r] of [[-14, -4, 0.4], [0, 14, 2.2]]) rotd(c, x, y, r + t, (c) => S(c, (c) => D.poly(c, [-3, -2, 3, -3, 1, 3]), P.gold, { k: 0.6, h: 0, lw: 1.6 }));
    D.glow(c, ix, iy, 16, P.heroShot.rgb, 0.9);
    D.star(c, ix, iy, 9 + Math.sin(t * 8) * 1, P.cream.l, 4, 0.3, 0.2);
    D.star(c, ix, iy, 5, P.heroShot.b, 4, 0.3, 0.2 + PI / 4);
  };

  I.mega_slug = (c) => {
    // impact rings
    rotd(c, 0, 0, -0.5, (c) => {
      for (let i = 0; i < 2; i++) { c.beginPath(); D.ell(c, 24 + i * 4, 0, 3, 10 + i * 4, 0, -1.2, 1.2); c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2; c.strokeStyle = P.cream.b; c.stroke(); }
      S(c, (c) => { c.moveTo(4, -13); c.quadraticCurveTo(23, -13, 23, 0); c.quadraticCurveTo(23, 13, 4, 13); c.closePath(); }, R.silver, { k: 2.6,
        decal: (c) => { c.strokeStyle = R.silver.d; c.lineWidth = 1.4; for (const y of [-6, 0, 6]) { c.beginPath(); c.moveTo(6, y); c.lineTo(17, y * 0.9); c.stroke(); } } });
      S(c, (c) => D.rr(c, -20, -13, 25, 26, 2.6), P.gold, { k: 2.6,
        decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -8, -13, 5, 26, 0); c.fill(); c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.35)'; D.rr(c, -18, -10, 21, 3, 1); c.fill(); } });
      S(c, (c) => D.rr(c, -23, -14.5, 4.4, 29, 1.4), P.gold, { k: 1, lw: 2.2 });
    });
  };

  I.wave_emitter = (c, s) => {
    const t = s.t;
    c.save(); c.beginPath();
    for (let x = -6; x <= 26; x += 1) { const y = Math.sin(x * 0.32 - t * 8) * 7 * A.clamp((x + 6) / 10); x === -6 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = 6.2; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = P.heroShot.b; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = P.heroShot.core; c.stroke();
    c.restore();
    const ey = Math.sin(26 * 0.32 - t * 8) * 7;
    D.orb(c, 26, ey, 3.6, P.heroShot, 1);
    S(c, (c) => D.rr(c, -25, -8, 12, 16, 3), P.olive, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -22, -8, 2.4, 16, 0); c.fill(); } });
    S(c, (c) => D.ell(c, -10, 0, 5.5, 13), P.teal, { k: 1.6, lw: 2.2 });
    S(c, (c) => D.ell(c, -8.6, 0, 2.6, 7), P.gold, { k: 0.8, lw: 1.8 });
  };

  I.phase_rounds = (c, s) => {
    const t = s.t;
    // brick wall
    S(c, (c) => D.rr(c, -6, -24, 12, 48, 2), P.charcoal, { k: 1.6,
      decal: (c) => { c.strokeStyle = P.charcoal.dd; c.lineWidth = 1.3; for (let y = -16; y < 24; y += 8) { c.beginPath(); c.moveTo(-6, y); c.lineTo(6, y); c.stroke(); } for (let y = -24, i = 0; y < 24; y += 8, i++) { const x = i % 2 ? -1 : 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 8); c.stroke(); } } });
    // ghost round passing through
    const ghost = (x, a, dashed) => {
      c.save(); c.globalAlpha = a; c.translate(x, 0);
      const path = (c) => { c.moveTo(-14, -6); c.lineTo(2, -6); c.quadraticCurveTo(12, -6, 14, 0); c.quadraticCurveTo(12, 6, 2, 6); c.lineTo(-14, 6); c.closePath(); };
      c.beginPath(); path(c); c.fillStyle = `rgba(${P.plasma.rgb},0.35)`; c.fill();
      if (dashed) c.setLineDash([3, 2.4]);
      c.lineWidth = 2; c.strokeStyle = P.plasma.b; c.stroke();
      c.restore();
    };
    const off = Math.sin(t * 2) * 2;
    ghost(-14 + off, 0.55, true);
    D.glow(c, 14 + off, 0, 16, P.plasma.rgb, 0.8);
    c.save(); c.translate(12 + off, 0);
    S(c, (c) => { c.moveTo(-12, -6); c.lineTo(2, -6); c.quadraticCurveTo(12, -6, 14, 0); c.quadraticCurveTo(12, 6, 2, 6); c.lineTo(-12, 6); c.closePath(); }, { d: P.plasma.d, b: P.plasma.b, l: P.plasma.core }, { k: 1.6, lw: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.6)'; D.rr(c, -9, -4, 14, 2, 1); c.fill(); } });
    c.restore();
    for (let i = 0; i < 3; i++) { const q = (t * 1.2 + i / 3) % 1; c.save(); c.globalAlpha = 0.7 * A.bump(q); D.star(c, -20 + q * 30, -14 + i * 14, 2.2, P.plasma.core, 4, 0.3); c.restore(); }
  };

  I.ring_projector = (c, s) => {
    const t = s.t;
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.55 + i / 3) % 1, r = 8 + q * 18;
      c.save(); c.globalAlpha = 1 - q; c.beginPath(); D.ell(c, 0, -2, r, r * 0.42);
      c.lineWidth = 5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = P.heroShot.b; c.stroke(); c.restore();
    }
    S(c, (c) => { D.ell(c, 0, 8, 17, 7); }, P.charcoal, { k: 1.4 });
    S(c, (c) => { c.moveTo(-17, 8); c.lineTo(-17, 4); c.ellipse(0, 4, 17, 7, 0, PI, TAU); c.lineTo(17, 8); c.ellipse(0, 8, 17, 7, 0, 0, PI); c.closePath(); }, P.teal, { k: 1.4 });
    S(c, (c) => D.ell(c, 0, 4, 17, 7), P.olive, { k: 1.6, lw: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -17, 2.4, 6, 1.6, 0.6); c.fill(); D.rr(c, 11, 2.4, 6, 1.6, 0.6); c.fill(); } });
    S(c, (c) => D.ell(c, 0, 3, 7, 3), P.gold, { k: 0.8, lw: 1.8 });
    D.glow(c, 0, 2, 14, P.heroShot.rgb, 0.8 + 0.2 * Math.sin(t * 6));
  };

  I.arc_blade = (c, s) => {
    const t = s.t, a = t * 1.3;
    D.glow(c, 0, 0, 30, P.heroShot.rgb, 0.55);
    c.save(); c.rotate(a);
    c.save(); c.globalAlpha = 0.45; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 24, PI * 0.15, PI * 0.75); c.lineWidth = 3; c.strokeStyle = P.heroShot.b; c.stroke(); c.restore();
    c.translate(0, -3);
    const blade = (c) => {
      c.moveTo(-23, -8); c.quadraticCurveTo(-12, 13, 0, 13); c.quadraticCurveTo(12, 13, 23, -8);
      c.quadraticCurveTo(25, -13, 20.5, -11.5); c.quadraticCurveTo(10, 3, 0, 3.4); c.quadraticCurveTo(-10, 3, -20.5, -11.5);
      c.quadraticCurveTo(-25, -13, -23, -8); c.closePath();
    };
    S(c, blade, { d: P.heroShot.d, b: P.heroShot.b, l: P.heroShot.core }, { k: 2,
      decal: (c) => { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-19, -7); c.quadraticCurveTo(-9, 9, 0, 9.4); c.quadraticCurveTo(9, 9, 19, -7); c.stroke(); } });
    S(c, (c) => D.rr(c, -5.5, 2.4, 11, 10, 3), P.charcoal, { k: 1.2, lw: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -5.5, 6, 11, 3, 0); c.fill(); } });
    D.fill(c, (c) => D.circ(c, 0, 4.6, 1.3), P.cream.b);
    c.restore();
  };

  I.flak_choke = (c, s) => {
    const t = s.t, q = s.p;
    // pellets fan
    for (let i = 0; i < 5; i++) {
      const a = (-0.5 + i / 4) * 0.9, d = 14 + ((q * 1.4 + A.hash(i) * 0.4) % 1) * 12;
      const x = 2 + Math.cos(a) * d, y = Math.sin(a) * d;
      D.orb(c, x, y, 2.6, P.heroShot, 1);
    }
    S(c, (c) => D.rr(c, -26, -5, 14, 10, 2), P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -26, -5, 7, 10, 0); c.fill(); } });
    S(c, (c) => D.poly(c, [-14, -6.5, 2, -11, 2, 11, -14, 6.5]), P.teal, { k: 1.8,
      decal: (c) => { c.beginPath(); c.fillStyle = ink; for (let i = 0; i < 3; i++) D.rr(c, -11 + i * 4.4, -1.4, 2, 2.8, 0.8); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -2.6, -11, 2.4, 22, 0); c.fill(); } });
    S(c, (c) => D.ell(c, 2, 0, 3.4, 11), P.charcoal, { k: 1, lw: 2.2 });
    D.fill(c, (c) => D.ell(c, 2.6, 0, 1.6, 7.4), ink);
    D.glow(c, 6, 0, 12, P.heroShot.rgb, A.seg(1 - q, 0.7, 1));
  };

  /* ---------------- DEFENSE / UTILITY ---------------- */
  I.aegis = (c, s) => {
    const t = s.t, sh = 0.5 + 0.5 * Math.sin(t * 3);
    D.glow(c, 0, -2, 30, P.shield.rgb, 0.5 + 0.3 * sh);
    const hex = (c) => hexPath(c, 0, -3, 21, PI / 6);
    c.save(); c.beginPath(); hex(c); c.fillStyle = `rgba(${P.shield.rgb},0.28)`; c.fill(); c.restore();
    D.clipTo(c, hex, (c) => {
      c.lineWidth = 1.2; c.strokeStyle = `rgba(214,236,255,${0.35 + 0.35 * sh})`;
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { c.beginPath(); hexPath(c, i * 9 + (j % 2 ? 4.5 : 0), -3 + j * 7.8, 5, PI / 6); c.stroke(); }
      const v = ((t * 0.6) % 1) * 60 - 30;
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-30, v - 2, 60, 4);
    });
    c.beginPath(); hex(c); c.lineWidth = 5; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = P.shield.l; c.stroke();
    S(c, (c) => D.rr(c, -9, 14, 18, 9, 3), P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = P.shield.b; D.rr(c, -5, 16, 10, 2.6, 1); c.fill(); } });
  };

  I.jump_jets = (c, s) => {
    const t = s.t;
    for (const sg of [-1, 1]) flame(c, sg * 9, 11, 14, 4.6, t, PI / 2, sg + 2);
    for (const sg of [-1, 1]) {
      S(c, (c) => D.poly(c, [sg * 9 - 5, 4, sg * 9 + 5, 4, sg * 9 + 6.5, 12, sg * 9 - 6.5, 12]), P.charcoal, { k: 1.2, lw: 2.2 });
      S(c, (c) => D.rr(c, sg * 9 - 7.5, -19, 15, 24, 4), P.olive, { k: 2.2,
        decal: (c) => { c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, sg * 9 - 7.5, -2, 15, 7, 0); c.fill(); c.fillStyle = ink; D.vents(c, sg * 9, 1.5, 2, 1.5, 3.6, 2.2, ink); } });
    }
    S(c, (c) => D.rr(c, -12, -14, 24, 6, 2.4), P.teal, { k: 1.4, lw: 2.2 });
    S(c, (c) => D.rr(c, -3.4, -16, 6.8, 10, 1.6), P.cream, { k: 1, h: 0, lw: 1.8 });
  };

  I.mag_gauntlet = (c, s) => {
    const t = s.t;
    // field arcs
    for (let i = 0; i < 2; i++) {
      const q = (t * 0.8 + i * 0.5) % 1;
      c.save(); c.globalAlpha = 1 - q; c.beginPath(); c.arc(0, -10, 14 + q * 12, -PI * 0.85, -PI * 0.15);
      c.lineCap = 'round'; c.lineWidth = 2.4; c.strokeStyle = P.shield.l; c.stroke(); c.restore();
    }
    // cuff
    S(c, (c) => D.rr(c, -11, 10, 22, 13, 3), P.teal, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -11, 15, 22, 2.4, 0); c.fill(); } });
    // fist
    S(c, (c) => D.rpoly(c, [-14, -10, 12, -12, 16, 2, 12, 12, -12, 12, -16, 1], [5, 5, 5, 4, 4, 5]), P.olive, { k: 2.4 });
    for (let i = 0; i < 4; i++) S(c, (c) => D.rr(c, -13 + i * 6.8, -15, 6.4, 7.6, 2.8), P.charcoal, { k: 1, lw: 2 });
    S(c, (c) => D.rr(c, 11, -5, 7, 12, 3), P.charcoal, { k: 1, lw: 2 });
    // horseshoe magnet emblem
    const mag = (c) => { c.moveTo(-6.5, -6); c.lineTo(-6.5, 1); c.arc(0, 1, 6.5, PI, 0, true); c.lineTo(6.5, -6); c.lineTo(3, -6); c.lineTo(3, 1); c.arc(0, 1, 3, 0, PI, false); c.lineTo(-3, -6); c.closePath(); };
    c.save(); c.translate(-1, 2);
    S(c, mag, P.alarm, { k: 1.2, lw: 2, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.l; D.rr(c, -6.5, -6, 3.5, 3, 0); D.rr(c, 3, -6, 3.5, 3, 0); c.fill(); } });
    c.restore();
  };

  I.scanner_visor = (c, s) => {
    const t = s.t;
    // hologram minimap
    c.save(); c.globalCompositeOperation = 'lighter';
    const cells = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [-1, 1], [2, 0], [-1, -1]];
    cells.forEach(([i, j], n) => {
      const on = A.seg((t * 0.7) % 1.6, n * 0.09, n * 0.09 + 0.1);
      c.fillStyle = `rgba(${P.plasma.rgb},${0.18 + 0.45 * on})`; c.fillRect(-2 + i * 8 - 3.2, -14 + j * 7 - 2.8, 6.4, 5.6);
      c.strokeStyle = `rgba(${P.plasma.rgb},0.8)`; c.lineWidth = 0.8; c.strokeRect(-2 + i * 8 - 3.2, -14 + j * 7 - 2.8, 6.4, 5.6);
    });
    c.fillStyle = `rgba(255,220,120,0.9)`; c.fillRect(-2 - 1.4, -14 - 1.2, 2.8, 2.4);
    const g = c.createLinearGradient(0, 8, 0, -24); g.addColorStop(0, `rgba(${P.plasma.rgb},0.35)`); g.addColorStop(1, `rgba(${P.plasma.rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-6, 6); c.lineTo(6, 6); c.lineTo(20, -26); c.lineTo(-22, -26); c.closePath(); c.fill();
    c.restore();
    // visor band
    S(c, (c) => D.rpoly(c, [-24, 4, 24, 4, 22, 16, 12, 20, -12, 20, -22, 16], [4, 4, 4, 5, 5, 4]), P.teal, { k: 2 });
    S(c, (c) => D.rpoly(c, [-17, 6, 17, 6, 15, 16, -15, 16], [3, 3, 4, 4]), P.gold, { k: 2, lw: 2.2,
      decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(-14, 13); c.lineTo(-10, 7.6); c.lineTo(-6, 7.6); c.lineTo(-10, 13); c.closePath(); c.fill(); } });
    for (const sg of [-1, 1]) S(c, (c) => D.circ(c, sg * 23, 11, 4), P.charcoal, { k: 1, lw: 2 });
  };

  I.quartermaster_card = (c, s) => {
    rotd(c, 0, 0, -0.22, (c) => {
      S(c, (c) => D.rr(c, -22, -14, 44, 28, 4), P.cream, { k: 2.4,
        decal: (c) => {
          c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -22, -14, 44, 8, 0); c.fill();
          c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -22, -6.6, 44, 1.2, 0); c.fill();
          c.beginPath(); c.fillStyle = ink; for (let i = 0; i < 9; i++) D.rr(c, 2 + i * 2.1 + (i % 3 === 0 ? 0.6 : 0), 4, i % 3 === 0 ? 1.4 : 0.8, 6, 0.2); c.fill();
          c.beginPath(); c.fillStyle = P.cream.d; D.rr(c, -18, 6, 14, 1.6, 0.8); c.fill(); D.rr(c, -18, 9.6, 9, 1.6, 0.8); c.fill();
        } });
      S(c, (c) => D.rr(c, -17, -3, 10, 7.6, 1.6), P.gold, { k: 1.2, lw: 1.8,
        decal: (c) => { c.strokeStyle = P.gold.d; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-17, 0.8); c.lineTo(-7, 0.8); c.moveTo(-12, -3); c.lineTo(-12, 4.6); c.stroke(); } });
      D.star(c, 15, -10, 4.2, P.gold.l, 5, 0.45);
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - PI / 2, r = i % 2 ? 4.2 * 0.45 : 4.2; i ? c.lineTo(15 + Math.cos(a) * r, -10 + Math.sin(a) * r) : c.moveTo(15 + Math.cos(a) * r, -10 + Math.sin(a) * r); } c.closePath(); c.lineWidth = 1.2; c.strokeStyle = ink; c.stroke();
    });
  };

  I.cluster_charges = (c, s) => {
    const t = s.t;
    [[-14, 13, 0], [15, 12, 1], [0, 18, 2]].forEach(([x, y, i]) => {
      const b = Math.abs(Math.sin(t * 3 + i * 1.3)) * 2;
      frag(c, x, y - b, 5.2, { lw: 2 });
    });
    frag(c, 0, -3, 11);
  };

  I.sticky_charges = (c, s) => {
    const t = s.t;
    frag(c, 0, -2, 12);
    S(c, (c) => D.radialBlob(c, -1, 6, 13, 6, 9, (i) => 0.75 + A.hash(i + 61) * 0.45), { d: P.acid.d, b: P.acid.b, l: P.acid.core }, { k: 1.4, lw: 2 });
    for (let i = 0; i < 3; i++) {
      const x = [-8, 1, 8][i], st = A.easeInOut((Math.sin(t * 2 + i * 2) + 1) / 2);
      S(c, (c) => D.capsule(c, x, 9, x, 13 + st * 7, 1.9 - i * 0.2), { d: P.acid.d, b: P.acid.b, l: P.acid.core }, { k: 0.5, h: 0, lw: 1.6 });
    }
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); D.ell(c, -6, 3, 2.4, 1, -0.3); c.fill();
  };

  I.nano_repair = (c, s) => {
    const t = s.t;
    const cells = [[0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [-1, 0], [-2, 0], [1, 0], [2, 0]];
    const pos = ([i, j]) => [i * 8.6 + (j % 2 ? 0 : 0), j * 8.6];
    D.glow(c, 0, 0, 30, '120,255,190', 0.5);
    cells.forEach((cl, n) => {
      const [x, y] = pos(cl);
      const q = A.seg((t * 0.5 + n * 0.07) % 1.4, 0, 0.3);
      const fly = 1 - A.easeOutBack(q);
      const ox = x + (A.hash(n) - 0.5) * 30 * fly, oy = y + (A.hash(n + 9) - 0.5) * 30 * fly;
      S(c, (c) => hexPath(c, ox, oy, 4.8, PI / 6), { d: '#1f8a5a', b: '#46d68e', l: '#b6ffd6' }, { k: 1, h: 0.6, lw: 1.8 });
    });
    for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.26, r = 20 + Math.sin(t * 3 + i) * 2; D.fill(c, (c) => D.circ(c, Math.cos(a) * r, Math.sin(a) * r, 1.6), P.gold.l); D.glow(c, Math.cos(a) * r, Math.sin(a) * r, 4, P.heroShot.rgb, 0.8); }
  };

  /* ---------------- ACTIVES ---------------- */
  I.reroll_matrix = (c, s) => {
    const t = s.t, f = Math.floor(t * 2.5);
    const top = (c) => D.poly(c, [0, -22, 19, -12, 0, -2, -19, -12]);
    const left = (c) => D.poly(c, [-19, -12, 0, -2, 0, 20, -19, 10]);
    const right = (c) => D.poly(c, [19, -12, 0, -2, 0, 20, 19, 10]);
    D.glow(c, 0, 0, 30, P.plasma.rgb, 0.45);
    D.flat(c, top, P.teal.l, { lw: 0 }); D.flat(c, left, P.teal.b, { lw: 0 }); D.flat(c, right, P.teal.d, { lw: 0 });
    // circuitry
    c.save(); c.strokeStyle = 'rgba(180,255,255,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-15, -4); c.lineTo(-10, -1); c.lineTo(-10, 8); c.moveTo(15, -4); c.lineTo(9, -1); c.lineTo(9, 6); c.stroke(); c.restore();
    const pip = (x, y) => { c.beginPath(); D.ell(c, x, y, 2.6, 1.8); c.fillStyle = P.heroShot.b; c.fill(); c.lineWidth = 1.2; c.strokeStyle = ink; c.stroke(); D.glow(c, x, y, 5, P.heroShot.rgb, 0.8); };
    const faces = [[[0, -12]], [[-6, -12], [6, -12]], [[-9, -12], [0, -12], [9, -12]]];
    faces[f % 3].forEach(([x, y]) => pip(x, y));
    const L = [[[-9.5, 4]], [[-14, -1], [-5, 9]], [[-14, -1], [-9.5, 4], [-5, 9]]][(f + 1) % 3];
    L.forEach(([x, y]) => { c.save(); c.beginPath(); c.translate(x, y); c.transform(1, 0.5, 0, 1, 0, 0); D.ell(c, 0, 0, 2, 2.4); c.restore(); c.fillStyle = P.heroShot.b; c.fill(); c.lineWidth = 1.2; c.strokeStyle = ink; c.stroke(); });
    const Rr = [[[9.5, 4]], [[5, -1], [14, 9]], [[5, -1], [9.5, 4], [14, 9]]][(f + 2) % 3];
    Rr.forEach(([x, y]) => { c.save(); c.beginPath(); c.translate(x, y); c.transform(1, -0.5, 0, 1, 0, 0); D.ell(c, 0, 0, 2, 2.4); c.restore(); c.fillStyle = P.heroShot.b; c.fill(); c.lineWidth = 1.2; c.strokeStyle = ink; c.stroke(); });
    c.beginPath(); D.poly(c, [0, -22, 19, -12, 19, 10, 0, 20, -19, 10, -19, -12]); D.ink(c, D.LW);
    D.stroke(c, (c) => { c.moveTo(-19, -12); c.lineTo(0, -2); c.lineTo(19, -12); c.moveTo(0, -2); c.lineTo(0, 20); }, ink, 1.6);
    // glitch slice
    if (A.hash(f) > 0.6) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(${P.plasma.rgb},0.4)`; c.fillRect(-20, -6 + A.hash(f + 1) * 16, 40, 2); c.restore(); }
  };

  I.recall_beacon = (c, s) => {
    const t = s.t;
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.7 + i / 3) % 1;
      c.save(); c.globalAlpha = A.bump(q) * 0.9; c.beginPath(); D.ell(c, 0, -10 - q * 16, 8 + q * 6, 2.6 + q * 1.6); c.lineWidth = 2.2; c.strokeStyle = P.heroShot.b; c.stroke(); c.restore();
    }
    for (const [x2, y2] of [[-16, 22], [16, 22], [0, 24]]) { D.line(c, 0, 4, x2, y2, ink, 4.4); D.line(c, 0, 4, x2, y2, P.charcoal.l, 2); }
    S(c, (c) => D.rr(c, -7.5, -6, 15, 15, 3), P.olive, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -7.5, 1, 15, 2.4, 0); c.fill(); } });
    S(c, (c) => D.rr(c, -5.5, -9, 11, 4, 1.4), P.charcoal, { k: 0.8, lw: 2 });
    const pl = 0.6 + 0.4 * Math.sin(t * 6);
    D.glow(c, 0, -13, 14, P.heroShot.rgb, pl);
    S(c, (c) => { c.moveTo(-4.4, -9); c.lineTo(-4.4, -13); c.quadraticCurveTo(0, -19, 4.4, -13); c.lineTo(4.4, -9); c.closePath(); }, P.gold, { k: 1, lw: 1.9 });
  };

  I.combat_stim = (c, s) => {
    const t = s.t;
    c.save(); c.scale(1.22, 1.22);
    rotd(c, 0, 0, -PI / 4, (c) => {
      D.line(c, 18, 0, 27, 0, ink, 3.2); D.line(c, 18, 0, 27, 0, R.silver.l, 1.2);
      S(c, (c) => D.rr(c, -26, -3, 8, 6, 1.4), P.gold, { k: 1, lw: 2 });
      S(c, (c) => D.rr(c, -20, -7.5, 34, 15, 4), P.cream, { k: 2.2,
        decal: (c) => {
          c.beginPath(); c.fillStyle = P.health.d; D.rr(c, -12, -4, 20, 8, 3); c.fill();
          const lv = 0.7 + 0.25 * Math.sin(t * 2);
          c.beginPath(); c.fillStyle = P.health.b; D.rr(c, -12, -4, 20 * lv, 8, 3); c.fill();
          c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.6)'; D.rr(c, -10, -3, 16 * lv, 1.6, 0.8); c.fill();
          c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, 9, -7.5, 5, 15, 0); c.fill();
        } });
      D.stroke(c, (c) => D.rr(c, -12, -4, 20, 8, 3), ink, 1.3);
      S(c, (c) => D.rr(c, 13, -5, 6, 10, 2), P.charcoal, { k: 1, lw: 2 });
    });
    c.restore();
  };

  I.emp_burst = (c, s) => {
    const t = s.t, f = Math.floor(t * 12);
    const q = (t * 0.6) % 1;
    c.save(); c.globalAlpha = 1 - q; c.beginPath(); D.circ(c, 0, 0, 12 + q * 16); c.lineWidth = 3; c.strokeStyle = P.plasma.b; c.stroke(); c.restore();
    D.glow(c, 0, 0, 30, P.plasma.rgb, 0.6);
    S(c, (c) => D.circ(c, 0, 0, 15), P.charcoal, { k: 2.2,
      decal: (c) => { c.beginPath(); c.fillStyle = R.hazard.b; for (let i = 0; i < 6; i++) { c.save(); c.rotate((i / 6) * TAU + 0.3); D.rr(c, -2, -15, 4, 4, 1); c.fill(); c.restore(); } } });
    S(c, (c) => D.circ(c, 0, 0, 8.6), P.teal, { k: 1.4, lw: 2 });
    D.glow(c, 0, 0, 10, P.plasma.rgb, 1);
    D.fill(c, (c) => D.circ(c, 0, 0, 4.4), P.plasma.b);
    D.fill(c, (c) => D.circ(c, -1, -1, 2), P.plasma.core);
    for (let i = 0; i < 3; i++) { if (A.hash(f + i * 13) < 0.35) continue; const a = (i / 3) * TAU + A.hash(f + i) * 1.2; bolt(c, Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a) * 25, Math.sin(a) * 25, f + i * 50, 3, P.plasma.b, 1.5); }
  };

  I.holo_decoy = (c, s) => {
    const t = s.t, fl = A.hash(Math.floor(t * 10)) > 0.88 ? 0.35 : 1;
    // projector puck
    S(c, (c) => D.ell(c, 0, 18, 15, 5.6), P.charcoal, { k: 1.4 });
    S(c, (c) => { c.moveTo(-15, 18); c.lineTo(-15, 14); c.ellipse(0, 14, 15, 5.6, 0, PI, TAU); c.lineTo(15, 18); c.ellipse(0, 18, 15, 5.6, 0, 0, PI); c.closePath(); }, P.olive, { k: 1.2 });
    S(c, (c) => D.ell(c, 0, 14, 15, 5.6), P.teal, { k: 1.2, lw: 2.2 });
    D.fill(c, (c) => D.ell(c, 0, 14, 5, 2), P.plasma.b);
    // hologram cone + silhouette
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fl;
    const g = c.createLinearGradient(0, 14, 0, -26); g.addColorStop(0, `rgba(${P.plasma.rgb},0.4)`); g.addColorStop(1, `rgba(${P.plasma.rgb},0.04)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-5, 14); c.lineTo(5, 14); c.lineTo(16, -26); c.lineTo(-16, -26); c.closePath(); c.fill();
    const sil = (c) => {
      D.rpoly(c, [-7, -24, 7, -24, 11, -16, 11, -10, 7, -5, -7, -5, -11, -10, -11, -16], 3);
      D.rr(c, -13, -6, 26, 9, 4); D.rr(c, -7, 2, 5, 9, 2); D.rr(c, 2, 2, 5, 9, 2);
    };
    c.beginPath(); sil(c); c.fillStyle = `rgba(${P.plasma.rgb},0.45)`; c.fill();
    c.lineWidth = 1.4; c.strokeStyle = `rgba(200,250,255,0.95)`; c.stroke();
    D.clipTo(c, sil, (c) => { c.beginPath(); c.fillStyle = 'rgba(200,250,255,0.35)'; for (let y = -26 + ((t * 20) % 3); y < 12; y += 3) c.fillRect(-14, y, 28, 1); });
    c.fillStyle = 'rgba(255,230,150,0.9)'; c.beginPath(); D.rr(c, -6, -19, 12, 6, 2.4); c.fill();
    c.restore();
  };

  I.chrono_dilator = (c, s) => {
    const t = s.t, q = (t * 0.25) % 1;
    // gear behind
    c.save(); c.translate(12, -10); c.rotate(t * 0.6);
    S(c, (c) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.save(); c.rotate(a); c.rect(-2, -11, 4, 4); c.restore(); } D.circ(c, 0, 0, 8.4); }, P.charcoal, { k: 1, h: 0, lw: 1.8 });
    D.fill(c, (c) => D.circ(c, 0, 0, 3), P.charcoal.d);
    c.restore();
    const bulb = (c) => { c.moveTo(-10, -17); c.lineTo(10, -17); c.quadraticCurveTo(10, -4, 1.6, 0); c.quadraticCurveTo(10, 4, 10, 17); c.lineTo(-10, 17); c.quadraticCurveTo(-10, 4, -1.6, 0); c.quadraticCurveTo(-10, -4, -10, -17); c.closePath(); };
    D.clipTo(c, bulb, (c) => {
      c.fillStyle = R.glass; c.fillRect(-12, -18, 24, 36);
      const topH = 14 * (1 - q); c.fillStyle = P.plasma.b;
      c.beginPath(); c.moveTo(-10, -3 - topH); c.lineTo(10, -3 - topH); c.lineTo(10, 0); c.lineTo(-10, 0); c.fill();
      const botH = 14 * q; c.beginPath(); c.moveTo(0, 17 - botH - 3); c.lineTo(10, 17 - botH * 0.4); c.lineTo(10, 18); c.lineTo(-10, 18); c.lineTo(-10, 17 - botH * 0.4); c.closePath(); c.fill();
      c.fillStyle = P.plasma.core; c.fillRect(-0.7, 0, 1.4, 17 - botH);
      c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.55)'; D.rr(c, -7, -14, 2.2, 10, 1); c.fill(); D.rr(c, -7, 5, 2.2, 9, 1); c.fill();
    });
    c.beginPath(); bulb(c); D.ink(c, 2.2);
    for (const y of [-20, 17]) S(c, (c) => D.rr(c, -14, y, 28, 4.6, 2), P.gold, { k: 1.2, lw: 2.2 });
    for (const x of [-12, 12]) S(c, (c) => D.rr(c, x - 1.6, -17, 3.2, 34, 1.4), P.gold, { k: 0.8, h: 0.5, lw: 1.8 });
  };

  I.supply_beacon = (c, s) => {
    const t = s.t, sw = Math.sin(t * 2.2) * 0.12;
    c.save(); c.translate(0, -22); c.rotate(sw);
    // canopy
    S(c, (c) => { c.moveTo(-21, 4); c.quadraticCurveTo(-20, -12, 0, -13); c.quadraticCurveTo(20, -12, 21, 4); c.quadraticCurveTo(14, 0, 7, 4); c.quadraticCurveTo(0, 0, -7, 4); c.quadraticCurveTo(-14, 0, -21, 4); c.closePath(); }, P.cream, { k: 2,
      decal: (c) => { c.fillStyle = P.olive.b; c.beginPath(); c.moveTo(-7, 4); c.quadraticCurveTo(-6, -8, 0, -13); c.quadraticCurveTo(6, -8, 7, 4); c.closePath(); c.fill(); } });
    c.strokeStyle = ink; c.lineWidth = 1.2;
    for (const [x1, x2] of [[-20, -8], [-7, -4], [7, 4], [20, 8]]) { c.beginPath(); c.moveTo(x1, 4); c.lineTo(x2, 22); c.stroke(); }
    // crate
    S(c, (c) => D.rr(c, -11, 22, 22, 19, 2.6), P.olive, { k: 2,
      decal: (c) => { c.strokeStyle = P.cream.b; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-11, 22); c.lineTo(11, 41); c.moveTo(11, 22); c.lineTo(-11, 41); c.stroke(); c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -11, 30, 22, 1.6, 0); c.fill(); } });
    D.fill(c, (c) => D.circ(c, 8, 25, 1.5), Math.floor(t * 3) % 2 ? P.alarm.l : P.alarm.d);
    c.restore();
  };

  I.scrap_converter = (c, s) => {
    const t = s.t;
    // falling scrap
    for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1; c.save(); c.globalAlpha = A.bump(q); c.translate(-4 + i * 4, -26 + q * 14); c.rotate(q * 6 + i);
      D.flat(c, (c) => D.poly(c, [-2.4, -1.6, 2.4, -2, 1.6, 2, -2, 1.6]), i % 2 ? P.charcoal.l : P.cream.d, { lw: 1.2 }); c.restore(); }
    S(c, (c) => D.poly(c, [-14, -16, 14, -16, 6, -6, -6, -6]), P.teal, { k: 1.6 });
    S(c, (c) => D.rr(c, -15, -7, 30, 26, 3), P.charcoal, { k: 2.2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -15, 10, 30, 9, 0); c.fill(); c.beginPath(); c.fillStyle = R.hazard.b; for (let i = -16; i < 16; i += 6) { c.beginPath(); c.moveTo(i, 19); c.lineTo(i + 3, 19); c.lineTo(i + 6, 15); c.lineTo(i + 3, 15); c.fill(); } } });
    D.line(c, -15, 15, 15, 15, ink, 1.4);
    // spinning gear window
    c.save(); c.translate(-4, 2); c.rotate(t * 3);
    S(c, (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate((i / 6) * TAU); c.rect(-1.6, -7.4, 3.2, 3); c.restore(); } D.circ(c, 0, 0, 5.2); }, P.gold, { k: 0.8, h: 0.5, lw: 1.6 });
    D.fill(c, (c) => D.circ(c, 0, 0, 1.8), P.charcoal.d);
    c.restore();
    // chip popping out
    const q = (t * 0.6) % 1, cx = 15 + q * 10, cy = 4 - Math.sin(q * PI) * 12;
    c.save(); c.globalAlpha = 1 - A.seg(q, 0.8, 1); S(c, (c) => hexPath(c, cx, cy, 4.4, PI / 6), P.credit, { k: 1, lw: 1.8 }); c.restore();
    S(c, (c) => D.rr(c, 13, 0, 5, 7, 1.4), P.charcoal, { k: 0.8, lw: 1.8 });
  };

  /* ---------------- NEW: endless supplies, rapid stim, plate forge ---------------- */
  function goldNade(c, x, y, r, t, k = 0) {
    D.glow(c, x, y, r * 2.2, P.plasma.rgb, 0.3 + 0.15 * Math.sin(t * 6 + k));
    S(c, (c) => D.circ(c, x, y, r), P.gold, { k: 1.6, lw: 2, decal: (c) => { c.fillStyle = P.plasma.b; c.beginPath(); D.rr(c, x - r, y - r * 0.16, r * 2, r * 0.34, 0.6); c.fill(); } });
    S(c, (c) => D.rr(c, x - r * 0.36, y - r - 3.2, r * 0.72, 3.6, 1), P.charcoal, { k: 0.8, h: 0, lw: 1.7 });
  }
  I.infinite_ordnance = (c, s) => {
    const t = s.t;
    // strap
    c.beginPath(); c.moveTo(-26, 2); c.quadraticCurveTo(0, 20, 26, 2); c.lineWidth = 8; c.strokeStyle = ink; c.stroke(); c.lineWidth = 5; c.strokeStyle = P.olive.d; c.stroke();
    goldNade(c, -15, 4, 7.4, t, 0); goldNade(c, 15, 4, 7.4, t, 2); goldNade(c, 0, 9, 8.6, t, 1);
    // ∞ badge
    D.glow(c, 0, -15, 18, P.plasma.rgb, 0.55 + 0.2 * Math.sin(t * 4));
    c.save(); c.translate(0, -15); c.scale(1.25, 1);
    c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, d = 1 + Math.sin(a) ** 2; const x = (8.6 * Math.cos(a)) / d, y = (8.6 * Math.sin(a) * Math.cos(a)) / d; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath(); c.lineJoin = 'round'; c.lineWidth = 5.6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = P.plasma.b; c.stroke(); c.lineWidth = 1.1; c.strokeStyle = P.plasma.core; c.stroke();
    c.restore();
  };
  I.skeleton_keycard = (c, s) => {
    const t = s.t;
    D.glow(c, 0, 0, 30, P.heroShot.rgb, 0.3 + 0.15 * Math.sin(t * 3));
    rotd(c, 0, 0, -0.22, (c) => {
      S(c, (c) => D.rr(c, -19, -13, 38, 26, 4.4), P.tooth || P.cream, { k: 2.2,
        decal: (c) => {
          c.fillStyle = P.charcoal.b; c.beginPath(); D.rr(c, -19, -8.6, 38, 4.6, 0); c.fill();
          c.fillStyle = P.gold.b; c.beginPath(); D.rr(c, -15.6, 0.4, 8.4, 6.6, 1.4); c.fill(); c.fillStyle = P.gold.d; c.fillRect(-15.6, 3.2, 8.4, 0.9); c.fillRect(-11.8, 0.4, 0.9, 6.6);
          // skull stamp
          c.fillStyle = ink; c.beginPath(); D.circ(c, 8.6, 1.4, 5.6); c.fill(); c.beginPath(); D.rr(c, 5.4, 4.6, 6.4, 4.6, 1.2); c.fill();
          c.fillStyle = P.cream.l; c.beginPath(); D.circ(c, 6.4, 1.2, 1.6); D.circ(c, 10.8, 1.2, 1.6); c.fill();
          c.fillRect(6.4, 6.6, 1, 2.6); c.fillRect(8.2, 6.6, 1, 2.6); c.fillRect(10, 6.6, 1, 2.6);
        } });
      // key teeth along the end
      S(c, (c) => D.rpoly(c, [19, -6, 25, -6, 25, -2, 23, -2, 23, 1, 25, 1, 25, 6, 19, 6], 0.8), P.tooth || P.cream, { k: 1, lw: 1.9 });
    });
  };
  I.rapid_stim = (c, s) => {
    const t = s.t;
    c.save(); c.scale(1.22, 1.22);
    rotd(c, 0, 0, -PI / 4, (c) => {
      D.line(c, 18, 0, 27, 0, ink, 3.2); D.line(c, 18, 0, 27, 0, R.silver.l, 1.2);
      S(c, (c) => D.rr(c, -26, -3, 8, 6, 1.4), P.plasma, { k: 1, lw: 2 });
      S(c, (c) => D.rr(c, -20, -7.5, 34, 15, 4), P.cream, { k: 2.2,
        decal: (c) => {
          c.beginPath(); c.fillStyle = P.plasma.d; D.rr(c, -12, -4, 20, 8, 3); c.fill();
          const lv = 0.7 + 0.25 * Math.sin(t * 3);
          c.beginPath(); c.fillStyle = P.plasma.b; D.rr(c, -12, -4, 20 * lv, 8, 3); c.fill();
          c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.65)'; D.rr(c, -10, -3, 16 * lv, 1.6, 0.8); c.fill();
          c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, 9, -7.5, 5, 15, 0); c.fill();
        } });
      D.stroke(c, (c) => D.rr(c, -12, -4, 20, 8, 3), ink, 1.3);
      S(c, (c) => D.rr(c, 13, -5, 6, 10, 2), P.charcoal, { k: 1, lw: 2 });
    });
    c.restore();
    // speed chevrons
    const q = (t * 1.6) % 1;
    for (let i = 0; i < 2; i++) { const x = -26 + i * 7 + q * 4; c.save(); c.globalAlpha = 1 - q * 0.6; c.beginPath(); c.moveTo(x, -24); c.lineTo(x + 5, -19); c.lineTo(x, -14); c.lineWidth = 4.4; c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = P.plasma.b; c.stroke(); c.restore(); }
  };
  function armorHeart(c, x, y, k) {
    const path = (c) => { c.moveTo(x, y + 9 * k); c.bezierCurveTo(x - 14 * k, y - 1 * k, x - 9 * k, y - 12 * k, x, y - 6 * k); c.bezierCurveTo(x + 9 * k, y - 12 * k, x + 14 * k, y - 1 * k, x, y + 9 * k); c.closePath(); };
    S(c, path, P.shield, { k: 2, lw: 2.2, decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); D.ell(c, x - 4.6 * k, y - 4.6 * k, 2.6 * k, 1.6 * k); c.fill(); } });
  }
  I.plate_forge = (c, s) => {
    const t = s.t, hit = (t * 0.9) % 1, flash = hit < 0.12 ? 1 - hit / 0.12 : 0;
    // anvil
    S(c, (c) => D.rpoly(c, [-20, 6, 18, 6, 26, 1, 26, 4, 14, 12, 10, 12, 10, 18, 15, 22, -13, 22, -8, 18, -8, 12, -14, 12], [1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2]), P.charcoal, { k: 2.2 });
    D.glow(c, 0, -2, 26, P.shield.rgb, 0.4 + 0.5 * flash);
    armorHeart(c, 0, -4, 1.2);
    if (flash > 0) for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.45, r = 12 + (1 - flash) * 14; D.star(c, Math.cos(a) * r, -6 + Math.sin(a) * r, 2.4 * flash + 0.6, '#ffd87a', 4, 0.35); }
  };

  /* =================================================================
     REGISTER ICONS
     ================================================================= */
  const BOX = [-34, -36, 34, 36];
  const LIST = [
    // id, name, kind, effect, role
    ['overclock', 'Overclock', 'passive', 'Huge fire rate · overheats', 'Stat · Fire rate way up, but shooting heats the gun: a full meter locks the trigger until it cools all the way down.'],
    ['hollow_point', 'Hollow-Point Mag', 'passive', 'Damage up', 'Stat · Each shot hits harder.'],
    ['servo_boots', 'Servo Greaves', 'passive', 'Speed up', 'Stat · Faster movement.'],
    ['long_barrel', 'Long Barrel', 'passive', 'Range + shot speed up', 'Stat · Shots fly farther and faster.'],
    ['ration', 'Field Ration', 'passive', '+1 max health', 'Stat · Adds a heart container and heals it.'],
    ['nebula_fizz', 'Nebula Fizz', 'passive', 'Speed + fire rate up', 'Stat · Small boost to two stats.'],
    ['mutagen', 'Mutagen Vial', 'passive', 'All stats up', 'Stat · Every stat up; the player grows bigger.'],
    ['heavy_plating', 'Heavy Plating', 'passive', '+2 health, speed down', 'Stat · Tanky trade-off.'],
    ['lucky_chip', 'Lucky Chip', 'passive', 'Luck up', 'Stat · Better drop and proc odds.'],
    ['adrenal', 'Adrenal Gland', 'passive', 'Hurt = damage up', 'Stat · Taking a hit boosts damage for the room.'],
    ['tri_barrel', 'Tri-Barrel', 'passive', 'Triple shot', 'Shot mod · Fires 3 shots in a fan.'],
    ['quad_array', 'Quad Array', 'passive', 'Quad shot', 'Shot mod · Fires 4 shots at once; fire rate down.'],
    ['seeker', 'Seeker Module', 'passive', 'Homing shots', 'Shot mod · Shots curve toward enemies.'],
    ['ricochet', 'Ricochet Rounds', 'passive', 'Bouncing shots', 'Shot mod · Shots bounce off walls and rocks.'],
    ['piercer', 'Piercer Tips', 'passive', 'Piercing shots', 'Shot mod · Shots pass through enemies.'],
    ['plasma_lance', 'Plasma Lance', 'passive', 'Continuous laser', 'Shot mod · Replaces shots with a beam.'],
    ['charge_coil', 'Charge Coil', 'passive', 'Charged mega beam', 'Shot mod · Hold fire to charge a huge beam.'],
    ['rocket_pod', 'Rocket Pod', 'passive', 'Explosive rockets', 'Shot mod · Shots become rockets that explode.'],
    ['orbital_uplink', 'Orbital Uplink', 'passive', 'Targeted strikes', 'Shot mod · Steer a reticle; strikes land on it.'],
    ['gyro_ring', 'Gyro Ring', 'passive', 'Orbiting shots', 'Shot mod · Shots circle around you.'],
    ['cryo', 'Cryo Rounds', 'passive', 'Freezing shots', 'Shot mod · Chance to slow and freeze.'],
    ['toxin', 'Toxin Rounds', 'passive', 'Poison shots', 'Shot mod · Hits poison for damage over time.'],
    ['incendiary', 'Incendiary Rounds', 'passive', 'Burning shots', 'Shot mod · Hits set enemies on fire.'],
    ['arc_coil', 'Arc Coil', 'passive', 'Chain lightning', 'Shot mod · Hits arc to nearby enemies.'],
    ['splitter', 'Splitter Shells', 'passive', 'Shots split on hit', 'Shot mod · Impacts burst into 3 small shots.'],
    ['mega_slug', 'Mega Slug', 'passive', 'Huge slow shots', 'Shot mod · Giant shots, big damage, slower fire.'],
    ['wave_emitter', 'Wave Emitter', 'passive', 'Wavy shots', 'Shot mod · Shots travel in a sine wave.'],
    ['phase_rounds', 'Phase Rounds', 'passive', 'Shots pass walls', 'Shot mod · Spectral shots ignore obstacles.'],
    ['ring_projector', 'Ring Projector', 'passive', 'Laser rings', 'Shot mod · Fires expanding laser rings.'],
    ['arc_blade', 'Arc Blade', 'passive', 'Boomerang blade', 'Shot mod · Throw a blade that returns.'],
    ['flak_choke', 'Flak Choke', 'passive', 'Shotgun burst', 'Shot mod · Short-range spread of pellets.'],
    ['aegis', 'Aegis Projector', 'passive', 'Block 1 hit per room', 'Defense · A shield that pops on the first hit.'],
    ['jump_jets', 'Jump Jets', 'passive', 'Flight', 'Utility · Fly over pits, spikes and rocks.'],
    ['mag_gauntlet', 'Mag Gauntlet', 'passive', 'Pickup magnet', 'Utility · Pickups drift toward you.'],
    ['scanner_visor', 'Scanner Visor', 'passive', 'Map + secret rooms revealed', 'Utility · Shows the floor layout, icons and the secret room.'],
    ['infinite_ordnance', 'Infinite Ordnance', 'passive', 'Endless grenades', 'Utility · Grenades never run out (fusion charges). Grenades stop dropping.'],
    ['skeleton_keycard', 'Skeleton Keycard', 'passive', 'Endless keycards', 'Utility · Opens every locked door and chest for free. Keycards stop dropping.'],
    ['quartermaster_card', 'Quartermaster Card', 'passive', 'Shop discount', 'Utility · Shop prices drop.'],
    ['cluster_charges', 'Cluster Charges', 'passive', 'Grenades split', 'Grenade mod · Blasts throw mini grenades.'],
    ['sticky_charges', 'Sticky Charges', 'passive', 'Grenades stick', 'Grenade mod · Grenades glue to enemies.'],
    ['nano_repair', 'Nano Repair', 'passive', 'Slow regen', 'Defense · Slowly rebuilds health.'],
    ['reroll_matrix', 'Reroll Matrix', 'active', 'Reroll items', 'Active · Rerolls every pedestal item in the room.'],
    ['recall_beacon', 'Recall Beacon', 'active', 'Teleport', 'Active · Warps you to a random room.'],
    ['combat_stim', 'Combat Stim', 'active', 'Temp damage up', 'Active · Big damage boost for the room.'],
    ['rapid_stim', 'Rapid Stim', 'active', 'Temp fire rate up', 'Active · Big fire-rate boost for 8 seconds.'],
    ['plate_forge', 'Plate Forge', 'active', '+2 armor', 'Active · Hammers out two armor hearts (3 room charges).'],
    ['emp_burst', 'EMP Burst', 'active', 'Damage all enemies', 'Active · Shocks everything in the room.'],
    ['holo_decoy', 'Holo Decoy', 'active', 'Decoy', 'Active · Enemies chase a hologram.'],
    ['chrono_dilator', 'Chrono Dilator', 'active', 'Slow time', 'Active · Enemies and shots slow down.'],
    ['supply_beacon', 'Supply Beacon', 'active', 'Spawn pickups', 'Active · Calls in a supply drop.'],
    ['scrap_converter', 'Scrap Converter', 'active', 'Items to pickups', 'Active · Turns an item into credits and pickups.'],
  ];
  LIST.forEach(([id, name, kind, effect, role]) => {
    const fn = I[id];
    if (!fn) { console.warn('missing icon', id); return; }
    ART.register({
      id: 'item.' + id, cat: 'items', name, kind, effect, role,
      box: BOX,
      states: { idle: { dur: 2, loop: true, frames: 8 } },
      draw(c, s) {
        const bob = Math.sin(s.p * TAU) * 1.6;
        c.save(); c.translate(0, bob);
        sweep(c, BOX, (cc) => fn(cc, s), A.seg(s.p, 0.5, 0.85));
        c.restore();
      },
    });
  });
  ART.ITEM_ICONS = I;

  /* =================================================================
     FAMILIARS — origin = ground under the buddy. Flyers hover.
     ================================================================= */
  const FBOX = [-30, -56, 30, 10];
  function fstate(s) { return { t: s.t, p: s.p, st: s.state }; }

  function scoutDrone(c, s) {
    const { t, p, st } = fstate(s);
    const h = 26 + Math.sin(t * 3) * 2;
    const tilt = st === 'move' ? 0.22 : 0;
    const rc = st === 'attack' ? (p < 0.1 ? p / 0.1 : 1 - A.easeOut(A.seg(p, 0.1, 0.7))) : 0;
    D.shadow(c, 0, 0, 10, 3.2, 0.26);
    c.save(); c.translate(-rc * 2, -h); c.rotate(tilt);
    // rotors
    for (const sg of [-1, 1]) {
      D.line(c, sg * 4, -7, sg * 14, -11, ink, 4.2); D.line(c, sg * 4, -7, sg * 14, -11, P.charcoal.l, 1.8);
      const w = 7 + Math.sin(t * 60 + sg) * 2;
      c.save(); c.globalAlpha = 0.55; c.beginPath(); D.ell(c, sg * 14, -12.5, w, 1.8); c.fillStyle = P.cream.l; c.fill(); c.restore();
      D.flat(c, (c) => D.circ(c, sg * 14, -12, 1.8), P.charcoal.b, { lw: 1.4 });
    }
    // gun under
    S(c, (c) => D.rr(c, -2, 6, 12, 4.4, 1.4), P.charcoal, { k: 0.8, lw: 1.8 });
    S(c, (c) => D.circ(c, 0, 0, 9.5), P.olive, { k: 2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, -10, 1, 20, 4, 0); c.fill(); c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -8, -6, 2.6, 5, 1); c.fill(); } });
    const squint = st === 'attack' && p < 0.5;
    S(c, (c) => D.circ(c, 4.2, -1, 4.4), P.gold, { k: 1, lw: 2,
      decal: (c) => { c.fillStyle = P.visorEye; squint ? D.rr(c, 3.4, -1.6, 3.4, 1.6, 0.8) : D.rr(c, 4, -3.4, 2.4, 4.4, 1.2); c.fill(); c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.6)'; D.circ(c, 2.6, -3, 1); c.fill(); } });
    if (st === 'attack') {
      const f = p < 0.25 ? 1 - p / 0.25 : 0;
      if (f > 0) { D.glow(c, 12, 8, 10, P.heroShot.rgb, f); D.star(c, 13, 8, 4 * f + 1, P.heroShot.b, 4, 0.35); }
      const q = p; D.orb(c, 14 + q * 24, 8, 2.8, P.heroShot, 1 - A.seg(q, 0.7, 1));
    }
    c.restore();
  }

  function guardianOrb(c, s) {
    const { t, p, st } = fstate(s);
    const h = 22 + Math.sin(t * 2.4) * 2;
    D.shadow(c, 0, 0, 9, 3, 0.24);
    c.save(); c.translate(0, -h);
    if (st === 'move') c.translate(Math.sin(t * 8) * 0.6, 0);
    D.glow(c, 0, 0, 22, P.shield.rgb, 0.7);
    // cage ring back
    const ring = (front) => {
      c.save(); c.rotate(Math.sin(t * 1.4) * 0.45);
      c.beginPath(); D.ell(c, 0, 0, 12.5, 5, 0, front ? 0 : PI, front ? PI : TAU);
      c.lineWidth = 5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = P.charcoal.l; c.stroke();
      c.restore();
    };
    ring(false);
    c.save(); c.rotate(Math.sin(t * 1.4) * 0.45);
    { const a = t * 2.2, x = Math.cos(a) * 12.5, y = Math.sin(a) * 5; if (y <= 0) S(c, (c) => D.circ(c, x, y, 2.6), P.cream, { k: 0.6, lw: 1.6 }); }
    c.restore();
    S(c, (c) => D.circ(c, 0, 0, 8.6), P.shield, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.7)'; D.ell(c, -3, -3.4, 2.6, 1.6, -0.6); c.fill(); } });
    D.fill(c, (c) => D.circ(c, 0, 0, 3.4), P.shield.ll);
    ring(true);
    c.save(); c.rotate(Math.sin(t * 1.4) * 0.45);
    { const a = t * 2.2, x = Math.cos(a) * 12.5, y = Math.sin(a) * 5; if (y > 0) S(c, (c) => D.circ(c, x, y, 2.6), P.cream, { k: 0.6, lw: 1.6 }); }
    c.restore();
    if (st === 'attack') {
      const q = p; c.save(); c.globalAlpha = 1 - q;
      c.beginPath(); hexPath(c, 0, 0, 12 + q * 14, PI / 6); c.lineWidth = 3; c.strokeStyle = P.shield.l; c.stroke(); c.restore();
      if (q < 0.2) D.star(c, 0, 0, 14 * (1 - q * 5), P.shield.ll, 4, 0.2);
    }
    c.restore();
  }

  function turretBud(c, s) {
    const { t, p, st } = fstate(s);
    const walk = st === 'move' ? t * 2 / s.dur : 0;
    const bob = st === 'move' ? -Math.abs(Math.sin(walk * PI)) * 1.6 : Math.sin(t * 2.6) * 0.5;
    const look = 0, glance = st === 'idle' ? Math.sin(t * 1.3) * 2.4 : 0;
    const rc = st === 'attack' ? (p < 0.1 ? p / 0.1 : 1 - A.easeOut(A.seg(p, 0.1, 0.7))) : 0;
    D.shadow(c, 0, 0, 12, 3.6);
    // legs
    for (const sg of [-1, 1]) {
      const lift = st === 'move' ? Math.max(0, Math.sin(walk * PI + (sg > 0 ? 0 : PI))) * 3 : 0;
      S(c, (c) => D.rr(c, sg * 6 - 3, -9 - lift, 6, 9, 2), P.charcoal, { k: 1, lw: 2 });
      S(c, (c) => D.rr(c, sg * 6 - 4.6, -3.6 - lift, 9.2, 4.2, 1.8), P.olive, { k: 0.8, lw: 1.8 });
    }
    c.save(); c.translate(0, bob);
    S(c, (c) => D.rr(c, -10, -16, 20, 9, 3), P.teal, { k: 1.4, lw: 2.2 });
    c.save(); c.translate(0, -21); c.rotate(look);
    // barrel
    S(c, (c) => D.rr(c, 5 - rc * 2.4, -2.6, 13, 5.2, 1.4), P.charcoal, { k: 1, lw: 2 });
    S(c, (c) => D.rr(c, 15 - rc * 2.4, -3.4, 4, 6.8, 1.2), P.charcoal, { k: 0.6, lw: 1.8 });
    S(c, (c) => { c.moveTo(-11, 4); c.lineTo(-11, -1); c.quadraticCurveTo(-11, -12, 0, -12); c.quadraticCurveTo(11, -12, 11, -1); c.lineTo(11, 4); c.closePath(); }, P.olive, { k: 1.8,
      decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -1.3, -12, 2.6, 6, 0.8); c.fill(); } });
    S(c, (c) => D.rr(c, -7, -5.4, 14, 5, 2.4), P.gold, { k: 0.8, lw: 1.8,
      decal: (c) => { c.fillStyle = P.visorEye; const sq = st === 'attack' && p < 0.5; sq ? D.rr(c, 1, -3.4, 4.4, 1.4, 0.7) : D.rr(c, 0.4 + glance, -4.6, 2.2, 3.4, 1); c.fill(); } });
    if (st === 'attack') {
      const f = p < 0.22 ? 1 - p / 0.22 : 0;
      if (f > 0) { D.glow(c, 21, 0, 10, P.heroShot.rgb, f); D.star(c, 22, 0, 5 * f + 1, P.heroShot.b, 4, 0.34); }
    }
    c.restore();
    c.restore();
  }

  function nibbles(c, s) {
    const { t, p, st } = fstate(s);
    const F = R.fur;
    let hop = 0, sx = 1, sy = 1, lunge = 0;
    if (st === 'move') { const q = (t / s.dur * 2) % 1; hop = Math.sin(q * PI) * 6; const sq = A.bump(A.seg(q, 0.85, 1)) + A.bump(A.seg(q, 0, 0.1)); sy = 1 - 0.12 * sq + 0.06 * Math.sin(q * PI); sx = 2 - sy; }
    if (st === 'attack') { lunge = A.bump(A.seg(p, 0.1, 0.6)) * 5; hop = A.bump(A.seg(p, 0.05, 0.45)) * 4; }
    if (st === 'idle') { sy = 1 + Math.sin(t * 3) * 0.02; sx = 2 - sy; }
    D.shadow(c, lunge * 0.5, 0, 13 * (1 - hop * 0.02), 3.8);
    c.save(); c.translate(lunge, -hop); c.scale(sx, sy);
    // feet
    for (const sg of [-1, 1]) S(c, (c) => D.ell(c, sg * 6, -1.6, 3.6, 2.4), R.pink, { k: 0.6, h: 0, lw: 1.8 });
    // tail nub
    S(c, (c) => D.circ(c, -12, -9, 2.6), F, { k: 0.6, h: 0, lw: 1.8 });
    // body
    const body = (c) => D.ell(c, 0, -11, 13, 11.5);
    S(c, body, F, { k: 2.2, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.l; D.ell(c, 0, -6, 8.4, 6.6); c.fill(); } });
    // ears
    const tw = st === 'idle' && (t % 2.2) > 1.8 ? 0.3 : 0;
    for (const sg of [-1, 1]) {
      c.save(); c.translate(sg * 8, -21); c.rotate(sg * (0.3 + (sg > 0 ? tw : 0)));
      S(c, (c) => D.ell(c, 0, 0, 3.8, 3.4), F, { k: 0.6, h: 0, lw: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = R.pink.b; D.ell(c, 0, 0.3, 2.2, 1.9); c.fill(); } });
      c.restore();
    }
    // face
    const blink = st === 'idle' && (t % 2.6) > 2.45;
    const chew = st === 'idle' ? Math.max(0, Math.sin(t * 14)) * (Math.sin(t * 1.3) > 0 ? 1 : 0) : 0;
    for (const sg of [-1, 1]) { // cheeks
      S(c, (c) => D.ell(c, sg * 7.4, -10 + chew * 0.4, 4.2 + chew * 0.6, 3.6 + chew * 0.4), P.cream, { k: 0.6, h: 0, lw: 0 });
      c.save(); c.globalAlpha = 0.55; D.fill(c, (c) => D.ell(c, sg * 7.6, -9.6, 2.2, 1.3), R.pink.d); c.restore();
    }
    for (const sg of [-1, 1]) {
      if (blink) D.line(c, sg * 4.4 - 1.6, -14, sg * 4.4 + 1.6, -14, ink, 1.4);
      else { D.fill(c, (c) => D.ell(c, sg * 4.4, -14.4, 1.8, 2.2), ink); D.fill(c, (c) => D.circ(c, sg * 4.4 - 0.6, -15.2, 0.75), '#ffffff'); }
    }
    const bite = st === 'attack' ? A.bump(A.seg(p, 0.12, 0.55)) : 0;
    D.fill(c, (c) => D.ell(c, 0, -11.6, 1.5, 1), R.pink.d);
    if (bite > 0.05) {
      S(c, (c) => D.ell(c, 0, -7.6 + bite, 3.4, 1 + bite * 3.4), { d: '#4a1a24', b: '#6e2433', l: '#8a3444' }, { k: 0.5, h: 0, lw: 1.4 });
      S(c, (c) => D.rr(c, -2.2, -9.6, 4.4, 3.2, 0.8), P.tooth, { k: 0.4, h: 0, lw: 1.1, decal: (c) => { c.fillStyle = P.tooth.d; c.fillRect(-0.2, -9.6, 0.4, 3.2); } });
    } else {
      c.beginPath(); c.moveTo(-2, -10); c.quadraticCurveTo(-1, -8.6, 0, -10); c.quadraticCurveTo(1, -8.6, 2, -10); c.lineWidth = 1.1; c.strokeStyle = ink; c.stroke();
      S(c, (c) => D.rr(c, -1.3, -9.8, 2.6, 2, 0.6), P.tooth, { k: 0.3, h: 0, lw: 0.9 });
    }
    // paws
    for (const sg of [-1, 1]) S(c, (c) => D.ell(c, sg * 4, -4.2 + (chew && sg < 0 ? -1 : 0), 2.4, 1.8), R.pink, { k: 0.4, h: 0, lw: 1.4 });
    // bubble helmet
    c.beginPath(); D.circ(c, 0, -13, 17.6); c.fillStyle = 'rgba(190,235,255,0.16)'; c.fill(); c.lineWidth = D.LW; c.strokeStyle = ink; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(214,240,255,0.7)'; c.beginPath(); D.circ(c, 0, -13, 16); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(-12, -20); c.quadraticCurveTo(-9, -27, -2, -28); c.lineTo(-1, -26.6); c.quadraticCurveTo(-7, -25, -10, -19); c.closePath(); c.fill();
    // helmet collar + antenna
    S(c, (c) => D.rr(c, -12, -2.4, 24, 4.6, 2.2), P.olive, { k: 0.8, lw: 2, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -1.4, -2.4, 2.8, 4.6, 0); c.fill(); } });
    const sway = Math.sin(t * 4) * 0.15 + (st === 'move' ? -0.25 : 0);
    c.save(); c.translate(9, -28); c.rotate(0.35 + sway);
    D.line(c, 0, 0, 0, -8, ink, 2.6); D.line(c, 0, 0, 0, -8, P.charcoal.l, 1);
    D.glow(c, 0, -9.4, 6, P.heroShot.rgb, 0.6 + 0.4 * Math.sin(t * 5));
    D.flat(c, (c) => D.circ(c, 0, -9.4, 2.1), P.gold.b, { lw: 1.4 });
    c.restore();
    if (st === 'attack' && bite > 0.7) { D.star(c, 14, -10, 5, P.cream.l, 4, 0.3); D.star(c, 12, -2, 3, P.cream.l, 4, 0.3); }
    c.restore();
  }

  function laserWisp(c, s) {
    const { t, p, st } = fstate(s);
    const h = 26 + Math.sin(t * 2.2) * 2.4;
    D.shadow(c, 0, 0, 7, 2.4, 0.22);
    c.save(); c.translate(0, -h);
    D.glow(c, 0, 0, 22, P.heroShot.rgb, 0.8);
    for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * TAU / 3; D.orb(c, Math.cos(a) * 12, Math.sin(a) * 4.6, 1.6, P.heroShot, 1); }
    c.save(); c.rotate(Math.sin(t * 1.5) * 0.1);
    const crys = (c) => D.poly(c, [0, -12, 6.6, -2, 0, 11, -6.6, -2]);
    S(c, crys, { d: P.gold.d, b: P.gold.l, l: P.cream.l }, { k: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.65)'; D.poly(c, [0, -12, -6.6, -2, -2, -2]); c.fill(); c.beginPath(); c.fillStyle = 'rgba(194,117,16,0.35)'; D.poly(c, [0, 11, 6.6, -2, 2, -2]); c.fill(); } });
    D.stroke(c, (c) => { c.moveTo(-6.6, -2); c.lineTo(6.6, -2); c.moveTo(0, -12); c.lineTo(0, 11); }, P.gold.d, 0.9);
    c.restore();
    if (st === 'attack') {
      const on = A.seg(p, 0.15, 0.3) * (1 - A.seg(p, 0.75, 0.95));
      if (on > 0) {
        const w = (2.6 + Math.sin(t * 40)) * on;
        D.glow(c, 18, 0, 16, P.heroShot.rgb, on);
        c.fillStyle = P.heroShot.b; c.beginPath(); D.rr(c, 6, -w, 26, w * 2, w); c.fill();
        c.fillStyle = P.heroShot.core; c.beginPath(); D.rr(c, 6, -w * 0.4, 26, w * 0.8, w * 0.4); c.fill();
      }
      if (p < 0.2) D.glow(c, 0, 0, 14 * (p / 0.2), P.heroShot.rgb, 1);
    }
    c.restore();
  }

  function patchBot(c, s) {
    const { t, p, st } = fstate(s);
    const h = 18 + Math.sin(t * 3.2) * 1.6;
    const tilt = st === 'move' ? 0.18 : Math.sin(t * 1.6) * 0.04;
    D.shadow(c, 0, 0, 10, 3, 0.26);
    c.save(); c.translate(0, -h); c.rotate(tilt);
    // thruster
    const fl = 0.8 + 0.2 * Math.sin(t * 30);
    D.glow(c, 0, 12, 8, P.heroShot.rgb, 0.7);
    c.beginPath(); c.moveTo(-2.4, 9); c.quadraticCurveTo(0, 9 + 9 * fl, 2.4, 9); c.closePath(); c.fillStyle = P.heroShot.b; c.fill();
    S(c, (c) => D.rr(c, -4, 6, 8, 4.4, 1.4), P.charcoal, { k: 0.8, lw: 1.8 });
    // arm
    const armUp = st === 'attack' ? A.easeOutBack(A.seg(p, 0, 0.3)) * (1 - A.seg(p, 0.8, 1)) : 0;
    const ax = 10 + armUp * 2, ay = 2 - armUp * 14;
    D.line(c, 7, 1, ax, ay, ink, 4); D.line(c, 7, 1, ax, ay, P.teal.b, 2);
    // body
    S(c, (c) => D.rr(c, -10, -10, 20, 18, 7), P.cream, { k: 2,
      decal: (c) => { c.beginPath(); c.fillStyle = P.health.b; D.rr(c, -2, 1, 4, 7, 0.8); c.fill(); D.rr(c, -3.6, 2.6, 7.2, 3.8, 0.8); c.fill(); } });
    // visor screen
    S(c, (c) => D.rr(c, -7, -7, 14, 7, 3), P.teal, { k: 0.8, lw: 1.8,
      decal: (c) => {
        c.fillStyle = P.plasma.b;
        if (st === 'attack' && armUp > 0.5) { c.strokeStyle = P.plasma.b; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4.6, -3); c.quadraticCurveTo(-3, -5.4, -1.4, -3); c.moveTo(1.4, -3); c.quadraticCurveTo(3, -5.4, 4.6, -3); c.stroke(); }
        else if ((t % 3) > 2.85) { D.rr(c, -4.6, -3.8, 3, 0.9, 0.4); D.rr(c, 1.6, -3.8, 3, 0.9, 0.4); c.fill(); }
        else { D.rr(c, -4, -5.4, 2, 3.4, 1); D.rr(c, 2, -5.4, 2, 3.4, 1); c.fill(); }
      } });
    // antenna
    D.line(c, -6, -10, -8, -15, ink, 2.4); D.fill(c, (c) => D.circ(c, -8, -15.6, 1.6), (t % 1) < 0.5 ? P.health.l : P.health.d);
    // held heart
    if (armUp > 0.1) {
      c.save(); c.translate(ax, ay - 5); const sc = 0.5 + 0.5 * armUp; c.scale(sc, sc);
      D.glow(c, 0, 0, 14, '120,255,170', armUp);
      S(c, (c) => heartPath(c, 0, 0, 5.6), P.health, { k: 1.2, lw: 1.8 });
      c.restore();
      const q = A.seg(p, 0.35, 1);
      if (q > 0) { c.save(); c.globalAlpha = 1 - q; c.beginPath(); D.circ(c, ax, ay - 5, 6 + q * 20); c.lineWidth = 2.4; c.strokeStyle = '#7dffb0'; c.stroke(); c.restore();
        for (let i = 0; i < 3; i++) D.star(c, ax - 10 + i * 10, ay - 10 - q * 12 - i * 2, 2.6 * (1 - q), '#c8ffd8', 4, 0.3); }
    }
    D.flat(c, (c) => D.circ(c, ax, ay, 2.4), P.charcoal.b, { lw: 1.6 });
    c.restore();
  }

  const FAM = [
    ['scout_drone', 'Scout Drone', 'Follows you and fires gold rounds at enemies.', 'Shooting buddy', scoutDrone],
    ['guardian_orb', 'Guardian Orb', 'Orbits you and blocks enemy shots.', 'Orbital shield', guardianOrb],
    ['turret_bud', 'Turret Bud', 'Waddles behind you and fires when you fire.', 'Turret buddy', turretBud],
    ['nibbles', 'Nibbles', 'A space hamster in a bubble helmet. Chomps enemies for contact damage.', 'Chomping buddy', nibbles],
    ['laser_wisp', 'Laser Wisp', 'Floating crystal that fires short laser beams.', 'Laser buddy', laserWisp],
    ['patch', 'Patch', 'Medic bot. Sometimes drops a heart after a room clears.', 'Healing buddy', patchBot],
  ];
  FAM.forEach(([id, name, role, effect, fn]) => {
    ART.register({
      id: 'familiar.' + id, cat: 'items', name, kind: 'familiar', effect, role: 'Familiar · ' + role,
      box: FBOX,
      states: {
        idle: { dur: 2.4, loop: true, frames: 12 },
        move: { dur: 0.6, loop: true, frames: 8 },
        attack: { dur: 0.6, loop: true, frames: 8 },
      },
      draw: fn,
    });
  });
})();
