/* =====================================================================
   PROPOSALS · THE RIMEMAW — the Cryo Vault's guardian (not in the game).
   A thawed vault specimen half-frozen in its own ice cyst: frost-bitten
   violet chitin, four acid eyes, a fanged maw that breathes frost, two
   ice-pick forearms, a crown of ice crystals, and an anglerfish lure
   whose magenta bulb fires the beam. Front view (like the Crucible).

   boss.rimemaw   s.look -1..1 (eyes and lure follow the target / beam),
                  s.p2 = cyst shattered (it burrows from then on).
   obstacle.rime_spikes   the ice walls its claw-slams raise (tile art).
   K.frostOrb  K.icicle  K.burrowMound  K.rimeSpikes  — game-side pieces.
   K.RIMEMAW.bulb(look) — the lure bulb in boss-local coords: the game
   fires the beam from exactly here.

   (Hades: Lernie's anchored arena fight and a Fury's ground cracks.
    Hades II: Scylla's sweeping spotlight. Gungeon: Beholster's beam and
    bullet blooms, the ceiling drops of the Gorgun's room.)
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, K = ART.NEXT, BK = ART.BOSS_KIT;
  const PI = Math.PI, TAU = PI * 2;
  const { seg, lerp, clamp, bump, easeIn, easeOut, easeOutBack, wobble, hash } = A;
  const { eye, tube, puff, floorRing, teeth } = K;

  const ICE = { dd: '#2a5a7a', d: '#4f8fb4', b: '#8cc8e6', l: '#c4ecfa', ll: '#f2fcff', rgb: '160,225,255' };
  const DEEP = { dd: '#173a56', d: '#2b5f84', b: '#4f8fb4', l: '#8cc8e6', ll: '#d6f2ff' }; // the cyst's thick ice
  const RIME = { d: '#9fbfd6', b: '#d6ecf8', l: '#ffffff' };
  const MIST = { b: '#d8ecf8', l: '#ffffff' };
  const frostbit = (R) => D.tintRamp(R.chitin, '#5f86b0', 0.32); // violet chitin, frost-bitten blue

  const bossTint = (s) => {
    if (s.state === 'hurt') return { color: '#ffffff', a: 0.55 * (1 - seg(s.p, 0.2, 1)) };
    if (s.state === 'death') return s.p < 0.5 ? { color: '#d6f2ff', a: 0.15 + 0.55 * seg(s.p, 0, 0.45) } : null; // freezing solid
    return s.flash > 0 ? { color: '#ffffff', a: s.flash } : null;
  };

  // an elongated ice crystal from (x,y) toward ang
  function shard(c, x, y, len, w, ang, ramp = ICE, lw = 2) {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    const pts = [x + nx * w, y + ny * w, x + dx * len * 0.7 + nx * w * 0.82, y + dy * len * 0.7 + ny * w * 0.82, x + dx * len, y + dy * len,
      x + dx * len * 0.7 - nx * w * 0.82, y + dy * len * 0.7 - ny * w * 0.82, x - nx * w, y - ny * w];
    D.solid(c, (cc) => D.poly(cc, pts), ramp, { k: Math.max(0.8, w * 0.28), h: 0.6, lw, decal: (cc) => {
      cc.strokeStyle = D.rgba(ramp.ll || '#ffffff', 0.6); cc.lineWidth = Math.max(0.8, w * 0.16);
      cc.beginPath(); cc.moveTo(x + nx * w * 0.25, y + ny * w * 0.25); cc.lineTo(x + dx * len * 0.86 + nx * w * 0.1, y + dy * len * 0.86 + ny * w * 0.1); cc.stroke();
    } });
  }
  function crackLines(c, x, y, n, seed, size, col = 'rgba(255,255,255,0.85)', lw = 1.4) {
    c.save(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      let px = x + (hash(seed + i * 3.1) - 0.5) * size * 1.6, py = y + (hash(seed + i * 5.3) - 0.5) * size * 0.7, a = hash(seed + i * 7.7) * TAU;
      c.beginPath(); c.moveTo(px, py);
      for (let k = 0; k < 4; k++) { a += (hash(seed + i + k * 2.9) - 0.5) * 1.4; px += Math.cos(a) * size * 0.16; py += Math.sin(a) * size * 0.1; c.lineTo(px, py); }
      c.stroke();
    }
    c.restore();
  }

  /* ---------------------------------------------------------- the body */
  const BULB_Y = -232;
  K.RIMEMAW = { bulb: (look = 0) => [look * 24, BULB_Y], BULB_Y };
  function rimemawBody(c, R, o = {}) {
    const t = o.t || 0, look = o.look || 0, by = -(o.rear || 0) * 22, maw = o.maw || 0, lift = o.lift || 0;
    const CH = frostbit(R), lx = look * 8;
    // crown of ice crystals behind the dome
    for (const [x, y, len, ang, w] of [[-76, -146, 44, -2.5, 8], [-50, -176, 62, -2.08, 10], [-20, -196, 50, -1.8, 8], [20, -196, 50, -1.34, 8], [50, -176, 62, -1.06, 10], [76, -146, 44, -0.64, 8]]) {
      D.glow(c, x + Math.cos(ang) * len * 0.6, y + by + Math.sin(ang) * len * 0.6, len * 0.7, ICE.rgb, 0.2 + 0.08 * Math.sin(t * 2 + x));
      shard(c, x, y + by, len, w, ang);
    }
    // the dome: head and thorax in one, frost-bitten chitin
    const dome = (cc) => D.blobPath(cc, [-94, -96 + by, -86, -152 + by, -52, -192 + by, 0, -206 + by, 52, -192 + by, 86, -152 + by, 94, -96 + by, 72, -66 + by, 0, -58 + by, -72, -66 + by]);
    D.solid(c, dome, CH, { k: 4, h: 1.6, decal: (cc) => {
      // plate seams
      cc.strokeStyle = D.rgba(CH.dd, 0.55); cc.lineWidth = 2; cc.lineCap = 'round';
      for (const [a0, a1, r] of [[-2.7, -0.45, 96], [-2.55, -0.6, 70]]) { cc.beginPath(); cc.ellipse(0, -96 + by, r, r * 0.95, 0, a0, a1); cc.stroke(); }
      // highlights (upper-left) and rime frosting on the top
      cc.fillStyle = CH.l; cc.beginPath(); D.ell(cc, -48, -176 + by, 22, 7, -0.5); cc.fill();
      cc.fillStyle = CH.ll; cc.beginPath(); D.ell(cc, -52, -178 + by, 9, 2.6, -0.5); cc.fill();
      for (let i = 0; i < 7; i++) { cc.fillStyle = D.rgba(RIME.b, 0.75); cc.beginPath(); D.ell(cc, -66 + i * 22, -190 + by + Math.abs(i - 3) * 9 + hash(i) * 4, 10 + hash(i * 3) * 6, 4, 0); cc.fill(); }
      // magenta frost-burn glowing through cracks in the shell (phase 2)
      if (o.p2) { cc.strokeStyle = D.rgba(R.crystal.l, 0.8); cc.lineWidth = 2.2; for (const [x0, y0, x1, y1] of [[-70, -120, -40, -150], [60, -110, 30, -160], [-10, -180, 14, -150]]) { cc.beginPath(); cc.moveTo(x0, y0 + by); cc.lineTo((x0 + x1) / 2 + 6, (y0 + y1) / 2 + by); cc.lineTo(x1, y1 + by); cc.stroke(); } }
    } });
    // brow ridge
    D.solid(c, (cc) => D.blobPath(cc, [-62 + lx, -160 + by, -30 + lx, -172 + by, 0 + lx, -166 + by, 30 + lx, -172 + by, 62 + lx, -160 + by, 30 + lx, -158 + by, 0 + lx, -154 + by, -30 + lx, -158 + by]), CH, { k: 1.6, h: 0.8, lw: 2 });
    // four acid eyes: two big, two small
    const ang = o.angry ?? 0.6, lk = [look, 0.35];
    eye(c, -30 + lx, -146 + by, 10, { R, look: lk, lid: o.lid || 0, brow: -0.5 * ang, lidCol: CH.b });
    eye(c, 30 + lx, -146 + by, 10, { R, look: lk, lid: o.lid || 0, brow: 0.5 * ang, lidCol: CH.b });
    eye(c, -60 + lx * 0.8, -132 + by, 6, { R, look: lk, lid: o.lid || 0, brow: -0.4 * ang, lidCol: CH.b });
    eye(c, 60 + lx * 0.8, -132 + by, 6, { R, look: lk, lid: o.lid || 0, brow: 0.4 * ang, lidCol: CH.b });
    // the maw: frost breath glowing in the throat, fangs top and bottom
    const mx = lx * 0.6, mcy = -102 + by + maw * 9, mrx = 42 + maw * 6, mry = 8 + maw * 19;
    D.glow(c, mx, mcy, 50 + maw * 40, ICE.rgb, 0.25 + maw * 0.55);
    D.flat(c, (cc) => D.ell(cc, mx, mcy, mrx, mry), '#160c1e', { lw: 2.2 });
    D.fill(c, (cc) => D.ell(cc, mx, mcy + mry * 0.3, mrx * 0.7, mry * 0.5), D.mix(R.flesh.dd, ICE.b, 0.25 + maw * 0.45));
    D.fill(c, (cc) => D.ell(cc, mx, mcy + mry * 0.25, mrx * 0.36, mry * 0.24), D.mix(ICE.l, '#ffffff', maw * 0.6));
    teeth(c, mx - mrx * 0.86, mcy - mry * 0.72, mrx * 1.72, 7, 9 + maw * 5, R);
    teeth(c, mx - mrx * 0.7, mcy + mry * 0.78, mrx * 1.4, 6, 6 + maw * 4, R, true);
    // mandible plate under the mouth
    D.solid(c, (cc) => D.blobPath(cc, [mx - 50, mcy + mry - 2, mx, mcy + mry + 14, mx + 50, mcy + mry - 2, mx + 30, mcy + mry + 4, mx - 30, mcy + mry + 4]), CH, { k: 1.4, h: 0.6, lw: 2 });
    // frost mist from the mouth (always a little)
    const mistK = 0.35 + (o.mist || 0);
    for (let i = 0; i < 4; i++) { const q = (t * 0.55 + i / 4) % 1, sd = i % 2 ? 1 : -1; puff(c, mx + sd * (10 + q * 26), mcy + 8 + q * 30, 4 + q * 9, mistK * 0.6 * (1 - q), MIST); }
    // the lure: a stalk from the brow arching forward, magenta crystal bulb
    const [bx, byL] = [look * 24, BULB_Y + by + Math.sin(t * 2.2) * 2 * (1 - (o.lure || 0))];
    const lure = o.lure || 0;
    tube(c, CH, 0, -196 + by, look * 6 - 16, -280 + by, bx, byL - 14, 9, 5, 2);
    D.glow(c, bx, byL, 26 + 44 * lure, R.crystal.rgb, 0.5 + 0.5 * lure);
    D.solid(c, (cc) => D.radialBlob(cc, bx, byL, 14 + lure * 2, 15 + lure * 2, 6, (i) => (i % 2 ? 0.84 : 1.08)), { d: R.crystal.d, b: D.mix(R.crystal.b, '#ffffff', lure * 0.35), l: R.crystal.l }, { k: 2.4, h: 0.9, lw: 2.2 });
    c.beginPath(); D.circ(c, bx - 4, byL - 4, 3.5 + lure * 2); c.fillStyle = D.rgba('#ffffff', 0.7 + 0.3 * lure); c.fill();
    if (lure > 0.6) D.star(c, bx, byL, 9 + 12 * (lure - 0.6) / 0.4, D.rgba('#ffffff', 0.95), 4, 0.22, t * 4);
    return { lift };
  }
  // ice-pick forearms: rest planted in the floor beside the cyst; lift 0..1 raises them overhead
  function rimemawArms(c, R, o = {}) {
    const by = -(o.rear || 0) * 22, L = o.lift || 0, CH = frostbit(R);
    for (const sd of [-1, 1]) {
      const sh = [sd * 78, -118 + by], el = [sd * lerp(140, 156, L), lerp(-96, -150, L) + by];
      const wr = [sd * lerp(122, 128, L), lerp(-52, -188, L) + by], tip = [sd * lerp(104, 98, L), lerp(10, -250, L) + by];
      tube(c, CH, sh[0], sh[1], (sh[0] + el[0]) / 2, sh[1] - 20, el[0], el[1], 28, 20, 2.2);
      tube(c, CH, el[0], el[1], el[0] + sd * 8, (el[1] + wr[1]) / 2, wr[0], wr[1], 20, 15, 2.2);
      D.solid(c, (cc) => D.circ(cc, el[0], el[1], 9), R.flesh, { k: 1.4, lw: 1.8 });
      const ang = Math.atan2(tip[1] - wr[1], tip[0] - wr[0]), len = Math.hypot(tip[0] - wr[0], tip[1] - wr[1]);
      D.glow(c, (wr[0] + tip[0]) / 2, (wr[1] + tip[1]) / 2, 34, ICE.rgb, 0.25);
      shard(c, wr[0], wr[1], len, 12, ang, ICE, 2.2);
      // a cuff of rime where the pick grows out of the wrist
      D.solid(c, (cc) => D.radialBlob(cc, wr[0], wr[1], 11, 9, 7, (i) => 0.8 + 0.3 * hash(i * 3 + sd)), RIME, { k: 0.8, h: 0.4, lw: 1.6 });
    }
  }
  // the cyst: a jagged block of old ice the specimen is still frozen into (phase 1)
  function cyst(c, o = {}) {
    const crack = o.crack || 0, t = o.t || 0;
    const pts = [-112, 4, -122, -52, -108, -118, -86, -84, -60, -98, -34, -76, -6, -92, 22, -70, 52, -96, 82, -78, 106, -124, 122, -56, 114, 4];
    const path = (cc) => D.rpoly(cc, pts, 4);
    D.solid(c, path, DEEP, { k: 3, h: 1.2, lw: 2.4, decal: (cc) => {
      // the specimen's frozen lower half, dim inside the ice
      cc.fillStyle = 'rgba(40,20,64,0.42)'; cc.beginPath(); D.ell(cc, 0, -34, 86, 36); cc.fill();
      // facets and inner light
      cc.strokeStyle = D.rgba(ICE.l, 0.45); cc.lineWidth = 1.6;
      for (const [x0, y0, x1, y1] of [[-102, -74, -80, 0], [-52, -90, -40, 0], [8, -94, 14, 0], [70, -86, 60, 0], [-72, -62, -20, -20], [38, -68, 90, -20]]) { cc.beginPath(); cc.moveTo(x0, y0); cc.lineTo(x1, y1); cc.stroke(); }
      D.glow(cc, -30, -44, 70, ICE.rgb, 0.28 + 0.06 * Math.sin(t * 1.6));
      cc.fillStyle = 'rgba(255,255,255,0.28)'; cc.fillRect(-96, -60, 5, 52); cc.fillRect(-84, -50, 3, 40);
      for (let i = 0; i < 9; i++) { cc.beginPath(); D.circ(cc, -90 + hash(i) * 180, -10 - hash(i * 3) * 60, 1.4 + hash(i * 2) * 2); cc.fillStyle = 'rgba(255,255,255,0.45)'; cc.fill(); }
      if (crack > 0) crackLines(cc, 0, -40, Math.ceil(crack * 7), 31, 110, `rgba(255,255,255,${0.6 + 0.4 * crack})`, 1.2 + crack);
    } });
    // frosted rim along the jagged top: a pale band just inside the edge
    c.save(); c.beginPath(); path(c); c.clip();
    c.beginPath(); for (let i = 2; i < pts.length - 2; i += 2) (i === 2 ? c.moveTo(pts[i], pts[i + 1] + 4) : c.lineTo(pts[i], pts[i + 1] + 4));
    c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = D.rgba(RIME.b, 0.85); c.stroke();
    c.restore();
    for (const [x, y] of [[-108, -118], [106, -124], [-6, -92]]) D.star(c, x + 4, y + 14, 4 + 2 * Math.sin(t * 2 + x), D.rgba('#ffffff', 0.8), 4, 0.3);
  }
  // phase 2: the cyst is gone — underbelly, stubby legs, shards of the old ice stuck in the floor
  function thawedBase(c, R, o = {}) {
    const by = -(o.rear || 0) * 22, t = o.t || 0, CH = frostbit(R);
    for (const [x, y, len, ang, w] of [[-124, 6, 40, -2.0, 9], [-96, 14, 30, -1.7, 7], [104, 12, 36, -1.2, 9], [128, 4, 28, -0.9, 7], [-40, 18, 22, -1.9, 6], [52, 18, 24, -1.3, 6]]) shard(c, x, y, len, w, ang, DEEP, 2);
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
      const st = Math.sin(t * 3 + i * 2 + (sd > 0 ? PI : 0)) * 2;
      tube(c, CH, sd * (40 + i * 18), -48 + by, sd * (62 + i * 22), -36 + by, sd * (72 + i * 22), -2 + st, 14 - i * 2, 7, 2);
    }
    const BELLY = D.tintRamp(R.flesh, '#2b5f84', 0.55);
    D.solid(c, (cc) => D.ell(cc, 0, -54 + by, 82, 30), BELLY, { k: 2.4, decal: (cc) => { for (let i = 0; i < 4; i++) { cc.strokeStyle = D.rgba(BELLY.dd, 0.45); cc.lineWidth = 1.6; cc.beginPath(); cc.ellipse(0, -60 + by + i * 8, 70 - i * 10, 10, 0, 0.2, PI - 0.2); cc.stroke(); } cc.fillStyle = D.rgba(RIME.b, 0.6); cc.beginPath(); D.ell(cc, -40, -70 + by, 18, 5); cc.fill(); } });
  }
  function rimemaw(c, R, o) {
    if (o.p2) thawedBase(c, R, o);
    rimemawBody(c, R, o);
    if (!o.p2) cyst(c, o);
    rimemawArms(c, R, o);
  }

  ART.register({
    id: 'boss.rimemaw', cat: 'bosses', name: 'The Rimemaw', proposal: true,
    role: 'Cryo Vault guardian: a thawed specimen in an ice cyst. Claw-slams raise lines of ice spikes that stay as cover; its lure sweeps a beam the ice blocks; spits shard blooms (shoot them to pop them early); shakes icicles from the ceiling. Phase 2: the cyst shatters and it burrows under the floor, erupting somewhere new.',
    box: [-180, -300, 180, 40],
    tint: bossTint,
    variants: ['Base', 'Elite'],
    states: {
      idle: { dur: 2.2, loop: true, frames: 12 },
      move: { dur: 2.2, loop: true, frames: 12 },
      slam: { dur: 1.1, loop: false, frames: 14 },
      lure: { dur: 1.0, loop: false, frames: 12 },
      beam: { dur: 0.5, loop: true, frames: 6 },
      spit: { dur: 0.9, loop: false, frames: 12 },
      roar: { dur: 1.2, loop: false, frames: 14 },
      burrow: { dur: 0.9, loop: false, frames: 12 },
      surface: { dur: 0.8, loop: false, frames: 10 },
      enrage: { dur: 1.6, loop: false, frames: 16 },
      hurt: { dur: 0.25, loop: false, frames: 4 },
      death: { dur: 2.2, loop: false, frames: 20 },
    },
    draw(c, s) {
      const R = K.RAMPS(s), p = s.p, t = s.time ?? s.t;
      const o = { t, look: s.look ?? 0, p2: !!s.p2, maw: 0, lift: 0, rear: 0, lure: 0, mist: 0, angry: 0.6, lid: 0, crack: s.p2 ? 1 : 0 };
      let bx = 0, by = 0, sx = 1, sy = 1, sink = 0;
      const chips = (q, n, spread, seed) => { if (q <= 0 || q >= 1) return; for (let i = 0; i < n; i++) { const a = -PI * hash(seed + i), d = spread * easeOut(q) * (0.5 + hash(seed + i * 3) * 0.5); c.save(); c.translate(Math.cos(a) * d * 1.3, Math.sin(a) * d * 0.7 - 30 * bump(q)); c.globalAlpha *= 1 - q; D.solid(c, (cc) => D.rpoly(cc, [-6, -4, 6, -5, 7, 3, -5, 5], 1.5), ICE, { k: 0.6, h: 0.3, lw: 1.3 }); c.restore(); } };
      if (s.state === 'death') {
        const freeze = seg(p, 0, 0.45), boom = seg(p, 0.45, 0.62), out = 1 - seg(p, 0.86, 1);
        o.lid = freeze * 0.6; o.angry = -0.3; o.maw = 0.6 * (1 - freeze); o.mist = 0;
        if (p < 0.47) {
          D.shadow(c, 0, 4, 130, 30, 0.34);
          c.save(); c.translate(Math.sin(t * 70) * 3 * freeze, 0); rimemaw(c, R, o); c.restore();
          crackLines(c, 0, -120, Math.ceil(freeze * 9), 77, 150, `rgba(255,255,255,${freeze})`, 1.6);
        }
        // shattered: a heap of ice and a few chitin plates where it stood
        c.save(); c.globalAlpha *= out;
        if (p >= 0.45) for (let i = 0; i < 12; i++) shard(c, -110 + hash(i * 2.3) * 220, 6 + hash(i * 1.7) * 14, 18 + hash(i) * 30, 6 + hash(i * 3) * 5, -PI / 2 + (hash(i * 5.1) - 0.5) * 1.6, i % 3 ? ICE : DEEP, 1.8);
        c.restore();
        if (boom > 0 && boom < 1) { D.glow(c, 0, -120, 220, ICE.rgb, 1 - boom); BK.debris(c, 0, -120, 22, boom, 9, ICE, 300); BK.debris(c, 0, -120, 8, boom, 4, frostbit(R), 220); }
        return;
      }
      if (s.state === 'idle' || s.state === 'move') { by = Math.sin(p * TAU) * 1.5; sy = 1 + 0.012 * Math.sin(p * TAU); sx = 2 - sy; o.lid = 0.8 * bump(seg(p, 0.9, 0.97)); o.maw = 0.15 + 0.1 * Math.sin(p * TAU); }
      else if (s.state === 'slam') {
        const up = seg(p, 0, 0.45), down = seg(p, 0.45, 0.52), rec = seg(p, 0.6, 1);
        o.lift = easeOutBack(up) * (1 - easeIn(down)); o.rear = 0.6 * up * (1 - down); o.maw = 0.5 * up * (1 - down) + 0.4 * bump(seg(p, 0.5, 0.7)); o.angry = 1;
        by = 5 * bump(seg(p, 0.5, 0.62)); sy = 1 - 0.05 * bump(seg(p, 0.5, 0.62)); sx = 2 - sy; void rec;
        if (p < 0.5) for (const sd of [-1, 1]) floorRing(c, sd * 112, 6, 30, 9, seg(p, 0.1, 0.25), ICE.rgb, t);
        const cq = seg(p, 0.5, 0.85); if (cq > 0 && cq < 1) for (const sd of [-1, 1]) { c.save(); c.translate(sd * 112, 0); chips(cq, 6, 50, 11 + sd); c.restore(); }
      } else if (s.state === 'lure') { o.lure = easeIn(p); o.angry = 0.9; o.maw = 0.2; by = -2 * p; o.lid = 0; }
      else if (s.state === 'beam') { o.lure = 1; o.angry = 1; o.maw = 0.3; bx = Math.sin(t * 90) * 0.8; o.mist = 0.4; }
      else if (s.state === 'spit') {
        const back = seg(p, 0, 0.45), fwd = seg(p, 0.45, 0.6);
        o.rear = 0.8 * back * (1 - fwd); o.maw = back * 0.6 + bump(seg(p, 0.45, 0.85)) * 0.8; by = 6 * fwd * (1 - seg(p, 0.6, 1)); o.angry = 1;
        if (fwd > 0 && fwd < 1) D.glow(c, 0, -100, 80, R.crystal.rgb, 1 - fwd);
      } else if (s.state === 'roar') {
        const up = seg(p, 0, 0.3), hold = seg(p, 0.3, 0.85);
        o.rear = easeOutBack(up) * (1 - seg(p, 0.85, 1)); o.maw = up; o.angry = 1; o.mist = 1; bx = Math.sin(t * 60) * 2 * hold * (1 - hold);
        if (hold > 0) for (let i = 0; i < 3; i++) { const q = (hold * 2 + i / 3) % 1; c.save(); c.globalAlpha *= (1 - q) * 0.7; c.beginPath(); D.ell(c, 0, -104 - o.rear * 22, 50 + q * 140, 14 + q * 40); c.lineWidth = 3; c.strokeStyle = `rgba(${ICE.rgb},0.8)`; c.stroke(); c.restore(); }
      } else if (s.state === 'burrow') { sink = easeIn(seg(p, 0.12, 1)); o.lid = 0.3; o.maw = 0.2; bx = Math.sin(t * 50) * 3 * (1 - sink); }
      else if (s.state === 'surface') { sink = 1 - easeOutBack(seg(p, 0, 0.55)); o.maw = 0.9 * bump(seg(p, 0.2, 0.9)); o.angry = 1; }
      else if (s.state === 'enrage') {
        const crk = seg(p, 0, 0.4), burst = seg(p, 0.4, 0.55), roar = seg(p, 0.55, 1);
        o.p2 = burst > 0; o.crack = crk; o.maw = roar > 0 ? bump(roar) : 0.3 * crk; o.angry = 1; o.rear = 0.5 * bump(roar); o.mist = roar;
        bx = Math.sin(t * 60) * 3 * crk * (1 - burst);
        if (burst > 0 && burst < 1) { D.glow(c, 0, -60, 200, ICE.rgb, 1 - burst); BK.debris(c, 0, -50, 18, burst * 0.9 + 0.05, 5, DEEP, 280); }
      } else if (s.state === 'hurt') { const w = wobble(s.t, 3, 8); sx = 1 + 0.035 * w; sy = 1 - 0.035 * w; o.lid = 0.5; }
      // sinking into / bursting out of the floor: clip at the floor line, break the ice around it
      if (sink > 0) {
        const hole = Math.min(1, sink * 3) * (s.state === 'surface' ? 1 - seg(p, 0.6, 1) : 1);
        c.save(); c.globalAlpha *= hole; D.fill(c, (cc) => D.radialBlob(cc, 0, 2, 120, 30, 14, (i) => 0.85 + 0.25 * hash(i * 2.1)), 'rgba(16,30,46,0.75)'); c.restore();
        chips(s.state === 'surface' ? seg(p, 0, 0.7) : seg(p, 0.1, 0.8), 10, 120, 21);
      } else D.shadow(c, 0, 4, 130, 30, 0.34);
      c.save();
      if (sink > 0) { c.beginPath(); c.rect(-400, -600, 800, 606); c.clip(); }
      c.translate(bx, by + sink * 250); c.scale(sx, sy); rimemaw(c, R, o);
      c.restore();
    },
  });

  /* ---------------------------------------------------------- game-side pieces */
  // a cluster of ice spikes: q 0..1 = rising out of the floor, crack 0..3
  K.rimeSpikes = function (c, x, y, q = 1, t = 0, crack = 0, seed = 1) {
    const rise = easeOutBack(clamp(q)), k = clamp(q * 1.4);
    c.save(); c.translate(x, y);
    D.shadow(c, 0, 0, 30 * k, 8 * k, 0.32);
    D.solid(c, (cc) => D.radialBlob(cc, 0, -2, 30 * k, 10 * k, 10, (i) => 0.8 + 0.3 * hash(seed + i)), RIME, { k: 0.8, h: 0.4, lw: 1.4 });
    if (rise > 0.02) {
      const lean = (hash(seed) - 0.5) * 0.3;
      shard(c, -16, -2, 34 * rise, 8, -PI / 2 - 0.42 + lean, ICE, 2);
      shard(c, 17, -1, 30 * rise, 7, -PI / 2 + 0.4 + lean, ICE, 2);
      shard(c, 0, 0, 60 * rise, 11, -PI / 2 + lean * 0.5, ICE, 2.2);
      if (crack > 0) crackLines(c, 0, -26 * rise, crack * 2, seed * 7, 34, 'rgba(255,255,255,0.9)', 1.2);
      const g = 0.5 + 0.5 * Math.sin(t * 2 + seed);
      D.glow(c, 0, -30 * rise, 30, ICE.rgb, 0.15 + 0.1 * g);
      D.star(c, -4, -46 * rise, 3 + 2 * g, D.rgba('#ffffff', 0.7 * g), 4, 0.3);
    }
    c.restore();
  };
  ART.register({
    id: 'obstacle.rime_spikes', cat: 'rooms', name: 'Rime Spikes', proposal: true,
    role: 'Raised by the Rimemaw\'s claw-slams. Solid cover that blocks shots and its beam; 3 hits (or a grenade) break it, and it thaws on its own after a few seconds.',
    box: [-40, -84, 40, 12],
    states: { idle: { dur: 2, loop: true, frames: 2 }, break: { dur: 0.45, loop: false, frames: 6 }, broken: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t;
      if (s.state === 'break' || s.state === 'broken') {
        const q = s.state === 'break' ? s.p : 1;
        for (let i = 0; i < 8; i++) { const a = hash(i * 3) * TAU, d = q * (12 + hash(i) * 18); c.save(); c.translate(Math.cos(a) * d, -4 + Math.sin(a) * d * 0.4 - (1 - q) * 26 * bump(q)); c.globalAlpha *= s.state === 'broken' ? 0.7 : 1; D.solid(c, (cc) => D.rpoly(cc, [-5, -3, 5, -4, 6, 3, -4, 4], 1.5), ICE, { k: 0.6, h: 0.3, lw: 1.3 }); c.restore(); }
        return;
      }
      K.rimeSpikes(c, 0, 0, 1, t, s.variant || 0, 3);
    },
  });
  // a shard bloom: an ice shell around a magenta core; fuse 0..1 — cracks and glows, then bursts
  K.frostOrb = function (c, x, y, r, t, fuse = 0, R) {
    const E = (R && R.shot) || P.enemyShot, warn = fuse > 0.7 ? 0.5 + 0.5 * Math.sin(t * 40) : 0;
    D.glow(c, x, y, r * (2.4 + fuse * 1.2), E.rgb, 0.45 + 0.4 * fuse + 0.2 * warn);
    D.solid(c, (cc) => D.radialBlob(cc, x, y, r, r * 0.92, 6, (i) => (i % 2 ? 0.88 : 1.08) + 0.03 * Math.sin(t * 6 + i)), ICE, { k: r * 0.28, h: 0.8, lw: 2 });
    c.beginPath(); D.circ(c, x, y + 1, r * (0.42 + 0.18 * fuse)); c.fillStyle = D.mix(E.b, E.core, fuse * 0.6 + warn * 0.4); c.fill();
    c.beginPath(); D.circ(c, x - 1, y, r * 0.2); c.fillStyle = E.core; c.fill();
    if (fuse > 0.35) crackLines(c, x, y, Math.ceil((fuse - 0.35) * 8), 13, r * 1.2, `rgba(255,255,255,${0.5 + 0.5 * fuse})`, 1.1);
    D.star(c, x - r * 0.4, y - r * 0.45, r * 0.3, D.rgba('#ffffff', 0.85), 4, 0.3, t * 2);
  };
  ART.register({
    id: 'enemy.rime_bloom', cat: 'projectiles', name: 'Shard Bloom', proposal: true,
    role: 'Spat by the Rimemaw: drifts toward you and bursts into a ring of rounds when its fuse runs out. Shot down first, it shatters harmlessly.',
    box: [-30, -70, 30, 10],
    states: { idle: { dur: 1, loop: true, frames: 6 }, death: { dur: 0.3, loop: false, frames: 4 } },
    draw(c, s) { const t = s.time ?? s.t; D.shadow(c, 0, 0, 13, 5, 0.3); K.frostOrb(c, 0, -40, 18, t, s.fuse || 0, K.RAMPS(s)); },
  });
  // a falling icicle (tip at the bottom)
  K.icicle = function (c, x, y, t) {
    D.glow(c, x, y - 18, 22, ICE.rgb, 0.4);
    shard(c, x, y - 40, 44, 7, PI / 2, ICE, 2);
    D.solid(c, (cc) => D.ell(cc, x, y - 42, 9, 4), RIME, { k: 0.6, h: 0.3, lw: 1.3 });
  };
  // where the burrowing Rimemaw is under the ice: a moving bulge of cracked ice and chips
  K.burrowMound = function (c, x, y, t, a = 1) {
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(1.4, 1.4); c.translate(-x, -y);
    D.fill(c, (cc) => D.radialBlob(cc, x, y, 44, 16, 12, (i) => 0.8 + 0.3 * hash(i + Math.floor(t * 12))), 'rgba(20,40,60,0.45)');
    D.solid(c, (cc) => D.radialBlob(cc, x, y - 6, 30, 12, 9, (i) => 0.8 + 0.3 * hash(i * 2 + Math.floor(t * 10))), RIME, { k: 0.8, h: 0.4, lw: 1.4 });
    for (let i = 0; i < 4; i++) { const q = (t * 3 + i / 4) % 1, ang = hash(i * 7 + Math.floor(t * 3 + i / 4)) * PI + PI; c.save(); c.translate(x + Math.cos(ang) * q * 34, y - 8 + Math.sin(ang) * q * 30 + q * q * 30); c.globalAlpha *= 1 - q; D.solid(c, (cc) => D.rpoly(cc, [-4, -3, 4, -3, 5, 2, -3, 3], 1.2), ICE, { k: 0.5, h: 0.3, lw: 1.1 }); c.restore(); }
    crackLines(c, x, y, 3, Math.floor(t * 6), 50, 'rgba(255,255,255,0.7)', 1.2);
    c.restore();
  };

  /* ---------------------------------------------------------- its arena + showcase entries */
  K.MAPS.rimemaw_arena = {
    theme: 'cryo', name: 'Specimen Hall', kind: 'boss',
    blurb: 'Boss arena: the Rimemaw sits in the middle, two cryo pods at its shoulders (shatter one to freeze it), two more low for cover, ice on both flanks.',
    rows: ['.............', '.##.P...P.##.', '.##.......##.', '.............', '.##.......##.', '.##P.....P##.', '.............'],
  };
  K.bosses.push(
    { id: 'rimemaw', art: 'boss.rimemaw', states: ['idle', 'slam', 'lure', 'beam', 'spit', 'roar', 'enrage', 'hurt', 'death'], extra: (t) => ({ look: Math.sin(t * 0.8) * 0.8 }) },
    { id: 'rimemaw_p2', art: 'boss.rimemaw', label: 'thawed', states: ['idle', 'slam', 'burrow', 'surface', 'beam'], extra: (t) => ({ p2: true, look: Math.sin(t * 0.8) * 0.8 }) },
  );
})();
