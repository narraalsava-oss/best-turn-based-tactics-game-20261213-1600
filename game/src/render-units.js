// render-units.js — hand-drawn vector figures, one silhouette per class.
// Cloaks, weapons, shields and posture carry identity at screenshot size;
// nothing here is a circle, a letter or a stick figure.

import { state, TILE, BOARD_X, BOARD_Y } from './state.js';
import { HERO_CLASSES } from './data-units.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function cloak(ctx, cx, baseY, w, h, color, trim) {
  const grad = ctx.createLinearGradient(cx - w / 2, baseY - h, cx + w / 2, baseY);
  grad.addColorStop(0, color);
  grad.addColorStop(1, shade(color, -34));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.30, baseY - h);
  ctx.quadraticCurveTo(cx - w * 0.52, baseY - h * 0.45, cx - w * 0.5, baseY);
  ctx.lineTo(cx + w * 0.5, baseY);
  ctx.quadraticCurveTo(cx + w * 0.52, baseY - h * 0.45, cx + w * 0.30, baseY - h);
  ctx.quadraticCurveTo(cx, baseY - h * 1.06, cx - w * 0.30, baseY - h);
  ctx.closePath(); ctx.fill();
  // fold shading + hem trim
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  for (const f of [-0.22, 0.05, 0.28]) {
    ctx.beginPath();
    ctx.moveTo(cx + w * f, baseY - h * 0.82);
    ctx.quadraticCurveTo(cx + w * (f + 0.06), baseY - h * 0.4, cx + w * f * 1.5, baseY - 3);
    ctx.stroke();
  }
  ctx.strokeStyle = trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - w * 0.48, baseY - 3); ctx.lineTo(cx + w * 0.48, baseY - 3); ctx.stroke();
  // belt
  ctx.fillStyle = 'rgba(40,28,18,0.85)';
  ctx.fillRect(cx - w * 0.34, baseY - h * 0.52, w * 0.68, 5);
  ctx.fillStyle = '#e8c96a';
  ctx.fillRect(cx - 4, baseY - h * 0.52, 8, 5);
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function head(ctx, cx, cy, skin, r = 9) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(30,22,16,0.9)';
  ctx.beginPath(); ctx.arc(cx - 3, cy + 0.5, 1.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.4, cy + 0.5, 1.5, 0, 7); ctx.fill();
}

