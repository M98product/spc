// Chill lo-fi loop played live with Web Audio (no audio files, no copyright):
// FM electric piano, warm sub bass, brushed drums, room reverb, cassette wobble and vinyl hiss.
// To use a real track instead, set musicUrl in config.js (an mp3 you own the rights to).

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

let ctx, master, lowpass, noiseBuf, timer, nextTime = 0, step = 0, bar = 0, playing = false, crackleNode, reverb, wobble, track;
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

  // room reverb (generated impulse response) as a send
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.32;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200;
  reverb = ctx.createGain();
  reverb.connect(tone).connect(conv).connect(wet).connect(comp);

  // cassette wobble: one slow LFO bends every pitched voice a few cents
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.55;
  wobble = ctx.createGain(); wobble.gain.value = 7;
  lfo.connect(wobble); lfo.start();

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
  wobble.connect(o.detune);
  o.start(t); o.stop(t + dur + release + 0.1);
}
// FM electric piano: a sine carrier modulated by a sine whose depth decays (the "tine" bark)
function keys(m, t, dur, gain) {
  const f = hz(m);
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), modGain = ctx.createGain();
  const amp = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  car.frequency.value = f; mod.frequency.value = f; // 1:1 ratio
  modGain.gain.setValueAtTime(f * 2.2, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.25, t + 0.5);
  mod.connect(modGain).connect(car.frequency);
  wobble.connect(car.detune);
  const vel = gain * (0.85 + Math.random() * 0.3);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(vel, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(vel * 0.45, t + 0.4);
  amp.gain.setTargetAtTime(0.0001, t + dur, 0.35);
  let out = car.connect(amp);
  if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.5; out = amp.connect(pan); }
  out.connect(lowpass); out.connect(reverb);
  car.start(t); mod.start(t);
  car.stop(t + dur + 1.6); mod.stop(t + dur + 1.6);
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
  if (dur > 0.1) g.connect(reverb);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  g.gain.setValueAtTime(0.32, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  o.connect(g).connect(lowpass); o.start(t); o.stop(t + 0.45);
}
function crackle() {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.5;
  const g = ctx.createGain(); g.gain.value = 0.007;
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
    c.notes.forEach((m, k) => keys(m, t + k * (0.012 + Math.random() * 0.012), BEAT * 3.6, 0.05));
    voice(hz(c.bass), t, BEAT * 1.6, { type: 'sine', gain: 0.16, attack: 0.02, release: 0.5, cutoff: 600 });
  }
  if (inBar === 5) voice(hz(c.bass + 7), swung, BEAT * 0.8, { type: 'sine', gain: 0.1, attack: 0.02, release: 0.3, cutoff: 600 });
  if (inBar === 6) voice(hz(c.bass), t, BEAT * 0.9, { type: 'sine', gain: 0.12, attack: 0.02, release: 0.3, cutoff: 600 });

  // melody every other bar, sparse and soft
  const mel = MELODY[(bar % 2) * 8 + inBar];
  if (bar % 4 >= 2 && mel && Math.random() < 0.75) keys(mel + 12, swung + Math.random() * 0.02, BEAT * 0.8, 0.03);

  // beat
  if (inBar === 0 || inBar === 5) kick(inBar === 5 ? swung : t);
  if (inBar === 2 || inBar === 6) { noise(t + 0.012, 0.28, { gain: 0.045, type: 'bandpass', freq: 2200, q: 0.6 }); voice(190, t + 0.01, 0.05, { type: 'sine', gain: 0.05, attack: 0.002, release: 0.08, cutoff: 900 }); }
  noise(swung, 0.04, { gain: (inBar % 2 ? 0.010 : 0.016) * (0.7 + Math.random() * 0.6), freq: 9000 });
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

function trackUrl() { return (window.OWLY_CONFIG || {}).musicUrl || ''; }
export async function play() {
  const url = trackUrl();
  if (url) {
    if (!track) { track = new Audio(url); track.loop = true; track.volume = 0; track.preload = 'auto'; }
    try { await track.play(); } catch { return; }
    playing = true;
    const up = setInterval(() => { track.volume = Math.min(0.55, track.volume + 0.04); if (track.volume >= 0.55) clearInterval(up); }, 60);
    emit();
    return;
  }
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
  if (track && playing) { track.pause(); playing = false; emit(); return; }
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
  if (track && playing) { try { sessionStorage.setItem('owly-track-t', track.currentTime); } catch {} track.volume = 0; return; }
  if (ctx && playing) master.gain.setTargetAtTime(0, ctx.currentTime, ms / 3000);
}

// Browsers only allow sound after a user gesture: start on the first one if music is on.
export function armAutoplay() {
  if (!isOn()) return;
  // returning visitors: some browsers allow sound straight away
  if (!trackUrl()) { try { if (!ctx) setup(); if (ctx.state === 'running') { play(); return; } } catch { return; } }
  else { // resume the real track where the previous page left it
    track = new Audio(trackUrl()); track.loop = true; track.volume = 0;
    try { track.currentTime = +sessionStorage.getItem('owly-track-t') || 0; } catch {}
    track.play().then(() => { playing = true; track.volume = 0.55; emit(); }).catch(() => {});
  }
  const start = e => {
    if (e.target.closest && e.target.closest('[data-sound]')) return; // the button handles itself
    if (isOn()) play();
    off();
  };
  const evs = ['pointerdown', 'keydown', 'touchstart'];
  const off = () => evs.forEach(ev => removeEventListener(ev, start, true));
  evs.forEach(ev => addEventListener(ev, start, { capture: true, passive: true }));
}

// Soft tactile click for buttons (like a real switch), follows the sound setting.
let lastTick = 0;
export function uiTick(kind = 'tap') {
  if (!isOn()) return;
  const now = performance.now();
  if (now - lastTick < 40) return;
  lastTick = now;
  try {
    if (!ctx) setup();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + 0.005;
    const out = ctx.createGain();
    out.gain.value = kind === 'soft' ? 0.5 : 1;
    out.connect(ctx.destination);
    // body: a short pitched knock
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(kind === 'copy' ? 1320 : 920, t);
    o.frequency.exponentialRampToValueAtTime(kind === 'copy' ? 1760 : 520, t + 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.08);
    // transient: a tiny filtered noise click
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 1.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.05, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    s.connect(f).connect(ng).connect(out); s.start(t, Math.random()); s.stop(t + 0.03);
  } catch { /* sound is optional */ }
}
