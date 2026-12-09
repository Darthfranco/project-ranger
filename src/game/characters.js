/* =====================================================================
   CHARACTERS — the playable crew (Crew I + Crew II) and their unlock rules.
   Each one is a classic twin-stick roguelike archetype in our own skin:

     RANGER    all-rounder · Reroll Matrix
     BULWARK   tank · 4 hearts, slow, Field Medkit
     SCRAPPER  lucky scavenger · fast, hits hard, fires slow, loot magnet
     REAPER    glass cannon · 1 heart, double damage per round, Combat Stim
     PHANTOM   no hearts · flies, spectral rounds, dies to any hit, Aegis
     HYBRID    half alien · flies, hold-to-charge short beam
     BROKER    trade droid · credits ARE health, triple shot
     WIRE      drone operator · can't shoot, BUDDY fires where you aim
     PROTO     wildcard · random health, stats and gear every run
   Crew II:
     NULL      void · Singularity swallows items for stats + black hole
     HOLLOW    bone maul melee · Soul Split
     VESPER    wisps · shields become souls that pay for actives
     ROOK&RAZE two players at once
     FUSE      demolitionist · fires only bombs, endless grenades, slow
     FORGE     armorsmith · 1 heart, armor every room, armor = damage

   CHARACTER DEF
     hp, credits, grenades, keys      starting resources
     innate {stats, mult, flags, weapon, hooks}   applied like an item that
                                      can't be lost (Player.recalc / hook)
     items [..] passives · active id  given silently at run start
     rules {noHearts, coins, drone, beamMax, random}
   Art (palette + kit parts): P.skins[id] in src/core/palette.js + src/art/crew.js
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, A = ART.A, D = ART.D;
  const G = GAME.G;
  const C = (GAME.Characters = { list: [], defs: {} });
  const def = (id, o) => { C.defs[id] = Object.assign({ id, name: (P.skins[id] && P.skins[id].name) || id, hp: 3, credits: 0, grenades: 1, keys: 1, items: [], innate: {}, rules: {} }, o); C.list.push(id); };

  def('ranger', {
    role: 'THE ALL-ROUNDER',
    blurb: ['Standard-issue space marine.', 'Balanced in every way. Rerolls', 'a bad item with the Reroll Matrix.'],
    active: 'reroll_matrix',
  });
  def('bulwark', {
    role: 'THE TANK',
    blurb: ['Riot armor and a tower shield.', 'Slow, but takes a beating and', 'patches up with a Field Medkit.'],
    hp: 4, innate: { mult: { speed: 0.86, rate: 0.92 } }, active: 'field_medkit',
  });
  def('scrapper', {
    role: 'THE LUCKY SCAVENGER',
    blurb: ['One good eye and quick feet.', 'Hits harder, fires slower, and', 'pulls in loot with a Mag Gauntlet.'],
    hp: 2, innate: { mult: { speed: 1.18, damage: 1.2, rate: 0.84 }, stats: { range: -40, luck: 2 } }, items: ['mag_gauntlet'], credits: 3, keys: 2,
  });
  def('reaper', {
    role: 'THE GLASS CANNON',
    blurb: ['Double damage on every round,', 'fired as heavy slugs. Folds like', 'paper: one heart. Combat Stim', 'for even more burst.'],
    hp: 1, active: 'combat_stim', credits: 3,
    // double damage per round, fired as heavy slugs
    innate: { mult: { damage: 2.0, speed: 1.08 }, hooks: { volley(p, v) { if (v.kind === 'hero') v.kind = 'hero_big'; v.size *= 1.15; } } },
  });
  def('phantom', {
    role: 'NO HEARTS',
    blurb: ['A hard-light echo of a fallen', 'ranger. Flies, shoots through', 'walls, dies to any hit. The Aegis', 'blocks the first hit in each room.'],
    hp: 0, rules: { noHearts: true }, innate: { flags: ['flight', 'spectral'], mult: { speed: 1.05 } }, items: ['aegis'], credits: 1,
  });
  def('hybrid', {
    role: 'THE CHARGED BEAM',
    blurb: ['Half alien. Flies on membrane', 'wings. Hold to charge a short,', 'searing bile beam that pierces.'],
    rules: { beamMax: 230 }, innate: { flags: ['flight'], weapon: 'charge', mult: { rate: 1.3 } },
  });
  def('broker', {
    role: 'CREDITS ARE HEALTH',
    blurb: ['Trade droid. Credits repair its', 'hull and hearts drop as credits.', 'Fires three rounds at once.'],
    rules: { coins: true }, credits: 5,
    // the slower trigger pays for the triple shot, so it goes away where the triple can't happen (Orbital, Arc Blade, or a bigger multishot)
    innate: { mult: { speed: 0.92 }, uses: ['gun', 'launcher', 'soulgun', 'laser', 'charge'], tied: { mult: { rate: 0.78 } }, hooks: { volley(p, v) { if (v.count < 3) { v.count = 3; v.spread = 0.17; } } } },
  });
  def('wire', {
    role: 'THE SPEEDSTER',
    blurb: ['Light suit, quick feet. Buddy the', 'drone hovers where you aim and', 'sprays fast, light rounds.'],
    rules: { drone: true }, innate: { mult: { speed: 1.22, rate: 1.5, damage: 0.68 } },
  });
  def('null', {
    page: 2, role: 'THE VOID',
    blurb: ['A void-tech with a pocket black', 'hole. Swallows free items for', 'raw stats, then tears the room', 'open with a singularity.'],
    hp: 2, active: 'singularity',
  });
  def('hollow', {
    page: 2, role: 'THE BREAKER',
    blurb: ['An empty exo-suit with a bone', 'maul: wide melee swings that', 'swat shots. Split the soul out', 'to fly and shoot from afar.'],
    innate: { weapon: 'maul', mult: { speed: 0.95 }, hooks: { update: (p, dt) => soulTick(p, dt), enterRoom: (p) => endSoul(p, false) } }, active: 'soul_split',
  });
  def('vesper', {
    page: 2, role: 'THE LANTERN',
    blurb: ['Keeper of the wisps. Calls wisps', 'that orbit, block shots and fire.', 'Shields become souls that pay', 'for an active item early.'],
    rules: { soulPay: true }, souls: 4, active: 'wisp_lantern',
  });
  def('twins', {
    page: 2, role: 'TWO AT ONCE', skin: 'rook',
    blurb: ['Two troopers, one controller.', 'Rook fires fast, Raze hits hard.', 'Own health, own items: lose', 'either one and the run is over.'],
    innate: { mult: { damage: 0.85, rate: 1.15 }, stats: { range: 40 } },
    twin: { skin: 'raze', hp: 3, innate: { mult: { damage: 1.45, rate: 0.72 } } },
  });
  def('fuse', {
    page: 2, role: 'THE DEMOLITIONIST',
    blurb: ['Bomb-disposal suit, wrong job.', 'Fires only bombs: slow, heavy,', 'and they blow up on impact.', 'Never runs out of grenades.'],
    items: ['infinite_ordnance'], grenades: 0,
    innate: { weapon: 'launcher', mult: { speed: 0.84, rate: 0.42 } },
  });
  def('forge', {
    page: 2, role: 'THE ARMORSMITH',
    blurb: ['One heart, a lot of steel. Every', 'cleared room drops half an armor', 'heart; more armor = more damage.', 'Plate Forge makes two.'],
    hp: 1, active: 'plate_forge',
    // damage 0.8x with no armor, +0.1x per full armor heart (set every frame)
    innate: { mult: { damage: 0.8 }, hooks: { update: (p) => forgeDamage(p), roomClear: (p, room) => forgeDrop(p, room) } },
  });
  def('proto', {
    role: 'THE WILDCARD',
    blurb: ['An unfinished clone. Random', 'health, stats, passive and active', 'item every single run.'],
    rules: { random: true },
  });

  // page order: the first nine, then page two
  C.list.sort((a, b) => (C.defs[a].page || 1) - (C.defs[b].page || 1));
  C.page = (id) => C.defs[id].page || 1;

  /* ------------------------------------------------------------ save + unlocks
     Only the Ranger is open on a fresh save. Everything is derived from the
     lifetime stats in the save, so turning Dev Mode off simply re-runs the checks.
       wins · runs · damage (real damage dealt) · spent (credits spent in shops)
       winAegis / winStim (won a run carrying the Aegis Projector / Combat Stim)
       winsBy {charId: n} · items · items2 (items taken while playing a Crew II character)
       streak2 (wins in a row since Crew II opened) · seenCrew2 (the NEW tag was seen)
       secrets2 (secret rooms found) · armor2 (most armor hearts held at once): both only
       count once every Crew I character is unlocked (Crew II open); earlier progress is dropped
       dev (Dev Mode: everyone unlocked)
     Crew II stays shut until every Crew I character is earned; Vesper comes with it.  */
  const KEY = 'ranger.save';
  const Save = (GAME.Save = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } },
    set(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} },
    // fold the live run's damage + shop spending into the save (safe to call often);
    // returns the characters that this just unlocked
    commit() {
      const r = G.run; if (!r) return [];
      const dd = (r.damage || 0) - (r.damageSaved || 0), ds = (r.spent || 0) - (r.spentSaved || 0);
      const di = (r.itemsTaken ? r.itemsTaken.length : 0) - (r.itemsSaved || 0);
      const dsec = (r.secrets || 0) - (r.secretsSaved || 0);
      const before = C.earned(), s = Save.get(), c2 = C.crew2(s);
      // Fuse / Forge progress only counts once Crew II is open: anything earlier is thrown away
      if (c2) { s.secrets2 = (s.secrets2 || 0) + Math.max(0, dsec); s.armor2 = Math.max(s.armor2 || 0, Math.floor((r.maxShields || 0) + 1e-6)); }
      else r.maxShields = (G.player && G.player.shields) || 0; // restart the armor peak from now
      r.secretsSaved = r.secrets || 0;
      s.damage = (s.damage || 0) + dd; s.spent = (s.spent || 0) + ds; s.items = (s.items || 0) + Math.max(0, di);
      if (G.player && C.defs[G.player.charId] && C.page(G.player.charId) === 2) s.items2 = (s.items2 || 0) + Math.max(0, di);
      if (!c2 && C.crew2(s)) r.crew2Opened = true;
      r.damageSaved = r.damage || 0; r.spentSaved = r.spent || 0; r.itemsSaved = r.itemsTaken ? r.itemsTaken.length : 0;
      Save.set(s);
      return C.earned(s).filter((k) => !before.includes(k));
    },
  });
  C.DAMAGE_GOAL = 20000; // ≈ five full runs of aliens
  const prog = (key, goal) => (s) => [Math.min(goal, Math.floor(s[key] || 0)), goal];
  C.unlocks = {
    bulwark: { how: 'Win a run.', test: (s) => (s.wins || 0) >= 1, progress: prog('wins', 1) },
    scrapper: { how: 'Win a run.', test: (s) => (s.wins || 0) >= 1, progress: prog('wins', 1) },
    phantom: { how: 'Win a run while carrying the Aegis Projector.', test: (s) => !!s.winAegis },
    reaper: { how: 'Win a run while carrying the Combat Stim.', test: (s) => !!s.winStim },
    hybrid: { how: `Deal ${C.DAMAGE_GOAL.toLocaleString('en-US')} damage in total.`, test: (s) => (s.damage || 0) >= C.DAMAGE_GOAL, progress: prog('damage', C.DAMAGE_GOAL) },
    broker: { how: 'Spend 200 credits in shops.', test: (s) => (s.spent || 0) >= 200, progress: prog('spent', 200) },
    wire: { how: 'Play 15 runs.', test: (s) => (s.runs || 0) >= 15, progress: prog('runs', 15) },
    proto: { how: 'Win 5 runs.', test: (s) => (s.wins || 0) >= 5, progress: prog('wins', 5) },
    // Crew II: every rule below also needs Crew II open (see gate())
    vesper: { how: 'Comes with Crew II.', test: () => true },
    hollow: { how: 'Win a run as Vesper.', test: (s) => ((s.winsBy || {}).vesper || 0) >= 1 },
    twins: { how: 'Win two runs in a row (after Crew II opens).', test: (s) => (s.streak2 || 0) >= 2, progress: prog('streak2', 2) },
    null: { how: 'Collect 30 items while playing Crew II characters.', test: (s) => (s.items2 || 0) >= 30, progress: prog('items2', 30) },
    fuse: { how: 'Find 20 secret rooms.', test: (s) => (s.secrets2 || 0) >= 20, progress: prog('secrets2', 20) },
    forge: { how: 'Hold 5 armor hearts at once.', test: (s) => (s.armor2 || 0) >= 5, progress: prog('armor2', 5) },
  };
  // Crew II is open once every Crew I character has been earned (Dev Mode doesn't count)
  C.crew2 = (s = Save.get()) => C.list.every((k) => C.page(k) !== 1 || !C.unlocks[k] || C.unlocks[k].test(s));
  C.crew2Progress = (s = Save.get()) => { const one = C.list.filter((k) => C.page(k) === 1); return [one.filter((k) => !C.unlocks[k] || C.unlocks[k].test(s)).length, one.length]; };
  C.pageOpen = (pg, s = Save.get()) => pg <= 1 || !!s.dev || C.crew2(s);
  for (const k of C.list) if (C.page(k) === 2 && C.unlocks[k]) { const t = C.unlocks[k].test; C.unlocks[k].test = (s) => C.crew2(s) && t(s); }
  // earned = unlocked by play (ignores Dev Mode); open = what you can pick right now
  C.earned = (s = Save.get()) => C.list.filter((k) => !C.unlocks[k] || C.unlocks[k].test(s));
  C.isOpen = (id, s = Save.get()) => !!s.dev || !C.unlocks[id] || C.unlocks[id].test(s);

  /* ------------------------------------------------------------ preview stats (title screen) */
  C.preview = (id) => {
    const d = C.defs[id]; if (!d) return null;
    const BASE = { speed: 1, damage: 3.5, rate: 2.7, range: 330, shotSpeed: 1, luck: 0 };
    const s = Object.assign({}, BASE), m = { speed: 1, damage: 1, rate: 1, range: 1, shotSpeed: 1, luck: 1 };
    const w = d.innate.weapon || 'gun';
    const apply = (x) => { if (!x) return; if (x.stats) for (const k in x.stats) if (s[k] != null) s[k] += x.stats[k]; if (x.mult) for (const k in x.mult) if (m[k] != null) m[k] *= x.mult[k]; if (x.tied && (!x.uses || x.uses.includes(w))) apply(x.tied); };
    apply(d.innate); d.items.forEach((i) => apply(GAME.Items.defs[i]));
    for (const k in m) s[k] *= m[k];
    const flags = new Set((d.innate.flags || []));
    return Object.assign(s, { hp: d.hp, flight: flags.has('flight'), spectral: flags.has('spectral'), weapon: d.innate.weapon || 'gun' });
  };

  /* ------------------------------------------------------------ apply at run start */
  C.apply = (p, id, seed) => {
    const d = C.defs[id] || C.defs.ranger;
    p.charId = d.id; p.skin = d.skin || d.id; p.souls = d.souls || 0;
    p.rules = Object.assign({}, d.rules);
    p.innate = { stats: Object.assign({}, d.innate.stats || {}), mult: Object.assign({}, d.innate.mult || {}), flags: (d.innate.flags || []).slice(), weapon: d.innate.weapon, hooks: d.innate.hooks, uses: d.innate.uses, tied: d.innate.tied };
    p.hp = p.maxHp = d.hp; p.shields = 0;
    p.credits = d.credits; p.grenades = d.grenades; p.keys = d.keys;
    let items = d.items.slice(), active = d.active;
    if (p.rules.random) {
      const R = GAME.RNG(((seed || 1) ^ 0x2f6b3c1d) >>> 0);
      const r = (a, b) => a + R() * (b - a);
      p.hp = p.maxHp = 2 + Math.floor(R() * 3);
      p.innate.stats = { damage: +r(-1, 1.4).toFixed(2), speed: +r(-0.15, 0.22).toFixed(2), rate: +r(-0.5, 0.7).toFixed(2), range: Math.round(r(-60, 90)), shotSpeed: +r(-0.12, 0.2).toFixed(2), luck: Math.floor(r(-1, 3)) };
      const pool = (GAME.ItemPools && GAME.ItemPools.treasure) || [];
      const kind = (i) => { const x = GAME.Items.defs[i]; return x && (x.kind === 'active' || x.active) ? 'active' : 'passive'; };
      const pas = pool.filter((i) => kind(i) === 'passive'), act = pool.filter((i) => kind(i) === 'active');
      items = pas.length ? [pas[Math.floor(R() * pas.length)]] : [];
      active = act.length ? act[Math.floor(R() * act.length)] : null;
      p.credits = Math.floor(r(0, 6)); p.keys = Math.floor(r(0, 3)); p.grenades = Math.floor(r(0, 3));
    }
    GAME.Player.recalc();
    items.forEach((i) => GAME.Player.give(i, { silent: true }));
    if (active) GAME.Player.give(active, { silent: true });
    if (p.rules.drone) { GAME.Player.addFamiliar('buddy'); p.drone = p.familiars.find((f) => f.id === 'buddy'); }
    GAME.Player.recalc();
    if (d.twin) makeTwin(p, d);
  };

  /* ------------------------------------------------------------ ROOK & RAZE
     The twin is a second full player entity (own health, items, familiars,
     weapon). Credits / grenades / keys are shared with the main twin. The
     engine runs player logic once per twin (GAME.eachPlayer / GAME.asPlayer). */
  function makeTwin(p, d) {
    const tw = GAME.Player.create(d.twin.skin);
    for (const k of ['credits', 'grenades', 'keys']) { delete tw[k]; Object.defineProperty(tw, k, { get: () => p[k], set: (v) => { p[k] = v; }, configurable: true }); }
    tw.isTwin = true; tw.main = p; tw.charId = d.id; p.twin = tw;
    tw.hp = tw.maxHp = d.twin.hp; tw.rules = {}; tw.souls = 0;
    tw.innate = { stats: Object.assign({}, (d.twin.innate && d.twin.innate.stats) || {}), mult: Object.assign({}, (d.twin.innate && d.twin.innate.mult) || {}), flags: [] };
    tw.x = p.x + 30; tw.y = p.y;
    GAME.asPlayer(tw, () => GAME.Player.recalc());
  }

  /* ------------------------------------------------------------ NULL: Singularity */
  const ABSORB = [['damage', 0.55, 'DAMAGE UP'], ['rate', 0.32, 'FIRE RATE UP'], ['speed', 0.08, 'SPEED UP'], ['range', 55, 'RANGE UP'], ['shotSpeed', 0.12, 'SHOT SPEED UP'], ['luck', 1, 'LUCK UP']];
  GAME.Items.define('singularity', {
    art: 'item.singularity', name: 'Singularity', effect: 'Absorb items · black hole', kind: 'active',
    active: {
      max: 3,
      use(p) {
        const R = (G.run && G.run.lootRng) || Math.random;
        const peds = G.room.props.filter((pr) => pr.kind === 'pedestal' && pr.item && !pr.shop && !pr.price);
        const gains = [];
        for (const pr of peds) {
          const [k, v, label] = ABSORB[Math.floor(R() * ABSORB.length)];
          p.innate.stats[k] = (p.innate.stats[k] || 0) + v; gains.push(label);
          if (G.run) G.run.itemsTaken.push(pr.item);
          pr.item = null;
          const x0 = pr.x, y0 = pr.y - 60;
          GAME.fxFn(0.5, (c, q) => { const x = A.lerp(x0, p.x, A.easeIn(q)), y = A.lerp(y0, p.y - 30, A.easeIn(q)); D.glow(c, x, y, 22 * (1 - q), '160,110,255', 1 - q); });
        }
        GAME.Player.recalc();
        if (gains.length && GAME.UI) GAME.UI.banner(`ABSORBED ${gains.length} ITEM${gains.length > 1 ? 'S' : ''}`, gains.join(' · '));
        const v = GAME.DIRV[p.aim || p.body || 'down'], FL = GAME.FL;
        const hx = A.clamp(p.x + v[0] * 140, FL.x0 + 40, FL.x1 - 40), hy = A.clamp(p.y + v[1] * 120 - 10, FL.y0 + 40, FL.y1 - 30);
        spawnHole(hx, hy, p);
        GAME.sfx('boom'); GAME.shake(0.2);
      },
    },
  });
  function spawnHole(x, y, p) {
    const room = G.room;
    const hole = {
      kind: 'singularity', x, y: y + 30, t: 0, dur: 2.4, tick: 0,
      update(pr, dt) {
        pr.t += dt; pr.tick -= dt;
        const cy = pr.y - 30;
        for (const e of room.enemies) {
          if (e.dead || e.hidden || !e.active) continue;
          const dx = x - e.x, dy = cy - e.y, d = Math.hypot(dx, dy) || 1;
          if (d < 230 && !e.boss) { const k = (1 - d / 230) * 160 * dt; e.x += (dx / d) * Math.min(k, d); e.y += (dy / d) * Math.min(k, d); }
          if (pr.tick <= 0 && d < 52 + (e.r || 12)) GAME.damageEnemy(e, Math.max(1, p.stats.damage * 0.8), { source: { vx: dx, vy: dy } });
        }
        if (pr.tick <= 0) pr.tick = 0.22;
        for (const s of room.shots) if (!s.dead && s.team === 'enemy' && Math.hypot(s.x - x, s.y - s.z - cy) < 80) s.dead = true;
        if (pr.t > pr.dur) { const i = room.props.indexOf(pr); if (i >= 0) room.props.splice(i, 1); }
      },
      draw(c, pr) { if (ART.CREW_FX) ART.CREW_FX.singularity(c, x, pr.y - 30, G.t, pr.t / pr.dur, 1.1); },
    };
    room.props.push(hole);
  }

  /* ------------------------------------------------------------ HOLLOW: maul + Soul Split */
  const dirAng = (d) => { const v = GAME.DIRV[d]; return Math.atan2(v[1], v[0]); };
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
  GAME.Weapons.define('maul', {
    priority: 3,
    update(p, dt, aim) {
      const W = (p.wdata.maul = p.wdata.maul || { cd: 0, swing: null, side: 1 });
      W.cd -= dt;
      if (W.swing) { W.swing.t += dt; if (W.swing.t > 0.3) W.swing = null; }
      if (!aim || W.cd > 0) return;
      W.cd = 1 / Math.max(0.6, p.stats.rate * 0.52);
      W.side = -W.side;
      const ang = dirAng(aim);
      W.swing = { t: 0, ang, side: W.side };
      p.shotT0 = G.t;
      GAME.sfx('shoot');
      const reach = 76 * A.clamp(p.stats.size, 0.9, 1.6), dmg = p.stats.damage * 2.2;
      let hit = 0;
      for (const e of G.room.enemies) {
        if (e.dead || e.hidden || e.intangible || !e.active) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) - (e.r || 12);
        if (d > reach || (d > 16 && angDiff(Math.atan2(dy, dx), ang) > 1.15)) continue;
        if (e.invuln) { GAME.sfx('tink'); continue; }
        const n = Math.hypot(dx, dy) || 1;
        GAME.damageEnemy(e, dmg, { kx: (dx / n) * 320, ky: (dy / n) * 320, source: { vx: dx, vy: dy } });
        hit++;
      }
      for (const s of G.room.shots) {
        if (s.dead || s.team !== 'enemy') continue;
        const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
        if (d < reach + 8 && (d < 22 || angDiff(Math.atan2(dy, dx), ang) < 1.25)) { s.dead = true; const x = s.x, y = s.y - s.z; GAME.fxFn(0.25, (c, q) => ART.FX && ART.FX.hitSpark(c, x, y, q, 'hero')); }
      }
      for (let ty = 0; ty < 7; ty++) for (let tx = 0; tx < 13; tx++) {
        const cell = G.room.grid[ty][tx]; if (!cell || cell.broken) continue;
        const [cx, cy] = GAME.tileCenter(tx, ty), d = Math.hypot(cx - p.x, cy - p.y);
        if (d < reach + 22 && angDiff(Math.atan2(cy - p.y, cx - p.x), ang) < 1.0) GAME.hitTile(tx, ty, 1, 'shot');
      }
      if (hit) { GAME.sfx('hit'); GAME.shake(0.12); GAME.hitstop(0.03); }
    },
    draw(c, p) { const W = p.wdata.maul; if (W && W.swing && ART.CREW_FX) ART.CREW_FX.slash(c, p.x, p.y - 22, W.swing.ang, W.swing.t / 0.3, W.swing.side, 72); },
  });
  GAME.Weapons.define('soulgun', { priority: 99, update(p, dt, aim) { GAME.Weapons.defs.gun.update(p, dt, aim); } });
  const SOUL_TETHER = 240;
  function startSoul(p) {
    const room = G.room, K0 = p.skin;
    const body = {
      kind: 'soulbody', x: p.x, y: p.y, t: 0,
      update(pr, dt) { pr.t += dt; },
      draw(c, pr) {
        const hero = ART.byId['hero.ranger'], q = G.player;
        if (q && q.soulMode && q.soulMode.body === pr) { // tether
          c.save(); c.setLineDash([3, 5]); c.lineDashOffset = -G.t * 20; c.beginPath(); c.moveTo(pr.x, pr.y - 30); c.lineTo(q.x, q.y - 40); c.lineWidth = 2; c.strokeStyle = 'rgba(120,240,215,0.55)'; c.stroke(); c.restore();
        }
        if (hero) ART.draw(c, hero, ART.makeState(hero, 'idle', 0.3, { skin: K0, dir: 'down', time: 0.3, flash: 0.35, flashColor: '#2a2630' }), pr.x, pr.y, 1);
      },
    };
    room.props.push(body);
    p.soulMode = { body, skin: K0, room };
    p.skin = 'hollow_soul';
    G.decoy = { x: p.x, y: p.y, t: 1e9, until: G.t + 1e9, soul: true };
    GAME.Player.buff({ id: 'soul', t: 1e9, flags: ['flight', 'spectral'], weapon: 'soulgun', mult: { damage: 0.7 } });
    GAME.Player.recalc();
    const x = p.x, y = p.y - 30; GAME.fxFn(0.5, (c, q) => ART.FX && ART.FX.poof(c, x, y, q, 1.2, 5));
    GAME.sfx('charge');
  }
  function endSoul(p, snap = true) {
    const S = p && p.soulMode; if (!S) return;
    if (snap && S.room === G.room) { p.x = S.body.x; p.y = S.body.y; p.vx = p.vy = 0; const x = p.x, y = p.y - 30; GAME.fxFn(0.4, (c, q) => ART.FX && ART.FX.poof(c, x, y, q, 1, 6)); }
    const i = S.room.props.indexOf(S.body); if (i >= 0) S.room.props.splice(i, 1);
    p.skin = S.skin; p.soulMode = null;
    p.buffs = p.buffs.filter((b) => b.id !== 'soul'); GAME.Player.recalc();
    if (G.decoy && G.decoy.soul) G.decoy = null;
    GAME.sfx('item');
  }
  function soulTick(p, dt) {
    const S = p.soulMode;
    if (S) { const dx = p.x - S.body.x, dy = p.y - S.body.y, d = Math.hypot(dx, dy); if (d > SOUL_TETHER) { p.x = S.body.x + (dx / d) * SOUL_TETHER; p.y = S.body.y + (dy / d) * SOUL_TETHER; } }
    if (p.active && p.active.id === 'soul_split' && p.active.charge < p.active.max) { p.soulCd = (p.soulCd || 0) + dt; if (p.soulCd > 0.45) { p.active.charge = p.active.max; p.soulCd = 0; } }
  }
  GAME.Items.define('soul_split', {
    art: 'item.soul_split', name: 'Soul Split', effect: 'Leave your body', kind: 'active',
    active: { max: 1, use(p) { if (p.soulMode) endSoul(p, true); else startSoul(p); } },
  });

  /* ------------------------------------------------------------ VESPER: wisps + souls */
  GAME.Items.define('wisp_lantern', {
    art: 'item.wisp_lantern', name: 'Wisp Lantern', effect: 'Summon a wisp', kind: 'active',
    active: {
      max: 2,
      use(p) {
        if (p.familiars.filter((f) => f.id === 'wisp').length >= 8) { GAME.sfx('deny'); return false; }
        GAME.Player.addFamiliar('wisp');
        const x = p.x, y = p.y - 34; GAME.fxFn(0.5, (c, q) => ART.FX && ART.FX.sparkle(c, x, y, q, 3));
      },
    },
  });
  GAME.Familiars.define('wisp', {
    art: 'familiar.wisp', conga: false,
    init(f) { f.hp = 2; f.cd = Math.random(); f.loose = true; f.z = 24; const p = G.player; f.x = p.x; f.y = p.y; },
    update(f, dt) {
      const p = G.player; const list = p.familiars.filter((x) => x.id === 'wisp'); const i = list.indexOf(f), n = Math.max(1, list.length);
      const a = G.t * 1.7 + (i / n) * Math.PI * 2, R = 36 + n * 2.5;
      const tx = p.x + Math.cos(a) * R, ty = p.y + Math.sin(a) * R * 0.55, k = Math.min(1, dt * 12);
      f.x += (tx - f.x) * k; f.y += (ty - f.y) * k; f.z = 24 + Math.sin(G.t * 3 + i) * 3;
      for (const s of G.room.shots) {
        if (s.dead || s.team !== 'enemy') continue;
        if (Math.hypot(s.x - f.x, s.y - s.z - (f.y - f.z)) < 11 + (s.r || 6)) { s.dead = true; f.hp--; f.play('hurt'); const x = s.x, y = s.y - s.z; GAME.fxFn(0.3, (c, q) => ART.FX && ART.FX.hitSpark(c, x, y, q, 'white')); GAME.sfx('tink'); }
      }
      if (f.hp <= 0) { p.familiars = p.familiars.filter((x) => x !== f); const x = f.x, y = f.y - f.z; GAME.fxFn(0.4, (c, q) => ART.FX && ART.FX.poof(c, x, y, q, 0.8, 7)); return; }
      if (f.anim === 'hurt' && f.st > 0.3) f.play('idle');
      f.cd -= dt;
      if (p.aim && f.cd <= 0 && !p.dead) { f.cd = 1.35; GAME.shoot(f.x, f.y, dirAng(p.aim), 380, { team: 'player', dmg: Math.max(1, p.stats.damage * 0.4), r: 4.5, z: f.z, range: 280, kind: 'hero', owner: f, knock: 60 }); }
    },
  });
  // shields become souls for Vesper
  for (const [id, amt] of [['shield', 2], ['shield_half', 1]]) {
    const d = GAME.Pickups.defs[id]; if (!d || !d.collect) continue;
    const orig = d.collect;
    d.collect = (pk, p) => { if (p && p.rules && p.rules.soulPay) { p.souls = Math.min(99, (p.souls || 0) + amt); GAME.sfx('heart'); return true; } return orig(pk, p); };
  }

  /* ------------------------------------------------------------ rules: pickups */
  const PK = GAME.Pickups.defs;
  const rules = (p) => (p && p.rules) || {};
  // PHANTOM can't hold hearts or shields
  for (const id of ['health', 'health_half', 'shield', 'shield_half']) {
    const d = PK[id]; if (!d || !d.collect) continue;
    const orig = d.collect;
    d.collect = (pk, p) => (rules(p).noHearts ? false : orig(pk, p));
  }
  // BROKER: every credit repairs one hull cell first; the rest is money
  for (const [id, amt] of [['credit_1', 1], ['credit_5', 5], ['credit_10', 10]]) {
    const d = PK[id]; if (!d || !d.collect) continue;
    const orig = d.collect;
    d.collect = (pk, p) => {
      if (rules(p).coins && p.hp < p.maxHp) {
        const heal = Math.min(amt, p.maxHp - p.hp); p.hp += heal;
        const rest = amt - heal; if (rest > 0) p.credits = Math.min(99, p.credits + rest);
        GAME.sfx('heart'); GAME.sfx('coin'); return true;
      }
      return orig(pk, p);
    };
  }
  // hearts drop as credits for the droid (and for the ghost, who can't use them)
  const spawn = GAME.spawnPickup;
  GAME.spawnPickup = (type, x, y, o) => {
    const R = rules(G.player);
    if ((R.coins || R.noHearts) && (type === 'health' || type === 'health_half')) type = R.noHearts && type === 'health' ? 'credit_5' : 'credit_1';
    if (R.noHearts && (type === 'shield' || type === 'shield_half')) type = 'credit_1';
    return spawn(type, x, y, o);
  };

  /* ------------------------------------------------------------ FUSE: the bomb launcher
     Every volley goes through Player.fireVolley (so tri-shot, homing, etc. still
     apply), then each round becomes a bomb: slower, a low hop, and it blows up on
     whatever it touches (enemy, rock, wall) or where it lands. Its blast can't
     hurt Fuse, it breaks rocks, and it opens secret walls. Priority 9: it beats
     every other weapon item, so Fuse only ever fires bombs. */
  GAME.Weapons.define('launcher', {
    priority: 9,
    update(p, dt, aim) {
      if (!aim || p.fireCd > 0) return;
      p.fireCd = 1 / p.stats.rate;
      GAME.Player.fireVolley(p, aim).forEach((s) => { bombRound(s, p); if (GAME.Combos && GAME.Combos.on()) GAME.Combos.bombRound(s, p); }); // smart: rocket bombs, Cluster / Sticky rounds
    },
  });
  function bombRound(s, p) {
    s.vx *= 0.62; s.vy *= 0.62; s.accel = 0; s.r = Math.max(s.r, 7.5); s.knock = 60;
    s.range = Math.min(s.range, p.stats.range * 0.9);
    const z0 = s.z, prev = s.onUpdate, spin = (Math.random() < 0.5 ? -1 : 1) * 9;
    s.onUpdate = (s, dt) => { if (prev) prev(s, dt); if (s.traveled <= s.range) s.z = z0 + Math.sin(Math.PI * A.clamp(s.traveled / s.range)) * 16; };
    s.draw = (c, s) => ART.CREW_FX && ART.CREW_FX.bombRound(c, s.x, s.y - s.z, s.t, spin, s.r / 7.5);
    s.onEnd = (s, why) => {
      if (why === 'deflect') return;
      GAME.explode(s.x, s.y, { r: 60 * A.clamp(s.r / 7.5, 1, 1.8), dmg: s.dmg * 1.6, playerDmg: 0, scale: 0.72, shake: 0.18, hitstop: 0, name: 'a bomb round' });
    };
  }

  C.bombRound = bombRound; // combos.js builds Fuse's mega bomb from it

  /* ------------------------------------------------------------ FORGE: armor is damage */
  function forgeDamage(p) {
    const m = 0.8 + 0.1 * Math.floor((p.shields || 0) + 1e-6);
    if (p.innate && p.innate.mult.damage !== m) { p.innate.mult.damage = m; GAME.Player.recalc(); }
  }
  // every cleared room drops half an armor heart (on top of anything else)
  function forgeDrop(p, room) {
    const free = !GAME.blockedAt(548, 322, 12, {}), x = free ? 548 : p.x + 24, y = free ? 322 : p.y + 10;
    GAME.spawnPickup('shield_half', x, y, { vx: 40, vy: -20 });
  }
  C.forgeMult = (shields) => 0.8 + 0.1 * Math.floor((shields || 0) + 1e-6);

  /* ------------------------------------------------------------ FIELD MEDKIT (Bulwark's active) */
  GAME.Items.define('field_medkit', {
    art: 'item.field_medkit', name: 'Field Medkit', effect: 'Heal one heart', kind: 'active',
    active: {
      max: 4,
      use(p) {
        if (p.hp >= p.maxHp) { GAME.sfx('deny'); return false; }
        p.hp = Math.min(p.maxHp, p.hp + 1); GAME.sfx('heart');
        const x = p.x, y = p.y;
        GAME.fxFn(0.6, (c, q) => ART.FX && ART.FX.sparkle(c, x, y - 34, q, 3));
        if (GAME.UI) GAME.UI.banner('FIELD MEDKIT', 'Patched up');
      },
    },
  });

  /* ------------------------------------------------------------ BUDDY (Wire's drone) */
  GAME.Familiars.define('buddy', {
    art: 'familiar.buddy', conga: false,
    init(f) { f.z = 0; f.aimDir = 'down'; f.loose = true; f.atkT = 0; },
    update(f, dt) {
      const p = G.player; const aim = p.aim;
      if (aim) f.aimDir = aim;
      const v = GAME.DIRV[f.aimDir];
      const tx = aim ? p.x + v[0] * 40 : p.x - 24, ty = aim ? p.y + v[1] * 34 + 3 : p.y - 8;
      const k = Math.min(1, dt * 9); f.x += (tx - f.x) * k; f.y += (ty - f.y) * k;
      f.atkT = Math.max(0, f.atkT - dt);
      f.dir = f.aimDir;
      f.play(f.atkT > 0 ? 'attack' : aim ? 'aim' : 'idle');
    },
  });
  // where Buddy's rounds leave from (ground point + height)
  C.droneMuzzle = (p, aim) => {
    const f = p.drone; if (!f) return null;
    const v = GAME.DIRV[aim || f.aimDir || 'down'];
    return { x: f.x + v[0] * 13, y: f.y + Math.max(0, v[1]) * 4, z: 30 - v[1] * 3 };
  };
})();
