// The white room: a daylight gallery with the word vAIb in the middle and the five panels turning around it.
// Drawn straight to the screen on a see-through canvas (the page's own white is the background), with no
// bloom or other finishing passes, so a phone can keep up with a finger. The dark room lives on in hub.js for the stairs.
import * as THREE from 'three';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const { clamp, lerp } = THREE.MathUtils;
const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt));
const INK = '#0c0f13', BLUE = '#1557ff';

// a soft round shadow, shared by everything that stands or hovers in the room
let shadowTex = null;
export function shadow(w, d, opacity) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(24,32,48,1)'); r.addColorStop(0.45, 'rgba(24,32,48,.5)'); r.addColorStop(1, 'rgba(24,32,48,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function print(o) {
  const c = document.createElement('canvas'), SC = 2, W = 640, H = 400;
  c.width = W * SC; c.height = H * SC;
  const g = c.getContext('2d');
  g.scale(SC, SC);
  g.save();
  g.translate(82, 104);
  g.strokeStyle = BLUE; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  if (o.icon === 'about') { g.arc(0, 0, 36, 0, Math.PI * 2); g.moveTo(0, -2); g.lineTo(0, 18); g.moveTo(0, -16); g.lineTo(0, -14); }
  else if (o.icon === 'spark') { for (let a = 0; a < 4; a++) { const r = a * Math.PI / 2; g.moveTo(Math.cos(r) * 8, Math.sin(r) * 8); g.lineTo(Math.cos(r) * 38, Math.sin(r) * 38); } g.moveTo(22, -22); g.lineTo(14, -14); g.moveTo(-22, 22); g.lineTo(-14, 14); }
  else if (o.icon === 'grid') { for (const [x, y] of [[-34, -34], [6, -34], [-34, 6], [6, 6]]) g.rect(x, y, 28, 28); }
  else if (o.icon === 'eye') { g.moveTo(-40, 0); g.quadraticCurveTo(0, -36, 40, 0); g.quadraticCurveTo(0, 36, -40, 0); g.moveTo(14, 0); g.arc(0, 0, 14, 0, Math.PI * 2); }
  else { g.rect(-36, -24, 72, 48); g.moveTo(-36, -24); g.lineTo(0, 6); g.lineTo(36, -24); }
  g.stroke();
  g.restore();
  g.fillStyle = INK;
  g.font = '600 72px Sora, "Inter Variable", "Helvetica Neue", Arial, sans-serif';
  g.fillText(o.name, 44, 262);
  g.fillStyle = '#414a54';
  g.font = '450 35px "Inter Variable", "Helvetica Neue", Arial, sans-serif';
  g.fillText(o.line, 47, 322);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

export function makeRoom(renderer, tier, font, { options: OPTS, view, space }) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(50, view.w / view.h, 0.1, 200);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(-4, 9, 8);
  scene.add(sun);
  const low = tier.level === 'low';

  // the word: small v and b in ink, AI in blue
  const word = new THREE.Group(), SIZE = 1.7, WORD_Y = 2.55;
  const shape = { font, size: SIZE, depth: 0.36, curveSegments: low ? 10 : 20, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: low ? 3 : 6 };
  const glaze = (color) => new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.32, clearcoat: low ? 0 : 1, clearcoatRoughness: 0.12 });
  const inkMat = glaze('#11151b'), blueMat = glaze('#0a45ea');
  blueMat.toneMapped = false; // or the logo's blue washes out to violet
  const res = font.data.resolution || 1000;
  const adv = (ch) => ((font.data.glyphs[ch] && font.data.glyphs[ch].ha) || 600) * SIZE / res;
  let wordW = 0;
  const letters = [['v', inkMat], ['AI', blueMat], ['b', inkMat]].map(([txt, mat]) => {
    const m = new THREE.Mesh(new TextGeometry(txt, shape), mat);
    m.position.x = wordW;
    wordW += [...txt].reduce((s, ch) => s + adv(ch), 0);
    word.add(m);
    return m;
  });
  letters.forEach((m) => { m.position.x -= wordW / 2; m.position.z = -shape.depth / 2; });
  scene.add(word);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#aeb8c4', toneMapped: false });
  const rings = [0, 1].map((i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.55 + i * 0.4, 0.012, 8, 220, i ? Math.PI * 1.4 : Math.PI * 2), ringMat);
    r.rotation.x = Math.PI / 2 + [0.35, -0.22][i];
    r.userData.s = [0.15, -0.24][i];
    scene.add(r);
    return r;
  });

  // the stand below it
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.95, 0.17, 96), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
  stand.position.y = 0.09;
  const under = shadow(7.2, 7.2, 0.3); under.position.y = 0.012;
  const cast = shadow(5.4, 2.2, 0.34); cast.position.y = 0.19;
  scene.add(under, stand, cast);

  // the floor: a fine grid that melts into the page. A blue ring runs out from the middle when the word is tapped
  const floorU = { uBurst: { value: 99 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: floorU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uBurst; varying vec3 vW;
      float grid(vec2 p){ vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y), 1.0); }
      void main(){
        float r = length(vW.xz), fade = exp(-r * r * 0.007);
        float b = r - uBurst * 9.0, burst = exp(-b * b * 1.5) * exp(-uBurst * 1.2);
        float a = (grid(vW.xz * 0.5) * 0.34 + 0.05) * fade;
        gl_FragColor = vec4(mix(vec3(0.42, 0.49, 0.58), vec3(0.08, 0.34, 1.0), min(1.0, burst * 2.0)), a + burst * 0.5);
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2; under.renderOrder = -1;
  scene.add(floor);

  // white fins standing round the room, far off
  const N = 40, fins = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: '#e9edf1', toneMapped: false }), N), o3 = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, h = 4 + ((i * 37) % 7) * 0.9;
    o3.position.set(Math.sin(a) * 22, h / 2, Math.cos(a) * 22); o3.scale.set(1, h, 1); o3.lookAt(0, h / 2, 0); o3.updateMatrix();
    fins.setMatrixAt(i, o3.matrix);
  }
  fins.renderOrder = -3;
  scene.add(fins);

  // the panels: white ceramic, with the edge shaded so they stand out from a white room
  const R = 5.6, CARD_Y = 0.95, CW = 2.1, CH = 1.31, CR = 0.14, CD = 0.05;
  const s = new THREE.Shape(), X = CW / 2, Y = CH / 2;
  s.moveTo(-X + CR, -Y); s.lineTo(X - CR, -Y); s.quadraticCurveTo(X, -Y, X, -Y + CR); s.lineTo(X, Y - CR); s.quadraticCurveTo(X, Y, X - CR, Y);
  s.lineTo(-X + CR, Y); s.quadraticCurveTo(-X, Y, -X, Y - CR); s.lineTo(-X, -Y + CR); s.quadraticCurveTo(-X, -Y, -X + CR, -Y);
  const tileGeo = new THREE.ExtrudeGeometry(s, { depth: CD, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 5, curveSegments: 10 });
  tileGeo.translate(0, 0, -CD / 2);
  const faceGeo = new THREE.PlaneGeometry(CW, CH);
  const cap = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), b = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    b.addColorStop(0, '#ffffff'); b.addColorStop(0.5, '#fdfdfe'); b.addColorStop(0.8, '#c9d1da'); b.addColorStop(1, '#8b97a5');
    g.fillStyle = b; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const cards = OPTS.map((o, i) => {
    const body = new THREE.MeshMatcapMaterial({ matcap: cap, transparent: true, toneMapped: false });
    const ink = new THREE.MeshBasicMaterial({ map: print(o), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(tileGeo, body), face = new THREE.Mesh(faceGeo, ink), halo = shadow(CW * 1.5, CH * 1.75, 0.3), floorShade = shadow(3, 1.5, 0.3);
    face.position.z = CD / 2 + 0.026;
    halo.rotation.x = 0; halo.position.set(0, -0.14, -0.09); // the soft shade behind the panel
    m.add(face, halo);
    m.userData = { i, o, body, ink, halo, floorShade, focus: 0 };
    m.renderOrder = 2; face.renderOrder = 3; halo.renderOrder = 1; floorShade.renderOrder = -1;
    floorShade.position.y = 0.015;
    m.visible = floorShade.visible = false;
    scene.add(m, floorShade);
    return m;
  });
  const STEP = (Math.PI * 2) / OPTS.length, ring = { a: 0, v: 0, target: 0, from: 0, held: false };
  let focus = 0;

  const base = new THREE.Vector3(), aim = new THREE.Vector3(), pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  // up: how far the whole picture is slid up, in pixels. lift: how much higher the panels hang. Together they keep the
  // front panel clear of the buttons below it, whatever the height of the phone
  let up = 0, lift = 0;
  const pt = new THREE.Vector3(), px = (y, z) => { pt.set(0, y, z).project(camera); return (1 - pt.y) * view.h / 2; };
  function frame() {
    camera.clearViewOffset();
    camera.aspect = view.w / view.h;
    camera.fov = camera.aspect < 0.8 ? 58 : 48;
    camera.updateProjectionMatrix();
    const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    base.set(0, 2.75, clamp(Math.max(wordW * 0.62, camera.aspect < 0.8 ? 1.8 : 0) / Math.tan(hf), camera.aspect > 1.2 ? 12.8 : 11, 17));
    const s = space(), low = CARD_Y - (CH / 2 + 0.025) * 1.12 - 0.08;
    camera.position.copy(base); camera.lookAt(0, camera.aspect < 0.8 ? 1.3 : 1.4, 0); camera.updateMatrixWorld();
    const need = Math.max(0, px(low, R) + 16 - s.bottom);
    up = clamp(px(WORD_Y + SIZE * 0.76, 0) - s.top - 30, 0, need);
    lift = (need - up) / (px(low, R) - px(low + 1, R));
  }
  frame();

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let on = 0, burst = 99, rig = null;
  return {
    scene, camera, cards,
    get focus() { return focus; },
    get up() { return up; },
    hold() { ring.held = true; ring.from = Math.round(ring.target / STEP); ring.target = ring.a; },
    rotateBy(dx) { ring.target += dx; },
    step(dir) { ring.target = Math.round(ring.target / STEP) * STEP - dir * STEP; },
    goTo(i) {
      let d = ((i - Math.round(-ring.target / STEP)) % OPTS.length + OPTS.length) % OPTS.length;
      if (d > OPTS.length / 2) d -= OPTS.length; // the short way round
      ring.target -= d * STEP;
    },
    // let go: carry on at the speed of the finger and come to rest on a panel. A flick always turns at least one
    settle(speed = 0) {
      let n = Math.round((ring.target + speed * 0.16) / STEP);
      if (n === ring.from && Math.abs(speed) > 1.2) n += Math.sign(speed);
      ring.target = clamp(n, ring.from - 2, ring.from + 2) * STEP; ring.held = false;
    },
    pick(x, y) {
      v2.set((x / view.w) * 2 - 1, -(y / view.h) * 2 + 1);
      ray.setFromCamera(v2, camera);
      const hit = ray.intersectObjects([...cards, ...letters], false)[0];
      return hit ? (hit.object.userData.o ? { card: hit.object.userData.i } : { word: true }) : null;
    },
    burst() { burst = 0; },
    setRig(fn) { rig = fn; },
    resize: frame,
    pointer(x, y) { pointer.tx = x; pointer.ty = y; },
    update(dt, t) {
      on += dt; burst += dt; floorU.uBurst.value = burst;
      const rise = 1 - Math.pow(1 - clamp(on / 0.9, 0, 1), 3);
      word.position.y = WORD_Y + Math.sin(t * 0.8) * 0.07 - (1 - rise) * 0.7;
      word.scale.setScalar(lerp(0.86, 1, rise));
      word.rotation.y = Math.sin(t * 0.23) * 0.32;
      rings.forEach((r) => { r.rotation.z += r.userData.s * dt; r.position.y = word.position.y + 0.55; });
      if (ring.held) { const a = damp(ring.a, ring.target, 34, dt); ring.v = clamp((a - ring.a) / Math.max(dt, 0.004), -9, 9); ring.a = a; }
      else { // a spring with no bounce, which picks up at whatever speed the ring already has
        const W = 8.5, d = ring.a - ring.target, k = (ring.v + W * d) * dt, e = Math.exp(-W * dt);
        ring.a = ring.target + (d + k) * e; ring.v = (ring.v - W * k) * e;
      }
      focus = ((Math.round(-ring.target / STEP) % OPTS.length) + OPTS.length) % OPTS.length;
      pointer.x = damp(pointer.x, pointer.tx, 4, dt); pointer.y = damp(pointer.y, pointer.ty, 4, dt);
      camera.position.set(Math.sin(t * 0.13) * 0.3 + pointer.x * 0.7, base.y + Math.sin(t * 0.17) * 0.1 - pointer.y * 0.35, base.z);
      aim.set(0, camera.aspect < 0.8 ? 1.3 : 1.4, 0);
      cards.forEach((m, i) => {
        const th = i * STEP + ring.a, x = Math.sin(th) * R, z = Math.cos(th) * R, u = m.userData;
        m.position.set(x, CARD_Y + lift + Math.sin(t * 0.9 + i * 1.7) * 0.05, z);
        m.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
        u.focus = damp(u.focus, i === focus ? 1 : Math.max(0, Math.cos(th)) * 0.35, 10, dt);
        const k = clamp((on - 0.25 - i * 0.07) / 0.45, 0, 1), e = k * k * (3 - 2 * k), z1 = 1 + u.focus * 0.12;
        m.visible = u.floorShade.visible = e > 0.01;
        m.scale.set(z1, z1 * Math.max(0.02, e), z1);
        const far = e * lerp(0.62, 1, clamp((z + R) / R, 0, 1)); // panels at the back pale into the room
        u.body.opacity = e; u.ink.opacity = far; u.halo.material.opacity = 0.34 * e; u.floorShade.material.opacity = 0.26 * e;
        u.floorShade.position.set(x, 0.015, z);
      });
      if (rig) rig(camera, aim, dt, t);
      camera.lookAt(aim);
      if (rig && rig.after) rig.after(camera);
    },
    render() { renderer.render(scene, camera); },
  };
}
