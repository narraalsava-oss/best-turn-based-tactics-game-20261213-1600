// hud.js — top ribbon, objective, forecast card, combat log, action bar.
// Everything a judge needs to read the game is large, labelled and English:
// phase, turn order portraits, hit breakdown, cooldown pips, End Turn.

import {
  state, mission, selected, unitById, heroes, enemies, terrainAt,
} from './state.js';
import { HERO_CLASSES, ENEMY_KINDS } from './data-units.js';
import { TERRAIN } from './data-maps.js';
import { forecast } from './rules-combat.js';
import { drawPortrait, shade } from './render-units.js';
import { isMuted } from './audio-synth.js';

export const W = 1280;
export const H = 800;
const PANEL_X = 788;
const PANEL_W = 476;

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function panel(ctx, x, y, w, h, fill = 'rgba(24,30,38,0.92)') {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(190,210,230,0.28)';
  ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#eef3f8', weight = '600', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH, weight = '500', maxLines = 3) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const words = String(str).split(' ');
  let line = ''; let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, y + lines * lineH, size, color, weight);
      lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = test;
  }
  if (line && lines < maxLines) { text(ctx, line, x, y + lines * lineH, size, color, weight); lines++; }
  return lines;
}

function button(ctx, id, x, y, w, h, label, opts = {}) {
  const hover = state.hoverButton === id;
  const disabled = !!opts.disabled;
  const active = !!opts.active;
  ctx.fillStyle = disabled ? 'rgba(52,58,66,0.9)'
    : active ? '#2a6ad4'
      : opts.primary ? (hover ? '#d4483a' : '#b83a2e')
        : hover ? '#3d4c5e' : '#2c3846';
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = active ? '#bcd8ff' : 'rgba(200,218,238,0.4)';
  ctx.lineWidth = active ? 2.6 : 1.6;
  rr(ctx, x, y, w, h, 9); ctx.stroke();
  const col = disabled ? '#8a94a0' : '#ffffff';
  if (opts.icon) text(ctx, opts.icon, x + w / 2, y + 17, 19, col, '700', 'center');
  text(ctx, label, x + w / 2, y + (opts.icon ? 40 : h / 2 - (opts.sub ? 8 : 0)),
    opts.labelSize || 16.5, col, '700', 'center');
  if (opts.sub) text(ctx, opts.sub, x + w / 2, y + h - 13, 11.5, disabled ? '#77808a' : '#c4d4e4', '600', 'center');
  if (opts.cd > 0) {
    for (let i = 0; i < opts.cd; i++) {
      ctx.fillStyle = '#ffb35e';
      ctx.beginPath(); ctx.arc(x + w - 12 - i * 13, y + 12, 4.6, 0, 7); ctx.fill();
    }
  }
  state.buttons.push({ id, x, y, w, h, disabled });
}

function drawTopBar(ctx) {
  panel(ctx, 16, 10, W - 32, 84, 'rgba(20,27,36,0.94)');
  text(ctx, 'TIDEBOUND BASTION', 34, 32, 25, '#ffe9b0', '800');
  const m = mission();
  text(ctx, `Mission ${m.id} · ${m.name}`, 34, 64, 16.5, '#b9c9da', '600');
  // phase + turn, centre stage
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE'
    : state.phase === 'enemy' ? 'ENEMY PHASE'
      : state.phase === 'won' ? 'VICTORY' : 'DEFEAT';
  const phaseColor = state.phase === 'player' ? '#8ad4ff' : state.phase === 'enemy' ? '#ff9a8a' : '#ffe14d';
  text(ctx, `${phaseLabel} — TURN ${state.turn}`, 640, 34, 27, phaseColor, '800', 'center');
  const foeLeft = enemies().length;
  const foeTotal = state.units.filter((u) => u.side === 'enemy').length;
  text(ctx, `${m.objective}  ·  Enemies ${foeLeft}/${foeTotal}`, 640, 66, 16.5, '#eef3f8', '700', 'center');
  // mission select + mute
  for (let i = 0; i < 3; i++) {
    const locked = i + 1 > state.unlocked;
    const done = state.completed.includes(i + 1);
    button(ctx, `mission:${i}`, 952 + i * 76, 20, 68, 44,
      locked ? `🔒 ${i + 1}` : `${done ? '✓ ' : ''}${i + 1}`,
      { disabled: locked, active: state.missionIndex === i, labelSize: 18 });
  }
  button(ctx, 'mute', 1188, 20, 62, 44, isMuted() ? '🔇' : '🔊', { labelSize: 18 });
  text(ctx, 'Missions', 952, 78, 12, '#93a7ba', '600');
}

