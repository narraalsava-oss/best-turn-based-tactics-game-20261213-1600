// render-board.js — painted terrain, props and tactical overlays.
// The board is drawn, not tiled flat: every tile gets texture variation,
// trees, stone, water and light, while overlays stay translucent so the
// ground (and the plan) is never hidden.

import { COLS, ROWS } from './data-maps.js';
import { state, TILE, BOARD_X, BOARD_Y, terrainAt, unitById } from './state.js';

export function tileCenter(x, y) {
  return { cx: BOARD_X + (x + 0.5) * TILE, cy: BOARD_Y + (y + 0.5) * TILE };
}
export function tileOrigin(x, y) {
  return { ox: BOARD_X + x * TILE, oy: BOARD_Y + y * TILE };
}

function hash(x, y, n = 0) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawGrassBase(ctx, x, y, dark) {
  const { ox, oy } = tileOrigin(x, y);
  const v = hash(x, y);
  const base = dark ? ['#4a6b3a', '#52753f', '#436334'] : ['#5d8147', '#65904e', '#557a41'];
  ctx.fillStyle = base[Math.floor(v * 3)];
  ctx.fillRect(ox, oy, TILE, TILE);
  // mown-light patch
  ctx.fillStyle = `rgba(255,244,190,${0.04 + v * 0.05})`;
  ctx.beginPath();
  ctx.ellipse(ox + TILE * (0.3 + v * 0.4), oy + TILE * 0.35, TILE * 0.42, TILE * 0.24, v, 0, 7);
  ctx.fill();
  // blades + speckles
  for (let i = 0; i < 9; i++) {
    const gx = ox + 6 + hash(x, y, i + 1) * (TILE - 12);
    const gy = oy + 8 + hash(x, y, i + 20) * (TILE - 14);
    ctx.strokeStyle = hash(x, y, i + 40) > 0.5 ? 'rgba(140,190,100,0.34)' : 'rgba(46,80,38,0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 1, gy - 4, gx + 2 + hash(x, y, i) * 2, gy - 6);
    ctx.stroke();
  }
  if (hash(x, y, 99) > 0.82) { // tiny wildflowers
    ctx.fillStyle = '#e8d98a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(ox + 14 + hash(x, y, 100 + i) * 44, oy + 14 + hash(x, y, 110 + i) * 44, 2.2, 0, 7);
      ctx.fill();
    }
  }
}

