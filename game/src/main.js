// main.js — boot, render loop, background scene.
// TIDEBOUND BASTION: five lantern-wardens hold a drowned coast against
// silt-wraiths whose every strike is telegraphed a turn ahead.

import { state, loadProgress } from './state.js';
import { drawBoard, drawTelegraphs } from './render-board.js';
import { drawUnits, drawProjectiles, drawFloaters } from './render-units.js';
import { drawHud, W, H } from './hud.js';
import { computeView, beginMission } from './player-actions.js';
import { attachInput } from './input.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

function drawBackground(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#16222e');
  grad.addColorStop(0.55, '#1c2c38');
  grad.addColorStop(1, '#131e28');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // distant drowned coast: headlands, dead trees, low moon
  ctx.fillStyle = 'rgba(230,238,240,0.9)';
  ctx.beginPath(); ctx.arc(1178, 52, 26, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(22,34,46,0.9)';
  ctx.beginPath(); ctx.arc(1166, 44, 23, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(10,18,24,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 800);
  ctx.quadraticCurveTo(180, 700, 420, 762);
  ctx.quadraticCurveTo(700, 700, 980, 768);
  ctx.quadraticCurveTo(1140, 726, 1280, 776);
  ctx.lineTo(1280, 800);
  ctx.closePath(); ctx.fill();
  // drifting mist bands
  for (let i = 0; i < 3; i++) {
    const y = 150 + i * 230 + Math.sin(t / 2600 + i * 2) * 8;
    const mist = ctx.createLinearGradient(0, y - 26, 0, y + 26);
    mist.addColorStop(0, 'rgba(190,215,225,0)');
    mist.addColorStop(0.5, 'rgba(190,215,225,0.055)');
    mist.addColorStop(1, 'rgba(190,215,225,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, y - 26, W, 52);
  }
  // vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(64, now - last);
  last = now;
  state.time = now;
  for (const u of state.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
    if (u.dead && u.dissolve > 0) u.dissolve = Math.max(0, u.dissolve - dt / 900);
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt / 28);
  drawBackground(now);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBoard(ctx, computeView(), now);
  drawUnits(ctx, now);
  drawTelegraphs(ctx, now);
  drawProjectiles(ctx, now);
  drawFloaters(ctx, now);
  ctx.restore();
  drawHud(ctx, now);
  requestAnimationFrame(frame);
}

loadProgress();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot states render full-bleed at exactly 1280x800.
  document.getElementById('stage').style.padding = '0';
  canvas.style.width = '1280px';
  canvas.style.height = '800px';
  canvas.style.borderRadius = '0';
}
if (!shot || !setupShot(shot)) beginMission(0);
attachInput(canvas);
requestAnimationFrame(frame);

// Verification hook: lets a headless check drive real actions and read state.
window.__tidebound = { state, beginMission };
