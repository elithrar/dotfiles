// "A clay snail on a mossy log in a little wood pokes out its eye stalks and looks around, then tucks them back. A 4 second loop for a reel."
// Shows: a log as one rotated cylinder with carved bark, a moss patch and an end-grain face pressed on as skins,
// a spiral shell stood upright, eye stalks that grow and shrink on twos, and a look, a blink and a settle.
// Around it, a wood in three layers: leaf litter and clover in front, the log in the focus band, and ferns and
// paler tree trunks behind, so the set reads as a place and not a prop on a table.
export const meta = {
  size: [1080, 1920], seconds: 4, light: 'morning',
  set: { backdrop: 0xd4e0c6, size: 8, back: 5, shadowSize: 2.8 },
  lens: { focus: 0.6, band: 0.13, blur: 3.6 },
};

export function build({ THREE, kit, scene, camera, aspect }) {
  const { sd, op, piece, eye } = kit;
  // Everything sits in one group turned so the log runs diagonally away to the left and the snail faces us.
  const world = new THREE.Group(); world.rotation.y = -0.38; scene.add(world);
  const fit = (a) => kit.frame(camera, a, { target: a >= 1 ? [0.25, 0.7, 0.1] : [0.2, 0.78, 0.1], dir: [0.1, 0.5, 1], tallDir: [0.05, 0.62, 1],
    width: a >= 1 ? 3.9 : 1.75, height: 2.0, fov: 30, tallFov: 32 });
  fit(aspect);

  // --- The log: a cylinder laid along x, bark grooves carved along it, cut flat where it rests on the floor.
  const R = 0.42, HALF = 1.25, Y = 0.4;
  const trunk = op.move(op.rotateZ(sd.cylinder(0, 0, 0, R, HALF, 0.09), Math.PI / 2), 0, Y, 0);
  // Eleven grooves run along it. Each point only needs the two grooves either side of its angle round the log,
  // so look those up instead of testing all eleven: the log sculpts several times faster.
  const grooves = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.3, pts = [];
    for (let k = 0; k <= 8; k++) { const x = -HALF + 0.12 + k * (2 * HALF - 0.24) / 8, w = a + 0.05 * Math.sin(k * 1.7 + i); pts.push([x, Y + Math.sin(w) * (R + 0.005), Math.cos(w) * (R + 0.005)]); }
    grooves.push(sd.coil(pts, 0.022, 0.016));
  }
  const nearestGrooves = (x, y, z) => {
    const u = ((Math.atan2(y - Y, z) - 0.3) / (Math.PI * 2) * 11 % 11 + 11) % 11, i = Math.floor(u);
    return Math.min(grooves[i](x, y, z), grooves[(i + 1) % 11](x, y, z));
  };
  const bark = op.carve(0.025, trunk, nearestGrooves);
  const logF = op.intersect(bark, sd.box(0, 0.5, 0, 2, 0.5, 1, 0.01));     // flat underneath: y >= 0
  const log = piece(logF, [-HALF - 0.1, -0.04, -R - 0.12, HALF + 0.1, Y + R + 0.1, R + 0.12], 0x8a5a3c, { seed: 11, lumps: 1.2, dents: 4, detail: 64 });
  world.add(log);

  // End grain on the right end: a pale disc pressed on, with a darker rolled spiral for the rings.
  const endRegion = sd.box(HALF + 0.05, Y, 0, 0.12, R + 0.1, R + 0.1, 0.02);
  const grain = piece(op.skin(trunk, endRegion, 0.025, 0.02), [HALF - 0.12, Y - R - 0.08, -R - 0.08, HALF + 0.12, Y + R + 0.08, R + 0.08], 0xe2c08c, { seed: 12, lumps: 0.4, dents: 0, detail: 90, floor: null });
  const ringsF = op.move(op.rotateZ(sd.spiral(0, 0, 0, 0.04, 0.3, 0.016, 0.03), -Math.PI / 2), HALF + 0.035, Y, 0);
  const rings = piece(ringsF, [HALF - 0.02, Y - 0.38, -0.38, HALF + 0.08, Y + 0.38, 0.38], 0xb7864f, { seed: 13, lumps: 0.3, dents: 0, detail: 140, floor: null });
  world.add(grain, rings);

  // Moss: a soft green skin over the top of the log, in three overlapping patches, rougher than the bark.
  const mossRegion = op.union(sd.ellipsoid(-0.55, Y + R, 0.05, 0.55, 0.22, 0.32), sd.ellipsoid(0.15, Y + R, -0.05, 0.45, 0.2, 0.3), sd.ellipsoid(0.75, Y + R - 0.05, 0.12, 0.3, 0.2, 0.26));
  // Real moss is a mat of tiny cushions, so the skin is pushed in and out by a fine noise: it catches the light
  // in little bumps instead of reading as a flat green sheet. A deeper olive keeps it from glowing.
  const mossSkin = op.skin(trunk, mossRegion, 0.05, 0.04);
  const mossF = (x, y, z) => mossSkin(x, y, z) - 0.014 * (kit.noise3(x * 18, y * 18, z * 18, 5) + 0.5 * kit.noise3(x * 41, y * 41, z * 41, 6));
  const moss = piece(mossF, [-1.15, Y + 0.1, -R - 0.06, 1.1, Y + R + 0.12, R + 0.06], 0x5f8c38, { seed: 14, lumps: 1.2, dents: 3, detail: 90, floor: null, material: { detail: 1.6, prints: 0.1, shine: 0.1 } });
  world.add(moss);

  // Two little mushrooms growing at the foot of the log.
  const mushroom = (h, capR, seed, capColor = 0xe08a4f) => {
    const g = new THREE.Group();
    g.add(piece(sd.capsule([0, 0, 0], [0, h, 0], 0.035, 0.028), [-0.06, -0.05, -0.06, 0.06, h + 0.05, 0.06], 0xf1e4cc, { seed, dents: 0, lumps: 0.4, detail: 140, floor: null }));
    const cap = op.carve(0.02, sd.ellipsoid(0, h, 0, capR, capR * 0.6, capR), sd.ellipsoid(0, h - capR * 0.45, 0, capR * 1.1, capR * 0.45, capR * 1.1));
    g.add(piece(cap, [-capR - 0.04, h - capR * 0.5, -capR - 0.04, capR + 0.04, h + capR * 0.7, capR + 0.04], capColor, { seed: seed + 1, dents: 1, lumps: 0.6, detail: 140, floor: null }));
    return g;
  };
  const m1 = mushroom(0.2, 0.11, 20), m2 = mushroom(0.13, 0.08, 22);
  m1.position.set(-0.55, 0, R + 0.16); m1.rotation.set(0.1, 0, 0.12);
  m2.position.set(-0.32, 0, R + 0.3); m2.rotation.set(0.05, 0, -0.18);
  world.add(m1, m2);

  // --- The forest floor: leaf litter laid over the table, with greener mossy patches. A plane of clay
  // with vertex colours is far cheaper than sculpting the ground, and the clay shader still gives it a surface.
  const { clay, noise3 } = kit;
  const floorGeo = new THREE.PlaneGeometry(22, 12, 110, 60).rotateX(-Math.PI / 2).translate(0, 0, 0.2);
  const fc = new Float32Array(floorGeo.attributes.position.count * 3);
  for (let i = 0; i < floorGeo.attributes.position.count; i++) {
    const x = floorGeo.attributes.position.getX(i), z = floorGeo.attributes.position.getZ(i);
    const g = Math.min(1, Math.max(0, (noise3(x * 0.55, 0, z * 0.55, 7) - 0.36) * 3.2));   // 0 = soil, 1 = moss
    const v = 0.92 + 0.08 * noise3(x * 2.3, 1, z * 2.3, 8);
    fc[i * 3] = (1 - 0.4 * g) * v; fc[i * 3 + 1] = (1 + 0.04 * g) * v; fc[i * 3 + 2] = (1 - 0.42 * g) * v;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  const forestFloor = new THREE.Mesh(floorGeo, clay(0x9a8862, { scale: 2.6, detail: 1.4, prints: 0.3, shine: 0.12, vertexColors: true }));
  forestFloor.position.y = 0.004; forestFloor.receiveShadow = true; scene.add(forestFloor);

  // Behind the log: tree trunks and ferns, well out of focus. Farther trunks are paler and bluer, as distance
  // does to colour, so the set reads as a wood that goes on, not a wall a metre away.
  const barkMats = [0x7e5d47, 0x93806f, 0xa59c90].map((c) => clay(c, { scale: 1.6, detail: 1.2, shine: 0.08, wax: 0.5 }));
  // One lathe for every trunk: a slight taper, and a root flare that spreads into the ground.
  const trunkGeo = new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => { const y = (i / 23) ** 1.8 * 9; return new THREE.Vector2(1 - 0.012 * y + 0.75 * Math.exp(-y / 0.3), y); }), 40);
  [[-2.9, -3.2, 0.42, 0], [2.6, -3.6, 0.5, 0], [-0.6, -5.2, 0.38, 1], [4.6, -5.6, 0.45, 1], [-5.0, -5.4, 0.5, 1], [1.4, -7.0, 0.36, 2], [-3.4, -7.6, 0.4, 2]].forEach(([x, z, r, m]) => {
    const trunk = new THREE.Mesh(trunkGeo, barkMats[m]); trunk.scale.set(r, 1, r); trunk.position.set(x, 0, z);
    trunk.castShadow = m === 0; trunk.receiveShadow = true; scene.add(trunk);
  });

  // A fern frond: a curved spine with leaflets that shrink toward the tip, sculpted once and fanned out in clumps.
  const spine = (u) => [0.95 * u, 0.62 * Math.sin(u * 2.3) * (1 - 0.25 * u), 0];
  let frondF = sd.coil([0, 0.2, 0.4, 0.6, 0.8, 1].map(spine), 0.018, 0.008);
  for (let k = 1; k <= 11; k++) {
    const u = 0.1 + k * 0.078, [x, y] = spine(u), len = 0.17 * (1 - 0.72 * (u - 0.1) / 0.86);
    for (const side of [-1, 1]) frondF = op.union(frondF, sd.ellipsoid(x + 0.02, y - 0.015, side * len * 0.75, 0.038, 0.016, len * 0.8));
  }
  const frond = piece(frondF, [-0.06, -0.06, -0.3, 1.0, 0.7, 0.3], 0x689a58, { seed: 60, lumps: 0.3, dents: 0, detail: 120, material: { wax: 0.7 } });
  const fern = (x, z, s, ry, n = 6) => {
    const g = new THREE.Group();
    for (let k = 0; k < n; k++) { const f = frond.clone(); f.rotation.set(0, (k / n) * Math.PI * 2 + 0.3 * Math.sin(k * 3), 0.12 * Math.sin(k * 5.1)); f.scale.setScalar(0.85 + 0.25 * ((k * 7) % 3) / 2); g.add(f); }
    g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
  };
  fern(-2.4, -2.7, 1.6, 0.2); fern(2.5, -3.0, 1.8, 1.1); fern(-4.2, -3.9, 2.0, 0.7); fern(0.4, -4.2, 1.5, 2.0, 5);

  // The floor in front: fallen leaves in three autumn colours, clover, grass tufts and pebbles.
  let leafF = sd.ellipsoid(0, 0.02, 0, 0.26, 0.025, 0.13);
  leafF = op.carve(0.01, leafF, sd.capsule([-0.22, 0.045, 0], [0.22, 0.045, 0], 0.008));
  const leaves = [0xe0863c, 0xc9563a, 0xe2b54a].map((c, k) => piece(leafF, [-0.3, -0.02, -0.16, 0.3, 0.07, 0.16], c, { seed: 34 + k, lumps: 0.4, dents: 1, detail: 150 }));
  [[-1.0, 0.85, 0.5, 0], [0.55, 1.25, 2.1, 1], [-1.75, 1.3, 1.2, 2], [1.75, 0.95, -0.4, 0], [-0.35, 1.75, 0.9, 2], [1.05, 1.9, 2.6, 1],
   [-2.3, 0.2, 2.2, 1], [2.4, -0.2, 0.7, 2], [-0.9, -0.9, 1.9, 0], [0.7, -1.0, 0.3, 1], [2.0, 2.4, 1.4, 0], [-1.6, 2.5, 0.2, 1]].forEach(([x, z, r, c], k) => {
    const l = leaves[c].clone(); l.position.set(x, 0, z); l.rotation.set(0.06 * Math.sin(k * 2.7), r, 0.05 * Math.cos(k * 1.9)); l.scale.setScalar(0.8 + 0.12 * (k % 4)); world.add(l);
  });
  // A thinner scatter further back, so the litter carries on into the blur.
  const rnd = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
  for (let k = 0; k < 22; k++) {
    const x = -4.6 + 9.2 * rnd(k + 1), z = -1.5 - 3.6 * rnd(k + 51);
    const c = k % 3 === 2 && x > -0.3 && x < 1.9 ? 1 : k % 3;   // no bright yellow right behind the snail's pale head
    const l = leaves[c].clone(); l.position.set(x, 0, z); l.rotation.y = k * 2.39; l.scale.setScalar(0.9 + 0.3 * ((k * 0.7) % 1)); scene.add(l);
  }

  // Clover: three heart-shaped leaflets on a stem; one patch of five, cloned.
  let cloverF = null;
  [[0, 0, 0.11], [0.07, 0.05, 0.08], [-0.06, 0.06, 0.09], [0.04, -0.07, 0.07], [-0.08, -0.04, 0.1]].forEach(([cx, cz, h]) => {
    let c = sd.capsule([cx, 0, cz], [cx, h, cz], 0.008);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094 + cx * 9, dx = Math.cos(a), dz = Math.sin(a);
      const lobe = (o) => sd.ellipsoid(cx + dx * 0.03 - dz * o, h + 0.006, cz + dz * 0.03 + dx * o, 0.022, 0.007, 0.022);
      c = op.union(c, lobe(0.014), lobe(-0.014));
    }
    cloverF = cloverF ? op.union(cloverF, c) : c;
  });
  const clover = piece(cloverF, [-0.15, -0.02, -0.14, 0.14, 0.14, 0.13], 0x6fae4c, { seed: 50, lumps: 0.2, dents: 0, detail: 220 });
  [[-1.3, 0.7, 1.3], [1.35, 1.25, 1.1], [0.2, 1.45, 1.4], [-2.0, 0.9, 1.2], [2.1, 0.45, 1.3]].forEach(([x, z, s], k) => {
    const c = clover.clone(); c.position.set(x, 0, z); c.rotation.y = k * 1.7; c.scale.setScalar(s); world.add(c);
  });

  const tuft = piece(op.union(...[0, 1, 2, 3, 4].map((k) => sd.drop(k * 0.055 - 0.11, 0, Math.sin(k * 2.1) * 0.04, 0.045, 0.014, 0.12 + (k % 2) * 0.06))), [-0.17, -0.02, -0.09, 0.17, 0.25, 0.09], 0x8cc05a, { seed: 30, lumps: 0.4, dents: 0, detail: 110 });
  [[-1.55, 0.35, 0.2], [1.6, -0.1, -0.6], [-0.3, 0.75, 2.2], [0.95, 0.65, 0.9], [-2.6, -0.6, 1.1], [2.7, 1.3, 2.6]].forEach(([x, z, r], k) => {
    const t = tuft.clone(); t.position.set(x, 0, z); t.rotation.y = r; t.scale.setScalar(0.9 + 0.2 * (k % 2)); world.add(t);
  });
  const pebble = (rx, c, seed) => piece(sd.ellipsoid(0, 0.06, 0, rx, 0.07, rx * 0.75), [-rx - 0.05, -0.02, -rx, rx + 0.05, 0.16, rx], c, { seed, dents: 0, detail: 100 });
  const p1 = pebble(0.13, 0xa59886, 32), p2 = pebble(0.09, 0xc4b8a5, 33);
  p1.position.set(1.15, 0, 0.75); p2.position.set(1.38, 0, 0.62); world.add(p1, p2);

  // A toadstool by the right end of the log: a red cap with white spots pressed on, and a cluster of small
  // pale mushrooms beside it.
  const toad = new THREE.Group(), TH = 0.26, TR = 0.15;
  toad.add(piece(sd.capsule([0, 0, 0], [0, TH, 0], 0.045, 0.034), [-0.07, -0.05, -0.07, 0.07, TH + 0.05, 0.07], 0xf3e8d4, { seed: 70, dents: 0, lumps: 0.4, detail: 150, floor: null }));
  toad.add(piece(op.carve(0.02, sd.ellipsoid(0, TH, 0, TR, TR * 0.62, TR), sd.ellipsoid(0, TH - TR * 0.45, 0, TR * 1.1, TR * 0.45, TR * 1.1)), [-TR - 0.04, TH - TR * 0.5, -TR - 0.04, TR + 0.04, TH + TR * 0.72, TR + 0.04], 0xd2463a, { seed: 71, dents: 1, lumps: 0.6, detail: 130, floor: null }));
  const spots = [[0, 0.2], [1.1, 0.75], [2.3, 0.85], [3.4, 0.7], [4.5, 0.8], [5.5, 0.62], [0.5, 0.95], [2.9, 1.05], [4.0, 1.1], [5.9, 1.0]].map(([th, ph]) =>
    sd.ellipsoid(TR * Math.sin(ph) * Math.cos(th), TH + TR * 0.62 * Math.cos(ph), TR * Math.sin(ph) * Math.sin(th), 0.022, 0.012, 0.022));
  toad.add(piece(op.union(...spots), [-TR - 0.04, TH - 0.02, -TR - 0.04, TR + 0.04, TH + TR * 0.72, TR + 0.04], 0xf6f0e2, { seed: 72, dents: 0, lumps: 0.3, detail: 180, floor: null }));
  toad.position.set(1.62, 0, -0.12); toad.rotation.set(0, 0.4, -0.08); world.add(toad);
  const pale = mushroom(0.11, 0.06, 74, 0xd9b98c);
  [[1.82, 0.12, 0.9, 0.15], [1.74, 0.28, 0.7, -0.2], [1.98, 0.02, 0.6, 0.25]].forEach(([x, z, s, lean]) => { const m = pale.clone(); m.position.set(x, 0, z); m.rotation.z = lean; m.scale.setScalar(s); world.add(m); });

  // --- The snail. Its origin is on the log's top line, under the middle of its foot.
  const snail = new THREE.Group(); snail.position.set(0.15, Y + R + 0.03, 0.02); world.add(snail);
  const footShape = op.blend(0.06, sd.capsule([-0.34, 0.05, 0], [0.24, 0.07, 0], 0.07, 0.09), sd.ellipsoid(0.3, 0.13, 0, 0.11, 0.11, 0.1));
  const mouth = sd.capsule([0.395, 0.1, -0.035], [0.395, 0.1, 0.035], 0.012);
  const bodyF = op.intersect(op.carve(0.015, footShape, mouth), sd.box(0, 0.25, 0, 0.6, 0.25, 0.3, 0.01));
  const body = piece(bodyF, [-0.45, -0.02, -0.16, 0.45, 0.28, 0.16], 0xe2cf9f, { seed: 40, lumps: 0.6, dents: 1, detail: 130, floor: 0 });
  const bodyPivot = new THREE.Group(); bodyPivot.add(body); snail.add(bodyPivot);

  // The shell: a rolled spiral of clay stood upright on the snail's back.
  const shellF = op.scale(op.rotateX(sd.spiral(0, 0, 0, 0.03, 0.25, 0.058, 0), Math.PI / 2), 1, 1, 1.35);
  const shell = piece(shellF, [-0.34, -0.34, -0.14, 0.34, 0.34, 0.14], 0xc8693a, { seed: 41, lumps: 0.6, dents: 2, detail: 120, floor: null });
  shell.position.set(-0.1, 0.32, 0); shell.rotation.z = 0.12;
  snail.add(shell);

  // Eye stalks: each a coil standing on the head, with an eye on the tip. They grow and shrink by scale on twos.
  const STALK = 0.24;
  const stalkPiece = piece(sd.capsule([0, 0, 0], [0, STALK, 0], 0.028, 0.022), [-0.05, -0.04, -0.05, 0.05, STALK + 0.04, 0.05], 0xe2cf9f, { seed: 42, dents: 0, lumps: 0.3, detail: 180, floor: null });
  const head = new THREE.Group(); head.position.set(0.31, 0.18, 0); snail.add(head);
  const stalks = [-1, 1].map((s) => {
    const pivot = new THREE.Group(); pivot.position.set(0.02, 0, s * 0.06); pivot.rotation.set(-s * 0.38, 0, -0.25);
    const stem = stalkPiece.clone(); pivot.add(stem);
    const e = eye(0.062); e.rotation.y = Math.PI / 2 - s * 0.15; pivot.add(e);
    head.add(pivot);
    return { pivot, stem, eye: e };
  });

  // Poses, in seconds: out with an overshoot, look left, look right, blink, tuck back in. Closed at 4 s.
  const ramp = (t, a, b, f = kit.ease.inOut) => f(Math.min(Math.max((t - a) / (b - a), 0), 1));
  return {
    resize: fit,
    update(t) {
      const out = ramp(t, 0.15, 0.75, kit.ease.back) * (1 - ramp(t, 3.1, 3.75));
      const look = 0.55 * (ramp(t, 1.0, 1.35) - 2 * ramp(t, 1.75, 2.15) + ramp(t, 2.6, 2.95));
      const blink = t >= 2.35 && t < 2.5 ? 0.15 : 1;
      head.rotation.y = look;
      stalks.forEach(({ pivot, stem, eye: e }) => {
        const len = 0.2 + 0.8 * out;
        stem.scale.set(1, len, 1);
        e.position.set(0, STALK * len + 0.03, 0);
        e.scale.set(1, blink, 1);
        pivot.rotation.z = -0.25 - 0.25 * (1 - out);
      });
      // The body stretches forward as the stalks come out, and breathes a little (period 2 s, closes at 4 s).
      const breath = 0.015 * Math.sin(t * Math.PI);
      bodyPivot.scale.set(1 + 0.08 * out, 1 - 0.04 * out + breath, 1 - 0.03 * out);
      head.position.x = 0.31 + 0.03 * out;
      shell.position.y = 0.32 + breath * 0.6 + 0.02 * out;
    },
  };
}
