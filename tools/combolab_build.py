#!/usr/bin/env python3
"""Rebuild the DATA block in combolab.html from COMBO_QUESTIONS.md.

    python3 tools/combolab_build.py

Questions + options come from COMBO_QUESTIONS.md (`**ID · title**`, then `- a ★ text`).
This file adds, per question: the test loadout, a one-line "TODAY" (what the game does now),
and variants to try. Item names and groups are read from the game source.
"""
import datetime, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

# ---------------------------------------------------------------- items + characters
art = rd('src/art/items.js')
ITEMS = dict(re.findall(r"\['([a-z_]+)', '([^']+)', '(?:passive|active)'", art))
ITEMS.update(re.findall(r"\['([a-z_]+)', '([^']+)', '[^']*', '[^']*', \(c", art))  # familiars
pools = rd('src/game/items.js')
def pool(name):
    m = re.search(r"const %s = \[([^\]]*)\]" % name, pools)
    return re.findall(r"'([a-z_]+)'", m.group(1)) if m else []
WEAPONS = ['plasma_lance', 'charge_coil', 'orbital_uplink', 'arc_blade']
GROUPS = {
    'Weapons': WEAPONS,
    'Shot mods': pool('SHOT') + ['mega_slug', 'phase_rounds'],
    'Stats': pool('STAT'),
    'Defense & utility': pool('DEF'),
    'Actives': pool('ACT'),
    'Familiars': pool('FAM'),
}
for g in GROUPS.values():
    for i in g: ITEMS.setdefault(i, i.replace('_', ' ').title())
CHARS = [['ranger', 'Ranger'], ['bulwark', 'Bulwark'], ['scrapper', 'Scrapper'], ['reaper', 'Reaper'], ['phantom', 'Phantom'],
         ['hybrid', 'Hybrid'], ['broker', 'Broker'], ['wire', 'Wire'], ['proto', 'Proto'], ['null', 'Null'], ['hollow', 'Hollow'],
         ['vesper', 'Vesper'], ['twins', 'Rook & Raze'], ['fuse', 'Fuse'], ['forge', 'Forge']]

# ---------------------------------------------------------------- per-question test setup
# id: (char, [items in pickup order], enemies, layout, today, [(variant label, char, [items]), ...])
R = 'ranger'
def L(items, now, char=R, enemies='dummy5', layout='none', alts=()):
    return dict(char=char, items=items, enemies=enemies, layout=layout, now=now, alts=list(alts))
