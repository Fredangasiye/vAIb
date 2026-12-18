import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';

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

// ---------- 01 Career Compass: an open brass pocket compass ----------
export function compass() {
  const { group, holder, hit } = base('career');
  const brass = M.brass();
  const r = 0.26;
  // case: a turned rim
  const rim = new THREE.LatheGeometry(
    [[0, -0.04], [r * 0.92, -0.04], [r, -0.025], [r * 1.02, 0], [r, 0.03], [r * 0.93, 0.035], [r * 0.9, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)),
    64
  );
  const body = new THREE.Group();
  holder.add(body);
  const caseM = new THREE.Mesh(rim, brass);
  caseM.castShadow = true;
  body.add(caseM);
  const face = canvasTex(1024, 1024, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#f6eedb');
    g.addColorStop(1, '#d9cba8');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.strokeStyle = '#3b2f22';
    c.fillStyle = '#3b2f22';
    for (const rr of [470, 440, 300]) { c.lineWidth = rr === 470 ? 6 : 2; c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.stroke(); }
    for (let i = 0; i < 360; i += 2) {
      const a = (i * Math.PI) / 180;
      const len = i % 30 === 0 ? 42 : i % 10 === 0 ? 26 : 14;
      c.lineWidth = i % 30 === 0 ? 4 : 2;
      c.beginPath();
      c.moveTo(Math.sin(a) * 440, -Math.cos(a) * 440);
      c.lineTo(Math.sin(a) * (440 - len), -Math.cos(a) * (440 - len));
      c.stroke();
    }
    // the rose
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const L = i % 2 === 0 ? 290 : 180;
      c.save();
      c.rotate(a);
      c.beginPath(); c.moveTo(0, -L); c.lineTo(28, 0); c.lineTo(0, 0); c.closePath(); c.fillStyle = '#3b2f22'; c.fill();
      c.beginPath(); c.moveTo(0, -L); c.lineTo(-28, 0); c.lineTo(0, 0); c.closePath(); c.fillStyle = '#b8a47e'; c.fill();
      c.restore();
    }
    c.fillStyle = '#3b2f22';
    c.font = `600 76px ${SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, d]) => {
      const a = (d * Math.PI) / 180;
      c.fillText(t, Math.sin(a) * 365, -Math.cos(a) * 365);
    });
    c.font = `500 28px ${SERIF}`;
    c.fillText('CAREER  COMPASS', 0, 150);
  });
  const faceM = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 64), new THREE.MeshStandardMaterial({ map: face, roughness: 0.55 }));
  faceM.rotation.x = -Math.PI / 2;
  faceM.position.y = -0.01;
  body.add(faceM);
  // needle
  const needle = new THREE.Group();
  needle.position.y = 0.006;
  body.add(needle);
  const half = (len, col, met) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0.014, 0); s.lineTo(0, len); s.lineTo(-0.014, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
    g.rotateX(-Math.PI / 2);
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, metalness: met, roughness: 0.3 }));
  };
  const nN = half(0.2, '#b3261e', 0.2);
  nN.rotation.y = 0;
  needle.add(nN);
  const nS = half(0.2, '#2b2f36', 0.9);
  nS.rotation.y = Math.PI;
  needle.add(nS);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 16), brass);
  pin.position.y = 0.006;
  needle.add(pin);
  // glass
  const glass = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 48, 12, 0, Math.PI * 2, 0, 0.42), M.glass());
  glass.scale.y = 0.35;
  glass.position.y = 0.0;
  body.add(glass);
  // hinged lid, open
  const lid = new THREE.Group();
  lid.position.set(0, 0, -r);
  body.add(lid);
  const lidM = new THREE.Mesh(rim, brass);
  lidM.position.z = r;
  lidM.rotation.x = Math.PI;
  lid.add(lidM);
  const lidIn = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.9, 64),
    new THREE.MeshStandardMaterial({
      color: '#e0c07a', metalness: 1, roughness: 0.36,
      map: canvasTex(512, 512, (c, w, h) => {
        // engine-turned engraving on the inside of the lid
        c.fillStyle = '#d9c39a';
        c.fillRect(0, 0, w, h);
        c.translate(w / 2, h / 2);
        for (let r = 6; r < 250; r += 5) {
          c.strokeStyle = r % 10 ? 'rgba(90,64,30,.18)' : 'rgba(255,245,220,.25)';
          c.lineWidth = 2;
          c.beginPath();
          for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
            const rr = r + Math.sin(a * 12) * 2.2;
            c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          c.stroke();
        }
        c.fillStyle = 'rgba(80,56,24,.55)';
        c.font = `italic 600 64px ${SERIF}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('Find your way', 0, 0);
      }),
    })
  );
  lidIn.position.set(0, -0.02, r);
  lidIn.rotation.x = Math.PI / 2;
  lid.add(lidIn);
  lid.rotation.x = -1.95;
  // bow
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 10, 32), brass);
  bow.position.set(0, 0, r + 0.06);
  bow.rotation.x = Math.PI / 2;
  body.add(bow);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.04, 16), brass);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, 0, r + 0.012);
  body.add(stem);
  body.rotation.x = 0.95; // tipped up to face you
  holder.add(glowSprite('255,214,150', 1.8, 0.35));

  let nv = 0, na = 2.5;
  return {
    id: 'career', group, hit, holder,
    update(t, dt, near) {
      // the needle hunts, then settles toward north
      const target = Math.sin(t * 0.7) * 0.12 + Math.sin(t * 2.3) * 0.04;
      nv += ((target - na) * 9 - nv * 1.6) * dt;
      na += nv * dt;
      needle.rotation.y = na;
      body.rotation.z = Math.sin(t * 0.5) * 0.12;
    },
    poke() { nv += 14; },
  };
}

