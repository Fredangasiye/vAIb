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
  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.4, 1200);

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

  const pose = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  function streetPose(s, out = pose) {
    const u = THREE.MathUtils.clamp(s / (N - 1), 0, 1);
    posCurve.getPoint(u, out.pos);
    tgtCurve.getPoint(u, out.tgt);
    // portrait screens see less width, so step back
    const aspect = camera.aspect;
    if (aspect < 1) {
      const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
      const m = 1 + (1 / aspect - 1) * THREE.MathUtils.lerp(0.5, 0.25, r);
      out.pos.sub(out.tgt).multiplyScalar(m).add(out.tgt);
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
    const p = streetPose(s, { pos: new THREE.Vector3(), tgt: new THREE.Vector3() });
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
    camera.fov = camera.aspect < 1 ? 46 : 38;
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
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    tAll += dt;

    if (mode === 'street' || mode === 'intro' || mode === 'idea') {
      s += (sT - s) * (1 - Math.exp(-dt * (reduceMotion ? 12 : 3.2)));
      if (Math.abs(sT - s) < 0.0005) s = sT;
      streetPose(s);
      camPos.copy(pose.pos);
      camTgt.copy(pose.tgt);
      // the opening drop from above
      if (dropK > 0) camPos.add(new THREE.Vector3(0, 52, -4).multiplyScalar(dropK * dropK));
      // gentle breathing so the set never feels frozen
      const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
      camPos.x += Math.sin(tAll * 0.3) * 0.25 * (1 - r);
      camPos.y += Math.sin(tAll * 0.4) * 0.12 * (1 - r);
      camera.position.copy(camPos);
      camera.lookAt(camTgt);
    } else {
      camera.position.copy(fly.pos);
      tmpTgt.copy(fly.tgt);
      camera.lookAt(tmpTgt);
    }

    // reveal factor
    const r = THREE.MathUtils.clamp(s - (N - 2), 0, 1);
    scene.fog.far = THREE.MathUtils.lerp(150, 1100, r * r);
    scene.fog.near = THREE.MathUtils.lerp(45, 400, r * r);
    if (s > N - 1.12 && revealState === 0 && mode === 'street') playReveal();
    if (s < N - 1.6 && revealState !== 0) resetReveal();

    // keep the shadow box near the camera
    if (world.sun.castShadow) {
      const cx = THREE.MathUtils.clamp(camTgt.x, -10, 82);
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
      post.set(r > 0 ? THREE.MathUtils.lerp(0.5, 0.56, r) : 0.5, THREE.MathUtils.lerp(0.11, 0.07, r), THREE.MathUtils.lerp(2.6, 4.2, r));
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
