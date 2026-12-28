---
name: claymation
description: Make 3D scenes, loops, web pages and small games that look like stop-motion claymation, with plasticine models that show finger marks and tool dents, frames that "boil", movement on twos, and a tabletop set under soft studio light seen through a shallow macro lens. Built on three.js. Runs in the browser, or renders headless to PNG, MP4, WebP and GIF. Use when the user asks for clay, claymation, plasticine, modelling clay, stop motion, a handmade or tactile 3D look, a clay character or diorama, or a clay-style hero section, landing page, game, loop or animation.
---

# Claymation

This skill makes things that look as if they were sculpted from plasticine and photographed one frame at a time on a tabletop set. A real clay model reads as clay because of a few things together, and a scene that drops any one of them looks like plastic CG:

1. **Lumpy, pressed shapes.** Pieces melt into each other at their joins. Nothing is perfectly round or straight, and thumb dents and tool marks stay in the surface.
2. **A matte, waxy material.** It is soft and slightly translucent at the edges. The only shiny things are beads, such as eyes and buttons.
3. **Stop-motion time.** The world moves on twos (12 poses a second), never smoothly. Between frames the whole surface shifts very slightly, as if re-touched by hand. This is "the boil".
4. **A miniature set.** There is a sweep backdrop, a warm key light with soft contact shadows, and a macro lens that keeps a band in focus while the near and far edges go soft.

The kit in `assets/lib/` handles 2 to 4 for you. Your job is mostly 1: model the subject as soft clay pieces, give it a few good poses, and frame it well.

## What is in this folder

| Path | What it is |
| --- | --- |
| `assets/lib/claykit.js` | Shapes (`sd`, `op`), `sculpt`, `piece`, `strip`, the `clay` and `bead` materials, `eye`, `claySet` with light presets, `Clock`, `squash`, `hop`, `ease` and `frame` |
| `assets/lib/claypost.js` | `clayLens`: tilt-shift focus band, vignette and grain |
| `assets/lib/claystage.js` | `createStage`: the one stage core that the browser and the headless renderer both use |
| `assets/lib/claytext.js` | `text` (words rolled or cut from clay, one mesh per letter) and `logo` (any SVG path as a clay slab), plus `textShape` and `logoShape` for the shapes alone |
| `assets/lib/clayexport.js` | `toGLB` and `toOBJ`: the scene as a 3D model, with the loop as stop-motion keyframes |
| `assets/stage/` | `stage.js` (`mountStage` for any web page) and `index.html` (a full-window viewer for any scene) |
| `assets/scenes/` | `bunny.js` (the shortest whole scene), `starter.js` (copy this to begin), `lily-pond.js`, `breakfast.js`, `balloon-hill.js`, `snail-log.js` (a tall 9:16 reel), `clay-letters.js` (a word and a logo in clay), `doodle.js` (a drawing that swells into clay and comes alive; its `starring()` gives a drawing the lead in the pond, the hill or the letters) |
| `assets/games/pad-hop/` | A complete endless hopper game. Pure rules in `logic.js`, clay view in `scene.js`, HUD and input in `index.html` |
| `assets/pages/landing/` | A landing page with a live clay hero that blends into the page |
| `scripts/render.mjs` | Headless renderer for stills, contact sheets, MP4, WebP, GIF and `--stats`, and `--glb` / `--obj` export |
| `references/` | Detail, read as needed (see the end of this file) |

## Workflow

### 1. Pin the brief

Settle these before you model, from the user's words or sensible defaults:

- **Subject.**
- **Output:**
  - a still
  - a looping clip
  - a web page or hero section
  - a game
- **Screen shape.** 16:9 by default. Use `square`, `post` (4:5) or `reel` (9:16) for social.
- **Length.** Loops of 2 to 6 seconds are the classic length.

