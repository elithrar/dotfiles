// Pad Hop, the rules. Plain JavaScript with no three.js, so the game can be tested in node and the scene
// only draws what this says. Time is in seconds of game clock; positions are world units.
//
// The pond is a run of rows going away from the camera (row 0 at z = 0, row n at z = -n * ROW). Row 0 and
// every REST-th row are mud banks, safe to stand on anywhere. The rows between are water, with lily pads
// drifting sideways at the row's speed and wrapping round a loop wider than the screen. The frog hops one
// row up or down, or one step sideways. Landing in water, or riding a pad past the reeds at the edge, ends
// the run. Score is the furthest row reached.

export const ROW = 1.15;        // distance between rows
export const STEP = 1.0;        // a sideways hop
export const EDGE = 4.6;        // a frog carried beyond |x| > EDGE is swept into the reeds
export const LOOP = 12;         // pads wrap round this width
export const REST = 9;          // every 9th row is a bank to rest on
export const HOP_TIME = 0.36;   // seconds in the air
export const GRACE = 1.12;      // landing forgiveness: a pad catches a frog within GRACE x its radius

// A small seeded random generator, so a seed always builds the same pond (tests, replays, shared seeds).
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const wrap = (x) => { const h = LOOP / 2; return ((((x + h) % LOOP) + LOOP) % LOOP) - h; };
export const isBank = (i) => i <= 0 || i % REST === 0;

// Row i of the pond for a given seed. Harder further out: faster water, fewer and smaller pads.
export function makeRow(i, seed = 1) {
  if (isBank(i)) return { i, bank: true, dir: 0, speed: 0, pads: [] };
  const r = rng(seed * 7919 + i * 104729);
  const level = Math.min(i / 60, 1);
  const count = level < 0.25 ? 5 : level < 0.6 ? 4 : 3;
  const speed = 0.55 + level * 0.95 + r() * 0.3;
  // Neighbouring rows always drift opposite ways, so the pads ahead keep sliding past a frog riding a pad:
  // rows going the same way at the same speed could leave it with no pad to reach, which isn't fair.
  const dir = (i + seed) % 2 ? 1 : -1;
  const gap = LOOP / count, start = r() * LOOP;
  const pads = [];
  for (let k = 0; k < count; k++) {
    const radius = 0.46 + r() * 0.2 - level * 0.08;
    pads.push({ x0: wrap(start + k * gap + (r() - 0.5) * gap * 0.35), radius, spin: r() * Math.PI * 2, kind: Math.floor(r() * 3) });
  }
  return { i, bank: false, dir, speed, pads };
}

export const padX = (row, pad, t) => wrap(pad.x0 + row.dir * row.speed * t);

// The pad of `row` under x at time t, or null.
export function padAt(row, x, t, grace = GRACE) {
  let best = null, bestD = Infinity;
  for (const pad of row.pads) {
    const d = Math.abs(wrap(x - padX(row, pad, t)));
    if (d <= pad.radius * grace && d < bestD) { best = pad; bestD = d; }
  }
  return best;
}

export class Game {
  constructor(seed = 1) { this.seed = seed; this.rows = new Map(); this.reset(0); }

  row(i) { let r = this.rows.get(i); if (!r) { r = makeRow(i, this.seed); this.rows.set(i, r); } return r; }

  reset(t) {
    this.state = 'ready';           // ready -> playing -> over
    this.at = { row: 0, x: 0, pad: null, off: 0 };
    this.hopping = null;            // { from: {row, x}, to: {row, x}, t0 }
    this.queued = null;
    this.score = 0;
    this.overAt = null; this.cause = null;
    this.facing = Math.PI; this.landedAt = null;
    this.t = t;
  }

  // Where the frog stands at time t when not hopping.
  standX(t) { return this.at.pad ? padX(this.row(this.at.row), this.at.pad, t) + this.at.off : this.at.x; }

  // 'up' | 'down' | 'left' | 'right'. A press during a hop is kept and used on landing, so quick tapping feels
  // responsive. Returns true when the press was taken.
  input(cmd, t) {
    if (this.state === 'over') return false;
    if (this.state === 'ready') this.state = 'playing';
    if (this.hopping) { this.queued = cmd; return true; }
    return this.#hop(cmd, t);
  }

