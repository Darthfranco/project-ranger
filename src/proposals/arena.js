/* =====================================================================
   PROPOSALS · ARENA — special test games for the proposed content.
   arena.html?stage=phalanx|prismid|shroud|tumbler|psion|foundry|cryo|
                    overgrowth|harrower|crucible|gauntlet
              &char=ranger  &god=1  &elite=1 (champion enemies)
              &map=<map id> (play an enemy stage on another map)
   Keys: WASD move · arrows shoot · E grenade · SPACE active item
         R restart stage · N next stage · B previous · G god mode · ESC back
   Uses the real engine (core/player/items/weapons...) with the UI swapped
   for this small HUD, like testbed.html. Nothing here touches a real run.
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P, K = ART.NEXT, NX = GAME.NEXT;
  const G = GAME.G;
  const PI = Math.PI;

  const STAGES = {
    phalanx: { title: 'PHALANX', sub: 'shield bruiser', map: 'foundry', waves: [['phalanx', 'phalanx'], ['phalanx', 'psion', 'phalanx']],
      tips: ['Its shield blocks everything from the front — and it turns slowly.', 'Circle it and shoot the flank, or lob a grenade (E) over the shield.'] },
    prismid: { title: 'PRISMID', sub: 'crystal beam turret', map: 'cryo', waves: [['prismid', 'prismid'], ['prismid', 'tumbler', 'prismid']],
      tips: ['A dashed line tracks you while it charges, then the beam sweeps.', 'Duck behind a cryo pod or ice block: cover stops the beam.'] },
    shroud: { title: 'SHROUD', sub: 'veil support', map: 'overgrowth', waves: [['shroud', 'phalanx'], ['shroud', 'tumbler', 'shroud', 'psion']],
      tips: ['A veiled ally takes NO damage while the tether holds.', 'Kill the Shroud first — or drag the fight until the tether stretches.'] },
    tumbler: { title: 'TUMBLER', sub: 'rolling pill-bug', map: 'foundry', waves: [['tumbler', 'tumbler'], ['tumbler', 'tumbler', 'prismid']],
      tips: ['Curled up it shrugs off shots. It ricochets three times, then sits DIZZY.', 'Dizzy = double damage. Then dodge the spike spray.'] },
    psion: { title: 'PSION', sub: 'blink caster', map: 'overgrowth', waves: [['psion', 'psion'], ['psion', 'phalanx', 'psion']],
      tips: ['A shimmer on the floor shows where it will land — be ready there.', 'Kill it while the sigil spins: the rounds die with it.'] },
    foundry: { title: 'THE SLAG FOUNDRY', sub: 'map · mixed waves', map: 'foundry', waves: [['phalanx', 'tumbler'], ['prismid', 'psion', 'tumbler'], ['phalanx', 'shroud', 'prismid']],
      tips: ['Grates erupt in a rolling pattern — the glow comes first.', 'Belts drag you; slag blocks walking but not shots.'] },
    cryo: { title: 'THE CRYO VAULT', sub: 'map · mixed waves', map: 'cryo', waves: [['tumbler', 'psion'], ['prismid', 'prismid', 'phalanx'], ['shroud', 'tumbler', 'psion', 'phalanx']],
      tips: ['On the ice you keep your momentum — steer early.', 'Frost clouds slow you (and freeze enemies). Shoot a cryo pod next to a crowd.'] },
    overgrowth: { title: 'THE SPORE GARDEN', sub: 'map · mixed waves', map: 'overgrowth', waves: [['phalanx', 'psion'], ['tumbler', 'shroud', 'phalanx'], ['psion', 'psion', 'prismid', 'shroud']],
      tips: ['Snapjaws bite a beat after you step on them — keep moving.', 'Pop a spore pod near enemies: the cloud poisons them too.'] },
    crucible: { title: 'THE CRUCIBLE', sub: 'boss · furnace beetle', map: 'crucible_arena', boss: 'crucible',
      tips: ['Stand clear of the marked lane: it charges to the wall and gets STUNNED (+50% dmg).', 'The slam ring has one gap. At half health the armor bursts and the grates wake up.'] },
    harrower: { title: 'THE HARROWER', sub: 'boss · mantis assassin', map: 'harrower_arena', boss: 'harrower',
      tips: ['Red lane = tail lash. A shimmer behind you = she blinks in and cross-slashes.', 'At half health she splits: the clones cast NO SHADOW.'] },
    rimemaw: { title: 'THE RIMEMAW', sub: 'boss · cryo vault guardian', map: 'rimemaw_arena', boss: 'rimemaw',
      tips: ['Slams raise ice walls: hide behind them from the lure ray. Shoot blooms before they burst.', 'Shatter a pod at its shoulders to freeze it. At half health it burrows: a magenta ring marks where it erupts.'] },
    queen: { title: 'THE HIVE QUEEN', sub: 'final boss · reimagined', map: 'queen_throne', boss: 'hive_queen',
      tips: ['Big attacks leave her open: punish the landings. Her sniper stinger hits for a full heart.', 'Stand in front of an egg cluster: a lunge or swoop that hits one gets her stuck. Bar empty? Not quite over...'] },
  };
  const ORDER = ['phalanx', 'prismid', 'shroud', 'tumbler', 'psion', 'foundry', 'cryo', 'overgrowth', 'crucible', 'rimemaw', 'harrower', 'queen'];
  const GAUNTLET = ['phalanx', 'prismid', 'tumbler', 'shroud', 'psion', 'crucible', 'rimemaw', 'harrower', 'queen'];
  NX.STAGES = STAGES; NX.ORDER = ORDER;

  const Arena = (NX.Arena = {
    q: null, stage: null, n: 0, god: false, state: 'play', t0: 0, endT: 0, bannerT: 0, gauntlet: null,
    start(canvas, q) {
      this.q = q;
      this.god = q.get('god') === '1';
      // god mode: you still flash and lose the heart, then it comes back
      const orig = GAME.damagePlayer;
      GAME.damagePlayer = (a, s) => { const r = orig(a, s); if (Arena.god && G.player && G.player.hp <= 0.5) { G.player.hp = G.player.maxHp; G.player.dead = false; } return r; };
      const st = q.get('stage') || 'phalanx';
      if (st === 'gauntlet') { this.gauntlet = { i: 0, hits: 0, time: 0 }; this.load(GAUNTLET[0]); }
      else this.load(STAGES[st] ? st : 'phalanx');
      window.addEventListener('message', (ev) => { const m = ev.data || {}; if (m.type === 'arena' && m.stage) this.load(m.stage); if (m.type === 'arena' && m.god != null) this.god = !!m.god; });
    },
    load(id) {
      const S = STAGES[id]; this.stage = id; this.n++; this.paused = false;
      const q = this.q, mapId = (!S.boss && q.get('map') && K.MAPS[q.get('map')]) ? q.get('map') : S.map;
      G.run = { seed: 1, floorNum: 1, kills: 0, hits: 0, time: 0, itemsTaken: [], lootRng: GAME.RNG(7 + this.n), damage: 0 };
      const C = GAME.Characters, ch = q.get('char'), crew = ch && C && C.defs[ch];
      G.player = GAME.Player.create(crew ? crew.skin || ch : 'ranger');
      if (crew) C.apply(G.player, ch, 1);
      G.player.grenades = Math.max(G.player.grenades || 0, 3); G.player.keys = 1;
      const room = NX.buildRoom(mapId, { n: this.n, seed: 11 + this.n, type: S.boss ? 'boss' : 'normal' });
      room.isArena = true;
      const elite = q.get('elite') === '1';
      if (S.boss) room.spawns.push({ type: S.boss, x: 480, y: { crucible: 230, rimemaw: 250, hive_queen: 280 }[S.boss] || 220 });
      else {
        const waves = S.waves.map((w) => this.place(room, w, elite));
        waves[0].forEach((s) => room.spawns.push(s));
        room.nxWaves = waves.slice(1);
        room.waves = room.nxWaves.map(() => [{ type: 'nx_wave', x: 480, y: 300 }]);
      }
      G.player.x = 480; G.player.y = 486; G.player.vx = G.player.vy = 0;
      G.mode = 'play';
      GAME.enterRoom(room);
      G.mode = 'play'; G.intro = null; // skip the boss card: the arena shows its own
      this.wave = 1; this.waves = S.boss ? 1 : S.waves.length;
      this.state = 'play'; this.t0 = G.t; this.bannerT = G.t; this.endT = 0;
      if (window.parent !== window) window.parent.postMessage({ type: 'arena-stage', stage: id }, '*');
    },
    // spread a wave over free tiles (beam turrets prefer the far rows)
    place(room, list, champion) {
      const far = NX.spawnSpots(room, { awayFrom: { x: 480, y: 480 }, minDist: 230, ice: true });
      const top = far.filter((f) => f.ty <= 2);
      const rng = GAME.RNG(this.n * 13 + list.length);
      const pick = (arr) => { if (!arr.length) return null; const i = Math.floor(rng() * arr.length); return arr.splice(i, 1)[0]; };
      return list.map((type) => {
        const f = (type === 'prismid' ? pick(top) : null) || pick(far) || { x: 480, y: 200 };
        // don't stand two on neighbouring tiles
        for (let i = far.length - 1; i >= 0; i--) if (Math.abs(far[i].tx - (f.tx ?? -9)) <= 1 && Math.abs(far[i].ty - (f.ty ?? -9)) <= 1) far.splice(i, 1);
        return { type, x: f.x, y: f.y, champion };
      });
    },
    next(dir = 1) {
      if (this.gauntlet) { this.gauntlet.i = Math.min(GAUNTLET.length - 1, Math.max(0, this.gauntlet.i + dir)); return this.load(GAUNTLET[this.gauntlet.i]); }
      const i = ORDER.indexOf(this.stage); this.load(ORDER[(i + dir + ORDER.length) % ORDER.length]);
    },
    tick(dt) {
      const I = GAME.Input;
      if (I.hit('r')) { if (this.gauntlet && this.state === 'dead') { this.gauntlet = { i: 0, hits: 0, time: 0 }; return this.load(GAUNTLET[0]); } return this.load(this.stage); }
      if (I.hit('n')) return this.next(1);
      if (I.hit('b')) return this.next(-1);
      if (I.hit('p')) this.paused = !this.paused;
      if (this.pauseWhen && this.pauseWhen()) { this.paused = 'snap'; this.pauseWhen = null; }
      if (I.hit('g')) { this.god = !this.god; if (window.parent !== window) window.parent.postMessage({ type: 'arena-god', god: this.god }, '*'); }
      if (I.hit('escape') && window.parent !== window) window.parent.postMessage({ type: 'arena-close' }, '*');
      if (!G.room || !G.player) return;
      if (this.state === 'play' && G.room.cleared && !G.room.enemies.some((e) => !e.dead)) {
        this.state = 'clear'; this.endT = G.t; GAME.sfx('clear');
        if (this.gauntlet) { this.gauntlet.hits += G.run.hits; this.gauntlet.time += G.run.time; }
      }
      if (this.state === 'clear' && this.gauntlet && G.t - this.endT > 3.2) {
        if (this.gauntlet.i < GAUNTLET.length - 1) this.next(1); else this.state = 'won';
      }
    },
    // phase notches on the boss bar, and a stagger (poise) bar under it, for bosses that have them
    drawPoise(c, boss, t) {
      const ix = 276, iw = 420, ex = boss.extra || {};
      for (const m of (ex.marks || boss.def.phaseMarks || [])) {
        const x = ix + iw * m, past = boss.hp / boss.maxHp < m;
        D.solid(c, (cc) => { cc.moveTo(x - 4, 561); cc.lineTo(x + 4, 561); cc.lineTo(x, 554); cc.closePath(); }, past ? { dd: '#2a2530', d: '#3b3542', b: '#56505e', l: '#6d6776', ll: '#8a8492' } : { dd: '#3a3028', d: '#6b5b48', b: '#c9b79a', l: '#ece0c6', ll: '#fff8e8' }, { k: 0.6, h: 0.3, lw: 1.4 });
      }
      if (ex.poise == null) return;
      const q = A.clamp(ex.poise), x0 = 480, w = 696 - x0, y = 531, stag = ex.stag;
      c.beginPath(); D.rr(c, x0 - 1, y - 1, w + 2, 7, 3.5); c.fillStyle = 'rgba(10,8,14,0.9)'; c.fill();
      if (stag) { c.beginPath(); D.rr(c, x0, y, w, 5, 2.5); c.fillStyle = `rgba(255,214,90,${0.55 + 0.45 * Math.sin(t * 14)})`; c.fill(); }
      else if (ex.plock) { c.beginPath(); D.rr(c, x0, y, w, 5, 2.5); c.fillStyle = 'rgba(120,110,130,0.45)'; c.fill(); }
      else if (q > 0) { c.beginPath(); D.rr(c, x0, y, w * q, 5, 2.5); c.fillStyle = q > 0.8 ? '#ffe27a' : '#d9b04e'; c.fill(); }
      D.label(c, stag ? 'STAGGERED!' : 'STAGGER', x0 - 6, y + 3, 7.5, stag ? '#ffe27a' : P.cream.d, 'right');
    },
    drawHud(c) {
      const p = G.player, H = ART.HUD, S = STAGES[this.stage], t = G.t;
      if (!p || !H) return;
      H.drawHearts(c, 20, 14, p.hp, p.maxHp, p.shields, t);
      if (H.drawCounters) H.drawCounters(c, 20, 60, { credits: p.credits, grenades: p.grenades, keys: p.keys }, t);
      if (p.active && H.drawActive) H.drawActive(c, 860, 14, p.active.charge, p.active.max, t, GAME.Items.defs[p.active.id] && GAME.Items.defs[p.active.id].art);
      // stage plate
      D.label(c, S.title, 22, 546, 12, P.cream.b, 'left');
      const status = S.boss ? (this.gauntlet ? `GAUNTLET ${this.gauntlet.i + 1}/${GAUNTLET.length}` : 'BOSS TEST') : `WAVE ${Math.max(1, Math.min(this.waves, this.wave))}/${this.waves}${this.gauntlet ? `  ·  GAUNTLET ${this.gauntlet.i + 1}/${GAUNTLET.length}` : ''}`;
      D.label(c, status, 22, 562, 8.5, P.cream.dd, 'left');
      // boss bar
      const boss = G.room && G.room.enemies.find((e) => e.boss && !e.dead);
      if (boss) { const f = Math.max(0, boss.hp / boss.maxHp); this.lag = this.lag == null ? f : Math.max(f, this.lag - 0.3 * G.dt); H.drawBossBar(c, 480, 548, 440, f, this.lag, t, (boss.extra && boss.extra.title) || boss.def.name); this.drawPoise(c, boss, t); }
      else this.lag = null;
      // tips (fade after a while; hold T to show again)
      const age = t - this.t0, showTips = age < 9 || GAME.Input.down.has('t');
      if (showTips) {
        const a = GAME.Input.down.has('t') ? 1 : 1 - A.seg(age, 7.5, 9);
        c.save(); c.globalAlpha = a;
        // over the top wall, never over the floor where the telegraphs are
        c.fillStyle = 'rgba(10,8,14,0.8)'; c.beginPath(); D.rr(c, 200, 6, 560, 38, 8); c.fill();
        S.tips.forEach((line, i) => D.label(c, line, 480, 19 + i * 14, 9, i ? P.cream.d : P.cream.b));
        c.restore();
      }
      // controls + god
      if (this.paused === true) D.label(c, 'PAUSED · P to resume', 480, 300, 16, P.cream.l);
      D.label(c, 'R restart · N next · B back · P pause · G god' + (this.god ? ' (ON)' : '') + ' · hold T tips · ESC menu', 940, 568, 8, this.god ? P.gold.l : P.cream.dd, 'right');
      if (p.onIce) D.label(c, 'ICE', p.x, p.y + 16, 8, '#c4ecfa');
      if (p.frosted) D.label(c, 'SLOWED', p.x, p.y + 16, 8, '#9fd8f4');
      // banners
      const bq = (t - this.bannerT) / 2.4;
      if (bq < 1 && H.drawBanner) H.drawBanner(c, 480, 150, S.title, S.sub.toUpperCase(), bq);
      if (this.state === 'clear' || this.state === 'won') {
        const q = Math.min(0.5, (t - this.endT) / 2.4);
        const tm = G.run.time, mm = Math.floor(tm / 60), ss = String(Math.floor(tm % 60)).padStart(2, '0');
        const g = this.gauntlet;
        if (this.state === 'won') { const gt = g.time, gm = Math.floor(gt / 60), gs = String(Math.floor(gt % 60)).padStart(2, '0'); H.drawBanner(c, 480, 210, 'GAUNTLET CLEAR', `${gm}:${gs} · ${g.hits} hits taken · R to run it again`, 0.5); }
        else H.drawBanner(c, 480, 210, 'STAGE CLEAR', `${mm}:${ss} · ${G.run.hits} hit${G.run.hits === 1 ? '' : 's'} taken · ${g ? 'next stage…' : 'N next · R again'}`, q);
      }
      if (this.state === 'dead') {
        c.save(); c.fillStyle = 'rgba(6,4,10,0.55)'; c.fillRect(0, 0, 960, 576); c.restore();
        H.drawBanner(c, 480, 250, 'DOWN', `${p.lastHitBy ? 'by ' + p.lastHitBy + ' · ' : ''}R to retry · G for god mode`, 0.5);
      }
    },
    showDeath() { if (this.state === 'play') this.state = 'dead'; },
  });

  // between waves: a hidden timer that holds the room for a beat, then drops the next wave in
  GAME.Enemies.define('nx_wave', {
    art: 'none', hp: 1, r: 1, flying: true, contact: 0,
    init(e) { e.hidden = true; e.noMove = true; e.steer = true; e.data.t = 1.1; },
    update(e, dt) {
      e.data.t -= dt;
      if (e.data.t <= 0 && !e.data.done) {
        e.data.done = true;
        const w = (G.room.nxWaves || []).shift() || [];
        w.forEach((s) => GAME.spawnEnemy(s.type, s.x, s.y, { champion: s.champion }));
        Arena.wave++;
        e.dead = true; e.deathT = 99;
      }
    },
  });
})();
