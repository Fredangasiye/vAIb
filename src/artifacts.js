import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// The five finds. Each is a small real object that hovers over its plinth.
const M = {
  brass: () => new THREE.MeshStandardMaterial({ color: '#c9a15a', metalness: 1, roughness: 0.27 }),
  darkBrass: () => new THREE.MeshStandardMaterial({ color: '#8a6a36', metalness: 1, roughness: 0.4 }),
  gold: () => new THREE.MeshPhysicalMaterial({ color: '#f0c46a', metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15, emissive: '#5a3200', emissiveIntensity: 0.25 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, envMapIntensity: 2.2, clearcoat: 1, depthWrite: false }),
  steel: () => new THREE.MeshStandardMaterial({ color: '#c7cbd1', metalness: 1, roughness: 0.32 }),
  bakelite: () => new THREE.MeshPhysicalMaterial({ color: '#2a1d16', metalness: 0, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  paper: () => new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.82, side: THREE.DoubleSide }),
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';

function glowSprite(color = '255,210,150', size = 2.2, opacity = 0.55) {
  const tex = canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, `rgba(${color},1)`);
    g.addColorStop(0.25, `rgba(${color},0.35)`);
    g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1);
  return s;
}

function base(id) {
  const group = new THREE.Group();
  const holder = new THREE.Group(); // bobs and turns
  group.add(holder);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.id = id;
  group.add(hit);
  return { group, holder, hit };
}

// Models made with Bob (scripts in bob/): load the parts, give them texture
// coordinates (Bob leaves none) and the site's own aged materials by name.
const gltf = new GLTFLoader();
// the models wait until the climb is close, so the first screen loads fast
let modelsGo = false;
const modelQueue = [];
const whenModels = (fn) => (modelsGo ? fn() : modelQueue.push(fn));
export function loadModels() {
  if (modelsGo) return;
  modelsGo = true;
  modelQueue.splice(0).forEach((fn) => fn());
}
function boxUV(geo, k = 1.6) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * k + 0.5; uv[i * 2 + 1] = v * k + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function bobParts(url, mats, done) {
  whenModels(() => gltf.load(url, (g) => {
    const parts = {};
    g.scene.traverse((o) => {
      if (!o.isMesh || o.name.startsWith('set_')) return;
      boxUV(o.geometry);
      o.material = mats[o.material.name] || mats.default || o.material;
      o.castShadow = true;
      parts[o.name] = o;
    });
    Object.values(parts).forEach((o) => o.removeFromParent());
    done(parts);
  }, undefined, () => {}));
}


// ---------- the look of old things ----------
// Bronze gone green in the hollows, gold worn smooth, stone, parchment.
let _patina = null;
function patinaTex() {
  if (_patina) return _patina;
  _patina = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#8a6a3e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 18 + 2;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const green = Math.random() < 0.45;
      g.addColorStop(0, green ? 'rgba(78,140,118,0.35)' : Math.random() < 0.5 ? 'rgba(40,28,16,0.25)' : 'rgba(200,160,96,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  _patina.wrapS = _patina.wrapT = THREE.RepeatWrapping;
  return _patina;
}
const OLD = {
  bronze: () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: patinaTex(), metalness: 0.82, roughness: 0.48 }),
  gold: () => new THREE.MeshPhysicalMaterial({ color: '#e2b65a', metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.3, emissive: '#4a2a00', emissiveIntensity: 0.2 }),
  wood: () => new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.7 }),
};
// marks that look like an old script, without being any real writing
function glyph(c, x, y, s, seed) {
  let a = seed * 9301 + 49297;
  const r = () => ((a = (a * 233280 + 49297) % 233280) / 233280);
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.beginPath();
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const t = r();
    if (t < 0.4) { c.moveTo((r() - 0.5) * s, (r() - 0.5) * s); c.lineTo((r() - 0.5) * s, (r() - 0.5) * s); }
    else if (t < 0.75) { c.moveTo((r() - 0.5) * s + s * 0.3, (r() - 0.5) * s); c.arc((r() - 0.5) * s * 0.5, (r() - 0.5) * s * 0.5, s * 0.3, r() * 6, r() * 6 + 2.5); }
    else { c.moveTo(-s * 0.4, (r() - 0.5) * s); c.lineTo(s * 0.4, (r() - 0.5) * s); }
  }
  c.stroke();
  c.restore();
}
function lathe(points, segs, mat) {
  const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segs);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