function lantern(ctx, x, y, t) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 22);
  glow.addColorStop(0, 'rgba(255,220,130,0.75)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill();
  ctx.fillStyle = '#2e2a22';
  rr(ctx, x - 5, y - 7, 10, 14, 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  rr(ctx, x - 3, y - 4.5, 6, 9, 1.5); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(x, y + Math.sin(t / 280 + x) * 0.8, 1.8, 3, 0, 0, 7); ctx.fill();
}

function drawHero(ctx, u, cx, baseY, t) {
  const def = HERO_CLASSES[u.kind];
  const f = u.facing;
  // boots
  ctx.fillStyle = '#3a2c20';
  rr(ctx, cx - 13, baseY - 5, 11, 6, 2); ctx.fill();
  rr(ctx, cx + 3, baseY - 5, 11, 6, 2); ctx.fill();
  cloak(ctx, cx, baseY - 3, 42, 40, def.cloak, def.trim);
  const shoulderY = baseY - 40;
  if (u.kind === 'bulwark') {
    head(ctx, cx, shoulderY - 7, def.skin);
    // helm + crest
    ctx.fillStyle = '#9aa4ae';
    ctx.beginPath(); ctx.arc(cx, shoulderY - 8, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 10.5, shoulderY - 9, 21, 4);
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    ctx.moveTo(cx - 3, shoulderY - 18); ctx.quadraticCurveTo(cx + 6, shoulderY - 26, cx + 13, shoulderY - 17);
    ctx.quadraticCurveTo(cx + 5, shoulderY - 15, cx - 3, shoulderY - 14);
    ctx.closePath(); ctx.fill();
    // tower shield front
    const sx = cx + f * 13;
    const grad = ctx.createLinearGradient(sx - 13, 0, sx + 13, 0);
    grad.addColorStop(0, '#5a84b8'); grad.addColorStop(0.5, '#3e6fb0'); grad.addColorStop(1, '#2c4f82');
    ctx.fillStyle = grad;
    rr(ctx, sx - 13, baseY - 46, 26, 44, 7); ctx.fill();
    ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 3;
    rr(ctx, sx - 13, baseY - 46, 26, 44, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,201,106,0.85)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, baseY - 42); ctx.lineTo(sx, baseY - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 9, baseY - 30); ctx.lineTo(sx + 9, baseY - 30); ctx.stroke();
    ctx.fillStyle = '#d7dde3';
    ctx.beginPath(); ctx.arc(sx, baseY - 25, 5.5, 0, 7); ctx.fill();
    // sword at the other side
    ctx.strokeStyle = '#cfd6dd'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - f * 17, baseY - 26); ctx.lineTo(cx - f * 26, baseY - 48); ctx.stroke();
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - f * 14, baseY - 21); ctx.lineTo(cx - f * 18, baseY - 28); ctx.stroke();
  } else if (u.kind === 'lancer') {
    // long spear with pennant
    ctx.strokeStyle = '#33241a'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - f * 16, baseY - 4); ctx.lineTo(cx + f * 26, baseY - 76); ctx.stroke();
    ctx.strokeStyle = '#d9b078'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(cx - f * 16, baseY - 4); ctx.lineTo(cx + f * 26, baseY - 76); ctx.stroke();
    ctx.fillStyle = '#d7dde3';
    ctx.beginPath();
    ctx.moveTo(cx + f * 26, baseY - 76); ctx.lineTo(cx + f * 36, baseY - 88); ctx.lineTo(cx + f * 20, baseY - 80);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    const px = cx + f * 22; const py = baseY - 70;
    ctx.moveTo(px, py); ctx.lineTo(px - f * 21, py + 5 + Math.sin(t / 240) * 2); ctx.lineTo(px, py + 12);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, shoulderY - 7, def.skin);
    ctx.fillStyle = '#8a4a3a'; // plume helm
    ctx.beginPath(); ctx.arc(cx, shoulderY - 8, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f0d9a8';
    ctx.beginPath();
    ctx.moveTo(cx, shoulderY - 18); ctx.quadraticCurveTo(cx - f * 14, shoulderY - 24, cx - f * 16, shoulderY - 12);
    ctx.quadraticCurveTo(cx - f * 6, shoulderY - 14, cx, shoulderY - 13);
    ctx.closePath(); ctx.fill();
    // round shield
    ctx.fillStyle = '#b04a3e';
    ctx.beginPath(); ctx.arc(cx - f * 15, baseY - 26, 12, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f0d9a8'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#d7dde3';
    ctx.beginPath(); ctx.arc(cx - f * 15, baseY - 26, 4, 0, 7); ctx.fill();
  } else if (u.kind === 'ranger') {
    // hood
    ctx.fillStyle = def.cloak;
    ctx.beginPath();
    ctx.moveTo(cx - 12, shoulderY + 2);
    ctx.quadraticCurveTo(cx - 13, shoulderY - 18, cx, shoulderY - 19);
    ctx.quadraticCurveTo(cx + 13, shoulderY - 18, cx + 12, shoulderY + 2);
    ctx.quadraticCurveTo(cx, shoulderY - 4, cx - 12, shoulderY + 2);
    ctx.closePath(); ctx.fill();
    head(ctx, cx, shoulderY - 7, def.skin, 8);
    // bow
    const bx = cx + f * 20;
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(bx - f * 6, baseY - 32, 24, f > 0 ? -1.25 : Math.PI - 1.9, f > 0 ? 1.25 : Math.PI + 1.9, f < 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx + f * 2.5, baseY - 54); ctx.lineTo(bx + f * 2.5, baseY - 10);
    ctx.stroke();
    // nocked arrow
    ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(bx - f * 8, baseY - 32); ctx.lineTo(bx + f * 16, baseY - 32); ctx.stroke();
    ctx.fillStyle = '#d7dde3';
    ctx.beginPath();
    ctx.moveTo(bx + f * 16, baseY - 36); ctx.lineTo(bx + f * 23, baseY - 32); ctx.lineTo(bx + f * 16, baseY - 28);
    ctx.closePath(); ctx.fill();
    // quiver
    ctx.fillStyle = '#7a5a38';
    rr(ctx, cx - f * 20, baseY - 40, 8, 22, 3); ctx.fill();
    ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - f * 18 + i * 3, baseY - 40);
      ctx.lineTo(cx - f * 20 + i * 4, baseY - 50);
      ctx.stroke();
    }
  } else if (u.kind === 'tidecaller') {
    head(ctx, cx, shoulderY - 7, def.skin);
    // circlet + hair
    ctx.fillStyle = '#2a2a33';
    ctx.beginPath(); ctx.arc(cx, shoulderY - 9, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(cx - 11, shoulderY - 10, 5, 20);
    ctx.fillRect(cx + 6, shoulderY - 10, 5, 20);
    ctx.strokeStyle = '#a8e6e0'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, shoulderY - 8, 9.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    // staff with tide orb
    const sx = cx + f * 19;
    ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, baseY - 2); ctx.lineTo(sx, baseY - 66); ctx.stroke();
    const glow = ctx.createRadialGradient(sx, baseY - 72, 1, sx, baseY - 72, 24);
    glow.addColorStop(0, 'rgba(140,235,230,0.9)');
    glow.addColorStop(1, 'rgba(80,200,210,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, baseY - 72, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fe0da';
    ctx.beginPath(); ctx.arc(sx, baseY - 72, 7.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d8fffa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, baseY - 72, 11, t / 500, t / 500 + 4.2); ctx.stroke();
    // wave hem
    ctx.strokeStyle = '#a8e6e0'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const wx = cx - 18 + i * 9;
      const wy = baseY - 10 + (i % 2 ? -3 : 3);
      if (i === 0) ctx.moveTo(wx, wy); else ctx.quadraticCurveTo(wx - 4.5, wy - 6, wx, wy);
    }
    ctx.stroke();
  } else if (u.kind === 'emberwright') {
    head(ctx, cx, shoulderY - 7, def.skin);
    // goggles pushed up + wild hair
    ctx.fillStyle = '#3a2a1e';
    ctx.beginPath(); ctx.arc(cx, shoulderY - 11, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#c96a2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - 5, shoulderY - 15, 4.6, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 5, shoulderY - 15, 4.6, 0, 7); ctx.stroke();
    // apron
    ctx.fillStyle = '#d9c4a0';
    rr(ctx, cx - 11, baseY - 38, 22, 30, 4); ctx.fill();
    ctx.fillStyle = '#b89a72';
    rr(ctx, cx - 8, baseY - 22, 16, 10, 2); ctx.fill();
    // raised ember flask
    const fx = cx + f * 21; const fy = baseY - 52;
    ctx.strokeStyle = def.skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + f * 12, shoulderY + 4); ctx.lineTo(fx, fy + 8); ctx.stroke();
    const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 20);
    glow.addColorStop(0, 'rgba(255,180,80,0.85)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(fx, fy, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath(); ctx.arc(fx, fy + 2, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd28a';
    ctx.beginPath(); ctx.arc(fx - 2.5, fy - 1, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(fx - 2.5, fy - 10, 5, 6);
    // satchel of flasks
    ctx.fillStyle = '#7a5a38';
    rr(ctx, cx - f * 24, baseY - 30, 15, 16, 3); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#ff8a2a', '#7fe0da', '#b8e05e'][i];
      ctx.beginPath(); ctx.arc(cx - f * 24 + 4 + i * 4.5, baseY - 32, 3.2, 0, 7); ctx.fill();
    }
  }
  lantern(ctx, cx - f * 24, baseY - 16, t);
}

