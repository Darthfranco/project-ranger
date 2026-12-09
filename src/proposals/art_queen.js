/* =====================================================================
   PROPOSALS · THE HIVE QUEEN, reimagined (not in the game: the real
   final boss is still boss.brood_queen). One creature, three forms:

   I   THE COURT     a grounded empress: folded wings worn as a gown,
                     ivory crown, two scythe forelimbs, the Hive Heart
                     cradled at her chest.
   II  ASCENSION     the gown tears open into four wings; she flies, the
                     segmented abdomen and stinger hang beneath her.
   III DEATH THROES  crown shattered, wings torn, the Heart cracked open
                     and blazing (it fires the beams).

   boss.hive_queen   s.lift (px above the floor, the AI drives it),
                     s.form 1|2|3, s.look -1..1.
   enemy.queen_egg   the eggs she lays (hatch unless shot).
   K.stinger  K.hiveTide  K.queenSlash — game-side pieces.
   K.QUEEN.core(form, lift) / K.QUEEN.tip(lift) — where the Heart and the
   stinger are in boss-local coords (the game fires from exactly there).
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, K = ART.NEXT, BK = ART.BOSS_KIT;
  const PI = Math.PI, TAU = PI * 2;
  const { seg, lerp, clamp, bump, easeIn, easeOut, easeOutBack, wobble, hash } = A;
  const { tube, puff, floorRing, wing } = K;

  const CAPE = { dd: '#1d0f29', d: '#341a48', b: '#52296c', l: '#7a4596', ll: '#a978c2' }; // folded wings, worn as a gown
  const IVORY = { dd: '#6a604e', d: '#a49880', b: '#d8ceb4', l: '#f2ead6', ll: '#ffffff' };
  const WING = 'rgba(190,164,228,0.42)', WING_TORN = 'rgba(176,146,212,0.32)';

  const tint = (s) => {
    if (s.state === 'hurt') return { color: '#ffffff', a: 0.5 * (1 - seg(s.p, 0.2, 1)) };
    if (s.state === 'death') return s.p < 0.55 ? { color: '#fff3d6', a: 0.1 + 0.5 * seg(s.p, 0.2, 0.55) } : null;
    return s.flash > 0 ? { color: '#ffffff', a: s.flash } : null;
  };

  /* ---------------------------------------------------------- anchors */
  const CORE_Y = -128, TIP_Y = -6;
  K.QUEEN = {
    core: (form, lift = 0) => [0, CORE_Y - lift],
    tip: (lift = 0, curl = 0) => [0, TIP_Y + curl * 14 - lift],
  };

  /* ---------------------------------------------------------- pieces */
  // arm poses: elbow E and blade tip T per side (sd = -1 left, 1 right), blended from presets
  const POSE = {
    idle: [[92, -198], [126, -94]],
    raise: [[86, -236], [150, -262]],
    sweep: [[104, -128], [34, -22]],
    cross: [[64, -150], [-36, -66]],
    spread: [[128, -168], [196, -128]],
    droop: [[74, -120], [92, -18]],
  };
  function armPose(o) {
    let [E, T] = POSE.idle.map((v) => v.slice());
    for (const k of ['raise', 'sweep', 'cross', 'spread', 'droop']) {
      const w = clamp(o[k] || 0); if (!w) continue;
      E = [lerp(E[0], POSE[k][0][0], w), lerp(E[1], POSE[k][0][1], w)]; T = [lerp(T[0], POSE[k][1][0], w), lerp(T[1], POSE[k][1][1], w)];
    }
    return [E, T];
  }
  function scythe(c, R, sd, o) {
    const [E, T] = armPose(o), S = [sd * 44, -150];
    const ex = sd * E[0], ey = E[1], tx = sd * T[0], ty = T[1];
    tube(c, R.chitin, S[0], S[1], (S[0] + ex) / 2 + sd * 6, Math.min(S[1], ey) - 10, ex, ey, 18, 13, 2.4);
    // the blade: a long curved ivory-edged scythe from the elbow to the tip
    const mx = (ex + tx) / 2 + sd * 34 * (1 - (o.cross || 0) * 1.6), my = (ey + ty) / 2 - 10;
    const nx = -(ty - ey), ny = tx - ex, nl = Math.hypot(nx, ny) || 1, w = 18;
    const bx = (nx / nl) * w * sd, by = (ny / nl) * w * sd;
    const blade = (cc) => { cc.moveTo(ex - bx, ey - by); cc.quadraticCurveTo(mx - bx * 1.2, my - by * 1.2, tx, ty); cc.quadraticCurveTo(mx + bx * 0.5, my + by * 0.5, ex + bx, ey + by); cc.closePath(); };
    D.solid(c, blade, R.chitin, { k: 2.4, h: 1, lw: 2.6, decal: (cc) => {
      cc.strokeStyle = IVORY.b; cc.lineWidth = 6; cc.lineCap = 'round';
      cc.beginPath(); cc.moveTo(ex + bx * 0.6, ey + by * 0.6); cc.quadraticCurveTo(mx + bx * 0.35, my + by * 0.35, tx, ty); cc.stroke();
      cc.strokeStyle = IVORY.ll; cc.lineWidth = 1.6;
      cc.beginPath(); cc.moveTo(ex + bx * 0.5, ey + by * 0.5); cc.quadraticCurveTo(mx + bx * 0.25, my + by * 0.25, tx, ty); cc.stroke();
    } });
    if (o.edge) D.glow(c, (ex + tx) / 2, (ey + ty) / 2, 46, P.enemyShot.rgb, o.edge * 0.7);
    D.solid(c, (cc) => D.circ(cc, ex, ey, 10), R.chitin, { k: 1.6, h: 0.8, lw: 2.2, decal: (cc) => { cc.fillStyle = R.glow.b; cc.beginPath(); D.circ(cc, ex - 1.5, ey - 1.5, 3.4); cc.fill(); } });
    D.glow(c, ex - 1.5, ey - 1.5, 12, R.glow.rgb, 0.6);
  }
  function wings(c, R, o) {
    const open = o.wing || 0; if (open <= 0.02) return;
    const fl = Math.sin(o.flap || 0), torn = o.form === 3;
    const tintW = torn ? WING_TORN : WING;
    for (const sd of [-1, 1]) {
      const up = -0.55 - 0.42 * fl * (torn ? 0.6 : 1) + (torn ? 0.25 : 0), lo = 0.25 + 0.22 * fl;
      wing(c, sd * 22, -158, (torn ? 150 : 214) * open, torn ? 52 : 70, sd < 0 ? PI - up : up, open, false, tintW);
      wing(c, sd * 20, -136, (torn ? 112 : 160) * open, torn ? 40 : 52, sd < 0 ? PI - lo : lo, open, false, tintW);
      if (torn) for (let i = 0; i < 3; i++) { // ragged tears in the membrane
        const a = sd < 0 ? PI - up : up, d = 60 + i * 30;
        D.line(c, sd * 22 + Math.cos(a) * d, -158 + Math.sin(a) * d, sd * 22 + Math.cos(a) * d + 10 * sd, -158 + Math.sin(a) * d + 14, 'rgba(18,18,20,0.5)', 1.4);
      }
    }
  }
  function abdomen(c, R, o) {
    const curl = o.curl || 0, sway = Math.sin((o.t || 0) * 2.2) * 3 * (1 - curl);
    const n = 6;
    for (let i = n - 1; i >= 0; i--) {
      const q = i / (n - 1), y = lerp(-98, -30 + curl * 16, q), w = lerp(32, 12, q) * (1 + curl * 0.35 * q), x = sway * q * q;
      D.solid(c, (cc) => D.ell(cc, x, y, w, 10 + 2 * (1 - q)), R.chitin, { k: 1.6, h: 0.7, lw: 2.2, decal: (cc) => {
        cc.fillStyle = D.rgba(R.glow.b, 0.35 + 0.25 * (o.brood || 0)); cc.beginPath(); D.ell(cc, x, y + 6, w * 0.7, 2.4); cc.fill();
      } });
    }
    // stinger
    const [, sy] = K.QUEEN.tip(0, curl), x = sway;
    D.solid(c, (cc) => { cc.moveTo(x - 7, sy - 22); cc.quadraticCurveTo(x - 4, sy - 6, x, sy + 4); cc.quadraticCurveTo(x + 4, sy - 6, x + 7, sy - 22); cc.closePath(); }, IVORY, { k: 1, h: 0.5, lw: 2 });
    if (o.sting) { D.glow(c, x, sy, 26, P.enemyShot.rgb, o.sting); D.star(c, x, sy, 7 * o.sting, 'rgba(255,255,255,0.9)', 4, 0.25); }
  }
  function gown(c, R, o) {
    const a = o.form >= 2 ? 0 : 1 - (o.unfold || 0); if (a <= 0.02) return;
    const t = o.t || 0, part = o.part || 0;
    c.save(); c.globalAlpha *= a;
    const brood = o.brood || 0;
    D.glow(c, 0, -4, 90, R.glow.rgb, 0.22 + 0.4 * brood); // the brood's light leaking out under the hem
    for (const sd of [-1, 1]) {
      const sw = Math.sin(t * 1.6 + sd) * 3 + (o.lean || 0) * -10, open = part * 10 + (o.unfold || 0) * 30;
      const pts = [sd * (open * 0.3 - 2), -104, sd * 22, -106, sd * 48, -78, sd * (92 + open) + sw, -2, sd * 72 + sw * 0.8, 4, sd * 50 + sw * 0.6, -2, sd * 26 + sw * 0.4, 4, sd * (open - 2), -1];
      D.solid(c, (cc) => D.rpoly(cc, pts, 6), CAPE, { k: 3, h: 1.2, lw: 2.4, decal: (cc) => {
        // honeycomb: the gown is the hive's own wax; the lower cells glow with the brood
        const hx = 11, hy = 9.5;
        for (let row = 0; row < 11; row++) for (let col = 0; col < 9; col++) {
          const x = sd * (4 + col * hx + (row % 2) * hx / 2), y = -96 + row * hy;
          if (Math.abs(x) > 40 + (y + 104) * 0.5) continue;
          const lit = row > 4 && hash(col * 7 + row * 3 + sd) < 0.35 + 0.3 * brood;
          cc.beginPath(); for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; (k ? cc.lineTo : cc.moveTo).call(cc, x + Math.cos(a) * 5, y + Math.sin(a) * 5); } cc.closePath();
          if (lit) { cc.fillStyle = D.rgba(R.glow.b, (0.25 + 0.5 * brood) * (0.6 + 0.4 * Math.sin(t * 3 + col + row))); cc.fill(); }
          cc.lineWidth = 1; cc.strokeStyle = D.rgba(CAPE.ll, 0.28); cc.stroke();
        }
        cc.strokeStyle = D.rgba(CAPE.ll, 0.5); cc.lineWidth = 1.6; cc.beginPath(); cc.moveTo(sd * 30, -102); cc.quadraticCurveTo(sd * 50, -56, sd * 70 + sw * 0.5, -6); cc.stroke();
      } });
    }
    c.restore();
  }
  function bodice(c, R, o) {
    const torso = (cc) => D.blobPath(cc, [-48, -150, -36, -166, 0, -170, 36, -166, 48, -150, 34, -126, 20, -108, 30, -96, 0, -92, -30, -96, -20, -108, -34, -126]);
    D.solid(c, torso, R.chitin, { k: 2.6, h: 1.2, lw: 2.6, decal: (cc) => {
      cc.strokeStyle = D.rgba(R.chitin.dd, 0.6); cc.lineWidth = 1.8;
      for (const y of [-138, -118]) { cc.beginPath(); cc.moveTo(-30, y); cc.quadraticCurveTo(0, y + 8, 30, y); cc.stroke(); }
      cc.fillStyle = R.chitin.l; cc.beginPath(); D.ell(cc, -24, -152, 12, 4, -0.3); cc.fill();
    } });
    // ivory collar and pauldrons
    D.solid(c, (cc) => { cc.moveTo(-34, -164); cc.quadraticCurveTo(0, -146, 34, -164); cc.quadraticCurveTo(0, -156, -34, -164); cc.closePath(); }, IVORY, { k: 1, h: 0.5, lw: 2 });
    for (const sd of [-1, 1]) {
      D.solid(c, (cc) => D.ell(cc, sd * 46, -154, 17, 13), R.chitin, { k: 1.8, h: 0.9, lw: 2.4, decal: (cc) => { cc.fillStyle = R.chitin.ll; cc.beginPath(); D.ell(cc, sd * 46 - 5, -160, 6, 3); cc.fill(); } });
      D.solid(c, (cc) => { cc.moveTo(sd * 48, -162); cc.lineTo(sd * 70, -180 - (o.crest || 0) * 6); cc.lineTo(sd * 58, -156); cc.closePath(); }, IVORY, { k: 0.8, h: 0.4, lw: 1.8 });
    }
  }
  // the Hive Heart she cradles: magenta crystal; open = cracked and blazing (form III)
  function core(c, R, o) {
    const g = o.core || 0, open = o.form === 3 ? 1 : 0, y = CORE_Y, r = 13 + open * 4 + g * 2;
    D.glow(c, 0, y, 34 + g * 50 + open * 30, R.crystal.rgb, 0.5 + 0.5 * g);
    for (const sd of [-1, 1]) tube(c, R.chitin, sd * 30, -132, sd * 24, -112, sd * 8, y + 12, 8, 5, 1.8); // small hands cradle it
    D.solid(c, (cc) => D.radialBlob(cc, 0, y, r, r * 1.05, 6, (i) => (i % 2 ? 0.86 : 1.07)), { d: R.crystal.d, b: D.mix(R.crystal.b, '#ffffff', g * 0.35), l: R.crystal.l }, { k: 2.4, h: 0.9, lw: 2.2 });
    if (open) {
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 2; c.lineCap = 'round';
      for (const [a, l] of [[-1.2, 12], [0.4, 10], [2.2, 11], [3.6, 9]]) { c.beginPath(); c.moveTo(0, y); c.lineTo(Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
      c.restore();
      D.star(c, 0, y, 10 + 4 * Math.sin((o.t || 0) * 12), 'rgba(255,255,255,0.95)', 4, 0.25, (o.t || 0) * 2);
    } else { c.beginPath(); D.circ(c, -4, y - 4, 3.5); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill(); }
  }
  // the royal collar: a fan of membrane petals on ivory ribs behind her head (torn in form III)
  function collar(c, R, o) {
    const broken = o.form === 3, f = o.crest || 0, t = o.t || 0;
    for (let i = -3; i <= 3; i++) {
      if (broken && (i === -2 || i === 1)) continue;
      const a = -PI / 2 + i * (0.44 + f * 0.04) + Math.sin(t * 1.3 + i) * 0.02, L = (84 + Math.abs(i) * 6) * (1 + f * 0.12) * (broken ? 0.7 + 0.2 * hash(i + 5) : 1);
      const x0 = Math.cos(a) * 22, y0 = -166 + Math.sin(a) * 8, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L * 0.85;
      const nx = -Math.sin(a) * 20, ny = Math.cos(a) * 20;
      D.flat(c, (cc) => { cc.moveTo(x0, y0); cc.quadraticCurveTo(x0 + Math.cos(a) * L * 0.6 + nx, y0 + Math.sin(a) * L * 0.6 + ny, x1, y1); cc.quadraticCurveTo(x0 + Math.cos(a) * L * 0.6 - nx, y0 + Math.sin(a) * L * 0.6 - ny, x0, y0); cc.closePath(); }, broken ? WING_TORN : WING, { lw: 1.8 });
      D.line(c, x0, y0, x1, y1, IVORY.b, 2.6);
      if (!broken) { D.glow(c, x1, y1, 10, R.glow.rgb, 0.5); c.beginPath(); D.circ(c, x1, y1, 2.6); c.fillStyle = R.glow.b; c.fill(); }
    }
  }
  function head(c, R, o) {
    const hy = -192 + (o.bow || 0) * 14, lx = (o.look || 0) * 6, broken = o.form === 3;
    // crown: five ivory spines with an acid gem (snapped short in form III)
    const L = [62, 44, 30];
    for (const [i, x] of [[-2, -22], [-1, -12], [0, 0], [1, 12], [2, 22]]) {
      const len = L[Math.abs(i)] * (1 + (o.crest || 0) * 0.25) * (broken ? (i === 0 ? 0.45 : i % 2 ? 0.7 : 0.5) : 1);
      const bx = x * 1.3 + lx * 0.6, by = hy - 22 + Math.abs(i) * 5, ang = -PI / 2 + i * 0.24;
      const tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len;
      D.solid(c, (cc) => { cc.moveTo(bx - 7, by + 3); cc.lineTo(tx - (broken ? 4 : 0), ty); if (broken) cc.lineTo(tx + 3, ty + 6); cc.lineTo(bx + 7, by + 3); cc.closePath(); }, IVORY, { k: 1.2, h: 0.6, lw: 2.2 });
      if (!broken && i === 0) { D.glow(c, tx, ty, 16, R.glow.rgb, 0.6); c.beginPath(); D.circ(c, tx, ty + 6, 3.5); c.fillStyle = R.glow.b; c.fill(); }
    }
    const gem = broken ? 0.3 : 1;
    // the head: a long insect face tapering to the mandibles
    const face = (cc) => D.blobPath(cc, [-38 + lx, hy - 14, -20 + lx, hy - 28, 20 + lx, hy - 28, 38 + lx, hy - 14, 26 + lx, hy + 12, 8 + lx, hy + 30, -8 + lx, hy + 30, -26 + lx, hy + 12]);
    D.solid(c, face, R.chitin, { k: 2, h: 1, lw: 2.4, decal: (cc) => { cc.fillStyle = R.chitin.l; cc.beginPath(); D.ell(cc, -16 + lx, hy - 18, 12, 4, -0.2); cc.fill(); } });
    D.glow(c, lx, hy - 22, 12, R.glow.rgb, 0.5 * gem);
    c.beginPath(); D.circ(c, lx, hy - 21, 4.5); c.fillStyle = D.mix(R.glow.d, R.glow.b, gem); c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke();
    // almond eyes, angled up at the outer corners
    const ang = o.angry ?? 0.6, lid = o.lid || 0;
    for (const sd of [-1, 1]) {
      const ex = sd * 17 + lx, ey = hy - 2;
      c.save(); c.translate(ex, ey); c.rotate(sd * (0.32 + ang * 0.12));
      D.glow(c, 0, 0, 20, R.glow.rgb, 0.55 + 0.3 * (o.eyeFlare || 0));
      c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(0, -9.5 * (1 - lid), 13, 0); c.quadraticCurveTo(0, 7.5 * (1 - lid), -13, 0); c.closePath();
      c.fillStyle = R.glow.b; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
      c.beginPath(); D.ell(c, sd * -2 + (o.look || 0) * 3, 0, 5.4, 3.3 * (1 - lid)); c.fillStyle = R.glow.core; c.fill();
      c.restore();
    }
    // mandibles
    const m = o.maw || 0;
    for (const sd of [-1, 1]) tube(c, IVORY, sd * 8 + lx, hy + 26, sd * (14 + m * 10) + lx, hy + 38, sd * (3 - m * 3) + lx, hy + 46 + m * 5, 6.5, 1.4, 1.8);
  }
  function queen(c, R, o) {
    const T = o.t || 0;
    wings(c, R, o);
    if (o.form >= 2 || (o.unfold || 0) > 0.5) abdomen(c, R, o);
    gown(c, R, o);
    scythe(c, R, -1, o); scythe(c, R, 1, o);
    collar(c, R, o);
    bodice(c, R, o);
    core(c, R, o);
    tube(c, R.chitin, 0, -158, 0, -166, (o.look || 0) * 4, -176 + (o.bow || 0) * 10, 18, 14, 2); // neck
    head(c, R, o);
    void T;
  }

  /* ---------------------------------------------------------- the asset */
  const FLY = { hover: 1, sting: 1, bloom: 1, gale: 1, ascend: 1, fall: 1, wrath: 1 };
  ART.register({
    id: 'boss.hive_queen', cat: 'bosses', name: 'The Hive Queen', proposal: true,
    role: 'Final boss, reimagined: a duel, not a bullet hell. I: a grounded empress with scythe lunges, a marked cut and one thrown crescent. II: her gown tears into wings: sniper stingers, a row swoop, a hunting dive that leaves her stuck. Empty her bar and she falls... III: reborn, crown shattered, the hive closes in and the Heart sweeps a beam. Bait her into egg clusters to get her stuck.',
    box: [-240, -310, 240, 50],
    tint,
    variants: ['Base', 'Elite'],
    states: {
      idle: { dur: 2.0, loop: true, frames: 12 },
      move: { dur: 1.0, loop: true, frames: 10 },
      wind: { dur: 0.55, loop: false, frames: 8 },
      lunge: { dur: 0.3, loop: true, frames: 4 },
      swing: { dur: 0.9, loop: false, frames: 12 },
      lay: { dur: 1.1, loop: false, frames: 12 },
      stagger: { dur: 1.0, loop: true, frames: 10 },
      rise: { dur: 2.4, loop: false, frames: 20 },
      hover: { dur: 0.5, loop: true, frames: 6 },
      sting: { dur: 0.42, loop: false, frames: 6 },
      bloom: { dur: 0.6, loop: true, frames: 6 },
      ascend: { dur: 0.7, loop: false, frames: 8 },
      fall: { dur: 0.3, loop: true, frames: 4 },
      landed: { dur: 1.2, loop: false, frames: 10 },
      gale: { dur: 0.8, loop: true, frames: 8 },
      crownbreak: { dur: 2.6, loop: false, frames: 20 },
      fallen: { dur: 1.6, loop: true, frames: 12 },
      wrath: { dur: 0.6, loop: true, frames: 6 },
      hurt: { dur: 0.25, loop: false, frames: 4 },
      death: { dur: 2.8, loop: false, frames: 24 },
    },
    draw(c, s) {
      const R = K.RAMPS(s), p = s.p, t = s.time ?? s.t, st = s.state;
      const form = s.form || 1;
      const o = { t, form, look: s.look ?? 0, wing: form >= 2 ? 1 : 0, flap: t * 22, core: 0.2 + 0.1 * Math.sin(t * 3), angry: 0.6, brood: 0, crest: 0 };
      let lift = s.lift ?? (form >= 2 || FLY[st] ? (form === 3 ? 18 : 44) : 0);
      let bx = 0, by = 0, sx = 1, sy = 1, rot = 0;
      if (form === 3) { o.flap = t * 30 + Math.sin(t * 7) * 2; o.core = 0.7 + 0.2 * Math.sin(t * 9); }
      if (st === 'death') {
        const shake = seg(p, 0, 0.5), boom = seg(p, 0.45, 0.72), out = 1 - seg(p, 0.6, 0.7);
        o.form = 3; o.wing = 1 - seg(p, 0.2, 0.5) * 0.6; o.core = 1; o.droop = seg(p, 0, 0.4); o.bow = shake; o.lid = shake * 0.5; o.eyeFlare = 1;
        lift = lerp(lift, 0, easeIn(seg(p, 0, 0.35)));
        D.shadow(c, 0, 4, 90, 18, 0.34 * out);
        if (out > 0) { c.save(); c.globalAlpha *= out; c.translate(Math.sin(t * 70) * 4 * shake, -lift); queen(c, R, o); c.restore(); }
        if (p > 0.3 && p < 0.62) { const k = seg(p, 0.3, 0.6); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; c.save(); c.globalAlpha *= k; c.beginPath(); c.moveTo(0, CORE_Y - lift); c.lineTo(Math.cos(a) * 260, CORE_Y - lift + Math.sin(a) * 200); c.lineWidth = 3 + 6 * k; c.strokeStyle = 'rgba(255,240,250,0.7)'; c.stroke(); c.restore(); } }
        if (boom > 0 && boom < 1) {
          D.glow(c, 0, CORE_Y, 320, R.crystal.rgb, 1 - boom);
          [[0, -130], [-60, -90], [60, -170], [-30, -200], [50, -60]].forEach(([x, y], i) => BK.explosion(c, x, y, clamp((boom - i * 0.05) * 1.5), 40 + i * 6, i * 5 + 2));
          BK.debris(c, 0, -140, 16, boom, 13, R.chitin, 260); BK.debris(c, 0, -190, 8, boom, 7, IVORY, 220);
        }
        if (p >= 0.62) { // what is left: crown shards and a dead Heart
          c.save(); c.globalAlpha *= 1 - seg(p, 0.9, 1);
          for (let i = 0; i < 6; i++) { const x = -60 + hash(i * 2.7) * 120, y = -4 + hash(i * 1.3) * 12; D.solid(c, (cc) => { cc.moveTo(x - 5, y); cc.lineTo(x + (hash(i) - 0.5) * 8, y - 12 - hash(i * 3) * 10); cc.lineTo(x + 5, y); cc.closePath(); }, IVORY, { k: 0.6, h: 0.3, lw: 1.6 }); }
          D.solid(c, (cc) => D.radialBlob(cc, 0, -8, 12, 10, 6, (i) => (i % 2 ? 0.8 : 1.05)), { d: '#3e1a30', b: '#6a3a58', l: '#8a5a78' }, { k: 1.4, h: 0.6, lw: 2 });
          c.restore();
        }
        return;
      }
      switch (st) {
        case 'idle': by = Math.sin(p * TAU) * 1.5; o.lid = 0.8 * bump(seg(p, 0.9, 0.96)); o.raise = 0.06 + 0.04 * Math.sin(p * TAU); break;
        case 'move': o.lean = (s.vx ?? 0) / 120; rot = clamp(o.lean, -1, 1) * 0.05; by = Math.sin(p * TAU * 2) * 2; break;
        case 'wind': o.raise = easeOutBack(seg(p, 0, 0.6)); o.crest = p; o.eyeFlare = p; o.edge = p; by = 4 * p; sy = 1 - 0.04 * p; sx = 2 - sy; o.angry = 1; break;
        case 'lunge': o.cross = 1; o.edge = 1; o.angry = 1; o.lean = -(s.dirx ?? 0) * 1.5; rot = (s.dirx ?? 0) * 0.12; K.speedLines(c, 0, -120, s.dirx ?? 0, s.diry ?? 1, 6, 60, 0.9); break;
        case 'swing': {
          const up = seg(p, 0, 0.4), cut = seg(p, 0.4, 0.55), rec = seg(p, 0.7, 1);
          o.raise = easeOutBack(up) * (1 - cut); o.sweep = easeOut(cut) * (1 - rec); o.edge = up * (1 - rec); o.angry = 1; o.crest = up;
          if (cut > 0 && cut < 1) K.queenSlash(c, 0, -110, 170, cut, P.enemyShot);
          break;
        }
        case 'lay': { const k = bump(seg(p, 0.1, 0.9)); o.brood = k; o.part = k; o.bow = 0.6 * k; o.spread = 0.4 * k; o.crest = k; o.maw = k; break; }
        case 'stagger':
          o.droop = 1; o.bow = 1; o.lid = 0.55; o.angry = -0.4; o.core = 0.4 + 0.4 * (Math.floor(t * 8) % 2); rot = Math.sin(t * 3) * 0.04; lift = 0; o.wing = form >= 2 ? 0.55 : 0;
          for (let i = 0; i < 4; i++) { const a = t * 4 + (i * TAU) / 4; D.star(c, Math.cos(a) * 40, -228 + Math.sin(a) * 10, 6, P.hazard.l, 4, 0.35, a); }
          break;
        case 'rise': {
          const tear = seg(p, 0.15, 0.45), up = seg(p, 0.45, 0.9);
          o.form = 1; o.unfold = tear; o.wing = easeOutBack(tear); o.spread = bump(seg(p, 0.1, 0.6)); o.crest = 1; o.maw = bump(seg(p, 0.4, 0.8)); o.angry = 1; o.eyeFlare = 1;
          lift = 44 * easeOut(up); o.flap = t * (8 + 20 * up);
          if (tear > 0 && tear < 1) { D.glow(c, 0, -80, 160, R.glow.rgb, 1 - tear); for (let i = 0; i < 8; i++) puff(c, Math.cos(i) * 70 * tear, -40 - 40 * tear + Math.sin(i * 2) * 20, 8 + 10 * tear, 0.8 * (1 - tear)); }
          if (p > 0.45 && p < 0.75) floorRing(c, 0, 4, 150 * seg(p, 0.45, 0.75), 40 * seg(p, 0.45, 0.75), 1 - seg(p, 0.6, 0.75), R.glow.rgb, t);
          break;
        }
        case 'hover': o.raise = 0.15; by = Math.sin(t * 3) * 3; break;
        case 'sting': { const k = bump(seg(p, 0.1, 0.8)); o.curl = k; o.sting = seg(p, 0.3, 0.5) * (1 - seg(p, 0.6, 0.9)); o.raise = 0.3; o.angry = 1; by = 3 * k; break; }
        case 'bloom': o.spread = 1; o.core = 1; o.crest = 1; o.angry = 1; o.eyeFlare = 0.6; rot = Math.sin(t * 6) * 0.015;
          for (let i = 0; i < 3; i++) { c.save(); c.globalAlpha *= 0.5; c.translate(0, CORE_Y - lift); c.rotate(t * 2 + i * TAU / 3); c.beginPath(); D.ell(c, 0, 0, 40 + i * 10, 40 + i * 10); c.setLineDash([6, 8]); c.lineWidth = 2; c.strokeStyle = `rgba(${R.crystal.rgb},0.8)`; c.stroke(); c.restore(); }
          break;
        case 'ascend': o.raise = 1; o.flap = t * 34; o.crest = 1; lift = s.lift ?? 44 + 420 * easeIn(p); break;
        case 'fall': o.cross = 1; o.edge = 1; o.angry = 1; o.wing = 0.6; lift = s.lift ?? 420 * (1 - p); break;
        case 'landed': { const k = 1 - seg(p, 0.6, 1); o.droop = 0.7 * k; o.bow = 0.6 * k; lift = s.lift ?? 0; o.wing = 0.6 + 0.4 * (1 - k); sy = 1 - 0.08 * bump(seg(p, 0, 0.2)); sx = 2 - sy; break; }
        case 'gale': { const beat = Math.sin(p * TAU); o.flap = p * TAU * 1 - PI / 2; o.spread = 0.5; o.raise = 0.3; by = -beat * 6; o.crest = 0.6;
          for (let i = 0; i < 5; i++) { const q = (p * 2 + i / 5) % 1; D.line(c, -160 + i * 80, 0 - lift + q * 120, -160 + i * 80, 30 - lift + q * 120, `rgba(220,230,255,${0.5 * (1 - q)})`, 2); }
          break; }
        case 'crownbreak': {
          const fallq = seg(p, 0, 0.25), hit = seg(p, 0.25, 0.4), roar = seg(p, 0.45, 1);
          o.form = hit > 0 ? 3 : 2; o.wing = 1; lift = (s.lift ?? 44) * (1 - easeIn(fallq)); o.droop = hit * (1 - roar); o.bow = hit * (1 - roar);
          o.spread = roar; o.maw = bump(roar); o.angry = 1; o.eyeFlare = roar; o.core = 0.6 + 0.4 * roar;
          by = 8 * bump(hit); sy = 1 - 0.1 * bump(hit); sx = 2 - sy;
          if (hit > 0 && hit < 1) { BK.debris(c, 0, -210, 12, hit, 21, IVORY, 200); D.glow(c, 0, -200, 120, R.glow.rgb, 1 - hit); }
          if (roar > 0) for (let i = 0; i < 3; i++) { const q = (roar * 2.5 + i / 3) % 1; c.save(); c.globalAlpha *= (1 - q) * 0.6; c.beginPath(); D.ell(c, 0, CORE_Y, 40 + q * 200, 20 + q * 90); c.lineWidth = 3; c.strokeStyle = `rgba(${R.crystal.rgb},0.9)`; c.stroke(); c.restore(); }
          break;
        }
        // "killed" at the end of form II: slumped on the floor, eyes shut, the Heart guttering; s.pulse 0..1 = it reignites
        case 'fallen': {
          const k = s.pulse || 0, beat = k * (0.5 + 0.5 * Math.sin(t * (4 + k * 14)));
          o.droop = 1; o.bow = 1.3 - 0.5 * k; o.lid = 1 - 0.6 * k; o.angry = -0.5 + 1.5 * k; o.wing = 0.25 + 0.2 * k; o.flap = 0.4; o.crest = 0;
          o.core = 0.05 + beat; o.eyeFlare = k > 0.7 ? 1 : 0; lift = 0; const down = 1 - easeOut(seg(k, 0.4, 1));
          rot = 0.34 * down; by = 26 * down; sy = 1 - 0.14 * down; sx = 1 + 0.06 * down; bx = 18 * down + Math.sin(t * 40) * 1.5 * k;
          if (k > 0) D.glow(c, 0, -110, 60 + 120 * beat, P.enemyShot.rgb, 0.25 + 0.5 * beat);
          break;
        }
        case 'wrath': o.spread = 1; o.core = 1; o.angry = 1; o.eyeFlare = 1; o.crest = 1; o.maw = 0.6; bx = Math.sin(t * 60) * 1; break;
        case 'hurt': { const w = wobble(s.t, 3, 8); sx = 1 + 0.03 * w; sy = 1 - 0.03 * w; o.lid = 0.4; break; }
      }
      // shadow on the floor (shrinks as she rises)
      const k = clamp(1 - lift / 320, 0.25, 1);
      D.shadow(c, 0, 4, 84 * k, 18 * k, 0.34 * k);
      c.save(); c.translate(bx, by - lift); c.rotate(rot); c.scale(sx, sy); queen(c, R, o); c.restore();
    },
  });

  /* ---------------------------------------------------------- her eggs */
  ART.register({
    id: 'enemy.queen_egg', cat: 'enemies', name: 'Royal Egg', proposal: true,
    role: 'Laid by the Hive Queen. Pulses faster and faster, then hatches a hatchling — unless you shoot it first.',
    box: [-26, -52, 26, 10],
    states: { idle: { dur: 1, loop: true, frames: 6 }, death: { dur: 0.4, loop: false, frames: 5 } },
    draw(c, s) {
      const R = K.RAMPS(s), t = s.time ?? s.t, ripe = clamp(s.ripe ?? 0.4);
      if (s.state === 'death') { BK.gooBurst(c, 0, -18, 10, s.p, 7); return; }
      const pul = Math.sin(t * (4 + ripe * 18)) * (0.5 + ripe);
      D.shadow(c, 0, 2, 18, 6, 0.3);
      D.glow(c, 0, -20, 26 + ripe * 14, R.glow.rgb, 0.3 + 0.4 * ripe);
      D.solid(c, (cc) => D.ell(cc, 0, -20, 15 + pul * 0.8, 20 - pul * 0.6), { d: CAPE.d, b: CAPE.b, l: CAPE.l }, { k: 2, h: 0.9, lw: 2.2, decal: (cc) => {
        cc.fillStyle = D.rgba(R.glow.b, 0.5 + 0.4 * ripe); cc.beginPath(); D.ell(cc, 0, -18, 8 + ripe * 3, 12 + ripe * 3); cc.fill();
        cc.fillStyle = R.glow.core; cc.beginPath(); D.ell(cc, -1, -20, 3 + ripe * 2, 5 + ripe * 2); cc.fill();
        cc.strokeStyle = D.rgba(CAPE.ll, 0.5); cc.lineWidth = 1.2; for (const sd of [-1, 1]) { cc.beginPath(); cc.moveTo(sd * 4, -38); cc.quadraticCurveTo(sd * 13, -22, sd * 5, -2); cc.stroke(); }
      } });
      if (ripe > 0.7) { c.save(); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -34); c.lineTo(-1, -28); c.lineTo(-5, -22); c.stroke(); c.restore(); }
    },
  });

  /* ---------------------------------------------------------- game-side pieces */
  // a stinger round: an ivory dart wrapped in enemy energy
  K.stinger = function (c, x, y, ang, R) {
    const E = (R && R.shot) || P.enemyShot;
    c.save(); c.translate(x, y); c.rotate(ang);
    D.glow(c, 0, 0, 20, E.rgb, 0.6);
    const g = c.createLinearGradient(-30, 0, 0, 0); g.addColorStop(0, `rgba(${E.rgb},0)`); g.addColorStop(1, `rgba(${E.rgb},0.8)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-30, 0); c.lineTo(-4, -5); c.lineTo(-4, 5); c.closePath(); c.fill();
    D.solid(c, (cc) => { cc.moveTo(-10, -5); cc.lineTo(12, 0); cc.lineTo(-10, 5); cc.quadraticCurveTo(-14, 0, -10, -5); cc.closePath(); }, IVORY, { k: 0.8, h: 0.4, lw: 1.6, decal: (cc) => { cc.fillStyle = E.b; cc.fillRect(-10, -1.5, 9, 3); } });
    c.restore();
  };
  // the slash arc drawn during her crescent swing (q 0..1 = the cut sweeping across)
  K.queenSlash = function (c, x, y, r, q, E) {
    const a0 = PI * 0.1, a1 = PI * 0.9, a = lerp(a0, a1, easeOut(q));
    c.save(); c.translate(x, y); c.scale(1, 0.55);
    c.beginPath(); c.arc(0, 0, r, a0, a); c.arc(0, 0, r * 0.82, a, a0, true); c.closePath();
    c.fillStyle = `rgba(${E.rgb},${0.55 * (1 - q * 0.5)})`; c.fill();
    c.beginPath(); c.arc(0, 0, r * 0.94, a0, a); c.lineWidth = 3; c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - q * 0.6)})`; c.stroke();
    c.restore();
  };
  // the hive closing in (form III): living goo along the walls; inset = how far it reaches into the floor
  K.hiveTide = function (c, F, ix, iy, t, a = 1) {
    if (ix <= 1 && iy <= 1) return;
    const G = P.acid, B = { d: '#3a1c3a', b: '#5c2a52', l: '#8a4478' };
    c.save(); c.globalAlpha *= a;
    const x0 = F.x0 + ix, x1 = F.x1 - ix, y0 = F.y0 + iy, y1 = F.y1 - iy;
    const edge = (cc, inset) => { // the wobbly inner border, clockwise
      const n = 56, pts = [];
      for (let i = 0; i < n; i++) {
        const u = i / n, per = 2 * (x1 - x0) + 2 * (y1 - y0), d = u * per;
        let x, y;
        if (d < x1 - x0) { x = x0 + d; y = y0; } else if (d < x1 - x0 + (y1 - y0)) { x = x1; y = y0 + d - (x1 - x0); }
        else if (d < 2 * (x1 - x0) + (y1 - y0)) { x = x1 - (d - (x1 - x0) - (y1 - y0)); y = y1; } else { x = x0; y = y1 - (d - 2 * (x1 - x0) - (y1 - y0)); }
        const w = Math.sin(t * 2 + i * 1.7) * 5 + Math.sin(t * 3.1 + i * 0.9) * 3 + inset;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dl = Math.hypot(x - cx, y - cy) || 1;
        pts.push(x - ((x - cx) / dl) * w, y - ((y - cy) / dl) * w);
      }
      cc.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) cc.lineTo(pts[i], pts[i + 1]); cc.closePath();
    };
    // fill = everything between the floor edge and the wobbly border
    c.beginPath(); c.rect(F.x0 - 40, F.y0 - 40, F.x1 - F.x0 + 80, F.y1 - F.y0 + 80); edge(c, 0); c.fillStyle = B.b; c.fill('evenodd');
    c.beginPath(); c.rect(F.x0 - 40, F.y0 - 40, F.x1 - F.x0 + 80, F.y1 - F.y0 + 80); edge(c, 10); c.fillStyle = B.d; c.fill('evenodd');
    c.beginPath(); edge(c, 0); c.lineWidth = 3; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); edge(c, -4); c.lineWidth = 3; c.strokeStyle = D.rgba(G.b, 0.7); c.stroke();
    // glowing pustules along the border
    for (let i = 0; i < 18; i++) {
      const u = hash(i * 3.3), side = i % 4, k = 0.5 + 0.5 * Math.sin(t * 3 + i);
      const x = side === 0 || side === 2 ? lerp(x0, x1, u) : side === 1 ? x1 + 14 : x0 - 14, y = side === 1 || side === 3 ? lerp(y0, y1, u) : side === 0 ? y0 - 12 : y1 + 12;
      D.glow(c, x, y, 14, G.rgb, 0.3 * k); c.beginPath(); D.circ(c, x, y, 3 + 2 * k); c.fillStyle = G.b; c.fill();
    }
    c.restore();
  };

  /* ---------------------------------------------------------- arena + showcase */
  K.GLYPH.e = { tile: 'egg', art: 'obstacle.egg_cluster' };
  K.MAPS.queen_throne = {
    theme: 'hive', name: 'The Throne Hive', kind: 'boss',
    blurb: 'Final arena: wide open for dodging, four egg clusters for emergency cover. In phase III the hive itself creeps in from the walls.',
    rows: ['.............', '.e.........e.', '.............', '.............', '.............', '.e.........e.', '.............'],
  };
  K.bosses.push(
    { id: 'hive_queen', art: 'boss.hive_queen', states: ['idle', 'wind', 'lunge', 'swing', 'lay', 'stagger', 'rise', 'death'], extra: (t) => ({ look: Math.sin(t * 0.8) * 0.7, form: 1 }) },
    { id: 'hive_queen_2', art: 'boss.hive_queen', label: 'ascension', states: ['hover', 'sting', 'lunge', 'ascend', 'fall', 'landed', 'fallen', 'crownbreak'], extra: (t) => ({ look: Math.sin(t * 0.8) * 0.7, form: 2 }) },
    { id: 'hive_queen_3', art: 'boss.hive_queen', label: 'death throes', states: ['hover', 'wrath', 'stagger'], extra: (t) => ({ look: Math.sin(t * 0.8) * 0.7, form: 3 }) },
  );
})();