Write the brief as one sentence in quotes at the top of the scene file, like the examples do. Then pick the light (`studio`, `morning`, `golden`, `overcast`, `rainy` or `night`) and a backdrop colour that suits the subject. A soft, warm, desaturated colour almost always works best.

### 2. Make the scene file

Copy `assets/scenes/starter.js` into the user's project, for example `clay/scenes/<name>.js`, and replace its pieces. A scene is a plain ES module that gets three.js and the whole kit handed to it, so it needs no imports and can live anywhere. (It may still import its own helpers, as the game's scene imports its rules.) Put a `package.json` with `{ "type": "module" }` in the scenes folder, or Node warns about the module type on every render:

```js
export const meta = {
  size: [1280, 720], fps: 12, seconds: 4, loop: true, light: 'morning',
  set: { backdrop: 0xf0dcc0, size: 6 },            // claySet options
  lens: { focus: 0.45, band: 0.2, blur: 2.5 },     // clayLens options, or false
};
export function build({ THREE, kit, scene, camera, aspect, headless }) {
  const fit = (a) => kit.frame(camera, a, { target: [0, 0.5, 0], dir: [0, 0.6, 1], width: 6, height: 3.4 });
  fit(aspect);
  // ... sculpt pieces with kit.piece(...), add them to scene ...
  return {
    update(t, frame, clock) { /* pose everything for time t (seconds, already on twos) */ },
    resize: fit,                                     // reframe for a new screen shape
  };
}
```

`update(t)` must be a pure function of `t` for a loop: the same `t` gives the same pose, and `t = seconds` matches `t = 0`. A game or simulation sets `loop: false` and may keep state, because the stage then poses every frame in order (see `references/web-and-games.md`).

### 3. Model in clay

Read `references/shapes.md` before modelling anything non-trivial. The short version:

- Build each piece as a signed distance shape from `kit.sd` primitives combined with `kit.op`, then call `kit.piece(shape, bounds, colour, opts)`. It sculpts a lumpy mesh, applies the clay material and bakes contact shading.
- One colour of clay is one piece. A patch of another colour pressed onto a body (a belly, a cheek, a label) is `op.skin(body, region)`, as its own piece.
- Joins melt with `op.blend(k, ...)`. Keep k smaller than the thinnest part being joined, or the thin part dissolves.
- Bounds must hold the whole shape after every transform, with a little air. Give a thin part at least 4 cells across: `detail` is cells per world unit.
- Rims, handles, tails and ropes are rolled coils (`sd.coil`). Steam is a few separate puffs. Long runs like banks, roads and walls are `kit.strip`, not one huge sculpt.
- Eyes are `kit.eye()` with bead pupils. Glossy details use `kit.bead()`.
- Four-legged animals: `kit.critter()` (see "Animals" in `references/shapes.md`), never a loaf with a face blended on.
- Waves and seas: `kit.sea()` (see "Waves and the sea" in `references/shapes.md`), never coils laid on a flat slab.
- Flames, glows and beams are not clay: an unlit flame, a warm point light, and `kit.glow()` for visible light. See "Flames, glows and beams" in `references/set-light-lens.md`.
- Words are `kit.text('HELLO', colours, { style })`, one mesh per letter, each standing on its own foot so it can hop. Logos, icons and any script the built-in font lacks (it has A to Z, 0 to 9 and punctuation) are `kit.logo(svgPathData, colour)`. See "Words and logos" in `references/shapes.md`.

### 4. Look at it, then fix it

You must look at what you made. Render a still and a contact sheet, and view them as images:

```bash
cd <skill folder> && npm install            # once: three 0.162.0, gl (headless WebGL), pngjs. Needs Node 22+
node scripts/render.mjs path/to/scene.js --still 1.5 --out out/name   # no display needed, also on Linux
node scripts/render.mjs path/to/scene.js --sheet 6 --out out/name     # 6 poses across the loop
node scripts/render.mjs path/to/scene.js --still 1.5 --crop 600,200,320,180 --ss 4 --out out/zoom  # a box, drawn 4x
node scripts/render.mjs path/to/scene.js --loopcheck                  # does the last frame lead into the first?
node scripts/render.mjs path/to/scene.js --clear --webp               # no paper behind it: a title or logo for a page
node scripts/render.mjs path/to/scene.js --stats                      # build time, triangles, the costliest pieces
```

