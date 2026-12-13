// rules-combat.js — hit forecasts with a visible breakdown, damage, pushes,
// fire, and win/lose checks. The forecast card and the resolution use the
// exact same numbers: the preview is the contract.

import {
  state, terrainAt, unitAt, heroes, enemies, log, addFloater,
  showBanner, saveProgress, sleep, dist,
} from './state.js';
import { hasLineOfSight } from './rules-pathfinding.js';
import { sfx } from './audio-synth.js';

function isFlanked(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx !== 0 && dy !== 0) return false; // flanks are orthogonal
  const beyond = unitAt(defender.x + dx, defender.y + dy);
  return !!(beyond && beyond.side === attacker.side && beyond.id !== attacker.id);
}

function shieldWallCover(defender) {
  if (defender.side !== 'hero' || defender.kind === 'bulwark') return false;
  return state.units.some((u) => !u.dead && u.kind === 'bulwark'
    && Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
}

function adjacentRuin(x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrainAt(x + dx, y + dy) === 'r');
}

// The full hit-chance breakdown shown on the forecast card.
export function forecast(attacker, defender, opts = {}) {
  const parts = [{ label: 'Base aim', value: attacker.hit + (opts.hitBonus || 0) }];
  const d = dist(attacker, defender);
  if (terrainAt(defender.x, defender.y) === 'f') parts.push({ label: 'Forest cover', value: -20 });
  if (d > 1 && adjacentRuin(defender.x, defender.y)) parts.push({ label: 'Ruin cover', value: -20 });
  const atkHigh = terrainAt(attacker.x, attacker.y) === 'h';
  const defHigh = terrainAt(defender.x, defender.y) === 'h';
  if (atkHigh && !defHigh) parts.push({ label: 'High ground', value: 10 });
  if (defHigh && !atkHigh) parts.push({ label: 'Shooting uphill', value: -10 });
  const flank = isFlanked(attacker, defender);
  if (flank) parts.push({ label: 'Flanked', value: 15 });
  if (flank && attacker.kind === 'wraith') parts.push({ label: 'Pale flank', value: 10 });
  if (defender.marked > 0 && attacker.side === 'hero') parts.push({ label: 'Marked', value: 20 });
  if (shieldWallCover(defender)) parts.push({ label: 'Shield Wall', value: -10 });
  const raw = parts.reduce((s, p) => s + p.value, 0);
  const hit = Math.max(5, Math.min(95, raw));
  const crit = Math.min(80, attacker.crit + (opts.critBonus || 0)
    + (defender.marked > 0 && attacker.side === 'hero' ? 15 : 0) + (flank ? 10 : 0));
  const dmg = opts.dmg ?? attacker.dmg;
  let counter = null;
  if (opts.counter !== false) {
    const rd = dist(defender, attacker);
    const inReach = rd >= defender.range[0] && rd <= defender.range[1]
      && (rd <= 1 || hasLineOfSight(defender.x, defender.y, attacker.x, attacker.y));
    if (inReach && !defender.dead) {
      const back = forecast(defender, attacker, { dmg: Math.ceil(defender.dmg / 2), counter: false, hitBonus: -10 });
      counter = { hit: back.hit, dmg: back.dmg };
    }
  }
  const worst = parts.filter((p) => p.value < 0).sort((a, b) => a.value - b.value)[0];
  return {
    parts, hit, crit, dmg, counter, flank,
    missReason: worst ? worst.label.toLowerCase() : 'the shot went wide',
    label: opts.label || 'Attack',
  };
}

export function damageUnit(unit, amount, why = '') {
  if (unit.dead || amount <= 0) return;
  unit.hp -= amount;
  unit.flash = 1;
  addFloater(unit.x, unit.y, `−${amount}`, unit.side === 'hero' ? '#ff9a8a' : '#ffd76a', amount >= 10);
  if (why) log(`${unit.name} takes ${amount} (${why}).`);
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.dead = true;
    unit.dissolve = 1;
    addFloater(unit.x, unit.y, 'DOWN', '#ffffff', true);
    log(`${unit.name} is down.`);
    sfx('death');
  }
}

export function healUnit(unit, amount) {
  const healed = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += healed;
  addFloater(unit.x, unit.y, `+${healed}`, '#8affa8', true);
  log(`${unit.name} recovers ${healed} HP.`);
  sfx('heal');
  return healed;
}

// Displacement is a primary verb: shoves and waves feed rivers and embers.
export async function pushUnit(unit, dx, dy, tiles) {
  if (dx === 0 && dy === 0) return;
  let bank = { x: unit.x, y: unit.y };
  for (let i = 0; i < tiles; i++) {
    const nx = unit.x + dx; const ny = unit.y + dy;
    const t = terrainAt(nx, ny);
    const occ = unitAt(nx, ny);
    if (t === 'w') {
      unit.x = nx; unit.y = ny;
      await animateUnitTo(unit, nx, ny, 180);
      addFloater(nx, ny, 'SPLASH −12', '#8ad4ff', true);
      log(`${unit.name} is shoved into the river!`);
      sfx('splash');
      damageUnit(unit, 12, 'river');
      if (!unit.dead) {
        unit.x = bank.x; unit.y = bank.y;
        await animateUnitTo(unit, bank.x, bank.y, 220);
      }
      return;
    }
    if (t === 'r' || t === 'L' || occ) {
      addFloater(unit.x, unit.y, 'CRASH −3', '#ffc48a');
      damageUnit(unit, 3, 'collision');
      if (occ && occ.side !== unit.side) damageUnit(occ, 3, 'collision');
      sfx('thud');
      return;
    }
    bank = { x: unit.x, y: unit.y };
    unit.x = nx; unit.y = ny;
    await animateUnitTo(unit, nx, ny, 160);
  }
  const t = terrainAt(unit.x, unit.y);
  if (t === 'e' || state.burning.has(`${unit.x},${unit.y}`)) {
    addFloater(unit.x, unit.y, 'BURNING −4', '#ffab5e', true);
    damageUnit(unit, 4, 'embers');
  }
}

