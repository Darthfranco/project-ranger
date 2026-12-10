# PROJECT: RANGER — Art Bible

A room-by-room twin-stick roguelike: a chibi space marine fights through an alien-infested
station, one locked room at a time. This repo holds the **art direction, every asset, and a
playable sandbox room**. All of it is vector art drawn in code.

## Run it

Open `game.html` in Chrome (double-click works), or serve the folder:

```bash
python3 -m http.server 8765
```

- `game.html`: **the game**. Pick a marine on the title screen and press Enter. Five floors of procedurally
  generated rooms with a boss on each: Hangar → Mines or Reactor → two of Slag Foundry / Cryo Vault / Spore
  Garden → the Hive, where the Hive Queen waits (see "Floors, doors and keys").
  WASD to move, arrow keys to shoot, E for a grenade, Space for the active item, Esc to pause, Tab for stats, M to mute.
  Gamepads work too. `game.html?seed=123` starts a fixed-seed run.
- `mobile.html`: **the mobile version** (see below): the same game with all-new, bigger maps and a zoomed-in,
  full-screen camera that follows you, built for phones.
- `combolab.html`: **Combo Lab**. Every open combo question (from `COMBO_QUESTIONS.md`) next to a playable test room
  with that loadout. Pick an option or write your own version, then **Export JSON** for Claude. Rebuild its question list with
  `python3 tools/combolab_build.py`.
- `testbed.html?enemies=shambler*3&boss=gorger&items=seeker&auto=1&god=1`: a single test room for
  gameplay work (`auto=1` turns on a bot, `sim=5` simulates 5 seconds up front,
  `char=hollow` plays a crew member, `dummies=5` adds training dummies, `loop=1` respawns the enemies; the HUD shows DPS). `tools/play.sh` screenshots it headless.
- `assets.html`: **Art Bible**. Every asset animates live. Click a sprite to open the inspector,
  then scrub frames, switch states and facings, try skins, and export sprite sheets.
- `sandbox.html`: **Sandbox room**. WASD to move, arrow keys to shoot, E for a grenade, Space for the active item,
  J for the jetpack, 1-4 to switch floor themes, H to hurt, K to die, F to revive, R to reset.
- `tools/sheet.html?cat=enemies&scale=2`: static contact sheet of every frame (used for QA).
- `tools/shot.sh "<query>" out.png [w] [h]`: headless screenshot of a contact sheet.

## Mobile version (`mobile.html`)

A second version of the game made for phones: every map is new, the game fills the screen edge to edge, and a camera
follows you around rooms that are bigger than the screen, zoomed in so the crew and the aliens draw about 1.4× the size
of `game.html`'s phone layout. Characters, items, enemies, bosses, unlocks and the save are shared with `game.html`.

