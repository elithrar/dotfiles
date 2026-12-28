# Web pages and games

A clay scene runs in the browser on the same code as the headless renderer (`claystage.js`), so what you check headless is what the page shows. The page only renders when a new stop-motion frame is due (12 times a second), which keeps laptops cool and keeps the stop-motion look.

## Files to copy into a site

```
your-site/
  clay/lib/claykit.js  claypost.js  claystage.js     (from assets/lib/)
  clay/stage/stage.js                                (from assets/stage/)
  clay/scenes/your-scene.js
  index.html
```

Keep `lib/` and `stage/` side by side, because `stage.js` imports `../lib/claystage.js`. Every page needs this import map before its module script:

```html
<script type="importmap">
  { "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.162.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.162.0/examples/jsm/"
  } }
</script>
```

Keep three at 0.162.0, the version the headless renderer uses, so both draw the same. In a bundled app (Vite, Next and so on), `npm i three@0.162.0` and import the files directly instead of using the import map. ES modules do not load from `file://`, so serve the folder: `npx serve`, `python3 -m http.server`, or the app's dev server.

## `mountStage(options)`

```js
import { mountStage } from './clay/stage/stage.js';
const stage = await mountStage({
  scene: './clay/scenes/your-scene.js',     // URL (relative to the page) or an imported module
  canvas: document.querySelector('#hero'),  // omit for a full-window stage
  params: new URLSearchParams(location.search),
  overrides: { lens: { vignette: 0 } },     // replace meta fields
  note: loadingText, button: pauseButton,   // optional elements
  pixelRatio: 2,                            // cap on device pixel ratio
  maxPixels: 2.2e6,                         // cap on pixels per frame, however sharp the screen
});
```

The result is the stage (`meta`, `scene`, `camera`, `set`, `clock`, `live` (what `build` returned), `shoot(t)`, `step(dt)`, `redraw()`, `resize(w, h)`) plus:

- `play()` and `pause()`
- `sample(u, v)`: the rendered colour at a point, as CSS `rgb()`
- `quality()`: 1, or less once slow frames made the stage lower its resolution
- `dispose()`
- `renderer` and `controls`

Sculpting takes a second or two (`--stats` shows how long), so show a short loading note and let the page paint before it starts. `mountStage` waits one frame for you.

URL options work on any page that passes `params`:

| Option | Effect |
| --- | --- |
| `?t=1.5` | hold the frame at 1.5 s (for screenshots) |
| `?fps=24` | change the stop-motion rate |
| `?light=golden` | another light preset |
| `?nolens` | turn off the lens |
| `?orbit` | drag to look around (redraws without moving time) |
| `?demo` | games play themselves |
| `?ui=0` | hide the pause button |

Keys: Space pauses and plays, and `s` saves the current frame as a PNG.

The full-window viewer `assets/stage/index.html?scene=<url>` uses all of this. It is the quickest way to show a user any scene in their browser.

## A scene as a page's hero

`assets/pages/landing/` shows the pattern:

- **Blend the set into the page.** Turn the vignette off (`overrides: { lens: { vignette: 0 } }`) and fade the canvas edges with a radial `mask-image`. Then set the page background to the rendered backdrop colour: `document.documentElement.style.setProperty('--sky', stage.sample(0.5, 0.06))`. Light and tone mapping change the backdrop colour a little, so sample it rather than reusing `meta.set.backdrop`. Keep that strip of sky clear: nothing that moves (birds, a bobbing balloon, a drifting cloud) may pass through the point you sample, or the page can load with a brown sky.
- **Give the scene a role and a label** (`role="img" aria-label="..."`) that describes what is shown.
- **Play only when it can be seen.** An `IntersectionObserver` pauses the stage off screen.
- **Respect reduced motion.** `mountStage` starts paused on a good still frame (`meta.still`, or 40% through the loop) when the system asks for reduced motion. Do not override that with your own `play()`.
- **Give a pause button.** WCAG 2.2.2 requires a way to pause anything that moves for more than 5 seconds. Remember that the user paused, so scrolling away and back does not restart it.
- **Frame for every screen shape.** A hero is often tall on phones and wide on desktops. Give `kit.frame` a `tallDir` and a narrower `width` for tall screens, and check both with `--size reel` and `--size hd`.
- **Dress the page to match.** Use rounded type and buttons that look pressed from clay: a soft inset highlight on top and a darker solid "lip" shadow below that collapses when pressed. Use the scene's own colours.

