/* =====================================================================
   ART BIBLE — gallery app. Loads every art module, renders each asset
   live, and exports sprite sheets (PNG + JSON) at any resolution.
   ===================================================================== */
(function () {
  const BASE = 'src/';
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ------------------------------------------------------------ boot */
  function load() {
    const s = document.createElement('script');
    s.src = BASE + 'manifest.js';
    s.onload = () => {
      let i = 0;
      const next = () => {
        if (i >= window.ART_SCRIPTS.length) return init();
        const e = document.createElement('script');
        e.src = BASE + window.ART_SCRIPTS[i++];
        e.onload = next; e.onerror = next;
        document.head.appendChild(e);
      };
      next();
    };
    document.head.appendChild(s);
  }

  /* ----------------------------------------------------------- config */
  const CAT = {
    hero: { cw: 270, h: 230, scale: 2.2, blurb: 'The player. Every state is drawn live from one rig, so recolors and new animations stay consistent.' },
    enemies: { cw: 230, h: 200, scale: 2, blurb: 'The hive. Shared flesh, chitin and acid ramps so every alien reads as one ecosystem.' },
    bosses: { cw: 420, h: 340, scale: 1.3, blurb: 'Floor guardians. Each one has a readable telegraph for every attack.' },
    items: { cw: 158, h: 150, scale: 1.6, blurb: 'Upgrades shown on pedestals. Silhouette first, so each one reads at game size.' },
    pickups: { cw: 168, h: 150, scale: 3.4, blurb: 'Drops and chests: health, shields, credits, grenades, keycards, consumables.' },
    rooms: { cw: 210, h: 190, scale: 1.4, blurb: 'Tiles, doors, obstacles, traps and props for four themed floors.' },
    fx: { cw: 220, h: 190, scale: 2, blurb: 'Shots, impacts, explosions and status effects. Gold is ours, magenta is theirs, acid is alien.' },
    hud: { cw: 300, h: 180, scale: 2.2, blurb: 'Health, consumables, charge, minimap, boss bar, banners.' },
  };
  const G = {
    cat: 'style', bg: 'grid', speed: 1, fx: true, skin: 'ranger', q: '', mode: 'true',
    cards: [], sel: null, now: 0,
  };
  const BG = {
    grid: { fill: '#2f2c35', line: 'rgba(255,255,255,0.055)' },
    dark: { fill: '#16151b', line: 'rgba(255,255,255,0.04)' },
    light: { fill: '#cfc7b6', line: 'rgba(0,0,0,0.06)' },
    floor: { fill: '#2f2c35', line: null },
  };
  const ARROWS = { down: '↓', right: '→', up: '↑', left: '←' };

  /* ------------------------------------------------------------ init */
  function init() {
    const app = $('#app');
    app.innerHTML = '';
    app.className = 'app';
    // sidebar
    const side = el('aside', 'side');
    side.appendChild(el('div', 'brand', `<div class="tag">Art Bible · v0.1</div><h1>PROJECT:<br>RANGER</h1><p>Room-by-room twin-stick roguelike. Space marine vs. the hive.</p><a href="game.html" style="display:inline-block;margin-top:12px;padding:7px 12px;border-radius:9px;background:#2c2614;border:1px solid #5b4a1c;color:#ffd35a;font-weight:800;text-decoration:none">▶ Play the game</a>`));
    const nav = el('nav', 'nav');
    const cats = [{ id: 'style', name: 'Style Guide' }].concat(ART.CATS.filter((c) => c.id !== 'style'));
    cats.forEach((c) => {
      const n = c.id === 'style' ? '' : ART.assets.filter((a) => a.cat === c.id).length + ART.scenes.filter((s) => s.cat === c.id).length;
      const b = el('button', '', `<span class="ico"></span><span>${c.name}</span><span class="n">${n}</span>`);
      b.dataset.cat = c.id;
      b.onclick = () => setCat(c.id);
      const ic = b.querySelector('.ico'); const cv = navIcon(c.id); if (cv) ic.appendChild(cv);
      nav.appendChild(b);
    });
    side.appendChild(nav);
    const total = ART.assets.length + ART.scenes.length;
    side.appendChild(el('div', 'foot', `<b>${total}</b> assets · all vector, drawn in code<br>Click any sprite to inspect + export.<br><kbd>Esc</kbd> close · <kbd>Space</kbd> play · <kbd>←↑→↓</kbd> facing`));
    app.appendChild(side);

    // main
    const main = el('main', 'main');
    const bar = el('div', 'bar');
    bar.innerHTML = `<span class="title" id="t"></span><span class="sub" id="st"></span>`;
    const search = el('input', 'search'); search.placeholder = 'Search assets…'; search.oninput = () => { G.q = search.value.toLowerCase(); build(); };
    bar.appendChild(search);
    bar.appendChild(segCtl('Floor', [['grid', 'Grid'], ['floor', 'Deck'], ['dark', 'Dark'], ['light', 'Light']], () => G.bg, (v) => { G.bg = v; bgCache.clear(); }));
    bar.appendChild(segCtl('Speed', [[0.25, '¼'], [0.5, '½'], [1, '1×']], () => G.speed, (v) => (G.speed = v)));
    bar.appendChild(segCtl('Scale', [['true', 'True'], ['fit', 'Fit']], () => G.mode, (v) => { G.mode = v; G.cards.forEach(relayout); bgCache.clear(); }));
    bar.appendChild(segCtl('FX', [[true, 'On'], [false, 'Off']], () => G.fx, (v) => (G.fx = v)));
    const skinCtl = segCtl('Skin', Object.keys(ART.P.skins).map((k) => [k, ART.P.skins[k].name]), () => G.skin, (v) => (G.skin = v));
    skinCtl.id = 'skinctl';
    bar.appendChild(skinCtl);
    main.appendChild(bar);
    const scroll = el('div', 'scroll'); scroll.id = 'scroll';
    main.appendChild(scroll);
    app.appendChild(main);

    buildInspector();
    io = new IntersectionObserver((ents) => ents.forEach((e) => (e.target._vis = e.isIntersecting)), { root: scroll, rootMargin: '200px' });

    const want = (location.hash || '').replace('#', '');
    setCat(cats.some((c) => c.id === want) ? want : 'style');
    requestAnimationFrame(loop);
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (h && h !== G.cat && cats.some((c) => c.id === h)) setCat(h); });
  }

  function segCtl(label, opts, get, set) {
    const w = el('div', 'ctl');
    w.appendChild(el('label', '', label));
    const s = el('div', 'seg');
    opts.forEach(([v, t]) => {
      const b = el('button', '', t);
      b.onclick = () => { set(v); [...s.children].forEach((x) => x.classList.toggle('on', x === b)); };
      if (get() === v) b.classList.add('on');
      s.appendChild(b);
    });
    w.appendChild(s);
    return w;
  }

  function navIcon(cat) {
    const cv = document.createElement('canvas'); cv.width = 44; cv.height = 44;
    const c = cv.getContext('2d');
    const pick = { hero: 'hero.faces', enemies: null, bosses: null, items: 'item.overclock', pickups: null, rooms: null, fx: null, hud: null }[cat];
    let a = pick && ART.byId[pick];
    if (!a) a = ART.assets.find((x) => x.cat === cat);
    if (cat === 'style') {
      const cols = [ART.P.olive.b, ART.P.teal.b, ART.P.gold.b, ART.P.cream.b];
      cols.forEach((col, i) => { c.beginPath(); c.arc(14 + (i % 2) * 16, 14 + Math.floor(i / 2) * 16, 7, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = ART.P.ink; c.stroke(); });
      return cv;
    }
    if (!a) return null;
    const b = a.view || a.box; const bw = b[2] - b[0], bh = b[3] - b[1];
    const sc = Math.min(40 / bw, 40 / bh);
    try { ART.draw(c, a, ART.makeState(a, Object.keys(a.states)[0], 0.3, { fx: false }), 22 - (b[0] + bw / 2) * sc, 22 - (b[1] + bh / 2) * sc, sc); } catch (e) {}
    return cv;
  }

  /* ------------------------------------------------------- category */
  let io;
  function setCat(cat) {
    G.cat = cat;
    location.hash = cat;
    document.querySelectorAll('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.cat === cat));
    $('#skinctl').style.display = cat === 'hero' || cat === 'style' ? '' : 'none';
    build();
    $('#scroll').scrollTop = 0;
  }

  function groupOf(a) {
    if (a.group) return a.group;
    const parts = a.id.split('.');
    if (parts[0] === 'tile') { const th = ART.P.themes[parts[1]]; return 'Tiles · ' + (th ? th.name : parts[1]); }
    if (a.cat === 'items') return a.kind === 'active' ? 'Active items' : a.kind === 'familiar' || parts[0] === 'familiar' ? 'Familiars' : 'Passive upgrades';
    const map = { door: 'Doors', obstacle: 'Obstacles', trap: 'Traps', prop: 'Props', hero: 'Hero', enemy: 'Enemies', boss: 'Bosses', pickup: 'Pickups', fx: 'Effects', hud: 'HUD' };
    return map[parts[0]] || parts[0];
  }

  function build() {
    const sc = $('#scroll');
    G.cards.forEach((c) => io.unobserve(c.cv));
    G.cards = [];
    G.style = null;
    sc.innerHTML = '';
    const catName = (ART.CATS.find((c) => c.id === G.cat) || {}).name || 'Style Guide';
    $('#t').textContent = catName;
    if (G.cat === 'style') { $('#st').textContent = 'The rules every asset follows.'; return buildStyle(sc); }
    $('#st').textContent = (CAT[G.cat] || {}).blurb || '';
    const cfg = CAT[G.cat];
    const match = (a) => !G.q || (a.name + ' ' + a.id + ' ' + (a.role || '') + ' ' + (a.effect || '')).toLowerCase().includes(G.q);
    const list = ART.assets.filter((a) => a.cat === G.cat && match(a));
    const scenes = ART.scenes.filter((s) => s.cat === G.cat && match(s));
    if (!list.length && !scenes.length) { sc.appendChild(el('div', 'empty', G.q ? 'Nothing matches that search.' : 'This module is still being drawn. Reload in a bit.')); return; }

    if (scenes.length) {
      sc.appendChild(sectionH('Composed rooms', scenes.length));
      const g = el('div', 'grid'); g.style.setProperty('--cw', '520px');
      scenes.forEach((s) => g.appendChild(sceneCard(s)));
      sc.appendChild(g);
    }
    const groups = new Map();
    list.forEach((a) => { const k = groupOf(a); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a); });
    for (const [k, arr] of groups) {
      if (groups.size > 1 || scenes.length) sc.appendChild(sectionH(k, arr.length));
      const g = el('div', 'grid'); g.style.setProperty('--cw', (cfg.cw) + 'px');
      if (G.cat === 'hero') { const ref = refCard(); g.appendChild(ref); }
      arr.forEach((a) => g.appendChild(card(a, cfg)));
      sc.appendChild(g);
    }
  }
  function sectionH(t, n) { return el('div', 'section-h', `<h2>${t}</h2><span>${n}</span>`); }

  function refCard() {
    const d = el('div', 'card');
    d.innerHTML = `<div class="stage" style="background:#fff;display:grid;place-items:center;height:${CAT.hero.h}px"><img src="reference/hero-reference.webp" style="max-height:${CAT.hero.h - 16}px;max-width:100%"></div>
      <div class="meta"><span class="name">Reference</span><span class="id">reference/hero-reference.webp</span></div>
      <div class="role">The source design. Palette sampled directly from it.</div><div class="chips"></div>`;
    return d;
  }

  /* ----------------------------------------------------------- cards */
  function card(a, cfg) {
    const d = el('div', 'card');
    const stage = el('div', 'stage');
    const cv = el('canvas', 'cv');
    stage.appendChild(cv);
    const states = Object.keys(a.states);
    const first = a.defaultState && a.states[a.defaultState] ? a.defaultState : states[0];
    const C = { a, d, cv, state: first, dir: 'down', aim: null, variant: 0, t0: performance.now() / 1000, cfg };
    if (a.kind) stage.appendChild(el('span', 'badge', a.kind));
    const dirs = el('div', 'dirs'); stage.appendChild(dirs); C.dirsEl = dirs;
    d.appendChild(stage);
    d.appendChild(el('div', 'meta', `<span class="name">${a.name}</span><span class="id">${a.id}</span>`));
    d.appendChild(el('div', 'role', (a.effect ? `<b style="color:var(--gold2);font-weight:600">${a.effect}.</b> ` : '') + (a.role || '')));
    const chips = el('div', 'chips');
    if (states.length > 1 || a.states[first].dirs) states.forEach((sn) => {
      const st = a.states[sn];
      const ch = el('button', 'chip' + (st.loop ? '' : ' once') + (sn === C.state ? ' on' : ''), sn.replace(/_/g, ' '));
      ch.onclick = () => { C.state = sn; C.t0 = performance.now() / 1000; [...chips.children].forEach((x) => x.classList.toggle('on', x === ch)); relayout(C); renderDirs(C); };
      chips.appendChild(ch);
    });
    d.appendChild(chips);
    const nv = a.variants || (a.variantNames ? a.variantNames.length : 0);
    if (nv > 1) {
      const vc = el('div', 'chips'); vc.style.paddingTop = '0';
      for (let v = 0; v < nv; v++) {
        const ch = el('button', 'chip' + (v === 0 ? ' on' : ''), (a.variantNames && a.variantNames[v]) || 'v' + v);
        ch.onclick = () => { C.variant = v; [...vc.children].forEach((x) => x.classList.toggle('on', x === ch)); };
        vc.appendChild(ch);
      }
      d.appendChild(vc);
    }
    stage.onclick = (e) => { if (e.target.closest('.dirs')) return; openInspector(C); };
    relayout(C);
    renderDirs(C);
    G.cards.push(C);
    io.observe(cv);
    return d;
  }
  function renderDirs(C) {
    const st = C.a.states[C.state];
    C.dirsEl.innerHTML = '';
    if (!st.dirs) return;
    (st.dirList || ART.DIRS).forEach((dd) => {
      const b = el('button', dd === C.dir ? 'on' : '', ARROWS[dd]);
      b.title = dd;
      b.onclick = (e) => { e.stopPropagation(); C.dir = dd; renderDirs(C); };
      C.dirsEl.appendChild(b);
    });
  }
  function relayout(C) {
    const W = C.cfg.cw, H = C.cfg.h;
    C.W = W; C.H = H;
    const st = C.a.states[C.state];
    const b = st.box || C.a.view || C.a.box;
    const bw = b[2] - b[0], bh = b[3] - b[1];
    const fit = Math.min((W - 20) / bw, (H - 20) / bh);
    const sc = G.mode === 'fit' ? Math.min(fit, 5) : Math.min(C.cfg.scale, fit);
    C.sc = sc; C.ox = W / 2 - (b[0] + bw / 2) * sc; C.oy = H / 2 - (b[1] + bh / 2) * sc;
    C.cv.style.height = H + 'px';
  }

  function sceneCard(s) {
    const d = el('div', 'card scene');
    const stage = el('div', 'stage');
    const cv = el('canvas', 'cv');
    stage.appendChild(cv);
    d.appendChild(stage);
    d.appendChild(el('div', 'meta', `<span class="name">${s.name}</span><span class="id">${s.id}</span>`));
    d.appendChild(el('div', 'role', s.role || ''));
    d.appendChild(el('div', 'chips'));
    const C = { scene: s, d, cv, t0: performance.now() / 1000 };
    G.cards.push(C);
    io.observe(cv);
    return d;
  }

  /* ------------------------------------------------------- rendering */
  const bgCache = new Map();
  function stageBg(W, H, sc, ox, oy, mode) {
    const key = [W, H, sc.toFixed(3), ox.toFixed(1), oy.toFixed(1), mode, DPR].join('|');
    if (bgCache.has(key)) return bgCache.get(key);
    const cv = document.createElement('canvas'); cv.width = W * DPR; cv.height = H * DPR;
    const c = cv.getContext('2d'); c.scale(DPR, DPR);
    const B = BG[mode] || BG.grid;
    c.fillStyle = B.fill; c.fillRect(0, 0, W, H);
    const T = 64 * sc;
    const floorTile = mode === 'floor' && (ART.byId['tile.hangar.floor'] || ART.assets.find((a) => /^tile\.[a-z]+\.floor$/.test(a.id)));
    if (floorTile) {
      const x0 = ((ox % T) + T) % T - T, y0 = ((oy % T) + T) % T - T;
      for (let y = y0, j = 0; y < H; y += T, j++) for (let x = x0, i = 0; x < W; x += T, i++) {
        try { ART.draw(c, floorTile, ART.makeState(floorTile, Object.keys(floorTile.states)[0], 0, { variant: Math.floor(ART.A.hash(i * 31 + j * 17) * 4) }), x, y, sc); } catch (e) {}
      }
    } else if (B.line) {
      c.strokeStyle = B.line; c.lineWidth = 1;
      for (let x = ((ox % T) + T) % T; x < W; x += T) { c.beginPath(); c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, H); c.stroke(); }
      for (let y = ((oy % T) + T) % T; y < H; y += T) { c.beginPath(); c.moveTo(0, Math.round(y) + 0.5); c.lineTo(W, Math.round(y) + 0.5); c.stroke(); }
    }
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (bgCache.size > 300) bgCache.clear();
    bgCache.set(key, cv);
    return cv;
  }

  function timeFor(C, st, now) {
    let t = (now - C.t0) * G.speed;
    if (!st.loop) { const total = st.dur + 0.8; t = t % total; t = Math.min(t, st.dur); }
    return t;
  }

  function drawCard(C, now) {
    const cv = C.cv;
    if (C.scene) {
      const W = cv.clientWidth || 800; const H = Math.round(W * C.scene.h / C.scene.w);
      if (cv.width !== Math.round(W * DPR)) { cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.height = H + 'px'; }
      const c = cv.getContext('2d');
      c.setTransform(DPR * W / C.scene.w, 0, 0, DPR * W / C.scene.w, 0, 0);
      const t = (now - C.t0) * G.speed;
      try { C.scene.draw(c, { t, time: t, skin: G.skin, fx: G.fx }); } catch (e) { errText(c, e); }
      return;
    }
    const W = C.W, H = C.H;
    if (cv.width !== W * DPR) { cv.width = W * DPR; cv.height = H * DPR; }
    const c = cv.getContext('2d');
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.drawImage(stageBg(W, H, C.sc, C.ox, C.oy, G.bg), 0, 0, W, H);
    const st = C.a.states[C.state];
    const t = timeFor(C, st, now);
    const s = ART.makeState(C.a, C.state, t, { dir: C.dir, aim: C.aim || undefined, skin: G.skin, fx: G.fx, time: (now - C.t0) * G.speed, variant: C.variant });
    try { ART.draw(c, C.a, s, C.ox, C.oy, C.sc); } catch (e) { errText(c, e); }
  }
  function errText(c, e) { c.setTransform(DPR, 0, 0, DPR, 0, 0); c.fillStyle = '#ff5a5a'; c.font = '11px ui-monospace'; c.fillText(String(e.message).slice(0, 40), 8, 16); }

  function loop(ms) {
    const now = ms / 1000; G.now = now;
    for (const C of G.cards) if (C.cv._vis) drawCard(C, now);
    if (G.style) G.style.forEach((f) => f(now));
    if (I.open) drawInspector(now);
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------- inspector */
  const I = { open: false };
  function buildInspector() {
    const p = el('aside', 'insp'); p.id = 'insp';
    p.innerHTML = `
      <header><div><h3 id="i-name"></h3><div class="id" id="i-id"></div></div><button class="x" id="i-x" title="Close">✕</button></header>
      <div class="body">
        <div class="big"><canvas id="i-cv"></canvas><div class="dirs" id="i-dirs"></div></div>
        <div class="tl"><button id="i-play">❚❚</button><input type="range" id="i-scrub" min="0" max="1000" value="0"><span class="fr" id="i-fr"></span></div>
        <div class="row"><label>State</label><div class="chips" id="i-states"></div></div>
        <div class="row" id="i-aimrow"><label>Aim</label><div class="chips" id="i-aim"></div></div>
        <div class="row"><label>Zoom</label><input type="range" id="i-zoom" min="40" max="300" value="100"></div>
        <div class="row"><label>Variant</label><div class="chips" id="i-var"></div></div>
        <div class="strip"><canvas id="i-strip"></canvas></div>
        <div class="info" id="i-info"></div>
        <div class="row"><label>Export</label><select class="sel" id="i-xs"><option value="1">1× (game)</option><option value="2" selected>2×</option><option value="4">4×</option></select></div>
        <div class="btns">
          <button class="btn" id="i-x1">PNG sheet · this state</button>
          <button class="btn" id="i-x2">Atlas · all states + JSON</button>
          <button class="btn ghost" id="i-x3">Current frame</button>
        </div>
      </div>`;
    document.body.appendChild(p);
    $('#i-x').onclick = closeInspector;
    $('#i-play').onclick = () => { I.playing = !I.playing; if (I.playing) I.t0 = G.now - I.t / G.speed; $('#i-play').textContent = I.playing ? '❚❚' : '▶'; };
    $('#i-scrub').oninput = (e) => { I.playing = false; $('#i-play').textContent = '▶'; const st = I.a.states[I.state]; I.t = (+e.target.value / 1000) * st.dur; };
    $('#i-zoom').oninput = (e) => { I.zoom = +e.target.value / 100; };
    $('#i-x1').onclick = () => exportSheet(I.a, [I.a.states[I.state]], +$('#i-xs').value, `${I.a.id}_${I.state}`);
    $('#i-x2').onclick = () => exportSheet(I.a, Object.values(I.a.states), +$('#i-xs').value, `${I.a.id}_atlas`, true);
    $('#i-x3').onclick = () => exportFrame(+$('#i-xs').value);
  }
  function openInspector(C) {
    G.cards.forEach((x) => x.d && x.d.classList.toggle('sel', x === C));
    Object.assign(I, { open: true, C, a: C.a, state: C.state, dir: C.dir, aim: C.aim, variant: C.variant || 0, playing: true, t0: G.now, t: 0, zoom: 1 });
    $('#i-zoom').value = 100; $('#i-play').textContent = '❚❚';
    $('#insp').classList.add('open');
    $('#i-name').textContent = I.a.name; $('#i-id').textContent = I.a.id;
    renderInspectorControls();
  }
  function closeInspector() { I.open = false; $('#insp').classList.remove('open'); G.cards.forEach((x) => x.d && x.d.classList.remove('sel')); }
  function renderInspectorControls() {
    const a = I.a;
    const sts = $('#i-states'); sts.innerHTML = '';
    Object.keys(a.states).forEach((sn) => {
      const st = a.states[sn];
      const b = el('button', 'chip' + (st.loop ? '' : ' once') + (sn === I.state ? ' on' : ''), sn.replace(/_/g, ' '));
      b.onclick = () => { I.state = sn; I.t0 = G.now; I.t = 0; I.playing = true; $('#i-play').textContent = '❚❚'; renderInspectorControls(); };
      sts.appendChild(b);
    });
    const st = a.states[I.state];
    const dirs = $('#i-dirs'); dirs.innerHTML = '';
    if (st.dirs) (st.dirList || ART.DIRS).forEach((d) => { const b = el('button', d === I.dir ? 'on' : '', ARROWS[d]); b.onclick = () => { I.dir = d; renderInspectorControls(); }; dirs.appendChild(b); });
    const aimRow = $('#i-aimrow'); aimRow.style.display = st.aim ? '' : 'none';
    const aim = $('#i-aim'); aim.innerHTML = '';
    if (st.aim) ['auto'].concat(ART.DIRS).forEach((d) => { const b = el('button', 'chip' + ((I.aim || 'auto') === d ? ' on' : ''), d === 'auto' ? 'opposite' : ARROWS[d] + ' ' + d); b.onclick = () => { I.aim = d === 'auto' ? null : d; renderInspectorControls(); }; aim.appendChild(b); });
    const vr = $('#i-var'); vr.innerHTML = '';
    for (let v = 0; v < Math.max(2, a.variants || (a.variantNames ? a.variantNames.length : 6)); v++) { const b = el('button', 'chip' + (I.variant === v ? ' on' : ''), (a.variantNames && a.variantNames[v]) || String(v)); b.onclick = () => { I.variant = v; renderInspectorControls(); }; vr.appendChild(b); }
    const kv = (k, v) => `<span class="kv">${k} <b>${v}</b></span>`;
    const b = a.box;
    $('#i-info').innerHTML = `<p style="margin:0 0 10px">${a.effect ? '<b>' + a.effect + '.</b> ' : ''}${a.role || ''}</p>` +
      kv('category', a.cat) + (a.kind ? kv('kind', a.kind) : '') + kv('states', Object.keys(a.states).length) + kv('this state', `${st.dur}s · ${st.frames}f · ${st.loop ? 'loop' : 'once'}`) +
      kv('bounds', `${b[2] - b[0]}×${b[3] - b[1]}u`) + kv('anchor', `${-b[0]},${-b[1]}`);
    drawStrip();
  }
  function curState(t) {
    return ART.makeState(I.a, I.state, t, { dir: I.dir, aim: I.aim || undefined, skin: G.skin, fx: G.fx, variant: I.variant, time: t });
  }
  function drawInspector(now) {
    const cv = $('#i-cv'); const W = cv.clientWidth || 444, H = 380;
    if (cv.width !== W * DPR) { cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    const a = I.a, st = a.states[I.state];
    const b = st.box || a.view || a.box; const bw = b[2] - b[0], bh = b[3] - b[1];
    const sc = Math.min((W - 40) / bw, (H - 40) / bh, 6) * I.zoom;
    const ox = W / 2 - (b[0] + bw / 2) * sc, oy = H / 2 - (b[1] + bh / 2) * sc;
    c.drawImage(stageBg(W, H, sc, ox, oy, G.bg), 0, 0, W, H);
    if (I.playing) { I.t = (now - I.t0) * G.speed; if (!st.loop) { const tot = st.dur + 0.8; I.t = I.t % tot; } }
    const t = st.loop ? I.t % st.dur : Math.min(I.t, st.dur);
    try { ART.draw(c, a, curState(t), ox, oy, sc); } catch (e) { errText(c, e); }
    // origin cross
    c.strokeStyle = 'rgba(244,169,34,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ox - 5, oy); c.lineTo(ox + 5, oy); c.moveTo(ox, oy - 5); c.lineTo(ox, oy + 5); c.stroke();
    $('#i-scrub').value = Math.round((t / st.dur) * 1000);
    const f = st.loop ? Math.floor((t / st.dur) * st.frames) % st.frames : Math.round((t / st.dur) * (st.frames - 1));
    $('#i-fr').textContent = `f ${f + 1}/${st.frames}`;
    I.frame = f;
  }
  function drawStrip() {
    const a = I.a, st = a.states[I.state];
    const b = a.box, bw = b[2] - b[0], bh = b[3] - b[1];
    const sc = Math.min(84 / bh, 110 / bw);
    const cw = Math.ceil(bw * sc) + 6, ch = Math.ceil(bh * sc) + 6;
    const cv = $('#i-strip'); cv.width = cw * st.frames * DPR; cv.height = ch * DPR; cv.style.width = cw * st.frames + 'px'; cv.style.height = ch + 'px';
    const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (let f = 0; f < st.frames; f++) {
      c.fillStyle = f % 2 ? '#24222a' : '#28262f'; c.fillRect(f * cw, 0, cw, ch);
      const t = ART.frameTime(st, f);
      try { ART.draw(c, a, curState(t), f * cw + 3 - b[0] * sc, 3 - b[1] * sc, sc); } catch (e) {}
    }
  }

  /* ---------------------------------------------------------- export */
  function download(cv, name) {
    cv.toBlob((blob) => { const u = URL.createObjectURL(blob); const l = el('a'); l.href = u; l.download = name + '.png'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); });
  }
  function downloadText(txt, name) {
    const u = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); const l = el('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  function exportSheet(a, states, scale, name, withJson) {
    const b = a.box; const cw = Math.ceil((b[2] - b[0]) * scale), ch = Math.ceil((b[3] - b[1]) * scale);
    const rows = [];
    states.forEach((st) => (st.dirs ? st.dirList || ART.DIRS : [null]).forEach((d) => rows.push({ st, d })));
    const maxN = Math.max(...rows.map((r) => r.st.frames));
    const cv = document.createElement('canvas'); cv.width = cw * maxN; cv.height = ch * rows.length;
    const c = cv.getContext('2d');
    const anims = {};
    rows.forEach((r, ri) => {
      const n = r.st.frames;
      for (let f = 0; f < n; f++) {
        const s = ART.makeState(a, r.st.name, ART.frameTime(r.st, f, n), { dir: r.d || 'down', skin: G.skin, variant: I.variant || 0, fx: false });
        ART.draw(c, a, s, f * cw - b[0] * scale, ri * ch - b[1] * scale, scale);
      }
      anims[r.st.name + (r.d ? '_' + r.d : '')] = { row: ri, frames: n, fps: +(n / r.st.dur).toFixed(2), loop: r.st.loop };
    });
    download(cv, name + '@' + scale + 'x');
    if (withJson) downloadText(JSON.stringify({ asset: a.id, image: name + '@' + scale + 'x.png', scale, frameWidth: cw, frameHeight: ch, anchor: [-b[0] * scale, -b[1] * scale], animations: anims }, null, 2), name + '@' + scale + 'x.json');
  }
  function exportFrame(scale) {
    const a = I.a, b = a.box; const st = a.states[I.state];
    const cv = document.createElement('canvas'); cv.width = Math.ceil((b[2] - b[0]) * scale); cv.height = Math.ceil((b[3] - b[1]) * scale);
    ART.draw(cv.getContext('2d'), a, curState(st.loop ? I.t % st.dur : Math.min(I.t, st.dur)), -b[0] * scale, -b[1] * scale, scale);
    download(cv, `${a.id}_${I.state}_f${(I.frame || 0) + 1}`);
  }

  function onKey(e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') closeInspector();
    if (!I.open) return;
    if (e.key === ' ') { e.preventDefault(); $('#i-play').click(); }
    const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (m && I.a.states[I.state].dirs) { e.preventDefault(); I.dir = m; renderInspectorControls(); }
  }

  /* ------------------------------------------------------ style guide */
  function buildStyle(sc) {
    const P = ART.P, D = ART.D;
    G.style = [];
    const wrap = el('div', 'sg');
    const panel = (title, desc, cls) => { const p = el('div', 'panel' + (cls ? ' ' + cls : '')); p.innerHTML = `<h3>${title}</h3>` + (desc ? `<p>${desc}</p>` : ''); wrap.appendChild(p); return p; };
    const liveCanvas = (parent, W, H, draw) => {
      const cv = el('canvas'); cv.width = W * DPR; cv.height = H * DPR; cv.style.width = '100%'; cv.style.maxWidth = W + 'px'; cv.style.display = 'block'; cv.style.borderRadius = '10px';
      parent.appendChild(cv);
      const c = cv.getContext('2d');
      G.style.push((now) => { c.setTransform(DPR, 0, 0, DPR, 0, 0); try { draw(c, now * G.speed, W, H); } catch (e) { errText(c, e); } });
    };
    const floor = (c, W, H, col = '#2f2c35') => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < W; x += 64) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); c.stroke(); } };

    // 1. reference -> turnaround
    const p1 = panel('From reference to rig', 'Your marine, rebuilt as a code-driven vector rig: four facings, independent aim, 13 visor expressions, five palette skins.', 'wide');
    const row = el('div'); row.style.cssText = 'display:grid;grid-template-columns:260px 1fr;gap:16px;align-items:center';
    row.appendChild(el('img', 'refimg')).src = 'reference/hero-reference.webp';
    const rc = el('div'); row.appendChild(rc); p1.appendChild(row);
    const turn = ART.byId['hero.turnaround'];
    liveCanvas(rc, 760, 300, (c, t, W, H) => { floor(c, W, H); if (turn) ART.draw(c, turn, ART.makeState(turn, 'idle', t, { skin: G.skin }), W / 2, 268, 2.45); });

    // 2. skins
    const p2 = panel('Skins = unlockable characters', 'Same rig, five palettes. Swap ramps in palette.js to add another marine in seconds.', 'wide');
    const hero = ART.byId['hero.ranger'];
    const skins = Object.keys(P.skins);
    liveCanvas(p2, 900, 200, (c, t, W, H) => {
      floor(c, W, H);
      skins.forEach((k, i) => {
        const x = W / (skins.length + 1) * (i + 1);
        if (hero) ART.draw(c, hero, ART.makeState(hero, i % 2 ? 'idle' : 'walk', t + i * 0.3, { skin: k, dir: 'down' }), x, 168, 2);
        D.label(c, P.skins[k].name.toUpperCase(), x, 188, 11, P.cream.b);
      });
    });

    // 3. rules
    const p3 = panel('The rules', '');
    p3.innerHTML += `<ul>
      <li><b>One ink.</b> Every solid shape gets a <code>${P.ink}</code> outline: ${D.LW}u on silhouettes, ~2u on small parts, ${D.LWi}u on interior seams. Glows and pure energy never get outlines.</li>
      <li><b>Cel shading, one direction.</b> Light comes from the upper-left. <code>D.solid</code> paints a shade rim lower-right, the body tone, then a thin light rim upper-left. No gradients on solid objects.</li>
      <li><b>Chunky, rounded plates.</b> Armor, tech and props are rounded polygons (<code>D.rpoly</code>), never sharp or thin. Aliens are blobs (<code>D.blobPath</code>).</li>
      <li><b>Cream marks the hero's kit.</b> Stripes, chevrons and buckles in cream tie gear, items and UI back to the marine.</li>
      <li><b>Color = allegiance.</b> Gold energy is ours, magenta is theirs, acid green is alien biology, lime bile is alien blood. Never mix them up.</li>
      <li><b>1 tile = 64 units.</b> Characters stand on (0,0); items centre on (0,0); tiles start at the top-left.</li>
      <li><b>Deterministic motion.</b> Every animation is a pure function of time, so exports match the game frame-for-frame.</li>
    </ul>`;

    // 4. shading anatomy
    const p4 = panel('Shading anatomy', 'What <code>D.solid</code> does to every shape.');
    liveCanvas(p4, 420, 210, (c, t, W, H) => {
      floor(c, W, H, '#25232b');
      c.save(); c.translate(110, 105); c.scale(4, 4);
      D.solid(c, (c) => D.rpoly(c, [-17, -15, 15, -17, 19, 2, 13, 15, -14, 15, -19, 2], [8, 8, 8, 8, 8, 8]), P.olive, { k: 3.2, h: 1.6, decal: (c) => D.stripes(c, 4, 0, 30, 3.6, 3, 2, -1, P.cream.b) });
      c.restore();
      const lab = (txt, x, y, tx, ty) => { c.strokeStyle = 'rgba(242,220,178,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(tx - 4, ty); c.stroke(); c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fillStyle = P.cream.b; c.fill(); D.label(c, txt, tx, ty, 11, P.cream.b, 'left'); };
      lab('light rim (ramp.l)', 60, 52, 250, 40);
      lab('body (ramp.b)', 95, 110, 250, 80);
      lab('shade rim (ramp.d)', 160, 162, 250, 120);
      lab('ink outline', 186, 108, 250, 160);
    });

    // 5. palette
    const p5 = panel('Palette', 'Hero ramps are sampled from the reference. Everything else is built to sit beside them.', 'wide');
    const groups = [['Hero', ['olive', 'teal', 'charcoal', 'cream', 'gold']], ['Energy', ['heroShot', 'enemyShot', 'acid', 'plasma']], ['Aliens', ['flesh', 'chitin', 'bile', 'membrane', 'tooth']], ['World', ['steel', 'deck', 'rock', 'hive', 'hazard', 'alarm', 'shield', 'health', 'credit', 'tech']]];
    const pg = el('div'); pg.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:4px 28px';
    groups.forEach(([gname, keys]) => {
      const col = el('div'); col.appendChild(el('div', '', `<div style="font:700 10px var(--mono);letter-spacing:.14em;color:var(--gold);text-transform:uppercase;margin:10px 0 2px">${gname}</div>`));
      keys.forEach((k) => {
        const r = P[k]; if (!r) return;
        const tones = ['dd', 'd', 'b', 'l', 'll', 'core'].filter((t) => typeof r[t] === 'string' && r[t][0] === '#');
        const line = el('div', 'ramp'); line.appendChild(el('div', 'rn', k));
        const sw = el('div', 'sw');
        tones.forEach((t) => { const d = el('div'); d.style.background = r[t]; d.title = `${k}.${t} ${r[t]}`; d.innerHTML = `<span>${t}</span>`; sw.appendChild(d); });
        line.appendChild(sw); col.appendChild(line);
      });
      pg.appendChild(col);
    });
    p5.appendChild(pg);

    // 6. readability test
    const p6 = panel('Readability test', 'Every energy color against every floor theme. If one ever disappears, the palette is wrong.', 'wide');
    liveCanvas(p6, 900, 150, (c, t, W, H) => {
      const th = Object.entries(P.themes);
      th.forEach(([k, T], i) => {
        const x0 = i * (W / th.length), w = W / th.length;
        c.fillStyle = T.floor.b; c.fillRect(x0, 0, w, H);
        c.fillStyle = T.floor.d; for (let y = 0; y < H; y += 32) c.fillRect(x0, y, w, 1);
        D.label(c, T.name.toUpperCase(), x0 + w / 2, 18, 10, P.cream.b);
        [[P.heroShot, 'ours'], [P.enemyShot, 'theirs'], [P.acid, 'alien']].forEach(([e, n], j) => {
          const x = x0 + w * (0.22 + j * 0.28), y = 75 + Math.sin(t * 3 + j + i) * 4;
          D.orb(c, x, y, 7, e);
          D.label(c, n, x, 118, 9, P.cream.d);
        });
      });
    });

    // 7. scale lineup
    const p7 = panel('Scale lineup', 'True game scale (1 tile = 64u) at 1.5×. Use it to keep new creatures in proportion.', 'wide');
    liveCanvas(p7, 900, 260, (c, t, W, H) => {
      floor(c, W, H);
      const sc = 1.5, base = 230;
      c.save(); c.translate(0, 0);
      c.strokeStyle = 'rgba(244,169,34,.35)'; c.setLineDash([4, 4]); c.strokeRect(20, base - 64 * sc, 64 * sc, 64 * sc); c.setLineDash([]);
      D.label(c, '1 TILE', 20 + 32 * sc, base - 64 * sc - 10, 9, P.gold.l);
      const lineup = ['hero.ranger'].concat(ART.assets.filter((a) => a.cat === 'enemies').slice(0, 6).map((a) => a.id)).concat(ART.assets.filter((a) => a.cat === 'bosses').slice(0, 1).map((a) => a.id));
      let x = 150;
      lineup.forEach((id) => {
        const a = ART.byId[id]; if (!a) return;
        const b = a.view || a.box; const w = Math.min(b[2] - b[0], 200) * sc;
        x += w / 2;
        try { ART.draw(c, a, ART.makeState(a, Object.keys(a.states)[0], t, { skin: G.skin, dir: 'down' }), x, base, sc); } catch (e) {}
        x += w / 2 + 14;
      });
      c.restore();
    });
    sc.appendChild(wrap);
  }

  window.addEventListener('DOMContentLoaded', load);
})();
