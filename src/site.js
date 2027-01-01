// The site: the room, then a ride down the shaft past the six relics, then an ordinary page.
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import '@fontsource/sora/500.css';
import { APPS, ORDER, MUSIC, WHATSAPP, mailto, gmail, whatsapp } from './apps.js';
import { makeRoom } from './room.js';
import { makeVault, levelY } from './vault.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const qs = new URLSearchParams(location.search);
const { lerp, clamp } = THREE.MathUtils;
const VISION = () => (innerHeight > innerWidth ? '/media/vision-joburg-portrait.mp4' : '/media/vision-joburg.mp4');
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

// the free height in the room, between the words at the top and the buttons at the bottom
function space() {
  const under = (e) => (e && e.offsetParent ? e.offsetTop + e.offsetHeight : 0), turn = document.querySelector('.turn'), cue = document.querySelector('.cue');
  return { top: Math.max(under($('offer')), 74), bottom: turn.offsetParent ? turn.offsetTop : cue.offsetTop - 12 };
}

// The journey in screens. Every stop, the room first and then the six apps, is the same short swipe from the next.
const STOP = 0.74, STOPS = ORDER.length;
const LEN = STOP * STOPS + 0.12;
const at = (i) => (i + 1) * STOP * view.vh; // where app i sits still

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
  return { level, dpr: Math.min(devicePixelRatio || 1, level === 'low' ? 1.5 : 2) };
}
function no3d() {
  root.classList.add('no3d');
  $('stage').classList.remove('on');
  $('journey').style.height = '';
  $('applist').innerHTML = ORDER.map((k) => { const a = APPS[k]; return `<li class="ceramic"><h2>${a.name}</h2><p>${a.line} <button class="textlink" type="button" data-app="${k}">What it does</button></p><div class="acts"><button class="ink go" type="button" data-get="${k}">Get one like it</button>${tryLink(a)}</div></li>`; }).join('');
  $('applist').querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => openHolo('app', b.dataset.app)));
  $('applist').querySelectorAll('[data-get]').forEach((b) => b.addEventListener('click', () => openHolo('form', b.dataset.get)));
}
const tryLink = (a) => (a.url ? `<a class="ink ghost" href="${a.url}" target="_blank" rel="noopener">Try it live</a>` : `<a class="ink ghost" href="${demo(a)}">Ask for a demo</a>`);
const demo = (a) => mailto(`vaib: ${a.name} demo`, `Hi vaib,\n\nI'd like to see a demo of ${a.name}.\n\n`);

