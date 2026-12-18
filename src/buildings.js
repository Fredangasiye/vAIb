import * as THREE from 'three';
import { brickTex, signTex, ndebeleTex, cowTex, postTex, ringTex, ideaSignTex, canvasTex, rng } from './textures.js';

// ---------- shared bits ----------
const M = {
  cream: new THREE.MeshStandardMaterial({ color: '#e9dfca', roughness: 0.9 }),
  white: new THREE.MeshStandardMaterial({ color: '#f1ede6', roughness: 0.85 }),
  trim: new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: '#15161c', roughness: 0.6 }),
  glassDark: new THREE.MeshStandardMaterial({ color: '#1b2030', roughness: 0.15, metalness: 0.3, emissive: '#0d1426', emissiveIntensity: 0.6 }),
  roof: new THREE.MeshStandardMaterial({ color: '#56625a', roughness: 0.7, flatShading: true }),
  metal: new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.4, metalness: 0.6 }),
  concrete: new THREE.MeshStandardMaterial({ color: '#bdb7ad', roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ color: '#4f6b3a', roughness: 1 }),
  earth: new THREE.MeshStandardMaterial({ color: '#8a5d3b', roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 0.9 }),
  straw: new THREE.MeshStandardMaterial({ color: '#c9a55a', roughness: 1, flatShading: true }),
};
const litMat = () => new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffc070', emissiveIntensity: 2.2, roughness: 0.5 });
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

