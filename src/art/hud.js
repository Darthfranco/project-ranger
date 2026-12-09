/* =====================================================================
   HUD — military field-display language: chamfered charcoal panels,
   olive corner ticks, cream text with ink outline (D.label), gold = player
   energy, magenta = enemy. Units are screen units (1 = 1px at 1x).

   ART.HUD (callable from the game / sandbox). (x,y) is TOP-LEFT unless noted.
     drawHearts(c, x, y, hp, maxHp, shields=0, t=0, overcharge=0)
         hp / maxHp / shields in HEARTS (0.5 steps). 6 per row.
     drawCounters(c, x, y, {credits, grenades, keys}, t=0)
     drawActive(c, x, y, charge, max=6, t=0, itemId)
     drawMinimap(c, x, y, rooms, t=0)
         rooms: [{x, y, state:'unvisited'|'visited'|'current', icon:'boss'|'treasure'|'shop'|'secret'}]
     drawBossBar(c, cx, cy, w, frac, lagFrac, t=0, name)   (cx,cy = CENTER)
     drawBanner(c, cx, cy, title, sub, p)                  (CENTER; p 0..1 = in/hold/out)
     drawVersus(c, cx, cy, p, bossId, t)                   (CENTER)
     drawStats(c, x, y, stats, t)   stats: {speed, damage, rate, range, shot, luck}
     drawCrosshair(c, cx, cy, t, fire=0) · drawLogo(c, cx, cy, t)
     heart(c, cx, cy, kind, scale, t)  kind: full|half|empty|shield|shield_half|overcharge
     icon(c, cx, cy, kind, scale)      kind: credit|grenade|keycard
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2;
  const HUD = (ART.HUD = ART.HUD || {});

  const PANEL = { dd: '#121115', d: '#1b1a1f', b: '#27252c', l: '#36333c', ll: '#4a4652' };
  const EMPTY = { d: '#121015', b: '#1f1c23', l: '#2d2933' };
  const withA = (c, a, fn) => { if (a <= 0.003) return; c.save(); c.globalAlpha *= A.clamp(a); fn(); c.restore(); };
  const FONT = (w, s) => `${w} ${s}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
  const pad2 = (n) => String(Math.max(0, n | 0)).padStart(2, '0');

  /* ------------------------------------------------------- PANELS */
  const chamfer = (c, x, y, w, h, k) => D.poly(c, [x + k, y, x + w - k, y, x + w, y + k, x + w, y + h - k, x + w - k, y + h, x + k, y + h, x, y + h - k, x, y + k]);
  function panel(c, x, y, w, h, o = {}) {
    const k = o.k ?? 6;
    withA(c, o.alpha ?? 1, () => {
      D.solid(c, (c) => chamfer(c, x, y, w, h, k), o.ramp || PANEL, { k: 2, h: 1, lw: o.lw ?? 2.2 });
      D.stroke(c, (c) => chamfer(c, x + 3.2, y + 3.2, w - 6.4, h - 6.4, Math.max(1, k - 2.2)), o.line || 'rgba(143,152,85,0.42)', 1);
      if (o.ticks !== false) {
        const col = (o.accent || P.olive).l;
        D.line(c, x + 2.6, y + k + 2.4, x + k + 2.4, y + 2.6, col, 2.4);
        D.line(c, x + w - 2.6, y + h - k - 2.4, x + w - k - 2.4, y + h - 2.6, col, 2.4);
      }
    });
  }
  HUD.panel = panel;

  /* ------------------------------------------------------- HEARTS */
  const heartPath = (c, x = 0, y = 0, s = 1) => {
    const X = (v) => x + v * s, Y = (v) => y + v * s;
    c.moveTo(X(0), Y(8.2));
    c.bezierCurveTo(X(-3.6), Y(5.4), X(-10.4), Y(1.2), X(-10.4), Y(-3.6));
    c.bezierCurveTo(X(-10.4), Y(-7.9), X(-7.3), Y(-10.3), X(-4.6), Y(-10.3));
    c.bezierCurveTo(X(-2.4), Y(-10.3), X(-0.8), Y(-8.9), X(0), Y(-7.2));
    c.bezierCurveTo(X(0.8), Y(-8.9), X(2.4), Y(-10.3), X(4.6), Y(-10.3));
    c.bezierCurveTo(X(7.3), Y(-10.3), X(10.4), Y(-7.9), X(10.4), Y(-3.6));
    c.bezierCurveTo(X(10.4), Y(1.2), X(3.6), Y(5.4), X(0), Y(8.2));
    c.closePath();
  };
  const shieldPath = (c, x = 0, y = 0, s = 1) => D.rpoly(c, [x - 9.4 * s, y - 9.6 * s, x + 9.4 * s, y - 9.6 * s, x + 9.4 * s, y + 0.6 * s, x, y + 9.6 * s, x - 9.4 * s, y + 0.6 * s], [3 * s, 3 * s, 3.4 * s, 2.2 * s, 3.4 * s]);

  function heartGlint(c, x, y, s) { D.glint(c, x - 5.2 * s, y - 5.2 * s, 2.6 * s, 1.4 * s, -0.75, 'rgba(255,255,255,0.75)'); c.beginPath(); D.circ(c, x - 1.6 * s, y - 7.4 * s, 0.8 * s); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); }
  function emptyShape(c, path, x, y, s) {
    D.solid(c, (c) => path(c, x, y, s), EMPTY, { k: 1.6 * s, h: 0, lw: 2.2 });
    D.stroke(c, (c) => path(c, x, y + 0.6 * s, s * 0.74), 'rgba(255,255,255,0.07)', 1.2);
  }
  function halfFill(c, path, x, y, s, ramp, decal) {
    emptyShape(c, path, x, y, s);
    D.clipTo(c, (c) => c.rect(x - 20 * s, y - 20 * s, 20 * s, 40 * s), () => D.solid(c, (c) => path(c, x, y, s), ramp, { k: 1.8 * s, h: 0.9 * s, lw: 0, decal }));
    c.beginPath(); path(c, x, y, s); D.ink(c, 2.2);
    D.line(c, x, y - 8 * s, x, y + 8.6 * s, 'rgba(18,18,20,0.55)', 1.1);
  }
  HUD.heart = function (c, x, y, kind = 'full', s = 1, t = 0) {
    const shieldDecal = (c) => { c.strokeStyle = P.shield.ll; c.lineWidth = 1.9 * s; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 4.6 * s, y - 4.2 * s); c.lineTo(x - 1.6 * s, y - 0.8 * s); c.lineTo(x + 1.6 * s, y - 0.8 * s); c.lineTo(x + 4.6 * s, y - 4.2 * s); c.stroke(); };
    switch (kind) {
      case 'empty': return emptyShape(c, heartPath, x, y, s);
      case 'half': halfFill(c, heartPath, x, y, s, P.health); heartGlint(c, x, y, s); return;
      case 'shield': D.solid(c, (c) => shieldPath(c, x, y, s), P.shield, { k: 1.8 * s, h: 0.9 * s, decal: shieldDecal }); D.glint(c, x - 5 * s, y - 5.6 * s, 2.2 * s, 1.1 * s, -0.5, 'rgba(255,255,255,0.7)'); return;
      case 'shield_half': halfFill(c, shieldPath, x, y, s, P.shield, shieldDecal); return;
      case 'overcharge': {
        D.glow(c, x, y, 18 * s, P.heroShot.rgb, 0.55 + 0.25 * Math.sin(t * TAU));
        D.solid(c, (c) => heartPath(c, x, y, s), P.credit, { k: 1.8 * s, h: 1 * s,
          decal: (c) => { c.fillStyle = P.cream.l; D.poly(c, [x + 1.2 * s, y - 7.4 * s, x - 3.6 * s, y + 0.4 * s, x - 0.2 * s, y + 0.4 * s, x - 1.4 * s, y + 5.8 * s, x + 3.8 * s, y - 2.2 * s, x + 0.4 * s, y - 2.2 * s]); c.fill(); } });
        heartGlint(c, x, y, s); return;
      }
      case 'low': {
        const b = Math.pow(Math.max(0, Math.sin(t * TAU)), 6);
        D.glow(c, x, y, 20 * s, P.alarm.rgb, 0.35 + 0.65 * b);
        const k = s * (1 + 0.14 * b);
        D.solid(c, (c) => heartPath(c, x, y, k), D.tintRamp(P.health, '#ffffff', 0.25 * b), { k: 1.8 * k, h: 0.9 * k });
        heartGlint(c, x, y, k); return;
      }
      default: D.solid(c, (c) => heartPath(c, x, y, s), P.health, { k: 1.8 * s, h: 0.9 * s }); heartGlint(c, x, y, s);
    }
  };

  // BROKER's hull cells: hex credits instead of hearts
  const hexPath = (c, x = 0, y = 0, s = 1) => { const pts = []; for (let i = 0; i < 6; i++) { const a = PI / 6 + (i * TAU) / 6; pts.push(x + Math.cos(a) * 10 * s, y + Math.sin(a) * 10 * s); } D.rpoly(c, pts, 2 * s); };
  const coinDecal = (x, y, s) => (c) => { c.lineWidth = 1.4 * s; c.strokeStyle = P.credit.d; c.beginPath(); hexPath(c, x, y, s * 0.62); c.stroke(); c.fillStyle = P.credit.ll; D.poly(c, [x, y - 3.4 * s, x + 2.7 * s, y, x, y + 3.4 * s, x - 2.7 * s, y]); c.fill(); };
  HUD.coinCell = function (c, x, y, kind = 'full', s = 1) {
    if (kind === 'empty') return emptyShape(c, hexPath, x, y, s);
    if (kind === 'half') { halfFill(c, hexPath, x, y, s, P.credit, coinDecal(x, y, s)); return; }
    D.solid(c, (c) => hexPath(c, x, y, s), P.credit, { k: 1.8 * s, h: 0.9 * s, decal: coinDecal(x, y, s) });
    D.glint(c, x - 4.6 * s, y - 5 * s, 2 * s, 1 * s, -0.6);
  };
  HUD.drawHearts = function (c, x, y, hp, maxHp, shields = 0, t = 0, overcharge = 0, style = 'hearts', per = 6) {
    if (style === 'holo') { // PHANTOM: no hearts at all — one hit and it's over
      const cx = x + 11, cy = y + 11, f = 0.75 + 0.25 * Math.sin(t * 5);
      D.glow(c, cx, cy, 18, P.plasma.rgb, 0.35 * f);
      c.save(); c.setLineDash([3, 2.4]); c.beginPath(); heartPath(c, cx, cy, 1); c.lineWidth = 2; c.strokeStyle = `rgba(120,230,255,${0.85 * f})`; c.stroke(); c.restore();
      D.line(c, cx - 9, cy + 8, cx + 9, cy - 8, `rgba(120,230,255,${0.9 * f})`, 2);
      c.save(); c.font = FONT(800, D.fs(11, c)); c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = P.ink; c.strokeText('NO VITALS', x + 28, cy); c.fillStyle = '#9fe8ff'; c.fillText('NO VITALS', x + 28, cy); c.restore();
      return;
    }
    if (style === 'coins') {
      const n = Math.ceil(maxHp);
      for (let i = 0; i < n; i++) HUD.coinCell(c, x + 11 + (i % per) * 24.5, y + 11 + Math.floor(i / per) * 23, hp >= i + 1 ? 'full' : hp >= i + 0.5 ? 'half' : 'empty', 1);
      for (let i = 0; i < Math.ceil(shields); i++) { const j = n + i; HUD.heart(c, x + 11 + (j % per) * 24.5, y + 11 + Math.floor(j / per) * 23, shields >= i + 1 ? 'shield' : 'shield_half', 1, t); }
      return;
    }
    const list = [];
    const cont = Math.ceil(maxHp);
    for (let i = 0; i < cont; i++) list.push(hp >= i + 1 ? 'full' : hp >= i + 0.5 ? 'half' : 'empty');
    for (let i = 0; i < Math.ceil(shields); i++) list.push(shields >= i + 1 ? 'shield' : 'shield_half');
    for (let i = 0; i < overcharge; i++) list.push('overcharge');
    const critical = hp <= 1 && shields <= 0;
    let last = -1; list.forEach((k, i) => { if (k === 'full' || k === 'half') last = i; });
    list.forEach((k, i) => {
      const cx = x + 11 + (i % per) * 24.5, cy = y + 11 + Math.floor(i / per) * 23;
      if (critical && i === last && k === 'full') HUD.heart(c, cx, cy, 'low', 1, t);
      else {
        if (critical && i === last) D.glow(c, cx, cy, 18, P.alarm.rgb, 0.4 + 0.4 * Math.pow(Math.max(0, Math.sin(t * TAU)), 6));
        HUD.heart(c, cx, cy, k, 1, t);
      }
    });
  };

  /* -------------------------------------------------- CONSUMABLES */
  HUD.icon = function (c, x, y, kind, s = 1) {
    if (kind === 'credit') {
      const hex = (c, r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = PI / 6 + (i * TAU) / 6; pts.push(x + Math.cos(a) * r * s, y + Math.sin(a) * r * s); } D.rpoly(c, pts, 1.4 * s); };
      D.solid(c, (c) => hex(c, 7.6), P.credit, { k: 1.8 * s, h: 1 * s,
        decal: (c) => { c.lineWidth = 1.3 * s; c.strokeStyle = P.credit.d; c.beginPath(); hex(c, 4.8); c.stroke(); c.fillStyle = P.credit.ll; D.poly(c, [x, y - 2.6 * s, x + 2.1 * s, y, x, y + 2.6 * s, x - 2.1 * s, y]); c.fill(); } });
      D.glint(c, x - 3.6 * s, y - 4 * s, 1.6 * s, 0.8 * s, -0.6);
    } else if (kind === 'grenade') {
      D.solid(c, (c) => D.rr(c, x - 2.4 * s, y - 9.6 * s, 4.8 * s, 4 * s, 1 * s), P.charcoal, { k: 0.8, h: 0, lw: 1.7 });
      D.stroke(c, (c) => D.ell(c, x + 3.4 * s, y - 8.6 * s, 2 * s, 2 * s), P.ink, 2.4);
      D.stroke(c, (c) => D.ell(c, x + 3.4 * s, y - 8.6 * s, 2 * s, 2 * s), P.steel.ll, 1.1);
      D.solid(c, (c) => D.circ(c, x, y + 0.6 * s, 6.6 * s), P.olive, { k: 1.8 * s, h: 0.9 * s,
        decal: (c) => { c.fillStyle = P.cream.b; D.rr(c, x - 7 * s, y - 0.4 * s, 14 * s, 2.2 * s, 0.6 * s); c.fill(); c.fillStyle = P.olive.d; D.rr(c, x - 0.6 * s, y - 6 * s, 1.2 * s, 5 * s, 0.6); c.fill(); } });
      D.glow(c, x + 3.6 * s, y + 4 * s, 5 * s, P.alarm.rgb, 0.8);
      c.beginPath(); D.circ(c, x + 3.6 * s, y + 4 * s, 1.1 * s); c.fillStyle = P.alarm.l; c.fill();
      D.glint(c, x - 3 * s, y - 2.6 * s, 1.6 * s, 0.9 * s, -0.6);
    } else if (kind === 'keycard') {
      c.save(); c.translate(x, y); c.rotate(-0.32);
      D.solid(c, (c) => D.rr(c, -8.6 * s, -5.8 * s, 17.2 * s, 11.6 * s, 2.2 * s), P.teal, { k: 1.6 * s, h: 0.9 * s,
        decal: (c) => {
          c.fillStyle = P.cream.b; D.rr(c, -8.6 * s, -5.8 * s, 17.2 * s, 3.2 * s, 0); c.fill();
          c.fillStyle = P.credit.b; D.rr(c, -6 * s, -0.8 * s, 4.6 * s, 3.8 * s, 0.8 * s); c.fill();
          c.strokeStyle = P.credit.d; c.lineWidth = 0.7 * s; c.beginPath(); c.moveTo(-6 * s, 1.1 * s); c.lineTo(-1.4 * s, 1.1 * s); c.moveTo(-3.7 * s, -0.8 * s); c.lineTo(-3.7 * s, 3 * s); c.stroke();
          c.fillStyle = P.teal.ll; D.rr(c, 0.8 * s, 0 * s, 5.6 * s, 1.1 * s, 0.5); c.fill(); D.rr(c, 0.8 * s, 2 * s, 3.8 * s, 1.1 * s, 0.5); c.fill();
        } });
      c.beginPath(); D.circ(c, 6.2 * s, -1.2 * s, 0.01); c.restore();
    }
  };

  HUD.drawCounters = function (c, x, y, v = {}, t = 0, pop = null) {
    const rows = [['credit', v.credits ?? 0], ['grenade', v.grenades ?? 0], ['keycard', v.keys ?? 0]];
    rows.forEach(([k, n], i) => {
      const cy = y + 10 + i * 21;
      HUD.icon(c, x + 10, cy, k, 0.95);
      const bump = pop && pop.kind === k ? 1 + 0.35 * A.bump(A.clamp(pop.p)) : 1;
      c.save(); c.translate(x + 23, cy + 1); c.scale(bump, bump);
      if (typeof n === 'string') D.label(c, n, 1, n === '∞' ? -0.5 : 0, n === '∞' ? 17 : 13, P.gold.l, 'left'); // ∞ = an endless supply
      else D.label(c, pad2(n), 0, 0, 13, bump > 1.02 ? P.heroShot.b : P.cream.b, 'left');
      c.restore();
    });
  };

  /* ---------------------------------------------- ACTIVE + CHARGE */
  HUD.drawActive = function (c, x, y, charge = 0, max = 6, t = 0, itemId) {
    const full = charge >= max, pulse = full ? 0.5 + 0.5 * Math.sin(t * TAU * 1.5) : 0;
    if (full) D.glow(c, x + 20, y + 20, 38, P.heroShot.rgb, 0.35 + 0.3 * pulse);
    panel(c, x, y, 40, 40, { k: 7, accent: full ? P.gold : P.olive, line: full ? `rgba(255,197,61,${0.5 + 0.4 * pulse})` : undefined });
    const it = itemId && ART.byId[itemId];
    if (it) { const st = Object.keys(it.states)[0]; ART.draw(c, it, ART.makeState(it, st, t), x + 20, y + 20, 0.44); }
    else {
      D.solid(c, (c) => D.rr(c, x + 11, y + 10, 18, 20, 3), P.charcoal, { k: 1.4, decal: (c) => { c.fillStyle = full ? P.gold.l : P.gold.d; D.rr(c, x + 14, y + 13, 12, 7, 1.5); c.fill(); } });
      D.vents(c, x + 20, y + 25, 3, 1.4, 3, 1.8, P.ink);
    }
    // charge bar
    const bx = x + 44, by = y, bw = 10, bh = 40;
    D.solid(c, (c) => D.rr(c, bx, by, bw, bh, 3), PANEL, { k: 1.4, h: 0.6, lw: 2 });
    const segH = (bh - 6 - (max - 1) * 1.4) / max;
    for (let i = 0; i < max; i++) {
      const sy = by + bh - 3 - (i + 1) * segH - i * 1.4;
      const on = i < charge;
      c.beginPath(); D.rr(c, bx + 2.4, sy, bw - 4.8, segH, 1.2);
      c.fillStyle = on ? (full ? D.mix(P.heroShot.b, '#ffffff', 0.25 * pulse) : P.heroShot.b) : '#17151a'; c.fill();
      if (on) { c.beginPath(); D.rr(c, bx + 2.4, sy, (bw - 4.8) * 0.4, segH, 1); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(); }
    }
    if (full) {
      const sw = (t * 0.8) % 1;
      D.clipTo(c, (c) => D.rr(c, bx + 2.4, by + 3, bw - 4.8, bh - 6, 1.2), (c) => { const sy = by + bh - sw * (bh + 10); const g = c.createLinearGradient(0, sy - 6, 0, sy + 6); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(bx, sy - 6, bw, 12); });
    }
  };

  /* ------------------------------------------------------- MINIMAP */
  function mapIcon(c, x, y, kind) {
    if (kind === 'boss') {
      D.solid(c, (c) => { D.rpoly(c, [x - 4, y - 3.6, x + 4, y - 3.6, x + 4.4, y + 1, x + 1.6, y + 4, x - 1.6, y + 4, x - 4.4, y + 1], 1.6); }, { d: P.enemyShot.d, b: P.enemyShot.b, l: '#ff8fc4' }, { k: 0.8, h: 0, lw: 1.3 });
      D.line(c, x - 3.4, y - 3.4, x - 5.4, y - 6, P.ink, 1.5); D.line(c, x + 3.4, y - 3.4, x + 5.4, y - 6, P.ink, 1.5);
      c.beginPath(); D.ell(c, x - 1.7, y, 1.1, 1.3); D.ell(c, x + 1.7, y, 1.1, 1.3); c.fillStyle = P.acid.b; c.fill();
    } else if (kind === 'treasure') {
      D.solid(c, (c) => D.rr(c, x - 4.6, y - 3.6, 9.2, 7.4, 1.2), P.credit, { k: 0.8, h: 0, lw: 1.3, decal: (c) => { c.fillStyle = P.credit.d; c.fillRect(x - 4.6, y - 0.8, 9.2, 1.1); } });
      c.beginPath(); D.circ(c, x, y + 0.6, 0.9); c.fillStyle = P.ink; c.fill();
    } else if (kind === 'shop') HUD.icon(c, x, y, 'credit', 0.6);
    else if (kind === 'secret') D.label(c, '?', x, y + 0.4, 9, P.cream.l, 'center', true);
  }
  HUD.drawMinimap = function (c, x, y, rooms = [], t = 0) {
    if (!rooms.length) return;
    const cw = 15, ch = 11, g = 2.4;
    const minX = Math.min(...rooms.map((r) => r.x)), minY = Math.min(...rooms.map((r) => r.y));
    const maxX = Math.max(...rooms.map((r) => r.x)), maxY = Math.max(...rooms.map((r) => r.y));
    const W = (maxX - minX + 1) * (cw + g) - g + 14, Hh = (maxY - minY + 1) * (ch + g) - g + 14;
    panel(c, x, y, W, Hh, { alpha: 0.92, k: 5 });
    rooms.forEach((r) => {
      const rx = x + 7 + (r.x - minX) * (cw + g), ry = y + 7 + (r.y - minY) * (ch + g);
      const cur = r.state === 'current', vis = r.state === 'visited';
      const fill = cur ? D.mix(P.cream.b, '#ffffff', 0.25 * (0.5 + 0.5 * Math.sin(t * TAU))) : vis ? P.teal.d : '#3a3740';
      c.beginPath(); D.rr(c, rx, ry, cw, ch, 2); c.fillStyle = fill; c.fill();
      if (vis) { c.beginPath(); D.rr(c, rx, ry, cw, 2.4, [2, 2, 0, 0]); c.fillStyle = P.teal.b; c.fill(); }
      c.beginPath(); D.rr(c, rx, ry, cw, ch, 2); c.lineWidth = 1.4; c.strokeStyle = P.ink; c.stroke();
      if (r.icon) mapIcon(c, rx + cw / 2, ry + ch / 2, r.icon);
    });
  };

  /* ------------------------------------------------------ BOSS BAR */
  HUD.drawBossBar = function (c, cx, cy, w = 220, frac = 1, lag = frac, t = 0, name, elite = false) {
    const x0 = cx - w / 2 + 10, x1 = cx + w / 2, h = 16;
    panel(c, x0, cy - h / 2, x1 - x0, h, { k: 5, ticks: false, accent: P.flesh, line: 'rgba(222,74,126,0.35)' });
    const ix = x0 + 6, iw = x1 - x0 - 10, iy = cy - h / 2 + 4, ih = h - 8;
    c.beginPath(); D.rr(c, ix, iy, iw, ih, 2); c.fillStyle = '#141216'; c.fill();
    if (lag > frac) { c.beginPath(); D.rr(c, ix + iw * frac, iy, iw * (lag - frac), ih, 1.5); c.fillStyle = P.cream.b; c.fill(); }
    if (frac > 0) {
      const g = c.createLinearGradient(0, iy, 0, iy + ih);
      g.addColorStop(0, '#ff7ab8'); g.addColorStop(0.45, P.enemyShot.b); g.addColorStop(1, P.enemyShot.d);
      c.beginPath(); D.rr(c, ix, iy, iw * frac, ih, 1.5); c.fillStyle = g; c.fill();
      c.beginPath(); D.rr(c, ix + 1, iy + 1, Math.max(0, iw * frac - 2), 1.6, 0.8); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill();
    }
    for (let i = 1; i < 10; i++) D.line(c, ix + (iw * i) / 10, iy + 1, ix + (iw * i) / 10, iy + ih - 1, 'rgba(18,18,20,0.45)', 1);
    // boss badge
    const bx = x0 - 2, by = cy;
    D.solid(c, (c) => D.circ(c, bx, by, 12), PANEL, { k: 1.6, h: 0.8 });
    D.stroke(c, (c) => D.circ(c, bx, by, 9.2), P.enemyShot.b, 1.4);
    c.save(); c.translate(bx, by + 0.6); c.scale(1.3, 1.3); mapIcon(c, 0, 0, 'boss'); c.restore();
    if (name) D.label(c, name.toUpperCase(), x0 + 12, cy - h / 2 - 8, 10, elite ? P.gold.l : P.cream.b, 'left');
    if (elite) { // gold stars on the badge
      D.glow(c, bx, by, 18, P.heroShot.rgb, 0.35 + 0.15 * Math.sin(t * 4));
      D.stroke(c, (c) => D.circ(c, bx, by, 12.5), P.gold.l, 1.6);
      for (const k of [-1, 1]) D.star(c, bx + k * 9, by - 11, 3.2, P.gold.l, 5, 0.45);
    }
  };

  /* -------------------------------------------------------- BANNER */
  HUD.drawBanner = function (c, cx, cy, title = 'ITEM', sub = '', p = 0.5) {
    const inn = A.easeOutBack(A.seg(p, 0, 0.16), 1.4), out = A.easeIn(A.seg(p, 0.84, 1));
    const a = A.seg(p, 0, 0.06) * (1 - out);
    c.save(); c.font = FONT(900, D.fs(20, c)); c.letterSpacing = '1px';
    const tw = c.measureText(title.toUpperCase()).width; c.font = FONT(800, D.fs(10.5, c)); const sw = sub ? c.measureText(sub).width : 0; c.restore();
    const big = D.fs(10.5, c) > 12, W = Math.max(240, tw + 96, sw + 72), Hh = big ? 62 : 54;
    const dx = (1 - inn) * -280 + out * 280;
    withA(c, a, () => {
      c.save(); c.translate(cx + dx, cy);
      const x = -W / 2, y = -Hh / 2;
      panel(c, x, y, W, Hh, { k: 9 });
      // hazard-stripe end caps
      D.clipTo(c, (c) => chamfer(c, x, y, W, Hh, 9), (c) => {
        [x, x + W - 20].forEach((sx) => D.clipTo(c, (c) => c.rect(sx, y, 20, Hh), (c) => {
          c.fillStyle = P.olive.b; c.fillRect(sx, y, 20, Hh);
          c.fillStyle = P.cream.b;
          for (let i = -6; i < 4; i++) { c.beginPath(); c.moveTo(sx + i * 9, y + Hh); c.lineTo(sx + i * 9 + 4.5, y + Hh); c.lineTo(sx + i * 9 + 4.5 + Hh * 0.55, y); c.lineTo(sx + i * 9 + Hh * 0.55, y); c.closePath(); c.fill(); }
        }));
      });
      D.line(c, x + 20, y + 1, x + 20, y + Hh - 1, P.ink, 2); D.line(c, x + W - 20, y + 1, x + W - 20, y + Hh - 1, P.ink, 2);
      c.beginPath(); chamfer(c, x, y, W, Hh, 9); D.ink(c, 2.4);
      D.line(c, x + 30, y + Hh - 7, x + W - 30, y + Hh - 7, 'rgba(255,197,61,0.35)', 1);
      c.save(); c.letterSpacing = '1px'; D.label(c, title.toUpperCase(), 0, big ? -9 : -6, 19, P.cream.l); c.restore();
      if (sub) D.label(c, sub, 0, big ? 15 : 13, 10.5, P.gold.l);
      c.restore();
    });
  };

  /* ------------------------------------------------------- VERSUS */
  const BOSS_IDS = ['boss.gorger', 'boss.hive_matriarch', 'boss.segmentor', 'boss.overseer', 'boss.warden', 'boss.brood_queen'];
  HUD.drawVersus = function (c, cx, cy, p = 1, bossId, t = 0, o = {}) {
    const W = 440, Hh = 176, x = cx - W / 2, y = cy - Hh / 2;
    const id = bossId || BOSS_IDS.find((b) => ART.byId[b]);
    const boss = id && ART.byId[id];
    const name = (o.name || (boss ? boss.name : 'Unknown Hostile')).toUpperCase();
    const slide = A.easeOutBack(A.seg(p, 0, 0.26), 1.2), vs = A.seg(p, 0.24, 0.4), plate = A.easeOutBack(A.seg(p, 0.36, 0.56), 1.3);
    const card = (c) => chamfer(c, x, y, W, Hh, 12);
    D.solid(c, card, PANEL, { k: 2.4, h: 1.2, lw: 2.6 });
    D.clipTo(c, card, (c) => {
      // hero side
      c.save(); c.translate((1 - slide) * -W * 0.6, 0);
      c.beginPath(); c.moveTo(x - 20, y); c.lineTo(cx + 12, y); c.lineTo(cx - 34, y + Hh); c.lineTo(x - 20, y + Hh); c.closePath();
      const gh = c.createLinearGradient(x, 0, cx, 0); gh.addColorStop(0, P.olive.d); gh.addColorStop(1, P.olive.b); c.fillStyle = gh; c.fill();
      c.fillStyle = 'rgba(242,220,178,0.18)'; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(x + 30 + i * 16, y + Hh); c.lineTo(x + 40 + i * 16, y + Hh); c.lineTo(x + 100 + i * 16, y); c.lineTo(x + 90 + i * 16, y); c.closePath(); c.fill(); }
      if (ART.HERO) { c.save(); c.translate(x + 110, cy - 6); c.scale(2.7, 2.7); ART.HERO.helmet(c, ART.HERO.SKIN({}), 'right', vs > 0.5 ? 'angry' : 'focus', {}); c.restore(); }
      c.restore();
      // boss side
      c.save(); c.translate((1 - slide) * W * 0.6, 0);
      c.beginPath(); c.moveTo(cx + 12, y); c.lineTo(x + W + 20, y); c.lineTo(x + W + 20, y + Hh); c.lineTo(cx - 34, y + Hh); c.closePath();
      const gb = c.createLinearGradient(cx, 0, x + W, 0); gb.addColorStop(0, P.flesh.d); gb.addColorStop(1, P.hive.d); c.fillStyle = gb; c.fill();
      D.glow(c, x + W - 110, cy, 90, o.elite ? P.heroShot.rgb : P.enemyShot.rgb, o.elite ? 0.45 : 0.35);
      if (boss) {
        const [bx0, by0, bx1, by1] = boss.box, sc = Math.min(200 / (bx1 - bx0), 160 / (by1 - by0), 1.8);
        const st = Object.keys(boss.states)[0];
        ART.draw(c, boss, ART.makeState(boss, st, t), x + W - 110 - ((bx0 + bx1) / 2) * sc, cy + 6 - ((by0 + by1) / 2) * sc, sc);
      } else {
        D.solid(c, (c) => D.radialBlob(c, x + W - 110, cy + 4, 52, 46, 9, (i) => 0.85 + A.hash(i) * 0.25), P.chitin, { k: 4, h: 2 });
        [-16, 16].forEach((ex) => { D.glow(c, x + W - 110 + ex, cy - 4, 16, P.acid.rgb, 1); c.beginPath(); D.ell(c, x + W - 110 + ex, cy - 4, 6, 8, ex > 0 ? -0.35 : 0.35); c.fillStyle = P.acid.b; c.fill(); D.ink(c, 2); });
      }
      c.restore();
      // divider slash
      c.beginPath(); c.moveTo(cx + 12, y); c.lineTo(cx - 34, y + Hh); c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 2; c.strokeStyle = P.cream.b; c.stroke();
      // warning strip
      withA(c, A.seg(p, 0.1, 0.25), () => {
        c.fillStyle = 'rgba(18,18,20,0.75)'; c.fillRect(x, y, W, 17);
        D.label(c, '▲ HOSTILE SIGNATURE ▲', cx + 60, y + 9, 9, Math.floor(t * 4) % 2 ? P.alarm.l : P.alarm.b);
        D.label(c, 'RANGER', x + 70, y + 9, 10, P.cream.b);
      });
    });
    c.beginPath(); card(c); D.ink(c, 2.6);
    // name plate
    if (plate > 0) {
      c.save(); c.translate(x + W - 110, y + Hh - 22 + (1 - plate) * 40);
      c.save(); c.font = FONT(900, D.fs(15, c)); const nw = c.measureText(name).width; c.restore();
      const pw = nw + 30;
      withA(c, A.clamp(plate), () => {
        panel(c, -pw / 2, -13, pw, 26, { k: 6, accent: o.elite ? P.gold : P.flesh, line: o.elite ? 'rgba(255,211,90,0.8)' : undefined });
        D.label(c, name, 0, 0.5, 14, o.elite ? P.gold.l : P.cream.l);
        if (o.elite) { D.star(c, -pw / 2 - 2, -12, 5, P.gold.l, 5, 0.45); D.star(c, pw / 2 + 2, -12, 5, P.gold.l, 5, 0.45); }
      });
      c.restore();
    }
    // VS slam
    if (vs > 0) {
      const k = vs < 1 ? 1 + 1.6 * (1 - A.easeOut(vs)) : 1 + 0.03 * Math.sin(t * 8);
      if (vs < 0.5) D.glow(c, cx - 11, cy, 80 * (1 - vs * 2), '255,240,200', 1 - vs * 2);
      withA(c, A.clamp(vs * 3), () => {
        c.save(); c.translate(cx - 11, cy); c.scale(k, k); c.rotate(-0.12);
        c.font = FONT(900, 44); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineJoin = 'round'; c.lineWidth = 11; c.strokeStyle = P.ink; c.strokeText('VS', 0, 3); c.fillStyle = P.ink; c.fillText('VS', 0, 5);
        c.strokeText('VS', 0, 0);
        const g = c.createLinearGradient(0, -18, 0, 18); g.addColorStop(0, P.gold.ll); g.addColorStop(0.5, P.gold.l); g.addColorStop(0.52, P.gold.b); g.addColorStop(1, P.gold.d);
        c.fillStyle = g; c.fillText('VS', 0, 0);
        c.restore();
      });
    }
  };

  /* --------------------------------------------------------- STATS */
  function statIcon(c, x, y, k) {
    const ink = (lw = 1.4) => D.ink(c, lw);
    if (k === 'speed') {
      [[-3.4, P.teal.l], [1.6, P.cream.b]].forEach(([dx, col]) => { c.beginPath(); D.poly(c, [x + dx - 2.6, y - 5, x + dx + 2.4, y, x + dx - 2.6, y + 5, x + dx - 0.2, y]); c.fillStyle = col; c.fill(); ink(); });
    } else if (k === 'damage') {
      c.save(); c.translate(x, y); c.rotate(-PI / 4);
      D.solid(c, (c) => { c.moveTo(-6, -2.6); c.lineTo(1.5, -2.6); c.quadraticCurveTo(6.5, -2.2, 7, 0); c.quadraticCurveTo(6.5, 2.2, 1.5, 2.6); c.lineTo(-6, 2.6); c.closePath(); }, P.credit, { k: 0.9, h: 0.5, lw: 1.4, decal: (c) => { c.fillStyle = P.credit.d; c.fillRect(-1.4, -3, 1, 6); } });
      c.restore();
    } else if (k === 'rate') {
      [-4, 0, 4].forEach((dx, i) => D.solid(c, (c) => { c.moveTo(x + dx - 1.7, y + 5); c.lineTo(x + dx - 1.7, y - 1.6); c.quadraticCurveTo(x + dx, y - 6.4, x + dx + 1.7, y - 1.6); c.lineTo(x + dx + 1.7, y + 5); c.closePath(); }, i === 1 ? P.gold : P.credit, { k: 0.6, h: 0, lw: 1.3 }));
    } else if (k === 'range') {
      D.stroke(c, (c) => D.circ(c, x, y, 5), P.ink, 3.2); D.stroke(c, (c) => D.circ(c, x, y, 5), P.cream.b, 1.6);
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => { D.line(c, x + dx * 3, y + dy * 3, x + dx * 7.6, y + dy * 7.6, P.ink, 3); D.line(c, x + dx * 3, y + dy * 3, x + dx * 7.6, y + dy * 7.6, P.cream.b, 1.4); });
      c.beginPath(); D.circ(c, x, y, 1.3); c.fillStyle = P.alarm.l; c.fill();
    } else if (k === 'shot') {
      [-3.4, 0, 3.4].forEach((dy, i) => D.line(c, x - 7 + Math.abs(dy) * 0.4, y + dy, x - 2.4, y + dy, i === 1 ? P.teal.ll : P.teal.l, 1.4));
      c.beginPath(); D.poly(c, [x - 2.4, y - 4.6, x + 6.4, y, x - 2.4, y + 4.6]); c.fillStyle = P.teal.ll; c.fill(); ink();
    } else if (k === 'luck') {
      c.save(); c.translate(x, y); c.rotate(0.22);
      D.solid(c, (c) => D.rr(c, -5.4, -5.4, 10.8, 10.8, 2.4), P.cream, { k: 1.1, h: 0.6, lw: 1.5 });
      c.fillStyle = P.ink; [[-2.4, -2.4], [2.4, -2.4], [0, 0], [-2.4, 2.4], [2.4, 2.4]].forEach(([px, py]) => { c.beginPath(); D.circ(c, px, py, 1); c.fill(); });
      c.restore();
    }
  }
  HUD.statIcon = (c, x, y, k) => statIcon(c, x, y, k); // touch.js lays the stats out as a grid beside the game
  HUD.drawStats = function (c, x, y, st = {}, t = 0) {
    const rows = [['speed', st.speed ?? 1.0], ['damage', st.damage ?? 3.5], ['rate', st.rate ?? 2.73], ['range', st.range ?? 6.5], ['shot', st.shot ?? 1.0], ['luck', st.luck ?? 0]];
    panel(c, x, y, 82, 116, { alpha: 0.92, k: 6 });
    rows.forEach(([k, v], i) => {
      const cy = y + 14 + i * 17.6;
      statIcon(c, x + 15, cy, k);
      D.label(c, Number(v).toFixed(2), x + 29, cy + 0.5, 11, P.cream.b, 'left');
    });
  };

  /* ----------------------------------------------------- CROSSHAIR */
  HUD.drawCrosshair = function (c, cx, cy, t = 0, fire = 0) {
    const d = 6.5 + 4 * fire, L = 5.5;
    c.save(); c.translate(cx, cy); c.rotate(t * 0.6);
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + PI / 4, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
      // corner bracket: short arms either side of the diagonal
      c.moveTo(ca * d + px * L * 0.7, sa * d + py * L * 0.7); c.lineTo(ca * d, sa * d); c.lineTo(ca * d - px * L * 0.7, sa * d - py * L * 0.7);
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = 4.6; c.strokeStyle = P.ink; c.stroke();
    c.lineWidth = 2.1; c.strokeStyle = fire > 0.05 ? P.heroShot.core : P.heroShot.b; c.stroke();
    c.restore();
    c.beginPath(); D.circ(c, cx, cy, 1.9); c.fillStyle = P.cream.l; c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.ink; c.stroke();
  };

  /* ---------------------------------------------------------- LOGO */
  HUD.drawLogo = function (c, cx, cy, t = 0) {
    const bob = Math.sin(t * TAU / 2.4) * 1.2;
    // emblem: helmet + pauldron stripes
    if (ART.HERO) {
      const bt = t % 2.4;
      c.save(); c.translate(cx - 128, cy + 2 + bob * 0.6); c.scale(1.45, 1.45);
      ART.HERO.helmet(c, ART.HERO.SKIN({}), 'down', bt > 1.9 && bt < 2.02 ? 'blink' : 'focus', {});
      c.restore();
    }
    // PROJECT:
    c.save(); c.letterSpacing = '5px'; D.label(c, 'PROJECT:', cx - 92, cy - 30, 13, P.teal.ll, 'left'); c.restore();
    c.save(); c.translate(cx + 62, cy - 31);
    c.fillStyle = P.cream.b; for (let i = 0; i < 2; i++) { c.beginPath(); D.poly(c, [i * 9, 5, i * 9 + 5, 5, i * 9 + 11, -5, i * 9 + 6, -5]); c.fill(); D.ink(c, 1.4); }
    c.restore();
    // RANGER
    c.save(); c.translate(cx + 14, cy + 6 + bob * 0.3);
    c.font = FONT(900, 50); c.letterSpacing = '3px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.fillStyle = P.ink; c.lineWidth = 12; c.strokeStyle = P.ink; c.strokeText('RANGER', 0, 6); c.fillText('RANGER', 0, 6);
    c.strokeText('RANGER', 0, 0);
    c.fillStyle = P.olive.d; c.fillText('RANGER', 0, 3.2);
    const g = c.createLinearGradient(0, -20, 0, 18);
    g.addColorStop(0, P.cream.ll); g.addColorStop(0.5, P.cream.b); g.addColorStop(0.52, '#d9bd88'); g.addColorStop(1, '#b8996a');
    c.fillStyle = g; c.fillText('RANGER', 0, 0);
    c.restore();
    // underline bar
    c.save(); c.translate(cx + 14, cy + 34);
    D.solid(c, (c) => D.rpoly(c, [-110, -3, 110, -3, 104, 3, -104, 3], 1.5), P.olive, { k: 1, h: 0.5, lw: 2 });
    D.solid(c, (c) => D.rr(c, -26, -4, 52, 8, 2), P.gold, { k: 1, h: 0.5, lw: 2 });
    c.restore();
  };

  /* ====================================================== REGISTRY */
  const reg = (id, name, role, box, states, draw) => ART.register({ id, cat: 'hud', name, role, box, states, draw });
  const SAMPLE_ROOMS = [
    { x: 2, y: 2, state: 'visited' }, { x: 2, y: 1, state: 'visited' }, { x: 1, y: 2, state: 'current' }, { x: 3, y: 2, state: 'visited', icon: 'treasure' },
    { x: 2, y: 3, state: 'unvisited' }, { x: 2, y: 0, state: 'unvisited', icon: 'boss' }, { x: 0, y: 2, state: 'unvisited', icon: 'shop' },
    { x: 3, y: 1, state: 'unvisited', icon: 'secret' }, { x: 1, y: 3, state: 'unvisited' }, { x: 4, y: 2, state: 'unvisited' },
  ];

  reg('hud.heart', 'Health Hearts', 'Health containers. full / half / empty, shield (bonus layer), overcharge, low-health pulse.', [-14, -14, 14, 12],
    { full: { dur: 1, frames: 1 }, half: { dur: 1, frames: 1 }, empty: { dur: 1, frames: 1 }, shield: { dur: 1, frames: 1 }, shield_half: { dur: 1, frames: 1 }, overcharge: { dur: 1, frames: 6 }, low: { dur: 1, frames: 8 } },
    (c, s) => HUD.heart(c, 0, 0, s.state, 1, s.t));
  reg('hud.health', 'Health Row', 'How hearts lay out: 6 per row, shields after red, critical heart pulses.', [-4, -4, 152, 50],
    { healthy: { dur: 1, frames: 1 }, hurt: { dur: 1, frames: 1 }, critical: { dur: 1, frames: 8 }, shielded: { dur: 1, frames: 4 } },
    (c, s) => {
      const v = { healthy: [3, 3, 0, 0], hurt: [1.5, 4, 1.5, 0], critical: [1, 3, 0, 0], shielded: [3.5, 5, 3, 1] }[s.state];
      HUD.drawHearts(c, 0, 0, v[0], v[1], v[2], s.t, v[3]);
    });
  reg('hud.icons', 'Consumable Icons', 'Credits (shop currency), grenades, keycards.', [-12, -12, 12, 12],
    { credit: { dur: 1, frames: 1 }, grenade: { dur: 1, frames: 1 }, keycard: { dur: 1, frames: 1 } },
    (c, s) => HUD.icon(c, 0, 0, s.state, 1.1));
  reg('hud.counters', 'Consumable Counters', 'Top-left resource readout. tick = number pop on pickup.', [-4, -4, 58, 62],
    { idle: { dur: 1, frames: 1 }, tick: { dur: 0.4, loop: false, frames: 5 } },
    (c, s) => HUD.drawCounters(c, 0, 0, { credits: s.state === 'tick' ? 8 : 7, grenades: 2, keys: 1 }, s.t, s.state === 'tick' ? { kind: 'credit', p: s.p } : null));
  reg('hud.active', 'Active Item + Charge', 'Active item slot with 6-segment charge bar. Full = gold glow + sweep.', [-8, -8, 62, 48],
    { charging: { dur: 3, frames: 7 }, full: { dur: 1.2, frames: 8 }, empty: { dur: 1, frames: 1 } },
    (c, s) => HUD.drawActive(c, 0, 0, s.state === 'full' ? 6 : s.state === 'empty' ? 0 : Math.floor(s.p * 7), 6, s.t, 'item.reroll_matrix'));
  reg('hud.minimap', 'Minimap', 'Floor map: unvisited / visited / current + boss, treasure, shop, secret icons.', [-4, -4, 98, 70],
    { idle: { dur: 1, frames: 6 } }, (c, s) => HUD.drawMinimap(c, 0, 0, SAMPLE_ROOMS, s.t));
  reg('hud.boss_bar', 'Boss Health', 'Boss HP with cream damage-trail that drains behind the hit.', [-122, -26, 122, 16],
    { idle: { dur: 1, frames: 1 }, hit: { dur: 0.9, loop: false, frames: 7 } },
    (c, s) => {
      const name = (ART.byId['boss.gorger'] || {}).name || 'The Gorger';
      if (s.state === 'idle') return HUD.drawBossBar(c, 0, 0, 230, 0.72, 0.72, s.t, name);
      const f = 0.72 - 0.18 * A.easeOut(A.seg(s.p, 0, 0.1)), lag = 0.72 - 0.18 * A.easeInOut(A.seg(s.p, 0.35, 0.9));
      HUD.drawBossBar(c, 0, 0, 230, f, lag, s.t, name);
    });
  reg('hud.banner', 'Pickup Banner', 'Item name + effect line. Slides in, holds, slides out.', [-170, -34, 170, 34],
    { show: { dur: 2.2, loop: false, frames: 9 } },
    (c, s) => { const it = ART.byId['item.overclock']; HUD.drawBanner(c, 0, 0, it ? it.name : 'Overclock Chip', 'Fire rate up', s.p); });
  reg('hud.versus', 'Boss Intro Card', 'Pre-fight versus card: hero vs boss, name plate, VS slam.', [-226, -94, 226, 94],
    { intro: { dur: 1.6, loop: false, frames: 10 }, hold: { dur: 2, frames: 6 } },
    (c, s) => HUD.drawVersus(c, 0, 0, s.state === 'intro' ? s.p : 1, null, s.time ?? s.t));
  reg('hud.stats', 'Stat Panel', 'Pause/side panel: speed, damage, fire rate, range, shot speed, luck.', [-4, -4, 86, 120],
    { idle: { dur: 1, frames: 1 } }, (c, s) => HUD.drawStats(c, 0, 0, {}, s.t));
  reg('hud.crosshair', 'Crosshair', 'Optional aim reticle (mouse aim mode). idle / firing.', [-18, -18, 18, 18],
    { idle: { dur: 4, frames: 4 }, fire: { dur: 0.3, frames: 4 } },
    (c, s) => HUD.drawCrosshair(c, 0, 0, s.time ?? s.t, s.state === 'fire' ? 1 - s.p : 0));
  reg('hud.logo', 'Wordmark', "Placeholder wordmark for the working title 'PROJECT: RANGER'.", [-176, -56, 150, 46],
    { idle: { dur: 2.4, frames: 6 } }, (c, s) => HUD.drawLogo(c, 0, 0, s.t));
})();
