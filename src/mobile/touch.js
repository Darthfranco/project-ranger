/* =====================================================================
   TOUCH + SCREEN LAYOUTS (MOBILE) — mobile.html's version of game/touch.js.
   Same layouts and controls, but the game always fills its box edge to
   edge (src/mobile/camera.js follows you around the room), so there are no
   letterbox margins: the HUD lives inside the game, and on the Duo's
   top + bottom layout the top screen is all game.
   The fire control is a floating 360° aim stick: drag any way and the gun
   keeps firing exactly that way while you hold it (src/mobile/aim.js draws
   the aim line), hold without dragging to auto-fire at the nearest enemy,
   tap for a quick auto-aimed burst. A controller's right stick aims 360° too.
   GAME.Input.aim() stays 4-way (the hero's pose); GAME.Input.aimAngle() is
   the exact angle (GAME.aimAng in core.js). The pause screen adds a CAMERA
   button (zoom).
   v1 notes follow.

   Four layouts, picked automatically (or in the LAYOUT menu on the title /
   pause screen, or with game.html?layout=phone|tablet|stacked|desktop):
     desktop  the original: the game fills the window. Keyboard, mouse, pad.
     phone    a phone held sideways, or the Duo's small outer screen. The game
              fills the height; floating move stick on the left, 4-way fire pad
              on the right, grenade + item buttons beside it, pause/stats on top.
              Shows "CONTROLLER RECOMMENDED" (first launch + title/pause pill).
     tablet   the Duo opened flat (iPad-like): a bigger version of phone. The
              game sits at the top, the controls live in the band underneath,
              and the HUD moves off the game into the black space (beside the
              game on a wide screen, else in the band with the controls).
     stacked  the Duo sideways and half open, one screen above the other. Top
              screen: the game, with the HUD (hearts, item, counters, map, boss
              bar, stats) in the black margins either side of it. Bottom screen:
              just the controls; in menus a D-pad + A/B.
   Phones (any layout whose game is drawn small) draw small text bigger via
   ART.D.boost so it can be read.
   Auto: two stacked viewport segments (Viewport Segments API) or a folded
   posture in landscape (Device Posture API) -> stacked; no touch -> desktop;
   short side >= 600px -> tablet; else phone.

   Controllers: a connected pad hides the touch controls (touch the screen to
   bring them back). On the stacked layout the bottom screen then shows the
   controller's buttons and your upgrades.

   API: GAME.Layout.mode ('desktop'|'phone'|'tablet'|'stacked'),
        GAME.Layout.pref (what the player picked, or 'auto'),
        GAME.Layout.set(pref), GAME.Layout.gameBox() (used by core resize).
   ===================================================================== */
