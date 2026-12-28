#!/usr/bin/env node
// Render a clay scene headless, with no browser: stills, a contact sheet of poses, MP4, WebP and GIF, or export
// it as a 3D model.
//
//   node render.mjs <scene.js> [--still 1.5] [--sheet 6] [--mp4] [--webp] [--gif] [--width 640] [--out out/name]
//                              [--size hd|fullhd|4k|square|post|reel|small|1280x720] [--seconds 4] [--fps 12]
//                              [--light golden] [--nolens] [--grain 0] [--ss 2] [--stats]
//                              [--still end] [--crop x,y,w,h] [--loopcheck] [--clear]
//                              [--glb] [--obj] [--at 1.5] [--set] [--scale 0.05]
//
// --still takes seconds, or `end` for the last frame of the loop (to check that it closes onto --still 0).
// --crop x,y,w,h with --still writes only that box (in pixels of the delivered image) at --ss times the size, drawn
// at that size rather than blown up: zoom into a join, an eye or an edge to check it. --ss 4 zooms closer.
// --loopcheck measures how far the last frame is from the first, against an ordinary step between two frames,
// and says whether the loop jumps where it wraps.
// --clear leaves out the paper behind the scene, so stills and WebP are see-through round the clay (MP4 cannot be,
// and with no floor there are no shadows on it): for a logo or a title over a page of any colour.
// --stats lists the pieces that cost most to sculpt and to draw, so you know which to make cheaper.
//
// --glb writes a binary glTF with the camera and the loop as stop-motion keyframes (or one pose with --at);
// --obj writes one pose (--at, default 0) as .obj and .mtl with the colours baked into the vertices. --set
// includes the backdrop, --scale turns scene units into metres. See ../assets/lib/clayexport.js.
//
// Needs Node 22+ and the packages in ../package.json (run `npm install` in the skill folder once). headless-gl
// is WebGL1, so everything is pinned to three 0.162.0, the last release that still supports it; the browser
// pages pin the same version. It needs no display: on Linux it renders on the CPU. ffmpeg on PATH for
// --mp4, --webp and --gif.
//
// A scene is an ES module that exports `meta` and `build(ctx)`; see ../assets/scenes/ for worked examples.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// A scene written as a plain .js file in a project whose package.json names no "type" is an ES module all the same,
// and Node says so on the way in. That note reads like an error to somebody who only asked for a video.
const told = process.listeners('warning'); process.removeAllListeners('warning');
process.on('warning', (w) => { if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') for (const f of told) f(w); });

const args = process.argv.slice(2);
if (!args[0] || args.includes('--help')) { console.log(fs.readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1).filter((l, i, a) => a.slice(0, i + 1).every((m) => m.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const scenePath = path.resolve(args[0]);
if (!fs.existsSync(scenePath)) { console.error(`Scene file not found: ${scenePath}`); process.exit(1); }
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };

const SIZES = { hd: [1280, 720], fullhd: [1920, 1080], '4k': [3840, 2160], square: [1080, 1080], post: [1080, 1350], reel: [1080, 1920], small: [640, 360] };

globalThis.self = globalThis;
const THREE = await import('three');
if (parseInt(THREE.REVISION) > 162) { console.error(`This needs three.js 0.162.0 and found r${THREE.REVISION}: newer releases ask for WebGL2, which headless-gl does not have.\nRun: npm install three@0.162.0   (pages of your own can keep the newer one)`); process.exit(1); }
const NO_GL = 'Run `npm install` in the skill folder (Node 22 or newer), or, with the npm package, `npm install gl@10.0.0-rc.1 pngjs`\n'
  + 'next to it (they are optional dependencies, so an install that skips those leaves them out). With npm 12, if gl still will not load, run\n'
  + '`npm install-scripts approve gl` and then `npm rebuild gl` there. If it still fails, view the scene in the browser\n'
  + 'instead: assets/stage/index.html?scene=<scene url>, served over http.';
let createGL;
try { ({ default: createGL } = await import('gl')); } catch (e) { console.error(`Could not load headless WebGL (gl): ${e.message}\n${NO_GL}`); process.exit(1); }
let PNG;
try { ({ PNG } = await import('pngjs')); } catch (e) { console.error(`Could not load pngjs: ${e.message}\n${NO_GL}`); process.exit(1); }
const { createStage, DEFAULT_META } = await import('../assets/lib/claystage.js');
const { sculptCost, LIGHTS } = await import('../assets/lib/claykit.js');

const mod = await import(pathToFileURL(scenePath).href);
const base = { ...DEFAULT_META, ...(mod.meta || {}) };
const sizeArg = opt('size', null);
const [W, H] = sizeArg ? (SIZES[sizeArg] || sizeArg.split('x').map(Number)) : base.size;
if (!(W > 0 && H > 0)) { console.error(`Unknown --size ${sizeArg}. Use ${Object.keys(SIZES).join(', ')} or WxH.`); process.exit(1); }
const ss = Number(opt('ss', 2));                      // supersampling: render at ss x and box-filter down
const overrides = {};
if (opt('fps', null) != null) overrides.fps = Number(opt('fps'));
if (opt('light', null) != null) {
  // claySet falls back to reading the name as colours, so a typo would render a black picture without a word.
  const light = opt('light');
  if (!Object.hasOwn(LIGHTS, light)) { console.error(`Unknown --light ${light}. Use ${Object.keys(LIGHTS).join(', ')}.`); process.exit(1); }
  overrides.light = light;
}
if (opt('nolens', false)) overrides.lens = false;
const clear = opt('clear', false) !== false;
if (clear && ['mp4', 'gif', 'crop', 'sheet'].some((k) => args.includes('--' + k))) { console.error('--clear works with --still and --webp'); process.exit(1); }
if (clear) overrides.lens = overrides.lens === false ? false : { ...overrides.lens, clear: true, vignette: 0 };
const out = opt('out', path.join('out', path.basename(scenePath, '.js')));
fs.mkdirSync(path.dirname(out), { recursive: true });

// Exporting a model needs a WebGL context to build the scene, but nothing is drawn: keep it tiny, lens off.
const exporting = opt('glb', false) !== false || opt('obj', false) !== false;
if (exporting) overrides.lens = false;
const RW = exporting ? 64 : W * ss, RH = exporting ? 64 : H * ss;
let gl = null;
try { gl = createGL(RW, RH, { alpha: true, preserveDrawingBuffer: true, antialias: false }); } catch (e) { console.error(`No WebGL context: ${e.message}`); }
if (!gl) { console.error(`Could not make a WebGL context.\n${NO_GL}`); process.exit(1); }
const canvas = { width: RW, height: RH, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: 'high-performance' });
renderer.setSize(RW, RH, false);

const tb = Date.now();
const stage = await createStage(mod, { renderer, width: W, height: H, headless: true, overrides });
if (clear) { renderer.setClearColor(0, 0); stage.scene.background = null; for (const o of [stage.set.root.children.filter((c) => c.isMesh), stage.live?.bleeds ?? []].flat()) o.visible = false; }
const buildSeconds = (Date.now() - tb) / 1000;
if (opt('grain', null) != null) stage.lens?.set({ grain: Number(opt('grain')) });
const fps = stage.meta.fps;
const seconds = Number(opt('seconds', stage.meta.seconds));

function grab() {
  const px = new Uint8Array(RW * RH * 4);
  gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const png = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      const o = ((RH - 1 - (y * ss + j)) * RW + (x * ss + i)) * 4;
      r += px[o]; g += px[o + 1]; b += px[o + 2]; a += px[o + 3];
    }
    // See-through pixels are averaged with their colour weighed by how solid they are, or the edges come out dark.
    const n = clear ? a / 255 || 1 : ss * ss, o = (y * W + x) * 4;
    png.data[o] = r / n; png.data[o + 1] = g / n; png.data[o + 2] = b / n; png.data[o + 3] = clear ? a / (ss * ss) : 255;
  }
  return png;
}
function shoot(t) { stage.shoot(t); return grab(); }
// The box x, y, w, h (pixels of the delivered W x H image) straight from the supersampled render: ss times larger,
// with detail drawn at that size.
function grabBox(x, y, w, h) {
  const px = new Uint8Array(RW * RH * 4);
  gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const X = Math.round(x * ss), Y = Math.round(y * ss), BW = Math.round(w * ss), BH = Math.round(h * ss);
  const png = new PNG({ width: BW, height: BH });
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
    const o = ((RH - 1 - (Y + j)) * RW + X + i) * 4, d = (j * BW + i) * 4;
    png.data[d] = px[o]; png.data[d + 1] = px[o + 1]; png.data[d + 2] = px[o + 2]; png.data[d + 3] = 255;
  }
  return png;
}