// ---------- 01 Career Compass: an ancient bronze compass, a wayfinder ----------
export function compass() {
  const { group, holder, hit } = base('career');
  const bronze = OLD.bronze();
  const body = new THREE.Group();
  holder.add(body);
  const r = 0.27;
  body.add(lathe([[0, -0.05], [r * 0.9, -0.05], [r, -0.03], [r * 1.04, 0], [r * 1.02, 0.03], [r * 0.9, 0.04], [r * 0.86, 0.02]], 48, bronze));
  // the dial: worn bronze with a ring of old marks and a sun at the centre
  const face = canvasTex(1024, 1024, (c, w, h) => {
    c.drawImage(patinaTex().image, 0, 0, w, h);
    c.fillStyle = 'rgba(40,26,12,0.35)';
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.strokeStyle = 'rgba(232,200,130,0.85)';
    c.lineWidth = 5;
    for (const rr of [470, 400, 250, 90]) { c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.stroke(); }
    c.lineWidth = 6;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      glyph(c, Math.sin(a) * 435, -Math.cos(a) * 435, 46, i + 3);
    }
    // eight rays like a sun
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4);
      c.beginPath(); c.moveTo(0, -(i % 2 ? 200 : 380)); c.lineTo(30, -90); c.lineTo(-30, -90); c.closePath();
      c.fillStyle = i % 2 ? 'rgba(200,160,90,0.7)' : 'rgba(240,210,140,0.9)';
      c.fill();
      c.restore();
    }
  });
  const faceM = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 64), new THREE.MeshStandardMaterial({ map: face, metalness: 0.6, roughness: 0.5 }));
  faceM.rotation.x = -Math.PI / 2;
  faceM.position.y = 0.021;
  body.add(faceM);
  // the needle: a slim spear of gold
  const needle = new THREE.Group();
  needle.position.y = 0.035;
  body.add(needle);
  const spear = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), OLD.gold());
  spear.scale.set(0.022, 0.01, 0.21);
  needle.add(spear);
  const pin = lathe([[0, 0], [0.025, 0], [0.018, 0.02], [0, 0.03]], 16, OLD.gold());
  pin.position.y = -0.008;
  needle.add(pin);
  // a raised ring with four points, like the old wind roses
  for (let i = 0; i < 4; i++) {
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 4), bronze);
    const a = (i / 4) * Math.PI * 2;
    k.position.set(Math.sin(a) * (r + 0.05), 0, -Math.cos(a) * (r + 0.05));
    k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)));
    body.add(k);
  }
  body.rotation.x = 1.0; // tipped up to face you
  holder.add(glowSprite('255,206,140', 1.8, 0.3));
  let nv = 0, na = 2.5;
  // the finer compass modelled in Bob (bob/compass_model.pipe) replaces this one once it has loaded
  let spin = needle;
  whenModels(() => gltf.load('/models/compass.glb', (g) => {
    const greenPatina = canvasTex(512, 512, (c, w, h) => {
      c.drawImage(patinaTex().image, 0, 0, w, h);
      c.globalCompositeOperation = 'color';
      c.fillStyle = 'rgba(125,175,152,0.55)';
      c.fillRect(0, 0, w, h);
    });
    const mats = {
      aged_brass: bronze,
      patina: new THREE.MeshStandardMaterial({ map: greenPatina, metalness: 0.55, roughness: 0.6 }),
      old_gold: OLD.gold(),
      dull_brass: new THREE.MeshStandardMaterial({ color: '#b08a45', metalness: 1, roughness: 0.42 }),
      ruby: new THREE.MeshPhysicalMaterial({ color: '#b0101c', roughness: 0.08, metalness: 0, clearcoat: 1, emissive: '#3a0004', emissiveIntensity: 0.6 }),
    };
    const model = g.scene;
    let gotNeedle = null;
    model.traverse((o) => {
      if (!o.isMesh) return;
      // the model has no texture coordinates: lay the patina on from above
      const pos = o.geometry.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 1.4 + 0.5; uv[i * 2 + 1] = pos.getZ(i) * 1.4 + 0.5 + pos.getY(i) * 0.6; }
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      o.material = mats[o.material.name] || bronze;
      o.castShadow = true;
      if (o.name === 'needle') gotNeedle = o;
    });
    model.scale.setScalar(0.58);
    body.clear();
    body.add(model);
    if (gotNeedle) { spin = gotNeedle; na = 0.3; }
  }));
  return {
    id: 'career', group, hit, holder,
    update(t, dt) {
      const target = Math.sin(t * 0.7) * 0.12 + Math.sin(t * 2.3) * 0.04;
      nv += ((target - na) * 9 - nv * 1.6) * dt;
      na += nv * dt;
      spin.rotation.y = na;
      body.rotation.z = Math.sin(t * 0.5) * 0.1;
    },
    poke() { nv += 14; },
  };
}

