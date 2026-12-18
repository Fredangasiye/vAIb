import * as THREE from 'three';
import { gsap } from 'gsap';
import { APPS, STOPS, mailto } from './apps.js';
import { buildWorld } from './world.js';
import { careerCompass, mayorMeter, fsuStudio, plot, myLobola, sharpPost } from './buildings.js';
import { makePost } from './post.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);

// ---------- fallback when there's no WebGL ----------
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
function showFallback() {
  $('intro').hidden = true;
  $('finale').hidden = true;
  const ul = $('fallback-list');
  Object.values(APPS).forEach((a) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${a.name}</b><p>${a.pitch}</p>`;
    const link = document.createElement('a');
    link.textContent = a.url ? `${a.tryLabel} →` : `${a.tryLabel} →`;
    link.href = a.url || mailto(`vaib: ${a.name} demo`);
    if (a.url) { link.target = '_blank'; link.rel = 'noopener'; }
    li.appendChild(link);
    ul.appendChild(li);
  });
  $('fallback').hidden = false;
}
if (!hasWebGL()) {
  showFallback();
} else {
  start();
}

function pickTier() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  let level = coarse ? 'mid' : 'high';
  if (mem <= 2 || cores <= 2) level = 'low';
  const forced = qs.get('q');
  if (forced === 'low' || forced === 'mid' || forced === 'high') level = forced;
  return tierFor(level);
}
function tierFor(level) {
  const dpr = window.devicePixelRatio || 1;
  if (level === 'high') return { level, dpr: Math.min(dpr, 2), shadows: true, shadowSize: 2048, bloom: true, post: true, msaa: 4 };
  if (level === 'mid') return { level, dpr: Math.min(dpr, 1.6), shadows: true, shadowSize: 1024, bloom: false, post: true, msaa: 0 };
  return { level, dpr: Math.min(dpr, 1), shadows: false, shadowSize: 512, bloom: false, post: false, msaa: 0, low: true };
}

function start() {
  let tier = pickTier();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: !tier.post, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060608');
  scene.fog = new THREE.Fog('#3b2b4c', 45, 150);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.15, 1200);

  const world = buildWorld(scene, tier);
  const B = {
    career: careerCompass(0),
    mayor: mayorMeter(13),
    fsu: fsuStudio(26),
    plotA: plot('plotA', 37),
    lobola: myLobola(49),
    sharp: sharpPost(61),
    plotB: plot('plotB', 72),
  };
  Object.values(B).forEach((b) => scene.add(b.group));
  const hitList = [B.lobola.cowHit, ...Object.values(B).map((b) => b.hit)];
  const hitOwner = new Map(Object.values(B).map((b) => [b.hit, b]));

  let post = tier.post ? makePost(renderer, scene, camera, tier) : null;

  // ---------- camera marks ----------
  const N = STOPS.length;
  const marks = {
    open: [[-17, 9, 25], [3, 2.6, -4]],
    career: [[0, 5.2, 16.5], [0, 3.6, -5]],
    mayor: [[13, 9.4, 20], [13, 10, -6]],
    fsu: [[26, 4.8, 16], [26, 3, -5]],
    plotA: [[37, 5.2, 15.5], [37, 2.8, -5]],
    lobola: [[49, 5.4, 15.5], [49, 2.1, -5]],
    sharp: [[61, 9.4, 20], [61, 8.8, -5]],
    plotB: [[72, 5.2, 15.5], [72, 2.8, -5]],
    reveal: [[104, 48, 54], [36, -1, -6]],
  };
  const v3 = (a) => new THREE.Vector3(...a);
  const posCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => v3(marks[s.id][0])), false, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => v3(marks[s.id][1])), false, 'centripetal');

  const pose = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 };
  const sm = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // The miniature view from above: the street as a model on the desk.
  function setPose(s, out) {
    const u = THREE.MathUtils.clamp(s / (N - 1), 0, 1);
    posCurve.getPoint(u, out.pos);
    tgtCurve.getPoint(u, out.tgt);
    const aspect = camera.aspect;
    if (aspect < 1) {
      const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
      const m = 1 + (1 / aspect - 1) * THREE.MathUtils.lerp(0.5, 0.25, r);
      out.pos.sub(out.tgt).multiplyScalar(m).add(out.tgt);
    }
    // swoop: rise and swing between stops instead of sliding flat
    const f = s - Math.floor(s);
    const arc = Math.sin(Math.PI * f) * (1 - THREE.MathUtils.clamp(s - (N - 2), 0, 1));
    out.pos.y += arc * 4.5;
    out.pos.z += arc * 3;
    out.fov = aspect < 1 ? 46 : 38;
    return out;
  }

  // Street level: you walk down the south pavement and turn to face each building.
  const LOOK_Y = { career: 4.6, mayor: 8.5, fsu: 3.3, plotA: 2.8, lobola: 2.6, sharp: 8, plotB: 2.8 };
  const EYE = 1.65;
  const standX = (st) => (st.id === 'open' ? -14 : st.id === 'reveal' ? 86 : st.x - 1.2);
  const tmpA = new THREE.Vector3();
  function walkPose(s, out) {
    const portrait = camera.aspect < 1;
    const i0 = THREE.MathUtils.clamp(Math.floor(s), 0, N - 2);
    const f = THREE.MathUtils.clamp(s - i0, 0, 1);
    const x = THREE.MathUtils.lerp(standX(STOPS[i0]), standX(STOPS[i0 + 1]), f);
    const iN = THREE.MathUtils.clamp(Math.round(s), 0, N - 1);
    const st = STOPS[iN];
    const d = Math.abs(s - iN);
    const hasB = LOOK_Y[st.id] !== undefined;
    const w = hasB ? sm(0.46, 0.08, d) : 0;
    const zWalk = 5.7;
    const zStop = portrait ? 8.6 : 8.2;
    out.pos.set(x, EYE, THREE.MathUtils.lerp(zWalk, zStop, w));
    // looking down the road, a little toward the shops
    tmpA.set(x + 30, 3.2, -0.5);
    if (hasB) out.tgt.set(st.x, LOOK_Y[st.id], -6.2);
    else out.tgt.copy(tmpA);
    out.tgt.lerp(tmpA, 1 - w);
    out.fov = portrait ? THREE.MathUtils.lerp(64, 70, w) : THREE.MathUtils.lerp(52, 50, w);
    return out;
  }

  const pA = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 };
  const pB = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 };
  let viewK = qs.get('view') === 'set' ? 1 : 0; // 0 street level, 1 from above
  function blendPose(a, b, k, out) {
    out.pos.lerpVectors(a.pos, b.pos, k);
    out.tgt.lerpVectors(a.tgt, b.tgt, k);
    out.fov = THREE.MathUtils.lerp(a.fov, b.fov, k);
    return out;
  }
  // Where the camera should be for position s along the street.
  function streetPose(s, out = pose) {
    walkPose(Math.min(s, N - 2), pA);
    setPose(s, pB);
    const k = ease(THREE.MathUtils.clamp(viewK, 0, 1));
    blendPose(pA, pB, k, out);
    if (k > 0 && k < 1) out.pos.y += Math.sin(Math.PI * k) * 10; // arc when switching views
    // the end: crane up off the street to see the whole set on the desk
    const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
    if (r > 0 && k < 1) {
      setPose(s, pB);
      const kr = ease(r);
      const ky = 1 - Math.pow(1 - r, 3); // rise first, then pull away
      const y = THREE.MathUtils.lerp(out.pos.y, pB.pos.y, ky);
      out.pos.lerp(pB.pos, kr);
      out.pos.y = y;
      out.tgt.lerp(pB.tgt, kr);
      out.fov = THREE.MathUtils.lerp(out.fov, pB.fov, kr);
    }
    return out;
  }

  // ---------- state ----------
  let mode = 'intro';
  let s = 0, sT = 0;
  let dropK = 1; // opening camera drop
  let revealState = 0; // 0 none, 1 playing, 2 done
  let moved = false;
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const fly = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), k: 0 };
  streetPose(0);
  camPos.copy(pose.pos);
  camTgt.copy(pose.tgt);

  // ---------- dock ----------
  const track = $('track');
  STOPS.forEach((st, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', st.label || APPS[st.id]?.name || st.id);
    b.addEventListener('click', () => go(i));
    track.appendChild(b);
  });
  let chipFor = -1;
  function updateDock() {
    const i = Math.round(s);
    const st = STOPS[i];
    [...track.children].forEach((b, k) => b.setAttribute('aria-selected', k === i ? 'true' : 'false'));
    const settled = Math.abs(s - i) < 0.3 && mode === 'street' && st.id !== 'reveal';
    $('chip').classList.toggle('away', !settled);
    if (chipFor !== i) {
      chipFor = i;
      const a = APPS[st.id];
      $('chip-no').textContent = a ? a.no : st.idea ? '+' : '··';
      $('chip-name').textContent = a ? a.name : st.label;
      $('chip-line').textContent = a ? a.line : st.line;
      $('chip-go').textContent = a ? 'Enter' : st.idea ? 'Build here' : 'Start';
    }
    const fin = st.id === 'reveal' && revealState === 2 && mode === 'street';
    if ($('finale').classList.contains('on') !== fin) {
      $('finale').classList.toggle('on', fin);
      $('finale').setAttribute('aria-hidden', fin ? 'false' : 'true');
    }
  }
  $('chip-go').addEventListener('click', () => {
    const st = STOPS[Math.round(s)];
    if (APPS[st.id]) enter(st.id);
    else if (st.idea) openIdea();
    else go(1);
  });

  function go(i) {
    sT = THREE.MathUtils.clamp(i, 0, N - 1);
    noteMove();
  }
  function noteMove() {
    if (!moved) { moved = true; $('hint').classList.add('gone'); }
  }

  // ---------- input: wheel, swipe, keys, taps ----------
  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / innerHeight) * 2 - 1);
  });
  const el = renderer.domElement;
  let snapTimer = null;
  addEventListener('wheel', (e) => {
    if (mode !== 'street') return;
    e.preventDefault();
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    sT = THREE.MathUtils.clamp(sT + d * 0.0016, 0, N - 1);
    noteMove();
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => (sT = Math.round(sT)), 380);
  }, { passive: false });

  let drag = null;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  el.addEventListener('pointerdown', (e) => {
    if (mode !== 'street') return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), s0: sT, hist: [[performance.now(), sT]], moved: false, id: e.pointerId };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 10) drag.moved = true;
      if (!drag.moved) return;
      const dist = Math.abs(dy) > Math.abs(dx) ? -dy : -dx;
      const k = 2.0 / Math.min(innerHeight, 900);
      sT = THREE.MathUtils.clamp(drag.s0 + dist * k, 0, N - 1);
      drag.hist.push([performance.now(), sT]);
      if (drag.hist.length > 6) drag.hist.shift();
      noteMove();
    } else if (e.pointerType === 'mouse' && mode === 'street') {
      hover(e);
    }
  });
  const endDrag = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!d.moved && performance.now() - d.t < 450) { tap(e); return; }
    const [t0, s0] = d.hist[0];
    const [t1, s1] = d.hist[d.hist.length - 1];
    const v = (s1 - s0) / Math.max(0.016, (t1 - t0) / 1000);
    sT = THREE.MathUtils.clamp(Math.round(sT + THREE.MathUtils.clamp(v * 0.22, -1, 1)), 0, N - 1);
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeRoom(); closeIdea(); return; }
    if (mode !== 'street') return;
    if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(Math.round(sT) + 1); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(Math.round(sT) - 1); }
    if (e.key === 'Enter' && document.activeElement === document.body) $('chip-go').click();
  });

  function pick(e) {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(hitList, false);
    return hits[0]?.object || null;
  }
  let hovered = null;
  let hoverThrottle = 0;
  function hover(e) {
    const now = performance.now();
    if (now - hoverThrottle < 60) return;
    hoverThrottle = now;
    const o = pick(e);
    const b = o ? (o.userData.cow ? B.lobola : hitOwner.get(o)) : null;
    if (b !== hovered) {
      hovered = b;
      el.style.cursor = b ? 'pointer' : '';
      if (b) sfx.tick();
    }
  }
  function tap(e) {
    const o = pick(e);
    if (!o) return;
    if (o.userData.cow) { B.lobola.poke(); sfx.moo(); return; }
    const b = hitOwner.get(o);
    if (!b) return;
    const i = STOPS.findIndex((st) => st.id === b.id);
    if (b.id.startsWith('plot')) { go(i); openIdea(); return; }
    enter(b.id);
  }

  // ---------- inside a building ----------
  const roomEl = $('room');
  let roomFor = null;
  function fillRoom(id) {
    const a = APPS[id];
    $('room-over').textContent = `No. ${a.no} · ${a.kind}`;
    $('room-name').textContent = a.name;
    $('room-tag').textContent = a.tagline;
    $('room-pitch').textContent = a.pitch;
    const ul = $('room-feats');
    ul.innerHTML = '';
    a.feats.forEach((f) => { const li = document.createElement('li'); li.textContent = f; ul.appendChild(li); });
    const tryBtn = $('room-try');
    tryBtn.textContent = a.tryLabel;
    if (a.url) { tryBtn.href = a.url; tryBtn.target = '_blank'; }
    else { tryBtn.href = mailto(`vaib: ${a.name} demo`, `Hi Fred,\n\nI saw ${a.name} on vaib and I'd like a demo.\n\n`); tryBtn.removeAttribute('target'); }
    $('room-talk').href = mailto(`vaib: about ${a.name}`, `Hi Fred,\n\nI saw ${a.name} on vaib. `);
    $('room-note').textContent = a.note || '';
  }
  function enter(id) {
    if (mode !== 'street') return;
    const b = B[id];
    const i = STOPS.findIndex((st) => st.id === id);
    mode = 'flying';
    roomFor = id;
    fillRoom(id);
    const anchor = b.anchor();
    fly.pos.copy(camPos);
    fly.tgt.copy(camTgt);
    const endPos = anchor.clone().add(new THREE.Vector3(0, 0.15, 2.4));
    sfx.whoosh(false, 1.1);
    sfx.duckAmbience(true);
    gsap.killTweensOf(fly.pos); gsap.killTweensOf(fly.tgt);
    const tl = gsap.timeline();
    tl.to(fly.tgt, { x: anchor.x, y: anchor.y, z: anchor.z, duration: 1.0, ease: 'power2.inOut' }, 0);
    tl.to(fly.pos, { x: endPos.x, y: endPos.y, z: endPos.z, duration: 1.3, ease: 'power3.inOut' }, 0);
    tl.to($('flash'), { opacity: 0.85, duration: 0.25, ease: 'power1.in' }, 1.0);
    tl.add(() => {
      s = sT = i;
      roomEl.hidden = false;
      requestAnimationFrame(() => roomEl.classList.add('on'));
      mode = 'room';
      $('room-close').focus({ preventScroll: true });
    }, 1.25);
    tl.to($('flash'), { opacity: 0, duration: 0.6, ease: 'power2.out' }, 1.3);
  }
  function closeRoom() {
    if (mode !== 'room') return;
    roomEl.classList.remove('on');
    setTimeout(() => (roomEl.hidden = true), 500);
    mode = 'flying';
    sfx.whoosh(true, 0.9);
    sfx.duckAmbience(false);
    const p = streetPose(s, { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 });
    const tl = gsap.timeline({ onComplete: () => { mode = 'street'; camPos.copy(fly.pos); camTgt.copy(fly.tgt); } });
    tl.to(fly.pos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: 1.2, ease: 'power3.inOut' }, 0.1);
    tl.to(fly.tgt, { x: p.tgt.x, y: p.tgt.y, z: p.tgt.z, duration: 1.1, ease: 'power2.inOut' }, 0.1);
  }
  $('room-close').addEventListener('click', closeRoom);
  roomEl.addEventListener('click', (e) => { if (e.target === roomEl) closeRoom(); });

  // ---------- "Your idea here" ----------
  const ideaEl = $('idea');
  function openIdea() {
    if (mode !== 'street') return;
    mode = 'idea';
    sfx.whoosh(false, 0.6);
    sfx.duckAmbience(true);
    ideaEl.hidden = false;
    requestAnimationFrame(() => ideaEl.classList.add('on'));
  }
  function closeIdea() {
    if (mode !== 'idea') return;
    ideaEl.classList.remove('on');
    setTimeout(() => (ideaEl.hidden = true), 500);
    sfx.duckAmbience(false);
    mode = 'street';
  }
  $('idea-close').addEventListener('click', closeIdea);
  ideaEl.addEventListener('click', (e) => { if (e.target === ideaEl) closeIdea(); });
  $('idea-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = `Hi Fred,\n\nI saw vaib and I'd like something built.\n\nName: ${f.get('name')}\nBusiness: ${f.get('biz') || '-'}\n\nWhat I'd like:\n${f.get('what')}\n`;
    location.href = mailto(`vaib: an idea from ${f.get('name')}`, body);
  });
  $('finale-idea').addEventListener('click', openIdea);
  $('finale-again').addEventListener('click', () => go(0));
  $('home').addEventListener('click', (e) => { e.preventDefault(); closeRoom(); closeIdea(); go(0); });

  // ---------- street level or from above ----------
  const viewBtn = $('view');
  let viewTo = viewK;
  function labelView() {
    const above = viewTo > 0.5;
    viewBtn.textContent = above ? 'Walk' : 'From above';
    viewBtn.setAttribute('aria-label', above ? 'Walk down the street' : 'See the street from above');
  }
  labelView();
  viewBtn.addEventListener('click', () => {
    if (mode !== 'street') return;
    const to = viewTo > 0.5 ? 0 : 1;
    viewTo = to;
    sfx.whoosh(to === 0, 1.2);
    const o = { k: viewK };
    gsap.to(o, { k: to, duration: reduceMotion ? 0.01 : 1.9, ease: 'none', onUpdate: () => (viewK = o.k) });
    labelView();
    noteMove();
  });

  // ---------- sound toggle ----------
  const muteBtn = $('mute');
  function setMute(m) {
    sfx.setMuted(m);
    muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', m ? 'Sound on' : 'Sound off');
  }
  muteBtn.addEventListener('click', () => {
    if (!sfx.initAudio()) return;
    sfx.resume();
    sfx.startAmbience();
    setMute(!sfx.isMuted());
  });

  // ---------- the reveal: a hand places a new building ----------
  const H = world.hand;
  const placeAt = B.plotA.group.position.clone().add(new THREE.Vector3(0.6, 0, -0.2));
  let revealTl = null;
  function playReveal() {
    revealState = 1;
    H.hand.visible = true;
    H.newB.visible = true;
    const o = { y: 46, open: 0 };
    const apply = () => {
      H.newB.position.set(placeAt.x, o.y, placeAt.z);
      H.hand.position.set(placeAt.x, o.y + 8.4 + o.open * 0.0, placeAt.z);
      H.fingers.forEach((f) => (f.rotation.x = 0.25 - o.open * 0.7));
      H.thumb.rotation.x = -0.35 + o.open * 0.7;
    };
    const lift = { y: 0 };
    revealTl = gsap.timeline({ onUpdate: apply });
    revealTl.to(o, { y: 0, duration: reduceMotion ? 0.01 : 2.4, ease: 'power2.out', delay: 0.6 });
    revealTl.add(() => { sfx.chime(); B.plotA.blueprint.visible = false; }, '-=0.1');
    revealTl.to(o, { open: 1, duration: 0.5, ease: 'power1.inOut' }, '+=0.25');
    revealTl.to(lift, {
      y: 70, duration: 1.8, ease: 'power2.in',
      onUpdate: () => H.hand.position.set(placeAt.x, 8.4 + lift.y, placeAt.z),
      onComplete: () => { H.hand.visible = false; revealState = 2; },
    });
  }
  function resetReveal() {
    if (revealTl) revealTl.kill();
    revealTl = null;
    revealState = 0;
    H.hand.visible = false;
    H.newB.visible = false;
    B.plotA.blueprint.visible = true;
  }

  // ---------- resize ----------
  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(tier.dpr);
    renderer.setSize(w, h);
    if (post) post.setSize(w, h, tier.dpr);
  }
  addEventListener('resize', resize);
  resize();

  // ---------- quality: step down if the device struggles ----------
  let perf = { n: 0, sum: 0, checked: 0 };
  function downgrade() {
    if (tier.level === 'high') tier = tierFor('mid');
    else if (tier.level === 'mid') tier = tierFor('low');
    else return;
    if (post && !tier.post) post = null;
    else if (tier.post) post = makePost(renderer, scene, camera, tier);
    if (!tier.shadows) world.sun.castShadow = false;
    resize();
  }

  // ---------- the loop ----------
  const clock = new THREE.Clock();
  let tAll = 0;
  const tmpTgt = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const motion = { speed: 0, dist: 0, yaw: 0, bank: 0, px: 0, py: 0 };
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    tAll += dt;

    if (mode === 'street' || mode === 'intro' || mode === 'idea') {
      const sPrev = s;
      s += (sT - s) * (1 - Math.exp(-dt * (reduceMotion ? 12 : 2.6)));
      if (Math.abs(sT - s) < 0.0005) s = sT;
      const speed = Math.abs(s - sPrev) / Math.max(dt, 1e-3); // stops per second
      motion.speed += (Math.min(speed, 1.5) - motion.speed) * Math.min(1, dt * 6);
      streetPose(s);
      // the opening: crane down from above the set to the street
      if (dropK > 0) {
        const k = dropK * dropK;
        tmpA.set(-6, 46, 34);
        pose.pos.lerp(tmpA, k);
        pose.tgt.lerp(tmpB.set(14, 0, -6), k);
        pose.fov = THREE.MathUtils.lerp(pose.fov, 42, k);
      }
      camPos.copy(pose.pos);
      camTgt.copy(pose.tgt);
      const walkK = (1 - ease(THREE.MathUtils.clamp(viewK, 0, 1))) * (1 - THREE.MathUtils.clamp(s - (N - 2), 0, 1) * 1.5);
      const wk = Math.max(0, walkK);
      // footsteps: bob, sway and a little roll while walking
      motion.dist += motion.speed * dt * 6;
      const step = motion.speed > 0.05 ? 1 : 0;
      const amp = THREE.MathUtils.clamp(motion.speed * 1.6, 0, 1) * wk;
      camPos.y += Math.abs(Math.sin(motion.dist * Math.PI)) * 0.09 * amp - 0.03 * amp;
      camPos.z += Math.sin(motion.dist * Math.PI) * 0.05 * amp;
      // breathing, handheld when still, slow drift from above
      camPos.x += Math.sin(tAll * 0.31) * (0.04 * wk + 0.25 * (1 - wk));
      camPos.y += Math.sin(tAll * 0.43) * (0.025 * wk + 0.12 * (1 - wk));
      camTgt.y += Math.sin(tAll * 0.27 + 1) * 0.05 * wk;
      // look a little toward the pointer
      motion.px += (pointer.x - motion.px) * Math.min(1, dt * 3);
      motion.py += (pointer.y - motion.py) * Math.min(1, dt * 3);
      const dist = camPos.distanceTo(camTgt);
      tmpB.subVectors(camTgt, camPos).normalize();
      tmpA.set(-tmpB.z, 0, tmpB.x).normalize();
      camTgt.addScaledVector(tmpA, motion.px * dist * 0.08);
      camTgt.y += motion.py * dist * 0.05;
      camera.position.copy(camPos);
      camera.lookAt(camTgt);
      // bank into head turns and give each footstep a slight roll
      const yaw = Math.atan2(tmpB.x, tmpB.z);
      let dy = yaw - motion.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      motion.yaw = yaw;
      motion.bank += (THREE.MathUtils.clamp(dy / Math.max(dt, 1e-3), -2, 2) * 0.035 - motion.bank) * Math.min(1, dt * 4);
      camera.rotateZ(motion.bank * wk + Math.sin(motion.dist * Math.PI * 0.5) * 0.006 * amp * step);
      // a touch of speed in the lens
      const fov = pose.fov + motion.speed * 5 * wk;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    } else {
      camera.position.copy(fly.pos);
      tmpTgt.copy(fly.tgt);
      camera.lookAt(tmpTgt);
    }

    // reveal factor
    const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
    const kf = THREE.MathUtils.clamp(viewK, 0, 1);
    scene.fog.far = THREE.MathUtils.lerp(THREE.MathUtils.lerp(125, 150, kf), 1100, r * r);
    scene.fog.near = THREE.MathUtils.lerp(THREE.MathUtils.lerp(28, 45, kf), 400, r * r);
    if (s > N - 1.12 && revealState === 0 && mode === 'street') playReveal();
    if (s < N - 1.6 && revealState !== 0) resetReveal();

    // keep the shadow box near the camera
    if (world.sun.castShadow) {
      const cx = THREE.MathUtils.clamp((camPos.x + camTgt.x) / 2 + 4, -10, 82);
      world.sun.position.set(cx - 30, 22, 18);
      world.sun.target.position.set(cx, 0, -4);
      const c = world.sun.shadow.camera;
      const big = r > 0.4;
      const span = big ? 70 : 30;
      if (c.right !== span) { c.left = -span; c.right = span; c.top = big ? 50 : 26; c.bottom = big ? -40 : -20; c.updateProjectionMatrix(); }
      if (big) { world.sun.position.set(36 - 40, 40, 30); world.sun.target.position.set(36, 0, -4); }
    }

    // buildings
    const near = (id) => {
      const i = STOPS.findIndex((st) => st.id === id);
      return 1 - THREE.MathUtils.clamp(Math.abs(s - i), 0, 1);
    };
    Object.values(B).forEach((b) => {
      b.update(tAll, dt, camera, near(b.id), b.id === 'sharp' ? sfx.flip : null);
      const hov = hovered === b ? 1.2 : 0;
      b.lit.forEach((m) => (m.material.emissiveIntensity = 2.0 + Math.sin(tAll * 2 + b.group.position.x) * 0.35 + hov));
    });
    world.update(tAll, dt);

    // tilt-shift: stronger in the reveal, to sell the miniature
    if (post) {
      const kv = ease(THREE.MathUtils.clamp(viewK, 0, 1));
      post.set(THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.47, 0.5, kv), 0.56, r), THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.24, 0.11, kv), 0.07, r), THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.1, 2.6, kv), 4.2, r));
      post.render(tAll);
    } else renderer.render(scene, camera);

    updateDock();

    // performance check, a few seconds after the opening
    if (mode !== 'intro' && tAll > 4 && perf.checked < 2) {
      perf.n++; perf.sum += dt;
      if (perf.n >= 90) {
        const avg = perf.sum / perf.n;
        perf = { n: 0, sum: 0, checked: perf.checked + 1 };
        if (avg > 1 / 36) downgrade();
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- opening ----------
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  const enterBtn = $('enter');
  setTimeout(() => {
    enterBtn.disabled = false;
    enterBtn.textContent = 'Tap to enter';
    $('enter-quiet').hidden = false;
  }, 300);

  function begin(withSound) {
    enterBtn.disabled = true;
    if (sfx.initAudio()) {
      sfx.resume();
      if (!withSound) setMute(true);
      sfx.clap();
    }
    $('intro').querySelector('.slate').classList.add('snap');
    setTimeout(() => {
      gsap.fromTo($('flash'), { opacity: 0.9 }, { opacity: 0, duration: 0.9, ease: 'power2.out' });
      $('intro').classList.add('gone');
      $('hud').hidden = false;
      $('dock').hidden = false;
      mode = 'street';
      sfx.startAmbience();
      const d = { k: 1 };
      gsap.to(d, { k: 0, duration: reduceMotion ? 0.01 : 3.0, ease: 'power3.inOut', onUpdate: () => (dropK = d.k) });
      setTimeout(() => ($('intro').hidden = true), 1300);
    }, 420);
  }
  enterBtn.addEventListener('click', () => begin(true));
  $('enter-quiet').addEventListener('click', () => begin(false));

  // a small debug hook for screenshots: ?stop=4 jumps to a mark after entering
  const jump = qs.get('stop');
  if (jump !== null) {
    setTimeout(() => {
      begin(false);
      setTimeout(() => { s = sT = +jump; dropK = 0; noteMove(); }, 600);
    }, 400);
  }
}
