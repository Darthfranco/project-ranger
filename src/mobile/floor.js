/* =====================================================================
   FLOORS (MOBILE) — mobile.html's version of game/floor.js: the same run
   flow, map generation, shops, pedestals and exits, but every room is a
   new map built for a camera that follows you (src/mobile/camera.js):

     medium 17x9 · large 21x11 · long hall 25x7 · tall 13x13 · arena 19x13
     start 15x9 · item room 13x7 · shop 15x7 · secret 13x7 · boss 17x9

   Big rooms hold two or three enemy "camps" instead of one crowd.
   Everything that v1 placed at fixed spots (pedestals, shop, hatch, the
   start position, tutorial hints) is placed relative to the room's size.

   The run is game.html's five floors (CHAPTERS / PLAN below match game/floor.js):
   Hangar; Mines or Reactor; two of Slag Foundry / Cryo Vault / Spore Garden; the Hive.
   The new chapters get their own phone-sized maps (NEXT) and boss arenas (ARENAS),
   laid out by GAME.NEXT.dressRoom (tiles, traps, ice).

   GAME.Floor.newRun({seed, skin, plan})   start a fresh run on floor 1
                                     (plan: five theme ids to force, e.g. for tests)
   GAME.Floor.enterFloor(n)          generate + enter floor n (1..5)
   GAME.Floor.spawnItemPedestal(x, y, pool, o)   adds a pedestal prop with an item
   GAME.Floor.onBossDefeated(room)   reward + hatch (or extraction beam on floor 5)
   GAME.Floor.teleportRandom()       jump to a random visited room
   GAME.Floor.mapRooms()             minimap data for the HUD
   GAME.Floor.checkLayouts()         validates every map (door space, no sealed pockets)
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, FL = GAME.FL;
  /* ------------------------------------------------------------ the run: five floors
     Same chapters, bosses and order as game/floor.js (keep the two in step).
     1     Hangar Deck                          the Gorger or the Hive Matriarch
     2     Mining Shafts or Reactor Core        the Segmentor / Warden W7
     3, 4  two of Slag Foundry / Cryo Vault /   the Crucible / Rimemaw / Harrower
           Spore Garden (never the same twice)  (floor 4's is ELITE: next_bosses.js)
     5     The Hive                             the Hive Queen */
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
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const T = GAME.T;
  // the current room's center (FL is the current room's floor)
  const CX = () => (FL.x0 + FL.x1) / 2, CY = () => (FL.y0 + FL.y1) / 2;
  // run fn with the engine switched to `room`'s size, then switch back
  function withRoom(room, fn) { const was = [GAME.COLS, GAME.ROWS]; GAME.useRoom(room); try { return fn(); } finally { GAME.setRoomSize(was[0], was[1]); } }

  /* ------------------------------------------------------------ maps
     . empty · c crate · h heavy crate · m metal block · r rubble · e egg
     v vent · x canister · b barrel · p pit · s spikes(cycle) · S spikes(up) · g grate
     Odd sizes, so every door sits on a tile center. The 3 tiles in front of
     each door (2 deep) stay clear; checkLayouts() enforces it.
     Metal blocks are the walls, heavy crates bombable walls, pits the "water"
     you can shoot across, crates / barrels / rubble breakable cover. */
  const MAP = (name, rows) => ({ name, rows, cols: rows[0].length, nrows: rows.length });
  const LAYOUTS = [
    // ---- medium 17 x 9
    MAP('Crossfire', [
      '.................',
      '..mm.........mm..',
      '..m...........m..',
      '.......ccc.......',
      '.....c.....c.....',
      '.......ccc.......',
      '..m...........m..',
      '..mm.........mm..',
      '.................',
    ]),
    MAP('Twin Pools', [
      '.................',
      '.................',
      '...ppp.....ppp...',
      '...ppp..m..ppp...',
      '.......mmm.......',
      '...ppp..m..ppp...',
      '...ppp.....ppp...',
      '.................',
      '.................',
    ]),
    MAP('Bunkers', [
      '.................',
      '.hhh.........hhh.',
      '.h.............h.',
      '.....c.....c.....',
      '.................',
      '.....c.....c.....',
      '.h.............h.',
      '.hhh.........hhh.',
      '.................',
    ]),
    MAP('Spike Lane', [
      '.................',
      '...b.........b...',
      '.....mm...mm.....',
      '.................',
      '...s.s.s.s.s.s...',
      '.................',
      '.....mm...mm.....',
      '...b.........b...',
      '.................',
    ]),
    MAP('Vent Maze', [
      '.................',
      '..v...........v..',
      '..mmm..c.c..mmm..',
      '.................',
      '.......x.x.......',
      '.................',
      '..mmm..c.c..mmm..',
      '..v...........v..',
      '.................',
    ]),
    MAP('Rubble Field', [
      '.................',
      '..r..r.....r..r..',
      '.................',
      '....rr..e..rr....',
      '.................',
      '....rr..e..rr....',
      '.................',
      '..r..r.....r..r..',
      '.................',
    ]),
    // ---- large 21 x 11
    MAP('Arena', [
      '.....................',
      '..mmm...........mmm..',
      '..m...............m..',
      '.......cc...cc.......',
      '.......c.....c.......',
      '.....................',
      '.......c.....c.......',
      '.......cc...cc.......',
      '..m...............m..',
      '..mmm...........mmm..',
      '.....................',
    ]),
    MAP('Cross Pools', [
      '.....................',
      '.....................',
      '...pppp.......pppp...',
      '...pppp...m...pppp...',
      '..........m..........',
      '.......mmmmmmm.......',
      '..........m..........',
      '...pppp...m...pppp...',
      '...pppp.......pppp...',
      '.....................',
      '.....................',
    ]),
    MAP('Three Lanes', [
      '.....................',
      '.....................',
      '..mmmmm...c...mmmmm..',
      '.....................',
      '.....b.........b.....',
      '.....................',
      '.....b.........b.....',
      '.....................',
      '..mmmmm...c...mmmmm..',
      '.....................',
      '.....................',
    ]),
    MAP('Powder Yard', [
      '.....................',
      '..x.....b...b.....x..',
      '.....................',
      '....ccc.......ccc....',
      '....c...........c....',
      '.........xxx.........',
      '....c...........c....',
      '....ccc.......ccc....',
      '.....................',
      '..x.....b...b.....x..',
      '.....................',
    ]),
    MAP('Live Wires', [
      '.....................',
      '.....................',
      '...gg....mmm....gg...',
      '...gg...........gg...',
      '.......s.....s.......',
      '.........eee.........',
      '.......s.....s.......',
      '...gg...........gg...',
      '...gg....mmm....gg...',
      '.....................',
      '.....................',
    ]),
    MAP('Nest', [
      '.....................',
      '...e.............e...',
      '.....ee.......ee.....',
      '.......e.....e.......',
      '..e...............e..',
      '.........eee.........',
      '..e...............e..',
      '.......e.....e.......',
      '.....ee.......ee.....',
      '...e.............e...',
      '.....................',
    ]),
    // ---- long hall 25 x 7
    MAP('Long Hall', [
      '.........................',
      '..mm....c.......c....mm..',
      '.....ppp.........ppp.....',
      '.........................',
      '.....ppp.........ppp.....',
      '..mm....c.......c....mm..',
      '.........................',
    ]),
    MAP('Barricades', [
      '.........................',
      '....h.....h...h.....h....',
      '....h.....h...h.....h....',
      '.........................',
      '....h.....h...h.....h....',
      '....h.....h...h.....h....',
      '.........................',
    ]),
    MAP('Spike Run', [
      '.........................',
      '..b......s.....s......b..',
      '......mm.........mm......',
      '.........................',
      '......mm.........mm......',
      '..b......s.....s......b..',
      '.........................',
    ]),
    // ---- tall 13 x 13
    MAP('Shaft', [
      '.............',
      '.............',
      '..mm.....mm..',
      '..m.......m..',
      '....c...c....',
      '.............',
      '.....ppp.....',
      '.............',
      '....c...c....',
      '..m.......m..',
      '..mm.....mm..',
      '.............',
      '.............',
    ]),
    MAP('Ladder', [
      '.............',
      '...b.....b...',
      '.............',
      '.hhh.....hhh.',
      '.............',
      '.....s.s.....',
      '.............',
      '.....s.s.....',
      '.............',
      '.hhh.....hhh.',
      '.............',
      '...b.....b...',
      '.............',
    ]),
    // ---- arena 19 x 13
    MAP('Fortress', [
      '...................',
      '...................',
      '..mmm.........mmm..',
      '..m.............m..',
      '..m....c...c....m..',
      '.........x.........',
      '...................',
      '.........x.........',
      '..m....c...c....m..',
      '..m.............m..',
      '..mmm.........mmm..',
      '...................',
      '...................',
    ]),
    MAP('Pond', [
      '...................',
      '...................',
      '...c...........c...',
      '......ppp.ppp......',
      '.....pp.....pp.....',
      '.....p...e...p.....',
      '...................',
      '.....p...e...p.....',
      '.....pp.....pp.....',
      '......ppp.ppp......',
      '...c...........c...',
      '...................',
      '...................',
    ]),
  ];
  // special rooms
  const ROOMS = {
    start: MAP('Drop Zone', [
      '...............',
      '.m...........m.',
      '...............',
      '...............',
      '...............',
      '...............',
      '...............',
      '.m...........m.',
      '...............',
    ]),
    treasure: MAP('Vault', [
      '.............',
      '.m.........m.',
      '.............',
      '.............',
      '.............',
      '.m.........m.',
      '.............',
    ]),
    shop: MAP('Quartermaster', [
      '...............',
      '.b...........b.',
      '...............',
      '...............',
      '...............',
      '.b...........b.',
      '...............',
    ]),
    secret: MAP('Stash', [
      '.............',
      '.r.........r.',
      '..r.......r..',
      '.............',
      '..r.......r..',
      '.r.........r.',
      '.............',
    ]),
    boss: MAP('Boss Arena', [
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
    ]),
  };
  /* ---- the new chapters' rooms, phone-sized (glyphs: ART.NEXT.GLYPH in art/next_maps.js)
       ~ slag (pit) · I i ingot stacks · E eruption grate · > < ^ v conveyor belts
       # ice sheet (you slide) · P cryo pod · B b ice blocks · F frost vent
       S spore pod · J snapjaw · W w planters · e egg cluster (the Hive's arena)
     Same sizes as LAYOUTS. checkLayouts() also keeps every trap (E F J) out of the
     5 x 4 tiles in front of each door, and allows 5 traps (6 in the big rooms). */
  const NEXT = {
    foundry: [
      MAP('Slag Bridges', [
        '.................',
        '.I..E.......E..I.',
        '~~~.~~~...~~~.~~~',
        '.................',
        '....I...E...I....',
        '.................',
        '~~~.~~~...~~~.~~~',
        '.I..<<.....>>..I.',
        '.................',
      ]),
      MAP('Ingot Yard', [
        '.................',
        '..ii..I...I..ii..',
        '.................',
        '....E.......E....',
        '.....I.....I.....',
        '....E.......E....',
        '.................',
        '..ii..I...I..ii..',
        '.................',
      ]),
      MAP('Belt Loop', [
        '.................',
        '..E...........E..',
        '..I..>>>>>>>..I..',
        '.....^.....v.....',
        '.....^.III.v.....',
        '.....^.....v.....',
        '..I..<<<<<<<..I..',
        '..E...........E..',
        '.................',
      ]),
      MAP('Molten Cross', [
        '.....................',
        '..I...............I..',
        '....~~~.......~~~....',
        '....~..E.....E..~....',
        '.......i.....i.......',
        '....i....III....i....',
        '.......i.....i.......',
        '....~..E.....E..~....',
        '....~~~.......~~~....',
        '..I...............I..',
        '.....................',
      ]),
      MAP('Conveyor Works', [
        '.....................',
        '.I.................I.',
        '...>>>>>>...<<<<<<...',
        '.....................',
        '...I.....E.E.....I...',
        '.....~~~.....~~~.....',
        '...I.....E.E.....I...',
        '.....................',
        '...<<<<<<...>>>>>>...',
        '.I.................I.',
        '.....................',
      ]),
      MAP('Slag Lake', [
        '.....................',
        '.....................',
        '..I.E...~~~~~...E.I..',
        '.......~~~~~~~.......',
        '.......~~~~~~~.......',
        '....i...~~~~~...i....',
        '.......~~~~~~~.......',
        '.......~~~~~~~.......',
        '..I.E...~~~~~...E.I..',
        '.....................',
        '.....................',
      ]),
      MAP('Furnace Hall', [
        '.........................',
        '...I...>>>.....<<<...I...',
        '.....~~~.........~~~.....',
        '......E....iIi....E......',
        '.....~~~.........~~~.....',
        '...I...<<<.....>>>...I...',
        '.........................',
      ]),
      MAP('Smelter Shaft', [
        '.............',
        '.I.........I.',
        '...~~...~~...',
        '...~.....~...',
        '.....E.E.....',
        '..i.......i..',
        '......I......',
        '..i.......i..',
        '.....E.E.....',
        '...~.....~...',
        '...~~...~~...',
        '.I.........I.',
        '.............',
      ]),
      MAP('Foundry Floor', [
        '...................',
        '..I.............I..',
        '....>>>>...<<<<....',
        '.~...............~.',
        '.~~...E.....E...~~.',
        '.......i...i.......',
        '........III........',
        '.......i...i.......',
        '.~~...E.....E...~~.',
        '.~...............~.',
        '....<<<<...>>>>....',
        '..I.............I..',
        '...................',
      ]),
    ],
    cryo: [
      MAP('Ice Rink', [
        '.................',
        '.P.............P.',
        '...###########...',
        '..B###########b..',
        '...#####F#####...',
        '..b###########B..',
        '...###########...',
        '.P.............P.',
        '.................',
      ]),
      MAP('Pod Rows', [
        '.................',
        '..P..b.....b..P..',
        '.................',
        '....B.......B....',
        '...##F.....F##...',
        '....B.......B....',
        '.................',
        '..P..b.....b..P..',
        '.................',
      ]),
      MAP('Frost Corridors', [
        '.................',
        '.BB...........BB.',
        '......#####......',
        '..b..#######..b..',
        '....F#######F....',
        '..b..#######..b..',
        '......#####......',
        '.BB...........BB.',
        '.................',
      ]),
      MAP('Cold Storage', [
        '.....................',
        '.P.P.............P.P.',
        '.....................',
        '.B.....#######.....B.',
        '.......###F###.......',
        '...b...#######...b...',
        '.......###F###.......',
        '.B.....#######.....B.',
        '.....................',
        '.P.P.............P.P.',
        '.....................',
      ]),
      MAP('Shatter Field', [
        '.....................',
        '.....................',
        '..P.....b...b.....P..',
        '.....##.......##.....',
        '...B.##...F...##.B...',
        '.....##.......##.....',
        '...B.##...F...##.B...',
        '.....##.......##.....',
        '..P.....b...b.....P..',
        '.....................',
        '.....................',
      ]),
      MAP('Glacier', [
        '.....................',
        '.###...b.....b...###.',
        '.###.F.........F.###.',
        '....###.......###....',
        '......###.P.###......',
        '...B....#####....B...',
        '......###.P.###......',
        '....###.......###....',
        '.###.F.........F.###.',
        '.###...b.....b...###.',
        '.....................',
      ]),
      MAP('Freezer Line', [
        '.........................',
        '..P..B.............B..P..',
        '.....####.......####.....',
        '...b.####F.....F####.b...',
        '.....####.......####.....',
        '..P..B.............B..P..',
        '.........................',
      ]),
      MAP('Cryo Stack', [
        '.............',
        '.P.........P.',
        '..F.......F..',
        '....#####....',
        '...b#####b...',
        '....##B##....',
        '....#####....',
        '....##B##....',
        '...b#####b...',
        '....#####....',
        '..F.......F..',
        '.P.........P.',
        '.............',
      ]),
      MAP('Ice Palace', [
        '...................',
        '.P...............P.',
        '...B...........B...',
        '.....#########.....',
        '..b..#########..b..',
        '.....####F####.....',
        '..P..#########..P..',
        '.....####F####.....',
        '..b..#########..b..',
        '.....#########.....',
        '...B...........B...',
        '.P...............P.',
        '...................',
      ]),
    ],
    overgrowth: [
      MAP('Flytrap Lanes', [
        '.................',
        '..S...........S..',
        '.Ww..J.....J..wW.',
        '......S...S......',
        '.................',
        '......S...S......',
        '.Ww..J.....J..wW.',
        '..S...........S..',
        '.................',
      ]),
      MAP('Planter Maze', [
        '.................',
        '..WW.........WW..',
        '..W....S.S....W..',
        '.....J.....J.....',
        '...w.........w...',
        '.....J.....J.....',
        '..W....S.S....W..',
        '..ww.........ww..',
        '.................',
      ]),
      MAP('Spore Ring', [
        '.................',
        '.S.............S.',
        '...S...W.W...S...',
        '.....w.....w.....',
        '....J...S...J....',
        '.....w.....w.....',
        '...S...W.W...S...',
        '.S.............S.',
        '.................',
      ]),
      MAP('Garden Beds', [
        '.....................',
        '..WWW...........WWW..',
        '.....................',
        '....S..J.....J..S....',
        '..w...............w..',
        '.......W.....W.......',
        '..w...............w..',
        '....S..J.....J..S....',
        '.....................',
        '..www...........www..',
        '.....................',
      ]),
      MAP('Pod Field', [
        '.....................',
        '.SS...............SS.',
        '.S.......S.S.......S.',
        '.....W.........W.....',
        '........J...J........',
        '...S.............S...',
        '........J...J........',
        '.....w.........w.....',
        '.S.......S.S.......S.',
        '.SS...............SS.',
        '.....................',
      ]),
      MAP('Overgrown Court', [
        '.....................',
        '.W.W.............W.W.',
        '.....................',
        '...S.....w.w.....S...',
        '.......J.....J.......',
        '.....S.........S.....',
        '.......J.....J.......',
        '...S.....w.w.....S...',
        '.....................',
        '.w.w.............w.w.',
        '.....................',
      ]),
      MAP('Hedge Walk', [
        '.........................',
        '..W...S...........S...W..',
        '.....w...J.....J...w.....',
        '.........S.....S.........',
        '.....w...J.....J...w.....',
        '..W...S...........S...W..',
        '.........................',
      ]),
      MAP('Root Shaft', [
        '.............',
        '.W.........W.',
        '...S.....S...',
        '..J.......J..',
        '.....w.w.....',
        '...S.....S...',
        '......W......',
        '...S.....S...',
        '.....w.w.....',
        '..J.......J..',
        '...S.....S...',
        '.W.........W.',
        '.............',
      ]),
      MAP('Wild Garden', [
        '...................',
        '..W.............W..',
        '....S.........S....',
        '.....w.......w.....',
        '.......J...J.......',
        '...S...........S...',
        '.........W.........',
        '...S...........S...',
        '.......J...J.......',
        '.....w.......w.....',
        '....S.........S....',
        '..W.............W..',
        '...................',
      ]),
    ],
  };
  // the guardians' arenas, boss-room size (17 x 9)
  const ARENAS = {
    crucible_arena: MAP('Crucible Pit', [
      '~~.............~~',
      '~...............~',
      '.................',
      '....E.......E....',
      '.................',
      '....E.......E....',
      '.................',
      '~...............~',
      '~~.............~~',
    ]),
    rimemaw_arena: MAP('Specimen Hall', [
      '.................',
      '..##..P...P..##..',
      '..##.........##..',
      '.................',
      '.................',
      '..##.........##..',
      '..##P.......P##..',
      '.................',
      '.................',
    ]),
    harrower_arena: MAP('Harrower Garden', [
      '.................',
      '..W...........W..',
      '.....J.....J.....',
      '.................',
      '....w.......w....',
      '.................',
      '.....J.....J.....',
      '..w...........w..',
      '.................',
    ]),
    queen_throne: MAP('The Throne Hive', [
      '.................',
      '..e...........e..',
      '.................',
      '.................',
      '.................',
      '.................',
      '.....e.....e.....',
      '..e...........e..',
      '.................',
    ]),
  };
  const NEXT_SOLID = /[~IiPBbSWwe]/, NEXT_OK = /^[.~IiEP#BbFSJWwe<>^v]$/, NEXT_TRAP = /[EFJ]/;
  // a special room (start, item room, shop, secret) in a new chapter: its cover in the chapter's materials
  const nextRows = (map, theme) => { const X = KX().PILLAR[theme] || '.', x = X.toLowerCase(); return map.rows.map((r) => r.replace(/[mh]/g, X).replace(/[bcr]/g, x).replace(/[^.IiBbWw]/g, '.')); };
  const CH = { c: 'crate', h: 'heavy', m: 'metal', r: 'rubble', e: 'egg', v: 'vent', x: 'canister', b: 'barrel', p: 'pit', s: 'spikes', S: 'spikes', g: 'grate' };
  // the tiles in front of each door (3 wide, 2 deep) for a cols x rows map
  function doorClear(cols, rows) {
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2, out = [];
    for (let d = -1; d <= 1; d++) for (let k = 0; k < 2; k++) out.push([cx + d, k], [cx + d, rows - 1 - k], [k, cy + d], [cols - 1 - k, cy + d]);
    return out;
  }
  const solidCh = (ch) => ch !== '.' && ch !== 's' && ch !== 'S' && ch !== 'g'; // blocks walking (pits too)
  // every walkable tile reachable from the doors (crates count as walls: never rely on breaking them)
  function reachMap(cols, rows, blocked) {
    const seen = new Set(), q = [];
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
    for (const [x, y] of [[cx, 0], [cx, rows - 1], [0, cy], [cols - 1, cy]]) if (!blocked(x, y)) { seen.add(x + ',' + y); q.push([x, y]); }
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(k) || blocked(nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  }
  // returns a list of problems (empty = every map is fine)
  function checkLayouts() {
    const bad = [];
    for (const L of LAYOUTS.concat(Object.values(ROOMS))) {
      if (L.cols % 2 === 0 || L.nrows % 2 === 0) bad.push(`${L.name}: even size ${L.cols}x${L.nrows}`);
      if (L.rows.some((r) => r.length !== L.cols)) bad.push(`${L.name}: ragged rows`);
      if (L.rows.some((r) => /[^.chmrevxbpsSg]/.test(r))) bad.push(`${L.name}: unknown tile`);
      for (const [x, y] of doorClear(L.cols, L.nrows)) if (L.rows[y][x] !== '.') bad.push(`${L.name}: door space blocked at ${x},${y}`);
      const reach = reachMap(L.cols, L.nrows, (x, y) => solidCh(L.rows[y][x]));
      let open = 0; L.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (!solidCh(ch)) { open++; if (!reach.has(x + ',' + y)) bad.push(`${L.name}: sealed tile ${x},${y}`); } }));
    }
    // the new chapters' maps: their own glyphs, the same door / reach rules, and trap rules
    const nextMaps = Object.values(NEXT).flat().concat(Object.values(ARENAS));
    for (const L of nextMaps) {
      if (L.cols % 2 === 0 || L.nrows % 2 === 0) bad.push(`${L.name}: even size ${L.cols}x${L.nrows}`);
      if (L.rows.some((r) => r.length !== L.cols)) bad.push(`${L.name}: ragged rows`);
      L.rows.forEach((r) => [...r].forEach((ch) => { if (!NEXT_OK.test(ch)) bad.push(`${L.name}: unknown glyph ${ch}`); }));
      for (const [x, y] of doorClear(L.cols, L.nrows)) if (L.rows[y][x] !== '.') bad.push(`${L.name}: door space blocked at ${x},${y}`);
      const reach = reachMap(L.cols, L.nrows, (x, y) => NEXT_SOLID.test(L.rows[y][x]));
      const cx = (L.cols - 1) / 2, cy = (L.nrows - 1) / 2;
      let traps = 0;
      L.rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (!NEXT_SOLID.test(ch) && !reach.has(x + ',' + y)) bad.push(`${L.name}: sealed tile ${x},${y}`);
        if (!NEXT_TRAP.test(ch)) return;
        traps++;
        if ((Math.abs(x - cx) <= 2 && (y <= 3 || y >= L.nrows - 4)) || (Math.abs(y - cy) <= 2 && (x <= 3 || x >= L.cols - 4))) bad.push(`${L.name}: trap ${ch} in front of a door at ${x},${y}`);
      }));
      if (traps > (L.cols * L.nrows >= 200 ? 6 : 5)) bad.push(`${L.name}: ${traps} traps`);
    }
    return bad;
  }

  function applyLayout(room, map, rng, theme) {
    const rows = map.rows, clear = doorClear(map.cols, map.nrows);
    for (let ty = 0; ty < map.nrows; ty++) for (let tx = 0; tx < map.cols; tx++) {
      let ch = rows[ty][tx];
      if (ch === '.') continue;
      if (clear.some(([x, y]) => x === tx && y === ty)) continue;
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
    for (let ty = 0; ty < map.nrows; ty++) for (let tx = 0; tx < map.cols; tx++) {
      const c = room.grid[ty][tx]; if (!c || c.type !== 'pit') continue;
      const isPit = (x, y) => room.grid[y] && room.grid[y][x] && room.grid[y][x].type === 'pit';
      c.join = { l: isPit(tx - 1, ty), r: isPit(tx + 1, ty), u: isPit(tx, ty - 1), d: isPit(tx, ty + 1) };
    }
    room.mapName = map.name;
  }
  const newRoom = (o, map) => GAME.makeRoom(Object.assign({ cols: map.cols, rows: map.nrows }, o));
  // lay a new-chapter map into its room (tiles, traps, ice), sized to that room
  function dress(room, map, o = {}) {
    withRoom(room, () => NX().dressRoom(room, map.rows, Object.assign({ keep: doorClear(map.cols, map.nrows) }, o)));
    room.map = map; room.mapName = map.name;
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
      kind: 'exit', x: CX(), y: CY() + 42, t0: G.t, flat: !final, update(pr, dt) {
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
    const next = !!(NEXT[theme] && NX() && NX().dressRoom); // a new chapter: its own maps
    const size = Math.min(15, 6 + n * 2 + rng.int(0, 1)); // fewer rooms than v1: each one is bigger
    // floors 3+: the guardians are big and stand near the top of their room, so the
    // boss room is never entered through its top wall
    const { cells, key } = genMap(size, rng, { itemNextToStart: n === 1, bossNotFromTop: n >= 3 });
    const rooms = new Map();
    let i = 0;
    const POOL = next ? NEXT[theme] : LAYOUTS;
    const layouts = rng.shuffle(POOL.map((l, j) => j));
    let li = 0;
    for (const c of cells.values()) {
      const type = c.type === 'treasure2' ? 'treasure' : c.type;
      const map = type === 'normal' ? POOL[layouts[li++ % layouts.length]] : ROOMS[type] || ROOMS.start;
      const room = newRoom({ id: `f${n}r${i++}`, gx: c.gx, gy: c.gy, type, theme, seed: rng.int(1, 9999) }, map);
      room.map = map;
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
    for (const room of rooms.values()) {
      if (room.type !== 'boss') {
        if (!next) applyLayout(room, room.map, rng, theme);
        else if (room.type === 'normal') dress(room, room.map);
        else dress(room, Object.assign({}, room.map, { rows: nextRows(room.map, theme) }));
      }
      if (room.type === 'normal') {
        withRoom(room, () => populate(room, theme, n, rng));
      } else if (room.type === 'start') {
        if (n === 1) room.paint = paintTutorial;
      } else if (room.type === 'treasure') {
        room.onFirstEnter = (r) => { r.props.push(pedestal(CX(), CY() + 2, rollItem('treasure'))); };
      } else if (room.type === 'shop') {
        room.onFirstEnter = (r) => {
          const xs = [-192, -64, 64, 192].map((d) => CX() + d), sy = FL.y0 + 206;
          const items = [rollItem('shop'), rollItem('shop')];
          const goods = rng.shuffle(['health', 'grenade', 'keycard', 'shield', 'grenade_pair', 'battery'].filter((g) => !GAME.unneeded(g))).slice(0, 2);
          const priceP = { health: 3, grenade: 5, keycard: 5, shield: 5, grenade_pair: 8, battery: 6 };
          r.props.push(pedestal(xs[0], sy, items[0], { shop: true, price: priceOf(items[0]) }));
          r.props.push(pedestal(xs[1], sy, null, { shop: true, pickup: goods[0], price: priceP[goods[0]] }));
          r.props.push(pedestal(xs[2], sy, null, { shop: true, pickup: goods[1], price: priceP[goods[1]] }));
          r.props.push(pedestal(xs[3], sy, items[1], { shop: true, price: priceOf(items[1]) }));
        };
      } else if (room.type === 'secret') {
        room.onFirstEnter = (r) => {
          if (rng() < 0.45) r.props.push(pedestal(CX(), CY() + 2, rollItem('secret')));
          else { for (let k = 0; k < 5; k++) GAME.spawnPickup(rng() < 0.3 ? 'credit_5' : 'credit_1', CX() - 60 + k * 30, CY() + 12, { noBounce: true }); GAME.spawnPickup(rng() < 0.5 ? 'chest_gold' : 'chest_locked', CX(), CY() + 92, { noBounce: true }); }
        };
        room.cleared = true;
      } else if (room.type === 'boss') {
        const ch = CHAPTERS[theme] || {};
        const bossType = ch.bosses && ch.bosses.length ? rng.pick(ch.bosses) : null;
        const arena = ch.arena && ARENAS[ch.arena];
        if (arena && NX() && NX().dressRoom) dress(room, arena, { kind: 'boss', map: ch.arena });
        room.bossType = bossType;
        if (bossType && GAME.Enemies.defs[bossType]) {
          room.onFirstEnter = (r) => { if (GAME.spawnBoss) GAME.spawnBoss(bossType, r); else r.spawns.push({ type: bossType, x: CX(), y: 240 }); };
        }
      }
      if (room.type !== 'normal' && room.type !== 'boss') room.cleared = room.type === 'start' || room.type === 'treasure' || room.type === 'shop' || room.type === 'secret';
    }
    const start = rooms.get(key(4, 4));
    return { n, theme, name: (CHAPTERS[theme] || {}).name || theme, rooms, start, key };
  }

  /* Enemies come in camps: one encounter per camp, each camp around its own
     spot, spread across the room (left / right halves of a wide room, top /
     bottom of a tall one) and never right at a door. Runs inside withRoom(room). */
  function populate(room, theme, n, rng) {
    const pickSet = () => {
      let set = GAME.Encounters && GAME.Encounters.pick ? GAME.Encounters.pick(theme, n, rng) : null;
      if (!set || !set.length) { const avail = Object.keys(GAME.Enemies.defs).filter((k) => !GAME.Enemies.defs[k].boss); set = []; for (let i = 0; i < 2 + n; i++) set.push(rng.pick(avail)); }
      return set.filter((t) => GAME.Enemies.defs[t]);
    };
    const area = room.cols * room.rows;
    const camps = area < 150 ? 1 : area < 220 ? 2 : rng() < 0.45 ? 3 : 2;
    const cap = 6 + 2 * n; // never more than this many in one room
    const reach = reachMap(room.cols, room.rows, (x, y) => { const c = room.grid[y][x]; return !!(c && (GAME.TILES[c.type].solid || GAME.TILES[c.type].pit)); });
    const doorsAt = Object.values(GAME.DOOR_POS);
    // never on a trap or a belt (the new chapters' hazard props)
    const trap = new Set(room.props.filter((pr) => pr.kind && pr.kind !== 'hz' && pr.kind !== 'beltLatch' && pr.kind !== 'pedestal').map((pr) => Math.floor((pr.x - FL.x0) / T) + ',' + Math.floor((pr.y - 20 - FL.y0) / T))); // (not GAME.tileAt: that reads the room you're in)
    const free = GAME.freeTiles({ room }).filter((f) => reach.has(f.tx + ',' + f.ty) && !trap.has(f.tx + ',' + f.ty) && doorsAt.every((d) => Math.hypot(f.x - d.x, f.y - d.y) > 190));
    if (!free.length) { room.cleared = true; return; }
    // camp spots: split the room along its long side
    const wide = room.cols >= room.rows, spots = [];
    for (let k = 0; k < camps; k++) {
      const lo = k / camps, hi = (k + 1) / camps;
      const band = free.filter((f) => { const u = wide ? f.tx / (room.cols - 1) : f.ty / (room.rows - 1); return u >= lo - 0.02 && u <= hi + 0.02; });
      const pool = band.length ? band : free;
      // prefer the middle of each band (the doors sit on the room's edges, so camps start a few tiles in)
      const sc = (f) => { const u = wide ? f.tx / (room.cols - 1) : f.ty / (room.rows - 1), v = wide ? f.ty / (room.rows - 1) : f.tx / (room.cols - 1); return -Math.abs(u - (lo + hi) / 2) * 2 - Math.abs(v - 0.5) * 0.6 + rng() * 0.5; };
      spots.push(pool.slice().sort((a, b) => sc(b) - sc(a))[0]);
    }
    let total = 0;
    const used = new Set();
    for (const spot of spots) {
      const set = pickSet();
      const near = free.filter((f) => !used.has(f.tx + ',' + f.ty)).sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y)).slice(0, Math.max(6, set.length + 3));
      rng.shuffle(near);
      set.forEach((type, i) => {
        if (total >= cap) return;
        const f = near[i % Math.max(1, near.length)]; if (!f) return;
        used.add(f.tx + ',' + f.ty); total++;
        room.spawns.push({ type, x: f.x + rng.int(-8, 8), y: f.y, champion: rng() < 0.03 + n * 0.03 });
      });
    }
    room.dropAt = [CX(), CY() + 12];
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
    const cx = CX(), cy = CY();
    if (GAME.UI && GAME.UI.touch) { // phone / Duo layouts: the on-screen control, then the controller button
      hint(cx - 250, cy - 150, ['LEFT THUMB', 'L-STICK'], 'MOVE');
      hint(cx + 250, cy - 150, ['RIGHT THUMB', 'R-STICK'], 'AIM · HOLD OR TAP TO AUTO-AIM');
      hint(cx - 250, cy - 56, ['GRENADE', 'RB'], 'GRENADE');
      hint(cx + 250, cy - 56, ['ITEM', 'LB'], 'ACTIVE ITEM');
      return;
    }
    hint(cx - 250, cy - 150, ['W', 'A', 'S', 'D'], 'MOVE');
    hint(cx + 250, cy - 150, ['↑', '←', '↓', '→'], 'SHOOT');
    hint(cx - 250, cy - 56, ['E'], 'GRENADE');
    hint(cx + 250, cy - 56, ['SPACE'].map(() => '␣'), 'ACTIVE ITEM · Z CAMERA');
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
    GAME.useRoom(floor.start);
    p.x = CX(); p.y = CY() + 32; p.vx = p.vy = 0;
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
        GAME.Floor.spawnItemPedestal(CX(), FL.y0 + 136, 'boss');
        GAME.spawnPickup(G.run.lootRng() < 0.5 ? 'health' : 'shield', CX() - 80, CY() + 42);
      }
      room.props.push(hatchProp(final));
      if (final) GAME.sfx('clear');
    }, room);
  };
  GAME.Floor.teleportRandom = () => {
    const rooms = [...G.run.floor.rooms.values()].filter((r) => r.visited && r !== G.room && r.type !== 'boss');
    if (!rooms.length) return false;
    const r = rooms[Math.floor(Math.random() * rooms.length)];
    GAME.useRoom(r);
    G.player.x = CX(); G.player.y = CY() + 42;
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
  GAME.Floor.ROOMS = ROOMS;
  GAME.Floor.checkLayouts = checkLayouts;
  // debug / map review: walk into a fresh copy of a map (by name), optionally with its enemies
  GAME.Floor.debugMap = (name, o = {}) => {
    const want = String(name).toLowerCase().replace(/[^a-z]/g, '');
    const same = (L) => L.name.toLowerCase().replace(/[^a-z]/g, '') === want;
    const nextTheme = Object.keys(NEXT).find((t) => NEXT[t].some(same)), arenaId = Object.keys(ARENAS).find((k) => same(ARENAS[k]));
    const map = (nextTheme && NEXT[nextTheme].find(same)) || (arenaId && ARENAS[arenaId]) || LAYOUTS.concat(Object.values(ROOMS)).find(same) || LAYOUTS[0];
    const n = G.run.floorNum || 1, rng = GAME.RNG(o.seed || 7);
    const theme = nextTheme || (arenaId && THEMES.find((t) => CHAPTERS[t].arena === arenaId)) || o.theme || (G.run.plan && G.run.plan[n - 1]) || 'hangar';
    const room = newRoom({ id: 'dbg' + Math.random(), gx: 99, gy: 99, type: arenaId ? 'boss' : 'normal', theme, seed: rng.int(1, 9999) }, map);
    room.map = map;
    if (nextTheme || arenaId) dress(room, map, arenaId ? { kind: 'boss', map: arenaId } : {});
    else if (NEXT[theme]) dress(room, Object.assign({}, map, { rows: nextRows(map, theme) }));
    else applyLayout(room, map, rng, theme);
    if (o.enemies) withRoom(room, () => populate(room, theme, n, rng)); else room.cleared = true;
    GAME.useRoom(room); G.player.x = CX(); G.player.y = FL.y1 - 70; G.mode = 'play';
    GAME.enterRoom(room); G.player.lockT = 0;
    return room;
  };
  GAME.Floor.NAMES = FLOOR_NAMES;
  GAME.Floor.THEMES = THEMES;
  GAME.Floor.CHAPTERS = CHAPTERS;
  GAME.Floor.PLAN = PLAN;
  GAME.Floor.NEXT = NEXT;
  GAME.Floor.ARENAS = ARENAS;
})();
