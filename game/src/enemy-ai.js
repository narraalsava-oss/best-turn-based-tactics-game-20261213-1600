// enemy-ai.js — telegraphed enemy intent: every foe declares where it will
// move and which tile it will strike, one full player phase ahead. The
// enemy phase then resolves exactly those declarations. Move a warden out
// of the marked tile and the blow lands on empty ground.

import {
  state, enemies, heroes, terrainAt, unitById, unitAt, log,
  addFloater, sleep, dist,
} from './state.js';
import { movementField, pathTo, canStop, hasLineOfSight } from './rules-pathfinding.js';
import { forecast, damageUnit, animatePath, checkEnd } from './rules-combat.js';
import { ENEMY_KINDS } from './data-units.js';
import { sfx } from './audio-synth.js';

function rangeFrom(enemy, from, tx, ty) {
  const bonus = terrainAt(from.x, from.y) === 'h' && enemy.range[1] > 1 ? 1 : 0;
  const d = Math.abs(tx - from.x) + Math.abs(ty - from.y);
  if (d < enemy.range[0] || d > enemy.range[1] + bonus) return false;
  if (d > 1 && !hasLineOfSight(from.x, from.y, tx, ty)) return false;
  return true;
}

function forecastFrom(enemy, dest, target) {
  const ox = enemy.x; const oy = enemy.y;
  enemy.x = dest.x; enemy.y = dest.y;
  const fc = forecast(enemy, target, { counter: false });
  enemy.x = ox; enemy.y = oy;
  return fc;
}

export function planIntents() {
  state.intents = [];
  const reserved = new Set();
  const targets = heroes().map((h) => ({ unit: h, x: h.x, y: h.y, beacon: false }));
  if (state.beacon && state.beacon.hp > 0) {
    targets.push({ unit: null, x: state.beacon.x, y: state.beacon.y, beacon: true });
  }
  for (const enemy of enemies()) {
    const field = movementField(enemy);
    const dests = [...field.values()].filter((n) => canStop(n.x, n.y, enemy)
      && !reserved.has(`${n.x},${n.y}`));
    let best = null;
    for (const dest of dests) {
      for (const t of targets) {
        if (!rangeFrom(enemy, dest, t.x, t.y)) continue;
        let score = enemy.dmg * 2 - dest.cost * 0.3;
        if (t.beacon) score += 7;
        else score += (1 - t.unit.hp / t.unit.maxHp) * 9;
        if (terrainAt(dest.x, dest.y) === 'f') score += 3;
        if (terrainAt(dest.x, dest.y) === 'e') score -= 9;
        if (enemy.kind === 'wraith' && !t.beacon) {
          const alliesNear = enemies().some((e) => e.id !== enemy.id && dist(e, t.unit) === 1);
          if (alliesNear) score += 6;
        }
        if (!best || score > best.score) best = { dest, target: t, score };
      }
    }
    if (best) {
      const fc = best.target.unit
        ? forecastFrom(enemy, best.dest, best.target.unit)
        : { hit: 90 };
      state.intents.push({
        enemyId: enemy.id,
        dest: { x: best.dest.x, y: best.dest.y },
        target: { x: best.target.x, y: best.target.y },
        targetId: best.target.unit ? best.target.unit.id : 'beacon',
        dmg: enemy.dmg, hit: fc.hit,
        zone: ENEMY_KINDS[enemy.kind].zone || 0,
      });
      reserved.add(`${best.dest.x},${best.dest.y}`);
    } else {
      // No strike in reach: advance on the nearest warden (or the beacon).
      let bestDest = { x: enemy.x, y: enemy.y };
      let bestScore = -Infinity;
      for (const dest of dests) {
        const nearest = Math.min(...targets.map((t) => Math.abs(t.x - dest.x) + Math.abs(t.y - dest.y)));
        let score = -nearest * 3 - dest.cost * 0.2;
        if (terrainAt(dest.x, dest.y) === 'e') score -= 9;
        if (terrainAt(dest.x, dest.y) === 'f') score += 1.5;
        if (score > bestScore) { bestScore = score; bestDest = dest; }
      }
      state.intents.push({
        enemyId: enemy.id,
        dest: { x: bestDest.x, y: bestDest.y },
        target: null, targetId: null, dmg: enemy.dmg, hit: 0, zone: 0,
      });
      reserved.add(`${bestDest.x},${bestDest.y}`);
    }
  }
  return state.intents;
}