function box(parent, w, h, d, mat, x = 0, y = 0, z = 0, { shadow = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}
function plane(parent, w, h, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}
function hipRoof(parent, w, h, d, mat, x, y, z) {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function windowFrame(parent, w, h, x, y, z, lit = null) {
  box(parent, w + 0.16, h + 0.16, 0.08, M.trim, x, y, z, { shadow: false });
  const glass = plane(parent, w, h, lit || M.glassDark, x, y, z + 0.05);
  // mullion
  box(parent, 0.06, h, 0.04, M.trim, x, y, z + 0.07, { shadow: false });
  return glass;
}
function hitBox(group, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function make(id, x, z = -6) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = id;
  return group;
}

// ---------- 01 Career Compass: an old Joburg school with a compass weathervane ----------
export function careerCompass(x) {
  const g = make('career', x);
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.95 });
  box(g, 10.4, 0.4, 4.8, M.cream, 0, 0.2, 0);
  box(g, 10, 4.6, 4.4, brick, 0, 2.5, 0);
  box(g, 10.2, 0.25, 4.6, M.cream, 0, 2.45, 0, { shadow: false }); // string course
  hipRoof(g, 10.8, 2.0, 5.0, M.roof, 0, 4.8, 0);
  // central tower
  box(g, 2.8, 7.4, 2.8, M.cream, 0, 3.7, 1.1);
  hipRoof(g, 3.4, 1.6, 3.4, M.roof, 0, 7.4, 1.1);
  box(g, 1.3, 2.0, 0.1, M.dark, 0, 1.0, 2.52); // door
  const lit = litMat();
  const win = windowFrame(g, 1.1, 1.4, 0, 5.2, 2.52, lit);
  box(g, 0.8, 0.8, 0.1, M.dark, 0, 6.7, 2.52, { shadow: false }); // bell opening
  // wing windows
  for (const sx of [-1, 1]) for (const wx of [2.2, 3.9]) for (const wy of [1.5, 3.5]) {
    const isLit = sx === 1 && wx === 3.9 && wy === 3.5;
    windowFrame(g, 0.9, 1.2, sx * wx, wy, 2.24, isLit ? litMat() : null);
  }
  // sign
  const sign = plane(g, 3.6, 0.6, new THREE.MeshStandardMaterial({ map: signTex('CAREER COMPASS', { size: 54, track: 8 }), emissive: '#ffffff', emissiveIntensity: 0.35, emissiveMap: null }), 0, 2.95, 2.55);
  sign.material.emissiveMap = sign.material.map;
  // yard, fence and open gates
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.4), M.grass);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.03, 3.0);
  yard.receiveShadow = true;
  g.add(yard);
  for (let fx = -5.1; fx <= 5.1; fx += 0.45) {
    if (Math.abs(fx) < 1.2) continue;
    box(g, 0.06, 0.9, 0.06, M.dark, fx, 0.45, 3.7, { shadow: false });
  }
  box(g, 3.9, 0.06, 0.06, M.dark, -3.15, 0.8, 3.7, { shadow: false });
  box(g, 3.9, 0.06, 0.06, M.dark, 3.15, 0.8, 3.7, { shadow: false });
  const gates = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 1.2, 0, 3.7);
    g.add(pivot);
    for (let i = 0; i < 4; i++) box(pivot, 0.05, 1.0, 0.05, M.dark, -s * (0.15 + i * 0.3), 0.5, 0, { shadow: false });
    box(pivot, 1.1, 0.05, 0.05, M.dark, -s * 0.55, 0.95, 0, { shadow: false });
    pivot.rotation.y = s * 1.2;
    gates.push(pivot);
  }
  // weathervane: an arrow that turns to face whoever is looking
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6), M.dark);
  pole.position.set(0, 9.6, 1.1);
  g.add(pole);
  const vane = new THREE.Group();
  vane.position.set(0, 10.2, 1.1);
  g.add(vane);
  const brass = new THREE.MeshStandardMaterial({ color: '#d8b45a', metalness: 0.8, roughness: 0.3, emissive: '#5a3c08', emissiveIntensity: 0.5 });
  box(vane, 0.05, 0.05, 1.6, brass, 0, 0, 0, { shadow: false });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 4), brass);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.95;
  vane.add(tip);
  box(vane, 0.02, 0.4, 0.4, brass, 0, 0, -0.75, { shadow: false });
  const cross = new THREE.Group();
  cross.position.set(0, 9.75, 1.1);
  g.add(cross);
  box(cross, 1.0, 0.03, 0.03, M.dark, 0, 0, 0, { shadow: false });
  box(cross, 0.03, 0.03, 1.0, M.dark, 0, 0, 0, { shadow: false });

  const hit = hitBox(g, 11, 11, 6, 0, 5.5, 0.6);
  const tmp = new THREE.Vector3();
  return {
    id: 'career', group: g, hit, lit: [win],
    anchor: () => win.getWorldPosition(new THREE.Vector3()),
    update(t, dt, cam) {
      // turn the arrow toward the camera (in the vane's local frame)
      tmp.copy(cam.position);
      vane.parent.worldToLocal(tmp);
      const target = Math.atan2(tmp.x - vane.position.x, tmp.z - vane.position.z) + Math.sin(t * 1.3) * 0.08;
      let d = target - vane.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      vane.rotation.y += d * Math.min(1, dt * 2.5);
      gates.forEach((p, i) => (p.rotation.y = (i ? 1 : -1) * (1.1 + Math.sin(t * 0.7) * 0.04)));
    },
  };
}

