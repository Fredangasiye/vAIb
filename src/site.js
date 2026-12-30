// The site: the room, then a ride down the shaft past the six relics, then an ordinary page.
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import '@fontsource/sora/500.css';
import '@fontsource/jetbrains-mono/500.css';
import { APPS, ORDER, MUSIC, mailto } from './apps.js';
import { makeHub } from './hub.js';
import { makeVault, levelY, SCALE } from './vault.js';
import * as sfx from './audio.js';
import { films } from './films.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const qs = new URLSearchParams(location.search);
const { lerp, clamp } = THREE.MathUtils;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

const PANELS = [
  { id: 'apps', name: 'Our apps', line: 'Six of them, ready to see', icon: 'grid' },
  { id: 'vision', name: 'Our vision', line: 'A lift ride over Joburg', icon: 'eye' },
  { id: 'about', name: 'About', line: 'What vaib is', icon: 'about' },
  { id: 'build', name: 'Build with us', line: 'Tell us your idea', icon: 'spark' },
  { id: 'contact', name: 'Contact', line: 'Talk to us', icon: 'mail' },
];

// the page's own idea of the screen: on a phone the address bar comes and goes, and that must not resize the picture
const view = { w: innerWidth, h: innerHeight, vh: innerHeight };
function measure() {
  view.w = root.clientWidth;
  view.h = $('stage').offsetHeight || innerHeight; // the tall height, bar hidden
  view.vh = $('pin').offsetHeight || innerHeight; // the short height, bar showing
}

// the journey in screens: a short hold in the room, the way down through the floor, then the six levels
const HOLD = 0.06, DROP = 1.35, LEVEL = 0.85;
const LEN = HOLD + DROP + LEVEL * ORDER.length;
const at = (i) => (HOLD + DROP + LEVEL * (i + 0.36)) * view.vh; // where app i sits still

let started = false, hub = null, vault = null, renderer = null;
export function start() {
  if (started) return;
  started = true;
  page();
  ui();
  sound();
  room().catch((e) => { console.error(e); no3d(); });
  const h = location.hash.slice(1);
  if (h && h !== 'room') setTimeout(() => ride(h), 400);
}

// ---------- 3D ----------
function pickTier() {
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  let level = coarse ? 'mid' : 'high';
  if (mem <= 2 || cores <= 2) level = 'low';
  if (['low', 'mid', 'high'].includes(qs.get('q'))) level = qs.get('q');
  return { level, post: level !== 'low', dpr: Math.min(devicePixelRatio || 1, level === 'low' ? 1.5 : 2) };
}
function no3d() {
  root.classList.add('no3d');
  $('stage').classList.remove('on');
  $('journey').style.height = '';
  $('applist').innerHTML = ORDER.map((k) => { const a = APPS[k]; return `<li class="ceramic"><h2>${a.name}</h2><p>${a.line}</p><div class="acts">${tryLink(a)}<button class="ink ghost" type="button" data-app="${k}">What it does</button></div></li>`; }).join('');
  $('applist').querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => openHolo('app', b.dataset.app)));
}
const tryLink = (a) => (a.url ? `<a class="ink" href="${a.url}" target="_blank" rel="noopener">Try it live</a>` : `<a class="ink" href="${demo(a)}">Ask for a demo</a>`);
const demo = (a) => mailto(`vaib: ${a.name} demo`, `Hi vaib,\n\nI'd like to see a demo of ${a.name}.\n\n`);

