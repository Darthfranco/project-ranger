/* =====================================================================
   AIM LINE (MOBILE) — loaded by mobile.html only, after touch.js.

   While you steer the 360° aim stick (or a controller's right stick) a
   see-through band shows where your shots go, at the height they fly, so
   the rounds run right down the middle of it. It shows only for weapons
   that fly in a line:
     shots   the gun: one band per round of the volley (Tri-Barrel, Quad
             Array, Flak, ...) out to where the rounds drop, stopping at the
             first wall or rock they can't pass (Spectral rounds go through)
     lob     Fuse's bomb launcher and the mega bomb: the band, then the blast
             circle where the bomb lands
     beam    Charge Coil / Hybrid and their fusions: out to the wall (Hybrid's
             short beam: its length); Flak turns it into the cone it fires
     blade   Arc Blade and its fusions: out to where the blade turns back
   No line for the Plasma Lance (its beam is the line), the reticle weapons
   (Orbital Uplink and its fusions: the reticle shows where), the maul, or
   with Gyro Ring (your rounds circle you). Holding the stick still to
   auto-fire shows no line either.
   It's a floor effect (drawn under everyone) that each room keeps.
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D;
  const G = GAME.G, I = GAME.Input, FL = GAME.FL, TAU = Math.PI * 2;
  const KIND = {
    gun: 'shots', soulgun: 'shots', launcher: 'lob', sx_megabomb: 'lob',
    charge: 'beam', sx_charge: 'beam', sx_lancecoil: 'beam',
    blade: 'blade', sx_blade: 'blade', sx_bombblade: 'blade', sx_coilblade: 'blade', sx_lanceblade: 'blade',
  };
  const S = { show: 0, ang: 0, kind: null };
  const mods = (p) => (GAME.Combos && GAME.Combos.mods ? GAME.Combos.mods(p) : {});
  function kindOf(p) {
    const k = KIND[p.weapon] || null;
    if (k && k !== 'blade' && mods(p).gyro) return null; // Gyro Ring: rounds / beams circle you
    return k;
  }
  // where the rounds leave from: the muzzle of the pose being drawn (as Player.fireVolley does)
  function muzzle(p) {
    const dir = p.aimDir || p.aim || 'down';
    if (p.drone && GAME.Characters && GAME.Characters.droneMuzzle) { const m = GAME.Characters.droneMuzzle(p, dir); if (m) return m; }
    const body = p.anim === 'walk_shoot' || p.anim === 'walk' || p.anim === 'fly' ? p.body : dir;
    const m = ART.HERO && ART.HERO.muzzle ? ART.HERO.muzzle(body, dir, p.skin) : { x: 0, y: -30 };
    return { x: p.x + m.x, y: p.y + m.y + 20, z: 20 + (p.flying ? 10 : 0) };
  }
  // walk out along the floor until the room's edge, a blocking tile (unless spectral) or len
  function reach(x, y, ang, len, spectral, r) {
    const cx = Math.cos(ang), cy = Math.sin(ang);
    let d = 0;
    for (; d < len; d += 6) {
      const nx = x + cx * d, ny = y + cy * d;
      if (nx < FL.x0 - 4 || nx > FL.x1 + 4 || ny < FL.y0 - 4 || ny > FL.y1 + 4) break;
      if (!spectral && GAME.shotTile && GAME.shotTile(nx, ny, r)) break;
    }
    return Math.min(d, len);
  }
  // one band from (x, y) along ang, len long, w wide, drawn at height z
  function band(c, x, y, z, ang, len, w, a) {
    if (len < 8) return;
    c.save(); c.translate(x, y - z); c.rotate(ang);
    const g = c.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `rgba(255,246,222,${0.30 * a})`); g.addColorStop(0.75, `rgba(255,246,222,${0.20 * a})`); g.addColorStop(1, `rgba(255,246,222,${0.08 * a})`);
    c.beginPath(); D.rr(c, 0, -w / 2, len, w, w / 2); c.fillStyle = g; c.fill();
    c.lineWidth = 1.6; c.strokeStyle = `rgba(255,246,222,${0.42 * a})`; c.stroke();
    // a chevron at the far end
    const h = Math.min(w * 0.42, 7);
    c.beginPath(); c.moveTo(len - w * 0.55 - h, -h); c.lineTo(len - w * 0.55, 0); c.lineTo(len - w * 0.55 - h, h);
    c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = `rgba(255,236,190,${0.75 * a})`; c.stroke();
    c.restore();
  }
  function circleAt(c, x, y, R, a) {
    c.save(); c.translate(x, y); c.scale(1, 0.62);
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = `rgba(255,160,90,${0.16 * a})`; c.fill();
    c.setLineDash([7, 5]); c.lineWidth = 2; c.strokeStyle = `rgba(255,196,140,${0.7 * a})`; c.stroke();
    c.restore();
  }
  function cone(c, x, y, z, ang, len, half, a) {
    c.save(); c.translate(x, y - z);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, len, ang - half, ang + half); c.closePath();
    c.fillStyle = `rgba(255,246,222,${0.2 * a})`; c.fill(); c.lineWidth = 1.6; c.strokeStyle = `rgba(255,246,222,${0.45 * a})`; c.stroke();
    c.restore();
  }

  function draw(c) {
    const p = G.player, a = S.show;
    if (!p || p.dead || a < 0.02 || !S.kind || G.mode !== 'play') return; // (rooms keep the effect: draw it only in play, not in door transitions)
    const m = muzzle(p), ang = S.ang, st = p.stats;
    c.save();
    if (S.kind === 'shots' || S.kind === 'lob') {
      const v = p.volleyShape || { count: 1, spread: 0.16, parallel: 0, off: 0, range: st.range, speed: 430 * st.shotSpeed, size: st.size, spectral: p.flags.has('spectral') };
      const lob = S.kind === 'lob';
      const n = Math.min(v.count, 14), w = Math.max(9, 12 * (v.size || 1)) * (n > 1 ? 0.75 : 1);
      // a round flies its range, then drops (about 0.12 s more); a bomb lands at 90% of your range
      const len = lob ? Math.min(v.range, st.range * 0.9) : v.range + (v.speed || 430) * 0.12;
      for (let i = 0; i < n; i++) {
        const off = i - (n - 1) / 2, b = ang + (v.off || 0) + off * v.spread;
        const x = m.x - Math.sin(ang) * off * (v.parallel || 0), y = m.y + Math.cos(ang) * off * (v.parallel || 0);
        const L = reach(x, y, b, len, v.spectral, 6 * (v.size || 1));
        band(c, x, y, m.z, b, L, w, a);
        if (lob) circleAt(c, x + Math.cos(b) * L, y + Math.sin(b) * L, 60, a);
      }
    } else if (S.kind === 'beam') {
      const smart = GAME.Combos && GAME.Combos.on && GAME.Combos.on();
      if (smart && p.weapon === 'sx_charge' && mods(p).flak) cone(c, m.x, m.y, m.z, ang, 170 * Math.sqrt(st.range / 330), 0.55, a);
      else {
        const cap = p.rules && p.rules.beamMax ? p.rules.beamMax * (smart ? st.range / 330 : 1) : 1100; // Hybrid's short beam
        band(c, m.x, m.y, m.z, ang, reach(m.x, m.y, ang, cap, true, 0), Math.max(14, 18 * st.size), a);
      }
    } else if (S.kind === 'blade') {
      band(c, m.x, m.y, Math.min(m.z, 22), ang, reach(m.x, m.y, ang, st.range * 0.72, true, 0), Math.max(14, 20 * st.size), a);
    }
    c.restore();
  }
  const fx = { fn: draw, t: 0, dur: Infinity, under: true, x: 0, y: 0 };

  // after each hero update: keep the line in the room, fade it with the stick
  const baseUpdate = GAME.Player.update;
  GAME.Player.update = (dt) => {
    baseUpdate(dt);
    const p = G.player; if (!p || p.isTwin || !G.room) return;
    if (!G.room.fx.includes(fx)) G.room.fx.push(fx);
    const kind = G.mode === 'play' && !p.dead && p.aim && p.aimAng != null && I.aimManual && I.aimManual() ? kindOf(p) : null;
    if (kind) { S.kind = kind; S.ang = p.aimAng; }
    S.show = A.clamp(S.show + (kind ? dt * 14 : -dt * 9), 0, 1);
  };
  GAME.AimLine = S; // (tests read it)
})();