def alt(label, items, char=R): return (label, char, items)
LANCE, COIL, ORB, BLADE = WEAPONS
SETUP = {
    'G1': L([LANCE, ORB], 'Only one weapon runs (a fixed priority list); the other does nothing.', alts=[alt('Coil + Blade', [COIL, BLADE])]),
    'G2': L([LANCE, COIL, ORB], 'Only the highest-priority weapon runs; the other two do nothing.'),
    'G3': L(['tri_barrel', 'flak_choke'], 'Order matters today: Tri then Flak = 7 pellets, Flak then Tri = 5.', alts=[alt('Flak then Tri', ['flak_choke', 'tri_barrel'])]),
    'G4': L([LANCE, 'tri_barrel'], 'Rifle: Tri / Quad copies hit for full damage, Flak pellets for 60%.', alts=[alt('Rifle + Tri', ['tri_barrel']), alt('Rifle + Flak', ['flak_choke'])]),
    'G5': L([LANCE, 'tri_barrel'], 'A second beam never hits an enemy the first beam is already hitting (one target: ×0.87).', enemies='dummy1'),
    'G6': L([ORB, 'flak_choke'], 'Since 2026-12-01 a penalty only applies when its effect happens, so Flak on Orbital is free (and does nothing).'),
    'G7': L([ORB, 'tri_barrel', 'seeker', 'toxin'], 'Orbital ignores Tri and Seeker; Toxin works.', enemies='shamblers'),
    'G8': L(['seeker', ORB], 'Weapons are offered no matter which mods you hold; Seeker goes dead here.'),
    'G9': L([LANCE, 'arc_coil'], 'Beams roll statuses every 0.1 s (12–14%); Arc Coil and Splitter never trigger on beams; the maul never triggers anything.', enemies='shamblers'),
    'G10': L([LANCE, ORB], 'No hint: you find out by trying.'),

    'F1': L([LANCE, COIL], 'Charge Coil wins; Plasma Lance does nothing.'),
    'F2': L([LANCE, ORB], 'Orbital wins; Plasma Lance does nothing.'),
    'F3': L([LANCE, BLADE], 'Arc Blade wins; Plasma Lance does nothing.'),
    'F4': L([COIL, ORB], 'Orbital wins; Charge Coil only adds +0.5 damage.'),
    'F5': L([COIL, BLADE], 'Arc Blade wins; Charge Coil only adds +0.5 damage.'),
    'F6': L([ORB, BLADE], 'Orbital wins; Arc Blade does nothing.'),
    'F7': L([LANCE], 'Any weapon item replaces the maul on the body (the soul still shoots the rifle).', char='hollow', enemies='shamblers',
            alts=[alt('+ Orbital', [ORB], 'hollow'), alt('+ Arc Blade', [BLADE], 'hollow'), alt('+ Charge Coil', [COIL], 'hollow'), alt('Plain Hollow', [], 'hollow')]),
    'F8': L([LANCE], 'The soul shoots the rifle. Press Space to split the soul out.', char='hollow', enemies='shamblers'),
    'F9': L([ORB], 'The launcher always wins; weapon items do nothing (Charge Coil = +0.5 damage).', char='fuse',
            alts=[alt('+ Arc Blade', [BLADE], 'fuse'), alt('+ Charge Coil', [COIL], 'fuse'), alt('+ Plasma Lance', [LANCE], 'fuse')]),
    'F10': L([LANCE], 'Lance: does nothing. Orbital / Arc Blade: replace Hybrid\'s beam entirely.', char='hybrid',
             alts=[alt('+ Orbital', [ORB], 'hybrid'), alt('+ Arc Blade', [BLADE], 'hybrid'), alt('Plain Hybrid', [], 'hybrid')]),
    'F11': L([ORB], 'Buddy just hovers; strikes come from the reticle.', char='wire'),

    'C1': L([LANCE, 'tri_barrel'], '3 / 4 beams fan out, but one enemy only takes one beam (one target: ×0.87 / ×0.77).', alts=[alt('Quad', [LANCE, 'quad_array'])]),
    'C2': L([LANCE, 'flak_choke'], 'Flak does nothing on the Lance (its price is idle now).'),
    'C3': L([COIL, 'tri_barrel'], 'Extra mega beams fan out: more area, same damage to one target.', alts=[alt('Quad', [COIL, 'quad_array']), alt('Hybrid + Tri', ['tri_barrel'], 'hybrid')]),
    'C4': L([COIL, 'flak_choke'], 'Flak does nothing on the Coil (its price is idle now).'),
    'C5': L([ORB, 'tri_barrel'], 'Orbital ignores Tri / Quad (price idle).', alts=[alt('Quad', [ORB, 'quad_array'])]),
    'C6': L([ORB, 'flak_choke'], 'Orbital ignores Flak (price idle).'),
    'C7': L([BLADE, 'tri_barrel'], 'Arc Blade ignores Tri / Quad.', alts=[alt('Quad', [BLADE, 'quad_array'])]),
    'C8': L([BLADE, 'flak_choke'], 'Arc Blade ignores Flak.'),
    'C9': L(['tri_barrel'], 'The maul ignores Tri / Quad (price idle).', char='hollow', enemies='shamblers', alts=[alt('Quad', ['quad_array'], 'hollow')]),
    'C10': L(['flak_choke'], 'The maul ignores Flak (price idle).', char='hollow', enemies='shamblers'),
    'C11': L(['gyro_ring', 'tri_barrel'], 'The copies bunch up together on the orbit.', enemies='shamblers', alts=[alt('Quad', ['gyro_ring', 'quad_array']), alt('Flak', ['gyro_ring', 'flak_choke'])]),
    'C12': L(['tri_barrel', 'quad_array'], '4 rounds: Tri adds nothing (its price is idle).'),
    'C13': L(['tri_barrel', 'flak_choke'], 'Tri then Flak = 7 pellets; Flak then Tri = 5 (Tri idle).', alts=[alt('Flak then Tri', ['flak_choke', 'tri_barrel'])]),
    'C14': L(['quad_array', 'flak_choke'], 'Quad then Flak = 8 pellets (you decided Flak should replace Quad); Flak then Quad = 5 (Quad idle).', alts=[alt('Flak then Quad', ['flak_choke', 'quad_array'])]),
    'C15': L(['quad_array'], 'Broker + Quad = 4 rounds (Broker\'s slower trigger is idle). Broker + Orbital: no triple, no penalty.', char='broker',
             alts=[alt('Broker + Orbital', [ORB], 'broker'), alt('Broker + Flak', ['flak_choke'], 'broker'), alt('Plain Broker', [], 'broker')]),
    'C16': L(['tri_barrel', 'quad_array', 'flak_choke'], 'Only live multishots pay. Quad + Flak multiply: 8 rounds at ×0.39 fire rate.'),

    'P1': L([LANCE, 'seeker'], 'The Lance ignores Seeker.', enemies='shamblers'),
    'P2': L([LANCE, 'wave_emitter'], 'The Lance ignores Wave (its range bonus is idle).'),
    'P3': L([LANCE, 'ricochet'], 'The Lance ignores Ricochet.', layout='rocks'),
    'P4': L([LANCE, 'gyro_ring'], 'The Lance ignores Gyro Ring.', enemies='shamblers'),
    'P5': L([COIL, 'seeker'], 'Charge Coil ignores every PATH mod.', alts=[alt('Wave', [COIL, 'wave_emitter']), alt('Ricochet', [COIL, 'ricochet']), alt('Gyro', [COIL, 'gyro_ring'])]),
    'P6': L([ORB, 'seeker'], 'Orbital ignores Seeker.', enemies='shamblers'),
    'P7': L([ORB, 'wave_emitter'], 'Orbital ignores Wave.'),
    'P8': L([ORB, 'ricochet'], 'Orbital ignores Ricochet.'),
    'P9': L([ORB, 'gyro_ring'], 'Orbital ignores Gyro Ring.'),
    'P10': L([BLADE, 'seeker'], 'Arc Blade ignores Seeker.', enemies='shamblers'),
    'P11': L([BLADE, 'wave_emitter'], 'Arc Blade ignores Wave (its range bonus is idle now).'),
    'P12': L([BLADE, 'ricochet'], 'Arc Blade ignores Ricochet (its range bonus is idle now).', layout='rocks'),
    'P13': L([BLADE, 'gyro_ring'], 'Arc Blade ignores Gyro Ring (its range bonus is idle now).', enemies='shamblers'),
    'P14': L(['seeker'], 'The maul ignores Seeker.', char='hollow', enemies='shamblers'),
    'P15': L(['wave_emitter'], 'The maul ignores Wave.', char='hollow', enemies='shamblers'),
    'P16': L(['ricochet'], 'The maul ignores Ricochet; swatted shots just vanish.', char='hollow', enemies='spitters'),
    'P17': L(['gyro_ring'], 'The maul ignores Gyro Ring.', char='hollow', enemies='shamblers'),
    'P18': L(['gyro_ring', 'seeker'], 'Gyro overwrites Seeker: orbiting shots never home.', enemies='shamblers'),
    'P19': L(['gyro_ring', 'wave_emitter'], 'Gyro overwrites Wave.', enemies='shamblers'),
    'P20': L(['gyro_ring', 'ricochet'], 'Orbiting shots bounce once off the room edge at most.', enemies='shamblers'),
    'P21': L(['gyro_ring', 'long_barrel'], 'Range does nothing for orbiting shots.', enemies='shamblers'),
    'P22': L(['phase_rounds', 'ricochet'], 'No rock bounces; one wall bounce.', layout='rocks', alts=[alt('Phantom + Ricochet', ['ricochet'], 'phantom')]),

    'H1': L([LANCE, 'splitter'], 'The Lance ignores Splitter.', enemies='shamblers'),
    'H2': L([LANCE, 'arc_coil'], 'The Lance ignores Arc Coil.', enemies='shamblers', alts=[alt('Coil + Arc Coil', [COIL, 'arc_coil'])]),
    'H3': L([LANCE, 'rocket_pod'], 'No rockets on the Lance: Rocket Pod is a plain +25% damage (its fire-rate cut is idle).', alts=[alt('Coil + Rocket', [COIL, 'rocket_pod'])]),
    'H4': L([ORB, 'splitter'], 'Orbital ignores Splitter.', enemies='shamblers'),
    'H5': L([ORB, 'arc_coil'], 'Orbital ignores Arc Coil.', enemies='shamblers'),
    'H6': L([ORB, 'rocket_pod'], 'No rockets: +25% damage only (fire-rate cut idle).'),
    'H7': L([BLADE, 'splitter'], 'Arc Blade ignores Splitter and Arc Coil; Rocket Pod = +25% damage, no blast.', enemies='shamblers',
            alts=[alt('Arc Coil', [BLADE, 'arc_coil']), alt('Rocket Pod', [BLADE, 'rocket_pod'])]),
    'H8': L(['toxin'], 'The maul never triggers on-hit effects or statuses.', char='hollow', enemies='shamblers',
            alts=[alt('Splitter', ['splitter'], 'hollow'), alt('Arc Coil', ['arc_coil'], 'hollow'), alt('Rocket Pod', ['rocket_pod'], 'hollow')]),
    'H9': L(['rocket_pod', 'piercer'], 'The blast happens at the wall, not on the enemy (x≈904 vs the target at 680).', enemies='dummy1',
            alts=[alt('Rocket + Ring', ['rocket_pod', 'ring_projector']), alt('Fuse + Piercer', ['piercer'], 'fuse'), alt('Fuse + Ring', ['ring_projector'], 'fuse')]),
    'H10': L(['splitter', 'incendiary'], 'Split pellets are plain: no status, homing, chain or blast.', enemies='shamblers'),
    'H11': L(['splitter'], '2 pellets, sideways; the item text says 3.', enemies='shamblers'),
    'H12': L(['splitter'], 'Splits on enemies only.', layout='rocks'),
    'H13': L(['gyro_ring', 'splitter'], 'Split pellets launch at speed 0 and hang in the air for 6 s.', enemies='shamblers'),
    'H14': L([BLADE, 'incendiary'], 'The blade rolls a status once per throw at 12–14% (bullets: 30–35% each).', enemies='shamblers'),

    'B1': L([LANCE, 'piercer'], 'The beam already pierces: Piercer does nothing.'),
    'B2': L([COIL, 'phase_rounds'], 'The beam already passes walls: Phase does nothing.', layout='rocks'),
    'B3': L([ORB, 'piercer'], 'Orbital ignores Piercer / Phase.', alts=[alt('Phase', [ORB, 'phase_rounds'])]),
    'B4': L([ORB, 'mega_slug'], 'Damage up only (×1.06); the strike isn\'t any bigger.'),
    'B5': L([ORB, 'ring_projector'], 'Orbital ignores Ring (price idle).'),
    'B6': L([BLADE, 'piercer'], 'The blade already pierces and passes walls.', alts=[alt('Phase', [BLADE, 'phase_rounds'])]),
    'B7': L([BLADE, 'ring_projector'], 'Arc Blade ignores Ring.'),
    'B8': L([LANCE, 'ring_projector'], 'The Lance ignores Ring (price idle).'),
    'B9': L([COIL, 'ring_projector'], 'Charge Coil ignores Ring (price idle).'),
    'B10': L(['piercer'], 'The maul ignores Piercer.', char='hollow', enemies='shamblers'),
    'B11': L(['phase_rounds'], 'The maul ignores Phase.', char='hollow', layout='rocks'),
    'B12': L(['ring_projector'], 'The maul ignores Ring (price idle).', char='hollow', enemies='shamblers'),
    'B13': L(['ring_projector', 'piercer'], 'Rings already pierce and pass walls.', alts=[alt('Ring + Phase', ['ring_projector', 'phase_rounds'])]),
    'B14': L(['phase_rounds'], 'Bombs pass rocks instead of breaking them.', char='fuse', layout='rocks'),
    'B15': L(['rocket_pod'], 'The bombs overwrite the rocket: +25% damage only (fire-rate cut idle).', char='fuse'),
    'B16': L(['cluster_charges'], 'Only E-grenades split / stick; bomb rounds don\'t.', char='fuse', enemies='shamblers', alts=[alt('Sticky', ['sticky_charges'], 'fuse')]),

    'S1': L([BLADE, 'nebula_fizz'], 'Fire rate barely matters: one blade at a time, and it waits for the catch.', alts=[alt('Rapid Stim (Space)', [BLADE, 'rapid_stim'])]),
    'S2': L([BLADE, 'long_barrel'], 'A longer throw = fewer throws (×0.81 on close targets).'),
    'S3': L([ORB, 'long_barrel'], 'Range does nothing for Orbital.'),
    'S4': L([ORB, 'long_barrel'], 'Shot speed moves the reticle faster.'),
    'S5': L([LANCE, 'long_barrel'], 'Range and shot speed do nothing for beams.'),
    'S6': L(['long_barrel'], 'Range and shot speed do nothing for the maul (size = reach).', char='hollow', enemies='shamblers'),
    'S7': L(['overclock', BLADE], 'Heat builds while the trigger is held (not while the blade is in the air, fixed 2026-12-01).',
            alts=[alt('Overclock + Coil', ['overclock', COIL]), alt('Overclock rifle', ['overclock'])]),
    'S8': L([COIL, 'overclock'], 'Charging heats it: Coil + Overclock ×0.76 over a 30 s fight.', alts=[alt('Hybrid + Overclock', ['overclock'], 'hybrid')]),
    'S9': L(['long_barrel'], 'The beam stays 230 long.', char='hybrid'),

    'K1': L(['phase_rounds'], 'All of these are offered today and do nothing (or only a small stat).', char='phantom',
            alts=[alt('Phantom + Jump Jets', ['jump_jets'], 'phantom'), alt('Hybrid + Jump Jets', ['jump_jets'], 'hybrid'), alt('Hybrid + Charge Coil', [COIL], 'hybrid'),
                  alt('Broker + Tri', ['tri_barrel'], 'broker'), alt('Fuse + Rocket', ['rocket_pod'], 'fuse')]),
}