async function room() {
  measure();
  const tier = pickTier();
  renderer = new THREE.WebGLRenderer({ antialias: !tier.post, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.setSize(view.w, view.h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  $('stage').appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); no3d(); renderer = null; });
  const fonts = Promise.race([Promise.all(['600 56px Sora', '500 30px "Inter Variable"', '500 22px "JetBrains Mono"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  const [font] = await Promise.all([new FontLoader().loadAsync('/assets/inter_semibold.json'), fonts]);
  hub = makeHub(renderer, tier, font, { options: PANELS, view });
  vault = makeVault(hub.scene, hub.power, tier);
  hub.setRig(rig);
  hub.powerUp();
  hub.update(0.016, 0); hub.render(0);
  $('stage').classList.add('on');
  loop();
  // relics arrive one by one while the visitor looks round the room
  vault.loadModels();
  const more = () => { if (vault.buildOne()) (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(more, { timeout: 400 }); else renderer && renderer.compileAsync && renderer.compileAsync(hub.scene, hub.camera).catch(() => {}); };
  setTimeout(more, scrollY > 200 ? 0 : 900);
}

// ---------- where you are on the page, eased ----------
const S = { p: 0, raw: 0, d: 0, s: -1, level: 0, on: 0 };
const spin = { a: 0, v: 0 };
function read(dt) {
  S.raw = scrollY / view.vh;
  S.p = calm || Math.abs(S.raw - S.p) > 4 ? S.raw : damp(S.p, S.raw, coarse ? 14 : 9, dt);
  S.d = clamp((S.p - HOLD) / DROP, 0, 1);
  S.s = clamp((S.p - HOLD - DROP) / LEVEL, 0, ORDER.length - 0.001);
  const i = Math.floor(S.s), f = S.s - i;
  S.level = i === ORDER.length - 1 ? i : i + sm(0.7, 1, f);
  S.on = sm(0.25, 0.7, S.d);
}

// the camera leaves the room's own pose, sinks through the glass floor, and rides down the shaft
const eye = new THREE.Vector3(), look = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const wide = () => view.w >= 760 && view.w >= view.h;
function rig(cam, aim, dt, t) {
  const d = S.d;
  if (d <= 0) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); return; }
  const k = d * d * (3 - 2 * d);
  const y = levelY(S.level);
  const dist = wide() ? 6.6 : 7.4;
  eye.set(Math.sin(t * 0.13) * 0.12 * (1 - k), lerp(cam.position.y, y + 0.5, k), lerp(cam.position.z, dist, sm(0, 0.8, d)));
  // look level as you go through the floor, then settle on the relic
  look.set(0, lerp(aim.y, y, k) - Math.sin(k * Math.PI) * 0.6, 0);
  cam.position.copy(eye);
  aim.copy(look);
  // slide the picture so the relic stands clear of the tile
  const ox = wide() ? 0.19 : 0, oy = wide() ? 0 : 0.17, o = sm(0.5, 1, d);
  cam.setViewOffset(view.w, view.h, Math.round(ox * o * view.w), Math.round(oy * o * view.h), view.w, view.h);
}
// the panel you tapped comes down with you, then turns over into the app's tile
rig.after = (cam) => {
  if (S.d <= 0 || !hub) return;
  cam.updateMatrixWorld();
  const c = sm(0.04, 0.5, S.d), turn = sm(0.74, 0.88, S.d);
  hub.cards.forEach((m, i) => {
    if (i !== hub.focus) { m.visible = m.visible && S.d < 0.6; return; }
    m.visible = turn < 0.99;
    if (!m.visible) return;
    // where the page's own tile will be, as a point in front of the camera
    const r = tileBox(), z = 5;
    v.set(((r.x + r.w / 2) / view.w) * 2 - 1, -((r.y + r.h / 2) / view.h) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    const fwd = cam.getWorldDirection(look);
    v.multiplyScalar(z / v.dot(fwd)).add(cam.position);
    const worldW = 2 * z * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (r.w / view.h);
    m.position.lerp(v, c);
    q.copy(cam.quaternion).multiply(q2.setFromAxisAngle(X, -turn * Math.PI / 2));
    m.quaternion.slerp(q, c);
    m.scale.lerp(look.setScalar(worldW / 2.1), c);
  });
};
let box = null;
function tileBox() {
  if (!box) { const e = $('tilewrap'); box = { x: e.offsetLeft, y: e.offsetTop, w: $('tile').offsetWidth, h: $('tile').offsetHeight }; if (wide()) box.y -= e.offsetHeight * (view.h <= 500 ? 0.38 : 0.46); }
  return box;
}

let last = 0;
function loop() {
  const step = (ms) => {
    if (!renderer) return;
    requestAnimationFrame(step);
    const dt = Math.min(qs.has('dbg') ? 1 : 0.05, (ms - last) / 1000 || 0.016), t = ms / 1000;
    last = ms;
    read(dt);
    const here = scrollY < $('journey').offsetHeight && root.classList.contains('in-site');
    $('stage').classList.toggle('rest', !here);
    if (!here) return;
    tile();
    if (!spin.held) { spin.a += spin.v * dt; spin.v *= Math.exp(-2.4 * dt); }
    vault.update(dt, t, S.level, (i) => (i === shown ? spin.a : 0) - (S.s - i - 0.36) * 1.7 + (reveal(i)), S.on);
    hub.setGlow(1 - S.on * 0.72); // the word burns; the relics are only lit
    hub.update(dt, t);
    hub.render(t);
  };
  requestAnimationFrame(step);
}
const reveal = (i) => (i === 0 ? (1 - S.on) * -1.6 : 0);

// ---------- the tile: one ceramic panel that turns over to the next app ----------
let shown = -1, sung = -1;
function tile() {
  const i = Math.floor(S.s), f = S.s - i, lastOne = i === ORDER.length - 1;
  let n = i, a = 0;
  if (S.d < 1) a = (1 - sm(0.88, 1, S.d)) * 90;
  else if (!lastOne && f > 0.72) { if (f < 0.86) a = -sm(0.72, 0.86, f) * 90; else { n = i + 1; a = (1 - sm(0.86, 1, f)) * 90; } }
  if (n !== shown) fill(n);
  const el = $('tilewrap');
  el.style.visibility = a > 89 ? 'hidden' : 'visible';
  $('tile').style.transform = `rotateX(${a.toFixed(2)}deg)`;
  $('tile').style.setProperty('--g', `${(lerp(-70, 70, clamp((f - 0) / 0.86, 0, 1))).toFixed(1)}%`);
  $('dots').style.opacity = S.d < 1 ? sm(0.9, 1, S.d) : 1;
  const ui = 1 - sm(0.03, 0.22, S.d);
  $('roomui').style.opacity = ui; $('roomui').style.visibility = ui < 0.02 ? 'hidden' : 'visible';
  if (S.d > 0.02 && !riding && hub.focus !== 0) hub.goTo(0);
  const k = Math.round((S.d < 1 ? S.d * 0.3 : 0.3 + (S.s / ORDER.length) * 0.7) * 20) / 20;
  if (k !== sung) { sung = k; if (k === 0) sfx.hubSound(true); else { sfx.hubSound(false); sfx.vault(k); } }
}
function fill(n) {
  if (shown >= 0) { sfx.tick(0.7); spin.a = spin.v = 0; }
  shown = n;
  const a = APPS[ORDER[n]];
  $('t-name').textContent = a.name;
  $('t-line').textContent = a.line;
  const t = $('t-try');
  t.textContent = a.url ? 'Try it live' : 'Ask for a demo';
  t.href = a.url || demo(a);
  if (a.url) t.target = '_blank'; else t.removeAttribute('target');
  t.setAttribute('aria-label', a.url ? `Try ${a.name} live` : `Ask for a demo of ${a.name}`);
  [...$('dots').children].forEach((b, i) => b.setAttribute('aria-current', String(i === n)));
}

// ---------- riding: a tap on a panel takes you down to that part of the page ----------
let riding = 0;
const stopRide = () => { if (riding) { riding++; riding = 0; $('veil').style.opacity = 0; } };
let rideNo = 0;
function glideTo(y, ms, ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)) {
  if (calm) { scrollTo(0, y); return Promise.resolve(true); }
  const from = scrollY, no = rideNo;
  return new Promise((res) => {
    let t0 = 0;
    const f = (now) => {
      if (!riding || no !== rideNo) return res(false);
      t0 ||= now;
      const k = Math.min(1, (now - t0) / ms);
      scrollTo(0, from + (y - from) * ease(k));
      if (k < 1) requestAnimationFrame(f); else res(true);
    };
    requestAnimationFrame(f);
  });
}
async function veil(to, ms) {
  const el = $('veil');
  await el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration: calm ? 1 : ms, fill: 'none', easing: 'ease-in-out' }).finished.catch(() => {});
  el.style.opacity = to;
}
const topOf = (id) => {
  if (id === 'room') return 0;
  if (id === 'apps') return root.classList.contains('no3d') ? $('applist').offsetTop + $('journey').offsetTop - 60 : at(0);
  const y = $(id).getBoundingClientRect().top + scrollY;
  return id === 'vision' ? y + view.vh * 0.95 : id === 'build' || id === 'contact' ? y - 60 : y;
};
async function ride(id) {
  if (!['room', 'animation', ...PANELS.map((p) => p.id)].includes(id)) return;
  riding = 1; const no = ++rideNo;
  const y = topOf(id), far = Math.abs(y - scrollY) > view.vh * 2.6;
  if (id === 'vision') film(true);
  if (id === 'apps' && scrollY < view.vh * 0.5) { sfx.whoosh(2, 0.3, false); await glideTo(y, 2600); }
  else if (!far) await glideTo(y, 900);
  else {
    // start the move, pass through the dark, and arrive already slowing down
    const dir = Math.sign(y - scrollY);
    sfx.whoosh(1.6, 0.3, dir < 0);
    const inRoom = scrollY < view.vh * 0.5;
    const out = glideTo(scrollY + dir * view.vh * (inRoom ? 1.05 : 0.5), inRoom ? 1300 : 420, (x) => x * x);
    await new Promise((r) => setTimeout(r, calm ? 0 : inRoom ? 900 : 60));
    if (no !== rideNo || !riding) return;
    await veil(1, 340); await out;
    if (no !== rideNo || !riding) { $('veil').style.opacity = 0; return; }
    const y2 = topOf(id), max = root.scrollHeight - innerHeight;
    scrollTo(0, clamp(y2 - dir * view.vh * (id === 'room' ? 0.9 : 0.55), 0, max));
    S.p = scrollY / view.vh;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    veil(0, 500);
    await glideTo(Math.min(topOf(id), max), 1100, (x) => 1 - Math.pow(1 - x, 3));
  }
  if (no === rideNo) riding = 0;
}

// ---------- the ordinary page: a film that opens up, words that light, a panel that settles ----------
let filmGo = null;
function film(now) { if (filmGo) filmGo(now); }
function page() {
  const words = document.querySelector('.state');
  words.innerHTML = words.textContent.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  const spans = [...words.children];
  const vid = $('vf');
  filmGo = () => {
    if (vid.getAttribute('src')) return;
    vid.src = innerHeight > innerWidth ? '/media/vision-joburg-portrait.mp4' : '/media/vision-joburg.mp4';
    vid.preload = 'auto';
  };
  films((on) => sfx.setMuted(on || !soundOn));
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { filmGo(); near.disconnect(); } }), { rootMargin: '120% 0px' });
  near.observe($('vision'));
  // the film plays while it's on screen, and from the start each time you come back to it
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { filmGo(); if (vid.ended) vid.currentTime = 0; const p = vid.play(); if (p) p.catch(() => {}); } else vid.pause();
  }), { threshold: 0.15 }).observe($('film'));
  let queued = false;
  const paint = () => {
    queued = false;
    root.classList.toggle('past', $('vision').getBoundingClientRect().top < 60);
    const H = innerHeight, r = $('vision').getBoundingClientRect();
    if (r.top < H && r.bottom > 0) {
      const k = calm ? 1 : sm(-0.35, 0.55, -r.top / H), o = calm ? 1 : sm(0.55, 0.85, -r.top / H), st = $('vision').style;
      st.setProperty('--fy', `${lerp(20, 0, k)}%`); st.setProperty('--fx', `${lerp(innerWidth > innerHeight ? 22 : 12, 0, k)}%`); st.setProperty('--fr', `${lerp(28, 0, k)}px`); st.setProperty('--fo', o.toFixed(3));
    }
    const w = words.getBoundingClientRect();
    if (w.top < H && w.bottom > 0 && !calm) {
      const k = clamp((H * 0.86 - w.top) / (w.height + H * 0.28), 0, 1) * (spans.length + 6);
      spans.forEach((s, i) => s.style.setProperty('--k', clamp((k - i) / 6, 0, 1).toFixed(2)));
    }
    for (const f of [$('build-form'), $('contact-form')]) {
      const b = f.getBoundingClientRect();
      if (b.top > H * 1.2 || b.bottom < 0) continue;
      const k = clamp((H - b.top) / (H * 0.75), 0, 1);
      f.style.setProperty('--tilt', calm ? '0deg' : `${((1 - sm(0, 1, k)) * -24).toFixed(2)}deg`);
      f.style.setProperty('--g', `${lerp(-75, 75, clamp((H - b.top) / (H * 1.5), 0, 1)).toFixed(1)}%`);
    }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true });
  const size = () => {
    const w0 = view.w, h0 = view.h;
    measure();
    box = null;
    if (!root.classList.contains('no3d')) $('journey').style.height = `${Math.ceil((LEN + 1) * view.vh)}px`;
    if (renderer && hub && (view.w !== w0 || view.h !== h0)) { renderer.setSize(view.w, view.h); hub.resize(); }
    ask();
  };
  addEventListener('resize', size);
  size();
}

