// shots.js — deterministic screenshot states (?shot=cover|ember|boss).
// Each one is a real mid-game position built through the same state and
// rendering path as play: units moved, marked, wounded, telegraphs planned
// by the enemy AI, a forecast card open. No compositing, no fake UI.

import { state, log } from './state.js';
import { beginMission } from './player-actions.js';
import { planIntents } from './enemy-ai.js';

function place(unit, x, y, hp = null) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}
function hero(kind) { return state.units.find((u) => u.side === 'hero' && u.kind === kind); }
function foes(kind) { return state.units.filter((u) => u.side === 'enemy' && u.kind === kind); }

function coverShot() {
  beginMission(0);
  state.turn = 3;
  state.completed = [];
  state.unlocked = 1;
  // Wardens have pushed to the ford; Maren holds high ground over a marked
  // husk in the forest, Tomas flanking it from the far side.
  place(hero('bulwark'), 3, 2, 29);
  place(hero('lancer'), 5, 2, 22);
  place(hero('ranger'), 2, 3, 23);
  place(hero('tidecaller'), 3, 5, 19);
  place(hero('emberwright'), 1, 6, 22);
  const husks = foes('husk');
  const marked = place(husks[0], 4, 2, 11);
  marked.marked = 2;
  place(husks[1], 7, 3, 17);
  place(husks[2], 8, 5, 14);
  const spitters = foes('spitter');
  place(spitters[0], 8, 2, 13);
  place(spitters[1], 10, 4, 9);
  place(foes('wraith')[0], 7, 6, 15);
  place(foes('brute')[0], 9, 3, 31);
  hero('ranger').cooldowns.mark = 1;
  log('Wren marks the husk in the forest: +20 hit, +15 crit.');
  log('Tomas flanks it from the ford path.');
  planIntents();
  const maren = hero('bulwark');
  state.selectedId = maren.id;
  state.mode = 'attack';
  state.abilityId = null;
  state.forecastTargetId = marked.id;
  state.forecastOpts = null;
  state.keepForecast = true;
  state.cursor = { x: 4, y: 3 }; // a move destination: path preview drawn
  state.banner = null;
}

function emberShot() {
  beginMission(1);
  state.turn = 4;
  state.completed = [1];
  state.unlocked = 2;
  place(hero('bulwark'), 4, 4, 30);
  place(hero('lancer'), 5, 4, 21);
  place(hero('ranger'), 3, 6, 18);
  place(hero('tidecaller'), 4, 6, 23);
  place(hero('emberwright'), 5, 5, 22);
  const husks = foes('husk');
  const marked = place(husks[0], 7, 3, 12);
  marked.marked = 2;
  place(husks[1], 7, 4, 17);
  place(husks[2], 6, 6, 9);
  const spitters = foes('spitter');
  place(spitters[0], 9, 2, 13);
  place(spitters[1], 10, 1, 13);
  const wraiths = foes('wraith');
  place(wraiths[0], 10, 6, 15);
  place(wraiths[1], 9, 7, 11);
  place(foes('brute')[0], 8, 4, 28);
  // the forest is already alight where Odile kindled it last turn
  state.burning.set('5,2', 2);
  state.burning.set('5,3', 1);
  state.burning.set('3,3', 2);
  log('The Emberwood catches: forest cover burns away.');
  log('Wren marks the husk — Odile has the flask ready.');
  planIntents();
  const odile = hero('emberwright');
  state.selectedId = odile.id;
  state.mode = 'ability';
  state.abilityId = 'flask';
  state.cursor = { x: 7, y: 3 }; // AoE cross centred on the marked husk
  state.forecastTargetId = marked.id;
  state.forecastOpts = { dmg: 6, label: 'Ember Flask', counter: false };
  state.keepForecast = true;
  state.banner = null;
}

function bossShot() {
  beginMission(2);
  state.turn = 5;
  state.completed = [1, 2];
  state.unlocked = 3;
  place(hero('bulwark'), 5, 3, 26);
  place(hero('lancer'), 5, 4, 20);
  place(hero('ranger'), 3, 2, 23);
  place(hero('tidecaller'), 3, 5, 17);
  place(hero('emberwright'), 2, 6, 22);
  place(foes('leviathan')[0], 8, 3, 48);
  const wraiths = foes('wraith');
  place(wraiths[0], 7, 1, 15);
  place(wraiths[1], 9, 6, 10);
  place(foes('spitter')[0], 10, 4, 13);
  const husks = foes('husk');
  const bridgeHusk = place(husks[0], 6, 5, 13);
  place(husks[1], 7, 2, 17);
  log('The Leviathan rears up — its slam is telegraphed.');
  log('Tomas has the bridge husk at spear reach.');
  planIntents();
  // The boss declaration, exactly as the AI would make it against the
  // wardens on the bridge: a 3×3 tidal slam centred on Maren.
  const boss = foes('leviathan')[0];
  state.intents = state.intents.filter((i) => i.enemyId !== boss.id
    && !(i.target && i.target.x === 5 && (i.target.y === 3 || i.target.y === 4)));
  state.intents.unshift({
    enemyId: boss.id, dest: { x: 7, y: 3 }, target: { x: 5, y: 3 },
    targetId: hero('bulwark').id, dmg: 12, hit: 80, zone: 1,
  });
  const tomas = hero('lancer');
  state.selectedId = tomas.id;
  state.mode = 'attack';
  state.abilityId = null;
  state.forecastTargetId = bridgeHusk.id;
  state.forecastOpts = null;
  state.keepForecast = true;
  state.cursor = { x: 4, y: 5 };
  state.banner = null;
}

export function setupShot(name) {
  if (name === 'cover') coverShot();
  else if (name === 'ember') emberShot();
  else if (name === 'boss') bossShot();
  else return false;
  return true;
}
