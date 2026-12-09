/* =====================================================================
   NEXT MAPS — the floor 3-4 chapters, drawn with the room kit's rules
   (calm floors, 3/4 wall faces, ink outlines, light from the upper-left).

     foundry     The Slag Foundry  — molten channels, eruption grates, conveyors
     cryo        The Cryo Vault    — ice sheets (you slide), frost vents (slow),
                                     cryo pods (shatter into shards)
     overgrowth  The Spore Garden  — spore pods (poison cloud when popped),
                                     snapjaws (floor flytraps), planters

   Hooks in by wrapping ART.ROOMS.drawFloor /
   drawWallsBack / drawWallsFront / drawLighting for these three theme ids
   only (every other theme falls through to the original), and adds the
   themes to P.themes so doors pick up the colors.

   Hazards are tile-origin assets (x -32..32, y -58..6 = one floor tile),
   same convention as obstacle.pit / trap.spikes.
   K.MAPS holds the showcase rooms and boss arenas (13x7); K.LAYOUTS holds
   every theme's normal rooms for real floors (game/next_maps.js builds them).
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A, K = ART.NEXT;
  const PI = Math.PI, TAU = PI * 2, T = 64;
  const R = ART.ROOMS, R0 = Object.assign({}, ART.ROOMS); // originals
  const FL = R.FLOOR, CAP = R.CAP;
  const lerp = A.lerp;
  const MOLTEN = K.MOLTEN, SLAG = K.SLAG;
  const h2 = (x, y, s = 0) => A.hash(x * 131.71 + y * 71.37 + s * 17.93 + 0.5);

  /* ------------------------------------------------------------ THEMES */
  const TH = {
    foundry: {
      name: 'The Slag Foundry',
      floor: { dd: '#1a1311', d: '#271c19', b: '#352723', l: '#46342e', ll: '#5c463d' },
      wall: { dd: '#110b0a', d: '#1c1412', b: '#2a1e1b', l: '#3a2a25', ll: '#523d35' },
      accent: { d: MOLTEN.d, b: MOLTEN.b, l: MOLTEN.core }, light: '255,140,60',
    },
    cryo: {
      name: 'The Cryo Vault',
      floor: { dd: '#151b25', d: '#1e2633', b: '#2a3445', l: '#384559', ll: '#4d5d75' },
      wall: { dd: '#0b0f16', d: '#131a25', b: '#1d2634', l: '#2a3547', ll: '#3d4b62' },
      accent: { d: '#5aa6d6', b: '#9fd8f4', l: '#e6f8ff' }, light: '150,215,255',
    },
    overgrowth: {
      name: 'The Spore Garden',
      floor: { dd: '#141a14', d: '#1e271d', b: '#2a3528', l: '#384735', ll: '#4d5f47' },
      wall: { dd: '#0d110d', d: '#161d15', b: '#20291e', l: '#2d3a2a', ll: '#40513b' },
      accent: P.acid, light: '190,240,120',
    },
  };
  Object.assign(P.themes, TH);
  const MINE = (th) => Object.prototype.hasOwnProperty.call(TH, th);

  // per-theme materials
  const IRON = { dd: '#1a1210', d: '#2e211d', b: '#45322b', l: '#5f463b', ll: '#7d5f50' };
  const COPPER = { dd: '#3a1a0c', d: '#6a3418', b: '#9a5428', l: '#c47a42', ll: '#e8a46a' };
  const FROSTSTEEL = { dd: '#121925', d: '#1f2a3b', b: '#2f3d53', l: '#43566f', ll: '#5e7591' };
  const ICE = { dd: '#2a5a7a', d: '#4f8fb4', b: '#8cc8e6', l: '#c4ecfa', ll: '#f2fcff', rgb: '160,225,255' };
  const RIME = { d: '#9fbfd6', b: '#d6ecf8', l: '#ffffff' };
  const STONE = { dd: '#171d17', d: '#252e24', b: '#354232', l: '#485845', ll: '#62745c' };
  const MOSS = { dd: '#1c2c12', d: '#2f4a1a', b: '#4a6e24', l: '#6e9632', ll: '#a2c45a' };
  const LEAF = { dd: '#16280f', d: '#284a18', b: '#3f7024', l: '#5e9832', ll: '#94c45a' };
  const SPORE = { dd: '#2a2026', d: '#46343c', b: '#6a5058', l: '#8e7078', ll: '#b89aa0' }; // dusty fungal mauve: terrain, not an enemy
  const TRAP = { dd: '#1d2a10', d: '#34501a', b: '#527a26', l: '#78a43a', ll: '#b2d46c' };
  const SNAPIN = { dd: '#4a0f2c', d: '#8a1e50', b: '#c83c7e', l: '#ec74aa', ll: '#ffc2dc' };
  const ACID = P.acid.rgb;

  /* ------------------------------------------------------------ SMALL HELPERS */
  function rivet(c, x, y, F, r = 1.4) {
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = F.d; c.fill();
    c.beginPath(); D.circ(c, x - r * 0.35, y - r * 0.35, r * 0.45); c.fillStyle = F.l; c.fill();
  }
  function bolt(c, x, y, r = 1.6, col = P.cream.d) {
    c.beginPath(); D.circ(c, x, y, r); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.38); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
  }
  function plateBase(c, F, seed) {
    c.fillStyle = F.b; c.fillRect(0, 0, T, T);
    const n = (A.hash(seed) - 0.5) * 0.035;
    c.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.6})` : `rgba(0,0,0,${-n})`; c.fillRect(0, 0, T, T);
    c.fillStyle = D.rgba(F.l, 0.26); c.fillRect(1.4, 1.4, T - 2.8, 1.2); c.fillRect(1.4, 1.4, 1.2, T - 2.8);
    c.fillStyle = D.rgba(F.d, 0.55); c.fillRect(1.4, T - 2.6, T - 2.8, 1.2); c.fillRect(T - 2.6, 1.4, 1.2, T - 2.8);
    c.fillStyle = F.dd; c.fillRect(-0.7, -0.7, 1.4, T + 0.7); c.fillRect(-0.7, -0.7, T + 0.7, 1.4);
  }
  function mottle(c, F, seed, n = 4, a1 = 0.16, a2 = 0.07) {
    for (let i = 0; i < n; i++) {
      const r = 5 + A.hash(seed + i * 9.3) * 9;
      const x = r + A.hash(seed + i * 3.1) * (T - r * 2), y = r + A.hash(seed + i * 5.7) * (T - r * 2);
      c.beginPath(); D.ell(c, x, y, r, r * 0.7); c.fillStyle = i % 2 ? D.rgba(F.d, a1) : D.rgba(F.l, a2); c.fill();
    }
  }
  function crackLine(c, x, y, seed, len, col, lw = 1.4, segs = 5, hi) {
    const r = A.rng(Math.floor(seed * 9973) + 3);
    let a = r() * TAU, px = x, py = y; const pts = [[px, py]];
    for (let i = 0; i < segs; i++) { a += (r() - 0.5) * 1.4; px += Math.cos(a) * len / segs; py += Math.sin(a) * len / segs * 0.8; pts.push([px, py]); }
    const path = (dx, dy) => { c.beginPath(); pts.forEach(([u, v], i) => (i ? c.lineTo(u + dx, v + dy) : c.moveTo(u + dx, v + dy))); };
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (hi) { path(0.8, 0.8); c.lineWidth = lw * 0.7; c.strokeStyle = hi; c.stroke(); }
    path(0, 0); c.lineWidth = lw; c.strokeStyle = col; c.stroke();
    return pts;
  }
  // a leaf: base (x,y), pointing ang, length L
  function leaf(c, x, y, ang, L, ramp = LEAF, lw = 1.3) {
    c.save(); c.translate(x, y); c.rotate(ang);
    K.withLight(ang, 1, 1, () => {
      D.solid(c, (c) => { c.moveTo(0, 0); c.quadraticCurveTo(L * 0.45, -L * 0.42, L, 0); c.quadraticCurveTo(L * 0.45, L * 0.42, 0, 0); c.closePath(); }, ramp, { k: 1, h: 0.5, lw });
      D.line(c, L * 0.12, 0, L * 0.8, 0, D.rgba(ramp.dd, 0.7), 0.8);
    });
    c.restore();
  }
  function sparkle(c, x, y, r, a, col = '#ffffff') { if (a > 0.02) D.star(c, x, y, r, col.startsWith('rgba') ? col : D.rgba(col, a), 4, 0.3); }
  // outlined flame lick (cartoon), base at (x,y), height h, width w, phase ph
  function flame(c, x, y, w, h, ph, a = 1) {
    if (h < 2 || a <= 0) return;
    c.save(); c.globalAlpha *= a;
    const sway = Math.sin(ph) * w * 0.25;
    const path = (k) => (c) => {
      const ww = w * k, hh = h * k;
      c.moveTo(x - ww, y);
      c.bezierCurveTo(x - ww * 1.1, y - hh * 0.45, x - ww * 0.2 + sway * 0.5, y - hh * 0.6, x + sway, y - hh);
      c.bezierCurveTo(x + ww * 0.3 + sway * 0.5, y - hh * 0.55, x + ww * 1.1, y - hh * 0.4, x + ww, y);
      c.quadraticCurveTo(x, y + ww * 0.45, x - ww, y); c.closePath();
    };
    D.flat(c, path(1), MOLTEN.d, { lw: 2 });
    D.flat(c, path(0.72), MOLTEN.b, { lw: 0 });
    D.flat(c, path(0.42), MOLTEN.core, { lw: 0 });
    c.restore();
  }
  function smoke(c, x, y, r, a) { K.puff(c, x, y, r, a); }

  /* ============================================================ FLOORS (64x64, origin tile top-left) */
  const FLOOR = {
    foundry: {
      weights: [12, 0.8, 0.5, 0.6, 0.7],
      draw(c, v, t, seed) {
        const F = TH.foundry.floor; plateBase(c, F, seed);
        [[6, 6], [58, 6], [6, 58], [58, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.3));
        switch (v) {
          case 1: { // cooling slot: a grille with a faint ember glow under it
            const x = 16, y = 22, w = 32, h = 20;
            D.fill(c, (c) => D.rr(c, x - 1.5, y - 1.5, w + 3, h + 3, 4), F.dd);
            D.fill(c, (c) => D.rr(c, x, y, w, h, 3), '#120b09');
            D.glow(c, x + w / 2, y + h / 2, 22, MOLTEN.rgb, 0.22);
            for (let i = 0; i < 4; i++) { const yy = y + 2.6 + i * 4.6; c.fillStyle = F.d; c.fillRect(x + 2, yy, w - 4, 2.2); c.fillStyle = D.rgba(F.l, 0.55); c.fillRect(x + 2, yy, w - 4, 0.7); }
            break;
          }
          case 2: { // scorch
            c.save(); c.globalAlpha = 0.13;
            D.fill(c, (c) => D.radialBlob(c, 30 + A.hash(seed) * 6, 34, 20, 13, 9, (i) => 0.7 + 0.45 * A.hash(seed + i * 3.3)), '#0d0807');
            c.restore();
            break;
          }
          case 3: // a seam with a hairline of heat
            crackLine(c, 10 + A.hash(seed) * 8, 18 + A.hash(seed * 2) * 20, seed, 38, F.dd, 1.4, 5, D.rgba(F.l, 0.4));
            c.save(); c.globalAlpha = 0.35; crackLine(c, 10 + A.hash(seed) * 8, 18 + A.hash(seed * 2) * 20, seed, 38, MOLTEN.d, 0.6, 5); c.restore();
            break;
          case 4: // split plate
            c.fillStyle = D.rgba(F.d, 0.7); c.fillRect(31.4, 2, 1.2, 60);
            c.fillStyle = D.rgba(F.l, 0.22); c.fillRect(32.6, 2, 0.9, 60);
            [[26, 6], [38, 6], [26, 58], [38, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.1));
            break;
        }
      },
    },
    cryo: {
      weights: [12, 1.1, 0.7, 0.6],
      draw(c, v, t, seed) {
        const F = TH.cryo.floor; plateBase(c, F, seed);
        // frost creeping in from one corner of most plates (very soft)
        const cx = A.hash(seed * 1.7) < 0.5 ? 0 : T, cy = A.hash(seed * 2.9) < 0.5 ? 0 : T;
        c.save(); c.globalAlpha = 0.16;
        D.fill(c, (c) => D.radialBlob(c, cx, cy, 20 + A.hash(seed) * 10, 16 + A.hash(seed * 3) * 8, 9, (i) => 0.75 + 0.4 * A.hash(seed + i * 2.1)), RIME.b);
        c.restore();
        [[6, 6], [58, 6], [6, 58], [58, 58]].forEach(([x, y]) => rivet(c, x, y, F, 1.2));
        switch (v) {
          case 1: { // rime patch with a few frost fern lines
            const x = 18 + A.hash(seed * 4) * 28, y = 18 + A.hash(seed * 6) * 28;
            c.save(); c.globalAlpha = 0.26;
            D.fill(c, (c) => D.radialBlob(c, x, y, 13, 9, 8, (i) => 0.75 + 0.4 * A.hash(seed + i)), RIME.b);
            c.restore();
            c.strokeStyle = 'rgba(230,246,255,0.28)'; c.lineWidth = 0.9; c.lineCap = 'round';
            for (let i = 0; i < 4; i++) { const a = A.hash(seed + i * 5) * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 8); c.stroke(); }
            break;
          }
          case 2: // hex drain
            {
              const hex = (c, r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + PI / 6; pts.push(32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.86); } D.poly(c, pts); };
              D.fill(c, (c) => hex(c, 15), D.mix(F.b, F.d, 0.6));
              c.save(); c.beginPath(); hex(c, 13); c.clip();
              c.strokeStyle = D.rgba(F.d, 0.9); c.lineWidth = 1.6;
              for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(32 + i * 5 - 14, 18); c.lineTo(32 + i * 5 + 14, 46); c.stroke(); }
              c.restore();
              D.stroke(c, (c) => hex(c, 15), D.rgba(RIME.b, 0.3), 0.9);
            }
            break;
          case 3:
            crackLine(c, 14 + A.hash(seed) * 10, 16, seed, 34, F.dd, 1.3, 5, 'rgba(220,240,255,0.25)');
            break;
        }
      },
    },
    overgrowth: {
      weights: [12, 1.1, 0.9, 0.7, 0.5],
      draw(c, v, t, seed) {
        const F = TH.overgrowth.floor;
        // flagstones: 2x2 per tile with soft offset joints
        c.fillStyle = F.b; c.fillRect(0, 0, T, T);
        mottle(c, F, seed, 3, 0.18, 0.06);
        const off = A.hash(seed * 1.3) < 0.5 ? 0 : 16;
        c.fillStyle = D.rgba(F.dd, 0.75);
        c.fillRect(0, 31.3, T, 1.4); c.fillRect(-0.7, -0.7, T + 0.7, 1.4); c.fillRect(-0.7, -0.7, 1.4, T + 0.7);
        c.fillRect(31.3 + off * 0.5, 0, 1.4, 31.3); c.fillRect(31.3 - off * 0.5, 32.7, 1.4, 31.3);
        c.fillStyle = D.rgba(F.l, 0.2);
        c.fillRect(0, 32.7, T, 0.9); c.fillRect(0.7, 0.7, T, 0.9);
        // moss in the joints, always a touch
        const mossAt = (x, y, r, a) => { c.save(); c.globalAlpha = a; D.fill(c, (c) => D.radialBlob(c, x, y, r, r * 0.6, 7, (i) => 0.7 + 0.45 * A.hash(seed + x + i)), MOSS.d); c.restore(); };
        if (A.hash(seed * 5) < 0.6) mossAt(32 + off * 0.5, 32, 6 + A.hash(seed * 7) * 4, 0.45);
        switch (v) {
          case 1: { // moss tuft
            const x = 14 + A.hash(seed * 4) * 36, y = 14 + A.hash(seed * 6) * 36;
            mossAt(x, y, 12, 0.6);
            for (let i = 0; i < 7; i++) { c.beginPath(); D.circ(c, x + (A.hash(seed + i) - 0.5) * 18, y + (A.hash(seed + i * 2) - 0.5) * 10, 1.2 + A.hash(seed + i * 3) * 1.3); c.fillStyle = D.rgba(MOSS.l, 0.55); c.fill(); }
            break;
          }
          case 2: { // root running under the stone
            const y0 = 10 + A.hash(seed) * 44;
            c.beginPath(); c.moveTo(-2, y0); c.bezierCurveTo(18, y0 - 12, 40, y0 + 14, 66, y0 - 4);
            c.lineWidth = 3.4; c.strokeStyle = D.rgba(F.dd, 0.7); c.lineCap = 'round'; c.stroke();
            c.lineWidth = 1.6; c.strokeStyle = D.rgba(MOSS.d, 0.65); c.stroke();
            break;
          }
          case 3: { // clover dots (flat)
            for (let i = 0; i < 3; i++) {
              const x = 12 + A.hash(seed + i * 4.1) * 40, y = 12 + A.hash(seed + i * 2.7) * 40;
              for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + i; c.beginPath(); D.circ(c, x + Math.cos(a) * 2.2, y + Math.sin(a) * 1.8, 1.8); c.fillStyle = D.rgba(MOSS.b, 0.6); c.fill(); }
            }
            break;
          }
          case 4: // cracked flag
            crackLine(c, 8 + A.hash(seed) * 10, 40, seed, 30, D.rgba(F.dd, 0.8), 1.3, 4, D.rgba(F.l, 0.35));
            break;
        }
      },
    },
  };
  function pickVariant(theme, seed) {
    const w = FLOOR[theme].weights, sum = w.reduce((a, b) => a + b, 0);
    let r = A.hash(seed) * sum;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }
  function floorAO(c) {
    const gs = [[FL.x0, FL.y0, FL.x1, FL.y0, 0, 1, 46, 0.5], [FL.x0, FL.y0, FL.x0, FL.y1, 1, 0, 34, 0.38], [FL.x1, FL.y0, FL.x1, FL.y1, -1, 0, 26, 0.22], [FL.x0, FL.y1, FL.x1, FL.y1, 0, -1, 20, 0.2]];
    gs.forEach(([ax, ay, bx, by, nx, ny, d, a]) => {
      const g = c.createLinearGradient(ax, ay, ax + nx * d, ay + ny * d);
      g.addColorStop(0, `rgba(4,3,8,${a})`); g.addColorStop(1, 'rgba(4,3,8,0)');
      c.fillStyle = g;
      c.fillRect(Math.min(ax, ax + nx * d, bx), Math.min(ay, ay + ny * d, by), Math.abs(bx - ax) + Math.abs(nx * d), Math.abs(by - ay) + Math.abs(ny * d));
    });
  }
  function drawFloor(c, theme, o = {}) {
    const t = o.t || 0, seed = o.seed ?? 7, NC = R.COLS, NR = R.ROWS;
    c.save(); c.beginPath(); c.rect(FL.x0, FL.y0, FL.x1 - FL.x0, FL.y1 - FL.y0); c.clip();
    for (let ty = 0; ty < NR; ty++) for (let tx = 0; tx < NC; tx++) {
      const sd = h2(tx, ty, seed) * 1000;
      c.save(); c.translate(FL.x0 + tx * T, FL.y0 + ty * T); FLOOR[theme].draw(c, pickVariant(theme, sd), t, sd); c.restore();
    }
    floorAO(c);
    c.restore();
  }

  /* ============================================================ WALLS */
  const FLEN = () => ({ top: R.COLS * T, bottom: R.COLS * T, left: R.ROWS * T, right: R.ROWS * T });
  const FACE = {
    top: (u, v) => [lerp(lerp(CAP.x0, CAP.x1, u), lerp(FL.x0, FL.x1, u), v), lerp(CAP.y0, FL.y0, v)],
    bottom: (u, v) => [lerp(lerp(CAP.x0, CAP.x1, u), lerp(FL.x0, FL.x1, u), v), lerp(CAP.y1, FL.y1, v)],
    left: (u, v) => [lerp(CAP.x0, FL.x0, v), lerp(lerp(CAP.y0, CAP.y1, u), lerp(FL.y0, FL.y1, u), v)],
    right: (u, v) => [lerp(CAP.x1, FL.x1, v), lerp(lerp(CAP.y0, CAP.y1, u), lerp(FL.y0, FL.y1, u), v)],
  };
  const quadPts = (f, u0, u1, v0, v1) => { const a = FACE[f](u0, v0), b = FACE[f](u1, v0), d = FACE[f](u1, v1), e = FACE[f](u0, v1); return [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]; };
  const fq = (f, u0, u1, v0, v1, r = 0) => (c) => (r ? D.rpoly(c, quadPts(f, u0, u1, v0, v1), r) : D.poly(c, quadPts(f, u0, u1, v0, v1)));
  const faceAll = (f) => fq(f, 0, 1, 0, 1);
  const nOf = (f) => (f === 'top' || f === 'bottom' ? R.COLS : R.ROWS);
  function faceTone(theme, f) {
    const Wr = TH[theme].wall;
    if (f === 'top') return Wr.b;
    if (f === 'left') return D.mix(Wr.b, Wr.d, 0.6);
    if (f === 'right') return D.mix(Wr.b, Wr.l, 0.4);
    return Wr.d;
  }
  function capRing(c, theme, part) {
    const Wr = TH[theme].wall, RW = R.WIDTH, RH = R.HEIGHT;
    c.save(); c.beginPath();
    if (part === 'back') { c.rect(0, 0, RW, CAP.y1); c.rect(CAP.x0, CAP.y0, CAP.x1 - CAP.x0, CAP.y1 - CAP.y0); }
    else c.rect(0, CAP.y1, RW, RH - CAP.y1);
    c.fillStyle = Wr.dd; c.fill('evenodd');
    c.restore();
  }
  function bottomSeams(c, a = 0.6) {
    const n = R.COLS;
    for (let i = 1; i < n; i++) { const p = FACE.bottom(i / n, 0), q = FACE.bottom(i / n, 1); D.line(c, p[0], p[1], q[0], q[1], D.rgba(P.ink, a), 1.2); }
  }
  // light fixture spots along the top face (u in 0..1); skip the top door
  const lightUs = () => { const n = R.COLS; return n >= 19 ? [2.5, n / 2 - 4.5, n / 2 + 4.5, n - 2.5].map((u) => u / n) : [2.5 / n, 0.5, (n - 2.5) / n]; };

  const WALL = {
    foundry: {
      face(c, f, t) {
        if (f === 'bottom') { bottomSeams(c); const a = FACE.bottom(0, 0.5), b = FACE.bottom(1, 0.5); D.line(c, a[0], a[1], b[0], b[1], D.rgba(MOLTEN.d, 0.35), 1.2); return; }
        const L = FLEN()[f], n = nOf(f);
        D.fill(c, fq(f, 0, 1, 0, 0.1), 'rgba(0,0,0,0.38)');
        const pad = 3 / L;
        for (let i = 0; i < n; i++) {
          const u0 = i / n + pad, u1 = (i + 1) / n - pad, um = (u0 + u1) / 2;
          D.solid(c, fq(f, u0, u1, 0.14, 0.6, 3), IRON, { k: 1.8, h: 0.9, lw: 1.5 });
          [[u0 + 6 / L, 0.2], [u1 - 6 / L, 0.2], [u0 + 6 / L, 0.54], [u1 - 6 / L, 0.54]].forEach(([u, v]) => { const p = FACE[f](u, v); rivet(c, p[0], p[1], IRON, 1.3); });
          if (i % 3 === 1) { // heat-stained panel
            const p = FACE[f](um, 0.36); D.glow(c, p[0], p[1], 16, MOLTEN.rgb, 0.08);
          }
        }
        // molten seam channel
        D.fill(c, fq(f, 0, 1, 0.66, 0.76), '#140806');
        c.save(); c.beginPath(); fq(f, 0, 1, 0.66, 0.76)(c); c.clip();
        D.fill(c, fq(f, 0, 1, 0.69, 0.74), MOLTEN.d);
        for (let k = 0; k < 6; k++) {
          const u = ((t * 0.035 + k / 6 + (f === 'left' ? 0.17 : f === 'right' ? 0.41 : 0)) % 1);
          const p = FACE[f](u, 0.71); D.glow(c, p[0], p[1], 16, MOLTEN.rgb, 0.6);
          const q = FACE[f](u + 10 / L, 0.71); D.line(c, p[0], p[1], q[0], q[1], MOLTEN.core, 1.2);
        }
        c.restore();
        D.stroke(c, fq(f, 0, 1, 0.66, 0.76), P.ink, 1.4);
        // soot plinth
        D.solid(c, fq(f, 0, 1, 0.82, 0.97, 2), { d: IRON.dd, b: IRON.d, l: IRON.b }, { k: 1.2, h: 0.6, lw: 1.4 });
        // pipes between panels
        const pipes = f === 'top' ? [Math.round(n * 0.27), Math.round(n * 0.73)] : [Math.round(n / 2)];
        pipes.forEach((k) => {
          const u = k / n, w = 7 / L;
          D.solid(c, fq(f, u - w, u + w, 0.04, 0.98, 3), COPPER, { k: 1.6, h: 0.8, lw: 1.7 });
          [0.2, 0.58, 0.86].forEach((v) => D.solid(c, fq(f, u - w * 1.4, u + w * 1.4, v - 0.025, v + 0.025, 1.5), { d: COPPER.dd, b: COPPER.d, l: COPPER.b }, { k: 0.8, h: 0.4, lw: 1.3 }));
        });
      },
      cap(c) {
        const Wr = TH.foundry.wall, RW = R.WIDTH, RH = R.HEIGHT;
        for (let x = 40; x < RW; x += 64) { bolt(c, x, 5, 1.3, Wr.ll); bolt(c, x, RH - 20, 1.3, Wr.ll); }
        for (let y = 40; y < RH; y += 64) { bolt(c, 7, y, 1.3, Wr.ll); bolt(c, RW - 7, y, 1.3, Wr.ll); }
      },
      // furnace mouth set into the wall
      light(c, x, y, t, k) {
        const fl = 0.8 + 0.2 * Math.sin(t * 11 + k) * Math.sin(t * 7.3 + k * 2);
        D.solid(c, (c) => D.rpoly(c, [-17, 9, -17, -6, -9, -14, 9, -14, 17, -6, 17, 9], 4), IRON, { k: 1.6, h: 0.8, lw: 2 });
        D.fill(c, (c) => D.rpoly(c, [-11, 8, -11, -4, -6, -9, 6, -9, 11, -4, 11, 8], 3), '#1a0805');
        D.glow(c, 0, 2, 26, MOLTEN.rgb, 0.85 * fl);
        flame(c, -4, 8, 4, 9 * fl, t * 9 + k, 1); flame(c, 4, 8, 3.5, 7 * fl, t * 8 + k + 2, 1);
        for (let i = -2; i <= 2; i++) D.line(c, i * 4.4, -8, i * 4.4, 8, P.ink, 1.6);
        D.stroke(c, (c) => D.rpoly(c, [-11, 8, -11, -4, -6, -9, 6, -9, 11, -4, 11, 8], 3), P.ink, 1.6);
        return [MOLTEN.rgb, fl];
      },
    },
    cryo: {
      face(c, f, t) {
        if (f === 'bottom') {
          bottomSeams(c, 0.5);
          c.save(); c.beginPath(); faceAll('bottom')(c); c.clip();
          const n = R.COLS * 3;
          for (let i = 0; i < n; i++) { const p = FACE.bottom((i + A.hash(i)) / n, 0.15); D.fill(c, (c) => D.ell(c, p[0], p[1], 6 + A.hash(i * 2) * 5, 3), D.rgba(RIME.b, 0.35)); }
          c.restore();
          return;
        }
        const L = FLEN()[f], n = nOf(f), pad = 3 / L;
        D.fill(c, fq(f, 0, 1, 0, 0.1), 'rgba(0,0,0,0.38)');
        for (let i = 0; i < n; i++) {
          const u0 = i / n + pad, u1 = (i + 1) / n - pad;
          D.solid(c, fq(f, u0, u1, 0.15, 0.8, 3), FROSTSTEEL, { k: 1.8, h: 0.9, lw: 1.5 });
          // frost lip along the panel top
          const pts = [];
          const M = 8;
          for (let k = 0; k <= M; k++) { const u = lerp(u0, u1, k / M), p = FACE[f](u, 0.15 + 0.02); pts.push(p[0], p[1]); }
          for (let k = M; k >= 0; k--) { const u = lerp(u0, u1, k / M), dv = 0.05 + 0.05 * A.hash(i * 9 + k + f.length); const p = FACE[f](u, 0.15 + dv); pts.push(p[0], p[1]); }
          D.solid(c, (c) => D.blobPath(c, pts, 0.6), RIME, { k: 0.8, h: 0.4, lw: 1.1 });
          // vents
          if (i % 2 === 0) { const um = (u0 + u1) / 2; for (let s = 0; s < 3; s++) { const a = FACE[f](um - 9 / L, 0.42 + s * 0.08), b = FACE[f](um + 9 / L, 0.42 + s * 0.08); D.line(c, a[0], a[1], b[0], b[1], D.rgba(P.ink, 0.65), 1.4); } }
        }
        // icicles hanging under the cap shadow (top face only, they point down)
        if (f === 'top') {
          const N = R.COLS * 4;
          for (let i = 0; i < N; i++) {
            if (A.hash(i * 3.3) < 0.35) continue;
            const u = (i + 0.5 + (A.hash(i) - 0.5) * 0.6) / N, p = FACE.top(u, 0.09);
            const len = 6 + A.hash(i * 7.1) * 12, w = 2.2 + A.hash(i * 2.2) * 1.6;
            D.solid(c, (c) => { c.moveTo(p[0] - w, p[1]); c.quadraticCurveTo(p[0] - w * 0.4, p[1] + len * 0.6, p[0], p[1] + len); c.quadraticCurveTo(p[0] + w * 0.4, p[1] + len * 0.6, p[0] + w, p[1]); c.closePath(); }, ICE, { k: 0.8, h: 0.5, lw: 1.1 });
          }
        }
        // frost banks at the foot of the wall
        c.save(); c.beginPath(); faceAll(f)(c); c.clip();
        const N = Math.round(FLEN()[f] / 26);
        for (let i = 0; i < N; i++) {
          const u = (i + 0.5) / N, p = FACE[f](u, 0.94 + A.hash(i + f.length) * 0.05), r = 7 + A.hash(i * 2 + f.length) * 7;
          D.solid(c, (c) => D.ell(c, p[0], p[1], r * (f === 'top' ? 1.3 : 0.7), r * (f === 'top' ? 0.6 : 1.1)), RIME, { k: 0.8, h: 0.4, lw: 1.1 });
        }
        c.restore();
      },
      cap(c) {
        const RW = R.WIDTH, RH = R.HEIGHT;
        const blob = (x, y, r) => D.solid(c, (c) => D.ell(c, x, y, r, r * 0.65), RIME, { k: 0.9, h: 0.4, lw: 1.1 });
        for (let x = 20; x < RW; x += 34) { if (A.hash(x) < 0.5) blob(x + A.hash(x * 2) * 10, 6, 4 + A.hash(x * 3) * 3); }
        for (let x = 30; x < RW; x += 52) blob(x + A.hash(x) * 10, RH - 19, 4 + A.hash(x * 5) * 3);
        for (let y = 40; y < RH; y += 64) { bolt(c, 7, y, 1.3, FROSTSTEEL.ll); bolt(c, RW - 7, y, 1.3, FROSTSTEEL.ll); }
      },
      // cold strip lamp
      light(c, x, y, t, k) {
        const fl = 0.85 + 0.15 * (A.hash(Math.floor(t * 7 + k * 3)) > 0.95 ? 0 : 1);
        D.solid(c, (c) => D.rr(c, -15, -7, 30, 13, 4), P.charcoal, { k: 1.2, h: 0.6, lw: 2 });
        D.glow(c, 0, 1, 30, ICE.rgb, fl * 0.9);
        D.solid(c, (c) => D.rr(c, -11, -3, 22, 6, 3), { d: ICE.b, b: ICE.l, l: '#ffffff' }, { k: 0.8, h: 0.5, lw: 1.5 });
        // a little icicle on the lamp
        D.solid(c, (c) => { c.moveTo(6, 6); c.quadraticCurveTo(7.5, 10, 8, 14); c.quadraticCurveTo(8.8, 10, 10, 6); c.closePath(); }, ICE, { k: 0.6, h: 0.3, lw: 1 });
        return [ICE.rgb, fl];
      },
    },
    overgrowth: {
      face(c, f, t) {
        if (f === 'bottom') {
          c.save(); c.beginPath(); faceAll('bottom')(c); c.clip();
          const n = R.COLS * 2;
          for (let i = 0; i < n; i++) { const p = FACE.bottom((i + 0.5) / n, 0.5); D.line(c, p[0] + 16, p[1] - 6, p[0] + 16, p[1] + 6, D.rgba(P.ink, 0.5), 1.1); }
          for (let i = 0; i < R.COLS * 2; i++) { const p = FACE.bottom((i + A.hash(i)) / (R.COLS * 2), 0.1); D.fill(c, (c) => D.ell(c, p[0], p[1], 9, 3), D.rgba(MOSS.b, 0.55)); }
          c.restore();
          return;
        }
        const L = FLEN()[f];
        D.fill(c, fq(f, 0, 1, 0, 0.1), 'rgba(0,0,0,0.38)');
        // masonry courses
        const rows = [[0.1, 0.36], [0.38, 0.64], [0.66, 0.92]];
        rows.forEach(([v0, v1], ri) => {
          const bw = 48 / L, off = ri % 2 ? bw / 2 : 0;
          for (let u = -off; u < 1; u += bw) {
            const u0 = Math.max(0, u) + 1.5 / L, u1 = Math.min(1, u + bw) - 1.5 / L; if (u1 - u0 < 6 / L) continue;
            const sd = Math.floor(u * 97) + ri * 13 + f.length;
            const ramp = A.hash(sd) < 0.18 ? { dd: STONE.dd, d: STONE.d, b: D.mix(STONE.b, MOSS.d, 0.35), l: D.mix(STONE.l, MOSS.b, 0.3) } : STONE;
            D.solid(c, fq(f, u0, u1, v0 + 0.01, v1 - 0.01, 3), ramp, { k: 1.6, h: 0.8, lw: 1.4 });
          }
        });
        // moss draping over the courses
        c.save(); c.beginPath(); faceAll(f)(c); c.clip();
        const N = Math.round(L / 30);
        for (let i = 0; i < N; i++) {
          const u = (i + A.hash(i * 1.7 + f.length)) / N, v = rows[i % 3][0] + 0.01, p = FACE[f](u, v);
          D.solid(c, (c) => D.radialBlob(c, p[0], p[1], 11 + A.hash(i) * 8, 4 + A.hash(i * 2) * 2, 7, (j) => 0.75 + 0.35 * A.hash(i * 7 + j)), MOSS, { k: 0.8, h: 0.5, lw: 1.1 });
        }
        c.restore();
        // vines from the cap (they hang down the top face; on the sides they creep along)
        const vines = f === 'top' ? Math.round(R.COLS * 0.8) : Math.round(R.ROWS * 0.6);
        for (let i = 0; i < vines; i++) {
          const u = (i + 0.3 + A.hash(i * 3.1 + f.length) * 0.4) / vines, len = 0.35 + A.hash(i * 5.3 + f.length) * 0.5;
          const pts = []; for (let k = 0; k <= 6; k++) { const v = k / 6 * len, sw = Math.sin(k * 1.3 + i) * 6 / L; pts.push(FACE[f](u + sw, v)); }
          c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
          c.lineWidth = 3.2; c.strokeStyle = P.ink; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
          c.lineWidth = 1.6; c.strokeStyle = LEAF.d; c.stroke();
          pts.forEach((p, k) => { if (k && k % 2 === 0) leaf(c, p[0], p[1], (k % 4 ? 0.5 : PI - 0.5) + (f === 'left' ? -0.6 : f === 'right' ? 0.6 : 0), 8 + A.hash(i + k) * 4); });
        }
      },
      cap(c) {
        const RW = R.WIDTH, RH = R.HEIGHT;
        const tuft = (x, y, r) => D.solid(c, (c) => D.radialBlob(c, x, y, r, r * 0.6, 7, (j) => 0.75 + 0.35 * A.hash(x + j)), MOSS, { k: 0.9, h: 0.5, lw: 1.2 });
        for (let x = 20; x < RW; x += 40) { tuft(x + A.hash(x) * 12, 5, 5 + A.hash(x * 2) * 3); tuft(x + A.hash(x * 3) * 12, RH - 19, 5 + A.hash(x * 4) * 4); }
        for (let y = 30; y < RH - 30; y += 44) { tuft(6, y + A.hash(y) * 10, 4 + A.hash(y * 2) * 2); tuft(RW - 6, y + A.hash(y * 3) * 10, 4 + A.hash(y * 5) * 2); }
      },
      // glowing spore bulb hanging off a vine
      light(c, x, y, t, k) {
        const pul = 0.75 + 0.25 * Math.sin(t * 2.2 + k * 1.7);
        D.line(c, 0, -16, 0, -4, P.ink, 2.6); D.line(c, 0, -16, 0, -4, LEAF.d, 1.2);
        leaf(c, 0, -10, -0.5, 9); leaf(c, 0, -12, PI + 0.5, 8);
        D.glow(c, 0, 2, 30, ACID, 0.75 * pul);
        D.solid(c, (c) => D.ell(c, 0, 2, 7, 8), { d: P.acid.d, b: D.mix(P.acid.b, '#ffffff', 0.2 * pul), l: P.acid.core }, { k: 1, h: 0.6, lw: 1.7 });
        c.beginPath(); D.circ(c, -2, -1, 1.8); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
        return [ACID, pul];
      },
    },
  };

  const openAmount = (st, p) => (st === 'open' ? 1 : st === 'opening' ? A.easeInOut(p) : st === 'closing' ? 1 - A.easeInOut(p) : 0);
  function doorOpts(theme, side, o) {
    const st = (o.doorStates && o.doorStates[side]) || o.state || 'closed';
    return { theme, t: o.t || 0, state: st, p: o.doorP ?? 1, open: openAmount(st, o.doorP ?? 1), locked: !!(o.doorLocks && o.doorLocks[side]) };
  }
  function drawWallsBack(c, theme, o = {}) {
    const t = o.t || 0, Wk = WALL[theme];
    ['top', 'left', 'right'].forEach((f) => { D.fill(c, faceAll(f), faceTone(theme, f)); Wk.face(c, f, t, o); });
    capRing(c, theme, 'back');
    Wk.cap(c, t);
    c.save(); c.lineJoin = 'round';
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y0); c.lineTo(FL.x0, FL.y0); c.moveTo(CAP.x1, CAP.y0); c.lineTo(FL.x1, FL.y0); }, P.ink, 1.6);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(CAP.x0, CAP.y0); c.lineTo(CAP.x1, CAP.y0); c.lineTo(CAP.x1, CAP.y1); }, P.ink, 2.2);
    D.stroke(c, (c) => { c.moveTo(FL.x0, FL.y1); c.lineTo(FL.x0, FL.y0); c.lineTo(FL.x1, FL.y0); c.lineTo(FL.x1, FL.y1); }, P.ink, 2.4);
    c.restore();
    lightUs().forEach((u, k) => {
      if (o.doors && o.doors.top && Math.abs(u - 0.5) < 0.08) return;
      const p = FACE.top(u, 0.4);
      c.save(); c.translate(p[0], p[1]); Wk.light(c, p[0], p[1], t, k); c.restore();
    });
    const doors = o.doors || {};
    ['top', 'left', 'right'].forEach((side) => { if (doors[side]) R0.drawDoor(c, side, doors[side], doorOpts(theme, side, o)); });
  }
  function drawWallsFront(c, theme, o = {}) {
    const t = o.t || 0, Wk = WALL[theme], RW = R.WIDTH, RH = R.HEIGHT;
    D.fill(c, faceAll('bottom'), faceTone(theme, 'bottom'));
    Wk.face(c, 'bottom', t, o);
    capRing(c, theme, 'front');
    Wk.cap(c, t);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(FL.x0, FL.y1); c.moveTo(CAP.x1, CAP.y1); c.lineTo(FL.x1, FL.y1); }, P.ink, 1.6);
    D.stroke(c, (c) => { c.moveTo(FL.x0, FL.y1); c.lineTo(FL.x1, FL.y1); }, P.ink, 2.4);
    D.stroke(c, (c) => { c.moveTo(CAP.x0, CAP.y1); c.lineTo(CAP.x1, CAP.y1); }, P.ink, 2.2);
    if (o.doors && o.doors.bottom) R0.drawDoor(c, 'bottom', o.doors.bottom, doorOpts(theme, 'bottom', o));
    c.save(); c.lineWidth = 3; c.strokeStyle = P.ink; c.strokeRect(1.5, 1.5, RW - 3, RH - 3); c.restore();
  }
  // ambient motes: embers rise in the foundry, flecks of snow fall in the vault, spores drift in the garden
  function motes(c, theme, t) {
    const RW = R.WIDTH, RH = R.HEIGHT, N = 26;
    for (let i = 0; i < N; i++) {
      const r1 = A.hash(i * 3.7 + 1), r2 = A.hash(i * 5.3 + 2), r3 = A.hash(i * 7.1 + 3);
      if (theme === 'foundry') {
        const q = (t * (0.05 + r2 * 0.06) + r1) % 1, x = FL.x0 + r3 * (FL.x1 - FL.x0) + Math.sin(t * 1.5 + i) * 10, y = FL.y1 - q * (FL.y1 - FL.y0 + 40);
        const a = A.bump(q) * 0.85;
        D.glow(c, x, y, 7, MOLTEN.rgb, a * 0.5); c.beginPath(); D.circ(c, x, y, 1.3); c.fillStyle = `rgba(255,200,120,${a})`; c.fill();
      } else if (theme === 'cryo') {
        const q = (t * (0.04 + r2 * 0.04) + r1) % 1, x = FL.x0 + r3 * (FL.x1 - FL.x0) + Math.sin(t * 0.8 + i * 2) * 14, y = FL.y0 - 30 + q * (FL.y1 - FL.y0 + 40);
        c.beginPath(); D.circ(c, x, y, 1.1 + r2 * 0.9); c.fillStyle = `rgba(235,248,255,${A.bump(q) * 0.7})`; c.fill();
      } else {
        const q = (t * (0.025 + r2 * 0.03) + r1) % 1, x = FL.x0 + r3 * (FL.x1 - FL.x0) + Math.sin(t * 0.6 + i) * 22, y = FL.y1 - q * (FL.y1 - FL.y0) + Math.cos(t * 0.9 + i) * 8;
        const a = A.bump(q) * 0.7;
        D.glow(c, x, y, 8, ACID, a * 0.35); c.beginPath(); D.circ(c, x, y, 1.4); c.fillStyle = `rgba(214,250,150,${a})`; c.fill();
      }
    }
  }
  function drawLighting(c, theme, o = {}) {
    const RW = R.WIDTH, RH = R.HEIGHT, lk = Math.max(RW / 960, RH / 576), t = o.t || 0;
    const g = c.createRadialGradient(RW / 2, RH / 2 + 20, 200 * lk, RW / 2, RH / 2, 600 * lk);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, theme === 'cryo' ? 'rgba(2,6,16,0.5)' : 'rgba(4,2,10,0.48)');
    c.fillStyle = g; c.fillRect(0, 0, RW, RH);
    const rgb = TH[theme].light;
    lightUs().forEach((u) => { const p = FACE.top(u, 1); D.glow(c, p[0], p[1] + 40, 160, rgb, 0.15); });
    D.glow(c, RW / 2, RH / 2, 380 * lk, rgb, 0.05);
    if (theme === 'foundry') { // heat rising from below
      const hg = c.createLinearGradient(0, FL.y1, 0, FL.y0); hg.addColorStop(0, `rgba(${MOLTEN.rgb},0.07)`); hg.addColorStop(1, `rgba(${MOLTEN.rgb},0)`);
      c.fillStyle = hg; c.fillRect(FL.x0, FL.y0, FL.x1 - FL.x0, FL.y1 - FL.y0);
    }
    if (o.motes !== false) motes(c, theme, t);
  }

  /* ---- wrap the room kit: our themes draw here, every other theme is untouched */
  R.drawFloor = (c, theme, o) => (MINE(theme) ? drawFloor(c, theme, o) : R0.drawFloor(c, theme, o));
  R.drawWallsBack = (c, theme, o) => (MINE(theme) ? drawWallsBack(c, theme, o) : R0.drawWallsBack(c, theme, o));
  R.drawWallsFront = (c, theme, o) => (MINE(theme) ? drawWallsFront(c, theme, o) : R0.drawWallsFront(c, theme, o));
  R.drawLighting = (c, theme, o) => (MINE(theme) ? drawLighting(c, theme, o) : R0.drawLighting(c, theme, o));

  /* ============================================================ HAZARD ART (tile origin) */
  const regR = (def) => { def.cat = 'rooms'; def.proposal = true; ART.register(def); };

  /* ---- shared: a channel/hole shape that merges with joined neighbours (like obstacle.pit) */
  function channelShape(v, join, inset = 0) {
    const cy = -26, rng = A.rng(57 + v * 101), M = 26, pts = [], rim = [];
    for (let i = 0; i < M; i++) {
      const a = (i / M) * TAU, dx = Math.cos(a), dy = Math.sin(a);
      const jl = dx < 0 && join.l, jr = dx > 0 && join.r, jt = dy < 0 && join.t, jb = dy > 0 && join.b;
      const ex = (jl || jr) ? 44 : 24 - inset, ey = (jt || jb) ? 44 : 23 - inset;
      const n = 4.5;
      let r = 1 / Math.pow(Math.pow(Math.abs(dx) / ex, n) + Math.pow(Math.abs(dy) / ey, n), 1 / n);
      const free = !((jl || jr) && Math.abs(dx) > 0.5) && !((jt || jb) && Math.abs(dy) > 0.5);
      if (free) r *= 0.92 + 0.12 * rng(); else rng();
      pts.push(dx * r, cy + dy * r);
      const rr = free ? r + 5 : r; rim.push(dx * rr, cy + dy * rr);
    }
    return { pts, rim };
  }
  const tileClip = (join) => (c) => c.rect(-32 - (join.l ? 0 : 12), -58 - (join.t ? 0 : 12), 64 + (join.l ? 0 : 12) + (join.r ? 0 : 12), 64 + (join.t ? 0 : 12) + (join.b ? 0 : 12));

  /* ---- 1. SLAG CHANNEL (foundry): pit tile — blocks walking, shots fly over */
  function slagBody(c, t, v, join) {
    const { pts, rim } = channelShape(v, join);
    const hole = (c) => D.rpoly(c, pts, 1.5), rimP = (c) => D.rpoly(c, rim, 2);
    c.save(); c.beginPath(); tileClip(join)(c); c.clip();
    D.solid(c, rimP, IRON, { k: 1.8, h: 0.8, lw: 1.8 });
    c.save(); c.beginPath(); hole(c); c.clip();
    c.fillStyle = MOLTEN.d; c.fillRect(-44, -70, 88, 88);
    // slow current: bands repeat every 64 so joined tiles flow as one stream
    const flow = (t * 9) % 64;
    for (let k = -2; k <= 2; k++) for (let i = 0; i < 4; i++) {
      const x = -32 + i * 16 + flow + k * 64, y = -52 + A.hash(i * 3.1) * 50;
      D.fill(c, (c) => D.ell(c, x, y, 11 + A.hash(i) * 6, 4 + A.hash(i * 2) * 2), MOLTEN.b);
      D.fill(c, (c) => D.ell(c, x - 2, y - 1, 4 + A.hash(i * 5) * 3, 1.4), MOLTEN.core);
    }
    // crust plates riding the current (period 64 so joined tiles stay continuous)
    const CR = [[-26, -46, 10, 3], [-4, -20, 7, 11], [16, -36, 12, 19]];
    for (let k = -2; k <= 2; k++) CR.forEach(([cx, cy, r, sd]) => {
      const x = cx + flow + k * 64, y = cy + Math.sin(t * 0.8 + sd) * 1.5;
      D.solid(c, (c) => D.radialBlob(c, x, y, r, r * 0.55, 6, (j) => 0.75 + 0.35 * A.hash(sd + j)), SLAG, { k: 1, h: 0.5, lw: 1.3 });
      D.line(c, x - r * 0.4, y - 1, x + r * 0.3, y + 1.5, MOLTEN.b, 1);
    });
    // bubbles (positions vary per tile via s.variant)
    for (let i = 0; i < 2; i++) {
      const sd = i * 7 + v * 13.7, q = (t * (0.45 + A.hash(sd) * 0.4) + A.hash(sd + 1)) % 1, x = -18 + A.hash(sd + 2) * 36, y = -46 + A.hash(sd + 3) * 36;
      const r = 1 + q * 3.2;
      if (q < 0.85) D.flat(c, (c) => D.circ(c, x, y, r), MOLTEN.b, { lw: 1, ink: MOLTEN.dd });
      else { c.save(); c.globalAlpha = 0.6 * (1 - q) / 0.15; c.beginPath(); D.circ(c, x, y, r + 1.5); c.lineWidth = 1; c.strokeStyle = MOLTEN.b; c.stroke(); c.restore(); }
    }
    if (!join.t) { // the far bank's dark lip
      const lg = c.createLinearGradient(0, -58, 0, -40); lg.addColorStop(0, 'rgba(30,8,4,0.85)'); lg.addColorStop(1, 'rgba(30,8,4,0)');
      c.fillStyle = lg; c.fillRect(-44, -70, 88, 30);
    }
    c.restore();
    D.stroke(c, hole, P.ink, 2.2);
    c.restore();
    // heat glow over the rim
    c.save(); c.globalCompositeOperation = 'lighter'; D.glow(c, 0, -26, 40, MOLTEN.rgb, 0.18); c.restore();
  }
  regR({
    id: 'obstacle.slag', name: 'Slag Channel', role: 'Foundry pit: molten slag blocks walking (flyers and shots cross). s.join {t,r,b,l} merges neighbours into one stream.',
    box: [-44, -70, 44, 18],
    states: { idle: { dur: 64 / 9, loop: true, frames: 6 } },
    draw(c, s) { slagBody(c, s.time ?? s.t, s.variant | 0, s.join || {}); },
  });

  /* ---- 2. INGOT STACK (foundry): solid cover, blocks shots */
  function ingot(c, x, y, w, hot) {
    const top = (c) => D.rpoly(c, [x - w / 2 + 3, y - 9, x + w / 2 - 3, y - 9, x + w / 2, y - 4, x - w / 2, y - 4], 1.5);
    const front = (c) => D.rpoly(c, [x - w / 2, y - 4, x + w / 2, y - 4, x + w / 2 - 1.5, y + 4, x - w / 2 + 1.5, y + 4], 1.5);
    const ramp = hot ? { d: MOLTEN.dd, b: MOLTEN.d, l: MOLTEN.b } : { d: IRON.d, b: IRON.l, l: IRON.ll };
    D.solid(c, front, hot ? { d: '#5a1606', b: MOLTEN.dd, l: MOLTEN.d } : IRON, { k: 1, h: 0.5, lw: 1.5 });
    D.solid(c, top, ramp, { k: 0.8, h: 0.5, lw: 1.5 });
    if (hot) { D.glow(c, x, y - 5, w * 0.7, MOLTEN.rgb, 0.4); D.line(c, x - w / 2 + 5, y - 7, x + w / 2 - 8, y - 7, MOLTEN.core, 1); }
  }
  regR({
    id: 'obstacle.ingot_stack', name: 'Ingot Stack', role: 'Foundry cover. Solid, blocks shots. idle_b = a cooling crucible pot that steams.',
    box: [-36, -96, 36, 12],
    states: { idle: { dur: 2, loop: true, frames: 4 }, idle_b: { dur: 2, loop: true, frames: 4 }, hit: { dur: 0.3, loop: false, frames: 3 } },
    draw(c, s) {
      const t = s.time ?? s.t;
      D.shadow(c, 0, 0, 30, 8, 0.4);
      if (s.state === 'idle_b') {
        // squat iron crucible on short legs, molten surface, steam
        [-18, 18].forEach((x) => D.solid(c, (c) => D.rr(c, x - 4, -8, 8, 10, 2), IRON, { k: 0.8, h: 0.4, lw: 1.5 }));
        const body = (c) => { c.moveTo(-26, -50); c.lineTo(26, -50); c.quadraticCurveTo(28, -10, 18, -6); c.lineTo(-18, -6); c.quadraticCurveTo(-28, -10, -26, -50); c.closePath(); };
        D.solid(c, body, IRON, { k: 2.2, h: 1, lw: 2.2, decal: (c) => { c.fillStyle = D.rgba(IRON.dd, 0.6); c.fillRect(-30, -32, 60, 4); c.fillStyle = D.rgba(IRON.ll, 0.4); c.fillRect(-30, -33, 60, 1.2); } });
        D.solid(c, (c) => D.ell(c, 0, -50, 27, 8), { d: IRON.d, b: IRON.l, l: IRON.ll }, { k: 1, h: 0.5, lw: 2 });
        D.fill(c, (c) => D.ell(c, 0, -49.5, 21, 5.6), MOLTEN.d);
        D.fill(c, (c) => D.ell(c, -3, -50, 14, 3.4), MOLTEN.b);
        D.fill(c, (c) => D.ell(c, -6, -50.5, 6, 1.3), MOLTEN.core);
        D.glow(c, 0, -52, 34, MOLTEN.rgb, 0.45);
        // pour lip
        D.solid(c, (c) => D.rpoly(c, [22, -54, 34, -56, 30, -48, 22, -46], 2), IRON, { k: 1, h: 0.5, lw: 1.6 });
        for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; smoke(c, -8 + i * 8 + Math.sin(t + i) * 4, -58 - q * 34, 4 + q * 6, 0.45 * A.bump(q)); }
        return;
      }
      // pallet + 3 courses of ingots (top one still hot)
      D.solid(c, (c) => D.rr(c, -30, -8, 60, 10, 2), { d: IRON.dd, b: IRON.d, l: IRON.b }, { k: 1, h: 0.5, lw: 1.8 });
      [-22, 0, 22].forEach((x) => ingot(c, x, -12, 20, false));
      [-11, 11].forEach((x) => ingot(c, x, -24, 20, false));
      ingot(c, 0, -36, 22, true);
      // strap
      D.line(c, -28, -10, 28, -10, D.rgba(P.ink, 0.6), 1.2);
      if (s.state === 'hit') sparkle(c, (A.hash(Math.floor(t * 20)) - 0.5) * 30, -26, 5, 1 - s.p, P.cream.l);
    },
  });

  /* ---- 3. ERUPTION GRATE (foundry): flush grate, telegraphs, then a column of fire */
  function grateBase(c, glow, t, shake = 0) {
    const jx = shake ? Math.sin(t * 70) * shake : 0;
    c.save(); c.translate(jx, 0);
    D.solid(c, (c) => D.rr(c, -27, -50, 54, 46, 8), IRON, { k: 1.4, h: 0.7, lw: 1.8 });
    D.fill(c, (c) => D.rr(c, -21, -45, 42, 36, 5), '#140806');
    if (glow > 0) { D.glow(c, 0, -27, 34, MOLTEN.rgb, glow); c.save(); c.beginPath(); D.rr(c, -21, -45, 42, 36, 5); c.clip(); D.fill(c, (c) => D.ell(c, 0, -26, 18 * Math.min(1, glow + 0.3), 12 * Math.min(1, glow + 0.3)), D.rgba(MOLTEN.b, Math.min(1, glow))); c.restore(); }
    for (let i = 0; i < 6; i++) { const y = -42 + i * 6; c.fillStyle = IRON.d; c.fillRect(-20, y, 40, 3); c.fillStyle = D.rgba(IRON.ll, 0.55); c.fillRect(-20, y, 40, 0.9); }
    D.stroke(c, (c) => D.rr(c, -21, -45, 42, 36, 5), P.ink, 1.6);
    [[-23, -46], [23, -46], [-23, -8], [23, -8]].forEach(([x, y]) => bolt(c, x, y, 1.4, IRON.ll));
    c.restore();
  }
  function fireColumn(c, q, t, H = 150) {
    // q: 0..1 through the eruption. rises fast, holds, collapses
    const up = A.easeOut(A.seg(q, 0, 0.18)), down = A.seg(q, 0.7, 1), h = H * up * (1 - down * 0.9), a = 1 - A.seg(q, 0.85, 1);
    if (h < 2) return;
    D.glow(c, 0, -26 - h * 0.4, 60 + h * 0.3, MOLTEN.rgb, 0.7 * a);
    // tower of outlined fire puffs
    const N = 7;
    for (let i = N - 1; i >= 0; i--) {
      const k = i / (N - 1), y = -24 - k * h, w = (28 - k * 10) * (0.9 + 0.1 * Math.sin(t * 20 + i * 2));
      const jit = Math.sin(t * 13 + i * 1.7) * 4 * k;
      c.save(); c.globalAlpha *= a;
      D.flat(c, (c) => D.circ(c, jit, y, w), i > N - 3 ? MOLTEN.d : MOLTEN.b, { lw: 2.2 });
      c.restore();
    }
    c.save(); c.globalAlpha *= a;
    for (let i = 0; i < N; i++) { const k = i / (N - 1); D.fill(c, (c) => D.circ(c, Math.sin(t * 13 + i * 1.7) * 3 * k, -24 - k * h * 0.85, (17 - k * 7)), MOLTEN.core); }
    c.restore();
    flame(c, -16, -18, 7, 26 * up, t * 14, a); flame(c, 16, -18, 7, 22 * up, t * 12 + 1, a);
    // embers flung out
    for (let i = 0; i < 8; i++) { const r1 = A.hash(i * 3.3), qq = (q * 2 + r1) % 1, x = (r1 - 0.5) * 70 * qq, y = -30 - h * (0.3 + A.hash(i * 5.5) * 0.6) + qq * 30; c.beginPath(); D.circ(c, x, y, 1.6); c.fillStyle = `rgba(255,210,140,${(1 - qq) * a})`; c.fill(); }
  }
  regR({
    id: 'trap.eruption_grate', name: 'Eruption Grate', role: 'Foundry trap. Glows and spits sparks (warn), then a column of fire bursts up (erupt: hurts, blocks nothing). s.part = base|column to split the floor grate from the column.',
    box: [-48, -200, 48, 16],
    states: {
      idle: { dur: 2, loop: true, frames: 4 }, warn: { dur: 0.9, loop: false, frames: 6 },
      erupt: { dur: 0.8, loop: false, frames: 8 }, cool: { dur: 0.8, loop: false, frames: 5 },
    },
    draw(c, s) {
      const t = s.time ?? s.t, st = s.state, part = s.part;
      const glow = st === 'idle' ? 0.12 + 0.05 * Math.sin(t * 2) : st === 'warn' ? 0.25 + 0.75 * s.p : st === 'erupt' ? 1 : 0.9 * (1 - s.p);
      if (part !== 'column') {
        grateBase(c, glow, t, st === 'warn' ? 0.6 + s.p * 1.2 : 0);
        if (st === 'warn') {
          K.floorRing(c, 0, -26, 30 + s.p * 4, 22 + s.p * 3, 0.4 + 0.6 * s.p, MOLTEN.rgb, t);
          for (let i = 0; i < 6; i++) { const q = (s.p * 2 + A.hash(i)) % 1; c.beginPath(); D.circ(c, (A.hash(i * 3) - 0.5) * 34, -30 - q * 40 * s.p, 1.5); c.fillStyle = `rgba(255,200,120,${(1 - q) * s.p})`; c.fill(); }
        }
        if (st === 'cool') for (let i = 0; i < 3; i++) { const q = A.seg(s.p, i * 0.15, 0.7 + i * 0.1); smoke(c, (i - 1) * 12, -34 - q * 50, 6 + q * 8, 0.6 * A.bump(q)); }
      }
      if (part !== 'base' && st === 'erupt') fireColumn(c, s.p, t);
    },
  });

  /* ---- 4. CONVEYOR (foundry): flat belt; pushes whatever stands on it. s.flow = right|left|up|down */
  regR({
    id: 'trap.conveyor', name: 'Conveyor Belt', role: 'Foundry floor: belt pushes the player (and walkers) along s.flow. Chevrons scroll; s.join merges a run of belts. Shots ignore it.',
    box: [-36, -62, 36, 10],
    states: { idle: { dur: 1, loop: true, frames: 4 }, off: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t, flow = s.flow || 'right', horiz = flow === 'right' || flow === 'left', sgn = flow === 'right' || flow === 'down' ? 1 : -1;
      const join = s.join || {};
      c.save();
      if (!horiz) { c.translate(0, -26); c.rotate(PI / 2); c.translate(0, 26); }
      const jl = horiz ? join.l : join.t, jr = horiz ? join.r : join.b;
      const x0 = jl ? -32 : -29, x1 = jr ? 32 : 29;
      // rails
      D.solid(c, (c) => D.rr(c, x0, -52, x1 - x0, 7, jl || jr ? 0 : 3), { d: IRON.d, b: IRON.l, l: IRON.ll }, { k: 1, h: 0.5, lw: 1.5 });
      D.solid(c, (c) => D.rr(c, x0, -7, x1 - x0, 7, jl || jr ? 0 : 3), { d: IRON.d, b: IRON.l, l: IRON.ll }, { k: 1, h: 0.5, lw: 1.5 });
      // belt
      D.fill(c, (c) => c.rect(x0, -45, x1 - x0, 38), '#1a1416');
      c.save(); c.beginPath(); c.rect(x0, -45, x1 - x0, 38); c.clip();
      const off = s.state === 'off' ? 0 : ((t * 64 * sgn) % 32 + 32) % 32;
      for (let k = -2; k < 4; k++) {
        const x = -32 + k * 32 + off;
        const chev = (c) => { const d = sgn * 7; c.moveTo(x - d, -38); c.lineTo(x + d, -26); c.lineTo(x - d, -14); c.lineTo(x - d - sgn * 7, -14); c.lineTo(x + d - sgn * 7, -26); c.lineTo(x - d - sgn * 7, -38); c.closePath(); };
        D.flat(c, chev, P.hazard.b, { lw: 1.4 });
      }
      for (let k = -2; k < 10; k++) { const x = -32 + k * 8 + (off % 8); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, -45, 1.2, 38); }
      c.restore();
      D.stroke(c, (c) => c.rect(x0, -45, x1 - x0, 38), P.ink, 1.6);
      // end rollers
      if (!jl) D.solid(c, (c) => D.rr(c, x0 - 3, -48, 6, 44, 3), IRON, { k: 0.8, h: 0.4, lw: 1.5 });
      if (!jr) D.solid(c, (c) => D.rr(c, x1 - 3, -48, 6, 44, 3), IRON, { k: 0.8, h: 0.4, lw: 1.5 });
      c.restore();
    },
  });

  /* ---- 5. CRYO POD (cryo): stasis tube with something frozen inside. Shoot it: it shatters into shards */
  function frozenThing(c, t) {
    c.save(); c.globalAlpha *= 0.55;
    D.fill(c, (c) => { D.ell(c, 0, -52, 10, 13); D.ell(c, -4, -36, 8, 9); D.ell(c, 5, -38, 6, 7); }, '#24183a');
    c.beginPath(); D.circ(c, -3, -55, 2.2); D.circ(c, 4, -55, 2.2); c.fillStyle = `rgba(${ACID},${0.6 + 0.3 * Math.sin(t * 1.3)})`; c.fill();
    c.restore();
  }
  regR({
    id: 'obstacle.cryo_pod', name: 'Cryo Pod', role: 'Cryo cover (3 hits). Blocks shots. When it breaks it bursts into 8 ice shards that hurt EVERYONE nearby — bait enemies next to it.',
    box: [-40, -124, 40, 14],
    states: { idle: { dur: 3, loop: true, frames: 4 }, hit: { dur: 0.3, loop: false, frames: 3 }, break: { dur: 0.6, loop: false, frames: 8 }, broken: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t, st = s.state, dmg = s.dmg ?? Math.min(2, s.variant | 0); // variant = crack stage (hits taken)
      const jx = st === 'hit' ? Math.sin(s.t * 80) * 2 * (1 - s.p) : 0;
      D.shadow(c, 0, 0, 28, 8, 0.4);
      c.save(); c.translate(jx, 0);
      // base ring
      D.solid(c, (c) => D.rr(c, -26, -14, 52, 16, 5), FROSTSTEEL, { k: 1.4, h: 0.7, lw: 2 });
      D.fill(c, (c) => D.rr(c, -18, -9, 36, 3, 1.5), `rgba(${ICE.rgb},${0.6 + 0.3 * Math.sin(t * 2)})`);
      if (st === 'broken' || (st === 'break' && s.p > 0.08)) {
        // jagged remains of the glass + slush
        D.solid(c, (c) => D.rpoly(c, [-20, -14, -18, -34, -12, -24, -6, -40, 0, -22, 6, -32, 11, -20, 16, -30, 20, -14], 1), ICE, { k: 1, h: 0.6, lw: 1.6 });
        D.solid(c, (c) => D.ell(c, 0, -14, 18, 5), RIME, { k: 0.8, h: 0.4, lw: 1.4 });
        if (st === 'break') {
          const q = s.p;
          D.glow(c, 0, -50, 60 * (1 - q), ICE.rgb, 0.8 * (1 - q));
          for (let i = 0; i < 10; i++) {
            const a = i / 10 * TAU + 0.3, d = 10 + q * 60 * (0.7 + A.hash(i) * 0.6), x = Math.cos(a) * d, y = -50 + Math.sin(a) * d * 0.7 + q * q * 30;
            c.save(); c.translate(x, y); c.rotate(a + q * 6); c.globalAlpha = 1 - A.seg(q, 0.6, 1);
            D.solid(c, (c) => D.poly(c, [-5, -2, 6, 0, -5, 2.5]), ICE, { k: 0.6, h: 0.3, lw: 1.2 });
            c.restore();
          }
          for (let i = 0; i < 3; i++) K.puff(c, (i - 1) * 14 * (1 + q), -40 - q * 20, 8 + q * 10, 0.6 * (1 - q), { d: RIME.d, b: '#e6f4fc', l: '#ffffff' });
        }
        c.restore();
        return;
      }
      // glass tube
      const tube = (c) => D.rr(c, -21, -104, 42, 92, 14);
      c.save(); c.beginPath(); tube(c); c.clip();
      c.fillStyle = 'rgba(120,190,230,0.32)'; c.fillRect(-22, -106, 44, 96);
      frozenThing(c, t);
      // ice fill (a frozen block up to 70%)
      D.fill(c, (c) => D.rr(c, -21, -78, 42, 70, 6), 'rgba(170,225,250,0.38)');
      D.line(c, -21, -78, 21, -78, 'rgba(240,252,255,0.8)', 1.4);
      for (let i = 0; i < 5; i++) { c.beginPath(); D.circ(c, -12 + A.hash(i) * 24, -70 + A.hash(i * 3) * 54, 1.4 + A.hash(i * 2) * 1.5); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill(); }
      // glass shine
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-15, -98, 4, 78);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-9, -98, 2, 78);
      // cracks per damage
      if (dmg > 0) for (let k = 0; k < dmg; k++) crackLine(c, -6 + k * 9, -70 + k * 14, k * 3.7 + 1, 26, 'rgba(255,255,255,0.9)', 1.2, 4);
      c.restore();
      D.stroke(c, tube, P.ink, 2.2);
      D.glow(c, 0, -60, 40, ICE.rgb, 0.18 + 0.06 * Math.sin(t * 2));
      // top cap with a frost crown
      D.solid(c, (c) => D.rr(c, -24, -112, 48, 14, 5), FROSTSTEEL, { k: 1.4, h: 0.7, lw: 2 });
      D.solid(c, (c) => D.rr(c, -8, -118, 16, 7, 3), FROSTSTEEL, { k: 0.8, h: 0.4, lw: 1.6 });
      D.solid(c, (c) => D.blobPath(c, [-22, -110, -10, -114, 2, -111, 14, -114, 23, -109, 20, -104, 8, -106, -4, -103, -16, -106], 0.7), RIME, { k: 0.6, h: 0.3, lw: 1.1 });
      // rivets
      bolt(c, -18, -105, 1.3, FROSTSTEEL.ll); bolt(c, 18, -105, 1.3, FROSTSTEEL.ll);
      if (st === 'hit') sparkle(c, (A.hash(Math.floor(s.t * 30)) - 0.5) * 24, -70, 7 * (1 - s.p), 1 - s.p, '#ffffff');
      c.restore();
    },
  });

  /* ---- 6. ICE BLOCK (cryo): plain frozen cover, bombs/shots chip it */
  regR({
    id: 'obstacle.ice_block', name: 'Ice Block', role: 'Cryo cover. Blocks shots, breaks after 4 hits (no shards). idle_b = a smaller double block.',
    box: [-38, -86, 38, 12],
    states: { idle: { dur: 2, loop: true, frames: 2 }, idle_b: { dur: 2, loop: true, frames: 2 }, break: { dur: 0.5, loop: false, frames: 6 }, broken: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t;
      D.shadow(c, 0, 0, 28, 7, 0.35);
      const cube = (x, y, w, h, sd) => {
        const top = (c) => D.rpoly(c, [x - w / 2 + 3, y - h - 10, x + w / 2 - 3, y - h - 10, x + w / 2, y - h, x - w / 2, y - h], 3);
        const front = (c) => D.rr(c, x - w / 2, y - h, w, h, 4);
        D.solid(c, front, ICE, { k: 1.6, h: 0.8, lw: 2, decal: (c) => { c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x - w / 2 + 5, y - h + 4, 3, h - 10); for (let i = 0; i < 3; i++) { c.beginPath(); D.circ(c, x - w / 3 + A.hash(sd + i) * w * 0.6, y - h * 0.2 - A.hash(sd + i * 2) * h * 0.6, 1.4 + A.hash(sd + i * 3)); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill(); } crackLine(c, x - 4, y - h * 0.4, sd, 14, D.rgba(ICE.d, 0.7), 1, 3); } });
        D.solid(c, top, { d: ICE.b, b: ICE.l, l: ICE.ll }, { k: 0.8, h: 0.4, lw: 2 });
      };
      if (s.state === 'break' || s.state === 'broken') {
        const q = s.state === 'break' ? s.p : 1;
        for (let i = 0; i < 7; i++) { const a = A.hash(i * 3) * TAU, d = q * (14 + A.hash(i) * 14); c.save(); c.translate(Math.cos(a) * d, -6 + Math.sin(a) * d * 0.4 - (1 - q) * 20 * A.bump(q)); D.solid(c, (c) => D.rpoly(c, [-5, -3, 5, -4, 6, 3, -4, 4], 1.5), ICE, { k: 0.6, h: 0.3, lw: 1.3 }); c.restore(); }
        return;
      }
      if (s.state === 'idle_b') { cube(-11, 0, 30, 30, 3); cube(13, 4, 26, 24, 9); }
      else cube(0, 0, 50, 44, 5);
      sparkle(c, -14, -50, 3 + 2 * A.bump((t * 0.5) % 1), 0.8 * A.bump((t * 0.5) % 1));
    },
  });

  /* ---- 7. FROST VENT (cryo): floor vent; gathers frost (warn) then exhales a cloud that slows (blow) */
  K.frostCloud = function (c, x, y, Rr, q, t) {
    // q 0..1 life. Puffy white-blue cloud hugging the floor, with frost flakes
    const grow = A.easeOut(A.seg(q, 0, 0.25)), fade = A.seg(q, 0.75, 1), a = 1 - fade;
    if (a <= 0) return;
    D.glow(c, x, y, Rr * 1.3 * grow, ICE.rgb, 0.25 * a);
    c.save(); c.globalAlpha *= 0.7 * a;
    for (let i = 0; i < 9; i++) {
      const ang = i / 9 * TAU + t * 0.3, d = Rr * 0.6 * grow * (0.6 + A.hash(i) * 0.4);
      const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d * 0.55 - 8, r = Rr * 0.32 * grow * (0.8 + 0.2 * Math.sin(t * 2 + i));
      D.fill(c, (c) => D.circ(c, px, py, r), i % 2 ? '#d8ecf8' : '#b8daf0');
    }
    D.fill(c, (c) => D.circ(c, x, y - 10, Rr * 0.38 * grow), '#eef8ff');
    c.restore();
    c.save(); c.globalAlpha *= a; c.setLineDash([5, 6]); c.lineDashOffset = -t * 12;
    c.beginPath(); D.ell(c, x, y, Rr * grow, Rr * 0.55 * grow); c.lineWidth = 1.6; c.strokeStyle = `rgba(${ICE.rgb},0.7)`; c.stroke(); c.restore();
    for (let i = 0; i < 6; i++) { const qq = (t * 0.6 + A.hash(i)) % 1; sparkle(c, x + (A.hash(i * 3) - 0.5) * Rr * 1.4, y - 6 - qq * 30, 2.6, a * A.bump(qq)); }
  };
  regR({
    id: 'trap.frost_vent', name: 'Frost Vent', role: 'Cryo trap. Frost gathers on the rim (warn), then it exhales a cold cloud (blow): standing in it slows you to 45% — not damage, pressure.',
    box: [-80, -110, 80, 40],
    states: { idle: { dur: 2.4, loop: true, frames: 4 }, warn: { dur: 0.8, loop: false, frames: 6 }, blow: { dur: 2.6, loop: false, frames: 8 } },
    draw(c, s) {
      const t = s.time ?? s.t, st = s.state, part = s.part;
      if (part !== 'cloud') {
        const shake = st === 'warn' ? Math.sin(t * 60) * s.p : 0;
        c.save(); c.translate(shake, 0);
        D.solid(c, (c) => D.ell(c, 0, -26, 26, 19), FROSTSTEEL, { k: 1.4, h: 0.7, lw: 1.8 });
        D.fill(c, (c) => D.ell(c, 0, -26, 18, 13), '#0a1018');
        c.save(); c.beginPath(); D.ell(c, 0, -26, 18, 13); c.clip();
        const g = st === 'warn' ? 0.3 + 0.7 * s.p : st === 'blow' ? 0.8 * (1 - s.p) : 0.15 + 0.05 * Math.sin(t * 2);
        D.glow(c, 0, -26, 24, ICE.rgb, g);
        c.translate(0, -26); c.rotate(st === 'blow' ? t * 9 : t * (st === 'warn' ? 4 : 0.6));
        for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.moveTo(0, -1.5); c.quadraticCurveTo(8, -7, 15, -2.5); c.lineTo(14, 2); c.quadraticCurveTo(7, -1.5, 0, 1.5); c.closePath(); c.fillStyle = FROSTSTEEL.ll; c.fill(); }
        c.restore();
        D.stroke(c, (c) => D.ell(c, 0, -26, 18, 13), P.ink, 1.6);
        // frost spikes growing round the rim
        const grow = st === 'warn' ? s.p : st === 'blow' ? 1 - A.seg(s.p, 0.5, 1) : 0.25;
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU + 0.2, px = Math.cos(a) * 24, py = -26 + Math.sin(a) * 17, L = (4 + A.hash(i) * 5) * grow + 1.5;
          c.save(); c.translate(px, py); c.rotate(a);
          D.solid(c, (c) => D.poly(c, [0, -2.4, L, 0, 0, 2.4]), RIME, { k: 0.5, h: 0.3, lw: 1 });
          c.restore();
        }
        c.restore();
        if (st === 'warn') K.floorRing(c, 0, -26, 64, 36, s.p, ICE.rgb, t);
      }
      if (part !== 'base' && st === 'blow') K.frostCloud(c, 0, -26, 70, s.p, t);
    },
  });

  /* ---- 8. ICE SHEET (cryo): painted into the floor — you slide on it. cells = [[tx,ty],...] */
  K.iceSheet = function (c, cells, seed = 1) {
    if (!cells.length) return;
    const set = new Set(cells.map(([x, y]) => x + ',' + y)), has = (x, y) => set.has(x + ',' + y);
    // one rect per cell: free edges inset by g, joined edges overlap the neighbour; only outer corners round
    const rect = (c, tx, ty, g) => {
      const L = has(tx - 1, ty), Rr = has(tx + 1, ty), U = has(tx, ty - 1), Dn = has(tx, ty + 1);
      const x0 = FL.x0 + tx * T + (L ? -1 : g), x1 = FL.x0 + tx * T + T - (Rr ? -1 : g), y0 = FL.y0 + ty * T + (U ? -1 : g), y1 = FL.y0 + ty * T + T - (Dn ? -1 : g);
      const rad = Math.max(2, 12 - g);
      D.rpoly(c, [x0, y0, x1, y0, x1, y1, x0, y1], [!L && !U ? rad : 0.01, !Rr && !U ? rad : 0.01, !Rr && !Dn ? rad : 0.01, !L && !Dn ? rad : 0.01]);
    };
    const all = (g) => (c) => cells.forEach(([tx, ty]) => rect(c, tx, ty, g));
    // union outline: thick ink under, fill over
    c.save();
    // frosted rim on the floor around the sheet (drawn first: the sheet covers its inner half)
    c.save(); c.globalAlpha = 0.2; c.beginPath(); all(0)(c); c.lineWidth = 10; c.strokeStyle = RIME.b; c.lineJoin = 'round'; c.stroke(); c.restore();
    c.beginPath(); all(4)(c); c.lineWidth = 4.4; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
    D.fill(c, all(4), ICE.d);
    c.save(); c.beginPath(); all(4)(c); c.clip();
    // body + inner light (cel shading: dark rim lower-right, light rim upper-left)
    c.save(); c.translate(-3, -3); D.fill(c, all(4), D.mix(ICE.b, ICE.l, 0.5)); c.restore();
    c.save(); c.translate(1.5, 1.5); D.fill(c, all(8), D.mix(ICE.d, ICE.b, 0.7)); c.restore();
    // reflections: long diagonal sheen bands across the whole sheet
    c.globalAlpha = 0.35;
    for (let k = -20; k < 30; k++) { const x = FL.x0 + k * 46 + (A.hash(k + seed) - 0.5) * 10; c.beginPath(); c.moveTo(x, FL.y1); c.lineTo(x + 8, FL.y1); c.lineTo(x + 8 + 448, FL.y0); c.lineTo(x + 448, FL.y0); c.closePath(); c.fillStyle = k % 3 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.7)'; c.fill(); }
    c.globalAlpha = 1;
    // cracks + trapped bubbles per cell
    cells.forEach(([tx, ty], i) => {
      const x = FL.x0 + tx * T, y = FL.y0 + ty * T, sd = seed * 13 + i * 7.7;
      if (A.hash(sd) < 0.45) crackLine(c, x + 10 + A.hash(sd + 1) * 30, y + 14 + A.hash(sd + 2) * 30, sd, 26, D.rgba(ICE.d, 0.75), 1.1, 4, 'rgba(255,255,255,0.6)');
      for (let b = 0; b < 2; b++) { c.beginPath(); D.circ(c, x + 8 + A.hash(sd + b * 3) * 48, y + 8 + A.hash(sd + b * 5) * 48, 1.2 + A.hash(sd + b) * 1.4); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); }
      // sparkle glints on the upper-left edges
      if (!set.has(tx - 1 + ',' + ty) || !set.has(tx + ',' + (ty - 1))) D.star(c, x + 12, y + 12, 3.2, 'rgba(255,255,255,0.8)', 4, 0.3);
    });
    c.restore();
    c.restore();
  };

  /* ---- 9. SPORE POD (overgrowth): fungal sac. Pop it: a poison cloud lingers */
  K.sporeCloud = function (c, x, y, Rr, q, t) {
    const grow = A.easeOut(A.seg(q, 0, 0.18)), a = 1 - A.seg(q, 0.8, 1);
    if (a <= 0) return;
    D.glow(c, x, y - 10, Rr * 1.4 * grow, ACID, 0.22 * a);
    c.save(); c.globalAlpha *= 0.62 * a;
    for (let i = 0; i < 10; i++) {
      const ang = i / 10 * TAU + t * 0.25 * (i % 2 ? 1 : -1), d = Rr * 0.62 * grow * (0.6 + A.hash(i * 2) * 0.4);
      const px = x + Math.cos(ang) * d, py = y - 12 + Math.sin(ang) * d * 0.6, r = Rr * 0.34 * grow * (0.85 + 0.15 * Math.sin(t * 2.4 + i));
      D.fill(c, (c) => D.circ(c, px, py, r), i % 3 === 0 ? D.mix(SPORE.l, P.acid.b, 0.35) : i % 3 === 1 ? SPORE.b : D.mix(P.acid.d, SPORE.b, 0.5));
    }
    c.restore();
    c.save(); c.globalAlpha *= a;
    for (let i = 0; i < 14; i++) { const qq = (t * 0.35 + A.hash(i * 1.3)) % 1, px = x + (A.hash(i * 3.1) - 0.5) * Rr * 1.6, py = y - 6 - qq * 40 + Math.sin(t * 2 + i) * 4; c.beginPath(); D.circ(c, px, py, 1.6); c.fillStyle = `rgba(214,250,150,${A.bump(qq)})`; c.fill(); }
    c.setLineDash([5, 6]); c.lineDashOffset = t * 10;
    c.beginPath(); D.ell(c, x, y, Rr * grow, Rr * 0.55 * grow); c.lineWidth = 1.6; c.strokeStyle = `rgba(${ACID},0.65)`; c.stroke();
    c.restore();
  };
  regR({
    id: 'obstacle.spore_pod', name: 'Spore Pod', role: 'Garden cover (2 hits). Blocks shots. Popping it leaves a poison cloud for 4s that hurts the player AND enemies — pop it on them.',
    box: [-44, -100, 44, 14],
    states: { idle: { dur: 2.6, loop: true, frames: 6 }, hit: { dur: 0.3, loop: false, frames: 3 }, break: { dur: 0.5, loop: false, frames: 6 }, broken: { dur: 1, loop: true, frames: 1 } },
    draw(c, s) {
      const t = s.time ?? s.t, st = s.state;
      D.shadow(c, 0, 0, 30, 8, 0.4);
      // roots
      [[-22, 2, -10], [22, 2, 10], [-6, 4, -2], [10, 4, 4]].forEach(([x, y, cx]) => { c.beginPath(); c.moveTo(cx, -10); c.quadraticCurveTo((x + cx) / 2, y - 6, x, y); c.lineWidth = 4; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke(); c.lineWidth = 2; c.strokeStyle = SPORE.d; c.stroke(); });
      if (st === 'broken' || (st === 'break' && s.p > 0.25)) {
        // deflated torn husk
        D.solid(c, (c) => D.rpoly(c, [-22, -2, -18, -16, -10, -10, -4, -22, 4, -12, 12, -20, 18, -10, 22, -2], 2), SPORE, { k: 1.2, h: 0.6, lw: 1.8 });
        D.fill(c, (c) => D.ell(c, 0, -6, 14, 4), D.rgba(P.acid.d, 0.6));
        if (st === 'break') { const q = A.seg(s.p, 0.25, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = 16 + q * 40; c.save(); c.globalAlpha = 1 - q; D.fill(c, (c) => D.circ(c, Math.cos(a) * d, -30 + Math.sin(a) * d * 0.6, 3 + q * 4), i % 2 ? SPORE.l : P.acid.b); c.restore(); } }
        return;
      }
      const br = st === 'idle' ? Math.sin(s.p * TAU) : 0, hitS = st === 'hit' ? A.bump(s.p) : 0;
      const bulge = st === 'break' ? A.easeOut(s.p / 0.25) * 0.25 : 0;
      const sx = 1 + br * 0.04 + hitS * 0.12 + bulge, sy = 1 - br * 0.03 - hitS * 0.1 + bulge;
      c.save(); c.translate(0, -6); c.scale(sx, sy); c.translate(0, 6);
      // small side pods
      [[-22, -18, 11, 1.1], [21, -14, 9, 2.3]].forEach(([x, y, r, sd]) => {
        D.solid(c, (c) => D.ell(c, x, y, r, r * 1.05), SPORE, { k: 1.6, h: 0.8, lw: 1.8 });
        c.beginPath(); D.circ(c, x - 1, y - r * 0.6, 2.2); c.fillStyle = `rgba(${ACID},0.9)`; c.fill();
      });
      // big pod
      const body = (c) => D.radialBlob(c, 0, -40, 26, 32, 10, (i) => 0.94 + 0.08 * A.hash(i * 2.7));
      D.solid(c, body, SPORE, { k: 2.4, h: 1.1, lw: 2.2, decal: (c) => {
        // ribs
        for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 9, -70); c.quadraticCurveTo(k * 14, -40, k * 8, -10); c.lineWidth = 1.4; c.strokeStyle = D.rgba(SPORE.dd, 0.45); c.stroke(); }
      } });
      // glowing pores
      const pul = 0.6 + 0.4 * Math.sin(t * 2.4);
      [[-10, -54, 3.2], [8, -60, 2.6], [12, -36, 3.6], [-12, -30, 2.8], [0, -44, 2.2]].forEach(([x, y, r], i) => {
        D.glow(c, x, y, r * 4, ACID, 0.35 * pul);
        D.flat(c, (c) => D.ell(c, x, y, r, r * 0.8), D.mix(P.acid.d, P.acid.b, pul), { lw: 1.2 });
        c.beginPath(); D.circ(c, x - r * 0.3, y - r * 0.3, r * 0.35); c.fillStyle = P.acid.core; c.fill();
      });
      // cap frill on top
      D.solid(c, (c) => D.blobPath(c, [-12, -70, -4, -78, 4, -76, 12, -71, 8, -66, -8, -66], 0.7), { d: SPORE.d, b: SPORE.l, l: SPORE.ll }, { k: 0.8, h: 0.4, lw: 1.6 });
      c.restore();
      // puffs of spores leaking
      for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; c.beginPath(); D.circ(c, Math.sin(i * 2 + t) * 8, -76 - q * 26, 1.6 + q * 1.5); c.fillStyle = `rgba(214,250,150,${0.7 * A.bump(q)})`; c.fill(); }
      if (st === 'hit') sparkle(c, (A.hash(Math.floor(s.t * 30)) - 0.5) * 24, -40, 6 * (1 - s.p), 1 - s.p, P.acid.core);
    },
  });

  /* ---- 10. SNAPJAW (overgrowth): flytrap set in the floor. Step on it: a beat later it snaps shut */
  function jawLobe(c, side, close, t, armed) {
    // side -1 left / 1 right. close 0 = open flat on the floor, 1 = raised & clamped
    c.save();
    const lift = close; // lobe rotates up around the hinge line (x=0)
    const w = 26 * (1 - lift * 0.55), h = 20 + lift * 16, cy = -26 - lift * 22;
    const outer = (c) => { c.moveTo(0, -26 + 12); c.quadraticCurveTo(side * w * 1.1, cy + h * 0.6, side * w, cy - h * 0.1); c.quadraticCurveTo(side * w * 0.8, cy - h * 0.8, 0, -26 - 12 - lift * 30); c.closePath(); };
    D.solid(c, outer, TRAP, { k: 1.6, h: 0.8, lw: 2 });
    // pink inner face (visible while open)
    if (lift < 0.85) {
      c.save(); c.globalAlpha = 1 - lift;
      const inner = (c) => { c.moveTo(side * 2, -26 + 8); c.quadraticCurveTo(side * w * 0.9, cy + h * 0.45, side * w * 0.8, cy - h * 0.05); c.quadraticCurveTo(side * w * 0.65, cy - h * 0.6, side * 2, -26 - 8 - lift * 30); c.closePath(); };
      D.solid(c, inner, armed ? D.tintRamp(SNAPIN, '#ffffff', 0.18 * (0.5 + 0.5 * Math.sin(t * 30))) : SNAPIN, { k: 1, h: 0.5, lw: 1.4 });
      for (let k = 0; k < 3; k++) { const yy = -26 - 6 + k * 6, xx = side * (6 + k); D.line(c, xx, yy, xx + side * 3, yy - 3, D.rgba(SNAPIN.ll, 0.9), 1); }
      c.restore();
    }
    // teeth along the rim
    const N = 7;
    for (let i = 0; i < N; i++) {
      const q = (i + 0.5) / N, ang = -PI / 2 + side * (q * PI * 0.95);
      const ex = side * w * Math.sin(q * PI) * 1.02, ey = lerp(-26 + 12, -26 - 12 - lift * 30, q) + (cy - (-26)) * Math.sin(q * PI) * 0.4 - h * 0.15 * Math.sin(q * PI);
      const L = 6 + lift * 2;
      const dx = side * Math.cos(q * PI * 0.5) * L * (1 - lift) + (-side) * lift * L * 0.6, dy = -Math.sin(q * PI * 0.5) * L * 0.3 * (1 - lift) - lift * L * 0.1;
      c.beginPath(); c.moveTo(ex - 1.8, ey - 1.6); c.lineTo(ex + dx + side * 2, ey + dy); c.lineTo(ex + 1.8, ey + 1.6); c.closePath();
      c.fillStyle = P.tooth.b; c.fill(); c.lineWidth = 1.1; c.strokeStyle = P.ink; c.stroke();
    }
    c.restore();
  }
  regR({
    id: 'trap.snapjaw', name: 'Snapjaw', role: 'Garden trap. Lies open, flush with the floor. Step on it: its throat flashes (armed 0.45s), then it SNAPS shut (1 heart) and chews for 1.4s before reopening. Enemies trip it too.',
    box: [-44, -110, 44, 14],
    states: {
      idle: { dur: 2.2, loop: true, frames: 6 }, armed: { dur: 0.45, loop: false, frames: 5 },
      snap: { dur: 0.3, loop: false, frames: 5 }, shut: { dur: 1.4, loop: false, frames: 6 }, reopen: { dur: 0.5, loop: false, frames: 5 },
    },
    draw(c, s) {
      const t = s.time ?? s.t, st = s.state;
      const close = st === 'snap' ? A.easeIn ? A.easeIn(s.p) : s.p * s.p : st === 'shut' ? 1 : st === 'reopen' ? 1 - A.easeOut(s.p) : 0;
      const sway = st === 'idle' ? Math.sin(s.p * TAU) * 0.04 : st === 'armed' ? Math.sin(t * 60) * 0.06 : 0;
      // floor socket
      D.solid(c, (c) => D.ell(c, 0, -24, 30, 20), { d: STONE.dd, b: STONE.d, l: STONE.b }, { k: 1.2, h: 0.6, lw: 1.6 });
      D.fill(c, (c) => D.ell(c, 0, -24, 22, 14), '#0c1009');
      if (st === 'armed') D.glow(c, 0, -26, 40, P.enemyShot.rgb, 0.4 + 0.5 * s.p);
      // stalk + leaves round the socket
      [[-1, -0.4], [1, 0.4], [-1, 2.6], [1, -2.6]].forEach(([sd, a], i) => leaf(c, sd * 24, -14 - i * 2, a + (sd > 0 ? 0 : PI) * 0, 12, LEAF, 1.2));
      c.save(); c.translate(0, -26); c.rotate(sway); c.translate(0, 26);
      if (close < 0.5) { jawLobe(c, -1, close, t, st === 'armed'); jawLobe(c, 1, close, t, st === 'armed'); }
      else {
        // closed: one clamped bulb, teeth interlocked, chewing
        const chew = st === 'shut' ? Math.sin(s.t * 18) * 0.06 : 0, rise = A.easeOut(Math.min(1, (close - 0.5) * 2));
        c.save(); c.translate(0, -18); c.scale(1 + chew, 1 - chew); c.translate(0, 18);
        const bulb = (c) => { c.moveTo(-14, -16); c.quadraticCurveTo(-26, -40 - rise * 20, -4, -58 - rise * 26); c.quadraticCurveTo(0, -60 - rise * 26, 4, -58 - rise * 26); c.quadraticCurveTo(26, -40 - rise * 20, 14, -16); c.closePath(); };
        D.solid(c, bulb, TRAP, { k: 2, h: 1, lw: 2.2, decal: (c) => { D.line(c, 0, -18, 0, -58 - rise * 26, D.rgba(TRAP.dd, 0.8), 2); } });
        for (let i = 0; i < 6; i++) { const y = -22 - i * (6 + rise * 3.5); const sx = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(0, y); c.lineTo(sx * 7, y - 2.5); c.lineTo(0, y - 4); c.closePath(); c.fillStyle = P.tooth.b; c.fill(); c.lineWidth = 1; c.strokeStyle = P.ink; c.stroke(); }
        c.restore();
        if (st === 'snap' && s.p > 0.6) { const q = A.seg(s.p, 0.6, 1); K.speedLines(c, 0, -50, 0, -1, 5, 16, 1 - q); }
      }
      c.restore();
      // a lure bulb glowing at the hinge when open (tells you where it is)
      if (close < 0.5) { const pul = 0.6 + 0.4 * Math.sin(t * 3); D.glow(c, 0, -26, 14, ACID, 0.5 * pul); c.beginPath(); D.circ(c, 0, -26, 3); c.fillStyle = P.acid.b; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke(); }
    },
  });

  /* ---- 11. PLANTER (overgrowth): stone box of alien ferns — solid cover */
  regR({
    id: 'obstacle.planter', name: 'Planter', role: 'Garden cover. Solid, blocks shots. idle_b = round urn with a curled frond.',
    box: [-40, -104, 40, 12],
    states: { idle: { dur: 3, loop: true, frames: 4 }, idle_b: { dur: 3, loop: true, frames: 4 } },
    draw(c, s) {
      const t = s.time ?? s.t, sw = Math.sin(t * 1.4) * 0.05;
      D.shadow(c, 0, 0, 30, 8, 0.4);
      if (s.state === 'idle_b') {
        const urn = (c) => { c.moveTo(-20, -40); c.lineTo(20, -40); c.quadraticCurveTo(26, -14, 12, -4); c.lineTo(-12, -4); c.quadraticCurveTo(-26, -14, -20, -40); c.closePath(); };
        D.solid(c, urn, STONE, { k: 2, h: 1, lw: 2.2, decal: (c) => { c.fillStyle = D.rgba(MOSS.b, 0.5); c.beginPath(); D.radialBlob(c, -8, -12, 10, 5, 7, (i) => 0.8 + 0.3 * A.hash(i)); c.fill(); } });
        D.solid(c, (c) => D.ell(c, 0, -40, 22, 6), { d: STONE.d, b: STONE.l, l: STONE.ll }, { k: 1, h: 0.5, lw: 2 });
        // curled fiddlehead fronds
        [[-1, 0.2], [1, -0.1], [0, 0]].forEach(([d, ph], i) => {
          c.save(); c.translate(d * 8, -42); c.rotate(d * 0.35 + sw + ph * 0.3);
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(d * 6, -26, d * 2 + 6, -40 - i * 6); c.arc(d * 2, -40 - i * 6, 6, 0, -PI * 1.4, true);
          c.lineWidth = 5; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = LEAF.l; c.stroke();
          for (let k = 1; k < 4; k++) { leaf(c, d * 2 * k, -k * 9, -PI / 2 - 0.9, 8); leaf(c, d * 2 * k, -k * 9, -PI / 2 + 0.9, 8); }
          c.restore();
        });
        return;
      }
      // box
      D.solid(c, (c) => D.rr(c, -30, -30, 60, 30, 4), STONE, { k: 1.8, h: 0.9, lw: 2.2, decal: (c) => { c.fillStyle = D.rgba(STONE.dd, 0.55); c.fillRect(-30, -16, 60, 1.4); c.fillRect(-1, -30, 1.4, 14); c.fillRect(-16, -16, 1.4, 16); c.fillRect(14, -16, 1.4, 16); } });
      D.solid(c, (c) => D.rpoly(c, [-32, -30, 32, -30, 29, -40, -29, -40], 3), { d: STONE.d, b: STONE.l, l: STONE.ll }, { k: 1, h: 0.5, lw: 2 });
      D.fill(c, (c) => D.rr(c, -25, -39, 50, 7, 3), '#151a10');
      // ferns: fan of fronds
      for (let i = 0; i < 7; i++) {
        const a = -PI / 2 + (i - 3) * 0.33 + sw * (i % 2 ? 1 : -1), L = 34 + A.hash(i) * 18, x = (i - 3) * 6, y = -36;
        const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + (i - 3) * 3, y + Math.sin(a) * L * 0.6, ex, ey);
        c.lineWidth = 3.4; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = LEAF.d; c.stroke();
        for (let k = 1; k <= 4; k++) { const q = k / 5, px = lerp(x, ex, q), py = lerp(y, ey, q) + Math.sin(q * PI) * -4; leaf(c, px, py, a - 0.9, 9 - k, i % 3 ? LEAF : MOSS, 1.1); leaf(c, px, py, a + 0.9, 9 - k, i % 3 ? LEAF : MOSS, 1.1); }
      }
      // a glowing bud
      const pul = 0.6 + 0.4 * Math.sin(t * 2 + 1);
      D.glow(c, 8, -62, 14, ACID, 0.5 * pul);
      c.beginPath(); D.circ(c, 8, -62, 3.2); c.fillStyle = P.acid.b; c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.ink; c.stroke();
    },
  });

  /* ============================================================ LAYOUTS (13 x 7) */
  /* legend
       .  floor            ~  slag channel (pit)    I / i  ingot stack / crucible pot
       E  eruption grate   > < ^ v  conveyor        #  ice sheet (slide)
       P  cryo pod         B / b  ice block (big/small)     F  frost vent
       S  spore pod        J  snapjaw               W / w  planter / urn
     The player starts bottom-centre (6,6); boss / enemy spawns come from the arena. */
  K.MAPS = {
    foundry: {
      theme: 'foundry', name: 'The Slag Foundry', kind: 'map',
      blurb: 'A slag river splits the room: two bridges, one per side. Conveyors drag you toward the grates; the grates erupt in a rolling pattern.',
      rows: ['.I.........I.', '..E.>>>>>.E..', '~~~.~~~~~.~~~', '.............', '..I.E...E.I..', '....<<<<<....', '.............'],
    },
    cryo: {
      theme: 'cryo', name: 'The Cryo Vault', kind: 'map',
      blurb: 'The middle of the room is a sheet of ice — fast to cross, hard to stop on. Frost vents breathe slowing clouds; cryo pods burst into shards when shot.',
      rows: ['.P....F....P.', '...#######...', '.B.#######.b.', '...###F###...', '.b.#######.B.', '...#######...', '.P.........P.'],
    },
    overgrowth: {
      theme: 'overgrowth', name: 'The Spore Garden', kind: 'map',
      blurb: 'Snapjaws guard the lanes between planters. Spore pods are cover until something pops them — then the cloud hurts whoever stands in it, enemies included.',
      rows: ['..S.......S..', '.Ww..J.J..wW.', '.....S.S.....', 'J...........J', '.....S.S.....', '.Ww..J.J..wW.', '..S.......S..'],
    },
    crucible_arena: {
      theme: 'foundry', name: 'Crucible Pit', kind: 'boss',
      blurb: 'Boss arena: open lanes for the bull-rush, slag in the corners, four grates that only erupt in phase 2.',
      rows: ['~~.........~~', '~...........~', '...E.....E...', '.............', '...E.....E...', '~...........~', '~~.........~~'],
    },
    harrower_arena: {
      theme: 'overgrowth', name: 'Harrower Garden', kind: 'boss',
      blurb: 'Boss arena: four planters to break line of sight, four snapjaws the Harrower likes to blink you onto.',
      rows: ['.............', '..W.......W..', '....J...J....', '.............', '....J...J....', '..w.......w..', '.............'],
    },
  };
  /* ---- every theme's normal rooms on a real floor (13x7, same glyphs as K.MAPS).
     Checked by script: the 8 door tiles stay open, every floor tile connects,
     no grate / snapjaw / frost vent next to an entrance, at most 4 damaging traps. */
  K.LAYOUTS = {
    // The Slag Foundry: slag channels (~), ingot stacks (I i), eruption grates (E), belts (< > ^ v)
    foundry: [
      ['.I.........I.', '..E.>>.>>.E..', '~~~.~~~~~.~~~', '.............', '..I.E...E.I..', '....<<.<<....', '.............'],
      ['.............', '..~.......~..', '..~..I.I..~..', '.....E.E.....', '..~..I.I..~..', '..~.......~..', '.............'],
      ['.............', '.I.v.....^.I.', '...v.iIi.^...', '...v.....^...', '...v.iIi.^...', '.I.v.....^.I.', '.............'],
      ['~~.........~~', '~...I...I...~', '.............', '....E...E....', '.............', '~...I...I...~', '~~.........~~'],
      ['.I.........I.', '.............', '~.~~~.~.~~~.~', '.............', '.I..E...E..I.', '.............', '.............'],
      ['.............', '.ii..I.I..ii.', '.............', '...E.....E...', '.............', '.ii..I.I..ii.', '.............'],
      ['.............', '..>>>>.<<<<..', '.............', '....~~~~~....', '.............', '..<<<<.>>>>..', '.............'],
      ['.............', '...I.....I...', '.............', '...i.E.E.i...', '.............', '...I.....I...', '.............'],
      ['.............', '..~~~...~~~..', '..~.......~..', '....EI.IE....', '..~.......~..', '..~~~...~~~..', '.............'],
      ['.I.........I.', '.............', '...I.....I...', '......E......', '...I.....I...', '.............', '.I.........I.'],
    ],
    // The Cryo Vault: ice sheets (#), cryo pods (P), ice blocks (B b), frost vents (F)
    cryo: [
      ['.P.........P.', '...#######...', '.B.#######.b.', '...###F###...', '.b.#######.B.', '...#######...', '.P.........P.'],
      ['.............', '.##.B...B.##.', '.##.......##.', '......F......', '.##.......##.', '.##.b...b.##.', '.............'],
      ['.............', '..P..b.b..P..', '.............', '...B..F..B...', '.............', '..P..b.b..P..', '.............'],
      ['.P.........P.', '..#########..', '..##B###B##..', '..#########..', '..##b###b##..', '..#########..', '.............'],
      ['.B.........B.', '...F.....F...', '..#########..', '..#########..', '..#########..', '...F.....F...', '.b.........b.'],
      ['.............', '.BB...#...BB.', '.....###.....', '..b.#####.b..', '.....###.....', '.BB...#...BB.', '.............'],
      ['.............', '.............', '..P.......P..', '......B......', '..P.......P..', '.............', '.............'],
      ['.###.........', '.###.b...F...', '......###....', '.....#####...', '....###......', '...F...b.###.', '.........###.'],
      ['.P.P.....P.P.', '.............', '.B.........B.', '.....F.F.....', '.B.........B.', '.............', '.P.P.....P.P.'],
      ['.............', '....bB.Bb....', '..##.....##..', '..##..F..##..', '..##.....##..', '....bB.Bb....', '.............'],
    ],
    // The Spore Garden: spore pods (S), snapjaws (J), planters (W w)
    overgrowth: [
      ['..S.......S..', '.Ww.J...J.wW.', '.....S.S.....', '.............', '.....S.S.....', '.Ww.J...J.wW.', '..S.......S..'],
      ['.............', '..WW.....WW..', '....J...J....', '..S.......S..', '....J...J....', '..ww.....ww..', '.............'],
      ['.............', '...S.S.S.S...', '.............', '..W..J.J..W..', '.............', '...S.S.S.S...', '.............'],
      ['.W.........W.', '...S.....S...', '.....W.W.....', '...J.....J...', '.....w.w.....', '...S.....S...', '.w.........w.'],
      ['.............', '.S...W.W...S.', '.....w.w.....', '...J.....J...', '.....w.w.....', '.S...W.W...S.', '.............'],
      ['.............', '.SS.......SS.', '.S.........S.', '......J......', '.S.........S.', '.SS.......SS.', '.............'],
      ['.............', '.WWW.....WWW.', '.............', '..S..J.J..S..', '.............', '.www.....www.', '.............'],
      ['..w.......w..', '.............', '....J...J....', '..W...S...W..', '....J...J....', '.............', '..w.......w..'],
      ['.W.W.....W.W.', '.............', '...S.....S...', '......S......', '...S.....S...', '.............', '.w.w.....w.w.'],
      ['.............', '..W.J...J.W..', '..W.......W..', '.............', '..w.......w..', '..w.J...J.w..', '.............'],
    ],
  };
  // item rooms: four pillars of the theme's cover
  K.PILLAR = { foundry: 'I', cryo: 'B', overgrowth: 'W' };
  // tile glyph -> what to put there (showcase previews, arena rooms, floor rooms)
  K.GLYPH = {
    '~': { tile: 'slag', art: 'obstacle.slag' },
    I: { tile: 'ingot', art: 'obstacle.ingot_stack', state: 'idle' }, i: { tile: 'ingot', art: 'obstacle.ingot_stack', state: 'idle_b', v2: 1 },
    E: { prop: 'eruption', art: 'trap.eruption_grate' },
    '>': { prop: 'conveyor', flow: 'right' }, '<': { prop: 'conveyor', flow: 'left' }, '^': { prop: 'conveyor', flow: 'up' }, v: { prop: 'conveyor', flow: 'down' },
    '#': { paint: 'ice' },
    P: { tile: 'cryopod', art: 'obstacle.cryo_pod' },
    B: { tile: 'iceblock', art: 'obstacle.ice_block', state: 'idle' }, b: { tile: 'iceblock', art: 'obstacle.ice_block', state: 'idle_b', v2: 1 },
    F: { prop: 'frostvent', art: 'trap.frost_vent' },
    S: { tile: 'sporepod', art: 'obstacle.spore_pod' },
    J: { prop: 'snapjaw', art: 'trap.snapjaw' },
    W: { tile: 'planter', art: 'obstacle.planter', state: 'idle' }, w: { tile: 'planter', art: 'obstacle.planter', state: 'idle_b', v2: 1 },
  };
  K.cellsOf = function (id, ch) { const out = []; K.MAPS[id].rows.forEach((row, ty) => [...row].forEach((g, tx) => { if (g === ch) out.push([tx, ty]); })); return out; };
  // joins for runs of the same glyph group
  K.joinOf = function (rows, tx, ty, same) {
    const at = (x, y) => rows[y] && rows[y][x] && same(rows[y][x]);
    return { l: !!at(tx - 1, ty), r: !!at(tx + 1, ty), t: !!at(tx, ty - 1), b: !!at(tx, ty + 1) };
  };
  const CONV = (g) => '<>^v'.includes(g);

  /* ---- a static room preview (showcase cards): floor + walls + every map piece, animated */
  K.drawMapPreview = function (c, id, t, o = {}) {
    const M = K.MAPS[id], th = M.theme, rows = M.rows;
    const seed = o.seed ?? 11, opts = { t, seed, doors: o.doors || { left: 'normal', right: 'normal', top: M.kind === 'boss' ? 'boss' : 'normal' }, doorStates: {}, motes: true };
    R.drawFloor(c, th, opts);
    K.iceSheet(c, K.cellsOf(id, '#'), seed);
    R.drawWallsBack(c, th, opts);
    const flat = [], up = [];
    rows.forEach((row, ty) => [...row].forEach((g, tx) => {
      const G = K.GLYPH[g]; if (!G || G.paint) return;
      const [x, y] = R.tile(tx, ty);
      if (G.prop === 'conveyor') { flat.push(() => ART.draw(c, 'trap.conveyor', ART.makeState(ART.byId['trap.conveyor'], 'idle', t, { flow: G.flow, join: K.joinOf(rows, tx, ty, (q) => q === g) }), x, y)); return; }
      const a = ART.byId[G.art];
      const phase = (tx * 0.37 + ty * 0.61) % 1;
      if (G.prop === 'eruption') {
        const cyc = (t * 0.45 + phase) % 1, st = cyc < 0.55 ? 'idle' : cyc < 0.72 ? 'warn' : cyc < 0.9 ? 'erupt' : 'cool', p0 = st === 'idle' ? 0 : st === 'warn' ? 0.55 : st === 'erupt' ? 0.72 : 0.9;
        const tt = (cyc - p0) / 0.45;
        flat.push(() => ART.draw(c, a, ART.makeState(a, st, st === 'idle' ? t : tt, { part: 'base', time: t }), x, y));
        up.push({ y, fn: () => ART.draw(c, a, ART.makeState(a, st, st === 'idle' ? t : tt, { part: 'column', time: t }), x, y) });
        return;
      }
      if (G.prop === 'frostvent') {
        const cyc = (t * 0.22 + phase) % 1, st = cyc < 0.35 ? 'idle' : cyc < 0.5 ? 'warn' : 'blow', p0 = st === 'idle' ? 0 : st === 'warn' ? 0.35 : 0.5;
        const tt = (cyc - p0) / 0.22;
        flat.push(() => ART.draw(c, a, ART.makeState(a, st, st === 'idle' ? t : tt, { part: 'base', time: t }), x, y));
        up.push({ y: y + 30, fn: () => ART.draw(c, a, ART.makeState(a, st, st === 'idle' ? t : tt, { part: 'cloud', time: t }), x, y) });
        return;
      }
      if (G.prop === 'snapjaw') {
        const cyc = (t * 0.3 + phase) % 1, seq = [['idle', 0.5], ['armed', 0.62], ['snap', 0.68], ['shut', 0.9], ['reopen', 1]];
        let st = 'idle', p0 = 0; for (const [n, e] of seq) { if (cyc < e) { st = n; break; } p0 = e; }
        const tt = (cyc - p0) / 0.3, closedish = st === 'snap' || st === 'shut' || st === 'reopen';
        const fn = () => ART.draw(c, a, ART.makeState(a, st, st === 'idle' ? t : tt, { time: t }), x, y);
        if (closedish) up.push({ y, fn }); else flat.push(fn);
        return;
      }
      if (G.tile === 'slag') { flat.push(() => ART.draw(c, a, ART.makeState(a, 'idle', t, { join: K.joinOf(rows, tx, ty, (q) => q === '~'), time: t, variant: (tx * 7 + ty * 3) % 5 }), x, y)); return; }
      up.push({ y, fn: () => ART.draw(c, a, ART.makeState(a, G.state || 'idle', t, { time: t }), x, y) });
    }));
    flat.forEach((f) => f());
    if (o.actors) o.actors.forEach((ac) => up.push(ac));
    up.sort((a, b) => a.y - b.y).forEach((u) => u.fn());
    R.drawWallsFront(c, th, opts);
    R.drawLighting(c, th, opts);
  };

  K.maps.push(
    { id: 'foundry', art: 'map.foundry', inspiration: 'Hades — Asphodel\'s magma and timed traps; Enter the Gungeon — the Forge\'s conveyors and fire grates.' },
    { id: 'cryo', art: 'map.cryo', inspiration: 'Hades 2 — frozen fields that change how you move; Gungeon — explosive cover you turn against enemies.' },
    { id: 'overgrowth', art: 'map.overgrowth', inspiration: 'Hades — Elysium\'s floor traps; Hades 2 — Erebus\'s poison clouds you can lure foes into.' },
  );
})();