## Games

`assets/games/pad-hop/` is a complete endless hopper, built in three layers. Keep that split for any game:

1. **`logic.js`: the rules, with no three.js.** A class with `input(cmd, t)`, `step(t)` and `pose(t)`. It is deterministic from a seed (use a small seeded random like mulberry32, never `Math.random` inside the rules) and has an `autopilot` for demos. Test it in node: determinism, that every level can be solved, edge cases, and that the autopilot survives a long run. See `tests/pad-hop.test.mjs` in the repository.
2. **`scene.js`: the clay view.** `meta.loop: false`, so the stage poses every frame in order. `update(t)` steps the rules to `t`, then poses the clay to match. Sculpt a few variants once and clone them. Build world pieces as they come into view and drop them when they leave. Hide the far edge with `scene.fog` in the backdrop colour, and carry `set.root` (lights and shadow box) along with the camera. Expose a small API from `build`: `game`, `press(cmd)`, `restart(seed)`, `demo`.
3. **`index.html`: input and HUD in HTML.**
   - Keys use `e.code`, in a capture listener, so the stage's own Space shortcut does not fire.
   - Touch is a tap or a swipe on the canvas.
   - The score and the start and end cards are HTML over the canvas, with `aria-live` on the score. Keep the best score in `localStorage`.
   - A game is driven by the player, so it plays even under reduced motion.
   - Wrap `mountStage` in `try`/`catch` and put the reason on the start card. Some browsers have WebGL turned off, and without this the page shows its loading card forever.

**Frame the run for a phone too.** A game that scrolls sideways looks right on a wide screen and is unplayable on a tall one: the screen is too narrow to show what is coming. On tall screens move the camera round behind the player so the course runs up the screen (`tallDir` from behind and above, a `tallWidth` of about two or three player lengths, a wider `tallFov`), and lead the camera's target ahead of the player on every screen so the player sits in the back third. Then measure it rather than eyeballing it: `kit.reach(camera, playerPos, runDir) / topSpeed` is the warning the player gets in seconds. Aim for 2 s or more at the starting speed and over 1 s at top speed, in both `--size reel` and `--size hd`.

Input lands on the next stop-motion frame, which is at most 1/12 s later. The rules should therefore queue a press made during a hop, rather than drop it. Make headless renders and stills of a game in demo mode (`meta.demo`, or always when `headless`), so the frog moves on its own.

## Performance

- Run `node scripts/render.mjs scene.js --stats`. Aim for a build under about 6 s on a laptop, under about 2 M triangles, and under about 400 meshes.
- Repeated pieces should be clones of two or three sculpted variants. Big flat pieces should use low `detail`.
- Renders happen only on new frames (12 a second), so a heavy scene costs less than it would at 60 fps. The cost that grows fastest is pixels: clay is shaded per pixel (finger marks, sheen, soft shadows), and a full window on a sharp laptop screen is 5 to 8 million of them. So the stage draws at most `maxPixels` (2.2 million by default) whatever the screen, and lowers its resolution a step at a time when frames still run long. The lens blur and grain hide the difference. Leave both on, and lower `maxPixels` for a small decorative hero rather than raise it.
- Orbit and resizes redraw without working the shadows out again; a new pose does. A scene that moves pieces outside `update` should set `renderer.shadowMap.needsUpdate = true` itself.
- Call `stage.dispose()` when a single-page app leaves the page.
