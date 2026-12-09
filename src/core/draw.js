/* =====================================================================
   DRAW KIT — shared vector helpers. Every asset is built from these so
   line weight, shading and glow behave identically everywhere.

   UNITS: 1 tile = 64 world units. Characters ~ 1 tile tall.
   ORIGIN: characters/enemies/bosses -> (0,0) = ground contact, center.
           items/pickups/fx           -> (0,0) = visual center.
           tiles                      -> (0,0) = top-left of the tile.
   LIGHT:  from the upper-left. Shade rims sit lower-right.
   ===================================================================== */
(function () {
  const ART = (window.ART = window.ART || {});
  const P = ART.P;
  const TAU = Math.PI * 2;

  /* ------------------------------ ANIM ------------------------------ */
  const A = (ART.A = {
    TAU,
    clamp: (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    // 0..1 progress of p inside window [a,b]
    seg: (p, a, b) => A.clamp((p - a) / (b - a)),
    smooth: (t) => t * t * (3 - 2 * t),
    easeIn: (t) => t * t * t,
    easeOut: (t) => 1 - Math.pow(1 - t, 3),
    easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    easeOutBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
    easeOutElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
    // damped spring wobble: starts at 1, oscillates to 0
    wobble: (t, freq = 3, damp = 5) => Math.exp(-damp * t) * Math.cos(TAU * freq * t),
    // 0 -> 1 -> 0 over p
    bump: (p) => Math.sin(Math.PI * A.clamp(p)),
    osc: (t, period = 1, phase = 0) => Math.sin(TAU * (t / period + phase)),
    // deterministic hash -> [0,1)
    hash: (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); },
    // deterministic seeded generator
    rng: (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); },
  });

  /* ------------------------------ COLOR ----------------------------- */
  const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(A.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');

  const D = (ART.D = {
    TAU,
    LW: 2.4,        // primary silhouette outline
    LWi: 1.3,       // interior detail lines
    LIGHT: [-0.42, -0.91],
    SHADE: 2.4,     // default shade-rim thickness
    HL: 1.1,        // default light-rim thickness
    hex2rgb, rgb2hex,
    mix: (a, b, t) => { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(A.lerp(x[0], y[0], t), A.lerp(x[1], y[1], t), A.lerp(x[2], y[2], t)); },
    rgba: (h, a) => { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; },
    // tint every tone of a ramp toward a color (for flashes / frozen / poisoned)
    tintRamp: (ramp, col, t) => { const o = {}; for (const k in ramp) o[k] = typeof ramp[k] === 'string' && ramp[k][0] === '#' ? D.mix(ramp[k], col, t) : ramp[k]; return o; },
  });

  /* ------------------------------ PATHS ----------------------------- */
  // Path builders ADD to the current path. They never call beginPath.
  D.ell = (c, x, y, rx, ry, rot = 0, a0 = 0, a1 = TAU) => { c.moveTo(x + Math.cos(rot) * rx * Math.cos(a0) - Math.sin(rot) * ry * Math.sin(a0), y + Math.sin(rot) * rx * Math.cos(a0) + Math.cos(rot) * ry * Math.sin(a0)); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, a0, a1); };
  D.circ = (c, x, y, r) => D.ell(c, x, y, r, r);
  D.rr = (c, x, y, w, h, r = 3) => {
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
    const R = Array.isArray(r) ? r : [r, r, r, r];
    const m = Math.min(w, h) / 2; const [tl, tr, br, bl] = R.map((v) => Math.min(v, m));
    c.moveTo(x + tl, y); c.lineTo(x + w - tr, y); c.arcTo(x + w, y, x + w, y + tr, tr);
    c.lineTo(x + w, y + h - br); c.arcTo(x + w, y + h, x + w - br, y + h, br);
    c.lineTo(x + bl, y + h); c.arcTo(x, y + h, x, y + h - bl, bl);
    c.lineTo(x, y + tl); c.arcTo(x, y, x + tl, y, tl); c.closePath();
  };
  // rounded polygon — the workhorse for chunky armor plates. pts = [x0,y0,x1,y1,...]
  D.rpoly = (c, pts, r = 2.5) => {
    const n = pts.length / 2; const R = (i) => (Array.isArray(r) ? r[i % r.length] : r);
    const px = (i) => pts[((i + n) % n) * 2], py = (i) => pts[((i + n) % n) * 2 + 1];
    c.moveTo((px(-1) + px(0)) / 2, (py(-1) + py(0)) / 2);
    for (let i = 0; i < n; i++) c.arcTo(px(i), py(i), (px(i) + px(i + 1)) / 2, (py(i) + py(i + 1)) / 2, R(i));
    c.closePath();
  };
  D.poly = (c, pts, close = true) => { c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (close) c.closePath(); };
  // capsule between two points
  D.capsule = (c, x1, y1, x2, y2, r) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.moveTo(x1 + Math.cos(a + Math.PI / 2) * r, y1 + Math.sin(a + Math.PI / 2) * r);
    c.arc(x1, y1, r, a + Math.PI / 2, a + Math.PI * 1.5);
    c.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
  };
  // smooth closed blob through points (Catmull-Rom -> bezier)
  D.blobPath = (c, pts, k = 1) => {
    const n = pts.length / 2; const X = (i) => pts[((i + n) % n) * 2], Y = (i) => pts[((i + n) % n) * 2 + 1];
    c.moveTo(X(0), Y(0));
    for (let i = 0; i < n; i++) {
      const c1x = X(i) + ((X(i + 1) - X(i - 1)) / 6) * k, c1y = Y(i) + ((Y(i + 1) - Y(i - 1)) / 6) * k;
      const c2x = X(i + 1) - ((X(i + 2) - X(i)) / 6) * k, c2y = Y(i + 1) - ((Y(i + 2) - Y(i)) / 6) * k;
      c.bezierCurveTo(c1x, c1y, c2x, c2y, X(i + 1), Y(i + 1));
    }
    c.closePath();
  };
  // radial blob (n lobes) — handy for organic aliens. wob(i) returns radius multiplier
  D.radialBlob = (c, x, y, rx, ry, n, wob) => {
    const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const m = wob ? wob(i, a) : 1; pts.push(x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m); }
    D.blobPath(c, pts);
  };

  /* ------------------------------ FILLS ----------------------------- */
  const tr = (c, dx, dy, path) => { c.translate(dx, dy); c.beginPath(); path(c); c.translate(-dx, -dy); };

  /**
   * D.solid — THE house style. Fills a shape with a cel-shaded ramp:
   *   shade rim (ramp.d) on the lower-right, body (ramp.b), light rim (ramp.l)
   *   on the upper-left, then the ink outline.
   * o.k     shade thickness (default D.SHADE)   o.h  light rim (default D.HL, 0 = none)
   * o.decal (c)=>{} painted inside the shape (clipped) before the outline
   * o.lw    outline width (0 = none)            o.ink outline color
   */
  D.solid = (c, path, ramp, o = {}) => {
    const k = o.k ?? D.SHADE, h = o.h ?? D.HL;
    const lx = D.LIGHT[0], ly = D.LIGHT[1];
    c.save();
    c.beginPath(); path(c); c.clip();
    c.fillStyle = ramp.d || ramp.b; c.fill();
    if (h > 0 && ramp.l) {
      tr(c, lx * k, ly * k, path); c.fillStyle = ramp.l; c.fill();
      c.save(); tr(c, -lx * h, -ly * h, path); c.clip();
      tr(c, lx * k, ly * k, path); c.fillStyle = ramp.b; c.fill();
      c.restore();
    } else {
      tr(c, lx * k, ly * k, path); c.fillStyle = ramp.b; c.fill();
    }
    if (o.decal) { c.beginPath(); o.decal(c); }
    c.restore();
    if (o.lw !== 0) { c.beginPath(); path(c); D.ink(c, o.lw ?? D.LW, o.ink); }
  };
  // flat fill + outline (for small parts where a shade rim would be mush)
  D.flat = (c, path, fill, o = {}) => {
    c.beginPath(); path(c); c.fillStyle = fill; c.fill();
    if (o.decal) { c.save(); c.beginPath(); path(c); c.clip(); c.beginPath(); o.decal(c); c.restore(); }
    if (o.lw !== 0) { c.beginPath(); path(c); D.ink(c, o.lw ?? D.LW, o.ink); }
  };
  // fill only (no outline)
  D.fill = (c, path, fill) => { c.beginPath(); path(c); c.fillStyle = fill; c.fill(); };
  // stroke the current path with house ink
  D.ink = (c, lw = D.LW, col) => { c.lineWidth = lw; c.strokeStyle = col || P.ink; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  // stroke a path builder
  D.stroke = (c, path, col = P.ink, lw = D.LWi) => { c.beginPath(); path(c); c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  D.line = (c, x1, y1, x2, y2, col = P.ink, lw = D.LWi) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); };
  // clip subsequent drawing to a path, run fn, restore
  D.clipTo = (c, path, fn) => { c.save(); c.beginPath(); path(c); c.clip(); fn(c); c.restore(); };

  /* ------------------------------ LIGHT ----------------------------- */
  // contact shadow on the floor (every grounded thing gets one)
  D.shadow = (c, x, y, rx, ry, a = 0.34) => { c.beginPath(); D.ell(c, x, y, rx, ry); c.fillStyle = `rgba(8,8,14,${a})`; c.fill(); };
  // additive radial glow. rgb = 'r,g,b'
  D.glow = (c, x, y, r, rgb, a = 1) => {
    if (r <= 0 || a <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${0.55 * a})`); g.addColorStop(0.35, `rgba(${rgb},${0.22 * a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
  };
  // glossy specular glint (small rounded streak)
  D.glint = (c, x, y, w, h, rot = -0.6, col = 'rgba(255,255,255,0.85)') => { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); D.ell(c, 0, 0, w, h); c.fillStyle = col; c.fill(); c.restore(); };
  // energy orb: glow + body + hot core (projectiles, lights). e = P.heroShot etc
  D.orb = (c, x, y, r, e, a = 1) => {
    D.glow(c, x, y, r * 2.6, e.rgb, a);
    c.save(); c.globalAlpha *= a;
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = e.d; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.1, y - r * 0.12, r * 0.78); c.fillStyle = e.b; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.22, y - r * 0.26, r * 0.42); c.fillStyle = e.core; c.fill();
    c.restore();
  };
  // 4/8-point sparkle star
  D.star = (c, x, y, r, col, pts = 4, inner = 0.28, rot = 0) => {
    c.beginPath();
    for (let i = 0; i < pts * 2; i++) { const a = rot + (i / (pts * 2)) * TAU - Math.PI / 2; const rr = i % 2 ? r * inner : r; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = col; c.fill();
  };
  // stripe decals (cream bars like the reference pauldrons). call inside a clip.
  D.stripes = (c, x, y, len, w, gap, n, rot, col) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
    for (let i = 0; i < n; i++) { c.beginPath(); D.rr(c, -len / 2, (i - (n - 1) / 2) * (w + gap) - w / 2, len, w, w * 0.35); c.fill(); }
    c.restore();
  };
  // vent slits (the "III" on the reference backpack)
  D.vents = (c, x, y, n, w, h, gap, col = P.ink) => {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) { c.beginPath(); D.rr(c, x + (i - (n - 1) / 2) * (w + gap) - w / 2, y - h / 2, w, h, w / 2); c.fill(); }
  };
  // a ring of particles at progress p (deterministic). draws via cb(x,y,i,life)
  D.burst = (n, seed, cb) => { for (let i = 0; i < n; i++) { const r1 = A.hash(seed + i * 3.1), r2 = A.hash(seed + i * 7.7), r3 = A.hash(seed + i * 13.3); cb(i, r1, r2, r3); } };

  /* ------------------------------ TEXT ------------------------------ */
  // Small screens: game.html's touch layer sets D.boost(size) -> a bigger size so
  // small text stays readable on a phone, and D.boostOn(c) -> which canvases get it.
  // D.fs(size, c) is the size D.label will really use (for measuring); `fixed` opts out.
  D.boost = null; D.boostOn = null;
  D.fs = (size, c) => (D.boost && (!c || !D.boostOn || D.boostOn(c)) ? D.boost(size) : size);
  D.label = (c, txt, x, y, size = 10, col = P.cream.b, align = 'center', fixed = false) => {
    if (!fixed) size = D.fs(size, c);
    c.save(); c.font = `800 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
    c.lineWidth = Math.max(2, size * 0.28); c.strokeStyle = P.ink; c.lineJoin = 'round'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); c.restore();
  };
  // D.label, shrunk (to no less than 60%) when it would run wider than maxW
  D.labelFit = (c, txt, x, y, size, col, align, maxW) => {
    let s = D.fs(size, c);
    c.save(); c.font = `800 ${s}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; const w = c.measureText(txt).width; c.restore();
    if (w > maxW) s = Math.max(s * 0.6, (s * maxW) / w);
    D.label(c, txt, x, y, s, col, align, true);
  };
})();
