// "A round blue bird hopping beside a red mushroom, a pebble and a snail shell, on a plain studio set."
// The starter: copy this file to begin a new scene. It has one of each kind of piece (a body with a patch
// pressed on, bead eyes, a two-colour object, small cloned dots, a coil) and one move (a hop), so the material,
// light and lens can be judged before anything else is built. Render it with:
//   node scripts/render.mjs assets/scenes/starter.js --still 0.5
export const meta = {
  size: [1280, 720], seconds: 2, light: 'studio', set: { backdrop: 0xe9cdb4, size: 5 },
  lens: { focus: 0.52, band: 0.24 },                // a wide sharp band: the bird's head stays in it at the top of the hop
};

export function build({ THREE, kit, scene, camera, aspect }) {
  const { sd, op, piece, eye } = kit;
  const fit = (a) => kit.frame(camera, a, { target: [0, 0.55, 0], dir: [0, 1, 5.2], width: 5, height: 2.8 });
  fit(aspect);

  // A round body with a pressed-on belly patch, little arms and feet.
  const torso = sd.ellipsoid(0, 0.62, 0, 0.55, 0.6, 0.5);
  const body = piece(op.blend(0.12, torso, sd.capsule([-0.5, 0.6, 0.05], [-0.72, 0.35, 0.15], 0.11, 0.09),
    sd.capsule([0.5, 0.6, 0.05], [0.72, 0.35, 0.15], 0.11, 0.09)), [-0.95, 0, -0.6, 0.95, 1.3, 0.6], 0x5aa9e6, { seed: 3 });
  const belly = piece(op.skin(torso, sd.ellipsoid(0, 0.48, 0.45, 0.32, 0.32, 0.4), 0.035, 0.04), [-0.45, 0.05, 0, 0.45, 0.95, 0.62], 0xf4e9d6, { seed: 4, lumps: 0.5 });
  const feet = piece(op.union(sd.ellipsoid(-0.22, 0.07, 0.18, 0.17, 0.09, 0.22), sd.ellipsoid(0.22, 0.07, 0.18, 0.17, 0.09, 0.22)), [-0.45, 0, -0.1, 0.45, 0.2, 0.45], 0xf29e4c, { seed: 5 });
  const hero = new THREE.Group(); hero.add(body, belly, feet);
  for (const s of [-1, 1]) { const e = eye(0.11); e.position.set(s * 0.19, 0.9, 0.42); e.rotation.y = s * 0.15; hero.add(e); }
  const beak = piece(sd.drop(0, 0, 0, 0.09, 0.02, 0.2), [-0.12, -0.05, -0.12, 0.12, 0.25, 0.12], 0xf29e4c, { seed: 6, dents: 0 });
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.78, 0.47); hero.add(beak);
  scene.add(hero);

  // A mushroom (two colours pressed together), a pebble, a coil.
  const cap = piece(op.carve(0.05, sd.ellipsoid(0, 0.62, 0, 0.42, 0.3, 0.42), sd.ellipsoid(0, 0.45, 0, 0.5, 0.2, 0.5)), [-0.5, 0.35, -0.5, 0.5, 0.95, 0.5], 0xd8453b, { seed: 7 });
  const stem = piece(sd.cylinder(0, 0.3, 0, 0.13, 0.32, 0.08), [-0.2, -0.05, -0.2, 0.2, 0.7, 0.2], 0xf1e4cc, { seed: 8 });
  const mush = new THREE.Group(); mush.add(cap, stem);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4, dot = piece(sd.ellipsoid(0, 0, 0, 0.07, 0.03, 0.07), [-0.1, -0.05, -0.1, 0.1, 0.05, 0.1], 0xf8f0e0, { seed: 20 + i, lumps: 0.5, dents: 0 });
    // Press each dot into the cap: sit it on the cap's curve (an ellipsoid 0.42 wide, 0.3 tall) a little sunk in,
    // tilted to follow the slope, so none of them hovers.
    const r = 0.2 + 0.03 * (i % 2), capY = 0.62 + 0.3 * Math.sqrt(1 - (r / 0.42) ** 2), tilt = Math.atan(0.3 * r / (0.42 * 0.42 * Math.sqrt(1 - (r / 0.42) ** 2)));
    dot.position.set(Math.cos(a) * r, capY - 0.014, Math.sin(a) * r); dot.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); mush.add(dot);
  }
  mush.position.set(-1.55, 0, -0.2); mush.rotation.y = 0.3; scene.add(mush);

  const pebble = piece(sd.ellipsoid(0, 0.12, 0, 0.3, 0.14, 0.22), [-0.4, -0.05, -0.3, 0.4, 0.3, 0.3], 0x9a8f86, { seed: 9 });
  pebble.position.set(1.15, 0, 0.55); scene.add(pebble);
  // A snail shell: a coil rolled up on itself, standing on its edge so the spiral faces the camera. The tube
  // thins as it winds inward, and the bounds cut it flat where it rests on the floor.
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = i * 0.42, r = 0.27 * (1 - i / 34);
    pts.push([Math.cos(a) * r, 0.36 + Math.sin(a) * r, i * 0.006]);
  }
  const snail = piece(sd.coil(pts, 0.12, 0.045), [-0.45, 0, -0.18, 0.45, 0.72, 0.32], 0xc98a4b, { seed: 10, lumps: 0.7 });
  snail.position.set(1.75, -0.04, -0.25); snail.rotation.y = -0.5; scene.add(snail);

  return {
    resize: fit,
    update(t) { const h = kit.hop(t, 1.0, 0.35); hero.position.y = h.y; kit.squash(hero, h.s); },
  };
}
