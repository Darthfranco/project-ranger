/* =====================================================================
   NEXT BOSS AI — the floor 3-4 guardians (Harrower, Crucible; the Rimemaw
   is further down). Built like src/game/bosses.js (acts +
   telegraph-first attacks, enrage at a health threshold).

   THE HARROWER (mantis assassin) — Hades' Megaera / Hecate, Gungeon spirals
     lash     locks a line toward you (red lane), the tail snaps along it
     blink    a shimmer marks the spot BEHIND you; she blinks in and
              cross-slashes (red X), the slash flings 4 (later 8) barbs
     spiral   shrieks: a 2-arm (later 3-arm) spiral of rounds
     PHASE 2 (50%): mirror-brood — two clones that lash with her. Clones
              die in a hit or two and CAST NO SHADOW. She re-broods every 14 s.

   THE CRUCIBLE (furnace beetle) — Hades' Asterius, Gungeon's Ammoconda/
   High Dragun bullet walls
     rush     marks a lane to the wall, charges down it; hitting the wall
              stuns it for ~2 s (it takes +50% damage) and shakes rocks loose
     mortar   lobs slag globs at you; they leave burning slag pools
     slam     jumps; a ring of rounds with ONE gap — find the gap
     breath   sweeps a stream of rounds across you
     PHASE 2 (50%): the armor bursts off — faster, rush chains twice,
              slam fires a second ring, and the arena's grates come alive

   THE RIMEMAW (thawed vault specimen) — Hades' Lernie (anchored, escalates),
   Hades II Scylla's spotlight, Gungeon's Beholster beam + bullet blooms
     slam     claw-slams a marked lane: ice spikes erupt along it and the far
              end freezes into cover (breakable, thaws after ~7 s)
     lure     its lure fixes a burning spot on the floor that chases you —
              slower than you run; cover catches the ray (and gets chipped)
     spit     shard blooms drift at you and burst into rings — or shoot them
              first and they shatter harmlessly
     roar     icicles fall on warn circles, two waves
     PHASE 2 (50%): the cyst shatters — it burrows under the floor between
              attacks and erupts somewhere new; slams fan out in three lanes
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P, K = ART.NEXT, BK = ART.BOSS_KIT;
  const G = GAME.G, FL = GAME.FL, E = GAME.Enemies;
  const PI = Math.PI, TAU = PI * 2;
  const { clamp, lerp, seg, smooth, easeOut } = A;
  const NX = (GAME.NEXT = GAME.NEXT || {});
  const CX = () => (FL.x0 + FL.x1) / 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  const pl = () => G.player;
  const angP = (x, y) => { const p = pl(); return p ? Math.atan2(p.y - y, p.x - x) : PI / 2; };
  const distP = (x, y) => { const p = pl(); return p ? Math.hypot(p.x - x, p.y - y) : 999; };
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  function shot(e, x, y, ang, speed, o = {}) { return GAME.shoot(x, y, ang, speed, Object.assign({ team: 'enemy', dmg: 0.5, kind: 'enemy', z: 26, owner: e, range: 1100, life: 7, r: 7 }, o)); }
  function setAct(e, name, anim) { const d = e.data; d.act = name; d.at = 0; d.f = {}; if (anim && e.art.states[anim]) e.play(anim); }
  const once = (e, k) => (e.data.f[k] ? false : (e.data.f[k] = true));
  const animP = (e) => { const st = e.art.states[e.anim]; return st ? clamp(e.st / st.dur) : 1; };
  function clampPos(e, mx, my, mb = 4) { e.x = clamp(e.x, FL.x0 + mx, FL.x1 - mx); e.y = clamp(e.y, FL.y0 + my, FL.y1 - mb); }
  // telegraphs (drawn under the actors)
  function warnZone(x, y, rx, ry, dur) { return GAME.fxFn(dur, (c, p) => BK.warnZone(c, x, y, rx, ry, G.t, seg(p, 0, 0.15) * (1 - seg(p, 0.92, 1))), { under: true }); }
  function warnLane(x, y, ang, L, w, dur, o = {}) {
    return GAME.fxFn(dur, (c, p) => {
      const a = seg(p, 0, 0.12) * (1 - seg(p, 0.9, 1)), pul = 0.5 + 0.5 * Math.sin(G.t * 18);
      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha *= a;
      c.beginPath(); D.rr(c, 0, -w / 2, L, w, w / 2); c.fillStyle = `rgba(${P.enemyShot.rgb},${0.12 + 0.1 * pul})`; c.fill();
      c.setLineDash([10, 7]); c.lineDashOffset = -G.t * 40; c.lineWidth = 2.2; c.strokeStyle = `rgba(${P.enemyShot.rgb},${0.6 + 0.35 * pul})`; c.stroke(); c.setLineDash([]);
      if (o.fill) { c.beginPath(); D.rr(c, 0, -w / 2, L * smooth(p), w, w / 2); c.fillStyle = `rgba(${P.enemyShot.rgb},0.16)`; c.fill(); }
      c.restore();
    }, { under: true });
  }
  function warnX(x, y, L, w, dur) {
    return GAME.fxFn(dur, (c, p) => {
      const a = seg(p, 0, 0.12) * (1 - seg(p, 0.92, 1)), pul = 0.5 + 0.5 * Math.sin(G.t * 20);
      c.save(); c.translate(x, y); c.scale(1, 0.62); c.globalAlpha *= a;
      for (const r of [PI / 4, -PI / 4]) {
        c.save(); c.rotate(r);
        c.beginPath(); D.rr(c, -L, -w / 2, L * 2, w, w / 2); c.fillStyle = `rgba(${P.enemyShot.rgb},${0.2 + 0.14 * pul})`; c.fill();
        c.beginPath(); D.rr(c, -L * smooth(p), -w / 4, L * 2 * smooth(p), w / 2, w / 4); c.fillStyle = `rgba(${P.enemyShot.rgb},0.22)`; c.fill();
        c.setLineDash([10, 6]); c.lineDashOffset = -G.t * 40; c.lineWidth = 2.4; c.strokeStyle = `rgba(${P.enemyShot.rgb},${0.75 + 0.25 * pul})`;
        c.beginPath(); D.rr(c, -L, -w / 2, L * 2, w, w / 2); c.stroke(); c.setLineDash([]);
        c.restore();
      }
      c.restore();
    }, { under: true });
  }
  // a segment (lane) hit test against a player's body
  function laneHits(x, y, ang, L, w, q) {
    const vx = Math.cos(ang), vy = Math.sin(ang), rx = q.x - x, ry = q.y - 14 - y, along = rx * vx + ry * vy, perp = Math.abs(rx * vy - ry * vx);
    return along > -10 && along < L + 10 && perp < w / 2 + 8;
  }
  // distance from (x,y) along ang until the ground stops a walker (walls, solids, slag)
  function laneLen(x, y, ang, pad = 40) {
    const vx = Math.cos(ang), vy = Math.sin(ang);
    for (let L = 10; L < 1200; L += 10) {
      const px = x + vx * L, py = y + vy * L;
      if (px < FL.x0 + pad || px > FL.x1 - pad || py < FL.y0 + pad * 0.5 || py > FL.y1 - Math.max(6, pad * 0.8)) return L;
      const h = GAME.tileAt(px, py - 4), c = h.cell;
      if (c && !c.broken && (GAME.TILES[c.type].solid || GAME.TILES[c.type].pit)) return Math.max(10, L - pad * 0.6);
    }
    return 1200;
  }
  function hitJuice(c, e, fn) {
    const ex = e.extra, h = ex && ex.hitAt != null && !e.dead ? e.age - ex.hitAt : 9;
    if (!(h >= 0 && h < 0.2)) return fn();
    const q = h / 0.2, env = (1 - q) * (1 - q), w = Math.cos(q * PI * 2.4) * env, px = e.x, py = e.y - (e.hitY || 40);
    c.save(); c.translate(px + (ex.hitKx || 0) * 2.4 * env, py + (ex.hitKy || 0) * 1.4 * env); c.scale(1 + 0.05 * w, 1 - 0.05 * w); c.translate(-px, -py); fn(); c.restore();
  }
  function bossDraw(c, e, extra = {}) {
    const s = ART.makeState(e.art, e.anim, e.st, Object.assign({ fx: false, time: e.age, dir: e.dir, flash: e.flash > 0 ? 0.42 : 0 }, e.extra, extra));
    hitJuice(c, e, () => ART.draw(c, e.art, s, e.x, e.y - (e.z || 0), e.scale || 1));
  }
  function killMinions(group) { if (!G.room) return; G.room.enemies.forEach((m) => { if (!m.dead && m.data && m.data.minionOf === group) { m.noDrop = true; GAME.killEnemy(m); } }); }
  /* Floor tuning. A guardian's def.hp is tuned for a fresh character (the arena, floor 1).
     On a run it follows the floor it is met on, since floors 3 and 4 can be any of the three
     chapters: floor 3 x1.3 HP; floor 4 x2 HP and ELITE (its whole act clock runs 10% faster,
     gold aura, "ELITE" on the intro card and boss bar); floor 5, the Hive Queen, x1.8 HP. */
  const FLOOR_TUNE = { 3: { hp: 1.3 }, 4: { hp: 2, pace: 1.1, elite: true }, 5: { hp: 1.8 } };
  // testing aid shared with the arena: ?bosshp=0.2 scales boss HP
  const DBGK = +((location.search.match(/bosshp=([\d.]+)/) || [])[1] || 1);
  const hpScale = (e) => {
    const T_ = e.boss && FLOOR_TUNE[(G.run && G.run.floorNum) || 1];
    if (T_) {
      e.hp = e.maxHp = Math.round(e.maxHp * T_.hp);
      if (T_.pace) e.data.pace = T_.pace;
      if (T_.elite) { e.elite = true; e.title = 'ELITE ' + String(e.def.name).replace(/^THE /, ''); }
    }
    if (DBGK !== 1) e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * DBGK));
  };
  /* Live body hitboxes (shared with game_queen.js). A fixed hitR circle sits at one height,
     so rounds fired from beside a boss (they cruise ~20 px off the floor) slipped under it.
     With no hitR the engine builds an ellipse from GAME.bounds(), so for these bosses we
     serve a box over the body they actually draw. Art units (the engine applies e.scale);
     enemyBody() shrinks boxes by 0.86, so they are pre-grown. */
  const LIVE = {};
  const bounds0 = GAME.bounds;
  GAME.bounds = (id, state, o) => { const k = typeof id === 'string' ? id : id && id.id; return (k && LIVE[k]) || bounds0(id, state, o); };
  function bodyBox(e, x0, y0, x1, y1) {
    const g = 1 / 0.86, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = ((x1 - x0) / 2) * g, hy = ((y1 - y0) / 2) * g;
    LIVE[e.art.id] = { x0: cx - hx, x1: cx + hx, y0: cy - hy, y1: cy + hy };
  }

  /* ============================================================ THE HARROWER */
  const H_BODY = 70; // body center above the feet
  function harrowerLash(e, dmg) {
    const d = e.data, p = animP(e);
    if (once(e, 'aim')) {
      d.la = angP(e.x, e.y - 20); e.dir = Math.cos(d.la) >= 0 ? 'right' : 'left';
      d.lx = e.x + (e.dir === 'right' ? 16 : -16); d.ly = e.y - 20;
      d.lL = Math.min(380, laneLen(d.lx, d.ly + 20, d.la, 10) + 20);
      warnLane(d.lx, d.ly, d.la, d.lL, 46, e.art.states.lash.dur * 0.55 / (d.spd || 1), { fill: true });
    }
    if (p >= 0.45 && once(e, 'snap')) {
      GAME.sfx('laser'); GAME.shake(e.data.clone ? 0.12 : 0.3);
      for (const q of GAME.players()) if (!q.dead && laneHits(d.lx, d.ly, d.la, d.lL, 46, q)) GAME.asPlayer(q, () => GAME.damagePlayer(dmg, { name: e.data.clone ? 'the mirror-brood' : 'the Harrower\'s lash' }));
      // the snap whip-cracks a fan of barbs off the tip
      const tx = d.lx + Math.cos(d.la) * d.lL, ty = d.ly + Math.sin(d.la) * d.lL;
      GAME.fxFn(0.3, (c, q) => ART.FX && ART.FX.impact(c, tx, ty - 10, 'enemy', q, 4, d.la, 'wall'));
      if (!e.data.clone) { const n = 3; for (let i = 0; i < n; i++) shot(e, tx, ty + 20, d.la + PI + (i / (n - 1) - 0.5) * 1.2, 140, { z: 20 }); }
    }
  }
  function harrowerDef(clone) {
    return {
      art: 'boss.harrower', name: clone ? 'MIRROR-BROOD' : 'THE HARROWER', boss: !clone, hp: clone ? 3 : 240, r: 24, hitR: 38, hitY: H_BODY, mass: clone ? 3 : 7, contact: clone ? 0.5 : 1,
      init(e) {
        e.noMove = true; e.noDamp = true; e.steer = true; e.extra = e.extra || {}; e.dir = 'left';
        e.data.f = {}; e.data.n = 0; e.data.wait = clone ? rand(0.6, 1.4) : 1.6; e.data.clone = clone; e.data.spd = 1;
        if (clone) { e.extra.clone = true; e.ignoreClear = false; e.noSplat = true; e.noDrop = true; e.data.life = 10; }
        else { hpScale(e); e.bossGroup = 'harrower'; }
        setAct(e, 'stalk', 'move');
      },
      update(e, dt) {
        const d = e.data; d.at += dt;
        if (d.spd !== 1) e.st += dt * (d.spd - 1);
        const p = pl(); if (!p || p.dead) { e.play('idle', true); return; }
        if (clone) { d.life -= dt; if (d.life <= 0 && d.act === 'stalk') { e.noSplat = true; GAME.fxFn(0.4, (c, q) => ART.FX && ART.FX.poof(c, e.x, e.y - 50, q, 1.4)); e.dead = true; e.deathT = 99; return; } }
        // phase 2 at half health
        if (!clone && !d.p2 && e.hp <= e.maxHp * 0.5) { d.p2 = true; e.extra.p2 = true; d.spd = 1.05; setAct(e, 'enrage', 'enrage'); GAME.sfx('bossroar'); GAME.shake(0.6); return; }
        const face = () => { e.dir = p.x >= e.x ? 'right' : 'left'; };
        switch (d.act) {
          case 'stalk': {
            face(); e.play('move', true);
            const dist = distP(e.x, e.y), a = Math.atan2(p.y - e.y, p.x - e.x), want = clone ? 150 : 175;
            const k = dist > want + 30 ? 1 : dist < want - 40 ? -0.8 : 0, side = Math.sin(e.age * 0.8 + (clone ? 2 : 0)) * 0.6;
            e.vx = (Math.cos(a) * k - Math.sin(a) * side) * 105 * d.spd; e.vy = (Math.sin(a) * k + Math.cos(a) * side) * 80 * d.spd;
            GAME.moveEntity(e, dt); clampPos(e, 40, 40);
            if (d.at > d.wait) {
              d.n++;
              if (clone) { setAct(e, 'lash', 'lash'); break; }
              const clonesUp = G.room.enemies.some((m) => !m.dead && m.type === 'harrower_clone');
              if (d.p2 && !clonesUp && G.t > (d.broodAt || 0)) { setAct(e, 'brood', 'blink_out'); break; }
              const cycle = d.p2 ? ['lash', 'blink', 'spiral', 'blink', 'lash'] : ['lash', 'blink', 'lash', 'spiral'];
              const pick = cycle[d.n % cycle.length];
              setAct(e, pick, pick === 'blink' ? 'blink_out' : pick === 'spiral' ? 'spin' : 'lash');
            }
            break;
          }
          case 'lash':
            harrowerLash(e, clone ? 0.5 : 1);
            if (animP(e) >= 1) { setAct(e, 'stalk', 'move'); d.wait = clone ? rand(2.6, 3.6) : (d.p2 ? 1.4 : 1.8); }
            break;
          case 'blink': {
            // out -> (hidden) -> in behind you -> cross-slash
            if (d.phase == null) {
              d.phase = 'out';
              const vx = p.vx, vy = p.vy, m = Math.hypot(vx, vy);
              // behind you: against the way you're running, or (standing still) on your far side from her
              const fa = m > 30 ? Math.atan2(vy, vx) + PI : Math.atan2(p.y - e.y, p.x - e.x);
              // a wall in the way: try the flanks, then the near side (never land on top of you)
              for (const off of [0, PI / 2, -PI / 2, PI]) {
                d.bx = clamp(p.x + Math.cos(fa + off) * 105, FL.x0 + 60, FL.x1 - 60); d.by = clamp(p.y + Math.sin(fa + off) * 80, FL.y0 + 70, FL.y1 - 10);
                if (Math.hypot(d.bx - p.x, (d.by - p.y) * 1.3) > 80) break;
              }
              const T0 = (0.45 + 0.3) / d.spd;
              GAME.fxFn(T0, (c, q) => K.blinkMark(c, d.bx, d.by, easeOut(q), G.t), { under: true });
            }
            if (d.phase === 'out') { e.invuln = animP(e) > 0.5; if (animP(e) >= 1) { d.phase = 'gone'; e.hidden = true; d.gt = 0.3 / d.spd; } }
            else if (d.phase === 'gone') { d.gt -= dt; if (d.gt <= 0) { d.phase = 'in'; e.hidden = false; e.x = d.bx; e.y = d.by; face(); e.play('blink_in'); warnX(e.x, e.y - 24, 120, 40, (0.4 + 0.75 * 0.32) / d.spd); } }
            else if (d.phase === 'in') { e.invuln = animP(e) < 0.4; if (animP(e) >= 1) { d.phase = 'slash'; e.invuln = false; face(); e.play('slash'); } }
            else if (d.phase === 'slash') {
              const q = animP(e);
              if (q >= 0.32 && once(e, 'cut')) {
                GAME.sfx('hit'); GAME.shake(0.35);
                for (const r of [PI / 4, -PI / 4, PI * 3 / 4, -PI * 3 / 4]) {
                  for (const pp of GAME.players()) if (!pp.dead && laneHits(e.x, e.y - 24, Math.atan2(Math.sin(r) * 0.62, Math.cos(r)), 100, 36, pp)) GAME.asPlayer(pp, () => GAME.damagePlayer(1, { name: 'the Harrower\'s cross-slash' }));
                }
                const n = d.p2 ? 4 : 0; // phase 1: the slash alone
                for (let i = 0; i < n; i++) shot(e, e.x, e.y - 10, PI / 4 + (i / n) * TAU * (n === 8 ? 1 : 1), 210, { z: 30, kind: 'enemy_big', r: 8 });
              }
              if (q >= 1) { d.phase = null; setAct(e, 'stalk', 'move'); d.wait = d.p2 ? 1.3 : 1.7; }
            }
            break;
          }
          case 'spiral': {
            e.play('spin', true);
            const T0 = 0.55, len = d.p2 ? 2.4 : 2.0;
            if (d.at < T0) { if (once(e, 'shriek')) { GAME.sfx('bossroar'); warnZone(e.x, e.y, 70, 24, T0); } break; }
            d.sp = (d.sp || 0) + dt;
            const arms = 2, rate = d.p2 ? 0.1 : 0.12;
            while (d.sp >= rate) {
              d.sp -= rate; d.rot = (d.rot || 0) + 0.2 * (d.p2 && d.n % 2 ? -1 : 1);
              for (let k = 0; k < arms; k++) shot(e, e.x, e.y - 12, d.rot + (k / arms) * TAU, 130, { z: 40 });
            }
            if (d.at > T0 + len) { setAct(e, 'stalk', 'move'); d.wait = 1.6; d.sp = 0; }
            break;
          }
          case 'enrage':
            if (animP(e) >= 1) { setAct(e, 'brood', 'blink_out'); }
            break;
          case 'brood': {
            // she blinks out and three come back: two clones + the real one, around you
            if (d.phase == null) {
              d.phase = 'out'; d.broodAt = G.t + 20;
              const a0 = Math.random() * TAU; d.spots = [0, 1, 2].map((i) => { const a = a0 + (i / 3) * TAU; return [clamp(p.x + Math.cos(a) * 190, FL.x0 + 60, FL.x1 - 60), clamp(p.y + Math.sin(a) * 140, FL.y0 + 70, FL.y1 - 10)]; });
              d.spots.forEach(([x, y]) => GAME.fxFn(0.8 / d.spd, (c, q) => K.blinkMark(c, x, y, easeOut(q), G.t), { under: true }));
            }
            if (d.phase === 'out') { e.invuln = animP(e) > 0.4; if (animP(e) >= 1) { d.phase = 'gone'; e.hidden = true; d.gt = 0.35; } }
            else if (d.phase === 'gone') {
              d.gt -= dt;
              if (d.gt <= 0) {
                const me = Math.floor(Math.random() * 3);
                d.spots.forEach(([x, y], i) => {
                  if (i === me) { e.x = x; e.y = y; return; }
                  const cl = GAME.spawnEnemy('harrower_clone', x, y, { active: true, noPoof: true });
                  if (cl) { cl.data.minionOf = 'harrower'; cl.dir = p.x >= x ? 'right' : 'left'; cl.play('blink_in'); cl.data.act = 'in'; }
                });
                e.hidden = false; face(); e.play('blink_in'); d.phase = 'in';
              }
            } else if (d.phase === 'in') { e.invuln = false; if (animP(e) >= 1) { d.phase = null; setAct(e, 'stalk', 'move'); d.wait = 1.2; } }
            break;
          }
          case 'in': // clones arriving
            if (animP(e) >= 1) setAct(e, 'stalk', 'move');
            break;
        }
      },
      onHit(e) { if (clone) { /* clones pop quick */ } },
      onDeath(e) { if (!clone) killMinions('harrower'); else GAME.fxFn(0.4, (c, q) => ART.FX && ART.FX.poof(c, e.x, e.y - 50, q, 1.4)); },
      draw(c, e) {
        if (e.hidden && !e.dead) return;
        if (clone) { c.save(); c.globalAlpha *= 0.9; bossDraw(c, e, { clone: true }); c.restore(); return; }
        bossDraw(c, e);
      },
    };
  }
  E.define('harrower', harrowerDef(false));
  E.define('harrower_clone', harrowerDef(true));

  /* ============================================================ THE CRUCIBLE */
  const C_BODY = 62;
  E.define('crucible', {
    art: 'boss.crucible', name: 'THE CRUCIBLE', boss: true, hp: 380, r: 50, hitY: C_BODY, mass: 99, contact: 1,
    init(e) { e.noMove = true; e.noDamp = true; e.steer = true; e.extra = e.extra || {}; e.data.f = {}; e.data.n = 0; e.data.wait = 1.8; e.data.spd = 1; e.bossGroup = 'crucible'; hpScale(e); bodyBox(e, -100, -152, 100, 2); setAct(e, 'walk', 'move'); },
    update(e, dt) {
      const d = e.data; d.at += dt;
      if (d.spd !== 1) e.st += dt * (d.spd - 1);
      const p = pl(); if (!p || p.dead) { e.play('idle', true); return; }
      e.extra.look = clamp((p.x - e.x) / 220, -1, 1);
      if (!d.p2 && e.hp <= e.maxHp * 0.5 && (d.act === 'walk' || d.act === 'stun')) {
        d.p2 = true; d.spd = 1.0; setAct(e, 'enrage', 'enrage'); GAME.sfx('bossroar'); GAME.shake(0.7); return;
      }
      switch (d.act) {
        case 'walk': {
          e.play('move', true);
          const a = angP(e.x, e.y), sp = (d.p2 ? 52 : 44);
          if (distP(e.x, e.y) > 150) { e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp * 0.8; GAME.moveEntity(e, dt); }
          clampPos(e, 80, 70, 40);
          if (d.at > d.wait) {
            d.n++;
            const cycle = ['rush', 'mortar', 'slam', 'rush', 'breath', 'mortar'];
            const pick = cycle[d.n % cycle.length];
            if (pick === 'rush') { d.chain = d.p2 && d.n % 2 ? 1 : 0; setAct(e, 'rush', 'wind'); } // phase 2: every other rush chains
            else setAct(e, pick, pick);
          }
          break;
        }
        case 'rush': {
          if (e.anim === 'wind') {
            const q = animP(e);
            if (q < 0.55) d.ra = angP(e.x, e.y);
            if (q >= 0.55 && once(e, 'lane')) { d.rL = laneLen(e.x, e.y, d.ra, 50); warnLane(e.x, e.y - 20, d.ra, d.rL + 40, 120, (e.art.states.wind.dur * 0.45) / d.spd + 0.25); }
            if (q >= 1) { e.play('charge'); d.rt = 0; d.rd = 0; GAME.sfx('charge'); }
          } else {
            d.rt += dt;
            const sp = d.p2 ? 590 : 560;
            e.vx = Math.cos(d.ra) * sp; e.vy = Math.sin(d.ra) * sp; e.extra.vx = Math.cos(d.ra); e.extra.vy = Math.sin(d.ra);
            const x0 = e.x, y0 = e.y, r = GAME.moveEntity(e, dt);
            d.rd += Math.hypot(e.x - x0, e.y - y0);
            const edge = e.y > FL.y1 - 40 || e.y < FL.y0 + 70 || e.x < FL.x0 + 80 || e.x > FL.x1 - 80;
            const hit = (r && (r.hitX || r.hitY)) || edge || d.rd > d.rL + 60 || d.rt > 2.2;
            if (hit) clampPos(e, 80, 70, 40);
            if (hit) {
              GAME.shake(0.8); GAME.hitstop(0.06); GAME.sfx('boom');
              const ix = e.x + Math.cos(d.ra) * 50, iy = e.y + Math.sin(d.ra) * 30;
              GAME.fxFn(0.5, (c, q) => ART.FX && ART.FX.shockwave(c, ix, iy, q, 90));
              // rocks shake loose from the ceiling
              const n = d.p2 ? 6 : 5;
              for (let i = 0; i < n; i++) {
                const tx = clamp((i === 0 ? p.x : rand(FL.x0 + 50, FL.x1 - 50)), FL.x0 + 40, FL.x1 - 40), ty = clamp((i === 0 ? p.y : rand(FL.y0 + 50, FL.y1 - 20)), FL.y0 + 40, FL.y1 - 10);
                const delay = 0.2 + i * 0.12;
                warnZone(tx, ty, 30, 12, delay + 0.7);
                GAME.later(delay, () => { const s = GAME.shoot(tx, ty, 0, 0, { team: 'enemy', dmg: 0.5, z: 420, vz: -40, gravity: 900, r: 10, range: 9999, life: 4, owner: e, draw: (c, s) => drawRock(c, s.x, s.y - s.z, s.t), onEnd: (s) => { GAME.fxFn(0.3, (c, q) => ART.FX && ART.FX.poof(c, tx, ty - 4, q, 0.8)); if (distP(tx, ty) < 30) GAME.damagePlayer(0.5, { name: 'falling rock' }); } }); void s; });
              }
              if (d.chain > 0) { d.chain--; setAct(e, 'rush', 'wind'); e.st = e.art.states.wind.dur * 0.35; }
              else { setAct(e, 'stun', 'stun'); d.stunT = 2.2; }
            }
          }
          break;
        }
        case 'stun':
          if (d.at > d.stunT) { setAct(e, 'walk', 'move'); d.wait = 0.8; }
          break;
        case 'mortar': {
          const q = animP(e);
          if (q >= 0.42 && once(e, 'lob')) {
            const n = d.p2 ? 4 : 3, mx = e.x, my = e.y - 120;
            for (let i = 0; i < n; i++) {
              const lead = i === 0 ? 0.45 : 0;
              const tx = clamp(p.x + p.vx * lead + (i ? Math.cos(i * 2.1 + d.n) * rand(70, 140) : 0), FL.x0 + 30, FL.x1 - 30);
              const ty = clamp(p.y + p.vy * lead + (i ? Math.sin(i * 2.1 + d.n) * rand(50, 100) : 0), FL.y0 + 30, FL.y1 - 10);
              const Tf = 0.95 + i * 0.1;
              warnZone(tx, ty, 40, 16, Tf);
              lob(e, mx, my + 120, 120, tx, ty, Tf, {
                r: 9, draw: (c, s) => K.slagGlob(c, s.x, s.y - s.z, 10, G.t),
                onEnd: (s) => { GAME.sfx('splash'); GAME.shake(0.12); if (distP(tx, ty) < 36) GAME.damagePlayer(0.5, { name: 'a slag glob' }); if (NX.slagPool) NX.slagPool(tx, ty, 46, 4.2); },
              });
            }
            GAME.sfx('eshoot');
          }
          if (q >= 1) { setAct(e, 'walk', 'move'); d.wait = d.p2 ? 1.2 : 1.4; }
          break;
        }
        case 'slam': {
          const q = animP(e);
          if (q >= 0.48 && once(e, 'ring1')) { slamRing(e, Math.random() * TAU); GAME.shake(0.6); GAME.sfx('boom'); if (distP(e.x, e.y) < 110) GAME.damagePlayer(1, { name: 'the Crucible\'s slam' }); }
          if (d.p2 && q >= 0.82 && once(e, 'ring2')) slamRing(e, (d.gap || 0) + PI, 6, 115); // slower, wider gap
          if (q >= 1) { setAct(e, 'walk', 'move'); d.wait = d.p2 ? 1.2 : 1.4; }
          break;
        }
        case 'breath': {
          e.play('breath', true);
          const W = 0.6, L = d.p2 ? 1.9 : 1.8;
          if (d.at < W) { d.ba = angP(e.x, e.y - 40); if (once(e, 'w')) { GAME.sfx('charge'); warnLane(e.x, e.y - 30, d.ba, 300, 40, W); } break; }
          const q = clamp((d.at - W) / L), sweep = (d.p2 ? 1.4 : 1.3), dirn = d.n % 2 ? 1 : -1;
          const ang = d.ba + dirn * (q - 0.5) * sweep;
          e.extra.look = clamp(Math.cos(ang) * 1.4, -1, 1);
          d.bt = (d.bt || 0) + dt;
          while (d.bt >= 0.055) { d.bt -= 0.055; shot(e, e.x + Math.cos(ang) * 30, e.y - 30 + Math.sin(ang) * 10, ang + rand(-0.06, 0.06), rand(220, 260), { z: 40 }); }
          if (q >= 1) { setAct(e, 'walk', 'move'); d.wait = 1.2; d.bt = 0; }
          break;
        }
        case 'enrage': {
          const q = animP(e);
          if (q >= 0.4 && once(e, 'burst')) {
            e.extra.p2 = true; GAME.shake(1); GAME.sfx('boom');
            for (let i = 0; i < 14; i++) shot(e, e.x, e.y - 60, (i / 14) * TAU, 170, { kind: 'enemy_big', r: 9, z: 50 });
            if (G.room.hz) G.room.hz.flags.grates = true;
          }
          if (q >= 1) { setAct(e, 'walk', 'move'); d.wait = 0.6; }
          break;
        }
      }
    },
    onHit(e, dmg) { if (e.data.act === 'stun') e.hp -= dmg * 0.5; }, // stunned: +50% damage
    onDeath(e) { if (G.room && G.room.hz) G.room.hz.flags.grates = false; },
    draw(c, e) { bossDraw(c, e); },
  });
  function slamRing(e, gapAt, gap = 4, sp = 150) {
    const n = 30;
    e.data.gap = gapAt;
    const k0 = Math.round((gapAt / TAU) * n);
    for (let i = 0; i < n; i++) {
      const k = (i - k0 + n) % n; if (k < gap) continue;
      const a = (i / n) * TAU;
      shot(e, e.x + Math.cos(a) * 58, e.y - 4 + Math.sin(a) * 30, a, sp, { z: 10, r: 8, kind: 'enemy_big', range: 900 });
    }
  }
  function lob(e, x, y, z0, tx, ty, Tf, o = {}) {
    const g = 620, d = Math.hypot(tx - x, ty - y), ang = Math.atan2(ty - y, tx - x), vz = (0 - z0 + 0.5 * g * Tf * Tf) / Tf;
    return shot(e, x, y, ang, d / Tf, Object.assign({ z: z0, vz, gravity: g, range: 99999 }, o));
  }
  function drawRock(c, x, y, t) {
    c.save(); c.translate(x, y); c.rotate(t * 5);
    D.solid(c, (cc) => D.rpoly(cc, [-9, -6, 6, -9, 10, 2, 2, 9, -8, 6], 2.5), { d: '#2a1e1b', b: '#4a3630', l: '#6a5048' }, { k: 1.2, h: 0.6, lw: 1.8 });
    c.restore();
  }

  /* ============================================================ THE RIMEMAW */
  // its claw-slams raise these: solid cover (blocks shots and the lure ray), 3 hits or a grenade breaks it, thaws by itself
  GAME.TILES.rimespike = { art: 'obstacle.rime_spikes', solid: true, blocks: true, hp: 3, bomb: true };
  const R_SC = 0.85, R_BODY = 102, MAX_SPIKES = 8;
  const ICE_R = { dd: '#2a5a7a', d: '#4f8fb4', b: '#8cc8e6', l: '#c4ecfa', ll: '#f2fcff' };
  const feetIn = (q, x, y, rx, ry) => ((q.x - x) / rx) ** 2 + ((q.y - y) / ry) ** 2 < 1;
  const hurtAll = (test, dmg, name) => { for (const q of GAME.players()) if (!q.dead && test(q)) GAME.asPlayer(q, () => GAME.damagePlayer(dmg, { name })); };
  // the door tiles of the current room, any size (13x7 on game.html, bigger on mobile.html)
  const isDoor = (tx, ty) => { const cx = (GAME.COLS - 1) / 2, cy = (GAME.ROWS - 1) / 2; return (tx === cx && (ty === 0 || ty === GAME.ROWS - 1)) || (ty === cy && (tx === 0 || tx === GAME.COLS - 1)); };
  function spikeCells() {
    const out = [], g = G.room.grid;
    for (let ty = 0; ty < GAME.ROWS; ty++) for (let tx = 0; tx < GAME.COLS; tx++) { const c = g[ty][tx]; if (c && c.type === 'rimespike') out.push([tx, ty, c]); }
    return out;
  }
  function thaw(tx, ty) { const c = G.room.grid[ty][tx]; if (c && c.type === 'rimespike' && !c.broken) GAME.hitTile(tx, ty, 99, 'bomb'); }
  function tendSpikes(all) { // thaw the old ones, sweep away the broken bits
    for (const [tx, ty, c] of spikeCells()) {
      if (!c.broken && (all || G.t >= c.thawAt)) thaw(tx, ty);
      else if (c.broken && G.t - (c.t0 || 0) > 0.6) G.room.grid[ty][tx] = null;
    }
  }
  function canRaise(tx, ty, boss) {
    if (tx < 0 || ty < 0 || tx >= GAME.COLS || ty >= GAME.ROWS || isDoor(tx, ty)) return false;
    const cell = G.room.grid[ty][tx]; if (cell && !cell.broken) return false;
    const cx = FL.x0 + tx * 64 + 32, cy = FL.y0 + ty * 64 + 32;
    for (const q of GAME.players()) if (!q.dead && Math.abs(q.x - cx) < 58 && Math.abs(q.y - 8 - cy) < 54) return false;
    for (const m of G.room.enemies) if (!m.dead && !m.flying && !m.hidden && Math.abs(m.x - cx) < 46 + m.r && Math.abs(m.y - cy) < 46 + m.r * 0.6) return false;
    if (boss && Math.abs(boss.x - cx) < 130 && Math.abs(boss.y - cy) < 90) return false;
    return true;
  }
  function raiseSpike(tx, ty, life) {
    const live = spikeCells().filter((s) => !s[2].broken).sort((a, b) => a[2].thawAt - b[2].thawAt);
    while (live.length >= MAX_SPIKES) { const [ox, oy] = live.shift(); thaw(ox, oy); }
    G.room.grid[ty][tx] = { type: 'rimespike', hp: 3, variant: 0, v2: 0, thawAt: G.t + life };
  }
  // a claw-slam: spikes erupt along a line from its body outward; the far end freezes into cover
  function glacierLine(e, ang, tiles) {
    const x0 = e.x + Math.cos(ang) * 74, y0 = e.y + Math.sin(ang) * 44;
    const L = Math.min(560, laneLen(x0, y0, ang, 20)), step = 46, n = Math.max(1, Math.floor(L / step));
    // pick the cover cells now: distinct free tiles along the far part of the line
    const used = new Set(), pick = new Set();
    for (let i = 0; i <= n && pick.size < tiles; i++) {
      const h = GAME.tileAt(x0 + Math.cos(ang) * i * step, y0 + Math.sin(ang) * i * step), key = h.tx + ',' + h.ty;
      if (i * step < 110 || used.has(key)) continue;
      used.add(key); if (canRaise(h.tx, h.ty, e)) pick.add(i);
    }
    for (let i = 0; i <= n; i++) {
      const x = x0 + Math.cos(ang) * i * step, y = y0 + Math.sin(ang) * i * step, delay = i * 0.055;
      const h = GAME.tileAt(x, y), cover = pick.has(i);
      GAME.later(delay, () => {
        if (!G.room || e.dead) return;
        hurtAll((q) => feetIn(q, x, y, 36, 24), 0.5, 'the Rimemaw\'s ice spikes');
        if (cover && canRaise(h.tx, h.ty, e)) {
          const [ax, ay] = ART.ROOMS.tile(h.tx, h.ty);
          GAME.fxFn(0.16, (c, q) => K.rimeSpikes(c, ax, ay, q, G.t, 0, h.tx + h.ty));
          GAME.later(0.16, () => { if (G.room && canRaise(h.tx, h.ty, e)) raiseSpike(h.tx, h.ty, e.data.p2 ? 6 : 7); });
        } else GAME.fxFn(0.6, (c, q) => K.rimeSpikes(c, x, y, q < 0.25 ? q / 0.25 : 1 - seg(q, 0.5, 1), G.t, 0, i + 1));
        if (i % 2 === 0) GAME.sfx('tink');
      });
    }
  }
  // the lure ray leaves the bulb; logic lives on the floor spot it burns
  const bulb = (e) => [e.x + (e.extra.look || 0) * 24 * R_SC, e.y + K.RIMEMAW.BULB_Y * R_SC];
  function rayFx(e) {
    const d = e.data;
    d.rayFx = GAME.fxFn(99, (c) => {
      if (e.dead || d.act !== 'lure') return;
      const [bx, by] = bulb(e), sx = d.sx, sy = d.sy - 6;
      if (!d.rayOn) {
        const a = 0.35 + 0.5 * animP(e);
        c.save(); c.globalAlpha *= a; c.setLineDash([9, 7]); c.lineDashOffset = -G.t * 50;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(sx, sy); c.lineWidth = 2.4; c.strokeStyle = `rgba(${P.enemyShot.rgb},0.9)`; c.stroke(); c.restore();
        return;
      }
      ART.FX.laser(c, bx, by, sx, sy, G.t, 0.8, 'enemy');
      D.glow(c, sx, sy, 46, P.enemyShot.rgb, 0.85);
      D.star(c, sx, sy, 11 + 3 * Math.sin(G.t * 30), 'rgba(255,255,255,0.95)', 4, 0.25, G.t * 5);
    });
    d.spotFx = GAME.fxFn(99, (c) => {
      if (e.dead || d.act !== 'lure') return;
      for (const tr of d.trail) { const k = 1 - (G.t - tr.t) / 1.4; if (k <= 0) continue; c.save(); c.globalAlpha *= k * 0.65; D.fill(c, (cc) => D.ell(cc, tr.x, tr.y, 20, 8), 'rgba(214,236,248,0.9)'); c.restore(); }
      K.floorRing(c, d.sx, d.sy, 34, 21, d.rayOn ? 1 : 0.4 + 0.6 * animP(e), P.enemyShot.rgb, G.t);
    }, { under: true });
  }
  const endFx = (f) => { if (f) f.t = 1e9; };
  function surfaceSpot(e) {
    const p = pl(); let best = null, bs = -1;
    for (let k = 0; k < 60; k++) {
      const x = rand(FL.x0 + 150, FL.x1 - 150), y = rand(FL.y0 + 150, FL.y1 - 60), dp = Math.hypot(x - p.x, y - p.y);
      if (dp < 200 || dp > 380 || (k < 45 && Math.hypot(x - e.x, y - e.y) < 220) || GAME.blockedAt(x, y, e.r, e)) continue;
      let near = false; for (const [tx, ty, c] of spikeCells()) if (!c.broken && Math.abs(FL.x0 + tx * 64 + 32 - x) < 110 && Math.abs(FL.y0 + ty * 64 + 32 - y) < 70) near = true;
      if (near) continue;
      const sc = (GAME.lineClear(x, y - 40, p.x, p.y - 30) ? 1 : 0) + Math.random() * 0.6;
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best || [CX(), FL.y0 + 186];
  }
  function icicleRain(e, n) {
    const p = pl();
    for (let i = 0; i < n; i++) {
      let tx = p.x + p.vx * 0.35, ty = p.y + p.vy * 0.35;
      if (i) for (let k = 0; k < 8; k++) { tx = rand(FL.x0 + 50, FL.x1 - 50); ty = rand(FL.y0 + 60, FL.y1 - 20); if (Math.hypot(tx - e.x, (ty - e.y) * 1.6) > 140) break; }
      tx = clamp(tx, FL.x0 + 40, FL.x1 - 40); ty = clamp(ty, FL.y0 + 40, FL.y1 - 10);
      const delay = (i < n / 2 ? 0 : 0.9) + (i % Math.ceil(n / 2)) * 0.1;
      warnZone(tx, ty, 30, 12, delay + 0.95);
      GAME.later(delay, () => {
        if (!G.room || e.dead) return;
        GAME.shoot(tx, ty, 0, 0, { team: 'enemy', dmg: 0.5, z: 420, vz: -40, gravity: 900, r: 9, range: 9999, life: 4, owner: e, name: 'an icicle',
          draw: (c, s) => K.icicle(c, s.x, s.y - s.z, s.t),
          onEnd: () => { GAME.sfx('tink'); GAME.fxFn(0.4, (c, q) => BK.debris(c, tx, ty - 8, 7, q, i * 7 + 3, ICE_R, 90)); if (distP(tx, ty) < 28) GAME.damagePlayer(0.5, { name: 'an icicle' }); } });
      });
    }
  }
  E.define('rimemaw', {
    art: 'boss.rimemaw', name: 'THE RIMEMAW', boss: true, hp: 300, r: 62, hitY: R_BODY, mass: 99, contact: 1, scale: R_SC,
    init(e) {
      e.noMove = true; e.noDamp = true; e.steer = true; e.extra = e.extra || {}; e.bossGroup = 'rimemaw';
      Object.assign(e.data, { f: {}, n: 0, wait: 1.6, spd: 1, trail: [] }); hpScale(e); setAct(e, 'idle', 'idle'); bodyBox(e, -120, -215, 120, 2);
    },
    update(e, dt) {
      const d = e.data; d.at += dt;
      const up = e.anim === 'burrow' ? 1 - animP(e) : e.anim === 'surface' ? animP(e) : 1;
      bodyBox(e, -120, -215 * Math.max(0.15, up), 120, 2);
      if (e.slow < 1) e.st -= dt / e.slow - dt; // frozen (cryo pod shards, freeze items): its animations slow down too
      if (d.spd !== 1) e.st += dt * (d.spd - 1);
      tendSpikes(false);
      const p = pl(); if (!p || p.dead) { if (!e.hidden) e.play('idle', true); return; }
      if (d.act !== 'lure' && !e.hidden) e.extra.look = clamp((p.x - e.x) / 260, -1, 1);
      if (!d.p2 && e.hp <= e.maxHp * 0.5 && d.act === 'idle') { d.p2 = true; setAct(e, 'enrage', 'enrage'); GAME.sfx('bossroar'); GAME.shake(0.6); return; }
      const rest = (w) => { setAct(e, 'idle', 'idle'); d.wait = w; };
      switch (d.act) {
        case 'idle': {
          e.play('idle', true);
          if (d.at > d.wait) {
            d.n++;
            const cycle = d.p2 ? ['burrow', 'slam', 'spit', 'burrow', 'lure', 'roar'] : ['slam', 'spit', 'lure', 'roar'];
            const pick = cycle[(d.n - 1) % cycle.length];
            setAct(e, pick, pick === 'burrow' ? 'burrow' : pick);
          }
          break;
        }
        case 'slam': {
          const q = animP(e);
          if (once(e, 'aim')) {
            const a0 = angP(e.x, e.y); d.lanes = d.p2 ? [a0 - 0.55, a0, a0 + 0.55] : [a0];
            for (const a of d.lanes) { const x0 = e.x + Math.cos(a) * 74, y0 = e.y + Math.sin(a) * 44; warnLane(x0, y0 - 6, a, Math.min(560, laneLen(x0, y0, a, 20)), 44, e.art.states.slam.dur * 0.5 + 0.1, { fill: true }); }
          }
          if (q >= 0.5 && once(e, 'hit')) { GAME.shake(0.5); GAME.sfx('boom'); for (const a of d.lanes) glacierLine(e, a, d.p2 ? 2 : 3); }
          if (q >= 1) rest(d.p2 ? 1.1 : 1.5);
          break;
        }
        case 'spit': {
          const q = animP(e);
          if (q >= 0.5 && once(e, 'spit')) {
            const n = d.p2 ? 3 : 2, a0 = angP(e.x, e.y);
            for (let i = 0; i < n; i++) {
              const a = a0 + (i - (n - 1) / 2) * 0.8;
              const o = GAME.spawnEnemy('rimemaw_orb', e.x + Math.cos(a) * 50, e.y + 16 + Math.sin(a) * 24, { active: true, noPoof: true, champion: e.champion });
              if (o) { o.vx = Math.cos(a) * 190; o.vy = Math.sin(a) * 190; o.data.p2 = d.p2; }
            }
            GAME.sfx('eshoot');
          }
          if (q >= 1) rest(d.p2 ? 1.2 : 1.6);
          break;
        }
        case 'lure': {
          const chase = d.p2 ? 140 : 120, DUR = d.p2 ? 3.4 : 3.0;
          if (once(e, 'start')) { const a = angP(e.x, e.y); d.sx = e.x + Math.cos(a) * 110; d.sy = e.y + Math.sin(a) * 70; d.trail = []; d.rayOn = false; d.chip = 0; d.pause = 0; rayFx(e); GAME.sfx('charge'); }
          if (!d.rayOn && animP(e) >= 1) { d.rayOn = true; d.rt = 0; e.play('beam'); GAME.sfx('laser'); }
          // the burning spot follows you across the floor (slower than you run)
          d.pause = Math.max(0, d.pause - dt);
          const sp = d.rayOn ? (d.pause > 0 ? 0 : chase) : 55;
          let dx = p.x - d.sx, dy = p.y - d.sy, dist = Math.hypot(dx, dy);
          if (dist > 2) { const k = Math.min(1, (sp * dt) / dist); d.sx += dx * k; d.sy += dy * k; }
          d.sx = clamp(d.sx, FL.x0 + 10, FL.x1 - 10); d.sy = clamp(d.sy, FL.y0 + 10, FL.y1 - 4);
          // never closer than its own body; cover between it and the spot catches the ray
          let ang = Math.atan2(d.sy - e.y, d.sx - e.x), far = Math.hypot(d.sx - e.x, d.sy - e.y);
          if (far < 84) { far = 84; d.sx = e.x + Math.cos(ang) * far; d.sy = e.y + Math.sin(ang) * far; }
          const Lb = NX.beamEnd(e.x, e.y, ang, far, 0);
          d.blocked = Lb < far - 4;
          if (d.blocked) {
            d.sx = e.x + Math.cos(ang) * (Lb - 2); d.sy = e.y + Math.sin(ang) * (Lb - 2);
            if (d.rayOn && (d.chip += dt) > 0.55) { d.chip = 0; const h = GAME.tileAt(e.x + Math.cos(ang) * (Lb + 6), e.y + Math.sin(ang) * (Lb + 6)); if (h.cell) GAME.hitTile(h.tx, h.ty, 1, 'shot'); }
          }
          e.extra.look = clamp((d.sx - e.x) / 220, -1, 1);
          if (d.rayOn) {
            d.rt += dt;
            if (!d.blocked && (d.tt = (d.tt || 0) + dt) > 0.05) { d.tt = 0; d.trail.push({ x: d.sx, y: d.sy, t: G.t }); if (d.trail.length > 70) d.trail.shift(); }
            let hit = false;
            if (!d.blocked) hurtAll((q) => feetIn(q, d.sx, d.sy, 32, 21) && (hit = true), 0.5, 'the Rimemaw\'s lure');
            if (hit) { d.pause = 0.5; if (G.room.hz) G.room.hz.slowT = Math.max(G.room.hz.slowT, 0.5); }
            if (d.rt >= DUR) { endFx(d.rayFx); endFx(d.spotFx); rest(d.p2 ? 1.1 : 1.5); }
          }
          break;
        }
        case 'roar': {
          const q = animP(e);
          if (q >= 0.3 && once(e, 'rain')) { GAME.shake(0.5); icicleRain(e, d.p2 ? 8 : 6); }
          if (q >= 1) rest(d.p2 ? 1.2 : 1.6);
          break;
        }
        case 'burrow': {
          if (!d.under) {
            if (animP(e) >= 1) {
              d.under = true; d.arrived = false; e.hidden = true; e.invuln = true; d.mx = e.x; d.my = e.y; d.dest = surfaceSpot(e);
              d.moundFx = GAME.fxFn(99, (c) => { if (d.under && !e.dead) K.burrowMound(c, d.mx, d.my, G.t, 1); }, { under: true });
              GAME.sfx('boom'); GAME.shake(0.3);
            }
            break;
          }
          const [tx, ty] = d.dest, dx = tx - d.mx, dy = ty - d.my, dist = Math.hypot(dx, dy);
          if (!d.arrived) {
            if (dist > 4) { const k = Math.min(1, (300 * dt) / dist); d.mx += dx * k; d.my += dy * k; }
            else {
              d.arrived = true; d.arrT = d.at; GAME.sfx('charge');
              GAME.fxFn(0.8, (c, q) => { K.floorRing(c, tx, ty, 104, 38, seg(q, 0, 0.2), P.enemyShot.rgb, G.t); K.burrowMound(c, tx, ty, G.t, 1 - seg(q, 0.7, 1)); }, { under: true });
            }
          } else if (d.at - d.arrT >= 0.75) {
            e.x = tx; e.y = ty; e.hidden = false; e.invuln = false; d.under = false; endFx(d.moundFx);
            setAct(e, 'surface', 'surface');
          }
          break;
        }
        case 'surface': {
          const q = animP(e);
          if (q >= 0.3 && once(e, 'erupt')) {
            GAME.shake(0.6); GAME.sfx('boom');
            hurtAll((q2) => feetIn(q2, e.x, e.y, 104, 40), 1, 'the Rimemaw');
            const n = 12, off = Math.random() * TAU;
            for (let i = 0; i < n; i++) { const a = off + (i / n) * TAU; shot(e, e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 34, a, 135, { z: 14, r: 8, kind: 'enemy_big' }); }
          }
          if (q >= 1) rest(0.7);
          break;
        }
        case 'enrage': {
          const q = animP(e);
          if (q >= 0.45 && once(e, 'burst')) {
            e.extra.p2 = true; GAME.shake(1); GAME.sfx('boom');
            for (let i = 0; i < 16; i++) shot(e, e.x, e.y - 40, (i / 16) * TAU + 0.1, 140, { kind: 'enemy_big', r: 9, z: 40 });
          }
          if (q >= 1) rest(0.6);
          break;
        }
      }
    },
    onDeath(e) { const d = e.data; endFx(d.rayFx); endFx(d.spotFx); endFx(d.moundFx); e.hidden = false; killMinions('rimemaw'); if (G.room) tendSpikes(true); },
    draw(c, e) { if (e.hidden && !e.dead) return; bossDraw(c, e); },
  });
  // a shard bloom: drifts toward you and hangs back; bursts into a ring when its fuse runs out. Shoot it first: it shatters harmlessly.
  const BLOOM_T = 2.6;
  E.define('rimemaw_orb', {
    art: 'enemy.rime_bloom', name: 'Shard Bloom', hp: 4, r: 14, flying: true, mass: 1, contact: 0, hitR: 18, hitY: 40,
    init(e) { e.noMove = true; e.noDamp = true; e.steer = true; e.ignoreClear = true; e.noDrop = true; e.noSplat = true; e.data.fuse = 0; e.data.minionOf = 'rimemaw'; },
    update(e, dt) {
      const d = e.data, p = pl(); d.fuse += dt;
      if (p && !p.dead) {
        const a = Math.atan2(p.y - e.y, p.x - e.x), want = Math.hypot(p.x - e.x, p.y - e.y) > 150 ? 70 : 0, k = Math.min(1, 2.2 * dt);
        e.vx += (Math.cos(a) * want - e.vx) * k; e.vy += (Math.sin(a) * want - e.vy) * k;
      }
      e.x = clamp(e.x + e.vx * dt, FL.x0 + 20, FL.x1 - 20); e.y = clamp(e.y + e.vy * dt, FL.y0 + 40, FL.y1 - 10);
      if (d.fuse >= BLOOM_T) {
        const n = d.p2 ? 10 : 8, off = Math.random() * TAU;
        for (let i = 0; i < n; i++) shot(e, e.x, e.y, off + (i / n) * TAU, 125, { z: 40 });
        GAME.sfx('eshoot'); GAME.fxFn(0.35, (c, q) => BK.debris(c, e.x, e.y - 40, 8, q, 17, ICE_R, 110));
        e.noSplat = true; e.dead = true; e.deathT = 99;
      }
    },
    onDeath(e) { GAME.sfx('tink'); GAME.fxFn(0.35, (c, q) => BK.debris(c, e.x, e.y - 40, 8, q, 29, ICE_R, 80)); e.deathT = 99; },
    draw(c, e) {
      if (e.dead) return;
      const R = K.RAMPS({ variant: e.champion ? 1 : 0 }), y = e.y - 40 + Math.sin(e.age * 3) * 3;
      D.shadow(c, e.x, e.y, 13, 5, 0.3);
      K.frostOrb(c, e.x, y, 18, G.t, clamp(e.data.fuse / BLOOM_T), R);
    },
  });

  NX.BOSSES = ['harrower', 'crucible', 'rimemaw'];
  // ELITE pace (floor 4): the guardian's timers and animations run e.data.pace x faster
  NX.BOSSES.forEach((type) => {
    const def = E.defs[type], up = def.update;
    def.update = function (e, dt, G_) { const k = e.data.pace || 1; if (k !== 1 && dt) { e.st += dt * (k - 1); dt *= k; } return up.call(this, e, dt, G_); };
  });
  // shared with game_queen.js
  NX.BOSSKIT = { shot, setAct, once, animP, clampPos, warnZone, warnLane, laneHits, laneLen, hitJuice, bossDraw, killMinions, hpScale, lob, bodyBox };
})();
