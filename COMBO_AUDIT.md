# Weapon combo audit: what doesn't work together

Every number here was measured by firing the real game code at stationary dummies (`tools/combotest.html`, 5 s fights;
items marked * use 30 s fights because Overclock's lockout only kicks in after ~3 s).
**Numbers are damage compared with not having the extra item: 1.00 = it did nothing, 0.50 = it halved your damage.**

Name key: Flak Choke = shotgun · Tri-Barrel = triple shot · Quad Array = quad shot · Splitter Shells = shots split on hit ·
Orbital Uplink = orbital strike · Plasma Lance = laser · Charge Coil = charged beam · Arc Blade = boomerang.

About **120 two-item pairs** are broken:
- about 20 where one weapon silently deletes another
- about 35 where the second item makes you **weaker**
- about 70 where it does **nothing**

Most of them come from three root causes:

1. **Only one weapon runs.** Weapons have a priority list; the loser is switched off with no message.
2. **Shot mods only exist in the rifle's bullet code.** The laser, beam, orbital, blade and maul never run it, so most mods
   never fire for them.
3. **Penalties are global, bonuses aren't.** Flak / Rocket / Ring / Tri / Quad cut your fire rate for every weapon, but
   their bonus only works on rifle bullets. So on any other weapon you pay the cost and get nothing back.

---

## The key: what each weapon actually listens to

| Weapon | Uses | Ignores |
|---|---|---|
| **Rifle** (default; also Wire, Broker, Reaper, Hollow's soul) | everything | (nothing) |
| **Plasma Lance** | damage, fire rate (= beam DPS), size (width), Tri/Quad (extra beams, but **one enemy only takes one beam**), Phase (passes rocks), Cryo/Toxin/Incendiary, Mega Slug | Seeker, Ricochet, Piercer (already pierces), Splitter, Arc Coil, Wave, Gyro, Ring, Rocket, Flak, range, shot speed |
| **Charge Coil** | damage, fire rate (= charge speed), size, Tri/Quad (extra beams, same one-beam-per-enemy rule), statuses, Mega Slug | everything the Lance ignores, plus Phase (the beam already passes walls) |
| **Orbital Uplink** | damage, fire rate, shot speed (reticle speed only), statuses | **every shot mod**: Tri, Quad, Flak, Seeker, Ricochet, Piercer, Splitter, Arc Coil, Wave, Phase, Rocket, Gyro, Ring. Also size and range |
| **Arc Blade** | damage, size, shot speed, range (a longer throw means **fewer** throws), statuses (rolled once per throw at ~12–14%) | fire rate (only one blade at a time; it waits for the catch), Tri/Quad/Flak, Seeker, Ricochet, Splitter, Arc Coil, Wave, Gyro, Ring, Rocket's explosion, Piercer/Phase (already has both) |
| **Hollow's maul** | damage, fire rate, size (reach) | every shot mod **and every status**. They only work while the soul is out, because the soul uses the rifle |
| **Fuse's launcher** | nearly everything (it's built on the rifle) | Rocket Pod (gets overwritten), Cluster/Sticky Charges (bomb rounds aren't grenades). Piercer, Ring and Phase change it for the worse |
| **Hybrid's beam** | same as Charge Coil | also ignores Plasma Lance, Long Barrel (beam length is fixed at 230) and Jump Jets (already flies). Charge Coil only adds +0.5 damage |
| **Familiars** (Scout Drone, Turret Bud, Laser Wisp, Guardian Orb, Nibbles, Vesper's wisps) | their own fixed stats | every shot mod and every status. Only Wire's Buddy inherits, because Buddy *is* the rifle |

---

## List A: weapon vs weapon (one silently deletes the other)

Priority: **Fuse launcher > Orbital > Arc Blade > Charge Coil > Plasma Lance > Hollow's maul > rifle.** Pickup order doesn't
matter, and nothing tells you the new weapon did nothing.

| Combo | What happens |
|---|---|
| Plasma Lance + Charge Coil | Lance does nothing |
| Plasma Lance + Arc Blade | Lance does nothing |
| Plasma Lance + Orbital Uplink | Lance does nothing |
| Charge Coil + Arc Blade | Coil is just +0.5 damage |
| Charge Coil + Orbital Uplink | Coil is just +0.5 damage |
| Arc Blade + Orbital Uplink | Blade does nothing |
| Hollow + any weapon item | the maul is gone (the body uses the item); the soul still shoots the rifle |
| Fuse + any weapon item | the item does nothing (Coil = +0.5 damage). The README says this is intended |
| Hybrid + Plasma Lance | Lance does nothing |
| Hybrid + Charge Coil | +16% damage, nothing else: the "huge beam" stays short |
| Hybrid + Arc Blade / Orbital | Hybrid's charge beam, the whole character, is gone |
| Wire + Orbital Uplink | Buddy just hovers; Wire's identity is switched off |
| Broker + Orbital / Arc Blade | triple shot is gone; Broker still pays its fire-rate penalty |

## List B: 2-item combos that make you WEAKER

> **Fixed 2026-12-01:** a penalty now only applies when its item's effect happens. Every row below where the item did
> nothing now reads 1.00, or 1.25 for Rocket Pod, whose damage bonus still applies. Orbital + Flak + Tri went from 0.34 to 1.00.
> Still below 1.00 because the upside *does* happen: Lance + Tri / Quad (G5), Coil / Hybrid + Overclock (S8),
> Blade + Long Barrel (S2), Fuse + Piercer / Ring (H9).

| Main weapon | Second item → damage |
|---|---|
| **Orbital Uplink** | Flak **0.50** · Rocket Pod 0.64 · Ring Projector 0.68 · Tri-Barrel 0.84 · Quad Array 0.84 |
| **Plasma Lance** | Flak **0.49** · Ring 0.72 · Rocket 0.74 · Quad 0.77 · Tri 0.87 |
| **Charge Coil** | Flak 0.66 · Ring 0.66 · Overclock 0.76* · Rocket 0.83 |
| **Hybrid** | Flak 0.67 · Overclock 0.75* · Rocket 0.84 |
| **Arc Blade** | Overclock **0.60*** · Long Barrel 0.81 · Ricochet / Wave / Phase / Gyro 0.81 each (their small range bonus makes each throw longer) |
| **Hollow (maul)** | Flak 0.57 · Ring 0.70 · Tri 0.85 · Quad 0.85 · Rocket 0.89 |
| **Fuse** | Ring Projector **0.36** · Piercer **0.38** (bombs fly past the target, see List D) · Rocket Pod 0.84 |
| **Broker** | Tri-Barrel 0.91 (adds nothing; still costs fire rate) · Quad 0.82 vs one target (only 1 extra round, at −22% fire rate) |
| **Rifle** | Tri + Quad: you get Quad's 4 rounds with **both** fire-rate cuts (−31%) · Flak then Tri: Tri adds nothing, −12% fire rate |

Overclock for reference*: rifle / Lance / Orbital ×1.15, maul ×1.25, Fuse ×1.18. It's a small gain on bullets and a loss
on anything you hold the trigger for. The heat builds while the **trigger is held**, not per shot.

## List C: 2-item combos where one item does NOTHING (1.00)

- **Plasma Lance +** Seeker, Ricochet, Piercer, Splitter, Arc Coil, Wave Emitter, Gyro Ring, Long Barrel (8)
- **Charge Coil +** the same 8, plus Phase Rounds (9)
- **Orbital Uplink +** Seeker, Ricochet, Piercer, Splitter, Arc Coil, Wave, Phase, Gyro (8). Long Barrel only makes the reticle faster
- **Arc Blade +** Tri, Quad, Flak, Seeker, Piercer, Splitter, Arc Coil, Ring Projector (8). Rocket Pod is just +25% damage with
  no rockets, and fire-rate items (Nebula Fizz, Rapid Stim) do almost nothing
- **Hollow (maul) +** Seeker, Ricochet, Piercer, Splitter, Arc Coil, Wave, Phase, Gyro, Long Barrel, **Cryo, Toxin, Incendiary** (12)
- **Hybrid +** Seeker, Ricochet, Piercer, Splitter, Arc Coil, Wave, Phase, Gyro, Long Barrel, Plasma Lance, Jump Jets (11)
- **Fuse +** Plasma Lance, Orbital, Arc Blade. Cluster / Sticky Charges never touch the bomb rounds (only E-grenades)
- **Phantom +** Phase Rounds (only +30 range), Jump Jets
- **Gyro Ring +** Seeker, Wave Emitter, Long Barrel, Phase. Gyro replaces the shot's flight path, sets range to infinite and is
  already spectral. Measured: Seeker alone does 49 damage to an off-line target, Gyro + Seeker does 0
- **Ring Projector +** Piercer, Phase (rings already have both)
- **Any familiar + any shot mod or status**

## List D: combos that technically work but break each other

1. **Tri-Barrel + Quad Array don't stack.** You get 4 rounds either way, with both fire-rate penalties.
2. **Flak + Tri/Quad depends on pickup order.** Tri then Flak = 7 pellets, Flak then Tri = 5. Quad then Flak = 8, Flak then Quad = 5.
3. **Piercer + Rocket Pod:** rockets pass through the enemy and explode at the wall (measured x=904 vs the target at 680).
   **Ring Projector + Rocket Pod** does the same, because rings always pierce.
4. **Fuse + Piercer / Ring Projector:** bomb rounds sail past and blow up at the end of their range (x≈860 vs the target at 660).
5. **Gyro Ring + Splitter:** split pellets launch at speed 0 and hang in the air like mines for 6 s. It's a bug, but maybe a fun one.
6. **Gyro Ring + Rocket Pod:** the look depends on pickup order. Rocket after Gyro: every orbiting rocket points right.
   Gyro after Rocket: the rockets look like plain bullets.
7. **Phase Rounds (or Phantom) + Ricochet:** no rock bounces (phase skips rocks entirely), only the one wall bounce.
8. **Ricochet:** after a rock bounce it can't bounce off a wall (the wall bounce needs "never bounced").
9. **Splitter:** the text says "burst into 3 small shots" but the code fires 2. It only splits on enemies, not walls, and the
   pellets carry nothing (no status, homing, explosion or chain).
10. **Plasma Lance / Charge Coil + Tri/Quad:** the extra beams never stack on one enemy, so they only add coverage, and boss
    damage goes down.
11. **Overclock + anything you hold:** heat builds while the trigger is held, so the charge time and the blade's flight time all count as overheating.

## List E: 3-item stacks (measured, vs the first item alone)

| Stack | Damage | Why |
|---|---|---|
| **Orbital + Flak + Tri-Barrel** | **0.34** | your example: Orbital ignores both, and both cut its fire rate |
| Orbital + Flak + Splitter | 0.50 | Splitter does nothing; Flak halves the strikes |
| Charge Coil + Flak + Ring | 0.34 | |
| Plasma Lance + Flak + Ring | 0.36 | |
| Orbital + Flak + Rocket | 0.42 | |
| Hollow + Flak + Ring | 0.43 | |
| Plasma Lance + Flak + Tri | 0.44 | |
| Orbital + Ring + Quad | 0.50 | |
| Hybrid + Overclock + Flak | 0.50* | |
| Plasma Lance + Rocket + Quad | 0.59 | |
| Arc Blade + Overclock + Long Barrel | 0.61 | |
| Broker + Tri + Flak | 0.63 (vs a pack) | Tri adds nothing; Flak's cut stacks on Broker's |
| Rifle: Flak, then Tri, then Quad (in that order) | 5 pellets at 0.93 shots/s (Flak alone: 5 at 1.35) | Tri and Quad both do nothing. Picked Tri, then Quad, then Flak, you'd get 8 pellets |
| Any 3 weapon items | (n/a) | only the top one works (e.g. Lance + Coil + Blade = Blade + 0.5 damage) |
| Rocket + Piercer + Ring | (n/a) | every explosion happens at the wall |
| Gyro + Seeker + Wave | (n/a) | both do nothing |
| Phantom + Phase + Ricochet | (n/a) | Phase does nothing; Ricochet loses rock bounces |

---

## The big questions (answer these and most of the lists above go away)

> **Answered 2026-11-30:** 1 no · 2 combine them · 3 make multiples (more beams, barrages), the same for every family ·
> 4 mostly stack, but Quad + Flak = Flak replaces Quad · 7 split pellets yes, others no · 8 faster hitting / shooting ·
> 9 don't offer · 10 never give an item that does nothing. 5 and 6 are still open.
> **How** each pair combines: [COMBO_QUESTIONS.md](COMBO_QUESTIONS.md).

**1. Should an item's downside apply when its upside can't?** *Fixes all of List B (~35) and makes List E harmless.*
Right now Flak, Rocket, Ring, Tri and Quad cut fire rate for every weapon, but their upside only exists in rifle bullets.
My pick: **no**. Apply the penalty only where the bonus applies: in the volley cooldown, or behind a `gunOnly` flag.
This is the cheapest fix with the biggest payoff.

**2. When you own two weapons, what happens?** *Fixes List A (~20).*
Options:
- (a) The newest replaces the old one, and the old one drops on the pedestal. You already do this for actives.
- (b) Keep the priority list, but tell the player ("REPLACES ARC BLADE" / "NO EFFECT").
- (c) Real fusions (Lance + Orbital = beam strike). The most fun, and the most work.

Sub-question: can a character's own weapon be replaced? Today Fuse's can't, but Hollow's and Hybrid's can.

**3. What does each shot mod mean for a weapon that doesn't fire bullets?** *Fixes List C (~70).*
Don't design all 15 × 5 cells. Group the mods into four families and write one rule per family per weapon:
- **COUNT** (Tri / Quad / Flak): e.g. Orbital → extra strikes around the reticle; Blade → 2–3 blades
- **PATH** (Seeker / Wave / Ricochet / Gyro): e.g. Orbital + Seeker → the reticle drifts onto the nearest enemy; Laser + Ricochet → the beam reflects
- **ON-HIT** (Splitter / Arc Coil / Rocket / statuses): run the same on-hit code for every enemy a beam, strike or blade touches (this alone fixes the maul's statuses)
- **BODY** (Piercer / Phase / Mega / Ring): bigger or longer strike, swing or blade

Any cell you don't design gets filtered out of the item pools while you hold that weapon.

**4. Do multishot items add up, and should pickup order matter?** *Fixes Tri+Quad, the Flak order bug, Broker+Tri.*
My pick: **order never matters**. Count the rounds from the set of items you own (e.g. +2 / +3 / +4), not from the order the hooks run.

**5. What does "pierce" do to something that explodes on hit?** *Fixes Piercer/Ring + Rocket, Fuse + Piercer/Ring.*
My pick: explode on each enemy it passes through (or on the first) and keep flying. Don't move the blast to the wall.

**6. Do item effects layer or overwrite?** *Fixes Gyro + Seeker/Wave, Gyro + Splitter mines, pickup-order looks.*
Gyro Ring and Rocket Pod replace the shot's motion and drawing. My pick: motion stacks in layers (orbit + homing = it peels
off toward enemies; orbit + wave = a wobbly orbit), and nothing depends on pickup order.

**7. Do "child" shots inherit your mods?** *Split pellets, Arc Coil arcs, familiars, Vesper's wisps.*
Only Buddy inherits today. My pick: at least on-hit statuses carry over. For familiars, decide yes/no or make it an item.

**8. What do fire rate and Overclock mean for weapons that aren't on a timer?** *Fixes Overclock + Blade/Coil/Hybrid, range hurting the Blade.*
My pick:
- Overclock heats per shot or charge, not per held trigger.
- Fire rate on the Blade gives a faster return or a second blade.
- Range on the Blade shouldn't slow the round trip.

**9. What happens when an item duplicates a character's kit?**
*Phantom + Phase/Jets · Hybrid + Jets/Coil/Lance/Long Barrel · Broker + Tri · Fuse + Rocket/Cluster/Sticky · Hollow + statuses.*
Options: don't offer them to that character, or turn them into a small upgrade (the genre-standard answer).

**10. Safety net: should the game ever hand you a dead item silently?**
Even before fixing the above, a pedestal or banner tag ("NO EFFECT WITH ORBITAL UPLINK"), or a pool filter, stops the
"I picked it up and nothing happened" moment. This is a quick first step.

---

## Re-run after changes

Open in Chrome (or headless with `--dump-dom`); it prints JSON:

- `tools/combotest.html?part=matrix`: every weapon/character × every shot and stat item, vs 4 target layouts
- `tools/combotest.html?part=combos`: weapon priority, multishot pickup order, where explosions land, Gyro checks, 3-item stacks
- `tools/combotest.html?part=oc`: Overclock in a 30 s fight on every weapon

Open rooms with no rocks: Ricochet, Phase and Cryo (which slows rather than damages) read 1.00 in the matrix even with the rifle. That's the test room, not a bug.