(function () {
  const GAME = window.GAME, ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const G = GAME.G, I = GAME.Input, UI = GAME.UI, W = GAME.W, H = GAME.H;
  const HUD = () => ART.HUD;
  const TAU = Math.PI * 2, clamp = A.clamp;
  const q = new URLSearchParams(location.search);
  const KEY = 'ranger.m.layout', NOTE = 'ranger.m.ctlNote';
  const MODES = ['auto', 'phone', 'tablet', 'stacked', 'desktop'];
  const NAMES = {
    auto: ['Auto', 'Detects your device and how it is folded (recommended).'],
    phone: ['Phone', 'Phone held sideways, or the Duo’s small outer screen. Full screen, touch controls over the game.'],
    tablet: ['Duo open (flat)', 'The big inner screen, iPad-style: full screen with bigger touch controls.'],
    stacked: ['Duo top + bottom', 'Duo sideways and half open: the game fills the top screen, the controls are on the bottom screen.'],
    desktop: ['Desktop', 'Keyboard, mouse and controller. No touch controls.'],
  };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };

  const L = (GAME.Layout = { mode: 'desktop', auto: 'desktop', w: 0, h: 0, safe: { t: 0, r: 0, b: 0, l: 0 }, game: null, deck: null, ctl: null, portrait: false });
  L.pref = MODES.includes(q.get('layout')) ? q.get('layout') : MODES.includes(ls.get(KEY)) ? ls.get(KEY) : 'auto';

  /* ============================================================ STYLE + DOM */
  const css = document.createElement('style');
  css.textContent = `
html,body{touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
#rg-tc{position:fixed;left:0;top:0;z-index:2;touch-action:none;display:none}
.rg{position:fixed;z-index:6;font:800 13px/1.2 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif;color:#f2dcb2;letter-spacing:.06em;-webkit-font-smoothing:antialiased}
.rg-pill{display:none;align-items:center;gap:8px;padding:7px 14px 7px 10px;border-radius:999px;background:rgba(27,26,31,.92);border:1.5px solid rgba(143,152,85,.65);box-shadow:0 0 0 2px #121214,0 3px 0 2px #121214;cursor:pointer;white-space:nowrap}
.rg-pill svg{flex:none;display:block}
.rg-pill b{color:#ffd35a}
.rg-pill.warn{background:rgba(61,44,20,.97);border-color:#ffd35a;color:#fff3da;border-radius:14px;padding:6px 14px 6px 11px;line-height:1.25}
.rg-pill.warn small{display:block;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:#f2dcb2}
.rg-pill.ok{border-color:#658283;color:#cfe9e6}
.rg-pill.ok b{color:#9fe8d6}
#rg-pill{transform:translateX(-50%)}
.rg-modal{position:fixed;inset:0;z-index:9;display:none;place-items:center;background:rgba(6,5,9,.86);box-sizing:border-box;padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
.rg-card{box-sizing:border-box;width:min(540px,100%);max-height:100%;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:18px 24px 18px;border-radius:16px;background:#1b1a1f;border:2px solid #ffd35a;box-shadow:0 0 0 3px #121214,0 0 70px rgba(255,190,60,.16);text-align:center}
.rg-card svg{display:block;margin:0 auto}
.rg-card h2{margin:6px 0 8px;font-size:22px;letter-spacing:.08em;color:#ffd35a}
.rg-card p{margin:0 0 10px;font-weight:650;font-size:14px;line-height:1.45;letter-spacing:.01em;color:#f2dcb2}
.rg-card p.dim{color:#cdb68d;font-size:12.5px}
.rg-card .hi{color:#ffd35a}
.rg-btn{display:inline-block;margin:6px 4px 0;padding:12px 22px;border-radius:10px;border:2px solid #121214;background:#f4a922;color:#2a1704;font:900 14px ui-rounded,"SF Pro Rounded",system-ui,sans-serif;letter-spacing:.1em;box-shadow:inset 0 -4px 0 rgba(160,80,0,.35),0 3px 0 #121214;cursor:pointer}
.rg-btn.alt{background:#27252c;color:#f2dcb2;box-shadow:inset 0 -3px 0 rgba(0,0,0,.3),0 3px 0 #121214}
.rg-opt{display:block;width:100%;box-sizing:border-box;text-align:left;margin:0 0 8px;padding:10px 14px;border-radius:10px;border:1.5px solid #3a3742;background:#232128;color:#f2dcb2;font:inherit;cursor:pointer}
.rg-opt b{display:block;font-size:14px;letter-spacing:.06em}
.rg-opt span{display:block;margin-top:3px;font-weight:600;font-size:12px;line-height:1.35;letter-spacing:.01em;color:#cdb68d}
.rg-opt.on{border-color:#ffd35a;background:#33240f}
.rg-opt.on b{color:#ffd35a}
#rg-rotate .rg-card{border-color:#8f9855}
@keyframes rg-turn{0%,25%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
#rg-rotate svg.ph{animation:rg-turn 2.4s ease-in-out infinite}
`;
  document.head.appendChild(css);

  const padIcon = (w = 20, col = 'currentColor') => `<svg width="${w}" height="${Math.round(w * 0.69)}" viewBox="0 0 32 22" aria-hidden="true"><path fill="${col}" d="M9 1h14c4.4 0 7.6 3.4 8 8l.9 7.4c.4 2.9-3 4.7-5.1 2.6L22.6 16H9.4L5.2 19c-2.1 2.1-5.5.3-5.1-2.6L1 9c.4-4.6 3.6-8 8-8z"/><path d="M8.4 6v6.4M5.2 9.2h6.4" stroke="#1b1a1f" stroke-width="2.3" stroke-linecap="round"/><circle cx="22.4" cy="7.2" r="1.8" fill="#1b1a1f"/><circle cx="25.8" cy="10.8" r="1.8" fill="#1b1a1f"/></svg>`;
  const el = (tag, id, cls, html = '') => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; e.innerHTML = html; document.body.appendChild(e); return e; };

  const cv = document.createElement('canvas'); cv.id = 'rg-tc'; document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const probe = el('div', null, null); // reads the notch / home-indicator insets
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const pill = el('div', 'rg-pill', 'rg rg-pill');
  const layBtn = el('div', 'rg-lay', 'rg rg-pill', '<span>⚙︎&nbsp; LAYOUT</span>');
  const camBtn = el('div', 'rg-cam', 'rg rg-pill', '');
  const note = el('div', 'rg-note', 'rg rg-modal');
  const sheet = el('div', 'rg-sheet', 'rg rg-modal');
  const rotate = el('div', 'rg-rotate', 'rg rg-modal', `<div class="rg-card"><svg class="ph" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="52" rx="5" fill="none" stroke="#ffd35a" stroke-width="3"/><circle cx="32" cy="50.5" r="2.4" fill="#ffd35a"/></svg><h2>TURN YOUR PHONE SIDEWAYS</h2><p>PROJECT: RANGER plays in landscape.</p><p class="dim">Left thumb moves, right thumb aims. Controllers work too.</p></div>`);
  // the engine listens for mouse-downs on window: taps on these panels must not reach the game behind
  for (const e of [pill, layBtn, camBtn, note, sheet, rotate]) for (const ev of ['mousedown', 'pointerdown', 'touchstart', 'click']) e.addEventListener(ev, (x) => x.stopPropagation());

  /* ============================================================ DETECT + LAYOUT */
  function safe() { const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 }; }
  // two screens (or two halves of a folded screen) one above the other
  function segments() {
    try {
      const v = window.viewport && window.viewport.segments;
      if (v && v.length === 2) {
        const r = [...v].map((s) => ({ x: s.x ?? s.left, y: s.y ?? s.top, w: s.width, h: s.height })).sort((a, b) => a.y - b.y || a.x - b.x);
        if (r[1].y >= r[0].y + r[0].h - 2) return r;
      }
    } catch (e) {}
    return null;
  }
  const folded = () => !!(navigator.devicePosture && navigator.devicePosture.type === 'folded');
  const touchy = () => (navigator.maxTouchPoints || 0) > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
  L.detect = (w, h) => {
    if (segments() || (folded() && w > h)) return 'stacked';
    if (!touchy()) return 'desktop';
    return Math.min(w, h) >= 600 ? 'tablet' : 'phone';
  };

  // the controls share one shape everywhere: move stick, fire pad, and the
  // item / grenade / twin buttons on an arc over the fire pad's upper-left
  function rig(R, sx, fx, cy) {
    const b = Math.max(23, R * 0.5), d = R + b + 12;
    const at = (deg, r) => ({ x: fx + Math.cos(deg / 57.2958) * d, y: cy + Math.sin(deg / 57.2958) * d, r });
    return { R, b, stick: { cx: sx, cy, R }, fire: { cx: fx, cy, R }, item: at(200, b * 1.08), bomb: at(246, b), twin: at(292, b * 0.9) };
  }

  // the thinnest black margin a HUD column still reads well in
  const sideMin = (h) => clamp(h * 0.32, 118, 172);
  function compute() {
    const w = window.innerWidth, h = window.innerHeight, s = safe();
    const auto = L.detect(w, h), mode = L.pref === 'auto' ? auto : L.pref;
    Object.assign(L, { w, h, safe: s, auto, mode, portrait: h > w, deck: null, ctl: null, hinge: null, hud: null });
    const m = Math.min(w, h);
    if (mode === 'desktop') { L.game = { x: 0, y: 0, w, h }; return; }
    if (mode === 'phone') {
      L.game = { x: 0, y: 0, w, h }; // edge to edge: the HUD keeps out of the notch itself
      const R = clamp(m * 0.16, 44, 72), cy = h - Math.max(s.b, 6) - R - 14;
      const C = (L.ctl = rig(R, s.l + R + 22, w - s.r - R - 22, cy));
      C.pause = { x: w / 2 - 25, y: Math.max(s.t, 4) + 22, r: 19 }; C.stats = { x: w / 2 + 25, y: C.pause.y, r: 19 };
      return;
    }
    if (mode === 'tablet') {
      // full screen like the phone, with bigger thumbs
      L.game = { x: 0, y: 0, w, h };
      const R = clamp(m * 0.1, 56, 92), cy = h - Math.max(s.b, 8) - R - 26;
      const C = (L.ctl = rig(R, s.l + R + 34, w - s.r - R - 34, cy));
      C.pause = { x: w / 2 - 28, y: Math.max(s.t, 6) + 26, r: 22 }; C.stats = { x: w / 2 + 28, y: C.pause.y, r: 22 };
      return;
    }
    // stacked: top screen = the game, with the HUD in the black margins either side;
    // bottom screen = the controls (a D-pad + A/B in menus)
    const sg = segments();
    let top, bot;
    if (sg) { top = sg[0]; bot = sg[1]; } else { const mid = Math.round(h / 2); top = { x: 0, y: 0, w, h: mid }; bot = { x: 0, y: mid, w, h: h - mid }; }
    const tx = top.x + s.l, tw = top.w - s.l - s.r, ty = top.y + s.t, th = top.h - s.t - 2;
    // the whole top screen is game (the HUD is drawn inside it)
    L.game = { x: top.x, y: top.y, w: top.w, h: top.h };
    const B = (L.deck = { x: bot.x + s.l, y: bot.y, w: bot.w - s.l - s.r, h: bot.h - s.b });
    L.hinge = { y0: top.y + top.h, y1: bot.y };
    // thumbs in the lower corners; the grenade button sits highest, so leave it room
    const R = clamp(Math.min(B.h * 0.27, B.w * 0.12), 46, 100), bb = Math.max(23, R * 0.5), reach = 0.92 * (R + bb + 12) + bb;
    const cy = Math.min(B.y + B.h - R - 16, Math.max(B.y + reach + 10, B.y + B.h * 0.58));
    const C = (L.ctl = rig(R, B.x + R + 40, B.x + B.w - R - 40, cy));
    const x0 = C.stick.cx + R + 26, x1 = Math.min(C.item.x - C.item.r, C.bomb.x - C.bomb.r) - 22;
    C.hud = { x0, x1, y0: B.y + 8, y1: B.y + B.h - 6 };
    C.dash = { x0: B.x + 24, x1: B.x + B.w - 24, y0: B.y + 8, y1: B.y + B.h - 6 };
    const hx = (x0 + x1) / 2, py = B.y + B.h - 36;
    C.mid = hx; // left of this the move stick, right of it the fire pad
    C.pause = { x: hx, y: py, r: 23 }; C.stats = null;
    C.ab = { x: C.fire.cx + R * 0.36, y: cy + R * 0.3, r: R * 0.5 };
    C.bb = { x: C.fire.cx - R * 0.56, y: cy - R * 0.42, r: R * 0.4 };
    C.page = { x: hx - 80, y: py - 18, w: 160, h: 36 };
  }
  L.gameBox = () => { if (!L.game) compute(); return L.game; };

  let DPR = 1, domKey = '';
  function relayout() {
    compute();
    DPR = Math.min(3, window.devicePixelRatio || 1);
    cv.style.display = L.mode === 'desktop' ? 'none' : 'block';
    cv.width = Math.round(L.w * DPR); cv.height = Math.round(L.h * DPR);
    cv.style.width = L.w + 'px'; cv.style.height = L.h + 'px';
    UI.touch = L.mode !== 'desktop'; UI.hudOff = true; UI.hudOut = false; // the HUD is drawn in the game by camera.js
    // small screens: the menus (drawn in v1's 960x576 box, scaled to fit) use their big-text variants
    const gs = L.game ? Math.min(L.game.w / W, L.game.h / H) : 1;
    UI.big = UI.touch && gs < 0.9;
    releaseAll();
    if (GAME.resize) GAME.resize(); // (also repaints the floors, whose hint text follows the size)
    domKey = '';
  }
  L.set = (pref) => { L.pref = MODES.includes(pref) ? pref : 'auto'; ls.set(KEY, L.pref); relayout(); };
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 80));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', relayout);
  if (navigator.devicePosture && navigator.devicePosture.addEventListener) navigator.devicePosture.addEventListener('change', relayout);
  if (window.matchMedia) { const mq = matchMedia('(vertical-viewport-segments: 2)'); if (mq.addEventListener) mq.addEventListener('change', relayout); }

  /* ============================================================ INPUT */
  const T = {
    ptr: new Map(), stick: { id: null, ox: 0, oy: 0, vx: 0, vy: 0 }, fire: { id: null, dir: null, ang: null, kx: 0, ky: 0 }, auto: 0,
    held: {}, down: {}, press: {}, used: {}, rep: null, touchT: -99, padT: -99, alpha: 0, lag: null,
  };
  const LIVE = { play: 1, intro: 1, trans: 1, floorTrans: 1 };
  const isLive = () => !!(G.player && G.run && LIVE[G.mode]);
  // touch controls show unless a controller is the thing you used last
  const useTouch = () => !I.pad || T.touchT >= Math.max(T.padT, I.lastPadT ?? -99);

  const baseMove = I.move, baseAim = I.aim;
  // auto-aim: the nearest enemy you can see. dir (4-way) poses the hero; ang is the exact line from the
  // gun's muzzle to the middle of its body, as drawn (that's what a shot has to touch)
  function autoAim() {
    const p = G.player; if (!p || !G.room || !GAME.nearestEnemy) return null;
    const e = GAME.nearestEnemy(p.x, p.y, 900); if (!e) return null;
    const B = GAME.enemyBody ? GAME.enemyBody(e) : { cx: e.x, cy: e.y - 14 }, dir = GAME.dirOf(B.cx - p.x, B.cy - (p.y - 30));
    const m = ART.HERO && ART.HERO.muzzle ? ART.HERO.muzzle(dir, dir, p.skin) : { x: 0, y: -30 };
    return { dir, ang: Math.atan2(B.cy - (p.y + m.y - (p.flying ? 10 : 0)), B.cx - (p.x + m.x)) };
  }
  // what the fire control is doing: { dir, ang, manual } or null. manual = you're steering it (the aim
  // line shows). Arrow keys and a controller's face buttons stay 4-way (ang null).
  function aimNow() {
    const F = T.fire;
    if (F.dir) return { dir: F.dir, ang: F.ang, manual: true };
    if (F.id != null && !F.moved && G.t - F.t0 > 0.12) return autoAim(); // holding still: auto-fire
    if (T.auto && G.t < T.auto) return autoAim(); // a tap: a short auto-aimed burst
    const pad = I.pad;
    if (pad && Math.hypot(pad.rx, pad.ry) > 0.45) return { dir: GAME.dirOf(pad.rx, pad.ry), ang: Math.atan2(pad.ry, pad.rx), manual: true };
    const d = baseAim(); return d ? { dir: d, ang: null } : null;
  }
  I.move = () => {
    const s = T.stick;
    if (s.id != null) { const l = Math.hypot(s.vx, s.vy); if (l > 0.14) { const k = Math.min(1, (l - 0.14) / 0.56) / l; return [s.vx * k, s.vy * k]; } }
    return baseMove();
  };
  I.aim = () => { const a = aimNow(); return a ? a.dir : null; };
  I.aimAngle = () => { const a = aimNow(); return a ? a.ang : null; };
  I.aimManual = () => { const a = aimNow(); return !!(a && a.manual); };

  function setMouse(x, y) {
    if (!G.canvas || !GAME.toUI) return;
    const [mx, my] = GAME.toUI(x, y); I.mx = mx; I.my = my; I.moved = true;
  }
  const inC = (b, x, y, pad = 1.15) => b && Math.hypot(x - b.x, y - b.y) <= b.r * pad;
  const inR = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  function hit(x, y) {
    const C = L.ctl; if (!C) return { k: 'tap' };
    const live = isLive(), p = G.player;
    if (L.mode === 'stacked' && !live) {
      if (y < L.deck.y - 4) return { k: 'tap' };
      if (!useTouch()) return { k: 'none' };
      if (inC(C.ab, x, y, 1.2)) return { k: 'key', key: 'enter', id: 'ab' };
      if (inC(C.bb, x, y, 1.2)) return { k: 'key', key: 'escape', id: 'bb' };
      if (G.mode === 'crew' && inR(C.page, x, y)) return { k: 'key', key: 'tab', id: 'page' };
      if (Math.hypot(x - C.stick.cx, y - C.stick.cy) <= C.R * 1.3) return { k: 'dpad' };
      return { k: 'none' };
    }
    if (!live) return { k: 'tap' };
    if (inC(C.pause, x, y, 1.35)) return { k: 'key', key: 'escape', id: 'pause' };
    if (inC(C.stats, x, y, 1.35)) return { k: 'hold', key: 'tab', id: 'stats' };
    if (inC(C.item, x, y)) return { k: 'key', key: ' ', id: 'item' };
    if (inC(C.bomb, x, y)) return { k: 'key', key: 'e', id: 'bomb' };
    if (p && p.twin && inC(C.twin, x, y)) return { k: 'key', key: 'q', id: 'twin' };
    if (L.mode === 'stacked') {
      if (y < L.deck.y) return { k: 'none' };
      return x < C.mid ? { k: 'stick' } : { k: 'fire' };
    }
    return x < L.w / 2 ? { k: 'stick' } : { k: 'fire' };
  }
  function dpadDir(x, y) {
    const s = L.ctl.stick, dx = x - s.cx, dy = y - s.cy;
    return Math.hypot(dx, dy) < s.R * 0.16 ? null : GAME.dirOf(dx, dy);
  }
  function moveStick(x, y) {
    const st = T.stick, R = L.ctl.R;
    let dx = x - st.ox, dy = y - st.oy; const d = Math.hypot(dx, dy);
    if (d > R) { st.ox += dx * (1 - R / d); st.oy += dy * (1 - R / d); dx = x - st.ox; dy = y - st.oy; } // the base follows a long drag
    st.vx = dx / R; st.vy = dy / R;
  }
  function moveFire(x, y) {
    const f = L.ctl.fire, F = T.fire; let dx = x - F.ox, dy = y - F.oy;
    if (Math.hypot(dx, dy) < Math.max(12, f.R * 0.2)) { F.kx = dx / f.R; F.ky = dy / f.R; return; } // a resting thumb doesn't aim
    if (F.float && Math.hypot(dx, dy) > f.R) { F.ox += dx * (1 - f.R / Math.hypot(dx, dy)); F.oy += dy * (1 - f.R / Math.hypot(dx, dy)); dx = x - F.ox; dy = y - F.oy; } // the base follows a long drag
    F.moved = true;
    F.kx = dx / f.R; F.ky = dy / f.R; // the knob, under your thumb
    F.ang = Math.atan2(dy, dx); // 360°: shots go exactly this way
    // the hero's pose stays 4-way (a little hysteresis so a diagonal thumb doesn't flicker it)
    const cur = T.fire.dir; let nd = GAME.dirOf(dx, dy);
    if (cur && nd !== cur) { // a little hysteresis so a diagonal thumb doesn't flicker
      const h = cur === 'left' || cur === 'right', sx = cur === 'right' ? 1 : -1, sy = cur === 'down' ? 1 : -1;
      if (h ? Math.sign(dx) === sx && Math.abs(dy) < Math.abs(dx) * 1.3 : Math.sign(dy) === sy && Math.abs(dx) < Math.abs(dy) * 1.3) nd = cur;
    }
    T.fire.dir = nd;
  }
  function start(h, id, x, y) {
    if (h.k === 'tap') { setMouse(x, y); I.pressed.add('mouse'); I.down.add('mouse'); }
    else if (h.k === 'key') { I.pressed.add(h.key); T.down[h.id] = true; T.press[h.id] = G.t; }
    else if (h.k === 'hold') { I.down.add(h.key); T.held[h.id] = true; }
    else if (h.k === 'stick') {
      const s = L.ctl.stick, near = Math.hypot(x - s.cx, y - s.cy) < s.R * 1.1;
      let ox = near ? s.cx : x, oy = near ? s.cy : y;
      ox = clamp(ox, s.R * 0.7, L.w - s.R * 0.7); oy = clamp(oy, (L.deck ? L.deck.y : 0) + s.R * 0.7, L.h - s.R * 0.7);
      T.stick = { id, ox, oy, vx: 0, vy: 0 }; moveStick(x, y); T.used.stick = true;
    } else if (h.k === 'fire') {
      // floating: the stick appears under your thumb (or stays put if you press on it)
      const f = L.ctl.fire, near = Math.hypot(x - f.cx, y - f.cy) < f.R * 1.1;
      let ox = near ? f.cx : x, oy = near ? f.cy : y;
      ox = clamp(ox, f.R * 0.7, L.w - f.R * 0.7); oy = clamp(oy, (L.deck ? L.deck.y : 0) + f.R * 0.7, L.h - f.R * 0.7);
      T.fire = { id, dir: null, ang: null, kx: 0, ky: 0, ox, oy, float: !near, moved: false, t0: G.t }; T.used.fire = true;
    }
    else if (h.k === 'dpad') { const d = dpadDir(x, y); if (d) { I.pressed.add('arrow' + d); T.rep = { id, key: 'arrow' + d, dir: d, next: G.t + 0.42 }; } }
  }
  function end(h, id) {
    if (!h) return;
    if (h.k === 'tap') I.down.delete('mouse');
    else if (h.k === 'key') T.down[h.id] = false;
    else if (h.k === 'hold') { I.down.delete(h.key); T.held[h.id] = false; }
    else if (h.k === 'stick' && T.stick.id === id) T.stick = { id: null, ox: 0, oy: 0, vx: 0, vy: 0 };
    else if (h.k === 'fire' && T.fire.id === id) { if (!T.fire.moved && G.t - T.fire.t0 < 0.3) T.auto = G.t + 0.4; T.fire = { id: null, dir: null, ang: null, kx: 0, ky: 0 }; }
    else if (h.k === 'dpad' && T.rep && T.rep.id === id) T.rep = null;
  }
  function releaseAll() { for (const [id, h] of T.ptr) end(h, id); T.ptr.clear(); }

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); GAME.Audio.unlock();
    T.touchT = G.t;
    const h = hit(e.clientX, e.clientY);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    T.ptr.set(e.pointerId, h); start(h, e.pointerId, e.clientX, e.clientY);
  });
  cv.addEventListener('pointermove', (e) => {
    const h = T.ptr.get(e.pointerId); if (!h) return;
    if (h.k === 'stick' && T.stick.id === e.pointerId) moveStick(e.clientX, e.clientY);
    else if (h.k === 'fire' && T.fire.id === e.pointerId) moveFire(e.clientX, e.clientY);
    else if (h.k === 'tap') setMouse(e.clientX, e.clientY);
    else if (h.k === 'dpad' && T.rep && T.rep.id === e.pointerId) { const d = dpadDir(e.clientX, e.clientY); if (d && d !== T.rep.dir) { I.pressed.add('arrow' + d); T.rep = { id: e.pointerId, key: 'arrow' + d, dir: d, next: G.t + 0.42 }; } }
  });
  const up = (e) => { GAME.Audio.unlock(); end(T.ptr.get(e.pointerId), e.pointerId); T.ptr.delete(e.pointerId); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no scroll, zoom or ghost mouse clicks
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  window.addEventListener('gamepadconnected', () => { T.padT = G.t + 0.001; domKey = ''; if (UI.toast) UI.toast('CONTROLLER CONNECTED', 1.6); padJoined(); });
  window.addEventListener('gamepaddisconnected', () => { T.touchT = G.t; domKey = ''; if (UI.toast) UI.toast('CONTROLLER DISCONNECTED', 1.8); });
  // leaving the app (or turning a phone upright) pauses the run
  const autoPause = () => { if (L.mode !== 'desktop' && G.mode === 'play' && !q.has('stay')) { G.mode = 'pause'; UI.menu = 0; } releaseAll(); }; // ?stay: never (testing)
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

  /* ============================================================ DRAWING */
  const BTN = { d: '#1b1a1f', b: '#27252c', l: '#36333c' };
  const BTN_ON = { d: '#3d2c14', b: '#5a4220', l: '#7a5a2a' };
  const KNOB = { d: '#26242a', b: '#3d3943', l: '#57525e' };
  const ARROW = { d: P.cream.dd, b: P.cream.d, l: P.cream.b };
  const pressed = (id) => !!T.down[id] || G.t - (T.press[id] ?? -9) < 0.12;
  const itemArt = (id) => { const def = GAME.Items.defs[id]; return ART.byId[(def && def.art) || 'item.' + id]; };

  function plate(c, x, y, r, on) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(14,13,18,0.55)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(18,18,20,0.95)'; c.stroke();
    c.beginPath(); c.arc(x, y, r - 4, 0, TAU); c.lineWidth = 1.5; c.strokeStyle = on ? 'rgba(255,211,90,0.6)' : 'rgba(242,220,178,0.25)'; c.stroke();
  }
  function base(c, b, prs, glow = 0) {
    const r = b.r * (prs ? 0.92 : 1);
    if (glow > 0) D.glow(c, b.x, b.y, r * 2, P.heroShot.rgb, glow);
    D.solid(c, (c) => D.circ(c, b.x, b.y, r), prs ? BTN_ON : BTN, { k: 2, h: 1, lw: 2.4 });
    D.stroke(c, (c) => D.circ(c, b.x, b.y, r - 3.6), prs ? 'rgba(255,211,90,0.9)' : 'rgba(143,152,85,0.55)', 1.3);
  }
  function badge(c, x, y, txt) {
    const w = Math.max(19, txt.length * 7.5 + 10);
    c.beginPath(); D.rr(c, x - w / 2, y - 9.5, w, 19, 9.5); c.fillStyle = '#121214'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.gold.d; c.stroke();
    D.label(c, txt, x, y + 0.5, txt === '∞' ? 15 : 11, P.cream.l);
  }
  function drawStick(c, s) {
    const st = T.stick, on = st.id != null, bx = on ? st.ox : s.cx, by = on ? st.oy : s.cy, R = s.R;
    c.save(); if (!on) c.globalAlpha *= 0.82;
    plate(c, bx, by, R, on);
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; c.beginPath(); c.arc(bx + Math.cos(a) * R * 0.8, by + Math.sin(a) * R * 0.8, 2.3, 0, TAU); c.fillStyle = 'rgba(242,220,178,0.35)'; c.fill(); }
    const l = Math.hypot(st.vx, st.vy), m = on && l > 0 ? Math.min(1, l) / l : 0;
    const kx = bx + st.vx * m * R * 0.62, ky = by + st.vy * m * R * 0.62, kr = R * 0.42;
    if (on) D.glow(c, kx, ky, R, P.heroShot.rgb, 0.32);
    D.solid(c, (c) => D.circ(c, kx, ky, kr), on ? P.gold : KNOB, { k: 2.4, h: 1.2, lw: 2.6 });
    D.stroke(c, (c) => D.circ(c, kx, ky, kr - 4), on ? 'rgba(255,246,214,0.7)' : 'rgba(143,152,85,0.6)', 1.3);
    if (!on && !T.used.stick) D.label(c, 'MOVE', kx, ky, Math.max(11, R * 0.19), P.cream.b);
    c.restore();
  }
  // the fire control: a 360° stick. The knob follows your thumb and a gold marker on the rim points where
  // you shoot; holding still shows AUTO, with a dimmer marker on the enemy it's firing at.
  function drawFire(c, f) {
    const F = T.fire, on = F.id != null, x = on ? F.ox : f.cx, y = on ? F.oy : f.cy, R = f.R;
    const steer = on && F.dir != null, auto = on && !F.moved ? autoAim() : null, ang = steer ? F.ang : auto ? auto.ang : null;
    c.save(); if (!on) c.globalAlpha *= 0.82;
    plate(c, x, y, R, on);
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; c.beginPath(); c.arc(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8, i % 2 ? 1.6 : 2.3, 0, TAU); c.fillStyle = 'rgba(242,220,178,0.35)'; c.fill(); }
    if (ang != null) { // the marker on the rim
      const s = R * 0.2, mx = x + Math.cos(ang) * R * 0.8, my = y + Math.sin(ang) * R * 0.8;
      c.beginPath(); c.arc(x, y, R - 4, ang - 0.42, ang + 0.42); c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = steer ? 'rgba(255,211,90,0.95)' : 'rgba(255,211,90,0.45)'; c.stroke();
      c.save(); c.translate(mx, my); c.rotate(ang); if (steer) D.glow(c, 0, 0, s * 3, P.heroShot.rgb, 0.8);
      D.solid(c, (c) => D.rpoly(c, [s * 0.9, 0, -s * 0.62, -s * 0.86, -s * 0.62, s * 0.86], s * 0.2), steer ? P.gold : ARROW, { k: 1.6, h: 0.8, lw: 2.2 });
      c.restore();
    }
    const l = Math.hypot(F.kx || 0, F.ky || 0), k = on && l > 0 ? Math.min(1, l) / l : 0;
    const kx = x + (F.kx || 0) * k * R * 0.5, ky = y + (F.ky || 0) * k * R * 0.5, kr = R * 0.34;
    D.solid(c, (c) => D.circ(c, kx, ky, kr), steer ? P.gold : KNOB, { k: 2.4, h: 1.2, lw: 2.6 });
    D.stroke(c, (c) => D.circ(c, kx, ky, kr - 4), steer ? 'rgba(255,246,214,0.7)' : 'rgba(143,152,85,0.6)', 1.3);
    if (!on && !T.used.fire) D.label(c, 'AIM', kx, ky, Math.max(11, R * 0.19), P.cream.b);
    else if (on && !F.moved) D.label(c, 'AUTO', kx, ky + R * 0.02, Math.max(10, R * 0.16), P.gold.l);
    else { // crosshair
      c.lineWidth = 1.8; c.strokeStyle = steer ? 'rgba(60,40,10,0.85)' : 'rgba(242,220,178,0.45)';
      c.beginPath(); c.arc(kx, ky, kr * 0.36, 0, TAU); c.moveTo(kx - kr * 0.62, ky); c.lineTo(kx - kr * 0.18, ky); c.moveTo(kx + kr * 0.18, ky); c.lineTo(kx + kr * 0.62, ky);
      c.moveTo(kx, ky - kr * 0.62); c.lineTo(kx, ky - kr * 0.18); c.moveTo(kx, ky + kr * 0.18); c.lineTo(kx, ky + kr * 0.62); c.stroke();
    }
    c.restore();
  }
  function drawItem(c, b, act, prs, tag) {
    const full = !!act && act.charge >= act.max, pulse = full ? 0.5 + 0.5 * Math.sin(G.t * TAU * 1.5) : 0;
    base(c, b, prs, full ? 0.3 + 0.3 * pulse : 0);
    if (act) {
      const it = itemArt(act.id);
      if (it) { const st = Object.keys(it.states)[0]; c.save(); if (!full) c.globalAlpha *= 0.55; ART.draw(c, it, ART.makeState(it, st, G.t), b.x, b.y, b.r * 0.021); c.restore(); }
      const n = Math.max(1, act.max | 0), rr = b.r + 5.5, seg = TAU / n, gap = n > 1 ? 0.14 : 0;
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + i * seg + gap / 2, a1 = a0 + seg - gap;
        c.beginPath(); c.arc(b.x, b.y, rr, a0, a1); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#121214'; c.stroke();
        c.beginPath(); c.arc(b.x, b.y, rr, a0, a1); c.lineWidth = 3.2; c.strokeStyle = i < act.charge ? (full ? D.mix(P.gold.l, '#ffffff', 0.3 * pulse) : P.heroShot.b) : '#2d2933'; c.stroke();
      }
    } else D.label(c, 'ITEM', b.x, b.y, Math.max(11, b.r * 0.32), P.cream.dd);
    if (tag) badge(c, b.x + b.r * 0.7, b.y - b.r * 0.7, tag);
  }
  function drawBomb(c, b, prs) {
    const p = G.player, inf = GAME.infBombs && GAME.infBombs(), n = p ? p.grenades | 0 : 0;
    c.save(); if (!inf && n <= 0) c.globalAlpha *= 0.5;
    base(c, b, prs);
    if (HUD()) HUD().icon(c, b.x - b.r * 0.04, b.y + b.r * 0.1, 'grenade', b.r / 13.5);
    badge(c, b.x + b.r * 0.66, b.y + b.r * 0.66, inf ? '∞' : String(n));
    c.restore();
  }
  function drawSmall(c, b, kind, on) {
    base(c, b, on);
    const col = on ? P.gold.l : P.cream.b;
    if (kind === 'pause') { const w = b.r * 0.22, hh = b.r * 0.78; for (const s of [-1, 1]) { c.beginPath(); D.rr(c, b.x + s * b.r * 0.2 - w / 2, b.y - hh / 2, w, hh, w * 0.4); c.fillStyle = col; c.fill(); } }
    else { const bw = b.r * 0.2; [0.42, 0.66, 0.9].forEach((k, i) => { const hh = b.r * k * 0.82; c.beginPath(); D.rr(c, b.x + (i - 1) * b.r * 0.33 - bw / 2, b.y + b.r * 0.36 - hh, bw, hh, 1.6); c.fillStyle = col; c.fill(); }); }
  }
  function drawControls(c, a) {
    const C = L.ctl, p = G.player;
    c.save(); c.globalAlpha = a;
    drawStick(c, C.stick); drawFire(c, C.fire);
    drawItem(c, C.item, p && p.active, pressed('item'));
    drawBomb(c, C.bomb, pressed('bomb'));
    if (p && p.twin) drawItem(c, C.twin, p.twin.active, pressed('twin'), 'Q');
    drawSmall(c, C.pause, 'pause', pressed('pause'));
    if (C.stats) drawSmall(c, C.stats, 'stats', !!T.held.stats);
    c.restore();
  }

  /* -------------------------------------------- the HUD outside the game (Duo layouts)
     Built from blocks in HUD units ({w, h, f}), laid out down a margin column or
     along a band and scaled to fit. Text here is in screen pixels (no D.boost). */
  function mapSize(rooms) {
    if (!rooms.length) return [0, 0];
    const xs = rooms.map((r) => r.x), ys = rooms.map((r) => r.y);
    return [(Math.max(...xs) - Math.min(...xs) + 1) * 17.4 - 2.4 + 14, (Math.max(...ys) - Math.min(...ys) + 1) * 13.4 - 2.4 + 14];
  }
  const cellsOf = (q) => Math.ceil(q.maxHp) + Math.ceil(q.shields || 0) + (q.overcharge || 0);
  const span = (n, per) => [(Math.min(per, n) - 1) * 24.5 + 22, (Math.ceil(n / per) - 1) * 23 + 22];
  function heartsBlock(p, t, per) {
    const H_ = HUD(), R_ = p.rules || {};
    if (p.twin) { // ROOK & RAZE: a row each, tagged with a mini helmet
      const qs = [p, p.twin], sz = qs.map((q) => span(Math.max(1, cellsOf(q)), per));
      return { w: 26 + Math.max(...sz.map((z) => z[0])), h: sz[0][1] + sz[1][1] + 8, f: (c) => {
        let y = 0;
        qs.forEach((q, j) => {
          c.save(); c.translate(10, y + 11); c.scale(0.5, 0.5); ART.HERO.helmet(c, P.skins[q.skin] || P.skins.ranger, 'down', q.dead ? 'dead' : 'normal', {}); c.restore();
          if (q.dead) { c.save(); c.globalAlpha *= 0.5; }
          H_.drawHearts(c, 26, y, q.hp, q.maxHp, q.shields, t, q.overcharge || 0, 'hearts', per);
          if (q.dead) c.restore();
          y += sz[j][1] + 8;
        });
      } };
    }
    if (R_.noHearts) return { w: 96, h: 22, f: (c) => H_.drawHearts(c, 0, 0, p.hp, p.maxHp, p.shields, t, 0, 'holo') };
    const coins = !!R_.coins, [w, h] = span(Math.max(1, coins ? Math.ceil(p.maxHp) + Math.ceil(p.shields || 0) : cellsOf(p)), per);
    return { w, h, f: (c) => H_.drawHearts(c, 0, 0, p.hp, p.maxHp, p.shields, t, p.overcharge || 0, coins ? 'coins' : 'hearts', per) };
  }
  // the active item with its charge bar, the counters beside it (+ Vesper's souls under them)
  function gearBlock(p, t) {
    const H_ = HUD(), R_ = p.rules || {}, act = p.active, def = act && GAME.Items.defs[act.id];
    const v = { credits: p.credits, grenades: GAME.infBombs() ? '∞' : p.grenades, keys: GAME.infKeys() ? '∞' : p.keys };
    const ix = act ? 68 : 0, souls = !!R_.soulPay;
    return { w: ix + 48, h: souls ? 86 : 62, f: (c) => {
      if (act) H_.drawActive(c, 0, souls ? 23 : 11, act.charge, act.max, t, (def && def.art) || 'item.' + act.id);
      H_.drawCounters(c, ix, 0, v, t);
      if (souls) {
        const sx = ix + 10, sy = 73, f = 0.75 + 0.25 * Math.sin(t * 6);
        D.glow(c, sx, sy, 10, '160,225,255', 0.6 * f);
        c.beginPath(); c.moveTo(sx, sy - 8); c.quadraticCurveTo(sx + 6, sy - 1, sx + 4, sy + 3); c.quadraticCurveTo(sx, sy + 7, sx - 4, sy + 3); c.quadraticCurveTo(sx - 6, sy - 1, sx, sy - 8);
        c.fillStyle = 'rgba(170,225,255,0.95)'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = P.ink; c.stroke();
        D.label(c, String(Math.max(0, p.souls | 0)).padStart(2, '0'), ix + 23, sy + 1, 13, '#bfe6ff', 'left');
      }
    } };
  }
  function mapBlock(t) {
    const rooms = GAME.Floor.mapRooms(), [w, h] = mapSize(rooms);
    return w ? { w, h, f: (c) => HUD().drawMinimap(c, 0, 0, rooms, t) } : null;
  }
  // the six stats as a small grid (cols 2 in a margin column, 3 in a band)
  function statsBlock(p, cols) {
    const s = p.stats, H_ = HUD(), cw = 52, ch = 20, nr = Math.ceil(6 / cols);
    const v = [['speed', s.speed], ['damage', s.damage], ['rate', s.rate], ['range', s.range / 100], ['shot', s.shotSpeed], ['luck', s.luck]];
    const w = cols * cw + (cols - 1) * 6 + 12, h = nr * ch + (nr - 1) * 3 + 12;
    return { w, h, f: (c) => {
      H_.panel(c, 0, 0, w, h, { alpha: 0.92, k: 6 });
      v.forEach(([k, n], i) => { const x = 6 + (i % cols) * (cw + 6), y = 6 + Math.floor(i / cols) * (ch + 3); H_.statIcon(c, x + 9, y + 10, k); D.label(c, Number(n || 0).toFixed(2), x + 21, y + 10.5, 11, P.cream.b, 'left'); });
    } };
  }
  // blocks down a column (or along a row), scaled to fit box. dry: only measure. Returns the scale.
  function lay(c, box, list, o = {}) {
    list = list.filter(Boolean); if (!list.length) return 0;
    const row = o.dir === 'row', bw = box.x1 - box.x0, bh = box.y1 - box.y0, gap = o.gap ?? 14, gaps = gap * (list.length - 1);
    const main = list.reduce((a, b) => a + (row ? b.w : b.h), 0), cross = Math.max(...list.map((b) => (row ? b.h : b.w)));
    const k = Math.max(0.3, Math.min(o.kmax || 1.6, ((row ? bw : bh) - gaps) / main, (row ? bh : bw) / cross));
    if (o.dry) return k;
    let q = row ? box.x0 + (bw - (main * k + gaps)) / 2 : box.y0 + (o.top ? 0 : (bh - (main * k + gaps)) / 2);
    const left = box.x0 + (bw - cross * k) / 2; // a column shares one left edge, the group centred
    for (const b of list) {
      const x = row ? q : o.align === 'left' ? left : box.x0 + (bw - b.w * k) / 2, y = row ? box.y0 + (bh - b.h * k) / 2 : q;
      c.save(); c.translate(x, y); c.scale(k, k); b.f(c); c.restore();
      q += (row ? b.w : b.h) * k + gap;
    }
    return k;
  }
  function plateBox(c, b) {
    c.beginPath(); D.rr(c, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 12); c.fillStyle = 'rgba(17,16,22,0.94)'; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(143,152,85,0.3)'; c.stroke();
  }
  const floorName = () => ((G.run.floor && G.run.floor.name) || '').toUpperCase();
  // boss name + health bar across w (screen px), centred on mx; returns the height used
  function bossHead(c, mx, y, w) {
    const bi = UI.bossInfo && UI.bossInfo();
    if (!bi) { T.lag = null; return 0; }
    T.lag = T.lag == null || T.lag < bi.frac ? bi.frac : T.lag - (T.lag - bi.frac) * Math.min(1, (G.dt || 0.016) * 2.5);
    D.labelFit(c, bi.name, mx - w / 2 + 14, y, 12, bi.elite ? P.gold.l : P.cream.l, 'left', w - 14);
    HUD().drawBossBar(c, mx + 5, y + 22, w - 14, bi.frac, T.lag, G.t, null, bi.elite);
    return 44;
  }
  // two columns in the black margins: hearts / item / counters | boss / map / stats
  function drawSide(c, Lb, Rb) {
    const p = G.player, t = G.t;
    plateBox(c, Lb); plateBox(c, Rb);
    const lw = Lb.x1 - Lb.x0, lm = (Lb.x0 + Lb.x1) / 2;
    c.save(); c.letterSpacing = '1.5px'; D.labelFit(c, `FLOOR ${G.run.floorNum}`, lm, Lb.y0 + 18, 13, P.gold.l, 'center', lw - 20); c.restore();
    D.labelFit(c, floorName(), lm, Lb.y0 + 36, 11, P.cream.d, 'center', lw - 20);
    // hearts per row: whichever of 6..3 lets the column draw biggest
    const lb = { x0: Lb.x0 + 12, x1: Lb.x1 - 12, y0: Lb.y0 + 56, y1: Lb.y1 - 12 }, gear = gearBlock(p, t), lo = { gap: 22, kmax: 1.6, align: 'left' };
    let per = 6, best = 0;
    for (const n of [6, 5, 4, 3]) { const k = lay(c, lb, [heartsBlock(p, t, n), gear], { ...lo, dry: true }); if (k > best + 0.01) { best = k; per = n; } }
    lay(c, lb, [heartsBlock(p, t, per), gear], lo);
    const rw = Rb.x1 - Rb.x0, bh = bossHead(c, (Rb.x0 + Rb.x1) / 2, Rb.y0 + 18, rw - 20);
    lay(c, { x0: Rb.x0 + 12, x1: Rb.x1 - 12, y0: Rb.y0 + (bh ? bh + 12 : 12), y1: Rb.y1 - 12 }, [mapBlock(t), statsBlock(p, 2)], { gap: 16, kmax: 1.6, top: !!bh });
  }
  // one band (the Duo flat): floor / boss on top, then hearts · item + counters · map · stats
  function drawRow(c, box) {
    const p = G.player, t = G.t, bw = box.x1 - box.x0, mx = (box.x0 + box.x1) / 2;
    plateBox(c, box);
    let y0 = box.y0 + 6;
    const bh = bossHead(c, mx, y0 + 12, Math.min(bw - 40, 460));
    if (bh) y0 += bh + 2;
    else { c.save(); c.letterSpacing = '1.5px'; D.labelFit(c, `FLOOR ${G.run.floorNum}  ·  ${floorName()}`, mx, y0 + 12, 12, P.gold.l, 'center', bw - 30); c.restore(); y0 += 24; }
    const inner = { x0: box.x0 + 14, x1: box.x1 - 14, y0, y1: box.y1 - 8 };
    // hearts per row and stats columns: whichever combination draws biggest
    const gear = gearBlock(p, t), map = mapBlock(t), lo = { dir: 'row', gap: 18, kmax: 1.5 };
    let best = null;
    for (const per of [6, 4, 3]) for (const sc of [3, 2]) {
      const set = [heartsBlock(p, t, per), gear, map, statsBlock(p, sc)], k = lay(c, inner, set, { ...lo, dry: true });
      if (!best || k > best.k + 0.01) best = { k, set };
    }
    lay(c, inner, best.set, lo);
  }
  const HUD_MODES = { play: 1, intro: 1, trans: 1, floorTrans: 1, pause: 1 };
  function drawHudOut(c) {
    return; // (v1 drew the HUD in the Duo's margins; here camera.js draws it inside the game)
    if (!L.hud || !G.player || !G.run || !HUD() || !HUD_MODES[G.mode]) return;
    if (L.hud.kind === 'side') drawSide(c, L.hud.l, L.hud.r); else drawRow(c, L.hud.box);
  }
  // the Duo's bottom screen while you play with a controller: the button map + your upgrades
  function drawPadDeck(c, B) {
    const p = G.player, t = G.t, mx = B.x + B.w / 2;
    const ids = p ? p.items.concat(p.active ? [p.active.id] : []) : [];
    const size = 38, cols = Math.max(1, Math.min(ids.length, Math.floor((B.w - 80) / size))), rows = Math.min(2, Math.ceil(ids.length / cols));
    const y0 = B.y + Math.max(16, (B.h - 40 - (146 + rows * size)) / 2); // the block, centred above the footer
    c.save(); c.letterSpacing = '2px'; D.label(c, 'CONTROLLER CONNECTED', mx, y0 + 14, 15, '#9fe8d6'); c.restore();
    const keys = [['L-STICK', 'move'], ['R-STICK', 'shoot'], ['RB', 'grenade'], ['LB', 'item']].concat(p && p.twin ? [['LT', 'swap item']] : [], [['START', 'pause']]);
    const kw = keys.map(([k, l]) => { c.font = '800 13px ui-rounded, system-ui, sans-serif'; const a = c.measureText(k).width; c.font = '700 13px ui-rounded, system-ui, sans-serif'; return Math.max(a + 22, c.measureText(l).width + 8); });
    const tot = kw.reduce((a, w) => a + w, 0) + 14 * (keys.length - 1);
    let x = mx - tot / 2; const ky = y0 + 52;
    keys.forEach(([k, l], i) => {
      const w = kw[i], cx = x + w / 2;
      c.beginPath(); D.rr(c, cx - (w - 8) / 2, ky - 13, w - 8, 26, 7); c.fillStyle = '#27252c'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(143,152,85,0.55)'; c.stroke();
      D.label(c, k, cx, ky, 13, P.gold.l); D.label(c, l, cx, ky + 26, 12, P.cream.b);
      x += w + 14;
    });
    const gy = ky + 70;
    c.save(); c.letterSpacing = '2px'; D.label(c, ids.length ? 'UPGRADES' : 'NO UPGRADES YET', mx, gy - 6, 12, P.cream.d); c.restore();
    ids.slice(0, cols * 2).forEach((id, i) => {
      const def = GAME.Items.defs[id], a = ART.byId[(def && def.art) || 'item.' + id]; if (!a) return;
      const n = Math.min(cols, ids.length - Math.floor(i / cols) * cols), x0 = mx - (n * size) / 2;
      ART.draw(c, a, ART.makeState(a, 'idle', t + i * 0.3, { variant: (def && def.variant) || 0 }), x0 + (i % cols) * size + size / 2, gy + 26 + Math.floor(i / cols) * size, ((def && def.kind === 'trinket' ? 1.4 : 1) * size) / 64);
    });
    D.label(c, 'Touch this screen to bring back the touch controls', mx, B.y + B.h - 20, 12, P.cream.dd);
  }
  const DIRS = { up: -Math.PI / 2, right: 0, down: Math.PI / 2, left: Math.PI }; // the menu D-pad's arrows
  function drawDpad(c, s) {
    const { cx: x, cy: y, R } = s, a = R * 0.34, l = R * 0.94, dir = T.rep && T.rep.dir;
    plate(c, x, y, R * 1.08, !!dir);
    D.solid(c, (c) => D.rpoly(c, [x - a, y - l, x + a, y - l, x + a, y - a, x + l, y - a, x + l, y + a, x + a, y + a, x + a, y + l, x - a, y + l, x - a, y + a, x - l, y + a, x - l, y - a, x - a, y - a], 6), BTN, { k: 2.4, h: 1.2, lw: 2.6 });
    for (const d in DIRS) {
      const ang = DIRS[d], lit = dir === d, sz = a * 0.62;
      c.save(); c.translate(x + Math.cos(ang) * R * 0.64, y + Math.sin(ang) * R * 0.64); c.rotate(ang);
      if (lit) D.glow(c, 0, 0, sz * 3, P.heroShot.rgb, 0.9);
      D.solid(c, (c) => D.rpoly(c, [sz * 0.85, 0, -sz * 0.6, -sz * 0.85, -sz * 0.6, sz * 0.85], sz * 0.2), lit ? P.gold : ARROW, { k: 1.4, h: 0.7, lw: 2 });
      c.restore();
    }
    c.beginPath(); c.arc(x, y, a * 0.45, 0, TAU); c.fillStyle = '#1b1a1f'; c.fill();
  }
  function drawAB(c, b, letter, sub, prs, primary) {
    base(c, b, prs, primary ? 0.18 : 0);
    D.label(c, letter, b.x, b.y + 1, b.r * 0.74, primary ? P.gold.l : P.cream.b);
    D.label(c, sub, b.x, b.y + b.r + 16, 12, P.cream.d);
  }
  const MENU_TEXT = {
    title: ['PROJECT: RANGER', '▲ ▼ choose  ·  A select  ·  or tap the top screen'],
    crew: ['SELECT CHARACTER', '◀ ▶ ▲ ▼ choose  ·  A deploy  ·  B back'],
    pause: ['PAUSED', '▲ ▼ choose  ·  A confirm  ·  B resume'],
    dead: ['K.I.A.', 'A try again  ·  B title'],
    win: ['EXTRACTION COMPLETE', 'A new run  ·  B title'],
  };
  function drawDeck(c, live, touch) {
    const B = L.deck, C = L.ctl, s = L.safe;
    // the bottom screen: a dark console plate with a faint grid, lit edge at the hinge
    c.fillStyle = '#0b0a0f'; c.fillRect(B.x - s.l, B.y, B.w + s.l + s.r, B.h + s.b);
    c.save(); c.beginPath(); c.rect(B.x - s.l, B.y, B.w + s.l + s.r, B.h + s.b); c.clip();
    c.strokeStyle = 'rgba(143,152,85,0.06)'; c.lineWidth = 1;
    for (let gx = B.x + 16; gx < B.x + B.w; gx += 32) { c.beginPath(); c.moveTo(gx, B.y); c.lineTo(gx, B.y + B.h + s.b); c.stroke(); }
    for (let gy = B.y + 16; gy < B.y + B.h + s.b; gy += 32) { c.beginPath(); c.moveTo(B.x - s.l, gy); c.lineTo(B.x + B.w + s.r, gy); c.stroke(); }
    c.restore();
    const g = c.createLinearGradient(0, B.y, 0, B.y + 18); g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(B.x - s.l, B.y, B.w + s.l + s.r, 18);
    c.fillStyle = 'rgba(143,152,85,0.35)'; c.fillRect(B.x - s.l, B.y, B.w + s.l + s.r, 1.5);
    if (live) { // the HUD is up top beside the game: this screen is just the controls
      if (touch) drawControls(c, 1); else drawPadDeck(c, B);
      return;
    }
    const [title, sub] = MENU_TEXT[G.mode] || MENU_TEXT.title;
    const box = touch ? C.hud : C.dash, mx = (box.x0 + box.x1) / 2, my = B.y + B.h * 0.42;
    c.save(); c.letterSpacing = '2px'; D.label(c, title, mx, my - 16, Math.min(24, (box.x1 - box.x0) / 14), title === 'K.I.A.' ? P.alarm.l : P.cream.l); c.restore();
    D.labelFit(c, touch ? sub : 'D-pad or stick choose  ·  A select  ·  B back', mx, my + 16, 13, P.gold.l, 'center', box.x1 - box.x0);
    if (G.mode === 'title' && UI.howto) D.label(c, 'A or B closes HOW TO PLAY', mx, my + 40, 12, P.cream.d);
    if (!touch) return;
    drawDpad(c, C.stick);
    drawAB(c, C.ab, 'A', G.mode === 'crew' ? 'DEPLOY' : 'OK', pressed('ab'), true);
    drawAB(c, C.bb, 'B', 'BACK', pressed('bb'), false);
    if (G.mode === 'crew') {
      const r = C.page, prs = pressed('page');
      D.solid(c, (c) => D.rr(c, r.x, r.y, r.w, r.h, 10), prs ? BTN_ON : BTN, { k: 2, h: 1, lw: 2.2 });
      c.save(); c.letterSpacing = '2px'; D.label(c, 'NEXT PAGE  ▸', r.x + r.w / 2, r.y + r.h / 2 + 0.5, 12, prs ? P.gold.l : P.cream.b); c.restore();
    }
  }

  function draw(dt) {
    const c = ctx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, L.w, L.h);
    if (L.mode === 'desktop' || !L.ctl) return;
    const live = isLive(), touch = useTouch();
    T.alpha = A.lerp(T.alpha, live && touch ? 1 : 0, Math.min(1, dt * 10));
    if (L.mode === 'stacked') drawDeck(c, live, touch);
    else if (T.alpha > 0.01) drawControls(c, T.alpha * 0.84);
    drawHudOut(c);
  }

  /* ============================================================ NOTICES (DOM) */
  // "controller recommended": a card on first launch (phone layouts), then a pill
  function openNote(auto) {
    const phone = L.mode === 'phone';
    note.innerHTML = `<div class="rg-card">${padIcon(58, '#ffd35a')}
      <h2>${phone ? 'CONTROLLER RECOMMENDED' : 'PLAY WITH A CONTROLLER'}</h2>
      <p>For the <span class="hi">best gameplay experience</span>, play PROJECT: RANGER with a controller${phone ? ', especially on a phone screen' : ''}.</p>
      <p class="dim">Pair an Xbox, PlayStation or MFi controller in Settings › Bluetooth, then press any button on it. The touch controls hide while you use it.</p>
      <p class="dim">Touch works too: drag on the left side to move, hold a direction on the right pad to shoot.</p>
      <button class="rg-btn" data-act="close">${auto ? 'PLAY WITH TOUCH' : 'GOT IT'}</button></div>`;
    note.style.display = 'grid'; T.noteOpen = true;
  }
  function closeNote() { note.style.display = 'none'; T.noteOpen = false; ss.set(NOTE, '1'); }
  function padJoined() {
    if (!T.noteOpen) return;
    note.innerHTML = `<div class="rg-card" style="border-color:#86a3a2">${padIcon(58, '#9fe8d6')}<h2 style="color:#9fe8d6">CONTROLLER CONNECTED</h2><p>You’re set. Touch controls stay hidden while you play with it.</p></div>`;
    setTimeout(closeNote, 1400);
  }
  note.addEventListener('click', (e) => { if (e.target.closest('[data-act="close"]') || e.target === note) closeNote(); });
  pill.addEventListener('click', () => openNote(false));

  function openSheet() {
    const opts = MODES.map((k) => `<button class="rg-opt ${L.pref === k ? 'on' : ''}" data-k="${k}"><b>${NAMES[k][0].toUpperCase()}${k === 'auto' ? ` · NOW ${NAMES[L.auto][0].toUpperCase()}` : ''}</b><span>${NAMES[k][1]}</span></button>`).join('');
    sheet.innerHTML = `<div class="rg-card" style="text-align:left"><h2 style="text-align:center">SCREEN LAYOUT</h2>${opts}<div style="text-align:center"><button class="rg-btn alt" data-k="close">DONE</button></div></div>`;
    sheet.style.display = 'grid';
  }
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) { if (e.target === sheet) sheet.style.display = 'none'; return; }
    if (b.dataset.k !== 'close') L.set(b.dataset.k);
    sheet.style.display = 'none';
  });
  layBtn.addEventListener('click', openSheet);
  camBtn.addEventListener('click', () => { if (GAME.Cam) GAME.Cam.cycle(); domKey = ''; });

  function syncDom() {
    const menu = (G.mode === 'title' && !UI.howto) || G.mode === 'pause' || G.mode === 'dead' || G.mode === 'win';
    const showPill = L.mode !== 'desktop' && (menu || (L.mode === 'stacked' && G.mode === 'crew'));
    const showLay = (G.mode === 'title' && !UI.howto) || G.mode === 'pause';
    const rot = L.mode === 'phone' && L.portrait;
    const pad = !!I.pad;
    const r = G.canvas ? G.canvas.getBoundingClientRect() : { left: 0, top: 0, width: L.w, right: L.w };
    const zoom = GAME.Cam ? GAME.Cam.zoom + (GAME.Cam.zoom === 'auto' ? ' · ' + GAME.Cam.level() : '') : '';
    const key = [showPill, showLay, rot, pad, L.mode, L.pref, G.mode === 'pause', Math.round(r.left), Math.round(r.top), Math.round(r.width), L.w, L.h, zoom].join('|');
    if (key === domKey) return; domKey = key;
    if (rot) autoPause();
    rotate.style.display = rot ? 'grid' : 'none';
    pill.className = 'rg rg-pill ok';
    pill.innerHTML = pad ? `${padIcon(20)}<span><b>CONTROLLER CONNECTED</b></span>` : `${padIcon(20)}<span>Controller supported · <b>tips</b></span>`;
    const top = L.mode === 'stacked' ? L.deck.y + 12 : Math.max(r.top, L.safe.t) + 8;
    pill.style.display = showPill ? 'flex' : 'none';
    // phones: top-right corner, clear of the logo and the menus; elsewhere centred
    if (L.mode === 'phone') { pill.style.left = 'auto'; pill.style.right = Math.max(8, L.safe.r + 4) + 'px'; pill.style.transform = 'none'; }
    else { pill.style.right = 'auto'; pill.style.transform = ''; pill.style.left = (L.mode === 'stacked' ? L.deck.x + L.deck.w / 2 : r.left + r.width / 2) + 'px'; }
    pill.style.top = top + 'px';
    layBtn.style.display = showLay ? 'flex' : 'none';
    // title: top-left of the game; pause: bottom-left (the HUD is up top); Duo: top-right of the bottom screen
    layBtn.style.top = (L.mode !== 'stacked' && G.mode === 'pause' ? Math.min(r.top + r.height, L.h - L.safe.b) - 40 : top) + 'px';
    if (L.mode === 'stacked') { layBtn.style.left = 'auto'; layBtn.style.right = Math.max(8, L.w - (L.deck.x + L.deck.w) + 12) + 'px'; }
    else { layBtn.style.right = 'auto'; layBtn.style.left = Math.max(8, r.left + 8, L.safe.l + 4) + 'px'; }
    // CAMERA (zoom) on the pause screen, beside LAYOUT
    const showCam = G.mode === 'pause' && !!GAME.Cam;
    camBtn.style.display = showCam ? 'flex' : 'none';
    camBtn.innerHTML = `<span>🔍&nbsp; CAMERA: <b>${zoom.toUpperCase()}</b></span>`;
    camBtn.style.top = layBtn.style.top;
    if (L.mode === 'stacked') { camBtn.style.left = 'auto'; camBtn.style.right = (parseFloat(layBtn.style.right) + 128) + 'px'; }
    else { camBtn.style.right = 'auto'; camBtn.style.left = (parseFloat(layBtn.style.left) + 124) + 'px'; }
  }

  /* ============================================================ LOOP */
  let lastMs = performance.now();
  function frame(ms) {
    const dt = Math.min(0.05, Math.max(0, (ms - lastMs) / 1000)); lastMs = ms;
    requestAnimationFrame(frame);
    if (T.rep && G.t >= T.rep.next) { I.pressed.add(T.rep.key); T.rep.next = G.t + 0.11; }
    // (no first-launch controller card here: this version is built for touch)
    try { draw(dt); syncDom(); } catch (e) { console.error(e); }
  }
  relayout();
  requestAnimationFrame(frame);
})();
