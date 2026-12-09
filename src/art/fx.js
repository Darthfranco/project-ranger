/* =====================================================================
   FX — projectiles, impacts, explosions, floor decals, status overlays.
   Energy (shots, beams, flashes) = no outline, crisp layered cores.
   Matter (smoke, debris, goo, ice) = D.solid cel shading + ink outline.
   Gold = player · Magenta = enemy · Acid = alien spit · Bile = alien goo.
   Every function is a pure function of time/progress (deterministic).

   ART.FX (callable from the game / sandbox):
     shot(c,x,y,ang,kind,t)            kind: hero|hero_big|hero_charged|enemy|enemy_big|acid
     impact(c,x,y,kind,p,seed[,ang,why]) p 0..1 · why: wall|hit|floor|deflect
     glob(c,x,y,ang,t) · puddle(c,x,y,s,t,grow,fade)
     laser(c,x1,y1,x2,y2,t,width,kind)
     rocket(c,x,y,ang,t,trail)
     explosion(c,x,y,p,scale,seed) · scorch(c,x,y,s,ember,t)
     splat(c,x,y,variant,scale,grow,ramp) · gibs(c,x,y,p,seed)
     spawn(c,x,y,p) · poof(c,x,y,p,s,seed) · sparkle(c,x,y,p,seed)
     shield(c,x,y,R,t,mode,p)          mode: idle|hit|break
     hitSpark(c,x,y,p,kind[,ang]) · shockwave(c,x,y,p,R) · charge(c,x,y,p,t)
     roomClear(c,x,y,p[,scale]) · lightning(c,x1,y1,x2,y2,t,seed)
     status(c,x,y,kind,t,R)            kind: freeze|poison|burn
     homing(c,x,y,p) · reticle(c,x,y,t) · strike(c,x,y,p)
     doorDust(c,x,y,p,seed) · dmgNumber(c,x,y,value,p,crit)
   ===================================================================== */
