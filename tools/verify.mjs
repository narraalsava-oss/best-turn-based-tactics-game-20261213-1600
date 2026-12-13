// tools/verify.mjs — headless verification + screenshot capture.
// Serves game/, drives Chromium over CDP: captures the three ?shot=
// states as 1280x800 JPEGs, then plays real input (select, move, attack
// with forecast, ability, end turn, enemy phase, win) and reports errors.
// Usage: node tools/verify.mjs [--shots-only]

import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const PORT = 18080;
const DEBUG = 19222;
const CHROME = process.env.CHROME
  || `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: 'pipe' });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${DEBUG}`, '--window-size=1280,800', 'about:blank',
], { stdio: 'pipe' });

async function waitFor(url, ms = 15000) {
  const start = Date.now();
  for (;;) {
    try { const r = await fetch(url); if (r.ok) return r; } catch { /* retry */ }
    if (Date.now() - start > ms) throw new Error(`timeout waiting for ${url}`);
    await sleep(250);
  }
}

let msgId = 0;
const pending = new Map();
const consoleErrors = [];
let ws;

function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`evaluate failed: ${JSON.stringify(res.exceptionDetails).slice(0, 500)}`);
  }
  return res.result.value;
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(1400);
}

async function screenshot(path) {
  const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
  const buf = Buffer.from(res.data, 'base64');
  writeFileSync(path, buf);
  console.log(`shot ${path} ${buf.length} bytes`);
  return buf.length;
}

