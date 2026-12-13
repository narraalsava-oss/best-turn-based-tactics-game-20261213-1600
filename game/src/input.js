// input.js — mouse, touch and keyboard. Arrows/WASD move the cursor,
// Enter confirms, Tab cycles wardens, Esc cancels, E ends the turn,
// 1–3 pick attack/abilities, U undoes a move, Space waits.

import { state, TILE, BOARD_X, BOARD_Y, heroes, selected } from './state.js';
import { COLS, ROWS } from './data-maps.js';
import { HERO_CLASSES } from './data-units.js';
import {
  handleTileClick, handleButton, updateForecastForCursor, selectUnit,
  undoMove, waitSelected, endTurn,
} from './player-actions.js';
import { unlockAudio, toggleMute } from './audio-synth.js';

function toGameCoords(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 800,
  };
}

function buttonAt(x, y) {
  return (state.buttons || []).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function tileAt(x, y) {
  const tx = Math.floor((x - BOARD_X) / TILE);
  const ty = Math.floor((y - BOARD_Y) / TILE);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
  return { x: tx, y: ty };
}

export function attachInput(canvas) {
  canvas.addEventListener('pointermove', (event) => {
    const p = toGameCoords(canvas, event);
    const btn = buttonAt(p.x, p.y);
    state.hoverButton = btn ? btn.id : null;
    canvas.style.cursor = btn && !btn.disabled ? 'pointer' : 'default';
    const tile = tileAt(p.x, p.y);
    if (tile && (tile.x !== state.cursor.x || tile.y !== state.cursor.y)) {
      state.cursor = tile;
      state.keepForecast = false;
      updateForecastForCursor();
    }
  });

  canvas.addEventListener('pointerdown', async (event) => {
    unlockAudio();
    const p = toGameCoords(canvas, event);
    const btn = buttonAt(p.x, p.y);
    if (btn) {
      if (btn.id === 'mute') { toggleMute(); return; }
      if (!btn.disabled) await handleButton(btn.id);
      return;
    }
    const tile = tileAt(p.x, p.y);
    if (tile) {
      state.keepForecast = false;
      await handleTileClick(tile.x, tile.y);
    }
  });

  window.addEventListener('keydown', async (event) => {
    unlockAudio();
    const key = event.key.toLowerCase();
    const move = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    }[key];
    if (move) {
      event.preventDefault();
      state.cursor = {
        x: Math.max(0, Math.min(COLS - 1, state.cursor.x + move[0])),
        y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + move[1])),
      };
      state.keepForecast = false;
      updateForecastForCursor();
      return;
    }
    if (key === 'enter') {
      event.preventDefault();
      await handleTileClick(state.cursor.x, state.cursor.y);
    } else if (key === 'tab') {
      event.preventDefault();
      const list = heroes();
      if (!list.length) return;
      const idx = list.findIndex((h) => h.id === state.selectedId);
      const next = list[(idx + 1) % list.length];
      selectUnit(next);
    } else if (key === 'escape') {
      state.mode = 'move';
      state.abilityId = null;
      state.forecastTargetId = null;
      state.forecastOpts = null;
    } else if (key === 'e') {
      await endTurn();
    } else if (key === 'u') {
      await undoMove();
    } else if (key === ' ') {
      event.preventDefault();
      waitSelected();
    } else if (key === '1') {
      await handleButton('attack');
    } else if (key === '2' || key === '3' || key === '4') {
      const u = selected();
      if (u && u.side === 'hero') {
        const ab = HERO_CLASSES[u.kind].abilities[Number(key) - 2];
        if (ab) await handleButton(`ability:${ab.id}`);
      }
    } else if (key === 'm') {
      toggleMute();
    }
  });
}
