# Shapes: modelling in clay

Every clay piece starts as a signed distance function: `(x, y, z) => distance`, negative inside. You build one from primitives (`kit.sd`), combine them with operators (`kit.op`), and turn the result into a mesh with `kit.piece`. Units are world units. A character is about 1 tall and a set is about 6 wide, so think in "a hand-sized model is 1".

## Primitives: `kit.sd`

| Call | Shape |
| --- | --- |
| `sphere(cx, cy, cz, r)` | ball |
| `ellipsoid(cx, cy, cz, rx, ry, rz)` | squashed or stretched ball. Most bodies, heads, leaves and pebbles |
| `capsule(a, b, ra, rb = ra)` | a rolled coil from point `a` to point `b`, tapering from `ra` to `rb`. Limbs, beaks, stems, horns |
| `box(cx, cy, cz, hx, hy, hz, r)` | rounded block (half sizes). Keep `r > 0`, because clay never has a sharp edge |
| `torus(cx, cy, cz, R, r)` | donut lying flat in xz |
| `cylinder(cx, cy, cz, radius, halfHeight, r)` | rounded puck standing on y. Plates, coins, stems, towers |
| `cone(cx, cy, cz, rb, rt, h, r)` | cone standing flat on `cy`: base radius `rb`, top radius `rt` at `cy + h`, edges rounded by `r` (a fifth of the smaller of `rb` and `h` by default). Tree tops, party hats, tent roofs, spikes, chimneys |
| `drop(cx, cy, cz, rb, rt, h)` | soft blob tapering up to a round tip: a ball of `rb` about `cy`, drawn up to `rt` at `cy + h`. Its base is round and dips `rb / 2` below `cy`, so sink it into what it grows from. Beaks, buds, blades of grass, drips, flames |
| `coil(points, r0, r1 = r0)` | a snake of clay along a path, tapering. Tails, rims, handles, ropes, hair strands, steam trails |
| `spiral(cx, cy, cz, r0, r1, tube, gap = 0)` | flat spiral of rolled clay. Cinnamon rolls, snail shells, coiled mats, pot bases |

## Operators: `kit.op`

| Call | What it does |
| --- | --- |
| `union(...f)` | hard union: pieces touching with a visible seam |
| `blend(k, ...f)` | pieces melted together, with the join smoothed over a width of `k` (a thumb-smoothed join) |
| `carve(k, a, b)` | `a` with `b` scooped out, rolled edge `k`. Mouths, nostrils, holes, tool lines, veins, notches |
| `intersect(a, b)` | keep only where both are. Cut a shape flat (`intersect(f, box)`), take a slice |
| `skin(base, region, thickness, k)` | a patch pressed onto `base`, cut to `region`. Bellies, cheeks, stripes, icing, labels, a soil band |
| `inflate(f, r)` | fatten every surface by `r` |
| `move(f, dx, dy, dz)` | translate |
| `rotateX/Y/Z(f, a)` | rotate about the origin (radians) |
| `scale(f, sx, sy, sz)` | stretch about the origin |
| `squash(f, sy, y0 = 0)` | volume-keeping squash or stretch about height `y0` |
| `folds(f, across, spacing, depth)` | soft cloth folds: ridges `spacing` apart across direction `across`. Curtains, sacks, tent walls, a balloon lying half filled |

Stripes, field strips, a striped roof or a patchwork: thin skins cut into narrow bands tear at their edges at normal detail. Instead, split the shape itself into slices that fit together (`op.intersect(shape, band)` for one colour and `op.intersect(shape, everythingElse)` for the other), each a full-thickness piece. The seams come out clean. The balloon in balloon-hill is built this way.

## Making the mesh

```js
const mesh = kit.piece(shape, [x0, y0, z0, x1, y1, z1], 0xd8453b, {
  seed: 7,        // different per piece: lumps and dents differ, even on two copies of one shape
  lumps: 1,       // uneven pressure all over (0 = none, 0.3 = smooth and careful, 1.5 = rough)
  dents: 2,       // thumb presses
  flats: 0,       // broad facets where a thumb flattened the clay: 10 to 16 on a big smooth body keeps it from looking inflated
  detail: 48,     // grid cells per world unit
  floor: 0,       // local y of the ground, for the darkening where it meets the floor; null if it sits on nothing
  material: {},   // options for kit.clay (below)
  ao: 1,          // baked contact shading strength
});
```

`kit.sculpt(shape, bounds, { detail, ao, aoReach, floor })` returns only the geometry, if you need it. `kit.handmade(shape, { seed, size, amount, dents, dentSize, flats, bounds })` adds the lumps on its own.

### The clay material: `kit.clay(colour, opts)`

