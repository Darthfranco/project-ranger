/* =====================================================================
   ENEMIES — the hive ecosystem.
   Every alien is built from the same 5 ramps (flesh · chitin · bile ·
   membrane · tooth) + acid bio-glow eyes, so the whole roster reads as
   one species family against the olive/teal hero.
   Enemy energy = MAGENTA (P.enemyShot). Alien blood = BILE.
   s.variant === 1 -> ELITE recolor (ember-red flesh, amber glow & shots).
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;

  /* ------------------------------------------------------------ RAMPS */
  const FIRE = { core: '#fff6d8', b: '#ffb43a', d: '#e0560f', rgb: '255,150,50' };
  const SMOKE = { d: '#2e2a33', b: '#4a4552', l: '#67616f' };
  const ELITE_SHOT = { core: '#fff1d6', b: '#ff8a2a', d: '#b8400a', rgb: '255,140,50' };
  const RUB = { dd: '#1f1d23', d: '#2e2b33', b: '#47434e', l: '#625d6a', ll: '#7d7886' };
  const SAC = { dd: '#4e2440', d: '#9c5a7c', b: '#d79cb6', l: '#efc4d6', ll: '#fff0f6' };
  /* GOO — alien blood. Deeper, glossier than the acid glow so pools and gibs
     never compete with eyes / shots. Shared with bosses + floor decals (ART.GOO). */
  const GOO = { dd: '#1b2b0b', d: '#335416', b: '#57841f', l: '#89bb2e', ll: '#d9f39a', rgb: '137,187,46' };
  const JELLY = { dd: '#24400e', d: '#437018', b: '#6fa326', l: '#a3d63c', ll: '#e8fbb6' };
  ART.GOO = GOO; ART.JELLY = JELLY;
  // chitin one value-step lighter than the palette base so shells read on dark decks
  const CHITIN = { dd: '#1f1529', d: '#36264a', b: '#54396f', l: '#785898', ll: '#a083be' };
  const BASE = {
    sac: SAC, flesh: P.flesh, chitin: CHITIN, bile: GOO, mem: P.membrane, tooth: P.tooth,
    glow: P.acid, iris: { d: P.acid.d, b: P.acid.b, l: P.acid.core }, shot: P.enemyShot, jelly: JELLY,
  };
  const ELITE = {
    sac: D.tintRamp(SAC, '#ff6a2a', 0.3), flesh: D.tintRamp(P.flesh, '#ff2d1f', 0.4),
    chitin: D.tintRamp(CHITIN, '#3a0a10', 0.5),
    bile: GOO, mem: D.tintRamp(P.membrane, '#ff4a1f', 0.35), tooth: P.tooth,
    glow: { core: '#fff2d6', b: '#ffb23a', d: '#d0600e', rgb: '255,170,60' },
    iris: { d: '#c0600e', b: '#ffb23a', l: '#fff2d6' }, shot: ELITE_SHOT,
    jelly: D.tintRamp(JELLY, '#ff6a1a', 0.55),
  };
  const RAMPS = (s) => (s.variant === 1 ? ELITE : BASE);

  /* ---------------------------------------------------------- HELPERS */
  function withLight(rot, sx, sy, fn) {
    const L = D.LIGHT, ox = L[0], oy = L[1];
    const c = Math.cos(-rot), s = Math.sin(-rot);
    L[0] = (c * ox - s * oy) * (Math.sign(sx) || 1); L[1] = (s * ox + c * oy) * (Math.sign(sy) || 1);
    try { fn(); } finally { L[0] = ox; L[1] = oy; }
  }
  function mirrored(c, on, fn) {
    if (!on) return fn();
    c.save(); c.scale(-1, 1); withLight(0, -1, 1, fn); c.restore();
  }
  const facing = (s) => (s.dir === 'left' ? -1 : 1);

  // tapered tube along a quadratic curve — tails, tentacles, talons, roots
  function tubePath(c, x0, y0, cx, cy, x1, y1, w0, w1, n = 12) {
    const L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
      const len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const w = (w0 + (w1 - w0) * t) / 2;
      L.push([x + nx * w, y + ny * w]); R.push([x - nx * w, y - ny * w]);
    }
    c.moveTo(L[0][0], L[0][1]);
    for (const p of L) c.lineTo(p[0], p[1]);
    const ex = (L[n][0] + R[n][0]) / 2, ey = (L[n][1] + R[n][1]) / 2;
    if (w1 > 0.6) c.arc(ex, ey, w1 / 2, Math.atan2(L[n][1] - ey, L[n][0] - ex), Math.atan2(R[n][1] - ey, R[n][0] - ex), true);
    for (let i = n; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    const sx = (L[0][0] + R[0][0]) / 2, sy = (L[0][1] + R[0][1]) / 2;
    c.arc(sx, sy, w0 / 2, Math.atan2(R[0][1] - sy, R[0][0] - sx), Math.atan2(L[0][1] - sy, L[0][0] - sx), true);
    c.closePath();
  }
  const tube = (c, ramp, x0, y0, cx, cy, x1, y1, w0, w1, lw = 2) =>
    D.solid(c, (cc) => tubePath(cc, x0, y0, cx, cy, x1, y1, w0, w1), ramp, { k: Math.max(0.8, w0 * 0.22), h: 0.5, lw });

  /**
   * Alien eye: tooth sclera, acid iris, ink pupil, white glint.
   * o: R, look [x,y], lid 0..1, brow (signed slant), vbrow (V-shaped angry lid), slit, irisR, lidCol
   */
  function eye(c, x, y, r, o = {}) {
    const Rm = o.R || BASE, lk = o.look || [0, 0], lid = A.clamp(o.lid || 0);
    const lw = Math.min(D.LW * 0.9, Math.max(1.2, r * 0.42));
    const path = (cc) => D.circ(cc, x, y, r);
    D.solid(c, path, Rm.tooth, { k: r * 0.24, h: 0, lw: 0 });
    D.clipTo(c, path, (c) => {
      const ir = r * (o.irisR || 0.62), ix = x + lk[0] * r * 0.32, iy = y + lk[1] * r * 0.3;
      c.beginPath(); D.circ(c, ix, iy, ir); c.fillStyle = Rm.iris.d; c.fill();
      c.beginPath(); D.circ(c, ix - ir * 0.08, iy - ir * 0.1, ir * 0.8); c.fillStyle = Rm.iris.b; c.fill();
      c.beginPath(); if (o.slit) D.ell(c, ix, iy, ir * 0.24, ir * 0.74); else D.circ(c, ix, iy, ir * 0.46); c.fillStyle = P.ink; c.fill();
      c.beginPath(); D.circ(c, ix - ir * 0.36, iy - ir * 0.4, Math.max(0.6, ir * 0.25)); c.fillStyle = '#ffffff'; c.fill();
      if (lid > 0 || o.brow || o.vbrow) {
        const by = y - r + 2 * r * lid, top = y - 2 * r - 4;
        c.beginPath();
        if (o.vbrow) {
          const v = o.vbrow * r;
          c.moveTo(x - r - 1, top); c.lineTo(x + r + 1, top); c.lineTo(x + r + 1, by - v); c.lineTo(x, by + v * 0.7); c.lineTo(x - r - 1, by - v);
        } else {
          const sl = (o.brow || 0) * r;
          c.moveTo(x - r - 1, top); c.lineTo(x + r + 1, top); c.lineTo(x + r + 1, by - sl); c.lineTo(x - r - 1, by + sl);
        }
        c.closePath(); c.fillStyle = o.lidCol || Rm.chitin.b; c.fill();
        c.lineWidth = lw * 0.8; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
      }
    });
    c.beginPath(); path(c); D.ink(c, lw);
  }
  // a pair: angry > 0 slants inner corners down, angry < 0 = worried/sad
  function eyes2(c, x, y, dx, r, o = {}) {
    const a = o.angry || 0;
    eye(c, x - dx, y, r, Object.assign({}, o, { brow: -a }));
    eye(c, x + dx, y, r, Object.assign({}, o, { brow: a }));
  }
  // bioluminescent eye (no sclera) — for the creepier aliens
  function glowEye(c, x, y, r, G, a = 1, squint = 0) {
    const ry = r * (1 - squint * 0.75);
    D.glow(c, x, y, r * 3.2, G.rgb, a);
    c.beginPath(); D.ell(c, x, y, r, ry); c.fillStyle = G.b; c.fill();
    c.beginPath(); D.ell(c, x - r * 0.22, y - ry * 0.22, r * 0.45, ry * 0.45); c.fillStyle = G.core; c.fill();
    c.beginPath(); D.ell(c, x, y, r, ry); D.ink(c, 1.2);
  }
  // translucent insect wing. flip mirrors it for the left side.
  function wing(c, x, y, len, wid, ang, open, flip) {
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.rotate(ang); c.scale(Math.max(0.2, open), 1);
    const path = (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(len * 0.3, -wid, len * 0.85, -wid * 0.95, len, -wid * 0.15); cc.bezierCurveTo(len * 0.92, wid * 0.55, len * 0.4, wid * 0.5, 0, 0); cc.closePath(); };
    c.beginPath(); path(c); c.fillStyle = 'rgba(214,234,240,0.58)'; c.fill();
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -wid * 0.35, len * 0.92, -wid * 0.22); c.moveTo(len * 0.36, -wid * 0.27); c.lineTo(len * 0.56, -wid * 0.74);
    c.lineWidth = 0.9; c.strokeStyle = 'rgba(18,18,20,0.45)'; c.stroke();
    c.beginPath(); D.ell(c, len * 0.46, -wid * 0.46, len * 0.15, wid * 0.13, -0.2); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fill();
    c.beginPath(); path(c); D.ink(c, 1.5);
    c.restore();
  }
  function teeth(c, x, y, w, n, h, Rm, up = false) {
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const tx = x + (i + 0.5) * step, hh = h * (0.75 + 0.25 * ((i % 2) ? 0.6 : 1));
      c.beginPath(); c.moveTo(tx - step * 0.45, y); c.lineTo(tx, y + (up ? -hh : hh)); c.lineTo(tx + step * 0.45, y); c.closePath();
      c.fillStyle = Rm.tooth.b; c.fill(); c.lineWidth = 1; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
    }
  }
  function claw(c, Rm, x, y, ang, s = 1) {
    for (let i = -1; i <= 1; i++) {
      const a = ang + i * 0.45;
      tube(c, Rm.tooth, x, y, x + Math.cos(a) * 3.6 * s, y + Math.sin(a) * 3.6 * s, x + Math.cos(a + 0.3) * 6.4 * s, y + Math.sin(a + 0.3) * 6.4 * s, 2.5 * s, 0.4, 1.5);
    }
  }
  function limb(c, x0, y0, x1, y1, x2, y2, w0, w1, rA, rB, lw = 2.1) {
    D.solid(c, (cc) => D.capsule(cc, x0, y0, x1, y1, w0 / 2), rA, { k: 1.3, h: 0.6, lw });
    D.solid(c, (cc) => D.capsule(cc, x1, y1, x2, y2, w1 / 2), rB, { k: 1.3, h: 0.6, lw });
  }
  function shot(c, x, y, r, a, ang, Rm) {
    if (a <= 0) return;
    const E = (Rm && Rm.shot) || P.enemyShot;
    c.save(); c.globalAlpha *= a * 0.7; c.translate(x, y); c.rotate(ang);
    const g = c.createLinearGradient(-r * 4.2, 0, 0, 0); g.addColorStop(0, `rgba(${E.rgb},0)`); g.addColorStop(1, `rgba(${E.rgb},0.85)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-r * 4.2, 0); c.lineTo(0, -r * 0.85); c.lineTo(0, r * 0.85); c.closePath(); c.fill();
    c.restore();
    D.orb(c, x, y, r, E, a);
  }
  function speedLines(c, x, y, dirx, diry, n, len, a, col = 'rgba(242,220,178,0.85)') {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineCap = 'round';
    const px = -diry, py = dirx;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 5, l = len * (0.6 + 0.4 * A.hash(i * 3.7));
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(x + px * o - dirx * 4, y + py * o - diry * 4); c.lineTo(x + px * o - dirx * (4 + l), y + py * o - diry * (4 + l)); c.stroke();
    }
    c.restore();
  }
  function puff(c, x, y, r, a, ramp = SMOKE) {
    if (a <= 0 || r <= 0) return;
    c.save(); c.globalAlpha *= a;
    D.flat(c, (cc) => { D.circ(cc, x, y, r); D.circ(cc, x + r * 0.75, y + r * 0.25, r * 0.7); D.circ(cc, x - r * 0.65, y + r * 0.3, r * 0.62); }, ramp.b, { lw: 0 });
    c.beginPath(); D.circ(c, x - r * 0.25, y - r * 0.25, r * 0.5); c.fillStyle = ramp.l; c.fill();
    c.restore();
  }

  /* ---------------------------------------------------- HURT / DEATH */
  function hurtTint(s) {
    if (s.state === 'hurt') return { color: '#ffffff', a: 0.8 * (1 - A.seg(s.p, 0.2, 1)) };
    if (s.state === 'death' && s.p < 0.13) return { color: '#ffffff', a: 0.85 };
    return null;
  }
  const hurtSq = (s) => { const w = A.wobble(s.t, 3.5, 9); return [1 + 0.2 * w, 1 - 0.2 * w]; };

  /* glossy goo pool (floor decal): dark rim, body, satellites, wet highlight */
  function puddle(c, x, y, r, seed, B, a = 1) {
    if (r <= 0.5 || a <= 0) return;
    c.save(); c.globalAlpha *= a;
    const wob = (i) => 0.8 + A.hash(seed + i * 1.7) * 0.32;
    D.flat(c, (cc) => D.radialBlob(cc, x, y, r, r * 0.42, 12, wob), B.d, { lw: 1.4 });
    D.fill(c, (cc) => D.radialBlob(cc, x - r * 0.05, y - r * 0.05, r * 0.8, r * 0.31, 10, (i) => 0.84 + A.hash(seed + i * 3.3) * 0.22), B.b);
    for (let i = 0; i < 4; i++) {
      const aa = A.hash(seed + i * 9.1) * TAU, dd = r * (1.14 + A.hash(seed + i * 2.2) * 0.32), rr = r * 0.075 + 1;
      D.flat(c, (cc) => D.ell(cc, x + Math.cos(aa) * dd, y + Math.sin(aa) * dd * 0.42, rr, rr * 0.62), B.b, { lw: 1 });
    }
    c.beginPath(); D.ell(c, x - r * 0.26, y - r * 0.12, r * 0.3, r * 0.065, -0.06); c.fillStyle = B.l; c.fill();
    c.beginPath(); D.ell(c, x - r * 0.48, y - r * 0.13, r * 0.06 + 0.7, r * 0.03 + 0.45); c.fillStyle = B.ll; c.fill();
    c.restore();
  }
  const splat = puddle;

  /* teardrop droplet travelling along `ang` (tail trails behind) */
  function droplet(c, x, y, r, ang, len, B) {
    c.save(); c.translate(x, y); c.rotate(ang);
    withLight(ang, 1, 1, () => {
      const L = Math.max(r * 1.2, len);
      const path = (cc) => { cc.moveTo(-L, 0); cc.quadraticCurveTo(-r * 0.7, -r * 1.02, 0, -r); cc.arc(0, 0, r, -PI / 2, PI / 2); cc.quadraticCurveTo(-r * 0.7, r * 1.02, -L, 0); cc.closePath(); };
      if (r < 1.5) D.fill(c, path, B.b); else D.solid(c, path, B, { k: r * 0.35, h: r * 0.2, lw: 1.1 });
    });
    c.restore();
  }
  /* organic gib: kind 0 = curved chitin shell shard, 1 = flesh lump, 2 = goo-coated nub */
  function chunk(c, kind, R, g, seed) {
    if (kind === 0) {
      const shell = (cc) => { cc.moveTo(-g, g * 0.35); cc.quadraticCurveTo(-g * 0.75, -g * 0.95, g * 0.95, -g * 0.55); cc.quadraticCurveTo(g * 0.5, -g * 0.05, g * 0.7, g * 0.5); cc.quadraticCurveTo(-g * 0.1, g * 0.1, -g, g * 0.35); cc.closePath(); };
      D.solid(c, shell, R, { k: g * 0.4, h: g * 0.16, lw: 1.4 });
      c.beginPath(); c.moveTo(-g * 0.55, -g * 0.12); c.quadraticCurveTo(-g * 0.2, -g * 0.62, g * 0.5, -g * 0.48); c.lineWidth = Math.max(0.8, g * 0.18); c.strokeStyle = R.l; c.lineCap = 'round'; c.stroke();
    } else {
      D.solid(c, (cc) => D.radialBlob(cc, 0, 0, g, g * 0.82, 6, (i) => 0.78 + A.hash(seed + i * 2.9) * 0.38), R, { k: g * 0.38, h: g * 0.18, lw: 1.4 });
      if (kind === 2) { c.beginPath(); D.ell(c, g * 0.1, g * 0.35, g * 0.6, g * 0.3); c.fillStyle = GOO.b; c.fill(); }
      c.beginPath(); D.circ(c, -g * 0.32, -g * 0.3, Math.max(0.6, g * 0.2)); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
    }
  }

  /**
   * Shared death: anticipation swell (white), POP (goo splash + flash), organic
   * chunks arc out / bounce / settle, teardrop droplets land as spots, glossy pool
   * grows underneath then hands over to the floor decal (fades in the last 20%).
   * o: { y, size, seed, R, body(c), gibs, drops, gibRamps }
   */
  function gooDeath(c, s, o) {
    const p = s.p, Rm = o.R, sz = o.size, B = Rm.bile, y0 = o.y;
    const out = 1 - A.seg(p, 0.8, 1);
    puddle(c, 0, 0, sz * 0.95 * A.easeOutBack(A.seg(p, 0.14, 0.42)), o.seed, B, out);
    // 1 · swell + jitter (body is white-flashed by hurtTint)
    if (p < 0.13) {
      const q = A.seg(p, 0, 0.13), k = 1 + 0.3 * A.easeIn(q), j = Math.sin(q * 46) * 0.05 * q;
      c.save(); c.translate(0, y0); c.scale(k * (1 + j), k * (1 - j) * 0.96); c.translate(0, -y0); o.body(c); c.restore();
    }
    // 2 · pop: soft flash + an irregular goo splash that snaps open then thins out
    const fq = A.seg(p, 0.11, 0.26);
    if (fq > 0 && fq < 1) {
      D.glow(c, 0, y0, sz * 2.3, Rm.glow.rgb, 0.75 * (1 - fq));
      const R0 = sz * (0.6 + 0.7 * A.easeOut(fq)), al = 1 - A.easeIn(fq);
      const spiky = (k) => (i) => (i % 2 ? 0.66 + 0.16 * A.hash(o.seed + i) : 1 + 0.22 * A.hash(o.seed + i * 2.3)) * k;
      c.save(); c.globalAlpha *= al;
      D.fill(c, (cc) => D.radialBlob(cc, 0, y0, R0, R0 * 0.84, 16, spiky(1)), B.b);
      D.fill(c, (cc) => D.radialBlob(cc, 0, y0, R0 * 0.62, R0 * 0.52, 10, spiky(1)), B.l);
      c.beginPath(); D.circ(c, 0, y0, R0 * 0.34 * (1 - fq)); c.fillStyle = '#ffffff'; c.fill();
      c.restore();
    }
    // 3 · chunks
    const ramps = o.gibRamps || [Rm.chitin, Rm.flesh, Rm.chitin];
    if (p >= 0.11) D.burst(o.gibs || 6, o.seed, (i, r1, r2, r3) => {
      const a = (i / (o.gibs || 6)) * TAU + r1 * 0.8, d = sz * (0.75 + r2 * 0.85);
      const T1 = 0.5 + r3 * 0.12, q = A.seg(p, 0.11, T1), bq = A.seg(p, T1, T1 + 0.12);
      const gx = Math.cos(a) * d * A.easeOut(q) + Math.cos(a) * 3 * A.smooth(bq), gy = Math.sin(a) * d * 0.42 * A.easeOut(q) + 1 + Math.sin(a) * 1.4 * A.smooth(bq);
      const H = sz * (0.8 + r3 * 0.9);
      const y = A.lerp(y0, gy, q) - H * 4 * q * (1 - q) - 3.5 * Math.sin(bq * PI);
      const fade = out;
      if (fade <= 0) return;
      const g = sz * (0.13 + r3 * 0.1) + 1.4;
      c.save(); c.globalAlpha *= fade;
      D.shadow(c, gx, gy + 1, g * 1.1, g * 0.36, 0.22 * q);
      c.translate(gx, y); c.rotate(r2 * 6 + q * (r1 - 0.5) * 9 + bq * (r1 - 0.5) * 2);
      const R = ramps[i % ramps.length];
      chunk(c, R === Rm.chitin ? 0 : (i % 2 ? 1 : 2), R, g, o.seed + i * 7);
      c.restore();
    });
    // 4 · droplets: teardrops in flight, flat spots once they land
    D.burst(o.drops || 8, o.seed + 50, (i, r1, r2, r3) => {
      const T1 = 0.36 + r3 * 0.18, q = A.seg(p, 0.11, T1); if (q <= 0) return;
      const a = r1 * TAU, d = sz * (0.9 + r2 * 1.0), H = sz * (0.8 + r3 * 1.0);
      const lx = Math.cos(a) * d, ly = Math.sin(a) * d * 0.42 + 1;
      const r = sz * 0.06 + 1.2 + r3 * 0.8;
      if (q < 1) {
        const x = lx * q, y = A.lerp(y0, ly, q) - H * 4 * q * (1 - q);
        const vx = lx, vy = (ly - y0) - H * 4 * (1 - 2 * q);
        droplet(c, x, y, r, Math.atan2(vy, vx), r * 2.6, B);
      } else if (out > 0) {
        c.save(); c.globalAlpha *= out;
        D.fill(c, (cc) => D.ell(cc, lx, ly, r * 1.25, r * 0.55), B.d);
        D.fill(c, (cc) => D.ell(cc, lx - r * 0.15, ly - r * 0.12, r * 0.8, r * 0.3), B.b);
        c.restore();
      }
    });
  }

  /* HIT REACTION — the game stamps s.hitAt (= age at impact) + s.hitKx/Ky (shot
     direction) on the art state. Every alien squashes around its body center and
     recoils away from the round for HIT_T seconds (on top of the white flash). */
  const HIT_T = 0.26;
  function reg(def) {
    def.id = 'enemy.' + def.id; def.cat = 'enemies';
    def.tint = def.tint || hurtTint;
    def.variants = ['Base', 'Elite'];
    const k = def.artScale || 1, pv = def.pivot ?? -14, draw0 = def.draw;
    if (k !== 1) def.box = def.box.map((v) => v * k);
    def.draw = function (c, s) {
      const h = s.hitAt != null && s.state !== 'death' ? (s.time ?? 0) - s.hitAt : 9;
      if (k === 1 && !(h >= 0 && h < HIT_T)) return draw0.call(def, c, s);
      c.save(); c.scale(k, k);
      if (h >= 0 && h < HIT_T) {
        const q = h / HIT_T, env = (1 - q) * (1 - q), w = Math.cos(q * PI * 2.6) * env;
        c.translate((s.hitKx || 0) * 4.5 * env, (s.hitKy || 0) * 2.6 * env + pv);
        c.scale(1 + 0.2 * w, 1 - 0.2 * w);
        c.translate(0, -pv);
      }
      draw0.call(def, c, s);
      c.restore();
    };
    ART.register(def);
  }
  const ST = (o = {}) => Object.assign({
    idle: { dur: 1.0, loop: true, frames: 8 },
    move: { dur: 0.6, loop: true, frames: 8 },
    attack: { dur: 0.9, loop: false, frames: 10 },
    hurt: { dur: 0.25, loop: false, frames: 4 },
    death: { dur: 0.7, loop: false, frames: 10 },
  }, o);
  const LR = ['right', 'left'];

  /* ================================================================
     1. BUZZLET — tiny one-eyed winged bug. Swarm fodder.
     ================================================================ */
  function buzzBody(c, Rm, o = {}) {
    const fl = o.flap || 0, f = Math.sin(fl), open = 0.45 + 0.55 * Math.abs(Math.cos(fl));
    wing(c, -2.6, -5.6, 14.5, 6.6, -0.62 - f * 0.45, open, true);
    wing(c, 2.6, -5.6, 14.5, 6.6, -0.62 - f * 0.45, open, false);
    for (const sx of [-1, 1]) {
      D.stroke(c, (cc) => { cc.moveTo(sx * 2.2, -6.6); cc.quadraticCurveTo(sx * 3, -10.5, sx * 5.2, -12); }, P.ink, 1.4);
      c.beginPath(); D.circ(c, sx * 5.4, -12.2, 1.35); c.fillStyle = Rm.glow.b; c.fill();
      D.stroke(c, (cc) => { cc.moveTo(sx * 3, 5.6); cc.quadraticCurveTo(sx * 4.6, 8, sx * 3.4, 10.6); }, P.ink, 1.5);
    }
    D.solid(c, (cc) => D.ell(cc, 0, 0, 8.6, 7.8), Rm.chitin, { k: 1.8, h: 0.9, decal: (cc) => {
      cc.fillStyle = Rm.flesh.b; D.ell(cc, 0, 6.2, 7.6, 4.2); cc.fill();
      cc.beginPath(); cc.fillStyle = Rm.flesh.l; D.ell(cc, -2.2, 4.4, 2.6, 1.1); cc.fill();
    } });
    eye(c, 0, -1, 5.3, { R: Rm, look: o.look, lid: o.lid, vbrow: o.vbrow });
  }
  reg({
    id: 'buzzlet', name: 'Buzzlet', pivot: -24, artScale: 1.2,
    role: 'Erratic flyer, swarms in packs. Contact damage, 1-shot fodder.',
    box: [-34, -50, 34, 16],
    states: ST({ idle: { dur: 0.5, loop: true, frames: 8 }, move: { dur: 0.4, loop: true, dirs: true, dirList: LR, frames: 6 }, attack: { dur: 0.7, loop: false, frames: 8 }, death: { dur: 0.6, loop: false, frames: 9 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      let x = 0, y = -24, flap = p * TAU * 4, tilt = 0, sx = 1, sy = 1, look = [0, 0], lid = 0, vb = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -24, size: 12, seed: 3, R: Rm, gibs: 5, drops: 6, body: (cc) => { cc.save(); cc.translate(0, -24); buzzBody(cc, Rm, { lid: 0.5 }); cc.restore(); } });
      if (s.state === 'idle') { x = Math.sin(p * TAU) * 2.6 + Math.sin(p * TAU * 3) * 1.2; y += Math.sin(p * TAU * 2) * 2.4; look = [Math.sin(p * TAU), 0.2]; tilt = Math.sin(p * TAU) * 0.12; }
      else if (s.state === 'move') { const d = facing(s); tilt = 0.32 * d; x = Math.sin(p * TAU) * 1.2; y += Math.sin(p * TAU * 2) * 1.6; look = [d, 0.1]; vb = 0.25; }
      else if (s.state === 'attack') {
        const wind = A.seg(p, 0, 0.4), dash = A.seg(p, 0.4, 0.58), rec = A.seg(p, 0.58, 1);
        y += -6 * A.smooth(wind) * (1 - dash) + 12 * A.easeOut(dash) * (1 - A.smooth(rec));
        sy = 1 + 0.16 * wind * (1 - dash) - 0.12 * A.bump(dash); sx = 2 - sy; vb = 0.5; flap = p * TAU * 7; look = [0, 1];
        x += Math.sin(p * 80) * 1.2 * wind * (1 - dash);
        speedLines(c, x, y + 4, 0, 1, 3, 12, A.bump(dash));
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); lid = 0.65; }
      D.shadow(c, x * 0.6, 0, 8, 2.6, 0.28);
      c.save(); c.translate(x, y); c.rotate(tilt); c.scale(sx, sy);
      buzzBody(c, Rm, { flap, look, lid, vbrow: vb });
      c.restore();
    },
  });

  /* ================================================================
     2. STINGER — wasp-alien. Homes in fast, stabs with an acid tail.
     ================================================================ */
  function stingerBody(c, Rm, o = {}) {
    const fl = o.flap || 0, f = Math.sin(fl), open = 0.45 + 0.55 * Math.abs(Math.cos(fl));
    wing(c, -1, -6.5, 15, 6.2, -2.25 + f * 0.38, open, false);
    wing(c, 1.5, -6.5, 12.5, 5, -1.85 + f * 0.38, open * 0.9, false);
    const tc = o.tail || 0;
    const tipx = A.lerp(-22, -1, tc), tipy = A.lerp(14.5, 16, tc), cx = A.lerp(-26, -18, tc), cy = A.lerp(8, 20, tc);
    tube(c, Rm.tooth, -17.5, 4.5, cx, cy, tipx, tipy, 6, 0.6, 2);
    if (o.glow > 0) { D.glow(c, tipx, tipy, 10 + 10 * o.glow, Rm.glow.rgb, o.glow); c.beginPath(); D.circ(c, tipx, tipy, 1.3 + 1.4 * o.glow); c.fillStyle = Rm.glow.core; c.fill(); }
    D.solid(c, (cc) => D.ell(cc, -10, 2, 10.6, 7.4, -0.35), Rm.flesh, { decal: (cc) => {
      cc.save(); cc.translate(-10, 2); cc.rotate(-0.35); cc.fillStyle = Rm.chitin.b; cc.fillRect(-5, -9, 3, 18); cc.fillRect(1, -9, 3, 18); cc.restore();
    } });
    for (let i = 0; i < 3; i++) D.stroke(c, (cc) => { const x = -2.5 + i * 3.2; cc.moveTo(x, 3.5); cc.quadraticCurveTo(x - 0.6, 7.5, x - 2.6 + Math.sin(fl * 0.5 + i) * 0.6, 10.5); }, P.ink, 1.5);
    D.solid(c, (cc) => D.circ(cc, 0, -1, 6.4), Rm.chitin, { k: 1.6 });
    D.solid(c, (cc) => D.ell(cc, 9.4, -3.4, 7, 6.4), Rm.chitin, { k: 1.8 });
    D.stroke(c, (cc) => { cc.moveTo(11.5, -8.6); cc.quadraticCurveTo(14, -15.5, 19.5, -14.5); }, P.ink, 1.4);
    c.beginPath(); D.circ(c, 19.8, -14.5, 1.3); c.fillStyle = Rm.glow.b; c.fill();
    const mo = o.mand || 0;
    tube(c, Rm.tooth, 14.4, -1.6, 17.5, -2.2 - mo, 18.4, 0.6 - mo, 2.4, 0.4, 1.5);
    tube(c, Rm.tooth, 14, 0.6, 16.6, 2.6 + mo, 16.4, 4.6 + mo, 2.2, 0.4, 1.5);
    eye(c, 11.8, -4.6, 3.9, { R: Rm, look: [1, 0.15], brow: -0.55, lid: o.lid || 0 });
  }
  reg({
    id: 'stinger', name: 'Stinger', pivot: -28, artScale: 1.08,
    role: 'Fast homing flyer. Telegraphs with a glowing tail, then dashes.',
    box: [-48, -58, 48, 18],
    states: ST({
      idle: { dur: 0.6, loop: true, dirs: true, dirList: LR, frames: 8 },
      move: { dur: 0.4, loop: true, dirs: true, dirList: LR, frames: 6 },
      attack: { dur: 1.0, loop: false, dirs: true, dirList: LR, frames: 10 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, d = facing(s);
      let x = 0, y = -28, flap = p * TAU * 5, tilt = 0, sx = 1, sy = 1, tail = 0, glow = 0, mand = 0, lid = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -28, size: 14, seed: 7, R: Rm, gibs: 6, body: (cc) => { cc.save(); cc.translate(0, -28); stingerBody(cc, Rm, {}); cc.restore(); } });
      if (s.state === 'idle') { y += Math.sin(p * TAU * 2) * 2; tail = 0.12 + 0.1 * Math.sin(p * TAU * 2 + 1); x = Math.sin(p * TAU) * 1.5; mand = Math.max(0, Math.sin(p * TAU * 4)) * 1.2; }
      else if (s.state === 'move') { tilt = 0.2; y += Math.sin(p * TAU * 2) * 1.4; flap = p * TAU * 4; tail = 0.05; }
      else if (s.state === 'attack') {
        const wind = A.seg(p, 0, 0.45), dash = A.seg(p, 0.45, 0.62), rec = A.seg(p, 0.62, 1);
        tail = A.easeOutBack(wind) * (1 - A.smooth(rec)); glow = wind * (1 - rec);
        x = -4 * A.smooth(wind) * (1 - dash) + 18 * A.easeOut(dash) * (1 - A.smooth(rec)) + Math.sin(p * 90) * 0.8 * wind * (1 - dash);
        tilt = -0.15 * wind + 0.35 * A.bump(dash); mand = 2 * wind; flap = p * TAU * 8;
        sx = 1 + 0.18 * A.bump(dash); sy = 2 - sx;
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); lid = 0.7; }
      D.shadow(c, x * d * 0.7, 0, 13, 3.4, 0.28);
      mirrored(c, d < 0, () => {
        if (s.state === 'attack') speedLines(c, x - 14, y + 2, 1, 0, 3, 16, A.bump(A.seg(p, 0.45, 0.66)));
        c.save(); c.translate(x, y); c.rotate(tilt); c.scale(sx, sy);
        stingerBody(c, Rm, { flap, tail, glow, mand, lid });
        c.restore();
      });
    },
  });

  /* ================================================================
     3. SPITTER — floating membrane sac. Drifts, puffs up, spits.
     ================================================================ */
  function spitBody(c, Rm, o = {}) {
    const inf = o.inflate || 0, t = o.t || 0;
    const rx = 15 * (1 + 0.2 * inf), ry = 13 * (1 + 0.16 * inf);
    for (let i = -1; i <= 1; i++) {
      const bx = i * 6.5, by = ry * 0.6;
      const sw = Math.sin(t * TAU + i * 1.4) * 3;
      tube(c, Rm.flesh, bx, by, bx + sw * 0.5 + i * 1.5, by + 8, bx + sw + i * 3, by + 15 - Math.abs(i) * 2.5, 5.6, 2, 2);
    }
    D.solid(c, (cc) => D.radialBlob(cc, 0, 0, rx, ry, 9, (i) => 1 + 0.05 * Math.sin(t * TAU * 2 + i * 2.1)), Rm.sac, { k: 2.8, h: 1.4, decal: (cc) => {
      cc.strokeStyle = Rm.flesh.b; cc.lineWidth = 1.4; cc.lineCap = 'round';
      cc.beginPath();
      cc.moveTo(-rx * 0.72, -ry * 0.05); cc.quadraticCurveTo(-rx * 0.45, -ry * 0.5, -rx * 0.12, -ry * 0.78);
      cc.moveTo(rx * 0.78, 0.05 * ry); cc.quadraticCurveTo(rx * 0.48, -ry * 0.35, rx * 0.2, -ry * 0.82);
      cc.moveTo(-rx * 0.48, -ry * 0.34); cc.lineTo(-rx * 0.66, -ry * 0.6);
      cc.stroke();
      cc.fillStyle = Rm.sac.l;
      [[-0.5, 0.2, 1.6], [0.62, 0.3, 1.2], [0.36, -0.5, 1.0]].forEach(([a, b, r]) => { cc.beginPath(); D.circ(cc, a * rx, b * ry, r); cc.fill(); });
      cc.save(); cc.globalAlpha = 0.35; cc.fillStyle = Rm.flesh.b; cc.beginPath(); D.ell(cc, 0, ry * 0.25, rx * 0.55, ry * 0.45); cc.fill(); cc.restore();
      if (o.glow > 0) {
        const g = cc.createRadialGradient(0, ry * 0.35, 0, 0, ry * 0.35, rx * 1.1);
        g.addColorStop(0, `rgba(${Rm.shot.rgb},${0.6 * o.glow})`); g.addColorStop(1, `rgba(${Rm.shot.rgb},0)`);
        cc.fillStyle = g; cc.fillRect(-rx, -ry, rx * 2, ry * 2);
      }
    } });
    D.glint(c, -rx * 0.48, -ry * 0.52, 4.6, 2, -0.7, 'rgba(255,255,255,0.6)');
    const lid = o.lid ?? 0.38;
    eye(c, -5.8, -ry * 0.42, 3.8, { R: Rm, look: o.look, lid, brow: o.angry ? -0.4 : 0 });
    eye(c, 5.8, -ry * 0.42, 3.8, { R: Rm, look: o.look, lid, brow: o.angry ? 0.4 : 0 });
    const pk = o.pucker || 0;
    const my = ry * 0.42 + pk * 3, mrx = 5.4 - 1.8 * pk, mry = 3.4 + 1.2 * pk;
    D.solid(c, (cc) => D.ell(cc, 0, my, mrx, mry), Rm.flesh, { k: 1.2, h: 0.6, lw: 2 });
    c.beginPath(); D.ell(c, 0, my + 0.4, mrx * 0.46, mry * 0.46); c.fillStyle = P.ink; c.fill();
    if (o.glow > 0) { D.glow(c, 0, my, 4 + 12 * o.glow, Rm.shot.rgb, o.glow); c.beginPath(); D.circ(c, 0, my + 0.4, mry * 0.42 * o.glow); c.fillStyle = Rm.shot.core; c.fill(); }
  }
  reg({
    id: 'spitter', name: 'Spitter', pivot: -31,
    role: 'Slow floating sac. Swells up, then spits a single shot at the player.',
    box: [-40, -62, 40, 44],
    states: ST({ idle: { dur: 1.2, loop: true, frames: 10 }, move: { dur: 0.9, loop: true, dirs: true, dirList: LR, frames: 8 }, attack: { dur: 1.0, loop: false, frames: 10 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      let x = 0, y = -31, sx = 1, sy = 1, tilt = 0, inflate = 0, pucker = 0, glow = 0, look = [0, 0.4], lid, angry = false;
      if (s.state === 'death') return gooDeath(c, s, { y: -31, size: 16, seed: 13, R: Rm, gibs: 6, drops: 9, gibRamps: [Rm.sac, Rm.flesh, Rm.sac], body: (cc) => { cc.save(); cc.translate(0, -31); spitBody(cc, Rm, {}); cc.restore(); } });
      if (s.state === 'idle') { y += Math.sin(p * TAU) * 2.4; sx = 1 + 0.03 * Math.sin(p * TAU * 2); sy = 2 - sx; look = [Math.sin(p * TAU) * 0.6, 0.5]; if (p > 0.78 && p < 0.86) lid = 0.95; }
      else if (s.state === 'move') { const d = facing(s); tilt = 0.12 * d; x = Math.sin(p * TAU) * 1.5; y += Math.sin(p * TAU) * 1.8; look = [d, 0.3]; }
      else if (s.state === 'attack') {
        const inf = A.seg(p, 0, 0.45), spit = A.seg(p, 0.45, 0.6), rec = A.seg(p, 0.6, 1);
        inflate = A.easeOut(inf) * (1 - spit); pucker = A.smooth(A.seg(p, 0.2, 0.45)) * (1 - A.smooth(rec)); glow = A.seg(p, 0.15, 0.45) * (1 - spit);
        sy = 1 - 0.18 * A.bump(spit) + 0.04 * Math.sin(p * 70) * inf * (1 - spit); sx = 1 + 0.12 * A.bump(spit);
        y += -3 * A.bump(spit); angry = true; lid = 0.2; look = [0, 1];
        if (s.fx && p > 0.45) { const q = A.seg(p, 0.45, 1); shot(c, x, y + 10 + q * 64, 5.2, 1 - A.seg(q, 0.8, 1), PI / 2, Rm); }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); lid = 0.75; }
      D.shadow(c, x * 0.6, 0, 13, 3.6, 0.26);
      c.save(); c.translate(x, y); c.rotate(tilt); c.scale(sx, sy);
      spitBody(c, Rm, { inflate, pucker, glow, look, lid, angry, t: s.time ?? s.t });
      c.restore();
    },
  });

  /* ================================================================
     4. SHAMBLER — hive grunt. Walks straight at you, claws first.
     ================================================================ */
  function shamHead(c, Rm, x, y, jaw, front = true) {
    const jo = 2 + jaw * 6;
    if (front) {
      D.flat(c, (cc) => D.rr(cc, x - 8, y - 1, 16, 5 + jo, 4), '#2a0c1e', { lw: 2 });
      D.glow(c, x, y + 2 + jo * 0.5, 6 * jaw, Rm.glow.rgb, jaw * 0.6);
      D.solid(c, (cc) => D.rpoly(cc, [x - 9.5, y + 2 + jo, x + 9.5, y + 2 + jo, x + 6.5, y + 8 + jo, x - 6.5, y + 8 + jo], [2, 2, 2.5, 2.5]), Rm.flesh, { k: 1.6 });
      teeth(c, x - 6.5, y + 2.2 + jo, 13, 4, 3, Rm, true);
      if (jaw > 0.3) { c.beginPath(); c.moveTo(x - 6.4, y + 4 + jo); c.quadraticCurveTo(x - 7, y + 6 + jo, x - 6.6, y + 8 + jo); c.lineWidth = 1.5; c.strokeStyle = Rm.bile.b; c.lineCap = 'round'; c.stroke(); }
      D.solid(c, (cc) => D.rpoly(cc, [x - 11.5, y + 1, x - 9.5, y - 8, x, y - 11.5, x + 9.5, y - 8, x + 11.5, y + 1, x, y + 2.5], [3, 4, 5, 4, 3, 3]), Rm.chitin, { decal: (cc) => {
        cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.3; cc.beginPath(); cc.moveTo(x, y - 11); cc.lineTo(x, y - 4); cc.moveTo(x - 6, y - 9.5); cc.lineTo(x - 4.2, y - 5); cc.moveTo(x + 6, y - 9.5); cc.lineTo(x + 4.2, y - 5); cc.stroke();
      } });
      teeth(c, x - 7, y + 1.6, 14, 5, 3.4, Rm, false);
      glowEye(c, x - 5.2, y - 3.6, 1.9, Rm.glow, 0.35, 0.3); glowEye(c, x + 5.2, y - 3.6, 1.9, Rm.glow, 0.35, 0.3); glowEye(c, x, y - 6.6, 1.5, Rm.glow, 0.35, 0.2);
    } else {
      D.solid(c, (cc) => D.rpoly(cc, [x - 11.5, y + 2, x - 9.5, y - 8, x, y - 11.5, x + 9.5, y - 8, x + 11.5, y + 2, x, y + 4], [3, 4, 5, 4, 3, 3]), Rm.chitin, { decal: (cc) => {
        cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.4; cc.beginPath();
        for (const k of [-1, 0, 1]) { cc.moveTo(x + k * 5, y - 10.5 + Math.abs(k) * 2); cc.lineTo(x + k * 6.5, y + 2); }
        cc.stroke();
      } });
    }
  }
  function shamSideHead(c, Rm, x, y, jaw) {
    const jo = jaw * 7;
    D.flat(c, (cc) => D.rpoly(cc, [x - 2, y, x + 11, y - 1, x + 11, y + 4 + jo, x - 1, y + 4], 2), '#2a0c1e', { lw: 2 });
    D.solid(c, (cc) => D.rpoly(cc, [x - 3, y + 3, x + 11.5, y + 3 + jo, x + 10, y + 8 + jo, x - 2, y + 8], [2, 2, 2.5, 2.5]), Rm.flesh, { k: 1.6 });
    teeth(c, x + 2, y + 3.2 + jo * 0.75, 9, 4, 2.4, Rm, true);
    D.solid(c, (cc) => D.rpoly(cc, [x - 9, y + 2, x - 7, y - 8, x + 2, y - 10.5, x + 11, y - 5, x + 13, y + 1, x + 1, y + 2.5], [3, 4, 5, 4, 2, 3]), Rm.chitin, { decal: (cc) => {
      cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.3; cc.beginPath(); cc.moveTo(x - 4, y - 8.5); cc.lineTo(x - 1, y - 2); cc.moveTo(x + 2, y - 10); cc.lineTo(x + 4, y - 4); cc.stroke();
    } });
    teeth(c, x + 3, y + 1.6, 9, 4, 2.6, Rm, false);
    glowEye(c, x + 8.4, y - 3.4, 2, Rm.glow, 0.4, 0.3); glowEye(c, x + 4, y - 5.4, 1.5, Rm.glow, 0.4, 0.2);
  }
  function shambler(c, Rm, view, o) {
    const ph = o.phase, walk = ph != null, bob = o.bob || 0, sw = o.swipe || 0, raise = o.raise || 0;
    const sn = walk ? Math.sin(ph * TAU) : 0;
    if (view === 'side') {
      const legs = [[1, -1], [0, 1]];
      for (const [near, sg] of legs) {
        const fx = (walk ? sg * sn * 7 : sg * 3) - 1, lift = walk ? Math.max(0, sg * Math.cos(ph * TAU)) * 3.4 : 0;
        const rA = near ? Rm.chitin : D.tintRamp(Rm.chitin, '#000000', 0.25), rB = near ? Rm.flesh : D.tintRamp(Rm.flesh, '#000000', 0.25);
        limb(c, -3, -17 + bob, fx + 6, -10 + bob - lift * 0.5, fx - 0.5, -3 - lift, 7, 5, rA, rB);
        claw(c, Rm, fx + 0.5, -1.6 - lift, 0.1, 0.9);
      }
      // far arm
      const fh = [14 - 6 * raise + 8 * sw, -14 - 24 * raise + 10 * sw];
      limb(c, -1, -28 + bob, 6, -22 + bob - raise * 10, fh[0] - 4, fh[1] + bob, 5.5, 5, D.tintRamp(Rm.flesh, '#000', 0.25), D.tintRamp(Rm.chitin, '#000', 0.25));
      c.save(); c.translate(0, bob);
      D.solid(c, (cc) => D.ell(cc, -2, -24, 13, 10, -0.45), Rm.flesh, { decal: (cc) => {
        cc.fillStyle = Rm.flesh.l; D.ell(cc, 3, -18, 7, 4.5, -0.45); cc.fill();
        cc.strokeStyle = Rm.flesh.d; cc.lineWidth = 1.2; cc.beginPath(); for (let i = 0; i < 3; i++) { cc.moveTo(-1 + i * 3, -23 + i); cc.quadraticCurveTo(2 + i * 3, -19 + i, 1 + i * 3, -15 + i); } cc.stroke();
      } });
      for (let i = 0; i < 3; i++) {
        const bx = -12 + i * 6, by = -29 - i * 2.5;
        D.solid(c, (cc) => D.rpoly(cc, [bx - 4, by + 4, bx + 1, by - 3 - (i === 1 ? 2 : 0), bx + 5, by + 3], 1.5), Rm.chitin, { k: 1.3, lw: 2 });
        tube(c, Rm.tooth, bx + 0.5, by - 1, bx - 1, by - 5, bx - 2.5, by - 8, 2.8, 0.4, 1.4);
      }
      c.save(); c.translate(11, -30 - raise * 2); c.scale(1.25, 1.25); shamSideHead(c, Rm, 0, 0, o.jaw || 0); c.restore();
      const nh = [18 - 8 * raise + 6 * sw, -12 - 30 * raise + 12 * sw];
      limb(c, 2, -27, 10, -20 - raise * 10, nh[0], nh[1], 6, 5.5, Rm.flesh, Rm.chitin);
      claw(c, Rm, nh[0] + 1, nh[1] + 1, 0.6 - raise * 1.6 + sw * 1.2, 1.05);
      if (o.trail > 0) swipeArc(c, 18, -26, 22, -2.2, 0.4, o.trail);
      c.restore();
      return;
    }
    const back = view === 'up';
    for (const sx of [-1, 1]) {
      const lift = walk ? Math.max(0, sx * sn) * 3.6 : 0;
      const fx = sx * 7.5;
      limb(c, sx * 5.5, -17 + bob, sx * 10.5, -10 + bob - lift * 0.5, fx, -3 - lift, 7, 5, Rm.chitin, Rm.flesh);
      claw(c, Rm, fx, -1.6 - lift, back ? -PI / 2 : PI / 2, 0.85);
    }
    c.save(); c.translate(0, bob);
    const armY = (sx) => -9 + (walk ? sx * sn * 2.5 : 0);
    const hand = (sx) => [sx * (14 + 4 * raise) - sx * 4 * sw, armY(sx) - 34 * raise + 12 * sw];
    if (back) for (const sx of [-1, 1]) { const h = hand(sx); limb(c, sx * 12.5, -27, sx * 18, -19 - raise * 8, h[0], h[1], 6, 5.5, Rm.flesh, Rm.chitin); claw(c, Rm, h[0], h[1] + 1, PI / 2, 1); }
    D.solid(c, (cc) => D.blobPath(cc, [-13.5, -22, -9.5, -31.5, 0, -33.5, 9.5, -31.5, 13.5, -22, 9.5, -13.5, 0, -12, -9.5, -13.5]), Rm.flesh, { decal: (cc) => {
      if (back) {
        cc.fillStyle = Rm.chitin.b;
        for (let i = 0; i < 3; i++) { cc.beginPath(); D.rr(cc, -5.5 + i * 0.5, -31 + i * 6, 11 - i, 5, 2); cc.fill(); }
      } else {
        cc.fillStyle = Rm.chitin.b;
        for (let i = 0; i < 2; i++) { cc.beginPath(); D.rr(cc, -6 + i, -21 + i * 4.6, 12 - i * 2, 4, 1.8); cc.fill(); }
        cc.strokeStyle = P.ink; cc.lineWidth = 1.1; for (let i = 0; i < 2; i++) { cc.beginPath(); D.rr(cc, -6 + i, -21 + i * 4.6, 12 - i * 2, 4, 1.8); cc.stroke(); }
      }
    } });
    if (back) { D.stroke(c, (cc) => { for (let i = 0; i < 3; i++) D.rr(cc, -5.5 + i * 0.5, -31 + i * 6, 11 - i, 5, 2); }, P.ink, 1.2); }
    for (const sx of [-1, 1]) {
      D.solid(c, (cc) => D.rpoly(cc, [sx * 6, -30.5, sx * 15.5, -33, sx * 17.5, -24, sx * 10, -23], 2.5), Rm.chitin, { k: 1.6 });
      tube(c, Rm.tooth, sx * 13, -31.5, sx * 14, -35, sx * 16.5, -38, 3, 0.4, 1.5);
      tube(c, Rm.tooth, sx * 9, -31, sx * 9.5, -34, sx * 11, -36.5, 2.4, 0.4, 1.4);
    }
    c.save(); c.translate(0, -34 - raise * 2); c.scale(1.3, 1.3); shamHead(c, Rm, 0, 0, o.jaw || 0, !back); c.restore();
    if (!back) for (const sx of [-1, 1]) {
      const h = hand(sx);
      limb(c, sx * 12.5, -27, sx * (18 + 2 * raise), -19 - raise * 12, h[0], h[1], 6, 5.5, Rm.flesh, Rm.chitin);
      claw(c, Rm, h[0], h[1] + 1, PI / 2 - raise * PI + sw * 0.4 * sx, 1.05);
    }
    if (o.trail > 0 && !back) { swipeArc(c, -10, -20, 20, -2.6, -0.9, o.trail); swipeArc(c, 10, -20, 20, -0.55, 1.2, o.trail); }
    c.restore();
  }
  function swipeArc(c, x, y, r, a0, a1, a) {
    c.save(); c.globalAlpha *= a; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, a0, a1, a1 < a0); c.lineWidth = 5; c.strokeStyle = 'rgba(255,240,220,0.9)'; c.stroke();
    c.beginPath(); c.arc(x, y, r - 4, a0 + 0.2, a1 - 0.1, a1 < a0); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke();
    c.restore();
  }
  reg({
    id: 'shambler', name: 'Shambler', pivot: -22,
    role: 'Hive grunt. Walks straight at the player; claw swipe at close range.',
    box: [-48, -70, 48, 22],
    states: ST({
      idle: { dur: 1.6, loop: true, dirs: true, frames: 10 },
      move: { dur: 0.9, loop: true, dirs: true, frames: 8 },
      attack: { dur: 0.9, loop: false, dirs: true, frames: 10 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, dir = s.dir || 'down';
      const view = dir === 'right' || dir === 'left' ? 'side' : dir;
      const o = { phase: null, bob: 0, jaw: 0.25, swipe: 0, raise: 0, trail: 0 };
      let sx = 1, sy = 1, rot = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -24, size: 21, seed: 19, R: Rm, gibs: 8, drops: 10, body: (cc) => shambler(cc, Rm, 'down', { jaw: 1 }) });
      if (s.state === 'idle') { o.bob = Math.sin(p * TAU) * 1; o.jaw = 0.2 + 0.25 * A.bump(A.seg(p, 0.5, 0.8)); rot = Math.sin(p * TAU) * 0.03; }
      else if (s.state === 'move') { o.phase = p; o.bob = -Math.abs(Math.sin(p * TAU)) * 2; o.jaw = 0.45; rot = Math.sin(p * TAU) * 0.05; }
      else if (s.state === 'attack') {
        const up = A.easeOut(A.seg(p, 0, 0.42)), slam = A.seg(p, 0.42, 0.56), rec = A.seg(p, 0.6, 1);
        o.raise = up * (1 - slam); o.swipe = A.easeIn(slam) * (1 - A.smooth(rec)); o.jaw = 0.3 + 0.7 * up * (1 - rec);
        o.trail = A.bump(A.seg(p, 0.44, 0.7)); sy = 1 + 0.06 * up * (1 - slam) - 0.1 * A.bump(slam); sx = 2 - sy;
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.jaw = 0.8; }
      D.shadow(c, 0, 0, 18, 5, 0.32);
      c.save(); c.rotate(rot); c.scale(sx, sy);
      if (view === 'side') mirrored(c, dir === 'left', () => shambler(c, Rm, 'side', o));
      else shambler(c, Rm, view, o);
      c.restore();
    },
  });

  /* ================================================================
     5. POLYP — rooted turret bulb. Petals open, core fires.
     ================================================================ */
  function petal(c, Rm, bx, by, ang, L, W, sy = 1) {
    c.save(); c.translate(bx, by); c.rotate(ang); c.scale(1, sy);
    withLight(ang, 1, sy, () => {
      D.solid(c, (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(-W, -L * 0.25, -W * 0.8, -L * 0.8, 0, -L); cc.bezierCurveTo(W * 0.8, -L * 0.8, W, -L * 0.25, 0, 0); cc.closePath(); }, Rm.chitin, { k: 1.8, decal: (cc) => {
        cc.strokeStyle = Rm.glow.d; cc.lineWidth = 1.2; cc.beginPath(); cc.moveTo(0, -1); cc.quadraticCurveTo(-0.8, -L * 0.5, 0, -L * 0.86); cc.stroke();
      } });
    });
    c.restore();
  }
  function polyp(c, Rm, o) {
    const open = o.open || 0, lx = o.lean ? o.lean[0] : 0, ly = o.lean ? o.lean[1] : 0, t = o.t || 0;
    const grow = o.grow ?? 1;
    for (let i = 0; i < 6; i++) {
      const a = -0.2 + i * (PI + 0.4) / 5 + (i % 2) * 0.15, l = 18 + (i % 3) * 4;
      const ex = Math.cos(a) * l * grow, ey = Math.sin(a) * l * 0.42 * grow + 1;
      tube(c, Rm.flesh, Math.cos(a) * 9, Math.sin(a) * 3, Math.cos(a) * l * 0.6 * grow, Math.sin(a) * l * 0.18 * grow + 2, ex, ey, 4.2, 0.8, 1.6);
    }
    D.solid(c, (cc) => D.ell(cc, 0, 0, 16, 6.2), Rm.chitin, { k: 1.6 });
    D.fill(c, (cc) => D.ell(cc, 0, -0.4, 11, 3.6), '#1a0d18');
    if (grow <= 0.02) return;
    c.save(); c.scale(grow, grow);
    const bx = lx, by = -27 + ly;
    tube(c, Rm.flesh, 0, -1, bx * 0.3, -12, bx, by + 6, 9.5, 7.5, 2.2);
    if (open > 0.1) { petal(c, Rm, bx, by - 3, 0, 17 * (1 - 0.6 * open), 7.5); }
    D.solid(c, (cc) => D.circ(cc, bx, by, 12.4), Rm.flesh, { decal: (cc) => {
      cc.fillStyle = Rm.flesh.d; [[-6, 5, 1.6], [6.5, 3, 1.2], [2, 8, 1]].forEach(([a, b, r]) => { cc.beginPath(); D.circ(cc, bx + a, by + b, r); cc.fill(); });
    } });
    if (open > 0.04) {
      const mo = A.clamp(open * 1.3);
      D.flat(c, (cc) => D.ell(cc, bx, by - 3.5, 9 * mo + 1, 7 * mo + 0.6), '#1a0610', { lw: 2 });
      if (o.charge > 0) D.glow(c, bx, by - 3.5, 22 * o.charge, Rm.shot.rgb, o.charge);
      if (mo > 0.25) eye(c, bx + (o.look || 0) * 1.5, by - 3.5, 4.8 * mo, { R: Rm, slit: true, look: [o.look || 0, 0], lid: o.lid || 0 });
      if (o.charge > 0.6) { c.beginPath(); D.circ(c, bx, by - 3.5, 2.2 * o.charge); c.fillStyle = Rm.shot.core; c.fill(); }
    }
    const oa = open * 0.85;
    petal(c, Rm, bx - 5.5, by - 1, -0.3 - oa, 17, 6.6);
    petal(c, Rm, bx + 5.5, by - 1, 0.3 + oa, 17, 6.6);
    petal(c, Rm, bx, by + 1, 0, 18.5, 7, 1 - 0.8 * open);
    if (open < 0.3) {
      const pe = 1 - open / 0.3;
      glowEye(c, bx + (o.look || 0) * 2, by - 9, 2.2, Rm.glow, pe, 0.55);
    }
    c.restore();
  }
  const DV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
  reg({
    id: 'polyp', name: 'Polyp', pivot: -22,
    role: 'Rooted turret. Peeks through its petals; fires when the player lines up.',
    box: [-70, -100, 70, 40],
    states: ST({
      idle: { dur: 1.8, loop: true, frames: 12 },
      move: { dur: 0.8, loop: false, frames: 8, note: 'emerges from the floor' },
      attack: { dur: 1.1, loop: false, dirs: true, frames: 11 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      const o = { open: 0.12, lean: [0, 0], t: s.t, look: 0, charge: 0, grow: 1 };
      let sx = 1, sy = 1;
      if (s.state === 'death') return gooDeath(c, s, { y: -24, size: 17, seed: 23, R: Rm, gibs: 7, body: (cc) => polyp(cc, Rm, { open: 0.5 }) });
      if (s.state === 'idle') { o.open = 0.08 + 0.08 * Math.max(0, Math.sin(p * TAU)); o.look = Math.sin(p * TAU * 2); o.lean = [Math.sin(p * TAU) * 1.4, 0]; sy = 1 + 0.025 * Math.sin(p * TAU * 2); sx = 2 - sy; }
      else if (s.state === 'move') { const g = A.easeOutBack(A.seg(p, 0.1, 0.8)); o.grow = g; o.open = 0; for (let i = 0; i < 5; i++) puff(c, (i - 2) * 7, -2 - A.seg(p, 0, 0.5) * 8, 3 + i % 2, 0.7 * A.bump(A.seg(p, 0, 0.6)), RUB); }
      else if (s.state === 'attack') {
        const v = DV[s.dir] || DV.down;
        const lean = A.easeOut(A.seg(p, 0, 0.3)) * (1 - A.smooth(A.seg(p, 0.7, 1)));
        o.lean = [v[0] * 5 * lean, v[1] * 3 * lean];
        o.open = A.easeOutBack(A.seg(p, 0, 0.35)) * (1 - A.smooth(A.seg(p, 0.7, 1)));
        o.charge = A.seg(p, 0.15, 0.42) * (1 - A.seg(p, 0.45, 0.55));
        const f = A.seg(p, 0.42, 0.5);
        sy = 1 - 0.12 * A.bump(A.seg(p, 0.42, 0.6)); sx = 1 + 0.08 * A.bump(A.seg(p, 0.42, 0.6));
        if (s.fx && p > 0.45) { const q = A.seg(p, 0.45, 1); const sx0 = o.lean[0], sy0 = -30 + o.lean[1]; shot(c, sx0 + v[0] * (10 + q * 56), sy0 + v[1] * (10 + q * 56), 5.2, 1 - A.seg(q, 0.8, 1), Math.atan2(v[1], v[0]), Rm); }
        if (f > 0 && f < 1) D.glow(c, o.lean[0], -30, 26, Rm.shot.rgb, 1 - f);
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.open = 0.3; o.lid = 0.6; }
      c.save(); c.scale(sx, sy); polyp(c, Rm, o); c.restore();
    },
  });

  /* ================================================================
     6. GLOOP — jelly blob. Hops; bursts 4 shots on landing.
     ================================================================ */
  const GLOOP = [-15, -1.5, -14.6, -13, -8.2, -23, 0, -25.6, 8.2, -23, 14.6, -13, 15, -1.5, 7, 0.6, -7, 0.6];
  function gloopBody(c, Rm, o = {}) {
    const J = Rm.jelly, t = o.t || 0;
    const path = (cc) => D.blobPath(cc, GLOOP);
    c.save(); c.globalAlpha *= 0.94;
    D.solid(c, path, J, { k: 3.2, h: 1.8, lw: 0, decal: (cc) => {
      const nx = Math.sin(t * TAU) * 3, ny = -11 + Math.cos(t * TAU) * 2;
      cc.save(); cc.globalAlpha = 0.5; cc.fillStyle = J.dd; cc.beginPath(); D.radialBlob(cc, nx, ny, 5.6, 4.6, 6, (i) => 0.85 + A.hash(i + 2) * 0.3); cc.fill(); cc.restore();
      cc.fillStyle = J.l;
      for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1; cc.beginPath(); D.circ(cc, -7 + i * 6.5 + Math.sin(q * 6 + i) * 1.4, -2 - q * 18, 1 + (i % 2) * 0.6); cc.fill(); }
    } });
    c.restore();
    c.beginPath(); path(c); D.ink(c, D.LW);
    D.glint(c, -8.4, -17.4, 4.2, 1.9, -0.75, 'rgba(255,255,255,0.75)');
    D.glint(c, -3.6, -22, 1.4, 1, -0.5, 'rgba(255,255,255,0.75)');
    eyes2(c, 0, -14, 5.6, 4.1, { R: Rm, look: o.look, lid: o.lid, angry: o.angry || 0 });
    const m = o.mouth || 0;
    if (m > 0.5) { D.flat(c, (cc) => D.ell(cc, 0, -6.4, 2.6, 2.2 * m), '#1e2a0a', { lw: 1.4 }); }
    else D.stroke(c, (cc) => { cc.moveTo(-2.6, -6.8); cc.quadraticCurveTo(0, -4.8, 2.6, -6.8); }, P.ink, 1.4);
  }
  reg({
    id: 'gloop', name: 'Gloop', pivot: -12,
    role: 'Jelly hopper. Every landing bursts 4 shots in a cross.',
    box: [-72, -84, 72, 52],
    states: ST({ idle: { dur: 1.2, loop: true, frames: 10 }, move: { dur: 0.8, loop: true, frames: 10 }, attack: { dur: 1.0, loop: false, frames: 12 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      let sx = 1, sy = 1, lift = 0, look = [0, 0.2], lid = 0, mouth = 0, angry = 0;
      if (s.state === 'death') {
        const melt = A.seg(p, 0, 0.35);
        if (p < 0.35) { c.save(); c.scale(1 + 0.6 * A.easeIn(melt), 1 - 0.75 * A.easeIn(melt)); gloopBody(c, Rm, { t: s.t, lid: 0.6, mouth: 1 }); c.restore(); }
        return gooDeath(c, Object.assign({}, s, { p: A.lerp(0.1, 1, A.seg(p, 0.25, 1)) }), { y: -8, size: 18, seed: 29, R: Object.assign({}, Rm, { bile: Rm.jelly }), gibs: 6, drops: 12, gibRamps: [Rm.jelly], body: () => {} });
      }
      if (s.state === 'idle') { const w = Math.sin(p * TAU * 2); sx = 1 + 0.05 * w; sy = 1 - 0.05 * w; look = [Math.sin(p * TAU) * 0.8, 0.2]; if (p > 0.8 && p < 0.88) lid = 0.95; }
      else if (s.state === 'move' || s.state === 'attack') {
        const atk = s.state === 'attack';
        const cr = A.seg(p, 0, 0.16), air = A.seg(p, 0.16, atk ? 0.45 : 0.72), land = A.seg(p, atk ? 0.45 : 0.72, atk ? 0.6 : 0.86), rec = A.seg(p, atk ? 0.6 : 0.86, 1);
        lift = (atk ? 28 : 18) * A.bump(air);
        sy = 1 - 0.2 * A.bump(cr) + (air > 0 && air < 1 ? 0.14 * (1 - air) : 0) - (atk ? 0.36 : 0.22) * A.bump(land) * 1.0 + 0.06 * A.wobble(rec * 0.5, 2, 5) * (rec > 0 ? 1 : 0);
        sx = 2 - sy; look = [0, air > 0 && air < 0.5 ? -0.6 : 0.6];
        if (atk) {
          angry = 0.5; mouth = A.bump(A.seg(p, 0.42, 0.75)) > 0.2 ? 1 : 0;
          if (s.fx && p > 0.46) {
            const q = A.seg(p, 0.46, 1), dd = 14 + q * 56, a = 1 - A.seg(q, 0.82, 1);
            shot(c, dd, -10, 5, a, 0, Rm); shot(c, -dd, -10, 5, a, PI, Rm); shot(c, 0, -10 - dd * 0.85, 5, a, -PI / 2, Rm); shot(c, 0, -10 + dd * 0.7, 5, a, PI / 2, Rm);
          }
          const sp = A.seg(p, 0.45, 0.7);
          if (sp > 0 && sp < 1) D.burst(8, 31, (i, r1) => { const a = (i / 8) * TAU + r1 * 0.3; const r = 14 + sp * 18; D.flat(c, (cc) => D.circ(cc, Math.cos(a) * r, -4 + Math.sin(a) * r * 0.45 - 6 * A.bump(sp), 2.2 * (1 - sp) + 0.6), Rm.jelly.b, { lw: 1 }); });
        }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); lid = 0.7; mouth = 1; }
      D.shadow(c, 0, 0, 15 * (1 - lift / 60), 4.4 * (1 - lift / 60), 0.32);
      c.save(); c.translate(0, -lift); c.scale(sx, sy);
      gloopBody(c, Rm, { t: s.time ?? s.t, look, lid, mouth, angry });
      c.restore();
    },
  });

  /* ================================================================
     7. LARVA — segmented charger. Rears up, then rams in a line.
     ================================================================ */
  function seg(c, Rm, x, y, r, back = false) {
    D.solid(c, (cc) => D.circ(cc, x, y, r), Rm.flesh, { k: Math.max(1.4, r * 0.25), decal: (cc) => {
      cc.fillStyle = Rm.chitin.b; cc.beginPath(); D.circ(cc, x, y - r * (back ? 0.15 : 0.55), r * 0.96); cc.fill();
      cc.fillStyle = Rm.chitin.l; cc.beginPath(); D.ell(cc, x - r * 0.3, y - r * 0.72, r * 0.35, r * 0.16); cc.fill();
      cc.beginPath(); D.circ(cc, x, y - r * (back ? 0.15 : 0.55), r * 0.96); cc.lineWidth = 1.3; cc.strokeStyle = P.ink; cc.stroke();
    } });
  }
  function larvaSide(c, Rm, o) {
    const ph = o.phase, crawl = ph != null, rear = o.rear || 0;
    const segs = [[-20, 5.6], [-11, 7.2], [-0.5, 8.4]];
    segs.forEach(([x, r], i) => {
      const w = crawl ? Math.sin(ph * TAU - i * 1.2) : 0;
      const dx = w * 1.6, dy = -Math.max(0, w) * 2.8 - rear * i * 2.4;
      for (const lx of [-r * 0.4, r * 0.35]) D.line(c, x + dx + lx, -1.5 + dy * 0.2, x + dx + lx - 1.4, 0.6, P.ink, 1.6);
      seg(c, Rm, x + dx, -r - 1 + dy, r);
    });
    const hw = crawl ? Math.sin(ph * TAU - 3.6) : 0;
    const hx = 10.5 + hw * 1.4, hy = -10 - Math.max(0, hw) * 2 - rear * 9;
    D.solid(c, (cc) => D.circ(cc, hx, hy, 8.2), Rm.chitin, { k: 2, decal: (cc) => { cc.fillStyle = Rm.flesh.b; D.ell(cc, hx + 2, hy + 6.5, 6, 3.5); cc.fill(); } });
    const mo = o.mand || 0;
    tube(c, Rm.tooth, hx + 5.5, hy + 1, hx + 10, hy - 1 - mo * 2, hx + 11.5, hy + 2.5 - mo * 2.5, 3, 0.5, 1.6);
    tube(c, Rm.tooth, hx + 5, hy + 4, hx + 9.5, hy + 6 + mo * 2, hx + 10, hy + 8.5 + mo * 2, 2.8, 0.5, 1.6);
    eye(c, hx + 1, hy - 3.8, 2.4, { R: Rm, look: [1, 0], brow: -0.4 });
    eye(c, hx + 4.6, hy - 2.6, 3.3, { R: Rm, look: [1, 0], brow: -(0.3 + (o.angry || 0) * 0.5) });
    if (o.glow > 0) D.glow(c, hx + 4.6, hy - 2.6, 14, Rm.glow.rgb, o.glow);
  }
  function larvaVert(c, Rm, o, back) {
    const ph = o.phase, crawl = ph != null, rear = o.rear || 0;
    const segs = back ? [[-31, 8], [-23.5, 8.4], [-16.5, 7], [-9.5, 5.6]] : [[-31, 5.4], [-25, 6.8], [-18, 8.2]];
    segs.forEach(([y, r], i) => {
      const w = crawl ? Math.sin(ph * TAU - i * 1.2) : 0;
      if (back && i === 0) { seg(c, Rm, w * 1.2, y - Math.max(0, w) * 2, r, true); return; }
      seg(c, Rm, w * 1.6, y - Math.max(0, w) * 2 + (back ? 0 : rear * (2 - i) * 1.5), r, back);
    });
    if (back) { tube(c, Rm.tooth, 0, -4.5, 0.5, -1.5, 0, 1.5, 3, 0.5, 1.5); return; }
    const hy = -10 - rear * 8;
    for (const sx of [-1, 1]) D.line(c, sx * 7, hy + 7, sx * 9, hy + 9.5, P.ink, 1.6);
    D.solid(c, (cc) => D.circ(cc, 0, hy, 9.6), Rm.chitin, { k: 2.2, decal: (cc) => { cc.fillStyle = Rm.flesh.b; D.ell(cc, 0, hy + 7.5, 7, 4); cc.fill(); } });
    const mo = o.mand || 0;
    for (const sx of [-1, 1]) tube(c, Rm.tooth, sx * 3, hy + 6.5, sx * (6 + mo * 2), hy + 9, sx * (2.6 - mo), hy + 12.5 + mo, 3, 0.5, 1.6);
    eyes2(c, 0, hy - 2.2, 4.4, 3.2, { R: Rm, look: [0, 0.4], angry: 0.35 + (o.angry || 0) * 0.4 });
    if (o.glow > 0) D.glow(c, 0, hy - 2, 18, Rm.glow.rgb, o.glow);
  }
  reg({
    id: 'larva', name: 'Larva', pivot: -12, artScale: 1.06,
    role: 'Charger. Crawls until aligned, rears up (telegraph), then rams in a straight line.',
    box: [-52, -56, 52, 16],
    states: ST({
      idle: { dur: 1.4, loop: true, dirs: true, frames: 10 },
      move: { dur: 0.7, loop: true, dirs: true, frames: 8 },
      attack: { dur: 1.0, loop: false, dirs: true, frames: 10 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, dir = s.dir || 'down';
      const o = { phase: null, rear: 0, mand: 0, angry: 0, glow: 0 };
      let sx = 1, sy = 1, ox = 0, oy = 0, shake = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -12, size: 19, seed: 37, R: Rm, gibs: 8, body: (cc) => larvaSide(cc, Rm, {}) });
      if (s.state === 'idle') { o.mand = Math.max(0, Math.sin(p * TAU * 3)) * 0.8; sy = 1 + 0.03 * Math.sin(p * TAU * 2); }
      else if (s.state === 'move') { o.phase = p; o.mand = 0.3; }
      else if (s.state === 'attack') {
        const rear = A.seg(p, 0, 0.38), chg = A.seg(p, 0.38, 1);
        o.rear = A.easeOutBack(rear) * (1 - A.smooth(A.seg(p, 0.38, 0.5)));
        o.angry = 1; o.glow = rear * (1 - chg * 0.6); o.mand = 1.4 * rear;
        shake = rear * (1 - chg) * Math.sin(p * 120) * 1.2;
        if (chg > 0) { o.phase = (p * 3) % 1; sx = 1.18; sy = 0.86; }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); }
      const v = DV[dir];
      D.shadow(c, dir === 'left' ? 4 : dir === 'right' ? -4 : 0, 0, dir === 'up' || dir === 'down' ? 13 : 24, 4.6, 0.32);
      if (s.state === 'attack' && p > 0.38) speedLines(c, -v[0] * 18, -14 - v[1] * 16, v[0], v[1], 4, 18, A.bump(A.seg(p, 0.38, 1)) * 1.2);
      c.save(); c.translate(ox + shake, oy);
      if (dir === 'right' || dir === 'left') mirrored(c, dir === 'left', () => { c.scale(sx, sy); larvaSide(c, Rm, o); });
      else { c.scale(dir === 'down' || dir === 'up' ? sy : sx, dir === 'down' || dir === 'up' ? sx : sy); larvaVert(c, Rm, o, dir === 'up'); }
      c.restore();
    },
  });

  /* ================================================================
     8. SKITTER — small spider-alien. Darts in bursts, pounces.
     ================================================================ */
  function skitter(c, Rm, o = {}) {
    const lp = o.legPhase || 0, mv = o.moving ? 1 : 0.25, rear = o.rear || 0, by = o.by || 0;
    const feet = [[14, 4], [20, -6], [16, -17]];
    for (const sx of [-1, 1]) for (let i = 2; i >= 0; i--) {
      const ph = lp * TAU + i * 2.1 + (sx > 0 ? PI : 0);
      const ax = sx * 4.4, ay = -7 - i * 3 + by;
      let fx = sx * feet[i][0], fy = feet[i][1] + Math.sin(ph) * 2.4 * mv;
      const lift = Math.max(0, Math.cos(ph)) * 3 * mv;
      if (i === 0 && rear > 0) { fx -= sx * rear * 3; fy -= rear * 16; }
      const kx = ax + (fx - ax) * 0.45 + sx * 4, ky = (ay + fy) / 2 - 6 - lift - (i === 0 ? rear * 5 : 0);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(kx, ky); c.lineTo(fx, fy - lift);
      c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = 4.6; c.strokeStyle = P.ink; c.stroke();
      c.lineWidth = 2.3; c.strokeStyle = i === 1 ? Rm.chitin.b : Rm.chitin.l; c.stroke();
      c.beginPath(); D.circ(c, kx, ky, 1.2); c.fillStyle = Rm.flesh.b; c.fill();
    }
    D.solid(c, (cc) => D.ell(cc, 0, -14 + by, 9, 8), Rm.chitin, { k: 2, decal: (cc) => {
      cc.strokeStyle = Rm.glow.b; cc.lineWidth = 2; cc.lineCap = 'round'; cc.lineJoin = 'round';
      cc.fillStyle = Rm.glow.b; cc.beginPath(); cc.moveTo(0, -20.5 + by); cc.lineTo(2.2, -16 + by); cc.lineTo(0, -11.5 + by); cc.lineTo(-2.2, -16 + by); cc.closePath(); cc.fill();
      cc.beginPath(); D.circ(cc, -5, -15 + by, 0.9); D.circ(cc, 5, -15 + by, 0.9); D.circ(cc, -4, -19 + by, 0.7); D.circ(cc, 4, -19 + by, 0.7); cc.fill();
    } });
    D.glow(c, 0, -16 + by, 10, Rm.glow.rgb, 0.35);
    D.solid(c, (cc) => D.ell(cc, 0, -6.5 + by - rear * 3, 6.6, 5.2), D.tintRamp(Rm.chitin, '#000000', 0.1), { k: 1.6 });
    const fo = o.fang || 0;
    for (const sx of [-1, 1]) tube(c, Rm.tooth, sx * 2, -3 + by - rear * 3, sx * (3 + fo * 2), -0.5 + by - rear * 3, sx * (1.4 - fo * 0.5), 2 + by + fo - rear * 3, 2.4, 0.4, 1.4);
    const ey = -7.4 + by - rear * 3;
    for (const sx of [-1, 1]) { glowEye(c, sx * 2.5, ey, 1.9, Rm.glow, 0.8); glowEye(c, sx * 4.7, ey - 2.2, 1.15, Rm.glow, 0.5); }
  }
  reg({
    id: 'skitter', name: 'Skitter', pivot: -13, artScale: 1.15,
    role: 'Small, fast spider-alien. Darts in short bursts; pounces when close.',
    box: [-40, -52, 40, 16],
    states: ST({ idle: { dur: 1.0, loop: true, frames: 8 }, move: { dur: 0.32, loop: true, frames: 6 }, attack: { dur: 0.8, loop: false, frames: 10 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      const o = { legPhase: 0, moving: false, rear: 0, fang: 0, by: 0 };
      let lift = 0, sx = 1, sy = 1, oy = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -10, size: 12, seed: 41, R: Rm, gibs: 7, body: (cc) => skitter(cc, Rm, {}) });
      if (s.state === 'idle') { o.legPhase = p; o.by = Math.sin(p * TAU * 2) * 0.6; o.fang = Math.max(0, Math.sin(p * TAU * 3)) * 0.6; }
      else if (s.state === 'move') { o.legPhase = p; o.moving = true; o.by = Math.abs(Math.sin(p * TAU * 2)) * -1; }
      else if (s.state === 'attack') {
        const up = A.seg(p, 0, 0.35), jump = A.seg(p, 0.35, 0.65), land = A.seg(p, 0.65, 1);
        o.rear = A.easeOutBack(up) * (1 - jump); o.fang = 1.4 * up * (1 - land); o.legPhase = p * 2; o.moving = up < 1;
        lift = 12 * A.bump(jump); oy = 10 * A.easeOut(jump) * (1 - A.smooth(land));
        sy = 1 + 0.12 * A.bump(jump) - 0.14 * A.bump(A.seg(p, 0.62, 0.8)); sx = 2 - sy;
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); }
      D.shadow(c, 0, -4 + oy, 15 * (1 - lift / 40), 4.6, 0.3);
      c.save(); c.translate(0, oy - lift); c.scale(sx, sy); skitter(c, Rm, o); c.restore();
    },
  });

  /* ================================================================
     9. LEAPER — frog-alien. Big jump, shockwave on landing.
     ================================================================ */
  function leaper(c, Rm, o = {}) {
    const ext = o.ext || 0, th = o.throat || 0;
    for (const sx of [-1, 1]) {
      const fx = sx * A.lerp(17, 10, ext), fy = A.lerp(-0.5, 9, ext);
      D.solid(c, (cc) => D.ell(cc, sx * 12.5, -7 + ext * 2, 7, 6.2, sx * 0.3), Rm.flesh, { k: 1.8 });
      tube(c, Rm.flesh, sx * 14, -3 + ext * 2, sx * (16 - ext * 3), -1 + ext * 4, fx, fy, 4.2, 3, 2);
      for (let i = -1; i <= 1; i++) tube(c, Rm.flesh, fx, fy, fx + sx * 2 + i * 2, fy + 1, fx + sx * 3.5 + i * 3.4, fy + 1.2, 2.2, 1.4, 1.4);
    }
    D.solid(c, (cc) => D.blobPath(cc, [-15, -10, -11, -22, 0, -25.5, 11, -22, 15, -10, 9, -3, 0, -2, -9, -3]), Rm.flesh, { decal: (cc) => {
      cc.fillStyle = Rm.tooth.b; D.ell(cc, 0, -7, 10, 5.5); cc.fill();
      cc.fillStyle = Rm.chitin.b; [[-8, -18, 2.2], [7, -20, 1.8], [10.5, -14, 1.4], [-11, -12, 1.4], [1, -22.5, 1.5]].forEach(([x, y, r]) => { cc.beginPath(); D.circ(cc, x, y, r); cc.fill(); });
    } });
    for (const sx of [-1, 1]) tube(c, Rm.flesh, sx * 8, -6, sx * 9, -3, sx * 7.5, -0.5, 3.4, 2.6, 1.8);
    if (th > 0.02) D.solid(c, (cc) => D.ell(cc, 0, -9 + th, 5 * th + 1, 3.6 * th + 0.8), D.tintRamp(Rm.flesh, '#ffffff', 0.35), { k: 1, h: 0.6, lw: 1.6 });
    const mo = o.mouth || 0;
    if (mo > 0.05) {
      D.flat(c, (cc) => D.ell(cc, 0, -12, 9, 1.4 + mo * 4), '#2a0c1e', { lw: 1.8 });
      c.beginPath(); D.ell(c, 0, -11 + mo * 2, 4, mo * 2); c.fillStyle = Rm.shot.b; c.fill();
    } else D.stroke(c, (cc) => { cc.moveTo(-9.5, -13); cc.quadraticCurveTo(0, -9.4, 9.5, -13); }, P.ink, 1.8);
    for (const sx of [-1, 1]) {
      D.solid(c, (cc) => D.circ(cc, sx * 7, -23, 5.8), Rm.flesh, { k: 1.4 });
      eye(c, sx * 7, -23.6, 4.4, { R: Rm, look: o.look, lid: o.lid, lidCol: Rm.flesh.b, brow: sx * (o.angry || 0), slit: true });
    }
  }
  reg({
    id: 'leaper', name: 'Leaper', pivot: -13,
    role: 'Jumps at the player and lands with a shockwave ring.',
    box: [-58, -100, 58, 30],
    states: ST({ idle: { dur: 1.4, loop: true, frames: 10 }, move: { dur: 0.7, loop: true, frames: 8 }, attack: { dur: 1.4, loop: false, frames: 14 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      const o = { ext: 0, throat: 0, look: [0, 0.3], lid: 0, mouth: 0, angry: 0 };
      let lift = 0, sx = 1, sy = 1;
      if (s.state === 'death') return gooDeath(c, s, { y: -13, size: 18, seed: 43, R: Rm, gibs: 7, body: (cc) => leaper(cc, Rm, { mouth: 1 }) });
      if (s.state === 'idle') { o.throat = A.bump(A.seg(p, 0.1, 0.45)); o.look = [Math.sin(p * TAU) * 0.6, 0.3]; if (p > 0.7 && p < 0.78) o.lid = 0.95; sy = 1 + 0.03 * Math.sin(p * TAU * 2); }
      else if (s.state === 'move') { const cr = A.seg(p, 0, 0.2), air = A.seg(p, 0.2, 0.75), land = A.seg(p, 0.75, 0.9); lift = 9 * A.bump(air); o.ext = A.bump(air) * 0.7; sy = 1 - 0.15 * A.bump(cr) + 0.1 * A.bump(air) - 0.15 * A.bump(land); sx = 2 - sy; }
      else if (s.state === 'attack') {
        const cr = A.seg(p, 0, 0.18), air = A.seg(p, 0.18, 0.72), land = A.seg(p, 0.72, 0.84), wave = A.seg(p, 0.72, 1);
        lift = 60 * Math.sin(PI * air); o.ext = A.bump(air); o.angry = 0.5; o.mouth = air > 0 && air < 1 ? 0.4 : A.bump(land);
        sy = 1 - 0.25 * A.bump(cr) + (air > 0 && air < 1 ? 0.2 * (1 - air) : 0) - 0.3 * A.bump(land); sx = 2 - sy;
        o.look = [0, air < 0.5 ? -0.8 : 0.9];
        if (wave > 0 && wave < 1) {
          const r = 10 + wave * 50;
          c.save(); c.globalAlpha = 1 - wave;
          c.beginPath(); D.ell(c, 0, 0, r, r * 0.42); c.lineWidth = 6 * (1 - wave) + 1; c.strokeStyle = `rgba(${Rm.shot.rgb},0.9)`; c.stroke();
          c.beginPath(); D.ell(c, 0, 0, r * 0.82, r * 0.82 * 0.42); c.lineWidth = 2; c.strokeStyle = Rm.shot.core; c.stroke();
          c.restore();
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; puff(c, Math.cos(a) * (14 + wave * 16), Math.sin(a) * (5 + wave * 6) - 3, 3 + wave * 3, 0.6 * (1 - wave), RUB); }
        }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; o.mouth = 0.6; }
      const sh = 1 - Math.min(0.6, lift / 80);
      D.shadow(c, 0, 0, 17 * sh, 5 * sh, 0.32 * (0.5 + 0.5 * sh));
      c.save(); c.translate(0, -lift); c.scale(sx, sy); leaper(c, Rm, o); c.restore();
    },
  });

  /* ================================================================
     10. SHELLBACK — armored shell. Invulnerable closed; opens to fire.
     ================================================================ */
  function shellback(c, Rm, o = {}) {
    const open = o.open || 0, lp = o.legPhase;
    for (const [lx, ph] of [[-12, 0], [-5, PI], [5, 0], [12, PI]]) {
      const w = lp != null ? Math.sin(lp * TAU + ph) : 0;
      tube(c, Rm.flesh, lx, -4, lx + w * 2, -1, lx + w * 3 + Math.sign(lx) * 1.5, 0.5 - Math.max(0, w) * 1.5, 4, 3, 1.8);
    }
    D.solid(c, (cc) => D.ell(cc, 0, -6, 17.5, 7.5), D.tintRamp(Rm.chitin, '#000000', 0.25), { k: 1.6 });
    if (open > 0.05) {
      D.solid(c, (cc) => D.ell(cc, 0, -13, 12.5, 9.5), Rm.flesh, { decal: (cc) => { cc.fillStyle = Rm.flesh.l; D.ell(cc, 0, -9, 8, 3.5); cc.fill(); } });
      eye(c, 0, -15 + (o.look ? o.look[1] : 0), 5.8, { R: Rm, look: o.look, lid: o.lid, vbrow: o.angry ? 0.3 : 0 });
      D.flat(c, (cc) => D.ell(cc, 0, -7.4, 3.6, 1.2 + (o.maw || 0) * 2.4), '#2a0c1e', { lw: 1.5 });
      if (o.charge > 0) { D.glow(c, 0, -7.4, 16 * o.charge, Rm.shot.rgb, o.charge); c.beginPath(); D.circ(c, 0, -7.4, 1.6 * o.charge); c.fillStyle = Rm.shot.core; c.fill(); }
    }
    c.save();
    c.translate(0, -open * 15); c.translate(0, -10); c.scale(1, 1 - open * 0.4); c.rotate(-open * 0.08); c.translate(0, 10);
    withLight(0, 1, 1, () => {
      const dome = (cc) => { cc.moveTo(-18.5, -4); cc.bezierCurveTo(-19, -20, -10, -28, 0, -28); cc.bezierCurveTo(10, -28, 19, -20, 18.5, -4); cc.quadraticCurveTo(0, 0.5, -18.5, -4); cc.closePath(); };
      D.solid(c, dome, Rm.chitin, { k: 3, h: 1.4, decal: (cc) => {
        cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.6; cc.beginPath();
        cc.moveTo(-12, -5); cc.quadraticCurveTo(-13, -18, -6, -25); cc.moveTo(12, -5); cc.quadraticCurveTo(13, -18, 6, -25); cc.moveTo(0, -3); cc.lineTo(0, -27);
        cc.moveTo(-17, -12); cc.quadraticCurveTo(0, -8, 17, -12); cc.stroke();
        cc.fillStyle = Rm.chitin.l; D.ell(cc, -8, -21, 4, 1.8, -0.5); cc.fill();
        if (o.closedGlint != null) { const gx = -30 + o.closedGlint * 60; cc.save(); cc.globalAlpha = 0.65; cc.fillStyle = '#ffffff'; cc.beginPath(); cc.moveTo(gx, -30); cc.lineTo(gx + 6, -30); cc.lineTo(gx - 4, 2); cc.lineTo(gx - 10, 2); cc.closePath(); cc.fill(); cc.restore(); }
      } });
      for (const [x, y, h] of [[-8, -25, 5], [0, -28, 6.5], [8, -25, 5]]) tube(c, Rm.tooth, x, y + 1.5, x, y - h * 0.5, x + (x > 0 ? 1.5 : x < 0 ? -1.5 : 0), y - h, 4.2, 0.5, 1.8);
      if (open < 0.2) {
        const so = 1 - open / 0.2;
        D.flat(c, (cc) => D.rr(cc, -8.5, -8, 17, 3.4 * so + 0.4, 1.7), '#160812', { lw: 1.8 });
        if (o.peek) { c.save(); c.globalAlpha = so; glowEye(c, (o.look ? o.look[0] : 0) * 4, -6.4, 1.8, Rm.glow, 0.9, 0.5 + 0.5 * (o.blink || 0)); c.restore(); }
      }
    });
    c.restore();
  }
  reg({
    id: 'shellback', name: 'Shellback', pivot: -14,
    role: 'Armored turret. Invulnerable while closed; opens to fire a 3-shot spread.',
    box: [-48, -56, 48, 60],
    states: ST({
      idle: { dur: 1.6, loop: true, frames: 10 },
      closed: { dur: 1.2, loop: true, frames: 8 },
      open: { dur: 1.2, loop: true, frames: 8 },
      move: { dur: 0.6, loop: true, frames: 8 },
      attack: { dur: 1.4, loop: false, frames: 14 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      const o = { open: 0, peek: true, look: [0, 0], blink: 0 };
      let sx = 1, sy = 1, ox = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -12, size: 19, seed: 47, R: Rm, gibs: 9, body: (cc) => shellback(cc, Rm, { open: 0.6 }) });
      if (s.state === 'idle') { sy = 1 + 0.02 * Math.sin(p * TAU); o.look = [Math.sin(p * TAU), 0]; o.blink = p > 0.6 && p < 0.68 ? 1 : 0; }
      else if (s.state === 'closed') { o.closedGlint = A.seg(p, 0, 0.6); o.peek = false; }
      else if (s.state === 'open') { o.open = 1; o.look = [Math.sin(p * TAU) * 0.9, 0.3]; }
      else if (s.state === 'move') { o.legPhase = p; ox = Math.sin(p * TAU) * 0.6; sy = 1 + 0.03 * Math.abs(Math.sin(p * TAU)); }
      else if (s.state === 'attack') {
        o.open = A.easeOutBack(A.seg(p, 0, 0.3)) * (1 - A.smooth(A.seg(p, 0.75, 0.95)));
        o.charge = A.seg(p, 0.25, 0.5) * (1 - A.seg(p, 0.5, 0.58)); o.maw = A.bump(A.seg(p, 0.3, 0.7)); o.angry = true; o.look = [0, 0.8];
        sy = 1 - 0.1 * A.bump(A.seg(p, 0.5, 0.62));
        if (s.fx && p > 0.5) { const q = A.seg(p, 0.5, 1); for (const a of [-0.38, 0, 0.38]) { const an = PI / 2 + a, d = 10 + q * 52; shot(c, Math.cos(an) * d, -8 + Math.sin(an) * d, 4.8, 1 - A.seg(q, 0.8, 1), an, Rm); } }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.open = 0.8; o.lid = 0.7; }
      D.shadow(c, 0, 0, 19, 5.4, 0.32);
      c.save(); c.translate(ox, 0); c.scale(sx, sy); shellback(c, Rm, o); c.restore();
    },
  });

  /* ================================================================
     11. BROODSAC — bloated mother. Births buzzlets; bursts into them.
     ================================================================ */
  function brood(c, Rm, o = {}) {
    const t = o.t || 0, lp = o.legPhase, sq = o.squeeze || 0;
    for (const [lx, ly, ph] of [[-13, -4, 0], [-5, -2, PI], [5, -2, 0], [13, -4, PI]]) {
      const w = lp != null ? Math.sin(lp * TAU + ph) : 0;
      tube(c, Rm.flesh, lx, ly - 4, lx + w * 1.5, ly - 1, lx + w * 2.5 + Math.sign(lx) * 1.5, ly + 3.5 - Math.max(0, w) * 2, 5, 3.6, 2);
    }
    const rx = 21 * (1 - sq * 0.1), ry = 18.5 * (1 + sq * 0.08), cy = -24 - sq * 2;
    const path = (cc) => D.radialBlob(cc, 0, cy, rx, ry, 9, (i) => 1 + 0.045 * Math.sin(t * TAU * 1.5 + i * 2.3));
    D.solid(c, path, Rm.sac, { k: 3, h: 1.6, decal: (cc) => {
      const g = cc.createRadialGradient(0, cy + 2, 0, 0, cy + 2, rx);
      g.addColorStop(0, 'rgba(255,236,228,0.55)'); g.addColorStop(1, 'rgba(255,236,228,0)');
      cc.fillStyle = g; cc.fillRect(-rx, cy - ry, rx * 2, ry * 2);
      for (let i = 0; i < 3; i++) {
        const a = t * TAU * (0.5 + i * 0.15) + i * 2.1, bx = Math.cos(a) * rx * 0.36, by = cy + 4 + Math.sin(a) * ry * 0.3;
        cc.save(); cc.translate(bx, by); cc.rotate(Math.sin(a) * 0.5);
        cc.globalAlpha = 0.5; cc.fillStyle = 'rgba(235,245,250,1)'; cc.beginPath(); D.ell(cc, -3.6, -3.2, 3.4, 1.6, -0.6); D.ell(cc, 3.6, -3.2, 3.4, 1.6, 0.6); cc.fill();
        cc.globalAlpha = 0.55; cc.fillStyle = Rm.chitin.d; cc.beginPath(); D.ell(cc, 0, 0, 4.2, 3.7); cc.fill();
        cc.globalAlpha = 0.95; cc.fillStyle = Rm.glow.b; cc.beginPath(); D.circ(cc, 0, -0.4, 1.4); cc.fill();
        cc.restore();
      }
      cc.strokeStyle = Rm.flesh.b; cc.lineWidth = 1.4; cc.lineCap = 'round'; cc.beginPath();
      cc.moveTo(-rx * 0.85, cy + 2); cc.quadraticCurveTo(-rx * 0.6, cy - ry * 0.4, -rx * 0.2, cy - ry * 0.75);
      cc.moveTo(rx * 0.85, cy + 4); cc.quadraticCurveTo(rx * 0.55, cy - ry * 0.2, rx * 0.35, cy - ry * 0.75);
      cc.moveTo(-rx * 0.6, cy - ry * 0.32); cc.lineTo(-rx * 0.75, cy - ry * 0.6); cc.stroke();
    } });
    D.glint(c, -rx * 0.5, cy - ry * 0.55, 5, 2.2, -0.7, 'rgba(255,255,255,0.6)');
    const hy = cy - ry + 2;
    D.solid(c, (cc) => D.ell(cc, 0, hy, 8.4, 6.6), Rm.flesh, { k: 1.8 });
    eyes2(c, 0, hy - 0.8, 3.6, 2.9, { R: Rm, look: o.look, lid: o.lid, angry: -0.55, lidCol: Rm.flesh.b });
    if (o.strain) D.stroke(c, (cc) => { cc.moveTo(-2.2, hy + 3.6); cc.lineTo(-0.7, hy + 2.8); cc.lineTo(0.7, hy + 3.6); cc.lineTo(2.2, hy + 2.8); }, P.ink, 1.2);
    else D.flat(c, (cc) => D.ell(cc, 0, hy + 3.4, 1.4, 1.1), '#2a0c1e', { lw: 1 });
  }
  reg({
    id: 'broodsac', name: 'Broodsac', pivot: -24,
    role: 'Bloated mother. Waddles away, births buzzlets, bursts into 3 when killed.',
    box: [-60, -84, 60, 26],
    states: ST({ idle: { dur: 1.6, loop: true, frames: 10 }, move: { dur: 1.0, loop: true, frames: 8 }, attack: { dur: 1.2, loop: false, frames: 12 }, death: { dur: 0.9, loop: false, frames: 12 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t;
      const o = { t, look: [0, 0.4] };
      let sx = 1, sy = 1, rot = 0, oy = 0;
      if (s.state === 'death') {
        gooDeath(c, s, { y: -24, size: 22, seed: 53, R: Rm, gibs: 7, drops: 12, gibRamps: [Rm.sac, Rm.flesh, Rm.sac], body: (cc) => brood(cc, Rm, { t, strain: true, lid: 0.7 }) });
        const q = A.seg(p, 0.12, 1);
        if (q > 0) for (let i = 0; i < 3; i++) {
          const a = -PI / 2 + (i - 1) * 0.95, d = 8 + A.easeOut(q) * 34;
          const x = Math.cos(a) * d, y = -24 + Math.sin(a) * d * 0.9 - 6 * Math.sin(q * PI);
          c.save(); c.translate(x, y); c.scale(0.72, 0.72); c.rotate((i - 1) * 0.3 * (1 - q)); buzzBody(c, Rm, { flap: q * TAU * 6 + i, look: [Math.cos(a), 0], vbrow: 0.3 }); c.restore();
        }
        return;
      }
      if (s.state === 'idle') { sy = 1 + 0.03 * Math.sin(p * TAU); sx = 2 - sy; o.look = [Math.sin(p * TAU) * 0.6, 0.3]; if (p > 0.55 && p < 0.62) o.lid = 0.95; }
      else if (s.state === 'move') { o.legPhase = p; rot = Math.sin(p * TAU) * 0.09; oy = -Math.abs(Math.sin(p * TAU)) * 1.5; o.look = [Math.sin(p * TAU) * 0.3, 0.6]; }
      else if (s.state === 'attack') {
        const heave = A.seg(p, 0, 0.45), birth = A.seg(p, 0.4, 0.85);
        o.squeeze = A.bump(heave) * 1 + A.bump(birth) * 0.5; o.strain = heave > 0.15 && birth < 0.6; o.lid = o.strain ? 0.85 : 0;
        sx = 1 - 0.06 * o.squeeze; sy = 1 + 0.08 * o.squeeze;
        if (birth > 0) {
          const by = -40 - A.easeOutBack(birth) * 26, bx = Math.sin(birth * 6) * 3;
          c.save(); c.translate(bx, by); c.scale(0.72, 0.72); buzzBody(c, Rm, { flap: birth * TAU * 8, look: [0, -0.6] }); c.restore();
          for (let i = 0; i < 4; i++) { const a = -PI / 2 + (i - 1.5) * 0.6, d = 4 + birth * 14; D.flat(c, (cc) => D.circ(cc, Math.cos(a) * d, -42 + Math.sin(a) * d, 1.8 * (1 - birth) + 0.4), Rm.bile.b, { lw: 1 }); }
        }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; o.strain = true; }
      D.shadow(c, 0, 0, 22, 6, 0.32);
      c.save(); c.translate(0, oy); c.rotate(rot); c.scale(sx, sy); brood(c, Rm, o); c.restore();
      if (s.state === 'attack') { const birth = A.seg(p, 0.4, 0.85); if (birth > 0 && birth < 0.35) D.glow(c, 0, -42, 16, Rm.glow.rgb, 1 - birth / 0.35); }
    },
  });

  /* ================================================================
     12. VOLATILE — floating bomb-bug. Explodes when killed.
     ================================================================ */
  function volatileBody(c, Rm, o = {}) {
    const fl = o.flap || 0, f = Math.sin(fl), open = 0.45 + 0.55 * Math.abs(Math.cos(fl));
    const sw = o.swell || 0, R = 13 * (1 + 0.16 * sw), heat = o.heat ?? 0.5;
    wing(c, -4, -R + 2, 9.5, 4.4, -0.7 - f * 0.45, open, true);
    wing(c, 4, -R + 2, 9.5, 4.4, -0.7 - f * 0.45, open, false);
    // fuse antenna
    D.stroke(c, (cc) => { cc.moveTo(0, -R + 1); cc.bezierCurveTo(-3, -R - 4, 4, -R - 6, 2, -R - 10); }, P.ink, 1.6);
    const sp = 0.6 + 0.4 * Math.sin((o.t || 0) * 40);
    D.glow(c, 2, -R - 10.5, 9 * sp + 3, FIRE.rgb, 1);
    D.star(c, 2, -R - 10.5, 3.6 * sp + 1, FIRE.b, 4, 0.35, (o.t || 0) * 9); D.star(c, 2, -R - 10.5, 1.8 * sp, FIRE.core, 4, 0.4);
    D.glow(c, 0, 1, R * 1.9, FIRE.rgb, 0.35 + 0.5 * heat);
    D.solid(c, (cc) => D.circ(cc, 0, 0, R), Rm.chitin, { k: 2.6, decal: (cc) => {
      cc.fillStyle = D.mix(FIRE.d, FIRE.b, heat); D.ell(cc, 0, R * 0.55, R * 0.72, R * 0.45); cc.fill();
      cc.fillStyle = FIRE.core; cc.globalAlpha = 0.4 + 0.5 * heat; cc.beginPath(); D.ell(cc, -1, R * 0.5, R * 0.36, R * 0.18); cc.fill(); cc.globalAlpha = 1;
      cc.strokeStyle = D.mix(FIRE.d, FIRE.b, heat); cc.lineWidth = 1.6 + heat; cc.lineJoin = 'round'; cc.beginPath();
      cc.moveTo(-R * 0.9, -R * 0.1); cc.lineTo(-R * 0.55, -R * 0.35); cc.lineTo(-R * 0.25, -R * 0.15); cc.lineTo(R * 0.05, -R * 0.55); cc.lineTo(R * 0.35, -R * 0.3); cc.lineTo(R * 0.85, -R * 0.45);
      cc.stroke();
    } });
    D.stroke(c, (cc) => D.ell(cc, 0, R * 0.55, R * 0.72, R * 0.45, 0, PI, TAU), P.ink, 1.3);
    eyes2(c, 0, -R * 0.05, R * 0.36, 2.9, { R: Rm, look: o.look, lid: o.lid, angry: -0.5 - sw * 0.3, irisR: 0.5 + sw * 0.12 });
    if (sw > 0.4) D.flat(c, (cc) => D.ell(cc, 0, R * 0.32, 1.6, 1.8), '#2a0c1e', { lw: 1 });
  }
  function explosion(c, p, x, y, R, seed) {
    // p: 0..1 from detonation
    const fl = A.seg(p, 0, 0.3);
    if (fl < 1) { D.glow(c, x, y, R * 2.4, FIRE.rgb, 1 - fl); c.beginPath(); D.circ(c, x, y, R * (0.4 + 0.9 * A.easeOut(fl))); c.fillStyle = `rgba(255,248,220,${1 - fl})`; c.fill(); }
    const sw = A.seg(p, 0, 0.55);
    if (sw < 1) { c.save(); c.globalAlpha = 1 - sw; c.beginPath(); D.ell(c, x, 0, R * (0.5 + 1.3 * A.easeOut(sw)), R * (0.5 + 1.3 * A.easeOut(sw)) * 0.42); c.lineWidth = 5 * (1 - sw) + 1; c.strokeStyle = FIRE.b; c.stroke(); c.restore(); }
    const fb = A.seg(p, 0.04, 1);
    D.burst(8, seed, (i, r1, r2, r3) => {
      const a = (i / 8) * TAU + r1 * 0.6, d = R * (0.2 + 0.55 * A.easeOut(fb)) * (0.6 + r2 * 0.6);
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8 - fb * fb * R * (0.6 + r3 * 0.5);
      const rr = R * (0.32 + r3 * 0.18) * (A.easeOut(A.seg(fb, 0, 0.3)) * (1 - 0.35 * fb));
      const heat = 1 - A.seg(fb, 0.15, 0.7);
      if (heat > 0.02) {
        c.save(); c.globalAlpha = A.clamp(heat * 1.3);
        D.flat(c, (cc) => D.circ(cc, px, py, rr), FIRE.d, { lw: 0 });
        D.flat(c, (cc) => D.circ(cc, px - rr * 0.15, py - rr * 0.18, rr * 0.75), FIRE.b, { lw: 0 });
        D.flat(c, (cc) => D.circ(cc, px - rr * 0.25, py - rr * 0.3, rr * 0.38), FIRE.core, { lw: 0 });
        c.restore();
      }
      puff(c, px, py - 4 - fb * 10, rr * 0.7, 0.75 * A.seg(fb, 0.2, 0.45) * (1 - A.seg(fb, 0.6, 1)), SMOKE);
    });
  }
  reg({
    id: 'volatile', name: 'Volatile', pivot: -28,
    role: 'Floating bomb-bug. Drifts toward the player; explodes in a blast radius on death.',
    box: [-74, -104, 74, 38],
    states: ST({ idle: { dur: 0.8, loop: true, frames: 8 }, move: { dur: 0.6, loop: true, dirs: true, dirList: LR, frames: 6 }, attack: { dur: 1.0, loop: false, frames: 10 }, death: { dur: 1.0, loop: false, frames: 14 } }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t;
      let x = 0, y = -28, sx = 1, sy = 1, tilt = 0, swell = 0, heat = 0.45 + 0.25 * Math.sin(t * 6), look = [0, 0.3], lid = 0, flap = p * TAU * 4;
      if (s.state === 'death') {
        const boom = A.seg(p, 0.18, 1);
        // scorch decal
        if (p > 0.2) { c.save(); c.globalAlpha = 0.8 * A.seg(p, 0.2, 0.35); D.fill(c, (cc) => D.radialBlob(cc, 0, 0, 34, 14, 12, (i) => 0.8 + A.hash(i * 4.1) * 0.35), 'rgba(16,10,14,0.75)'); c.restore(); }
        if (p < 0.2) {
          const q = A.seg(p, 0, 0.2);
          D.shadow(c, 0, 0, 12, 3.4, 0.3);
          c.save(); c.translate(Math.sin(p * 200) * 1.5 * q, y); c.scale(1 + 0.3 * q, 1 + 0.3 * q); volatileBody(c, Rm, { swell: 1, heat: 1, t, lid: 0, look: [0, 0] }); c.restore();
          D.glow(c, 0, y, 30 * q, FIRE.rgb, q);
          return;
        }
        explosion(c, boom, 0, y + 6, 40, 61);
        D.burst(7, 67, (i, r1, r2, r3) => {
          const q = A.seg(boom, 0, 0.7); if (q >= 1) return;
          const a = r1 * TAU, d = 20 + r2 * 46;
          const gx = Math.cos(a) * d * A.easeOut(q), gy = A.lerp(y, Math.sin(a) * d * 0.4, q) - 40 * (0.5 + r3) * q * (1 - q) * 2;
          c.save(); c.globalAlpha = 1 - A.seg(boom, 0.6, 0.9); c.translate(gx, gy); c.rotate(q * 9 * (r3 - 0.5)); const gs = 2.4 + r3 * 2.4;
          chunk(c, 0, Rm.chitin, gs, 67 + i);
          c.restore();
        });
        return;
      }
      if (s.state === 'idle') { y += Math.sin(p * TAU) * 2.2; x = Math.sin(p * TAU * 2) * 0.8; look = [Math.sin(p * TAU) * 0.7, 0.3]; }
      else if (s.state === 'move') { const d = facing(s); tilt = 0.18 * d; y += Math.sin(p * TAU) * 1.6; look = [d, 0.2]; }
      else if (s.state === 'attack') { const q = A.seg(p, 0, 0.85); swell = A.easeOut(q) * (1 - A.seg(p, 0.9, 1)); heat = 0.5 + 0.5 * q; x = Math.sin(p * 120) * 1.4 * q; flap = p * TAU * 8; look = [Math.sin(p * 40) * 0.5, 0.2]; }
      else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); lid = 0.7; heat = 1; }
      D.shadow(c, x * 0.6, 0, 12, 3.4, 0.28);
      c.save(); c.translate(x, y); c.rotate(tilt); c.scale(sx, sy); volatileBody(c, Rm, { flap, swell, heat, look, lid, t }); c.restore();
    },
  });

  /* ================================================================
     13. BURROWER — lamprey worm under the floor. Pops up, fires a ring.
     ================================================================ */
  function hole(c, w, front, seed = 71) {
    if (w <= 0.02) return;
    if (!front) {
      D.fill(c, (cc) => D.radialBlob(cc, 0, 0, 15 * w, 6 * w, 10, (i) => 0.88 + A.hash(seed + i) * 0.22), '#0b090e');
      D.stroke(c, (cc) => D.radialBlob(cc, 0, 0, 15 * w, 6 * w, 10, (i) => 0.88 + A.hash(seed + i) * 0.22), P.ink, 2);
      for (let i = 0; i < 4; i++) { const a = PI + 0.3 + i * 0.8; D.line(c, Math.cos(a) * 16 * w, Math.sin(a) * 6.5 * w, Math.cos(a) * 24 * w, Math.sin(a) * 9 * w, 'rgba(10,8,14,0.6)', 1.3); }
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2;
      const isFront = Math.sin(a) > 0;
      if (isFront !== !!front) continue;
      const rr = (2.6 + A.hash(seed + i * 5) * 2.2) * Math.min(1, w * 1.2), x = Math.cos(a) * 16.5 * w, y = Math.sin(a) * 6.8 * w;
      D.solid(c, (cc) => D.rpoly(cc, [x - rr, y, x - rr * 0.4, y - rr * 0.9, x + rr * 0.8, y - rr * 0.6, x + rr, y + rr * 0.3, x, y + rr * 0.5], 1), RUB, { k: 1, h: 0.5, lw: 1.6 });
    }
  }
  function worm(c, Rm, o = {}) {
    const H = o.H ?? 38, sway = o.sway || 0, mo = o.mouth || 0;
    const hx = sway, hy = -H;
    c.save(); c.beginPath(); c.rect(-60, -200, 120, 200.5); c.clip();
    const NS = 6;
    for (let i = 0; i < NS; i++) {
      const q = i / (NS - 1), y = A.lerp(7, hy + 8, q), x = sway * q * q, r = A.lerp(10, 8.2, q);
      D.solid(c, (cc) => D.ell(cc, x, y, r, r * 0.82), Rm.flesh, { k: 1.8, decal: (cc) => {
        cc.fillStyle = Rm.chitin.b; cc.beginPath(); D.ell(cc, x - r * 0.12, y - r * 0.32, r * 1.02, r * 0.66); cc.fill();
        cc.fillStyle = Rm.chitin.l; cc.beginPath(); D.ell(cc, x - r * 0.45, y - r * 0.6, r * 0.32, r * 0.14, -0.2); cc.fill();
        cc.beginPath(); D.ell(cc, x - r * 0.12, y - r * 0.32, r * 1.02, r * 0.66); cc.lineWidth = 1.2; cc.strokeStyle = P.ink; cc.stroke();
      } });
    }
    c.restore();
    D.solid(c, (cc) => D.ell(cc, hx, hy, 13, 10.2), Rm.chitin, { k: 2.4 });
    const mr = 3.4 + mo * 6;
    D.flat(c, (cc) => D.ell(cc, hx, hy + 1, mr + 2.4, (mr + 2.4) * 0.78), Rm.flesh.b, { lw: 1.8 });
    D.flat(c, (cc) => D.ell(cc, hx, hy + 1, mr, mr * 0.78), '#22071a', { lw: 0 });
    if (o.charge > 0) { D.glow(c, hx, hy + 1, 8 + 16 * o.charge, Rm.shot.rgb, o.charge); c.beginPath(); D.circ(c, hx, hy + 1, mr * 0.45 * o.charge); c.fillStyle = Rm.shot.core; c.fill(); }
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, x = hx + Math.cos(a) * (mr + 1.2), y = hy + 1 + Math.sin(a) * (mr + 1.2) * 0.78;
      const ix = hx + Math.cos(a) * (mr - 1.6 - mo), iy = hy + 1 + Math.sin(a) * (mr - 1.6 - mo) * 0.78;
      c.beginPath(); c.moveTo(x + Math.cos(a + 1.6) * 1.4, y + Math.sin(a + 1.6) * 1.1); c.lineTo(ix, iy); c.lineTo(x + Math.cos(a - 1.6) * 1.4, y + Math.sin(a - 1.6) * 1.1); c.closePath();
      c.fillStyle = Rm.tooth.b; c.fill(); c.lineWidth = 0.9; c.strokeStyle = P.ink; c.stroke();
    }
    for (const [ex, ey] of [[-8, -6], [0, -8.6], [8, -6]]) glowEye(c, hx + ex, hy + ey, 1.7, Rm.glow, 0.9, o.squint || 0);
  }
  function mound(c, p, seed = 79) {
    c.save(); c.scale(1.25, 1.25);
    const b = Math.sin(p * TAU * 2) * 0.12;
    D.solid(c, (cc) => { cc.moveTo(-17, 0.5); cc.quadraticCurveTo(-12, -10 - b * 20, 0, -11 - b * 10); cc.quadraticCurveTo(12, -10 + b * 20, 17, 0.5); cc.quadraticCurveTo(0, 4, -17, 0.5); cc.closePath(); }, RUB, { k: 2.4 });
    for (let i = 0; i < 6; i++) {
      const x = -11 + i * 4.4 + Math.sin(p * TAU * 2 + i) * 1.2, y = -6 - Math.abs(Math.sin(i * 1.3)) * 4 - Math.max(0, Math.sin(p * TAU * 4 + i * 2)) * 3;
      const r = 2 + (i % 3) * 0.8;
      D.solid(c, (cc) => D.rpoly(cc, [x - r, y, x - r * 0.3, y - r, x + r, y - r * 0.4, x + r * 0.6, y + r * 0.6], 0.8), RUB, { k: 1, h: 0.5, lw: 1.5 });
    }
    for (let i = 0; i < 3; i++) { const q = (p * 2 + i / 3) % 1; puff(c, -14 + i * 14, -4 - q * 12, 2.4 + q * 3, 0.6 * A.bump(q), RUB); }
    c.restore();
  }
  reg({
    id: 'burrower', name: 'Burrower', pivot: -32,
    role: 'Tunnels under the floor (untargetable), erupts, fires a ring of 10 shots, submerges.',
    box: [-66, -104, 66, 28],
    states: ST({
      idle: { dur: 1.4, loop: true, frames: 10 },
      move: { dur: 0.7, loop: true, frames: 8, note: 'burrowing mound' },
      emerge: { dur: 0.7, loop: false, frames: 9 },
      attack: { dur: 1.0, loop: false, frames: 12 },
      submerge: { dur: 0.6, loop: false, frames: 8 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      let H = 38, sway = 0, mouth = 0.15, charge = 0, w = 1, sx = 1, sy = 1, squint = 0;
      if (s.state === 'move') { D.shadow(c, 0, 1, 18, 4.4, 0.3); mound(c, p); return; }
      if (s.state === 'death') {
        hole(c, 1, false);
        const fl = A.seg(p, 0, 0.4);
        if (p < 0.45) { c.save(); c.rotate(0.9 * A.easeIn(fl)); worm(c, Rm, { H: 38 * (1 - 0.3 * fl), mouth: 1 }); c.restore(); }
        hole(c, 1, true);
        return gooDeath(c, Object.assign({}, s, { p: A.seg(p, 0.3, 1) * 0.9 + 0.1 }), { y: -24, size: 18, seed: 83, R: Rm, gibs: 8, body: () => {} });
      }
      if (s.state === 'idle') { sway = Math.sin(p * TAU) * 3; mouth = 0.15 + 0.15 * A.bump(A.seg(p, 0.3, 0.7)); H = 38 + Math.sin(p * TAU * 2) * 1.2; }
      else if (s.state === 'emerge' || s.state === 'submerge') {
        const q = s.state === 'emerge' ? p : 1 - p;
        w = A.easeOutBack(A.seg(q, 0, 0.35)); H = 38 * (s.state === 'emerge' ? A.easeOutBack(A.seg(q, 0.25, 0.9)) : A.easeIn(A.seg(q, 0.15, 1)));
        mouth = 0.4 * A.seg(q, 0.6, 1); squint = 0.5;
        if (s.state === 'emerge') D.burst(7, 89, (i, r1, r2, r3) => {
          const qq = A.seg(p, 0.2, 0.8); if (qq <= 0 || qq >= 1) return;
          const a = -PI / 2 + (r1 - 0.5) * 2.6, d = 8 + r2 * 30;
          const x = Math.cos(a) * d * qq, y = -Math.abs(Math.sin(a)) * d * qq * 1.6 + 60 * qq * qq * (0.6 + r3) - 4;
          const r = 2 + r3 * 2.2; D.solid(c, (cc) => D.rpoly(cc, [x - r, y, x, y - r, x + r, y, x, y + r * 0.8], 0.8), RUB, { k: 1, h: 0.4, lw: 1.4 });
        });
      } else if (s.state === 'attack') {
        mouth = A.easeOutBack(A.seg(p, 0, 0.35)) * (1 - A.smooth(A.seg(p, 0.7, 1)));
        charge = A.seg(p, 0.15, 0.4) * (1 - A.seg(p, 0.42, 0.5)); squint = 0.6 * mouth;
        const f = A.bump(A.seg(p, 0.4, 0.6)); sy = 1 - 0.12 * f; sx = 1 + 0.1 * f; H = 38 + 4 * A.seg(p, 0, 0.4) * (1 - f);
        if (s.fx && p > 0.42) { const q = A.seg(p, 0.42, 1); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, d = 10 + q * 46; shot(c, Math.cos(a) * d, -38 + Math.sin(a) * d * 0.85, 4.4, 1 - A.seg(q, 0.8, 1), a, Rm); } }
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); mouth = 0.6; squint = 1; }
      hole(c, w, false);
      c.save(); c.scale(sx, sy); if (H > 1) worm(c, Rm, { H, sway, mouth, charge, squint }); c.restore();
      hole(c, w, true);
    },
  });

  /* ================================================================
     14. HUSK — a fallen marine overgrown by the hive.
     Reuses the hero rig with a corrupted skin + flesh overgrowth.
     On death the parasite crawls out of the helmet.
     ================================================================ */
  const HUSK_SKIN = {
    primary: { dd: '#33362a', d: '#464a37', b: '#5e6349', l: '#737858', ll: '#8b9070' },
    secondary: { dd: '#252d30', d: '#323d40', b: '#455154', l: '#5a6769', ll: '#738082' },
    joint: P.charcoal,
    trim: { dd: '#5e5644', d: '#887d62', b: '#a99d7f', l: '#c4b898', ll: '#ddd2b6' },
    visor: { dd: '#2e200c', d: '#4c3510', b: '#6e5220', l: '#8a6c38', ll: '#b8986a' },
  };
  function huskPose(dir) {
    return { body: dir, aim: dir, head: null, phase: null, bob: 0, headBob: 0, padBob: 0, recoil: 0, flash: 0, rest: true, face: 'off', look: 0,
      sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, hover: 0, headRot: 0.16, headOx: 0, headOy: 2.4, rifle: false, arms: null, shadowA: 1, shadowS: 1,
      visorMix: { col: '#4a1438', t: 0.45 }, visorDim: 0.6, padLift: -1.2, jet: 0, after: [], before: [], overHead: [] };
  }
  function pustule(c, Rm, x, y, r, a = 1) {
    D.solid(c, (cc) => D.circ(cc, x, y, r), Rm.flesh, { k: r * 0.3, h: r * 0.15, lw: 1.5 });
    D.glow(c, x, y - r * 0.2, r * 2.6, Rm.glow.rgb, 0.6 * a);
    c.beginPath(); D.circ(c, x - r * 0.15, y - r * 0.2, r * 0.5); c.fillStyle = Rm.glow.b; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.38, r * 0.2); c.fillStyle = Rm.glow.core; c.fill();
  }
  function growth(c, Rm, x, y, r, seed) {
    D.solid(c, (cc) => D.radialBlob(cc, x, y, r, r * 0.8, 7, (i) => 0.75 + A.hash(seed + i * 2.3) * 0.45), Rm.flesh, { k: r * 0.25 });
  }
  // flesh + parasite eye bursting through the cracked visor (helmet-local coords)
  function huskHead(c, Rm, view, t, eyeA = 1) {
    const side = view === 'right' || view === 'left';
    if (view === 'up') {
      growth(c, Rm, -5, -10, 8.5, 3); growth(c, Rm, 7, -4, 6, 9);
      pustule(c, Rm, -6, -12, 2.6, 0.8 + 0.2 * Math.sin(t * 5)); pustule(c, Rm, 8, -5, 2, 0.7);
      tube(c, Rm.flesh, -10, -6, -16, 2, -14, 12, 4, 1.6, 1.8);
      return;
    }
    c.save(); if (view === 'left') c.scale(-1, 1);
    const vx = side ? 9 : -2, vy = side ? -2 : -1.5;
    c.strokeStyle = P.ink; c.lineWidth = 1.2; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(vx - 9, vy - 7); c.lineTo(vx - 5, vy - 3); c.lineTo(vx - 6, vy + 1); c.lineTo(vx - 2, vy + 4);
    c.moveTo(vx + 4, vy - 8); c.lineTo(vx + 3, vy - 4); c.lineTo(vx + 7, vy - 1); c.stroke();
    growth(c, Rm, vx, vy, 5.6, 5);
    const ey = vy - 0.4;
    c.save(); c.globalAlpha = eyeA; eye(c, vx + 0.4, ey, 3.2, { R: Rm, slit: true, look: [side ? 1 : 0, 0.2], lidCol: Rm.flesh.b, lid: 0.15 + 0.6 * A.bump(A.seg((t % 2.2) / 2.2, 0.85, 0.95)) }); c.restore();
    tube(c, Rm.flesh, side ? -2 : -9, -15, side ? -10 : -16, -12, side ? -14 : -18, -2, 4.2, 1.6, 1.8);
    pustule(c, Rm, side ? -6 : 9, -13, 2.2, 0.8 + 0.2 * Math.sin(t * 5));
    c.restore();
  }
  function huskOver(Rm, view, t, P0, eyeA) {
    // drawn in body space after the helmet (P0.overHead)
    return (c) => {
      const side = view === 'right' || view === 'left';
      const hx = (side ? (view === 'right' ? 1 : -1) : 0) + P0.headOx, hy = -46 + P0.headBob + P0.headOy;
      if (side) { const sg = view === 'right' ? 1 : -1; growth(c, Rm, 1.5 * sg, -31, 6.5, 11); pustule(c, Rm, 4 * sg, -33, 2.2, 0.9); tube(c, Rm.flesh, 4 * sg, -26, 9 * sg, -21, 6 * sg, -14, 3.6, 1.4, 1.6); }
      else { growth(c, Rm, -17, -32, 7, 11); pustule(c, Rm, -19, -34, 2.4, 0.9); pustule(c, Rm, -13.5, -30, 1.6, 0.7); growth(c, Rm, 15, -22, 4.2, 17); }
      c.save(); c.translate(hx, hy); c.rotate(P0.headRot); huskHead(c, Rm, view, t, eyeA); c.restore();
    };
  }
  function huskLegVines(Rm, view) {
    return (c) => {
      if (view === 'up' || view === 'down') { tube(c, Rm.flesh, -10, -13, -3, -10, -9, -5, 3.2, 1.4, 1.6); tube(c, Rm.flesh, 9, -4, 4, -7, 8, -11, 2.8, 1.2, 1.5); }
      else tube(c, Rm.flesh, -6, -14, 3, -9, -2, -4, 3.2, 1.4, 1.6);
    };
  }
  function parasite(c, Rm, x, y, q, t) {
    // small flesh slug with a stalk eye. q: crawl phase
    const w = Math.sin(q * TAU * 2);
    for (let i = 0; i < 4; i++) { const lx = x - 8 + i * 4.2; tube(c, Rm.flesh, lx, y - 1, lx - 1.5 + Math.sin(q * TAU * 2 + i) * 1.6, y + 2, lx - 2.5 + Math.sin(q * TAU * 2 + i) * 2.2, y + 3.6, 2.2, 1, 1.3); }
    D.solid(c, (cc) => D.blobPath(cc, [x - 12, y, x - 7, y - 5 - w, x + 2, y - 6.5, x + 8, y - 4, x + 9, y + 1, x - 2, y + 2.6]), Rm.flesh, { k: 1.8, decal: (cc) => {
      cc.fillStyle = Rm.chitin.b; for (let i = 0; i < 3; i++) { cc.beginPath(); D.rr(cc, x - 8 + i * 4.8, y - 7 - w * (i === 0 ? 1 : 0.4), 3.4, 4, 1.4); cc.fill(); }
    } });
    tube(c, Rm.flesh, x + 6, y - 4, x + 8, y - 9, x + 10 + Math.sin(t * 4) * 1.4, y - 12, 2.4, 2, 1.5);
    eye(c, x + 10 + Math.sin(t * 4) * 1.4, y - 13.5, 3, { R: Rm, slit: true, look: [1, 0.3], brow: -0.4, lidCol: Rm.flesh.b });
  }
  reg({
    id: 'husk', name: 'Husk', pivot: -28,
    role: 'A fallen marine overrun by the hive. Slow, tanky; its parasite crawls out on death.',
    box: [-48, -84, 100, 24],
    states: ST({
      idle: { dur: 2.0, loop: true, dirs: true, frames: 10 },
      move: { dur: 1.1, loop: true, dirs: true, frames: 10 },
      attack: { dur: 1.0, loop: false, dirs: true, frames: 10 },
      death: { dur: 1.6, loop: false, frames: 18 },
    }),
    draw(c, s) {
      const H = ART.HERO; if (!H) return;
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t, dir = s.state === 'death' ? 'down' : (s.dir || 'down');
      const P0 = huskPose(dir);
      const side = dir === 'right' || dir === 'left', sg = dir === 'left' ? -1 : 1;
      const reach = (amt) => {
        if (dir === 'down') P0.arms = [[-12, -27, -7 - amt * 2, -13 - amt * 4, -16, -19], [12, -27, 7 + amt * 2, -15 - amt * 4, 16, -20]];
        else if (side) P0.arms = [[-1.5 * sg, -28, (17 + amt * 8) * sg, -27 - amt * 2, 8 * sg, -29], [2.5 * sg, -27, (19 + amt * 9) * sg, -23 - amt * 2, 10 * sg, -24]];
      };
      let eyeA = 1;
      if (s.state === 'idle') { P0.headRot = 0.16 + Math.sin(p * TAU) * 0.06; P0.headBob = Math.sin(p * TAU * 2) * 0.8; P0.bob = Math.sin(p * TAU * 2 - 0.5) * 0.5; reach(0); }
      else if (s.state === 'move') {
        P0.phase = p; const s2 = Math.abs(Math.sin(p * TAU));
        P0.bob = -s2 * (p < 0.5 ? 2.6 : 1); P0.headBob = -Math.abs(Math.sin(p * TAU - 0.7)) * 2.6; P0.headRot = 0.18 + Math.sin(p * TAU) * 0.1;
        P0.rot = Math.sin(p * TAU) * 0.04; reach(0.3 + 0.2 * Math.sin(p * TAU));
      } else if (s.state === 'attack') {
        const wind = A.seg(p, 0, 0.4), lunge = A.seg(p, 0.4, 0.6), rec = A.seg(p, 0.6, 1);
        const L = A.easeOut(lunge) * (1 - A.smooth(rec));
        reach(-0.5 * wind * (1 - lunge) + 1.4 * L);
        if (side) { P0.ox = (-3 * wind * (1 - lunge) + 9 * L) * sg; P0.rot = (-0.08 * wind * (1 - lunge) + 0.14 * L) * sg; }
        else { P0.oy = 3 * L; P0.sy = 1 - 0.06 * L; }
        P0.headRot = 0.16 - 0.25 * wind * (1 - lunge); P0.headOy = 2.4 - 2 * wind * (1 - lunge);
      } else if (s.state === 'hurt') { const w = A.wobble(s.t, 3.5, 9); P0.sx = 1 + 0.12 * w; P0.sy = 1 - 0.12 * w; P0.headRot = 0.16 - 0.3 * A.wobble(s.t, 2.4, 6); reach(0); }
      else if (s.state === 'death') {
        const buck = A.seg(p, 0.05, 0.3), top = A.easeIn(A.seg(p, 0.28, 0.42)), bnc = A.seg(p, 0.42, 0.5);
        P0.sy = 1 - 0.12 * A.smooth(buck) * (1 - top); P0.sx = 1 + 0.05 * A.smooth(buck) * (1 - top);
        P0.rot = (PI / 2) * 0.94 * top - 0.06 * Math.sin(bnc * PI) * (1 - bnc);
        P0.headRot = 0.2 + 0.2 * buck; P0.shadowS = 1 + top * 0.9; P0.shadowX = top * 26;
        P0.visorDim = 0.5 + 0.4 * A.seg(p, 0.3, 0.6);
        eyeA = 1 - A.seg(p, 0.45, 0.55);
        reach(0.2 * (1 - buck));
        // pool + parasite
        const crawl = A.seg(p, 0.5, 1);
        P0.before.push((cc) => splat(cc, 50, 2, 20 * A.easeOutBack(A.seg(p, 0.42, 0.7)), 91, Rm.bile));
        P0.after.push((cc) => {
          if (p < 0.5) return;
          const bx = 52 + crawl * 30, by = -2 + crawl * 8;
          for (let i = 0; i < 5; i++) { const q = i / 5; if (q > crawl) break; const dx = A.lerp(46, bx, q), dy = A.lerp(-4, by, q) + 2; D.flat(cc, (k) => D.ell(k, dx, dy, 2.6 - q, 1.3), Rm.bile.b, { lw: 1 }); }
          const em = A.easeOutBack(A.seg(p, 0.5, 0.65)) * 1.3;
          cc.save(); cc.translate(bx, by); cc.scale(em, em); cc.translate(-bx, -by); parasite(cc, Rm, bx, by, crawl * 2.5, t); cc.restore();
        });
      }
      if (s.state !== 'death' || p < 0.55) P0.overHead.push(huskOver(Rm, dir, t, P0, eyeA));
      else P0.overHead.push((cc) => { const hy = -46 + P0.headOy; cc.save(); cc.translate(0, hy); cc.rotate(P0.headRot); growth(cc, Rm, -3, -1.5, 4.5, 5); D.fill(cc, (q) => D.ell(q, -2, -1.5, 3, 2.2), '#1a0610'); cc.restore(); });
      P0.after.unshift(huskLegVines(Rm, dir));
      if (s.state === 'death') P0.after.shift();
      H.drawHero(c, HUSK_SKIN, P0, s);
    },
  });
})();