- **Camera** (`src/mobile/camera.js`): eases after you, leans toward where you aim and run, stops at the walls (with a
  little give at the bottom so you're never under your thumbs). Boss fights pull back (up to 1.5×) to keep the boss and
  you both in view, and the boss intro pans to the boss. Doors fade through black. **Zoom**: AUTO (the default) / CLOSE /
  NORMAL / FAR from the **CAMERA** button on the pause screen, the Z key, or `mobile.html?zoom=auto|close|normal|far`
  (saved in `ranger.m.cam`). AUTO plays at NORMAL and eases out to FAR while you have a long-range weapon: Plasma Lance,
  Orbital Uplink, a full-length Charge Coil beam (not Hybrid's short one), or a range stat of 430+ (Long Barrel, stacked
  Range Ups). A toast says when it zooms. A new long-range weapon or item: add it to `longRange()` in `src/mobile/camera.js`.
- **HUD**: hearts / item / counters top-left and the minimap top-right (inside the notch and home-bar safe area), boss bar
  bottom-center. Edge arrows point at enemies off screen (magenta, red for a boss) and, once a room is clear, at its open
  doors (cream, gold item room, teal shop, red boss). Menus, cards and the pause / death / win screens are `game.html`'s,
  centered.
- **Fair fights**: a normal enemy that's off screen holds its fire. Bosses and their helpers always fire (they're framed).
- **Touch** (`src/mobile/touch.js`): left thumb is a floating move stick. Right thumb is a floating **360° aim stick**:
  drag any way and the gun keeps firing exactly that way for as long as you hold it (the knob follows your thumb, a gold
  marker on the rim shows the angle; the hero's pose turns to the nearest of its four facings). Hold still to auto-fire
  at the nearest enemy (now aimed straight at its body), tap for a short auto-aimed burst. A controller's right stick
  aims 360° too; arrow keys and face buttons stay 4-way. Item, grenade, pause and stats buttons as before. The phone,
  tablet (Duo open) and Duo top + bottom layouts all play full screen (the Duo's bottom screen keeps the controls).
  Layout choice is saved separately (`ranger.m.layout`).
- **Aim line** (`src/mobile/aim.js`): while you steer the aim, a see-through band shows where your shots go, at the
  height they fly. Gun: one band per round (Tri-Barrel, Quad, Flak fans), out to where rounds drop, stopping at the
  first wall or rock they can't pass. Fuse's launcher and the mega bomb: the band plus the blast circle where the bomb
  lands. Charge Coil / Hybrid and their fusions: out to the wall (Hybrid: its short beam; Flak: the cone). Arc Blade
  and its fusions: out to where the blade turns back. No line for the Plasma Lance (its beam is the line), the
  reticle weapons, the maul, Gyro Ring, or auto-fire.
- **How 360° works**: `GAME.Input.aim()` stays 4-way (poses, muzzles); `GAME.Input.aimAngle()` gives the exact angle and
  the player keeps it as `p.aimAng`. Every weapon asks `GAME.aimAng(p, dir)` / `GAME.aimVec(p, dir)` (`src/game/core.js`)
  for its angle, which is exact when it matches and the 4-way angle otherwise, so `game.html` (no `aimAngle`) is unchanged.
  A new weapon should use those helpers instead of `GAME.DIRV[aim]`, and get an entry in `KIND` in `src/mobile/aim.js` if
  a line suits it.
- **Maps** (`src/mobile/floor.js`): fewer, bigger rooms per floor. Combat rooms come in five sizes: medium 17×9,
  large 21×11, long hall 25×7, tall 13×13 and arena 19×13 (19 maps: Crossfire, Twin Pools, Bunkers, Spike Lane, Vent Maze,
  Rubble Field, Arena, Cross Pools, Three Lanes, Powder Yard, Live Wires, Nest, Long Hall, Barricades, Spike Run, Shaft,
  Ladder, Fortress, Pond). Special rooms: start 15×9, item room 13×7, shop 15×7, secret 13×7, boss 17×9. Metal blocks are
  walls, heavy crates bombable walls, pits the "water" you can shoot across. Big rooms hold two or three enemy **camps**
  (one encounter each, spread across the room, never at a door). Pedestals, shop, hatch, tutorial hints and the start
  spot are all placed relative to the room's size. `GAME.Floor.checkLayouts()` validates every map (odd size, door space
  clear, no sealed pockets).
- **The run** is `game.html`'s five floors (same chapters, bosses, floor scaling and enemy arrivals; `CHAPTERS` / `PLAN` in
  `src/mobile/floor.js` mirror `src/game/floor.js`, so change both). The Slag Foundry, Cryo Vault and Spore Garden have
  their own phone-sized maps, 9 each in the same five sizes (`NEXT`: Slag Bridges, Ingot Yard, Belt Loop, Molten Cross,
  Conveyor Works, Slag Lake, Furnace Hall, Smelter Shaft, Foundry Floor · Ice Rink, Pod Rows, Frost Corridors, Cold
  Storage, Shatter Field, Glacier, Freezer Line, Cryo Stack, Ice Palace · Flytrap Lanes, Planter Maze, Spore Ring, Garden
  Beds, Pod Field, Overgrown Court, Hedge Walk, Root Shaft, Wild Garden), and the four guardians fight in 17×9 versions of
  their arenas (`ARENAS`: Crucible Pit, Specimen Hall, Harrower Garden, The Throne Hive). Their start, item, shop and
  secret rooms use the chapter's own cover. `GAME.NEXT.dressRoom` lays them out (tiles, traps, ice); `checkLayouts()` also
  keeps every trap (grate, frost vent, snapjaw) out of the 5×4 tiles in front of each door and allows 5 traps a room
  (6 in the big ones). Camps never spawn on a trap or a belt.
- **Debug**: `mobile.html?room=<map name>` walks into a fresh copy of that map (`&enemies` adds its camps). `?stay` stops
  the auto-pause when the page loses focus. `?fresh` skips the browser cache. The other `game.html` params work too.
  `GAME.Cam.debugVH = 1500` shows a whole room. `mobile.html?seed=5&go&floors=hangar,reactor,cryo,foundry,hive` forces the
  run's chapters (like `game.html`).
