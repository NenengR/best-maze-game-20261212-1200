// Synthesized sound only: every effect is an oscillator envelope, so the
// game ships no audio files and makes no network requests.
let ctx = null;
let master = null;
let muted = false;
let ambientTimer = null;

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

function tone(freq, dur, type, vol, when, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function startAmbient() {
  // A slow two-note tide pad under the action, quiet enough to ignore.
  const notes = [196, 246.9, 293.7, 246.9];
  let i = 0;
  const play = () => {
    tone(notes[i % notes.length], 2.6, 'triangle', 0.035, 0);
    tone(notes[i % notes.length] * 2, 2.6, 'sine', 0.012, 0.1);
    i++;
  };
  play();
  ambientTimer = window.setInterval(play, 2400);
}

export const sfx = {
  step(pool) {
    tone(pool ? 300 : 520, 0.07, 'sine', 0.05, 0, pool ? 180 : 380);
  },
  bump() {
    tone(140, 0.09, 'square', 0.05, 0, 90);
  },
  key() {
    tone(880, 0.16, 'triangle', 0.22, 0);
    tone(1318.5, 0.24, 'triangle', 0.2, 0.09);
  },
  chart() {
    tone(659.3, 0.14, 'sine', 0.2, 0);
    tone(987.8, 0.2, 'sine', 0.18, 0.08);
    tone(1318.5, 0.3, 'sine', 0.16, 0.16);
  },
  bell() {
    tone(1046.5, 0.7, 'sine', 0.24, 0);
    tone(1568, 0.5, 'sine', 0.1, 0.02);
    tone(2093, 0.35, 'sine', 0.05, 0.04);
  },
  crab() {
    tone(392, 0.18, 'sawtooth', 0.14, 0, 196);
    tone(311, 0.26, 'sawtooth', 0.12, 0.1, 155);
  },
  compass() {
    tone(1174.7, 0.2, 'sine', 0.16, 0, 1568);
  },
  chalk() {
    tone(740, 0.06, 'triangle', 0.08, 0, 620);
  },
  locked() {
    tone(220, 0.14, 'square', 0.1, 0);
    tone(220, 0.14, 'square', 0.1, 0.17);
  },
  unlock() {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
      tone(f, 0.3, 'triangle', 0.2, i * 0.1));
  },
  win() {
    [523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) =>
      tone(f, 0.55, 'triangle', 0.22, i * 0.13));
    tone(261.6, 1.4, 'sine', 0.14, 0.2);
  },
  depthDone() {
    [440, 554.4, 659.3, 880].forEach((f, i) =>
      tone(f, 0.4, 'triangle', 0.2, i * 0.11));
  },
};