// ---------- 02 Mayor Meter: the Hillbrow Tower with a glowing ring ----------
export function mayorMeter(x) {
  const g = make('mayor', x);
  box(g, 7, 0.3, 6, M.concrete, 0, 0.15, 0);
  box(g, 5, 2.2, 4.2, new THREE.MeshStandardMaterial({ color: '#8f8a82', roughness: 0.9 }), 0, 1.4, -0.3);
  for (let i = -2; i <= 2; i++) windowFrame(g, 0.6, 0.8, i * 0.95, 1.5, 1.82, i === 0 ? litMat() : null);
  const conc = new THREE.MeshStandardMaterial({ color: '#c3bdb2', roughness: 0.85 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.15, 16, 20), conc);
  shaft.position.set(0, 10.5, 0);
  shaft.castShadow = true;
  g.add(shaft);
  // vertical ribs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = box(g, 0.25, 16, 0.25, conc, Math.cos(a) * 0.95, 10.5, Math.sin(a) * 0.95);
    rib.rotation.y = -a;
  }
  const disc = (r, h, y, mat = conc) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), mat);
    m.position.set(0, y, 0);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  disc(1.9, 0.45, 14.4);
  disc(2.25, 0.25, 14.75, M.dark);
  // the ring: a scrolling band of text that glows like the site's yellow
  const rt = ringTex();
  rt.wrapS = THREE.RepeatWrapping;
  rt.repeat.set(2, 1);
  const bandMat = new THREE.MeshBasicMaterial({ map: rt, toneMapped: false, color: new THREE.Color(1.6, 1.5, 1.2) });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.85, 48, 1, true), bandMat);
  band.position.set(0, 15.3, 0);
  g.add(band);
  disc(2.25, 0.25, 15.85, M.dark);
  disc(1.95, 0.5, 16.25);
  disc(1.5, 0.45, 16.75, conc);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 12), conc);
  top.position.set(0, 18.1, 0);
  g.add(top);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 4.2, 6), M.metal);
  mast.position.set(0, 21.3, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false }));
  beacon.position.set(0, 23.45, 0);
  g.add(beacon);
  // a thin halo that turns slowly
  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.035, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 0.5), toneMapped: false, transparent: true, opacity: 0.85 }));
  halo.position.set(0, 15.3, 0);
  halo.rotation.x = Math.PI / 2 + 0.12;
  g.add(halo);

  const anchorObj = new THREE.Object3D();
  anchorObj.position.set(0, 15.3, 2.3);
  g.add(anchorObj);
  const hit = hitBox(g, 6, 24, 6, 0, 12, 0);
  return {
    id: 'mayor', group: g, hit, lit: [],
    anchor: () => anchorObj.getWorldPosition(new THREE.Vector3()),
    update(t) {
      rt.offset.x = (t * 0.035) % 1;
      halo.rotation.z = t * 0.25;
      halo.rotation.x = Math.PI / 2 + Math.sin(t * 0.6) * 0.12;
      beacon.material.color.setRGB(Math.sin(t * 3) > 0.2 ? 3 : 0.4, 0.15, 0.1);
    },
  };
}

