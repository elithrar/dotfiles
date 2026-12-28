// claytext.js: words and logos in clay.
//
//   text('HELLO', [0xd8453b, 0xf29e4c], { style: 'coil' })   letters rolled from snakes of clay, one mesh per letter
//   text('OPEN', 0xf4e9d6, { style: 'slab' })                 letters cut from a pressed sheet, like cookie dough
//   logo(svgPathData, 0x5aa9e6, { size: 1.2 })               any SVG path (a logo, an icon, another script) as a slab
//   textShape() and logoShape() give the distance functions instead of meshes, to blend into other pieces.
//
// Letters come from a small built-in stroke font (A to Z, 0 to 9 and common punctuation, lower case is drawn as
// upper case). Each stroke is a centreline, so the same font gives a rolled coil or a flat slab. Any other letter,
// such as Thai, an accented capital or Japanese, is traced in the browser from whatever font the machine shows it
// in, so its details differ from one machine to the next. A brand mark or a hand-lettered word goes through an SVG
// path and logo().
//
// Everything stands upright in the xy plane, facing +z, with its base on y = 0, so it sits on the set floor.
// Lay a word flat on the floor by turning it: group.rotation.x = -Math.PI / 2.

import * as THREE from 'three';
import { piece, noise3 } from './claykit.js';

// ---------------------------------------------------------------------------------------------------------------
// The stroke font. Cap height 1, baseline y = 0. A glyph is [width, strokes], a stroke is a list of [x, y].

const arc = (cx, cy, rx, ry, a0, a1, n = 0) => {
  const steps = n || Math.max(4, Math.ceil(Math.abs(a1 - a0) / 12));
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + (a1 - a0) * (i / steps)) * Math.PI) / 180;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
};
// Join points and arcs into one stroke.
const cat = (...parts) => parts.reduce((a, p) => a.concat(Array.isArray(p[0]) ? p : [p]), []);

