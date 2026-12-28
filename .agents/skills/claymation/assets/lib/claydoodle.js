// claydoodle.js: a drawing becomes a clay creature.
//
//   const d = kit.doodle([{ points: [[0, 0], [0.4, 1], ...], color: 0xe2542f }]);
//   scene.add(d.group);
//   d.pose({ squash: 0.9, bend: 0.1 });       // any time, on twos like everything else
//
// A stroke is a line somebody drew, as [x, y] points in world units with y up. A stroke that comes back to where it
// started is filled and swells up like a cushion; an open one is rolled as a coil. The first stroke is the body and
// gets eyes. Later strokes are more clay stuck onto it: legs, ears, a tail, a stripe across the belly.
//
// Every mesh keeps its shape at rest and is bent on the processor for each pose. Somebody who
// holds still is not bent again. Shadows, picking and model export all see the bent shape with no shader of their own.

import * as THREE from 'three';
import { sd, op, clay, handmade, sculpt, noise3 } from './claykit.js';
import { STICKERS } from './claystickers.js';

const { min, max, abs, hypot, sqrt, sin, cos, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));

// ---------------------------------------------------------------------------------------------------------------
// 1. The line. A hand shakes and a mouse steps, so even out the spacing and take the jitter off, keeping corners.

export function tidy(points, step) {
  const pts = [points[0]];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    let [ax, ay] = points[i - 1]; const [bx, by] = points[i];
    let l = hypot(bx - ax, by - ay);
    while (l >= left) { const t = left / l; ax += (bx - ax) * t; ay += (by - ay) * t; pts.push([ax, ay]); l -= left; left = step; }
    left -= l;
  }
  pts.push(points.at(-1));
  for (let pass = 0; pass < 5; pass++) for (let i = 1; i < pts.length - 1; i++) {
    pts[i] = [0, 1].map((k) => pts[i][k] * 0.5 + (pts[i - 1][k] + pts[i + 1][k]) * 0.25);
  }
  return pts;
}

const box = (pts) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of pts) { b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x); b[3] = max(b[3], y); } return b; };
const area = (p) => abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;

// People rarely close a shape exactly: a gap up to a third of its size still means "this is a thing", as long as it
// holds some area.
export function isClosed(points) {
  const b = box(points), size = hypot(b[2] - b[0], b[3] - b[1]), [a, z] = [points[0], points.at(-1)];
  const gap = hypot(a[0] - z[0], a[1] - z[1]), w = b[2] - b[0], h = b[3] - b[1];
  if (gap < min(w, h) * 0.8 && area(points) > w * h * 0.56) return true;                        // four fifths of a circle: a child's circle
  return gap < size * 0.34 && area(points) > size * size * 0.06;
}

// ---------------------------------------------------------------------------------------------------------------
// 2. The swelling. A sheet held at the outline and blown up from inside has a height whose square solves
//    laplacian(u) = -4 with u = 0 along the outline: a circle gives exactly a ball, and any other shape gives the
//    cushion it would make, with no ridges down the middle.

function inside(polys, g) {
  const edges = polys.flatMap((p) => p.map((a, i) => [a, p[(i + 1) % p.length]])), out = new Uint8Array(g.nx * g.ny);
  for (let j = 0; j < g.ny; j++) {
    const y = g.y0 + j * g.cell + g.cell * 1e-3, xs = [];
    for (const [a, b] of edges) if ((a[1] > y) !== (b[1] > y)) xs.push([a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]), b[1] > a[1] ? 1 : -1]);
    xs.sort((p, q) => p[0] - q[0]);
    for (let i = 0, n = 0, w = 0; i < g.nx; i++) { const x = g.x0 + i * g.cell; while (n < xs.length && xs[n][0] < x) w += xs[n++][1]; out[i + g.nx * j] = w !== 0 ? 1 : 0; }
  }
  return out;
}

function outlineDistance(polys, g) {
  const d = new Float32Array(g.nx * g.ny).fill(1e9);
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey || 1e-9, reach = 4 * g.cell + sqrt(l);
    const cx = (ax + bx) / 2, cy = (ay + by) / 2;
    for (let j = max(0, Math.floor((cy - reach - g.y0) / g.cell)); j <= min(g.ny - 1, Math.ceil((cy + reach - g.y0) / g.cell)); j++)
      for (let k = max(0, Math.floor((cx - reach - g.x0) / g.cell)); k <= min(g.nx - 1, Math.ceil((cx + reach - g.x0) / g.cell)); k++) {
        const x = g.x0 + k * g.cell - ax, y = g.y0 + j * g.cell - ay, t = clamp((x * ex + y * ey) / l, 0, 1), q = k + g.nx * j;
        d[q] = min(d[q], hypot(x - ex * t, y - ey * t));
      }
  }
  return d;
}

// Polygons (world units) -> { u, at(x, y) }: u is the squared half-thickness, positive inside.
function swell(polys, resolution = 120) {
  const b = box(polys.flat()), size = max(b[2] - b[0], b[3] - b[1]), cell = size / resolution, pad = 11;       // wide enough for u to level out all the way round, or the four sides come out grubby
  const g = { cell, x0: b[0] - pad * cell, y0: b[1] - pad * cell, nx: Math.ceil((b[2] - b[0]) / cell) + pad * 2 + 1, ny: Math.ceil((b[3] - b[1]) / cell) + pad * 2 + 1 };
  const { nx, ny } = g, mask = inside(polys, g), d = outlineDistance(polys, g), u = new Float32Array(nx * ny);
  // a little more clay all along the line, so an ear or a corner ends in a rolled tip and not in a blade
  for (let q = 0; q < d.length; q++) { const s = (mask[q] ? -d[q] : d[q]) - cell * 4; mask[q] = s < 0 ? 1 : 0; d[q] = abs(s); }
  let slope = size * 0.35;                                  // how steeply u falls outside: as steep as just inside
  const outside = () => { for (let q = 0; q < u.length; q++) if (!mask[q]) u[q] = -slope * min(d[q], cell * 5); };
  outside();
  const w = 2 / (1 + PI / (0.6 * max(nx, ny))), h2 = 4 * cell * cell;
  const relax = (rounds) => { for (let r = 0; r < rounds; r++) for (let odd = 0; odd < 2; odd++) for (let j = 1; j < ny - 1; j++) for (let i = 1 + ((j + odd) & 1), q = i + nx * j; i < nx - 1; i += 2, q += 2) if (mask[q]) u[q] += w * ((u[q - 1] + u[q + 1] + u[q - nx] + u[q + nx] + h2) / 4 - u[q]); };
  relax(90);
  let sum = 0, n = 0; for (let q = 0; q < u.length; q++) if (mask[q] && d[q] < cell * 1.5 && d[q] > cell * 0.4) { sum += u[q] / d[q]; n++; }
  if (n) { slope = sum / n; outside(); relax(40); }
  return { ...g, u, slope, bounds: [b[0] - cell * 4, b[1] - cell * 4, b[2] + cell * 4, b[3] + cell * 4], peak: u.reduce((a, v) => max(a, v), 0) };
}

// u and its slope at a point, smooth enough (a quadratic spline over nine cells) that the clay shows no facets.
function sampleSwell(s) {
  const out = [0, 0, 0], { u, nx, ny, cell } = s;
  return (x, y) => {
    let fx = (x - s.x0) / cell, fy = (y - s.y0) / cell; const ox = fx, oy = fy;
    fx = clamp(fx, 1, nx - 2.001); fy = clamp(fy, 1, ny - 2.001);
    const i = Math.round(fx), j = Math.round(fy), a = fx - i, b = fy - j;
    const wx0 = 0.5 * (0.5 - a) ** 2, wx1 = 0.75 - a * a, wx2 = 0.5 * (0.5 + a) ** 2, wy0 = 0.5 * (0.5 - b) ** 2, wy1 = 0.75 - b * b, wy2 = 0.5 * (0.5 + b) ** 2;
    const q = i + nx * j, r0 = q - nx, r2 = q + nx;
    const v0 = wx0 * u[r0 - 1] + wx1 * u[r0] + wx2 * u[r0 + 1], v1 = wx0 * u[q - 1] + wx1 * u[q] + wx2 * u[q + 1], v2 = wx0 * u[r2 - 1] + wx1 * u[r2] + wx2 * u[r2 + 1];
    const dx = (r) => (a - 0.5) * u[r - 1] - 2 * a * u[r] + (a + 0.5) * u[r + 1];
    out[0] = wy0 * v0 + wy1 * v1 + wy2 * v2;
    out[1] = (wy0 * dx(r0) + wy1 * dx(q) + wy2 * dx(r2)) / cell;
    out[2] = ((b - 0.5) * v0 - 2 * b * v1 + (b + 0.5) * v2) / cell;
    const off = hypot(ox - fx, oy - fy) * cell; if (off > 0) out[0] -= s.slope * off;
    return out;
  };
}