// ---------- 02 Mayor Meter: an old panel meter in a bakelite case ----------
export function meter() {
  const { group, holder, hit } = base('mayor');
  const body = new THREE.Group();
  holder.add(body);
  const w = 0.56, h = 0.4, d = 0.16;
  const caseG = new RoundedBoxGeometry(w, h, d, 4, 0.04);
  const caseM = new THREE.Mesh(caseG, M.bakelite());
  caseM.castShadow = true;
  body.add(caseM);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(w - 0.06, h - 0.07, 0.02, 3, 0.02), M.brass());
  bezel.position.z = d / 2;
  body.add(bezel);
  const labels = [['MISSED', '#a3322a'], ['WAITING', '#6d6a63'], ['STARTED', '#b9832a'], ['DELIVERED', '#3d7a43']];
  const face = canvasTex(1024, 720, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f4ecd8');
    g.addColorStop(1, '#e2d5b6');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.94, R = H * 0.76;
    const a0 = -Math.PI / 2 - 0.85, a1 = -Math.PI / 2 + 0.85;
    labels.forEach(([, col], i) => {
      c.strokeStyle = col;
      c.lineWidth = 26;
      c.beginPath();
      c.arc(cx, cy, R, a0 + ((a1 - a0) * i) / 4 + 0.01, a0 + ((a1 - a0) * (i + 1)) / 4 - 0.01);
      c.stroke();
    });
    c.strokeStyle = '#2b2219';
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40;
      const L = i % 10 === 0 ? 50 : i % 5 === 0 ? 34 : 20;
      c.lineWidth = i % 5 === 0 ? 4 : 2;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22));
      c.lineTo(cx + Math.cos(a) * (R - 22 - L), cy + Math.sin(a) * (R - 22 - L));
      c.stroke();
    }
    c.fillStyle = '#2b2219';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `600 30px ${SANS}`;
    labels.forEach(([t], i) => {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / 4;
      c.save();
      c.translate(cx + Math.cos(a) * (R + 40), cy + Math.sin(a) * (R + 40));
      c.rotate(a + Math.PI / 2);
      c.fillText(t, 0, 0);
      c.restore();
    });
    c.font = `500 34px ${SERIF}`;
    c.fillText('MAYOR METER', cx, H * 0.6);
    c.font = `400 22px ${SANS}`;
    c.fillStyle = '#6b5d48';
    c.fillText('PROMISES  ·  JOHANNESBURG', cx, H * 0.68);
  });
  const faceM = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.11), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }));
  faceM.position.z = d / 2 + 0.012;
  body.add(faceM);
  const needle = new THREE.Group();
  const fh = h - 0.11;
  needle.position.set(0, -fh / 2 + fh * 0.06, d / 2 + 0.02);
  body.add(needle);
  const nd = new THREE.Mesh(new THREE.BoxGeometry(0.004, fh * 0.78, 0.002), new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.4 }));
  nd.position.y = fh * 0.39;
  needle.add(nd);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20), M.darkBrass());
  hub.rotation.x = Math.PI / 2;
  needle.add(hub);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.09), M.glass());
  glass.position.z = d / 2 + 0.03;
  body.add(glass);
  // screws in the corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 16), M.brass());
    sc.rotation.x = Math.PI / 2;
    sc.position.set(sx * (w / 2 - 0.022), sy * (h / 2 - 0.022), d / 2 + 0.004);
    body.add(sc);
  }
  holder.add(glowSprite('255,220,170', 1.8, 0.3));
  let v = 0, a = -0.85;
  return {
    id: 'mayor', group, hit, holder,
    update(t, dt, near) {
      // the needle climbs to "started", trembles, and leans toward "delivered"
      const target = 0.12 + Math.sin(t * 0.45) * 0.2 + Math.sin(t * 3.7) * 0.02;
      v += ((target - a) * 14 - v * 2.2) * dt;
      a += v * dt;
      needle.rotation.z = -a;
      body.rotation.y = Math.sin(t * 0.4) * 0.15;
    },
    poke() { v -= 8; },
  };
}