# extra entries that aren't in COMBO_QUESTIONS.md: two leftover bugs and the 3-item stacks
STACK_OPTS = [{'k': 'a', 'star': True, 'text': 'Just follow my answers for each pair; no special combo'},
              {'k': 'b', 'star': False, 'text': 'It needs its own special combo (write it below)'}]
EXTRA = [
    ('X1', 'Gyro Ring + Rocket Pod: the look depends on pickup order', [
        {'k': 'a', 'star': True, 'text': 'Fix: orbiting rockets point along the orbit, whichever you picked up first'},
        {'k': 'b', 'star': False, 'text': 'Orbiting shots keep the plain bullet look'}],
     L(['gyro_ring', 'rocket_pod'], 'Rocket after Gyro: every orbiting rocket points right. Gyro after Rocket: they look like plain bullets.', enemies='shamblers',
       alts=[alt('Rocket then Gyro', ['rocket_pod', 'gyro_ring'])])),
    ('X2', 'Ricochet: a rock bounce uses up the wall bounce', [
        {'k': 'a', 'star': True, 'text': 'Fix: up to 3 bounces off anything (rocks and walls share the count)'},
        {'k': 'b', 'star': False, 'text': 'Keep it as it is'}],
     L(['ricochet'], 'After bouncing off a rock, a shot dies on the next wall.', layout='rocks')),
] + [(f'E{i + 1}', title, STACK_OPTS, setup) for i, (title, setup) in enumerate([
    ('Orbital + Flak + Tri-Barrel', L([ORB, 'flak_choke', 'tri_barrel'], 'Was ×0.34; now ×1.00 (prices idle). Orbital still ignores both.')),
    ('Plasma Lance + Flak + Ring Projector', L([LANCE, 'flak_choke', 'ring_projector'], 'Was ×0.36; now ×1.00. The Lance ignores both.')),
    ('Charge Coil + Flak + Ring Projector', L([COIL, 'flak_choke', 'ring_projector'], 'Was ×0.34; now ×1.00. The Coil ignores both.')),
    ('Hollow + Flak + Ring Projector', L(['flak_choke', 'ring_projector'], 'Was ×0.43; now ×1.00. The maul ignores both.', char='hollow', enemies='shamblers')),
    ('Arc Blade + Overclock + Long Barrel', L([BLADE, 'overclock', 'long_barrel'], 'Was ×0.61; now ×0.81 (Long Barrel\'s longer throw still costs throws).')),
    ('Broker + Tri-Barrel + Flak', L(['tri_barrel', 'flak_choke'], 'Tri adds nothing (idle); Flak + Broker\'s triple = 7 pellets, both penalties.', char='broker', enemies='shamblers')),
    ('Flak, then Tri, then Quad (rifle)', L(['flak_choke', 'tri_barrel', 'quad_array'], '5 pellets: Tri and Quad add nothing (both idle now). In the order Tri, Quad, Flak you get 8.',
                                         alts=[alt('Tri, Quad, Flak', ['tri_barrel', 'quad_array', 'flak_choke'])])),
    ('Rocket Pod + Piercer + Ring Projector', L(['rocket_pod', 'piercer', 'ring_projector'], 'Every blast happens at the wall.', enemies='dummy1')),
    ('Gyro Ring + Seeker + Wave', L(['gyro_ring', 'seeker', 'wave_emitter'], 'Seeker and Wave both do nothing.', enemies='shamblers')),
    ('Phantom + Phase Rounds + Ricochet', L(['phase_rounds', 'ricochet'], 'Phase does nothing (already spectral); Ricochet loses rock bounces.', char='phantom', layout='rocks')),
])]

