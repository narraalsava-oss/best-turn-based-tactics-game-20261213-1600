// rules-pathfinding.js — movement fields, paths and line of sight.
// Terrain cost is real: forest and high ground slow you, rivers and ruins
// stop you, allies can be passed but not shared, foes block the way.

import { COLS, ROWS, TERRAIN } from './data-maps.js';
import { state, inBounds, terrainAt, unitAt } from './state.js';

export function moveCost(x, y) {
  const t = TERRAIN[terrainAt(x, y)];
  return t ? t.cost : 99;
}

export function isPassable(x, y, mover) {
  if (!inBounds(x, y)) return false;
  if (moveCost(x, y) >= 99) return false;
  const occ = unitAt(x, y);
  if (occ && occ.id !== mover.id && occ.side !== mover.side) return false;
  return true;
}

export function canStop(x, y, mover) {
  if (!isPassable(x, y, mover)) return false;
  const occ = unitAt(x, y);
  return !occ || occ.id === mover.id;
}

// Dijkstra over the board; returns Map "x,y" -> {x,y,cost,prev}
export function movementField(unit, budget = unit.move) {
  const field = new Map();
  const startKey = `${unit.x},${unit.y}`;
  field.set(startKey, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const queue = [field.get(startKey)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx; const ny = cur.y + dy;
      if (!isPassable(nx, ny, unit)) continue;
      const cost = cur.cost + moveCost(nx, ny);
      if (cost > budget) continue;
      const key = `${nx},${ny}`;
      const old = field.get(key);
      if (!old || cost < old.cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        field.set(key, node);
        queue.push(node);
      }
    }
  }
  return field;
}

export function pathTo(field, x, y) {
  let node = field.get(`${x},${y}`);
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Bresenham sight line; ruins (and only ruins) block it.
export function hasLineOfSight(x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0); let dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy; let x = x0; let y = y0;
  for (let guard = 0; guard < 64; guard++) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && terrainAt(x, y) === 'r') return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

// Tiles a unit could strike from where it stands (for the red ring overlay).
export function attackTiles(unit, range = unit.range) {
  const tiles = [];
  const bonus = terrainAt(unit.x, unit.y) === 'h' && range[1] > 1 ? 1 : 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d < range[0] || d > range[1] + bonus) continue;
      if (d > 1 && !hasLineOfSight(unit.x, unit.y, x, y)) continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function effectiveRange(unit, range = unit.range) {
  const bonus = terrainAt(unit.x, unit.y) === 'h' && range[1] > 1 ? 1 : 0;
  return [range[0], range[1] + bonus];
}

export function inRangeOf(unit, x, y, range = unit.range, ignoreLos = false) {
  const [lo, hi] = effectiveRange(unit, range);
  const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
  if (d < lo || d > hi) return false;
  if (!ignoreLos && d > 1 && !hasLineOfSight(unit.x, unit.y, x, y)) return false;
  return true;
}
