// Chill lo-fi loop generated live with Web Audio: no audio files, no copyright.
// Soft Rhodes-like chords, a mellow bassline, a lazy swung beat and vinyl crackle.

const BPM = 74;
const BEAT = 60 / BPM;
const STEP = BEAT / 2;                 // eighth notes
const SWING = 0.12;                    // lazy feel
const PREF = 'owly-music';
const POS = 'owly-music-bar';

// Fmaj9 → Em7 → Dm9 → Cmaj7 (midi notes)
const CHORDS = [
  { bass: 41, notes: [57, 60, 64, 67, 69] },
  { bass: 40, notes: [55, 59, 62, 64, 67] },
  { bass: 38, notes: [53, 57, 60, 64, 65] },
  { bass: 36, notes: [52, 55, 59, 62, 64] }
];
const MELODY = [72, null, 69, null, 67, 69, null, null, 64, null, 67, null, null, 65, 64, null];
const hz = m => 440 * 2 ** ((m - 69) / 12);

let ctx, master, lowpass, noiseBuf, timer, nextTime = 0, step = 0, bar = 0, playing = false, crackleNode;
const listeners = new Set();

export function isOn() {
  try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; }
}
export function isPlaying() { return playing; }
export function onChange(fn) { listeners.add(fn); }
const emit = () => listeners.forEach(fn => fn(playing));

function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 3;
  lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass'; lowpass.frequency.value = 2600; lowpass.Q.value = 0.4;
  master = ctx.createGain();
  master.gain.value = 0;
  lowpass.connect(comp).connect(master).connect(ctx.destination);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  try { bar = +sessionStorage.getItem(POS) || 0; } catch {}
}

function voice(freq, t, dur, { type = 'triangle', gain = 0.05, attack = 0.02, release = 0.6, detune = 0, cutoff = 1800 } = {}) {
  const o = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.setTargetAtTime(0.0001, t + dur, release / 4);
  o.connect(f).connect(g).connect(lowpass);
  o.start(t); o.stop(t + dur + release + 0.1);
}
function keys(m, t, dur, gain) {
  // Rhodes-ish: sine body + soft bell overtone + slight chorus
  voice(hz(m), t, dur, { type: 'sine', gain, attack: 0.008, release: 1.2 });
  voice(hz(m), t, dur, { type: 'triangle', gain: gain * 0.35, attack: 0.01, release: 1, detune: 7, cutoff: 1400 });
  voice(hz(m) * 2, t, 0.12, { type: 'sine', gain: gain * 0.18, attack: 0.004, release: 0.3 });
}
function noise(t, dur, { gain = 0.05, type = 'highpass', freq = 7000, q = 0.7 } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(lowpass);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  g.gain.setValueAtTime(0.42, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  o.connect(g).connect(lowpass); o.start(t); o.stop(t + 0.45);
}
function crackle() {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0.012;
  s.connect(f).connect(g).connect(lowpass);
  s.start();
  crackleNode = s;
}

function schedule(i, t) {
  const c = CHORDS[bar % CHORDS.length];
  const inBar = i % 8;
  const swung = t + (i % 2 ? STEP * SWING : 0);

  if (inBar === 0) {
    // chord: soft strum
    c.notes.forEach((m, k) => keys(m, t + k * 0.018, BEAT * 3.6, 0.032));
    voice(hz(c.bass), t, BEAT * 1.6, { type: 'sine', gain: 0.16, attack: 0.02, release: 0.5, cutoff: 600 });
  }
  if (inBar === 5) voice(hz(c.bass + 7), swung, BEAT * 0.8, { type: 'sine', gain: 0.1, attack: 0.02, release: 0.3, cutoff: 600 });
  if (inBar === 6) voice(hz(c.bass), t, BEAT * 0.9, { type: 'sine', gain: 0.12, attack: 0.02, release: 0.3, cutoff: 600 });

  // melody every other bar, sparse and soft
  const mel = MELODY[(bar % 2) * 8 + inBar];
  if (bar % 4 >= 2 && mel && Math.random() < 0.8) keys(mel, swung, BEAT * 0.9, 0.022);

  // beat
  if (inBar === 0 || inBar === 5) kick(inBar === 5 ? swung : t);
  if (inBar === 2 || inBar === 6) noise(t, 0.22, { gain: 0.07, type: 'bandpass', freq: 1800, q: 0.9 });
  noise(swung, 0.05, { gain: inBar % 2 ? 0.018 : 0.028, freq: 8000 });
  if (Math.random() < 0.06) noise(t + Math.random() * STEP, 0.02, { gain: 0.05, type: 'highpass', freq: 3000 }); // vinyl pop

  if (inBar === 7) { bar++; try { sessionStorage.setItem(POS, bar % 64); } catch {} }
}
function tick() {
  while (nextTime < ctx.currentTime + 0.15) {
    schedule(step, nextTime);
    nextTime += STEP;
    step++;
  }
}

export async function play() {
  if (!ctx) setup();
  if (ctx.state === 'suspended') await ctx.resume();
  if (playing) return;
  playing = true;
  step = 0;
  nextTime = ctx.currentTime + 0.08;
  if (!crackleNode) crackle();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0.34, ctx.currentTime, 0.8);
  timer = setInterval(tick, 25);
  emit();
}
export function stop() {
  if (!ctx || !playing) return;
  playing = false;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  clearInterval(timer);
  emit();
}
export function toggle() {
  if (playing) { stop(); try { localStorage.setItem(PREF, 'off'); } catch {} }
  else { try { localStorage.setItem(PREF, 'on'); } catch {} play(); }
}
// fade out before leaving the page so it never cuts harshly
export function fadeOut(ms = 250) {
  if (ctx && playing) master.gain.setTargetAtTime(0, ctx.currentTime, ms / 3000);
}

// Browsers only allow sound after a user gesture: start on the first one if music is on.
export function armAutoplay() {
  if (!isOn()) return;
  // returning visitors: some browsers allow sound straight away
  try { if (!ctx) setup(); if (ctx.state === 'running') { play(); return; } } catch { return; }
  const start = e => {
    if (e.target.closest && e.target.closest('[data-sound]')) return; // the button handles itself
    if (isOn()) play();
    off();
  };
  const evs = ['pointerdown', 'keydown', 'touchstart'];
  const off = () => evs.forEach(ev => removeEventListener(ev, start, true));
  evs.forEach(ev => addEventListener(ev, start, { capture: true, passive: true }));
}
