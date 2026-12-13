// player-actions.js — everything the player can order: move (with undo),
// attack with forecast, class abilities, wait, and ending the turn into
// the telegraphed enemy phase.

import {
  state, selected, unitById, unitAt, heroes, enemies, terrainAt, log,
  addFloater, showBanner, sleep, startMission, dist,
} from './state.js';
import { HERO_CLASSES } from './data-units.js';
import {
  movementField, pathTo, canStop, attackTiles, inRangeOf,
} from './rules-pathfinding.js';
import {
  resolveAttack, damageUnit, healUnit, pushUnit, igniteTile,
  animatePath, animateUnitTo, checkEnd,
} from './rules-combat.js';
import { planIntents, resolveEnemyPhase } from './enemy-ai.js';
import { sfx } from './audio-synth.js';

export function abilityDef(unit, abilityId) {
  return HERO_CLASSES[unit.kind].abilities.find((a) => a.id === abilityId) || null;
}

export function computeView() {
  const view = { moveField: null, targetTiles: null, aoeTiles: null, path: null };
  const u = selected();
  if (!u || u.side !== 'hero' || state.phase !== 'player') return view;
  if (!u.moved && !u.done) {
    view.moveField = movementField(u);
    if (state.mode === 'move' && canStop(state.cursor.x, state.cursor.y, u)) {
      view.path = pathTo(view.moveField, state.cursor.x, state.cursor.y);
      if (view.path && view.path.length < 2) view.path = null;
    }
  }
  if (state.mode === 'attack' && !u.acted) {
    view.targetTiles = attackTiles(u);
  } else if (state.mode === 'ability' && !u.acted && state.abilityId) {
    const ab = abilityDef(u, state.abilityId);
    if (ab) {
      view.targetTiles = attackTiles(u, ab.range);
      if (ab.target === 'ally') {
        view.targetColor = 'rgba(80,220,130,0.20)';
        view.targetStroke = 'rgba(130,255,170,0.9)';
      } else if (ab.target === 'tile') {
        view.targetColor = 'rgba(255,150,50,0.16)';
        view.targetStroke = 'rgba(255,190,110,0.85)';
      }
      if (ab.id === 'flask' && inRangeOf(u, state.cursor.x, state.cursor.y, ab.range, true)) {
        view.aoeTiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ x: state.cursor.x + dx, y: state.cursor.y + dy }))
          .filter((t) => t.x >= 0 && t.y >= 0 && t.x < 11 && t.y < 8);
      }
      if (ab.id === 'ignite') view.aoeTiles = [{ x: state.cursor.x, y: state.cursor.y }];
    }
  }
  return view;
}

export function selectUnit(unit) {
  if (!unit) return;
  state.selectedId = unit.id;
  state.cursor = { x: unit.x, y: unit.y };
  state.mode = 'move';
  state.abilityId = null;
  state.forecastTargetId = null;
  state.forecastOpts = null;
  sfx('select');
}

function advanceSelection() {
  const next = heroes().find((h) => !h.done);
  if (next) selectUnit(next);
}

function finishUnit(u) {
  if (u.moved && u.acted) u.done = true;
  state.forecastTargetId = null;
  state.forecastOpts = null;
  state.mode = 'move';
  state.abilityId = null;
  if (u.done) advanceSelection();
}

export async function moveSelectedTo(x, y) {
  const u = selected();
  if (!u || u.moved || u.done || state.busy) return false;
  const field = movementField(u);
  const path = pathTo(field, x, y);
  if (!path || path.length < 2 || !canStop(x, y, u)) return false;
  state.busy = true;
  u.preMove = { x: u.x, y: u.y };
  sfx('move');
  await animatePath(u, path);
  u.moved = true;
  state.cursor = { x: u.x, y: u.y };
  log(`${u.name} moves to ${terrainName(x, y)}.`);
  state.busy = false;
  if (u.acted) { u.done = true; advanceSelection(); }
  else if (enemies().some((e) => inRangeOf(u, e.x, e.y))) {
    state.mode = 'attack';
    const target = enemies().find((e) => inRangeOf(u, e.x, e.y));
    state.forecastTargetId = target.id;
    state.forecastOpts = null;
  }
  return true;
}

