// clayexport.js: take a clay scene out of three.js, into Blender, a game engine, an AR viewer or a slicer.
//
//   const glb = await toGLB(stage.scene, { stage });            // ArrayBuffer: the models, the shot, and the loop
//   const { obj, mtl } = toOBJ(stage.scene);                    // text: one posed frame, colours baked in
//
// What comes along: every sculpted piece with its lumps, dents and baked shadow (vertex colours), its colour and
// how matte or waxy it is (glTF PBR, with sheen and clearcoat), the camera the scene is framed with, and the
// scene's motion as stop-motion keyframes (STEP interpolation, so it plays on twos in any glTF viewer).
// What stays behind: the parts drawn by the clay shader (finger marks, prints and the boil), the lens and the
// set, unless you ask for the set. Motion is sampled from the scene's own update(), so anything it moves by
// position, rotation, scale or visibility exports; a scene that rebuilds geometry each frame exports one pose.
//
// Works in the browser and in Node (scripts/render.mjs --glb, --obj). Pinned to three 0.162.0 like the kit.

import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// The exporter packs its binary through FileReader, which Node does not have. A minimal one for Blobs.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); }); }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((b) => {
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(b).toString('base64')}`;
        this.onloadend?.();
      });
    }
  };
}

// The objects that make up the scene itself: everything but the set (backdrop and lights) unless set is true.
// Returns the top-level objects to export and every node under them.
function gather(scene, { set = false } = {}) {
  const roots = [], nodes = [];
  const skip = (o) => o.isLight || o.isCamera || (!set && o.name === 'claySet');
  for (const o of scene.children) {
    if (skip(o)) continue;
    roots.push(o);
    o.traverse((n) => { if (!n.isLight && !n.isCamera) nodes.push(n); });
  }
  return { roots, nodes };
}

// Sample the scene's motion: pose it at every stop-motion frame and keep a key wherever a node moved, turned,
// scaled, or showed and hid (as scale 0, since glTF has no visibility). Returns a THREE.AnimationClip with
// discrete (STEP) tracks, or null when nothing moves.
//   pose(t)   puts the scene at time t (stage.pose)
export function sampleMotion(nodes, pose, { seconds, fps = 12, loop = true, name = 'loop' } = {}) {
  const frames = Math.max(1, Math.round(seconds * fps));
  const rec = nodes.map(() => ({ p: [], q: [], s: [], v: [] }));
  for (let f = 0; f < frames; f++) {
    pose(f / fps);
    nodes.forEach((n, i) => {
      const r = rec[i];
      r.p.push(...n.position.toArray()); r.q.push(...n.quaternion.toArray()); r.s.push(...n.scale.toArray()); r.v.push(n.visible);
    });
  }
  const times = Array.from({ length: frames }, (_, f) => f / fps);
  // A loop ends where it began: one more key at the end, equal to the first, so the clip lasts the full loop.
  if (loop) times.push(frames / fps);
  const tracks = [];
  const changes = (arr, w) => { for (let f = 1; f < frames; f++) for (let k = 0; k < w; k++) if (Math.abs(arr[f * w + k] - arr[k]) > 1e-6) return true; return false; };
  const close = (arr, w) => (loop ? arr.concat(arr.slice(0, w)) : arr);
  nodes.forEach((n, i) => {
    const r = rec[i], hides = r.v.some((v) => v !== r.v[0]);
    if (changes(r.p, 3)) tracks.push(new THREE.VectorKeyframeTrack(`${n.uuid}.position`, times, close(r.p, 3), THREE.InterpolateDiscrete));
    if (changes(r.q, 4)) tracks.push(new THREE.QuaternionKeyframeTrack(`${n.uuid}.quaternion`, times, close(r.q, 4), THREE.InterpolateDiscrete));
    if (hides || changes(r.s, 3)) {
      const s = r.s.slice();
      r.v.forEach((v, f) => { if (!v) s[f * 3] = s[f * 3 + 1] = s[f * 3 + 2] = 0; });
      tracks.push(new THREE.VectorKeyframeTrack(`${n.uuid}.scale`, times, close(s, 3), THREE.InterpolateDiscrete));
    }
    n.userData.exportShows = r.v.some(Boolean);
  });
  return tracks.length ? new THREE.AnimationClip(name, loop ? frames / fps : (frames - 1) / fps, tracks) : null;
}

// Export the scene as binary glTF (.glb). Returns an ArrayBuffer.
//   stage    a stage from createStage(): exports its camera and samples its motion over the loop
//   at       pose the scene at this time and export it still (no motion), instead of sampling the loop
//   animate  false to skip the motion even with a stage
//   set      true to include the backdrop (lights never come along: glTF lights do not match the set's)
//   scale    world units to metres. The kit's units are about 5 cm on a real set, so 0.05 gives a true-size
//            miniature in an AR viewer; 1 (the default) keeps the numbers as they are in the scene file
//   camera   a camera to include, if not the stage's
export async function toGLB(scene, { stage = null, at = null, animate = true, set = false, scale = 1, camera = stage?.camera ?? null, name = 'clay' } = {}) {
  const { roots, nodes } = gather(scene, { set });
  let clip = null;
  if (stage && at == null && animate) {
    clip = sampleMotion(nodes, stage.pose, { seconds: stage.meta.seconds, fps: stage.meta.fps, loop: stage.meta.loop, name: 'loop' });
  }
  if (stage) stage.pose(at ?? stage.meta.still ?? 0);
  const was = new Map(nodes.map((n) => [n, n.visible]));
  // A piece hidden in the first frame but shown later must still be in the file; its scale keys hide it.
  for (const n of nodes) if (clip && n.userData.exportShows) n.visible = true;
  for (const n of nodes) delete n.userData.exportShows;
  // Lights and cameras inside the pieces stay out of the file.
  const extras = [];
  for (const o of roots) o.traverse((n) => { if ((n.isLight || n.isCamera) && n.visible) { extras.push(n); n.visible = false; } });
  // glTF vertex colours must lie in 0..1. A few pieces brighten themselves with colours above 1: clamp a copy.
  const swapped = [];
  for (const n of nodes) {
    const col = n.isMesh && n.geometry.attributes.color;
    if (!col || swapped.some(([g]) => g === n.geometry)) continue;
    if (col.array.some((x) => x > 1 || x < 0)) {
      const copy = col.clone(); for (let i = 0; i < copy.array.length; i++) copy.array[i] = Math.min(1, Math.max(0, copy.array[i]));
      swapped.push([n.geometry, col]); n.geometry.setAttribute('color', copy);
    }
  }
  // userData is a scene's own working state (a game keeps its whole board there) and the clay's shader
  // settings: none of it means anything to another program, and the exporter would write all of it out.
  const kept = new Map();
  for (const n of nodes) {
    kept.set(n, n.userData); n.userData = {};
    for (const m of [n.material].flat()) {
      if (!m || kept.has(m)) continue;
      kept.set(m, m.userData); m.userData = {};
      if (!m.name && m.color) m.name = 'clay #' + m.color.getHexString();   // something to find it by in Blender
    }
  }
  const top = new THREE.Group(); top.name = name; top.scale.setScalar(scale);
  const order = scene.children.slice();
  for (const o of roots) top.add(o);                 // moved under one root for the export, put back after
  let cam = null;
  if (camera) { cam = camera.clone(); cam.name = 'camera'; top.add(cam); }
  try {
    const out = await new GLTFExporter().parseAsync(top, { binary: true, trs: true, onlyVisible: true, animations: clip ? [clip] : [] });
    return out;
  } finally {
    if (cam) top.remove(cam);
    for (const o of roots) scene.add(o);
    scene.children.splice(0, scene.children.length, ...order);
    for (const [n, v] of was) n.visible = v;
    for (const n of extras) n.visible = true;
    for (const [g, col] of swapped) g.setAttribute('color', col);
    for (const [o, u] of kept) o.userData = u;
  }
}

// Export one posed frame as Wavefront OBJ, with a material file. Returns { obj, mtl } as text. Each piece's
// colour is baked into its vertices together with its baked shadow, so viewers and slicers that read vertex
// colours show it as rendered; the .mtl carries the flat colour for those that do not.
export function toOBJ(scene, { set = false, scale = 1, name = 'clay' } = {}) {
  scene.updateMatrixWorld(true);
  const { roots } = gather(scene, { set });
  const lines = [`# ${name}: exported from claymation (three.js ${THREE.REVISION}). Units: scene units x ${scale}.`, `mtllib ${name}.mtl`];
  const mtl = [`# ${name}: flat colours of the clay pieces`];
  const mats = new Map();
  const v = new THREE.Vector3(), nrm = new THREE.Vector3(), c = new THREE.Color(), nm = new THREE.Matrix3();
  let base = 1, nbase = 1, count = 0;
  const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  for (const root of roots) root.traverse((o) => {
    if (!o.isMesh || !visible(o) || Array.isArray(o.material)) return;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
    if (!pos) return;
    const m = o.material, color = m.color ?? new THREE.Color(1, 1, 1);
    if (!mats.has(m)) {
      const id = `clay_${mats.size}`;
      mats.set(m, id);
      const s = color.clone().convertLinearToSRGB();
      const rough = m.roughness ?? 0.8;
      mtl.push('', `newmtl ${id}`, `Kd ${s.r.toFixed(4)} ${s.g.toFixed(4)} ${s.b.toFixed(4)}`, 'Ka 0 0 0', 'Ks 0.04 0.04 0.04', `Ns ${Math.round((1 - rough) * 200)}`, 'd 1', 'illum 2');
    }
    const mw = o.matrixWorld; nm.getNormalMatrix(mw);
    lines.push(`o ${(o.name || o.parent?.name || 'piece').replace(/\s+/g, '_')}_${count++}`, `usemtl ${mats.get(m)}`);
    const flip = mw.determinant() < 0;      // a mirrored piece (scale.x = -1) turns its faces inside out
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw).multiplyScalar(scale);
      c.copy(color);
      if (col && m.vertexColors) c.multiply(new THREE.Color().fromBufferAttribute(col, i));
      c.convertLinearToSRGB();
      lines.push(`v ${v.x.toFixed(5)} ${v.y.toFixed(5)} ${v.z.toFixed(5)} ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}`);
    }
    if (nor) for (let i = 0; i < nor.count; i++) { nrm.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); lines.push(`vn ${nrm.x.toFixed(4)} ${nrm.y.toFixed(4)} ${nrm.z.toFixed(4)}`); }
    const idx = g.index ? g.index.array : Array.from({ length: pos.count }, (_, i) => i);
    const f = (a) => (nor ? `${a + base}//${a + nbase}` : `${a + base}`);
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const [a, b, d] = flip ? [idx[t], idx[t + 2], idx[t + 1]] : [idx[t], idx[t + 1], idx[t + 2]];
      lines.push(`f ${f(a)} ${f(b)} ${f(d)}`);
    }
    base += pos.count; if (nor) nbase += nor.count;
  });
  return { obj: lines.join('\n') + '\n', mtl: mtl.join('\n') + '\n' };
}
