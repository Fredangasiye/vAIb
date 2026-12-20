import * as THREE from 'three';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Grade } from './post.js';

// "Our vision": a clear glass elevator rising through a city of the future.
// Street level, then drones, then lanes of flying cars and big craft, and at the
// top a sunrise over the towers with vAIb shining above it all.
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();

export const RIDE = 30; // seconds from the street to the top
const TOP = 360;

function dotTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function makeVision(renderer, tier, font) {
  const dot = dotTex();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3000);
  scene.fog = new THREE.FogExp2('#1a1430', 0.0045);
  const low = tier.level === 'low';

  // ---- sky: city glow at dusk below, a golden sunrise above ----
  const skyU = { uK: { value: 0 }, uSun: { value: new THREE.Vector3(0.75, 0.1, -1).normalize() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uK; uniform vec3 uSun; varying vec3 vD;
      void main(){
        float h = clamp(vD.y, -0.2, 1.0);
        vec3 duskHor = vec3(0.55, 0.22, 0.42), duskTop = vec3(0.05, 0.04, 0.14);
        vec3 dawnHor = vec3(1.0, 0.72, 0.45), dawnTop = vec3(0.28, 0.52, 0.86);
        vec3 hor = mix(duskHor, dawnHor, uK), top = mix(duskTop, dawnTop, uK);
        vec3 c = mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.5));
        float sd = max(dot(normalize(vD), uSun), 0.0);
        c += vec3(1.0, 0.8, 0.55) * (pow(sd, 8.0) * 0.25 + pow(sd, 300.0) * 1.6) * uK;
        c += vec3(0.9, 0.3, 0.6) * exp(-max(h, 0.0) * 12.0) * 0.25 * (1.0 - uK);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  const hemi = new THREE.HemisphereLight('#7a6cff', '#140c1c', 0.6);
  scene.add(hemi);
  const sunL = new THREE.DirectionalLight('#ffd2a0', 0);
  sunL.position.copy(skyU.uSun.value).multiplyScalar(500);
  scene.add(sunL);

  // ---- the city: towers with lit windows, a plaza round the elevator ----
  const bU = { uT: { value: 0 }, uDay: { value: 0 } };
  const bMat = new THREE.MeshStandardMaterial({ color: '#2a2f40', metalness: 0.55, roughness: 0.5 });
  bMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, bU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vLn; varying float vSeed;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWp = wp4.xyz; vLn = normal;
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vLn; varying float vSeed; uniform float uT, uDay;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(vLn.y) < 0.5) {
          vec2 q = abs(vLn.x) > 0.5 ? vWp.zy : vWp.xy;
          vec2 cell = floor(q / vec2(2.2, 3.2));
          vec2 f = fract(q / vec2(2.2, 3.2));
          float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.25, f.y) * step(f.y, 0.75);
          float on = step(0.66 + 0.2 * uDay, h21(cell + vSeed * 31.0));
          vec3 warm = vec3(1.0, 0.72, 0.4), cool = vec3(0.45, 0.8, 1.0), pink = vec3(1.0, 0.35, 0.75);
          float pick = h21(cell * 1.7 + vSeed);
          vec3 wc = pick < 0.6 ? warm : pick < 0.9 ? cool : pink;
          totalEmissiveRadiance += wc * win * on * (0.75 - uDay * 0.45);
        }`);
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const towers = [];
  const R = 420, GRID = 26;
  for (let gx = -R; gx <= R; gx += GRID) for (let gz = -R; gz <= R; gz += GRID) {
    const d = Math.hypot(gx, gz);
    if (d < 34) continue; // the plaza
    if (rnd() < 0.12) continue;
    const w = 9 + rnd() * 10, dd = 9 + rnd() * 10;
    const tall = Math.max(18, (1 - d / (R * 1.1)) * 260 * (0.35 + rnd() * 0.9) + (rnd() < 0.06 ? 180 : 0));
    const corridor = gz < 0 && Math.abs(gx) < 70; // keep the view to the summit clear
    const tall2 = corridor ? Math.min(tall, 150 + rnd() * 60) : tall;
    towers.push([gx + (rnd() - 0.5) * 6, gz + (rnd() - 0.5) * 6, w, dd, tall2]);
    if (!corridor && tall > 120 && rnd() < 0.6) towers.push([gx + (rnd() - 0.5) * 4, gz + (rnd() - 0.5) * 4, w * 0.6, dd * 0.6, tall * (1.15 + rnd() * 0.2)]);
  }
  const city = new THREE.InstancedMesh(box, bMat, towers.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  towers.forEach(([x, z, w, d, h], i) => { m4.compose(v3.set(x, 0, z), q.identity(), sc.set(w, h, d)); city.setMatrixAt(i, m4); });
  scene.add(city);
  // red lights on the rooftops and neon bands on some towers
  const capPos = [], neon = [];
  towers.forEach(([x, z, w, d, h]) => {
    if (h > 60) capPos.push(x, h + 1.5, z);
    if (rnd() < 0.18) neon.push([x, z, w, d, 10 + rnd() * (h - 20), rnd()]);
  });
  const caps = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3)),
    new THREE.PointsMaterial({ map: dot, color: '#ff3048', size: 3, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(caps);
  const neonGeo = new THREE.PlaneGeometry(1, 1);
  const neonMesh = new THREE.InstancedMesh(neonGeo, new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }), neon.length * 2);
  const ncol = [new THREE.Color('#ff3cac'), new THREE.Color('#3cf0ff'), new THREE.Color('#ffd23c'), new THREE.Color('#9b5cff')];
  neon.forEach(([x, z, w, d, y, c], i) => {
    const col = ncol[Math.floor(c * ncol.length)].clone().multiplyScalar(2.2);
    m4.compose(v3.set(x, y, z + d / 2 + 0.05), q.identity(), sc.set(w * 0.9, 1.6, 1)); neonMesh.setMatrixAt(i * 2, m4); neonMesh.setColorAt(i * 2, col);
    m4.compose(v3.set(x, y, z - d / 2 - 0.05), q.identity(), sc.set(w * 0.9, 1.6, 1)); neonMesh.setMatrixAt(i * 2 + 1, m4); neonMesh.setColorAt(i * 2 + 1, col);
  });
  scene.add(neonMesh);
  // the ground: dark streets with lines of light, and the plaza
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShaderMaterial({
    fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 } }]),
    vertexShader: `#include <fog_pars_vertex>
      varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform float uT; varying vec2 vP;
      void main(){
        vec2 g = abs(fract((vP + 13.0) / 26.0) - 0.5) * 26.0;
        float road = 1.0 - smoothstep(2.6, 3.2, min(g.x, g.y));
        float dash = step(0.5, fract((vP.x + vP.y) * 0.25 - uT * 2.0)) * (1.0 - smoothstep(0.1, 0.25, min(g.x, g.y)));
        float plaza = 1.0 - smoothstep(30.0, 34.0, length(vP));
        float ringA = 1.0 - smoothstep(0.0, 0.25, abs(length(vP) - 14.0));
        vec3 c = vec3(0.03, 0.03, 0.05) + vec3(0.9, 0.55, 0.25) * road * 0.12 + vec3(1.0, 0.8, 0.5) * dash * 0.5;
        c = mix(c, vec3(0.07, 0.07, 0.1), plaza) + vec3(0.3, 0.9, 1.0) * ringA * 0.8;
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // ---- traffic: cars along the streets, then lanes of flying cars higher up ----
  const lanes = [];
  const addLanes = (y, n, speed) => { for (let i = 0; i < n; i++) { const along = rnd() < 0.5; let off = (Math.round((rnd() - 0.5) * (rnd() < 0.35 ? 2 : 8)) * GRID) + (rnd() < 0.5 ? 4 : -4);
    const minOff = y < 3 ? 38 : 16; // nothing drives through the plaza or the glass
    if (Math.abs(off) < minOff) off = Math.sign(off || 1) * (minOff + rnd() * 10); lanes.push({ y: y + (rnd() - 0.5) * 6, along, off, speed: speed * (0.7 + rnd() * 0.6) * (rnd() < 0.5 ? 1 : -1) }); } };
  addLanes(0.8, 14, 14);
  addLanes(34, 10, 30);
  addLanes(62, 12, 38);
  addLanes(95, 12, 46);
  addLanes(140, 10, 52);
  addLanes(200, 8, 60);
  const CARS = low ? 300 : 640;
  const cars = [];
  for (let i = 0; i < CARS; i++) cars.push({ lane: lanes[Math.floor(rnd() * lanes.length)], p: rnd() * 2 * R });
  const carGeo = new THREE.CapsuleGeometry(1.0, 3.4, 4, 8);
  carGeo.rotateX(Math.PI / 2);
  const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ color: '#5a6070', metalness: 0.9, roughness: 0.3, emissive: '#16304a' }), CARS);
  carMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(carMesh);
  const lightPos = new Float32Array(CARS * 2 * 3), lightCol = new Float32Array(CARS * 2 * 3);
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3).setUsage(THREE.DynamicDrawUsage));
  lightGeo.setAttribute('color', new THREE.BufferAttribute(lightCol, 3));
  for (let i = 0; i < CARS; i++) { lightCol.set([1, 0.95, 0.85], i * 6); lightCol.set([1, 0.15, 0.2], i * 6 + 3); }
  const lights = new THREE.Points(lightGeo, new THREE.PointsMaterial({ map: dot, size: 4.5, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  lights.frustumCulled = false;
  scene.add(lights);
  // drones close to the elevator, blinking
  const DR = 46;
  const drones = [...Array(DR)].map(() => ({ r: 14 + rnd() * 40, a: rnd() * 6.28, y: 8 + rnd() * 70, s: (rnd() - 0.5) * 0.5, bob: rnd() * 6 }));
  const droneGeo = new THREE.BoxGeometry(1.2, 0.25, 1.2);
  const droneMesh = new THREE.InstancedMesh(droneGeo, new THREE.MeshStandardMaterial({ color: '#111318', metalness: 0.8, roughness: 0.35 }), DR);
  droneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(droneMesh);
  const dLightPos = new Float32Array(DR * 3);
  const dLights = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dLightPos, 3).setUsage(THREE.DynamicDrawUsage)),
    new THREE.PointsMaterial({ map: dot, color: '#5ff0ff', size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  dLights.frustumCulled = false;
  scene.add(dLights);
  // big craft crossing slowly overhead
  const craft = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(4, 22, 6, 12), new THREE.MeshStandardMaterial({ color: '#3a4150', metalness: 0.8, roughness: 0.35 }));
    hull.rotation.z = Math.PI / 2;
    g.add(hull);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 26), hull.material);
    g.add(wing);
    for (const s of [-1, 1]) {
      const eng = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd8ff').multiplyScalar(3), toneMapped: false }));
      eng.position.set(-15, 0, s * 4);
      g.add(eng);
    }
    g.userData = { y: 110 + i * 38 + rnd() * 20, z: (rnd() - 0.5) * 300, sp: 10 + rnd() * 8, p: rnd() * 800, dir: rnd() < 0.5 ? 1 : -1 };
    g.rotation.y = g.userData.dir > 0 ? 0 : Math.PI;
    scene.add(g);
    craft.push(g);
  }

  // ---- the elevator: a clear glass tube on a lattice mast ----
  const lift = new THREE.Group();
  scene.add(lift);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 64, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){
        float f = pow(1.0 - abs(dot(vN, vV)), 3.0);
        float streak = smoothstep(0.98, 1.0, sin(vUv.x * 40.0 + vUv.y * 3.0) * 0.5 + 0.5) * 0.25;
        gl_FragColor = vec4(vec3(0.75, 0.9, 1.0), f * 0.22 + streak * 0.12 + 0.015);
      }`,
  }));
  glass.position.y = 1.6;
  lift.add(glass);
  const metal = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: 0.25 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.25, 64), metal);
  lift.add(floor);
  const roof = floor.clone();
  roof.position.y = 3.25;
  lift.add(roof);
  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.03, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fe6ff').multiplyScalar(1.1), toneMapped: false }));
  floorRing.rotation.x = Math.PI / 2; floorRing.position.y = 0.14;
  lift.add(floorRing);
  const roofRing = floorRing.clone(); roofRing.position.y = 3.12; lift.add(roofRing);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), metal);
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2; // none straight ahead at the top
    rib.position.set(Math.cos(a) * 2.25, 1.6, Math.sin(a) * 2.25);
    lift.add(rib);
  }
  // the mast it climbs: three rails and cross braces, all the way up
  const mast = new THREE.Group();
  const railGeo = new THREE.CylinderGeometry(0.12, 0.12, TOP + 40, 8);
  railGeo.translate(0, (TOP + 40) / 2, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.2;
    const r = new THREE.Mesh(railGeo, metal);
    r.position.set(Math.cos(a) * 0.8, 0, 3.2 + Math.sin(a) * 0.8);
    mast.add(r);
  }
  const braceGeo = new THREE.TorusGeometry(0.85, 0.06, 6, 3);
  const braces = new THREE.InstancedMesh(braceGeo, metal, Math.ceil((TOP + 40) / 4));
  for (let i = 0; i < braces.count; i++) { m4.compose(v3.set(0, i * 4, 3.2), q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 1.2)), sc.set(1, 1, 1)); braces.setMatrixAt(i, m4); }
  mast.add(braces);
  scene.add(mast);
  const inLight = new THREE.PointLight('#bfefff', 2.5, 6, 1.5);
  inLight.position.y = 2.9;
  lift.add(inLight);

  // ---- the summit: vAIb above the city, in the sunrise ----
  const crown = new THREE.Group();
  crown.position.set(0, TOP + 34, -150);
  scene.add(crown);
  const wordGeo = new TextGeometry('vAIb', { font, size: 30, depth: 5, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.5, bevelSegments: 3 });
  wordGeo.computeBoundingBox();
  wordGeo.translate(-(wordGeo.boundingBox.max.x + wordGeo.boundingBox.min.x) / 2, 0, 0);
  const wordMat = new THREE.MeshStandardMaterial({ color: '#10161e', emissive: '#dff6ff', emissiveIntensity: 0, metalness: 0.4, roughness: 0.3 });
  crown.add(new THREE.Mesh(wordGeo, [wordMat, new THREE.MeshStandardMaterial({ color: '#8a96a8', metalness: 1, roughness: 0.2 })]));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(48, 0.6, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(2.5), toneMapped: false, transparent: true, opacity: 0 }));
  halo.position.y = 12;
  crown.add(halo);
  // two beams of light meeting in the middle: people and machines, working as one
  const beamMat = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamA = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3, 120, 16, 1, true), beamMat('#ffc27a'));
  const beamB = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3, 120, 16, 1, true), beamMat('#6fe3ff'));
  beamA.position.set(-70, -40, 0); beamA.rotation.z = -0.9;
  beamB.position.set(70, -40, 0); beamB.rotation.z = 0.9;
  crown.add(beamA, beamB);

  // ---- post: bloom for the lights ----
  let comp = null, grade = null;
  if (tier.post) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
    comp = new EffectComposer(renderer, rt);
    comp.addPass(new RenderPass(scene, camera));
    comp.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.45, 0.9));
    comp.addPass(new OutputPass());
    grade = new ShaderPass(Grade);
    grade.uniforms.uVig.value = 0.4;
    comp.addPass(grade);
  }

  const look = { yaw: 0, tyaw: 0 };
  let time = 0, exposure = 1;
  const lane = (c, out) => {
    const L = c.lane;
    const s = ((c.p + time * L.speed) % (2 * R) + 2 * R) % (2 * R) - R;
    if (L.along) out.set(s, L.y, L.off); else out.set(L.off, L.y, s);
    return L.along ? (L.speed > 0 ? Math.PI / 2 : -Math.PI / 2) : (L.speed > 0 ? 0 : Math.PI);
  };
  const carP = new THREE.Vector3(), fwd = new THREE.Vector3();
  return {
    scene, camera,
    reset() { time = 0; look.yaw = 0; look.tyaw = 0; },
    get time() { return time; },
    drag(dx) { look.tyaw -= dx * 0.004; },
    resize(dpr) {
      camera.aspect = innerWidth / innerHeight;
      camera.fov = camera.aspect < 0.8 ? 72 : 60;
      camera.updateProjectionMatrix();
      if (comp) { if (dpr) comp.setPixelRatio(dpr); comp.setSize(innerWidth, innerHeight); }
    },
    update(dt) {
      time += dt;
      const k = clamp(time / RIDE, 0, 1);
      // slow off the street, fast through the middle, easing to a stop at the top
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const y = lerp(0.3, TOP, e);
      lift.position.y = y;
      const day = sm(0.45, 0.95, k);
      skyU.uK.value = day;
      bU.uDay.value = day;
      bU.uT.value = time;
      ground.material.uniforms.uT.value = time;
      scene.fog.color.setRGB(lerp(0.09, 0.5, day), lerp(0.06, 0.42, day), lerp(0.16, 0.42, day));
      scene.fog.density = lerp(0.0035, 0.0006, day);
      hemi.intensity = lerp(0.6, 1.2, day);
      sunL.intensity = day * 2.5;
      exposure = lerp(1.0, 0.78, day);
      caps.material.opacity = 0.55 + 0.45 * Math.sin(time * 3);
      // traffic
      for (let i = 0; i < cars.length; i++) {
        const ry = lane(cars[i], carP);
        m4.compose(carP, q.setFromEuler(new THREE.Euler(0, ry, 0)), sc.set(1, 1, 1));
        carMesh.setMatrixAt(i, m4);
        fwd.set(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(2.6);
        lightPos.set([carP.x + fwd.x, carP.y, carP.z + fwd.z], i * 6);
        lightPos.set([carP.x - fwd.x, carP.y, carP.z - fwd.z], i * 6 + 3);
      }
      carMesh.instanceMatrix.needsUpdate = true;
      lightGeo.attributes.position.needsUpdate = true;
      drones.forEach((d, i) => {
        const a = d.a + time * d.s;
        v3.set(Math.cos(a) * d.r, d.y + Math.sin(time * 1.3 + d.bob) * 1.2, Math.sin(a) * d.r);
        m4.compose(v3, q.setFromEuler(new THREE.Euler(0, -a, Math.sin(time * 2 + d.bob) * 0.1)), sc.set(1, 1, 1));
        droneMesh.setMatrixAt(i, m4);
        dLightPos.set([v3.x, v3.y - 0.3, v3.z], i * 3);
      });
      droneMesh.instanceMatrix.needsUpdate = true;
      dLights.geometry.attributes.position.needsUpdate = true;
      dLights.material.opacity = 0.6 + 0.4 * Math.sin(time * 9);
      craft.forEach((g) => {
        const u = g.userData;
        const s = ((u.p + time * u.sp * u.dir) % 900 + 900) % 900 - 450;
        g.position.set(s, u.y, u.z);
      });
      // the summit lights up as the sun rises
      const top = sm(0.72, 1.0, k);
      wordMat.emissiveIntensity = top * 1.3;
      halo.material.opacity = top;
      halo.rotation.z = time * 0.1;
      beamA.material.opacity = beamB.material.opacity = sm(0.82, 1.0, k) * 0.35;
      // the view: a slow turn round the city, which a drag can steer, facing the sunrise at the end
      look.yaw = lerp(look.yaw, look.tyaw, 1 - Math.exp(-4 * dt));
      const auto = Math.sin(k * Math.PI * 2.2) * 1.4 * (1 - top);
      const yaw = auto + look.yaw * (1 - top * 0.6);
      camera.position.set(0, y + 1.65, 0);
      const pitch = lerp(-0.12, 0.08, sm(0.3, 0.9, k)) - sm(0.0, 0.1, k) * 0.0;
      camera.lookAt(Math.sin(yaw) * 10, y + 1.65 + pitch * 10, -Math.cos(yaw) * 10);
      return k;
    },
    render(t) {
      const ex = renderer.toneMappingExposure;
      renderer.toneMappingExposure = exposure;
      if (comp) { grade.uniforms.uTime.value = t; comp.render(); }
      else renderer.render(scene, camera);
      renderer.toneMappingExposure = ex;
    },
  };
}
