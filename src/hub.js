import * as THREE from 'three';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Grade } from './post.js';

// The room before the climb: a dark, futuristic chamber with the word vAIb
// burning in the middle and the ways in turning slowly around it.
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
const CYAN = new THREE.Color('#38e1ff');
const ICE = new THREE.Color('#dff6ff');
// the room's theme is black and grey; only the vAIb word keeps its blue
const GREY = new THREE.Color('#c4c7cb');
const SILVER = new THREE.Color('#ececee');

export const OPTIONS = [
  { id: 'stairs', name: 'The Stairway', line: 'Climb to our six apps', icon: 'stairs' },
  { id: 'about', name: 'About', line: 'What vaib is', icon: 'about' },
  { id: 'build', name: 'Build with us', line: 'Tell us your idea', icon: 'spark' },
  { id: 'contact', name: 'Contact', line: 'Talk to us', icon: 'mail' },
  { id: 'vision', name: 'Our vision', line: 'Step into the future we build', icon: 'eye' },
];

function cardTexture(o, i, n) {
  // the print on a white ceramic tile: graphite ink, one cyan accent, transparent elsewhere
  const c = document.createElement('canvas');
  const SC = 2; // draw at double size so the panels stay crisp up close
  c.width = 640 * SC; c.height = 400 * SC;
  const g = c.getContext('2d');
  g.scale(SC, SC);
  const W = 640, H = 400;
  const INK = '#0c0f13', SOFT = '#262d35', FAINT = 'rgba(12,15,19,0.45)', ACC = '#3c4248';
  // a fine glazed inset line, like the edge of a tile
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.lineWidth = 2; g.strokeStyle = 'rgba(20,26,32,0.16)'; rr(22, 22, W - 44, H - 44, 26); g.stroke();
  // index and a row of ticks
  g.fillStyle = SOFT;
  g.font = '500 23px "JetBrains Mono", ui-monospace, Menlo, monospace';
  g.fillText(`${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, 48, 70);
  g.fillStyle = FAINT;
  for (let t = 0; t < 14; t++) g.fillRect(W - 64 - t * 14, 54, 5, t % 4 === 0 ? 18 : 10);
  // the icon
  g.save();
  g.translate(82, 200);
  g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  if (o.icon === 'stairs') { g.moveTo(-34, 34); g.lineTo(-14, 34); g.lineTo(-14, 14); g.lineTo(6, 14); g.lineTo(6, -6); g.lineTo(26, -6); g.lineTo(26, -26); g.lineTo(40, -26); }
  else if (o.icon === 'about') { g.arc(0, 0, 36, 0, Math.PI * 2); g.moveTo(0, -2); g.lineTo(0, 18); g.moveTo(0, -16); g.lineTo(0, -14); }
  else if (o.icon === 'spark') { for (let a = 0; a < 4; a++) { const r = a * Math.PI / 2; g.moveTo(Math.cos(r) * 8, Math.sin(r) * 8); g.lineTo(Math.cos(r) * 38, Math.sin(r) * 38); } g.moveTo(22, -22); g.lineTo(14, -14); g.moveTo(-22, 22); g.lineTo(-14, 14); }
  else if (o.icon === 'grid') { for (const [x, y] of [[-34, -34], [6, -34], [-34, 6], [6, 6]]) g.rect(x, y, 28, 28); }
  else if (o.icon === 'eye') { g.moveTo(-40, 0); g.quadraticCurveTo(0, -36, 40, 0); g.quadraticCurveTo(0, 36, -40, 0); g.moveTo(14, 0); g.arc(0, 0, 14, 0, Math.PI * 2); }
  else { g.rect(-36, -24, 72, 48); g.moveTo(-36, -24); g.lineTo(0, 6); g.lineTo(36, -24); }
  g.stroke();
  g.restore();
  // title and line
  g.fillStyle = INK;
  g.font = '600 54px Sora, "Inter Variable", "Helvetica Neue", Arial, sans-serif';
  g.fillText(o.name, 152, 216);
  g.fillStyle = SOFT;
  g.font = '450 29px "Inter Variable", "Helvetica Neue", Arial, sans-serif';
  g.fillText(o.line, 154, 262);
  // a short cyan rule and the call to action
  g.fillStyle = ACC; g.fillRect(48, H - 66, 46, 4);
  g.font = '500 21px "JetBrains Mono", ui-monospace, Menlo, monospace';
  g.fillText('TAP TO ENTER  \u203a', W - 262, H - 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function glowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// options: the panels on the ring. view: the size to draw at (a scrolling page passes its own,
// so a phone's address bar sliding away doesn't resize the picture)
export function makeHub(renderer, tier, font, { options: OPTS = OPTIONS, view = { get w() { return innerWidth; }, get h() { return innerHeight; } } } = {}) {
  const scene = new THREE.Scene();
  const BG = new THREE.Color('#050506');
  scene.background = BG;
  scene.fog = new THREE.FogExp2(BG, 0.05);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(50, view.w / view.h, 0.1, 200);
  const t0 = { v: 0 }; // time since the room came on, for the power-up
  const glow = glowTex();

  scene.add(new THREE.HemisphereLight('#55585d', '#030303', 0.5));
  const key = new THREE.PointLight('#e4e6e9', 30, 14, 1.6);
  key.position.set(0, 1.0, 1.5);
  scene.add(key);

  // ---- the word: small v, capital AI, small b ----
  const word = new THREE.Group();
  const SIZE = 1.7;
  const opts = { font, size: SIZE, depth: 0.36, curveSegments: tier.level === 'low' ? 10 : 20, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: tier.level === 'low' ? 3 : 6 };
  const scanU = { uScan: { value: -5 }, uPower: { value: 0 }, uBurst: { value: 0 } };
  const faceMat = (col, inten) => {
    const m = new THREE.MeshStandardMaterial({ color: '#0b1118', emissive: col, emissiveIntensity: inten, metalness: 0.3, roughness: 0.35 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, scanU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uScan, uPower, uBurst;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float bd = (vWp.y - uScan) * 5.0; float band = exp(-bd * bd);
          float lines = 0.9 + 0.1 * sin(vWp.y * 120.0);
          totalEmissiveRadiance *= uPower * lines * (0.85 + band * 1.6 + uBurst * 1.5);`);
    };
    return m;
  };
  const sideMat = new THREE.MeshStandardMaterial({ color: '#46505e', metalness: 1, roughness: 0.2, emissive: '#06283a', emissiveIntensity: 0.6 });
  const res = font.data.resolution || 1000;
  const adv = (ch) => ((font.data.glyphs[ch] && font.data.glyphs[ch].ha) || 600) * SIZE / res;
  const parts = [['v', ICE, 1.4], ['AI', CYAN, 2.2], ['b', ICE, 1.4]];
  let x = 0;
  const letters = [];
  for (const [txt, col, inten] of parts) {
    const geo = new TextGeometry(txt, opts);
    const fm = faceMat(col, inten);
    const m = new THREE.Mesh(geo, [fm, sideMat]);
    m.position.x = x;
    m.userData.mat = fm;
    word.add(m);
    letters.push(m);
    x += [...txt].reduce((s, ch) => s + adv(ch), 0);
  }
  const wordW = x;
  letters.forEach((m) => { m.position.x -= wordW / 2; m.position.z = -opts.depth / 2; });
  const WORD_Y = 2.55;
  word.position.y = WORD_Y;
  scene.add(word);
  // a soft halo behind it, for screens without bloom
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#2bc8ff', transparent: true, opacity: tier.post ? 0.25 : 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(wordW * 2.2, 3.4, 1);
  halo.position.set(0, WORD_Y + 0.6, -0.6);
  scene.add(halo);

  // ---- the dais it hovers over, rings and a beam of light ----
  const dais = new THREE.Group();
  dais.scale.setScalar(0.78);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.22, 128), new THREE.MeshStandardMaterial({ color: '#121214', metalness: 0.9, roughness: 0.3 }));
  top.position.y = 0.11;
  dais.add(top);
  const glowLine = new THREE.MeshBasicMaterial({ color: GREY, toneMapped: false });
  const edge = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.02, 12, 256), glowLine);
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.23;
  dais.add(edge);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.012, 12, 192), glowLine);
  inner.rotation.x = Math.PI / 2; inner.position.y = 0.23;
  dais.add(inner);
  scene.add(dais);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.5 + i * 0.35, 0.01 + (i === 1 ? 0.008 : 0), 10, 320, i === 2 ? Math.PI * 1.4 : Math.PI * 2), new THREE.MeshBasicMaterial({ color: i === 1 ? SILVER : GREY, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }));
    r.position.y = WORD_Y + 0.55;
    r.userData.s = [0.15, -0.22, 0.31][i];
    r.rotation.x = Math.PI / 2 + [0.35, -0.25, 0.12][i];
    scene.add(r);
    rings.push(r);
  }
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uPower: scanU.uPower },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 w = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform float uT, uPower; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float e1 = clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0); float edge = e1 * e1;
        float h = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6);
        float streak = 0.6 + 0.4 * sin(vUv.x * 60.0 + uT * 0.8) * sin(vUv.x * 23.0 - uT * 0.5);
        gl_FragColor = vec4(vec3(0.72, 0.74, 0.77) * edge * h * streak * 0.5 * uPower, 1.0);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.15, 6.5, 96, 1, true), beamMat);
  beam.position.y = 3.45;
  scene.add(beam);

  // ---- the floor: a dark glass grid, with a pulse running out from the middle ----
  const floorMat = new THREE.ShaderMaterial({
    transparent: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uPulse: { value: 0 }, uBurstT: { value: 99 }, uPower: scanU.uPower },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT, uBurstT, uPower; varying vec3 vW;
      float grid(vec2 p){ vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y), 1.0); }
      void main(){
        float r = length(vW.xz);
        float g = grid(vW.xz) * 0.45 + grid(vW.xz * 0.25) * 0.7;
        float fade = exp(-r * 0.13);
        float d = r - mod(uT * 2.6, 34.0);
        float pulse = exp(-d * d * 3.0) * (1.0 - smoothstep(4.0, 30.0, r));
        float b = r - uBurstT * 9.0;
        float burst = exp(-b * b * 1.5) * exp(-uBurstT * 1.2);
        float c1 = (r - 2.45) * 30.0, c2 = (r - 2.8) * 40.0; float circ = exp(-c1 * c1) + exp(-c2 * c2) * 0.6;
        float spin = step(0.5, fract(atan(vW.z, vW.x) * 6.0 / 3.14159 + uT * 0.05));
        vec3 col = vec3(0.018, 0.018, 0.02);
        vec3 line = vec3(0.6, 0.62, 0.65);
        col += line * (g * fade * (0.32 + pulse * 1.2) + pulse * 0.25 * fade + circ * (0.5 + 0.5 * spin) * 0.9 + burst * 1.4) * uPower;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
    fog: true,
  });
  floorMat.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, floorMat.uniforms]);
  floorMat.uniforms.uPower = scanU.uPower;
  floorMat.fragmentShader = '#include <common>\n#include <fog_pars_fragment>\n' + floorMat.fragmentShader;
  floorMat.vertexShader = '#include <fog_pars_vertex>\n' + floorMat.vertexShader.replace('gl_Position = projectionMatrix * viewMatrix * w;', 'vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);


  // ---- the chamber: a ring of light columns far off, a halo of light overhead ----
  const colMat = new THREE.MeshBasicMaterial({ color: '#66696e', transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false });
  const N_COL = 40;
  const colGeo = new THREE.PlaneGeometry(0.14, 1);
  const cols = new THREE.InstancedMesh(colGeo, colMat, N_COL);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < N_COL; i++) {
    const a = (i / N_COL) * Math.PI * 2;
    const h = 3 + ((i * 37) % 7) * 0.8;
    tmp.position.set(Math.sin(a) * 22, h / 2, Math.cos(a) * 22);
    tmp.scale.set(1, h, 1);
    tmp.lookAt(0, h / 2, 0);
    tmp.updateMatrix();
    cols.setMatrixAt(i, tmp.matrix);
  }
  scene.add(cols);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(22, 0.04, 6, 200), new THREE.MeshBasicMaterial({ color: '#7a7d82', toneMapped: false }));
  crown.rotation.x = Math.PI / 2; crown.position.y = 8.5;
  scene.add(crown);

  // ---- motes of light drifting up ----
  const NP = tier.level === 'low' ? 150 : 400;
  const pPos = new Float32Array(NP * 3), pSeed = new Float32Array(NP);
  for (let i = 0; i < NP; i++) {
    const a = Math.random() * Math.PI * 2, r = 1 + Math.pow(Math.random(), 0.7) * 11;
    pPos[i * 3] = Math.sin(a) * r; pPos[i * 3 + 1] = Math.random() * 8; pPos[i * 3 + 2] = Math.cos(a) * r;
    pSeed[i] = Math.random();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('seed', new THREE.BufferAttribute(pSeed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uPower: scanU.uPower },
    vertexShader: `attribute float seed; uniform float uT, uPx; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + uT * (0.15 + seed * 0.3), 8.0); p.x += sin(uT * 0.3 + seed * 20.0) * 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * uPx * (6.0 / -mv.z); vA = smoothstep(0.0, 1.0, p.y) * (1.0 - smoothstep(6.0, 8.0, p.y)) * (0.4 + 0.6 * fract(seed * 7.3)); }`,
    fragmentShader: `uniform float uPower; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.85, 0.86, 0.88) * (1.0 - smoothstep(0.0, 0.5, d)) * vA * uPower, 1.0); }`,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  // ---- the ways in: glass cards turning around the word ----
  const R = 5.6, CARD_Y = 0.95;
  // white ceramic tiles: a soft rounded slab with a glossy glaze, the words printed on its face
  const CW = 2.1, CH = 1.31, CR = 0.14, CD = 0.05;
  const tileShape = new THREE.Shape();
  tileShape.moveTo(-CW / 2 + CR, -CH / 2);
  tileShape.lineTo(CW / 2 - CR, -CH / 2); tileShape.quadraticCurveTo(CW / 2, -CH / 2, CW / 2, -CH / 2 + CR);
  tileShape.lineTo(CW / 2, CH / 2 - CR); tileShape.quadraticCurveTo(CW / 2, CH / 2, CW / 2 - CR, CH / 2);
  tileShape.lineTo(-CW / 2 + CR, CH / 2); tileShape.quadraticCurveTo(-CW / 2, CH / 2, -CW / 2, CH / 2 - CR);
  tileShape.lineTo(-CW / 2, -CH / 2 + CR); tileShape.quadraticCurveTo(-CW / 2, -CH / 2, -CW / 2 + CR, -CH / 2);
  const tileGeo = new THREE.ExtrudeGeometry(tileShape, { depth: CD, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 5, curveSegments: 10 });
  tileGeo.translate(0, 0, -CD / 2);
  tileGeo.computeVertexNormals();
  const faceGeo = new THREE.PlaneGeometry(CW, CH);
  // the glaze is painted into a matcap so the room's lights and bloom never wash the tiles out:
  // the flat face stays a soft white (kept below the bloom threshold), the rounded edges catch a highlight
  const ceramicCap = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const body = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    body.addColorStop(0, '#d9d7d2'); body.addColorStop(0.55, '#d2d0cb'); body.addColorStop(0.85, '#aeb2b6'); body.addColorStop(1, '#6f767d');
    g.fillStyle = body; g.fillRect(0, 0, 256, 256);
    const hi = g.createRadialGradient(92, 78, 0, 92, 78, 60);
    hi.addColorStop(0, 'rgba(228,232,236,0.75)'); hi.addColorStop(1, 'rgba(228,232,236,0)');
    g.fillStyle = hi; g.fillRect(0, 0, 256, 256);
    // a glossy glaze: the rim (the tile's bevelled edges) mirrors a dark room with two bright softboxes,
    // so the edges flash and sparkle while the flat face stays calm
    g.save(); g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.arc(128, 128, 104, 0, Math.PI * 2, true); g.clip();
    g.fillStyle = 'rgba(40,44,50,0.55)'; g.fillRect(0, 0, 256, 256);
    const box = (a0, a1, col) => { g.beginPath(); g.arc(128, 128, 127, a0, a1); g.arc(128, 128, 106, a1, a0, true); g.closePath(); g.fillStyle = col; g.fill(); };
    box(Math.PI * 1.08, Math.PI * 1.42, 'rgba(255,255,255,0.98)');
    box(Math.PI * 1.55, Math.PI * 1.68, 'rgba(255,255,255,0.85)');
    box(Math.PI * 0.18, Math.PI * 0.3, 'rgba(235,240,245,0.6)');
    g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const cards = OPTS.map((o, i) => {
    const body = new THREE.MeshMatcapMaterial({ matcap: ceramicCap, color: '#ffffff', transparent: true, opacity: 1 });
    const ink = new THREE.MeshBasicMaterial({
      map: cardTexture(o, i, OPTS.length), transparent: true,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const m = new THREE.Mesh(tileGeo, body);
    const face = new THREE.Mesh(faceGeo, ink);
    face.position.z = CD / 2 + 0.026;
    m.add(face);
    // the glaze on top: a soft reflection that slides across the face as the tile turns
    const gloss = new THREE.ShaderMaterial({
      uniforms: { uShift: { value: 0 }, uOp: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uShift; uniform float uOp; varying vec2 vUv;
        void main(){
          float d = vUv.x * 0.8 + vUv.y * 0.55 - uShift;
          float band = exp(-pow(d / 0.08, 2.0)) * 0.13 + exp(-pow((d + 0.16) / 0.018, 2.0)) * 0.1;
          float top = smoothstep(0.55, 1.0, vUv.y) * 0.035;
          gl_FragColor = vec4(vec3(band + top) * uOp, 1.0);
        }`,
    });
    const glaze = new THREE.Mesh(faceGeo, gloss);
    glaze.position.z = CD / 2 + 0.03;
    glaze.renderOrder = 4;
    m.add(glaze);
    m.userData = { i, o, body, ink, gloss, focus: 0, show: 0 };
    m.renderOrder = 2; face.renderOrder = 3;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const STEP = (Math.PI * 2) / OPTS.length;
  const ring = { a: 0, target: 0, vel: 0 };
  let focus = 0;
  const focusIndex = () => ((Math.round(-ring.target / STEP) % OPTS.length) + OPTS.length) % OPTS.length;

  // ---- post: bloom makes the word burn ----
  let comp = null, bloom = null, grade = null;
  if (tier.post) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
    comp = new EffectComposer(renderer, rt);
    comp.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), tier.level === 'high' ? 0.8 : 0.7, 0.5, 0.75);
    comp.addPass(bloom);
    comp.addPass(new OutputPass());
    grade = new ShaderPass(Grade);
    grade.uniforms.uVig.value = 0.45;
    comp.addPass(grade);
  }

  // ---- camera framing: keep the word in view on a narrow phone ----
  const camBase = new THREE.Vector3();
  const aim = new THREE.Vector3(0, 1.8, 0);
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let zoom = 0; // the dive towards a card when it's opened
  let walk = 0; // the walk into the word, for the vision
  let aside = 0; // the panels slide out of the way for the walk
  function frame() {
    camera.aspect = view.w / view.h;
    camera.fov = camera.aspect < 0.8 ? 58 : 48;
    camera.updateProjectionMatrix();
    const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const need = Math.max(wordW * 0.62, camera.aspect < 0.8 ? 1.8 : 0) / Math.tan(hf);
    const dist = clamp(Math.max(11, need), 11, 17);
    camBase.set(0, 2.75, dist);
  }
  frame();

  const raycaster = new THREE.Raycaster();
  const tmpW = new THREE.Vector3(), tmpA = new THREE.Vector3();
  const v2 = new THREE.Vector2();
  function pick(clientX, clientY) {
    v2.set((clientX / view.w) * 2 - 1, -(clientY / view.h) * 2 + 1);
    raycaster.setFromCamera(v2, camera);
    const hits = raycaster.intersectObjects([...cards, ...letters], false);
    if (!hits.length) return null;
    const h = hits[0].object;
    if (h.userData.o) return { card: h.userData.i };
    return { word: true };
  }

  const state = { burst: 99 };
  let glowK = 1;
  let rig = null; // a scrolling page can take the camera over once the room's own pose is set
  return {
    scene, camera, cards, OPTIONS: OPTS,
    get focus() { return focus; },
    rotateBy(dx) { ring.target += dx; ring.a += dx; },
    step(dir) { ring.target = Math.round(ring.target / STEP) * STEP - dir * STEP; },
    goTo(i) {
      // the shortest turn that brings card i to the front
      const cur = Math.round(-ring.target / STEP);
      let d = ((i - cur) % OPTS.length + OPTS.length) % OPTS.length;
      if (d > OPTS.length / 2) d -= OPTS.length;
      ring.target -= d * STEP;
    },
    settle() { ring.target = Math.round(ring.target / STEP) * STEP; },
    pick,
    burst() { state.burst = 0; },
    setZoom(z) { zoom = z; },
    setWalk(w) { walk = w; },
    setAside(a) { aside = a; },
    setRig(fn) { rig = fn; },
    setGlow(k) { glowK = k; },
    power: scanU.uPower,
    powerUp() { t0.v = 0; },
    resize(dpr) {
      frame();
      if (comp) { if (dpr) comp.setPixelRatio(dpr); comp.setSize(view.w, view.h); }
      pMat.uniforms.uPx.value = renderer.getPixelRatio();
    },
    update(dt, t) {
      t0.v += dt;
      const p = t0.v;
      // power up: flicker on, then steady
      const on = clamp((p - 0.3) / 1.4, 0, 1);
      const flick = on < 1 ? (Math.sin(p * 47) > 0.2 - on ? 1 : 0.15) * on : 1;
      scanU.uPower.value = flick;
      letters.forEach((m, i) => { m.visible = p > 0.35 + i * 0.22 || Math.sin(p * 61 + i) > 0.7; });
      scanU.uScan.value = WORD_Y - 0.6 + ((t * 0.45) % 3.2);
      state.burst += dt;
      scanU.uBurst.value = Math.max(Math.exp(-state.burst * 3.0), walk * walk * 3.0);
      if (bloom) bloom.strength = ((tier.level === 'high' ? 0.8 : 0.7) + walk * walk * 2.5) * glowK;
      floorMat.uniforms.uBurstT.value = state.burst;
      floorMat.uniforms.uT.value = t;
      beamMat.uniforms.uT.value = t;
      pMat.uniforms.uT.value = t;
      key.intensity = 30 * flick * (1 + scanU.uBurst.value);
      word.position.y = WORD_Y + Math.sin(t * 0.8) * 0.07;
      word.rotation.y = Math.sin(t * 0.23) * 0.32;
      halo.material.opacity = (tier.post ? 0.12 : 0.4) * flick * (0.9 + 0.1 * Math.sin(t * 2.1));
      rings.forEach((r, i) => { r.rotation.z += r.userData.s * dt; r.position.y = word.position.y + 0.55; r.material.opacity = 0.45 * flick; });
      // the ring of cards
      ring.a = damp(ring.a, ring.target, 6, dt);
      focus = focusIndex();
      cards.forEach((m, i) => {
        const th = i * STEP + ring.a;
        const ra = R * (1 + aside * 0.9);
        const x = Math.sin(th) * ra + Math.sign(Math.sin(th) || 1) * aside * 2.5, z = Math.cos(th) * ra;
        m.position.set(x, CARD_Y + Math.sin(t * 0.9 + i * 1.7) * 0.06, z);
        m.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
        const front = Math.max(0, Math.cos(th));
        const u = m.userData;
        u.focus = damp(u.focus, i === focus ? 1 : front * 0.35, 8, dt);
        u.show = clamp((p - 1.4 - i * 0.18) / 0.6, 0, 1) * (1 - aside);
        // the tile turns up from flat as it appears, then the one in front lifts a little
        const s = 1 + u.focus * 0.12;
        const e = u.show * u.show * (3 - 2 * u.show);
        m.visible = u.show > 0.01;
        m.scale.set(s, s * Math.max(0.02, e), s);
        u.body.opacity = e; u.ink.opacity = e;
        u.gloss.uniforms.uOp.value = e;
        // the reflection slides with where the tile sits on the ring, and drifts a little on its own
        u.gloss.uniforms.uShift.value = 1.12 + Math.sin(th) * 0.6 + Math.sin(t * 0.35 + i) * 0.06;
        u.body.color.setScalar(0.86 + 0.14 * u.focus);
      });
      // camera: a slow breath, a little parallax, and the dive when a card opens
      pointer.x = damp(pointer.x, pointer.tx, 3, dt);
      pointer.y = damp(pointer.y, pointer.ty, 3, dt);
      const zk = zoom * zoom;
      camera.position.set(
        camBase.x + Math.sin(t * 0.13) * 0.35 + pointer.x * 0.7,
        camBase.y + Math.sin(t * 0.17) * 0.12 - pointer.y * 0.35 - zk * 0.6,
        camBase.z * (1 - zk * 0.62),
      );
      aim.set(0, (camera.aspect < 0.8 ? 1.3 : 1.4) - zk * 0.4, 0);
      if (walk > 0) {
        // walk straight at the word until its light fills everything
        const wk = walk * walk * (3 - 2 * walk);
        camera.position.lerp(tmpW.set(0, WORD_Y + 0.55, 0.9), wk);
        aim.lerp(tmpA.set(0, WORD_Y + 0.55, -2), wk);
        halo.material.opacity += wk * 0.8;
        key.intensity += wk * 120;
      }
      if (rig) rig(camera, aim, dt, t);
      camera.lookAt(aim);
      if (rig && rig.after) rig.after(camera);
    },
    pointer(x, y) { pointer.tx = x; pointer.ty = y; },
    render(t) {
      const ex = renderer.toneMappingExposure;
      renderer.toneMappingExposure = 1.0;
      if (comp) { grade.uniforms.uTime.value = t; comp.render(); }
      else renderer.render(scene, camera);
      renderer.toneMappingExposure = ex;
    },
  };
}