- **Tests**: `tools/mobiletest.html` (every map valid, every room entered from every door without starting inside
  anything, camps on reachable floor and never on a trap, away from doors, camera on the room, three full five-floor runs
  covering both floor-2 chapters and each new chapter on floor 3 and on floor 4, victory). `tools/mapsheet.sh out.png
  ["enemies=1&k=0.5"]` renders every map whole on one contact sheet; `&theme=foundry|cryo|overgrowth` shows that chapter's
  maps and arena, `&theme=arenas` every guardian arena (`mobile.html?seed=5&go&layout=desktop&mapsheet=1&theme=cryo` shows
  it in a browser).
- **Under the hood**: rooms can be any odd size. `ART.ROOMS.setSize(cols, rows)` and `GAME.makeRoom({cols, rows})` /
  `GAME.useRoom(room)` switch the room art and the engine (`FL`, `DOOR_POS`, `COLS`, `ROWS`, `RW`, `RH`); the default
  13×7 keeps `game.html` pixel-identical. A new item, enemy or boss works in both versions as long as it uses `FL`,
  `DOOR_POS` or the room's center (`(FL.x0 + FL.x1) / 2`) rather than fixed coordinates like 480 or 288.

## Phones, iPhone Duo and controllers

`game.html` picks a screen layout by itself (`src/game/touch.js`). Change it with the **LAYOUT** button on the
title or pause screen, or force one with `game.html?layout=phone|tablet|stacked|desktop` (the URL doesn't save it; the button does).

| Layout | When | What you get |
|---|---|---|
| **Phone** | phone held sideways, or the Duo's small outer screen | game fills the height; floating move stick (left half), 4-way fire pad (right), item + grenade buttons on an arc above it, pause + stats (hold) top-center. Small text is drawn bigger so it reads on a phone. A **CONTROLLER RECOMMENDED** card on first launch, and a badge in the top-right corner of the title / pause / end screens. Turning the phone upright shows "turn sideways" and pauses. |
| **Duo open (flat)** | the big inner screen, iPad-like (short side ≥ 600px) | a bigger version of Phone: the game sits at the top, the controls live in the band underneath, and the HUD (hearts, item, counters, map, stats, boss bar) moves off the game into the black space: beside the game if the screen is wide enough, otherwise in the band between the move stick and the fire pad (held upright: a strip between the game and the controls). |
| **Duo top + bottom** | Duo sideways and half open (two stacked screen segments, or a folded posture in landscape) | top screen: the game, with the HUD in the black margins either side of it: floor, hearts, item + charge, credits / grenades / keycards on the left; boss bar, minimap and stats (always shown) on the right. The game shrinks a little if the margins would be too thin. Bottom screen: only the controls (move stick, fire pad, item, grenade, pause). In menus the bottom screen is a D-pad + A / B (A = confirm, B = back, NEXT PAGE on character select). |
| **Desktop** | no touch screen | unchanged. |

- **Controllers** (Xbox, PlayStation, MFi over Bluetooth) work in every layout. Pressing anything on the pad hides the touch
  controls; touching the screen brings them back. On the Duo top + bottom layout the bottom screen then shows the controller's
  buttons and the upgrades you've picked up. Left stick also navigates menus; BACK (hold) shows stats.
- Leaving the app pauses the run. Start-room floor hints show the touch control and the controller button instead of keys.
- Detection uses the Viewport Segments and Device Posture APIs when the browser has them; if it doesn't, pick **Duo top + bottom**
  from LAYOUT (it splits the screen at the middle).
- Add to Home Screen for full-screen play on iPhone (see the next section: it then plays offline too).

## Install as an app, offline (PWA)

Hosted on an https site, the game installs to a phone's home screen and then plays with no signal.

- **Install:** open the site. `index.html` sends phones and tablets to `mobile.html` (the phone version, which is what the
  installed app opens) and computers to `game.html`. iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome → ⋮ →
  **Install app**. It opens full screen, with the Ranger helmet as its icon.
- **Offline:** `sw.js` (the service worker) saves the whole game the first time it opens: `mobile.html` and `game.html`,
  `index.html`, both script manifests and every script they list, `src/mobile/`, `src/game/touch.js`,
  `manifest.webmanifest` and `icons/`. From then on the game
  starts from that copy, with or without a connection.
- **Updates:** each launch with a connection downloads any changes in the background and keeps them for the next launch.
  A set of files is only swapped in once every file arrived, so a launch never mixes old and new scripts. A script added to
  `src/manifest.js` or `src/game/manifest.js` is picked up automatically; another file `mobile.html` or `game.html` needs goes in `BASE` in `sw.js` (and in the copy line of `.github/workflows/pages.yml` and `netlify.toml`).
- **Saves** live in the browser's local storage. On iPhone the home-screen app has its own storage, apart from Safari.
- **Hosting:** GitHub Pages, at **https://darthfranco.github.io/project-ranger/** (the repo is public). Every push to `main`
  redeploys through `.github/workflows/pages.yml`, which publishes only the game files. The earlier Netlify copy
  (`project-ranger.netlify.app`, `netlify.toml`) still deploys too, but its free plan puts a "Powered by Netlify" badge
  over the phone's AIM pad, so share the GitHub address. Saves don't move between the two: each site keeps its own.
- **Local editing:** on `localhost` the worker stays off so edits always show. `mobile.html?sw=1` turns it on to test it
  (stop the server and reload: the game still runs); `?sw=0`, or any visit without `?sw=1` on localhost, removes it and its caches.
- **Icons:** `icons/*.png` are drawn from the game's own art by `tools/icons.html`; `tools/icons.sh` writes them again.

## Layout

```
reference/          the source character design
src/core/palette.js every color (hero ramps sampled from the reference), skins, floor themes
src/core/draw.js    the house style: D.solid cel shading, outlines, glows, shapes, easing
src/core/registry.js ART.register / ART.draw / ART.scene, hurt-flash tinting, frame timing
src/art/*.js        hero, crew (kit parts for the other characters), enemies, bosses, items, pickups, rooms, fx, hud
src/game/core.js    engine: loop, input, synth SFX, collisions, shots, enemies, pickups, bombs, doors, rooms
src/game/player.js  movement, twin-stick shooting pipeline, item stats/hooks, familiars
src/game/enemies.js alien AI + encounter tables      src/game/bosses.js  boss AI + boss table
src/game/items.js   all upgrade effects, weapons, familiars, consumables, item pools
src/game/characters.js the playable crew: stats, starting gear, special rules
src/game/floor.js   the 5-floor run plan, floor map generation, room layouts, treasure/shop/secret/boss rooms
src/game/next_*.js  floors 3-5 content: map rules + traps (next_maps), the 5 newer aliens (next_enemies),
                    Crucible / Harrower / Rimemaw (next_bosses), the Hive Queen (hive_queen.js); art in src/art/next_*.js
src/proposals/      test pages for that content: showcase.html (art), sheet.html, arena.html (single-stage fights)
src/game/ui.js      title, HUD, boss intro, pause, death, victory
src/game/touch.js   phone / iPhone Duo layouts, touch controls, controller prompts (game.html only)
src/mobile/         mobile.html only: floor.js (the new maps), camera.js (camera, HUD, fair fights), touch.js (360° aim, full-screen controls), aim.js (the aim line)
src/gallery/        the art bible app
src/sandbox/        the playable test room
```

## The style, in seven rules

1. **One ink.** Every solid shape gets the `P.ink` outline: 2.4u on silhouettes, about 2u on small parts, and 1.3u on interior seams.
   Glows and pure energy have no outline.
2. **Cel shading, one direction.** Light comes from the upper-left. `D.solid` paints a shade rim (lower-right),
   the body, a thin light rim (upper-left), then the outline. No gradients on solid objects.
3. **Chunky rounded plates.** Use `D.rpoly` for armor, tech and props. Use `D.blobPath` / `D.radialBlob` for aliens.
4. **Cream marks the hero's kit.** Stripes, chevrons and buckles in `P.cream`.
5. **Color = allegiance.** Gold energy is the hero's, magenta is enemy fire, acid green is alien biology, and lime bile is alien blood.
6. **1 tile = 64 units.** Characters stand on (0,0), items center on (0,0), and tiles start top-left.
   A room is 15×9 tiles (13×7 floor) = 960×576.
7. **Deterministic motion.** Every frame is a pure function of time (`s.t`, `s.p`), so exports match the game exactly.

## Adding an asset

```js
ART.register({
  id: 'enemy.newthing', cat: 'enemies', name: 'New Thing',
  role: 'What it does in a fight.',
  box: [-30, -60, 30, 8],                 // bounds covering every state
  states: { idle: { dur: 1, loop: true }, death: { dur: 0.7, loop: false } },
  draw(c, s) {                            // s.state, s.t, s.p, s.dir, s.variant…
    D.shadow(c, 0, 0, 16, 5);
    D.solid(c, (c) => D.blobPath(c, [...]), P.flesh);
  },
});
```

It shows up in the gallery automatically. Use `s.dir` with `dirs: true` for four facings, and
`tint(s)` for custom flashes.

## Export for the game

In the gallery inspector, pick a scale and choose **PNG sheet** (one state, a row per facing) or
**Atlas + JSON** (every state, with frame size, anchor, fps and loop data). Because everything is
vector, any resolution is lossless. You can also skip PNGs entirely and call `ART.draw()` from
the game's renderer, as the sandbox does.

## Playable crew

Nine characters. Only the Ranger is open on a fresh save; the rest are earned (see below). Press **PLAY** on the title screen to open character select: portraits
on the left, the selected character's model, stats and starting gear on the right. Click a portrait (or
use the arrow keys / number keys 1–9), then **DEPLOY** (or Enter, or double-click the portrait).
Mouse, keyboard and gamepad (D-pad, A, B) all work in the menus.
Each one plays a classic twin-stick roguelike archetype, in our own designs.

