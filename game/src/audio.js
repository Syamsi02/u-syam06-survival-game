// Emberfall — tiny synthesized sounds, no audio files. Silent until the first gesture.
let ctx = null;
let muted = false;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function setMuted(m) {
  muted = m;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never stops the game.
  }
}

export const sfx = {
  chop() {
    tone(180, 0.09, 'square', 0.12, 90);
  },
  mine() {
    tone(320, 0.07, 'square', 0.1, 140);
  },
  pickup() {
    tone(660, 0.12, 'sine', 0.12, 990);
  },
  eat() {
    tone(420, 0.1, 'sine', 0.1, 640);
  },
  hurt() {
    tone(140, 0.22, 'sawtooth', 0.16, 60);
  },
  wolfDown() {
    tone(220, 0.3, 'triangle', 0.14, 55);
  },
  build() {
    tone(300, 0.1, 'triangle', 0.12, 520);
    setTimeout(() => tone(520, 0.14, 'triangle', 0.1, 760), 90);
  },
  fire() {
    tone(90, 0.4, 'sine', 0.1, 50);
  },
  howl() {
    tone(480, 0.9, 'sine', 0.06, 240);
  },
  dawn() {
    tone(523, 0.18, 'sine', 0.1);
    setTimeout(() => tone(659, 0.2, 'sine', 0.1), 140);
    setTimeout(() => tone(784, 0.28, 'sine', 0.1), 300);
  },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 150));
  },
  gameover() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.11), i * 220));
  },
};
