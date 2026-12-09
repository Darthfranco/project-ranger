/* =====================================================================
   ENEMY AI — the 14 hive aliens + encounter tables.
   Every attack plays its art telegraph before anything dangerous happens.
   Walkers path around obstacles with a shared BFS flow field.

   GAME.Encounters = { hangar:[{w, diff, set:[types]}], mines, reactor, foundry, cryo,
                       overgrowth, hive, pick(theme, floorNum, rng) -> [types] }
     The five newer aliens (next_enemies.js) join the run floor by floor: Tumbler
     from floor 2, Prismid + Shroud from 3, Psion from 4, Phalanx from 5 (NEED).
     A set with an alien that hasn't arrived yet is never picked.
   GAME.later(delay, fn)  run fn after `delay` game-seconds in the current room
                          (blocks the room from clearing until it fires)
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P;
  const G = GAME.G, FL = GAME.FL, T = GAME.T, TAU = Math.PI * 2;
  const E = GAME.Enemies;

  /* ------------------------------------------------ hit + death juice
     Every enemy (and boss — bosses.js defines after this) gets:
     · e.extra.hitAt / hitKx / hitKy  -> the art squashes + recoils from the round
     · its floor splat recolored to the shared glossy goo ramp (ART.GOO)     */
  const define0 = E.define.bind(E);
  E.define = (id, def) => {
    const onHit0 = def.onHit, onDeath0 = def.onDeath;
    def.onHit = function (e, dmg, src, G_) {
      const ex = e.extra || (e.extra = {});
      const vx = (src && src.vx) || 0, vy = (src && src.vy) || 0, n = Math.hypot(vx, vy);
      ex.hitAt = e.age; ex.hitKx = n ? vx / n : 0; ex.hitKy = n ? vy / n : 0;
      if (onHit0) return onHit0.call(this, e, dmg, src, G_);
    };
    def.onDeath = function (e, G_) {
      const ds = G.room && G.room.decals, d = ds && ds[ds.length - 1];
      if (d && d.kind === 'splat' && d.x === e.x && d.y === e.y && !d.ramp && ART.GOO) d.ramp = ART.GOO;
      if (onDeath0) return onDeath0.call(this, e, G_);
    };
    return define0(id, def);
  };

  /* ============================================================ HELPERS */
  const rand = (a, b) => a + Math.random() * (b - a);
  // decoys (Holo Decoy, Hollow's empty body) pull enemy attention while they last
  const player = () => { const d = G.decoy, p = G.player; if (d && d.t > 0 && p && !p.dead) return d.ent || (d.ent = { x: d.x, y: d.y, vx: 0, vy: 0, r: 13, footW: 11, footD: 7, dead: false, decoy: true }); return p; };
  const floorMul = () => 1 + 0.12 * Math.max(0, ((G.run && G.run.floorNum) || 1) - 1);
  const scaleHp = (e) => { e.hp = e.maxHp = Math.round(e.hp * floorMul()); };
  const spd = (e, v) => v * (e.champion ? 1.18 : 1);

  function steer(e, vx, vy, accel, dt) { const k = 1 - Math.exp(-accel * dt); e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k; }
  function toward(e, x, y, speed, accel, dt) { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1; steer(e, (dx / d) * speed, (dy / d) * speed, accel, dt); return d; }
  const face4 = (e, vx, vy) => { if (Math.abs(vx) + Math.abs(vy) > 4) e.dir = GAME.dirOf(vx, vy); };
  const faceLR = (e, vx) => { if (Math.abs(vx) > 3) e.dir = vx > 0 ? 'right' : 'left'; };
  const dur = (e, st) => (e.art && e.art.states[st] ? e.art.states[st].dur : 0.5);
  const animDone = (e) => e.st >= dur(e, e.anim);
  const distP = (e) => { const p = player(); return p ? Math.hypot(p.x - e.x, p.y - e.y) : 1e9; };
  const angP = (e, lead = 0) => { const p = player(); return Math.atan2(p.y + p.vy * lead - e.y, p.x + p.vx * lead - e.x); };
  const los = (e) => { const p = player(); return GAME.lineClear(e.x, e.y - 8, p.x, p.y - 8); };
  const playerOk = () => { const p = player(); return p && !p.dead; };
  function fire(e, ang, speed, o = {}) {
    // aimed shots leave from the alien's drawn body; low shots (stomp rings) stay near the floor
    const z0 = o.z ?? 20;
    const B = z0 >= 18 && GAME.enemyBody ? GAME.enemyBody(e) : null;
    const z = B ? A.clamp(e.y - B.cy, 12, 64) : z0;
    const s = GAME.shoot(e.x + (o.ox || 0), e.y + (o.oy || 0) * 0.5, ang, speed, Object.assign({ team: 'enemy', dmg: 0.5, kind: 'enemy', owner: e, r: 7 }, o, { z }));
    GAME.sfx('eshoot');
    return s;
  }
  function inRoom(x, y, pad = 24) { return [A.clamp(x, FL.x0 + pad, FL.x1 - pad), A.clamp(y, FL.y0 + pad + 10, FL.y1 - 6)]; }
  function resetAtk(e) { e.data.fired = 0; }
  function common(e) { e.steer = true; scaleHp(e); e.data.seed = Math.random() * 100; e.data.cd = rand(0.8, 1.8); }

  /* ------------------------------------------------ timers (hidden ents) */
  E.define('fx_timer', {
    art: 'none', hp: 1, r: 1, flying: true, contact: 0,
    init(e) { e.hidden = true; e.noMove = true; e.steer = true; },
    update(e, dt) {
      e.data.t -= dt;
      if (e.data.t <= 0 && !e.data.done) { e.data.done = true; try { e.data.fn && e.data.fn(); } catch (err) { console.error(err); } e.dead = true; e.deathT = 99; }
    },
  });
  GAME.later = (t, fn) => GAME.spawnEnemy('fx_timer', 480, 300, { noPoof: true, active: true, data: { t, fn } });

  /* ------------------------------------------------ walking + flow field */
  const walkable = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= GAME.COLS || ty >= GAME.ROWS) return false;
    const c = G.room.grid[ty][tx];
    if (!c || c.broken) return true;
    const d = GAME.TILES[c.type];
    return !d.solid && !d.pit;
  };
  const flow = { room: null, key: '', t: -9, dist: null };
  function flowField() {
    const p = player(), room = G.room;
    let { tx, ty } = GAME.tileAt(p.x, p.y - 4);
    tx = A.clamp(tx, 0, GAME.COLS - 1); ty = A.clamp(ty, 0, GAME.ROWS - 1);
    const key = tx + ',' + ty;
    if (flow.room === room && flow.key === key && G.t - flow.t < 0.6) return flow.dist;
    const C = GAME.COLS, R = GAME.ROWS, dist = new Array(C * R).fill(Infinity);
    const q = [[tx, ty]]; dist[ty * C + tx] = 0;
    while (q.length) {
      const [x, y] = q.shift(); const d0 = dist[y * C + x];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!walkable(nx, ny) || dist[ny * C + nx] <= d0 + 1) continue;
        dist[ny * C + nx] = d0 + 1; q.push([nx, ny]);
      }
    }
    Object.assign(flow, { room, key, t: G.t, dist });
    return dist;
  }
  function groundClear(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14);
    for (let i = 1; i < n; i++) { const t = i / n; const { tx, ty, inside } = GAME.tileAt(A.lerp(x0, x1, t), A.lerp(y0, y1, t) - 4); if (inside && !walkable(tx, ty)) return false; }
    return true;
  }
  // unit vector a walker should move along to reach the player
  function seekDir(e) {
    const p = player();
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.flying || groundClear(e.x, e.y, p.x, p.y)) return [dx / d, dy / d];
    const dist = flowField();
    const { tx, ty } = GAME.tileAt(e.x, e.y - 4);
    const C = GAME.COLS;
    let best = null, bd = (tx >= 0 && ty >= 0 && tx < C && ty < GAME.ROWS) ? dist[ty * C + tx] : Infinity;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = tx + ox, ny = ty + oy;
      if (!walkable(nx, ny)) continue;
      if (ox && oy && (!walkable(tx + ox, ty) || !walkable(tx, ty + oy))) continue;
      const v = dist[ny * C + nx] + (ox && oy ? 0.4 : 0);
      if (v < bd) { bd = v; best = [nx, ny]; }
    }
    if (!best) return [dx / d, dy / d];
    const [cx, cy] = GAME.tileCenter(best[0], best[1]);
    const ex = cx - e.x, ey = cy + 10 - e.y, el = Math.hypot(ex, ey) || 1;
    return [ex / el, ey / el];
  }
  function nearestFree(x, y) {
    const free = GAME.freeTiles({ awayFromDoors: false });
    let best = null, bd = 1e9;
    for (const f of free) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }

  /* ============================================================ 1 BUZZLET */
  E.define('buzzlet', {
    art: 'enemy.buzzlet', name: 'Buzzlet', hp: 4, r: 10, flying: true, contact: 0.5,
    init(e) { common(e); e.play('move'); },
    update(e, dt) {
      if (!playerOk()) return;
      const p = player(), s = e.data.seed, t = e.age;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const pull = spd(e, 62);
      steer(e, (dx / d) * pull + Math.sin(t * 5.1 + s) * 80 + Math.sin(t * 1.7 + s * 3) * 30, (dy / d) * pull + Math.cos(t * 4.3 + s * 2) * 66, 5, dt);
      faceLR(e, e.vx); e.play('move', true);
    },
  });

  /* ============================================================ 2 STINGER */
  E.define('stinger', {
    art: 'enemy.stinger', name: 'Stinger', hp: 7, r: 12, flying: true, contact: 0.5,
    init(e) { common(e); e.play('move'); e.data.cd = rand(1.4, 2.4); },
    update(e, dt) {
      if (!playerOk()) return;
      const p = player(), s = e.data.seed, D_ = e.data;
      if (e.anim === 'attack') {
        const t = e.st, total = dur(e, 'attack');
        if (t < 0.42) { steer(e, 0, 0, 6, dt); D_.aim = Math.atan2(p.y - e.y, p.x - e.x); faceLR(e, Math.cos(D_.aim) * 10); }
        else if (t < 0.64) { if (!D_.fired) { D_.fired = 1; GAME.sfx('charge'); } const sp = spd(e, 430); steer(e, Math.cos(D_.aim) * sp, Math.sin(D_.aim) * sp, 30, dt); }
        else steer(e, 0, 0, 4, dt);
        if (t >= total) { e.play('move'); D_.cd = rand(1.8, 2.8); }
        return;
      }
      D_.cd -= dt;
      const d = distP(e);
      const want = 150, a = Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(e.age * 0.9 + s) * 0.9;
      const tx = p.x + Math.cos(a) * want, ty = p.y - 20 + Math.sin(a) * want * 0.7;
      toward(e, tx, ty, spd(e, 95), 3, dt);
      e.vx += Math.sin(e.age * 6 + s) * 40 * dt * 6;
      faceLR(e, p.x - e.x); e.play('move', true);
      if (D_.cd <= 0 && d < 300) { resetAtk(e); e.play('attack'); faceLR(e, p.x - e.x); }
    },
  });

  /* ============================================================ 3 SPITTER */
  E.define('spitter', {
    art: 'enemy.spitter', name: 'Spitter', hp: 10, r: 14, flying: true, contact: 0.5,
    init(e) { common(e); e.play('move'); e.data.cd = rand(1.2, 2.2); },
    update(e, dt) {
      if (!playerOk()) return;
      const p = player(), D_ = e.data;
      if (e.anim === 'attack') {
        steer(e, 0, 0, 5, dt);
        if (!D_.fired && e.st >= 0.47) { D_.fired = 1; fire(e, angP(e, 0.15), spd(e, 200), { kind: 'enemy_big', r: 9, z: 26, oy: 8 }); }
        if (animDone(e)) { e.play('move'); D_.cd = rand(2.0, 3.0); }
        return;
      }
      D_.cd -= dt;
      // drift to a lazy orbit at mid range
      const a = Math.atan2(e.y - p.y, e.x - p.x) + 0.35 * Math.sin(e.age * 0.5 + D_.seed);
      toward(e, p.x + Math.cos(a) * 190, p.y + Math.sin(a) * 150, spd(e, 38), 1.5, dt);
      faceLR(e, e.vx); e.play('move', true);
      if (D_.cd <= 0 && distP(e) < 420 && los(e)) { resetAtk(e); e.play('attack'); }
    },
  });

  /* ============================================================ 4 SHAMBLER */
  E.define('shambler', {
    art: 'enemy.shambler', name: 'Shambler', hp: 12, r: 15, contact: 0.5,
    init(e) { common(e); e.play('move'); },
    update(e, dt) {
      if (!playerOk()) { steer(e, 0, 0, 5, dt); e.play('idle', true); return; }
      const p = player(), D_ = e.data;
      if (e.anim === 'attack') {
        const t = e.st;
        if (t > 0.38 && t < 0.52) { const a = D_.lunge; steer(e, Math.cos(a) * 170, Math.sin(a) * 170, 20, dt); }
        else steer(e, 0, 0, 8, dt);
        if (animDone(e)) { e.play('move'); D_.cd = 1.1; }
        return;
      }
      D_.cd -= dt;
      const [ux, uy] = seekDir(e);
      const sp = spd(e, 64) * (0.85 + 0.15 * Math.sin(e.age * 3 + D_.seed));
      steer(e, ux * sp, uy * sp, 6, dt);
      face4(e, ux, uy); e.play('move', true);
      if (D_.cd <= 0 && distP(e) < 54) { D_.lunge = angP(e); face4(e, Math.cos(D_.lunge), Math.sin(D_.lunge)); e.play('attack'); }
    },
  });

  /* ============================================================ 5 POLYP */
  E.define('polyp', {
    art: 'enemy.polyp', name: 'Polyp', hp: 14, r: 17, contact: 0.5, mass: 99,
    init(e) { common(e); e.noMove = true; e.play('move'); e.data.cd = rand(0.6, 1.4); },
    update(e, dt) {
      e.vx = e.vy = 0;
      if (e.anim === 'move') { if (animDone(e)) e.play('idle'); return; }
      if (!playerOk()) { e.play('idle', true); return; }
      const p = player(), D_ = e.data;
      if (e.anim === 'attack') {
        if (!D_.fired && e.st >= 0.5) {
          D_.fired = 1;
          const v = GAME.DIRV[e.dir];
          fire(e, Math.atan2(v[1], v[0]), spd(e, 240), { z: 30, ox: v[0] * 12, oy: v[1] * 8 });
        }
        if (animDone(e)) { e.play('idle'); D_.cd = rand(1.3, 1.9); }
        return;
      }
      D_.cd -= dt;
      const dx = p.x - e.x, dy = p.y - e.y;
      const aligned = Math.abs(dx) < 34 || Math.abs(dy) < 34;
      if (D_.cd <= 0 && (aligned || D_.cd < -3) && los(e)) { e.dir = GAME.dirOf(dx, dy); resetAtk(e); e.play('attack'); }
    },
  });

  /* ============================================================ 6 GLOOP */
  E.define('gloop', {
    art: 'enemy.gloop', name: 'Gloop', hp: 12, r: 16, contact: 0.5,
    init(e) { common(e); e.play('idle'); e.data.wait = rand(0.4, 1); e.data.hops = 0; },
    update(e, dt) {
      const D_ = e.data;
      if (e.anim === 'idle') {
        steer(e, 0, 0, 10, dt);
        D_.wait -= dt;
        if (D_.wait <= 0 && playerOk()) {
          const p = player();
          let a = angP(e) + rand(-0.5, 0.5);
          if (D_.hops >= 2 && distP(e) < 380) { D_.hops = 0; D_.big = true; resetAtk(e); e.play('attack'); }
          else { D_.hops++; D_.big = false; e.play('move'); }
          D_.hopA = a;
          D_.hopD = D_.big ? Math.min(150, Math.hypot(p.x - e.x, p.y - e.y)) : 70;
        }
        return;
      }
      const big = e.anim === 'attack';
      const total = dur(e, e.anim), p01 = e.st / total;
      const a0 = 0.16, a1 = big ? 0.45 : 0.72;
      if (p01 > a0 && p01 < a1) { const sp = D_.hopD / ((a1 - a0) * total); e.vx = Math.cos(D_.hopA) * sp; e.vy = Math.sin(D_.hopA) * sp; }
      else steer(e, 0, 0, 16, dt);
      e.contact = p01 > a0 + 0.05 && p01 < a1 - 0.05 ? 0 : 0.5;
      if (big && !D_.fired && p01 >= 0.47) {
        D_.fired = 1; GAME.shake(0.12);
        const off = Math.random() < 0.5 ? 0 : Math.PI / 4;
        for (let i = 0; i < 4; i++) fire(e, off + (i * TAU) / 4, spd(e, 210), { z: 14 });
      }
      if (p01 >= 1) { e.play('idle'); D_.wait = big ? rand(0.8, 1.2) : rand(0.25, 0.6); }
    },
  });

  /* ============================================================ 7 LARVA */
  E.define('larva', {
    art: 'enemy.larva', name: 'Larva', hp: 10, r: 14, contact: 0.5, mass: 1.4,
    init(e) { common(e); e.noMove = true; e.play('move'); e.data.wander = GAME.pick(['up', 'down', 'left', 'right']); e.data.wt = rand(0.6, 1.4); e.data.cd = rand(0.8, 1.6); },
    update(e, dt) {
      const D_ = e.data;
      const mv = () => GAME.moveEntity(e, dt);
      if (D_.stun > 0) { D_.stun -= dt; steer(e, 0, 0, 12, dt); mv(); if (D_.stun <= 0) e.play('move'); return; }
      if (e.anim === 'attack' || D_.charging) {
        const v = GAME.DIRV[e.dir];
        if (e.anim === 'attack' && e.st < 0.38) { steer(e, 0, 0, 14, dt); mv(); return; }
        if (!D_.charging) { D_.charging = true; GAME.sfx('charge'); }
        const sp = spd(e, 340);
        e.vx = v[0] * sp; e.vy = v[1] * sp;
        const bx = e.x, by = e.y;
        const hit = mv();
        if (e.anim === 'attack' && animDone(e)) e.play('move');
        if (hit.hitX || hit.hitY || Math.hypot(e.x - bx, e.y - by) < sp * dt * 0.3) {
          D_.charging = false; D_.stun = 0.7; D_.cd = rand(1.2, 1.8); GAME.shake(0.15); e.play('idle');
          GAME.fxFn(0.35, (c, q) => ART.FX && ART.FX.poof(c, e.x + v[0] * 14, e.y - 8, q, 0.7, 3));
        }
        return;
      }
      D_.cd -= dt; D_.wt -= dt;
      if (D_.wt <= 0) { D_.wander = GAME.pick(['up', 'down', 'left', 'right']); D_.wt = rand(0.8, 1.6); }
      const v = GAME.DIRV[D_.wander];
      steer(e, v[0] * spd(e, 42), v[1] * spd(e, 42), 6, dt);
      const hit = mv();
      if (hit.hitX || hit.hitY) D_.wt = 0;
      e.dir = D_.wander; e.play('move', true);
      if (D_.cd <= 0 && playerOk()) {
        const p = player(), dx = p.x - e.x, dy = p.y - e.y;
        if ((Math.abs(dx) < 26 || Math.abs(dy) < 26) && los(e)) { e.dir = GAME.dirOf(dx, dy); e.vx = e.vy = 0; resetAtk(e); e.play('attack'); }
      }
    },
  });

  /* ============================================================ 8 SKITTER */
  E.define('skitter', {
    art: 'enemy.skitter', name: 'Skitter', hp: 5, r: 11, contact: 0.5,
    init(e) { common(e); e.play('idle'); e.data.wait = rand(0.2, 0.6); },
    update(e, dt) {
      const D_ = e.data;
      if (!playerOk()) { steer(e, 0, 0, 8, dt); e.play('idle', true); return; }
      const p = player();
      if (e.anim === 'attack') {
        const t = e.st;
        if (t > 0.28 && t < 0.52) { const sp = spd(e, 330); steer(e, Math.cos(D_.pa) * sp, Math.sin(D_.pa) * sp, 25, dt); }
        else steer(e, 0, 0, 12, dt);
        if (animDone(e)) { e.play('idle'); D_.wait = rand(0.4, 0.8); D_.cd = 1.6; }
        return;
      }
      D_.cd = (D_.cd || 0) - dt;
      if (e.anim === 'move') {
        D_.dt_ -= dt;
        const sp = spd(e, 210);
        steer(e, Math.cos(D_.da) * sp, Math.sin(D_.da) * sp, 14, dt);
        if (D_.dt_ <= 0) { e.play('idle'); D_.wait = rand(0.25, 0.6); }
        return;
      }
      steer(e, 0, 0, 14, dt);
      D_.wait -= dt;
      if (D_.wait <= 0) {
        if (distP(e) < 110 && D_.cd <= 0) { D_.pa = angP(e, 0.2); resetAtk(e); e.play('attack'); return; }
        const [ux, uy] = seekDir(e);
        D_.da = Math.atan2(uy, ux) + rand(-0.7, 0.7); D_.dt_ = rand(0.25, 0.42); e.play('move');
      }
    },
  });

  /* ============================================================ 9 LEAPER */
  E.define('leaper', {
    art: 'enemy.leaper', name: 'Leaper', hp: 14, r: 16, contact: 0.5,
    init(e) { common(e); e.play('idle'); e.data.wait = rand(0.6, 1.2); e.data.hops = 0; },
    update(e, dt) {
      const D_ = e.data;
      if (e.anim === 'idle') {
        steer(e, 0, 0, 12, dt); D_.wait -= dt;
        if (D_.wait <= 0 && playerOk()) {
          const p = player();
          if (D_.hops >= 1 && distP(e) < 420) {
            D_.hops = 0; resetAtk(e); e.play('attack');
            const d = Math.min(240, distP(e)), a = angP(e, 0.3);
            const [tx, ty] = inRoom(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d);
            D_.from = [e.x, e.y]; D_.to = [tx, ty];
            const f = GAME.freeTiles({ awayFromDoors: false }).find((t) => Math.hypot(t.x - tx, t.y - ty) < 40);
            if (!f && GAME.blockedAt(tx, ty - 6, e.r, { flying: false })) { const n = nearestFree(tx, ty); if (n) D_.to = [n.x, n.y]; }
          } else { D_.hops++; D_.hopA = angP(e) + rand(-0.6, 0.6); e.play('move'); }
        }
        return;
      }
      const total = dur(e, e.anim), p01 = e.st / total;
      if (e.anim === 'move') {
        if (p01 > 0.2 && p01 < 0.75) { const sp = 80 / (0.55 * total); e.vx = Math.cos(D_.hopA) * sp; e.vy = Math.sin(D_.hopA) * sp; } else steer(e, 0, 0, 16, dt);
        if (p01 >= 1) { e.play('idle'); D_.wait = rand(0.2, 0.5); }
        return;
      }
      // big jump: fly over everything, land with a shockwave
      const air = A.seg(p01, 0.18, 0.72);
      if (air > 0 && air < 1) {
        e.flying = true; e.contact = 0; e.noMove = true;
        const k = A.smooth(air);
        e.x = A.lerp(D_.from[0], D_.to[0], k); e.y = A.lerp(D_.from[1], D_.to[1], k); e.vx = e.vy = 0;
      } else if (air >= 1 && !D_.fired) {
        D_.fired = 1; e.flying = false; e.contact = 0.5; e.noMove = false;
        GAME.shake(0.3); GAME.sfx('boom');
        const x = e.x, y = e.y;
        GAME.fxFn(0.5, (c, q) => ART.FX && ART.FX.shockwave(c, x, y, q, 110), { under: true });
        for (let i = 0; i < 8; i++) fire(e, (i * TAU) / 8 + 0.2, spd(e, 170), { z: 10 });
        if (playerOk() && G.player && Math.hypot(G.player.x - x, G.player.y - y) < 52) GAME.damagePlayer(0.5, e);
      } else steer(e, 0, 0, 14, dt);
      if (p01 >= 1) { e.flying = false; e.contact = 0.5; e.noMove = false; e.play('idle'); D_.wait = rand(0.9, 1.4); }
    },
  });

  /* ============================================================ 10 SHELLBACK */
  E.define('shellback', {
    art: 'enemy.shellback', name: 'Shellback', hp: 16, r: 17, contact: 0.5, mass: 99,
    init(e) { common(e); e.noMove = true; e.play('closed'); e.invuln = true; e.data.wait = rand(1.2, 2.2); },
    update(e, dt) {
      e.vx = e.vy = 0;
      const D_ = e.data;
      if (e.anim === 'closed') {
        e.invuln = true; D_.wait -= dt;
        if (D_.wait <= 0 && playerOk() && distP(e) < 520) { e.play('open'); e.invuln = false; }
        return;
      }
      if (e.anim === 'open') {
        e.invuln = false;
        if (e.st > 0.45) { resetAtk(e); e.play('attack'); }
        return;
      }
      if (e.anim === 'attack') {
        e.invuln = e.st < 0.12 || e.st > 1.25;
        if (!D_.fired && e.st >= 0.7 && playerOk()) {
          D_.fired = 1;
          const a = angP(e);
          for (const off of [-0.3, 0, 0.3]) fire(e, a + off, spd(e, 220), { z: 18, oy: 4 });
        }
        if (animDone(e)) { e.play('closed'); e.invuln = true; D_.wait = rand(1.6, 2.6); }
        return;
      }
      e.play('closed');
    },
  });

  /* ============================================================ 11 BROODSAC */
  E.define('broodsac', {
    art: 'enemy.broodsac', name: 'Broodsac', hp: 20, r: 20, contact: 0.5, mass: 2.5,
    init(e) { common(e); e.play('move'); e.data.cd = rand(2, 3); e.data.kids = []; },
    update(e, dt) {
      const D_ = e.data;
      if (!playerOk()) { steer(e, 0, 0, 5, dt); e.play('idle', true); return; }
      const p = player();
      if (e.anim === 'attack') {
        steer(e, 0, 0, 6, dt);
        if (!D_.fired && e.st >= 0.75) {
          D_.fired = 1;
          const k = GAME.spawnEnemy('buzzlet', e.x + rand(-10, 10), e.y - 4, { noPoof: true });
          if (k) { k.vx = rand(-80, 80); k.vy = rand(40, 90); D_.kids.push(k); }
        }
        if (animDone(e)) { e.play('move'); D_.cd = rand(3.2, 4.4); }
        return;
      }
      D_.cd -= dt;
      // waddle away to keep distance, along the room
      const d = distP(e);
      const away = d < 230 ? -1 : d > 330 ? 0.4 : 0;
      const a = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(e.age * 0.6 + D_.seed) * 0.8;
      steer(e, Math.cos(a) * 36 * away + Math.sin(e.age * 0.4 + D_.seed) * 18, Math.sin(a) * 36 * away, 2.5, dt);
      e.play('move', true);
      D_.kids = D_.kids.filter((k) => !k.dead);
      if (D_.cd <= 0 && D_.kids.length < 3) { resetAtk(e); e.play('attack'); }
    },
    onDeath(e) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.4;
        const k = GAME.spawnEnemy('buzzlet', e.x + Math.cos(a) * 14, e.y - 6 + Math.sin(a) * 10, { noPoof: true });
        if (k) { k.vx = Math.cos(a) * 160; k.vy = Math.sin(a) * 120; }
      }
    },
  });

  /* ============================================================ 12 VOLATILE */
  E.define('volatile', {
    art: 'enemy.volatile', name: 'Volatile', hp: 8, r: 15, flying: true, contact: 0.5,
    init(e) { common(e); e.play('move'); e.noSplat = true; e.noDrop = false; },
    update(e, dt) {
      const D_ = e.data;
      if (!playerOk()) { steer(e, 0, 0, 3, dt); return; }
      const p = player();
      if (e.anim === 'attack') {
        steer(e, 0, 0, 3, dt);
        if (animDone(e)) GAME.killEnemy(e); // self-destruct
        return;
      }
      const d = toward(e, p.x + Math.sin(e.age * 1.3 + D_.seed) * 30, p.y - 10, spd(e, 64), 1.8, dt);
      faceLR(e, e.vx); e.play('move', true);
      if (d < 86 && e.age > 1.2) e.play('attack');
    },
    onDeath(e) {
      const x = e.x, y = e.y;
      GAME.later(0.16, () => GAME.explode(x, y - 10, { r: 86, dmg: 30, playerDmg: 1, name: 'a Volatile', scale: 0.9 }));
    },
  });

  /* ============================================================ 13 BURROWER */
  E.define('burrower', {
    art: 'enemy.burrower', name: 'Burrower', hp: 14, r: 16, contact: 0.5, mass: 3,
    init(e) { common(e); burrow(e, true); e.data.under = rand(1, 1.6); },
    update(e, dt) {
      const D_ = e.data;
      if (D_.state === 'under') {
        D_.under -= dt;
        if (playerOk()) { if (!D_.dest) D_.dest = pickSurface(e); toward(e, D_.dest[0], D_.dest[1], spd(e, 95), 4, dt); }
        e.play('move', true);
        if (D_.under <= 0 || (D_.dest && Math.hypot(D_.dest[0] - e.x, D_.dest[1] - e.y) < 10 && D_.under < 0.6)) {
          if (GAME.blockedAt(e.x, e.y - 6, e.r, { flying: false })) { const n = nearestFree(e.x, e.y); if (n) { e.x = n.x; e.y = n.y; } }
          D_.state = 'up'; e.play('emerge'); e.vx = e.vy = 0; GAME.sfx('step');
        }
        return;
      }
      steer(e, 0, 0, 14, dt);
      if (e.anim === 'emerge') { surface(e, e.st > 0.25); if (animDone(e)) { resetAtk(e); e.play('attack'); } return; }
      if (e.anim === 'attack') {
        if (!D_.fired && e.st >= 0.3) {
          D_.fired = 1; GAME.shake(0.1);
          const n = e.champion ? 12 : 10, off = Math.random() * TAU;
          for (let i = 0; i < n; i++) fire(e, off + (i * TAU) / n, spd(e, 165), { z: 22 });
        }
        if (animDone(e)) { e.play('idle'); D_.idle = rand(0.6, 1); }
        return;
      }
      if (e.anim === 'idle') { D_.idle -= dt; if (D_.idle <= 0) e.play('submerge'); return; }
      if (e.anim === 'submerge') { if (e.st > 0.3) surface(e, false); if (animDone(e)) { burrow(e); D_.under = rand(1.4, 2.4); } return; }
    },
  });
  function surface(e, on) { e.intangible = !on; e.contact = on ? 0.5 : 0; }
  function burrow(e) { const D_ = e.data; D_.state = 'under'; D_.dest = null; surface(e, false); e.flying = false; e.play('move'); }
  function pickSurface(e) {
    const p = player();
    const free = GAME.freeTiles({ awayFrom: p, minDist: 120 }).filter((f) => Math.hypot(f.x - p.x, f.y - p.y) < 300);
    const f = free.length ? GAME.pick(free) : { x: e.x, y: e.y };
    return [f.x, f.y];
  }

  /* ============================================================ 14 HUSK */
  E.define('husk', {
    art: 'enemy.husk', name: 'Husk', hp: 22, r: 15, contact: 0.5, mass: 2,
    init(e) { common(e); e.play('move'); },
    update(e, dt) {
      const D_ = e.data;
      if (!playerOk()) { steer(e, 0, 0, 5, dt); e.play('idle', true); return; }
      if (e.anim === 'attack') {
        const t = e.st;
        if (t > 0.4 && t < 0.6) steer(e, Math.cos(D_.lunge) * 150, Math.sin(D_.lunge) * 150, 18, dt);
        else steer(e, 0, 0, 8, dt);
        if (animDone(e)) { e.play('move'); D_.cd = 1.4; }
        return;
      }
      D_.cd -= dt;
      const [ux, uy] = seekDir(e);
      const sp = spd(e, 40);
      steer(e, ux * sp, uy * sp, 4, dt);
      face4(e, ux, uy); e.play('move', true);
      if (D_.cd <= 0 && distP(e) < 62) { D_.lunge = angP(e); face4(e, Math.cos(D_.lunge), Math.sin(D_.lunge)); e.play('attack'); }
    },
    onDeath(e) {
      const [x, y] = inRoom(e.x + 70, e.y + 6);
      GAME.later(1.45, () => {
        const k = GAME.spawnEnemy('skitter', x, y, { noPoof: true });
        if (k) { k.hp = k.maxHp = 4; k.active = true; k.data.wait = 0.3; }
      });
    },
  });

  /* ============================================================ ENCOUNTERS */
  const enc = (w, diff, ...set) => ({ w, diff, set });
  const Enc = (GAME.Encounters = {
    hangar: [
      enc(10, 1, 'buzzlet', 'buzzlet', 'buzzlet'),
      enc(9, 1, 'shambler', 'shambler'),
      enc(8, 1, 'shambler', 'buzzlet', 'buzzlet'),
      enc(7, 1, 'spitter', 'buzzlet', 'buzzlet'),
      enc(7, 1, 'larva', 'larva'),
      enc(6, 2, 'gloop', 'shambler'),
      enc(6, 2, 'polyp', 'polyp', 'buzzlet'),
      enc(6, 2, 'spitter', 'spitter'),
      enc(5, 2, 'skitter', 'skitter', 'skitter'),
      enc(5, 2, 'shambler', 'shambler', 'shambler'),
      enc(4, 2, 'gloop', 'gloop'),
      enc(4, 3, 'larva', 'spitter', 'buzzlet', 'buzzlet'),
      enc(3, 3, 'broodsac', 'shambler'),
    ],
    mines: [
      enc(8, 2, 'skitter', 'skitter', 'skitter', 'skitter'),
      enc(8, 2, 'leaper', 'shambler'),
      enc(7, 2, 'larva', 'larva', 'polyp'),
      enc(7, 2, 'gloop', 'gloop', 'buzzlet'),
      enc(7, 2, 'burrower', 'skitter', 'skitter'),
      enc(6, 3, 'stinger', 'stinger'),
      enc(6, 3, 'shellback', 'shambler', 'shambler'),
      enc(6, 3, 'leaper', 'leaper'),
      enc(5, 3, 'burrower', 'burrower'),
      enc(5, 3, 'polyp', 'polyp', 'larva', 'larva'),
      enc(4, 3, 'broodsac', 'spitter'),
      enc(4, 4, 'husk', 'skitter', 'skitter'),
      enc(3, 4, 'stinger', 'gloop', 'gloop'),
      // newer aliens (NEED gates them by floor)
      enc(8, 2, 'tumbler', 'tumbler', 'skitter'),
      enc(7, 2, 'tumbler', 'shambler', 'shambler'),
      enc(6, 3, 'tumbler', 'tumbler', 'leaper'),
      enc(5, 3, 'prismid', 'skitter', 'skitter', 'skitter'),
      enc(4, 4, 'shroud', 'burrower', 'burrower'),
    ],
    reactor: [
      enc(8, 3, 'stinger', 'stinger', 'buzzlet', 'buzzlet'),
      enc(8, 3, 'shellback', 'shellback', 'spitter'),
      enc(7, 3, 'volatile', 'volatile', 'shambler'),
      enc(7, 3, 'husk', 'husk'),
      enc(7, 3, 'polyp', 'polyp', 'polyp', 'stinger'),
      enc(6, 3, 'larva', 'larva', 'larva', 'volatile'),
      enc(6, 4, 'burrower', 'burrower', 'skitter', 'skitter'),
      enc(6, 4, 'leaper', 'leaper', 'gloop'),
      enc(5, 4, 'broodsac', 'broodsac'),
      enc(5, 4, 'husk', 'volatile', 'volatile', 'spitter'),
      enc(4, 4, 'shellback', 'stinger', 'stinger', 'larva'),
      enc(4, 5, 'husk', 'husk', 'leaper'),
      enc(3, 5, 'volatile', 'volatile', 'volatile', 'stinger', 'stinger'),
      // newer aliens (NEED gates them by floor)
      enc(8, 3, 'tumbler', 'tumbler', 'spitter'),
      enc(7, 3, 'tumbler', 'volatile', 'volatile'),
      enc(6, 4, 'tumbler', 'husk', 'stinger'),
      enc(5, 4, 'prismid', 'shellback', 'shambler'),
      enc(4, 4, 'shroud', 'husk', 'stinger'),
    ],
    // floors 3-4: the three newer chapters (old roster + newer aliens)
    foundry: [
      enc(8, 3, 'tumbler', 'tumbler', 'volatile'),
      enc(8, 3, 'prismid', 'shambler', 'shambler'),
      enc(7, 3, 'husk', 'volatile', 'spitter'),
      enc(7, 3, 'shellback', 'shellback', 'stinger'),
      enc(7, 3, 'shroud', 'husk', 'skitter', 'skitter'),
      enc(6, 4, 'prismid', 'prismid', 'tumbler'),
      enc(6, 4, 'burrower', 'burrower', 'volatile'),
      enc(6, 4, 'psion', 'psion', 'volatile'),
      enc(5, 4, 'shroud', 'shellback', 'leaper'),
      enc(5, 5, 'psion', 'prismid', 'husk'),
      enc(4, 5, 'husk', 'husk', 'volatile', 'volatile'),
    ],
    cryo: [
      enc(8, 3, 'skitter', 'skitter', 'skitter', 'tumbler'),
      enc(8, 3, 'prismid', 'stinger', 'stinger'),
      enc(7, 3, 'polyp', 'polyp', 'shroud'),
      enc(7, 3, 'gloop', 'gloop', 'tumbler'),
      enc(7, 3, 'shellback', 'spitter', 'spitter'),
      enc(6, 4, 'prismid', 'prismid', 'skitter', 'skitter'),
      enc(6, 4, 'shroud', 'leaper', 'leaper'),
      enc(6, 4, 'psion', 'psion', 'stinger'),
      enc(5, 4, 'larva', 'larva', 'larva', 'prismid'),
      enc(5, 5, 'psion', 'shroud', 'shellback'),
      enc(4, 5, 'stinger', 'stinger', 'stinger', 'tumbler', 'tumbler'),
    ],
    overgrowth: [
      enc(8, 3, 'larva', 'larva', 'tumbler'),
      enc(8, 3, 'broodsac', 'shroud'),
      enc(7, 3, 'polyp', 'polyp', 'prismid'),
      enc(7, 3, 'leaper', 'leaper', 'gloop'),
      enc(7, 3, 'spitter', 'spitter', 'tumbler'),
      enc(6, 4, 'shroud', 'broodsac', 'stinger'),
      enc(6, 4, 'prismid', 'larva', 'larva', 'larva'),
      enc(6, 4, 'psion', 'psion', 'polyp'),
      enc(5, 4, 'burrower', 'burrower', 'shroud'),
      enc(5, 5, 'psion', 'leaper', 'leaper', 'prismid'),
      enc(4, 5, 'broodsac', 'broodsac', 'psion'),
    ],
    hive: [
      enc(8, 4, 'broodsac', 'broodsac', 'stinger'),
      enc(8, 4, 'husk', 'husk', 'spitter', 'spitter'),
      enc(7, 4, 'burrower', 'burrower', 'burrower'),
      enc(7, 4, 'leaper', 'leaper', 'skitter', 'skitter'),
      enc(7, 4, 'shellback', 'shellback', 'polyp', 'polyp'),
      enc(6, 4, 'gloop', 'gloop', 'gloop', 'stinger'),
      enc(6, 5, 'volatile', 'volatile', 'husk', 'stinger'),
      enc(6, 5, 'larva', 'larva', 'larva', 'larva', 'broodsac'),
      enc(5, 5, 'stinger', 'stinger', 'stinger', 'spitter', 'spitter'),
      enc(5, 5, 'husk', 'husk', 'husk'),
      enc(4, 5, 'burrower', 'shellback', 'leaper', 'volatile'),
      enc(4, 5, 'broodsac', 'husk', 'polyp', 'polyp'),
      enc(3, 5, 'skitter', 'skitter', 'skitter', 'skitter', 'skitter', 'skitter', 'leaper'),
      // floor 5: every newer alien, the Phalanx arrives
      enc(8, 5, 'phalanx', 'phalanx', 'spitter'),
      enc(7, 5, 'phalanx', 'psion', 'stinger'),
      enc(7, 5, 'phalanx', 'shroud', 'husk'),
      enc(6, 5, 'phalanx', 'broodsac', 'skitter', 'skitter'),
      enc(6, 5, 'psion', 'prismid', 'larva', 'larva'),
      enc(5, 5, 'tumbler', 'tumbler', 'shroud', 'leaper'),
      enc(4, 5, 'phalanx', 'phalanx', 'prismid', 'psion'),
    ],
  });
  // the floor each newer alien first shows up on
  const NEED = (Enc.NEED = { tumbler: 2, prismid: 3, shroud: 3, psion: 4, phalanx: 5 });
  const arrived = (x, floorNum) => x.set.every((t) => (NEED[t] || 1) <= floorNum);
  const THEME_OF = ['hangar', 'hangar', 'mines', 'reactor', 'hive'];
  Enc.pick = (theme, floorNum = 1, rng = Math.random) => {
    const r = typeof rng === 'function' ? rng : Math.random;
    const list = Enc[theme] || Enc[THEME_OF[A.clamp(floorNum, 1, 4)]] || Enc.hangar;
    const maxDiff = floorNum + 1 + (r() < 0.25 ? 1 : 0);
    const minDiff = Math.max(1, floorNum - 2);
    let pool = list.filter((x) => x.diff <= maxDiff && x.diff >= minDiff && arrived(x, floorNum));
    if (!pool.length) pool = list.filter((x) => arrived(x, floorNum));
    if (!pool.length) pool = list;
    // favor encounters near the floor's difficulty
    const weighted = pool.map((x) => [x, x.w * (x.diff >= floorNum ? 1.3 : 0.8)]);
    const tot = weighted.reduce((s, x) => s + x[1], 0);
    let v = r() * tot;
    for (const [x, w] of weighted) { if ((v -= w) <= 0) return x.set.slice(); }
    return weighted[weighted.length - 1][0].set.slice();
  };
  Enc.types = ['buzzlet', 'stinger', 'spitter', 'shambler', 'polyp', 'gloop', 'larva', 'skitter', 'leaper', 'shellback', 'broodsac', 'volatile', 'burrower', 'husk', 'tumbler', 'prismid', 'shroud', 'psion', 'phalanx'];
})();
