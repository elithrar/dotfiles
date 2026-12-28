// claystickers.js: ready-made pieces to press onto a creature: eyes, glasses, a hat, a star.
//
//   const d = kit.doodle([...]);
//   d.stick({ sticker: 'glasses', ...kit.fitting(d, 'glasses') });      // where that piece belongs on this creature
//   d.stick({ sticker: 'star', at: [0.1, 0.4], size: 0.3, turn: 0.2, color: 0xf0ae27 });
//
// Every piece is made about one unit wide, facing +z, and claydoodle.js lays it on the clay, where it bends with whatever it
// is stuck to. The order of STICKERS is part of the format of the page's links: add to its end.

import { sd, op } from './claykit.js';

const { min, max, abs, cos, sin, hypot, sqrt, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const RED = 0xdb3f28, YELLOW = 0xf0ae27, GREEN = 0x4b9a4a, BLUE = 0x3b84cc, PURPLE = 0x7a4690, PINK = 0xf08fa9, BONE = 0xf1e6cf, BLACK = 0x2e2b30, BROWN = 0x6b3d28;

const around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * PI * 2, i));
const mirrored = (half) => [...half, ...half.toReversed().map(([x, y]) => [-x, y])];
// Corners cut and cut again, until an outline runs as smooth as a thumb leaves it.
const soft = (line, times = 2) => { for (; times; times--) line = line.flatMap(([x, y], i) => { const [u, v] = line[(i + 1) % line.length]; return [[x * 0.75 + u * 0.25, y * 0.75 + v * 0.25], [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75]]; }); return line; };
const curl = (f, n = 24) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const STAR = around(10, (a, i) => { const r = i % 2 ? 0.25 : 0.47; return [sin(a) * r, cos(a) * r]; });
const HEART = around(48, (a) => [0.46 * sin(a) ** 3, (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) * 0.0285 + 0.04]);
const GRIN = soft([[-0.47, 0.21], [-0.38, 0.235], [-0.2, 0.175], [0, 0.155], [0.2, 0.175], [0.38, 0.235], [0.47, 0.21], ...curl((t) => [0.45 * cos(t * 2.9 + 0.12), 0.12 - 0.45 * sin(t * 2.9 + 0.12) ** 0.75], 22)]);
const LENS = soft([[0.045, 0.16], [0.25, 0.17], [0.48, 0.16], [0.475, -0.03], [0.37, -0.19], [0.16, -0.19], [0.06, -0.06]]);
const WING = soft([[0.06, 0.06], [0.2, 0.16], [0.42, 0.235], [0.47, 0.17], [0.445, 0], [0.47, -0.17], [0.42, -0.235], [0.2, -0.16], [0.06, -0.06]]);
const flip = (line) => line.map(([x, y]) => [-x, y]);
const facing = (R, r, x) => (px, py, pz) => hypot(hypot(px - x, py) - R, pz) - r;       // a ring that faces us