const t0 = Date.now();
if (exporting) {
  const { toGLB, toOBJ } = await import('../assets/lib/clayexport.js');
  const at = opt('at', null) == null ? null : Number(opt('at'));
  const scale = Number(opt('scale', 1)), withSet = opt('set', false) !== false;
  const name = path.basename(out);
  if (opt('glb', false) !== false) {
    const buf = await toGLB(stage.scene, { stage, at, set: withSet, scale, name });
    fs.writeFileSync(`${out}.glb`, Buffer.from(buf));
    const moving = at == null && /"animations"/.test(Buffer.from(buf).subarray(20, 20 + Buffer.from(buf).readUInt32LE(12)).toString());
    console.log(`glb ${out}.glb (${(buf.byteLength / 1e6).toFixed(1)} MB, ${moving ? `${stage.meta.seconds} s of motion at ${fps} fps` : `posed at ${at ?? stage.meta.still ?? 0} s`}) in ${((Date.now() - tb) / 1000).toFixed(1)} s`);
  }
  if (opt('obj', false) !== false) {
    stage.pose(at ?? stage.meta.still ?? 0);
    const { obj, mtl } = toOBJ(stage.scene, { set: withSet, scale, name });
    fs.writeFileSync(`${out}.obj`, obj); fs.writeFileSync(`${out}.mtl`, mtl);
    console.log(`obj ${out}.obj + ${name}.mtl (${(obj.length / 1e6).toFixed(1)} MB, posed at ${at ?? stage.meta.still ?? 0} s)`);
  }
  process.exit(0);
}
const still = opt('still', null);
if (opt('stats', false)) {
  // What a browser will have to carry: sculpt time (this machine), draw calls and triangles in view at t = 1.
  stage.shoot(Math.min(1, seconds)); let draws = 0, tris = 0;
  stage.scene.traverse((o) => { if (o.isMesh && o.visible && o.parent?.visible !== false) { draws++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  console.log(`build ${buildSeconds.toFixed(1)} s, ${draws} meshes, ${(tris / 1e6).toFixed(2)} M triangles`);
  // Where that goes. Clones share one geometry: sculpted once, drawn as many times as there are copies.
  const byGeo = new Map();
  stage.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry, e = byGeo.get(g) || { copies: 0, mesh: o, cost: sculptCost(g), near: Infinity };
    e.copies++; byGeo.set(g, e);
    // How close the nearest copy comes to the lens, for the size of one sculpting cell on screen.
    if (!g.boundingSphere) g.computeBoundingSphere();
    const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), sc = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
    e.near = Math.min(e.near, Math.max(0.05, c.distanceTo(stage.camera.position) - g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z)));
    e.scale = Math.max(e.scale || 0, sc.x, sc.y, sc.z);
  });
  const rows = [...byGeo.values()].map((e) => {
    const g = e.mesh.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3;
    const c = e.mesh.material?.color, p = new THREE.Vector3(); e.mesh.getWorldPosition(p);
    let name = e.mesh.name; for (let o = e.mesh.parent; !name && o && o !== stage.scene; o = o.parent) name = o.name;
    // One cell on screen in pixels: cells under about half a pixel are triangles nobody can see.
    const px = e.cost?.cell && stage.camera.isPerspectiveCamera
      ? (e.cost.cell * e.scale * H) / (2 * e.near * Math.tan(THREE.MathUtils.degToRad(stage.camera.fov) / 2)) : null;
    return { ms: e.cost?.ms ?? 0, tris: t * e.copies, copies: e.copies, cell: e.cost?.cell, px,
      what: `${name ? name + ' ' : ''}${c ? '#' + c.getHexString() : ''} at ${p.toArray().map((v) => v.toFixed(2)).join(', ')}` };
  });
  const list = (title, key, fmt) => {
    const top = rows.filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 6);
    if (!top.length) return;
    console.log(title);
    for (const r of top) console.log(`  ${fmt(r).padEnd(10)} ${r.what}${r.copies > 1 ? ` (x${r.copies})` : ''}${r.cell ? `, cell ${r.cell.toFixed(3)}` : ""}${r.px ? ` (${r.px.toFixed(1)} px)` : ""}`);
  };
  list('slowest to sculpt:', 'ms', (r) => `${(r.ms / 1000).toFixed(2)} s`);
  list('most triangles drawn:', 'tris', (r) => `${(r.tris / 1e3).toFixed(0)} k tris`);
  // Pieces sculpted much finer than the screen can show, with the detail that would look the same.
  const fine = rows.filter((r) => r.px != null && r.px < 0.5 && r.tris > 20e3).sort((a, b) => b.tris - a.tris).slice(0, 6);
  if (fine.length) {
    console.log(`finer than the screen (one cell on screen at ${W}x${H}, nearest copy):`);
    for (const r of fine) console.log(`  ${(r.px.toFixed(2) + ' px').padEnd(10)} ${r.what}${r.copies > 1 ? ` (x${r.copies})` : ''}: detail ${Math.round(1 / r.cell)} -> ${Math.max(20, Math.round(r.px / 0.75 / r.cell))} looks the same, about ${Math.round(100 * (1 - (r.px / 0.75) ** 2))}% fewer triangles`);
  }
  const warn = [];
  if (buildSeconds > 6) warn.push('sculpting takes long: lower detail on big flat pieces, reuse geometry for repeats');
  if (tris > 2e6) warn.push(fine.length ? 'heavy for phones: start with the pieces finer than the screen, above' : 'heavy for phones: lower detail on large pieces, clone repeated pieces');
  if (draws > 400) warn.push('many draw calls: merge small static pieces or clone fewer');
  for (const w of warn) console.log('  ! ' + w);
  process.exit(0);
}
if (opt('loopcheck', false)) {
  // Mean change per pixel between two frames, 0..255. A loop closes when its wrap (last frame -> first) is a
  // step like any other; a pose or a puff that does not go round cleanly shows as a wrap far bigger than a step.
  const n = Math.round(seconds * fps);
  if (!stage.meta.loop || n < 4) { console.log('not a loop (meta.loop is false, or under 4 frames): nothing to check'); process.exit(0); }
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.data.length; i += 4) d += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]); return d / (a.data.length / 4) / 3; };
  // Hold the boil and the film grain still, so the numbers measure the poses, not the shimmer every frame has.
  const { boil } = await import('../assets/lib/claykit.js');
  stage.lens?.set({ grain: 0 });
  const shoot = (t) => { stage.pose(t); boil(0); stage.redraw(); return grab(); };
  const steps = [];
  for (let k = 0; k < 6; k++) { const f = Math.floor((k + 0.5) * (n - 1) / 6); steps.push(diff(shoot(f / fps), shoot((f + 1) / fps))); }
  steps.sort((a, b) => a - b);
  const step = (steps[2] + steps[3]) / 2, wrap = diff(shoot((n - 1) / fps), shoot(0));
  const ratio = wrap / Math.max(step, 0.05);
  console.log(`wrap ${wrap.toFixed(2)} vs a typical step ${step.toFixed(2)} (mean change per pixel, 0-255): ${ratio.toFixed(1)}x`);
  if (ratio > 2) console.log(`  ! the loop jumps where it wraps: something does not go round a whole number of times in ${seconds} s. Compare --still end with --still 0`);
  else console.log('  loop closes');
  process.exit(ratio > 2 ? 2 : 0);
}
const sheet = opt('sheet', null);
const crop = opt('crop', null);
if (still != null) {
  const t = still === true ? 0 : still === 'end' ? Math.round(seconds * fps - 1) / fps : Number(still);
  if (!Number.isFinite(t)) { console.error(`--still takes seconds or "end", not ${still}`); process.exit(1); }
  if (crop != null) {
    const [x, y, w, h] = String(crop).split(',').map(Number);
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > W || y + h > H) {
      console.error(`--crop takes x,y,w,h inside the ${W}x${H} image, like --crop 600,200,320,180`); process.exit(1);
    }
    stage.shoot(t);
    const file = `${out}-crop.png`;
    fs.writeFileSync(file, PNG.sync.write(grabBox(x, y, w, h)));
    console.log(`crop ${file} (${w}x${h} at ${x},${y}, drawn ${ss}x: ${Math.round(w * ss)}x${Math.round(h * ss)}) at ${t.toFixed(3)} s`);
  } else {
    const file = `${out}.png`;
    fs.writeFileSync(file, PNG.sync.write(shoot(t)));
    console.log(`still ${file} (${W}x${H}) at ${t.toFixed(3)} s in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
} else if (sheet != null) {
  const n = Number(sheet === true ? 6 : sheet), cols = Math.min(n, 3), rows = Math.ceil(n / cols);
  const tw = Math.floor(W / cols), th = Math.floor(H / cols);
  const big = new PNG({ width: tw * cols, height: th * rows });
  for (let i = 0; i < n; i++) {
    const p = shoot((seconds * i) / n);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const s = (Math.floor(y * H / th) * W + Math.floor(x * W / tw)) * 4;
      const d = (((Math.floor(i / cols) * th) + y) * big.width + (i % cols) * tw + x) * 4;
      for (let c = 0; c < 4; c++) big.data[d + c] = p.data[s + c];
    }
  }
  fs.writeFileSync(`${out}-sheet.png`, PNG.sync.write(big));
  console.log(`sheet ${out}-sheet.png (${n} poses over ${seconds} s)`);
} else {
  const dir = `${out}-frames`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i++) {
    fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.png`), PNG.sync.write(shoot(i / fps)));
    if (i % 12 === 0) process.stdout.write(`frame ${i + 1}/${frames}\r`);
  }
  console.log(`${frames} frames in ${dir} (${((Date.now() - t0) / 1000).toFixed(1)} s)          `);
  const input = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.png')];
  const want = (k) => opt(k, false) !== false;
  // GIF and WebP are for READMEs and posts, so they are scaled down (--width, 640 by default). WebP keeps the
  // soft clay gradients that a 256-colour GIF bands, at a fraction of the size: prefer it where it is shown.
  const small = Number(opt('width', opt('gif-width', Math.min(W, 640))));
  if (want('mp4') || !(clear || want('gif') || want('webp'))) {
    execFileSync('ffmpeg', [...input, '-vf', 'fps=24', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-movflags', '+faststart', `${out}.mp4`]);
    console.log(`mp4 ${out}.mp4`);
  }
  if (want('webp') || clear) {
    try {
      const scale = `scale=${small}:-2:flags=lanczos`;
      execFileSync('ffmpeg', [...input, ...(clear ? ['-vf', small === W ? 'null' : `premultiply=inplace=1,${scale},unpremultiply=inplace=1`, '-pix_fmt', 'bgra'] : ['-vf', scale]), '-c:v', 'libwebp_anim', '-quality', '75', '-loop', '0', `${out}.webp`]);
      console.log(`webp ${out}.webp`);
    } catch (e) { console.error(`webp failed (does this ffmpeg have libwebp?): ${e.message.split('\n')[0]}`); process.exitCode = 1; }
  }
  if (want('gif')) {
    execFileSync('ffmpeg', [...input, '-vf', `scale=${small}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=192:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a`, '-loop', '0', `${out}.gif`]);
    console.log(`gif ${out}.gif`);
  }
}