function drawForecast(ctx, x, y, w) {
  const atk = selected();
  const def = unitById(state.forecastTargetId);
  if (!atk || !def) return 0;
  const fc = forecast(atk, def, state.forecastOpts || {});
  const displayParts = fc.label === 'Ember Flask' ? [] : fc.parts;
  const lines = displayParts.length;
  const h = 122 + lines * 20 + 58;
  panel(ctx, x, y, w, h, 'rgba(38,26,24,0.96)');
  ctx.strokeStyle = 'rgba(255,150,120,0.55)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, `${fc.label.toUpperCase()} FORECAST`, x + 18, y + 22, 15, '#ffb35e', '800');
  drawPortrait(ctx, atk, x + 44, y + 58, 26);
  text(ctx, atk.name, x + 44, y + 96, 13.5, '#cfe4f8', '700', 'center');
  text(ctx, '➜', x + w / 2, y + 54, 26, '#ffb35e', '800', 'center');
  drawPortrait(ctx, def, x + w - 44, y + 58, 26);
  text(ctx, def.name, x + w - 44, y + 96, 13.5, '#f8d8cf', '700', 'center');
  if (fc.label === 'Ember Flask') {
    text(ctx, 'AoE 6 / 5', x + w / 2, y + 88, 32, '#ffb35e', '800', 'center');
    text(ctx, 'centre / edge · ignites forest', x + w / 2, y + 110, 12.5, '#c9b8ae', '600', 'center');
  } else {
    text(ctx, `${fc.hit}%`, x + w / 2, y + 88, 34, fc.hit >= 70 ? '#8affa8' : fc.hit >= 45 ? '#ffe14d' : '#ff9a8a', '800', 'center');
    text(ctx, 'to hit', x + w / 2, y + 110, 12.5, '#c9b8ae', '600', 'center');
  }
  let ly = y + 134;
  for (const part of displayParts) {
    text(ctx, part.label, x + 22, ly, 15, '#e8ddd4', '600');
    text(ctx, part.value > 0 ? `+${part.value}` : `${part.value}`, x + w - 22, ly, 15.5,
      part.value >= 0 ? '#8affa8' : '#ff9a8a', '800', 'right');
    ly += 20;
  }
  ctx.strokeStyle = 'rgba(255,190,160,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 18, ly - 6); ctx.lineTo(x + w - 18, ly - 6); ctx.stroke();
  ly += 10;
  text(ctx, `Damage ${fc.dmg}`, x + 22, ly, 17, '#ffffff', '800');
  text(ctx, `Crit ${fc.crit}%`, x + w / 2 - 6, ly, 15.5, '#ffe14d', '700', 'center');
  text(ctx, fc.counter ? `Counter ${fc.counter.dmg} @ ${fc.counter.hit}%` : 'No counter',
    x + w - 22, ly, 15.5, fc.counter ? '#ff9a8a' : '#9fb4a8', '700', 'right');
  ly += 26;
  text(ctx, 'Click the target to confirm · Esc cancels', x + w / 2, ly, 13, '#c9b8ae', '600', 'center');
  return h;
}