// The cushion as a distance function: z squared against u, divided by its slope. depth flattens it front to back.
function cushion(at, depth = 0.85) {
  return (x, y, z) => { const zz = z / depth, [u, ux, uy] = at(x, y); return depth * (zz * zz - u) / (2 * sqrt(zz * zz + (ux * ux + uy * uy) / 4 + 1e-7)); };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Pieces: one stroke, one lump of clay.

const SURFACE = { detail: 1, prints: 0.25, boil: 0, shine: 0.45, tint: 0.7, grip: 0.3, hand: 1 };

// The sculpt is coarse enough to be quick; its edge would show as short straight lines on a sharp screen. Split every
// triangle in four and lift the new points onto the curve their normals describe. Crumbs left in thin tips go too.
function refine(g) {
  const names = ['position', 'normal', 'color'].filter((k) => g.attributes[k]), src = names.map((k) => g.attributes[k].array), old = g.index.array, n = src[0].length / 3;
  const up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < old.length; i += 3) { const a = root(old[i]); up[root(old[i + 1])] = a; up[root(old[i + 2])] = a; }
  const count = new Int32Array(n); for (let i = 0; i < n; i++) count[root(i)]++;
  const most = count.reduce((a, v) => max(a, v), 0), out = src.map((a) => Array.from(a)), idx = [], mids = new Map(), [p, m] = out;
  const mid = (a, b) => {
    const key = a < b ? a * n + b : b * n + a; let k = mids.get(key); if (k !== undefined) return k;
    k = p.length / 3; mids.set(key, k); let da = 0, db = 0; const q = [0, 1, 2].map((c) => (p[a * 3 + c] + p[b * 3 + c]) / 2), v = [0, 1, 2].map((c) => m[a * 3 + c] + m[b * 3 + c]), l = hypot(...v) || 1;
    for (let c = 0; c < 3; c++) { da += (q[c] - p[a * 3 + c]) * m[a * 3 + c]; db += (q[c] - p[b * 3 + c]) * m[b * 3 + c]; }
    p.push(...q.map((x, c) => x - 0.375 * (da * m[a * 3 + c] + db * m[b * 3 + c]))); m.push(...v.map((x) => x / l));
    if (out[2]) for (let c = 0; c < 3; c++) out[2].push((out[2][a * 3 + c] + out[2][b * 3 + c]) / 2);
    return k;
  };
  for (let i = 0; i < old.length; i += 3) {
    const a = old[i], b = old[i + 1], c = old[i + 2]; if (count[root(a)] < most * 0.2) continue;
    const x = mid(a, b), y = mid(b, c), z = mid(c, a); idx.push(a, x, z, x, b, y, z, y, c, x, y, z);
  }
  const fine = new THREE.BufferGeometry(); names.forEach((k, i) => fine.setAttribute(k, new THREE.Float32BufferAttribute(out[i], 3))); fine.setIndex(idx); g.dispose();
  const ends = new Uint32Array(mids.size * 2); for (const [key, k] of mids) { ends[(k - n) * 2] = Math.floor(key / n); ends[(k - n) * 2 + 1] = key % n; }
  fine.split = { from: n, ends };                           // the new points and the two each lies between, for bending
  return fine;
}

function makePiece(shape, bounds, color, { seed, scale, detail }) {
  const span = min(bounds[3] - bounds[0], bounds[4] - bounds[1], bounds[5] - bounds[2]);
  const f = handmade(shape, { seed, size: max(0.1, span * 0.45), amount: span * 0.02, dents: 0, bounds });
  const geometry = refine(sculpt(f, bounds, { detail, ao: 0.9, aoReach: max(0.06, span * 0.3), floor: null, maxSamples: 9e5 }));
  geometry.setAttribute('rest', geometry.attributes.position.clone());
  const mesh = new THREE.Mesh(geometry, clay(color, { ...SURFACE, scale, offset: seed * 1.37, vertexColors: true, rest: true }));
  mesh.material.shadowSide = THREE.FrontSide;               // back faces would leave a rim of light where a foot meets the table
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// The ground a patch lies on. Where the clay under it ends, at a notch or over an edge, the patch carries on level
// instead of falling off a cliff, which would tear it.
function drape(surface, { x0, y0, nx, ny, cell }) {
  let h = new Float32Array(nx * ny), next; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[i + nx * j] = surface(x0 + i * cell, y0 + j * cell);
  const at = (a, i, j) => a[clamp(i, 0, nx - 1) + nx * clamp(j, 0, ny - 1)], floor = surface.peak * 0.35;
  for (let pass = 0; pass < 10; pass++) { next = h.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = i + nx * j, m = (at(h, i - 1, j) + at(h, i + 1, j) + at(h, i, j - 1) + at(h, i, j + 1)) / 4; next[q] = max(pass < 6 ? h[q] : 0, m, floor); } h = next; }
  return Object.assign((x, y) => { const fx = clamp((x - x0) / cell, 0, nx - 1.001), fy = clamp((y - y0) / cell, 0, ny - 1.001), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, q = i + nx * j; return (h[q] * (1 - a) + h[q + 1] * a) * (1 - b) + (h[q + nx] * (1 - a) + h[q + nx + 1] * a) * b; }, { peak: surface.peak });
}

// How deep the body is at (x, y): where things pressed onto its front sit.
const front = (at, depth) => (x, y) => { const u = at(x, y)[0]; return u > 0 ? depth * sqrt(u) : 0; };

// ---------------------------------------------------------------------------------------------------------------
// 4. Finger marks: a dent, or the groove a finger leaves when it is dragged, with the clay it moved in a low lip
//    along the sides. They change the shape at rest, so they stay through every pose.

