// A drawing that comes alive: the scene behind the front page, and what its "Copy the code" gives you.
//
//   import { drawing } from 'claymation/doodle';
//   export const { meta, build } = drawing({ who: [{ seed: 3, ops: [{ stroke: [[0, 0], [0.4, 1.2], ...], color: 'tomato' }] }] });
//
// The scene draws each line in crayon, lets it swell into clay, drops it on the table and leaves it to itself. ops are
// what was done to a creature, in order: stroke (a drawn line), limb (clay pulled out of the body), mark (a finger
// dent or groove) or sticker (a ready-made piece of clay, see lib/claystickers.js). Points are in world units, y up, with the table at y = 0.

export const COLORS = { tomato: 0xdb3f28, mustard: 0xf0ae27, leaf: 0x4b9a4a, sky: 0x3b84cc, plum: 0x7a4690, pink: 0xf08fa9, bone: 0xe2cda4, liquorice: 0x2e2b30 };
// The ready-made pieces (lib/claystickers.js has their shapes). Links hold their place in this list: add to its end.
export const STICKER_NAMES = ['eyes', 'glasses', 'nose', 'moustache', 'smile', 'ears', 'tophat', 'bow', 'star', 'heart', 'shades', 'bunny', 'crown', 'tie', 'flower', 'shoes', 'party', 'eye'];
export const PAPER = 0xf3ecdf;
export const colorOf = (c) => COLORS[c] ?? c;

export const SET = {
  light: [0xfff3e8, 2.9, [-3.2, 4.0, 2.4], 0xfffaf4, 0xf0cfb6, 1.2, 0xfff0e4, 0.8, 1.0],
  set: { backdrop: PAPER, size: 17, pool: 0.2, lampSize: 0.11, shadowSize: 4.2 },
  lens: { vignette: 0, grain: 0.02, blur: 0 },
};
const DIR = [0, 0.2, 1];
// The camera for a page or a film: the table a fifth of the way up, room above for whatever gets drawn.
export const view = (kit, camera, aspect, tall = 3.3, middle = tall * 0.33) => kit.frame(camera, aspect, aspect < 1
  ? { target: [0, middle, 0], dir: DIR, width: tall * 0.76, height: tall * 1.12, tallFov: 30 } : { target: [0, middle, 0], dir: DIR, width: tall * 0.9, height: tall });