export function igniteTile(x, y) {
  if (terrainAt(x, y) === 'f') {
    state.burning.set(`${x},${y}`, 2);
    addFloater(x, y, 'IGNITED', '#ffab5e', true);
    log('The forest catches fire!');
    sfx('fire');
    return true;
  }
  return false;
}

export function animateUnitTo(unit, tx, ty, ms = 300) {
  return new Promise((resolve) => {
    const sx = unit.px; const sy = unit.py;
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / ms);
      const e = 1 - (1 - k) * (1 - k);
      unit.px = sx + (tx - sx) * e;
      unit.py = sy + (ty - sy) * e;
      if (k < 1) requestAnimationFrame(step);
      else { unit.px = tx; unit.py = ty; resolve(); }
    };
    requestAnimationFrame(step);
  });
}

export async function animatePath(unit, path) {
  for (const stepTile of path.slice(1)) {
    unit.facing = stepTile.x > unit.x ? 1 : stepTile.x < unit.x ? -1 : unit.facing;
    unit.x = stepTile.x; unit.y = stepTile.y;
    await animateUnitTo(unit, stepTile.x, stepTile.y, 130);
  }
}

async function strikeVisual(attacker, defender) {
  const d = dist(attacker, defender);
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  if (d <= 2 && attacker.range[1] <= 2) {
    attacker.lunge = 1;
    attacker.lungeDx = Math.sign(defender.x - attacker.x) * 0.35;
    attacker.lungeDy = Math.sign(defender.y - attacker.y) * 0.35;
    sfx('swing');
    await sleep(190);
    attacker.lunge = 0;
  } else {
    const proj = {
      x0: attacker.px, y0: attacker.py - 0.35, x1: defender.px, y1: defender.py - 0.35,
      kind: attacker.kind === 'emberwright' ? 'flask'
        : attacker.kind === 'spitter' ? 'bile'
          : attacker.kind === 'tidecaller' ? 'tide' : 'arrow',
      born: performance.now(), ms: 320,
    };
    state.projectiles.push(proj);
    sfx(proj.kind === 'flask' ? 'lob' : 'shoot');
    await sleep(330);
    state.projectiles = state.projectiles.filter((p) => p !== proj);
  }
}

// Resolve one attack exactly as forecast. Returns true if it hit.
export async function resolveAttack(attacker, defender, opts = {}) {
  const fc = forecast(attacker, defender, opts);
  await strikeVisual(attacker, defender);
  const roll = state.rng() * 100;
  let hit = false;
  if (roll < fc.hit) {
    hit = true;
    const crit = state.rng() * 100 < fc.crit;
    const dmg = crit ? Math.round(fc.dmg * 1.6) : fc.dmg;
    if (crit) addFloater(defender.x, defender.y, 'CRIT!', '#ffe14d', true);
    log(`${attacker.name} ${opts.verb || 'hits'} ${defender.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
    sfx(crit ? 'crit' : 'hit');
    if (defender.kind === 'leviathan' || attacker.kind === 'brute') state.shake = 6;
    damageUnit(defender, dmg);
  } else {
    addFloater(defender.x, defender.y, 'MISS', '#cfd8e3', true);
    log(`${attacker.name} missed ${defender.name} — ${fc.missReason}.`);
    sfx('miss');
  }
  await sleep(240);
  if (!defender.dead && fc.counter && opts.counter !== false && !attacker.dead) {
    const back = forecast(defender, attacker, { dmg: fc.counter.dmg, counter: false, hitBonus: -10 });
    await strikeVisual(defender, attacker);
    if (state.rng() * 100 < back.hit) {
      log(`${defender.name} counters ${attacker.name} for ${back.dmg}.`);
      sfx('hit');
      damageUnit(attacker, back.dmg);
    } else {
      addFloater(attacker.x, attacker.y, 'MISS', '#cfd8e3');
      log(`${defender.name}'s counter missed — ${back.missReason}.`);
    }
    await sleep(220);
  }
  return hit;
}

export function checkEnd() {
  if (state.phase === 'won' || state.phase === 'lost') return true;
  if (enemies().length === 0) {
    state.phase = 'won';
    const id = state.missionIndex + 1;
    if (!state.completed.includes(id)) state.completed.push(id);
    state.unlocked = Math.max(state.unlocked, Math.min(3, id + 1));
    saveProgress();
    showBanner('VICTORY', `Mission ${id} complete — the lantern still burns.`, 6000);
    log('Victory!');
    sfx('win');
    return true;
  }
  if (heroes().length === 0 || (state.beacon && state.beacon.hp <= 0)) {
    state.phase = 'lost';
    showBanner('DEFEAT', state.beacon && state.beacon.hp <= 0
      ? 'The beacon has gone dark.' : 'The wardens have fallen.', 6000);
    log('Defeat.');
    sfx('lose');
    return true;
  }
  return false;
}
