/* =====================================================================
   PROPOSALS · ART KIT — shared helpers for the proposed content
   (3 maps, 2 bosses, 5 enemies). NOT part of the game: only
   showcase.html and arena.html load src/proposals/*.

   These mirror the private helpers in src/art/enemies.js (eye, tube,
   wing, gooDeath, hit recoil...) so the new aliens are drawn with the
   exact same line weights, cel shading, eyes, goo and death pops.
   If one of these graduates into the game, move its art into
   src/art/enemies.js / bosses.js and drop the copy here.

   ART.NEXT = { RAMPS, BASE, ELITE, eye, eyes2, glowEye, tube, tubePath,
     wing, teeth, claw, limb, shot, speedLines, puff, puddle, droplet,
     gooDeath, withLight, mirrored, rotated, reg, ST, hurtTint, hurtSq,
     CRYSTAL, MOLTEN, SLAG, SAC, GOO, CHITIN, ... }
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;

  /* ------------------------------------------------------------ RAMPS */
  // the roster's ramps (same values as src/art/enemies.js)
  const SMOKE = { d: '#2e2a33', b: '#4a4552', l: '#67616f' };
  const ELITE_SHOT = { core: '#fff1d6', b: '#ff8a2a', d: '#b8400a', rgb: '255,140,50' };
  const SAC = { dd: '#4e2440', d: '#9c5a7c', b: '#d79cb6', l: '#efc4d6', ll: '#fff0f6' };
  const GOO = ART.GOO || { dd: '#1b2b0b', d: '#335416', b: '#57841f', l: '#89bb2e', ll: '#d9f39a', rgb: '137,187,46' };
  const JELLY = ART.JELLY || { dd: '#24400e', d: '#437018', b: '#6fa326', l: '#a3d63c', ll: '#e8fbb6' };
  const CHITIN = { dd: '#1f1529', d: '#36264a', b: '#54396f', l: '#785898', ll: '#a083be' };

  /* new ramps for the proposals — every one sits inside the roster's family:
     magenta flesh, violet chitin, acid glow. Crystal = enemy-energy magenta
     made solid (Prismid, Harrower's blades glow). Slag + molten = the
     Crucible's foundry armor (environment colors, never projectiles). */
  const CRYSTAL = { dd: '#3e0a2c', d: '#7c1a5c', b: '#c63a8e', l: '#f27ac2', ll: '#ffd6ee', rgb: '255,90,180' };
  const SLAG = { dd: '#151113', d: '#251d20', b: '#3b3134', l: '#564a4e', ll: '#7a6c70' };
  const MOLTEN = { core: '#fff1d2', b: '#ff8a2e', d: '#d2400f', dd: '#7a1c08', rgb: '255,120,45' };
  const BELL = { dd: '#3a1a46', d: '#6a3a86', b: '#a46ac0', l: '#d6a6e6', ll: '#f6e2ff' }; // jelly membrane (Shroud)
  const BONE = { dd: '#6a604e', d: '#a49880', b: '#d8ceb4', l: '#f2ead6', ll: '#ffffff' };

  const BASE = {
    sac: SAC, flesh: P.flesh, chitin: CHITIN, bile: GOO, mem: P.membrane, tooth: P.tooth,
    glow: P.acid, iris: { d: P.acid.d, b: P.acid.b, l: P.acid.core }, shot: P.enemyShot, jelly: JELLY,
    crystal: CRYSTAL, bell: BELL, slag: SLAG, molten: MOLTEN, bone: BONE,
  };
  const ELITE = {
    sac: D.tintRamp(SAC, '#ff6a2a', 0.3), flesh: D.tintRamp(P.flesh, '#ff2d1f', 0.4),
    chitin: D.tintRamp(CHITIN, '#3a0a10', 0.5),
    bile: GOO, mem: D.tintRamp(P.membrane, '#ff4a1f', 0.35), tooth: P.tooth,
    glow: { core: '#fff2d6', b: '#ffb23a', d: '#d0600e', rgb: '255,170,60' },
    iris: { d: '#c0600e', b: '#ffb23a', l: '#fff2d6' }, shot: ELITE_SHOT,
    jelly: D.tintRamp(JELLY, '#ff6a1a', 0.55),
    crystal: { dd: '#4a1a06', d: '#9a3a0c', b: '#e8731e', l: '#ffb25a', ll: '#fff0cc', rgb: '255,150,50' },
    bell: D.tintRamp(BELL, '#ff5a2a', 0.4), slag: SLAG, molten: MOLTEN, bone: BONE,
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
  function rotated(c, x, y, rot, fn) { c.save(); c.translate(x, y); c.rotate(rot); withLight(rot, 1, 1, fn); c.restore(); }
  const facing = (s) => (s.dir === 'left' ? -1 : 1);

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

  /* alien eye: tooth sclera, acid iris, ink pupil, glint (as enemies.js) */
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
  function eyes2(c, x, y, dx, r, o = {}) {
    const a = o.angry || 0;
    eye(c, x - dx, y, r, Object.assign({}, o, { brow: -a }));
    eye(c, x + dx, y, r, Object.assign({}, o, { brow: a }));
  }
  function glowEye(c, x, y, r, G, a = 1, squint = 0) {
    const ry = r * (1 - squint * 0.75);
    D.glow(c, x, y, r * 3.2, G.rgb, a);
    c.beginPath(); D.ell(c, x, y, r, ry); c.fillStyle = G.b; c.fill();
    c.beginPath(); D.ell(c, x - r * 0.22, y - ry * 0.22, r * 0.45, ry * 0.45); c.fillStyle = G.core; c.fill();
    c.beginPath(); D.ell(c, x, y, r, ry); D.ink(c, 1.2);
  }
  function wing(c, x, y, len, wid, ang, open, flip, tint = 'rgba(214,234,240,0.58)') {
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.rotate(ang); c.scale(Math.max(0.2, open), 1);
    const path = (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(len * 0.3, -wid, len * 0.85, -wid * 0.95, len, -wid * 0.15); cc.bezierCurveTo(len * 0.92, wid * 0.55, len * 0.4, wid * 0.5, 0, 0); cc.closePath(); };
    c.beginPath(); path(c); c.fillStyle = tint; c.fill();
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
  // telegraph ring on the floor (enemy color): where something is about to happen
  function floorRing(c, x, y, rx, ry, a, rgb = P.enemyShot.rgb, t = 0) {
    if (a <= 0) return;
    const pul = 0.5 + 0.5 * Math.sin(t * 16);
    c.save(); c.globalAlpha *= a;
    D.fill(c, (cc) => D.ell(cc, x, y, rx, ry), `rgba(${rgb},${0.1 + 0.1 * pul})`);
    c.setLineDash([6, 5]); c.lineDashOffset = -t * 20;
    c.beginPath(); D.ell(c, x, y, rx, ry); c.lineWidth = 2; c.strokeStyle = `rgba(${rgb},${0.6 + 0.4 * pul})`; c.stroke();
    c.setLineDash([]); c.restore();
  }

  /* ---------------------------------------------------- HURT / DEATH */
  function hurtTint(s) {
    if (s.state === 'hurt') return { color: '#ffffff', a: 0.8 * (1 - A.seg(s.p, 0.2, 1)) };
    if (s.state === 'death' && s.p < 0.13) return { color: '#ffffff', a: 0.85 };
    return null;
  }
  const hurtSq = (s) => { const w = A.wobble(s.t, 3.5, 9); return [1 + 0.2 * w, 1 - 0.2 * w]; };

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
  function droplet(c, x, y, r, ang, len, B) {
    c.save(); c.translate(x, y); c.rotate(ang);
    withLight(ang, 1, 1, () => {
      const L = Math.max(r * 1.2, len);
      const path = (cc) => { cc.moveTo(-L, 0); cc.quadraticCurveTo(-r * 0.7, -r * 1.02, 0, -r); cc.arc(0, 0, r, -PI / 2, PI / 2); cc.quadraticCurveTo(-r * 0.7, r * 1.02, -L, 0); cc.closePath(); };
      if (r < 1.5) D.fill(c, path, B.b); else D.solid(c, path, B, { k: r * 0.35, h: r * 0.2, lw: 1.1 });
    });
    c.restore();
  }
  function chunk(c, kind, R, g, seed) {
    if (kind === 0) {
      const shell = (cc) => { cc.moveTo(-g, g * 0.35); cc.quadraticCurveTo(-g * 0.75, -g * 0.95, g * 0.95, -g * 0.55); cc.quadraticCurveTo(g * 0.5, -g * 0.05, g * 0.7, g * 0.5); cc.quadraticCurveTo(-g * 0.1, g * 0.1, -g, g * 0.35); cc.closePath(); };
      D.solid(c, shell, R, { k: g * 0.4, h: g * 0.16, lw: 1.4 });
      c.beginPath(); c.moveTo(-g * 0.55, -g * 0.12); c.quadraticCurveTo(-g * 0.2, -g * 0.62, g * 0.5, -g * 0.48); c.lineWidth = Math.max(0.8, g * 0.18); c.strokeStyle = R.l; c.lineCap = 'round'; c.stroke();
    } else if (kind === 3) { // crystal shard
      D.solid(c, (cc) => D.poly(cc, [-g * 0.4, g * 0.8, -g * 0.55, -g * 0.2, 0, -g * 1.1, g * 0.5, -g * 0.15, g * 0.35, g * 0.8]), R, { k: g * 0.35, h: g * 0.2, lw: 1.3 });
      c.beginPath(); c.moveTo(0, -g * 0.9); c.lineTo(-g * 0.12, g * 0.6); c.lineWidth = 0.9; c.strokeStyle = R.ll || R.l; c.stroke();
    } else {
      D.solid(c, (cc) => D.radialBlob(cc, 0, 0, g, g * 0.82, 6, (i) => 0.78 + A.hash(seed + i * 2.9) * 0.38), R, { k: g * 0.38, h: g * 0.18, lw: 1.4 });
      if (kind === 2) { c.beginPath(); D.ell(c, g * 0.1, g * 0.35, g * 0.6, g * 0.3); c.fillStyle = GOO.b; c.fill(); }
      c.beginPath(); D.circ(c, -g * 0.32, -g * 0.3, Math.max(0.6, g * 0.2)); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
    }
  }
  /* shared death (as enemies.js): swell → pop → chunks arc out → droplets → pool.
     o: { y, size, seed, R, body(c), gibs, drops, gibRamps, shardRamp } */
  function gooDeath(c, s, o) {
    const p = s.p, Rm = o.R, sz = o.size, B = Rm.bile, y0 = o.y;
    const out = 1 - A.seg(p, 0.8, 1);
    puddle(c, 0, 0, sz * 0.95 * A.easeOutBack(A.seg(p, 0.14, 0.42)), o.seed, B, out);
    if (p < 0.13) {
      const q = A.seg(p, 0, 0.13), k = 1 + 0.3 * A.easeIn(q), j = Math.sin(q * 46) * 0.05 * q;
      c.save(); c.translate(0, y0); c.scale(k * (1 + j), k * (1 - j) * 0.96); c.translate(0, -y0); o.body(c); c.restore();
    }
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
    const ramps = o.gibRamps || [Rm.chitin, Rm.flesh, Rm.chitin];
    if (p >= 0.11) D.burst(o.gibs || 6, o.seed, (i, r1, r2, r3) => {
      const a = (i / (o.gibs || 6)) * TAU + r1 * 0.8, d = sz * (0.75 + r2 * 0.85);
      const T1 = 0.5 + r3 * 0.12, q = A.seg(p, 0.11, T1), bq = A.seg(p, T1, T1 + 0.12);
      const gx = Math.cos(a) * d * A.easeOut(q) + Math.cos(a) * 3 * A.smooth(bq), gy = Math.sin(a) * d * 0.42 * A.easeOut(q) + 1 + Math.sin(a) * 1.4 * A.smooth(bq);
      const H = sz * (0.8 + r3 * 0.9);
      const y = A.lerp(y0, gy, q) - H * 4 * q * (1 - q) - 3.5 * Math.sin(bq * PI);
      if (out <= 0) return;
      const g = sz * (0.13 + r3 * 0.1) + 1.4;
      c.save(); c.globalAlpha *= out;
      D.shadow(c, gx, gy + 1, g * 1.1, g * 0.36, 0.22 * q);
      c.translate(gx, y); c.rotate(r2 * 6 + q * (r1 - 0.5) * 9 + bq * (r1 - 0.5) * 2);
      const R = ramps[i % ramps.length];
      chunk(c, R === Rm.chitin ? 0 : R === o.shardRamp ? 3 : (i % 2 ? 1 : 2), R, g, o.seed + i * 7);
      c.restore();
    });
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

  /* register an enemy exactly like enemies.js does: hurt tint, elite variant,
     art scale, and the 0.26 s squash + recoil away from the round (s.hitAt) */
  const HIT_T = 0.26;
  function reg(def) {
    def.id = 'enemy.' + def.id; def.cat = 'enemies'; def.proposal = true;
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

  ART.NEXT = {
    RAMPS, BASE, ELITE, SAC, GOO, JELLY, CHITIN, CRYSTAL, SLAG, MOLTEN, BELL, BONE, SMOKE,
    withLight, mirrored, rotated, facing, tube, tubePath, eye, eyes2, glowEye, wing, teeth, claw, limb,
    shot, speedLines, puff, floorRing, hurtTint, hurtSq, puddle, droplet, chunk, gooDeath, reg, ST,
    // content lists (filled by the art files) for the showcase
    enemies: [], bosses: [], maps: [],
  };
})();