async function room() {
  measure();
  const tier = pickTier();
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.setSize(view.w, view.h);
  renderer.toneMapping = THREE.NeutralToneMapping;
  $('stage').appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); no3d(); renderer = null; });
  const fonts = Promise.race([Promise.all(['600 56px Sora', '450 30px "Inter Variable"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  const [font] = await Promise.all([new FontLoader().loadAsync('/assets/inter_semibold.json'), fonts]);
  hub = makeRoom(renderer, tier, font, { options: PANELS, view, space });
  vault = makeVault(hub.scene);
  hub.setRig(rig);
  hub.update(0.016, 0); hub.render();
  $('stage').classList.add('on');
  loop();
  // relics arrive one by one while the visitor looks round the room
  vault.loadModels();
  const more = () => { if (vault.buildOne()) (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(more, { timeout: 400 }); else renderer && renderer.compileAsync && renderer.compileAsync(hub.scene, hub.camera).catch(() => {}); };
  setTimeout(more, scrollY > 200 ? 0 : 900);
}

// ---------- where you are on the page ----------
// The picture is tied to the page itself: it moves the moment the page does, and as fast. Between stops it runs a
// little quicker and near a stop a little slower, but it never stands still under a moving finger. Only when the page
// has been still for a moment does the picture ease over to the nearest stop, so nothing is left half turned.
const S = { raw: 0, j: 0, d: 0, level: 0, on: 0 };
const spin = { a: 0, v: 0 };
let movedAt = 0, touching = false;
const warp = (j) => j - 0.55 * Math.sin(2 * Math.PI * j) / (2 * Math.PI);
function read(dt) {
  const raw = clamp(scrollY / view.vh / STOP, 0, STOPS), now = performance.now();
  if (Math.abs(raw - S.raw) > 0.0005) movedAt = now;
  S.raw = raw;
  const still = !touching && !riding && now - movedAt > 160;
  const want = still ? Math.round(raw) : warp(raw);
  S.j = calm || Math.abs(want - S.j) > 2.5 ? want : damp(S.j, want, still ? 7 : coarse ? 45 : 26, dt);
  S.d = clamp(S.j, 0, 1);
  S.level = clamp(S.j - 1, 0, STOPS - 1);
  S.on = sm(0.2, 0.6, S.d);
}

// the camera leaves the room's own pose, sinks through the glass floor, and rides down the shaft
const eye = new THREE.Vector3(), look = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const wide = () => view.w >= 760 && view.w >= view.h;
function rig(cam, aim, dt, t) {
  const d = S.d;
  if (d <= 0) { cam.setViewOffset(view.w, view.h, 0, hub.up, view.w, view.h); return; }
  const k = d;
  const y = levelY(S.level);
  const dist = wide() ? 6.6 : 7.4;
  eye.set(Math.sin(t * 0.13) * 0.12 * (1 - k), lerp(cam.position.y, y + 0.5, k), lerp(cam.position.z, dist, sm(0, 0.8, d)));
  // look level as you go through the floor, then settle on the relic
  look.set(0, lerp(aim.y, y, k) - Math.sin(k * Math.PI) * 0.6, 0);
  cam.position.copy(eye);
  aim.copy(look);
  // slide the picture so the relic stands clear of the tile
  const ox = wide() ? 0.19 : 0, oy = wide() ? 0 : 0.17, o = sm(0.5, 1, d);
  cam.setViewOffset(view.w, view.h, Math.round(ox * o * view.w), Math.round(lerp(hub.up, oy * view.h, o)), view.w, view.h);
}
// the panel you tapped comes down with you, then turns over into the app's tile
rig.after = (cam) => {
  if (S.d <= 0 || !hub) return;
  cam.updateMatrixWorld();
  const c = sm(0, 0.5, S.d), turn = sm(0.6, 0.76, S.d);
  hub.cards.forEach((m, i) => {
    const u = m.userData;
    if (i !== hub.focus) { m.visible = m.visible && S.d < 0.5; u.floorShade.visible = m.visible; return; }
    m.visible = turn < 0.99; u.floorShade.visible = S.d < 0.25;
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
    const gap = (ms - last) / 1000 || 0.016, dt = Math.min(qs.has('dbg') ? 1 : 0.05, gap), t = ms / 1000;
    last = ms;
    read(dt);
    const here = scrollY < $('journey').offsetHeight && root.classList.contains('in-site');
    $('stage').classList.toggle('rest', !here);
    if (!here) return;
    pace(gap);
    tile();
    if (!spin.held) { spin.a += spin.v * dt; spin.v *= Math.exp(-2.4 * dt); }
    vault.update(dt, t, S.level, (i) => (i === shown ? spin.a : 0) - (S.level - i) * 2.4 + reveal(i), S.on);
    hub.update(dt, t);
    hub.render();
  };
  requestAnimationFrame(step);
}
const reveal = (i) => (i === 0 ? (1 - S.on) * -1.6 : 0);

// if this phone or computer can't draw the room in time, draw it a little softer rather than late
let slow = 0, frames = 0;
function pace(gap) {
  if (gap > 0.25 || document.hidden) return;
  frames++; if (gap > 0.04) slow++; // a phone saving power draws 30 a second by choice, that isn't slow
  if (frames < 60) return;
  const dpr = renderer.getPixelRatio();
  if (slow > 30 && dpr > 1) renderer.setPixelRatio(Math.max(1, dpr * 0.8));
  frames = slow = 0;
}

// ---------- the tile: one ceramic panel that turns over to the next app ----------
let shown = -1, sung = -1;
function tile() {
  // w: how far you are from the app in front, from half a stop above it to half a stop below
  const n = Math.round(S.level), w = S.d < 1 ? S.d - 1 : S.level - n;
  if (n !== shown) fill(n);
  const a = S.d < 1 ? (1 - sm(0.74, 1, S.d)) * 90 : w * -180, el = $('tilewrap');
  el.style.visibility = Math.abs(a) > 88 ? 'hidden' : 'visible';
  $('tile').style.transform = S.d < 1 ? `rotateX(${a.toFixed(2)}deg)` : `translateY(${(w * -90).toFixed(1)}px) rotateX(${a.toFixed(2)}deg)`;
  $('tile').style.setProperty('--g', `${(w * 130).toFixed(1)}%`);
  $('dots').style.opacity = S.d < 1 ? sm(0.8, 1, S.d) : 1;
  const ui = 1 - sm(0.02, 0.3, S.d);
  $('roomui').style.opacity = ui; $('roomui').style.visibility = ui < 0.02 ? 'hidden' : 'visible';
  $('roomui').style.setProperty('--up', `${(S.d * -260).toFixed(1)}px`); // the tab rises with your finger
  if (S.d > 0.05) root.classList.add('swiped');
  if (S.level > 0.08) root.classList.add('knows');
  if (S.d > 0.02 && !riding && hub.focus !== 0) hub.goTo(0);
  if (hub.focus !== named) label();
  const k = Math.round((S.d < 1 ? S.d * 0.3 : 0.3 + (S.level / STOPS) * 0.7) * 20) / 20;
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
let rideNo = 0, rideTo = '';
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
  if (id === 'about') id = 'vision'; // About opens on the film's last view, and reads on from there
  if (id === 'apps') return root.classList.contains('no3d') ? $('applist').offsetTop + $('journey').offsetTop - 60 : at(0);
  const y = $(id).getBoundingClientRect().top + scrollY;
  return id === 'vision' ? y + view.vh * 0.62 : y;
};
async function ride(id) {
  if (!['room', ...PANELS.map((p) => p.id)].includes(id)) return;
  riding = 1; rideTo = id; const no = ++rideNo;
  const y = topOf(id), far = Math.abs(y - scrollY) > view.vh * 2.6;
  if (id === 'vision' || id === 'about') film(id === 'about');
  if (id === 'apps' && scrollY < view.vh * 0.5) { sfx.whoosh(2, 0.3, false); await glideTo(y, 1250); }
  else if (!far) await glideTo(y, 700);
  else {
    // start the move, pass through the dark, and arrive already slowing down
    const dir = Math.sign(y - scrollY);
    sfx.whoosh(1.6, 0.3, dir < 0);
    const inRoom = scrollY < view.vh * 0.5;
    const out = glideTo(scrollY + dir * view.vh * (inRoom ? 0.6 : 0.4), inRoom ? 620 : 300, (x) => x * x);
    await new Promise((r) => setTimeout(r, calm ? 0 : inRoom ? 330 : 40));
    if (no !== rideNo || !riding) return;
    await veil(1, 240); await out;
    if (no !== rideNo || !riding) { $('veil').style.opacity = 0; return; }
    const y2 = topOf(id), max = root.scrollHeight - innerHeight;
    scrollTo(0, clamp(y2 - dir * view.vh * (id === 'room' ? 0.6 : 0.4), 0, max));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    veil(0, 320);
    await glideTo(Math.min(topOf(id), max), 700, (x) => 1 - Math.pow(1 - x, 3));
  }
  if (no === rideNo) riding = 0;
}

// ---------- the ordinary page: a film that opens up, words that light, a panel that settles ----------
let filmGo = null;
function film(end) { if (filmGo) filmGo(end); }
function page() {
  const words = document.querySelector('.state');
  words.innerHTML = words.textContent.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  const spans = [...words.children];
  const vid = $('vf');
  // The film has to be there the moment you arrive. Its first picture is always underneath. The film itself is fetched
  // while you look round the room. Where a phone refuses to start it (an iPhone in Low Power Mode does, until a tap
  // starts it once), the same ride plays as a moving picture instead, and the film takes over as soon as it may.
  const still = $('vf-still'), tall = innerHeight > innerWidth ? 'tall' : 'wide';
  let seen = false, refused = false, ending = false; // ending: show the last view, the words over the city, and hold it
  const under = () => { const u = `/media/vision-${tall}${ending ? '-end' : refused && !calm ? '-moving' : ''}.webp`; if (still.getAttribute('src') !== u) still.src = u; };
  under(); still.hidden = false;
  new Image().src = `/media/vision-${tall}-end.webp`;
  filmGo = (end) => {
    ending = end; under();
    if (end) { vid.classList.remove('rolling'); vid.pause(); } else { fetchFilm(); if (vid.readyState) vid.currentTime = 0; if (seen) roll(); }
  };
  const fetchFilm = () => { if (!vid.getAttribute('src')) { vid.src = VISION(); vid.preload = 'auto'; } };
  const stand = () => { if (!refused) { refused = true; under(); } };
  const roll = () => {
    if (ending) return;
    fetchFilm();
    const p = vid.play();
    if (p) p.then(() => { if (!seen || ending) vid.pause(); }, (e) => { if (e.name === 'NotAllowedError') stand(); });
  };
  vid.addEventListener('playing', () => { if (seen && !ending) vid.classList.add('rolling'); });
  setTimeout(roll, 1200); // fetches it early, and finds out early whether this phone allows it
  ['touchend', 'click', 'keydown'].forEach((n) => addEventListener(n, () => { if (refused && !vid.classList.contains('rolling')) roll(); }, { passive: true }));
  new IntersectionObserver((es) => es.forEach((e) => {
    seen = e.isIntersecting;
    if (seen) { if (vid.ended) vid.currentTime = 0; roll(); } else { vid.pause(); if (ending && !(riding && rideTo === 'about')) { ending = false; under(); } }
  }), { threshold: 0.01 }).observe($('vision'));
  let queued = false;
  let vk = -1, wk = -1;
  const paint = () => {
    queued = false;
    // read everything first, then write, so the browser lays the page out once per frame
    const H = innerHeight, r = $('vision').getBoundingClientRect(), w = words.getBoundingClientRect();
    const forms = [$('build-form'), $('contact-form')].map((f) => [f, f.getBoundingClientRect().top, f.offsetHeight]);
    root.classList.toggle('past', r.top < 60);
    root.classList.toggle('on-film', r.top < 40 && r.bottom > 60);
    if (r.top < H && r.bottom > 0) {
      const k = calm ? 1 : clamp(-r.top / H + 0.7, 0, 1), o = calm ? 1 : sm(0.1, 0.42, -r.top / H), st = $('vision').style;
      if (k + o !== vk) { vk = k + o; st.setProperty('--fy', `${lerp(18, 0, k)}%`); st.setProperty('--fx', `${lerp(innerWidth > innerHeight ? 20 : 10, 0, k)}%`); st.setProperty('--fr', `${lerp(28, 0, k)}px`); st.setProperty('--fo', o.toFixed(3)); }
      st.setProperty('--ft', (o * sm(0.32, 0.6, r.bottom / H)).toFixed(3)); // the words go before they reach the buttons
    }
    if (w.top < H && w.bottom > 0 && !calm) {
      const k = clamp((H * 0.92 - w.top) / (w.height + H * 0.2), 0, 1) * (spans.length + 6);
      if (Math.abs(k - wk) > 0.05) { wk = k; spans.forEach((s, i) => s.style.setProperty('--k', clamp((k - i) / 6, 0, 1).toFixed(2))); }
    }
    for (const [f, top, h] of forms) {
      if (top > H * 1.2 || top + h < 0) continue;
      f.style.setProperty('--tilt', calm ? '0deg' : `${((1 - sm(0, 1, clamp((H - top) / (H * 0.6), 0, 1))) * -14).toFixed(2)}deg`);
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
  $('pdots').innerHTML = PANELS.map((p, i) => `<i${i ? '' : ' class="on"'}></i>`).join('');
  ORDER.forEach((id, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', APPS[id].name);
    b.addEventListener('click', () => { riding = 1; rideNo++; glideTo(at(i), 380 + 160 * Math.min(4, Math.abs(i - S.level))).then((ok) => { if (ok) riding = 0; }); });
    $('dots').appendChild(b);
  });
  $('t-more').addEventListener('click', () => openHolo('app', ORDER[shown]));
  $('t-get').addEventListener('click', () => openHolo('form', ORDER[shown]));
  $('quote').addEventListener('click', () => { menu(false); quote(); });
  $('home').addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); ride('room'); });
  document.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => { menu(false); ride(b.dataset.to); }));
  $('prev').addEventListener('click', () => { hub && hub.step(-1); label(); });
  $('next').addEventListener('click', () => { hub && hub.step(1); label(); });
  $('open').addEventListener('click', () => ride(hub ? PANELS[hub.focus].id : 'apps'));
  $('more').addEventListener('click', () => menu($('menu').hidden));
  document.addEventListener('pointerdown', (e) => { if (!$('menu').hidden && !e.target.closest('.bar-r')) menu(false); });
  ['wheel', 'touchstart'].forEach((n) => addEventListener(n, stopRide, { passive: true }));
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((n) => addEventListener(n, (e) => { touching = e.touches.length > 0; movedAt = performance.now(); }, { passive: true }));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { menu(false); closeHolo(); }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('holo').hidden || !hub || S.d > 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { hub.step(e.key === 'ArrowRight' ? 1 : -1); label(); }
  });
  sender($('build-form'), 'b', 'Send for a quote', 'vaib: build this for me');
  sender($('contact-form'), 'c', 'Send to us', 'vaib: hello');

  // sideways drags turn the ring, or the relic you're looking at; up and down stays with the page
  const pin = $('journey'), g = { on: false };
  const turnPer = () => (Math.PI * 2 / PANELS.length) / clamp(innerWidth * 0.52, 180, 420); // half a screen of finger is one panel
  pin.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button, a, #tile') || !hub) return;
    Object.assign(g, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, m: 0, t: performance.now(), dir: '', trail: [] });
    if (S.d >= 1) { spin.held = true; spin.v = 0; }
  });
  addEventListener('pointermove', (e) => {
    if (hub && e.pointerType === 'mouse') hub.pointer((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2);
    if (!g.on || e.pointerId !== g.id) return;
    const dx = e.clientX - g.lx, now = performance.now();
    g.lx = e.clientX; g.m = Math.max(g.m, Math.hypot(e.clientX - g.x, e.clientY - g.y));
    if (g.m < 8) return;
    if (S.d < 0.05) {
      if (!g.dir) { g.dir = Math.abs(e.clientX - g.x) >= Math.abs(e.clientY - g.y) ? 'x' : 'y'; if (g.dir === 'x') hub.hold(); return; }
      if (g.dir === 'y') return; // the page is scrolling, so the ring keeps still
      hub.rotateBy(dx * turnPer());
      g.trail.push([now, e.clientX]); while (now - g.trail[0][0] > 90) g.trail.shift();
    }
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
    } else if (g.dir === 'x') {
      const a = g.trail[0], b = g.trail[g.trail.length - 1], live = a && b[0] > a[0] && performance.now() - b[0] < 70;
      hub.settle(live ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 * turnPer() : 0);
    }
    label();
  };
  addEventListener('pointerup', (e) => up(e, false));
  addEventListener('pointercancel', (e) => up(e, true));
  $('holo').addEventListener('click', (e) => { if (e.target.id === 'holo') closeHolo(); });
  $('holo-close').addEventListener('click', closeHolo);
}
let named = 0;
function label() { if (!hub) return; const i = hub.focus; if (i !== named) { named = i; sfx.tick(0.9); } $('open').textContent = PANELS[i].name; [...$('pdots').children].forEach((d, k) => d.classList.toggle('on', k === i)); }
function menu(on) { $('menu').hidden = !on; $('more').setAttribute('aria-expanded', String(on)); }

