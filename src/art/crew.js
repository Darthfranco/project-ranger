/* =====================================================================
   CREW — kit parts that turn the Ranger rig into the other playable
   characters. Every character keeps the full hero animation set (walk,
   shoot, hurt, death, pickup, teleport, fly, ...); a kit only swaps the
   parts that carry the silhouette:

     helm   bulwark · scout · reaper · hybrid · droid · tech · proto
     pads   heavy · light · spiked · hybrid · proto
     gun    scrap · reaper · tri · bio · tablet
     back   shield · cape · scarf · scrap · wings · radio · tank
            layers: 'behind' (front/side views) · 'front' (back view) ·
                    'neck' (just under the helmet) · 'top' (over everything)
     chest  plate · coin · proto
     hold   tablet (no rifle: a gadget held at the chest)
     holo   hard-light hologram render (Phantom)

   Palettes + which kit each character uses: src/core/palette.js (P.skins).
   Same house rules as the hero: P.ink outlines, light upper-left,
   gold = player energy.
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, H = ART.HERO;
  const KIT = ART.HERO_KIT;
  const PI = Math.PI, TAU = PI * 2;
  const DV = { dd: '#121115', d: '#1b1a20', b: '#28262e', l: '#3a3742', ll: '#56525e' }; // dark visor glass
  const SILVER = { dd: '#4a4f58', d: '#7c838e', b: '#b9c0ca', l: '#e2e7ee', ll: '#ffffff' };
  const TIME = (s) => (s ? (s.time ?? s.t ?? 0) : 0);
  const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

  /* ------------------------------------------------------------ helpers */
  function gloss(c, x, y, w, h = 1.6) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); D.rr(c, x, y, w, h, h / 2); c.fill(); }
  function spikePath(c, x, y, ang, len, w, bend = 0.3) {
    const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    const tx = x + ca * len + nx * len * bend * 0.45, ty = y + sa * len + ny * len * bend * 0.45;
    const mx = x + ca * len * 0.55 + nx * len * bend * 0.3, my = y + sa * len * 0.55 + ny * len * bend * 0.3;
    c.moveTo(x + nx * w, y + ny * w);
    c.quadraticCurveTo(mx + nx * w * 0.45, my + ny * w * 0.45, tx, ty);
    c.quadraticCurveTo(mx - nx * w * 0.45, my - ny * w * 0.45, x - nx * w, y - ny * w);
    c.closePath();
  }
  const spike = (c, ramp, x, y, ang, len, w, bend, lw = 1.8) => D.solid(c, (c) => spikePath(c, x, y, ang, len, w, bend), ramp, { k: Math.max(0.6, w * 0.35), h: 0.4, lw });
  function antenna(c, x0, y0, x1, y1, tip, sway = 0, r = 1.9) {
    const mx = (x0 + x1) / 2 + sway * 0.5, ex = x1 + sway;
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, (y0 + y1) / 2, ex, y1);
    c.lineCap = 'round'; c.lineWidth = 3.4; c.strokeStyle = P.ink; c.stroke();
    c.lineWidth = 1.4; c.strokeStyle = P.steel.ll; c.stroke();
    D.solid(c, (c) => D.circ(c, ex, y1, r), tip, { k: 0.8, h: 0.4, lw: 1.6 });
  }
  function slitEyes(c, view, face, look, col) {
    if (view === 'down') { H.eye(c, -5.6 + look, -2.6, 4.4, 4, face, -1, col); H.eye(c, 5.6 + look, -2.6, 4.4, 4, face, 1, col); }
    else { H.eye(c, 11 + look * 0.6, -2.6, 3.8, 3.8, face, -1, col); H.eye(c, 16.2 + look * 0.4, -2.6, 2.6, 3.6, face, 1, col); }
  }

  /* ================================================================ HELMS */
  const HELMS = KIT.helms;

  /* BULWARK — round bucket helm, horizontal slit visor, crest, chin grille */
  const bwShell = (c) => D.rpoly(c, [-13, -19.5, 13, -19.5, 20.5, -9, 21, 5, 15.5, 14.5, -15.5, 14.5, -21, 5, -20.5, -9], [9, 9, 7, 6, 6, 6, 6, 7]);
  HELMS.bulwark = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    D.solid(c, bwShell, K.secondary, { k: 2.6, h: 1.3 });
    if (view === 'down') {
      D.solid(c, (c) => D.rpoly(c, [-3.6, -23, 3.6, -23, 4.4, -12, -4.4, -12], [1.6, 1.6, 1, 1]), K.trim, { k: 1, h: 0.6, lw: 2 });
      D.solid(c, (c) => D.rpoly(c, [-16.5, -11.5, 16.5, -11.5, 18, 3, 12, 13.4, -12, 13.4, -18, 3], [4, 4, 5, 5, 5, 5]), K.primary, { k: 2, h: 1,
        decal: (c) => { D.vents(c, 0, 9.2, 4, 1.6, 4, 2, P.ink); c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -17, -12, 34, 2.6, 0); c.fill(); } });
      H.earPod(c, K, -20.6, 1.5, 5.2); H.earPod(c, K, 20.6, 1.5, 5.2);
      D.solid(c, (c) => D.rr(c, -13.8, -7.4, 27.6, 9.6, 4.8), V, { k: 1.8, h: 1, decal: (c) => { slitEyes(c, 'down', face, look, eyeCol); gloss(c, -10.6, -6.2, 8); } });
    } else if (view === 'up') {
      D.solid(c, (c) => D.rpoly(c, [-15.5, -13, 15.5, -13, 17.5, 2, 11, 12.8, -11, 12.8, -17.5, 2], [4, 4, 5, 5, 5, 5]), K.primary, { decal: (c) => D.vents(c, 0, 6.5, 3, 1.8, 5, 2.2, P.ink) });
      D.solid(c, (c) => D.rpoly(c, [-3.6, -23, 3.6, -23, 4.4, -1, 0, 2.5, -4.4, -1], [1.6, 1.6, 1, 1, 1]), K.trim, { k: 1, h: 0.6, lw: 2 });
      H.earPod(c, K, -20.6, 1.5, 5.2); H.earPod(c, K, 20.6, 1.5, 5.2);
    } else {
      D.solid(c, (c) => D.rpoly(c, [-20.5, -6, -13, -16, -4, -17, -6, 2, -11, 13, -17.5, 9], [4, 4, 3, 3, 3, 3]), K.primary, { decal: (c) => D.vents(c, -12.5, 4, 2, 1.5, 3.8, 1.8, P.ink) });
      D.solid(c, (c) => D.rpoly(c, [1, -11.5, 16, -11, 21, 2, 15, 13.6, 2, 13.6], [3, 4, 5, 4, 3]), K.primary, { decal: (c) => D.vents(c, 10.5, 9.6, 2, 1.5, 3.8, 1.8, P.ink) });
      D.solid(c, (c) => D.rpoly(c, [-13, -17.6, 1, -23, 8, -19.6, -2, -14.6], [2, 2, 2, 2]), K.trim, { k: 1, h: 0.6, lw: 2 });
      H.earPod(c, K, -4, 1.5, 6);
      D.solid(c, (c) => D.rr(c, 4.4, -7.4, 16.8, 9.6, 4.8), V, { k: 1.8, h: 1, decal: (c) => { slitEyes(c, 'right', face, look, eyeCol); gloss(c, 6.6, -6.2, 5); } });
    }
  };

  /* SCOUT (Scrapper) — dark visor, ONE big glowing lens, bolted eye patch, antenna */
  function lens(c, K, V, x, y, r, face, eyeCol, side = 1) {
    D.glow(c, x, y, r * 2.4, rgbOf(V.b), 0.3);
    D.solid(c, (c) => D.circ(c, x, y, r + 2.3), K.joint, { k: 1.2, h: 0.6, lw: 2.2 });
    D.solid(c, (c) => D.circ(c, x, y, r), V, { k: 1.6, h: 0.9, lw: 1.6,
      decal: (c) => { H.eye(c, x - 0.4, y + 0.2, r * 0.66, r * 0.98, face, side, eyeCol); c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); D.circ(c, x - r * 0.45, y - r * 0.5, r * 0.22); c.fill(); } });
  }
  HELMS.scout = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    H.scaledLW(c, 0.95, () => {
      if (view === 'down') {
        antenna(c, -16, -4, -22.5, -29, K.trim);
        D.solid(c, H.shellPath, K.secondary, { k: 2.6, h: 1.3 });
        D.solid(c, (c) => D.rpoly(c, [-9, -18.2, 9, -18.2, 10.6, -10.5, -10.6, -10.5], [3, 3, 1, 1]), K.primary, { k: 1.6,
          decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -10, -14.6, 20, 2, 0); c.fill(); } });
        D.solid(c, (c) => D.rpoly(c, [-8.6, 3.6, 8.6, 3.6, 6.8, 12.8, -6.8, 12.8], [2, 2, 2.6, 2.6]), K.primary, { k: 1.6, decal: (c) => D.vents(c, 0, 9.4, 3, 1.6, 4.2, 1.9, P.ink) });
        H.earPod(c, K, -18.4, 1.5); H.earPod(c, K, 18.4, 1.5);
        D.solid(c, H.visorFront, DV, { k: 2.2, h: 1.1, decal: () => gloss(c, -11, -9.6, 5, 1.4) });
        // bolted plate over the dead eye
        D.solid(c, (c) => D.rpoly(c, [-13.4, -9, -2.6, -10, -1.4, 2, -11.8, 3.6], 2), K.primary, { k: 1.3, h: 0.6, lw: 1.9,
          decal: (c) => { c.fillStyle = P.ink; [[-10.6, -6.6], [-4.4, -7.2], [-4, -0.6], [-9.8, 0.6]].forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 0.8); c.fill(); }); c.strokeStyle = K.primary.d; c.lineWidth = 1; c.beginPath(); c.moveTo(-11, -3); c.lineTo(-3.4, -4); c.stroke(); } });
        lens(c, K, V, 5.8 + look * 0.5, -2.2, 6.2, face, eyeCol, 1);
      } else if (view === 'up') {
        antenna(c, -16, -4, -21, -29, K.trim);
        D.solid(c, H.shellPath, K.secondary, { k: 2.6, h: 1.3 });
        D.solid(c, (c) => D.rpoly(c, [-12.8, -12.6, 12.8, -12.6, 15, -1, 9.2, 10.4, -9.2, 10.4, -15, -1], [3, 3, 4, 4, 4, 4]), K.primary, {
          decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -15, -7, 30, 2.4, 0); c.fill(); D.vents(c, 0, 4, 3, 1.6, 4.2, 1.9, P.ink); } });
        H.earPod(c, K, -18.4, 1.5); H.earPod(c, K, 18.4, 1.5);
      } else {
        antenna(c, -6, -6, -14, -30, K.trim);
        D.solid(c, H.shellPath, K.secondary, { k: 2.6, h: 1.3 });
        D.solid(c, (c) => D.rpoly(c, [-18.4, -3, -14.2, -13.4, -4.6, -17.2, -1.6, -10.2, -5.2, 2.6, -10.4, 11.6, -16.4, 8.4], [3, 4, 3, 3, 3, 3, 3]), K.primary, {
          decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -19, -8, 18, 2.2, 0); c.fill(); } });
        D.solid(c, (c) => D.rpoly(c, [2.4, 4, 15.6, 3.6, 12.4, 12.6, 3, 12.6], [2, 2, 2.6, 2.6]), K.primary, { k: 1.6, decal: (c) => D.vents(c, 8.6, 9, 2, 1.5, 3.8, 1.8, P.ink) });
        H.earPod(c, K, -3.6, 1.4, 5.6);
        D.solid(c, H.visorSide, DV, { k: 2.2, h: 1.1 });
        lens(c, K, V, 12 + look * 0.4, -2.4, 5.2, face, eyeCol, 1);
      }
    });
  };

  /* REAPER — angular helm, swept fins, glowing V visor */
  const rpShell = (c) => D.rpoly(c, [-12, -17.5, 12, -17.5, 18.8, -7, 17.5, 5, 7.5, 15, -7.5, 15, -17.5, 5, -18.8, -7], [5, 5, 4, 4, 3, 3, 4, 4]);
  function fin(c, K, pts) { D.solid(c, (c) => D.rpoly(c, pts, [2, 1, 1, 2]), K.primary, { k: 1.4, h: 0.7, lw: 2.1, decal: (c) => { c.strokeStyle = K.trim.b; c.lineWidth = 1.4; c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[2], pts[3]); c.stroke(); } }); }
  HELMS.reaper = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0, rgb = rgbOf(K.trim.b);
    if (view === 'down' || view === 'up') {
      fin(c, K, [-13.5, -9, -27, -29, -22.5, -30, -9, -15]);
      fin(c, K, [13.5, -9, 27, -29, 22.5, -30, 9, -15]);
      D.solid(c, rpShell, K.secondary, { k: 2.6, h: 1.3 });
      if (view === 'down') {
        D.solid(c, (c) => D.rpoly(c, [-7, -18.6, 7, -18.6, 4, -9.5, -4, -9.5], [3, 3, 1, 1]), K.primary, { k: 1.4,
          decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -0.9, -18.6, 1.8, 9, 0.6); c.fill(); } });
        D.solid(c, (c) => D.rpoly(c, [-15.5, -1, 15.5, -1, 7.2, 14, -7.2, 14], [3, 3, 3, 3]), K.primary, { k: 1.6,
          decal: (c) => { c.fillStyle = P.ink; for (let i = -1; i <= 1; i++) { c.beginPath(); D.rr(c, i * 3.4 - 0.7, 5, 1.4, 6, 0.7); c.fill(); } } });
        H.earPod(c, K, -18.4, 1, 4.2); H.earPod(c, K, 18.4, 1, 4.2);
        const vpath = (c) => D.rpoly(c, [-16, -11.5, -3, -5.8, 3, -5.8, 16, -11.5, 15, -2.6, 3, 3, -3, 3, -15, -2.6], 1.5);
        D.solid(c, vpath, V, { k: 1.4, h: 0.8, decal: (c) => { H.eye(c, -7.6 + look, -3.6, 4.6, 3.6, face, -1, eyeCol); H.eye(c, 7.6 + look, -3.6, 4.6, 3.6, face, 1, eyeCol); gloss(c, -13, -9.6, 5, 1.2); } });
        if (face !== 'off' && face !== 'dead') { D.glow(c, -7.6 + look, -3.6, 9, rgb, 0.45); D.glow(c, 7.6 + look, -3.6, 9, rgb, 0.45); }
      } else {
        D.solid(c, (c) => D.rpoly(c, [-13, -12, 13, -12, 15, -1, 7, 13, -7, 13, -15, -1], [3, 3, 4, 4, 4, 4]), K.primary, {
          decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -1, -12, 2, 24, 0.8); c.fill(); D.vents(c, 0, 5.4, 2, 1.6, 4, 1.8, P.ink); } });
        H.earPod(c, K, -18.4, 1, 4.2); H.earPod(c, K, 18.4, 1, 4.2);
      }
    } else {
      fin(c, K, [-5, -12, -28, -25, -26, -28.5, -2, -17]);
      D.solid(c, rpShell, K.secondary, { k: 2.6, h: 1.3 });
      D.solid(c, (c) => D.rpoly(c, [-18.4, -4, -13, -14.5, -5, -17, -3, -6, -7, 4, -12, 12.5, -16.5, 6], [3, 3, 3, 3, 3, 3, 3]), K.primary, {
        decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -19, -7.5, 17, 1.8, 0); c.fill(); } });
      D.solid(c, (c) => D.rpoly(c, [1.5, -1, 18, -1, 15, 6, 7, 15, 2, 13], [2, 3, 3, 3, 2]), K.primary, { k: 1.5,
        decal: (c) => { c.fillStyle = P.ink; for (let i = 0; i < 2; i++) { c.beginPath(); D.rr(c, 8 + i * 3.4, 5, 1.4, 5.6, 0.7); c.fill(); } } });
      H.earPod(c, K, -6, 1, 4.6);
      D.solid(c, (c) => D.rpoly(c, [1, -10.5, 18.8, -7.6, 17.8, -1.6, 6, 3, 1, 1], 1.5), V, { k: 1.4, h: 0.8,
        decal: (c) => { H.eye(c, 9.6 + look * 0.6, -3.6, 4, 3.4, face, -1, eyeCol); H.eye(c, 15.2 + look * 0.4, -3.6, 2.6, 3.2, face, 1, eyeCol); } });
      if (face !== 'off' && face !== 'dead') D.glow(c, 12 + look * 0.5, -3.6, 10, rgb, 0.45);
    }
  };

  /* HYBRID — the Ranger helm, cracked open by chitin growth; one acid alien eye */
  function hybridEyes(c, view, face, look, col) {
    if (view === 'down') {
      H.eye(c, -5.4 + look, -2, 3.6, 5.6, face, -1, '#7f9a5c');
      H.eye(c, 5.8 + look, -2.4, 5.4, 7.6, face, 1, col);
    } else {
      H.eye(c, 8.2 + look * 0.6, -2.4, 3.2, 5.4, face, -1, '#7f9a5c');
      H.eye(c, 14 + look * 0.4, -2.6, 3.4, 7, face, 1, col);
    }
  }
  const CHIT = P.chitin, FLESH = P.flesh;
  function growth(c, K, view) {
    const acid = P.acid.rgb;
    if (view === 'down') {
      D.solid(c, (c) => D.ell(c, 12, -11.5, 7.2, 5), FLESH, { k: 1.4, h: 0.7, lw: 2 });
      spike(c, CHIT, 9, -14, -1.9, 15, 3, -0.5); spike(c, CHIT, 14, -12, -1.1, 13, 2.8, -0.4); spike(c, CHIT, 17, -6.5, -0.45, 9, 2.4, -0.3);
      D.solid(c, (c) => D.rpoly(c, [6, -15, 15, -17, 19.5, -9, 14, -6.5, 8, -9.5], 2.4), CHIT, { k: 1.2, h: 0.6, lw: 2 });
      D.glow(c, 12.5, -8.6, 4, acid, 0.8); D.fill(c, (c) => D.circ(c, 12.5, -8.6, 1), P.acid.l);
      // cracks spreading from the alien eye
      c.strokeStyle = P.ink; c.lineWidth = 1.1; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(9.6, -7.4); c.lineTo(12.2, -9.6); c.moveTo(10.6, 2); c.lineTo(12.8, 4.4); c.lineTo(12, 5.4); c.moveTo(1.4, -5.6); c.lineTo(-0.8, -8.2); c.stroke();
    } else if (view === 'up') {
      D.solid(c, (c) => D.ell(c, 11, -10, 7, 5), FLESH, { k: 1.4, h: 0.7, lw: 2 });
      spike(c, CHIT, 8, -14, -1.9, 15, 3, -0.5); spike(c, CHIT, 13, -12, -1.1, 13, 2.8, -0.4); spike(c, CHIT, 16.5, -6, -0.45, 9, 2.4, -0.3);
      D.solid(c, (c) => D.rpoly(c, [5, -15, 14, -17, 18.5, -9, 13, -6, 7, -9], 2.4), CHIT, { k: 1.2, h: 0.6, lw: 2 });
    } else {
      D.solid(c, (c) => D.ell(c, -8, -12, 7, 5), FLESH, { k: 1.4, h: 0.7, lw: 2 });
      spike(c, CHIT, -4, -15, -2.2, 15, 3, -0.5); spike(c, CHIT, -10, -13, -2.6, 13, 2.8, -0.4); spike(c, CHIT, -15, -8, -2.9, 10, 2.4, -0.3);
      D.solid(c, (c) => D.rpoly(c, [-14, -15, -4, -18, 0, -11, -6, -7.5, -13, -9], 2.4), CHIT, { k: 1.2, h: 0.6, lw: 2 });
      D.glow(c, -8, -9.5, 4, acid, 0.8); D.fill(c, (c) => D.circ(c, -8, -9.5, 1), P.acid.l);
    }
  }
  HELMS.hybrid = (c, K, view, face, o) => {
    H.helmet(c, K, view, face, Object.assign({}, o, { base: true, eyes: hybridEyes }));
    growth(c, K, view);
    if (view !== 'up' && face !== 'off' && face !== 'dead') D.glow(c, view === 'down' ? 5.6 : 13.8, -2.4, 10, P.acid.rgb, 0.5);
  };

  /* DROID (Broker) — CRT head with a pixel face, speaker ears, antenna */
  const GLYPH = {
    normal: ['111', '111', '111'], blink: ['000', '000', '111'], focus: ['000', '111', '111'], happy: ['010', '101', '000'],
    hurt: ['100', '010', '100'], dead: ['101', '010', '101'], dizzy: ['011', '101', '110'], sad: ['000', '110', '011'],
    shock: ['111', '101', '111'], angry: ['100', '110', '111'], tired: ['000', '111', '000'], love: ['101', '111', '010'],
  };
  function pixelEye(c, cx, cy, face, col, px, mirror) {
    const g = GLYPH[face] || GLYPH.normal;
    c.fillStyle = col;
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
      const on = g[r][mirror ? 2 - q : q] === '1'; if (!on) continue;
      c.beginPath(); D.rr(c, cx + (q - 1.5) * px + 0.2, cy + (r - 1.5) * px + 0.2, px - 0.4, px - 0.4, 0.5); c.fill();
    }
  }
  function pixelFace(c, view, face, look, col) {
    if (face === 'off') return;
    const px = 2.3;
    const l = face === 'wink' ? 'normal' : face, r = face === 'wink' ? 'happy' : face;
    if (view === 'down') { pixelEye(c, -5.2 + look, -3.6, l, col, px, false); pixelEye(c, 5.2 + look, -3.6, r, col, px, true); }
    else pixelEye(c, 10.6 + look * 0.5, -3.6, r, col, px, true);
  }
  function screen(c, x, y, w, h, view, face, look, V, t) {
    D.fill(c, (c) => D.rr(c, x, y, w, h, 3.6), '#0b1d1c');
    D.clipTo(c, (c) => D.rr(c, x, y, w, h, 3.6), () => {
      if (face !== 'off') D.glow(c, x + w / 2, y + h / 2, w * 0.7, rgbOf(V.b), 0.35);
      pixelFace(c, view, face, look, face === 'love' ? P.health.l : V.l);
      c.fillStyle = 'rgba(0,0,0,0.28)';
      for (let yy = y + 0.6; yy < y + h; yy += 1.8) c.fillRect(x, yy, w, 0.7);
      c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); D.rr(c, x + 1.2, y + 1, w * 0.5, 1.8, 0.9); c.fill();
    });
  }
  HELMS.droid = (c, K, view, face, o, { V }) => {
    const look = o.look || 0;
    const bulb = (x, y) => { D.glow(c, x, y, 7, P.credit.rgb || '234,191,58', 0.5); };
    if (view === 'down') {
      antenna(c, 0, -16, 0, -27, P.credit); bulb(0, -27);
      D.solid(c, (c) => D.circ(c, -18.6, 1, 4.8), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.circ(c, 18.6, 1, 4.8), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, -18, -17.5, 36, 30, 8), K.primary, { k: 2.4, h: 1.2,
        decal: (c) => { c.fillStyle = K.primary.d; [[-14.6, -14], [14.6, -14], [-14.6, 9], [14.6, 9]].forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 1.1); c.fill(); }); } });
      D.solid(c, (c) => D.rr(c, -14.4, -13.4, 28.8, 20.2, 5.6), K.joint, { k: 1.2, h: 0.6, lw: 2 });
      screen(c, -12.4, -11.6, 24.8, 16.4, 'down', face, look, V);
      D.solid(c, (c) => D.rr(c, -7.6, 7.8, 15.2, 4.2, 2), K.secondary, { k: 0.8, h: 0.4, lw: 1.6, decal: (c) => D.vents(c, 0, 10, 4, 1, 2.6, 2.4, P.ink) });
    } else if (view === 'up') {
      antenna(c, 0, -16, 0, -27, P.credit); bulb(0, -27);
      D.solid(c, (c) => D.circ(c, -18.6, 1, 4.8), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.circ(c, 18.6, 1, 4.8), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, -18, -17.5, 36, 30, 8), K.primary, { k: 2.4, h: 1.2 });
      D.solid(c, (c) => D.rr(c, -11.5, -11.5, 23, 18, 4), K.secondary, { k: 1.4, h: 0.6, lw: 2,
        decal: (c) => { D.vents(c, 0, -2.5, 4, 1.4, 3.4, 2.4, P.ink); c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -8, 2.6, 16, 1.8, 0.9); c.fill(); } });
    } else {
      antenna(c, -3, -16, -4, -27, P.credit); bulb(-4, -27);
      D.solid(c, (c) => D.rr(c, -15.5, -17.5, 32, 30, 8), K.primary, { k: 2.4, h: 1.2 });
      D.solid(c, (c) => D.circ(c, -5, 1, 5.2), K.secondary, { k: 1.2, h: 0.6, lw: 2.2, decal: (c) => D.vents(c, -5, 1, 3, 1, 3.6, 1.8, P.ink) });
      D.solid(c, (c) => D.rr(c, 3, -13.4, 14.6, 20.2, 4.6), K.joint, { k: 1.2, h: 0.6, lw: 2 });
      screen(c, 4.4, -11.6, 11.8, 16.4, 'right', face, look, V);
    }
  };

  /* TECH (Wire) — bubble helmet, wide glass visor, headset + boom mic */
  const bubble = (c) => D.ell(c, 0, -2, 18.8, 16.8);
  HELMS.tech = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    const stripe = (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -3.4, -20, 6.8, 9, 1); c.fill(); };
    if (view === 'down') {
      antenna(c, 19, -4, 23, -24, K.secondary, 0, 1.6);
      D.solid(c, bubble, K.primary, { k: 2.6, h: 1.3, decal: stripe });
      D.solid(c, (c) => D.rr(c, 15.4, -7, 7.6, 14, 3.4), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.ell(c, 0, 0.6, 14.4, 11.4), V, { k: 2.4, h: 1.2,
        decal: (c) => { H.drawEyes(c, 'down', face, look, eyeCol); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0.6, 11.4, PI * 1.08, PI * 1.38); c.stroke(); c.beginPath(); D.circ(c, -2.6, -9.2, 0.9); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); } });
      D.solid(c, (c) => D.rr(c, -23, -7, 7.6, 14, 3.4), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      c.beginPath(); c.moveTo(-19, 6); c.quadraticCurveTo(-18, 12.5, -9.6, 12.2); c.lineCap = 'round'; c.lineWidth = 3.6; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = K.joint.l; c.stroke();
      D.solid(c, (c) => D.rr(c, -10.6, 10.2, 4.6, 3.6, 1.6), K.trim, { k: 0.6, h: 0.3, lw: 1.6 });
    } else if (view === 'up') {
      antenna(c, 19, -4, 23, -24, K.secondary, 0, 1.6);
      D.solid(c, bubble, K.primary, { k: 2.6, h: 1.3, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -3.4, -20, 6.8, 30, 1); c.fill(); D.vents(c, 0, 8, 3, 1.4, 3.6, 1.8, P.ink); } });
      D.solid(c, (c) => D.rr(c, 15.4, -7, 7.6, 14, 3.4), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, -23, -7, 7.6, 14, 3.4), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
    } else {
      antenna(c, -6, -10, -11, -28, K.secondary, 0, 1.6);
      D.solid(c, bubble, K.primary, { k: 2.6, h: 1.3, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -9, -20, 6.8, 10, 1); c.fill(); } });
      D.solid(c, (c) => D.ell(c, 8, 0.6, 10.6, 10.8), V, { k: 2.2, h: 1.1,
        decal: (c) => { H.drawEyes(c, 'right', face, look, eyeCol); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.arc(8, 0.6, 8.6, PI * 1.1, PI * 1.4); c.stroke(); } });
      D.solid(c, (c) => D.circ(c, -5, 0, 6.2), K.secondary, { k: 1.2, h: 0.6, lw: 2.2 });
      c.beginPath(); c.moveTo(-3, 5); c.quadraticCurveTo(-1, 12, 6.6, 12.2); c.lineCap = 'round'; c.lineWidth = 3.6; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = K.joint.l; c.stroke();
      D.solid(c, (c) => D.rr(c, 5.4, 10.2, 4.6, 3.6, 1.6), K.trim, { k: 0.6, h: 0.3, lw: 1.6 });
    }
  };

  /* PROTO — unpainted primer Ranger helm, barcode, stitched seam, mismatched panels */
  function barcode(c, x, y, w, h) {
    c.fillStyle = '#f2efe6'; c.beginPath(); D.rr(c, x - 1, y - 1, w + 2, h + 2, 0.8); c.fill();
    c.fillStyle = P.ink; let xx = x; let i = 0;
    while (xx < x + w - 0.4) { const bw = [0.5, 1, 0.5, 1.4, 0.5, 0.8][i % 6]; c.fillRect(xx, y, bw, h); xx += bw + [0.6, 0.5, 0.9, 0.5][i % 4]; i++; }
  }
  function seam(c, x0, y0, x1, y1) {
    c.save(); c.setLineDash([1.6, 1.8]); c.strokeStyle = 'rgba(18,18,20,0.75)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore();
  }
  HELMS.proto = (c, K, view, face, o) => {
    H.helmet(c, K, view, face, Object.assign({}, o, { base: true }));
    const patch = (pts) => D.clipTo(c, H.shellPath, () => D.solid(c, (c) => D.rpoly(c, pts, 1.5), K.alt2, { k: 1.4, h: 0.6, lw: 1.6 }));
    if (view === 'down') {
      patch([-19, -6, -15.5, -6, -13.5, 12, -19, 12]);
      barcode(c, -5, -17, 10, 3.6);
      H.earPod(c, Object.assign({}, K, { joint: K.alt1, secondary: K.alt1 }), 18.4, 1.5);
    } else if (view === 'up') {
      patch([12, -16, 19, -16, 19, 12, 12, 12]);
      seam(c, 0, -16, 0, 12);
      barcode(c, -6, -9.5, 12, 3.6);
    } else {
      seam(c, -12, -16, -16, 9);
      barcode(c, -14.5, -1.5, 8, 3);
      H.earPod(c, Object.assign({}, K, { joint: K.alt1, secondary: K.alt1 }), -3.6, 1.4, 5.6);
    }
  };

  /* ================================================================ PADS */
  KIT.pads.heavy = {
    scale: 1.2,
    draw(c, K, far) {
      const j = far ? H.dark(K.joint, 0.25) : K.joint;
      D.solid(c, (c) => D.rpoly(c, [-10.5, 3, 11.5, 2, 12.8, 10, 6, 14.6, -6, 14.6, -11, 9], 3), j, { k: 1.4, h: 0 });
      H.basePad(c, K, far, { decal: (c) => { c.fillStyle = P.ink; [[-5.5, -5.6], [5, -6.4]].forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 0.9); c.fill(); }); } });
    },
  };
  KIT.pads.light = { scale: 0.8 };
  KIT.pads.spiked = {
    draw(c, K, far) {
      const se = far ? H.dark(K.secondary, 0.25) : K.secondary;
      spike(c, se, -2, -8, -1.75, 10, 2.6, 0.25);
      spike(c, se, 5, -8, -1.15, 9, 2.4, 0.25);
      H.basePad(c, K, far);
    },
  };
  KIT.pads.hybrid = {
    draw(c, K, far, flip) {
      if (flip) return H.basePad(c, K, far);
      const ch = far ? H.dark(CHIT, 0.25) : CHIT;
      spike(c, ch, -3, -7, -1.8, 12, 2.8, 0.3); spike(c, ch, 4, -7, -1.2, 11, 2.6, 0.3); spike(c, ch, 9, -2, -0.5, 8, 2.2, 0.2);
      D.solid(c, (c) => D.blobPath(c, [-9.6, -2, -6, -9.6, 4, -10.6, 10.8, -4, 10.6, 5, 4, 10.2, -5, 10, -10.4, 5]), ch, { k: 1.6, h: 0.8,
        decal: (c) => { c.strokeStyle = ch.dd; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-8, 1); c.quadraticCurveTo(0, -4, 9.5, 0); c.moveTo(-6, 6); c.quadraticCurveTo(1, 2, 8, 6); c.stroke(); } });
      if (!far) { D.glow(c, 1, -4, 4.5, P.acid.rgb, 0.8); D.fill(c, (c) => D.circ(c, 1, -4, 1.1), P.acid.l); D.fill(c, (c) => D.circ(c, 5.6, 3, 0.8), P.acid.b); }
    },
  };
  KIT.pads.proto = { draw(c, K, far, flip) { H.basePad(c, K, far, { primary: flip ? K.alt1 : K.primary, stripes: !flip }); } };

  /* ================================================================ GUNS
     Same local frame as the base rifle: stock at x≈-14, grips at x≈-1 and
     x≈6, muzzle tip at x≈35 (the rig fires from x=36). */
  KIT.guns.scrap = (c, K, base) => {
    base(c, K);
    D.solid(c, (c) => D.rr(c, 6, -8.6, 3, 2.4, 0.6), K.joint, { k: 0.6, h: 0, lw: 1.4 });
    D.solid(c, (c) => D.rr(c, 1.6, -13.4, 13.6, 5, 2.4), K.joint, { k: 1, h: 0.5, lw: 1.8, decal: (c) => { c.fillStyle = K.primary.b; c.beginPath(); D.rr(c, 4, -13.4, 3, 5, 0); c.fill(); } });
    D.solid(c, (c) => D.circ(c, 15.4, -10.9, 2.1), K.visor, { k: 0.6, h: 0.4, lw: 1.4 });
    for (const x of [16.6, 20.6]) D.solid(c, (c) => D.rr(c, x, -3.9, 2.3, 7.8, 0.6), K.primary, { k: 0.5, h: 0.4, lw: 1.2 });
  };
  KIT.guns.reaper = (c, K, base) => {
    D.solid(c, (c) => D.poly(c, [13, 2.6, 33, 4, 38.5, 6, 30, 8.6, 13, 6.4]), SILVER, { k: 0.8, h: 0.5, lw: 1.8 });
    base(c, K);
    D.line(c, 15, 5.4, 33, 5.6, 'rgba(255,255,255,0.7)', 0.8);
  };
  KIT.guns.tri = (c, K) => {
    const J = K.joint, S = K.secondary, Pr = K.primary, lw = 2;
    D.solid(c, (c) => D.rpoly(c, [-13.5, -3.6, -3, -4, -3, 3.4, -11, 5, -14.2, 2.4], [1.6, 1, 1, 1.6, 1.6]), Pr, { k: 1.2, h: 0.6, lw });
    D.solid(c, (c) => D.rpoly(c, [-3, 2, 1.6, 2, 0.6, 9.2, -3, 8.6], 1.2), J, { k: 1, h: 0, lw });
    for (const y of [-3.6, 0, 3.6]) D.solid(c, (c) => D.rr(c, 12, y - 1.7, 21.5, 3.4, 1.6), J, { k: 0.8, h: 0.5, lw: 1.7 });
    D.solid(c, (c) => D.circ(c, 6.2, 7, 4.6), S, { k: 1.2, h: 0.6, lw, decal: (c) => { c.fillStyle = P.credit.b; c.beginPath(); D.circ(c, 6.2, 7, 2); c.fill(); } });
    D.solid(c, (c) => D.rr(c, -4, -5.6, 18, 10.4, 3), Pr, { k: 1.4, h: 0.7, lw,
      decal: (c) => { c.fillStyle = S.b; c.beginPath(); D.rr(c, 2, -5.6, 3.4, 10.4, 0); c.fill(); c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, 8.4, -3.6, 3.6, 1.6, 0.8); c.fill(); } });
    D.solid(c, (c) => D.rr(c, 13.5, -6, 8, 12, 2.4), S, { k: 1.2, h: 0.6, lw, decal: (c) => { c.fillStyle = P.ink; for (let i = 0; i < 2; i++) { c.beginPath(); D.rr(c, 15.4 + i * 3, -4.2, 1.1, 8.4, 0.5); c.fill(); } } });
    D.solid(c, (c) => D.rr(c, 29.6, -6, 5, 12, 1.8), Pr, { k: 1, h: 0.6, lw, decal: (c) => { c.fillStyle = P.ink; for (const y of [-3.6, 0, 3.6]) { c.beginPath(); D.circ(c, 33.6, y, 0.9); c.fill(); } } });
  };
  KIT.guns.bio = (c, K) => {
    const F = P.flesh, Ch = K.primary, lw = 2;
    D.solid(c, (c) => D.rpoly(c, [-3, 2, 1.6, 2, 0.6, 9.2, -3, 8.6], 1.2), K.joint, { k: 1, h: 0, lw });
    D.solid(c, (c) => { c.moveTo(-2, -5.4); c.quadraticCurveTo(16, -6.8, 32, -4); c.lineTo(32, 4); c.quadraticCurveTo(16, 6.8, -2, 5.4); c.closePath(); }, F, { k: 1.6, h: 0.8, lw,
      decal: (c) => { c.strokeStyle = F.d; c.lineWidth = 1; c.beginPath(); c.moveTo(4, -1.6); c.quadraticCurveTo(14, 0.6, 26, -1.2); c.stroke(); } });
    for (const x of [9, 17, 25]) D.solid(c, (c) => D.rr(c, x - 1.8, -6.2, 3.6, 12.4, 1.6), Ch, { k: 0.8, h: 0.5, lw: 1.6 });
    for (const y of [-3.2, 3.2]) spike(c, P.tooth, 31, y * 0.7, y > 0 ? 0.35 : -0.35, 6, 1.4, y > 0 ? -0.2 : 0.2, 1.3);
    D.glow(c, 33, 0, 7, P.acid.rgb, 0.7);
    D.fill(c, (c) => D.ell(c, 32.4, 0, 1.6, 2.6), P.acid.l);
    D.solid(c, (c) => D.ell(c, -7, 0, 8.6, 6.6), Ch, { k: 1.6, h: 0.8, lw,
      decal: (c) => { for (const [x, y] of [[-9, -2.4], [-5, 2], [-10, 2.6]]) { c.fillStyle = P.acid.b; c.beginPath(); D.circ(c, x, y, 1); c.fill(); } } });
    D.solid(c, (c) => D.rpoly(c, [4, 3, 9, 3, 8, 10.6, 4.2, 10.2], 1.2), K.joint, { k: 1, h: 0.5, lw });
  };
  function tabletShape(c, K, x, y, glow = 0, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    if (glow > 0) D.glow(c, 0, 0, 14, rgbOf(P.heroShot.b), glow * 0.8);
    D.solid(c, (c) => D.rr(c, -7.6, -5.4, 15.2, 10.8, 2.4), K.joint, { k: 1, h: 0.5, lw: 2 });
    const scr = glow > 0 ? D.mix(K.trim.b, P.heroShot.core, glow * 0.7) : K.trim.d;
    D.fill(c, (c) => D.rr(c, -5.6, -3.8, 11.2, 7.6, 1.4), scr);
    c.fillStyle = glow > 0 ? '#fff' : K.trim.l; c.beginPath(); D.rr(c, -3, -0.8, 6, 1.6, 0.8); c.fill(); c.beginPath(); D.circ(c, -3.2, 0, 1.3); D.circ(c, 3.2, 0, 1.3); c.fill();
    c.restore();
  }
  KIT.guns.tablet = (c, K) => tabletShape(c, K, 4, 0, 0);

  /* ================================================================ HOLD */
  KIT.hold.tablet = (c, K, pose, body, layer) => {
    const fire = pose.firing != null ? Math.max(0, 1 - pose.firing / 0.35) : 0;
    if (body === 'down') {
      if (layer !== 'front') return;
      tabletShape(c, K, 0, -18.5, fire);
      H.arm(c, K, -12, -27, -7.6, -18.8, -15.6, -21);
      H.arm(c, K, 12, -27, 7.6, -18.8, 15.6, -21);
    } else if (body === 'up') {
      if (layer !== 'back') return;
      H.arm(c, K, -12, -27, -7, -21); H.arm(c, K, 12, -27, 7, -21);
    } else {
      const flip = body === 'left';
      H.mirrored(c, flip, () => {
        if (layer === 'back') H.arm(c, K, -2.5, -27, 13.4, -20.5);
        if (layer === 'front') { tabletShape(c, K, 11, -21, fire, -0.25); H.arm(c, K, 1.5, -28, 8.2, -19.6, 3, -21); }
      });
    }
  };

  /* ================================================================ CHEST */
  KIT.chest.plate = (c, K, view) => {
    if (view === 'down') D.solid(c, (c) => D.rpoly(c, [-9.6, -34, 9.6, -34, 8.6, -25.6, 0, -22.6, -8.6, -25.6], [2, 2, 2, 2, 2]), K.primary, { k: 1.4, h: 0.8, lw: 2,
      decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -9.6, -31.6, 19.2, 2, 0); c.fill(); c.fillStyle = P.ink; for (const x of [-5.6, 5.6]) { c.beginPath(); D.circ(c, x, -27.6, 0.9); c.fill(); } } });
  };
  KIT.chest.coin = (c, K, view) => {
    if (view === 'down') {
      D.fill(c, (c) => D.rr(c, -5, -31.6, 10, 2.8, 1.4), P.ink);
      D.solid(c, (c) => { c.arc(0, -31.4, 3.4, PI, TAU); c.closePath(); }, P.credit, { k: 0.6, h: 0.3, lw: 1.4 });
      D.fill(c, (c) => D.rr(c, -5.6, -30.4, 11.2, 1.8, 0.9), P.ink);
    } else if (view === 'side') D.fill(c, (c) => D.rr(c, 6.4, -30, 2.2, 5, 1), P.ink);
  };
  KIT.chest.proto = (c, K, view) => {
    if (view === 'down') barcode(c, 3.2, -32.2, 6.4, 3);
    if (view === 'up') { c.save(); c.globalAlpha = 0.85; D.label(c, 'P-0', 0, -24, 5.5, K.trim.b); c.restore(); }
  };

  /* ================================================================ BACKS */
  const BK = KIT.backs;
  const walkSway = (pose) => (pose.phase != null ? Math.sin(pose.phase * TAU) : 0);

  // BULWARK — tower shield slung on the back
  function towerShield(c, K, x, y, w, h, rot) {
    c.save(); c.translate(x, y); c.rotate(rot);
    D.solid(c, (c) => D.rr(c, -w / 2, -h / 2, w, h, 7), K.primary, { k: 2.2, h: 1.1,
      decal: (c) => {
        c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -w / 2, -h / 2 + 7, w, 3, 0); c.fill();
        c.strokeStyle = K.trim.b; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-w * 0.28, h * 0.08); c.lineTo(0, h * 0.24); c.lineTo(w * 0.28, h * 0.08); c.stroke();
        c.beginPath(); c.moveTo(-w * 0.28, h * 0.22); c.lineTo(0, h * 0.38); c.lineTo(w * 0.28, h * 0.22); c.stroke();
        c.fillStyle = P.ink; for (const [px, py] of [[-w / 2 + 3.4, -h / 2 + 3.4], [w / 2 - 3.4, -h / 2 + 3.4], [-w / 2 + 3.4, h / 2 - 3.4], [w / 2 - 3.4, h / 2 - 3.4]]) { c.beginPath(); D.circ(c, px, py, 0.9); c.fill(); }
      } });
    D.solid(c, (c) => D.rr(c, -w * 0.3, -h / 2 + 12, w * 0.6, 3.2, 1.6), K.visor, { k: 0.6, h: 0.3, lw: 1.6 });
    c.restore();
  }
  BK.shield = (c, K, body, layer) => {
    if (body === 'down' && layer === 'behind') towerShield(c, K, -7, -32, 34, 42, -0.32);
    else if (body === 'up' && layer === 'front') towerShield(c, K, 1, -27, 32, 38, -0.1);
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => {
      D.solid(c, (c) => D.rr(c, -26, -50, 9, 40, 4), K.primary, { k: 1.6, h: 0.8, decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -26, -40, 9, 3, 0); c.fill(); } });
      D.solid(c, (c) => D.rr(c, -18.5, -46, 4, 32, 2), K.secondary, { k: 0.8, h: 0.4, lw: 1.8 });
    });
  };

  // REAPER — tattered cape + high collar
  function capeShape(c, K, x0, x1, top, bot, sway, flare, teeth = 5) {
    const R = K.cape || K.secondary;
    D.solid(c, (c) => {
      c.moveTo(x0, top); c.lineTo(x1, top);
      c.quadraticCurveTo(x1 + flare * 0.6 + sway, (top + bot) / 2, x1 + flare + sway, bot);
      const w = (x1 + flare) - (x0 - flare);
      for (let i = teeth; i >= 0; i--) {
        const px = x0 - flare + sway + (w * i) / teeth;
        c.lineTo(px, bot - (i % 2 ? 4.5 : 0) + Math.sin(i * 1.7 + sway) * 1.2);
      }
      c.quadraticCurveTo(x0 - flare * 0.6 + sway, (top + bot) / 2, x0, top);
      c.closePath();
    }, R, { k: 2.4, h: 1, decal: (c) => { c.strokeStyle = R.dd; c.lineWidth = 1.2; c.beginPath(); c.moveTo((x0 + x1) / 2 - 4, top + 6); c.lineTo((x0 + x1) / 2 - 6 + sway, bot - 6); c.moveTo((x0 + x1) / 2 + 5, top + 6); c.lineTo((x0 + x1) / 2 + 7 + sway, bot - 5); c.stroke(); } });
  }
  BK.cape = (c, K, body, layer, pose, s) => {
    const T = TIME(s), sw = Math.sin(T * 2.2) * 1.2 + walkSway(pose) * 1.6, R = K.cape || K.secondary;
    if (body === 'down' && layer === 'behind') capeShape(c, K, -13, 13, -32, -1, sw, 7, 6);
    else if (body === 'up' && layer === 'front') capeShape(c, K, -14, 14, -33, -8, sw, 5, 6);
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => {
      const run = pose.phase != null ? 1 : 0, tr = -6 - run * 7 + Math.sin(T * 2.4) * 1.5;
      D.solid(c, (c) => { c.moveTo(-2, -34); c.quadraticCurveTo(-12, -24, -10 + tr, -2); for (let i = 0; i < 4; i++) c.lineTo(-10 + tr + i * 2.8, -2 - (i % 2 ? 4 : 0)); c.quadraticCurveTo(-1, -16, 2, -32); c.closePath(); }, R, { k: 2, h: 0.9 });
    });
    if (layer === 'neck') {
      if (body === 'down') D.solid(c, (c) => D.rpoly(c, [-11, -38, 11, -38, 13, -31, -13, -31], [3, 3, 2, 2]), R, { k: 1.2, h: 0.6, lw: 2 });
      else if (body === 'up') D.solid(c, (c) => D.rpoly(c, [-12, -40, 12, -40, 13, -31, -13, -31], [3, 3, 2, 2]), R, { k: 1.2, h: 0.6, lw: 2 });
      else H.mirrored(c, body === 'left', () => D.solid(c, (c) => D.rpoly(c, [-9, -39, 6, -37, 8, -31, -10, -31], [3, 3, 2, 2]), R, { k: 1.2, h: 0.6, lw: 2 }));
    }
  };

  // SCRAPPER — scarf (neck wrap + fluttering tails) and a bedroll on the pack
  BK.scarf = (c, K, body, layer, pose, s) => {
    const T = TIME(s), R = K.scarf, f = Math.sin(T * 5) * 2 + walkSway(pose) * 2;
    const tail = (x0, y0, x1, y1, w) => D.solid(c, (c) => { c.moveTo(x0, y0 - w / 2); c.quadraticCurveTo((x0 + x1) / 2, y0 - 4 + f * 0.5, x1, y1 + f); c.lineTo(x1 - 1, y1 + w + f); c.quadraticCurveTo((x0 + x1) / 2, y0 + w - 2 + f * 0.5, x0, y0 + w / 2); c.closePath(); }, R, { k: 1.2, h: 0.5, lw: 2 });
    if (layer === 'neck') {
      if (body === 'down' || body === 'up') D.solid(c, (c) => D.rr(c, -11, -38.5, 22, 7, 3.4), R, { k: 1.4, h: 0.7, lw: 2, decal: (c) => { c.strokeStyle = R.d; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, -38); c.lineTo(-4, -31.8); c.moveTo(3, -38); c.lineTo(5, -31.8); c.stroke(); } });
      else H.mirrored(c, body === 'left', () => D.solid(c, (c) => D.rr(c, -9, -38.5, 17, 7, 3.4), R, { k: 1.4, h: 0.7, lw: 2 }));
    }
    if (layer === 'behind' && body === 'down') tail(-6, -35, -22, -27, 4.6);
    if (layer === 'front' && body === 'up') tail(4, -35, 20, -24, 4.6);
    if (layer === 'behind' && (body === 'left' || body === 'right')) H.mirrored(c, body === 'left', () => { tail(-4, -35, -22 - (pose.phase != null ? 4 : 0), -30, 4.6); });
  };
  BK.scrap = (c, K, body, layer) => {
    const roll = (x0, x1, y) => D.solid(c, (c) => D.capsule(c, x0, y, x1, y, 3.8), K.trim, { k: 1, h: 0.6, lw: 2, decal: (c) => { c.fillStyle = K.trim.d; for (const x of [x0 + 5, x1 - 5]) { c.beginPath(); D.rr(c, x - 1, y - 4, 2, 8, 0.4); c.fill(); } } });
    if (body === 'up' && layer === 'front') { roll(-11, 11, -31); D.solid(c, (c) => D.rr(c, 8, -24, 6, 8, 2), P.steel, { k: 0.8, h: 0.5, lw: 1.8 }); }
    if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => D.solid(c, (c) => D.circ(c, -12, -33, 4.2), K.trim, { k: 1, h: 0.6, lw: 2, decal: (c) => { c.strokeStyle = K.trim.d; c.lineWidth = 1; c.beginPath(); c.arc(-12, -33, 2.2, 0, 5); c.stroke(); } }));
  };

  // HYBRID — membrane wings (fold on the ground, beat in flight)
  function wing(c, K, spread, far) {
    const L = (a, b) => [A.lerp(a[0], b[0], spread), A.lerp(a[1], b[1], spread)];
    const W = L([7, -9], [17, -17]), T1 = L([12, -3], [40, -14]), T2 = L([11, 3], [36, 2]), T3 = L([7, 7], [22, 12]), R2 = [1, 6];
    const mem = far ? H.dark(P.flesh, 0.3) : P.flesh, bone = far ? H.dark(K.primary, 0.3) : K.primary;
    const scal = (a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return [mx - (mx - 0) * 0.18, my - (my - 0) * 0.18]; };
    c.save(); c.globalAlpha *= 0.92;
    D.solid(c, (c) => {
      c.moveTo(0, 0); c.lineTo(W[0], W[1]); c.lineTo(T1[0], T1[1]);
      let q = scal(T1, T2); c.quadraticCurveTo(q[0], q[1], T2[0], T2[1]);
      q = scal(T2, T3); c.quadraticCurveTo(q[0], q[1], T3[0], T3[1]);
      q = scal(T3, R2); c.quadraticCurveTo(q[0], q[1], R2[0], R2[1]); c.closePath();
    }, mem, { k: 2, h: 0.8, lw: 2,
      decal: (c) => { c.strokeStyle = mem.d; c.lineWidth = 0.9; for (const T of [T1, T2, T3]) { c.beginPath(); c.moveTo((W[0] + T[0]) / 2, (W[1] + T[1]) / 2); c.lineTo(T[0] * 0.5, T[1] * 0.5 + 3); c.stroke(); } } });
    c.restore();
    for (const T of [T1, T2, T3]) D.solid(c, (c) => D.capsule(c, W[0], W[1], T[0], T[1], 1.1), bone, { k: 0.6, h: 0.3, lw: 1.5 });
    D.solid(c, (c) => D.capsule(c, 0, 0, W[0], W[1], 2.2), bone, { k: 0.8, h: 0.4, lw: 1.8 });
    spike(c, CHIT, W[0], W[1], -1.9, 5, 1.4, 0.2, 1.3);
  }
  function wingPair(c, K, s, pose, rootX, rootY, far) {
    const T = TIME(s), fly = pose.jet > 0 || s.state === 'fly';
    const beat = fly ? Math.sin(T * TAU * 2.4) : 0;
    const spread = fly ? 1 : 0.45 + 0.05 * Math.sin(T * 1.8);
    const ang = fly ? -0.25 + beat * 0.5 : 0.35;
    const sy = fly ? 1 - Math.abs(beat) * 0.12 : 1;
    for (const sgn of [-1, 1]) {
      c.save(); c.translate(rootX * sgn, rootY); c.scale(sgn, sy); c.rotate(ang);
      H.withLight(ang, sgn, 1, () => wing(c, K, spread, far));
      c.restore();
    }
  }
  BK.wings = (c, K, body, layer, pose, s) => {
    if (body === 'down' && layer === 'behind') wingPair(c, K, s, pose, 7, -31, false);
    else if (body === 'up' && layer === 'front') wingPair(c, K, s, pose, 6, -30, false);
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'right', () => {
      const T = TIME(s), fly = pose.jet > 0 || s.state === 'fly';
      const beat = fly ? Math.sin(T * TAU * 2.4) : 0, spread = fly ? 1 : 0.5;
      for (const [dx, far, a0] of [[-2, true, -0.5], [4, false, -0.15]]) {
        const ang = (fly ? a0 + beat * 0.55 : 0.5);
        c.save(); c.translate(dx, -31); c.rotate(ang); H.withLight(ang, -1, 1, () => wing(c, K, spread * (far ? 0.85 : 1), far)); c.restore();
      }
    });
  };

  // WIRE — radio pack with a whip antenna
  BK.radio = (c, K, body, layer, pose, s) => {
    const T = TIME(s), sw = Math.sin(T * 2.6) * 2 + walkSway(pose) * 2.5;
    const box = (x, y, w, h) => D.solid(c, (c) => D.rr(c, x, y, w, h, 3.4), K.secondary, { k: 1.6, h: 0.8,
      decal: (c) => { D.vents(c, x + w / 2, y + h - 5, 3, 1.4, w * 0.18, 2, P.ink); c.fillStyle = K.trim.l; c.beginPath(); D.circ(c, x + 4, y + 4, 1.2); c.fill(); c.fillStyle = K.joint.b; c.beginPath(); D.rr(c, x + w - 8, y + 2.6, 5, 3.4, 1); c.fill(); } });
    if (body === 'down' && layer === 'behind') antenna(c, -9, -40, -15, -86, K.secondary, sw, 1.8);
    else if (body === 'up' && layer === 'front') { box(-11.5, -36, 23, 23); antenna(c, -7, -36, -13, -86, K.secondary, sw, 1.8); }
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => { antenna(c, -16, -38, -22, -84, K.secondary, sw, 1.8); box(-23, -38, 11, 22); });
  };

  // BROKER — glass coin hopper on the back
  BK.tank = (c, K, body, layer) => {
    const tank = (x, y, w, h) => {
      D.solid(c, (c) => D.rr(c, x, y, w, h, w / 2.4), { d: '#2a3f40', b: '#35504f', l: '#4b6a68' }, { k: 1.2, h: 0.6, lw: 2.2,
        decal: (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? P.credit.b : P.credit.l; c.beginPath(); D.rr(c, x + 2.4, y + h - 4.6 - i * 3.2, w - 4.8, 2.6, 1.2); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); D.rr(c, x + 2, y + 2.4, 1.6, h - 6, 0.8); c.fill(); } });
      D.solid(c, (c) => D.rr(c, x - 1, y - 2.4, w + 2, 4, 1.6), K.primary, { k: 0.8, h: 0.4, lw: 1.8 });
    };
    if (body === 'up' && layer === 'front') tank(-6.5, -38, 13, 20);
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => tank(-21, -38, 10, 19));
  };

  /* ================================================================ FLOAT (Phantom) */
  KIT.float = (c, K, k, T) => { D.glow(c, 0, -2, 18 * k, P.plasma.rgb, 0.55 + 0.15 * Math.sin(T * 6)); };

  /* ================================================================ HOLOGRAM */
  let hb = null, hx = null;
  KIT.holo = (c, s, K, run) => {
    const m = c.getTransform(); const k = Math.max(0.5, Math.hypot(m.a, m.b));
    const B = [-64, -112, 64, 18];
    const W = Math.ceil((B[2] - B[0]) * k), Ht = Math.ceil((B[3] - B[1]) * k);
    if (!hb) { hb = document.createElement('canvas'); hx = hb.getContext('2d'); }
    if (hb.width < W || hb.height < Ht) { hb.width = Math.max(hb.width, W); hb.height = Math.max(hb.height, Ht); }
    hx.setTransform(1, 0, 0, 1, 0, 0); hx.globalCompositeOperation = 'source-over'; hx.globalAlpha = 1; hx.clearRect(0, 0, W, Ht);
    hx.setTransform(k, 0, 0, k, -B[0] * k, -B[1] * k);
    run(hx);
    hx.setTransform(1, 0, 0, 1, 0, 0);
    const T = TIME(s);
    hx.globalCompositeOperation = 'source-atop';
    hx.fillStyle = K.holoTint || 'rgba(110,225,255,0.3)'; hx.fillRect(0, 0, W, Ht);
    const step = 3 * k, off = ((T * 16) % 3) * k;
    hx.fillStyle = 'rgba(2,24,40,0.3)';
    for (let y = -off; y < Ht; y += step) hx.fillRect(0, y, W, 1.1 * k);
    const band = (((T * 0.7) % 1.6) / 1.6) * Ht * 1.3 - Ht * 0.15;
    const g = hx.createLinearGradient(0, band - 10 * k, 0, band + 10 * k);
    g.addColorStop(0, 'rgba(200,250,255,0)'); g.addColorStop(0.5, 'rgba(200,250,255,0.45)'); g.addColorStop(1, 'rgba(200,250,255,0)');
    hx.fillStyle = g; hx.fillRect(0, band - 10 * k, W, 20 * k);
    hx.globalCompositeOperation = 'source-over';
    const flick = A.hash(Math.floor(T * 14)) > 0.94 ? 0.55 : 1;
    c.save();
    c.globalAlpha *= 0.8 * flick;
    c.drawImage(hb, 0, 0, W, Ht, B[0], B[1], W / k, Ht / k);
    if (A.hash(Math.floor(T * 8) + 3) > 0.82) {
      for (let i = 0; i < 2; i++) {
        const y0 = Math.floor(A.hash(Math.floor(T * 8) * 7 + i) * Ht * 0.8), h = Math.max(2, Math.floor(Ht * (0.04 + 0.06 * A.hash(i + 9 + Math.floor(T * 8))))), dx = (A.hash(i * 3 + Math.floor(T * 8)) - 0.5) * 8;
        c.drawImage(hb, 0, y0, W, h, B[0] + dx, B[1] + y0 / k, W / k, h / k);
      }
    }
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.24 * flick;
    c.drawImage(hb, 0, 0, W, Ht, B[0], B[1], W / k, Ht / k);
    c.restore();
  };

  /* ================================================================ BUDDY — Wire's drone
     origin = ground under it; hovers ~30u up. s.dir = aim direction. */
  const BUD = P.skins.wire;
  function buddy(c, s) {
    const t = TIME(s), dir = s.dir || 'down', st = s.state, p = s.p || 0;
    const h = 30 + Math.sin(t * 3.2) * 2;
    const rc = st === 'attack' ? 1 - A.easeOut(A.clamp(p / 0.8)) : 0;
    const v = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }[dir];
    D.shadow(c, 0, 0, 10, 3.2, 0.28);
    c.save(); c.translate(-v[0] * rc * 2.5, -h - v[1] * rc * 2);
    if (dir !== 'down' || true) c.rotate(dir === 'right' ? 0.12 : dir === 'left' ? -0.12 : 0);
    const barrel = () => {
      c.save(); c.rotate(Math.atan2(v[1], v[0]));
      D.solid(c, (c) => D.rr(c, 5, -2.2, 11, 4.4, 1.6), BUD.joint, { k: 0.8, h: 0.4, lw: 1.8, decal: (c) => { c.fillStyle = BUD.secondary.b; c.beginPath(); D.rr(c, 12.4, -2.2, 2, 4.4, 0); c.fill(); } });
      c.restore();
    };
    // rotor mast + spinning halo
    D.line(c, 0, -8, 0, -13, P.ink, 3.6); D.line(c, 0, -8, 0, -13, BUD.joint.l, 1.6);
    c.save(); c.globalAlpha = 0.5; c.beginPath(); D.ell(c, 0, -13.5, 13 + Math.sin(t * 50) * 1.5, 2.4); c.fillStyle = BUD.primary.ll; c.fill(); c.restore();
    D.stroke(c, (c) => D.ell(c, 0, -13.5, 13, 2.4), 'rgba(18,18,20,0.45)', 1);
    if (dir === 'up') barrel();
    D.solid(c, (c) => D.circ(c, 0, 0, 9.6), BUD.primary, { k: 2, h: 1,
      decal: (c) => { c.fillStyle = BUD.secondary.b; c.beginPath(); D.rr(c, -10, 1.8, 20, 3.8, 0); c.fill(); c.fillStyle = BUD.secondary.b; c.beginPath(); D.rr(c, -1.6, -9.6, 3.2, 6, 1); c.fill(); } });
    if (dir !== 'up') {
      const ex = v[0] * 4.2, ey = -1 + Math.max(0, v[1]) * 0.6;
      const squint = st === 'attack' && p < 0.4;
      D.solid(c, (c) => D.circ(c, ex, ey, 4.6), BUD.visor, { k: 1, h: 0.5, lw: 1.9,
        decal: (c) => { c.fillStyle = BUD.eyeCol; c.beginPath(); squint ? D.rr(c, ex - 1.8, ey - 0.6, 3.6, 1.4, 0.7) : D.rr(c, ex - 1.2 + v[0], ey - 2.4, 2.4, 4.4, 1.2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.65)'; c.beginPath(); D.circ(c, ex - 1.6, ey - 2.2, 0.9); c.fill(); } });
    } else D.vents(c, 0, -2, 3, 1.4, 3.6, 2, P.ink);
    if (dir !== 'up') barrel();
    if (st === 'attack') {
      const f = p < 0.3 ? 1 - p / 0.3 : 0;
      if (f > 0) { const mx = v[0] * 17, my = v[1] * 17; D.glow(c, mx, my, 12 * f + 4, P.heroShot.rgb, f); c.save(); c.translate(mx, my); c.rotate(Math.atan2(v[1], v[0])); c.scale(1.5, 1); D.star(c, 2, 0, 3 + 4 * f, P.heroShot.b, 4, 0.34, PI / 4); D.star(c, 2, 0, 1.5 + 2 * f, P.heroShot.core, 4, 0.36, PI / 4); c.restore(); }
    }
    c.restore();
  }
  ART.register({
    id: 'familiar.buddy', cat: 'items', name: 'Buddy', kind: 'familiar', effect: 'Fires where you aim',
    role: "Wire's drone. Flies to the aim side and fires the volley (every upgrade applies).",
    box: [-30, -60, 30, 10],
    states: { idle: { dur: 1.2, loop: true, dirs: true, frames: 6 }, aim: { dur: 1.2, loop: true, dirs: true, frames: 6 }, attack: { dur: 0.2, loop: false, dirs: true, frames: 4 } },
    draw: buddy,
  });

  /* ================================================================ FIELD MEDKIT icon */
  ART.register({
    id: 'item.field_medkit', cat: 'items', name: 'Field Medkit', kind: 'active', effect: 'Heal one heart',
    role: "Active · Bulwark's starter. Heals one heart (4 room charges).",
    box: [-34, -34, 34, 34],
    states: { idle: { dur: 2, loop: true, frames: 8 } },
    draw(c, s) {
      const K = P.skins.bulwark, bob = Math.sin(s.p * TAU) * 1.6, pl = 0.6 + 0.4 * Math.sin(s.p * TAU * 2);
      c.save(); c.translate(0, bob); c.scale(1.15, 1.15);
      D.solid(c, (c) => D.rr(c, -6, -17, 12, 6, 2.4), K.secondary, { k: 0.8, h: 0.4, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, -16, -12, 32, 24, 6), K.trim, { k: 2.4, h: 1.1,
        decal: (c) => { c.fillStyle = K.trim.d; c.beginPath(); D.rr(c, -16, 4, 32, 3, 0); c.fill(); c.fillStyle = K.secondary.b; for (const x of [-16, 12]) { c.beginPath(); D.rr(c, x, -12, 4, 24, 0); c.fill(); } } });
      D.glow(c, 0, -1.5, 13, '63,208,160', pl * 0.7);
      D.solid(c, (c) => D.rpoly(c, [-2.8, -8.5, 2.8, -8.5, 2.8, -4.6, 6.7, -4.6, 6.7, 1, 2.8, 1, 2.8, 5, -2.8, 5, -2.8, 1, -6.7, 1, -6.7, -4.6, -2.8, -4.6], 1), K.visor, { k: 1, h: 0.5, lw: 1.9 });
      D.glint(c, -10, -8, 3, 1.3, -0.5);
      c.restore();
    },
  });

  /* ================================================================ PAGE TWO
     NULL (void) · HOLLOW (bone maul + soul) · VESPER (lantern + wisps) ·
     ROOK & RAZE (twins)                                                    */
  const VIOLET = '160,110,255', SOULC = '120,240,215', WISPC = '160,225,255';

  /* NULL — sleek dome, thin band visor, glowing seam */
  const nullShell = (c) => D.rr(c, -18, -18.5, 36, 32, 13);
  HELMS.null = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    const seam = (x0, y0, x1, y1) => { D.glow(c, (x0 + x1) / 2, (y0 + y1) / 2, 8, VIOLET, 0.5); D.line(c, x0, y0, x1, y1, K.trim.l, 1.6); };
    if (view === 'down') {
      D.solid(c, (c) => D.rpoly(c, [-21, -4, -16, -10, -15, 8, -20, 6], 1.5), K.secondary, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, (c) => D.rpoly(c, [21, -4, 16, -10, 15, 8, 20, 6], 1.5), K.secondary, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, nullShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -18, 6, 36, 8, 0); c.fill(); } });
      seam(0, -18, 0, -8);
      D.solid(c, (c) => D.rr(c, -15, -7.6, 30, 9.6, 4.8), V, { k: 1.4, h: 0.8, decal: (c) => { H.eye(c, -5.6 + look, -2.8, 3.4, 4.2, face, -1, eyeCol); H.eye(c, 5.6 + look, -2.8, 3.4, 4.2, face, 1, eyeCol); gloss(c, -12, -6.4, 7, 1.3); } });
      if (face !== 'off' && face !== 'dead') D.glow(c, look, -3, 16, VIOLET, 0.35);
      D.vents(c, 0, 9.6, 3, 1.4, 4, 1.8, P.ink);
    } else if (view === 'up') {
      D.solid(c, nullShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -18, 4, 36, 10, 0); c.fill(); } });
      seam(0, -18, 0, 4);
      D.solid(c, (c) => D.circ(c, 0, -2, 3.2), K.trim, { k: 0.6, h: 0.3, lw: 1.5 });
    } else {
      D.solid(c, (c) => D.rpoly(c, [-8, -6, -2, -10, -1, 8, -7, 6], 1.5), K.secondary, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, nullShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -18, 6, 36, 8, 0); c.fill(); } });
      seam(-6, -18.5, 6, -16);
      D.solid(c, (c) => D.rr(c, 3, -7.6, 16.5, 9.6, 4.8), V, { k: 1.4, h: 0.8, decal: (c) => { H.eye(c, 10.6 + look * 0.5, -2.8, 3, 4, face, -1, eyeCol); H.eye(c, 15.4 + look * 0.4, -2.8, 2.2, 3.6, face, 1, eyeCol); } });
      if (face !== 'off' && face !== 'dead') D.glow(c, 12, -3, 12, VIOLET, 0.35);
    }
  };
  // accretion ring floating behind the head
  function halo(c, K, s, behind) {
    const T = TIME(s), cy = -50, rx = 27, ry = 7.5, tilt = -0.12;
    c.save(); c.translate(0, cy); c.rotate(tilt);
    D.glow(c, 0, 0, 30, VIOLET, 0.28);
    c.beginPath(); D.ell(c, 0, 0, rx, ry); c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke();
    c.lineWidth = 3; c.strokeStyle = K.trim.b; c.stroke();
    c.beginPath(); D.ell(c, 0, 0, rx, ry); c.lineWidth = 1.2; c.strokeStyle = K.trim.ll; c.setLineDash([6, 9]); c.lineDashOffset = -T * 30; c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 4; i++) { const a = T * 1.6 + i * (TAU / 4); c.beginPath(); D.circ(c, Math.cos(a) * rx, Math.sin(a) * ry, 1.4); c.fillStyle = K.trim.ll; c.fill(); }
    c.restore();
  }
  KIT.backs.halo = (c, K, body, layer, pose, s) => {
    if ((body !== 'up' && layer === 'behind') || (body === 'up' && layer === 'top')) halo(c, K, s);
  };
  KIT.chest.core = (c, K, view) => {
    if (view !== 'down' && view !== 'side') return;
    const x = view === 'down' ? 0 : 4, y = -28;
    D.glow(c, x, y, 10, VIOLET, 0.7);
    D.solid(c, (c) => D.circ(c, x, y, 4.6), { d: '#050408', b: '#0c0a14', l: '#1c1830' }, { k: 0.8, h: 0.4, lw: 1.8 });
    c.beginPath(); D.ell(c, x, y, 6.4, 2.2); c.lineWidth = 1.4; c.strokeStyle = K.trim.l; c.stroke();
  };

  /* HOLLOW — cracked bone helm, T-slit visor, soul-fire eyes; breaker maul */
  const hlShell = (c) => D.rpoly(c, [-13, -19, 13, -19, 20, -9, 20.4, 5, 15, 14.5, -15, 14.5, -20.4, 5, -20, -9], [8, 8, 6, 6, 5, 5, 6, 6]);
  function cracks(c, pts) { c.strokeStyle = 'rgba(42,34,25,0.85)'; c.lineWidth = 1; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((l) => { c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); }); c.stroke(); }
  function soulEyes(c, xs, y, face, col, look = 0) {
    if (face === 'off' || face === 'dead') return;
    xs.forEach(([x, w], i) => { D.glow(c, x + look, y, 7, SOULC, 0.8); H.eye(c, x + look, y, w, w * 1.2, face, i ? 1 : -1, col); });
  }
  HELMS.hollow = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    if (view === 'down') {
      D.solid(c, hlShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { cracks(c, [[12, -18, 9, -12, 11, -8], [-17, 2, -13, 5, -14, 9], [4, 9, 6, 13]]); c.fillStyle = K.primary.d; c.beginPath(); D.poly(c, [13, -19, 19, -12, 15, -13]); c.fill(); } });
      D.solid(c, (c) => D.rpoly(c, [-13.5, -9, 13.5, -9, 13.5, -2, 2.8, -2, 2.8, 9, -2.8, 9, -2.8, -2, -13.5, -2], 1.4), V, { k: 1, h: 0.5, lw: 2 });
      soulEyes(c, [[-7.4, 2.6], [7.4, 2.6]], -5.2, face, eyeCol, look);
      [[-15, -14], [15, -14], [-16, 9], [16, 9]].forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 1); c.fillStyle = K.secondary.b; c.fill(); });
    } else if (view === 'up') {
      D.solid(c, hlShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { cracks(c, [[-10, -17, -6, -10, -9, -4], [8, 2, 12, 8], [0, -19, 1, -13]]); D.vents(c, 0, 7, 3, 1.6, 4, 2, P.ink); } });
      D.solid(c, (c) => D.rr(c, -2, -19, 4, 14, 1.5), K.secondary, { k: 0.6, h: 0.3, lw: 1.6 });
    } else {
      D.solid(c, hlShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { cracks(c, [[-12, -16, -8, -9, -11, -4], [-15, 6, -10, 9]]); } });
      D.solid(c, (c) => D.rpoly(c, [3, -9, 20, -9, 19.6, -2, 14, -2, 14, 9, 9.6, 9, 9.6, -2, 3, -2], 1.4), V, { k: 1, h: 0.5, lw: 2 });
      soulEyes(c, [[16.4, 2.2]], -5.2, face, eyeCol, look * 0.4);
      H.earPod(c, K, -6, 2, 5);
    }
  };
  // the maul, in a gun frame: grip at the origin, head at +x
  function maulShape(c, K) {
    D.solid(c, (c) => D.capsule(c, -10, 0, 34, 0, 2.4), K.secondary, { k: 0.8, h: 0.4, lw: 1.9 });
    D.solid(c, (c) => D.rr(c, -6, -3.2, 12, 6.4, 2), K.joint, { k: 0.8, h: 0.4, lw: 1.6, decal: (c) => { c.strokeStyle = K.joint.l; c.lineWidth = 0.9; for (let x = -4; x < 6; x += 2.6) { c.beginPath(); c.moveTo(x, -3); c.lineTo(x + 1.6, 3); c.stroke(); } } });
    D.solid(c, (c) => D.circ(c, -11, 0, 3.2), K.joint, { k: 0.8, h: 0.4, lw: 1.6 });
    D.solid(c, (c) => D.rr(c, 27, -10, 19, 20, 3.5), K.primary, { k: 1.8, h: 0.9, lw: 2.2,
      decal: (c) => { c.fillStyle = K.joint.b; for (const x of [29.5, 41.5]) { c.beginPath(); D.rr(c, x, -10, 2.6, 20, 0); c.fill(); } cracks(c, [[36, -10, 35, -5, 37, -2]]); } });
    D.glow(c, 37, 2, 8, SOULC, 0.7);
    c.beginPath(); D.poly(c, [37, -2.4, 40, 1.6, 37, 5.6, 34, 1.6]); c.fillStyle = K.trim.l; c.fill(); c.lineWidth = 1; c.strokeStyle = P.ink; c.stroke();
  }
  KIT.guns.maul = (c, K) => maulShape(c, K);
  function drawMaul(c, K, x, y, ang) { c.save(); c.translate(x, y); c.rotate(ang); H.withLight(ang, 1, 1, () => maulShape(c, K)); c.restore(); }
  KIT.hold.maul = (c, K, pose, body, layer, s) => {
    const sw = s && s.swing;
    if (sw) {
      const want = sw.ang < -0.5 && sw.ang > -2.6 ? 'back' : 'high';
      if (layer !== want) return;
      const q = A.easeOut(A.clamp(sw.p / 0.7));
      const a = sw.ang - sw.side * 1.5 + sw.side * 2.6 * q;
      const gx = Math.cos(sw.ang) * 8, gy = -24 + Math.sin(sw.ang) * 6;
      drawMaul(c, K, gx, gy, a);
      H.arm(c, K, -12, -27, gx - 1, gy + 1); H.arm(c, K, 12, -27, gx + 1, gy);
      return;
    }
    if (body === 'down' && layer === 'front') { drawMaul(c, K, 14, -16, -1.35); H.arm(c, K, 12, -27, 14, -16); H.arm(c, K, -12, -27, -13.5, -15); }
    else if (body === 'up' && layer === 'back') { drawMaul(c, K, -14, -16, -1.8); H.arm(c, K, -12, -27, -14, -16); H.arm(c, K, 12, -27, 13.5, -15); }
    else if ((body === 'left' || body === 'right') && layer === 'front') H.mirrored(c, body === 'left', () => { drawMaul(c, K, 4, -17, -2.35); H.arm(c, K, 1.5, -28, 4, -17); });
  };

  /* VESPER — cloth cowl round a pale visor; lantern on a crook */
  const hood = (c) => { c.moveTo(0, -27); c.quadraticCurveTo(15, -25, 21.5, -12); c.lineTo(22, 9); c.quadraticCurveTo(19, 16, 12, 16.5); c.lineTo(-12, 16.5); c.quadraticCurveTo(-19, 16, -22, 9); c.lineTo(-21.5, -12); c.quadraticCurveTo(-15, -25, 0, -27); c.closePath(); };
  HELMS.cowl = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    const folds = (c) => { c.strokeStyle = K.secondary.d; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-17, -10); c.quadraticCurveTo(-19, 2, -16, 13); c.moveTo(17, -10); c.quadraticCurveTo(19, 2, 16, 13); c.stroke(); };
    if (view === 'down') {
      D.solid(c, hood, K.secondary, { k: 2.4, h: 1.2, decal: folds });
      D.solid(c, (c) => D.ell(c, 0, -1, 14.6, 13.6), K.joint, { k: 1, h: 0.4, lw: 2 });
      c.beginPath(); D.ell(c, 0, -1, 14.6, 13.6); c.lineWidth = 2.6; c.strokeStyle = K.trim.b; c.stroke();
      D.solid(c, (c) => D.ell(c, 0, -0.5, 11.6, 10.6), V, { k: 2, h: 1, decal: (c) => { H.drawEyes(c, 'down', face, look, eyeCol); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -0.5, 8.6, PI * 1.1, PI * 1.4); c.stroke(); } });
      D.solid(c, (c) => D.rr(c, -4, 12.5, 8, 5, 2), K.trim, { k: 0.6, h: 0.3, lw: 1.6 });
      D.glow(c, 0, -27, 6, WISPC, 0.6); D.fill(c, (c) => D.circ(c, 0, -26.5, 1.6), '#eaf8ff');
    } else if (view === 'up') {
      D.solid(c, hood, K.secondary, { k: 2.4, h: 1.2, decal: (c) => { folds(c); c.strokeStyle = K.secondary.d; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 15); c.stroke(); } });
      c.beginPath(); c.moveTo(-12, 16); c.lineTo(12, 16); c.lineWidth = 2.6; c.strokeStyle = K.trim.b; c.stroke();
    } else {
      D.solid(c, (c) => { c.moveTo(-2, -27); c.quadraticCurveTo(-20, -24, -24, -8); c.lineTo(-22, 12); c.quadraticCurveTo(-16, 17, -8, 16.5); c.lineTo(12, 16.5); c.quadraticCurveTo(19, 15, 20, 8); c.lineTo(20, -10); c.quadraticCurveTo(14, -26, -2, -27); c.closePath(); }, K.secondary, { k: 2.4, h: 1.2 });
      D.solid(c, (c) => D.ell(c, 8.5, -1, 10, 12.4), K.joint, { k: 1, h: 0.4, lw: 2 });
      c.beginPath(); D.ell(c, 8.5, -1, 10, 12.4); c.lineWidth = 2.4; c.strokeStyle = K.trim.b; c.stroke();
      D.solid(c, (c) => D.ell(c, 9.6, -0.5, 7.6, 9.6), V, { k: 1.8, h: 0.9, decal: (c) => H.drawEyes(c, 'right', face, look, eyeCol) });
    }
  };
  function lantern(c, K, x, y, sway, t) {
    c.save(); c.translate(x, y); c.rotate(sway);
    D.line(c, 0, -7, 0, 0, P.ink, 2.4); D.line(c, 0, -7, 0, 0, K.trim.l, 1);
    D.glow(c, 0, 9, 16, WISPC, 0.55 + 0.15 * Math.sin(t * 7));
    D.solid(c, (c) => D.rr(c, -5.6, 2, 11.2, 13, 3), { d: '#5a8aa6', b: '#a6dcf2', l: '#e6f8ff' }, { k: 1, h: 0.5, lw: 1.9,
      decal: (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 5 - Math.sin(t * 9) * 0.8); c.quadraticCurveTo(3.2, 9.6, 0, 12.4); c.quadraticCurveTo(-3.2, 9.6, 0, 5); c.fill(); } });
    D.solid(c, (c) => D.rpoly(c, [-6.4, 2.6, -4, -1.4, 4, -1.4, 6.4, 2.6], 1), K.trim, { k: 0.6, h: 0.3, lw: 1.6 });
    D.solid(c, (c) => D.rr(c, -6, 14, 12, 3, 1.2), K.trim, { k: 0.5, h: 0.3, lw: 1.5 });
    c.restore();
  }
  function crook(c, K, x0, y0, x1, y1, s, pose) {
    const T = TIME(s), sway = Math.sin(T * 2.1) * 0.18 + walkSway(pose) * 0.12;
    D.solid(c, (c) => D.capsule(c, x0, y0, x1, y1, 1.8), K.trim, { k: 0.6, h: 0.3, lw: 1.8 });
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 + 2, y1 - 9, x1 + 9, y1 - 6); c.lineCap = 'round'; c.lineWidth = 5.4; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = K.trim.b; c.stroke();
    lantern(c, K, x1 + 9, y1 - 2, sway, T);
  }
  KIT.backs.lantern = (c, K, body, layer, pose, s) => {
    if (body === 'down' && layer === 'behind') crook(c, K, -11, -18, -19, -76, s, pose);
    else if (body === 'up' && layer === 'front') crook(c, K, 9, -18, 15, -76, s, pose);
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => crook(c, K, -8, -18, -16, -74, s, pose));
  };

  /* ROOK & RAZE — the Ranger helm, with a crest (Rook) or horns + jaw guard (Raze) */
  HELMS.twinA = (c, K, view, face, o) => {
    if (view === 'down' || view === 'up') D.solid(c, (c) => D.rpoly(c, [-3, -15, 0, -29, 3, -15], [1, 1.5, 1]), K.primary, { k: 0.8, h: 0.4, lw: 1.9, decal: (c) => { c.fillStyle = K.trim.b; c.fillRect(-0.7, -27, 1.4, 12); } });
    else D.solid(c, (c) => D.rpoly(c, [-12, -14, -2, -29, 6, -15], [1, 1.5, 1]), K.primary, { k: 0.8, h: 0.4, lw: 1.9 });
    H.helmet(c, K, view, face, Object.assign({}, o, { base: true }));
  };
  HELMS.twinB = (c, K, view, face, o) => {
    const horn = (x, y, a) => spike(c, K.trim, x, y, a, 8, 2.6, 0.2, 1.7);
    if (view === 'down' || view === 'up') { horn(-11, -14, -2.2); horn(11, -14, -0.95); }
    else horn(-4, -15, -2.0);
    H.helmet(c, K, view, face, Object.assign({}, o, { base: true }));
    if (view === 'down') D.solid(c, (c) => D.rpoly(c, [-11, 5, 11, 5, 8, 15, -8, 15], 2), K.secondary, { k: 1, h: 0.5, lw: 2, decal: (c) => D.vents(c, 0, 10.4, 4, 1.4, 3.6, 2, P.ink) });
    else if (view === 'right') D.solid(c, (c) => D.rpoly(c, [3, 5, 17, 5, 13, 15, 3, 15], 2), K.secondary, { k: 1, h: 0.5, lw: 2 });
  };

  /* ================================================================ FX for page two */
  const FXC = (ART.CREW_FX = ART.CREW_FX || {});
  // black hole: k = 0..1 life
  FXC.singularity = (c, x, y, t, k, r = 1) => {
    const grow = A.easeOutBack(A.clamp(k / 0.15)), fade = 1 - A.clamp((k - 0.85) / 0.15), R0 = 18 * r * grow * fade;
    if (R0 <= 0.2) return;
    D.glow(c, x, y, R0 * 4.2, VIOLET, 0.55 * fade);
    c.save(); c.translate(x, y);
    for (let i = 0; i < 3; i++) { c.save(); c.rotate(t * (2.2 + i * 0.7) + i * 2); c.scale(1, 0.38); c.beginPath(); c.arc(0, 0, R0 * (1.9 + i * 0.55), 0, PI * 1.25); c.lineWidth = 3.2 - i * 0.8; c.strokeStyle = `rgba(${VIOLET},${(0.75 - i * 0.2) * fade})`; c.stroke(); c.restore(); }
    for (let i = 0; i < 14; i++) { const q = ((t * 0.9 + i / 14) % 1), a = i * 2.4 + t * 3, rr = R0 * 3.6 * (1 - q); c.beginPath(); D.circ(c, Math.cos(a) * rr, Math.sin(a) * rr * 0.5, 1.4 * (1 - q) + 0.4); c.fillStyle = `rgba(230,220,255,${0.8 * fade * q})`; c.fill(); }
    c.beginPath(); D.circ(c, 0, 0, R0); c.fillStyle = '#05040a'; c.fill(); c.lineWidth = 2; c.strokeStyle = `rgba(200,170,255,${0.9 * fade})`; c.stroke();
    c.restore();
  };
  // melee arc: q = 0..1 progress, side = swing direction
  FXC.slash = (c, x, y, ang, q, side, reach = 60) => {
    if (q <= 0 || q >= 1) return;
    const a0 = ang - side * 1.5, a1 = a0 + side * 2.6 * A.easeOut(A.clamp(q / 0.7)), fade = 1 - A.clamp((q - 0.45) / 0.55);
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    c.save(); c.translate(x, y); c.scale(1, 0.78);
    c.beginPath(); c.arc(0, 0, reach, lo, hi); c.arc(0, 0, reach * 0.58, hi, lo, true); c.closePath();
    c.fillStyle = `rgba(${SOULC},${0.22 * fade})`; c.fill();
    c.beginPath(); c.arc(0, 0, reach * 0.94, lo, hi); c.lineWidth = 6 * fade; c.strokeStyle = `rgba(255,250,235,${0.85 * fade})`; c.lineCap = 'round'; c.stroke();
    c.beginPath(); c.arc(0, 0, reach * 0.8, lo, hi); c.lineWidth = 2.2 * fade; c.strokeStyle = `rgba(${SOULC},${0.9 * fade})`; c.stroke();
    c.restore();
  };

  /* ================================================================ WISP familiar (Vesper) */
  function wisp(c, s) {
    const t = TIME(s), fl = Math.sin(t * 11) * 1.2, hit = s.state === 'hurt';
    D.glow(c, 0, 0, 16, WISPC, 0.65);
    c.save(); if (hit) c.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 30));
    c.beginPath(); c.moveTo(0, -13 - fl); c.quadraticCurveTo(8, -4, 6.4, 3); c.quadraticCurveTo(4.4, 8.4, 0, 8.4); c.quadraticCurveTo(-4.4, 8.4, -6.4, 3); c.quadraticCurveTo(-8, -4, 0, -13 - fl); c.closePath();
    c.fillStyle = 'rgba(150,215,255,0.85)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(30,60,90,0.9)'; c.stroke();
    c.beginPath(); c.moveTo(0, -6 - fl * 0.6); c.quadraticCurveTo(4, 0, 3.2, 3.6); c.quadraticCurveTo(0, 6.6, -3.2, 3.6); c.quadraticCurveTo(-4, 0, 0, -6 - fl * 0.6); c.fillStyle = '#f4fbff'; c.fill();
    c.fillStyle = '#16324a'; c.beginPath(); D.rr(c, -2.6, 0, 1.6, 2.6, 0.8); c.fill(); c.beginPath(); D.rr(c, 1, 0, 1.6, 2.6, 0.8); c.fill();
    c.restore();
  }
  ART.register({ id: 'familiar.wisp', cat: 'items', name: 'Wisp', kind: 'familiar', effect: 'Blocks shots, fires', role: "Vesper's lantern wisp: orbits, blocks enemy shots, shoots where you aim.", box: [-20, -24, 20, 16],
    states: { idle: { dur: 1, loop: true, frames: 6 }, hurt: { dur: 0.3, loop: false, frames: 4 } }, draw: wisp });

  /* ================================================================ ITEM ICONS for page two */
  const icon = (id, name, effect, role, fn) => ART.register({ id: 'item.' + id, cat: 'items', name, kind: 'active', effect, role, box: [-34, -34, 34, 34],
    states: { idle: { dur: 2, loop: true, frames: 8 } }, draw(c, s) { const bob = Math.sin(s.p * TAU) * 1.6; c.save(); c.translate(0, bob); c.scale(1.15, 1.15); fn(c, s); c.restore(); } });
  icon('singularity', 'Singularity', 'Absorb items · black hole', "Active · Null's starter. Swallows free items in the room for stats, then opens a black hole.", (c, s) => {
    const K = P.skins.null;
    D.solid(c, (c) => D.rr(c, -15, -12, 30, 24, 7), K.primary, { k: 2, h: 1, decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -15, 6, 30, 6, 0); c.fill(); } });
    FXC.singularity(c, 0, -1, s.t, 0.5, 0.42);
    D.glint(c, -10, -8, 3, 1.3, -0.5);
  });
  icon('wisp_lantern', 'Wisp Lantern', 'Summon a wisp', "Active · Vesper's starter. Calls a wisp that orbits you, blocks shots and fires.", (c, s) => {
    const K = P.skins.vesper; lantern(c, K, 0, -12, Math.sin(s.t * 2) * 0.1, s.t);
  });
  icon('soul_split', 'Soul Split', 'Leave your body', "Active · Hollow's starter. The soul leaves the body (flies, shoots) while the body draws enemies. Press again to return.", (c, s) => {
    const K = P.skins.hollow, KS = P.skins.hollow_soul;
    c.save(); c.translate(-6, 6); c.scale(0.62, 0.62); H.helmet(c, K, 'down', 'normal', {}); c.restore();
    c.save(); c.globalAlpha = 0.75; c.translate(7, -6 - Math.sin(s.t * 3) * 1.5); c.scale(0.5, 0.5); D.glow(c, 0, 0, 30, SOULC, 0.8); H.helmet(c, KS, 'down', 'happy', {}); c.restore();
  });

  /* ================================================================ FUSE (demolitionist)
     Bomb-disposal helmet with a wide blast shield, padded collar, hazard band;
     drum grenade launcher; bandolier across the chest; grenade rack on the back. */
  const HAZ = (c, x, y, w, h, K) => { // hazard band: trim with ink diagonals, clipped
    c.save(); c.beginPath(); D.rr(c, x, y, w, h, Math.min(1.4, h / 2)); c.clip();
    c.fillStyle = K.trim.b; c.fillRect(x, y, w, h); c.fillStyle = P.ink;
    for (let i = -h; i < w + h; i += 5) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + 2.2, y + h); c.lineTo(x + i + 2.2 + h, y); c.lineTo(x + i + h, y); c.fill(); }
    c.restore();
  };
  const eodShell = (c) => D.rr(c, -21, -22, 42, 35, 16);
  function eodEyes(c, xs, y, face, col, look = 0) {
    if (face === 'off' || face === 'dead') return;
    xs.forEach(([x, w], i) => { D.glow(c, x + look, y, 6, '255,150,60', 0.55); H.eye(c, x + look, y, w, w * 1.45, face, i ? 1 : -1, col); });
  }
  HELMS.eod = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    const collar = (x, w) => D.solid(c, (c) => D.rr(c, x, 7.5, w, 10, 5), K.secondary, { k: 1.4, h: 0.7, lw: 2.2, decal: (c) => { c.strokeStyle = K.secondary.d; c.lineWidth = 1; for (let i = 1; i < 5; i++) { const xx = x + (w * i) / 5; c.beginPath(); c.moveTo(xx, 9); c.lineTo(xx, 16); c.stroke(); } } });
    if (view === 'down') {
      collar(-19, 38);
      for (const sx of [-1, 1]) D.solid(c, (c) => D.rr(c, sx > 0 ? 18 : -24, -8, 6, 14, 3), K.secondary, { k: 1, h: 0.5, lw: 1.9 });
      D.solid(c, eodShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { HAZ(c, -15, -19.5, 30, 3.6, K); c.strokeStyle = K.primary.d; c.lineWidth = 1; c.beginPath(); c.moveTo(-19, 4); c.quadraticCurveTo(0, 8, 19, 4); c.stroke(); } });
      // blast shield: frame + dark glass
      D.solid(c, (c) => D.rr(c, -16.5, -13, 33, 18.5, 5), K.joint, { k: 1.2, h: 0.5, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, -14, -10.8, 28, 14.2, 3.6), V, { k: 1.6, h: 0.8, decal: (c) => { eodEyes(c, [[-5.6, 3.6], [5.6, 3.6]], -3.6, face, eyeCol, look); c.fillStyle = 'rgba(255,255,255,0.32)'; c.beginPath(); c.moveTo(-12.6, 2); c.lineTo(-6, -9.6); c.lineTo(-2.6, -9.6); c.lineTo(-9.2, 2); c.closePath(); c.fill(); } });
      // helmet lamp
      D.glow(c, 9, -21, 7, '255,190,90', 0.5);
      D.solid(c, (c) => D.rr(c, 5.6, -24.6, 7, 4.4, 1.6), K.joint, { k: 0.6, h: 0.3, lw: 1.6, decal: (c) => { c.fillStyle = '#ffe3a0'; c.beginPath(); D.rr(c, 6.8, -23.6, 4.6, 2.2, 1); c.fill(); } });
    } else if (view === 'up') {
      collar(-19, 38);
      D.solid(c, eodShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => { HAZ(c, -15, -19.5, 30, 3.6, K); D.vents(c, 0, 1, 4, 1.6, 4, 2, P.ink); } });
      D.solid(c, (c) => D.rr(c, -9, -12, 18, 7, 2.6), K.secondary, { k: 0.8, h: 0.4, lw: 1.8 });
    } else {
      collar(-17, 34);
      D.solid(c, (c) => D.rr(c, -22, -7, 6, 14, 3), K.secondary, { k: 1, h: 0.5, lw: 1.9 });
      D.solid(c, (c) => D.rr(c, -19, -22, 40, 35, 16), K.primary, { k: 2.6, h: 1.3, decal: (c) => HAZ(c, -14, -19.5, 22, 3.6, K) });
      D.solid(c, (c) => D.rr(c, 4, -13, 19.5, 18.5, 5), K.joint, { k: 1.2, h: 0.5, lw: 2.2 });
      D.solid(c, (c) => D.rr(c, 6.4, -10.8, 15.2, 14.2, 3.6), V, { k: 1.6, h: 0.8, decal: (c) => { eodEyes(c, [[12.4, 3.2], [18, 2.4]], -3.6, face, eyeCol, look * 0.4); c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(7.6, 2); c.lineTo(12, -9.6); c.lineTo(14.4, -9.6); c.lineTo(10, 2); c.closePath(); c.fill(); } });
      D.glow(c, 2, -21, 6, '255,190,90', 0.45);
      D.solid(c, (c) => D.rr(c, -2, -24.6, 7, 4.4, 1.6), K.joint, { k: 0.6, h: 0.3, lw: 1.6, decal: (c) => { c.fillStyle = '#ffe3a0'; c.beginPath(); D.rr(c, -0.8, -23.6, 4.6, 2.2, 1); c.fill(); } });
    }
  };
  // a grenade body (small, for racks and bandoliers)
  function nade(c, x, y, r, K, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    D.solid(c, (c) => D.circ(c, 0, 0, r), P.olive, { k: 1, h: 0.5, lw: 1.6, decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -r, -0.6, r * 2, 1.4, 0.4); c.fill(); } });
    D.solid(c, (c) => D.rr(c, -r * 0.4, -r - 2.4, r * 0.8, 2.8, 0.8), P.charcoal, { k: 0.5, h: 0, lw: 1.3 });
    c.restore();
  }
  KIT.chest.bandolier = (c, K, view) => {
    if (view === 'down') {
      D.solid(c, (c) => { c.moveTo(-11, -36); c.lineTo(-6.6, -36); c.lineTo(11, -18.5); c.lineTo(6.6, -18.5); c.closePath(); }, K.secondary, { k: 0.8, h: 0.4, lw: 1.8 });
      [[-5.6, -30.4], [0.4, -24.6], [6.4, -21]].forEach(([x, y]) => nade(c, x, y, 2.6, K, -0.8));
    } else if (view === 'side') {
      D.solid(c, (c) => D.rr(c, 1.6, -35, 3.4, 17, 1.4), K.secondary, { k: 0.6, h: 0.3, lw: 1.6 });
      nade(c, 4.6, -27, 2.6, K);
    }
  };
  BK.bombrack = (c, K, body, layer) => {
    const rack = (x, y, w, h, n) => {
      D.solid(c, (c) => D.rr(c, x, y, w, h, 3.4), K.secondary, { k: 1.6, h: 0.8, decal: (c) => { HAZ(c, x, y + h - 4.4, w, 3, K); } });
      for (let i = 0; i < n; i++) nade(c, x + (w / n) * (i + 0.5), y + h * 0.42, 3.3, K);
    };
    if (body === 'up' && layer === 'front') rack(-12.5, -33, 25, 19, 3);
    else if (body === 'down' && layer === 'behind') { nade(c, -14.5, -41, 3, K, -0.3); nade(c, 14.5, -41, 3, K, 0.3); }
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => rack(-24.5, -38, 12, 20, 1));
  };
  // drum grenade launcher (same frame as the rifle: muzzle tip at x≈35)
  KIT.guns.launcher = (c, K) => {
    const J = K.joint, S = K.secondary, Pr = K.primary, lw = 2;
    D.solid(c, (c) => D.rpoly(c, [-13.5, -3.4, -3, -3.8, -3, 3.2, -11, 5, -14.2, 2.4], [1.6, 1, 1, 1.6, 1.6]), S, { k: 1.2, h: 0.6, lw });
    D.solid(c, (c) => D.rpoly(c, [-3, 2, 1.6, 2, 0.6, 9.2, -3, 8.6], 1.2), J, { k: 1, h: 0, lw });
    D.solid(c, (c) => D.rr(c, 12, -4.8, 19.5, 9.6, 2.4), S, { k: 1.4, h: 0.7, lw, decal: (c) => { HAZ(c, 22, -4.8, 3.6, 9.6, K); } });
    D.solid(c, (c) => D.rr(c, 29.2, -6, 6.2, 12, 2), J, { k: 1.1, h: 0.6, lw, decal: (c) => { c.fillStyle = P.ink; c.beginPath(); D.ell(c, 33.4, 0, 1.6, 3.6); c.fill(); } });
    D.solid(c, (c) => D.rr(c, -4, -4.8, 17, 9.4, 2.4), J, { k: 1.4, h: 0.7, lw, decal: (c) => { c.fillStyle = Pr.b; c.beginPath(); D.rr(c, -2, -4.8, 5, 3.6, 1); c.fill(); } });
    D.solid(c, (c) => D.circ(c, 7.4, 3.2, 7.4), Pr, { k: 1.6, h: 0.8, lw, decal: (c) => { c.fillStyle = P.ink; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - PI / 2; c.beginPath(); D.circ(c, 7.4 + Math.cos(a) * 4.4, 3.2 + Math.sin(a) * 4.4, 1.25); c.fill(); } c.fillStyle = Pr.l; c.beginPath(); D.circ(c, 7.4, 3.2, 1.3); c.fill(); } });
    D.solid(c, (c) => D.rr(c, 14, -8.2, 6, 3.4, 1.2), J, { k: 0.6, h: 0.3, lw: 1.6 });
  };

  /* ================================================================ FORGE (armorsmith)
     Flat-topped great helm in blued plate (the armor-heart blue) with a glowing
     slit and breath holes; layered plate pauldrons; a furnace pack + chimney. */
  const ghShell = (c) => D.rpoly(c, [-18.5, -20.5, 18.5, -20.5, 20, -4, 16.5, 11.5, 9, 15.5, -9, 15.5, -16.5, 11.5, -20, -4], [3, 3, 5, 5, 4, 4, 5, 5]);
  const rivets = (c, pts, col = P.ink) => { c.fillStyle = col; pts.forEach(([x, y]) => { c.beginPath(); D.circ(c, x, y, 0.95); c.fill(); }); };
  function slitGlow(c, x, y, w, face, eyeCol, look) {
    if (face === 'off' || face === 'dead') return;
    D.glow(c, x + w / 2, y + 2, w * 0.7, '255,150,50', 0.6);
    const lit = face === 'blink' ? 0.6 : 1.9, ey = y + 2.1 - lit / 2, sq = face === 'happy' ? 0.7 : 1;
    c.fillStyle = eyeCol; c.beginPath(); D.rr(c, x + w * 0.16 + look, ey, w * 0.24, lit * sq, 0.8); D.rr(c, x + w * 0.6 + look, ey, w * 0.24, lit * sq, 0.8); c.fill();
  }
  HELMS.greathelm = (c, K, view, face, o, { V, eyeCol }) => {
    const look = o.look || 0;
    if (view === 'down') {
      D.solid(c, ghShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => {
        c.fillStyle = K.primary.d; c.beginPath(); D.rr(c, -18.5, -20.5, 37, 3.4, 0); c.fill();
        c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -19.4, -12.6, 38.8, 3.2, 0); c.fill();
        c.strokeStyle = K.primary.l; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -13); c.stroke();
        rivets(c, [[-15.6, -16], [15.6, -16], [-15, 8.6], [15, 8.6]]);
        c.fillStyle = P.ink; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { c.beginPath(); D.circ(c, 4.4 + q * 3.2 - r * 0.2, 3.6 + r * 3.2, 0.8); c.fill(); }
      } });
      D.solid(c, (c) => D.rr(c, -15.5, -7.4, 31, 5.4, 2.2), V, { k: 0.8, h: 0.4, lw: 2, decal: (c) => slitGlow(c, -15.5, -7.4, 31, face, eyeCol, look) });
    } else if (view === 'up') {
      D.solid(c, ghShell, K.primary, { k: 2.6, h: 1.3, decal: (c) => {
        c.fillStyle = K.primary.d; c.beginPath(); D.rr(c, -18.5, -20.5, 37, 3.4, 0); c.fill();
        c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -19.4, -12.6, 38.8, 3.2, 0); c.fill();
        c.strokeStyle = K.primary.d; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-17, 2); c.lineTo(17, 2); c.moveTo(-15, 8); c.lineTo(15, 8); c.stroke();
        rivets(c, [[-15.6, -16], [15.6, -16], [-12, 7], [12, 7]]);
      } });
    } else {
      D.solid(c, (c) => D.rpoly(c, [-17.5, -20.5, 15.5, -20.5, 19.5, -6, 20, 4.5, 15.5, 12.5, 6, 15.5, -12.5, 15.5, -18.6, 8, -19.5, -6], [3, 3, 5, 4, 4, 4, 4, 5, 4]), K.primary, { k: 2.6, h: 1.3, decal: (c) => {
        c.fillStyle = K.primary.d; c.beginPath(); D.rr(c, -17.5, -20.5, 33, 3.4, 0); c.fill();
        c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -19.6, -12.6, 39.6, 3.2, 0); c.fill();
        rivets(c, [[-14, -16], [12, -16], [-14, 8]]);
        c.fillStyle = P.ink; for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) { c.beginPath(); D.circ(c, 12.6 + q * 3.2, 3.6 + r * 3.2, 0.8); c.fill(); }
      } });
      D.solid(c, (c) => D.rr(c, 3.6, -7.4, 16.6, 5.4, 2.2), V, { k: 0.8, h: 0.4, lw: 2, decal: (c) => slitGlow(c, 3.6, -7.4, 16.6, face, eyeCol, look * 0.4) });
      H.earPod(c, K, -5, 1, 5.2);
    }
  };
  KIT.pads.plate = {
    scale: 1.12,
    draw(c, K, far) {
      const pr = far ? H.dark(K.primary, 0.25) : K.primary;
      D.solid(c, (c) => D.rpoly(c, [-9.5, 4, 10.5, 3, 11.6, 11, 4, 14.4, -5, 14.4, -10.4, 10], 3), pr, { k: 1.4, h: 0.6, decal: (c) => rivets(c, [[-5, 9.6], [6, 9]]) });
      H.basePad(c, K, far, { stripes: false, decal: (c) => { c.fillStyle = (far ? H.dark(K.trim, 0.25) : K.trim).b; c.beginPath(); D.rr(c, -8.5, 3.6, 18.6, 2.2, 0); c.fill(); rivets(c, [[-5.4, -5.6], [5.4, -6.4]]); } });
    },
  };
  function furnace(c, K, x, y, w, h, t, chimney = true) {
    if (chimney) {
      const cx = x + 4.5, top = y - 22;
      D.solid(c, (c) => D.rr(c, cx - 2.8, top, 5.6, 24, 1.6), K.secondary, { k: 0.8, h: 0.4, lw: 1.8 });
      D.solid(c, (c) => D.rr(c, cx - 4, top - 2.4, 8, 4, 1.4), K.joint, { k: 0.6, h: 0.3, lw: 1.6 });
      D.glow(c, cx, top - 2, 6, '255,130,40', 0.45 + 0.2 * Math.sin(t * 9));
      for (let i = 0; i < 3; i++) { const q = ((t * 0.7 + i / 3) % 1); c.save(); c.globalAlpha = 0.45 * (1 - q); c.beginPath(); D.circ(c, cx + Math.sin(q * 5 + i) * 3, top - 4 - q * 22, 2.4 + q * 4); c.fillStyle = '#6a6470'; c.fill(); c.restore(); }
    }
    D.solid(c, (c) => D.rr(c, x, y, w, h, 3.4), K.secondary, { k: 1.6, h: 0.8, decal: (c) => {
      const gl = 0.75 + 0.25 * Math.sin(t * 7);
      c.fillStyle = `rgba(255,${Math.round(120 + 60 * gl)},40,1)`; c.beginPath(); D.rr(c, x + 3, y + h * 0.45, w - 6, h * 0.36, 1.6); c.fill();
      c.fillStyle = P.ink; for (let i = 1; i < 4; i++) { c.beginPath(); D.rr(c, x + 3 + ((w - 6) * i) / 4 - 0.6, y + h * 0.45, 1.2, h * 0.36, 0.4); c.fill(); }
      c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, x, y + 3, w, 2.2, 0); c.fill();
    } });
    D.glow(c, x + w / 2, y + h * 0.62, w * 0.6, '255,140,40', 0.35);
  }
  BK.furnace = (c, K, body, layer, pose, s) => {
    const T = TIME(s);
    if (body === 'up' && layer === 'front') furnace(c, K, -12, -38, 24, 21, T);
    else if (body === 'down' && layer === 'behind') { furnace(c, K, -17, -44, 10, 10, T, true); }
    else if ((body === 'left' || body === 'right') && layer === 'behind') H.mirrored(c, body === 'left', () => furnace(c, K, -25, -38, 12, 21, T));
  };

  /* ---------------------------------------------------------------- bombs + heat meter */
  // a placed grenade with Infinite Ordnance: gold casing, a plasma band, an ∞ stamp
  FXC.fusionBomb = (c, x, y, t, fuse = 1.45) => {
    const late = t > fuse - 0.5, blink = Math.floor(t * (late ? 20 : 8)) % 2 === 0;
    D.shadow(c, x, y + 5, 6.4, 2.2);
    D.glow(c, x, y, 13, P.plasma.rgb, 0.35 + (blink ? 0.25 : 0));
    D.solid(c, (c) => D.circ(c, x, y, 6.2), P.gold, { k: 1.8, h: 0.9, lw: 2,
      decal: (c) => { c.fillStyle = P.plasma.b; c.beginPath(); D.rr(c, x - 6.2, y - 0.9, 12.4, 2.2, 0.6); c.fill(); c.fillStyle = P.plasma.core; c.beginPath(); D.rr(c, x - 5, y - 0.4, 10, 0.8, 0.4); c.fill(); } });
    D.label(c, '∞', x, y + 3.4, 6, P.gold.dd);
    D.solid(c, (c) => D.rr(c, x - 2.2, y - 9.6, 4.4, 3.8, 1), P.charcoal, { k: 0.8, h: 0, lw: 1.6 });
    if (blink) { D.glow(c, x, y - 9.8, 7, P.plasma.rgb, 1); D.fill(c, (c) => D.circ(c, x, y - 10, 1.3), P.plasma.core); }
  };
  // Fuse's bomb round in flight: spinning olive grenade, hazard band, sparking fuse
  FXC.bombRound = (c, x, y, t, spin = 9, k = 1) => {
    const r = 6.8 * k;
    D.glow(c, x, y, r * 2.2, '255,170,60', 0.25);
    c.save(); c.translate(x, y); c.rotate(t * spin);
    D.solid(c, (c) => D.circ(c, 0, 0, r), P.olive, { k: 1.6, h: 0.8, lw: 2, decal: (c) => { c.fillStyle = P.skins.fuse.trim.b; c.beginPath(); D.rr(c, -r, -1, r * 2, 2.2, 0.6); c.fill(); } });
    D.solid(c, (c) => D.rr(c, -1.8, -r - 3, 3.6, 3.4, 1), P.charcoal, { k: 0.6, h: 0, lw: 1.5 });
    const fl = 0.6 + 0.4 * Math.sin(t * 50);
    D.glow(c, 0, -r - 4, 7, '255,170,60', fl); D.star(c, 0, -r - 4, 2.6 + fl * 1.6, '#ffe7a0', 4, 0.35, t * 20);
    c.restore();
  };
  // Overclock heat meter: a thermometer that rides beside the hero (bottom bulb at x,y)
  FXC.heatMeter = (c, x, y, v, jam, t, a = 1) => {
    const top = y - 46, tw = 7.6, flash = jam && Math.floor(t * 10) % 2 === 0;
    const col = jam ? (flash ? '#ffffff' : '#ff3b2e') : v < 0.5 ? D.mix('#ffd35a', '#ff8a2a', v * 2) : D.mix('#ff8a2a', '#ff3b2e', (v - 0.5) * 2);
    c.save(); c.globalAlpha *= a;
    if (v > 0.6 || jam) D.glow(c, x, y - 6 - v * 30, 16 + v * 10, jam ? '255,60,40' : '255,140,40', (jam ? 0.6 : 0.4) * (v || 0.5));
    // tube + bulb outline (ink), dark glass, fill
    c.beginPath(); D.rr(c, x - tw / 2 - 2, top - 2, tw + 4, y - top + 2, (tw + 4) / 2); D.circ(c, x, y, 7.6); c.fillStyle = P.ink; c.fill();
    c.beginPath(); D.rr(c, x - tw / 2, top, tw, y - top, tw / 2); D.circ(c, x, y, 5.6); c.fillStyle = 'rgba(30,26,34,0.95)'; c.fill();
    const fh = (y - 4 - top) * v;
    c.fillStyle = col; c.beginPath(); D.circ(c, x, y, 4.4); if (fh > 0.5) D.rr(c, x - tw / 2 + 1.6, y - 4 - fh, tw - 3.2, fh + 3, (tw - 3.2) / 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); D.rr(c, x - tw / 2 + 1.8, top + 2.5, 1.3, (y - top) * 0.55, 0.6); c.fill();
    c.fillStyle = 'rgba(242,220,178,0.6)'; for (const q of [0.25, 0.5, 0.75]) { c.beginPath(); D.rr(c, x + tw / 2 + 0.8, y - 4 - (y - 4 - top) * q - 0.6, 2.6, 1.2, 0.6); c.fill(); }
    if (jam) { c.save(); c.translate(x, top - 9); D.label(c, '!', 0, 0, 11, flash ? '#ff3b2e' : '#ffffff'); c.restore(); }
    c.restore();
  };

  /* ================================================================ HEADSHOT (menus, cards) */
  ART.register({
    id: 'hero.head', cat: 'hero', name: 'Headshot',
    role: 'Helmet portrait of any character for menus and cards. s.face = visor expression. Tint it dark for a locked silhouette.',
    box: [-34, -36, 34, 20],
    states: { idle: { dur: 2.4, loop: true, frames: 4 } },
    draw(c, s) {
      const K = H.SKIN(s), view = s.dir === 'right' || s.dir === 'left' || s.dir === 'up' ? s.dir : 'down';
      if (K.pair) { // twins: back one up-right, front one down-left
        const [a, b] = K.pair.map((k) => P.skins[k]);
        c.save(); c.translate(11, -6); c.scale(0.86, 0.86); H.helmet(c, b, view, s.face || 'normal', {}); c.restore();
        c.save(); c.translate(-9, 5); c.scale(0.86, 0.86); H.helmet(c, a, view, s.face || 'normal', {}); c.restore();
        return;
      }
      const run = (cc) => H.helmet(cc, K, view, s.face || 'normal', {});
      if (K.holo && KIT.holo) KIT.holo(c, s, K, run); else run(c);
    },
  });

  /* ================================================================ LINEUP SHEET */
  const CREW = Object.keys(P.skins).filter((k) => !P.skins[k].sub);
  ART.register({
    id: 'hero.crew', cat: 'hero', name: 'Crew Lineup',
    role: 'Every playable character side by side (idle, facing the camera). Pick one on the title screen.',
    box: [-48, -100, 48 + (CREW.length - 1) * 82, 14],
    states: { idle: { dur: 2.4, loop: true, frames: 8 }, side: { dur: 2.4, loop: true, frames: 8 }, back: { dur: 2.4, loop: true, frames: 8 }, walk: { dur: 0.56, loop: true, frames: 8 } },
    draw(c, s) {
      const hero = ART.byId['hero.ranger'];
      CREW.forEach((k, i) => {
        const K = P.skins[k];
        const st = s.state === 'walk' ? 'walk' : (K.fly && K.fly !== 'jet') ? 'fly' : 'idle';
        const dir = s.state === 'side' ? 'right' : s.state === 'back' ? 'up' : 'down';
        if (K.pair) K.pair.forEach((pk, j) => ART.draw(c, hero, ART.makeState(hero, st, s.t, { skin: pk, dir, time: s.t + i * 0.37 + j }), i * 82 + (j ? 14 : -14), j ? -4 : 2, 0.85));
        else ART.draw(c, hero, ART.makeState(hero, st, s.t, { skin: k, dir, time: s.t + i * 0.37 }), i * 82, 0, 1);
      });
    },
  });
})();
