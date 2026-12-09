/* =====================================================================
   TESTBED — one room for testing gameplay modules in isolation.
   testbed.html?enemies=buzzlet,shambler*2&boss=gorger&items=tri_barrel,seeker
     &theme=hive&layout=ring&god=1&auto=1&champ=1&t=8
   char=hollow : play as a crew member (their full kit), items are given on top, in order
   dummies=3  : training dummies (stand still, never die, never attack) above the hero
   loop=1     : once the enemies (and boss) are all dead, a new wave spawns after 1.5 s
   auto=1 : bot moves in circles and fires at the nearest enemy (for headless runs)
   god=1  : player can't die · t= : headless screenshot hint (no effect in browser)
   The HUD shows the weapon, key stats, DPS over the last 4 s, and items whose price is idle.
   Inside an iframe it also posts {type:'combolab', ...} to the parent 4x a second (combolab.html).
   window.TB exposes {G, GAME, log} for scripted checks.
   ===================================================================== */
(function () {
  const GAME = window.GAME, G = GAME.G, ART = window.ART;
  const LAYOUTS = {
    none: [],
    ring: ['2,1,crate', '10,1,crate', '2,5,egg', '10,5,barrel', '6,3,metal'],
    pits: ['3,2,pit', '4,2,pit', '8,4,pit', '9,4,pit', '6,1,canister', '1,3,vent', '11,3,spikes'],
    rocks: ['1,1,rubble', '2,1,rubble', '10,5,rubble', '11,5,rubble', '4,3,heavy', '8,3,crate', '6,5,grate'],
  };
  const DUMMY_AT = [[480, 200], [380, 232], [580, 232], [430, 150], [530, 150], [320, 170], [640, 170]];
  const DPS_WINDOW = 4;
  GAME.Testbed = {
    log: [],
    start(canvas, q) {
      G.run = { seed: 1, floorNum: +(q.get('floor') || 1), kills: 0, hits: 0, time: 0, itemsTaken: [], lootRng: GAME.RNG(7) };
      const C = GAME.Characters, ch = q.get('char'), crew = ch && C && C.defs[ch];
      G.player = GAME.Player.create(crew ? crew.skin || ch : q.get('skin') || 'ranger');
      if (crew) C.apply(G.player, ch, 1);
      G.player.credits = 15; G.player.grenades = 5; G.player.keys = 3;
      const theme = q.get('theme') || 'hangar';
      const room = GAME.makeRoom({ id: 'test', theme, type: q.get('boss') ? 'boss' : 'normal', seed: 5 });
      (LAYOUTS[q.get('layout') || 'ring'] || []).forEach((s) => { const [tx, ty, type] = s.split(','); room.grid[+ty][+tx] = { type, hp: (GAME.TILES[type].hp || 1), variant: 0, mode: type === 'spikes' ? 'cycle' : undefined }; });
      ['top', 'right', 'bottom', 'left'].forEach((side) => (room.doors[side] = { type: 'normal', to: null }));
      const free = GAME.freeTiles({ room, awayFrom: { x: 480, y: 420 }, minDist: 160 });
      const list = (q.get('enemies') || '').split(',').filter(Boolean).flatMap((s) => { const [t, n] = s.split('*'); return Array(+(n || 1)).fill(t); });
      const champion = q.get('champ') === '1';
      list.forEach((type, i) => { const f = free[(i * 7 + 3) % free.length]; room.spawns.push({ type, x: f.x, y: f.y, champion }); });
      if (q.get('boss')) room.spawns.push({ type: q.get('boss'), x: 480, y: 230 });
      G.player.x = 480; G.player.y = 440;
      G.mode = 'play';
      GAME.enterRoom(room);
      if (G.mode === 'intro') G.mode = 'play';
      for (let i = 0, n = +(q.get('dummies') || 0); i < n; i++) this.dummy(...DUMMY_AT[i % DUMMY_AT.length]);
      this.wave = { list, boss: q.get('boss'), champion, free, loop: q.get('loop') === '1', wait: null };
      (q.get('items') || '').split(',').filter(Boolean).forEach((id) => { GAME.Player.give(id); G.player.lockT = 0; });
      if (q.get('active')) { GAME.Player.give(q.get('active')); G.player.lockT = 0; G.player.active.charge = 99; }
      if (q.get('god') === '1') { const orig = GAME.damagePlayer; GAME.damagePlayer = (a, s) => { const r = orig(a, s); if (G.player.hp <= 0) { G.player.hp = 3; G.player.dead = false; } return r; }; }
      // DPS: every point of damage dealt (hits, blasts, poison and burn ticks) goes through tallyDamage
      this.hits = [];
      const tally = GAME.tallyDamage;
      GAME.tallyDamage = (e, d) => { this.hits.push([G.t, e.dummy ? d : Math.min(d, Math.max(0, e.hp))]); return tally(e, d); };
      if (q.get('auto') === '1') this.bot();
      window.TB = { G, GAME, log: this.log };
      if (q.get('sim')) GAME.simulate(+q.get('sim'));
    },
    // a training dummy: stands still, never dies, never attacks
    dummy(x, y) {
      const e = GAME.spawnEnemy('shambler', x, y, { active: true, noPoof: true });
      e.def = Object.assign({}, e.def, { update: (e) => { e.vx = 0; e.vy = 0; e.x = x; e.y = y; } });
      e.hp = e.maxHp = 1e6; e.contact = 0; e.dummy = true; e.noDrop = true;
      return e;
    },
    dps() {
      const t0 = G.t - DPS_WINDOW; this.hits = this.hits.filter((h) => h[0] > t0 - 1);
      const sum = this.hits.reduce((s, h) => s + (h[0] > t0 ? h[1] : 0), 0);
      return sum / Math.min(DPS_WINDOW, Math.max(1, G.t));
    },
    // once a frame (testbed.html's UI.step)
    tick(dt) {
      if (!G.room || !G.player) return;
      for (const e of G.room.enemies) if (e.dummy && !e.dead && e.hp < 5e5) e.hp = 1e6;
      const W = this.wave;
      if (W && W.loop && (W.list.length || W.boss) && !G.room.enemies.some((e) => !e.dead && !e.dummy)) {
        W.wait = W.wait == null ? 1.5 : W.wait - dt;
        if (W.wait <= 0) {
          W.wait = null;
          W.list.forEach((type, i) => { const f = W.free[(i * 7 + 3 + ((G.t * 10) | 0)) % W.free.length]; GAME.spawnEnemy(type, f.x, f.y, { champion: W.champion }); });
          if (W.boss) GAME.spawnEnemy(W.boss, 480, 230, {});
        }
      }
      this.postT = (this.postT || 0) - dt;
      if (this.postT <= 0 && window.parent && window.parent !== window) {
        this.postT = 0.25;
        const p = G.player, s = p.stats, r2 = (x) => Math.round(x * 100) / 100;
        window.parent.postMessage({
          type: 'combolab', char: p.charId, weapon: p.weapon, items: p.items.slice(), active: p.active && p.active.id,
          dps: r2(this.dps()), stats: { damage: r2(s.damage), rate: r2(s.rate), range: Math.round(s.range), shotSpeed: r2(s.shotSpeed), size: r2(s.size), speed: r2(s.speed) },
          idle: (p.idleTied || []).map((d) => (d === p.innate ? `${p.charId} kit` : d.name || d.art || '?')),
        }, '*');
      }
    },
    bot() {
      const I = GAME.Input;
      I.move = () => { const t = G.t; return [Math.cos(t * 0.9) * 0.9, Math.sin(t * 1.3) * 0.7]; };
      I.aim = () => {
        const p = G.player, e = GAME.nearestEnemy && GAME.nearestEnemy(p.x, p.y);
        if (!e) return null;
        const dx = e.x - p.x, dy = e.y - p.y;
        return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      };
    },
    drawHud(c) {
      const p = G.player, D = ART.D, P = ART.P;
      if (ART.HUD) { ART.HUD.drawHearts(c, 20, 14, p.hp, p.maxHp, p.shields, G.t); ART.HUD.drawCounters(c, 20, 60, { credits: p.credits, grenades: p.grenades, keys: p.keys }, G.t); if (p.active) ART.HUD.drawActive(c, 860, 14, p.active.charge, p.active.max, G.t, GAME.Items.defs[p.active.id] && GAME.Items.defs[p.active.id].art); }
      const boss = G.room && G.room.enemies.find((e) => e.boss && !e.dead);
      if (boss && ART.HUD) ART.HUD.drawBossBar(c, 480, 548, 420, Math.max(0, boss.hp / boss.maxHp), Math.max(0, boss.hp / boss.maxHp), G.t, boss.def.name || boss.type);
      const foes = G.room ? G.room.enemies.filter((e) => !e.dead) : [], nd = foes.filter((e) => e.dummy).length;
      const live = foes.filter((e) => !e.dummy).map((e) => `${e.type}:${Math.ceil(e.hp)}`).join(' ') + (nd ? `  dummies x${nd}` : '');
      D.label(c, live.slice(0, 120), 480, 26, 10, P.cream.d);
      const s = p.stats, idle = (p.idleTied || []).map((d) => (d === p.innate ? `${p.charId} kit` : d.name || '?'));
      D.label(c, `${p.charId || p.skin} · ${p.weapon} · dmg ${s.damage.toFixed(2)} · rate ${s.rate.toFixed(2)} · range ${Math.round(s.range)} · DPS ${this.dps().toFixed(1)}`, 480, 40, 9, P.cream.dd);
      D.label(c, `${p.items.join(', ')}${idle.length ? '   ·   price idle: ' + idle.join(', ') : ''}`.slice(0, 150), 480, 52, 8, P.cream.dd);
    },
  };
  GAME.UI = GAME.UI || null;
})();
