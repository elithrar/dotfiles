// claykit.js: plasticine for three.js.
//
// Everything a frame needs to read as a photographed clay model, and nothing about any one subject:
//   sculpt()    signed distance shapes -> a soft, lumpy mesh (pieces melt into each other like pressed clay)
//   clay()      a matte, waxy plasticine material with finger marks, prints and the stop-motion "boil"
//   bead()      glossy eyes and buttons, the one shiny thing on a clay model
//   claySet()   a sweep backdrop, a miniature-set light rig and soft contact shadows
//   Clock       stop-motion time: the world moves on twos (12 poses a second), never smoothly
//   squash()    volume-keeping squash and stretch
//
// Pinned to three 0.162.0 (the last release with WebGL1, which headless rendering needs); runs in the browser and
// headless in Node (scripts/render.mjs).

import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------------------------
// 1. Shapes: signed distance functions. A shape is a function (x, y, z) -> distance, negative inside.

export const sd = {
  sphere: (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r,

  ellipsoid: (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
    const k0 = Math.hypot(px, py, pz);
    const k1 = Math.hypot(px / rx, py / ry, pz / rz);
    return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  },

  // A coil or limb: a capsule from a to b, radius ra at a and rb at b.
  capsule: (a, b, ra, rb = ra) => (x, y, z) => {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return Math.hypot(dx, dy, dz) - (ra + (rb - ra) * h);
  },

  // A slab, block or brick with rounded edges. r is the corner radius: clay never has a sharp edge, keep r > 0.
  box: (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r;
    const o = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
    return o + Math.min(Math.max(qx, qy, qz), 0) - r;
  },

  // A ring or donut lying flat (in xz), major radius R, tube radius r.
  torus: (cx, cy, cz, R, r) => (x, y, z) => {
    const q = Math.hypot(x - cx, z - cz) - R;
    return Math.hypot(q, y - cy) - r;
  },

  // A rounded cylinder standing on y: a puck, a plate, a stem, a tower.
  cylinder: (cx, cy, cz, radius, halfHeight, r) => (x, y, z) => {
    const dx = Math.hypot(x - cx, z - cz) - radius + r, dy = Math.abs(y - cy) - halfHeight + r;
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - r;
  },

  // A cone standing on y: a flat base of radius rb at y = cy, narrowing to radius rt at y = cy + h, every edge
  // rounded by r (rt = 0 gives a soft point of radius r). It stays inside its base and its height, so it sits
  // flat on whatever it stands on. Tree tops, party hats, spikes, chimneys, traffic cones.
  cone: (cx, cy, cz, rb, rt, h, r = Math.min(rb, h) * 0.2) => {
    r = Math.max(1e-4, Math.min(r, rb, h / 2));
    const hh = h / 2 - r, r1 = rb - r, r2 = Math.max(rt - r, 0), my = cy + h / 2;
    const k2x = r2 - r1, k2y = 2 * hh, k2 = k2x * k2x + k2y * k2y;
    return (x, y, z) => {
      const qx = Math.hypot(x - cx, z - cz), qy = y - my;
      const ax = qx - Math.min(qx, qy < 0 ? r1 : r2), ay = Math.abs(qy) - hh;
      const t = Math.max(0, Math.min(1, ((r2 - qx) * k2x + (hh - qy) * k2y) / k2));
      const bx = qx - r2 + k2x * t, by = qy - hh + k2y * t;
      const s = bx < 0 && ay < 0 ? -1 : 1;
      return s * Math.sqrt(Math.min(ax * ax + ay * ay, bx * bx + by * by)) - r;
    };
  },

  // A soft blob that tapers to a tip: a ball of radius rb sitting about y = cy, drawn up to a round tip of radius
  // rt at y = cy + h. Its base is round and dips rb / 2 below cy, so sink it into what it grows from. Beaks,
  // buds, grass blades, drips, flames, petals.
  drop: (cx, cy, cz, rb, rt, h) => sd.capsule([cx, cy + rb * 0.5, cz], [cx, cy + h - rt, cz], rb, rt),

  // A coil along a path of points (a snake, a hose, a tail, a rope, a handle, steam): one capsule per segment.
  // Segments far from the point are skipped, so long coils stay fast.
  coil: (points, r0, r1 = r0) => {
    const n = points.length - 1, segs = [];
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[i + 1], ra = r0 + (r1 - r0) * (i / n), rb = r0 + (r1 - r0) * ((i + 1) / n);
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const bound = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb);
      segs.push({ f: sd.capsule(a, b, ra, rb), c, bound });
    }
    // Runs of eight neighbouring segments share one bound, so a long coil (a pond rim, a mat, a rope) skips most
    // of itself with one distance each instead of testing every segment for every sample.
    const runs = [];
    for (let i = 0; i < n; i += 8) {
      const run = segs.slice(i, i + 8), c = [0, 1, 2].map((k) => run.reduce((sum, g) => sum + g.c[k], 0) / run.length);
      runs.push({ run, c, bound: Math.max(...run.map((g) => Math.hypot(g.c[0] - c[0], g.c[1] - c[1], g.c[2] - c[2]) + g.bound)) });
    }
    return (x, y, z) => {
      let d = Infinity;
      for (const r of runs) {
        if (Math.hypot(x - r.c[0], y - r.c[1], z - r.c[2]) - r.bound >= d) continue;
        for (const s of r.run) {
          const lower = Math.hypot(x - s.c[0], y - s.c[1], z - s.c[2]) - s.bound;
          if (lower < d) d = Math.min(d, s.f(x, y, z));
        }
      }
      return d;
    };
  },

  // A flat spiral of rolled clay lying on y = cy (a coiled mat, a pot base, a cinnamon roll, a snail shell seen
  // from above): turns wound from radius r0 out to r1, each turn a tube of radius tube touching the last.
  spiral: (cx, cy, cz, r0, r1, tube, gap = 0) => {
    const b = (2 * tube + gap) / (Math.PI * 2);
    return (x, y, z) => {
      const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz), th = Math.atan2(dz, dx) + Math.PI;
      let best = Infinity;
      const n0 = Math.floor((r / b - th) / (Math.PI * 2));
      for (let n = n0 - 1; n <= n0 + 1; n++) {
        const ang = th + n * Math.PI * 2, rr = b * ang;
        if (rr < r0 - 1e-6 || rr > r1 + 1e-6) continue;
        best = Math.min(best, Math.hypot(r - rr, y - cy) - tube);
      }
      // the two ends: round caps
      const capA = r0 / b, capB = r1 / b;
      for (const ang of [capA, capB]) {
        const ex = Math.cos(ang - Math.PI) * b * ang, ez = Math.sin(ang - Math.PI) * b * ang;
        best = Math.min(best, Math.hypot(dx - ex, y - cy, dz - ez) - tube);
      }
      return best;
    };
  },
};