// ---------- 02 Mayor Meter: the scales, "weighed in the balance" ----------
export function meter() {
  const { group, holder, hit } = base('mayor');
  const bronze = OLD.bronze();
  const gold = OLD.gold();
  const body = new THREE.Group();
  body.position.y = -0.45;
  holder.add(body);
  // a turned column on a round foot
  body.add(lathe([[0, 0], [0.16, 0], [0.16, 0.03], [0.1, 0.06], [0.05, 0.09], [0.035, 0.12], [0.03, 0.62], [0.05, 0.66], [0.035, 0.7], [0, 0.72]], 24, bronze));
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), gold);
  finial.position.y = 0.76;
  body.add(finial);
  // the beam, which tips as the weighing goes on
  const beam = new THREE.Group();
  beam.position.y = 0.68;
  body.add(beam);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 12), bronze);
  bar.rotation.z = Math.PI / 2;
  beam.add(bar);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), gold);
    tip.position.x = sx * 0.31;
    beam.add(tip);
  }
  const pans = [];
  const chainMat = OLD.bronze();
  for (const sx of [-1, 1]) {
    const hang = new THREE.Group();
    hang.position.x = sx * 0.3;
    beam.add(hang);
    // three chains down to a shallow dish
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.3, 4), chainMat);
      const ex = Math.cos(a) * 0.08, ez = Math.sin(a) * 0.08;
      ch.position.set(ex / 2, -0.15, ez / 2);
      ch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ex, -0.3, ez).normalize());
      hang.add(ch);
    }
    const dish = lathe([[0, -0.02], [0.06, -0.02], [0.095, 0], [0.1, 0.012], [0.094, 0.012], [0.055, -0.008], [0, -0.008]], 32, bronze);
    dish.position.y = -0.3;
    hang.add(dish);
    pans.push(hang);
  }
  // on one side a little scroll of promises, on the other a glowing stone
  const scrollM = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 12), new THREE.MeshStandardMaterial({ color: '#e8d9b5', roughness: 0.8 }));
  scrollM.rotation.z = Math.PI / 2;
  scrollM.position.y = -0.27;
  pans[0].add(scrollM);
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.028, 1), new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb84a', emissiveIntensity: 1.2, roughness: 0.4 }));
  stone.position.y = -0.27;
  pans[1].add(stone);
  holder.add(glowSprite('255,214,150', 1.8, 0.28));
  let v = 0, a = 0.2;
  bobParts('/models/scales.glb', {
    aged_brass: bronze, old_gold: gold,
    scroll_paper: scrollM.material, glow_stone: stone.material,
  }, (P) => {
    // swap the plain shapes for the finer ones, keeping the beam and pans that move
    body.children.filter((c) => c !== beam).forEach((c) => body.remove(c));
    beam.children.filter((c) => !pans.includes(c)).forEach((c) => beam.remove(c));
    pans.forEach((pn) => pn.clear());
    [P.column, P.finial].forEach((m) => m && body.add(m));
    if (P.beam) beam.add(P.beam);
    for (const [i, side] of [[0, 'pan_l'], [1, 'pan_r']]) {
      for (const k of ['chains', 'dish', 'scroll', 'stone']) { const m = P[`${side}_${k}`]; if (m) pans[i].add(m); }
    }
  });
  return {
    id: 'mayor', group, hit, holder,
    update(t, dt) {
      // the weighing: the beam sways and slowly settles one way, then the other
      const target = Math.sin(t * 0.35) * 0.16 + Math.sin(t * 1.9) * 0.015;
      v += ((target - a) * 6 - v * 1.4) * dt;
      a += v * dt;
      beam.rotation.z = a;
      pans.forEach((p) => (p.rotation.z = -a)); // the pans hang straight down
      body.rotation.y = Math.sin(t * 0.3) * 0.25;
    },
    poke() { v += 2.5; },
  };
}

