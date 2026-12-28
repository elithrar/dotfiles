// "A hot-air balloon bobbing beside a little floating clay island with a cottage and a tree, birds and clouds drifting by. Loops."
// Shows: a landscape built as a tabletop set (the hill is an island lifted off the floor on a lumpy underside of
// soil, stones and roots; the clouds hang in the air as a set builder would hang them), chimney smoke and birds
// as replacement-style loops, striped panels made by splitting one shape into alternating slices
// (so the seams show, like pressed-together strips of clay), small props cloned around (flowers), and a
// gentle idle loop suited to a web page's hero. Used by the landing-page template.

export const meta = {
  size: [1280, 720], seconds: 4, fps: 12, light: 'morning',
  set: { backdrop: 0x9fd3ea, size: 6, back: 2.2, shadowSize: 3.4 },
  lens: { focus: 0.5, band: 0.3, blur: 2.6, vignette: 0.22 },
  recast: { still: 2.75, sky: 0x3f9fd0, lens: { vignette: 0.08 } },          // with somebody's drawing in the lead: a brighter day
};

export function build({ THREE, kit, scene, camera, aspect }) {
  const { sd, op, piece } = kit;
  const fit = (a) => kit.frame(camera, a, { target: [0.15, 2.05, 0], dir: [0, 0.22, 1], tallDir: [0, 0.2, 1], width: a >= 1 ? 6.0 : 4.9, height: 4.1, fov: 30, tallFov: 40 });
  fit(aspect);

  // The whole hill is a floating island: lifted off the table on a hidden rod, with its soil and rocks
  // hanging below, so the set reads as a little world in the air.
  const LIFT = 1.55;
  const island = new THREE.Group(); island.position.y = LIFT; scene.add(island);

  // ---- The hill: a mound of grass clay with a band of soil pressed round its foot.
  const HX = 2.2, HZ = 1.6, HY = 1.05, H0 = -0.4;
  const mound = op.intersect(sd.ellipsoid(0, H0, 0, HX, HY, HZ), sd.box(0, 0.5, 0, 3, 0.5, 3, 0));
  const ground = (x, z) => H0 + HY * Math.sqrt(Math.max(0, 1 - (x / HX) ** 2 - (z / HZ) ** 2));
  island.add(piece(mound, [-2.35, -0.05, -1.75, 2.35, 0.75, 1.75], 0x8cc66a, { seed: 1, lumps: 1.2, dents: 5, detail: 40, material: { scale: 3 } }));
  island.add(piece(op.skin(mound, sd.box(0, 0, 0, 3, 0.13, 3, 0), 0.035, 0.03), [-2.4, -0.05, -1.8, 2.4, 0.25, 1.8], 0x9a6b4a, { seed: 2, lumps: 0.8, dents: 0, detail: 48, floor: null }));

  // ---- Underneath: a lumpy cone of soil tapering to a point, with grey stones pressed into it and roots
  // poking out, all modelled hanging down from the hill's foot.
  const under = op.blend(0.3, op.intersect(sd.ellipsoid(0, 0.02, 0, HX * 0.98, 0.62, HZ * 0.98), sd.box(0, -0.6, 0, 3, 0.62, 3, 0)), sd.drop(0.2, -1.3, 0.1, 0.05, 0.45, 0.85), sd.ellipsoid(-0.7, -0.35, 0.15, 0.75, 0.45, 0.7), sd.ellipsoid(0.85, -0.3, -0.1, 0.65, 0.4, 0.6));
  island.add(piece(under, [-2.35, -1.4, -1.75, 2.35, 0.3, 1.75], 0x845739, { seed: 12, lumps: 2.2, dents: 8, detail: 32, floor: null, material: { scale: 3, detail: 1.4 } }));
  const stone = [0, 1].map((k) => piece(sd.ellipsoid(0, 0, 0, 0.17 - k * 0.05, 0.11 - k * 0.03, 0.14 - k * 0.04), [-0.2, -0.14, -0.17, 0.2, 0.14, 0.17], [0xa39a8e, 0x8b847a][k], { seed: 13 + k, lumps: 1.4, dents: 1, detail: 70, floor: null }));
  [[-1.25, -0.22, 1.12, 0], [0.55, -0.42, 1.02, 1], [1.55, -0.2, 0.85, 0], [-0.35, -0.62, 0.78, 1], [0.3, -0.95, 0.42, 0], [-1.7, -0.08, 0.62, 1], [1.05, -0.6, 0.55, 1], [-0.9, -0.5, 0.75, 0]].forEach(([x, y, z, k], i) => { const m = stone[k].clone(); m.position.set(x, y, z); m.rotation.set(i, i * 2, 0); island.add(m); });
  const root = piece(sd.coil([[0, 0, 0], [0.05, -0.15, 0.03], [-0.03, -0.32, 0.06], [0.04, -0.46, 0.05], [0.0, -0.56, 0.08]], 0.028, 0.01), [-0.1, -0.62, -0.06, 0.12, 0.05, 0.14], 0x6e4a33, { seed: 15, lumps: 0, dents: 0, detail: 140, floor: null });
  [[-0.95, -0.3, 0.92, 0.55], [1.1, -0.32, 0.75, 0.45], [0.2, -1.05, 0.25, 0.7]].forEach(([x, y, z, k], i) => { const m = root.clone(); m.position.set(x, y, z); m.rotation.set(0, i * 1.7, 0.4 * (i - 1)); m.scale.setScalar(k); island.add(m); });

  // ---- A cottage near the top: cream walls, a gable roof (a box turned on its edge, cut flat below),
  // a door, two lit windows and a chimney.
  const house = new THREE.Group();
  house.add(piece(sd.box(0, 0.26, 0, 0.32, 0.26, 0.26, 0.04), [-0.4, -0.02, -0.33, 0.4, 0.56, 0.33], 0xf3e3c3, { seed: 3, dents: 2, detail: 90 }));
  const gable = op.intersect(op.move(op.rotateZ(sd.box(0, 0, 0, 0.3, 0.3, 0.33, 0.04), Math.PI / 4), 0, 0.5, 0), sd.box(0, 0.8, 0, 0.6, 0.3, 0.5, 0));
  house.add(piece(gable, [-0.5, 0.45, -0.4, 0.5, 0.95, 0.4], 0xd9654b, { seed: 4, dents: 1, detail: 90, floor: null }));
  house.add(piece(sd.box(0.16, 0.86, -0.08, 0.05, 0.12, 0.05, 0.015), [0.08, 0.7, -0.16, 0.24, 1.01, 0], 0xb85a44, { seed: 5, dents: 0, detail: 140, floor: null }));
  house.add(piece(sd.box(0, 0.14, 0.265, 0.08, 0.14, 0.02, 0.02), [-0.11, -0.01, 0.22, 0.11, 0.31, 0.31], 0x7a4b2e, { seed: 6, dents: 0, detail: 160, floor: null }));
  for (const x of [-0.19, 0.19]) house.add(piece(sd.box(x, 0.33, 0.262, 0.065, 0.065, 0.02, 0.02), [x - 0.09, 0.24, 0.22, x + 0.09, 0.42, 0.3], 0xffe39a, { seed: 7, dents: 0, detail: 160, floor: null, material: { shine: 0.8 } }));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), kit.bead(0xffd27a)); knob.position.set(0.05, 0.13, 0.29); house.add(knob);
  house.position.set(0.45, ground(0.45, -0.1) - 0.04, -0.1); house.rotation.y = -0.35;
  island.add(house);

  // ---- A round tree: a short trunk and a canopy of three blended balls.
  const tree = new THREE.Group();
  tree.add(piece(sd.capsule([0, 0, 0], [0.03, 0.5, 0], 0.08, 0.055), [-0.12, -0.05, -0.12, 0.15, 0.6, 0.12], 0x8a5a3c, { seed: 9, dents: 0, detail: 90 }));
  tree.add(piece(op.blend(0.12, sd.sphere(0, 0.78, 0, 0.3), sd.sphere(-0.2, 0.62, 0.05, 0.22), sd.sphere(0.2, 0.64, -0.04, 0.23)), [-0.48, 0.35, -0.36, 0.48, 1.12, 0.36], 0x5aa848, { seed: 10, dents: 3, detail: 70, floor: null }));
  tree.position.set(-0.85, ground(-0.85, 0.15) - 0.04, 0.15);
  island.add(tree);

  // ---- A winding path from the door down the front of the hill: a flattened pale coil on the surface.
  // op.scale squashes about y = 0, so the points are lifted by 1 / 0.45 first to land on the surface.
  const path = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14, x = 0.5 + Math.sin(u * 3.2) * 0.35 - u * 0.3, z = 0.22 + u * 1.2; path.push([x, (ground(x, z) + 0.01) / 0.45, z]); }
  island.add(piece(op.scale(sd.coil(path, 0.09), 1, 0.45, 1), [-0.2, -0.05, 0.1, 1.2, 0.8, 1.7], 0xead6ad, { seed: 11, lumps: 0.4, dents: 0, detail: 60, floor: null }));

  // ---- Flowers: one sculpted flower, cloned round the hill in a few colours.
  const flower = (c, seed) => {
    const g = new THREE.Group();
    g.add(piece(sd.coil([[0, 0, 0], [0.01, 0.08, 0], [0, 0.14, 0.01]], 0.012), [-0.04, -0.02, -0.04, 0.04, 0.17, 0.05], 0x4f8f3c, { seed, lumps: 0, dents: 0, detail: 220, floor: null }));
    let head = sd.sphere(0, 0.16, 0, 0.022);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; head = op.blend(0.015, head, sd.ellipsoid(Math.cos(a) * 0.035, 0.16, Math.sin(a) * 0.035, 0.028, 0.012, 0.028)); }
    g.add(piece(head, [-0.08, 0.12, -0.08, 0.08, 0.2, 0.08], c, { seed: seed + 1, lumps: 0, dents: 0, detail: 260, floor: null }));
    return g;
  };
  const kinds = [flower(0xf7a8c4, 20), flower(0xffe066, 22), flower(0xffffff, 24)];
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + 0.3, r = 0.42 + (i % 4) * 0.1, x = Math.cos(a) * HX * r, z = Math.sin(a) * HZ * r + 0.1;
    if (Math.hypot(x - 0.45, z + 0.1) < 0.45 || Math.hypot(x + 0.85, z - 0.15) < 0.35) continue;   // not inside the house or tree
    const f = kinds[i % 3].clone(); f.position.set(x, ground(x, z) - 0.02, z); f.rotation.y = a; f.scale.setScalar(0.9 + (i % 3) * 0.15); island.add(f);
  }

  // ---- The balloon: one teardrop split into eight alternating slices (red and cream), so the seams read as
  // panels pressed together; a wicker basket hung on four ropes.
  const balloon = new THREE.Group();
  const envelope = op.blend(0.25, sd.sphere(0, 0, 0, 0.55), sd.drop(0, -0.78, 0, 0.12, 0.3, 0.6));
  const slice = (sign) => (x, y, z) => sign * Math.sin(4 * Math.atan2(z, x)) * Math.hypot(x, z) / 4 + 0.006;
  const B = [-0.62, -0.85, -0.62, 0.62, 0.62, 0.62];
  balloon.add(piece(op.intersect(envelope, slice(1)), B, 0xe5533d, { seed: 30, lumps: 0.5, dents: 2, detail: 80, floor: null }));
  balloon.add(piece(op.intersect(envelope, slice(-1)), B, 0xf6e7c8, { seed: 31, lumps: 0.5, dents: 2, detail: 80, floor: null }));
  balloon.add(piece(sd.torus(0, -0.79, 0, 0.13, 0.03), [-0.2, -0.85, -0.2, 0.2, -0.73, 0.2], 0x8a5a3c, { seed: 32, lumps: 0, dents: 0, detail: 160, floor: null }));
  const basket = op.carve(0.02, sd.box(0, -1.2, 0, 0.13, 0.1, 0.13, 0.035), sd.box(0, -1.08, 0, 0.1, 0.06, 0.1, 0.02));
  balloon.add(piece(basket, [-0.18, -1.33, -0.18, 0.18, -1.06, 0.18], 0xb98552, { seed: 33, dents: 0, detail: 150, floor: null, material: { detail: 1.8, scale: 9 } }));
  balloon.add(piece(sd.coil([[-0.14, -1.1, -0.14], [0.14, -1.1, -0.14], [0.14, -1.1, 0.14], [-0.14, -1.1, 0.14], [-0.14, -1.1, -0.14]], 0.022), [-0.19, -1.15, -0.19, 0.19, -1.05, 0.19], 0x8a5a3c, { seed: 34, lumps: 0, dents: 0, detail: 150, floor: null }));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) balloon.add(piece(sd.capsule([x * 0.12, -1.1, z * 0.12], [x * 0.09, -0.8, z * 0.09], 0.009), [-0.16, -1.13, -0.16, 0.16, -0.77, 0.16], 0x6b4e3d, { seed: 35, lumps: 0, dents: 0, detail: 220, floor: null }));
  scene.add(balloon);

  // ---- Clouds: puffs of white clay, hung in the air at different depths.
  const cloud = (seed, w, detail = 60) => piece(op.intersect(op.blend(0.12, sd.sphere(0, 0, 0, 0.26 * w), sd.sphere(-0.3 * w, -0.06, 0.02, 0.2 * w), sd.sphere(0.3 * w, -0.05, -0.02, 0.21 * w), sd.sphere(0.1 * w, 0.1 * w, 0.05, 0.2 * w)), sd.box(0, 0.25, 0, 2, 0.34 * w + 0.17, 2, 0)),
    [-0.6 * w, -0.2, -0.32 * w, 0.6 * w, 0.42 * w, 0.32 * w], 0xfbf7f2, { seed, lumps: 0.6, dents: 1, detail, floor: null, material: { shine: 0.2 } });
  const clouds = [[-2.45, 3.15, -1.1, 1.1, 0], [3.0, 2.25, -1.3, 0.85, 2], [-1.05, 3.5, -1.8, 0.7, 4], [-2.0, 0.85, -1.2, 0.8, 1], [2.1, 0.55, -0.9, 0.65, 3],
    // two big ones right in front of the lens, low down: they blur into soft white and the island floats behind them
    // (they need no fine sculpt: detail 28 below)
    [-2.6, 0.95, 1.9, 1.8, 5], [2.85, 1.15, 1.7, 1.6, 6]].map(([x, y, z, w, ph], i) => {
    const c = cloud(40 + i, w, i > 4 ? 28 : 60); c.castShadow = false; c.receiveShadow = i !== 1; c.position.set(x, y, z);   // the balloon's shadow would cut that one in half
    c.userData = { x, ph }; scene.add(c); return c;
  });

  // Chimney smoke: puffs of pale clay that swell and rise, replaced frame by frame. Three in flight at once.
  const chimney = new THREE.Vector3(0.16, 1.03, -0.08).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.35).add(house.position);
  const puff = piece(op.blend(0.03, sd.sphere(0, 0, 0, 0.07), sd.sphere(0.06, 0.02, 0.01, 0.05), sd.sphere(-0.05, 0.03, -0.01, 0.05), sd.sphere(0.01, 0.06, 0.02, 0.045)), [-0.12, -0.08, -0.08, 0.12, 0.12, 0.08], 0xf1ede6, { seed: 50, lumps: 0.3, dents: 0, detail: 160, floor: null, material: { shine: 0.2 } });
  const puffs = [0, 1, 2].map(() => { const m = puff.clone(); island.add(m); return m; });

  // Two little birds crossing the sky: a body and two wings that flap on alternate frames.
  const birdMat = kit.clay(0x3d3a45, { detail: 0.4, shine: 0.3 });
  const wingGeo = new THREE.SphereGeometry(1, 16, 8); wingGeo.scale(0.1, 0.012, 0.04); wingGeo.translate(0.09, 0, 0);
  const birds = [0, 1].map((i) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10).scale(0.035, 0.03, 0.06), birdMat); g.add(body);
    const w = [-1, 1].map((s) => { const m = new THREE.Mesh(wingGeo, birdMat); m.scale.x = s; g.add(m); return m; });
    g.userData.w = w; g.scale.setScalar(2.2); scene.add(g); return g;
  });

  const lawn = new THREE.Group(); lawn.position.set(-0.3, ground(-0.3, 0.75) - 0.02, 0.75); island.add(lawn);

  return {
    bleeds: [...clouds.slice(5), ...birds],                                       // these run out of the frame: see clear in stage.js
    star: { group: lawn, others: [[0.95, 0.75, 0.75], [0.35, 1.3, 0.5], [-0.72, 1.2, 0.55], [1.4, 1.05, 0.5], [-1.15, 0.6, 0.5], [0.0, 1.55, 0.45]].map(([x, z, h]) => [x, LIFT + ground(x, z) - 0.02, z, h]), sky: [[-0.72, LIFT + 1.8, 0, 0.6], [0.35, LIFT + 1.95, -0.4, 0.55], [-1.05, LIFT + 1.15, 0.3, 0.45]], away: [clouds[2]], height: 1.25, width: 1.25, view: { target: [0.42, 2.3, 0], dir: [0, 0.2, 1], width: 3.9, height: 3.7, fov: 28 },
      beats: [[1, 'hop'], [14, 'amazed'], [26, 'wave', true], [38, 'go'], [70, 'dance'], [84, 'wave', true]] },   // room for somebody: see starring() in doodle.js
    resize: fit,
    // A 4 s idle: the balloon rises and sinks a hand's width and leans with it, clouds sway back and forth.
    update(t, frame) {
      const a = (t / 4) * Math.PI * 2;
      puffs.forEach((m, i) => {
        const p = ((t / 4) * 3 + i / 3) % 1;      // each puff takes 4/3 s from the chimney to gone
        m.position.set(chimney.x + 0.16 * p + 0.03 * Math.sin(p * 9 + i), chimney.y + 0.04 + p * 0.38, chimney.z - 0.05 * p);
        m.scale.setScalar((0.55 + p * 1.1) * (p > 0.8 ? 1 - (p - 0.8) * 3 : 1)); m.visible = p < 0.95; m.rotation.set(i + p, p * 2, 0);
      });
      birds.forEach((g, i) => {
        const p = (t / 4 + i * 0.12) % 1;
        g.position.set(-3.6 + p * 7.2, 2.95 + i * 0.22 + 0.06 * Math.sin(p * 18), -0.4 - i * 0.35);   // below the top edge, where pages sample the sky
        g.rotation.set(0.35, 1.0, 0);
        for (const [k, w] of g.userData.w.entries()) w.rotation.z = (k ? -1 : 1) * ((frame + i) % 2 ? 0.55 : -0.25);
      });
      balloon.position.set(1.8 + 0.05 * Math.sin(a + 0.6), 1.6 + LIFT + 0.09 * Math.sin(a), 0.05);
      balloon.rotation.set(0.03 * Math.sin(a + 1.2), 0.2 + 0.1 * Math.sin(a + 2), 0.05 * Math.sin(a + 0.9));
      for (const c of clouds) c.position.x = c.userData.x + 0.08 * Math.sin(a + c.userData.ph);
    },
  };
}