// ---------- sound: wakes on the first tap, and can be switched off in the menu ----------
function sound() {
  let muted = false;
  try { muted = localStorage.getItem('vaib-sound') === 'off'; } catch (e) {}
  const show = () => { $('mute').setAttribute('aria-checked', String(!muted)); $('mute').querySelector('small').textContent = muted ? 'Off' : 'On'; };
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

// ---------- sending: WhatsApp once there is a number, email, and a way out when no email app opens ----------
function sender(form, id, label, subject) {
  const box = form.querySelector('.send');
  box.innerHTML = WHATSAPP
    ? '<div class="acts"><button class="ink go" type="submit" data-by="wa">Send on WhatsApp</button><button class="ink ghost" type="submit">Send by email</button></div><p class="fine">This opens WhatsApp or your email app with your note, ready to send.</p>'
    : `<button class="ink go" type="submit">${label}</button><p class="fine">This opens your email app with your note to Fred@vaib.co.za.</p>`;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const kind = form.querySelector('.kinds input:checked'), val = (k) => $(`${id}-${k}`).value.trim();
    const title = kind ? `${subject} (${kind.value.toLowerCase()})` : subject;
    const note = `Hi vaib,\n\n${kind ? `What I need: ${kind.value.toLowerCase()}\n\n` : ''}${val('msg')}\n\n${val('name')}`.trim();
    if (e.submitter && e.submitter.dataset.by === 'wa') { window.open(whatsapp(note), '_blank', 'noopener'); return; }
    location.href = mailto(title, note);
    // the browser can't tell us whether an email app opened, so offer the other ways too
    let more = box.querySelector('.sent');
    if (!more) { more = document.createElement('div'); more.className = 'sent'; more.setAttribute('role', 'status'); box.appendChild(more); }
    more.innerHTML = `<p>Your email app should open with your note. Press send there and it's with us.</p><p>Nothing opened? <a href="${gmail(title, note).replace(/"/g, '%22')}" target="_blank" rel="noopener">Write it in Gmail</a> or <button class="textlink" type="button">copy your note</button> and send it to Fred@vaib.co.za.</p>`;
    const copy = more.querySelector('button');
    copy.addEventListener('click', () => navigator.clipboard.writeText(note).then(() => { copy.textContent = 'copied'; }, () => { copy.textContent = 'your browser blocked the copy'; }));
  });
}

