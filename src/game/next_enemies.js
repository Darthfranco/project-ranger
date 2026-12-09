/* =====================================================================
   NEXT ENEMY AI — the five newer aliens (floor 2 on, see the encounter
   tables in enemies.js). Same rules as src/game/enemies.js: every
   attack plays its telegraph before anything dangerous happens.

   phalanx   shield bruiser — front arc deflects shots (it turns slowly:
             flank it, or grenade it). Bash lunge up close; at range it
             plants the shield and fans a low wave.
   prismid   rooted crystal — charges (dashed aim line), then sweeps a
             beam through a 1.1 rad arc. Cover blocks the beam.
   shroud    floating jelly — tethers the nearest ally and veils it (the
             ally takes NO damage) until the Shroud dies. Alone: rings.
   tumbler   pill-bug — curls (shots glance), rolls and ricochets 3 times,
             uncurls DIZZY for 1.1 s (takes double damage), sprays spikes.
   psion     teleporter — a shimmer marks where it will land, it blinks
             there, weaves a sigil of rounds, then streams them at you.
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P, K = ART.NEXT;
  const G = GAME.G, FL = GAME.FL, T = GAME.T, E = GAME.Enemies;
  const PI = Math.PI, TAU = PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const NX = (GAME.NEXT = GAME.NEXT || {});

  /* ------------------------------------------------------------ helpers (copies of enemies.js') */
  const player = () => G.player;
  const playerOk = () => G.player && !G.player.dead;
  const spd = (e, v) => v * (e.champion ? 1.18 : 1);
  function steer(e, vx, vy, accel, dt) { const k = 1 - Math.exp(-accel * dt); e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k; }
  function toward(e, x, y, speed, accel, dt) { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1; steer(e, (dx / d) * speed, (dy / d) * speed, accel, dt); return d; }
  const faceLR = (e, vx) => { if (Math.abs(vx) > 3) e.dir = vx > 0 ? 'right' : 'left'; };
  const dur = (e, st) => (e.art && e.art.states[st] ? e.art.states[st].dur : 0.5);
  const animP = (e) => A.clamp(e.st / dur(e, e.anim));
  const distP = (e) => { const p = player(); return p ? Math.hypot(p.x - e.x, p.y - e.y) : 1e9; };
  const angP = (e, lead = 0, oy = 0) => { const p = player(); return Math.atan2(p.y + p.vy * lead - (e.y + oy), p.x + p.vx * lead - e.x); };
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const once = (e, k) => (e.data.f[k] ? false : (e.data.f[k] = true));
  function go(e, st) { e.play(st); e.data.f = {}; }
  // same floor HP scaling as enemies.js (+12% per floor after the first)
  const floorMul = () => 1 + 0.12 * Math.max(0, ((G.run && G.run.floorNum) || 1) - 1);
  function common(e) { e.steer = true; e.hp = e.maxHp = Math.round(e.hp * floorMul()); e.data.seed = Math.random() * 100; e.data.cd = rand(0.9, 1.8); e.data.f = {}; e.extra = e.extra || {}; }
  function fire(e, x, y, ang, speed, o = {}) {
    const s = GAME.shoot(x, y, ang, speed, Object.assign({ team: 'enemy', dmg: 0.5, kind: 'enemy', owner: e, r: 7, z: 22 }, o));
    return s;
  }
  // shared BFS walk (same idea as enemies.js' flow field)
  const walkable = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= GAME.COLS || ty >= GAME.ROWS) return false;
    const c = G.room.grid[ty][tx]; if (!c || c.broken) return true;
    const d = GAME.TILES[c.type]; return !d.solid && !d.pit;
  };
  const flow = { room: null, key: '', t: -9, dist: null };
  function flowField() {
    const p = player(), room = G.room;
    let { tx, ty } = GAME.tileAt(p.x, p.y - 4);
    tx = A.clamp(tx, 0, GAME.COLS - 1); ty = A.clamp(ty, 0, GAME.ROWS - 1);
    const key = tx + ',' + ty;
    if (flow.room === room && flow.key === key && G.t - flow.t < 0.6) return flow.dist;
    const C = GAME.COLS, R = GAME.ROWS, dist = new Array(C * R).fill(Infinity), q = [[tx, ty]]; dist[ty * C + tx] = 0;
    while (q.length) { const [x, y] = q.shift(), d0 = dist[y * C + x]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!walkable(nx, ny) || dist[ny * C + nx] <= d0 + 1) continue; dist[ny * C + nx] = d0 + 1; q.push([nx, ny]); } }
    Object.assign(flow, { room, key, t: G.t, dist });
    return dist;
  }
  function groundClear(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14); for (let i = 1; i < n; i++) { const t = i / n, h = GAME.tileAt(A.lerp(x0, x1, t), A.lerp(y0, y1, t) - 4); if (h.inside && !walkable(h.tx, h.ty)) return false; } return true; }
  function seekDir(e) {
    const p = player(), dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.flying || groundClear(e.x, e.y, p.x, p.y)) return [dx / d, dy / d];
    const dist = flowField(), { tx, ty } = GAME.tileAt(e.x, e.y - 4), C = GAME.COLS;
    let best = null, bd = (tx >= 0 && ty >= 0 && tx < C && ty < GAME.ROWS) ? dist[ty * C + tx] : Infinity;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = tx + ox, ny = ty + oy; if (!walkable(nx, ny)) continue;
      if (ox && oy && (!walkable(tx + ox, ty) || !walkable(tx, ty + oy))) continue;
      const v = dist[ny * C + nx] + (ox && oy ? 0.4 : 0); if (v < bd) { bd = v; best = [nx, ny]; }
    }
    if (!best) return [dx / d, dy / d];
    const [cx, cy] = GAME.tileCenter(best[0], best[1]), ex = cx - e.x, ey = cy + 10 - e.y, el = Math.hypot(ex, ey) || 1;
    return [ex / el, ey / el];
  }
  // a Shroud's veil: an ally under it takes no damage (proposal aliens read e.veilUntil)
  const veiled = (e) => (e.veilUntil || 0) > G.t;
  NX.veiled = veiled;

  /* ============================================================ 1 PHALANX */
  const FRONT = 1.2; // half-arc (rad) the shield covers
  // is something the shield can physically stop about to reach it? (player beams never count)
  function shieldThreat(e) {
    const R = e.r + 84;
    for (const s of G.room.shots) if (s.team === 'player' && !s.dead && Math.hypot(s.x - e.x, s.y - e.y) < R) return true;
    for (const q of GAME.players()) if (!q.dead && /maul/.test(q.weapon || '') && Math.hypot(q.x - e.x, q.y - e.y) < 150) return true;
    return false;
  }
  E.define('phalanx', {
    art: 'enemy.phalanx', name: 'Phalanx', hp: 22, r: 16, mass: 3, contact: 0.5, nx: true,
    init(e) { common(e); e.data.aim = PI / 2; e.data.cd = rand(1.2, 2); e.play('move'); },
    update(e, dt) {
      if (!playerOk()) return;
      const d = e.data, p = player(), want = angP(e, 0, -10);
      const turn = (e.champion ? 1.0 : 0.75) * dt; // the shield swings round slowly: flanking is the answer
      if (e.anim !== 'attack' || animP(e) < 0.35) { const df = angDiff(want, d.aim); d.aim += A.clamp(df, -turn, turn); }
      e.extra.aim = d.aim;
      // the shield: rounds, blades and maul swings from inside the front arc glance off.
      // Beam weapons have no projectile to stop, so they phase straight through it.
      const front = Math.abs(angDiff(want, d.aim)) < FRONT && e.anim !== 'hurt';
      e.invuln = veiled(e) || (front && shieldThreat(e));
      if (front) for (const s of G.room.shots) if (s.team === 'player' && !s.dead && Math.hypot(s.x - (e.x + Math.cos(d.aim) * 26), s.y - (e.y + Math.sin(d.aim) * 16)) < 30) e.extra.blockAt = e.age;
      if (e.anim === 'attack') {
        const q = animP(e);
        if (q < 0.42) steer(e, 0, 0, 10, dt);
        else if (q < 0.6) { if (once(e, 'go')) GAME.sfx('charge'); const sp = spd(e, 290); steer(e, Math.cos(d.aim) * sp, Math.sin(d.aim) * sp, 30, dt); e.contact = 1; }
        else { steer(e, 0, 0, 6, dt); e.contact = 0.5; }
        if (q >= 1) { go(e, 'move'); d.cd = rand(1.6, 2.6); }
        return;
      }
      if (e.anim === 'slam') {
        steer(e, 0, 0, 10, dt);
        if (animP(e) >= 0.5 && once(e, 'wave')) {
          GAME.sfx('boom'); GAME.shake(0.15);
          const n = e.champion ? 9 : 7;
          for (let i = 0; i < n; i++) fire(e, e.x + Math.cos(d.aim) * 30, e.y + Math.sin(d.aim) * 14, d.aim + (i / (n - 1) - 0.5) * 1.25, 170, { z: 8, r: 8, kind: 'enemy_big', range: 480 });
          if (e.champion) for (let i = 0; i < n - 1; i++) fire(e, e.x, e.y, d.aim + ((i + 0.5) / (n - 1) - 0.5) * 1.25, 120, { z: 8, range: 420 });
        }
        if (animP(e) >= 1) { go(e, 'move'); d.cd = rand(1.8, 2.8); }
        return;
      }
      d.cd -= dt;
      const dist = distP(e), [sx, sy] = seekDir(e);
      const sp = dist > 90 ? spd(e, 34) : 0;
      steer(e, sx * sp, sy * sp, 4, dt);
      e.play(sp ? 'move' : 'idle', true);
      if (d.cd <= 0) {
        if (dist < 140) go(e, 'attack');
        else if (dist < 360 && GAME.lineClear(e.x, e.y - 10, p.x, p.y - 10)) go(e, 'slam');
        else d.cd = 0.4;
      }
    },
  });

  /* ============================================================ 2 PRISMID */
  // where a beam from (x,y) along ang stops: the first shot-blocking tile, the wall, or max range.
  // h = how high above the floor the beam runs (tiles are tested on the floor under it)
  function beamEnd(x, y, ang, max = 1100, h = 26) {
    const vx = Math.cos(ang), vy = Math.sin(ang);
    for (let L = 12; L < max; L += 8) {
      const px = x + vx * L, py = y + vy * L;
      if (px < FL.x0 || px > FL.x1 || py + h < FL.y0 || py + h > FL.y1) return L;
      const c = GAME.tileAt(px, py + h).cell;
      if (c && !c.broken && GAME.TILES[c.type].blocks) return L;
    }
    return max;
  }
  NX.beamEnd = beamEnd;
  function beamHits(x0, y0, ang, L, q, w = 16) {
    const vx = Math.cos(ang), vy = Math.sin(ang), rx = q.x - x0, ry = q.y - 26 - y0, along = rx * vx + ry * vy, perp = Math.abs(rx * vy - ry * vx);
    return along > 0 && along < L + 4 && perp < w;
  }
  NX.beamHits = beamHits;
  // the beam leaves the bright lens facet on the main crystal (matches art_enemies' prismBody lens)
  // (aiming up, the lens is on the hidden back face: the beam leaves the crystal's tip instead)
  const lensAt = (e, aim) => (Math.sin(aim) <= -0.6 ? [e.x, e.y - 57, 57] : [e.x + Math.cos(aim) * 5.8, e.y - 27 + Math.sin(aim) * 3.8, 27 - Math.sin(aim) * 3.8]);
  const prismRange = (e) => (e.champion ? 270 : 230);
  E.define('prismid', {
    art: 'enemy.prismid', name: 'Prismid', hp: 15, r: 15, mass: 99, contact: 0.5, nx: true,
    init(e) { common(e); e.noMove = true; e.data.aim = PI / 2; e.data.cd = rand(1.2, 2.2); e.play('idle'); },
    update(e, dt) {
      e.vx = e.vy = 0;
      e.invuln = veiled(e);
      if (!playerOk()) return;
      const d = e.data, p = player(), [lx, ly] = lensAt(e, d.aim);
      const want = Math.atan2(p.y - 26 - ly, p.x - lx), dist = Math.hypot(p.x - lx, p.y - 26 - ly);
      e.extra.aim = d.aim; e.extra.charge = e.anim === 'charge' ? animP(e) : 0;
      if (e.anim === 'idle') {
        d.aim += A.clamp(angDiff(want, d.aim), -1.2 * dt, 1.2 * dt);
        d.cd -= dt;
        // only charges when you're inside its (short) reach
        if (d.cd <= 0 && dist < prismRange(e) + 50) { go(e, 'charge'); GAME.sfx('charge'); }
      } else if (e.anim === 'charge') {
        d.aim += A.clamp(angDiff(want, d.aim), -2.6 * dt, 2.6 * dt);
        d.tel = d.aim;
        if (animP(e) >= 1) { go(e, 'fire'); d.a0 = d.aim; d.sweep = Math.random() < 0.5 ? 1 : -1; d.ft = 0; d.tel = null; GAME.sfx('laser'); GAME.shake(0.12); }
      } else if (e.anim === 'fire') {
        d.ft += dt; const D_ = e.champion ? 1.6 : 1.3, q = A.clamp(d.ft / D_);
        d.aim = d.a0 + d.sweep * (A.smooth(q) - 0.5) * (e.champion ? 1.4 : 1.1);
        const [x0, y0, h0] = lensAt(e, d.aim);
        d.beamL = beamEnd(x0, y0, d.aim, prismRange(e), h0);
        if (beamHits(x0, y0, d.aim, d.beamL, p)) GAME.damagePlayer(1, { name: "a Prismid's beam" });
        if (q >= 1) { go(e, 'cool'); d.beamL = null; }
      } else if (e.anim === 'cool') { if (animP(e) >= 1) { go(e, 'idle'); d.cd = rand(2.0, 3.0); } }
      else if (e.anim === 'hurt') { if (animP(e) >= 1) go(e, 'idle'); }
    },
    draw(c, e) {
      const d = e.data;
      const s = ART.makeState(e.art, e.anim, e.st, Object.assign({ fx: false, time: e.age, variant: e.champion ? 1 : 0, flash: e.flash > 0 ? 0.5 : 0 }, e.extra));
      ART.draw(c, e.art, s, e.x, e.y);
      if (e.dead) return;
      if (d.tel != null) {
        const [x0, y0, h0] = lensAt(e, d.tel), L = beamEnd(x0, y0, d.tel, prismRange(e), h0), k = animP(e);
        const x1 = x0 + Math.cos(d.tel) * L, y1 = y0 + Math.sin(d.tel) * L, blink = k > 0.7 && Math.floor(G.t * 16) % 2 ? 1 : 0.75;
        c.save();
        c.globalAlpha = (0.1 + 0.18 * k) * blink; D.line(c, x0, y0, x1, y1, P.enemyShot.b, 7 + 5 * k);
        c.globalAlpha = (0.6 + 0.4 * k) * blink; c.setLineDash([10, 6]); c.lineDashOffset = -G.t * 60;
        D.line(c, x0, y0, x1, y1, P.enemyShot.b, 2 + k * 1.6); c.setLineDash([]);
        c.globalAlpha = 0.5 + 0.5 * k; c.beginPath(); D.circ(c, x1, y1, 4 + 3 * k); c.fillStyle = P.enemyShot.core; c.fill();
        c.restore();
      }
      if (d.beamL != null && e.anim === 'fire' && ART.FX) {
        const [x0, y0] = lensAt(e, d.aim), x1 = x0 + Math.cos(d.aim) * d.beamL, y1 = y0 + Math.sin(d.aim) * d.beamL;
        ART.FX.laser(c, x0, y0, x1, y1, G.t, 0.85, 'enemy');
        // the beam fizzles out at the end of its reach (or splashes on the cover that stopped it)
        D.glow(c, x1, y1, 16 + 3 * Math.sin(G.t * 40), P.enemyShot.rgb, 0.8);
        D.star(c, x1, y1, 7 + 2 * Math.sin(G.t * 30), D.rgba('#ffffff', 0.85), 4, 0.25, G.t * 6);
      }
    },
  });

  /* ============================================================ 3 SHROUD */
  E.define('shroud', {
    art: 'enemy.shroud', name: 'Shroud', hp: 6, r: 13, flying: true, contact: 0, nx: true,
    init(e) { common(e); e.data.cd = rand(1.5, 2.5); e.data.link = 0; e.play('move'); },
    update(e, dt) {
      const d = e.data;
      e.invuln = false;
      if (!playerOk()) return;
      const p = player();
      // pick the ally to veil: the nearest living non-Shroud (not a boss)
      if (!d.ally || d.ally.dead || G.t > (d.repick || 0)) {
        d.repick = G.t + 1.5;
        let best = null, bd = 1e9;
        for (const m of G.room.enemies) { if (m === e || m.dead || m.hidden || m.boss || m.type === 'shroud' || m.type === 'fx_timer' || m.dummy) continue; const dd = Math.hypot(m.x - e.x, m.y - e.y); if (dd < bd) { bd = dd; best = m; } }
        if (best !== d.ally && d.ally && !d.ally.def.nx) d.ally.invuln = false;
        d.ally = best;
      }
      const ally = d.ally;
      if (ally) {
        // hover on the far side of the ally from the player
        const a = Math.atan2(ally.y - p.y, ally.x - p.x), hx = ally.x + Math.cos(a) * 70, hy = ally.y - 30 + Math.sin(a) * 50 + Math.sin(e.age * 1.7) * 8;
        toward(e, hx, hy, spd(e, 95), 2.5, dt);
        const near = Math.hypot(ally.x - e.x, ally.y - e.y) < 190;
        d.link = A.clamp(d.link + (near ? 2 : -3) * dt);
        if (d.link > 0.6) { ally.veilUntil = G.t + 0.12; if (!ally.def.nx) ally.invuln = true; }
        else if (!ally.def.nx) ally.invuln = false;
        e.play('move', true);
      } else {
        d.link = Math.max(0, d.link - 3 * dt);
        // alone: drift at mid range and pulse slow rings
        const a = Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(e.age * 0.6 + d.seed) * 0.5;
        toward(e, p.x + Math.cos(a) * 200, p.y - 30 + Math.sin(a) * 150, spd(e, 45), 1.5, dt);
        if (e.anim === 'pulse') {
          if (animP(e) >= 0.5 && once(e, 'ring')) { const n = e.champion ? 16 : 12, off = Math.random(); for (let i = 0; i < n; i++) fire(e, e.x, e.y, off + (i / n) * TAU, 115, { z: 34, range: 600 }); GAME.sfx('eshoot'); }
          if (animP(e) >= 1) { go(e, 'move'); d.cd = rand(2.2, 3.0); }
        } else {
          e.play('move', true); d.cd -= dt;
          if (d.cd <= 0) go(e, 'pulse');
        }
      }
      e.extra.link = d.link;
      // the veil is drawn over the ally by one long-lived fx (sorts above every actor)
      if (!d.memFx || G.room.fx.indexOf(d.memFx) < 0) {
        const Rm = e.champion ? K.ELITE : K.BASE;
        d.memFx = GAME.fxFn(9999, (cc) => {
          const a = d.ally; if (e.dead || !a || a.dead || d.link <= 0.02) return;
          const B = GAME.enemyBody(a), R = A.clamp((B.circle ? B.r : Math.max(B.rx, B.ry)) * 1.25, 22, 70);
          K.membrane(cc, B.cx, B.cy, R, G.t, d.link, Rm);
        });
      }
    },
    onDeath(e) { if (e.data.memFx) e.data.memFx.t = 1e9; const a = e.data.ally; if (a && !a.dead) { a.veilUntil = 0; if (!a.def.nx) a.invuln = false; GAME.fxFn(0.35, (c, q) => ART.FX && ART.FX.poof(c, a.x, a.y - 24, q, 1.1)); } },
    draw(c, e) {
      const d = e.data, Rm = e.champion ? K.ELITE : K.BASE;
      const s = ART.makeState(e.art, e.anim, e.st, Object.assign({ fx: false, time: e.age, variant: e.champion ? 1 : 0, flash: e.flash > 0 ? 0.55 : 0 }, e.extra));
      ART.draw(c, e.art, s, e.x, e.y);
      if (e.dead || !d.ally || d.ally.dead || d.link <= 0.02) return;
      const a = d.ally, B = GAME.enemyBody(a), R = A.clamp((B.circle ? B.r : Math.max(B.rx, B.ry)) * 1.25, 22, 70);
      void R; K.tether(c, e.x, e.y - 50, B.cx, B.cy, G.t, d.link, Rm);
    },
  });

  /* ============================================================ 4 TUMBLER */
  E.define('tumbler', {
    art: 'enemy.tumbler', name: 'Tumbler', hp: 9, r: 14, mass: 2, contact: 0.5, nx: true,
    init(e) { common(e); e.data.cd = rand(1.4, 2.4); e.dir = 'right'; e.play('move'); },
    update(e, dt) {
      const d = e.data;
      const curled = e.anim === 'curl' || e.anim === 'roll';
      e.invuln = veiled(e) || curled;
      e.contact = e.anim === 'roll' ? 1 : 0.5;
      if (!playerOk()) return;
      const p = player();
      if (e.anim === 'curl') {
        steer(e, 0, 0, 10, dt);
        if (animP(e) >= 1) {
          const a = angP(e, 0.15), sp = spd(e, 235);
          d.rvx = Math.cos(a) * sp; d.rvy = Math.sin(a) * sp; d.bounces = 0; d.rt = 0; d.roll = 0;
          go(e, 'roll'); GAME.sfx('charge');
        }
        return;
      }
      if (e.anim === 'roll') {
        d.rt += dt; d.roll += (Math.hypot(d.rvx, d.rvy) / 14) * dt * (d.rvx >= 0 ? 1 : -1);
        e.vx = d.rvx; e.vy = d.rvy;
        e.noMove = true;
        const r = GAME.moveEntity(e, dt);
        if (r && (r.hitX || r.hitY)) {
          if (r.hitX) d.rvx *= -1; if (r.hitY) d.rvy *= -1;
          d.bounces++; GAME.shake(0.12); GAME.sfx('hit');
          const B = GAME.enemyBody(e); GAME.fxFn(0.3, (c, q) => ART.FX && ART.FX.impact(c, B.cx, B.cy + 8, 'enemy', q, 3, null, 'wall'));
          // a little re-aim on each bounce so it doesn't ping-pong forever
          const a = Math.atan2(d.rvy, d.rvx), want = angP(e), na = a + A.clamp(angDiff(want, a), -0.3, 0.3), sp = Math.hypot(d.rvx, d.rvy);
          d.rvx = Math.cos(na) * sp; d.rvy = Math.sin(na) * sp;
        }
        e.extra.roll = d.roll; e.extra.vx = Math.sign(d.rvx); e.extra.vy = Math.sign(d.rvy) * 0.4;
        if (d.bounces >= 3 || d.rt > 2.8) { e.noMove = false; e.vx = d.rvx * 0.15; e.vy = d.rvy * 0.15; faceLR(e, d.rvx); go(e, 'uncurl'); }
        return;
      }
      e.noMove = false;
      if (e.anim === 'uncurl') { steer(e, 0, 0, 5, dt); if (animP(e) >= 1) { faceLR(e, p.x - e.x); go(e, 'attack'); } return; }
      if (e.anim === 'attack') {
        steer(e, 0, 0, 8, dt);
        if (animP(e) >= 0.45 && once(e, 'spray')) { const n = e.champion ? 12 : 9, off = Math.random(); for (let i = 0; i < n; i++) fire(e, e.x, e.y - 6, off + (i / n) * TAU, 190, { z: 16, range: 360 }); GAME.sfx('eshoot'); }
        if (animP(e) >= 1) { go(e, 'move'); d.cd = rand(1.8, 2.8); }
        return;
      }
      if (e.anim === 'hurt') { if (animP(e) >= 1) go(e, 'move'); return; }
      d.cd -= dt;
      const [sx, sy] = seekDir(e), sp = spd(e, 44);
      steer(e, sx * sp, sy * sp, 4, dt); faceLR(e, e.vx); e.play('move', true);
      if (d.cd <= 0 && distP(e) < 520) { faceLR(e, p.x - e.x); go(e, 'curl'); }
    },
    onHit(e, dmg) { if (e.anim === 'uncurl') { e.hp -= dmg; GAME.fxFn(0.4, (c, q) => ART.FX && ART.FX.dmgNumber && ART.FX.dmgNumber(c, e.x, e.y - 50, Math.round(dmg * 2), q, true)); } }, // dizzy: double damage (core kills it after onHit)
  });

  /* ============================================================ 5 PSION */
  const sink = (s, dt) => { s.z += (30 - s.z) * Math.min(1, 6 * dt); };
  E.define('psion', {
    art: 'enemy.psion', name: 'Psion', hp: 13, r: 12, mass: 1, contact: 0.5, nx: true,
    init(e) { common(e); e.data.cd = rand(0.6, 1.4); e.data.rounds = []; e.play('idle'); },
    update(e, dt) {
      const d = e.data;
      e.invuln = veiled(e) || (e.anim === 'blink_out' && animP(e) > 0.5) || e.anim === 'blink_in' && animP(e) < 0.4;
      if (!playerOk()) return;
      const p = player();
      if (d.gone) { // between blink out and blink in
        d.gone -= dt;
        if (d.gone <= 0) { d.gone = 0; e.hidden = false; e.x = d.dest.x; e.y = d.dest.y; go(e, 'blink_in'); }
        return;
      }
      if (e.anim === 'blink_out') { steer(e, 0, 0, 10, dt); if (animP(e) >= 1) { e.hidden = true; d.gone = 0.22; } return; }
      if (e.anim === 'blink_in') { if (animP(e) >= 1) { d.dest = null; go(e, 'attack'); d.rounds = []; } return; }
      if (e.anim === 'attack') {
        steer(e, 0, 0, 8, dt);
        const q = animP(e), n = e.champion ? 5 : 3, sx = e.x, sy = e.y, sz = 104;
        // weave the sigil: rounds appear one by one, orbiting
        for (let i = 0; i < n; i++) if (q >= 0.12 + i * 0.07 && once(e, 'r' + i)) {
          const s = fire(e, sx, sy, 0, 0, { z: sz, range: 900, life: 8, r: 7 });
          s.orbit = { i, n, e, held: true };
          s.onUpdate = (s) => { const o = s.orbit; if (!o.held) return; if (o.e.dead) { s.life = 0; return; } const a = G.t * 2.4 + (o.i / o.n) * TAU; s.x = o.e.x + Math.cos(a) * 34; s.y = o.e.y + Math.sin(a) * 11; s.vx = s.vy = 0; };
          d.rounds.push(s);
        }
        // loose them in a stream, each aimed when it leaves
        if (q >= 0.62) {
          const k = Math.floor((q - 0.62) / 0.08);
          d.rounds.forEach((s, i) => {
            if (i > k || !s.orbit.held || s.dead) return;
            s.orbit.held = false;
            // aim along the ground at the hero's feet; the round sinks from the sigil to chest height (hits test y - z)
            const a = Math.atan2(p.y + p.vy * 0.15 - s.y, p.x + p.vx * 0.15 - s.x), sp = spd(e, 225);
            s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; s.gravity = 0;
            s.onUpdate = sink;
            GAME.sfx('eshoot');
          });
        }
        if (q >= 1) { d.rounds.forEach((s) => { if (s.orbit && s.orbit.held) { s.orbit.held = false; const a = Math.atan2(p.y - s.y, p.x - s.x); s.vx = Math.cos(a) * 250; s.vy = Math.sin(a) * 250; s.onUpdate = sink; } }); d.rounds = []; go(e, 'idle'); d.cd = rand(1.6, 2.4); }
        return;
      }
      if (e.anim === 'hurt') { if (animP(e) >= 1) go(e, 'idle'); return; }
      // drift: keep ~220 from the player
      d.cd -= dt;
      const dist = distP(e), a = Math.atan2(e.y - p.y, e.x - p.x);
      const k = dist < 200 ? 1 : dist > 300 ? -1 : 0;
      steer(e, Math.cos(a) * 40 * k, Math.sin(a) * 40 * k, 2, dt);
      e.play(Math.abs(k) ? 'move' : 'idle', true);
      if (d.cd <= 0) {
        // pick a landing spot 180-320 from the player with a clear line of fire
        const spots = (NX.spawnSpots ? NX.spawnSpots(G.room, { ice: true }) : GAME.freeTiles()).filter((f) => { const dd = Math.hypot(f.x - p.x, f.y - p.y); return dd > 180 && dd < 330 && Math.hypot(f.x - e.x, f.y - e.y) > 90 && GAME.lineClear(f.x, f.y - 30, p.x, p.y - 30); });
        const f = spots.length ? spots[Math.floor(Math.random() * spots.length)] : null;
        if (f) {
          d.dest = { x: f.x, y: f.y };
          const fx = f.x, fy = f.y, Rm = e.champion ? K.ELITE : K.BASE, T0 = 0.42 + 0.22 + 0.15;
          GAME.fxFn(T0, (c, q) => K.blinkMark(c, fx, fy, A.easeOut(q), G.t, Rm), { under: true });
          go(e, 'blink_out'); GAME.sfx('charge');
        } else d.cd = 0.5;
      }
    },
    onDeath(e) { (e.data.rounds || []).forEach((s) => { if (s.orbit && s.orbit.held) s.life = 0; }); },
  });

  NX.ENEMIES = ['phalanx', 'prismid', 'shroud', 'tumbler', 'psion'];
})();