| Option | Default | Meaning |
| --- | --- | --- |
| `detail` | 1 | depth of the finger marks (0 smooth, 2 rough) |
| `prints` | 0.6 | how many fingerprints show (0 to 1) |
| `scale` | 4 | marks per world unit. Lower it for small pieces seen close up, raise it for big ones seen from far away |
| `boil` | 0.004 | how far the surface shifts between frames. 0 to switch it off |
| `shine` | 0.35 | 0 is chalky new clay, 1 is clay handled warm and smooth (water, eyes' whites, glazed food) |
| `tint` | 0.5 | how uneven the colour is |
| `wax` | 1 | how much light the clay lets in: shadows stay saturated and edges facing away from the light glow a little, as real plasticine does. 0 for chalky, opaque clay (stone, dry mud); about 0.3 for big background surfaces |
| `grip` | 0 | how much darker the hollows of the marks are than the ridges. 0.3 to 0.5 for a model seen close up |
| `offset` | from the seed | moves the marks, so copies of a shape don't carry the same prints |
| `hand` | 0 | 1 for a model that fills the frame: thumbed cups that meet in soft ridges, drag lines, and light that soaks through the edges. Costs more to draw, so leave it off for sets and small pieces |
| `vertexColors` | false | must be `true` on a material you share between pieces, to keep the baked contact shading |

The marks follow the piece's own coordinates, so they stay stuck to the piece as it moves. Pass a colour to `piece` and it makes a material for you. To share one material between many pieces, make it with `kit.clay(c, { vertexColors: true })`. Without `vertexColors` a piece silently loses its contact shading and looks flat.

`kit.bead(colour, { gloss })` is the glossy material for eyes, buttons, berries and gems. `kit.eye(radius, { white, pupil, pupilSize })` returns a group with a clay white and a bead pupil, looking along +z. Its pupil is in `eye.userData.pupil`, so you can move it to make the eye look somewhere.

### Long runs: `kit.strip(profile, length, opts)`

Banks, roads, garden walls, kerbs, the edge of a table: anything long would need a huge sculpt grid. A strip sweeps a cross section along z instead.

```js
const profile = kit.roundedProfile(0.8, 0.25);           // [[x, y], ...] width 0.8, height 0.25, rolled top
const geo = kit.strip(profile, 4, { start: -2, lumps: 0.025, size: 0.3, seed: 1, shade: 0.3, spacing: 0.04 });
const bank = new THREE.Mesh(geo, kit.clay(0x9a7a58, { vertexColors: true }));
bank.castShadow = bank.receiveShadow = true;
```

The geometry sits at its real z (from `start` to `start + length`), and the lumps follow world position. So strips laid end to end join with no seam, which is how pad-hop lays an endless bank as the camera travels. Mirror a strip for the other side with `mesh.scale.x = -1`. Write your own profile for other cross sections: draw from one bottom edge, over the top, to the other bottom edge.

## Colour in patches: `paint` and `paintGeometry`

Stripes, panels and fields don't need a piece per colour. `piece(f, bounds, c, { paint: (x, y, z) => colour })`
colours one sculpt by position (it also gets the surface normal as a fourth argument, for colour by which way a face points), and the patches meet with no gap. Every piece samples its whole bounds, so a
hill with three field pieces on it costs four hills; painted, it costs one. Raise a hedge or a seam out of the
shape itself (subtract a small bump from the distance) and paint it darker. For copies of one shape in different
colours (a sky of balloons), sculpt once in white and give each copy `paintGeometry(mesh.geometry.clone(), fn)`.
Blend colours over a few cells (`smoothstep`) where they meet, or the edge follows the mesh in a staircase.
Keep separate pieces when the join should show as a real seam you could press a nail into.

## Words and logos: `kit.text`, `kit.logo`

```js
const word = kit.text('HELLO', [0xd8574a, 0xeea64a, 0x7fae58], { size: 0.8 });   // a Group, one mesh per letter
word.children[1].position.y = 0.3;                                                 // the E hops
const sign = kit.text('OPEN\nDAILY', 0xf4e9d6, { style: 'slab', size: 0.4, align: 'left' });
const heart = kit.logo('M12 21C5 15 2 11 2 7.5A4.5 4.5 0 0 1 12 5a4.5 4.5 0 0 1 10 2.5C22 11 19 15 12 21z', 0xe8848f, { size: 0.6, depth: 0.22 });
```

- Styles: `coil` rolls each stroke from a snake of clay (the default, and the most clay-like), `slab` cuts the letter from a pressed sheet, `puffy` is a slab rounded right over. `weight` is the stroke radius as a share of the cap height (0.09 sturdy, 0.05 thin, 0.14 chunky).
- Everything stands upright in the xy plane facing +z, base on y = 0. Each letter's origin is the middle of its foot, so `kit.hop` and `kit.squash` work on letters as on characters. To lay a word on the floor, turn the group: `rotation.x = -Math.PI / 2`.
- Letters are hand-placed: each tilts and sits a little off the line (`wobble`, 0 for dead straight). Colours given as a list go to the letters in turn.
- The font has A to Z, 0 to 9 and `. , ! ? ' " - + : / & # * ( )`; lower case is drawn as upper case. A page in a browser can spell any script (it traces the machine's font); `render.mjs` cannot, so for a film anything else (Thai, a brand mark, a hand-lettered word) goes through `kit.logo`: the user converts it to an SVG path in any vector editor. Pass `fillRule: 'nonzero'` for text converted from a font if its letters come out with holes. Lines thinner than about 0.03 world units are too fine for clay: thicken them with `inflate`.
- `kit.textShape` and `kit.logoShape` return the distance functions instead of meshes. Carve a cutter's hole with one (`clay-letters.js` cuts the heart out of a sheet of clay this way), or press a label onto a piece with `op.skin`.

## Lessons (each one cost a round of fixing)

1. **Blend width.** Keep `k` in `blend` smaller than the thinnest part being joined. With k = 0.2 on a leg of radius 0.08, the leg melts into a puddle. A quarter of the smaller piece is a good start.
2. **Patches are skins.** A belly modelled as a separate ellipsoid half-buried in the body shows lumpy edges and z-fighting. Use `op.skin(body, region, 0.03 to 0.06)`, with the same `body` function as the base piece, and make it its own piece in its own colour. Thickness must be more than the base's lumps, or the base pokes through.
3. **Cells across thin parts.** `detail` is cells per world unit. A part needs at least 4 cells across its thinnest width, so a whisker of radius 0.01 needs detail of about 200. Sculpt thin parts as their own small piece with high detail, not as part of a big low-detail piece.
4. **Bounds hold the shape after every transform.** Where a shape runs past its bounds, the mesh is cut there and closed with a flat face. That is handy on purpose (a foot or a shell pressed flat where it rests, with the bounds starting at y = 0) and a fault by accident (a flat slice off an ear). After `op.move`, `op.rotateY` or `op.scale`, check where the shape ended up and give it some air (about 0.05).
5. **`op.scale` and `op.squash` work about the origin** (squash about `y0`). Model the shape at the origin, scale it, then move it. Otherwise it slides away as it scales. A path that should lie flat after `op.scale(f, 1, 0.45, 1)` must have its points' y divided by 0.45 first.
6. **Rims are coils.** A cup rim, the edge of a pond or a pie crust looks hand-made as a rolled coil laid along the edge (`sd.coil` on a circle of points) and blended or placed on top. A torus looks machined.
7. **Steam and smoke are separate puffs.** Use three to five small blobs along a wobbly path, each its own piece, moved on twos. Not one long smooth tube.
8. **Repeat, don't re-sculpt.** For many copies (seeds on bread, flowers, pads, pebbles), sculpt two or three variants and `clone()` them, with a different rotation and scale each. Sculpting time and memory stay low, and the variety still reads.
9. **One colour, one piece.** Two colours in one sculpt is impossible, by design. A red cap with white spots is a cap piece plus spot pieces. Real clay is made that way too.
10. **Seams on purpose.** Where two different pieces meet (a head on a body of another colour, a hat), let them overlap a little so they press into each other. A visible gap reads as two separate objects.
11. **Flat bottoms.** Anything that sits on the floor should be cut flat a little below 0 (`op.intersect(f, sd.box(...))` or let the floor hide it) and have `floor: 0` for its contact shading. A piece standing on another piece, or in the air, gets `floor: null`.
12. **Big flat pieces get low detail.** A ground slab or a pond of 5 × 5 at detail 48 is a million samples and a heavy mesh. Use detail 20 to 30 and add surface interest with the material (`detail`, `scale`).
13. **Many repeats of one detail: look up the nearest.** A shape built from a dozen carved grooves, scales or tiles tests every one of them at every sample, and the sculpt slows to seconds. When the repeats sit in a pattern, work out which one or two are nearest (by angle round a log, by grid cell on a roof) and test only those. The snail's log does this for its eleven bark grooves and sculpts three times as fast. A ring of repeats that is really one round shape (a plate's rolled rim) is cheapest of all as a torus, and one sculpted berry turned three ways reads as three berries.
14. **The ground and far shapes need no sculpting.** A plane with vertex colours, or plain three.js geometry under the clay material, is free to build. Out of focus at the back of the set, nobody can tell. See "Depth" in `set-light-lens.md`.

## Recipes

- **Face.** The head is an ellipsoid. Eyes are `kit.eye`, placed so they press slightly into the head, set a little apart and turned out a touch (`rotation.y = ±0.15`). The mouth is `op.carve(0.02, head, capsule)` along a smile curve. Cheeks are `op.skin` patches in pink. The nose is a small ball blended on.
- **Character body.** An ellipsoid torso, with limbs as capsules blended in at `k` about a quarter of their radius. Feet are flattened ellipsoids, their own piece in their own colour. Put the group's origin at the feet, so that `kit.squash` squashes about the ground.
- **Animals (cats, foxes, dogs, mice, bear cubs).** Use `kit.critter()` rather than a body ellipsoid with a head blended on: that comes out as a smooth loaf with no paws and a small face. It builds a chest and haunch melted together, legs ending in paws, a head with a muzzle, ears and eyes, and a tail, then paints the belly, chin, socks and tail tip on.
  ```js
  const fox = kit.critter({ pose: 'curl', ears: 'fox', muzzle: 0.9, tail: 'brush',
    colors: { coat: 0xd2692f, belly: 0xf3e8d6, points: 0x3d2c25 } });
  fox.group.scale.setScalar(1.7); scene.add(fox.group);
  // update(t): kit.squash(fox.body, 1 + 0.015 * Math.sin(t * Math.PI));   fox.head turns and nods on its own
  ```
  Poses: `stand`, `loaf` (lying, paws tucked, tail round the front: a cat asleep on a sill) and `curl` (nose to tail, chin on the tail). A cat is `ears: 'cat', muzzle: 0.15, tail: 'thin'`, with `stripes` for a tabby and `eyes: 'closed'` asleep. Turn the group so the face is towards the camera, and scale it until the face is at least a tenth of the frame's height.
- **Plants.** Leaves are ellipsoids cut flat with `op.intersect`, a vein carved in, and squashed. Stems are coils. Grass is a union of cones in one piece. Give each blade at least 0.04 across at the base and a rounded tip (top radius about 0.012). Thinner blades read as dark spikes, not clay. Trees are a trunk capsule plus three or four overlapping balls for the canopy.
- **Calm water.** A flat, high-`shine` slab (`material: { shine: 0.75, scale: 2.5 }`) with pale stroke coils pressed onto the top as swirls. Ripples are thin torus rings that grow and fade on twos.
- **Waves and the sea.** Don't build waves from coils or tubes laid on a flat slab: from a low camera they read as white sausages on a floor. Use `kit.sea()`, one slab pushed up into swells, and call `pose(t)` in `update(t)`:
  ```js
  const ocean = kit.sea({ width: 16, depth: 14, loop: meta.seconds,
    swells: [{ dir: [0.12, 1], length: 1.7, height: 0.2, sharp: 0.8, lean: 0.6, turns: 2 },
             { dir: [-0.5, 1], length: 1.05, height: 0.08, turns: 3 }],
    shores: [{ x: 0, z: -1, r: 0.95 }] });          // foam rings the rock standing at (0, -1)
  scene.add(ocean.mesh);
  // update(t): ocean.pose(t);
  ```
  Two or three swells at different angles; one alone looks like corrugated card. Keep the camera low (eye height a little above the crests) so the swells overlap and hide the far edge. `heightAt(x, z, t)` floats a boat or gull on the surface, and finding the `t` where it peaks at a rock tells you when to throw spray. Spray is a few white `piece` blobs on a parabola, with a little emissive so they still read as white at night.
- **Food.** One flat colour makes food look like a toy. Bake it: anything from the oven gets `paint: kit.baked({ cut })`, golden on top, browned lips along the scoring, paler sides, the crumb inside the cuts and a little flour, all in one piece (a crumb skin laid in the cuts leaves a dark seam round it). Bread is a box blended with an ellipsoid, scored with `op.carve(0.03, loaf, cuts)`, `lumps: 1.4`. Fruit is a ball with pits carved in, a coil stem and a leaf piece. Fried egg white is a flattened blob with a high-shine yolk on top.
- **Logs and branches.** A rounded cylinder turned on its side (`op.rotateZ(sd.cylinder(...), π/2)`) with bark grooves carved along it as coils, cut flat underneath. Press the cut end on as a pale skin with a darker spiral for the rings, and moss on top as a rough green skin (snail-log).
- **Shells and swirls.** `sd.spiral` turned upright with `op.rotateX(f, π/2)` and thickened with `op.scale(f, 1, 1, 1.35)` is a snail shell. Lying flat, it is a cinnamon roll or a coiled mat.
- **Buildings.** Walls are a rounded box. A gable roof is a rotated box cut flat with `intersect`. Windows and doors are carved holes with a thin coil frame and a coloured pane piece behind. Add a bead door knob.
- **Striped or segmented objects (a balloon, a beach ball, an umbrella).** Split one shape into alternating slices by intersecting it with a function that is positive or negative by angle. Make one piece per colour, with the same base shape.