# ---------------------------------------------------------------- parse the questions
md = rd('COMBO_QUESTIONS.md')
sections, entries, sec = [], [], None
for line in md.splitlines():
    m = re.match(r'^## ([A-Z]) · (.+)$', line)
    if m:
        sec = m.group(1); sections.append({'id': sec, 'name': re.sub(r'\s*\(.*\)$', '', m.group(2)).strip()}); continue
    if line.startswith('## '): sec = None; continue
    m = re.match(r'^\*\*([A-Z]\d+) · (.+?)\*\*\s*(\((.*)\))?\s*$', line)
    if m and sec:
        entries.append({'id': m.group(1), 'sec': sec, 'title': m.group(2), 'ctx': m.group(4) or '', 'opts': []}); continue
    m = re.match(r'^- ([a-e]) (★ )?(.+)$', line)
    if m and entries and sec:
        entries[-1]['opts'].append({'k': m.group(1), 'star': bool(m.group(2)), 'text': m.group(3).strip()})

missing = [e['id'] for e in entries if e['id'] not in SETUP]
if missing: sys.exit('no test setup for: ' + ', '.join(missing))
unknown = [i for s in list(SETUP.values()) + [x[3] for x in EXTRA] for i in s['items'] + [j for a in s['alts'] for j in a[2]] if i not in ITEMS]
if unknown: sys.exit('unknown item ids: ' + ', '.join(sorted(set(unknown))))

