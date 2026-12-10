/* =====================================================================
   GAME CORE — engine for PROJECT: RANGER.
   Everything here is shared by player.js, enemies.js, bosses.js, items.js,
   floor.js and ui.js. Art comes from window.ART (see tools/inventory.json
   for every asset id, state name and duration).

   WORLD: one room = 960x576 units. Floor = 13x7 tiles of 64u at
   FL = {x0:64, y0:64, x1:896, y1:512}. Rooms can be other sizes:
   GAME.makeRoom({cols, rows}) and GAME.useRoom(room) switch COLS / ROWS /
   RW / RH and mutate FL + DOOR_POS in place (mobile.html's bigger maps).
   GAME.W / GAME.H stay the 960x576 virtual screen. Entities use GROUND coordinates
   (x,y = feet / shadow point). Projectiles add a height z (drawn at y - z).
   Collisions happen on the ground plane.

   ---------------------------------------------------------------- API
   G (= GAME.G) live game state:
     G.run      {seed, floorNum, floor, kills, time, itemsTaken[]}
     G.room     current room (see "ROOM" below)
     G.player   player entity (player.js)
     G.t        seconds since boot ·  G.dt last frame dt
   Utilities (GAME.*):
     rnd()/rand(a,b)/randInt(a,b)/pick(arr)/chance(p)  (gameplay randomness)
     dist(a,b) · angleTo(a,b) · dirOf(vx,vy) -> 'up'|'down'|'left'|'right'
     aimAng(p, dir) / aimVec(p, dir): the angle a player's aim fires at (360° on mobile.html)
     clamp, lerp
   Spawning:
     GAME.shoot(x, y, angle, speed, opts) -> shot
        opts: {team:'enemy'|'player', dmg, r, z, range, kind (ART.FX.shot kind:
        hero|hero_big|hero_charged|enemy|enemy_big|acid), life, flags:{homing,
        pierce, bounce, spectral, wave, ...}, accel, curve (rad/s), gravity,
        vz (lob arc), onHit(shot,target), onUpdate(shot,dt), onEnd(shot), owner}
     GAME.spawnEnemy(type, x, y, opts) -> enemy   (opts: {champion, data, noPoof})
     GAME.spawnPickup(type, x, y, opts) -> pickup (opts: {vx, vy, price, variant, noBounce})
     GAME.fx(assetId, x, y, opts)  play a registered art asset once (opts: state, scale, loops, rot, variant, z, under)
     GAME.fxFn(dur, (c, p, t) => draw, opts)   custom timed effect (p 0..1)
     GAME.decal(kind, x, y, opts)  floor decal: 'splat' (variant 0-2, ramp) | 'scorch' | 'puddle'
     GAME.explode(x, y, opts)      {r:90, dmg:40, playerDmg:1, team, noBreak}
     GAME.damagePlayer(amount, source)   amount in hearts (0.5 = half heart)
     GAME.damageEnemy(e, dmg, opts)       opts: {kx, ky (knockback), source, status}
     GAME.shake(amount 0..1) · GAME.hitstop(sec) · GAME.sfx(name)
     GAME.after(sec, fn)      game-time timer in the current room (pause-safe)
     GAME.moveEntity(e, dt)   integrate e.vx/vy with wall + obstacle collision
                              (flying entities ignore obstacles and pits)
     GAME.lineClear(x0,y0,x1,y1)   true if no shot-blocking tile between
     GAME.freeTiles(opts)          list of empty floor tiles [{tx,ty,x,y}]
     GAME.tileAt(x,y) -> {tx,ty,cell}
   Registries:
     GAME.Enemies.define(type, def)      (enemies.js, bosses.js)
     GAME.Items.define(id, def)          (items.js)
     GAME.Familiars.define(id, def)      (items.js)
     GAME.Weapons.define(mode, def)      (player.js default 'gun'; items.js extra)
     GAME.Pickups.define(type, def)      (core defines the basics)

   ---------------------------------------------------------------- ENEMY
   GAME.Enemies.define('buzzlet', {
     art: 'enemy.buzzlet', hp: 5, r: 12, flying: true, speed: 70,
     contact: 0.5,                 // hearts of contact damage (0 = harmless)
     boss: false, name, mass: 1,   // mass scales knockback (bosses ~8)
     anim: {idle:'idle', move:'move', attack:'attack', hurt:'hurt', death:'death'},
     init(e, G) {}, update(e, dt, G) {}, onHit(e, dmg, src, G) {}, onDeath(e, G) {},
     draw(c, e, G) {}   // optional override; default draws e.art with e.anim
   })
   Enemy entity fields: type, def, art, x, y, vx, vy, r, hp, maxHp, flying, dir,
     anim (current art state), st (time in anim), flash, dead, data (AI scratch),
     invuln (bool: shots deflect), hidden (bool: not drawn/hit), intangible (drawn, never hit), champion,
     z (draw height offset), scale, status {freeze, poison, burn}
     e.play(state, keep) -> set animation (keep=true: don't restart if same)
     e.age  seconds alive  ·  e.active  false during the spawn grace period
   ===================================================================== */
