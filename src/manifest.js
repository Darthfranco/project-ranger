/* Load order for every page. Classic scripts so pages work from file:// */
window.ART_SCRIPTS = [
  'core/palette.js', 'core/draw.js', 'core/registry.js',
  'art/hero.js', 'art/crew.js', 'art/enemies.js', 'art/bosses.js', 'art/items.js',
  'art/pickups.js', 'art/rooms.js', 'art/fx.js', 'art/hud.js',
  // floors 3-5: the Slag Foundry, Cryo Vault and Spore Garden, their guardians, the five
  // newer aliens and the Hive Queen (ART.NEXT holds their shared helpers)
  'art/next_kit.js', 'art/next_enemies.js', 'art/next_bosses.js', 'art/next_maps.js', 'art/rimemaw.js', 'art/hive_queen.js',
];