async function strikeTile(enemy, intent) {
  const zoneTiles = [];
  const r = intent.zone;
  for (let y = intent.target.y - r; y <= intent.target.y + r; y++) {
    for (let x = intent.target.x - r; x <= intent.target.x + r; x++) zoneTiles.push({ x, y });
  }
  enemy.facing = intent.target.x >= enemy.x ? 1 : -1;
  if (dist(enemy, intent.target) > 1) {
    const proj = {
      x0: enemy.px, y0: enemy.py - 0.35, x1: intent.target.x, y1: intent.target.y - 0.2,
      kind: enemy.kind === 'spitter' ? 'bile' : 'tide',
      born: performance.now(), ms: 300,
    };
    state.projectiles.push(proj);
    sfx('shoot');
    await sleep(310);
    state.projectiles = state.projectiles.filter((p) => p !== proj);
  } else {
    enemy.lunge = 1;
    enemy.lungeDx = Math.sign(intent.target.x - enemy.x) * 0.35;
    enemy.lungeDy = Math.sign(intent.target.y - enemy.y) * 0.35;
    sfx('swing');
    await sleep(200);
    enemy.lunge = 0;
  }
  if (r > 0) { state.shake = 8; sfx('thud'); }
  let struck = false;
  for (const tile of zoneTiles) {
    const victim = unitAt(tile.x, tile.y);
    if (victim && victim.side === 'hero') {
      struck = true;
      if (state.rng() * 100 < intent.hit) {
        const crit = state.rng() * 100 < enemy.crit;
        const dmg = crit ? Math.round(intent.dmg * 1.6) : intent.dmg;
        log(`${enemy.name} strikes ${victim.name} for ${dmg}${crit ? ' (crit)' : ''} — as telegraphed.`);
        sfx('hit');
        damageUnit(victim, dmg);
      } else {
        addFloater(victim.x, victim.y, 'MISS', '#cfd8e3', true);
        log(`${enemy.name} missed ${victim.name}.`);
        sfx('miss');
      }
    }
    if (state.beacon && tile.x === state.beacon.x && tile.y === state.beacon.y && state.beacon.hp > 0) {
      struck = true;
      if (state.rng() * 100 < intent.hit) {
        state.beacon.hp -= intent.dmg;
        addFloater(tile.x, tile.y, `−${intent.dmg}`, '#ffb35e', true);
        log(`The beacon takes ${intent.dmg} damage (${Math.max(0, state.beacon.hp)} HP left)!`);
        sfx('thud');
      } else {
        addFloater(tile.x, tile.y, 'MISS', '#cfd8e3', true);
      }
    }
  }
  if (!struck) {
    addFloater(intent.target.x, intent.target.y, 'WHIFF', '#aebdd0', true);
    log(`${enemy.name} strikes empty ground — the telegraph was read.`);
  }
  await sleep(260);
}

export async function resolveEnemyPhase() {
  // Hazard damage first: standing in fire is a choice with a price.
  for (const enemy of enemies()) {
    const t = terrainAt(enemy.x, enemy.y);
    if (t === 'e' || state.burning.has(`${enemy.x},${enemy.y}`)) {
      damageUnit(enemy, 4, 'fire');
      await sleep(180);
    }
  }
  if (checkEnd()) return;
  for (const intent of state.intents) {
    const enemy = unitById(intent.enemyId);
    if (!enemy || enemy.dead) continue;
    // Re-path to the declared destination; if a warden now stands there,
    // stop at the nearest reachable tile instead.
    const field = movementField(enemy);
    let node = field.get(`${intent.dest.x},${intent.dest.y}`);
    if (!node || !canStop(intent.dest.x, intent.dest.y, enemy)) {
      let bestNode = null; let bestD = Infinity;
      for (const n of field.values()) {
        if (!canStop(n.x, n.y, enemy)) continue;
        const d = Math.abs(n.x - intent.dest.x) + Math.abs(n.y - intent.dest.y);
        if (d < bestD) { bestD = d; bestNode = n; }
      }
      node = bestNode;
    }
    if (node && (node.x !== enemy.x || node.y !== enemy.y)) {
      const path = pathTo(field, node.x, node.y);
      if (path) await animatePath(enemy, path);
    }
    if (intent.target && !enemy.dead) {
      const stillInRange = rangeFrom(enemy, enemy, intent.target.x, intent.target.y)
        || (intent.zone > 0 && dist(enemy, intent.target) <= enemy.range[1] + 1);
      if (stillInRange) await strikeTile(enemy, intent);
      else log(`${enemy.name} cannot reach its telegraphed strike.`);
    }
    if (checkEnd()) return;
    await sleep(90);
  }
}
