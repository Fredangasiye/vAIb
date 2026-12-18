// All sound is made in the browser with Web Audio: no files to download.
let ctx = null;
let master, amb, fx;
let muted = false;
let started = false;
let musicTimer = null;
let hootTimer = null;

function noiseBuffer(seconds, brown = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

export function initAudio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  master.connect(comp).connect(ctx.destination);
  amb = ctx.createGain();
  amb.gain.value = 0;
  amb.connect(master);
  fx = ctx.createGain();
  fx.gain.value = 0.8;
  fx.connect(master);
  return ctx;
}

export function resume() {
  if (ctx && ctx.state !== 'running') ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.12);
}
export const isMuted = () => muted;

// City bed: low traffic rumble, far-off music, the odd taxi hoot.
export function startAmbience() {
  if (!ctx || started) return;
  started = true;
  const rumble = ctx.createBufferSource();
  rumble.buffer = noiseBuffer(6, true);
  rumble.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const rg = ctx.createGain();
  rg.gain.value = 0.32;
  rumble.connect(lp).connect(rg).connect(amb);
  rumble.start();

  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer(4);
  hiss.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;
  bp.Q.value = 0.4;
  const hg = ctx.createGain();
  hg.gain.value = 0.012;
  hiss.connect(bp).connect(hg).connect(amb);
  hiss.start();

  amb.gain.setTargetAtTime(0.55, ctx.currentTime, 1.5);
  startMusic();
  scheduleHoot();
}

export function duckAmbience(down) {
  if (!ctx) return;
  amb.gain.setTargetAtTime(down ? 0.18 : 0.55, ctx.currentTime, 0.4);
}

// Distant music from somewhere down the road: soft chords and a log-drum pulse.
function startMusic() {
  const bus = ctx.createGain();
  bus.gain.value = 0.11;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) {
    pan.pan.value = -0.35;
    bus.connect(lp).connect(pan).connect(amb);
  } else bus.connect(lp).connect(amb);

  const chords = [
    [57, 60, 64, 67], // Am7
    [53, 57, 60, 64], // Fmaj7
    [48, 52, 55, 59], // Cmaj7
    [55, 59, 62, 65], // G7
  ];
  const bpm = 112;
  const beat = 60 / bpm;
  let bar = 0;
  let next = ctx.currentTime + 0.2;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const tick = () => {
    while (next < ctx.currentTime + 1.2) {
      const ch = chords[bar % chords.length];
      ch.forEach((n, i) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = mtof(n);
        o.detune.value = (i - 1.5) * 4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, next);
        g.gain.linearRampToValueAtTime(0.16, next + 0.6);
        g.gain.linearRampToValueAtTime(0.0, next + beat * 4);
        o.connect(g).connect(bus);
        o.start(next);
        o.stop(next + beat * 4 + 0.1);
      });
      // log drum: a sine with a fast pitch drop, on an off-beat pattern
      [0, 1.5, 2.5, 3.25].forEach((b) => {
        const t = next + b * beat;
        const o = ctx.createOscillator();
        o.type = 'sine';
        const root = mtof(ch[0] - 24);
        o.frequency.setValueAtTime(root * 2.2, t);
        o.frequency.exponentialRampToValueAtTime(root, t + 0.09);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.9, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        o.connect(g).connect(bus);
        o.start(t);
        o.stop(t + 0.5);
      });
      // shaker
      for (let s = 0; s < 8; s++) {
        const t = next + s * beat * 0.5;
        const n = ctx.createBufferSource();
        n.buffer = shortNoise();
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 6000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(s % 2 ? 0.05 : 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        n.connect(f).connect(g).connect(bus);
        n.start(t);
      }
      next += beat * 4;
      bar++;
    }
  };
  tick();
  musicTimer = setInterval(tick, 400);
}

let _short = null;
function shortNoise() {
  if (!_short) _short = noiseBuffer(0.2);
  return _short;
}

function scheduleHoot() {
  hootTimer = setTimeout(() => {
    hoot(Math.random() * 1.6 - 0.8, 0.05 + Math.random() * 0.05);
    scheduleHoot();
  }, 7000 + Math.random() * 11000);
}

export function hoot(panV = 0, vol = 0.08) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2200;
  let out = g;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = panV;
    g.connect(p);
    out = p;
  }
  out.connect(amb);
  const toots = Math.random() < 0.5 ? [0, 0.22] : [0];
  toots.forEach((off) => {
    [370, 466].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0, t + off);
      og.gain.linearRampToValueAtTime(vol, t + off + 0.02);
      og.gain.setValueAtTime(vol, t + off + 0.14);
      og.gain.linearRampToValueAtTime(0, t + off + 0.18);
      o.connect(lp).connect(og).connect(g);
      o.start(t + off);
      o.stop(t + off + 0.2);
    });
  });
}

export function tick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.04);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(fx);
  o.start(t);
  o.stop(t + 0.08);
}

export function whoosh(reverse = false, dur = 0.9) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(dur + 0.1);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(reverse ? 2600 : 300, t);
  f.frequency.exponentialRampToValueAtTime(reverse ? 300 : 2600, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(fx);
  n.start(t);
}

export function clap() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(0.3);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  n.connect(f).connect(g).connect(fx);
  n.start(t);
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.1);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.6, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(og).connect(fx);
  o.start(t);
  o.stop(t + 0.16);
}

export function flip() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  n.buffer = shortNoise();
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 3200;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  n.connect(f).connect(g).connect(fx);
  n.start(t);
}

// A cartoon moo: a buzzy tone sliding down through a vowel filter.
export function moo() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const d = 1.3;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(118, t);
  o.frequency.linearRampToValueAtTime(132, t + 0.25);
  o.frequency.linearRampToValueAtTime(96, t + d);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.5;
  const vg = ctx.createGain();
  vg.gain.value = 2.5;
  vib.connect(vg).connect(o.frequency);
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.Q.value = 3;
  f1.frequency.setValueAtTime(380, t);
  f1.frequency.linearRampToValueAtTime(720, t + 0.35);
  f1.frequency.linearRampToValueAtTime(520, t + d);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9, t + 0.12);
  g.gain.setValueAtTime(0.9, t + d - 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(f1).connect(lp).connect(g).connect(fx);
  o.start(t);
  vib.start(t);
  o.stop(t + d + 0.05);
  vib.stop(t + d + 0.05);
}

// A soft chime for the reveal.
export function chime() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [72, 76, 79, 84].forEach((m, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    const g = ctx.createGain();
    const s = t + i * 0.12;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.12, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 2.2);
    o.connect(g).connect(fx);
    o.start(s);
    o.stop(s + 2.3);
  });
}

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else ctx.resume();
});