// ---------- 03 FSU Studio: a stone tablet whose carving glows into a design ----------
export function fsu(assets = {}) {
  const { group, holder, hit } = base('fsu');
  const body = new THREE.Group();
  holder.add(body);
  const W = 0.42, H = 0.66, D = 0.07;
  // tablet with a rounded top, like the tablets of the law
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, -H / 2);
  shape.lineTo(W / 2, -H / 2);
  shape.lineTo(W / 2, H / 2 - W / 2);
  shape.absarc(0, H / 2 - W / 2, W / 2, 0, Math.PI, false);
  shape.lineTo(-W / 2, -H / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -D / 2);
  const stoneMat = assets.stone || new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.9 });
  const tab = new THREE.Mesh(geo, stoneMat);
  tab.castShadow = true;
  body.add(tab);
  // the carving: a live canvas, gold light running in the grooves
  const cv = document.createElement('canvas');
  cv.width = 360;
  cv.height = 560;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const carve = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.08, H - 0.12),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  carve.position.set(0, -0.01, D / 2 + 0.014);
  body.add(carve);
  const draw = (t) => {
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // the drawing of a display unit, traced out by light, then fading and starting again
    const k = (t * 0.22) % 1;
    const p = Math.min(1, k * 1.6);
    const fade = 1 - Math.max(0, (k - 0.8) / 0.2);
    const gold = (a) => `rgba(255,${190 + 40 * a},${110 + 60 * a},${a * fade})`;
    const L = [
      [[90, 470], [270, 470]], [[110, 470], [110, 120]], [[250, 470], [250, 120]],
      [[110, 120], [180, 70]], [[250, 120], [180, 70]], [[130, 160], [230, 160]], [[130, 160], [130, 330]],
      [[230, 160], [230, 330]], [[130, 330], [230, 330]], [[150, 380], [210, 380]], [[150, 410], [210, 410]],
    ];
    ctx.lineWidth = 7;
    ctx.shadowColor = 'rgba(255,190,90,0.9)';
    ctx.shadowBlur = 16;
    L.forEach(([a, b], i) => {
      const q = Math.min(1, Math.max(0, p * L.length - i));
      if (q <= 0) return;
      ctx.strokeStyle = gold(0.9);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q);
      ctx.stroke();
    });
    // old marks along the foot of the tablet
    ctx.lineWidth = 4;
    ctx.strokeStyle = gold(0.45);
    ctx.shadowBlur = 6;
    for (let i = 0; i < 7; i++) glyph(ctx, 60 + i * 40, 520, 22, i + 11);
    tex.needsUpdate = true;
  };
  draw(0);
  // a bronze foot to stand it in
  const foot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.05, 0.16), OLD.bronze());
  foot.position.y = -H / 2 - 0.03;
  body.add(foot);
  holder.add(glowSprite('255,200,130', 2.0, 0.3));
  let last = -1;
  bobParts('/models/tablet.glb', { tablet_stone: stoneMat, aged_brass: foot.material }, (P) => {
    if (P.tablet) { body.remove(tab); body.add(P.tablet); }
    if (P.foot) { body.remove(foot); body.add(P.foot); }
  });
  return {
    id: 'fsu', group, hit, holder,
    update(t, dt, near) {
      if (near && t - last > 1 / 24) { draw(t); last = t; }
      body.rotation.y = Math.sin(t * 0.35) * 0.3;
    },
    poke() {},
  };
}

