// "A frog hopping between lily pads on a little clay pond, stop-motion, seamless loop."
// Shows: a character with squash and stretch along a hop path, a patch (belly) skinned onto a body, carved
// details (mouth, pad notches, leaf veins), replacement-style ripples, and a set dressed in depth: blurred
// reeds in the foreground, the pond in the middle, a bank of flowers and pebbles, soft hills at the back.

export const meta = {
  size: [1280, 720], seconds: 4.5, fps: 12, light: 'morning',
  set: { backdrop: 0xcfe2ea, size: 10, back: 7, shadowSize: 4.2 },
  lens: { focus: 0.42, band: 0.22, blur: 3 },
  recast: { sky: 0x2f93d8, lens: { vignette: 0.08, blur: 2, focus: 0.52, band: 0.4 } },          // with somebody's drawing in the lead: a brighter day
};

export function build({ THREE, kit, scene, camera, aspect }) {
  const { sd, op, piece, eye, clay } = kit;
  // Frame the frog's pads for any screen shape; the pond and bank run out past the edges of the shot.
  const fit = (a) => kit.frame(camera, a, { target: a >= 1 ? [0, 0.42, 0.15] : [0, 0.4, -0.45], dir: [0, 0.36, 1], tallDir: [0, 0.75, 1], width: a >= 1 ? 5.8 : 3.4, height: 3.0, fov: 30, tallFov: 36 });
  fit(aspect);

  // --- The ground: a lawn of green clay laid over the table, darker toward the back where the hills start.
  const lawnGeo = new THREE.PlaneGeometry(30, 17, 80, 48).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const lc = new Float32Array(lawnGeo.attributes.position.count * 3);
  for (let i = 0; i < lawnGeo.attributes.position.count; i++) {
    const z = lawnGeo.attributes.position.getZ(i), a = 0.84 + 0.16 * Math.min(1, Math.max(0, (z + 6) / 5));
    lc[i * 3] = a; lc[i * 3 + 1] = a; lc[i * 3 + 2] = a * 0.97;
  }
  lawnGeo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lawn = new THREE.Mesh(lawnGeo, clay(0xa3c466, { scale: 2.2, detail: 1.3, prints: 0.3, shine: 0.15, vertexColors: true }));
  lawn.position.y = 0.004; lawn.receiveShadow = true; scene.add(lawn);

  // Soft hills behind, sitting on the far edge of the lawn: out of focus, they give the set depth.
  // Far hills are paler and bluer, as distance does to colour; near ones are warmer. A few lollipop trees on top.
  const hillMat = [0xa9c6a6, 0xb7cf8a, 0x93b872].map((c) => clay(c, { scale: 1.2, detail: 0.8, shine: 0.1, boil: 0.002, wax: 0.5 }));
  const hillGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const hills = [[-7.5, -8.4, 5.2, 0.95, 0], [-0.8, -9.0, 5.6, 1.15, 0], [6.2, -8.6, 5.0, 1.0, 0], [-4.4, -7.0, 3.8, 0.62, 1], [3.4, -6.9, 4.0, 0.7, 2], [10, -7.4, 3.6, 0.75, 1]];
  hills.forEach(([x, z, r, h, m]) => { const hill = new THREE.Mesh(hillGeo, hillMat[m]); hill.scale.set(r, h, r * 0.55); hill.position.set(x, 0, z); scene.add(hill); });
  const trunkMat = clay(0x8a6447, { scale: 3, shine: 0.1 }), crownMat = [0x6f9e55, 0x86ad5c, 0x5e8f52].map((c) => clay(c, { scale: 2.4, shine: 0.1, wax: 0.6 }));
  [[-4.9, -7.2, 0.3, 0], [-4.35, -7.4, 0.32, 1], [3.0, -7.3, 0.38, 2], [4.6, -7.5, 0.3, 0]].forEach(([x, z, y, m], i) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 10), trunkMat); t.position.set(x, y + 0.2, z); scene.add(t);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.27 + (i % 2) * 0.06, 28, 18), crownMat[m]); c.scale.y = 1.15; c.position.set(x, y + 0.55, z); scene.add(c);
  });

  // --- The pond: a slab of blue clay with an uneven, hand-cut outline, sunk into a rolled rim of mud.
  const edge = (a) => 2.62 * (1 + 0.07 * Math.sin(2 * a + 0.6) + 0.045 * Math.sin(3 * a + 2.1) + 0.025 * Math.sin(5 * a + 0.3));
  const SX = 1.25, SZ = 0.78;
  const pond = (x, y, z) => Math.max(Math.hypot(x, z) - edge(Math.atan2(z, x)), Math.abs(y - 0.05) - 0.06);
  const water = piece(pond, [-3, -0.05, -3, 3, 0.2, 3], 0x5fb3c9, { seed: 31, lumps: 0.6, dents: 4, detail: 22, material: { scale: 2.5, detail: 1.4, prints: 0.3, shine: 0.75 } });
  water.scale.set(SX, 1, SZ); scene.add(water);
  // The rim is one rolled snake of brown clay laid round the water, the way you'd make it by hand.
  const rimPts = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = edge(a) + 0.02; rimPts.push([Math.cos(a) * r, 0.08 + 0.015 * Math.sin(a * 5), Math.sin(a) * r]); }
  const rim = piece(sd.coil(rimPts, 0.17, 0.17), [-3.3, -0.12, -3.3, 3.3, 0.3, 3.3], 0x8a6a4f, { seed: 32, lumps: 1.5, dents: 10, detail: 34 });
  rim.scale.set(SX, 1, SZ); scene.add(rim);
  const bank = (a, out) => { const r = edge(a) + 0.2 + out; return [Math.cos(a) * r * SX, Math.sin(a) * r * SZ]; };
  // Swirl strokes pressed into the water's top: thin pale coils lying flat.
  const swirlMat = clay(0x8fd0dc, { shine: 0.8, detail: 0.6, vertexColors: true });
  for (let n = 0; n < 7; n++) {
    const cx = Math.cos(n * 2.4) * (0.6 + (n % 3) * 0.55) * 1.25, cz = Math.sin(n * 2.4) * (0.5 + (n % 3) * 0.45) * 0.78, pts = [];
    const r0 = 0.12 + (n % 3) * 0.04;
    for (let i = 0; i <= 10; i++) { const a = i * 0.42 + n; pts.push([Math.cos(a) * r0 * (1 + i * 0.09), 0, Math.sin(a) * r0 * (1 + i * 0.09)]); }
    const s = piece(sd.coil(pts, 0.022, 0.012), [-0.4, -0.05, -0.4, 0.4, 0.05, 0.4], swirlMat, { seed: 40 + n, lumps: 0.3, dents: 0, detail: 70, floor: null });
    s.position.set(cx, 0.105, cz); scene.add(s);
  }

  // --- Lily pads: flattened discs with a notch and carved veins.
  const padShape = (r) => {
    let f = sd.cylinder(0, 0, 0, r, 0.035, 0.03);
    f = op.carve(0.03, f, op.rotateY(sd.box(r * 0.7, 0, 0, r * 0.7, 0.2, 0.06, 0.02), 0));
    for (let i = 0; i < 6; i++) { const a = 0.6 + i * 0.95; f = op.carve(0.02, f, sd.capsule([0, 0.04, 0], [Math.cos(a) * r * 0.8, 0.04, Math.sin(a) * r * 0.8], 0.012)); }
    return f;
  };
  const PADS = [[-1.6, 0.3, 0.52, 0.4], [-0.1, -0.75, 0.6, 2.1], [1.55, 0.2, 0.52, 4.0], [0.05, 0.95, 0.5, 1.0], [-2.25, -0.75, 0.36, 5.1], [2.35, -0.85, 0.34, 3.0]];
  const pads = PADS.map(([x, z, r, rot], i) => {
    const p = piece(padShape(r), [-r - 0.1, -0.08, -r - 0.1, r + 0.1, 0.08, r + 0.1], i % 2 ? 0x6cae4f : 0x7dbd5a, { seed: 50 + i, lumps: 0.8, dents: 3, detail: 60, floor: null });
    p.position.set(x, 0.14, z); p.rotation.y = rot; scene.add(p); return p;
  });

  // A lotus flower on the back pad: rings of pointed petals round a yellow heart.
  const lotus = new THREE.Group();
  const petal = (len) => op.blend(0.04, sd.ellipsoid(0, len * 0.5, 0, len * 0.26, len * 0.5, len * 0.12), sd.drop(0, len * 0.7, 0, len * 0.12, 0.01, len * 0.38));
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
    const len = ring ? 0.26 : 0.34, p = piece(petal(len), [-0.15, -0.02, -0.08, 0.15, len + 0.05, 0.08], ring ? 0xf7c6d4 : 0xee9ab4, { seed: 70 + ring * 10 + i, lumps: 0.4, dents: 0, detail: 90, floor: null });
    const a = i / 7 * Math.PI * 2 + ring * 0.45;
    p.position.set(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05); p.rotation.set(0, -a + Math.PI / 2, 0); p.rotateX(ring ? 0.35 : 0.75);
    lotus.add(p);
  }
  lotus.add(piece(sd.sphere(0, 0.1, 0, 0.08), [-0.12, -0.02, -0.12, 0.12, 0.22, 0.12], 0xf2c84b, { seed: 90, dents: 0, detail: 90, floor: null }));
  lotus.position.set(-0.1, 0.16, -0.75); scene.add(lotus);

  // --- Reeds and cattails in clumps round the bank: tall coils, slightly bent, brown seed heads.
  const reed = (x, z, h, lean, i, withHead = true) => {
    const stem = piece(sd.coil([[0, 0, 0], [lean * 0.3, h * 0.5, 0], [lean, h, 0.02]], 0.04, 0.024), [-0.35, -0.05, -0.2, 0.35, h + 0.1, 0.2], 0x5f9a45, { seed: 100 + i, lumps: 0.5, dents: 0, detail: 56 });
    stem.position.set(x, 0, z); scene.add(stem);
    if (withHead) {
      const head = piece(sd.capsule([0, 0, 0], [0, 0.34, 0], 0.075, 0.07), [-0.1, -0.1, -0.1, 0.1, 0.44, 0.1], 0x7a4b2e, { seed: 120 + i, dents: 1, detail: 76, floor: null });
      head.position.set(x + lean * 0.95, h - 0.44, z); head.rotation.z = -lean * 0.5; scene.add(head);
    }
    const leaf = piece(op.intersect(sd.ellipsoid(0, h * 0.35, 0, 0.1, h * 0.38, 0.03), sd.box(0, h * 0.35, 0, 0.2, h * 0.4, 0.2, 0.01)), [-0.15, -0.05, -0.08, 0.15, h * 0.75, 0.08], 0x75b257, { seed: 140 + i, lumps: 0.4, dents: 0, detail: 56 });
    leaf.position.set(x + 0.09, 0, z + 0.05); leaf.rotation.set(0.05, i, -0.25 - lean * 0.4); scene.add(leaf);
  };
  // clumps at the back left and back right of the bank
  [[-1.95, -0.2, 1.5, -0.12, 1], [-1.72, -0.05, 1.15, 0.1, 0], [-1.5, -0.22, 1.75, 0.16, 1], [-2.15, -0.38, 1.25, -0.2, 0]].forEach(([a, o, h, l, w], i) => { const [x, z] = bank(a, o); reed(x, z, h, l, i, w); });
  [[-0.95, -0.1, 1.6, 0.14, 1], [-0.75, 0.05, 1.2, -0.1, 0], [-0.62, -0.15, 1.42, 0.2, 1]].forEach(([a, o, h, l, w], i) => { const [x, z] = bank(a, o); reed(x, z, h, l, i + 4, w); });

  // --- The bank: pebbles, daisies and grass tufts. Sculpt a few of each and clone them round the rim.
  const pebbles = [0, 1, 2].map((k) => piece(sd.ellipsoid(0, 0.06, 0, 0.13 - k * 0.025, 0.07 - k * 0.01, 0.1 - k * 0.02), [-0.16, -0.02, -0.13, 0.16, 0.16, 0.13], [0xb9ad9c, 0x9b9184, 0xcdc2b0][k], { seed: 200 + k, lumps: 1.2, dents: 1, detail: 70 }));
  const tufts = [0, 1].map((k) => piece(op.union(...[0, 1, 2, 3].map((j) => { const a = j * 1.7 + k, l = 0.22 + ((j + k) % 3) * 0.07; return sd.capsule([Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], [Math.cos(a) * 0.12, l, Math.sin(a) * 0.12], 0.035, 0.012); })), [-0.2, -0.02, -0.2, 0.2, 0.4, 0.2], [0x6aa444, 0x7db552][k], { seed: 210 + k, lumps: 0.3, dents: 0, detail: 80 }));
  const daisy = new THREE.Group();
  daisy.add(piece(sd.coil([[0, 0, 0], [0.02, 0.12, 0], [0, 0.24, 0.01]], 0.022, 0.016), [-0.06, -0.02, -0.05, 0.06, 0.28, 0.06], 0x5a9a42, { seed: 220, lumps: 0.2, dents: 0, detail: 90 }));
  const petals = piece(op.union(...[0, 1, 2, 3, 4, 5, 6, 7].map((j) => op.rotateY(sd.ellipsoid(0.06, 0, 0, 0.048, 0.014, 0.022), j / 8 * Math.PI * 2))), [-0.13, -0.03, -0.13, 0.13, 0.03, 0.13], 0xf8f3ea, { seed: 221, lumps: 0.2, dents: 0, detail: 110, floor: null });
  petals.position.y = 0.25; daisy.add(petals);
  const heart = piece(sd.ellipsoid(0, 0, 0, 0.035, 0.022, 0.035), [-0.05, -0.03, -0.05, 0.05, 0.03, 0.05], 0xf2c13a, { seed: 222, dents: 0, detail: 120, floor: null });
  heart.position.y = 0.265; daisy.add(heart);
  const place = (src, x, z, s, ry) => { const m = src.clone(); m.position.set(x, 0, z); m.scale.setScalar(s); m.rotation.y = ry; scene.add(m); return m; };
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI + i / 26 * Math.PI * 2 + Math.sin(i * 5.1) * 0.08, [x, z] = bank(a, 0.05 + ((i * 7) % 5) * 0.12), r = i * 2.39;
    if (z > 1.75) continue;   // the front of the bank sits under the lens; leave it clear
    if (i % 3 === 0) place(pebbles[i % 3], x, z, 0.9 + (i % 4) * 0.2, r);
    else if (i % 3 === 1) place(tufts[i % 2], x, z, 1 + (i % 3) * 0.25, r);
    else if (z > -1.4 || i % 2) place(daisy, x, z, 0.9 + (i % 4) * 0.12, r);
  }

  // Foreground: big grass tufts and a daisy or two right under the lens, at the two bottom corners. They blur into
  // soft green shapes, so the eye reads the pond through them as if peeking from the grass. Clones cost nothing.
  [[-2.6, 2.15, 3.2, 0.3], [-2.05, 2.35, 2.7, 1.9], [-1.5, 2.45, 2.0, 4.0], [-3.0, 1.95, 2.6, 2.7], [2.55, 2.15, 3.0, 1.1], [2.0, 2.4, 2.5, 3.3], [2.95, 1.9, 2.6, 5.2], [1.45, 2.5, 1.9, 0.7]]
    .forEach(([x, z, sc, r], k) => place(tufts[k % 2], x, z, sc, r));
  [[-2.3, 2.0, 2.2, 0.4], [2.3, 2.05, 2.0, 2.1], [-1.75, 2.55, 1.8, 1.2]].forEach(([x, z, sc, r]) => place(daisy, x, z, sc, r));

  // A dragonfly that patrols the pond: a thin blue body and two pairs of wings that flick on alternate frames.
  const fly = new THREE.Group();
  fly.add(piece(sd.coil([[0, 0, -0.2], [0, 0.005, 0], [0, 0, 0.1]], 0.022, 0.012), [-0.05, -0.05, -0.25, 0.05, 0.05, 0.15], 0x2f7fb8, { seed: 230, lumps: 0.1, dents: 0, detail: 120, floor: null }));
  const flyEyes = piece(op.union(sd.sphere(-0.022, 0.01, 0.115, 0.026), sd.sphere(0.022, 0.01, 0.115, 0.026)), [-0.06, -0.03, 0.07, 0.06, 0.05, 0.16], 0x1d4f7a, { seed: 231, lumps: 0, dents: 0, detail: 140, floor: null });
  fly.add(flyEyes);
  const wingMat = clay(0xdcecf2, { shine: 0.9, detail: 0.3, prints: 0, boil: 0.001, wax: 0.4 });
  wingMat.transparent = true; wingMat.opacity = 0.75;
  const wingGeo = new THREE.SphereGeometry(1, 24, 8); wingGeo.scale(0.15, 0.006, 0.035);
  const wings = [];
  for (const [s, z] of [[-1, 0.05], [1, 0.05], [-1, -0.01], [1, -0.01]]) { const w = new THREE.Mesh(wingGeo, wingMat); w.position.set(s * 0.15, 0.02, z); wings.push([w, s]); fly.add(w); }
  fly.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  fly.scale.setScalar(1.7); scene.add(fly);

  // --- The frog. Origin at its feet; faces +z.
  const frog = new THREE.Group();
  const torso = op.blend(0.12, sd.ellipsoid(0, 0.3, 0, 0.36, 0.27, 0.33), sd.ellipsoid(0, 0.44, 0.12, 0.3, 0.2, 0.25));
  const bodyF = op.blend(0.08, torso,
    sd.ellipsoid(-0.17, 0.6, 0.16, 0.12, 0.11, 0.11), sd.ellipsoid(0.17, 0.6, 0.16, 0.12, 0.11, 0.11),   // eye bumps
    sd.capsule([-0.28, 0.14, -0.08], [-0.44, 0.06, 0.12], 0.11, 0.08), sd.capsule([0.28, 0.14, -0.08], [0.44, 0.06, 0.12], 0.11, 0.08), // thighs
    sd.capsule([-0.2, 0.25, 0.22], [-0.24, 0.04, 0.32], 0.06, 0.045), sd.capsule([0.2, 0.25, 0.22], [0.24, 0.04, 0.32], 0.06, 0.045));   // arms
  const mouth = sd.coil([[-0.2, 0.42, 0.3], [-0.1, 0.385, 0.37], [0, 0.378, 0.385], [0.1, 0.385, 0.37], [0.2, 0.42, 0.3]], 0.016);
  const frogBody = piece(op.carve(0.02, bodyF, mouth), [-0.62, -0.05, -0.5, 0.62, 0.8, 0.6], 0x6fbf4a, { seed: 160, dents: 2, detail: 64 });
  const belly = piece(op.skin(torso, sd.ellipsoid(0, 0.17, 0.3, 0.24, 0.17, 0.3), 0.03, 0.04), [-0.4, -0.02, 0, 0.4, 0.55, 0.5], 0xd9eaa2, { seed: 161, lumps: 0.4, dents: 0, detail: 64 });
  const feet = piece(op.union(sd.ellipsoid(-0.42, 0.03, 0.2, 0.13, 0.04, 0.1), sd.ellipsoid(0.42, 0.03, 0.2, 0.13, 0.04, 0.1), sd.ellipsoid(-0.25, 0.03, 0.36, 0.08, 0.035, 0.07), sd.ellipsoid(0.25, 0.03, 0.36, 0.08, 0.035, 0.07)), [-0.6, -0.03, -0.05, 0.6, 0.1, 0.5], 0x5aa83a, { seed: 162, dents: 0, detail: 70 });
  const cheeks = piece(op.union(sd.ellipsoid(-0.24, 0.42, 0.27, 0.055, 0.035, 0.02), sd.ellipsoid(0.24, 0.42, 0.27, 0.055, 0.035, 0.02)), [-0.35, 0.35, 0.2, 0.35, 0.5, 0.33], 0xf28c8c, { seed: 163, lumps: 0.2, dents: 0, detail: 120, floor: null });
  frog.add(frogBody, belly, feet, cheeks);
  const eyes = [-1, 1].map((s) => { const e = eye(0.1); e.position.set(s * 0.17, 0.66, 0.2); e.rotation.y = s * 0.2; frog.add(e); return e; });
  scene.add(frog);

  // Ripple rings that spread where the frog lands: replacement pieces, swapped each frame like real stop motion.
  const rippleMat = clay(0x9fd6e0, { shine: 0.9, detail: 0.4, boil: 0.002 });
  const ringGeo = new THREE.TorusGeometry(1, 0.03, 10, 96).rotateX(Math.PI / 2).scale(1, 0.5, 1);
  const ripples = [0, 1].map(() => { const m = new THREE.Mesh(ringGeo, rippleMat); m.receiveShadow = true; scene.add(m); return m; });

  // The hop loop: front-left pad -> front pad -> right pad -> back to the start (4.5 s, seamless at 12 fps).
  // Between hops the frog sits facing the camera, then turns toward the next pad (anticipation) and crouches.
  const route = [0, 3, 2];
  const padTop = (i) => new THREE.Vector3(PADS[i][0], 0.18, PADS[i][1]);
  const HOP = 1.5;
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  return {
    star: { group: frog, away: [fly], height: 1.35, width: 1.15, follow: 0.42, view: { target: [0, 0.85, 0], dir: [0, 0.34, 1], width: 4.2, height: 3.2, fov: 30 }, others: [[0.74, 0.18, -0.7, 0.8], [-0.8, 0.18, -0.7, 0.8], [-1.6, 0.16, -1.75, 0.85], [1.5, 0.16, -1.75, 0.85], [-1.55, 0.1, 0.75, 0.5], [1.6, 0.1, 0.75, 0.5]], sky: [[-1.35, 1.75, -1.2, 0.75], [1.4, 1.8, -1.2, 0.7], [0.1, 2.05, -1.6, 0.6]],
      dress() { [[4, 0.74, -0.7], [5, -0.8, -0.7], [1, 0, -1.55]].forEach(([i, x, z]) => { const dx = x - pads[i].position.x, dz = z - pads[i].position.z; for (const o of i === 1 ? [pads[1], lotus] : [pads[i]]) { o.position.x += dx; o.position.z += dz; } if (i > 1) pads[i].scale.setScalar(1.15); }); } },     // the friends' pads lie in the gaps between the lead's three
        // who can be recast: see starring() in doodle.js
    resize: fit,
    update(t, frame) {
      // The dragonfly: a figure of eight over the back of the pond, one lap per loop, wings on alternate frames.
      const u = t / 4.5 * Math.PI * 2;
      fly.position.set(1.5 * Math.sin(u), 0.92 + 0.1 * Math.sin(2 * u), -0.2 + 0.35 * Math.sin(2 * u));
      fly.rotation.y = Math.atan2(1.6 * Math.cos(u), 0.9 * Math.cos(2 * u)); fly.rotation.z = -0.25 * Math.cos(u);
      for (const [w, s] of wings) w.rotation.z = s * (frame % 2 ? 0.35 : -0.15);

      const k = Math.floor(t / HOP) % route.length, p = (t % HOP) / HOP;
      const a = padTop(route[k]), b = padTop(route[(k + 1) % route.length]);
      const air = Math.min(Math.max((p - 0.45) / 0.35, 0), 1), e = kit.ease.inOut(air);
      frog.position.lerpVectors(a, b, e);
      frog.position.y += Math.sin(air * Math.PI) * 0.7;
      const face = Math.atan2(b.x - a.x, b.z - a.z);
      // 0..0.2 settle facing the camera, 0.2..0.38 turn toward the next pad, then hop, land, turn back.
      let yaw = 0;
      if (p >= 0.2 && p < 0.38) yaw = angDiff(0, face) * kit.ease.inOut((p - 0.2) / 0.18);
      else if (p >= 0.38 && p < 0.92) yaw = angDiff(0, face);
      else if (p >= 0.92) yaw = angDiff(0, face) * (1 - kit.ease.out((p - 0.92) / 0.08));
      frog.rotation.y = yaw;
      let s = 1;
      if (p > 0.32 && p < 0.45) s = 1 - 0.26 * Math.sin((p - 0.32) / 0.13 * Math.PI / 2);      // crouch
      else if (air > 0 && air < 1) s = 1 + 0.24 * Math.sin(air * Math.PI) * (air < 0.5 ? 1 : 0.5);   // stretch
      else if (p >= 0.8 && p < 0.92) s = 1 - 0.28 * Math.sin((p - 0.8) / 0.12 * Math.PI);       // land
      kit.squash(frog, s);
      frog.rotation.x = air > 0 && air < 1 ? (air - 0.5) * 0.6 : 0;
      // ripples: one where it took off, one where it landed
      const rings = [[a, p - 0.45], [p >= 0.8 ? b : a, p >= 0.8 ? p - 0.8 : p + 0.2]];
      ripples.forEach((m, i) => {
        const [c, g] = rings[i];
        if (g < 0) { m.visible = false; return; }
        m.visible = g < 0.5;
        const r = 0.45 + g * 1.3;
        m.position.set(c.x, 0.11, c.z); m.scale.set(r, 1, r);
      });
    },
  };
}