function markShift(m, x, y, z, out) {
  let best = 1e9, bi = 0;
  for (let i = 0; i < m.path.length; i++) { const [px, py, pz] = m.path[i].p, d = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2; if (d < best) { best = d; bi = i; } }
  const reach = m.r * 2.6; if (best > reach * reach) return false;
  const { p, n } = m.path[bi], dx = x - p[0], dy = y - p[1], dz = z - p[2], h = dx * n[0] + dy * n[1] + dz * n[2];
  const r = hypot(dx - n[0] * h, dy - n[1] * h, dz - n[2] * h) / m.r, side = 1 - THREE.MathUtils.smoothstep(abs(h) / m.r, 1, 2.2);
  const k = m.depth * side * (-Math.exp(-(r ** 3) * 1.6) + 0.3 * Math.exp(-(((r - 1.35) / 0.34) ** 2)));
  out[0] += n[0] * k; out[1] += n[1] * k; out[2] += n[2] * k;
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Eyes: two pellets of white clay with a dark one pressed into each, and a lid of the body's own clay.

function makeEye(r, coat, seed, brow = 0, { ring, dot } = {}) {
  const lump = (geo, amount) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + amount * noise3(p.getX(i) / r * 1.3, p.getY(i) / r * 1.3, p.getZ(i) / r * 1.3, seed); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } geo.computeVertexNormals(); return geo; };
  const white = new THREE.Mesh(lump(new THREE.SphereGeometry(r, 28, 20), 0.05), clay(ring === undefined || isPlain(ring) || ring === coat ? 0xf6f0e2 : ring, { detail: 0.5, prints: 0, boil: 0, shine: 0.7, scale: 1 / r }));
  const pupil = new THREE.Mesh(lump(new THREE.SphereGeometry(r * 0.5, 22, 16), 0.04), new THREE.MeshPhysicalMaterial({ color: dot === undefined || dot === ring || isPlain(dot) ? 0x17120f : dot, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25 }));
  const lid = new THREE.Mesh(lump(new THREE.SphereGeometry(r * 1.06, 28, 14, 0, PI * 2, 0, PI / 2), 0.03), clay(coat, { ...SURFACE, detail: 0.2, prints: 0, scale: 1 / r, side: THREE.DoubleSide }));
  const g = new THREE.Group(), cap = new THREE.Group(); white.scale.z = 0.8; cap.scale.z = 0.84; cap.add(lid); g.add(white, pupil, cap);
  let hair = null;
  if (brow) {                                              // a short roll of dark clay laid along the top of the eye
    const w = r * 0.95, k = r * 0.17; hair = makePiece(sd.coil([-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((u) => [u * w, (1 - u * u) * r * 0.16, (1 - u * u) * r * 0.1]), k, k * 0.75), [-w - k * 1.6, -k * 1.6, -k * 1.6, w + k * 1.6, r * 0.16 + k * 1.6, r * 0.1 + k * 1.6], isDark(coat) ? 0xe2cda4 : 0x2e2b30, { seed, scale: 1 / r, detail: 3.4 / k });
    g.add(hair);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { group: g, white, pupil, lid, hair, side: Math.sign(brow), r };
}

const isDark = (c) => { const { r, g, b } = new THREE.Color(c); return r + g + b < 0.12; };
// Black, white, grey or bone: what eyes are drawn in, whatever the clay under them.
const isPlain = (c) => { const n = new THREE.Color(c).getHex(), v = [n >> 16, (n >> 8) & 255, n & 255]; return isDark(c) || max(...v) - min(...v) < 75; };

// look is [x, y] in -1..1; shut goes from 0 (wide open) to 1 (closed).
function poseEye(e, look, shut, mouth) {
  const a = clamp(look[0], -1, 1) * 0.62, b = clamp(look[1], -1, 1) * 0.55, r = e.r * (1 - 0.14 * clamp(shut, 0, 1));                  // the pupil sinks a little under the lid, or it pokes through
  e.pupil.position.set(sin(a) * cos(b) * r * 0.74, sin(b) * r * 0.74, cos(a) * cos(b) * r * 0.62);
  e.pupil.rotation.set(-b, a, 0, 'YXZ'); e.pupil.scale.set(1, 1, 0.5);
  e.lid.rotation.x = -0.55 + shut * 1.95; e.lid.visible = shut > 0.02; e.pupil.visible = shut < 0.8;
  if (e.hair) { const up = mouth === 'oh' ? 0.3 : mouth === 'frown' ? -0.12 : 0; e.hair.position.set(0, e.r * (1.12 + up - 0.16 * shut), e.r * 0.42); e.hair.rotation.z = e.side * (mouth === 'frown' ? 0.42 : mouth === 'oh' ? 0.12 : -0.06); }
}

const MOUTHS = {
  // a mouth wide open: along the top, back round the bottom, and once through the middle to fill it
  laugh: (u) => { const t = (u + 1) * 1.5; return t < 1 ? [t * 1.5 - 0.75, 0.1] : t < 2 ? [0.75 * cos((t - 1) * PI), 0.1 - 0.52 * sin((t - 1) * PI)] : [(t - 2) * 0.9 - 0.5, -0.12]; },
  smile: (u) => [u, 0.34 * u * u - 0.12], little: (u) => [u * 0.5, 0.24 * u * u - 0.05], smirk: (u) => [u * 0.8 + 0.12, 0.2 * u * u + 0.2 * u - 0.1], wavy: (u) => [u * 0.8, 0.09 * sin(u * 6)], grin: (u) => [u * 1.12, 0.5 * u * u - 0.22], flat: (u) => [u * 0.7, 0.05 * u], frown: (u) => [u * 0.8, -0.3 * u * u + 0.1], oh: (u) => [0.3 * cos((u + 1) * PI), 0.36 * sin((u + 1) * PI) - 0.1],
};

// A head on a neck: a lump high up, joined to the rest by something clearly thinner than itself.
function headOf(s) {
  const { u, nx, ny } = s, [, y0, , y1] = s.bounds;
  for (let j = ny - 4; s.y0 + j * s.cell > y0 + (y1 - y0) * 0.55; j -= 2) for (let i = 3; i < nx - 3; i += 2) {
    const q = i + nx * j, h = u[q]; if (h < s.peak * 0.05 || h >= s.peak * 0.8) continue;
    let top = true; for (let b = -3; b <= 3 && top; b++) for (let a = -3; a <= 3; a++) if (u[q + a + nx * b] > h) { top = false; break; }
    if (!top) continue;
    const seen = new Set([q]), todo = [q]; let apart = true;                // spread over clay at least half as deep: is anything deeper within reach?
    while (todo.length && apart) { const p = todo.pop(); for (const n of [p - 1, p + 1, p - nx, p + nx]) if (u[n] > h * 0.55 && !seen.has(n)) { if (u[n] > h * 1.02) { apart = false; break; } seen.add(n); todo.push(n); } }
    if (apart) return { x: s.x0 + i * s.cell, y: s.y0 + j * s.cell + sqrt(h) * 0.12, r: sqrt(h) };
  }
  return null;
}

// Something long seen from the side, a fish or a whale, narrows before its tail. Its face belongs at the other end:
// this is how far along, or null for a shape that does not say which end is which.
function noseOf(s) {
  const [x0, y0, x1, y1] = s.bounds; if (x1 - x0 < 1.3 * (y1 - y0)) return null;
  const thick = Array.from({ length: s.nx }, (_, i) => { let m = 0; for (let j = 0; j < s.ny; j++) m = max(m, s.u[i + s.nx * j]); return sqrt(m); }), most = thick.indexOf(max(...thick));
  const tail = (dir) => { let low = thick[most]; for (let i = most; i >= 0 && i < s.nx; i += dir) { if (thick[i] > low * 1.12 + 0.01) return true; if (thick[i] > 0) low = min(low, thick[i]); } return false; };
  const [l, r] = [tail(-1), tail(1)]; if (l === r) return null;
  const dir = l ? 1 : -1; let i = most; while (thick[i + dir] > thick[most] * 0.66) i += dir;
  return s.x0 + i * s.cell;
}

// A heart, a star, a house: the same on both sides, near enough. Its face belongs in the middle, not on the thicker lobe.
function isEven(s) {
  const mid = (s.bounds[0] + s.bounds[2]) / 2; let same = 0, all = 0;
  for (let j = 1; j < s.ny; j += 2) for (let i = 0; i < s.nx; i += 2) { if (s.u[i + s.nx * j] <= 0) continue; const k = Math.round(2 * (mid - s.x0) / s.cell - i); all++; if (k >= 0 && k < s.nx && s.u[k + s.nx * j] > 0) same++; }
  return same > all * 0.9;
}

// Where a face goes: on the head if there is one, else high up where the clay is thick enough to hold two eyes.
function facePlace(s, taken = () => false) {
  let best = null; const [x0, y0, x1, y1] = s.bounds, rBody = sqrt(s.peak), nose = noseOf(s), even = isEven(s), centre = even ? 4 : 0.22;
  const head = headOf(s); if (head && !taken(head) && !(even && abs(head.x - (x0 + x1) / 2) > (x1 - x0) * 0.12)) return head;
  for (let j = 2; j < s.ny - 2; j += 2) for (let i = 2; i < s.nx - 2; i += 2) {
    const u = s.u[i + s.nx * j]; if (u <= 0) continue;
    const x = s.x0 + i * s.cell, y = s.y0 + j * s.cell, reach = Math.round(sqrt(u) * 0.5 / s.cell);
    const r = sqrt(max(0, min(u, 1.6 * s.u[clamp(i - reach, 0, s.nx - 1) + s.nx * j], 1.6 * s.u[clamp(i + reach, 0, s.nx - 1) + s.nx * j])));   // room for an eye on each side
    const score = min(r, rBody * 0.8) / rBody + 1.35 * (y - y0) / (y1 - y0) - centre * abs(x - (x0 + x1) / 2) / (x1 - x0) - (nose === null ? 0 : 1.6 * abs(x - nose) / (x1 - x0));
    if ((!best || score > best.score) && !taken({ x, y, r })) best = { x, y, r, score };
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------------------
// 6. Ready-made pieces (claystickers.js), sculpted flat on their own before they are laid on anybody.

function sculptParts(name, seed) {
  return (STICKERS[name].parts?.() ?? []).map((p, i) => {
    let { f, box: b, line: edge, depth = 0.6, z = 0 } = p;
    if (edge) { const s = swell([edge], 64), f0 = cushion(sampleSwell(s), depth), k = s.cell * 3, t = depth * sqrt(s.peak); f = z ? op.move(f0, 0, 0, z) : f0; b = [s.bounds[0] - k, s.bounds[1] - k, z - t - k, s.bounds[2] + k, s.bounds[3] + k, z + t + k]; }
    const mesh = makePiece(f, b, 0xffffff, { seed: seed + i * 5, scale: 3.4, detail: clamp(6 / min(b[3] - b[0], b[4] - b[1], b[5] - b[2]), edge ? 56 : 34, edge ? 60 : 52) }), g = mesh.geometry; mesh.material.dispose();
    return { g, color: p.color, tone: p.tone, gloss: p.gloss, pos: g.attributes.position.array, nrm: g.attributes.normal.array };
  });
}

function partMesh(part, main, offset = 0) {
  const g = part.g.clone(), color = new THREE.Color(part.color ?? main).multiplyScalar(part.tone ?? 1); g.split = part.g.split;
  const mat = part.gloss ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, vertexColors: true }) : clay(color, { ...SURFACE, scale: 3.4, detail: 0.7, offset, vertexColors: true, rest: true });
  mat.shadowSide = THREE.FrontSide; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

// A piece by itself, one unit wide, for a picture of it or a set of your own. d.stick() puts one on a creature.
export function sticker(name, { color = STICKERS[name].color, seed = 1 } = {}) {
  const { how, at } = STICKERS[name], g = new THREE.Group();
  if (how === 'eyes') { for (const [x, y, r] of at) { const e = makeEye(r, 0xffffff, seed + x, 0, { dot: color }); poseEye(e, [0, 0], 0); e.group.position.set(x, y, 0); g.add(e.group); } return g; }
  const parts = sculptParts(name, seed);
  for (const side of how === 'pair' ? [-1, 1] : [1]) {
    const one = new THREE.Group(); parts.forEach((p, i) => { const m = partMesh(p, color, seed + i * 2.1); if (side < 0) m.material.side = m.material.shadowSide = THREE.DoubleSide; one.add(m); });
    if (how === 'pair') { one.scale.x = side; one.position.x = side * (name === 'shoes' ? 0.62 : 0.45); } g.add(one);
  }
  for (const p of parts) p.g.dispose(); return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 7. The creature.

export const REST = { squash: 1, bend: 0, twist: 0, lean: 0, turn: 0, x: 0, y: 0, sway: 0, swell: 1, eyes: 1, look: [0, 0], shut: 0, mouth: 'smile', step: 0, lift: 0, ripple: 0, phase: 0 };

export function doodle(strokes = [], { seed = 1, line = 0.055, eyes = true } = {}) {
  const group = new THREE.Group(), hull = new THREE.Group(); group.add(hull);
  const d = { group, hull, pieces: [], eyes: [], mouths: {}, marks: [], pulls: [], stuck: [], done: [], origin: null, foot: 0, height: 1, width: 1, seed, coat: 0xd9472f };
  let body = null;

  const refit = () => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of d.pieces) { const b = p.mesh.geometry.boundingBox; x0 = min(x0, b.min.x); x1 = max(x1, b.max.x); y0 = min(y0, b.min.y); y1 = max(y1, b.max.y); }
    const floor = y0, tall = y1 - y0;                        // of the clay itself: shoes are no legs, and a hat makes nobody's legs longer
    for (const s of d.stuck) for (const { mesh } of s.lumps) { const b = mesh.userData.box; x0 = min(x0, b[0]); y0 = min(y0, b[1]); x1 = max(x1, b[2]); y1 = max(y1, b[3]); }
    d.foot = y0; d.height = y1 - y0; d.width = x1 - x0; d.left = x0; d.right = x1;
    for (const p of d.pieces) p.trunk = p === d.head || d.pieces.some((q) => q.over === p);   // a spine that carries arms and legs stays put, or they would come off
    for (const p of d.pieces) p.leg = p.attach && p.reach && p.low < floor + tall * 0.06;
    // Legs step in turn, from left to right.
    d.legs = [...d.pieces, ...d.pulls].filter((p) => p.leg && p.attach && p !== body && !p.trunk).sort((a, b) => a.attach[0] - b.attach[0]); d.legs.forEach((p, i) => { p.turn = i % 2 ? 1 : -1; });
    d.arms = [...d.pieces.filter((p) => p.attach && p.path && !p.trunk && !p.leg), ...d.pulls.filter((p) => !p.leg)].length;
  };

  // Take a fresh sculpt into use: keep the resting shape, put the marks back, let go of the old one.
  const install = (piece, mesh) => {
    if (piece.mesh) { hull.remove(piece.mesh); piece.mesh.geometry.dispose(); piece.mesh.material.dispose(); }
    const g = mesh.geometry; g.computeBoundingBox();
    Object.assign(piece, { mesh, base: g.attributes.position.array.slice(), baseN: g.attributes.normal.array.slice(), low: g.boundingBox.min.y });
    mesh.userData.piece = piece; hull.add(mesh); if (piece === body) loosen(); remark(piece);
  };

  // Which of the body's points belong to a limb that was pulled out of it, and how far along, so it can wave.
  const loosen = () => {
    body.swing = body.stride = null; if (!d.pulls.length) return;
    const n = body.base.length / 3; body.swing = new Float32Array(n); const tread = body.stride = new Float32Array(n), from = body.from = new Uint8Array(n);
    d.pulls.forEach((p, k) => {
      const out = max(0, p.path.findIndex(([x, y]) => !(body.surface?.(x, y) > 0)) - 1), a = p.attach = p.path[out], reach = p.reach = max(0.05, ...p.path.slice(out).map((q) => hypot(q[0] - a[0], q[1] - a[1])));
      p.leg = p.path.at(-1)[1] < body.bounds[1];               // legs hold still while the arms wave, and the other way round
      const w = p.leg ? tread : body.swing;
      const line = p.path.slice(out), run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      // An arm that runs down along the body is stuck to it, and waving it would tear a sheet of clay out of its side.
      const free = ([x, y], i) => min(...body.trace.map(([u, v]) => hypot(u - x, v - y))) >= min(p.r * 1.7, run[i] * 0.45); if (!p.leg && !line.every(free)) return;
      const whole = max(run.at(-1), 0.05), ease = THREE.MathUtils.smoothstep;
      for (let i = 0; i < n; i++) {                        // every edge of the weight fades, or the clay would tear along it
        const x = body.base[i * 3], y = body.base[i * 3 + 1]; let near = Infinity, along = 0;
        for (let j = 1; j < line.length; j++) {
          const [ux, uy] = line[j - 1], vx = line[j][0] - ux, vy = line[j][1] - uy, t = clamp(((x - ux) * vx + (y - uy) * vy) / (vx * vx + vy * vy || 1), 0, 1), q = hypot(x - ux - vx * t, y - uy - vy * t);
          if (q < near) { near = q; along = run[j - 1] + (run[j] - run[j - 1]) * t; }
        }
        const v = ease(along / whole, 0, 0.8) * (1 - ease(near / p.r, 1.7, 3)) * (1 - ease(body.surface?.(x, y) ?? 0, 0, p.r)); if (v > w[i]) { w[i] = v; from[i] = k; }
      }
    });
  };

  // A finger never takes the smile off a face: marks fade out where the mouth is.
  let mouthAt = null, own = null;
  const clear = (x, y, z) => (mouthAt && z > 0 ? THREE.MathUtils.smoothstep(hypot((x - mouthAt[0]) / mouthAt[2], (y - mouthAt[1]) / mouthAt[3]), 0.9, 1.9) : 1);
  const remark = (piece) => {
    if (piece.kind === 'mouth') { piece.shape = piece.base; piece.shapeN = piece.baseN; return; }
    const pos = piece.shape = piece.base.slice(), nrm = piece.shapeN = piece.baseN.slice(), out = [0, 0, 0], hit = [];
    for (const m of d.marks) for (let i = 0; i < pos.length; i += 3) {
      out[0] = out[1] = out[2] = 0;
      if (markShift(m, piece.base[i], piece.base[i + 1], piece.base[i + 2], out)) { const k = clear(piece.base[i], piece.base[i + 1], piece.base[i + 2]); pos[i] += out[0] * k; pos[i + 1] += out[1] * k; pos[i + 2] += out[2] * k; hit.push(i); }
    }
    if (!hit.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(piece.mesh.geometry.index); g.computeVertexNormals();
    const n = g.attributes.normal.array; for (const i of hit) { nrm[i] = n[i]; nrm[i + 1] = n[i + 1]; nrm[i + 2] = n[i + 2]; }
  };

  const build = (piece) => {
    const [x0, y0, z0, x1, y1, z1] = piece.bounds, size = max(x1 - x0, y1 - y0);
    let f = piece.f, b = piece.bounds;
    if (piece === body && d.pulls.length) {                 // limbs pulled out of the body are the same clay: one sculpt
      f = op.blend(0.09 * size, f, ...d.pulls.map((p) => p.f));
      b = d.pulls.reduce((a, p) => a.map((v, i) => (i < 3 ? min(v, p.bounds[i]) : max(v, p.bounds[i]))), b);
    }
    install(piece, makePiece(f, b, piece.color, { seed: d.seed + d.pieces.indexOf(piece), scale: clamp(4.6 / size, 2.6, 4.4), detail: clamp(66 / size, 30, 110) }));
  };

  // What a line is drawn on: the last lump put on that has nearly all of it, so a knob goes on the door and the door on
  // whichever part of the house it was drawn on.
  const host = (pts, most) => d.pieces.findLast((p) => p.surface && pts.filter(([x, y]) => p.surface(x, y) > 0).length >= pts.length * most);

  const cushionPiece = (pts, color) => {
    const s = swell([pts]), at = sampleSwell(s), b = s.bounds, on = host(pts, 0.85), lift = on && drape(on.surface, s);
    const depth = on ? 0.42 : 0.82, z = depth * sqrt(s.peak), pad = s.cell * 3, f0 = cushion(at, depth);
    let f = f0, zTop = z;
    const sunk = (x, y) => { const h = lift(x, y); return h - min(h * 0.03, z * 0.35); };                  // pressed in a little, but a small dot not right out of sight
    if (on) { f = (x, y, zz) => f0(x, y, zz - sunk(x, y)) * 0.8; zTop = z + lift.peak; }
    // Drawn half over something: it is stuck on in front, or it would sink into what it was drawn on.
    const under = on ? null : host(pts, 0.3), fwd = under ? under.surface.peak * 0.75 : 0; if (fwd) { f = (x, y, zz) => f0(x, y, zz - fwd); zTop = z + fwd; }
    const flat = body ? 0 : (b[3] - b[1]) * 0.022;          // the first piece is pressed onto the table, so it stands
    return { kind: 'cushion', under, f, bounds: [b[0] - pad, b[1] + (flat || -pad), on ? 0 : fwd - z - pad, b[2] + pad, b[3] + pad, zTop + pad], color, on, swell: s, depth, surface: Object.assign(on ? (x, y) => (at(x, y)[0] > 0 ? sunk(x, y) + front(at, depth)(x, y) : 0) : fwd ? (x, y) => (at(x, y)[0] > 0 ? fwd + front(at, depth)(x, y) : 0) : front(at, depth), { peak: zTop }) };
  };

  const coilPiece = (pts, color) => {
    const b = box(pts), r = body ? line : line * 1.35;
    const on = host(pts, 1), held = pts.map(([x, y]) => (on ?? body)?.surface?.(x, y) ?? 0);
    let path = pts.map(([x, y], i) => [x, y, on ? held[i] + r * 0.15 : held[i] * 0.75]);
    for (let pass = 0; pass < 3 && !on; pass++) path = path.map((p, i) => [p[0], p[1], (p[2] * 2 + (path[i - 1] ?? p)[2] + (path[i + 1] ?? p)[2]) / 4]);
    const rr = on ? r * 0.62 : r, z = max(...path.map((p) => p[2]));
    return { kind: 'coil', f: sd.coil(path, rr, rr * (body && !on ? 0.82 : 1)), bounds: [b[0] - rr * 1.4, b[1] - rr * (body ? 1.4 : 0.9), min(0, ...path.map((p) => p[2])) - rr * 1.4, b[2] + rr * 1.4, b[3] + rr * 1.4, z + rr * 1.4], color, on, path, r: rr };
  };

  // Where a new line meets what is there already: [the piece, the place along the line]. Hands leave gaps, so a line
  // that ends just short of its neighbour is drawn on until it touches.
  const joint = (pts) => {
    let best = null;
    for (const piece of d.pieces) if (piece.trace) pts.forEach(([x, y], i) => {
      const deep = piece.surface?.(x, y) ?? 0; let gap = deep > 0 ? -deep : Infinity, to = null;
      if (!deep) for (const q of piece.trace) { const g = hypot(q[0] - x, q[1] - y); if (g < gap) { gap = g; to = q; } }
      if (!best || gap < best.gap) best = { piece, i, gap, to };
    });
    if (best && best.gap > line * 0.4 && best.gap < 0.24) {
      if (best.i < 2) { pts.unshift(best.to); best.i = 0; } else if (best.i > pts.length - 3) { pts.push(best.to); best.i = pts.length - 1; }
    }
    return best;
  };
  // It swings from there: one arm, or two if it was drawn straight through.
  const hang = (piece, { piece: over, i } = {}) => {
    if (piece.on || !over) return; piece.over = over; if (!piece.path) return;
    const from = piece.attach = piece.path[i]; piece.both = min(i, piece.path.length - 1 - i) > piece.path.length * 0.2;
    piece.reach = max(...piece.path.map((p) => hypot(p[0] - from[0], p[1] - from[1])));
  };

  // No two people press eyes in the same way: how far apart, how alike, whether there are brows, and the mouth it
  // wears when nothing is happening all come with the seed.
  const pick = (n, k) => abs(Math.floor(sin(seed * 12.9898 + k * 78.233) * 43758.5453)) % n;
  const look = { apart: [1.04, 1.04, 1.32, 1.6][pick(4, 1)], uneven: [0.05, 0.05, 0.12, 0.24][pick(4, 2)] * (pick(2, 6) ? 1 : -1), brows: pick(5, 3) < 2, rest: ['smile', 'laugh', 'little', 'smirk', 'grin', 'little', 'laugh', 'smile'][pick(8, 4)] };

  // What has been drawn on the clay decides about the face. Dots become its eyes, as many as were drawn, where they
  // were drawn, as big and in the same colours; the line under them stays its mouth. Anything else, a door or a button, is left in view.
  // Somebody who drew the body first has the face move to the head when that is drawn: a round thing of its own, up at one end.
  const headPiece = () => { const all = d.pieces.filter((p) => {
    if (p === body || !p.swell || p.on) return false; const [x0, y0, x1, y1] = p.swell.bounds, [a, b, c, e] = body.swell.bounds, w = x1 - x0, h = y1 - y0;
    return (y0 + y1) / 2 > b + (e - b) * 0.62 && w < h * 1.8 && h < w * 1.8 && w * h > (c - a) * (e - b) * 0.12 && w * h < (c - a) * (e - b) * 1.2 && area(p.trace) > w * h * 0.5;       // hair is hollow underneath
  }); return all.length === 1 ? all[0] : undefined; };                                     // two or three alike are ears or petals
  // Hair that was drawn first is the body, but the face goes on what is under it.
  const underHair = () => {
    const solid = (p) => { const [a, b, c, e] = p.swell.bounds; return area(p.trace) / ((c - a) * (e - b)); }; if (!body.swell || solid(body) > 0.5) return undefined;
    return d.pieces.filter((p) => p !== body && p.swell && !p.on && solid(p) > 0.6 && area(p.trace) > area(body.trace) && over(body, p) > 0.15).sort((a, b) => area(b.trace) - area(a.trace))[0];
  };
  const drawnFace = () => {
    const bald = underHair(), other = bald ?? headPiece(), seat = bald ?? body;
    for (const host of [other, body, ...d.pieces.filter((p) => p !== body && p !== other && p.swell && !p.on)]) {
      const f = host && faceOn(host); if (!f) continue;
      // Eyes across the edge of a face and the hair behind it belong to whichever has more of them.
      const hold = (on) => f.hide.filter((p) => p.swell).reduce((n, p) => n + over(p, on), 0), rival = d.pieces.filter((p) => p !== host && p.swell && !p.on && hold(p) > hold(host) * 1.05).map(faceOn).find((g) => g?.eyes.length >= f.eyes.length);
      return rival ?? f;
    }
    // A mouth and no eyes: they go above it. A line or a whole shape, wide and low down, with nothing else like it (those are stripes).
    const [x0, y0, x1, y1] = seat.swell?.bounds ?? [], on = d.pieces.filter((p) => p.on === seat), wide = on.filter((p) => { const b = box(p.trace), w = b[2] - b[0]; return w > (x1 - x0) * 0.2 && w > (b[3] - b[1]) * 1.3; }), b = wide.length === 1 && box(wide[0].trace);
    if (b && b[2] - b[0] < (x1 - x0) * 0.75 && b[3] < y0 + (y1 - y0) * 0.6 && b[1] > y0 + (y1 - y0) * 0.15 && abs(b[0] + b[2] - x0 - x1) < (x1 - x0) * 0.6) return { mouth: mouthOf(wide[0]), taken: on.filter((p) => p !== wide[0]), on: bald };
    return { taken: d.pieces.filter((p) => p.on === seat), on: other };
  };
  const mouthOf = (p) => { const m = box(p.trace); return { piece: p, x: (m[0] + m[2]) / 2, y: (m[1] + m[3]) / 2, w: (m[2] - m[0]) / 2, h: (m[3] - m[1]) / 2 }; };
  const plain = (c) => c === undefined || isDark(c) || new THREE.Color(c).getHSL({}).s < 0.35;
  const over = (p, on) => p.trace.filter(([x, y]) => on.surface?.(x, y) > 0).length / p.trace.length;
  const sitsOn = (p, on) => { for (let q = p.on; q; q = q.on) if (q === on) return true; return false; };
  const faceOn = (on) => {
    const [x0, y0, x1, y1] = on.swell?.bounds ?? on.bounds, size = max(x1 - x0, y1 - y0), put = d.pieces.filter((p) => sitsOn(p, on));
    const dot = (p) => { const [a, b, c, e] = p.swell.bounds, w = c - a, h = e - b; return { p, x: (a + c) / 2, y: (b + e) / 2, r: max(w, h) / 2, round: w < h * 1.7 && h < w * 1.7 }; };
    const round = (ps) => ps.filter((p) => p.swell).map(dot).filter((q) => q.r < size * 0.3 && q.round), dots = round(put);
    // What lies in a ring: a pupil, perhaps with a glint in it. Two things side by side are nostrils or the holes of a button.
    const within = (a) => { const all = dots.filter((c) => c !== a && inside(c, a)).sort((p, q) => q.r - p.r); return all.every((c, i) => !i || inside(c, all[i - 1])) ? all : []; };
    const outer = dots.filter((q) => !dots.some((o) => o !== q && inside(q, o))), high = (q) => q.y > y0 + (y1 - y0) * 0.5;
    const level = (a, b) => abs(a.y - b.y) < max(size * 0.12, (a.r + b.r) * 0.35) && max(a.r, b.r) < 2.2 * min(a.r, b.r) && abs(a.x - b.x) > (a.r + b.r) * 0.7;
    // Big round eyes, the way cartoons have them: two alike, black or white, side by side in the upper part, touching or
    // not. One of them may hang over the edge of the face; two that do are ears.
    const hung = round(d.pieces.filter((p) => p !== on && p.swell && !put.includes(p) && isPlain(p.color) && over(p, on) > 0.3)), many = [...outer, ...hung];
    const alike = (a, b) => (a.p.color === b.p.color || within(a).length > 0) && level(a, b) && max(a.r, b.r) < 1.7 * min(a.r, b.r) && abs(a.x - b.x) < (a.r + b.r) * 2.2;
    const bold = many.filter((a) => outer.includes(a) || over(a.p, on) > 0.6).flatMap((a) => many.filter((b) => b !== a && isPlain(a.p.color) && isPlain(b.p.color) && min(a.r, b.r) > size * 0.07 && min(a.y, b.y) > y0 + (y1 - y0) * 0.42 && alike(a, b) && !many.some((c) => c !== a && c !== b && alike(a, c) && alike(b, c))).map((b) => [a, b])).sort((p, q) => q[0].y + q[1].y - p[0].y - p[1].y)[0];
    let eyesAt = outer.filter((q) => within(q).length);                             // a dot in a ring is an eye, however many there are
    if (bold && !eyesAt.some((q) => !bold.includes(q) && q.y > min(bold[0].y, bold[1].y) - min(bold[0].r, bold[1].r))) eyesAt = bold;       // what is under those two is a muzzle, with a nose or a mouth in it
    if (!eyesAt.length) {
      const small = outer.filter((q) => q.r < size * 0.17), pairs = small.flatMap((a, i) => small.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => level(a, b) && !small.some((c) => c !== a && c !== b && abs(c.y - a.y) < size * 0.1));
      // Black or white dots are eyes wherever they are. Coloured ones may be spots: they are eyes only as a pair high up, with no other dot of their colour about.
      const black = small.filter((q) => plain(q.p.color)), one = black.length === 1 && high(black[0]) ? black[0] : null;
      const pair = pairs.filter(([a, b]) => (plain(a.p.color) && plain(b.p.color)) || (high(a) && high(b) && small.filter((q) => q.p.color === a.p.color).length < 3)).sort((p, q) => q[0].y + q[0].r - p[0].y - p[0].r)[0];
      eyesAt = pair && !(one && one.y > pair[0].y) ? pair : one ? [one] : [];       // one alone, black and high up: seen from the side
    }
    if (!eyesAt.length) return null; eyesAt = [...eyesAt].sort((a, b) => a.x - b.x);
    const low = min(...eyesAt.map((q) => q.y)), mid = eyesAt.reduce((t, q) => t + q.x, 0) / eyesAt.length, hide = eyesAt.flatMap((q) => [q.p, ...within(q).map((c) => c.p), ...d.pieces.filter((p) => sitsOn(p, q.p))]);
    const under = put.filter((p) => !hide.includes(p)).map((p) => mouthOf(p)).filter((m) => m.y + m.h * 0.5 < low && m.w > m.h * 0.7 && abs(m.x - mid) < (eyesAt.length > 1 ? eyesAt.at(-1).x - eyesAt[0].x : size * 0.35)).sort((a, b) => b.w - a.w)[0];
    return { eyes: eyesAt.map((q) => ({ x: q.x, y: q.y, r: q.r, ring: within(q)[0] ? q.p.color : undefined, dot: (within(q).find((c) => c.r < q.r * 0.8) ?? within(q)[0])?.p.color ?? q.p.color })), mouth: under, hide, inWay: put.filter((p) => !hide.includes(p)), on: on === body ? undefined : on };
  };
  const inside = (c, a) => hypot(c.x - a.x, c.y - a.y) + c.r < a.r * 1.1;
  // Eyes and a mouth out of the sticker box are the face: whatever was there, drawn or ours, makes way for them.
  const withStickers = (f) => {
    const all = (test) => d.stuck.filter((s) => test(STICKERS[s.sticker])), pairs = all((s) => s.how === 'eyes'), said = all((s) => s.mouth).at(-1), spot = (s) => { const [mx, my] = s.at; return { x: mx, y: my + s.size * STICKERS[s.sticker].frame[0], w: s.size * 0.5, h: s.size * 0.27 }; };
    const now = { ...f, low: d.stuck.filter((s) => s.sticker === 'nose' || s.sticker === 'moustache').map((s) => ({ x: s.at[0], w: s.size * 0.5, y: s.at[1] - s.size * (s.sticker === 'nose' ? 0.43 : 0.16) })) };
    if (said) { now.said = spot(said); if (f.mouth) now.hide = [...(f.hide ?? []), f.mouth.piece]; now.mouth = undefined; }
    if (pairs.length) {
      now.eyes = pairs.flatMap((s) => STICKERS[s.sticker].at.map(([u, v, q]) => { const c = cos(s.turn), k = sin(s.turn); return { x: s.at[0] + (u * c - v * k) * s.size, y: s.at[1] + (u * k + v * c) * s.size, r: q * s.size, dot: s.color, stuck: d.stuck.indexOf(s) }; }));
      const seat = under(now.eyes[0].x, now.eyes[0].y), root = seat?.on ? d.pieces.find((p) => sitsOn(seat, p) && !p.on) : seat; if (root) now.on = root === body ? undefined : root; now.inWay ??= []; now.taken = [];
    }
    return now;
  };
  let faced = null;
  const reface = () => {
    if (!eyes || !body?.surface) return;
    const now = withStickers(drawnFace()); d.head = now.on; if (d.head) d.head.trunk = true; const key = JSON.stringify([now.eyes, now.mouth && [now.mouth.x, now.mouth.y, now.mouth.w, d.pieces.indexOf(now.mouth.piece)], now.taken?.map((p) => p.bounds), now.inWay?.map((p) => p.bounds), now.on?.bounds, now.said, now.low]); for (const p of d.pieces) p.mesh.visible = !now.hide?.includes(p);
    if (key === faced) return; faced = key;
    for (const e of d.eyes.splice(0)) { hull.remove(e.group); e.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
    for (const m of Object.values(d.mouths)) { hull.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
    d.mouths = {}; d.say = mouthAt = own = null; face(now);
  };

  const face = ({ eyes: drawn, mouth, taken = [], inWay = [], on = body, said, low = [] } = {}) => {
    let x, y, r, put, { apart } = look;
    if (on.surface) {
      const covered = (q) => { const e = clamp(q.r * 0.3, 0.035, 0.17); return taken.some(({ bounds: b }) => b[3] > q.x - e * 2.2 && b[0] < q.x + e * 2.2 && b[4] > q.y - e * 2.5 && b[1] < q.y + e * 1.1); };
      const f = (taken.length && facePlace(on.swell, covered)) || facePlace(on.swell); r = clamp(f.r * 0.3, 0.035, 0.17); x = f.x; y = f.y;
      // both eyes on the clay: measure it at their height, move over if they hang off one side, and shrink if they still would
      const edge = (s, at) => { let q = 0; while (q < r * 9 && on.surface(x + s * q, at) > 0) q += r * 0.12; return q; }, rows = [y - r * 0.4, y, y + r * 0.6], [L, R] = [-1, 1].map((s) => min(...rows.map((at) => edge(s, at)))), need = r * 2.45;
      if (L + R < need * 2) { x += (R - L) / 2; r = max(0.03, r * (L + R) / (need * 2)); } else if (L < need) x += need - L; else if (R < need) x -= need - R;
      const [l, q] = [-1, 1].map((s) => min(...[y - r * 0.4, y, y + r * 0.6].map((at) => edge(s, at)))); apart = clamp(min(l, q) / r - 1.35, 1.04, apart);
      put = (ex, ey) => {
        const e = r * 0.5, h = on.surface;
        if (!(h(ex, ey) > r * 0.4)) {                       // over the edge of the face: as far forward as the clay beside it
          const [a, b, c, q] = on.swell.bounds, tx = (a + c) / 2 - ex, ty = (b + q) / 2 - ey, l = hypot(tx, ty) || 1, k = min(l, r * 0.7) / l; return [[ex, ey, max(h(ex + tx * k, ey + ty * k), h(ex, ey)) + r * 0.12], new THREE.Vector3(-tx / l * 0.15, 0, 1).normalize()];
        }
        const n = new THREE.Vector3(h(ex - e, ey) - h(ex + e, ey), h(ex, ey - e) - h(ex, ey + e), 2 * e); n.z += n.length() * 0.8; return [[ex, ey, h(ex, ey) + r * 0.12], n.normalize()]; };
    } else {                                               // a coil looks out of its higher end, or its peak if it has one
      const a = on.path[0], b = on.path.at(-1), top = on.path.reduce((m, p) => (p[1] > m[1] ? p : m)), peak = top[1] - max(a[1], b[1]) > (on.bounds[4] - on.bounds[1]) * 0.35, end = peak ? top : a[1] >= b[1] ? a : b; r = on.r * 0.85; apart = 1.04; [x, y] = end; y += on.r * 0.5;
      put = (ex, ey) => [[ex, ey, on.r * 0.75], new THREE.Vector3(0, 0, 1)];
    }
    while (apart > 1.04 && on.surface && [-1, 1].some((s) => on.surface(x + s * r * (apart + 0.85), y) <= r * 0.5)) apart = max(1.04, apart - 0.14);   // both on the head
    if (drawn) {
      const gap = min(...drawn.slice(1).map((q, i) => hypot(q.x - drawn[i].x, q.y - drawn[i].y)), Infinity), most = max(...drawn.map((q) => q.r)), full = drawn[0].stuck !== undefined ? most : clamp(max(most, min(r * (drawn.length > 1 ? 0.8 : 1.2), gap * 0.36)), 0.03, gap * 0.52);
      x = drawn.reduce((t, q) => t + q.x, 0) / drawn.length; y = min(...drawn.map((q) => q.y)); r = full;
      drawn.forEach((q, i) => { const e = makeEye(q.stuck === undefined ? full * max(0.55, q.r / most) : q.r, on.color, seed + i, 0, q); e.group.userData.stuck = d.stuck[q.stuck]; [e.p, e.n] = put(q.x, q.y); for (const p of d.pieces) if (p.mesh.visible && !p.on && p.surface) e.p[2] = max(e.p[2], p.surface(q.x, q.y) + r * 0.12); d.eyes.push(e); hull.add(e.group); });
    } else {
      if (mouth) { x = mouth.x; const nose = taken.map((p) => box(p.trace)).filter((b) => b[0] < x + r && b[2] > x - r && b[1] > mouth.y).map((b) => b[3] + r * 0.7); y = min(max(mouth.y + mouth.h + r * 1.5, ...nose), on.swell.bounds[3] - r * 1.2); }      // beside the top of a nose, if there is one
      if (mouth) apart = min(apart, 1.2);
      if (said && y - r * 1.2 < said.y + said.h && y + r * 1.2 > said.y - said.h && abs(said.x - x) < said.w + r * 2) y = min(said.y + said.h + r * 1.15, (on.swell?.bounds ?? [0, 0, 0, Infinity])[3] - r * 1.1);
      for (const s of [-1, 1]) { const e = makeEye(r * (1 - s * look.uneven), on.color, seed + s, look.brows && !mouth ? s : 0); [e.p, e.n] = put(x + s * r * apart, y + (s < 0 ? r * 0.06 : 0)); d.eyes.push(e); hull.add(e.group); }
    }
    if (said) { mouthAt = [said.x, said.y, said.w * 1.1, said.h * 1.2]; own = said; return; }
    if (!on.surface) return;
    if (mouth) x = mouth.x;
    let my = mouth ? mouth.y : y - r * (drawn?.length === 1 ? 1.65 : 2.05); if (!mouth) for (const q of low) if (abs(q.x - x) < q.w + r && q.y < my + r * 0.5 && q.y > my - r * 2) my = q.y - r * 0.5;      // under a nose or a moustache that was stuck on
    const reach = (s) => { let q = 0; while (q < r * 3 && on.surface(x + s * q, my - r * 0.3) > r * 0.4) q += r * 0.1; return q; }, [ml, mr] = [reach(-1), reach(1)];
    const w = min(mouth ? clamp(mouth.w, r * 0.6, r * 1.6) : r * 1.15, (ml + mr) / 2.5); x += ml < w * 1.25 ? w * 1.25 - ml : mr < w * 1.25 ? mr - w * 1.25 : 0;       // all of the mouth on the clay
    const dark = mouth && !mouth.piece.swell ? new THREE.Color(mouth.piece.color) : isDark(on.color) ? new THREE.Color(0xb9a489) : new THREE.Color(on.color).multiplyScalar(0.22);
    if (w < r * 0.4) return;
    // Under eyes that were drawn there may be a door or a beak. A mouth of ours across it would spoil it, so there is none.
    if (!mouth && inWay.some((p) => { const b = box(p.trace); return b[0] < x + w && b[2] > x - w && b[1] < my + r * 0.4 && b[3] > my - r * 0.5; })) return;
    mouthAt = [x, my, mouth ? mouth.w * 1.1 : w * 1.25, mouth ? max(mouth.h, r * 0.85) : r * 0.85]; own = mouth?.piece;
    d.say = (name) => {                                    // a mouth is made the first time it is needed, then kept
      if (d.mouths[name] || own) return;                                                  // the mouth that was drawn is the one it wears
      const at = MOUTHS[name === 'smile' ? look.rest : name], path = Array.from({ length: 25 }, (_, i) => { const [u, v] = at(i / 12 - 1), px = x + u * w, py = my + v * w; return [px, py, on.surface(px, py) + r * 0.02]; });
      const b = box(path), k = r * 0.17, zs = path.map((p) => p[2]);
      const mesh = makePiece(sd.coil(path, k), [b[0] - k * 1.5, b[1] - k * 1.5, min(...zs) - k * 1.5, b[2] + k * 1.5, b[3] + k * 1.5, max(...zs) + k * 1.5], dark, { seed, scale: 1 / r, detail: 3 / k });
      const piece = { kind: 'mouth', name }; install(piece, mesh); d.mouths[name] = piece;
    };
  };

  // ---- ready-made pieces (claystickers.js), pressed on where somebody put them.
  // How far forward the clay is at (x, y), whatever it is part of: drawn pieces, coils and limbs that were pulled out.
  const along = (path, r, x, y) => { let best = 0; for (let i = 0; i < path.length; i++) { const [ax, ay, az = 0] = path[max(i - 1, 0)], [bx, by, bz = 0] = path[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), q = hypot(x - ax - ex * t, y - ay - ey * t) / r; if (q < 1) best = max(best, az + (bz - az) * t + r * sqrt(1 - q * q)); } return best; };
  const depthOf = (p, x, y) => (p.surface ? p.surface(x, y) : p.path ? along(p.path, p.r, x, y) : 0);
  d.top = (x, y) => { let z = 0; for (const p of d.pieces) if (p.mesh.visible) z = max(z, depthOf(p, x, y)); for (const p of d.pulls) z = max(z, along(p.path, p.r, x, y)); return z; };
  const under = (x, y) => { let best = null, z = 0; for (const p of d.pieces) { const h = depthOf(p, x, y); if (h > 0 && h >= z) { z = h; best = p; } } return best ?? (d.pulls.some((p) => along(p.path, p.r, x, y) > 0) ? body : null); };
  // The clay nearest to (x, y), a little way in from its edge, or the same place if it is on the clay.
  d.nearest = (x, y, inset = 0.03) => {
    if (d.top(x, y) > 0) return [x, y]; let best = null, gap = Infinity;
    for (const p of [...d.pieces.filter((q) => q.trace).map((q) => q.trace), ...d.pulls.map((q) => q.path)]) for (const [u, v] of p) { const g = hypot(u - x, v - y); if (g < gap) { gap = g; best = [u, v]; } }
    if (!best) return [x, y]; const [u, v] = best, l = gap || 1; for (const s of [inset, inset / 2, 0]) { const q = [u + (u - x) / l * s, v + (v - y) / l * s]; if (d.top(...q) > 0) return q; } return best;
  };
  const cast = new Map();                                    // what each kind of piece looks like before it is put anywhere, sculpted once for this creature
  const partsOf = (name) => { if (!cast.has(name)) cast.set(name, sculptParts(name, seed)); return cast.get(name); };
  // Where every copy of a piece goes: { x, y, z, side, host, size }. side -1 is its mirror picture.
  const spots = (s) => {
    const { how } = STICKERS[s.sticker], [x, y] = s.at, middle = (p) => (p?.swell && !p.on ? (p.bounds[2] + p.bounds[5]) / 2 : 0);
    if (s.sticker === 'ears') {
      const seat = under(x, y) ?? d.head ?? body, h = seat.on ? body : seat, [a, , c] = h.swell?.bounds ?? h.bounds, walk = (q) => { let u = x; while (u > a && u < c && depthOf(h, u, y) > 0) u += q * 0.01; return u; };
      return [-1, 1].map((q) => ({ x: walk(q) + q * s.size * 0.16, y, z: middle(h), side: q, host: h }));
    }
    if (s.sticker === 'shoes') {
      const low0 = min(...d.pieces.map((p) => p.low)), mid = body.swell ? (body.swell.bounds[0] + body.swell.bounds[2]) / 2 : 0, near = low0 + (max(...d.pieces.map((p) => p.mesh.geometry.boundingBox.max.y)) - low0) * 0.1;
      const ends = [...d.pieces.filter((p) => p.path && !p.on), ...d.pulls].flatMap((l) => [l.path[0], l.path.at(-1)].filter((q) => q[1] - l.r < near).map(([u, v, z = 0]) => ({ x: u + (u < mid ? -1 : 1) * s.size * 0.05, y: v - s.size * 0.02, z, side: u < mid ? -1 : 1, host: d.pulls.includes(l) ? body : l })));
      if (ends.length) return ends;
      const b = body.swell?.bounds ?? body.bounds, [a, low, c, high] = body.swell ? b : [b[0], b[1], b[3], b[4]], feet = []; let run = null;      // whatever of it touches the table is a foot; if that is one broad bottom, it gets two shoes
      const bottom = (u) => { for (let v = low; v < high; v += 0.01) if (depthOf(body, u, v) > 0) return v; return Infinity; };
      for (let u = a; u <= c + 0.01; u += 0.01) { if (bottom(u) < low + (high - low) * 0.09) (run ??= [u, u])[1] = u; else if (run) { feet.push(run); run = null; } } if (run) feet.push(run);
      const wide = c - a, at = feet.length > 1 ? feet.slice(0, 6).map(([p, q]) => (p + q) / 2) : [-1, 1].map((q) => (feet[0] ? (feet[0][0] + feet[0][1]) / 2 : (a + c) / 2) + q * max(s.size * 0.55, wide * 0.2)), k = feet.length > 1 ? min(s.size, 1.2 * min(...at.slice(1).map((v, i) => v - at[i]))) : s.size;
      return at.map((u) => ({ x: u, y: min(bottom(u), low + (high - low) * 0.25) - k * 0.12, z: 0, side: u < (a + c) / 2 ? -1 : 1, host: body, size: k }));
    }
    let host = under(x, y); if (!host && how === 'wear') for (let v = y; !host && v > y - s.size; v -= 0.02) host = under(x, v);
    if (!host) host = under(...d.nearest(x, y)) ?? body; for (let p = host; p.on; p = p.on) host = p.on;
    return [{ x, y, z: middle(host), side: 1, host }];
  };
  const settle = (s) => {
    const def = STICKERS[s.sticker], parts = partsOf(s.sticker), places = def.how === 'eyes' ? [] : spots(s);
    for (const l of s.lumps.splice(places.length * parts.length)) { hull.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); }
    places.forEach((q, n) => {
      const k = q.size ?? s.size, c = cos(s.turn) * k, w = sin(s.turn) * k, mirror = q.side; let ground = null, lift = (def.lift ?? 0) * k, zAt = q.z;
      if (def.how === 'lay') {                              // the clay under it, evened out, so it lies on a bump rather than breaking over it
        const reach = k * 0.75, cell = reach / 8, [mx, my] = [q.x - w * def.frame[0], q.y + c * def.frame[0]]; let peak = 0; for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) peak = max(peak, d.top(mx + i * cell, my + j * cell));
        ground = drape(Object.assign((x, y) => d.top(x, y), { peak: peak || 0.05 }), { x0: mx - reach - cell, y0: my - reach - cell, nx: 19, ny: 19, cell });
        if (def.stiff) { let a = 0, bx = 0, by = 0, xx = 0, m = 0; for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) { const u = i * k * 0.09, v = j * k * 0.06, h = ground(mx + u, my + v); a += h; bx += h * u; by += h * v; xx += u * u; m++; } a /= m; const bend = min(1.6 / k, 6) * 0.12, ty = clamp(by / (m * (k * 0.12) ** 2), -0.5, 0.5), tx = clamp(bx / xx, -0.6, 0.6); ground = (x, y) => a + tx * (x - mx) + ty * (y - my) - bend * (x - mx) ** 2; for (const e of d.eyes) if (hypot(e.p[0] - mx, (e.p[1] - my) * 1.6) < k * 0.5) lift = max(lift, e.p[2] + e.r * (s.sticker === 'shades' ? 0.92 : 0.5) - ground(e.p[0], e.p[1])); }
      } else if (def.how === 'wear') for (const { pos } of parts.slice(0, 1)) for (let i = 0; i < pos.length; i += 9) if (abs(pos[i]) < 0.22 && pos[i + 2] > 0.05 && pos[i + 1] < 0.12) {      // worn low it goes over the forehead, and not into it
        const x = q.x + pos[i] * c - pos[i + 1] * w, y = q.y + pos[i] * w + pos[i + 1] * c, h = d.top(x, y); if (h > 0) zAt = max(zAt, h + k * 0.02 - pos[i + 2] * k);
      }
      const near = q.host === body && d.pulls.length ? nearestPoint(q.x, q.y) : -1;
      parts.forEach((part, m) => {
        const at = n * parts.length + m; let l = s.lumps[at];
        if (!l) {
          const mesh = partMesh(part, s.color ?? def.color, seed * 1.37 + m * 2.1); mesh.userData.stuck = s; hull.add(mesh); l = s.lumps[at] = { kind: 'sticker', part, mesh, side: 1 };
        }
        if (l.side !== mirror) { const ix = l.mesh.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } l.mesh.geometry.index.needsUpdate = true; l.side = mirror; }
        const { pos, nrm } = part, a = l.base ??= new Float32Array(pos.length), b = l.baseN ??= new Float32Array(pos.length), box = [Infinity, Infinity, -Infinity, -Infinity], e = k * 0.04, cu = c / k, wu = w / k;
        for (let i = 0; i < pos.length; i += 3) {
          const u = pos[i] * mirror, v = pos[i + 1], x = q.x + u * c - v * w, y = q.y + u * w + v * c; let nx = nrm[i] * mirror * cu - nrm[i + 1] * wu, ny = nrm[i] * mirror * wu + nrm[i + 1] * cu, nz = nrm[i + 2], z = zAt;
          if (ground) { z = ground(x, y) + lift; nx -= nz * (ground(x + e, y) - ground(x - e, y)) / (2 * e); ny -= nz * (ground(x, y + e) - ground(x, y - e)) / (2 * e); const r = hypot(nx, ny, nz) || 1; nx /= r; ny /= r; nz /= r; }
          a[i] = x; a[i + 1] = y; a[i + 2] = z + pos[i + 2] * k; b[i] = nx; b[i + 1] = ny; b[i + 2] = nz;
          if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y;
        }
        l.mesh.userData.box = box; l.host = q.host; l.near = near; remark(l);
      });
    });
  };
  // The body's own point nearest to a place: what is stuck to an arm that was pulled out swings with that arm.
  const nearestPoint = (x, y) => { let best = -1, gap = Infinity; const a = body.base, n = body.mesh.geometry.split?.from ?? a.length / 3; for (let i = 0; i < n; i++) { const g = (a[i * 3] - x) ** 2 + (a[i * 3 + 1] - y) ** 2; if (g < gap) { gap = g; best = i; } } return best; };
  const settleAll = () => { if (d.stuck.length) { for (const s of d.stuck) settle(s); refit(); } };
  // { sticker, at, size, turn, color }, in the creature's own space. Returns what restick() and unstick() take.
  d.stick = ({ sticker, at, size, turn = 0, color }, index = d.done.length) => {
    if (!STICKERS[sticker]) throw new Error(`no sticker called ${sticker}`); const s = { sticker, at: [...at], size, turn, color, lumps: [], pop: 1 };
    d.stuck.push(s); d.done.splice(index, 0, { stuck: s }); reface(); settle(s); if (STICKERS[sticker].how === 'eyes') settleAll(); refit(); d.pose(); return s;
  };
  d.restick = (s, change = {}) => {
    if ('color' in change && change.color !== s.color) for (const l of s.lumps.splice(0)) { hull.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); }
    Object.assign(s, change); reface(); settleAll(); refit(); d.pose();
  };
  d.unstick = (s) => {
    for (const l of s.lumps.splice(0)) { hull.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); }
    d.stuck.splice(d.stuck.indexOf(s), 1); const at = d.done.findIndex((o) => o.stuck === s); if (at >= 0) d.done.splice(at, 1); reface(); settleAll(); refit(); d.pose(); return at;
  };

  // local: the points are already in the creature's own space (a stroke added to one that has been standing about).
  d.add = ({ points, color = d.coat, local = false }) => {
    const b = box(points), size = hypot(b[2] - b[0], b[3] - b[1]);
    if (!d.origin) { d.origin = [(b[0] + b[2]) / 2, b[1]]; d.coat = color; }
    const closed = isClosed(points), pts = tidy(local ? points : points.map(([x, y]) => [x - d.origin[0], y - d.origin[1]]), max(size / 70, 0.012));
    const met = body ? joint(closed ? [...pts] : pts) : null;
    // A head drawn just short of its body is brought up to it, or it would float there.
    if (closed && met?.to && met.gap < 0.16) { const [x, y] = pts[min(met.i, pts.length - 1)], k = (met.gap + line) / met.gap; pts.forEach((p, n) => { pts[n] = [p[0] + (met.to[0] - x) * k, p[1] + (met.to[1] - y) * k]; }); }
    const piece = closed ? cushionPiece(pts, color) : coilPiece(pts, color); piece.trace = pts;
    d.pieces.push(piece); body ??= piece; build(piece); if (met) hang(piece, met); refit();
    if (piece === body) { if (eyes) face(); } else { d.done.push({ piece }); reface(); settleAll(); }
    d.pose();
    return piece;
  };

  // Pull a limb out of the body along a path of [x, y]. While it grows it is a piece of its own; done melts it in.
  let stretching = null;
  const limb = (path) => {
    const b0 = body.bounds, size = max(b0[3] - b0[0], b0[4] - b0[1]), len = path.reduce((s, p, i) => s + (i ? hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0);
    const down = (q) => q.at(-1)[1] < b0[1], twin = down(path) && d.pulls.find((p) => down(p.path)), r0 = twin ? twin.r : size * 0.12 / sqrt(1 + len / size), r1 = r0 * 0.72, b = box(path), z = r0 * 1.5;
    return { path, f: op.blend(r0 * 0.6, sd.coil(path.map(([x, y]) => [x, y, 0]), r0, r1), sd.sphere(...path.at(-1), 0, r1 * 1.18)), bounds: [b[0] - z, b[1] - z, -z, b[2] + z, b[3] + z, z], r: r0 };
  };
  d.pull = (path, done = false) => {
    if (stretching) { hull.remove(stretching.mesh); stretching.mesh.geometry.dispose(); stretching.mesh.material.dispose(); d.pieces.splice(d.pieces.indexOf(stretching), 1); stretching = null; }
    if (path.length < 2) return;
    const p = limb(path);
    if (done) { d.pulls.push(p); d.done.push({ pull: p }); refit(); build(body); refit(); settleAll(); } else {
      stretching = { kind: 'limb', color: d.coat }; d.pieces.push(stretching);
      install(stretching, makePiece(p.f, p.bounds, d.coat, { seed, scale: 3, detail: clamp(3 / p.r, 30, 70) })); refit();
    }
    d.pose();
  };

  d.mark = (m) => { d.marks.push(m); d.done.push({ mark: m }); d.remark(); return m; };
  d.remark = () => { bent = ''; for (const p of d.pieces) remark(p); for (const s of d.stuck) for (const l of s.lumps) remark(l); };

  // ---- bending. Everything below works on points in the creature's own space, feet at y = foot.
  let P = { ...REST };
  const bend = (piece) => {
    const s = P.squash, w = 1 / sqrt(s), H = d.height * s || 1, k = P.bend, sw = piece?.attach && !piece.leg && !piece.trunk ? P.sway : 0, cs = cos(P.twist), sn = sin(P.twist);
    const go = P.step || P.lift, walk = go && piece?.leg && !piece.trunk;
    const tread = (x, y, leg, k) => {                        // from the hip: forward or back, and the one in the air is drawn up a little, as a knee would
      const [ax, ay] = leg.attach, dx = x - ax, dy = y - ay, side = leg.both ? (dx < 0 ? -1 : 1) : leg.turn ?? 1, a = P.step * side * 0.34 * k, c = cos(a), q = sin(a), up = max(0, P.lift * side) * 0.24 * k;
      return [ax + dx * c - dy * q, ay + (dx * q + dy * c) * (1 - up)];
    };
    // This runs for every point of every creature, twelve times a second, so what is the same for all of them is
    // worked out here, and nothing below makes an array or calls hypot(), which is many times slower than sqrt().
    const { sway, twist, ripple, phase } = P, thick = P.swell * (piece?.pop ?? 1), flat = max(thick, 0.05), wide = 9 / (d.width || 1), foot = d.foot, curl = abs(k) > 1e-4;
    const stride = go ? piece?.stride : null, swing = sway ? piece?.swing : null, both = sw ? piece.both : false, [px = 0, py = 0] = piece?.attach ?? [], far = piece?.reach ?? 1, turn = sw * (both ? 0.6 : 1);
    return (x, y, z, nx, ny, nz, out, i = -1) => {
      let v;
      if (stride && i >= 0 && stride[i]) { const q = tread(x, y, d.pulls[piece.from[i]], stride[i]); x = q[0]; y = q[1]; }
      if (walk) { const q = tread(x, y, piece, min(1, 1.6 * sqrt((x - px) * (x - px) + (y - py) * (y - py)) / far)); x = q[0]; y = q[1]; }
      if (swing && i >= 0 && swing[i]) { const at = d.pulls[piece.from[i]].attach, ax = at[0], ay = at[1], a = sway * swing[i] * (ax < 0 ? -1 : 1), dx = x - ax, dy = y - ay, c = cos(a), q = sin(a); x = ax + dx * c - dy * q; y = ay + dx * q + dy * c; v = nx * c - ny * q; ny = nx * q + ny * c; nx = v; }
      if (sw) { const dx = x - px, dy = y - py, a = turn * ((both ? dx : px) < 0 ? -1 : 1) * min(1, sqrt(dx * dx + dy * dy) / far), c = cos(a), q = sin(a); x = px + dx * c - dy * q; y = py + dx * q + dy * c; v = nx * c - ny * q; ny = nx * q + ny * c; nx = v; }
      z *= thick; nz /= flat;
      x *= w; z *= w; y = (y - foot) * s; nx /= w; nz /= w; ny /= s;
      if (ripple) y += ripple * (1 + sin(x * wide + phase)) / 2;             // a hump that travels along something long
      const t = y / H < -0.2 ? -0.2 : y / H > 1.4 ? 1.4 : y / H;
      if (twist) { const a = twist * t, c = cos(a), q = sin(a); v = x * c + z * q; z = z * c - x * q; x = v; v = nx * c + nz * q; nz = nz * c - nx * q; nx = v; }
      if (curl) { const a = k * t, c = cos(a), q = sin(a); y = (H / k) * q - x * q; x = (H / k) * (1 - c) + x * c; v = nx * c + ny * q; ny = ny * c - nx * q; nx = v; }
      const l = sqrt(nx * nx + ny * ny + nz * nz) || 1; out[0] = x; out[1] = y; out[2] = z; out[3] = nx / l; out[4] = ny / l; out[5] = nz / l;
    };
  };
  const bendMesh = (piece, host = piece, near = -1) => {
    const g = piece.mesh.geometry, { position, normal } = g.attributes, pos = position.array, nrm = normal.array, a = piece.shape, b = piece.shapeN, f = bend(host), o = new Float64Array(6);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    // Three points in four only lie between two others, so those are put back between them by refine()'s own rule, a
    // tenth of the work of bending them.
    const split = g.split, whole = split ? split.from * 3 : a.length;
    for (let i = 0, n = 0; i < whole; i += 3, n++) {
      f(a[i], a[i + 1], a[i + 2], b[i], b[i + 1], b[i + 2], o, host === piece ? n : near); const x = o[0], y = o[1], z = o[2];
      pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nrm[i] = o[3]; nrm[i + 1] = o[4]; nrm[i + 2] = o[5];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (split) for (let e = 0, i = whole; i < a.length; e += 2, i += 3) {
      const p = split.ends[e] * 3, q = split.ends[e + 1] * 3, ax = nrm[p], ay = nrm[p + 1], az = nrm[p + 2], bx = nrm[q], by = nrm[q + 1], bz = nrm[q + 2];
      const hx = (pos[q] - pos[p]) / 2, hy = (pos[q + 1] - pos[p + 1]) / 2, hz = (pos[q + 2] - pos[p + 2]) / 2, da = 0.375 * (hx * ax + hy * ay + hz * az), db = -0.375 * (hx * bx + hy * by + hz * bz);
      pos[i] = pos[p] + hx - da * ax - db * bx; pos[i + 1] = pos[p + 1] + hy - da * ay - db * by; pos[i + 2] = pos[p + 2] + hz - da * az - db * bz;
      const nx = ax + bx, ny = ay + by, nz = az + bz, l = sqrt(nx * nx + ny * ny + nz * nz) || 1; nrm[i] = nx / l; nrm[i + 1] = ny / l; nrm[i + 2] = nz / l;
    }
    position.needsUpdate = normal.needsUpdate = true;
    const ball = (g.boundingSphere ??= new THREE.Sphere()); ball.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); ball.radius = hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
  };
  // A piece that was just pressed on: it lands too big or too small round its own middle, and settles.
  const swellUp = ({ mesh }, k) => { const g = mesh.geometry, p = g.attributes.position.array, { center: c } = g.boundingSphere; for (let i = 0; i < p.length; i += 3) { p[i] = c.x + (p[i] - c.x) * k; p[i + 1] = c.y + (p[i + 1] - c.y) * k; p[i + 2] = c.z + (p[i + 2] - c.z) * k; } };
  const FRONT = new THREE.Vector3(0, 0, 1);
  let bent = '';
  d.pose = (next) => {
    const again = !next; next ??= P;
    P = { ...REST, ...next };
    // Somebody who holds still and only looks around needs no bending. pose() by itself is for clay that has changed.
    const as = [P.squash, P.bend, P.sway, P.twist, P.step, P.lift, P.swell, P.ripple, P.ripple && P.phase, ...d.pieces.map((p) => p.pop), ...d.stuck.map((s) => s.pop)].join();
    if (again || as !== bent) { for (const p of d.pieces) bendMesh(p); for (const s of d.stuck) for (const l of s.lumps) { bendMesh(l, l.host, l.near); if (s.pop !== 1) swellUp(l, s.pop); } }
    bent = as;
    const face = bend(null), o = [0, 0, 0, 0, 0, 0];
    for (const e of d.eyes) { const q = [...e.p]; const m = [0, 0, 0]; for (const k of d.marks) markShift(k, ...e.p, m); face(q[0] + m[0], q[1] + m[1], q[2] + m[2], e.n.x, e.n.y, e.n.z, o); e.group.position.set(o[0], o[1], o[2]); e.group.quaternion.setFromUnitVectors(FRONT, new THREE.Vector3(o[3], o[4], o[5])); e.group.scale.setScalar(max(0.01, P.eyes * (e.group.userData.stuck?.pop ?? 1))); poseEye(e, P.look, P.shut, P.mouth); }
    if (P.eyes > 0.6 && !d.held) d.say?.(P.mouth);
    for (const [name, m] of Object.entries(d.mouths)) { m.mesh.visible = name === P.mouth && P.eyes > 0.6; if (m.mesh.visible) bendMesh(m); }
    group.position.set((d.origin?.[0] ?? 0) + P.x, P.y, 0); hull.rotation.set(0, P.turn, P.lean);
  };
  // Take back the last thing that was done to it. Returns false when only the body is left.
  d.undo = () => {
    const last = d.done.pop(); if (!last) return false;
    if (last.mark) { d.marks.splice(d.marks.indexOf(last.mark), 1); d.remark(); }
    if (last.pull) { d.pulls.splice(d.pulls.indexOf(last.pull), 1); build(body); refit(); settleAll(); }
    if (last.stuck) d.unstick(last.stuck);
    if (last.piece) { hull.remove(last.piece.mesh); last.piece.mesh.geometry.dispose(); last.piece.mesh.material.dispose(); d.pieces.splice(d.pieces.indexOf(last.piece), 1); refit(); reface(); settleAll(); }
    d.pose(); return true;
  };
  d.current = () => P;
  d.dispose = () => { for (const parts of cast.values()) for (const { g } of parts) g.dispose(); group.removeFromParent(); group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); };
  Object.defineProperty(d, 'body', { get: () => body });
  for (const s of strokes) d.add(s);
  return d;
}
