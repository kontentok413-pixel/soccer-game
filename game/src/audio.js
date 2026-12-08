// Synthesised sound for Kickoff. No audio files: every effect is a small
// WebAudio patch built on first user gesture (browsers block audio before
// one). Silent when audio is unavailable.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch { ctx = null; }
}

function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, when = 0, freq = 1200) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  kick() { tone(170, 0.09, 'square', 0.12, 0, 90); },
  pass() { tone(320, 0.07, 'sine', 0.10, 0, 240); },
  bounce() { tone(120, 0.06, 'triangle', 0.08, 0, 70); },
  tackle() { noise(0.08, 0.10, 0, 500); },
  goal() {
    tone(523, 0.14, 'square', 0.12);
    tone(659, 0.14, 'square', 0.12, 0.12);
    tone(784, 0.3, 'square', 0.14, 0.24);
    noise(1.4, 0.16, 0.05, 900); // the crowd roars
    noise(1.0, 0.10, 0.3, 1400);
  },
  whistle(long = false) {
    tone(2200, 0.18, 'square', 0.07);
    tone(2200, 0.18, 'square', 0.07, 0.22);
    if (long) tone(2200, 0.5, 'square', 0.08, 0.46);
  },
  click() { tone(600, 0.05, 'sine', 0.08); },
};

export function toggleMute() { muted = !muted; return muted; }
