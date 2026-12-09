/* =====================================================================
   HERO — "RANGER" (placeholder name). Built from reference/hero-reference.webp
   Chibi space marine: big faceted helmet with gold dome visor, huge
   pauldrons with cream double stripes, backpack with III vents, rifle.

   Rig: separate parts (boots, torso, pauldrons, arms, rifle, helmet) so
   the body can walk one way while the helmet + rifle aim another way
   (twin-stick, like the reference genre). Expressions live on the visor.
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const SKIN = (s) => P.skins[(s && s.skin) || 'ranger'] || P.skins.ranger;
  const dark = (r, t = 0.2) => D.tintRamp(r, '#000000', t);
  /* CREW KITS (src/art/crew.js fills these). A skin may name a kit part:
     K.helm · K.pads · K.gun · K.back (string|array) · K.chest · K.hold ·
     K.scale (whole body) · K.fly ('jet'|'wings'|'float') · K.holo · K.faceMap */
  const KIT = (ART.HERO_KIT = ART.HERO_KIT || { helms: {}, backs: {}, guns: {}, pads: {}, chest: {}, hold: {}, holo: null });
  // draw at a local scale while keeping outline weight constant
  function scaledLW(c, k, fn) {
    if (k === 1) return fn();
    const a = D.LW, b = D.LWi; D.LW = a / k; D.LWi = b / k;
    c.save(); c.scale(k, k);
    try { fn(); } finally { c.restore(); D.LW = a; D.LWi = b; }
  }
  const backs = (K) => (K.back ? [].concat(K.back) : []);
  function drawBacks(c, K, body, layer, pose, s) { for (const b of backs(K)) { const f = KIT.backs[b]; if (f) f(c, K, body, layer, pose, s); } }

  /* keep the light upper-left in WORLD space while drawing in a local frame */
  function withLight(rot, sx, sy, fn) {
    const L = D.LIGHT, ox = L[0], oy = L[1];
    const c = Math.cos(-rot), s = Math.sin(-rot);
    let lx = c * ox - s * oy, ly = s * ox + c * oy;
    lx *= Math.sign(sx) || 1; ly *= Math.sign(sy) || 1;
    L[0] = lx; L[1] = ly;
    try { fn(); } finally { L[0] = ox; L[1] = oy; }
  }
  function mirrored(c, on, fn) {
    if (!on) return fn();
    c.save(); c.scale(-1, 1);
    withLight(0, -1, 1, fn);
    c.restore();
  }

  /* ------------------------------------------------------------ BOOTS */
  function boot(c, K, x, y, view, far) {
    const pr = far ? dark(K.primary) : K.primary, se = far ? dark(K.secondary) : K.secondary;
    c.save(); c.translate(x, y);
    if (view === 'side') {
      D.solid(c, (c) => D.rpoly(c, [-4, -11.5, 3.4, -11.5, 3.8, -4.5, -4.4, -4.5], 1.8), se, { k: 1.5, h: 0.7 });
      D.solid(c, (c) => D.rpoly(c, [-5.4, -6.6, 4.4, -6.6, 9.2, -2.4, 8.8, 0.6, -5.4, 0.6], [2, 2.5, 2, 1.5, 1.5]), pr,
        { k: 1.8, decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, 4.8, -3.8, 3.8, 2, 1); c.fill(); } });
    } else {
      const heel = view === 'up';
      D.solid(c, (c) => D.rpoly(c, [-4.4, -11.5, 4.4, -11.5, 5, -4.5, -5, -4.5], 1.8), se, { k: 1.5, h: 0.7 });
      D.solid(c, (c) => D.rpoly(c, [-6.2, -6.6, 6.2, -6.6, 7, -1.4, 5.8, 0.6, -5.8, 0.6, -7, -1.4], 2.2), pr,
        { k: 1.8, decal: (c) => { c.fillStyle = K.trim.b; heel ? D.rr(c, -2.8, -6.6, 5.6, 2.4, 1) : D.rr(c, -3.9, -3.2, 7.8, 2, 1); c.fill(); } });
    }
    c.restore();
  }
  function thigh(c, K, hx, hy, fx, fy) {
    D.solid(c, (c) => D.capsule(c, hx, hy, fx, fy - 8.5, 3.7), K.joint, { k: 1.3, h: 0, lw: 2.2 });
  }

  /* ------------------------------------------------------------ TORSO */
  function torsoFront(c, K) {
    D.solid(c, (c) => D.rr(c, -9.5, -20, 19, 6.5, 2.6), K.joint, { k: 1.5, h: 0.6 });
    D.solid(c, (c) => D.rpoly(c, [-12, -35, 12, -35, 11, -23, 6.5, -18, -6.5, -18, -11, -23], 3), K.primary, {
      decal: (c) => {
        c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -12, -22.5, 24, 6, 0); c.fill();
        c.strokeStyle = K.trim.b; c.lineWidth = 2.3; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-5, -27.5); c.lineTo(-2.2, -25); c.lineTo(2.2, -25); c.lineTo(5, -27.5); c.stroke();
      },
    });
    D.line(c, -11, -22.5, 11, -22.5, P.ink, 1.2);
    D.solid(c, (c) => D.rr(c, -2.4, -19.4, 4.8, 4.4, 1.2), K.trim, { k: 1, h: 0, lw: 1.6 });
    if (K.chest && KIT.chest[K.chest]) KIT.chest[K.chest](c, K, 'down');
  }
  function torsoBack(c, K) {
    D.solid(c, (c) => D.rr(c, -9.5, -20, 19, 6.5, 2.6), K.joint, { k: 1.5, h: 0.6 });
    // shoulder strap bar + cream buckles (reference)
    D.solid(c, (c) => D.rr(c, -13, -33, 26, 6.5, 2.6), K.secondary, { k: 1.6 });
    D.solid(c, (c) => D.rr(c, -10.6, -34.4, 4.2, 8.2, 1.3), K.trim, { k: 1.2, h: 0, lw: 1.8 });
    D.solid(c, (c) => D.rr(c, 6.4, -34.4, 4.2, 8.2, 1.3), K.trim, { k: 1.2, h: 0, lw: 1.8 });
    // pack
    D.solid(c, (c) => D.rpoly(c, [-11.5, -28, 11.5, -28, 13, -18, 9, -11.5, -9, -11.5, -13, -18], 3), K.primary, {
      decal: (c) => {
        c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -14, -19, 4.5, 9, 0); c.fill(); c.beginPath(); D.rr(c, 9.5, -19, 4.5, 9, 0); c.fill();
        D.vents(c, 0, -18.5, 3, 1.8, 5.4, 2.3, P.ink);
      },
    });
    D.line(c, -9.6, -19, -9.6, -13, P.ink, 1.2); D.line(c, 9.6, -19, 9.6, -13, P.ink, 1.2);
    if (K.chest && KIT.chest[K.chest]) KIT.chest[K.chest](c, K, 'up');
  }
  function torsoSide(c, K) {
    // backpack sticks out behind (left)
    D.solid(c, (c) => D.rpoly(c, [-16, -32, -6, -33, -5, -14, -15, -14.5], [2.5, 2, 2, 3]), K.primary, {
      decal: (c) => {
        c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -17, -21, 13, 8, 0); c.fill();
        c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -13.6, -33, 3.6, 7, 1); c.fill();
        c.fillStyle = P.ink; c.beginPath(); D.rr(c, -14, -25, 6, 1.5, 0.7); c.fill();
      },
    });
    D.solid(c, (c) => D.rr(c, -7, -32, 14, 16, 4), K.joint, { k: 1.5, h: 0 });
    D.solid(c, (c) => D.rpoly(c, [-3, -34, 8.5, -33, 10, -22.5, 5.5, -17, -3, -17.5], 2.6), K.primary, {
      decal: (c) => { c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -4, -23, 15, 7, 0); c.fill(); },
    });
    D.solid(c, (c) => D.rr(c, -7, -20, 15, 6, 2.4), K.joint, { k: 1.4, h: 0.5 });
    if (K.chest && KIT.chest[K.chest]) KIT.chest[K.chest](c, K, 'side');
  }

  /* --------------------------------------------------------- PAULDRON */
  function basePad(c, K, far, o = {}) {
    const PR = o.primary || K.primary, SE = o.secondary || K.secondary, TR = o.trim || K.trim;
    const pr = far ? dark(PR, 0.25) : PR, se = far ? dark(SE, 0.25) : SE;
    D.solid(c, (c) => D.rpoly(c, [-8, -2, 9, -3, 10.8, 6, 5, 10.8, -5, 10.8, -9, 5], 4), se, { k: 1.6, h: 0 });
    D.solid(c, (c) => D.rpoly(c, [-8.5, -9, 7, -10, 11.2, -2, 9.8, 6.2, 2, 8.8, -8, 6.2, -10.2, -1], [4.5, 4, 5, 4, 4, 4, 4.5]), pr, {
      decal: (c) => { if (o.stripes !== false) D.stripes(c, 4.4, -0.6, 14, 2.4, 2, 2, -1.0, far ? dark(TR, 0.25).b : TR.b); if (o.decal) o.decal(c); },
    });
  }
  function pauldron(c, K, x, y, flip, far, lift = 0) {
    if (K.pads === 'none') return;
    const kit = K.pads && KIT.pads[K.pads];
    c.save(); c.translate(x, y - lift);
    scaledLW(c, (kit && kit.scale) || 1, () => mirrored(c, flip, () => (kit && kit.draw ? kit.draw(c, K, far, flip) : basePad(c, K, far))));
    c.restore();
  }

  /* ------------------------------------------------------------- ARMS */
  function arm(c, K, sx, sy, hx, hy, ex, ey) {
    // optional elbow (ex,ey) for big poses; otherwise straight
    if (ex == null) { ex = sx + (hx - sx) * 0.5; ey = sy + (hy - sy) * 0.5; }
    D.solid(c, (c) => D.capsule(c, sx, sy, ex, ey, 3.5), K.secondary, { k: 1.3, h: 0.6, lw: 2.2 });
    D.solid(c, (c) => D.circ(c, ex, ey, 3.1), K.joint, { k: 1, h: 0, lw: 2 });
    D.solid(c, (c) => D.capsule(c, ex, ey, hx, hy, 3.5), K.primary, { k: 1.3, h: 0.6, lw: 2.2 });
    D.solid(c, (c) => D.circ(c, hx, hy, 3.3), K.joint, { k: 1.2, h: 0.7, lw: 2.2 });
  }

  /* ------------------------------------------------------------ RIFLE */
  function rifleShape(c, K) {
    if (K.gun && KIT.guns[K.gun]) return KIT.guns[K.gun](c, K, baseRifle);
    return baseRifle(c, K);
  }
  function baseRifle(c, K) {
    const J = K.joint, S = K.secondary, Pr = K.primary, T = K.trim, lw = 2;
    D.solid(c, (c) => D.rpoly(c, [-13.5, -3.2, -3, -3.6, -3, 3, -11, 4.8, -14.2, 2.2], [1.6, 1, 1, 1.6, 1.6]), J, { k: 1.2, h: 0.6, lw,
      decal: (c) => { c.fillStyle = Pr.b; c.beginPath(); D.rr(c, -12.5, -3.4, 4, 8, 0.6); c.fill(); } });
    D.solid(c, (c) => D.rpoly(c, [-3, 2, 1.6, 2, 0.6, 9.2, -3, 8.6], 1.2), J, { k: 1, h: 0, lw });
    D.solid(c, (c) => D.rpoly(c, [4, 3, 9, 3, 8, 10.6, 4.2, 10.2], 1.2), J, { k: 1, h: 0.5, lw });
    D.solid(c, (c) => D.rr(c, 12, -3.2, 12.2, 6.4, 1.6), S, { k: 1.3, h: 0.6, lw,
      decal: (c) => { c.fillStyle = P.ink; for (let i = 0; i < 3; i++) D.rr(c, 15.2 + i * 2.9, -1.7, 1.15, 3.4, 0.55); c.fill(); } });
    D.solid(c, (c) => D.rr(c, 23.6, -1.8, 7, 3.6, 1), J, { k: 1, h: 0.5, lw });
    D.solid(c, (c) => D.rr(c, 29.6, -3, 5.4, 6, 1.4), J, { k: 1.1, h: 0.6, lw,
      decal: (c) => { c.fillStyle = P.ink; c.beginPath(); D.rr(c, 31.4, -3, 1, 6, 0.4); c.fill(); } });
    D.solid(c, (c) => D.rpoly(c, [-4, -4.5, 13, -4.5, 14.4, 0, 13, 4.1, -4, 4.1], [1.6, 1.6, 1, 1.6, 1.6]), J, { k: 1.4, h: 0.7, lw,
      decal: (c) => {
        c.fillStyle = Pr.b; c.beginPath(); D.rr(c, 0, -4.5, 9.6, 3.9, 1); c.fill();
        c.fillStyle = Pr.d; c.beginPath(); D.rr(c, 0, -1.4, 9.6, 0.9, 0.4); c.fill();
        c.fillStyle = T.b; c.beginPath(); D.rr(c, 10.5, -3.3, 1.4, 5.4, 0.6); c.fill(); c.beginPath(); D.rr(c, -2.6, -3.1, 1.4, 5.2, 0.6); c.fill();
      } });
    D.solid(c, (c) => D.rr(c, 1.5, -8.6, 9, 3.9, 1.3), J, { k: 1, h: 0.6, lw,
      decal: (c) => { c.fillStyle = S.l; c.beginPath(); D.rr(c, 8.4, -7.8, 1.8, 2.3, 0.6); c.fill(); } });
  }
  const RS = 1.16; // rifle scale — chunky like the reference
  /* The rifle points EXACTLY along the aim while firing (rest = relaxed carry).
     Shots spawn from r.muzzle, so what you see is where the round goes. */
  function rifleRig(pose) {
    const { aim, body } = pose;
    const rest = !!pose.rest;
    let r;
    if (aim === 'right') r = { x: 3, y: -21, rot: rest ? 0.3 : 0, fy: 1, len: 1 };
    else if (aim === 'left') r = { x: -3, y: -21, rot: rest ? PI - 0.3 : PI, fy: -1, len: 1 };
    else if (aim === 'down') r = rest ? { x: -3, y: -24, rot: 1.05, fy: 1, len: 0.84 } : { x: 4, y: -25, rot: PI / 2, fy: 1, len: 0.64, front: true };
    else r = rest ? { x: 13, y: -29, rot: -PI / 2 + 0.36, fy: 1, len: 1 } : { x: 14, y: -30, rot: -PI / 2, fy: 1, len: 1.0 };
    if (body === 'right' && aim === 'right') r.x += 3;
    if (body === 'left' && aim === 'left') r.x -= 3;
    if (body === 'left' && (aim === 'down' || aim === 'up')) { r.x = -r.x; r.rot = PI - r.rot; r.fy = -1; }
    // recoil slides the rifle straight back along its own axis (no climb, so the line of fire stays true)
    const rc = pose.recoil || 0;
    r.x -= Math.cos(r.rot) * rc * 3.2; r.y -= Math.sin(r.rot) * rc * 3.2;
    r.layer = aim === 'up' || r.front ? 'high'
      : (body === 'up' || (body === 'right' && aim === 'left') || (body === 'left' && aim === 'right')) ? 'back' : 'front';
    const cs = Math.cos(r.rot), sn = Math.sin(r.rot);
    r.pt = (lx, ly) => { lx *= RS * r.len; ly *= RS * r.fy; return [r.x + cs * lx - sn * ly, r.y + sn * lx + cs * ly]; };
    r.muzzle = r.pt(36, 0);
    r.hands = [r.pt(-0.8, 4.6), r.pt(16, 3.4)];
    r.eject = r.pt(6, -4);
    r.fire = r.rot;
    return r;
  }
  function drawRifle(c, K, r) {
    c.save(); c.translate(r.x, r.y);
    c.rotate(r.rot); c.scale(RS * r.len, RS * r.fy);
    withLight(r.rot, 1, r.fy, () => rifleShape(c, K));
    c.restore();
  }
  function shoulders(body) {
    if (body === 'right') return [[-1.5, -28], [2.5, -27]];
    if (body === 'left') return [[-2.5, -27], [1.5, -28]];
    return [[-12, -27], [12, -27]];
  }
  function armPairs(pose, r) {
    const sh = shoulders(pose.body).slice().sort((a, b) => a[0] - b[0]);
    const hs = r.hands.slice().sort((a, b) => a[0] - b[0]);
    return [[sh[0], hs[0]], [sh[1], hs[1]]];
  }
  // pass: 'all' | 'hidden' (arms that reach across the far side of the body) | 'visible'
  function drawArmsFor(c, K, pose, r, pass = 'all') {
    armPairs(pose, r).forEach(([s, h]) => {
      const hidden = pose.body === 'up' && Math.sign(s[0]) !== Math.sign(h[0]) && Math.abs(h[0] - s[0]) > 10;
      if (pass === 'all' || (pass === 'hidden') === hidden) arm(c, K, s[0], s[1], h[0], h[1]);
    });
  }

  /* ----------------------------------------------------------- HELMET */
  const shellPath = (c) => D.rpoly(c, [-11, -16.8, 11, -16.8, 18, -8, 18.6, 4, 13, 13.6, -13, 13.6, -18.6, 4, -18, -8], [7, 7, 6, 6, 6, 6, 6, 6]);
  const visorFront = (c) => D.rpoly(c, [-13, -11.6, 13, -11.6, 15.2, -2, 12.6, 5.6, -12.6, 5.6, -15.2, -2], [6, 6, 4, 5, 5, 4]);
  const visorSide = (c) => D.rpoly(c, [0, -11.6, 11, -12, 17.6, -4, 17.2, 4, 12, 6, 1, 6, -1.6, -2], [3, 5, 5, 4, 3, 3, 3]);

  function earPod(c, K, x, y, r = 4.8) {
    D.solid(c, (c) => D.circ(c, x, y, r), K.joint, { k: 1.3, h: 0.7, lw: 2.2 });
    D.solid(c, (c) => D.circ(c, x, y, r * 0.55), K.secondary, { k: 0.9, h: 0.5, lw: 1.5 });
  }

  /* ------------------------------------------------- VISOR EXPRESSIONS */
  function pill(c, x, y, w, h) { D.rr(c, x - w / 2, y - h / 2, w, h, Math.min(w, h) / 2); }
  function eye(c, x, y, w, h, expr, side, col) {
    // side: -1 = screen-left eye, +1 = screen-right eye (inner edge points to center)
    const glint = () => { c.beginPath(); D.circ(c, x - w * 0.16, y - h * 0.22, Math.max(0.55, w * 0.2)); c.fillStyle = P.cream.l; c.fill(); };
    const lid = (outerDy, innerDy, extra = 0) => {
      // keep only the part of the pill below a slanted lid line
      c.save(); c.beginPath();
      const xo = x - side * (w * 0.9), xi = x + side * (w * 0.9);
      c.moveTo(xo, y + outerDy); c.lineTo(xi, y + innerDy); c.lineTo(xi, y + h); c.lineTo(xo, y + h); c.closePath(); c.clip();
      c.beginPath(); pill(c, x, y + extra, w, h); c.fillStyle = col; c.fill(); c.restore();
    };
    const strokeIt = (lw = Math.max(1.4, w * 0.48)) => { c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
    c.beginPath();
    switch (expr) {
      case 'off': return;
      case 'blink': pill(c, x, y + h * 0.15, w * 1.15, Math.max(1.3, h * 0.2)); c.fillStyle = col; c.fill(); return;
      case 'focus': lid(-h * 0.15, h * 0.06); return;
      case 'angry': lid(-h * 0.45, h * 0.12); return;
      case 'sad': lid(h * 0.12, -h * 0.4); glint(); return;
      case 'tired': lid(-h * 0.02, -h * 0.02); return;
      case 'happy':
        c.moveTo(x - w * 0.75, y + h * 0.15); c.quadraticCurveTo(x, y - h * 0.7, x + w * 0.75, y + h * 0.15); strokeIt(); return;
      case 'hurt':
        c.moveTo(x + side * w * 0.65, y - h * 0.38); c.lineTo(x - side * w * 0.55, y); c.lineTo(x + side * w * 0.65, y + h * 0.38); strokeIt(); return;
      case 'dead':
        c.moveTo(x - w * 0.6, y - h * 0.36); c.lineTo(x + w * 0.6, y + h * 0.36); c.moveTo(x + w * 0.6, y - h * 0.36); c.lineTo(x - w * 0.6, y + h * 0.36); strokeIt(); return;
      case 'dizzy': {
        const R = Math.min(w, h) * 0.62;
        for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU * 1.6 + side; const rr = (i / 26) * R; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; i ? c.lineTo(px, py) : c.moveTo(px, py); }
        strokeIt(Math.max(1.1, w * 0.32)); return;
      }
      case 'shock': D.circ(c, x, y, w * 0.72); c.fillStyle = col; c.fill(); glint(); return;
      case 'love': {
        const s = w * 0.95; c.moveTo(x, y + s * 0.75);
        c.bezierCurveTo(x - s * 1.3, y - s * 0.1, x - s * 0.55, y - s * 1.05, x, y - s * 0.35);
        c.bezierCurveTo(x + s * 0.55, y - s * 1.05, x + s * 1.3, y - s * 0.1, x, y + s * 0.75);
        c.fillStyle = P.health.b; c.fill(); c.lineWidth = 1; c.strokeStyle = col; c.stroke(); return;
      }
      case 'wink': if (side > 0) return eye(c, x, y, w, h, 'happy', side, col); /* falls through */
      default: pill(c, x, y, w, h); c.fillStyle = col; c.fill(); glint();
    }
  }
  function drawEyes(c, view, expr, look = 0, col = P.visorEye) {
    if (view === 'down') { eye(c, -5.4 + look, -2, 4, 6.2, expr, -1, col); eye(c, 5.4 + look, -2, 4, 6.2, expr, 1, col); }
    else { eye(c, 8.2 + look * 0.6, -2.4, 3.6, 6, expr, -1, col); eye(c, 13.6 + look * 0.4, -2.4, 2.5, 5.6, expr, 1, col); }
  }
  function visorGloss(c, view) {
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    if (view === 'down') {
      c.moveTo(-12.2, -4.5); c.quadraticCurveTo(-12, -10, -6, -10.4); c.lineTo(-3.6, -10.4); c.quadraticCurveTo(-9.4, -8.8, -10.2, -3.6); c.closePath(); c.fill();
      c.beginPath(); D.circ(c, -1.6, -9.6, 0.9); c.fill();
    } else {
      c.moveTo(2, -6); c.quadraticCurveTo(3, -10.6, 8, -10.8); c.lineTo(10, -10.8); c.quadraticCurveTo(5, -9.2, 3.8, -4.6); c.closePath(); c.fill();
    }
  }

  function helmet(c, K, view, face, o = {}) {
    // o: look (eye x shift), visorMix {col,t}, visorDim (0..1)
    let V = K.visor;
    if (o.visorMix) V = D.tintRamp(V, o.visorMix.col, o.visorMix.t);
    if (o.visorDim) V = D.tintRamp(V, '#2a2420', o.visorDim);
    const EC = K.eyeCol || P.visorEye; const eyeCol = o.visorDim ? D.mix(EC, V.d, o.visorDim * 0.7) : EC;
    if (view === 'left') return mirrored(c, true, () => helmet(c, K, 'right', face, o));
    if (K.faceMap && K.faceMap[face]) face = K.faceMap[face];
    if (K.helm && KIT.helms[K.helm] && !o.base) return KIT.helms[K.helm](c, K, view, face, o, { V, eyeCol });

    if (view === 'down') {
      D.solid(c, shellPath, K.secondary, { k: 2.6, h: 1.3 });
      D.solid(c, (c) => D.rpoly(c, [-6.8, -18.2, 6.8, -18.2, 8.4, -10.5, -8.4, -10.5], [3, 3, 1, 1]), K.primary, { k: 1.6,
        decal: (c) => { c.fillStyle = K.trim.b; c.beginPath(); D.rr(c, -1.2, -17.6, 2.4, 5, 1); c.fill(); } });
      D.solid(c, (c) => D.rpoly(c, [-8.6, 3.6, 8.6, 3.6, 6.8, 12.8, -6.8, 12.8], [2, 2, 2.6, 2.6]), K.primary, { k: 1.6,
        decal: (c) => D.vents(c, 0, 9.4, 3, 1.6, 4.2, 1.9, P.ink) });
      earPod(c, K, -18.4, 1.5); earPod(c, K, 18.4, 1.5);
      D.solid(c, visorFront, V, { k: 2.8, h: 1.4, decal: (c) => { (o.eyes || drawEyes)(c, 'down', face, o.look || 0, eyeCol); visorGloss(c, 'down'); } });
    } else if (view === 'up') {
      D.solid(c, shellPath, K.secondary, { k: 2.6, h: 1.3 });
      D.solid(c, (c) => D.rpoly(c, [-11.4, -18.6, 11.4, -18.6, 14.6, -9.5, -14.6, -9.5], [6, 6, 2, 2]), V, { k: 1.6, h: 1.2,
        decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); D.rr(c, -8, -17.4, 7, 1.7, 0.8); c.fill(); } });
      D.solid(c, (c) => D.rr(c, -8.4, 8, 16.8, 6.4, 2.4), K.secondary, { k: 1.4, h: 0.6 });
      D.solid(c, (c) => D.rpoly(c, [-12.8, -12.6, 12.8, -12.6, 15, -1, 9.2, 10.4, -9.2, 10.4, -15, -1], [3, 3, 4, 4, 4, 4]), K.primary, {
        decal: (c) => {
          c.strokeStyle = K.trim.b; c.lineWidth = 2.7; c.lineCap = 'round'; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(-7.4, -8.4); c.lineTo(-3.2, -3.6); c.lineTo(3.2, -3.6); c.lineTo(7.4, -8.4); c.stroke();
          c.fillStyle = K.secondary.b; c.beginPath(); D.rr(c, -3.4, 0.4, 6.8, 10, 1.4); c.fill();
          c.lineWidth = 1.1; c.strokeStyle = P.ink;
          for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(sx * (8.6 + i * 2), 1); c.lineTo(sx * (7 + i * 2), 4.4); c.stroke(); }
        },
      });
      D.stroke(c, (c) => D.rr(c, -3.4, 0.4, 6.8, 10, 1.4), P.ink, 1.1);
      earPod(c, K, -18.4, 1.5); earPod(c, K, 18.4, 1.5);
    } else {
      // side (right)
      D.solid(c, shellPath, K.secondary, { k: 2.6, h: 1.3 });
      D.solid(c, (c) => D.rpoly(c, [-18.4, -3, -14.2, -13.4, -4.6, -17.2, -1.6, -10.2, -5.2, 2.6, -10.4, 11.6, -16.4, 8.4], [3, 4, 3, 3, 3, 3, 3]), K.primary, {
        decal: (c) => D.stripes(c, -9.5, -6, 9, 2.4, 1.8, 1, -0.95, K.trim.b) });
      D.solid(c, (c) => D.rpoly(c, [2.4, 4, 15.6, 3.6, 12.4, 12.6, 3, 12.6], [2, 2, 2.6, 2.6]), K.primary, { k: 1.6,
        decal: (c) => D.vents(c, 8.6, 9, 2, 1.5, 3.8, 1.8, P.ink) });
      earPod(c, K, -3.6, 1.4, 5.6);
      D.solid(c, visorSide, V, { k: 2.6, h: 1.3, decal: (c) => { (o.eyes || drawEyes)(c, 'right', face, o.look || 0, eyeCol); visorGloss(c, 'right'); } });
    }
  }

  /* ------------------------------------------------------------- FX */
  function muzzleFlash(c, x, y, ang, f) {
    if (f <= 0) return;
    D.glow(c, x, y, 10 + 16 * f, P.heroShot.rgb, f);
    c.save(); c.translate(x, y); c.rotate(ang);
    c.save(); c.scale(1.7, 1); D.star(c, 4 * f, 0, 6 + 5 * f, P.heroShot.b, 4, 0.34, PI / 4); c.restore();
    c.save(); c.scale(1.6, 1); D.star(c, 3 * f, 0, 3.4 + 3 * f, P.heroShot.core, 4, 0.36, PI / 4); c.restore();
    c.restore();
  }
  function bullet(c, x, y, ang, a) {
    c.save(); c.globalAlpha *= a;
    c.translate(x, y); c.rotate(ang);
    const g = c.createLinearGradient(-16, 0, 0, 0); g.addColorStop(0, `rgba(${P.heroShot.rgb},0)`); g.addColorStop(1, `rgba(${P.heroShot.rgb},0.7)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(-18, 0); c.lineTo(0, -3); c.lineTo(0, 3); c.closePath(); c.fill();
    c.restore();
    D.orb(c, x, y, 4.2, P.heroShot, a);
  }
  function casing(c, x, y, rot, a) {
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(rot);
    D.flat(c, (c) => D.rr(c, -1.6, -0.9, 3.2, 1.8, 0.6), P.gold.l, { lw: 0.9 });
    c.restore();
  }
  function sparks(c, x, y, n, p, seed, len = 9, spread = TAU, base = 0) {
    if (p <= 0 || p >= 1) return;
    D.burst(n, seed, (i, r1, r2, r3) => {
      const a = base + (r1 - 0.5) * spread + (spread >= TAU - 0.01 ? r1 * TAU : 0);
      const d0 = 3 + p * (14 + r2 * 16), d1 = d0 + len * (1 - p) * (0.6 + r3 * 0.6);
      c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1 + p * p * 6);
      c.lineWidth = 2.2 * (1 - p) + 0.4; c.strokeStyle = i % 3 ? P.heroShot.b : P.heroShot.core; c.lineCap = 'round'; c.stroke();
    });
  }
  function smokePuff(c, x, y, r, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    D.flat(c, (c) => { D.circ(c, x, y, r); D.circ(c, x + r * 0.7, y + r * 0.2, r * 0.7); D.circ(c, x - r * 0.6, y + r * 0.3, r * 0.6); }, '#5a5560', { lw: 0 });
    D.fill(c, (c) => D.circ(c, x - r * 0.25, y - r * 0.25, r * 0.5), '#77717d');
    c.restore();
  }
  function grenade(c, x, y, blink) {
    D.shadow(c, x, y + 4, 5, 1.8);
    D.solid(c, (c) => D.circ(c, x, y, 4.8), P.olive, { k: 1.6, h: 0.8, lw: 2,
      decal: (c) => { c.fillStyle = P.cream.b; c.beginPath(); D.rr(c, x - 5, y - 0.8, 10, 1.8, 0.4); c.fill(); } });
    D.solid(c, (c) => D.rr(c, x - 1.8, y - 7.6, 3.6, 3.4, 1), P.charcoal, { k: 0.8, h: 0, lw: 1.6 });
    if (blink) { D.glow(c, x, y - 7.6, 6, P.alarm.rgb, 1); D.fill(c, (c) => D.circ(c, x, y - 7.8, 1.1), P.alarm.l); }
  }

  /* --------------------------------------------------- MAIN COMPOSITE */
  const OPP = { down: 'up', up: 'down', left: 'right', right: 'left' };

  function basePose(s) {
    return {
      body: s.dir || 'down', aim: s.aim || s.dir || 'down', head: null,
      phase: null, bob: 0, headBob: 0, padBob: 0, recoil: 0, flash: 0, rest: true,
      face: 'normal', look: 0, sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, hover: 0,
      headRot: 0, headOx: 0, headOy: 0, rifle: true, arms: null, shadowA: 1, shadowS: 1,
      visorMix: null, visorDim: 0, padLift: 0, jet: 0, after: [], before: [], overHead: [],
    };
  }

  function idleBits(pose, t) {
    pose.bob = Math.sin((t / 2.4) * TAU * 2) * 0.55;
    pose.headBob = Math.sin((t / 2.4) * TAU * 2 - 0.6) * 0.75;
    pose.padBob = Math.sin((t / 2.4) * TAU * 2 - 0.3) * 0.5;
    const bt = t % 2.4;
    pose.face = bt > 1.9 && bt < 2.02 ? 'blink' : 'normal';
    pose.look = bt > 0.7 && bt < 1.5 ? A.smooth(A.seg(bt, 0.7, 0.85)) * 1.3 * (1 - A.smooth(A.seg(bt, 1.35, 1.5))) : 0;
  }
  function walkBits(pose, t, dur) {
    const ph = (t / dur) % 1;
    pose.phase = ph;
    const s2 = Math.abs(Math.sin(ph * TAU));
    pose.bob = -s2 * 1.7;
    pose.headBob = -Math.abs(Math.sin(ph * TAU - 0.55)) * 1.9;
    pose.padBob = -Math.abs(Math.sin(ph * TAU - 0.3)) * 1.4;
    pose.headRot = Math.sin(ph * TAU) * 0.035;
  }
  function shootBits(pose, p) {
    pose.rest = false;
    pose.recoil = p < 0.08 ? p / 0.08 : 1 - A.easeOut(A.seg(p, 0.08, 0.75));
    pose.flash = p < 0.22 ? 1 - p / 0.22 : 0;
    pose.face = 'focus';
    pose.firing = p;
  }

  function drawHero(c, K, pose, s) {
    const body = pose.body, aim = pose.aim, head = pose.head || aim;
    const r = pose.rifle ? rifleRig(pose) : null;
    const ph = pose.phase;

    // shadow (stays on the floor)
    const ks = K.scale || 1;
    D.shadow(c, pose.shadowX || 0, 0, 17 * pose.shadowS * ks, 5.2 * pose.shadowS * ks, 0.34 * pose.shadowA);
    pose.before.forEach((f) => f(c));

    c.save();
    c.translate(pose.ox, pose.oy - pose.hover);
    c.rotate(pose.rot);
    c.scale(pose.sx * ks, pose.sy * ks);

    // feet
    let fL = [-7, 0], fR = [7, 0];
    let liftL = 0, liftR = 0;
    if (ph != null) {
      const sn = Math.sin(ph * TAU), cs = Math.cos(ph * TAU);
      if (body === 'down' || body === 'up') {
        liftL = Math.max(0, sn) * 4; liftR = Math.max(0, -sn) * 4;
        fL[1] += cs * 1.4; fR[1] -= cs * 1.4;
      } else {
        const dir = body === 'right' ? 1 : -1;
        fL = [dir * sn * 6.5 - dir * 1.5, 0]; fR = [-dir * sn * 6.5 - dir * 1.5, 0];
        liftL = Math.max(0, cs) * 3.6; liftR = Math.max(0, -cs) * 3.6;
      }
    } else if (body === 'right' || body === 'left') { const dir = body === 'right' ? 1 : -1; fL = [dir * 3, 0]; fR = [-dir * 4, 0]; }
    if (pose.hover) { liftL = liftR = 0; fL = [fL[0] * 0.7, -1 + Math.sin((s.t || 0) * 6) * 0.8]; fR = [fR[0] * 0.7, -1 + Math.sin((s.t || 0) * 6 + 1) * 0.8]; }
    if (pose.feet) { fL = pose.feet[0]; fR = pose.feet[1]; }

    const hipY = -14 + pose.bob;
    const upper = (fn) => { c.save(); c.translate(0, pose.bob); fn(); c.restore(); };
    const jet = () => { if (pose.jet > 0 && (!K.fly || K.fly === 'jet')) jetFlames(c, body, pose.jet, s.t || 0); else if (pose.jet > 0 && K.fly === 'float' && KIT.float) KIT.float(c, K, pose.jet, s.time ?? s.t ?? 0); };
    const holdLayer = (layer) => { if (pose.hold && K.hold && KIT.hold[K.hold]) upper(() => KIT.hold[K.hold](c, K, pose, body, layer, s)); };
    const rifleLayer = (layer) => { holdLayer(layer); if (r && r.layer === layer) upper(() => { drawRifle(c, K, r); drawArmsFor(c, K, pose, r, body === 'up' ? 'visible' : 'all'); }); };
    const backLayer = (layer) => { if (K.back) upper(() => drawBacks(c, K, body, layer, pose, s)); };
    const hiddenArms = () => { if (r && body === 'up') upper(() => drawArmsFor(c, K, pose, r, 'hidden')); };
    const restArms = () => {
      if (r || pose.hold) return; // arms belong to the rifle / held gadget
      if (pose.arms) return; // custom arms are drawn later
      const sh = shoulders(body);
      upper(() => { arm(c, K, sh[0][0], sh[0][1], sh[0][0] - 1.5, sh[0][1] + 12); arm(c, K, sh[1][0], sh[1][1], sh[1][0] + 1.5, sh[1][1] + 12); });
    };
    const padsFront = () => upper(() => { pauldron(c, K, -16, -29 + pose.padBob, true, false, pose.padLift); pauldron(c, K, 16, -29 + pose.padBob, false, false, pose.padLift); });

    const view = body === 'down' || body === 'up' ? body : 'side';
    if (body === 'down') {
      backLayer('behind');
      jet();
      thigh(c, K, -5, hipY, fL[0], fL[1] - liftL); thigh(c, K, 5, hipY, fR[0], fR[1] - liftR);
      boot(c, K, fL[0], fL[1] - liftL, 'down'); boot(c, K, fR[0], fR[1] - liftR, 'down');
      rifleLayer('back');
      upper(() => torsoFront(c, K));
      restArms();
      rifleLayer('front');
      padsFront();
      rifleLayer('high');
    } else if (body === 'up') {
      rifleLayer('back');
      hiddenArms();
      thigh(c, K, -5, hipY, fL[0], fL[1] - liftL); thigh(c, K, 5, hipY, fR[0], fR[1] - liftR);
      boot(c, K, fL[0], fL[1] - liftL, 'up'); boot(c, K, fR[0], fR[1] - liftR, 'up');
      restArms();
      upper(() => torsoBack(c, K));
      backLayer('front');
      jet();
      rifleLayer('front');
      padsFront();
      rifleLayer('high');
    } else {
      const flip = body === 'left';
      const sgn = flip ? -1 : 1;
      backLayer('behind');
      upper(() => pauldron(c, K, -4 * sgn, -30 + pose.padBob, flip, true, pose.padLift));
      // far leg
      thigh(c, K, -2 * sgn, hipY, fR[0], fR[1] - liftR);
      mirrored(c, flip, () => { const fx = flip ? -fR[0] : fR[0]; boot(c, K, fx, fR[1] - liftR, 'side', true); });
      rifleLayer('back');
      jet();
      upper(() => mirrored(c, flip, () => torsoSide(c, K)));
      thigh(c, K, 1 * sgn, hipY, fL[0], fL[1] - liftL);
      mirrored(c, flip, () => { const fx = flip ? -fL[0] : fL[0]; boot(c, K, fx, fL[1] - liftL, 'side'); });
      restArms();
      rifleLayer('front');
      upper(() => pauldron(c, K, 1.5 * sgn, -29 + pose.padBob, flip, false, pose.padLift));
      rifleLayer('high');
    }

    // custom arms (pickup / victory / use) drawn before or after the helmet
    if (pose.arms && !pose.armsOverHead) upper(() => pose.arms.forEach((a) => arm(c, K, ...a)));

    // helmet
    const hx = (view === 'side' ? (body === 'right' ? 1 : -1) : 0) + pose.headOx;
    const hy = -46 + pose.headBob + pose.headOy;
    let hk = 0;
    if (pose.firing != null && r) hk = pose.recoil * 0.9;
    const kx = aim === 'right' ? -hk : aim === 'left' ? hk : 0, ky = aim === 'down' ? -hk : aim === 'up' ? hk : 0;
    backLayer('neck');
    upper(() => {
      c.save(); c.translate(hx + kx, hy + ky); c.rotate(pose.headRot);
      helmet(c, K, head, pose.face, { look: pose.look, visorMix: pose.visorMix, visorDim: pose.visorDim });
      c.restore();
    });
    if (pose.arms && pose.armsOverHead) upper(() => pose.arms.forEach((a) => arm(c, K, ...a)));
    pose.overHead.forEach((f) => upper(() => f(c)));
    backLayer('top');

    // muzzle flash + casing (in body space)
    if (r && pose.flash > 0) upper(() => muzzleFlash(c, r.muzzle[0], r.muzzle[1], r.fire, pose.flash));
    if (r && pose.firing != null && pose.firing < 0.7) {
      const tt = pose.firing * 0.34; const side = aim === 'left' ? 1 : -1;
      upper(() => casing(c, r.eject[0] + side * 22 * tt, r.eject[1] - 40 * tt + 160 * tt * tt, tt * 26, 1 - A.seg(pose.firing, 0.5, 0.7)));
    }
    c.restore();
    pose.after.forEach((f) => f(c, r));
    return r;
  }

  function jetFlames(c, body, k, t) {
    const pts = body === 'down' ? [[-4.5, -12], [4.5, -12]] : body === 'up' ? [[-6, -11], [6, -11]] : [[body === 'right' ? -10 : 10, -13]];
    pts.forEach(([x, y], i) => {
      const fl = 0.8 + 0.2 * Math.sin(t * 40 + i * 2) + 0.1 * Math.sin(t * 73 + i);
      const L = 13 * k * fl, W = 3.6 * k;
      D.glow(c, x, y + L * 0.5, 14 * k, P.heroShot.rgb, 0.9);
      c.beginPath(); c.moveTo(x - W, y); c.quadraticCurveTo(x - W * 0.8, y + L * 0.6, x, y + L); c.quadraticCurveTo(x + W * 0.8, y + L * 0.6, x + W, y); c.closePath();
      c.fillStyle = P.heroShot.b; c.fill();
      c.beginPath(); c.moveTo(x - W * 0.5, y); c.quadraticCurveTo(x - W * 0.4, y + L * 0.4, x, y + L * 0.62); c.quadraticCurveTo(x + W * 0.4, y + L * 0.4, x + W * 0.5, y); c.closePath();
      c.fillStyle = P.heroShot.core; c.fill();
    });
  }

  /* ----------------------------------------------------- STATE LOGIC */
  function pose(s) {
    const K = SKIN(s);
    const P0 = basePose(s);
    const t = s.t, p = s.p;
    switch (s.state) {
      case 'idle': idleBits(P0, s.time ?? t); P0.aim = P0.body; break;
      case 'walk': walkBits(P0, t, s.dur); P0.aim = P0.body; break;
      case 'shoot': idleBits(P0, s.time ?? t); P0.aim = s.dir; P0.body = s.bodyDir || (s.dir === 'up' ? 'up' : 'down'); if (s.dir === 'left' || s.dir === 'right') P0.body = s.dir; shootBits(P0, s.shotT != null ? A.clamp(s.shotT / 0.34) : p); break;
      case 'walk_shoot': {
        walkBits(P0, t, s.dur);
        P0.aim = s.aim || OPP[P0.body];
        shootBits(P0, s.shotT != null ? A.clamp(s.shotT / 0.34) : (t % (s.dur / 2)) / (s.dur / 2));
        break;
      }
      case 'hurt': {
        P0.body = P0.aim = 'down';
        const w = A.wobble(t, 3.2, 6);
        P0.sx = 1 + 0.16 * w; P0.sy = 1 - 0.16 * w;
        P0.ox = -3 * A.bump(A.seg(p, 0, 0.6));
        P0.headRot = -0.2 * A.wobble(t, 2.4, 5);
        P0.face = p < 0.7 ? 'hurt' : 'normal';
        P0.padLift = 3 * A.bump(A.seg(p, 0, 0.35));
        P0.visorMix = p < 0.5 ? { col: P.alarm.b, t: 0.55 * (1 - p * 2) } : null;
        P0.after.push((c) => sparks(c, 0, -32, 8, A.seg(p, 0, 0.5), 11, 9));
        break;
      }
      case 'death': return deathPose(P0, s, K);
      case 'pickup': {
        P0.body = 'down'; P0.rifle = false;
        const crouch = A.bump(A.seg(p, 0, 0.16)), pop = A.seg(p, 0.12, 0.3);
        P0.sy = 1 - 0.14 * crouch + 0.08 * A.bump(pop); P0.sx = 1 + 0.08 * crouch - 0.04 * A.bump(pop);
        P0.oy = -6 * A.bump(pop);
        P0.face = p < 0.12 ? 'shock' : (p > 0.55 && p < 0.62 ? 'blink' : 'happy');
        const up = A.easeOutBack(A.seg(p, 0.08, 0.3));
        const hxL = A.lerp(-13, -12.5, up), hyL = A.lerp(-15, -69, up);
        const lift = Math.sin(t * 4) * 0.8;
        P0.arms = [[-12, -27, hxL, hyL + lift, A.lerp(-14, -26, up), A.lerp(-21, -47, up)], [12, -27, -hxL, hyL + lift, A.lerp(14, 26, up), A.lerp(-21, -47, up)]];
        P0.armsOverHead = true;
        P0.overHead.push((c) => {
          const ia = A.seg(p, 0.12, 0.3); if (ia <= 0) return;
          const iy = A.lerp(-50, -84, A.easeOutBack(ia)) + lift;
          // light rays
          c.save(); c.globalAlpha = 0.5 * ia; c.translate(0, iy); c.rotate(t * 0.8);
          for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(0, -3); c.lineTo(30, -4.5); c.lineTo(30, 4.5); c.lineTo(0, 3); c.closePath(); c.fillStyle = `rgba(${P.heroShot.rgb},0.35)`; c.fill(); }
          c.restore();
          D.glow(c, 0, iy, 30, P.heroShot.rgb, ia);
          const it = ART.byId[s.item || 'item.overclock'];
          if (it) { const is = ART.makeState(it, Object.keys(it.states)[0], t); ART.draw(c, it, is, 0, iy, 0.62); }
          else { D.solid(c, (c) => D.rr(c, -9, iy - 9, 18, 18, 4), P.gold, { decal: (c) => { D.label(c, '?', 0, iy, 12, P.cream.l); } }); }
          for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.6, rr = 20 + 4 * Math.sin(t * 3 + i); const tw = 0.5 + 0.5 * Math.sin(t * 7 + i * 2); D.star(c, Math.cos(a) * rr, iy + Math.sin(a) * rr * 0.7, 2.6 * tw + 0.6, P.cream.l, 4, 0.3); }
        });
        break;
      }
      case 'teleport_in': case 'teleport_out': return teleportPose(P0, s, K);
      case 'fall': {
        P0.body = 'down'; P0.face = 'shock';
        const hop = A.seg(p, 0, 0.22), sink = A.easeIn(A.seg(p, 0.2, 0.95));
        P0.oy = -10 * A.bump(hop);
        P0.sy = 1 + 0.12 * A.bump(hop) - sink; P0.sx = 1 - 0.05 * A.bump(hop) - sink;
        P0.sy = Math.max(0.001, P0.sy); P0.sx = Math.max(0.001, P0.sx);
        P0.rot = sink * PI * 2.2;
        P0.oy += -26 * (1 - sink) * sink;
        P0.shadowA = 1 - sink; P0.shadowS = 1 - sink * 0.5;
        P0.rifle = false;
        if (s.fx) P0.before.push((c) => { D.fill(c, (c) => D.ell(c, 0, 0, 22, 8.5), '#08070b'); D.stroke(c, (c) => D.ell(c, 0, 0, 22, 8.5), P.steel.l, 2); });
        break;
      }
      case 'victory': {
        P0.body = 'down'; P0.rifle = false;
        const hop = A.seg(p, 0, 0.45);
        P0.oy = -7 * A.bump(hop); P0.sy = 1 + 0.06 * A.bump(hop) - 0.08 * A.bump(A.seg(p, 0.45, 0.6)); P0.sx = 2 - P0.sy;
        P0.face = 'happy';
        const pump = A.bump(A.seg(p, 0.0, 0.5));
        P0.arms = [[-12, -27, -21, -48 - pump * 8, -24, -34], [12, -27, 20, -60 - pump * 6, 25, -42]];
        P0.armsOverHead = true;
        P0.overHead.push((c) => {
          const hx = 20, hy = -60 - pump * 6;
          c.save(); c.translate(hx, hy); c.rotate(-PI / 2 + 0.12); withLight(-PI / 2 + 0.12, 1, 1, () => rifleShape(c, K)); c.restore();
          D.solid(c, (c) => D.circ(c, hx, hy, 3.7), K.joint, { k: 1.2, h: 0.7, lw: 2.2 });
          for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1; D.star(c, -30 + i * 30, -70 - q * 14, 3.4 * A.bump(q), P.cream.l, 4, 0.3); }
        });
        break;
      }
      case 'fly': {
        P0.aim = s.aim || P0.body;
        if (s.aim) shootBits(P0, s.shotT != null ? A.clamp(s.shotT / 0.34) : (t % 0.34) / 0.34);
        const b = Math.sin(t / s.dur * TAU);
        P0.hover = 10 + b * 2; P0.bob = 0; P0.headBob = Math.sin(t / s.dur * TAU - 0.6) * 1.1; P0.padBob = Math.sin(t / s.dur * TAU - 0.3) * 0.9;
        P0.jet = 1; P0.shadowS = 0.72 - b * 0.04; P0.shadowA = 0.75;
        const bt = (s.time ?? t) % 2.4; P0.face = bt > 1.9 && bt < 2.02 ? 'blink' : 'normal';
        break;
      }
      case 'place_bomb': {
        P0.body = 'down'; P0.rifle = false;
        const cr = A.bump(A.seg(p, 0.04, 0.8));
        P0.sy = 1 - 0.18 * cr; P0.sx = 1 + 0.08 * cr; P0.oy = 0;
        P0.face = p < 0.6 ? 'focus' : 'happy';
        const reach = A.smooth(A.seg(p, 0.1, 0.4)) * (1 - A.smooth(A.seg(p, 0.6, 0.9)));
        P0.arms = [[-12, -27, -13.5, -15], [12, -27, A.lerp(13.5, 13, reach), A.lerp(-15, 3, reach)]];
        P0.after.push((c) => { if (p > 0.34) grenade(c, 14, -4, Math.floor(t * 10) % 2 === 0); });
        break;
      }
      case 'use_item': {
        P0.body = 'down'; P0.rifle = false;
        const up = A.easeOutBack(A.seg(p, 0, 0.25)) * (1 - A.smooth(A.seg(p, 0.8, 1)));
        P0.face = p < 0.25 ? 'focus' : 'happy';
        const hx = A.lerp(13.5, 18, up), hy = A.lerp(-15, -66, up);
        P0.arms = [[-12, -27, -13.5, -15], [12, -27, hx, hy, A.lerp(14, 26, up), A.lerp(-21, -44, up)]];
        P0.armsOverHead = true;
        P0.overHead.push((c) => {
          if (up < 0.05) return;
          D.solid(c, (c) => D.rr(c, hx - 5, hy - 13, 10, 12, 2.4), K.joint, { k: 1.2, decal: (c) => { c.fillStyle = K.visor.b; c.beginPath(); D.rr(c, hx - 3.2, hy - 11, 6.4, 5, 1.2); c.fill(); } });
          const pulse = A.seg(p, 0.25, 0.8);
          D.glow(c, hx, hy - 8, 20, P.heroShot.rgb, A.bump(A.seg(p, 0.2, 0.9)));
          if (pulse > 0 && pulse < 1) { c.beginPath(); D.circ(c, hx, hy - 8, 6 + pulse * 40); c.lineWidth = 3 * (1 - pulse); c.strokeStyle = `rgba(${P.heroShot.rgb},${1 - pulse})`; c.stroke(); }
          D.solid(c, (c) => D.circ(c, hx, hy, 3.7), K.joint, { k: 1.2, h: 0.7, lw: 2.2 });
        });
        break;
      }
      case 'low_hp': {
        idleBits(P0, t); P0.aim = 'down'; P0.rest = true;
        P0.face = (t % 1.6) > 1.3 && (t % 1.6) < 1.42 ? 'blink' : 'tired';
        P0.headOy = 1.2; P0.headRot = Math.sin(t / s.dur * TAU) * 0.05;
        const fl = Math.sin(t * 9) > 0.6 ? 0.45 : 0.15 + 0.15 * Math.sin(t / s.dur * TAU);
        P0.visorMix = { col: P.alarm.b, t: fl };
        P0.after.push((c) => {
          sparks(c, 18, -34, 4, A.seg(p, 0.1, 0.35), 31, 6, 1.6, -PI / 2);
          for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1; smokePuff(c, -9 + Math.sin(q * 5 + i) * 3 - q * 4, -60 - q * 22, 2.4 + q * 3.4, 0.55 * A.bump(q)); }
        });
        break;
      }
      case 'sad': {
        idleBits(P0, t * 0.6); P0.aim = 'down'; P0.rest = true;
        P0.face = 'sad'; P0.headOy = 1.8; P0.headRot = 0.05 + Math.sin(t / s.dur * TAU) * 0.02;
        P0.padBob += 1;
        P0.overHead.push((c) => {
          const q = A.seg(p, 0.1, 0.9);
          if (q <= 0 || q >= 1) return;
          const x = 12.5, y = -55 + A.easeIn(q) * 12;
          c.save(); c.globalAlpha = A.bump(q);
          c.beginPath(); c.moveTo(x, y - 4); c.quadraticCurveTo(x + 2.6, y, x, y + 2.2); c.quadraticCurveTo(x - 2.6, y, x, y - 4); c.fillStyle = '#bfe9ff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke();
          c.restore();
        });
        break;
      }
    }
    return { K, pose: P0 };
  }

  function deathPose(P0, s, K) {
    const t = s.t, p = s.p;
    P0.body = 'down'; P0.aim = 'down';
    const hit = A.seg(p, 0, 0.06), stag = A.seg(p, 0.05, 0.3), top = A.easeIn(A.seg(p, 0.3, 0.42)), bnc = A.seg(p, 0.42, 0.54);
    const w = A.wobble(t, 3, 7);
    P0.sx = 1 + 0.14 * w * (1 - top); P0.sy = 1 - 0.14 * w * (1 - top);
    P0.rot = 0.13 * Math.sin(stag * PI * 3) * (1 - top) - (PI / 2) * 0.94 * top + 0.07 * Math.sin(bnc * PI) * (1 - bnc);
    P0.ox = -3 * stag;
    P0.headRot = -0.12 * Math.sin(stag * PI * 4);
    P0.face = p < 0.06 ? 'hurt' : p < 0.34 ? 'dizzy' : 'dead';
    if (p > 0.58) {
      const off = A.hash(Math.floor(t * 12)) < A.seg(p, 0.58, 0.9);
      if (off) P0.face = 'off';
      P0.visorDim = A.seg(p, 0.6, 0.92) * 0.8;
    }
    P0.visorMix = p < 0.12 ? { col: P.alarm.b, t: 0.6 } : null;
    P0.rifle = p < 0.3;
    P0.rest = true;
    P0.shadowS = 1 + top * 0.9; P0.shadowX = -top * 26; P0.shadowA = 1;
    P0.padLift = 2.6 * A.bump(A.seg(p, 0, 0.16));
    // dropped rifle tumbles to the right
    P0.before.push((c) => {
      if (p < 0.3) return;
      const q = A.seg(p, 0.3, 0.44), bq = A.seg(p, 0.44, 0.52);
      const x = A.lerp(20, 26, q), y = A.lerp(-24, -3, A.easeIn(q)) - 4 * Math.sin(bq * PI) * (1 - bq);
      const rot = A.lerp(0.3, 0.12, q) + 0.15 * Math.sin(bq * PI);
      D.shadow(c, x + 6, 0, 18 * (0.4 + 0.6 * q), 3, 0.3);
      c.save(); c.translate(x - 8, y); c.rotate(rot); withLight(rot, 1, 1, () => rifleShape(c, K)); c.restore();
    });
    P0.after.push((c) => {
      sparks(c, 0, -32, 9, A.seg(p, 0.0, 0.3), 5, 10);
      // landing dust
      const dq = A.seg(p, 0.42, 0.7);
      if (dq > 0 && dq < 1) for (let i = 0; i < 5; i++) { const a = PI + (i / 4) * PI; smokePuff(c, -36 + Math.cos(a) * (16 + dq * 22), -2 + Math.sin(a) * dq * 6 - dq * 6, 3 + dq * 3, 0.7 * (1 - dq)); }
      // smoke from the pack
      if (p > 0.5) for (let i = 0; i < 3; i++) { const q = (A.seg(p, 0.5, 1) * 2.2 + i / 3) % 1; smokePuff(c, -26 + i * 4 + Math.sin(q * 6 + i) * 3, -16 - q * 30, 2.2 + q * 4, 0.5 * A.bump(q) * (1 - A.seg(p, 0.92, 1) * 0.5)); }
      // last spark
      sparks(c, -20, -12, 4, A.seg(p, 0.66, 0.8), 77, 6, 1.2, -PI / 2);
    });
    return { K, pose: P0 };
  }

  function teleportPose(P0, s, K) {
    const out = s.state === 'teleport_out';
    const p = out ? 1 - s.p : s.p; // run "in" backwards for "out"
    P0.body = 'down'; P0.aim = 'down'; P0.rest = true;
    const beam = A.bump(A.seg(s.p, 0, 1)) ;
    const reveal = A.smooth(A.seg(p, 0.2, 0.72));
    P0.revealY = A.lerp(10, -72, reveal);
    const settle = A.seg(p, 0.72, 1);
    P0.sy = 1 + 0.1 * A.wobble(settle * 0.6, 2, 6) * (settle > 0 ? 1 : 0); P0.sx = 2 - P0.sy;
    P0.face = p > 0.85 ? 'happy' : 'focus';
    P0.shadowA = reveal;
    P0.beam = { a: beam, p: s.p };
    return { K, pose: P0 };
  }

  function drawTeleport(c, K, P0, s) {
    const b = P0.beam;
    const W = 15 + 4 * Math.sin(s.t * 30) * b.a;
    // beam column
    const g = c.createLinearGradient(-W, 0, W, 0);
    g.addColorStop(0, `rgba(${P.heroShot.rgb},0)`); g.addColorStop(0.5, `rgba(255,246,214,${0.75 * b.a})`); g.addColorStop(1, `rgba(${P.heroShot.rgb},0)`);
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(-W, -120, W * 2, 124); c.restore();
    D.glow(c, 0, 0, 30, P.heroShot.rgb, b.a);
    // body, revealed from the floor up
    c.save(); c.beginPath(); c.rect(-60, P0.revealY, 120, 140); c.clip();
    drawHero(c, K, P0, s);
    c.restore();
    // scanline edge
    if (P0.revealY > -70 && P0.revealY < 3) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { c.fillStyle = `rgba(255,236,170,${0.8 - i * 0.25})`; c.fillRect(-24 + A.hash(i + Math.floor(s.t * 20)) * 4, P0.revealY - i * 3, 48, 1.4); }
      c.restore();
    }
    // floor ring
    c.save(); c.beginPath(); D.ell(c, 0, 0, 18 + 6 * b.a, 5.6 + 2 * b.a); c.lineWidth = 2; c.strokeStyle = `rgba(${P.heroShot.rgb},${b.a})`; c.stroke(); c.restore();
    for (let i = 0; i < 6; i++) { const q = (s.p * 1.6 + i / 6) % 1; D.star(c, Math.sin(i * 2.4) * 14, -q * 90, 2.6 * A.bump(q) * b.a, P.cream.l, 4, 0.3); }
  }

  /* a gadget-holder (K.hold) never carries the rifle rig */
  function posed(s) {
    const o = pose(s); const { K, pose: P0 } = o;
    if (K.hold && P0.rifle) { P0.rifle = false; P0.hold = true; }
    return o;
  }

  /* --------------------------------------------------------- REGISTER */
  ART.HERO = {
    muzzle: (body, aim, skin) => {
      const r = rifleRig({ body, aim, rest: false, recoil: 0 });
      const k = (P.skins[skin] && P.skins[skin].scale) || 1;
      return { x: r.muzzle[0] * k, y: r.muzzle[1] * k, ang: r.rot };
    },
    helmet, drawHero, rifleShape, baseRifle, arm, pauldron, basePad, SKIN, withLight, mirrored, sparks, smokePuff, grenade, muzzleFlash, bullet,
    torsoFront, torsoBack, torsoSide, shellPath, visorFront, visorSide, earPod, eye, pill, drawEyes, visorGloss, scaledLW, dark, posed, jetFlames,
  };

  ART.register({
    id: 'hero.ranger', cat: 'hero', name: 'Ranger',
    role: 'Player character. Twin-stick: body walks, helmet + rifle aim independently.',
    box: [-96, -104, 50, 12],
    view: [-40, -76, 40, 10],
    skins: Object.keys(P.skins),
    states: {
      idle: { dur: 2.4, loop: true, dirs: true, frames: 16 },
      walk: { dur: 0.56, loop: true, dirs: true, frames: 8 },
      shoot: { dur: 0.34, loop: true, dirs: true, frames: 6 },
      walk_shoot: { dur: 0.56, loop: true, dirs: true, aim: true, frames: 8 },
      hurt: { dur: 0.6, loop: false, frames: 8 },
      death: { dur: 2.4, loop: false, frames: 24, box: [-96, -80, 50, 12] },
      pickup: { dur: 1.6, loop: false, frames: 16, box: [-42, -104, 42, 10] },
      teleport_in: { dur: 0.9, loop: false, frames: 10, box: [-42, -104, 42, 10] },
      teleport_out: { dur: 0.9, loop: false, frames: 10, box: [-42, -104, 42, 10] },
      fall: { dur: 1.1, loop: false, frames: 12 },
      victory: { dur: 1.0, loop: true, frames: 10, box: [-42, -96, 42, 10] },
      fly: { dur: 0.8, loop: true, dirs: true, frames: 8 },
      place_bomb: { dur: 0.6, loop: false, frames: 8 },
      use_item: { dur: 0.9, loop: false, frames: 10, box: [-42, -96, 42, 10] },
      low_hp: { dur: 1.6, loop: true, frames: 12 },
      sad: { dur: 2.0, loop: true, frames: 12 },
    },
    tint(s) {
      if (s.state === 'hurt' && s.p < 0.55) return { color: Math.floor(s.t / 0.07) % 2 ? '#ffffff' : P.alarm.l, a: 0.55 * (1 - s.p / 0.55) + 0.15 };
      if (s.state === 'death' && s.p < 0.08) return { color: '#ffffff', a: 0.8 };
      return null;
    },
    draw(c, s) {
      const { K, pose: P0 } = posed(s);
      const run = (c) => {
        if (P0.beam) return drawTeleport(c, K, P0, s);
        const r = drawHero(c, K, P0, s);
        // preview-only projectile (not baked into exported sheets unless fx on)
        if (s.fx && r && P0.firing != null) {
          const cyc = s.state === 'walk_shoot' ? s.dur / 2 : s.dur;
          const q = ((s.t % cyc) / cyc);
          const dir = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }[P0.aim];
          const d = 6 + q * 60;
          bullet(c, r.muzzle[0] + dir[0] * d, r.muzzle[1] + P0.bob + dir[1] * d, Math.atan2(dir[1], dir[0]), 1 - A.seg(q, 0.75, 1));
        }
      };
      if (K.holo && KIT.holo) return KIT.holo(c, s, K, run);
      run(c);
    },
  });

  // expression sheet (helmet only)
  const FACES = ['normal', 'blink', 'focus', 'happy', 'hurt', 'dead', 'dizzy', 'sad', 'shock', 'angry', 'tired', 'love', 'wink'];
  const faceStates = {}; FACES.forEach((f) => (faceStates[f] = { dur: 1.6, loop: true, frames: 1 }));
  ART.register({
    id: 'hero.faces', cat: 'hero', name: 'Visor Expressions',
    role: 'The visor is the face. 13 expressions shared by every state + cutscenes.',
    box: [-24, -38, 24, 4],
    states: faceStates,
    draw(c, s) {
      const K = SKIN(s);
      const b = Math.sin(s.t / 1.6 * TAU) * 0.6;
      c.save(); c.translate(0, -18 + b);
      helmet(c, K, s.dir === 'right' || s.dir === 'left' ? s.dir : 'down', s.state, {});
      c.restore();
    },
  });

  // turnaround sheet: the 4 facings side by side (static reference)
  ART.register({
    id: 'hero.turnaround', cat: 'hero', name: 'Turnaround',
    role: 'Model sheet: front, right, back, left. Use for consistency checks.',
    box: [-150, -72, 150, 10],
    states: { idle: { dur: 2.4, loop: true, frames: 8 } },
    draw(c, s) {
      ['down', 'right', 'up', 'left'].forEach((d, i) => {
        c.save(); c.translate(-111 + i * 74, 0);
        const ss = Object.assign({}, s, { state: 'idle', dir: d });
        const { K, pose: P0 } = posed(ss);
        const run = (c) => drawHero(c, K, P0, ss);
        if (K.holo && KIT.holo) KIT.holo(c, ss, K, run); else run(c);
        c.restore();
      });
    },
  });
})();