// how: lay  pressed onto the front, following the clay under it
//      wear stands on top as a whole thing, with the head inside it
//      pair one on each side (ears), or one under each foot (shoes)
//      eyes real ones, that look about and blink. They are the eyes of whoever wears them
// parts: { f, box } a shape, or { line, depth, z } an outline that swells up like a drawn one. A part without a colour is
// the one that takes the colour somebody picks. frame: [middle of its picture, how wide that is].
export const STICKERS = {
  eyes: { how: 'eyes', color: BLACK, frame: [0, 1.12], at: [[-0.26, 0, 0.25], [0.26, 0, 0.25]] },
  glasses: { how: 'lay', lift: 0.1, stiff: true, color: PURPLE, frame: [0, 1.12], parts: () => [{ f: op.blend(0.03, facing(0.205, 0.042, -0.265), facing(0.205, 0.042, 0.265), sd.coil([[-0.08, 0.05, 0.01], [0, 0.085, 0.03], [0.08, 0.05, 0.01]], 0.036), sd.capsule([-0.46, 0.05, 0], [-0.5, 0.07, -0.1], 0.036), sd.capsule([0.46, 0.05, 0], [0.5, 0.07, -0.1], 0.036)), box: [-0.56, -0.27, -0.16, 0.56, 0.27, 0.09] }] },
  nose: { how: 'lay', color: RED, frame: [0, 1.12], parts: () => [{ f: sd.ellipsoid(0, 0, 0.14, 0.48, 0.43, 0.42), box: [-0.53, -0.48, -0.32, 0.53, 0.48, 0.6] }] },
  moustache: { how: 'lay', color: BROWN, frame: [0.02, 1.12], parts: () => { const side = (s) => sd.coil(curl((t) => [s * (0.05 + 0.43 * sin(t * 1.9)), 0.03 - 0.1 * sin(t * PI * 0.75) + 0.26 * t ** 3.2, 0.055]), 0.12, 0.03); return [{ f: op.blend(0.025, side(-1), side(1)), box: [-0.54, -0.18, -0.09, 0.54, 0.23, 0.2] }]; } },
  smile: { how: 'lay', mouth: true, color: 0x5a1c1f, frame: [-0.07, 1.12], parts: () => [{ line: GRIN, depth: 0.3 }, { f: sd.box(0, 0.095, 0.085, 0.3, 0.055, 0.035, 0.035), box: [-0.35, 0, 0.02, 0.35, 0.19, 0.16], color: BONE }, { f: sd.ellipsoid(0, -0.19, 0.055, 0.23, 0.115, 0.075), box: [-0.28, -0.35, -0.05, 0.28, -0.03, 0.17], color: PINK }] },
  ears: { how: 'pair', color: PINK, frame: [0, 1.75], parts: () => [{ f: op.carve(0.05, sd.ellipsoid(0, 0, 0, 0.36, 0.47, 0.22), sd.ellipsoid(-0.03, 0.02, 0.25, 0.21, 0.3, 0.17)), box: [-0.41, -0.52, -0.27, 0.41, 0.52, 0.27] }, { f: sd.ellipsoid(-0.03, 0.01, 0.07, 0.165, 0.25, 0.07), box: [-0.25, -0.3, -0.05, 0.19, 0.32, 0.19], tone: 0.68 }] },
  tophat: { how: 'wear', color: BLACK, frame: [0.27, 1.12], parts: () => [{ f: op.blend(0.03, sd.cylinder(0, 0.03, 0, 0.5, 0.035, 0.03), sd.cone(0, 0.02, 0, 0.29, 0.34, 0.56, 0.04)), box: [-0.55, -0.05, -0.55, 0.55, 0.64, 0.55] }, { f: sd.cylinder(0, 0.14, 0, 0.318, 0.055, 0.025), box: [-0.37, 0.05, -0.37, 0.37, 0.23, 0.37], color: RED }] },
  bow: { how: 'lay', color: RED, frame: [0, 1.12], parts: () => [{ line: WING, depth: 0.7, z: 0.03 }, { line: flip(WING), depth: 0.7, z: 0.03 }, { f: sd.box(0, 0, 0.08, 0.085, 0.1, 0.08, 0.06), box: [-0.13, -0.15, -0.05, 0.13, 0.15, 0.2] }, { f: op.union(...[[0.23, 0.05], [0.36, -0.08], [0.375, 0.11], [0.2, -0.07]].flatMap(([x, y]) => [-1, 1].map((s) => sd.ellipsoid(s * x, y, 0.155, 0.036, 0.036, 0.04)))), box: [-0.45, -0.15, 0.06, 0.45, 0.18, 0.23], color: BONE }] },
  star: { how: 'lay', color: YELLOW, frame: [0, 1.16], line: STAR, parts: () => [{ line: STAR, depth: 0.62 }] },
  heart: { how: 'lay', color: RED, frame: [0, 1.12], line: HEART, parts: () => [{ line: HEART, depth: 0.55 }] },
  shades: { how: 'lay', lift: 0.17, stiff: true, color: BLACK, frame: [0, 1.12], parts: () => [{ line: LENS, depth: 0.5, gloss: true }, { line: flip(LENS), depth: 0.5, gloss: true }, { f: sd.coil([[-0.49, 0.13, -0.02], [-0.25, 0.165, 0.03], [0, 0.13, 0.05], [0.25, 0.165, 0.03], [0.49, 0.13, -0.02]], 0.036), box: [-0.56, 0.06, -0.08, 0.56, 0.23, 0.11] }, { f: op.union(...[-0.34, 0.17].map((x) => sd.capsule([x, 0.01, 0.075], [x + 0.055, 0.075, 0.07], 0.017))), box: [-0.4, -0.04, 0.02, 0.27, 0.12, 0.12], color: BONE }] },
  bunny: { how: 'wear', color: BONE, frame: [0.38, 1.12], parts: () => { const pairOf = (y, z, rx, ry, rz) => op.union(...[-1, 1].map((q) => op.move(op.rotateZ(sd.ellipsoid(0, y, z, rx, ry, rz), -q * 0.2), q * 0.17, 0, 0))); return [{ f: pairOf(0.38, 0, 0.155, 0.53, 0.1), box: [-0.54, -0.22, -0.15, 0.54, 0.98, 0.15] }, { f: pairOf(0.42, 0.075, 0.085, 0.37, 0.05), box: [-0.47, 0, 0, 0.47, 0.86, 0.17], color: PINK }]; } },
  crown: { how: 'wear', color: YELLOW, frame: [0.21, 1.12], parts: () => {
    const wall = (x, y, z) => { const a = Math.atan2(x, z), t = abs(((a / (PI * 2) * 7 + 0.5) % 1 + 1) % 1 - 0.5) * 2, top = 0.2 + 0.2 * (1 - t), r = hypot(x, z); return max(abs(r - 0.4 - y * 0.1) - 0.05, y - top, -0.02 - y) * 0.7 - 0.012; };
    const balls = around(7, (a) => sd.sphere(sin(a) * 0.445, 0.425, cos(a) * 0.445, 0.055)), gems = [-1, 0, 1].map((i) => { const a = i / 7 * PI * 2; return sd.ellipsoid(sin(a) * 0.46, 0.12, cos(a) * 0.46, i ? 0.05 : 0.065, i ? 0.05 : 0.065, 0.05); });
    return [{ f: op.blend(0.02, wall, ...balls), box: [-0.54, -0.07, -0.54, 0.54, 0.52, 0.54] }, { f: op.union(...gems), box: [-0.44, 0.03, 0.2, 0.44, 0.21, 0.55], color: RED }]; } },
  tie: { how: 'lay', color: BLUE, frame: [-0.48, 1.12], parts: () => [{ line: mirrored([[0.065, -0.1], [0.1, -0.4], [0.165, -0.76], [0.08, -0.88], [0, -0.96]]), depth: 0.55 }, { line: mirrored([[0.125, 0.015], [0.07, -0.13]]), depth: 0.8, z: 0.025 }, ...[-0.3, -0.5, -0.7].map((y, i) => { const w = 0.075 + i * 0.026; return { f: sd.coil([[-w, y - 0.05, 0.06], [-w * 0.5, y - 0.025, 0.11 + i * 0.014], [w * 0.5, y + 0.025, 0.11 + i * 0.014], [w, y + 0.05, 0.06]], 0.028), box: [-w - 0.05, y - 0.1, 0, w + 0.05, y + 0.1, 0.19], color: BONE }; })] },
  flower: { how: 'lay', color: PINK, frame: [0, 1.12], parts: () => [{ f: op.union(...around(6, (a) => op.rotateZ(sd.ellipsoid(0, 0.29, 0.05, 0.145, 0.2, 0.085), -a))), box: [-0.54, -0.54, -0.07, 0.54, 0.54, 0.18] }, { f: sd.ellipsoid(0, 0, 0.09, 0.165, 0.165, 0.1), box: [-0.21, -0.21, -0.04, 0.21, 0.21, 0.23], color: YELLOW }] },
  shoes: { how: 'pair', color: BLUE, frame: [0, 2.4], parts: () => [{ f: op.blend(0.1, sd.ellipsoid(0.1, -0.12, 0.13, 0.36, 0.25, 0.34), sd.capsule([-0.1, 0.22, 0], [-0.1, -0.1, 0], 0.22, 0.24)), box: [-0.42, -0.42, -0.33, 0.52, 0.5, 0.52] }, { f: op.intersect(sd.ellipsoid(0.06, -0.27, 0.09, 0.45, 0.16, 0.42), (x, y) => y + 0.24), box: [-0.45, -0.48, -0.39, 0.56, -0.19, 0.57], color: BONE }, { f: op.union(sd.coil([[-0.16, 0.06, 0.24], [0, 0.03, 0.37], [0.14, 0.07, 0.36]], 0.032), sd.coil([[-0.16, 0.17, 0.21], [-0.04, 0.14, 0.29], [0.08, 0.16, 0.25]], 0.032)), box: [-0.22, -0.03, 0.13, 0.2, 0.23, 0.43], color: BONE }] },
  party: { how: 'wear', color: GREEN, frame: [0.45, 1.24], parts: () => { const r = (y) => 0.35 * (1 - y / 1.02); return [{ f: sd.cone(0, 0, 0, 0.36, 0.05, 0.9, 0.03), box: [-0.41, -0.05, -0.41, 0.41, 0.95, 0.41] }, { f: sd.coil(Array.from({ length: 61 }, (_, i) => { const y = 0.1 + i / 60 * 0.68, a = i / 60 * PI * 6; return [sin(a) * r(y), y, cos(a) * r(y)]; }), 0.04, 0.028), box: [-0.42, 0.03, -0.42, 0.42, 0.84, 0.42], color: YELLOW }, { f: op.blend(0.02, sd.sphere(0, 0.92, 0, 0.09), ...around(6, (a) => sd.sphere(cos(a) * 0.075, 0.92 + sin(a) * 0.075, 0.03, 0.05))), box: [-0.17, 0.75, -0.14, 0.17, 1.09, 0.14], color: PINK }]; } },
  eye: { how: 'eyes', color: BLACK, frame: [0, 1.12], at: [[0, 0, 0.5]] },
};