const SIX = [cat(arc(0.34, 0.5, 0.32, 0.5, 72, 180), arc(0.32, 0.3, 0.3, 0.3, 180, 540))];
const GLYPHS = {
  A: [0.7, [[[0, 0], [0.35, 1], [0.7, 0]], [[0.14, 0.36], [0.56, 0.36]]]],
  B: [0.62, [cat([0, 0], [0, 1], [0.3, 1], arc(0.3, 0.75, 0.26, 0.25, 90, -90), [0, 0.5]), cat([0.3, 0.5], arc(0.33, 0.25, 0.29, 0.25, 90, -90), [0, 0])]],
  C: [0.7, [arc(0.4, 0.5, 0.4, 0.5, 42, 318)]],
  D: [0.66, [cat([0, 0], [0, 1], [0.24, 1], arc(0.24, 0.5, 0.42, 0.5, 90, -90), [0, 0])]],
  E: [0.56, [[[0.56, 1], [0, 1], [0, 0], [0.56, 0]], [[0, 0.52], [0.44, 0.52]]]],
  F: [0.54, [[[0.54, 1], [0, 1], [0, 0]], [[0, 0.52], [0.42, 0.52]]]],
  G: [0.76, [cat(arc(0.4, 0.5, 0.4, 0.5, 42, 360), [0.46, 0.5])]],
  H: [0.62, [[[0, 0], [0, 1]], [[0.62, 0], [0.62, 1]], [[0, 0.52], [0.62, 0.52]]]],
  I: [0, [[[0, 0], [0, 1]]]],
  J: [0.48, [cat([0.48, 1], arc(0.24, 0.3, 0.24, 0.3, 0, -180))]],
  K: [0.6, [[[0, 0], [0, 1]], [[0.58, 1], [0.02, 0.42]], [[0.2, 0.6], [0.6, 0]]]],
  L: [0.52, [[[0, 1], [0, 0], [0.52, 0]]]],
  M: [0.78, [[[0, 0], [0, 1], [0.39, 0.34], [0.78, 1], [0.78, 0]]]],
  N: [0.64, [[[0, 0], [0, 1], [0.64, 0], [0.64, 1]]]],
  O: [0.84, [arc(0.42, 0.5, 0.42, 0.5, 90, 450)]],
  P: [0.58, [cat([0, 0], [0, 1], [0.3, 1], arc(0.3, 0.72, 0.28, 0.28, 90, -90), [0, 0.44])]],
  Q: [0.86, [arc(0.42, 0.5, 0.42, 0.5, 90, 450), [[0.52, 0.24], [0.86, -0.04]]]],
  R: [0.62, [cat([0, 0], [0, 1], [0.3, 1], arc(0.3, 0.72, 0.28, 0.28, 90, -90), [0, 0.44]), [[0.28, 0.44], [0.62, 0]]]],
  S: [0.6, [cat(arc(0.3, 0.74, 0.28, 0.26, 25, 270), arc(0.3, 0.25, 0.3, 0.25, 90, -155))]],
  T: [0.66, [[[0, 1], [0.66, 1]], [[0.33, 1], [0.33, 0]]]],
  U: [0.62, [cat([0, 1], arc(0.31, 0.33, 0.31, 0.33, 180, 360), [0.62, 1])]],
  V: [0.68, [[[0, 1], [0.34, 0], [0.68, 1]]]],
  W: [0.94, [[[0, 1], [0.23, 0], [0.47, 0.72], [0.71, 0], [0.94, 1]]]],
  X: [0.64, [[[0, 1], [0.64, 0]], [[0, 0], [0.64, 1]]]],
  Y: [0.66, [[[0, 1], [0.33, 0.48], [0.66, 1]], [[0.33, 0.48], [0.33, 0]]]],
  Z: [0.6, [[[0, 1], [0.6, 1], [0, 0], [0.62, 0]]]],
  '♥': [0.8, [cat([0.4, 0.02], [0.08, 0.44], arc(0.21, 0.62, 0.2, 0.22, 205, 30), [0.4, 0.62], arc(0.59, 0.62, 0.2, 0.22, 150, -25), [0.72, 0.44], [0.4, 0.02])]],
  0: [0.62, [arc(0.31, 0.5, 0.31, 0.5, 90, 450)]],
  1: [0.3, [[[0, 0.76], [0.28, 1], [0.28, 0]]]],
  2: [0.6, [cat(arc(0.3, 0.7, 0.29, 0.3, 160, -25), [0, 0], [0.62, 0])]],
  3: [0.58, [cat(arc(0.28, 0.75, 0.27, 0.25, 150, -90), arc(0.29, 0.25, 0.29, 0.25, 90, -150))]],
  4: [0.64, [[[0.48, 0], [0.48, 1], [0, 0.32], [0.64, 0.32]]]],
  5: [0.6, [cat([0.58, 1], [0.08, 1], [0.04, 0.56], arc(0.3, 0.33, 0.3, 0.33, 140, -150))]],
  6: [0.64, SIX],
  7: [0.6, [[[0, 1], [0.6, 1], [0.2, 0]]]],
  8: [0.6, [arc(0.3, 0.76, 0.24, 0.24, -90, 270), arc(0.3, 0.26, 0.3, 0.26, 90, 450)]],
  9: [0.64, SIX.map((s) => s.map(([x, y]) => [0.66 - x, 1 - y]))],
  '.': [0, [[[0, 0.02]]]],
  ',': [0.1, [[[0.1, 0.08], [0.02, -0.2]]]],
  '!': [0, [[[0, 1], [0, 0.32]], [[0, 0.02]]]],
  '?': [0.54, [cat(arc(0.27, 0.72, 0.27, 0.28, 155, -90), [0.27, 0.3]), [[0.27, 0.02]]]],
  "'": [0, [[[0, 1], [0, 0.74]]]],
  '"': [0.26, [[[0, 1], [0, 0.74]], [[0.26, 1], [0.26, 0.74]]]],
  '-': [0.4, [[[0, 0.46], [0.4, 0.46]]]],
  '+': [0.54, [[[0, 0.46], [0.54, 0.46]], [[0.27, 0.19], [0.27, 0.73]]]],
  ':': [0, [[[0, 0.64]], [[0, 0.04]]]],
  '/': [0.46, [[[0, 0], [0.46, 1]]]],
  '&': [0.72, [cat([0.72, 0], [0.12, 0.66], arc(0.28, 0.8, 0.2, 0.2, 220, -40), [0.06, 0.32], arc(0.3, 0.24, 0.26, 0.24, 160, 330), [0.66, 0.4])]],
  '#': [0.62, [[[0.18, 0], [0.26, 1]], [[0.42, 0], [0.5, 1]], [[0, 0.32], [0.62, 0.32]], [[0.02, 0.68], [0.64, 0.68]]]],
  '*': [0.46, [[[0.23, 0.98], [0.23, 0.5]], [[0.02, 0.86], [0.44, 0.62]], [[0.02, 0.62], [0.44, 0.86]]]],
  '(': [0.18, [arc(0.5, 0.5, 0.5, 0.62, 145, 215)]],
  ')': [0.18, [arc(-0.32, 0.5, 0.5, 0.62, 35, -35)]],
};

