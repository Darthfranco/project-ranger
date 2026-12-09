/* =====================================================================
   CAMERA + SCREEN (MOBILE) — loaded by mobile.html only, after ui.js.

   v1 (game.html) shows a whole 960x576 room at once and letterboxes it.
   Here the game fills the screen edge to edge and a camera follows you
   through rooms that are bigger than the screen, zoomed in so the crew
   and the aliens read big on a phone:

   - World pass: the room, drawn through the camera. The camera eases after
     you, leans toward where you aim and where you run, frames the boss in
     boss fights (pulling back a little), shows the boss during its intro
     card, and stops at the room's walls. Shake, hitstop, fades as before.
   - HUD pass: hearts / item / counters top-left, minimap top-right, boss
     bar bottom-center, all inside the notch / home-bar safe area, plus
     edge markers for enemies and open doors that are off screen.
   - Menu pass: title, character select, pause, death and win screens,
     banners and cards use v1's 960x576 layout, scaled to fit and centered
     (UI.screen lets their dims cover the whole screen).

   Zoom: AUTO (the default) / CLOSE / NORMAL / FAR (Z key, or the CAMERA
   button on the pause screen; mobile.html?zoom=auto|close|normal|far).
   Saved in ranger.m.cam. AUTO is NORMAL, and FAR while you have a
   long-range weapon (Plasma Lance, Orbital Uplink, a full-length Charge
   Coil beam) or a range stat of 430+ (Long Barrel, stacked Range Ups).

   Fair fights: a normal enemy that is off screen holds its fire (its shot
   is dropped), so nothing hits you from somewhere you can't see. Bosses
   and their helpers are always framed, so they keep firing.

   API: GAME.Cam {x, y, vh, zoom, cycle(), snap()}, GAME.Screen (sizes in CSS
   px: w, h, ppu = px per world unit, pu = px per HUD unit, mk = menu scale),
   GAME.toUI(clientX, clientY) -> [x, y] in menu units, GAME.worldToScreen(x, y).
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, I = GAME.Input, UI = GAME.UI, FL = GAME.FL;
  const BW = GAME.W, BH = GAME.H; // the menu box: v1's 960 x 576 screen
  const clamp = A.clamp, TAU = Math.PI * 2;
  const q = new URLSearchParams(location.search);
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const ZKEY = 'ranger.m.cam', ZNAMES = ['auto', 'close', 'normal', 'far'], ZOOMS = { close: 0.82, normal: 1, far: 1.22 };
  // AUTO zooms out to FAR for weapons that reach well past the NORMAL view
  const LONG_RANGE = 430; // range stat (base 330; Long Barrel makes 440)
  const longRange = () => GAME.players().some((q) => !q.dead && (q.weapon === 'laser' || q.weapon === 'orbital' || (q.weapon === 'charge' && !(q.rules && q.rules.beamMax)) || (q.stats && q.stats.range >= LONG_RANGE)));

  const S = (GAME.Screen = { x: 0, y: 0, w: BW, h: BH, dpr: 1, ppu: 1, vw: BW, vh: BH, pu: 1, uw: BW, uh: BH, mk: 1, mx: 0, my: 0, safe: { t: 0, r: 0, b: 0, l: 0 } });
  const Cam = (GAME.Cam = {
    x: 480, y: 288, vh: 420, lookX: 0, lookY: 0, ready: false,
    zoom: ZNAMES.includes(q.get('zoom')) ? q.get('zoom') : ZNAMES.includes(ls.get(ZKEY)) ? ls.get(ZKEY) : 'auto',
    far: false, // AUTO: currently zoomed out for a long-range weapon
  });
  // the zoom actually in use: AUTO resolves to NORMAL or FAR
  Cam.level = () => (Cam.zoom === 'auto' ? (Cam.far ? 'far' : 'normal') : Cam.zoom);
  function checkLong() {
    const far = !!(G.player && G.run && longRange());
    if (far === Cam.far) return;
    Cam.far = far;
    if (Cam.zoom === 'auto' && G.mode === 'play' && UI.toast) UI.toast(far ? 'LONG RANGE · CAMERA ZOOMS OUT' : 'CAMERA BACK TO NORMAL', 1.8);
  }
  Cam.cycle = () => {
    Cam.zoom = ZNAMES[(ZNAMES.indexOf(Cam.zoom) + 1) % ZNAMES.length]; ls.set(ZKEY, Cam.zoom);
    if (UI.toast) UI.toast('CAMERA: ' + Cam.zoom.toUpperCase() + (Cam.zoom === 'auto' ? ' (' + Cam.level().toUpperCase() + ')' : ''), 1.4);
    GAME.sfx('menu');
    return Cam.zoom;
  };

  /* ============================================================ SIZES */
  // world units visible top to bottom at NORMAL zoom: about 0.95 px per unit on a
  // phone held sideways (the crew draws ~1.4x the size of v1's phone layout)
  function baseVH() {
    let vh = clamp(S.h * 1.05, 380, 620);
    if (S.w / S.h < 1.45) vh = Math.max(vh, Math.min(720, (600 * S.h) / S.w)); // squarish boxes: keep ~600 units across
    return vh;
  }
  const bossOf = (room) => room && room.enemies.find((e) => e.boss && !e.dead && !e.hidden && !e.minion && !(e.data && e.data.minion));
  // boss fights: the box (world units) that must stay on screen: the boss's body and you
  function bossBox() {
    const p = G.player, b = G.room && G.room.type === 'boss' ? bossOf(G.room) : null;
    if (!b || !p) return null;
    const B = GAME.enemyBody(b), rx = B.circle ? B.r : B.rx, ry = B.circle ? B.r : B.ry;
    // (extra room under you for the boss bar, over the boss for the pause buttons)
    return { x0: Math.min(B.cx - rx, p.x - 40), x1: Math.max(B.cx + rx, p.x + 40), y0: Math.min(B.cy - ry - 50, p.y - 90), y1: Math.max(B.cy + ry, p.y + 64), bx: B.cx, by: B.cy };
  }
  // the zoom the camera eases toward: never wider than the room (no void around small rooms)
  function targetVH() {
    if (Cam.debugVH) return Cam.debugVH; // map review: GAME.Cam.debugVH = 1000 shows a whole room
    let vh = baseVH() * ZOOMS[Cam.level()];
    const bb = bossBox();
    if (bb) { // pull back far enough to keep the boss and you both in view (up to 1.5x)
      const need = Math.max(bb.y1 - bb.y0 + 150, ((bb.x1 - bb.x0 + 180) * S.h) / S.w);
      vh = clamp(need, vh * 1.1, vh * 1.5);
    }
    const rw = GAME.RW + PAD.x * 2, rh = GAME.RH + (bb ? 56 : PAD.top) + PAD.bot;
    return Math.min(vh, rh, (rw * S.h) / S.w);
  }
  // how far past the room's outer edge the camera may look (so you are never under your thumbs)
  const PAD = { x: 36, top: 0, bot: 64 };

  function resize() {
    const cv = G.canvas; if (!cv) return;
    const Lb = GAME.Layout && GAME.Layout.gameBox ? GAME.Layout.gameBox() : null;
    const x = Lb ? Lb.x : 0, y = Lb ? Lb.y : 0, w = Math.max(1, Lb ? Lb.w : window.innerWidth), h = Math.max(1, Lb ? Lb.h : window.innerHeight);
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(cv.style, { position: 'absolute', left: Math.round(x) + 'px', top: Math.round(y) + 'px', width: Math.round(w) + 'px', height: Math.round(h) + 'px' });
    cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
    Object.assign(S, { x, y, w, h, dpr: DPR });
    S.mk = Math.min(w / BW, h / BH); S.mx = (w - BW * S.mk) / 2; S.my = (h - BH * S.mk) / 2;
    S.pu = Math.max(h / 576, Math.min(1, h / 468, w / 760)); S.uw = w / S.pu; S.uh = h / S.pu;
    // safe area (notch, home bar) that falls inside the game box, in CSS px
    const sf = (GAME.Layout && GAME.Layout.safe) || { t: 0, r: 0, b: 0, l: 0 }, W_ = window.innerWidth, H_ = window.innerHeight;
    S.safe = { l: Math.max(0, sf.l - x), r: Math.max(0, sf.r - (W_ - x - w)), t: Math.max(0, sf.t - y), b: Math.max(0, sf.b - (H_ - y - h)) };
    if (!Cam.ready) Cam.vh = targetVH();
    setFloorScale();
  }
  // the floor image's resolution follows the zoom in steps (not every frame)
  function setFloorScale() {
    const k = Math.min(2, Math.max(0.5, Math.round(((S.h / Cam.vh) * S.dpr) * 4) / 4));
    if (k !== G.scale) { G.scale = k; GAME.clearFloorCache(); }
  }
  GAME.toUI = (cx, cy) => {
    const r = G.canvas ? G.canvas.getBoundingClientRect() : { left: 0, top: 0 };
    return [(cx - r.left - S.mx) / S.mk, (cy - r.top - S.my) / S.mk];
  };
  GAME.worldToScreen = (x, y) => [(x - (Cam.x - S.vw / 2)) * S.ppu, (y - (Cam.y - S.vh / 2)) * S.ppu];
  // menus: the mouse in menu units (core's own listener maps to the old letterbox; this one runs after it and wins)
  const toMenu = (e) => { if (!G.canvas) return; const [x, y] = GAME.toUI(e.clientX, e.clientY); I.mx = x; I.my = y; I.moved = true; };
  window.addEventListener('mousemove', toMenu);
  window.addEventListener('mousedown', toMenu);

  /* ============================================================ CAMERA */
  function view(vh) { const vw = (vh * S.w) / S.h; return [vw, vh]; }
  function clampCam(x, y, vw, vh) {
    const RW = GAME.RW, RH = GAME.RH, top = Cam.boss ? 56 : PAD.top; // boss fights may look over the top wall (tall bosses live there)
    const x0 = vw / 2 - PAD.x, x1 = RW - vw / 2 + PAD.x, y0 = vh / 2 - top, y1 = RH - vh / 2 + PAD.bot;
    return [x0 >= x1 ? RW / 2 : clamp(x, x0, x1), y0 >= y1 ? (RH + PAD.bot - top) / 2 : clamp(y, y0, y1)];
  }
  const DV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function target(vw, vh) {
    const p = G.player;
    if (!p || !G.room) return [GAME.RW / 2, GAME.RH / 2];
    const bb = bossBox();
    if (G.mode === 'intro' && bb) return [bb.bx, bb.by + 30]; // the boss, under its versus card
    let tx = p.x + Cam.lookX, ty = p.y - 30 + Cam.lookY;
    if (bb) { tx = (bb.x0 + bb.x1) / 2 + Cam.lookX * 0.3; ty = (bb.y0 + bb.y1) / 2 + Cam.lookY * 0.3; } // frame the fight
    // keep the hero well inside the view whatever the camera leans toward
    const mx = Math.max(60, vw / 2 - 150), my = Math.max(50, vh / 2 - 110);
    tx = clamp(tx, p.x - mx, p.x + mx); ty = clamp(ty, p.y - 30 - Math.max(40, my - 40), p.y - 30 + my); // more room below you: the boss bar and thumbs live there
    return [tx, ty];
  }
  Cam.snap = () => {
    if (G.player && G.run) Cam.far = longRange(); // (quietly: a new run or floor starts at the right zoom)
    Cam.boss = !!bossBox(); Cam.vh = targetVH(); Cam.lookX = Cam.lookY = 0;
    const [vw, vh] = view(Cam.vh), [tx, ty] = target(vw, vh);
    [Cam.x, Cam.y] = clampCam(tx, ty, vw, vh); Cam.ready = true;
    setFloorScale();
  };
  function updateCam(dt) {
    if (!G.room) return;
    checkLong();
    Cam.boss = !!bossBox();
    const p = G.player, live = G.mode === 'play';
    // lean toward where you shoot (most) and where you run
    if (p && live) {
      const a = DV[p.aim] || [0, 0], v = [p.vx || 0, p.vy || 0];
      const lx = a[0] * 96 + v[0] * 0.2, ly = a[1] * 64 + v[1] * 0.16;
      const k = 1 - Math.exp(-dt * 2.6);
      Cam.lookX += (lx - Cam.lookX) * k; Cam.lookY += (ly - Cam.lookY) * k;
    }
    Cam.vh += (targetVH() - Cam.vh) * (1 - Math.exp(-dt * 2.2));
    const [vw, vh] = view(Cam.vh);
    const [tx, ty] = clampCam(...target(vw, vh), vw, vh);
    const k = 1 - Math.exp(-dt * (G.mode === 'intro' ? 3.2 : 7.5));
    Cam.x += (tx - Cam.x) * k; Cam.y += (ty - Cam.y) * k;
    [Cam.x, Cam.y] = clampCam(Cam.x, Cam.y, vw, vh); // zooming out never shows past the walls
    setFloorScale();
  }
  // a fresh room (door, floor start, teleport): the camera starts on you
  const enter0 = GAME.enterRoom;
  GAME.enterRoom = (room, side) => { enter0(room, side); Cam.snap(); };

  /* ============================================================ FAIR FIGHTS */
  const shoot0 = GAME.shoot;
  const inView = (x, y, m) => Math.abs(x - Cam.x) <= S.vw / 2 + m && Math.abs(y - Cam.y) <= S.vh / 2 + m;
  GAME.shoot = (x, y, ang, speed, o = {}) => {
    const own = o.owner;
    if (Cam.ready && (o.team || 'enemy') === 'enemy' && own && own.def && !own.boss && !own.minion && !(own.data && own.data.minion) && !inView(x, y - (o.z ?? 18), 24)) {
      return { x, y, z: 0, vx: 0, vy: 0, flags: {}, dead: true, ghost: true }; // held fire: not added to the room
    }
    return shoot0(x, y, ang, speed, o);
  };

  /* ============================================================ DOORS: fade through black */
  GAME.goThroughDoor = (side) => {
    const room = G.room, d = room.doors[side]; if (!d || !d.to) return;
    G.trans = { from: room, to: d.to, side, t: 0, dur: 0.46, swapped: false };
    G.mode = 'trans';
    GAME.sfx('step');
  };
  function stepTrans(dt) {
    const tr = G.trans; tr.t += dt;
    if (!tr.swapped && tr.t >= tr.dur * 0.5) {
      tr.swapped = true;
      G.mode = 'play'; GAME.enterRoom(tr.to, tr.side);
      if (G.mode !== 'play') { G.trans = null; return; } // a boss intro takes over
      G.mode = 'trans';
    }
    if (tr.t >= tr.dur) { G.trans = null; G.mode = 'play'; }
  }
  const transFade = () => { const tr = G.trans; if (!tr) return 0; const h = tr.dur / 2; return tr.t < h ? A.easeIn(tr.t / h) : 1 - A.easeOut((tr.t - h) / h); };

  /* ============================================================ STEP */
  function step(dt) {
    if (UI && UI.step(dt) === false) return; // title / pause / death / win / intro / floor card
    if (G.mode === 'trans') { stepTrans(dt); return; }
    if (I.hit('h') && I.down.has('shift')) G.debugHit = !G.debugHit;
    if (I.hit('z')) Cam.cycle();
    if (G.mode !== 'play') return;
    if (G.stopT > 0) { G.stopT -= dt; return; }
    G.run.time += dt;
    G.shakeT = Math.max(0, G.shakeT - dt); if (G.shakeT <= 0) G.shakeA = 0;
    GAME.updateRoom(G.room, dt);
  }
  GAME.simulate = (sec, dt = 1 / 60) => { for (let i = 0; i < sec / dt; i++) { G.t += dt; G.dt = dt; step(dt); updateCam(dt); I.endFrame(); } };

  /* ============================================================ RENDER */
  // small text drawn bigger when its pass is drawn small (menus on a phone)
  const boostFor = (k) => (k < 0.9 ? (sz) => clamp((10.5 + (Math.min(sz, 15) - 9) * 0.45) / k, sz, sz * 1.7) : null);
  const MENUS = { title: 1, crew: 1, boot: 1 };
  function menuPass(c, fn) {
    c.setTransform(S.dpr * S.mk, 0, 0, S.dpr * S.mk, S.dpr * S.mx, S.dpr * S.my);
    UI.screen = [-S.mx / S.mk, -S.my / S.mk, S.w / S.mk, S.h / S.mk];
    D.boost = boostFor(S.mk);
    fn();
  }
  function render(c) {
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.fillStyle = '#060509'; c.fillRect(0, 0, S.w, S.h);
    D.boostOn = (cc) => !cc.canvas || cc.canvas.id !== 'rg-tc'; // the touch overlay draws in screen px already
    if (MENUS[G.mode]) { menuPass(c, () => { UI.drawTitle(c); if (G.mode === 'title' && !UI.howto) mobileTag(c); }); return; }
    // ---- world
    S.ppu = S.h / Cam.vh; S.vh = Cam.vh; S.vw = S.w / S.ppu;
    let ox = Cam.x - S.vw / 2, oy = Cam.y - S.vh / 2;
    if (G.shakeA > 0 && G.shakeT > 0) { const a = G.shakeA * 8 * Math.min(1, G.shakeT * 3.2), t = G.t; ox -= (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1.3) * 0.4) * a; oy -= (Math.sin(t * 83 + 2.1) * 0.6 + Math.sin(t * 127 + 0.4) * 0.4) * a; }
    const k = S.dpr * S.ppu;
    c.setTransform(k, 0, 0, k, -ox * k, -oy * k);
    D.boost = boostFor(S.ppu);
    if (G.room) GAME.drawRoom(c, G.room, true);
    // ---- screen-space finish: soft vignette, door fade
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    vignette(c);
    const fade = transFade();
    if (fade > 0) { c.fillStyle = `rgba(6,5,9,${fade})`; c.fillRect(0, 0, S.w, S.h); }
    // ---- HUD
    c.setTransform(S.dpr * S.pu, 0, 0, S.dpr * S.pu, 0, 0);
    D.boost = boostFor(S.pu);
    try { drawHud(c); } catch (err) { if (!GAME._hudWarn) { GAME._hudWarn = true; console.error(err); } }
    // ---- cards, banners, pause / death / win (v1's layouts, centered)
    menuPass(c, () => { UI.hudOff = true; UI.drawHud(c); });
  }
  // the title's "MOBILE" tag, tucked under the logo
  function mobileTag(c) {
    const a = clamp(((UI.scrT || 0) - 0.35) / 0.4), x = BW / 2 + 156, y = 184;
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.05);
    D.glow(c, 0, 0, 60, P.heroShot.rgb, 0.22);
    c.beginPath(); D.rr(c, -46, -12, 92, 24, 12); c.fillStyle = '#f4a922'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = P.ink; c.stroke();
    c.save(); c.letterSpacing = '2px'; D.label(c, 'MOBILE', 1, 1, 13, '#2a1704'); c.restore();
    c.restore();
  }
  let vig = null, vigKey = '';
  function vignette(c) {
    const key = S.w + 'x' + S.h;
    if (key !== vigKey) { vigKey = key; const r = Math.hypot(S.w, S.h) / 2; vig = c.createRadialGradient(S.w / 2, S.h / 2, r * 0.55, S.w / 2, S.h / 2, r * 1.05); vig.addColorStop(0, 'rgba(4,2,10,0)'); vig.addColorStop(1, 'rgba(4,2,10,0.42)'); }
    c.fillStyle = vig; c.fillRect(0, 0, S.w, S.h);
  }

  /* ============================================================ HUD */
  const HUDMODES = { play: 1, intro: 1, trans: 1, floorTrans: 1, pause: 1, dead: 1, win: 1 };
  function drawHud(c) {
    const p = G.player, H_ = ART.HUD;
    if (!p || !G.run || !H_ || !HUDMODES[G.mode]) return;
    const sf = S.safe, sl = sf.l / S.pu, sr = sf.r / S.pu, st = sf.t / S.pu, sb = sf.b / S.pu;
    const calm = G.mode === 'play' || G.mode === 'trans';
    const rooms = GAME.Floor.mapRooms();
    let mw = 0, mh = 0;
    if (rooms.length) { const xs = rooms.map((r) => r.x), ys = rooms.map((r) => r.y); mw = (Math.max(...xs) - Math.min(...xs) + 1) * 17.4 - 2.4 + 14; mh = (Math.max(...ys) - Math.min(...ys) + 1) * 13.4 - 2.4 + 14; }
    // where the edge markers must not sit: the vitals, the minimap and the thumbs (in HUD units)
    const C = GAME.Layout && GAME.Layout.ctl, thumb = C ? (C.R * 1.25 + 40) / S.pu : 200;
    const keep = [
      { x0: 0, y0: 0, x1: sl + 250, y1: st + 150 },
      { x0: S.uw - sr - mw - 40, y0: 0, x1: S.uw, y1: st + mh + 44 },
      { x0: 0, y0: S.uh - thumb * 1.5, x1: sl + thumb * 1.45, y1: S.uh },
      { x0: S.uw - sr - thumb * 2.1, y0: S.uh - thumb * 1.9, x1: S.uw, y1: S.uh },
    ];
    if (calm) markers(c, sl, sr, st, sb, keep);
    c.save(); c.translate(sl + 2, st); UI.drawVitals(c); c.restore();
    if (rooms.length) H_.drawMinimap(c, S.uw - sr - 14 - mw, st + 12, rooms, G.t);
    const b = UI.bossInfo && UI.bossInfo();
    if (b) H_.drawBossBar(c, S.uw / 2, S.uh - sb - 30, Math.min(440, S.uw - sl - sr - 380), b.frac, UI.bossLag ?? b.frac, G.t, b.name, b.elite);
    if ((I.down.has('tab') || (I.pad && I.pad.cur.select)) && G.mode === 'play') { const s = p.stats; H_.drawStats(c, sl + 16, st + 150, { speed: s.speed, damage: s.damage, rate: s.rate, range: s.range / 100, shot: s.shotSpeed, luck: s.luck }, G.t); }
  }
  // edge markers: enemies (and, once the room is clear, open doors) that are off screen
  const DOOR_RGB = { normal: '242,220,178', treasure: '255,206,84', shop: '120,220,210', boss: '255,92,80' };
  function markers(c, sl, sr, st, sb, keep = []) {
    const room = G.room; if (!room || !G.player) return;
    const ox = Cam.x - S.vw / 2, oy = Cam.y - S.vh / 2, k = S.ppu / S.pu;
    const cx = S.uw / 2, cy = S.uh / 2;
    const box = { x0: sl + 26, x1: S.uw - sr - 26, y0: st + 26, y1: S.uh - sb - 26 };
    const list = [];
    for (const e of room.enemies) {
      if (e.dead || e.hidden || e.intangible || e.ignoreClear || (e.def && e.def.art === 'none')) continue;
      const y = e.y - (e.z || 0) - 16;
      if (inView(e.x, y, -8)) continue;
      list.push({ x: (e.x - ox) * k, y: (y - oy) * k, rgb: e.boss ? '255,80,72' : '255,96,196', big: !!e.boss, d: Math.hypot(e.x - G.player.x, e.y - G.player.y) });
    }
    if (room.cleared) for (const side of ['top', 'bottom', 'left', 'right']) {
      const d = room.doors[side]; if (!d || !GAME.doorOpen(room, side)) continue;
      const dp = GAME.DOOR_POS[side], y = dp.y + (side === 'top' ? 10 : side === 'bottom' ? -14 : 0);
      if (inView(dp.x, y, -30)) continue;
      list.push({ x: (dp.x - ox) * k, y: (y - oy) * k, rgb: DOOR_RGB[d.type] || DOOR_RGB.normal, door: true, dim: d.to && d.to.visited, d: 0 });
    }
    list.sort((a, b) => a.d - b.d);
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 5);
    list.slice(0, 10).forEach((m) => {
      const dx = m.x - cx, dy = m.y - cy, ang = Math.atan2(dy, dx);
      // walk from the center toward the target and stop at the inset box
      const tx = dx > 0 ? (box.x1 - cx) / dx : dx < 0 ? (box.x0 - cx) / dx : Infinity, ty = dy > 0 ? (box.y1 - cy) / dy : dy < 0 ? (box.y0 - cy) / dy : Infinity;
      const t = Math.min(tx, ty), s = m.big ? 1.35 : m.door ? 1.15 : 1;
      let x = cx + dx * t;
      let y = cy + dy * t;
      if (y < box.y0 + 1 && Math.abs(x - cx) < 80) y = box.y0 + 40; // not under the pause / stats buttons
      // slide along the screen edge, out of the HUD / thumb corners, toward the middle
      for (const r of keep) {
        if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
        if (t === ty) x = x < cx ? r.x1 + 14 : r.x0 - 14; // on the top / bottom edge
        else y = y < cy ? r.y1 + 14 : r.y0 - 14; // on a side edge
      }
      c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
      c.globalAlpha = m.dim ? 0.45 : 0.62 + 0.3 * (m.door ? pulse : 1);
      D.glow(c, 2, 0, 18, m.rgb, 0.4);
      c.beginPath(); D.rpoly(c, [11, 0, -6, -9, -2, 0, -6, 9], 2.2);
      c.fillStyle = `rgb(${m.rgb})`; c.fill(); c.lineWidth = 2.4; c.strokeStyle = P.ink; c.stroke();
      c.restore();
    });
  }

  /* ============================================================ BOOT */
  GAME.boot = (canvas) => {
    const c = canvas.getContext('2d');
    G.canvas = canvas; G.ctx = c;
    GAME.resize = resize;
    window.addEventListener('resize', resize);
    resize();
    let last = performance.now();
    const frame = (ms) => {
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      I.poll();
      G.t += dt; G.dt = dt;
      try { step(dt); updateCam(dt); render(c); } catch (err) { console.error(err); }
      I.endFrame();
      requestAnimationFrame(frame);
    };
    if (UI) UI.init();
    requestAnimationFrame(frame);
  };
})();
