/* =====================================================================
   ITEMS — effects for every upgrade, familiar, consumable + item pools.
   Art ids: item.<id> · familiar.<id> · pickup.<id>. Names/effect text
   come from the art registry so in-game banners match the art bible.

   EXPORTS
     GAME.Items.defs[id]            item.* upgrades + familiars (Overclock heats up; Infinite Ordnance /
                                    Skeleton Keycard = endless grenades / keycards; Rapid Stim, Plate Forge actives)
     GAME.Familiars.defs[id]        6 familiars (+ 'aegis_field' helper)
     GAME.Weapons.defs              laser · charge · orbital · blade (gun lives in player.js)
     GAME.ItemPools = {treasure, shop, boss, secret, roll(pool, rng, exclude[])}
     GAME.ItemPrice(id) -> credits (shop discount already applied)
     GAME.ItemPrice.base(id) -> undiscounted price
     Consumables: overrides pickups data_shard / stim_capsule / salvage
   CONTRACTS USED
     pedestal props: G.room.props[i].item (id|null), .pool, .price
     G.decoy = {x, y, t, until}      enemies may target it while t > 0
     G.run.mapRevealed (scanner) · G.run.floor.revealed (Eye shard)
     G.run.shopDiscount = 0.5 (quartermaster)
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL;
  const PI = Math.PI, TAU = PI * 2;
  // which weapons run a shot mod's effect (Player.recalc only charges its `tied` price on these)
  const BULLETS = ['gun', 'launcher', 'soulgun'];          // shots from Player.fireVolley
  const VOLLEYS = BULLETS.concat(['laser', 'charge']);     // anything that reads the volley count
  const MUZZLE = { right: [30, -2, 24], left: [-30, -2, 24], down: [8, 12, 14], up: [16, -26, 34] };
  const banner = (t, s) => { if (GAME.UI && GAME.UI.banner) GAME.UI.banner(t, s); };
  const Pl = () => GAME.Player;

  /* ============================================================ HELPERS */
  function IT(id, o) {
    const art = o.art || (o.kind === 'familiar' ? 'familiar.' : 'item.') + id;
    const a = ART.byId[art];
    return GAME.Items.define(id, Object.assign({ art, name: a ? a.name : id, effect: a ? a.effect : '', kind: o.kind || (a && a.kind) || 'passive' }, o));
  }
  // beams leave from the rifle's real muzzle (same rig as the hero art)
  const muzzleOf = (p, aim) => {
    const dm = p.drone && GAME.Characters && GAME.Characters.droneMuzzle(p, aim); if (dm) return dm; // WIRE: beams leave from Buddy
    if (ART.HERO && ART.HERO.muzzle) { const body = p.anim === 'walk_shoot' || p.anim === 'walk' || p.anim === 'fly' ? p.body : aim; const m = ART.HERO.muzzle(body, aim || 'down', p.skin); const lift = p.flying ? 10 : 0; return { x: p.x + m.x, y: p.y + m.y + 20, z: 20 + lift }; }
    const m = MUZZLE[aim] || MUZZLE.down; return { x: p.x + m[0], y: p.y + m[1], z: m[2] };
  };
  // beam segment (ground coords + height z) vs the enemy's drawn body
  const beamHits = (e, b, w) => {
    const B = GAME.enemyBody && GAME.enemyBody(e);
    if (!B) return segDist(e.x, e.y - (e.hitY || 0), b.x1, b.y1, b.x2, b.y2) < (e.hitR || e.r) + w;
    const z = b.z || 0, r = B.circle ? B.r : (B.rx + B.ry) / 2;
    return segDist(B.cx, B.cy, b.x1, b.y1 - z, b.x2, b.y2 - z) < r + w;
  };
  const liveEnemies = () => (G.room ? G.room.enemies.filter((e) => !e.dead && !e.hidden && e.active) : []);
  function nearest(x, y, maxD = 1e9) { let b = null, bd = maxD; for (const e of liveEnemies()) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; b = e; } } return b; }
  function segDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
    const t = A.clamp(((px - x1) * dx + (py - y1) * dy) / L);
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }
  // walk a ray along the floor until a wall (or a shot-blocking tile unless spectral)
  function rayEnd(x, y, ang, spectral) {
    const cx = Math.cos(ang), cy = Math.sin(ang);
    let d = 0;
    for (; d < 1100; d += 8) {
      const nx = x + cx * d, ny = y + cy * d;
      if (nx < FL.x0 + 2 || nx > FL.x1 - 2 || ny < FL.y0 + 2 || ny > FL.y1 - 2) break;
      if (!spectral) { const t = GAME.tileAt(nx, ny - 6); const cell = t.cell; if (cell && !cell.broken && GAME.TILES[cell.type].blocks) { return { x: nx, y: ny, tile: t }; } }
    }
    return { x: x + cx * d, y: y + cy * d };
  }
  function statusFrom(p) {
    const st = {}; const L = p.stats.luck;
    if (p.flags.has('freeze') && Math.random() < 0.12 + L * 0.02) st.freeze = 2;
    if (p.flags.has('poison') && Math.random() < 0.14 + L * 0.02) st.poison = 3;
    if (p.flags.has('burn') && Math.random() < 0.14 + L * 0.02) st.burn = 2.5;
    return st;
  }
  // fake volley so beam weapons respect tri/quad/flak counts
  function beamVolley(p, aim) {
    const v = { aim, angle: GAME.aimAng(p, aim), count: 1, spread: 0.16, parallel: 0, dmg: p.stats.damage, speed: 430, range: p.stats.range, size: p.stats.size, kind: 'hero', flags: {}, x: 0, y: 0, z: 0, beam: true };
    Pl().hook('volley', v);
    v.count = Math.min(v.count, 4); v.spread = Math.min(v.spread, 0.22);
    return v;
  }
  // scaled shot drawing for big shots
  function sizedDraw(c, s) {
    const k = A.clamp(s.r / 7.4, 0.6, 3);
    c.save(); c.translate(s.x, s.y - s.z); c.scale(k, k);
    ART.FX.shot(c, 0, 0, Math.atan2(s.vy, s.vx), 'hero_charged', s.t);
    c.restore();
  }
  const bigShotHook = (p, s) => { if (s.r > 8.5 && !s.draw) s.draw = sizedDraw; };
  // one-frame overlay effect (for things that must draw every frame)
  const frameFx = (draw) => GAME.fxFn((G.dt || 0.016) + 0.0005, draw);
  function rng() { return G.run && G.run.lootRng ? G.run.lootRng : GAME.RNG((Math.random() * 1e9) | 0); }
  function scatter(types, x, y) {
    types.forEach((ty, i) => {
      const a = -PI / 2 + (i - (types.length - 1) / 2) * 0.6;
      GAME.spawnPickup(ty, x, y, { vx: Math.cos(a) * 150, vy: Math.sin(a) * 60 + 60, variant: ty === 'data_shard' ? GAME.randInt(0, 3) : ty === 'stim_capsule' ? GAME.randInt(0, 5) : 0 });
    });
  }

  /* ============================================================ STAT UPS */
  // OVERCLOCK — fire rate way up, but the gun heats while you shoot. About 3 s of
  // fire fills the meter; a full meter locks the trigger until it has cooled all
  // the way back down (another ~3 s). The meter rides beside the hero (CREW_FX.heatMeter).
  const HEAT_TIME = 3;
  IT('overclock', {
    mult: { rate: 2.3 },
    hooks: {
      update(p, dt) {
        const H = (p.heat = p.heat || { v: 0, jam: false, show: 0, side: 1, idle: 9, puff: 0 });
        let firing;
        if (GAME.Combos && GAME.Combos.on()) { // SMART COMBOS: heat per shot, swing, strike or second of beam (weapons report it)
          const add = p.heatAdd || 0; p.heatAdd = 0;
          firing = !H.jam && !p.dead && (add > 0 || G.t < (p.heatHold || 0));
          H.v = A.clamp(H.v + (add > 0 ? add : firing ? 0 : -dt) / HEAT_TIME, 0, 1);
        } else {
          const W = GAME.Weapons.defs[p.weapon], waiting = !!(W && W.idle && W.idle(p)); // nothing can come out right now
          firing = !!p.aim && !H.jam && !p.dead && !waiting;
          H.v = A.clamp(H.v + (firing ? dt : -dt) / HEAT_TIME, 0, 1);
        }
        if (!H.jam && H.v >= 1) { H.jam = true; GAME.sfx('deny'); GAME.shake(0.06); }
        else if (H.jam && H.v <= 0) { H.jam = false; GAME.sfx('charge'); }
        if (H.jam) p.jamUntil = G.t + 0.1; // Player.update holds the trigger while this is in the future
        H.idle = firing ? 0 : H.idle + dt;
        const want = H.jam || firing || (H.v > 0.02 && H.idle < 0.9) ? 1 : 0;
        H.show += (want - H.show) * Math.min(1, dt * (want ? 14 : 5));
        // the meter sits on the side away from the gun
        const v = p.aim ? GAME.DIRV[p.aim] : null;
        if (v && v[0]) H.side = -Math.sign(v[0]);
        // steam out of the barrel while it's locked up
        if (H.jam) {
          H.puff -= dt;
          if (H.puff <= 0) { H.puff = 0.16; const m = muzzleOf(p, p.aim || p.body || 'down'), x = m.x, y = m.y - m.z; GAME.fxFn(0.55, (c, q) => ART.FX && ART.FX.poof(c, x + q * 6, y - q * 22, q, 0.55, 2)); }
        }
      },
      // beside the hero, clear of the body and gun; flips away from the walls
      draw(p, c) {
        const H = p.heat; if (!H || H.show < 0.02 || !ART.CREW_FX) return;
        const k = (P.skins[p.skin] && P.skins[p.skin].scale) || 1;
        let side = H.side || 1, x = p.x + side * 36 * k;
        if (x > FL.x1 - 6 || x < FL.x0 + 6) { side = -side; x = p.x + side * 36 * k; }
        ART.CREW_FX.heatMeter(c, x, p.y - 14, H.v, H.jam, G.t, H.show);
      },
    },
  });
  IT('hollow_point', { stats: { damage: 1 } });
  IT('servo_boots', { stats: { speed: 0.25 } });
  IT('long_barrel', { stats: { range: 110, shotSpeed: 0.22 } });
  IT('ration', { stats: { maxHp: 1 } });
  IT('nebula_fizz', { stats: { speed: 0.15, rate: 0.4 } });
  IT('mutagen', { stats: { damage: 0.5, rate: 0.3, speed: 0.12, range: 60, shotSpeed: 0.1, luck: 1, size: 0.35, maxHp: 1 }, hooks: { shot: bigShotHook } });
  IT('heavy_plating', { stats: { maxHp: 2, speed: -0.15 } });
  IT('lucky_chip', { stats: { luck: 2 } });
  IT('adrenal', {
    stats: { damage: 0.3 },
    hooks: {
      hurt(p) {
        p.adrenal = Math.min(3, (p.adrenal || 0) + 1);
        Pl().buff({ id: 'adrenal', t: 9999, stats: { damage: 0.9 * p.adrenal }, hooks: { enterRoom(p) { p.adrenal = 0; p.buffs = p.buffs.filter((b) => b.id !== 'adrenal'); } } });
        GAME.fxFn(0.5, (c, q) => ART.FX.charge(c, p.x, p.y - 30, q, G.t));
      },
    },
  });

  /* ============================================================ SHOT MODIFIERS */
  IT('tri_barrel', { uses: VOLLEYS, tied: { mult: { rate: 0.88 } }, hooks: { volley(p, v) { if (v.count < 3) { v.count = 3; v.spread = 0.17; } } } });
  IT('quad_array', { uses: VOLLEYS, tied: { mult: { rate: 0.78 } }, hooks: { volley(p, v) { if (v.count < 4) { v.count = 4; v.spread = 0.13; } } } });
  IT('seeker', { flags: ['homing'] });
  IT('ricochet', { flags: ['bounce'], uses: BULLETS, tied: { stats: { range: 40 } } });
  IT('piercer', { flags: ['pierce'], stats: { shotSpeed: 0.1 } });
  IT('cryo', { flags: ['freeze'] });
  IT('toxin', { flags: ['poison'] });
  IT('incendiary', { flags: ['burn'] });
  IT('arc_coil', { flags: ['chain'] });
  IT('splitter', { flags: ['split'] });
  IT('wave_emitter', { flags: ['wave'], uses: BULLETS, tied: { stats: { range: 60 } } });
  IT('phase_rounds', { flags: ['spectral'], uses: BULLETS.concat(['laser']), tied: { stats: { range: 30 } } }); // the lance's beam passes rocks too
  IT('mega_slug', {
    stats: { size: 1.1, shotSpeed: -0.3, damage: 2 }, mult: { damage: 1.35, rate: 0.55 },
    hooks: { volley(p, v) { v.kind = 'hero_charged'; }, shot: bigShotHook },
  });
  IT('flak_choke', {
    uses: BULLETS, tied: { mult: { rate: 0.5 } },
    hooks: {
      volley(p, v) { if (v.beam) return; v.count = Math.max(v.count, 1) + 4; v.spread = 0.12; v.range *= 0.42; v.dmg *= 0.6; v.speed *= 1.1; },
      shot(p, s) { const a = Math.atan2(s.vy, s.vx) + (Math.random() - 0.5) * 0.14, sp = Math.hypot(s.vx, s.vy) * (0.85 + Math.random() * 0.3); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; },
    },
  });
  IT('rocket_pod', {
    flags: ['explosive'], mult: { damage: 1.25 }, uses: ['gun', 'soulgun'], tied: { mult: { rate: 0.6 } }, // Fuse's bombs overwrite the rocket
    hooks: {
      shot(p, s) {
        if (GAME.Combos && GAME.Combos.on()) return GAME.Combos.rocketShot(p, s); // keeps the rocket look on a Gyro orbit
        s.vx *= 0.7; s.vy *= 0.7; s.accel = 1.8; s.r = Math.max(s.r, 7);
        s.draw = (c, s) => ART.FX.rocket(c, s.x, s.y - s.z, Math.atan2(s.vy, s.vx), s.t, true);
      },
    },
  });
  IT('gyro_ring', {
    uses: BULLETS, tied: { stats: { range: 40 } },
    hooks: {
      shot(p, s) {
        if (GAME.Combos && GAME.Combos.on()) return GAME.Combos.gyroShot(p, s); // even spread, Seeker / Wave / range, rocket look
        const a0 = Math.atan2(s.vy, s.vx);
        s.orb = { a: a0, r: 16 }; s.vx = 0; s.vy = 0; s.life = 2.8; s.range = 1e6; s.flags.spectral = true; s.knock = 60;
        const spin = 4.2 * (p.stats.shotSpeed || 1);
        s.onUpdate = (s, dt) => {
          const pl = G.player; s.orb.a += spin * dt; s.orb.r = Math.min(58 + (p.stats.size - 1) * 10, s.orb.r + 170 * dt);
          s.x = pl.x + Math.cos(s.orb.a) * s.orb.r; s.y = pl.y - 2 + Math.sin(s.orb.a) * s.orb.r * 0.8;
        };
        s.draw = (c, s) => {
          const ang = s.orb.a + PI / 2;
          if (s.r > 8.5) { c.save(); c.translate(s.x, s.y - s.z); c.scale(s.r / 7.4, s.r / 7.4); ART.FX.shot(c, 0, 0, ang, 'hero_charged', s.t); c.restore(); }
          else ART.FX.shot(c, s.x, s.y - s.z, ang, s.kind, s.t);
        };
      },
    },
  });
  IT('ring_projector', {
    uses: BULLETS, tied: { mult: { rate: 0.72 } },
    hooks: {
      shot(p, s) {
        s.flags.pierce = true; s.flags.spectral = true; s.r = 22 * Math.max(1, p.stats.size * 0.85); s.dmg *= 1.15; s.vx *= 0.68; s.vy *= 0.68; s.range *= 1.1; s.knock = 40;
        s.draw = (c, s) => {
          const R = s.r * (1 + 0.07 * Math.sin(s.t * 30)), y = s.y - s.z;
          D.glow(c, s.x, y, R * 1.7, P.heroShot.rgb, 0.55);
          c.save(); c.translate(s.x, y); c.scale(1, 0.62);
          c.beginPath(); D.circ(c, 0, 0, R); c.lineWidth = 7; c.strokeStyle = `rgba(${P.heroShot.rgb},0.45)`; c.stroke();
          c.lineWidth = 3.4; c.strokeStyle = P.heroShot.b; c.stroke();
          c.lineWidth = 1.4; c.strokeStyle = P.heroShot.core; c.stroke();
          c.restore();
        };
      },
    },
  });

  /* ---------------- special weapons (GAME.Weapons) ---------------- */
  // PLASMA LANCE — continuous beam
  GAME.Weapons.define('laser', {
    priority: 4,
    update(p, dt, aim) {
      const W = (p.wdata.laser = p.wdata.laser || { tick: 0, tileTick: 0, beams: [], snd: 0 });
      W.beams = [];
      if (!aim) { W.on = 0; return; }
      W.on = (W.on || 0) + dt;
      p.shotT0 = G.t - 0.34; // hold the rifle steady, no recoil flash
      const m = muzzleOf(p, aim), v = beamVolley(p, aim);
      const spectral = p.flags.has('spectral');
      for (let i = 0; i < v.count; i++) {
        const ang = v.angle + (i - (v.count - 1) / 2) * v.spread;
        const end = rayEnd(m.x, m.y, ang, spectral);
        W.beams.push({ x1: m.x, y1: m.y, x2: end.x, y2: end.y, z: m.z, tile: end.tile });
      }
      W.tick -= dt; W.tileTick -= dt; W.snd -= dt;
      if (W.snd <= 0) { W.snd = 0.14; GAME.sfx('laser'); }
      if (W.tick <= 0) {
        W.tick = 0.1;
        const dmg = p.stats.damage * p.stats.rate * 0.1 * 0.95 * (v.dmg / p.stats.damage);
        const w = Math.max(0.7, p.stats.size);
        for (const e of liveEnemies()) for (const b of W.beams) {
          if (beamHits(e, b, 7 * w)) {
            const a = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
            if (e.invuln) continue;
            GAME.damageEnemy(e, dmg, { kx: Math.cos(a) * 30, ky: Math.sin(a) * 30, status: statusFrom(p) });
            break;
          }
        }
      }
      if (W.tileTick <= 0) { W.tileTick = 0.3; for (const b of W.beams) if (b.tile) GAME.hitTile(b.tile.tx, b.tile.ty, 1, 'shot'); }
    },
    draw(c, p) {
      const W = p.wdata.laser; if (!W || !W.beams.length) return;
      const w = 0.62 * Math.max(0.8, p.stats.size) * A.clamp(W.on * 8, 0.2, 1);
      for (const b of W.beams) ART.FX.laser(c, b.x1, b.y1 - b.z, b.x2, b.y2 - b.z, G.t, w, 'hero');
    },
  });

  // CHARGE COIL — hold to charge, release a piercing mega beam
  GAME.Weapons.define('charge', {
    priority: 5,
    update(p, dt, aim) {
      const W = (p.wdata.charge = p.wdata.charge || { charge: 0, dir: 'down', beam: null, full: false });
      const rate = p.stats.rate / 2.7; // full charge in 1s at base fire rate
      const release = () => {
        W.beam = { dir: W.dir, ang: GAME.aimAng(p, W.dir), t: 0, dur: 0.42, tick: 0, hitT: new Map() };
        W.charge = 0; W.full = false; W.fullT = 0; p.shotT0 = G.t;
        GAME.sfx('laser'); GAME.sfx('boom'); GAME.shake(0.25);
      };
      if (aim) {
        W.dir = aim;
        if (!W.beam) W.charge = Math.min(1, W.charge + dt * rate);
        if (W.charge >= 1 && !W.full) { W.full = true; W.fullT = 0; GAME.sfx('charge'); }
        p.shotT0 = G.t - 0.34;
        // HYBRID: holding at full charge lets the beam go on its own
        if (W.full && p.rules && p.rules.beamMax) { W.fullT = (W.fullT || 0) + dt; if (W.fullT > 0.3) release(); }
      } else if (W.charge >= 1) release();
      else { W.charge = Math.max(0, W.charge - dt * 2.5); W.full = false; }
      const B = W.beam;
      if (B) {
        B.t += dt; B.tick -= dt;
        const m = muzzleOf(p, B.dir), v = beamVolley(p, B.dir); v.angle = B.ang; // where you pointed when it went off
        B.segs = [];
        for (let i = 0; i < v.count; i++) {
          const ang = v.angle + (i - (v.count - 1) / 2) * v.spread;
          const end = rayEnd(m.x, m.y, ang, true);
          const cap = p.rules && p.rules.beamMax; // HYBRID: short searing beam
          if (cap) { const L = Math.hypot(end.x - m.x, end.y - m.y); if (L > cap) { end.x = m.x + ((end.x - m.x) / L) * cap; end.y = m.y + ((end.y - m.y) / L) * cap; } }
          B.segs.push({ x1: m.x, y1: m.y, x2: end.x, y2: end.y, z: m.z });
        }
        if (B.tick <= 0) {
          B.tick = 0.06;
          const dmg = p.stats.damage * 0.7;
          for (const e of liveEnemies()) for (const s of B.segs) {
            if (e.invuln) continue;
            if (beamHits(e, s, 18 * p.stats.size)) {
              const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
              GAME.damageEnemy(e, dmg, { kx: Math.cos(a) * 60, ky: Math.sin(a) * 60, status: statusFrom(p) });
              break;
            }
          }
          // the beam shreds breakables along its path
          for (const s of B.segs) { const n = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / 32; for (let k = 1; k < n; k++) { const t = GAME.tileAt(A.lerp(s.x1, s.x2, k / n), A.lerp(s.y1, s.y2, k / n) - 6); if (t.cell && !t.cell.broken && GAME.TILES[t.cell.type].hp) GAME.hitTile(t.tx, t.ty, 1, 'shot'); } }
        }
        if (B.t > B.dur) W.beam = null;
      }
    },
    draw(c, p) {
      const W = p.wdata.charge; if (!W) return;
      if (W.charge > 0.02 && !W.beam) {
        const m = muzzleOf(p, W.dir);
        ART.FX.charge(c, m.x, m.y - m.z, W.charge, G.t);
        if (W.full) D.glow(c, m.x, m.y - m.z, 22 + 4 * Math.sin(G.t * 30), P.heroShot.rgb, 0.9);
      }
      if (W.beam && W.beam.segs) {
        const q = W.beam.t / W.beam.dur;
        const w = 2.3 * Math.max(0.8, p.stats.size) * (q < 0.12 ? q / 0.12 : 1 - A.easeIn(A.seg(q, 0.6, 1)) * 0.9);
        for (const s of W.beam.segs) ART.FX.laser(c, s.x1, s.y1 - s.z, s.x2, s.y2 - s.z, G.t, w, 'hero');
      }
    },
  });
  IT('plasma_lance', { weapon: 'laser' });
  IT('charge_coil', { weapon: 'charge', stats: { damage: 0.5 } });

  // ORBITAL UPLINK — steer a target reticle; strikes land where it sits
  GAME.Weapons.define('orbital', {
    priority: 7,
    update(p, dt, aim) {
      const W = (p.wdata.orbital = p.wdata.orbital || { x: p.x, y: p.y - 70, show: 0 });
      if (W.room !== G.room) { W.room = G.room; W.x = p.x; W.y = p.y - 70; }
      if (aim) {
        const v = GAME.aimVec(p, aim), sp = 340 * p.stats.shotSpeed;
        W.x = A.clamp(W.x + v[0] * sp * dt, FL.x0 + 20, FL.x1 - 20); W.y = A.clamp(W.y + v[1] * sp * dt, FL.y0 + 20, FL.y1 - 10);
        W.show = 1;
        if (p.fireCd <= 0) {
          p.fireCd = 1 / (p.stats.rate * 0.5); p.shotT0 = G.t;
          const x = W.x, y = W.y, dmg = p.stats.damage * 2.4;
          GAME.fxFn(0.7, (c, q) => ART.FX.strike(c, x, y, q));
          for (const e of liveEnemies()) if (Math.hypot(e.x - x, e.y - y) < 56 + e.r * 0.5) { const a = Math.atan2(e.y - y, e.x - x); GAME.damageEnemy(e, dmg, { kx: Math.cos(a) * 200, ky: Math.sin(a) * 200, status: statusFrom(p) }); }
          for (let ty = 0; ty < GAME.ROWS; ty++) for (let tx = 0; tx < GAME.COLS; tx++) { const [cx, cy] = GAME.tileCenter(tx, ty); if (Math.hypot(cx - x, cy - y) < 60) GAME.hitTile(tx, ty, 99, 'bomb'); }
          GAME.decal('scorch', x, y + 4, { scale: 0.6 });
          GAME.shake(0.2); GAME.sfx('boom');
        }
      } else {
        // let go: the reticle stays exactly where you left it (dimmed) until you steer it again
        W.show = Math.max(0.45, W.show - dt * 2);
      }
    },
    draw(c, p) { const W = p.wdata.orbital; if (W && W.show > 0.05) { c.save(); c.globalAlpha = W.show; ART.FX.reticle(c, W.x, W.y, G.t, 26); c.restore(); } },
  });
  IT('orbital_uplink', { weapon: 'orbital' });

  // ARC BLADE — thrown boomerang energy blade
  GAME.Weapons.define('blade', {
    priority: 6,
    idle: (p) => !!(p.wdata.blade && p.wdata.blade.blade && !p.wdata.blade.blade.dead), // one blade at a time: holding fire does nothing until it's caught
    update(p, dt, aim) {
      const W = (p.wdata.blade = p.wdata.blade || { blade: null });
      if (W.blade && (W.blade.dead || W.blade.room !== G.room)) W.blade = null;
      if (W.blade || !aim || p.fireCd > 0) return;
      const m = muzzleOf(p, aim), ang = GAME.aimAng(p, aim);
      const s = GAME.shoot(m.x, m.y, ang, 560 * p.stats.shotSpeed, { team: 'player', dmg: p.stats.damage * 1.7, r: 13 * p.stats.size, z: Math.min(m.z, 22), range: 1e6, life: 6, flags: { pierce: true, spectral: true }, knock: 170, owner: p, kind: 'hero' });
      s.room = G.room; s.phase = 'out'; s.outDist = p.stats.range * 0.72; s.status = statusFrom(p);
      s.onUpdate = (s, dt) => {
        const pl = G.player;
        const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
        if (s.phase === 'out' && (s.traveled > s.outDist || nx < FL.x0 + 14 || nx > FL.x1 - 14 || ny < FL.y0 + 14 || ny > FL.y1 - 10)) { s.phase = 'back'; s.hit.clear(); }
        if (s.phase === 'back') {
          const a = Math.atan2(pl.y - 8 - s.y, pl.x - s.x), sp = Math.min(620, Math.hypot(s.vx, s.vy) + 1400 * dt);
          s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
          if (Math.hypot(pl.x - s.x, pl.y - 8 - s.y) < 22) { s.dead = true; pl.fireCd = Math.max(pl.fireCd, 0.12); }
        } else { const k = 1 - 1.1 * dt; s.vx *= k; s.vy *= k; }
      };
      s.draw = (c, s) => {
        const y = s.y - s.z;
        D.glow(c, s.x, y, 26 * p.stats.size, P.heroShot.rgb, 0.6);
        c.save(); c.translate(s.x, y); c.rotate(s.t * 19);
        const it = ART.byId['item.arc_blade'];
        if (it) ART.draw(c, it, ART.makeState(it, 'idle', 0, {}), 0, 0, 0.52 * p.stats.size);
        c.restore();
      };
      W.blade = s; p.fireCd = 1 / p.stats.rate; p.shotT0 = G.t;
      GAME.sfx('shoot');
    },
  });
  IT('arc_blade', { weapon: 'blade' });

  /* ============================================================ DEFENSE / UTILITY */
  GAME.Familiars.define('aegis_field', {
    conga: false, art: null,
    update(f) { const p = G.player; f.x = p.x; f.y = p.y + 0.5; },
    draw(c, f) {
      const p = G.player; if (!p.aegisReady || p.dead) return;
      c.save(); c.globalAlpha = 0.55; ART.FX.shield(c, p.x, p.y - 30, 35, G.t, 'idle', 0); c.restore();
    },
  });
  IT('aegis', {
    familiar: 'aegis_field',
    onPickup(p) { p.aegisReady = true; p.shieldBubble = true; },
    hooks: {
      enterRoom(p) { if (!p.aegisReady) { p.aegisReady = true; } },
      beforeHurt(p) {
        if (!p.aegisReady) return;
        p.aegisReady = false;
        const x = p.x, y = p.y - 30;
        GAME.fxFn(0.55, (c, q) => ART.FX.shield(c, x, y, 35, G.t, 'break', q));
        GAME.sfx('tink'); GAME.shake(0.15);
        return false;
      },
    },
  });
  IT('jump_jets', { flags: ['flight'], stats: { speed: 0.05 } });
  IT('mag_gauntlet', { flags: ['magnet'] });
  // INFINITE ORDNANCE — grenades never run out (and look like fusion charges); none drop any more
  IT('infinite_ordnance', { flags: ['infinite_bombs'] });
  // SKELETON KEYCARD — opens every lock for free; keycards stop dropping
  IT('skeleton_keycard', { flags: ['infinite_keys'] });
  IT('scanner_visor', { flags: ['scanner'], onPickup() { if (G.run) G.run.mapRevealed = true; }, hooks: { enterRoom() { if (G.run) G.run.mapRevealed = true; } } });
  IT('quartermaster_card', { onPickup() { if (G.run) G.run.shopDiscount = 0.5; }, hooks: { enterRoom() { if (G.run) G.run.shopDiscount = 0.5; } } });
  IT('cluster_charges', {
    onPickup(p) { p.grenades += 2; },
    hooks: {
      bomb(p, b) {
        if (b.mini) return;
        b.onExplode = (b) => {
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * TAU + PI / 4;
            GAME.placeBomb(b.x, b.y, { mini: true, fuse: 0.5 + i * 0.05, radius: 58, dmg: 25, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
              draw: (c, m) => { c.save(); c.translate(m.x, m.y - 3); c.scale(0.7, 0.7); ART.HERO.grenade(c, 0, 0, Math.floor(m.t * 20) % 2 === 0); c.restore(); } });
          }
        };
      },
    },
  });
  IT('sticky_charges', {
    onPickup(p) { p.grenades += 2; },
    hooks: {
      bomb(p, b) {
        b.dmg += 15;
        b.update = (b) => {
          if (!b.stuck) { const e = nearest(b.x, b.y, 40); if (e) { b.stuck = e; b.ox = b.x - e.x; b.oy = b.y - e.y; GAME.sfx('splash'); } }
          else if (!b.stuck.dead) { b.x = b.stuck.x + b.ox * 0.5; b.y = b.stuck.y + b.oy * 0.5 + 1; b.vx = b.vy = 0; }
        };
      },
    },
  });
  IT('nano_repair', {
    hooks: {
      roomClear(p) {
        p.nano = (p.nano || 0) + 1;
        if (p.nano >= 2 && p.hp < p.maxHp) { p.nano = 0; p.hp = Math.min(p.maxHp, p.hp + 0.5); GAME.sfx('heart'); const x = p.x, y = p.y; GAME.fxFn(0.5, (c, q) => ART.FX.sparkle(c, x, y - 34, q, 3)); }
      },
    },
  });

  /* ============================================================ ACTIVES */
  IT('reroll_matrix', {
    kind: 'active',
    active: {
      max: 6,
      use(p) {
        const peds = G.room.props.filter((pr) => pr.item);
        if (!peds.length) return false;
        const R = rng(); const taken = [];
        for (const pr of peds) {
          const next = GAME.ItemPools.roll(pr.pool || 'treasure', R, taken.concat([pr.item]));
          if (!next) continue;
          taken.push(next); pr.item = next; pr.itemCharge = null; pr.rerollT = G.t;
          if (pr.shop && pr.price) pr.price = GAME.ItemPrice.base(next); // only shop items have a price (discount applies at purchase); free pedestals stay free
          const x = pr.x, y = pr.y + (ART.ROOMS ? ART.ROOMS.PEDESTAL_ITEM_Y : -60);
          GAME.fxFn(0.45, (c, q) => ART.FX.poof(c, x, y, q, 1.1, 4));
        }
        GAME.sfx('item'); GAME.shake(0.1);
      },
    },
  });
  IT('recall_beacon', {
    kind: 'active',
    active: {
      max: 2,
      use(p) {
        if (GAME.Floor && GAME.Floor.teleportRandom) { GAME.Floor.teleportRandom(); return; }
        const tiles = GAME.freeTiles({ awayFrom: p, minDist: 220 });
        if (!tiles.length) return false;
        const t = GAME.pick(tiles), ox = p.x, oy = p.y;
        GAME.fxFn(0.45, (c, q) => ART.FX.poof(c, ox, oy - 20, q, 1.2, 9));
        p.x = t.x; p.y = t.y; p.vx = p.vy = 0;
        Pl().buff({ id: 'recall', t: 0.05, hooks: { update(p) { if (!p.recallDone) { p.recallDone = true; p.lock = 'teleport_in'; p.lockT = 0.9; p.st = 0; } } } });
        p.recallDone = false;
      },
    },
  });
  IT('combat_stim', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        Pl().buff({ id: 'combat_stim', t: 8, mult: { damage: 1.6 }, stats: { rate: 0.4, speed: 0.1 } });
        GAME.fxFn(0.8, (c, q) => ART.FX.charge(c, G.player.x, G.player.y - 30, q, G.t));
        banner('COMBAT STIM', 'Damage up for 8 seconds');
      },
    },
  });
  // RAPID STIM — Combat Stim's twin: fire rate instead of damage
  IT('rapid_stim', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        Pl().buff({ id: 'rapid_stim', t: 8, mult: { rate: 1.9 }, stats: { speed: 0.1 } });
        GAME.fxFn(0.8, (c, q) => ART.FX.charge(c, G.player.x, G.player.y - 30, q, G.t));
        banner('RAPID STIM', 'Fire rate up for 8 seconds');
      },
    },
  });
  // PLATE FORGE — hammer out two armor hearts (Forge's starter; also in shops)
  IT('plate_forge', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        const cap = Math.max(0, 12 - p.maxHp);
        if ((p.rules && p.rules.noHearts) || p.shields >= cap) { GAME.sfx('deny'); return false; }
        p.shields = Math.min(cap, p.shields + 2);
        const x = p.x, y = p.y - 34;
        GAME.fxFn(0.6, (c, q) => { ART.FX.sparkle(c, x, y, q, 4); D.glow(c, x, y, 40 * (1 - q), P.shield.rgb, 1 - q); });
        GAME.sfx('heart'); GAME.sfx('tink'); GAME.shake(0.12);
        banner('PLATE FORGE', '+2 armor');
      },
    },
  });
  IT('emp_burst', {
    kind: 'active',
    active: {
      max: 4,
      use(p) {
        const x = p.x, y = p.y - 24;
        GAME.fxFn(0.7, (c, q) => {
          const R = 30 + A.easeOut(q) * 720;
          c.save(); c.globalAlpha = 1 - q;
          c.beginPath(); D.ell(c, x, y, R, R * 0.7); c.lineWidth = 10 * (1 - q) + 2; c.strokeStyle = `rgba(${P.plasma.rgb},0.5)`; c.stroke();
          c.lineWidth = 3; c.strokeStyle = P.plasma.core; c.stroke();
          c.restore();
          if (q < 0.3) D.glow(c, x, y, 120, P.plasma.rgb, 1 - q / 0.3);
        });
        for (const e of liveEnemies()) { const wasInv = e.invuln; e.invuln = false; GAME.damageEnemy(e, 22 + p.stats.damage * 2, { status: { freeze: 1.2 } }); if (!e.dead) e.invuln = wasInv; }
        for (const s of G.room.shots) if (s.team === 'enemy') s.life = 0;
        GAME.shake(0.5); GAME.sfx('boom');
      },
    },
  });
  IT('holo_decoy', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        const x = p.x, y = p.y;
        G.decoy = { x, y, t: 6, until: G.t + 6 };
        Pl().buff({ id: 'decoy', t: 6, hooks: { update(p, dt) { if (G.decoy) { G.decoy.t -= dt; if (G.decoy.t <= 0) G.decoy = null; } }, enterRoom() { G.decoy = null; } } });
        const hero = ART.byId['hero.ranger'];
        GAME.fxFn(6, (c, q, t) => {
          const fl = (Math.sin(t * 37) > -0.7 ? 1 : 0.4) * (q > 0.9 ? (1 - q) * 10 : 1);
          D.glow(c, x, y - 30, 60, P.plasma.rgb, 0.5 * fl);
          c.save(); c.globalAlpha = 0.6 * fl;
          if (hero) ART.draw(c, hero, ART.makeState(hero, 'idle', t, { dir: 'down', skin: (G.player && G.player.skin) || 'ranger', time: t, flash: 0.35 }), x, y, 1);
          c.globalAlpha = 0.25 * fl; c.fillStyle = P.plasma.l;
          for (let i = 0; i < 9; i++) c.fillRect(x - 26, y - 70 + ((i * 8 + t * 40) % 72), 52, 1.2);
          c.restore();
          c.beginPath(); D.ell(c, x, y, 20, 6); c.lineWidth = 2; c.strokeStyle = `rgba(${P.plasma.rgb},${0.7 * fl})`; c.stroke();
        });
        GAME.sfx('charge');
      },
    },
  });
  IT('chrono_dilator', {
    kind: 'active',
    active: {
      max: 4,
      use(p) {
        const dur = 6;
        Pl().buff({
          id: 'chrono', t: dur,
          hooks: {
            update() {
              for (const e of liveEnemies()) e.status.freeze = Math.max(e.status.freeze || 0, 0.12);
              for (const s of G.room.shots) if (s.team === 'enemy' && !s.chrono) { s.chrono = true; s.vx *= 0.4; s.vy *= 0.4; s.life *= 2.5; }
            },
          },
        });
        GAME.fxFn(dur, (c, q, t) => {
          const a = 0.14 * (q < 0.06 ? q / 0.06 : q > 0.88 ? (1 - q) / 0.12 : 1);
          c.save(); c.fillStyle = `rgba(110,90,220,${a})`; c.fillRect(FL.x0, FL.y0, FL.x1 - FL.x0, FL.y1 - FL.y0);
          const pl = G.player, R = 40 + 6 * Math.sin(t * 4);
          c.globalAlpha = a * 4; c.translate(pl.x, pl.y - 30);
          c.beginPath(); D.circ(c, 0, 0, R); c.lineWidth = 2; c.strokeStyle = P.plasma.l; c.setLineDash([4, 6]); c.lineDashOffset = t * 30; c.stroke(); c.setLineDash([]);
          for (let i = 0; i < 12; i++) { const ang = (i / 12) * TAU; c.beginPath(); c.moveTo(Math.cos(ang) * (R - 4), Math.sin(ang) * (R - 4)); c.lineTo(Math.cos(ang) * (R + 3), Math.sin(ang) * (R + 3)); c.stroke(); }
          c.rotate(-t * 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -R * 0.75); c.lineWidth = 2.4; c.stroke();
          c.restore();
        });
        GAME.sfx('charge');
      },
    },
  });
  IT('supply_beacon', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        for (let i = 0; i < 3; i++) {
          const a = -PI / 2 + (i - 1) * 0.9, x = A.clamp(p.x + Math.cos(a) * 70, FL.x0 + 30, FL.x1 - 30), y = A.clamp(p.y + Math.sin(a) * 50 + 20, FL.y0 + 30, FL.y1 - 20);
          GAME.fxFn(0.7, (c, q) => ART.FX.strike(c, x, y, q));
          GAME.dropRandomPickup(x, y, 'room');
        }
        GAME.shake(0.2); GAME.sfx('pickup');
      },
    },
  });
  IT('scrap_converter', {
    kind: 'active',
    active: {
      max: 3,
      use(p) {
        let idx = -1;
        for (let i = p.items.length - 1; i >= 0; i--) { const d = GAME.Items.defs[p.items[i]]; if (d && d.kind !== 'trinket') { idx = i; break; } }
        if (idx < 0) return false;
        const id = p.items.splice(idx, 1)[0], def = GAME.Items.defs[id];
        if (def.familiar) { const k = p.familiars.map((f) => f.id).lastIndexOf(def.familiar); if (k >= 0) { p.familiars.splice(k, 1); p.familiars.forEach((f, i) => (f.idx = i)); } }
        if (def.stats && def.stats.maxHp) { p.maxHp = Math.max(0.5, p.maxHp - def.stats.maxHp); p.hp = Math.min(p.hp, p.maxHp); }
        Pl().recalc();
        scatter(['credit_5', 'credit_5', 'health', 'grenade', 'keycard'], p.x, p.y - 4);
        GAME.fxFn(0.45, (c, q) => ART.FX.poof(c, p.x, p.y - 40, q, 1.3, 2));
        banner('SCRAPPED', def.name);
      },
    },
  });

  /* ============================================================ FAMILIARS */
  function follow(f, dt, gap = 30, k = 8) {
    const p = G.player;
    const line = p.familiars.filter((x) => x.def.conga !== false && !x.loose);
    const i = line.indexOf(f);
    const lead = i <= 0 ? p : line[i - 1];
    const tx = lead.x, ty = lead.y + (i <= 0 ? 6 : 0);
    const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
    if (d > gap) { const m = (d - gap) * Math.min(1, k * dt); f.x += (dx / d) * m; f.y += (dy / d) * m; f.moving = m > 0.3; } else f.moving = false;
    if (Math.abs(dx) > 3) f.dir = dx > 0 ? 'right' : 'left';
  }
  const poseAfter = (f) => { if (f.atkT > 0) f.play('attack'); else f.play(f.moving ? 'move' : 'idle'); };

  GAME.Familiars.define('scout_drone', {
    init(f) { f.cd = 0; f.z = 8; },
    update(f, dt) {
      follow(f, dt, 32); f.cd -= dt; f.atkT = (f.atkT || 0) - dt;
      f.z = 8 + Math.sin(f.t * 4) * 2;
      const p = G.player;
      if (p.aim && f.cd <= 0 && !p.dead) {
        f.cd = 0.62;
        const a = GAME.aimAng(p, p.aim);
        GAME.shoot(f.x + Math.cos(a) * 8, f.y + Math.sin(a) * 4, a, 400, { team: 'player', dmg: 3.5, r: 5, z: 26, range: 300, kind: 'hero', owner: f, knock: 80 });
        f.atkT = 0.3;
      }
      poseAfter(f);
    },
  });
  GAME.Familiars.define('turret_bud', {
    init(f) { f.cd = 0.5; },
    update(f, dt) {
      follow(f, dt, 36, 5); f.cd -= dt; f.atkT = (f.atkT || 0) - dt;
      const e = nearest(f.x, f.y, 320);
      if (e && f.cd <= 0 && !G.player.dead) {
        f.cd = 0.9;
        const a = Math.atan2(e.y - 8 - f.y, e.x - f.x);
        f.dir = Math.cos(a) > 0 ? 'right' : 'left';
        GAME.shoot(f.x, f.y, a, 380, { team: 'player', dmg: 3, r: 5, z: 18, range: 340, kind: 'hero', owner: f, knock: 70 });
        f.atkT = 0.3;
      }
      poseAfter(f);
    },
  });
  GAME.Familiars.define('guardian_orb', {
    conga: false,
    init(f) { f.ang = Math.random() * TAU; f.z = 18; f.tick = 0; },
    update(f, dt) {
      const p = G.player;
      const others = p.familiars.filter((x) => x.id === 'guardian_orb'); const k = others.indexOf(f);
      f.ang += 2.9 * dt;
      const a = f.ang + (k * TAU) / Math.max(1, others.length);
      f.x = p.x + Math.cos(a) * 46; f.y = p.y - 4 + Math.sin(a) * 36; f.dir = 'down';
      f.atkT = (f.atkT || 0) - dt; f.tick -= dt;
      for (const s of G.room.shots) if (s.team === 'enemy' && !s.dead && Math.hypot(s.x - f.x, s.y - f.y) < 20) { s.life = 0; f.atkT = 0.25; GAME.sfx('tink'); }
      if (f.tick <= 0) { f.tick = 0.25; for (const e of liveEnemies()) if (Math.hypot(e.x - f.x, e.y - f.y) < e.r + 14) { GAME.damageEnemy(e, 2, {}); f.atkT = 0.25; } }
      f.play(f.atkT > 0 ? 'attack' : 'idle');
    },
  });
  GAME.Familiars.define('nibbles', {
    init(f) { f.tick = 0; f.target = null; },
    update(f, dt) {
      const p = G.player;
      f.atkT = (f.atkT || 0) - dt; f.tick -= dt;
      if (f.target && (f.target.dead || f.target.hidden || f.target.room === null)) f.target = null;
      if (!f.target) { const e = nearest(p.x, p.y, 260); if (e && !e.boss || (e && e.boss && Math.hypot(e.x - f.x, e.y - f.y) < 200)) f.target = e; }
      if (f.target && G.room.enemies.includes(f.target)) {
        f.loose = true;
        const e = f.target, dx = e.x - f.x, dy = e.y - f.y, d = Math.hypot(dx, dy);
        if (d > e.r + 6) { const sp = 270 * dt; f.x += (dx / d) * Math.min(sp, d); f.y += (dy / d) * Math.min(sp, d); f.moving = true; f.z = Math.abs(Math.sin(f.t * 14)) * 5; }
        else { f.moving = false; f.z = 0; if (f.tick <= 0) { f.tick = 0.35; GAME.damageEnemy(e, 4, { kx: dx * 2, ky: dy * 2 }); f.atkT = 0.3; GAME.sfx('splash'); } }
        if (Math.abs(dx) > 2) f.dir = dx > 0 ? 'right' : 'left';
      } else { f.target = null; f.loose = false; follow(f, dt, 28); f.z = f.moving ? Math.abs(Math.sin(f.t * 12)) * 4 : 0; }
      poseAfter(f);
    },
  });
  GAME.Familiars.define('laser_wisp', {
    init(f) { f.cd = 1; f.beam = null; f.z = 14; },
    update(f, dt) {
      follow(f, dt, 34); f.cd -= dt; f.z = 14 + Math.sin(f.t * 3) * 3;
      if (f.beam) {
        f.beam.t -= dt; f.beam.tick -= dt;
        if (f.beam.e.dead || f.beam.t <= 0) f.beam = null;
        else if (f.beam.tick <= 0) { f.beam.tick = 0.08; GAME.damageEnemy(f.beam.e, 1.6, {}); }
      } else if (f.cd <= 0 && !G.player.dead) {
        const e = nearest(f.x, f.y, 270);
        if (e) { f.beam = { e, t: 0.3, tick: 0 }; f.cd = 1.4; GAME.sfx('laser'); }
      }
      f.play(f.beam ? 'attack' : f.moving ? 'move' : 'idle');
    },
    draw(c, f) {
      if (f.art) ART.draw(c, f.art, ART.makeState(f.art, f.anim, f.st, { time: f.t }), f.x, f.y - f.z, 1);
      if (f.beam) { const e = f.beam.e; ART.FX.laser(c, f.x, f.y - f.z - 22, e.x, e.y - 18 - (e.z || 0), G.t, 0.38, 'hero'); }
    },
  });
  GAME.Familiars.define('patch', {
    update(f, dt) { follow(f, dt, 30); f.atkT = (f.atkT || 0) - dt; poseAfter(f); },
  });

  IT('scout_drone', { kind: 'familiar', familiar: 'scout_drone' });
  IT('guardian_orb', { kind: 'familiar', familiar: 'guardian_orb' });
  IT('turret_bud', { kind: 'familiar', familiar: 'turret_bud' });
  IT('nibbles', { kind: 'familiar', familiar: 'nibbles' });
  IT('laser_wisp', { kind: 'familiar', familiar: 'laser_wisp' });
  IT('patch', {
    kind: 'familiar', familiar: 'patch',
    hooks: {
      roomClear(p) {
        p.patchCount = (p.patchCount || 0) + 1;
        if (p.patchCount >= 3) {
          p.patchCount = 0;
          const f = p.familiars.find((x) => x.id === 'patch'); if (!f) return;
          f.atkT = 0.6;
          GAME.spawnPickup(Math.random() < 0.35 ? 'health' : 'health_half', f.x, f.y, { vx: 0, vy: 30 });
        }
      },
    },
  });

  /* ============================================================ CONSUMABLES */
  // ---- data shards: instant one-shot effects
  const SHARDS = [
    { name: 'EYE SHARD', sub: 'Floor map revealed', use(p) { if (G.run) { if (G.run.floor) G.run.floor.revealed = true; G.run.mapRevealedFloor = G.run.floorNum; } } },
    { name: 'STAR SHARD', sub: 'Active item fully charged', use(p) { if (p.active) p.active.charge = p.active.max; else { p.credits = Math.min(99, p.credits + 5); return 'No active item: +5 credits'; } } },
    {
      name: 'TOWER SHARD', sub: 'Orbital barrage incoming',
      use(p) {
        let n = 0, acc = 0;
        Pl().buff({
          id: 'tower', t: 2.2,
          hooks: {
            update(p, dt) {
              acc += dt;
              while (n < 7 && acc > 0.25 * (n + 1)) {
                n++;
                const foes = liveEnemies();
                const tgt = foes.length && Math.random() < 0.75 ? GAME.pick(foes) : (GAME.pick(GAME.freeTiles({ awayFrom: p, minDist: 120 })) || { x: 480, y: 300 });
                const x = tgt.x + GAME.rand(-10, 10), y = tgt.y + GAME.rand(-6, 6);
                GAME.fxFn(0.7, (c, q) => ART.FX.strike(c, x, y, q));
                for (const e of liveEnemies()) if (Math.hypot(e.x - x, e.y - y) < 52) GAME.damageEnemy(e, 25, {});
                GAME.shake(0.2); GAME.sfx('boom');
              }
            },
          },
        });
      },
    },
    {
      name: 'WAVE SHARD', sub: 'Shockwave',
      use(p) {
        const x = p.x, y = p.y;
        GAME.fxFn(0.5, (c, q) => ART.FX.shockwave(c, x, y, q, 260));
        for (const e of liveEnemies()) { const d = Math.hypot(e.x - x, e.y - y), a = Math.atan2(e.y - y, e.x - x); GAME.damageEnemy(e, 15, { kx: Math.cos(a) * 520, ky: Math.sin(a) * 520 }); }
        for (const s of G.room.shots) if (s.team === 'enemy') s.life = 0;
        GAME.shake(0.4); GAME.sfx('boom');
      },
    },
  ];
  GAME.Pickups.define('data_shard', {
    art: 'pickup.data_shard',
    collect(pk, p) {
      const S = SHARDS[(pk.variant || 0) % SHARDS.length];
      const r = S.use(p);
      banner(S.name, typeof r === 'string' ? r : S.sub);
      GAME.sfx('item');
      return true;
    },
  });

  // ---- stims: unknown until swallowed, mapping fixed per run
  const STIMS = {
    heal: { name: 'Full Heal', apply: (p) => { p.hp = p.maxHp; } },
    dmg: { name: 'Damage Up', apply: (p) => { p.base.damage += 0.5; } },
    rate: { name: 'Fire Rate Up', apply: (p) => { p.base.rate += 0.25; } },
    speed: { name: 'Speed Up', apply: (p) => { p.base.speed += 0.12; } },
    range: { name: 'Range Up', apply: (p) => { p.base.range += 45; } },
    luck: { name: 'Luck Up', apply: (p) => { p.base.luck += 1; } },
    shield: { name: 'Shield Surge', apply: (p) => { p.shields = Math.min(12 - p.maxHp, p.shields + 1); } },
    nades: { name: 'Grenade Cache', apply: (p) => { p.grenades = Math.min(99, p.grenades + 2); } },
    slow: { name: 'Speed Down', bad: true, apply: (p) => { p.base.speed = Math.max(0.6, p.base.speed - 0.1); } },
    jitter: { name: 'Fire Rate Down', bad: true, apply: (p) => { p.base.rate = Math.max(1.2, p.base.rate - 0.2); } },
    sick: { name: 'Bad Batch', bad: true, apply: (p) => { if (p.hp > 0.5) p.hp -= 0.5; else p.shields += 0.5; } },
  };
  function stimMap() {
    if (!G.run) return Object.keys(STIMS).slice(0, 6);
    if (!G.run.stimMap) {
      const R = rng();
      const good = R.shuffle(Object.keys(STIMS).filter((k) => !STIMS[k].bad));
      const bad = R.shuffle(Object.keys(STIMS).filter((k) => STIMS[k].bad));
      G.run.stimMap = R.shuffle(good.slice(0, 4).concat(bad.slice(0, 2)));
      G.run.stimKnown = {};
    }
    return G.run.stimMap;
  }
  GAME.Pickups.define('stim_capsule', {
    art: 'pickup.stim_capsule',
    collect(pk, p) {
      const v = (pk.variant || 0) % 6, key = stimMap()[v], S = STIMS[key];
      S.apply(p);
      if (G.run && G.run.stimKnown) G.run.stimKnown[v] = key;
      Pl().recalc();
      banner(S.name.toUpperCase(), S.bad ? 'Ugh.' : 'Stim capsule');
      if (S.bad) { p.lock = 'sad'; p.lockT = 0.9; p.st = 0; GAME.sfx('deny'); } else GAME.sfx('heart');
      return true;
    },
  });
  GAME.stimName = (variant) => { const k = G.run && G.run.stimKnown && G.run.stimKnown[variant]; return k ? STIMS[k].name : '???'; };

  // ---- salvage: tiny passive trinkets (hidden items, never in pools)
  const SALV = [
    { id: 'salvage_dogtag', name: 'Dog Tag', effect: 'Luck up · sometimes shrug off a hit', stats: { luck: 1 }, hooks: { beforeHurt(p) { if (Math.random() < 0.1) { GAME.sfx('tink'); return false; } } } },
    { id: 'salvage_fang', name: 'Hive Fang', effect: 'Damage up · shots may poison', stats: { damage: 0.3 }, hooks: { shot(p, s) { if (Math.random() < 0.12) { s.status = s.status || {}; s.status.poison = 3; } } } },
    { id: 'salvage_spanner', name: 'Bent Spanner', effect: '+1 grenade every 3 rooms', hooks: { roomClear(p) { p.spanner = (p.spanner || 0) + 1; if (p.spanner >= 3) { p.spanner = 0; p.grenades = Math.min(99, p.grenades + 1); GAME.sfx('pickup'); } } } },
    { id: 'salvage_duck', name: 'Space Duck', effect: 'Luck + speed up. Quack.', stats: { luck: 1, speed: 0.06 } },
  ];
  SALV.forEach((s, i) => GAME.Items.define(s.id, Object.assign({ art: 'pickup.salvage', variant: i, kind: 'trinket' }, s)));
  GAME.Pickups.define('salvage', {
    art: 'pickup.salvage',
    collect(pk, p) {
      const S = SALV[(pk.variant || 0) % SALV.length];
      p.items.push(S.id);
      Pl().recalc();
      if (G.run) G.run.itemsTaken.push(S.id);
      banner(S.name.toUpperCase(), S.effect);
      GAME.sfx('pickup');
      return true;
    },
  });

  /* ============================================================ POOLS + PRICES */
  const STAT = ['overclock', 'hollow_point', 'servo_boots', 'long_barrel', 'ration', 'nebula_fizz', 'mutagen', 'heavy_plating', 'lucky_chip', 'adrenal'];
  const SHOT = ['tri_barrel', 'quad_array', 'seeker', 'ricochet', 'piercer', 'cryo', 'toxin', 'incendiary', 'arc_coil', 'splitter', 'wave_emitter', 'flak_choke', 'gyro_ring', 'rocket_pod', 'ring_projector'];
  const BIG = ['plasma_lance', 'charge_coil', 'orbital_uplink', 'arc_blade', 'mega_slug', 'phase_rounds'];
  const DEF = ['aegis', 'jump_jets', 'mag_gauntlet', 'scanner_visor', 'quartermaster_card', 'cluster_charges', 'sticky_charges', 'nano_repair', 'infinite_ordnance', 'skeleton_keycard'];
  const ACT = ['reroll_matrix', 'recall_beacon', 'combat_stim', 'rapid_stim', 'emp_burst', 'holo_decoy', 'chrono_dilator', 'supply_beacon', 'scrap_converter', 'plate_forge'];
  const FAM = ['scout_drone', 'guardian_orb', 'turret_bud', 'nibbles', 'laser_wisp', 'patch'];

  const Pools = (GAME.ItemPools = {
    treasure: SHOT.concat(BIG, FAM, ['aegis', 'jump_jets', 'cluster_charges', 'sticky_charges', 'infinite_ordnance', 'skeleton_keycard'], ['reroll_matrix', 'emp_burst', 'chrono_dilator', 'combat_stim', 'rapid_stim'], ['overclock', 'hollow_point', 'mutagen']),
    shop: ['mag_gauntlet', 'scanner_visor', 'quartermaster_card', 'nano_repair', 'cluster_charges', 'sticky_charges', 'lucky_chip', 'ration', 'servo_boots', 'patch', 'turret_bud', 'infinite_ordnance', 'skeleton_keycard'].concat(ACT),
    boss: STAT.concat(['aegis', 'long_barrel']),
    secret: BIG.concat(['gyro_ring', 'ring_projector', 'jump_jets', 'mutagen', 'nibbles']),
  });
  Pools.all = [...new Set(STAT.concat(SHOT, BIG, DEF, ACT, FAM))];
  Pools.roll = (pool, R, exclude = []) => {
    R = R || rng();
    const list = Array.isArray(pool) ? pool : Pools[pool] || Pools.treasure;
    const p = G.player;
    const owned = new Set(p ? p.items.concat(p.active ? [p.active.id] : []) : []);
    if (G.run && !G.run.seenItems) G.run.seenItems = new Set();
    const seen = G.run ? G.run.seenItems : new Set();
    const smart = GAME.Combos && GAME.Combos.on(); // SMART COMBOS: never offer an item that would do nothing, or copy your kit
    const ok = (id) => GAME.Items.defs[id] && !owned.has(id) && !exclude.includes(id) && !(smart && !GAME.Combos.offer(id, p));
    let cand = list.filter((id) => ok(id) && !seen.has(id));
    if (!cand.length) cand = list.filter(ok);
    if (!cand.length) cand = Pools.all.filter(ok);
    if (!cand.length) return 'overclock';
    const id = cand[Math.floor(R() * cand.length)];
    seen.add(id);
    return id;
  };
  const CHEAP = ['ration', 'lucky_chip', 'servo_boots', 'mag_gauntlet', 'scanner_visor', 'nano_repair'];
  const PRICEY = BIG.concat(['quad_array', 'mutagen', 'quartermaster_card', 'reroll_matrix', 'infinite_ordnance', 'skeleton_keycard']);
  GAME.ItemPrice = (id) => Math.max(1, Math.round(GAME.ItemPrice.base(id) * (G.run && G.run.shopDiscount ? G.run.shopDiscount : 1)));
  GAME.ItemPrice.base = (id) => {
    const def = GAME.Items.defs[id]; if (!def) return 15;
    if (CHEAP.includes(id)) return 10;
    if (PRICEY.includes(id)) return 20;
    if (def.kind === 'active') return def.active && def.active.max >= 5 ? 20 : 15;
    return 15;
  };

  // once you have an infinite supply, those pickups stop dropping (they turn into credits)
  const spawnP = GAME.spawnPickup;
  GAME.spawnPickup = (type, x, y, o = {}) => spawnP(!o.price && GAME.unneeded && GAME.unneeded(type) ? 'credit_1' : type, x, y, o);
})();