function terrainName(x, y) {
  const names = { '.': 'the grass', s: 'the sand', f: 'the forest', h: 'high ground', b: 'the bridge', e: 'the embers' };
  return names[terrainAt(x, y)] || 'position';
}

export async function undoMove() {
  const u = selected();
  if (!u || !u.preMove || u.acted || state.busy) return;
  state.busy = true;
  const back = u.preMove;
  u.x = back.x; u.y = back.y;
  await animateUnitTo(u, back.x, back.y, 240);
  u.moved = false;
  u.preMove = null;
  u.done = false;
  state.cursor = { x: u.x, y: u.y };
  state.mode = 'move';
  log(`${u.name} undoes the move.`);
  sfx('select');
  state.busy = false;
}

export async function attackTarget(target) {
  const u = selected();
  if (!u || u.acted || state.busy || !target || target.side !== 'enemy') return false;
  if (!inRangeOf(u, target.x, target.y)) return false;
  state.busy = true;
  state.forecastTargetId = null;
  await resolveAttack(u, target, { verb: 'hits' });
  u.acted = true;
  state.busy = false;
  if (!checkEnd()) finishUnit(u);
  return true;
}

async function useAbilityOnTile(u, ab, x, y) {
  const target = unitAt(x, y);
  if (ab.id === 'flask') {
    if (!inRangeOf(u, x, y, ab.range, true)) return false;
    state.busy = true;
    const proj = {
      x0: u.px, y0: u.py - 0.35, x1: x, y1: y, kind: 'flask',
      born: performance.now(), ms: 380,
    };
    state.projectiles.push(proj);
    sfx('lob');
    await sleep(390);
    state.projectiles = state.projectiles.filter((p) => p !== proj);
    sfx('fire');
    state.shake = 4;
    const tiles = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of tiles) {
      const tx = x + dx; const ty = y + dy;
      igniteTile(tx, ty);
      const victim = unitAt(tx, ty);
      if (victim) damageUnit(victim, dx === 0 && dy === 0 ? 6 : 5, 'ember flask');
    }
    log(`${u.name} lobs an ember flask!`);
    await sleep(300);
    state.busy = false;
    return true;
  }
  if (ab.id === 'ignite') {
    if (!inRangeOf(u, x, y, ab.range, true)) return false;
    if (!igniteTile(x, y)) {
      if (terrainAt(x, y) === 'e') addFloater(x, y, 'ALREADY BURNING', '#ffb35e');
      else { addFloater(x, y, 'NOTHING TO BURN', '#cfd8e3'); return false; }
    }
    const victim = unitAt(x, y);
    if (victim) damageUnit(victim, 4, 'kindled fire');
    await sleep(260);
    return true;
  }
  if (ab.target === 'ally') {
    if (!target || target.side !== 'hero' || !inRangeOf(u, x, y, ab.range, true)) return false;
    healUnit(target, 11);
    await sleep(280);
    return true;
  }
  // enemy-target abilities
  if (!target || target.side !== 'enemy' || !inRangeOf(u, x, y, ab.range)) return false;
  state.busy = true;
  state.forecastTargetId = null;
  if (ab.id === 'mark') {
    target.marked = 2;
    addFloater(target.x, target.y, 'MARKED ◎', '#ffe14d', true);
    log(`${u.name} marks ${target.name}: allies +20 hit, +15 crit.`);
    sfx('select');
    await sleep(300);
  } else if (ab.id === 'deadeye') {
    await resolveAttack(u, target, { dmg: 11, hitBonus: 15, label: 'Deadeye', verb: 'deadeyes' });
  } else if (ab.id === 'pierce') {
    const dx = Math.sign(target.x - u.x); const dy = Math.sign(target.y - u.y);
    const behind = (dx === 0 || dy === 0) ? unitAt(target.x + dx, target.y + dy) : null;
    await resolveAttack(u, target, { dmg: 7, label: 'Pierce', verb: 'pierces' });
    if (behind && behind.side === 'enemy' && !behind.dead) {
      addFloater(behind.x, behind.y, 'PIERCED −6', '#ffd76a', true);
      damageUnit(behind, 6, 'pierce');
      await sleep(260);
    }
  } else if (ab.id === 'shove') {
    const dx = Math.sign(target.x - u.x); const dy = Math.sign(target.y - u.y);
    const hit = await resolveAttack(u, target, { dmg: 4, label: 'Shove', verb: 'shoves', counter: false });
    if (hit && !target.dead) await pushUnit(target, dx, dy, 2);
  }
  state.busy = false;
  return true;
}