Then check every item of the checklist below. Zoom into joins, eyes and edges with `--crop x,y,w,h` (a box in pixels of the full image): it is drawn at `--ss` times the size, so the detail is real, not blown-up pixels. Expect two or three rounds. The first render is never the one to deliver.

Before you deliver, you can get a fresh pair of eyes on one part you are unsure of. Use it for a flaw you suspect but keep talking yourself out of. Don't use it to find flaws you haven't thought of: in a test it caught a flaw only when the question named it. Write one yes-or-no question about how that part looks, not whether it is there: "Do the waves read as water rolling in?", not "Are there waves?". Take the question from what you fought with in your rounds, or from a checklist item you were not sure you passed. A question taken from the prompt alone usually asks about the subject, which is the part that already works. Use a frame where the thing asked about is at rest: a still of a character mid-jump reads as floating. Give the reviewer that PNG and the question, and nothing else: not the prompt, the code or your notes. If you can start a subagent, start a new one for each question. If you can't, show the still and the question to the user. A NO is the next fix, with the reviewer's reason as the lead. If the same question fails twice and nothing in the kit or the references covers that thing, stop spending rounds on it: deliver, and tell the user what does not read yet. The test behind this step is in `evals/fresh-eyes/` in the claymation repo.

If `gl` will not load and you are on npm 12 or newer, run `npm install-scripts approve gl` and then `npm rebuild gl` in the skill folder. If the headless renderer still cannot run (Node older than 22, or no `gl` build for the platform), say so. Then deliver the browser viewer and ask the user to look: `assets/stage/index.html?scene=<url of the scene>`, served over http.

### 5. Deliver

- **Still:** `--still t --size fullhd` (or `4k`). For the cleanest edges on a still up to full HD, add `--ss 3`.
- **Clip:** `--mp4` (24 fps file, poses on twos). For a README or a post, use `--webp --width 640`. Animated WebP keeps the soft gradients that a GIF bands, at about a tenth of the size. Use `--gif` only where WebP is not accepted.
- **Web page or hero section:** copy `assets/lib/` and `assets/stage/stage.js` into the site, keeping `lib/` and `stage/` side by side, then call `mountStage` on a canvas. See `references/web-and-games.md` and the landing page example. Pages need an import map for three 0.162.0 and must be served over http, not opened as a file.
- **Game:** follow `assets/games/pad-hop/`. Keep the rules in a pure module with tests, keep the clay view separate, and put the HUD in HTML.
- **3D model** (for Blender, a game engine, AR or a 3D print): `--glb` writes the pieces, the camera and the loop as stop-motion keyframes; `--glb --at t` one pose; `--obj --at t` one pose with the colours baked into the vertices. Add `--scale 0.05` for a true-size miniature in metres. Tell the user the finger marks and the boil are drawn by the shader and do not come along; the lumps and dents do.
- **Code the user keeps working on without you:** the kit is the npm package `claymation` (`npm install claymation three@0.162.0`), with types, `npx claymation scene.js --webp` and `mountStage` from `claymation/mount`. Point them at "Use it in your own code" in the README.

Tell the user what you made, where the files are, and how to view or re-render them.

## Check before you deliver

Look at the actual frames, not at the code.

