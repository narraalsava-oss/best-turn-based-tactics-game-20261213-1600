// data-units.js — hero classes, enemy kinds, abilities and their numbers.
// Every class has one battlefield job and a silhouette to match; abilities are
// built to combine (Mark feeds crits, pushes feed the river and the embers).

export const HERO_CLASSES = {
  bulwark: {
    name: 'Bulwark', hero: 'Maren', hp: 36, move: 4, dmg: 9, hit: 85, crit: 5,
    range: [1, 1], color: '#3e6fb0', cloak: '#2c4f82', trim: '#e8c96a', skin: '#c98d64',
    role: 'Tower shield · Shield Wall aura',
    abilities: [
      { id: 'shove', short: 'push 2 · river 12', name: 'Shove', icon: '»', cd: 2, target: 'enemy', range: [1, 1],
        desc: 'Push a foe 2 tiles. Into the river: 12 dmg.' },
      { id: 'brace', short: 'heal 8', name: 'Brace', icon: '✚', cd: 3, target: 'self', range: [0, 0],
        desc: 'Recover 8 HP behind the shield.' },
    ],
  },
  lancer: {
    name: 'Lancer', hero: 'Tomas', hp: 27, move: 5, dmg: 8, hit: 90, crit: 10,
    range: [1, 2], color: '#b04a3e', cloak: '#7e3229', trim: '#f0d9a8', skin: '#8a5a3b',
    role: 'Long spear · reach 2',
    abilities: [
      { id: 'pierce', short: 'through the foe', name: 'Pierce', icon: '†', cd: 3, target: 'enemy', range: [1, 2],
        desc: 'Spear through a foe into the one behind.' },
      { id: 'sweep', short: 'adjacent foes', name: 'Sweep', icon: '◐', cd: 3, target: 'self', range: [0, 0],
        desc: 'Hit every adjacent foe for 5.' },
    ],
  },
  ranger: {
    name: 'Ranger', hero: 'Wren', hp: 23, move: 5, dmg: 7, hit: 85, crit: 15,
    range: [2, 4], color: '#4d8a4a', cloak: '#335e33', trim: '#d9e6a3', skin: '#e0aa7e',
    role: 'Longbow · range 2–4',
    abilities: [
      { id: 'mark', short: '+20 hit · +15 crit', name: 'Mark', icon: '◎', cd: 2, target: 'enemy', range: [2, 5],
        desc: 'Marked: allies +20 hit, +15 crit.' },
      { id: 'deadeye', short: '11 dmg · +15 hit', name: 'Deadeye', icon: '✦', cd: 3, target: 'enemy', range: [2, 5],
        desc: 'A patient shot: 11 dmg, +15 hit.' },
    ],
  },
  tidecaller: {
    name: 'Tidecaller', hero: 'Sella', hp: 23, move: 4, dmg: 6, hit: 90, crit: 5,
    range: [1, 3], color: '#2e8a96', cloak: '#1f5f6b', trim: '#a8e6e0', skin: '#a06a44',
    role: 'Tide staff · heal + wave',
    abilities: [
      { id: 'heal', short: 'heal 11', name: 'Mend', icon: '✚', cd: 2, target: 'ally', range: [0, 3],
        desc: 'Restore 11 HP to an ally.' },
      { id: 'wave', short: 'push adjacent foes', name: 'Wave', icon: '≈', cd: 3, target: 'self', range: [0, 0],
        desc: 'Push all adjacent foes 2, 3 dmg.' },
    ],
  },
  emberwright: {
    name: 'Emberwright', hero: 'Odile', hp: 22, move: 4, dmg: 6, hit: 85, crit: 10,
    range: [2, 4], color: '#c96a2e', cloak: '#8a4520', trim: '#ffd28a', skin: '#6e4630',
    role: 'Ember flasks · area fire',
    abilities: [
      { id: 'flask', short: 'cross AoE fire', name: 'Ember Flask', icon: '✸', cd: 3, target: 'tile', range: [2, 4],
        desc: 'Lob fire: cross AoE 5, ignites forest.' },
      { id: 'ignite', short: 'ignite a forest', name: 'Kindle', icon: '♨', cd: 2, target: 'tile', range: [1, 4],
        desc: 'Set a forest or ember tile ablaze.' },
    ],
  },
};

export const ENEMY_KINDS = {
  husk: {
    name: 'Silt Husk', hp: 17, move: 4, dmg: 7, hit: 80, crit: 5, range: [1, 1],
    color: '#6b7a5e', role: 'Melee shambler',
  },
  spitter: {
    name: 'Mire Spitter', hp: 13, move: 4, dmg: 5, hit: 80, crit: 5, range: [2, 3],
    color: '#7a8a3a', role: 'Ranged bile',
  },
  brute: {
    name: 'Dredge Brute', hp: 36, move: 3, dmg: 10, hit: 75, crit: 5, range: [1, 1],
    color: '#5e5248', role: 'Slam: 3×3 telegraph', zone: 1, pushResist: true,
  },
  wraith: {
    name: 'Pale Wraith', hp: 15, move: 6, dmg: 6, hit: 90, crit: 15, range: [1, 1],
    color: '#9db8c4', role: 'Fast flanker',
  },
  leviathan: {
    name: 'Silt Leviathan', hp: 72, move: 2, dmg: 12, hit: 80, crit: 10, range: [1, 2],
    color: '#3a5a66', role: 'Boss · tidal slam 3×3', zone: 1, pushResist: true, boss: true,
  },
};
