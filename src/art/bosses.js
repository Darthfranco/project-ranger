/* =====================================================================
   BOSSES — big aliens (and one rogue mech) that end each floor.
   Same house style as the hero: P.ink outlines, D.solid cel shading,
   light from the upper-left. Alien glow = acid, enemy shots = magenta.
   Origin (0,0) = ground contact center. Hovering bosses keep their
   shadow at the origin. Projectiles in the previews only draw with s.fx.
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const { seg, lerp, clamp, bump, smooth, easeIn, easeOut, easeOutBack, wobble, hash } = A;

  /* ------------------------------------------------------------ RAMPS */
  const IRIS = { d: P.acid.d, b: P.acid.b, l: P.acid.core };
  const IRIS_RED = { d: P.alarm.d, b: P.alarm.l, l: P.alarm.ll };
  const IRIS_MAG = { d: P.enemyShot.d, b: P.enemyShot.b, l: P.enemyShot.core };
  const SCLERA = { d: P.tooth.d, b: P.tooth.b, l: P.tooth.l };
  const ACIDR = { d: P.acid.d, b: P.acid.b, l: P.acid.core };
  const MAW = '#26081c';
  const GUN = { dd: '#1f1e25', d: '#34333c', b: '#4d4b57', l: '#686572', ll: '#8d8a97' };
  const DUST = '#8a7f86';
  const BILE = ART.GOO || P.bile; // shared glossy alien blood (defined in enemies.js)

  /* ---------------------------------------------------------- HELPERS */
  function withLight(rot, sx, sy, fn) {
    const L = D.LIGHT, ox = L[0], oy = L[1];
    const cs = Math.cos(-rot), sn = Math.sin(-rot);
    let lx = cs * ox - sn * oy, ly = sn * ox + cs * oy;
    lx *= Math.sign(sx) || 1; ly *= Math.sign(sy) || 1;
    L[0] = lx; L[1] = ly;
    try { fn(); } finally { L[0] = ox; L[1] = oy; }
  }
  function mirrored(c, on, fn) {
    if (!on) return fn();
    c.save(); c.scale(-1, 1); withLight(0, -1, 1, fn); c.restore();
  }
  // run fn in a rotated frame at (x,y) while keeping the light upper-left in world space
  function rotated(c, x, y, rot, fn) { c.save(); c.translate(x, y); c.rotate(rot); withLight(rot, 1, 1, fn); c.restore(); }
  const qpt = (p0, pc, p1, u) => [(1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * pc[0] + u * u * p1[0], (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * pc[1] + u * u * p1[1]];
  const jitter = (t, amt, seed = 0, rate = 30) => (hash(Math.floor(t * rate) + seed) - 0.5) * 2 * amt;

  /**
   * Alien eye. o: look [x,y] (-1..1) · lid 0..1 · angry 0..1 · side (-1 left eye, +1 right)
   * iris ramp · dilate · round pupil · dead (X) · veins (bloodshot 0..1) · skin (lid ramp) · glow
   */
  function eye(c, x, y, r, o = {}) {
    const lid = o.lid || 0, look = o.look || [0, 0], iris = o.iris || IRIS, skin = o.skin || P.flesh, side = o.side || 1;
    if (o.socket !== false) D.fill(c, (c) => D.circ(c, x + r * 0.06, y + r * 0.1, r * 1.2), skin.dd || skin.d);
    D.solid(c, (c) => D.circ(c, x, y, r), SCLERA, {
      k: r * 0.22, h: r * 0.08, lw: o.lw ?? clamp(r * 0.2, 1.5, 3),
      decal: (c) => {
        if (o.dead) {
          c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.5); c.lineTo(x + r * 0.5, y + r * 0.5); c.moveTo(x + r * 0.5, y - r * 0.5); c.lineTo(x - r * 0.5, y + r * 0.5);
          c.lineWidth = Math.max(1.5, r * 0.24); c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke();
          return;
        }
        if (o.veins) {
          c.strokeStyle = D.rgba(P.alarm.b, 0.75 * o.veins); c.lineWidth = Math.max(0.8, r * 0.06);
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU + 0.4, a2 = a + (hash(i * 3.3) - 0.5) * 0.6;
            c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            c.quadraticCurveTo(x + Math.cos(a2) * r * 0.75, y + Math.sin(a2) * r * 0.75, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); c.stroke();
          }
        }
        const ix = x + look[0] * r * 0.36, iy = y + look[1] * r * 0.36;
        c.beginPath(); D.circ(c, ix, iy, r * 0.64); c.fillStyle = iris.d; c.fill();
        c.beginPath(); D.circ(c, ix - r * 0.06, iy - r * 0.08, r * 0.54); c.fillStyle = iris.b; c.fill();
        c.beginPath(); D.circ(c, ix - r * 0.18, iy - r * 0.2, r * 0.22); c.fillStyle = iris.l; c.beginPath(); c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
        const dl = o.dilate ?? 1;
        c.beginPath(); o.round ? D.circ(c, ix, iy, r * 0.28 * dl) : D.ell(c, ix, iy, r * 0.14 * dl, r * 0.46); c.fillStyle = P.ink; c.fill();
        c.beginPath(); D.circ(c, ix - r * 0.27, iy - r * 0.3, Math.max(0.7, r * 0.15)); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();
        if (lid > 0.01 || o.angry) {
          const ly = y - r + 2 * r * clamp(lid + (o.angry ? 0.18 : 0)), sl = -(o.angry || 0) * r * 0.55 * side;
          c.fillStyle = skin.b;
          c.beginPath(); c.moveTo(x - r - 2, y - r - 2); c.lineTo(x + r + 2, y - r - 2); c.lineTo(x + r + 2, ly + sl); c.lineTo(x - r - 2, ly - sl); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(x - r - 2, ly - sl); c.lineTo(x + r + 2, ly + sl); c.lineWidth = Math.max(1.2, r * 0.15); c.strokeStyle = P.ink; c.stroke();
        }
      },
    });
    if (o.glow) D.glow(c, x, y, r * 2.4, o.glowRgb || P.acid.rgb, o.glow);
  }

  // teeth along a quadratic curve, pointing along normal * dir
  function teeth(c, p0, pc, p1, n, len, dir = 1, o = {}) {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, du = 0.5 / n;
      const a = qpt(p0, pc, p1, u - du * 0.9), b = qpt(p0, pc, p1, u + du * 0.9), m = qpt(p0, pc, p1, u);
      const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      const nx = (-ty / tl) * dir, ny = (tx / tl) * dir;
      const L = len * (o.even ? 1 : 0.65 + 0.35 * Math.sin(u * PI)) * (0.85 + 0.3 * hash(i * 7.1 + (o.seed || 0)));
      D.flat(c, (c) => { c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0] + nx * L * 0.5 - tx * 0.08, m[1] + ny * L * 0.5 - ty * 0.08, m[0] + nx * L, m[1] + ny * L); c.lineTo(b[0], b[1]); c.closePath(); }, o.col || P.tooth.b, { lw: o.lw ?? 1.3 });
    }
  }

  const shot = (c, x, y, r = 5, a = 1) => D.orb(c, x, y, r, P.enemyShot, a);
  const acidShot = (c, x, y, r = 5, a = 1) => D.orb(c, x, y, r, P.acid, a);

  // droplets / chunks flying out with gravity
  function gooBurst(c, x, y, n, p, seed, o = {}) {
    if (p <= 0 || p >= 1) return;
    const power = o.power || 90, spread = o.spread ?? TAU, up = o.up ?? -PI / 2, g = o.g ?? 160, size = o.size || 4;
    D.burst(n, seed, (i, r1, r2, r3) => {
      const a = spread >= TAU ? r1 * TAU : up + (r1 - 0.5) * spread;
      const v = power * (0.45 + r2 * 0.75);
      const px = x + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p * 0.85 + g * p * p;
      const rr = size * (0.55 + r3) * (1 - p * 0.55);
      const isChunk = o.chunks && i % 3 === 0;
      const ramp = isChunk ? (o.chunkRamp || P.flesh) : (o.ramp || BILE);
      if (isChunk) {
        D.solid(c, (c) => D.radialBlob(c, px, py, rr * 1.15, rr, 6, (k) => 0.78 + 0.38 * hash(seed + i * 3 + k)), ramp, { k: rr * 0.36, h: rr * 0.16, lw: 1.5 });
        D.fill(c, (c) => D.circ(c, px - rr * 0.35, py - rr * 0.32, Math.max(0.7, rr * 0.22)), 'rgba(255,255,255,0.5)');
        return;
      }
      // goo: a teardrop pointing along its velocity (tail trails behind)
      const vx = Math.cos(a) * v, vy = Math.sin(a) * v * 0.85 + 2 * g * p, ang = Math.atan2(vy, vx), L = rr * (1.4 + Math.min(1.6, Math.hypot(vx, vy) / 120));
      rotated(c, px, py, ang, () => D.solid(c, (c) => { c.moveTo(-L, 0); c.quadraticCurveTo(-rr * 0.7, -rr * 1.02, 0, -rr); c.arc(0, 0, rr, -PI / 2, PI / 2); c.quadraticCurveTo(-rr * 0.7, rr * 1.02, -L, 0); c.closePath(); }, ramp, { k: rr * 0.34, h: rr * 0.18, lw: 1.3 }));
    });
  }
  // death pop: a soft flash + an irregular goo splash that snaps open and thins out (q 0..1)
  function splashPop(c, x, y, R, q, seed = 5) {
    if (q <= 0 || q >= 1) return;
    D.glow(c, x, y, R * 1.6, P.acid.rgb, 0.7 * (1 - q));
    const r = R * (0.45 + 0.75 * easeOut(q)), al = 1 - easeIn(q);
    const sp = (i) => (i % 2 ? 0.66 + 0.16 * hash(seed + i) : 1 + 0.22 * hash(seed + i * 2.3));
    c.save(); c.globalAlpha *= al;
    D.fill(c, (c) => D.radialBlob(c, x, y, r, r * 0.8, 18, sp), BILE.b);
    D.fill(c, (c) => D.radialBlob(c, x, y, r * 0.62, r * 0.5, 14, sp), BILE.l);
    D.fill(c, (c) => D.circ(c, x, y, r * 0.3 * (1 - q)), '#ffffff');
    c.restore();
  }
  // flattened floor splat (decal)
  function splat(c, x, y, r, seed, ramp = BILE, a = 1) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    D.fill(c, (c) => D.radialBlob(c, x, y, r, r * 0.42, 14, (i) => 0.72 + 0.5 * hash(seed + i * 1.7)), ramp.d);
    D.fill(c, (c) => D.radialBlob(c, x - r * 0.05, y - r * 0.04, r * 0.8, r * 0.32, 12, (i) => 0.75 + 0.4 * hash(seed + i * 2.3)), ramp.b);
    for (let i = 0; i < 6; i++) { const a2 = hash(seed + i * 5.1) * TAU, d = r * (1.05 + hash(seed + i * 3.3) * 0.5), rr = r * 0.06 + 1.6; D.fill(c, (c) => D.ell(c, x + Math.cos(a2) * d, y + Math.sin(a2) * d * 0.42, rr, rr * 0.6), ramp.b); }
    D.fill(c, (c) => D.ell(c, x - r * 0.28, y - r * 0.1, r * 0.22, r * 0.07), ramp.l);
    c.restore();
  }
  function puff(c, x, y, r, a, col = '#5a5560', hi = '#77717d') {
    if (a <= 0.01 || r <= 0) return;
    c.save(); c.globalAlpha *= a;
    D.fill(c, (c) => { D.circ(c, x, y, r); D.circ(c, x + r * 0.7, y + r * 0.2, r * 0.7); D.circ(c, x - r * 0.65, y + r * 0.3, r * 0.6); }, col);
    D.fill(c, (c) => D.circ(c, x - r * 0.25, y - r * 0.25, r * 0.5), hi);
    c.restore();
  }
  function dustRing(c, x, y, p, R = 50, n = 7, seed = 3) {
    if (p <= 0 || p >= 1) return;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash(seed + i) * 0.5; const d = R * (0.5 + easeOut(p) * 0.7); puff(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.4 - p * 6, 4 + p * 7, 0.75 * (1 - p), DUST, '#a89da4'); }
  }
  function sparks(c, x, y, n, p, seed, len = 10, cols, spread = TAU, base = -PI / 2) {
    if (p <= 0 || p >= 1) return;
    cols = cols || [P.hazard.l, '#ffffff', P.alarm.l];
    D.burst(n, seed, (i, r1, r2, r3) => {
      const a = spread >= TAU ? r1 * TAU : base + (r1 - 0.5) * spread;
      const d0 = 3 + p * (16 + r2 * 22), d1 = d0 + len * (1 - p) * (0.6 + r3 * 0.6);
      c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1 + p * p * 8);
      c.lineWidth = 2.4 * (1 - p) + 0.5; c.strokeStyle = cols[i % cols.length]; c.lineCap = 'round'; c.stroke();
    });
  }
  function ring(c, x, y, rx, ry, col, lw, a = 1) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.beginPath(); D.ell(c, x, y, rx, ry); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); c.restore();
  }
  // red floor warning (where something will land)
  function warnZone(c, x, y, rx, ry, t, a = 1) {
    if (a <= 0) return;
    const pul = 0.5 + 0.5 * Math.sin(t * 18);
    c.save(); c.globalAlpha *= a;
    D.fill(c, (c) => D.ell(c, x, y, rx, ry), `rgba(${P.alarm.rgb},${0.12 + 0.12 * pul})`);
    c.setLineDash([7, 5]); ring(c, x, y, rx, ry, P.alarm.l, 2.2, 0.6 + 0.4 * pul); c.setLineDash([]);
    c.restore();
  }
  function explosion(c, x, y, p, R = 50, seed = 1) {
    if (p <= 0 || p >= 1) return;
    const grow = easeOut(seg(p, 0, 0.3)), fade = seg(p, 0.35, 1);
    D.glow(c, x, y, R * 2.6, '255,170,70', 1 - seg(p, 0, 0.5));
    // smoke
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + hash(seed + i) * 0.6; const d = R * (0.35 + 0.6 * easeOut(p)); puff(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - p * R * 0.6, R * (0.22 + 0.2 * p), 0.85 * (1 - fade)); }
    // fire lobes
    const lobes = (rr, col) => D.fill(c, (c) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + seed; D.circ(c, x + Math.cos(a) * rr * 0.45, y + Math.sin(a) * rr * 0.4 - p * R * 0.3, rr * (0.55 + 0.15 * hash(seed + i))); } }, col);
    const k = grow * (1 - fade * 0.85);
    if (k > 0.02) {
      lobes(R * k, P.alarm.b); lobes(R * 0.78 * k, '#ff8a3a'); lobes(R * 0.55 * k, P.hazard.b); lobes(R * 0.3 * k, '#fff3d0');
    }
    ring(c, x, y, R * (0.4 + 1.6 * easeOut(p)), R * (0.2 + 0.8 * easeOut(p)), '#fff3d0', 3 * (1 - p), 1 - p);
    sparks(c, x, y, 10, p, seed + 9, 14);
  }
  // simple debris chunk tumbling
  function debris(c, x, y, n, p, seed, ramp = GUN, power = 120) {
    if (p <= 0 || p >= 1) return;
    D.burst(n, seed, (i, r1, r2, r3) => {
      const a = -PI / 2 + (r1 - 0.5) * 2.6, v = power * (0.5 + r2 * 0.6);
      const px = x + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p + 220 * p * p;
      const s = 3 + r3 * 4;
      rotated(c, px, py, p * 12 * (r1 - 0.5), () => D.solid(c, (c) => D.rpoly(c, [-s, -s * 0.7, s, -s * 0.5, s * 0.7, s * 0.8, -s * 0.8, s * 0.6], 1), ramp, { k: 1.2, h: 0.5, lw: 1.6 }));
    });
  }
  // a thin "screech" ring for roars
  function screech(c, x, y, p, R, n = 3, col = P.enemyShot.b) {
    for (let i = 0; i < n; i++) { const q = (p * 1.4 - i * 0.22); if (q <= 0 || q >= 1) continue; ring(c, x, y, R * (0.3 + q), R * (0.3 + q) * 0.6, col, 4 * (1 - q), 1 - q); }
  }

  // generic flash used by every boss
  function bossTint(s) {
    if (s.state === 'hurt' && s.p < 0.6) return { color: Math.floor(s.t / 0.06) % 2 ? '#ffffff' : P.alarm.l, a: 0.6 * (1 - s.p / 0.6) + 0.12 };
    if (s.state === 'death' && s.p < 0.4) return Math.floor(s.t / 0.09) % 2 ? { color: '#ffffff', a: 0.4 * (1 - s.p / 0.4) + 0.1 } : null;
    return null;
  }
  const blinkAt = (t, period, off = 0, len = 0.11) => { const q = (t + off) % period; return q > period - len ? 1 : 0; };

  /* =================================================================
     1. GORGER — bloated toad-blob with chitin back plates, three eyes,
        an unhinging belly-mouth and glowing acid flank sacs.
     ================================================================= */
  const GS = 1.3; // gorger master scale
  function gorgerBodyPath(rx, ry, ph) {
    return (c) => {
      const pts = [], n = 14, cy = -44;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const w = 1 + 0.035 * Math.sin(a * 3 + ph) + 0.022 * Math.sin(a * 5 - ph * 1.3);
        const x = Math.cos(a) * rx * w; let y = cy + Math.sin(a) * ry * w;
        const base = cy + ry * 0.8; if (y > base) y = base + (y - base) * 0.3;
        pts.push(x, y);
      }
      D.blobPath(c, pts);
    };
  }
  function gorgerLeg(c, x, y, sd, tuck) {
    const yy = y - tuck * 9;
    mirrored(c, sd < 0, () => {
      const X = Math.abs(x);
      D.solid(c, (c) => D.rpoly(c, [X - 9, yy - 16, X + 8, yy - 16, X + 12, yy - 2, X + 6, yy + 1, X - 10, yy + 1, X - 12, yy - 4], 3.5), P.chitin, { k: 2, h: 0.9, lw: 2.6 });
      for (let i = 0; i < 3; i++) {
        const cx = X - 6 + i * 6;
        D.flat(c, (c) => { c.moveTo(cx - 2.6, yy - 1); c.quadraticCurveTo(cx - 1, yy + 4, cx + 1.2, yy + 4.5); c.lineTo(cx + 2.6, yy - 1); c.closePath(); }, P.tooth.b, { lw: 1.4 });
      }
    });
  }
  function gorgerMouth(c, m, t, R, o = {}) {
    const W = 40, y0 = -33;
    if (m < 0.05) {
      D.stroke(c, (c) => { c.moveTo(-W, y0 - 3); c.quadraticCurveTo(0, y0 + 9, W, y0 - 3); }, P.ink, 2.8);
      [-26, -13, 13, 26].forEach((x, i) => {
        const u = (x + W) / (2 * W); const [px, py] = qpt([-W, y0 - 3], [0, y0 + 9], [W, y0 - 3], u);
        D.flat(c, (c) => { c.moveTo(px - 3, py - 0.5); c.lineTo(px, py + 5 + (i % 2)); c.lineTo(px + 3, py - 0.5); c.closePath(); }, P.tooth.b, { lw: 1.3 });
      });
    } else {
      const ww = W + 3 * m, top = y0 - 11 * m, bot = y0 + 8 + 60 * m;
      const path = (c) => { c.moveTo(-ww, y0); c.quadraticCurveTo(0, top, ww, y0); c.quadraticCurveTo(0, bot, -ww, y0); c.closePath(); };
      D.flat(c, path, MAW, {
        lw: 3,
        decal: (c) => {
          const g = c.createRadialGradient(0, y0 + 24 * m, 2, 0, y0 + 24 * m, 30 * m + 4);
          g.addColorStop(0, `rgba(${P.acid.rgb},${0.45 * m})`); g.addColorStop(1, `rgba(${P.acid.rgb},0)`);
          c.fillStyle = g; c.fillRect(-ww, top, ww * 2, bot - top);
          // tongue
          const ty = y0 + 4 + 34 * m;
          D.solid(c, (c) => D.ell(c, Math.sin(t * 3) * 4 * m, ty + 8 * m, 20 * m + 4, 10 * m + 3), P.flesh, { k: 2, h: 1, lw: 2 });
          D.line(c, Math.sin(t * 3) * 4 * m, ty + 2 * m, Math.sin(t * 3) * 4 * m, ty + 12 * m, P.flesh.d, 1.6);
          teeth(c, [-ww, y0], [0, top], [ww, y0], 7, 7 + 5 * m, 1, { seed: 1 });
          const half = (y0 + bot) / 2;
          teeth(c, [-ww, y0], [0, bot - (bot - y0) * 0.02], [ww, y0], 7, 6 + 5 * m, -1, { seed: 4 });
          void half;
        },
      });
    }
    // drool strands
    const drool = o.drool ?? 1;
    if (drool > 0) {
      [[-28, 0.0], [16, 1.7], [31, 3.1]].forEach(([x, ph], i) => {
        const L = (5 + 7 * (0.5 + 0.5 * Math.sin(t * 1.6 + ph))) * drool + m * 10;
        const [px, py] = m < 0.05 ? qpt([-W, y0 - 3], [0, y0 + 9], [W, y0 - 3], (x + W) / (2 * W)) : qpt([-W - 3 * m, y0], [0, y0 + 8 + 60 * m], [W + 3 * m, y0], (x + W) / (2 * W));
        D.stroke(c, (c) => { c.moveTo(px, py); c.quadraticCurveTo(px + 1, py + L * 0.6, px, py + L); }, BILE.d, 3.2);
        D.stroke(c, (c) => { c.moveTo(px, py); c.quadraticCurveTo(px + 1, py + L * 0.6, px, py + L); }, BILE.l, 1.4);
        D.solid(c, (c) => D.circ(c, px, py + L + 1, 2.2), BILE, { k: 0.8, h: 0.4, lw: 1.2 });
        void i;
      });
    }
  }
  function drawGorger(c, o) {
    const t = o.t;
    const R = o.enrage ? D.tintRamp(P.flesh, P.alarm.b, 0.3 * o.enrage) : P.flesh;
    const lift = o.lift || 0;
    const sh = 1 - clamp(lift / 220) * 0.55;
    D.shadow(c, 0, 0, 64 * GS * sh, 15 * GS * sh, 0.36 * sh);
    o.floor && o.floor(c);
    c.save();
    c.translate(o.ox || 0, -lift);
    c.scale((o.sx || 1) * GS, (o.sy || 1) * GS);
    const tuck = o.tuck || 0;
    gorgerLeg(c, -46, -4, -1, tuck); gorgerLeg(c, 46, -4, 1, tuck);
    // acid flank sacs (behind body edge)
    const inf = o.inflate || 0;
    [-1, 1].forEach((sd) => {
      const pul = 0.5 + 0.5 * Math.sin(t * 4 + sd);
      const r = 11 + inf * 5 + pul * 1.2 + (o.enrage || 0) * 3;
      D.glow(c, sd * 56, -40, r * 2.6, P.acid.rgb, 0.45 + 0.3 * pul + inf * 0.4);
      D.solid(c, (c) => D.circ(c, sd * 56, -40, r), ACIDR, { k: 2.4, h: 1.2, lw: 2.6,
        decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); D.ell(c, sd * 56 - r * 0.35, -40 - r * 0.4, r * 0.3, r * 0.16, -0.5); c.fill(); } });
    });
    gorgerLeg(c, -22, 0, -1, tuck); gorgerLeg(c, 22, 0, 1, tuck);
    const rx = 58 * (1 + inf * 0.12), ry = 46 * (1 + inf * 0.1);
    D.solid(c, gorgerBodyPath(rx, ry, t * 1.7), R, {
      k: 6, h: 2.6, lw: 3.2,
      decal: (c) => {
        c.fillStyle = R.l; c.globalAlpha = 0.55; c.beginPath(); D.ell(c, 0, -18, 42, 15); c.fill(); c.globalAlpha = 1;
        c.fillStyle = R.d;
        [[-40, -54, 4], [-34, -42, 2.6], [44, -52, 3.4], [38, -64, 2.2], [-46, -30, 2.4], [48, -30, 3]].forEach(([x, y, r]) => { c.beginPath(); D.circ(c, x, y, r); c.fill(); });
        if (o.enrage) {
          c.strokeStyle = D.rgba(P.alarm.d, 0.8 * o.enrage); c.lineWidth = 1.6;
          for (let i = 0; i < 5; i++) { const x0 = -48 + i * 24; c.beginPath(); c.moveTo(x0, -22); c.quadraticCurveTo(x0 + 8, -40, x0 + 2, -58); c.stroke(); }
        }
        if (o.crack) {
          c.save(); c.globalCompositeOperation = 'lighter';
          c.strokeStyle = `rgba(${P.acid.rgb},${o.crack})`; c.lineWidth = 2.6; c.lineJoin = 'round';
          [[-30, -70, 1], [20, -26, 2], [42, -60, 3], [-44, -36, 4]].forEach(([x, y, sd]) => {
            c.beginPath(); c.moveTo(x, y);
            for (let k = 1; k < 5; k++) c.lineTo(x + (hash(sd * 9 + k) - 0.5) * 20 * o.crack, y + k * 6 * o.crack * (sd % 2 ? 1 : -1));
            c.stroke();
          });
          c.restore();
        }
      },
    });
    // back plates
    const plate = (pts, r) => D.solid(c, (c) => D.rpoly(c, pts, r), P.chitin, { k: 2.6, h: 1.2, lw: 2.8,
      decal: (c) => { c.strokeStyle = P.chitin.dd; c.lineWidth = 1.4; c.beginPath(); const n = pts.length / 2; let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += pts[i * 2]; my += pts[i * 2 + 1]; } mx /= n; my /= n; c.moveTo(mx - 10, my + 2); c.quadraticCurveTo(mx, my - 4, mx + 10, my + 2); c.stroke(); } });
    const lp = -inf * 4;
    plate([-56, -66 + lp, -36, -86 + lp, -20, -74 + lp, -26, -58 + lp, -48, -52 + lp], 5);
    plate([56, -66 + lp, 36, -86 + lp, 20, -74 + lp, 26, -58 + lp, 48, -52 + lp], 5);
    plate([-24, -94 + lp, 24, -94 + lp, 31, -76 + lp, 15, -66 + lp, -15, -66 + lp, -31, -76 + lp], 6);
    [[-11, -84], [11, -84], [-40, -70], [40, -70]].forEach(([x, y], i) => {
      const g = 0.6 + 0.4 * Math.sin(t * 3 + i);
      D.glow(c, x, y + lp, 8, P.acid.rgb, g);
      D.fill(c, (c) => D.circ(c, x, y + lp, 2.3), P.acid.b);
    });
    // eyes
    const look = o.look || [0, 0.2];
    const iris = o.enrage ? IRIS_RED : IRIS;
    eye(c, -25, -57, 7.2, { look, lid: o.lidL ?? o.lid ?? 0, angry: o.angry, side: -1, skin: R, iris, dead: o.dead, veins: o.enrage });
    eye(c, 25, -57, 7.2, { look, lid: o.lidR ?? o.lid ?? 0, angry: o.angry, side: 1, skin: R, iris, dead: o.dead, veins: o.enrage });
    eye(c, 0, -61, 11, { look, lid: o.lid ?? 0, angry: o.angry ? o.angry * 0.6 : 0, skin: R, iris, dilate: o.dilate, dead: o.dead, veins: o.enrage });
    gorgerMouth(c, o.mouth || 0, t, R, { drool: o.drool });
    c.restore();
  }
  function drawGorgerHusk(c, t, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.scale(GS, GS);
    splat(c, 0, -2, 86, 7, BILE);
    D.solid(c, (c) => D.radialBlob(c, 0, -10, 62, 17, 14, (i) => 0.85 + 0.25 * hash(i * 1.9)), P.flesh, { k: 3.5, h: 1.6, lw: 3 });
    rotated(c, -30, -22, -0.35, () => D.solid(c, (c) => D.rpoly(c, [-18, -6, 14, -10, 18, 4, -14, 8], 4), P.chitin, { k: 2, h: 1, lw: 2.6 }));
    rotated(c, 28, -18, 0.3, () => D.solid(c, (c) => D.rpoly(c, [-16, -6, 16, -8, 14, 6, -15, 7], 4), P.chitin, { k: 2, h: 1, lw: 2.6 }));
    rotated(c, 2, -26, 0.08, () => D.solid(c, (c) => D.rpoly(c, [-20, -7, 20, -7, 22, 5, -22, 5], 5), P.chitin, { k: 2, h: 1, lw: 2.6 }));
    eye(c, -8, -14, 7, { dead: true, skin: P.flesh });
    eye(c, 12, -13, 5, { dead: true, skin: P.flesh });
    // tongue lolling
    D.solid(c, (c) => D.ell(c, 40, -6, 12, 5, 0.3), P.flesh, { k: 1.6, h: 0.8, lw: 2 });
    c.restore();
  }

  ART.register({
    id: 'boss.gorger', cat: 'bosses', name: 'The Gorger',
    role: 'Floor 1 boss. Hops toward you, vaults off-screen and slams down in a shot ring, sprays a cone of spit.',
    box: [-170, -300, 170, 136],
    states: {
      idle: { dur: 1.6, loop: true, frames: 12 },
      move: { dur: 1.1, loop: true, frames: 10 },
      attack_a: { dur: 1.8, loop: false, frames: 14 },
      attack_b: { dur: 2.2, loop: false, frames: 16 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 1.0, loop: true, frames: 10 },
      death: { dur: 2.6, loop: false, frames: 20 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T };
      const breathe = Math.sin((T / 1.6) * TAU);
      switch (s.state) {
        case 'idle':
          o.sx = 1 + 0.025 * breathe; o.sy = 1 - 0.022 * breathe;
          o.look = [Math.sin(T * 0.9) * 0.7, 0.25 + Math.sin(T * 0.6) * 0.2];
          o.lid = blinkAt(T, 1.6, 0); o.lidL = blinkAt(T, 1.6, 0.4); o.lidR = blinkAt(T, 1.6, 0.25);
          o.mouth = 0; break;
        case 'move': {
          const cr = bump(seg(p, 0, 0.22)), air = seg(p, 0.18, 0.72), land = bump(seg(p, 0.7, 0.88));
          o.lift = Math.sin(PI * air) * 46;
          o.sy = 1 - 0.16 * cr + 0.12 * bump(air) - 0.18 * land; o.sx = 1 + 0.12 * cr - 0.08 * bump(air) + 0.14 * land;
          o.tuck = bump(air); o.look = [0, 0.6]; o.drool = 1 - bump(air);
          o.after = (c) => dustRing(c, 0, 0, seg(p, 0.72, 1), 72, 7, 5);
          break;
        }
        case 'attack_a': {
          const inf = smooth(seg(p, 0.04, 0.42)) * (1 - smooth(seg(p, 0.8, 1)));
          o.inflate = inf; o.ox = p < 0.44 ? Math.sin(T * 70) * 1.4 * inf : 0;
          o.angry = 0.8; o.look = [0, 0.7];
          o.mouth = p < 0.42 ? 0.1 * inf * (0.5 + 0.5 * Math.sin(T * 50)) : p < 0.5 ? easeOutBack(seg(p, 0.42, 0.5)) : p < 0.78 ? 1 : 1 - smooth(seg(p, 0.78, 0.92));
          o.sy = 1 + 0.06 * inf - 0.06 * bump(seg(p, 0.42, 0.6)); o.sx = 1 + 0.08 * inf;
          if (s.fx) o.after = (c) => {
            for (let w = 0; w < 3; w++) for (let i = 0; i < 7; i++) {
              const ti = 0.46 + w * 0.09 + Math.abs(i - 3) * 0.008; if (p < ti) continue;
              const a = PI / 2 + (i / 6 - 0.5) * 1.5 + (w - 1) * 0.08 + (hash(i * 4.1 + w) - 0.5) * 0.1;
              const d = (p - ti) * 290;
              if (d > 120) continue;
              shot(c, Math.cos(a) * d, -34 + Math.sin(a) * d * 0.9, 4.4 + hash(i + w * 7) * 1.8, 1 - seg(d, 92, 120));
            }
            gooBurst(c, 0, -32, 8, seg(p, 0.45, 0.8), 21, { power: 70, spread: 1.6, up: PI / 2, g: 60, size: 3 });
          };
          break;
        }
        case 'attack_b': {
          const cr = bump(seg(p, 0, 0.16));
          const up = easeOut(seg(p, 0.14, 0.4)), down = easeIn(seg(p, 0.7, 0.8));
          o.lift = (p < 0.7 ? up : 1 - down) * 150;
          const imp = seg(p, 0.8, 1);
          o.sy = 1 - 0.18 * cr + 0.14 * (p > 0.14 && p < 0.8 ? 1 : 0) * (1 - bump(seg(p, 0.4, 0.7)) * 0.5) - 0.28 * bump(seg(p, 0.8, 0.92));
          o.sx = 2 - o.sy;
          o.tuck = p > 0.16 && p < 0.8 ? 1 : 0; o.angry = 1; o.look = [0, 1];
          o.mouth = p > 0.8 ? 0.35 * bump(imp) : 0;
          o.floor = (c) => warnZone(c, 0, 0, 86, 22, T, seg(p, 0.3, 0.45) * (1 - seg(p, 0.79, 0.82)));
          o.after = (c) => {
            if (imp > 0) {
              ring(c, 0, -2, 50 + imp * 120, 14 + imp * 36, P.cream.l, 5 * (1 - imp), 1 - imp);
              dustRing(c, 0, 0, imp, 86, 9, 13);
              if (s.fx) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const d = 30 + imp * 110; shot(c, Math.cos(a) * d, -10 + Math.sin(a) * d * 0.55, 5, 1 - seg(imp, 0.75, 1)); }
            }
          };
          break;
        }
        case 'hurt': {
          const w = wobble(t, 3, 7);
          o.sx = 1 + 0.12 * w; o.sy = 1 - 0.12 * w; o.ox = -4 * bump(seg(p, 0, 0.6));
          o.lid = p < 0.7 ? 1 : 0; o.angry = 1; o.mouth = 0.3 * bump(seg(p, 0, 0.8));
          o.after = (c) => gooBurst(c, 12, -72, 6, seg(p, 0, 0.8), 31, { power: 60, size: 3 });
          break;
        }
        case 'enrage': {
          const b2 = Math.sin((T / 0.5) * TAU);
          o.enrage = 1; o.sx = 1 + 0.04 * b2; o.sy = 1 - 0.035 * b2; o.angry = 1; o.inflate = 0.35;
          o.mouth = 0.18 + 0.06 * Math.sin(T * 12); o.look = [jitter(T, 0.5, 1, 6), 0.4]; o.drool = 1.4;
          o.after = (c) => { for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1; puff(c, -30 + i * 30 + Math.sin(q * 6) * 4, -124 - q * 34, 4 + q * 6, 0.5 * bump(q), '#b9aab4', '#ddd0d8'); } };
          break;
        }
        case 'death': {
          const sw = easeIn(seg(p, 0.22, 0.62)), popped = p >= 0.62;
          if (!popped) {
            o.ox = jitter(T, 3 + sw * 3, 0, 32); o.sx = 1 + 0.26 * sw + 0.03 * Math.sin(T * 40); o.sy = 1 + 0.22 * sw - 0.03 * Math.sin(T * 40);
            o.inflate = sw; o.crack = sw; o.dilate = 0.5; o.look = [jitter(T, 0.9, 3, 9), jitter(T, 0.6, 7, 9)];
            o.mouth = 0.25 + 0.15 * Math.sin(T * 40); o.lid = 0;
            o.after = (c) => gooBurst(c, 0, -78, 7, seg(p, 0.05, 0.4), 41, { power: 70, size: 3 });
          }
          if (popped) {
            const q = seg(p, 0.62, 1);
            drawGorgerHusk(c, T, seg(p, 0.62, 0.68));
            D.glow(c, 0, -58, 150, P.acid.rgb, 1 - seg(q, 0, 0.3));
            splashPop(c, 0, -58, 110, seg(q, 0, 0.45), 51);
            gooBurst(c, 0, -64, 24, q, 51, { power: 170, size: 6, chunks: true, g: 180 });
            return;
          }
          break;
        }
      }
      drawGorger(c, o);
      o.after && o.after(c);
    },
  });


  /* =================================================================
     2. HIVE MATRIARCH — moth-winged hive queen. Honeycomb abdomen full of
        birthing pores, regal flesh ruff, crown of acid-tipped spikes.
     ================================================================= */
  const MEMB = P.membrane;
  function brood(c, x, y, t, sc = 1, o = {}) {
    c.save(); c.translate(x, y); c.scale(sc, sc);
    const fl = Math.sin(t * 60 + (o.seed || 0)) * 0.5 + 0.5;
    [-1, 1].forEach((sd) => {
      c.save(); c.scale(sd, 1); c.rotate(-0.5 - fl * 0.6);
      D.fill(c, (c) => D.ell(c, 9, 0, 9, 4.2), D.rgba(MEMB.l, 0.6));
      D.stroke(c, (c) => D.ell(c, 9, 0, 9, 4.2), P.ink, 1.6);
      c.restore();
    });
    D.solid(c, (c) => D.ell(c, 0, 1, 7.2, 6.4), P.chitin, { k: 1.6, h: 0.7, lw: 2 });
    D.flat(c, (c) => { c.moveTo(-2, 6.5); c.lineTo(0, 11); c.lineTo(2, 6.5); c.closePath(); }, P.tooth.b, { lw: 1.3 });
    if (o.dead) eye(c, 0, -0.5, 3.6, { dead: true, socket: false, lw: 1.3 });
    else eye(c, 0, -0.5, 3.6, { look: o.look || [0, 0.3], socket: false, lw: 1.3, round: true });
    c.restore();
  }
  function wing(c, len, wid, alpha, spot) {
    const pts = [0, -wid * 0.3, len * 0.3, -wid, len * 0.75, -wid * 1.02, len, -wid * 0.3, len * 0.92, wid * 0.5, len * 0.58, wid * 0.72, len * 0.22, wid * 0.55, 0, wid * 0.32];
    c.save(); c.globalAlpha *= alpha;
    D.fill(c, (c) => D.blobPath(c, pts), D.rgba(MEMB.l, 0.58));
    D.clipTo(c, (c) => D.blobPath(c, pts), (c) => {
      c.fillStyle = D.rgba(MEMB.b, 0.55); c.beginPath(); D.ell(c, len * 0.55, wid * 0.55, len * 0.6, wid * 0.55); c.fill();
      c.strokeStyle = D.rgba(MEMB.dd, 0.75); c.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.4, -wid * 0.55 + k * wid * 0.42, len * (0.8 + 0.05 * k), -wid * 0.8 + k * wid * 0.44); c.stroke(); }
      if (spot) {
        c.beginPath(); D.circ(c, len * 0.66, -wid * 0.2, wid * 0.42); c.fillStyle = P.flesh.b; c.fill();
        c.beginPath(); D.circ(c, len * 0.66, -wid * 0.2, wid * 0.27); c.fillStyle = P.ink; c.fill();
        c.beginPath(); D.circ(c, len * 0.66, -wid * 0.2, wid * 0.16); c.fillStyle = P.acid.b; c.fill();
      }
    });
    c.restore();
    D.stroke(c, (c) => D.blobPath(c, pts), P.ink, 2.2);
  }
  function drawMatriarch(c, o) {
    const t = o.t, alt = o.alt ?? 1;
    const H = 104 * alt + (o.bob || 0);
    const shS = 0.75 + 0.25 * (1 - clamp(H / 140));
    if (o.floor) o.floor(c);
    D.shadow(c, 0, 0, 52 * shS, 13 * shS, 0.3);
    c.save();
    c.translate(o.ox || 0, -H);
    c.rotate(o.rot || 0);
    const L = (fn) => withLight(o.rot || 0, 1, 1, fn);
    L(() => {
      const fs = o.flap ?? 1, ph = t * TAU / 0.16 * fs;
      const flapU = Math.sin(ph) * 0.42 * (1 - (o.wingOpen || 0) * 0.8), flapL = Math.sin(ph + 0.8) * 0.3 * (1 - (o.wingOpen || 0) * 0.8);
      const sq = 0.72 + 0.28 * Math.abs(Math.cos(ph * 0.5));
      const wa = o.wingAlpha ?? 1;
      // wings (behind)
      [-1, 1].forEach((sd) => {
        c.save(); c.scale(sd, 1);
        withLight(0, sd, 1, () => {
          c.save(); c.translate(15, -4); c.rotate(-0.62 - (o.wingOpen || 0) * 0.35 + flapU); c.scale(1, sq); wing(c, 78, 22, wa, true); c.restore();
          c.save(); c.translate(13, 6); c.rotate(0.42 + (o.wingOpen || 0) * 0.2 - flapL); c.scale(1, sq); wing(c, 50, 15, wa, false); c.restore();
        });
        c.restore();
      });
      // dangling legs
      for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
        const x0 = sd * (8 + i * 4), y0 = 10, sw = Math.sin(t * 2.2 + i + sd) * 0.18 + (o.legsUp || 0);
        const x1 = x0 + sd * (8 + i * 2) * Math.cos(sw), y1 = y0 + 14 * Math.cos(sw * 0.5) - i * 2;
        const x2 = x1 + sd * 3, y2 = y1 + 12 + i;
        D.stroke(c, (c) => { c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); }, P.ink, 4.4);
        D.stroke(c, (c) => { c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); }, P.chitin.l, 2);
      }
      // abdomen (honeycomb)
      const sw = o.swell || 0, glow = o.poreGlow ?? 0.5;
      c.save(); c.translate(0, 34); c.scale(1 + sw * 0.12 - (o.squeeze || 0) * 0.1, 1 + sw * 0.08 + (o.squeeze || 0) * 0.06);
      const abd = (c) => D.radialBlob(c, 0, 0, 36, 31, 12, (i) => 1 + 0.03 * Math.sin(i * 2 + t * 2));
      const ramp = o.enrage ? D.tintRamp(MEMB, P.alarm.b, 0.25) : MEMB;
      D.solid(c, abd, ramp, {
        k: 4.5, h: 2, lw: 3,
        decal: (c) => {
          const hx = 9.5, hy = 8.2;
          c.lineWidth = 1.3; c.strokeStyle = D.rgba(ramp.dd, 0.8);
          for (let r = -4; r <= 4; r++) for (let q = -4; q <= 4; q++) {
            const cx = q * hx + (r % 2 ? hx / 2 : 0), cy = r * hy;
            c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + PI / 6; const px = cx + Math.cos(a) * 5.4, py = cy + Math.sin(a) * 5; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.stroke();
          }
        },
      });
      // birthing pores
      [[-14, -4], [12, -6], [0, 9], [-20, 12], [20, 10]].forEach(([x, y], i) => {
        const g = clamp(glow + 0.2 * Math.sin(t * 5 + i * 1.3));
        D.glow(c, x, y, 13, P.acid.rgb, g);
        D.solid(c, (c) => D.circ(c, x, y, 4.6 + g * 1.4), ACIDR, { k: 1.2, h: 0.5, lw: 1.8,
          decal: (c) => { c.fillStyle = D.rgba(P.chitin.d, 0.6); c.beginPath(); D.ell(c, x, y + 0.5, 2.2, 2.8, 0.4 + i); c.fill(); } });
      });
      // stinger tip
      D.solid(c, (c) => { c.moveTo(-6, 28); c.quadraticCurveTo(0, 46, 2, 50); c.quadraticCurveTo(3, 40, 6, 28); c.closePath(); }, P.chitin, { k: 1.4, h: 0.6, lw: 2.2 });
      c.restore();
      // thorax
      D.solid(c, (c) => D.rpoly(c, [-20, -12, 20, -12, 24, 4, 14, 16, -14, 16, -24, 4], 8), P.chitin, { k: 2.4, h: 1.1, lw: 2.8,
        decal: (c) => { c.fillStyle = P.chitin.l; c.beginPath(); D.rr(c, -3, -12, 6, 26, 3); c.fill(); } });
      // ruff collar
      for (let i = 0; i < 9; i++) {
        const a = PI + (i / 8) * PI;
        const x = Math.cos(a) * 21, y = -16 + Math.sin(a) * 10 + 6;
        rotated(c, x, y, a + PI / 2, () => D.solid(c, (c) => D.ell(c, 0, -4, 6.4, 10), P.flesh, { k: 1.6, h: 0.8, lw: 2 }));
      }
      // head
      c.save(); c.translate(0, -24 + (o.headDy || 0)); c.rotate(o.headRot || 0);
      withLight((o.rot || 0) + (o.headRot || 0), 1, 1, () => {
        // crown
        const cf = o.crown || 0;
        for (let i = 0; i < 5; i++) {
          const a = -PI / 2 + (i - 2) * (0.42 + cf * 0.12);
          const L2 = (i === 2 ? 26 : i % 2 ? 20 : 15) * (1 + cf * 0.25);
          rotated(c, Math.cos(a) * 12, -6 + Math.sin(a) * 10, a + PI / 2, () => {
            D.solid(c, (c) => { c.moveTo(-4.5, 2); c.quadraticCurveTo(-3, -L2 * 0.6, 0, -L2); c.quadraticCurveTo(3, -L2 * 0.6, 4.5, 2); c.closePath(); }, P.chitin, { k: 1.6, h: 0.8, lw: 2.2 });
            D.glow(c, 0, -L2 + 2, 7, P.acid.rgb, 0.6 + 0.4 * (o.enrage || cf));
            D.fill(c, (c) => D.circ(c, 0, -L2 + 3, 2), (o.enrage ? P.alarm.l : P.acid.b));
          });
        }
        // antennae
        [-1, 1].forEach((sd) => {
          const sway = Math.sin(t * 2 + sd) * 4;
          const pth = (c) => { c.moveTo(sd * 8, -8); c.quadraticCurveTo(sd * 26 + sway, -26, sd * 30 + sway, -14); };
          D.stroke(c, pth, P.ink, 3.6); D.stroke(c, pth, P.chitin.l, 1.6);
          D.glow(c, sd * 30 + sway, -14, 8, P.acid.rgb, 0.8);
          D.solid(c, (c) => D.circ(c, sd * 30 + sway, -14, 3), ACIDR, { k: 0.8, h: 0.4, lw: 1.6 });
        });
        D.solid(c, (c) => D.rpoly(c, [-17, -11, 17, -11, 20, 2, 10, 14, -10, 14, -20, 2], 8), P.chitin, { k: 2.4, h: 1.1, lw: 2.8 });
        // mandibles
        const m = o.mandible || 0;
        [-1, 1].forEach((sd) => rotated(c, sd * 6, 10, sd * (-0.15 - m * 0.55), () => {
          D.solid(c, (c) => { c.moveTo(-3.2, -2); c.quadraticCurveTo(sd * -1 - 4, 9, sd * -5, 14); c.quadraticCurveTo(1, 9, 3.2, -2); c.closePath(); }, { d: P.tooth.d, b: P.tooth.b, l: P.tooth.l }, { k: 1.3, h: 0.5, lw: 2 });
        }));
        if (m > 0.2) { D.fill(c, (c) => D.ell(c, 0, 12, 5 * m, 4 * m), MAW); }
        const iris = o.enrage ? IRIS_RED : IRIS;
        eye(c, -11, 0, 5.2, { look: o.look, lid: o.lid, angry: o.angry, side: -1, skin: P.chitin, iris, dead: o.dead, lw: 1.8 });
        eye(c, 11, 0, 5.2, { look: o.look, lid: o.lid, angry: o.angry, side: 1, skin: P.chitin, iris, dead: o.dead, lw: 1.8 });
        eye(c, 0, -3, 7.4, { look: o.look, lid: o.lid, angry: o.angry ? o.angry * 0.5 : 0, skin: P.chitin, iris, dead: o.dead, dilate: o.dilate, lw: 2 });
      });
      c.restore();
    });
    c.restore();
  }
  function orbitBrood(c, t, H, speed = 2, R = 78, n = 3, fling = 0) {
    for (let i = 0; i < n; i++) {
      const a = t * speed + (i / n) * TAU;
      const rr = R + fling * 140;
      const x = Math.cos(a) * rr, y = -H + Math.sin(a) * rr * 0.45;
      D.shadow(c, x, 0, 6, 2, 0.25);
      brood(c, x, y, t, 1, { seed: i, look: [-Math.cos(a) * 0.6, 0.3] });
    }
  }

  ART.register({
    id: 'boss.hive_matriarch', cat: 'bosses', name: 'Hive Matriarch',
    role: 'Floor 2 boss. Hovers, births brood from her honeycomb, keeps them orbiting, then screeches and flings the swarm.',
    box: [-170, -250, 170, 60],
    states: {
      idle: { dur: 1.2, loop: true, frames: 12 },
      move: { dur: 0.9, loop: true, frames: 10 },
      attack_a: { dur: 1.6, loop: false, frames: 14 },
      attack_b: { dur: 1.6, loop: false, frames: 14 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 1.0, loop: true, frames: 10 },
      death: { dur: 2.4, loop: false, frames: 20 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T, bob: Math.sin((T / 1.2) * TAU) * 4, look: [Math.sin(T * 0.8) * 0.6, 0.35], lid: blinkAt(T, 2.2, 0, 0.12) };
      let after = null;
      switch (s.state) {
        case 'idle': o.poreGlow = 0.45; if (s.fx) after = (c) => orbitBrood(c, T, 100 + o.bob); break;
        case 'move': o.rot = Math.sin((T / 0.9) * TAU) * 0.09; o.ox = Math.sin((T / 0.9) * TAU) * 6; o.flap = 1.35; o.bob = Math.sin((T / 0.45) * TAU) * 3; o.look = [Math.sin((T / 0.9) * TAU) * 0.8, 0.4];
          if (s.fx) after = (c) => orbitBrood(c, T, 100 + o.bob, 2.6); break;
        case 'attack_a': {
          const sw = smooth(seg(p, 0, 0.4)) * (1 - seg(p, 0.42, 0.5));
          o.swell = sw; o.squeeze = bump(seg(p, 0.42, 0.62)); o.poreGlow = 0.4 + sw * 0.6 + bump(seg(p, 0.42, 0.6));
          o.headDy = 3 * sw; o.look = [0, 0.8]; o.angry = 0.4; o.mandible = 0.3 * sw;
          after = (c) => {
            const q = seg(p, 0.44, 1);
            [[-14, -4], [12, -6], [0, 9]].forEach(([x, y], i) => {
              const bx = x * (1 + 0.12 * sw), by = -104 - o.bob * 0 + 34 + y;
              D.glow(c, bx, by, 26, P.acid.rgb, bump(seg(p, 0.42, 0.62)));
              if (s.fx && q > 0) {
                const a = PI / 2 + (i - 1) * 0.9, d = easeOut(q) * 70;
                brood(c, bx + Math.cos(a) * d, by + Math.sin(a) * d * 0.6 - bump(q) * 20, T, 0.4 + 0.6 * easeOutBack(seg(q, 0, 0.4)), { seed: i });
              }
            });
          };
          break;
        }
        case 'attack_b': {
          const rear = smooth(seg(p, 0, 0.32)) * (1 - smooth(seg(p, 0.8, 1)));
          o.wingOpen = rear; o.crown = rear; o.headDy = -5 * rear; o.headRot = 0; o.mandible = rear; o.angry = 1; o.look = [0, 0.1];
          o.flap = 1 - rear * 0.6; o.ox = p > 0.35 && p < 0.75 ? Math.sin(T * 70) * 1.5 : 0; o.bob = -6 * rear;
          after = (c) => {
            const q = seg(p, 0.34, 0.8);
            screech(c, 0, -136 + o.bob, q, 110, 3);
            if (s.fx) {
              orbitBrood(c, T, 100 + o.bob, 2 + rear * 5, 78, 3, easeIn(seg(p, 0.4, 0.8)));
              const sq = seg(p, 0.38, 0.9);
              if (sq > 0) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3; const d = 20 + sq * 120; shot(c, Math.cos(a) * d, -112 + Math.sin(a) * d * 0.7, 4.6, 1 - seg(sq, 0.75, 1)); }
            }
          };
          break;
        }
        case 'hurt': o.lid = p < 0.7 ? 1 : 0; o.angry = 1; o.flap = 0.4; o.bob = 6 * bump(seg(p, 0, 0.6)); o.ox = -5 * bump(seg(p, 0, 0.6)); o.rot = -0.12 * wobble(t, 2.5, 6); o.mandible = 0.6;
          after = (c) => gooBurst(c, 0, -76, 6, seg(p, 0, 0.8), 61, { power: 60, size: 3 }); break;
        case 'enrage': o.enrage = 1; o.flap = 1.8; o.angry = 1; o.crown = 0.6; o.poreGlow = 0.9; o.mandible = 0.35 + 0.2 * Math.sin(T * 14); o.look = [jitter(T, 0.6, 2, 7), 0.4];
          o.bob = Math.sin((T / 0.5) * TAU) * 5;
          if (s.fx) after = (c) => orbitBrood(c, T, 100 + o.bob, 5.5, 86, 5); break;
        case 'death': {
          const fall = easeIn(seg(p, 0.3, 0.74)), crash = p >= 0.74;
          o.alt = 1 - fall * 0.8; o.rot = (crash ? 1.25 : fall * 1.35 + Math.sin(T * 9) * 0.1 * (1 - fall)) ;
          o.flap = crash ? 0 : 2.4 - fall; o.wingAlpha = crash ? 0.8 : 0.7 + 0.3 * (Math.floor(T * 14) % 2);
          o.ox = crash ? -10 : jitter(T, 3, 0, 30) * (1 - fall) - fall * 10;
          o.look = [jitter(T, 1, 3, 10), jitter(T, 1, 5, 10)]; o.dilate = 0.4; o.mandible = 0.8;
          o.dead = p > 0.6; o.legsUp = crash ? 0.9 : 0; o.poreGlow = crash ? 0.1 : 0.8;
          if (crash) { o.alt = 0.2; o.bob = 0; }
          o.floor = (c) => splat(c, -14, -4, 90 * easeOut(seg(p, 0.74, 0.86)), 13, BILE);
          after = (c) => {
            gooBurst(c, 0, -112 * (1 - fall * 0.8), 6, seg(p, 0.04, 0.35), 71, { power: 60, size: 3 });
            const q = seg(p, 0.74, 1);
            if (q > 0) {
              dustRing(c, -10, 0, q, 70, 8, 9);
              gooBurst(c, -10, -30, 18, q, 81, { power: 130, size: 5, chunks: true, chunkRamp: MEMB });
              for (let i = 0; i < 3; i++) { const qq = seg(p, 0.76 + i * 0.03, 1); const a = -PI * 0.15 - i * 0.9; brood(c, -10 + Math.cos(a) * qq * 70 * (1 + i * 0.3), -16 + Math.sin(a) * qq * 20 + 220 * qq * qq * 0.1, T, 0.9, { dead: true, seed: i }); }
            }
          };
          break;
        }
      }
      drawMatriarch(c, o);
      after && after(c);
    },
  });

  /* =================================================================
     3. SEGMENTOR — armored centipede that tunnels through the floor.
        Head, body segment and tail are separate assets (game chains them).
     ================================================================= */
  const SEG_ROT = { down: 0, right: -PI / 2, up: PI, left: PI / 2 };
  function segLeg(c, x, y, sd, ph, len = 15) {
    const lift = Math.max(0, Math.sin(ph)) * 4, sw = Math.cos(ph) * 5;
    const kx = x + sd * len * 0.6, ky = y - 6 - lift + sw * 0.3;
    const fx = x + sd * len, fy = y + 4 + sw;
    D.stroke(c, (c) => { c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(fx, fy); }, P.ink, 5.4);
    D.stroke(c, (c) => { c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(fx, fy); }, P.chitin.l, 2.6);
    D.fill(c, (c) => D.circ(c, kx, ky, 2), P.chitin.d);
    D.flat(c, (c) => { c.moveTo(fx - 2, fy - 1); c.lineTo(fx + sd * 1, fy + 5); c.lineTo(fx + 2, fy - 1); c.closePath(); }, P.tooth.b, { lw: 1.2 });
  }
  // burrow: clip to above ground + draw hole & rim. returns depth offset
  function burrowHole(c, a, rx = 44, back = true) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    if (back) {
      D.fill(c, (c) => D.ell(c, 0, 0, rx, rx * 0.3), '#0b0910');
      D.fill(c, (c) => D.ell(c, 0, -rx * 0.06, rx * 0.86, rx * 0.2), '#1a1520');
    } else {
      for (let i = 0; i < 9; i++) {
        const u = i / 8, ang = PI * (0.05 + u * 0.9);
        const x = Math.cos(ang) * rx * 1.02, y = Math.sin(ang) * rx * 0.32;
        D.solid(c, (c) => D.rpoly(c, [x - 7, y - 4, x + 6, y - 5, x + 8, y + 3, x - 6, y + 5], 2.5), P.rock, { k: 1.4, h: 0.6, lw: 2 });
      }
    }
    c.restore();
  }
  function segPartDraw(c, s, kind) {
    const t = s.t, p = s.p, T = s.time ?? t;
    const o = { ph: T * 6, open: 0.15 + 0.1 * Math.sin(T * 3), lift: 0, sc: 1, rot: 0, look: [0, 0.6], angry: 0, crack: 0, flare: 0, charge: 0 };
    let after = null, depth = 0, hole = 0;
    const st = s.state;
    o.wiggle = Math.sin(T * 2.2) * 2;
    if (st === 'move') { o.rot = SEG_ROT[s.dir || 'down']; o.ph = (t / s.dur) * TAU * 2; o.wiggle = Math.sin((t / s.dur) * TAU) * 3; o.bob = Math.abs(Math.sin((t / s.dur) * TAU * 2)) * -1.5; }
    if (st === 'idle') { o.ph = Math.sin(T * 2) * 0.6; o.lid = blinkAt(T, 2.4, kind.length * 0.3); }
    if (st === 'attack_a') {
      const rear = smooth(seg(p, 0, 0.38)) * (1 - smooth(seg(p, 0.75, 1)));
      o.lift = -14 * rear + 6 * bump(seg(p, 0.4, 0.6)); o.sc = 1 + 0.08 * rear; o.open = 0.15 + 0.85 * rear; o.angry = 1; o.flare = rear; o.charge = seg(p, 0, 0.48) * (1 - seg(p, 0.5, 0.6));
      after = (c) => {
        if (!s.fx) return;
        const q = seg(p, 0.42, 1);
        if (q <= 0) return;
        if (kind === 'head') for (let i = 0; i < 5; i++) { const a = PI / 2 + (i - 2) * 0.32; const d = 14 + q * 120; acidShot(c, Math.cos(a) * d, -8 + Math.sin(a) * d * 0.85, 5.2, 1 - seg(q, 0.8, 1)); }
        if (kind === 'body') [[-12, -1], [12, 1]].forEach(([x, sd]) => { for (const a of [-PI / 2 + sd * 0.5, sd > 0 ? 0 : PI]) { const d = q * 100; shot(c, x * SEGS + Math.cos(a) * d, -62 + Math.sin(a) * d * 0.8, 4.2, 1 - seg(q, 0.8, 1)); } });
        if (kind === 'tail') { const d = q * 130; acidShot(c, 0, -82 - d * 0.6, 7.5, 1 - seg(q, 0.85, 1)); }
      };
    }
    if (st === 'attack_b') {
      const sink = easeIn(seg(p, 0.06, 0.4)), rise = easeOutBack(seg(p, 0.62, 0.86));
      depth = (p < 0.62 ? sink : 1 - rise) * 96;
      hole = seg(p, 0.0, 0.08) * (1 - seg(p, 0.9, 1));
      o.angry = 1; o.open = 0.5;
      after = (c) => {
        dustRing(c, 0, 0, seg(p, 0.05, 0.4), 44, 6, 11);
        const em = seg(p, 0.6, 0.9);
        if (em > 0) { debris(c, 0, -6, 9, em, 91, P.rock, 140); dustRing(c, 0, 0, em, 52, 8, 17); }
        if (p > 0.38 && p < 0.62) for (let i = 0; i < 4; i++) { const b = Math.abs(Math.sin(T * 14 + i * 1.7)); D.solid(c, (c) => D.circ(c, -24 + i * 16, -3 - b * 6, 2.6), P.rock, { k: 0.8, h: 0.4, lw: 1.4 }); }
      };
    }
    if (st === 'hurt') { const w = wobble(t, 3, 7); o.sc = 1 + 0.06 * w; o.lift = 3 * bump(seg(p, 0, 0.5)); o.lid = p < 0.7 ? 1 : 0; o.angry = 1; o.open = 0.7;
      after = (c) => gooBurst(c, 0, -30, 5, seg(p, 0, 0.8), 101, { power: 55, size: 3 }); }
    if (st === 'death') {
      const thr = seg(p, 0, 0.5);
      o.crack = easeIn(seg(p, 0.15, 0.5)); o.lift = jitter(T, 2.5 * (1 - seg(p, 0.5, 0.52)), 0, 30); o.rot = jitter(T, 0.06, 4, 20) * (p < 0.5 ? 1 : 0); o.open = 0.9; o.look = [jitter(T, 1, 3, 9), jitter(T, 1, 7, 9)]; o.dilate = 0.4;
      if (p >= 0.5) {
        const q = seg(p, 0.5, 1);
        return (c) => {
          splat(c, 0, -4, 60, kind.length * 7, BILE, easeOut(seg(q, 0, 0.2)));
          // broken shell halves
          [[-1, -0.5], [1, 0.45]].forEach(([sd, r]) => rotated(c, sd * (14 + 10 * easeOut(seg(q, 0, 0.2))), -14, r, () =>
            D.solid(c, (c) => { c.moveTo(-17, 7); c.quadraticCurveTo(-19, -12, 0, -13); c.quadraticCurveTo(17, -13, 18, 5); c.quadraticCurveTo(10, 1, 0, 3); c.quadraticCurveTo(-9, 2, -17, 7); c.closePath(); }, P.chitin, { k: 2.4, h: 1, lw: 2.4, decal: (c) => { c.strokeStyle = P.chitin.l; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, -5); c.quadraticCurveTo(-4, -10, 6, -9); c.stroke(); } })));
          if (kind === 'head') { eye(c, -6, -22, 5, { dead: true, skin: P.chitin }); eye(c, 8, -21, 5, { dead: true, skin: P.chitin }); }
          D.glow(c, 0, -26, 90, P.acid.rgb, 1 - seg(q, 0, 0.25));
          gooBurst(c, 0, -28, 16, q, 111 + kind.length, { power: 140, size: 5, chunks: true, chunkRamp: P.chitin });
        };
      }
      after = (c) => gooBurst(c, 0, -34, 6, seg(p, 0.1, 0.45), 121, { power: 60, size: 3 });
    }
    return { o, after, depth, hole };
  }
  function segShadow(c, w) { D.shadow(c, 0, 0, w * SEGS, w * SEGS * 0.27, 0.34); }

  const SEGS = 1.3; // segmentor master scale
  const CHITIN_DK = { dd: '#120c18', d: '#1d1427', b: '#2c1f3a', l: '#3f2d52', ll: '#5a4470' };
  function drawSegHead(c, o, T) {
    c.save(); c.translate(o.wiggle * 0.3, (-24 + o.lift + (o.bob || 0)) * SEGS); c.rotate(o.rot); c.scale(o.sc * SEGS, o.sc * SEGS); c.translate(0, 24);
    withLight(o.rot, 1, 1, () => {
      for (const sd of [-1, 1]) { segLeg(c, sd * 26, -40, sd, o.ph + (sd > 0 ? PI : 0), 16); segLeg(c, sd * 30, -24, sd, o.ph + 1.6 + (sd > 0 ? PI : 0), 17); }
      D.solid(c, (c) => D.ell(c, 0, -16, 31, 14), P.flesh, { k: 2.4, h: 1, lw: 2.6 });
      // face (under the brow)
      D.solid(c, (c) => D.rpoly(c, [-31, -38, 31, -38, 27, -16, 13, -7, -13, -7, -27, -16], 8), CHITIN_DK, { k: 2.4, h: 1, lw: 2.8 });
      const iris = IRIS;
      eye(c, -12.5, -23, 6.4, { look: o.look, lid: o.lid, angry: o.angry, side: -1, skin: CHITIN_DK, iris, dilate: o.dilate, lw: 2 });
      eye(c, 12.5, -23, 6.4, { look: o.look, lid: o.lid, angry: o.angry, side: 1, skin: CHITIN_DK, iris, dilate: o.dilate, lw: 2 });
      eye(c, -25, -31, 3.8, { look: o.look, lid: o.lid, side: -1, skin: CHITIN_DK, lw: 1.5 });
      eye(c, 25, -31, 3.8, { look: o.look, lid: o.lid, side: 1, skin: CHITIN_DK, lw: 1.5 });
      // brow carapace
      const plate = (c) => D.rpoly(c, [-33, -66, 33, -66, 41, -46, 33, -33, 14, -36, 0, -31, -14, -36, -33, -33, -41, -46], [10, 10, 7, 5, 4, 4, 4, 5, 7]);
      D.solid(c, plate, P.chitin, {
        k: 3.4, h: 1.4, lw: 3,
        decal: (c) => {
          c.fillStyle = P.chitin.l; c.beginPath(); D.rr(c, -4.5, -68, 9, 32, 4.5); c.fill();
          c.strokeStyle = P.chitin.dd; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(-34, -52); c.quadraticCurveTo(0, -60, 34, -52); c.stroke();
          for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { c.fillStyle = P.acid.b; c.beginPath(); D.rr(c, sd * (28 - k * 6) - 1.5, -50 + k * 2, 3, 6, 1.5); c.fill(); }
          if (o.crack) { c.strokeStyle = `rgba(${P.acid.rgb},${o.crack})`; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-8, -66); c.lineTo(-3, -54); c.lineTo(-11, -44); c.lineTo(-5, -34); c.moveTo(18, -62); c.lineTo(12, -50); c.lineTo(20, -40); c.stroke(); }
        },
      });
      for (const sd of [-1, 1]) D.glow(c, sd * 22, -47, 10, P.acid.rgb, 0.25 + 0.15 * Math.sin(T * 4 + sd));
      // crest spikes
      for (let i = 0; i < 3; i++) {
        const y = -60 + i * 9, L = 13 - i * 2.5;
        D.solid(c, (c) => { c.moveTo(-5, y + 3); c.quadraticCurveTo(-1, y - L * 0.6, 0, y - L); c.quadraticCurveTo(1, y - L * 0.6, 5, y + 3); c.closePath(); }, P.chitin, { k: 1.2, h: 0.6, lw: 2 });
      }
      // maw + mandibles (in front)
      if (o.open > 0.25) D.flat(c, (c) => D.ell(c, 0, -4, 9 * o.open, 7 * o.open), MAW, { lw: 1.8, decal: (c) => { c.fillStyle = `rgba(${P.acid.rgb},0.5)`; c.beginPath(); D.circ(c, 0, -2, 4 * o.open); c.fill(); } });
      [-1, 1].forEach((sd) => rotated(c, sd * 12, -11, sd * (0.05 + o.open * 0.5), () => {
        const pth = (c) => { c.moveTo(-sd * 5, -3); c.quadraticCurveTo(sd * 9, 8, -sd * 4, 26); c.quadraticCurveTo(sd * 1, 12, sd * 7, -3); c.closePath(); };
        D.solid(c, pth, { d: P.tooth.d, b: P.tooth.b, l: P.tooth.l }, { k: 1.8, h: 0.6, lw: 2.4 });
        for (let i = 0; i < 3; i++) D.flat(c, (c) => { const y = 5 + i * 5.5, x = -sd * (0.5 + i * 1.2); c.moveTo(x, y); c.lineTo(x - sd * 4.5, y + 1.6); c.lineTo(x, y + 3.2); c.closePath(); }, P.tooth.l, { lw: 1.1 });
      }));
    });
    c.restore();
  }
  function drawSegBody(c, o, T) {
    c.save(); c.translate(o.wiggle, (-22 + o.lift + (o.bob || 0)) * SEGS); c.rotate(o.rot); c.scale(o.sc * SEGS, o.sc * SEGS); c.translate(0, 22);
    withLight(o.rot, 1, 1, () => {
      for (const sd of [-1, 1]) { segLeg(c, sd * 28, -30, sd, o.ph + (sd > 0 ? PI : 0) + 0.8, 15); segLeg(c, sd * 28, -16, sd, o.ph + 2.4 + (sd > 0 ? PI : 0), 15); }
      D.solid(c, (c) => D.ell(c, 0, -12, 28, 10), P.flesh, { k: 2, h: 0.8, lw: 2.4 });
      D.solid(c, (c) => D.rpoly(c, [-32, -42, 32, -42, 36, -26, 30, -9, -30, -9, -36, -26], 8), P.chitin, {
        k: 3.2, h: 1.4, lw: 3,
        decal: (c) => {
          c.fillStyle = P.chitin.l; c.beginPath(); D.rr(c, -30, -33, 60, 6, 3); c.fill();
          c.fillStyle = P.chitin.dd; c.beginPath(); D.rr(c, -34, -16, 68, 6, 3); c.fill();
          for (const sd of [-1, 1]) { c.fillStyle = P.acid.b; c.beginPath(); D.circ(c, sd * 26, -24, 2.6); c.fill(); }
          if (o.crack) { c.strokeStyle = `rgba(${P.acid.rgb},${o.crack})`; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -42); c.lineTo(-2, -30); c.lineTo(-9, -20); c.lineTo(-3, -10); c.stroke(); }
        },
      });
      for (const sd of [-1, 1]) D.glow(c, sd * 26, -24, 8, P.acid.rgb, 0.5 + 0.3 * Math.sin(T * 4 + sd));
      // back spines (on top of the plate)
      const fl = o.flare || 0;
      for (const sd of [-1, 1]) {
        const L = 15 + fl * 9;
        rotated(c, sd * 12, -30, sd * (0.18 + fl * 0.35), () => {
          D.solid(c, (c) => { c.moveTo(-5, 3); c.quadraticCurveTo(-2, -L * 0.6, 0, -L); c.quadraticCurveTo(2, -L * 0.6, 5, 3); c.closePath(); }, P.chitin, { k: 1.4, h: 0.7, lw: 2.2 });
          D.flat(c, (c) => { c.moveTo(-1.8, -L * 0.55); c.lineTo(0, -L); c.lineTo(1.8, -L * 0.55); c.closePath(); }, fl > 0.3 ? P.enemyShot.b : P.tooth.b, { lw: 1 });
          if (fl > 0.3) D.glow(c, 0, -L, 12, P.enemyShot.rgb, fl);
        });
      }
    });
    c.restore();
  }
  function drawSegTail(c, o, T) {
    c.save(); c.translate(o.wiggle * 1.4, (-20 + o.lift + (o.bob || 0)) * SEGS); c.rotate(o.rot); c.scale(o.sc * SEGS, o.sc * SEGS); c.translate(0, 20);
    withLight(o.rot, 1, 1, () => {
      for (const sd of [-1, 1]) segLeg(c, sd * 20, -24, sd, o.ph + (sd > 0 ? PI : 0) + 1.3, 12);
      // stinger (points back / up the screen)
      const ch = o.charge || 0, curl = Math.sin(T * 2.4) * 0.12 - ch * 0.3;
      rotated(c, 0, -32, curl, () => {
        D.solid(c, (c) => { c.moveTo(-7, 2); c.quadraticCurveTo(-8, -18, 0, -30); c.quadraticCurveTo(3, -22, 7, 2); c.closePath(); }, P.chitin, { k: 1.8, h: 0.8, lw: 2.4 });
        D.flat(c, (c) => { c.moveTo(-2.5, -25); c.lineTo(0, -36); c.lineTo(2.6, -26); c.closePath(); }, P.tooth.b, { lw: 1.4 });
        const r = 6 + ch * 4 + Math.sin(T * 5) * 0.6;
        D.glow(c, 0, -8, r * 3, P.acid.rgb, 0.6 + ch * 0.6);
        D.solid(c, (c) => D.circ(c, 0, -8, r), ACIDR, { k: 1.6, h: 0.7, lw: 2 });
      });
      D.solid(c, (c) => D.rpoly(c, [-25, -36, 25, -36, 20, -12, 0, -3, -20, -12], 7), P.chitin, {
        k: 3, h: 1.2, lw: 3,
        decal: (c) => { c.fillStyle = P.chitin.l; c.beginPath(); D.rr(c, -22, -27, 44, 5, 2.5); c.fill(); c.fillStyle = P.chitin.dd; c.beginPath(); D.rr(c, -14, -15, 28, 4, 2); c.fill();
          if (o.crack) { c.strokeStyle = `rgba(${P.acid.rgb},${o.crack})`; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -36); c.lineTo(2, -24); c.lineTo(-3, -12); c.stroke(); } },
      });
    });
    c.restore();
  }
  function regSeg(id, name, kind, drawFn, w, role, box) {
    ART.register({
      id, cat: 'bosses', name, role, box,
      states: {
        idle: { dur: 1.4, loop: true, frames: 10 },
        move: { dur: 0.7, loop: true, dirs: true, frames: 8 },
        attack_a: { dur: 1.4, loop: false, frames: 12 },
        attack_b: { dur: 2.0, loop: false, frames: 16 },
        hurt: { dur: 0.5, loop: false, frames: 6 },
        death: { dur: 1.8, loop: false, frames: 14 },
      },
      tint: bossTint,
      draw(c, s) {
        const T = s.time ?? s.t;
        const r = segPartDraw(c, s, kind);
        if (typeof r === 'function') return r(c);
        const { o, after, depth, hole } = r;
        segShadow(c, w * (1 - clamp(depth / 96) * 0.7));
        if (depth > 0.5 || hole > 0) {
          burrowHole(c, hole, w * 1.05 * SEGS, true);
          c.save(); c.beginPath(); c.rect(-200, -300, 400, 300 + 2); c.clip();
          c.translate(0, depth); drawFn(c, o, T); c.restore();
          burrowHole(c, hole, w * 1.05 * SEGS, false);
        } else drawFn(c, o, T);
        after && after(c);
      },
    });
  }
  regSeg('boss.segmentor', 'Segmentor (head)', 'head', drawSegHead, 40,
    'Floor 2 boss. Chained centipede: head leads, body segments follow. Tunnels under the floor and erupts; head spits acid fans.', [-140, -170, 140, 140]);
  regSeg('boss.segmentor_body', 'Segmentor (segment)', 'body', drawSegBody, 38,
    'Segment of the chain. Back spines flare and fire. Destroying segments shortens the chain.', [-130, -170, 130, 120]);
  regSeg('boss.segmentor_tail', 'Segmentor (tail)', 'tail', drawSegTail, 30,
    'Tail of the chain. Stinger charges an acid lob. Weak point when exposed.', [-130, -230, 130, 120]);

  // composite preview: the whole worm slithering (head + 4 segments + tail)
  ART.register({
    id: 'boss.segmentor_chain', cat: 'bosses', name: 'Segmentor (assembled)',
    role: 'Reference: how head, segments and tail chain together while crawling.',
    box: [-280, -130, 260, 60],
    states: { move: { dur: 1.4, loop: true, frames: 12 } },
    draw(c, s) {
      const T = s.t;
      const path = (x) => [x, -6 + Math.sin(x * 0.022 - T * (TAU / 1.4)) * 16];
      const xs = [-215, -152, -92, -32, 28, 112];
      const kinds = ['tail', 'body', 'body', 'body', 'body', 'head'];
      kinds.forEach((k, i) => {
        const x = xs[i]; const [px, py] = path(x); const [qx, qy] = path(x + 4);
        const ang = Math.atan2(qy - py, qx - px);
        const o = { ph: T * 9 + i * 1.1, open: 0.2 + 0.1 * Math.sin(T * 3), lift: 0, sc: 1, rot: ang - PI / 2, look: [0.8, 0.2], angry: 0, wiggle: 0, flare: 0, charge: 0 };
        c.save(); c.translate(px, py + 24);
        segShadow(c, k === 'head' ? 40 : k === 'tail' ? 30 : 38);
        (k === 'head' ? drawSegHead : k === 'tail' ? drawSegTail : drawSegBody)(c, o, T);
        c.restore();
      });
    },
  });


  /* =================================================================
     4. OVERSEER — exposed brain in a cracked chitin crown, one giant eye,
        dangling tentacles. Weak point: the eye.
     ================================================================= */
  function tentacle(c, x0, y0, len, t, ph, w0, o = {}) {
    const N = 12, pts = [];
    const limp = o.limp || 0, speed = o.speed || 1.6, amp = o.amp ?? 14;
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      let x = x0 + Math.sin(t * speed + ph + u * 3.2) * u * amp + (o.dx || 0) * u * u;
      let y = y0 + u * len;
      if (limp) { const fl = o.floorY ?? 0; x = lerp(x, x0 + (o.dx || 0) * 2 * u + Math.sign(x0 || 1) * u * len * 0.7, limp); y = lerp(y, Math.min(fl - 2, y0 + u * len * 0.5 + (fl - y0) * clamp(u * 1.6)), limp); }
      pts.push([x, y]);
    }
    const W = (u) => w0 * (1 - u * 0.8);
    const pass = (col, extra, dx = 0, dy = 0) => {
      for (let k = 0; k < N; k++) {
        const u = k / N; c.beginPath(); c.moveTo(pts[k][0] + dx, pts[k][1] + dy); c.lineTo(pts[k + 1][0] + dx, pts[k + 1][1] + dy);
        c.lineWidth = Math.max(0.5, W(u) + extra); c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
      }
    };
    const R = o.ramp || P.flesh;
    pass(P.ink, 3.6); pass(R.d, 0); pass(R.b, -W(0) * 0.35, -W(0) * 0.12, -W(0) * 0.12); pass(R.l, -W(0) * 0.78, -W(0) * 0.22, -W(0) * 0.2);
    for (let k = 2; k < N; k += 2) { const u = k / N; const [x, y] = pts[k]; D.fill(c, (c) => D.circ(c, x + W(u) * 0.32, y, Math.max(0.8, W(u) * 0.2)), R.ll || R.l); }
  }
  function brainFolds(c, cx, cy, rx, ry, col, lw) {
    c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(cx, cy - ry); c.bezierCurveTo(cx - 4, cy - ry * 0.4, cx + 4, cy + ry * 0.1, cx, cy + ry * 0.6); c.stroke();
    for (let i = 0; i < 9; i++) {
      const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const x0 = cx + sd * (8 + k * 11), y0 = cy - ry * (0.75 - k * 0.12) + hash(i) * 6;
      c.beginPath(); c.moveTo(x0, y0);
      c.bezierCurveTo(x0 + sd * 10, y0 + 4, x0 - sd * 4, y0 + 12, x0 + sd * 8, y0 + 20 + hash(i + 4) * 6);
      c.stroke();
      c.beginPath(); c.moveTo(x0 + sd * 3, y0 + 26); c.quadraticCurveTo(x0 + sd * 12, y0 + 30, x0 + sd * 6, y0 + 38); c.stroke();
    }
  }
  function drawOverseer(c, o) {
    const t = o.t, H = 118 * (o.alt ?? 1) + (o.bob || 0);
    D.shadow(c, 0, 0, 52, 13, 0.3 * (o.alt ?? 1) + 0.05);
    if (o.floor) o.floor(c);
    const aura = o.aura ?? 0.5;
    D.glow(c, 0, -H - 20, 120, o.enrage ? P.alarm.rgb : P.enemyShot.rgb, aura * 0.55);
    c.save(); c.translate(o.ox || 0, -H); c.rotate(o.rot || 0);
    withLight(o.rot || 0, 1, 1, () => {
      const sc = o.swell || 0;
      c.scale(1 + sc * 0.12, 1 + sc * 0.1);
      const R = o.enrage ? D.tintRamp(P.flesh, P.alarm.b, 0.25) : P.flesh;
      // tentacles
      const tw = o.writhe || 1;
      [[-30, 10, 70, 0, 6.5], [-14, 18, 86, 1.3, 7.5], [0, 20, 92, 2.6, 8], [14, 18, 86, 3.9, 7.5], [30, 10, 70, 5.2, 6.5], [-42, 0, 56, 0.7, 5], [42, 0, 56, 4.4, 5]]
        .sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))
        .forEach(([x, y, L, ph, w]) => tentacle(c, x, y, L * (o.tlen || 1), t, ph, w, { speed: 1.6 * tw, amp: 12 * tw, dx: x * 0.4 * (o.spread || 0), limp: o.limp, floorY: H - 2, ramp: R }));
      // lower jaw-sac under the eye
      D.solid(c, (c) => D.ell(c, 0, 14, 36, 16), R, { k: 3, h: 1.2, lw: 3 });
      // brain
      const br = (c) => D.radialBlob(c, 0, -34, 56, 40, 16, (i) => 1 + 0.04 * Math.sin(i * 3 + t * 2));
      D.solid(c, br, R, {
        k: 5, h: 2.2, lw: 3.2,
        decal: (c) => {
          brainFolds(c, 0, -34, 56, 40, R.d, 2.6);
          if (o.veinGlow) { c.save(); c.globalCompositeOperation = 'lighter'; brainFolds(c, 0, -35, 56, 40, `rgba(${o.enrage ? P.alarm.rgb : P.acid.rgb},${o.veinGlow})`, 1.6); c.restore(); }
        },
      });
      // chitin crown fragments
      const plate = (pts, r) => D.solid(c, (c) => D.rpoly(c, pts, r), P.chitin, { k: 2.4, h: 1.1, lw: 2.8,
        decal: (c) => { c.fillStyle = P.acid.b; c.beginPath(); const n = pts.length / 2; let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += pts[i * 2]; my += pts[i * 2 + 1]; } D.circ(c, mx / n, my / n, 2.2); c.fill(); } });
      plate([-58, -32, -60, -52, -44, -66, -36, -56, -46, -40, -48, -22], 4);
      plate([58, -32, 60, -52, 44, -66, 36, -56, 46, -40, 48, -22], 4);
      plate([-20, -76, -6, -80, -2, -70, -16, -66], 3);
      plate([14, -78, 28, -74, 24, -66, 10, -68], 3);
      // small eyes
      const iris = o.enrage ? IRIS_RED : IRIS;
      [[-38, -20, 6.2, -1], [38, -20, 6.2, 1], [-26, -52, 4.6, -1], [26, -52, 4.6, 1]].forEach(([x, y, r, sd], i) =>
        eye(c, x, y, r, { look: o.look, lid: o.lid2 ?? blinkAt(t, 2.6, i * 0.37), angry: o.angry, side: sd, skin: R, iris, dead: o.dead, veins: o.enrage ? 0.6 : 0, lw: 2 }));
      // the eye
      const er = 27;
      D.fill(c, (c) => D.ell(c, 0, 0, er + 7, er + 4), R.dd);
      eye(c, 0, 0, er, { look: o.look, lid: o.lid || 0, angry: o.angry ? o.angry * 0.6 : 0, skin: R, iris: o.irisRamp || iris, dilate: o.dilate ?? 1, veins: o.veins ?? (o.enrage ? 1 : 0.25), dead: o.dead, lw: 3, socket: false, glow: o.eyeGlow || 0, glowRgb: o.enrage ? P.alarm.rgb : P.enemyShot.rgb });
      // lower lid curve
      D.stroke(c, (c) => { c.moveTo(-er + 2, 8); c.quadraticCurveTo(0, er + 8, er - 2, 8); }, R.d, 3);
    });
    c.restore();
    return H;
  }
  function beam(c, x, y, ang, len, w, a, rgb = P.enemyShot.rgb) {
    if (a <= 0) return;
    c.save(); c.translate(x, y); c.rotate(ang); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, -w * 2, 0, w * 2);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.5, `rgba(${rgb},${0.6 * a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(0, -w * 2, len, w * 4);
    c.fillStyle = `rgba(255,235,250,${0.9 * a})`; c.beginPath(); D.rr(c, 0, -w * 0.35, len, w * 0.7, w * 0.35); c.fill();
    c.restore();
    D.glow(c, x, y, w * 4, rgb, a);
  }

  ART.register({
    id: 'boss.overseer', cat: 'bosses', name: 'The Overseer',
    role: 'Floor 3 boss. Floating brain with one giant eye. Rotating shot rings, then a sweeping gaze beam. Shoot the eye.',
    box: [-205, -245, 205, 100],
    states: {
      idle: { dur: 2.0, loop: true, frames: 14 },
      move: { dur: 1.2, loop: true, frames: 10 },
      attack_a: { dur: 1.8, loop: false, frames: 14 },
      attack_b: { dur: 2.2, loop: false, frames: 18 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 1.0, loop: true, frames: 10 },
      death: { dur: 2.6, loop: false, frames: 20 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T, bob: Math.sin((T / 2) * TAU) * 5, look: [Math.sin(T * 0.7) * 0.7, Math.sin(T * 0.45) * 0.35 + 0.2], lid: blinkAt(T, 3, 0, 0.14), aura: 0.45 };
      let after = null;
      const EY = () => -(118 + o.bob);
      switch (s.state) {
        case 'idle': break;
        case 'move': o.ox = Math.sin((T / 1.2) * TAU) * 10; o.rot = Math.sin((T / 1.2) * TAU) * 0.06; o.spread = 0.6; o.look = [Math.cos((T / 1.2) * TAU) * 0.7, 0.3]; break;
        case 'attack_a': {
          const ch = smooth(seg(p, 0, 0.32));
          o.dilate = 1 + ch * 0.6; o.eyeGlow = ch * (1 - seg(p, 0.75, 1)); o.irisRamp = ch > 0.5 ? IRIS_MAG : null; o.look = [0, 0]; o.veinGlow = ch * 0.8 * (1 - seg(p, 0.8, 1)); o.aura = 0.45 + ch * 0.5;
          o.bob += -6 * ch + 8 * bump(seg(p, 0.32, 0.45));
          if (s.fx) after = (c) => {
            for (let k = 0; k < 2; k++) {
              const q = seg(p, 0.34 + k * 0.18, 1); if (q <= 0) continue;
              for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + q * 1.6 * (k ? -1 : 1) + k * 0.22; const d = 26 + easeOut(q) * 150; shot(c, Math.cos(a) * d, EY() + Math.sin(a) * d * 0.72, 4.8, 1 - seg(q, 0.8, 1)); }
            }
          };
          break;
        }
        case 'attack_b': {
          const tel = seg(p, 0.05, 0.42), fire = seg(p, 0.42, 0.86);
          const a0 = PI * 0.86, a1 = PI * 0.14;
          const ang = p < 0.42 ? a0 : lerp(a0, a1, smooth(fire));
          o.look = [Math.cos(ang) * 0.9, Math.sin(ang) * 0.9]; o.dilate = 1 - 0.65 * smooth(seg(p, 0, 0.3)); o.irisRamp = IRIS_MAG; o.angry = 0.6;
          o.eyeGlow = p > 0.42 && p < 0.86 ? 1 : tel * 0.5; o.aura = 0.5 + 0.4 * (p > 0.42 && p < 0.86 ? 1 : 0);
          o.ox = p > 0.42 && p < 0.86 ? jitter(T, 1.2, 0, 40) : 0;
          after = (c) => {
            const ex = o.ox + Math.cos(ang) * 10, ey = EY() + Math.sin(ang) * 10;
            if (p < 0.42 && tel > 0) { c.save(); c.setLineDash([8, 6]); c.globalAlpha = 0.4 + 0.5 * (Math.floor(T * 16) % 2); c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(a0) * 220, ey + Math.sin(a0) * 220); c.lineWidth = 2; c.strokeStyle = P.enemyShot.b; c.stroke(); c.restore(); }
            if (s.fx && p >= 0.42 && p < 0.9) beam(c, ex, ey, ang, 230, 9 + 2 * Math.sin(T * 50), 1 - seg(p, 0.84, 0.9));
          };
          break;
        }
        case 'hurt': o.lid = p < 0.7 ? 1 : 0; o.lid2 = o.lid; o.angry = 1; o.bob += 8 * bump(seg(p, 0, 0.6)); o.rot = -0.1 * wobble(t, 2.5, 6); o.writhe = 2.2;
          after = (c) => gooBurst(c, 0, EY() + 10, 6, seg(p, 0, 0.8), 131, { power: 60, size: 3 }); break;
        case 'enrage': o.enrage = 1; o.writhe = 2.4; o.angry = 0.8; o.veinGlow = 0.6 + 0.3 * Math.sin(T * 10); o.aura = 0.8; o.look = [jitter(T, 0.8, 1, 8), jitter(T, 0.5, 5, 8)]; o.dilate = 0.7; o.bob = Math.sin((T / 0.5) * TAU) * 4; break;
        case 'death': {
          const sw = easeIn(seg(p, 0.2, 0.68)), down = easeIn(seg(p, 0.35, 0.68)), popped = p >= 0.68;
          o.alt = 1 - down * 0.62; o.bob = 0; o.swell = sw * 1.4; o.limp = down; o.writhe = 3 * (1 - down);
          o.look = [jitter(T, 1, 3, 12), jitter(T, 1, 9, 12)]; o.dilate = 0.35; o.veins = 1; o.veinGlow = sw; o.ox = jitter(T, 2.5, 4, 30);
          if (popped) {
            const q = seg(p, 0.68, 1);
            splat(c, 0, -2, 110, 41, BILE, easeOut(seg(q, 0, 0.15)));
            for (let i = 0; i < 6; i++) { const a = PI + (i / 5) * PI; tentacle(c, Math.cos(a) * 22, -10, 42, 0, i, 6, { limp: 1, floorY: -4 + Math.sin(a) * -6, dx: Math.cos(a) * 30 }); }
            D.solid(c, (c) => D.radialBlob(c, 0, -14, 52, 18, 14, (i) => 0.85 + 0.25 * hash(i * 2.1)), P.flesh, { k: 3, h: 1.4, lw: 3, decal: (c) => brainFolds(c, 0, -14, 50, 14, P.flesh.d, 2) });
            eye(c, 4, -18, 18, { dead: true, socket: false, lw: 2.6 });
            D.glow(c, 0, -60, 150, P.acid.rgb, 1 - seg(q, 0, 0.3));
            splashPop(c, 0, -50, 110, seg(q, 0, 0.45), 141);
            gooBurst(c, 0, -60, 22, q, 141, { power: 170, size: 6, chunks: true });
            return;
          }
          after = (c) => gooBurst(c, 0, EY(), 6, seg(p, 0.1, 0.5), 151, { power: 70, size: 3 });
          break;
        }
      }
      drawOverseer(c, o);
      after && after(c);
    },
  });

  /* =================================================================
     5. WARDEN — rogue security mech. Charcoal plating, hazard stripes,
        one alarm-red optic, shoulder missile pods, back thrusters.
     ================================================================= */
  const HAZ = (c, x, y, w, h, rot = -0.7) => {
    c.fillStyle = P.hazard.b; c.beginPath(); D.rr(c, x, y, w, h, 0); c.fill();
    c.save(); c.beginPath(); D.rr(c, x, y, w, h, 0); c.clip(); c.fillStyle = P.ink;
    for (let i = -6; i < 16; i++) { c.save(); c.translate(x + i * 8, y); c.rotate(rot); c.fillRect(0, -40, 3.6, 80); c.restore(); }
    c.restore(); c.beginPath();
  };
  function optic(c, x, y, mode, scan, t) {
    // housing slit
    D.flat(c, (c) => D.rr(c, x - 21, y - 5.5, 42, 11, 5.5), '#140a0d', { lw: 2.2 });
    if (mode === 'off') return;
    const ox = x + scan * 13;
    const flick = mode === 'flicker' ? (hash(Math.floor(t * 18)) > 0.45 ? 1 : 0.2) : 1;
    D.glow(c, ox, y, 26, P.alarm.rgb, 0.9 * flick);
    c.save(); c.globalAlpha *= flick;
    if (mode === 'angry') { D.fill(c, (c) => D.rr(c, ox - 9, y - 1.8, 18, 3.6, 1.8), P.alarm.l); D.fill(c, (c) => D.rr(c, ox - 5, y - 0.9, 10, 1.8, 0.9), '#ffe0da'); }
    else { D.fill(c, (c) => D.circ(c, ox, y, 4.2), P.alarm.l); D.fill(c, (c) => D.circ(c, ox - 1, y - 1, 1.8), '#ffe0da'); }
    c.restore();
  }
  function missilePod(c, x, y, sd, open, t, loaded = 1) {
    mirrored(c, sd < 0, () => {
      const X = Math.abs(x);
      D.solid(c, (c) => D.rpoly(c, [X - 14, y - 16, X + 12, y - 16, X + 16, y + 12, X - 12, y + 14], 4), GUN, { k: 2.4, h: 1, lw: 2.8,
        decal: (c) => HAZ(c, X - 16, y - 16, 34, 5.5) });
      // tubes
      for (let i = 0; i < 4; i++) {
        const tx = X - 5 + (i % 2) * 10, ty = y - 4 + Math.floor(i / 2) * 10;
        D.flat(c, (c) => D.circ(c, tx, ty, 3.8), '#120c10', { lw: 1.6 });
        if (loaded > i / 4) D.fill(c, (c) => D.circ(c, tx, ty, 2), P.alarm.b);
      }
      // lid flips up
      if (open < 0.98) {
        const h = 24 * (1 - open);
        D.solid(c, (c) => D.rr(c, X - 12, y - 10 - open * 6, 26, Math.max(2, h), 3), GUN, { k: 1.4, h: 0.6, lw: 2.2,
          decal: (c) => { c.fillStyle = GUN.dd; c.beginPath(); for (let k = 0; k < 3; k++) D.rr(c, X - 8, y - 6 - open * 6 + k * 6 * (1 - open), 18, 1.6, 0.8); c.fill(); } });
      }
    });
  }
  function turretUnit(c, x, y, unfold, t) {
    D.shadow(c, x, y, 14, 4);
    // tripod legs
    for (const sd of [-1, 0, 1]) { const lx = x + sd * 12 * unfold, ly = y + (sd === 0 ? 2 : 0); D.stroke(c, (c) => { c.moveTo(x, y - 10); c.lineTo(lx, ly); }, P.ink, 4.4); D.stroke(c, (c) => { c.moveTo(x, y - 10); c.lineTo(lx, ly); }, GUN.l, 2); }
    D.solid(c, (c) => D.ell(c, x, y - 12 - unfold * 4, 11, 9), GUN, { k: 1.8, h: 0.8, lw: 2.4, decal: (c) => HAZ(c, x - 12, y - 10 - unfold * 4, 24, 3) });
    D.solid(c, (c) => D.rr(c, x - 2.5, y - 14 - unfold * 4, 5, 12 * unfold + 2, 1.5), P.charcoal, { k: 1, h: 0.4, lw: 1.8 });
    const bl = Math.floor(t * 6) % 2;
    D.glow(c, x, y - 16 - unfold * 4, 10, P.alarm.rgb, bl ? 1 : 0.4);
    D.fill(c, (c) => D.circ(c, x, y - 16 - unfold * 4, 2.2), P.alarm.l);
  }
  function drawWarden(c, o) {
    const t = o.t;
    if (o.floor) o.floor(c);
    D.shadow(c, (o.ox || 0), 0, 64, 15, 0.36);
    c.save(); c.translate(o.ox || 0, 0);
    // legs
    const legs = o.legs || [[0, 0], [0, 0]]; // [lift, slide] per foot
    const crouch = o.crouch || 0;
    [-1, 1].forEach((sd, i) => {
      const [lift, slide] = legs[i];
      const fx = sd * 30 + slide, fy = -lift;
      const hx = sd * 20, hy = -42 + crouch * 10 + (o.bob || 0);
      const kx = sd * (34 + crouch * 6) + slide * 0.5, ky = (hy + fy) / 2 - 4 + crouch * 4;
      D.solid(c, (c) => D.capsule(c, hx, hy, kx, ky, 6.5), P.charcoal, { k: 1.6, h: 0.6, lw: 2.6 });
      D.solid(c, (c) => D.capsule(c, kx, ky, fx, fy - 8, 7), GUN, { k: 1.8, h: 0.8, lw: 2.6, decal: (c) => { c.fillStyle = P.hazard.b; c.beginPath(); D.rr(c, fx - 4, (ky + fy) / 2 - 4, 8, 4, 1); c.fill(); } });
      D.solid(c, (c) => D.circ(c, kx, ky, 5), P.charcoal, { k: 1, h: 0.5, lw: 2.2 });
      D.solid(c, (c) => D.rpoly(c, [fx - 16, fy - 9, fx + 14, fy - 9, fx + 18, fy + 1, fx - 18, fy + 1], 3.5), GUN, { k: 1.8, h: 0.8, lw: 2.6,
        decal: (c) => HAZ(c, fx - 18, fy - 3, 36, 4) });
    });
    // body
    c.save(); c.translate(0, crouch * 10 + (o.bob || 0)); c.rotate(o.rot || 0);
    withLight(o.rot || 0, 1, 1, () => {
      // back thrusters
      for (const sd of [-1, 1]) {
        D.solid(c, (c) => D.rr(c, sd * 32 - 7, -124, 14, 20, 4), P.charcoal, { k: 1.4, h: 0.6, lw: 2.4 });
        if (o.thrust) {
          const L = 18 * o.thrust * (0.85 + 0.15 * Math.sin(t * 50 + sd));
          D.glow(c, sd * 32, -128, 26 * o.thrust, '255,150,60', 1);
          D.fill(c, (c) => { c.moveTo(sd * 32 - 5, -124); c.quadraticCurveTo(sd * 32 - 4, -124 - L * 0.6, sd * 32, -124 - L); c.quadraticCurveTo(sd * 32 + 4, -124 - L * 0.6, sd * 32 + 5, -124); c.closePath(); }, P.hazard.l);
        }
      }
      D.solid(c, (c) => D.rr(c, -20, -52, 40, 14, 4), P.charcoal, { k: 1.4, h: 0.5, lw: 2.6 });
      const hull = (c) => D.rpoly(c, [-44, -106, 44, -106, 53, -78, 44, -48, -44, -48, -53, -78], 10);
      D.solid(c, hull, GUN, {
        k: 4, h: 1.6, lw: 3.2,
        decal: (c) => {
          HAZ(c, -56, -61, 112, 9);
          c.fillStyle = GUN.l; c.beginPath(); D.rr(c, -40, -104, 80, 4, 2); c.fill();
          // rivets
          c.fillStyle = GUN.d; c.beginPath(); [[-38, -96], [38, -96], [-44, -70], [44, -70]].forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 1.8); c.fill(); });
          // number plate
          c.fillStyle = P.cream.b; c.beginPath(); D.rr(c, 22, -96, 16, 9, 1.5); c.fill();
          c.fillStyle = P.ink; c.font = '800 7px ui-rounded, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('W7', 30, -91.2);
        },
      });
      // chest: grille (or exposed core when enraged)
      if (o.core) {
        D.flat(c, (c) => D.rr(c, -18, -92, 36, 28, 6), '#1a0a0e', { lw: 2.6 });
        const pul = 0.7 + 0.3 * Math.sin(t * 14);
        D.glow(c, 0, -78, 40, P.alarm.rgb, pul);
        D.solid(c, (c) => D.circ(c, 0, -78, 10), { d: P.alarm.d, b: P.alarm.b, l: P.alarm.ll }, { k: 2, h: 1, lw: 2.2 });
        c.save(); c.translate(0, -78); c.rotate(t * 4); c.strokeStyle = P.hazard.l; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke(); c.restore();
      } else {
        const hatch = o.hatch || 0;
        D.flat(c, (c) => D.rr(c, -18, -92, 36, 28, 6), '#151318', { lw: 2.6 });
        c.save(); c.translate(0, -92 + hatch * 30); c.scale(1, 1 - hatch * 0.75);
        D.solid(c, (c) => D.rr(c, -18, 0, 36, 28, 6), GUN, { k: 2, h: 0.8, lw: 2.6,
          decal: (c) => { c.fillStyle = P.ink; c.beginPath(); for (let k = 0; k < 4; k++) D.rr(c, -12, 5 + k * 5.4, 24, 2.2, 1.1); c.fill(); } });
        c.restore();
      }
      // optic dome
      D.solid(c, (c) => D.rpoly(c, [-24, -124, 24, -124, 30, -104, -30, -104], [9, 9, 4, 4]), GUN, { k: 2.4, h: 1, lw: 3 });
      optic(c, 0, -114, o.optic || 'idle', o.scan || 0, t);
      // antenna
      const bl = Math.floor(t * 3) % 2;
      D.stroke(c, (c) => { c.moveTo(-18, -124); c.lineTo(-24 + (o.antSway || 0), -142); }, P.ink, 4.2);
      D.stroke(c, (c) => { c.moveTo(-18, -124); c.lineTo(-24 + (o.antSway || 0), -142); }, GUN.l, 1.8);
      if (bl && o.optic !== 'off') D.glow(c, -24 + (o.antSway || 0), -144, 10, P.alarm.rgb, 1);
      D.solid(c, (c) => D.circ(c, -24 + (o.antSway || 0), -144, 3.4), bl && o.optic !== 'off' ? { d: P.alarm.d, b: P.alarm.l, l: P.alarm.ll } : { d: GUN.dd, b: GUN.d, l: GUN.b }, { k: 1, h: 0.4, lw: 2 });
      // pods
      missilePod(c, -60, -90, -1, o.podL ?? o.pods ?? 0, t, o.loaded ?? 1);
      if (!o.lostPod) missilePod(c, 60, -90, 1, o.podR ?? o.pods ?? 0, t, o.loaded ?? 1);
    });
    c.restore();
    c.restore();
  }
  function missile(c, x, y, ang, a = 1) {
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(ang);
    D.glow(c, -10, 0, 14, '255,150,60', 1);
    D.fill(c, (c) => { c.moveTo(-8, -3); c.lineTo(-20 - Math.random * 0, 0); c.lineTo(-8, 3); c.closePath(); }, P.hazard.l);
    withLight(ang, 1, 1, () => D.solid(c, (c) => { c.moveTo(-8, -3.2); c.lineTo(5, -3.2); c.quadraticCurveTo(11, 0, 5, 3.2); c.lineTo(-8, 3.2); c.closePath(); }, GUN, { k: 1, h: 0.5, lw: 1.8,
      decal: (c) => { c.fillStyle = P.alarm.b; c.beginPath(); D.rr(c, 2, -3.2, 3, 6.4, 0); c.fill(); } }));
    c.restore();
  }

  ART.register({
    id: 'boss.warden', cat: 'bosses', name: 'Warden Unit W7',
    role: 'Floor 3 alt boss. Rogue security mech: stomps after you, dashes in a line, fires homing missile volleys, deploys a turret.',
    box: [-170, -215, 190, 70],
    states: {
      idle: { dur: 1.6, loop: true, frames: 12 },
      move: { dur: 0.9, loop: true, frames: 10 },
      attack_a: { dur: 1.8, loop: false, frames: 14 },
      attack_b: { dur: 1.4, loop: false, frames: 14 },
      deploy: { dur: 1.6, loop: false, frames: 14 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 1.0, loop: true, frames: 10 },
      death: { dur: 2.6, loop: false, frames: 20 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T, scan: Math.sin(T * 1.6), bob: Math.sin((T / 1.6) * TAU) * 1.2, antSway: Math.sin(T * 3) * 1.5 };
      let after = null;
      switch (s.state) {
        case 'idle': if ((T % 1.6) > 1.1) after = (c) => { const q = seg(T % 1.6, 1.1, 1.6); puff(c, 44 + q * 6, -118 - q * 26, 3 + q * 5, 0.6 * bump(q), '#9a96a6', '#c4c0ce'); }; break;
        case 'move': {
          const ph = (t / s.dur) * TAU;
          o.legs = [[Math.max(0, Math.sin(ph)) * 10, Math.cos(ph) * 6], [Math.max(0, -Math.sin(ph)) * 10, -Math.cos(ph) * 6]];
          o.bob = -Math.abs(Math.sin(ph)) * 3 + 2; o.rot = Math.sin(ph) * 0.035; o.scan = Math.sin(T * 3) * 0.5;
          const st = (p % 0.5) / 0.5;
          after = (c) => { const sd = p < 0.5 ? 1 : -1; dustRing(c, sd * 30, 0, seg(st, 0.45, 1), 16, 4, Math.floor(p * 2) * 5); };
          break;
        }
        case 'attack_a': {
          const op = smooth(seg(p, 0.02, 0.22)) * (1 - smooth(seg(p, 0.85, 1)));
          o.pods = op; o.optic = 'angry'; o.scan = 0; o.loaded = 1 - seg(p, 0.3, 0.7);
          o.crouch = 0.2 * bump(seg(p, 0.3, 0.75)) ; o.bob = jitter(T, 1, 0, 30) * (p > 0.3 && p < 0.7 ? 1 : 0);
          after = (c) => {
            // targeting lasers
            if (p < 0.32) { c.save(); c.globalAlpha = 0.5 + 0.5 * (Math.floor(T * 20) % 2); [[-60, -90], [60, -90]].forEach(([x, y], i) => { D.line(c, x, y, x + (i ? 50 : -50), 40, P.alarm.l, 1.2); }); c.restore(); }
            for (let i = 0; i < 8; i++) {
              const sd = i % 2 ? 1 : -1, ti = 0.3 + i * 0.05, q = seg(p, ti, ti + 0.4);
              if (q <= 0) continue;
              const x0 = sd * 60 + ((i >> 1) % 2 ? 5 : -5), y0 = -94;
              puff(c, x0 + sd * q * 20, y0 - q * 60, 3 + q * 6, 0.6 * (1 - q), '#8c8896', '#b7b3c0');
              if (s.fx && q < 1) { const x = x0 + sd * easeIn(q) * 110 * (0.5 + hash(i) * 0.6), y = y0 - Math.sin(q * PI) * 90 + q * 40; const nx = x0 + sd * easeIn(q + 0.02) * 110 * (0.5 + hash(i) * 0.6), ny = y0 - Math.sin((q + 0.02) * PI) * 90 + (q + 0.02) * 40; missile(c, x, y, Math.atan2(ny - y, nx - x), 1 - seg(q, 0.85, 1)); }
            }
          };
          break;
        }
        case 'attack_b': {
          const tel = seg(p, 0, 0.42), dash = seg(p, 0.42, 0.72), brake = seg(p, 0.72, 1);
          o.crouch = 0.6 * smooth(tel) * (1 - dash) + 0.5 * bump(brake);
          o.thrust = p < 0.72 ? smooth(tel) * (p < 0.42 ? 0.5 : 1) : 1 - brake;
          o.optic = 'angry'; o.scan = 0.8; o.rot = 0.14 * smooth(tel) * (1 - brake) - 0.08 * bump(brake);
          o.ox = easeInOutX(dash) * 150 - 60 + 0; o.legs = [[0, 0], [0, 0]];
          o.floor = (c) => { if (p < 0.42) { c.save(); c.globalAlpha = 0.35 + 0.35 * (Math.floor(T * 14) % 2); for (let i = 0; i < 4; i++) { const x = -20 + i * 34; D.stroke(c, (c) => { c.moveTo(x, -10); c.lineTo(x + 12, 0); c.lineTo(x, 10); }, P.alarm.l, 4); } c.restore(); } };
          after = (c) => {
            if (dash > 0 && dash < 1) for (let i = 0; i < 6; i++) { const y = -110 + i * 18, L = 40 + hash(i) * 50; c.save(); c.globalAlpha = 0.5 * (1 - dash * 0.6); D.line(c, o.ox - 60 - L, y, o.ox - 56, y, '#ffffff', 2.4); c.restore(); }
            if (brake > 0) { sparks(c, o.ox + 30, -2, 8, brake, 161, 12, null, 1.6, -PI * 0.85); sparks(c, o.ox - 30, -2, 8, brake, 171, 12, null, 1.6, -PI * 0.85); dustRing(c, o.ox, 0, brake, 50, 6, 13); }
          };
          break;
        }
        case 'deploy': {
          const ho = smooth(seg(p, 0.08, 0.28)) * (1 - smooth(seg(p, 0.75, 0.92)));
          o.hatch = ho; o.optic = 'idle'; o.scan = Math.sin(T * 6) * 0.3; o.crouch = 0.35 * bump(seg(p, 0.05, 0.5));
          after = (c) => {
            const drop = seg(p, 0.3, 0.52), un = easeOutBack(seg(p, 0.55, 0.82));
            if (p < 0.3) return;
            const y = lerp(-70 + o.crouch * 10, 30, easeIn(drop)) - 6 * bump(seg(p, 0.52, 0.6));
            if (drop < 1) { c.save(); c.translate(0, y); D.solid(c, (c) => D.rr(c, -10, -12, 20, 14, 5), GUN, { k: 1.4, lw: 2.4, decal: (c) => HAZ(c, -10, -4, 20, 3) }); c.restore(); }
            else { turretUnit(c, 0, 30, un, T); dustRing(c, 0, 30, seg(p, 0.52, 0.8), 24, 5, 3); }
          };
          break;
        }
        case 'hurt': o.optic = 'flicker'; o.rot = -0.06 * wobble(t, 3, 7); o.crouch = 0.25 * bump(seg(p, 0, 0.6));
          after = (c) => { sparks(c, 20, -80, 9, seg(p, 0, 0.6), 181, 12); puff(c, 30, -96 - p * 20, 4 + p * 6, 0.6 * (1 - p)); }; break;
        case 'enrage': o.core = 1; o.optic = 'angry'; o.scan = jitter(T, 1, 3, 10); o.lostPod = true; o.bob = jitter(T, 1.2, 1, 24);
          after = (c) => {
            sparks(c, 54, -92, 6, (T * 1.7) % 1, 191 + Math.floor(T * 1.7), 9);
            for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1; puff(c, 58 + Math.sin(q * 5 + i) * 4, -100 - q * 40, 4 + q * 7, 0.55 * bump(q)); }
            D.solid(c, (c) => D.rpoly(c, [70, -6, 96, -12, 100, 8, 72, 10], 4), GUN, { k: 1.6, lw: 2.6, decal: (c) => HAZ(c, 68, -14, 34, 5) });
          };
          break;
        case 'death': {
          const sl = easeIn(seg(p, 0.38, 0.66)), boom = p >= 0.66;
          if (!boom) {
            o.optic = 'flicker'; o.scan = jitter(T, 1, 7, 14); o.bob = jitter(T, 2, 3, 30); o.crouch = sl * 0.9; o.rot = sl * 0.16; o.pods = 0.5 * sl;
            after = (c) => {
              for (let k = 0; k < 3; k++) { const q = ((p * 3.2 + k * 0.33) % 1); sparks(c, -40 + hash(k * 9) * 80, -110 + hash(k * 5) * 60, 6, q, 201 + Math.floor(p * 3.2) * 7 + k, 10); }
              for (let i = 0; i < 3; i++) { const q = (p * 2 + i / 3) % 1; puff(c, -20 + i * 20 + Math.sin(q * 5) * 5, -110 - q * 46, 4 + q * 8, 0.6 * bump(q) * seg(p, 0.2, 0.4)); }
            };
          } else {
            const q = seg(p, 0.66, 1);
            // wreck
            c.save(); c.translate(0, 0);
            o.crouch = 1.6; o.rot = 0.22; o.optic = 'off'; o.lostPod = true; o.bob = 6; o.pods = 0.6; o.hatch = 0.3;
            drawWarden(c, o);
            c.restore();
            rotated(c, 92, -10, 0.5, () => missilePod(c, 0, 0, 1, 0.6, T, 0));
            for (let i = 0; i < 4; i++) { const qq = (q * 1.8 + i / 4) % 1; puff(c, -30 + i * 18 + Math.sin(qq * 5 + i) * 5, -70 - qq * 70, 5 + qq * 9, 0.6 * bump(qq) * seg(q, 0.1, 0.3)); }
            D.glow(c, 0, -60, 200, '255,200,140', 1 - seg(q, 0, 0.08) * 1);
            explosion(c, 0, -70, seg(q, 0, 0.7), 80, 3);
            explosion(c, 50, -100, seg(q, 0.06, 0.7), 46, 7);
            debris(c, 0, -80, 12, seg(q, 0, 0.75), 211, GUN, 180);
            return;
          }
          break;
        }
      }
      drawWarden(c, o);
      after && after(c);
    },
  });
  function easeInOutX(t) { return A.easeInOut(t); }


  /* =================================================================
     6. BROOD QUEEN — final boss. Leans into the room from above: crest fan,
        six eyes, split mandibles, scythe forelimbs, egg sacs.
        Origin = floor point under her mandible tips. Most of her sits
        above the room's top edge.
     ================================================================= */
  const BONE = { d: P.tooth.d, b: P.tooth.b, l: P.tooth.l };
  function scythe(c, sd, o) {
    mirrored(c, sd < 0, () => {
      const sw = o.armSwing || 0;
      const sx = 150, sy = -205, ex = 205 + sw * 10, ey = -110 + sw * 30;
      D.solid(c, (c) => D.capsule(c, sx, sy, ex, ey, 17), P.chitin, { k: 3, h: 1.2, lw: 3 });
      D.solid(c, (c) => D.circ(c, ex, ey, 14), P.chitin, { k: 2, h: 1, lw: 2.8, decal: (c) => { c.fillStyle = P.acid.b; c.beginPath(); D.circ(c, ex - 2, ey - 2, 3.4); c.fill(); } });
      D.glow(c, ex - 2, ey - 2, 12, P.acid.rgb, 0.7);
      // blade
      const tipx = 140 - sw * 30, tipy = -4 + sw * 6;
      const blade = (c) => { c.moveTo(ex - 12, ey - 6); c.quadraticCurveTo(ex + 30, ey + 50, tipx, tipy); c.quadraticCurveTo(ex + 4, ey + 46, ex + 10, ey + 6); c.closePath(); };
      D.solid(c, blade, { d: P.chitin.b, b: P.chitin.l, l: P.chitin.ll }, { k: 3, h: 1.2, lw: 3,
        decal: (c) => { c.strokeStyle = P.tooth.b; c.lineWidth = 4; c.beginPath(); c.moveTo(ex + 6, ey + 10); c.quadraticCurveTo(ex + 6, ey + 46, tipx + 2, tipy - 2); c.stroke(); } });
    });
  }
  function drawQueen(c, o) {
    const t = o.t;
    if (o.floor) o.floor(c);
    D.shadow(c, 0, 0, 120, 22, 0.32);
    c.save(); c.translate(o.ox || 0, o.oy || 0);
    c.translate(0, -250); c.rotate(o.rot || 0); c.scale(1 + (o.breath || 0) * 0.012, 1 - (o.breath || 0) * 0.008); c.translate(0, 250);
    withLight(o.rot || 0, 1, 1, () => {
      const R = o.enrage ? D.tintRamp(P.chitin, P.alarm.d, 0.3) : P.chitin;
      // crest fan
      const cf = o.crest || 0;
      for (let i = 0; i < 7; i++) {
        const a = -PI / 2 + (i - 3) * (0.36 + cf * 0.06) + Math.sin(t * 1.2 + i) * 0.02;
        const L = (i === 3 ? 160 : i === 2 || i === 4 ? 140 : i === 1 || i === 5 ? 118 : 92) * (1 + cf * 0.12);
        rotated(c, Math.cos(a) * 40, -250 + Math.sin(a) * 30, a + PI / 2, () => {
          if (i < 6) { /* webbing to next spike */ }
          D.solid(c, (c) => { c.moveTo(-13, 8); c.quadraticCurveTo(-10, -L * 0.6, 0, -L); c.quadraticCurveTo(10, -L * 0.6, 13, 8); c.closePath(); }, R, { k: 3, h: 1.2, lw: 3,
            decal: (c) => { c.strokeStyle = R.dd; c.lineWidth = 1.6; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(-10 + k, -L * k * 0.2); c.lineTo(10 - k, -L * k * 0.2 - 4); c.stroke(); } } });
          const g = 0.6 + 0.4 * Math.sin(t * 3 + i);
          D.glow(c, 0, -L + 10, 18, o.enrage ? P.alarm.rgb : P.acid.rgb, g);
          D.fill(c, (c) => D.ell(c, 0, -L + 12, 3.2, 6), o.enrage ? P.alarm.l : P.acid.b);
        });
      }
      // webbing membrane behind spikes
      c.save(); c.globalAlpha *= 0.55;
      D.fill(c, (c) => { c.moveTo(-150, -260); c.quadraticCurveTo(0, -420 - cf * 30, 150, -260); c.quadraticCurveTo(0, -300, -150, -260); c.closePath(); }, o.enrage ? P.alarm.dd : P.flesh.dd);
      c.restore();
      // dark body mass behind
      D.solid(c, (c) => D.radialBlob(c, 0, -205, 190, 70, 14, (i) => 1 + 0.04 * Math.sin(i * 2 + t)), P.hive, { k: 4, h: 1.4, lw: 3 });
      // egg sacs
      [-1, 1].forEach((sd) => {
        for (let k = 0; k < 3; k++) {
          const ex = sd * (118 + k * 14), ey = -150 + k * 12 + Math.sin(t * 2 + k) * 2, r = 13 - k * 2;
          D.solid(c, (c) => D.ell(c, ex, ey, r, r * 1.15), { d: P.membrane.d, b: P.membrane.b, l: P.membrane.l }, { k: 2, h: 1, lw: 2.4,
            decal: (c) => { c.fillStyle = D.rgba(P.chitin.d, 0.6); c.beginPath(); D.ell(c, ex + 1, ey + 1, r * 0.45, r * 0.6, 0.4); c.fill(); } });
          D.glow(c, ex, ey, r * 1.8, P.acid.rgb, 0.25 * (o.sacGlow ?? 1));
        }
      });
      // shoulders
      [-1, 1].forEach((sd) => D.solid(c, (c) => D.rpoly(c, [sd * 70, -250, sd * 165, -248, sd * 198, -200, sd * 168, -160, sd * 92, -170], 18), R, { k: 4, h: 1.6, lw: 3.2,
        decal: (c) => { c.strokeStyle = R.dd; c.lineWidth = 2; c.beginPath(); c.moveTo(sd * 90, -228); c.quadraticCurveTo(sd * 140, -238, sd * 182, -206); c.stroke(); } }));
      scythe(c, -1, o); scythe(c, 1, o);
      // throat sacs
      [-1, 1].forEach((sd) => {
        const pul = 0.5 + 0.5 * Math.sin(t * 3 + sd);
        const r = 17 + pul * 2 + (o.sacSwell || 0) * 8;
        D.glow(c, sd * 62, -92, r * 2.4, P.acid.rgb, 0.4 + pul * 0.3);
        D.solid(c, (c) => D.circ(c, sd * 62, -92, r), ACIDR, { k: 3, h: 1.2, lw: 2.8,
          decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); D.ell(c, sd * 62 - r * 0.35, -92 - r * 0.4, r * 0.3, r * 0.15, -0.5); c.fill(); } });
      });
      // head
      const headY = o.headDy || 0;
      c.save(); c.translate(0, headY);
      const head = (c) => D.rpoly(c, [-58, -282, 58, -282, 96, -220, 92, -140, 58, -86, 26, -64, -26, -64, -58, -86, -92, -140, -96, -220], [30, 30, 24, 24, 18, 10, 10, 18, 24, 24]);
      D.solid(c, head, R, {
        k: 6, h: 2.4, lw: 3.4,
        decal: (c) => {
          c.fillStyle = R.l; c.beginPath(); D.rr(c, -10, -290, 20, 90, 10); c.fill();
          c.strokeStyle = R.dd; c.lineWidth = 2.2;
          [[-250, 70], [-232, 86], [-120, 82]].forEach(([y, w]) => { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y - 14, w, y); c.stroke(); });
          // face plate (darker)
          c.fillStyle = R.d; c.beginPath(); D.rpoly(c, [-80, -205, 80, -205, 84, -140, 52, -96, -52, -96, -84, -140], 20); c.fill();
          if (o.crack) {
            c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(${P.acid.rgb},${o.crack})`; c.lineWidth = 3; c.lineJoin = 'round';
            [[-40, -270, 1], [30, -260, 2], [70, -170, 3], [-74, -160, 4], [0, -130, 5]].forEach(([x, y, sd]) => {
              c.beginPath(); c.moveTo(x, y); for (let k = 1; k < 6; k++) c.lineTo(x + (hash(sd * 13 + k) - 0.5) * 30 * o.crack, y + k * 10 * o.crack); c.stroke();
            });
            c.restore();
          }
        },
      });
      // eyes (six)
      const iris = o.enrage ? IRIS_RED : IRIS;
      const eyes = [[-42, -168, 20, -1], [42, -168, 20, 1], [-72, -138, 10, -1], [72, -138, 10, 1], [-24, -216, 9, -1], [24, -216, 9, 1]];
      eyes.forEach(([x, y, r, sd], i) => {
        const dead = o.eyesOut != null && i < o.eyesOut;
        eye(c, x, y, r, { look: o.look, lid: o.lid != null ? o.lid : blinkAt(t, 3.2, i * 0.21, 0.12), angry: o.angry, side: sd, skin: R, iris, dead, veins: o.enrage ? 0.8 : 0, dilate: o.dilate, lw: r > 15 ? 3 : 2.2, glow: dead ? 0 : (o.eyeGlow || 0) });
      });
      // mandibles + maw
      const m = o.mouth || 0;
      if (m > 0.05) {
        D.flat(c, (c) => D.ell(c, 0, -52 + m * 10, 30 * m + 8, 26 * m + 6), MAW, { lw: 3,
          decal: (c) => {
            const g = c.createRadialGradient(0, -40, 2, 0, -40, 40);
            g.addColorStop(0, `rgba(${P.acid.rgb},${0.6 * m})`); g.addColorStop(1, `rgba(${P.acid.rgb},0)`);
            c.fillStyle = g; c.fillRect(-60, -100, 120, 100);
            teeth(c, [-34 * m - 6, -60], [0, -84], [34 * m + 6, -60], 6, 7, 1, { seed: 9 });
            teeth(c, [-30 * m - 6, -44 + m * 20], [0, -20 + m * 24], [30 * m + 6, -44 + m * 20], 6, 6, -1, { seed: 3 });
          } });
      }
      [-1, 1].forEach((sd) => rotated(c, sd * 30, -82, sd * (-0.08 - m * 0.55 + Math.sin(t * 5) * 0.03 * (1 - m)), () => {
        const pth = (c) => { c.moveTo(-sd * 12, -6); c.quadraticCurveTo(sd * 22, 30, -sd * 22, 78); c.quadraticCurveTo(sd * 4, 40, sd * 14, -6); c.closePath(); };
        D.solid(c, pth, BONE, { k: 3, h: 1, lw: 3,
          decal: (c) => { for (let k = 0; k < 4; k++) { const y = 18 + k * 13, x = -sd * (4 + k * 3.6); c.fillStyle = P.tooth.l; c.beginPath(); c.moveTo(x, y); c.lineTo(x - sd * 8, y + 3); c.lineTo(x, y + 6); c.closePath(); c.fill(); } } });
      }));
      // drool
      if (o.drool !== 0) [[-12, 0.4], [10, 2.1]].forEach(([x, ph]) => {
        const L = 10 + 12 * (0.5 + 0.5 * Math.sin(t * 1.3 + ph)) + m * 20;
        const y0 = -40 + m * 18;
        D.stroke(c, (c) => { c.moveTo(x, y0); c.quadraticCurveTo(x + 2, y0 + L * 0.6, x, y0 + L); }, BILE.d, 4);
        D.stroke(c, (c) => { c.moveTo(x, y0); c.quadraticCurveTo(x + 2, y0 + L * 0.6, x, y0 + L); }, BILE.l, 1.6);
        D.solid(c, (c) => D.circ(c, x, y0 + L + 2, 3), BILE, { k: 1, h: 0.4, lw: 1.4 });
      });
      c.restore();
    });
    c.restore();
  }
  function egg(c, x, y, rot, sc = 1) {
    rotated(c, x, y, rot, () => {
      c.scale(sc, sc);
      D.glow(c, 0, 0, 16, P.acid.rgb, 0.5);
      D.solid(c, (c) => D.ell(c, 0, 0, 10, 12.5), { d: P.membrane.d, b: P.membrane.b, l: P.membrane.l }, { k: 2, h: 1, lw: 2.4,
        decal: (c) => { c.fillStyle = D.rgba(P.chitin.d, 0.55); c.beginPath(); D.ell(c, 1, 1, 4.6, 6, 0.4); c.fill(); } });
    });
  }

  ART.register({
    id: 'boss.brood_queen', cat: 'bosses', name: 'The Brood Queen',
    role: 'Final boss, phase 1. Fills the top of the arena. Screeches acid rain, spews egg sacs, sends her claw down (boss.brood_claw). Phase 2 = boss.hive_heart.',
    box: [-270, -440, 270, 70],
    states: {
      idle: { dur: 2.4, loop: true, frames: 14 },
      move: { dur: 2.0, loop: true, frames: 12 },
      attack_a: { dur: 2.4, loop: false, frames: 18 },
      attack_b: { dur: 2.2, loop: false, frames: 16 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 1.2, loop: true, frames: 12 },
      death: { dur: 3.2, loop: false, frames: 24 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T, breath: Math.sin((T / 2.4) * TAU), look: [Math.sin(T * 0.6) * 0.6, 0.5] };
      let after = null;
      switch (s.state) {
        case 'idle': break;
        case 'move': o.rot = Math.sin((T / 2) * TAU) * 0.035; o.ox = Math.sin((T / 2) * TAU) * 14; o.look = [Math.sin((T / 2) * TAU) * 0.8, 0.5]; o.armSwing = Math.sin((T / 2) * TAU) * 0.3; break;
        case 'attack_a': {
          const rear = smooth(seg(p, 0, 0.3)) * (1 - smooth(seg(p, 0.82, 1)));
          o.oy = -20 * rear; o.crest = rear; o.mouth = easeOutBack(seg(p, 0.26, 0.38)) * (1 - smooth(seg(p, 0.8, 0.95))); o.angry = 1; o.look = [0, 0.8]; o.eyeGlow = rear * 0.6; o.sacSwell = rear;
          o.ox = p > 0.32 && p < 0.8 ? jitter(T, 2.5, 0, 36) : 0;
          after = (c) => {
            screech(c, 0, -60 + o.oy, seg(p, 0.32, 0.82), 220, 4);
            if (s.fx) for (let i = 0; i < 18; i++) {
              const ti = 0.36 + (i % 6) * 0.06, q = seg(p, ti, ti + 0.4); if (q <= 0 || q >= 1) continue;
              const a = PI / 2 + (hash(i * 3.7) - 0.5) * 2.6, d = q * (150 + hash(i) * 90);
              acidShot(c, Math.cos(a) * d, -50 + Math.sin(a) * d * 0.8 + q * q * 30, 5.5, 1 - seg(q, 0.85, 1));
            }
          };
          break;
        }
        case 'attack_b': {
          const lunge = smooth(seg(p, 0.1, 0.4)) * (1 - smooth(seg(p, 0.7, 1)));
          o.headDy = 16 * lunge; o.mouth = lunge * 0.85; o.angry = 0.7; o.look = [0, 1]; o.sacSwell = -0.3 * bump(seg(p, 0.35, 0.6));
          after = (c) => {
            if (!s.fx) return;
            for (let i = 0; i < 3; i++) {
              const q = seg(p, 0.38 + i * 0.06, 0.8 + i * 0.06); if (q <= 0 || q >= 1) continue;
              const tx = (i - 1) * 130, ty = 40;
              const x = lerp(0, tx, q), y = lerp(-40, ty, q) - Math.sin(q * PI) * 110;
              D.shadow(c, x, ty * q, 10, 3, 0.3 * q);
              egg(c, x, y, q * 6, 0.8 + 0.2 * q);
            }
            const q2 = seg(p, 0.8, 1); if (q2 > 0) for (let i = 0; i < 3; i++) gooBurst(c, (i - 1) * 130, 36, 5, q2, 221 + i, { power: 50, size: 3 });
          };
          break;
        }
        case 'hurt': o.lid = p < 0.7 ? 1 : 0; o.angry = 1; o.oy = -10 * bump(seg(p, 0, 0.6)); o.mouth = 0.4 * bump(seg(p, 0, 0.8)); o.rot = 0.03 * wobble(t, 3, 6);
          after = (c) => gooBurst(c, 40, -160, 8, seg(p, 0, 0.8), 231, { power: 70, size: 4 }); break;
        case 'enrage': o.enrage = 1; o.crest = 0.7 + 0.3 * Math.sin(T * 6); o.angry = 1; o.eyeGlow = 0.6; o.mouth = 0.2 + 0.08 * Math.sin(T * 9); o.look = [jitter(T, 0.6, 1, 6), 0.6]; o.breath = Math.sin((T / 0.6) * TAU) * 1.6; o.armSwing = Math.sin(T * 5) * 0.2;
          after = (c) => { for (let i = 0; i < 4; i++) { const q = (p + i / 4) % 1; puff(c, -150 + i * 100 + Math.sin(q * 5) * 8, -300 - q * 60, 8 + q * 10, 0.4 * bump(q), '#8a4060', '#b0607e'); } };
          break;
        case 'death': {
          const shriek = seg(p, 0, 0.42), out = easeIn(seg(p, 0.5, 0.95));
          o.mouth = p < 0.42 ? easeOutBack(seg(p, 0, 0.12)) : 1 - seg(p, 0.42, 0.6) * 0.5;
          o.crack = easeIn(seg(p, 0.08, 0.45)); o.crest = shriek * (1 - out);
          o.ox = jitter(T, 4 * (1 - out), 0, 34); o.oy = -out * 520 + 10 * bump(seg(p, 0.42, 0.52));
          o.eyesOut = Math.floor(seg(p, 0.3, 0.55) * 6.99); o.dilate = 0.4; o.look = [jitter(T, 1, 3, 12), jitter(T, 1, 7, 12)];
          o.floor = (c) => splat(c, 0, 0, 190 * easeOut(seg(p, 0.45, 0.8)), 77, BILE);
          after = (c) => {
            screech(c, 0, -60 + o.oy, shriek, 260, 4, P.acid.b);
            // goo streams pouring as she withdraws
            const st = seg(p, 0.45, 0.98);
            if (st > 0) [[-14, 0], [12, 1.7], [-40, 3], [36, 4.2]].forEach(([x, ph], i) => {
              const top = Math.max(-440, -40 + o.oy), w = (i < 2 ? 9 : 6) * (1 - seg(st, 0.75, 1));
              if (w <= 0.3) return;
              D.stroke(c, (c) => { c.moveTo(x, top); c.bezierCurveTo(x + Math.sin(T * 3 + ph) * 6, top * 0.6, x - Math.sin(T * 2 + ph) * 6, top * 0.3, x, 0); }, BILE.d, w + 4);
              D.stroke(c, (c) => { c.moveTo(x, top); c.bezierCurveTo(x + Math.sin(T * 3 + ph) * 6, top * 0.6, x - Math.sin(T * 2 + ph) * 6, top * 0.3, x, 0); }, BILE.l, w * 0.5);
            });
            gooBurst(c, 0, -120 + o.oy, 10, seg(p, 0.05, 0.45), 241, { power: 120, size: 5, chunks: true, chunkRamp: P.chitin });
            gooBurst(c, 0, -10, 18, seg(p, 0.8, 1), 251, { power: 140, size: 5 });
          };
          break;
        }
      }
      drawQueen(c, o);
      after && after(c);
    },
  });

  /* ---- Brood Claw: her leg stomps down from off-screen ---- */
  function drawClaw(c, o) {
    const t = o.t, h = o.h ?? 0; // h = height of the talon tips above the floor
    const sc = 1 - clamp(h / 300) * 0.55;
    if (o.floor) o.floor(c);
    D.shadow(c, 0, 0, 62 * sc, 16 * sc, 0.4 * (0.4 + 0.6 * (1 - clamp(h / 300))));
    if (o.planted) {
      // ground cracks under the talons
      c.save(); c.globalAlpha *= o.planted; c.strokeStyle = P.ink; c.lineWidth = 2.4; c.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const a = PI + (i / 6) * PI + 0.2; let x = 0, y = 0; c.beginPath(); c.moveTo(0, 0); for (let k = 1; k < 4; k++) { x += Math.cos(a + (hash(i * 7 + k) - 0.5)) * 14; y -= Math.sin(a + (hash(i * 3 + k) - 0.5)) * 4; c.lineTo(x, y); } c.stroke(); }
      c.restore();
    }
    c.save(); c.translate(o.ox || 0, -h); c.rotate(o.rot || 0);
    withLight(o.rot || 0, 1, 1, () => {
      const R = P.chitin;
      // leg segments reaching up out of frame
      D.solid(c, (c) => D.capsule(c, 6, -360, 4, -150, 26), R, { k: 4, h: 1.6, lw: 3.2, decal: (c) => { c.strokeStyle = R.dd; c.lineWidth = 2; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-22, -340 + k * 40); c.quadraticCurveTo(4, -332 + k * 40, 30, -340 + k * 40); c.stroke(); } } });
      D.solid(c, (c) => D.circ(c, 4, -146, 24), R, { k: 3, h: 1.2, lw: 3, decal: (c) => { c.fillStyle = P.acid.b; c.beginPath(); D.circ(c, 0, -150, 5); c.fill(); } });
      D.glow(c, 0, -150, 18, P.acid.rgb, 0.8);
      // spiky ridge on the leg
      for (let k = 0; k < 4; k++) D.solid(c, (c) => { const y = -300 + k * 40; c.moveTo(-24, y); c.lineTo(-42, y - 14); c.lineTo(-24, y - 16); c.closePath(); }, R, { k: 1.4, h: 0.6, lw: 2.4 });
      // foot
      D.solid(c, (c) => D.rpoly(c, [-34, -140, 38, -140, 44, -60, 26, -30, -24, -30, -42, -60], 14), R, { k: 4, h: 1.6, lw: 3.2,
        decal: (c) => { c.fillStyle = R.l; c.beginPath(); D.rr(c, -6, -140, 12, 80, 6); c.fill(); } });
      // talons
      const spread = o.spread ?? 0.3;
      [[-26, -1], [0, 0], [26, 1]].forEach(([x, sd], i) => rotated(c, x, -40, sd * (0.15 + spread * 0.3) + (o.twitch ? Math.sin(t * 30 + i) * 0.08 : 0), () => {
        D.solid(c, (c) => { c.moveTo(-10, 0); c.quadraticCurveTo(-12, 26, sd * 4, 42); c.quadraticCurveTo(8, 22, 10, 0); c.closePath(); }, BONE, { k: 2.4, h: 1, lw: 2.8 });
      }));
    });
    c.restore();
  }
  ART.register({
    id: 'boss.brood_claw', cat: 'bosses', name: 'Brood Claw',
    role: "The Brood Queen's leg. A shadow and a red warning ring track you, then it stomps down and sends a shockwave.",
    box: [-130, -420, 130, 60],
    states: {
      idle: { dur: 1.6, loop: true, frames: 10 },
      move: { dur: 1.6, loop: true, frames: 12 },
      attack_a: { dur: 1.6, loop: false, frames: 16 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      death: { dur: 1.8, loop: false, frames: 14 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const o = { t: T, h: 150 + Math.sin((T / 1.6) * TAU) * 8 };
      let after = null;
      switch (s.state) {
        case 'idle': o.rot = Math.sin((T / 1.6) * TAU) * 0.02; break;
        case 'move': o.ox = Math.sin((T / 1.6) * TAU) * 40; o.h = 190; o.floor = (c) => warnZone(c, Math.sin((T / 1.6) * TAU) * 40, 0, 56, 16, T, 0.6); break;
        case 'attack_a': {
          const raise = smooth(seg(p, 0, 0.3)), slam = easeIn(seg(p, 0.42, 0.5)), lift = smooth(seg(p, 0.78, 1));
          o.h = p < 0.42 ? lerp(150, 250, raise) : p < 0.78 ? lerp(250, 0, slam) : lerp(0, 220, lift);
          o.spread = p < 0.42 ? 0.6 * raise : 0.3; o.planted = p >= 0.5 && p < 0.95 ? 1 - seg(p, 0.8, 0.95) : 0;
          o.floor = (c) => warnZone(c, 0, 0, 66, 18, T, seg(p, 0.08, 0.2) * (1 - seg(p, 0.48, 0.5)));
          after = (c) => {
            const imp = seg(p, 0.5, 0.8);
            if (imp > 0 && imp < 1) {
              ring(c, 0, -2, 40 + imp * 130, 12 + imp * 40, P.cream.l, 6 * (1 - imp), 1 - imp);
              dustRing(c, 0, 0, imp, 70, 9, 17);
              debris(c, 0, -4, 8, imp, 261, P.rock, 120);
              if (s.fx) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.15; const d = 40 + imp * 110; shot(c, Math.cos(a) * d, -8 + Math.sin(a) * d * 0.5, 5, 1 - seg(imp, 0.8, 1)); }
            }
          };
          break;
        }
        case 'hurt': o.h = 0; o.planted = 1; o.twitch = true; o.rot = 0.03 * wobble(t, 3, 6);
          after = (c) => gooBurst(c, 0, -100, 6, seg(p, 0, 0.8), 271, { power: 60, size: 3 }); break;
        case 'death': {
          const ret = easeIn(seg(p, 0.35, 1));
          o.h = ret * 380; o.twitch = p < 0.5; o.planted = 1 - seg(p, 0.3, 0.6); o.rot = jitter(T, 0.04, 0, 24) * (1 - ret);
          o.floor = (c) => splat(c, 0, 0, 70 * easeOut(seg(p, 0.1, 0.4)), 33, BILE);
          after = (c) => {
            gooBurst(c, 0, -90, 10, seg(p, 0.0, 0.4), 281, { power: 100, size: 4 });
            if (ret > 0) for (let i = 0; i < 3; i++) { const q = (ret * 3 + i / 3) % 1; D.solid(c, (c) => D.circ(c, -20 + i * 20, -ret * 380 - 20 + q * (ret * 380 + 20), 3), BILE, { k: 1, lw: 1.4 }); }
          };
          break;
        }
      }
      drawClaw(c, o);
      after && after(c);
    },
  });

  /* ---- Hive Heart: phase 2 — the queen's exposed core ---- */
  function drawHeart(c, o) {
    const t = o.t;
    if (o.floor) o.floor(c);
    D.shadow(c, 0, 0, 108, 24, 0.36);
    const beat = o.beat || 0, sc = 1 + beat * 0.07 + (o.swell || 0) * 0.15;
    const R = o.enrage ? D.tintRamp(P.flesh, P.alarm.b, 0.3) : P.flesh;
    // arteries into the floor
    [[-52, -1], [-22, -1], [22, 1], [52, 1]].forEach(([x, sd], i) => {
      const pth = (c) => { c.moveTo(x * 0.7, -50); c.quadraticCurveTo(x * 1.2, -20, x * 1.6 + sd * 10, -2); };
      D.stroke(c, pth, P.ink, 15); D.stroke(c, pth, R.d, 10); D.stroke(c, pth, R.b, 5);
      D.fill(c, (c) => D.ell(c, x * 1.6 + sd * 10, -1, 12, 4.4), R.dd);
    });
    c.save(); c.translate(0, -94); c.scale(sc * 1.22, sc * 1.22 * (1 - beat * 0.03));
    const body = (c) => D.blobPath(c, [0, -58, 36, -70, 66, -46, 70, -6, 50, 34, 20, 58, 0, 64, -20, 58, -50, 34, -70, -6, -66, -46, -36, -70]);
    D.solid(c, body, R, {
      k: 6, h: 2.4, lw: 3.4,
      decal: (c) => {
        c.fillStyle = R.d; c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(8, -20, -10, 10, 4, 60); c.lineTo(10, 60); c.bezierCurveTo(-2, 10, 16, -20, 6, -56); c.closePath(); c.fill();
        // veins
        c.save(); c.globalCompositeOperation = 'lighter';
        c.strokeStyle = `rgba(${o.enrage ? P.alarm.rgb : P.acid.rgb},${0.35 + (o.vein || 0) * 0.65})`; c.lineWidth = 2.4; c.lineCap = 'round';
        [[-40, -40, -20, -10, -36, 20], [30, -50, 44, -14, 30, 24], [-10, -10, -30, 30, -18, 48], [50, 0, 36, 30, 40, 40]].forEach(([a, b, c1, d, e, f]) => { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(c1, d, e, f); c.stroke(); });
        c.restore();
      },
    });
    // pustules
    [[-44, -30, 7], [40, -40, 6], [48, 14, 5], [-30, 30, 6]].forEach(([x, y, r], i) => {
      const g = 0.5 + 0.5 * Math.sin(t * 4 + i);
      D.glow(c, x, y, r * 2.4, P.acid.rgb, 0.5 + g * 0.4);
      D.solid(c, (c) => D.circ(c, x, y, r + beat * 1.5), ACIDR, { k: 1.6, h: 0.6, lw: 2 });
    });
    // rib cage (sides only, so the heart stays readable)
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
      const y = -44 + i * 30, w = 74 - Math.abs(i - 1) * 8;
      const pth = (c) => { c.moveTo(sd * 34, y - 16); c.quadraticCurveTo(sd * (w + 4), y - 18, sd * (w - 4), y + 14); };
      D.stroke(c, pth, P.ink, 10); D.stroke(c, pth, P.chitin.b, 5.4); D.stroke(c, pth, P.chitin.l, 1.8);
    }
    // core eye with a chitin ring
    D.solid(c, (c) => D.circ(c, 0, -6, 16), P.chitin, { k: 2, h: 1, lw: 3 });
    eye(c, 0, -6, 11, { look: o.look || [0, 0.4], lid: o.lid || 0, angry: o.angry, iris: o.enrage ? IRIS_RED : IRIS, skin: P.chitin, dead: o.dead, glow: 0.4 + beat * 0.6, lw: 2.4, socket: false });
    c.restore();
  }
  ART.register({
    id: 'boss.hive_heart', cat: 'bosses', name: 'Hive Heart',
    role: 'Final boss, phase 2. The exposed core. Each heartbeat can burst a shot ring; vein surges erupt acid geysers around the arena.',
    box: [-210, -250, 210, 120],
    states: {
      idle: { dur: 1.0, loop: true, frames: 10 },
      attack_a: { dur: 1.6, loop: false, frames: 14 },
      attack_b: { dur: 2.0, loop: false, frames: 16 },
      hurt: { dur: 0.5, loop: false, frames: 6 },
      enrage: { dur: 0.6, loop: true, frames: 8 },
      death: { dur: 2.8, loop: false, frames: 22 },
    },
    tint: bossTint,
    draw(c, s) {
      const t = s.t, p = s.p, T = s.time ?? t;
      const lubdub = (q) => Math.max(bump(seg(q, 0, 0.16)), 0.7 * bump(seg(q, 0.2, 0.36)));
      const o = { t: T, beat: lubdub((T % 1) / 1), look: [Math.sin(T * 0.8) * 0.6, 0.4] };
      let after = null;
      switch (s.state) {
        case 'idle': break;
        case 'attack_a': {
          const ch = smooth(seg(p, 0, 0.4));
          o.swell = ch * (1 - seg(p, 0.4, 0.48)); o.beat = -0.6 * bump(seg(p, 0.4, 0.6)) + 0.4 * bump(seg(p, 0.6, 0.8)); o.vein = ch; o.angry = 0.8; o.look = [0, 0];
          after = (c) => {
            const q = seg(p, 0.42, 1);
            if (q > 0) { ring(c, 0, -84, 40 + q * 150, 30 + q * 110, P.enemyShot.l || P.enemyShot.b, 5 * (1 - q), 1 - q);
              if (s.fx) for (let k = 0; k < 2; k++) { const qq = seg(p, 0.42 + k * 0.12, 1); if (qq <= 0) continue; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + k * 0.26; const d = 50 + qq * 130; shot(c, Math.cos(a) * d, -84 + Math.sin(a) * d * 0.7, 4.8, 1 - seg(qq, 0.8, 1)); } } }
          };
          break;
        }
        case 'attack_b': {
          o.vein = bump(seg(p, 0, 0.6)); o.beat = lubdub((T % 0.5) / 0.5);
          after = (c) => {
            [[-150, 40], [150, 40], [-120, -10], [120, -10]].forEach(([x, y], i) => {
              const tel = seg(p, 0.05 + i * 0.05, 0.4 + i * 0.05), er = seg(p, 0.42 + i * 0.05, 0.8 + i * 0.05);
              if (tel > 0 && er <= 0) { D.fill(c, (c) => D.ell(c, x, y, 18 * tel, 6 * tel), BILE.d); for (let k = 0; k < 3; k++) { const b = (T * 3 + k / 3) % 1; D.solid(c, (c) => D.circ(c, x - 8 + k * 8, y - b * 8, 2.4 * (1 - b) + 0.6), BILE, { k: 0.6, lw: 1.2 }); } }
              if (er > 0 && er < 1) {
                const H = 90 * bump(er), w = 12 * (1 - er * 0.5);
                D.glow(c, x, y - H * 0.5, 40, P.acid.rgb, bump(er));
                D.flat(c, (c) => { c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y - H, x, y - H - 10); c.quadraticCurveTo(x + w * 0.6, y - H, x + w, y); c.closePath(); }, P.acid.b, { lw: 2.4 });
                D.fill(c, (c) => { c.moveTo(x - w * 0.4, y); c.quadraticCurveTo(x - w * 0.2, y - H * 0.8, x, y - H); c.quadraticCurveTo(x + w * 0.2, y - H * 0.8, x + w * 0.4, y); c.closePath(); }, P.acid.core);
                gooBurst(c, x, y - H, 5, er, 291 + i, { power: 50, size: 3, ramp: BILE });
              }
            });
          };
          break;
        }
        case 'hurt': o.lid = p < 0.7 ? 1 : 0; o.angry = 1; o.beat = -0.4 * bump(seg(p, 0, 0.5));
          after = (c) => gooBurst(c, 0, -110, 8, seg(p, 0, 0.8), 301, { power: 70, size: 3.5 }); break;
        case 'enrage': o.enrage = 1; o.beat = lubdub((T % 0.6) / 0.6) * 1.3; o.vein = 0.8; o.angry = 1; o.look = [jitter(T, 0.7, 2, 8), 0.4]; break;
        case 'death': {
          const sw = easeIn(seg(p, 0.15, 0.55)), rupt = p >= 0.55;
          if (!rupt) {
            o.swell = sw * 1.2; o.beat = Math.sin(T * 40) * 0.25 * (1 + sw); o.vein = 1; o.look = [jitter(T, 1, 3, 12), jitter(T, 1, 5, 12)];
            after = (c) => gooBurst(c, 0, -120, 6, seg(p, 0.1, 0.5), 311, { power: 70, size: 3 });
          } else {
            const q = seg(p, 0.55, 1);
            splat(c, 0, -2, 170 * easeOut(seg(q, 0, 0.35)), 99, BILE);
            // deflated remains
            c.save(); c.translate(0, -18);
            D.solid(c, (c) => D.radialBlob(c, 0, 0, 70, 20, 14, (i) => 0.85 + 0.25 * hash(i * 3.3)), P.flesh, { k: 3, h: 1.4, lw: 3 });
            for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { const pth = (c) => { c.moveTo(sd * 10, -6 + i * 4); c.quadraticCurveTo(sd * (50 - i * 8), -24 + i * 6, sd * (62 - i * 10), 4 + i * 4); }; D.stroke(c, pth, P.ink, 10); D.stroke(c, pth, P.chitin.b, 5); }
            eye(c, 0, -6, 8, { dead: true, skin: P.chitin });
            c.restore();
            D.glow(c, 0, -84, 180, P.acid.rgb, 1 - seg(q, 0, 0.3));
            splashPop(c, 0, -84, 140, seg(q, 0, 0.45), 321);
            gooBurst(c, 0, -90, 26, q, 321, { power: 190, size: 6.5, chunks: true });
            return;
          }
          break;
        }
      }
      drawHeart(c, o);
      after && after(c);
    },
  });

  ART.BOSS_KIT = { eye, teeth, shot, acidShot, gooBurst, splat, puff, sparks, explosion, ring, warnZone, debris, rotated, mirrored, withLight };
})();
