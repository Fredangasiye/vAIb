import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Tilt-shift: sharp in a band across the middle, softer above and below,
// which makes a full-size scene read like a miniature model.
const TiltShift = {
  uniforms: {
    tDiffuse: { value: null },
    dir: { value: new THREE.Vector2(1, 0) },
    res: { value: new THREE.Vector2(1, 1) },
    focus: { value: 0.5 },
    band: { value: 0.12 },
    amount: { value: 3.2 },
    vignette: { value: 0 },
    grain: { value: 0 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 dir; uniform vec2 res;
    uniform float focus; uniform float band; uniform float amount;
    uniform float vignette; uniform float grain; uniform float time;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      float d = abs(vUv.y - focus);
      float k = smoothstep(band, band + 0.32, d) * amount;
      vec2 st = dir / res * k;
      vec4 c = texture2D(tDiffuse, vUv) * 0.2270270270;
      c += texture2D(tDiffuse, vUv + st * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv - st * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv + st * 3.2307692308) * 0.0702702703;
      c += texture2D(tDiffuse, vUv - st * 3.2307692308) * 0.0702702703;
      if (vignette > 0.0) {
        vec2 q = vUv - 0.5;
        c.rgb *= 1.0 - vignette * dot(q, q) * 1.6;
        c.rgb += (hash(vUv * res + time) - 0.5) * grain;
      }
      gl_FragColor = c;
    }
  `,
};

export function makePost(renderer, scene, camera, tier) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (tier.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
    composer.addPass(bloom);
  }
  const h = new ShaderPass(TiltShift);
  const v = new ShaderPass(TiltShift);
  v.uniforms.dir.value.set(0, 1);
  v.uniforms.vignette.value = 0.9;
  v.uniforms.grain.value = 0.025;
  composer.addPass(h);
  composer.addPass(v);
  composer.addPass(new OutputPass());
  const api = {
    composer,
    setSize(w, hh, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, hh);
      const rw = w * dpr, rh = hh * dpr;
      h.uniforms.res.value.set(rw, rh);
      v.uniforms.res.value.set(rw, rh);
      if (bloom) bloom.resolution.set(w / 2, hh / 2);
    },
    set(focus, band, amount) {
      for (const p of [h, v]) {
        p.uniforms.focus.value = focus;
        p.uniforms.band.value = band;
        p.uniforms.amount.value = amount;
      }
    },
    render(t) {
      v.uniforms.time.value = t % 100;
      composer.render();
    },
  };
  return api;
}