| # | Character | Archetype | Rules |
|---|---|---|---|
| 1 | Ranger | all-rounder | 3 hearts, base stats, starts with the Reroll Matrix |
| 2 | Bulwark | tank | 4 hearts, slower, tower shield, starts with the Field Medkit (heal 1 heart) |
| 3 | Scrapper | lucky scavenger | 2 hearts, faster, +20% damage, slower fire, +2 luck, Mag Gauntlet, one-eyed lens |
| 4 | Reaper | glass cannon | 1 heart, double damage per round (heavy slugs), Combat Stim, cape + bayonet |
| 5 | Phantom | no hearts | hologram; flies; spectral rounds; dies to any hit; Aegis blocks one hit per room |
| 6 | Hybrid | charged beam | half alien; flies on wings; hold to charge a short piercing beam (fires on release, or by itself after a moment at full charge) |
| 7 | Broker | credits are health | trade droid; each credit repairs one hull cell; hearts drop as credits; triple shot |
| 8 | Wire | speedster | +22% speed, +50% fire rate, −32% damage; Buddy the drone flies to the aim side and fires every volley (all upgrades apply) |
| 9 | Proto | wildcard | random health, stats, passive and active item every run |

**Crew II** (page two of character select; TAB / Q / E or the tabs switch pages):