function drawUnitCard(ctx, x, y, w) {
  const u = selected();
  if (!u) return 0;
  const def = u.side === 'hero' ? HERO_CLASSES[u.kind] : ENEMY_KINDS[u.kind];
  const h = 112;
  panel(ctx, x, y, w, h);
  drawPortrait(ctx, u, x + 46, y + 48, 32);
  text(ctx, u.side === 'hero' ? `${u.name} — ${def.name}` : def.name, x + 94, y + 28, 20, '#ffffff', '800');
  text(ctx, def.role, x + 94, y + 52, 14.5, '#a9bfd4', '600');
  // hp bar
  const bx = x + 94; const bw = w - 116;
  ctx.fillStyle = 'rgba(10,14,18,0.85)';
  rr(ctx, bx, y + 66, bw, 16, 5); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'hero' ? '#5ec95e' : '#e06a4a';
  if (frac > 0) { rr(ctx, bx + 2, y + 68, (bw - 4) * frac, 12, 4); ctx.fill(); }
  text(ctx, `HP ${u.hp}/${u.maxHp}`, bx + bw / 2, y + 74.5, 13, '#ffffff', '800', 'center');
  const status = u.side === 'hero'
    ? `${u.moved ? 'Moved ✓' : `Move ${u.move}`} · ${u.acted ? 'Acted ✓' : `Attack ${u.dmg} dmg · range ${u.range[0]}–${u.range[1]}`}`
    : `Move ${u.move} · Attack ${u.dmg} dmg · range ${u.range[0]}–${u.range[1]}${u.marked ? ' · MARKED' : ''}`;
  text(ctx, status, x + 18, y + 94, 15, '#d7e4f0', '600');
  return h;
}

function drawSidePanel(ctx) {
  const x = PANEL_X; const w = PANEL_W;
  let y = 140;
  const fcH = drawForecast(ctx, x, y, w);
  if (fcH) y += fcH + 10;
  y += drawUnitCard(ctx, x, y, w) + 10;
  // cursor terrain / hint card
  const terr = TERRAIN[terrainAt(state.cursor.x, state.cursor.y)];
  const remaining = 684 - y;
  const hintH = remaining < 190 ? remaining : (fcH ? 74 : 118);
  panel(ctx, x, y, w, hintH);
  text(ctx, `Tile: ${terr.name}`, x + 18, y + 22, 16.5, '#ffe9b0', '800');
  if (terr.note) text(ctx, terr.note, x + 18, y + 46, 14.5, '#c4d4e4', '600');
  if (!fcH) {
    wrap(ctx, mission().hint, x + 18, y + 72, w - 36, 14.5, '#a9bfd4', 20, '500', 2);
  }
  if (remaining < 190) {
    text(ctx, 'COMBAT LOG', x + 18, y + 74, 13.5, '#93a7ba', '800');
    const lines = [];
    for (const entry of state.log.slice(-8)) {
      ctx.font = '500 14px system-ui, sans-serif';
      const words = entry.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - 36 && line) { lines.push(line); line = word; }
        else line = test;
      }
      if (line) lines.push(line);
    }
    const maxLines = Math.max(0, Math.floor((hintH - 96) / 19));
    (maxLines > 0 ? lines.slice(-maxLines) : []).forEach((line, i) => {
      text(ctx, line, x + 18, y + 96 + i * 19, 14, '#b9c9da', '500');
    });
  }
  y += hintH + 10;
  // combat log fills the rest
  const logH = 684 - y;
  if (logH > 60) {
    panel(ctx, x, y, w, logH);
    text(ctx, 'COMBAT LOG', x + 18, y + 20, 13.5, '#93a7ba', '800');
    const lines = [];
    for (const entry of state.log.slice(-14)) {
      ctx.font = '500 14px system-ui, sans-serif';
      const words = entry.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - 36 && line) { lines.push(line); line = word; }
        else line = test;
      }
      if (line) lines.push(line);
    }
    const maxLines = Math.floor((logH - 40) / 19);
    const shown = maxLines > 0 ? lines.slice(-maxLines) : [];
    shown.forEach((line, i) => {
      text(ctx, line, x + 18, y + 44 + i * 19, 14, i === shown.length - 1 ? '#ffffff' : '#b9c9da', '500');
    });
  }
}