// Operators. k is how far two pieces melt into each other, in world units: 0 is a hard seam,
// a quarter of the smaller piece is a thumb-smoothed join.
export const op = {
  union: (...f) => (x, y, z) => { let d = Infinity; for (const g of f) d = Math.min(d, g(x, y, z)); return d; },
  blend: (k, ...f) => (x, y, z) => {
    let d = f[0](x, y, z);
    for (let i = 1; i < f.length; i++) {
      const e = f[i](x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  },
  carve: (k, a, b) => (x, y, z) => { // a with b scooped out (a mouth, a hole, a dent from a tool)
    const d1 = a(x, y, z), d2 = -b(x, y, z), h = Math.max(k - Math.abs(d1 - d2), 0) / k;
    return Math.max(d1, d2) + h * h * k * 0.25;
  },
  intersect: (a, b) => (x, y, z) => Math.max(a(x, y, z), b(x, y, z)),
  // A patch pressed onto another piece (a belly, a cheek, a stripe, a label, icing): it follows the base surface
  // exactly, thickness proud of it, cut to the region shape with a rolled edge of radius k. Give it the base's
  // own shape so the two never fight; make thickness more than the base's lumps (0.03 to 0.06 at body size).
  skin: (base, region, thickness = 0.04, k = 0.03) => (x, y, z) => {
    const d1 = base(x, y, z) - thickness, d2 = region(x, y, z), h = Math.max(k - Math.abs(d1 - d2), 0) / k;
    return Math.max(d1, d2) + h * h * k * 0.25;
  },
  inflate: (f, r) => (x, y, z) => f(x, y, z) - r,
  move: (f, dx, dy, dz) => (x, y, z) => f(x - dx, y - dy, z - dz),
  rotateY: (f, a) => { const c = Math.cos(-a), s = Math.sin(-a); return (x, y, z) => f(c * x + s * z, y, -s * x + c * z); },
  rotateX: (f, a) => { const c = Math.cos(-a), s = Math.sin(-a); return (x, y, z) => f(x, c * y - s * z, s * y + c * z); },
  rotateZ: (f, a) => { const c = Math.cos(-a), s = Math.sin(-a); return (x, y, z) => f(c * x - s * y, s * x + c * y, z); },
  // Stretch a shape along each axis about the origin (a flattened ball is scale(sphere, 1, 0.6, 1)).
  scale: (f, sx, sy, sz) => { const m = Math.min(sx, sy, sz); return (x, y, z) => f(x / sx, y / sy, z / sz) * m; },
  // Squash a shape by bulging it sideways as it gets shorter (sy < 1 squashes, > 1 stretches) about the base y0.
  // Soft folds in cloth or slack fabric (a curtain, a sack, a tent wall, a balloon lying half filled): ridges
  // `spacing` apart across direction `across`, `depth` deep, wandering a little so they don't look machined.
  folds: (f, across = [0, 0, 1], spacing = 0.12, depth = 0.02, seed = 1) => {
    const l = Math.hypot(...across) || 1, a = across.map((v) => v / l);
    return (x, y, z) => {
      const u = (x * a[0] + y * a[1] + z * a[2]) / spacing + 0.6 * vnoise(x * 2.5, y * 2.5, z * 2.5, seed);
      return f(x, y, z) - depth * (0.5 + 0.5 * Math.cos(u * Math.PI * 2)) ** 2;
    };
  },
  squash: (f, sy, y0 = 0) => { const sx = 1 / Math.sqrt(sy); return (x, y, z) => f(x / sx, y0 + (y - y0) / sy, z / sx) * Math.min(sx, sy); },
};

// ---------------------------------------------------------------------------------------------------------------
// 2. Hand-made irregularity, baked into the shape. Nothing made by hand is symmetric or perfectly round.

function hash3(x, y, z, seed) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
// Written out rather than with small helper closures: it runs for every sample near a surface, and two closures
// made per call were a measurable share of a scene's build. Same arithmetic, in the same order.
function vnoise(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c000 = hash3(xi, yi, zi, seed), c100 = hash3(xi + 1, yi, zi, seed);
  const c010 = hash3(xi, yi + 1, zi, seed), c110 = hash3(xi + 1, yi + 1, zi, seed);
  const c001 = hash3(xi, yi, zi + 1, seed), c101 = hash3(xi + 1, yi, zi + 1, seed);
  const c011 = hash3(xi, yi + 1, zi + 1, seed), c111 = hash3(xi + 1, yi + 1, zi + 1, seed);
  const a0 = c000 + (c100 - c000) * u, b0 = c010 + (c110 - c010) * u;
  const a1 = c001 + (c101 - c001) * u, b1 = c011 + (c111 - c011) * u;
  const p0 = a0 + (b0 - a0) * v, p1 = a1 + (b1 - a1) * v;
  return (p0 + (p1 - p0) * w) * 2 - 1;
}
export function noise3(x, y, z, seed = 0) { return vnoise(x, y, z, seed); }

// lumps: a few millimetres of uneven pressure all over. size is the lump spacing, amount its depth (world units).
// dents: thumb presses, n of them, each a shallow round hollow.
export function handmade(f, { seed = 1, size = 0.35, amount = 0.012, dents = 0, dentSize = 0.12, flats = 0, bounds = null } = {}) {
  // flats: broad facets where a thumb flattened the clay, cut a little under the surface with a soft edge. They
  // change the outline, which marks in the material cannot.
  const cuts = [];
  if (flats && bounds) {
    const mid = [0, 1, 2].map((k) => (bounds[k] + bounds[k + 3]) / 2), span = Math.min(...[0, 1, 2].map((k) => bounds[k + 3] - bounds[k]));
    for (let i = 0; i < flats; i++) {
      // spread over the directions by the golden angle, jittered, then walked in to the surface
      const y = 1 - 2 * (i + 0.5) / flats, a = i * 2.39996 + hash3(i, 5, 1, seed) * 1.2, q = Math.sqrt(1 - y * y);
      const dir = [Math.cos(a) * q, y, Math.sin(a) * q], h0 = mid[1] + (bounds[4] - bounds[1] - span) / 2 * y;
      let t = 0; for (let k = 0; k < 40; k++) { const d = -f(mid[0] + dir[0] * t, h0 + dir[1] * t, mid[2] + dir[2] * t); if (d < 1e-3) break; t += d; }
      const p = [mid[0] + dir[0] * t, h0 + dir[1] * t, mid[2] + dir[2] * t], e = 0.01;
      const g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)];
      const l = Math.hypot(...g) || 1;
      cuts.push({ p, n: g.map((v) => v / l), depth: span * (0.012 + 0.016 * hash3(i, 6, 1, seed)), k: span * 0.03, reach: span * 0.3 });
    }
  }
  const pres = [];
  if (dents && bounds) {
    const [x0, y0, z0, x1, y1, z1] = bounds;
    for (let i = 0; i < dents * 6 && pres.length < dents; i++) {
      const p = [x0 + (x1 - x0) * hash3(i, 1, 7, seed), y0 + (y1 - y0) * hash3(i, 2, 7, seed), z0 + (z1 - z0) * hash3(i, 3, 7, seed)];
      if (Math.abs(f(p[0], p[1], p[2])) < dentSize * 0.5) pres.push(p);
    }
  }
  const s = 1 / size;
  return (x, y, z) => {
    let d = f(x, y, z);
    if (d > amount * 4 + 0.02) return d;
    for (const c of cuts) {
      // The plane bends away past the thumb's reach, so it can't slice off another part of a curled shape.
      const ex = x - c.p[0], ey = y - c.p[1], ez = z - c.p[2];
      let e = ex * c.n[0] + ey * c.n[1] + ez * c.n[2] + c.depth - 1.2 * Math.max(0, Math.hypot(ex, ey, ez) - c.reach);
      // nor go deeper than a thumb would where the surface bulges up beside it
      e = Math.min(e, d + c.depth * 1.5);
      if (e > d - c.k) { const h = Math.max(c.k - Math.abs(d - e), 0) / c.k; d = Math.max(d, e) + h * h * c.k * 0.25; }
    }
    d += amount * (vnoise(x * s, y * s, z * s, seed) * 0.75 + vnoise(x * s * 2.3, y * s * 2.3, z * s * 2.3, seed + 9) * 0.25);
    for (const p of pres) {
      const q = Math.hypot(x - p[0], y - p[1], z - p[2]) / dentSize;
      if (q < 1) d += amount * 1.6 * (1 - q * q) * (1 - q * q);
    }
    return d;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. sculpt(): a shape -> a mesh. Surface nets over a grid; normals from the field, so pieces melt smoothly.
//    bounds = [x0, y0, z0, x1, y1, z1] must hold the whole shape with a little air. detail = cells per world unit:
//    a part needs at least 4 cells across its thinnest limb, so raise detail for small or thin pieces.

// What each sculpt cost, for render.mjs --stats: geometry -> { ms, cell, triangles }. Kept beside the geometry,
// not in its userData, so a model export carries none of it.
const costs = new WeakMap();
export const sculptCost = (geometry) => costs.get(geometry) ?? null;

// A page stands still while it sculpts, but a worker can do the sculpting for it. Run a build inside sculpted() there,
// send the list over, and run the same build inside sculpted() on the page: its pieces come off the list in the order
// they were made. A list that turns out to be of something else is put aside, and the page sculpts for itself.
let list = null;
export function sculpted(work, run) {
  const outer = list; list = work; work.pieces ??= [];
  try { return run(); } finally { list = outer; }
}
export function sculpt(f, bounds, options = {}) {
  if (!list) return carve(f, bounds, options);
  const key = JSON.stringify([bounds, options]), ready = list.from?.[list.pieces.length];
  if (ready?.key === key) {
    list.pieces.push(ready); const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(ready.attributes)) g.setAttribute(name, new THREE.BufferAttribute(a.slice(), 3));
    g.setIndex(new THREE.BufferAttribute(ready.index.slice(), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...ready.sphere), ready.sphere[3]);
    costs.set(g, { ...ready.cost }); return g;
  }
  list.from = null;
  const g = carve(f, bounds, options), { center, radius } = g.boundingSphere;           // copies: a scene may go on to bend what it was given
  list.pieces.push({ key, attributes: Object.fromEntries(Object.entries(g.attributes).map(([name, a]) => [name, a.array.slice()])), index: g.index.array.slice(), sphere: [...center, radius], cost: costs.get(g) });
  return g;
}

function carve(f0, bounds, { detail = 48, maxSamples = 3e6, ao = 1, aoReach = 0.25, floor = null } = {}) {
  const started = performance.now();
  const [b0, b1, b2, b3, b4, b5] = bounds;
  const vol = (b3 - b0) * (b4 - b1) * (b5 - b2);
  const cell = Math.max(1 / detail, Math.cbrt(vol / maxSamples));
  // Where the shape runs past its bounds (a foot pressed flat on the floor at y = 0, a bowl cut level), close it
  // with a flat face along the bounds instead of leaving it open. An open mesh shows as a hole: a ring in the
  // shadow when the piece lifts off the floor, a missing base seen from below. The grid is a cell and a half wider than
  // the bounds on every side, so the closing face is always sampled.
  const f = (x, y, z) => Math.max(f0(x, y, z), b0 - x, x - b3, b1 - y, y - b4, b2 - z, z - b5);
  const pad = cell * 1.5;
  const x0 = b0 - pad, y0 = b1 - pad, z0 = b2 - pad, x1 = b3 + pad, y1 = b4 + pad, z1 = b5 + pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const field = new Float32Array(nx * ny * nz);
  // Coarse pass every S cells; fine samples are only taken near the surface (distance fields can't jump).
  const S = 4, cx = Math.ceil((nx - 1) / S) + 1, cy = Math.ceil((ny - 1) / S) + 1, cz = Math.ceil((nz - 1) / S) + 1;
  const coarse = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++)
    coarse[i + cx * (j + cy * k)] = f(x0 + i * S * cell, y0 + j * S * cell, z0 + k * S * cell);
  const far = cell * S * 1.2;
  // The nearest coarse sample of each fine index, worked out once per axis instead of three roundings per sample.
  const near = (n, stride) => Int32Array.from({ length: n }, (_, i) => Math.round(i / S) * stride);
  const ni = near(nx, 1), nj = near(ny, cx), nk = near(nz, cx * cy);
  let w = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    const row = nj[j] + nk[k];
    for (let i = 0; i < nx; i++, w++) {
      const c = coarse[ni[i] + row];
      field[w] = Math.abs(c) > far ? c : f(x0 + i * cell, y0 + j * cell, z0 + k * cell);
    }
  }

  const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const mx = nx - 1, mxy = (nx - 1) * (ny - 1);
  const pos = [], nrm = [], idx = [];
  // Corner c of a cell sits at (c & 1, c >> 1 & 1, c >> 2) and at field offset off[c]. Flat tables instead of
  // nested arrays: these loops visit every cell of the grid, most of them nowhere near the surface.
  const CX = [0, 1, 0, 1, 0, 1, 0, 1], CY = [0, 0, 1, 1, 0, 0, 1, 1], CZ = [0, 0, 0, 0, 1, 1, 1, 1];
  const off = CX.map((x, c) => x + nx * (CY[c] + ny * CZ[c]));
  const EA = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], EB = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const base = i + nx * (j + ny * k);
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = field[base + off[c]]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let q = 0; q < 12; q++) {
      const a = EA[q], b = EB[q];
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += CX[a] + (CX[b] - CX[a]) * t;
      sy += CY[a] + (CY[b] - CY[a]) * t;
      sz += CZ[a] + (CZ[b] - CZ[a]) * t;
      n++;
    }
    let px = x0 + (i + sx / n) * cell, py = y0 + (j + sy / n) * cell, pz = z0 + (k + sz / n) * cell;
    // One Newton step onto the true surface: rounder silhouettes at the same grid size.
    const e = cell * 0.25;
    let gx = f(px + e, py, pz) - f(px - e, py, pz), gy = f(px, py + e, pz) - f(px, py - e, pz), gz = f(px, py, pz + e) - f(px, py, pz - e);
    let gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const d = f(px, py, pz);
    if (Math.abs(d) < cell) { px -= gx * d; py -= gy * d; pz -= gz * d; }
    vid[i + mx * j + mxy * k] = pos.length / 3;
    pos.push(px, py, pz); nrm.push(gx, gy, gz);
  }
  // Quads across every grid edge that crosses the surface, along x, then y, then z, as before; nothing is
  // allocated per cell.
  const quad = (inside, a, b, c, d) => {
    a = vid[a]; b = vid[b]; c = vid[c]; d = vid[d];
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (inside) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = i + nx * (j + ny * k);
    const inside = field[here] < 0;
    const cell0 = i + mx * j + mxy * k;
    if (inside !== (field[here + 1] < 0)) quad(inside, cell0 - mx - mxy, cell0 - mxy, cell0, cell0 - mx);
    if (inside !== (field[here + nx] < 0)) quad(inside, cell0 - 1 - mxy, cell0 - 1, cell0, cell0 - mxy);
    if (inside !== (field[here + nx * ny] < 0)) quad(inside, cell0 - 1 - mx, cell0 - mx, cell0, cell0 - 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  if (ao > 0) g.setAttribute('color', new THREE.Float32BufferAttribute(occlusion(f, pos, nrm, { strength: ao, reach: aoReach, floor }), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  // Cut by its box anywhere but underneath, where pieces are pressed flat on purpose? Say where, for the playground.
  const cut = ['left', 'right', 'top', 'back', 'front'].filter((_, s) => { const [a, at, way] = [[0, b0, -1], [0, b3, 1], [1, b4, 1], [2, b2, -1], [2, b5, 1]][s]; let n = 0; for (let i = a; i < pos.length; i += 3) if (nrm[i] * way > 0.98 && Math.abs(pos[i] - at) < cell * 0.05) n++; return n > 12; });
  costs.set(g, { ms: performance.now() - started, cell, triangles: idx.length / 3, ...(cut.length && { cut, stack: new Error().stack }) });
  return g;
}

// Ambient occlusion from the distance field: creases where pieces meet, under arms, where a piece sits on the
// floor. floor is the local y of the ground plane (null if the piece does not sit on anything).
function occlusion(f, pos, nrm, { strength = 1, reach = 0.25, floor = null }) {
  const out = new Float32Array(pos.length);
  const field = floor == null ? f : (x, y, z) => Math.min(f(x, y, z), y - floor);
  for (let v = 0; v < pos.length; v += 3) {
    let occ = 0, w = 1;
    for (let i = 1; i <= 5; i++) {
      const h = reach * i / 5;
      occ += w * Math.max(0, h - field(pos[v] + nrm[v] * h, pos[v + 1] + nrm[v + 1] * h, pos[v + 2] + nrm[v + 2] * h)) / reach;
      w *= 0.62;
    }
    const a = Math.max(0.25, 1 - strength * occ * 1.35);
    out[v] = a; out[v + 1] = a * 0.985 + 0.01 * (1 - a); out[v + 2] = a * 0.97;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// 4. The clay material. MeshPhysicalMaterial (matte, a soft waxy sheen at the rim) plus three things in the shader:
//    the surface detail (finger smudges, a few fingerprints, tiny pits), a slight uneven tint, and the boil.

const GLSL_NOISE = /* glsl */`
float clayHash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float clayNoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clayHash(i + vec3(0,0,0)), clayHash(i + vec3(1,0,0)), f.x), mix(clayHash(i + vec3(0,1,0)), clayHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(clayHash(i + vec3(0,0,1)), clayHash(i + vec3(1,0,1)), f.x), mix(clayHash(i + vec3(0,1,1)), clayHash(i + vec3(1,1,1)), f.x), f.y), f.z) * 2.0 - 1.0;
}
float clayFbm(vec3 p){ return clayNoise(p) * 0.55 + clayNoise(p * 2.03 + 7.1) * 0.28 + clayNoise(p * 4.11 + 3.7) * 0.17; }
`;

// How a thumbed surface really looks: not noise but dabs. Each press of a thumb leaves a shallow cup, the cups meet
// in soft ridges, and the drag of the skin leaves fine lines along one way in each. A few keep part of a print.
const GLSL_HAND = /* glsl */`
uniform float uClayHand;
vec3 claySlope; float clayFine;
// Returns the height of the cups. slope is how it changes along p, worked out here rather than by looking three times;
// fine is the drag and the prints, too small to matter to anything but the light.
float clayDabs(vec3 p, float pixel, out vec3 slope, out float fine){
  vec3 c = floor(p - 0.5); float sum = 0.0, best = 9.0, next = 9.0; vec3 id = vec3(0.0), q = vec3(0.0); slope = vec3(0.0); fine = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 g = c + vec3(mod(float(i), 2.0), mod(floor(float(i) / 2.0), 2.0), floor(float(i) / 4.0));
    vec3 o = vec3(clayHash(g + 3.1), clayHash(g + 31.7), clayHash(g + 57.3)) * 0.6 + 0.2, d = p - g - o; float l = dot(d, d);
    float w = max(0.0, 1.0 - l / 0.49), k = w * w * (0.25 + 1.5 * clayHash(g + 77.1));   // gone by 0.7, the nearest a dab that is not looked at can be
    sum += w * k; slope -= d * k;
    if (l < best) { next = best; best = l; id = g; q = d; } else next = min(next, l);
  }
  slope *= -1.5 * 6.0 / 0.49 / 8.0 / (sum + 0.2);
  if (pixel * 17.0 < 0.4) {
    float a = clayHash(id + 5.1) * 6.2831, b = clayHash(id + 9.7) * 2.0 - 1.0; vec3 along = normalize(vec3(cos(a), b * 0.7, sin(a))), over = normalize(cross(along, vec3(0.31, 0.9, 0.17)));
    float mid = smoothstep(0.0, 0.25, next - best);
    float drag = clayNoise(vec3(dot(q, over) * 17.0, dot(q, along) * 1.6, id.x + id.y * 3.0 + id.z * 7.0)) * (1.0 - smoothstep(0.12, 0.4, pixel * 17.0));
    float whorl = length(vec2(dot(q, over), dot(q, along) * 0.55 + 0.35)) + 0.03 * clayNoise(p * 4.0);
    float print = sin(whorl * 95.0) * (1.0 - smoothstep(0.12, 0.42, pixel * 95.0 / 6.2831)) * step(0.86, clayHash(id + 11.3)) * smoothstep(-0.1, 0.5, clayNoise(p * 2.3 + 8.0)) * (1.0 - smoothstep(0.08, 0.2, best)) * mid;
    fine = mid * smoothstep(0.35, 0.8, clayHash(id + 17.9)) * drag * 0.03 + print * 0.045;
  }
  return -log(sum + 0.2) / 8.0 * 1.5;
}
float clayHandHeight(vec3 p, float pixel, out vec3 slope, out float fine){
  const mat3 turn = mat3(0.73, 0.42, -0.54, -0.61, 0.75, -0.24, 0.31, 0.51, 0.8);   // off the axes, or a flat side shows the rows the dabs come in
  vec3 o = turn * ((p + uClayOff) * uClayScale), s1, s2, squash = vec3(1.3, 0.85, 1.15); float f1, f2; pixel *= uClayScale;
  o += 0.34 * vec3(clayNoise(o * 0.8), clayNoise(o * 0.8 + 9.0), clayNoise(o * 0.8 + 21.0));
  float nick = smoothstep(0.55, 0.8, clayNoise(o * 5.3)) * smoothstep(0.1, 0.5, clayNoise(o * 0.9 + 33.0));
  float worked = smoothstep(-0.55, 0.5, clayNoise(o * 0.55 + 71.0)), big = mix(0.25, 1.0, worked), small = 0.22 * mix(1.0, 0.3, worked), k = uClayDetail * 6.0;   // thumbed here, smoothed there
  float h = big * clayDabs(o * squash, pixel, s1, f1) + small * clayDabs(o * 2.7 + 5.0, pixel * 2.7, s2, f2);
  slope = ((big * squash * s1 + small * 2.7 * s2) * turn) * uClayScale * k; fine = (big * f1 + small * f2 - 0.10 * nick) * k;
  return h * k + fine;
}
`;

const GLSL_DETAIL = /* glsl */`
// Fingerprints: a few loops of fine ridges, stretched and warped like a real print, fading out at their edge.
float clayPrints(vec3 p){
  // Ridges finer than about two pixels would shimmer into moire, so they fade out with distance instead. Where
  // they have faded out completely, or a piece has no prints, skip the search below: it is the costliest part.
  float perPixel = length(fwidth(p)) * 1.8 * 74.0 / 6.2831;
  if (uClayPrints <= 0.0 || perPixel >= 0.42) return 0.0;
  vec3 c = floor(p); vec3 f = fract(p); float best = 9.0; vec3 bestCell = vec3(0.0); vec3 bestD = vec3(0.0);
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k));
    vec3 o = vec3(clayHash(c + g), clayHash(c + g + 31.7), clayHash(c + g + 57.3));
    vec3 d = g + o - f; float l = length(d);
    if (l < best) { best = l; bestCell = c + g; bestD = d; }
  }
  float present = step(0.62, clayHash(bestCell + 11.3));
  float a = clayHash(bestCell + 5.1) * 6.2831;
  vec3 ax = vec3(cos(a), sin(a) * 0.6, sin(a));
  vec3 q = bestD + ax * dot(bestD, ax) * 0.8;                 // stretch one way: loops, not targets
  float whorl = length(q) + 0.05 * clayNoise(p * 5.0) + 0.02 * clayNoise(p * 13.0);
  float ridge = (0.5 + 0.5 * sin(whorl * 74.0)) * (1.0 - smoothstep(0.2, 0.42, perPixel));
  float breakup = smoothstep(-0.25, 0.45, clayNoise(p * 7.0 + 2.0));
  return ridge * breakup * present * (1.0 - smoothstep(0.16, 0.42, best)) * 0.6;
}
float clayHeight(vec3 p){
  vec3 o = p + uClayOff;
  // Strokes run mostly one way, like fingers do, but wander: dead straight ones read as wood grain.
  float drift = clayNoise(o * uClayScale * 0.45 + 41.0);
  float smudge = clayFbm(vec3(o.x + 0.22 * drift, (o.y + 0.3 * drift) * 1.9, o.z) * uClayScale);
  // Thumb presses: broad shallow cups with a soft rim, the flat spots a finger leaves when it smooths clay.
  float press = smoothstep(0.15, 0.75, clayNoise(o * uClayScale * 0.9 + 17.0)) * -0.55;
  // Nicks: small irregular dents (a ragged mask, so they never read as round droplets).
  // A wide smoothstep and only a little fine noise in the mask keep their edges soft: with hard, finely ragged
  // edges they read as stamped marks rather than nicks.
  float pits = smoothstep(0.45, 0.95, clayNoise(o * uClayScale * 6.0) + 0.2 * clayNoise(o * uClayScale * 19.0)) * -0.14;
  float prints = clayPrints(o * uClayScale * 0.9) * uClayPrints * 0.9;
  return (smudge + press + pits + prints) * uClayDetail;
}
vec3 clayBump(vec3 surfPos, vec3 surfNorm, float h){
  vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
  vec3 r1 = cross(sy, surfNorm), r2 = cross(surfNorm, sx);
  float det = dot(sx, r1);
  if (abs(det) < 1e-10) return surfNorm;                      // a pixel off the edge of a triangle has no slope to read
  vec2 dh = vec2(dFdx(h), dFdy(h));
#ifdef CLAY_HAND
  vec3 hx = dFdx(vClayPos), hy = dFdy(vClayPos);
  dh = (vec2(dot(claySlope, hx), dot(claySlope, hy)) + vec2(dFdx(clayFine), dFdy(clayFine))) * min(1.0, 0.03 / (length(hx) + length(hy)));       // a sliver of surface seen edge on, not a cliff
#endif
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
#ifdef CLAY_HAND
  grad *= smoothstep(0.12, 0.6, dot(surfNorm, normalize(-surfPos)));   // marks on a surface that turns away would flash
  grad /= max(1.0, length(grad) / (abs(det) * 0.55 + 1e-12));
#endif
  return normalize(abs(det) * surfNorm - grad);
}
`;

// Light goes a little way into clay and comes out coloured, so the edge of its shadow is a warm turn, not a line.
const WRAP = [`float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;`, `float clayNL = dot( geometryNormal, directLight.direction );
	vec3 clayIn = 0.05 + 0.3 * material.diffuseColor;
	vec3 irradiance = saturate( ( clayNL + clayIn ) / ( 1.0 + clayIn ) ) * directLight.color; float dotNL = saturate( clayNL );`];

// Shadows from a lamp with a size: crisp where a foot meets the table, softer the further they fall.
const lamp = { value: new THREE.Vector2(0, 0) };        // spread per unit of depth, and the widest blur, in shadow map widths
// three.js has changed its shadows twice since 0.162: a strength was added in 0.166, and since 0.182 the map is of
// another kind. That one keeps three's own softness.
const glslShadow = (chunk) => (/sampler2DShadow/.test(chunk) ? '' : /* glsl */`
#ifdef USE_SHADOWMAP
uniform vec2 uClayLamp;
float clayShadow(sampler2D map, vec2 size, ${/shadowIntensity/.test(chunk) ? 'float strength, ' : ''}float bias, float radius, vec4 coord) {
  if (uClayLamp.x <= 0.0) return getShadow(map, size, ${/shadowIntensity/.test(chunk) ? 'strength, ' : ''}bias, radius, coord);
  vec3 c = coord.xyz / coord.w; c.z += bias;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831, depth = 0.0, n = 0.0;
  // how the lit surface itself slopes under the samples, or a wide search would find the table shading the table
  vec3 px = dFdx(c), py = dFdy(c); float det = px.x * py.y - px.y * py.x;
  vec2 tilt = abs(det) < 1e-12 ? vec2(0.0) : clamp(vec2(py.y * px.z - px.y * py.z, px.x * py.z - py.x * px.z) / det, -2.5, 2.5);
  for (int i = 0; i < 12; i++) {
    float a = turn + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * (i < 4 ? 3.0 / size.x : sqrt((float(i) - 3.5) / 8.0) * uClayLamp.y);   // the first four look close by, for contact
    float d = unpackRGBAToDepth(texture2D(map, c.xy + o));
    if (d < c.z + dot(tilt, o) - length(o) * 0.12) { depth += d; n += 1.0; }
  }
  if (n < 0.5) return 1.0;
  float spread = clamp((c.z - depth / n) * uClayLamp.x, 1.2 / size.x, uClayLamp.y), lit = 0.0;
  for (int i = 0; i < 20; i++) {
    float a = turn + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 20.0) * spread;
    lit += step(c.z + dot(tilt, o) - length(o) * 0.12, unpackRGBAToDepth(texture2D(map, c.xy + o)));
  }
  return lit / 20.0;
}
#endif
`);

const allClay = new Set();

// color: any three color. Options:
//   detail   depth of the finger marks (0 for a perfectly smooth piece, 1 is normal, 2 is rough hand-rolled)
//   prints   how many fingerprints show (0..1)
//   scale    marks per world unit; raise it for big pieces seen from far away
//   boil     how far the surface crawls between stop-motion frames (world units), 0 to switch it off
//   shine    0 is chalky new clay, 1 is clay handled warm and smooth
//   tint     how uneven the colour is (0..1)
//   grip     how much darker the hollows of the marks are than their ridges (0..1), the grime and shade that make
//            prints read as pressed in rather than drawn on
//   offset   moves the marks, so pieces with the same shape don't carry the same prints
//   hand     1 for close-ups: thumbed cups that meet in soft ridges, drag lines and light through the edges, in
//            place of the plainer marks. Costs more to draw, so leave it off for sets and anything small
//   rest     the geometry has a `rest` attribute, its shape before it was bent: marks stay on the clay as it moves
export function clay(color, { detail = 1, prints = 0.6, scale = 4, boil = 0.004, shine = 0.35, tint = 0.5, wax = 1, grip = 0, offset = 0, rest = false, hand = 0, side = THREE.FrontSide, vertexColors = false } = {}) {
  const base = new THREE.Color(color);
  const sheen = base.clone().lerp(new THREE.Color(0xffffff), 0.55);
  const m = new THREE.MeshPhysicalMaterial({
    color: base, roughness: 0.78 - shine * 0.3, metalness: 0,
    sheen: 0.35 + shine * 0.4, sheenRoughness: 0.55, sheenColor: sheen,
    clearcoat: shine * 0.12, clearcoatRoughness: 0.6, side, vertexColors,
  });
  m.extensions = { ...(m.extensions || {}), derivatives: true };
  const u = {
    uClayDetail: { value: 0.007 * detail }, uClayPrints: { value: prints }, uClayScale: { value: scale },
    uClayBoil: { value: boil }, uClaySeed: { value: 0 }, uClayTint: { value: tint }, uClayWax: { value: wax },
    uClayGrip: { value: grip }, uClayOff: { value: offset }, uClayLamp: lamp, ...(hand ? { uClayHand: { value: hand } } : {}),
  };
  if (hand) m.defines = { ...m.defines, CLAY_HAND: '' };
  if (rest) m.defines = { ...m.defines, CLAY_REST: '' };
  m.userData.clay = u;
  m.onBeforeCompile = (s) => {
    allClay.add(m);
    Object.assign(s.uniforms, u);
    const soft = glslShadow(THREE.ShaderChunk.shadowmap_pars_fragment);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uClayBoil; uniform float uClaySeed; varying vec3 vClayPos;
#ifdef CLAY_REST
attribute vec3 rest;
#endif
${GLSL_NOISE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vClayPos = position;
#ifdef CLAY_REST
vClayPos = rest;
#endif
transformed += normal * uClayBoil * clayNoise(position * 9.0 + vec3(uClaySeed * 3.17, uClaySeed * 1.91, uClaySeed * 2.53));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uClayDetail; uniform float uClayPrints; uniform float uClayScale; uniform float uClayTint; uniform float uClayWax; uniform float uClayGrip; uniform float uClayOff; varying vec3 vClayPos;
${GLSL_NOISE}
#ifdef CLAY_HAND
${GLSL_HAND}
#endif
${GLSL_DETAIL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 1.0 + uClayTint * (0.10 * clayFbm(vClayPos * uClayScale * 0.6 + 4.0) - 0.03 * smoothstep(0.3, 0.9, clayNoise(vClayPos * uClayScale * 3.0)));
float clayH;
#ifdef CLAY_HAND
clayH = clayHandHeight(vClayPos, length(dFdx(vClayPos)) + length(dFdy(vClayPos)), claySlope, clayFine);
// traces of other clay left on the fingers, dragged out thin
vec3 claySm = (vClayPos + uClayOff) * uClayScale;
float claySmear = smoothstep(0.42, 0.75, clayNoise(vec3(claySm.x * 0.5 + clayNoise(claySm * 0.7) * 0.9, claySm.y * 1.5 + claySm.x * 0.8 + clayNoise(claySm * 0.6 + 5.0), claySm.z * 0.5) + 60.0)) * smoothstep(0.0, 0.5, clayNoise(claySm * 0.5 + 80.0));
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.95, 0.9, 0.82), diffuseColor.rgb, 0.45), claySmear * 0.2 * uClayHand * (0.6 + 0.4 * clayNoise(claySm * vec3(9.0, 3.0, 3.0))));
#else
clayH = clayHeight(vClayPos);
#endif
float clayTone = clayH / max(uClayDetail, 1e-5);
diffuseColor.rgb *= 1.0 - uClayGrip * 0.42 * (1.0 - smoothstep(-0.9, 1.1, clayTone));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + 0.14 * clayFbm(vClayPos * uClayScale * 0.7 + 1.3), 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = clayBump(-vViewPosition, normal, clayH);`)
      .replace('#include <lights_physical_pars_fragment>', hand ? THREE.ShaderChunk.lights_physical_pars_fragment.replace(WRAP[0], WRAP[1]) : '#include <lights_physical_pars_fragment>')
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${soft}`)
      .replace('#include <lights_fragment_begin>', soft ? THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ]', 'clayShadow( directionalShadowMap[ i ]') : '#include <lights_fragment_begin>')
      // At the very edge of a shape the highlight sums run away, and one white pixel becomes a glowing bead in the lens.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
float clayRim = smoothstep(0.0, 0.3, dot(normal, normalize(vViewPosition)));
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.5)) * clayRim;
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(3.0)) * clayRim;
#endif
#ifdef USE_SHEEN
sheenSpecularDirect = min(sheenSpecularDirect, vec3(1.0));
#endif`)
      .replace('#include <opaque_fragment>', `
{ // Wax: light soaks a little way into clay, so its shade is a deeper, richer colour rather than grey,
  // and its edges glow faintly with that colour.
  float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
  float shade = 1.0 - smoothstep(0.02, 0.55, lum);
  outgoingLight = max(mix(vec3(lum), outgoingLight, 1.0 + 0.3 * uClayWax * shade), 0.0);
  float nv = saturate(dot(normal, normalize(vViewPosition)));
  outgoingLight += uClayWax * 0.10 * diffuseColor.rgb * diffuseColor.rgb * pow(1.0 - nv, 2.0) * (0.4 + lum);
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'clay3' + (vertexColors ? 'v' : '') + (rest ? 'r' : '') + (hand ? 'h' : '');
  allClay.add(m);
  m.addEventListener('dispose', () => allClay.delete(m));   // onBeforeCompile puts it back if it is used again
  return m;
}

// The boil: every clay surface shifts very slightly on each new stop-motion frame, as if re-touched by hand.
export function boil(frame) { for (const m of allClay) m.userData.clay.uClaySeed.value = frame % 997; }

// Light you can see: a lighthouse beam, a torch cone, a halo round a lamp, the glow over a fire, a magic aura.
// Added on top of what is behind it and brightest where you look straight through the shape, fading to nothing
// at its outline, so a plain cone or sphere reads as a soft shaft or haze, not a solid wedge. With
// vertexColors: true the geometry's colours multiply in: bake a fade along the shape into them (black adds
// nothing). It casts no shadow and is not clay. For a flame, use a sculpted kit.sd.drop with
// MeshBasicMaterial({ vertexColors: true, toneMapped: false }) and colours of at most 1 instead; see
// "Flames, glows and beams" in references/set-light-lens.md.
//   const beam = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2, 32, 1, true), kit.glow(0xffe6a8, { strength: 0.6 }));
export function glow(color = 0xffe2a0, { strength = 1, edge = 1.5, vertexColors = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uEdge: { value: edge } },
    vertexColors, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        #ifdef USE_COLOR
          vC = color;
        #else
          vC = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uStrength; uniform float uEdge;
      varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        float face = pow(abs(dot(normalize(vN), normalize(vV))), uEdge);
        gl_FragColor = vec4(uColor * vC * face * uStrength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Glossy beads: eyes, buttons, berries, gems. The shine is what makes a clay face come alive.
export function bead(color = 0x141210, { gloss = 1 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.18 - 0.12 * gloss, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0 });
}

// An eye: a white ball with a dark pupil bead pressed into its front, looking along +z of the returned group.
export function eye(radius = 0.08, { white = 0xf7f2e8, pupil = 0x15110e, pupilSize = 0.55 } = {}) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), clay(white, { detail: 0.4, prints: 0, boil: 0.001, shine: 0.8 }));
  const p = new THREE.Mesh(new THREE.SphereGeometry(radius * pupilSize, 24, 16), bead(pupil));
  p.position.z = radius * (1 - pupilSize * 0.55);
  w.castShadow = p.castShadow = true;
  g.add(w, p);
  g.userData.pupil = p;
  return g;
}

// Colour a sculpted geometry in patches: paint(x, y, z, normal) => colour, in the geometry's own space, multiplied into
// its vertex colours (the baked occlusion). Use it through piece({ paint }), or to colour copies of one sculpt
// differently: sculpt a shape once in white, then for each copy clone the geometry and paint the clone. Seven
// balloons of one shape cost one sculpt.
export function paintGeometry(geo, paint) {
  const pos = geo.attributes.position, nrm = geo.attributes.normal, c = new THREE.Color(), n = new THREE.Vector3();
  if (!geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  const col = geo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    if (nrm) n.fromBufferAttribute(nrm, i);
    const v = paint(pos.getX(i), pos.getY(i), pos.getZ(i), n);
    if (v?.isColor) c.copy(v); else c.set(v);
    col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
  }
  col.needsUpdate = true;
  return geo;
}

// A paint for anything baked (bread, pies, buns, cookies, a roast): golden where it faces up and the heat hit it,
// deeper brown on the tops of ridges and along the lips of the cuts, paler down the sides and underneath, the
// soft crumb showing in the cuts, and a dusting of flour. Plain one-colour bread reads as a toy; this is what
// makes it look edible. cut is the distance function of the scoring (the shapes carved out), if any.
//   piece(op.carve(0.03, loaf, cuts), bounds, 0, { paint: kit.baked({ cut: cuts }) })
export function baked({ crust = 0xc8843f, deep = 0x8a4a1f, pale = 0xe7c58c, crumb = 0xf7dcae, flour = 0.35, cut = null, seed = 1 } = {}) {
  const C = [crust, deep, pale, crumb].map((v) => new THREE.Color(v)), white = new THREE.Color(0xf7f2e8), out = new THREE.Color();
  const sm = THREE.MathUtils.smoothstep;
  return (x, y, z, n) => {
    const up = n ? n.y : 1;
    out.copy(C[2]).lerp(C[0], sm(up, -0.3, 0.45)).lerp(C[1], 0.55 * sm(up, 0.55, 0.95) * sm(y, 0.05, 0.25));
    let inCut = 0;
    if (cut) {
      const d = cut(x, y, z); inCut = 1 - sm(d, 0.006, 0.02);
      out.lerp(C[1], 0.8 * (1 - sm(Math.abs(d - 0.03), 0, 0.03)));        // the lips of the cuts brown most
      out.lerp(C[3], inCut);                                                    // crumb inside the cut
    }
    if (flour > 0 && up > 0.3 && inCut < 0.5) {
      // soft drifts of flour, thickest on the top, not salt-like specks
      const h = 0.5 + 0.6 * vnoise(x * 14, y * 14, z * 14, seed) + 0.25 * vnoise(x * 45, y * 45, z * 45, seed + 3), lo = 0.85 - flour * 0.6;
      out.lerp(white, 0.75 * sm(h, lo, lo + 0.12) * sm(up, 0.35, 0.85));
    }
    return out;
  };
}

// A shape -> a ready mesh in one call: sculpt with hand-made lumps, clay material, shadows on.
//   paint   (x, y, z) => colour, in the piece's own space: colours one piece in patches (fields on a hill, the
//           panels of a balloon, the stripes of a tent) instead of sculpting a piece per colour. Each extra piece
//           samples the whole bounds again, so on big pieces this is several times cheaper, and the patches meet
//           with no gap. The colour argument is then ignored. Keep separate pieces where a seam should show.
export function piece(f, bounds, color, { seed = 1, lumps = 1, dents = 2, flats = 0, detail = 48, material = {}, floor = 0, ao = 1, paint = null } = {}) {
  const span = Math.min(bounds[3] - bounds[0], bounds[4] - bounds[1], bounds[5] - bounds[2]);
  const shaped = lumps > 0 ? handmade(f, { seed, size: Math.max(0.12, span * 0.35), amount: 0.006 * lumps + span * 0.008 * lumps, dents, dentSize: span * 0.22, flats, bounds }) : f;
  const reach = Math.max(0.08, span * 0.28);
  // Baked occlusion needs a material with vertexColors: true (piece() makes one when given a colour; a shared
  // material from clay(c, { vertexColors: true }) works too). Without it the piece simply has no occlusion.
  const mat = paint ? clay(0xffffff, { offset: seed * 1.37, ...material, vertexColors: true }) : color.isMaterial ? color : clay(color, { offset: seed * 1.37, ...material, vertexColors: true });
  const geo = sculpt(shaped, bounds, { detail, ao: mat.vertexColors ? ao : 0, aoReach: reach, floor });
  if (paint) paintGeometry(geo, paint);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// A long run of clay (a river bank, a road, a garden wall, a kerb) without sculpting a huge volume: a cross
// section swept along z. Lumps, shading and the clay's surface marks all follow world position, so strips
// laid end to end (start = 0, 2, 4 ...) join with no seam: lay a long bank out in pieces as a camera travels.
//   profile  [[x, y], ...] the cross section, drawn from one bottom edge over the top to the other
//   start    where the strip begins along z; it runs to start + length (the geometry sits at that z)
// Returns a BufferGeometry with vertex colours (darker low down) for a clay(c, { vertexColors: true }).
// Mirror it for the other side of a path with mesh.scale.x = -1.
export function strip(profile, length, { start = 0, lumps = 0.025, size = 0.3, seed = 1, shade = 0.3, spacing = 0.04 } = {}) {
  const pts = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [ax, ay] = profile[i], [bx, by] = profile[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / spacing));
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  pts.push(profile[profile.length - 1]);
  const nrm2 = pts.map((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  let y0 = Infinity, y1 = -Infinity; for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const rows = Math.max(1, Math.ceil(length / spacing)), cols = pts.length, dz = length / rows;
  // One extra ring past each end, used only to give the end rings the same normals their neighbours will have.
  const ring = (r) => {
    const z = start + r * dz, out = [];
    for (let c = 0; c < cols; c++) {
      const [x, y] = pts[c], [nx, ny] = nrm2[c];
      const d = lumps * (vnoise(x / size, y / size, z / size, seed) * 0.7 + vnoise(x / size * 2.3, y / size * 2.3, z / size * 2.3, seed + 9) * 0.3);
      out.push(x + nx * d, y + ny * d, z);
    }
    return out;
  };
  const all = []; for (let r = -1; r <= rows + 1; r++) all.push(...ring(r));
  const idx = (n) => { const out = []; for (let r = 0; r < n; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; out.push(a, d, b, b, d, e); } return out; };
  const tmp = new THREE.BufferGeometry();
  tmp.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); tmp.setIndex(idx(rows + 2)); tmp.computeVertexNormals();
  const keep = (arr) => arr.slice(cols * 3, (rows + 2) * cols * 3);
  const pos = keep(tmp.attributes.position.array), nrm = keep(tmp.attributes.normal.array), col = new Float32Array(pos.length);
  for (let v = 0; v < pos.length; v += 3) {
    const h = (pos[v + 1] - y0) / (y1 - y0 || 1), a = 1 - shade * Math.pow(1 - Math.min(Math.max(h, 0), 1), 2);
    col[v] = a; col[v + 1] = a * 0.985 + 0.01 * (1 - a); col[v + 2] = a * 0.97;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx(rows));
  tmp.dispose();
  return g;
}

// A rounded profile for strip(): a slab of the given width and height whose edges are rolled over like a
// snake of clay pressed down. Runs from x = 0 to x = width, sitting on y = 0.
export function roundedProfile(width, height, roll = Math.min(height, width / 4), steps = 8) {
  const out = [[0, -0.02]];
  for (let i = 0; i <= steps; i++) { const a = Math.PI - (i / steps) * Math.PI / 2; out.push([roll + Math.cos(a) * roll, height - roll + Math.sin(a) * roll]); }
  for (let i = 0; i <= steps; i++) { const a = Math.PI / 2 - (i / steps) * Math.PI / 2; out.push([width - roll + Math.cos(a) * roll, height - roll + Math.sin(a) * roll]); }
  out.push([width, -0.02]);
  return out;
}

// A four-legged animal (a cat, a fox, a dog, a mouse, a bear cub) as a modeller would build one: a body that is
// a chest and a haunch melted together, legs that end in paws you can see, a head with a muzzle, ears and eyes,
// and a tail with a fat or thin profile. Without this, animals come out as a smooth loaf with a face stuck on.
//   pose     'stand', 'loaf' (lying with the paws tucked under, front paws showing) or 'curl' (asleep nose to
//            tail, the tail wrapped round the front)
//   ears     'cat', 'fox' (tall and pointed), 'round' (mouse, bear), 'floppy' (dog), or 'none'
//   muzzle   0 (a cat's flat face) to 1 (a fox's or a dog's long snout)
//   tail     'thin' (cat), 'brush' (fox, squirrel), 'stub' (bear, rabbit) or 'none'
//   eyes     'open' (glossy beads), 'closed' (a sleepy crease) or 'none'
//   legs     0 to 1, short to long (standing pose)
//   plump    about 1; 1.2 is a well-fed cat
//   colors   { coat, belly, points, nose, eye }: belly is the chest, chin, muzzle and tail tip; points (optional)
//            darkens the ears' tips and the socks, as on a fox
//   stripes  0 to 1, tabby bands across the back and tail
// Facing +x, standing on y = 0, nose to rump about 1 unit long: scale the group to size. Returns
// { group, head, body }: head is a group pivoting at the head's centre, so it can turn and nod, and body is the
// piece of body, legs and tail. Breathing is kit.squash(body, ...) on a slow sine.
export function critter({ pose = 'stand', ears = 'cat', muzzle = 0.3, tail = 'thin', eyes = 'open', legs = 0.5, plump = 1,
  colors = {}, stripes = 0, seed = 1, detail = 90, material = {} } = {}) {
  const C = { coat: 0xd9823b, belly: 0xf3e6d0, points: null, nose: 0x3a2a26, eye: 0x1a120d, ...colors };
  const p = plump;
  // A tube along a smooth path, its radius following a profile over 0..1 (fat-middled for a brush tail).
  const tube = (pts, rad, n = 14) => {
    const at = (u) => {
      const f = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i;
      const P = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))];
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      return [0, 1, 2].map((j) => 0.5 * ((2 * b[j]) + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t * t * t));
    };
    const parts = [];
    for (let k = 0; k < n; k++) parts.push(sd.capsule(at(k / n), at((k + 1) / n), rad(k / n), rad((k + 1) / n)));
    return { f: op.union(...parts), end: at(1), at };
  };
  const tailRad = { thin: (u) => (0.045 - 0.012 * u) * p, brush: (u) => (0.06 + 0.09 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7) * p, stub: () => 0.06 * p }[tail];
  // Soft region edges, so painted patches blend over a few cells instead of following the mesh in steps.
  const W = 0.025, above = (v, t) => THREE.MathUtils.smoothstep(v, t - W, t + W), below = (v, t) => 1 - above(v, t);
  let parts = [], tailT = null, headAt, headYaw = 0, headPitch = 0, bellyF, sockY = -1, pawAt = null;
  if (pose === 'stand') {
    const h = 0.16 + 0.3 * legs, by = h + 0.14 * p;
    parts.push(op.blend(0.14, sd.ellipsoid(0.2, by + 0.02, 0, 0.24 * p, 0.17 * p, 0.15 * p), sd.ellipsoid(-0.2, by, 0, 0.23 * p, 0.165 * p, 0.15 * p)));
    for (const x of [0.22, -0.21]) for (const z of [-0.085, 0.085]) {
      parts.push(sd.capsule([x, by - 0.03, z * p], [x + 0.01, 0.06, z], 0.062 * p, 0.045));
      parts.push(sd.ellipsoid(x + 0.04, 0.034, z, 0.066, 0.036, 0.05));
    }
    parts.push(sd.capsule([0.3, by + 0.06, 0], [0.4, by + 0.17, 0], 0.09 * p, 0.075));
    headAt = [0.44, by + 0.2, 0]; headPitch = -0.1;
    if (tailRad) tailT = tube(tail === 'brush' ? [[-0.38, by + 0.02, 0], [-0.55, by - 0.08, 0], [-0.68, by - 0.1, 0.02], [-0.82, by - 0.04, 0.03]]
      : tail === 'stub' ? [[-0.38, by + 0.04, 0], [-0.45, by + 0.07, 0]] : [[-0.38, by + 0.04, 0], [-0.52, by + 0.1, 0], [-0.58, by + 0.26, 0.02], [-0.53, by + 0.4, 0.03]], tailRad);
    bellyF = (x, y, z) => Math.max(below(y, by - 0.08 * p) * above(y, h + 0.03) * below(Math.abs(x), 0.34), above(x, 0.3) * below(y, by + 0.12) * above(y, by - 0.1));
    sockY = 0.12;
  } else if (pose === 'loaf') {
    parts.push(op.blend(0.12, sd.ellipsoid(-0.04, 0.19 * p, 0, 0.34 * p, 0.19 * p, 0.2 * p), sd.ellipsoid(0.18, 0.2 * p, 0, 0.19 * p, 0.18 * p, 0.18 * p)));
    for (const z of [-0.075, 0.075]) parts.push(sd.ellipsoid(0.37, 0.036, z, 0.072, 0.038, 0.052));    // front paws
    parts.push(sd.ellipsoid(-0.22, 0.05, 0.17 * p, 0.1, 0.05, 0.06));                                     // a hind foot
    headAt = [0.37, 0.36 * p, 0]; headPitch = 0.05;
    if (tailRad) tailT = tube(tail === 'stub' ? [[-0.36, 0.08, 0], [-0.42, 0.09, 0.02]]
      : [[-0.34, 0.07, 0.03], [-0.3, 0.05, 0.19], [-0.05, 0.045, 0.255 * p], [0.2, 0.045, 0.225 * p], [0.31, 0.045, 0.13]], tailRad);
    bellyF = (x, y, z) => above(x, 0.3) * above(y, 0.07) * below(y, 0.3) * below(Math.abs(z), 0.1);
    sockY = 0.07;
  } else {
    // curl: the back is an arc open towards the camera (+z), the head rests at the front end and the tail wraps
    // round in front to meet the nose.
    const R = 0.25, spine = [];
    for (let k = 0; k <= 6; k++) { const a = THREE.MathUtils.degToRad(-5 + k * 32); spine.push([R * Math.cos(a), 0.15 * p, -R * Math.sin(a) * 0.95]); }
    parts.push(tube(spine, (u) => (0.16 + 0.03 * u) * p, 12).f);
    parts.push(sd.ellipsoid(-0.12, 0.045, 0.1, 0.1, 0.045, 0.06));                                           // a hind foot
    const pawY = (tail === 'brush' ? 0.22 : 0.12) * p;
    for (const dx of [0, 0.11]) parts.push(sd.capsule([0.22 + dx * 0.4, 0.12, 0.08], [0.0 + dx, pawY, 0.31], 0.045, 0.035), sd.ellipsoid(-0.02 + dx, pawY, 0.34, 0.05, 0.03, 0.045));   // front paws over the tail
    headAt = [0.15, (tail === 'brush' ? 0.27 : 0.19) * p, 0.21]; headYaw = -2.0; headPitch = 0.04;   // chin resting on the tail
    if (tailRad) tailT = tube(tail === 'stub' ? [[-0.38, 0.1, -0.05], [-0.42, 0.1, 0]]
      : [[-0.3, 0.1, -0.12], [-0.42, 0.08, 0.08], [-0.3, 0.07, 0.27 * p], [-0.04, 0.07, 0.34 * p], [0.18, 0.08, 0.3 * p], [0.3, 0.08, 0.2]], tailRad);
    bellyF = (x, y, z) => above(z, 0.02) * below(z, 0.2) * below(y, 0.12) * above(x, 0.05);
    sockY = -1; pawAt = [[-0.02, pawY, 0.34], [0.09, pawY, 0.34]];
    sockY = 0.06;
  }
  if (tailT) parts.push(tailT.f);
  const bodyF = op.blend(0.05, ...parts);
  const coat = new THREE.Color(C.coat), belly = new THREE.Color(C.belly), pts = C.points != null ? new THREE.Color(C.points) : null;
  const dark = coat.clone().multiplyScalar(0.62), tmp = new THREE.Color(), soft = (a) => THREE.MathUtils.smoothstep(a, 0, 1);
  const bodyPaint = (x, y, z) => {
    tmp.copy(coat);
    if (stripes > 0) { const s = Math.sin(x * 34 + Math.sin(z * 9) * 1.5); if (y > 0.18) tmp.lerp(dark, stripes * soft((s - 0.35) / 0.4)); }
    if (bellyF) tmp.lerp(belly, 0.95 * bellyF(x, y, z));
    if (pts && y < sockY) tmp.lerp(pts, soft((sockY - y) / 0.04));
    if (pts && pawAt) for (const q of pawAt) tmp.lerp(pts, soft((0.065 - Math.hypot(x - q[0], y - q[1], z - q[2])) / 0.02));   // dark paws
    if (tailT && tail === 'brush') { const e = tailT.end, d = Math.hypot(x - e[0], y - e[1], z - e[2]); tmp.lerp(belly, soft((0.16 - d) / 0.05)); }
    return tmp;
  };
  const bb = pose === 'stand' ? [-0.98, -0.01, -0.3, 0.5, 0.95, 0.3] : [-0.58, -0.01, -0.33, 0.55, 0.5, 0.45];
  const body = piece(bodyF, bb, C.coat, { seed, lumps: 0.9, dents: 3, detail, material: { scale: 6, prints: 0.7, ...material }, paint: bodyPaint });
  // The head, in its own space: facing +x, centred on the skull.
  const ml = 0.05 + 0.15 * muzzle, hp = [op.blend(0.06, sd.ellipsoid(0, 0, 0, 0.13, 0.115, 0.125), sd.capsule([0.05, -0.03, 0], [0.05 + ml, -0.05, 0], 0.075 - 0.025 * muzzle, 0.045 - 0.012 * muzzle))];
  if (muzzle < 0.5) hp.push(sd.ellipsoid(0.06, -0.04, 0.045, 0.06, 0.045, 0.05), sd.ellipsoid(0.06, -0.04, -0.045, 0.06, 0.045, 0.05));   // round cheeks
  const ear = (side) => {
    const z = side * 0.07;
    if (ears === 'cat') return op.move(op.rotateX(sd.cone(0, 0, 0, 0.055, 0.012, 0.1), side * -0.4), -0.015, 0.075, z);
    if (ears === 'fox') return op.move(op.rotateX(sd.cone(0, 0, 0, 0.07, 0.012, 0.17), side * -0.3), -0.02, 0.07, z);
    if (ears === 'round') return sd.ellipsoid(-0.03, 0.1, side * 0.085, 0.025, 0.055, 0.055);
    if (ears === 'floppy') return op.move(op.rotateX(sd.ellipsoid(0, -0.06, 0, 0.055, 0.1, 0.025), side * 0.25), -0.02, 0.04, side * 0.12);
    return null;
  };
  for (const s of [-1, 1]) { const e = ear(s); if (e) hp.push(e); }
  let headF = op.blend(0.03, ...hp);
  const lids = eyes === 'closed' ? op.union(...[-1, 1].map((s) => sd.coil([[0.085, 0.032, s * 0.04], [0.1, 0.022, s * 0.06], [0.095, 0.03, s * 0.085]], 0.008))) : null;
  if (lids) headF = op.carve(0.006, headF, lids);
  headF = op.carve(0.008, headF, sd.coil([[0.05 + ml + 0.02, -0.07, -0.02], [0.05 + ml + 0.035, -0.08, 0], [0.05 + ml + 0.02, -0.07, 0.02]], 0.006));   // mouth
  const headPaint = (x, y, z) => {
    tmp.copy(coat);
    if (stripes > 0 && y > 0.04) tmp.lerp(dark, stripes * soft((Math.sin(z * 60) - 0.4) / 0.4) * soft((0.06 - x) / 0.04));
    tmp.lerp(belly, 0.95 * Math.max(below(y, -0.035), above(x, 0.07) * below(y, muzzle >= 0.5 ? -0.01 : 0)));
    if (pts && y > 0.15) tmp.lerp(pts, soft((y - 0.15) / 0.04));
    if (lids) tmp.multiplyScalar(1 - 0.45 * (1 - THREE.MathUtils.smoothstep(lids(x, y, z), 0.004, 0.016)));   // the crease of a shut eye, darkened along its line
    return tmp;
  };
  const head = new THREE.Group();
  head.add(piece(headF, [-0.16, -0.14, -0.2, 0.12 + ml + 0.05, 0.3, 0.2], C.coat, { seed: seed + 1, lumps: 0.5, dents: 1, detail: detail * 1.6, floor: null, material: { scale: 6, prints: 0.6, ...material }, paint: headPaint }));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022 + 0.006 * muzzle, 16, 12), bead(C.nose)); nose.position.set(0.05 + ml + 0.035, -0.04 + 0.005 * muzzle, 0); nose.scale.set(0.8, 0.8, 1.2); head.add(nose);
  if (eyes === 'open') for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 18, 14), bead(C.eye)); e.position.set(0.085, 0.03, s * 0.062); e.castShadow = true; head.add(e); }
  head.position.set(...headAt); head.rotation.set(0, headYaw, headPitch, 'YXZ');
  head.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const group = new THREE.Group(); group.add(body, head);
  return { group, head, body };
}

// A sea of clay: one big slab pushed up into rolling swells, the way an animator models a sea for stop motion.
// Calm water is a flat slab (see "Water" in references/shapes.md); this is for waves you can see coming in.
// The crests are sharp and lean forward, the troughs are broad and dark, and the tops of the biggest crests and a
// ring round anything standing in the water (a rock, a pier, a boat) break into lumpy white foam. Each call to
// pose(t) re-sculpts the surface for time t, so call it from update(t): it moves on twos like everything else,
// and every swell travels a whole number of wavelengths per loop, so t = loop matches t = 0.
//   swells   [{ dir: [x, z], length, height, sharp, lean, turns }], dir is the way the waves travel (towards the
//            camera is [0, 1]). Two or three swells at different angles and lengths read as a real sea; one reads
//            as corrugated card. turns (optional) is how many crests of that swell pass a point per loop.
//   loop     the scene's meta.seconds, so the waves close the loop. cycles sets how many waves pass per loop
//   shores   [{ x, z, r }] circles (in the sea's own x, z) where waves break: foam gathers round them and swells
//            each time a crest arrives
//   colors   { deep, mid, crest, foam }: troughs, the body, the lit face near the top, and the foam
// Returns { mesh, pose(t), heightAt(x, z, t) }: the surface height (in the sea's own x, z), for floating things
// (a boat, a bottle, a gull) on it, or for timing a splash to the moment a crest reaches a rock.
export function sea({ width = 12, depth = 10, spacing = 0.07, loop = 4, cycles = 1, seed = 1,
  swells = [{ dir: [0, 1], length: 1.8, height: 0.16, sharp: 0.7, lean: 0.5 }, { dir: [0.45, 1], length: 1.1, height: 0.07, sharp: 0.4, lean: 0.3 }],
  shores = [], foam = 0.55, colors = {}, material = {} } = {}) {
  const C = { deep: 0x1f3c5c, mid: 0x3f6f97, crest: 0x86b3cf, foam: 0xf1f4f2, ...colors };
  const deep = new THREE.Color(C.deep), mid = new THREE.Color(C.mid), crest = new THREE.Color(C.crest), white = new THREE.Color(C.foam);
  const nx = Math.max(2, Math.round(width / spacing)), nz = Math.max(2, Math.round(depth / spacing));
  const geo = new THREE.PlaneGeometry(width, depth, nx, nz).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count;
  const base = Float32Array.from(pos.array);
  const col = new Float32Array(n * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Each swell: unit direction, wave number, and an angular speed that is a whole number of turns per loop.
  const W = swells.map((w, i) => {
    const l = Math.hypot(w.dir[0], w.dir[1]) || 1, k = (Math.PI * 2) / w.length;
    const turns = w.turns ?? Math.max(1, Math.round(cycles * Math.sqrt(swells[0].length / w.length)));
    return { dx: w.dir[0] / l, dz: w.dir[1] / l, k, h: w.height, sharp: w.sharp ?? 0.5, lean: w.lean ?? 0.3, om: (Math.PI * 2 * turns) / loop, ph: hash3(i, 7, 3, seed) * 6.283 };
  });
  const hMax = W.reduce((a, w) => a + w.h, 0) || 1;
  // A crest profile: sharp peaks and wide flat troughs, from 0 (trough) to 1 (crest).
  const prof = (th, sharp) => Math.pow(0.5 + 0.5 * Math.cos(th), 1 + sharp * 3);
  const lump = new Float32Array(n), grain = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = base[i * 3], z = base[i * 3 + 2];
    lump[i] = 0.012 * (vnoise(x * 2.2, 0, z * 2.2, seed + 3) - 0.5) + 0.006 * (vnoise(x * 6, 1, z * 6, seed + 5) - 0.5);
    grain[i] = vnoise(x * 5.5, 2, z * 5.5, seed + 11) * 0.65 + vnoise(x * 13, 3, z * 13, seed + 13) * 0.35;
  }
  const hgt = new Float32Array(n);
  let shoreLift = shores.map(() => 0);
  const mesh = new THREE.Mesh(geo, clay(0xffffff, { shine: 0.75, scale: 2.5, prints: 0.15, wax: 0.4, ...material, vertexColors: true }));
  mesh.receiveShadow = true;
  const tmp = new THREE.Color();
  function pose(t) {
    // The height a crest reaches at each shore this frame, for the foam there.
    shoreLift = shores.map((s) => { let y = 0; for (const w of W) y += w.h * prof(w.k * (s.x * w.dx + (s.z + s.r) * w.dz) - w.om * t + w.ph, w.sharp); return y / hMax; });
    for (let i = 0; i < n; i++) {
      const x0 = base[i * 3], z0 = base[i * 3 + 2];
      let y = 0, ox = 0, oz = 0;
      for (const w of W) {
        const th = w.k * (x0 * w.dx + z0 * w.dz) - w.om * t + w.ph, p = prof(th, w.sharp);
        y += w.h * p;
        // lean: the crest's top runs ahead of its base, as a wave about to break does
        const push = w.lean * w.h * p * p * 0.9; ox += w.dx * push; oz += w.dz * push;
      }
      hgt[i] = y / hMax;
      pos.array[i * 3] = x0 + ox; pos.array[i * 3 + 1] = y + lump[i]; pos.array[i * 3 + 2] = z0 + oz;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    for (let i = 0; i < n; i++) {
      const h = hgt[i], g = grain[i], x0 = base[i * 3], z0 = base[i * 3 + 2];
      if (h < 0.5) tmp.copy(deep).lerp(mid, h / 0.5); else tmp.copy(mid).lerp(crest, Math.min(1, (h - 0.5) / 0.4));
      // Foam: the very top of the tallest crests, broken up into lumps, and a ring round each shore that
      // swells as a crest arrives there.
      let f = (h - (1 - foam * 0.5)) / 0.06 + (g - 0.5) * 3.5;
      for (let s = 0; s < shores.length; s++) {
        const S = shores[s], d = Math.hypot(x0 - S.x, z0 - S.z) - S.r;
        const reach = 0.12 + 0.28 * foam * (0.35 + shoreLift[s]);
        f = Math.max(f, (reach - d) / 0.05 + (g - 0.5) * 4);
      }
      if (f > 0) tmp.lerp(white, Math.min(1, f));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.attributes.color.needsUpdate = true;
  }
  // Surface height at (x, z) at time t (the last pose by default). It ignores the lean and the lumps, which is
  // close enough to float things on, or to find when a crest reaches a rock and time a splash to it.
  let lastT = 0;
  const heightAt = (x, z, t = lastT) => { let y = 0; for (const w of W) y += w.h * prof(w.k * (x * w.dx + z * w.dz) - w.om * t + w.ph, w.sharp); return y; };
  const poseAndKeep = (t) => { lastT = t; pose(t); };
  poseAndKeep(0);
  return { mesh, pose: poseAndKeep, heightAt };
}

// ---------------------------------------------------------------------------------------------------------------
// 5. The set: a sweep backdrop and a light rig scaled for a tabletop miniature.

export const LIGHTS = {
  // name: [key colour, key intensity, key direction, fill sky, fill ground, fill intensity, rim colour, rim intensity, exposure]
  studio: [0xfff1e2, 2.6, [-2.2, 4.2, 3.0], 0xfff6ec, 0xd9b89c, 1.25, 0xdfeaff, 1.1, 1.0],
  morning: [0xffe2bc, 2.8, [-4.0, 2.6, 2.4], 0xe9f0ff, 0xd8b894, 1.1, 0xfff0d4, 0.9, 1.0],
  golden: [0xffb46e, 3.0, [4.2, 1.8, 1.6], 0xb9c8ff, 0xc98c60, 0.9, 0xffd29a, 1.4, 1.0],
  overcast: [0xf2f2f0, 1.4, [-1.0, 5.0, 1.5], 0xf4f4f2, 0xc9c2b8, 1.8, 0xffffff, 0.4, 1.05],
  rainy: [0xc7d3df, 1.7, [-1.6, 5.2, 2.0], 0xa9bcca, 0x7e8a84, 1.5, 0xcfe0ee, 0.7, 0.94],
  night: [0xa8c4ff, 1.1, [3.0, 4.0, -1.5], 0x3a4a78, 0x2a2230, 0.7, 0x9fb8ff, 1.6, 1.1],
};

// Builds the backdrop and lights into scene. size is the width of the usable floor (world units).
// Returns { key, fill, rim, backdrop, setLight(name) }.
export function claySet(scene, setOpts = {}) {
  const { backdrop = 0xead2bd, floor = null, size = 6, light = 'studio', sweep = true, back = null, shadowSize = null, lampSize = 0 } = setOpts;
  const root = new THREE.Group(); root.name = 'claySet'; scene.add(root);
  const W = size * 2.4, D = size * 1.4, R = size * 0.5, Hh = size * 1.6;
  const geom = sweep ? sweepGeometry(W, D, R, Hh, 48, back ?? size * 0.45) : new THREE.PlaneGeometry(W, D * 2, 1, 1).rotateX(-Math.PI / 2);
  // A pool of light on the backdrop behind the subject, falling off to the edges, as a studio lamp throws on
  // a paper sweep. It keeps the eye on the set and stops the background reading as flat colour.
  const pool = Math.max(0, Math.min(1, light === 'night' || light === 'rainy' ? 0.6 : 1)) * (setOpts.pool ?? 1);
  const pos = geom.attributes.position, col = new Float32Array(pos.count * 3), b0 = back ?? size * 0.45;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = Math.hypot(x / (size * 1.05), (y - size * 0.22) / (size * 0.85), (z + b0 * 0.6) / (size * 1.25));
    const a = 1.06 - 0.36 * pool * Math.min(1, Math.max(0, (d - 0.3) / 1.0)) ** 1.4;
    col[i * 3] = a; col[i * 3 + 1] = a; col[i * 3 + 2] = a * (1 + 0.03 * pool * (1 - a));
  }
  geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = clay(backdrop, { detail: 0.5, prints: 0.15, scale: 1.2, boil: 0.0015, shine: 0.1, tint: 0.35, wax: 0.3, vertexColors: true });
  const wall = new THREE.Mesh(geom, mat); wall.receiveShadow = true; root.add(wall);
  if (floor != null) {
    // The mat lies a hair above the sweep. It must not boil (the jitter would push it under the sweep) and it
    // is drawn with a polygon offset, because a 16-bit depth buffer cannot separate two surfaces this close.
    const fmat = clay(floor, { detail: 0.8, scale: 2.2, shine: 0.15, boil: 0 });
    Object.assign(fmat, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const fm = new THREE.Mesh(new THREE.CircleGeometry(size * 0.62, 96).rotateX(-Math.PI / 2), fmat);
    fm.position.y = 0.004; fm.receiveShadow = true; root.add(fm);
  }
  const key = new THREE.DirectionalLight(0xffffff, 1);
  key.castShadow = true;
  const ss = shadowSize ?? size * 0.7;
  Object.assign(key.shadow.camera, { left: -ss, right: ss, top: ss, bottom: -ss, near: 0.1, far: size * 6 });
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  // lampSize: how wide the key lamp is for its distance. 0 keeps one softness everywhere; 0.1 is a softbox.
  lamp.value.set(lampSize * 1.6, (lampSize * 1.6) / (2 * ss));     // the depth range below is 3.2 ss
  if (lampSize > 0) Object.assign(key.shadow, { normalBias: 0.004, bias: -0.0006 });
  const fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  root.add(key, key.target, fill, rim);
  const out = { root, key, fill, rim, backdrop: wall, exposure: 1 };
  out.setLight = (name) => {
    const [kc, ki, kd, fs, fg, fi, rc, ri, ex] = LIGHTS[name] || name;
    key.color.set(kc); key.intensity = ki; key.position.set(kd[0], kd[1], kd[2]).multiplyScalar(size / 4);
    if (lampSize > 0) { const far = key.position.length(); Object.assign(key.shadow.camera, { near: Math.max(0.1, far - 1.6 * ss), far: far + 1.6 * ss }); key.shadow.camera.updateProjectionMatrix(); }
    fill.color.set(fs); fill.groundColor.set(fg); fill.intensity = fi;
    rim.color.set(rc); rim.intensity = ri; rim.position.set(-kd[0] * 0.6, kd[1] * 0.8, -Math.abs(kd[2]) - 2).multiplyScalar(size / 4);
    out.exposure = ex;
  };
  out.setLight(light);
  return out;
}

// A cyclorama: a flat floor that runs back past the subject (to z = -back) and curves up into a wall, like a
// paper sweep in a photo studio.
function sweepGeometry(width, depth, radius, height, segs, back) {
  const prof = [];
  prof.push([depth, 0]);
  prof.push([-back, 0]);
  for (let i = 1; i <= segs; i++) { const a = (i / segs) * Math.PI / 2; prof.push([-back - Math.sin(a) * radius, radius - Math.cos(a) * radius]); }
  prof.push([-back - radius, height]);
  const cols = 32, pos = [], nrm = [], idx = [];
  for (let r = 0; r < prof.length; r++) for (let c = 0; c <= cols; c++) {
    const [z, y] = prof[r];
    pos.push(-width / 2 + (c / cols) * width, y, z);
    nrm.push(0, 1, 0);
  }
  for (let r = 0; r < prof.length - 1; r++) for (let c = 0; c < cols; c++) {
    const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 6. Stop-motion time and moves.

// A clock that only advances in whole frames: fps 12 is "on twos" (the classic look), 24 is "on ones" (smooth),
// 8 is rough and handmade. Read clock.t for the animation time and clock.frame for the boil.
export class Clock {
  constructor({ fps = 12 } = {}) { this.fps = fps; this.t = 0; this.frame = 0; this.real = 0; }
  // Advance by real seconds dt; returns true when a new stop-motion frame was shot.
  tick(dt) {
    this.real += dt;
    // A frame time worked out in floating point (13 / 12, or a loop wrapped back to 0.25 s) can land a hair below
    // its frame boundary, so allow a millionth of a frame before flooring; otherwise frames repeat or go missing.
    const f = Math.floor(this.real * this.fps + 1e-6);
    if (f === this.frame) return false;
    this.frame = f; this.t = f / this.fps;
    boil(f);
    return true;
  }
  set(seconds) { this.real = seconds; this.frame = -1; return this.tick(0); }
}

// Squash and stretch that keeps the volume: s < 1 squashes (wider), s > 1 stretches (thinner). Scale about the
// object's base, so put the object's origin at its feet.
export function squash(obj, s) { const w = 1 / Math.sqrt(s); obj.scale.set(w, s, w); }

// Easing for poses. Stop-motion animators favour strong ease-in and ease-out with a small overshoot.
export const ease = {
  inOut: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  out: (t) => 1 - (1 - t) * (1 - t),
  back: (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

// A hop: height and squash at time t within a hop of length dur. Anticipation squash, stretch in the air,
// squash on landing, settle. Returns { y, s }.
export function hop(t, dur = 0.8, height = 0.5) {
  const p = ((t % dur) + dur) % dur / dur;
  if (p < 0.18) return { y: 0, s: 1 - 0.22 * Math.sin((p / 0.18) * Math.PI / 2) };
  if (p < 0.72) { const q = (p - 0.18) / 0.54; return { y: height * 4 * q * (1 - q), s: 1 + 0.16 * Math.sin(q * Math.PI) * (q < 0.5 ? 1 : 0.6) }; }
  const q = (p - 0.72) / 0.28;
  return { y: 0, s: 1 - 0.25 * Math.sin(q * Math.PI) * (1 - q * 0.5) };
}

// Frame the camera for any screen shape. Looks at target from direction dir (need not be unit length) and backs
// off until a width x height window around the target fits the view, wide or tall. Call it again on resize.
// For tall screens (phones, reels) give tallDir, usually more top-down, so a wide set fills the height, and
// tallTarget / tallWidth / tallHeight for the window to keep there: often only the hero and what is right
// around it, a little lower, rather than the whole wide set shrunk into a strip with floor above and below.
//   kit.frame(camera, aspect, { target: [0, 0.3, 0], dir: [0, 0.45, 1], width: 6, height: 3.2,
//                               tallDir: [0, 0.8, 1], tallTarget: [0, 0.2, 0.3], tallWidth: 2.6, tallHeight: 4 })
// The window is measured at the target, so things far behind it look smaller and leave room at the sides:
// put something there, or give a narrower width. It returns the camera's distance from the target.
export function frame(camera, aspect, { target = [0, 0, 0], dir = [0, 0.5, 1], tallDir = null, width = 4, height = 3, fov = 30, tallFov = 40,
  tallTarget = null, tallWidth = null, tallHeight = null } = {}) {
  const tall = aspect < 1;
  if (tall) {
    if (tallDir) dir = tallDir;
    if (tallTarget) target = tallTarget;
    if (tallWidth) width = tallWidth;
    if (tallHeight) height = tallHeight;
  }
  camera.fov = tall ? tallFov : fov;
  camera.aspect = aspect;
  const v = Math.tan((camera.fov * Math.PI) / 360);
  const dist = Math.max(height / 2 / v, width / 2 / (v * aspect));
  const d = new THREE.Vector3(...dir).normalize();
  camera.position.set(target[0] + d.x * dist, target[1] + d.y * dist, target[2] + d.z * dist);
  camera.lookAt(target[0], target[1], target[2]);
  camera.updateProjectionMatrix();
  return dist;
}

// How far ahead the camera can see: walks from `from` along `along` (a world direction, say the way a runner
// travels) and returns the distance at which the point leaves the picture (or `max`). Divide by the player's
// speed for seconds of warning. A game wants 2 s or more at the starting speed and over 1 s at top speed on
// every screen shape; a sideways runner on a tall phone has about 1 s until the camera moves behind the player.
// How much of one character the other hides on screen: the share (0..1) of back's on-screen box that front's box
// covers. Check it at the moments two characters are level (a race, a chase, a pair walking). Over about 0.3 and
// the one behind stops reading: raise the camera so the far one sits higher in the frame, spread the lanes, or
// make the far one bigger, until it is under 0.3 at the worst moment.
export function overlap(camera, front, back) {
  camera.updateMatrixWorld(); camera.updateProjectionMatrix(); front.updateMatrixWorld(true); back.updateMatrixWorld(true);
  const rect = (o) => {
    const b = new THREE.Box3().setFromObject(o), r = [Infinity, Infinity, -Infinity, -Infinity], v = new THREE.Vector3();
    for (let k = 0; k < 8; k++) {
      v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(camera);
      r[0] = Math.min(r[0], v.x); r[1] = Math.min(r[1], v.y); r[2] = Math.max(r[2], v.x); r[3] = Math.max(r[3], v.y);
    }
    return r;
  };
  const a = rect(front), b = rect(back);
  const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  return (w * h) / Math.max(1e-9, (b[2] - b[0]) * (b[3] - b[1]));
}

export function reach(camera, from, along, { max = 60, step = 0.05 } = {}) {
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const d = new THREE.Vector3(...along).normalize(), p = new THREE.Vector3();
  let far = 0;
  for (let s = 0; s <= max; s += step) {
    p.set(...from).addScaledVector(d, s).project(camera);
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) break;
    far = s;
  }
  return far;
}

// ---------------------------------------------------------------------------------------------------------------
// 7. Render setup: a renderer tuned for clay (soft shadows, filmic tone, warm exposure).

export function setupRenderer(renderer, set) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = +THREE.REVISION >= 186 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;      // three.js 186 dropped the soft one and warns when asked for it
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = set ? set.exposure : 1;
}