(function () {
  const ART = window.ART, P = ART.P, D = ART.D, A = ART.A;
  const PI = Math.PI, TAU = PI * 2, H = A.hash;
  const FX = (ART.FX = ART.FX || {});

  /* ------------------------------------------------------------ ramps */
  const SMOKE = { dd: '#26232b', d: '#46424e', b: '#67626f', l: '#8e8996', ll: '#b9b4c0' };
  const DUST = { dd: '#3a332c', d: '#5f564c', b: '#877c6e', l: '#ab9f8e', ll: '#cfc4b2' };
  const ICE = { dd: '#1d4f73', d: '#3f8fbf', b: '#94d6f5', l: '#dcf5ff', ll: '#ffffff' };
  const DEBRIS = { dd: '#2a2730', d: '#3f3b46', b: '#5e5966', l: '#827c8b', ll: '#a39dab' };
  const FIRE = { d: '#d4500f', b: '#ff8f1f', l: '#ffc94a', core: '#fff4cc', rgb: '255,150,40' };
  const BOLT = { core: '#ffffff', b: '#ffe7a0', d: '#ffb52e', rgb: '255,205,90' };
  const energyOf = (k = '') => (k.startsWith('enemy') ? P.enemyShot : k.startsWith('acid') ? P.acid : k.startsWith('plasma') ? P.plasma : P.heroShot);
  const rgba = (rgb, a) => `rgba(${rgb},${A.clamp(a)})`;
  const withA = (c, a, fn) => { if (a <= 0.003) return; c.save(); c.globalAlpha *= A.clamp(a); fn(); c.restore(); };
  // keep light upper-left while drawing in a rotated frame (uses hero helper when available)
  const lit = (rot, fn) => (ART.HERO && ART.HERO.withLight ? ART.HERO.withLight(rot, 1, 1, fn) : fn());

  // ballistic arc that lands on a floor line gy. returns [x, y, landed]
  function arc(T, vx, vy, y0, gy, g = 420) {
    const disc = vy * vy - 2 * g * (y0 - gy);
    const tl = (-vy + Math.sqrt(Math.max(0, disc))) / g;
    const tt = Math.min(T, tl);
    return [vx * tt, y0 + vy * tt + 0.5 * g * tt * tt, T >= tl, tt];
  }
  // merged cloud: many circles, ONE outer ink silhouette (no inner seams)
  function cloud(c, circles, ramp = SMOKE, lw = 1.8) {
    const path = (c) => circles.forEach(([x, y, r]) => { if (r > 0.2) D.circ(c, x, y, r); });
    const big = Math.max(...circles.map((q) => q[2]), 1);
    c.beginPath(); path(c); c.lineWidth = lw * 2; c.strokeStyle = P.ink; c.lineJoin = 'round'; c.stroke();
    D.solid(c, path, ramp, { k: Math.min(2.4, big * 0.3), h: Math.min(1.2, big * 0.16), lw: 0 });
  }
  const lobes = (x, y, r) => [[x, y, r], [x + r * 0.62, y + r * 0.22, r * 0.72], [x - r * 0.58, y + r * 0.28, r * 0.64]];
  // a clean, outlined smoke/dust puff (3 lobes read as one cloud)
  function puff(c, x, y, r, ramp = SMOKE, lw = 1.8) { if (r > 0.3) cloud(c, lobes(x, y, r), ramp, lw); }
  const POOF = { dd: '#5d5866', d: '#8e8996', b: '#b6b1bd', l: '#dcd8e0', ll: '#ffffff' };
  const SMOKE_L = { dd: '#3c3843', d: '#5f5a68', b: '#7e7987', l: '#a29dab', ll: '#c9c5d0' }; // cooling exhaust
  // teardrop whose tail points back toward (ox,oy). flat squashes y for floor decals
  function tear(c, x, y, r, ang, len, flat = 1) {
    const dx = Math.cos(ang), dy = Math.sin(ang) * flat, px = -Math.sin(ang), py = Math.cos(ang) * flat;
    const tx = x - dx * len, ty = y - dy * len;
    c.moveTo(tx, ty);
    c.quadraticCurveTo(x + px * r * 0.7 - dx * len * 0.35, y + py * r * 0.7 - dy * len * 0.35, x + px * r, y + py * r);
    c.quadraticCurveTo(x + px * r + dx * r * 1.1, y + py * r + dy * r * 1.1, x + dx * r, y + dy * r);
    c.quadraticCurveTo(x - px * r + dx * r * 1.1, y - py * r + dy * r * 1.1, x - px * r, y - py * r);
    c.quadraticCurveTo(x - px * r * 0.7 - dx * len * 0.35, y - py * r * 0.7 - dy * len * 0.35, tx, ty);
    c.closePath();
  }
  // upward flame tongue (no outline: it is energy)
  function flame(c, x, y, w, h, sway, rampF = FIRE) {
    const tongue = (k, col, dy) => {
      c.beginPath();
      c.moveTo(x - w * k, y + dy);
      c.quadraticCurveTo(x - w * k * 1.05, y - h * k * 0.55 + dy, x + sway * k, y - h * k + dy);
      c.quadraticCurveTo(x + w * k * 1.05, y - h * k * 0.55 + dy, x + w * k, y + dy);
      c.quadraticCurveTo(x, y + w * k * 0.7 + dy, x - w * k, y + dy);
      c.fillStyle = col; c.fill();
    };
    tongue(1, rampF.d, 0); tongue(0.78, rampF.b, 0.4); tongue(0.5, rampF.l, 0.8); tongue(0.24, rampF.core, 1);
  }

  /* ============================================================ SHOTS */
  /* Size language: hero 4.6 · enemy 5.2 · big 6.6 · charged 7.6 (core radius).
     Every round = soft dark under-halo (reads on any floor) + glow + tapered
     streak + hot body stretched along travel. Enemy/acid = dark rim + droplets. */
  FX.shot = function (c, x, y, ang = 0, kind = 'hero', t = 0) {
    const e = energyOf(kind);
    const big = kind.includes('big'), charged = kind.includes('charged');
    const organic = kind.startsWith('enemy') || kind.startsWith('acid');
    const pulse = 1 + 0.07 * Math.sin((t * TAU) / 0.18);
    const r = (charged ? 7.6 : big ? 6.6 : organic ? 5.2 : 4.6) * pulse;
    // contrast halo (not an outline: a soft dark disc under the light)
    const hg = c.createRadialGradient(x, y, r * 0.6, x, y, r + 3.4);
    hg.addColorStop(0, 'rgba(10,8,14,0.34)'); hg.addColorStop(1, 'rgba(10,8,14,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(x, y, r + 3.4, 0, TAU); c.fill();
    D.glow(c, x, y, r * (charged ? 3.6 : 3), e.rgb, organic ? 0.75 : 0.95);
    c.save(); c.translate(x, y); c.rotate(ang);
    // tapered streak
    const L = r * (charged ? 6 : organic ? 3.1 : 5);
    let g = c.createLinearGradient(-L, 0, 0, 0);
    g.addColorStop(0, rgba(e.rgb, 0)); g.addColorStop(0.55, rgba(e.rgb, 0.42)); g.addColorStop(1, rgba(e.rgb, 0.92));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L * 0.42, -r * 0.92, 0, -r * 0.9); c.lineTo(0, r * 0.9); c.quadraticCurveTo(-L * 0.42, r * 0.92, -L, 0); c.closePath(); c.fill();
    if (!organic) {
      g = c.createLinearGradient(-L * 0.75, 0, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,248,0.9)');
      c.fillStyle = g; c.beginPath(); c.moveTo(-L * 0.75, 0); c.quadraticCurveTo(-L * 0.3, -r * 0.34, 0, -r * 0.34); c.lineTo(0, r * 0.34); c.quadraticCurveTo(-L * 0.3, r * 0.34, -L * 0.75, 0); c.fill();
    } else {
      // two trailing droplets (organic spit, never a clean tracer)
      for (let i = 0; i < 2; i++) {
        const q = ((t / 0.3) + i * 0.5) % 1, dr = r * (0.42 - i * 0.12) * (1 - q * 0.6);
        c.beginPath(); D.circ(c, -r * (1.5 + q * 1.6 + i * 0.6), (i ? 1 : -1) * r * 0.22, dr); c.fillStyle = rgba(e.rgb, 0.85 * (1 - q)); c.fill();
      }
    }
    // body: stretched along travel (reads as speed), hot center
    const sx = organic ? 1.08 : 1.24, sy = organic ? 0.95 : 0.88;
    c.scale(sx, sy);
    c.beginPath(); D.circ(c, 0, 0, r); c.fillStyle = e.d; c.fill();
    c.beginPath(); D.circ(c, r * 0.06, 0, r * 0.8); c.fillStyle = e.b; c.fill();
    c.beginPath(); D.circ(c, r * 0.14, 0, r * 0.46); c.fillStyle = e.core; c.fill();
    if (organic) { c.beginPath(); D.circ(c, 0, 0, r + 0.5); c.lineWidth = 1.4; c.strokeStyle = 'rgba(18,18,20,0.8)'; c.stroke(); }
    c.restore();
    // world-space specular glint (light stays upper-left)
    D.glint(c, x - r * 0.32, y - r * 0.38, r * 0.3, r * 0.17, -0.7, 'rgba(255,255,255,0.9)');
    if (charged) {
      for (let i = 0; i < 3; i++) {
        const a = ((t * TAU) / 0.5) * (i % 2 ? 1 : -1) + (i * TAU) / 3, rr = r * 1.7;
        D.star(c, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 2.8, e.core, 4, 0.3, a);
      }
      c.beginPath(); D.circ(c, x, y, r * 1.45 + Math.sin(t * 30) * 0.5); c.lineWidth = 1.4; c.strokeStyle = rgba(e.rgb, 0.8); c.stroke();
    }
  };

  /**
   * Impact. ang = the round's travel angle (sparks kick back off the surface),
   * why = 'wall' | 'hit' | 'floor' (flat ground splash) | 'deflect' (steel tink).
   */
  const STEEL = { core: '#ffffff', b: '#e3e9f4', d: '#8e97aa', rgb: '220,232,250' };
  FX.impact = function (c, x, y, kind = 'hero', p = 0, seed = 1, ang = null, why = 'wall') {
    const e = why === 'deflect' || kind === 'deflect' ? STEEL : energyOf(kind);
    const organic = kind.startsWith('enemy') || kind.startsWith('acid');
    const q = A.easeOut(p), k = 1 - p;
    if (why === 'floor') {
      // flat splash ring on the ground + a few droplets hopping out
      const rq = A.seg(p, 0, 0.7);
      if (rq < 1) { c.beginPath(); D.ell(c, x, y, 3 + A.easeOut(rq) * 15, (3 + A.easeOut(rq) * 15) * 0.42); c.lineWidth = 2.6 * (1 - rq); c.strokeStyle = rgba(e.rgb, 0.9 * (1 - rq)); c.stroke(); }
      D.glow(c, x, y - 2, 6 + 12 * k, e.rgb, k * 0.8);
      D.burst(5, seed * 7, (i, r1, r2, r3) => {
        const a = r1 * TAU, [px, py] = arc(p * 0.32, Math.cos(a) * (40 + r2 * 40), -70 - r3 * 50, 0, Math.sin(a) * 6, 900);
        const rr = (1.2 + r3 * 1.3) * Math.sqrt(k); if (rr < 0.25) return;
        c.beginPath(); D.circ(c, x + px, y + py, rr); c.fillStyle = e.b; c.fill();
      });
      return;
    }
    // hot flash (first 30%)
    const f = A.seg(p, 0, 0.3);
    D.glow(c, x, y, 7 + 16 * (1 - f) * k + 4, e.rgb, k);
    if (f < 1) {
      const fa = (ang == null ? 0 : ang) + PI / 4, fk = 1 - A.easeOut(f);
      D.star(c, x, y, 4 + 10 * fk, e.b, 4, 0.26, fa);
      D.star(c, x, y, 2 + 6 * fk, e.core, 4, 0.3, fa);
      c.beginPath(); D.circ(c, x, y, 1.2 + 3.2 * fk); c.fillStyle = e.core; c.fill();
    }
    // quick ring
    const rq = A.seg(p, 0, 0.55);
    if (rq < 1) { c.beginPath(); D.circ(c, x, y, 3 + A.easeOut(rq) * 12); c.lineWidth = 2.6 * (1 - rq) + 0.2; c.strokeStyle = rgba(e.rgb, 1 - rq); c.stroke(); }
    // sparks / droplets kick back off the surface in a cone
    const back = ang == null ? 0 : ang + PI, spread = ang == null ? TAU : 2.3;
    D.burst(organic ? 6 : 7, seed * 13, (i, r1, r2, r3) => {
      const a = back + (r1 - 0.5) * spread;
      if (organic) {
        const d = 3 + q * (9 + r2 * 12), rr = (1.5 + r3 * 1.6) * Math.sqrt(k);
        if (rr < 0.25) return;
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + p * p * 12;
        c.beginPath(); D.circ(c, px, py, rr); c.fillStyle = e.b; c.fill();
        c.beginPath(); D.circ(c, px - rr * 0.3, py - rr * 0.3, rr * 0.42); c.fillStyle = e.core; c.fill();
      } else {
        const d0 = 2 + q * (9 + r2 * 13), d1 = d0 + (4 + r3 * 7) * k;
        if (d1 - d0 < 0.3) return;
        c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0 + p * p * 5); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1 + p * p * 5);
        c.lineWidth = 2.1 * k + 0.35; c.strokeStyle = i % 3 ? e.b : e.core; c.lineCap = 'round'; c.stroke();
      }
    });
  };

  /* ====================================================== ACID + POOL */
  const ACIDR = { d: P.acid.d, b: P.acid.b, l: P.acid.core };
  FX.glob = function (c, x, y, ang = 0, t = 0) {
    D.glow(c, x, y, 18, P.acid.rgb, 0.7);
    c.save(); c.translate(x, y); c.rotate(ang);
    lit(ang, () => D.solid(c, (c) => { c.moveTo(-14, 0.6); c.quadraticCurveTo(-7, -1.2, -2, -4.2); c.lineTo(-1, 4.2); c.quadraticCurveTo(-7, 3.4, -14, 0.6); c.closePath(); }, ACIDR, { k: 1, h: 0, lw: 1.6 }));
    c.restore();
    const w = (i) => 1 + 0.12 * Math.sin(((t * TAU) / 0.4) * (i % 2 ? 1 : 2) + i * 1.7);
    D.solid(c, (c) => D.radialBlob(c, x, y, 6.4, 6.4, 7, (i) => w(i)), ACIDR, { k: 1.7, h: 0.9, lw: 1.9 });
    c.beginPath(); D.circ(c, x + 1.6, y + 1.4, 1.1); D.circ(c, x - 1.2, y + 2.6, 0.7); c.fillStyle = P.acid.d; c.fill();
    D.glint(c, x - 2.1, y - 2.5, 1.9, 1, -0.6);
  };

  FX.puddle = function (c, x, y, s = 1, t = 0, grow = 1, fade = 0) {
    const R = 24 * s * A.easeOutBack(A.clamp(grow)) * (1 - 0.25 * fade);
    if (R <= 0.5) return;
    // a HAZARD, so it still glows acid — but as a dark, glossy pool with a hot
    // rim instead of a neon slab (keeps the cleaned floors calm)
    const POOL = { d: '#3a5a0e', b: '#537c14', l: '#86b822' };
    const pool = (c) => D.radialBlob(c, x, y, R, R * 0.55, 13, (i) => 0.66 + H(i * 3.3 + 7) * 0.5 + (i % 4 === 0 ? 0.12 : 0));
    withA(c, 1 - fade, () => {
      D.glow(c, x, y, R * 1.35, P.acid.rgb, 0.22);
      withA(c, 0.9, () => D.solid(c, pool, POOL, { k: 2.2 * s, h: 0, lw: 1.3, ink: 'rgba(18,18,20,0.65)' }));
      // hot acid rim just inside the edge
      D.clipTo(c, pool, (c) => { c.beginPath(); pool(c); c.lineWidth = 3.2 * s; c.strokeStyle = rgba(P.acid.rgb, 0.55); c.stroke(); });
      const sat = (bx, by, rx, ry, sd) => D.solid(c, (c) => D.radialBlob(c, bx, by, rx, ry, 6, (i) => 0.8 + H(i + sd) * 0.4), POOL, { k: 0.6, h: 0, lw: 1, ink: 'rgba(18,18,20,0.55)' });
      sat(x + R * 1.05, y + R * 0.28, R * 0.16, R * 0.1, 3); sat(x - R * 1.0, y - R * 0.2, R * 0.12, R * 0.08, 9);
      // glossy sheen (upper-left) + specular
      D.fill(c, (c) => D.radialBlob(c, x - R * 0.18, y - R * 0.1, R * 0.5, R * 0.2, 8, (i) => 0.85 + H(i * 5.1 + 2) * 0.3), 'rgba(214,255,120,0.2)');
      D.glint(c, x - R * 0.4, y - R * 0.2, R * 0.18, R * 0.05, -0.15, 'rgba(255,255,255,0.6)');
      for (let i = 0; i < 5; i++) {
        const q = (t / 1.2 + H(i * 9.1)) % 1;
        const bx = x + (H(i * 4.7) - 0.5) * R * 1.25, by = y + (H(i * 2.9) - 0.5) * R * 0.5;
        const br = (1.2 + H(i * 1.3) * 1.7) * s * A.smooth(A.seg(q, 0, 0.8));
        if (q < 0.8 && br > 0.25) {
          c.beginPath(); D.circ(c, bx, by, br); c.fillStyle = P.acid.d; c.fill(); c.lineWidth = 0.9; c.strokeStyle = rgba(P.acid.rgb, 0.9); c.stroke();
          c.beginPath(); D.circ(c, bx - br * 0.35, by - br * 0.35, br * 0.32); c.fillStyle = P.acid.core; c.fill();
        } else if (q >= 0.8) {
          const pq = A.seg(q, 0.8, 1); c.beginPath(); D.ell(c, bx, by, 2 + pq * 4 * s, (2 + pq * 4 * s) * 0.6); c.lineWidth = 1.1 * (1 - pq); c.strokeStyle = rgba('214,255,140', 1 - pq); c.stroke();
        }
      }
    });
  };

  /* ============================================================ LASER */
  function beamBody(c, x0, x1, t, w, e, per = 0.4) {
    const W = 7.5 * w;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, -W * 2.6, 0, W * 2.6);
    g.addColorStop(0, rgba(e.rgb, 0)); g.addColorStop(0.5, rgba(e.rgb, 0.5)); g.addColorStop(1, rgba(e.rgb, 0));
    c.fillStyle = g; c.fillRect(x0, -W * 2.6, x1 - x0, W * 5.2); c.restore();
    const ph = (t / per) * TAU;
    const edge = (x) => 1 + 0.13 * Math.sin((x / 32) * TAU - ph) + 0.07 * Math.sin((x / 16) * TAU + ph * 2);
    const band = (k, col) => {
      c.beginPath(); c.moveTo(x0, -W * k * edge(x0));
      for (let x = x0; x < x1; x += 4) c.lineTo(x, -W * k * edge(x));
      c.lineTo(x1, -W * k * edge(x1));
      c.lineTo(x1, W * k * edge(x1 + 8));
      for (let x = x1; x > x0; x -= 4) c.lineTo(x, W * k * edge(x + 8));
      c.lineTo(x0, W * k * edge(x0 + 8)); c.closePath(); c.fillStyle = col; c.fill();
    };
    band(1, e.d); band(0.78, e.b); band(0.4, e.core);
    const off = ((t / per) % 1) * 32;
    for (let i = Math.floor(x0 / 32) - 1; i <= Math.ceil(x1 / 32); i++) {
      const gx = i * 32 + off + 6;
      if (gx - 5 < x0 || gx + 5 > x1) continue;
      c.beginPath(); D.rr(c, gx - 6, -W * 0.16, 12, W * 0.32, W * 0.16); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
    }
  }
  function beamStart(c, x, y, t, w, e) {
    const f = 1 + 0.14 * Math.sin((t / 0.4) * TAU * 2);
    D.glow(c, x, y, 26 * w, e.rgb, 1);
    D.star(c, x, y, 13 * w * f, e.b, 4, 0.28, (t / 0.4) * TAU * 0.25);
    D.star(c, x, y, 7 * w * f, e.core, 4, 0.3, (t / 0.4) * TAU * 0.25 + PI / 4);
    c.beginPath(); D.circ(c, x, y, 5.2 * w); c.fillStyle = e.core; c.fill();
  }
  function beamEnd(c, x, y, t, w, e) {
    D.glow(c, x, y, 24 * w, e.rgb, 1);
    const step = Math.floor(t * 25);
    for (let i = 0; i < 7; i++) {
      const a = PI * 0.5 + H(i * 3.7 + step) * PI, L = (6 + H(i * 1.9 + step) * 12) * w, d = 3 + H(i + step * 0.3) * 4;
      c.beginPath(); c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); c.lineTo(x + Math.cos(a) * (d + L), y + Math.sin(a) * (d + L));
      c.lineWidth = 1.8 * w; c.strokeStyle = i % 2 ? e.core : e.b; c.lineCap = 'round'; c.stroke();
    }
    c.beginPath(); D.circ(c, x, y, 6.5 * w * (1 + 0.15 * Math.sin(t * 60))); c.fillStyle = e.b; c.fill();
    c.beginPath(); D.circ(c, x, y, 3.6 * w); c.fillStyle = e.core; c.fill();
  }
  FX.laser = function (c, x1, y1, x2, y2, t = 0, w = 1, kind = 'hero') {
    const e = energyOf(kind), L = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    c.save(); c.translate(x1, y1); c.rotate(ang);
    beamBody(c, 0, L, t, w, e); beamStart(c, 0, 0, t, w, e); beamEnd(c, L, 0, t, w, e);
    c.restore();
  };

  /* =========================================================== ROCKET */
  FX.rocket = function (c, x, y, ang = 0, t = 0, trail = true) {
    c.save(); c.translate(x, y); c.rotate(ang);
    lit(ang, () => {
      if (trail) {
        // soft exhaust: hot streak + puffs that cool from cream to grey and dissolve
        const g = c.createLinearGradient(-60, 0, -10, 0); g.addColorStop(0, rgba(P.heroShot.rgb, 0)); g.addColorStop(1, rgba(P.heroShot.rgb, 0.55));
        c.fillStyle = g; c.beginPath(); c.moveTo(-60, 0); c.quadraticCurveTo(-30, -3.4, -10, -3); c.lineTo(-10, 3); c.quadraticCurveTo(-30, 3.4, -60, 0); c.fill();
        const ps = [];
        for (let i = 0; i < 6; i++) { const q = (t / 0.5 + i / 6) % 1; ps.push([q, i]); }
        ps.sort((a, b) => b[0] - a[0]).forEach(([q, i]) => {
          const d = 14 + Math.pow(q, 0.8) * 64, r = (2.4 + q * 8) * (0.8 + H(i * 3.7) * 0.4), wy = (H(i * 5.1) - 0.5) * 10 * q + Math.sin(q * 5 + i) * 2.2 * q;
          const ramp = q < 0.25 ? POOF : SMOKE_L;
          withA(c, Math.pow(1 - q, 1.7) * 0.55, () => puff(c, -d, wy, r * 0.85, ramp, 1));
        });
      }
      const fl = 0.85 + 0.15 * Math.sin(t * 52) + 0.08 * Math.sin(t * 91);
      D.glow(c, -12, 0, 18, P.heroShot.rgb, 0.95);
      const tongue = (k, col) => { c.beginPath(); c.moveTo(-9.5, -3.4 * k); c.quadraticCurveTo(-12, -2.8 * k, -10 - 12 * fl * k, 0); c.quadraticCurveTo(-12, 2.8 * k, -9.5, 3.4 * k); c.closePath(); c.fillStyle = col; c.fill(); };
      tongue(1, P.heroShot.d); tongue(0.75, P.heroShot.b); tongue(0.42, P.heroShot.core);
      D.solid(c, (c) => D.rpoly(c, [-10, -3.2, -4.5, -3.2, -8, -8.8, -12, -8.8], 1.2), P.charcoal, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, (c) => D.rpoly(c, [-10, 3.2, -4.5, 3.2, -8, 8.8, -12, 8.8], 1.2), P.charcoal, { k: 1, h: 0.5, lw: 1.8 });
      D.solid(c, (c) => D.rr(c, -10.5, -4.2, 16.5, 8.4, 2.6), P.olive, { k: 1.4, h: 0.8, lw: 2,
        decal: (c) => { c.fillStyle = P.cream.b; D.rr(c, -3.4, -4.2, 2.6, 8.4, 0.5); c.fill(); c.fillStyle = P.olive.d; D.rr(c, -10.5, 1.4, 16.5, 1, 0.4); c.fill(); } });
      D.solid(c, (c) => { c.moveTo(5, -4.2); c.quadraticCurveTo(13.5, -3.8, 15.6, 0); c.quadraticCurveTo(13.5, 3.8, 5, 4.2); c.closePath(); }, P.charcoal, { k: 1.2, h: 0.7, lw: 2 });
      D.glow(c, 13.6, 0, 6, P.alarm.rgb, 0.6 + 0.4 * Math.sin(t * 20));
      c.beginPath(); D.circ(c, 13.4, 0, 1.2); c.fillStyle = P.alarm.l; c.fill();
    });
    c.restore();
  };

  /* ======================================================== EXPLOSION */
  FX.explosion = function (c, x, y, p = 0, s = 1, seed = 5) {
    c.save(); c.translate(x, y); c.scale(s, s);
    // floor: hot ground ring racing out + dust kicked up along it
    const k1 = A.seg(p, 0, 0.42);
    if (k1 < 1) {
      const r = 14 + A.easeOut(k1) * 64;
      c.beginPath(); D.ell(c, 0, 3, r + 2, (r + 2) * 0.48); c.lineWidth = 10 * (1 - k1); c.strokeStyle = rgba('14,10,12', 0.22 * (1 - k1)); c.stroke();
      c.beginPath(); D.ell(c, 0, 2, r - 2, (r - 2) * 0.48); c.lineWidth = 3 * (1 - k1) + 0.3; c.strokeStyle = rgba('255,214,150', 0.7 * Math.pow(1 - k1, 1.5)); c.stroke();
      if (k1 < 0.8) for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + H(seed + i * 3.3) * 0.8, rr = r * (0.9 + H(seed + i * 1.7) * 0.14);
        withA(c, 1 - k1 / 0.8, () => puff(c, Math.cos(a) * rr, Math.sin(a) * rr * 0.48 - 2 - k1 * 5, (2.6 + H(seed + i * 5.9) * 2.6) * A.easeOutBack(A.clamp(k1 * 5)), DUST, 1.3));
      }
    }
    D.glow(c, 0, -12, 96 * (1 - A.seg(p, 0.05, 0.8)) + 12, FIRE.rgb, 1 - A.seg(p, 0, 0.7));
    // smoke behind the fire: billows up, then dissolves (alpha), never shrinks to dots
    const sm = A.seg(p, 0.18, 1);
    if (sm > 0) {
      const ps = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + H(seed + i) * 0.6, d = 8 + A.easeOut(sm) * (14 + H(seed + i * 2) * 12);
        ps.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.5 - 18 - A.easeOut(sm) * 34 * (0.5 + H(seed + i * 4) * 0.7), r: (7 + H(seed + i * 3) * 6) * (0.5 + A.easeOut(sm) * 0.8) });
      }
      ps.sort((a, b) => a.y - b.y);
      const ramp = sm < 0.3 ? D.tintRamp(SMOKE, '#ff9a3a', 0.35 * (1 - sm / 0.3)) : SMOKE;
      withA(c, 0.92 * (1 - A.smooth(A.seg(p, 0.5, 1))), () => cloud(c, ps.flatMap((q) => lobes(q.x, q.y, q.r)), ramp, 1.8));
    }
    // fireball: union of blobs, drawn in 4 layers
    const fs = A.easeOutBack(A.seg(p, 0, 0.16), 2.2) * (1 - A.easeIn(A.seg(p, 0.22, 0.7)));
    if (fs > 0.01) {
      const bl = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * TAU + H(seed + i * 5) * 0.8, d = i === 0 ? 0 : (10 + H(seed + i * 7) * 10) * Math.min(1, 0.25 + 0.75 * fs);
        bl.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 14 - p * 18, r: (i === 0 ? 18 : 9 + H(seed + i * 11) * 7) * fs });
      }
      const layer = (k, dx, dy, col) => { c.beginPath(); bl.forEach((b) => D.circ(c, b.x + dx, b.y + dy, Math.max(0.1, b.r * k))); c.fillStyle = col; c.fill(); };
      withA(c, A.clamp(fs / 0.3), () => {
        layer(1.0, 1, 1.4, FIRE.d);
        layer(0.84, -0.6, -0.8, FIRE.b);
        if (fs > 0.3) layer(0.6, -1.4, -2.2, FIRE.l);
        if (p < 0.32) layer(0.34 * (1 - p / 0.32), -1.8, -3, FIRE.core);
      });
    }
    // white-hot flash (very short: it should register, not blind)
    if (p < 0.1) {
      const f = 1 - p / 0.1;
      D.glow(c, 0, -14, 84 * f, '255,240,200', f);
      withA(c, f, () => { D.star(c, 0, -14, 30 + 16 * (1 - f), FIRE.l, 8, 0.4, 0.2); D.star(c, 0, -14, 20 + 12 * (1 - f), FIRE.core, 8, 0.44, 0.2 + PI / 8); });
      c.beginPath(); D.circ(c, 0, -14, 9 + 9 * f); c.fillStyle = rgba('255,255,248', f); c.fill();
    }
    // debris: rounded charcoal chunks, ember-hot for the first beat, then they cool and settle
    if (p > 0.04) D.burst(9, seed * 3, (i, r1, r2, r3) => {
      const a = -PI / 2 + (r1 - 0.5) * PI * 1.7, v = 110 + r2 * 120, gy = (r3 - 0.3) * 22;
      const [px, py, landed, tt] = arc(p * 0.65, Math.cos(a) * v, Math.sin(a) * v - 60, -16, gy, 520);
      const sz = 2.6 + r3 * 2.4, rot = landed ? tt * 14 * (r1 - 0.5) : p * 9 * (r1 - 0.5);
      const hot = 1 - A.seg(p, 0.1, 0.45);
      withA(c, 1 - A.smooth(A.seg(p, 0.55, 0.85)), () => {
        D.shadow(c, px, gy + 1.5, sz * 0.9, sz * 0.35, 0.22);
        if (hot > 0) D.glow(c, px, py, sz * 3.4, FIRE.rgb, hot * 0.8);
        c.save(); c.translate(px, py); c.rotate(rot * 6);
        D.solid(c, (c) => D.radialBlob(c, 0, 0, sz, sz * 0.78, 5, (k) => 0.8 + H(seed + i * 5 + k) * 0.4), hot > 0.5 ? D.tintRamp(DEBRIS, '#ff8a2a', 0.45 * hot) : DEBRIS, { k: 0.9, h: 0.5, lw: 1.25 });
        c.restore();
      });
    });
    // embers: fast streaks that arc down under gravity
    if (p < 0.55) {
      const q = p / 0.55;
      D.burst(12, seed * 7, (i, r1, r2, r3) => {
        const a = r1 * TAU, v = 150 + r2 * 160;
        const [px0, py0] = arc(q * 0.42, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 40, -14, 60, 380);
        const [px1, py1] = arc(Math.max(0, q * 0.42 - 0.035), Math.cos(a) * v, Math.sin(a) * v * 0.7 - 40, -14, 60, 380);
        c.beginPath(); c.moveTo(px1, py1); c.lineTo(px0, py0);
        c.lineWidth = (2.4 + r3) * (1 - q) + 0.3; c.strokeStyle = i % 3 ? FIRE.l : FIRE.core; c.lineCap = 'round'; c.stroke();
      });
    }
    c.restore();
  };

  FX.scorch = function (c, x, y, s = 1, ember = 0, t = 0, seed = 9) {
    c.save(); c.translate(x, y); c.scale(s, s);
    // soft-edged burn: three nested blobs (light → dark) instead of one hard stamp
    D.fill(c, (c) => D.radialBlob(c, 0, 0, 34, 18, 12, (i) => 0.78 + H(seed + i * 2.3) * 0.38), 'rgba(12,10,14,0.16)');
    D.fill(c, (c) => D.radialBlob(c, 0, 0, 27, 14, 12, (i) => 0.8 + H(seed + i * 3.1) * 0.34), 'rgba(12,10,14,0.24)');
    // radial streaks (thin, tapered)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + H(seed + i) * 0.5, L = 28 + H(seed + i * 5) * 14;
      c.beginPath(); c.moveTo(Math.cos(a + 0.14) * 12, Math.sin(a + 0.14) * 7); c.lineTo(Math.cos(a) * L, Math.sin(a) * L * 0.55); c.lineTo(Math.cos(a - 0.14) * 12, Math.sin(a - 0.14) * 7);
      c.closePath(); c.fillStyle = 'rgba(12,10,14,0.22)'; c.fill();
    }
    D.fill(c, (c) => D.radialBlob(c, 0, 0, 16, 8.5, 9, (i) => 0.8 + H(seed + i * 7.7) * 0.3), 'rgba(6,5,8,0.42)');
    if (ember > 0) {
      for (let i = 0; i < 7; i++) {
        const ex = (H(seed + i * 1.7) - 0.5) * 34, ey = (H(seed + i * 2.9) - 0.5) * 16;
        const tw = ember * (0.45 + 0.55 * Math.sin((t / 1.2) * TAU * (1 + (i % 3)) + i * 1.9));
        if (tw <= 0) continue;
        D.glow(c, ex, ey, 7, FIRE.rgb, tw);
        c.beginPath(); D.circ(c, ex, ey, 1.1 + H(i) * 0.8); c.fillStyle = rgba('255,200,90', tw); c.fill();
      }
    }
    c.restore();
  };

  /* ============================================================ GOO */
  // floor decals are calmer than the living thing: pushed toward the floor's
  // dark value, a soft (not ink-black) rim, and a glossy wet highlight.
  const calm = (ramp) => {
    const dk = '#1e1c22', m = (h, t) => (typeof h === 'string' && h[0] === '#' ? D.mix(h, dk, t) : h);
    return { dd: m(ramp.dd || ramp.d, 0.3), d: m(ramp.d, 0.34), b: m(ramp.b, 0.4), l: m(ramp.l || ramp.b, 0.34), ll: ramp.ll || ramp.l };
  };
  const calmCache = new Map();
  FX.splat = function (c, x, y, v = 0, s = 1, grow = 1, ramp = P.bile) {
    const g = A.easeOutBack(A.clamp(grow), 1.4);
    if (g <= 0.01) return;
    let R0 = calmCache.get(ramp); if (!R0) { R0 = calm(ramp); calmCache.set(ramp, R0); }
    const ink = 'rgba(18,18,20,0.45)';
    const seed = 40 + (v | 0) * 23, R = 14 * s * g, F = 0.56, o = { k: 1.6 * s, h: 0.8, lw: 1.2, ink };
    const blob = (bx, by, rx, ry, n, sd, amp = 0.5) => D.solid(c, (c) => D.radialBlob(c, x + bx, y + by, rx, ry, n, (i) => 1 - amp / 2 + H(sd + i * 3.1) * amp), R0, o);
    const drop = (ang, dist, r, len) => D.solid(c, (c) => tear(c, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist * F, r, ang, len, F), R0, { k: 0.9, h: 0.5, lw: 1.1, ink });
    const dot = (bx, by, r) => (r < 1.6 ? D.fill(c, (c) => D.ell(c, x + bx, y + by, r + 0.5, (r + 0.5) * F), R0.d) : D.solid(c, (c) => D.ell(c, x + bx, y + by, r, r * F), R0, { k: 0.7, h: 0.4, lw: 1, ink }));
    const m = v % 3;
    withA(c, 0.9, () => {
      if (m === 0) {
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + H(seed + i) * 0.7; drop(a, R * (1.2 + H(seed + i * 2) * 0.45), R * (0.13 + H(seed + i * 3) * 0.09), R * (0.45 + H(seed + i * 4) * 0.35)); }
        blob(0, 0, R, R * F, 11, seed, 0.5);
        dot(R * 1.85, -R * 0.3, R * 0.11); dot(-R * 1.65, R * 0.5, R * 0.09);
      } else if (m === 1) {
        for (let i = 0; i < 4; i++) { const a = (H(seed + i) - 0.5) * 0.8; drop(a, R * (1.15 + i * 0.3), R * (0.24 - i * 0.03), R * 0.5); }
        blob(-R * 0.25, 0, R * 1.25, R * 0.8 * F, 10, seed, 0.42);
        dot(-R * 1.5, R * 0.45, R * 0.12);
      } else {
        blob(-R * 0.6, -R * 0.1, R * 0.6, R * 0.6 * F, 8, seed);
        blob(R * 0.55, R * 0.15, R * 0.5, R * 0.5 * F, 8, seed + 9);
        blob(0, R * 0.42, R * 0.42, R * 0.42 * F, 7, seed + 17);
        for (let i = 0; i < 6; i++) { const a = H(seed + i * 5) * TAU, d = R * (1.1 + H(seed + i * 7) * 0.7); dot(Math.cos(a) * d, Math.sin(a) * d * F, R * (0.06 + H(seed + i) * 0.07)); }
      }
    });
    // wet gloss
    D.glint(c, x - R * 0.36, y - R * 0.2, R * 0.26, R * 0.07, -0.18, 'rgba(255,255,255,0.42)');
    c.beginPath(); D.circ(c, x - R * 0.02, y - R * 0.26, Math.max(0.5, R * 0.05)); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill();
  };

  // organic chunks (no cubes): flesh lumps, chitin shards, goo drops
  FX.gibs = function (c, x, y, p = 0, seed = 3) {
    const ramps = [P.flesh, P.chitin, P.bile];
    const items = [];
    D.burst(13, seed, (i, r1, r2, r3) => {
      const a = -PI / 2 + (r1 - 0.5) * PI * 1.75, v = 70 + r2 * 70, gy = (r3 - 0.45) * 22;
      const [px, py, landed, tt] = arc(p * 0.8, Math.cos(a) * v * 1.25, Math.sin(a) * v - 70, -12, gy, 900);
      items.push({ i, px, py, gy, landed, rot: (landed ? tt : p * 0.8) * (r3 * 22 - 11), sz: (i % 3 === 2 ? 2.4 : 3.4) + r2 * 2.4, ramp: ramps[i % 3], kind: i % 3 });
    });
    items.sort((a, b) => a.gy - b.gy).forEach((g) => {
      D.shadow(c, x + g.px, y + g.gy + 1, g.sz, g.sz * 0.35, 0.22 * (1 - A.clamp((g.gy - g.py) / 40)));
      c.save(); c.translate(x + g.px, y + g.py); c.rotate(g.rot);
      if (g.kind === 0) D.solid(c, (c) => D.radialBlob(c, 0, 0, g.sz, g.sz * 0.78, 6, (k) => 0.78 + H(seed + g.i * 7 + k) * 0.44), g.ramp, { k: 1.1, h: 0.6, lw: 1.5 });
      else if (g.kind === 1) D.solid(c, (c) => { c.moveTo(-g.sz, g.sz * 0.35); c.quadraticCurveTo(-g.sz * 0.2, -g.sz * 1.1, g.sz, -g.sz * 0.25); c.quadraticCurveTo(g.sz * 0.2, g.sz * 0.15, -g.sz, g.sz * 0.35); c.closePath(); }, g.ramp, { k: 0.9, h: 0.6, lw: 1.4 });
      else {
        const sq = g.landed ? 1 : 0; // drops flatten when they land
        D.solid(c, (c) => D.ell(c, 0, 0, g.sz * (0.6 + sq * 0.25), g.sz * (0.6 - sq * 0.25)), g.ramp, { k: 0.8, h: 0.5, lw: 1.2 });
      }
      c.restore();
    });
  };

  /* ========================================================= GENERIC */
  FX.spawn = function (c, x, y, p = 0) {
    const open = A.easeOutBack(A.seg(p, 0, 0.32)), close = A.easeIn(A.seg(p, 0.72, 1)), k = open * (1 - close);
    const rx = 24 * k, ry = 9.5 * k, t = p * 0.8;
    if (k > 0.01) {
      D.glow(c, x, y, rx * 2, P.enemyShot.rgb, k);
      c.beginPath(); D.ell(c, x, y, rx, ry); c.fillStyle = '#0c0712'; c.fill();
      c.save(); c.beginPath(); D.ell(c, x, y, rx, ry); c.clip();
      for (let i = 0; i < 3; i++) {
        const a0 = t * 9 + (i * TAU) / 3;
        c.beginPath(); c.ellipse(x, y, rx * (0.35 + i * 0.2), ry * (0.35 + i * 0.2), 0, a0, a0 + 2.2);
        c.lineWidth = 1.8; c.strokeStyle = i === 1 ? rgba(P.acid.rgb, 0.8) : rgba(P.enemyShot.rgb, 0.85); c.stroke();
      }
      c.restore();
      c.beginPath(); D.ell(c, x, y, rx, ry); c.lineWidth = 3; c.strokeStyle = P.enemyShot.b; c.stroke();
      c.beginPath(); D.ell(c, x, y, rx + 2.4, ry + 1.4); c.lineWidth = 1.5; c.strokeStyle = P.ink; c.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const q = A.clamp(p * 1.4 - H(i * 3.3) * 0.4), a = H(i * 7.1) * TAU;
      if (q <= 0 || q >= 1) continue;
      const px = x + Math.cos(a) * rx * 0.8, py = y + Math.sin(a) * ry * 0.8 - q * 46;
      D.star(c, px, py, 2.6 * A.bump(q), i % 3 ? P.enemyShot.b : P.enemyShot.core, 4, 0.3);
    }
    const fl = A.seg(p, 0.5, 0.78);
    if (fl > 0 && fl < 1) {
      const w = 16 * A.bump(fl);
      const g = c.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, rgba(P.enemyShot.rgb, 0)); g.addColorStop(0.5, rgba('255,220,240', 0.85 * A.bump(fl))); g.addColorStop(1, rgba(P.enemyShot.rgb, 0));
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - w, y - 70, w * 2, 72); c.restore();
    }
  };

  FX.poof = function (c, x, y, p = 0, s = 1, seed = 2, ramp = POOF) {
    // pops out fast, drifts up, then DISSOLVES (alpha) — never crumbles into dots
    const ps = [];
    const pop = A.easeOutBack(A.clamp(p * 3.4), 1.8), shrink = 1 + A.easeOut(p) * 0.22; // keeps swelling so lobes stay merged
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + H(seed + i) * 0.7, d = (3 + A.easeOut(p) * (6 + H(seed + i * 3) * 4)) * s;
      const r = (5.6 + H(seed + i * 5) * 3.4) * s * pop * shrink;
      ps.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62 - A.easeOut(p) * 9 * s, r]);
    }
    ps.push([x, y - 2 - A.easeOut(p) * 9 * s, 7.4 * s * pop * shrink]);
    if (p < 0.2) D.glow(c, x, y - 4 * s, 18 * s, '255,250,240', (1 - p / 0.2) * 0.5);
    withA(c, 1 - A.smooth(A.seg(p, 0.45, 1)), () => cloud(c, ps, ramp, 1.5));
  };

  FX.sparkle = function (c, x, y, p = 0, seed = 4) {
    const rq = A.seg(p, 0, 0.6);
    if (rq < 1) { c.beginPath(); D.circ(c, x, y, 4 + A.easeOut(rq) * 20); c.lineWidth = 2.2 * (1 - rq); c.strokeStyle = rgba('255,243,218', 1 - rq); c.stroke(); }
    D.glow(c, x, y, 22, P.heroShot.rgb, 1 - p);
    for (let i = 0; i < 6; i++) {
      const d0 = H(seed + i) * 0.35, q = A.seg(p, d0, d0 + 0.55);
      if (q <= 0 || q >= 1) continue;
      const a = (i / 6) * TAU + H(seed + i * 2) * 0.6, dist = 6 + A.easeOut(q) * (12 + H(seed + i * 3) * 8);
      const sx = x + Math.cos(a) * dist, sy = y + Math.sin(a) * dist - q * 4, r = (3 + H(seed + i * 4) * 2.4) * A.bump(q);
      D.star(c, sx, sy, r, i % 2 ? P.heroShot.b : P.cream.l, 4, 0.28, q * 1.2);
    }
    if (p < 0.35) { const f = 1 - p / 0.35; D.star(c, x, y, 9 * f + 1, P.cream.l, 4, 0.22, PI / 4 * p); }
  };

  function hexLattice(c, x, y, R, size, sweep) {
    const hw = size * Math.sqrt(3);
    const rows = Math.ceil(R / (size * 1.5)) + 1, cols = Math.ceil(R / hw) + 1;
    for (let r = -rows; r <= rows; r++) for (let q = -cols; q <= cols; q++) {
      const cx = q * hw + (r & 1 ? hw / 2 : 0), cy = r * size * 1.5;
      if (Math.hypot(cx, cy) > R + size) continue;
      const proj = (cx + cy) * 0.707;
      const b = 0.1 + 0.55 * Math.max(0, 1 - Math.abs(proj - sweep) / 10);
      c.beginPath();
      for (let k = 0; k < 6; k++) { const a = PI / 6 + (k * PI) / 3; const px = x + cx + Math.cos(a) * size * 0.92, py = y + cy + Math.sin(a) * size * 0.92; k ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath(); c.strokeStyle = `rgba(214,236,255,${b})`; c.lineWidth = 0.9; c.stroke();
    }
  }
  FX.shield = function (c, x, y, R = 34, t = 0, mode = 'idle', p = 0) {
    const e = P.shield;
    if (mode === 'break') {
      const q = A.easeOut(p);
      if (p < 0.2) { const f = 1 - p / 0.2; c.beginPath(); D.circ(c, x, y, R * (1 + 0.1 * f)); c.fillStyle = rgba('214,236,255', 0.55 * f); c.fill(); D.glow(c, x, y, R * 1.8, e.rgb, f); }
      if (p < 0.5) { const rq = p / 0.5; c.beginPath(); D.circ(c, x, y, R * (1 + rq * 0.5)); c.lineWidth = 3 * (1 - rq); c.strokeStyle = rgba('214,236,255', 1 - rq); c.stroke(); }
      // glassy hex-plate shards: translucent fill, bright edge, no ink
      D.burst(12, 21, (i, r1, r2, r3) => {
        const a = (i / 12) * TAU + r1 * 0.4, d = R * (0.85 + q * (0.7 + r2 * 0.8));
        const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d + p * p * 18, sz = (4 + r3 * 4) * (1 - p * 0.5);
        withA(c, 1 - A.seg(p, 0.45, 1), () => { c.save(); c.translate(sx, sy); c.rotate(a + p * (r1 - 0.5) * 12);
          c.beginPath(); D.poly(c, [-sz, -sz * 0.5, sz, -sz * 0.2, -sz * 0.2, sz * 0.8]);
          c.fillStyle = rgba(e.rgb, 0.45); c.fill(); c.lineWidth = 1.3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(230,244,255,0.95)'; c.stroke();
          c.restore(); });
      });
      return;
    }
    const hit = mode === 'hit' ? 1 - p : 0;
    const wob = mode === 'hit' ? 1 + 0.06 * A.wobble(p * 0.5, 3, 5) : 1 + 0.015 * Math.sin((t / 1.2) * TAU);
    const Rr = R * wob;
    D.glow(c, x, y, Rr * 1.5, e.rgb, 0.35 + hit * 0.6);
    const g = c.createRadialGradient(x, y, Rr * 0.2, x, y, Rr);
    g.addColorStop(0, rgba(e.rgb, 0.04 + hit * 0.15)); g.addColorStop(0.75, rgba(e.rgb, 0.12 + hit * 0.2)); g.addColorStop(1, rgba('180,220,255', 0.42 + hit * 0.3));
    c.beginPath(); D.circ(c, x, y, Rr); c.fillStyle = g; c.fill();
    c.save(); c.beginPath(); D.circ(c, x, y, Rr); c.clip();
    hexLattice(c, x, y, Rr, 6.2, -Rr * 1.6 + ((t / 1.2) % 1) * Rr * 3.2);
    if (mode === 'hit') {
      for (let i = 0; i < 3; i++) { const q = A.clamp(p * 1.4 - i * 0.18); if (q <= 0 || q >= 1) continue; c.beginPath(); D.circ(c, x + Rr * 0.75, y - Rr * 0.2, 4 + q * Rr * 1.1); c.lineWidth = 2.6 * (1 - q); c.strokeStyle = rgba('230,244,255', 1 - q); c.stroke(); }
    }
    c.restore();
    c.beginPath(); D.circ(c, x, y, Rr); c.lineWidth = 2.2; c.strokeStyle = rgba('200,230,255', 0.85); c.stroke();
    c.beginPath(); c.arc(x, y, Rr - 4, PI * 1.08, PI * 1.42); c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();
    c.beginPath(); c.arc(x, y, Rr - 4, PI * 1.5, PI * 1.56); c.stroke();
    if (mode === 'hit' && p < 0.3) D.star(c, x + Rr * 0.82, y - Rr * 0.22, 9 * (1 - p / 0.3), '#ffffff', 4, 0.25);
  };

  /** hitSpark(c,x,y,p,kind[,ang]) — with ang it becomes a directional slash:
   *  a lens streak across the hit + sparks spraying ON along the shot. */
  FX.hitSpark = function (c, x, y, p = 0, kind = 'white', ang = null) {
    const col = kind === 'hero' ? P.heroShot : kind === 'enemy' ? P.enemyShot : { b: P.cream.l, core: '#ffffff', rgb: '255,243,218' };
    const k = 1 - p, q = A.easeOut(p);
    D.glow(c, x, y, 16 * k + 4, col.rgb, k);
    if (ang != null) {
      const f = 1 - A.easeOut(A.seg(p, 0, 0.5));
      c.save(); c.translate(x, y); c.rotate(ang + PI / 2);
      // perpendicular streak (the "slash")
      if (f > 0) { c.beginPath(); c.moveTo(0, -12 * f - 3); c.quadraticCurveTo(2.2 * f, 0, 0, 12 * f + 3); c.quadraticCurveTo(-2.2 * f, 0, 0, -12 * f - 3); c.fillStyle = col.core; c.fill(); }
      c.restore();
      D.burst(5, 17, (i, r1, r2, r3) => {
        const a = ang + (r1 - 0.5) * 1.5, d0 = 2 + q * (8 + r2 * 12), d1 = d0 + (5 + r3 * 6) * k;
        c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1);
        c.lineWidth = 2.2 * k + 0.3; c.strokeStyle = i % 2 ? col.b : col.core; c.lineCap = 'round'; c.stroke();
      });
      D.star(c, x, y, 2 + 6 * k, col.core, 4, 0.25, ang + PI / 4);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + PI / 4 + 0.2, d0 = 3 + q * 7, d1 = d0 + 9 * k;
      c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1);
      c.lineWidth = 2.4 * k + 0.3; c.strokeStyle = col.b; c.lineCap = 'round'; c.stroke();
    }
    D.star(c, x, y, 3 + 8 * k, col.core, 4, 0.25);
  };

  FX.shockwave = function (c, x, y, p = 0, R = 60) {
    const q = A.easeOut(p), r = 6 + q * R, k = 1 - p;
    c.beginPath(); D.ell(c, x, y, r + 3, (r + 3) * 0.5); c.lineWidth = 9 * k; c.strokeStyle = rgba('10,8,14', 0.3 * k); c.stroke();
    c.beginPath(); D.ell(c, x, y, r, r * 0.5); c.lineWidth = 3.6 * k; c.strokeStyle = rgba('255,243,218', 0.9 * k); c.stroke();
    c.beginPath(); D.ell(c, x, y, r - 4, (r - 4) * 0.5); c.lineWidth = 1.4 * k; c.strokeStyle = rgba('255,255,255', 0.6 * k); c.stroke();
    if (p < 0.55) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + H(i * 3.3) * 0.9, rr = r * (0.92 + H(i * 1.7) * 0.12), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.5;
      withA(c, 1 - p / 0.55, () => puff(c, px, py - 2 - p * 6, (2.2 + H(i * 5.9) * 2.4) * A.easeOutBack(A.clamp(p * 5)), DUST, 1.3));
    }
  };

  FX.charge = function (c, x, y, p = 0, t = 0) {
    const e = P.heroShot;
    const rr = 30 * (1 - p);
    if (rr > 2) { c.beginPath(); D.circ(c, x, y, rr); c.lineWidth = 1.6; c.strokeStyle = rgba(e.rgb, 0.25 + 0.6 * p); c.stroke(); }
    for (let i = 0; i < 12; i++) {
      const q = (p + i / 12) % 1, a = (i / 12) * TAU * 1.618 + t * 1.3, d = (1 - A.easeIn(q)) * 36 + 4;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, L = 5 + 6 * q;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * L, py - Math.sin(a) * L);
      c.lineWidth = 1.8; c.strokeStyle = rgba(i % 3 ? e.rgb : '255,251,232', A.bump(q)); c.lineCap = 'round'; c.stroke();
    }
    const r = 3 + 5 * p + 0.6 * Math.sin(t * 40);
    D.orb(c, x, y, r, e, 0.6 + 0.4 * p);
  };

  FX.roomClear = function (c, x, y, p = 0, s = 1) {
    if (s !== 1) { c.save(); c.translate(x, y); c.scale(s, s); FX.roomClear(c, 0, 0, p, 1); c.restore(); return; }
    const e = P.heroShot, q = A.easeOut(A.seg(p, 0, 0.6));
    D.glow(c, x, y, 110 * (1 - p) + 20, e.rgb, 0.8 * (1 - p));
    // rays
    withA(c, 1 - A.seg(p, 0.3, 1), () => {
      c.save(); c.translate(x, y); c.rotate(p * 0.8); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        c.rotate(TAU / 12); const L = 50 + 80 * q * (i % 2 ? 0.7 : 1);
        c.beginPath(); c.moveTo(0, -4); c.lineTo(L, -1); c.lineTo(L, 1); c.lineTo(0, 4); c.closePath(); c.fillStyle = rgba(e.rgb, 0.45); c.fill();
      }
      c.restore();
    });
    for (let i = 0; i < 2; i++) {
      const rq = A.seg(p, i * 0.12, 0.6 + i * 0.12);
      if (rq <= 0 || rq >= 1) continue;
      c.beginPath(); D.circ(c, x, y, 10 + A.easeOut(rq) * (110 - i * 30)); c.lineWidth = 5 * (1 - rq); c.strokeStyle = rgba(i ? '255,243,218' : e.rgb, 1 - rq); c.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const d0 = H(i * 2.2) * 0.4, sq = A.seg(p, d0, d0 + 0.5);
      if (sq <= 0 || sq >= 1) continue;
      const a = H(i * 5.5) * TAU, d = 30 + H(i * 1.1) * 70;
      D.star(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 4.5 * A.bump(sq), i % 2 ? P.cream.l : e.b, 4, 0.26);
    }
    if (p < 0.15) { const f = 1 - p / 0.15; withA(c, f, () => { D.star(c, x, y, 40, e.b, 8, 0.3, 0.1); D.star(c, x, y, 26, P.cream.l, 8, 0.34, 0.1 + PI / 8); }); c.beginPath(); D.circ(c, x, y, 6 + 8 * f); c.fillStyle = rgba('255,255,248', f); c.fill(); }
  };

  FX.lightning = function (c, x1, y1, x2, y2, t = 0, seed = 1) {
    const step = Math.floor(t / 0.075), L = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    const n = Math.max(4, Math.round(L / 12));
    const pts = [[0, 0]];
    for (let i = 1; i < n; i++) pts.push([(i / n) * L, (H(seed + i * 3.1 + step * 7.7) - 0.5) * 18 * Math.sin((i / n) * PI) + 2]);
    pts.push([L, 0]);
    const branches = [];
    for (let b = 0; b < 2; b++) {
      const k = 1 + Math.floor(H(seed + b * 9 + step) * (n - 2)), [bx, by] = pts[k], dir = H(seed + b * 4 + step) > 0.5 ? 1 : -1;
      const bp = [[bx, by]]; for (let j = 1; j <= 3; j++) bp.push([bx + j * 7, by + dir * j * 6 + (H(seed + j + b + step) - 0.5) * 6]);
      branches.push(bp);
    }
    c.save(); c.translate(x1, y1); c.rotate(ang);
    const stroke = (ps, lw, col) => { c.beginPath(); ps.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
    c.save(); c.globalCompositeOperation = 'lighter';
    stroke(pts, 9, rgba(BOLT.rgb, 0.28)); branches.forEach((b) => stroke(b, 6, rgba(BOLT.rgb, 0.22)));
    c.restore();
    stroke(pts, 3.4, BOLT.d); branches.forEach((b) => stroke(b, 2.2, BOLT.d));
    stroke(pts, 1.5, BOLT.core); branches.forEach((b) => stroke(b, 1, BOLT.core));
    c.restore();
    [[x1, y1], [x2, y2]].forEach(([px, py]) => { D.glow(c, px, py, 12, BOLT.rgb, 1); D.star(c, px, py, 5 + 1.5 * Math.sin(t * 50), BOLT.core, 4, 0.3, step); });
  };

  /* ========================================================== STATUS */
  FX.status = function (c, x, y, kind = 'freeze', t = 0, R = 18) {
    if (kind === 'freeze') {
      D.glow(c, x, y, R * 2.1, '160,225,255', 0.55);
      // translucent ice shell
      const shell = (c) => D.rpoly(c, [x - R * 1.05, y + R * 0.75, x - R * 1.15, y - R * 0.35, x - R * 0.55, y - R * 1.25, x + R * 0.45, y - R * 1.3, x + R * 1.15, y - R * 0.45, x + R * 1.05, y + R * 0.75], [4, 6, 6, 6, 6, 4]);
      c.beginPath(); shell(c); c.fillStyle = 'rgba(170,225,255,0.26)'; c.fill();
      D.clipTo(c, shell, (c) => {
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.moveTo(x - R * 0.9, y - R * 0.2); c.lineTo(x - R * 0.45, y - R * 1.1); c.lineTo(x - R * 0.25, y - R * 1.1); c.lineTo(x - R * 0.7, y - R * 0.1); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(x - R * 0.55, y + R * 0.3); c.lineTo(x - R * 0.1, y - R * 0.55); c.lineTo(x, y - R * 0.5); c.lineTo(x - R * 0.45, y + R * 0.35); c.closePath(); c.fill();
      });
      D.stroke(c, shell, 'rgba(225,246,255,0.95)', 1.6);
      // crystals at the base, pointing outward
      const cr = [[-0.95, 0.72, 0.9, -2.45], [-0.45, 0.82, 1.15, -1.95], [0.15, 0.82, 1.0, -1.35], [0.75, 0.74, 1.05, -0.85], [1.12, 0.3, 0.7, -0.35]];
      cr.forEach(([cx, cy, sz, a]) => {
        const L = R * 0.8 * sz, w = R * 0.2 * sz;
        c.save(); c.translate(x + cx * R, y + cy * R); c.rotate(a);
        lit(a, () => D.solid(c, (c) => D.poly(c, [-2, 0, L * 0.18, -w, L * 0.78, -w * 0.62, L, 0, L * 0.78, w * 0.62, L * 0.18, w]), ICE, { k: 1.2, h: 0.8, lw: 1.6,
          decal: (c) => { c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke(); } }));
        c.restore();
      });
      for (let i = 0; i < 3; i++) { const q = (t / 1 + i / 3) % 1; D.star(c, x + (H(i * 3) - 0.5) * R * 2, y + (H(i * 7) - 0.7) * R * 1.8, 3.4 * A.bump(q), '#ffffff', 4, 0.25); }
    } else if (kind === 'poison') {
      D.glow(c, x, y, R * 1.8, P.acid.rgb, 0.4);
      for (let i = 0; i < 9; i++) {
        const q = (t / 1 + H(i * 2.7)) % 1, bx = x + (H(i * 5.3) - 0.5) * R * 1.8 + Math.sin(q * 8 + i) * 2, by = y + R * 0.2 - q * R * 2.2;
        const br = (2.2 + H(i) * 2.4) * A.bump(Math.min(1, q * 1.2));
        if (br < 0.3) continue;
        c.beginPath(); D.circ(c, bx, by, br); c.fillStyle = i % 2 ? P.acid.b : P.bile.l; c.fill(); c.lineWidth = 1.1; c.strokeStyle = P.ink; c.stroke();
        c.beginPath(); D.circ(c, bx - br * 0.35, by - br * 0.35, br * 0.32); c.fillStyle = P.acid.core; c.fill();
      }
      for (let i = 0; i < 2; i++) {
        const q = (t / 1 + i * 0.5) % 1, dx = x + (i ? R * 0.5 : -R * 0.6), dy = y + R * 0.4 + A.easeIn(q) * R * 0.7;
        withA(c, 1 - A.seg(q, 0.8, 1), () => D.solid(c, (c) => tear(c, dx, dy, 1.8, PI / 2, 4), { d: P.acid.d, b: P.acid.b, l: P.acid.core }, { k: 0.6, h: 0.4, lw: 1.1 }));
      }
    } else {
      D.glow(c, x, y - R * 0.3, R * 2, FIRE.rgb, 0.6 + 0.15 * Math.sin(t * 20));
      const spots = [[-0.6, 0.1, 0.85], [0.05, -0.3, 1.15], [0.65, 0.05, 0.8], [-0.2, 0.45, 0.6]];
      spots.forEach(([fx, fy, sz], i) => {
        const fl = 1 + 0.18 * Math.sin((t / 1) * TAU * 3 + i * 2) + 0.08 * Math.sin((t / 1) * TAU * 7 + i);
        flame(c, x + fx * R, y + fy * R, 4.2 * sz, 13 * sz * fl, Math.sin((t / 1) * TAU * 2 + i) * 2.4 * sz);
      });
      for (let i = 0; i < 5; i++) { const q = (t / 1 + H(i * 4.1)) % 1; const ex = x + (H(i * 6.6) - 0.5) * R * 1.6 + Math.sin(q * 9) * 3, ey = y - R * 0.4 - q * R * 1.6; c.beginPath(); D.circ(c, ex, ey, 1.2 * (1 - q) + 0.3); c.fillStyle = rgba('255,210,110', 1 - q); c.fill(); }
    }
  };

  FX.homing = function (c, x, y, p = 0) {
    const path = (q) => [x - 56 + q * 112, y + Math.sin(q * TAU * 1.1) * 16 * (1 - q * 0.4)];
    const N = 14;
    for (let i = N; i >= 1; i--) {
      const q = p - i * 0.022; if (q < 0) continue;
      const [px, py] = path(q), k = 1 - i / N;
      c.beginPath(); D.circ(c, px, py, 0.8 + 3 * k); c.fillStyle = rgba(P.heroShot.rgb, 0.15 + 0.6 * k); c.fill();
    }
    const [hx, hy] = path(p), [nx, ny] = path(Math.min(1, p + 0.01));
    FX.shot(c, hx, hy, Math.atan2(ny - hy, nx - hx), 'hero', p * 0.6);
    D.star(c, hx + 9 * Math.cos(Math.atan2(ny - hy, nx - hx)), hy + 9 * Math.sin(Math.atan2(ny - hy, nx - hx)), 2.2 + Math.sin(p * 40), P.cream.l, 4, 0.3);
  };

  FX.reticle = function (c, x, y, t = 0, R = 26) {
    const spin = t * 1.6, pulse = 1 + 0.06 * Math.sin(t * TAU * 2);
    D.glow(c, x, y, R * 1.3, P.heroShot.rgb, 0.4);
    c.save(); c.translate(x, y); c.scale(1, 0.55);
    c.beginPath(); D.circ(c, 0, 0, R * pulse); c.lineWidth = 4.2; c.strokeStyle = P.ink; c.stroke();
    c.lineWidth = 2.2; c.strokeStyle = P.heroShot.b; c.stroke();
    c.beginPath(); D.circ(c, 0, 0, R * 0.55); c.setLineDash([5, 4]); c.lineDashOffset = -t * 20; c.lineWidth = 1.6; c.strokeStyle = rgba(P.heroShot.rgb, 0.85); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * PI) / 2;
      c.beginPath(); c.moveTo(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3)); c.lineTo(Math.cos(a) * (R + 11), Math.sin(a) * (R + 11));
      c.lineWidth = 5; c.strokeStyle = P.ink; c.lineCap = 'round'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = P.cream.l; c.stroke();
    }
    c.restore();
    const blink = Math.sin(t * TAU * 3) > 0 ? 1 : 0.35;
    D.glow(c, x, y, 9, P.alarm.rgb, blink);
    c.beginPath(); D.ell(c, x, y, 3, 1.8); c.fillStyle = blink > 0.5 ? P.alarm.l : P.alarm.d; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.ink; c.stroke();
  };

  FX.strike = function (c, x, y, p = 0) {
    const grow = A.easeOut(A.seg(p, 0, 0.14)), fade = A.seg(p, 0.45, 0.9);
    const W = (3 + 16 * grow) * (1 - fade);
    if (p < 0.12) FX.reticle(c, x, y, p * 4, 26 * (1 - p / 0.12 * 0.4));
    if (W > 0.3) {
      const g = c.createLinearGradient(x - W * 2, 0, x + W * 2, 0);
      g.addColorStop(0, rgba(P.heroShot.rgb, 0)); g.addColorStop(0.3, rgba(P.heroShot.rgb, 0.6)); g.addColorStop(0.5, 'rgba(255,252,236,1)'); g.addColorStop(0.7, rgba(P.heroShot.rgb, 0.6)); g.addColorStop(1, rgba(P.heroShot.rgb, 0));
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - W * 2, y - 230, W * 4, 232); c.restore();
      c.beginPath(); c.rect(x - W * 0.35, y - 230, W * 0.7, 232); c.fillStyle = 'rgba(255,255,250,0.95)'; c.fill();
    }
    const hit = A.seg(p, 0.1, 0.75);
    if (hit > 0 && hit < 1) {
      FX.shockwave(c, x, y, hit, 56);
      D.glow(c, x, y, 70 * (1 - hit), P.heroShot.rgb, 1 - hit);
      c.beginPath(); D.ell(c, x, y, 22 * (1 - hit) + 4, (22 * (1 - hit) + 4) * 0.5); c.fillStyle = rgba('255,250,232', 1 - hit); c.fill();
    }
    if (p > 0.35) withA(c, 1 - A.seg(p, 0.75, 1), () => {
      const sq = A.seg(p, 0.35, 1);
      for (let i = 0; i < 4; i++) puff(c, x + (i - 1.5) * 10, y - 6 - sq * (16 + i * 4), (4 + i % 2 * 2) * (0.6 + sq * 0.6), SMOKE, 1.7);
    });
  };

  FX.doorDust = function (c, x, y, p = 0, seed = 6) {
    const ps = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1, d = A.easeOut(p) * (14 + H(seed + i) * 22), r = (3.4 + H(seed + i * 3) * 3) * A.easeOutBack(A.clamp(p * 3)) * (1 - p * 0.55);
      ps.push({ x: x + side * (6 + d) + (H(seed + i * 5) - 0.5) * 8, y: y - 2 - H(seed + i * 7) * 6 - p * 6, r });
    }
    ps.sort((a, b) => a.y - b.y);
    withA(c, 1 - A.seg(p, 0.6, 1), () => cloud(c, ps.map((q) => [q.x, q.y, q.r]), DUST, 1.5));
    D.burst(5, seed * 3, (i, r1, r2) => {
      const vx = (r1 - 0.5) * 140, [px, py] = arc(p * 0.5, vx, -60 - r2 * 50, -4, 2, 520);
      withA(c, 1 - A.seg(p, 0.7, 1), () => D.solid(c, (c) => D.circ(c, x + px, y + py, 1.3 + r2), DUST, { k: 0.6, h: 0, lw: 1.1 }));
    });
  };

  FX.dmgNumber = function (c, x, y, value = 12, p = 0, crit = false) {
    const pop = p < 0.16 ? A.easeOutBack(p / 0.16, 3) : 1;
    const sz = (crit ? 17 : 13) * pop * (1 - 0.15 * A.seg(p, 0.6, 1));
    const yy = y - A.easeOut(p) * 22;
    if (sz < 3) return;
    withA(c, 1 - A.seg(p, 0.72, 1), () => {
      c.save(); c.translate(x + (crit ? Math.sin(p * 60) * (1 - p) * 1.5 : 0), yy); if (crit) c.rotate(-0.08);
      D.label(c, String(value) + (crit ? '!' : ''), 0, 0, Math.max(1, sz), crit ? P.heroShot.b : P.cream.l);
      c.restore();
    });
  };

  /* ======================================================= REGISTRY */
  const reg = (id, name, role, box, states, draw) => ART.register({ id, cat: 'fx', name, role, box, states, draw });
  const ang = (s) => (s.angle != null ? s.angle : 0);

  reg('fx.shot_hero', 'Hero Round', 'Player projectile — gold is always the player. normal / big / charged.', [-42, -22, 24, 22],
    { normal: { dur: 0.4, frames: 4 }, big: { dur: 0.4, frames: 4 }, charged: { dur: 0.5, frames: 6 } },
    (c, s) => FX.shot(c, 0, 0, ang(s), s.state === 'normal' ? 'hero' : 'hero_' + s.state, s.t));
  reg('fx.shot_hero_impact', 'Hero Round Impact', 'Splash when a player round hits a wall, obstacle or enemy.', [-30, -30, 30, 30],
    { pop: { dur: 0.3, loop: false, frames: 6 }, floor: { dur: 0.32, loop: false, frames: 6 }, deflect: { dur: 0.3, loop: false, frames: 6 } },
    (c, s) => FX.impact(c, 0, 0, 'hero', s.p, 1, 0, s.state === 'pop' ? 'wall' : s.state));
  reg('fx.shot_enemy', 'Bio-Plasma Shot', 'Enemy projectile — magenta with a dark rim. normal / big.', [-36, -20, 20, 20],
    { normal: { dur: 0.4, frames: 4 }, big: { dur: 0.4, frames: 4 } },
    (c, s) => FX.shot(c, 0, 0, ang(s) || PI, s.state === 'normal' ? 'enemy' : 'enemy_big', s.t));
  reg('fx.shot_enemy_impact', 'Bio-Plasma Impact', 'Enemy shot bursting on a wall or the player.', [-30, -30, 30, 30],
    { pop: { dur: 0.3, loop: false, frames: 6 }, floor: { dur: 0.32, loop: false, frames: 6 } },
    (c, s) => FX.impact(c, 0, 0, 'enemy', s.p, 2, PI, s.state === 'pop' ? 'wall' : s.state));
  reg('fx.acid_glob', 'Acid Glob', 'Lobbed alien spit. Lands and leaves an acid puddle.', [-26, -18, 18, 18],
    { fly: { dur: 0.4, frames: 6 } }, (c, s) => FX.glob(c, 0, 0, ang(s) || -0.25, s.t));
  reg('fx.acid_puddle', 'Acid Puddle', 'Floor hazard decal: spreads, bubbles, evaporates.', [-36, -20, 36, 20],
    { spread: { dur: 0.4, loop: false, frames: 6 }, idle: { dur: 1.2, frames: 12 }, fade: { dur: 0.6, loop: false, frames: 6 } },
    (c, s) => FX.puddle(c, 0, 0, 1, s.state === 'idle' ? s.t : 0.3, s.state === 'spread' ? s.p : 1, s.state === 'fade' ? s.p : 0));
  reg('fx.laser', 'Lance Beam', 'Continuous player beam. start / mid (64u tile) / end pieces loop seamlessly.', [-30, -40, 190, 40],
    { beam: { dur: 0.4, frames: 8 }, start: { dur: 0.4, frames: 8 }, mid: { dur: 0.4, frames: 8 }, end: { dur: 0.4, frames: 8 } },
    (c, s) => {
      const e = P.heroShot;
      if (s.state === 'beam') return FX.laser(c, 0, 0, 160, 0, s.t, 1);
      if (s.state === 'start') { beamBody(c, 0, 40, s.t, 1, e); return beamStart(c, 0, 0, s.t, 1, e); }
      if (s.state === 'mid') return beamBody(c, 0, 64, s.t, 1, e);
      beamBody(c, 0, 40, s.t, 1, e); beamEnd(c, 40, 0, s.t, 1, e);
    });
  reg('fx.rocket', 'Rocket', 'Explosive player round with smoke trail.', [-86, -24, 22, 24],
    { fly: { dur: 0.5, frames: 8 } }, (c, s) => FX.rocket(c, 0, 0, ang(s), s.t, true));
  reg('fx.explosion', 'Grenade Blast', 'Grenade / rocket / volatile-enemy explosion. Damages everything nearby.', [-84, -96, 84, 50],
    { blast: { dur: 0.65, loop: false, frames: 12 } }, (c, s) => FX.explosion(c, 0, 0, s.p, 1, 5));
  reg('fx.scorch', 'Scorch Mark', 'Floor decal left by explosions. fresh embers / cold.', [-46, -26, 46, 26],
    { fresh: { dur: 1.2, frames: 8 }, cold: { dur: 1, frames: 1 } }, (c, s) => FX.scorch(c, 0, 0, 1, s.state === 'fresh' ? 1 : 0, s.t));
  reg('fx.splat', 'Bile Splat', 'Alien goo floor decals (3 variants) + spawn splash.', [-44, -26, 44, 26],
    { a: { dur: 1, frames: 1 }, b: { dur: 1, frames: 1 }, c: { dur: 1, frames: 1 }, splash: { dur: 0.35, loop: false, frames: 6 } },
    (c, s) => FX.splat(c, 0, 0, { a: 0, b: 1, c: 2, splash: 0 }[s.state], 1, s.state === 'splash' ? s.p : 1));
  reg('fx.gibs', 'Gibs', 'Alien chunks + goo drops on death. Land and stay.', [-60, -70, 60, 20],
    { burst: { dur: 0.8, loop: false, frames: 10 } }, (c, s) => FX.gibs(c, 0, 0, s.p, 3));
  reg('fx.spawn_portal', 'Spawn Rift', 'Where enemies enter a room (twitches open, flash, closes).', [-40, -76, 40, 20],
    { open: { dur: 0.8, loop: false, frames: 10 } }, (c, s) => FX.spawn(c, 0, 0, s.p));
  reg('fx.poof', 'Smoke Poof', 'Generic appear/vanish puff (pickups, familiars, obstacles).', [-30, -34, 30, 22],
    { poof: { dur: 0.45, loop: false, frames: 7 } }, (c, s) => FX.poof(c, 0, 0, s.p, 1, 2));
  reg('fx.sparkle', 'Pickup Sparkle', 'Collect flash for pickups and items.', [-34, -34, 34, 34],
    { pop: { dur: 0.5, loop: false, frames: 7 } }, (c, s) => FX.sparkle(c, 0, 0, s.p, 4));
  reg('fx.shield_bubble', 'Shield Bubble', 'Damage-block bubble. idle / hit ripple / break into shards.', [-62, -62, 62, 62],
    { idle: { dur: 1.2, frames: 8 }, hit: { dur: 0.35, loop: false, frames: 6 }, break: { dur: 0.55, loop: false, frames: 8 } },
    (c, s) => FX.shield(c, 0, 0, 34, s.state === 'idle' ? s.t : 0.3, s.state, s.p));
  reg('fx.hit_spark', 'Hit Spark', 'Tiny contact flash on any hit. white / hero / enemy.', [-22, -22, 22, 22],
    { white: { dur: 0.2, loop: false, frames: 4 }, hero: { dur: 0.2, loop: false, frames: 4 }, enemy: { dur: 0.2, loop: false, frames: 4 }, slash: { dur: 0.22, loop: false, frames: 5 } },
    (c, s) => (s.state === 'slash' ? FX.hitSpark(c, 0, 0, s.p, 'hero', -0.3) : FX.hitSpark(c, 0, 0, s.p, s.state)));
  reg('fx.shockwave', 'Shockwave', 'Floor ring for slams, landings and leaps.', [-72, -40, 72, 40],
    { ring: { dur: 0.5, loop: false, frames: 7 } }, (c, s) => FX.shockwave(c, 0, 0, s.p, 60));
  reg('fx.charge_up', 'Charge Up', 'Energy gathering for charged shots (loops while held).', [-42, -42, 42, 42],
    { gather: { dur: 1, frames: 10 } }, (c, s) => FX.charge(c, 0, 0, s.p, s.t));
  reg('fx.room_clear', 'Room Clear', 'Burst when the last enemy dies and doors unlock.', [-130, -130, 130, 130],
    { burst: { dur: 1.2, loop: false, frames: 10 } }, (c, s) => FX.roomClear(c, 0, 0, s.p));
  reg('fx.lightning', 'Arc Chain', 'Chain lightning jumping between targets (re-strikes every 0.075s).', [-70, -24, 70, 24],
    { arc: { dur: 0.3, frames: 4 } }, (c, s) => FX.lightning(c, -60, 0, 60, 0, s.t, 1));
  reg('fx.status', 'Status Overlays', 'Drawn over an enemy: freeze / poison / burn.', [-34, -50, 34, 34],
    { freeze: { dur: 1, frames: 8 }, poison: { dur: 1, frames: 8 }, burn: { dur: 1, frames: 8 } },
    (c, s) => FX.status(c, 0, 0, s.state, s.t, 18));
  reg('fx.homing_trail', 'Seeker Trail', 'Homing round curving toward its target.', [-72, -30, 72, 30],
    { seek: { dur: 1, frames: 8 } }, (c, s) => FX.homing(c, 0, 0, s.p));
  reg('fx.orbital', 'Orbital Strike', 'Target reticle on the floor, then the beam comes down.', [-72, -236, 72, 44],
    { reticle: { dur: 1, frames: 8 }, strike: { dur: 0.7, loop: false, frames: 10 } },
    (c, s) => (s.state === 'reticle' ? FX.reticle(c, 0, 0, s.t) : FX.strike(c, 0, 0, s.p)));
  reg('fx.door_dust', 'Door Dust', 'Dust kicked out when doors slam shut / open.', [-52, -30, 52, 14],
    { puff: { dur: 0.5, loop: false, frames: 7 } }, (c, s) => FX.doorDust(c, 0, 0, s.p, 6));
  reg('fx.damage_number', 'Damage Number', 'Optional damage pop. normal / crit.', [-24, -40, 24, 12],
    { normal: { dur: 0.7, loop: false, frames: 7 }, crit: { dur: 0.8, loop: false, frames: 7 } },
    (c, s) => FX.dmgNumber(c, 0, 0, s.state === 'crit' ? 48 : 12, s.p, s.state === 'crit'));
})();