async function clickGame(gx, gy) {
  const rect = await evaluate(`(() => { const r = document.getElementById('game').getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const x = rect.x + (gx / 1280) * rect.w;
  const y = rect.y + (gy / 800) * rect.h;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(350);
}

const tileXY = (tx, ty) => [24 + (tx + 0.5) * 68, 140 + (ty + 0.5) * 68];
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

try {
  await waitFor(`http://127.0.0.1:${PORT}/`);
  const list = await (await waitFor(`http://127.0.0.1:${DEBUG}/json/list`)).json();
  ws = new WebSocket(list[0].webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 400));
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(' '));
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
  });

  mkdirSync(join(repo, 'screenshots'), { recursive: true });
  const shots = [['cover', '1-cover.jpg'], ['ember', '2-emberwood.jpg'], ['boss', '3-leviathan.jpg']];
  for (const [name, file] of shots) {
    await navigate(`http://127.0.0.1:${PORT}/?shot=${name}`);
    const info = await evaluate(`(() => { const s = window.__tidebound.state;
      return { phase: s.phase, turn: s.turn, heroes: s.units.filter(u=>u.side==='hero').length,
        intents: s.intents.length, forecast: s.forecastTargetId !== null }; })()`);
    console.log(`state ${name}:`, JSON.stringify(info));
    const bytes = await screenshot(join(repo, 'screenshots', file));
    check(`screenshot ${file} <= 256KiB`, bytes <= 262144, `${bytes} bytes`);
  }
  if (process.argv.includes('--shots-only')) throw new Error('__shots_done__');

  // --- real play: fresh mission, select + move ---
  await navigate(`http://127.0.0.1:${PORT}/`);
  await clickGame(...tileXY(3, 3)); // Bulwark start
  let st = await evaluate(`(() => { const s = window.__tidebound.state;
    const u = s.units.find(u => u.id === s.selectedId);
    return { kind: u.kind, x: u.x, y: u.y, intents: s.intents.length }; })()`);
  check('select Bulwark', st.kind === 'bulwark', JSON.stringify(st));
  check('telegraphs planned at mission start', st.intents === 7, `${st.intents} intents`);
  await clickGame(...tileXY(4, 3)); // move east
  await sleep(900);
  st = await evaluate(`(() => { const s = window.__tidebound.state;
    const u = s.units.find(u => u.kind === 'bulwark');
    return { x: u.x, y: u.y, moved: u.moved, preMove: !!u.preMove }; })()`);
  check('move along path', st.x === 4 && st.y === 3 && st.moved, JSON.stringify(st));
  await clickGame(782, 740); // Undo button
  await sleep(600);
  st = await evaluate(`(() => { const u = window.__tidebound.state.units.find(u => u.kind === 'bulwark');
    return { x: u.x, y: u.y, moved: u.moved }; })()`);
  check('undo move', st.x === 3 && !st.moved, JSON.stringify(st));

  // --- forecast + attack from the cover state ---
  await navigate(`http://127.0.0.1:${PORT}/?shot=cover`);
  st = await evaluate(`(() => { const s = window.__tidebound.state;
    const t = s.units.find(u => u.id === s.forecastTargetId);
    return { target: t.kind, hp: t.hp, marked: t.marked }; })()`);
  check('cover forecast open on marked husk', st.target === 'husk' && st.marked > 0, JSON.stringify(st));
  await evaluate(`window.__tidebound.state.rng = () => 0.01`);
  await clickGame(...tileXY(4, 2)); // confirm attack
  await sleep(1600);
  st = await evaluate(`(() => { const s = window.__tidebound.state;
    const u = s.units.find(u => u.kind === 'bulwark');
    return { acted: u.acted, log: s.log.slice(-3) }; })()`);
  check('attack resolves', st.acted, JSON.stringify(st.log));

  // --- ability: Ember Flask AoE from ember state ---
  await navigate(`http://127.0.0.1:${PORT}/?shot=ember`);
  await evaluate(`window.__tidebound.state.rng = () => 0.01`);
  const before = await evaluate(`window.__tidebound.state.units.filter(u=>u.side==='enemy').reduce((a,u)=>a+u.hp,0)`);
  await clickGame(...tileXY(7, 3));
  await sleep(1400);
  const after = await evaluate(`window.__tidebound.state.units.filter(u=>u.side==='enemy').reduce((a,u)=>a+u.hp,0)`);
  check('ember flask AoE damages cluster', after < before, `enemy HP ${before} -> ${after}`);

  // --- end turn: enemy phase resolves, new telegraphs ---
  await navigate(`http://127.0.0.1:${PORT}/`);
  await clickGame(1172, 740); // END TURN
  let phase = '';
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    phase = await evaluate(`window.__tidebound.state.phase + ':' + window.__tidebound.state.turn`);
    if (phase === 'player:2') break;
  }
  check('enemy phase resolves into turn 2', phase === 'player:2', phase);
  st = await evaluate(`(() => { const s = window.__tidebound.state;
    return { intents: s.intents.length, heroesAlive: s.units.filter(u=>u.side==='hero'&&!u.dead).length }; })()`);
  check('new telegraphs after enemy phase', st.intents > 0, JSON.stringify(st));

  // --- keyboard: Tab cycles, E ends turn ---
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab' });
  await sleep(300);
  st = await evaluate(`(() => { const s = window.__tidebound.state;
    return s.units.find(u => u.id === s.selectedId).kind; })()`);
  check('Tab cycles warden', st === 'lancer', st);

  // --- win path: last foe at 1 HP in reach, deterministic hit ---
  await navigate(`http://127.0.0.1:${PORT}/?shot=cover`);
  await evaluate(`(() => { const s = window.__tidebound.state; s.rng = () => 0.01;
    for (const u of s.units) if (u.side === 'enemy' && u.id !== s.forecastTargetId) { u.dead = true; u.hp = 0; u.dissolve = 0; }
    const t = s.units.find(u => u.id === s.forecastTargetId); t.hp = 1; })()`);
  await clickGame(...tileXY(4, 2));
  await sleep(1800);
  phase = await evaluate(`window.__tidebound.state.phase`);
  check('win path reachable', phase === 'won', phase);
  await screenshot(join(repo, 'tools', 'win-check.jpg'));

  check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
} catch (err) {
  if (err.message !== '__shots_done__') {
    console.error('VERIFY ERROR', err);
    results.push({ name: 'verify run', ok: false });
  }
} finally {
  try { ws && ws.close(); } catch { /* ignore */ }
  chrome.kill();
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
