/* =====================================================================
   SANDBOX — one playable room to feel the art in motion.
   WASD move · Arrows shoot · E grenade · Space active item
   1-4 theme · R new wave · H hurt · K die · J jetpack · F full-heal
   This is an art test-bed, not the game: tiny AI, simple collisions.
   ===================================================================== */
(function () {
  const BASE = 'src/';
  function load() {
    const s = document.createElement('script');
    s.src = BASE + 'manifest.js';
    s.onload = () => { let i = 0; const next = () => { if (i >= ART_SCRIPTS.length) return start(); const e = document.createElement('script'); e.src = BASE + ART_SCRIPTS[i++]; e.onload = next; e.onerror = next; document.head.appendChild(e); }; next(); };
    document.head.appendChild(s);
  }

  let ART, P, D, A;
  const W = 960, H = 576, T = 64;
  let FLOOR = { x0: T, y0: T, x1: W - T, y1: H - T }; // replaced by ART.ROOMS.FLOOR when present
  const MAP = [{ x: 1, y: 1, state: 'current' }, { x: 0, y: 1, state: 'visited', icon: 'boss' }, { x: 2, y: 1, state: 'unvisited', icon: 'treasure' }, { x: 1, y: 0, state: 'visited' }, { x: 1, y: 2, state: 'unvisited' }, { x: 1, y: 3, state: 'unvisited', icon: 'shop' }, { x: 2, y: 0, state: 'unvisited', icon: 'secret' }];
  const DIRV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  const find = (...res) => { for (const r of res) { const a = ART.assets.find((x) => (r instanceof RegExp ? r.test(x.id) : x.id === r)); if (a) return a; } return null; };
  const hasState = (a, s) => a && a.states && a.states[s];

  /* ------------------------------------------------------------- state */
  const G = {
    t: 0, theme: 'hangar', themes: ['hangar', 'mines', 'reactor', 'hive'],
    keys: new Set(), shake: 0, hitstop: 0,
    hero: null, shots: [], foes: [], fx: [], decals: [], props: [], banner: null, cleared: false,
    hp: 3, maxHp: 3, shields: 1, credits: 7, grenades: 3, keys_: 1, charge: 3,
  };

  function newHero() {
    return { x: W / 2, y: H / 2 + 60, vx: 0, vy: 0, body: 'down', aim: null, fireCd: 0, state: 'idle', st: 0, hurtT: 0, inv: 0, dead: false, fly: false, lock: null, lockT: 0 };
  }

  function spawnWave() {
    G.foes = []; G.shots = []; G.cleared = false;
    const pool = ART.assets.filter((a) => a.cat === 'enemies' && (hasState(a, 'move') || hasState(a, 'idle')));
    const pickN = Math.min(6, pool.length);
    for (let i = 0; i < pickN; i++) {
      const a = pool[(i * 3 + Math.floor(G.t * 7)) % pool.length];
      const ang = (i / pickN) * Math.PI * 2;
      G.foes.push(newFoe(a, W / 2 + Math.cos(ang) * 300, H / 2 + 20 + Math.sin(ang) * 150));
    }
    // obstacles (tile coords on the 13x7 floor)
    G.props = [];
    const at = (tx, ty) => (ART.ROOMS ? ART.ROOMS.tile(tx, ty) : [T + tx * T + 32, T + ty * T + 58]);
    const ob = (id, tx, ty, o = {}) => { const a = ART.byId[id]; if (!a) return; const [x, y] = at(tx, ty); G.props.push(Object.assign({ a, x, y, r: 26, hp: 3, st: Object.keys(a.states)[0], variant: 0 }, o)); };
    ob('obstacle.supply_crate', 1, 1); ob('obstacle.supply_crate', 11, 1, { variant: 1 });
    ob('obstacle.metal_block', 1, 5, { hp: 1e9 }); ob('obstacle.barrel', 11, 5, { variant: 1 });
    ob('obstacle.egg_cluster', 3, 5, { hp: 4, egg: true }); ob('obstacle.explosive_canister', 9, 5, { hp: 1, boomer: true });
    ob('obstacle.plasma_vent', 9, 1, { st: 'lit', hp: 2, vent: true, r: 22 });
    const items = ART.assets.filter((a) => a.cat === 'items' && a.id.startsWith('item.'));
    ob('prop.item_pedestal', 6, 1, { pedestal: true, r: 20, hp: 1e9, item: items.length ? items[Math.floor(Math.random() * items.length)] : null });
    spawnFx(/^fx\..*(spawn|portal)/, W / 2, H / 2);
  }

  function newFoe(a, x, y) {
    const fly = /buzz|sting|spit|volatile|wisp|sac|brood/.test(a.id);
    return { a, x, y, vx: 0, vy: 0, hp: 4 + (a.box[3] - a.box[1] > 60 ? 4 : 0), fly, state: hasState(a, 'move') ? 'move' : 'idle', st: Math.random() * 2, dir: 'down', hurtT: 0, dead: false, deadT: 0, atkCd: 1.5 + Math.random() * 2, seed: Math.random() * 1000 };
  }

  /* ---------------------------------------------------------------- fx */
  function spawnFx(re, x, y, o = {}) {
    const a = re instanceof RegExp ? find(re) : re;
    if (!a) return;
    const st = o.state && a.states[o.state] ? o.state : Object.keys(a.states)[0];
    G.fx.push({ a, x, y, st, t: 0, dur: a.states[st].dur * (a.states[st].loop ? (o.loops || 1) : 1), rot: o.rot || 0, scale: o.scale || 1, variant: o.variant || 0 });
  }
  function decal(re, x, y, variant) {
    const a = find(re); if (!a) return;
    const sts = Object.keys(a.states).filter((k) => k !== 'splash');
    G.decals.push({ a, x, y, variant, st: sts[variant % sts.length] || sts[0], t: 0 });
    if (G.decals.length > 60) G.decals.shift();
  }

  /* ------------------------------------------------------------ update */
  function update(dt) {
    G.t += dt;
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    const h = G.hero;
    const k = G.keys;
    h.st += dt; h.inv = Math.max(0, h.inv - dt); h.fireCd -= dt; h.lockT -= dt;

    // ---- hero movement (slidey, like the genre)
    let mx = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0), my = (k.has('s') ? 1 : 0) - (k.has('w') ? 1 : 0);
    if (h.dead || h.lockT > 0) { mx = my = 0; }
    const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const ACC = 1900, MAX = 235, FR = 9;
    h.vx += mx * ACC * dt; h.vy += my * ACC * dt;
    const sp = Math.hypot(h.vx, h.vy); if (sp > MAX) { h.vx *= MAX / sp; h.vy *= MAX / sp; }
    if (!mx) h.vx -= h.vx * Math.min(1, FR * dt); if (!my) h.vy -= h.vy * Math.min(1, FR * dt);
    h.x += h.vx * dt; h.y += h.vy * dt;
    h.x = A.clamp(h.x, FLOOR.x0 + 20, FLOOR.x1 - 20); h.y = A.clamp(h.y, FLOOR.y0 + 18, FLOOR.y1 - 6);
    collideProps(h, 15);
    const moving = Math.hypot(h.vx, h.vy) > 30 && (mx || my);
    if (mx || my) h.body = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up');

    // ---- aim + fire
    let aim = k.has('arrowup') ? 'up' : k.has('arrowdown') ? 'down' : k.has('arrowleft') ? 'left' : k.has('arrowright') ? 'right' : null;
    if (h.dead || h.lockT > 0) aim = null;
    h.aim = aim;
    if (aim && h.fireCd <= 0) {
      h.fireCd = 0.34;
      const v = DIRV[aim];
      const mz = muzzle(h, aim);
      G.shots.push({ x: mz[0], y: mz[1], vx: v[0] * 430 + h.vx * 0.35, vy: v[1] * 430 + h.vy * 0.35, life: 0.9, z: aim === 'up' ? 22 : 18, hero: true });
      h.shootT0 = G.t;
    }

    // ---- hero state machine
    let want;
    if (h.dead) want = 'death';
    else if (h.lock && h.lockT > 0) want = h.lock;
    else if (h.hurtT > 0) { h.hurtT -= dt; want = 'hurt'; }
    else if (h.fly) want = 'fly';
    else if (moving && aim) want = 'walk_shoot';
    else if (aim) want = 'shoot';
    else if (moving) want = 'walk';
    else want = G.hp <= 0.5 && G.shields <= 0 ? 'low_hp' : 'idle';
    if (want !== h.state) { if (!((want === 'shoot' || want === 'walk_shoot') && (h.state === 'shoot' || h.state === 'walk_shoot'))) h.st = 0; h.state = want; }

    // ---- shots
    for (const s of G.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.hero) {
        for (const f of G.foes) if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y - (f.fly ? 26 : 14)) < 22) { hitFoe(f, s); s.life = 0; break; }
        for (const p of G.props) if (!p.broken && !p.pedestal && Math.hypot(p.x - s.x, p.y - 16 - s.y) < p.r) { s.life = 0; hitProp(p); }
      } else if (!h.dead && h.inv <= 0 && Math.hypot(h.x - s.x, h.y - 18 - s.y) < 16) { s.life = 0; hurtHero(); }
      if (s.x < FLOOR.x0 - 10 || s.x > FLOOR.x1 + 10 || s.y < FLOOR.y0 - 30 || s.y > FLOOR.y1 + 10) s.life = 0;
      if (s.life <= 0 && !s.done) { s.done = true; spawnFx(s.hero ? /^fx\..*(hero).*(impact|splash)|^fx\..*impact.*hero/ : /^fx\..*(enemy).*(impact|splash)|^fx\..*impact.*enemy/, s.x, s.y - 4); }
    }
    G.shots = G.shots.filter((s) => s.life > 0);

    // ---- enemies
    for (const f of G.foes) {
      f.st += dt;
      if (f.dead) { f.deadT += dt; continue; }
      if (f.hurtT > 0) f.hurtT -= dt;
      const dx = h.x - f.x, dy = h.y - f.y, dist = Math.hypot(dx, dy) || 1;
      const spd = f.fly ? 70 : /skitter|larva|leaper/.test(f.a.id) ? 110 : 55;
      let tx = dx / dist, ty = dy / dist;
      if (f.fly) { tx += Math.sin(G.t * 3 + f.seed) * 0.9; ty += Math.cos(G.t * 2.3 + f.seed) * 0.9; }
      f.vx += (tx * spd - f.vx) * Math.min(1, 3 * dt); f.vy += (ty * spd - f.vy) * Math.min(1, 3 * dt);
      if (/polyp|shell|burrow/.test(f.a.id)) { f.vx = f.vy = 0; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.x = A.clamp(f.x, FLOOR.x0 + 16, FLOOR.x1 - 16); f.y = A.clamp(f.y, FLOOR.y0 + 10, FLOOR.y1 - 4);
      if (!f.fly) collideProps(f, 14);
      f.dir = Math.abs(f.vx) > Math.abs(f.vy) ? (f.vx > 0 ? 'right' : 'left') : (f.vy > 0 ? 'down' : 'up');
      f.atkCd -= dt;
      if (f.atkCd <= 0 && hasState(f.a, 'attack')) {
        f.atkCd = 2.2 + A.hash(f.seed + G.t) * 1.6; f.state = 'attack'; f.st = 0;
        const delay = f.a.states.attack.dur * 0.5;
        setTimeout(() => { if (f.dead) return; const n = /gloop/.test(f.a.id) ? 4 : 1; for (let i = 0; i < n; i++) { const ang = n > 1 ? (i / n) * Math.PI * 2 : Math.atan2(h.y - 18 - (f.y - 20), h.x - f.x); G.shots.push({ x: f.x, y: f.y - (f.fly ? 30 : 18), vx: Math.cos(ang) * 210, vy: Math.sin(ang) * 210, life: 1.6, hero: false }); } }, delay * 1000);
      }
      if (f.state === 'attack' && f.st > f.a.states.attack.dur) { f.state = hasState(f.a, 'move') ? 'move' : 'idle'; f.st = 0; }
      if (f.state === 'hurt' && f.hurtT <= 0) { f.state = hasState(f.a, 'move') ? 'move' : 'idle'; }
      if (!h.dead && h.inv <= 0 && dist < 26) hurtHero();
    }
    for (const p of G.props) if (p.vent && !p.broken && !h.dead && h.inv <= 0 && Math.hypot(h.x - p.x, h.y - p.y) < 30) hurtHero();
    {
    }
    G.foes = G.foes.filter((f) => !(f.dead && f.deadT > (f.a.states.death ? f.a.states.death.dur + 0.1 : 0.4)));
    if (!G.cleared && G.foes.every((f) => f.dead) && G.t > 1) { G.cleared = true; G.clearAt = G.t; G.charge = Math.min(6, G.charge + 2); spawnFx(/^fx\..*(clear)/, W / 2, H / 2); G.shake = 0.3; }

    // ---- pedestal pickup
    for (const p of G.props) if (p.pedestal && p.item && !h.dead && Math.hypot(h.x - p.x, h.y - p.y) < 30) {
      h.lock = 'pickup'; h.lockT = 1.6; h.state = 'pickup'; h.st = 0; h.pickItem = p.item.id; h.vx = h.vy = 0;
      G.banner = { title: p.item.name, sub: p.item.effect || p.item.role || '', t: 0 };
      p.item = null;
    }

    // ---- fx
    for (const f of G.fx) f.t += dt;
    G.fx = G.fx.filter((f) => f.t < f.dur);
    for (const p of G.props) if (p.boom != null) { p.boom -= dt; if (p.boom <= 0) { p.boom = null; p.st = p.a.states.explode ? 'explode' : p.st; p.breakAt = G.t; p.after = p.a.states.remains ? 'remains' : null; explode(p.x, p.y - 10); } }
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 3.2) G.banner = null; }
    G.shake = Math.max(0, G.shake - dt);
    for (const g of G.nades || []) { g.t += dt; if (g.t > 1.4 && !g.done) { g.done = true; explode(g.x, g.y); } }
    G.nades = (G.nades || []).filter((g) => !g.done);
  }

  function muzzle(h, aim) {
    const off = { right: [36, -24], left: [-36, -24], down: [12, -4], up: [22, -62] }[aim];
    return [h.x + off[0], h.y + off[1]];
  }
  function collideProps(e, r) {
    for (const p of G.props) {
      if (p.broken) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), m = r + p.r;
      if (d < m && d > 0.01) { e.x = p.x + (dx / d) * m; e.y = p.y + (dy / d) * m; }
    }
  }
  function hitFoe(f, s) {
    f.hp -= 1; f.hurtT = 0.18; f.flash = 1;
    f.vx += s.vx * 0.25; f.vy += s.vy * 0.25;
    if (hasState(f.a, 'hurt') && f.state !== 'attack') { f.state = 'hurt'; f.st = 0; }
    if (f.hp <= 0) {
      f.dead = true; f.deadT = 0; f.state = hasState(f.a, 'death') ? 'death' : f.state; f.st = 0;
      G.hitstop = 0.045; G.shake = Math.max(G.shake, 0.12);
      decal(/^fx\..*(splat|goo)/, f.x, f.y, Math.floor(A.hash(f.seed) * 3));
      if (/volatile/.test(f.a.id)) explode(f.x, f.y);
    }
  }
  function hurtHero() {
    const h = G.hero;
    if (G.shields > 0) G.shields = Math.max(0, G.shields - 0.5); else G.hp = Math.max(0, G.hp - 0.5);
    h.inv = 1.0; h.hurtT = 0.6; h.st = 0; G.shake = 0.22; G.hitstop = 0.06;
    if (G.hp <= 0) { h.dead = true; h.st = 0; G.shake = 0.4; }
  }
  function hitProp(p) {
    p.hp--; p.hitAt = G.t;
    if (p.egg) p.variant = A.clamp(4 - p.hp, 0, 3);
    if (p.hp <= 0) breakProp(p);
  }
  function breakProp(p) {
    if (p.broken || p.hp > 1e8) return;
    p.broken = true; p.breakAt = G.t;
    if (p.boomer) { p.st = p.a.states.armed ? 'armed' : p.st; p.boom = 0.5; return; }
    if (p.vent) { p.st = p.a.states.out ? 'out' : p.st; p.keep = true; return; }
    if (p.egg && p.a.states.burst) { p.st = 'burst'; p.after = p.a.states.broken ? 'broken' : null; return; }
    if (p.a.states.break) { p.st = 'break'; p.after = p.a.states.broken ? 'broken' : null; }
    else spawnFx(/^fx\.(poof|smoke)/, p.x, p.y - 12);
  }
  function explode(x, y) {
    spawnFx(/^fx\..*explo/, x, y);
    decal(/^fx\..*scorch/, x, y, 0);
    G.shake = 0.42; G.hitstop = 0.05;
    for (const f of G.foes) if (!f.dead && Math.hypot(f.x - x, f.y - y) < 100) { f.hp = 0; hitFoe(f, { vx: 0, vy: 0 }); }
    for (const p of G.props) if (!p.broken && !p.pedestal && Math.hypot(p.x - x, p.y - y) < 90) breakProp(p);
    const h = G.hero; if (!h.dead && h.inv <= 0 && Math.hypot(h.x - x, h.y - y) < 80) hurtHero();
  }

  /* -------------------------------------------------------------- draw */
  function draw(c) {
    const sh = G.shake > 0 ? G.shake * 18 : 0;
    c.save();
    c.translate((A.hash(G.t * 60) - 0.5) * sh, (A.hash(G.t * 60 + 9) - 0.5) * sh);
    // room
    const R = ART.ROOMS;
    const ro = { t: G.t, seed: 3, doors: { top: 'normal', right: 'treasure', bottom: 'normal', left: 'boss' }, state: G.cleared ? 'open' : 'closed', doorP: G.cleared ? A.clamp((G.t - G.clearAt) / 0.9) : 0 };
    if (R && R.drawFloor) { try { R.drawFloor(c, G.theme, ro); R.drawWallsBack(c, G.theme, ro); } catch (e) { fallbackRoom(c); } }
    else fallbackRoom(c);
    // decals
    for (const d of G.decals) { try { ART.draw(c, d.a, ART.makeState(d.a, d.st, 99, { variant: d.variant }), d.x, d.y, 1); } catch (e) {} }

    // depth-sorted sprites
    const list = [];
    for (const p of G.props) {
      let st = p.st, t = G.t;
      if (p.breakAt != null && p.a.states[st] && !p.a.states[st].loop) { t = G.t - p.breakAt; if (t > p.a.states[st].dur && p.after) { p.st = st = p.after; p.after = null; } else if (t > p.a.states[st].dur && !p.after && !p.keep) continue; }
      if (p.broken && p.a.states[st] && p.a.states[st].loop && !p.keep && st !== 'broken' && st !== 'remains' && st !== 'armed') continue;
      const flat = st === 'broken' || st === 'remains';
      list.push({ y: flat ? -1e9 + p.y : p.y, f: () => {
        ART.draw(c, p.a, ART.makeState(p.a, st, t, { variant: p.variant, flash: p.hitAt && G.t - p.hitAt < 0.08 ? 0.7 : 0 }), p.x, p.y, 1);
        if (p.pedestal && p.item) ART.draw(c, p.item, ART.makeState(p.item, Object.keys(p.item.states)[0], G.t, {}), p.x, p.y + (ART.ROOMS ? ART.ROOMS.PEDESTAL_ITEM_Y : -60) + Math.sin(G.t * 2.4) * 2, 0.8);
      } });
    }
    for (const g of G.nades || []) list.push({ y: g.y, f: () => ART.HERO.grenade(c, g.x, g.y - 4, Math.floor(G.t * (g.t > 1 ? 18 : 8)) % 2 === 0) });
    for (const f of G.foes) list.push({ y: f.y, f: () => {
      const st = f.state; const s = ART.makeState(f.a, st, f.st, { dir: f.dir, fx: true, time: G.t + f.seed, flash: f.hurtT > 0 ? 0.85 : 0 });
      ART.draw(c, f.a, s, f.x, f.y, 1);
    } });
    const h = G.hero;
    list.push({ y: h.y, f: () => {
      const blink = h.inv > 0 && !h.dead && h.state !== 'hurt' && Math.floor(h.inv * 16) % 2 === 0;
      if (blink) c.globalAlpha = 0.45;
      const s = ART.makeState(ART.byId['hero.ranger'], h.state, h.st, { dir: h.body, aim: h.aim || undefined, skin: G.skin || 'ranger', time: G.t, item: h.pickItem, shotT: h.shootT0 != null ? G.t - h.shootT0 : undefined });
      if (h.state === 'shoot') s.dir = h.aim;
      ART.draw(c, 'hero.ranger', s, h.x, h.y, 1);
      c.globalAlpha = 1;
    } });
    list.sort((a, b) => a.y - b.y).forEach((e) => { try { e.f(); } catch (err) {} });

    // shots on top
    for (const s of G.shots) {
      D.shadow(c, s.x, s.y + (s.z || 14), 5, 2, 0.25);
      if (ART.FX && ART.FX.shot) { try { ART.FX.shot(c, s.x, s.y, Math.atan2(s.vy, s.vx), s.hero ? 'hero' : 'enemy', G.t); continue; } catch (e) {} }
      D.orb(c, s.x, s.y, s.hero ? 5 : 5.5, s.hero ? P.heroShot : P.enemyShot);
    }
    for (const f of G.fx) { try { ART.draw(c, f.a, ART.makeState(f.a, f.st, f.t, { variant: f.variant }), f.x, f.y, f.scale); } catch (e) {} }
    if (R && R.drawWallsFront) { try { R.drawWallsFront(c, G.theme, ro); R.drawLighting(c, G.theme, ro); } catch (e) {} }
    c.restore();

    drawHud(c);
  }

  function fallbackRoom(c) {
    const th = P.themes[G.theme];
    c.fillStyle = th.wall.d; c.fillRect(0, 0, W, H);
    c.fillStyle = th.floor.b; c.fillRect(T, T * 1.25, W - 2 * T, H - T * 2);
    c.strokeStyle = th.floor.d; c.lineWidth = 1.5;
    for (let x = T; x <= W - T; x += T) { c.beginPath(); c.moveTo(x, T * 1.25); c.lineTo(x, H - T * 0.75); c.stroke(); }
    for (let y = T * 1.25; y <= H - T * 0.75; y += T) { c.beginPath(); c.moveTo(T, y); c.lineTo(W - T, y); c.stroke(); }
  }

  function drawHud(c) {
    const H_ = ART.HUD;
    if (H_) {
      try { H_.drawActive && H_.drawActive(c, 16, 12, G.charge, 6, G.t, 'item.reroll_matrix'); } catch (e) {}
      try { H_.drawHearts && H_.drawHearts(c, 92, 16, G.hp, G.maxHp, G.shields, G.t); } catch (e) {}
      try { H_.drawCounters && H_.drawCounters(c, 18, 86, { credits: G.credits, grenades: G.grenades, keys: G.keys_ }, G.t); } catch (e) {}
      try { H_.drawMinimap && H_.drawMinimap(c, W - 132, 14, MAP, G.t); } catch (e) {}
      if (G.banner) { try { H_.drawBanner && H_.drawBanner(c, W / 2, 140, G.banner.title, G.banner.sub, A.clamp(G.banner.t / 3.2)); } catch (e) {} }
    } else {
      D.label(c, `HP ${G.hp}/${G.maxHp}  SH ${G.shields}  ¢${G.credits}  GR ${G.grenades}  KC ${G.keys_}`, 20, 22, 13, P.cream.b, 'left');
      if (G.banner) { D.label(c, G.banner.title.toUpperCase(), W / 2, 120, 26, P.cream.l); D.label(c, G.banner.sub, W / 2, 150, 14, P.cream.d); }
    }
    D.label(c, P.themes[G.theme].name.toUpperCase(), W - 20, H - 16, 11, P.cream.d, 'right');
  }

  /* --------------------------------------------------------------- run */
  function start() {
    ART = window.ART; P = ART.P; D = ART.D; A = ART.A;
    if (ART.ROOMS && ART.ROOMS.FLOOR) FLOOR = ART.ROOMS.FLOOR;
    const cv = document.getElementById('game');
    const c = cv.getContext('2d');
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    function resize() {
      const s = Math.min(window.innerWidth / W, (window.innerHeight - 46) / H);
      cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px';
      cv.width = Math.round(W * s * DPR); cv.height = Math.round(H * s * DPR);
      G.scale = s * DPR;
    }
    window.addEventListener('resize', resize); resize();
    G.hero = newHero(); spawnWave();
    window.SANDBOX = G; // debug handle
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k.startsWith('arrow') || k === ' ') e.preventDefault();
      if (G.keys.has(k)) return;
      G.keys.add(k);
      const h = G.hero;
      if ('1234'.includes(k)) { G.theme = G.themes[+k - 1]; }
      if (k === 'r') { G.hero = newHero(); G.hp = G.maxHp; G.shields = 1; G.decals = []; spawnWave(); }
      if (k === 'h' && !h.dead) hurtHero();
      if (k === 'k' && !h.dead) { G.hp = 0; G.shields = 0; h.dead = true; h.st = 0; G.shake = 0.4; }
      if (k === 'f') { G.hp = G.maxHp; G.shields = 1; if (h.dead) { G.hero = newHero(); G.hero.lock = 'teleport_in'; G.hero.lockT = 0.9; } }
      if (k === 'j') h.fly = !h.fly;
      if (k === 'e' && !h.dead && G.grenades > 0) { G.grenades--; h.lock = 'place_bomb'; h.lockT = 0.5; h.st = 0; (G.nades = G.nades || []).push({ x: h.x + 14, y: h.y + 2, t: 0 }); }
      if (k === ' ' && !h.dead && h.lockT <= 0 && G.charge >= 3) { G.charge -= 3; h.lock = 'use_item'; h.lockT = 0.9; h.st = 0; setTimeout(() => { G.shake = 0.2; for (const f of G.foes) if (!f.dead) hitFoe(f, { vx: 0, vy: 0 }); }, 350); }
    });
    window.addEventListener('keyup', (e) => G.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => G.keys.clear());
    let last = performance.now();
    function frame(ms) {
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      update(dt);
      c.setTransform(G.scale, 0, 0, G.scale, 0, 0);
      c.clearRect(0, 0, W, H);
      draw(c);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('DOMContentLoaded', load);
})();
