// clayalive.js: what a clay creature does when nobody tells it to.
//
//   const life = kit.alive(d, { seed: 3 });      // d from kit.doodle()
//   life.step();                                 // once per pose, in the scene's update()
//   life.play('hop');  life.look = [0.4, 0.1];   // or null to let it look where it likes
//
// Each act is an exposure sheet, the way an animator writes one: a row per pose, twelve to the second. Anticipation
// takes two or three rows, the fast part one or two, and what follows is held long enough to read. Values not named
// are at rest.

import { REST } from './claydoodle.js';

const S = (...rows) => rows;
const hold = (row, n) => Array.from({ length: n }, () => row);
const flip = (rows) => rows.map((r) => ({ ...r, ...(r.phase && { phase: -r.phase }), ...(r.bend && { bend: -r.bend }), ...(r.lean && { lean: -r.lean }), ...(r.roll && { roll: -r.roll }), ...(r.turn && { turn: -r.turn }), ...(r.twist && { twist: -r.twist }), ...(r.x && { x: -r.x }), ...(r.look && { look: [-r.look[0], r.look[1]] }) }));

export const ACTS = {
  // out of the paper: the line fills, puffs up past its size, settles, and the eyes come last
  born: S({ swell: 0.1, eyes: 0 }, { swell: 0.4, eyes: 0 }, { swell: 0.95, eyes: 0, squash: 1.04 }, { swell: 1.28, eyes: 0, squash: 0.95 }, { swell: 0.92, eyes: 0.5, shut: 1, squash: 1.03 }, { swell: 1.03, eyes: 1.2, shut: 1 }, { shut: 0.5 }, { shut: 0, look: [0, 0] }, { look: [0, -0.8] }, { look: [0, -1], mouth: 'oh' }),
  hop: S({ squash: 0.88, look: [0, 0.6] }, { squash: 0.74, look: [0, 0.8] }, { squash: 0.72, shut: 0.4 }, { squash: 1.24, y: 0.2, sway: 0.5 }, { squash: 1.14, y: 0.4, sway: 0.8, mouth: 'oh' }, { squash: 1.03, y: 0.47, sway: 0.9, mouth: 'oh' }, { squash: 1.06, y: 0.36, sway: 0.6 }, { squash: 1.16, y: 0.12, sway: 0.2 }, { squash: 0.7, shut: 1, sway: -0.4 }, { squash: 0.82, shut: 0.5, sway: -0.2 }, { squash: 1.07, sway: 0.15 }, { squash: 0.98 }),
  look: S({ look: [-0.5, 0] }, ...hold({ look: [-1, 0.1], twist: -0.22, bend: -0.05 }, 7), { look: [0, -0.2], shut: 1 }, { look: [0.6, 0], twist: 0.1 }, ...hold({ look: [1, 0.15], twist: 0.26, bend: 0.06 }, 8), { look: [0.3, 0], shut: 1, twist: 0.1 }, {}),
  wave: S({ sway: -0.2, lean: 0.03 }, { sway: 0.5, bend: 0.06 }, { sway: 0.85, bend: 0.09, mouth: 'smile' }, { sway: 0.3, bend: 0.07 }, { sway: 0.85, bend: 0.1 }, { sway: 0.3, bend: 0.08 }, { sway: 0.8, bend: 0.09 }, { sway: 0.2, bend: 0.04 }, { sway: -0.1 }, {}),
  dance: S(...[1, 2].flatMap(() => [{ bend: 0.16, squash: 0.93, sway: 0.5, lean: 0.03 }, { bend: 0.3, squash: 0.86, sway: 0.7, look: [0.6, 0] }, { bend: 0.1, squash: 1.08, sway: 0.1 }, { bend: -0.16, squash: 0.93, sway: -0.3, lean: -0.03 }, { bend: -0.3, squash: 0.86, sway: -0.5, look: [-0.6, 0] }, { bend: -0.1, squash: 1.08 }]), { squash: 0.94 }, {}),
  sneeze: S({ shut: 0.4, mouth: 'flat' }, { shut: 0.6, bend: -0.07, squash: 1.03, mouth: 'oh' }, { shut: 0.5, bend: -0.05, squash: 1.02, mouth: 'flat' }, { shut: 0.8, bend: -0.15, squash: 1.08, mouth: 'oh' }, ...hold({ shut: 0.9, bend: -0.24, squash: 1.14, mouth: 'oh' }, 4), { shut: 1, bend: 0.4, squash: 0.68, sway: 1, mouth: 'flat' }, { shut: 1, bend: 0.3, squash: 0.76, sway: 0.5, mouth: 'flat' }, { shut: 0.9, bend: 0.1, squash: 1.06 }, ...hold({ shut: 0.25, mouth: 'flat', look: [0, 0.1] }, 6), {}),
  peek: S({ squash: 0.95 }, { turn: 0.25, squash: 0.97 }, ...hold({ turn: 0.55, look: [-0.9, 0.1] }, 6), { turn: 0.3, shut: 1 }, { turn: -0.1 }, { turn: -0.04 }, {}),
  stretch: S({ squash: 0.93, shut: 0.7 }, { squash: 0.88, shut: 1 }, { squash: 1.1, shut: 1, sway: 0.7 }, ...hold({ squash: 1.2, shut: 1, sway: 1, bend: 0.06, mouth: 'oh' }, 5), { squash: 1.06, shut: 0.7, sway: 0.4 }, { squash: 0.92, shut: 0.4 }, { squash: 1.02 }, {}),
  puzzled: S({ look: [0.2, 0.7] }, ...hold({ look: [0.4, 0.95], lean: 0.1, bend: 0.1, mouth: 'flat' }, 9), { shut: 1, lean: 0.04 }, {}),
  // answers to a hand
  drop: S({ squash: 0.62, shut: 1, sway: -0.6 }, { squash: 0.7, shut: 1, sway: -0.3 }, { squash: 1.16, shut: 0.6, sway: 0.3 }, { squash: 0.92, sway: -0.1 }, { squash: 1.04 }, { shut: 1 }, ...hold({ look: [0, 0.1] }, 3), {}),
  giggle: S({ squash: 0.93, shut: 0.7, bend: 0.06 }, { squash: 1.05, shut: 0.7, bend: -0.06, sway: 0.3 }, { squash: 0.94, shut: 0.7, bend: 0.05 }, { squash: 1.04, shut: 0.7, bend: -0.05, sway: 0.3 }, { squash: 0.97, shut: 0.4 }, {}),
  huff: S({ squash: 0.9, shut: 1, mouth: 'flat' }, { squash: 1.05, shut: 0.3, mouth: 'frown' }, ...hold({ shut: 0.42, mouth: 'frown', look: [0, -0.1], lean: 0.02 }, 9), { shut: 1, mouth: 'flat' }, {}),
  // poked once too often: over it goes, thinks about it, and is up again
  topple: S({ roll: 0.12, mouth: 'oh' }, { roll: -0.1, mouth: 'oh' }, { roll: 0.3, mouth: 'oh', look: [1, 0] }, { roll: 0.75, mouth: 'oh', sway: 0.8 }, { roll: 1.35, mouth: 'oh', sway: 1 }, { roll: 1.62, squash: 0.94, shut: 1, sway: -0.4, mouth: 'flat' }, { roll: 1.48, shut: 1, mouth: 'flat' }, ...hold({ roll: 1.57, shut: 0.2, mouth: 'flat', look: [-0.6, 0.6] }, 9), { roll: 1.57, shut: 1, mouth: 'flat' }, { roll: 1.66, squash: 0.92, shut: 0.6 }, { roll: 0.9, sway: 0.8 }, { roll: 0.15, squash: 1.1, y: 0.08 }, { roll: -0.14, squash: 0.84, shut: 1 }, { roll: 0.05, squash: 1.05 }, { squash: 0.98 }, {}),
  // let go of after being held down
  spring: S({ squash: 1.3, sway: 0.6, mouth: 'oh' }, { squash: 1.2, y: 0.3, sway: 0.9, mouth: 'oh' }, { squash: 1.06, y: 0.52, sway: 1, mouth: 'oh' }, { squash: 1.02, y: 0.56, sway: 0.9, mouth: 'oh' }, { squash: 1.08, y: 0.4, sway: 0.5 }, { squash: 1.16, y: 0.12 }, { squash: 0.66, shut: 1, sway: -0.5 }, { squash: 0.84, shut: 0.7 }, { squash: 1.1, shut: 0.6, bend: 0.06 }, { squash: 0.95, shut: 0.6, bend: -0.05 }, { squash: 1.02 }, {}),
  shove: S({ bend: -0.12, look: [-0.8, 0] }, { bend: -0.2, squash: 0.94, look: [1, 0] }, { bend: -0.22, squash: 0.92, look: [1, 0] }, { bend: 0.42, lean: 0.12, squash: 1.06, sway: 0.7, look: [1, 0] }, { bend: 0.46, lean: 0.12, sway: 0.5, look: [1, 0] }, { bend: 0.2, look: [1, 0] }, ...hold({ look: [1, -0.2], mouth: 'smile' }, 8), { shut: 1 }, {}),
  // How it gets about depends on how it is built: on legs, along the table like a caterpillar, or rocking from edge to edge.
  walk: S({ squash: 0.96, look: [0.7, 0] }, ...[0, 1, 2, 3].flatMap((i) => { const s = i % 2 ? -1 : 1, x = i * 0.07; return [{ x: x + 0.02, step: s * 0.6, lift: s, lean: -s * 0.05, squash: 1.03 }, { x: x + 0.045, step: s, lift: s * 0.4, lean: -s * 0.03, squash: 1 }, { x: x + 0.07, step: s * 0.9, lean: 0, squash: 0.94 }].map((r) => ({ ...r, look: [0.7, 0], sway: s * 0.35 })); }), ...hold({ x: 0.28, look: [0, 0.2] }, 5), { x: 0.28, shut: 1, look: [-0.7, 0] },
    ...[0, 1, 2, 3].flatMap((i) => { const s = i % 2 ? 1 : -1, x = 0.28 - i * 0.07; return [{ x: x - 0.02, step: s * 0.6, lift: s, lean: -s * 0.05, squash: 1.03 }, { x: x - 0.045, step: s, lift: s * 0.4, lean: -s * 0.03, squash: 1 }, { x: x - 0.07, step: s * 0.9, squash: 0.94 }].map((r) => ({ ...r, look: [-0.7, 0], sway: s * 0.35 })); }), { squash: 1.03 }, {}),
  creep: S(...Array.from({ length: 26 }, (_, i) => { const k = Math.min(1, i / 4, (25 - i) / 4), out = i < 13; return { ripple: 0.13 * k, phase: (out ? -1 : 1) * i * 0.75, x: 0.3 * Math.sin(Math.PI * i / 25), look: [out ? 0.8 : -0.8, 0] }; }), {}),
  waddle: S({ squash: 0.93, look: [0.7, 0] }, ...[1, -1, 1, -1, 1, -1].flatMap((s, i) => { const x = 0.24 * Math.sin(Math.PI * (i + 1) / 7); return [{ roll: s * 0.1, squash: 1.03, x, sway: s * 0.5 }, { roll: s * 0.16, x, sway: s * 0.7 }, { roll: s * 0.05, squash: 0.95, x }].map((r) => ({ ...r, look: [i < 3 ? 0.7 : -0.7, 0] })); }), { squash: 0.96 }, {}),
  // hello, from somebody with no arms to wave
  bow: S({ squash: 1.05, look: [0, 0.2] }, { squash: 1.08, bend: -0.05 }, { bend: 0.16, squash: 0.95, shut: 0.5 }, ...hold({ bend: 0.3, squash: 0.88, shut: 1 }, 4), { bend: 0.14, shut: 0.5 }, { squash: 1.05, bend: -0.03 }, {}),
  amazed: S({ squash: 0.9, mouth: 'oh' }, { squash: 1.12, mouth: 'oh' }, ...hold({ squash: 1.03, mouth: 'oh' }, 6), { shut: 1 }, {}),
};
const IDLE = ['look', 'hop', 'wave', 'peek', 'dance', 'stretch', 'sneeze', 'puzzled', 'go'];

