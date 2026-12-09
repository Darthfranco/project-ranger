/* =====================================================================
   PICKUPS — floor drops. Origin (0,0) = visual center of the object.
   Every pickup: idle (bob + glint), spawn (drop + bounce), collect (pop).
   Chests: closed / opening / open.
   Variants (data shards, stims, salvage) use s.variant; the def lists
   variants + variantNames so tools can offer a picker.
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const WL = (ART.HERO && ART.HERO.withLight) || ((r, a, b, fn) => fn());
  const S = D.solid, ink = P.ink;
  const rotd = (c, x, y, a, fn) => { c.save(); c.translate(x, y); c.rotate(a); WL(a, 1, 1, () => fn(c)); c.restore(); };

  const R = {
    copper: { dd: '#4a2410', d: '#8a4a22', b: '#c87a44', l: '#eaa875', ll: '#ffd8b8' },
    silver: { dd: '#4a4f5a', d: '#7f8796', b: '#c3cad6', l: '#eef2f7', ll: '#ffffff' },
    duck:   { d: '#d49a12', b: '#ffd23a', l: '#fff08a' },
    beak:   { d: '#c2560e', b: '#ff8a2a', l: '#ffb870' },
    violet: { dd: '#2a1048', d: '#4f2290', b: '#8a4fe0', l: '#b892ff', ll: '#e4d6ff' },
    white:  { d: '#b9bfca', b: '#eef1f6', l: '#ffffff' },
    black:  { d: '#141418', b: '#26262e', l: '#3e3e4a' },
  };

  /* ---------- shared helpers ---------- */
  function heartPath(c, x, y, s) {
    c.moveTo(x, y + s * 0.78);
    c.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.62, y - s * 1.0, x, y - s * 0.38);
    c.bezierCurveTo(x + s * 0.62, y - s * 1.0, x + s * 1.25, y - s * 0.05, x, y + s * 0.78);
    c.closePath();
  }
  function hexPath(c, x, y, r, sy = 1, rot = 0) { const p = []; for (let i = 0; i < 6; i++) { const a = rot + (i / 6) * TAU; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r * sy); } D.poly(c, p); }
  function screw(c, x, y, r = 1.4) { c.beginPath(); D.circ(c, x, y, r); c.fillStyle = P.charcoal.d; c.fill(); c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.45); c.fillStyle = P.charcoal.l; c.fill(); }

  let gbuf = null, gctx = null;
  function sweep(c, box, fn, sp) {
    if (!(sp > 0 && sp < 1) || typeof document === 'undefined') { fn(c); return; }
    const m = c.getTransform(); const k = Math.max(0.25, Math.hypot(m.a, m.b));
    const [x0, y0, x1, y1] = box; const W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
    if (!gbuf) { gbuf = document.createElement('canvas'); gctx = gbuf.getContext('2d'); }
    if (gbuf.width < W || gbuf.height < H) { gbuf.width = Math.max(gbuf.width, W); gbuf.height = Math.max(gbuf.height, H); }
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.clearRect(0, 0, W, H); gctx.globalCompositeOperation = 'source-over'; gctx.globalAlpha = 1;
    gctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    fn(gctx);
    gctx.globalCompositeOperation = 'source-atop';
    const v = A.lerp(-34, 34, sp);
    const g = gctx.createLinearGradient(v - 6, v - 6, v + 6, v + 6);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,252,236,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = g; gctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    gctx.globalCompositeOperation = 'source-over'; gctx.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(gbuf, 0, 0, W, H, x0, y0, W / k, H / k);
  }
  function frag(c, x, y, r, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot); x = 0; y = 0;
    WL(rot, 1, 1, () => {
      S(c, (c) => D.rr(c, -r * 0.18, -r * 1.38, r * 0.7, r * 0.5, 1), P.charcoal, { k: 0.8, h: 0, lw: 1.8 });
      S(c, (c) => D.rpoly(c, [r * 0.3, -r * 1.25, r * 0.95, -r * 0.9, r * 0.85, -r * 0.2, r * 0.55, -r * 0.75], 1), P.charcoal, { k: 0.8, h: 0, lw: 1.6 });
      c.beginPath(); D.circ(c, -r * 0.45, -r * 1.25, r * 0.32); c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke(); c.lineWidth = 0.9; c.strokeStyle = P.gold.l; c.stroke();
      S(c, (c) => D.circ(c, 0, 0, r), P.olive, { k: Math.max(1.4, r * 0.18), h: 0.9, lw: 2.2,
        decal: (c) => {
          c.strokeStyle = P.olive.d; c.lineWidth = Math.max(0.8, r * 0.09);
          for (const dx of [-0.4, 0.15]) { c.beginPath(); c.moveTo(dx * r, -r); c.lineTo(dx * r, r); c.stroke(); }
          c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -r, r * 0.05, r * 2, r * 0.3, 0.5); c.fill();
        } });
    });
    c.restore();
  }
  function sparkles(c, x, y, n, q, r0, r1, col = P.cream.l, seed = 1) {
    if (q <= 0 || q >= 1) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + A.hash(seed + i) * 0.6, r = A.lerp(r0, r1, A.easeOut(q));
      D.star(c, x + Math.cos(a) * r, y + Math.sin(a) * r, 3.4 * (1 - q) + 0.4, col, 4, 0.3);
    }
  }

  /* ---------- generic pickup wrapper ---------- */
  const PBOX = [-32, -60, 32, 28];
  const PSTATES = () => ({
    idle: { dur: 1.6, loop: true, frames: 8 },
    spawn: { dur: 0.6, loop: false, frames: 8 },
    collect: { dur: 0.45, loop: false, frames: 6 },
  });
  /**
   * gy  = distance from the center to the floor (where the shadow sits)
   * sw  = shadow half-width
   * o.pulse  = heartbeat scale in idle
   * o.glow   = 'r,g,b' soft glow under the object
   */
  function regPickup(id, name, role, gy, sw, fn, o = {}) {
    ART.register({
      id: 'pickup.' + id, cat: 'pickups', name, role, box: o.box || PBOX,
      variants: o.variants, variantNames: o.variantNames,
      states: PSTATES(),
      draw(c, s) {
        const p = s.p, t = s.t;
        let y = 0, sx = 1, sy = 1, sc = 1, a = 1, shA = 1, shS = 1;
        if (s.state === 'idle') {
          y = Math.sin(p * TAU) * 0.9;
          if (o.pulse) { const b = Math.pow(Math.max(0, Math.sin(p * TAU * 2)), 8); sc = 1 + 0.07 * b; }
        } else if (s.state === 'spawn') {
          const q = A.seg(p, 0, 0.45), b1 = A.seg(p, 0.45, 0.75), b2 = A.seg(p, 0.75, 0.95);
          y = -36 * (1 - A.easeIn(q)) - 8 * Math.sin(PI * b1) - 2.4 * Math.sin(PI * b2);
          const land = A.bump(A.seg(p, 0.4, 0.56)) + 0.5 * A.bump(A.seg(p, 0.72, 0.82));
          sy = 1 - 0.22 * land + 0.08 * A.bump(q); sx = 1 + 0.18 * land - 0.05 * A.bump(q);
          shS = 0.45 + 0.55 * (1 + y / 36); shA = shS;
        } else if (s.state === 'collect') {
          const up = A.easeOut(A.seg(p, 0, 0.3)), out = A.easeIn(A.seg(p, 0.28, 1));
          sc = Math.max(0.001, 1 + 0.32 * up - 1.32 * out);
          y = -7 * up - 12 * out; a = 1 - A.seg(p, 0.7, 1); shA = 1 - A.seg(p, 0, 0.5);
        }
        D.shadow(c, 0, gy, sw * shS, sw * 0.32 * shS, 0.32 * shA);
        if (o.glow && s.state !== 'collect') D.glow(c, 0, gy - 2, sw * 2, o.glow, 0.35 + 0.15 * Math.sin(t * 4));
        c.save(); c.globalAlpha *= a;
        // squash anchors to the floor, pops anchor to the center
        const ay = s.state === 'collect' ? 0 : gy;
        c.translate(0, y + ay); c.scale(sx * sc, sy * sc); c.translate(0, -ay);
        const sp = s.state === 'idle' ? A.seg(p, 0.55, 0.9) : -1;
        sweep(c, [-30, -30, 30, 30], (cc) => fn(cc, s), sp);
        c.restore();
        if (s.state === 'collect') {
          sparkles(c, 0, y, 7, A.seg(p, 0.05, 1), 6, 26, o.spark || P.cream.l, 3);
          if (p < 0.3) D.glow(c, 0, y, 26, o.glow || P.heroShot.rgb, 1 - p / 0.3);
        }
      },
    });
  }

  /* =================================================================
     HEARTS
     ================================================================= */
  const HS = 13; // heart size
  function heartCell(c, ramp, emblem, half) {
    const hp = (c) => heartPath(c, 0, 1, HS);
    // valve cap
    S(c, (c) => D.rr(c, -3.4, -10.6, 6.8, 4.4, 1.4), P.charcoal, { k: 0.8, h: 0, lw: 1.8 });
    if (half) {
      c.beginPath(); hp(c); c.fillStyle = 'rgba(16,12,22,0.62)'; c.fill();
      D.clipTo(c, (c) => c.rect(-24, -24, 24, 48), (c) => S(c, hp, ramp, { k: 2.6, lw: 0, decal: (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.6)'; D.ell(c, -6.4, -3.6, 3, 1.8, -0.6); c.fill(); } }));
      D.clipTo(c, (c) => c.rect(0, -24, 24, 48), (c) => { c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.12)'; D.ell(c, 6, -3.6, 3, 1.8, 0.6); c.fill(); });
      D.line(c, 0, -4, 0, 11, ink, 1.6);
      c.beginPath(); hp(c); D.ink(c, D.LW);
      return;
    }
    S(c, hp, ramp, { k: 2.6, decal: (c) => {
      if (emblem) emblem(c);
      c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.65)'; D.ell(c, -6.4, -3.4, 3.2, 1.9, -0.6); c.fill();
      c.beginPath(); D.circ(c, -2.6, -6, 0.9); c.fill();
    } });
  }
  const crossEmblem = (col) => (c) => { c.beginPath(); c.fillStyle = col; D.rr(c, -1.7, -2.4, 3.4, 9.6, 1); D.rr(c, -4.8, 0.7, 9.6, 3.4, 1); c.fill(); };
  const shieldEmblem = (c) => {
    c.beginPath(); c.moveTo(-4.6, -2.6); c.lineTo(4.6, -2.6); c.lineTo(4.6, 2); c.quadraticCurveTo(4, 6.4, 0, 8); c.quadraticCurveTo(-4, 6.4, -4.6, 2); c.closePath();
    c.fillStyle = P.shield.ll; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.shield.d; c.stroke();
    c.beginPath(); c.moveTo(-2.4, 0.4); c.lineTo(0, 2.8); c.lineTo(2.4, 0.4); c.lineWidth = 1.4; c.strokeStyle = P.shield.d; c.stroke();
  };
  const boltEmblem = (c) => { c.beginPath(); D.poly(c, [2.2, -6.6, -4.4, 1.8, -0.4, 1.8, -2.2, 8.6, 4.6, -0.2, 0.6, -0.2]); c.fillStyle = P.cream.l; c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.gold.dd; c.lineJoin = 'round'; c.stroke(); };

  regPickup('health', 'Med Heart', 'Restores 1 full heart.', 14, 11, (c) => heartCell(c, P.health, crossEmblem(P.cream.l)), { pulse: true, glow: P.alarm.rgb, spark: P.health.ll });
  regPickup('health_half', 'Med Heart (half)', 'Restores half a heart.', 14, 11, (c) => heartCell(c, P.health, null, true), { pulse: true, glow: P.alarm.rgb, spark: P.health.ll });
  regPickup('shield', 'Shield Cell', 'Adds a full shield heart (absorbs hits, no container).', 14, 11, (c) => heartCell(c, P.shield, shieldEmblem), { pulse: true, glow: P.shield.rgb, spark: P.shield.ll });
  regPickup('shield_half', 'Shield Cell (half)', 'Adds half a shield heart.', 14, 11, (c) => heartCell(c, P.shield, null, true), { pulse: true, glow: P.shield.rgb, spark: P.shield.ll });
  regPickup('overcharge', 'Overcharge Heart', 'Bonus gold heart: when lost it drops credits.', 14, 11, (c, s) => {
    D.glow(c, 0, 0, 22, P.heroShot.rgb, 0.5 + 0.3 * Math.sin(s.t * 6));
    heartCell(c, P.gold, boltEmblem);
    const f = Math.floor(s.t * 6); if (A.hash(f) > 0.5) D.star(c, 9 + A.hash(f + 1) * 4, -8 + A.hash(f + 2) * 6, 3, P.cream.l, 4, 0.3);
  }, { pulse: true, glow: P.heroShot.rgb, spark: P.gold.ll });

  /* =================================================================
     CREDITS — hex chips
     ================================================================= */
  function chip(c, s, r, ramp, emblem) {
    const spin = A.seg(s.state === 'idle' ? s.p : 0, 0.05, 0.35);
    const k = Math.max(0.16, Math.abs(Math.cos(spin * PI)));
    c.save(); c.scale(k, 1);
    const th = r * 0.32;
    S(c, (c) => hexPath(c, 0, th * 0.5, r, 0.86, PI / 6), { d: ramp.dd, b: ramp.d, l: ramp.d }, { k: 0.6, h: 0, lw: D.LW });
    S(c, (c) => hexPath(c, 0, -th * 0.5, r, 0.86, PI / 6), ramp, { k: Math.max(1.4, r * 0.2), h: 1, lw: D.LW,
      decal: (c) => { c.beginPath(); c.lineWidth = 1.4; c.strokeStyle = ramp.d; hexPath(c, 0, -th * 0.5, r * 0.68, 0.86, PI / 6); c.stroke(); if (k > 0.5) emblem(c, -th * 0.5); } });
    c.restore();
  }
  regPickup('credit_1', 'Credit Chip', 'Worth 1 credit.', 9, 8, (c, s) => chip(c, s, 8, R.copper, (c, y) => { c.beginPath(); c.fillStyle = R.copper.d; D.rr(c, -1.1, y - 3.4, 2.2, 6.8, 1); c.fill(); }), { spark: R.copper.ll });
  regPickup('credit_5', 'Credit Bar x5', 'Worth 5 credits.', 10, 9, (c, s) => chip(c, s, 9.6, R.silver, (c, y) => { c.beginPath(); c.fillStyle = R.silver.d; D.poly(c, [0, y - 4.4, 3.6, y, 0, y + 4.4, -3.6, y]); c.fill(); c.beginPath(); c.fillStyle = R.silver.ll; D.poly(c, [0, y - 2.2, 1.8, y, 0, y + 2.2, -1.8, y]); c.fill(); }), { spark: R.silver.ll, glow: '220,230,255' });
  regPickup('credit_10', 'Credit Core x10', 'Worth 10 credits.', 11, 10, (c, s) => {
    D.glow(c, 0, 0, 22, P.heroShot.rgb, 0.55 + 0.25 * Math.sin(s.t * 5));
    chip(c, s, 11.4, P.credit, (c, y) => { D.star(c, 0, y, 5.6, P.credit.d, 5, 0.45); D.star(c, -0.4, y - 0.4, 3.4, P.credit.ll, 5, 0.45); });
  }, { spark: P.credit.ll, glow: P.heroShot.rgb });

  /* =================================================================
     GRENADES / KEYCARDS / BATTERY
     ================================================================= */
  regPickup('grenade', 'Grenade', '+1 grenade.', 11, 10, (c, s) => frag(c, 0, 2, 9.4, Math.sin(s.t * 3) * 0.06), { spark: P.olive.ll });
  regPickup('grenade_pair', 'Grenade Pair', '+2 grenades.', 11, 14, (c, s) => { frag(c, -6, 3, 8.2, -0.25); frag(c, 7, 4, 8.2, 0.2); }, { spark: P.olive.ll });

  function keycard(c, rot) {
    rotd(c, 0, 0, rot, (c) => {
      S(c, (c) => D.rr(c, -9.5, -13, 19, 26, 3), P.cream, { k: 2,
        decal: (c) => {
          c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, -9.5, -13, 19, 8, 0); c.fill();
          c.beginPath(); c.fillStyle = ink; D.rr(c, -3.2, -10.6, 6.4, 2.2, 1.1); c.fill();
          c.beginPath(); c.fillStyle = P.olive.b; D.rr(c, -9.5, 8, 19, 2.6, 0); c.fill();
          c.beginPath(); c.fillStyle = ink; for (let i = 0; i < 5; i++) D.rr(c, 0.8 + i * 1.6, 1, i % 2 ? 0.7 : 1.1, 5, 0.2); c.fill();
        } });
      S(c, (c) => D.rr(c, -7, -1.6, 6.4, 5.2, 1.2), P.gold, { k: 1, lw: 1.6 });
    });
  }
  regPickup('keycard', 'Keycard', '+1 keycard. Opens locked doors and crates.', 14, 9, (c, s) => keycard(c, 0.18 + Math.sin(s.t * 2) * 0.05), { spark: P.cream.l });
  regPickup('keycard_ring', 'Keycard Ring', '+2 keycards.', 15, 12, (c, s) => {
    const sw = Math.sin(s.t * 2.4) * 0.08;
    keycard(c, -0.42 + sw); c.save(); c.translate(6, 2); keycard(c, 0.32 - sw); c.restore();
    c.beginPath(); D.circ(c, 1, -14, 5.6); c.lineWidth = 4.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = R.silver.b; c.stroke();
  }, { spark: P.cream.l });

  regPickup('battery', 'Power Cell', 'Recharges the active item.', 15, 9, (c, s) => {
    const t = s.t;
    D.glow(c, 0, 0, 20, P.heroShot.rgb, 0.4 + 0.2 * Math.sin(t * 6));
    S(c, (c) => D.rr(c, -3.6, -16.6, 7.2, 4.4, 1.4), P.charcoal, { k: 0.8, h: 0, lw: 1.8 });
    S(c, (c) => D.rr(c, -8.6, -13, 17.2, 27, 4), P.olive, { k: 2.2,
      decal: (c) => {
        c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, -9, -13, 18, 5, 0); D.rr(c, -9, 9.4, 18, 5, 0); c.fill();
        c.beginPath(); c.fillStyle = P.charcoal.d; D.rr(c, -5, -6.4, 10, 14.4, 2); c.fill();
        for (let i = 0; i < 3; i++) { const on = ((t * 1.1) % 1.6) > i * 0.3; c.beginPath(); c.fillStyle = on ? P.heroShot.b : P.charcoal.l; D.rr(c, -3.6, 3.6 - i * 4.6, 7.2, 3.4, 1); c.fill(); }
      } });
    D.stroke(c, (c) => D.rr(c, -5, -6.4, 10, 14.4, 2), ink, 1.3);
    const f = (t * 1.3) % 1;
    c.save(); c.globalAlpha = A.bump(f); c.beginPath(); c.fillStyle = P.cream.l; D.poly(c, [1.4, -5.6, -2.6, 0.6, 0, 0.6, -1.2, 6, 2.8, -0.4, 0.2, -0.4]); c.fill(); c.restore();
  }, { glow: P.heroShot.rgb, spark: P.gold.ll });

  /* =================================================================
     DATA SHARDS (4) / STIMS (6) / SALVAGE (4)
     ================================================================= */
  const SHARD = [
    { ramp: P.tech, rgb: '90,220,240', name: 'Eye' },
    { ramp: P.flesh, rgb: '255,90,170', name: 'Star' },
    { ramp: P.gold, rgb: P.heroShot.rgb, name: 'Tower' },
    { ramp: P.bile, rgb: P.acid.rgb, name: 'Wave' },
  ];
  regPickup('data_shard', 'Data Shard', 'One-use card effect. Variants: Eye, Star, Tower, Wave.', 15, 9, (c, s) => {
    const v = SHARD[(s.variant || 0) % SHARD.length];
    D.glow(c, 0, 0, 22, v.rgb, 0.5 + 0.25 * Math.sin(s.t * 4));
    rotd(c, 0, 0, 0.16, (c) => {
      S(c, (c) => D.rpoly(c, [-9.5, -14, 7.5, -15, 10, 13, -7.5, 14.5], 2), P.cream, { k: 2 });
      S(c, (c) => D.rpoly(c, [-6, -10.4, 5, -11, 6.8, 9.6, -4.4, 10.6], 1.4), v.ramp, { k: 1.8, lw: 1.8,
        decal: (c) => {
          c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.6; c.lineCap = 'round'; c.lineJoin = 'round';
          const vi = (s.variant || 0) % 4;
          c.beginPath();
          if (vi === 0) { D.ell(c, 0.4, -0.4, 4.4, 2.6); c.stroke(); c.beginPath(); D.circ(c, 0.4, -0.4, 1.4); c.fill(); }
          else if (vi === 1) { D.star(c, 0.4, -0.4, 4.6, ink, 4, 0.32); }
          else if (vi === 2) { c.moveTo(-3, 4); c.lineTo(0.6, -5); c.lineTo(4, 4); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-1, 1); c.lineTo(2.2, 1); c.stroke(); }
          else { c.moveTo(-4, 1); c.quadraticCurveTo(-2, -3, 0, 0); c.quadraticCurveTo(2, 3, 4.6, -1); c.stroke(); c.beginPath(); c.moveTo(-4, -3); c.quadraticCurveTo(-2, -7, 0, -4); c.quadraticCurveTo(2, -1, 4.6, -5); c.stroke(); }
          c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.45)'; D.poly(c, [-6, -10.4, -2, -10.6, -4.4, 0]); c.fill();
        } });
    });
  }, { variants: 4, variantNames: SHARD.map((x) => x.name), spark: P.cream.l });

  const STIM = [
    [P.alarm, P.cream, 'Red/Cream'], [P.shield, R.white, 'Blue/White'], [P.bile, R.duck, 'Green/Yellow'],
    [R.violet, R.beak, 'Violet/Orange'], [P.flesh, P.tech, 'Pink/Teal'], [R.black, P.gold, 'Black/Gold'],
  ];
  regPickup('stim_capsule', 'Stim Capsule', 'Unknown effect until swallowed. 6 color combos.', 10, 9, (c, s) => {
    const [a, b] = STIM[(s.variant || 0) % STIM.length];
    rotd(c, 0, 0, -0.55, (c) => {
      const cap = (c) => D.capsule(c, -9.5, 0, 9.5, 0, 5.6);
      D.clipTo(c, (c) => c.rect(-20, -10, 20, 20), (c) => S(c, cap, a, { k: 1.8, lw: 0 }));
      D.clipTo(c, (c) => c.rect(0, -10, 20, 20), (c) => S(c, cap, b, { k: 1.8, lw: 0 }));
      D.line(c, 0, -5.6, 0, 5.6, ink, 1.4);
      c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.7)'; D.rr(c, -8, -3.6, 12, 1.8, 0.9); c.fill();
      c.beginPath(); cap(c); D.ink(c, D.LW);
    });
  }, { variants: 6, variantNames: STIM.map((x) => x[2]), spark: P.cream.l });

  const SALV = ['Dog Tag', 'Hive Fang', 'Bent Spanner', 'Space Duck'];
  regPickup('salvage', 'Salvage', 'Trinket with a small passive perk. Variants: ' + SALV.join(', ') + '.', 14, 10, (c, s) => {
    const v = (s.variant || 0) % 4, t = s.t;
    if (v === 0) {
      c.save(); c.setLineDash([1.6, 1.6]); c.beginPath(); c.moveTo(-9, -13); c.quadraticCurveTo(-2, -22, 7, -13); c.lineWidth = 3.4; c.strokeStyle = ink; c.stroke(); c.lineWidth = 1.8; c.strokeStyle = R.silver.b; c.stroke(); c.restore();
      rotd(c, 0, 0, -0.18, (c) => S(c, (c) => D.rr(c, -9, -12, 18, 23, [4, 4, 8, 8]), R.silver, { k: 2,
        decal: (c) => { c.beginPath(); c.fillStyle = R.silver.dd; D.circ(c, 0, -8.4, 1.6); c.fill(); c.beginPath(); c.fillStyle = R.silver.d; D.rr(c, -5.6, -3, 11.2, 1.4, 0.7); D.rr(c, -5.6, 0.6, 8, 1.4, 0.7); D.rr(c, -5.6, 4.2, 9.6, 1.4, 0.7); c.fill(); } }));
    } else if (v === 1) {
      rotd(c, 0, 0, 0.3, (c) => {
        S(c, (c) => { c.moveTo(-7, -11); c.quadraticCurveTo(0, -15, 7, -11); c.lineTo(6, -6); c.quadraticCurveTo(0, -8, -6, -6); c.closePath(); }, P.flesh, { k: 1, lw: 2 });
        S(c, (c) => { c.moveTo(-6.6, -7); c.quadraticCurveTo(0, -9, 6.6, -7); c.quadraticCurveTo(7, 6, -2, 15); c.quadraticCurveTo(-1, 4, -6.6, -7); c.closePath(); }, P.tooth, { k: 2,
          decal: (c) => { c.beginPath(); c.moveTo(1, -6); c.lineTo(-1, -1); c.lineTo(2, 2); c.lineWidth = 1.1; c.strokeStyle = P.tooth.d; c.stroke(); } });
      });
    } else if (v === 2) {
      rotd(c, 0, 0, -0.75, (c) => {
        S(c, (c) => { D.rr(c, -14, -3, 22, 6, 2); }, P.charcoal, { k: 1.4, decal: (c) => { c.beginPath(); c.fillStyle = P.teal.b; D.rr(c, -12, -3, 10, 6, 0); c.fill(); } });
        S(c, (c) => { c.moveTo(6, -6); c.lineTo(15, -7); c.lineTo(17, -2.4); c.lineTo(12, -2); c.lineTo(12, 2); c.lineTo(17, 2.4); c.lineTo(15, 7); c.lineTo(6, 6); c.closePath(); }, P.charcoal, { k: 1.4 });
        S(c, (c) => D.circ(c, -14, 0, 5), P.charcoal, { k: 1.2, decal: (c) => { c.beginPath(); c.fillStyle = P.charcoal.dd; D.circ(c, -14, 0, 2); c.fill(); } });
      });
    } else {
      // rubber duck in a bubble helmet
      const wob = Math.sin(t * 3) * 0.08;
      c.save(); c.rotate(wob);
      S(c, (c) => D.ell(c, 1, 5, 11, 8), R.duck, { k: 2 });
      S(c, (c) => { c.moveTo(9, 2); c.quadraticCurveTo(15, -2, 13, 6); c.closePath(); }, R.duck, { k: 0.6, h: 0, lw: 1.8 });
      S(c, (c) => D.circ(c, -3, -5, 6.6), R.duck, { k: 1.6 });
      S(c, (c) => D.ell(c, -10.4, -3.6, 3.6, 2), R.beak, { k: 0.6, h: 0, lw: 1.8 });
      D.fill(c, (c) => D.circ(c, -4.6, -6.6, 1.3), ink);
      D.fill(c, (c) => D.circ(c, -5, -7.1, 0.5), '#fff');
      c.beginPath(); D.circ(c, -3, -5, 10.4); c.fillStyle = 'rgba(190,235,255,0.16)'; c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke();
      c.beginPath(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.moveTo(-10, -9); c.quadraticCurveTo(-8, -14, -3, -15); c.lineTo(-3, -13.6); c.quadraticCurveTo(-7, -12.6, -8.6, -8.4); c.closePath(); c.fill();
      c.restore();
    }
  }, { variants: 4, variantNames: SALV, spark: P.cream.l });

  /* =================================================================
     CHESTS — closed / opening / open
     ================================================================= */
  const CBOX = [-36, -56, 36, 30];
  // standard crate geometry (3/4 view): body front + lid
  function crate(c, s, k) {
    const st = s.state, p = s.p, t = s.t;
    let q = st === 'open' ? 1 : st === 'opening' ? A.easeOutBack(A.seg(p, 0.18, 0.62)) : 0;
    const rattle = st === 'opening' ? Math.sin(p * 90) * 1.2 * (1 - A.seg(p, 0, 0.18)) * (p < 0.18 ? 1 : 0) : 0;
    const light = st === 'open' ? 0.7 + 0.3 * Math.sin(t * 4) : st === 'opening' ? A.seg(p, 0.2, 0.5) : 0;
    D.shadow(c, 0, 17, 26, 6);
    c.save(); c.translate(rattle, 0);
    // interior (visible as lid lifts)
    if (q > 0.02) {
      S(c, (c) => D.rr(c, -19, -10, 38, 8, 2), { d: '#0d0b10', b: '#18141c', l: '#18141c' }, { k: 0, h: 0, lw: 2.2 });
      if (light > 0) {
        D.glow(c, 0, -8, 34, k.rgb, light);
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55 * light;
        for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * 0.32 + Math.sin(t * 2 + i) * 0.05; c.beginPath(); c.moveTo(-6 + i * 3, -8); c.lineTo(-6 + i * 3 + Math.cos(a - 0.08) * 40, -8 + Math.sin(a - 0.08) * 40); c.lineTo(-6 + i * 3 + Math.cos(a + 0.08) * 40, -8 + Math.sin(a + 0.08) * 40); c.closePath(); c.fillStyle = `rgba(${k.rgb},0.5)`; c.fill(); }
        c.restore();
      }
    }
    // body
    S(c, (c) => D.rr(c, -21, -6, 42, 23, 3), k.body, { k: 2.8, decal: (c) => k.bodyDecal && k.bodyDecal(c, s, q) });
    k.bodyFront && k.bodyFront(c, s, q);
    // lid: lifts and tips back
    c.save();
    c.translate(0, -6 - q * 14);
    c.scale(1, 1 - q * 0.55);
    S(c, (c) => D.rr(c, -22.5, -12, 45, 12, 3), k.lid, { k: 2.2, decal: (c) => k.lidDecal && k.lidDecal(c, s, q) });
    S(c, (c) => D.rpoly(c, [-21, -12, 21, -12, 18, -17, -18, -17], [1, 1, 2, 2]), { d: k.lid.b, b: k.lid.l, l: k.lid.ll || k.lid.l }, { k: 0.8, h: 0, lw: 2 });
    c.restore();
    c.restore();
    if (st === 'opening') sparkles(c, 0, -14, 8, A.seg(p, 0.3, 1), 6, 34, k.spark, 9);
    if (st === 'open') for (let i = 0; i < 3; i++) { const qq = (t * 0.7 + i / 3) % 1; D.star(c, -10 + i * 10, -14 - qq * 24, 3 * A.bump(qq), k.spark, 4, 0.3); }
  }
  function brackets(c) {
    for (const [x, y, sx, sy] of [[-21, -6, 1, 1], [21, -6, -1, 1], [-21, 17, 1, -1], [21, 17, -1, -1]]) {
      c.beginPath(); c.fillStyle = P.charcoal.b; c.moveTo(x, y); c.lineTo(x + sx * 7, y); c.lineTo(x, y + sy * 7); c.closePath(); c.fill();
    }
  }
  function regChest(id, name, role, k, drawFn) {
    ART.register({
      id: 'pickup.' + id, cat: 'pickups', name, role, box: CBOX,
      states: { closed: { dur: 2, loop: true, frames: 8 }, opening: { dur: 0.8, loop: false, frames: 10 }, open: { dur: 1.6, loop: true, frames: 8 } },
      draw: drawFn || ((c, s) => crate(c, s, k)),
    });
  }

  regChest('chest_supply', 'Supply Crate', 'Free to open. 1-3 pickups inside.', {
    rgb: P.heroShot.rgb, spark: P.cream.l, body: P.olive, lid: P.olive,
    bodyDecal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -14, -6, 4, 23, 0); D.rr(c, 10, -6, 4, 23, 0); c.fill(); brackets(c); c.beginPath(); c.fillStyle = P.olive.d; D.rr(c, -21, 5, 42, 1.4, 0); c.fill(); },
    bodyFront: (c, s, q) => { S(c, (c) => D.rr(c, -4, -7, 8, 7, 1.6), P.charcoal, { k: 0.8, lw: 1.8, decal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -1.4, -5.6, 2.8, 3, 0.8); c.fill(); } }); },
    lidDecal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -14, -12, 4, 12, 0); D.rr(c, 10, -12, 4, 12, 0); c.fill(); c.strokeStyle = P.cream.b; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, -8); c.lineTo(0, -4.4); c.lineTo(4, -8); c.stroke(); },
  });

  regChest('chest_locked', 'Locked Crate', 'Needs a keycard. Better loot.', {
    rgb: '120,220,255', spark: P.plasma.core, body: P.charcoal, lid: P.teal,
    bodyDecal: (c) => { c.beginPath(); c.fillStyle = P.charcoal.d; D.rr(c, -21, 5, 42, 3.4, 0); c.fill(); for (const x of [-16, 16]) for (const y of [-1, 12]) { screw(c, x, y, 1.6); } },
    bodyFront: (c, s, q) => {
      const ok = s.state !== 'closed';
      S(c, (c) => D.rr(c, -7, -4, 14, 15, 2.4), P.teal, { k: 1.2, lw: 2,
        decal: (c) => { c.beginPath(); c.fillStyle = ink; D.rr(c, -4.4, 3.6, 8.8, 1.8, 0.9); c.fill(); } });
      const col = ok ? '#5dff8a' : P.alarm.l, rgb = ok ? '90,255,140' : P.alarm.rgb;
      const bl = ok || Math.floor(s.t * 2) % 2 === 0;
      if (bl) D.glow(c, 0, -0.4, 8, rgb, 1);
      D.flat(c, (c) => D.circ(c, 0, -0.4, 1.9), bl ? col : P.alarm.d, { lw: 1.3 });
    },
    lidDecal: (c) => { c.save(); c.beginPath(); c.rect(-22.5, -6.6, 45, 3.6); c.clip(); c.fillStyle = P.hazard.b; c.fillRect(-23, -6.6, 46, 3.6); c.fillStyle = ink; for (let i = -26; i < 26; i += 5) { c.beginPath(); c.moveTo(i, -3); c.lineTo(i + 2.5, -3); c.lineTo(i + 5, -6.6); c.lineTo(i + 2.5, -6.6); c.closePath(); c.fill(); } c.restore(); },
  });

  const GOLD_K = {
    rgb: P.heroShot.rgb, spark: P.gold.ll, body: P.cream, lid: P.gold,
    bodyDecal: (c) => {
      c.beginPath(); c.fillStyle = P.gold.b; D.rr(c, -21, -6, 42, 3, 0); D.rr(c, -21, 14, 42, 3, 0); D.rr(c, -21, -6, 4, 23, 0); D.rr(c, 17, -6, 4, 23, 0); c.fill();
      D.star(c, 0, 6.4, 5.6, P.gold.d, 5, 0.45); D.star(c, -0.4, 6, 3.4, P.gold.l, 5, 0.45);
    },
    lidDecal: (c) => { c.beginPath(); c.fillStyle = P.cream.b; D.rr(c, -3, -12, 6, 12, 0); c.fill(); c.beginPath(); c.fillStyle = P.gold.l; D.rr(c, -19, -10, 10, 2, 1); c.fill(); },
  };
  regChest('chest_gold', 'Gilded Crate', 'Premium crate: guaranteed rare pickup.', GOLD_K, (c, s) => {
    if (s.state === 'closed') D.glow(c, 0, 4, 34, P.heroShot.rgb, 0.3 + 0.15 * Math.sin(s.t * 3));
    crate(c, s, GOLD_K);
    if (s.state === 'closed') { const q = (s.p * 1.5) % 1; D.star(c, 16, -14, 3.6 * A.bump(q), P.gold.ll, 4, 0.3); D.star(c, -18, 4, 2.6 * A.bump((q + 0.5) % 1), P.gold.ll, 4, 0.3); }
  });

  // alien pod: petals split open
  regChest('chest_hive', 'Hive Pod', 'Alien egg-crate. Mixed loot, may hatch a surprise.', null, (c, s) => {
    const st = s.state, p = s.p, t = s.t;
    const q = st === 'open' ? 1 : st === 'opening' ? A.easeOutBack(A.seg(p, 0.2, 0.7)) : 0;
    const throb = st === 'closed' ? Math.pow(Math.max(0, Math.sin(t * 3)), 4) : 0;
    D.shadow(c, 0, 16, 24, 6);
    // goo puddle
    S(c, (c) => D.radialBlob(c, 0, 15, 24 + q * 4, 6 + q, 10, (i) => 0.8 + A.hash(i + 4) * 0.3), { d: P.bile.d, b: P.bile.b, l: P.acid.b }, { k: 1.2, h: 0.6, lw: 2 });
    const petal = (sg) => {
      c.save();
      const hx = sg * 12, hy = 1;
      c.translate(hx, hy);
      if (sg === 0) { c.translate(0, -q * 5); c.scale(1, 1 - q * 0.45); }
      else c.rotate(sg * q * 0.9);
      const w = sg === 0 ? 11 : 10;
      const sc = 1 + throb * 0.04; c.scale(sc, sc);
      WL(sg * q * 0.9, 1, 1, () => S(c, (c) => { c.moveTo(-w - (sg > 0 ? 2 : 0), 0); c.quadraticCurveTo(-w, -20, sg * 3, -24); c.quadraticCurveTo(w, -20, w + (sg < 0 ? 2 : 0), 0); c.quadraticCurveTo(0, 4, -w, 0); c.closePath(); }, sg === 0 ? P.flesh : P.chitin, { k: 2.4,
        decal: (c) => { c.strokeStyle = sg === 0 ? P.flesh.d : P.chitin.d; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(sg * 2, -12, sg * 3, -20); c.stroke(); if (sg === 0) { c.beginPath(); c.fillStyle = P.acid.b; D.circ(c, -3, -9, 1.6); D.circ(c, 3.4, -14, 1.2); c.fill(); } } }));
      c.restore();
    };
    petal(0);
    if (q > 0.02) {
      D.glow(c, 0, -2, 30, P.acid.rgb, q * (0.7 + 0.3 * Math.sin(t * 5)));
      S(c, (c) => D.ell(c, 0, 0, 13, 5.6), { d: '#1c2a08', b: '#2c4410', l: '#2c4410' }, { k: 0, h: 0, lw: 2 });
      c.beginPath(); D.ell(c, 0, 0.6, 9, 3.4); c.fillStyle = P.acid.b; c.fill();
      for (let i = 0; i < 3; i++) { const qq = (t * 0.8 + i / 3) % 1; c.save(); c.globalAlpha = A.bump(qq); D.flat(c, (c) => D.circ(c, -5 + i * 5, -2 - qq * 16, 1.6 + i * 0.4), P.acid.l, { lw: 1.2 }); c.restore(); }
    }
    // base cup
    S(c, (c) => { c.moveTo(-20, 0); c.quadraticCurveTo(-21, 16, 0, 17); c.quadraticCurveTo(21, 16, 20, 0); c.quadraticCurveTo(0, 6, -20, 0); c.closePath(); }, P.chitin, { k: 2.4,
      decal: (c) => { c.strokeStyle = P.chitin.d; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-10, 3); c.quadraticCurveTo(-11, 10, -6, 15); c.moveTo(10, 3); c.quadraticCurveTo(11, 10, 6, 15); c.stroke(); } });
    petal(-1); petal(1);
    if (st === 'opening') sparkles(c, 0, -8, 8, A.seg(p, 0.3, 1), 6, 30, P.acid.l, 17);
  });
})();