async function useInstantAbility(u, ab) {
  state.busy = true;
  if (ab.id === 'brace') {
    healUnit(u, 8);
    await sleep(280);
  } else if (ab.id === 'sweep') {
    sfx('swing');
    const foes = enemies().filter((e) => dist(u, e) === 1);
    if (!foes.length) addFloater(u.x, u.y, 'NO FOES ADJACENT', '#cfd8e3');
    for (const foe of foes) damageUnit(foe, 5, 'sweep');
    log(`${u.name} sweeps the spear in an arc.`);
    await sleep(320);
  } else if (ab.id === 'wave') {
    sfx('splash');
    const foes = enemies().filter((e) => dist(u, e) === 1);
    if (!foes.length) addFloater(u.x, u.y, 'NO FOES ADJACENT', '#cfd8e3');
    for (const foe of foes) {
      damageUnit(foe, 3, 'tide wave');
      if (!foe.dead) await pushUnit(foe, Math.sign(foe.x - u.x), Math.sign(foe.y - u.y), 2);
    }
    log(`${u.name} calls a wave that hurls foes back.`);
    await sleep(200);
  }
  state.busy = false;
  return true;
}

export async function useAbility(abilityId, x = null, y = null) {
  const u = selected();
  if (!u || u.acted || state.busy) return false;
  const ab = abilityDef(u, abilityId);
  if (!ab || (u.cooldowns[abilityId] || 0) > 0) return false;
  let ok = false;
  if (ab.target === 'self') ok = await useInstantAbility(u, ab);
  else if (x !== null) ok = await useAbilityOnTile(u, ab, x, y);
  if (!ok) return false;
  u.cooldowns[abilityId] = ab.cd;
  u.acted = true;
  if (!checkEnd()) finishUnit(u);
  return true;
}

export function waitSelected() {
  const u = selected();
  if (!u || u.side !== 'hero' || u.done || state.busy) return;
  u.moved = true; u.acted = true; u.done = true;
  log(`${u.name} holds position.`);
  finishUnit(u);
}

export function beginMission(index) {
  const m = startMission(index);
  planIntents();
  return m;
}

function startPlayerTurn() {
  state.turn++;
  state.phase = 'player';
  for (const h of heroes()) {
    h.moved = false; h.acted = false; h.done = false; h.preMove = null;
    for (const k of Object.keys(h.cooldowns)) {
      if (h.cooldowns[k] > 0) h.cooldowns[k]--;
    }
  }
  for (const e of state.units) if (e.marked > 0) e.marked--;
  // fire spreads its bill: hazard damage, then burning forest burns out
  for (const h of heroes()) {
    const t = terrainAt(h.x, h.y);
    if (t === 'e' || state.burning.has(`${h.x},${h.y}`)) damageUnit(h, 4, 'fire');
  }
  for (const [key, turns] of [...state.burning.entries()]) {
    if (turns <= 1) {
      const [bx, by] = key.split(',').map(Number);
      state.burning.delete(key);
      if (state.grid[by][bx] === 'f') state.grid[by][bx] = 'e';
      log('A patch of forest burns down to embers.');
    } else state.burning.set(key, turns - 1);
  }
  if (checkEnd()) return;
  planIntents();
  const first = heroes().find((h) => !h.done);
  if (first) selectUnit(first);
  showBanner(`PLAYER PHASE — TURN ${state.turn}`, 'Red arrows show where every foe will strike.', 1500);
  sfx('turn');
}

export async function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  state.busy = true;
  state.phase = 'enemy';
  state.forecastTargetId = null;
  showBanner('ENEMY PHASE', 'The telegraphed strikes resolve…', 1300);
  sfx('turn');
  await sleep(650);
  await resolveEnemyPhase();
  state.busy = false;
  if (state.phase !== 'won' && state.phase !== 'lost') startPlayerTurn();
}