// ---------------------------------------------------------------------------------------------------------------
// Letters the font does not have: drawn small with the machine's own font, thinned to a line one pixel wide, and
// followed from end to end. What comes out are strokes like the ones above, so they are rolled the same way.

const JOINED = /[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Mongolian}\p{Script=Syriac}]/u, TALL = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const FACE = '"Noto Sans Thai Looped", "Thonburi", "Leelawadee UI", "Noto Sans Thai", "Noto Sans", system-ui, sans-serif', PX = 72;
const traced = new Map();
let paper = null;
const canvasOf = () => { if (paper === null) { try { paper = typeof OffscreenCanvas === 'undefined' ? false : new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true }) || false; } catch { paper = false; } } return paper; };

// A picture of the letter as ones and zeros, with its baseline and size.
function picture(ch) {
  const g = canvasOf(), font = `${/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(ch) ? 300 : 400} ${PX * 1.4}px ${FACE}`; g.font = font;
  const wide = g.measureText(ch).width, w = Math.ceil(wide + PX), h = PX * 4, base = PX * 2.6; if (!(wide > 0) || w > 4000) return null;
  g.canvas.width = w; g.canvas.height = h; g.font = font; g.fillStyle = '#000'; g.fillText(ch, PX / 2, base);
  const a = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); let any = false; for (let i = 0; i < on.length; i++) if (a[i * 4 + 3] > 120) { on[i] = 1; any = true; }
  return any ? { on, w, h, base } : null;
}
// Zhang and Suen's thinning: peel the edge, one side at a time, until only the middle is left.
function thin({ on, w, h }) {
  for (let more = true; more;) {
    more = false;
    for (const side of [0, 1]) {
      const off = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = x + w * y; if (!on[i]) continue;
        const p = [on[i - w], on[i - w + 1], on[i + 1], on[i + w + 1], on[i + w], on[i + w - 1], on[i - 1], on[i - w - 1]], n = p.reduce((s, v) => s + v, 0); if (n < 2 || n > 6) continue;
        let turns = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turns++;
        if (turns === 1 && (side ? !(p[0] && p[2] && p[6]) && !(p[0] && p[4] && p[6]) : !(p[0] && p[2] && p[4]) && !(p[2] && p[4] && p[6]))) off.push(i);
      }
      for (const i of off) on[i] = 0; more ||= off.length > 0;
    }
  }
}
// Follow the lines from every end and crossing, then the rings that are left. Whiskers the thinning left are cut off.
function follow({ on, w }) {
  const next = (i) => { const straight = [i - w, i + 1, i + w, i - 1].filter((k) => on[k]); return [...straight, ...[[i - w - 1, i - w, i - 1], [i - w + 1, i - w, i + 1], [i + w + 1, i + w, i + 1], [i + w - 1, i + w, i - 1]].filter(([k, a, b]) => on[k] && !on[a] && !on[b]).map(([k]) => k)]; };
  const all = []; for (let i = 0; i < on.length; i++) if (on[i]) all.push(i);
  const links = new Map(all.map((i) => [i, next(i)])), knot = (i) => links.get(i).length !== 2, used = new Set(), key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`), out = [];
  const walk = (a, b) => { const run = [a, b]; used.add(key(a, b)); while (!knot(b)) { const c = links.get(b).find((k) => !used.has(key(b, k))); if (c === undefined) break; used.add(key(b, c)); run.push(c); b = c; } return run; };
  for (const i of all) if (knot(i)) { if (!links.get(i).length) out.push([i]); for (const k of links.get(i)) if (!used.has(key(i, k))) out.push(walk(i, k)); }
  for (const i of all) for (const k of links.get(i)) if (!used.has(key(i, k))) out.push(walk(i, k));
  return out.filter((r) => r.length < 2 || r.length > PX * 0.12 || !(knot(r[0]) && knot(r.at(-1)) && (links.get(r[0]).length === 1) !== (links.get(r.at(-1)).length === 1)));
}
// The marks over a Thai letter are too small to trace: one short stroke is all that tells two vowels apart, and a fat
// coil drowns it. So they are drawn here by hand, larger than a font has them, from their right-hand foot.
const roof = cat([-0.5, 0], arc(-0.27, 0.02, 0.23, 0.19, 180, 20), [0, 0], [-0.5, 0]), ring = (x, y, r = 0.075) => arc(x, y, r, r, -90, 270);
const THAI = {
  'ิ': [roof], 'ี': [roof, [[0, 0], [0.02, 0.4]]], 'ึ': [roof, ring(0.03, 0.2)], 'ื': [roof, [[-0.16, 0.16], [-0.15, 0.42]], [[0, 0], [0.04, 0.42]]],
  'ั': [ring(-0.38, 0.16, 0.085), cat([-0.38, 0.07], [-0.26, 0.02], [-0.08, 0.05], [0.04, 0.17], [0.08, 0.32])], '็': [ring(-0.2, 0.1), cat([-0.28, 0], [-0.4, 0.12], [-0.34, 0.28], [-0.14, 0.27], [0.04, 0.36])],
  '่': [[[0, 0], [0, 0.26]]], '้': [ring(-0.3, 0.24, 0.07), cat([-0.23, 0.24], [-0.2, 0.12], [-0.26, 0.01], [-0.06, 0.03], [0.08, 0.28])],
  '๊': [ring(-0.46, 0.14, 0.065), cat([-0.4, 0.16], [-0.36, 0.28], [-0.27, 0.26], [-0.24, 0.03], [-0.06, 0.05], [0.06, 0.3])], '๋': [[[-0.28, 0.14], [0.04, 0.14]], [[-0.12, 0], [-0.12, 0.28]]], '์': [ring(-0.12, 0.1), cat([-0.08, 0.17], [-0.02, 0.24], [0.08, 0.36])],
};
const VOWEL = /[ัิีึื็]/;
function thai(ch) {
  const marks = [...ch].filter((c) => THAI[c]), base = trace([...ch].filter((c) => !THAI[c]).join('')), plain = trace('บ'); if (!marks.length || !base || !plain) return base;
  const top = Math.max(...plain[1].flat().map((q) => q[1])), right = base[0] - (/[ปฝฟฬ]/.test(ch) ? 0.2 : 0), lines = [...base[1]]; let y = top + 0.2;
  for (const c of marks.sort((a, b) => VOWEL.test(b) - VOWEL.test(a))) { lines.push(...THAI[c].map((l) => l.map(([u, v]) => [right + u, y + v]))); y += /[ิึ]/.test(c) ? 0.4 : 0.58; }
  const x0 = Math.min(0, ...lines.flat().map((q) => q[0])); return [Math.max(...lines.flat().map((q) => q[0])) - x0, lines.map((l) => l.map(([x, v]) => [x - x0, v])), base[2]];
}
function trace(ch) {
  if (traced.has(ch)) return traced.get(ch);
  const pic = /\p{Extended_Pictographic}|\p{Cc}/u.test(ch) || !canvasOf() ? null : picture(ch); let glyph = null;
  if (pic) {
    thin(pic); const k = 1 / PX / (TALL.test(ch) ? 0.92 : 1), lines = follow(pic).map((r) => r.map((i) => [i % pic.w, Math.floor(i / pic.w)]));
    const even = (r) => { let p = r; for (let pass = 0; pass < 4; pass++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q)); return p.filter((_, i) => i % 3 === 0 || i === p.length - 1); };
    const xs = lines.flat().map((p) => p[0]), x0 = Math.min(...xs); if (xs.length) glyph = [(Math.max(...xs) - x0) * k, lines.map((r) => even(r).map(([x, y]) => [(x - x0) * k, (pic.base - y) * k])), 0.8];
  }
  traced.set(ch, glyph); return glyph;
}
const glyphOf = (ch) => GLYPHS[ch] || GLYPHS[ch.toUpperCase()] || (/[\u0E00-\u0E7F]/.test(ch) && !/ำ/.test(ch) ? thai(ch) : trace(ch.toUpperCase()));
// What one person would call a letter, with the marks above and below it. Scripts that are written joined up keep their words whole.
const lettersOf = (line) => line.split(/( +)/).flatMap((word) => (JOINED.test(word) ? [word] : typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(word.normalize('NFC'))].map((s) => s.segment) : [...word]));
// Whether there is a clay letter for this, here: true for anything a browser can write, except emoji.
export const canSpell = (str) => lettersOf(String(str).replace(/\n/g, ' ')).every((ch) => /^ +$/.test(ch) || !ch || Boolean(glyphOf(ch)));

// The characters the built-in font can draw, for checks and docs.
export const GLYPH_CHARS = Object.keys(GLYPHS).join('') + ' ';

// ---------------------------------------------------------------------------------------------------------------
// 2D distance fields on a grid. Shapes like letters and logos are drawn once into a grid of distances, then
// read back with bilinear filtering, so sculpting a word costs no more than sculpting a ball.

function makeGrid(x0, y0, x1, y1, cell, band) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1;
  return { x0, y0, cell, nx, ny, band, d: new Float32Array(nx * ny).fill(band) };
}

// Unsigned distance to a polyline, written into a scratch array within band of it.
function drawStroke(g, pts, out) {
  const { x0, y0, cell, nx, ny, band } = g;
  const segs = pts.length === 1 ? [[pts[0], pts[0]]] : pts.slice(1).map((p, i) => [pts[i], p]);
  for (const [a, b] of segs) {
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - band - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0]) + band - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - band - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], b[1]) + band - y0) / cell));
    const bx = b[0] - a[0], by = b[1] - a[1], bb = bx * bx + by * by;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * cell - a[0], py = y0 + j * cell - a[1];
      const h = bb > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / bb)) : 0;
      const d = Math.hypot(px - bx * h, py - by * h), k = i + nx * j;
      if (d < out[k]) out[k] = d;
    }
  }
}

// Join strokes with a small fillet, as a coil pressed onto another coil fills the corner where they meet.
// (Segments of one stroke are joined with a plain min: a fillet there would bulge at every bend.)
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

function sampler(g) {
  const { x0, y0, cell, nx, ny, band, d } = g;
  return (x, y) => {
    const fx = (x - x0) / cell, fy = (y - y0) / cell;
    if (fx < 0 || fy < 0 || fx > nx - 1 || fy > ny - 1) {
      // Outside the grid: at least the band, and growing with distance from the grid, so it never reads as near.
      const ox = Math.max(-fx, fx - (nx - 1), 0) * cell, oy = Math.max(-fy, fy - (ny - 1), 0) * cell;
      return band + Math.hypot(ox, oy);
    }
    const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fy), ny - 2), u = fx - i, v = fy - j, k = i + nx * j;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + nx] * (1 - u) + d[k + nx + 1] * u) * v;
  };
}

// A flat 2D shape (negative inside) pulled out into a slab of half-thickness h along z, its edges rolled over
// with radius r: how a shape cut from a sheet of clay with a knife and then smoothed with a finger looks.
function extrude(f2, h, r) {
  r = Math.min(r, h * 0.98);
  return (x, y, z) => {
    const wx = f2(x, y) + r, wy = Math.abs(z) - h + r;
    return Math.min(Math.max(wx, wy), 0) + Math.hypot(Math.max(wx, 0), Math.max(wy, 0)) - r;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Text.

function hash(i, seed) { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); }

// Lay out a word or a few lines and return a distance function for each letter.
//   size     cap height in world units
//   style    'coil' (rolled snakes of clay), 'slab' (cut from a pressed sheet) or 'puffy' (a slab rounded right over)
//   weight   stroke radius as a share of the cap height (0.09 is a sturdy coil; 0.05 thin; 0.14 chunky)
//   depth    slab thickness as a share of the cap height (slab and puffy only)
//   spacing  gap between letters as a share of the cap height, added to the strokes' own width
//   wobble   how hand-placed the letters look: each one tilts and sits a little off the line (0 for none)
//   align    'center', 'left' or 'right' for each line; lines are split on \n
// Each letter's function is in its own frame: origin at the middle of its foot, so a letter can hop, squash and
// turn about where it stands. Its place in the word is letter.x, letter.y.
export function textShape(str, { size = 1, style = 'coil', weight = 0.09, depth = 0.26, spacing = 0.14, wobble = 1, align = 'center', lineHeight = 1.5, seed = 1 } = {}) {
  const r = weight * size, lines = String(str).split('\n');
  const lift = r * 0.75;                     // letters rest on the floor, pressed a little flat underneath
  const letters = [];
  let n = 0, width = 0;
  lines.forEach((line, li) => {
    const row = [];
    let x = 0;
    for (const ch of lettersOf(line)) {
      if (!ch.trim()) { x += ch.length * (0.34 + spacing) * size; continue; }
      const g = glyphOf(ch);
      if (!g) throw new Error(`claytext: no clay letter for "${ch}". The font has ${GLYPH_CHARS.trim()}. Other letters are traced from a font when the scene plays in a browser; to film them here, convert the word to an SVG path and use logo().`);
      const [w, strokes, light = 1] = g;
      row.push({ char: ch, w: w * size, strokes, light, x: x + (w * size) / 2, i: n++ });
      x += w * size + 2 * r + spacing * size;
    }
    const lineW = Math.max(0, x - spacing * size - 2 * r);
    width = Math.max(width, lineW);
    const shift = align === 'left' ? 0 : align === 'right' ? -lineW : -lineW / 2;
    // A mark below the line, as in Thai, would be under the table: the whole line stands that much higher.
    const down = Math.max(0, ...row.filter((l) => l.light < 1).flatMap((l) => l.strokes.flat().map(([, y]) => -y))) * size;
    for (const l of row) { l.down = down; l.x += shift; l.y = -li * lineHeight * size; letters.push(l); }
  });

  const h = (depth * size) / 2, full = r;
  const out = letters.map((l) => {
    const r = full * l.light;                // a traced letter has finer turns than the font's own
    // Hand placed: a slight tilt and a small drop or rise off the line, different for every letter.
    const tilt = (hash(l.i, seed) - 0.5) * 0.14 * wobble, rise = (hash(l.i + 0.5, seed) - 0.5) * 0.05 * wobble * size;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const pts = l.strokes.map((st) => st.map(([px, py]) => {
      const gx = px * size - l.w / 2, gy = py * size + lift + rise + l.down;
      return [gx * c - gy * s, gx * s + gy * c];
    }));
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const st of pts) for (const [px, py] of st) { bx0 = Math.min(bx0, px); by0 = Math.min(by0, py); bx1 = Math.max(bx1, px); by1 = Math.max(by1, py); }
    const band = r * 1.6 + size * 0.12, cell = size / 170;
    const g = makeGrid(bx0 - band, by0 - band, bx1 + band, by1 + band, cell, band);
    const scratch = new Float32Array(g.d.length);
    pts.forEach((st, k) => {
      scratch.fill(band); drawStroke(g, st, scratch);
      for (let q = 0; q < g.d.length; q++) g.d[q] = k === 0 ? scratch[q] : smin(g.d[q], scratch[q], r * 0.6);
    });
    const centre = sampler(g);
    // A rolled coil is never perfectly even: it swells and thins a little along its length.
    const swell = (x, y) => r * (1 + 0.07 * noise3(x / (size * 0.35), y / (size * 0.35), l.i * 3.1, seed));
    let f, zr;
    if (style === 'coil') { f = (x, y, z) => Math.hypot(centre(x, y), z) - swell(x, y); zr = r * 1.1; }
    else if (style === 'slab' || style === 'puffy') {
      const round = style === 'puffy' ? h * 0.95 : Math.min(h * 0.7, r * 0.8);
      f = extrude((x, y) => centre(x, y) - swell(x, y), h, round); zr = h;
    } else throw new Error(`claytext: style "${style}" is not one of coil, slab, puffy`);
    const pad = r * 0.35 + size * 0.02;
    const bounds = [bx0 - r - pad, 0, -zr - pad, bx1 + r + pad, by1 + r + pad, zr + pad];
    return { char: l.char, f, bounds, x: l.x, y: l.y, index: l.i };
  });
  const height = Math.max((lines.length - 1) * lineHeight * size + size + 2 * r, ...out.filter((l, i) => letters[i].light < 1).map((l) => l.y + l.bounds[4] + (lines.length - 1) * lineHeight * size));
  return { letters: out, width, height, size };
}

// A word in clay: a Group with one mesh per letter, each standing on its foot at its place in the word, ready to
// hop or wave on its own. color is one colour or a list that the letters take in turn. The other options are
// textShape()'s, plus piece()'s (lumps, dents, detail, material, seed).
//   const word = kit.text('HELLO', [0xd8453b, 0xf2b33d, 0x5aa9e6], { size: 0.8 });
//   scene.add(word); word.children[2].position.y = 0.3;   // the L jumps
// group.userData has width, height and letters (each letter mesh also has userData.char and userData.home).
export function text(str, color = 0xd8453b, opts = {}) {
  const { lumps = 0.8, dents = 1, detail = null, material = {}, seed = 1, ...shapeOpts } = opts;
  const shape = textShape(str, { seed, ...shapeOpts });
  const colors = Array.isArray(color) ? color : [color];
  const r = (shapeOpts.weight ?? 0.09) * (shapeOpts.size ?? 1);
  // At least five cells across a stroke, so thin letters stay round.
  const det = detail ?? Math.max(48, Math.ceil(5 / (2 * r)));
  const group = new THREE.Group();
  const cache = new Map();
  shape.letters.forEach((l, i) => {
    const c = colors[i % colors.length];
    const key = `${l.char}|${i % colors.length}`;
    // Hand-placed letters all differ, so repeats are sculpted again unless wobble is 0, when they can share.
    let mesh;
    if ((shapeOpts.wobble ?? 1) === 0 && cache.has(key)) mesh = new THREE.Mesh(cache.get(key).geometry, cache.get(key).material);
    else {
      mesh = piece(l.f, l.bounds, c, { seed: seed * 31 + i, lumps, dents, detail: det, material });
      cache.set(key, mesh);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(l.x, l.y, 0);
    mesh.userData.char = l.char; mesh.userData.home = mesh.position.clone();
    group.add(mesh);
  });
  Object.assign(group.userData, { width: shape.width, height: shape.height, letters: group.children });
  return group;
}

// ---------------------------------------------------------------------------------------------------------------
// Logos: SVG path data -> clay.

// Parse SVG path data (M L H V C S Q T A Z, absolute and relative) into closed polygons in SVG units.
export function svgPolygons(d, { tolerance = 0.25 } = {}) {
  const toks = String(d).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
  const polys = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, poly = null, prev = '';
  const num = () => { const v = Number(toks[i++]); if (Number.isNaN(v)) throw new Error('claytext: bad SVG path data near "' + toks.slice(Math.max(0, i - 3), i + 2).join(' ') + '"'); return v; };
  const flag = () => { // arc flags may be written without separators ("a1 1 0 011 1")
    let t = toks[i];
    if (t.length > 1 && (t[0] === '0' || t[0] === '1')) { toks[i] = t.slice(1); return Number(t[0]); }
    i++; return Number(t);
  };
  const line = (nx, ny) => { poly.push([nx, ny]); x = nx; y = ny; };
  const steps = (len) => Math.max(4, Math.min(64, Math.ceil(Math.sqrt(len / tolerance) * 2)));
  const cubic = (x1, y1, x2, y2, ex, ey) => {
    const n = steps(Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(ex - x2, ey - y2));
    const x0 = x, y0 = y;
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t;
      line(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey);
    }
    cx = x2; cy = y2;
  };
  const quad = (x1, y1, ex, ey) => {
    const n = steps(Math.hypot(x1 - x, y1 - y) + Math.hypot(ex - x1, ey - y1));
    const x0 = x, y0 = y;
    for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; line(u * u * x0 + 2 * u * t * x1 + t * t * ex, u * u * y0 + 2 * u * t * y1 + t * t * ey); }
    cx = x1; cy = y1;
  };
  const arcTo = (rx, ry, rot, large, sweep, ex, ey) => {
    // Endpoint to centre parameterisation (SVG spec, appendix F.6).
    if (rx === 0 || ry === 0 || (ex === x && ey === y)) { line(ex, ey); return; }
    rx = Math.abs(rx); ry = Math.abs(ry);
    const phi = (rot * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (x - ex) / 2, dy = (y - ey) / 2, x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num2 / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
    const ccx = (co * rx * y1) / ry, ccy = (-co * ry * x1) / rx;
    const mx = cp * ccx - sp * ccy + (x + ex) / 2, my = sp * ccx + cp * ccy + (y + ey) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1 - ccx) / rx, (y1 - ccy) / ry);
    let dt = ang((x1 - ccx) / rx, (y1 - ccy) / ry, (-x1 - ccx) / rx, (-y1 - ccy) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
    const n = Math.max(4, Math.ceil((Math.abs(dt) / (Math.PI * 2)) * steps(Math.PI * 2 * Math.max(rx, ry))));
    for (let k = 1; k <= n; k++) {
      const t = t1 + (dt * k) / n, px = rx * Math.cos(t), py = ry * Math.sin(t);
      line(k === n ? ex : cp * px - sp * py + mx, k === n ? ey : sp * px + cp * py + my);
    }
  };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    else if (!cmd) throw new Error('claytext: SVG path data must start with M');
    else if (cmd === 'Z' || cmd === 'z') throw new Error(`claytext: bad SVG path data: a number after Z near "${toks.slice(Math.max(0, i - 2), i + 2).join(' ')}"`);
    const rel = cmd === cmd.toLowerCase() && cmd !== 'z' ? 1 : 0, C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C !== 'M' && C !== 'Z' && !poly) { poly = [[x, y]]; polys.push(poly); }
    switch (C) {
      case 'M': { const nx = num() + ox, ny = num() + oy; poly = [[nx, ny]]; polys.push(poly); x = sx = nx; y = sy = ny; cmd = rel ? 'l' : 'L'; break; }
      case 'L': line(num() + ox, num() + oy); break;
      case 'H': line(num() + ox, y); break;
      case 'V': line(x, num() + oy); break;
      case 'C': { const a = num() + ox, b = num() + oy, c = num() + ox, e = num() + oy; cubic(a, b, c, e, num() + ox, num() + oy); break; }
      case 'S': {
        const rx1 = /[CS]/i.test(prev) ? 2 * x - cx : x, ry1 = /[CS]/i.test(prev) ? 2 * y - cy : y;
        const c = num() + ox, e = num() + oy; cubic(rx1, ry1, c, e, num() + ox, num() + oy); break;
      }
      case 'Q': { const a = num() + ox, b = num() + oy; quad(a, b, num() + ox, num() + oy); break; }
      case 'T': {
        const qx = /[QT]/i.test(prev) ? 2 * x - cx : x, qy = /[QT]/i.test(prev) ? 2 * y - cy : y;
        quad(qx, qy, num() + ox, num() + oy); break;
      }
      case 'A': { const a = num(), b = num(), c = num(), l = flag(), s = flag(); arcTo(a, b, c, l, s, num() + ox, num() + oy); break; }
      case 'Z': x = sx; y = sy; poly = null; break;
      default: throw new Error(`claytext: SVG path command "${cmd}" is not supported`);
    }
    prev = C;
  }
  return polys.filter((p) => p.length >= 3);
}

// A logo as a signed 2D distance function, in world units, fitted to size (its height, or its width with
// fit: 'width'). SVG's y runs down; this flips it so the logo stands the right way up on y = 0, centred on x.
function logo2d(d, { size = 1, fit = 'height', fillRule = 'evenodd', tolerance, resolution = 220, band = null } = {}) {
  const paths = Array.isArray(d) ? d : [d];
  let polys = paths.flatMap((p) => svgPolygons(p, { tolerance }));
  if (!polys.length) throw new Error('claytext: the SVG path data has no closed shape');
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const k = size / (fit === 'width' ? x1 - x0 : y1 - y0);
  polys = polys.map((p) => p.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y1 - y) * k]));
  const w = (x1 - x0) * k, h = (y1 - y0) * k;
  const bnd = band ?? Math.max(w, h) * 0.12;
  const cell = Math.max(w, h) / resolution;
  const g = makeGrid(-w / 2 - bnd, -bnd, w / 2 + bnd, h + bnd, cell, bnd);
  for (const p of polys) drawStroke(g, [...p, p[0]], g.d);
  // Inside or outside, row by row: count crossings (even-odd) or their winding (nonzero) left of each cell.
  const edges = polys.flatMap((p) => p.map((a, i) => [a, p[(i + 1) % p.length]]));
  for (let j = 0; j < g.ny; j++) {
    const py = g.y0 + j * cell + cell * 1e-3;
    const xs = [];
    for (const [a, b] of edges) {
      if ((a[1] > py) === (b[1] > py)) continue;
      xs.push([a[0] + ((py - a[1]) * (b[0] - a[0])) / (b[1] - a[1]), b[1] > a[1] ? 1 : -1]);
    }
    xs.sort((p, q) => p[0] - q[0]);
    let wind = 0, n = 0;
    for (let i = 0; i < g.nx; i++) {
      const px = g.x0 + i * cell;
      while (n < xs.length && xs[n][0] < px) { wind += fillRule === 'nonzero' ? xs[n][1] : 1; n++; }
      const inside = fillRule === 'nonzero' ? wind !== 0 : wind % 2 === 1;
      if (inside) g.d[i + g.nx * j] = -g.d[i + g.nx * j];
    }
  }
  return { f2: sampler(g), width: w, height: h };
}

// A logo as a slab of clay: { f, bounds, width, height }. depth is the slab thickness and round how far its
// edges roll over, both in world units. inflate thickens thin lines of the drawing, which would otherwise be too
// fine for clay (a hairline in a logo is a coil at least 0.03 across).
export function logoShape(d, { size = 1, depth = 0.22, round = null, inflate = 0, fit, fillRule, tolerance, resolution } = {}) {
  const { f2, width, height } = logo2d(d, { size, fit, fillRule, tolerance, resolution });
  const h = depth / 2, r = round ?? Math.min(h * 0.7, size * 0.08);
  const lift = Math.min(h, size * 0.04) * 0.5;
  const f = extrude((x, y) => f2(x, y - lift) - inflate, h, r);
  const pad = inflate + size * 0.04;
  return { f, bounds: [-width / 2 - pad, 0, -h - pad, width / 2 + pad, height + lift + pad, h + pad], width, height: height + lift };
}

// A logo in clay as one mesh, standing on y = 0, centred on x, facing +z.
//   const heart = kit.logo('M12 21 C5 15 2 11 2 7.5 A4.5 4.5 0 0 1 12 5 A4.5 4.5 0 0 1 22 7.5 C22 11 19 15 12 21Z', 0xd8453b, { size: 0.8 });
export function logo(d, color = 0x5aa9e6, opts = {}) {
  const { lumps = 0.8, dents = 2, detail = null, material = {}, seed = 1, ...shapeOpts } = opts;
  const s = logoShape(d, shapeOpts);
  const thin = Math.min(shapeOpts.depth ?? 0.22, s.height);
  const mesh = piece(s.f, s.bounds, color, { seed, lumps, dents, detail: detail ?? Math.max(48, Math.ceil(6 / thin)), material });
  mesh.userData.width = s.width; mesh.userData.height = s.height;
  return mesh;
}
