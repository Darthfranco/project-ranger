# How things combine: the questions

Follows [COMBO_AUDIT.md](COMBO_AUDIT.md). Each question is one combination, with options.

> **Built 2026-12-03:** every answer is in the game as **SMART COMBOS** (pause menu toggle, `src/game/combos.js`;
> checked by `tools/smarttest.html`). K1 took the ★ pick. Two adjustments: Fuse keeps getting Rocket Pod (B15 gave it a job),
> and Splitter's text stays as it is (no text changes), so H11 keeps its 2 sideways pellets.

**Easiest way:** open [combolab.html](combolab.html): every question next to a playable room with that combo, then Export JSON.

**To answer:** reply with ID + letter (`F2 b, C5 c`), or your own idea in words. `defaults` means take every ★ pick.
Anything you skip gets the ★ pick. Answer the **G** section first: it changes how the rest gets built.

## Already decided

| # | Rule |
|---|---|
| 1 | An item's penalty never applies when its bonus can't (and rule 10 means that shouldn't happen) |
| 2 | Two weapons **combine** into one (the F section below) |
| 3 | Shot mods on non-bullet weapons make **multiples** of it (more beams, strike barrages...), and every family gets a real effect |
| 4 | Multishot mostly stacks, but some pairs transform: **Quad + Flak = Flak replaces Quad** |
| 7 | Split pellets inherit your mods. Arc Coil arcs, familiars and wisps don't |
| 8 | Fire rate on the blade / beam / maul = faster hitting and shooting |
| 9 | Never offer an item that copies a character's built-in kit |
| 10 | Never offer an item that would do nothing with what you hold |

Still open from last time: **5** (pierce + explode) → H9 below · **6** (layer or overwrite) → P18–P22 below.

---

## G · General rules

**G1 · How fusions are made**
- a ★ Hand-designed: each weapon pair gets its own named fusion (6 item pairs + the character ones, all in section F)
- b A rule: one weapon decides how it reaches the enemy, the other decides what happens there. Every pair works automatically, but some are less special

**G2 · A third weapon**
- a All three fuse (4 more designs: one per trio)
- b ★ Max two. The third replaces the older half of your fusion, which drops on the pedestal (like actives)
- c Once you hold a fusion, stop offering weapons

**G3 · Pickup order**
- a ★ Never matters: the same items always give the same result
- b The newest item leads (e.g. Lance then Orbital ≠ Orbital then Lance)

**G4 · Damage per copy** (Tri / Quad / Flak on any weapon)
- a ★ Same as the rifle today: Tri / Quad copies hit for full damage, Flak pellets for 60%
- b Total damage stays the same, split between the copies

**G5 · Can copies stack on one enemy?** (Today a second beam never hits an enemy the first beam is already hitting.)
- a ★ Yes: overlapping copies all deal damage, like bullets
- b No: copies only spread out to cover more area

**G6 · Fire-rate penalties, now that every combo does something**
- a The same penalty on every weapon (Flak ×0.5 everywhere)
- b ★ Tune each weapon's penalty separately (e.g. Flak on Orbital: 5 small strikes, rate ×0.8)
- c Penalties only on the rifle

**G7 · Several families on one weapon** (e.g. Orbital + Tri + Seeker + Toxin)
- a ★ Everything applies to every copy (3 strikes, all homing, all toxic)
- b Only the first copy gets the extras

**G8 · You already own mods, then find a weapon that would switch one off** (only matters where you pick "don't offer" below)
- a Don't offer that weapon
- b ★ Offer it, with a red "DISABLES SEEKER" tag on the pedestal
- c Offer it anyway

**G9 · On-hit effects on things that touch constantly** (beams, orbiting shots, maul)
- a ★ Each enemy can trigger them once every 0.4 s
- b A % chance on every damage tick
- c Once per beam / swing / strike

**G10 · Showing combos**
- a ★ Pedestal tag + pickup banner say what it becomes ("FUSES WITH ARC BLADE → …")
- b No hint: players find out by trying

---

## F · Weapon + weapon fusions

**F1 · Plasma Lance + Charge Coil**
- a ★ Hold to charge, release to fire a thick Lance. More charge = a longer beam (1 s of charge ≈ 2 s of beam)
- b The Lance is always on. Holding builds charge; letting go fires the mega beam
- c The Lance's damage ramps up the longer it stays on one enemy

**F2 · Plasma Lance + Orbital Uplink**
- a ★ A beam from the sky: hold fire to keep a laser pillar on the reticle and drag it around
- b Your laser goes from you straight to the reticle, so you can aim it anywhere, not just 4 ways
- c Every strike leaves a burning laser pillar for 1 s

**F3 · Plasma Lance + Arc Blade**
- a ★ A laser tether joins you and the blade for its whole flight; anything crossing the line burns
- b The spinning blade shoots short lasers outward as it flies
- c The blade stops at its far point and spins there, firing a laser along your aim, then returns

**F4 · Charge Coil + Orbital Uplink**
- a ★ Charge to grow the next strike: more charge = a bigger blast and more damage
- b Charge to queue strikes: more charge = more strikes in a barrage on the reticle
- c Release brings the mega beam down from the sky and sweeps it along your aim from the reticle

**F5 · Charge Coil + Arc Blade**
- a ★ Charge for a bigger, faster, farther blade that hits harder
- b Charge to throw more blades at once (1 → 3 at full charge)
- c Charge makes the blade hover and spin at its far point before it comes back

**F6 · Orbital Uplink + Arc Blade**
- a ★ Blades drop onto the reticle and boomerang back to you, cutting everything on the way
- b You throw the blade at the reticle; when it gets there it calls a strike, then returns
- c Each strike leaves a spinning blade on the floor for 2 s

**F7 · Hollow's maul + a weapon item** (the body)
- a ★ The maul fuses with it: Lance = each swing fires a laser slash · Orbital = a strike lands where the swing ends · Blade = the maul's head flies off as the blade and comes back · Coil = hold to charge a huge ground-slam
- b The maul stays as it is; the item only changes the soul's weapon
- c Don't offer weapon items to Hollow

**F8 · Hollow's soul form while holding a weapon item**
- a ★ The soul uses the item (or the fusion), not the rifle
- b The soul keeps the rifle (as today)

**F9 · Fuse's launcher + a weapon item** (today the item does nothing)
- a ★ Fuses: Orbital = mortar (bombs drop on the reticle) · Blade = a boomerang bomb that blows up at its far point and again on the catch · Coil = hold to charge one giant bomb · Lance = the laser sets off a blast wherever it ends, every 0.5 s
- b Don't offer weapon items to Fuse

**F10 · Hybrid's short charge beam + Lance / Orbital / Blade** (Charge Coil is a duplicate, so it's never offered)
- a ★ The same fusions as Charge Coil (F1 / F4 / F5), keeping Hybrid's short beam where a beam is involved
- b Don't offer weapon items to Hybrid