// ---------- 03 FSU Studio: a shopfront whose display units assemble ----------
export function fsuStudio(x) {
  const g = make('fsu', x);
  const paint = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.9 });
  const paint2 = new THREE.MeshStandardMaterial({ color: '#c4bcb0', roughness: 0.9 });
  // ground floor built around a big window opening
  box(g, 9, 3.6, 3.6, paint, 0, 1.8, -0.4); // back mass
  box(g, 1.1, 3.6, 0.4, paint, -3.95, 1.8, 1.6);
  box(g, 1.1, 3.6, 0.4, paint, 3.95, 1.8, 1.6);
  box(g, 9, 0.9, 0.4, paint, 0, 3.15, 1.6);
  box(g, 6.8, 0.45, 0.4, paint, 0, 0.225, 1.6);
  // interior: warm, lit like a shop at night
  const inside = new THREE.MeshStandardMaterial({ color: '#2b2622', emissive: '#3a2a1c', emissiveIntensity: 0.8, roughness: 1 });
  box(g, 6.8, 2.3, 0.1, inside, 0, 1.6, -0.1, { shadow: false });
  const floor = box(g, 6.8, 0.05, 1.8, new THREE.MeshStandardMaterial({ color: '#cfc6b8', roughness: 0.6 }), 0, 0.47, 0.75, { shadow: false });
  floor.receiveShadow = true;
  const glass = plane(g, 6.8, 2.25, new THREE.MeshStandardMaterial({ color: '#9fb4c8', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false }), 0, 1.6, 1.78);
  // shop light strip
  box(g, 6.4, 0.06, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.6), toneMapped: false }), 0, 2.7, 1.2, { shadow: false });
  // upper floor
  box(g, 9, 2.6, 4, paint2, 0, 4.9, -0.2);
  box(g, 9.3, 0.3, 4.3, M.trim, 0, 6.35, -0.2);
  for (const wx of [-3, 0, 3]) windowFrame(g, 1.2, 1.3, wx, 4.95, 1.82, wx === 0 ? litMat() : null);
  // sign
  const sm = new THREE.MeshStandardMaterial({ map: signTex('FSU STUDIO', { size: 60, track: 12 }), roughness: 0.6 });
  sm.emissiveMap = sm.map;
  sm.emissive = new THREE.Color('#ffffff');
  sm.emissiveIntensity = 0.6;
  plane(g, 4, 0.8, sm, 0, 3.15, 1.82);
  // striped awning
  const stripes = canvasTex(256, 64, (c, w, h) => {
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#f2f0ea' : '#121214'; c.fillRect(i * 16, 0, 16, h); }
  });
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.2), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide, roughness: 0.9 }));
  aw.position.set(0, 3.55, 2.25);
  aw.rotation.x = -Math.PI / 2 + 0.55;
  aw.castShadow = true;
  g.add(aw);

  // free-standing display units: base, panel, header
  const units = [];
  const colors = [['#ff5a3c', '#ffffff'], ['#2a6df4', '#ffd23f'], ['#16a37f', '#ffffff']];
  colors.forEach(([c1, c2], i) => {
    const u = new THREE.Group();
    u.position.set(-2.2 + i * 2.2, 0.5, 0.8);
    g.add(u);
    const art = canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = c1; c.fillRect(0, 0, w, h);
      c.fillStyle = c2; c.beginPath(); c.arc(w / 2, h * 0.38, 34, 0, Math.PI * 2); c.fill();
      c.fillRect(20, h * 0.66, w - 40, 14); c.fillRect(20, h * 0.74, w - 60, 10);
      c.fillStyle = '#111'; c.fillRect(26, h * 0.3, w - 52, 70);
      c.fillStyle = c1; c.fillRect(32, h * 0.31, w - 64, 58);
    });
    const parts = [
      { mesh: new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 0.6), new THREE.MeshStandardMaterial({ color: '#1d1d1f', roughness: 0.5 })), at: [0, 0.11, 0], from: [0, -0.2, 1.4] },
      { mesh: new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.55, 0.08), [M.dark, M.dark, M.dark, M.dark, new THREE.MeshStandardMaterial({ map: art, emissiveMap: art, emissive: '#ffffff', emissiveIntensity: 0.45 }), M.dark]), at: [0, 1.0, 0], from: [0, 2.4, 0.2] },
      { mesh: new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: 0.6 })), at: [0, 1.92, 0], from: [1.6, 2.8, 0.4] },
    ];
    parts.forEach((p) => { p.mesh.castShadow = true; u.add(p.mesh); });
    units.push({ u, parts, delay: i * 0.18 });
  });

  const hit = hitBox(g, 9.4, 6.6, 4.6, 0, 3.3, 0);
  let a = 0;
  return {
    id: 'fsu', group: g, hit, lit: [],
    anchor: () => glass.getWorldPosition(new THREE.Vector3()),
    update(t, dt, cam, near) {
      // near: 0..1, how close the camera is to this stop
      a += ((near > 0.35 ? 1 : 0) - a) * Math.min(1, dt * 1.6);
      units.forEach(({ u, parts, delay }) => {
        parts.forEach((p, k) => {
          const local = THREE.MathUtils.clamp((a * 1.6 - delay - k * 0.16) / 0.7, 0, 1);
          const e = 1 - Math.pow(1 - local, 3);
          p.mesh.position.set(
            p.at[0] + p.from[0] * (1 - e),
            p.at[1] + p.from[1] * (1 - e),
            p.at[2] + p.from[2] * (1 - e),
          );
          p.mesh.rotation.y = (1 - e) * 1.2;
          p.mesh.visible = local > 0.001;
        });
        u.rotation.y = Math.sin(t * 0.5 + u.position.x) * 0.05;
      });
    },
  };
}

