// All sound is made in the browser with Web Audio: wind, footsteps on stone,
// a soft choir that grows as you climb. No files to download.
let ctx = null;
let master, windBus, padBus, fx, rev, musicBus;
let musicOn = false;
let musicLP, musicBass, musicHall, musicHallG;
let muted = false;
let started = false;
const W = {};
const pad = {};

function noiseBuffer(seconds, kind = 'white') {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      } else if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
  }
  return buf;
}

// A simple hall made from decaying noise, for the choir and the chimes.
function makeReverb(seconds = 4.5) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const c = ctx.createConvolver();
  c.buffer = buf;
  return c;
}

export function initAudio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  rev = makeReverb();
  const revG = ctx.createGain();
  revG.gain.value = 0.55;
  rev.connect(revG).connect(master);
  windBus = ctx.createGain();
  windBus.gain.value = 0;
  windBus.connect(master);
  padBus = ctx.createGain();
  padBus.gain.value = 0;
  padBus.connect(master);
  padBus.connect(rev);
  fx = ctx.createGain();
  fx.gain.value = 0.8;
  fx.connect(master);
  // the song runs through a closed-down filter that opens as you climb,
  // with the low end swelling and a big hall round it: muffled at the foot, monumental at the top
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicLP = ctx.createBiquadFilter();
  musicLP.type = 'lowpass';
  musicLP.frequency.value = 420;
  musicLP.Q.value = 0.8;
  musicBass = ctx.createBiquadFilter();
  musicBass.type = 'lowshelf';
  musicBass.frequency.value = 140;
  musicBass.gain.value = 2;
  musicHall = makeReverb(6.5);
  musicHallG = ctx.createGain();
  musicHallG.gain.value = 0.2;
  musicBus.connect(musicLP).connect(musicBass).connect(master);
  musicBass.connect(musicHall).connect(musicHallG).connect(master);
  return ctx;
}

export function resume() {
  if (ctx && ctx.state !== 'running') ctx.resume();
}
export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.15);
}
export const isMuted = () => muted;

export function start() {
  if (!ctx || started) return;
  started = true;
  // wind: layers of noise, each through a moving band filter, panned apart
  const layer = (type, freq, q, pan, gain) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(8, type);
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; src.connect(bp).connect(g).connect(p).connect(windBus); }
    else src.connect(bp).connect(g).connect(windBus);
    src.start();
    return { bp, g, p, base: freq, gain };
  };
  W.low = layer('brown', 260, 0.7, 0, 0.9);
  W.a = layer('pink', 520, 1.6, -0.6, 0.35);
  W.b = layer('pink', 880, 2.2, 0.6, 0.22);
  W.whistle = layer('white', 1900, 14, 0.2, 0.05);
  windBus.gain.setTargetAtTime(0.5, ctx.currentTime, 2.5);

  // choir pad: soft detuned voices on slow chords
  const voices = [];
  for (let i = 0; i < 4; i++) {
    const g = ctx.createGain();
    g.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    lp.connect(g).connect(padBus);
    const oscs = [-6, 0, 7].map((det) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.detune.value = det;
      o.connect(lp);
      o.start();
      return o;
    });
    voices.push({ g, oscs });
  }
  pad.voices = voices;
  const chords = [
    [50, 57, 62, 66], // D
    [47, 54, 59, 62], // Bm
    [43, 50, 55, 59], // G
    [45, 52, 57, 61], // A
  ];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let k = 0;
  const step = () => {
    const ch = chords[k % chords.length];
    const now = ctx.currentTime;
    voices.forEach((v, i) => {
      v.oscs.forEach((o) => o.frequency.setTargetAtTime(mtof(ch[i] + (i === 0 ? 0 : 12)), now, 1.2));
      v.g.gain.setTargetAtTime(i === 0 ? 0.05 : 0.03, now, 1.5);
    });
    k++;
  };
  step();
  pad.timer = setInterval(step, 7000);
}

// The music: starts faint at the bottom and swells to full at the top.
// If the file can't be played, the choir pad made here takes its place.
export function music(url) {
  if (!ctx || !url) return;
  const el = new Audio();
  el.src = url;
  el.loop = true;
  el.preload = 'auto';
  el.playsInline = true;
  el.setAttribute('playsinline', '');
  try {
    const src = ctx.createMediaElementSource(el);
    src.connect(musicBus);
    const send = ctx.createGain();
    send.gain.value = 0.18;
    src.connect(send).connect(rev);
  } catch { return; }
  el.addEventListener('playing', () => { musicOn = true; });
  el.addEventListener('error', () => { musicOn = false; });
  const p = el.play();
  if (p && p.catch) p.catch(() => { musicOn = false; });
}