**F11 · Wire + Orbital Uplink** (Buddy just hovers today)
- a ★ Buddy is the reticle: the strikes land where Buddy flies, and you steer Buddy
- b Buddy calls a second, smaller strike next to yours
- c Buddy dives onto the reticle with each strike

---

## C · COUNT family (Tri-Barrel, Quad Array, Flak Choke)

**C1 · Lance + Tri / Quad**
- a ★ 3 / 4 beams in a fan
- b 3 / 4 parallel beams side by side (a wide wall of laser)
- c One beam that splits into 3 / 4 at the first enemy it hits

**C2 · Lance + Flak**
- a ★ 5 short beams in a wide spread (a shotgun laser)
- b One short, wide cone (like a flamethrower)

**C3 · Charge Coil (and Hybrid) + Tri / Quad**
- a ★ 3 / 4 mega beams in a fan
- b The beam fires 3 / 4 times in a quick burst

**C4 · Charge Coil + Flak**
- a ★ Release blasts a short, wide cone instead of a beam
- b 5 short beams in a spread

**C5 · Orbital + Tri / Quad**
- a ★ 3 / 4 strikes in a triangle / square around the reticle
- b 3 / 4 strikes stepping forward in a line from the reticle
- c 3 / 4 strikes one after another on the same spot

