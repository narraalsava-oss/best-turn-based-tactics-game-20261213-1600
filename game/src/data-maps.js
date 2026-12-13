// data-maps.js — the three missions and the terrain legend.
// Terrain letters: . grass  s sand  f forest  h high ground  r ruin (blocks)
// w river (impassable)  b bridge  e ember hazard  L beacon (objective)

export const COLS = 11;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Grass', cost: 1 },
  s: { name: 'Sand', cost: 1 },
  f: { name: 'Forest', cost: 2, cover: 20, flammable: true, note: 'Cover −20 hit · slow · burns' },
  h: { name: 'High ground', cost: 2, note: '+10 hit · +1 ranged reach' },
  r: { name: 'Ruin', cost: 99, blocks: true, note: 'Blocks movement + sight' },
  w: { name: 'River', cost: 99, water: true, note: 'Impassable · pushed in: 12 dmg' },
  b: { name: 'Bridge', cost: 1, note: 'The only dry crossing' },
  e: { name: 'Embers', cost: 1, hazard: 4, note: '4 dmg at turn start' },
  L: { name: 'Beacon', cost: 99, blocks: true, note: 'Defend the lantern' },
};

export const MISSIONS = [
  {
    id: 1, name: 'Beacon Ford', sub: 'Hold the bridge, keep the lantern lit',
    objective: 'Defend the beacon · rout the wraiths',
    beaconHp: 24,
    rows: [
      '..f...w..f.',
      '.h....w....',
      '...hf.w.h..',
      '.L....b..f.',
      '......b....',
      '..f...w..h.',
      '....h.w....',
      '.f....w..f.',
    ],
    heroes: [['bulwark', 3, 3], ['lancer', 3, 4], ['ranger', 2, 2], ['tidecaller', 2, 5], ['emberwright', 1, 6]],
    enemies: [['husk', 8, 3], ['husk', 8, 4], ['spitter', 9, 2], ['wraith', 9, 6], ['husk', 7, 5], ['spitter', 10, 4], ['brute', 9, 3]],
    hint: 'Red arrows show exactly where each foe will strike. Move out of the marked tile — or shove them into the river.',
  },
  {
    id: 2, name: 'Emberwood', sub: 'The dry forest is a weapon',
    objective: 'Rout the wraiths · fire is cover denied',
    beaconHp: 0,
    rows: [
      '.ff...ff.h.',
      '.f..e..f...',
      '...fff...r.',
      'h..f.f..f..',
      '..e...e....',
      '.f..fff..h.',
      '...f...f...',
      '.h...e..ff.',
    ],
    heroes: [['bulwark', 1, 4], ['lancer', 2, 3], ['ranger', 0, 2], ['tidecaller', 1, 5], ['emberwright', 2, 6]],
    enemies: [['husk', 7, 3], ['husk', 8, 5], ['spitter', 9, 2], ['wraith', 10, 6], ['brute', 8, 4], ['husk', 6, 6], ['spitter', 10, 1], ['wraith', 9, 7]],
    hint: 'Foes in forest are hard to hit — until Odile sets the trees alight. Mark first, then shoot.',
  },
  {
    id: 3, name: "Leviathan's Hollow", sub: 'Something old is surfacing',
    objective: 'Slay the Silt Leviathan',
    beaconHp: 0,
    rows: [
      '..r...ww...',
      '.h....ww.r.',
      '....r.ww...',
      '..f...b..h.',
      '......b....',
      '.r..f.ww...',
      '....h.ww.f.',
      '..f...ww.r.',
    ],
    heroes: [['bulwark', 3, 3], ['lancer', 3, 4], ['ranger', 1, 2], ['tidecaller', 2, 5], ['emberwright', 1, 6]],
    enemies: [['leviathan', 8, 3], ['wraith', 9, 1], ['wraith', 9, 6], ['spitter', 10, 4], ['husk', 7, 5], ['husk', 7, 2]],
    hint: 'The Leviathan telegraphs a whole 3×3 slam. Never end a turn inside the red zone.',
  },
];
