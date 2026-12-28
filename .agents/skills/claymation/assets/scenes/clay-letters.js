// "Rolled clay letters spelling HELLO hop one after another on a craft table, then the clay heart cut from a sheet beside them beats twice. Loops."
// Words and logos in clay: kit.text() rolls letters from coils of clay, one mesh per letter so each can move on
// its own, and kit.logo() presses any SVG path into a slab (here a heart, also used as the cutter's hole).
//   node scripts/render.mjs assets/scenes/clay-letters.js --still 0.9
export const meta = {
  size: [1280, 720], seconds: 3, light: 'studio',
  set: { backdrop: 0xe6d3bf, floor: 0xc49a6c, size: 6 },
  lens: { focus: 0.5, band: 0.2, blur: 2.4 },
  recast: { lens: { band: 0.75, blur: 1.6 } },          // other words fill the picture, and all of them are to be read
};

const HEART = 'M12 21.6C6.2 16.8 2 13 2 8.4 2 5.4 4.4 3 7.3 3c2 0 3.7 1.1 4.7 2.8C13 4.1 14.7 3 16.7 3 19.6 3 22 5.4 22 8.4c0 4.6-4.2 8.4-10 13.2z';
// Up to three rows, split at the spaces that leave them most alike.
const rowsOf = (say) => {
  const words = say.toUpperCase().trim().split(/\s+/), all = words.join(' ');
  if (words.length < 2) {                          // no spaces, as Thai and Japanese are written: a long one breaks between its words
    const parts = (by, text = all) => [...new Intl.Segmenter(undefined, { granularity: by }).segment(text)].map((s) => s.segment), wide = (text) => parts('grapheme', text).length; if (wide(all) < 10) return [all];
    // The browser's dictionary cuts Thai compounds in half: the word for birthday, and "new year", must stay in one piece.
    const bits = []; for (const p of parts('word')) if (/^(วัน|คุณ|ปี|ความ|การ|น้อง|พี่)$/.test(bits.at(-1))) bits[bits.length - 1] += p; else bits.push(p);
    let best = [all], most = Infinity; const n = Math.min(bits.length, wide(all) > 13 ? 3 : 2);
    for (let i = 1; i < bits.length; i++) for (let k = i; k < bits.length; k++) {
      const rows = [bits.slice(0, i), bits.slice(i, k), bits.slice(k)].map((r) => r.join('')).filter(Boolean), long = Math.max(...rows.map(wide)); if (rows.length === n && long < most) { best = rows; most = long; }
    }
    return best;
  }
  if (all.length < 9) return [all];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const long = (rows) => Math.max(...rows.map((r) => r.length));
  if (words.length > 2 && long(cuts.reduce((p, c) => (long(c) < long(p) ? c : p))) > 9) { const third = Math.ceil((all.length - 2) / 3), out = ['']; for (const w of words) { if (out.at(-1) && out.length < 3 && (out.at(-1) + ' ' + w).length > third + 2) out.push(w); else out[out.length - 1] = `${out.at(-1)} ${w}`.trim(); } return out; }
  return cuts.reduce((a, c) => (Math.max(...c.map((r) => r.length)) < Math.max(...a.map((r) => r.length)) ? c : a));
};
const COLORS = [0xd8574a, 0xeea64a, 0x7fae58, 0x5a9fd6, 0xb07cc6];

