/* =====================================================================
   SERVICE WORKER: PROJECT: RANGER as an installable app that plays offline (PWA).
   mobile.html and game.html register it on a real (https) host. On localhost it is off unless the
   page is opened with ?sw=1 (so editing never fights a cache); ?sw=0 removes it.

   The CORE set: mobile.html (the app) and game.html, index.html, the app manifest, the
   icons, both script manifests, every script they list, both touch layers and the rest of
   src/mobile/. It is kept whole in a cache named ranger-core-<time>, and a set is used only
   once every file is in it (READY).

     install   downloads the first set. From then on the game starts with no signal.
     fetch     CORE files come straight from the ready set (no waiting on the network).
               Anything else (tools, the art bible, ...) is network first, falling back
               to the last copy when offline.
     refresh   mobile.html and game.html post 'refresh' once the game has loaded. The worker downloads
               the set again in the background (revalidated, so unchanged files are
               cheap) and swaps it in only if every file came back. A pushed update
               shows up on the next launch, all at once: never half old, half new.
   ===================================================================== */
const PREFIX = 'ranger-core-', EXTRA = 'ranger-extra', READY = './__ready__';
const MANIFESTS = ['./src/manifest.js', './src/game/manifest.js'];
const BASE = [
  './mobile.html', './game.html', './index.html', './manifest.webmanifest', './src/game/touch.js',
  './src/mobile/floor.js', './src/mobile/camera.js', './src/mobile/touch.js', './src/mobile/aim.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
];
const abs = (p) => new URL(p, self.registration.scope).href;
// the cache key for a request: no ?query or #hash, and a folder means its index.html
const keyOf = (u) => { const x = new URL(u); x.search = ''; x.hash = ''; if (x.pathname.endsWith('/')) x.pathname += 'index.html'; return x.href; };
// every 'path.js' a script manifest lists (they are relative to src/)
const scriptsIn = (text) => [...text.matchAll(/'([\w./-]+\.js)'/g)].map((m) => './src/' + m[1]);
// a followed redirect can't answer a page load: keep just the body and headers
const plain = async (r) => (r.redirected ? new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers }) : r);

let current = null; // the ready set in use
async function readySet() {
  if (current && (await caches.has(current))) return current;
  current = null;
  const names = (await caches.keys()).filter((n) => n.startsWith(PREFIX)).sort().reverse();
  for (const n of names) if (await (await caches.open(n)).match(abs(READY))) return (current = n);
  return null;
}

let busy = null;
function refresh() {
  if (busy) return busy;
  busy = (async () => {
    const get = async (p) => { const r = await fetch(abs(p), { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return plain(r); };
    const got = new Map();
    for (const p of MANIFESTS) got.set(p, await get(p));
    const list = new Set(BASE);
    for (const p of MANIFESTS) scriptsIn(await got.get(p).clone().text()).forEach((s) => list.add(s));
    await Promise.all([...list].filter((p) => !got.has(p)).map(async (p) => got.set(p, await get(p))));
    const name = PREFIX + Date.now(), c = await caches.open(name);
    try {
      await Promise.all([...got].map(([p, r]) => c.put(abs(p), r)));
      await c.put(abs(READY), new Response(String(got.size)));
    } catch (err) { await caches.delete(name); throw err; }
    current = name;
    for (const n of await caches.keys()) if (n.startsWith(PREFIX) && n !== name) await caches.delete(n);
  })().finally(() => { busy = null; });
  return busy;
}

self.addEventListener('install', (e) => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'refresh') e.waitUntil(refresh().catch(() => {})); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const key = keyOf(req.url), set = await readySet();
    const core = set && (await caches.open(set));
    const hit = core && (await core.match(key));
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r.ok && r.type === 'basic') { const copy = await plain(r.clone()); (await caches.open(EXTRA)).put(key, copy); }
      return r;
    } catch (err) {
      const old = await (await caches.open(EXTRA)).match(key);
      if (old) return old;
      const app = req.mode === 'navigate' && core && (await core.match(abs('./mobile.html')));
      if (app) return app; // offline, on a page we never saved: the app instead
      throw err;
    }
  })());
});