**C6 · Orbital + Flak**
- a ★ A scatter of 5 small strikes around the reticle (a cluster barrage)
- b One strike that sprays shrapnel outward

**C7 · Arc Blade + Tri / Quad**
- a ★ Throw 3 / 4 blades in a fan; you can throw again once they're all back
- b Throw them one after another in a quick chain

**C8 · Arc Blade + Flak**
- a ★ 5 small, short-range blades in a spread
- b One blade that bursts into shrapnel at its far point

**C9 · Hollow's maul + Tri / Quad**
- a ★ A wider swing (Tri = half circle, Quad = three-quarter circle)
- b Each swing becomes a fast 3 / 4-hit combo
- c Each swing also throws 3 / 4 shockwaves

**C10 · Hollow's maul + Flak**
- a ★ Each swing also fires a short cone of pellets
- b A full 360° spin

**C11 · Gyro Ring + Tri / Quad / Flak** (rifle; today the copies bunch up together)
- a ★ Copies spread evenly around the circle
- b Each copy orbits at its own radius (rings inside rings)

**C12 · Tri-Barrel + Quad Array** (today you get 4 rounds)
- a Quad replaces Tri: 4 rounds
- b ★ 5 rounds
- c 7 rounds (3 + 4)

**C13 · Tri-Barrel + Flak**
- a ★ Same rule as Quad: Flak replaces Tri
- b Flak gets +2 pellets (7)
- c Three shotgun blasts in a fan

**C14 · Once Flak has replaced Quad (decided) or Tri**
- a ★ The replaced item's fire-rate penalty goes away too, and it's no longer offered while you hold Flak
- b The replaced item turns into a small stat bonus (rule 10: it must do *something*)

**C15 · Broker's built-in triple shot**
- a ★ It counts as a Tri-Barrel for every rule (Broker + Quad = C12, Broker + Flak = C13, Broker + Orbital = 3 strikes)
- b It stacks on top of everything (Broker triples whatever you have)

**C16 · Stacking fire-rate penalties** (Tri + Quad today = −31%)
- a They multiply
- b ★ Only the biggest one applies

---

## P · PATH family (Seeker, Wave Emitter, Ricochet, Gyro Ring)

**P1 · Lance + Seeker**
- a ★ The beam bends toward the nearest enemy in front of you
- b The beam snaps onto the nearest enemy inside a cone

**P2 · Lance + Wave Emitter**
- a ★ The beam is a sine wave (covers more area)
- b The beam sweeps side to side

**P3 · Lance + Ricochet**
- a ★ The beam reflects off walls and rocks (up to 3 bounces)
- b Don't offer

**P4 · Lance + Gyro Ring**
- a ★ A ring of laser around you, at the orbit radius
- b The beam slowly spins around you like a lighthouse while you hold fire

**P5 · Charge Coil (and Hybrid) + any PATH mod**
- a ★ Same answers as the Lance (P1–P4)
- b Different (say how)

**P6 · Orbital + Seeker**
- a ★ When you stop steering, the reticle drifts onto the nearest enemy
- b Each strike lands on the enemy nearest the reticle

**P7 · Orbital + Wave Emitter**
- a ★ Each strike sends a ripple ring outward along the floor
- b Don't offer

**P8 · Orbital + Ricochet**
- a ★ The strike bounces to a second spot toward the nearest enemy (up to 2 bounces, each smaller)
- b Don't offer

**P9 · Orbital + Gyro Ring**
- a ★ Strikes land in a circle around you (the reticle orbits you)
- b Small satellites circle the reticle and hit whatever they touch

**P10 · Arc Blade + Seeker**
- a ★ On the way out, the blade curves toward enemies
- b On the way back, it detours through the nearest enemy

**P11 · Arc Blade + Wave Emitter**
- a ★ The blade zig-zags (a wider path)
- b Don't offer

**P12 · Arc Blade + Ricochet**
- a ★ It bounces off walls and rocks up to 3 times before coming back
- b It comes back by bouncing instead of flying straight

