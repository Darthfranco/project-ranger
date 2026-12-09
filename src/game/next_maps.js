/* =====================================================================
   NEXT MAP RULES — the floor 3-4 chapters (Slag Foundry, Cryo Vault,
   Spore Garden) as playable rooms. floor.js dresses its rooms with
   NX.dressRoom; the arena uses NX.buildRoom.

   GAME.NEXT.buildRoom(mapId, o) -> a room (GAME.makeRoom) laid out from
     ART.NEXT.MAPS[mapId] with its tiles, hazard props and painted ice.
   Hazards
     slag       pit tile: blocks walkers, shots and flyers cross
     ingot / planter / iceblock      solid cover
     cryopod    3 hits; bursts into 8 ice shards that hurt the player AND enemies
     sporepod   2 hits; leaves a poison cloud (4 s) — poisons enemies, hurts you
     eruption   grate: warn 0.9 s -> fire column 0.8 s (1 heart; 8 dmg to enemies)
     conveyor   pushes whoever stands on it (110 px/s)
     frostvent  warn 0.8 s -> cold cloud 2.6 s: you move at 45%, enemies freeze-slow
     snapjaw    step on it: armed 0.45 s -> SNAP (1 heart / 10 dmg) -> chews 1.4 s (solid)
     ice sheet  painted floor: you keep your momentum (grip 12%)
   The player-side rules (ice, slow, conveyor push) wrap GAME.Player.update and
   only act in rooms that carry room.hz, so every other floor is untouched.
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P, K = ART.NEXT;
  const G = GAME.G, FL = GAME.FL, T = GAME.T;
  const PI = Math.PI, TAU = PI * 2;
  const NX = (GAME.NEXT = GAME.NEXT || {});

  /* ------------------------------------------------------------ tiles */
  Object.assign(GAME.TILES, {
    slag: { art: 'obstacle.slag', solid: false, pit: true, flat: true },
    ingot: { art: 'obstacle.ingot_stack', solid: true, blocks: true, states: ['idle', 'idle_b'] },
    cryopod: { art: 'obstacle.cryo_pod', solid: true, blocks: true, hp: 3, bomb: true, shards: true },
    iceblock: { art: 'obstacle.ice_block', solid: true, blocks: true, hp: 4, bomb: true, states: ['idle', 'idle_b'] },
    sporepod: { art: 'obstacle.spore_pod', solid: true, blocks: true, hp: 2, bomb: true, spores: true },
    planter: { art: 'obstacle.planter', solid: true, blocks: true, states: ['idle', 'idle_b'] },
  });

  const anchor = (tx, ty) => ART.ROOMS.tile(tx, ty); // tile center x, tile bottom - 6
  const feetIn = (q, x, y, rx, ry) => ((q.x - x) / rx) ** 2 + ((q.y - y) / ry) ** 2 < 1;
  const alivePlayers = () => GAME.players().filter((q) => !q.dead);
  const walkers = () => (G.room ? G.room.enemies.filter((e) => !e.dead && !e.hidden && !e.intangible && !e.flying && e.active) : []);
  const hz = () => G.room && G.room.hz;
  // timed room-wide hazards (grates, frost vents) go quiet once a room is cleared,
  // so walking back through it is safe; step traps (snapjaws) stay, like floor spikes
  const calm = () => G.room && G.room.cleared && !G.room.isArena;

  /* ------------------------------------------------------------ breaking tiles */
  const hit0 = GAME.hitTile;
  GAME.hitTile = (tx, ty, dmg, how) => {
    const room = G.room, cell = room && room.grid[ty] && room.grid[ty][tx];
    const was = cell && !cell.broken;
    const r = hit0(tx, ty, dmg, how);
    if (cell && was && room.hz) {
      const def = GAME.TILES[cell.type];
      if (def.hp && !cell.broken) cell.variant = Math.min(3, def.hp - cell.hp); // crack stages
      if (cell.broken) onBreak(cell, tx, ty, def);
    }
    return r;
  };
  function onBreak(cell, tx, ty, def) {
    const [x, y] = anchor(tx, ty);
    if (def.shards) iceShards(x, y - 50);
    if (def.spores) sporeCloud(x, y - 4);
    if (cell.type === 'iceblock' || cell.type === 'cryopod') GAME.sfx('tink');
  }
  // 8 shards: they hurt the player like any enemy shot, AND they hurt enemies they pass through
  function iceShards(x, y) {
    GAME.shake(0.3); GAME.sfx('boom');
    for (const e of G.room.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - (y + 40)) - (e.r || 0) < 110) e.status.freeze = Math.max(e.status.freeze || 0, e.boss ? 2.2 : 1.4); // big bodies freeze from further off
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      GAME.shoot(x, y + 40, a, 300, {
        team: 'enemy', kind: 'enemy', dmg: 0.5, r: 6, z: 30, range: 230, life: 2, name: 'an ice shard',
        draw: (c, s) => drawShard(c, s.x, s.y - s.z, Math.atan2(s.vy, s.vx)),
        onUpdate: (s) => {
          for (const e of G.room.enemies) {
            if (e.dead || e.hidden || e.intangible || s.hit.has(e) || e.invuln) continue;
            const B = GAME.enemyBody(e), r = B.circle ? B.r : Math.max(B.rx, B.ry);
            if (Math.hypot(s.x - B.cx, s.y - s.z - B.cy) < r + 6) { s.hit.add(e); GAME.damageEnemy(e, 8, { kx: s.vx * 0.5, ky: s.vy * 0.5, source: s }); s.life = 0; }
          }
        },
      });
    }
  }
  function drawShard(c, x, y, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    D.glow(c, 0, 0, 14, '160,225,255', 0.4);
    D.solid(c, (cc) => D.poly(cc, [-9, -3, 10, 0, -9, 3.5, -5, 0]), { d: '#4f8fb4', b: '#c4ecfa', l: '#ffffff' }, { k: 0.8, h: 0.4, lw: 1.5 });
    c.restore();
  }
  function sporeCloud(x, y, R = 72, dur = 4.2) {
    const H = hz(); if (!H) return;
    const cl = { kind: 'spore', x, y, R, t: 0, dur };
    H.clouds.push(cl);
    GAME.sfx('splash');
    GAME.fxFn(dur, (c, p) => K.sporeCloud(c, x, y, R, p, G.t));
  }
  NX.sporeCloud = sporeCloud;
  // molten slag pool (Crucible mortar): burns the player's feet while it's hot
  NX.slagPool = function (x, y, R = 46, dur = 4) {
    const H = hz(); if (!H) return;
    H.pools.push({ x, y, R, t: 0, dur });
    GAME.fxFn(dur, (c, p) => K.slagPool(c, x, y, R, 1 - p, G.t), { under: true });
  };

  /* ------------------------------------------------------------ props */
  function conveyorProp(tx, ty, flow, join) {
    const [x, y] = anchor(tx, ty), v = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[flow];
    const a = ART.byId['trap.conveyor'];
    return {
      kind: 'conveyor', x, y, flat: true, tx, ty, flow,
      draw(c) { ART.draw(c, a, ART.makeState(a, 'idle', G.t, { flow, join, time: G.t }), x, y); },
      update(pr, dt) {
        if (!dt) return;
        const x0 = FL.x0 + tx * T, y0 = FL.y0 + ty * T, inside = (q) => q.x > x0 && q.x < x0 + T && q.y > y0 + 4 && q.y < y0 + T + 2;
        for (const q of alivePlayers()) if (!q.flying && inside(q)) hz().push = [v[0] * 110, v[1] * 110];
        for (const e of walkers()) if (inside(e) && !e.boss) nudge(e, v[0] * 90 * dt, v[1] * 90 * dt);
      },
    };
  }
  function nudge(e, dx, dy) { const vx = e.vx, vy = e.vy; e.vx = dx / (1 / 60); e.vy = dy / (1 / 60); GAME.moveEntity(e, 1 / 60); e.vx = vx; e.vy = vy; }

  // eruption grate: base (flat) + column (sorted) share one state
  function eruptionProps(tx, ty, idx, o = {}) {
    const [x, y] = anchor(tx, ty), a = ART.byId['trap.eruption_grate'];
    const S = { st: 'idle', t: 0, wait: 1.4 + idx * 0.65, gate: o.gate };
    const draw = (part) => (c) => ART.draw(c, a, ART.makeState(a, S.st, S.st === 'idle' ? G.t : S.t, { part, time: G.t }), x, y);
    const base = {
      kind: 'eruption', x, y, flat: true, S, draw: draw('base'),
      update(pr, dt) {
        if (!dt) return;
        const H = hz(); S.t += dt;
        if (S.st === 'idle') { if (S.t >= S.wait && !calm() && (!S.gate || H.flags[S.gate])) { S.st = 'warn'; S.t = 0; } }
        else if (S.st === 'warn') { if (S.t >= 0.9) { S.st = 'erupt'; S.t = 0; S.hit = new Set(); GAME.sfx('boom'); GAME.shake(0.15); } }
        else if (S.st === 'erupt') {
          if (S.t > 0.04 && S.t < 0.62) {
            for (const q of alivePlayers()) if (!q.flying && feetIn(q, x, y - 26, 34, 26)) GAME.asPlayer(q, () => GAME.damagePlayer(1, { name: 'an eruption grate' }));
            for (const e of G.room.enemies) if (!e.dead && !e.flying && !e.hidden && !S.hit.has(e) && feetIn(e, x, y - 26, 38, 28)) { S.hit.add(e); GAME.damageEnemy(e, 8, { ky: -60 }); e.status.burn = Math.max(e.status.burn || 0, 1.2); }
          }
          if (S.t >= 0.8) { S.st = 'cool'; S.t = 0; }
        } else if (S.st === 'cool') { if (S.t >= 0.8) { S.st = 'idle'; S.t = 0; S.wait = o.every || 3.4; } }
      },
    };
    const col = { kind: 'eruption_col', x, y: y + 1, flat: false, draw: draw('column') };
    return [base, col];
  }

  function frostVentProps(tx, ty, idx) {
    const [x, y] = anchor(tx, ty), a = ART.byId['trap.frost_vent'];
    const S = { st: 'idle', t: 0, wait: 1.6 + idx * 1.3 };
    const draw = (part) => (c) => ART.draw(c, a, ART.makeState(a, S.st, S.st === 'idle' ? G.t : S.t, { part, time: G.t }), x, y);
    const base = {
      kind: 'frostvent', x, y, flat: true, S, draw: draw('base'),
      update(pr, dt) {
        if (!dt) return;
        S.t += dt;
        if (S.st === 'idle') { if (S.t >= S.wait && !calm()) { S.st = 'warn'; S.t = 0; } }
        else if (S.st === 'warn') { if (S.t >= 0.8) { S.st = 'blow'; S.t = 0; GAME.sfx('splash'); } }
        else if (S.st === 'blow') {
          const q = S.t / 2.6;
          if (q > 0.08 && q < 0.85) {
            for (const p of alivePlayers()) if (feetIn(p, x, y - 26, 76, 44)) hz().slowT = 0.2;
            for (const e of G.room.enemies) if (!e.dead && !e.boss && feetIn(e, x, y - 26, 80, 46)) e.status.freeze = Math.max(e.status.freeze || 0, 0.3);
          }
          if (S.t >= 2.6) { S.st = 'idle'; S.t = 0; S.wait = 2.8; }
        }
      },
    };
    const cloud = { kind: 'frost_cloud', x, y: y + 30, flat: false, draw: draw('cloud') };
    return [base, cloud];
  }

  function eject(q, cx, cy) {
    const a0 = Math.atan2(q.y - cy, q.x - cx) || PI / 2;
    for (const off of [0, 0.6, -0.6, 1.3, -1.3, PI / 2 + 1, -PI / 2 - 1, PI]) for (const d of [40, 52, 66]) {
      const nx = cx + Math.cos(a0 + off) * d, ny = cy + 12 + Math.sin(a0 + off) * d * 0.8;
      if (nx < FL.x0 + 18 || nx > FL.x1 - 18 || ny < FL.y0 + 24 || ny > FL.y1 - 6 || GAME.blockedAt(nx, ny, q.r || 10, q)) continue;
      q.x = nx; q.y = ny; q.vx = Math.cos(a0 + off) * 120; q.vy = Math.sin(a0 + off) * 120; return;
    }
  }
  function snapjawProp(tx, ty) {
    const [x, y] = anchor(tx, ty), a = ART.byId['trap.snapjaw'];
    const S = { st: 'idle', t: 0, cd: 0 };
    const DUR = { armed: 0.45, snap: 0.3, shut: 1.4, reopen: 0.5 };
    const pr = {
      kind: 'snapjaw', x, y, flat: true, S, foot: null,
      draw(c) { ART.draw(c, a, ART.makeState(a, S.st, S.st === 'idle' ? G.t : S.t, { time: G.t }), x, y); },
      update(pr_, dt) {
        if (!dt) return;
        S.t += dt; S.cd -= dt;
        const cx = x, cy = y - 26;
        if (S.st === 'idle') {
          if (S.cd > 0) return;
          const trip = alivePlayers().some((q) => !q.flying && feetIn(q, cx, cy, 26, 20)) || walkers().some((e) => !e.boss && feetIn(e, cx, cy, 24, 18));
          if (trip) { S.st = 'armed'; S.t = 0; GAME.sfx('charge'); }
        } else if (S.st === 'armed') { if (S.t >= DUR.armed) { S.st = 'snap'; S.t = 0; pr.flat = false; } }
        else if (S.st === 'snap') {
          if (S.t >= DUR.snap * 0.5 && !S.bit) {
            S.bit = true; GAME.sfx('hit'); GAME.shake(0.2);
            for (const q of alivePlayers()) if (!q.flying && feetIn(q, cx, cy, 32, 24)) GAME.asPlayer(q, () => GAME.damagePlayer(1, { name: 'a snapjaw' }));
            for (const e of G.room.enemies) if (!e.dead && !e.flying && !e.hidden && feetIn(e, cx, cy, 34, 26)) GAME.damageEnemy(e, 10, { ky: -40 });
          }
          if (S.t >= DUR.snap) {
            S.st = 'shut'; S.t = 0; pr.foot = [x - 16, y - 36, x + 16, y - 14];
            // the shut jaw is solid: spit out anyone standing in it onto the nearest free floor
            for (const q of alivePlayers().concat(walkers().filter((e) => !e.boss))) if (feetIn(q, cx, cy, 34, 26)) eject(q, cx, cy);
          }
        } else if (S.st === 'shut') { if (S.t >= DUR.shut) { S.st = 'reopen'; S.t = 0; pr.foot = null; } }
        else if (S.st === 'reopen') { if (S.t >= DUR.reopen) { S.st = 'idle'; S.t = 0; S.cd = 0.8; S.bit = false; pr.flat = true; } }
      },
    };
    return pr;
  }

  // one controller prop per room: clouds, pools, player-side flags
  function controller(room) {
    return {
      kind: 'hz', x: 0, y: -999, flat: true, draw() {},
      update(pr, dt) {
        if (!dt) return;
        const H = room.hz;
        H.slowT = Math.max(0, H.slowT - dt);
        H.clouds.forEach((cl) => (cl.t += dt)); H.clouds = H.clouds.filter((cl) => cl.t < cl.dur);
        H.pools.forEach((pl) => (pl.t += dt)); H.pools = H.pools.filter((pl) => pl.t < pl.dur);
        for (const cl of H.clouds) {
          const live = cl.t > 0.15 && cl.t < cl.dur - 0.5;
          if (!live) continue;
          for (const q of alivePlayers()) if (feetIn(q, cl.x, cl.y, cl.R, cl.R * 0.6)) GAME.asPlayer(q, () => GAME.damagePlayer(0.5, { name: 'a spore cloud' }));
          for (const e of room.enemies) if (!e.dead && !e.hidden && feetIn(e, cl.x, cl.y, cl.R + 6, cl.R * 0.6 + 6)) e.status.poison = Math.max(e.status.poison || 0, 1);
        }
        for (const pl of H.pools) {
          if (pl.t < 0.15 || pl.t > pl.dur - 0.6) continue;
          for (const q of alivePlayers()) if (!q.flying && feetIn(q, pl.x, pl.y, pl.R * 0.92, pl.R * 0.4)) GAME.asPlayer(q, () => GAME.damagePlayer(0.5, { name: 'molten slag' }));
        }
      },
    };
  }

  /* ------------------------------------------------------------ player: ice, frost slow, belts */
  const upd0 = GAME.Player.update;
  GAME.Player.update = (dt) => {
    const p = G.player, H = hz();
    if (!H || !p || p.dead || !dt) return upd0(dt);
    const { tx, ty, inside } = GAME.tileAt(p.x, p.y - 4);
    const onIce = inside && !p.flying && H.ice.has(tx + ',' + ty);
    const slow = H.slowT > 0 ? 0.45 : 1;
    const vx0 = p.vx, vy0 = p.vy;
    H.push = null;
    const mv0 = GAME.moveEntity;
    GAME.moveEntity = (e, d) => {
      if (e !== p) return mv0(e, d);
      if (onIce) { // keep most of last frame's momentum: you steer, you don't stop
        const k = 0.12; p.vx = vx0 + (p.vx - vx0) * k; p.vy = vy0 + (p.vy - vy0) * k;
        const sp = Math.hypot(p.vx, p.vy), MAX = 215 * p.stats.speed * 1.25; if (sp > MAX) { p.vx *= MAX / sp; p.vy *= MAX / sp; }
      }
      const r = mv0(e, d * slow);
      if (onIce && r) { if (r.hitX) p.vx *= -0.35; if (r.hitY) p.vy *= -0.35; } // bonk off walls on ice
      return r;
    };
    try { upd0(dt); } finally { GAME.moveEntity = mv0; }
    // belts (H.push is set by the conveyor props during the previous room update)
    if (H.pushNext && !p.flying) { const vx = p.vx, vy = p.vy; p.vx = H.pushNext[0]; p.vy = H.pushNext[1]; mv0(p, dt); p.vx = vx; p.vy = vy; }
    p.onIce = onIce; p.frosted = slow < 1;
  };

  /* ------------------------------------------------------------ build */
  // lay a 13x7 glyph layout (K.GLYPH) into an existing room: tiles, traps, painted ice and the
  // hazard controller. o.kind 'boss' = grates wait for H.flags.grates (the Crucible's phase 2).
  // o.keep: [tx, ty] cells left empty (the floor's door tiles).
  NX.dressRoom = function (room, rows, o = {}) {
    room.hz = { map: o.map || null, ice: new Set(), clouds: [], pools: [], slowT: 0, push: null, pushNext: null, flags: Object.assign({}, o.flags || {}) };
    const keep = new Set((o.keep || []).map(([x, y]) => x + ',' + y));
    let er = 0, fv = 0;
    rows.forEach((row, ty) => [...row].forEach((g, tx) => {
      const Gl = K.GLYPH[g]; if (!Gl) return;
      if (Gl.paint === 'ice') { room.hz.ice.add(tx + ',' + ty); return; }
      if (keep.has(tx + ',' + ty)) return;
      if (Gl.tile) {
        const def = GAME.TILES[Gl.tile];
        const cell = { type: Gl.tile, hp: def.hp || 1, variant: 0, v2: Gl.v2 || 0 };
        if (Gl.tile === 'slag') { cell.join = K.joinOf(rows, tx, ty, (q) => q === '~'); cell.variant = (tx * 7 + ty * 3) % 5; }
        room.grid[ty][tx] = cell;
        return;
      }
      if (Gl.prop === 'conveyor') room.props.push(conveyorProp(tx, ty, Gl.flow, K.joinOf(rows, tx, ty, (q) => q === g)));
      else if (Gl.prop === 'eruption') room.props.push(...eruptionProps(tx, ty, er++, o.kind === 'boss' ? { gate: 'grates', every: 5.2 } : {}));
      else if (Gl.prop === 'frostvent') room.props.push(...frostVentProps(tx, ty, fv++));
      else if (Gl.prop === 'snapjaw') room.props.push(snapjawProp(tx, ty));
    }));
    room.props.unshift(controller(room));
    // belts: props write H.push this frame, the player reads it next frame
    room.props.push({ kind: 'beltLatch', x: 0, y: -999, flat: true, draw() {}, update(pr, dt) { if (dt) { room.hz.pushNext = room.hz.push; room.hz.push = null; } } });
    const ice = [...room.hz.ice].map((k) => k.split(',').map(Number));
    if (ice.length) room.paint = (c) => K.iceSheet(c, ice, room.seed);
    return room;
  };
  // the arena's single rooms: a showcase map or boss arena with four closed doors
  NX.buildRoom = function (id, o = {}) {
    const M = K.MAPS[id]; if (!M) throw new Error('no map ' + id);
    const room = GAME.makeRoom({ id: 'nx_' + id + '_' + (o.n || 0), theme: M.theme, type: o.type || 'normal', seed: o.seed || 11 });
    NX.dressRoom(room, M.rows, { map: id, kind: M.kind, flags: o.flags });
    ['top', 'right', 'bottom', 'left'].forEach((side) => (room.doors[side] = { type: o.doorType && side === 'top' ? o.doorType : 'normal', to: null }));
    return room;
  };
  // a free floor spot (not a tile, not a trap, not ice unless allowed), away from a point
  NX.spawnSpots = function (room, o = {}) {
    const out = [];
    const traps = new Set(room.props.filter((p) => p.kind && p.kind !== 'hz' && p.kind !== 'beltLatch').map((p) => GAME.tileAt(p.x, p.y - 20)).map((t) => t.tx + ',' + t.ty));
    for (let ty = 0; ty < room.grid.length; ty++) for (let tx = 0; tx < room.grid[ty].length; tx++) { // any room size
      if (room.grid[ty][tx]) continue;
      if (traps.has(tx + ',' + ty)) continue;
      if (!o.ice && room.hz && room.hz.ice.has(tx + ',' + ty)) continue;
      const [x, y] = GAME.tileCenter(tx, ty);
      if (o.awayFrom && Math.hypot(x - o.awayFrom.x, y - o.awayFrom.y) < (o.minDist || 200)) continue;
      if (o.rows && !o.rows.includes(ty)) continue;
      out.push({ tx, ty, x, y: y + 14 });
    }
    return out;
  };
})();