def finish(e, s):
    e['now'] = s['now'] or e.get('ctx', '')
    e['load'] = {k: s[k] for k in ('char', 'items', 'enemies', 'layout')}
    e['alts'] = [{'label': a[0], 'char': a[1], 'items': a[2]} for a in s['alts']]
    e.pop('ctx', None)
    return e
entries = [finish(e, SETUP[e['id']]) for e in entries]
sections.append({'id': 'X', 'name': 'Leftover bugs + 3-item stacks'})
entries += [finish({'id': i, 'sec': 'X', 'title': t, 'opts': o}, s) for i, t, o, s in EXTRA]

DATA = {'built': datetime.date.today().isoformat(), 'sections': sections, 'entries': entries,
        'items': ITEMS, 'groups': GROUPS, 'chars': CHARS}
p = os.path.join(ROOT, 'combolab.html')
html = open(p, encoding='utf-8').read()
new, n = re.subn(r'/\*DATA\*/.*?/\*END DATA\*/', lambda _: '/*DATA*/' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')) + '/*END DATA*/', html, flags=re.S)
if n != 1: sys.exit('DATA block not found in combolab.html')
open(p, 'w', encoding='utf-8').write(new)
print(f'combolab.html: {len(entries)} entries in {len(sections)} sections, {len(ITEMS)} items')
