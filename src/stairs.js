import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The stairway: flights of worn stone steps with a landing between each,
// laid out along one path that the camera walks.
export const W = 3.4; // stair width
export const RUN = 0.38;
export const RISE = 0.22;
const FLIGHTS = [16, 24, 24, 24, 24, 30];
export const LANDING_IDS = ['career', 'mayor', 'fsu', 'lobola', 'podium', 'camcat', 'summit'];
const TURNS = [0.42, -0.5, 0.46, -0.42, 0.36, -0.44, 0];
const LH = 2.7; // half the walk across a landing

// ---------- tiny noise ----------
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
    w
  ) * 2 - 1;
}
export function fbm(x, y, z) {
  return vnoise(x, y, z) * 0.6 + vnoise(x * 2.3, y * 2.3, z * 2.3) * 0.28 + vnoise(x * 5.1, y * 5.1, z * 5.1) * 0.12;
}

// A block with rounded, chipped edges: a rounded box pushed about by noise,
// more at the corners and edges than across the faces.
export function stoneBlock(w, h, d, seed = 0, { amp = 0.035, radius = 0.05, seg = 3, sag = 0 } = {}) {
  let g = new RoundedBoxGeometry(w, h, d, seg, radius);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ex = Math.abs(v.x) / (w / 2), ey = Math.abs(v.y) / (h / 2), ez = Math.abs(v.z) / (d / 2);
    const edge = Math.pow(Math.max(Math.min(ex, ey), Math.min(ey, ez), Math.min(ex, ez)), 6);
    const n = fbm(v.x * 2.2 + seed * 7.3, v.y * 2.2 + seed * 3.1, v.z * 2.2 - seed);
    const k = amp * (0.35 + 0.65 * edge);
    v.x += (v.x / (w / 2)) * k * n * 0.6;
    v.z += (v.z / (d / 2)) * k * n * 0.6;
    // top faces wear down at the front edge (feet) and sag a touch in the middle
    if (v.y > 0) v.y += k * (n - 0.4 * edge) - sag * (1 - Math.min(1, Math.abs(v.x) / (w / 2)) ** 2);
    else v.y += k * n * 0.5;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- world-space (triplanar) stone so no texture stretches ----------
export function stoneMaterial(tex, { color = '#ffffff', scale = 0.55, rough = 1, normalScale = 1.1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  m.customProgramCacheKey = () => 'tri-stone';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tC = { value: tex.color };
    sh.uniforms.tR = { value: tex.rough };
    sh.uniforms.tN = { value: tex.normal };
    sh.uniforms.tN2 = { value: tex.normal2 };
    sh.uniforms.tScale = { value: scale };
    sh.uniforms.tNS = { value: normalScale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTpPos;\nvarying vec3 vTpN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 tpW = vec4(transformed, 1.0);
        vec3 tpN = objectNormal;
        #ifdef USE_INSTANCING
          tpW = instanceMatrix * tpW;
          tpN = mat3(instanceMatrix) * tpN;
        #endif
        vTpPos = (modelMatrix * tpW).xyz;
        vTpN = normalize(mat3(modelMatrix) * tpN);`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTpPos; varying vec3 vTpN;
        uniform sampler2D tC; uniform sampler2D tR; uniform sampler2D tN; uniform sampler2D tN2;
        uniform float tScale; uniform float tNS;
        vec3 tpW(vec3 n){ vec3 b = pow(abs(n), vec3(4.0)); return b / (b.x + b.y + b.z); }
        vec4 tri(sampler2D t, vec3 p, vec3 w){
          return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
        }
        vec3 triN(sampler2D t, vec3 p, vec3 n, vec3 w, float s){
          vec3 nx = texture2D(t, p.zy).xyz * 2.0 - 1.0;
          vec3 ny = texture2D(t, p.xz).xyz * 2.0 - 1.0;
          vec3 nz = texture2D(t, p.xy).xyz * 2.0 - 1.0;
          nx.xy *= s; ny.xy *= s; nz.xy *= s;
          // whiteout blend into world space
          nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
          ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
          nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
          return normalize(nx.zyx * w.x + ny.xzy * w.y + nz.xyz * w.z);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `vec3 tpWt = tpW(vTpN);
        vec3 tpP = vTpPos * tScale;
        vec3 tpCol = tri(tC, tpP, tpWt).rgb;
        vec3 tpCol2 = tri(tC, tpP * 0.17 + 0.31, tpWt).rgb;
        diffuseColor.rgb *= tpCol * mix(0.82, 1.12, tpCol2.g);
        // soot and damp low on each block face, the tops stay paler
        diffuseColor.rgb *= mix(0.86, 1.04, smoothstep(-0.2, 0.9, vTpN.y));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness * tri(tR, tpP, tpWt).g;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 tpNW = triN(tN, tpP, normalize(vTpN), tpWt, tNS);
        vec3 tpNW2 = triN(tN2, tpP * 2.7, normalize(vTpN), tpWt, tNS * 0.5);
        normal = normalize((viewMatrix * vec4(normalize(tpNW + tpNW2 - normalize(vTpN)), 0.0)).xyz);`
      );
  };
  return m;
}

// ---------- the path ----------
export function buildPath() {
  const segs = [];
  let pos = new THREE.Vector3(0, 0, 0);
  let head = 0; // 0 = toward -z
  let u = 0;
  const dirOf = (h) => new THREE.Vector3(Math.sin(h), 0, -Math.cos(h));
  // a short flat run of paving at the bottom, so the climb starts on solid ground
  {
    const L = 3.2;
    const d = dirOf(head);
    segs.push({ type: 'flat', u0: u, L, p0: pos.clone(), dir: d, head, y: 0 });
    // the ground you start on: a round stone terrace, like the landings
    var base = { id: 'base', index: -1, center: pos.clone().addScaledVector(d, L * 0.35), y: 0, head: Math.PI, head2: 0, base: true };
    pos.addScaledVector(d, L);
    u += L;
  }
  const landings = [];
  FLIGHTS.forEach((n, i) => {
    const d = dirOf(head);
    const L = n * RUN;
    const y0 = pos.y;
    segs.push({ type: 'flight', u0: u, L, p0: pos.clone(), dir: d, head, y0, y1: y0 + n * RISE, n });
    pos = pos.clone().addScaledVector(d, L);
    pos.y = y0 + n * RISE;
    u += L;
    // landing: walk in, turn, walk out (a soft curve through the middle)
    const a = pos.clone();
    const C = pos.clone().addScaledVector(d, LH);
    const head2 = head + TURNS[i];
    const d2 = dirOf(head2);
    const b = C.clone().addScaledVector(d2, LH);
    const curve = new THREE.QuadraticBezierCurve3(a, C, b);
    const Lc = curve.getLength();
    const side = i % 2 === 0 ? 1 : -1; // which side the plinth stands on
    const mid = dirOf(head + TURNS[i] / 2);
    const right = new THREE.Vector3(-mid.z, 0, mid.x);
    const isTop = LANDING_IDS[i] === 'summit';
    const plinth = C.clone().addScaledVector(right, side * 2.25).addScaledVector(mid, 0.15);
    const land = { id: LANDING_IDS[i], index: i, center: C.clone(), y: pos.y, u: u + Lc / 2, head, head2, mid, right, side, plinth, top: isTop };
    landings.push(land);
    segs.push({ type: 'landing', u0: u, L: Lc, curve, y: pos.y, landing: land });
    pos = b.clone();
    u += Lc;
    head = head2;
  });
  // past the summit the stairs keep going up into the light, never reached
  const d = dirOf(head);
  const ghost = { type: 'flight', u0: u, L: 60 * RUN, p0: pos.clone(), dir: d, head, y0: pos.y, y1: pos.y + 60 * RISE, n: 60, ghost: true };
  segs.push(ghost);
  const total = landings[landings.length - 1].u + 1.2; // you stop on the summit
  return { segs, landings, total, ghost, base };
}

const smooth = (t) => t * t * (3 - 2 * t);

// Where your feet are, which way the path runs, and how far into the steps you are.
export function sampleAt(path, u, out = {}) {
  const segs = path.segs;
  let s = segs[segs.length - 1];
  for (const g of segs) if (u <= g.u0 + g.L) { s = g; break; }
  const t = THREE.MathUtils.clamp(u - s.u0, 0, s.L);
  out.p = out.p || new THREE.Vector3();
  out.dir = out.dir || new THREE.Vector3();
  if (s.type === 'flat') {
    out.p.copy(s.p0).addScaledVector(s.dir, t);
    out.p.y = s.y;
    out.dir.copy(s.dir);
    out.step = 0;
  } else if (s.type === 'flight') {
    out.p.copy(s.p0).addScaledVector(s.dir, t);
    // a smooth line up the steps, eased on and off each landing
    let y = s.y0 + THREE.MathUtils.clamp(t / RUN + 0.5, 0, s.n) * RISE;
    const blendIn = smooth(THREE.MathUtils.clamp(t / 0.5, 0, 1));
    const blendOut = smooth(THREE.MathUtils.clamp((s.L - t) / 0.5, 0, 1));
    y = THREE.MathUtils.lerp(s.y0, y, blendIn);
    y = THREE.MathUtils.lerp(s.y1, y, blendOut);
    out.p.y = y;
    out.dir.copy(s.dir);
    out.step = t / RUN; // step count, drives the footsteps
    out.climb = 1;
  } else {
    const k = t / s.L;
    s.curve.getPoint(k, out.p);
    s.curve.getTangent(k, out.dir);
    out.dir.y = 0;
    out.dir.normalize();
    out.p.y = s.y;
    out.step = 0;
    out.climb = 0;
  }
  out.seg = s;
  return out;
}

// ---------- geometry ----------
export function buildStairs(scene, path, tex, tier) {
  const group = new THREE.Group();
  scene.add(group);
  const mat = stoneMaterial(tex, { scale: 0.6 });
  const matDark = stoneMaterial(tex, { color: '#c9c4bc', scale: 0.4 });
  const dummy = new THREE.Object3D();
  const rand = (() => { let a = 1337; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const shadows = tier.shadows;

  const addInstanced = (geos, list, material, cast = true) => {
    // spread the transforms over a few shape variants
    const buckets = geos.map(() => []);
    list.forEach((m, i) => buckets[i % geos.length].push(m));
    geos.forEach((g, gi) => {
      if (!buckets[gi].length) return;
      const im = new THREE.InstancedMesh(g, material, buckets[gi].length);
      buckets[gi].forEach((m, k) => im.setMatrixAt(k, m));
      im.castShadow = cast && shadows;
      im.receiveShadow = shadows;
      im.frustumCulled = false;
      group.add(im);
    });
  };
  const mtx = (x, y, z, ry, rx = 0, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };

  // steps: each one its own block, split in two or three stones across
  const STEP_H = 0.55;
  const stepGeos = [], stepMats = [];
  const halfGeos = [], halfMats = [];
  for (let v = 0; v < 6; v++) stepGeos.push(stoneBlock(W - 0.02, STEP_H, RUN + 0.07, v + 1, { amp: 0.032, radius: 0.045, sag: 0.012 }));
  for (let v = 0; v < 6; v++) halfGeos.push(stoneBlock(W / 2 - 0.02, STEP_H, RUN + 0.07, v + 11, { amp: 0.034, radius: 0.045, sag: 0.008 }));
  const cheekGeos = [], cheekMats = [];
  for (let v = 0; v < 4; v++) cheekGeos.push(stoneBlock(0.55, 0.62, 1.6, v + 21, { amp: 0.05, radius: 0.06 }));
  const massMats = [];
  const massGeo = stoneBlock(W + 1.1, 2.6, 1, 31, { amp: 0.06, radius: 0.12 });

  path.segs.forEach((s) => {
    if (s.type !== 'flight') return;
    const right = new THREE.Vector3(-s.dir.z, 0, s.dir.x);
    for (let i = 1; i <= s.n; i++) {
      const c = s.p0.clone().addScaledVector(s.dir, (i - 0.5) * RUN + 0.02);
      const top = s.y0 + i * RISE;
      const jy = (rand() - 0.5) * 0.012;
      const jr = (rand() - 0.5) * 0.012;
      const tilt = (rand() - 0.5) * 0.01;
      if (rand() < 0.55) {
        stepMats.push(mtx(c.x, top - STEP_H / 2 + jy, c.z, -s.head + jr, tilt, (rand() - 0.5) * 0.008));
      } else {
        for (const sd of [-1, 1]) {
          const cc = c.clone().addScaledVector(right, sd * W / 4);
          halfMats.push(mtx(cc.x, top - STEP_H / 2 + (rand() - 0.5) * 0.016, cc.z, -s.head + (rand() - 0.5) * 0.02, (rand() - 0.5) * 0.012, (rand() - 0.5) * 0.012));
        }
      }
    }
    // cheek walls up both sides
    const ang = Math.atan2(RISE, RUN);
    const len = Math.hypot(s.L, s.n * RISE);
    const nCheek = Math.ceil(len / 1.5);
    for (const sd of [-1, 1]) {
      for (let k = 0; k < nCheek; k++) {
        const f = (k + 0.5) / nCheek;
        const c = s.p0.clone().addScaledVector(s.dir, f * s.L).addScaledVector(right, sd * (W / 2 + 0.27));
        const y = s.y0 + f * s.n * RISE + 0.22;
        cheekMats.push(mtx(c.x, y + (rand() - 0.5) * 0.03, c.z, -s.head + (rand() - 0.5) * 0.02, ang));
      }
    }
    // the solid mass underneath
    const nMass = Math.ceil(s.L / 0.95);
    for (let k = 0; k < nMass; k++) {
      const f = (k + 0.5) / nMass;
      const c = s.p0.clone().addScaledVector(s.dir, f * s.L);
      const y = s.y0 + f * s.n * RISE - STEP_H - 1.25;
      massMats.push(mtx(c.x, y, c.z, -s.head + (rand() - 0.5) * 0.02));
    }
  });
  addInstanced(stepGeos, stepMats, mat);
  addInstanced(halfGeos, halfMats, mat);
  addInstanced(cheekGeos, cheekMats, mat);
  const mass = new THREE.InstancedMesh(massGeo, matDark, massMats.length);
  massMats.forEach((m, i) => mass.setMatrixAt(i, m));
  mass.receiveShadow = shadows;
  mass.frustumCulled = false;
  group.add(mass);

  // landings: a big round drum of stone, paved on top, with posts round the rim
  const slabGeos = [];
  for (let v = 0; v < 5; v++) slabGeos.push(stoneBlock(0.94, 0.3, 0.94, v + 41, { amp: 0.022, radius: 0.035 }));
  const slabMats = [];
  const postGeos = [stoneBlock(0.42, 1.05, 0.42, 51, { amp: 0.04, radius: 0.06 }), stoneBlock(0.4, 0.98, 0.44, 52, { amp: 0.05, radius: 0.07 })];
  const postMats = [];
  const R = 3.55;
  const drumGeo = new THREE.CylinderGeometry(R + 0.1, R + 0.45, 3.2, 14, 3, false);
  {
    const p = drumGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = fbm(v.x * 1.3, v.y * 1.3, v.z * 1.3);
      const r = Math.hypot(v.x, v.z);
      if (r > 0.5) {
        v.x *= 1 + n * 0.03;
        v.z *= 1 + n * 0.03;
      }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    drumGeo.computeVertexNormals();
  }
  [path.base, ...path.landings].forEach((L) => {
    const R2 = L.top ? R + 1.8 : L.base ? R + 0.6 : R;
    const drum = new THREE.Mesh(drumGeo, matDark);
    drum.scale.set(R2 / R, 1, R2 / R);
    drum.position.set(L.center.x, L.y - 1.9, L.center.z);
    drum.receiveShadow = shadows;
    group.add(drum);
    const rot = -L.head - 0.07 * L.index;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let gx = -R2; gx <= R2; gx += 0.96) {
      for (let gz = -R2; gz <= R2; gz += 0.96) {
        const off = (Math.round(gz / 0.96) % 2) * 0.48;
        const lx = gx + off;
        if (Math.hypot(lx, gz) > R2 - 0.35) continue;
        const x = L.center.x + lx * cs - gz * sn;
        const z = L.center.z + lx * sn + gz * cs;
        slabMats.push(mtx(x, L.y - 0.15 + (rand() - 0.5) * 0.012, z, rot + (rand() - 0.5) * 0.02, (rand() - 0.5) * 0.01, (rand() - 0.5) * 0.01));
      }
    }
    // rim posts, leaving gaps where the stairs come in and go out
    const nPost = L.top ? 18 : 12;
    for (let k = 0; k < nPost; k++) {
      const a = (k / nPost) * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a);
      const inD = -Math.sin(L.head) * dx + Math.cos(L.head) * dz; // toward where you came from
      const outD = Math.sin(L.head2) * dx - Math.cos(L.head2) * dz;
      if (inD > 0.72 || (!L.top && outD > 0.72)) continue;
      const x = L.center.x + dx * (R2 - 0.2);
      const z = L.center.z + dz * (R2 - 0.2);
      postMats.push(mtx(x, L.y + 0.38 + (rand() - 0.5) * 0.06, z, rand() * 3, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05));
    }
  });
  addInstanced(slabGeos, slabMats, mat);
  addInstanced(postGeos, postMats, mat);

  // plinths for the six finds
  const plinthGeo = makePlinth();
  path.landings.forEach((L) => {
    if (L.top) return;
    const m = new THREE.Mesh(plinthGeo, mat);
    m.position.set(L.plinth.x, L.y, L.plinth.z);
    m.rotation.y = -L.head;
    m.castShadow = shadows;
    m.receiveShadow = shadows;
    group.add(m);
  });

  return { group, mat };
}

function makePlinth() {
  // a turned stone pedestal: base, shaft, cap
  const pts = [
    [0, 0], [0.48, 0], [0.48, 0.08], [0.42, 0.12], [0.42, 0.2], [0.34, 0.26], [0.3, 0.32],
    [0.27, 0.9], [0.31, 0.95], [0.31, 1.0], [0.4, 1.04], [0.42, 1.1], [0.42, 1.16], [0, 1.16],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  let g = new THREE.LatheGeometry(pts, 20);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 4 + 3, v.y * 4, v.z * 4);
    const r = Math.hypot(v.x, v.z);
    if (r > 0.01) {
      const s = 1 + n * 0.035;
      v.x *= s;
      v.z *= s;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