export async function handleTileClick(x, y) {
  if (state.phase !== 'player' || state.busy) return;
  state.cursor = { x, y };
  const u = selected();
  const clicked = unitAt(x, y);
  if (state.mode === 'attack' && clicked && clicked.side === 'enemy') {
    await attackTarget(clicked);
    return;
  }
  if (state.mode === 'ability' && state.abilityId) {
    const ok = await useAbility(state.abilityId, x, y);
    if (ok) return;
    // fall through: clicking a hero re-selects instead of wasting the click
    if (!clicked || clicked.side !== 'hero') return;
  }
  if (clicked && clicked.side === 'hero') {
    selectUnit(clicked);
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    // inspect the foe; if the selected warden can strike it, forecast that
    if (u && u.side === 'hero' && !u.acted && inRangeOf(u, x, y)) {
      state.mode = 'attack';
      state.forecastTargetId = clicked.id;
      state.forecastOpts = null;
    } else {
      selectUnit(clicked);
    }
    return;
  }
  if (u && u.side === 'hero' && !u.moved && !u.done) {
    await moveSelectedTo(x, y);
  }
}

export function updateForecastForCursor() {
  const u = selected();
  if (!u || u.side !== 'hero' || u.acted || state.phase !== 'player') return;
  const target = unitAt(state.cursor.x, state.cursor.y);
  if (!target || target.side !== 'enemy') {
    if (state.mode === 'attack' || state.mode === 'ability') {
      // keep last forecast while aiming at empty tiles in shot states only
      if (!state.keepForecast) state.forecastTargetId = null;
    }
    return;
  }
  if (state.mode === 'attack' && inRangeOf(u, target.x, target.y)) {
    state.forecastTargetId = target.id;
    state.forecastOpts = null;
  } else if (state.mode === 'ability' && state.abilityId) {
    const ab = abilityDef(u, state.abilityId);
    if (ab && ab.target === 'enemy' && inRangeOf(u, target.x, target.y, ab.range)) {
      state.forecastTargetId = target.id;
      state.forecastOpts = ab.id === 'deadeye' ? { dmg: 11, hitBonus: 15, label: 'Deadeye' }
        : ab.id === 'pierce' ? { dmg: 7, label: 'Pierce' }
          : ab.id === 'shove' ? { dmg: 4, label: 'Shove', counter: false }
            : null;
      if (ab.id === 'mark') state.forecastTargetId = null;
    } else if (ab && ab.id === 'flask') {
      state.forecastTargetId = target.id;
      state.forecastOpts = { dmg: 6, label: 'Ember Flask', counter: false };
    }
  } else if (state.mode === 'move' && inRangeOf(u, target.x, target.y)) {
    state.forecastTargetId = target.id;
    state.forecastOpts = null;
  }
}

export async function handleButton(id) {
  if (id.startsWith('mission:')) {
    const idx = Number(id.split(':')[1]);
    if (idx + 1 <= state.unlocked && !state.busy) beginMission(idx);
    return;
  }
  if (id === 'next') { beginMission(Math.min(2, state.missionIndex + 1)); return; }
  if (id === 'replay') { beginMission(state.missionIndex); return; }
  if (state.phase !== 'player' || state.busy) return;
  const u = selected();
  if (id === 'attack' && u && !u.acted) {
    state.mode = state.mode === 'attack' ? 'move' : 'attack';
    state.abilityId = null;
    sfx('select');
  } else if (id.startsWith('ability:') && u && !u.acted) {
    const abilityId = id.split(':')[1];
    const ab = abilityDef(u, abilityId);
    if (!ab || (u.cooldowns[abilityId] || 0) > 0) return;
    if (ab.target === 'self') await useAbility(abilityId);
    else {
      state.mode = 'ability';
      state.abilityId = abilityId;
      sfx('select');
    }
  } else if (id === 'undo') await undoMove();
  else if (id === 'wait') waitSelected();
  else if (id === 'endturn') await endTurn();
}

export { unitById };
