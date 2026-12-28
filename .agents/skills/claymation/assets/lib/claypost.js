// claypost.js: the camera, after the light. A macro lens on a tabletop set: a band of sharp focus with the
// foreground and background going soft (tilt-shift), a little lens vignette and fine film grain.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TILT = {
  uniforms: {
    tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(1, 1) },
    uFocus: { value: 0.5 }, uBand: { value: 0.18 }, uBlur: { value: 2.5 }, uClear: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uBlur; uniform float uClear;
    varying vec2 vUv;
    void main(){
      float d = max(abs(vUv.y - uFocus) - uBand, 0.0);
      float r = clamp(d * 4.0, 0.0, 1.0) * uBlur;
      vec2 stp = uDir / uRes * r * (uRes.y / 720.0) * 0.75;
      // A Gaussian (sigma 1.95 steps, reaching 5.2 steps) taken in 17 taps. With fewer, wider taps a small bright
      // spot in the blurred band, such as the highlight on a bead eye, breaks up into a grid of dots.
      vec4 sum = vec4(0.0); float wsum = 0.0;
      for (int i = -8; i <= 8; i++) {
        float x = float(i) * 0.65;
        float w = exp(-x * x / 7.605);
        sum += texture2D(tDiffuse, vUv + stp * x) * w; wsum += w;
      }
      gl_FragColor = sum / wsum;
      if (uClear > 0.5) gl_FragColor.rgb /= max(gl_FragColor.a, 0.001);   // a see-through edge keeps its own colour through the tone curve
    }`,
};

const FINISH = {
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.28 }, uGrain: { value: 0.035 }, uSeed: { value: 0 }, uClear: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: TILT.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uVignette; uniform float uGrain; uniform float uSeed; uniform float uClear; uniform vec2 uRes;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
    float luma(vec4 c){ return dot(c.rgb, vec3(0.299, 0.587, 0.114)); }
    // Dark clay in front of bright paper keeps steps along its edge: the samples are averaged as light, before the tone
    // curve. So look which way an edge runs and average along it (the short form of FXAA, by Timothy Lottes).
    vec4 smoothed(){
      vec2 px = 1.0 / uRes; vec4 m = texture2D(tDiffuse, vUv);
      float a = luma(texture2D(tDiffuse, vUv + px * vec2(-0.5, -0.5))), b = luma(texture2D(tDiffuse, vUv + px * vec2(0.5, -0.5)));
      float c = luma(texture2D(tDiffuse, vUv + px * vec2(-0.5, 0.5))), d = luma(texture2D(tDiffuse, vUv + px * vec2(0.5, 0.5))), l = luma(m);
      float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d)));
      if (hi - lo < max(0.04, hi * 0.1)) return m;
      vec2 dir = vec2((c + d) - (a + b), (a + c) - (b + d));
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03, 0.008)), -4.0, 4.0) * px;
      vec4 near = 0.5 * (texture2D(tDiffuse, vUv - dir * 0.1667) + texture2D(tDiffuse, vUv + dir * 0.1667));
      vec4 far = 0.5 * near + 0.25 * (texture2D(tDiffuse, vUv - dir * 0.5) + texture2D(tDiffuse, vUv + dir * 0.5));
      float f = luma(far); return f < lo || f > hi ? near : far;
    }
    void main(){
      vec4 c = uClear > 0.5 ? texture2D(tDiffuse, vUv) : smoothed();
      vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y;
      c.rgb *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(q));
      c.rgb += (h(floor(vUv * uRes)) - 0.5) * uGrain;
      if (uClear > 0.5) c.rgb *= c.a;
      gl_FragColor = c;
    }`,
};

// Returns { composer, render(frame), set(opts) }. focus: screen height of the sharp band (0 bottom, 1 top).
// blur: 0 switches the lens off; 2.5 is a believable macro lens; 5 is a strong toy-model look.
export function clayLens(renderer, scene, camera, { focus = 0.45, band = 0.16, blur = 2.5, vignette = 0.28, grain = 0.03, clear = false } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  let pr = renderer.getPixelRatio();
  const gl2 = renderer.capabilities.isWebGL2;
  const half = gl2 || (renderer.extensions.has('OES_texture_half_float') && renderer.extensions.has('OES_texture_half_float_linear'));
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: gl2 ? 4 : 0 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const h = new ShaderPass(TILT), v = new ShaderPass(TILT), f = new ShaderPass(FINISH);
  v.uniforms.uDir.value.set(0, 1); v.uniforms.uClear.value = f.uniforms.uClear.value = clear ? 1 : 0;
  composer.addPass(h); composer.addPass(v); composer.addPass(new OutputPass()); composer.addPass(f);
  const set = (o = {}) => {
    for (const p of [h, v]) {
      p.uniforms.uRes.value.set(size.x * pr, size.y * pr);
      if (o.focus != null) p.uniforms.uFocus.value = o.focus;
      if (o.band != null) p.uniforms.uBand.value = o.band;
      if (o.blur != null) { p.uniforms.uBlur.value = o.blur; p.enabled = o.blur > 0 || (clear && p === v); }   // two full screens of nothing otherwise
    }
    f.uniforms.uRes.value.set(size.x * pr, size.y * pr);
    if (o.vignette != null) f.uniforms.uVignette.value = o.vignette;
    if (o.grain != null) f.uniforms.uGrain.value = o.grain;
  };
  set({ focus, band, blur, vignette, grain });
  // Call after renderer.setSize / setPixelRatio.
  const setSize = () => {
    renderer.getSize(size); pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr); composer.setSize(size.x, size.y); set({});
  };
  setSize(); // the composer takes its size from rt in device pixels; reset it to CSS pixels x pixel ratio
  return { composer, set, setSize, render(frame = 0) { f.uniforms.uSeed.value = (frame % 101) * 0.731; composer.render(); } };
}
