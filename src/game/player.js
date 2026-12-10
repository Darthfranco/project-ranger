/* =====================================================================
   PLAYER — movement, aiming, shooting pipeline, grenades, active item,
   items + stats, hooks, familiars, doors, death.

   STATS (p.stats, recomputed every frame from base + items + buffs):
     speed 1.0 (x215 u/s) · damage 3.5 · rate 2.7 shots/s · range 330u
     shotSpeed 1.0 (x430 u/s) · luck 0 · size 1 (shot size)
   ITEM DEF (GAME.Items.define(id, def)) fields used here:
     stats: {damage:+1, rate:+0.5, speed:+0.2, range:+80, shotSpeed:+0.2, luck:+1, size:+0.3, maxHp:+1}
     mult:  {damage:1.5, rate:0.8, ...}      multiplicative, applied after adds
     flags: ['homing','pierce','bounce','spectral','wave','freeze','poison','burn',
             'split','chain','explosive','flight','magnet','blast_proof', ...]
     weapon: 'laser'|'charge'|...  (GAME.Weapons mode; highest .priority wins)
     uses:  ['gun','launcher',...]  weapons that run this item's effect (default: all)
     tied:  {stats, mult}           its trade-off: only charged while the effect is live (your weapon is
                                    in `uses`, and a volley hook still adds rounds). p.idleTied lists the idle ones.
     familiar: 'scout_drone'       (GAME.Familiars id; one per copy)
     active: {max: 4, use(p, G) -> false to cancel}
     hooks: { volley(p, volley, G), shot(p, shot, G), hit(p, shot, enemy, G),
              kill(p, enemy, G), hurt(p, amount, src, G), beforeHurt(p, amount, src, G) -> false blocks,
              beforeDeath(p, G) -> false prevents death, roomClear(p, room, G),
              enterRoom(p, room, first, G), update(p, dt, G), bomb(p, bomb, G), pickup(p, G) }
     onPickup(p, G)  one-time effect when taken
     hooks.draw(p, c, G)  extra overlay drawn above the player (e.g. the Overclock heat meter)
   p.jamUntil (a G.t) holds the trigger until then: the weapon gets no aim (Overclock overheat).
   Active items keep their charge when swapped: the one you drop remembers it.
   Buffs: GAME.Player.buff({stats, mult, flags, t: seconds, id})
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL;
  const BASE = { speed: 1, damage: 3.5, rate: 2.7, range: 330, shotSpeed: 1, luck: 0, size: 1 };
  const MUZZLE = { right: [30, -2, 24], left: [-30, -2, 24], down: [8, 12, 14], up: [16, -26, 34] };

  const Player = (GAME.Player = {});

  Player.create = (skin = 'ranger') => ({
    x: 480, y: 300, vx: 0, vy: 0, r: 13, footW: 11, footD: 7,
    hp: 3, maxHp: 3, shields: 0, overcharge: 0, credits: 0, grenades: 1, keys: 1,
    base: Object.assign({}, BASE), stats: Object.assign({}, BASE),
    items: [], flags: new Set(), buffs: [], active: null, familiars: [],
    body: 'down', aim: null, fireCd: 0, anim: 'idle', st: 0, inv: 0, hurtT: 0, dead: false, deadT: 0,
    lock: null, lockT: 0, pickItem: null, flying: false, skin, shotT0: null, weapon: 'gun', wdata: {},
    charId: skin, rules: {}, innate: null, drone: null,
  });

  /* ------------------------------------------------------------ items */
  // the character's innate kit counts like an item that can't be lost
  const itemDefs = (p) => (p.innate ? [p.innate] : []).concat(p.items.map((id) => GAME.Items.defs[id]).filter(Boolean), p.active ? [GAME.Items.defs[p.active.id]].filter(Boolean) : []);
  Player.hook = (name, ...args) => {
    const p = G.player; if (!p) return;
    let ret;
    for (const def of itemDefs(p)) { const h = def.hooks && def.hooks[name]; if (h) { const r = h(p, ...args, G); if (r === false) ret = false; } }
    for (const b of p.buffs) { const h = b.hooks && b.hooks[name]; if (h) { const r = h(p, ...args, G); if (r === false) ret = false; } }
    return ret;
  };
  Player.has = (flag) => G.player && G.player.flags.has(flag);
  Player.buff = (b) => { const p = G.player; if (!p) return; if (b.id) p.buffs = p.buffs.filter((x) => x.id !== b.id); p.buffs.push(Object.assign({ t: 10 }, b)); };

  /* A trade-off only costs you when its effect actually happens. An item (or innate kit) may say
     uses: ['gun', ...]   the weapons that run its effect (default: every weapon)
     tied: {stats, mult}  its price (or sweetener), applied only while the effect is live.
     It is not live when your weapon isn't in `uses`, or when it has a volley hook that adds nothing
     to the round count (Tri next to Quad, Tri on Broker's triple, Flak picked before Tri). */
  const VOLLEY = ['gun', 'launcher', 'soulgun', 'laser', 'charge']; // weapons that run volley hooks
  const BEAM = ['laser', 'charge'];
  const roundsWith = (p, defs, skip, weapon) => {
    const v = { aim: 'right', angle: 0, count: 1, spread: 0.16, parallel: 0, dmg: 1, speed: 1, range: 1, size: 1, kind: 'hero', flags: {}, x: 0, y: 0, z: 0, beam: BEAM.includes(weapon) };
    for (const d of defs) if (!skip.has(d) && d.hooks && d.hooks.volley) d.hooks.volley(p, v, G);
    return v.beam ? Math.min(v.count, 4) : v.count;
  };
  // tied defs whose volley hook adds nothing; the newest redundant one is the one that goes idle
  const idleInVolley = (p, defs, weapon) => {
    const idle = new Set();
    if (!VOLLEY.includes(weapon)) return idle;
    const full = roundsWith(p, defs, idle, weapon);
    for (let i = defs.length - 1; i >= 0; i--) {
      const d = defs[i]; if (!d.tied || !d.hooks || !d.hooks.volley) continue;
      idle.add(d); if (roundsWith(p, defs, idle, weapon) !== full) idle.delete(d);
    }
    return idle;
  };
  Player.live = (def, weapon, idle) => !(def.uses && !def.uses.includes(weapon)) && !(idle && idle.has(def));

  Player.recalc = () => {
    const p = G.player; const s = Object.assign({}, p.base); const m = { speed: 1, damage: 1, rate: 1, range: 1, shotSpeed: 1, luck: 1, size: 1 };
    const flags = new Set();
    const defs = itemDefs(p);
    // the weapon first (highest priority wins), so each tied price knows if its effect runs
    let weapon = 'gun', wprio = -1;
    const pick = (def) => { if (def.weapon) { const w = GAME.Weapons.defs[def.weapon]; const pr = w ? w.priority || 1 : 0; if (w && pr > wprio) { wprio = pr; weapon = def.weapon; } } };
    defs.forEach(pick); p.buffs.forEach(pick);
    // SMART COMBOS (combos.js): weapons fuse, each mod's price is tuned per weapon, and only the biggest fire-rate cut applies
    const X = GAME.Combos, smart = !!(X && X.on());
    if (smart) weapon = X.resolve(p);
    const idle = smart ? null : idleInVolley(p, defs, weapon);
    let cut = 1;
    const add = (x, price) => {
      if (x.stats) for (const k in x.stats) if (k !== 'maxHp' && s[k] != null) s[k] += x.stats[k];
      if (x.mult) for (const k in x.mult) { if (m[k] == null) continue; const v = x.mult[k]; if (price && k === 'rate' && v < 1) cut = Math.min(cut, v); else m[k] *= v; }
    };
    const apply = (def, item) => {
      add(def, smart && item);
      if (def.tied) {
        if (smart) { const pen = X.penalty(def, weapon, p); if (pen.live) { add({ stats: def.tied.stats }); if (pen.rate < 1) cut = Math.min(cut, pen.rate); } }
        else if (Player.live(def, weapon, idle)) add(def.tied);
      }
      if (def.flags) def.flags.forEach((f) => flags.add(f));
    };
    defs.forEach((d) => apply(d, d !== p.innate));
    p.buffs.forEach((b) => apply(b, false));
    m.rate *= cut;
    for (const k in m) s[k] *= m[k];
    s.speed = A.clamp(s.speed, 0.45, 2.0); s.rate = A.clamp(s.rate, 0.6, 12); s.damage = Math.max(0.5, s.damage); s.range = A.clamp(s.range, 120, 900); s.shotSpeed = A.clamp(s.shotSpeed, 0.5, 2.4); s.size = A.clamp(s.size, 0.6, 2.6);
    p.stats = s; p.flags = flags; p.weapon = weapon;
    p.idleTied = defs.filter((d) => d.tied && !(smart ? X.penalty(d, weapon, p).live : Player.live(d, weapon, idle))); // for the HUD / tests
    p.flying = flags.has('flight');
  };

  Player.give = (id, o = {}) => {
    const p = G.player; const def = GAME.Items.defs[id];
    if (!p || !def) { console.warn('no item', id); return; }
    if (def.kind === 'active' || def.active) {
      const old = p.active, max = def.active ? def.active.max : 4;
      // a dropped active remembers its charge; new ones arrive full
      p.active = { id, charge: o.charge != null ? A.clamp(o.charge, 0, max) : max, max };
      if (old && o.pedestal) { o.pedestal.item = old.id; o.pedestal.itemCharge = old.charge; o.pedestal.swapT = G.t; }
    } else p.items.push(id);
    if (def.stats && def.stats.maxHp && !(p.rules && p.rules.noHearts)) { p.maxHp = A.clamp(p.maxHp + def.stats.maxHp, 0.5, 12); if (def.stats.maxHp > 0) p.hp = Math.min(p.maxHp, p.hp + def.stats.maxHp); else p.hp = Math.min(p.hp, p.maxHp); }
    if (def.familiar) Player.addFamiliar(def.familiar);
    Player.recalc();
    if (def.onPickup) def.onPickup(p, G);
    if (o.silent) return; // starting gear: no fanfare
    Player.hook('pickup', id);
    G.run && G.run.itemsTaken.push(id);
    // celebrate
    p.lock = 'pickup'; p.lockT = 1.05; p.st = 0; p.pickItem = def.art || 'item.' + id; p.vx *= 0.2; p.vy *= 0.2;
    GAME.sfx('item');
    if (GAME.UI) GAME.UI.banner(def.name || ART.byId[def.art] && ART.byId[def.art].name || id, def.effect || (ART.byId[def.art] && ART.byId[def.art].effect) || '');
  };

  /* ------------------------------------------------------------ familiars */
  Player.addFamiliar = (fid) => {
    const p = G.player; const def = GAME.Familiars.defs[fid];
    if (!def) return;
    const f = { id: fid, def, art: ART.byId[def.art || 'familiar.' + fid], x: p.x - 20, y: p.y + 10, vx: 0, vy: 0, anim: 'idle', st: 0, data: {}, idx: p.familiars.length, t: 0 };
    f.play = (s) => { if (f.anim !== s && f.art && f.art.states[s]) { f.anim = s; f.st = 0; } };
    if (def.init) def.init(f, G);
    p.familiars.push(f);
  };
  Player.updateFamiliars = (dt) => {
    const p = G.player; if (!p) return;
    for (const f of p.familiars) {
      f.t += dt; f.st += dt;
      if (f.def.update) f.def.update(f, dt, G);
      else { // default: trail behind the player in a conga line
        const lead = f.idx === 0 ? p : p.familiars[f.idx - 1];
        const dx = lead.x - f.x, dy = lead.y + 6 - f.y, d = Math.hypot(dx, dy);
        if (d > 34) { f.x += (dx / d) * (d - 34) * Math.min(1, 8 * dt); f.y += (dy / d) * (d - 34) * Math.min(1, 8 * dt); }
      }
    }
  };
  Player.drawFamiliars = true;
  Player.familiarSprites = (list, c) => {
    const p = G.player; if (!p) return;
    for (const f of p.familiars) list.push({ y: f.y, fn: () => {
      if (f.def.draw) return GAME.asPlayer ? GAME.asPlayer(p, () => f.def.draw(c, f, G)) : f.def.draw(c, f, G);
      if (!f.art) return;
      ART.draw(c, f.art, ART.makeState(f.art, f.anim, f.st, { dir: f.dir || 'down', time: f.t }), f.x, f.y - (f.z || 0), 1);
    } });
  };

  /* ------------------------------------------------------------ shooting */
  // default weapon: rifle volleys
  GAME.Weapons.define('gun', {
    priority: 0,
    update(p, dt, aim) {
      if (!aim || p.fireCd > 0) return;
      p.fireCd = 1 / p.stats.rate;
      Player.fireVolley(p, aim);
    },
  });

  Player.fireVolley = (p, aim, o = {}) => {
    const base = GAME.aimAng(p, aim); // exact on mobile.html's 360° aim
    // spawn at the rifle's real muzzle for the pose being drawn
    const body = p.anim === 'walk_shoot' || p.anim === 'walk' || p.anim === 'fly' ? p.body : aim;
    const m = ART.HERO && ART.HERO.muzzle ? ART.HERO.muzzle(body, aim, p.skin) : { x: MUZZLE[aim][0], y: MUZZLE[aim][1] - MUZZLE[aim][2] };
    const SZ = 20; // cruising height of player rounds
    const lift = p.flying ? 10 : 0; // the fly pose hovers 10u up
    let mz = [m.x, m.y + SZ, SZ + lift];
    const dm = p.drone && GAME.Characters && GAME.Characters.droneMuzzle(p, aim); // WIRE: Buddy fires instead
    if (dm) { mz = [dm.x - p.x, dm.y - p.y, dm.z]; p.drone.atkT = 0.2; }
    const volley = Object.assign({
      aim, angle: base, count: 1, spread: 0.16, parallel: 0, dmg: p.stats.damage, speed: 430 * p.stats.shotSpeed,
      range: p.stats.range, size: p.stats.size, kind: p.stats.damage >= 8 ? 'hero_big' : 'hero', flags: {}, status: null,
      x: p.x + mz[0], y: p.y + mz[1], z: mz[2],
    }, o);
    p.flags.forEach((f) => (volley.flags[f] = true));
    Player.hook('volley', volley);
    const smart = GAME.Combos && GAME.Combos.on();
    if (smart) GAME.Combos.volley(p, volley); // Tri + Quad = 5, Flak multiplies with them, order never matters
    // its shape, for mobile.html's aim line (src/mobile/aim.js): how many shots, how they fan out, how far
    p.volleyShape = { count: volley.count, spread: volley.spread, parallel: volley.parallel, off: volley.angle - base, range: volley.range, speed: volley.speed, size: volley.size, spectral: !!volley.flags.spectral };
    const shots = [];
    for (let i = 0; i < volley.count; i++) {
      const off = i - (volley.count - 1) / 2;
      const ang = volley.angle + off * volley.spread;
      const px = -Math.sin(base) * off * volley.parallel, py = Math.cos(base) * off * volley.parallel;
      const s = GAME.shoot(volley.x + px, volley.y + py, ang, volley.speed, {
        team: 'player', dmg: volley.dmg, r: 6 * volley.size, z: volley.z, range: volley.range, kind: volley.kind,
        flags: Object.assign({}, volley.flags), owner: p, life: 4, knock: 110 + volley.dmg * 8,
      });
      s.vi = i; s.vn = volley.count; s.vang = volley.angle; // which copy this is (Gyro Ring spreads them around the circle)
      applyFlags(s, p);
      Player.hook('shot', s);
      shots.push(s);
    }
    p.shotT0 = G.t;
    if (smart) GAME.Combos.heat(p, 1 / p.stats.rate);
    GAME.sfx('shoot');
    return shots;
  };

  // generic behaviors for flags (items just add the flag)
  function nearestEnemy(x, y, maxD = 1e9, except) {
    let best = null, bd = maxD;
    for (const e of G.room.enemies) { if (e.dead || e.hidden || e.intangible || !e.active || e === except) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  GAME.nearestEnemy = nearestEnemy;
  function applyFlags(s, p) {
    const F = s.flags, ups = [];
    const luck = p.stats.luck;
    s.status = {};
    if (F.freeze && Math.random() < 0.3 + luck * 0.05) s.status.freeze = 2.2;
    if (F.poison && Math.random() < 0.35 + luck * 0.05) s.status.poison = 3;
    if (F.burn && Math.random() < 0.35 + luck * 0.05) s.status.burn = 2.5;
    if (s.status.freeze) s.kind = 'hero_charged';
    if (F.homing) ups.push((s, dt) => {
      const e = nearestEnemy(s.x, s.y, 280); if (!e) return;
      const sp = Math.hypot(s.vx, s.vy); const want = Math.atan2(e.y - 10 - s.y, e.x - s.x); let cur = Math.atan2(s.vy, s.vx);
      let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      cur += A.clamp(d, -5 * dt, 5 * dt); s.vx = Math.cos(cur) * sp; s.vy = Math.sin(cur) * sp;
    });
    if (F.wave) { s.wave0 = Math.random() * 6; ups.push((s, dt) => { const sp = Math.hypot(s.vx, s.vy) || 1; const nx = -s.vy / sp, ny = s.vx / sp; const w = Math.cos(s.t * 14 + s.wave0) * 210 * dt; s.x += nx * w; s.y += ny * w; }); }
    if (ups.length) s.onUpdate = (s, dt) => ups.forEach((f) => f(s, dt));
    const hits = [];
    if (F.split) hits.push((s, e) => {
      if (GAME.Combos && GAME.Combos.on()) return GAME.Combos.split(p, s, e); // pellets inherit your mods, and fly outward off a Gyro orbit
      if (s.isSplit) return;
      const a = Math.atan2(s.vy, s.vx), sp = Math.hypot(s.vx, s.vy) * 0.8;
      [a + Math.PI / 2, a - Math.PI / 2].forEach((b) => { const c2 = GAME.shoot(s.x, s.y, b, sp, { team: 'player', dmg: s.dmg * 0.5, r: s.r * 0.7, z: s.z, range: 160, kind: 'hero', owner: p }); c2.isSplit = true; c2.hit.add(e); });
    });
    if (F.chain) hits.push((s, e) => {
      const n = nearestEnemy(e.x, e.y, 200, e); if (!n) return;
      GAME.damageEnemy(n, s.dmg * 0.5, {});
      const x1 = e.x, y1 = e.y - 16, x2 = n.x, y2 = n.y - 16, seed = Math.random() * 99;
      GAME.fxFn(0.22, (c, q) => ART.FX.lightning(c, x1, y1, x2, y2, G.t, seed + Math.floor(q * 3)));
    });
    if (F.explosive) s.onEnd = (s, why) => { if (why !== 'deflect') GAME.explode(s.x, s.y, { r: 58 * Math.max(1, s.r / 7), dmg: s.dmg * 1.2, playerDmg: 0, noBreak: false, scale: 0.7 }); };
    if (hits.length) s.onHit = (s, e) => hits.forEach((f) => f(s, e));
  }

  Player.applyFlags = applyFlags;

  /* ------------------------------------------------------------ update */
  Player.update = (dt) => {
    const p = G.player; if (!p) return;
    const I = GAME.Input;
    p.st += dt; p.inv = Math.max(0, p.inv - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.fireCd -= dt; p.lockT -= dt;
    p.buffs.forEach((b) => (b.t -= dt)); const before = p.buffs.length; p.buffs = p.buffs.filter((b) => b.t > 0); if (p.buffs.length !== before && GAME.UI) {}
    Player.recalc();
    if (p.dead) { p.deadT += dt; p.anim = 'death'; if (p.deadT > 2.6 && GAME.UI) GAME.UI.showDeath(); return; }
    const locked = p.lockT > 0 && p.lock;

    // movement — accelerate/decelerate like the genre (a little slidey)
    let [mx, my] = locked ? [0, 0] : I.move();
    const MAX = 215 * p.stats.speed, ACC = 2000 * Math.max(0.8, p.stats.speed), FR = 10;
    p.vx += mx * ACC * dt; p.vy += my * ACC * dt;
    const sp = Math.hypot(p.vx, p.vy); if (sp > MAX) { p.vx *= MAX / sp; p.vy *= MAX / sp; }
    if (!mx) p.vx -= p.vx * Math.min(1, FR * dt); if (!my) p.vy -= p.vy * Math.min(1, FR * dt);
    GAME.moveEntity(p, dt);
    const moving = (mx || my) && Math.hypot(p.vx, p.vy) > 30;
    if (mx || my) p.body = GAME.dirOf(mx, my);
    if (!p.isTwin) doors(p, mx, my);

    // aim + weapon
    const aim = locked ? null : I.aim();
    p.aim = aim;
    // 360° aim (mobile.html: GAME.Input.aimAngle): the exact angle rides along with the 4-way direction. It's
    // kept after you let go, so a charged shot that goes off on release still flies where you pointed.
    if (aim) { const a = I.aimAngle ? I.aimAngle() : null; p.aimAng = a; p.aimDir = a != null ? aim : null; }
    const w = GAME.Weapons.defs[p.weapon] || GAME.Weapons.defs.gun;
    if (w.update) w.update(p, dt, p.jamUntil > G.t ? null : aim, G); // overheated: trigger held, nothing comes out

    // grenade / active
    if (!locked && !p.isTwin && I.hit('e')) {
      const inf = GAME.infBombs();
      if (inf || p.grenades > 0) {
        if (!inf) p.grenades--;
        GAME.placeBomb(p.x, p.y + 4, inf && ART.CREW_FX ? { fusion: true, draw: (c, b) => ART.CREW_FX.fusionBomb(c, b.x, b.y - 4, b.t, b.fuse) } : {});
        p.lock = 'place_bomb'; p.lockT = 0.28; p.st = 0; GAME.sfx('step');
      }
      else GAME.sfx('deny');
    }
    if (!locked && I.hit(p.isTwin ? 'q' : ' ') && p.active) { // the second twin uses Q
      const def = GAME.Items.defs[p.active.id];
      // VESPER: souls pay for whatever charge is missing
      if (p.active.charge < p.active.max && p.rules && p.rules.soulPay && def && def.active) {
        const need = p.active.max - p.active.charge;
        if ((p.souls || 0) >= need) { p.souls -= need; p.active.charge = p.active.max; const x = p.x, y = p.y - 40; GAME.fxFn(0.45, (c, q) => ART.FX && ART.FX.sparkle(c, x, y, q, 5)); }
      }
      if (p.active.charge >= p.active.max && def && def.active) {
        if (def.active.use(p, G) !== false) { p.active.charge = 0; p.lock = 'use_item'; p.lockT = 0.5; p.st = 0; GAME.sfx('charge'); }
      } else GAME.sfx('deny');
    }
    Player.hook('update', dt);
    if (G.run) G.run.maxShields = Math.max(G.run.maxShields || 0, p.shields || 0);

    // animation state
    let want;
    if (locked) want = p.lock;
    else if (p.hurtT > 0.2) want = 'hurt';
    else if (p.flying) want = 'fly';
    else if (moving && aim) want = 'walk_shoot';
    else if (aim) want = 'shoot';
    else if (moving) want = 'walk';
    else want = p.hp <= 0.5 && p.shields <= 0 && p.maxHp > 0.5 ? 'low_hp' : 'idle';
    if (want !== p.anim) { const shooting = (s) => s === 'shoot' || s === 'walk_shoot'; if (!(shooting(want) && shooting(p.anim)) && !(want === 'walk' && p.anim === 'walk_shoot') && !(want === 'walk_shoot' && p.anim === 'walk')) p.st = 0; p.anim = want; }
    if (moving && Math.floor(p.st / 0.28) !== Math.floor((p.st - dt) / 0.28)) GAME.sfx('step');
  };

  function doors(p, mx, my) {
    const room = G.room; if (!room) return;
    const near = (side) => {
      const DP = GAME.DOOR_POS, dx = DP.top.x, dy = DP.left.y + 12; // (480, 300) in a 13x7 room
      if (side === 'top') return Math.abs(p.x - dx) < 30 && p.y < FL.y0 + 30 && my < -0.3;
      if (side === 'bottom') return Math.abs(p.x - dx) < 30 && p.y > FL.y1 - 8 && my > 0.3;
      if (side === 'left') return Math.abs(p.y - dy) < 30 && p.x < FL.x0 + 22 && mx < -0.3;
      if (side === 'right') return Math.abs(p.y - dy) < 30 && p.x > FL.x1 - 22 && mx > 0.3;
    };
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const d = room.doors[side]; if (!d || d.hidden || !near(side)) continue;
      if (d.locked) {
        const inf = GAME.infKeys();
        if ((inf || p.keys > 0) && room.cleared && (d.unlockT == null)) { if (!inf) p.keys--; d.unlockT = G.t; GAME.sfx('unlock'); GAME.after(0.6, () => { d.locked = false; }); }
        else if (!d.denyT || G.t - d.denyT > 1) { d.denyT = G.t; GAME.sfx('deny'); if (GAME.UI && GAME.UI.toast) GAME.UI.toast(p.keys > 0 ? 'CLEAR THE ROOM FIRST' : 'LOCKED · NEEDS A KEYCARD', 1.4); }
        continue;
      }
      if (GAME.doorOpen(room, side)) { GAME.goThroughDoor(side); return; }
    }
  }

  Player.onEnterRoom = (room, first) => {
    Player.hook('enterRoom', room, first); const p = G.player; p.familiars.forEach((f, i) => { f.x = p.x - 16 - i * 8; f.y = p.y + 10; });
    const tw = p.twin; // ROOK & RAZE: the second twin steps in beside the first
    if (tw) {
      tw.x = A.clamp(p.x + (p.x > 800 ? -30 : 30), FL.x0 + 14, FL.x1 - 14); tw.y = p.y; tw.vx = tw.vy = 0;
      GAME.asPlayer(tw, () => { Player.hook('enterRoom', room, first); tw.familiars.forEach((f, i) => { f.x = tw.x + 16 + i * 8; f.y = tw.y + 10; }); });
    }
  };
  Player.onRoomClear = (room) => {
    const p = G.player;
    if (p.active && p.active.charge < p.active.max) { p.active.charge = Math.min(p.active.max, p.active.charge + (room.type === 'boss' ? 2 : 1)); if (p.active.charge >= p.active.max) GAME.sfx('charge'); }
    Player.hook('roomClear', room);
    // bank lifetime stats as you go; announce characters unlocked mid-run
    if (GAME.Save) { const nu = GAME.Save.commit(); if (nu.length && GAME.UI && GAME.UI.unlocked) GAME.UI.unlocked(nu); }
  };

  Player.die = () => {
    const p = G.player; if (p.dead) return;
    p.dead = true; p.deadT = 0; p.anim = 'death'; p.st = 0; p.vx = p.vy = 0;
    const other = p.twin || p.main; if (other) { other.lock = 'sad'; other.lockT = 99; other.inv = 99; other.vx = other.vy = 0; } // twins: lose one, lose both
    GAME.shake(0.8); GAME.hitstop(0.2);
    G.run.deathBy = p.lastHitBy;
  };

  /* ------------------------------------------------------------ draw */
  const hero = () => ART.byId['hero.ranger'];
  Player.draw = (c) => {
    const p = G.player; const a = hero(); if (!a) return;
    const W = GAME.Weapons.defs[p.weapon];
    if (W && W.drawUnder) W.drawUnder(c, p, G);
    const blink = p.inv > 0 && !p.dead && p.hurtT <= 0.2 && Math.floor(p.inv * 14) % 2 === 0;
    if (blink) c.globalAlpha = 0.4;
    let st = p.anim; let t = p.st;
    if (st === 'death') t = p.deadT;
    const sw = p.wdata.maul && p.wdata.maul.swing; // HOLLOW's maul swing pose
    const s = ART.makeState(a, st, t, { dir: p.body, aim: p.aim || undefined, skin: p.skin, time: G.t, item: p.pickItem, shotT: p.shotT0 != null ? G.t - p.shotT0 : undefined, swing: sw ? { p: sw.t / 0.3, side: sw.side, ang: sw.ang } : null });
    if (st === 'shoot') { s.dir = p.aim; s.bodyDir = p.aim === 'up' ? 'up' : p.aim === 'down' ? 'down' : p.aim; }
    if (st === 'shoot' && W && W.holdAnim) s.shotT = W.holdAnim(p);
    ART.draw(c, a, s, p.x, p.y, 1);
    c.globalAlpha = 1;
    if (p.shieldBubble && p.inv > 0 && ART.FX) ART.FX.shield(c, p.x, p.y - 30, 34, G.t, 'idle', 0);
  };
  Player.drawOver = (c) => {
    const p = G.player; const W = GAME.Weapons.defs[p.weapon];
    if (W && W.draw) W.draw(c, p, G);
    if (!p.dead) Player.hook('draw', c);
  };
})();