// ---------- 04 My Lobola: a golden cow, glowing ----------
// Sculpted from smooth shapes blended together (a signed distance field),
// then turned into a mesh with marching cubes, so it reads as cast metal.
function cowSDF(x, y, z) {
  const L = Math.hypot;
  const ell = (px, py, pz, rx, ry, rz) => {
    const k0 = L(px / rx, py / ry, pz / rz), k1 = L(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return (k0 * (k0 - 1)) / k1;
  };
  const cone = (px, py, pz, ax, ay, az, bx, by, bz, r1, r2) => {
    // round cone between two points (after iq)
    const bax = bx - ax, bay = by - ay, baz = bz - az;
    const l2 = bax * bax + bay * bay + baz * baz;
    const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
    const pax = px - ax, pay = py - ay, paz = pz - az;
    const yv = pax * bax + pay * bay + paz * baz, zv = yv - l2;
    const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
    const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = zv * zv * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
  };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const az = Math.abs(z);
  let d = ell(x + 0.02, y + 0.02, z, 0.36, 0.19, 0.165);
  d = smin(d, ell(x - 0.19, y + 0.03, z, 0.17, 0.2, 0.155), 0.08);
  d = smin(d, ell(x + 0.25, y - 0.0, z, 0.15, 0.18, 0.15), 0.08);
  d = smin(d, ell(x - 0.18, y - 0.15, z, 0.1, 0.07, 0.075), 0.06); // hump
  d = smin(d, ell(x, y + 0.11, z, 0.24, 0.11, 0.14), 0.08); // belly
  d = smin(d, cone(x, y, z, 0.26, 0.05, 0, 0.41, 0.09, 0, 0.11, 0.07), 0.06); // neck
  d = smin(d, cone(x, y, z, 0.42, 0.1, 0, 0.56, -0.07, 0, 0.07, 0.048), 0.04); // head
  d = smin(d, ell(x - 0.32, y + 0.13, z, 0.07, 0.1, 0.035), 0.05); // dewlap
  d = smin(d, ell(x - 0.42, y - 0.12, az - 0.085, 0.028, 0.02, 0.06), 0.02); // ears
  // legs: front straight, back with a hock
  d = smin(d, cone(x, y, az, 0.21, -0.08, 0.085, 0.22, -0.46, 0.085, 0.055, 0.026), 0.04);
  d = smin(d, cone(x, y, az, -0.25, -0.04, 0.085, -0.29, -0.27, 0.085, 0.065, 0.034), 0.04);
  d = smin(d, cone(x, y, az, -0.29, -0.27, 0.085, -0.26, -0.46, 0.085, 0.034, 0.026), 0.025);
  d = smin(d, ell(x - 0.225, y + 0.475, az - 0.085, 0.038, 0.022, 0.033), 0.015);
  d = smin(d, ell(x + 0.255, y + 0.475, az - 0.085, 0.038, 0.022, 0.033), 0.015);
  // the wide lyre horns of the Nguni
  d = smin(d, cone(x, y, az, 0.42, 0.13, 0.04, 0.42, 0.19, 0.17, 0.028, 0.02), 0.025);
  d = smin(d, cone(x, y, az, 0.42, 0.19, 0.17, 0.4, 0.33, 0.15, 0.02, 0.008), 0.012);
  // tail and tuft
  d = smin(d, cone(x, y, z, -0.39, 0.07, 0, -0.43, -0.28, 0.01, 0.014, 0.01), 0.03);
  d = smin(d, ell(x + 0.43, y + 0.32, z - 0.01, 0.022, 0.05, 0.022), 0.02);
  return d;
}

export function cow() {
  const { group, holder, hit } = base('lobola');
  const gold = OLD.gold();
  const res = 72;
  const mc = new MarchingCubes(res, gold, false, false, 80000);
  const span = 1.3; // the field covers -0.65..0.65 in cow units
  const f = mc.field;
  for (let k = 0; k < res; k++) for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const x = (i / res - 0.5) * span, y = (j / res - 0.5) * span, z = (k / res - 0.5) * span;
    f[i + res * j + res * res * k] = 80 - cowSDF(x, y, z) * 1500;
  }
  mc.isolation = 80;
  mc.update();
  // copy into a plain mesh, so it can cast a shadow like anything else
  const g = new THREE.BufferGeometry();
  const n = mc.count;
  g.setAttribute('position', new THREE.BufferAttribute(mc.positionArray.slice(0, n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mc.normalArray.slice(0, n * 3), 3));
  const mesh = new THREE.Mesh(g, gold);
  mesh.scale.setScalar((span / 2) * 0.82);
  mesh.castShadow = true;
  const spin = new THREE.Group();
  spin.add(mesh);
  spin.position.y = 0.02;
  holder.add(spin);
  holder.add(glowSprite('255,190,90', 2.4, 0.5));
  let hop = 0;
  bobParts('/models/calf.glb', { calf_gold: gold, eye_jet: new THREE.MeshPhysicalMaterial({ color: '#120c08', roughness: 0.1, clearcoat: 1 }) }, (P) => {
    const calf = new THREE.Group();
    Object.values(P).forEach((m) => calf.add(m));
    calf.scale.setScalar(0.8);
    calf.position.set(-0.07 * 0.8, -0.3 * 0.8, 0);
    spin.remove(mesh);
    spin.add(calf);
  });
  return {
    id: 'lobola', group, hit, holder,
    update(t, dt, near) {
      spin.rotation.y = -0.5 + Math.sin(t * 0.3) * 0.55;
      if (hop > 0) {
        hop = Math.max(0, hop - dt * 1.8);
        spin.position.y = 0.02 + Math.sin((1 - hop) * Math.PI) * 0.18;
      }
    },
    poke() { hop = 1; },
  };
}

// ---------- 05 SharpPost: a scroll that unrolls, a message going out ----------
export function plane() {
  const { group, holder, hit } = base('sharp');
  const body = new THREE.Group();
  holder.add(body);
  const H = 0.44;
  const paper = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#e9dcbc';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      c.fillStyle = `rgba(120,90,50,${Math.random() * 0.06})`;
      c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(110,80,40,0.25)');
    g.addColorStop(0.12, 'rgba(110,80,40,0)');
    g.addColorStop(0.88, 'rgba(110,80,40,0)');
    g.addColorStop(1, 'rgba(110,80,40,0.25)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(52,34,20,0.8)';
    c.lineWidth = 4;
    // lines of writing in an old hand
    for (let row = 0; row < 8; row++) for (let col = 0; col < 18; col++) glyph(c, 80 + col * 48, 70 + row * 48, 26, row * 31 + col);
    // a red wax seal
    c.fillStyle = '#9b2a1f';
    c.beginPath(); c.arc(w - 110, h - 90, 42, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.beginPath(); c.arc(w - 118, h - 98, 26, 0, Math.PI * 2); c.fill();
  });
  const sheetGeo = new THREE.PlaneGeometry(1, H, 40, 1);
  const base0 = sheetGeo.attributes.position.array.slice();
  const sheet = new THREE.Mesh(sheetGeo, new THREE.MeshStandardMaterial({ map: paper, roughness: 0.85, side: THREE.DoubleSide }));
  sheet.castShadow = true;
  body.add(sheet);
  const rollers = [];
  for (const sx of [-1, 1]) {
    const r = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, H + 0.02, 16), OLD.wood());
    r.add(rod);
    for (const sy of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), OLD.gold());
      knob.position.y = sy * (H / 2 + 0.05);
      knob.scale.y = 1.4;
      r.add(knob);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), OLD.wood());
      stem.position.y = sy * (H / 2 + 0.02);
      r.add(stem);
    }
    body.add(r);
    rollers.push(r);
  }
  holder.add(glowSprite('255,230,190', 1.8, 0.28));
  let open = 0.6, ov = 0;
  bobParts('/models/scroll.glb', { old_walnut: OLD.wood(), old_gold: OLD.gold() }, (P) => {
    rollers.forEach((r, i) => {
      r.clear();
      [P.roller_rod, P.roller_knobs].forEach((m) => m && r.add(i ? m.clone() : m));
    });
  });
  return {
    id: 'sharp', group, hit, holder,
    update(t, dt) {
      // it breathes open and closed a little, as if being read
      const target = 0.62 + Math.sin(t * 0.5) * 0.1;
      ov += ((target - open) * 5 - ov * 2) * dt;
      open += ov * dt;
      const w = Math.max(0.12, open);
      const p = sheetGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x0 = base0[i * 3];
        const x = x0 * w;
        p.setX(i, x);
        p.setZ(i, Math.sin((x0 + 0.5) * Math.PI * 3 + t * 0.8) * 0.012);
      }
      p.needsUpdate = true;
      sheetGeo.computeVertexNormals();
      paper.repeat.x = 1;
      rollers[0].position.x = -w / 2 - 0.02;
      rollers[1].position.x = w / 2 + 0.02;
      rollers.forEach((r, i) => (r.rotation.y = (i ? -1 : 1) * open * 6));
      body.rotation.y = Math.sin(t * 0.3) * 0.25;
      body.rotation.z = Math.sin(t * 0.45) * 0.04;
    },
    poke() { ov -= 1.5; },
  };
}
