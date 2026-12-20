import * as THREE from 'three';

// Rain: thin streaks falling round the camera, slanted by the wind.
// The drops live in a box that follows you, so the shower never runs out.
export function makeRain(scene, count = 1400) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 2 * 3);
  const end = new Float32Array(count * 2);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 24, y = Math.random() * 16, z = (Math.random() - 0.5) * 24, s = Math.random();
    for (let k = 0; k < 2; k++) {
      pos.set([x, y, z], (i * 2 + k) * 3);
      end[i * 2 + k] = k;
      seed[i * 2 + k] = s;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uFlash: { value: 0 }, uWind: { value: new THREE.Vector2(1.2, 0.5) } },
    vertexShader: /* glsl */ `
      attribute float aEnd; attribute float aSeed;
      uniform float uT, uAmt; uniform vec3 uCam; uniform vec2 uWind;
      varying float vA;
      void main(){
        float speed = 13.0 + aSeed * 6.0;
        vec3 p = position;
        p.y = mod(p.y - uT * speed, 16.0);
        // wrap the box round the camera
        p.x = mod(p.x - uCam.x + 12.0 + uWind.x * (16.0 - p.y) * 0.08, 24.0) - 12.0 + uCam.x;
        p.z = mod(p.z - uCam.z + 12.0 + uWind.y * (16.0 - p.y) * 0.08, 24.0) - 12.0 + uCam.z;
        p.y += uCam.y - 7.0;
        // the tail of each streak trails up and against the wind
        float len = 0.5 + aSeed * 0.4;
        p += aEnd * vec3(uWind.x * 0.05, len, uWind.y * 0.05);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = length(mv.xyz);
        vA = uAmt * (1.0 - smoothstep(4.0, 13.0, d)) * (0.35 + 0.65 * aSeed) * (1.0 - aEnd * 0.8);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFlash; varying float vA;
      void main(){ gl_FragColor = vec4(mix(vec3(0.62, 0.66, 0.74), vec3(1.0), uFlash), vA * 0.85); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 3;
  scene.add(lines);
  return {
    update(amt, t, camera, flash) {
      mat.uniforms.uAmt.value = amt;
      lines.visible = amt > 0.01;
      mat.uniforms.uT.value = t;
      mat.uniforms.uCam.value.copy(camera.position);
      mat.uniforms.uFlash.value = flash;
    },
  };
}
