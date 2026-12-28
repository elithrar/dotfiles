// stage.js: puts a clay scene on a web page. The page renders only when a new stop-motion frame is due
// (12 times a second by default), so it stays cool on a laptop and reads as stop motion, not as smooth 3D.
//
//   import { mountStage } from './stage.js';
//   const stage = await mountStage({ scene: '../scenes/my-scene.js' });   // a URL or an imported module
//
// Options: canvas (made for you, full page, if absent), params (URLSearchParams: t, fps, light, orbit, nolens, demo, ui),
// overrides (meta fields to replace, e.g. { lens: { blur: 0 } }),
// note and button elements for the loading text and the pause button, pixelRatio cap (default 2), and maxPixels,
// the most pixels a frame may have (default 2.2 million, about 1920x1150).
//
// keys: Space pauses and s saves a PNG. On for a full page, off for a canvas inside one, where Space should scroll.
//
// Speed: clay is heavy to shade (a physical material with finger marks worked out per pixel, soft shadows and a
// lens), so a frame is never drawn at more than maxPixels, however sharp the screen; the lens and grain hide the
// difference. If frames still run long on a slow GPU, the page lowers its resolution a step at a time until they
// fit. Orbit redraws once per screen refresh at most, and reuses the shadows, which only change when the scene moves.
// Returns the stage from claystage.js plus play(), pause(), sample(u, v) and dispose().

import * as THREE from 'three';
import { createStage } from '../lib/claystage.js';

export async function mountStage({ scene, canvas, params = new URLSearchParams(), overrides: extra = {}, note = null, button = null, pixelRatio = 2, maxPixels = 2.2e6, keys = !canvas, clear = false } = {}) {
  const mod = typeof scene === 'string' ? await import(new URL(scene, document.baseURI).href) : scene;
  const fullPage = !canvas;
  if (!canvas) { canvas = document.createElement('canvas'); document.body.prepend(canvas); }
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: clear, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  const size = () => [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
  let quality = 1;   // lowered by the frame timer below when the GPU cannot keep up
  const dpr = () => {
    const [w, h] = size();
    return Math.min(window.devicePixelRatio || 1, pixelRatio, Math.sqrt(maxPixels / Math.max(1, w * h))) * quality;
  };
  renderer.setPixelRatio(dpr());
  renderer.setSize(...size(), false);

  const overrides = { ...extra };
  if (params.has('fps')) overrides.fps = Number(params.get('fps'));
  if (params.has('light')) overrides.light = params.get('light');
  if (params.has('nolens')) overrides.lens = false;
  if (params.has('demo')) overrides.demo = true;

  // Sculpting is synchronous and takes a second or two: let the page paint the note first.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const [w, h] = size();
  if (clear) { overrides.lens = overrides.lens === false ? false : { ...overrides.lens, clear: true, vignette: 0 }; renderer.setClearColor(0, 0); }
  const stage = await createStage(mod, { renderer, width: w, height: h, overrides });
  if (clear) { for (const o of stage.live?.bleeds ?? []) o.visible = false; stage.set.backdrop.visible = false; stage.scene.background = null; }
  if (fullPage && mod.meta?.set?.backdrop != null) document.body.style.background = '#' + new THREE.Color(mod.meta.set.backdrop).getHexString();

  let controls = null, dirty = false;
  if (params.has('orbit')) {
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    controls = new OrbitControls(stage.camera, canvas);
    controls.target.copy(new THREE.Vector3(0, 0, -1).applyQuaternion(stage.camera.quaternion).multiplyScalar(stage.camera.position.length()).add(stage.camera.position));
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();
    controls.addEventListener('change', () => { dirty = true; });
  }

  // Motion: hold one frame for ?t= or for people who ask their system for reduced motion.
  const still = params.has('t') ? Number(params.get('t')) : null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = still == null && !calm.matches;
  stage.shoot(still ?? stage.meta.still ?? stage.meta.seconds * 0.4);

  // The frame timer: a frame the GPU struggles with delays the next screen refresh. If most of the last few drawn
  // frames were followed by a refresh more than 45 ms late, draw at a lower resolution (never below 0.55 of it).
  let last = performance.now(), raf = 0, drawnAt = 0, late = [];
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    // A background tab must not jump ahead, and time never runs backwards: after a long sculpt the first frame's
    // timestamp can be older than the moment sculpting finished.
    const dt = Math.min(Math.max(0, now - last) / 1000, 0.25); last = now;
    if (drawnAt) {
      if (!document.hidden && now - drawnAt < 1000) late.push(now - drawnAt > 45);
      drawnAt = 0;
      if (late.length >= 8) {
        if (late.filter(Boolean).length >= 5 && quality > 0.56) { quality = Math.max(0.55, quality * 0.8); fit(); }
        late = [];
      }
    }
    let drew = playing && stage.step(dt);
    if (dirty && !drew) { stage.redraw(); drew = true; }
    dirty = false;
    if (drew) drawnAt = now;
  };
  raf = requestAnimationFrame(loop);

  const label = () => { if (!button) return; button.textContent = playing ? '❚❚' : '▶'; button.setAttribute('aria-label', playing ? 'Pause' : 'Play'); };
  const play = () => { playing = true; last = performance.now(); label(); };
  const pause = () => { playing = false; label(); };
  if (button && params.get('ui') !== '0') { button.hidden = false; button.onclick = () => (playing ? pause() : play()); label(); }

  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, button, a, dialog, [contenteditable]')) return;
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    if (e.key === 's') { stage.redraw(); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `clay-${stage.clock.frame}.png`; a.click(); }); }
  };
  if (keys) addEventListener('keydown', onKey);

  const fit = () => {
    renderer.setPixelRatio(dpr());
    const [cw, ch] = size();
    renderer.setSize(cw, ch, false);
    stage.resize(cw, ch);
    controls?.update();
    stage.redraw();
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas);

  if (note) note.style.opacity = 0;
  // The colour of the rendered frame at (u, v), 0..1 from the top left, as a CSS colour: use it to make a page's
  // background meet the set's backdrop with no visible edge.
  const sample = (u = 0.5, v = 0.04) => {
    stage.redraw();
    const gl = renderer.getContext(), px = new Uint8Array(4);
    gl.readPixels(Math.floor(u * (gl.drawingBufferWidth - 1)), Math.floor((1 - v) * (gl.drawingBufferHeight - 1)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return `rgb(${px[0]} ${px[1]} ${px[2]})`;
  };
  const dispose = () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); controls?.dispose(); renderer.dispose(); };
  return Object.assign(stage, { renderer, controls, play, pause, sample, dispose, quality: () => quality });
}
