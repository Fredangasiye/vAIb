import * as THREE from 'three';

// Now and then, two angels fight in the sky ahead of you: the bright one with the
// sword, the dark one with the blade. They are cut from Fred's own painting and
// fly as flat figures far off in the mist, so they cost almost nothing to draw.
export function makeAngels(scene, texLight, texDark, glowTex, sunDir) {
  const mk = (tex, w, h) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, fog: true, depthWrite: false }));
    m.scale.set(w, h, 1);
    m.userData.base = new THREE.Vector2(w, h);
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  const dbg = new URLSearchParams(location.search).get('dbg');
  const light = mk(texLight, 3.4, 3.4);
  light.material.color.set('#f3e3c4'); // a touch of gold so white robes don't vanish into white mist
  const dark = mk(texDark, 2.7, 3.45);
  // a soft halo behind the bright one, and a flash where blades meet
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff2d8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.set(6, 6, 1);
  scene.add(halo);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(flash);
  // sparks from the clash
  const N = 60;
  const sp = new Float32Array(N * 3), sv = new Float32Array(N * 3);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffe6b8', size: 0.09, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false;
  scene.add(sparks);

  const center = new THREE.Vector3();
  const tmp = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let next = 7; // seconds until the next fight
  let t0 = -1, dur = 12;
  let clashAt = [], clashI = 0, sparkLife = 0;
  let onClash = null;
  const rand = (x, y) => x + Math.random() * (y - x);

  function begin(camera, near = false) {
    // somewhere ahead of where you're looking, off in the sky
    camera.getWorldDirection(tmp);
    tmp.y = 0;
    tmp.normalize();
    // fight on the side away from heaven's glare, so the bright angel stands out
    const camYaw = Math.atan2(tmp.x, -tmp.z), sunYaw = Math.atan2(sunDir.x, -sunDir.z);
    const toSun = Math.atan2(Math.sin(sunYaw - camYaw), Math.cos(sunYaw - camYaw));
    const yawOff = (toSun > 0 ? -1 : 1) * (near ? 0.3 : rand(0.3, 0.65));
    tmp.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOff);
    const dist = near ? 12 : rand(15, 26);
    center.copy(camera.position).addScaledVector(tmp, dist);
    center.y += near ? 5 : rand(6, 11);
    dur = rand(10, 14);
    // two or three clashes, spread through the fight
    clashAt = [rand(2.2, 3.2), rand(5.2, 6.4), rand(8.2, 9.2)].filter((c) => c < dur - 1.8);
    clashI = 0;
  }

  return {
    setOnClash(fn) { onClash = fn; },
    force(camera) { next = 0; this._near = true; },
    update(t, dt, camera, active) {
      if (t0 < 0) {
        if (!active) return;
        next -= dt;
        if (next > 0) return;
        t0 = t;
        begin(camera, this._near);
        this._near = false;
      }
      const k = t - t0;
      if (k > dur) {
        t0 = -1;
        next = rand(22, 40);
        light.material.opacity = dark.material.opacity = halo.material.opacity = 0;
        sparks.material.opacity = 0;
        return;
      }
      const fade = Math.min(1, k / 1.6, (dur - k) / 1.8);
      // they circle one another, then dash in to strike and break away
      let gap = 2.6 + Math.sin(k * 0.9) * 0.5;
      for (const c of clashAt) {
        const d = k - c;
        if (d > -0.7 && d < 0.6) gap = Math.min(gap, 0.85 + Math.abs(d) * 3.2);
      }
      const ang = k * 0.55 + Math.sin(k * 0.8) * 0.4;
      const bob = Math.sin(k * 2.1) * 0.25;
      a.set(Math.cos(ang), 0, Math.sin(ang) * 0.6).multiplyScalar(gap);
      // leaving: the dark one is driven off and down, the bright one rises
      const out = Math.max(0, k - (dur - 2.2));
      light.position.copy(center).sub(a);
      light.position.y += bob + out * 1.6;
      dark.position.copy(center).add(a);
      dark.position.y += -bob * 0.8 - out * 2.2;
      dark.position.x += out * 1.5;
      // face each other on screen: the bright one's painting faces right, the dark one's left
      a.copy(light.position).project(camera);
      b.copy(dark.position).project(camera);
      const flip = a.x > b.x ? -1 : 1;
      // wing beats: a gentle stretch and lift of the figure
      const fl = Math.sin(k * 5.5), fd = Math.sin(k * 4.7 + 1);
      light.scale.set(light.userData.base.x * (1 + fl * 0.025), light.userData.base.y * (1 - fl * 0.03), 1);
      dark.scale.set(dark.userData.base.x * (1 + fd * 0.03), dark.userData.base.y * (1 - fd * 0.035), 1);
      for (const m of [light, dark]) {
        const map = m.material.map;
        if (map.repeat.x !== flip) { map.repeat.x = flip; map.offset.x = flip < 0 ? 1 : 0; map.needsUpdate = true; }
      }
      light.material.rotation = Math.sin(k * 1.3) * 0.06 * flip;
      dark.material.rotation = Math.sin(k * 1.1 + 2) * 0.07 * flip;
      light.material.opacity = dbg === 'dark' ? 0 : fade;
      dark.material.opacity = dbg === 'light' ? 0 : fade * 0.95;
      halo.position.copy(light.position);
      halo.material.opacity = fade * 0.12;
      // the clash: a flash, sparks and a ring of steel
      if (clashI < clashAt.length && k >= clashAt[clashI]) {
        clashI++;
        tmp.copy(light.position).add(dark.position).multiplyScalar(0.5);
        tmp.y += 0.9;
        flash.position.copy(tmp);
        flash.userData.life = 1;
        for (let i = 0; i < N; i++) {
          sp[i * 3] = tmp.x; sp[i * 3 + 1] = tmp.y; sp[i * 3 + 2] = tmp.z;
          const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(rand(2, 6));
          sv[i * 3] = v.x; sv[i * 3 + 1] = v.y; sv[i * 3 + 2] = v.z;
        }
        sparkLife = 1;
        if (onClash) onClash(camera.position.distanceTo(tmp), a.x);
      }
      if (flash.userData.life > 0) {
        flash.userData.life = Math.max(0, flash.userData.life - dt * 2.6);
        const L = flash.userData.life;
        flash.material.opacity = L * fade;
        const s = 2 + (1 - L) * 5;
        flash.scale.set(s, s, 1);
      }
      if (sparkLife > 0) {
        sparkLife = Math.max(0, sparkLife - dt * 1.1);
        for (let i = 0; i < N; i++) {
          sv[i * 3 + 1] -= 4 * dt;
          sp[i * 3] += sv[i * 3] * dt; sp[i * 3 + 1] += sv[i * 3 + 1] * dt; sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
        }
        sg.attributes.position.needsUpdate = true;
        sparks.material.opacity = sparkLife * fade;
      }
    },
  };
}