// ---------- Empty plots: "Your idea here" ----------
export function plot(id, x) {
  const g = make(id, x);
  const dirt = canvasTex(256, 160, (c, w, h) => {
    c.fillStyle = '#6e4a30'; c.fillRect(0, 0, w, h);
    const r = rng(x | 0);
    for (let i = 0; i < 1400; i++) { const v = r(); c.fillStyle = `rgba(${90 + v * 60},${60 + v * 40},${36 + v * 20},0.6)`; c.fillRect(r() * w, r() * h, 2, 2); }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.6), new THREE.MeshStandardMaterial({ map: dirt, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0.02, 0.3);
  ground.receiveShadow = true;
  g.add(ground);
  // corner pegs and tape
  const tape = new THREE.MeshStandardMaterial({ color: '#e8452c', roughness: 0.6 });
  const corners = [[-4.3, -2.3], [4.3, -2.3], [4.3, 2.9], [-4.3, 2.9]];
  corners.forEach(([cx, cz]) => box(g, 0.08, 0.7, 0.08, M.wood, cx, 0.35, cz, { shadow: false }));
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4];
    const len = Math.hypot(bx - ax, bz - az);
    const t = box(g, len, 0.06, 0.02, tape, (ax + bx) / 2, 0.6, (az + bz) / 2, { shadow: false });
    t.rotation.y = -Math.atan2(bz - az, bx - ax);
  }
  // sign on two posts
  const sm = new THREE.MeshStandardMaterial({ map: ideaSignTex(), roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.25 });
  sm.emissiveMap = sm.map;
  const sign = plane(g, 2.6, 1.62, sm, -2.2, 1.8, 2.6);
  box(g, 0.1, 2.0, 0.1, M.wood, -3.3, 1.0, 2.55);
  box(g, 0.1, 2.0, 0.1, M.wood, -1.1, 1.0, 2.55);
  // a blueprint of a building that hasn't been built yet
  const bp = new THREE.Group();
  bp.position.set(1.4, 0, -0.2);
  g.add(bp);
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0.8, 1.4, 2.2), transparent: true, opacity: 0.7, toneMapped: false });
  const add = (geo, y) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat); l.position.y = y; bp.add(l); };
  add(new THREE.BoxGeometry(4.4, 5, 3.4), 2.5);
  add(new THREE.BoxGeometry(4.4, 0.01, 3.4, 4, 1, 3), 1.67);
  add(new THREE.BoxGeometry(4.4, 0.01, 3.4), 3.34);
  const roofG = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(4.6, 1.6, 3.6);
  add(roofG, 5.8);

  const hit = hitBox(g, 9, 7, 5.6, 0, 3.5, 0.3);
  return {
    id, group: g, hit, lit: [], blueprint: bp, sign,
    anchor: () => sign.getWorldPosition(new THREE.Vector3()),
    update(t) {
      lineMat.opacity = 0.45 + Math.sin(t * 2.2) * 0.25;
    },
  };
}