- [ ] **Reads as clay at first glance.** The surfaces are matte, with visible lumps and marks. Nothing looks like smooth plastic or glossy CG, except the beads.
- [ ] **Joins melt.** No hard seams where one blob meets another of the same colour. No gaps either: pieces that should touch press into each other.
- [ ] **No sculpting faults.** No missing chunks cut off by tight bounds, no stair-stepping on thin parts, no holes, and nothing floating above the floor. Zoom in on thin parts.
- [ ] **Characters don't hide each other.** Where two characters are level (a race, a chase, a pair), `kit.overlap(camera, front, back)` stays under about 0.3 at the worst moment. A low camera with lanes one behind the other fails this: raise the camera, spread the lanes, or scale the far one up.
- [ ] **Faces read.** The eyes have a bead highlight and look where the character is going. The face is readable at the delivered size.
- [ ] **Contact.** Everything that stands on something has a soft contact shadow under it. Nothing hovers.
- [ ] **Framing.** The subject fills the frame without touching the edges. No empty strip of floor in front and no bare corners: first renders nearly always have one, so look at all four edges. The focus band sits on the subject. Nothing important falls in the blurred top or bottom. For pages, check a tall (9:16) and a wide (16:9) render. For games, check `kit.reach` too: a side-scroller on a tall phone needs the camera behind the player (see "Frame the run for a phone too" in `references/web-and-games.md`).
- [ ] **Stop motion.** Motion moves on twos, with anticipation, squash on landing and an overshoot to settle. A loop closes: `--loopcheck` says so, and the last pose (`--still end`) is one small step from the first (`--still 0`).
- [ ] **No depth or shadow artefacts.** No sawtooth along waterlines or intersections. If you see one, the near plane is too close (the stage uses 0.25); do not bring it nearer. No shadow acne and no stray shadows across the backdrop.
- [ ] **Colour.** At most 5 or 6 main clay colours, in one family of warmth, with the backdrop quieter than the subject.
- [ ] **Depth.** Unless it is a deliberate still life, there is something in front of the subject and something behind it, and the far things are paler and softer than the near ones. No large empty strips of floor or backdrop. See "Depth" in `references/set-light-lens.md`.
- [ ] **Budget for the web.** `--stats` shows a build under about 6 s and fewer than about 2 M triangles. A phone has to carry it. It lists the pieces that cost most, with each one's cell size on screen. Fix in this order: a shape sculpted more than once (sculpt it once, then clone it, or `paintGeometry` a cloned geometry for other colours); pieces that only split a shape into colours (one piece with `paint`); then lower `detail` where a cell is under about 1 px.

## The look, in rules

- Favour chunky proportions. Small parts are bigger than life, because a real animator could not make them smaller with their fingers: thick legs, big eyes, fat leaves.
- Give everything a little asymmetry. Change `seed` per piece, so that two clones of one shape still differ.
- Use soft colours, not saturated ones. Shadows go warm and slightly darker, never black.
- Hold poses. Stop-motion characters snap into strong poses and hold them for a few frames. A constant drift looks like CG.
- Turn characters three-quarters toward the camera. A profile or a back view hides the eyes, and the eyes carry the character. When a character looks away, it should be for a beat, not most of the loop.
- Show things from the side that says what they are. A mushroom seen from above is an orange disc, and a leaf seen edge-on is a line.
- Move the camera rarely, and only on twos. A slow push-in or a small pan is fine. An orbit around the set rarely is.
- Never name or imitate a real studio's characters or productions. Make original characters.

## References (read when needed)

- `references/shapes.md`: every `sd` and `op` function, `sculpt`, `piece`, `strip`, materials, and the modelling lessons, with recipes for faces, food, plants, water, buildings and characters.
- `references/motion.md`: `Clock`, on twos and ones, `hop`, `squash`, `ease`, walk cycles, loops that close, replacement-style effects (ripples, steam, splashes) and non-looping simulations.
- `references/set-light-lens.md`: `claySet`, the light presets, `frame()` for any aspect, the lens settings, and fixing depth and shadow artefacts.
- `references/web-and-games.md`: `mountStage` and its URL options, embedding a scene in a page, blending it into the page colour, pausing off screen and for reduced motion, the game pattern, input and testing.
