import { store } from './store.js';

let ctx = null;
function ac() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') {
    try { ctx.resume().catch(() => {}); } catch {}
  }
  return ctx;
}

function tone(freq, dur, type = 'square', vol = 0.06, delay = 0, slide = 0) {
  try {
    if (store.profile?.muted) return;
    const c = ac();
    if (!c || c.state === 'closed') return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    // Graceful silent fallback when browser autoplay policy blocks WebAudio
  }
}

export function sfx(name) {
  switch (name) {
    case 'click': tone(660, 0.05); break;
    case 'correct': tone(523, 0.08); tone(784, 0.14, 'square', 0.06, 0.08); break;
    case 'wrong': tone(180, 0.22, 'sawtooth', 0.06, 0, -80); break;
    case 'coin': tone(988, 0.06); tone(1319, 0.12, 'square', 0.05, 0.06); break;
    case 'hit': tone(120, 0.12, 'sawtooth', 0.07, 0, -60); break;
    case 'turbo': tone(300, 0.3, 'sawtooth', 0.05, 0, 600); break;
    case 'build': tone(392, 0.07); tone(523, 0.07, 'square', 0.05, 0.07); tone(659, 0.1, 'square', 0.05, 0.14); break;
    case 'shoot': tone(880, 0.05, 'square', 0.03, 0, -300); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.06, i * 0.13)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, i * 0.18)); break;
    case 'tick': tone(1200, 0.03, 'square', 0.03); break;
  }
}