// ---------- 04 My Lobola: a painted homestead, a kraal and a cow ----------
export function myLobola(x) {
  const g = make('lobola', x, -6.6);
  const yard = new THREE.Mesh(new THREE.CircleGeometry(5.8, 40), M.earth);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.02, 0.5);
  yard.scale.set(1, 0.62, 1);
  yard.receiveShadow = true;
  g.add(yard);
  // main house with painted front
  const nd = ndebeleTex();
  const front = new THREE.MeshStandardMaterial({ map: nd, roughness: 0.9 });
  const house = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.2, 3.8), [M.white, M.white, M.white, M.white, front, M.white]);
  house.position.set(1.9, 1.6, -1.2);
  house.castShadow = house.receiveShadow = true;
  g.add(house);
  box(g, 6.7, 0.25, 4.1, new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.8 }), 1.9, 3.3, -1.2);
  box(g, 6.7, 0.4, 0.15, new THREE.MeshStandardMaterial({ color: '#d7372f' }), 1.9, 3.15, 0.75, { shadow: false });
  box(g, 1.0, 1.9, 0.08, new THREE.MeshStandardMaterial({ color: '#2a5fb0', roughness: 0.6 }), 0.6, 0.95, 0.72);
  const win = windowFrame(g, 1.1, 0.9, 3.4, 1.9, 0.72, litMat());
  // rondavel with a thatched cone roof
  const ron = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.55, 2.3, 24), new THREE.MeshStandardMaterial({ map: nd, roughness: 0.95 }));
  ron.material.map = nd.clone();
  ron.material.map.repeat.set(2.4, 1);
  ron.material.map.wrapS = THREE.RepeatWrapping;
  ron.material.map.needsUpdate = true;
  ron.position.set(-3.6, 1.15, -1.6);
  ron.castShadow = ron.receiveShadow = true;
  g.add(ron);
  const thatch = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.9, 14, 2), M.straw);
  thatch.position.set(-3.6, 3.2, -1.6);
  thatch.castShadow = true;
  g.add(thatch);
  // kraal: a ring of thin posts
  const kc = new THREE.Vector3(-1.2, 0, 2.0);
  const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 1, 5);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    if (a > 1.2 && a < 1.55) continue; // the opening
    const p = new THREE.Mesh(postGeo, M.wood);
    const h = 0.8 + ((i * 37) % 7) * 0.04;
    p.scale.y = h;
    p.position.set(kc.x + Math.cos(a) * 1.9, h / 2, kc.z + Math.sin(a) * 1.25);
    p.castShadow = true;
    g.add(p);
  }
  // the cow
  const cow = new THREE.Group();
  cow.position.copy(kc);
  cow.rotation.y = -0.55;
  g.add(cow);
  const hide = new THREE.MeshStandardMaterial({ map: cowTex(), roughness: 0.9 });
  const cream = new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a2418', roughness: 0.9 });
  const body = box(cow, 1.35, 0.68, 0.62, hide, 0, 0.88, 0);
  const legs = [];
  for (const lx of [-0.5, 0.5]) for (const lz of [-0.22, 0.22]) legs.push(box(cow, 0.13, 0.56, 0.13, dark, lx, 0.28, lz));
  const head = new THREE.Group();
  head.position.set(0.78, 1.15, 0);
  cow.add(head);
  box(head, 0.48, 0.42, 0.4, hide, 0.1, 0, 0);
  box(head, 0.2, 0.24, 0.3, new THREE.MeshStandardMaterial({ color: '#d9a89a' }), 0.38, -0.1, 0);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 6), cream);
    horn.position.set(0.02, 0.32, s * 0.24);
    horn.rotation.x = s * -0.7;
    horn.rotation.z = 0.15;
    head.add(horn);
    const ear = box(head, 0.06, 0.1, 0.2, hide, -0.02, 0.12, s * 0.28, { shadow: false });
    ear.rotation.x = s * 0.4;
  }
  const tail = new THREE.Group();
  tail.position.set(-0.68, 1.1, 0);
  cow.add(tail);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6), dark);
  tm.position.y = -0.3;
  tail.add(tm);
  // speech bubble
  const bubbleTex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#fff';
    c.beginPath(); c.roundRect(6, 6, w - 12, h - 34, 26); c.fill();
    c.beginPath(); c.moveTo(60, h - 30); c.lineTo(46, h - 6); c.lineTo(92, h - 30); c.fill();
    c.fillStyle = '#111'; c.font = '800 54px -apple-system, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('MOO!', w / 2, (h - 28) / 2 + 4);
  });
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false, toneMapped: false }));
  bubble.scale.set(1.4, 0.7, 1);
  bubble.position.set(kc.x + 0.9, 2.4, kc.z);
  bubble.material.opacity = 0;
  bubble.renderOrder = 10;
  g.add(bubble);
  const cowHit = hitBox(g, 2.4, 2.2, 1.8, kc.x, 1.0, kc.z);
  cowHit.userData.cow = true;

  const hit = hitBox(g, 11.5, 5.4, 6.4, 0, 2.7, 0);
  let jump = 0;
  let bubbleT = 0;
  return {
    id: 'lobola', group: g, hit, cowHit, lit: [win],
    anchor: () => win.getWorldPosition(new THREE.Vector3()),
    poke() {
      jump = 1;
      bubbleT = 1.8;
    },
    update(t, dt) {
      head.rotation.z = Math.sin(t * 1.4) * 0.08 - 0.1;
      head.rotation.y = Math.sin(t * 0.6) * 0.25;
      tail.rotation.x = Math.sin(t * 3) * 0.4;
      if (jump > 0) {
        jump = Math.max(0, jump - dt * 1.6);
        const ph = 1 - jump;
        cow.position.y = Math.sin(ph * Math.PI) * 0.6;
        body.rotation.z = Math.sin(ph * Math.PI * 2) * 0.1;
        legs.forEach((l, i) => (l.rotation.z = Math.sin(ph * Math.PI) * (i < 2 ? 0.5 : -0.5)));
      }
      if (bubbleT > 0) {
        bubbleT -= dt;
        bubble.material.opacity = Math.min(1, bubbleT * 3, (1.8 - bubbleT) * 6);
      } else bubble.material.opacity = 0;
    },
  };
}