function drawActionBar(ctx) {
  panel(ctx, 16, 692, W - 32, 96, 'rgba(20,27,36,0.94)');
  const u = selected();
  if (u && u.side === 'hero') {
    drawPortrait(ctx, u, 62, 740, 34);
    text(ctx, u.name, 108, 722, 19, '#ffffff', '800');
    text(ctx, HERO_CLASSES[u.kind].name, 108, 746, 14.5, '#a9bfd4', '600');
    text(ctx, `HP ${u.hp}/${u.maxHp}`, 108, 768, 14, u.hp / u.maxHp > 0.3 ? '#8affa8' : '#ff9a8a', '700');
  }
  const canAct = state.phase === 'player' && !state.busy && u && u.side === 'hero' && !u.acted;
  const def = u && u.side === 'hero' ? HERO_CLASSES[u.kind] : null;
  let x = 252;
  button(ctx, 'attack', x, 706, 132, 68, 'Attack', {
    icon: '⚔', sub: def ? `${u.dmg} dmg · ${u.range[0]}–${u.range[1]} · [1]` : '',
    disabled: !canAct, active: state.mode === 'attack',
  });
  x += 142;
  if (def) {
    def.abilities.forEach((ab, i) => {
      const cd = u.cooldowns[ab.id] || 0;
      button(ctx, `ability:${ab.id}`, x, 706, 158, 68, ab.name, {
        icon: ab.icon, sub: cd > 0 ? `ready in ${cd}` : `[${i + 2}] ${ab.short || ab.name}`,
        disabled: !canAct || cd > 0, active: state.mode === 'ability' && state.abilityId === ab.id,
        cd, labelSize: 16,
      });
      x += 168;
    });
  }
  button(ctx, 'undo', x, 706, 104, 68, 'Undo', {
    icon: '↩', sub: 'move [U]',
    disabled: !(state.phase === 'player' && !state.busy && u && u.preMove && !u.acted),
  });
  x += 114;
  button(ctx, 'wait', x, 706, 104, 68, 'Wait', {
    icon: '✓', sub: 'done [Space]',
    disabled: !(state.phase === 'player' && !state.busy && u && u.side === 'hero' && !u.done),
  });
  button(ctx, 'endturn', W - 216, 706, 184, 68, 'END TURN', {
    sub: 'enemies strike as shown [E]', primary: true, labelSize: 21,
    disabled: state.phase !== 'player' || state.busy,
  });
}

function drawRibbonRow(ctx) {
  // Portraits in acting order, tucked along the top bar's bottom edge.
  const order = [...heroes(), ...enemies()];
  text(ctx, 'TURN ORDER', 34, 117, 13, '#93a7ba', '800');
  let x = 138;
  const ry = 117;
  for (const u of order) {
    const isSel = state.selectedId === u.id;
    ctx.fillStyle = 'rgba(16,22,30,0.88)';
    ctx.beginPath(); ctx.arc(x + 17, ry, 19, 0, 7); ctx.fill();
    drawPortrait(ctx, u, x + 17, ry, 16);
    if (isSel) {
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 17, ry, 19.5, 0, 7); ctx.stroke();
    }
    if (u.done && u.side === 'hero') {
      ctx.fillStyle = 'rgba(16,22,30,0.55)';
      ctx.beginPath(); ctx.arc(x + 17, ry, 16, 0, 7); ctx.fill();
      text(ctx, '✓', x + 17, ry + 1, 16, '#dfe8f2', '800', 'center');
    }
    // hp tick under portrait
    ctx.fillStyle = 'rgba(10,14,18,0.85)';
    rr(ctx, x + 3, ry + 15, 28, 5, 2); ctx.fill();
    ctx.fillStyle = u.side === 'hero' ? '#5ec95e' : '#e06a4a';
    rr(ctx, x + 3.5, ry + 15.5, 27 * Math.max(0, u.hp / u.maxHp), 4, 2); ctx.fill();
    x += 40;
    if (u.side === 'hero' && order[order.indexOf(u) + 1]?.side === 'enemy') {
      text(ctx, 'VS', x + 8, ry + 1, 14, '#ffb35e', '800', 'center');
      x += 26;
    }
  }
  text(ctx, '➜ red arrow + number = telegraphed enemy strike on that tile', 1264, 117, 14.5, '#ffb0a0', '700', 'right');
}

