/* =====================================================================
   THE HIVE QUEEN — the final boss (floor 5). She replaced the Brood Queen
   + Hive Heart (still defined in game/bosses.js, used only by mobile.html).

   A duel, not a bullet hell: few projectiles, every attack has a clear
   tell, and every big attack leaves her open afterward.

   HITBOX   an ellipse over the body she actually draws (gown, torso,
            head; or the flying body), so shots land from the sides too.
   EGGS     the four egg clusters are bait: a lunge or swoop that ends in
            one gets her scythes stuck (2 s, +50% damage). The cluster
            breaks, sometimes dropping a pickup.

   BAR 1 (260 HP)
   I  THE COURT (grounded)     Dead Cells' Queen, Hornet
      lunge     a marked lane, then a dash down it (twice)
      sweep     close up: a half-circle marked on the floor, then one cut
      crescent  at range: she throws one big crescent blade
      brood     two eggs; they hatch in 4 s unless shot
   >> RISE (at half)  her gown tears into wings; a shockwave shoves you back
   II ASCENSION (flying)       High Dragun, Hornet, Mithrix
      snipe     a thin line tracks you, locks, flashes, and one stinger
                flies down it (three times; a full heart each)
      strafe    she flies to the wall at your height, marks the row, and
                swoops across it
      dive      she leaves the screen; her shadow hunts you, locks, she
                crashes down and is stuck in the floor for 1.8 s
   >> "DEATH"  the bar empties and she falls. The room goes quiet, the
                minions die, a heart drops for you... then the Heart
                reignites.
   BAR 2 (150 HP)
   III REBORN                  the Radiance, Hades' second wind
      the crown shatters and the hive creeps in from the walls. New:
      wrath     a beam line from the Heart sweeps toward you, pauses,
                flashes, and sweeps back
      + all of the above, quicker: three lunges, two swoops, two dives
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, A = ART.A, D = ART.D, P = ART.P, K = ART.NEXT, BK = ART.BOSS_KIT;
  const G = GAME.G, FL = GAME.FL, E = GAME.Enemies, NX = GAME.NEXT;
  const PI = Math.PI, TAU = PI * 2;
  const { clamp, lerp, seg, easeOut } = A;
  const { shot, setAct, once, animP, warnLane, laneLen, bossDraw, killMinions, hpScale, bodyBox } = NX.BOSSKIT;
  const rand = (a, b) => a + Math.random() * (b - a);
  const CX = () => (FL.x0 + FL.x1) / 2;
  const pl = () => G.player;
  const angP = (x, y) => { const p = pl(); return p ? Math.atan2(p.y - y, p.x - x) : PI / 2; };
  const distP = (x, y) => { const p = pl(); return p ? Math.hypot(p.x - x, p.y - y) : 999; };
  const feetIn = (q, x, y, rx, ry) => ((q.x - x) / rx) ** 2 + ((q.y - y) / ry) ** 2 < 1;
  const hurtAll = (test, dmg, name) => { let hit = false; for (const q of GAME.players()) if (!q.dead && test(q)) { hit = true; GAME.asPlayer(q, () => GAME.damagePlayer(dmg, { name })); } return hit; };
  const sink = (s, dt) => { s.z += (30 - s.z) * Math.min(1, 5 * dt); };
  const endFx = (f) => { if (f) f.t = 1e9; };

  const SC = 0.85, BODY = 104, HP1 = 260, HP2 = 150, PH2 = 0.5;
  const FLOOR = 3; // bar 1 can't really kill her (burn/poison ticks are at most 1.2): she falls, then she's reborn
  const WAIT = [0, 1.2, 1.05, 0.85];
  const LIFT = [0, 0, 44, 18];
  const CYCLE = {
    1: ['lunge', 'melee', 'brood', 'lunge', 'melee'],
    2: ['snipe', 'strafe', 'dive', 'brood', 'snipe', 'dive', 'strafe'],
    3: ['wrath', 'lunge', 'dive', 'melee', 'strafe', 'snipe', 'brood'],
  };
  const ANIM = { lunge: 'wind', sweep: 'wind', crescent: 'swing', brood: 'lay', snipe: 'hover', strafe: 'hover', dive: 'ascend', wrath: 'wrath', stuck: 'stagger', reborn: 'fallen' };
  // acts the phase change may cut into
  const SOFT = new Set(['court', 'air', 'crescent', 'brood', 'snipe', 'wrath', 'stuck']);
  const TITLE = ['', 'THE HIVE QUEEN', 'THE HIVE QUEEN', 'THE HIVE QUEEN · REBORN'];

  /* ------------------------------------------------------------ the hive closing in (form III) */
  const tide = () => G.room && G.room.qTide;
  function tideNow() {
    const T = tide(); if (!T) return [0, 0, 0];
    const a = T.deathAt ? Math.max(0, 1 - (G.t - T.deathAt) / 1.6) : 1, k = easeOut(clamp((G.t - T.t0) / T.dur));
    return [T.ix * k * a, T.iy * k * a, a];
  }
  function startTide() {
    const T = (G.room.qTide = { t0: G.t, dur: 3, ix: 64, iy: 40 });
    T.fx = GAME.fxFn(1e9, (c) => { const [ix, iy, a] = tideNow(); if (a <= 0) { T.fx.t = 1e9; return; } K.hiveTide(c, FL, ix, iy, G.t, a); }, { under: true });
  }
  function tideTick() {
    const T = tide(); if (!T || T.deathAt) return;
    const [ix, iy] = tideNow(); if (G.t - T.t0 < T.dur + 1) return; // harmless until it has fully crept in
    hurtAll((q) => q.x < FL.x0 + ix - 6 || q.x > FL.x1 - ix + 6 || q.y < FL.y0 + iy || q.y > FL.y1 - iy + 8, 0.5, 'the Hive');
  }
  function bounds(e) {
    const [ix, iy] = tideNow(), fly = e.data.form >= 2;
    return { x0: FL.x0 + 80 + ix, x1: FL.x1 - 80 - ix, y0: (fly ? 244 : 240) + iy * 0.3, y1: FL.y1 - 24 - iy };
  }

  /* ------------------------------------------------------------ shoves (no damage: shockwaves push you back) */
  function shove(e, x, y, R, sp = 420) {
    for (const q of GAME.players()) {
      const dx = q.x - x, dy = q.y - y, L = Math.hypot(dx, dy);
      if (!q.dead && L < R) e.data.shoves.push({ q, vx: (dx / (L || 1)) * sp, vy: (dy / (L || 1)) * sp * 0.8, t: 0.28 });
    }
    GAME.fxFn(0.55, (c, q) => ART.FX && ART.FX.shockwave(c, x, y, q, R), { under: true });
  }
  function shoveTick(e, dt) {
    const S = e.data.shoves;
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i], q = s.q, k = s.t / 0.28, vx = q.vx, vy = q.vy;
      q.vx = s.vx * k; q.vy = s.vy * k; GAME.moveEntity(q, dt); q.vx = vx; q.vy = vy;
      if ((s.t -= dt) <= 0) S.splice(i, 1);
    }
  }

  /* ------------------------------------------------------------ helpers */
  const minions = () => G.room.enemies.filter((m) => !m.dead && m.data && m.data.minionOf === 'hive_queen').length;
  function label(x, y, text, col = '#ffe27a') {
    GAME.fxFn(1.1, (c, q) => { c.save(); c.globalAlpha *= 1 - q * q; D.label(c, text, x, y - 12 * q, 16, col, 'center'); c.restore(); });
  }
  // an egg cluster right ahead of a dash
  function eggAhead(x, y, vx, vy) {
    for (const L of [24, 48, 72]) { const h = GAME.tileAt(x + vx * L, y + vy * L - 4); if (h && h.cell && !h.cell.broken && h.cell.type === 'egg') return h; }
    return null;
  }
  function stick(e, h) {
    GAME.hitTile(h.tx, h.ty, 99, 'bomb');
    go(e, 'stuck'); e.vx = e.vy = 0; e.contact = 0; e.data.liftTo = 0; e.data.liftK = 10;
    GAME.shake(0.6); GAME.sfx('boom'); GAME.hitstop(0.06);
    label(e.x, e.y + 44, 'STUCK!');
  }
  // the big crescent blade she throws (drawn wider than it hits: generous)
  function blade(e, ang, sp) {
    shot(e, e.x + Math.cos(ang) * 40, e.y + Math.sin(ang) * 24, ang, sp, { z: 30, r: 20, range: 820, kind: 'enemy_big', draw: (c, s) => {
      const a = Math.atan2(s.vy, s.vx), y = s.y - s.z, sw = Math.sin(s.t * 18) * 0.08;
      c.save(); c.translate(s.x, y); c.rotate(a);
      D.glow(c, 6, 0, 46, P.enemyShot.rgb, 0.45);
      c.beginPath(); c.arc(-22, 0, 40, -1.15 + sw, 1.15 + sw); c.arc(-32, 0, 34, 1.05 + sw, -1.05 + sw, true); c.closePath();
      c.fillStyle = `rgba(${P.enemyShot.rgb},0.8)`; c.fill(); c.lineWidth = 2; c.strokeStyle = P.ink || '#141216'; c.stroke();
      c.beginPath(); c.arc(-22, 0, 37, -0.95 + sw, 0.95 + sw); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke();
      c.restore();
    } });
  }
  // the half-circle she is about to cut (floor telegraph)
  const SWEEP_R = 175, SWEEP_Y = 0.62;
  function sweepWarn(e, ang, dur) {
    const x = e.x, y = e.y;
    return GAME.fxFn(dur, (c, q) => {
      const pul = 0.5 + 0.5 * Math.sin(G.t * 18), a = seg(q, 0, 0.15) * (1 - seg(q, 0.92, 1));
      c.save(); c.translate(x, y); c.scale(1, SWEEP_Y); c.globalAlpha *= a;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, SWEEP_R, ang - PI / 2, ang + PI / 2); c.closePath();
      c.fillStyle = `rgba(${P.enemyShot.rgb},${0.16 + 0.1 * pul})`; c.fill();
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, SWEEP_R * easeOut(q), ang - PI / 2, ang + PI / 2); c.closePath(); c.fillStyle = `rgba(${P.enemyShot.rgb},0.22)`; c.fill();
      c.setLineDash([10, 7]); c.lineDashOffset = -G.t * 40; c.lineWidth = 2.6; c.strokeStyle = `rgba(${P.enemyShot.rgb},${0.6 + 0.35 * pul})`;
      c.beginPath(); c.arc(0, 0, SWEEP_R, ang - PI / 2, ang + PI / 2); c.stroke();
      c.restore();
    }, { under: true });
  }
  const inSweep = (e, ang, q) => { const dx = q.x - e.x, dy = (q.y - e.y) / SWEEP_Y; return Math.hypot(dx, dy) < SWEEP_R + 8 && dx * Math.cos(ang) + dy * Math.sin(ang) > -12; };

  /* ------------------------------------------------------------ flow */
  function go(e, act) {
    const d = e.data;
    for (const f of d.fx || []) endFx(f);
    Object.assign(d, { fx: [], chain: null, again: false, dv: null, sv: null, sn: null });
    e.hidden = false;
    setAct(e, act, ANIM[act] || act);
  }
  function rest(e, w) {
    const d = e.data;
    e.contact = d.form === 1 ? 0.5 : 0; e.invuln = false;
    go(e, d.form === 1 ? 'court' : 'air');
    e.play(d.form === 1 ? 'idle' : 'hover');
    d.wait = w ?? WAIT[d.form];
  }
  function pick(e) {
    const d = e.data, cyc = CYCLE[d.form];
    let act = cyc[d.n++ % cyc.length];
    if (act === 'brood' && minions() >= 2) act = cyc[d.n++ % cyc.length];
    if (act === 'melee') act = distP(e.x, e.y) < 165 ? 'sweep' : 'crescent'; // crowd her and she cuts; keep away and she throws
    go(e, act);
  }
  // bar 1 is empty: she falls, the room goes quiet, a heart drops... then the Heart reignites
  function fall(e) {
    const d = e.data;
    go(e, 'reborn'); e.invuln = true; e.contact = 0; d.liftTo = 0; d.liftK = 12; e.hp = 0.01;
    for (const k in e.status) delete e.status[k];
    killMinions('hive_queen');
    GAME.hitstop(0.3); GAME.shake(1.1); GAME.sfx('boom'); GAME.sfx('die');
    GAME.fxFn(1.0, (c, q) => BK.explosion(c, e.x, e.y - 110 * SC, q, 120, 5));
    GAME.later(0.9, () => { if (G.room && !e.dead) GAME.spawnPickup('health', e.x + 70, e.y + 40); });
  }

  E.define('hive_queen', {
    art: 'boss.hive_queen', name: 'THE HIVE QUEEN', boss: true, hp: HP1, r: 36, hitY: BODY, mass: 99, contact: 0.5, scale: SC, phaseMarks: [PH2],
    init(e) {
      e.noMove = true; e.noDamp = true; e.steer = true; e.extra = e.extra || {}; e.bossGroup = 'hive_queen';
      Object.assign(e.data, { f: {}, fx: [], shoves: [], n: 0, wait: 1.6, form: 1, lift: 0, liftTo: 0, liftK: 6, spd: 1, side: 1, sideT: 0 });
      hpScale(e); e.data.hpK = e.maxHp / HP1;
      Object.assign(e.extra, { form: 1, lift: 0, title: TITLE[1], marks: [PH2] }); e.title = TITLE[1]; // e.title: the game's boss bar
      hitbox(e);
      setAct(e, 'court', 'idle');
    },
    update(e, dt) {
      const d = e.data; d.at += dt;
      if (e.slow < 1) e.st -= dt / e.slow - dt;
      if (d.spd !== 1) e.st += dt * (d.spd - 1);
      d.lift += (d.liftTo - d.lift) * Math.min(1, dt * d.liftK);
      Object.assign(e.extra, { lift: d.lift, form: d.form });
      e.hitY = BODY + d.lift * SC; hitbox(e);
      if (d.act !== 'reborn') floorHp(e);
      tideTick(); shoveTick(e, dt);
      const p = pl(); if (!p || p.dead) return;
      if (!['lunge', 'strafe', 'wrath', 'reborn'].includes(d.act)) e.extra.look = clamp((p.x - e.x) / 260, -1, 1);
      // bar 1 empty: the "kill" lands at once, whatever she was doing
      if (d.form === 2 && d.act !== 'reborn' && e.hp <= FLOOR) { fall(e); return; }
      const soft = SOFT.has(d.act) || (d.act === 'dive' && d.dv === 'landed') || (d.act === 'lunge' && e.anim === 'wind') || (d.act === 'sweep' && e.anim === 'wind') || (d.act === 'strafe' && d.sv === 'go');
      if (soft && d.form === 1 && e.hp <= e.maxHp * PH2) { go(e, 'rise'); e.invuln = true; e.contact = 0; GAME.sfx('bossroar'); return; }

      switch (d.act) {
        /* ---------------- I: the court (grounded) */
        case 'court': {
          const b = bounds(e);
          if ((d.sideT -= dt) <= 0) { d.side = -d.side; d.sideT = rand(2, 3.2); }
          const ang = Math.atan2(e.y - p.y, e.x - p.x) + d.side * 0.4;
          const tx = clamp(p.x + Math.cos(ang) * 230, b.x0, b.x1), ty = clamp(p.y + Math.sin(ang) * 170, b.y0, b.y1);
          const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy), sp = dist > 24 ? (distP(e.x, e.y) < 160 ? 150 : 80) : 0; // backsteps when you crowd her
          e.vx = dist ? (dx / dist) * sp : 0; e.vy = dist ? (dy / dist) * sp : 0; e.extra.vx = e.vx;
          GAME.moveEntity(e, dt); e.x = clamp(e.x, b.x0, b.x1); e.y = clamp(e.y, b.y0, b.y1);
          e.play(sp ? 'move' : 'idle', true);
          if (d.at > d.wait) pick(e);
          break;
        }
        case 'lunge': {
          if (e.anim === 'wind') {
            e.st -= dt * 0.4; // a slow, readable wind-up (~0.9 s)
            const q = animP(e);
            if (q < 0.4) d.la = angP(e.x, e.y);
            if (q >= 0.4 && once(e, 'lane')) { d.lL = Math.min(560, laneLen(e.x, e.y, d.la, 50) + 40); d.fx.push(warnLane(e.x, e.y - 10, d.la, d.lL, 72, 0.62, { fill: true })); }
            if (q >= 1) { e.play('lunge'); d.ld = 0; d.lhit = false; GAME.sfx('charge'); e.contact = 0; }
          } else {
            const sp = 720, vx = Math.cos(d.la), vy = Math.sin(d.la);
            e.extra.dirx = vx; e.extra.diry = vy; e.vx = vx * sp; e.vy = vy * sp;
            let r = null;
            if (e.flying) { e.x += e.vx * dt; e.y += e.vy * dt; } else r = GAME.moveEntity(e, dt);
            d.ld += sp * dt;
            if (!d.lhit && hurtAll((q) => Math.hypot(q.x - e.x, q.y - e.y) < 48, 0.5, 'the Hive Queen\'s lunge')) d.lhit = true;
            const b = bounds(e), out = e.x < b.x0 - 40 || e.x > b.x1 + 40 || e.y < b.y0 - 40 || e.y > b.y1 + 10;
            if (d.ld >= d.lL || out || (r && (r.hitX || r.hitY))) {
              e.vx = e.vy = 0;
              const egg = eggAhead(e.x, e.y, vx, vy);
              e.x = clamp(e.x, b.x0 - 40, b.x1 + 40); e.y = clamp(e.y, b.y0 - 40, b.y1 + 10);
              if (egg) { stick(e, egg); break; }
              GAME.shake(0.25);
              d.chain = (d.chain ?? (d.form === 3 ? 3 : 2)) - 1;
              if (d.chain > 0) { e.play('wind'); e.st = 0.55 * 0.25; d.f = {}; }
              else rest(e, WAIT[d.form] + 0.3);
            }
          }
          break;
        }
        case 'sweep': {
          if (e.anim === 'wind') {
            e.st -= dt * 0.3;
            if (once(e, 'aim')) { d.sa = angP(e.x, e.y); d.fx.push(sweepWarn(e, d.sa, 0.9)); }
            if (animP(e) >= 1) { e.play('swing'); e.st = 0.9 * 0.38; }
          } else {
            const q = animP(e);
            if (q >= 0.48 && once(e, 'cut')) { hurtAll((qq) => inSweep(e, d.sa, qq), 0.5, 'the Hive Queen\'s scythes'); GAME.shake(0.35); GAME.sfx('laser'); }
            if (q >= 1) rest(e, WAIT[d.form] + 0.3);
          }
          break;
        }
        case 'crescent': {
          const q = animP(e);
          if (q >= 0.48 && once(e, 'cut')) {
            const a = angP(e.x, e.y);
            if (d.form === 3) for (const k of [-1, 0, 1]) blade(e, a + k * 0.42, 215);
            else blade(e, a, 205);
            GAME.shake(0.25); GAME.sfx('laser');
          }
          if (q >= 1) rest(e);
          break;
        }
        case 'brood': {
          const q = animP(e);
          if (q >= 0.5 && once(e, 'lay')) {
            const n = Math.min(2, 2 - minions()), b = bounds(e), x0 = e.x, y0 = e.y - (80 + d.lift) * SC;
            for (let i = 0; i < n; i++) {
              let x = 0, y = 0;
              for (let k = 0; k < 20; k++) {
                const a = rand(0, TAU), r = rand(150, 240);
                x = clamp(p.x + Math.cos(a) * r, FL.x0 + 90, FL.x1 - 90); y = clamp(p.y + Math.sin(a) * r * 0.7, FL.y0 + 90, b.y1);
                if (!GAME.blockedAt(x, y, 16, { r: 16 }) && Math.hypot(x - p.x, y - p.y) > 130) break;
              }
              const T = 0.6 + i * 0.1, kind = d.form === 3 ? 'boss_brood' : 'boss_mite';
              GAME.fxFn(T, (c, qq) => { const ex = lerp(x0, x, qq), ey = lerp(y0, y, qq) - Math.sin(qq * PI) * 120; D.glow(c, ex, ey, 16, P.acid.rgb, 0.6); c.beginPath(); D.ell(c, ex, ey, 7, 9); c.fillStyle = '#7a4596'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke(); });
              GAME.later(T, () => {
                if (!G.room || e.dead || e.data.act === 'reborn') return;
                const egg = GAME.spawnEnemy('queen_egg', x, y, { active: true, noPoof: true });
                if (egg) { egg.data.kind = kind; egg.data.hatch = 4; }
                GAME.sfx('splash');
              });
            }
          }
          if (q >= 1) rest(e);
          break;
        }
        case 'stuck': {
          e.play('stagger', true);
          if (d.at > 2.0) { d.liftTo = LIFT[d.form]; d.liftK = 4; rest(e, 0.4); }
          break;
        }
        /* ---------------- I -> II */
        case 'rise': {
          const q = animP(e);
          if (q >= 0.22 && once(e, 'burst')) { GAME.shake(0.9); GAME.sfx('boom'); shove(e, e.x, e.y, 230); }
          d.liftTo = q > 0.45 ? 44 : 0; d.liftK = 3;
          if (q >= 1) { d.form = 2; d.n = 0; e.flying = true; rest(e, 0.9); }
          break;
        }
        /* ---------------- II & III: in the air */
        case 'air': {
          e.play('hover', true);
          const b = bounds(e), hx = CX() + Math.sin(G.t * 0.45) * (d.form === 3 ? 150 : 210), hy = d.form === 3 ? 268 : 252;
          const tx = clamp(hx, b.x0, b.x1), ty = clamp(hy, b.y0, b.y1), dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
          if (dist > 2) { const k = Math.min(1, (170 * dt) / dist); e.x += dx * k; e.y += dy * k; }
          d.liftTo = LIFT[d.form]; d.liftK = 4;
          if (d.at > d.wait) pick(e);
          break;
        }
        case 'snipe': {
          // a thin line tracks you, locks and flashes, then one stinger flies down it
          const AIM = d.form === 3 ? 0.55 : 0.7, LOCK = 0.3, N = 3;
          if (!d.sn) { d.sn = { k: 0, t: 0, a: angP(e.x, e.y) }; d.fx.push(GAME.fxFn(30, (c) => drawSnipe(c, e))); }
          const S = d.sn; S.t += dt;
          if (S.t < AIM) S.a = angP(e.x, e.y);
          else if (S.t >= AIM + LOCK && !S.fired) {
            S.fired = true; e.play('sting');
            shot(e, e.x, e.y, S.a, 400, { dmg: 1, z: (d.lift + 8) * SC, r: 7, name: 'the Hive Queen\'s stinger', onUpdate: sink, draw: (c, s) => K.stinger(c, s.x, s.y - s.z, Math.atan2(s.vy, s.vx)) });
            GAME.sfx('eshoot');
          }
          if (S.t >= AIM + LOCK + 0.4) { S.k++; S.t = 0; S.fired = false; e.play('hover'); if (S.k >= N) rest(e); }
          break;
        }
        case 'strafe': {
          // she flies to the wall at your height, marks the row, then swoops across it
          if (!d.sv) { d.sv = 'go'; d.sd = p.x < CX() ? 1 : -1; d.liftTo = 26; d.liftK = 4; }
          const W0 = FL.x0 + 46, W1 = FL.x1 - 46;
          if (d.sv === 'go') {
            e.play('hover', true);
            const tx = d.sd < 0 ? W0 : W1, ty = clamp(p.y, FL.y0 + 110, FL.y1 - 30), dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
            if (dist > 6) { const k = Math.min(1, (480 * dt) / dist); e.x += dx * k; e.y += dy * k; }
            if (dist <= 6 || d.at > 2.2) {
              d.sv = 'aim'; d.t0 = d.at; d.sy = e.y; e.play('wind');
              d.fx.push(warnLane(e.x, e.y - 10, d.sd < 0 ? 0 : PI, W1 - W0, 84, (d.form === 3 ? 0.65 : 0.85) + 0.15, { fill: true }));
            }
          } else if (d.sv === 'aim') {
            e.st -= dt * 0.4;
            if (d.at - d.t0 > (d.form === 3 ? 0.65 : 0.85)) { d.sv = 'dash'; e.play('lunge'); d.lhit = false; GAME.sfx('charge'); }
          } else if (d.sv === 'dash') {
            const dir = -d.sd; e.extra.dirx = dir; e.extra.diry = 0;
            e.x += dir * 780 * dt;
            if (!d.lhit && hurtAll((q) => Math.abs(q.x - e.x) < 46 && Math.abs(q.y - d.sy) < 40, 0.5, 'the Hive Queen\'s swoop')) d.lhit = true;
            const egg = eggAhead(e.x, e.y, dir, 0);
            if (egg) { stick(e, egg); break; }
            if ((dir > 0 && e.x >= W1) || (dir < 0 && e.x <= W0)) {
              e.x = clamp(e.x, W0, W1); GAME.shake(0.2);
              if (d.form === 3 && !d.again) { d.again = true; d.sd = -d.sd; d.sv = 'go'; d.at = 0; }
              else rest(e);
            }
          }
          break;
        }
        case 'dive': {
          if (once(e, 'up')) { e.play('ascend'); d.dv = 'up'; d.liftTo = 500; d.liftK = 3.2; e.contact = 0; GAME.sfx('charge'); }
          if (d.dv === 'up') {
            if (d.lift > 280) {
              d.dv = 'track'; d.t0 = d.at; e.invuln = true; e.hidden = true; e.x = p.x; e.y = clamp(p.y, FL.y0 + 100, bounds(e).y1);
              d.fx.push(GAME.fxFn(9, (c) => drawShadow(c, e), { under: true }));
            }
          } else if (d.dv === 'track') {
            d.trackT = d.form === 3 ? 1.1 : 1.3;
            if (d.at - d.t0 < d.trackT) { const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy); if (dist > 2) { const k = Math.min(1, (165 * dt) / dist); e.x += dx * k; e.y += dy * k; } }
            const b = bounds(e); e.x = clamp(e.x, b.x0 - 30, b.x1 + 30); e.y = clamp(e.y, FL.y0 + 100, b.y1);
            if (d.at - d.t0 > d.trackT + 0.5) { d.dv = 'fall'; e.play('fall'); d.lift = Math.min(d.lift, 440); d.liftTo = 0; d.liftK = 16; e.invuln = false; e.hidden = false; }
          } else if (d.dv === 'fall') {
            if (d.lift < 16) {
              d.lift = 0; d.liftTo = 0; d.dv = 'landed'; d.t0 = d.at; e.play('landed'); e.contact = 0;
              for (const f of d.fx) endFx(f); d.fx = [];
              GAME.shake(0.9); GAME.sfx('boom'); GAME.hitstop(0.05);
              hurtAll((q) => feetIn(q, e.x, e.y, 84, 40), 0.5, 'the Hive Queen\'s dive');
              shove(e, e.x, e.y, 150, 360);
            }
          } else if (d.dv === 'landed') {
            e.play('landed', true);
            if (d.at - d.t0 > 1.8) { // stuck in the floor: your window
              if (d.form === 3 && !d.again) { d.again = true; d.f = {}; d.dv = null; }
              else rest(e);
            }
          }
          break;
        }
        /* ---------------- bar 1 empty -> III */
        case 'reborn': {
          e.hp = Math.max(e.hp, 0.01);
          if (d.at < 3.0) { // fallen; the Heart starts to beat again after 1.6 s
            e.play('fallen', true); e.extra.pulse = seg(d.at, 1.6, 3.0);
            if (d.at > 1.6 && once(e, 'beat')) GAME.sfx('charge');
            break;
          }
          if (once(e, 'rise')) { e.play('crownbreak'); e.extra.pulse = 0; e.extra.title = e.title = TITLE[3]; e.extra.marks = []; e.maxHp = Math.max(1, Math.round(HP2 * d.hpK)); if (G.room && G.room.bossMax) G.room.bossMax.hive_queen = 0; /* the bar refills to her new max */ GAME.sfx('bossroar'); }
          const q = animP(e);
          e.hp = Math.max(0.01, e.maxHp * seg(q, 0.25, 0.9));
          if (q >= 0.3 && once(e, 'crash')) { GAME.shake(1); GAME.sfx('boom'); GAME.hitstop(0.1); shove(e, e.x, e.y, 170, 360); }
          if (q >= 0.42 && once(e, 'banner')) bannerFx();
          if (q >= 0.5 && once(e, 'tide')) startTide();
          d.liftTo = q > 0.8 ? 18 : 0; d.liftK = 3;
          if (q >= 1) { e.hp = e.maxHp; d.form = 3; d.n = 0; d.spd = 1.1; rest(e, 1.1); }
          break;
        }
        /* ---------------- III: the Heart's wrath */
        case 'wrath': {
          e.play('wrath', true);
          const TEL = 1.1, ON = 4.0, HALF = ON / 2;
          if (once(e, 'w')) {
            d.wdir = Math.random() < 0.5 ? 1 : -1; d.wa = angP(e.x, e.y) - d.wdir * 0.75; d.wL = [0, 0]; d.whit = 0; GAME.sfx('charge');
            d.fx.push(GAME.fxFn(9, (c) => drawWrath(c, e, true), { under: true }), GAME.fxFn(9, (c) => drawWrath(c, e, false)));
          }
          const k = d.at - TEL;
          for (let i = 0; i < 2; i++) d.wL[i] = NX.beamEnd(e.x, e.y - 26, d.wa + i * PI, 900, 26);
          if (k >= 0 && k < ON) {
            if (once(e, 'on')) { GAME.sfx('laser'); GAME.shake(0.4); }
            const pause = k > HALF - 0.45 && k < HALF;
            if (!pause) d.wa += (k >= HALF ? -d.wdir : d.wdir) * 0.42 * dt;
            if (G.t > d.whit) for (let i = 0; i < 2; i++) if (hurtAll((q) => NX.beamHits(e.x, e.y - 26, d.wa + i * PI, d.wL[i], q, 14), 0.5, 'the Heart\'s wrath')) d.whit = G.t + 0.9;
          }
          if (k >= ON) rest(e);
          break;
        }
      }
    },
    onHit(e, dmg) {
      const d = e.data;
      if (d.act === 'stuck') e.hp -= dmg * 0.5; // scythes stuck in an egg cluster: +50% damage
      floorHp(e);
    },
    onDeath(e) {
      const d = e.data; for (const f of d.fx || []) endFx(f);
      killMinions('hive_queen');
      const T = tide(); if (T) T.deathAt = G.t;
      e.extra.lift = d.lift; GAME.hitstop(0.35); GAME.shake(1.2);
    },
    draw(c, e) { if (e.hidden && !e.dead) return; bossDraw(c, e); },
  });
  /* Her hitbox: an ellipse over the body she actually draws (see bodyBox in game_bosses.js):
     the gown in form I, the flying body after, raised by her lift. Flying, it reaches halfway
     down to her shadow, so shots fired level with her still land (generous on purpose). */
  function hitbox(e) {
    const d = e.data, gown = d.form === 1, W = gown ? 92 : 104;
    bodyBox(e, -W, -232 - d.lift, W, gown ? 0 : -d.lift * 0.5);
  }
  // a phase can't be skipped, and bar 1 never kills her
  function floorHp(e) {
    const d = e.data;
    if (d.form === 1) e.hp = Math.max(e.hp, e.maxHp * PH2 - 1);
    else if (d.form === 2) e.hp = Math.max(e.hp, FLOOR);
  }

  /* ------------------------------------------------------------ telegraph drawing */
  function drawSnipe(c, e) {
    const d = e.data, S = d.sn; if (e.dead || d.act !== 'snipe' || !S || S.fired) return;
    const AIM = d.form === 3 ? 0.55 : 0.7, lock = S.t >= AIM, z0 = (d.lift + 8) * SC;
    const L = NX.beamEnd(e.x, e.y, S.a, 900, 0), x1 = e.x + Math.cos(S.a) * L, y1 = e.y + Math.sin(S.a) * L - 30;
    c.save();
    if (lock) { c.globalAlpha *= 0.55 + 0.45 * Math.sin(G.t * 40); c.lineWidth = 3; }
    else { c.globalAlpha *= 0.3 + 0.5 * (S.t / AIM); c.setLineDash([8, 8]); c.lineDashOffset = -G.t * 60; c.lineWidth = 1.6; }
    c.strokeStyle = `rgb(${P.enemyShot.rgb})`; c.beginPath(); c.moveTo(e.x, e.y - z0); c.lineTo(x1, y1); c.stroke();
    c.restore();
  }
  // her shadow hunting you during a dive: it darkens and tightens as she commits, then flashes on the lock
  function drawShadow(c, e) {
    const d = e.data; if (e.dead || d.act !== 'dive') return;
    const k = d.at - d.t0, lock = k > d.trackT, fall = d.dv === 'fall', g = fall ? 1 - clamp(d.lift / 440) : clamp(k / (d.trackT + 0.5));
    c.beginPath(); D.ell(c, e.x, e.y, 46 + 34 * g, 18 + 14 * g); c.fillStyle = `rgba(20,8,26,${0.25 + 0.35 * g})`; c.fill();
    K.floorRing(c, e.x, e.y, 84, 40, 1, P.enemyShot.rgb, G.t * (lock ? 4 : 1.2));
    if (lock && !fall) { c.save(); c.globalAlpha *= 0.5 + 0.5 * Math.sin(G.t * 30); c.lineWidth = 3; c.strokeStyle = `rgb(${P.enemyShot.rgb})`; c.beginPath(); D.ell(c, e.x, e.y, 84, 40); c.stroke(); c.restore(); }
  }
  // the cracked Heart: a pillar of light down to the floor, then a beam line across it
  function drawWrath(c, e, floor) {
    const d = e.data; if (e.dead || d.act !== 'wrath') return;
    const k = d.at - 1.1, cy = e.y - (128 + d.lift) * SC, by = e.y - 26, HALF = 2.0;
    const flash = k > HALF - 0.45 && k < HALF ? 0.5 + 0.5 * Math.sin(G.t * 40) : 0;
    if (k < 0) {
      const a = clamp(d.at / 1.1);
      if (!floor) { D.glow(c, e.x, cy, 30 + 40 * a, P.enemyShot.rgb, 0.4 + 0.5 * a); return; }
      c.save(); c.globalAlpha *= 0.4 + 0.5 * a; c.setLineDash([10, 8]); c.lineDashOffset = -G.t * 60;
      for (let i = 0; i < 2; i++) { const ang = d.wa + i * PI, L = d.wL[i]; c.beginPath(); c.moveTo(e.x, by); c.lineTo(e.x + Math.cos(ang) * L, by + Math.sin(ang) * L); c.lineWidth = 2 + 2 * a; c.strokeStyle = `rgba(${P.enemyShot.rgb},0.9)`; c.stroke(); }
      // arrows: which way it will turn
      c.setLineDash([]); c.lineWidth = 3; c.strokeStyle = `rgba(${P.enemyShot.rgb},0.9)`;
      for (let i = 0; i < 2; i++) { const ang = d.wa + i * PI; c.beginPath(); c.ellipse(e.x, by, 120, 70, 0, ang + d.wdir * 0.12, ang + d.wdir * 0.5, d.wdir < 0); c.stroke(); }
      c.restore();
      return;
    }
    if (k >= 4.0) return;
    if (!floor) { ART.FX.laser(c, e.x, cy, e.x, by, G.t, 1.1, 'enemy'); return; } // the pillar from the Heart, in front of her
    for (let i = 0; i < 2; i++) { const ang = d.wa + i * PI, L = d.wL[i]; ART.FX.laser(c, e.x, by, e.x + Math.cos(ang) * L, by + Math.sin(ang) * L, G.t, 0.9, 'enemy'); }
    D.glow(c, e.x, by, 60, P.enemyShot.rgb, 0.8);
    if (flash) { c.save(); c.globalAlpha *= flash; for (let i = 0; i < 2; i++) { const ang = d.wa + i * PI, L = d.wL[i]; D.line(c, e.x, by, e.x + Math.cos(ang) * L, by + Math.sin(ang) * L, '#ffffff', 5); } c.restore(); }
  }
  // "SHE RISES AGAIN" across the top of the room
  function bannerFx() {
    GAME.fxFn(2.6, (c, q) => {
      const a = seg(q, 0, 0.12) * (1 - seg(q, 0.8, 1));
      c.save(); c.globalAlpha *= a;
      const x = CX(); // the room's middle (13x7 on game.html, bigger on mobile.html)
      c.fillStyle = 'rgba(10,8,14,0.78)'; c.beginPath(); D.rr(c, x - 230, 318, 460, 62, 10); c.fill();
      D.label(c, 'SHE RISES AGAIN', x, 342 - 4 * (1 - easeOut(seg(q, 0, 0.2))), 24, '#ff7ab8', 'center');
      D.label(c, 'the Hive Queen · reborn', x, 366, 10, P.cream.d, 'center');
      c.restore();
    });
  }

  /* ------------------------------------------------------------ her eggs */
  E.define('queen_egg', {
    art: 'enemy.queen_egg', name: 'Royal Egg', hp: 5, r: 17, hitY: 22, mass: 99, contact: 0, scale: 1.35,
    init(e) { e.noMove = true; e.ignoreClear = true; e.noDrop = true; e.extra = e.extra || {}; e.data.t = 0; e.data.minionOf = 'hive_queen'; },
    update(e, dt) {
      const d = e.data; d.t += dt; e.vx = e.vy = 0;
      const T = d.hatch || 4; e.extra.ripe = d.t / T;
      if (d.t >= T) {
        const m = GAME.spawnEnemy(d.kind || 'boss_mite', e.x, e.y + 4, { active: true, noPoof: true });
        if (m) m.data.minionOf = 'hive_queen';
        GAME.fxFn(0.4, (c, q) => BK.gooBurst(c, e.x, e.y - 18, 10, q, 7)); GAME.decal('splat', e.x, e.y, { scale: 0.6, ramp: ART.GOO }); GAME.sfx('die');
        e.noSplat = true; e.dead = true; e.deathT = 99;
      }
    },
    onDeath(e) { e.deathT = 99; GAME.fxFn(0.4, (c, q) => BK.gooBurst(c, e.x, e.y - 18, 10, q, 7)); },
    draw(c, e) {
      if (e.dead) return;
      const s = ART.makeState(e.art, 'idle', e.st, { time: e.age, ripe: clamp(e.extra.ripe || 0), variant: e.champion ? 1 : 0, flash: e.flash > 0 ? 0.5 : 0 });
      ART.draw(c, e.art, s, e.x, e.y, 1.35);
    },
  });

  NX.BOSSES.push('hive_queen');
})();
