// audio-synth.js — tiny WebAudio synth; no audio files, muted until the
// player first interacts (browser autoplay rules).

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(ctx.destination);
  src.start(t0);
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'select': tone(660, 0.07, 'triangle', 0.06); break;
    case 'move': tone(320, 0.09, 'triangle', 0.05, 420); break;
    case 'swing': noise(0.12, 0.06); tone(900, 0.1, 'sawtooth', 0.02, 300); break;
    case 'shoot': noise(0.08, 0.05); tone(1200, 0.08, 'triangle', 0.04, 500); break;
    case 'lob': tone(400, 0.25, 'sine', 0.06, 800); break;
    case 'hit': noise(0.14, 0.14); tone(140, 0.16, 'square', 0.08, 70); break;
    case 'crit': noise(0.2, 0.18); tone(880, 0.22, 'square', 0.08, 220); break;
    case 'miss': tone(500, 0.14, 'sine', 0.05, 240); break;
    case 'heal': tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.1); break;
    case 'fire': noise(0.4, 0.12); tone(180, 0.35, 'sawtooth', 0.04, 90); break;
    case 'splash': noise(0.35, 0.14); tone(300, 0.3, 'sine', 0.06, 120); break;
    case 'thud': tone(90, 0.2, 'square', 0.12, 50); noise(0.1, 0.1); break;
    case 'death': tone(220, 0.4, 'triangle', 0.1, 55); break;
    case 'turn': tone(440, 0.14, 'triangle', 0.07); tone(587, 0.18, 'triangle', 0.07, null, 0.12); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, null, i * 0.14)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.16)); break;
    default: break;
  }
}