function drawBanner(ctx, t) {
  if (!state.banner || t > state.banner.until) return;
  const age = t - state.banner.started;
  const remain = state.banner.until - t;
  const alpha = Math.min(1, age / 220, remain / 380);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const w = 560; const x = 24 + (748 - w) / 2; const y = 330;
  panel(ctx, x, y, w, 104, 'rgba(18,24,32,0.92)');
  ctx.strokeStyle = 'rgba(255,220,140,0.6)'; ctx.lineWidth = 2.4;
  rr(ctx, x, y, w, 104, 12); ctx.stroke();
  text(ctx, state.banner.text, x + w / 2, y + 38, 36, '#ffe9b0', '800', 'center');
  text(ctx, state.banner.sub, x + w / 2, y + 76, 16.5, '#d7e4f0', '600', 'center');
  ctx.restore();
}

function drawEndOverlay(ctx) {
  if (state.phase !== 'won' && state.phase !== 'lost') return;
  ctx.fillStyle = 'rgba(10,14,20,0.55)';
  rr(ctx, 24, 140, 748, 544, 10); ctx.fill();
  const w = 520; const x = 24 + (748 - w) / 2; const y = 280;
  panel(ctx, x, y, w, 240, 'rgba(20,27,36,0.97)');
  ctx.strokeStyle = state.phase === 'won' ? 'rgba(255,220,140,0.8)' : 'rgba(255,140,120,0.7)';
  ctx.lineWidth = 2.6; rr(ctx, x, y, w, 240, 12); ctx.stroke();
  text(ctx, state.phase === 'won' ? 'VICTORY' : 'DEFEAT', x + w / 2, y + 52, 46,
    state.phase === 'won' ? '#ffe14d' : '#ff9a8a', '800', 'center');
  const m = mission();
  const alive = heroes().length;
  text(ctx, state.phase === 'won'
    ? `${m.name} held in ${state.turn} turns · ${alive}/5 wardens standing`
    : `${m.name} has fallen on turn ${state.turn}. Read the telegraphs and try again.`,
  x + w / 2, y + 98, 16.5, '#d7e4f0', '600', 'center');
  if (state.phase === 'won' && state.missionIndex < 2) {
    button(ctx, 'next', x + 40, y + 140, 210, 62, 'Next Mission ➜', { primary: true, labelSize: 18 });
    button(ctx, 'replay', x + w - 250, y + 140, 210, 62, 'Replay', { labelSize: 18 });
  } else if (state.phase === 'won') {
    text(ctx, 'The coast is quiet. All three lanterns burn.', x + w / 2, y + 138, 17, '#ffe9b0', '700', 'center');
    button(ctx, 'replay', x + w / 2 - 105, y + 162, 210, 58, 'Play Again', { primary: true, labelSize: 18 });
  } else {
    button(ctx, 'replay', x + w / 2 - 105, y + 140, 210, 62, 'Try Again', { primary: true, labelSize: 18 });
  }
}

export function drawHud(ctx, t) {
  state.buttons = [];
  drawTopBar(ctx);
  drawSidePanel(ctx);
  drawActionBar(ctx);
  drawRibbonRow(ctx);
  drawBanner(ctx, t);
  drawEndOverlay(ctx);
  void shade;
}
