/* =====================================================================
   FLOORS — run setup, floor generation (room map), room layouts,
   special rooms (treasure / shop / boss / secret), pedestals, exits.

   GAME.Floor.newRun({seed, skin, plan})   start a fresh run on floor 1
                                     (plan: five theme ids to force, e.g. for tests)
   GAME.Floor.enterFloor(n)          generate + enter floor n (1..5)
   GAME.Floor.spawnItemPedestal(x, y, pool, o)   adds a pedestal prop with an item
   GAME.Floor.onBossDefeated(room)   reward + hatch (or extraction beam on floor 5)
   GAME.Floor.teleportRandom()       jump to a random visited room
   GAME.Floor.mapRooms()             minimap data for the HUD
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL;
  /* ------------------------------------------------------------ the run: five floors
     1     Hangar Deck                          the Gorger or the Hive Matriarch
     2     Mining Shafts or Reactor Core        the Segmentor / Warden W7
     3, 4  two of Slag Foundry / Cryo Vault /   the Crucible / Rimemaw / Harrower
           Spore Garden (never the same twice)  (floor 4's is ELITE: next_bosses.js)
     5     The Hive                             the Hive Queen
     The new chapters (ART.NEXT.LAYOUTS) are dressed by GAME.NEXT.dressRoom: their
     tiles, traps and ice. Their guardians fight in the arena maps from ART.NEXT.MAPS. */
  const CHAPTERS = {
    hangar: { name: 'Hangar Deck', bosses: ['gorger', 'hive_matriarch'] },
    mines: { name: 'Mining Shafts', bosses: ['segmentor'] },
    reactor: { name: 'Reactor Core', bosses: ['warden'] },
    foundry: { name: 'The Slag Foundry', bosses: ['crucible'], arena: 'crucible_arena' },
    cryo: { name: 'The Cryo Vault', bosses: ['rimemaw'], arena: 'rimemaw_arena' },
    overgrowth: { name: 'The Spore Garden', bosses: ['harrower'], arena: 'harrower_arena' },
    hive: { name: 'The Hive', bosses: ['hive_queen'], arena: 'queen_throne' },
  };
  const PLAN = [['hangar'], ['mines', 'reactor'], ['foundry', 'cryo', 'overgrowth'], ['foundry', 'cryo', 'overgrowth'], ['hive']];
  const LAST = PLAN.length;
  const THEMES = Object.keys(CHAPTERS);
  const FLOOR_NAMES = THEMES.map((t) => CHAPTERS[t].name);
  // this run's theme per floor; a forced plan (tests) wins where it names a valid option
  function rollPlan(rng, forced) {
    const out = [];
    PLAN.forEach((opts, i) => {
      const f = forced && forced[i];
      out.push(f && opts.includes(f) ? f : rng.pick(opts.filter((t) => !out.includes(t))));
    });
    return out;
  }
  const NX = () => GAME.NEXT, KX = () => ART.NEXT;
  const isNext = (theme) => !!(KX() && KX().LAYOUTS && KX().LAYOUTS[theme] && NX() && NX().dressRoom);
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };

  /* ------------------------------------------------------------ layouts
     13x7. . empty · c crate · h heavy crate · m metal · r rubble · e egg
     v vent · x canister · b barrel · p pit · s spikes(cycle) · S spikes(up) · g grate */
  const LAYOUTS = [
    ['.............', '.............', '.............', '.............', '.............', '.............', '.............'],
    ['.............', '.cc.......cc.', '.c.........c.', '.............', '.c.........c.', '.cc.......cc.', '.............'],
    ['.............', '.............', '.....c.c.....', '....ccxcc....', '.....c.c.....', '.............', '.............'],
    ['.............', '..p.......p..', '..p.......p..', '.............', '..p.......p..', '..p.......p..', '.............'],
    ['.............', '.............', '.ppppp.ppppp.', '.............', '.ppppp.ppppp.', '.............', '.............'],
    ['.............', '...e.....e...', '.............', '......e......', '.............', '...e.....e...', '.............'],
    ['v...........v', '.............', '.............', '.............', '.............', '.............', 'v...........v'],
    ['.............', '.r.r.....r.r.', '.............', '..r.r...r.r..', '.............', '.r.r.....r.r.', '.............'],
    ['.............', '.............', '...s.....s...', '...s.....s...', '...s.....s...', '.............', '.............'],
    ['.............', '.m.........m.', '...m.....m...', '.............', '...m.....m...', '.m.........m.', '.............'],
    ['.............', '..b.b...b.b..', '.............', '.....xxx.....', '.............', '..b.b...b.b..', '.............'],
    ['.............', '.............', '..g.g...g.g..', '.............', '..g.g...g.g..', '.............', '.............'],
    ['.............', '.............', '.....ppp.....', '....ppppp....', '.....ppp.....', '.............', '.............'],
    ['ccccc...ccccc', 'ccccc...ccccc', '.............', '.............', '.............', 'ccccc...ccccc', 'ccccc...ccccc'],
    ['.............', '.c.........e.', '..c.......e..', '.............', '..e.......c..', '.e.........c.', '.............'],
    ['.............', '.............', '...h.....h...', '.............', '...h.....h...', '.............', '.............'],
    ['.............', '..v.......v..', '.............', '....s...s....', '.............', '..v.......v..', '.............'],
    ['.............', '..r.r.r.r.r..', '.............', '..r.r...r.r..', '.............', '..r.r.r.r.r..', '.............'],
    ['mm.........mm', 'm...........m', '.............', '.............', '.............', 'm...........m', 'mm.........mm'],
    ['.............', '....c...c....', '...c.....c...', '.............', '...c.....c...', '....c...c....', '.............'],
    ['.............', '.pp.......pp.', '.pp...e...pp.', '.............', '.pp.......pp.', '.pp.......pp.', '.............'],
    ['.............', '.....eee.....', '.....e.e.....', '.............', '.....e.e.....', '.....eee.....', '.............'],
    ['..x.......x..', '.............', '..c.ccccc.c..', '.............', '..c.ccccc.c..', '.............', '..x.......x..'],
    ['.............', '.g.........g.', '..ss.....ss..', '.............', '..ss.....ss..', '.g.........g.', '.............'],
  ];
  const CH = { c: 'crate', h: 'heavy', m: 'metal', r: 'rubble', e: 'egg', v: 'vent', x: 'canister', b: 'barrel', p: 'pit', s: 'spikes', S: 'spikes', g: 'grate' };
  const DOOR_CLEAR = [[6, 0], [6, 1], [0, 3], [1, 3], [12, 3], [11, 3], [6, 6], [6, 5]];

  function applyLayout(room, rows, rng, theme) {
    for (let ty = 0; ty < 7; ty++) for (let tx = 0; tx < 13; tx++) {
      let ch = rows[ty][tx];
      if (ch === '.') continue;
      if (DOOR_CLEAR.some(([x, y]) => x === tx && y === ty)) continue;
      // theme flavor
      if (theme === 'hive' && (ch === 'c' || ch === 'r') && rng() < 0.6) ch = 'e';
      if (theme === 'mines' && ch === 'c' && rng() < 0.55) ch = 'r';
      if (theme === 'reactor' && ch === 'c' && rng() < 0.15) ch = 'v';
      if (theme === 'hangar' && ch === 'e' && rng() < 0.5) ch = 'c';
      const type = CH[ch];
      const def = GAME.TILES[type];
      room.grid[ty][tx] = { type, hp: def.hp || 1, variant: type === 'barrel' ? (rng() < 0.3 ? 1 : 0) : 0, v2: def.states ? rng.int(0, def.states.length - 1) : 0, mode: ch === 'S' ? 'up' : type === 'spikes' ? 'cycle' : undefined, phase: rng() * 2.4, state: type === 'vent' ? 'lit' : undefined };
    }
    // join adjacent pits so they render as one breach
    for (let ty = 0; ty < 7; ty++) for (let tx = 0; tx < 13; tx++) {
      const c = room.grid[ty][tx]; if (!c || c.type !== 'pit') continue;
      const isPit = (x, y) => room.grid[y] && room.grid[y][x] && room.grid[y][x].type === 'pit';
      c.join = { l: isPit(tx - 1, ty), r: isPit(tx + 1, ty), u: isPit(tx, ty - 1), d: isPit(tx, ty + 1) };
    }
  }

  /* ------------------------------------------------------------ map gen */
  function genMap(n, rng, opts = {}) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const cells = new Map(); const key = (x, y) => x + ',' + y;
      const start = [4, 4]; cells.set(key(...start), { gx: 4, gy: 4 });
      const queue = [start];
      const nbrCount = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => cells.has(key(x + dx, y + dy))).length;
      while (queue.length && cells.size < n) {
        const [x, y] = queue.shift();
        for (const [dx, dy] of rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]])) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx > 8 || ny > 7 || cells.has(key(nx, ny))) continue;
          if (nbrCount(nx, ny) > 1 || cells.size >= n || rng() < 0.5) continue;
          cells.set(key(nx, ny), { gx: nx, gy: ny }); queue.push([nx, ny]);
        }
        if (!queue.length && cells.size < n) queue.push([...cells.values()].map((c) => [c.gx, c.gy])[rng.int(0, cells.size - 1)]);
      }
      if (cells.size < n) continue;
      const list = [...cells.values()];
      const dead = list.filter((c) => !(c.gx === 4 && c.gy === 4) && nbrCount(c.gx, c.gy) === 1);
      if (dead.length < 3) continue;
      // distances from start
      const dist = new Map([[key(4, 4), 0]]); const q = [[4, 4]];
      while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(x + dx, y + dy); if (cells.has(k) && !dist.has(k)) { dist.set(k, dist.get(key(x, y)) + 1); q.push([x + dx, y + dy]); } } }
      dead.sort((a, b) => dist.get(key(b.gx, b.gy)) - dist.get(key(a.gx, a.gy)));
      // the final boss fills the top of her room, so her room must not be entered
      // through its top wall (that door is right behind her): the boss room is the
      // farthest dead end whose only neighbour is not directly above it
      const boss = opts.bossNotFromTop ? dead.find((c) => !cells.has(key(c.gx, c.gy - 1))) : dead[0];
      if (!boss || dist.get(key(boss.gx, boss.gy)) < 3) continue;
      const rest = rng.shuffle(dead.filter((c) => c !== boss));
      boss.type = 'boss'; rest[0].type = 'treasure'; rest[1].type = 'shop';
      if (rest[2] && rng() < 0.5) rest[2].type = 'treasure2';
      cells.get(key(4, 4)).type = 'start';
      list.forEach((c) => (c.type = c.type || 'normal'));
      // floor 1: the start room always has a door straight into the item room.
      // It IS the floor's item room (the far one becomes a normal room), so a
      // one-item floor still puts that item next to the start.
      if (opts.itemNextToStart) {
        const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const nbs = DIRS.map(([dx, dy]) => cells.get(key(4 + dx, 4 + dy))).filter(Boolean);
        if (!nbs.some((c) => c.type === 'treasure' || c.type === 'treasure2')) {
          const tr = list.find((c) => c.type === 'treasure');
          const spot = rng.shuffle(DIRS.map(([dx, dy]) => [4 + dx, 4 + dy])).find(([x, y]) => x >= 0 && y >= 0 && x <= 8 && y <= 7 && !cells.has(key(x, y)) && nbrCount(x, y) === 1);
          const deadNb = nbs.find((c) => c.type === 'normal' && nbrCount(c.gx, c.gy) === 1);
          if (spot) cells.set(key(spot[0], spot[1]), { gx: spot[0], gy: spot[1], type: 'treasure' });
          else if (deadNb) deadNb.type = 'treasure';
          else continue; // no room for it: try another layout
          if (tr) tr.type = 'normal';
        }
      }
      // secret room: empty cell touching >= 2 normal rooms, not touching the boss
      let secret = null, bestN = 1;
      for (let y = 0; y <= 7; y++) for (let x = 0; x <= 8; x++) {
        if (cells.has(key(x, y))) continue;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => cells.get(key(x + dx, y + dy))).filter(Boolean);
        if (nb.some((c) => c.type === 'boss')) continue;
        const nn = nb.filter((c) => c.type === 'normal' || c.type === 'start').length;
        if (nn > bestN || (nn === bestN && secret && rng() < 0.3)) { bestN = nn; secret = { gx: x, gy: y, type: 'secret' }; }
      }
      if (secret && bestN >= 2) cells.set(key(secret.gx, secret.gy), secret);
      return { cells, key };
    }
    throw new Error('map gen failed');
  }

  /* ------------------------------------------------------------ props */
  const pedArt = () => ART.byId['prop.item_pedestal'];
  const shopArt = () => ART.byId['prop.shop_pedestal'];
  function itemArtOf(id) { const d = GAME.Items.defs[id]; return ART.byId[(d && d.art) || 'item.' + id]; }
  function pedestal(x, y, item, o = {}) {
    return {
      kind: 'pedestal', x, y, item, price: o.price || 0, pickup: o.pickup || null, shop: !!o.shop, t: Math.random() * 3, swapT: null,
      update(pr, dt) {
        pr.t += dt;
        if (!pr.foot) {
          const b = GAME.bounds(pr.shop ? 'prop.shop_pedestal' : 'prop.item_pedestal', 'idle');
          pr.foot = b ? [pr.x + b.x0 + 2, pr.y + b.y0 + 4, pr.x + b.x1 - 2, pr.y + b.y1 - 1] : [pr.x - 20, pr.y - 26, pr.x + 20, pr.y];
        }
        const p = G.player; if (!p || p.dead) return;
        // the plinth is solid (core collides with pr.foot); touching it takes the item
        const [hw, fd] = GAME.footOf(p), f = pr.foot, m = 7;
        const touching = p.x + hw > f[0] - m && p.x - hw < f[2] + m && p.y + 1 > f[1] - m && p.y - fd < f[3] + m;
        if (!touching || p.lockT > 0) return;
        if (pr.swapT != null && G.t - pr.swapT < 1.2) return;
        if (!pr.item && !pr.pickup) return;
        const cost = Math.round(pr.price * (G.run.shopDiscount || 1));
        if (cost) { if (p.credits < cost) { if (!pr.denyT || G.t - pr.denyT > 1) { pr.denyT = G.t; GAME.sfx('deny'); } return; } }
        if (pr.pickup) {
          const def = GAME.Pickups.defs[pr.pickup];
          if (!def || def.collect({ x: pr.x, y: pr.y, variant: pr.variant || 0, data: {} }, p, G) === false) { if (!pr.denyT || G.t - pr.denyT > 1) { pr.denyT = G.t; GAME.sfx('deny'); } return; }
          p.credits -= cost; G.run.spent = (G.run.spent || 0) + cost; GAME.sfx('coin'); pr.pickup = null; pr.gone = true; return;
        }
        p.credits -= cost; if (cost) { G.run.spent = (G.run.spent || 0) + cost; GAME.sfx('coin'); }
        const id = pr.item, charge = pr.itemCharge; pr.item = null; pr.itemCharge = null; pr.price = 0;
        GAME.Player.give(id, { pedestal: pr, charge });
        if (pr.shop && !pr.item) pr.gone = true;
      },
      draw(c, pr) {
        if (pr.gone) return;
        const a = pr.shop ? shopArt() : pedArt();
        const has = pr.item || pr.pickup;
        const cost = Math.round(pr.price * (G.run.shopDiscount || 1));
        if (a) ART.draw(c, a, ART.makeState(a, pr.shop ? 'idle' : has ? 'idle' : 'empty', pr.t, { price: cost }), pr.x, pr.y, 1);
        const iy = pr.y + (pr.shop ? ART.ROOMS.SHOP_ITEM_Y : ART.ROOMS.PEDESTAL_ITEM_Y) + Math.sin(pr.t * 2.4) * 2.5;
        if (pr.item) { const ia = itemArtOf(pr.item); if (ia) ART.draw(c, ia, ART.makeState(ia, 'idle', pr.t), pr.x, iy, pr.shop ? 0.62 : 0.78); }
        if (pr.pickup) { const pa = ART.byId['pickup.' + pr.pickup]; if (pa) ART.draw(c, pa, ART.makeState(pa, 'idle', pr.t, { variant: pr.variant || 0 }), pr.x, iy + 6, 1.1); }
        if (pr.shop && has && cost) D.label(c, cost + '¢', pr.x, pr.y + 14, 12, G.player && G.player.credits >= cost ? P.cream.l : P.alarm.l);
      },
    };
  }
  GAME.Floor = {};
  GAME.Floor.spawnItemPedestal = (x, y, pool = 'treasure', o = {}) => {
    const id = rollItem(pool);
    const pr = pedestal(x, y, id, o);
    G.room.props.push(pr);
    GAME.fxFn(0.6, (c, p) => ART.FX && ART.FX.poof(c, x, y - 10, p, 1.2, 3));
    return pr;
  };
  function rollItem(pool) {
    const P_ = GAME.ItemPools;
    const r = G.run.lootRng;
    if (P_ && P_.roll) { const id = P_.roll(pool, r, G.run.seen || []); if (id) { (G.run.seen = G.run.seen || []).push(id); return id; } }
    const all = Object.keys(GAME.Items.defs).filter((id) => !(G.run.seen || []).includes(id) && !G.player.items.includes(id));
    const id = all.length ? r.pick(all) : Object.keys(GAME.Items.defs)[0];
    (G.run.seen = G.run.seen || []).push(id);
    return id;
  }
  const priceOf = (id) => (GAME.ItemPrice ? (GAME.ItemPrice.base ? GAME.ItemPrice.base(id) : GAME.ItemPrice(id)) : 15);

  function hatchProp(final) {
    const art = ART.byId[final ? 'prop.beam_portal' : 'prop.hatch'];
    return {
      kind: 'exit', x: 480, y: 330, t0: G.t, flat: !final, update(pr, dt) {
        const p = G.player; if (!p || p.dead || G.mode !== 'play') return;
        const open = final || G.t - pr.t0 > 0.9;
        if (open && Math.hypot(p.x - pr.x, p.y - pr.y) < (final ? 26 : 24) && p.lockT <= 0) {
          p.lock = final ? 'teleport_out' : 'fall'; p.lockT = 2; p.st = 0; p.vx = p.vy = 0; p.x = pr.x; p.y = pr.y;
          GAME.sfx(final ? 'item' : 'door');
          GAME.after(final ? 0.9 : 1.0, () => { if (GAME.UI) final ? GAME.UI.showVictory() : GAME.UI.floorTransition(G.run.floorNum + 1); });
        }
      },
      draw(c, pr) {
        if (!art) return;
        const t = G.t - pr.t0;
        const st = final ? 'idle' : t < 0.9 ? 'opening' : 'open';
        ART.draw(c, art, ART.makeState(art, st, final ? G.t : t < 0.9 ? t : G.t), pr.x, pr.y, 1);
      },
    };
  }

  /* ------------------------------------------------------------ build rooms */
  function buildFloor(n, rng) {
    const theme = (G.run.plan && G.run.plan[n - 1]) || PLAN[Math.min(n, LAST) - 1][0];
    const next = isNext(theme);
    const size = Math.min(18, 7 + n * 2 + rng.int(0, 2));
    // floors 3+: the guardians are big and stand near the top of their room, so the
    // boss room is never entered through its top wall
    const { cells, key } = genMap(size, rng, { itemNextToStart: n === 1, bossNotFromTop: n >= 3 });
    const rooms = new Map();
    let i = 0;
    for (const c of cells.values()) {
      const type = c.type === 'treasure2' ? 'treasure' : c.type;
      const room = GAME.makeRoom({ id: `f${n}r${i++}`, gx: c.gx, gy: c.gy, type, theme, seed: rng.int(1, 9999) });
      rooms.set(key(c.gx, c.gy), room);
    }
    // doors
    for (const room of rooms.values()) {
      for (const [side, [dx, dy]] of Object.entries(SIDES)) {
        const nb = rooms.get(key(room.gx + dx, room.gy + dy));
        if (!nb) continue;
        if (room.type === 'secret' || nb.type === 'secret') {
          if (room.type === 'boss' || nb.type === 'boss') continue;
          room.doors[side] = { type: 'normal', to: nb, secret: true, hidden: nb.type === 'secret' };
          continue;
        }
        const special = [room.type, nb.type].find((t) => t === 'boss' || t === 'treasure' || t === 'shop');
        const type = special === 'boss' ? 'boss' : special === 'treasure' ? 'treasure' : special === 'shop' ? 'shop' : 'normal';
        const locked = nb.type === 'shop' || (nb.type === 'treasure' && n >= 2);
        room.doors[side] = { type, to: nb, locked };
      }
    }
    // contents
    const POOL = next ? KX().LAYOUTS[theme] : LAYOUTS;
    const layouts = rng.shuffle(POOL.map((l, j) => j).filter((j) => next || j > 0));
    let li = 0;
    const dress = (room, rows, o = {}) => NX().dressRoom(room, rows, Object.assign({ keep: DOOR_CLEAR }, o));
    for (const room of rooms.values()) {
      if (room.type === 'normal') {
        const rows = POOL[layouts[li++ % layouts.length]];
        if (next) dress(room, rows); else applyLayout(room, rows, rng, theme);
        populate(room, theme, n, rng);
      } else if (room.type === 'start') {
        if (n === 1) room.paint = paintTutorial;
      } else if (room.type === 'treasure') {
        room.onFirstEnter = (r) => { r.props.push(pedestal(480, 290, rollItem('treasure'))); };
        if (next) { const X = KX().PILLAR[theme]; dress(room, ['.............', `.${X}.........${X}.`, '.............', '.............', '.............', `.${X}.........${X}.`, '.............']); }
        else applyLayout(room, ['.............', '.m.........m.', '.............', '.............', '.............', '.m.........m.', '.............'], rng, theme);
      } else if (room.type === 'shop') {
        room.onFirstEnter = (r) => {
          const xs = [288, 416, 544, 672];
          const items = [rollItem('shop'), rollItem('shop')];
          const goods = rng.shuffle(['health', 'grenade', 'keycard', 'shield', 'grenade_pair', 'battery'].filter((g) => !GAME.unneeded(g))).slice(0, 2);
          const priceP = { health: 3, grenade: 5, keycard: 5, shield: 5, grenade_pair: 8, battery: 6 };
          r.props.push(pedestal(xs[0], 270, items[0], { shop: true, price: priceOf(items[0]) }));
          r.props.push(pedestal(xs[1], 270, null, { shop: true, pickup: goods[0], price: priceP[goods[0]] }));
          r.props.push(pedestal(xs[2], 270, null, { shop: true, pickup: goods[1], price: priceP[goods[1]] }));
          r.props.push(pedestal(xs[3], 270, items[1], { shop: true, price: priceOf(items[1]) }));
        };
      } else if (room.type === 'secret') {
        room.onFirstEnter = (r) => {
          if (rng() < 0.45) r.props.push(pedestal(480, 290, rollItem('secret')));
          else { for (let k = 0; k < 5; k++) GAME.spawnPickup(rng() < 0.3 ? 'credit_5' : 'credit_1', 420 + k * 30, 300, { noBounce: true }); GAME.spawnPickup(rng() < 0.5 ? 'chest_gold' : 'chest_locked', 480, 380, { noBounce: true }); }
        };
        room.cleared = true;
      } else if (room.type === 'boss') {
        const ch = CHAPTERS[theme] || {};
        const bossType = ch.bosses && ch.bosses.length ? rng.pick(ch.bosses) : null;
        const arena = ch.arena && KX() && KX().MAPS[ch.arena];
        if (arena && NX() && NX().dressRoom) dress(room, arena.rows, { kind: 'boss', map: ch.arena });
        room.bossType = bossType;
        if (bossType && GAME.Enemies.defs[bossType]) {
          room.onFirstEnter = (r) => { if (GAME.spawnBoss) GAME.spawnBoss(bossType, r); else r.spawns.push({ type: bossType, x: 480, y: 240 }); };
        }
      }
      if (room.type !== 'normal' && room.type !== 'boss') room.cleared = room.type === 'start' || room.type === 'treasure' || room.type === 'shop' || room.type === 'secret';
    }
    const start = rooms.get(key(4, 4));
    return { n, theme, name: (CHAPTERS[theme] || {}).name || theme, rooms, start, key };
  }

  function populate(room, theme, n, rng) {
    let set = GAME.Encounters && GAME.Encounters.pick ? GAME.Encounters.pick(theme, n, rng) : null;
    if (!set || !set.length) {
      const avail = Object.keys(GAME.Enemies.defs).filter((k) => !GAME.Enemies.defs[k].boss);
      if (!avail.length) return;
      set = []; for (let i = 0; i < 2 + n; i++) set.push(rng.pick(avail));
    }
    // never spawn on a trap or a belt (the new chapters' hazard props)
    const trap = new Set(room.props.filter((pr) => pr.kind && pr.kind !== 'hz' && pr.kind !== 'beltLatch' && pr.kind !== 'pedestal').map((pr) => { const t = GAME.tileAt(pr.x, pr.y - 20); return t.tx + ',' + t.ty; }));
    const free = rng.shuffle(GAME.freeTiles({ room }).filter((f) => f.tx > 1 && f.tx < 11 && !trap.has(f.tx + ',' + f.ty)));
    set.forEach((type, i) => {
      if (!GAME.Enemies.defs[type]) return;
      const f = free[i % Math.max(1, free.length)]; if (!f) return;
      room.spawns.push({ type, x: f.x + rng.int(-8, 8), y: f.y, champion: rng() < 0.03 + n * 0.03 });
    });
    if (!room.spawns.length) room.cleared = true;
  }

  function paintTutorial(c) {
    const hint = (x, y, keys, label) => {
      c.save(); c.globalAlpha = 0.55;
      c.font = `800 ${D.fs(13, c)}px ui-rounded, system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; // D.fs: bigger on phones
      // single keys keep the original 28u caps
      const ws = keys.map((k) => (k.length > 1 ? Math.max(28, c.measureText(k).width + 18) : 28)), tot = ws.reduce((a, w) => a + w, 0) + 6 * (keys.length - 1);
      let kx = x - tot / 2;
      keys.forEach((k, i) => {
        const w = ws[i];
        c.beginPath(); D.rr(c, kx, y - 14, w, 28, 6); c.fillStyle = 'rgba(242,220,178,0.08)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(242,220,178,0.55)'; c.stroke();
        c.fillStyle = 'rgba(242,220,178,0.8)'; c.fillText(k, kx + w / 2, y + 1);
        kx += w + 6;
      });
      c.font = `700 ${D.fs(11, c)}px ui-rounded, system-ui`; c.fillStyle = 'rgba(242,220,178,0.6)'; c.fillText(label, x, y + 30);
      c.restore();
    };
    if (GAME.UI && GAME.UI.touch) { // phone / Duo layouts: the on-screen control, then the controller button
      hint(250, 200, ['LEFT THUMB', 'L-STICK'], 'MOVE');
      hint(710, 200, ['FIRE PAD', 'R-STICK'], 'SHOOT');
      hint(250, 400, ['GRENADE', 'RB'], 'GRENADE');
      hint(710, 400, ['ITEM', 'LB'], 'ACTIVE ITEM');
      return;
    }
    hint(250, 200, ['W', 'A', 'S', 'D'], 'MOVE');
    hint(710, 200, ['↑', '←', '↓', '→'], 'SHOOT');
    hint(250, 400, ['E'], 'GRENADE');
    hint(710, 400, ['SPACE'].map(() => '␣'), 'ACTIVE ITEM');
  }

  /* ------------------------------------------------------------ run flow */
  GAME.Floor.newRun = (o = {}) => {
    const seed = o.seed || ((Math.random() * 1e9) | 0);
    G.run = { seed, floorNum: 0, kills: 0, hits: 0, time: 0, itemsTaken: [], lootRng: GAME.RNG(seed ^ 0x5bd1e995), deathBy: null, mapRevealed: false, shopDiscount: 1, seen: [] };
    // which chapter each floor is this run (floor 2: mines or reactor; 3 and 4: two different new chapters)
    G.run.plan = rollPlan(GAME.RNG((seed ^ 0x2f6b1d3) >>> 0), o.plan);
    G.run.lastFloor = LAST;
    const who = o.skin || G.settings.skin || 'ranger';
    G.player = GAME.Player.create(who);
    const p = G.player;
    p.hp = 3; p.maxHp = 3; p.shields = 0; p.credits = 0; p.grenades = 1; p.keys = 1;
    if (GAME.Characters) GAME.Characters.apply(p, GAME.Characters.defs[who] ? who : 'ranger', seed);
    GAME.Floor.enterFloor(1);
  };
  GAME.Floor.enterFloor = (n) => {
    const rng = GAME.RNG((G.run.seed + n * 7919) >>> 0);
    G.run.floorNum = n;
    const floor = buildFloor(n, rng);
    G.run.floor = floor;
    GAME.clearFloorCache();
    const p = G.player;
    p.x = 480; p.y = 320; p.vx = p.vy = 0;
    G.mode = 'play';
    GAME.enterRoom(floor.start);
    p.lock = 'teleport_in'; p.lockT = 0.9; p.st = 0; p.inv = 1;
    if (p.twin) { const tw = p.twin; tw.lock = 'teleport_in'; tw.lockT = 0.9; tw.st = 0; tw.inv = 1; }
    GAME.sfx('item');
  };
  GAME.Floor.onBossDefeated = (room) => {
    const final = G.run.floorNum >= LAST;
    GAME.after(1.6, () => {
      if (G.room !== room) return;
      // the last boss ends the run: no item or pickup, just the way out
      if (!final) {
        GAME.Floor.spawnItemPedestal(480, 200, 'boss');
        GAME.spawnPickup(G.run.lootRng() < 0.5 ? 'health' : 'shield', 400, 330);
      }
      room.props.push(hatchProp(final));
      if (final) GAME.sfx('clear');
    }, room);
  };
  GAME.Floor.teleportRandom = () => {
    const rooms = [...G.run.floor.rooms.values()].filter((r) => r.visited && r !== G.room && r.type !== 'boss');
    if (!rooms.length) return false;
    const r = rooms[Math.floor(Math.random() * rooms.length)];
    G.player.x = 480; G.player.y = 330;
    GAME.enterRoom(r);
    G.player.lock = 'teleport_in'; G.player.lockT = 0.9; G.player.st = 0;
    return true;
  };
  GAME.Floor.mapRooms = () => {
    const f = G.run && G.run.floor; if (!f) return [];
    const out = [];
    for (const r of f.rooms.values()) {
      const adjVisited = Object.values(r.doors).some((d) => d.to && d.to.visited && !d.hidden);
      const revealed = G.run.mapRevealed || (G.run.floor && G.run.floor.revealed) || G.run.mapRevealedFloor === G.run.floorNum;
      // the Scanner Visor (G.run.mapRevealed) sees secret rooms too; the Eye Shard doesn't
      const known = r.visited || (revealed && (r.type !== 'secret' || G.run.mapRevealed)) || (adjVisited && r.type !== 'secret');
      if (!known) continue;
      const icon = { boss: 'boss', treasure: 'treasure', shop: 'shop', secret: 'secret' }[r.type];
      out.push({ x: r.gx, y: r.gy, state: r === G.room ? 'current' : r.visited ? 'visited' : 'unvisited', icon });
    }
    return out;
  };
  GAME.Floor.LAYOUTS = LAYOUTS;
  GAME.Floor.NAMES = FLOOR_NAMES;
  GAME.Floor.THEMES = THEMES;
  GAME.Floor.CHAPTERS = CHAPTERS;
  GAME.Floor.PLAN = PLAN;
})();