**P13 · Arc Blade + Gyro Ring**
- a ★ Hold fire: the blade circles you at range, like a spinning shield
- b After the throw it circles its far point once before returning

**P14 · Hollow's maul + Seeker**
- a ★ Each swing lunges you a short step toward the nearest enemy
- b Swings auto-aim at the nearest enemy

**P15 · Hollow's maul + Wave Emitter**
- a ★ Each swing sends a slow wave along the floor
- b Don't offer

**P16 · Hollow's maul + Ricochet**
- a ★ Swatted enemy shots fly back as your shots (instead of vanishing)
- b Don't offer

**P17 · Hollow's maul + Gyro Ring**
- a ★ A 360° spin instead of a front swing
- b Bone shards orbit you after each swing

**P18 · Gyro Ring + Seeker** (rifle; Seeker does nothing today)
- a ★ Orbiting shots break off and home in on enemies that get close
- b The whole orbit drifts toward enemies

**P19 · Gyro Ring + Wave Emitter**
- a ★ The orbit radius pulses in and out
- b The shots wobble along the orbit

**P20 · Gyro Ring + Ricochet**
- a After one lap, the shots fly off and bounce around the room
- b ★ Don't offer

**P21 · Gyro Ring + Long Barrel / range**
- a ★ A bigger orbit
- b The orbiting shots last longer

**P22 · Phase Rounds (or Phantom) + Ricochet** (Phase skips rocks, so today there are no rock bounces)
- a ★ Shots still pass through rocks; Ricochet gives 3 wall bounces instead
- b Phase shots bounce off rocks anyway
- c Don't offer Ricochet while you have Phase

---

## H · ON-HIT family (Splitter, Arc Coil, Rocket Pod, Cryo / Toxin / Incendiary)

**H1 · Lance / Coil + Splitter**
- a ★ The beam forks at the first enemy into 2 side beams
- b The spot where it hits sprays split pellets (timed by G9)

**H2 · Lance / Coil + Arc Coil**
- a ★ Lightning jumps from each enemy in the beam to its nearest neighbour (timed by G9)

**H3 · Lance / Coil + Rocket Pod**
- a ★ Small blasts where the beam hits enemies (timed by G9)
- b Coil only: the released beam's end blows up once. Don't offer to the Lance

**H4 · Orbital + Splitter**
- a ★ Each strike sprays split pellets outward
- b Each strike splits into 2 smaller strikes beside it

**H5 · Orbital + Arc Coil**
- a ★ Every enemy hit chains lightning to its nearest neighbour

**H6 · Orbital + Rocket Pod**
- a A bigger blast radius
- b ★ An aftershock: a second blast a moment later

**H7 · Arc Blade + Splitter / Arc Coil / Rocket Pod**
- a ★ They trigger on every enemy the blade cuts (pellets, lightning, small blasts)
- b They only trigger at the far point (Rocket = the blade explodes where it turns)

**H8 · Hollow's maul + any on-hit item (statuses included)**
- a ★ Every enemy a swing hits triggers them

**H9 · Piercer + Rocket Pod** (also Ring + Rocket, Fuse + Piercer, Fuse + Ring; today the blast moves to the wall)
- a ★ It explodes on every enemy it passes through
- b It explodes on the first enemy, then keeps flying without exploding again
- c It explodes at the end (as today)

**H10 · What split pellets inherit (decided: yes)**
- a ★ All on-hit effects (statuses, Arc Coil, explosions) and paths (homing, wave), but a pellet can't split again
- b On-hit effects only; they fly straight

**H11 · Splitter pellet count** (the text says 3, the code fires 2)
- a ★ 3 (forward + both sides)
- b 2 sideways (fix the text instead)

**H12 · Does Splitter trigger on walls and rocks?**
- a Yes
- b ★ Enemies only

**H13 · Gyro Ring + Splitter** (today the pellets stop dead and hang in the air)
- a ★ Keep it as a feature: they're mines for 3 s
- b Fix it: the pellets fly outward from the orbit

**H14 · Status odds on beams / strikes / blades** (today 12–14%, rolled once per blade throw)
- a ★ The same odds as bullets (30–35%) per strike, per throw, per beam contact (timed by G9)
- b Keep them lower than bullets

