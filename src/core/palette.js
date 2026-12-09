/* =====================================================================
   PALETTE — the single source of color truth for every asset.
   Hero ramps are sampled from reference/hero-reference.webp.
   Every ramp: dd (deep) · d (shade) · b (base) · l (light) · ll (glint)
   RULES
   - Outline is always P.ink. Never pure black, never colored outlines
     (exception: glows / energy, which have no outline).
   - A shape uses ONE ramp. Shade = d, body = b, rim light = l.
   - Hero energy is GOLD. Enemy energy is MAGENTA. Alien bio-glow is ACID.
     Keep those three readable against every floor.
   ===================================================================== */
(function () {
  const ART = (window.ART = window.ART || {});

  const P = (ART.P = {
    ink: '#121214',            // universal outline
    inkSoft: '#2a2730',        // interior detail lines on dark parts
    shadow: 'rgba(8,8,14,0.34)',

    /* ---------- HERO (sampled from reference) ---------- */
    olive:    { dd: '#3c4224', d: '#545c31', b: '#737b44', l: '#8f9855', ll: '#adb571' },
    teal:     { dd: '#243336', d: '#34494c', b: '#4b6466', l: '#658283', ll: '#86a3a2' },
    charcoal: { dd: '#18171b', d: '#26242a', b: '#3d3943', l: '#57525e', ll: '#736d7b' },
    cream:    { dd: '#9c8a66', d: '#cdb68d', b: '#f2dcb2', l: '#fff3da', ll: '#ffffff' },
    gold:     { dd: '#7a4608', d: '#c27510', b: '#f4a922', l: '#ffd35a', ll: '#fff4c2' },
    visorEye: '#2a1704',       // eye shapes drawn on the gold visor

    /* ---------- ENERGY ---------- */
    heroShot:  { core: '#fffbe8', b: '#ffc53d', d: '#e07d12', rgb: '255,190,60' },
    enemyShot: { core: '#ffe3f1', b: '#ff3e9b', d: '#b0125e', rgb: '255,60,155' },
    acid:      { core: '#f7ffd6', b: '#c4f53a', d: '#7dbb1c', rgb: '196,245,58' },
    plasma:    { core: '#effeff', b: '#5fe3ff', d: '#1a8fb8', rgb: '90,225,255' },

    /* ---------- ALIENS ---------- */
    flesh:  { dd: '#3a1030', d: '#6e1e52', b: '#a8387a', l: '#d9659f', ll: '#f7a6cb' },
    chitin: { dd: '#1a1222', d: '#2c1f3a', b: '#46315a', l: '#644a7f', ll: '#8a6ca6' },
    bile:   { dd: '#2f4a10', d: '#55801c', b: '#8cbf2a', l: '#c4f53a', ll: '#ecffa6' },  // alien goo / blood
    membrane:{ dd: '#4a2a12', d: '#8a5424', b: '#c9874a', l: '#eab27a', ll: '#ffe0bd' }, // sacs, wings
    tooth:  { d: '#bdae8e', b: '#efe6cf', l: '#ffffff' },

    /* ---------- ENVIRONMENT ---------- */
    steel:  { dd: '#16161b', d: '#222229', b: '#302f38', l: '#413f4b', ll: '#57545f' },
    deck:   { dd: '#1f1d1f', d: '#2b2829', b: '#3a3637', l: '#4a4545', ll: '#5e5857' },  // warm floor plates
    rock:   { dd: '#2a1f1a', d: '#43322a', b: '#5e4738', l: '#7b5f4a', ll: '#9c7d63' },
    hazard: { d: '#b88a1a', b: '#f2c230', l: '#ffe07a' },
    alarm:  { dd: '#5a0c14', d: '#8e1a22', b: '#d8343c', l: '#ff6b63', ll: '#ffb3a8', rgb: '255,70,70' },
    shield: { dd: '#14305a', d: '#1f4f8a', b: '#3d8be0', l: '#86c4ff', ll: '#d6ecff', rgb: '110,180,255' },
    health: { dd: '#5a0c14', d: '#9a1b26', b: '#e0353f', l: '#ff7a6e', ll: '#ffd0c4' },
    credit: { dd: '#6a4a0a', d: '#b07d16', b: '#eabf3a', l: '#ffe08a', ll: '#fff7d6' },
    tech:   { dd: '#0f2c33', d: '#185363', b: '#2a8aa0', l: '#56c4d6', ll: '#b8f3fb' },
    hive:   { dd: '#1e0d1c', d: '#371733', b: '#58254f', l: '#7d3a6f', ll: '#a65b93' },
  });

  /* CREW — every playable character. Same rig + animation set; each one
     swaps palette ramps AND kit parts (src/art/crew.js) for its own
     silhouette. Gameplay rules live in src/game/characters.js.
     kit keys: helm · pads · gun · back · chest · hold · scale · fly · holo · eyeCol · faceMap */
  const R = (dd, d, b, l, ll) => ({ dd, d, b, l, ll });
  P.skins = {
    ranger: { name: 'Ranger', primary: P.olive, secondary: P.teal, joint: P.charcoal, trim: P.cream, visor: P.gold },
    bulwark: { name: 'Bulwark',
      primary: R('#2c3646', '#3f4c60', '#5a6a82', '#7b8ca3', '#a3b2c6'),
      secondary: R('#1a1f29', '#252c38', '#343d4c', '#485264', '#646f82'),
      joint: P.charcoal, trim: R('#7a2a1c', '#b8452c', '#ee6a48', '#ff9a78', '#ffd2c0'),
      visor: R('#0f4a3a', '#1f8a6a', '#3fd0a0', '#9af5d2', '#e6fff6'),
      helm: 'bulwark', pads: 'heavy', back: 'shield', chest: 'plate', scale: 1.07, eyeCol: '#06261c' },
    scrapper: { name: 'Scrapper',
      primary: R('#5a4a2c', '#86704a', '#b39a6a', '#d1bb8c', '#eedcb4'),
      secondary: R('#3a2218', '#5a3424', '#7c4a32', '#9c6446', '#bf8a68'),
      joint: P.charcoal, trim: R('#1d3a3a', '#2b5856', '#3f7f7a', '#5fa49c', '#9acfc6'),
      visor: R('#5a2206', '#a84a0c', '#f28a1e', '#ffc060', '#fff0cc'),
      scarf: R('#4a1410', '#7a2218', '#b0362a', '#d65a46', '#f49a82'),
      helm: 'scout', pads: 'light', gun: 'scrap', back: ['scarf', 'scrap'], scale: 0.95 },
    reaper: { name: 'Reaper',
      primary: R('#0e0d11', '#17161c', '#24222b', '#36333f', '#4c4857'),
      secondary: R('#1c1a20', '#29262f', '#3a3641', '#4e4957', '#68626f'),
      joint: R('#0b0a0d', '#121115', '#1c1b21', '#2a2830', '#3c3a44'),
      trim: R('#4a0a12', '#7e1420', '#c42234', '#ee4a56', '#ff9a9e'),
      visor: R('#2a0408', '#4e0a12', '#7e1220', '#b02a38', '#e0606a'),
      cape: R('#22060a', '#3e0c14', '#5e141e', '#82202e', '#a63a48'),
      helm: 'reaper', pads: 'spiked', gun: 'reaper', back: 'cape', eyeCol: '#ffe3e6', faceMap: { normal: 'focus' } },
    phantom: { name: 'Phantom',
      primary: R('#1a4a66', '#2a6f94', '#4aa2c8', '#7ccbe6', '#c0f0ff'),
      secondary: R('#123a52', '#1d5675', '#2f7ba0', '#53a3c6', '#9cd8ee'),
      joint: R('#0c2636', '#143a52', '#1f5270', '#2f6d8e', '#4f90b0'),
      trim: R('#5aa0b8', '#8fd0e6', '#d6f6ff', '#ffffff', '#ffffff'),
      visor: R('#3a7a96', '#6ab8d6', '#c8f2ff', '#ffffff', '#ffffff'),
      holo: true, fly: 'float', eyeCol: '#0b3550' },
    hybrid: { name: 'Hybrid',
      primary: R('#22162c', '#33223f', '#4a3358', '#664a78', '#8a6c9e'),
      secondary: R('#1a1420', '#261d2e', '#362a40', '#4b3c58', '#685874'),
      joint: P.charcoal, trim: R('#3e5a10', '#6a9a1e', '#b4e83a', '#d6ff7a', '#f2ffc8'),
      visor: R('#14121a', '#221e2a', '#35303f', '#4a4456', '#6a6378'),
      helm: 'hybrid', pads: 'hybrid', gun: 'bio', back: 'wings', fly: 'wings', eyeCol: '#c4f53a' },
    broker: { name: 'Broker',
      primary: R('#5a3e12', '#8e6420', '#c8922e', '#e8b850', '#ffe08a'),
      secondary: R('#0f2a2c', '#173e40', '#22585a', '#317578', '#4c9a9a'),
      joint: P.charcoal, trim: P.cream, visor: P.credit,
      helm: 'droid', pads: 'light', gun: 'tri', chest: 'coin', back: 'tank' },
    wire: { name: 'Wire',
      primary: R('#7a7a80', '#a8a8b0', '#dcdce2', '#f2f2f6', '#ffffff'),
      secondary: R('#6a2a08', '#a8460e', '#e8701e', '#ff9e50', '#ffd2a8'),
      joint: P.charcoal, trim: R('#0d3a44', '#16687a', '#26a2b8', '#62d2e2', '#c4f6fc'),
      visor: R('#0a3644', '#127a96', '#2ec7e6', '#8ff0ff', '#e6fdff'),
      helm: 'tech', pads: 'light', gun: 'tablet', hold: 'tablet', back: 'radio', scale: 0.96, eyeCol: '#06202a' },
    proto: { name: 'Proto',
      primary: R('#44464c', '#62656c', '#868a92', '#a6aab2', '#c8ccd2'),
      secondary: R('#26272c', '#34363c', '#46484f', '#5c5f67', '#787b84'),
      joint: P.charcoal, trim: R('#6a5210', '#b88a1a', '#f2c230', '#ffe07a', '#fff4c4'),
      visor: R('#3a4a56', '#7a90a0', '#c6dbe6', '#eef8fc', '#ffffff'),
      alt1: R('#6a2a08', '#a8460e', '#e8701e', '#ff9e50', '#ffd2a8'),
      alt2: R('#0d3a44', '#16687a', '#26a2b8', '#62d2e2', '#c4f6fc'),
      helm: 'proto', pads: 'proto', chest: 'proto', eyeCol: '#14222c' },

    /* ---- page two ---- */
    null: { name: 'Null',
      primary: R('#100e1c', '#1a1730', '#28244a', '#3a3466', '#544c8a'),
      secondary: R('#0b0a12', '#13111e', '#1d1a2c', '#2a2640', '#3c3758'),
      joint: R('#08070c', '#0e0d14', '#17151f', '#24212f', '#363244'),
      trim: R('#3a1f7a', '#5a33b8', '#8a5cff', '#b89bff', '#e6dcff'),
      visor: R('#2a1260', '#4a24a8', '#7d4dff', '#b495ff', '#efe6ff'),
      helm: 'null', chest: 'core', back: 'halo', eyeCol: '#f2ecff' },
    hollow: { name: 'Hollow',
      primary: R('#7c7262', '#a89c86', '#d6cbb2', '#ece3cd', '#fffaf0'),
      secondary: R('#2a2219', '#3d3226', '#544636', '#6e5d49', '#8c7a63'),
      joint: P.charcoal, trim: R('#0f4a46', '#1a7a72', '#2fc2b2', '#7ef0e2', '#d6fffa'),
      visor: R('#060608', '#0c0c10', '#141419', '#1e1e25', '#2c2c36'),
      helm: 'hollow', pads: 'heavy', gun: 'maul', hold: 'maul', scale: 1.05, eyeCol: '#7ef0e2' },
    hollow_soul: { name: 'Hollow (soul)', sub: true,
      primary: R('#1d5a4e', '#2f8a76', '#58c4a8', '#9aead4', '#e0fff6'),
      secondary: R('#134238', '#1f6656', '#36927c', '#5cbca2', '#a6e8d6'),
      joint: R('#0c2a24', '#143e36', '#1f584c', '#2f7466', '#4f9888'),
      trim: R('#6ad8c0', '#a6f2e0', '#e6fff8', '#ffffff', '#ffffff'),
      visor: R('#3a8a78', '#6ac8b2', '#c8fff0', '#ffffff', '#ffffff'),
      helm: 'hollow', holo: true, holoTint: 'rgba(140,255,215,0.32)', fly: 'float', scale: 0.92, eyeCol: '#0b3a30' },
    vesper: { name: 'Vesper',
      primary: R('#1a2040', '#26305c', '#36447e', '#4c5ea2', '#7184c4'),
      secondary: R('#11142a', '#1a1f3e', '#252c56', '#343e72', '#4b5794'),
      joint: P.charcoal, trim: R('#5a3a12', '#8e601e', '#c48a34', '#e6b45e', '#ffe2a6'),
      visor: R('#3a6a86', '#6aa6c6', '#bfe6ff', '#eaf8ff', '#ffffff'),
      helm: 'cowl', pads: 'light', back: 'lantern', eyeCol: '#14304a' },
    twins: { name: 'Rook & Raze', pair: ['rook', 'raze'],
      primary: R('#1a3a5e', '#24527e', '#3472a8', '#5294c8', '#86bce6'),
      secondary: R('#162536', '#1f3348', '#2b4560', '#3c5a7a', '#56789a'),
      joint: P.charcoal, trim: P.cream, visor: P.gold, helm: 'twinA', pads: 'light' },
    rook: { name: 'Rook', sub: true,
      primary: R('#1a3a5e', '#24527e', '#3472a8', '#5294c8', '#86bce6'),
      secondary: R('#162536', '#1f3348', '#2b4560', '#3c5a7a', '#56789a'),
      joint: P.charcoal, trim: P.cream, visor: P.gold, helm: 'twinA', pads: 'light', scale: 0.95 },
    raze: { name: 'Raze', sub: true,
      primary: R('#5e1e12', '#8a2e1a', '#c04628', '#e06a44', '#f69a78'),
      secondary: R('#2a1a16', '#3c2620', '#54362c', '#6e4a3c', '#8c6452'),
      joint: P.charcoal, trim: P.cream, visor: R('#0a3644', '#127a96', '#2ec7e6', '#8ff0ff', '#e6fdff'),
      helm: 'twinB', pads: 'heavy', scale: 1.1, eyeCol: '#06202a' },
    fuse: { name: 'Fuse',
      primary: R('#5e5232', '#86774a', '#b2a26a', '#d2c48e', '#efe4b8'),
      secondary: R('#22261a', '#323826', '#454d34', '#5c6646', '#7a8660'),
      joint: P.charcoal, trim: R('#7a3208', '#b8500e', '#f07a1e', '#ffab5a', '#ffe0b8'),
      visor: R('#0a0806', '#14100c', '#201912', '#30261c', '#463a2c'),
      helm: 'eod', pads: 'heavy', gun: 'launcher', back: 'bombrack', chest: 'bandolier', scale: 1.08, eyeCol: '#ffab5a' },
    forge: { name: 'Forge',
      primary: R('#1a2c4a', '#2a4672', '#4170a8', '#6c9ad0', '#a8ccf0'),
      secondary: R('#1a1a20', '#26262e', '#363642', '#4a4a58', '#646474'),
      joint: P.charcoal, trim: R('#6a2a08', '#a8480e', '#e8761e', '#ffae4a', '#ffe2a8'),
      visor: R('#0a0a0e', '#121218', '#1c1c24', '#2a2a34', '#3c3c48'),
      helm: 'greathelm', pads: 'plate', back: 'furnace', chest: 'plate', scale: 1.04, eyeCol: '#ffb24a' },
  };

  /* Floor themes (chapters). Rooms read these. */
  P.themes = {
    hangar:  { name: 'Hangar Deck',   floor: P.deck,  wall: P.steel, accent: P.hazard, light: '255,210,120' },
    mines:   { name: 'Mining Shafts', floor: P.rock,  wall: { dd: '#1c1512', d: '#2e231d', b: '#43342a', l: '#5a473a', ll: '#76604f' }, accent: P.alarm, light: '255,150,90' },
    reactor: { name: 'Reactor Core',  floor: { dd: '#0f1719', d: '#172124', b: '#202d31', l: '#2c3c41', ll: '#3d5056' }, wall: { dd: '#0b1113', d: '#131c1f', b: '#1c282c', l: '#28383d', ll: '#385055' }, accent: P.tech, light: '90,225,255' },
    hive:    { name: 'The Hive',      floor: P.hive,  wall: { dd: '#14070f', d: '#24101f', b: '#371831', l: '#4f2346', ll: '#6e3562' }, accent: P.flesh, light: '255,110,190' },
  };
})();
