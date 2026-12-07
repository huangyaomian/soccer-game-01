// audio.js — every sound is synthesised with WebAudio: no audio files,
// no network. A kick thump, a referee whistle, a crowd roar built from
// filtered noise, and a little goal jingle.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, when = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0);
}

export function playKick(power = 0.5) {
  ensureAudio();
  tone(150 + power * 60, 0.09, 'sine', 0.5 + power * 0.4, 0, 55);
  noiseBurst(0.06, 0.25, 900);
}

export function playPass() {
  ensureAudio();
  tone(220, 0.07, 'triangle', 0.3, 0, 140);
}

export function playWhistle(blasts = 1) {
  ensureAudio();
  for (let i = 0; i < blasts; i += 1) {
    tone(2350, 0.22, 'square', 0.12, i * 0.3);
    tone(2480, 0.22, 'square', 0.1, i * 0.3);
  }
}

export function playCheer() {
  ensureAudio();
  noiseBurst(1.8, 0.5, 1100);
  noiseBurst(1.2, 0.35, 700, 0.15);
  noiseBurst(0.9, 0.25, 1600, 0.3);
}

export function playGoalJingle() {
  ensureAudio();
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.35, i * 0.11));
  tone(1319, 0.4, 'triangle', 0.3, 0.48);
  playCheer();
}

export function playSave() {
  ensureAudio();
  tone(180, 0.12, 'sine', 0.4, 0, 90);
  noiseBurst(0.25, 0.3, 500);
}