// ---------- 05 SharpPost: a narrow tower of flipping billboards ----------
export function sharpPost(x) {
  const g = make('sharp', x);
  // facade with a window grid that glows
  const facade = canvasTex(256, 768, (c, w, h) => {
    c.fillStyle = '#26282e'; c.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 4; col++) {
      const on = r() < 0.45;
      c.fillStyle = on ? `rgba(255,${190 + r() * 40},${120 + r() * 50},${0.75 + r() * 0.25})` : '#14161c';
      c.fillRect(20 + col * 58, 20 + row * 46, 40, 30);
    }
  });
  const fmat = new THREE.MeshStandardMaterial({ map: facade, emissiveMap: facade, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.7 });
  const side = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.8 });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 4), [fmat, fmat, side, side, fmat, side]);
  tower.position.set(0, 6.5, 0);
  tower.castShadow = tower.receiveShadow = true;
  g.add(tower);
  box(g, 4.5, 0.3, 4.3, M.dark, 0, 13.15, 0);
  // ground floor
  box(g, 4.3, 1.8, 4.1, M.dark, 0, 0.9, 0);
  const sm = new THREE.MeshStandardMaterial({ map: signTex('SHARPPOST', { size: 64, track: 10, fg: '#ffffff', bg: '#0b0b0d' }) });
  sm.emissiveMap = sm.map; sm.emissive = new THREE.Color('#ffffff'); sm.emissiveIntensity = 0.9;
  plane(g, 3, 0.55, sm, 0, 1.45, 2.07);
  box(g, 1.1, 1.0, 0.06, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.5, 1.0), toneMapped: false }), 0, 0.55, 2.06, { shadow: false });

  // flip billboards
  const posts = Array.from({ length: 6 }, (_, i) => postTex(i));
  const boards = [];
  const frameMat = new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.4, metalness: 0.4 });
  const mkBoard = (w, h, px, py, pz, start) => {
    const frame = box(g, w + 0.25, h + 0.25, 0.2, frameMat, px, py, pz);
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz + 0.16);
    g.add(pivot);
    const mA = new THREE.MeshBasicMaterial({ map: posts[start % 6], toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) });
    const mB = new THREE.MeshBasicMaterial({ map: posts[(start + 1) % 6], toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mA);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mB);
    b.rotation.x = Math.PI;
    a.position.z = 0.01; b.position.z = -0.01;
    pivot.add(a, b);
    boards.push({ pivot, mA, mB, idx: start, face: 0, rot: 0, target: 0, frame });
  };
  mkBoard(3.4, 2.1, 0, 3.7, 2.1, 0);
  mkBoard(3.4, 2.1, 0, 8.4, 2.1, 2);
  // rooftop board on legs
  box(g, 0.15, 1.4, 0.15, frameMat, -1.8, 14, 0.4);
  box(g, 0.15, 1.4, 0.15, frameMat, 1.8, 14, 0.4);
  mkBoard(4.6, 2.8, 0, 16.0, 0.4, 4);
  const win = plane(g, 1.3, 1.0, litMat(), 0, 6.05, 2.02);

  const hit = hitBox(g, 5, 18, 4.6, 0, 9, 0.2);
  let next = 2.5;
  let who = 0;
  return {
    id: 'sharp', group: g, hit, lit: [win],
    anchor: () => win.getWorldPosition(new THREE.Vector3()),
    update(t, dt, cam, near, sfx) {
      next -= dt;
      if (next <= 0) {
        const b = boards[who % boards.length];
        who++;
        b.target += Math.PI;
        // load the next post onto the face that is about to show
        b.idx = (b.idx + 1) % 6;
        const showing = Math.round(b.target / Math.PI) % 2; // 1 = back face shows
        const nextTex = posts[(b.idx + 1) % 6];
        if (showing === 1) b.mB.map = posts[b.idx]; else b.mA.map = posts[b.idx];
        void nextTex;
        b.mA.needsUpdate = b.mB.needsUpdate = true;
        if (near > 0.5 && sfx) sfx();
        next = 1.4;
      }
      boards.forEach((b) => {
        b.rot += (b.target - b.rot) * Math.min(1, dt * 7);
        b.pivot.rotation.x = b.rot;
      });
    },
  };
}