// ---------- buttons, swipes, menu ----------
function ui() {
  ORDER.forEach((id, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', APPS[id].name);
    b.addEventListener('click', () => { riding = 1; rideNo++; glideTo(at(i), 500 + 260 * Math.min(4, Math.abs(i - S.s))).then((ok) => { if (ok) riding = 0; }); });
    $('dots').appendChild(b);
  });
  $('t-more').addEventListener('click', () => openHolo('app', ORDER[shown]));
  $('quote').addEventListener('click', () => { menu(false); openHolo('quote'); });
  $('home').addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); ride('room'); });
  document.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => { menu(false); ride(b.dataset.to); }));
  $('prev').addEventListener('click', () => { hub && hub.step(-1); label(); });
  $('next').addEventListener('click', () => { hub && hub.step(1); label(); });
  $('open').addEventListener('click', () => ride(hub ? PANELS[hub.focus].id : 'apps'));
  $('more').addEventListener('click', () => menu($('menu').hidden));
  document.addEventListener('pointerdown', (e) => { if (!$('menu').hidden && !e.target.closest('.bar-r')) menu(false); });
  ['wheel', 'touchstart'].forEach((n) => addEventListener(n, stopRide, { passive: true }));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { menu(false); closeHolo(); }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('holo').hidden || !hub || S.d > 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { hub.step(e.key === 'ArrowRight' ? 1 : -1); label(); }
  });
  for (const [f, id, subject] of [['build-form', 'b', 'vaib: build this for me'], ['contact-form', 'c', 'vaib: hello']]) {
    $(f).addEventListener('submit', (e) => { e.preventDefault(); location.href = mailto(subject, `Hi vaib,\n\n${$(`${id}-msg`).value.trim()}\n\n${$(`${id}-name`).value.trim()}`); });
  }

  // sideways drags turn the ring, or the relic you're looking at; up and down stays with the page
  const pin = $('journey'), g = { on: false };
  pin.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button, a, #tile') || !hub) return;
    Object.assign(g, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, m: 0, t: performance.now() });
    if (S.d >= 1) { spin.held = true; spin.v = 0; }
  });
  addEventListener('pointermove', (e) => {
    if (hub && e.pointerType === 'mouse') hub.pointer((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2);
    if (!g.on || e.pointerId !== g.id) return;
    const dx = e.clientX - g.lx, now = performance.now();
    g.lx = e.clientX; g.m = Math.max(g.m, Math.hypot(e.clientX - g.x, e.clientY - g.y));
    if (g.m < 6) return;
    if (S.d < 0.05) hub.rotateBy(dx * (Math.PI * 2) / Math.max(700, innerWidth * 1.6));
    else if (spin.held) { spin.a += dx * 0.011; spin.v = clamp(dx * 0.011 / Math.max(0.008, (now - g.t) / 1000), -7, 7); }
    g.t = now;
  });
  const up = (e, cancel) => {
    if (!g.on || e.pointerId !== g.id) return;
    g.on = false; spin.held = false;
    if (performance.now() - g.t > 90) spin.v = 0;
    if (S.d >= 1) { if (!cancel && g.m < 8) { vault.poke(shown); sfx.tick(0.8, true); } return; }
    if (!cancel && g.m < 8) {
      const hit = hub.pick(e.clientX, e.clientY);
      if (hit && hit.card !== undefined) { if (hit.card === hub.focus) { sfx.tick(1, true); ride(PANELS[hit.card].id); } else hub.goTo(hit.card); }
      else if (hit && hit.word) { hub.burst(); sfx.tick(1, true); }
    } else hub.settle();
    label();
  };
  addEventListener('pointerup', (e) => up(e, false));
  addEventListener('pointercancel', (e) => up(e, true));
  $('holo').addEventListener('click', (e) => { if (e.target.id === 'holo') closeHolo(); });
  $('holo-close').addEventListener('click', closeHolo);
}
let named = 0;
function label() { if (!hub) return; const i = hub.focus; if (i !== named) { named = i; sfx.tick(0.9); } $('open').textContent = PANELS[i].name; }
function menu(on) { $('menu').hidden = !on; $('more').setAttribute('aria-expanded', String(on)); }