---

## B · BODY family (Piercer, Phase Rounds, Mega Slug, Ring Projector)

**B1 · Lance / Coil + Piercer** (beams already pierce)
- a ★ Don't offer
- b Beam damage +15% for each enemy already in the beam

**B2 · Charge Coil + Phase Rounds** (the beam already passes walls)
- a ★ Don't offer

**B3 · Orbital + Piercer / Phase**
- a ★ Don't offer
- b Strikes also hit burrowed and hidden enemies

**B4 · Orbital + Mega Slug** (today: damage only)
- a ★ Bigger, slower, harder strikes (the blast grows with size)

**B5 · Orbital + Ring Projector**
- a ★ Each strike sends out an expanding ring
- b The strike becomes a hollow ring: a bigger radius, but it only hits on the edge

**B6 · Arc Blade + Piercer / Phase** (it already has both)
- a ★ Don't offer

**B7 · Arc Blade + Ring Projector**
- a The blade becomes a spinning ring (a bigger hitbox)
- b ★ The blade drops expanding rings as it flies

**B8 · Lance + Ring Projector**
- a ★ The beam pushes expanding rings out along its length (timed by G9)
- b The beam becomes a stream of rings

**B9 · Charge Coil + Ring Projector**
- a ★ Release fires one huge expanding ring instead of a beam
- b The same as B8

**B10 · Hollow's maul + Piercer**
- a Longer reach
- b ★ The swing also hits the row behind the first enemy (a shockwave through them)
- c Don't offer

**B11 · Hollow's maul + Phase Rounds**
- a The swing reaches through rocks
- b ★ Don't offer

**B12 · Hollow's maul + Ring Projector**
- a ★ Each swing throws an expanding ring

**B13 · Ring Projector + Piercer / Phase** (rifle; rings already have both)
- a ★ Don't offer

**B14 · Fuse + Phase Rounds** (bombs stop breaking rocks)
- a Keep it (bombs pass rocks)
- b ★ Don't offer to Fuse

**B15 · Fuse + Rocket Pod** (today: overwritten, and the penalty still applies)
- a ★ Don't offer to Fuse
- b Rocket bombs: they fly straight and fast, with a bigger blast

**B16 · Fuse + Cluster / Sticky Charges** (they only touch E-grenades)
- a ★ Bomb rounds count as grenades (every round splits / sticks)
- b E-grenades only (as today)

---

## S · Stats on non-rifle weapons (decided: fire rate = faster hitting)

**S1 · Arc Blade + fire rate**
- a ★ The blade flies out and back faster
- b You can throw another blade before the first returns (up to 3)

**S2 · Arc Blade + range** (today a longer throw = fewer throws)
- a ★ A farther throw that also flies faster, so a throw always takes the same time
- b Don't offer range items with the blade

**S3 · Orbital + range (Long Barrel)**
- a ★ A bigger blast radius
- b Don't offer

**S4 · Orbital + shot speed**
- a ★ The reticle moves faster (as today)

**S5 · Lance / Coil + range and shot speed** (beams already reach the wall)
- a ★ Don't offer range items
- b Range = a thicker beam

**S6 · Hollow's maul + range and shot speed**
- a ★ Range = reach, shot speed = swing speed
- b Don't offer

**S7 · Overclock heat**
- a ★ It heats per shot / swing / strike / second of beam, not while you just hold the trigger
- b As today (it heats while the trigger is held)

**S8 · Overclock + Charge Coil**
- a ★ It heats only while the beam is out (charging is free)
- b Charging heats it too

**S9 · Hybrid + range** (the beam is capped at 230)
- a ★ Range makes Hybrid's beam longer
- b Don't offer

---

## K · Characters (decided: never offer duplicates)

**K1 · The never-offered list**
- a ★ Phantom: Phase Rounds, Jump Jets · Hybrid: Jump Jets, Charge Coil · Broker: Tri-Barrel · Fuse: Rocket Pod (+ anything you chose "don't offer to Fuse" above)
- b Add or remove (say which)
