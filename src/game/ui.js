/* =====================================================================
   UI — title, HUD, boss intro, floor cards, pause, death, victory.
   GAME.UI.step(dt) returns false when a screen owns the frame.
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, W = GAME.W, H = GAME.H;
  const I = GAME.Input;
  const HUD = () => ART.HUD;
  const SKINS = (GAME.Characters && GAME.Characters.list.length) ? GAME.Characters.list : Object.keys(P.skins);
  const store = GAME.Save;
  const CH_ = () => GAME.Characters;
  const pageOf = (i) => (CH_() && CH_().defs[SKINS[i]] ? CH_().defs[SKINS[i]].page || 1 : 1);
  const pageIdx = (pg) => SKINS.map((k, i) => i).filter((i) => pageOf(i) === pg);
  const PAGES = () => Math.max(...SKINS.map((k, i) => pageOf(i)));
  const isOpen = (id) => !CH_() || !CH_().isOpen || CH_().isOpen(id);
  const pageOpen = (pg) => !CH_() || !CH_().pageOpen || CH_().pageOpen(pg);

  const UI = (GAME.UI = { t: 0, menu: 0, fade: 0, card: null, bannerQ: null, titleRoom: null });
  // full-screen fills (dims, title backdrop). UI.screen = [x, y, w, h] in UI units when the
  // screen is bigger than the 960x576 box the menus are drawn in (mobile.html)
  UI.fill = (c) => { const r = UI.screen; if (r) c.fillRect(r[0], r[1], r[2], r[3]); else c.fillRect(0, 0, W, H); };

  const ok = () => I.hit('enter') || I.hit(' ') || (I.pad && I.pad.cur.a && !I.padPrevA);
  const up = () => I.hit('w') || I.hit('arrowup');
  const down = () => I.hit('s') || I.hit('arrowdown');
  const left = () => I.hit('a') || I.hit('arrowleft');
  const right = () => I.hit('d') || I.hit('arrowright');

  UI.init = () => {
    if (GAME.Save && G.run) GAME.Save.commit();
    G.mode = 'title'; UI.t = 0; UI.scrT = 0; UI.tfocus = 0; UI.howto = false;
    const want = store.get().skin || 'ranger';
    UI.skinIdx = isOpen(want) ? Math.max(0, SKINS.indexOf(want)) : 0;
  };
  // new characters earned (mid-run from Save.commit, or at the end of a run)
  UI.unlocked = (ids) => {
    if (!ids || !ids.length) return;
    if (G.run) G.run.unlocked = (G.run.unlocked || []).concat(ids.filter((k) => !(G.run.unlocked || []).includes(k)));
    const names = ids.map((k) => (CH_().defs[k] ? CH_().defs[k].name : k).toUpperCase()).join(' · ');
    if (G.run && G.run.crew2Opened) UI.banner('CREW II UNLOCKED', 'NEW: ' + names);
    else UI.banner('NEW CHARACTER UNLOCKED', names);
    GAME.sfx('item');
  };

  UI.banner = (title, sub) => { UI.bannerQ = { title, sub, t: 0 }; };
  UI.toast = (text, dur = 2.2) => { UI.toastQ = { text, t: 0, dur }; };
  UI.onEnterRoom = (room, first) => {
    if (room.type === 'start' && first && G.run) UI.card = { title: `FLOOR ${G.run.floorNum}`, sub: (G.run.floor && G.run.floor.name || '').toUpperCase(), t: 0 };
  };
  UI.showDeath = () => { if (G.mode === 'dead') return; G.mode = 'dead'; UI.t = 0; UI.menu = 0; record(false); };
  UI.showVictory = () => { G.mode = 'win'; UI.t = 0; UI.menu = 0; record(true); };
  UI.floorTransition = (n) => { G.mode = 'floorTrans'; UI.ft = { n, t: 0, done: false }; };
  function record(win) {
    const before = CH_() ? CH_().earned() : [];
    if (GAME.Save) GAME.Save.commit();
    const s = store.get(), c2 = CH_() ? CH_().crew2(s) : false;
    // wins in a row, counted only once Crew II is open (the Rook & Raze unlock)
    s.streak2 = win && c2 ? (s.streak2 || 0) + 1 : 0;
    s.runs = (s.runs || 0) + 1; if (win) s.wins = (s.wins || 0) + 1;
    if (win && G.player) { s.winsBy = s.winsBy || {}; const who = G.player.charId || G.player.skin; s.winsBy[who] = (s.winsBy[who] || 0) + 1; }
    if (win && G.run && G.player) {
      const p = G.player, had = (id) => G.run.itemsTaken.includes(id) || p.items.includes(id) || (p.active && p.active.id === id);
      if (had('aegis')) s.winAegis = true;
      if (had('combat_stim')) s.winStim = true;
    }
    s.bestFloor = Math.max(s.bestFloor || 0, G.run ? G.run.floorNum : 0);
    if (win && (!s.bestTime || G.run.time < s.bestTime)) s.bestTime = G.run.time;
    s.skin = SKINS[UI.skinIdx];
    store.set(s);
    if (CH_() && G.run && !c2 && CH_().crew2(s)) G.run.crew2Opened = true;
    if (CH_() && G.run) { const nu = CH_().earned(s).filter((k) => !before.includes(k)); if (nu.length) G.run.unlocked = (G.run.unlocked || []).concat(nu.filter((k) => !(G.run.unlocked || []).includes(k))); }
  }

  /* ------------------------------------------------------------ menu helpers */
  UI.rects = []; UI.anim = {};
  function hitRect() {
    if (I.mx == null || I.mx < -100) return null;
    for (let i = UI.rects.length - 1; i >= 0; i--) { const b = UI.rects[i]; if (I.mx >= b.x && I.mx <= b.x + b.w && I.my >= b.y && I.my <= b.y + b.h) return b; }
    return null;
  }
  function toScreen(mode) { G.mode = mode; UI.scrT = 0; UI.pickT = 0; UI.rects = []; GAME.sfx('menu'); }
  function pick(i) { if (i === UI.skinIdx) return; UI.skinIdx = i; UI.pickT = 0; GAME.sfx('menu'); }
  function deploy() {
    if (!isOpen(SKINS[UI.skinIdx])) { GAME.sfx('deny'); UI.denyT = 0; return; }
    GAME.Audio.unlock(); G.settings.skin = SKINS[UI.skinIdx];
    const s = store.get(); s.skin = G.settings.skin; store.set(s);
    GAME.sfx('item'); if (G.canvas && G.canvas.style) G.canvas.style.cursor = 'default';
    GAME.Floor.newRun({ skin: G.settings.skin });
  }

  /* ------------------------------------------------------------ step */
  UI.step = (dt) => {
    UI.t += dt;
    if (UI.bannerQ) { UI.bannerQ.t += dt; if (UI.bannerQ.t > 3) UI.bannerQ = null; }
    if (UI.toastQ) { UI.toastQ.t += dt; if (UI.toastQ.t > UI.toastQ.dur) UI.toastQ = null; }
    if (UI.card) { UI.card.t += dt; if (UI.card.t > 2.6) UI.card = null; }
    if (I.hit('m')) { G.muted = !G.muted; UI.toast(G.muted ? 'SOUND OFF' : 'SOUND ON', 1.2); }
    switch (G.mode) {
      case 'title': {
        UI.scrT = (UI.scrT || 0) + dt;
        const b = hitRect();
        if (UI.howto) { UI.howT = (UI.howT || 0) + dt; if (UI.howT > 0.2 && (ok() || I.hit('escape') || I.hit('mouse'))) { UI.howto = false; GAME.sfx('menu'); } return false; }
        const N = 3;
        if (down() || right()) { UI.tfocus = (UI.tfocus + 1) % N; GAME.sfx('menu'); }
        if (up() || left()) { UI.tfocus = (UI.tfocus + N - 1) % N; GAME.sfx('menu'); }
        if (b && I.moved && b.idx !== UI.tfocus) { UI.tfocus = b.idx; GAME.sfx('menu'); }
        let act = null;
        if (I.hit('enter') || I.hit(' ')) act = UI.tfocus;
        if (I.hit('mouse') && b) act = b.idx;
        if (act === 0) { GAME.Audio.unlock(); toScreen('crew'); }
        else if (act === 1) { UI.howto = true; UI.howT = 0; GAME.sfx('menu'); }
        else if (act === 2) { G.muted = !G.muted; GAME.sfx('menu'); }
        return false;
      }
      case 'crew': {
        UI.scrT = (UI.scrT || 0) + dt; UI.pickT = (UI.pickT || 0) + dt; UI.denyT = (UI.denyT ?? 9) + dt; UI.devT = (UI.devT ?? 9) + dt; UI.tabDenyT = (UI.tabDenyT ?? 9) + dt;
        // standing on a page that just closed (Dev Mode switched off) -> back to Crew I
        if (!pageOpen(pageOf(UI.skinIdx))) { UI.skinIdx = (UI.lastOn && UI.lastOn[1]) ?? pageIdx(1)[0]; UI.pickT = 0; }
        const goPage = (np) => {
          const cur = pageOf(UI.skinIdx); if (np === cur) return;
          if (!pageOpen(np)) { GAME.sfx('deny'); UI.tabDenyT = 0; return; }
          UI.lastOn = UI.lastOn || {}; UI.lastOn[cur] = UI.skinIdx; pick(UI.lastOn[np] ?? pageIdx(np)[0]);
        };
        const pg = pageOf(UI.skinIdx), list = pageIdx(pg), n = list.length, cols = 3, pos = list.indexOf(UI.skinIdx);
        if (left()) pick(list[(pos + n - 1) % n]);
        if (right()) pick(list[(pos + 1) % n]);
        if (up()) { let q = pos - cols; if (q < 0) { q = pos; while (q + cols < n) q += cols; } pick(list[q]); }
        if (down()) { let q = pos + cols; if (q >= n) q = pos % cols; pick(list[q]); }
        for (let k = 0; k < Math.min(9, n); k++) if (I.hit(String(k + 1))) pick(list[k]);
        if (I.hit('tab') || I.hit('q') || I.hit('e') || I.hit('pagedown') || I.hit('pageup')) goPage((pg % PAGES()) + 1);
        const b = hitRect();
        UI.hoverId = b ? b.id : null;
        if (I.hit('mouse') && b) {
          if (b.id === 'dev') { const sv = store.get(); sv.dev = !sv.dev; store.set(sv); GAME.sfx(sv.dev ? 'item' : 'menu'); UI.devT = 0; return false; }
          if (b.id === 'deploy') { deploy(); return false; }
          if (b.id === 'back') { toScreen('title'); return false; }
          if (b.id.startsWith('page')) { goPage(b.idx); return false; }
          if (b.id.startsWith('card')) {
            if (b.idx === UI.skinIdx && G.t - (UI.lastClick ?? -9) < 0.4) { deploy(); return false; } // double-click deploys
            UI.lastClick = G.t; pick(b.idx);
          }
        }
        if (I.hit('enter') || I.hit(' ')) { deploy(); return false; }
        if (I.hit('escape') || I.hit('backspace')) toScreen('title');
        return false;
      }
      case 'play':
        if (I.hit('escape') || I.hit('p')) { G.mode = 'pause'; UI.menu = 0; GAME.sfx('menu'); return false; }
        return true;
      case 'pause': {
        const items = ['RESUME', 'SMART COMBOS', 'RESTART RUN', 'QUIT TO TITLE'];
        if (up()) { UI.menu = (UI.menu + items.length - 1) % items.length; GAME.sfx('menu'); }
        if (down()) { UI.menu = (UI.menu + 1) % items.length; GAME.sfx('menu'); }
        if (I.hit('escape') || I.hit('p') || I.hit('backspace')) { G.mode = 'play'; return false; }
        const b = hitRect(), onRow = b && /^pm/.test(b.id), tap = I.hit('mouse') && onRow;
        if (onRow && I.moved) UI.menu = b.idx;
        if (tap) UI.menu = b.idx;
        const flip = UI.menu === 1 && (I.hit('left') || I.hit('right') || I.hit('a') || I.hit('d') || I.hit('arrowleft') || I.hit('arrowright'));
        if (I.hit('enter') || tap || flip) {
          GAME.sfx('menu');
          if (UI.menu === 0) G.mode = 'play';
          else if (UI.menu === 1) { if (GAME.Combos) GAME.Combos.set(!GAME.Combos.on()); } // SMART COMBOS on / off (saved)
          else if (UI.menu === 2) { if (GAME.Save) GAME.Save.commit(); GAME.Floor.newRun({ skin: G.player.skin }); }
          else UI.init();
        }
        return false;
      }
      case 'intro': {
        G.intro.t += dt;
        if (G.intro.t > 2.6 || (G.intro.t > 0.7 && (I.hit('enter') || I.hit(' ') || I.hit('escape')))) { G.mode = 'play'; G.intro = null; }
        return false;
      }
      case 'floorTrans': {
        const f = UI.ft; f.t += dt;
        if (!f.done && f.t > 0.7) { f.done = true; GAME.Floor.enterFloor(f.n); G.mode = 'floorTrans'; }
        if (f.t > 1.3) { G.mode = 'play'; UI.ft = null; }
        return false;
      }
      case 'dead': case 'win': {
        const b = I.hit('mouse') ? hitRect() : null;
        if (UI.t > 1.2 && (I.hit('enter') || I.hit(' ') || (b && b.id === 'again'))) { GAME.sfx('menu'); GAME.Floor.newRun({ skin: G.player.skin }); return false; }
        if (UI.t > 1.2 && (I.hit('escape') || I.hit('backspace') || (b && b.id === 'totitle'))) UI.init();
        // keep the room animating softly behind the card
        return false;
      }
    }
    return true;
  };

  /* ------------------------------------------------------------ HUD */
  function bossInfo() {
    const room = G.room; if (!room) return null;
    if (GAME.bossHP) {
      const groups = GAME.bossHP(room) || [];
      const live = groups.filter((g) => g.hp > 0);
      if (!live.length) return null;
      const hp = live.reduce((s, g) => s + g.hp, 0), max = live.reduce((s, g) => s + g.max, 0);
      return { name: String(live[0].name || 'BOSS').toUpperCase(), frac: max ? hp / max : 0, elite: live.some((g) => g.elite) };
    }
    const bosses = room.enemies.filter((e) => e.boss && !e.minion && !e.dead);
    if (!bosses.length) return null;
    const hp = bosses.reduce((s, e) => s + Math.max(0, e.hp), 0), max = bosses.reduce((s, e) => s + e.maxHp, 0);
    return { name: (bosses[0].def.name || bosses[0].type).toUpperCase(), frac: hp / max };
  }
  UI.bossInfo = bossInfo;
  // the top-left cluster: active item, hearts, counters (+ Vesper's souls), in game units.
  // Returns its height. touch.js reuses it for the Duo's bottom screen.
  UI.drawVitals = (c) => {
    const p = G.player, H_ = HUD(); if (!p || !H_) return 0;
    let bottom = 0;
      if (p.active) H_.drawActive(c, 14, 12, p.active.charge, p.active.max, G.t, (GAME.Items.defs[p.active.id] && GAME.Items.defs[p.active.id].art) || 'item.' + p.active.id);
      const R = p.rules || {};
      let cy0 = p.maxHp + p.shields > 6 ? 96 : 84;
      if (p.twin) { // ROOK & RAZE: one row each, tagged with a mini helmet
        const hx = p.active ? 112 : 42;
        [p, p.twin].forEach((q, j) => {
          const y = 16 + j * 28; c.save(); c.translate(hx - 20, y + 11); c.scale(0.5, 0.5); ART.HERO.helmet(c, P.skins[q.skin] || P.skins.ranger, 'down', q.dead ? 'dead' : 'normal', {}); c.restore();
          if (q.dead) { c.save(); c.globalAlpha = 0.5; } H_.drawHearts(c, hx, y, q.hp, q.maxHp, q.shields, G.t, q.overcharge || 0); if (q.dead) c.restore();
        });
        cy0 = 104;
      } else H_.drawHearts(c, p.active ? 90 : 18, 16, p.hp, p.maxHp, p.shields, G.t, p.overcharge || 0, R.noHearts ? 'holo' : R.coins ? 'coins' : 'hearts');
      H_.drawCounters(c, 16, cy0, { credits: p.credits, grenades: GAME.infBombs() ? '∞' : p.grenades, keys: GAME.infKeys() ? '∞' : p.keys }, G.t);
      if (R.soulPay) { // VESPER: soul charges
        const sy = cy0 + 10 + 3 * 21, f = 0.75 + 0.25 * Math.sin(G.t * 6);
        D.glow(c, 26, sy, 10, '160,225,255', 0.6 * f);
        c.beginPath(); c.moveTo(26, sy - 8); c.quadraticCurveTo(32, sy - 1, 30, sy + 3); c.quadraticCurveTo(26, sy + 7, 22, sy + 3); c.quadraticCurveTo(20, sy - 1, 26, sy - 8); c.fillStyle = 'rgba(170,225,255,0.95)'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = P.ink; c.stroke();
        D.label(c, String(Math.max(0, p.souls | 0)).padStart(2, '0'), 39, sy + 1, 13, '#bfe6ff', 'left');
        bottom = sy + 12;
      }
      bottom = Math.max(bottom, cy0 + 3 * 21);
    return bottom;
  };
  UI.drawHud = (c) => {
    const p = G.player;
    if (!p || G.mode === 'title' || G.mode === 'boot') return;
    const H_ = HUD();
    const off = !!UI.hudOff; // Duo layouts: vitals, map, boss bar and stats live in the black space beside / below the game
    if (H_) {
      if (!off) UI.drawVitals(c);
      const rooms = off ? [] : GAME.Floor.mapRooms();
      if (rooms.length) {
        const xs = rooms.map((r) => r.x), ys = rooms.map((r) => r.y);
        const mw = (Math.max(...xs) - Math.min(...xs) + 1) * 17.4 - 2.4 + 14;
        H_.drawMinimap(c, W - 14 - mw, 12, rooms, G.t);
      }
      const b = bossInfo();
      if (b) {
        UI.bossLag = UI.bossLag == null || UI.bossLag < b.frac ? b.frac : UI.bossLag - (UI.bossLag - b.frac) * Math.min(1, G.dt * 2.5);
        if (!off) H_.drawBossBar(c, W / 2, H - 22, 440, b.frac, UI.bossLag, G.t, b.name, b.elite);
      } else UI.bossLag = null;
      if (UI.bannerQ) H_.drawBanner(c, W / 2, 128, UI.bannerQ.title, UI.bannerQ.sub, A.clamp(UI.bannerQ.t / 3));
    }
    if (UI.card) {
      const k = UI.card.t, a = A.clamp(k / 0.3) * (1 - A.clamp((k - 2) / 0.6));
      c.save(); c.globalAlpha = a;
      D.label(c, UI.card.title, W / 2, H - 92, 30, P.cream.l);
      D.label(c, UI.card.sub, W / 2, H - 62, 15, P.gold.l);
      c.restore();
    }
    if (UI.toastQ) { const a = 1 - A.clamp((UI.toastQ.t - UI.toastQ.dur + 0.4) / 0.4); c.save(); c.globalAlpha = a; D.label(c, UI.toastQ.text, W / 2, H - 120, 13, P.cream.b); c.restore(); }
    if ((I.down.has('tab') || (I.pad && I.pad.cur.select)) && !off && H_ && G.mode === 'play') { const s = p.stats; H_.drawStats(c, 16, 150, { speed: s.speed, damage: s.damage, rate: s.rate, range: s.range / 100, shot: s.shotSpeed, luck: s.luck }, G.t); }

    if (G.mode === 'intro' && G.intro && H_) {
      const t = G.intro.t;
      c.save(); c.fillStyle = `rgba(6,5,9,${0.55 * A.clamp(t / 0.25) * (1 - A.clamp((t - 2.3) / 0.3))})`; UI.fill(c); c.restore();
      const pIn = A.clamp(t / 0.5), pOut = A.clamp((t - 2.2) / 0.4);
      c.save(); c.globalAlpha = 1 - pOut;
      const ib = G.intro.boss;
      H_.drawVersus(c, W / 2, H / 2, pIn, ib && ib.art && ib.art.id, G.t, { name: ib && ib.title, elite: !!(ib && ib.elite) });
      c.restore();
    }
    if (G.mode === 'floorTrans' && UI.ft) {
      const t = UI.ft.t; const a = t < 0.7 ? A.clamp(t / 0.6) : 1 - A.clamp((t - 0.75) / 0.55);
      c.fillStyle = `rgba(6,5,9,${a})`; UI.fill(c);
    }
    if (G.mode === 'pause' || G.mode === 'dead' || G.mode === 'win') UI.rects = [];
    if (G.mode === 'pause') drawPause(c);
    if (G.mode === 'dead') drawDeath(c);
    if (G.mode === 'win') drawWin(c);
  };

  /* ------------------------------------------------------------ screens */
  function dim(c, a = 0.72) { c.fillStyle = `rgba(6,5,9,${a})`; UI.fill(c); }
  function panel(c, x, y, w, h) { if (HUD()) HUD().panel(c, x, y, w, h, { k: 10 }); else { c.fillStyle = '#1c1b22'; c.fillRect(x, y, w, h); } }
  function itemGrid(c, ids, x, y, cols = 8, size = 34) {
    ids.forEach((id, i) => {
      const def = GAME.Items.defs[id]; const a = ART.byId[(def && def.art) || 'item.' + id]; if (!a) return;
      const cx = x + (i % cols) * size + size / 2, cy = y + Math.floor(i / cols) * size + size / 2;
      ART.draw(c, a, ART.makeState(a, 'idle', G.t + i * 0.3, { variant: (def && def.variant) || 0 }), cx, cy, (def && def.kind === 'trinket' ? 1.4 : 1) * size / 64);
    });
  }
  function fmtTime(s) { const m = Math.floor(s / 60), ss = Math.floor(s % 60); return `${m}:${String(ss).padStart(2, '0')}`; }

  function drawPause(c) {
    dim(c, 0.66);
    const p = G.player;
    panel(c, 250, 70, 460, 436);
    D.label(c, 'PAUSED', W / 2, 108, 28, P.cream.l);
    D.label(c, `FLOOR ${G.run.floorNum} · ${(G.run.floor.name || '').toUpperCase()} · ${fmtTime(G.run.time)}`, W / 2, 138, 11, P.gold.l);
    const s = p.stats;
    const sk = UI.big ? 1.3 : 1.45; // phones: the numbers are already drawn bigger
    if (HUD()) { c.save(); c.translate(276, 160); c.scale(sk, sk); HUD().drawStats(c, 0, 0, { speed: s.speed, damage: s.damage, rate: s.rate, range: s.range / 100, shot: s.shotSpeed, luck: s.luck }, G.t); c.restore(); }
    D.label(c, 'UPGRADES', 560, 172, 11, P.cream.d);
    itemGrid(c, p.items.concat(p.active ? [p.active.id] : []), 438, 188, 5, 48);
    if (!p.items.length && !p.active) D.label(c, 'none yet', 560, 214, 11, P.cream.dd);
    const opts = ['RESUME', `SMART COMBOS: ${!GAME.Combos || GAME.Combos.on() ? 'ON' : 'OFF'}`, 'RESTART RUN', 'QUIT TO TITLE'];
    if (UI.touch) { // finger-sized buttons; the tap area covers the gaps too
      opts.forEach((t, i) => { const y = (UI.big ? 300 : 316) + i * 44; button(c, 'pm' + i, i, W / 2 - 140, y, 280, 42, t, { primary: i === 0, on: i === UI.menu, size: i === 0 ? 17 : 12, chevrons: false }); UI.rects[UI.rects.length - 1].y -= 3; UI.rects[UI.rects.length - 1].h += 6; });
    } else opts.forEach((t, i) => {
      const y = 390 + i * 28, on = i === UI.menu;
      UI.rects.push({ id: 'pm' + i, idx: i, x: W / 2 - 120, y: y - 15, w: 240, h: 30 });
      if (on) { c.beginPath(); D.rr(c, W / 2 - 110, y - 13, 220, 26, 8); c.fillStyle = 'rgba(244,169,34,0.16)'; c.fill(); }
      D.label(c, (on ? '▸ ' : '') + t, W / 2, y, 15, on ? P.gold.l : P.cream.d);
    });
    D.label(c, UI.touch ? (UI.hudOut ? 'Tap an option' : 'Tap an option  ·  hold STATS in-game to see these') : 'W/S select · Enter confirm · Esc resume · M mute · hold Tab in-game for stats', W / 2, UI.touch ? 498 : 496, 9, P.cream.dd);
  }

  // "new character unlocked" ribbon under the end-of-run card
  function unlockRibbon(c, y) {
    const list = (G.run && G.run.unlocked) || []; if (!list.length) return;
    const k = A.clamp((UI.t - 0.8) / 0.4); if (k <= 0) return;
    const names = list.map((id) => (CH_().defs[id] ? CH_().defs[id].name : id).toUpperCase()).join('  ·  ');
    const text = G.run.crew2Opened ? `CREW II UNLOCKED  ·  NEW:  ${names}` : `NEW CHARACTER${list.length > 1 ? 'S' : ''} UNLOCKED:  ${names}`;
    c.save(); c.globalAlpha *= k; c.font = `800 ${D.fs(12, c)}px ui-rounded, system-ui, sans-serif`;
    const w = c.measureText(text).width + 60, x = W / 2 - w / 2, yy = y + (1 - A.easeOutBack(k)) * 10;
    D.glow(c, W / 2, yy, w * 0.55, P.heroShot.rgb, 0.3);
    c.beginPath(); chamfer(c, x, yy - 14, w, 28, 8); c.fillStyle = 'rgba(61,44,20,0.95)'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.gold.l; c.stroke();
    D.star(c, x + 18, yy, 6, P.gold.l, 5, 0.45); D.star(c, x + w - 18, yy, 6, P.gold.l, 5, 0.45);
    D.label(c, text, W / 2, yy, 12, P.gold.l);
    c.restore();
  }
  function drawDeath(c) {
    const t = UI.t; dim(c, 0.78 * A.clamp(t / 0.6));
    if (t < 0.3) return;
    const a = A.clamp((t - 0.3) / 0.4);
    c.save(); c.globalAlpha = a;
    panel(c, 230, 60, 500, 456);
    D.label(c, 'K.I.A.', W / 2, 110, 46, P.alarm.l);
    D.label(c, `killed by ${G.run.deathBy || 'the hive'}`.toUpperCase(), W / 2, 150, 13, P.cream.b);
    // helmet portrait with dead eyes
    if (ART.HERO) { c.save(); c.translate(W / 2, 222); c.scale(2.1, 2.1); ART.HERO.helmet(c, ART.HERO.SKIN({ skin: G.player.skin }), 'down', 'dead', { visorDim: 0.5 }); c.restore(); }
    const rows = [['FLOOR', `${G.run.floorNum} · ${(G.run.floor.name || '').toUpperCase()}`], ['TIME', fmtTime(G.run.time)], ['KILLS', String(G.run.kills)], ['SEED', String(G.run.seed)]];
    rows.forEach(([k, v], i) => { D.label(c, k, 340, 296 + i * 24, 11, P.cream.dd, 'left'); D.label(c, v, 620, 296 + i * 24, 12, P.cream.l, 'right'); });
    itemGrid(c, G.player.items.concat(G.player.active ? [G.player.active.id] : []), 300, 392, 10, 36);
    if (t > 1.2) endButtons(c, 486, 'TRY AGAIN', 'ENTER  try again        ESC  title', 492);
    c.restore();
    unlockRibbon(c, 542);
  }

  // death / win footer: keyboard hint, or two tappable buttons on touch layouts
  function endButtons(c, y, again, hint, hy) {
    if (!UI.touch) { D.label(c, hint, W / 2, hy, 13, P.gold.l); return; }
    button(c, 'again', 0, W / 2 - 168, y - 20, 180, 40, again, { primary: true, on: true, size: 16, chevrons: false });
    button(c, 'totitle', 1, W / 2 + 24, y - 18, 144, 36, 'TITLE', { size: 12, chevrons: false });
  }
  function drawWin(c) {
    const t = UI.t; dim(c, 0.7 * A.clamp(t / 0.6));
    const a = A.clamp((t - 0.2) / 0.5);
    c.save(); c.globalAlpha = a;
    panel(c, 210, 56, 540, 464);
    D.label(c, 'EXTRACTION COMPLETE', W / 2, 104, 30, P.gold.l);
    D.label(c, 'THE HIVE HEART IS DEAD. THE STATION IS YOURS.', W / 2, 136, 12, P.cream.b);
    if (ART.byId['hero.ranger']) ART.draw(c, 'hero.ranger', ART.makeState(ART.byId['hero.ranger'], 'victory', G.t, { skin: G.player.skin }), W / 2, 284, 1.35);
    const rows = [['TIME', fmtTime(G.run.time)], ['KILLS', String(G.run.kills)], ['HITS TAKEN', String(G.run.hits)], ['SEED', String(G.run.seed)]];
    rows.forEach(([k, v], i) => { D.label(c, k, 330, 300 + i * 24, 11, P.cream.dd, 'left'); D.label(c, v, 630, 300 + i * 24, 12, P.cream.l, 'right'); });
    itemGrid(c, G.player.items.concat(G.player.active ? [G.player.active.id] : []), 290, 400, 11, 34);
    if (t > 1.2) endButtons(c, 490, 'NEW RUN', 'ENTER  new run        ESC  title', 498);
    c.restore();
    unlockRibbon(c, 546);
  }

  /* ============================================================ TITLE + CREW SELECT
     'title' : logo, the whole crew on a deploy pad, PLAY / HOW TO PLAY / SOUND
     'crew'  : portrait grid on the left, the selected character's model,
               stats and starting gear on the right, DEPLOY.
     Mouse, keyboard and gamepad (A = enter, Start = back) all work. */
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const ease = (k) => 1 - Math.pow(1 - A.clamp(k), 3);
  const chamfer = (c, x, y, w, h, k) => D.poly(c, [x + k, y, x + w - k, y, x + w, y + k, x + w, y + h - k, x + w - k, y + h, x + k, y + h, x, y + h - k, x, y + k]);
  const CARD = { dd: '#121115', d: '#17161b', b: '#1f1d24', l: '#2a2830', ll: '#3a3742' };
  const CARD_ON = { dd: '#2a1d0c', d: '#33240f', b: '#3d2c14', l: '#4c381c', ll: '#6a5230' };
  const BTN = { dd: '#121115', d: '#1b1a1f', b: '#27252c', l: '#36333c', ll: '#4a4652' };
  const anim = (id, target, rate = 14) => (UI.anim[id] = A.lerp(UI.anim[id] || 0, target, Math.min(1, (G.dt || 1 / 60) * rate)));
  const fly = (k) => { const K = P.skins[k]; return !!(K && K.fly && K.fly !== 'jet'); };

  function backdrop(c, t, dark) {
    const R = ART.ROOMS;
    c.save();
    R.drawFloor(c, 'hangar', { t, seed: 11 });
    R.drawWallsBack(c, 'hangar', { t, doors: { top: 'boss', left: 'normal', right: 'treasure', bottom: null }, state: 'closed', alarm: true });
    R.drawWallsFront(c, 'hangar', { t });
    R.drawLighting(c, 'hangar', { t, alarm: true });
    c.restore();
    c.fillStyle = `rgba(6,5,9,${dark})`; UI.fill(c);
    const g = c.createRadialGradient(W / 2, H * 0.48, 140, W / 2, H * 0.5, 640);
    g.addColorStop(0, 'rgba(6,5,9,0)'); g.addColorStop(1, 'rgba(6,5,9,0.88)');
    c.fillStyle = g; UI.fill(c);
    // drifting dust in the light
    for (let i = 0; i < 28; i++) {
      const h1 = A.hash(i * 3.17 + 1), h2 = A.hash(i * 7.71 + 2), h3 = A.hash(i * 1.37 + 3);
      const x = (((h1 * W + t * (5 + h2 * 9)) % W) + W) % W, y = (((h2 * H - t * (3 + h1 * 6)) % H) + H) % H;
      c.beginPath(); D.circ(c, x, y, 0.8 + h3 * 1.4); c.fillStyle = `rgba(255,236,200,${0.06 + 0.16 * h3 * (0.6 + 0.4 * Math.sin(t * 1.3 + i))})`; c.fill();
    }
  }

  // button text in the logo's style: cream gradient, ink outline, soft drop shadow
  function btnText(c, text, x, y, size, o = {}) {
    size = D.fs(size, c);
    c.save();
    c.font = `900 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    const sp = o.sp ?? Math.round(size * 0.14); c.letterSpacing = sp + 'px';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    x += sp / 2;
    c.fillStyle = o.shadow || 'rgba(110,50,0,0.5)'; c.fillText(text, x, y + Math.max(1.5, size * 0.1));
    c.lineWidth = Math.max(3, size * 0.22); c.strokeStyle = P.ink; c.strokeText(text, x, y);
    let fill = o.fill;
    if (!fill) { fill = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5); fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.5, P.cream.l); fill.addColorStop(0.52, P.cream.b); fill.addColorStop(1, '#d9bd88'); }
    c.fillStyle = fill; c.fillText(text, x, y);
    c.restore();
  }
  function padlock(c, x, y, s = 1, col = '#c9b48a') {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-5, -3); c.lineTo(-5, -6); c.arc(0, -6, 5, Math.PI, 0); c.lineTo(5, -3);
    c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = col; c.stroke();
    D.solid(c, (c) => D.rr(c, -7.5, -4, 15, 12, 2.6), { d: '#7c6a4a', b: col, l: '#efe0bc' }, { k: 1.4, h: 0.7, lw: 2 });
    c.fillStyle = P.ink; c.beginPath(); D.circ(c, 0, 0.8, 1.7); c.fill(); c.beginPath(); D.rr(c, -0.8, 0.8, 1.6, 3.8, 0.6); c.fill();
    c.restore();
  }
  function wrapLines(c, text, maxW, size) {
    c.save(); c.font = `800 ${D.fs(size, c)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const t2 = cur ? cur + ' ' + w : w; if (c.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2; }
    if (cur) lines.push(cur); c.restore();
    return lines;
  }
  function wrapText(c, text, x, y, maxW, size, lineH, col, align = 'left') {
    const lines = wrapLines(c, text, maxW, size);
    lines.forEach((l, i) => D.label(c, l, x, y + i * lineH, size, col, align));
    return y + lines.length * lineH;
  }

  function button(c, id, idx, x, y, w, h, label, o = {}) {
    const a = anim(id, o.on ? 1 : 0);
    UI.rects.push({ id, idx, x, y, w, h });
    c.save(); c.translate(x + w / 2, y + h / 2);
    const sc = 1 + 0.04 * a + (o.pulse ? 0.012 * Math.sin(UI.t * 4) : 0); c.scale(sc, sc);
    const k = Math.min(11, h * 0.28);
    if (a > 0.02) D.glow(c, 0, 0, w * 0.66, P.heroShot.rgb, (o.primary ? 0.34 : 0.22) * a);
    if (o.primary && o.disabled) {
      D.solid(c, (c) => chamfer(c, -w / 2, -h / 2, w, h, k), BTN, { k: 2, h: 1, lw: 2.4 });
      D.stroke(c, (c) => chamfer(c, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, k - 2.5), 'rgba(242,220,178,0.18)', 1.2);
      padlock(c, -w / 2 + 34, 1, 0.9, '#8f8676');
      btnText(c, label, 14, 1, o.size || 22, { fill: '#8f8676', shadow: 'rgba(0,0,0,0.4)' });
    } else if (o.primary) {
      D.solid(c, (c) => chamfer(c, -w / 2, -h / 2, w, h, k), D.tintRamp(P.gold, '#ffffff', 0.1 * a), { k: 3, h: 1.6, lw: 2.6 });
      // darker lower band = depth, thin highlight on top
      D.clipTo(c, (c) => chamfer(c, -w / 2, -h / 2, w, h, k), () => { c.fillStyle = 'rgba(160,80,0,0.22)'; c.fillRect(-w / 2, h * 0.12, w, h); });
      D.stroke(c, (c) => chamfer(c, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, k - 2.5), 'rgba(255,246,214,0.55)', 1.2);
      c.save(); c.globalAlpha = 0.4; c.beginPath(); D.rr(c, -w / 2 + 12, -h / 2 + 7, w - 24, 2.6, 1.3); c.fillStyle = '#fff6d6'; c.fill(); c.restore();
      btnText(c, label, 0, 0, o.size || 22);
    } else {
      D.solid(c, (c) => chamfer(c, -w / 2, -h / 2, w, h, k), BTN, { k: 2, h: 1, lw: 2.2 });
      D.stroke(c, (c) => chamfer(c, -w / 2 + 3.5, -h / 2 + 3.5, w - 7, h - 7, k - 2), a > 0.5 ? 'rgba(244,169,34,0.85)' : 'rgba(143,152,85,0.45)', 1.2);
      c.save(); c.letterSpacing = '2px'; D.label(c, label, 1, 0.5, o.size || 13, a > 0.5 ? P.gold.l : P.cream.b); c.restore();
    }
    if (a > 0.5 && o.chevrons !== false) {
      const off = w / 2 + 12 + Math.sin(UI.t * 6) * 2.5;
      D.label(c, '▸', -off, 0.5, o.primary ? 16 : 12, P.gold.l); D.label(c, '◂', off, 0.5, o.primary ? 16 : 12, P.gold.l);
    }
    c.restore();
  }

  function keycap(c, x, y, label, w = 22) {
    c.beginPath(); D.rr(c, x - w / 2, y - 11, w, 22, 5); c.fillStyle = '#2a2830'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
    c.beginPath(); D.rr(c, x - w / 2 + 2, y - 9, w - 4, 15, 4); c.fillStyle = '#3a3742'; c.fill();
    D.label(c, label, x, y - 1.5, 10, P.cream.l);
    return x + w / 2;
  }

  /* -------------------------------------------- MAIN MENU */
  function drawMenu(c, t) {
    const hero = ART.byId['hero.ranger'];
    const intro = ease(UI.scrT / 0.6);
    // light cones
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [x, s] of [[W / 2 - 190, -1], [W / 2 + 190, 1]]) {
      const g = c.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, 'rgba(255,200,120,0.10)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 18, 0); c.lineTo(x + 18, 0); c.lineTo(x + 150 * s + 120, 390); c.lineTo(x + 150 * s - 120, 390); c.closePath(); c.fill();
    }
    c.restore();
    // deploy pad
    const py = 384;
    const pg = c.createRadialGradient(W / 2, py, 10, W / 2, py, 240);
    pg.addColorStop(0, 'rgba(244,169,34,0.22)'); pg.addColorStop(1, 'rgba(244,169,34,0)');
    c.save(); c.translate(W / 2, py); c.scale(1, 0.2); c.translate(-W / 2, -py); c.fillStyle = pg; c.beginPath(); D.circ(c, W / 2, py, 240); c.fill(); c.restore();
    c.save(); c.beginPath(); D.ell(c, W / 2, py + 2, 120, 22); c.lineWidth = 2; c.strokeStyle = 'rgba(244,169,34,0.4)'; c.stroke();
    c.beginPath(); D.ell(c, W / 2, py + 2, 150 + 6 * Math.sin(t * 1.6), 29 + 1.2 * Math.sin(t * 1.6)); c.lineWidth = 1.2; c.strokeStyle = 'rgba(244,169,34,0.2)'; c.stroke(); c.restore();
    // the marine, front and center
    if (hero) {
      const drop = (1 - ease((UI.scrT - 0.1) / 0.5)) * 36, x = W / 2, y = py - drop;
      D.glow(c, x, y - 70, 150, P.heroShot.rgb, 0.12);
      ART.draw(c, hero, ART.makeState(hero, 'idle', t, { skin: 'ranger', dir: 'down', time: t }), x, y, 2.2);
    }
    // logo + tagline
    c.save(); c.globalAlpha = intro;
    if (HUD()) { c.save(); c.translate(W / 2 - 8, 122 - (1 - intro) * 16); c.scale(1.62, 1.62); D.glow(c, 14, 0, 170, P.heroShot.rgb, 0.14); HUD().drawLogo(c, 0, 0, t); c.restore(); }
    c.restore();
    // buttons
    c.save(); c.globalAlpha = ease((UI.scrT - 0.25) / 0.4);
    const f = UI.howto ? -1 : UI.tfocus;
    button(c, 'play', 0, W / 2 - 140, 418, 280, 56, 'PLAY', { primary: true, on: f === 0, pulse: f !== 0, size: 26 });
    const bw2 = UI.big ? 170 : 136, bh2 = UI.big ? 44 : 38;
    button(c, 'howto', 1, W / 2 - 4 - bw2, 486, bw2, bh2, 'HOW TO PLAY', { on: f === 1, size: 11, chevrons: false });
    button(c, 'sound', 2, W / 2 + 4, 486, bw2, bh2, G.muted ? 'SOUND: OFF' : 'SOUND: ON', { on: f === 2, size: 11, chevrons: false });
    c.restore();
    const s = store.get();
    D.label(c, s.runs ? `RUNS ${s.runs}  ·  BEST FLOOR ${s.bestFloor || 0}${s.wins ? `  ·  WINS ${s.wins}  ·  BEST ${fmtTime(s.bestTime)}` : ''}` : (UI.touch ? 'TAP PLAY TO START' : 'CLICK OR PRESS ENTER'), W / 2, 548, 9, P.cream.dd);
    D.label(c, 'v0.2', 22, 560, 8, P.cream.dd, 'left');
    if (UI.howto) drawHowTo(c, t);
  }

  function drawHowTo(c, t) {
    if (UI.touch) return drawHowToTouch(c, t);
    const a = ease(UI.howT / 0.25);
    c.save(); c.globalAlpha = a;
    dim(c, 0.6);
    const pw = 520, ph = 356, px = W / 2 - pw / 2, py = 110 + (1 - a) * 14;
    panel(c, px, py, pw, ph);
    D.label(c, 'HOW TO PLAY', W / 2, py + 34, 22, P.cream.l);
    const rows = [
      ['MOVE', ['W', 'A', 'S', 'D'], 'left stick'],
      ['SHOOT', ['↑', '←', '↓', '→'], 'right stick'],
      ['GRENADE', ['E'], 'RB'],
      ['ACTIVE ITEM', [['SPACE', 52]], 'LB'],
      ['PAUSE', [['ESC', 34]], 'START'],
      ['STATS (HOLD)', [['TAB', 34]], 'BACK'],
      ['MUTE', ['M'], ''],
    ];
    rows.forEach(([name, keys, pad], i) => {
      const y = py + 76 + i * 30;
      D.label(c, name, px + 48, y, 11, P.gold.l, 'left');
      let x = px + 190;
      keys.forEach((k) => { const [lab, w] = Array.isArray(k) ? k : [k, 22]; x = keycap(c, x + w / 2, y, lab, w) + 5; });
      if (pad) D.label(c, pad, px + pw - 48, y, 10, P.cream.d, 'right');
    });
    D.label(c, 'Clear each room to open the doors. Grab upgrades, find the boss,', W / 2, py + ph - 56, 10, P.cream.b);
    D.label(c, 'drop through the hatch. Four floors down to the Hive Heart.', W / 2, py + ph - 40, 10, P.cream.b);
    D.label(c, 'CLICK OR PRESS ENTER TO CLOSE', W / 2, py + ph - 16, 9, P.cream.dd);
    c.restore();
  }

  // touch layouts: what each on-screen control does, next to its controller button
  function drawHowToTouch(c, t) {
    const a = ease(UI.howT / 0.25);
    c.save(); c.globalAlpha = a;
    dim(c, 0.6);
    // phones get bigger text, so a wider, taller panel with shorter lines
    const big = !!UI.big, pw = big ? 780 : 560, ph = big ? 446 : 392, px = W / 2 - pw / 2, py = (big ? 64 : 92) + (1 - a) * 14;
    const c1 = px + (big ? 36 : 40), c2 = px + (big ? 186 : 200), c3 = px + pw - (big ? 36 : 48), rh = big ? 34 : 30;
    panel(c, px, py, pw, ph);
    D.label(c, 'HOW TO PLAY', W / 2, py + 32, 22, P.cream.l);
    D.label(c, 'TOUCH', c2, py + 64, 9, P.cream.dd, 'left');
    D.label(c, 'CONTROLLER', c3, py + 64, 9, P.cream.dd, 'right');
    const rows = [
      ['MOVE', big ? 'drag on the left side' : 'left thumb: drag anywhere on the left', 'left stick'],
      ['SHOOT', big ? 'hold ▲◀▼▶ on the right pad' : 'right pad: hold ▲ ◀ ▼ ▶ (slide to turn)', 'right stick / ABXY'],
      ['GRENADE', 'grenade button', 'RB'],
      ['ACTIVE ITEM', big ? 'item button (glows when full)' : 'item button (glows when charged)', 'LB'],
      ['PAUSE', '❚❚ button', 'START'],
      ['STATS', UI.hudOut ? 'always on screen' : 'hold the STATS button', 'BACK'],
    ];
    rows.forEach(([name, touch, pad], i) => {
      const y = py + (big ? 96 : 88) + i * rh;
      D.label(c, name, c1, y, 11, P.gold.l, 'left');
      D.label(c, touch, c2, y, 10, P.cream.b, 'left');
      D.label(c, pad, c3, y, 10, P.cream.d, 'right');
    });
    // the controller tip, front and center
    const ty = py + ph - (big ? 108 : 92), bh = big ? 50 : 40;
    c.beginPath(); chamfer(c, px + 36, ty - bh / 2, pw - 72, bh, 8); c.fillStyle = 'rgba(61,44,20,0.95)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.gold.l; c.stroke();
    D.label(c, 'CONTROLLER RECOMMENDED FOR THE BEST EXPERIENCE', W / 2, ty - (big ? 9 : 5), 12, P.gold.l);
    D.labelFit(c, 'Pair an Xbox, PlayStation or MFi controller over Bluetooth, then press any button.', W / 2, ty + (big ? 12 : 10), 9, P.cream.b, 'center', pw - 96);
    D.labelFit(c, 'Clear each room to open the doors. Four floors down to the Hive Heart.', W / 2, py + ph - (big ? 50 : 40), 10, P.cream.b, 'center', pw - 60);
    D.label(c, 'TAP ANYWHERE TO CLOSE', W / 2, py + ph - (big ? 20 : 16), 9, P.cream.dd);
    c.restore();
  }

  /* -------------------------------------------- CREW SELECT */
  // gold star with the number of runs won with this character
  function winStar(c, x, y, n, s = 1) {
    if (!n) return;
    c.save(); c.translate(x, y); c.scale(s, s);
    D.glow(c, 0, 0, 20, P.heroShot.rgb, 0.35);
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6.4 : 14; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
    const g = c.createLinearGradient(0, -14, 0, 12); g.addColorStop(0, P.gold.ll); g.addColorStop(0.5, P.gold.l); g.addColorStop(1, P.gold.d);
    c.fillStyle = g; c.fill(); c.lineWidth = 2.2; c.lineJoin = 'round'; c.strokeStyle = P.ink; c.stroke();
    c.font = `900 ${n > 9 ? 8.5 : 10}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,246,214,0.9)'; c.strokeText(String(n), 0, 1.2); c.fillStyle = P.visorEye; c.fillText(String(n), 0, 1.2);
    c.restore();
  }
  const winsOf = (id) => ((store.get().winsBy || {})[id] || 0);
  // an unfilled roster slot: a recessed card with a slow-breathing question mark
  function emptyCard(c, k, x, y, w, h, t) {
    const cx = x + w / 2, cy = y + h * 0.44, br = 0.5 + 0.5 * Math.sin(t * 1.6 + k * 0.9);
    D.solid(c, (c) => chamfer(c, x, y, w, h, 10), { dd: '#0c0b0f', d: '#0f0e12', b: '#131217', l: '#1a1920', ll: '#24222b' }, { k: 2, h: 1, lw: 2.2 });
    D.clipTo(c, (c) => chamfer(c, x, y, w, h, 10), () => {
      const g = c.createRadialGradient(cx, cy, 2, cx, cy, w * 0.42);
      g.addColorStop(0, `rgba(242,220,178,${0.05 + 0.03 * br})`); g.addColorStop(1, 'rgba(242,220,178,0)');
      c.fillStyle = g; c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h - 34, w, 34);
    });
    c.save(); c.beginPath(); chamfer(c, x + 7, y + 7, w - 14, h - 14, 7); c.setLineDash([5, 5]); c.lineWidth = 1.2; c.strokeStyle = 'rgba(242,220,178,0.13)'; c.stroke(); c.restore();
    c.save(); c.globalAlpha = 0.34 + 0.12 * br; D.label(c, '?', cx, cy, Math.round(h * 0.36), P.cream.d); c.restore();
    D.label(c, '? ? ?', cx, y + h - 17, 11, P.cream.dd);
  }
  function card(c, i, x, y, w, h, t) {
    const id = SKINS[i], K = P.skins[id] || P.skins.ranger, CH = GAME.Characters && GAME.Characters.defs[id];
    const sel = i === UI.skinIdx, hov = UI.hoverId === 'card' + i, open = isOpen(id);
    const a = anim('card' + i, sel ? 1 : 0, 16), hv = anim('hov' + i, hov && !sel ? 1 : 0, 16);
    UI.rects.push({ id: 'card' + i, idx: i, x, y, w, h });
    const pop = sel ? A.easeOutBack(A.clamp(UI.pickT / 0.3)) : 1;
    c.save(); c.translate(x + w / 2, y + h / 2 - 3 * a); c.scale(0.96 + 0.04 * pop, 0.96 + 0.04 * pop); c.translate(-(x + w / 2), -(y + h / 2));
    if (a > 0.02) D.glow(c, x + w / 2, y + h / 2, w * 0.8, P.heroShot.rgb, 0.3 * a);
    D.solid(c, (c) => chamfer(c, x, y, w, h, 10), a > 0.5 ? CARD_ON : CARD, { k: 2, h: 1, lw: 2.2 });
    // character color behind the headshot
    const cx = x + w / 2, hy = y + h * 0.42, hs = 1.55 * Math.min(w, h) / 124;
    D.clipTo(c, (c) => chamfer(c, x, y, w, h, 10), () => {
      const g = c.createRadialGradient(cx, hy, 4, cx, hy, 58 * hs / 1.55);
      const tint = open ? K.visor.b : '#5a5560';
      g.addColorStop(0, rgba(tint, (open ? 0.32 : 0.18) + 0.18 * a)); g.addColorStop(1, rgba(tint, 0));
      c.fillStyle = g; c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h - 34, w, 34);
    });
    // headshot
    const face = sel ? (UI.pickT < 0.7 ? 'happy' : (t % 2.6) > 2.45 ? 'blink' : 'normal') : hov ? 'focus' : 'normal';
    const headA = ART.byId['hero.head'];
    if (headA) ART.draw(c, headA, ART.makeState(headA, 'idle', t, { skin: id, face: open ? face : 'off', time: t, flash: open ? 0 : 0.9, flashColor: '#16141c' }), cx, hy + (sel ? Math.sin(t * 2.6) * 1.2 : 0), hs);
    if (!open) padlock(c, cx, hy + 8 * hs / 1.55, 1.15 * hs / 1.55, sel ? '#e8c98a' : '#a8987a');
    // dim the ones you're not on
    if (a < 0.99) D.clipTo(c, (c) => chamfer(c, x, y, w, h, 10), () => { c.fillStyle = `rgba(10,9,14,${0.34 * (1 - a) * (1 - hv)})`; c.fillRect(x, y, w, h); });
    D.labelFit(c, ((CH && CH.name) || K.name).toUpperCase(), cx, y + h - 17, 13, !open ? (a > 0.5 ? P.cream.d : P.cream.dd) : a > 0.5 ? P.gold.l : P.cream.b, 'center', w - 12);
    D.label(c, String(pageIdx(pageOf(i)).indexOf(i) + 1), x + 13, y + 14, 9, a > 0.5 ? P.gold.b : P.cream.dd);
    winStar(c, x + w - 16, y + 17, winsOf(id), 1);
    // won a run with them: a gold frame with a slow shine running across it
    const won = winsOf(id) > 0;
    if (won) {
      c.save();
      const o = ((t * 0.22 + i * 0.137) % 1.6) - 0.3, g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, P.gold.d); g.addColorStop(A.clamp(o - 0.14), P.gold.b); g.addColorStop(A.clamp(o), P.gold.ll); g.addColorStop(A.clamp(o + 0.14), P.gold.b); g.addColorStop(1, P.gold.d);
      c.beginPath(); chamfer(c, x + 2, y + 2, w - 4, h - 4, 9); c.lineWidth = 3.6; c.strokeStyle = g; c.stroke();
      c.beginPath(); chamfer(c, x + 5, y + 5, w - 10, h - 10, 7); c.lineWidth = 1; c.strokeStyle = 'rgba(255,211,90,0.35)'; c.stroke();
      c.restore();
    }
    // selection / hover border (inside the gold frame when there is one)
    if (a > 0.02 || hv > 0.02) {
      const ins = won ? 6 : 2;
      c.save(); c.beginPath(); chamfer(c, x + ins, y + ins, w - ins * 2, h - ins * 2, won ? 6.5 : 9); c.lineWidth = won ? 2 : 2.4;
      c.strokeStyle = a > hv ? (won ? `rgba(255,246,214,${a})` : `rgba(255,211,90,${a})`) : `rgba(242,220,178,${0.6 * hv})`; c.stroke(); c.restore();
    }
    c.restore();
  }

  function statBar(c, label, x, y, bw, val, col, key, rnd, t) {
    D.label(c, label, x, y, 9, P.cream.d, 'left');
    const bx = x + (UI.big ? 96 : 80), by = y - 5;
    c.beginPath(); D.rr(c, bx, by, bw, 10, 5); c.fillStyle = 'rgba(6,5,9,0.75)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(242,220,178,0.12)'; c.stroke();
    if (rnd) {
      c.save(); c.beginPath(); D.rr(c, bx, by, bw, 10, 5); c.clip(); c.fillStyle = 'rgba(242,194,48,0.4)';
      const o = (t * 26) % 12; for (let k = -16; k < bw + 12; k += 12) { c.beginPath(); c.moveTo(bx + k + o, by + 10); c.lineTo(bx + k + 5 + o, by); c.lineTo(bx + k + 9 + o, by); c.lineTo(bx + k + 4 + o, by + 10); c.fill(); }
      c.restore(); D.label(c, '?', bx + bw + 10, y, 11, P.hazard.l); return;
    }
    UI.sd = UI.sd || {};
    const tgt = A.clamp(val), cur = (UI.sd[key] = UI.sd[key] == null ? tgt : A.lerp(UI.sd[key], tgt, Math.min(1, (G.dt || 1 / 60) * 10)));
    const w = Math.max(10, bw * cur);
    c.beginPath(); D.rr(c, bx, by, w, 10, 5); c.fillStyle = col; c.fill();
    c.beginPath(); D.rr(c, bx + 2, by + 1.5, Math.max(0, w - 4), 2.6, 1.3); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
    c.fillStyle = 'rgba(6,5,9,0.45)'; for (let k = 1; k < 10; k++) c.fillRect(bx + (bw * k) / 10 - 0.5, by + 1, 1, 8);
    c.fillStyle = 'rgba(242,220,178,0.8)'; c.fillRect(bx + bw / 2 - 1, by - 3, 2, 16);
  }

  function drawCrew(c, t) {
    const hero = ART.byId['hero.ranger'];
    const intro = ease(UI.scrT / 0.4);
    const id = SKINS[UI.skinIdx], K = P.skins[id] || P.skins.ranger, CH = GAME.Characters && GAME.Characters.defs[id];
    // header
    c.save(); c.globalAlpha = intro; c.translate(0, (1 - intro) * -10);
    c.save(); c.letterSpacing = '2px'; D.label(c, 'SELECT CHARACTER', 34, 44, 24, P.cream.l, 'left'); c.restore();
    const sv = store.get();
    // DEV MODE toggle (everyone unlocked; off = back to what you've earned)
    {
      const tx = 340, ty = 32, on = !!sv.dev, k = anim('dev', on ? 1 : 0, 12), hovd = UI.hoverId === 'dev';
      UI.rects.push({ id: 'dev', idx: 0, x: tx - 6, y: ty - 6, w: 196, h: 36 });
      c.beginPath(); D.rr(c, tx - 6, ty - 6, 196, 36, 9); c.fillStyle = hovd ? 'rgba(34,32,40,0.95)' : 'rgba(18,17,22,0.9)'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = on ? 'rgba(244,169,34,0.6)' : 'rgba(242,220,178,0.16)'; c.stroke();
      c.beginPath(); D.rr(c, tx, ty + 3, 40, 20, 10); c.fillStyle = on ? 'rgba(244,169,34,0.9)' : 'rgba(40,38,46,0.95)'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = P.ink; c.stroke();
      if (on) { c.beginPath(); D.rr(c, tx + 3, ty + 5, 34, 4, 2); c.fillStyle = 'rgba(255,246,214,0.45)'; c.fill(); }
      D.solid(c, (c) => D.circ(c, tx + 10 + 20 * k, ty + 13, 7.4), on ? P.cream : { d: '#6a6472', b: '#9a94a2', l: '#c4bfcc' }, { k: 1.2, h: 0.6, lw: 1.8 });
      D.label(c, 'DEV MODE', tx + 50, ty + (UI.big ? 5 : 7), 11, on ? P.gold.l : P.cream.b, 'left');
      D.label(c, UI.big ? 'ALL UNLOCKED' : 'ALL CHARACTERS UNLOCKED', tx + 50, ty + (UI.big ? 22 : 21), 7.5, on ? P.gold.b : P.cream.dd, 'left');
    }
    button(c, 'back', 0, W - 30 - 116, 26, 116, 36, '◂  BACK', { on: UI.hoverId === 'back', size: 11, chevrons: false });
    c.restore();

    // left: portrait grid
    const lx = 28, ly = 84, lw = 424, lh = 452;
    c.save(); c.globalAlpha = intro; c.translate((1 - intro) * -30, 0);
    panel(c, lx, ly, lw, lh);
    const pg = pageOf(UI.skinIdx), np = PAGES();
    // page tabs
    let lockTip = null;
    for (let k = 1; k <= np; k++) {
      const tw = (392 - (np - 1) * 10) / np, ty = ly + 12, on = k === pg, hov = UI.hoverId === 'page' + k, shut = !pageOpen(k);
      const shake = shut && UI.tabDenyT < 0.35 ? Math.sin(UI.tabDenyT * 60) * 4 * (1 - UI.tabDenyT / 0.35) : 0, tx = lx + 16 + (k - 1) * (tw + 10) + shake;
      UI.rects.push({ id: 'page' + k, idx: k, x: tx, y: ty, w: tw, h: 26 });
      const ids = pageIdx(k), open = ids.filter((i) => isOpen(SKINS[i])).length;
      c.beginPath(); chamfer(c, tx, ty, tw, 26, 7); c.fillStyle = on ? 'rgba(244,169,34,0.22)' : shut ? 'rgba(6,5,9,0.75)' : hov ? 'rgba(242,220,178,0.08)' : 'rgba(10,9,14,0.6)'; c.fill();
      c.lineWidth = on ? 2 : 1.2; c.strokeStyle = on ? P.gold.l : shut ? `rgba(242,220,178,${hov ? 0.3 : 0.12})` : 'rgba(242,220,178,0.22)'; c.stroke();
      if (shut) {
        padlock(c, tx + 18, ty + 13, 0.62, hov ? '#c9b48a' : '#8a7c64');
        c.save(); c.letterSpacing = '2px'; D.label(c, `CREW ${'I'.repeat(k)}`, tx + 30, ty + 13, 11, hov ? P.cream.d : P.cream.dd, 'left'); c.restore();
        D.label(c, 'LOCKED', tx + tw - 12, ty + 13, 9, P.cream.dd, 'right');
        if (hov || UI.tabDenyT < 2.4) lockTip = { x: tx, w: tw, a: hov ? 1 : A.clamp((2.4 - UI.tabDenyT) / 0.4) };
        continue;
      }
      c.save(); c.letterSpacing = '2px'; D.label(c, `CREW ${'I'.repeat(k)}`, tx + 14, ty + 13, 11, on ? P.gold.l : P.cream.d, 'left'); c.restore();
      // freshly opened Crew II gets a NEW tag until you look at it
      const fresh = k === 2 && CH_() && CH_().crew2() && !store.get().seenCrew2;
      if (fresh && !on) {
        const pz = 1 + 0.08 * Math.sin(t * 6);
        c.save(); c.translate(tx + tw - 58, ty + 13); c.scale(pz, pz);
        c.beginPath(); D.rr(c, -17, -8, 34, 16, 8); c.fillStyle = P.alarm ? P.alarm.b : '#e0463a'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.ink; c.stroke();
        D.label(c, 'NEW', 0, 0.5, 9, P.cream.ll || '#fff'); c.restore();
      }
      if (k === 2 && on && CH_() && CH_().crew2() && !store.get().seenCrew2) { const sv2 = store.get(); sv2.seenCrew2 = true; store.set(sv2); }
      D.label(c, `${open}/${ids.length}`, tx + tw - 12, ty + 13, 9, on ? P.gold.b : P.cream.dd, 'right');
    }
    // every page is the same 3x3 grid; slots with no one in them yet show a '?'
    const ids = pageIdx(pg), cols = 3, gap = 10, gx = lx + 16, gy = ly + 48, slots = Math.max(9, Math.ceil(ids.length / cols) * cols);
    const cw = (392 - (cols - 1) * gap) / cols, rows = slots / cols, chh = Math.min(cw, (lh - 48 - 14 - (rows - 1) * gap) / rows);
    for (let k = 0; k < slots; k++) {
      const x = gx + (k % cols) * (cw + gap), y = gy + Math.floor(k / cols) * (chh + gap);
      if (k < ids.length) card(c, ids[k], x, y, cw, chh, t); else emptyCard(c, k, x, y, cw, chh, t);
    }
    // how to open a locked page (hover the tab, or after a refused click)
    if (lockTip && CH_()) {
      const [have, need] = CH_().crew2Progress(), tw2 = UI.big ? 310 : 236, th2 = UI.big ? 60 : 50, tx2 = Math.min(lx + lw - 16 - tw2, lockTip.x + lockTip.w / 2 - tw2 / 2), ty2 = ly + 44;
      c.save(); c.globalAlpha *= lockTip.a;
      c.beginPath(); c.moveTo(lockTip.x + lockTip.w / 2 - 7, ty2); c.lineTo(lockTip.x + lockTip.w / 2, ty2 - 7); c.lineTo(lockTip.x + lockTip.w / 2 + 7, ty2); c.fillStyle = '#211d16'; c.fill();
      c.beginPath(); chamfer(c, tx2, ty2, tw2, th2, 8); c.fillStyle = 'rgba(33,29,22,0.97)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,211,90,0.55)'; c.stroke();
      D.labelFit(c, 'UNLOCK EVERY CREW I CHARACTER', tx2 + 14, ty2 + (UI.big ? 19 : 17), 10, P.gold.l, 'left', tw2 - 28);
      const bx = tx2 + 14, bw = tw2 - (UI.big ? 84 : 64), by = ty2 + (UI.big ? 38 : 30), f = have / need;
      c.beginPath(); D.rr(c, bx, by, bw, 9, 4.5); c.fillStyle = 'rgba(6,5,9,0.8)'; c.fill();
      if (f > 0) { c.beginPath(); D.rr(c, bx, by, Math.max(9, bw * f), 9, 4.5); c.fillStyle = P.gold.b; c.fill(); }
      D.label(c, `${have} / ${need}`, tx2 + tw2 - 14, by + 4.5, 10, P.cream.l, 'right');
      c.restore();
    }
    c.restore();

    // right: the selected character
    const rx = 466, ry = 84, rw = 466, rh = 452;
    c.save(); c.globalAlpha = intro; c.translate((1 - intro) * 30, 0);
    panel(c, rx, ry, rw, rh);
    const sw = ease(UI.pickT / 0.3);
    const open = isOpen(id), lockDef = CH_() && CH_().unlocks[id];
    if (CH && !open) {
      c.save(); c.globalAlpha *= sw; c.translate((1 - sw) * 12, 0);
      c.save(); c.letterSpacing = '2px'; D.label(c, CH.name.toUpperCase(), rx + 24, ry + 38, 30, P.cream.d, 'left'); c.restore();
      padlock(c, rx + 34, ry + 66, 0.75, '#c9b48a');
      c.save(); c.letterSpacing = '2px'; D.label(c, 'LOCKED', rx + 48, ry + 67, 11, P.cream.d, 'left'); c.restore();
      c.restore();
      c.fillStyle = 'rgba(244,169,34,0.3)'; c.fillRect(rx + 20, ry + 84, rw - 40, 1.5);
      // silhouette on a dead pedestal
      const mx = rx + 108, my = ry + 318;
      c.save(); c.beginPath(); D.ell(c, mx, my, 86, 18); c.fillStyle = 'rgba(8,8,12,0.7)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(242,220,178,0.15)'; c.stroke(); c.restore();
      if (hero) {
        const cyc = UI.pickT % 7.2, dir = cyc < 3.6 ? 'down' : cyc < 4.8 ? 'right' : cyc < 6 ? 'up' : 'left';
        if (K.pair) [1, 0].forEach((j) => ART.draw(c, hero, ART.makeState(hero, 'idle', t, { skin: K.pair[j], dir, time: t + j, flash: 0.93, flashColor: '#14121a' }), mx + (j ? 36 : -34), my + (j ? -8 : 4), 1.95));
        else ART.draw(c, hero, ART.makeState(hero, fly(id) ? 'fly' : 'idle', t, { skin: id, dir, time: t, flash: 0.93, flashColor: '#14121a' }), mx, my, 2.25);
      }
      padlock(c, mx, my - 96, 1.6, '#c9b48a');
      // how to unlock: the goal, big and centred in the info column
      const ix = rx + 214, iw = rw - 214 - 24, icx = ix + iw / 2;
      const goal = lockDef ? lockDef.how : 'Keep playing.', gl = wrapLines(c, goal, iw, 18);
      const hasBar = !!(lockDef && lockDef.progress), blockH = 22 + gl.length * 25 + (hasBar ? 52 : 0);
      let yy = ry + 84 + (rh - 84 - 92) / 2 - blockH / 2 + 6;
      c.save(); c.letterSpacing = '2px'; D.label(c, 'HOW TO UNLOCK', icx, yy, 11, P.gold.l); c.restore();
      yy = wrapText(c, goal, icx, yy + 30, iw, 18, 25, P.cream.l, 'center');
      if (hasBar) {
        const [v, goalN] = lockDef.progress(store.get()), f = A.clamp(v / goalN);
        yy += 6;
        c.beginPath(); D.rr(c, ix, yy, iw, 14, 7); c.fillStyle = 'rgba(6,5,9,0.75)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(242,220,178,0.15)'; c.stroke();
        if (f > 0) { c.beginPath(); D.rr(c, ix, yy, Math.max(14, iw * f), 14, 7); c.fillStyle = P.gold.b; c.fill(); c.beginPath(); D.rr(c, ix + 2, yy + 2, Math.max(0, iw * f - 4), 3.5, 1.75); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(); }
        D.label(c, `${v.toLocaleString('en-US')} / ${goalN.toLocaleString('en-US')}`, ix + iw, yy + 32, 11, P.cream.b, 'right');
        D.label(c, `${Math.floor(f * 100)}%`, ix, yy + 32, 11, P.gold.b, 'left');
      }
      // footer: starting gear is a mystery until they unlock
      c.fillStyle = 'rgba(244,169,34,0.3)'; c.fillRect(rx + 20, ry + rh - 92, rw - 40, 1.5);
      D.label(c, 'STARTS WITH', rx + 24, ry + rh - 72, 9, P.cream.d, 'left');
      for (let i = 0; i < 2; i++) {
        const gx = rx + 40 + i * 126, gy = ry + rh - 42;
        c.beginPath(); chamfer(c, gx - 13, gy - 13, 26, 26, 6); c.fillStyle = 'rgba(6,5,9,0.7)'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(242,220,178,0.18)'; c.stroke();
        D.label(c, '?', gx, gy + 0.5, 14, P.cream.dd);
        D.label(c, '? ? ?', gx + 22, gy, 10, P.cream.dd, 'left');
      }
      const shake = UI.denyT < 0.35 ? Math.sin(UI.denyT * 60) * 5 * (1 - UI.denyT / 0.35) : 0;
      c.save(); c.translate(shake, 0);
      button(c, 'deploy', 0, rx + rw - 22 - 180, ry + rh - 72, 180, 52, 'LOCKED', { primary: true, disabled: true, size: 18, chevrons: false });
      c.restore();
    } else if (CH) {
      // name block
      c.save(); c.globalAlpha *= sw; c.translate((1 - sw) * 12, 0);
      c.save(); c.letterSpacing = '2px'; D.label(c, CH.name.toUpperCase(), rx + 24, ry + 38, 30, P.cream.l, 'left'); c.restore();
      c.save(); c.letterSpacing = '2px'; D.label(c, CH.role, rx + 26, ry + 66, 11, P.gold.l, 'left'); c.restore();
      c.restore();
      const nw = winsOf(id); if (nw) { winStar(c, rx + rw - 96, ry + 66, nw, 0.8); D.label(c, `${nw} WIN${nw > 1 ? 'S' : ''}`, rx + rw - 82, ry + 67, 10, P.gold.l, 'left'); }
      c.fillStyle = 'rgba(244,169,34,0.3)'; c.fillRect(rx + 20, ry + 84, rw - 40, 1.5);

      // model on a holo pedestal (slow turntable)
      const mx = rx + 108, my = ry + 318;
      const beam = c.createLinearGradient(0, my - 210, 0, my);
      beam.addColorStop(0, rgba(K.visor.b, 0)); beam.addColorStop(1, rgba(K.visor.b, 0.22));
      c.fillStyle = beam; c.beginPath(); c.moveTo(mx - 52, my - 210); c.lineTo(mx + 52, my - 210); c.lineTo(mx + 84, my); c.lineTo(mx - 84, my); c.closePath(); c.fill();
      c.save(); c.beginPath(); D.ell(c, mx, my, 86, 18); c.fillStyle = 'rgba(8,8,12,0.7)'; c.fill(); c.lineWidth = 2; c.strokeStyle = rgba(K.visor.b, 0.6); c.stroke();
      c.beginPath(); D.ell(c, mx, my, 64 + 6 * Math.sin(t * 2), 12 + 1.2 * Math.sin(t * 2)); c.lineWidth = 1.2; c.strokeStyle = 'rgba(244,169,34,0.45)'; c.stroke(); c.restore();
      if (hero) {
        const cyc = UI.pickT % 7.2, dir = cyc < 3.6 ? 'down' : cyc < 4.8 ? 'right' : cyc < 6 ? 'up' : 'left';
        const st = UI.pickT < 0.95 ? 'victory' : fly(id) ? 'fly' : 'idle';
        const pop = A.easeOutBack(A.clamp(UI.pickT / 0.35));
        if (K.pair) [1, 0].forEach((j) => ART.draw(c, hero, ART.makeState(hero, st, st === 'victory' ? UI.pickT : t + j * 0.5, { skin: K.pair[j], dir: st === 'victory' ? 'down' : dir, time: t + j }), mx + (j ? 36 : -34), my + (j ? -8 : 4), 1.95 * (0.88 + 0.12 * pop)));
        else ART.draw(c, hero, ART.makeState(hero, st, st === 'victory' ? UI.pickT : t, { skin: id, dir: st === 'victory' ? 'down' : dir, time: t }), mx, my, 2.25 * (0.88 + 0.12 * pop));
        if (CH.rules.drone) { const b = ART.byId['familiar.buddy']; if (b) ART.draw(c, b, ART.makeState(b, 'idle', t, { dir: 'down', time: t }), mx + 74, my - 4, 1.6); }
      }

      // blurb + stats
      // (phones: bigger text, so the column starts a little further left and the blurb re-wraps)
      const big = !!UI.big, ix = rx + (big ? 188 : 214), iw = rw - (ix - rx) - 22, lab = big ? 96 : 80, rowH = big ? 22 : 24;
      c.save(); c.globalAlpha *= sw;
      let sy = ry + 196;
      if (big) {
        let bs = 10.5, lines = wrapLines(c, CH.blurb.join(' '), iw, bs);
        if (lines.length > 5) { bs = 9.5; lines = wrapLines(c, CH.blurb.join(' '), iw, bs); }
        lines.forEach((l, i) => D.label(c, l, ix, ry + 106 + i * 18, bs, P.cream.b, 'left'));
        sy = Math.max(ry + 178, ry + 106 + lines.length * 18 + 6);
      } else CH.blurb.forEach((l, i) => D.label(c, l, ix, ry + 108 + i * 16, 10.5, P.cream.b, 'left'));
      c.restore();
      const S = GAME.Characters.preview(id), rnd = !!CH.rules.random;
      D.label(c, 'HEALTH', ix, sy, 9, P.cream.d, 'left');
      if (rnd) D.label(c, '2 – 4  ?', ix + lab, sy, 11, P.hazard.l, 'left');
      else if (CH.rules.noHearts) D.label(c, 'NONE · ONE HIT', ix + lab, sy, 10, '#9fe8ff', 'left');
      else for (let i = 0; i < S.hp; i++) { const hx = ix + lab + 8 + i * 19; if (CH.rules.coins && HUD().coinCell) HUD().coinCell(c, hx, sy, 'full', 0.72); else HUD().heart(c, hx, sy, 'full', 0.72, t); }
      const bw = iw - lab;
      statBar(c, 'DAMAGE', ix, sy + rowH + 2, bw, (S.damage / 3.5) * 0.5, P.health.b, 'dmg', rnd, t);
      statBar(c, 'SPEED', ix, sy + rowH * 2 + 2, bw, S.speed * 0.5, P.tech.l, 'spd', rnd, t);
      statBar(c, 'FIRE RATE', ix, sy + rowH * 3 + 2, bw, (S.rate / 2.7) * 0.5, P.heroShot.b, 'rate', rnd, t);
      statBar(c, 'RANGE', ix, sy + rowH * 4 + 2, bw, (S.range / 330) * 0.5, P.olive.l, 'rng', rnd, t);
      // trait chips
      const chips = [];
      if (S.flight) chips.push('FLIGHT'); if (S.spectral) chips.push('SPECTRAL');
      if (S.weapon === 'charge') chips.push('CHARGE BEAM'); if (CH.rules.coins) chips.push('TRIPLE SHOT'); if (CH.rules.drone) chips.push('DRONE');
      if (id === 'reaper') chips.push('HEAVY SLUGS');
      if (S.weapon === 'maul') chips.push('MELEE'); if (CH.rules.soulPay) chips.push('SOUL CHARGES'); if (CH.twin) chips.push('TWO PLAYERS'); if (id === 'null') chips.push('ABSORB');
      if (S.weapon === 'launcher') chips.push('BOMB ROUNDS'); if (CH.items.includes('infinite_ordnance')) chips.push('ENDLESS GRENADES'); if (id === 'forge') { chips.push('ARMOR = DAMAGE'); chips.push('ARMOR EVERY ROOM'); }
      if (S.luck > 0) chips.push('LUCK +' + S.luck);
      let cxp = ix, cyp = sy + rowH * 4 + (big ? 30 : 34);
      const chH = big ? 21 : 16;
      for (const ch of chips) {
        c.save(); c.font = `800 ${D.fs(9, c)}px ui-rounded, system-ui, sans-serif`; const w = c.measureText(ch).width + 16; c.restore();
        if (cxp + w > rx + rw - 20) { cxp = ix; cyp += chH + 6; }
        c.beginPath(); D.rr(c, cxp, cyp - chH / 2, w, chH, chH / 2); c.fillStyle = 'rgba(244,169,34,0.16)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(244,169,34,0.5)'; c.stroke();
        D.label(c, ch, cxp + w / 2, cyp, 9, P.gold.l); cxp += w + 6;
      }

      // footer: starting gear + DEPLOY
      c.fillStyle = 'rgba(244,169,34,0.3)'; c.fillRect(rx + 20, ry + rh - 92, rw - 40, 1.5);
      D.label(c, 'STARTS WITH', rx + 24, ry + rh - (big ? 76 : 72), 9, P.cream.d, 'left');
      const gear = rnd ? [] : CH.items.concat(CH.active ? [CH.active] : []);
      if (rnd) D.label(c, 'RANDOM GEAR EVERY RUN', rx + 24, ry + rh - 44, 10, P.hazard.l, 'left');
      else if (!gear.length) D.label(c, 'NOTHING BUT THE GUN', rx + 24, ry + rh - 44, 10, P.cream.dd, 'left');
      gear.slice(0, 2).forEach((g, i) => { // phones: one per row, so the bigger names don't run into DEPLOY
        const def = GAME.Items.defs[g], a = ART.byId[(def && def.art) || 'item.' + g];
        const gx = big ? rx + 36 : rx + 40 + i * 126, gy = big ? ry + rh - (gear.length > 1 ? 50 : 40) + i * 27 : ry + rh - 42;
        if (a) ART.draw(c, a, ART.makeState(a, 'idle', t + i * 0.4), gx, gy, big ? 0.42 : 0.5);
        D.labelFit(c, ((def && def.name) || (a && a.name) || g).toUpperCase(), gx + 20, gy, 9, P.cream.b, 'left', rw - 22 - 180 - (gx - rx) - 34);
      });
      button(c, 'deploy', 0, rx + rw - 22 - 180, ry + rh - 72, 180, 52, 'DEPLOY', { primary: true, on: true, pulse: true, size: 20, chevrons: false });
    }
    c.restore();
    D.label(c, UI.touch ? 'Tap a card to choose   ·   tap the tabs for the next page   ·   tap DEPLOY to start' : '◂ ▲ ▼ ▸  or click to choose   ·   TAB next page   ·   ENTER / DEPLOY to start   ·   ESC back', W / 2, 557, 9, P.cream.dd);
  }

  UI.drawTitle = (c) => {
    const t = UI.t;
    UI.rects = [];
    backdrop(c, t, G.mode === 'crew' ? 0.7 : 0.5);
    if (G.mode === 'crew') drawCrew(c, t); else drawMenu(c, t);
    if (G.canvas && G.canvas.style) G.canvas.style.cursor = hitRect() ? 'pointer' : 'default';
  };

})();
