import * as THREE from 'three';

// Sky dome: soft gradient, a real sun with HDR brightness, veiled by mist.
export function makeSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
      uZenith: { value: new THREE.Color('#3f6fb3') },
      uHorizon: { value: new THREE.Color('#f2d2b0') },
      uBelow: { value: new THREE.Color('#d9d6d2') },
      uSunCol: { value: new THREE.Color('#fff1d6') },
      uFog: { value: new THREE.Color('#9aa3ad') },
      uFogMix: { value: 0.8 },
      uSunPower: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uZenith, uHorizon, uBelow, uSunCol, uFog;
      uniform float uFogMix, uSunPower, uTime;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 sky = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
        sky = mix(sky, uBelow, smoothstep(0.02, -0.12, h));
        float sd = max(dot(d, normalize(uSun)), 0.0);
        // heaven: a white-gold light far off, with slow turning rays round it
        vec3 s = normalize(uSun);
        vec3 b1 = normalize(cross(s, vec3(0.0, 1.0, 0.0)));
        vec3 b2 = cross(b1, s);
        vec3 v = d - s * dot(d, s);
        float ang = atan(dot(v, b2), dot(v, b1));
        float streak = 0.55 + 0.45 * sin(ang * 13.0 + uTime * 0.07) * sin(ang * 7.0 - uTime * 0.05 + 1.3);
        streak = pow(clamp(streak, 0.0, 1.0), 2.0);
        float rays = (pow(sd, 30.0) * 0.45 + pow(sd, 140.0) * 1.0) * streak;
        float glow = pow(sd, 8.0) * 0.12 + pow(sd, 60.0) * 0.6 + pow(sd, 500.0) * 3.0;
        float disc = smoothstep(0.9993, 0.9996, sd) * 14.0;
        vec3 heaven = vec3(1.0, 0.97, 0.9);
        vec3 col = sky + (uSunCol * glow + heaven * (disc + rays)) * uSunPower;
        // the mist: a flat veil, but heaven still burns through it
        vec3 veil = uFog + (uSunCol * (pow(sd, 8.0) * 0.25 + pow(sd, 60.0) * 0.9) + heaven * (rays * 0.6 + pow(sd, 700.0) * 3.0)) * uSunPower;
        col = mix(col, veil, uFogMix);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);
  return { mesh, mat };
}