// say: other words for the letters, in three rows at most. They stand on steps of clay with room for a star in front.
export function build({ THREE, kit, scene, camera, aspect, say, set }) {
  const { sd, op, piece } = kit;
  const fit = (a) => kit.frame(camera, a, { target: [-0.1, 0.55, 0.15], dir: [0, 0.42, 1], tallDir: [0, 0.75, 1], width: 5.4, height: 2.7 });
  fit(aspect);

  // The word. Each letter's origin is the middle of its foot, so it hops and squashes about where it stands.
  const letters = [], STEP = 1.5, SPACING = say ? 0.2 : 0.14, rows = say ? rowsOf(say) : ['HELLO']; let top = 0, broad = 0;
  const spell = (row, x, y, z, room, most, seed) => {
    const { width: wide, height: tall } = kit.textShape(row, { size: 0.82, spacing: SPACING }), size = Math.min(most, 0.82 * room / wide), word = kit.text(row, COLORS, { size, spacing: SPACING, weight: 0.095 * Math.min(1.4, 0.82 / size) ** 0.5, seed });
    word.position.set(x, y, z); scene.add(word); letters.push(...word.children); return { size: Math.max(size, tall * size / 0.82 - 0.2 * size), half: wide * size / 0.82 / 2 };
  };
  // Other words are read from the bottom step up, so the lower row says how high the next step has to be.
  if (say) set.backdrop.receiveShadow = false;            // the steps are tall enough to throw a scrap of shadow on the paper far behind
  const fits = (row) => 0.82 * 3.9 / kit.textShape(row, { size: 0.82, spacing: SPACING }).width, largest = Math.min([1.3, 1.0, 0.85][rows.length - 1], 1.25 * Math.min(...rows.map(fits)));      // a short row is hardly bigger than a long one
  if (!say) spell('HELLO', -0.55, 0, 0, 3.7, 0.82, 4);
  else for (let i = rows.length - 1, y = STEP; i >= 0; i--) {
    const z = -0.55 - 0.5 * (rows.length - 1 - i), { size, half } = spell(rows[i], 0, y, z, 3.9, largest, 4 + i), w = Math.max(1.25, half + 0.2);
    scene.add(piece(sd.box(0, y / 2, z, w, y / 2, 0.25, 0.07), [-w - 0.1, 0, z - 0.33, w + 0.1, y + 0.04, z + 0.33], 0xe6cfa6, { seed: 14 + i, dents: 4 }));
    broad = Math.max(broad, w); top = y + size; y = top + 0.14;
  }
  const base = letters.map((l) => l.position.y), beatApart = Math.min(0.2, 1.05 / Math.max(1, letters.length - 1));

  // The heart, puffy, standing at the end of the word.
  const heart = new THREE.Group(); heart.add(kit.logo(HEART, 0xe8848f, { size: 0.62, depth: 0.26, round: 0.11, seed: 5 }));
  heart.position.set(say ? 0 : 1.95, 0, say ? 0.35 : 0.12); heart.rotation.y = say ? 0 : -0.25;
  scene.add(heart);

  // In front: the sheet of clay the heart was cut from, with its heart-shaped hole, and a rolling pin.
  const cut = kit.logoShape(HEART, { size: 0.5, depth: 1 });
  const hole = (x, y, z) => cut.f(x - 1.0, 1.1 - z, y);         // the heart lying flat, its point toward us
  const sheet = piece(op.carve(0.02, sd.box(1.0, 0.035, 0.85, 0.52, 0.035, 0.36, 0.03), hole), [0.4, 0, 0.42, 1.6, 0.09, 1.28], 0xe8848f, { seed: 6, dents: 3, detail: 90, material: { detail: 1.3 } });
  scene.add(sheet);
  const pin = new THREE.Group();
  pin.add(piece(sd.capsule([-0.55, 0, 0], [0.55, 0, 0], 0.11), [-0.7, -0.13, -0.13, 0.7, 0.13, 0.13], 0xd9b07c, { seed: 7, dents: 3, lumps: 0.6, floor: null }));
  for (const s of [-1, 1]) pin.add(piece(op.blend(0.04, sd.capsule([s * 0.62, 0, 0], [s * 0.86, 0, 0], 0.05), sd.sphere(s * 0.88, 0, 0, 0.065)), [s > 0 ? 0.55 : -0.98, -0.09, -0.09, s > 0 ? 0.98 : -0.55, 0.09, 0.09], 0xa8734a, { seed: 8 + s, floor: null }));
  pin.position.set(-1.0, 0.11, 1.0); pin.rotation.y = 0.28;
  scene.add(pin);
  // A few crumbs of the colours used, left on the table.
  const crumbs = [[-2.05, 0.75, 0], [-0.3, 1.15, 1], [0.15, 0.95, 3], [2.25, 0.85, 4], [1.7, 1.25, 2]];
  crumbs.forEach(([x, z, c], i) => {
    const b = piece(sd.ellipsoid(0, 0.035, 0, 0.07, 0.04, 0.06), [-0.09, 0, -0.08, 0.09, 0.08, 0.08], COLORS[c], { seed: 20 + i, dents: 0, lumps: 0.6 });
    b.position.set(x, 0, z); b.rotation.y = i * 1.7; scene.add(b);
  });

  // Behind: a pot of modelling tools and a little cactus, paler and softer than the word.
  const pot = new THREE.Group();
  pot.add(piece(op.carve(0.03, sd.cylinder(0, 0.3, 0, 0.26, 0.3, 0.06), sd.cylinder(0, 0.62, 0, 0.2, 0.3, 0.05)), [-0.32, 0, -0.32, 0.32, 0.64, 0.32], 0x8fb3c4, { seed: 9, material: { detail: 0.8 } }));
  [[0.08, 0.12, 0.98, 0xd8c39a], [-0.1, -0.03, 0.85, 0xcfa77a], [0.0, -0.1, 1.08, 0xe0cfae]].forEach(([dx, dz, top, c], i) => {
    const tool = piece(op.blend(0.03, sd.capsule([dx * 0.4, 0.3, dz * 0.4], [dx, top, dz], 0.035), sd.ellipsoid(dx, top + 0.05, dz, 0.05, 0.09, 0.04)), [-0.25, 0.25, -0.25, 0.25, 1.25, 0.25], c, { seed: 30 + i, dents: 0, floor: null });
    pot.add(tool);
  });
  pot.position.set(-1.2, 0, -1.9); scene.add(pot);
  const cactus = new THREE.Group();
  cactus.add(piece(sd.cylinder(0, 0.16, 0, 0.2, 0.16, 0.05), [-0.24, 0, -0.24, 0.24, 0.34, 0.24], 0xc9764f, { seed: 11 }));
  cactus.add(piece(op.blend(0.08, sd.capsule([0, 0.3, 0], [0, 0.78, 0], 0.13, 0.11), sd.capsule([0, 0.5, 0], [0.24, 0.58, 0], 0.07), sd.capsule([0.24, 0.58, 0], [0.26, 0.76, 0], 0.065)), [-0.2, 0.25, -0.2, 0.38, 0.92, 0.2], 0x6f9a5c, { seed: 12, floor: null }));
  cactus.position.set(2.45, 0, -1.55); cactus.rotation.y = -0.6; scene.add(cactus);

  // The motion: a wave of hops along the word, then the heart beats twice, then everything holds until the loop.
  const hopAt = (t, start, dur = 0.58, height = 0.3) => {
    const q = t - start;
    return q >= 0 && q < dur ? kit.hop(q, dur, height) : { y: 0, s: 1 };
  };
  const beat = (t, at) => { const q = (t - at) / 0.25; return q > 0 && q < 1 ? Math.sin(q * Math.PI) * (1 - q * 0.3) : 0; };

  return {
    star: { group: heart, ...(say ? { height: 1.5, width: 1.9, others: [[1.5, 0, 0.45, 1], [-1.5, 0, 0.45, 0.85], [-0.95, 0, 1.2, 0.6, pin], [0.95, 0, 1.2, 0.6, sheet], [-1.6, 0, 1.0, 0.4], [1.6, 0, 1.0, 0.4]], sky: broad < 1.5 ? [[-broad - 0.5, top - 0.35, -0.6, 0.6], [broad + 0.5, top - 0.6, -0.6, 0.55]] : [], away: [pot, cactus], view: { target: [0, top / 2 + 0.2, 0], dir: [0, 0.2, 1], width: 4.5, height: top + 1.4 } }
      : { height: 1.5, width: 1.05, view: { target: [0.02, 1.0, 0.15], dir: [0, 0.26, 1], width: 4.8, height: 2.9 } }),
      beats: [[2, 'look', true], [18, 'go'], [46, 'wave'], [57, 'dance']] },   // who can be recast: see starring() in doodle.js
    resize: fit,
    update(t) {
      letters.forEach((l, i) => {
        const start = 0.25 + i * beatApart, h = hopAt(t, start);
        l.position.y = base[i] + h.y; kit.squash(l, h.s);
        // A small lean in the air, the way the hop throws it, back upright on landing.
        const q = (t - start) / 0.58;
        l.rotation.z = q > 0.18 && q < 0.72 ? Math.sin(((q - 0.18) / 0.54) * Math.PI) * 0.09 * (i % 2 ? 1 : -1) : 0;
      });
      const b = beat(t, 1.75) + 0.8 * beat(t, 2.08);
      heart.scale.set(1 + 0.13 * b, 1 + 0.16 * b, 1 + 0.1 * b);
    },
  };
}
