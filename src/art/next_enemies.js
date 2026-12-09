/* =====================================================================
   NEXT ENEMY ART — the five newer hive aliens (they join the run from floor 2).
   Same family as the roster: magenta flesh, violet chitin, acid eyes,
   tooth spikes, P.ink outlines, D.solid cel shading, goo deaths.
   Each has an ELITE recolor (variant 1) like every other alien.

   enemy.phalanx  shield bruiser   s.aim = facing angle (rad), s.blockAt = time of a blocked hit
   enemy.prismid  crystal beam turret   s.aim = beam angle, s.charge 0..1
   enemy.shroud   floating jelly that shields an ally   s.link 0..1 (tether active)
   enemy.tumbler  rolling pill-bug   s.dir left|right, s.roll = roll angle
   enemy.psion    teleporting caster   s.sigil 0..1 (sigil charge)
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, K = ART.NEXT;
  const PI = Math.PI, TAU = PI * 2;
  const { RAMPS, eye, eyes2, glowEye, tube, teeth, limb, shot, speedLines, puff, gooDeath, reg, ST, hurtSq, mirrored, rotated, withLight, floorRing } = K;

  /* ================================================================
     1. PHALANX — a squat beetle that carries a tower shield of grown
        chitin. Shots from the front glance off; flank it or bait the
        bash. (Hades' shielded brutes, Gungeon's Gun Nut.)
     ================================================================ */
  const shieldPath = (cc) => D.rpoly(cc, [-21, -44, 0, -49, 21, -44, 25, -19, 16, -1, 0, 6, -16, -1, -25, -19], [7, 9, 7, 8, 8, 6, 8, 8]);
  function phShield(c, Rm, o = {}) {
    const back = o.back, glow = o.glow || 0, fl = o.flash || 0;
    if (back) {
      D.solid(c, shieldPath, { d: Rm.chitin.dd, b: Rm.chitin.d, l: Rm.chitin.b }, { k: 2.2, decal: (cc) => {
        cc.fillStyle = Rm.flesh.d; cc.beginPath(); D.rr(cc, -15, -32, 30, 6, 3); cc.fill(); cc.beginPath(); D.rr(cc, -13, -16, 26, 6, 3); cc.fill();
        cc.fillStyle = Rm.flesh.b; cc.beginPath(); D.rr(cc, -15, -32, 30, 2, 1); cc.fill();
      } });
      return;
    }
    // rim spikes first (their roots hide under the rim)
    for (const [x, y, a] of [[-13, -44, -2.15], [0, -48, -PI / 2], [13, -44, -0.99]]) tube(c, Rm.tooth, x, y, x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a + 0.12) * 9, y + Math.sin(a + 0.12) * 9, 5.5, 0.6, 1.6);
    const tint = (r) => (fl > 0 ? D.tintRamp(r, '#ffffff', 0.55 * fl) : r);
    // chitin frame
    D.solid(c, shieldPath, tint(Rm.chitin), { k: 3.2, h: 1.4, decal: (cc) => {
      cc.strokeStyle = Rm.chitin.l; cc.lineWidth = 1.8; cc.lineCap = 'round';
      cc.beginPath(); cc.moveTo(-16, -42); cc.quadraticCurveTo(0, -47, 16, -42); cc.stroke();
    } });
    // membrane hide stretched over the frame, laced with sinew
    const inset = (cc) => { cc.save(); cc.translate(0, -21); cc.scale(0.74, 0.72); cc.translate(0, 21); shieldPath(cc); cc.restore(); };
    D.solid(c, inset, tint(Rm.mem), { k: 2.4, h: 1, lw: 1.7, decal: (cc) => {
      cc.lineCap = 'round'; cc.strokeStyle = D.rgba(Rm.mem.dd, 0.55); cc.lineWidth = 1.1;
      for (const [x0, y0, x1, y1] of [[-14, -36, -7, -20], [14, -36, 7, -20], [-15, -14, -7, -11], [15, -14, 7, -11], [0, -38, 0, -21], [-6, -2, -3, -8], [6, -2, 3, -8]]) { cc.beginPath(); cc.moveTo(x0, y0); cc.lineTo(x1, y1); cc.stroke(); }
      cc.fillStyle = D.rgba(Rm.mem.ll, 0.55); cc.beginPath(); D.ell(cc, -9, -32, 4, 1.6, -0.6); cc.fill();
    } });
    // sinew lacing through the frame
    for (const [x, y] of [[-19, -36], [19, -36], [-21, -14], [21, -14], [0, -3]]) { c.beginPath(); D.circ(c, x, y, 2); c.fillStyle = Rm.flesh.b; c.fill(); c.lineWidth = 1.1; c.strokeStyle = P.ink; c.stroke(); }
    // the emblem: a sealed eye in a flesh socket that opens before a bash
    D.solid(c, (cc) => D.ell(cc, 0, -20, 8.6, 6.4), { d: Rm.flesh.dd, b: Rm.flesh.d, l: Rm.flesh.b }, { k: 1.4, h: 0.6, lw: 1.7 });
    glowEye(c, 0, -20, 4.8, Rm.glow, 0.35 + 0.65 * glow, 0.7 - 0.6 * glow);
    if (fl > 0) D.glow(c, 0, -22, 40, '255,255,255', 0.5 * fl);
  }
  function phBody(c, Rm, o = {}) {
    const a = o.aim, fx = Math.cos(a), fy = Math.sin(a), walk = o.walk || 0, back = fy < -0.35;
    // legs: two pairs, alternating step
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 ? 1 : -1, row = i < 2 ? -1 : 1, lift = Math.max(0, Math.sin(walk * TAU + i * PI * 0.5 + (i > 1 ? PI : 0))) * 4;
      const x0 = sx * 15, y0 = -14 + row * 2, x1 = sx * (25 + row * 2), y1 = -3 - lift;
      tube(c, Rm.chitin, x0, y0, x0 + sx * 9, y0 - 7, x1, y1, 6, 3.4, 1.8);
      tube(c, Rm.tooth, x1, y1 - 1, x1 + sx * 1.5, y1 + 2, x1 + sx * 1, y1 + 4.5 - (lift ? 0 : 0), 3.4, 0.6, 1.3);
    }
    // belly + shell
    D.solid(c, (cc) => D.ell(cc, 0, -15, 21, 11), Rm.flesh, { k: 2 });
    D.solid(c, (cc) => D.blobPath(cc, [-25, -17, -21, -33, -8, -42, 8, -42, 21, -33, 25, -17, 13, -11, -13, -11]), Rm.chitin, { k: 2.8, h: 1.2, decal: (cc) => {
      cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.5; cc.lineCap = 'round';
      cc.beginPath(); cc.moveTo(-23, -27); cc.quadraticCurveTo(0, -21, 23, -27); cc.stroke();
      cc.beginPath(); cc.moveTo(0, -42); cc.lineTo(0, -22); cc.stroke();
      cc.strokeStyle = Rm.chitin.l; cc.lineWidth = 1.6;
      cc.beginPath(); cc.moveTo(-16, -36); cc.quadraticCurveTo(-8, -40, -3, -40); cc.stroke();
    } });
    D.stroke(c, (cc) => { cc.moveTo(-23, -27); cc.quadraticCurveTo(0, -21, 23, -27); }, P.ink, 1.3);
    // back spines
    for (let i = 0; i < 3; i++) { const x = -10 + i * 10, y = -41 - (i === 1 ? 2 : 0); tube(c, Rm.tooth, x, y + 2, x - 1, y - 3, x - 3 + i * 2, y - 7, 4, 0.5, 1.3); }
    if (back) return;
    // head: a hooded wedge that leans toward the shield, eyes peek over it
    const hx = fx * 7, hy = -44 + fy * 2;
    D.solid(c, (cc) => D.rpoly(cc, [hx - 13, hy + 6, hx - 11, hy - 6, hx, hy - 10, hx + 11, hy - 6, hx + 13, hy + 6, hx, hy + 9], [4, 5, 5, 5, 4, 5]), Rm.chitin, { k: 2, decal: (cc) => { cc.fillStyle = Rm.chitin.l; cc.beginPath(); D.ell(cc, hx - 4, hy - 6, 4, 1.4, -0.2); cc.fill(); } });
    eyes2(c, hx + fx * 2, hy, 5.2, 3.6, { R: Rm, look: [fx, Math.max(0, fy) * 0.6], angry: o.angry ?? 0.55 });
    const mo = o.mand || 0;
    tube(c, Rm.tooth, hx - 5, hy + 7, hx - 8, hy + 10 + mo, hx - 4, hy + 13 + mo, 2.6, 0.5, 1.4);
    tube(c, Rm.tooth, hx + 5, hy + 7, hx + 8, hy + 10 + mo, hx + 4, hy + 13 + mo, 2.6, 0.5, 1.4);
  }
  function phArm(c, Rm, sx, sy, a) {
    const side = Math.cos(a) >= 0 ? 1 : -1, x0 = side * 14, y0 = -26;
    const hx = sx - Math.cos(a) * 4, hy = sy - 22;
    limb(c, x0, y0, (x0 + hx) / 2 + side * 4, (y0 + hy) / 2 + 4, hx, hy, 8, 7, Rm.chitin, Rm.flesh, 1.9);
  }
  // shield placement around the body for a facing angle
  function shieldAt(a, lift = 0, pull = 0) {
    const R = 19 - pull;
    return { x: Math.cos(a) * R, y: Math.sin(a) * 11 + 4 - lift, wf: 0.4 + 0.6 * Math.abs(Math.sin(a)), tilt: Math.cos(a) * 0.1, back: Math.sin(a) < -0.3 };
  }
  function drawShieldAt(c, Rm, S, o) {
    c.save(); c.translate(S.x, S.y); c.rotate(S.tilt); c.scale(S.wf, 1);
    phShield(c, Rm, Object.assign({ back: S.back }, o));
    c.restore();
  }
  function phalanx(c, s, Rm, o = {}) {
    const a = o.aim, S = shieldAt(a, o.lift || 0, o.pull || 0);
    const body = () => { c.save(); c.translate(o.bx || 0, o.by || 0); c.scale(o.sx || 1, o.sy || 1); phBody(c, Rm, o); c.restore(); };
    if (S.back) { drawShieldAt(c, Rm, S, o); body(); }
    else { body(); phArm(c, Rm, S.x, S.y, a); drawShieldAt(c, Rm, S, o); }
  }
  reg({
    id: 'phalanx', name: 'Phalanx', pivot: -24,
    role: 'Shield bruiser. Shots from the front glance off its tower shield; flank it. Bashes forward, or plants the shield and fans a wave.',
    box: [-56, -78, 56, 26],
    states: ST({
      idle: { dur: 1.6, loop: true, frames: 10 },
      move: { dur: 0.9, loop: true, frames: 10 },
      attack: { dur: 1.0, loop: false, frames: 12 },
      slam: { dur: 1.15, loop: false, frames: 14 },
      death: { dur: 0.9, loop: false, frames: 12 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p;
      const a = s.aim ?? PI / 2, fx = Math.cos(a), fy = Math.sin(a);
      const o = { aim: a, walk: 0, glow: 0, mand: 0, bx: 0, by: 0, sx: 1, sy: 1, lift: 0, pull: 0, angry: 0.5 };
      const blk = s.blockAt != null ? (s.time ?? 0) - s.blockAt : 9;
      if (blk >= 0 && blk < 0.22) o.flash = 1 - blk / 0.22;
      if (s.state === 'death') {
        const S = shieldAt(a);
        const fall = A.easeIn(A.seg(p, 0.05, 0.35)), out = 1 - A.seg(p, 0.75, 1);
        gooDeath(c, s, { y: -24, size: 22, seed: 41, R: Rm, gibs: 7, drops: 9, body: (cc) => phBody(cc, Rm, o) });
        // the shield topples flat and stays a moment
        c.save(); c.globalAlpha *= out; c.translate(S.x * 1.4, S.y + 6); c.scale(S.wf, 1 - 0.78 * fall); c.rotate(fx * 0.3 * fall);
        phShield(c, Rm, { back: false, glow: 0 }); c.restore();
        return;
      }
      if (s.state === 'idle') { o.by = Math.sin(p * TAU) * 0.8; o.glow = 0.15 + 0.1 * Math.sin(p * TAU); o.mand = Math.max(0, Math.sin(p * TAU * 2)) * 1; }
      else if (s.state === 'move') { o.walk = p; o.by = -Math.abs(Math.sin(p * TAU * 2)) * 1.6; o.lift = Math.abs(Math.sin(p * TAU * 2)) * 1.5; }
      else if (s.state === 'attack') {
        const wind = A.seg(p, 0, 0.42), lunge = A.seg(p, 0.42, 0.6), rec = A.seg(p, 0.6, 1);
        const L = -5 * A.smooth(wind) * (1 - lunge) + 14 * A.easeOut(lunge) * (1 - A.smooth(rec));
        o.bx = fx * L; o.by = fy * L * 0.55; o.pull = 6 * wind * (1 - lunge); o.glow = A.smooth(wind) * (1 - rec); o.mand = 2.2 * wind; o.angry = 0.9;
        o.sx = 1 - 0.06 * wind * (1 - lunge) + 0.08 * A.bump(lunge); o.sy = 2 - o.sx;
        if (lunge > 0 && rec < 1) speedLines(c, -fx * 16 + o.bx, -26 + o.by, fx, fy, 3, 18, A.bump(A.seg(p, 0.42, 0.7)));
      } else if (s.state === 'slam') {
        const up = A.seg(p, 0, 0.45), down = A.seg(p, 0.45, 0.53), rec = A.seg(p, 0.6, 1);
        o.lift = 20 * A.easeOutBack(up) * (1 - A.easeIn(down)); o.glow = up * (1 - rec); o.angry = 1; o.mand = 2.4 * up;
        o.sy = 1 + 0.05 * up * (1 - down) - 0.1 * A.bump(A.seg(p, 0.5, 0.66)); o.sx = 2 - o.sy;
        const S = shieldAt(a);
        if (p < 0.47) floorRing(c, S.x + fx * 30, S.y + fy * 18, 46, 18, A.seg(p, 0.05, 0.2), Rm.shot.rgb, s.time ?? s.t);
        const dq = A.seg(p, 0.5, 0.9);
        if (dq > 0 && dq < 1) for (let i = 0; i < 6; i++) { const aa = (i / 6) * TAU; puff(c, S.x + Math.cos(aa) * (12 + 26 * A.easeOut(dq)), S.y + Math.sin(aa) * (5 + 10 * A.easeOut(dq)), 4 + 5 * dq, 0.8 * (1 - dq)); }
      } else if (s.state === 'hurt') { const [hx, hy] = hurtSq(s); o.sx = hx; o.sy = hy; o.angry = -0.3; }
      D.shadow(c, 0, 1, 30, 8, 0.32);
      phalanx(c, s, Rm, o);
    },
  });

  /* ================================================================
     2. PRISMID — a magenta crystal grown out of a flesh mound. Charges,
        then sweeps a beam through a wide arc. Stand behind cover or
        dash through the beam's start. (Hades' Brimstone, Gungeon's Det.)
     ================================================================ */
  function prism(c, C, x, y, h, w, o = {}) {
    // hexagonal prism, 3 visible faces, pointed cap. Light from upper-left: left faces lightest.
    const xm = w * 0.36, top = y - h, apex = top - w * 1.25, gl = o.glow || 0;
    const left = [x - w, y - w * 0.18, x - xm, y + w * 0.12, x - xm, top + w * 0.12, x - w, top - w * 0.18];
    const mid = [x - xm, y + w * 0.12, x + xm, y + w * 0.12, x + xm, top + w * 0.12, x - xm, top + w * 0.12];
    const right = [x + xm, y + w * 0.12, x + w, y - w * 0.18, x + w, top - w * 0.18, x + xm, top + w * 0.12];
    const capL = [x - w, top - w * 0.18, x - xm, top + w * 0.12, x, apex];
    const capM = [x - xm, top + w * 0.12, x + xm, top + w * 0.12, x, apex];
    const capR = [x + xm, top + w * 0.12, x + w, top - w * 0.18, x, apex];
    const sil = (cc) => D.poly(cc, [x - w, y - w * 0.18, x - xm, y + w * 0.12, x + xm, y + w * 0.12, x + w, y - w * 0.18, x + w, top - w * 0.18, x, apex, x - w, top - w * 0.18]);
    const hot = (col, k) => (gl > 0 ? D.mix(col, '#ffffff', gl * k) : col);
    D.fill(c, (cc) => D.poly(cc, left), hot(C.l, 0.5));
    D.fill(c, (cc) => D.poly(cc, mid), hot(C.b, 0.45));
    D.fill(c, (cc) => D.poly(cc, right), hot(C.d, 0.4));
    D.fill(c, (cc) => D.poly(cc, capL), hot(C.ll, 0.4));
    D.fill(c, (cc) => D.poly(cc, capM), hot(C.l, 0.45));
    D.fill(c, (cc) => D.poly(cc, capR), hot(C.b, 0.4));
    // inner facets + streak glint
    D.clipTo(c, sil, (cc) => {
      cc.strokeStyle = D.rgba(C.ll, 0.55); cc.lineWidth = 1.2; cc.lineCap = 'round';
      cc.beginPath(); cc.moveTo(x - w * 0.7, y - h * 0.25); cc.lineTo(x - w * 0.55, top + h * 0.15); cc.stroke();
      cc.strokeStyle = D.rgba(C.dd, 0.45); cc.beginPath(); cc.moveTo(x + w * 0.1, y - h * 0.1); cc.lineTo(x + w * 0.25, y - h * 0.55); cc.lineTo(x - w * 0.05, top + h * 0.2); cc.stroke();
      if (o.lens != null) { // the bright focus facet that points where the beam will go
        const lx = x + Math.cos(o.lens) * w * 0.55, ly = y - h * 0.48 + Math.sin(o.lens) * h * 0.12;
        cc.beginPath(); D.ell(cc, lx, ly, w * 0.32, h * 0.12); cc.fillStyle = D.rgba('#ffffff', 0.45 + 0.5 * gl); cc.fill();
      }
    });
    D.stroke(c, (cc) => { cc.moveTo(x - xm, y + w * 0.12); cc.lineTo(x - xm, top + w * 0.12); cc.lineTo(x, apex); cc.moveTo(x + xm, y + w * 0.12); cc.lineTo(x + xm, top + w * 0.12); cc.lineTo(x, apex); cc.moveTo(x - w, top - w * 0.18); cc.lineTo(x - xm, top + w * 0.12); cc.lineTo(x + xm, top + w * 0.12); cc.lineTo(x + w, top - w * 0.18); }, D.rgba(P.ink, 0.6), 1.1);
    c.beginPath(); sil(c); D.ink(c, o.lw ?? 2.2);
    D.glint(c, x - w * 0.55, top + h * 0.22, w * 0.14, h * 0.1, -0.15);
  }
  function prismidBody(c, Rm, o = {}) {
    const C = Rm.crystal, t = o.t || 0, ch = o.charge || 0, aim = o.aim ?? PI / 2;
    // roots into the floor
    for (const [x0, x1, y1] of [[-14, -27, 2], [12, 26, 3], [-4, -10, 6], [6, 14, 5]]) tube(c, Rm.flesh, x0, -6, (x0 + x1) / 2, -2, x1, y1, 6, 2, 1.7);
    // flesh mound
    D.solid(c, (cc) => D.radialBlob(cc, 0, -9, 24, 11, 9, (i) => 0.9 + 0.12 * Math.sin(i * 2.3 + t * 2)), Rm.flesh, { k: 2.2, decal: (cc) => {
      cc.fillStyle = Rm.flesh.l; for (let i = 0; i < 3; i++) { cc.beginPath(); D.ell(cc, -14 + i * 9, -14 + (i % 2) * 2, 2.6, 1.3); cc.fill(); }
    } });
    // side crystals (lean outward)
    rotated(c, -15, -12, -0.45, () => prism(c, C, 0, 0, 16, 5.5, { glow: ch * 0.6, lw: 1.8 }));
    rotated(c, 16, -11, 0.5, () => prism(c, C, 0, 0, 12, 4.6, { glow: ch * 0.6, lw: 1.8 }));
    // charge glow builds inside the main crystal
    if (ch > 0) D.glow(c, 0, -34, 20 + 30 * ch, C.rgb, ch);
    prism(c, C, 0, -12, 30 + ch * 2, 10.5, { glow: ch, lens: Math.sin(aim) > -0.6 ? aim : null });
    // the charge glint sits on the lens facet: exactly where the beam will leave the crystal
    if (ch > 0.6) {
      const k = (ch - 0.6) / 0.4, H = 30 + ch * 2, up = Math.sin(aim) <= -0.6;
      const gx = up ? 0 : Math.cos(aim) * 10.5 * 0.55, gy = up ? -12 - H - 13 : -12 - H * 0.48 + Math.sin(aim) * H * 0.12;
      D.glow(c, gx, gy, 10 + 10 * k, C.rgb, 0.8 * k);
      D.star(c, gx, gy, 5 + 6 * k, D.rgba('#ffffff', 0.9 * k), 4, 0.22, t * 3);
    }
    // the watching eye at the base of the crystal
    eye(c, 0, -9, 4.6, { R: Rm, look: [Math.cos(aim), Math.max(-0.2, Math.sin(aim)) * 0.8], lid: o.lid ?? 0.15, lidCol: Rm.flesh.b, slit: true });
  }
  reg({
    id: 'prismid', name: 'Prismid', pivot: -20,
    role: 'Crystal beam turret. Rooted. Charges (lens faces the target), then sweeps a beam through a wide arc. Cover blocks the beam.',
    box: [-40, -72, 40, 14],
    states: ST({
      idle: { dur: 1.8, loop: true, frames: 10 },
      move: { dur: 1.8, loop: true, frames: 10 },
      charge: { dur: 0.9, loop: false, frames: 10 },
      fire: { dur: 0.5, loop: true, frames: 6 },
      cool: { dur: 0.7, loop: false, frames: 8 },
      death: { dur: 0.9, loop: false, frames: 12 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t;
      const o = { t, aim: s.aim ?? PI / 2, charge: 0, lid: 0.15 };
      let sx = 1, sy = 1, jx = 0;
      if (s.state === 'death') {
        return gooDeath(c, s, { y: -24, size: 20, seed: 23, R: Rm, gibs: 8, drops: 7, gibRamps: [Rm.crystal, Rm.flesh, Rm.crystal], shardRamp: Rm.crystal, body: (cc) => prismidBody(cc, Rm, o) });
      }
      if (s.state === 'idle' || s.state === 'move') { sy = 1 + 0.015 * Math.sin(p * TAU); o.lid = 0.25 + 0.4 * A.bump(A.seg(p, 0.82, 0.95)); }
      else if (s.state === 'charge') { o.charge = A.easeIn(p); jx = Math.sin(t * 90) * 0.9 * p; o.lid = 0; }
      else if (s.state === 'fire') { o.charge = 1; jx = Math.sin(t * 120) * 0.7; o.lid = 0; }
      else if (s.state === 'cool') { o.charge = 1 - A.easeOut(p); o.lid = 0.55 * A.bump(p); for (let i = 0; i < 3; i++) puff(c, -8 + i * 8, -48 - p * 22 - i * 3, 3 + p * 4, 0.6 * (1 - p), { b: '#6a6370', l: '#8d8794' }); }
      else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; }
      D.shadow(c, 0, 1, 26, 7, 0.32);
      c.save(); c.translate(jx, 0); c.scale(sx, sy); prismidBody(c, Rm, o); c.restore();
    },
  });

  /* ================================================================
     3. SHROUD — a floating jelly that drapes its membrane over another
        alien: the ally is untouchable while tethered. Kill the Shroud
        first. Alone, it pulses slow rings. (Hades' Voidstone shields,
        Gungeon's Gunjurer support.)
     ================================================================ */
  function bellPath(cc, w, h, t, frill = 6) {
    cc.moveTo(-w, 0);
    cc.bezierCurveTo(-w * 1.02, -h * 0.75, -w * 0.55, -h, 0, -h);
    cc.bezierCurveTo(w * 0.55, -h, w * 1.02, -h * 0.75, w, 0);
    // scalloped rim
    for (let i = frill; i >= 0; i--) {
      const x = -w + (2 * w * i) / frill, xm = x + w / frill;
      if (i < frill) cc.quadraticCurveTo(xm, 5 + Math.sin(t * 4 + i) * 1.2, x, 0);
    }
    cc.closePath();
  }
  function shroudBody(c, Rm, o = {}) {
    const B = Rm.bell, t = o.t || 0, k = o.pulse || 0, cast = o.cast || 0;
    const w = 22 * (1 - 0.14 * k), h = 24 * (1 + 0.12 * k);
    // tentacles (behind)
    for (let i = 0; i < 5; i++) {
      const x0 = -14 + i * 7, ph = t * 3 + i * 1.3, sway = Math.sin(ph) * 5, L = 26 + (i % 2) * 6 + cast * -8;
      tube(c, i % 2 ? Rm.flesh : B, x0, 0, x0 + sway * 0.6, L * 0.5, x0 + Math.sin(ph - 1) * 8, L, 4, 1.2, 1.5);
    }
    // oral arms (frilly, center)
    for (const sx of [-1, 1]) tube(c, Rm.sac, sx * 3, 0, sx * 7 + Math.sin(t * 2.4) * 2, 10, sx * 4 + Math.sin(t * 2 + sx) * 4, 20 - cast * 6, 5, 1.5, 1.4);
    // core behind the membrane
    const cr = 7 + 1.6 * Math.sin(t * 5) + cast * 3;
    D.glow(c, 0, -h * 0.45, 26 + cast * 20, Rm.glow.rgb, 0.7 + cast * 0.3);
    c.beginPath(); D.circ(c, 0, -h * 0.45, cr); c.fillStyle = Rm.glow.d; c.fill();
    c.beginPath(); D.circ(c, -1, -h * 0.45 - 1, cr * 0.7); c.fillStyle = Rm.glow.b; c.fill();
    c.beginPath(); D.circ(c, -2, -h * 0.45 - 2.5, cr * 0.32); c.fillStyle = Rm.glow.core; c.fill();
    // the bell: translucent membrane (shade/rim like D.solid, but see-through)
    c.save(); c.globalAlpha *= 0.74;
    D.solid(c, (cc) => bellPath(cc, w, h, t), B, { k: 3, h: 1.4, lw: 0 });
    c.restore();
    D.clipTo(c, (cc) => bellPath(cc, w, h, t), (cc) => {
      // radial canals
      cc.strokeStyle = D.rgba(B.dd, 0.35); cc.lineWidth = 1.2;
      for (let i = -2; i <= 2; i++) { cc.beginPath(); cc.moveTo(i * 4, -h); cc.quadraticCurveTo(i * 9, -h * 0.5, i * 9.5, 2); cc.stroke(); }
      cc.fillStyle = D.rgba(B.ll, 0.5); cc.beginPath(); D.ell(cc, -w * 0.45, -h * 0.68, w * 0.22, h * 0.13, -0.5); cc.fill();
    });
    c.save(); c.globalAlpha *= 0.55; c.beginPath(); D.circ(c, 0, -h * 0.45, cr * 0.8); c.fillStyle = Rm.glow.b; c.fill(); c.restore();
    D.glow(c, 0, -h * 0.45, 18 + cast * 10, Rm.glow.rgb, 0.45 + cast * 0.4);
    c.beginPath(); D.circ(c, -1.5, -h * 0.45 - 2, cr * 0.3); c.fillStyle = D.rgba(Rm.glow.core, 0.8); c.fill();
    c.beginPath(); bellPath(c, w, h, t); D.ink(c, 2.2);
    // rim eyes
    eyes2(c, 0, -5, 8, 3.4, { R: Rm, look: o.look || [0, 0.3], lid: o.lid || 0, angry: o.angry || 0, lidCol: B.b });
    // rim beads
    for (let i = 0; i < 4; i++) { const x = -w * 0.85 + i * (w * 1.7) / 3; if (Math.abs(x) < 12) continue; c.beginPath(); D.circ(c, x, -1.5, 1.6); c.fillStyle = Rm.glow.b; c.fill(); }
  }
  reg({
    id: 'shroud', name: 'Shroud', pivot: -40,
    role: 'Floating support jelly. Tethers to an ally and drapes it in a membrane: that ally takes no damage until the Shroud dies. Alone, it pulses slow rings.',
    box: [-40, -96, 40, 16],
    states: ST({
      idle: { dur: 1.6, loop: true, frames: 10 },
      move: { dur: 0.9, loop: true, frames: 8 },
      attack: { dur: 0.8, loop: false, frames: 10 },
      pulse: { dur: 0.9, loop: false, frames: 10 },
      death: { dur: 0.8, loop: false, frames: 11 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t;
      let y = -44 + Math.sin(t * 2.2) * 3, sx = 1, sy = 1;
      const o = { t, pulse: 0, cast: 0, look: [0, 0.3], lid: 0 };
      if (s.state === 'death') return gooDeath(c, s, { y: -44, size: 18, seed: 61, R: Rm, gibs: 6, drops: 9, gibRamps: [Rm.bell, Rm.flesh, Rm.sac], body: (cc) => { cc.save(); cc.translate(0, -44); shroudBody(cc, Rm, o); cc.restore(); } });
      if (s.state === 'idle') { o.pulse = A.bump(A.seg(p, 0, 0.5)) * 0.7; o.look = [Math.sin(p * TAU) * 0.6, 0.3]; o.lid = 0.6 * A.bump(A.seg(p, 0.86, 0.96)); }
      else if (s.state === 'move') { const q = A.seg(p, 0, 0.4); o.pulse = A.bump(q); y -= 4 * A.easeOut(A.seg(p, 0.2, 0.6)) * (1 - A.seg(p, 0.6, 1)); }
      else if (s.state === 'attack') { o.cast = A.bump(A.seg(p, 0, 0.9)); o.pulse = 0.5 * o.cast; o.angry = 0.5; y -= 4 * o.cast; }
      else if (s.state === 'pulse') { const q = A.seg(p, 0, 0.45), r = A.seg(p, 0.45, 0.6); o.pulse = A.easeIn(q) * (1 - r); o.angry = 0.7; sx = 1 + 0.18 * A.bump(r); sy = 2 - sx;
        if (p < 0.5) floorRing(c, 0, 0, 22 + 10 * q, 8 + 3 * q, A.seg(p, 0.05, 0.2), Rm.shot.rgb, t); }
      else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; }
      D.shadow(c, 0, 0, 16 - (y + 44) * 0.1, 4.5, 0.24);
      c.save(); c.translate(0, y); c.scale(sx, sy); shroudBody(c, Rm, o); c.restore();
    },
  });
  // the membrane a Shroud drapes over its ally (the game draws it over that alien)
  K.membrane = function (c, x, y, R, t, a = 1, Rm = K.BASE) {
    if (a <= 0) return;
    const B = Rm.bell;
    c.save(); c.globalAlpha *= a;
    D.glow(c, x, y, R * 1.3, Rm.glow.rgb, 0.25);
    c.beginPath(); D.radialBlob(c, x, y, R, R * 0.94, 10, (i) => 1 + 0.04 * Math.sin(t * 3 + i * 1.7)); c.fillStyle = D.rgba(B.b, 0.22); c.fill();
    c.lineWidth = 2.2; c.strokeStyle = D.rgba(B.l, 0.85); c.stroke();
    c.beginPath(); D.ell(c, x - R * 0.42, y - R * 0.5, R * 0.26, R * 0.12, -0.6); c.fillStyle = D.rgba(B.ll, 0.6); c.fill();
    c.setLineDash([3, 6]); c.lineDashOffset = -t * 14;
    c.beginPath(); D.circ(c, x, y, R * 0.82); c.lineWidth = 1.2; c.strokeStyle = D.rgba(Rm.glow.b, 0.6); c.stroke(); c.setLineDash([]);
    c.restore();
  };
  // the tether line between a Shroud and its ally
  K.tether = function (c, x1, y1, x2, y2, t, a = 1, Rm = K.BASE) {
    if (a <= 0) return;
    const n = 14, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const pts = []; for (let i = 0; i <= n; i++) { const q = i / n, w = Math.sin(q * PI) * (5 + 3 * Math.sin(t * 6 + q * 9)); pts.push([x1 + dx * q + nx * w * Math.sin(t * 4 + q * 7), y1 + dy * q + ny * w * Math.sin(t * 4 + q * 7) + Math.sin(q * PI) * 10]); }
    c.save(); c.globalAlpha *= a; c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
    path(); c.lineWidth = 5; c.strokeStyle = D.rgba(Rm.glow.d, 0.35); c.stroke();
    path(); c.lineWidth = 2.2; c.strokeStyle = Rm.glow.b; c.stroke();
    for (let i = 0; i < 3; i++) { const q = ((t * 0.9 + i / 3) % 1), k = Math.floor(q * n); const [x, y] = pts[k]; D.glow(c, x, y, 9, Rm.glow.rgb, 0.9); c.beginPath(); D.circ(c, x, y, 2); c.fillStyle = Rm.glow.core; c.fill(); }
    c.restore();
  };

  /* ================================================================
     4. TUMBLER — an armored pill-bug. Curls up (deflects shots), rolls
        in a straight line and ricochets off walls, then uncurls dizzy
        and sprays its back spikes. Hit it while it's dizzy.
        (Hades' Flame Wheels, Gungeon's Mountain Cube.)
     ================================================================ */
  function tumblerShell(c, Rm, o = {}) {
    const sp = o.spikes || 0;
    // back spikes along the ridge (grow on attack)
    for (let i = 0; i < 4; i++) {
      const a = -2.55 + i * 0.42, x0 = -2 + Math.cos(a) * 17, y0 = -12 + Math.sin(a) * 12, L = 4 + sp * 6;
      tube(c, Rm.tooth, x0, y0, x0 + Math.cos(a) * L * 0.5, y0 + Math.sin(a) * L * 0.5, x0 + Math.cos(a - 0.15) * L, y0 + Math.sin(a - 0.15) * L, 4.4, 0.5, 1.4);
    }
    D.solid(c, (cc) => D.blobPath(cc, [-21, -6, -20, -17, -11, -25, 2, -27, 14, -22, 20, -12, 18, -4, 0, -3]), Rm.chitin, { k: 2.4, h: 1.1, decal: (cc) => {
      cc.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const x = -12 + i * 7.5;
        cc.strokeStyle = Rm.chitin.d; cc.lineWidth = 1.6; cc.beginPath(); cc.moveTo(x - 3, -4); cc.quadraticCurveTo(x - 4, -16, x + 1, -27); cc.stroke();
        cc.strokeStyle = Rm.chitin.l; cc.lineWidth = 1.3; cc.beginPath(); cc.moveTo(x - 1.4, -6); cc.quadraticCurveTo(x - 2.2, -16, x + 2.2, -25); cc.stroke();
      }
      cc.fillStyle = Rm.chitin.ll; cc.beginPath(); D.ell(cc, -6, -21, 6, 1.6, -0.2); cc.fill();
    } });
    for (let i = 0; i < 4; i++) { const x = -12 + i * 7.5; D.stroke(c, (cc) => { cc.moveTo(x - 3, -4); cc.quadraticCurveTo(x - 4, -16, x + 1, -27); }, P.ink, 1.2); }
  }
  function tumblerBody(c, Rm, o = {}) {
    const walk = o.walk || 0, t = o.t || 0;
    // legs (tiny, many)
    for (let i = 0; i < 6; i++) { const x = -14 + i * 5.6, k = Math.sin(walk * TAU * 2 + i * 1.1) * 2; D.stroke(c, (cc) => { cc.moveTo(x, -6); cc.quadraticCurveTo(x + 1 + k, -2, x + 2 + k * 1.2, 1); }, P.ink, 1.7); }
    // belly
    D.solid(c, (cc) => D.ell(cc, -1, -6, 19, 5), Rm.flesh, { k: 1.2, lw: 1.8 });
    tumblerShell(c, Rm, o);
    // head
    D.solid(c, (cc) => D.blobPath(cc, [16, -5, 15, -15, 22, -19, 29, -15, 30, -7, 24, -3]), Rm.chitin, { k: 1.8, decal: (cc) => { cc.fillStyle = Rm.chitin.l; cc.beginPath(); D.ell(cc, 21, -16, 3.5, 1.2, -0.3); cc.fill(); } });
    for (const s2 of [-1, 1]) D.stroke(c, (cc) => { cc.moveTo(25 + s2, -17); cc.quadraticCurveTo(30 + s2 * 2, -25 + Math.sin(t * 6 + s2) * 1.5, 35 + s2 * 1.5, -24 + Math.sin(t * 6 + s2) * 2); }, P.ink, 1.4);
    eye(c, 25.5, -11, 3.6, { R: Rm, look: o.look || [1, 0.1], lid: o.lid || 0, brow: o.dizzy ? 0 : -0.45 });
    const mo = o.mand || 0;
    tube(c, Rm.tooth, 28, -6, 32, -5 + mo, 33, -2 + mo, 2.4, 0.4, 1.3);
    if (o.dizzy) { for (let i = 0; i < 3; i++) { const a = t * 6 + (i * TAU) / 3; D.star(c, 22 + Math.cos(a) * 9, -28 + Math.sin(a) * 3, 3.2, P.hazard.l, 4, 0.35, a); } }
  }
  function tumblerBall(c, Rm, o = {}) {
    const r = 17, cy = -17, roll = o.roll || 0;
    if (o.spiky) for (let i = 0; i < 8; i++) { const a = roll + (i * TAU) / 8; tube(c, Rm.tooth, Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3), Math.cos(a + 0.1) * (r + 7), cy + Math.sin(a + 0.1) * (r + 7), 4.2, 0.5, 1.3); }
    const path = (cc) => D.circ(cc, 0, cy, r);
    D.solid(c, path, Rm.chitin, { k: 3, h: 1.4 });
    D.clipTo(c, path, (cc) => {
      // band seams wrap around the ball and turn with the roll
      for (let i = 0; i < 10; i++) {
        const ph = roll + (i * PI) / 5, x = Math.cos(ph) * r, front = Math.sin(ph);
        if (front < 0) continue;
        cc.beginPath(); D.ell(cc, x * 0.98, cy, Math.max(0.5, Math.abs(Math.sin(ph)) * 4 + 1.2), r * 1.02);
        cc.lineWidth = 1.6; cc.strokeStyle = Rm.chitin.d; cc.stroke();
        cc.beginPath(); D.ell(cc, x * 0.98 - 1.4, cy, Math.max(0.5, Math.abs(Math.sin(ph)) * 4), r * 0.9);
        cc.lineWidth = 1.1; cc.strokeStyle = D.rgba(Rm.chitin.l, 0.8); cc.stroke();
      }
      cc.fillStyle = Rm.chitin.ll; cc.beginPath(); D.ell(cc, -6, cy - 9, 5.5, 2.2, -0.5); cc.fill();
    });
    c.beginPath(); path(c); D.ink(c, 2.4);
    if (o.peek) eye(c, 7, cy + 4, 2.8, { R: Rm, look: [1, 0.3], lid: 0.35, brow: -0.4 });
  }
  reg({
    id: 'tumbler', name: 'Tumbler', pivot: -16,
    role: 'Rolling pill-bug. Curls up (shots glance off), rolls straight and ricochets off walls, then uncurls dizzy and sprays its spikes. Punish the dizzy window.',
    box: [-40, -52, 44, 14],
    states: ST({
      idle: { dur: 1.2, loop: true, dirs: true, dirList: ['right', 'left'], frames: 8 },
      move: { dur: 0.7, loop: true, dirs: true, dirList: ['right', 'left'], frames: 8 },
      curl: { dur: 0.5, loop: false, dirs: true, dirList: ['right', 'left'], frames: 7 },
      roll: { dur: 0.4, loop: true, frames: 6 },
      uncurl: { dur: 1.1, loop: false, dirs: true, dirList: ['right', 'left'], frames: 12 },
      attack: { dur: 0.8, loop: false, dirs: true, dirList: ['right', 'left'], frames: 10 },
      death: { dur: 0.7, loop: false, frames: 10 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t, d = K.facing(s);
      const o = { t, walk: 0, look: [1, 0.1], lid: 0, spikes: 0, mand: 0 };
      let sx = 1, sy = 1, y = 0;
      if (s.state === 'death') return gooDeath(c, s, { y: -14, size: 16, seed: 17, R: Rm, gibs: 7, drops: 7, body: (cc) => tumblerBody(cc, Rm, o) });
      if (s.state === 'roll') {
        D.shadow(c, 0, 1, 16, 4.6, 0.3);
        const roll = s.roll ?? t * 14 * (s.rollDir || 1);
        speedLines(c, 0, -17, s.vx ?? 1, s.vy ?? 0, 3, 16, 0.8);
        tumblerBall(c, Rm, { roll, spiky: true });
        return;
      }
      if (s.state === 'curl') {
        D.shadow(c, 0, 1, 18, 5, 0.3);
        if (p < 0.5) { const q = A.easeIn(p / 0.5); mirrored(c, d < 0, () => { c.save(); c.translate(0, 0); c.scale(1 - 0.35 * q, 1 + 0.15 * q); tumblerBody(c, Rm, Object.assign(o, { lid: q * 0.5 })); c.restore(); }); }
        else { const q = A.easeOutBack((p - 0.5) / 0.5); c.save(); c.translate(0, -17); c.scale(0.75 + 0.25 * q, 0.75 + 0.25 * q); c.translate(0, 17); tumblerBall(c, Rm, { roll: 0, peek: true }); c.restore(); }
        return;
      }
      if (s.state === 'idle') { o.walk = 0; y = Math.sin(p * TAU) * 0.4; o.mand = Math.max(0, Math.sin(p * TAU * 2)) * 1.2; o.lid = 0.6 * A.bump(A.seg(p, 0.8, 0.92)); }
      else if (s.state === 'move') { o.walk = p; y = -Math.abs(Math.sin(p * TAU * 2)) * 0.8; }
      else if (s.state === 'uncurl') {
        const q = A.seg(p, 0, 0.25);
        if (q < 1) { D.shadow(c, 0, 1, 18, 5, 0.3); const k = A.easeOut(q); c.save(); c.translate(0, -17); c.scale(1 + 0.25 * k, 1 - 0.3 * k); c.translate(0, 17); tumblerBall(c, Rm, { roll: 0, peek: true }); c.restore(); return; }
        o.dizzy = true; o.lid = 0.4; o.look = [Math.cos(t * 7) * 0.6, Math.sin(t * 7) * 0.6]; sx = 1 + 0.08 * A.wobble(p - 0.25, 3, 6); sy = 2 - sx;
      } else if (s.state === 'attack') {
        const wind = A.seg(p, 0, 0.4), pop = A.seg(p, 0.4, 0.55), rec = A.seg(p, 0.55, 1);
        o.spikes = A.easeOutBack(wind) * (1 - A.smooth(rec)) + 0.5 * A.bump(pop); sx = 1 + 0.1 * wind * (1 - pop) - 0.08 * A.bump(pop); sy = 2 - sx; o.mand = 2 * wind;
        if (pop > 0 && pop < 1) D.glow(c, -2, -22, 30, Rm.shot.rgb, 1 - pop);
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; }
      D.shadow(c, 2, 1, 24, 6, 0.3);
      mirrored(c, d < 0, () => { c.save(); c.translate(0, y); c.scale(sx, sy); tumblerBody(c, Rm, o); c.restore(); });
    },
  });

  /* ================================================================
     5. PSION — a big-brained hive caster. Blinks across the room
        (a shimmer marks where it lands), weaves a sigil of rounds,
        then looses them at you one after another.
        (Gungeon's Ammomancer + Spectre, Hades 2's casters.)
     ================================================================ */
  function sigil(c, x, y, R, q, t, Rm) {
    if (q <= 0) return;
    const E = Rm.shot;
    c.save(); c.globalAlpha *= Math.min(1, q * 1.5);
    D.glow(c, x, y, R * 1.6, E.rgb, 0.5 * q);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const star = (rr, rot) => { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = rot + (i * 2 * TAU) / 6; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.62) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.62); } };
    c.beginPath(); D.ell(c, x, y, R, R * 0.62); c.lineWidth = 3.4; c.strokeStyle = D.rgba(E.d, 0.7); c.stroke(); c.lineWidth = 1.6; c.strokeStyle = E.b; c.stroke();
    // two interlocking triangles (a six-point star), drawn in as q grows
    c.setLineDash([R * 6 * q, 999]);
    for (const rot of [t * 0.8, t * 0.8 + PI / 3]) { c.beginPath(); for (let i = 0; i <= 3; i++) { const a = rot + (i * TAU) / 3; i ? c.lineTo(x + Math.cos(a) * R * 0.92, y + Math.sin(a) * R * 0.57) : c.moveTo(x + Math.cos(a) * R * 0.92, y + Math.sin(a) * R * 0.57); } c.lineWidth = 2; c.strokeStyle = E.core; c.stroke(); }
    c.setLineDash([]);
    c.restore();
    void star;
  }
  function psionBody(c, Rm, o = {}) {
    const t = o.t || 0, cast = o.cast || 0, sway = Math.sin(t * 2.2);
    // cloak: a membrane robe with a tattered hem
    const hem = (cc) => {
      cc.moveTo(-9, -36);
      cc.quadraticCurveTo(-17, -20, -16 + sway * 2, -2);
      for (let i = 0; i < 4; i++) { const x0 = -16 + i * 8 + sway * 2 * (1 - i / 4), x1 = x0 + 8; cc.quadraticCurveTo(x0 + 4, -6 - (i % 2) * 2 + Math.sin(t * 4 + i) * 1.5, x1, (i === 3 ? -1 : -3) + Math.sin(t * 3 + i) * 1.2); }
      cc.quadraticCurveTo(17, -20, 9, -36); cc.closePath();
    };
    D.solid(c, hem, Rm.chitin, { k: 2.4, decal: (cc) => {
      cc.fillStyle = Rm.flesh.d; cc.beginPath(); cc.moveTo(-3, -34); cc.quadraticCurveTo(-5, -18, -2, -4); cc.lineTo(3, -4); cc.quadraticCurveTo(5, -18, 3, -34); cc.closePath(); cc.fill();
      cc.strokeStyle = Rm.chitin.l; cc.lineWidth = 1.4; cc.beginPath(); cc.moveTo(-12, -28); cc.quadraticCurveTo(-14, -18, -13, -8); cc.stroke();
    } });
    // arms: thin, three long fingers; raise to cast
    for (const sx of [-1, 1]) {
      const ax = sx * (15 + cast * 6), ay = -17 - cast * 30 + Math.sin(t * 3 + sx) * 1.5;
      tube(c, Rm.flesh, sx * 9, -32, sx * (18 + cast * 2), -24 - cast * 10, ax, ay, 4, 2.6, 1.6);
      for (let f = -1; f <= 1; f++) { const fa = A.lerp(PI / 2 - sx * 0.25, -PI / 2 + sx * 0.5, cast) + f * 0.38; tube(c, Rm.flesh, ax, ay, ax + Math.cos(fa) * 3, ay + Math.sin(fa) * 3, ax + Math.cos(fa) * 6.5, ay + Math.sin(fa) * 6.5, 1.8, 0.6, 1.1); }
      if (cast > 0) { D.glow(c, ax, ay - 3, 10 + 8 * cast, Rm.shot.rgb, cast); c.beginPath(); D.circ(c, ax, ay - 3, 1.5 + 1.5 * cast); c.fillStyle = Rm.shot.core; c.fill(); }
    }
    // collar
    D.solid(c, (cc) => D.rpoly(cc, [-11, -33, 0, -38, 11, -33, 7, -29, 0, -31, -7, -29], 2.5), Rm.chitin, { k: 1.4, lw: 1.8 });
    // face + mouth tendrils
    for (let i = -1; i <= 1; i++) tube(c, Rm.flesh, i * 3, -38, i * 4 + Math.sin(t * 3 + i) * 1.6, -33, i * 3.5 + Math.sin(t * 2.4 + i) * 2.2, -28 + Math.abs(i) * -1.5, 2.6, 0.8, 1.3);
    D.solid(c, (cc) => D.blobPath(cc, [-11, -43, -9, -50, 0, -52, 9, -50, 11, -43, 5, -37, -5, -37]), Rm.flesh, { k: 1.6 });
    // the cranium: an oversized pale brain dome with folds
    const bw = 16 + cast * 1.5, by = -60 - cast;
    D.glow(c, 0, by - 4, 30 + cast * 16, Rm.shot.rgb, 0.12 + cast * 0.35);
    D.solid(c, (cc) => D.blobPath(cc, [-bw, by + 4, -bw - 1, by - 7, -bw * 0.6, by - 16, 0, by - 18, bw * 0.6, by - 16, bw + 1, by - 7, bw, by + 4, 0, by + 9]), Rm.sac, { k: 2.4, h: 1.2, decal: (cc) => {
      cc.lineCap = 'round'; cc.lineJoin = 'round';
      cc.strokeStyle = Rm.sac.d; cc.lineWidth = 1.4;
      cc.beginPath(); cc.moveTo(0, by - 17); cc.quadraticCurveTo(-2, by - 6, 0, by + 6); cc.stroke();
      for (const sx of [-1, 1]) {
        cc.beginPath(); cc.moveTo(sx * 3, by - 13); cc.bezierCurveTo(sx * 9, by - 15, sx * 6, by - 9, sx * 11, by - 9); cc.stroke();
        cc.beginPath(); cc.moveTo(sx * 4, by - 4); cc.bezierCurveTo(sx * 9, by - 6, sx * 8, by + 1, sx * 13, by - 1); cc.stroke();
      }
      cc.fillStyle = Rm.sac.ll; cc.beginPath(); D.ell(cc, -7, by - 13, 4, 1.6, -0.5); cc.fill();
    } });
    eyes2(c, 0, -46, 4.8, 3.6, { R: Rm, look: o.look || [0, 0.3], lid: o.lid || 0, angry: o.angry ?? 0.35, slit: true, lidCol: Rm.flesh.b });
  }
  reg({
    id: 'psion', name: 'Psion', pivot: -46,
    role: 'Teleporting caster. Blinks to a new spot (a shimmer marks it a beat early), weaves a sigil of rounds, then looses them at you in a stream.',
    box: [-42, -142, 42, 16],
    states: ST({
      idle: { dur: 1.6, loop: true, frames: 10 },
      move: { dur: 1.0, loop: true, frames: 8 },
      attack: { dur: 1.3, loop: false, frames: 14 },
      blink_out: { dur: 0.42, loop: false, frames: 7 },
      blink_in: { dur: 0.42, loop: false, frames: 7 },
      death: { dur: 0.8, loop: false, frames: 11 },
    }),
    draw(c, s) {
      const Rm = RAMPS(s), p = s.p, t = s.time ?? s.t;
      const o = { t, cast: 0, look: [0, 0.3], lid: 0, angry: 0.35 };
      let y = -30 + Math.sin(t * 2.4) * 2.5, sx = 1, sy = 1, a = 1;
      if (s.state === 'death') return gooDeath(c, s, { y: -50, size: 17, seed: 77, R: Rm, gibs: 6, drops: 8, gibRamps: [Rm.sac, Rm.flesh, Rm.chitin], body: (cc) => { cc.save(); cc.translate(0, -30); psionBody(cc, Rm, o); cc.restore(); } });
      if (s.state === 'idle') { o.look = [Math.sin(p * TAU) * 0.7, 0.3]; o.lid = 0.6 * A.bump(A.seg(p, 0.84, 0.95)); }
      else if (s.state === 'move') { o.look = [0, 0.4]; y -= 2 * Math.sin(p * TAU); }
      else if (s.state === 'attack') {
        const up = A.seg(p, 0, 0.45), hold = A.seg(p, 0.45, 0.85);
        o.cast = A.easeOut(up) * (1 - A.seg(p, 0.85, 1)); o.angry = 0.8; o.look = [0, 0.6];
        sigil(c, 0, y - 96, 18 + 3 * Math.sin(t * 6), o.cast, t * 2, Rm);
        void hold;
      } else if (s.state === 'blink_out' || s.state === 'blink_in') {
        const q = s.state === 'blink_out' ? A.easeIn(p) : 1 - A.easeOut(p);
        sx = 1 - 0.85 * q; sy = 1 + 0.45 * q; a = 1 - q * 0.9; o.lid = q;
        D.glow(c, 0, y - 40, 40 + 30 * q, Rm.shot.rgb, 0.6 * (1 - Math.abs(q - 0.6)));
        D.star(c, 0, y - 44, 6 + 14 * q, D.rgba('#ffffff', 0.85 * q), 4, 0.2, q * 2);
        floorRing(c, 0, 0, 26 * (1 - q * 0.5), 9 * (1 - q * 0.5), 0.8 * q, Rm.shot.rgb, t);
      } else if (s.state === 'hurt') { [sx, sy] = hurtSq(s); o.lid = 0.7; }
      D.shadow(c, 0, 0, 15 * (a * 0.7 + 0.3), 4.5, 0.26 * a);
      c.save(); c.globalAlpha *= a; c.translate(0, y); c.scale(sx, sy); psionBody(c, Rm, o); c.restore();
    },
  });
  // where a Psion is about to land (drawn by the game during the blink)
  K.blinkMark = function (c, x, y, q, t, Rm = K.BASE) {
    if (q <= 0) return;
    floorRing(c, x, y, 18 + 10 * q, 7 + 3 * q, Math.min(1, q * 2), Rm.shot.rgb, t);
    for (let i = 0; i < 5; i++) { const a = t * 3 + (i * TAU) / 5, rr = 20 * (1 - q) + 6; D.star(c, x + Math.cos(a) * rr, y - 30 - q * 20 + Math.sin(a) * rr * 0.4, 2.4 + 2 * q, D.rgba(Rm.shot.core, 0.9), 4, 0.3, a); }
    D.glow(c, x, y - 30, 30 * q, Rm.shot.rgb, 0.6 * q);
  };

  K.enemies.push(
    { id: 'phalanx', art: 'enemy.phalanx', states: ['idle', 'move', 'attack', 'slam', 'hurt', 'death'], extra: (t) => ({ aim: Math.PI / 2 + Math.sin(t * 0.7) * 1.1 }) },
    { id: 'prismid', art: 'enemy.prismid', states: ['idle', 'charge', 'fire', 'cool', 'hurt', 'death'], extra: (t) => ({ aim: Math.PI / 2 + Math.sin(t * 0.6) * 1.3 }) },
    { id: 'shroud', art: 'enemy.shroud', states: ['idle', 'move', 'attack', 'pulse', 'hurt', 'death'] },
    { id: 'tumbler', art: 'enemy.tumbler', states: ['idle', 'move', 'curl', 'roll', 'uncurl', 'attack', 'hurt', 'death'] },
    { id: 'psion', art: 'enemy.psion', states: ['idle', 'move', 'attack', 'blink_out', 'blink_in', 'hurt', 'death'] },
  );
  void withLight; void shot; void teeth;
})();
