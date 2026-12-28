# Motion: stop-motion time

Real claymation is photographed one pose at a time. Your scene should feel the same: a few strong poses, held, with a small hand-made shake between them. It should never move with the smooth, floaty motion of 3D animation.

## Time on twos

The stage keeps time with `kit.Clock({ fps })`. `update(t, frame, clock)` is only called when a new stop-motion frame is due, and `t` is always a whole frame (`frame / fps`).

| fps | Look |
| --- | --- |
| 12 | "on twos": the classic look. The default; use it unless there is a reason not to |
| 24 | "on ones": smoother, for fast action or a careful, expensive feel |
| 8 | rough and handmade, home-made, nervous |

Never interpolate between frames, and never read wall-clock time in `update`. Everything comes from `t`.

The boil happens by itself: each new frame shifts every clay surface very slightly (`clay({ boil })`), so a pose held for many frames still looks alive. For a calm still life, a held scene with only the boil and a little steam is enough. Do not add motion for its own sake.

## Poses, not motion

Animators think in key poses with strong easing between them:

- **Anticipation.** Before a move, the character goes the other way first: a crouch before a jump, a lean back before a throw, a turn toward where it is going.
- **Squash and stretch.** `kit.squash(obj, s)` keeps the volume: `s < 1` squashes wide, `s > 1` stretches thin. Put the group's origin at the feet, so it squashes about the ground.
- **Overshoot and settle.** `kit.ease.back` overshoots, then the next frames settle. A landing squashes past rest, then comes back.
- **Holds.** After a strong pose, hold it 3 to 6 frames, with only the boil moving.
- **Arcs.** Jumps and swings follow arcs (`sin(p * π)` for height), never straight lines.

`kit.hop(t, dur, height)` returns `{ y, s }` for a complete hop: anticipation squash, a stretch in the air, a squash on landing, and a settle. `kit.ease.inOut`, `.out` and `.back` cover most moves.

## Loops that close

For a loop (`meta.loop: true`, the default), `update(t)` must be a pure function of `t`, and the pose at `t = seconds` must equal the pose at `t = 0`.

- Make every cycle's period divide `seconds`. With `seconds: 4`, use periods of 4, 2, 1 or 4/3, never 3 or 2.5. A sway of `sin(t * 2π / 4)` closes, while `sin(t * 1.7)` does not.
- Paths that visit places in turn (a frog's route of pads) should end where they started: route length × hop time = seconds.
- Check by rendering `--still 0` and `--still <seconds − 1/fps>`. They should be one small step apart.

## Effects, the way animators make them

Stop-motion effects are made of things that are replaced or re-posed each frame, not simulated:

- **Ripples.** Thin rings of pale, shiny clay, scaled up and hidden after a few frames (lily-pond).
- **Steam and smoke.** Three to five puffs of white clay rising on a wobbly path, growing and then shrinking away, in staggered phases. Sculpt them once and re-pose them each frame. Slightly transparent, with no cast shadow (breakfast).
- **Splashes.** A few drops thrown up on an arc, plus rings (pad-hop).
- **Eye blinks.** Scale the eye's y down to 0.1 for 1 or 2 frames.
- **Walk cycle.** Feet alternate on four poses (contact, down, passing, up) every 2 frames. The body bobs down on the down pose. Move the root forward in steps, not smoothly.

## Simulations and games (`loop: false`)

A game or physics toy keeps state, so it cannot be a pure function of `t`. Set `meta.loop: false`. The stage then poses every frame in order. Even a still at `t = 6` first runs frames 0 to 71, so a game renders the same headless as in the browser. Keep the rules in a separate pure module, step it from `update`, and make it deterministic from a seed, so tests and renders repeat. See `references/web-and-games.md`.

## Camera moves

Keep the camera still in most shots. When it moves, it moves on twos like everything else, slowly, with easing: a push-in, a small pan, or follow the action with lag (pad-hop eases a third of the way to its target each frame). To move during a shot, call `kit.frame` from `update` with a target that moves (pad-hop does this), so the framing still fits the screen shape.