  #hop(cmd, t) {
    const x = this.standX(t), row = this.at.row;
    let to = { row, x };
    if (cmd === 'up') to = { row: row + 1, x };
    else if (cmd === 'down') { if (row === 0) return false; to = { row: row - 1, x }; }
    else if (cmd === 'left') to = { row, x: x - STEP };
    else if (cmd === 'right') to = { row, x: x + STEP };
    else return false;
    if (this.row(to.row).bank) to.x = Math.max(-EDGE + 0.4, Math.min(EDGE - 0.4, to.x));
    this.hopping = { from: { row, x }, to, t0: t, cmd };
    return true;
  }

  // Advance the rules to time t. Call once per frame with increasing t.
  step(t) {
    this.t = t;
    if (this.state === 'over') return;
    if (this.hopping && t - this.hopping.t0 >= HOP_TIME) this.#land(this.hopping.t0 + HOP_TIME);
    if (this.state === 'over') return;
    if (!this.hopping && this.at.pad && Math.abs(this.standX(t)) > EDGE) this.#end(t, 'reeds');
    if (!this.hopping && this.queued) { const q = this.queued; this.queued = null; this.#hop(q, t); }
  }

  #land(t) {
    const { to, cmd } = this.hopping; this.hopping = null;
    this.facing = YAW[cmd]; this.landedAt = t;
    const row = this.row(to.row);
    if (row.bank) { this.at = { row: to.row, x: to.x, pad: null, off: 0 }; }
    else {
      const pad = padAt(row, to.x, t);
      if (!pad) { this.at = { row: to.row, x: to.x, pad: null, off: 0 }; this.queued = null; return this.#end(t, 'splash'); }
      // Snap part of the way to the pad's middle: it reads as the frog aiming, and keeps it off the rim.
      const off = wrap(to.x - padX(row, pad, t)) * 0.6;
      this.at = { row: to.row, x: to.x, pad, off };
    }
    this.score = Math.max(this.score, to.row);
  }

  #end(t, cause) { this.state = 'over'; this.overAt = t; this.cause = cause; this.queued = null; }

  // The frog's pose for drawing: world x, z, height y, squash s (1 = rest), facing yaw, and how far into the
  // splash it is (0..1) after a fall.
  pose(t) {
    if (this.hopping) {
      const { from, to, t0, cmd } = this.hopping;
      const p = Math.min((t - t0) / HOP_TIME, 1);
      const e = p * p * (3 - 2 * p);
      const x = from.x + (to.x - from.x) * e, z = -(from.row + (to.row - from.row) * e) * ROW;
      return { x, z, y: Math.sin(p * Math.PI) * 0.55, s: 1 + 0.22 * Math.sin(p * Math.PI) * (p < 0.5 ? 1 : 0.5), yaw: YAW[cmd], air: p, sink: 0 };
    }
    const x = this.standX(t), z = 0 - this.at.row * ROW;
    const since = this.landedAt != null ? t - this.landedAt : 9;
    const s = since < 0.2 ? 1 - 0.25 * Math.sin((since / 0.2) * Math.PI) : 1;        // squash on landing
    const sink = this.state === 'over' && this.cause === 'splash' ? Math.min((t - this.overAt) / 0.8, 1) : 0;
    return { x, z, y: 0, s, yaw: this.facing, air: 0, sink, since };
  }
}

const YAW = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 };

// A simple player for the attract screen and the headless demo render: hop forward when the landing is safe,
// step back or sideways onto a safe spot when the pad is about to reach the reeds, otherwise wait.
export function autopilot(game, t) {
  if (game.state === 'over' || game.hopping) return null;
  const x = game.standX(t), r = game.at.row, land = t + HOP_TIME;
  const safe = (row, xx) => Math.abs(xx) < EDGE - 0.6 && (game.row(row).bank || padAt(game.row(row), xx, land, 0.7));
  const drift = game.at.pad ? game.row(r).dir * game.row(r).speed : 0;
  const ahead = x + drift * 1.2;                                  // where the pad will be in a moment
  if (safe(r + 1, x)) return 'up';
  if (Math.abs(ahead) > EDGE - 0.4) {
    const ok = (row) => game.row(row).bank || padAt(game.row(row), x, land, 1.0);
    if (ok(r + 1)) return 'up';
    if (r > 0 && ok(r - 1)) return 'down';
    const side = x > 0 ? 'left' : 'right', nx = x + (x > 0 ? -STEP : STEP);
    if (game.row(r).bank || padAt(game.row(r), nx, land, 0.7)) return side;
  }
  return null;
}