function drawTree(ctx, cx, cy, s, seed, burning) {
  ctx.fillStyle = 'rgba(20,30,16,0.35)';
  ctx.beginPath(); ctx.ellipse(cx + 4, cy + 16 * s, 20 * s, 7 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(cx - 3 * s, cy + 2 * s, 6 * s, 16 * s);
  const greens = burning ? ['#4a5a2a', '#6e6e34', '#8a5a2a'] : ['#2e5a30', '#3a6e3c', '#47804a'];
  for (let i = 0; i < 3; i++) {
    const r = (24 - i * 5) * s;
    const yy = cy - i * 11 * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(cx + (hash(seed, i) - 0.5) * 6, yy, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,44,24,0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.fillStyle = burning ? 'rgba(255,170,80,0.5)' : 'rgba(190,230,160,0.35)';
  ctx.beginPath(); ctx.arc(cx - 8 * s, cy - 16 * s, 9 * s, 0, 7); ctx.fill();
}

function drawFlames(ctx, x, y, t) {
  const { ox, oy } = tileOrigin(x, y);
  for (let i = 0; i < 5; i++) {
    const fx = ox + 12 + hash(x, y, 200 + i) * (TILE - 24);
    const fy = oy + TILE - 10 - hash(x, y, 210 + i) * 18;
    const h = 20 + Math.sin(t / 130 + i * 1.7 + x) * 6 + hash(x, y, i) * 10;
    const grad = ctx.createLinearGradient(fx, fy, fx, fy - h);
    grad.addColorStop(0, 'rgba(255,90,20,0.9)');
    grad.addColorStop(0.6, 'rgba(255,170,40,0.85)');
    grad.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy);
    ctx.quadraticCurveTo(fx - 2, fy - h * 0.6, fx + Math.sin(t / 160 + i) * 3, fy - h);
    ctx.quadraticCurveTo(fx + 3, fy - h * 0.55, fx + 7, fy);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,140,40,0.16)';
  ctx.fillRect(ox, oy, TILE, TILE);
}

function drawTile(ctx, x, y, t) {
  const type = terrainAt(x, y);
  const { ox, oy } = tileOrigin(x, y);
  const burning = state.burning.has(`${x},${y}`);
  if (type === 'w') {
    const grad = ctx.createLinearGradient(ox, oy, ox + TILE, oy + TILE);
    grad.addColorStop(0, '#2a6a8a'); grad.addColorStop(0.5, '#35809f'); grad.addColorStop(1, '#25607e');
    ctx.fillStyle = grad; ctx.fillRect(ox, oy, TILE, TILE);
    ctx.strokeStyle = 'rgba(210,240,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = oy + 14 + i * 22 + Math.sin(t / 700 + x * 2 + i) * 2;
      ctx.beginPath();
      for (let px = 0; px <= TILE; px += 8) {
        const yy = wy + Math.sin((px + t / 6) / 14 + i) * 2.4;
        if (px === 0) ctx.moveTo(ox + px, yy); else ctx.lineTo(ox + px, yy);
      }
      ctx.stroke();
    }
    // sandy banks where water meets land
    ctx.fillStyle = 'rgba(216,196,150,0.85)';
    if (terrainAt(x - 1, y) !== 'w' && terrainAt(x - 1, y) !== 'b') ctx.fillRect(ox, oy, 5, TILE);
    if (terrainAt(x + 1, y) !== 'w' && terrainAt(x + 1, y) !== 'b') ctx.fillRect(ox + TILE - 5, oy, 5, TILE);
    return;
  }
  if (type === 'b') {
    ctx.fillStyle = '#2f708e'; ctx.fillRect(ox, oy, TILE, TILE);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(ox, oy + 6, TILE, TILE - 12);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#7d5f3c' : '#96754d';
      ctx.fillRect(ox + i * (TILE / 5) + 1, oy + 8, TILE / 5 - 2, TILE - 16);
    }
    ctx.fillStyle = '#5e4630';
    ctx.fillRect(ox, oy + 3, TILE, 5); ctx.fillRect(ox, oy + TILE - 8, TILE, 5);
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(ox + 6 + i * 20, oy, 5, 12);
      ctx.fillRect(ox + 6 + i * 20, oy + TILE - 12, 5, 12);
    }
    return;
  }
  if (type === 's') {
    ctx.fillStyle = '#c9b183'; ctx.fillRect(ox, oy, TILE, TILE);
    ctx.fillStyle = 'rgba(255,240,200,0.35)';
    ctx.beginPath(); ctx.ellipse(ox + 36, oy + 28, 30, 16, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(150,124,84,0.6)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(ox + 8 + hash(x, y, i) * 56, oy + 8 + hash(x, y, i + 9) * 56, 1.8, 0, 7);
      ctx.fill();
    }
    return;
  }
  drawGrassBase(ctx, x, y, type === 'f');
  if (type === 'f') {
    drawTree(ctx, ox + 20, oy + 34, 0.95, x * 10 + y, burning);
    drawTree(ctx, ox + 52, oy + 26, 0.75, x * 10 + y + 3, burning);
    drawTree(ctx, ox + 40, oy + 52, 0.62, x * 10 + y + 6, burning);
  } else if (type === 'h') {
    // raised plateau with a cliff lip
    ctx.fillStyle = '#8a7a58';
    rr(ctx, ox + 4, oy + 10, TILE - 8, TILE - 12, 8); ctx.fill();
    const grad = ctx.createLinearGradient(ox, oy, ox, oy + TILE);
    grad.addColorStop(0, '#a8bf7a'); grad.addColorStop(1, '#87a35e');
    ctx.fillStyle = grad;
    rr(ctx, ox + 4, oy + 3, TILE - 8, TILE - 16, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(90,76,50,0.7)'; ctx.lineWidth = 2;
    rr(ctx, ox + 4, oy + 3, TILE - 8, TILE - 16, 8); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,120,60,0.55)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 7; i++) {
      const gx = ox + 12 + hash(x, y, i + 60) * (TILE - 24);
      const gy = oy + 14 + hash(x, y, i + 70) * (TILE - 30);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 1, gy - 5, gx + 3, gy - 7); ctx.stroke();
    }
    ctx.fillStyle = '#9a9484';
    for (const [rx, ry, rs] of [[16, 52, 9], [56, 18, 7], [60, 54, 8]]) {
      ctx.beginPath();
      ctx.moveTo(ox + rx - rs, oy + ry + rs * 0.6);
      ctx.lineTo(ox + rx, oy + ry - rs);
      ctx.lineTo(ox + rx + rs, oy + ry + rs * 0.6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('▲', ox + 7, oy + 5);
  } else if (type === 'r') {
    ctx.fillStyle = '#6e6a60';
    rr(ctx, ox + 6, oy + 14, TILE - 12, TILE - 18, 4); ctx.fill();
    ctx.fillStyle = '#8d887c';
    rr(ctx, ox + 6, oy + 8, TILE - 12, TILE - 22, 4); ctx.fill();
    // broken columns
    for (const [cx, ch] of [[20, 44], [38, 30], [54, 50]]) {
      ctx.fillStyle = '#a39d8f';
      ctx.fillRect(ox + cx - 6, oy + TILE - 14 - ch, 12, ch);
      ctx.fillStyle = '#bdb6a6';
      ctx.fillRect(ox + cx - 8, oy + TILE - 16 - ch, 16, 6);
      ctx.strokeStyle = 'rgba(70,66,58,0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ox + cx, oy + TILE - 14 - ch + 8);
      ctx.lineTo(ox + cx + 3, oy + TILE - 30);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,130,80,0.8)'; // moss
    ctx.beginPath(); ctx.ellipse(ox + 24, oy + 58, 14, 6, 0, 0, 7); ctx.fill();
  } else if (type === 'e') {
    ctx.fillStyle = '#4a3428';
    rr(ctx, ox + 3, oy + 3, TILE - 6, TILE - 6, 9); ctx.fill();
    ctx.strokeStyle = '#ff7a26'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const sx = ox + 12 + hash(x, y, i + 30) * 44;
      const sy = oy + 12 + hash(x, y, i + 50) * 44;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 10 + hash(x, y, i) * 14, sy + 6);
      ctx.lineTo(sx + 16, sy + 16 + hash(x, y, i + 7) * 10);
      ctx.stroke();
    }
    const pulse = 0.12 + Math.sin(t / 420 + x + y) * 0.05;
    ctx.fillStyle = `rgba(255,120,30,${pulse})`;
    rr(ctx, ox + 3, oy + 3, TILE - 6, TILE - 6, 9); ctx.fill();
    drawFlames(ctx, x, y, t);
  } else if (type === 'L') {
    // stone plinth + great lantern (the beacon objective)
    ctx.fillStyle = '#7c7668';
    rr(ctx, ox + 8, oy + 48, TILE - 16, 18, 3); ctx.fill();
    ctx.fillStyle = '#948e7e';
    rr(ctx, ox + 14, oy + 38, TILE - 28, 14, 3); ctx.fill();
    ctx.fillStyle = '#4c4438';
    ctx.fillRect(ox + 30, oy + 16, 9, 26);
    const glow = ctx.createRadialGradient(ox + 36, oy + 22, 2, ox + 36, oy + 22, 46);
    glow.addColorStop(0, 'rgba(255,220,130,0.85)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(ox + 36, oy + 22, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e2a22';
    rr(ctx, ox + 20, oy + 4, 29, 34, 4); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    rr(ctx, ox + 24.5, oy + 8.5, 20, 25, 3); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.ellipse(ox + 34.5, oy + 21 + Math.sin(t / 300) * 1.5, 5.5, 8.5, 0, 0, 7);
    ctx.fill();
  }
  if (burning && type === 'f') drawFlames(ctx, x, y, t);
}