// Billboard clouds, lit from the sun, that fade as you walk through them.
export function makeClouds(scene, tex, list, { soft = true } = {}) {
  const n = list.length;
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.attributes.position = base.attributes.position;
  g.attributes.uv = base.attributes.uv;
  const off = new Float32Array(n * 3);
  const prm = new Float32Array(n * 4); // scale, rotation, opacity, seed
  list.forEach((c, i) => {
    off.set([c.x, c.y, c.z], i * 3);
    prm.set([c.s, c.r, c.a, Math.random()], i * 4);
  });
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  g.setAttribute('aPrm', new THREE.InstancedBufferAttribute(prm, 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTex: { value: tex },
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(0, 0.2, -1) },
      uLit: { value: new THREE.Color('#ffffff') },
      uShade: { value: new THREE.Color('#9aa2ad') },
      uSunCol: { value: new THREE.Color('#fff0d8') },
      uFog: { value: new THREE.Color('#9aa3ad') },
      uFogD: { value: 0.02 },
      uWind: { value: new THREE.Vector3(1, 0, 0.3) },
      uNear: { value: soft ? 9 : 0.1 },
      uBright: { value: 1 },
      uPart: { value: 0 },
      uPartC: { value: new THREE.Vector3() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOff; attribute vec4 aPrm;
      uniform float uTime; uniform vec3 uWind; uniform float uNear; uniform float uPart; uniform vec3 uPartC;
      varying vec2 vUv; varying float vA; varying vec3 vView; varying float vDist; varying float vY; varying float vSeed;
      void main(){
        vec3 c = aOff + uWind * sin(uTime * 0.025 + aPrm.w * 6.283) * (4.0 + aPrm.x * 0.12);
        // at the top the clouds part: pushed outward and down from the summit
        vec3 dp = c - uPartC;
        float near0 = smoothstep(70.0, 5.0, length(dp.xz));
        c.xz += normalize(dp.xz + 0.001) * uPart * near0 * (18.0 + aPrm.x * 0.6);
        c.y -= uPart * near0 * 6.0 * step(dp.y, 4.0);
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float r = aPrm.y + uTime * 0.004 * (aPrm.w - 0.5);
        vec2 q = position.xy * aPrm.x;
        q = mat2(cos(r), -sin(r), sin(r), cos(r)) * q;
        mv.xy += q;
        vDist = length(mv.xyz);
        vView = normalize(c - cameraPosition);
        vY = position.y;
        vUv = uv;
        vSeed = aPrm.w;
        float near = smoothstep(uNear * 0.35, uNear + aPrm.x * 0.25, vDist);
        vA = aPrm.z * near;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec3 uSun, uLit, uShade, uSunCol, uFog; uniform float uFogD, uBright;
      varying vec2 vUv; varying float vA; varying vec3 vView; varying float vDist; varying float vY; varying float vSeed;
      void main(){
        vec4 t = texture2D(uTex, vUv);
        float a = t.a * vA;
        if (a < 0.004) discard;
        // thicker middles read darker underneath, edges catch the light
        float body = smoothstep(0.2, 1.0, t.a);
        vec3 col = mix(uLit, uShade, body * (0.55 - vY * 0.6));
        float fwd = pow(max(dot(normalize(vView), normalize(uSun)), 0.0), 8.0);
        col += uSunCol * fwd * (1.0 - body * 0.6) * 1.6;
        col *= uBright;
        float f = 1.0 - exp(-uFogD * uFogD * vDist * vDist);
        col = mix(col, uFog + uSunCol * fwd * 0.4, f);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, mat };
}

// Floating dust and pollen catching the light, always round the camera.
export function makeMotes(scene, count = 500) {
  const pos = new Float32Array(count * 3);
  const sd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 16], i * 3);
    sd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uWind: { value: new THREE.Vector3(1, 0, 0.3) },
      uSun: { value: new THREE.Vector3(0, 0.2, -1) },
      uAmt: { value: 1 },
      uPx: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime; uniform vec3 uCam; uniform vec3 uWind; uniform float uPx;
      varying float vA; varying vec3 vDir;
      void main(){
        vec3 box = vec3(16.0, 9.0, 16.0);
        vec3 p = position + uWind * uTime * (0.25 + aSeed * 0.5);
        p.y += sin(uTime * 0.6 + aSeed * 30.0) * 0.25;
        p.x += sin(uTime * 0.37 + aSeed * 11.0) * 0.4;
        p = mod(p - uCam + box * 0.5, box) - box * 0.5 + uCam;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(0.3, 1.5, d) * smoothstep(8.0, 3.0, d) * (0.4 + 0.6 * sin(uTime * 2.0 + aSeed * 40.0) * 0.5 + 0.3);
        vDir = normalize(p - uCam);
        gl_PointSize = uPx * (1.0 + aSeed * 2.2) * 26.0 / max(d, 0.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; uniform float uAmt;
      varying float vA; varying vec3 vDir;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        float a = smoothstep(0.5, 0.0, r);
        float lit = 0.25 + pow(max(dot(vDir, normalize(uSun)), 0.0), 3.0) * 1.6;
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * lit * a * vA * uAmt * 0.55, 1.0);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, mat };
}

// A few birds far off, wheeling slowly.
export function makeBirds(scene, center, count = 7) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#2a2a30', side: THREE.DoubleSide, fog: true });
  const birds = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    const m = new THREE.Mesh(g, mat);
    group.add(m);
    birds.push({ m, r: 28 + Math.random() * 30, a: Math.random() * 6.28, h: center.y + 6 + Math.random() * 14, sp: 0.05 + Math.random() * 0.05, ph: Math.random() * 6.28, s: 0.5 + Math.random() * 0.4 });
  }
  scene.add(group);
  return {
    group,
    update(t) {
      birds.forEach((b) => {
        const a = b.a + t * b.sp;
        b.m.position.set(center.x + Math.cos(a) * b.r, b.h + Math.sin(t * 0.3 + b.ph) * 1.5, center.z + Math.sin(a) * b.r);
        b.m.rotation.y = -a;
        const f = Math.sin(t * 7 + b.ph) * 0.6;
        const s = b.s;
        const p = b.m.geometry.attributes.position;
        // body point, then two wings that flap
        p.setXYZ(0, 0, 0, -0.15 * s); p.setXYZ(1, -1.0 * s, f * s, 0.1 * s); p.setXYZ(2, 0, 0, 0.25 * s);
        p.setXYZ(3, 0, 0, -0.15 * s); p.setXYZ(4, 0, 0, 0.25 * s); p.setXYZ(5, 1.0 * s, f * s, 0.1 * s);
        p.needsUpdate = true;
      });
    },
  };
}