// ---------- the overlay: an app's details, and the quote (joke first) ----------
let back = null, joked = false;
// the joke is told once a visit; after that the button goes straight to the form
export function quote() { openHolo(joked ? 'form' : 'quote'); }
function openHolo(what, id) {
  const body = $('holo-body');
  if ($('holo').hidden) back = document.activeElement;
  if (what === 'app') {
    const a = APPS[id];
    $('holo-title').textContent = a.name;
    body.innerHTML = `<p>${a.pitch}</p><ul>${a.feats.map((f) => `<li>${f}</li>`).join('')}</ul><div class="acts"><button class="ink go" type="button" id="h-get">Get one like it</button>${tryLink(a)}</div>${a.note ? `<p class="note">${a.note}</p>` : ''}`;
    $('h-get').addEventListener('click', () => openHolo('form', id));
  } else if (what === 'quote') {
    const Q = [['Well begun is half done.', 'Aristotle'], ['Fortune favours the bold.', 'Virgil'], ['Knowledge is power.', 'Francis Bacon'], ['The secret of getting ahead is getting started.', 'Mark Twain, they say'], ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci, supposedly']];
    const [text, who] = Q[Math.floor(Math.random() * Q.length)];
    $('holo-title').textContent = 'Here you go:';
    body.innerHTML = `<blockquote class="joke" id="joke" tabindex="0">"${text}"<cite>${who}</cite></blockquote><p class="joke-hint" id="joke-hint">${coarse ? 'Swipe it away' : 'Drag or click it away'}</p><p class="kid" id="kid">Kidding. Let's get you a real one.</p>`;
    joke();
    joked = true;
  } else {
    $('holo-title').textContent = 'Tell us what you need';
    body.innerHTML = `<p>Describe the app or the problem, and we'll come back to you with a plan and a price.</p>
      <form id="q-form"><fieldset class="kinds"><legend>What you need</legend>${['An app', 'A website', 'A chatbot', 'Not sure yet'].map((k) => `<label><input type="radio" name="q-kind" value="${k}" />${k}</label>`).join('')}</fieldset>
      <label for="q-msg">Tell us about it</label><textarea id="q-msg" rows="4" required placeholder="An app that books my clients and sends reminders…"></textarea>
      <label for="q-name">Your name</label><input id="q-name" autocomplete="name" /><div class="send"></div></form>`;
    if (id) $('q-msg').value = `Something like ${APPS[id].name}, for `;
    sender($('q-form'), 'q', 'Send for a quote', 'vaib: quote request');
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
    setTimeout(() => { if ($('kid') && $('holo').classList.contains('on')) openHolo('form'); }, 1100);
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
