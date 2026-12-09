/* =====================================================================
   NEXT BOSS ART — the Harrower (Spore Garden) and the Crucible (Slag Foundry).
   House style as src/art/bosses.js: P.ink outlines, D.solid cel shading,
   light from the upper-left, acid eyes, magenta enemy energy.

   boss.harrower  mantis assassin. dir left|right. s.clone = mirror-brood
                  afterimage (no shadow, shade-tinted). s.p2 = second phase.
   boss.crucible  slag-armored furnace beetle. front view. s.look -1..1
                  (head turns toward the target), s.p2 = armor shed.
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, K = ART.NEXT, BK = ART.BOSS_KIT;
  const PI = Math.PI, TAU = PI * 2;
  const { seg, lerp, clamp, bump, smooth, easeIn, easeOut, easeOutBack, wobble, hash } = A;
  const { eye, glowEye, tube, wing, puff, mirrored, rotated, floorRing, gooDeath } = K;

  const bossTint = (s) => {
    if (s.state === 'hurt') return { color: '#ffffff', a: 0.55 * (1 - seg(s.p, 0.2, 1)) };
    if (s.state === 'death' && s.p < 0.08) return { color: '#ffffff', a: 0.7 };
    return s.flash > 0 ? { color: '#ffffff', a: s.flash } : null;
  };

  /* ================================================================
     THE HARROWER — a mantis-bodied hive assassin. Scythe forearms, a
     whip tail, folded wings. Lashes along a line, blinks behind you
     for a cross-slash, shrieks out a spiral. At half health it splits
     into mirror-brood: the clones cast no shadow.
     (Megaera's lash + dash, Hecate's illusions, Gungeon's spirals.)
     ================================================================ */
  const SHADE = (R) => ({ // mirror-brood: every ramp pulled to a dusky violet
    chitin: D.tintRamp(R.chitin, '#2a1640', 0.55), flesh: D.tintRamp(R.flesh, '#3a1a4a', 0.5), tooth: D.tintRamp(R.tooth, '#8a6aa6', 0.45),
    mem: R.mem, glow: R.glow, iris: R.iris, crystal: R.crystal, bone: D.tintRamp(R.bone, '#8a6aa6', 0.45), shot: R.shot, bile: R.bile, sac: R.sac,
  });
  const BLADE = (R) => R.bone;

  function scythe(c, R, sx, sy, ex, ey, tipAng, len, o = {}) {
    // upper arm (shoulder -> elbow), then the blade folds out of the elbow
    tube(c, R.chitin, sx, sy, (sx + ex) / 2 + 2, (sy + ey) / 2 + 5, ex, ey, 9, 7, 2);
    const B = BLADE(R), tx = ex + Math.cos(tipAng) * len, ty = ey + Math.sin(tipAng) * len;
    const nx = -Math.sin(tipAng), ny = Math.cos(tipAng), bend = o.bend ?? 10;
    const path = (cc) => {
      cc.moveTo(ex + nx * 4, ey + ny * 4);
      cc.quadraticCurveTo((ex + tx) / 2 + nx * (bend + 7), (ey + ty) / 2 + ny * (bend + 7), tx, ty);
      cc.quadraticCurveTo((ex + tx) / 2 + nx * (bend - 3), (ey + ty) / 2 + ny * (bend - 3), ex - nx * 4, ey - ny * 4);
      cc.closePath();
    };
    if (o.edge > 0) { c.save(); c.globalAlpha *= o.edge; c.lineWidth = 7; c.strokeStyle = D.rgba(R.crystal.l, 0.55); c.beginPath(); path(c); c.stroke(); c.restore(); D.glow(c, (ex + tx) / 2, (ey + ty) / 2, len * 0.8, R.crystal.rgb, 0.6 * o.edge); }
    D.solid(c, path, B, { k: 2.2, h: 1, lw: 2.2, decal: (cc) => {
      cc.strokeStyle = D.rgba(B.dd, 0.6); cc.lineWidth = 1.2;
      for (let i = 1; i < 4; i++) { const q = i / 4, px = lerp(ex, tx, q), py = lerp(ey, ty, q); cc.beginPath(); cc.moveTo(px + nx * 2, py + ny * 2); cc.lineTo(px + nx * 8 * (1 - q * 0.6), py + ny * 8 * (1 - q * 0.6)); cc.stroke(); }
    } });
    // serrations on the inner edge
    for (let i = 1; i <= 3; i++) { const q = 0.25 + i * 0.17, px = lerp(ex, tx, q) - nx * 1, py = lerp(ey, ty, q) - ny * 1; D.flat(c, (cc) => { cc.moveTo(px, py); cc.lineTo(px - nx * 5 + Math.cos(tipAng) * 2, py - ny * 5 + Math.sin(tipAng) * 2); cc.lineTo(px + Math.cos(tipAng) * 5, py + Math.sin(tipAng) * 5); cc.closePath(); }, B.l, { lw: 1.1 }); }
    // elbow knuckle
    D.solid(c, (cc) => D.circ(cc, ex, ey, 5), R.chitin, { k: 1.2, lw: 1.8 });
  }
  function harrowerTail(c, R, o) {
    // segmented whip from the abdomen tip to a barbed stinger
    const { x0, y0, cx, cy, x1, y1 } = o, n = 9;
    const pt = (u) => [(1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1];
    for (let i = n - 1; i >= 0; i--) {
      const [ax, ay] = pt(i / n), [bx, by] = pt((i + 1) / n), w = lerp(11, 4.5, i / n);
      D.solid(c, (cc) => D.capsule(cc, ax, ay, bx, by, w / 2), i % 2 ? R.flesh : R.chitin, { k: 1.4, h: 0.6, lw: 1.8 });
    }
    const [tx, ty] = pt(1), [px, py] = pt(0.92), a = Math.atan2(ty - py, tx - px);
    rotated(c, tx, ty, a, () => {
      D.solid(c, (cc) => { cc.moveTo(-4, -5); cc.quadraticCurveTo(10, -8, 20, 0); cc.quadraticCurveTo(10, 8, -4, 5); cc.closePath(); }, BLADE(R), { k: 1.6, lw: 2 });
      for (const sgn of [-1, 1]) D.flat(c, (cc) => { cc.moveTo(4, sgn * 4); cc.lineTo(-2, sgn * 11); cc.lineTo(10, sgn * 5); cc.closePath(); }, BLADE(R).b, { lw: 1.3 });
    });
    if (o.glow > 0) { D.glow(c, tx, ty, 26, R.crystal.rgb, o.glow); }
  }
  function harrowerBody(c, R, o = {}) {
    const t = o.t || 0, sway = Math.sin(t * 1.7) * (o.calm ?? 1);
    const rear = o.rear || 0, wingO = o.wing || 0;
    // tail (behind everything)
    harrowerTail(c, R, o.tail);
    // far legs
    for (const [hx, kx, ky, fx] of [[-12, -38, -30, -32], [0, 18, -32, 24]]) tube(c, D.tintRamp(R.chitin, '#000000', 0.25), hx - 4, -50, kx - 4, ky - 6, fx - 6, -1, 5.5, 3, 1.8);
    // abdomen: long segmented, sweeping back
    D.solid(c, (cc) => D.blobPath(cc, [-6, -60, -22, -62, -44, -50, -56, -34, -50, -26, -30, -36, -8, -44]), R.flesh, { k: 2.4, decal: (cc) => {
      cc.strokeStyle = R.chitin.b; cc.lineWidth = 3.2; cc.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const x = -16 - i * 9; cc.beginPath(); cc.moveTo(x + 3, -60 + i * 4); cc.quadraticCurveTo(x - 3, -46 + i * 2, x + 2, -36 + i * 2.5); cc.stroke(); }
      cc.fillStyle = R.flesh.l; cc.beginPath(); D.ell(cc, -24, -56, 10, 2.4, -0.3); cc.fill();
    } });
    // wings (folded behind the thorax; flare open on shriek / enrage)
    const wa = lerp(-2.55, -1.75, wingO), wl = lerp(66, 84, wingO), op = lerp(0.6, 1, wingO);
    wing(c, -2, -96 - rear * 8, wl, 15, wa - 0.16 + sway * 0.03, op, false, 'rgba(226,200,240,0.5)');
    wing(c, 2, -94 - rear * 8, wl * 0.9, 13, wa + 0.12 + sway * 0.03, op * 0.95, false, 'rgba(226,200,240,0.55)');
    // near legs
    for (const [hx, kx, ky, fx] of [[-8, -30, -26, -24], [4, 26, -28, 34]]) { tube(c, R.chitin, hx, -50, kx, ky - 6, fx, -1, 6, 3.4, 2); tube(c, R.tooth, fx, -3, fx + 2, 0, fx + 4, 2, 3.4, 0.6, 1.3); }
    // far scythe (behind the thorax)
    const A1 = o.armFar;
    scythe(c, D.tintRamp ? { chitin: D.tintRamp(R.chitin, '#000000', 0.22), bone: D.tintRamp(BLADE(R), '#2a1a3a', 0.25), crystal: R.crystal } : R, 0 + A1.sx, -92 - rear * 10 + A1.sy, A1.ex, A1.ey - rear * 10, A1.a, A1.len, { edge: A1.edge, bend: A1.bend });
    // thorax
    rotated(c, 0, -52, -0.08 - rear * 0.22 + sway * 0.02, () => {
      D.solid(c, (cc) => D.rpoly(cc, [-9, 2, -11, -20, -7, -46, 0, -52, 8, -46, 11, -20, 8, 2], [4, 6, 5, 4, 5, 6, 4]), R.chitin, { k: 2.4, decal: (cc) => {
        cc.fillStyle = R.flesh.b; cc.beginPath(); cc.moveTo(4, 0); cc.lineTo(9, -18); cc.lineTo(6, -42); cc.lineTo(2, -40); cc.lineTo(3, -18); cc.closePath(); cc.fill();
        cc.strokeStyle = R.chitin.d; cc.lineWidth = 1.3; for (let i = 0; i < 3; i++) { cc.beginPath(); cc.moveTo(-10, -12 - i * 11); cc.quadraticCurveTo(0, -9 - i * 11, 10, -12 - i * 11); cc.stroke(); }
        cc.fillStyle = R.chitin.l; cc.beginPath(); D.ell(cc, -5, -36, 2, 8, 0.1); cc.fill();
      } });
      // head: triangular, crested, three eyes
      const hy = -58, look = o.look || [1, 0.2];
      for (let i = 0; i < 3; i++) { const a = -2.3 + i * 0.32 - rear * 0.3; tube(c, R.chitin, -2, hy - 6, -2 + Math.cos(a) * 12, hy - 6 + Math.sin(a) * 12, -2 + Math.cos(a - 0.15) * (22 - i * 3), hy - 6 + Math.sin(a - 0.15) * (22 - i * 3), 6, 0.8, 1.6); }
      D.solid(c, (cc) => D.rpoly(cc, [-12, hy - 4, 0, hy - 16, 22, hy - 8, 16, hy + 6, 6, hy + 12], [5, 6, 5, 4, 3]), R.chitin, { k: 2, decal: (cc) => { cc.fillStyle = R.chitin.l; cc.beginPath(); D.ell(cc, 0, hy - 10, 6, 2, -0.3); cc.fill(); } });
      eye(c, 3, hy - 4, 5.2, { R, look, slit: true, brow: -0.5 * (o.angry ?? 1), lid: o.lid || 0 });
      eye(c, 15, hy - 2, 4.4, { R, look, slit: true, brow: -0.5 * (o.angry ?? 1), lid: o.lid || 0 });
      glowEye(c, 9, hy - 12, 2, R.glow, 0.8);
      const mo = o.mouth || 0;
      tube(c, R.tooth, 12, hy + 8, 17 + mo, hy + 11, 14 + mo, hy + 15 + mo * 1.5, 2.6, 0.5, 1.3);
      tube(c, R.tooth, 7, hy + 9, 6 - mo, hy + 13, 9 - mo, hy + 16 + mo * 1.5, 2.6, 0.5, 1.3);
    });
    // near scythe
    const A2 = o.armNear;
    scythe(c, R, 6 + A2.sx, -92 - rear * 10 + A2.sy, A2.ex, A2.ey - rear * 10, A2.a, A2.len, { edge: A2.edge, bend: A2.bend });
  }
  // arm poses: prayer (folded up), wide (spread), strike (swept down/forward)
  const ARM = {
    pray: (far) => ({ sx: far ? -4 : 0, sy: far ? -2 : 0, ex: far ? 22 : 30, ey: far ? -80 : -76, a: -1.95, len: far ? 40 : 44, bend: 10 }),
    wide: (far) => ({ sx: far ? -4 : 0, sy: far ? -2 : 0, ex: far ? 30 : 40, ey: far ? -108 : -102, a: far ? -0.6 : -0.3, len: far ? 46 : 50, bend: 12 }),
    strike: (far) => ({ sx: far ? -4 : 0, sy: far ? -2 : 0, ex: far ? 34 : 44, ey: far ? -70 : -64, a: far ? 0.85 : 0.6, len: far ? 48 : 52, bend: -8 }),
  };
  const mixArm = (a, b, q) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], q); return o; };
  const TAIL = {
    rest: { x0: -50, y0: -30, cx: -96, cy: -6, x1: -104, y1: -40 },
    cock: { x0: -50, y0: -30, cx: -110, cy: -120, x1: -30, y1: -150 },
    snap: { x0: -50, y0: -30, cx: -40, cy: -170, x1: 96, y1: -84 },
  };
  const mixTail = (a, b, q) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], q); return o; };

  ART.register({
    id: 'boss.harrower', cat: 'bosses', name: 'The Harrower', proposal: true,
    role: 'Mantis assassin. Tail-lash along a telegraphed line, blink-strike cross-slash behind you, shriek spiral. At half health she splits into mirror-brood: the clones cast no shadow.',
    box: [-130, -190, 130, 34],
    tint: bossTint,
    variants: ['Base', 'Elite'],
    states: {
      idle: { dur: 1.8, loop: true, dirs: true, dirList: ['right', 'left'], frames: 12 },
      move: { dur: 0.8, loop: true, dirs: true, dirList: ['right', 'left'], frames: 10 },
      lash: { dur: 1.2, loop: false, dirs: true, dirList: ['right', 'left'], frames: 14 },
      slash: { dur: 0.75, loop: false, dirs: true, dirList: ['right', 'left'], frames: 10 },
      spin: { dur: 0.6, loop: true, dirs: true, dirList: ['right', 'left'], frames: 8 },
      blink_out: { dur: 0.45, loop: false, dirs: true, dirList: ['right', 'left'], frames: 7 },
      blink_in: { dur: 0.4, loop: false, dirs: true, dirList: ['right', 'left'], frames: 7 },
      enrage: { dur: 1.3, loop: false, dirs: true, dirList: ['right', 'left'], frames: 14 },
      hurt: { dur: 0.25, loop: false, frames: 4 },
      death: { dur: 1.7, loop: false, frames: 18 },
    },
    draw(c, s) {
      const R0 = K.RAMPS(s), R = s.clone ? SHADE(R0) : R0, p = s.p, t = s.time ?? s.t, d = s.dir === 'left' ? -1 : 1;
      const o = { t, tail: TAIL.rest, armNear: ARM.pray(false), armFar: ARM.pray(true), wing: 0, rear: 0, look: [1, 0.2], angry: 1, mouth: 0 };
      let bx = 0, by = 0, sx = 1, sy = 1, alpha = s.clone ? 0.72 : 1, shadow = !s.clone;
      const sw = Math.sin(t * 1.7);
      o.tail = mixTail(TAIL.rest, { x0: -50, y0: -30, cx: -92, cy: -2 + sw * 6, x1: -100 + sw * 4, y1: -44 + sw * 8 }, 1);
      if (s.state === 'idle') { by = Math.sin(p * TAU) * 1.5; o.armNear = mixArm(ARM.pray(false), ARM.wide(false), 0.12 + 0.08 * Math.sin(p * TAU)); o.mouth = Math.max(0, Math.sin(p * TAU * 2)) * 1.5; o.lid = 0.7 * bump(seg(p, 0.86, 0.95)); }
      else if (s.state === 'move') { by = -Math.abs(Math.sin(p * TAU)) * 3; bx = Math.sin(p * TAU) * 1.5; o.armNear = mixArm(ARM.pray(false), ARM.wide(false), 0.25); }
      else if (s.state === 'lash') {
        const wind = seg(p, 0, 0.45), snap = seg(p, 0.45, 0.58), rec = seg(p, 0.62, 1);
        o.tail = snap > 0 ? mixTail(mixTail(TAIL.cock, TAIL.snap, easeOut(snap)), TAIL.rest, smooth(rec)) : mixTail(o.tail, TAIL.cock, easeOutBack(wind));
        o.tail.glow = wind * (1 - snap);
        o.rear = 0.4 * smooth(wind) * (1 - snap); bx = -6 * wind * (1 - snap) + 8 * bump(snap);
        o.armNear = mixArm(ARM.pray(false), ARM.wide(false), wind * (1 - rec)); o.armFar = mixArm(ARM.pray(true), ARM.wide(true), wind * (1 - rec)); o.mouth = 3 * wind;
      } else if (s.state === 'slash') {
        const wind = seg(p, 0, 0.3), cut = seg(p, 0.3, 0.48), rec = seg(p, 0.55, 1);
        const pose = cut > 0 ? mixArm(ARM.wide(false), ARM.strike(false), easeOut(cut)) : mixArm(ARM.pray(false), ARM.wide(false), easeOutBack(wind));
        const poseF = cut > 0 ? mixArm(ARM.wide(true), ARM.strike(true), easeOut(cut)) : mixArm(ARM.pray(true), ARM.wide(true), easeOutBack(wind));
        o.armNear = rec > 0 ? mixArm(pose, ARM.pray(false), smooth(rec)) : pose; o.armFar = rec > 0 ? mixArm(poseF, ARM.pray(true), smooth(rec)) : poseF;
        o.armNear.edge = o.armFar.edge = wind * (1 - rec); o.rear = 0.3 * wind * (1 - cut); bx = 10 * easeOut(cut) * (1 - rec); o.mouth = 3 * wind;
        if (cut > 0 && cut < 1) { // the X of the cross-slash
          c.save(); c.globalAlpha *= 1 - cut; c.lineCap = 'round';
          for (const [a0, a1, yy] of [[-0.9, 0.5, -70], [0.9, -0.5, -70]]) { c.beginPath(); c.ellipse(bx * d + 30 * d, yy, 70, 26, 0, a0 * d + (d < 0 ? PI : 0), a1 * d + (d < 0 ? PI : 0), d < 0); c.lineWidth = 9 * (1 - cut); c.strokeStyle = D.rgba(R.crystal.l, 0.75); c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,240,250,0.9)'; c.stroke(); }
          c.restore();
        }
      } else if (s.state === 'spin') {
        o.wing = 1; o.rear = 0.6 + 0.08 * Math.sin(t * 30); o.mouth = 4; o.armNear = ARM.wide(false); o.armFar = ARM.wide(true); o.armNear.edge = o.armFar.edge = 0.6;
        bx = Math.sin(t * 60) * 1.2; o.look = [0.2, -0.6];
        D.glow(c, 0, -110, 70, R.crystal.rgb, 0.35 + 0.15 * Math.sin(t * 20));
        for (let i = 0; i < 3; i++) { const q = (t * 2 + i / 3) % 1; c.save(); c.globalAlpha *= 0.7 * (1 - q); c.beginPath(); D.ell(c, 0, -110, 20 + q * 90, 10 + q * 45); c.lineWidth = 3 * (1 - q) + 0.5; c.strokeStyle = R.crystal.l; c.stroke(); c.restore(); }
      } else if (s.state === 'blink_out' || s.state === 'blink_in') {
        const q = s.state === 'blink_out' ? easeIn(p) : 1 - easeOut(p);
        alpha *= 1 - q; sx = 1 - 0.6 * q; sy = 1 + 0.25 * q; shadow = shadow && q < 0.7;
        for (let i = 0; i < 9; i++) { const a = hash(i * 3.1) * TAU, rr = 20 + 70 * q * hash(i * 7.3); puff(c, Math.cos(a) * rr, -70 + Math.sin(a) * rr * 0.7 - q * 20, 6 + 8 * q, 0.7 * Math.sin(q * PI), { b: '#2a1838', l: '#4a2c5a' }); }
        D.glow(c, 0, -80, 80, R.crystal.rgb, 0.4 * Math.sin(q * PI));
      } else if (s.state === 'enrage') {
        const up = seg(p, 0, 0.3), hold = seg(p, 0.3, 0.8);
        o.wing = easeOutBack(up); o.rear = 0.7 * easeOutBack(up) * (1 - seg(p, 0.85, 1)); o.mouth = 5 * up; o.look = [0.2, -0.7];
        o.armNear = mixArm(ARM.pray(false), ARM.wide(false), easeOutBack(up)); o.armFar = mixArm(ARM.pray(true), ARM.wide(true), easeOutBack(up)); o.armNear.edge = o.armFar.edge = up;
        bx = Math.sin(t * 70) * 1.5 * hold * (1 - hold);
        if (hold > 0) for (let i = 0; i < 3; i++) { const q = (hold * 2.5 + i / 3) % 1; c.save(); c.globalAlpha *= 0.8 * (1 - q); c.beginPath(); D.ell(c, 0, -110, 30 + q * 120, 14 + q * 60); c.lineWidth = 4 * (1 - q) + 0.5; c.strokeStyle = R.crystal.l; c.stroke(); c.restore(); }
      } else if (s.state === 'hurt') { const w = wobble(s.t, 3, 8); sx = 1 + 0.05 * w; sy = 1 - 0.05 * w; o.lid = 0.6; o.angry = 0.4; }
      else if (s.state === 'death') {
        const buck = seg(p, 0, 0.25), fall = easeIn(seg(p, 0.2, 0.5)), pop = seg(p, 0.5, 0.75), out = 1 - seg(p, 0.85, 1);
        if (pop < 0.15) {
          o.rear = 0.6 * buck * (1 - fall); o.wing = buck; o.mouth = 5 * buck; o.lid = fall;
          o.armNear = mixArm(ARM.wide(false), ARM.strike(false), fall); o.armFar = mixArm(ARM.wide(true), ARM.strike(true), fall);
          c.save(); c.globalAlpha *= out;
          D.shadow(c, 0, 2, 54, 12, 0.34);
          c.save(); c.translate(0, 0); c.rotate(-d * fall * 1.2); c.translate(-d * fall * 10, fall * 10);
          mirrored(c, d < 0, () => harrowerBody(c, R, o));
          c.restore(); c.restore();
        }
        if (pop > 0) {
          const fake = { p: pop, t: pop * 1.2, state: 'death' };
          gooDeath(c, fake, { y: -40, size: 46, seed: 91, R, gibs: 12, drops: 16, gibRamps: [R.chitin, R.flesh, R.bone, R.chitin], shardRamp: R.bone, body: () => {} });
        }
        return;
      }
      if (shadow) D.shadow(c, bx * d * 0.4, 2, 56, 13, 0.34);
      c.save(); c.globalAlpha *= alpha; c.translate(bx * d, by); c.scale(sx, sy);
      mirrored(c, d < 0, () => harrowerBody(c, R, o));
      c.restore();
      if (s.clone) { c.save(); c.globalAlpha *= 0.35 + 0.15 * Math.sin(t * 8); D.glow(c, 0, -80, 70, '150,90,200', 0.5); c.restore(); }
    },
  });

  /* ================================================================
     THE CRUCIBLE — a hive beetle that nested in the foundry's furnace
     and grew a shell of slag. Bull-rushes into walls (stunned: hit it
     then), lobs slag mortars from its chimneys, slams out rings with a
     gap, breathes a sweeping stream from its furnace maw. At half
     health the armor bursts off and it speeds up.
     (Asterius's charge, Polyphemus's boulders, Gatling Gull's rockets,
     the Dragun's breath.)
     ================================================================ */
  const crack = (c, pts, M, glow, w = 2.2) => {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) (i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1])); };
    path(); c.lineWidth = w + 2.4; c.strokeStyle = M.dd; c.stroke();
    path(); c.lineWidth = w; c.strokeStyle = D.mix(M.d, M.b, glow); c.stroke();
    path(); c.lineWidth = Math.max(0.6, w * 0.4); c.strokeStyle = D.mix(M.b, M.core, glow); c.stroke();
    c.restore();
  };
  function crucibleBody(c, R, o = {}) {
    const t = o.t || 0, M = R.molten, S = R.slag, heat = o.heat ?? 0.5, p2 = o.p2, look = o.look || 0;
    const step = o.step || 0, maw = o.maw || 0, low = o.low || 0;
    // legs: three per side, splayed; alternate stomp
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
      const lift = Math.max(0, Math.sin(step * TAU + i * 2.1 + (sd > 0 ? PI : 0))) * 7;
      const hx = sd * (52 + i * 14), hy = -40 + i * 6, kx = sd * (84 + i * 12), ky = -52 + i * 10, fx = sd * (90 + i * 8), fy = -2 + i * 5 - lift;
      tube(c, i === 0 ? D.tintRamp(S, '#000000', 0.2) : S, hx, hy, kx, ky - 4, fx, fy, 15 - i, 10 - i, 2.2);
      D.solid(c, (cc) => D.circ(cc, kx * 0.98, ky - 2, 6.5 - i * 0.5), R.flesh, { k: 1.4, lw: 1.8 });
      for (let k = -1; k <= 1; k++) tube(c, R.bone, fx + k * 4, fy - 2, fx + k * 6, fy + 2, fx + k * 7 + sd * 2, fy + 5, 4, 0.8, 1.4);
    }
    // underbelly flesh
    D.solid(c, (cc) => D.ell(cc, 0, -34, 70, 20), R.flesh, { k: 2.6, decal: (cc) => { if (heat > 0.6) D.glow(cc, 0, -30, 60, M.rgb, (heat - 0.6) * 1.5); } });
    // chimneys (behind the shell top)
    for (const sd of [-1, 1]) {
      const cx = sd * 44, top = p2 ? -150 : -176, fire = o.fire || 0;
      D.solid(c, (cc) => D.rpoly(cc, [cx - 12, -120, cx - 10, top, cx + 10, top - 2, cx + 12, -120], [3, 4, 4, 3]), S, { k: 2.4, decal: (cc) => { cc.fillStyle = S.l; cc.fillRect(cx - 7, top + 4, 3, -top - 128); } });
      D.solid(c, (cc) => D.rr(cc, cx - 14, top - 6, 28, 10, 3), D.tintRamp(S, '#ffffff', 0.08), { k: 1.6, lw: 2 });
      D.fill(c, (cc) => D.ell(cc, cx, top - 2, 9, 3), M.dd);
      D.fill(c, (cc) => D.ell(cc, cx, top - 1.5, 7, 2.2), D.mix(M.d, M.core, fire));
      if (p2) for (let k = 0; k < 3; k++) D.flat(c, (cc) => { const x = cx - 10 + k * 8; cc.moveTo(x, top - 1); cc.lineTo(x + 4, top - 8 - (k % 2) * 4); cc.lineTo(x + 8, top - 1); cc.closePath(); }, S.b, { lw: 1.4 });
      D.glow(c, cx, top - 4, 20 + 30 * fire, M.rgb, 0.25 + fire);
    }
    // the shell: a domed carapace of slag plates, molten seams between
    const shell = (cc) => D.blobPath(cc, [-104, -46, -96, -96, -64, -134, -18, -150, 18, -150, 64, -134, 96, -96, 104, -46, 70, -40, 0, -50, -70, -40]);
    if (!p2) {
      D.solid(c, shell, S, { k: 4, h: 1.6, decal: (cc) => {
        D.glow(cc, 0, -100, 110, M.rgb, 0.12 + heat * 0.2);
        // plate highlights (upper-left facets)
        cc.fillStyle = S.l; for (const [x, y, rx, ry, r] of [[-56, -118, 20, 6, -0.5], [-8, -138, 22, 5, -0.1], [-82, -80, 7, 16, 0.3]]) { cc.beginPath(); D.ell(cc, x, y, rx, ry, r); cc.fill(); }
        cc.fillStyle = S.ll; cc.beginPath(); D.ell(cc, -60, -121, 9, 2.4, -0.5); cc.fill();
      } });
      const g = heat;
      crack(c, [-88, -52, -74, -76, -78, -104, -60, -126], M, g);
      crack(c, [-40, -52, -34, -84, -42, -112, -24, -146], M, g);
      crack(c, [40, -52, 34, -84, 42, -112, 24, -146], M, g);
      crack(c, [88, -52, 74, -76, 78, -104, 60, -126], M, g);
      crack(c, [-74, -76, -36, -84], M, g, 1.8); crack(c, [74, -76, 36, -84], M, g, 1.8); crack(c, [-42, -112, 42, -112], M, g, 1.8);
      // rivet-like nodules of cooled slag
      for (const [x, y] of [[-60, -96], [60, -96], [0, -128], [-20, -70], [20, -70]]) D.solid(c, (cc) => D.circ(cc, x, y, 4), S, { k: 1, lw: 1.5 });
    } else {
      // armor shed: molten flesh core showing, a few plates still clinging
      // ember-red, not magenta: the pink enemy rounds must stay readable over its body
      const EMBER = { dd: '#2e0f0c', d: '#5e1c14', b: '#8f2e1a', l: '#c4512a', ll: '#ffa060' };
      D.solid(c, shell, EMBER, { k: 4, h: 1.6, decal: (cc) => {
        D.glow(cc, 0, -96, 120, M.rgb, 0.35 + 0.12 * Math.sin(t * 6));
        cc.strokeStyle = D.rgba(M.core, 0.6); cc.lineWidth = 2; cc.lineCap = 'round';
        for (let i = 0; i < 6; i++) { const x = -70 + i * 28; cc.beginPath(); cc.moveTo(x, -50); cc.quadraticCurveTo(x + 10 * Math.sin(t * 3 + i), -96, x * 0.4, -144); cc.stroke(); }
        cc.fillStyle = EMBER.l; cc.beginPath(); D.ell(cc, -50, -116, 18, 6, -0.5); cc.fill();
      } });
      for (const [pts, r] of [[[-100, -50, -92, -96, -66, -100, -70, -54], 6], [[66, -132, 20, -148, 28, -120, 60, -112], 6], [[70, -46, 98, -52, 94, -84, 74, -80], 6]]) D.solid(c, (cc) => D.rpoly(cc, pts, r), S, { k: 2.6 });
      crack(c, [-92, -70, -72, -80], M, 1, 1.6); crack(c, [40, -136, 54, -122], M, 1, 1.6);
    }
    // head: a heavy wedge brow, horns, acid eyes, furnace maw
    const hx = look * 10, hy = -52 + low * 14;
    for (const sd of [-1, 1]) { // horns
      const bx = hx + sd * 34, by = hy - 18;
      tube(c, R.bone, bx, by, bx + sd * 46, by - 10 - low * 6, bx + sd * 62, by - 60 + low * 26, 18, 3, 2.2);
      D.stroke(c, (cc) => { cc.moveTo(bx + sd * 10, by - 6); cc.quadraticCurveTo(bx + sd * 40, by - 14, bx + sd * 52, by - 44 + low * 20); }, D.rgba(R.bone.dd, 0.5), 1.4);
    }
    D.solid(c, (cc) => D.rpoly(cc, [hx - 56, hy - 4, hx - 44, hy - 34, hx, hy - 42, hx + 44, hy - 34, hx + 56, hy - 4, hx + 36, hy + 22, hx - 36, hy + 22], [10, 12, 12, 12, 10, 10, 10]), S, { k: 3, h: 1.4, decal: (cc) => {
      cc.fillStyle = S.l; cc.beginPath(); D.ell(cc, hx - 22, hy - 32, 16, 3.5, -0.15); cc.fill();
    } });
    crack(c, [hx - 50, hy - 6, hx - 40, hy - 20], M, heat, 1.6); crack(c, [hx + 50, hy - 6, hx + 40, hy - 20], M, heat, 1.6);
    const ang = o.angry ?? 1;
    eye(c, hx - 24, hy - 20, 7, { R, look: [look, 0.4], brow: 0.55 * ang, lid: o.lid || 0, lidCol: S.b });
    eye(c, hx + 24, hy - 20, 7, { R, look: [look, 0.4], brow: -0.55 * ang, lid: o.lid || 0, lidCol: S.b });
    // furnace maw: an iron grille of teeth over a molten throat; the jaw drops to breathe
    const mw = 30, mh = 13 + maw * 12, my = hy + 6;
    D.glow(c, hx, my + 4, 40 + maw * 40, M.rgb, 0.35 + heat * 0.3 + maw * 0.6);
    D.flat(c, (cc) => D.rr(cc, hx - mw, my - 6, mw * 2, mh + 6, 6), M.dd, { lw: 2.2 });
    D.fill(c, (cc) => D.rr(cc, hx - mw + 4, my - 2, mw * 2 - 8, mh - 2, 4), D.mix(M.d, M.b, 0.3 + heat * 0.5 + maw * 0.4));
    D.fill(c, (cc) => D.ell(cc, hx, my + mh * 0.45, mw * 0.55, mh * 0.28 + 1), D.mix(M.b, M.core, maw * 0.8 + heat * 0.2));
    for (let i = 0; i < 6; i++) { // grille teeth top and bottom
      const x = hx - mw + 6 + i * ((mw * 2 - 12) / 5);
      D.flat(c, (cc) => { cc.moveTo(x - 4, my - 5); cc.lineTo(x + 4, my - 5); cc.lineTo(x, my + 3); cc.closePath(); }, R.bone.b, { lw: 1.2 });
      D.flat(c, (cc) => { cc.moveTo(x - 3.5, my + mh); cc.lineTo(x + 3.5, my + mh); cc.lineTo(x, my + mh - 6); cc.closePath(); }, R.bone.d, { lw: 1.2 });
    }
  }
  ART.register({
    id: 'boss.crucible', cat: 'bosses', name: 'The Crucible', proposal: true,
    role: 'Slag-armored furnace beetle. Bull-rushes along a marked lane and slams into the wall (stunned: punish it), lobs slag mortars, slams rings with a gap, breathes a sweeping stream. At half health its armor bursts off.',
    box: [-160, -200, 160, 40],
    tint: bossTint,
    variants: ['Base', 'Elite'],
    states: {
      idle: { dur: 2.0, loop: true, frames: 12 },
      move: { dur: 1.0, loop: true, frames: 10 },
      wind: { dur: 0.9, loop: false, frames: 10 },
      charge: { dur: 0.36, loop: true, frames: 6 },
      stun: { dur: 1.0, loop: true, frames: 10 },
      slam: { dur: 1.2, loop: false, frames: 14 },
      mortar: { dur: 1.0, loop: false, frames: 12 },
      breath: { dur: 0.5, loop: true, frames: 6 },
      enrage: { dur: 1.5, loop: false, frames: 16 },
      hurt: { dur: 0.25, loop: false, frames: 4 },
      death: { dur: 2.0, loop: false, frames: 20 },
    },
    draw(c, s) {
      const R = K.RAMPS(s), p = s.p, t = s.time ?? s.t;
      const o = { t, heat: 0.45 + 0.1 * Math.sin(t * 2.5), p2: !!s.p2, look: s.look ?? 0, step: 0, maw: 0, low: 0, fire: 0, angry: 1 };
      let bx = 0, by = 0, sx = 1, sy = 1, rot = 0;
      if (o.p2) o.heat = 0.8 + 0.15 * Math.sin(t * 5);
      // smoke from the chimneys, always
      const smoke = (k = 1) => { for (let i = 0; i < 6; i++) { const q = (t * 0.45 + i / 6) % 1, sd = i % 2 ? 1 : -1; puff(c, sd * 46 + Math.sin(q * 5 + i) * 8 + q * sd * 10, (o.p2 ? -156 : -182) - q * 60, 5 + q * 12, 0.55 * (1 - q) * k, { b: '#3e3840', l: '#5a5360' }); } };
      if (s.state === 'death') {
        const cool = seg(p, 0, 0.55), boom = seg(p, 0.45, 0.8), out = 1 - seg(p, 0.85, 1);
        o.heat = 0.9 * (1 - cool) + 0.9 * bump(seg(p, 0.4, 0.55)); o.lid = cool; o.angry = 0.3; o.low = cool; o.p2 = true;
        D.shadow(c, 0, 4, 120, 28, 0.34 * out);
        c.save(); c.globalAlpha *= out; c.translate(Math.sin(t * 50) * 3 * cool * (1 - boom), 10 * easeIn(cool)); c.scale(1 + 0.04 * cool, 1 - 0.12 * easeIn(cool));
        crucibleBody(c, R, o); c.restore();
        if (boom > 0 && boom < 1) { [[-60, -100], [50, -120], [0, -70], [-20, -140], [70, -60]].forEach(([x, y], i) => BK.explosion(c, x, y, clamp((boom - i * 0.06) * 1.6), 34 + i * 4, i * 3 + 1)); BK.debris(c, 0, -90, 14, boom, 7, R.slag, 180); }
        return;
      }
      if (s.state === 'idle') { by = Math.sin(p * TAU) * 1.5; sy = 1 + 0.015 * Math.sin(p * TAU); sx = 2 - sy; o.look *= 1; o.lid = 0.7 * bump(seg(p, 0.9, 0.97)); smoke(); }
      else if (s.state === 'move') { o.step = p; by = -Math.abs(Math.sin(p * TAU * 2)) * 3; rot = Math.sin(p * TAU) * 0.02; smoke(); }
      else if (s.state === 'wind') {
        o.low = easeOutBack(seg(p, 0, 0.4)); o.step = p * 3; by = 3 * o.low; o.heat = 0.6 + 0.4 * p; sy = 1 - 0.05 * o.low; sx = 2 - sy;
        for (let i = 0; i < 4; i++) { const q = (p * 3 + i / 4) % 1, sd = i % 2 ? 1 : -1; puff(c, sd * (90 + q * 30), -4 - q * 14, 6 + q * 8, 0.7 * (1 - q), { b: '#6a6068', l: '#8a8088' }); }
        smoke(1.5);
      } else if (s.state === 'charge') { o.low = 1; o.step = p * 2; by = 12 - Math.abs(Math.sin(p * TAU)) * 5; o.heat = 1; o.angry = 1; K.speedLines(c, 0, -80, s.vx ?? 0, s.vy ?? 1, 5, 40, 0.8); smoke(2); }
      else if (s.state === 'stun') {
        o.low = 0.6; o.lid = 0.55; o.angry = -0.2; o.heat = 0.9 + 0.1 * Math.sin(t * 10); o.maw = 0.5; rot = Math.sin(t * 3) * 0.04; by = 6;
        for (let i = 0; i < 4; i++) { const a = t * 4 + (i * TAU) / 4; D.star(c, Math.cos(a) * 46, -150 + Math.sin(a) * 12, 6, P.hazard.l, 4, 0.35, a); }
      } else if (s.state === 'slam') {
        const up = seg(p, 0, 0.42), down = seg(p, 0.42, 0.5), rec = seg(p, 0.55, 1);
        by = -34 * easeOutBack(up) * (1 - easeIn(down)) + 6 * bump(seg(p, 0.48, 0.62)); sy = 1 + 0.06 * up * (1 - down) - 0.12 * bump(seg(p, 0.48, 0.62)); sx = 2 - sy;
        o.step = up * 0.5; o.heat = 0.5 + 0.5 * up * (1 - rec); o.maw = 0.4 * up * (1 - down); o.angry = 1;
        if (p < 0.46) floorRing(c, 0, 4, 130, 34, seg(p, 0.05, 0.2), P.enemyShot.rgb, t);
        const dq = seg(p, 0.48, 0.9); if (dq > 0 && dq < 1) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; puff(c, Math.cos(a) * (60 + 70 * easeOut(dq)), Math.sin(a) * (16 + 20 * easeOut(dq)), 8 + 8 * dq, 0.8 * (1 - dq), { b: '#5a5258', l: '#7a7278' }); }
        smoke();
      } else if (s.state === 'mortar') {
        const load = seg(p, 0, 0.4), shot = seg(p, 0.4, 0.62);
        o.fire = bump(seg(p, 0.3, 0.75)); sy = 1 - 0.05 * load * (1 - shot) + 0.04 * bump(shot); sx = 2 - sy; by = 3 * load * (1 - shot); o.heat = 0.6 + 0.4 * load;
        if (shot > 0 && shot < 1) for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) puff(c, sd * 46 + (hash(i + sd) - 0.5) * 20, -178 - shot * 40 - i * 8, 8 + shot * 10, 0.8 * (1 - shot), { b: '#4e4650', l: '#6e6670' });
        smoke(0.6);
      } else if (s.state === 'breath') { o.maw = 1; o.heat = 1; o.low = 0.3; by = 2 + Math.sin(t * 40) * 1; o.angry = 1; smoke(1.4); }
      else if (s.state === 'enrage') {
        const swell = seg(p, 0, 0.35), burst = seg(p, 0.35, 0.5), roar = seg(p, 0.5, 1);
        o.p2 = burst > 0; o.heat = 0.6 + 0.4 * swell; o.maw = roar > 0 ? bump(roar) : 0.3 * swell; o.angry = 1;
        sx = 1 + 0.06 * swell * (1 - burst); sy = sx; bx = Math.sin(t * 60) * 3 * swell * (1 - burst);
        if (burst > 0 && burst < 1) { BK.debris(c, 0, -100, 16, burst * 0.9 + 0.05, 3, R.slag, 260); D.glow(c, 0, -100, 200, R.molten.rgb, 1 - burst); }
        smoke(1.5);
      } else if (s.state === 'hurt') { const w = wobble(s.t, 3, 8); sx = 1 + 0.04 * w; sy = 1 - 0.04 * w; o.lid = 0.5; }
      D.shadow(c, 0, 4, 118, 28, 0.34);
      c.save(); c.translate(bx, by); c.rotate(rot); c.scale(sx, sy); crucibleBody(c, R, o); c.restore();
    },
  });

  // a lobbed slag glob in flight (game draws it at the shot's height) and the burning slag it leaves
  K.slagGlob = function (c, x, y, r, t) {
    const M = K.MOLTEN, S = K.SLAG;
    D.glow(c, x, y, r * 3, M.rgb, 0.7);
    D.solid(c, (cc) => D.radialBlob(cc, x, y, r, r * 0.9, 7, (i) => 0.82 + 0.25 * hash(i * 3.1 + Math.floor(t * 8))), S, { k: r * 0.3, lw: 1.8 });
    D.fill(c, (cc) => D.radialBlob(cc, x + r * 0.1, y + r * 0.15, r * 0.62, r * 0.5, 6, (i) => 0.8 + 0.3 * hash(i * 2.1)), M.b);
    D.fill(c, (cc) => D.circ(cc, x + r * 0.05, y + r * 0.1, r * 0.28), M.core);
  };
  K.slagPool = function (c, x, y, R, life, t) {
    // life 0..1 (1 = fresh). Molten pool that cools to a crust and fades.
    const M = K.MOLTEN, S = K.SLAG, heat = clamp(life * 1.4), a = clamp(life * 4);
    c.save(); c.globalAlpha *= a;
    D.glow(c, x, y, R * 1.8, M.rgb, 0.45 * heat);
    D.flat(c, (cc) => D.radialBlob(cc, x, y, R, R * 0.42, 12, (i) => 0.82 + 0.22 * hash(i * 1.7 + x)), S.d, { lw: 1.6 });
    D.fill(c, (cc) => D.radialBlob(cc, x, y - 1, R * 0.8, R * 0.32, 10, (i) => 0.85 + 0.2 * hash(i * 2.9 + y)), D.mix(S.b, M.b, heat));
    D.fill(c, (cc) => D.radialBlob(cc, x - R * 0.1, y - 2, R * 0.45, R * 0.15, 8, (i) => 0.8 + 0.3 * Math.sin(t * 4 + i)), D.mix(S.l, M.core, heat));
    for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3 + x * 0.01) % 1; if (heat < 0.3) break; c.beginPath(); D.circ(c, x + (hash(i + x) - 0.5) * R, y - q * 10, 1.6 * (1 - q) + 0.4); c.fillStyle = D.rgba(M.core, heat * (1 - q)); c.fill(); }
    c.restore();
  };

  K.bosses.push(
    { id: 'harrower', art: 'boss.harrower', states: ['idle', 'move', 'lash', 'slash', 'spin', 'blink_out', 'blink_in', 'enrage', 'hurt', 'death'] },
    { id: 'harrower_clone', art: 'boss.harrower', label: 'mirror-brood', states: ['idle', 'lash'], extra: () => ({ clone: true }) },
    { id: 'crucible', art: 'boss.crucible', states: ['idle', 'move', 'wind', 'charge', 'stun', 'slam', 'mortar', 'breath', 'enrage', 'hurt', 'death'] },
    { id: 'crucible_p2', art: 'boss.crucible', label: 'armor shed', states: ['idle', 'breath'], extra: () => ({ p2: true }) },
  );
  void glowEye; void lerp;
})();