| # | Character | Isaac-style role | Rules |
|---|---|---|---|
| 1 | Null | Apollyon | 2 hearts; **Singularity** (3 charges) swallows free items in the room for random stat ups, then opens a black hole that pulls, shreds and eats enemy shots |
| 2 | Hollow | The Forgotten | bone **breaker maul**: wide melee swings (×2.2 damage) that swat enemy shots and smash crates; **Soul Split** (free toggle) sends a flying, spectral soul out (tethered 240u) while the empty body draws enemies |
| 3 | Vesper | Bethany | **Wisp Lantern** calls wisps (max 8) that orbit, block shots and fire; shields become **souls** that pay for any active item's missing charge |
| 4 | Rook & Raze | Jacob & Esau | two troopers on one controller, each with their own health and items (Rook: fast fire; Raze: heavy hits). Shared credits/grenades/keys; Raze's active is on **Q**; lose either and the run is over |
| 5 | Fuse | (original) | demolitionist: fires **only bombs** (drum launcher; rounds hop, blow up on whatever they touch, break rocks, can't hurt him; other shot items still apply, and no weapon item replaces the launcher). Starts with **Infinite Ordnance**. Speed ×0.84, fire rate ×0.42 |
| 6 | Forge | (original) | armorsmith: **1 heart**. Every cleared room drops half an armor heart (on top of other drops). Damage is ×0.8 with no armor, +0.1× per full armor heart (3 = ×1.1). **Plate Forge** active: +2 armor, 3 room charges |

Every character card shows a gold star with the number of runs won with them, and anyone you've won a run with gets a gold frame (with a slow shine) around their card.

### Unlocks

| Character | How to unlock |
|---|---|
| Ranger | open from the start |
| Bulwark, Scrapper | win a run |
| Phantom | win a run while carrying the Aegis Projector |
| Reaper | win a run while carrying the Combat Stim |
| Hybrid | deal 20,000 damage in total (≈ five full runs) |
| Broker | spend 200 credits in shops |
| Wire | play 15 runs |
| Proto | win 5 runs |
| **Crew II** | opens once every Crew I character is unlocked (the tab shows a padlock and an x / 9 tip until then) |
| Vesper | comes with Crew II |
| Hollow | win a run as Vesper |
| Rook & Raze | win two runs in a row after Crew II opens (a death resets the streak) |
| Null | collect 30 items while playing Crew II characters |
| Fuse | find 20 secret rooms (only counted once every Crew I character is unlocked) |
| Forge | hold 5 armor hearts at once (only counted once every Crew I character is unlocked) |

Progress lives in `localStorage` (`ranger.save`: wins, runs, damage, spent, items, items2, streak2, secrets2, armor2, winAegis, winStim, winsBy per character, seenCrew2). Damage and
spending are banked on every room clear, so nothing is lost if you quit mid-run. New unlocks are announced
with a banner (mid-run) or a ribbon on the death/win screen; the one that opens Crew II reads "CREW II UNLOCKED", and the Crew II tab wears a NEW tag until you look at it. The **DEV MODE** toggle next to the
character-select title opens everyone; turning it off goes back to exactly what you've earned (the rules in
`GAME.Characters.unlocks` are re-checked against the save).