// Each frame: how windy, how far up the climb (0 to 1), and whether you're at the top.
export function update(t, { wind = 0.5, height = 0, top = false }) {
  if (!ctx || !started) return;
  const now = ctx.currentTime;
  const gust = 0.55 + 0.45 * Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1.3) + 0.15 * Math.sin(t * 1.7);
  const w = Math.max(0, wind * gust);
  W.low.g.gain.setTargetAtTime(W.low.gain * (0.5 + w * 0.8), now, 0.3);
  W.a.g.gain.setTargetAtTime(W.a.gain * w, now, 0.3);
  W.b.g.gain.setTargetAtTime(W.b.gain * w * w, now, 0.3);
  W.whistle.g.gain.setTargetAtTime(W.whistle.gain * Math.max(0, w - 0.6) * 2.5, now, 0.4);
  W.a.bp.frequency.setTargetAtTime(W.a.base * (0.8 + w * 0.6), now, 0.4);
  W.b.bp.frequency.setTargetAtTime(W.b.base * (0.8 + w * 0.7), now, 0.4);
  W.whistle.bp.frequency.setTargetAtTime(1600 + Math.sin(t * 0.4) * 300 + w * 400, now, 0.5);
  if (W.a.p) W.a.p.pan.setTargetAtTime(Math.sin(t * 0.13) * 0.7, now, 0.5);
  if (W.b.p) W.b.p.pan.setTargetAtTime(-Math.sin(t * 0.17) * 0.7, now, 0.5);
  const hk = top ? 1 : Math.min(1, height);
  const swell = top ? 1 : 0.06 + 0.84 * Math.pow(hk, 1.6);
  musicBus.gain.setTargetAtTime(musicOn ? swell : 0, now, top ? 1.2 : 0.8);
  // filter opens from a muffled 420 Hz to the full song; bass and hall grow with it
  musicLP.frequency.setTargetAtTime(420 * Math.pow(18000 / 420, Math.pow(hk, 1.3)), now, top ? 1.5 : 0.6);
  musicBass.gain.setTargetAtTime(2 + hk * 7, now, 1);
  musicHallG.gain.setTargetAtTime(0.2 + hk * 0.45, now, 1);
  // the made choir sits under the music, or stands in for it
  padBus.gain.setTargetAtTime(musicOn ? 0.12 + swell * 0.25 : 0.1 + swell * 1.3, now, 1.2);
  // wind drops away a little at the very top so the music fills the sky
  windBus.gain.setTargetAtTime(top ? 0.28 : 0.5, now, 1.5);
  return gust;
}

// One step on stone: a soft scuff and a low knock.
export function footstep(vol = 0.5) {
  if (!ctx || !started) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  if (!footstep.buf) footstep.buf = noiseBuffer(0.3, 'pink');
  src.buffer = footstep.buf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900 + Math.random() * 500;
  bp.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(vol * 0.45, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  src.connect(bp).connect(g).connect(fx);
  src.start(now, Math.random() * 0.05);
  src.stop(now + 0.25);
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(95 + Math.random() * 20, now);
  o.frequency.exponentialRampToValueAtTime(48, now + 0.09);
  const og = ctx.createGain();
  og.gain.setValueAtTime(vol * 0.35, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  o.connect(og).connect(fx);
  o.start(now);
  o.stop(now + 0.14);
}

// A bright bell when you find something.
export function chime(root = 76) {
  if (!ctx || !started) return;
  const now = ctx.currentTime;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  [0, 7, 12, 16].forEach((iv, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(root + iv);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = mtof(root + iv) * 2.76;
    const g = ctx.createGain();
    const t0 = now + i * 0.09;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.07, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.8);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(fx);
    g.connect(rev);
    o.start(t0); o2.start(t0);
    o.stop(t0 + 3); o2.stop(t0 + 3);
  });
}

// A rush of air: opening a find, or the clouds parting at the top.
export function whoosh(dur = 1.4, vol = 0.35, up = true) {
  if (!ctx || !started) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.2, 'pink');
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(up ? 250 : 1800, now);
  bp.frequency.exponentialRampToValueAtTime(up ? 1800 : 250, now + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(vol, now + dur * 0.45);
  g.gain.linearRampToValueAtTime(0, now + dur);
  src.connect(bp).connect(g).connect(fx);
  g.connect(rev);
  src.start(now);
  src.stop(now + dur + 0.2);
}

// The top: a rush of air, a bell, and the choir swells.
export function arrive() {
  if (!ctx || !started) return;
  whoosh(3.2, 0.45, true);
  chime(74);
}

// Thunder: a crack, then a long low roll, arriving a moment after the flash.
export function thunder(delay = 0.6, vol = 0.5) {
  if (!ctx || !started) return;
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4, 'brown');
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, now);
  lp.frequency.exponentialRampToValueAtTime(120, now + 3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.06);
  g.gain.exponentialRampToValueAtTime(vol * 0.5, now + 0.8);
  g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
  src.connect(lp).connect(g).connect(fx);
  g.connect(rev);
  src.start(now);
  src.stop(now + 3.8);
}

