/* =====================================================================
   SMART COMBOS — items that meet do something together.
   One switch: G.settings.smart (pause menu → SMART COMBOS; saved as ranger.save.smart;
   ?smart=0|1 in the URL overrides it without saving). Off = the game exactly as it was:
   every hook into player.js / items.js / characters.js / core.js asks C.on() first.
   No item name, effect text or banner changes here: the items just behave together.

   The rules come from COMBO_QUESTIONS.md and the answers exported from combolab.html:
     WEAPONS   two weapon items fuse (F1–F6); Hollow's maul fuses with his FIRST weapon item and
               his soul fuses the rest (F7, F8); Fuse's launcher → mortar / boomerang bomb / mega
               bomb (F9); Hybrid fuses like Charge Coil (F10); Wire's Buddy is the Orbital reticle (F11).
               Once you hold a fusion no more weapons are offered (G2); with 3+ anyway, the newest two fuse (G3).
     COUNT     Tri / Quad / Flak make copies of whatever you fire (beams, strikes, blades); Tri + Quad = 5;
               Flak multiplies with them (+3, +2, +2, +1, +1 pellets per multishot round, each weaker);
               Broker's triple counts as a Tri-Barrel (C1–C15).
     PATH      Seeker / Wave / Ricochet / Gyro bend, wave, bounce or orbit every weapon (P1–P22).
     ON-HIT    Splitter / Arc Coil / Rocket Pod / statuses fire from beams, strikes, blades and the maul,
               once per enemy every 0.4 s on things that touch constantly (G9, H1–H13).
     BODY      Piercer / Phase let strikes reach burrowed enemies; Mega Slug grows strikes; Ring Projector
               adds rings (B3–B16).
     STATS     fire rate / range / shot speed mean something on every weapon (S1–S9); Overclock heats per
               shot, swing, strike or second of beam (S7, S8).
     PRICES    each mod's fire-rate cut is tuned per weapon (G6); only the biggest cut applies (C16).
     OFFERS    items that would do nothing, or copy a character's kit, are not offered (rule 9/10, K1).
   EXPORTS GAME.Combos: on(), set(on), resolve(p), kind(w), penalty(def, w, p), offer(id, p), mods(p),
     volley(p, v), heat(p, s), split(p, s, e), gyroShot(p, s), rocketShot(p, s), bombRound(s, p)
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL, PI = Math.PI, TAU = PI * 2;
  const C = (GAME.Combos = {});
  const Pl = () => GAME.Player;
  C.count = { strikes: 0, pellets: 0, blasts: 0, rings: 0, blades: 0, slams: 0 }; // for tools/smarttest.html

  /* ============================================================ THE SWITCH */
  (function init() {
    let v = true;
    try { if (GAME.Save && GAME.Save.get().smart === false) v = false; } catch (e) {}
    try { const q = new URLSearchParams(location.search); if (q.has('smart')) v = q.get('smart') !== '0'; } catch (e) {}
    G.settings.smart = v;
  })();
  C.on = () => G.settings.smart !== false;
  C.set = (on) => {
    G.settings.smart = !!on;
    if (GAME.Save) { const s = GAME.Save.get(); s.smart = !!on; GAME.Save.set(s); }
    if (G.player && GAME.eachPlayer) GAME.eachPlayer(() => Pl().recalc());
  };

  /* ============================================================ HELPERS */
  const WEAPON_ITEM = { plasma_lance: 'laser', charge_coil: 'charge', orbital_uplink: 'orbital', arc_blade: 'blade' };
  C.WEAPON_ITEM = WEAPON_ITEM;
  const beamAng = (p, B) => (B.ang != null ? B.ang : GAME.aimAng(p, B.dir)); // a beam keeps the angle it went off at
  const angDiff = (a, b) => { let d = a - b; while (d > PI) d -= TAU; while (d < -PI) d += TAU; return d; };
  const foes = (hidden) => (G.room ? G.room.enemies.filter((e) => !e.dead && e.active && !e.intangible && (hidden || !e.hidden)) : []);
  function nearest(x, y, maxD = 1e9, except) { let b = null, bd = maxD; for (const e of foes()) { if (e === except) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; b = e; } } return b; }
  function segDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1; const t = A.clamp(((px - x1) * dx + (py - y1) * dy) / L); return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t)); }
  // segment (ground coords + height z) vs the enemy's drawn body
  function touches(e, x1, y1, x2, y2, z, w) {
    const B = GAME.enemyBody && GAME.enemyBody(e);
    if (!B) return segDist(e.x, e.y - (e.hitY || 0), x1, y1, x2, y2) < (e.hitR || e.r) + w;
    const r = B.circle ? B.r : (B.rx + B.ry) / 2;
    return segDist(B.cx, B.cy, x1, y1 - z, x2, y2 - z) < r + w;
  }
  // the rifle's real muzzle (or Buddy, for Wire)
  const MUZZLE = { right: [30, -2, 24], left: [-30, -2, 24], down: [8, 12, 14], up: [16, -26, 34] };
  function muzzle(p, aim) {
    const dm = p.drone && GAME.Characters && GAME.Characters.droneMuzzle(p, aim); if (dm) return dm;
    if (ART.HERO && ART.HERO.muzzle) { const body = p.anim === 'walk_shoot' || p.anim === 'walk' || p.anim === 'fly' ? p.body : aim; const m = ART.HERO.muzzle(body, aim || 'down', p.skin); return { x: p.x + m.x, y: p.y + m.y + 20, z: 20 + (p.flying ? 10 : 0) }; }
    const m = MUZZLE[aim] || MUZZLE.down; return { x: p.x + m[0], y: p.y + m[1], z: m[2] };
  }
  // statuses at the beam odds (H14: lower than bullets)
  function status(p) {
    const st = {}, L = p.stats.luck;
    if (p.flags.has('freeze') && Math.random() < 0.12 + L * 0.02) st.freeze = 2;
    if (p.flags.has('poison') && Math.random() < 0.14 + L * 0.02) st.poison = 3;
    if (p.flags.has('burn') && Math.random() < 0.14 + L * 0.02) st.burn = 2.5;
    return st;
  }
  // damage that can also reach a burrowed / hidden enemy (B3)
  function hurt(e, dmg, o = {}, hidden) {
    if (e.dead) return false;
    if (hidden && e.hidden) { e.hidden = false; const r = GAME.damageEnemy(e, dmg, o); if (!e.dead) e.hidden = true; return r; }
    return GAME.damageEnemy(e, dmg, o);
  }
  // G9: things that touch constantly trigger an on-hit effect once per enemy every 0.4 s
  function ready(e, key) { const pr = (e.sxProc = e.sxProc || {}); if (G.t - (pr[key] ?? -9) < 0.4) return false; pr[key] = G.t; return true; }
  const has = (p, id) => p.items.includes(id);

  /* ---- what you carry */
  C.mods = (p) => {
    const it = new Set(p.items), F = p.flags;
    const tri = it.has('tri_barrel') || !!(p.rules && p.rules.coins && !p.isTwin), quad = it.has('quad_array'); // C15: Broker's triple is a Tri-Barrel
    return {
      tri, quad, rounds: tri && quad ? 5 : quad ? 4 : tri ? 3 : 1, flak: it.has('flak_choke'),
      seeker: F.has('homing'), wave: F.has('wave'), ricochet: F.has('bounce'), gyro: it.has('gyro_ring'),
      piercer: F.has('pierce'), phase: F.has('spectral'), splitter: F.has('split'), arc: F.has('chain'),
      rocket: it.has('rocket_pod'), ring: it.has('ring_projector'), mega: it.has('mega_slug'),
      cluster: it.has('cluster_charges'), sticky: it.has('sticky_charges'),
    };
  };
  const NONE = { rounds: 1 };
  // C13: Flak multiplies with Tri / Quad: +3 for the first round, +2 for the 2nd and 3rd, +1 for the 4th and 5th
  const flakBonus = (rounds) => (rounds > 1 ? [3, 2, 2, 1, 1].slice(0, rounds).reduce((a, b) => a + b, 0) : 0);
  // copies of whatever the weapon fires: Tri / Quad full damage, Flak pellets at 60% (and weaker the more there are)
  function copies(M, flakBase = 5) {
    if (M.flak) { const n = flakBase + flakBonus(M.rounds); return { n, flak: true, dmgK: 0.6 * Math.sqrt(flakBase / n) }; }
    return { n: M.rounds || 1, flak: false, dmgK: 1 };
  }
  // where n strikes / pillars land around a point (triangle, square, pentagon) or a Flak scatter
  function pattern(n, R, flak) {
    if (n <= 1) return [[0, 0]];
    if (flak) return Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + Math.random() * 0.6, d = R * Math.sqrt((i + 0.5) / n); return [Math.cos(a) * d, Math.sin(a) * d * 0.75]; });
    return Array.from({ length: n }, (_, i) => { const a = -PI / 2 + (i * TAU) / n; return [Math.cos(a) * R, Math.sin(a) * R * 0.75]; });
  }
  // S5: range and shot speed charge a beam faster
  const chargeK = (p) => A.clamp(Math.max(0.5, p.stats.shotSpeed) * Math.sqrt(p.stats.range / 330), 1, 2.6); // only ever faster
  // S3 / B4: Orbital blasts grow with range and size
  const blastR = (p) => 56 * Math.pow(Math.max(0.6, p.stats.size), 0.8) * Math.pow(p.stats.range / 330, 0.6);

  /* ---- little room-bound things that need a per-frame update (rings, ripples, falling rockets) */
  const ents = () => (G.room ? (G.room.sxEnts = G.room.sxEnts || []) : []);
  function addEnt(update) { if (G.room) ents().push({ update }); }
  C.tick = (dt) => {
    if (!G.room || C.lastT === G.t) return; C.lastT = G.t;
    const L = ents(); if (!L.length) return;
    G.room.sxEnts = L.filter((e) => e.update(dt) !== false);
  };
  const pu = Pl().update;
  Pl().update = (dt) => { pu(dt); C.tick(dt); };

  /* ============================================================ WHICH WEAPON YOU FIRE */
  const SINGLE = { laser: 'sx_laser', charge: 'sx_charge', orbital: 'sx_orbital', blade: 'sx_blade' };
  const PAIR = { 'charge+laser': 'sx_lancecoil', 'laser+orbital': 'sx_lanceorb', 'blade+laser': 'sx_lanceblade', 'charge+orbital': 'sx_coilorb', 'blade+charge': 'sx_coilblade', 'blade+orbital': 'sx_orbblade' };
  const FUSE_W = { orbital: 'sx_mortar', blade: 'sx_bombblade', charge: 'sx_megabomb' };
  function pairOf(ws) {
    ws = [...new Set(ws)].slice(-2);
    if (!ws.length) return null;
    if (ws.length === 1) return SINGLE[ws[0]];
    return PAIR[ws.slice().sort().join('+')];
  }
  C.resolve = (p) => {
    const iw = p.items.map((id) => WEAPON_ITEM[id]).filter(Boolean); // in pickup order
    const inn = p.innate && p.innate.weapon;
    if (p.buffs.some((b) => b.id === 'soul')) return pairOf(iw) || 'soulgun'; // F8: the soul fuses every weapon item
    if (inn === 'maul') { p.maulFuse = iw[0] || null; return 'sx_maul'; } // F7: the body keeps the first one
    if (inn === 'launcher') { const w = iw.filter((x) => x !== 'laser').slice(-1)[0]; return w ? FUSE_W[w] : 'launcher'; }
    if (inn === 'charge') { const w = iw.filter((x) => x !== 'charge').slice(-1)[0]; return w ? PAIR[['charge', w].sort().join('+')] : 'sx_charge'; } // F10
    return pairOf(iw) || 'gun';
  };
  const KIND = { gun: 'bullets', soulgun: 'bullets', launcher: 'bullets', sx_laser: 'beam', sx_charge: 'charge', sx_orbital: 'orbital', sx_blade: 'blade', sx_maul: 'maul' };
  C.kind = (w) => KIND[w] || 'fusion';

  /* ============================================================ PRICES (G6 + C16) */
  const PEN = {
    tri_barrel: { bullets: 0.88, beam: 0.88, charge: 0.9, orbital: 0.85, blade: 1, maul: 1, fusion: 0.9 },
    quad_array: { bullets: 0.78, beam: 0.8, charge: 0.85, orbital: 0.8, blade: 1, maul: 1, fusion: 0.85 },
    flak_choke: { bullets: 0.5, beam: 0.4, charge: 0.8, orbital: 0.8, blade: 0.85, maul: 1, fusion: 0.75 },
    rocket_pod: { bullets: 0.6, launcher: 0.75, beam: 0.85, charge: 0.85, orbital: 0.7, blade: 0.9, maul: 0.85, fusion: 0.8 },
    ring_projector: { bullets: 0.72, beam: 1, charge: 0.85, orbital: 0.85, blade: 0.9, maul: 1, fusion: 0.85 },
  };
  // {live, rate}: is this tied price charged on this weapon, and how big is its fire-rate cut
  C.penalty = (def, weapon, p) => {
    const kind = C.kind(weapon);
    if (def === p.innate) return { live: true, rate: (def.tied.mult && def.tied.mult.rate) || 1 }; // Broker's triple shows up on every weapon
    const row = PEN[def.id];
    if (row) { const r = weapon === 'launcher' && row.launcher != null ? row.launcher : row[kind] ?? 1; return { live: r < 1, rate: r }; }
    return { live: kind !== 'maul', rate: 1 }; // range sweeteners (Ricochet, Wave, Phase, Gyro): not on Hollow's body
  };

  /* ============================================================ OFFERS (rule 9, rule 10, K1, G2) */
  const KIT = { phantom: ['phase_rounds', 'jump_jets'], hybrid: ['jump_jets', 'charge_coil'], broker: ['tri_barrel'], fuse: ['phase_rounds', 'plasma_lance'] };
  const BLOCK = {
    sx_laser: ['piercer', 'ring_projector', 'long_barrel'], sx_charge: ['piercer', 'phase_rounds'], sx_orbital: ['ricochet'], sx_blade: ['piercer', 'phase_rounds'],
    sx_lancecoil: ['piercer', 'phase_rounds', 'ring_projector'], sx_lanceorb: ['ricochet'], sx_lanceblade: ['piercer', 'phase_rounds'],
    sx_coilorb: ['ricochet'], sx_coilblade: ['piercer', 'phase_rounds'], sx_orbblade: ['ricochet'], sx_mortar: ['ricochet'], sx_bombblade: ['piercer'], sx_megabomb: ['piercer'],
  };
  const weaponCount = (p) => p.items.filter((id) => WEAPON_ITEM[id]).length + (p.innate && (p.innate.weapon === 'launcher' || p.innate.weapon === 'charge') ? 1 : 0);
  C.offer = (id, p) => {
    if (!p) return true;
    if ((KIT[p.charId] || []).includes(id)) return false;
    if (WEAPON_ITEM[id] && weaponCount(p) >= 2) return false;
    if ((BLOCK[p.weapon] || []).includes(id)) return false;
    if ((id === 'ricochet' && has(p, 'gyro_ring')) || (id === 'gyro_ring' && has(p, 'ricochet'))) return false; // P20
    return true;
  };

  /* ============================================================ OVERCLOCK (S7, S8) */
  // weapons report how much firing they did; Overclock heats from that instead of the held trigger
  C.heat = (p, secs) => { if (!C.on() || !has(p, 'overclock')) return; p.heatAdd = (p.heatAdd || 0) + secs; p.heatHold = Math.max(p.heatHold || 0, G.t + Math.min(secs, 1.2) + 0.05); };

  /* ============================================================ RIFLE + LAUNCHER (bullets) */
  // C12–C15: Tri + Quad = 5 rounds; Flak multiplies with them; order never matters
  C.volley = (p, v) => {
    if (v.beam) return;
    const M = C.mods(p);
    if (M.flak) { const n = 5 + flakBonus(M.rounds); v.count = n; if (n > 5) v.dmg *= Math.sqrt(5 / n); v.spread = Math.min(0.12, 0.62 / (n - 1)); }
    else if (M.rounds > 1) { v.count = M.rounds; v.spread = M.rounds === 3 ? 0.17 : M.rounds === 4 ? 0.13 : 0.12; }
  };
  // split pellets (H10: they inherit every path + on-hit effect, but never split again; H13: off an orbit they fly outward)
  C.pellet = (p, x, y, z, ang, sp, dmg, r, skip) => {
    const flags = {}; p.flags.forEach((f) => { if (f !== 'split') flags[f] = true; });
    const s = GAME.shoot(x, y, ang, sp, { team: 'player', dmg, r, z, range: 160, kind: 'hero', owner: p, flags });
    if (!s) return null;
    s.isSplit = true; if (skip) s.hit.add(skip); C.count.pellets++;
    if (Pl().applyFlags) Pl().applyFlags(s, p);
    return s;
  };
  C.split = (p, s, e) => {
    if (s.isSplit) return;
    let angs, sp;
    if (s.orb) { const a = Math.atan2(s.y - p.y, s.x - p.x); angs = [a - 0.35, a + 0.35]; sp = 430 * p.stats.shotSpeed * 0.8; }
    else { const a = Math.atan2(s.vy, s.vx); angs = [a + PI / 2, a - PI / 2]; sp = Math.hypot(s.vx, s.vy) * 0.8; }
    angs.forEach((b) => C.pellet(p, s.x, s.y, s.z, b, sp, s.dmg * 0.5, s.r * 0.7, e));
  };
  // Gyro Ring: copies spread around the circle (C11), Seeker breaks them off (P18), Wave pulses (P19),
  // range widens the orbit (P21), rockets keep their look and point along the orbit (X1)
  C.gyroShot = (p, s) => {
    const M = C.mods(p), n = s.vn || 1, i = s.vi || 0;
    const a0 = (s.vang != null ? s.vang : Math.atan2(s.vy, s.vx)) + (n > 1 ? (i * TAU) / n : 0);
    const prev = s.onUpdate; // homing / wave from the flags: they take over once a shot breaks off
    s.orb = { a: a0, r: 16 }; s.vx = 0; s.vy = 0; s.life = 2.8; s.range = 1e6; s.flags.spectral = true; s.knock = 60; s.gyro = true;
    const spin = 4.2 * (p.stats.shotSpeed || 1), R0 = (58 + (p.stats.size - 1) * 10) * (1 + Math.max(0, p.stats.range - 330) / 500);
    s.onUpdate = (s, dt) => {
      if (!s.orb) { if (prev) prev(s, dt); return; }
      s.orb.a += spin * dt; s.orb.r = Math.min(R0, s.orb.r + 170 * dt);
      const R = s.orb.r + (M.wave ? Math.sin(s.t * 5 + i * 1.7) * 18 : 0);
      s.x = p.x + Math.cos(s.orb.a) * R; s.y = p.y - 2 + Math.sin(s.orb.a) * R * 0.8;
      if (M.seeker) {
        const e = nearest(s.x, s.y, 90);
        if (e) { const a = Math.atan2(e.y - 10 - s.y, e.x - s.x), sp = 430 * p.stats.shotSpeed; s.orb = null; s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; s.range = s.traveled + 320; s.life = s.t + 1.6; }
      }
    };
    s.draw = (c, s) => {
      const ang = s.orb ? s.orb.a + PI / 2 : Math.atan2(s.vy, s.vx);
      if (s.isRocket) return ART.FX.rocket(c, s.x, s.y - s.z, ang, s.t, true);
      if (s.r > 8.5) { c.save(); c.translate(s.x, s.y - s.z); c.scale(s.r / 7.4, s.r / 7.4); ART.FX.shot(c, 0, 0, ang, 'hero_charged', s.t); c.restore(); }
      else ART.FX.shot(c, s.x, s.y - s.z, ang, s.kind, s.t);
    };
  };
  C.rocketShot = (p, s) => {
    s.isRocket = true;
    if (!s.orb) { s.vx *= 0.7; s.vy *= 0.7; s.accel = 1.8; }
    s.r = Math.max(s.r, 7);
    if (!s.gyro) s.draw = (c, s) => ART.FX.rocket(c, s.x, s.y - s.z, Math.atan2(s.vy, s.vx), s.t, true);
  };

  /* ============================================================ BOMBS (Fuse) */
  // one bomb blast: never hurts you; Cluster throws mini bombs, Sticky is handled where bombs hit (B16)
  function blast(p, x, y, r, dmg, M, o = {}) {
    C.count.blasts++;
    GAME.explode(x, y, { r, dmg, playerDmg: 0, scale: 0.72 * Math.max(0.6, r / 60), shake: o.shake ?? 0.18, hitstop: 0, name: 'a bomb round' });
    if (M.cluster && !o.mini) for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + PI / 4 + Math.random() * 0.4, sp = 170 + Math.random() * 60;
      const s = GAME.shoot(x, y, a, sp, { team: 'player', dmg: dmg * 0.35, r: 5, z: 6, range: 90, life: 1.2, kind: 'hero', owner: p, flags: { spectral: true } });
      if (!s) continue;
      s.vz = 150; s.gravity = 520;
      s.draw = (c, s) => { c.save(); c.translate(s.x, s.y - s.z); c.scale(0.55, 0.55); if (ART.HERO && ART.HERO.grenade) ART.HERO.grenade(c, 0, 0, Math.floor(s.t * 20) % 2 === 0); c.restore(); };
      s.onEnd = (s, why) => { if (why !== 'deflect') blast(p, s.x, s.y, r * 0.55, dmg * 0.35, M, { mini: true, shake: 0.06 }); };
    }
  }
  C.blast = blast;
  // Sticky: a bomb that touches an enemy grabs on and goes off a moment later (+15 damage)
  function stick(p, e, x, y, r, dmg, M) {
    const ox = (x - e.x) * 0.5, oy = (y - e.y) * 0.5; let lx = x, ly = y;
    GAME.sfx('splash');
    GAME.fxFn(0.55, (c, q) => { if (!e.dead) { lx = e.x + ox; ly = e.y + oy; } if (ART.CREW_FX && ART.CREW_FX.bombRound) ART.CREW_FX.bombRound(c, lx, ly - 14, q * 2, 0, 0.9); });
    GAME.after(0.55, () => { if (!e.dead) { lx = e.x + ox; ly = e.y + oy; } blast(p, lx, ly, r, dmg + 15, M); });
  }
  // B15 + B16 on Fuse's ordinary rounds (called right after characters.js bombRound)
  C.bombRound = (s, p, o = {}) => {
    const M = C.mods(p);
    if (M.rocket && !o.noRocket) { // rocket bombs: straight, fast, bigger blast
      const hop = s.onUpdate, z = s.z; s.vx *= 1.7; s.vy *= 1.7; s.accel = 1.2; s.range = p.stats.range;
      s.onUpdate = (s, dt) => { if (hop) hop(s, dt); s.z = z; };
      s.draw = (c, s) => ART.FX.rocket(c, s.x, s.y - s.z, Math.atan2(s.vy, s.vx), s.t, true);
    }
    const k = (s.blastK || 1) * (M.rocket && !o.noRocket ? 1.4 : 1);
    const oh = s.onHit; s.onHit = (s, e) => { s.lastHit = e; if (oh) oh(s, e); };
    s.onEnd = (s, why) => {
      if (why === 'deflect') return;
      const r = 60 * A.clamp(s.r / 7.5, 1, 1.8) * k, dmg = s.dmg * 1.6;
      if (M.sticky && why === 'hit' && s.lastHit && !s.lastHit.dead) return stick(p, s.lastHit, s.x, s.y, r, dmg, M);
      blast(p, s.x, s.y, r, dmg, M);
    };
  };

  /* ============================================================ ON-HIT (beams, strikes, blades, maul) */
  function lightning(e, n) { const x1 = e.x, y1 = e.y - 16, x2 = n.x, y2 = n.y - 16, seed = Math.random() * 99; GAME.fxFn(0.22, (c, q) => ART.FX.lightning(c, x1, y1, x2, y2, G.t, seed + Math.floor(q * 3))); }
  // base = one shot's worth of damage for this weapon
  function onHit(p, e, M, base, o = {}) {
    if (M.arc && ready(e, 'arc')) { const n = nearest(e.x, e.y, 200, e); if (n) { hurt(n, base * 0.5, {}); lightning(e, n); } }
    if (M.rocket && !o.noRocket && ready(e, 'rocket')) GAME.explode(e.x, e.y + 2, { r: 40, dmg: base * 1.2, playerDmg: 0, noBreak: true, scale: 0.42, shake: 0.06, hitstop: 0 });
    if (M.splitter && !o.noSplit && ready(e, 'split')) { const a = o.ang ?? Math.random() * TAU; [a + PI / 2, a - PI / 2].forEach((b) => C.pellet(p, e.x, e.y, 18, b, 380 * p.stats.shotSpeed, base * 0.5, 4.5, e)); }
  }

  /* ============================================================ EXPANDING RINGS (Wave ripples, Ring Projector rings) */
  function expand(p, x, y, o) {
    const E = { t: 0, dur: o.dur || 0.55, hit: new Set() }, R = o.R, hidden = o.hidden; C.count.rings++;
    addEnt((dt) => {
      E.t += dt; const r = 10 + A.easeOut(Math.min(1, E.t / E.dur)) * R;
      for (const e of foes(hidden)) {
        if (E.hit.has(e)) continue;
        const d = Math.hypot(e.x - x, (e.y - y) / 0.6);
        if (Math.abs(d - r) < 14 + (e.r || 12) * 0.6) { E.hit.add(e); const a = Math.atan2(e.y - y, e.x - x); hurt(e, o.dmg, { kx: Math.cos(a) * 160, ky: Math.sin(a) * 160 }, hidden); }
      }
      return E.t < E.dur;
    });
    if (o.style === 'ring') GAME.fxFn(E.dur, (c, q) => { const r = 10 + A.easeOut(q) * R; c.save(); c.globalAlpha = 1 - q * 0.6; c.translate(x, y - 6); c.scale(1, 0.6); D.glow(c, 0, 0, r * 1.1, P.heroShot.rgb, 0.25 * (1 - q)); c.beginPath(); D.circ(c, 0, 0, r); c.lineWidth = 6; c.strokeStyle = `rgba(${P.heroShot.rgb},0.45)`; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = P.heroShot.b; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = P.heroShot.core; c.stroke(); c.restore(); });
    else GAME.fxFn(E.dur, (c, q) => ART.FX.shockwave(c, x, y, q, R));
  }

  /* ============================================================ ORBITAL STRIKES */
  // one strike (Rocket Pod: a rocket falls instead and goes off like a bomb, H6)
  function strikeNow(p, x, y, o) {
    const M = o.M || NONE, hidden = M.piercer || M.phase; // B3
    C.count.strikes++;
    const rocket = M.rocket && !o.noRocket, r = o.r * (rocket ? 1.25 : 1), dmg = o.dmg * (rocket ? 1.35 : 1);
    const hit = foes(hidden).filter((e) => Math.hypot(e.x - x, e.y - y) < r + e.r * 0.5);
    if (rocket) {
      GAME.explode(x, y, { r, dmg, playerDmg: 0, scale: r / 70, shake: 0.22, hitstop: 0 });
      if (hidden) for (const e of hit) if (e.hidden) hurt(e, dmg, {}, true);
    } else {
      const k = r / 56;
      GAME.fxFn(0.7, (c, q) => { c.save(); c.translate(x, y); c.scale(k, k); ART.FX.strike(c, 0, 0, q); c.restore(); });
      for (const e of hit) { const a = Math.atan2(e.y - y, e.x - x); hurt(e, dmg, { kx: Math.cos(a) * 200, ky: Math.sin(a) * 200, status: status(p) }, hidden); }
      for (let ty = 0; ty < GAME.ROWS; ty++) for (let tx = 0; tx < GAME.COLS; tx++) { const [cx, cy] = GAME.tileCenter(tx, ty); if (Math.hypot(cx - x, cy - y) < r + 4) GAME.hitTile(tx, ty, 99, 'bomb'); }
      GAME.decal('scorch', x, y + 4, { scale: 0.6 * k }); GAME.shake(0.2); GAME.sfx('boom');
    }
    for (const e of hit) onHit(p, e, M, dmg, { noRocket: true, noSplit: true }); // H5: every enemy hit chains
    if (M.splitter) for (let i = 0; i < 6; i++) C.pellet(p, x, y, 16, (i / 6) * TAU + Math.random() * 0.3, 380 * p.stats.shotSpeed, p.stats.damage * 0.5, 4.5); // H4
    if (M.wave) expand(p, x, y, { R: r * 2.6, dmg: dmg * 0.35, style: 'ripple', hidden }); // P7
    if (M.ring) expand(p, x, y, { R: r * 3, dmg: dmg * 0.4, style: 'ring', dur: 0.7, hidden }); // B5
  }
  function strike(p, x, y, o) {
    if (!(o.M && o.M.rocket && !o.noRocket)) return o.delay ? GAME.after(o.delay, () => strikeNow(p, x, y, o)) : strikeNow(p, x, y, o);
    // the rocket falls for 0.22 s first
    const T = 0.22 + (o.delay || 0);
    GAME.fxFn(T, (c, q) => { const k = A.clamp((q * T - (o.delay || 0)) / 0.22); if (k <= 0) return; ART.FX.rocket(c, x, y - 260 * (1 - k) - 10, PI / 2, G.t, true); });
    GAME.after(T, () => strikeNow(p, x, y, o));
  }
  // a volley of strikes: Tri / Quad shapes, Flak scatter (C5, C6)
  function strikes(p, x, y, o) {
    const M = o.M, cp = copies(M, 5), R = o.r || blastR(p);
    const n = Math.min(cp.n, 14), pts = pattern(n, cp.flak ? R * 1.5 : R * 0.95, cp.flak);
    pts.forEach(([dx, dy], i) => strike(p, A.clamp(x + dx, FL.x0 + 8, FL.x1 - 8), A.clamp(y + dy, FL.y0 + 8, FL.y1 - 6), Object.assign({}, o, { r: cp.flak ? R * 0.55 : R, dmg: o.dmg * (cp.flak ? cp.dmgK : 1), delay: (o.delay || 0) + i * 0.03 })));
  }
  C.strikes = strikes;

  /* ============================================================ THE RETICLE (Orbital and its fusions) */
  function reticle(p, dt, aim, M, key = 'sxr') {
    const W = (p.wdata[key] = p.wdata[key] || { x: p.x, y: p.y - 70, show: 0, satA: 0, satT: 0 });
    if (W.room !== G.room) { W.room = G.room; W.x = p.x; W.y = p.y - 70; }
    if (aim) { const v = GAME.aimVec(p, aim), sp = 340 * p.stats.shotSpeed; W.x += v[0] * sp * dt; W.y += v[1] * sp * dt; W.show = 1; }
    else W.show = Math.max(0.45, W.show - dt * 2);
    if (M.seeker) { const e = nearest(W.x, W.y); if (e) { const d = Math.hypot(e.x - W.x, e.y - W.y) || 1, sp = (aim ? 90 : 260) * dt; W.x += ((e.x - W.x) / d) * Math.min(sp, d); W.y += ((e.y - W.y) / d) * Math.min(sp, d); } } // P6
    W.x = A.clamp(W.x, FL.x0 + 20, FL.x1 - 20); W.y = A.clamp(W.y, FL.y0 + 20, FL.y1 - 10);
    if (p.drone) p.drone.sxRet = { x: W.x, y: W.y, t: G.t }; // F11: Buddy flies to the reticle
    // P9: Gyro Ring satellites circle the reticle and hit what they touch
    if (M.gyro) {
      W.satA += 3.2 * dt; W.satT -= dt;
      if (W.satT <= 0) { W.satT = 0.25; for (const s of sats(p, W)) for (const e of foes()) if (Math.hypot(e.x - s[0], e.y - s[1]) < 14 + e.r) hurt(e, p.stats.damage * 0.6, {}); }
    }
    return W;
  }
  const sats = (p, W) => [0, 1, 2].map((i) => { const a = W.satA + (i * TAU) / 3, R = 42 * Math.max(0.8, p.stats.size); return [W.x + Math.cos(a) * R, W.y + Math.sin(a) * R * 0.7]; });
  function drawReticle(c, p, W, M, extra) {
    if (!W || W.show < 0.05) return;
    const R = 26 * (extra || 1);
    c.save(); c.globalAlpha = W.show * (p.drone ? 0.5 : 1); ART.FX.reticle(c, W.x, W.y, G.t, R); c.restore();
    if (M.gyro) for (const s of sats(p, W)) { D.glow(c, s[0], s[1] - 10, 12, P.heroShot.rgb, 0.7); D.orb(c, s[0], s[1] - 10, 5, P.heroShot, 1); }
  }
  // Wire's Buddy goes where the reticle is (F11)
  const bud = GAME.Familiars.defs.buddy;
  if (bud && bud.update) {
    const up = bud.update;
    bud.update = (f, dt, g) => {
      const R = f.sxRet;
      if (C.on() && R && G.t - R.t < 0.25) {
        const k = Math.min(1, dt * 14); f.x += (R.x - f.x) * k; f.y += (R.y + 2 - f.y) * k; f.atkT = Math.max(0, (f.atkT || 0) - dt);
        f.play(f.atkT > 0 ? 'attack' : 'aim'); return;
      }
      up(f, dt, g);
    };
  }

  /* ============================================================ BEAMS (Plasma Lance, Charge Coil, fusions) */
  // one beam's path: straight, bent toward an enemy (Seeker), bounced (Ricochet), waved (Wave)
  function beamPath(x, y, ang, len, o) {
    const pts = [{ x, y }], step = 8; let cx = Math.cos(ang), cy = Math.sin(ang), d = 0, b = 0, px = x, py = y, tile = null, tgt = null;
    if (o.seeker) { // aim at the enemy's body as drawn (beams fly at muzzle height z)
      let bd = 1e9;
      for (const e of foes()) { const B = GAME.enemyBody && GAME.enemyBody(e), ax = B ? B.cx : e.x, ay = (B ? B.cy : e.y - 16) + (o.z || 0), dd = Math.hypot(ax - x, ay - y); if (dd < Math.min(len, 420) && Math.abs(angDiff(Math.atan2(ay - y, ax - x), ang)) < 1.1 && dd < bd) { bd = dd; tgt = { x: ax, y: ay }; } }
    }
    if (tgt) { // P1: bend onto the enemy (a smooth curve that always lands on it), then carry on straight
      const dist = Math.hypot(tgt.x - x, tgt.y - y), L1 = dist * 0.55, c1x = x + cx * L1, c1y = y + cy * L1;
      for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; pts.push({ x: u * u * x + 2 * u * t * c1x + t * t * tgt.x, y: u * u * y + 2 * u * t * c1y + t * t * tgt.y }); }
      const dx = tgt.x - c1x, dy = tgt.y - c1y, L = Math.hypot(dx, dy) || 1;
      cx = dx / L; cy = dy / L; px = tgt.x; py = tgt.y; d = dist * 1.1;
    }
    let guard = 0;
    while (d < len && guard++ < 400) {
      const nx = px + cx * step, ny = py + cy * step;
      const out = nx < FL.x0 + 2 || nx > FL.x1 - 2 || ny < FL.y0 + 2 || ny > FL.y1 - 2;
      let block = null;
      if (!out && !o.spectral) { const t = GAME.tileAt(nx, ny - 6); if (t.cell && !t.cell.broken && GAME.TILES[t.cell.type].blocks) block = t; }
      if (out || block) {
        if (o.ricochet && b < 3) {
          b++; pts.push({ x: px, y: py, bend: true }); tgt = null;
          if (out) { if (nx < FL.x0 + 2 || nx > FL.x1 - 2) cx = -cx; if (ny < FL.y0 + 2 || ny > FL.y1 - 2) cy = -cy; }
          else { const [tcx, tcy] = GAME.tileCenter(block.tx, block.ty); if (Math.abs(px - tcx) > Math.abs(py - 6 - tcy)) cx = -cx; else cy = -cy; if (o.tiles) o.tiles.push(block); }
          continue;
        }
        if (block) tile = block;
        break;
      }
      px = nx; py = ny; d += step;
      if (o.seeker || o.wave) pts.push({ x: px, y: py });
    }
    if (!(o.seeker || o.wave)) pts.push({ x: px, y: py });
    let out = pts;
    if (o.wave) { // P2: shake it into a sine wave
      out = pts.map((q, i) => {
        if (i === 0) return q;
        const a = pts[Math.max(0, i - 1)], bb = pts[Math.min(pts.length - 1, i + 1)], dx = bb.x - a.x, dy = bb.y - a.y, L = Math.hypot(dx, dy) || 1, s = i * step;
        const off = Math.sin(s * 0.05 - G.t * 10) * 22 * Math.min(1, s / 50) * (o.waveK || 1);
        return { x: q.x - (dy / L) * off, y: q.y + (dx / L) * off };
      });
    }
    if (out.length > 24) out = out.filter((q, i) => i % 2 === 0 || q.bend || i === out.length - 1);
    return { pts: out, tile, bent: o.seeker || o.wave };
  }
  const pathTouches = (e, pts, z, w) => { for (let i = 1; i < pts.length; i++) if (touches(e, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, z, w)) return true; return false; };
  // all the beams for one shot: Tri / Quad fans, Flak's short tight spread (C1–C4), Splitter forks (H1)
  function beamSet(p, m, ang, o) {
    const M = o.M, cp = copies(M, o.flakBase || 5), n = Math.min(cp.n, 16);
    const spread = cp.flak ? Math.min(0.09, 0.5 / Math.max(1, n - 1)) : n === 3 ? 0.17 : n === 4 ? 0.13 : 0.12;
    const len = cp.flak ? Math.min(o.len, Math.max(140, p.stats.range * 0.6)) : o.len, out = []; // Flak: short beams
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * spread;
      const b = beamPath(m.x, m.y, a, len, { seeker: M.seeker, wave: M.wave, ricochet: M.ricochet, spectral: o.spectral, waveK: cp.flak ? 0.5 : 1, z: m.z });
      b.dmgK = cp.dmgK; out.push(b);
      if (M.splitter) { // fork at the first enemy the beam reaches
        const pts = b.pts; let at = null;
        for (let k = 1; k < pts.length && !at; k++) for (const e of foes()) if (touches(e, pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y, m.z, 6)) { at = { x: e.x, y: e.y, e }; break; }
        if (at) {
          const da = Math.atan2(pts[pts.length - 1].y - m.y, pts[pts.length - 1].x - m.x);
          [da - 0.6, da + 0.6].forEach((fa) => { const f = beamPath(at.x, at.y, fa, Math.min(240, len), { spectral: o.spectral, ricochet: M.ricochet }); f.dmgK = cp.dmgK * 0.6; f.fork = true; f.skip = at.e; out.push(f); });
        }
      }
    }
    return out;
  }
  // P4 / P5: with Gyro Ring the beam becomes laser rings around you
  function ringSet(p, M) {
    const cp = copies(M, 5), n = Math.min(cp.flak ? 3 : cp.n, 5), R0 = (58 + (p.stats.size - 1) * 10) * (1 + Math.max(0, p.stats.range - 330) / 500);
    return Array.from({ length: n }, (_, i) => ({ R: R0 + i * 18 + (M.wave ? Math.sin(G.t * 5 + i) * 18 : 0), dmgK: cp.flak ? 0.6 : 1 }));
  }
  const inRing = (p, e, R, w) => Math.abs(Math.hypot(e.x - p.x, (e.y - (p.y - 2)) / 0.8) - R) < (e.r || 12) + w;
  // hurt everything the beams / rings touch this tick (G5: overlapping copies all count)
  function beamTick(p, beams, rings, dmg, w, z, M, o = {}) {
    for (const e of foes(o.hidden)) {
      if (e.invuln) continue;
      let k = 0;
      for (const b of beams) if (b.skip !== e && pathTouches(e, b.pts, z, w * (b.fork ? 0.7 : 1))) k += b.dmgK;
      if (rings) for (const r of rings) if (inRing(p, e, r.R, w)) k += r.dmgK;
      if (!k) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      hurt(e, dmg * k, { kx: Math.cos(a) * (o.knock || 30), ky: Math.sin(a) * (o.knock || 30), status: status(p) }, o.hidden);
      onHit(p, e, M, p.stats.damage, { noSplit: true });
    }
  }
  // draw a beam path: straight pieces with the laser art, bent ones as a glowing line
  function drawBeam(c, b, z, w) {
    const pts = b.pts; if (pts.length < 2) return;
    if (!b.bent) { for (let i = 1; i < pts.length; i++) ART.FX.laser(c, pts[i - 1].x, pts[i - 1].y - z, pts[i].x, pts[i].y - z, G.t, w, 'hero'); return; }
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const line = () => { c.beginPath(); c.moveTo(pts[0].x, pts[0].y - z); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y - z); };
    c.globalCompositeOperation = 'lighter';
    line(); c.lineWidth = 16 * w; c.strokeStyle = `rgba(${P.heroShot.rgb},0.18)`; c.stroke();
    line(); c.lineWidth = 8 * w; c.strokeStyle = `rgba(${P.heroShot.rgb},0.45)`; c.stroke();
    c.globalCompositeOperation = 'source-over';
    line(); c.lineWidth = 4 * w; c.strokeStyle = P.heroShot.b; c.stroke();
    line(); c.lineWidth = 1.6 * w; c.strokeStyle = P.heroShot.core; c.stroke();
    c.restore();
    const e = pts[pts.length - 1]; D.glow(c, e.x, e.y - z, 14 * w, P.heroShot.rgb, 0.8);
  }
  function drawRings(c, p, rings, w) {
    for (const r of rings) {
      c.save(); c.translate(p.x, p.y - 2 - 20); c.scale(1, 0.8);
      c.globalCompositeOperation = 'lighter'; c.beginPath(); D.circ(c, 0, 0, r.R); c.lineWidth = 12 * w; c.strokeStyle = `rgba(${P.heroShot.rgb},0.22)`; c.stroke();
      c.globalCompositeOperation = 'source-over'; c.lineWidth = 3.6 * w; c.strokeStyle = P.heroShot.b; c.stroke(); c.lineWidth = 1.4 * w; c.strokeStyle = P.heroShot.core; c.stroke();
      c.restore();
    }
  }
  // Flak on a charge beam: one short, wide cone (C4)
  function coneHits(p, m, ang, len, half, dmg, M) {
    for (const e of foes()) {
      if (e.invuln) continue;
      const dx = e.x - m.x, dy = e.y - m.y, d = Math.hypot(dx, dy);
      if (d > len + e.r || Math.abs(angDiff(Math.atan2(dy, dx), ang)) > half) continue;
      hurt(e, dmg, { kx: (dx / (d || 1)) * 120, ky: (dy / (d || 1)) * 120, status: status(p) });
      onHit(p, e, M, p.stats.damage, { noSplit: true, ang });
    }
  }
  function drawCone(c, m, ang, len, half, q) {
    c.save(); c.translate(m.x, m.y - m.z); c.rotate(ang); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 4, 0, 0, len); g.addColorStop(0, `rgba(255,250,230,${0.9 * (1 - q)})`); g.addColorStop(0.5, `rgba(${P.heroShot.rgb},${0.55 * (1 - q)})`); g.addColorStop(1, `rgba(${P.heroShot.rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, len, -half, half); c.closePath(); c.fill();
    c.restore();
  }
  const beamLen = (p) => (p.rules && p.rules.beamMax ? p.rules.beamMax * (p.stats.range / 330) : 1100); // S9: range lengthens Hybrid's beam

  /* ============================================================ BLADES (Arc Blade + fusions) */
  function bladeMove(p, s, dt, M, o) {
    if (s.phase === 'drop') { // F6: falling onto the reticle
      s.vx = 0; s.vy = 0; s.z = Math.max(20, s.z - 1400 * dt);
      if (s.z <= 20) {
        for (const e of foes()) if (Math.hypot(e.x - s.x, e.y - s.y) < 34 * s.sizeK + e.r) { hurt(e, s.dmg, { status: s.status }); onHit(p, e, M, p.stats.damage, { ang: Math.random() * TAU }); s.hit.add(e); }
        GAME.fxFn(0.3, (c, q) => ART.FX.shockwave(c, s.x, s.y, q, 40 * s.sizeK)); GAME.sfx('hit');
        s.phase = M.gyro ? 'orbit0' : 'back'; s.hit.clear();
      }
      return;
    }
    if (s.phase === 'out') {
      if (M.seeker) { const e = nearest(s.x, s.y, 240); if (e) { const sp = Math.hypot(s.vx, s.vy), cur = Math.atan2(s.vy, s.vx), na = cur + A.clamp(angDiff(Math.atan2(e.y - 10 - s.y, e.x - s.x), cur), -4 * dt, 4 * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } } // P10
      if (M.wave) { const sp = Math.hypot(s.vx, s.vy) || 1, w = Math.cos(s.t * 14 + s.wave0) * 210 * dt; s.x += (-s.vy / sp) * w; s.y += (s.vx / sp) * w; } // P11
      const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
      const wall = nx < FL.x0 + 14 || nx > FL.x1 - 14 || ny < FL.y0 + 14 || ny > FL.y1 - 10;
      let rock = null;
      if (M.ricochet && !wall) { const t = GAME.tileAt(nx, ny - 6); if (t.cell && !t.cell.broken && GAME.TILES[t.cell.type].blocks) rock = t; }
      if ((wall || rock) && M.ricochet && s.bounces < 3) { // P12
        s.bounces++; s.hit.clear();
        if (wall) { if (nx < FL.x0 + 14 || nx > FL.x1 - 14) s.vx = -s.vx; if (ny < FL.y0 + 14 || ny > FL.y1 - 10) s.vy = -s.vy; }
        else { const [tcx, tcy] = GAME.tileCenter(rock.tx, rock.ty); if (Math.abs(s.x - tcx) > Math.abs(s.y - 6 - tcy)) s.vx = -s.vx; else s.vy = -s.vy; }
        return;
      }
      if (s.traveled > s.outDist * (M.ricochet ? 1.8 : 1) || wall) { if (o.onTurn) o.onTurn(s); s.phase = M.gyro ? 'orbit0' : 'back'; s.hit.clear(); }
      else { const k = 1 - 1.1 * dt; s.vx *= k; s.vy *= k; }
    }
    if (s.phase === 'orbit0') { s.orbA = Math.atan2(s.y - p.y, s.x - p.x); s.orbR = A.clamp(Math.hypot(s.x - p.x, s.y - p.y), 80, 170); s.orbDone = 0; s.phase = 'orbit'; }
    if (s.phase === 'orbit') { // P13: one lap around you before it comes back
      const sp = 560 * s.speedK, da = (sp / s.orbR) * dt; s.orbA += da; s.orbDone += da;
      const nx = p.x + Math.cos(s.orbA) * s.orbR, ny = p.y - 8 + Math.sin(s.orbA) * s.orbR * 0.8;
      s.vx = (nx - s.x) / Math.max(dt, 1e-3); s.vy = (ny - s.y) / Math.max(dt, 1e-3); s.x = nx - s.vx * dt; s.y = ny - s.vy * dt;
      if (s.orbDone >= TAU) { s.phase = 'back'; s.hit.clear(); }
      return;
    }
    if (s.phase === 'back') {
      const a = Math.atan2(p.y - 8 - s.y, p.x - s.x), sp = Math.min(620 * s.speedK, Math.hypot(s.vx, s.vy) + 1400 * s.speedK * dt);
      s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
      if (Math.hypot(p.x - s.x, p.y - 8 - s.y) < 22) { s.dead = true; if (o.onCatch) o.onCatch(s); if (!o.noCd) p.fireCd = Math.max(p.fireCd, 0.12); }
    }
  }
  function drawBlade(c, s) {
    const y = s.y - s.z, k = s.size;
    if (s.bomb) return ART.CREW_FX && ART.CREW_FX.bombRound(c, s.x, y, s.t, 9, k * 1.2);
    if (s.ringy) { // B7: a spinning ring
      const R = 16 * k * (1 + 0.07 * Math.sin(s.t * 30)); D.glow(c, s.x, y, R * 1.7, P.heroShot.rgb, 0.55);
      c.save(); c.translate(s.x, y); c.rotate(s.t * 19); c.scale(1, 0.62); c.beginPath(); D.circ(c, 0, 0, R); c.lineWidth = 7; c.strokeStyle = `rgba(${P.heroShot.rgb},0.45)`; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = P.heroShot.b; c.stroke(); c.lineWidth = 1.4; c.strokeStyle = P.heroShot.core; c.stroke(); c.restore();
      return;
    }
    D.glow(c, s.x, y, 26 * k, P.heroShot.rgb, 0.6);
    c.save(); c.translate(s.x, y); c.rotate(s.t * 19);
    const it = ART.byId['item.arc_blade']; if (it) ART.draw(c, it, ART.makeState(it, 'idle', 0, {}), 0, 0, 0.52 * k);
    c.restore();
  }
  // one blade: S1 (fire rate → faster), S2 (range → farther and faster), B7 (Ring → a ring), H7 (on-hit on every cut)
  function blade(p, x, y, ang, o) {
    const M = o.M || NONE;
    const rk = Math.max(0.6, Math.sqrt(p.stats.rate / 2.7)), gk = Math.max(0.6, p.stats.range / 330);
    const size = p.stats.size * (o.small ? 0.55 : 1) * (o.sizeK || 1) * (M.ring ? 1.8 : 1);
    const speedK = rk * gk * (o.speedK || 1), speed = 560 * p.stats.shotSpeed * speedK;
    const s = GAME.shoot(x, y, ang, o.phase === 'drop' ? 0 : speed, { team: 'player', dmg: p.stats.damage * 1.7 * (o.dmgK || 1), r: 13 * size, z: o.phase === 'drop' ? 240 : Math.min(o.z || 20, 22), range: 1e6, life: 9, flags: { pierce: true, spectral: true }, knock: 170, owner: p, kind: 'hero' });
    if (!s) return null;
    Object.assign(s, { room: G.room, phase: o.phase || 'out', outDist: p.stats.range * 0.72 * (o.small ? 0.45 : 1) * (o.distK || 1), status: status(p), bounces: 0, speedK, sizeK: size, size, wave0: Math.random() * 6, ringy: M.ring && !o.bomb, bomb: !!o.bomb });
    s.onHit = (s, e) => { onHit(p, e, M, p.stats.damage * (o.dmgK || 1), { ang: Math.atan2(s.vy, s.vx) }); if (o.onCut) o.onCut(s, e); };
    s.onUpdate = (s, dt) => bladeMove(p, s, dt, M, o);
    s.draw = drawBlade; C.count.blades++;
    return s;
  }
  // throw a fan of blades (C7, C8)
  function throwBlades(p, aim, M, o = {}) {
    const m = muzzle(p, aim), ang = GAME.aimAng(p, aim), cp = copies(M, 5), n = Math.min(cp.n, 14), spread = cp.flak ? 0.18 : 0.3, out = [];
    for (let i = 0; i < n; i++) { const s = blade(p, m.x, m.y, ang + (i - (n - 1) / 2) * spread, Object.assign({ M, small: cp.flak, dmgK: (o.dmgK || 1) * cp.dmgK, z: m.z }, o)); if (s) out.push(s); }
    GAME.sfx('shoot');
    return out;
  }

  /* ============================================================ HOLD-TO-CHARGE (Coil, Hybrid, and fusions) */
  // Hybrid lets go by itself after 0.3 s at full charge
  function charging(p, dt, aim, W, fire, o = {}) {
    const rate = (p.stats.rate / 2.7) * chargeK(p), cap = o.cap || 1, min = o.min ?? 1;
    if (aim) {
      W.dir = aim; W.charge = Math.min(cap, W.charge + dt * rate); p.shotT0 = G.t - 0.34;
      if (W.charge >= 1 && !W.full) { W.full = true; W.fullT = 0; GAME.sfx('charge'); }
      if (W.full && p.rules && p.rules.beamMax) { W.fullT = (W.fullT || 0) + dt; if (W.fullT > 0.3) go(); }
    } else if (W.charge >= min) go();
    else { W.charge = Math.max(0, W.charge - dt * 2.5); W.full = false; }
    function go() { const c = W.charge; W.charge = 0; W.full = false; W.fullT = 0; p.shotT0 = G.t; fire(c); }
  }
  const drawCharge = (c, p, W) => { if (W && W.charge > 0.02) { const m = muzzle(p, W.dir); ART.FX.charge(c, m.x, m.y - m.z, Math.min(1, W.charge), G.t); if (W.full) D.glow(c, m.x, m.y - m.z, 22 + 4 * Math.sin(G.t * 30), P.heroShot.rgb, 0.9); } };

  /* ============================================================ WEAPONS */
  const W_ = (id, def) => GAME.Weapons.define(id, Object.assign({ priority: -1 }, def));

  // ---- PLASMA LANCE (C1, C2, P1–P4, H1–H3, G5)
  W_('sx_laser', {
    update(p, dt, aim) {
      const W = (p.wdata.sx_laser = p.wdata.sx_laser || { tick: 0, tileTick: 0, beams: [], rings: null, snd: 0, on: 0 });
      W.beams = []; W.rings = null;
      if (!aim) { W.on = 0; return; }
      W.on += dt; p.shotT0 = G.t - 0.34; C.heat(p, dt);
      const M = C.mods(p), m = muzzle(p, aim); W.z = m.z;
      if (M.gyro) W.rings = ringSet(p, M); else W.beams = beamSet(p, m, GAME.aimAng(p, aim), { M, len: 1100, spectral: M.phase, flakBase: 7 });
      W.snd -= dt; if (W.snd <= 0) { W.snd = 0.14; GAME.sfx('laser'); }
      W.tick -= dt; W.tileTick -= dt;
      if (W.tick <= 0) { W.tick = 0.1; beamTick(p, W.beams, W.rings, p.stats.damage * p.stats.rate * 0.095, 7 * Math.max(0.7, p.stats.size), m.z, M); }
      if (W.tileTick <= 0) { W.tileTick = 0.3; for (const b of W.beams) if (b.tile) GAME.hitTile(b.tile.tx, b.tile.ty, 1, 'shot'); }
    },
    draw(c, p) {
      const W = p.wdata.sx_laser; if (!W) return;
      const w = 0.62 * Math.max(0.8, p.stats.size) * A.clamp(W.on * 8, 0.2, 1);
      for (const b of W.beams) drawBeam(c, b, W.z || 20, w * (b.fork ? 0.7 : 1));
      if (W.rings) drawRings(c, p, W.rings, w);
    },
  });

  // ---- CHARGE COIL / HYBRID (C3, C4, P5, H1–H3, B9, S5, S8, S9)
  function chargeBeam(p, W, M, dt, o = {}) {
    const B = W.beam; if (!B) return;
    B.t += dt; B.tick -= dt; C.heat(p, dt); // S8: only the beam heats
    const m = muzzle(p, B.dir), ang = beamAng(p, B); B.z = m.z; B.m = m;
    if (B.cone) {
      B.len = 170 * Math.sqrt(p.stats.range / 330) * (o.wide || 1); B.half = 0.55;
      if (!B.done) { B.done = true; coneHits(p, m, ang, B.len, B.half, p.stats.damage * 0.7 * 7 * Math.sqrt(copies(M, 5).n / 5) * (o.dmgK || 1), M); }
    } else {
      B.beams = M.gyro ? [] : beamSet(p, m, ang, { M, len: o.len || beamLen(p), spectral: true, flakBase: 5 });
      B.rings = M.gyro ? ringSet(p, M) : null;
      if (B.tick <= 0) {
        B.tick = o.tickT || 0.06;
        beamTick(p, B.beams, B.rings, p.stats.damage * (o.perTick || 0.7) * (o.dmgK || 1), (o.width || 18) * p.stats.size, m.z, M, { knock: 60 });
        for (const s of B.beams) { const pts = s.pts; for (let k = 1; k < pts.length; k++) { const n = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y) / 32; for (let j = 1; j < n; j++) { const t = GAME.tileAt(A.lerp(pts[k - 1].x, pts[k].x, j / n), A.lerp(pts[k - 1].y, pts[k].y, j / n) - 6); if (t.cell && !t.cell.broken && GAME.TILES[t.cell.type].hp) GAME.hitTile(t.tx, t.ty, 1, 'shot'); } } }
      }
    }
    if (B.t > B.dur) W.beam = null;
  }
  function drawChargeBeam(c, p, W) {
    const B = W.beam; if (!B) return;
    const q = B.t / B.dur, w = (W.width || 2.3) * Math.max(0.8, p.stats.size) * (q < 0.12 ? q / 0.12 : 1 - A.easeIn(A.seg(q, 0.6, 1)) * 0.9);
    if (B.cone && B.m) return drawCone(c, B.m, beamAng(p, B), B.len, B.half, q);
    for (const b of B.beams || []) drawBeam(c, b, B.z || 20, w * (b.fork ? 0.6 : 1));
    if (B.rings) drawRings(c, p, B.rings, w * 0.8);
  }
  // B9: Ring Projector turns the release into one huge expanding ring
  function hugeRing(p, M, dir, k = 1) {
    const m = muzzle(p, dir), ang = GAME.aimAng(p, dir), sp = 300 * p.stats.shotSpeed;
    const s = GAME.shoot(m.x, m.y, ang, sp, { team: 'player', dmg: p.stats.damage * 4 * k, r: 26, z: 18, range: p.stats.range * 1.3, life: 4, flags: { pierce: true, spectral: true }, knock: 200, owner: p, kind: 'hero' });
    if (!s) return;
    s.onUpdate = (s, dt) => { s.r = Math.min(120 * Math.max(1, p.stats.size * 0.85), s.r + 150 * dt); };
    s.onHit = (s, e) => onHit(p, e, M, p.stats.damage, { ang });
    s.draw = (c, s) => { const R = s.r, y = s.y - s.z; D.glow(c, s.x, y, R * 1.4, P.heroShot.rgb, 0.4); c.save(); c.translate(s.x, y); c.scale(1, 0.62); c.beginPath(); D.circ(c, 0, 0, R); c.lineWidth = 9; c.strokeStyle = `rgba(${P.heroShot.rgb},0.45)`; c.stroke(); c.lineWidth = 4; c.strokeStyle = P.heroShot.b; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = P.heroShot.core; c.stroke(); c.restore(); };
    GAME.sfx('laser'); GAME.sfx('boom'); GAME.shake(0.2);
  }
  W_('sx_charge', {
    update(p, dt, aim) {
      const W = (p.wdata.sxc = p.wdata.sxc || { charge: 0, dir: 'down', beam: null, full: false });
      const M = C.mods(p);
      if (!W.beam) charging(p, dt, aim, W, () => {
        GAME.sfx('laser'); GAME.sfx('boom'); GAME.shake(0.25);
        if (M.ring) return hugeRing(p, M, W.dir);
        W.beam = { dir: W.dir, ang: GAME.aimAng(p, W.dir), t: 0, dur: 0.42, tick: 0, cone: M.flak };
      });
      chargeBeam(p, W, M, dt);
    },
    draw(c, p) { const W = p.wdata.sxc; if (!W) return; if (!W.beam) drawCharge(c, p, W); drawChargeBeam(c, p, W); },
  });

  // ---- ORBITAL UPLINK (C5, C6, P6, P7, P9, H4–H6, B3–B5, S3, S4)
  const orbitalGap = (p) => 1 / (p.stats.rate * 0.5) / Math.max(0.5, p.stats.shotSpeed); // S4: shot speed → faster strikes too
  W_('sx_orbital', {
    update(p, dt, aim) {
      const M = C.mods(p), W = reticle(p, dt, aim, M);
      if (aim && p.fireCd <= 0) {
        const gap = orbitalGap(p); p.fireCd = gap; p.shotT0 = G.t; C.heat(p, gap);
        if (p.drone) p.drone.atkT = 0.3;
        strikes(p, W.x, W.y, { M, dmg: p.stats.damage * 2.4 });
      }
    },
    draw(c, p) { drawReticle(c, p, p.wdata.sxr, C.mods(p)); },
  });

  // ---- ARC BLADE (C7, C8, P10–P13, H7, B7, S1, S2)
  W_('sx_blade', {
    idle: (p) => !!(p.wdata.sxb && p.wdata.sxb.blades.some((b) => !b.dead)),
    update(p, dt, aim) {
      const W = (p.wdata.sxb = p.wdata.sxb || { blades: [] });
      W.blades = W.blades.filter((b) => !b.dead && b.room === G.room);
      if (W.blades.length || !aim || p.fireCd > 0) return;
      W.blades = throwBlades(p, aim, C.mods(p));
      p.fireCd = 1 / p.stats.rate; p.shotT0 = G.t; C.heat(p, 1 / p.stats.rate);
    },
  });

  /* ============================================================ FUSIONS */
  // F1 · Lance + Coil (and Hybrid + Lance): charge, then a thick Lance that lasts 2 s per full charge
  W_('sx_lancecoil', {
    update(p, dt, aim) {
      const W = (p.wdata.sxc = p.wdata.sxc || { charge: 0, dir: 'down', beam: null, full: false, width: 1.25 });
      const M = C.mods(p); W.width = 1.25;
      if (W.beam) { if (aim) { W.beam.dir = aim; W.beam.ang = GAME.aimAng(p, aim); } p.shotT0 = G.t - 0.34; W.snd = (W.snd || 0) - dt; if (W.snd <= 0) { W.snd = 0.14; GAME.sfx('laser'); } }
      else charging(p, dt, aim, W, (c) => { GAME.sfx('laser'); GAME.shake(0.15); W.beam = { dir: W.dir, ang: GAME.aimAng(p, W.dir), t: 0, dur: Math.max(0.4, 2 * c), tick: 0, cone: false }; }, { cap: 1.5, min: 0.25 });
      chargeBeam(p, W, M, dt, { len: beamLen(p), tickT: 0.1, perTick: p.stats.rate * 0.095 * 1.3, width: 11, dmgK: 1 });
    },
    draw(c, p) { const W = p.wdata.sxc; if (!W) return; if (!W.beam) drawCharge(c, p, W); drawChargeBeam(c, p, W); },
  });

  // F2 · Lance + Orbital: hold fire to keep laser pillars on the reticle and drag them around
  W_('sx_lanceorb', {
    update(p, dt, aim) {
      const M = C.mods(p), W = reticle(p, dt, aim, M);
      W.pillars = [];
      if (!aim) return;
      p.shotT0 = G.t - 0.34; C.heat(p, dt);
      const cp = copies(M, 5), n = Math.min(cp.n, 12), R = 30 * Math.pow(Math.max(0.6, p.stats.size), 0.8) * Math.pow(p.stats.range / 330, 0.6);
      W.pillars = cp.flak
        ? Array.from({ length: n }, (_, i) => { const d = Math.sqrt((i + 0.5) / n); return { x: W.x + Math.cos(i * 2.39996) * R * 2.2 * d, y: W.y + Math.sin(i * 2.39996) * R * 1.6 * d, r: R * 0.6 }; })
        : pattern(n, R * 1.5, false).map(([dx, dy]) => ({ x: W.x + dx, y: W.y + dy, r: R }));
      W.snd = (W.snd || 0) - dt; if (W.snd <= 0) { W.snd = 0.14; GAME.sfx('laser'); }
      W.tick = (W.tick || 0) - dt; W.pulse = (W.pulse || 0) - dt;
      const hidden = M.piercer || M.phase;
      if (W.tick <= 0) {
        W.tick = 0.1;
        const dmg = p.stats.damage * p.stats.rate * 0.095 * 1.15 * cp.dmgK;
        for (const e of foes(hidden)) { let k = 0; for (const q of W.pillars) if (Math.hypot(e.x - q.x, e.y - q.y) < q.r + e.r * 0.6) k++; if (!k) continue; hurt(e, dmg * k, { status: status(p) }, hidden); onHit(p, e, M, p.stats.damage, { noSplit: true }); }
        for (const q of W.pillars) { const t = GAME.tileAt(q.x, q.y); if (t.cell && !t.cell.broken && GAME.TILES[t.cell.type].hp) GAME.hitTile(t.tx, t.ty, 1, 'shot'); }
      }
      if (W.pulse <= 0) { // pellets, ripples and rings pulse out of the pillars
        W.pulse = 0.5;
        for (const q of W.pillars.slice(0, 5)) {
          if (M.splitter) for (let i = 0; i < 4; i++) C.pellet(p, q.x, q.y, 16, (i / 4) * TAU + G.t, 380 * p.stats.shotSpeed, p.stats.damage * 0.5, 4.5);
          if (M.wave) expand(p, q.x, q.y, { R: q.r * 3, dmg: p.stats.damage * 0.6, style: 'ripple', hidden });
          if (M.ring) expand(p, q.x, q.y, { R: q.r * 3.4, dmg: p.stats.damage * 0.7, style: 'ring', hidden, dur: 0.7 });
        }
      }
    },
    draw(c, p) {
      const W = p.wdata.sxr, M = C.mods(p); drawReticle(c, p, W, M);
      if (!W || !W.pillars) return;
      for (const q of W.pillars) {
        const w = 0.9 * (q.r / 30);
        ART.FX.laser(c, q.x, q.y - 300, q.x, q.y - 4, G.t, w, 'hero');
        D.glow(c, q.x, q.y - 4, q.r * 1.3, P.heroShot.rgb, 0.7);
        c.save(); c.translate(q.x, q.y); c.scale(1, 0.5); c.beginPath(); D.circ(c, 0, 0, q.r); c.lineWidth = 2; c.strokeStyle = `rgba(${P.heroShot.rgb},0.7)`; c.stroke(); c.restore();
      }
    },
  });

  // F3 · Lance + Blade: a laser tether joins you and every blade in the air
  W_('sx_lanceblade', {
    update(p, dt, aim) {
      const W = (p.wdata.sxb = p.wdata.sxb || { blades: [] }), M = C.mods(p);
      W.blades = W.blades.filter((b) => !b.dead && b.room === G.room);
      W.from = muzzle(p, aim || W.aim || p.body || 'down'); if (aim) W.aim = aim;
      if (W.blades.length) {
        C.heat(p, dt); W.tick = (W.tick || 0) - dt;
        if (W.tick <= 0) { W.tick = 0.1; beamTick(p, W.blades.map((b) => ({ pts: [{ x: W.from.x, y: W.from.y }, { x: b.x, y: b.y }], dmgK: 1 })), null, p.stats.damage * p.stats.rate * 0.095 * 0.8, 6 * Math.max(0.7, p.stats.size), W.from.z, M); }
        return;
      }
      if (!aim || p.fireCd > 0) return;
      W.blades = throwBlades(p, aim, M); p.fireCd = 1 / p.stats.rate; p.shotT0 = G.t;
    },
    draw(c, p) { const W = p.wdata.sxb; if (!W || !W.from) return; for (const b of W.blades) if (!b.dead) ART.FX.laser(c, W.from.x, W.from.y - W.from.z, b.x, b.y - b.z, G.t, 0.45 * Math.max(0.8, p.stats.size), 'hero'); },
  });

  // F4 · Coil + Orbital (and Hybrid + Orbital): steering the reticle charges it; let go and a bigger strike lands
  W_('sx_coilorb', {
    update(p, dt, aim) {
      const M = C.mods(p), W = reticle(p, dt, aim, M), K = (p.wdata.sxc = p.wdata.sxc || { charge: 0, dir: 'down', full: false });
      charging(p, dt, aim, K, (c) => { if (p.drone) p.drone.atkT = 0.3; C.heat(p, c); strikes(p, W.x, W.y, { M, dmg: p.stats.damage * 2.4 * (1 + 2 * c), r: blastR(p) * (1 + 0.8 * c) }); }, { cap: 2, min: 0.15 });
      W.charge = K.charge;
    },
    draw(c, p) {
      const W = p.wdata.sxr, K = p.wdata.sxc, M = C.mods(p); if (!W) return;
      const ch = K ? K.charge : 0;
      drawReticle(c, p, W, M, 1 + ch * 0.8);
      if (ch > 0.02) { ART.FX.charge(c, W.x, W.y - 8, Math.min(1, ch), G.t); D.glow(c, W.x, W.y - 4, 30 + 30 * ch + 4 * Math.sin(G.t * 30), P.heroShot.rgb, 0.3 + 0.35 * Math.min(1, ch)); }
    },
  });

  // F5 · Coil + Blade (and Hybrid + Blade): charge for a bigger, faster, farther, harder blade
  W_('sx_coilblade', {
    update(p, dt, aim) {
      const W = (p.wdata.sxb = p.wdata.sxb || { blades: [] }), K = (p.wdata.sxc = p.wdata.sxc || { charge: 0, dir: 'down', full: false }), M = C.mods(p);
      W.blades = W.blades.filter((b) => !b.dead && b.room === G.room);
      if (W.blades.length) { K.charge = 0; return; }
      charging(p, dt, aim, K, (c) => { C.heat(p, c); W.blades = throwBlades(p, K.dir, M, { sizeK: 1 + 0.8 * c, speedK: 1 + 0.5 * c, distK: 1 + 0.8 * c, dmgK: 1 + 1.5 * c }); }, { cap: 1.5, min: 0.2 });
    },
    draw(c, p) { drawCharge(c, p, p.wdata.sxc); },
  });

  // F6 · Orbital + Blade: blades keep dropping onto the reticle and boomerang back to you
  W_('sx_orbblade', {
    update(p, dt, aim) {
      const M = C.mods(p), W = reticle(p, dt, aim, M);
      if (!aim || p.fireCd > 0) return;
      const gap = orbitalGap(p); p.fireCd = gap; p.shotT0 = G.t; C.heat(p, gap); if (p.drone) p.drone.atkT = 0.3;
      const cp = copies(M, 5), n = Math.min(cp.n, 12);
      pattern(n, cp.flak ? 60 : 44, cp.flak).forEach(([dx, dy]) => blade(p, A.clamp(W.x + dx, FL.x0 + 14, FL.x1 - 14), A.clamp(W.y + dy, FL.y0 + 14, FL.y1 - 10), 0, { M, phase: 'drop', small: cp.flak, dmgK: cp.dmgK, noCd: true }));
      GAME.sfx('shoot');
    },
    draw(c, p) { drawReticle(c, p, p.wdata.sxr, C.mods(p)); },
  });

  /* ---- FUSE (F9): the launcher fuses with Orbital, Blade or Coil */
  // a bomb lobbed onto a spot
  function lob(p, x0, y0, x, y, M, o = {}) {
    const T = 0.6, g = 1400, z0 = 20, dist = Math.hypot(x - x0, y - y0), ang = Math.atan2(y - y0, x - x0);
    const s = GAME.shoot(x0, y0, ang, dist / T, { team: 'player', dmg: p.stats.damage * (o.dmgK || 1), r: 7.5 * (o.small ? 0.7 : 1), z: z0, range: 1e6, life: T + 0.3, kind: 'hero', owner: p, knock: 60, flags: { spectral: true } });
    if (!s) return;
    s.vz = (0.5 * g * T * T - z0) / T; s.gravity = g; s.blastK = o.small ? 0.6 : 1;
    const spin = (Math.random() < 0.5 ? -1 : 1) * 9;
    s.draw = (c, s) => ART.CREW_FX && ART.CREW_FX.bombRound(c, s.x, s.y - s.z, s.t, spin, s.r / 7.5);
    C.bombRound(s, p, { noRocket: true });
  }
  W_('sx_mortar', { // Orbital + launcher: bombs drop on the reticle
    update(p, dt, aim) {
      const M = C.mods(p), W = reticle(p, dt, aim, M);
      if (!aim || p.fireCd > 0) return;
      p.fireCd = 1 / p.stats.rate; p.shotT0 = G.t; C.heat(p, 1 / p.stats.rate);
      const cp = copies(M, 5), n = Math.min(cp.n, 12), m = muzzle(p, aim);
      pattern(n, cp.flak ? 80 : 50, cp.flak).forEach(([dx, dy]) => {
        const x = A.clamp(W.x + dx, FL.x0 + 10, FL.x1 - 10), y = A.clamp(W.y + dy, FL.y0 + 10, FL.y1 - 8);
        if (M.rocket) strike(p, x, y, { M: { rocket: true }, dmg: p.stats.damage * 1.6 * cp.dmgK * 1.2, r: 60 * (cp.flak ? 0.6 : 1) }); // B15: rockets fall instead
        else lob(p, m.x, m.y, x, y, M, { small: cp.flak, dmgK: cp.dmgK });
      });
      GAME.sfx('shoot');
    },
    draw(c, p) { drawReticle(c, p, p.wdata.sxr, C.mods(p)); },
  });
  W_('sx_bombblade', { // Blade + launcher: a boomerang bomb, boom at the far point and again on the catch
    update(p, dt, aim) {
      const W = (p.wdata.sxb = p.wdata.sxb || { blades: [] }), M = C.mods(p);
      W.blades = W.blades.filter((b) => !b.dead && b.room === G.room);
      if (W.blades.length || !aim || p.fireCd > 0) return;
      const r = 60 * (M.rocket ? 1.4 : 1);
      W.blades = throwBlades(p, aim, M, { bomb: true, onTurn: (s) => blast(p, s.x, s.y, r * Math.min(1.6, s.size), s.dmg, M), onCatch: (s) => blast(p, s.x, s.y, r * Math.min(1.6, s.size), s.dmg, M) });
      p.fireCd = 1 / p.stats.rate; p.shotT0 = G.t; C.heat(p, 1 / p.stats.rate);
    },
  });
  W_('sx_megabomb', { // Coil + launcher: hold to charge one giant bomb
    update(p, dt, aim) {
      const K = (p.wdata.sxc = p.wdata.sxc || { charge: 0, dir: 'down', full: false });
      charging(p, dt, aim, K, (c) => {
        C.heat(p, c);
        const shots = Pl().fireVolley(p, K.dir);
        for (const s of shots) {
          if (GAME.Characters && GAME.Characters.bombRound) GAME.Characters.bombRound(s, p);
          s.r *= 1 + 1.5 * c; s.dmg *= 1 + 2.5 * c; s.blastK = 1 + 1.2 * c;
          C.bombRound(s, p);
        }
        GAME.shake(0.15 + 0.2 * c);
      }, { cap: 1.5, min: 0.2 });
    },
    draw(c, p) { drawCharge(c, p, p.wdata.sxc); },
  });

  /* ---- HOLLOW'S MAUL (F7, P17, H8): only his FIRST weapon item fuses; on-hit items and Gyro work on swings */
  const ang2 = (a, b) => Math.abs(angDiff(a, b));
  function slam(p, c, M) { // Coil: the charged ground slam
    C.count.slams++;
    const R = 90 + 110 * c, dmg = p.stats.damage * 2.2 * (1 + 1.5 * c), x = p.x, y = p.y;
    for (const e of foes()) { const d = Math.hypot(e.x - x, e.y - y); if (d > R + e.r || e.invuln) continue; const a = Math.atan2(e.y - y, e.x - x); hurt(e, dmg, { kx: Math.cos(a) * 420, ky: Math.sin(a) * 420, status: status(p) }); onHit(p, e, M, p.stats.damage, { ang: a }); }
    for (const s of G.room.shots) if (!s.dead && s.team === 'enemy' && Math.hypot(s.x - x, s.y - y) < R) s.dead = true;
    for (let ty = 0; ty < GAME.ROWS; ty++) for (let tx = 0; tx < GAME.COLS; tx++) { const [cx, cy] = GAME.tileCenter(tx, ty); if (Math.hypot(cx - x, cy - y) < R * 0.7) GAME.hitTile(tx, ty, 2, 'shot'); }
    GAME.fxFn(0.5, (c2, q) => ART.FX.shockwave(c2, x, y, q, R)); GAME.decal('scorch', x, y + 4, { scale: R / 120 });
    GAME.shake(0.25 + 0.25 * c); GAME.hitstop(0.05); GAME.sfx('boom');
  }
  function swing(p, W, ang, M, fuse) {
    W.side = -W.side; W.swing = { t: 0, ang, side: W.side, spin: M.gyro };
    p.shotT0 = G.t; GAME.sfx('shoot');
    const reach = 76 * A.clamp(p.stats.size, 0.9, 1.6), dmg = p.stats.damage * 2.2;
    let hit = 0;
    for (const e of foes()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) - (e.r || 12);
      if (d > reach || (!M.gyro && d > 16 && ang2(Math.atan2(dy, dx), ang) > 1.15)) continue; // P17: Gyro = a full spin
      if (e.invuln) { GAME.sfx('tink'); continue; }
      const n = Math.hypot(dx, dy) || 1;
      GAME.damageEnemy(e, dmg, { kx: (dx / n) * 320, ky: (dy / n) * 320, source: { vx: dx, vy: dy }, status: status(p) });
      onHit(p, e, M, p.stats.damage, { ang: Math.atan2(dy, dx) }); hit++;
    }
    for (const s of G.room.shots) {
      if (s.dead || s.team !== 'enemy') continue;
      const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
      if (d < reach + 8 && (M.gyro || d < 22 || ang2(Math.atan2(dy, dx), ang) < 1.25)) { s.dead = true; const x = s.x, y = s.y - s.z; GAME.fxFn(0.25, (c, q) => ART.FX && ART.FX.hitSpark(c, x, y, q, 'hero')); }
    }
    for (let ty = 0; ty < GAME.ROWS; ty++) for (let tx = 0; tx < GAME.COLS; tx++) {
      const cell = G.room.grid[ty][tx]; if (!cell || cell.broken) continue;
      const [cx, cy] = GAME.tileCenter(tx, ty), d = Math.hypot(cx - p.x, cy - p.y);
      if (d < reach + 22 && (M.gyro || ang2(Math.atan2(cy - p.y, cx - p.x), ang) < 1.0)) GAME.hitTile(tx, ty, 1, 'shot');
    }
    if (hit) { GAME.sfx('hit'); GAME.shake(0.12); GAME.hitstop(0.03); }
    // the first weapon item, fused into the swing
    if (fuse === 'laser') { // a laser slash along the swing
      const x1 = p.x, y1 = p.y - 2, L = 260 * Math.max(0.9, p.stats.size), x2 = x1 + Math.cos(ang) * L, y2 = y1 + Math.sin(ang) * L;
      for (const e of foes()) if (!e.invuln && touches(e, x1, y1, x2, y2, 20, 10 * p.stats.size)) { hurt(e, p.stats.damage * 1.5, { kx: Math.cos(ang) * 120, ky: Math.sin(ang) * 120 }); onHit(p, e, M, p.stats.damage, { ang }); }
      GAME.fxFn(0.2, (c, q) => ART.FX.laser(c, x1, y1 - 20, x2, y2 - 20, G.t, 1.4 * (1 - q), 'hero')); GAME.sfx('laser');
    } else if (fuse === 'orbital') { // a strike where the swing ends
      const a = ang + W.side * 0.9, x = A.clamp(p.x + Math.cos(a) * (reach + 50), FL.x0 + 10, FL.x1 - 10), y = A.clamp(p.y + Math.sin(a) * (reach + 50), FL.y0 + 10, FL.y1 - 8);
      strike(p, x, y, { M: { arc: M.arc }, dmg: p.stats.damage * 2.4, r: 56, delay: 0.12, noRocket: true });
    } else if (fuse === 'blade' && !(W.head && !W.head.dead && W.head.room === G.room)) { // the maul's head flies off as the blade
      const m = muzzle(p, p.aim || 'down'); W.head = blade(p, m.x, m.y, ang, { M: { arc: M.arc, splitter: M.splitter, rocket: M.rocket }, noCd: true });
    }
  }
  W_('sx_maul', {
    update(p, dt, aim) {
      const W = (p.wdata.maul = p.wdata.maul || { cd: 0, swing: null, side: 1 }); // same slot as the plain maul: the hero art reads its swing
      if (W.charge == null) Object.assign(W, { charge: 0, dir: 'down', full: false });
      const M = C.mods(p), fuse = p.maulFuse;
      W.cd -= dt; if (W.swing) { W.swing.t += dt; if (W.swing.t > 0.3) W.swing = null; }
      const gap = 1 / Math.max(0.6, p.stats.rate * 0.52);
      if (fuse === 'charge') { // tap = swing, hold = a charged ground slam
        if (aim) { W.dir = aim; W.charge = Math.min(1.5, W.charge + dt * (p.stats.rate / 2.7)); p.shotT0 = G.t - 0.34; if (W.charge >= 1 && !W.full) { W.full = true; GAME.sfx('charge'); } return; }
        const c = W.charge; W.charge = 0; W.full = false;
        if (c >= 0.3) { slam(p, c, M); C.heat(p, gap); W.cd = gap; return; }
        if (c > 0 && W.cd <= 0) { swing(p, W, GAME.aimAng(p, W.dir), M, null); C.heat(p, gap); W.cd = gap; }
        return;
      }
      if (!aim || W.cd > 0) return;
      W.cd = gap; C.heat(p, gap);
      swing(p, W, GAME.aimAng(p, aim), M, fuse);
    },
    draw(c, p) {
      const W = p.wdata.maul; if (!W) return;
      if (W.swing && ART.CREW_FX) { const n = W.swing.spin ? 4 : 1; for (let i = 0; i < n; i++) ART.CREW_FX.slash(c, p.x, p.y - 22, W.swing.ang + (i * PI) / 2, W.swing.t / 0.3, W.swing.side, 72); }
      if (W.charge > 0.02) { ART.FX.charge(c, p.x, p.y - 30, Math.min(1, W.charge), G.t); if (W.full) D.glow(c, p.x, p.y - 30, 30 + 4 * Math.sin(G.t * 30), P.heroShot.rgb, 0.8); }
    },
  });
})();
