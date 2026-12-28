// "Pad Hop: a playable clay game. A frog crosses an endless pond by hopping onto drifting lily pads."
// Shows: a game drawn in stop motion (the rules run on every shot frame, 12 a second), a world built from a
// few sculpted pieces cloned many times, rows made and dropped as the camera moves, a camera that follows
// on twos, fog to hide where the world is still being built, and an autopilot for the demo render.
//
// The rules live in logic.js; this file only draws them. The page (index.html) sends key and touch presses
// to live.press(), and reads live.game for the score.

import { Game, ROW, EDGE, padX, autopilot } from './logic.js';

export const meta = {
  size: [1280, 720], seconds: 12, fps: 12, loop: false, still: 0, light: 'morning',
  set: { backdrop: 0xbfe3d6, size: 7, sweep: false },
  lens: { focus: 0.4, band: 0.22, blur: 2.2, vignette: 0.3 },
};

const SKY = 0xbfe3d6;

export function build({ THREE, kit, scene, camera, set, aspect, meta: m, headless }) {
  const { sd, op, piece, eye, clay } = kit;
  set.backdrop.visible = false;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 10, 18);

  // ---- Pieces, sculpted once and cloned for every row.
  const W = EDGE + 0.6;                       // half width of the water, under the side banks
  // The water is paler and greener in the shallows by the banks and deeper blue down the middle, so the pond
  // has a bottom you can feel, not a flat sheet of colour.
  const waterGeo = new THREE.PlaneGeometry(W * 2, ROW + 0.02, 32, 1).rotateX(-Math.PI / 2);
  const wc = new Float32Array(waterGeo.attributes.position.count * 3);
  for (let v = 0; v < waterGeo.attributes.position.count; v++) {
    const e = Math.min(1, Math.abs(waterGeo.attributes.position.getX(v)) / W), sh = Math.pow(e, 3);
    wc[v * 3] = 0.74 + 0.5 * sh; wc[v * 3 + 1] = 0.84 + 0.24 * sh; wc[v * 3 + 2] = 0.94 + 0.02 * sh;
  }
  waterGeo.setAttribute('color', new THREE.BufferAttribute(wc, 3));
  const waterMat = clay(0x5fb3c9, { scale: 2.5, detail: 1.4, prints: 0.2, shine: 0.75, vertexColors: true });
  const swirlMat = clay(0x8fd0dc, { shine: 0.8, detail: 0.6, vertexColors: true });
  const swirls = [0, 1, 2].map((n) => {
    const pts = [], r0 = 0.1 + n * 0.04;
    for (let i = 0; i <= 10; i++) { const a = i * 0.42 + n; pts.push([Math.cos(a) * r0 * (1 + i * 0.09), 0, Math.sin(a) * r0 * (1 + i * 0.09)]); }
    return piece(sd.coil(pts, 0.022, 0.012), [-0.4, -0.05, -0.4, 0.4, 0.05, 0.4], swirlMat, { seed: 40 + n, lumps: 0.3, dents: 0, detail: 70, floor: null });
  });
  const padShape = (r) => {
    let f = sd.cylinder(0, 0, 0, r, 0.035, 0.03);
    f = op.carve(0.03, f, sd.box(r * 0.7, 0, 0, r * 0.7, 0.2, 0.06, 0.02));
    for (let i = 0; i < 6; i++) { const a = 0.6 + i * 0.95; f = op.carve(0.02, f, sd.capsule([0, 0.04, 0], [Math.cos(a) * r * 0.8, 0.04, Math.sin(a) * r * 0.8], 0.012)); }
    return f;
  };
  const PAD_R = 0.56;
  const pads = [0x7dbd5a, 0x5f9f47, 0x9cc75e].map((c, i) =>
    piece(padShape(PAD_R), [-PAD_R - 0.1, -0.08, -PAD_R - 0.1, PAD_R + 0.1, 0.08, PAD_R + 0.1], c, { seed: 50 + i, lumps: 0.8, dents: 3, detail: 44, floor: null }));
  const bud = piece(op.blend(0.03, sd.ellipsoid(0, 0.09, 0, 0.07, 0.11, 0.07), sd.drop(0, 0.17, 0, 0.05, 0.005, 0.09)), [-0.1, -0.02, -0.1, 0.1, 0.3, 0.1], 0xee9ab4, { seed: 60, dents: 0, detail: 100, floor: null });

  // Side banks: a long rolled slab of mud each side, hiding where pads wrap round. Built with kit.strip, one
  // piece per row, whose lumps follow world position so the rows join with no seam.
  const mudMat = clay(0x8a6a4f, { scale: 3, detail: 1.3, vertexColors: true });
  const bankMat = clay(0x9a7a58, { scale: 3, detail: 1.3, vertexColors: true });
  const grassMat = clay(0x8cbd5c, { scale: 2.4, detail: 1.5, prints: 0.3, shine: 0.15, vertexColors: true });
  // The bank's edge is a fat rolled lip standing a little proud of the flat top, as if a snake of clay had
  // been pressed along the water's edge.
  const sideProfile = [[0, -0.02]];
  for (let k = 0; k <= 12; k++) { const a = Math.PI - (k / 12) * Math.PI; sideProfile.push([0.2 + Math.cos(a) * 0.2, 0.17 + Math.sin(a) * 0.2]); }
  sideProfile.push([0.5, 0.3], [1.4, 0.32], [3.4, 0.34], [3.4, -0.02]);
  const grassProfile = [[0.52, 0.28], [0.62, 0.345], [1.4, 0.365], [3.4, 0.385], [3.45, 0.3]];
  // Each row's piece runs in world z (start = the row's far edge), so the lumps and marks continue across rows;
  // the row group sits at -i * ROW, so the mesh is moved back by +i * ROW to cancel it.
  const sideBank = (i, s) => {
    const m = new THREE.Mesh(kit.strip(sideProfile, ROW, { start: -i * ROW - ROW / 2, seed: s > 0 ? 70 : 71, lumps: 0.05, size: 0.45, spacing: 0.07 }), mudMat);
    m.position.set(s * (EDGE + 0.25), 0, i * ROW); m.scale.x = s; m.castShadow = m.receiveShadow = true;
    // A layer of grass pressed over the flat top, made from the same lumps (same seed and size) so it follows the
    // mud exactly and sits on it, leaving the rolled lip at the water's edge bare.
    const top = new THREE.Mesh(kit.strip(grassProfile, ROW, { start: -i * ROW - ROW / 2, seed: s > 0 ? 70 : 71, lumps: 0.05, size: 0.45, shade: 0.15, spacing: 0.1 }), grassMat);
    top.receiveShadow = true; m.add(top);
    return m;
  };


  const grass = piece(op.union(...[0, 1, 2, 3, 4].map((k) => sd.drop(k * 0.06 - 0.12, 0, Math.sin(k * 2) * 0.04, 0.035, 0.004, 0.16 + (k % 2) * 0.08))), [-0.2, -0.02, -0.1, 0.2, 0.28, 0.1], 0x75b257, { seed: 71, lumps: 0.3, dents: 0, detail: 64 });
  const reed = [0, 1, 2].map((k) => {
    const h = 1.1 + k * 0.25, lean = (k - 1) * 0.12, g = new THREE.Group();
    g.add(piece(sd.coil([[0, 0, 0], [lean * 0.3, h * 0.5, 0], [lean, h, 0.02]], 0.035, 0.022), [-0.3, -0.05, -0.2, 0.3, h + 0.1, 0.2], 0x5f9a45, { seed: 80 + k, lumps: 0.5, dents: 0, detail: 56 }));
    if (k !== 1) {
      const head = piece(sd.capsule([0, 0, 0], [0, 0.3, 0], 0.065, 0.06), [-0.1, -0.1, -0.1, 0.1, 0.4, 0.1], 0x7a4b2e, { seed: 84 + k, dents: 1, detail: 60, floor: null });
      head.position.set(lean * 0.95, h - 0.4, 0); head.rotation.z = -lean * 0.5; g.add(head);
    }
    return g;
  });
  // Rest banks: a full-width strip of the same mud, crossing the pond, with a few pebbles and tufts.
  // Row 0 is the shore the frog starts from: the same strip, deep enough to fill the view behind it.
  const restBank = (i) => {
    const run = 2 * (EDGE + 3.6), front = (ROW + 0.12) / 2, depth = i === 0 ? ROW * 7 : ROW + 0.12;
    const m = new THREE.Mesh(kit.strip(kit.roundedProfile(depth, 0.27, 0.15), run, { start: i * 17, seed: 90, lumps: 0.05, size: 0.45 })
      .translate(0, 0, -i * 17).rotateY(Math.PI / 2).translate(-run / 2, 0, depth - front), bankMat);
    m.castShadow = m.receiveShadow = true;
    const inset = 0.22, gp = kit.roundedProfile(depth - 2 * inset, 0.05, 0.04, 4).map(([x, y]) => [x + inset, y + 0.255]);
    const top = new THREE.Mesh(kit.strip(gp, run, { start: i * 17, seed: 90, lumps: 0.05, size: 0.45, shade: 0.15, spacing: 0.1 })
      .translate(0, 0, -i * 17).rotateY(Math.PI / 2).translate(-run / 2, 0, depth - front), grassMat);
    top.receiveShadow = true; m.add(top);
    return m;
  };
  // Daisies for the banks: a stem, a ring of petals and a yellow heart, sculpted once.
  const daisy = new THREE.Group();
  daisy.add(piece(sd.coil([[0, 0, 0], [0.02, 0.12, 0], [0, 0.24, 0.01]], 0.022, 0.016), [-0.06, -0.02, -0.05, 0.06, 0.28, 0.06], 0x5a9a42, { seed: 96, lumps: 0.2, dents: 0, detail: 90 }));
  const petals = piece(op.union(...[0, 1, 2, 3, 4, 5, 6, 7].map((j) => op.rotateY(sd.ellipsoid(0.06, 0, 0, 0.048, 0.014, 0.022), j / 8 * Math.PI * 2))), [-0.13, -0.03, -0.13, 0.13, 0.03, 0.13], 0xf8f3ea, { seed: 97, lumps: 0.2, dents: 0, detail: 110, floor: null });
  petals.position.y = 0.25; petals.rotation.x = 0.25; daisy.add(petals);
  const heart = piece(sd.ellipsoid(0, 0, 0, 0.035, 0.022, 0.035), [-0.05, -0.03, -0.05, 0.05, 0.03, 0.05], 0xf2c13a, { seed: 98, dents: 0, detail: 120, floor: null });
  heart.position.y = 0.268; heart.rotation.x = 0.25; daisy.add(heart);
  const pebbles = [0xb9b1a4, 0xa59886, 0xcdbfa8].map((c, k) => piece(sd.ellipsoid(0, 0.05, 0, 0.1 + k * 0.02, 0.06, 0.08), [-0.16, -0.02, -0.12, 0.16, 0.13, 0.12], c, { seed: 91 + k, dents: 0, detail: 90 }));

  // ---- The frog (same build as the lily-pond scene). Origin at its feet, facing +z.
  const frog = new THREE.Group(), body = new THREE.Group(); frog.add(body); frog.name = 'frog';
  const torso = op.blend(0.12, sd.ellipsoid(0, 0.3, 0, 0.36, 0.27, 0.33), sd.ellipsoid(0, 0.44, 0.12, 0.3, 0.2, 0.25));
  const bodyF = op.blend(0.08, torso,
    sd.ellipsoid(-0.17, 0.6, 0.16, 0.12, 0.11, 0.11), sd.ellipsoid(0.17, 0.6, 0.16, 0.12, 0.11, 0.11),
    sd.capsule([-0.28, 0.14, -0.08], [-0.44, 0.06, 0.12], 0.11, 0.08), sd.capsule([0.28, 0.14, -0.08], [0.44, 0.06, 0.12], 0.11, 0.08),
    sd.capsule([-0.2, 0.25, 0.22], [-0.24, 0.04, 0.32], 0.06, 0.045), sd.capsule([0.2, 0.25, 0.22], [0.24, 0.04, 0.32], 0.06, 0.045));
  const mouth = sd.coil([[-0.2, 0.42, 0.3], [-0.1, 0.385, 0.37], [0, 0.378, 0.385], [0.1, 0.385, 0.37], [0.2, 0.42, 0.3]], 0.016);
  body.add(
    piece(op.carve(0.02, bodyF, mouth), [-0.62, -0.05, -0.5, 0.62, 0.8, 0.6], 0x6fbf4a, { seed: 160, dents: 2, detail: 64 }),
    piece(op.skin(torso, sd.ellipsoid(0, 0.17, 0.3, 0.24, 0.17, 0.3), 0.03, 0.04), [-0.4, -0.02, 0, 0.4, 0.55, 0.5], 0xd9eaa2, { seed: 161, lumps: 0.4, dents: 0, detail: 64 }),
    piece(op.union(sd.ellipsoid(-0.42, 0.03, 0.2, 0.13, 0.04, 0.1), sd.ellipsoid(0.42, 0.03, 0.2, 0.13, 0.04, 0.1), sd.ellipsoid(-0.25, 0.03, 0.36, 0.08, 0.035, 0.07), sd.ellipsoid(0.25, 0.03, 0.36, 0.08, 0.035, 0.07)), [-0.6, -0.03, -0.05, 0.6, 0.1, 0.5], 0x5aa83a, { seed: 162, dents: 0, detail: 70 }),
    piece(op.union(sd.ellipsoid(-0.24, 0.42, 0.27, 0.055, 0.035, 0.02), sd.ellipsoid(0.24, 0.42, 0.27, 0.055, 0.035, 0.02)), [-0.35, 0.35, 0.2, 0.35, 0.5, 0.33], 0xf28c8c, { seed: 163, lumps: 0.2, dents: 0, detail: 120, floor: null }));
  for (const s of [-1, 1]) { const e = eye(0.1); e.position.set(s * 0.17, 0.66, 0.2); e.rotation.y = s * 0.2; body.add(e); }
  frog.scale.setScalar(0.95);
  scene.add(frog);

  // Ripples and splash drops: replacement pieces, swapped each frame like real stop motion.
  const rippleMat = clay(0x9fd6e0, { shine: 0.9, detail: 0.4, boil: 0.002 });
  const ringGeo = new THREE.TorusGeometry(1, 0.03, 10, 72).rotateX(Math.PI / 2).scale(1, 0.5, 1);
  const rings = [0, 1].map(() => { const r = new THREE.Mesh(ringGeo, rippleMat); r.visible = false; scene.add(r); return r; });
  const drop = piece(sd.sphere(0, 0, 0, 0.06), [-0.08, -0.08, -0.08, 0.08, 0.08, 0.08], 0x9fd6e0, { seed: 95, dents: 0, detail: 120, floor: null, material: { shine: 0.9 } });
  const drops = [0, 1, 2, 3, 4, 5].map(() => { const d = drop.clone(); d.visible = false; scene.add(d); return d; });

  // ---- Rows: made as the frog goes out, dropped behind it.
  let game = new Game(m.seed ?? 1), t0 = 0;
  const rows = new Map();
  const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const makeRow = (i) => {
    const row = game.row(i), g = new THREE.Group();
    g.position.z = -i * ROW;
    g.userData.pads = [];
    if (i < 0) { scene.add(g); rows.set(i, g); return; }   // behind the shore: nothing to draw
    if (row.bank) {
      g.add(restBank(i));
      const n = i === 0 ? 26 : 7, deep = i === 0 ? ROW * 6 : 0;
      for (let k = 0; k < n; k++) {
        const p = (k % 4 === 3 ? daisy : k % 3 ? pebbles[k % 3] : grass).clone();
        p.position.set((hash(i, k) - 0.5) * W * 1.9, 0.29, (hash(i, k + 9) - 0.5) * ROW * 0.6 + hash(i, k + 29) * deep);
        p.rotation.y = hash(i, k + 3) * 6.28; g.add(p);
      }
    } else {
      const w = new THREE.Mesh(waterGeo, waterMat); w.position.y = 0.1; w.receiveShadow = true; g.add(w);
      if (hash(i, 1) < 0.7) { const s = swirls[i % 3].clone(); s.position.set((hash(i, 2) - 0.5) * W * 1.6, 0.105, (hash(i, 4) - 0.5) * ROW * 0.6); g.add(s); }
      row.pads.forEach((pad, k) => {
        const p = new THREE.Group(), mesh = pads[pad.kind].clone();
        mesh.scale.setScalar(pad.radius / PAD_R); mesh.rotation.y = pad.spin; p.add(mesh);
        if (k === 0 && (i % 4 === 1 || hash(i, 61) < 0.25)) { const b = bud.clone(); b.position.set(-pad.radius * 0.4, 0.03, -pad.radius * 0.3); p.add(b); }
        p.position.y = 0.13; g.add(p); g.userData.pads.push(p);
      });
    }
    for (const s of [-1, 1]) {
      g.add(sideBank(i, s));
      for (let k = 0; k < 2; k++) if (hash(i, s + 5 + k * 31) < 0.7) {
        const r = reed[Math.floor(hash(i, s + 7 + k) * 3)].clone();
        r.position.set(s * (EDGE + 0.75 + hash(i, s + 11 + k) * 1.6), 0.36, (hash(i, s + 13 + k) - 0.5) * ROW * 0.8);
        r.rotation.y = hash(i, s + k) * 6; r.scale.setScalar(0.85 + hash(i, k + 40) * 0.3); g.add(r);
      }
      if (hash(i, s + 37) < 0.55) { const d = daisy.clone(); d.position.set(s * (EDGE + 0.95 + hash(i, s + 41) * 1.8), 0.36, (hash(i, s + 43) - 0.5) * ROW); d.rotation.y = hash(i, s + 47) * 6; d.scale.setScalar(1.3); g.add(d); }
      for (let k = 0; k < 2; k++) if (hash(i, s + 17 + k) < 0.7) { const t = grass.clone(); t.position.set(s * (EDGE + 0.6 + hash(i, s + 19 + k) * 2.2), 0.36, (hash(i, s + 23 + k) - 0.5) * ROW); t.rotation.y = hash(i, k + 2) * 6; t.scale.setScalar(1.2); g.add(t); }
    }
    scene.add(g); rows.set(i, g);
  };
  const keepRows = (centre) => {
    for (let i = centre - 5; i <= centre + 12; i++) if (!rows.has(i)) makeRow(i);
    for (const [i, g] of rows) if (i < centre - 5 || i > centre + 12) { scene.remove(g); rows.delete(i); }
  };

  // ---- Camera: frames the full width of the pond and follows the frog out, moving on twos.
  let camZ = -1.4, dist = 10;
  const view = (a) => { dist = kit.frame(camera, a, { target: [0, 0.2, camZ], dir: [0, 5.2, 6], tallDir: [0, 8, 4], width: a >= 1 ? 10.4 : 9.6, height: 6.4, fov: 32, tallFov: 46 }); };
  const follow = (a) => {
    view(a);
    scene.fog.near = dist + 2.5; scene.fog.far = dist + 9;
    set.root.position.z = camZ;                       // the light rig and its shadow box travel with the view
  };
  let aspectNow = aspect;
  follow(aspectNow);

  const demo = !!(m.demo || headless);
  let lastT = 0;
  const api = {
    get game() { return game; },
    get demo() { return demo; },
    // Restart with a fresh pond. The game clock restarts at the current frame.
    restart(seed = Math.floor(Math.random() * 1e6)) {
      for (const g of rows.values()) scene.remove(g); rows.clear();
      game = new Game(seed); t0 = lastT; camZ = -1.4;
    },
    press(cmd) { return game.input(cmd, lastT - t0); },
    resize(a) { aspectNow = a; follow(a); },
    update(t) {
      lastT = t;
      const gt = t - t0;
      if (demo && game.state !== 'over') { const c = autopilot(game, gt); if (c) game.input(c, gt); }
      game.step(gt);
      if (demo && game.state === 'over' && gt - game.overAt > 1.6) { api.restart(game.seed + 1); return api.update(t); }

      const pose = game.pose(gt);
      const frogRow = Math.round(-pose.z / ROW);
      keepRows(frogRow);
      for (const [i, g] of rows) {
        const row = game.row(i);
        g.userData.pads.forEach((p, k) => {
          p.position.x = padX(row, row.pads[k], gt);
          p.rotation.z = 0.02 * Math.sin(gt * 2.3 + i);  // a slow rock on the water
        });
      }

      // Frog: hop arc and squash from the rules, plus a breath at rest, a sink after a splash, a tumble in the reeds.
      // Stand on the grass of a bank and on the leaf of a pad: blend the two heights across a hop between them.
      const rz = -pose.z / ROW, ra = Math.floor(rz), base = (r) => (game.row(r).bank ? 0.3 : 0.17);
      const ground = base(ra) + (base(ra + 1) - base(ra)) * (rz - ra);
      frog.position.set(pose.x, ground + pose.y - pose.sink * 0.55, pose.z);
      frog.rotation.set(pose.air > 0 && pose.air < 1 ? -(pose.air - 0.5) * 0.5 : 0, pose.yaw, 0);
      const breath = pose.air === 0 && game.state !== 'over' ? 1 + 0.025 * Math.sin(gt * 3.1) : 1;
      kit.squash(body, pose.s * breath);
      frog.visible = pose.sink < 1;
      if (game.state === 'over' && game.cause === 'reeds') {
        const k = Math.min((gt - game.overAt) / 0.5, 1);
        frog.rotation.z = Math.sign(pose.x) * -1.3 * kit.ease.back(k);
      }

      // Ripples: one when landing, two spreading after a splash. Drops fly up from a splash.
      const since = game.state === 'over' ? gt - game.overAt : pose.since ?? 9;
      rings.forEach((r, k) => {
        const g = since - k * 0.18, show = g >= 0 && g < 0.6 && (game.state === 'over' ? game.cause === 'splash' : k === 0 && pose.air === 0);
        r.visible = show;
        if (show) { const s = 0.3 + g * 1.6; r.scale.set(s, 1, s); r.position.set(pose.x, game.state === 'over' ? 0.12 : 0.15, pose.z); }
      });
      drops.forEach((d, k) => {
        const g = since, show = game.state === 'over' && game.cause === 'splash' && g < 0.5;
        d.visible = show;
        if (show) { const a = k / drops.length * Math.PI * 2; d.position.set(pose.x + Math.cos(a) * g * 0.9, 0.15 + 2.4 * g - 4.8 * g * g, pose.z + Math.sin(a) * g * 0.9); }
      });

      // Camera: move a third of the way to the frog each shot frame (a hand-cranked dolly), a little ahead of it.
      camZ += (pose.z - 1.2 - camZ) * 0.34;
      follow(aspectNow);
    },
  };
  api.update(0);
  return api;
}
