import * as THREE from 'three';

// The storm: when you stand still too long, heaven's sky turns dark and a battle
// plays out far off (Fred's own storm footage, cropped to the sky and faded at the
// edges), with lightning. Climbing on brings the calm back.
export function makeStorm(scene, url, opts = {}) {
  const o = { size: 430, height: 95, dist: 360, yawOffset: 0, follow: 0.5, ...opts };
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  const tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTex: { value: tex }, uK: { value: 0 }, uFlash: { value: 0 }, uHaze: { value: new THREE.Color('#888888') }, uHazeAmt: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uK, uFlash, uHazeAmt; uniform vec3 uHaze; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(uTex, vUv).rgb;
        // a soft oval, fading out most at the bottom so it melts into the cloud below
        vec2 d = (vUv - vec2(0.5, 0.56)) * vec2(1.0, 1.15);
        float m = smoothstep(0.5, 0.2, length(d)) * smoothstep(0.0, 0.3, vUv.y);
        c *= 1.0 + uFlash * 0.6;
        // sink it into the mist: pull its colours toward the haze, more toward the edges
        c = mix(c, uHaze, clamp(uHazeAmt + (1.0 - m) * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(c, m * uK);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.scale.setScalar(o.size);
  mesh.renderOrder = o.order ?? -5; // by default over the sky, under the clouds; stairs always hide it
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let yaw = null;
  const tmp = new THREE.Vector3();
  return {
    play() { const p = video.play(); if (p && p.catch) p.catch(() => {}); },
    mat, video, mesh, opts: o,
    update(k, flash, camera, dt) {
      mat.uniforms.uK.value = k;
      mat.uniforms.uFlash.value = flash;
      mesh.visible = k > 0.005;
      if (!mesh.visible) { yaw = null; if (!video.paused) video.pause(); return; }
      if (video.paused) this.play();
      // hang far off ahead, drifting lazily after where you look
      camera.getWorldDirection(tmp);
      const cy = Math.atan2(tmp.x, -tmp.z) + o.yawOffset;
      if (yaw === null) yaw = cy;
      yaw += Math.atan2(Math.sin(cy - yaw), Math.cos(cy - yaw)) * (1 - Math.exp(-o.follow * dt));
      const R = o.dist;
      const hy = typeof o.height === 'function' ? o.height(camera.position.y) : o.height;
      mesh.position.set(camera.position.x + Math.sin(yaw) * R, camera.position.y + hy, camera.position.z - Math.cos(yaw) * R);
      mesh.lookAt(camera.position);
    },
  };
}
