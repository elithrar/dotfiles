// "A clay breakfast on a wooden table: fried egg on toast, strawberries, a mug of coffee with steam, jam and daisies."
// Shows: food read through simple pressed shapes, a spiral coil mat, glossy wet parts (yolk, coffee) against
// matte clay, tiny repeated details (seeds), a plank table painted in vertex colours (no sculpting), props behind
// the mat that set the scene, and a living still: steam and the boil move, nothing else.

export const meta = {
  size: [1280, 720], seconds: 3, fps: 12, light: 'morning',
  set: { backdrop: 0xf3d7b5, size: 5, back: 2.6 },
  lens: { focus: 0.5, band: 0.2, blur: 3 },
};

export function build({ THREE, kit, scene, camera, aspect, set }) {
  const { sd, op, piece, clay, bead } = kit;
  const fit = (a) => kit.frame(camera, a, { target: [0.1, 0.1, -0.12], dir: [0.1, 4.3, 4.5], tallDir: [0.1, 7, 3], width: a >= 1 ? 5.9 : 4.3, height: 3.3, fov: 30, tallFov: 40 });
  fit(aspect);

  // The table: wide planks of clay running across the view, each a slightly different brown, with dark gaps
  // between them and grain streaked along their length. A vertex-coloured plane, so it costs nothing to build.
  const tableGeo = new THREE.PlaneGeometry(16, 12, 160, 240).rotateX(-Math.PI / 2);
  const tc = new Float32Array(tableGeo.attributes.position.count * 3), PLANK = 0.92;
  for (let i = 0; i < tableGeo.attributes.position.count; i++) {
    const x = tableGeo.attributes.position.getX(i), z = tableGeo.attributes.position.getZ(i);
    const u = z / PLANK + 0.3, n = Math.floor(u), f = u - n, edge = Math.min(f, 1 - f);
    const tone = 0.88 + 0.12 * Math.sin(n * 12.9898);
    const grain = 0.92 + 0.08 * kit.noise3(x * 0.6, n * 5.1, z * 7, 3);
    const gap = 0.55 + 0.45 * Math.min(1, edge / 0.03);
    const v = tone * grain * gap;
    tc[i * 3] = v; tc[i * 3 + 1] = v * 0.98; tc[i * 3 + 2] = v * 0.95;
  }
  tableGeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const table = new THREE.Mesh(tableGeo, clay(0x9c6a44, { scale: 2.2, detail: 1.1, prints: 0.4, shine: 0.25, vertexColors: true }));
  if (set) set.backdrop.position.y -= 0.04;       // the paper trembles a little under the table, and must not come through it
  table.position.y = 0.003; table.receiveShadow = true; scene.add(table);

  // Coiled placemat: one long flat snake wound in a spiral.
  const mesh = piece(op.scale(sd.spiral(0, 0.075, 0, 0.1, 1.95, 0.075), 1, 0.7, 1), [-2.1, -0.04, -2.1, 2.1, 0.15, 2.1], 0xd8a868, { seed: 1, lumps: 0.6, dents: 0, detail: 72 });
  scene.add(mesh);

  // Plate: a shallow dish with a rolled blue rim.
  const plateBody = op.carve(0.08, sd.cylinder(0, 0.1, 0, 1.15, 0.07, 0.06), sd.cylinder(0, 0.2, 0, 0.95, 0.06, 0.08));
  const plate = piece(plateBody, [-1.25, -0.02, -1.25, 1.25, 0.22, 1.25], 0xf6f1e7, { seed: 2, lumps: 0.6, dents: 3, detail: 60, material: { shine: 0.7 } });
  const rim = piece(sd.torus(0, 0.17, 0, 1.1, 0.04), [-1.2, 0.1, -1.2, 1.2, 0.24, 1.2], 0x5b8fd6, { seed: 3, lumps: 0.4, dents: 0, detail: 70, floor: null });
  const plateG = new THREE.Group(); plateG.add(plate, rim); plateG.position.set(-0.35, 0, 0.15); scene.add(plateG);

  // Toast: a thick slab with a darker crust skinned all round its edge and a pale crumb on top.
  const slab = sd.box(0, 0.1, 0, 0.42, 0.07, 0.46, 0.06);
  const bread = op.blend(0.1, slab, sd.ellipsoid(-0.22, 0.1, -0.44, 0.24, 0.07, 0.14), sd.ellipsoid(0.22, 0.1, -0.44, 0.24, 0.07, 0.14));
  const crust = piece(bread, [-0.55, -0.02, -0.68, 0.55, 0.22, 0.58], 0xb7743c, { seed: 4, dents: 2, detail: 70 });
  const crumb = piece(op.intersect(op.inflate(bread, 0.012), sd.box(0, 0.2, -0.04, 0.37, 0.05, 0.53, 0.04)), [-0.5, 0.1, -0.65, 0.5, 0.25, 0.55], 0xf0cf8f, { seed: 5, lumps: 1.4, dents: 3, detail: 70, floor: null, material: { detail: 1.6 } });
  const toast = new THREE.Group(); toast.add(crust, crumb);
  toast.position.set(-0.55, 0.12, 0.25); toast.rotation.y = 0.35; plateG.add(toast);

  // The egg: a spread white with a raised glossy yolk.
  const white = op.blend(0.04, sd.cylinder(0, 0.035, 0, 0.32, 0.03, 0.028), sd.cylinder(0.16, 0.035, 0.13, 0.22, 0.03, 0.028), sd.cylinder(-0.14, 0.035, -0.12, 0.2, 0.03, 0.028));
  const eggWhite = piece(white, [-0.6, -0.02, -0.5, 0.6, 0.1, 0.5], 0xfbf7ef, { seed: 6, lumps: 0.5, dents: 2, detail: 80, floor: null, material: { shine: 0.8 } });
  const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.15, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xf5a623, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color(0xffd27a) }));
  yolk.scale.y = 0.75; yolk.position.set(0.02, 0.05, 0.02); yolk.castShadow = true;
  const egg = new THREE.Group(); egg.add(eggWhite, yolk); egg.position.set(0, 0.21, 0); egg.rotation.y = -0.2;
  toast.add(egg);

  // Strawberries: a rounded cone, a scatter of seed pits, a green leaf crown.
  const berry = (seed) => {
    const g = new THREE.Group();
    const body = op.blend(0.12, sd.ellipsoid(0, 0.15, 0, 0.13, 0.13, 0.13), sd.drop(0, -0.02, 0, 0.02, 0.1, 0.22));
    let pitted = body;
    const seeds = [];
    for (let i = 0; i < 26; i++) {
      const u = (i + 0.5) / 26, a = i * 2.399, y = 0.02 + u * 0.24, r = 0.135 * Math.sin(Math.min(1, (y + 0.02) / 0.2) * Math.PI / 2) * (y > 0.2 ? Math.cos((y - 0.2) / 0.1) : 1);
      const p = [Math.cos(a) * r, y, Math.sin(a) * r]; seeds.push(p);
      pitted = op.carve(0.01, pitted, sd.sphere(p[0], p[1], p[2], 0.016));
    }
    const m = piece(pitted, [-0.18, -0.05, -0.18, 0.18, 0.32, 0.18], 0xdc3545, { seed, lumps: 0.5, dents: 1, detail: 150, floor: -0.02, material: { shine: 0.6 } });
    g.add(m);
    const seedMat = bead(0xf6d365);
    for (const p of seeds) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), seedMat); s.position.set(p[0] * 0.95, p[1], p[2] * 0.95); g.add(s); }
    let leaf = sd.ellipsoid(0, 0.28, 0, 0.02, 0.02, 0.02);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; leaf = op.blend(0.03, leaf, sd.capsule([0, 0.29, 0], [Math.cos(a) * 0.12, 0.25, Math.sin(a) * 0.12], 0.035, 0.012)); }
    leaf = op.blend(0.02, leaf, sd.capsule([0, 0.29, 0], [0.01, 0.36, 0], 0.016, 0.012));
    g.add(piece(op.squash(leaf, 0.6, 0.28), [-0.17, 0.2, -0.17, 0.17, 0.4, 0.17], 0x58a842, { seed: seed + 1, lumps: 0.3, dents: 0, detail: 150, floor: null }));
    g.rotation.x = Math.PI / 2 * 0.95; return g;
  };
  const proto = berry(20); // one sculpt, three berries: turned differently they read as three
  const berries = [[0.62, 0.18, -0.45, 0.3], [0.55, 0.18, -0.05, 2.2], [0.32, 0.18, -0.6, 4.1]].map(([x, y, z, ry], i) => {
    const b = i ? proto.clone() : proto; b.position.set(x, y + 0.13, z); b.rotation.z = ry; b.rotateY(ry); plateG.add(b); return b;
  });

  // A pat of butter melting on the toast corner.
  const butter = piece(op.blend(0.04, sd.box(0, 0.04, 0, 0.11, 0.035, 0.09, 0.025), sd.ellipsoid(0.04, 0.01, 0.05, 0.14, 0.012, 0.12)), [-0.2, -0.02, -0.15, 0.25, 0.1, 0.25], 0xffe08a, { seed: 30, lumps: 0.3, dents: 0, detail: 140, floor: null, material: { shine: 0.9 } });
  butter.position.set(-0.22, 0.2, 0.28); toast.add(butter);

  // The mug: a fat cylinder hollowed out, a coil handle, dark glossy coffee with a cream swirl.
  const cup = op.blend(0.08, op.carve(0.04, sd.cylinder(0, 0.38, 0, 0.42, 0.38, 0.1), sd.cylinder(0, 0.62, 0, 0.34, 0.38, 0.08)),
    sd.coil([[0.38, 0.6, 0], [0.62, 0.58, 0], [0.66, 0.36, 0], [0.56, 0.18, 0], [0.38, 0.2, 0]], 0.065));
  const mug = piece(cup, [-0.5, -0.03, -0.5, 0.78, 0.85, 0.5], 0xe2725b, { seed: 40, dents: 3, detail: 60 });
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x4a2a17, roughness: 0.2, clearcoat: 1 }));
  coffee.position.y = 0.66;
  const swirl = []; for (let i = 0; i <= 26; i++) { const a = i * 0.36; swirl.push([Math.cos(a) * 0.02 * (1 + i * 0.4), 0, Math.sin(a) * 0.02 * (1 + i * 0.4)]); }
  const cream = piece(sd.coil(swirl, 0.024, 0.016), [-0.3, -0.04, -0.3, 0.3, 0.04, 0.3], 0xe9c9a0, { seed: 41, lumps: 0.2, dents: 0, detail: 150, floor: null, material: { shine: 0.9 } });
  cream.scale.y = 0.4; cream.position.y = 0.665;
  const mugG = new THREE.Group(); mugG.add(mug, coffee, cream); mugG.position.set(1.35, 0.06, -0.35); mugG.rotation.y = -2.3; scene.add(mugG);

  // A butter knife laid on the mat beside the plate, with a smear of butter on the blade.
  const knife = new THREE.Group();
  const bladeF = op.intersect(sd.ellipsoid(0.27, 0.02, 0, 0.32, 0.022, 0.075), sd.box(0.27, 0.02, 0.02, 0.34, 0.05, 0.075, 0.03));
  knife.add(piece(bladeF, [-0.08, -0.03, -0.1, 0.62, 0.07, 0.1], 0xd3d6da, { seed: 50, lumps: 0.3, dents: 0, detail: 160, floor: null, material: { shine: 0.85, prints: 0.3 } }));
  knife.add(piece(op.skin(bladeF, sd.ellipsoid(0.38, 0.05, 0, 0.12, 0.06, 0.07), 0.012, 0.015), [0.22, 0, -0.09, 0.54, 0.08, 0.09], 0xffe08a, { seed: 51, lumps: 0.2, dents: 0, detail: 200, floor: null, material: { shine: 0.9 } }));
  knife.add(piece(sd.capsule([-0.48, 0.04, 0], [-0.02, 0.035, 0], 0.045, 0.038), [-0.56, -0.02, -0.07, 0.04, 0.1, 0.07], 0x5b8fd6, { seed: 52, lumps: 0.4, dents: 1, detail: 140, floor: null }));
  knife.position.set(0.55, 0.1, 1.25); knife.rotation.y = 0.5; scene.add(knife);

  // Behind the mat: a jar of jam with a cloth-topped lid, and a little vase of daisies. They sit out of focus
  // and turn the plate into a breakfast table.
  const jar = new THREE.Group();
  const jarBody = sd.cylinder(0, 0.22, 0, 0.25, 0.21, 0.06);
  jar.add(piece(jarBody, [-0.3, -0.02, -0.3, 0.3, 0.46, 0.3], 0xb5303b, { seed: 54, lumps: 0.6, dents: 1, detail: 80, material: { shine: 0.6 } }));
  jar.add(piece(op.skin(jarBody, sd.box(0, 0.2, 0, 0.4, 0.09, 0.4, 0.01), 0.02, 0.015), [-0.3, 0.08, -0.3, 0.3, 0.32, 0.3], 0xf6efe0, { seed: 55, lumps: 0.3, dents: 0, detail: 90, floor: null }));
  const cloth = op.blend(0.05, sd.cylinder(0, 0.47, 0, 0.27, 0.035, 0.03), sd.cylinder(0, 0.43, 0, 0.33, 0.012, 0.012));
  jar.add(piece(cloth, [-0.38, 0.38, -0.38, 0.38, 0.54, 0.38], 0xe8a2a8, { seed: 56, lumps: 0.8, dents: 1, detail: 90, floor: null }));
  const tie = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; tie.push([Math.cos(a) * 0.265, 0.425, Math.sin(a) * 0.265]); }
  jar.add(piece(sd.coil(tie, 0.018), [-0.31, 0.39, -0.31, 0.31, 0.46, 0.31], 0xf6efe0, { seed: 57, lumps: 0.2, dents: 0, detail: 100, floor: null }));
  jar.position.set(0.45, 0, -1.85); jar.rotation.y = 0.4; scene.add(jar);

  const vase = new THREE.Group();
  vase.add(piece(op.carve(0.03, op.blend(0.08, sd.ellipsoid(0, 0.2, 0, 0.19, 0.2, 0.19), sd.cylinder(0, 0.42, 0, 0.085, 0.1, 0.03)), sd.cylinder(0, 0.5, 0, 0.055, 0.1, 0.02)),
    [-0.24, -0.02, -0.24, 0.24, 0.56, 0.24], 0x9cc3df, { seed: 58, lumps: 0.6, dents: 2, detail: 90, material: { shine: 0.5 } }));
  const petals = piece(op.union(...[0, 1, 2, 3, 4, 5, 6, 7].map((j) => op.rotateY(sd.ellipsoid(0.075, 0, 0, 0.06, 0.016, 0.028), j / 8 * Math.PI * 2))), [-0.16, -0.03, -0.16, 0.16, 0.03, 0.16], 0xfbf7ef, { seed: 59, lumps: 0.2, dents: 0, detail: 120, floor: null });
  const heart = piece(sd.ellipsoid(0, 0, 0, 0.042, 0.026, 0.042), [-0.06, -0.04, -0.06, 0.06, 0.04, 0.06], 0xf2c13a, { seed: 60, dents: 0, detail: 130, floor: null });
  [[0.26, -0.08, 0.15, 0.3], [0.4, 0.1, -0.05, -0.25], [0.32, -0.02, -0.12, 0.1]].forEach(([h, lx, lz, tilt], k) => {
    const top = [lx, 0.5 + h, lz];
    vase.add(piece(sd.coil([[0, 0.45, 0], [lx * 0.4, 0.5 + h * 0.5, lz * 0.4], top], 0.018), [-0.2, 0.4, -0.2, 0.2, 0.6 + h, 0.2], 0x5a9a42, { seed: 61 + k, lumps: 0.2, dents: 0, detail: 60, floor: null }));
    const f = new THREE.Group(), pe = petals.clone(), he = heart.clone(); he.position.y = 0.018; f.add(pe, he);
    f.position.set(top[0], top[1] + 0.01, top[2]); f.rotation.set(0.6 + tilt, k * 1.3, tilt); vase.add(f);
  });
  vase.position.set(-1.6, 0, -1.7); scene.add(vase);

  // Steam: puffs of white clay that rise, drift and shrink, the way animators fake steam with cotton or putty.
  // The puffs are sculpted once; each stop-motion frame only re-poses them.
  const steamMat = clay(0xfbf8f2, { shine: 0.2, detail: 1.5, boil: 0.006, vertexColors: true });
  steamMat.transparent = true; steamMat.opacity = 0.85;
  const steam = new THREE.Group(); steam.position.set(1.35, 0.7, -0.35); scene.add(steam);
  const puffs = [];
  for (let k = 0; k < 12; k++) {
    const m = piece(sd.sphere(0, 0, 0, 0.1), [-0.15, -0.15, -0.15, 0.15, 0.15, 0.15], steamMat, { seed: 60 + k, lumps: 2.5, dents: 1, detail: 160, floor: null });
    m.castShadow = false; steam.add(m); puffs.push(m);
  }
  // Everything that moves goes round a whole number of times per loop, so the last frame leads into the first:
  // each puff rises once, the sway turns once, the yolk wobbles ten times.
  const lap = Math.PI * 2 / meta.seconds;
  const steamPose = (t) => {
    puffs.forEach((m, k) => {
      const col = k % 3, life = ((t / meta.seconds + k / 12 + col * 0.11) % 1);
      const sway = Math.sin(life * 5 + col * 2 + t * lap) * 0.08 * life;
      m.position.set((col - 1) * 0.09 + sway, 0.05 + life * 0.7, Math.cos(life * 4 + col) * 0.04);
      m.scale.setScalar((0.6 + 0.9 * Math.sin(Math.min(life * 1.3, 1) * Math.PI * 0.6)) * (1 - life * 0.55) * (life > 0.85 ? (1 - life) / 0.15 : 1));
      m.visible = life > 0.04;
    });
  };

  return {
    resize: fit,
    update(t) {
      steamPose(t);
      const w = 0.02 * Math.sin(t * lap * 10);
      yolk.scale.set(1 + w, 0.75 - w, 1 + w);
    },
  };
}