How it fits together:
- **Art.** `P.skins[id]` in `palette.js` holds the colors plus kit parts. `src/art/crew.js` draws those parts:
  helmets, pauldrons, guns, back gear (shield, cape, scarf, wings, radio, coin tank, halo, lantern, bomb rack, furnace), chest details, the
  held tablet, and the Phantom's hologram render. Every character keeps the hero's full animation set.
  The `hero.crew` sheet shows all nine side by side.
- **Rules.** `GAME.Characters.defs[id]` in `src/game/characters.js` holds `hp`, starting resources,
  `innate` (stats/mult/flags/weapon/hooks, applied like an item you can't lose), `items`, `active` and
  `rules` (`noHearts`, `coins`, `drone`, `beamMax`, `random`).
- **Adding a character.** Add a palette entry (plus any new kit parts in `crew.js`), then a `def()` in `characters.js`.

## What's in the box (v0.1)

| Category | Count | Highlights |
|---|---|---|
| Hero | 4 | Ranger rig with 16 states (idle, walk, shoot, walk+shoot with independent aim, hurt, death, pickup, teleport in/out, fall, victory, jetpack, grenade, use item, low HP, sad) × 4 facings, 13 visor expressions, turnaround, 9 playable characters (crew lineup sheet) |
| Enemies | 19 | buzzlet, stinger, spitter, shambler, polyp, gloop, larva, skitter, leaper, shellback, broodsac, volatile, burrower, husk, plus the newer tumbler, prismid, shroud, psion, phalanx. Each has idle/move/attack/hurt/death, plus an elite recolor (`variant: 1`) |
| Bosses | 13 | Gorger, Hive Matriarch, Segmentor (head/body/tail/chain), Warden mech, Crucible, Rimemaw, Harrower, Hive Queen; the Brood Queen + Claw + Hive Heart (mobile.html's old final boss, out of the run now). Each has telegraphed attacks, an enrage or phase change, and a big death |
| Upgrades | 53 | 10 stat, 21 shot modifiers, 8 defense/utility, 8 actives, 6 familiars (incl. Nibbles the space hamster) |
| Pickups | 28 | health/shield/overcharge hearts, credit chips (1/5/10), grenades, keycards, battery, 4 chest types, data shards, stims, salvage |
| Room kit | 45 + 8 rooms | 4 themed tilesets (Hangar, Mines, Reactor, Hive), 7 door types, 9 obstacles, 4 traps, 5 props; composed rooms for each theme plus treasure, shop, boss, and boss-cleared |
| FX | 26 | shots, impacts, laser, rockets, explosions, goo splats, gibs, spawn portal, shield, status effects, orbital strike, damage numbers |
| HUD | 12 | hearts, counters, active charge, minimap, boss bar, item banner, versus card, stats, crosshair, logo |

Runtime APIs for the game: `ART.draw`, `ART.ROOMS` (layered room drawing), `ART.FX`, `ART.HUD`,
`ART.HERO`, `ART.BOSS_KIT`. Each file's header comment documents its API.

## Item notes

- **Overclock**: fire rate ×2.3, but shooting heats the gun. About 3 s of fire fills the heat meter; a full meter locks the
  trigger (steam, red "!" meter) until it has cooled all the way down, which takes about as long. The thermometer appears
  beside the hero while you shoot, on the side away from the gun, and fades out when it's cool.
- **Infinite Ordnance**: grenades never run out (the HUD shows ∞) and look like gold fusion charges. **Skeleton Keycard**:
  every locked door and chest opens for free (∞). With either one, that pickup stops dropping (rooms, chests, shops; strays
  become credits).
- **Rapid Stim** (active, 3 charges): fire rate ×1.9 for 8 s. Combat Stim's fire-rate twin.
- **Plate Forge** (active, 3 charges): +2 armor hearts.
- **Scanner Visor** now also reveals the secret room on the map (the Eye Shard still doesn't).
- **Active items keep their charge** when you swap: the one you leave on the pedestal remembers its charge; brand-new and
  rerolled actives start full.
- **Orbital Uplink**: the reticle stays where you leave it (dimmed) until you steer it again; it only resets on a new room.
- **SMART COMBOS** (pause menu → `SMART COMBOS: ON/OFF`, saved; `?smart=0|1` in any URL): items that meet do something
  together. Two weapon items fuse (Lance + Orbital = a laser pillar you drag, Orbital + Blade = blades raining onto the reticle, ...);
  Tri / Quad / Flak make copies of whatever you fire; Seeker / Wave / Ricochet / Gyro bend every weapon; Splitter / Arc Coil /
  Rocket Pod trigger off beams, strikes, blades and Hollow's maul; Tri + Quad = 5 rounds and Flak multiplies with them; only the
  biggest fire-rate cut applies; items that would do nothing (or copy a character's kit) aren't offered. No item text changes.
  All of it lives in `src/game/combos.js`; switched off, the game is exactly as before. The rules are the answers in
  `COMBO_QUESTIONS.md` (made with `combolab.html`, which can test both modes); `tools/smarttest.html` checks every one of them
  and sweeps every weapon × item combo for errors.
- **No price without the effect.** A shot mod's trade-off (Flak's fire-rate cut, Ricochet's extra range, ...) lives in its
  `tied` block and only applies while your weapon runs that mod (`uses`). Flak Choke on the Orbital Uplink costs nothing,
  and Tri-Barrel next to Quad Array (or on Broker) is free, since it adds no rounds. Broker's slower trigger follows the
  same rule. Overclock doesn't heat while the Arc Blade is still in the air.
  `tools/combotest.html` measures every weapon × item pair.

## Debug + QA tools

- In game: **Shift+H** toggles the hitbox overlay (cyan = solid, magenta = enemy hit area, green = you). `game.html?hit` starts with it on.
- `game.html?seed=5&go&floor=3&jump=boss&bot&god` jumps straight into a room with an autopilot. Add `&pick=wire` (any character id) to play as someone else; `pick=` alone selects them on the title screen.
- `tools/cap.sh "<game query>" out.png 2` renders a crisp frame of the real game offscreen (add `&crop=x,y,w,h`).
- `tools/runtest.html`: full-run regression (every room, every boss, exits, victory); add `?skin=<id>` to run it as any character. `tools/aimtest.html`: every aimed round must hit.
  `tools/crewtest.html`: every character starts with the right kit, fires, and follows its special rules.
  `tools/menutest.html`: title → character select → deploy, by keyboard and by mouse.
  `tools/bosstest.html` (written for the old 4-floor run, so its floor 2-3 rotation and final-floor checks are out of date): floors 2/3 never repeat a boss and the pair rotates each run; floor-3 bosses are ELITE; final-floor layouts never put a door behind the Brood Queen; every boss entered through every wall (solo and twins) never lands you inside it; the Hive Heart never surfaces onto you. `?off=1` turns the safety check off to show what it prevents.
  `tools/unlocktest.html`: fresh save → every unlock rule (Crew II gate, streak, Crew II items) → locked Crew II tab → Dev Mode on/off → locked characters can't deploy.
  `tools/newstuff.html`: Overclock heat/lockout timing, Infinite Ordnance, Skeleton Keycard (doors, chests, no drops), Rapid Stim, Scanner secrets, active swaps keep charge, Orbital reticle stays, Fuse bombs, Forge armor damage + drops + Plate Forge, Fuse/Forge unlocks.
  `tools/page2test.html`: Null absorb + black hole, Hollow maul + soul split + tether, Vesper wisps + soul pay, Rook & Raze (own HP/items, shared credits, one dies = run over), decoy targeting.
- Capture params for menus: `game.html?scrT=9&warm=40` (title), `&screen=crew&pick=reaper`, `&screen=howto`; `warm=N` settles hover/selection animations first. `dev=1` / `dev=0` sets Dev Mode; `sv=wins:6,spent:200,winAegis:1` sets save fields; `wins=ranger:3,reaper:1` seeds win stars; `act=N` uses the active item N times (captures); `fire=right` holds fire in that direction (with `sim=`); `mid=segmentor,warden` forces the floor 2/3 bosses; `jump=boss&intro=1.6` freezes the boss intro card; `&seed=4&go&end=win&ul=bulwark,scrapper` shows an end screen with unlocks.
  `tools/probe.html`: measures the gap between your boots and every obstacle edge (should be ~0).

## Floors, doors and keys

- Floor 1: the start room always has an open door straight into an item room. It is the floor's
  item room (not an extra one), so even a one-item floor puts that item next to the start.
- Locked doors (shops everywhere, item rooms from floor 2) keep their own look (gold = item room,
  teal = shop) with a hazard bar and a keycard plate across them, plus a floating keycard badge in the
  room: gold "USES 1 KEYCARD" when you can open it, red "NEED A KEYCARD" when you can't. Walk into
  the door after the room is clear to spend a keycard.
- The run is five floors (`GAME.Floor.PLAN`, rolled from the seed into `G.run.plan`):

  | Floor | Map | Boss |
  |---|---|---|
  | 1 | Hangar Deck | the Gorger or the Hive Matriarch |
  | 2 | Mining Shafts **or** Reactor Core | the Segmentor / Warden W7 |
  | 3, 4 | two **different** of Slag Foundry, Cryo Vault, Spore Garden | the Crucible / Rimemaw / Harrower |
  | 5 | The Hive | the Hive Queen |

  `game.html?go&floors=hangar,reactor,cryo,foundry,hive` forces a plan (tests).
- Boss scaling: floors 1-2 work as before (HP by floor). The floor 3-4 guardians and the Queen are tuned for a
  fresh character and scale with the floor they're met on (`next_bosses.js` FLOOR_TUNE): floor 3 ×1.3 HP; floor 4
  ×2 HP and **ELITE** (its whole act clock 10% faster, gold aura, "ELITE" on the intro card and boss bar);
  the Queen ×1.8 HP (both her lives).
- Newer aliens join floor by floor (`GAME.Encounters.NEED`): Tumbler from floor 2, Prismid + Shroud from 3,
  Psion from 4, Phalanx on 5, on top of the usual +12% HP per floor and champion chance.
- New chapter rooms (`ART.NEXT.LAYOUTS`, 10 per theme): every door tile stays open, no trap next to an entrance.
  Grates and frost vents go quiet once a room is cleared; snapjaws stay armed like floor spikes.
- Bosses on floors 1–4 leave an item pedestal and a heart or shield. The last boss (floor 5) leaves
  nothing but the exit portal: the run is over.
- Floors 3-5: the guardians are big and stand near the top of their room, so a boss room is never entered
  through its top wall (the map picks the farthest dead end whose door is on the bottom, left or right).
- `mobile.html` plays the same five floors on its own phone-sized maps (see "Mobile version"). The Brood Queen, its
  old final boss, is no longer in any run (`GAME.BossTable` still lists her for the tools).
- Entering any room never starts you inside something that hurts on touch: if you'd land in a boss
  (or any contact enemy), `GAME.unstickPlayers()` moves you to the nearest open floor well clear of it.
  (mobile.html) The Hive Heart, the Brood Queen's second phase, marks where it will burst out and blows you clear when it rises.
- `game.html?seed=8&go&floor=2&nextto=treasure&locked=1` drops you next to a locked door (debug).

## Collision rule

What's drawn is what's solid. `GAME.bounds()` measures each sprite's opaque pixels once. Obstacle footprints,
pedestals, enemy hit areas and the hero's body all come from the art, and the hero stands on a flat footprint
at the boots. Change an obstacle's art and its collision follows automatically.

## Notes for the build

- **Performance:** a full room at 2× costs about 3ms, the hero about 0.3ms, an enemy about 0.17ms. For the real game, cache
  `drawFloor` + `drawWallsBack` per room into an offscreen canvas.
- **Husk enemy** reuses the hero rig (`ART.HERO.drawHero`). If you change the hero's pose fields, re-check it.
- **Names are original.** The mechanics follow the genre, but every name and design here is ours. Keep it
  that way when adding content.
