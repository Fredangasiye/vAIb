import * as THREE from 'three';
import { compass, meter, fsu, cow, mic, camera as cameraRelic, loadModels } from './artifacts.js';
import { ORDER } from './apps.js';
import { shadow } from './room.js';

// Under the white room's floor: a tall white shaft with one relic on each level.
// Scrolling the page takes you down it like a lift.
const MAKERS = { career: compass, mayor: meter, fsu, lobola: cow, podium: mic, camcat: cameraRelic };
export const TOP = -9, STEP = -7.5, SCALE = 2.35;
export const levelY = (l) => TOP + l * STEP;

export function makeVault(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const depth = -levelY(ORDER.length) + 6;

  // guide rails and level rings, so you can feel the drop
  const line = new THREE.MeshBasicMaterial({ color: '#dfe5eb', toneMapped: false });
  const N = 28;
  const rails = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 1), line, N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    o.position.set(Math.sin(a) * 13, -depth / 2, Math.cos(a) * 13);
    o.scale.set(1, depth, 1);
    o.rotation.set(0, a + Math.PI, 0);
    o.updateMatrix();
    rails.setMatrixAt(i, o.matrix);
  }
  root.add(rails);

  const discGeo = new THREE.CylinderGeometry(1.2, 1.28, 0.12, 96);
  const discMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
  const ringGeo = new THREE.TorusGeometry(1.21, 0.012, 10, 160);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#1557ff', toneMapped: false });
  const farRing = new THREE.TorusGeometry(13, 0.03, 6, 160);
  const levels = ORDER.map((id, i) => {
    const g = new THREE.Group();
    g.position.y = levelY(i);
    const foot = -0.46 * SCALE;
    const disc = new THREE.Mesh(discGeo, discMat); disc.position.y = foot - 0.06; g.add(disc);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = foot; g.add(ring);
    const far = new THREE.Mesh(farRing, line); far.rotation.x = Math.PI / 2; far.position.y = foot - 1.4; g.add(far);
    const under = shadow(5.2, 3.4, 0.34); under.position.y = foot - 0.2; under.renderOrder = -1;
    const on = shadow(1.9, 1.5, 0.42); on.position.y = foot + 0.006;
    g.add(under, on);
    root.add(g);
    return { id, g, find: null };
  });
  const key = new THREE.PointLight('#fff1dc', 0, 14, 1.5);
  const rim = new THREE.PointLight('#cfd8e6', 0, 12, 1.6);
  root.add(key, rim);

  // the relics are built one at a time, so the room never stutters for long
  const stone = new THREE.MeshStandardMaterial({ color: '#a39c90', roughness: 0.85 });
  let next = 0;
  function buildOne() {
    if (next >= levels.length) return false;
    const L = levels[next++];
    const f = MAKERS[L.id]({ stone });
    f.group.remove(f.hit);
    // the finds glowed in mist on the stairs; in daylight a glow is only a smudge
    f.group.traverse((m) => { if (m.isSprite && m.material.opacity > 0) m.visible = false; });
    // polished gold reads as gold when it isn't also lit from inside
    if (L.id === 'lobola') f.group.traverse((m) => { if (m.isMesh && m.material.emissive) { m.material.emissiveIntensity = 0; m.material.roughness = 0.3; } });
    f.turn = new THREE.Group();
    f.turn.scale.setScalar(SCALE);
    f.turn.add(f.group);
    L.g.add(f.turn);
    L.find = f;
    return next < levels.length;
  }

  return {
    levels, buildOne, loadModels,
    get ready() { return next >= levels.length; },
    // level: how far down you are; turn(i): how far relic i has turned
    update(dt, t, level, turn, on) {
      root.visible = on > 0;
      const y = levelY(level);
      key.position.set(2.6, y + 2.6, 3.6);
      rim.position.set(-3.2, y + 1.2, -2.4);
      key.intensity = 26 * on; rim.intensity = 18 * on;
      levels.forEach((L, i) => {
        const near = Math.abs(level - i) < 1.05;
        L.g.visible = near;
        if (!near || !L.find) return;
        const f = L.find;
        f.turn.rotation.y = turn(i);
        f.holder.position.y = f.stands ? 0 : Math.sin(t * 1.1 + i) * 0.03;
        f.update(t, dt, Math.abs(level - i) < 0.5);
      });
    },
    poke(i) { const f = levels[i] && levels[i].find; if (f && f.poke) f.poke(); },
  };
}
