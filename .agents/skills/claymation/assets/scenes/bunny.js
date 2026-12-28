// A clay bunny hops on the spot. The shortest whole scene: change a number and see what happens.
export const meta = { seconds: 2, light: 'studio', set: { backdrop: 0xf3c871 }, lens: { vignette: 0, blur: 0 } };

export function build({ kit, scene, camera, aspect }) {
  const { sd, op, piece, eye } = kit;
  kit.frame(camera, aspect, { target: [0, 0.82, 0], dir: [0.12, 0.3, 1], width: 2.3, height: 2.3 });

  // kit.sd has the shapes and kit.op joins them. A piece is a shape, the box it fits in (two corners) and a colour.
  const ear = (side) => sd.capsule([side * 0.15, 0.75, 0], [side * 0.22, 1.22, 0], 0.1, 0.075);
  const body = op.blend(0.08, sd.ellipsoid(0, 0.42, 0, 0.42, 0.42, 0.36), ear(-1), ear(1));
  const bunny = piece(body, [-0.6, -0.1, -0.5, 0.6, 1.4, 0.5], 0xf58aa5, { material: { hand: 1 } });
  scene.add(bunny);

  for (const side of [-1, 1]) {
    const e = eye(0.09); e.position.set(side * 0.13, 0.54, 0.33); e.rotation.x = -0.3; bunny.add(e);
  }
  const nose = piece(sd.sphere(0, 0, 0, 0.05), [-0.1, -0.1, -0.1, 0.1, 0.1, 0.1], 0xd8435f);
  nose.position.set(0, 0.42, 0.37); bunny.add(nose);

  // Called twelve times a second with the time in seconds.
  return {
    update(t) {
      const h = kit.hop(t, 1, 0.35);          // one hop a second, 0.35 high
      bunny.position.y = h.y; kit.squash(bunny, h.s);
      bunny.rotation.z = 0.08 * Math.sin(Math.PI * t);
    },
  };
}
