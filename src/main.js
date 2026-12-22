import * as THREE from 'three';
import '@fontsource/sora/400.css';
import '@fontsource/sora/500.css';
import '@fontsource/sora/600.css';
import '@fontsource-variable/inter/index.css';
import '@fontsource/jetbrains-mono/500.css';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { APPS, ORDER, MUSIC, mailto } from './apps.js';
import { buildPath, buildStairs, sampleAt, RISE, W as STAIR_W } from './stairs.js';
const W_HALF = STAIR_W / 2;
import { makeSky, makeClouds, makeMotes, makeBirds } from './sky.js';
import { compass, meter, fsu, cow, mic, camera as cameraRelic, loadModels } from './artifacts.js';
import { makePost } from './post.js';
import { makeStorm } from './storm.js';
import { makeRain } from './rain.js';
import { makeHub, OPTIONS } from './hub.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

// ---------- no WebGL: a plain list ----------
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
function showFallback() {
  $('intro').hidden = true;
  const ul = $('fallback-list');
  ORDER.map((k) => APPS[k]).forEach((a) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${a.name}</b><p>${a.pitch}</p>`;
    const link = document.createElement('a');
    link.textContent = `${a.tryLabel} →`;
    link.href = a.url || mailto(`vaib: ${a.name} demo`);
    if (a.url) { link.target = '_blank'; link.rel = 'noopener'; }
    li.appendChild(link);
    ul.appendChild(li);
  });
  $('fallback').hidden = false;
}

function pickTier() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  let level = coarse ? 'mid' : 'high';
  if (mem <= 2 || cores <= 2) level = 'low';
  const forced = qs.get('q');
  if (['low', 'mid', 'high'].includes(forced)) level = forced;
  const dpr = window.devicePixelRatio || 1;
  if (level === 'high') return { level, dpr: Math.min(dpr, 2), shadows: true, shadowSize: 2048, bloom: true, post: true, msaa: 4, clouds: 340, motes: 700 };
  if (level === 'mid') return { level, dpr: Math.min(dpr, 1.5), shadows: true, shadowSize: 1024, bloom: false, post: true, msaa: 0, clouds: 230, motes: 400 };
  return { level, dpr: Math.min(dpr, 1), shadows: false, shadowSize: 512, bloom: false, post: false, msaa: 0, clouds: 130, motes: 160 };
}

if (!hasWebGL()) showFallback();
else start().catch((e) => { console.error(e); showFallback(); });

async function start() {
  const tier = pickTier();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: !tier.post, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#9aa3ad', 0.04);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.08, 2000);

  // ---------- assets (all CC0) ----------
  const tl = new THREE.TextureLoader();
  const loadTex = (url, srgb) => new Promise((res, rej) => tl.load(url, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    res(t);
  }, undefined, rej));
  const loadEXR = (url) => new Promise((res, rej) => new EXRLoader().load(url, res, undefined, rej));
  const progress = (k) => { $('enter').textContent = k < 1 ? `Loading… ${Math.round(k * 100)}%` : 'Enter'; };
  let done = 0;
  const track = (p) => p.then((v) => { done++; progress(done / 7); return v; });
  progress(0);
  const [color, rough, normal, normal2, cloudTex, skyHdr, font] = await Promise.all([
    track(loadTex('/assets/stone_c.jpg', true)),
    track(loadTex('/assets/stone_r.jpg', false)),
    track(loadTex('/assets/stone_n.webp', false)),
    track(loadTex('/assets/stone_n2.webp', false)),
    track(loadTex('/assets/cloud.webp', true)),
    track(loadEXR('/assets/sky.exr')),
    track(new FontLoader().loadAsync('/assets/inter_semibold.json')),
  ]);
  cloudTex.wrapS = cloudTex.wrapT = THREE.ClampToEdgeWrapping;
  skyHdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(skyHdr).texture;
  skyHdr.dispose();
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.6;

  // ---------- the world ----------
  const path = buildPath();
  const stairs = buildStairs(scene, path, { color, rough, normal, normal2 }, tier);
  const summit = path.landings[path.landings.length - 1];
  const topY = summit.y;
  const hd = path.ghost.head - 0.15, he = 0.6;
  const sunDir = new THREE.Vector3(Math.sin(hd) * Math.cos(he), Math.sin(he), -Math.cos(hd) * Math.cos(he)).normalize();
  const sky = makeSky(scene);
  sky.mat.uniforms.uSun.value.copy(sunDir);

  const sun = new THREE.DirectionalLight('#ffe2b8', 2);
  sun.castShadow = tier.shadows;
  sun.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#cfd8e6', '#5b5348', 0.35);
  scene.add(hemi);
  const findLight = new THREE.PointLight('#ffd9a8', 0, 6, 1.6);
  scene.add(findLight);

  // clouds: mist round the stairs, a sea of cloud below the top, high cloud above
  const rnd = (() => { let a = 99; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const cl = [];
  const tmpS = {};
  const nMist = Math.round(tier.clouds * 0.55);
  for (let i = 0; i < nMist; i++) {
    const u = rnd() * (summit.u - 4);
    sampleAt(path, u, tmpS);
    const side = rnd() < 0.5 ? -1 : 1;
    const r = new THREE.Vector3(-tmpS.dir.z, 0, tmpS.dir.x);
    const over = rnd() < 0.09;
    const d = over ? (rnd() - 0.5) * 4 : side * (7 + rnd() * 28);
    cl.push({
      x: tmpS.p.x + r.x * d + (rnd() - 0.5) * 6,
      y: tmpS.p.y + (over ? 1 + rnd() * 4 : -8 + rnd() * 16),
      z: tmpS.p.z + r.z * d + (rnd() - 0.5) * 6,
      s: over ? 5 + rnd() * 6 : 7 + rnd() * 14,
      r: rnd() * 6.28,
      a: over ? 0.18 + rnd() * 0.2 : 0.3 + rnd() * 0.45,
    });
  }
  const seaY = topY - 6.5;
  const nSea = Math.round(tier.clouds * 0.35);
  for (let i = 0; i < nSea; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 6 + Math.pow(rnd(), 0.6) * 230;
    cl.push({ x: summit.center.x + Math.cos(a) * rr, y: seaY + (rnd() - 0.5) * 4, z: summit.center.z + Math.sin(a) * rr, s: 22 + rnd() * 40, r: rnd() * 6.28, a: 0.75 + rnd() * 0.25 });
  }
  const nHigh = tier.clouds - nMist - nSea;
  for (let i = 0; i < nHigh; i++) {
    const a = Math.atan2(sunDir.x, -sunDir.z) + (rnd() - 0.5) * 3.4;
    const rr = 120 + rnd() * 260;
    cl.push({ x: summit.center.x + Math.sin(a) * rr, y: topY + 20 + rnd() * 70, z: summit.center.z - Math.cos(a) * rr, s: 50 + rnd() * 70, r: rnd() * 6.28, a: 0.35 + rnd() * 0.35 });
  }
  // under and behind the first step: a bank of cloud, so the stairs seem to rise out of it
  {
    const base = path.base;
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2;
      const behind = i < 26;
      const ang = behind ? Math.PI + (rnd() - 0.5) * 2.4 : a; // mostly behind you as you start
      const rr = behind ? 11 + rnd() * 30 : 10 + rnd() * 26;
      cl.push({
        x: base.center.x + Math.sin(ang) * rr,
        y: behind ? -5 + rnd() * 6 : -9 + rnd() * 5,
        z: base.center.z - Math.cos(ang) * rr,
        s: 14 + rnd() * 18,
        r: rnd() * 6.28,
        a: 0.7 + rnd() * 0.3,
      });
    }
  }
  // keep the space round each find clear, so nothing veils it
  const plinths = path.landings.filter((L) => !L.top).map((L) => new THREE.Vector3(L.plinth.x, L.y + 1.6, L.plinth.z));
  const clear = cl.filter((c) => plinths.every((p) => Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > c.s * 0.6 + 6));
  const clouds = makeClouds(scene, cloudTex, clear);
  clouds.mat.uniforms.uSun.value.copy(sunDir);
  clouds.mat.uniforms.uPartC.value.copy(summit.center);
  const cloudOrder = { off: clouds.mesh.geometry.attributes.aOff, prm: clouds.mesh.geometry.attributes.aPrm, frame: 0 };
  const motes = makeMotes(scene, tier.motes);
  motes.mat.uniforms.uSun.value.copy(sunDir);
  motes.mat.uniforms.uPx.value = tier.dpr;
  const storm = makeStorm(scene, '/media/storm.mp4');
  // the angels' battle, far off in the sky as you climb (Fred's footage, looped back and forth)
  let angelsDone = false; // the battle plays once, then it's gone
  const angelsFilm = makeStorm(scene, '/media/angels.mp4', {
    size: 84, dist: 150, yawOffset: -0.22, follow: 0.35, order: 1, // drawn over the mist sprites, with its own clouds and haze to sit in them
    height: 72, // high enough to clear the stairs rising ahead
  });
  angelsFilm.video.loop = false;
  angelsFilm.video.addEventListener('ended', () => { angelsDone = true; });
  const STORM = { k: 0, idle: 0, flash: 0, nextBolt: 3 };
  const rainFx = makeRain(scene, tier.level === 'low' ? 700 : tier.level === 'mid' ? 1300 : 2200);
  if (qs.get('storm')) { STORM.k = 1; STORM.idle = 100; }
  const stormFog = new THREE.Color('#231c26'), stormZen = new THREE.Color('#120f18'), stormHor = new THREE.Color('#5a2b33');
  const stormLit = new THREE.Color('#5b5260'), stormShade = new THREE.Color('#1c1820'), stormSun = new THREE.Color('#9a8cc0');
  const birds = makeBirds(scene, new THREE.Vector3(summit.center.x, seaY, summit.center.z));

  // ---------- the six finds ----------
  const makers = { career: compass, mayor: meter, fsu, lobola: cow, podium: mic, camcat: cameraRelic };
  const finds = {};
  path.landings.forEach((L) => {
    if (L.top) return;
    const f = makers[L.id]({ stone: stairs.mat });
    f.group.position.set(L.plinth.x, L.y + 1.62, L.plinth.z);
    // turn to face the walk in, a little toward where you stand
    const toC = new THREE.Vector3().subVectors(L.center, L.plinth);
    f.group.rotation.y = Math.atan2(toC.x, toC.z);
    f.landing = L;
    scene.add(f.group);
    finds[L.id] = f;
  });
  const hitList = Object.values(finds).map((f) => f.hit);

  // ---------- post ----------
  let post = tier.post ? makePost(renderer, scene, camera, tier) : null;
  // the room's panels are drawn on canvases: let the fonts arrive first (but never wait long)
  try {
    await Promise.race([
      Promise.all(['600 56px Sora', '500 30px "Inter Variable"', '500 22px "JetBrains Mono"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch (e) {}
  const hub = makeHub(renderer, tier, font);
  // the vision ride is a rendered film (Blender, real Joburg CBD); loaded when someone starts walking toward it
  const film = $('vision-film'), vf = $('vf'), vfBg = $('vf-bg');
  // an upright screen gets the portrait cut, a wide one the landscape cut
  const filmSrc = () => (innerHeight > innerWidth ? '/media/vision-joburg-portrait.mp4' : '/media/vision-joburg.mp4');
  function loadFilm() {
    const src = filmSrc();
    if (vf.getAttribute('src') === src) return;
    vf.src = src; vfBg.src = src; vf.load(); vfBg.load();
  }
  let visionOn = false, visionEnded = false, nextWhoosh = 0;

  // ---------- atmosphere by height: dawn mist, inside the cloud, into the light ----------
  const K = [
    { h: 0.0, fog: '#5d6774', dens: 0.024, mix: 0.82, sun: 0.9, sunC: '#ffd7ae', env: 0.45, hemi: 0.35, exp: 1.0, rays: 0.55, wind: 0.45, cLit: '#e9edf2', cShade: '#7b8592', zen: '#5a7aa8', hor: '#d9c3ae', motes: 0.6, lift: 0 },
    { h: 0.38, fog: '#848b95', dens: 0.026, mix: 0.82, sun: 1.6, sunC: '#ffdcb0', env: 0.6, hemi: 0.4, exp: 1.02, rays: 0.8, wind: 0.6, cLit: '#f4f1ec', cShade: '#959aa2', zen: '#5d7fb0', hor: '#e8ccb0', motes: 0.9, lift: 0 },
    { h: 0.7, fog: '#c9c6c1', dens: 0.034, mix: 0.92, sun: 1.8, sunC: '#ffe4c0', env: 0.8, hemi: 0.5, exp: 1.04, rays: 0.95, wind: 0.75, cLit: '#ffffff', cShade: '#b3b4b6', zen: '#6a8cbd', hor: '#f0d8bc', motes: 1.0, lift: 0.01 },
    { h: 0.86, fog: '#e2d6c6', dens: 0.02, mix: 0.6, sun: 2.8, sunC: '#ffdcae', env: 0.95, hemi: 0.55, exp: 1.0, rays: 0.85, wind: 0.85, cLit: '#fffaf2', cShade: '#c9c2b8', zen: '#4f7fc4', hor: '#f6d7b2', motes: 1.0, lift: 0.01 },
    { h: 1.0, fog: '#f3e3cf', dens: 0.009, mix: 0.12, sun: 3.4, sunC: '#ffe0b4', env: 1.05, hemi: 0.6, exp: 0.98, rays: 0.7, wind: 0.7, cLit: '#ffffff', cShade: '#c8c3bd', zen: '#3e74c2', hor: '#f8dcbb', motes: 0.7, lift: 0.015 },
  ];
  const colKeys = ['fog', 'sunC', 'cLit', 'cShade', 'zen', 'hor'];
  K.forEach((k) => colKeys.forEach((c) => (k[c] = new THREE.Color(k[c]))));
  const A = {};
  colKeys.forEach((c) => (A[c] = new THREE.Color()));
  function atmos(h) {
    h = clamp(h, 0, 1);
    let i = 0;
    while (i < K.length - 2 && h > K[i + 1].h) i++;
    const a = K[i], b = K[i + 1];
    const t = sm(a.h, b.h, h);
    for (const k of Object.keys(a)) {
      if (k === 'h') continue;
      if (colKeys.includes(k)) A[k].copy(a[k]).lerp(b[k], t);
      else A[k] = lerp(a[k], b[k], t);
    }
    return A;
  }

  // ---------- input: scroll, swipe, keys ----------
  const total = path.total;
  let u = 0, uT = 0;
  let mode = 'intro';
  let lastInput = -10;
  let dragging = false, dragY = 0, dragX = 0, dragStartY = 0, dragStartX = 0, dragT = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let tNow = 0;
  const startAt = qs.get('at');
  if (startAt) {
    const L = path.landings.find((l) => l.id === startAt);
    if (L) u = uT = L.u;
  }
  if (qs.get('u')) u = uT = parseFloat(qs.get('u'));

  // magnetic landings: arriving at a find holds you there, facing it,
  // until you swipe on with some intent
  const cap = { id: null, esc: 0, left: null };
  const releaseCap = () => { if (cap.id) cap.left = cap.id; cap.id = null; cap.esc = 0; };
  const push = (du) => {
    if (mode !== 'walk') return;
    lastInput = tNow;
    if (cap.id) {
      cap.esc += du;
      if (Math.abs(cap.esc) < 1.3) return;
      du = cap.esc;
      releaseCap();
    }
    uT = clamp(uT + du, 0, total);
  };
  // free look: how far you've turned your head from the way the stairs run
  const look = { yaw: 0, pitch: 0 };
  let glide = 0; // metres a second still to coast after a swipe
  const samples = []; // recent swipe positions, for the speed of the flick
  let axis = null; // 'climb', 'look' or 'free', decided by the first move of each gesture
  // phones: locked = swipes climb (sideways still turns your head); unlocked = you only look around
  const coarse = matchMedia('(pointer: coarse)').matches;
  let locked = true;
  let recenter = false;
  const lockBtn = $('lock'), centerBtn = $('center');
  if (coarse) lockBtn.hidden = false;
  const setLock = (v) => {
    locked = v;
    lockBtn.setAttribute('aria-pressed', String(v));
    lockBtn.querySelector('span').textContent = v ? 'Climbing' : 'Looking around';
    $('hint').textContent = v ? 'Swipe down to climb · tap Climbing to look around' : 'Drag to look around · tap Looking to climb again';
    $('hint').classList.remove('gone');
    hintAt = tNow;
    glide = 0;
  };
  let hintAt = -10;
  lockBtn.addEventListener('click', () => setLock(!locked));
  centerBtn.addEventListener('click', () => { recenter = true; });
  const SENS = 0.018; // metres climbed per pixel of swipe
  addEventListener('wheel', (e) => {
    if (mode !== 'walk') return;
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    const dx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
    // scroll down climbs; a sideways trackpad swipe looks around
    if (Math.abs(dx) > Math.abs(dy)) look.yaw += dx * 0.004;
    else { glide = 0; push(clamp(dy, -160, 160) * 0.008); }
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (mode !== 'walk' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      look.yaw += e.key === 'ArrowLeft' ? -0.35 : 0.35;
      return;
    }
    if (['ArrowDown', ' ', 'PageDown', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      const fwd = ['ArrowDown', ' ', 'PageDown'].includes(e.key) ? 1 : -1;
      // jump to the next or previous find
      const next = fwd > 0 ? path.landings.find((L) => L.u > uT + 0.3) : [...path.landings].reverse().find((L) => L.u < uT - 0.3);
      releaseCap();
      uT = next ? next.u : fwd > 0 ? total : 0;
      glide = 0;
      lastInput = tNow;
    }
  });
  const stage = renderer.domElement;
  // Phones: use touch events directly, and claim them, so the browser (or an app's
  // in-app browser sheet) never takes the swipe. One finger climbs or looks;
  // a pinch is also read as climbing: pinch in to climb, spread to go back.
  let pinch = null;
  const inPanel = (el) => el && el.closest && el.closest('#room, #finale, #intro, #holo, #hubbar, button, a, input, textarea');
  const tfake = (t) => ({ clientX: t.clientX, clientY: t.clientY, pointerType: 'touch', pointerId: t.identifier });
  document.addEventListener('touchstart', (e) => {
    if (inPanel(e.target)) return;
    e.preventDefault();
    if (mode === 'hub') return; // the room reads pointer events itself
    if (e.touches.length === 2) {
      // a second finger turns the gesture into a pinch
      dragging = false;
      const [p, q] = e.touches;
      pinch = { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) };
      return;
    }
    if (e.touches.length === 1) startDrag(tfake(e.touches[0]));
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (inPanel(e.target) && !dragging && !pinch) return;
    e.preventDefault();
    if (mode === 'hub') return;
    if (pinch && e.touches.length >= 2) {
      const [p, q] = e.touches;
      const d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      if (mode === 'walk') { glide = 0; push(-(d - pinch.d) * 0.035); }
      pinch.d = d;
      return;
    }
    if (e.touches.length === 1) moveDrag(tfake(e.touches[0]));
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    if (pinch) { if (e.touches.length < 2) pinch = null; return; }
    const t = e.changedTouches[0];
    if (t && dragging) endDrag(tfake(t), false);
  }, { passive: false });
  document.addEventListener('touchcancel', (e) => {
    pinch = null;
    const t = e.changedTouches[0];
    if (t && dragging) endDrag(tfake(t), true);
  }, { passive: false });
  // no page zoom
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault(), { passive: false }));

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || mode === 'hub') return; // touches are handled above
    startDrag(e);
  });
  function startDrag(e) {
    dragging = true;
    axis = null;
    dragY = dragStartY = e.clientY;
    dragX = dragStartX = e.clientX;
    dragT = performance.now();
    glide = 0;
    samples.length = 0;
    samples.push([performance.now(), e.clientY]);
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!dragging) setLean(e);
    else moveDrag(e);
  });
  function moveDrag(e) {
    if (!dragging) return;
    const dy = e.clientY - dragY;
    const dx = e.clientX - dragX;
    dragY = e.clientY;
    dragX = e.clientX;
    if (!axis) {
      const ty = e.clientY - dragStartY, tx = e.clientX - dragStartX;
      if (Math.hypot(tx, ty) < 7) return;
      // mouse drags and unlocked phones only look; a locked phone climbs on up-down swipes
      if (e.pointerType === 'mouse' || !locked) axis = 'free';
      else axis = Math.abs(tx) > Math.abs(ty) * 1.1 ? 'look' : 'climb';
    }
    if (axis === 'climb') {
      // finger down climbs, finger up goes back down; the distance you swipe is the distance you climb
      push(dy * SENS);
      const now = performance.now();
      samples.push([now, e.clientY]);
      while (samples.length > 2 && now - samples[0][0] > 90) samples.shift();
    } else {
      // drag the view: pull right to look left, like turning your head
      look.yaw -= dx * 0.0038; // drag the view round, gently
      if (axis === 'free') look.pitch = clamp(look.pitch + dy * 0.004, -0.6, 0.7);
      recenter = false;
      lastInput = tNow;
    }
  }
  const endDrag = (e, cancelled) => {
    if (!dragging) return;
    dragging = false;
    const moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
    if (!cancelled && moved < 8 && performance.now() - dragT < 500) { tap(e); return; }
    if (axis === 'climb' && samples.length > 1) {
      // a quick flick carries you on, a slow drag stops where you let go
      const [t0, y0] = samples[0];
      const [t1, y1] = samples[samples.length - 1];
      const ms = Math.max(16, t1 - t0);
      if (performance.now() - t1 < 80) glide = clamp(((y1 - y0) / ms) * 1000 * SENS, -9, 9);
    }
  };
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') endDrag(e, false); });
  addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') endDrag(e, true); });
  function setLean(e) {
    lean.tx = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
    lean.ty = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1);
  }
  document.addEventListener('mouseleave', () => { lean.tx = 0; lean.ty = 0; });

  const ray = new THREE.Raycaster();
  function tap(e) {
    if (mode !== 'walk') return;
    const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObjects(hitList, false)[0];
    if (hit && hit.distance < 14) {
      const f = finds[hit.object.userData.id];
      f.poke();
      // walk to it first if it's far, then open
      if (Math.abs(f.landing.u - u) > 1.2) { uT = f.landing.u; lastInput = tNow; pendingOpen = f.landing.id; }
      else openRoom(f.landing.id);
    }
  }
  let pendingOpen = null;

  // ---------- UI ----------
  const dock = $('dock'), chip = $('chip'), trackEl = $('track');
  const stopsUI = [...ORDER, 'summit'];
  stopsUI.forEach((id) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', id === 'summit' ? 'The top' : APPS[id].name);
    b.addEventListener('click', () => {
      const L = path.landings.find((l) => l.id === id);
      if (L) { releaseCap(); uT = L.u; lastInput = tNow; }
    });
    trackEl.appendChild(b);
  });
  let chipId = null;
  chip.classList.add('away');
  function setChip(id) {
    if (id === chipId) return;
    chipId = id;
    if (!id || id === 'summit') { chip.classList.add('away'); return; }
    const a = APPS[id];
    $('chip-no').textContent = a.no;
    $('chip-name').textContent = a.name;
    $('chip-line').textContent = a.line;
    const live = $('chip-live');
    if (a.url) { live.href = a.url; live.hidden = false; } else live.hidden = true;
    chip.classList.remove('away');
  }
  $('chip-go').addEventListener('click', () => chipId && openRoom(chipId));

  function openRoom(id) {
    const a = APPS[id];
    pendingOpen = null;
    $('room-over').textContent = `No. ${a.no} · ${a.kind}`;
    $('room-name').textContent = a.name;
    $('room-tag').textContent = a.tagline;
    $('room-pitch').textContent = a.pitch;
    const ul = $('room-feats');
    ul.innerHTML = '';
    a.feats.forEach((f) => { const li = document.createElement('li'); li.textContent = f; ul.appendChild(li); });
    const tryA = $('room-try');
    tryA.textContent = a.tryLabel;
    if (a.url) { tryA.href = a.url; tryA.target = '_blank'; }
    else { tryA.href = mailto(`vaib: ${a.name} demo`, `Hi vaib,\n\nI'd like to see a demo of ${a.name}.\n\n`); tryA.removeAttribute('target'); }
    $('room-talk').href = mailto(`vaib: ${a.name}`, `Hi vaib,\n\nI found ${a.name} on the stairway and want to talk about it.\n\n`);
    $('room-note').textContent = a.note || '';
    const clip = $('room-clip');
    if (a.clip) { clip.src = a.clip; clip.hidden = false; const pr = clip.play(); if (pr && pr.catch) pr.catch(() => {}); }
    else { clip.pause(); clip.removeAttribute('src'); clip.hidden = true; }
    mode = 'room';
    document.body.classList.add('in-panel');
    $('room').hidden = false;
    requestAnimationFrame(() => $('room').classList.add('on'));
    sfx.whoosh(1.0, 0.25, true);
  }
  function closeRoom() {
    $('room').classList.remove('on');
    $('room-clip').pause();
    document.body.classList.remove('in-panel');
    setTimeout(() => { $('room').hidden = true; }, 500);
    mode = 'walk';
  }
  $('room-close').addEventListener('click', closeRoom);
  $('room').addEventListener('click', (e) => { if (e.target.id === 'room') closeRoom(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'room') closeRoom(); });

  // the top
  let arrived = false, partK = 0;
  function arrive() {
    if (arrived) return;
    arrived = true;
    sfx.arrive();
    $('finale').hidden = false;
    document.body.classList.add('at-top');
    requestAnimationFrame(() => $('finale').classList.add('on'));
    setChip(null);
  }
  function leaveTop() {
    arrived = false;
    document.body.classList.remove('at-top');
    $('finale').classList.remove('on');
  }
  $('finale-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = `Hi vaib,\n\n${f.get('what')}\n\n${f.get('name') || ''}`;
    location.href = mailto('vaib: build this for me', body);
  });
  $('finale-again').addEventListener('click', () => {
    leaveTop();
    glide = 0;
    // lift off into the light, white out, and wake at the foot of the stairs
    jump.k = 0;
    jump.kind = 'rise';
    mode = 'jump';
    sfx.whoosh(2.4, 0.4, true);
  });
  const jump = { k: -1 };
  $('home').addEventListener('click', (e) => {
    e.preventDefault();
    if (mode === 'room') closeRoom();
    leaveTop();
    if (u < 1.5 || jump.k >= 0) { uT = 0; return; }
    // leap off the side of the stairs, fall into the cloud, flash white, wake at the foot
    jump.k = 0;
    jump.kind = 'fall';
    jump.side = Math.random() < 0.5 ? -1 : 1;
    glide = 0;
    mode = 'jump';
    sfx.whoosh(1.8, 0.45, false);
  });
  function jumpStep(dt) {
    if (jump.k < 0) return;
    jump.k += dt / (jump.kind === 'rise' ? 2.4 : 1.7);
    const k = Math.min(1, jump.k);
    const fl = $('flash');
    const wStart = jump.kind === 'rise' ? 0.45 : 0.7;
    if (k > wStart) fl.style.opacity = String(Math.min(1, (k - wStart) / 0.3));
    if (jump.k >= 1 && !jump.reset) {
      jump.reset = true;
      u = uT = 0;
      prevU = 0;
      look.yaw = look.pitch = 0;
      frameCamera.first = undefined;
      jump.k = 1;
    }
    if (jump.reset) {
      // hold the white a beat, then let the world come back
      jump.hold = (jump.hold || 0) + dt;
      if (jump.hold > 0.35) {
        fl.style.transition = 'opacity 1.4s ease';
        fl.style.opacity = '0';
        mode = 'walk';
        lastInput = tNow;
        setTimeout(() => { fl.style.transition = ''; }, 1500);
        jump.k = -1; jump.reset = false; jump.hold = 0;
      }
    }
  }
  const muteBtn = $('mute');
  muteBtn.addEventListener('click', () => {
    const m = !sfx.isMuted();
    sfx.setMuted(m);
    muteBtn.setAttribute('aria-pressed', String(m));
    muteBtn.setAttribute('aria-label', m ? 'Sound on' : 'Sound off');
    muteBtn.querySelector('.mstate').textContent = m ? 'Off' : 'On';
  });

  $('credit').textContent = MUSIC.credit || '';
  // in-app browsers (TikTok, Instagram, Facebook) can steal swipes; suggest a real browser
  if (/TikTok|musical_ly|Bytedance|Instagram|FBAN|FBAV/i.test(navigator.userAgent)) $('inapp').hidden = false;

  // ---------- begin ----------
  let introK = 0; // the first slow move up to the bottom step
  let hubOn = false, firstClimb = true, holoOpen = false;
  const hubbar = $('hubbar'), hud = $('hud');
  const trans = { k: -1, kind: '', dur: 1 }; // dives between the room and the stairs
  // the first tap: wake the sound and the footage, then the room
  function enterRoom(withSound) {
    if (mode !== 'intro') return;
    if (withSound) { sfx.initAudio(); sfx.resume(); sfx.start(); sfx.music(MUSIC.url); }
    else { sfx.setMuted(true); muteBtn.setAttribute('aria-pressed', 'true'); muteBtn.querySelector('.mstate').textContent = 'Off'; }
    // wake the footage inside the tap, so phones allow it later, then hold it until the climb
    { const v = angelsFilm.video; const p = v.play(); if (p && p.then) p.then(() => { v.pause(); v.currentTime = 0; }).catch(() => {}); }
    $('intro').classList.add('gone');
    setTimeout(() => { $('intro').hidden = true; }, 1300);
    showHub(true);
    $('cta').hidden = false;
    setTimeout(loadModels, 6000); // fetch the finds while they look around the room
  }
  const hubDpr = Math.min(window.devicePixelRatio || 1, tier.level === 'low' ? 1.5 : 2);
  function hiRes(on) {
    renderer.setPixelRatio(on ? hubDpr : tier.dpr);
    renderer.setSize(innerWidth, innerHeight);
    if (on) hub.resize(hubDpr);
    else if (post) post.setSize(innerWidth, innerHeight);
  }
  function showHub(first) {
    mode = 'hub';
    hiRes(true);
    hubOn = true;
    hub.setZoom(0);
    hub.powerUp();
    hud.hidden = false;
    hud.classList.add('inhub');
    dock.hidden = true;
    hubbar.hidden = false;
    hubbar.classList.remove('off');
    requestAnimationFrame(() => hubbar.classList.add('on'));
    setHubBar(true);
    sfx.hubSound(true);
    sfx.rain(0);
    sfx.whoosh(first ? 2.2 : 1.4, 0.28, true);
    $('cta').classList.add('inhub');
  }
  // into the stairway
  function begin() {
    hubOn = false;
    hiRes(false);
    hubbar.hidden = true;
    hubbar.classList.remove('on');
    hud.classList.remove('inhub');
    sfx.hubSound(false);
    loadModels();
    $('cta').classList.remove('inhub');
    dock.hidden = false;
    mode = 'walk';
    if (firstClimb) introK = 0.0001;
    firstClimb = false;
    lastInput = tNow;
    if (coarse) setLock(true);
  }
  // ---- the room's controls ----
  let hubShown = -1;
  function setHubBar(force) {
    const i = hub.focus;
    if (i === hubShown && !force) return;
    if (hubShown >= 0 && !force) sfx.tick(0.9);
    hubShown = i;
    const o = OPTIONS[i];
    $('hub-no').textContent = `${String(i + 1).padStart(2, '0')} / ${String(OPTIONS.length).padStart(2, '0')}`;
    $('hub-name').textContent = o.name;
    $('hub-line').textContent = o.line;
    $('hub-go').textContent = o.id === 'stairs' ? 'Begin the climb' : 'Open';
  }
  function openOption(i) {
    if (!hubOn || trans.k >= 0 || holoOpen) return;
    const o = OPTIONS[i];
    sfx.tick(1, true);
    if (o.id === 'vision') {
      // walk into the word: its light grows until there's nothing but white
      loadFilm();
      // the panels move aside and you walk toward the word yourself
      walkV.on = true; walkV.w = 0; walkV.aside = 0; walkV.fired = false;
      hubbar.classList.add('off');
      $('cta').hidden = true;
      $('walk-hint').textContent = coarse ? 'Swipe down to move forward' : 'Scroll down to move forward';
      $('walk-hint').hidden = false;
      $('vision-skip').hidden = false;
      requestAnimationFrame(() => $('walk-hint').classList.add('on'));
      sfx.whoosh(1.4, 0.25, true);
      return;
    }
    if (o.id === 'stairs') {
      // dive through the panel into a white light, wake at the foot of the stairs
      trans.k = 0; trans.kind = 'in'; trans.dur = 1.5;
      hubbar.classList.add('off');
      sfx.whoosh(1.6, 0.42, true);
      return;
    }
    openHolo(o.id);
  }
  let holoPrev = null;
  function openHolo(id) {
    holoOpen = true;
    if (!hubOn && mode !== 'panel') { holoPrev = mode; mode = 'panel'; glide = 0; }
    document.body.classList.add('in-panel');
    const body = $('holo-body');
    if (id === 'apps') {
      $('holo-over').textContent = 'Our apps';
      $('holo-title').textContent = 'Five apps, ready to see';
      body.innerHTML = ORDER.map((k) => { const a = APPS[k];
        const live = a.url ? `<a href="${a.url}" target="_blank" rel="noopener">Try it live</a>` : `<a href="${mailto(`vaib: ${a.name} demo`, `Hi vaib,\n\nI'd like to see a demo of ${a.name}.\n\n`)}">${a.tryLabel}</a>`;
        return `<div class="appcard"><small class="no">${a.no}</small><b>${a.name}</b><span>${a.line}</span><div class="acts">${live}<button type="button" class="ghost2" data-see="${k}">See it</button></div></div>`; }).join('')
        + `<div class="row"><button class="hgo" type="button" data-go="quote">Get a quote</button></div>`;
      body.querySelectorAll('[data-see]').forEach((b) => b.addEventListener('click', () => seeApp(b.dataset.see)));
    } else if (id === 'quote') {
      // a little joke first: a famous quote, then the real thing
      const Q = [
        ['Well begun is half done.', 'Aristotle'],
        ['Fortune favours the bold.', 'Virgil'],
        ['Knowledge is power.', 'Francis Bacon'],
        ['The secret of getting ahead is getting started.', 'Mark Twain, they say'],
        ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci, supposedly'],
      ];
      const [qt, who] = Q[Math.floor(Math.random() * Q.length)];
      $('holo-over').textContent = 'Get a quote';
      $('holo-title').textContent = 'Here you go:';
      body.innerHTML = `<div class="joke-wrap"><blockquote class="joke" id="joke">"${qt}"<cite>${who}</cite></blockquote></div>`
        + `<p class="joke-hint" id="joke-hint">${coarse ? 'Swipe it away' : 'Drag or click it away'} <span aria-hidden="true">→</span></p>`
        + `<p class="kid" id="kid">Kidding. Let's get you a real one.</p>`;
      sfx.tick(0.7);
      // the quote stays until the visitor swipes it away (a click does it too with a mouse)
      const jk = $('joke');
      let done = false, drag = null;
      const go = () => { if (done || !holoOpen) return; done = true; openHolo('quote-form'); };
      const fling = (dir) => {
        if (jk.classList.contains('gone')) return;
        jk.style.transition = 'transform .45s cubic-bezier(.4,0,.6,1), opacity .45s';
        jk.style.transform = `translateX(${dir * 120}vw) rotate(${dir * 14}deg)`;
        jk.style.opacity = '0';
        jk.classList.add('gone');
        $('joke-hint').classList.add('off');
        sfx.whoosh(1.2, 0.18, dir > 0);
        setTimeout(() => { const k = $('kid'); if (k && !done) { k.classList.add('on'); sfx.tick(0.6, true); } }, 300);
        setTimeout(go, 1600);
      };
      jk.addEventListener('pointerdown', (e) => {
        if (jk.classList.contains('gone')) return;
        drag = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, type: e.pointerType };
        jk.setPointerCapture(e.pointerId);
        jk.style.transition = 'none';
      });
      jk.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        jk.style.transform = `translate(${dx}px, ${dy * 0.3}px) rotate(${dx * 0.04}deg)`;
        jk.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 500));
      });
      const release = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        const v = Math.abs(dx) / Math.max(1, performance.now() - drag.t);
        const type = drag.type; drag = null;
        if (Math.abs(dx) > 70 || (v > 0.5 && Math.abs(dx) > 25)) return fling(Math.sign(dx));
        if (dy < -90) return fling(1);
        if (type === 'mouse' && Math.abs(dx) < 6 && Math.abs(dy) < 6) return fling(1);
        jk.style.transition = 'transform .35s var(--ease), opacity .35s';
        jk.style.transform = ''; jk.style.opacity = '';
      };
      jk.addEventListener('pointerup', release);
      jk.addEventListener('pointercancel', release);
      jk.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); fling(1); } });
      jk.tabIndex = 0;
    } else if (id === 'quote-form') {
      $('holo-over').textContent = 'Get a quote';
      $('holo-title').textContent = 'Tell us what you need';
      body.innerHTML = `<p class="t">Describe the app or the problem, and we'll come back to you with a plan and a price.</p>
        <form id="holo-form"><label class="sr" for="hf-msg">What you need</label><textarea id="hf-msg" rows="4" required placeholder="An app that books my clients and sends reminders…"></textarea>
        <label class="sr" for="hf-name">Your name</label><input id="hf-name" autocomplete="name" placeholder="Your name" />
        <div class="row"><button class="hgo" type="submit">Send for a quote</button></div></form>
        <p class="note">This opens your email app with your request to Fred@vaib.co.za.</p>`;
    } else if (id === 'about') {
      $('holo-over').textContent = 'About';
      $('holo-title').textContent = 'Built by builders';
      body.innerHTML = `<p class="t">vaib is made by people who build AI platforms.</p>
        <p class="t">We don't believe AI will mean fewer builders. We believe it will mean far more, because now anyone can build, and everyone should.</p>
        <p class="t">We made this site to show you what we're building. If you'd like us to build with you, send us a message.</p>
        <div class="row"><button class="hgo" type="button" data-go="contact">Send us a message</button><button class="hgo ghost" type="button" data-go="stairs">See what we build</button></div>`;
    } else if (id === 'contact') {
      $('holo-over').textContent = 'Contact';
      $('holo-title').textContent = 'Talk to us';
      body.innerHTML = `<a class="mail" href="${mailto('vaib: hello')}">Fred@vaib.co.za</a>
        <form id="holo-form"><label class="sr" for="hf-name">Your name</label><input id="hf-name" autocomplete="name" placeholder="Your name" />
        <label class="sr" for="hf-msg">Message</label><textarea id="hf-msg" rows="4" required placeholder="What's on your mind?"></textarea>
        <div class="row"><button class="hgo" type="submit">Send to us</button></div></form>
        <p class="note">This opens your email app with your note to Fred@vaib.co.za.</p>`;
    } else {
      $('holo-over').textContent = 'Build with us';
      $('holo-title').textContent = 'What should we build for you?';
      body.innerHTML = `<form id="holo-form"><label class="sr" for="hf-msg">Your idea</label><textarea id="hf-msg" rows="4" required placeholder="A bot that answers my customers on WhatsApp…"></textarea>
        <label class="sr" for="hf-name">Your name</label><input id="hf-name" autocomplete="name" placeholder="Your name" />
        <div class="row"><button class="hgo" type="submit">Send to us</button></div></form>
        <p class="note">This opens your email app with your note to Fred@vaib.co.za.</p>`;
    }
    const form = $('holo-form');
    if (form) form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('hf-name').value.trim(), msg = $('hf-msg').value.trim();
      const subj = id === 'build' ? 'vaib: build this for me' : id === 'quote-form' ? 'vaib: quote request' : 'vaib: hello';
      location.href = mailto(subj, `Hi vaib,\n\n${msg}\n\n${name}`);
    });
    body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
      closeHolo();
      const i = OPTIONS.findIndex((o) => o.id === b.dataset.go);
      if (i < 0) { setTimeout(() => openHolo(b.dataset.go), 250); return; }
      hub.goTo(i);
      if (b.dataset.go === 'stairs') setTimeout(() => openOption(i), 350);
      else setTimeout(() => openHolo(b.dataset.go), 250);
    }));
    hubbar.classList.add('off');
    $('holo').hidden = false;
    requestAnimationFrame(() => $('holo').classList.add('on'));
  }
  function closeHolo() {
    holoOpen = false;
    document.body.classList.remove('in-panel');
    if (mode === 'panel') { mode = holoPrev || 'walk'; holoPrev = null; }
    $('holo').classList.remove('on');
    hubbar.classList.remove('off');
    setTimeout(() => { if (!holoOpen) $('holo').hidden = true; }, 450);
  }
  $('holo-close').addEventListener('click', closeHolo);
  $('holo').addEventListener('click', (e) => { if (e.target.id === 'holo') closeHolo(); });
  $('hub-prev').addEventListener('click', () => hub.step(-1));
  $('hub-next').addEventListener('click', () => hub.step(1));
  $('hub-go').addEventListener('click', () => openOption(hub.focus));
  $('quote').addEventListener('click', () => { if (mode === 'room') closeRoom(); if (!holoOpen) openHolo('quote'); });
  $('quote2').addEventListener('click', () => { closeMenu(); if (mode === 'room') closeRoom(); if (!holoOpen) openHolo('quote'); });
  // the one menu: back to the room, all apps, swipe mode, sound
  const moreBtn = $('more'), hudMenu = $('hudmenu');
  function closeMenu() { hudMenu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); }
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = hudMenu.hidden;
    hudMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open));
    sfx.tick(0.5);
  });
  document.addEventListener('pointerdown', (e) => { if (!hudMenu.hidden && !e.target.closest('#hudmenu, #more')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  $('allapps').addEventListener('click', () => { closeMenu(); if (mode === 'room') closeRoom(); if (!holoOpen) openHolo('apps'); });
  ['menu', 'mute'].forEach((id) => $(id).addEventListener('click', () => { if (id === 'menu') closeMenu(); }));
  $('skip').addEventListener('click', () => openHolo('apps'));
  // jump straight to one app's landing, from the room or the stairs
  if (qs.has("dbg")) window.__seeApp = (id) => seeApp(id);
  function seeApp(id) {
    const L = path.landings.find((l) => l.id === id);
    closeHolo();
    if (!L) return;
    // hold the visitor on that landing, turned to face its relic, from the moment they arrive
    const faceIt = () => {
      cap.id = L.id; cap.esc = 0; cap.left = null;
      glide = 0; uT = L.u;
      look.yaw = 0; look.pitch = 0; recenter = true;
      frameCamera.still = 1; frameCamera.cap = 1;
      introK = 1; // no drift-in from behind: arrive standing at the relic
    };
    if (hubOn) {
      u = uT = L.u; prevU = u;
      faceIt();
      frameCamera.first = undefined; // the first frame on the stairs snaps straight to the relic
      firstClimb = false;
      setTimeout(() => openOption(OPTIONS.findIndex((o) => o.id === 'stairs')), 300);
    } else { faceIt(); lastInput = tNow; }
  }
  // the walk toward the word, steered by the visitor; close enough, and the light takes over
  const walkV = { on: false, w: 0, shown: 0, aside: 0, fired: false };
  const walkBy = (d) => { if (!walkV.on || walkV.fired) return; walkV.w = clamp(walkV.w + d, 0, 1); if (walkV.w > 0.04) $('walk-hint').classList.remove('on'); };
  function walkStep(dt) {
    if (!walkV.on) return;
    walkV.aside = Math.min(1, walkV.aside + dt / 0.8);
    hub.setAside(walkV.aside * walkV.aside * (3 - 2 * walkV.aside));
    walkV.shown = damp(walkV.shown, walkV.w, 4, dt);
    const w = walkV.shown;
    hub.setWalk(w);
    const white = clamp((w - 0.5) / 0.32, 0, 1);
    const flash = $('flash');
    if (!walkV.fired) flash.style.opacity = String(white * white * white);
    if (!walkV.fired && walkV.w >= 0.82 && w >= 0.8) {
      walkV.fired = true;
      walkV.fireT = 0;
      sfx.whoosh(1.6, 0.4, true);
    }
    if (walkV.fired) {
      walkV.fireT += dt;
      walkV.w = 1;
      flash.style.opacity = '1';
      if (walkV.fireT > 0.5) {
        walkV.on = false;
        $('walk-hint').hidden = true;
        hub.setAside(0);
        startVision();
        trans.k = 0.8; trans.kind = 'vision'; trans.dur = 1.6; // fade the white away
      }
    }
  }
  function cancelWalk() {
    walkV.on = false;
    hub.setWalk(0); hub.setAside(0);
    $('flash').style.opacity = '0';
    $('walk-hint').hidden = true;
    $('vision-skip').hidden = true;
    hubbar.classList.remove('off');
    $('cta').hidden = false;
  }
  // the vision ride: a glass elevator up through the city of the future
  function startVision() {
    hubOn = false;
    hub.setWalk(0);
    hubbar.hidden = true;
    visionOn = true;
    visionEnded = false;
    mode = 'vision';
    loadFilm();
    film.hidden = false;
    for (const v of [vf, vfBg]) { try { v.currentTime = 0; } catch (e) {} const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    nextWhoosh = 3;
    $('cta').hidden = true;
    $('vision-skip').hidden = false;
    hud.classList.add('inhub');
  }
  function endVision() {
    visionOn = false;
    $('vision-skip').hidden = true;
    $('vision-end').classList.remove('on');
    setTimeout(() => { if (!visionOn) $('vision-end').hidden = true; }, 600);
    $('cta').hidden = false;
    trans.k = 0; trans.kind = 'out'; trans.dur = 1.0;
    mode = 'jump';
    setTimeout(() => { if (!visionOn) { film.hidden = true; vf.pause(); vfBg.pause(); } }, 450);
  }
  $('vision-skip').addEventListener('click', () => (walkV.on ? cancelWalk() : endVision()));
  $('vision-back').addEventListener('click', endVision);
  $('vision-quote').addEventListener('click', () => { endVision(); setTimeout(() => openHolo('quote'), 900); });
  // back to the room from the stairs
  $('menu').addEventListener('click', () => {
    if (mode === 'room') closeRoom();
    leaveTop();
    if (trans.k >= 0 || jump.k >= 0) return;
    glide = 0;
    trans.k = 0; trans.kind = 'out'; trans.dur = 1.0;
    mode = 'jump';
    sfx.whoosh(1.2, 0.35, false);
  });
  // swipe the ring round, tap a panel
  const hp = { down: false, x: 0, y: 0, lx: 0, moved: 0, id: null };
  stage.addEventListener('pointerdown', (e) => {
    if (walkV.on) { hp.down = true; hp.id = e.pointerId; hp.x = hp.lx = e.clientX; hp.y = hp.ly = e.clientY; hp.moved = 0; return; }
    if (visionOn) { hp.down = true; hp.id = e.pointerId; hp.x = hp.lx = e.clientX; hp.y = e.clientY; hp.moved = 0; return; }
    if (!hubOn || trans.k >= 0 || holoOpen) return;
    hp.down = true; hp.id = e.pointerId; hp.x = hp.lx = e.clientX; hp.y = e.clientY; hp.moved = 0;
  });
  addEventListener('pointermove', (e) => {
    if (walkV.on && hp.down && e.pointerId === hp.id) { walkBy((e.clientY - hp.ly) * 0.0022); hp.ly = e.clientY; return; }
    if (visionOn && hp.down && e.pointerId === hp.id) { hp.lx = e.clientX; return; }
    if (!hubOn) return;
    if (e.pointerType === 'mouse') hub.pointer((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2);
    if (!hp.down || e.pointerId !== hp.id) return;
    const dx = e.clientX - hp.lx;
    hp.lx = e.clientX;
    hp.moved = Math.max(hp.moved, Math.hypot(e.clientX - hp.x, e.clientY - hp.y));
    if (hp.moved > 6) hub.rotateBy(dx * (Math.PI * 2) / Math.max(700, innerWidth * 1.6));
  });
  const hubUp = (e, cancel) => {
    if (!hp.down || e.pointerId !== hp.id) return;
    hp.down = false;
    if (visionOn || walkV.on) return;
    if (!hubOn) return;
    if (!cancel && hp.moved <= 8) {
      const hit = hub.pick(e.clientX, e.clientY);
      if (hit && hit.card !== undefined) { if (hit.card === hub.focus) openOption(hit.card); else hub.goTo(hit.card); }
      else if (hit && hit.word) { hub.burst(); sfx.tick(1, true); }
    } else hub.settle();
  };
  addEventListener('pointerup', (e) => hubUp(e, false));
  addEventListener('pointercancel', (e) => hubUp(e, true));
  let wheelAt = 0;
  addEventListener('wheel', (e) => {
    if (walkV.on) { e.preventDefault(); walkBy(clamp(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, -120, 120) * 0.0012); return; }
    if (!hubOn || holoOpen) return;
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 8 || tNow - wheelAt < 0.45) return;
    wheelAt = tNow;
    hub.step(d > 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (walkV.on) { if (e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); walkBy(0.08); } else if (e.key === 'ArrowUp') walkBy(-0.08); else if (e.key === 'Escape') cancelWalk(); return; }
    if (!hubOn || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && holoOpen) { closeHolo(); return; }
    if (holoOpen) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); hub.step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); hub.step(-1); }
    else if (e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); openOption(hub.focus); }
  });
  // the dive, either way, with a white flash at its height
  function transStep(dt) {
    if (trans.k < 0) return;
    const prev = trans.k;
    trans.k += dt / trans.dur;
    const k = trans.k;
    const flash = $('flash');
    if (trans.kind === 'vision') {
      flash.style.opacity = String(Math.max(0, 1 - (k - 0.8) / 0.2));
    } else if (trans.kind === 'in') {
      hub.setZoom(Math.min(1, k / 0.7));
      flash.style.opacity = String(Math.max(0, Math.min(1, (k - 0.45) / 0.25)) * (k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3)));
      if (prev < 0.7 && k >= 0.7) begin();
    } else {
      flash.style.opacity = String(Math.min(1, k / 0.35) * (k < 0.5 ? 1 : Math.max(0, 1 - (k - 0.5) / 0.5)));
      if (prev < 0.4 && k >= 0.4) { dock.hidden = true; showHub(false); }
    }
    if (k >= 1) { trans.k = -1; flash.style.opacity = '0'; }
  }
  $('enter').disabled = false;
  progress(1);
  $('enter').addEventListener('click', () => enterRoom(true));
  $('enter-quiet').hidden = false;
  $('enter-quiet').addEventListener('click', () => enterRoom(false));
  if (qs.get('shot')) { enterRoom(false); begin(); introK = 1; }
  else if (qs.get('hub')) enterRoom(false);
  if (qs.get('vision')) { enterRoom(false); startVision(); const vt = parseFloat(qs.get('vision')); if (vt > 1) { vf.currentTime = vt; vfBg.currentTime = vt; } }

  // ---------- camera ----------
  const S = {};
  const eye = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let yaw = 0, pitch = 0.18, roll = 0;
  let lastStep = 0, distAcc = 0;
  let prevU = u;
  let spd = 0;
  sampleAt(path, u, S);
  yaw = Math.atan2(S.dir.x, -S.dir.z);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const tmp = new THREE.Vector3();
  const sunScreen = new THREE.Vector3();

  function frameCamera(dt, t) {
    // ease toward where the reader has scrolled to, with a speed limit
    // coasting after a flick, slowing like a body would
    if (Math.abs(glide) > 0.01 && mode === 'walk') {
      uT = clamp(uT + glide * dt, 0, total);
      glide *= Math.exp(-2.2 * dt);
      lastInput = tNow;
      if (uT <= 0 || uT >= total) glide = 0;
    } else glide = 0;
    if (mode === 'walk' && !cap.id) {
      // reaching a find's landing pulls you onto it and turns you to face it
      for (const L of path.landings) {
        if (L.top) continue;
        const d = Math.abs(u - L.u);
        if (cap.left === L.id) { if (d > 3) cap.left = null; continue; }
        if (d < 2.4) { cap.id = L.id; cap.esc = 0; uT = L.u; glide = 0; recenter = true; break; }
      }
    }
    if (pendingOpen && Math.abs(u - uT) < 0.15) openRoom(pendingOpen);
    const maxStep = 12 * dt;
    let next = damp(u, uT, reduceMotion ? 10 : dragging ? 9 : 5, dt);
    next = clamp(next, u - maxStep, u + maxStep);
    u = next;
    const du = u - prevU;
    prevU = u;
    spd = damp(spd, Math.abs(du) / Math.max(dt, 1e-3), 6, dt);
    const walkK = clamp(spd / 1.4, 0, 1);

    sampleAt(path, u, S);
    // footsteps: one for each step climbed; on flat ground every stride
    if (S.seg.type === 'flight') {
      const st = Math.floor(S.step + 0.5);
      if (st !== lastStep) { lastStep = st; sfx.footstep(0.25 + walkK * 0.4); }
    } else {
      distAcc += Math.abs(du);
      if (distAcc > 0.72) { distAcc = 0; sfx.footstep(0.2 + walkK * 0.3); }
    }
    // the body: step bob, side to side, breathing, the wind leaning on you
    const ph = (S.seg.type === 'flight' ? S.step : u / 0.72) * Math.PI;
    const bob = -Math.abs(Math.sin(ph)) * 0.05 * walkK;
    const swayX = Math.sin(ph * 0.5) * 0.015 * walkK;
    const breath = Math.sin(t * 1.15) * 0.008;
    const gust = Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1.3);
    const right = tmp.set(-S.dir.z, 0, S.dir.x);
    eye.copy(S.p);
    eye.y += 1.66 + bob + breath;
    eye.addScaledVector(right, swayX + lean.x * 0.08);

    // where to look: up the steps; at a landing, turn to the find
    let yawT = Math.atan2(S.dir.x, -S.dir.z);
    let pitchT = S.seg.type === 'flight' ? 0.2 : 0.06;
    let near = null, nearD = 1e9;
    for (const L of path.landings) {
      const d = Math.abs(u - L.u);
      if (d < nearD) { nearD = d; near = L; }
    }
    // held at a landing (or on the way to one from See it): that relic is the one to face
    if (cap.id) { const L = path.landings.find((l) => l.id === cap.id); if (L) { near = L; nearD = Math.abs(u - L.u); } }
    const w = sm(2.4, 0.5, nearD);
    // only turn to a find once you've stopped there; while climbing past, keep looking up the stairs
    // ...unless you're slowing in to it: then the view swings round to face it
    if (frameCamera.first === undefined) frameCamera.still = 1;
    frameCamera.still = damp(frameCamera.still || 0, walkK < 0.45 ? 1 : 0, walkK < 0.45 ? 2.2 : 5, dt);
    frameCamera.cap = damp(frameCamera.cap || 0, cap.id ? 1 : 0, cap.id ? 3.2 : 2, dt);
    const wf = Math.max(w * frameCamera.still, frameCamera.cap * sm(4, 1.2, nearD));
    if (near && !near.top) {
      const f = finds[near.id];
      tmp.copy(f.group.position).sub(eye);
      const yawF = Math.atan2(tmp.x, -tmp.z);
      const pitchF = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
      yawT = yawT + wrap(yawF - yawT) * wf;
      pitchT = lerp(pitchT, pitchF + 0.02, wf);
    } else if (near && near.top) {
      // at the top, lift your eyes to the open sky and the sun
      const yawS = Math.atan2(sunDir.x, -sunDir.z);
      yawT = yawT + wrap(yawS - yawT) * w * 0.9;
      pitchT = lerp(pitchT, 0.2, w);
    }
    // your own head turn rides on top; it eases back as you walk on or reach a find
    // turn freely all the way round; the angle is kept short so easing back takes the near way
    look.yaw = wrap(look.yaw);
    const relax = recenter ? 4 : walkK > 0.3 ? 0.5 + wf * 1.6 : 0;
    if (!dragging && relax > 0) { look.yaw = damp(look.yaw, 0, relax, dt); look.pitch = damp(look.pitch, 0, relax, dt); }
    if (recenter && Math.abs(look.yaw) < 0.02 && Math.abs(look.pitch) < 0.02) recenter = false;
    const turned = Math.abs(look.yaw) > 0.35 || Math.abs(look.pitch) > 0.3;
    if (centerBtn.hidden === turned) centerBtn.hidden = !turned;
    yawT += look.yaw - lean.x * 0.1;
    pitchT += look.pitch - lean.y * 0.06;
    // the intro: drift in from behind and below, slowly
    if (introK > 0 && introK < 1) {
      introK = Math.min(1, introK + dt / 3.8);
    }
    const ik = 1 - Math.pow(1 - introK, 3);
    eye.addScaledVector(S.dir, -(1 - ik) * 3.5);
    eye.y += -(1 - ik) * 0.8;
    pitchT += (1 - ik) * 0.25;

    lean.x = damp(lean.x, lean.tx, 2.2, dt);
    lean.y = damp(lean.y, lean.ty, 2.2, dt);
    if (frameCamera.first === undefined) { frameCamera.first = false; yaw = yawT; pitch = pitchT; }
    // the head follows the stairs' turns gently, a little slower while you climb
    const yawRate = dragging && !locked ? 8 : Math.max(lerp(2.6, 1.6, walkK), (frameCamera.cap || 0) * 3.4);
    yaw += wrap(yawT - yaw) * (1 - Math.exp(-yawRate * dt));
    pitch = damp(pitch, pitchT, 3.2, dt);
    if (qs.has("dbg")) window.__dbg = { cam: camera.position.toArray().map((v) => +v.toFixed(2)), rot: [camera.rotation.x, camera.rotation.y].map((v) => +v.toFixed(2)), fov: camera.fov, eye: eye.toArray().map((v) => +v.toFixed(2)), pitch, ik: introK, u, uT, cap: cap.id, wf, yaw, yawT, nearD, look: look.yaw, still: frameCamera.still, capK: frameCamera.cap };
    const rollT = -wrap(yawT - yaw) * 0.05 + gust * 0.004 + Math.sin(ph * 0.5) * 0.003 * walkK;
    roll = damp(roll, rollT, 3, dt);

    // mid-jump: out over the edge in an arc, then dropping fast, tipping forward
    if (jump.k >= 0 && !jump.reset && jump.kind === 'rise') {
      const k = Math.min(1, jump.k);
      const e2 = k * k * (3 - 2 * k);
      eye.addScaledVector(sunDir, e2 * 26);
      eye.y += e2 * 6;
      const sunPitch = Math.asin(sunDir.y), sunYaw = Math.atan2(sunDir.x, -sunDir.z);
      pitch = lerp(pitch, sunPitch, Math.min(1, k * 1.5) * 0.1);
      yaw += wrap(sunYaw - yaw) * Math.min(1, k * 1.5) * 0.08;
    } else if (jump.k >= 0 && !jump.reset) {
      const k = Math.min(1, jump.k);
      eye.addScaledVector(right, jump.side * (W_HALF + 1.2) * Math.min(1, k * 2.2));
      eye.y += Math.sin(Math.min(1, k * 2.5) * Math.PI) * 0.7 - Math.pow(Math.max(0, k - 0.25) / 0.75, 2) * 22;
      pitch = lerp(pitch, -1.1, Math.min(1, k * 1.4) * 0.12);
      yaw += jump.side * dt * 0.5 * k;
      roll = lerp(roll, jump.side * 0.35, 0.05);
    }
    camera.position.copy(eye);
    lookAt.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(lookAt);
    camera.rotateZ(roll);
    const portrait = camera.aspect < 1;
    const fovT = (portrait ? 66 : 52) + walkK * 2.5 + (near && near.top ? w * 4 : 0);
    camera.fov = damp(camera.fov, fovT, 3, dt);
    camera.updateProjectionMatrix();

    return { near, nearD, w, walkK, gust };
  }

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let shadowAcc = 0;
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (post) post.setSize(innerWidth, innerHeight);
    if (post) post.rays.uniforms.uAspect.value = camera.aspect;
    if (hubOn) hub.resize(hubDpr);
  }
  addEventListener('resize', resize);
  resize();

  const sortIdx = [];
  function sortClouds() {
    // draw the far clouds first so the near ones lie over them
    const off = cloudOrder.off.array, prm = cloudOrder.prm.array;
    const n = off.length / 3;
    if (!sortIdx.length) for (let i = 0; i < n; i++) sortIdx.push(i);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const d = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = off[i * 3] - cx, b = off[i * 3 + 1] - cy, c = off[i * 3 + 2] - cz; d[i] = a * a + b * b + c * c; }
    const idx = sortIdx.map((_, i) => i).sort((a, b) => d[b] - d[a]);
    const o2 = off.slice(), p2 = prm.slice();
    idx.forEach((src, k) => {
      off[k * 3] = o2[src * 3]; off[k * 3 + 1] = o2[src * 3 + 1]; off[k * 3 + 2] = o2[src * 3 + 2];
      p2.subarray(src * 4, src * 4 + 4).forEach((v, j) => (prm[k * 4 + j] = v));
    });
    cloudOrder.off.needsUpdate = true;
    cloudOrder.prm.needsUpdate = true;
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    tNow += dt;
    const t = tNow;
    transStep(dt);
    walkStep(dt);
    if (visionOn) {
      {
        const k = vf.duration ? vf.currentTime / vf.duration : 0;
        if (tNow > nextWhoosh && k > 0.15 && k < 0.85) { sfx.whoosh(0.9 + Math.random() * 0.8, 0.12 + Math.random() * 0.12, Math.random() < 0.5); nextWhoosh = tNow + 1.5 + Math.random() * 2.5; }
        if ((vf.ended || k >= 0.999) && !visionEnded) {
          visionEnded = true;
          sfx.chime(76); setTimeout(() => sfx.chime(83), 300);
          $('vision-end').hidden = false;
          requestAnimationFrame(() => $('vision-end').classList.add('on'));
        }
      }
      return;
    }
    if (hubOn) {
      hub.update(dt, t);
      setHubBar();
      hub.render(t);
      return;
    }
    jumpStep(dt);
    const st = frameCamera(dt, t);
    const h = clamp((camera.position.y - 1.6) / topY, 0, 1.05);
    const a = atmos(h);
    // mist rolls: the density breathes slowly so the light comes and goes
    const roll2 = 1 + Math.sin(t * 0.11) * 0.12 + Math.sin(t * 0.37 + 2) * 0.06;
    scene.fog.color.copy(a.fog);
    scene.fog.density = a.dens * roll2;
    renderer.toneMappingExposure = a.exp;
    scene.environmentIntensity = a.env;
    hemi.intensity = a.hemi;
    sun.color.copy(a.sunC);
    sun.intensity = a.sun * (0.85 + 0.15 * (1 - (roll2 - 1) * 4));
    // sun and its shadow box ride along with you
    sun.target.position.copy(camera.position);
    sun.position.copy(camera.position).addScaledVector(sunDir, 45);
    if (tier.shadows) {
      const sz = sc.right * 2 / tier.shadowSize;
      sun.position.x = Math.round(sun.position.x / sz) * sz;
      sun.position.z = Math.round(sun.position.z / sz) * sz;
    }
    const su = sky.mat.uniforms;
    sky.mesh.position.copy(camera.position);
    su.uFog.value.copy(a.fog);
    su.uFogMix.value = clamp(a.mix * roll2, 0, 1);
    su.uZenith.value.copy(a.zen);
    su.uHorizon.value.copy(a.hor);
    su.uBelow.value.copy(a.cLit).multiplyScalar(0.92);
    su.uSunCol.value.copy(a.sunC);
    su.uTime.value = t;
    // heaven burns brighter the higher you climb
    su.uSunPower.value = lerp(0.9, 1.7, sm(0.1, 1, h));
    const cu = clouds.mat.uniforms;
    cu.uTime.value = t;
    cu.uFog.value.copy(a.fog);
    cu.uFogD.value = a.dens * 0.55;
    cu.uLit.value.copy(a.cLit);
    cu.uShade.value.copy(a.cShade);
    cu.uSunCol.value.copy(a.sunC);
    cu.uWind.value.set(1, 0, 0.35).multiplyScalar(0.6 + a.wind);
    // part the clouds as you reach the top
    const partT = st.near && st.near.top ? st.w : 0;
    partK = damp(partK, partT, 0.9, dt);
    cu.uPart.value = partK;
    if ((cloudOrder.frame++ & 15) === 0) sortClouds();
    motes.mat.uniforms.uTime.value = t;
    motes.mat.uniforms.uCam.value.copy(camera.position);
    motes.mat.uniforms.uAmt.value = a.motes;
    motes.mat.uniforms.uWind.value.set(0.6, 0.05, 0.2).multiplyScalar(0.5 + a.wind);
    birds.update(t);
    birds.group.visible = h > 0.6;

    // the finds: animate the near ones, light the nearest
    Object.values(finds).forEach((f) => {
      const d = f.group.position.distanceTo(camera.position);
      if (d > 30) return;
      f.holder.position.y = f.stands ? 0 : Math.sin(t * 1.1 + f.landing.index) * 0.04; // standing finds stay on the stone
      f.update(t, dt, d < 12);
    });
    if (st.near && !st.near.top) {
      const f = finds[st.near.id];
      tmp.copy(camera.position).sub(f.group.position).normalize();
      findLight.position.copy(f.group.position).addScaledVector(tmp, 0.9);
      findLight.position.y += 0.5;
      findLight.intensity = damp(findLight.intensity, 3.2 * sm(6, 1, st.nearD), 4, dt);
    }
    // the chip names the find you're standing at
    if (mode === 'walk') {
      const at = st.near && st.nearD < 1.4 ? st.near.id : null;
      setChip(at);
      if (at && at !== frameCamera.lastAt) { if (at !== 'summit') sfx.chime(74 + (st.near.index % 3) * 2); }
      frameCamera.lastAt = at;
      if (st.near && st.near.top && st.nearD < 1.0) arrive();
      else if (arrived && st.nearD > 2.5) leaveTop();
    }
    const tabs = trackEl.children;
    let cur = -1;
    path.landings.forEach((L, i) => { if (u >= L.u - 1.4) cur = i; });
    for (let i = 0; i < tabs.length; i++) tabs[i].setAttribute('aria-selected', String(i === cur));
    if (u > 2 && tNow - hintAt > 4) $('hint').classList.add('gone');

    // ---------- the storm: stand still too long and the sky turns ----------
    if (mode === 'walk' && !arrived && st.walkK < 0.05) STORM.idle += dt; else STORM.idle = 0;
    const stormT = STORM.idle > 14 ? 1 : 0;
    STORM.k = damp(STORM.k, stormT, stormT ? 0.35 : 1.6, dt);
    // the foot of the stairs is dark and wet; the storm clears as you climb into the light
    const spook = 1 - sm(0.03, 0.24, h);
    const sk = Math.max(STORM.k, spook * 0.95);
    if (sk > 0.001) {
      scene.fog.color.lerp(stormFog, sk);
      scene.fog.density = lerp(scene.fog.density, 0.012, sk);
      su.uFog.value.lerp(stormFog, sk);
      su.uFogMix.value = lerp(su.uFogMix.value, 0.15, sk);
      su.uZenith.value.lerp(stormZen, sk);
      su.uHorizon.value.lerp(stormHor, sk);
      su.uBelow.value.lerp(stormShade, sk);
      su.uSunPower.value *= 1 - sk * 0.9;
      cu.uLit.value.lerp(stormLit, sk);
      cu.uShade.value.lerp(stormShade, sk);
      cu.uFog.value.lerp(stormFog, sk);
      cu.uSunCol.value.lerp(stormSun, sk * 0.7);
      motes.mat.uniforms.uAmt.value *= 1 - sk * 0.7;
      // lightning: a bright flicker now and then, thunder close behind
      STORM.nextBolt -= dt;
      if (sk > 0.5 && STORM.nextBolt <= 0) {
        STORM.flash = 1;
        STORM.nextBolt = STORM.k > 0.5 ? 2 + Math.random() * 5 : 3.5 + Math.random() * 6;
        sfx.thunder(0.3 + Math.random() * 1.2, 0.25 + Math.random() * 0.35);
      }
    }
    STORM.flash = Math.max(0, STORM.flash - dt * 3.5);
    const fl = STORM.flash * (0.6 + 0.4 * Math.sin(t * 60)) * sk;
    sun.intensity = lerp(sun.intensity, 0.25, sk) + fl * 3;
    sun.color.lerp(stormSun, sk);
    hemi.intensity = lerp(hemi.intensity, 0.18, sk) + fl * 1.2;
    scene.environmentIntensity = lerp(scene.environmentIntensity, 0.25, sk) + fl * 0.6;
    renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, 0.9, sk);
    storm.update(0, fl, camera, dt); // the dark sky is cloud and weather only
    const rk = sm(0.35, 0.8, sk);
    rainFx.update(rk, t, camera, fl);
    sfx.rain(mode === 'walk' || mode === 'jump' || mode === 'room' || mode === 'panel' ? rk : 0);
    // the battle shows through the middle of the climb, faint, and gives way to the storm
    const ak = sm(0.1, 0.25, h) * (1 - sm(0.9, 0.99, h)) * (1 - sk) * (mode === 'walk' || mode === 'jump' ? 1 : 0);
    angelsFilm.mat.uniforms.uHaze.value.copy(scene.fog.color);
    angelsFilm.mat.uniforms.uHazeAmt.value = lerp(0.3, 0.15, h);
    angelsFilm.opts.yawOffset = camera.aspect < 1 ? -0.1 : -0.3;
    angelsFilm.update(angelsDone ? 0 : ak * 0.85, 0, camera, dt);

    const g = sfx.update(t, { wind: lerp(a.wind, 1.1, sk), height: clamp(u / total, 0, 1), top: arrived }) || 0;

    if (post) {
      sunScreen.copy(camera.position).addScaledVector(sunDir, 500).project(camera);
      const r = post.rays.uniforms;
      r.uSun.value.set((sunScreen.x + 1) / 2, (sunScreen.y + 1) / 2);
      const facing = sunScreen.z < 1 ? 1 : 0;
      r.uOn.value = damp(r.uOn.value, facing, 4, dt);
      r.uAmt.value = a.rays * (0.85 + g * 0.15) * (1 - sk * 0.9);
      r.uThresh.value = lerp(1.0, 1.4, h);
      post.grade.uniforms.uLift.value.setScalar(a.lift);
      post.render(t);
    } else renderer.render(scene, camera);
  });
}