(function () {
  const GAME = (window.GAME = window.GAME || {});
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const W = 960, H = 576, T = 64; // W x H: the virtual screen
  let COLS = 13, ROWS = 7, RW = 960, RH = 576; // the current room: COLS x ROWS floor tiles, RW x RH units with walls
  const FL = { x0: 64, y0: 64, x1: 896, y1: 512 };
  Object.assign(GAME, { W, H, T, COLS, ROWS, FL, RW, RH });
  // switch every room-size dependent system to a cols x rows room (default 13 x 7)
  GAME.setRoomSize = (cols = 13, rows = 7) => {
    if (cols === COLS && rows === ROWS) return;
    COLS = cols; ROWS = rows; RW = (cols + 2) * T; RH = (rows + 2) * T;
    Object.assign(FL, { x0: T, y0: T, x1: T + cols * T, y1: T + rows * T });
    const cx = RW / 2, cy = (FL.y0 + FL.y1) / 2;
    Object.assign(DOOR_POS.top, { x: cx, y: FL.y0 }); Object.assign(DOOR_POS.bottom, { x: cx, y: FL.y1 });
    Object.assign(DOOR_POS.left, { x: FL.x0, y: cy }); Object.assign(DOOR_POS.right, { x: FL.x1, y: cy });
    Object.assign(GAME, { COLS, ROWS, RW, RH });
    if (ART.ROOMS && ART.ROOMS.setSize) ART.ROOMS.setSize(cols, rows);
  };
  GAME.useRoom = (room) => GAME.setRoomSize((room && room.cols) || 13, (room && room.rows) || 7);

  /* ============================================================ UTILS */
  const clamp = A.clamp, lerp = A.lerp;
  const rnd = Math.random;
  Object.assign(GAME, {
    clamp, lerp, rnd,
    rand: (a, b) => a + rnd() * (b - a),
    randInt: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(rnd() * arr.length)],
    chance: (p) => rnd() < p,
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    angleTo: (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
    dirOf: (vx, vy) => (Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'),
    DIRV: { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] },
    // The exact way player p aims. mobile.html's 360° aim sets p.aimAng, plus p.aimDir: the 4-way direction it
    // came with, which the pose and muzzle use. Weapons pass the 4-way direction they were given and get the
    // exact angle back when it matches; game.html never sets p.aimAng, so it keeps its four directions.
    aimAng: (p, d) => { if (p && p.aimAng != null && d && d === p.aimDir) return p.aimAng; const v = GAME.DIRV[d] || GAME.DIRV.down; return Math.atan2(v[1], v[0]); },
    aimVec: (p, d) => { const a = GAME.aimAng(p, d); return [Math.cos(a), Math.sin(a)]; },
  });
  // seeded generator for floors / loot
  GAME.RNG = function (seed) {
    let a = seed >>> 0;
    const r = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.chance = (p) => r() < p;
    r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    r.weighted = (list) => { const tot = list.reduce((s, x) => s + x[1], 0); let v = r() * tot; for (const [k, w] of list) { if ((v -= w) <= 0) return k; } return list[list.length - 1][0]; };
    return r;
  };

  const G = (GAME.G = { t: 0, dt: 0, mode: 'boot', run: null, room: null, player: null, shakeT: 0, shakeA: 0, stopT: 0, scale: 1, muted: false, banner: null, intro: null, settings: { skin: 'ranger' } });

  /* ============================================================ INPUT */
  const Input = (GAME.Input = { down: new Set(), pressed: new Set(), aimStack: [], pad: null });
  const AIMKEYS = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow') || k === ' ' || k === 'tab') e.preventDefault();
    if (!Input.down.has(k)) { Input.pressed.add(k); if (AIMKEYS[k]) { Input.aimStack = Input.aimStack.filter((d) => d !== AIMKEYS[k]); Input.aimStack.push(AIMKEYS[k]); } }
    Input.down.add(k);
    Audio_.unlock();
  });
  window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); Input.down.delete(k); if (AIMKEYS[k]) Input.aimStack = Input.aimStack.filter((d) => d !== AIMKEYS[k]); });
  window.addEventListener('blur', () => { Input.down.clear(); Input.aimStack = []; });
  // mouse (menus): position in game units + a 'mouse' key for clicks
  Input.mx = -999; Input.my = -999; Input.moved = false;
  const toGame = (e) => {
    const cv = G.canvas; if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
    Input.mx = ((e.clientX - r.left) / r.width) * W; Input.my = ((e.clientY - r.top) / r.height) * H; Input.moved = true;
  };
  window.addEventListener('mousemove', toGame);
  window.addEventListener('mousedown', (e) => { Audio_.unlock(); toGame(e); if (e.button === 0) { Input.pressed.add('mouse'); Input.down.add('mouse'); } });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) Input.down.delete('mouse'); });
  Input.poll = () => {
    // inside a frame without gamepad permission (e.g. combolab.html opened from disk) this throws: no pads, keep running
    let pads = []; try { pads = (navigator.getGamepads && navigator.getGamepads()) || []; } catch (e) {}
    const gp = [...pads].find((p) => p && p.connected);
    const prev = Input.padPrev || {};
    Input.pad = null;
    if (!gp) return;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const cur = { a: b(0), b: b(1), x: b(2), y: b(3), lb: b(4), rb: b(5), lt: b(6), rt: b(7), start: b(9), select: b(8), du: b(12), dd: b(13), dl: b(14), dr: b(15) };
    Input.pad = { lx: gp.axes[0] || 0, ly: gp.axes[1] || 0, rx: gp.axes[2] || 0, ry: gp.axes[3] || 0, cur };
    const edge = (k, key) => { if (cur[k] && !prev[k]) Input.pressed.add(key); };
    edge('start', 'escape'); edge('rb', 'e'); edge('lb', ' '); edge('lt', 'q'); edge('a', 'enter');
    edge('b', 'backspace'); edge('du', 'arrowup'); edge('dd', 'arrowdown'); edge('dl', 'arrowleft'); edge('dr', 'arrowright'); // menus
    // menus: a left-stick flick works like the D-pad (one step per push)
    const lx = Input.pad.lx, ly = Input.pad.ly, ls = Math.hypot(lx, ly) > 0.6 ? GAME.dirOf(lx, ly) : null;
    cur.ls = ls; if (ls && ls !== prev.ls && G.mode !== 'play') Input.pressed.add('arrow' + ls);
    Input.padPrev = cur;
    Input.lastPadT = (cur.a || cur.b || cur.x || cur.y || cur.start || cur.lb || cur.rb || ls || Math.hypot(Input.pad.rx, Input.pad.ry) > 0.45) ? G.t : (Input.lastPadT ?? -99);
  };
  Input.move = () => {
    let x = (Input.down.has('d') ? 1 : 0) - (Input.down.has('a') ? 1 : 0);
    let y = (Input.down.has('s') ? 1 : 0) - (Input.down.has('w') ? 1 : 0);
    if (Input.pad && Math.hypot(Input.pad.lx, Input.pad.ly) > 0.25) { x = Input.pad.lx; y = Input.pad.ly; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return [x, y];
  };
  Input.aim = () => {
    if (Input.pad) {
      const { rx, ry, cur } = Input.pad;
      if (Math.hypot(rx, ry) > 0.45) return GAME.dirOf(rx, ry);
      if (cur.y) return 'up'; if (cur.a) return 'down'; if (cur.x) return 'left'; if (cur.b) return 'right';
    }
    return Input.aimStack.length ? Input.aimStack[Input.aimStack.length - 1] : null;
  };
  Input.hit = (k) => Input.pressed.has(k);
  Input.endFrame = () => { Input.pressed.clear(); Input.moved = false; };

  /* ============================================================ AUDIO (tiny synth) */
  const Audio_ = (GAME.Audio = { ctx: null, master: null, last: {} });
  Audio_.unlock = () => {
    if (Audio_.ctx) { if (Audio_.ctx.state === 'suspended') Audio_.ctx.resume(); return; }
    try { Audio_.ctx = new (window.AudioContext || window.webkitAudioContext)(); Audio_.master = Audio_.ctx.createGain(); Audio_.master.gain.value = 0.32; Audio_.master.connect(Audio_.ctx.destination); } catch (e) {}
  };
  function tone(type, f0, f1, dur, vol = 0.5, delay = 0) {
    const a = Audio_.ctx; if (!a) return;
    const o = a.createOscillator(), g = a.createGain(); const t0 = a.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(Audio_.master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(dur, vol = 0.5, f = 1200, q = 0.8, fEnd, delay = 0) {
    const a = Audio_.ctx; if (!a) return;
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); const t0 = a.currentTime + delay;
    s.buffer = noiseBuf; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, t0); if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur); fl.Q.value = q;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(Audio_.master); s.start(t0); s.stop(t0 + dur + 0.02);
  }
  const SFX = {
    shoot: () => { tone('square', 880, 330, 0.07, 0.12); noise(0.05, 0.12, 3000); },
    eshoot: () => tone('sine', 520, 260, 0.12, 0.12),
    hit: () => noise(0.06, 0.2, 2200),
    tink: () => tone('triangle', 1400, 900, 0.06, 0.1),
    die: () => { noise(0.22, 0.32, 900, 1, 200); tone('sine', 220, 60, 0.2, 0.25); },
    hurt: () => { tone('sawtooth', 420, 110, 0.28, 0.25); noise(0.12, 0.2, 1500); },
    boom: () => { noise(0.7, 0.7, 700, 0.7, 60); tone('sine', 90, 30, 0.6, 0.6); },
    pickup: () => { tone('square', 660, 660, 0.06, 0.12); tone('square', 990, 990, 0.08, 0.12, 0.06); },
    coin: () => { tone('triangle', 1320, 1320, 0.05, 0.16); tone('triangle', 1760, 1760, 0.12, 0.14, 0.05); },
    heart: () => { tone('sine', 520, 780, 0.15, 0.25); },
    item: () => { [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.12, 0.12, i * 0.08)); },
    door: () => { noise(0.25, 0.3, 400, 1, 120); tone('sine', 110, 70, 0.25, 0.25); },
    unlock: () => { tone('square', 700, 700, 0.05, 0.12); tone('square', 1050, 1050, 0.1, 0.12, 0.07); },
    clear: () => { [392, 523, 659].forEach((f, i) => tone('triangle', f, f, 0.18, 0.15, i * 0.07)); },
    bossroar: () => { tone('sawtooth', 120, 60, 0.9, 0.3); noise(0.8, 0.3, 500, 2, 150); },
    charge: () => tone('sine', 300, 900, 0.25, 0.08),
    laser: () => { tone('sawtooth', 220, 180, 0.12, 0.05); },
    deny: () => tone('square', 160, 120, 0.15, 0.15),
    step: () => noise(0.03, 0.04, 600),
    splash: () => noise(0.08, 0.1, 1800, 1, 400),
    menu: () => tone('triangle', 880, 880, 0.05, 0.12),
  };
  GAME.sfx = (name) => {
    if (G.muted || !Audio_.ctx || !SFX[name]) return;
    const now = performance.now(); if (Audio_.last[name] && now - Audio_.last[name] < 35) return; Audio_.last[name] = now;
    try { SFX[name](); } catch (e) {}
  };
  GAME.SFX = SFX;

  /* ============================================================ JUICE */
  GAME.shake = (a) => { G.shakeA = Math.max(G.shakeA, a); G.shakeT = Math.max(G.shakeT, 0.25 + a * 0.3); };
  GAME.hitstop = (s) => { G.stopT = Math.max(G.stopT, s); };

  /* ============================================================ REGISTRIES */
  const reg = (name) => ({ defs: {}, define(id, def) { def.id = id; this.defs[id] = def; return def; }, get(id) { return this.defs[id]; } });
  GAME.Enemies = reg('enemies');
  GAME.Items = reg('items');
  GAME.Familiars = reg('familiars');
  GAME.Weapons = reg('weapons');
  GAME.Pickups = reg('pickups');

  /* ============================================================ TILES */
  // tile types placed on a room grid (room.grid[ty][tx])
  const TILES = (GAME.TILES = {
    crate:    { art: 'obstacle.supply_crate', solid: true, blocks: true, bomb: true, states: ['idle', 'idle_b', 'idle_c'], drop: 0.12 },
    heavy:    { art: 'obstacle.heavy_crate', solid: true, blocks: true, bomb: true, drop: 0.6 },
    metal:    { art: 'obstacle.metal_block', solid: true, blocks: true },
    rubble:   { art: 'obstacle.rubble', solid: true, blocks: true, bomb: true, states: ['idle', 'rock'], drop: 0.05 },
    egg:      { art: 'obstacle.egg_cluster', solid: true, blocks: true, hp: 4, bomb: true, drop: 0.25 },
    vent:     { art: 'obstacle.plasma_vent', solid: false, blocks: true, hp: 3, hurt: true, bomb: true, drop: 0.2 },
    canister: { art: 'obstacle.explosive_canister', solid: true, blocks: true, hp: 1, bomb: true, boom: true },
    barrel:   { art: 'obstacle.barrel', solid: true, blocks: true, hp: 3, bomb: true, drop: 0.1 },
    pit:      { art: 'obstacle.pit', solid: false, pit: true, flat: true },
    spikes:   { art: 'trap.spikes', solid: false, flat: true, spikes: true },
    grate:    { art: 'trap.electric_grate', solid: false, flat: true, grate: true },
  });
  const tileRect = (tx, ty) => [FL.x0 + tx * T, FL.y0 + ty * T, T, T];
  GAME.tileCenter = (tx, ty) => [FL.x0 + tx * T + 32, FL.y0 + ty * T + 32];
  GAME.tileAt = (x, y) => {
    const tx = Math.floor((x - FL.x0) / T), ty = Math.floor((y - FL.y0) / T);
    const ok = tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS;
    return { tx, ty, cell: ok && G.room ? G.room.grid[ty][tx] : null, inside: ok };
  };
  const cellBlocksWalk = (cell, e) => cell && !cell.broken && (TILES[cell.type].solid || (TILES[cell.type].pit && !e.flying));
  const cellBlocksShot = (cell) => cell && !cell.broken && TILES[cell.type].blocks;

  /* ---------- "what's drawn is what's solid" ----------
     GAME.bounds measures the opaque pixels (alpha > 200, so shadows and glows
     don't count) of an asset frame once and caches it. Obstacle footprints,
     pedestals and enemy hitboxes all come from these measured bounds. */
  const boundsCache = new Map();
  GAME.bounds = (id, state, o = {}) => {
    const a = typeof id === 'string' ? ART.byId[id] : id; if (!a) return null;
    const st = state && a.states[state] ? state : a.states.idle ? 'idle' : Object.keys(a.states)[0];
    const key = [a.id, st, o.variant || 0, o.theme || '', o.dir || 'down'].join('|');
    if (boundsCache.has(key)) return boundsCache.get(key);
    const [bx0, by0, bx1, by1] = a.box, k = 2, pad = 2;
    const w = Math.ceil((bx1 - bx0) * k) + pad * 2, h = Math.ceil((by1 - by0) * k) + pad * 2;
    let r = null;
    try {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      ART.draw(c, a, ART.makeState(a, st, o.t || 0, { variant: o.variant || 0, dir: o.dir || 'down', fx: false, theme: o.theme }), -bx0 * k + pad, -by0 * k + pad, k);
      const d = c.getImageData(0, 0, w, h).data;
      let minx = w, miny = h, maxx = -1, maxy = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 200) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      if (maxx >= 0) r = { x0: (minx - pad) / k + bx0, y0: (miny - pad) / k + by0, x1: (maxx + 1 - pad) / k + bx0, y1: (maxy + 1 - pad) / k + by0 };
    } catch (e) {}
    boundsCache.set(key, r);
    return r;
  };

  // world-space solid rect of a tile, from its drawn art (cached on the cell)
  function tileFoot(cell, tx, ty) {
    if (cell._foot) return cell._foot;
    const def = TILES[cell.type];
    const [cx0, cy0] = [FL.x0 + tx * T, FL.y0 + ty * T];
    let f;
    if (def.pit || def.flat) f = [cx0 + 8, cy0 + 8, cx0 + T - 8, cy0 + T - 8];
    else {
      const st = def.states ? def.states[cell.v2 || 0] : cell.type === 'vent' ? 'lit' : undefined;
      const b = GAME.bounds(def.art, st, { variant: cell.type === 'egg' ? 0 : cell.variant || 0, theme: G.room && G.room.theme });
      const [gx, gy] = ART.ROOMS.tile(tx, ty);
      f = b ? [gx + b.x0 + 2, gy + b.y0 + 2, gx + b.x1 - 2, gy + b.y1 - 1] : [cx0 + 4, cy0 + 4, cx0 + T - 4, cy0 + T - 4];
      f = [Math.max(f[0], cx0), Math.max(f[1], cy0 - 8), Math.min(f[2], cx0 + T), Math.min(f[3], cy0 + T)];
    }
    cell._foot = f;
    return f;
  }
  GAME.tileFoot = tileFoot;

  // an entity's footprint = a flat box under its feet (not a big circle)
  const footOf = (e, r) => [e.footW ?? Math.max(5, (r || e.r || 12) * 0.85), e.footD ?? 7];
  GAME.footOf = footOf;
  function blockedAt(x, y, r, e, room = G.room) {
    if (!room || e.flying || e.noclip) return false;
    const [hw, fd] = footOf(e, r);
    const ax0 = x - hw, ax1 = x + hw, ay0 = y - fd, ay1 = y + 1;
    const tx0 = Math.floor((ax0 - FL.x0) / T), tx1 = Math.floor((ax1 - FL.x0) / T);
    const ty0 = Math.floor((ay0 - FL.y0) / T), ty1 = Math.floor((ay1 - FL.y0) / T) + 1;
    for (let ty = Math.max(0, ty0); ty <= Math.min(ROWS - 1, ty1); ty++)
      for (let tx = Math.max(0, tx0); tx <= Math.min(COLS - 1, tx1); tx++) {
        const cell = room.grid[ty][tx];
        if (!cellBlocksWalk(cell, e)) continue;
        const f = tileFoot(cell, tx, ty);
        if (ax0 < f[2] && ax1 > f[0] && ay0 < f[3] && ay1 > f[1]) return true;
      }
    for (const pr of room.props) {
      const f = pr.foot; if (!f || pr.gone || pr.passable) continue;
      if (ax0 < f[2] && ax1 > f[0] && ay0 < f[3] && ay1 > f[1]) return true;
    }
    return false;
  }
  GAME.blockedAt = blockedAt;

  // integrate velocity with collisions. Returns {hitX, hitY}.
  GAME.moveEntity = (e, dt) => {
    let hitX = false, hitY = false;
    const stuck = blockedAt(e.x, e.y, 0, e); // spawned inside something: let it walk out
    const nx = e.x + e.vx * dt;
    if (!stuck && blockedAt(nx, e.y, 0, e)) hitX = true; else e.x = nx;
    const ny = e.y + e.vy * dt;
    if (!stuck && blockedAt(e.x, ny, 0, e)) hitY = true; else e.y = ny;
    // walls: feet may reach the wall base (doors handled by the player)
    const [hw, fd] = footOf(e);
    const bx0 = FL.x0 + hw, bx1 = FL.x1 - hw, by0 = FL.y0 + fd + 3, by1 = FL.y1 - 2;
    if (!e.doorPass) {
      if (e.x < bx0) { e.x = bx0; hitX = true; } else if (e.x > bx1) { e.x = bx1; hitX = true; }
      if (e.y < by0) { e.y = by0; hitY = true; } else if (e.y > by1) { e.y = by1; hitY = true; }
    }
    if (hitX && e.bounceWalls) e.vx = -e.vx; else if (hitX) e.vx = 0;
    if (hitY && e.bounceWalls) e.vy = -e.vy; else if (hitY) e.vy = 0;
    return { hitX, hitY };
  };

  // does a shot at ground point (x,y) hit a solid tile? -> {tx, ty, f} | null
  function shotTile(x, y, r) {
    const room = G.room; if (!room) return null;
    const tx0 = Math.floor((x - FL.x0) / T), ty0 = Math.floor((y - FL.y0) / T);
    for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) {
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) continue;
      const cell = room.grid[ty][tx];
      if (!cellBlocksShot(cell)) continue;
      const f = tileFoot(cell, tx, ty), m = r * 0.4;
      if (x + m > f[0] && x - m < f[2] && y > f[1] && y < f[3]) return { tx, ty, f };
    }
    return null;
  }
  GAME.shotTile = shotTile;

  // shot (visual point) vs enemy (visual body). Bosses keep their tuned circles.
  function enemyBody(e) {
    if (e.hitR) return { circle: true, cx: e.x, cy: e.y - (e.hitY || 0) - (e.z || 0), r: e.hitR };
    const vb = e.art && (GAME.bounds(e.art, e.anim, { dir: e.dir }) || GAME.bounds(e.art, 'idle', { dir: e.dir }));
    if (!vb) return { circle: true, cx: e.x, cy: e.y - e.r, r: e.r };
    const k = e.scale || 1;
    return { cx: e.x + ((vb.x0 + vb.x1) / 2) * k, cy: e.y - (e.z || 0) + ((vb.y0 + vb.y1) / 2) * k, rx: ((vb.x1 - vb.x0) / 2) * k * 0.86, ry: ((vb.y1 - vb.y0) / 2) * k * 0.86 };
  }
  GAME.enemyBody = enemyBody;
  function shotHitsEnemy(s, e) {
    const sx = s.x, sy = s.y - s.z, B = enemyBody(e);
    if (B.circle) return (sx - B.cx) ** 2 + (sy - B.cy) ** 2 < (B.r + s.r) ** 2;
    const rx = B.rx + s.r, ry = B.ry + s.r;
    return ((sx - B.cx) / rx) ** 2 + ((sy - B.cy) / ry) ** 2 < 1;
  }
  // the hero's body for incoming fire (visual)
  function shotHitsPlayer(s, p) {
    const sx = s.x, sy = s.y - s.z, cy = p.y - 30 - (p.flying ? 10 : 0);
    const rx = 12 + s.r * 0.8, ry = 24 + s.r * 0.8;
    return ((sx - p.x) / rx) ** 2 + ((sy - cy) / ry) ** 2 < 1;
  }

  GAME.lineClear = (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 16);
    for (let i = 1; i < n; i++) { const t = i / n; const c = GAME.tileAt(lerp(x0, x1, t), lerp(y0, y1, t)).cell; if (cellBlocksShot(c)) return false; }
    return true;
  };
  GAME.freeTiles = (o = {}) => {
    const out = [];
    const room = o.room || G.room; if (!room) return out;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const cell = room.grid[ty][tx];
      if (cell && !cell.broken) continue;
      const mx = (COLS - 1) / 2, my = (ROWS - 1) / 2;
      if (o.awayFromDoors !== false && ((tx >= mx - 1 && tx <= mx + 1 && (ty <= 1 || ty >= ROWS - 2)) || (ty >= my - 1 && ty <= my + 1 && (tx <= 1 || tx >= COLS - 2)))) continue;
      const [x, y] = GAME.tileCenter(tx, ty);
      if (o.awayFrom && Math.hypot(x - o.awayFrom.x, y - o.awayFrom.y) < (o.minDist || 180)) continue;
      out.push({ tx, ty, x, y: y + 14 });
    }
    return out;
  };

  /* ============================================================ FX + DECALS */
  GAME.fx = (id, x, y, o = {}) => {
    const a = ART.byId[id]; if (!a || !G.room) return null;
    const st = o.state && a.states[o.state] ? o.state : Object.keys(a.states)[0];
    const def = a.states[st];
    const f = { a, x, y, st, t: 0, dur: def.dur * (def.loop ? o.loops || 1 : 1), scale: o.scale || 1, rot: o.rot || 0, variant: o.variant || 0, under: !!o.under, extra: o.extra };
    G.room.fx.push(f);
    return f;
  };
  GAME.fxFn = (dur, draw, o = {}) => { if (!G.room) return null; const f = { fn: draw, t: 0, dur, under: !!o.under, x: o.x || 0, y: o.y || 0 }; G.room.fx.push(f); return f; };
  GAME.decal = (kind, x, y, o = {}) => {
    if (!G.room) return;
    const d = { kind, x, y, variant: o.variant ?? Math.floor(rnd() * 3), scale: o.scale || 1, ramp: o.ramp, t: 0, rot: rnd() * 6.28 };
    G.room.decals.push(d);
    if (G.room.decals.length > 70) G.room.decals.shift();
  };
  function drawDecal(c, d) {
    const FX = ART.FX; if (!FX) return;
    if (d.kind === 'splat') FX.splat(c, d.x, d.y, d.variant, d.scale, A.clamp(d.t / 0.25), d.ramp);
    else if (d.kind === 'scorch') FX.scorch(c, d.x, d.y, d.scale, Math.max(0, 1 - d.t / 3), d.t);
    else if (d.kind === 'puddle') FX.puddle(c, d.x, d.y, d.scale, d.t, A.clamp(d.t / 0.4), d.fade || 0);
  }

  /* ============================================================ SHOTS */
  GAME.shoot = (x, y, ang, speed, o = {}) => {
    if (!G.room) return null;
    const s = Object.assign({
      x, y, z: o.z ?? 18, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, speed, ang,
      team: 'enemy', dmg: 1, r: 7, range: 520, traveled: 0, kind: 'enemy', life: 6, t: 0,
      flags: {}, hit: new Set(), dead: false, vz: 0, gravity: 0,
    }, o);
    s.flags = Object.assign({}, o.flags || {});
    if (s.team === 'enemy') s.kind = o.kind || 'enemy';
    G.room.shots.push(s);
    return s;
  };
  function shotEnd(s, why) {
    if (s.dead) return;
    s.dead = true;
    if (s.onEnd) s.onEnd(s, why);
    const kind = s.team === 'player' ? 'hero' : s.kind === 'acid' ? 'acid' : 'enemy';
    const ang = Math.atan2(s.vy, s.vx), seed = (s.t * 100) % 97, fx = s.x, fy = s.y - s.z * (why === 'floor' ? 0 : 1);
    GAME.fxFn(why === 'floor' ? 0.34 : 0.28, (c, p) => ART.FX && ART.FX.impact(c, fx, fy, why === 'deflect' ? 'deflect' : kind, p, seed, ang, why), { under: why === 'floor' });
    if (why === 'floor') GAME.sfx('splash');
    if (s.kind === 'acid' && why === 'floor') GAME.decal('puddle', s.x, s.y, { scale: 0.6 });
  }
  function updateShots(room, dt) {
    const p = G.player;
    for (const s of room.shots) {
      if (s.dead) continue;
      s.t += dt;
      if (s.onUpdate) s.onUpdate(s, dt);
      if (s.accel) { const k = 1 + s.accel * dt; s.vx *= k; s.vy *= k; }
      if (s.curve) { const a = Math.atan2(s.vy, s.vx) + s.curve * dt, sp = Math.hypot(s.vx, s.vy); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      const step = Math.hypot(s.vx, s.vy) * dt; s.traveled += step;
      if (s.gravity || s.vz) { s.vz -= (s.gravity || 520) * dt; s.z += s.vz * dt; if (s.z <= 0) { s.z = 0; shotEnd(s, 'floor'); continue; } }
      else if (s.traveled > s.range) { s.z -= 150 * dt; if (s.z <= 2) { shotEnd(s, 'floor'); continue; } }
      if (s.t > s.life) { shotEnd(s, 'floor'); continue; }
      // walls
      if (s.x < FL.x0 - 4 || s.x > FL.x1 + 4 || s.y < FL.y0 - 4 || s.y > FL.y1 + 4) {
        if (s.flags.bounce && (GAME.Combos && GAME.Combos.on() ? (s.bounced || 0) < 3 : !s.bounced)) { s.bounced = (s.bounced || 0) + 1; /* smart combos: 3 bounces off anything */ if (s.x < FL.x0 || s.x > FL.x1) s.vx *= -1; else s.vy *= -1; s.x = clamp(s.x, FL.x0, FL.x1); s.y = clamp(s.y, FL.y0, FL.y1); }
        else { shotEnd(s, 'wall'); continue; }
      }
      // obstacles
      if (!s.flags.spectral && s.z < 60) {
        const hit = shotTile(s.x, s.y, s.r);
        if (hit) {
          if (s.team === 'player') GAME.hitTile(hit.tx, hit.ty, s.dmg, 'shot');
          if (s.flags.bounce && (s.bounced || 0) < 3) {
            s.bounced = (s.bounced || 0) + 1; const f = hit.f;
            const px = Math.min(s.x - f[0], f[2] - s.x), py = Math.min(s.y - f[1], f[3] - s.y);
            if (px < py) s.vx *= -1; else s.vy *= -1;
            s.x += s.vx * dt * 2; s.y += s.vy * dt * 2;
          } else { shotEnd(s, 'wall'); continue; }
        }
      }
      // targets
      if (s.team === 'player') {
        for (const e of room.enemies) {
          if (e.dead || e.hidden || e.intangible || !e.active || s.hit.has(e)) continue;
          if (!shotHitsEnemy(s, e)) continue;
          s.hit.add(e);
          if (e.invuln) { GAME.sfx('tink'); shotEnd(s, 'deflect'); break; }
          const kn = Math.hypot(s.vx, s.vy) || 1;
          GAME.damageEnemy(e, s.dmg, { kx: (s.vx / kn) * (s.knock ?? 120), ky: (s.vy / kn) * (s.knock ?? 120), source: s, status: s.status });
          if (s.onHit) s.onHit(s, e);
          GAME.player && GAME.Player && GAME.Player.hook('hit', s, e);
          if (!s.flags.pierce) { shotEnd(s, 'hit'); break; }
        }
      } else {
        for (const q of GAME.players()) {
          if (q.dead || q.ghost || !shotHitsPlayer(s, q)) continue;
          if (GAME.asPlayer(q, () => GAME.damagePlayer(s.dmg >= 1 ? 1 : 0.5, s))) { if (s.onHit) s.onHit(s, q); shotEnd(s, 'hit'); break; }
          else if (q.inv > 0 && q.shieldBubble) { shotEnd(s, 'deflect'); break; }
        }
      }
    }
    room.shots = room.shots.filter((s) => !s.dead);
  }
  function drawShot(c, s) {
    D.shadow(c, s.x, s.y + 2, s.r * 0.8, s.r * 0.32, 0.22);
    if (s.draw) return s.draw(c, s);
    const ang = Math.atan2(s.vy, s.vx);
    if (ART.FX) ART.FX.shot(c, s.x, s.y - s.z, ang, s.kind, s.t);
    else D.orb(c, s.x, s.y - s.z, s.r, s.team === 'player' ? P.heroShot : P.enemyShot);
  }

  /* ============================================================ TILE DAMAGE */
  GAME.hitTile = (tx, ty, dmg, how) => {
    const room = G.room; if (!room) return;
    const cell = room.grid[ty] && room.grid[ty][tx]; if (!cell || cell.broken) return;
    const def = TILES[cell.type];
    if (how === 'bomb' && def.bomb) return breakTile(cell, tx, ty);
    if (how === 'shot' && def.hp) {
      cell.hp -= how === 'shot' ? 1 : dmg; cell.hitT = G.t;
      if (cell.type === 'egg') { cell.variant = clamp(4 - cell.hp, 0, 3); }
      if (cell.type === 'vent') cell.state = 'hit';
      if (cell.hp <= 0) breakTile(cell, tx, ty);
    }
  };
  function breakTile(cell, tx, ty) {
    const def = TILES[cell.type];
    const [x, y] = ART.ROOMS.tile(tx, ty);
    cell.broken = true; cell.t0 = G.t;
    if (def.boom) { cell.state = 'armed'; cell.boomAt = G.t + 0.45; return; }
    if (cell.type === 'egg') { cell.state = 'burst'; GAME.sfx('die'); GAME.decal('splat', x, y - 10, { scale: 0.8 }); }
    else if (cell.type === 'vent') { cell.state = 'out'; cell.keep = true; }
    else if (ART.byId[def.art].states.break) { cell.state = 'break'; GAME.sfx('hit'); }
    else cell.gone = true;
    if (def.drop && rnd() < def.drop) GAME.dropRandomPickup(x, y - 10, cell.type === 'heavy' ? 'heavy' : 'tile');
  }
  function updateTiles(room, dt) {
    const p = G.player;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const cell = room.grid[ty][tx]; if (!cell) continue;
      const def = TILES[cell.type];
      if (cell.boomAt && G.t >= cell.boomAt) { cell.boomAt = null; cell.state = 'explode'; cell.t0 = G.t; const [x, y] = ART.ROOMS.tile(tx, ty); GAME.explode(x, y - 14, { r: 100, dmg: 45 }); }
      if (cell.state === 'hit' && G.t - (cell.hitT || 0) > 0.4 && !cell.broken) cell.state = 'lit';
      // hazards (each twin separately)
      for (const q of GAME.players()) {
        if (q.dead || q.flying) continue;
        const [hw, fd] = footOf(q);
        const f = def.hurt ? tileFoot(cell, tx, ty) : [FL.x0 + tx * T + 10, FL.y0 + ty * T + 10, FL.x0 + tx * T + T - 10, FL.y0 + ty * T + T - 10];
        const inside = q.x - hw < f[2] && q.x + hw > f[0] && q.y - fd < f[3] && q.y + 1 > f[1];
        if (!inside) continue;
        GAME.asPlayer(q, () => {
          if (def.hurt && !cell.broken) GAME.damagePlayer(0.5, { name: 'a plasma vent' });
          if (def.spikes && spikesUp(cell)) GAME.damagePlayer(0.5, { name: 'floor spikes' });
          if (def.grate && grateOn(cell)) GAME.damagePlayer(0.5, { name: 'a shock grate' });
        });
      }
    }
  }
  const spikesUp = (cell) => cell.mode === 'up' || (cell.mode === 'cycle' && ((G.t + (cell.phase || 0)) % 2.4) / 2.4 > 0.55 && ((G.t + (cell.phase || 0)) % 2.4) / 2.4 < 0.9);
  const grateOn = (cell) => ((G.t + (cell.phase || 0)) % 3) < 1.5;
  GAME.spikesUp = spikesUp; GAME.grateOn = grateOn;

  function tileDrawState(cell) {
    const def = TILES[cell.type]; const a = ART.byId[def.art];
    let st = cell.state, t = G.t;
    if (cell.type === 'spikes') { st = cell.mode === 'cycle' ? 'cycle' : cell.mode || 'down'; t = G.t + (cell.phase || 0); }
    else if (cell.type === 'grate') { st = grateOn(cell) ? 'on' : 'off'; }
    else if (cell.type === 'egg' && !cell.broken) { st = cell.hitT && G.t - cell.hitT < 0.3 ? 'hit' : ['idle', 'stage1', 'stage2', 'stage3'][cell.variant || 0]; if (st === 'hit') t = G.t - cell.hitT; }
    else if (cell.broken && a.states[st] && !a.states[st].loop) {
      t = G.t - cell.t0;
      if (t > a.states[st].dur) {
        if (st === 'break' || st === 'burst') { if (a.states.broken) { st = 'broken'; } else return null; }
        else if (st === 'explode') { st = a.states.remains ? 'remains' : st; }
      }
    }
    if (!st || !a.states[st]) st = def.states ? def.states[cell.v2 || 0] : Object.keys(a.states)[0];
    return { a, st, t };
  }

  /* ============================================================ ENEMIES */
  const ANIM = { idle: 'idle', move: 'move', attack: 'attack', hurt: 'hurt', death: 'death' };
  GAME.spawnEnemy = (type, x, y, o = {}) => {
    const def = GAME.Enemies.defs[type];
    if (!def || !G.room) { console.warn('no enemy def', type); return null; }
    const art = ART.byId[def.art || 'enemy.' + type];
    const e = {
      type, def, art, x, y, vx: 0, vy: 0, r: def.r || 14, hp: def.hp || 6, maxHp: def.hp || 6, flying: !!def.flying,
      dir: 'down', anim: 'idle', st: 0, flash: 0, dead: false, deathT: 0, data: Object.assign({}, o.data || {}), invuln: false, hidden: false,
      champion: !!o.champion, z: 0, scale: def.scale || 1, status: {}, age: 0, active: !!o.active, mass: def.mass || 1, boss: !!def.boss,
      contact: def.contact ?? 0.5, team: 'enemy', hitY: def.hitY || 0, hitR: def.hitR,
    };
    if (e.champion) { e.hp = e.maxHp = Math.round(e.maxHp * 1.8); }
    e.play = (st, keep) => { const name = (def.anim && def.anim[st]) || st; const real = e.art && e.art.states[name] ? name : (e.art && e.art.states[ANIM[st]] ? ANIM[st] : null); if (!real) return; if (keep && e.anim === real) return; if (e.anim !== real || !keep) { e.anim = real; e.st = 0; } };
    e.play('idle');
    if (def.init) def.init(e, G);
    G.room.enemies.push(e);
    if (!o.noPoof && !e.boss) GAME.fxFn(0.6, (c, p) => ART.FX && ART.FX.spawn(c, e.x, e.y, p), { under: true });
    return e;
  };
  // lifetime stats (unlocks): real damage dealt, not overkill; ignores invulnerable helpers
  GAME.tallyDamage = (e, dmg) => { if (G.run && e.maxHp < 9999 && e.hp > 0) G.run.damage = (G.run.damage || 0) + Math.min(dmg, e.hp); };
  GAME.damageEnemy = (e, dmg, o = {}) => {
    if (e.dead || e.invuln || e.hidden || e.intangible) return false;
    GAME.tallyDamage(e, dmg); e.hp -= dmg; e.flash = 0.12;
    if (o.kx || o.ky) { const m = 1 / (e.mass || 1); e.vx += (o.kx || 0) * m; e.vy += (o.ky || 0) * m; }
    if (o.status) for (const k in o.status) e.status[k] = Math.max(e.status[k] || 0, o.status[k]);
    if (e.def.onHit) e.def.onHit(e, dmg, o.source, G);
    GAME.sfx('hit');
    // feedback: squash/recoil (drawEnemy) + a directional spark ON the drawn body
    const kl = Math.hypot(o.kx || 0, o.ky || 0);
    e.hitT = G.t; e.hitAng = kl > 0.01 ? Math.atan2(o.ky, o.kx) : (e.hitAng ?? Math.PI / 2);
    if (ART.FX && (!e.sparkT || G.t - e.sparkT > 0.06)) {
      e.sparkT = G.t;
      const B = enemyBody(e), bx = B.cx, by = B.cy, br = B.circle ? B.r : Math.min(B.rx, B.ry), a = e.hitAng;
      // land the spark on the near side of the body, facing the shooter
      const sx = bx - Math.cos(a) * br * 0.55, sy = by - Math.sin(a) * br * 0.45;
      GAME.fxFn(0.2, (c, p) => ART.FX.hitSpark(c, sx, sy, p, 'hero', kl > 0.01 ? a : null));
    }
    if (e.hp <= 0) killEnemy(e);
    return true;
  };
  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0; e.vx *= 0.3; e.vy *= 0.3;
    e.play('death');
    G.run && (G.run.kills++);
    GAME.sfx('die');
    GAME.hitstop(e.boss ? 0.25 : 0.045); GAME.shake(e.boss ? 1 : 0.14);
    if (ART.FX && !e.boss) {
      const B = enemyBody(e), bx = B.cx, by = B.cy, R = Math.max(10, B.circle ? B.r : (B.rx + B.ry) / 2);
      GAME.fxFn(0.24, (c, p) => {
        const k = 1 - p;
        D.glow(c, bx, by, R * (1.3 + p), '255,236,200', k * 0.45);
        c.beginPath(); D.circ(c, bx, by, R * (0.6 + A.easeOut(p) * 0.85)); c.lineWidth = 2.6 * k + 0.2; c.strokeStyle = `rgba(255,240,214,${0.85 * k})`; c.stroke();
      });
    }
    if (!e.noSplat) GAME.decal('splat', e.x, e.y, { scale: e.boss ? 2.2 : clamp(e.r / 16, 0.6, 1.4) });
    if (e.def.onDeath) e.def.onDeath(e, G);
    if (GAME.Player) GAME.Player.hook('kill', e);
    if (!e.boss && !e.noDrop && rnd() < 0.06 + (G.player ? G.player.stats.luck * 0.02 : 0)) GAME.dropRandomPickup(e.x, e.y, 'enemy');
  }
  GAME.killEnemy = killEnemy;
  function updateEnemies(room, dt) {
    const p = G.player;
    for (const e of room.enemies) {
      e.st += dt; e.age += dt; e.flash = Math.max(0, e.flash - dt);
      if (e.dead) { e.deathT += dt; e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt); if (!e.flying) GAME.moveEntity(e, dt); continue; }
      if (!e.active) { if (e.age > (e.def.boss ? 0.2 : 0.55)) e.active = true; else continue; }
      // status effects
      const S = e.status;
      let slow = 1;
      if (S.freeze > 0) { S.freeze -= dt; slow = 0.35; }
      if (S.poison > 0) { S.poison -= dt; e.poisonTick = (e.poisonTick || 0) + dt; if (e.poisonTick > 0.5) { e.poisonTick = 0; GAME.tallyDamage(e, 1.2); e.hp -= 1.2; e.flash = 0.06; if (e.hp <= 0) killEnemy(e); } }
      if (S.burn > 0) { S.burn -= dt; e.burnTick = (e.burnTick || 0) + dt; if (e.burnTick > 0.4) { e.burnTick = 0; GAME.tallyDamage(e, 1); e.hp -= 1; e.flash = 0.06; if (e.hp <= 0) killEnemy(e); } }
      if (e.dead) continue;
      e.slow = slow;
      if (e.def.update) e.def.update(e, dt * slow, G);
      // knockback friction is applied by AI (most AIs steer velocity); generic damping:
      if (!e.noDamp) { const k = Math.pow(0.0015, dt); e.vx = e.vx * (e.steer ? 1 : k); e.vy = e.vy * (e.steer ? 1 : k); }
      if (!e.noMove) GAME.moveEntity(e, dt * slow);
      // contact damage
      if (e.contact > 0 && !e.hidden && !e.intangible) for (const q of GAME.players()) {
        if (q.dead || q.ghost) continue;
        const rr = e.r + q.r - 4;
        if ((q.x - e.x) ** 2 + (q.y - e.y) ** 2 < rr * rr) GAME.asPlayer(q, () => GAME.damagePlayer(e.contact, e));
      }
    }
    // separate overlapping walkers a little
    for (let i = 0; i < room.enemies.length; i++) for (let j = i + 1; j < room.enemies.length; j++) {
      const a = room.enemies[i], b = room.enemies[j];
      if (a.dead || b.dead || a.boss || b.boss || a.flying !== b.flying) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (a.r + b.r) * 0.8;
      if (d > 0.01 && d < m) { const push = (m - d) * 0.5; a.x -= (dx / d) * push; a.y -= (dy / d) * push; b.x += (dx / d) * push; b.y += (dy / d) * push; }
    }
    room.enemies = room.enemies.filter((e) => !(e.dead && e.deathT > deathDur(e) + 0.05));
  }
  const deathDur = (e) => (e.art && e.art.states[e.anim] && e.anim === ((e.def.anim && e.def.anim.death) || 'death') ? e.art.states[e.anim].dur : 0.3);
  // ELITE bosses (floor-3 mid-boss): a slow gold ring on the floor and rising sparks
  function eliteAura(c, e) {
    const t = G.t, R = Math.max(34, (e.hitR || e.r) * 1.05), y = e.y + 2;
    c.save();
    D.glow(c, e.x, y, R * 1.3, P.heroShot.rgb, 0.22 + 0.08 * Math.sin(t * 3));
    c.beginPath(); D.ell(c, e.x, y, R, R * 0.32); c.lineWidth = 3; c.strokeStyle = 'rgba(255,190,60,0.55)'; c.stroke();
    c.setLineDash([10, 8]); c.lineDashOffset = -t * 30; c.lineWidth = 1.6; c.strokeStyle = P.gold.ll; c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 5; i++) { const q = (t * 0.6 + i / 5) % 1, a = i * 2.4 + t * 0.4; c.globalAlpha = 0.8 * (1 - q); D.star(c, e.x + Math.cos(a) * R * 0.8, y - q * 70 + Math.sin(a) * R * 0.2, 2.6, P.gold.l, 4, 0.4); }
    c.restore();
  }
  function drawEnemy(c, e) {
    if (e.hidden && !e.dead) return;
    if (e.elite && !e.dead && !(e.data && (e.data.kind === 'body' || e.data.kind === 'tail'))) eliteAura(c, e); // worm: head only
    if (e.def.draw) return e.def.draw(c, e, G);
    if (!e.art) { D.orb(c, e.x, e.y - 16, e.r, P.enemyShot); return; }
    const s = ART.makeState(e.art, e.anim, e.st, { dir: e.dir, fx: false, time: e.age, variant: e.champion ? 1 : e.variant || 0, flash: e.flash > 0 ? 0.55 + 0.4 * Math.min(1, e.flash / 0.12) : 0 });
    Object.assign(s, e.extra || {});
    // hit reaction: 0.14s squash (wide+short around the feet) and a small shove along the hit
    // (skipped when the art does its own hit reaction via s.hitAt — see src/game/enemies.js)
    const hk = !e.dead && e.hitT != null && s.hitAt == null ? 1 - (G.t - e.hitT) / 0.14 : 0;
    if (hk > 0) {
      const amp = (e.boss ? 0.035 : 0.13) * Math.sin(hk * Math.PI * 0.5 + 0.3) * hk, push = (e.boss ? 1 : 2.6) * hk;
      const a = e.hitAng || 0;
      c.save(); c.translate(e.x + Math.cos(a) * push, e.y + Math.sin(a) * push * 0.5); c.scale(1 + amp, 1 - amp);
      ART.draw(c, e.art, s, 0, -(e.z || 0) / (1 - amp), e.scale);
      c.restore();
    } else ART.draw(c, e.art, s, e.x, e.y - (e.z || 0), e.scale);
    if (ART.FX && !e.dead && (e.status.freeze > 0 || e.status.poison > 0 || e.status.burn > 0)) {
      // fit the overlay to the DRAWN body (ice shell spans ~top..bottom of the sprite)
      const B = enemyBody(e), ry = B.circle ? B.r : B.ry / 0.86, rx = B.circle ? B.r : B.rx / 0.86;
      const R = A.clamp(Math.max(rx * 0.85, ry * 0.95), 10, e.boss ? 90 : 40), cy = B.cy + ry * 0.3;
      if (e.status.freeze > 0) ART.FX.status(c, B.cx, cy, 'freeze', G.t, R);
      if (e.status.poison > 0) ART.FX.status(c, B.cx, B.cy, 'poison', G.t, R);
      if (e.status.burn > 0) ART.FX.status(c, B.cx, B.cy + ry * 0.2, 'burn', G.t, R);
    }
  }

  /* ============================================================ PLAYER DAMAGE */
  GAME.damagePlayer = (amount, source) => {
    const p = G.player;
    if (!p || p.dead || p.inv > 0 || G.mode !== 'play') return false;
    if (GAME.Player && GAME.Player.hook('beforeHurt', amount, source) === false) { p.inv = 0.8; return false; }
    let a = amount;
    if (p.shields > 0) { const s = Math.min(p.shields, a); p.shields -= s; a -= s; }
    p.hp = Math.max(0, p.hp - a);
    p.inv = 1.0; p.hurtT = 0.5;
    p.lastHitBy = (source && (source.name || (source.def && (source.def.name || source.def.id)) || (source.owner && source.owner.def && source.owner.def.name))) || 'the hive';
    GAME.sfx('hurt'); GAME.shake(0.35); GAME.hitstop(0.06);
    G.run && (G.run.hits++);
    if (GAME.Player) GAME.Player.hook('hurt', amount, source);
    if (p.hp <= 0 && p.shields <= 0) { if (GAME.Player.hook('beforeDeath') !== false) GAME.Player.die(); }
    return true;
  };

  /* ============================================================ EXPLOSIONS */
  GAME.explode = (x, y, o = {}) => {
    const r = o.r || 90, dmg = o.dmg ?? 40;
    GAME.fx('fx.explosion', x, y, { scale: (r / 90) * (o.scale || 1) });
    GAME.decal('scorch', x, y + 4, { scale: r / 90 });
    GAME.shake(o.shake ?? 0.6); if (o.hitstop !== 0) GAME.hitstop(o.hitstop ?? 0.04); GAME.sfx(o.sfx || 'boom');
    const room = G.room;
    for (const e of room.enemies) if (!e.dead && !e.hidden && !e.intangible && Math.hypot(e.x - x, e.y - y) < r + e.r) {
      const a = Math.atan2(e.y - y, e.x - x); const wasInv = e.invuln; if (!e.boss) e.invuln = false;
      GAME.damageEnemy(e, dmg, { kx: Math.cos(a) * 380, ky: Math.sin(a) * 380 }); if (!e.dead) e.invuln = wasInv;
    }
    for (const p of GAME.players()) GAME.asPlayer(p, () => { if (!p.dead && o.playerDmg !== 0 && Math.hypot(p.x - x, p.y - y) < r * 0.9 && !(GAME.Player && GAME.Player.has('blast_proof'))) GAME.damagePlayer(o.playerDmg ?? 1, { name: o.name || 'an explosion' }); });
    if (!o.noBreak) {
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const [cx, cy] = GAME.tileCenter(tx, ty);
        if (Math.hypot(cx - x, cy - y) < r + 20) GAME.hitTile(tx, ty, 99, 'bomb');
      }
      // secret walls
      for (const side of ['top', 'bottom', 'left', 'right']) {
        const d = room.doors[side];
        if (!d || !d.hidden) continue;
        const dp = DOOR_POS[side];
        if (Math.hypot(dp.x - x, dp.y - y) < r + 50) { d.hidden = false; d.revealT = G.t; GAME.sfx('unlock'); GAME.fxFn(0.6, (c, p) => ART.FX.doorDust(c, dp.x, dp.y, p, 3)); }
      }
    }
    // shove pickups
    for (const pk of room.pickups) { const d = Math.hypot(pk.x - x, pk.y - y); if (d < r * 1.3 && !pk.price) { const a = Math.atan2(pk.y - y, pk.x - x); pk.vx += Math.cos(a) * 260; pk.vy += Math.sin(a) * 260; pk.vz = 120; } }
  };

  /* ============================================================ PICKUPS */
  GAME.spawnPickup = (type, x, y, o = {}) => {
    const def = GAME.Pickups.defs[type];
    if (!def || !G.room) { console.warn('no pickup', type); return null; }
    const pk = { type, def, art: ART.byId[def.art], x, y, z: o.noBounce ? 0 : 10, vz: o.noBounce ? 0 : 160, vx: o.vx || 0, vy: o.vy || 0, t: 0, state: o.noBounce ? 'idle' : 'spawn', price: o.price || 0, variant: o.variant ?? def.variant ?? 0, item: o.item, data: o.data || {}, r: def.r || 13 };
    if (def.init) def.init(pk, G);
    G.room.pickups.push(pk);
    return pk;
  };
  GAME.dropRandomPickup = (x, y, ctx = 'room') => {
    const table = ctx === 'heavy' ? [['chest_supply', 2], ['credit_5', 2], ['grenade', 2], ['keycard', 2], ['shield', 1]] :
      [['credit_1', 30], ['credit_5', 4], ['health', 10], ['health_half', 10], ['grenade', 12], ['keycard', 11], ['shield_half', 6], ['shield', 3], ['battery', 3], ['chest_supply', 6], ['chest_locked', 3], ['data_shard', 3], ['stim_capsule', 3]];
    const r = G.run ? G.run.lootRng : GAME.RNG(Date.now());
    let type = r.weighted(table.filter(([ty]) => !GAME.unneeded(ty)));
    if (!GAME.Pickups.defs[type]) type = 'credit_1';
    const a = rnd() * 6.28;
    return GAME.spawnPickup(type, x, y, { vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, variant: type === 'data_shard' ? r.int(0, 3) : type === 'stim_capsule' ? r.int(0, 5) : 0 });
  };
  // magnet pull + collect for one player (run per twin)
  function touchPickup(pk, p, dt) {
    if (!p || p.dead) return;
    if (GAME.Player && GAME.Player.has('magnet') && !pk.price && !pk.def.chest && pk.def.magnet !== false) {
      const d = Math.hypot(p.x - pk.x, p.y - pk.y); if (d < 200 && d > 4) { pk.vx += ((p.x - pk.x) / d) * 900 * dt; pk.vy += ((p.y - pk.y) / d) * 900 * dt; }
    }
    if (pk.z > 14 || pk.t < 0.25) return;
    const d = Math.hypot(p.x - pk.x, p.y - pk.y);
    if (d >= p.r + pk.r) return;
    if (pk.price) {
      if (p.credits < pk.price) { if (!pk.denyT || G.t - pk.denyT > 1) { pk.denyT = G.t; GAME.sfx('deny'); } return; }
      if (pk.def.collect(pk, p, G) === false) return;
      p.credits -= pk.price; if (G.run) G.run.spent = (G.run.spent || 0) + pk.price; pk.collected = true; GAME.sfx('coin');
    } else if (pk.def.collect(pk, p, G) !== false) { pk.collected = true; }
    else if (!pk.def.chest) { pk.vx += (pk.x - p.x) * 3; pk.vy += (pk.y - p.y) * 3; } // can't take: get pushed
    if (pk.collected) {
      pk.collectT = 0;
      if (pk.art && pk.art.states.collect) { pk.state = 'collect'; pk.cT0 = pk.t; }
      else pk.remove = true;
    }
  }
  function updatePickups(room, dt) {
    for (const pk of room.pickups) {
      pk.t += dt;
      if (pk.collected) continue;
      if (pk.vz || pk.z > 0) { pk.vz -= 900 * dt; pk.z += pk.vz * dt; if (pk.z <= 0) { pk.z = 0; pk.vz = Math.abs(pk.vz) > 90 ? -pk.vz * 0.35 : 0; if (!pk.vz && pk.state === 'spawn') pk.state = 'idle'; } }
      if (pk.state === 'spawn' && pk.t > 1.2) pk.state = 'idle';
      pk.vx *= Math.pow(0.05, dt); pk.vy *= Math.pow(0.05, dt);
      const e = { x: pk.x, y: pk.y, vx: pk.vx, vy: pk.vy, r: 10 };
      GAME.moveEntity(e, dt); pk.x = e.x; pk.y = e.y; pk.vx = e.vx; pk.vy = e.vy;
      if (pk.def.update) pk.def.update(pk, dt, G);
      for (const q of GAME.players()) { if (pk.collected) break; GAME.asPlayer(q, () => touchPickup(pk, q, dt)); }
    }
    for (const pk of room.pickups) if (pk.state === 'collect' && pk.t - pk.cT0 > pk.art.states.collect.dur) pk.remove = true;
    room.pickups = room.pickups.filter((pk) => !pk.remove);
  }
  function drawPickup(c, pk) {
    if (pk.def.draw) return pk.def.draw(c, pk, G);
    if (!pk.art) return;
    const st = pk.state === 'collect' ? 'collect' : pk.def.state ? pk.def.state(pk) : pk.art.states.idle ? 'idle' : Object.keys(pk.art.states)[0];
    const t = pk.state === 'collect' ? pk.t - pk.cT0 : pk.t;
    if (pk.z > 0) D.shadow(c, pk.x, pk.y, 9, 3, 0.25);
    ART.draw(c, pk.art, ART.makeState(pk.art, st, t, { variant: pk.variant, extra: pk.extra }), pk.x, pk.y - pk.z, pk.def.scale || 1);
    if (pk.price) { const crd = pk.price; D.label(c, `${crd}¢`, pk.x, pk.y + 16, 11, G.player && G.player.credits >= crd ? P.cream.l : P.alarm.l); }
  }

  // ---- basic pickups (items.js adds data_shard / stim_capsule / salvage behaviors)
  const heal = (amt) => (pk, p) => { if (p.hp >= p.maxHp) return false; p.hp = Math.min(p.maxHp, p.hp + amt); GAME.sfx('heart'); return true; };
  const PK = GAME.Pickups;
  PK.define('health', { art: 'pickup.health', collect: heal(1) });
  PK.define('health_half', { art: 'pickup.health_half', collect: heal(0.5) });
  PK.define('shield', { art: 'pickup.shield', collect: (pk, p) => { if (p.maxHp + p.shields >= 12) return false; p.shields += 1; GAME.sfx('heart'); return true; } });
  PK.define('shield_half', { art: 'pickup.shield_half', collect: (pk, p) => { if (p.maxHp + p.shields >= 12) return false; p.shields += 0.5; GAME.sfx('heart'); return true; } });
  PK.define('overcharge', { art: 'pickup.overcharge', collect: (pk, p) => { p.overcharge = 1; GAME.sfx('heart'); return true; } });
  PK.define('credit_1', { art: 'pickup.credit_1', collect: (pk, p) => { p.credits = Math.min(99, p.credits + 1); GAME.sfx('coin'); return true; } });
  PK.define('credit_5', { art: 'pickup.credit_5', collect: (pk, p) => { p.credits = Math.min(99, p.credits + 5); GAME.sfx('coin'); return true; } });
  PK.define('credit_10', { art: 'pickup.credit_10', collect: (pk, p) => { p.credits = Math.min(99, p.credits + 10); GAME.sfx('coin'); return true; } });
  PK.define('grenade', { art: 'pickup.grenade', collect: (pk, p) => { p.grenades = Math.min(99, p.grenades + 1); GAME.sfx('pickup'); return true; } });
  PK.define('grenade_pair', { art: 'pickup.grenade_pair', collect: (pk, p) => { p.grenades = Math.min(99, p.grenades + 2); GAME.sfx('pickup'); return true; } });
  PK.define('keycard', { art: 'pickup.keycard', collect: (pk, p) => { p.keys = Math.min(99, p.keys + 1); GAME.sfx('pickup'); return true; } });
  PK.define('keycard_ring', { art: 'pickup.keycard_ring', collect: (pk, p) => { p.keys = Math.min(99, p.keys + 2); GAME.sfx('pickup'); return true; } });
  PK.define('battery', { art: 'pickup.battery', collect: (pk, p) => { if (!p.active || p.active.charge >= p.active.max) return false; p.active.charge = p.active.max; GAME.sfx('charge'); return true; } });
  // generic consumables until items.js overrides them
  PK.define('data_shard', { art: 'pickup.data_shard', collect: (pk, p) => { GAME.sfx('pickup'); return true; } });
  PK.define('stim_capsule', { art: 'pickup.stim_capsule', collect: (pk, p) => { GAME.sfx('pickup'); return true; } });
  PK.define('salvage', { art: 'pickup.salvage', collect: (pk, p) => { GAME.sfx('pickup'); return true; } });
  // chests: open on touch and spill loot
  const chest = (art, needKey, loot) => ({
    art, chest: true, magnet: false, r: 20,
    state: (pk) => (pk.opened ? (pk.t - pk.openT < ART.byId[art].states.opening.dur ? 'opening' : 'open') : 'closed'),
    collect: (pk, p) => {
      if (pk.opened) return false;
      if (needKey) { const inf = GAME.infKeys(); if (!inf && p.keys <= 0) { if (!pk.denyT || G.t - pk.denyT > 1) { pk.denyT = G.t; GAME.sfx('deny'); } return false; } if (!inf) p.keys--; GAME.sfx('unlock'); }
      pk.opened = true; pk.openT = pk.t; GAME.sfx('pickup');
      GAME.after(0.38, () => loot(pk, p));
      return false;
    },
  });
  const spill = (pk, types) => types.forEach((ty, i) => { const a = -Math.PI / 2 + (i - (types.length - 1) / 2) * 0.7; GAME.spawnPickup(ty, pk.x, pk.y - 6, { vx: Math.cos(a) * 140, vy: Math.sin(a) * 60 + 50, variant: ty === 'data_shard' ? GAME.randInt(0, 3) : ty === 'stim_capsule' ? GAME.randInt(0, 5) : 0 }); });
  const basicLoot = () => { const n = GAME.randInt(2, 3); const out = []; for (let i = 0; i < n; i++) out.push(GAME.pick(['credit_1', 'credit_1', 'credit_5', 'grenade', 'keycard', 'health_half', 'shield_half', 'stim_capsule', 'data_shard'])); return out; };
  PK.define('chest_supply', chest('pickup.chest_supply', false, (pk) => spill(pk, basicLoot())));
  PK.define('chest_locked', chest('pickup.chest_locked', true, (pk) => spill(pk, basicLoot().concat(['credit_5']))));
  PK.define('chest_gold', chest('pickup.chest_gold', true, (pk) => { if (GAME.chance(0.45) && GAME.Floor) GAME.Floor.spawnItemPedestal(pk.x, pk.y - 40, 'treasure'); else spill(pk, basicLoot().concat(['credit_5', 'shield'])); }));
  PK.define('chest_hive', chest('pickup.chest_hive', false, (pk) => { if (GAME.chance(0.35)) { for (let i = 0; i < 3; i++) GAME.spawnEnemy('buzzlet', pk.x + GAME.rand(-20, 20), pk.y - 10, { active: true }); } else spill(pk, ['shield', 'health', GAME.pick(['credit_5', 'grenade_pair'])]); }));

  /* ============================================================ BOMBS */
  GAME.placeBomb = (x, y, o = {}) => {
    const b = Object.assign({ x, y, t: 0, fuse: 1.45, vx: 0, vy: 0, r: 9, dmg: 60, radius: 92 }, o);
    G.room.bombs.push(b);
    if (GAME.Player) GAME.Player.hook('bomb', b);
    return b;
  };
  function updateBombs(room, dt) {
    for (const b of room.bombs) {
      b.t += dt;
      if (b.update) b.update(b, dt);
      b.vx *= Math.pow(0.02, dt); b.vy *= Math.pow(0.02, dt);
      const e = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: 8 }; GAME.moveEntity(e, dt); b.x = e.x; b.y = e.y; b.vx = e.vx; b.vy = e.vy;
      if (b.t >= b.fuse) { b.done = true; GAME.explode(b.x, b.y, { r: b.radius, dmg: b.dmg, name: 'your own grenade' }); if (b.onExplode) b.onExplode(b); }
    }
    room.bombs = room.bombs.filter((b) => !b.done);
  }

  /* ============================================================ DOORS */
  const DOOR_POS = (GAME.DOOR_POS = { top: { x: 480, y: 64 }, bottom: { x: 480, y: 512 }, left: { x: 64, y: 288 }, right: { x: 896, y: 288 } });
  const OPP = (GAME.OPP = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' });
  // dust kicked out of every real doorway (doors slamming shut / sliding open)
  function doorDustAll(room, delay = 0) {
    if (!ART.FX) return;
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const d = room.doors[side]; if (!d || d.hidden) continue;
      const dp = DOOR_POS[side], ix = side === 'left' ? 18 : side === 'right' ? -18 : 0, iy = side === 'top' ? 20 : side === 'bottom' ? -6 : 22;
      GAME.after(delay, () => GAME.fxFn(0.5, (c, p) => ART.FX.doorDust(c, dp.x + ix, dp.y + iy, p, 6 + side.length), { under: true }), room);
    }
  }
  function doorVisual(room, side) {
    const d = room.doors[side];
    if (!d) return [null, null];
    if (d.hidden) return [null, null];
    if (d.locked) return [d.type && d.type !== 'normal' ? d.type : 'locked_keycard', d.unlockT != null && G.t - d.unlockT < 0.9 ? 'opening' : 'closed', true];
    const type = d.secret ? 'secret_crack' : d.type;
    if (d.revealT != null && G.t - d.revealT < 0.6) return [type, 'opening'];
    if (room.cleared || d.forceOpen) return [type, room.openT != null && G.t - room.openT < 0.6 ? 'opening' : 'open'];
    return [type, room.closeT != null && G.t - room.closeT < 0.5 ? 'closing' : 'closed'];
  }
  GAME.doorOpen = (room, side) => { const d = room.doors[side]; if (!d || d.hidden || d.locked) return false; return room.cleared || d.forceOpen; };
  function roomDrawOpts(room) {
    const doors = {}, doorStates = {}, doorLocks = {};
    let p = 1;
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const [type, st, locked] = doorVisual(room, side);
      doors[side] = type; if (st) doorStates[side] = st; if (locked) doorLocks[side] = true;
      if (st === 'opening') { const t0 = room.doors[side].unlockT ?? room.doors[side].revealT ?? room.openT; p = A.clamp((G.t - t0) / 0.6); }
      if (st === 'closing') p = A.clamp((G.t - room.closeT) / 0.5);
    }
    return { t: G.t, seed: room.seed, doors, doorStates, doorLocks, doorP: p, alarm: room.type === 'boss' && !room.cleared && room.bossAlive };
  }

  /* ============================================================ ROOM LIFECYCLE */
  GAME.makeRoom = (o) => {
    const cols = o.cols || 13, rows = o.rows || 7;
    const grid = []; for (let ty = 0; ty < rows; ty++) { grid.push(new Array(cols).fill(null)); }
    return Object.assign({ cols, rows, grid, enemies: [], shots: [], pickups: [], fx: [], decals: [], bombs: [], props: [], timers: [], familiarsShots: [], doors: {}, visited: false, cleared: false, seed: 1, theme: 'hangar', type: 'normal', spawns: [] }, o);
  };
  GAME.enterRoom = (room, fromSide) => {
    GAME.useRoom(room);
    const p = G.player;
    const first = !room.visited;
    room.visited = true;
    G.room = room;
    room.shots = []; room.bombs = [];
    if (first && room.onFirstEnter) room.onFirstEnter(room, G);
    if (first && room.type === 'secret' && G.run) G.run.secrets = (G.run.secrets || 0) + 1; // Fuse's unlock
    // place the player inside the door they came through
    if (fromSide) {
      const side = OPP[fromSide];
      const dp = DOOR_POS[side];
      const inset = 46;
      p.x = dp.x + (side === 'left' ? inset : side === 'right' ? -inset : 0);
      p.y = dp.y + (side === 'top' ? inset + 4 : side === 'bottom' ? -inset + 18 : 14);
      p.vx = p.vy = 0;
    }
    if (!room.cleared) {
      const spawns = room.spawns || []; room.spawns = [];
      for (const s of spawns) GAME.spawnEnemy(s.type, s.x, s.y, { champion: s.champion });
      if (!room.enemies.length && room.type !== 'boss') { room.cleared = true; }
      else { room.closeT = G.t; GAME.sfx('door'); doorDustAll(room, 0.08); }
    }
    if (GAME.Player) GAME.Player.onEnterRoom(room, first);
    GAME.unstickPlayers(room); // never start a room standing inside something that hurts on touch
    if (room.type === 'boss' && first && room.enemies.some((e) => e.boss)) { room.bossAlive = true; G.intro = { t: 0, boss: room.enemies.find((e) => e.boss) }; G.mode = 'intro'; GAME.sfx('bossroar'); }
    if (GAME.UI && GAME.UI.onEnterRoom) GAME.UI.onEnterRoom(room, first);
  };
  // Move any player who is touching (or about to touch) a contact-damage enemy to the
  // nearest open floor that is well clear of all of them. Used on room entry and when a
  // boss part surfaces under the player (the Hive Heart).
  const touching = (x, y, q, room, pad) => room.enemies.some((e) => !e.dead && !e.hidden && !e.intangible && e.contact > 0 && Math.hypot(x - e.x, y - e.y) < e.r + q.r + pad);
  GAME.unstickPlayers = (room = G.room, o = {}) => {
    if (!room) return 0;
    let moved = 0;
    for (const q of GAME.players()) {
      if (q.dead || !touching(q.x, q.y, q, room, o.pad ?? 16)) continue;
      let spot = null;
      for (let rad = 20; rad <= 520 && !spot; rad += 20) {
        for (let k = 0; k < 32; k++) {
          const a = (k / 32) * Math.PI * 2, x = q.x + Math.cos(a) * rad, y = q.y + Math.sin(a) * rad;
          if (x < FL.x0 + 24 || x > FL.x1 - 24 || y < FL.y0 + 34 || y > FL.y1 - 14) continue;
          if (blockedAt(x, y, q.r, q, room) || touching(x, y, q, room, o.clear ?? 48)) continue;
          spot = [x, y]; break;
        }
      }
      if (!spot) continue;
      q.x = spot[0]; q.y = spot[1]; q.vx = q.vy = 0; moved++;
      (q.familiars || []).forEach((f, i) => { f.x = q.x - 16 - i * 8; f.y = q.y + 10; });
    }
    return moved;
  };
  function checkClear(room) {
    if (room.cleared) return;
    if (room.enemies.some((e) => !e.dead && !e.ignoreClear)) return;
    if (room.waves && room.waves.length) { const w = room.waves.shift(); w.forEach((s) => GAME.spawnEnemy(s.type, s.x, s.y)); return; }
    room.cleared = true; room.openT = G.t; room.bossAlive = false;
    doorDustAll(room, 0.12);
    GAME.sfx('clear'); GAME.sfx('door');
    if (GAME.Player) GAME.Player.onRoomClear(room);
    if (room.type === 'boss') { if (GAME.Floor) GAME.Floor.onBossDefeated(room); return; }
    // reward
    const luck = G.player ? G.player.stats.luck : 0;
    if (room.type === 'normal' && G.run.lootRng() < 0.42 + luck * 0.05) GAME.dropRandomPickup(room.dropAt ? room.dropAt[0] : DOOR_POS.top.x, room.dropAt ? room.dropAt[1] : DOOR_POS.left.y + 12, 'room');
  }

  /* ============================================================ TRANSITIONS */
  GAME.goThroughDoor = (side) => {
    const room = G.room; const d = room.doors[side]; if (!d || !d.to) return;
    G.trans = { from: room, to: d.to, side, t: 0, dur: 0.42 };
    G.mode = 'trans';
    GAME.sfx('step');
  };

  /* ============================================================ PLAYERS
     Usually one. ROOK & RAZE add G.player.twin: player logic runs once per
     twin with G.player temporarily pointing at it, so every system that reads
     G.player (items, hooks, weapons, damage, pickups) just works for both. */
  GAME.asPlayer = (q, fn) => { const prev = G.player; G.player = q; try { return fn(q); } finally { G.player = prev; } };
  GAME.players = () => { const p = G.player; if (!p) return []; return p.twin ? [p, p.twin] : [p]; };
  // infinite supplies (Infinite Ordnance / Skeleton Keycard): shared by both twins
  const anyFlag = (f) => GAME.players().some((q) => q.flags && q.flags.has(f));
  GAME.infBombs = () => anyFlag('infinite_bombs');
  GAME.infKeys = () => anyFlag('infinite_keys');
  // pickups nobody needs right now (so they stop dropping)
  GAME.unneeded = (type) => ((type === 'grenade' || type === 'grenade_pair') && GAME.infBombs()) || ((type === 'keycard' || type === 'keycard_ring') && GAME.infKeys());
  GAME.eachPlayer = (fn) => { for (const q of GAME.players()) GAME.asPlayer(q, fn); };

  /* ============================================================ UPDATE */
  // game-time timers (pause-safe, room-scoped)
  GAME.after = (sec, fn, room = G.room) => { if (room) room.timers.push({ t: sec, fn }); };
  GAME.updateRoom = (room, dt) => {
    if (room.timers.length) { const due = []; room.timers.forEach((tm) => { tm.t -= dt; if (tm.t <= 0) due.push(tm); }); room.timers = room.timers.filter((tm) => tm.t > 0); due.forEach((tm) => { try { tm.fn(); } catch (e) { console.error(e); } }); }
    updateTiles(room, dt);
    if (GAME.Player) GAME.eachPlayer(() => GAME.Player.update(dt));
    updateEnemies(room, dt);
    updateShots(room, dt);
    updateBombs(room, dt);
    updatePickups(room, dt);
    if (GAME.Familiars && GAME.Player) GAME.eachPlayer(() => GAME.Player.updateFamiliars(dt));
    for (const pr of room.props.slice()) if (pr.update) { pr.update(pr, dt, G); if (G.player && G.player.twin) GAME.asPlayer(G.player.twin, () => pr.update(pr, 0, G)); }
    for (const f of room.fx) f.t += dt;
    room.fx = room.fx.filter((f) => f.t < f.dur);
    for (const d of room.decals) d.t += dt;
    checkClear(room);
  };

  /* ============================================================ RENDER */
  const floorCache = new Map();
  function floorImage(room) {
    const k = G.scale;
    const key = room.id + '|' + k.toFixed(3);
    let cv = floorCache.get(key);
    if (cv) return cv;
    if (floorCache.size > 40) floorCache.clear();
    cv = document.createElement('canvas'); cv.width = Math.ceil(RW * k); cv.height = Math.ceil(RH * k);
    const c = cv.getContext('2d'); c.scale(k, k);
    ART.ROOMS.drawFloor(c, room.theme, { t: 0, seed: room.seed, decals: room.floorDecals });
    if (room.paint) room.paint(c, room);
    floorCache.set(key, cv);
    return cv;
  }
  GAME.clearFloorCache = () => floorCache.clear();

  GAME.drawRoom = (c, room, live = true) => {
    const was = [COLS, ROWS]; GAME.useRoom(room); // (a no-op unless rooms differ in size)
    try { drawRoom_(c, room, live); } finally { GAME.setRoomSize(was[0], was[1]); }
  };
  function drawRoom_(c, room, live) {
    const R = ART.ROOMS;
    const o = roomDrawOpts(room);
    c.drawImage(floorImage(room), 0, 0, RW, RH);
    for (const d of room.decals) drawDecal(c, d);
    R.drawWallsBack(c, room.theme, o);
    // flat floor objects
    const list = [];
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      const cell = room.grid[ty][tx]; if (!cell || cell.gone) continue;
      const ds = tileDrawState(cell); if (!ds) continue;
      const [x, y] = R.tile(tx, ty);
      const flat = TILES[cell.type].flat || ds.st === 'broken' || ds.st === 'remains' || (cell.type === 'vent' && cell.broken);
      const fn = () => ART.draw(c, ds.a, ART.makeState(ds.a, ds.st, ds.t, { theme: room.theme, variant: cell.type === 'egg' ? 0 : cell.variant || 0, join: cell.join, flash: cell.hitT && G.t - cell.hitT < 0.07 ? 0.7 : 0 }), x, y, 1);
      if (flat) fn(); else list.push({ y, fn });
    }
    for (const f of room.fx) if (f.under) drawFx(c, f);
    for (const pr of room.props) { if (pr.flat) pr.draw(c, pr, G); else list.push({ y: pr.y, fn: () => pr.draw(c, pr, G) }); }
    for (const b of room.bombs) list.push({ y: b.y, fn: () => (b.draw ? b.draw(c, b) : ART.HERO.grenade(c, b.x, b.y - 4, Math.floor(b.t * (b.t > b.fuse - 0.5 ? 20 : 8)) % 2 === 0)) });
    for (const pk of room.pickups) list.push({ y: pk.y, fn: () => drawPickup(c, pk) });
    for (const e of room.enemies) list.push({ y: e.y + (e.sortBias || 0) - (e.dead ? 1000 : 0), fn: () => drawEnemy(c, e) });
    if (live && G.player && G.room === room) for (const q of GAME.players()) { list.push({ y: q.y, fn: () => GAME.asPlayer(q, () => GAME.Player.draw(c)) }); if (GAME.Player.drawFamiliars) GAME.asPlayer(q, () => GAME.Player.familiarSprites(list, c)); }
    list.sort((a, b) => a.y - b.y);
    for (const it of list) { try { it.fn(); } catch (err) { if (!GAME._warned) { GAME._warned = true; console.error(err); } } }
    if (live && G.player && G.room === room && GAME.Player.drawOver) GAME.eachPlayer(() => GAME.Player.drawOver(c));
    for (const s of room.shots) drawShot(c, s);
    for (const f of room.fx) if (!f.under) drawFx(c, f);
    R.drawWallsFront(c, room.theme, o);
    R.drawLighting(c, room.theme, o);
    if (live) drawLockBadges(c, room);
    if (room.drawOver) room.drawOver(c, room);
    if (G.debugHit) drawHitboxes(c, room);
  }
  // debug: what the game considers solid / hittable (toggle with H or ?hit)
  /* LOCKED DOORS: a keycard badge floats in front of every locked door. Gold +
     "1 KEYCARD" when you can open it, red "NEED KEYCARD" when you can't. */
  const LOCK_IN = { top: [0, 46], bottom: [0, -52], left: [66, -6], right: [-66, -6] };
  function drawLockBadges(c, room) {
    const p = G.player, H_ = ART.HUD; if (!H_ || !p) return;
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const d = room.doors[side]; if (!d || d.hidden || !d.locked) continue;
      const dp = DOOR_POS[side], off = LOCK_IN[side];
      const x = dp.x + off[0], y = dp.y + off[1] + Math.sin(G.t * 3 + side.length) * 2.5;
      const near = A.clamp(1 - (Math.hypot(p.x - x, p.y - y) - 70) / 140);
      const has = p.keys > 0 || GAME.infKeys(), opening = d.unlockT != null, k = opening ? 1 - A.clamp((G.t - d.unlockT) / 0.5) : 1;
      if (k <= 0) continue;
      const rgb = has ? '255,190,60' : '255,70,70', pulse = 0.55 + 0.45 * Math.sin(G.t * 4);
      c.save(); c.globalAlpha = k; c.translate(x, y); const sc = opening ? 1 + (1 - k) * 0.6 : 1; c.scale(sc, sc);
      D.glow(c, 0, 0, 26, rgb, 0.35 + 0.25 * pulse * near);
      c.beginPath(); D.rr(c, -15, -13, 30, 26, 7); c.fillStyle = 'rgba(14,13,18,0.85)'; c.fill(); c.lineWidth = 2; c.strokeStyle = has ? 'rgba(255,211,90,0.9)' : 'rgba(255,107,99,0.9)'; c.stroke();
      H_.icon(c, 0, 0.5, 'keycard', 0.95);
      // tiny padlock on the corner
      c.save(); c.translate(11, 9); c.beginPath(); c.arc(0, -3, 3, Math.PI, 0); c.lineWidth = 3.4; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#d9c9a0'; c.stroke();
      c.beginPath(); D.rr(c, -4.2, -3, 8.4, 6.4, 1.6); c.fillStyle = '#d9c9a0'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = P.ink; c.stroke(); c.restore();
      if (near > 0.02 && !opening) { c.save(); c.globalAlpha *= near; D.label(c, has ? (room.cleared ? (GAME.infKeys() ? 'SKELETON KEYCARD' : 'USES 1 KEYCARD') : 'CLEAR ROOM FIRST') : 'NEED A KEYCARD', 0, 26, 10, has ? P.gold.l : P.alarm.l); c.restore(); }
      c.restore();
    }
  }
  function drawHitboxes(c, room) {
    c.save(); c.lineWidth = 1.5;
    const rect = (f, col) => { c.strokeStyle = col; c.strokeRect(f[0], f[1], f[2] - f[0], f[3] - f[1]); };
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const cell = room.grid[ty][tx]; if (cell && !cell.broken) rect(tileFoot(cell, tx, ty), TILES[cell.type].solid || TILES[cell.type].pit ? '#3df5ff' : '#ffb03d'); }
    room.props.forEach((pr) => pr.foot && !pr.gone && rect(pr.foot, '#3df5ff'));
    const feet = (e, col) => { const [hw, fd] = footOf(e); rect([e.x - hw, e.y - fd, e.x + hw, e.y + 1], col); };
    room.enemies.forEach((e) => { if (e.dead || e.hidden) return; feet(e, '#ffe14d'); const B = enemyBody(e); c.strokeStyle = '#ff4fd8'; c.beginPath(); if (B.circle) c.arc(B.cx, B.cy, B.r, 0, 7); else c.ellipse(B.cx, B.cy, B.rx, B.ry, 0, 0, 7); c.stroke(); });
    const p = G.player; if (p && room === G.room) { feet(p, '#7dff5a'); c.strokeStyle = '#7dff5a'; c.setLineDash([4, 3]); c.beginPath(); c.ellipse(p.x, p.y - 30 - (p.flying ? 10 : 0), 12, 24, 0, 0, 7); c.stroke(); c.setLineDash([]); }
    room.shots.forEach((s) => { c.fillStyle = s.team === 'player' ? '#7dff5a' : '#ff4fd8'; c.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); });
    c.restore();
  }
  function drawFx(c, f) {
    try {
      if (f.fn) return f.fn(c, A.clamp(f.t / f.dur), f.t);
      const s = ART.makeState(f.a, f.st, f.t, { variant: f.variant });
      if (f.extra) Object.assign(s, f.extra);
      if (f.rot) { c.save(); c.translate(f.x, f.y); c.rotate(f.rot); ART.draw(c, f.a, s, 0, 0, f.scale); c.restore(); }
      else ART.draw(c, f.a, s, f.x, f.y, f.scale);
    } catch (e) {}
  }

  /* ============================================================ MAIN LOOP */
  GAME.boot = (canvas) => {
    const c = canvas.getContext('2d');
    G.canvas = canvas; G.ctx = c;
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    // GAME.Layout (touch.js, game.html only) can hand the game a box to fit into
    // (phone gutters, the Duo's top screen...). Without it the game fills the window.
    function resize() {
      const L = GAME.Layout && GAME.Layout.gameBox ? GAME.Layout.gameBox() : null;
      const bw = L ? L.w : window.innerWidth, bh = L ? L.h : window.innerHeight;
      const s = Math.min(bw / W, bh / H);
      const cw = Math.floor(W * s), ch = Math.floor(H * s);
      canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
      if (L) { canvas.style.position = 'absolute'; canvas.style.left = Math.round(L.x + (bw - cw) * (L.ax ?? 0.5)) + 'px'; canvas.style.top = Math.round(L.y + (bh - ch) * (L.ay ?? 0.5)) + 'px'; }
      canvas.width = Math.round(W * s * DPR); canvas.height = Math.round(H * s * DPR);
      G.scale = s * DPR; floorCache.clear();
    }
    GAME.resize = resize;
    window.addEventListener('resize', resize); resize();
    let last = performance.now();
    const frame = (ms) => {
      let dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      Input.poll();
      G.t += dt; G.dt = dt;
      try { step(dt); render(c); } catch (err) { console.error(err); }
      Input.endFrame();
      requestAnimationFrame(frame);
    };
    if (GAME.UI) GAME.UI.init();
    requestAnimationFrame(frame);
  };

  GAME.simulate = (sec, dt = 1 / 60) => { for (let i = 0; i < sec / dt; i++) { G.t += dt; G.dt = dt; step(dt); Input.endFrame(); } };
  function step(dt) {
    const UI = GAME.UI;
    if (UI && UI.step(dt) === false) return; // UI owns title/pause/death/win/intro screens
    if (G.mode === 'trans') {
      const tr = G.trans; tr.t += dt;
      if (tr.t >= tr.dur) { G.trans = null; G.mode = 'play'; GAME.enterRoom(tr.to, tr.side); }
      return;
    }
    if (Input.hit('h') && Input.down.has('shift')) G.debugHit = !G.debugHit;
    if (G.mode !== 'play') return;
    if (G.stopT > 0) { G.stopT -= dt; return; }
    G.run.time += dt;
    G.shakeT = Math.max(0, G.shakeT - dt); if (G.shakeT <= 0) G.shakeA = 0;
    GAME.updateRoom(G.room, dt);
  }

  // offscreen render at any scale (used by tools/cap.sh)
  GAME.renderTo = (canvas, scale) => { const prev = G.scale; G.scale = scale; floorCache.clear(); render(canvas.getContext('2d')); G.scale = prev; floorCache.clear(); };
  function render(c) {
    c.setTransform(G.scale, 0, 0, G.scale, 0, 0);
    c.fillStyle = '#060509'; c.fillRect(0, 0, W, H);
    const UI = GAME.UI;
    if (G.mode === 'title' || G.mode === 'crew' || G.mode === 'boot') { if (UI) UI.drawTitle(c); return; }
    c.save();
    // shake: smooth, decaying layered sines (punchy without per-frame white-noise jitter)
    if (G.shakeA > 0 && G.shakeT > 0) { const a = G.shakeA * 8 * Math.min(1, G.shakeT * 3.2), t = G.t; c.translate((Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1.3) * 0.4) * a, (Math.sin(t * 83 + 2.1) * 0.6 + Math.sin(t * 127 + 0.4) * 0.4) * a); }
    if (G.mode === 'trans' && G.trans) {
      const tr = G.trans, k = A.easeInOut(A.clamp(tr.t / tr.dur));
      const v = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] }[tr.side];
      c.save(); c.translate(v[0] * W * k, v[1] * H * k); GAME.drawRoom(c, tr.from, false); c.restore();
      c.save(); c.translate(v[0] * W * (k - 1), v[1] * H * (k - 1)); GAME.drawRoom(c, tr.to, false); c.restore();
    } else if (G.room) GAME.drawRoom(c, G.room, true);
    c.restore();
    if (UI) UI.drawHud(c);
  }
})();