// ---------- sound: wakes on the first tap, and can be switched off in the menu ----------
let soundOn = true;
function sound() {
  let muted = false;
  try { muted = localStorage.getItem('vaib-sound') === 'off'; } catch (e) {}
  const show = () => { soundOn = !muted; $('mute').setAttribute('aria-checked', String(!muted)); $('mute').querySelector('small').textContent = muted ? 'Off' : 'On'; };
  sfx.setMuted(muted); show();
  let awake = false;
  const wake = () => {
    if (awake || muted) return;
    awake = true;
    sfx.initAudio(); sfx.resume(); sfx.start(); sfx.music(MUSIC.url);
    sung = -1;
  };
  addEventListener('click', wake, true);
  $('mute').addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem('vaib-sound', muted ? 'off' : 'on'); } catch (e) {}
    if (!muted) wake();
    sfx.setMuted(muted); show();
  });
  document.addEventListener('visibilitychange', () => sfx.setMuted(muted || document.hidden));
}

// ---------- the overlay: an app's details, and the quote (joke first) ----------
let back = null;
function openHolo(what, id) {
  const body = $('holo-body');
  if ($('holo').hidden) back = document.activeElement;
  if (what === 'app') {
    const a = APPS[id];
    $('holo-title').textContent = a.name;
    body.innerHTML = `<p>${a.pitch}</p><ul>${a.feats.map((f) => `<li>${f}</li>`).join('')}</ul>${tryLink(a).replace('class="ink"', 'class="light"')}${a.note ? `<p class="note">${a.note}</p>` : ''}`;
  } else if (what === 'quote') {
    const Q = [['Well begun is half done.', 'Aristotle'], ['Fortune favours the bold.', 'Virgil'], ['Knowledge is power.', 'Francis Bacon'], ['The secret of getting ahead is getting started.', 'Mark Twain, they say'], ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci, supposedly']];
    const [text, who] = Q[Math.floor(Math.random() * Q.length)];
    $('holo-title').textContent = 'Here you go:';
    body.innerHTML = `<blockquote class="joke" id="joke" tabindex="0">"${text}"<cite>${who}</cite></blockquote><p class="joke-hint" id="joke-hint">${coarse ? 'Swipe it away' : 'Drag or click it away'}</p><p class="kid" id="kid">Kidding. Let's get you a real one.</p>`;
    joke();
  } else {
    $('holo-title').textContent = 'Tell us what you need';
    body.innerHTML = `<p>Describe the app or the problem, and we'll come back to you with a plan and a price.</p>
      <form id="q-form"><label for="q-msg">What you need</label><textarea id="q-msg" rows="4" required placeholder="An app that books my clients and sends reminders…"></textarea>
      <label for="q-name">Your name</label><input id="q-name" autocomplete="name" /><button class="light" type="submit">Send for a quote</button></form>
      <p class="note">This opens your email app with your request to Fred@vaib.co.za.</p>`;
    $('q-form').addEventListener('submit', (e) => { e.preventDefault(); location.href = mailto('vaib: quote request', `Hi vaib,\n\n${$('q-msg').value.trim()}\n\n${$('q-name').value.trim()}`); });
  }
  $('holo').hidden = false;
  $('site').inert = true;
  root.style.overflow = 'hidden';
  requestAnimationFrame(() => { $('holo').classList.add('on'); if (what !== 'form') $('holo-close').focus({ preventScroll: true }); });
}
function closeHolo() {
  if ($('holo').hidden) return;
  $('holo').classList.remove('on');
  $('site').inert = false;
  root.style.overflow = '';
  setTimeout(() => { if (!$('holo').classList.contains('on')) $('holo').hidden = true; }, 400);
  if (back) back.focus({ preventScroll: true });
}
function joke() {
  const j = $('joke');
  let drag = null, gone = false;
  const fling = (dir) => {
    if (gone) return;
    gone = true;
    j.style.transition = 'transform .45s cubic-bezier(.4,0,.6,1), opacity .45s';
    j.style.transform = `translateX(${dir * 120}vw) rotate(${dir * 14}deg)`; j.style.opacity = '0';
    $('joke-hint').classList.add('off');
    sfx.whoosh(1.2, 0.18, dir > 0);
    setTimeout(() => $('kid') && $('kid').classList.add('on'), 300);
    setTimeout(() => { if ($('kid') && $('holo').classList.contains('on')) openHolo('form'); }, 1600);
  };
  j.addEventListener('pointerdown', (e) => { if (gone) return; drag = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType }; j.setPointerCapture(e.pointerId); j.style.transition = 'none'; });
  j.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; j.style.transform = `translate(${dx}px, ${(e.clientY - drag.y) * 0.3}px) rotate(${dx * 0.04}deg)`; });
  const up = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, speed = Math.abs(dx) / Math.max(1, performance.now() - drag.t), type = drag.type;
    drag = null;
    if (Math.abs(dx) > 70 || (speed > 0.5 && Math.abs(dx) > 25)) return fling(Math.sign(dx));
    if (dy < -90 || (type === 'mouse' && Math.hypot(dx, dy) < 6)) return fling(1);
    j.style.transition = 'transform .35s'; j.style.transform = '';
  };
  j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up);
  j.addEventListener('keydown', (e) => { if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); fling(1); } });
}
if (qs.has('dbg')) window.__site = { S, ride, get hub() { return hub; }, get vault() { return vault; }, at, view };
