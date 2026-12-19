# Registration and contacts

Registration places each drawing relative to the same pivot. Judge drift against the intended motion of a named point. A waving hand changes the silhouette center even if both boots stay put.

## Set up one stage

- Use the target's untrimmed cell, origin, axes, units and pivot. Mark the floor or support surface, facing, depth order and safe margins. On a three-quarter view, the far sole may sit higher in the image than the near one. Preserve both footprints.
- Record a few landmarks on a good key. Choose a point on each rigid part that matters, such as a heel corner, belt buckle, wrist socket or a tool's grip. Track anatomical left and right through crossings. Mark hidden points unknown. A shadow, lowest opaque pixel or bounding-box center is rarely a reliable joint.
- Give each point a job per phase. A support is fixed relative to its surface until release. A moving root follows the planned path. A carried tool stays attached in the hand's local coordinates as it rotates. A free tip sweeps an arc. Compare lengths and offsets in the appropriate view, allowing for rotation, foreshortening and deliberate deformation.
- For generated strips, inspect the actual pose groups, gaps, detached effects and edges before cutting. Reserve room for the union of the registered poses, including extremes, equipment and the airborne path. Fit that union once. Use one scale across related rows and check their shared entry pose.

## Locate the first bad stage

Compare the same frame pair in the source, decoded cells on the original canvas, and rendered output. Use a fixed camera first. [Onion-skin](https://aseprite.org/docs/onion-skinning/) the previous and next drawings at their real origins with the guides visible. Include last → first for loops. Then align a copy on one landmark to inspect relationships. Starting with aligned crops can hide the jump.

| Observation | Check or correction |
| --- | --- |
| The whole pose shifts, but distances between independent anchors hold | Check extraction origins, trim offsets and pivot first. If the drawing was misplaced, translate the complete pose by the common error. |
| Boots agree with the floor but the face, grip or costume swims | Compare against the canonical key in the parent part's coordinates. Repair the drifting construction, joint or layer. Moving the cell would move the feet. |
| The drawing is intact in the strip but clipped or split when cut | Fix grouping or placement. Recover full poses before scaling. Regenerate only missing artwork. |
| Stable cells jitter only in the engine | Freeze the pose and move the actor, then the camera. Check import pivots, trim, transforms, texture sampling and update cadence independently. |
| Positions hold but colors or contours sparkle | Check redraw noise, palette changes, edge alpha, resampling and neighboring atlas bleed. Inspect the actual encoded pixels on contrasting backgrounds. |

For a suspected translation, subtract each **observed** coordinate from its **planned** coordinate on that frame. If two stationary pins land at (14, 25) and (22, 25) instead of (12, 26) and (20, 26), both need (−2, +1). If only one moved, investigate the joint or drawing. Compare to the same reference throughout to avoid accumulating errors. Recheck clipping, both neighbors and the seam after correction. Never smooth away a deliberate impact or pin a jumping character to the floor.

## Account for travel and time

Compare successive positions at their actual exposure times. For a translating actor at fixed scale and orientation, in common axes and units, the change of a contact point relative to its support is

```text
change in actor position + change in foot offset from pivot − change in platform position
```

A planted point should have little residual motion. At 40 px/s to the right, exposures of 50 then 100 ms advance the actor by 2 then 4 px. A planted toe at local x = 18 → 16 → 12 stays at world x = 18 across those samples. Locking it to x = 18 in every cell would make it skate. On the wrap, include the next cycle's travel. With rotation or scale changes, transform each point into the support's space before comparing.

Check only the interval where the **same** point bears weight. Switch from heel to toe at roll, release at lift-off and check landing separately. If travel speed is unknown, report local displacement and time without declaring runtime slip. Inspect in-between rendering too, since a moving actor can slide during a held drawing even when the sampled poses agree.

## Preserve placement through export

Keep trim metadata and the original pivot. Undo atlas rotation, restore the crop's offset in the original canvas, then subtract the pivot. Equivalently, use `pivot in crop = original pivot − crop origin`. With top-left coordinates, a cropped point (3, 4), crop origin (7, 2) and original pivot (10, 12) give a crop pivot (3, 10) and point offset (0, −6). Apply the offset exactly once.

Check the format's conventions. [Spine](https://esotericsoftware.com/spine-atlas-format) stores left and **bottom** trim, so top trim is original height minus bottom trim minus unrotated crop height. A pivot outside a tight crop can be valid. If the importer cannot represent it, restore the full canvas.

For pixel art, keep a common pixel grid, palette and outline weight. Sample each frame from the source transform, rounding once at the final raster grid. Check [fractional centering](https://docs.godotengine.org/en/stable/classes/class_sprite2d.html), odd/even pivots, camera-relative snapping, nearest filtering and integer display scale where appropriate. Rounding parent and child independently can detach a grip. Keep continuous motion in the simulation and preserve subpixel rendering where intended.

## Optional patch measurement

For a regular, unpadded sheet and a small rigid detail, run from the skill directory with `uv` or use Python 3.10+ with Pillow. For example, compare three 64×64 cells to cell 0 and look up to six pixels away from a distinctive heel corner.

```sh
uv run scripts/measure_patch.py idle.png --cell 64 64 --frames 0 1 2 3 --patch 13 47 10 9 --radius 6
```

Indices are zero-based, row-major. The patch is x, y, width, height within the **first** selected cell, from top left, positive right and down. Run again for a second independent anchor. Use restored cells or manual landmarks for packed, rotated or changing views.

Read `dx,dy` as a candidate offset from the reference. To check a seam directly, select the last cell first, then the first cell. Compare `mae` and `next_mae`, the two lowest mean absolute errors in premultiplied RGBA. A tie or flat match leaves the offset blank. For weak separation, high error, occlusion or a boundary match, inspect the pixels and try a better patch or wider search. Even an exact match only describes that patch. Never auto-correct from the score.