// Where a piece belongs on this creature, and how big it is there: { at, size, turn }.
export function fitting(d, name) {
  const s = STICKERS[name], eyes = d.eyes, seat = d.head ?? d.body, [x0, y0, x1, y1] = seat.swell?.bounds ?? [d.left, d.foot, d.right, d.foot + d.height], w = x1 - x0, h = y1 - y0, mean = sqrt(w * h);
  const r = eyes.length ? max(...eyes.map((e) => e.r)) : mean * 0.12, xs = eyes.map((e) => e.p[0]), ex = eyes.length ? (min(...xs) + max(...xs)) / 2 : (x0 + x1) / 2, ey = eyes.length ? min(...eyes.map((e) => e.p[1])) : y0 + h * 0.65, apart = eyes.length > 1 ? max(...xs) - min(...xs) : 0;
  const on = (x, y) => d.top(x, y) > 0, face = (dy, size) => ({ at: [ex, max(ey - r * dy, y0 + h * 0.06)], size, turn: 0 });
  if (s.how === 'eyes') return { at: [ex, ey], size: name === 'eye' ? r * 2.6 : max(r * 4.3, mean * 0.3), turn: 0 };
  if (name === 'glasses' || name === 'shades') return face(0, max(apart / 0.53, r * 4.9));
  if (name === 'nose') return face(1.15, r * 1.35);
  if (name === 'moustache') return face(1.75, r * 3.9);
  if (name === 'smile') return face(2.35, r * 3);
  if (name === 'ears') return { at: [ex, ey + r * 0.1], size: clamp(r * 2.3, mean * 0.17, mean * 0.36), turn: 0 };
  if (name === 'shoes') return { at: [d.body.swell ? (d.body.swell.bounds[0] + d.body.swell.bounds[2]) / 2 : ex, d.foot], size: clamp((d.body.swell ? d.body.swell.bounds[2] - d.body.swell.bounds[0] : mean) * 0.3, 0.17, 0.42), turn: 0 };
  if (s.how === 'wear') {                                  // straight up from between the eyes until the clay ends
    let y = ey + r * 0.8; while (y < y1 + 0.2 && on(ex, y)) y += 0.01; const level = max(ey + r * 1.05, y - max(0.05, h * 0.07)), side = (q) => { let x = ex; while (abs(x - ex) < w && on(x, level)) x += q * 0.01; return abs(x - ex); };
    const wide = 2 * min(side(-1), side(1)), size = clamp(wide * { tophat: 1.45, crown: 1.12, bunny: 1.05, party: 1.3 }[name], r * 3.4, max(mean * 0.95, r * 3.5));
    return { at: [ex, level], size, turn: { tophat: -0.1, party: 0.12 }[name] ?? 0 };
  }
  const neck = d.head ? y0 : max(ey - r * 3.7, y0 + h * 0.2), chest = d.body.swell?.bounds ?? [x0, y0, x1, y1];
  if (name === 'bow') return { at: [ex, neck], size: clamp(r * 4.2, mean * 0.3, mean * 0.6), turn: 0 };
  if (name === 'tie') return { at: [ex, neck + r * 0.3], size: clamp((neck - chest[1]) * 0.95, mean * 0.28, mean * 0.75), turn: 0 };
  // Stars, hearts and flowers go on the tummy, and the next one beside it.
  const [a, b, c, e] = chest, size = clamp(sqrt((c - a) * (e - b)) * 0.3, 0.1, 0.6), taken = [...d.stuck.map((q) => [...q.at, q.size / 2]), ...eyes.map((q) => [q.p[0], q.p[1], q.r * 1.3])];
  let best = null; for (const [u, v] of [[0.5, 0.27], [0.27, 0.3], [0.73, 0.3], [0.5, 0.5], [0.2, 0.52], [0.8, 0.52], [0.36, 0.13], [0.64, 0.13], [0.3, 0.8], [0.7, 0.8], [0.5, 0.88]]) {
    const at = [a + (c - a) * u, b + (e - b) * v]; if (!on(...at)) continue; const room = min(...taken.map(([x, y, q]) => hypot(x - at[0], y - at[1]) - q - size / 2), 0) - 0.12 * [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([p, q]) => !on(at[0] + p * size * 0.42, at[1] + q * size * 0.42)).length; if (!best || room > best.room + 0.004) best = { at, room };
  }
  return { at: best?.at ?? [(a + c) / 2, (b + e) / 2], size, turn: ((d.stuck.length * 0.618) % 1 - 0.5) * 0.5 };
}
