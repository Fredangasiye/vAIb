import * as THREE from 'three';

// The storm: when you stand still too long, heaven's sky turns dark and a battle
// plays out far off (Fred's own storm footage, cropped to the sky and faded at the
// edges), with lightning. Climbing on brings the calm back.
export function makeStorm(scene, url) {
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
    uniforms: { uTex: { value: tex }, uK: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uK, uFlash; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(uTex, vUv).rgb;
        // a soft oval, fading out most at the bottom so it melts into the cloud below
        vec2 d = (vUv - vec2(0.5, 0.56)) * vec2(1.0, 1.15);
        float m = smoothstep(0.5, 0.2, length(d)) * smoothstep(0.0, 0.3, vUv.y);
        c *= 1.0 + uFlash * 0.6;
        gl_FragColor = vec4(c, m * uK);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.scale.setScalar(430);
  mesh.renderOrder = -5; // over the sky, under the clouds and stairs
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let yaw = null;
  const tmp = new THREE.Vector3();
  return {
    play() { const p = video.play(); if (p && p.catch) p.catch(() => {}); },
    update(k, flash, camera, dt) {
      mat.uniforms.uK.value = k;
      mat.uniforms.uFlash.value = flash;
      mesh.visible = k > 0.005;
      if (!mesh.visible) { yaw = null; if (!video.paused) video.pause(); return; }
      if (video.paused) this.play();
      // hang far off ahead, drifting lazily after where you look
      camera.getWorldDirection(tmp);
      const cy = Math.atan2(tmp.x, -tmp.z);
      if (yaw === null) yaw = cy;
      yaw += Math.atan2(Math.sin(cy - yaw), Math.cos(cy - yaw)) * (1 - Math.exp(-0.5 * dt));
      const R = 360;
      mesh.position.set(camera.position.x + Math.sin(yaw) * R, camera.position.y + 95, camera.position.z - Math.cos(yaw) * R);
      mesh.lookAt(camera.position);
    },
  };
}