// ---------- 03 FSU Studio: a little free-standing display unit, screen alive ----------
export function fsu() {
  const { group, holder, hit } = base('fsu');
  const body = new THREE.Group();
  holder.add(body);
  const steel = M.steel();
  const W = 0.36, H = 0.84, D = 0.06;
  const frame = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.025), steel);
  frame.castShadow = true;
  body.add(frame);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.035, 0.28, 3, 0.012), steel);
  foot.position.y = -H / 2 - 0.02;
  body.add(foot);
  const cv = document.createElement('canvas');
  cv.width = 360;
  cv.height = 800;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.04, H - 0.06),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, color: new THREE.Color(1.6, 1.6, 1.6) })
  );
  screen.position.z = D / 2 + 0.001;
  body.add(screen);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, H - 0.06), new THREE.MeshStandardMaterial({ color: '#16171a', metalness: 0.6, roughness: 0.4 }));
  back.rotation.y = Math.PI;
  back.position.z = -D / 2 - 0.001;
  body.add(back);
  const draw = (t) => {
    const w = cv.width, h = cv.height;
    const g = ctx.createLinearGradient(0, 0, w, h);
    const hue = (t * 12) % 360;
    g.addColorStop(0, `hsl(${hue},55%,18%)`);
    g.addColorStop(1, `hsl(${(hue + 60) % 360},65%,32%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // a product card sliding into place, like a design being made
    const k = (t * 0.25) % 1;
    const e = 1 - Math.pow(1 - Math.min(1, k * 2), 3);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(36, 120 + (1 - e) * 200, w - 72, 360, 24);
    ctx.fill();
    ctx.fillStyle = `hsl(${(hue + 30) % 360},70%,55%)`;
    ctx.beginPath();
    ctx.arc(w / 2, 290 + (1 - e) * 200, 90 * e, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `600 46px ${SANS}`;
    ctx.fillText('FSU Studio', w / 2, 590);
    ctx.font = `400 24px ${SANS}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('Designed in minutes', w / 2, 632);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 80, 680, 160, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText('Create', w / 2, 712);
    tex.needsUpdate = true;
  };
  draw(0);
  holder.add(glowSprite('190,210,255', 2.0, 0.3));
  let last = -1;
  return {
    id: 'fsu', group, hit, holder,
    update(t, dt, near) {
      if (near && t - last > 1 / 20) { draw(t); last = t; }
      body.rotation.y = Math.sin(t * 0.35) * 0.35;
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
  const gold = M.gold();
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

// ---------- 05 SharpPost: a folded paper plane in flight ----------
export function plane() {
  const { group, holder, hit } = base('sharp');
  // nose at +x; two wings and a keel, folded from one sheet
  const v = [
    [0.36, 0, 0], [-0.24, 0.02, 0.2], [-0.24, 0.02, 0.012], // left wing
    [0.36, 0, 0], [-0.24, 0.02, -0.012], [-0.24, 0.02, -0.2], // right wing
    [0.36, 0, 0], [-0.24, 0.02, 0.012], [-0.24, -0.07, 0.0], // left keel
    [0.36, 0, 0], [-0.24, -0.07, 0.0], [-0.24, 0.02, -0.012], // right keel
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.computeVertexNormals();
  const paperTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f7f4ee';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      c.fillStyle = `rgba(120,110,90,${Math.random() * 0.05})`;
      c.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });
  const uv = [];
  for (let i = 0; i < v.length; i++) uv.push(v[i][0] + 0.5, v[i][2] + 0.5);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = M.paper();
  mat.map = paperTex;
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = true;
  const fly = new THREE.Group();
  fly.add(mesh);
  const tiltG = new THREE.Group();
  tiltG.rotation.x = 0.55; // look down on it a little, so the wings show
  tiltG.scale.setScalar(1.05);
  tiltG.add(fly);
  holder.add(tiltG);
  // a faint trail of sparks behind it
  const trailN = 40;
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailN * 3), 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ color: '#ffe2b0', size: 0.025, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.frustumCulled = false;
  tiltG.add(trail);
  holder.add(glowSprite('255,236,200', 1.8, 0.3));
  let loop = 0;
  const tmp = new THREE.Vector3();
  return {
    id: 'sharp', group, hit, holder,
    update(t, dt, near) {
      // a slow lazy figure-eight around the plinth top
      const a = t * 0.5 + loop;
      const x = Math.sin(a) * 0.22, z = Math.sin(a * 2) * 0.1, y = Math.sin(a * 1.3) * 0.05;
      const dx = Math.cos(a) * 0.22, dz = Math.cos(a * 2) * 0.2;
      fly.position.set(x, y, z);
      fly.rotation.set(0, Math.atan2(-dz, dx), 0);
      fly.rotateX(-dz * 1.6);
      if (loop > 0) loop = Math.max(0, loop - dt * 3);
      const p = tg.attributes.position;
      for (let i = trailN - 1; i > 0; i--) p.setXYZ(i, p.getX(i - 1) + (Math.random() - 0.5) * 0.002, p.getY(i - 1) - 0.0015, p.getZ(i - 1));
      tmp.set(-0.24, 0.0, 0).applyEuler(fly.rotation).add(fly.position);
      p.setXYZ(0, tmp.x, tmp.y, tmp.z);
      p.needsUpdate = true;
    },
    poke() { loop = 3; },
  };
}