// A line of crayon on the paper, for scenes that show the drawing being made. grow(k) shows the first part of it.
export function crayon(THREE, points, color, width = 0.075) {
  const n = points.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
  let along = 0;
  points.forEach(([x, y], i) => {
    const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, n - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    if (i) along += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    const w = width / 2 * (0.85 + 0.15 * Math.sin(along * 9));
    pos.set([x + nx * w, y + ny * w, 0, x - nx * w, y - ny * w, 0], i * 6); uv.set([along, 0, along, 1], i * 4);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { c: { value: new THREE.Color(color) } },
    vertexShader: 'varying vec2 v; varying vec2 q; void main(){ v = uv; q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 c; varying vec2 v; varying vec2 q;
      float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float e = 1.0 - abs(v.y * 2.0 - 1.0), n = 0.6 * h(q * 90.0) + 0.4 * h(q * 210.0); gl_FragColor = vec4(c, smoothstep(0.1, 0.5, e + 0.7 * n - 0.35)); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('; #include', ';\n        #include'),
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5;
  mesh.userData.grow = (k) => g.setDrawRange(0, Math.max(0, Math.round((n - 1) * Math.min(1, k))) * 6);
  return mesh;
}

const length = (p) => p.reduce((s, [x, y], i) => s + (i ? Math.hypot(x - p[i - 1][0], y - p[i - 1][1]) : 0), 0);

// Do one thing to a creature. Strokes after the first, limbs and marks are in the creature's own space.
export function perform(d, op) {
  if (op.stroke) return d.add({ points: op.stroke, color: colorOf(op.color), local: d.pieces.length > 0 });
  if (op.limb) return d.pull(op.limb, true);
  if (op.sticker) return d.stick({ ...op, color: colorOf(op.color) });
  return d.mark(op.mark);
}

// How far a new creature falls in each pose until it is on the table.
export function fall(height) { const out = []; let y = height, v = 0; while (y > 0) { v += 0.055 + height * 0.03; y = Math.max(0, y - v); out.push(y); } return out; }

// A sun, a cloud or a bird: something drawn high above the table, with room under it for somebody to stand, stays up
// there. Returns how high it hangs, or 0 for whoever belongs on the ground.
export function aloft(ops, d) { const low = Math.min(...ops[0].stroke.map((p) => p[1])) + d.foot; return low > 1 && low > d.height * 0.9 ? low : 0; }
export const bob = (up, i) => (up ? up + 0.035 * Math.sin(i / 24 * Math.PI) : 0);

// draw: show the drawing being made first. seconds: the length of the loop.
export function drawing({ who = [], draw = true, seconds = 8, tall, middle } = {}) {
  const meta = { size: [1080, 1350], fps: 12, seconds, loop: true, still: seconds * 0.55, ...SET };
  return { meta, build({ THREE, kit, scene, camera, aspect }) {
    view(kit, camera, aspect, tall, middle);
    const cast = who.map(({ seed = 1, ops }, i) => {
      const d = kit.doodle([], { seed }); ops.forEach((o) => perform(d, o));
      const low = Math.min(...ops[0].stroke.map((p) => p[1])), base = Math.max(0, low + d.foot), life = kit.alive(d, { seed, calm: true });
      // later lines were drawn in the creature's own space: put them back on the paper beside the first one
      const pens = ops.filter((o) => o.stroke).map((o, k) => {
        const line = k ? o.stroke.map(([x, y]) => [x + d.origin[0], y - d.foot + base]) : o.stroke.map(([x, y]) => [x, y - low - d.foot + base]), mesh = crayon(THREE, line, colorOf(o.color));
        return { mesh, poses: Math.round(Math.min(18, Math.max(k ? 3 : 9, length(line) * 3))) };
      });
      let at = 0; for (const p of pens) { p.from = at; at += p.poses + 1; p.mesh.visible = false; scene.add(p.mesh); }
      scene.add(d.group);
      const up = aloft(ops, d); return { d, pens, life, base, up, drops: up ? [] : fall(base), start: i * 9, strokes: at };
    });
    const frames = Math.round(seconds * 12); let at = -1;
    const ACT = ['wave', 'hop', 'dance', 'look', 'sneeze'];
    const plan = (c, k) => {                             // everything one creature does, by pose
      const born = c.strokes + 2, down = born + kit.ACTS.born.length - 1, land = down + c.drops.length;
      for (const p of c.pens) { p.mesh.visible = draw && k >= p.from && k < born + 1; p.mesh.userData.grow((k - p.from + 1) / p.poses); }
      c.d.group.visible = !draw || k >= born;
      const t = draw ? k : k + land + 6;
      c.life.at = [0, t < down ? c.base : t < land ? c.drops[t - down] : bob(c.up, t - land)];
      if (t === born) c.life.play('born'); if (t === down && !c.up) c.life.freeze({ squash: 1.08, sway: 0.6, look: [0, -0.6], mouth: 'oh' });
      if (t === land) { c.life.hold = null; c.life.play(c.up ? 'look' : 'drop'); }
      const since = t - land - kit.ACTS.drop.length - 3; if (since >= 0 && since % 24 === 0 && at < frames - 24) c.life.play(ACT[(c.d.seed + since / 24) % ACT.length]);
      if (c.d.group.visible) c.life.step();
    };
    return { cast, update(t, frame) {                     // acts carry over from pose to pose, so a jump in time plays up to it
      const f = ((frame % frames) + frames) % frames;
      if (f <= at) { at = -1; for (const c of cast) { c.life = kit.alive(c.d, { seed: c.d.seed, calm: true }); } }
      while (at < f) { at++; if (at === frames - 20) for (const c of cast) if (!c.life.hold) c.life.play('hop'); for (const c of cast) plan(c, at - (draw ? c.start - 4 : 0)); }
    }, resize(a) { view(kit, camera, a, tall, middle); } };
  } };
}

// Somebody's drawing given a part in another scene: it takes the place of whoever the scene calls its star, and does
// what they did. The others stand around where the scene has room.
//
//   import * as pond from 'claymation/scenes/lily-pond.js';
//   export const { meta, build } = starring(pond, { who: [{ seed: 3, ops: [...] }] });
export function starring(show, { who = [], size = [1080, 1080], still = show.meta.recast?.still ?? 0.25, say } = {}) {
  const loop = show.meta.seconds ?? 4, seconds = loop < 6 ? loop * 2 : loop;                       // twice round, so the star has time to act
  const day = show.meta.recast ?? {};
  return { meta: { ...show.meta, lens: { ...show.meta.lens, ...day.lens }, size, still, seconds }, build(ctx) {
    const { THREE, kit } = ctx, host = show.build(say ? { ...ctx, say } : ctx), { group, height, width, view, others = [], sky = [], away = [], beats, follow = 0 } = host.star; let shape = ctx.aspect;
    const fit = (a = shape) => { shape = a; const [x, ...rest] = view.target; kit.frame(ctx.camera, a, { ...view, target: [x + group.position.x * follow, ...rest] }); };
    fit();
    // A drawing has a front and hardly a side: it turns toward where it is going, but never out of our sight.
    const front = Math.atan2(view.dir?.[0] ?? 0, view.dir?.[2] ?? 1), turn = () => { group.rotation.y = front + 0.6 * Math.sin(group.rotation.y - front); };
    const put = ({ seed = 1, ops }, home, tall, wide, beside) => {
      const d = kit.doodle([], { seed }); ops.forEach((o) => perform(d, o));
      const box = new THREE.Group(), k = beside ? Math.max(0.45 * tall / d.height, Math.min(beside * 0.9, 1.5 * tall / d.height, 2.2 * tall / d.width)) : Math.min(tall / d.height, wide / d.width); box.scale.setScalar(k); box.position.x = -(d.origin[0] + (d.left + d.right) / 2) * k; box.add(d.group); home.add(box);
      d.group.traverse((o) => { if (o.material?.userData.clay) o.material.userData.clay.uClayDetail.value *= 0.85; });   // a set's sun rakes across the marks
      const mid = (d.left + d.right) / 2, eyes = d.eyes.reduce((s, e) => s + e.p[0], 0) / (d.eyes.length || 1);
      return { d, seed, home, box, up: aloft(ops, d), side: Math.abs(eyes - mid) > d.width * 0.17 ? Math.sign(eyes - mid) : 0, life: kit.alive(d, { seed, calm: true }) };
    };
    if (day.sky) Object.assign(ctx.set.backdrop.material, { emissive: new THREE.Color(day.sky), emissiveIntensity: 0.45 });     // paper under warm lamps goes grey
    host.star.dress?.(); group.clear(); for (const o of away) o.visible = false;                    // whatever would sit on its head
    const cast = [put(who[0], group, height, width)];
    // The bigger somebody was drawn, the more room they get. Everybody keeps the size they were drawn.
    const tallOf = (w) => { const d = kit.doodle([], { seed: w.seed, eyes: false }); w.ops.forEach((o) => perform(d, o)); const t = { w, tall: d.height, high: Boolean(sky.length && aloft(w.ops, d)) }; d.dispose(); return t; };
    const ground = [...others].sort((a, b) => b[3] - a[3]), air = [...sky];
    for (const { w, high } of who.slice(1).map(tallOf).sort((a, b) => b.tall - a.tall)) {
      const spot = (high ? air : ground).shift(); if (!spot) continue;
      const g = new THREE.Group(), [x, y, z, h, inTheWay] = spot; if (inTheWay) inTheWay.visible = false;
      g.position.set(x, y, z); ctx.scene.add(g); const c = put(w, g, h, h * 1.1, cast[0].box.scale.y); c.up = high ? y : 0; cast.push(c);
    }
    const floor = group.position.y; let at = -1, low = null, high = 0, leaps = 0;
    // An animal drawn from the side goes the way its face points.
    let was = null; const ahead = () => { const { side, box } = cast[0], x = group.position.x, go = was === null ? 0 : Math.sign(Math.round((x - was) * 100)); was = x; if (side && go && Math.sign(box.scale.x) !== side * go) { box.scale.x *= -1; box.position.x *= -1; } };
    const plan = (f) => {
      host.update((f / 12) % loop, f); ahead(); turn(); const y = group.position.y; low ??= y; const up = y - Math.min(low, floor || low), rising = up > high; if (up > 0.03 && high <= 0.03) leaps++; high = up;
      cast.forEach((c, i) => {
        if (!i && up > 0.03) c.life.freeze({ sway: Math.min(0.6, up * 1.2), mouth: 'oh', look: [0, 0.3], step: rising ? 0.9 : -0.5, squash: rising ? 1.12 : 1, twist: leaps % 3 === 2 ? (rising ? 0.45 : -0.3) : 0, bend: leaps % 3 === 0 ? (rising ? -0.18 : 0.14) : 0 }); else c.life.hold = null;
        const beat = !i && beats?.find(([at]) => at === f); if (beat) c.life.play(beat[1], { mirror: beat[2] });
        if (i && beats && !c.life.busy) {                    // the friends answer: a glance when the lead begins, then the same back
          const heard = beats.find(([at]) => at + 7 + 5 * i === f); if (heard) c.life.play(heard[1], { mirror: heard[1] === 'look' ? c.home.position.x > group.position.x : !heard[2] });
        }
        if (!beats && f % 27 === (i ? 9 : 4) && !c.life.busy && !c.life.hold) c.life.play(i || f > 20 ? 'wave' : 'look');
        if (i) {                                                       // they watch the lead, and duck when it sails over them
          const dx = group.position.x - c.home.position.x, side = Math.sign(dx); c.life.look = [Math.max(-0.9, Math.min(0.9, dx)), up > 0.1 ? 0.5 : 0];
          if (c.side0 && side !== c.side0 && up > 0.1 && !c.life.busy) c.life.play('amazed'); c.side0 = side;
        }
        if (i && c.up) c.home.position.y = bob(c.up, f);
        c.life.step();
      });
    };
    return { ...host, cast, resize: fit, update(t, frame) {
      const f = ((frame % Math.round(seconds * 12)) + Math.round(seconds * 12)) % Math.round(seconds * 12);
      if (f <= at) { at = -1; was = low = null; high = leaps = 0; for (const c of cast) c.side0 = 0; for (const c of cast) c.life = kit.alive(c.d, { seed: c.seed, calm: true }); }
      while (at < f) plan(++at);
      if (follow) fit();
    } };
  } };
}

const hand = (points, x, h) => points.map(([a, b]) => [x + (a - 50) / 100 * h, (97 - b) / 100 * h]);     // from a 100 x 100 sketch
const CAT = [[8, 64], [12, 40], [10, 20], [11, 7], [20, 14], [28, 20], [36, 20], [45, 12], [53, 5], [54, 20], [54, 34], [59, 47], [68, 51], [76, 48], [83, 38], [87, 28], [94, 28], [95, 37], [90, 52], [80, 62], [65, 67], [62, 80], [61, 96], [48, 96], [47, 75], [28, 75], [26, 97], [13, 96], [13, 74], [8, 65]];
const BLOB = [[50, 12], [70, 16], [84, 32], [88, 52], [82, 72], [66, 80], [48, 81], [28, 76], [16, 60], [14, 40], [24, 22], [40, 13], [49, 12]];
export const { meta, build } = drawing({ tall: 3.1, middle: 0.75, who: [
  { seed: 46, ops: [{ stroke: hand(CAT, 0.62, 1.4), color: 'tomato' }] },
  { seed: 12, ops: [{ stroke: hand(BLOB, -0.75, 1.1), color: 'sky' }, { stroke: [[-0.16, 0.12], [-0.17, -0.2]], color: 'mustard' }, { stroke: [[0.14, 0.12], [0.16, -0.2]], color: 'mustard' }] },
] });
