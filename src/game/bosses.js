/* =====================================================================
   BOSS AI — every floor guardian, built on GAME.Enemies (boss:true).
   Art: boss.* assets (see tools/inventory.json). Telegraphs use
   ART.BOSS_KIT.warnZone + GAME.fxFn. Projectiles via GAME.shoot.

   EXPORTS
     GAME.BossTable = {1:[...], 2:[...], 3:[...], 4:['brood_queen']}
     GAME.MID_BOSSES = ['segmentor','overseer','warden']: floors 2 and 3 always get two DIFFERENT
       ones, rotating every run (G.run.midBosses, set in Floor.newRun). The floor-3 one is ELITE:
       +15% HP, everything 15% faster, enrages at 55% (and harder), extra shots, a gold aura and
       an "ELITE" name on the intro card and boss bar (e.elite, e.title).
     GAME.spawnBoss(type, room)  -> adds the boss to room.spawns (or spawns it
                                    directly when room is the current room).
                                    Multi-part bosses (segmentor, brood_queen)
                                    spawn their parts in init().
     GAME.bossHP(room) -> [{group, name, hp, max}]  one entry per boss group
                          (segments / queen + heart summed). For the boss bar.
   Testing: ?bosshp=0.1 in the URL scales every boss's HP (quick death checks).
   Entity extras: e.bossGroup (shared by parts), e.isPart (claws: not in the bar),
     e.data.minion (spawned helpers, killed when the boss group dies).
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL;
  const CX = () => (FL.x0 + FL.x1) / 2; // the room's center line (480 in a 13x7 room)
  const K = ART.BOSS_KIT;
  const PI = Math.PI, TAU = PI * 2;
  const E = GAME.Enemies;
  const { clamp, lerp, seg, smooth, easeIn, easeOut, easeInOut } = A;

  /* ============================================================ HELPERS */
  const pl = () => G.player;
  const live = (e) => e && !e.dead;
  const angP = (x, y) => { const p = pl(); return p ? Math.atan2(p.y - y, p.x - x) : PI / 2; };
  const distP = (x, y) => { const p = pl(); return p ? Math.hypot(p.x - x, p.y - y) : 999; };
  const floorNum = () => (G.run && G.run.floorNum) || 1;

  function shot(e, x, y, ang, speed, o = {}) {
    return GAME.shoot(x, y, ang, speed, Object.assign({ team: 'enemy', dmg: 0.5, kind: 'enemy', z: 26, owner: e, range: 1100, life: 7, r: 7 }, o));
  }
  function ringShots(e, x, y, n, speed, o = {}) {
    for (let i = 0; i < n; i++) shot(e, x, y, (o.off || 0) + (i / n) * TAU, speed, o);
    GAME.sfx('eshoot');
  }
  function coneShots(e, x, y, center, n, spread, speed, o = {}) {
    for (let i = 0; i < n; i++) shot(e, x, y, center + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), speed, o);
    GAME.sfx('eshoot');
  }
  // red floor warning for `dur` seconds (fades in fast, blinks out at the end)
  function warn(x, y, rx, ry, dur, o = {}) {
    return GAME.fxFn(dur, (c, p) => {
      const a = seg(p, 0, 0.15) * (1 - seg(p, 0.92, 1));
      if (o.follow && (o.follow.dead || o.follow.hidden)) return;
      const xx = o.follow ? o.follow.x : x, yy = o.follow ? o.follow.y : y;
      K.warnZone(c, xx, yy, rx, ry, G.t, a);
    }, { under: true });
  }
  // lobbed projectile landing at (tx,ty) after T seconds from height z0
  function lob(e, x, y, z0, tx, ty, T, o = {}) {
    const g = o.gravity || 620;
    const d = Math.hypot(tx - x, ty - y), ang = Math.atan2(ty - y, tx - x);
    const vz = (0 - z0 + 0.5 * g * T * T) / T;
    const s = shot(e, x, y, ang, d / T, Object.assign({ z: z0, vz, gravity: g, range: 99999 }, o));
    return s;
  }
  // small blast that only hurts the player (boss missiles, eggs)
  function blast(x, y, r = 44, dmg = 0.5, scale = 0.45) {
    GAME.fx('fx.explosion', x, y, { scale });
    GAME.decal('scorch', x, y + 2, { scale: scale * 0.8 });
    GAME.sfx('boom'); GAME.shake(0.25);
    if (distP(x, y) < r) GAME.damagePlayer(dmg, { name: 'a missile' });
  }
  function clampPos(e, mx = e.r, my = e.r * 0.7) {
    e.x = clamp(e.x, FL.x0 + mx, FL.x1 - mx);
    e.y = clamp(e.y, FL.y0 + my + 6, FL.y1 - 4);
  }
  function setAct(e, name, anim) {
    const d = e.data; d.act = name; d.at = 0; d.fired = {};
    if (anim && e.art && e.art.states[anim]) e.play(anim);
  }
  const once = (e, key) => (e.data.fired[key] ? false : (e.data.fired[key] = true));
  const animP = (e) => { const st = e.art && e.art.states[e.anim]; return st ? clamp(e.st / st.dur) : 1; };
  const animDone = (e) => animP(e) >= 1;
  // extra animation speed (enrage). core already advances e.st by dt.
  function speedUp(e, dt) { const k = e.data.spd || 1; if (k !== 1) e.st += dt * (k - 1); return dt * k; }
  function checkEnrage(e, frac = 0.4) {
    if (e.data.enraged || e.hp > e.maxHp * (e.elite ? ELITE.enrageAt : frac)) return false;
    e.data.enraged = true; e.data.spd = e.elite ? ELITE.enrageSpd : 1.3;
    setAct(e, 'enrage', e.art.states.enrage ? 'enrage' : 'hurt');
    GAME.sfx('bossroar'); GAME.shake(0.55);
    return true;
  }
  function minionsAlive(room = G.room) { return room ? room.enemies.filter((m) => !m.dead && m.data && m.data.minion).length : 0; }
  // (on the final floor the cleared-up minions drop nothing: the run is over)
  function killMinions(room = G.room) { if (!room) return; const last = G.run && G.run.floorNum >= 4; room.enemies.forEach((m) => { if (!m.dead && m.data && m.data.minion) { if (last) m.noDrop = true; GAME.killEnemy(m); } }); }
  function groupAlive(group, except, room = G.room) { return room && room.enemies.some((m) => m !== except && !m.dead && m.bossGroup === group && !m.isPart); }
  function onGroupDeath(e) {
    if (groupAlive(e.bossGroup || e.type, e)) return;
    killMinions();
    GAME.shake(1);
  }
  const HP = { 1: 1, 2: 320 / 220, 3: 420 / 220, 4: 1 };
  // ELITE: the floor-3 mid-boss is an upgraded version of itself
  const ELITE = { hp: 1.15, spd: 1.15, enrageAt: 0.55, enrageSpd: 1.45 };
  function makeElite(e) {
    if (floorNum() !== 3) return false;
    e.elite = true; e.data.spd = ELITE.spd;
    e.hp = e.maxHp = Math.round(e.maxHp * ELITE.hp);
    e.title = 'ELITE ' + String(e.def.name).replace(/^THE /, '');
    return true;
  }
  // testing aid: ?bosshp=0.1 scales every boss's HP (quick death / phase checks)
  const DBGK = +((typeof location !== 'undefined' && (location.search.match(/bosshp=([\d.]+)/) || [])[1]) || 1);
  const dbgHp = (e) => { if (DBGK !== 1) { e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * DBGK)); if (e.data.reserve) e.data.reserve = Math.round(e.data.reserve * DBGK); } };
  // scale a boss's HP to the floor it appears on (def.hp is tuned for its home floor)
  function scaleHp(e, home) {
    const f = floorNum();
    const k = (HP[Math.min(4, f)] || 1) / (HP[home] || 1);
    e.hp = e.maxHp = Math.round(e.def.hp * (k > 0 ? k : 1));
    dbgHp(e);
  }
  // bosses get hit constantly: a softer flash keeps the art readable
  // hit reaction for big bodies: a short, heavy squash around the hit center + small recoil
  function hitJuice(c, e, fn) {
    const ex = e.extra, h = ex && ex.hitAt != null && !e.dead ? e.age - ex.hitAt : 9;
    if (!(h >= 0 && h < 0.2)) return fn();
    const q = h / 0.2, env = (1 - q) * (1 - q), w = Math.cos(q * Math.PI * 2.4) * env;
    const px = e.x, py = e.y - (e.z || 0) - (e.hitY || 40);
    c.save(); c.translate(px + (ex.hitKx || 0) * 2.4 * env, py + (ex.hitKy || 0) * 1.4 * env); c.scale(1 + 0.055 * w, 1 - 0.055 * w); c.translate(-px, -py);
    fn(); c.restore();
  }
  function bossDraw(c, e) {
    const s = ART.makeState(e.art, e.anim, e.st, { fx: false, time: e.age, dir: e.dir, flash: e.flash > 0 ? 0.42 : 0 });
    hitJuice(c, e, () => ART.draw(c, e.art, s, e.x, e.y - (e.z || 0), e.scale || 1));
  }
  // acid puddles from boss fights fade after a while so the floor stays readable
  function tidyPuddles(room = G.room) {
    if (!room) return;
    for (const d of room.decals) if (d.kind === 'puddle' && d.t > 5) d.fade = clamp((d.t - 5) / 2);
    room.decals = room.decals.filter((d) => !(d.kind === 'puddle' && d.t > 7.2));
  }
  function spawnMinion(type, x, y, o = {}) {
    const def = E.defs[type]; if (!def) return null;
    const m = GAME.spawnEnemy(type, x, y, o);
    if (m) m.data.minion = true;
    return m;
  }

  /* ============================================================ MINIONS */
  // brood that orbits the Matriarch, then gets flung at the player
  E.define('boss_brood', {
    art: 'enemy.buzzlet', name: 'Brood', hp: 4, r: 10, flying: true, contact: 0.5, speed: 95,
    init(e) { e.z = 34; e.data.ang = Math.random() * TAU; e.noDamp = true; e.steer = true; e.sortBias = 20; },
    update(e, dt) {
      const m = e.data.mother;
      e.play('move', true);
      if (live(m) && !e.data.flung) {
        e.data.ang += dt * (m.data.enraged ? 2.8 : 2.1);
        const R = 84 + Math.sin(G.t * 2 + e.data.ang) * 6;
        const tx = m.x + Math.cos(e.data.ang) * R, ty = m.y + 10 + Math.sin(e.data.ang) * R * 0.55;
        e.vx = (tx - e.x) * 6; e.vy = (ty - e.y) * 6;
      } else {
        const a = angP(e.x, e.y) + Math.sin(G.t * 5 + e.data.ang) * 0.5;
        const sp = e.data.flung ? 150 : 95;
        e.vx += (Math.cos(a) * sp - e.vx) * Math.min(1, 3 * dt); e.vy += (Math.sin(a) * sp - e.vy) * Math.min(1, 3 * dt);
      }
      e.dir = e.vx < 0 ? 'left' : 'right';
    },
  });
  // little hatchling that darts at the player in bursts
  E.define('boss_mite', {
    art: 'enemy.skitter', name: 'Hatchling', hp: 6, r: 11, contact: 0.5,
    init(e) { e.data.t = Math.random() * 0.5; e.noDamp = true; e.steer = true; },
    update(e, dt) {
      e.data.t += dt;
      const ph = e.data.t % 1.0;
      if (ph < 0.42) { const a = e.data.a ?? angP(e.x, e.y); e.data.a = a; e.vx = Math.cos(a) * 165; e.vy = Math.sin(a) * 165; e.play('move', true); }
      else { e.data.a = null; e.vx *= 0.8; e.vy *= 0.8; e.play('idle', true); }
      e.dir = GAME.dirOf(e.vx || 0.01, e.vy);
    },
  });
  // turret dropped by the Warden
  const GUN = { dd: '#1f1e25', d: '#34333c', b: '#4d4b57', l: '#686572', ll: '#8d8a97' };
  E.define('warden_turret', {
    name: 'Sentry Turret', hp: 14, r: 15, contact: 0, mass: 50,
    init(e) { e.noMove = true; e.data.cd = 1.2; },
    update(e, dt) {
      e.data.cd -= dt;
      e.data.aim = angP(e.x, e.y - 20);
      if (e.data.cd <= 0) { e.data.cd = e.data.fast ? 1.1 : 1.6; e.data.fireT = G.t; shot(e, e.x, e.y + 2, e.data.aim, 210, { z: 22 }); }
    },
    draw(c, e) {
      const x = e.x, y = e.y;
      if (e.dead) { const q = clamp(e.deathT / 0.3); c.save(); c.globalAlpha = 1 - q; K.explosion(c, x, y - 14, q, 26, 9); c.restore(); return; }
      const fl = e.flash > 0;
      D.shadow(c, x, y, 16, 5);
      [-1, 1, 0].forEach((sd) => D.line(c, x, y - 10, x + sd * 13, y + (sd ? 2 : 4), P.ink, 3.4));
      [-1, 1, 0].forEach((sd) => D.line(c, x, y - 10, x + sd * 13, y + (sd ? 2 : 4), GUN.l, 1.6));
      const R = fl ? D.tintRamp(GUN, '#ffffff', 0.6) : GUN;
      D.solid(c, (c) => D.rpoly(c, [x - 12, y - 10, x + 12, y - 10, x + 10, y - 26, x - 10, y - 26], [3, 3, 6, 6]), R, { k: 1.6 });
      const a = e.data.aim || 0;
      const bx = x + Math.cos(a) * 14, by = y - 20 + Math.sin(a) * 8;
      D.line(c, x, y - 20, bx, by, P.ink, 6); D.line(c, x, y - 20, bx, by, GUN.b, 3);
      D.solid(c, (c) => D.rr(c, x - 7, y - 24, 14, 6, 2), { d: P.hazard.d, b: P.hazard.b, l: P.hazard.l }, { k: 1, h: 0, lw: 1.8 });
      const firing = e.data.fireT && G.t - e.data.fireT < 0.15;
      D.glow(c, x, y - 21, firing ? 18 : 9, P.alarm.rgb, firing ? 1 : 0.6);
      D.fill(c, (c) => D.circ(c, x, y - 21, 2.4), P.alarm.ll);
    },
  });

  /* ============================================================ GORGER (floor 1) */
  E.define('gorger', {
    art: 'boss.gorger', draw: bossDraw, name: 'THE GORGER', boss: true, hp: 220, r: 50, hitR: 64, hitY: 44, mass: 8, contact: 1,
    init(e) { e.noMove = true; e.noDamp = true; e.bossGroup = 'gorger'; scaleHp(e, 1); setAct(e, 'idle', 'idle'); e.data.wait = 1.2; e.data.hops = 0; e.data.nextAtk = 'spit'; },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      if (checkEnrage(e)) return;
      const p = animP(e);
      e.contact = 1;
      switch (d.act) {
        case 'idle':
          e.play('idle', true);
          if (d.at > d.wait) {
            if (d.hops < (d.enraged ? 1 : 2)) { d.hops++; setAct(e, 'hop', 'move'); const a = angP(e.x, e.y), dist = Math.min(150, distP(e.x, e.y)); d.from = [e.x, e.y]; d.to = [e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist * 0.8]; }
            else { d.hops = 0; setAct(e, d.nextAtk, d.nextAtk === 'spit' ? 'attack_a' : 'attack_b'); d.nextAtk = d.nextAtk === 'spit' ? (GAME.chance(0.5) ? 'vault' : 'spit') : 'spit'; }
          }
          break;
        case 'hop': {
          const air = seg(p, 0.18, 0.72);
          e.x = lerp(d.from[0], d.to[0], smooth(air)); e.y = lerp(d.from[1], d.to[1], smooth(air)); clampPos(e);
          if (p > 0.25 && p < 0.66) e.contact = 0;
          if (p >= 0.74 && once(e, 'land')) { GAME.shake(0.3); GAME.sfx('door'); if (d.enraged) ringShots(e, e.x, e.y + 6, 8, 150, { off: G.t }); }
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 0.15 : 0.3; }
          break;
        }
        case 'spit': {
          [0.46, 0.55, 0.64].forEach((t, w) => {
            if (p >= t && once(e, 'w' + w)) {
              const a = angP(e.x, e.y + 10) + (w - 1) * 0.08;
              coneShots(e, e.x, e.y + 12, a, d.enraged ? 9 : 7, d.enraged ? 1.5 : 1.25, 200 + w * 22, { z: 34, kind: w === 1 ? 'enemy_big' : 'enemy', r: w === 1 ? 9 : 7 });
              GAME.shake(0.15);
            }
          });
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 0.5 : 0.9; }
          break;
        }
        case 'vault': {
          if (p > 0.16 && p < 0.8) e.contact = 0;
          if (p >= 0.3 && once(e, 'target')) { const pp = pl(); d.from = [e.x, e.y]; d.to = [clamp(pp.x, FL.x0 + e.r, FL.x1 - e.r), clamp(pp.y, FL.y0 + e.r * 0.7 + 6, FL.y1 - 4)]; }
          if (d.from && p >= 0.3) { const q = smooth(seg(p, 0.3, 0.7)); e.x = lerp(d.from[0], d.to[0], q); e.y = lerp(d.from[1], d.to[1], q); }
          if (p >= 0.8 && once(e, 'slam')) {
            GAME.shake(0.8); GAME.sfx('boom'); GAME.hitstop(0.05);
            if (distP(e.x, e.y) < 92) GAME.damagePlayer(1, e);
            ringShots(e, e.x, e.y + 4, d.enraged ? 16 : 12, 165, { off: Math.random() });
            GAME.fxFn(0.5, (c, q) => ART.FX && ART.FX.shockwave(c, e.x, e.y, q, 120), { under: true });
          }
          if (animDone(e)) { d.from = null; setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 0.4 : 0.8; }
          break;
        }
        case 'enrage':
          if (d.at > 1.2) { setAct(e, 'idle', 'idle'); d.wait = 0.2; }
          break;
      }
    },
    onDeath(e) { onGroupDeath(e); },
  });

  /* ============================================================ HIVE MATRIARCH (floor 1) */
  E.define('hive_matriarch', {
    art: 'boss.hive_matriarch', draw: bossDraw, name: 'HIVE MATRIARCH', boss: true, hp: 220, r: 38, hitR: 54, hitY: 104, mass: 7, contact: 1, flying: true,
    init(e) { e.noMove = true; e.noDamp = true; e.bossGroup = 'hive_matriarch'; scaleHp(e, 1); setAct(e, 'drift', 'move'); e.data.wait = 1.6; e.data.tgt = [e.x, e.y]; e.data.vx = 0; e.data.vy = 0; },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      if (checkEnrage(e)) return;
      const p = animP(e);
      // drift toward a wander point in the upper two thirds; brood orbit her
      const sp = d.act === 'drift' ? (d.enraged ? 95 : 65) : 18;
      if (Math.hypot(d.tgt[0] - e.x, d.tgt[1] - e.y) < 20 || d.at % 3 < dt) d.tgt = [GAME.rand(220, 740), GAME.rand(190, 340)];
      const a = Math.atan2(d.tgt[1] - e.y, d.tgt[0] - e.x);
      d.vx += (Math.cos(a) * sp - d.vx) * Math.min(1, 2 * dt); d.vy += (Math.sin(a) * sp - d.vy) * Math.min(1, 2 * dt);
      e.x += d.vx * dt; e.y += d.vy * dt; clampPos(e, 60, 40);
      const brood = G.room.enemies.filter((m) => !m.dead && m.type === 'boss_brood' && m.data.mother === e && !m.data.flung);
      switch (d.act) {
        case 'drift':
          e.play('move', true);
          if (d.at > d.wait) setAct(e, brood.length < 2 || (minionsAlive() < 3 && GAME.chance(0.35)) ? 'birth' : 'screech', brood.length < 2 ? 'attack_a' : 'attack_b');
          break;
        case 'birth':
          if (p >= 0.5 && once(e, 'birth')) {
            const n = Math.min(d.enraged ? 3 : 2, 4 - minionsAlive());
            for (let i = 0; i < n; i++) { const m = spawnMinion('boss_brood', e.x + (i - 1) * 16, e.y + 12, { noPoof: true }); if (m) { m.data.mother = e; m.data.ang = (i / Math.max(1, n)) * TAU + G.t; } }
            GAME.sfx('die');
            if (d.enraged) coneShots(e, e.x, e.y + 8, angP(e.x, e.y), 3, 0.5, 190, { z: 50 });
          }
          if (animDone(e)) { setAct(e, 'drift', 'move'); d.wait = d.enraged ? 1.2 : 1.9; }
          break;
        case 'screech':
          if (p >= 0.38 && once(e, 'r1')) {
            ringShots(e, e.x, e.y + 6, 10, 160, { z: 56, off: 0.3 }); GAME.shake(0.3); GAME.sfx('bossroar');
            brood.forEach((m, i) => { m.data.flung = true; const aa = angP(m.x, m.y); m.vx = Math.cos(aa) * 220; m.vy = Math.sin(aa) * 220; });
          }
          if (d.enraged && p >= 0.55 && once(e, 'r2')) ringShots(e, e.x, e.y + 6, 10, 135, { z: 56, off: 0.3 + PI / 10 });
          if (animDone(e)) { setAct(e, 'drift', 'move'); d.wait = d.enraged ? 1.0 : 1.7; }
          break;
        case 'enrage':
          if (d.at > 1.1) { setAct(e, 'drift', 'move'); d.wait = 0.5; }
          break;
      }
    },
    onDeath(e) { onGroupDeath(e); },
  });

  /* ============================================================ SEGMENTOR (floor 2) */
  const SEG_SPACING = 58;
  const SEG_HP = { head: 80, body: 50, tail: 40 };
  function segDef(kind) {
    return {
      art: kind === 'head' ? 'boss.segmentor' : 'boss.segmentor_' + kind, name: 'SEGMENTOR', boss: true, draw: bossDraw,
      hp: SEG_HP[kind], r: 22, hitR: 28, hitY: 14, mass: 7, contact: 1,
      init(e) {
        e.noMove = true; e.noDamp = true; e.bossGroup = 'segmentor'; e.data.kind = kind;
        const k = (HP[Math.min(4, floorNum())] || 1) / HP[2];
        e.hp = e.maxHp = Math.round(SEG_HP[kind] * k); dbgHp(e);
        makeElite(e);
        if (kind === 'head' && !e.data.chain) buildWorm(e);
        e.play('move'); e.dir = 'down';
      },
      update(e, dt) { wormUpdate(e, dt); },
      onDeath(e) {
        const w = e.data.chain;
        if (w && w.leader === e) w.leader = null;
        onGroupDeath(e);
      },
    };
  }
  function buildWorm(head) {
    const n = 4; // body segments
    const w = { segs: [head], dir: 'down', speed: 105, turnT: 1.2, atkT: 3.0, act: 'crawl', at: 0, leader: head, fired: {}, elite: !!head.elite };
    head.data.chain = w;
    head.y = clamp(head.y, FL.y0 + 40, FL.y1 - 200);
    for (let i = 1; i <= n + 1; i++) {
      const kind = i <= n ? 'body' : 'tail';
      const s = GAME.spawnEnemy('segmentor_' + kind, head.x, head.y - i * SEG_SPACING * 0.5, { noPoof: true, data: { chain: w, idx: i } });
      if (s) { s.data.chain = w; s.active = true; w.segs.push(s); }
    }
    head.data.idx = 0;
  }
  const CARD = ['up', 'down', 'left', 'right'];
  function wormUpdate(e, dt) {
    const w = e.data.chain; if (!w) return;
    const alive = w.segs.filter((s) => !s.dead);
    if (!alive.length) return;
    const lead = alive[0];
    w.leader = lead;
    // the leader runs the shared brain once per frame
    if (e === lead) wormBrain(w, alive, dt);
    // followers keep a rope distance to the segment ahead
    const i = alive.indexOf(e);
    if (i > 0 && w.act === 'crawl') {
      const ahead = alive[i - 1];
      const dx = ahead.x - e.x, dy = ahead.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > SEG_SPACING) { e.x += (dx / d) * (d - SEG_SPACING); e.y += (dy / d) * (d - SEG_SPACING); }
      if (d > 4) e.dir = GAME.dirOf(dx, dy);
    }
    if (w.act === 'crawl') e.play('move', true);
  }
  function wormBrain(w, alive, dt) {
    const lead = alive[0];
    const enr = !w.enraged && alive.reduce((s, x) => s + x.hp, 0) < w.segs.reduce((s, x) => s + x.maxHp, 0) * (w.elite ? ELITE.enrageAt : 0.4);
    if (enr) { w.enraged = true; GAME.sfx('bossroar'); GAME.shake(0.5); alive.forEach((s) => { s.data.spd = 1.3; }); }
    const spd = w.elite ? (w.enraged ? 1.5 : ELITE.spd) : w.enraged ? 1.35 : 1;
    alive.forEach((s) => { if (spd !== 1) s.st += dt * (spd - 1); });
    w.at += dt; tidyPuddles();
    const p = animP(lead);
    switch (w.act) {
      case 'crawl': {
        w.turnT -= dt; w.atkT -= dt;
        const v = GAME.DIRV[w.dir];
        lead.vx = v[0] * w.speed * spd; lead.vy = v[1] * w.speed * spd;
        const hit = GAME.moveEntity(lead, dt);
        lead.dir = w.dir;
        if (hit.hitX || hit.hitY || w.turnT <= 0) {
          // turn 90°, preferring the player's side
          const pp = pl(); const opts = (w.dir === 'up' || w.dir === 'down') ? ['left', 'right'] : ['up', 'down'];
          let pick = opts[0];
          if (pp) { const want = opts[0] === 'left' ? (pp.x < lead.x ? 'left' : 'right') : (pp.y < lead.y ? 'up' : 'down'); pick = GAME.chance(0.7) ? want : opts[1 - opts.indexOf(want)]; }
          if (hit.hitX || hit.hitY) { const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[w.dir]; if (GAME.chance(0.15)) pick = back; }
          w.dir = pick; w.turnT = GAME.rand(0.9, 1.9);
        }
        if (w.atkT <= 0) {
          w.atkT = (w.enraged ? 2.4 : 3.4) * (w.elite ? 0.8 : 1);
          const burrow = GAME.chance(w.enraged ? 0.45 : 0.35);
          w.act = burrow ? 'burrow' : 'volley'; w.at = 0; w.fired = {};
          alive.forEach((s) => s.play(burrow ? 'attack_b' : 'attack_a'));
        }
        break;
      }
      case 'volley': {
        if (p >= 0.44 && !w.fired.v) {
          w.fired.v = true;
          alive.forEach((s, i) => {
            const k = s.data.kind, v = GAME.DIRV[s.dir || 'down'], a = Math.atan2(v[1], v[0]);
            if (s === lead) coneShots(s, s.x, s.y + 6, a, w.elite ? 7 : 5, w.elite ? 1.4 : 1.1, 190, { kind: 'acid', z: 20 });
            else if (k === 'tail') { const pp = pl(); if (pp) { lob(s, s.x, s.y, 40, pp.x, pp.y, 1.0, { kind: 'acid', r: 9 }); warn(pp.x, pp.y, 30, 10, 1.0); } }
            else if (i % 2 === (w.enraged || w.elite ? i % 2 : 1)) { shot(s, s.x, s.y, a + PI / 2, 170, { z: 30 }); shot(s, s.x, s.y, a - PI / 2, 170, { z: 30 }); }
          });
          GAME.sfx('eshoot');
        }
        if (p >= 1) { w.act = 'crawl'; w.at = 0; }
        break;
      }
      case 'burrow': {
        if (p >= 0.4 && !w.fired.under) {
          w.fired.under = true;
          alive.forEach((s) => { s.hidden = true; s.invuln = true; });
          // choose where to erupt: near the player, a line pointing at them
          const pp = pl();
          let ex = clamp(pp.x + GAME.rand(-120, 120), FL.x0 + 80, FL.x1 - 80), ey = clamp(pp.y + GAME.rand(-90, 90), FL.y0 + 90, FL.y1 - 60);
          if (Math.hypot(ex - pp.x, ey - pp.y) < 70) ex = clamp(ex + (ex < CX() ? 140 : -140), FL.x0 + 80, FL.x1 - 80);
          w.erupt = [ex, ey];
          const dir = Math.abs(pp.x - ex) > Math.abs(pp.y - ey) ? (pp.x > ex ? 'right' : 'left') : (pp.y > ey ? 'down' : 'up');
          w.dir = dir;
          const v = GAME.DIRV[dir];
          alive.forEach((s, i) => { s.x = clamp(ex - v[0] * i * SEG_SPACING * 0.6, FL.x0 + 30, FL.x1 - 30); s.y = clamp(ey - v[1] * i * SEG_SPACING * 0.6, FL.y0 + 40, FL.y1 - 4); s.dir = dir; });
          warn(ex, ey, 62, 20, (0.62 - 0.4) * lead.art.states.attack_b.dur / spd);
        }
        if (p >= 0.62 && !w.fired.up) {
          w.fired.up = true;
          alive.forEach((s) => { s.hidden = false; s.invuln = false; });
          GAME.shake(0.5); GAME.sfx('boom');
          if (distP(w.erupt[0], w.erupt[1]) < 58) GAME.damagePlayer(1, lead);
          ringShots(lead, w.erupt[0], w.erupt[1], (w.enraged ? 10 : 8) + (w.elite ? 4 : 0), 150, { z: 16, off: Math.random() });
        }
        if (p >= 1) { w.act = 'crawl'; w.at = 0; w.turnT = 0.6; }
        break;
      }
    }
  }
  E.define('segmentor', segDef('head'));
  E.define('segmentor_body', segDef('body'));
  E.define('segmentor_tail', segDef('tail'));

  /* ============================================================ OVERSEER (floor 2-3) */
  const EYE_H = 118;
  E.define('overseer', {
    art: 'boss.overseer', name: 'THE OVERSEER', boss: true, hp: 320, r: 44, hitR: 58, hitY: 110, mass: 9, contact: 1, flying: true,
    init(e) { e.noMove = true; e.noDamp = true; e.bossGroup = 'overseer'; scaleHp(e, 2); makeElite(e); setAct(e, 'drift', 'move'); e.data.wait = 1.8; e.data.tgt = [CX(), 230]; e.data.vx = 0; e.data.vy = 0; e.data.n = 0; e.y = Math.max(e.y, 200); },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      if (checkEnrage(e)) return;
      const p = animP(e);
      // slow drift that keeps its distance in the upper half
      if (d.act === 'drift') {
        if (Math.hypot(d.tgt[0] - e.x, d.tgt[1] - e.y) < 16) d.tgt = [CX() + GAME.rand(-240, 240), GAME.rand(200, 300)];
        const a = Math.atan2(d.tgt[1] - e.y, d.tgt[0] - e.x), sp = d.enraged ? 70 : 48;
        d.vx += (Math.cos(a) * sp - d.vx) * Math.min(1, 1.5 * dt); d.vy += (Math.sin(a) * sp - d.vy) * Math.min(1, 1.5 * dt);
      } else { d.vx *= 0.9; d.vy *= 0.9; }
      e.x += d.vx * dt; e.y += d.vy * dt; clampPos(e, 90, 120);
      const eyeX = e.x, eyeY = e.y;
      switch (d.act) {
        case 'drift':
          e.play('move', true);
          if (d.enraged && d.at > 0.6 && once(e, 'snipe')) coneShots(e, eyeX, eyeY + 6, angP(eyeX, eyeY), 3, 0.32, 230, { z: 60 });
          if (d.at > d.wait) { d.n++; const beam = d.n % 2 === 0; setAct(e, beam ? 'beam' : 'rings', beam ? 'attack_b' : 'attack_a'); }
          break;
        case 'rings': {
          const n = (d.enraged ? 18 : 14) + (e.elite ? 4 : 0);
          if (p >= 0.34 && once(e, 'r1')) ringShots(e, eyeX, eyeY + 4, n, 140, { z: 60, curve: 0.5, off: G.t % 1 });
          if (p >= 0.52 && once(e, 'r2')) ringShots(e, eyeX, eyeY + 4, n, 140, { z: 60, curve: -0.5, off: 0.22 + (G.t % 1) });
          if ((d.enraged || e.elite) && p >= 0.7 && once(e, 'r3')) ringShots(e, eyeX, eyeY + 4, 10, 190, { z: 60, kind: 'enemy_big', r: 9, off: 0.1 });
          if (animDone(e)) { setAct(e, 'drift', 'move'); d.wait = d.enraged ? 1.1 : 1.7; }
          break;
        }
        case 'beam': {
          const a0 = PI * 0.86, a1 = PI * 0.14;
          const fire = seg(p, 0.42, 0.86);
          const ang = p < 0.42 ? a0 : lerp(a0, a1, smooth(fire));
          d.beam = p >= 0.42 && p < 0.88 ? ang : null;
          d.tel = p < 0.42 ? a0 : null;
          if (d.beam != null) {
            if (once(e, 'zap')) { GAME.sfx('laser'); GAME.shake(0.2); }
            // beam hits along the ground line from the boss toward ang
            const pp = pl();
            if (pp) {
              const vx = Math.cos(ang), vy = Math.sin(ang);
              const rx = pp.x - eyeX, ry = pp.y - 8 - eyeY;
              const along = rx * vx + ry * vy, perp = Math.abs(rx * vy - ry * vx);
              if (along > 10 && perp < 18) GAME.damagePlayer(1, { name: 'the Overseer\'s beam' });
            }
            if (d.enraged && Math.floor(fire * 6) !== d.lastDrip) { d.lastDrip = Math.floor(fire * 6); shot(e, eyeX + Math.cos(ang) * 60, eyeY + Math.sin(ang) * 60, ang + PI / 2, 120, { z: 40 }); shot(e, eyeX + Math.cos(ang) * 60, eyeY + Math.sin(ang) * 60, ang - PI / 2, 120, { z: 40 }); }
          }
          if (animDone(e)) { d.beam = d.tel = null; setAct(e, 'drift', 'move'); d.wait = d.enraged ? 1.0 : 1.6; }
          break;
        }
        case 'enrage':
          if (d.at > 1.1) { setAct(e, 'drift', 'move'); d.wait = 0.4; }
          break;
      }
    },
    draw(c, e) {
      const d = e.data;
      const s = ART.makeState(e.art, e.anim, e.st, { fx: false, time: e.age, flash: e.flash > 0 ? 0.42 : 0 });
      hitJuice(c, e, () => ART.draw(c, e.art, s, e.x, e.y, 1));
      if (e.dead) return;
      const ex = e.x, ey = e.y - EYE_H;
      const L = 900;
      if (d.tel != null) {
        c.save(); c.setLineDash([10, 7]); c.globalAlpha = 0.45 + 0.45 * (Math.floor(G.t * 16) % 2);
        D.line(c, ex, ey, e.x + Math.cos(d.tel) * L, e.y + Math.sin(d.tel) * L, P.enemyShot.b, 2.4); c.setLineDash([]); c.restore();
      }
      if (d.beam != null && ART.FX) {
        const gx = e.x + Math.cos(d.beam) * L, gy = e.y + Math.sin(d.beam) * L;
        c.save(); c.beginPath(); c.rect(FL.x0, 0, FL.x1 - FL.x0, FL.y1); c.clip();
        ART.FX.laser(c, ex, ey, gx, gy, G.t, 1.35, 'enemy');
        c.restore();
      }
    },
    onDeath(e) { e.data.beam = e.data.tel = null; onGroupDeath(e); },
  });

  /* ============================================================ WARDEN (floor 3) */
  E.define('warden', {
    art: 'boss.warden', name: 'WARDEN MK-IV', boss: true, hp: 420, r: 48, hitR: 60, hitY: 58, mass: 10, contact: 1,
    init(e) { e.noMove = true; e.noDamp = true; e.bossGroup = 'warden'; scaleHp(e, 3); makeElite(e); setAct(e, 'walk', 'move'); e.data.wait = 1.8; e.data.n = 0; e.data.sgn = 1; e.y = Math.max(e.y, 220); },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      if (checkEnrage(e)) return;
      const p = animP(e);
      switch (d.act) {
        case 'walk': {
          e.play('move', true);
          const pp = pl(); const a = angP(e.x, e.y); const sp = d.enraged ? 75 : 52;
          e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp * 0.7;
          if (pp && distP(e.x, e.y) < 120) { e.vx *= -0.5; e.vy *= -0.5; }
          GAME.moveEntity(e, dt);
          e.dir = e.vx < 0 ? 'left' : 'right';
          if (d.at > d.wait) {
            d.n++;
            const turrets = G.room.enemies.filter((m) => !m.dead && m.type === 'warden_turret').length;
            const pick = d.n % 3 === 0 && turrets < 2 ? 'deploy' : (d.n % 2 ? 'missiles' : 'dash');
            setAct(e, pick, pick === 'missiles' ? 'attack_a' : pick === 'dash' ? 'attack_b' : 'deploy');
            if (pick === 'dash') { const ppx = pl() ? pl().x : CX(); d.sgn = ppx >= e.x ? 1 : -1; d.from = e.x; const room = d.sgn > 0 ? FL.x1 - e.r - e.x : e.x - (FL.x0 + e.r); d.dist = clamp(room, 0, 320); d.dashY = e.y; }
          }
          break;
        }
        case 'missiles': {
          const n = (d.enraged ? 10 : 8) + (e.elite ? 3 : 0);
          for (let i = 0; i < n; i++) {
            const t = 0.3 + i * (0.4 / n);
            if (p >= t && once(e, 'm' + i)) {
              const pp = pl(); const sd = i % 2 ? 1 : -1;
              const tx = clamp((pp ? pp.x : CX()) + GAME.rand(-70, 70), FL.x0 + 20, FL.x1 - 20), ty = clamp((pp ? pp.y : 300) + GAME.rand(-50, 50), FL.y0 + 20, FL.y1 - 10);
              const T = 1.05;
              const s = lob(e, e.x + sd * 56, e.y, 92, tx, ty, T, { kind: 'enemy_big', r: 9 });
              s.draw = (c, s) => { const ang = Math.atan2(s.vy - s.vz * 0.9, s.vx); if (ART.FX) ART.FX.rocket(c, s.x, s.y - s.z, ang, s.t, true); };
              s.onEnd = (s) => blast(s.x, s.y, 46, 0.5, 0.5);
              warn(tx, ty, 34, 11, T);
              GAME.sfx('shoot');
            }
          }
          if (animDone(e)) { setAct(e, 'walk', 'move'); d.wait = d.enraged ? 1.0 : 1.6; }
          break;
        }
        case 'dash': {
          const dash = seg(p, 0.42, 0.72);
          e.x = d.from + d.sgn * easeInOut(dash) * d.dist; e.y = d.dashY;
          if (p > 0.42 && p < 0.72 && once(e, 'go')) { GAME.sfx('boom'); GAME.shake(0.3); }
          if (p >= 0.72 && once(e, 'brake')) {
            GAME.shake(0.45);
            if (d.enraged || e.elite) coneShots(e, e.x + d.sgn * 40, e.y, d.sgn > 0 ? 0 : PI, d.enraged && e.elite ? 7 : 5, 1.2, 200, { z: 30 });
            shot(e, e.x, e.y, angP(e.x, e.y), 230, { z: 40, kind: 'enemy_big', r: 9 });
          }
          if (animDone(e)) { setAct(e, 'walk', 'move'); d.wait = d.enraged ? 0.9 : 1.4; }
          break;
        }
        case 'deploy':
          if (p >= 0.54 && once(e, 'drop')) { const t = spawnMinion('warden_turret', e.x, clamp(e.y + 34, FL.y0 + 30, FL.y1 - 6), { noPoof: true }); if (t) t.data.fast = d.enraged; GAME.sfx('door'); }
          if (animDone(e)) { setAct(e, 'walk', 'move'); d.wait = 1.2; }
          break;
        case 'enrage':
          if (d.at > 1.2) { setAct(e, 'walk', 'move'); d.wait = 0.4; }
          break;
      }
    },
    // the dash art slides the mech inside its own frame; compensate and mirror for leftward dashes
    draw(c, e) {
      const s = ART.makeState(e.art, e.anim, e.st, { fx: false, time: e.age, flash: e.flash > 0 ? 0.42 : 0 });
      if (e.anim === 'attack_b' && !e.dead) {
        const p = animP(e); const ox = easeInOut(seg(p, 0.42, 0.72)) * 150 - 60; const sg = e.data.sgn || 1;
        c.save(); c.translate(e.x - ox * sg, e.y);
        K.mirrored(c, sg < 0, () => ART.draw(c, e.art, s, 0, 0, 1));
        c.restore();
        return;
      }
      hitJuice(c, e, () => ART.draw(c, e.art, s, e.x, e.y, 1));
    },
    onHit(e, dmg) { if (e.data.enraged) e.hp -= dmg * 0.25; }, // exposed reactor core takes bonus damage
    onDeath(e) { onGroupDeath(e); },
  });

  /* ============================================================ BROOD QUEEN (floor 4) + CLAW + HEART */
  const QUEEN_Y = 196;
  E.define('brood_queen', {
    art: 'boss.brood_queen', draw: bossDraw, name: 'THE BROOD QUEEN', boss: true, hp: 325, r: 92, hitR: 118, hitY: 90, mass: 99, contact: 1, flying: true,
    init(e) {
      e.noMove = true; e.noDamp = true; e.bossGroup = 'brood_queen'; e.x = CX(); e.y = QUEEN_Y;
      e.data.reserve = E.defs.hive_heart.hp; // phase-2 HP shown on the bar before the heart appears
      dbgHp(e);
      setAct(e, 'idle', 'idle'); e.data.wait = 2.2; e.data.n = 0; e.data.clawT = 2.0;
      e.sortBias = -200;
    },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      e.x = CX(); e.y = QUEEN_Y; tidyPuddles();
      if (checkEnrage(e, 0.5) ) { d.clawT = 0.8; return; }
      const p = animP(e);
      // claw stomps run alongside her own attacks
      d.clawT -= dt;
      const claws = G.room.enemies.filter((m) => !m.dead && m.type === 'brood_claw');
      if (d.clawT <= 0 && claws.filter((m) => !m.hidden).length < (d.enraged ? 2 : 1)) {
        d.clawT = d.enraged ? 2.8 : 4.2;
        let cl = claws.find((m) => m.hidden);
        if (!cl) cl = GAME.spawnEnemy('brood_claw', CX(), 380, { noPoof: true });
        if (cl) { cl.data.queen = e; clawStart(cl, d.enraged && claws.some((m) => !m.hidden) ? 200 : 0); }
      }
      switch (d.act) {
        case 'idle':
          e.play('move', true);
          if (d.at > d.wait) { d.n++; setAct(e, d.n % 2 ? 'rain' : 'eggs', d.n % 2 ? 'attack_a' : 'attack_b'); }
          break;
        case 'rain': {
          // acid falls from the ceiling over the player's half of the room
          const n = d.enraged ? 11 : 8;
          for (let i = 0; i < n; i++) {
            const t = 0.36 + (i / n) * 0.34;
            if (p >= t && once(e, 'a' + i)) {
              const pp = pl();
              const near = i % 3 === 0 && pp;
              const x = near ? clamp(pp.x + GAME.rand(-30, 30), FL.x0 + 20, FL.x1 - 20) : GAME.rand(FL.x0 + 30, FL.x1 - 30);
              const y = near ? clamp(pp.y + GAME.rand(-20, 20), 300, FL.y1 - 10) : GAME.rand(300, FL.y1 - 14);
              const T = 0.95;
              const s = shot(e, x, y, 0, 0, { kind: 'acid', z: 420, vz: 0, gravity: (2 * 420) / (T * T), r: 9, range: 99999 });
              warn(x, y, 22, 8, T);
            }
          }
          if (p >= 0.32 && once(e, 'scream')) { GAME.sfx('bossroar'); GAME.shake(0.4); }
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 1.3 : 2.0; }
          break;
        }
        case 'eggs': {
          [0.38, 0.44, 0.5].forEach((t, i) => {
            if (p >= t && once(e, 'e' + i)) {
              const pp = pl();
              const tx = clamp((pp ? pp.x : CX()) + (i - 1) * 120, FL.x0 + 40, FL.x1 - 40), ty = clamp((pp ? pp.y : 400) - 30 + GAME.rand(-20, 20), 310, FL.y1 - 20);
              const s = lob(e, e.x + (i - 1) * 30, e.y + 30, 70, tx, ty, 1.1, { kind: 'acid', r: 11 });
              s.draw = (c, s) => drawEgg(c, s.x, s.y - s.z, s.t);
              s.onEnd = (s, why) => {
                GAME.decal('splat', s.x, s.y, { scale: 0.6, ramp: ART.GOO });
                if (minionsAlive() < 4) spawnMinion(GAME.chance(0.5) ? 'boss_mite' : 'boss_brood', s.x, s.y, { noPoof: true });
                else ringShots(e, s.x, s.y, 6, 140, { kind: 'acid', z: 10 });
              };
              warn(tx, ty, 26, 9, 1.1);
            }
          });
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 1.3 : 2.0; }
          break;
        }
        case 'enrage':
          if (d.at > 1.3) { setAct(e, 'idle', 'idle'); d.wait = 0.6; }
          break;
      }
    },
    onDeath(e) {
      // phase 2: she withdraws, the heart takes over
      G.room.enemies.forEach((m) => { if (!m.dead && m.type === 'brood_claw') { m.hidden = false; m.invuln = false; GAME.killEnemy(m); } });
      killMinions();
      const h = GAME.spawnEnemy('hive_heart', CX(), 330, { noPoof: true });
      if (h) { h.data.emergeAt = G.t + 2.5; h.hidden = true; h.invuln = true; warn(CX(), 330, 84, 30, 2.5); } // mark where it will burst out
      e.data.reserve = 0;
      GAME.shake(1);
    },
  });
  function drawEgg(c, x, y, t) {
    D.solid(c, (c) => D.ell(c, x, y, 8, 10), P.membrane, { k: 1.6, h: 0.8, lw: 2,
      decal: (c) => { c.fillStyle = P.flesh.d; D.rr(c, x - 8, y + 2, 16, 3, 1); c.fill(); } });
    D.glow(c, x, y, 14, P.acid.rgb, 0.4 + 0.2 * Math.sin(t * 20));
  }

  const clawMinY = (x) => (Math.abs(x - CX()) > 230 ? 150 : 290);
  // the claw: hides above the room, appears over the player, tracks, stomps, rises
  function clawStart(cl, delay) {
    const d = cl.data;
    d.act = 'wait'; d.at = -delay / 1000; d.fired = {};
    cl.hidden = true; cl.invuln = true; cl.contact = 0;
  }
  E.define('brood_claw', {
    art: 'boss.brood_claw', draw: bossDraw, name: 'Brood Claw', boss: true, hp: 99999, r: 34, hitR: 40, hitY: 60, mass: 99, contact: 0, flying: true,
    init(e) { e.noMove = true; e.noDamp = true; e.isPart = true; e.ignoreClear = true; e.noSplat = true; e.hidden = true; e.invuln = true; e.data.act = 'wait'; e.data.at = 0; e.data.fired = {}; e.sortBias = 30; },
    update(e, dt) {
      const d = e.data; d.at += dt;
      e.contact = 0;
      const q = d.queen;
      if (q && q.data.spd) e.st += dt * (q.data.spd - 1);
      switch (d.act) {
        case 'wait':
          if (d.at >= 0) { d.act = 'track'; d.at = 0; e.hidden = false; e.invuln = false; e.play('idle'); const pp = pl(); if (pp) { e.x = pp.x; e.y = clamp(pp.y, clawMinY(pp.x), FL.y1 - 6); } d.warn = warn(e.x, e.y, 64, 18, 99, { follow: e }); }
          break;
        case 'track': {
          const pp = pl();
          if (pp) { const k = Math.min(1, 3.2 * dt); e.x += (pp.x - e.x) * k; e.y += (clamp(pp.y, clawMinY(pp.x), FL.y1 - 6) - e.y) * k; }
          e.x = clamp(e.x, FL.x0 + 40, FL.x1 - 40);
          if (d.at > (q && q.data.enraged ? 1.0 : 1.35)) { d.act = 'stomp'; d.at = 0; d.fired = {}; e.play('attack_a'); }
          break;
        }
        case 'stomp': {
          const p = animP(e);
          if (p < 0.42) { const pp = pl(); if (pp && p < 0.25) { e.x += (pp.x - e.x) * Math.min(1, 1.5 * dt); } }
          if (p >= 0.48 && d.warn) { d.warn.t = d.warn.dur; d.warn = null; }
          if (p >= 0.5 && once(e, 'slam')) {
            GAME.shake(0.9); GAME.sfx('boom'); GAME.hitstop(0.05);
            const pp = pl();
            if (pp && Math.abs(pp.x - e.x) < 64 && Math.abs(pp.y - e.y) < 26) GAME.damagePlayer(1, { name: 'the Brood Queen' });
            ringShots(e, e.x, e.y, q && q.data.enraged ? 14 : 10, 150, { z: 12, off: 0.15 });
            GAME.decal('scorch', e.x, e.y + 2, { scale: 0.8 });
          }
          if (p >= 0.5 && p < 0.62) e.contact = 1;
          if (p >= 1) { d.act = 'gone'; e.hidden = true; e.invuln = true; }
          break;
        }
        case 'gone': break;
      }
    },
    onHit(e, dmg) {
      // claws are part of the queen: forward damage, never die on their own
      e.hp = 99999;
      const q = e.data.queen;
      if (live(q)) { q.hp -= dmg; q.flash = 0.12; if (q.hp <= 0) GAME.killEnemy(q); }
    },
  });

  E.define('hive_heart', {
    art: 'boss.hive_heart', draw: bossDraw, name: 'THE HIVE HEART', boss: true, hp: 325, r: 62, hitR: 76, hitY: 84, mass: 99, contact: 1, flying: true,
    init(e) { e.noMove = true; e.noDamp = true; e.bossGroup = 'brood_queen'; setAct(e, 'emerge', 'idle'); e.data.wait = 1.4; e.data.n = 0; dbgHp(e); },
    update(e, dt) {
      const d = e.data; d.at += dt; dt = speedUp(e, dt);
      if (d.act === 'emerge') {
        e.hidden = G.t < (d.emergeAt || 0); e.invuln = e.hidden;
        if (!e.hidden && once(e, 'rise')) { GAME.unstickPlayers(G.room, { pad: 6 }); GAME.sfx('bossroar'); GAME.shake(0.8); GAME.fxFn(0.6, (c, q) => ART.FX && ART.FX.shockwave(c, e.x, e.y, q, 160), { under: true }); GAME.fxFn(0.7, (c, q) => K.gooBurst(c, e.x, e.y - 60, 14, q, 77, { power: 140, size: 4 })); setAct(e, 'idle', 'idle'); d.wait = 1.0; }
        return;
      }
      tidyPuddles();
      if (checkEnrage(e, 0.4)) return;
      const p = animP(e);
      switch (d.act) {
        case 'idle':
          e.play(d.enraged ? 'enrage' : 'idle', true);
          if (d.enraged && Math.floor(d.at / 0.9) !== d.lastBurst) { d.lastBurst = Math.floor(d.at / 0.9); coneShots(e, e.x, e.y + 10, angP(e.x, e.y), 3, 0.35, 220, { z: 50 }); }
          if (d.at > d.wait) { d.n++; setAct(e, d.n % 2 ? 'pulse' : 'geysers', d.n % 2 ? 'attack_a' : 'attack_b'); }
          break;
        case 'pulse': {
          const n = d.enraged ? 16 : 12;
          if (p >= 0.42 && once(e, 'r1')) { ringShots(e, e.x, e.y + 6, n, 150, { z: 60, off: G.t % 1 }); GAME.shake(0.3); }
          if (p >= 0.54 && once(e, 'r2')) ringShots(e, e.x, e.y + 6, n, 150, { z: 60, off: 0.26 + (G.t % 1) });
          if (d.enraged && p >= 0.66 && once(e, 'r3')) ringShots(e, e.x, e.y + 6, 8, 210, { z: 60, kind: 'enemy_big', r: 9, off: 0.4 });
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 0.9 : 1.4; }
          break;
        }
        case 'geysers': {
          const G4 = [[-150, 40], [150, 40], [-120, -10], [120, -10]];
          G4.forEach(([ox, oy], i) => {
            const gx = e.x + ox, gy = e.y + oy;
            const t0 = 0.42 + i * 0.05, t1 = 0.8 + i * 0.05;
            if (p >= 0.05 + i * 0.05 && once(e, 'w' + i)) warn(gx, gy, 30, 11, (t0 - 0.05 - i * 0.05) * e.art.states.attack_b.dur / (d.spd || 1));
            if (p >= t0 && once(e, 'g' + i)) {
              GAME.sfx('splash'); GAME.shake(0.15);
              for (let k = 0; k < (d.enraged ? 4 : 3); k++) { const a = GAME.rand(0, TAU), r = GAME.rand(60, 150); lob(e, gx, gy, 30, clamp(gx + Math.cos(a) * r, FL.x0 + 20, FL.x1 - 20), clamp(gy + Math.sin(a) * r * 0.7, FL.y0 + 30, FL.y1 - 10), 0.9, { kind: 'acid', r: 8 }); }
            }
            if (p >= t0 && p < t1) { const pp = pl(); if (pp && Math.abs(pp.x - gx) < 26 && Math.abs(pp.y - gy) < 18) GAME.damagePlayer(1, { name: 'an acid geyser' }); }
          });
          if (animDone(e)) { setAct(e, 'idle', 'idle'); d.wait = d.enraged ? 0.9 : 1.4; }
          break;
        }
        case 'enrage':
          if (d.at > 1.0) { setAct(e, 'idle', 'idle'); d.wait = 0.3; }
          break;
      }
    },
    onDeath(e) { onGroupDeath(e); },
  });

  /* ============================================================ TABLE + SPAWN + BAR */
  GAME.MID_BOSSES = ['segmentor', 'overseer', 'warden'];
  GAME.BossTable = { 1: ['gorger', 'hive_matriarch'], 2: GAME.MID_BOSSES, 3: GAME.MID_BOSSES, 4: ['brood_queen'] };
  const SPAWN_AT = { gorger: [480, 250], hive_matriarch: [480, 250], segmentor: [480, 190], overseer: [480, 240], warden: [480, 250], brood_queen: [480, QUEEN_Y] };
  GAME.spawnBoss = (type, room) => {
    room = room || G.room;
    const [x0, y] = SPAWN_AT[type] || [480, 250], x = x0 - 480 + CX(); // centered in any room size
    if (room === G.room && G.room) return GAME.spawnEnemy(type, x, y, { noPoof: true });
    room.spawns = room.spawns || [];
    room.spawns.push({ type, x, y });
    room.bossType = type;
    return null;
  };
  GAME.bossHP = (room = G.room) => {
    if (!room) return [];
    room.bossMax = room.bossMax || {};
    const groups = {};
    for (const e of room.enemies) {
      if (!e.boss || e.isPart) continue;
      const g = e.bossGroup || e.type;
      const o = groups[g] || (groups[g] = { group: g, name: null, hp: 0, max: 0 });
      if (!o.name || e.type === g) o.name = e.title || (E.defs[g] && E.defs[g].name) || e.def.name;
      if (e.elite) o.elite = true;
      const res = e.dead ? 0 : e.data.reserve || 0;
      o.max += e.maxHp + (e.data.reserve || 0);
      if (!e.dead) o.hp += Math.max(0, e.hp) + res;
    }
    return Object.values(groups).map((o) => {
      const m = Math.max(room.bossMax[o.group] || 0, o.max);
      room.bossMax[o.group] = m;
      return { group: o.group, name: o.name, hp: o.hp, max: m, elite: !!o.elite };
    }).filter((o) => o.hp > 0);
  };
})();
