// state.js — game state, mission setup, seeded randomness, progress saving.

import { COLS, ROWS, MISSIONS } from './data-maps.js';
import { HERO_CLASSES, ENEMY_KINDS } from './data-units.js';

export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 140;

let nextId = 1;

export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const state = {
  missionIndex: 0,
  grid: [],            // terrain letters [y][x]
  burning: new Map(),  // "x,y" -> turns left
  units: [],
  beacon: null,        // {x,y,hp,maxHp} or null
  turn: 1,
  phase: 'player',     // player | enemy | won | lost
  selectedId: null,
  mode: 'move',        // move | attack | ability
  abilityId: null,
  cursor: { x: 3, y: 3 },
  forecastTargetId: null,
  intents: [],         // telegraphed enemy plans
  log: [],
  banner: null,        // {text, sub, until}
  floaters: [],        // damage numbers etc.
  projectiles: [],
  shake: 0,
  busy: false,         // animation / enemy phase lock
  unlocked: 1,
  completed: [],
  rng: makeRng(20261213),
  hoverButton: null,
  time: 0,
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem('tidebound-bastion');
    if (raw) {
      const p = JSON.parse(raw);
      state.unlocked = Math.min(3, Math.max(1, p.unlocked || 1));
      state.completed = Array.isArray(p.completed) ? p.completed : [];
    }
  } catch { /* storage unavailable: game still plays */ }
}

export function saveProgress() {
  try {
    localStorage.setItem('tidebound-bastion',
      JSON.stringify({ unlocked: state.unlocked, completed: state.completed }));
  } catch { /* ignore */ }
}

function makeUnit(kind, side, x, y) {
  const def = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_KINDS[kind];
  return {
    id: nextId++, kind, side, x, y,
    px: x, py: y,               // pixel-space position in tile units (animated)
    name: side === 'hero' ? def.hero : def.name,
    className: side === 'hero' ? def.name : def.name,
    hp: def.hp, maxHp: def.hp, move: def.move, dmg: def.dmg, hit: def.hit,
    crit: def.crit, range: def.range, color: def.color,
    moved: false, acted: false, done: false,
    cooldowns: {}, marked: 0, flash: 0, dead: false, dissolve: 0,
    preMove: null, facing: side === 'hero' ? 1 : -1, lunge: 0, lungeDx: 0, lungeDy: 0,
  };
}

export function startMission(index, seed = 20261213) {
  const mission = MISSIONS[index];
  state.missionIndex = index;
  state.grid = mission.rows.map((row) => row.split(''));
  state.burning = new Map();
  state.units = [];
  state.beacon = null;
  state.turn = 1;
  state.phase = 'player';
  state.mode = 'move';
  state.abilityId = null;
  state.forecastTargetId = null;
  state.intents = [];
  state.log = [];
  state.floaters = [];
  state.projectiles = [];
  state.busy = false;
  state.rng = makeRng(seed + index * 7919);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y][x] === 'L') {
        state.beacon = { x, y, hp: mission.beaconHp, maxHp: mission.beaconHp };
      }
    }
  }
  for (const [kind, x, y] of mission.heroes) state.units.push(makeUnit(kind, 'hero', x, y));
  for (const [kind, x, y] of mission.enemies) state.units.push(makeUnit(kind, 'enemy', x, y));
  const first = state.units.find((u) => u.side === 'hero');
  state.selectedId = first.id;
  state.cursor = { x: first.x, y: first.y };
  log(`Mission ${mission.id}: ${mission.name}`);
  log(mission.hint);
  showBanner(mission.name.toUpperCase(), mission.objective, 2600);
  return mission;
}

export function mission() { return MISSIONS[state.missionIndex]; }
export function unitById(id) { return state.units.find((u) => u.id === id) || null; }
export function selected() { return unitById(state.selectedId); }
export function heroes() { return state.units.filter((u) => u.side === 'hero' && !u.dead); }
export function enemies() { return state.units.filter((u) => u.side === 'enemy' && !u.dead); }
export function unitAt(x, y) {
  return state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function terrainAt(x, y) { return inBounds(x, y) ? state.grid[y][x] : 'r'; }
export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

export function log(text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function showBanner(text, sub, ms = 1600) {
  state.banner = { text, sub, until: performance.now() + ms, started: performance.now() };
}

export function addFloater(x, y, text, color = '#fff', big = false) {
  state.floaters.push({ x, y, text, color, big, born: performance.now() });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