// The room before the climb: a low electric hum with a slow shimmer on top.
// While it plays, the wind, the choir and the song are held silent.
const H = {};
export function hubSound(on) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (!H.bus) {
    H.bus = ctx.createGain();
    H.bus.gain.value = 0;
    H.bus.connect(master);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    lp.Q.value = 3;
    lp.connect(H.bus);
    [[55, 'sine', 0.5], [110.4, 'sine', 0.22], [55.2, 'sawtooth', 0.12], [164.8, 'triangle', 0.05]].forEach(([f, type, g]) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = g;
      o.connect(og).connect(lp);
      o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 160;
    lfo.connect(lg).connect(lp.frequency); lfo.start();
    // airy shimmer
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(6, 'white'); n.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 5200; hp.Q.value = 6;
    const ng = ctx.createGain(); ng.gain.value = 0.03;
    n.connect(hp).connect(ng).connect(H.bus); ng.connect(rev); n.start();
  }
  H.bus.gain.setTargetAtTime(on ? 0.32 : 0, now, on ? 1.0 : 0.35);
  if (on) {
    windBus.gain.setTargetAtTime(0, now, 0.4);
    padBus.gain.setTargetAtTime(0, now, 0.4);
    musicBus.gain.setTargetAtTime(0, now, 0.4);
  }
}
// a short glassy blip, for turning and choosing in the room
export function blip(freq = 880, vol = 0.12, len = 0.18) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(freq * 1.5, now + len * 0.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  o.connect(g).connect(fx);
  g.connect(rev);
  o.start(now); o.stop(now + len + 0.05);
}

// Turning the panels: a low mechanical thud with a dry electronic click on top
// and a short servo whir, like a heavy machine locking into place.
export function tick(vol = 1, deep = false) {
  if (!ctx) return;
  const now = ctx.currentTime;
  // sub thud
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(deep ? 80 : 110, now);
  o.frequency.exponentialRampToValueAtTime(deep ? 30 : 42, now + (deep ? 0.35 : 0.18));
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, now);
  og.gain.linearRampToValueAtTime(0.55 * vol, now + 0.006);
  og.gain.exponentialRampToValueAtTime(0.0001, now + (deep ? 0.7 : 0.38));
  o.connect(og).connect(fx);
  o.start(now); o.stop(now + 0.8);
  // dry click
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(0.08, 'white');
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = deep ? 1800 : 2600; bp.Q.value = 1.6;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.22 * vol, now);
  ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
  n.connect(bp).connect(ng).connect(fx);
  n.start(now); n.stop(now + 0.08);
  // servo whir: a low buzz through a filter that opens and closes
  const s = ctx.createOscillator();
  s.type = 'sawtooth';
  s.frequency.setValueAtTime(deep ? 46 : 58, now);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.Q.value = 6;
  lp.frequency.setValueAtTime(180, now);
  lp.frequency.exponentialRampToValueAtTime(deep ? 1400 : 950, now + 0.07);
  lp.frequency.exponentialRampToValueAtTime(160, now + (deep ? 0.5 : 0.26));
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0, now);
  sg.gain.linearRampToValueAtTime(0.07 * vol, now + 0.02);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + (deep ? 0.55 : 0.3));
  s.connect(lp).connect(sg).connect(fx);
  sg.connect(rev);
  s.start(now); s.stop(now + 0.6);
  if (deep) {
    // a second, softer lock a beat later
    setTimeout(() => {
      const t = ctx.currentTime;
      const c = ctx.createBufferSource(); c.buffer = noiseBuffer(0.06, 'white');
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 2;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.12 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      c.connect(f).connect(g).connect(fx); c.start(t); c.stop(t + 0.06);
    }, 110);
  }
}

// Rain on stone: a soft hiss with a patter in it.
const RN = {};
export function rain(level) {
  if (!ctx) return;
  if (!RN.g) {
    RN.g = ctx.createGain(); RN.g.gain.value = 0; RN.g.connect(master);
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(6, 'pink'); n.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    n.connect(hp).connect(lp).connect(RN.g); n.start();
    const p = ctx.createBufferSource(); p.buffer = noiseBuffer(4, 'white'); p.loop = true; p.playbackRate.value = 0.6;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 3;
    const pg = ctx.createGain(); pg.gain.value = 0.4;
    p.connect(bp).connect(pg).connect(RN.g); p.start();
  }
  RN.g.gain.setTargetAtTime(Math.max(0, level) * 0.22, ctx.currentTime, 0.6);
}
// The scrolling site: the song comes up as you ride down past the relics (0 to 1), and rests on the page.
export function vault(k) {
  if (!ctx || !started) return;
  const now = ctx.currentTime;
  windBus.gain.setTargetAtTime(0, now, 0.4);
  padBus.gain.setTargetAtTime(0, now, 0.4);
  musicBus.gain.setTargetAtTime(musicOn ? k * 0.5 : 0, now, 0.9);
  musicLP.frequency.setTargetAtTime(420 + 9000 * k * k, now, 0.8);
  musicBass.gain.setTargetAtTime(3, now, 1);
  musicHallG.gain.setTargetAtTime(0.3, now, 1);
}
