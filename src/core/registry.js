/* =====================================================================
   REGISTRY + RENDERER
   ART.register({
     id: 'enemy.buzzlet',          // unique, '<category-prefix>.<name>'
     cat: 'enemies',               // hero|enemies|bosses|items|pickups|rooms|fx|hud
     name: 'Buzzlet',
     role: 'Erratic flyer. Swarms in packs.',   // gameplay note (1 line)
     box: [x0, y0, x1, y1],        // local bounds covering EVERY state incl. particles
     states: { idle: { dur: 0.6, loop: true, dirs: false, frames: 8 }, ... },
     tint(s) { return { color: '#fff', a: 0.6 } | null },   // optional flash
     draw(ctx, s) { ... }          // s: {state,t,p,dur,dir,aim,time,skin,variant,...}
   })
   ART.scene({ id, name, cat, w, h, draw(ctx, s) })   // big compositions (rooms)
   ===================================================================== */
(function () {
  const ART = (window.ART = window.ART || {});
  const A = ART.A;

  ART.CATS = [
    { id: 'style', name: 'Style Guide' },
    { id: 'hero', name: 'Hero' },
    { id: 'enemies', name: 'Enemies' },
    { id: 'bosses', name: 'Bosses' },
    { id: 'items', name: 'Upgrades' },
    { id: 'pickups', name: 'Pickups' },
    { id: 'rooms', name: 'Room Kit' },
    { id: 'fx', name: 'FX' },
    { id: 'hud', name: 'HUD' },
  ];
  ART.DIRS = ['down', 'right', 'up', 'left'];

  ART.assets = [];
  ART.byId = {};
  ART.scenes = [];

  ART.register = function (def) {
    if (!def.id || !def.cat || typeof def.draw !== 'function') { console.warn('bad asset', def); return; }
    def.name = def.name || def.id;
    def.states = def.states || { idle: { dur: 1, loop: true } };
    for (const [k, v] of Object.entries(def.states)) {
      v.name = k;
      if (v.dur == null) v.dur = 1;
      if (v.loop == null) v.loop = true;
      if (!v.frames) v.frames = A.clamp(Math.round(v.dur * 12), 4, 24);
    }
    def.box = def.box || [-32, -64, 32, 8];
    const i = ART.assets.findIndex((a) => a.id === def.id);
    if (i >= 0) ART.assets[i] = def; else ART.assets.push(def);
    ART.byId[def.id] = def;
    return def;
  };

  ART.scene = function (def) {
    def.cat = def.cat || 'rooms';
    const i = ART.scenes.findIndex((a) => a.id === def.id);
    if (i >= 0) ART.scenes[i] = def; else ART.scenes.push(def);
    return def;
  };

  // Build the state object handed to draw(). t = seconds into the state.
  ART.makeState = function (asset, stateName, t, extra = {}) {
    const st = asset.states[stateName] || Object.values(asset.states)[0];
    const dur = st.dur;
    const p = st.loop ? ((t % dur) + dur) % dur / dur : A.clamp(t / dur);
    return Object.assign({ state: st.name, t: st.loop ? p * dur : Math.min(t, dur), rawT: t, p, dur, loop: st.loop, dir: 'down', time: t, skin: 'ranger', variant: 0 }, extra);
  };

  // time of frame f (of n) for a state — used by sheets & export
  ART.frameTime = function (st, f, n = st.frames) {
    return st.loop ? (st.dur * f) / n : (st.dur * f) / Math.max(1, n - 1);
  };

  let buf = null, bctx = null;
  /**
   * ART.draw(ctx, assetOrId, s, x, y, scale)
   * Draws an asset with origin at (x,y). Handles hurt-flash tinting by
   * rendering to an offscreen buffer so the tint only touches the sprite.
   */
  ART.draw = function (ctx, asset, s, x = 0, y = 0, scale = 1) {
    if (typeof asset === 'string') asset = ART.byId[asset];
    if (!asset) return;
    const tint = (asset.tint && asset.tint(s)) || (s.flash > 0 ? { color: s.flashColor || '#ffffff', a: s.flash } : null);
    if (!tint || tint.a <= 0.01) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
      asset.draw(ctx, s);
      ctx.restore();
      return;
    }
    const m = ctx.getTransform();
    const k = Math.hypot(m.a, m.b) * scale;
    const [x0, y0, x1, y1] = asset.box;
    const pad = 4;
    const W = Math.ceil((x1 - x0 + pad * 2) * k), H = Math.ceil((y1 - y0 + pad * 2) * k);
    if (!buf) { buf = document.createElement('canvas'); bctx = buf.getContext('2d'); }
    if (buf.width < W || buf.height < H) { buf.width = Math.max(buf.width, W); buf.height = Math.max(buf.height, H); }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, W, H);
    bctx.globalCompositeOperation = 'source-over';
    bctx.setTransform(k, 0, 0, k, (-x0 + pad) * k, (-y0 + pad) * k);
    asset.draw(bctx, s);
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalCompositeOperation = 'source-atop';
    bctx.globalAlpha = A.clamp(tint.a);
    bctx.fillStyle = tint.color;
    bctx.fillRect(0, 0, W, H);
    bctx.globalAlpha = 1;
    bctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.drawImage(buf, 0, 0, W, H, x0 - pad, y0 - pad, W / k, H / k);
    ctx.restore();
  };

  // states that care about direction
  ART.stateDirs = (asset, st) => (asset.states[st] && asset.states[st].dirs ? (asset.states[st].dirList || ART.DIRS) : [null]);
})();