export function alive(d, { seed = 1, calm = false } = {}) {
  let s = (seed * 7919 + 17) % 2147483647, frame = 0, act = null, at = 0, wait = 10; const turns = [...IDLE];
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let blink = 14 + Math.floor(rnd() * 30);
  const life = {
    look: null, hold: null, d, at: [0, 0],
    get busy() { return Boolean(act); },
    // 'go' is a walk for whoever has legs, and what comes nearest for the rest; without arms a wave is a bow.
    play(name, { mirror = false } = {}) {
      if (name === 'go') name = d.legs?.length > 1 || d.legs?.some((l) => l.both) ? 'walk' : d.width > d.height * 1.9 && !d.body?.surface ? 'creep' : 'waddle'; else if (name === 'wave' && d.arms === 0) name = 'bow';
      act = mirror ? flip(ACTS[name]) : ACTS[name]; at = 0; },
    // Stop where it is and pay attention: a hand is on it, or somebody is drawing.
    freeze(pose) { life.hold = pose; act = null; },
    // The pose for the next frame.
    step() {
      frame++;
      const breath = Math.sin(frame * 0.42 + seed) * 0.011, p = { ...REST, squash: 1 + breath, sway: Math.sin(frame * 0.3 + seed * 2) * 0.09 };
      if (act) { Object.assign(p, act[at++]); if (at >= act.length) { act = null; wait = 16 + Math.floor(rnd() * 58); } }
      else if (!calm && !life.hold && --wait <= 0) {
        const [next] = turns.splice(Math.floor(rnd() * 4), 1); turns.push(next); life.play(next,   // one of the four it did longest ago
          { mirror: rnd() < 0.5 });
      }
      if (life.hold) Object.assign(p, life.hold);
      if (--blink <= 0) { p.shut = Math.max(p.shut, 1); if (blink < 0) blink = rnd() < 0.12 ? 3 : 34 + Math.floor(rnd() * 50); }
      if (life.look && !act) p.look = life.look; else if (!act && !life.hold) p.look = [Math.sin(Math.floor(frame / 26) * 2.4 + seed) * 0.5, Math.sin(Math.floor(frame / 26) * 5.1 + seed) * 0.2];
      if (p.roll) {                                      // over on its side: it turns about its middle and rests on whatever is lowest
        const a = -p.roll, c = d.height / 2, w = d.width / 2; p.lean += a;
        p.x += Math.sin(a) * c - a * (c + w) / 2; p.y += (Math.hypot(w * Math.sin(a), c * Math.cos(a)) - Math.cos(a) * c) / (Math.min(d.height, 1.3) * 0.8);
      }
      p.x += life.at[0]; p.y = p.y * Math.min(d.height, 1.3) * 0.8 + life.at[1];
      d.pose(p);
    },
  };
  return life;
}