function drawEnemy(ctx, u, cx, baseY, t) {
  const f = u.facing;
  if (u.kind === 'husk') {
    cloak(ctx, cx, baseY - 2, 40, 36, '#55624c', '#39422f');
    // hunched head, pale mask
    ctx.fillStyle = '#cfd4c2';
    ctx.beginPath(); ctx.ellipse(cx + f * 3, baseY - 42, 9, 11, f * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#20261c';
    ctx.beginPath(); ctx.arc(cx + f * 3 - 3.4, baseY - 44, 2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + f * 3 + 3.4, baseY - 44, 2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#20261c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(cx + f * 3 - 3, baseY - 36); ctx.lineTo(cx + f * 3 + 3, baseY - 36); ctx.stroke();
    // silt drips + claws
    ctx.strokeStyle = '#7a8a6a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 16, baseY - 34);
      ctx.quadraticCurveTo(cx + s * 26, baseY - 22, cx + s * 24, baseY - 10);
      ctx.stroke();
      ctx.strokeStyle = '#d8dcc8'; ctx.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 24, baseY - 10);
        ctx.lineTo(cx + s * 24 + i * 4, baseY - 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#7a8a6a'; ctx.lineWidth = 3;
    }
  } else if (u.kind === 'spitter') {
    // bloated body
    const grad = ctx.createRadialGradient(cx - 8, baseY - 34, 6, cx, baseY - 26, 34);
    grad.addColorStop(0, '#9ab04e'); grad.addColorStop(1, '#5e7030');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(cx, baseY - 24, 22, 26, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(220,240,160,0.5)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 16, 13, 15, 0, 0, 7); ctx.fill();
    // spots
    ctx.fillStyle = 'rgba(70,90,36,0.8)';
    for (const [sx, sy, sr] of [[-14, -38, 4], [12, -44, 3.4], [-8, -8, 3], [15, -20, 4.4]]) {
      ctx.beginPath(); ctx.arc(cx + sx, baseY + sy, sr, 0, 7); ctx.fill();
    }
    // head + bile tube mouth
    ctx.fillStyle = '#8aa244';
    ctx.beginPath(); ctx.arc(cx + f * 4, baseY - 52, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#20261c';
    ctx.beginPath(); ctx.arc(cx + f * 4 - 4, baseY - 55, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + f * 4 + 4.5, baseY - 55, 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a5c26';
    ctx.beginPath(); ctx.ellipse(cx + f * 13, baseY - 47, 7, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8e05e';
    ctx.beginPath(); ctx.ellipse(cx + f * 14, baseY - 47, 4.4, 3, 0, 0, 7); ctx.fill();
    // stubby legs + arms
    ctx.fillStyle = '#5e7030';
    rr(ctx, cx - 16, baseY - 6, 12, 7, 3); ctx.fill();
    rr(ctx, cx + 5, baseY - 6, 12, 7, 3); ctx.fill();
    ctx.strokeStyle = '#6e8438'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 18, baseY - 36); ctx.lineTo(cx - 26, baseY - 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 18, baseY - 36); ctx.lineTo(cx + 26, baseY - 18); ctx.stroke();
  } else if (u.kind === 'brute') {
    cloak(ctx, cx, baseY - 2, 56, 48, '#5e5248', '#3e362e');
    // massive shoulders
    ctx.fillStyle = '#6e6154';
    ctx.beginPath(); ctx.ellipse(cx - 24, baseY - 48, 15, 13, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 24, baseY - 48, 15, 13, 0, 0, 7); ctx.fill();
    // head sunk between shoulders, horns
    ctx.fillStyle = '#8a7a66';
    ctx.beginPath(); ctx.arc(cx, baseY - 52, 12, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d8cdb4'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 10, baseY - 58); ctx.quadraticCurveTo(cx - 22, baseY - 66, cx - 24, baseY - 54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10, baseY - 58); ctx.quadraticCurveTo(cx + 22, baseY - 66, cx + 24, baseY - 54); ctx.stroke();
    ctx.fillStyle = '#ff5a3a';
    ctx.beginPath(); ctx.arc(cx - 4.4, baseY - 53, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4.4, baseY - 53, 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8e0cc'; // underbite tusks
    ctx.beginPath(); ctx.moveTo(cx - 6, baseY - 44); ctx.lineTo(cx - 4, baseY - 50); ctx.lineTo(cx - 2, baseY - 44); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 2, baseY - 44); ctx.lineTo(cx + 4, baseY - 50); ctx.lineTo(cx + 6, baseY - 44); ctx.closePath(); ctx.fill();
    // stone fists
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#6e6154'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + s * 26, baseY - 44); ctx.lineTo(cx + s * 32, baseY - 16); ctx.stroke();
      ctx.fillStyle = '#7d7264';
      ctx.beginPath(); ctx.arc(cx + s * 33, baseY - 12, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(40,34,26,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + s * 33, baseY - 12, 11, 0.4, 2.4); ctx.stroke();
    }
    // chain across chest
    ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 3.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(cx - 20, baseY - 42); ctx.quadraticCurveTo(cx, baseY - 28, cx + 20, baseY - 42); ctx.stroke();
    ctx.setLineDash([]);
  } else if (u.kind === 'wraith') {
    const bob = Math.sin(t / 420 + u.id) * 3;
    ctx.save();
    ctx.globalAlpha = 0.88;
    const grad = ctx.createLinearGradient(cx, baseY - 62 + bob, cx, baseY + bob);
    grad.addColorStop(0, '#c4d8e2'); grad.addColorStop(0.6, '#8fb0c0'); grad.addColorStop(1, 'rgba(120,160,180,0.25)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 16, baseY - 44 + bob);
    ctx.quadraticCurveTo(cx - 18, baseY - 66 + bob, cx, baseY - 67 + bob);
    ctx.quadraticCurveTo(cx + 18, baseY - 66 + bob, cx + 16, baseY - 44 + bob);
    // tattered hem
    for (let i = 0; i < 5; i++) {
      const hx = cx + 16 - i * 8;
      ctx.lineTo(hx - 4, baseY - 2 + bob + (i % 2) * 8);
      ctx.lineTo(hx - 8, baseY - 14 + bob);
    }
    ctx.closePath(); ctx.fill();
    // hollow face
    ctx.fillStyle = '#16222a';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 54 + bob, 9.5, 11.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#aef2ff';
    ctx.beginPath(); ctx.arc(cx - 3.6, baseY - 56 + bob, 2.1, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 3.6, baseY - 56 + bob, 2.1, 0, 7); ctx.fill();
    // long claw arms
    ctx.strokeStyle = '#a8c4d2'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 14, baseY - 42 + bob);
      ctx.quadraticCurveTo(cx + s * 28, baseY - 30 + bob, cx + s * 27, baseY - 14 + bob);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 27, baseY - 14 + bob);
        ctx.lineTo(cx + s * 27 + i * 4.5, baseY - 4 + bob);
        ctx.stroke();
      }
      ctx.lineWidth = 4.6;
    }
    ctx.restore();
  } else if (u.kind === 'leviathan') {
    // coils at the base
    ctx.fillStyle = '#2e4a54';
    ctx.beginPath(); ctx.ellipse(cx, baseY - 6, 42, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a5a66';
    ctx.beginPath(); ctx.ellipse(cx - 6, baseY - 15, 34, 14, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,220,225,0.5)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cx - 20 + i * 13, baseY - 12, 7, Math.PI * 1.05, Math.PI * 1.9);
      ctx.stroke();
    }
    // rising neck
    const sway = Math.sin(t / 900) * 4;
    const grad = ctx.createLinearGradient(cx - 16, 0, cx + 16, 0);
    grad.addColorStop(0, '#2e4a54'); grad.addColorStop(0.5, '#47707e'); grad.addColorStop(1, '#2a424c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 20, baseY - 12);
    ctx.quadraticCurveTo(cx - 27, baseY - 62, cx - 12 + sway, baseY - 92);
    ctx.lineTo(cx + 16 + sway, baseY - 92);
    ctx.quadraticCurveTo(cx + 25, baseY - 56, cx + 20, baseY - 12);
    ctx.closePath(); ctx.fill();
    // belly plates
    ctx.strokeStyle = 'rgba(190,225,215,0.55)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const yy = baseY - 24 - i * 12;
      ctx.beginPath();
      ctx.moveTo(cx - 10 + sway * (i / 5), yy);
      ctx.quadraticCurveTo(cx + sway * (i / 5), yy + 5, cx + 10 + sway * (i / 5), yy);
      ctx.stroke();
    }
    // dorsal fins
    ctx.fillStyle = '#5e8a94';
    for (let i = 0; i < 4; i++) {
      const fy = baseY - 34 - i * 15;
      ctx.beginPath();
      ctx.moveTo(cx - f * 13, fy);
      ctx.lineTo(cx - f * 27, fy - 9);
      ctx.lineTo(cx - f * 12, fy - 13);
      ctx.closePath(); ctx.fill();
    }
    // head with jaw + teeth
    const hx = cx + sway + f * 7; const hy = baseY - 100;
    ctx.fillStyle = '#47707e';
    ctx.beginPath(); ctx.ellipse(hx, hy, 34, 21, f * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a5f6b';
    ctx.beginPath(); ctx.ellipse(hx + f * 12, hy + 15, 25, 11, f * 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef4ea';
    for (let i = 0; i < 5; i++) {
      const tx = hx + f * (3 + i * 7);
      ctx.beginPath();
      ctx.moveTo(tx - 3, hy + 8); ctx.lineTo(tx, hy + 17); ctx.lineTo(tx + 3, hy + 8);
      ctx.closePath(); ctx.fill();
    }
    // silt crown spikes + glowing eye
    ctx.fillStyle = '#8fb8a8';
    for (let i = 0; i < 4; i++) {
      const sx = hx - 16 + i * 10.5;
      ctx.beginPath();
      ctx.moveTo(sx - 4.4, hy - 13); ctx.lineTo(sx, hy - 29 - (i % 2) * 5); ctx.lineTo(sx + 4.4, hy - 13);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(hx + f * 9, hy - 5, 4.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#16222a';
    ctx.beginPath(); ctx.ellipse(hx + f * 9, hy - 5, 1.8, 4, 0, 0, 7); ctx.fill();
    // whisker barbels
    ctx.strokeStyle = '#8fb8a8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx + f * 18, hy + 4);
    ctx.quadraticCurveTo(hx + f * 34, hy + 10, hx + f * 36, hy + 24 + Math.sin(t / 500) * 3);
    ctx.stroke();
  }
}

export function drawUnits(ctx, t) {
  const sorted = [...state.units].sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    if (u.dead && u.dissolve <= 0) continue;
    const cx = BOARD_X + (u.px + 0.5) * TILE + (u.lunge ? u.lungeDx * TILE : 0);
    const cy = BOARD_Y + (u.py + 0.5) * TILE + (u.lunge ? u.lungeDy * TILE : 0);
    const baseY = cy + 30;
    ctx.save();
    if (u.dead) ctx.globalAlpha = Math.max(0, u.dissolve);
    // ground shadow + side ring
    ctx.fillStyle = 'rgba(10,16,10,0.4)';
    ctx.beginPath(); ctx.ellipse(cx, baseY + 2, u.kind === 'leviathan' ? 36 : 24, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? 'rgba(110,190,255,0.9)' : 'rgba(255,110,90,0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(cx, baseY + 2, u.kind === 'leviathan' ? 36 : 24, 8.5, 0, 0, 7); ctx.stroke();
    if (state.selectedId === u.id && !u.dead) {
      const pulse = 3 + Math.sin(t / 220) * 1.6;
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 29 + pulse, 11 + pulse * 0.4, 0, 0, 7); ctx.stroke();
    }
    if (u.side === 'hero') drawHero(ctx, u, cx, baseY, t);
    else drawEnemy(ctx, u, cx, baseY, t);
    if (u.flash > 0) {
      ctx.globalAlpha = Math.min(0.65, u.flash * 0.65);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx, baseY - 32, 24, 36, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = u.dead ? Math.max(0, u.dissolve) : 1;
    }
    if (u.done && u.side === 'hero' && !u.dead) {
      ctx.fillStyle = 'rgba(20,24,30,0.38)';
      ctx.beginPath(); ctx.ellipse(cx, baseY - 30, 25, 38, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#dfe8f2';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✓', cx + 20, baseY - 58);
    }
    ctx.restore();
    if (u.dead) continue;
    // HP bar + number
    const bw = u.kind === 'leviathan' ? 68 : 50;
    const bx = cx - bw / 2;
    const by = u.kind === 'leviathan' ? baseY - 140 : baseY - 84;
    ctx.fillStyle = 'rgba(12,16,20,0.78)';
    rr(ctx, bx - 2, by - 2, bw + 4, 13, 4); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = u.side === 'hero'
      ? (frac > 0.45 ? '#5ec95e' : frac > 0.22 ? '#e8b93e' : '#e05240')
      : (frac > 0.45 ? '#e06a4a' : '#c62f22');
    if (frac > 0) { rr(ctx, bx, by, bw * frac, 9, 3); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 3;
    ctx.fillText(`${u.hp}/${u.maxHp}`, cx, by + 5);
    ctx.shadowBlur = 0;
    if (u.marked > 0) {
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath(); ctx.arc(cx + bw / 2 + 9, by + 4, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#5e4a08';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('◎', cx + bw / 2 + 9, by + 5);
    }
  }
  // beacon HP
  if (state.beacon && state.beacon.hp > 0) {
    const cx = BOARD_X + (state.beacon.x + 0.5) * TILE;
    const by = BOARD_Y + state.beacon.y * TILE - 14;
    ctx.fillStyle = 'rgba(12,16,20,0.78)';
    rr(ctx, cx - 35, by - 2, 70, 13, 4); ctx.fill();
    ctx.fillStyle = '#ffb35e';
    rr(ctx, cx - 33, by, 66 * Math.max(0, state.beacon.hp / state.beacon.maxHp), 9, 3); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`BEACON ${state.beacon.hp}`, cx, by + 5);
  }
}

export function drawProjectiles(ctx, t) {
  for (const p of state.projectiles) {
    const k = Math.min(1, (t - p.born) / p.ms);
    const x = BOARD_X + (p.x0 + (p.x1 - p.x0) * k + 0.5) * TILE;
    const y = BOARD_Y + (p.y0 + (p.y1 - p.y0) * k + 0.5) * TILE - Math.sin(k * Math.PI) * 34;
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = '#d7dde3';
      ctx.beginPath(); ctx.moveTo(11, -3.4); ctx.lineTo(17, 0); ctx.lineTo(11, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c94a3e';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-18, -4.4); ctx.lineTo(-16, 0); ctx.lineTo(-18, 4.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const colors = { flask: '#ff8a2a', bile: '#b8e05e', tide: '#7fe0da' };
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 18);
      glow.addColorStop(0, colors[p.kind] || '#fff');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.fill();
      ctx.fillStyle = colors[p.kind] || '#fff';
      ctx.beginPath(); ctx.arc(x, y, p.kind === 'flask' ? 7 : 5.5, 0, 7); ctx.fill();
    }
  }
}

export function drawFloaters(ctx, t) {
  state.floaters = state.floaters.filter((f) => t - f.born < 1500);
  for (const f of state.floaters) {
    const k = (t - f.born) / 1500;
    const x = BOARD_X + (f.x + 0.5) * TILE;
    const y = BOARD_Y + f.y * TILE + 6 - k * 42;
    ctx.save();
    ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.6) / 0.4;
    ctx.font = `bold ${f.big ? 24 : 18}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,12,16,0.85)';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
    ctx.restore();
  }
}

// Small bust portrait for the turn-order ribbon.
export function drawPortrait(ctx, u, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  const bg = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  if (u.side === 'hero') {
    const def = HERO_CLASSES[u.kind];
    bg.addColorStop(0, shade(def.color, 26)); bg.addColorStop(1, shade(def.cloak, -10));
    ctx.fillStyle = bg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    cloak(ctx, cx, cy + r + 4, r * 1.5, r * 1.05, def.cloak, def.trim);
    head(ctx, cx, cy - r * 0.28, def.skin, r * 0.42);
    if (u.kind === 'bulwark') {
      ctx.fillStyle = '#9aa4ae';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.34, r * 0.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#5a84b8';
      rr(ctx, cx + r * 0.18, cy - r * 0.1, r * 0.72, r * 1.05, 4); ctx.fill();
      ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 2.4; ctx.stroke();
    } else if (u.kind === 'lancer') {
      ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + r * 0.62, cy + r); ctx.lineTo(cx + r * 0.86, cy - r * 0.95); ctx.stroke();
      ctx.fillStyle = '#d7dde3';
      ctx.beginPath(); ctx.moveTo(cx + r * 0.86, cy - r * 0.95); ctx.lineTo(cx + r * 1.02, cy - r * 0.7); ctx.lineTo(cx + r * 0.7, cy - r * 0.72); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f0d9a8';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.78); ctx.quadraticCurveTo(cx - r * 0.7, cy - r * 0.9, cx - r * 0.72, cy - r * 0.4); ctx.quadraticCurveTo(cx - r * 0.3, cy - r * 0.55, cx, cy - r * 0.55); ctx.closePath(); ctx.fill();
    } else if (u.kind === 'ranger') {
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(cx + r * 0.42, cy, r * 0.78, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = def.cloak;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.34, r * 0.56, Math.PI, 0); ctx.fill();
      head(ctx, cx, cy - r * 0.24, def.skin, r * 0.38);
    } else if (u.kind === 'tidecaller') {
      ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + r * 0.66, cy + r); ctx.lineTo(cx + r * 0.66, cy - r * 0.72); ctx.stroke();
      ctx.fillStyle = '#7fe0da';
      ctx.beginPath(); ctx.arc(cx + r * 0.66, cy - r * 0.8, r * 0.26, 0, 7); ctx.fill();
      ctx.strokeStyle = '#a8e6e0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.3, r * 0.46, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    } else if (u.kind === 'emberwright') {
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath(); ctx.arc(cx + r * 0.62, cy - r * 0.42, r * 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd28a';
      ctx.beginPath(); ctx.arc(cx + r * 0.52, cy - r * 0.52, r * 0.15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c96a2e'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.66, r * 0.2, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + r * 0.2, cy - r * 0.66, r * 0.2, 0, 7); ctx.stroke();
    }
  } else {
    bg.addColorStop(0, '#4a4238'); bg.addColorStop(1, '#2a2620');
    ctx.fillStyle = bg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.35, r * 0.72, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.fillStyle = u.kind === 'wraith' ? '#16222a' : shade(u.color, 30);
    ctx.beginPath(); ctx.arc(cx, cy - r * 0.3, r * 0.46, 0, 7); ctx.fill();
    ctx.fillStyle = u.kind === 'brute' || u.kind === 'leviathan' ? '#ffd76a' : '#ff6a4a';
    ctx.beginPath(); ctx.arc(cx - r * 0.17, cy - r * 0.32, r * 0.09, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.17, cy - r * 0.32, r * 0.09, 0, 7); ctx.fill();
    if (u.kind === 'brute' || u.kind === 'leviathan') {
      ctx.strokeStyle = '#d8cdb4'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy - r * 0.52); ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.7, cx - r * 0.88, cy - r * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.42, cy - r * 0.52); ctx.quadraticCurveTo(cx + r * 0.85, cy - r * 0.7, cx + r * 0.88, cy - r * 0.3); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = u.side === 'hero' ? '#7db8e8' : '#e88a7d';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
}