export function drawBoard(ctx, view, t) {
  // frame + drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, BOARD_X - 8, BOARD_Y - 6, COLS * TILE + 16, ROWS * TILE + 18, 14); ctx.fill();
  ctx.fillStyle = '#241f18';
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  ctx.save();
  rr(ctx, BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE, 8);
  ctx.clip();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y, t);

  // telegraph danger zones (under units, over ground)
  for (const intent of state.intents) {
    if (!intent.target) continue;
    const enemy = unitById(intent.enemyId);
    if (!enemy || enemy.dead) continue;
    const r = intent.zone;
    for (let y = intent.target.y - r; y <= intent.target.y + r; y++) {
      for (let x = intent.target.x - r; x <= intent.target.x + r; x++) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const { ox, oy } = tileOrigin(x, y);
        ctx.fillStyle = r > 0 ? 'rgba(230,50,40,0.30)' : 'rgba(230,50,40,0.22)';
        ctx.fillRect(ox + 1, oy + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(255,90,70,0.75)';
        ctx.lineWidth = 2;
        ctx.strokeRect(ox + 2.5, oy + 2.5, TILE - 5, TILE - 5);
      }
    }
  }

  // move field
  if (view.moveField) {
    for (const node of view.moveField.values()) {
      if (node.cost === 0) continue;
      const { ox, oy } = tileOrigin(node.x, node.y);
      ctx.fillStyle = 'rgba(70,150,255,0.17)';
      ctx.fillRect(ox + 1, oy + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(140,200,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(ox + 2, oy + 2, TILE - 4, TILE - 4);
    }
  }
  // attack ring / ability targets
  if (view.targetTiles) {
    for (const tile of view.targetTiles) {
      const { ox, oy } = tileOrigin(tile.x, tile.y);
      ctx.fillStyle = view.targetColor || 'rgba(255,70,50,0.20)';
      ctx.fillRect(ox + 1, oy + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = view.targetStroke || 'rgba(255,110,85,0.9)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(ox + 3, oy + 3, TILE - 6, TILE - 6);
    }
  }
  // area template
  if (view.aoeTiles) {
    for (const tile of view.aoeTiles) {
      const { ox, oy } = tileOrigin(tile.x, tile.y);
      ctx.fillStyle = 'rgba(255,140,30,0.42)';
      ctx.fillRect(ox + 1, oy + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 3;
      ctx.strokeRect(ox + 3.5, oy + 3.5, TILE - 7, TILE - 7);
    }
  }

  // grid
  ctx.strokeStyle = 'rgba(20,26,18,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(BOARD_X + x * TILE + 0.5, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE + 0.5, BOARD_Y + ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE + 0.5);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE + 0.5);
  }
  ctx.stroke();

  // path preview
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(16,40,80,0.85)';
    ctx.lineWidth = 7;
    ctx.setLineDash([2, 10]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 10]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = view.path[view.path.length - 1];
    const { cx, cy } = tileCenter(end.x, end.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a6ad4';
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, 7); ctx.fill();
  }

  // cursor
  const cur = tileOrigin(state.cursor.x, state.cursor.y);
  ctx.strokeStyle = 'rgba(255,240,180,0.95)';
  ctx.lineWidth = 3;
  const c = 13;
  for (const [cx, cy, dx, dy] of [
    [cur.ox + 3, cur.oy + 3, 1, 1], [cur.ox + TILE - 3, cur.oy + 3, -1, 1],
    [cur.ox + 3, cur.oy + TILE - 3, 1, -1], [cur.ox + TILE - 3, cur.oy + TILE - 3, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
    ctx.stroke();
  }
  ctx.restore();
}

// Telegraph arrows + damage badges, drawn above units.
export function drawTelegraphs(ctx, t) {
  for (const intent of state.intents) {
    const enemy = unitById(intent.enemyId);
    if (!enemy || enemy.dead) continue;
    const from = tileCenter(enemy.px, enemy.py);
    if (!intent.target) {
      // advancing: dashed grey arrow to its destination
      if (intent.dest.x === enemy.x && intent.dest.y === enemy.y) continue;
      const to = tileCenter(intent.dest.x, intent.dest.y);
      ctx.strokeStyle = 'rgba(220,225,235,0.4)';
      ctx.lineWidth = 3; ctx.setLineDash([6, 7]);
      ctx.beginPath(); ctx.moveTo(from.cx, from.cy - 18); ctx.lineTo(to.cx, to.cy - 6); ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    const to = tileCenter(intent.target.x, intent.target.y);
    const dx = to.cx - from.cx; const dy = to.cy - from.cy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len; const uy = dy / len;
    const sx = from.cx + ux * 26; const sy = from.cy - 22 + uy * 20;
    const ex = to.cx - ux * 20; const ey = to.cy - 14 - uy * 8;
    const pulse = 0.75 + Math.sin(t / 280) * 0.25;
    ctx.strokeStyle = `rgba(255,64,48,${pulse})`;
    ctx.fillStyle = `rgba(255,64,48,${pulse})`;
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) / 2, Math.min(sy, ey) - 26, ex, ey);
    ctx.stroke();
    const ang = Math.atan2(ey - (Math.min(sy, ey) - 26), ex - (sx + ex) / 2);
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(ang) * 13, ey + Math.sin(ang) * 13);
    ctx.lineTo(ex + Math.cos(ang + 2.5) * 13, ey + Math.sin(ang + 2.5) * 13);
    ctx.lineTo(ex + Math.cos(ang - 2.5) * 13, ey + Math.sin(ang - 2.5) * 13);
    ctx.closePath(); ctx.fill();
    // damage badge at the target tile corner
    const bx = to.cx + 22; const by = to.cy - 34;
    ctx.fillStyle = '#c62f22';
    ctx.beginPath(); ctx.arc(bx, by, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd9d2'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(intent.dmg), bx, by + 1);
  }
}
