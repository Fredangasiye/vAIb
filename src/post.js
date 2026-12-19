import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Light shafts: smear the bright parts of the picture out from the sun,
// so mist and cloud edges throw rays.
const Rays = {
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new THREE.Vector2(0.5, 0.7) },
    uOn: { value: 1 },
    uAmt: { value: 0.5 },
    uThresh: { value: 0.9 },
    uDecay: { value: 0.965 },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uOn, uAmt, uThresh, uDecay, uAspect;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      if (uOn < 0.01) { gl_FragColor = base; return; }
      vec2 delta = (vUv - uSun) * (1.0 / float(SAMPLES)) * 0.9;
      vec2 uv = vUv - delta * hash(vUv * 400.0);
      float w = 1.0, acc = 0.0, sum = 0.0;
      for (int i = 0; i < SAMPLES; i++) {
        uv -= delta;
        vec3 c = texture2D(tDiffuse, uv).rgb;
        float l = min(max(dot(c, vec3(0.299, 0.587, 0.114)) - uThresh, 0.0), 1.2);
        acc += l * w;
        sum += w;
        w *= uDecay;
      }
      vec2 d = (vUv - uSun); d.x *= uAspect;
      float fall = 1.0 / (1.0 + dot(d, d) * 3.0);
      vec3 ray = vec3(1.0, 0.88, 0.7) * (acc / sum) * uAmt * uOn * fall * 1.4;
      gl_FragColor = vec4(base.rgb + ray, base.a);
    }`,
};

// The finish: a touch of warmth, a vignette, fine film grain.
export const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVig: { value: 0.32 },
    uGrain: { value: 0.035 },
    uLift: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
    uWhite: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uWhite; uniform vec3 uLift;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      // a whisper of lens fringe at the edges
      float ca = dot(d, d) * 0.006;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + d * ca).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - d * ca).b;
      c += uLift;
      float v = smoothstep(0.95, 0.25, length(d * vec2(1.0, 0.9)));
      c *= mix(1.0 - uVig, 1.0, v);
      c = mix(c, vec3(1.0, 0.98, 0.95), uWhite);
      float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 100.0) - 0.5;
      c += g * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function makePost(renderer, scene, camera, tier) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: tier.msaa || 0 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const rays = new ShaderPass({ ...Rays, defines: { SAMPLES: tier.level === 'high' ? 40 : 24 } });
  composer.addPass(rays);
  let bloom = null;
  if (tier.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.6, 1.1);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(Grade);
  composer.addPass(grade);
  return {
    composer, rays, grade, bloom,
    setSize(w, h) { composer.setSize(w, h); },
    render(t) {
      grade.uniforms.uTime.value = t;
      composer.render();
    },
  };
}
