# Art direction and generation

## Establish the character

Inspect the actual reference pixels. Give each input a job, such as character design, rendering style, prop construction or pose. A layout sketch can specify contact without supplying a costume. Prefer approved views over reposts, upscales or conflicting variants. Identify inferred hidden construction. If no design exists, establish a clear key pose at the intended size before multiplying it into a sheet.

Keep a short model sheet or reuse the approved key. Pick the features that distinguish this character at playback size. Compare head-to-torso ratio, eye spacing, limb lengths, markings, attachment points, line weight, palette and light direction in like views. Note which side owns an asymmetric feature and what can hide it. Reuse the same master in every batch. Relying only on the last generated frame can compound small changes. A material change to the master or a prop calls for checking dependent actions.

## Stage the action

Choose one readable intention. Block the keys, including extremes and contacts, against the same guides. Check silhouette and negative space at playback size. If a hand disappears against the chest at the important moment, change the pose or depth order before adding more frames.

Build a short plan around the actual exposure times. For each beat, identify the support, body path, leading part and its relationship to the surroundings. A side-view courier pressing a spring button illustrates how to plan a contact. Coordinates are illustrative pixels in a 64×64 cell, measured right and down from the top left. Both boots stay planted, the button moves vertically and the fingertip follows it during contact.

| Beat | Hold | Fingertip | Body and contact |
| --- | ---: | --- | --- |
| Ready | 160 ms | (35, 32) | Weight centered, button at (48, 34) |
| Reach | 80 ms | (43, 28) | Elbow opens, hand arcs over the button |
| Touch | 60 ms | (48, 34) | Pad meets the cap |
| Press | 100 ms | (48, 37) | Knees flex, cap depresses 3 px |
| Release | 80 ms | (48, 34) | Finger rides the spring back up |
| Withdraw | 80 ms | (41, 31) | Hand clears the cap on its way to ready |

Use the target's timings when fixed. Allocate space between poses to show acceleration, weight at impact and ease into a hold. Trace the arc across the seam. A duplicate first drawing at the end of a repeat adds an extra hold unless the player excludes it. For a one-shot, plan the entry and exit the player actually uses.

## Prompt a related set of poses

Give the artwork tool the desired result, reference roles, fixed relationships and ordered changes. Keep timing, exact coordinates and packing instructions in the assembly plan when the generator cannot enforce them. This example assumes an approved design and a pose guide are attached.

> Draw one horizontal strip of six complete, separated side views on a transparent background. Use image 1 for the courier's face, proportions, brass joints, blue coat and ink outlines. Image 2 shows only the stage and hand path. Keep the same camera, scale, ground level and button pedestal in every pose. The courier faces screen-right. The near hand stays in front of the sleeve. Both boots stay in their footprints.
>
> From left to right, show ready, reach over the button, touch its top, press it down while bending the knees, follow it back up, then draw the hand halfway home. Keep the fingertip touching the cap from touch through release. Leave clear space around every pose. Omit labels, guides and borders.

Check the generated count, order, intended contacts and actual positions. A prompt cannot guarantee coordinates, a transparent background or grid alignment. For a localized edit, identify the exact change and the parts to preserve. Supply the master and adjacent approved keys when available. [Image prompting guidance](https://developers.openai.com/api/docs/guides/image-prompting) covers reference roles and incremental edits.

## Adapt to the movement

- **Sustained states** — Use posture, gaze and restrained secondary motion to distinguish rest, readiness, inspection and purposeful work. Avoid an attention-grabbing reset on every short loop. Breathing need not inflate the head.
- **Locomotion** — Follow each leg from hip through knee to boot. In a [walk](https://www.animationmentor.com/blog/tutorial-animating-human-walk-cycle/), check contact, compression, passing, rise and opposite contact. For a run, plan the flight and catch. Verify alternating support, arm opposition and weight shift through both half-cycles. Preserve a toe roll or a heel planted during a tap.
- **Tools and props** — Establish the grip, joint chain, fulcrum, supported object and point of impact. Check that a tool can reach the work surface and clears obstacles on return. Move the connected forearm and hand with a corrected grip.
- **Directional sets** — Confirm angle origin, rotation direction and order. Establish readable cardinals before intermediates. Coordinate eyes, head pitch, yaw and posture. Keep the lower body planted for a gaze change unless the whole body turns. Check diagonals, row joins and closure, using unlabeled views when ambiguous.

Track anatomical sides through a turn. A front-facing mechanic's right hand starts on screen-left. As she turns to face screen-left it becomes the far hand, so the torso can hide the grip. From behind, the same hand appears on screen-right. Mirroring a near-side tool into every view would switch hands.

Let hair, cloth and appendages lag and settle while their roots stay attached. Keep volume credible during squash, stretch and foreshortening. For pixel art, preserve readable clusters and a consistent palette. Reuse truly stationary artwork where the workflow permits it. With [linked cels](https://aseprite.org/docs/linked-cels/), edits propagate, so unlink before an isolated change. Check moving overlaps, highlights and revealed areas for unintended flicker.

## Recover from a failed generation

If a defect recurs, change the evidence or staging. For a repeated lead leg, establish opposing contacts and a passing pose first. For a missed grip, supply a close view of the contact. For a complex row, split at shared boundary keys where the target permits it, then check both joins against the master. Simplify a gesture if the display or frame budget cannot carry it. Preserve accepted artwork and the requested deliverable.

Use deterministic extraction, registration, mirroring where appropriate and assembly for intact artwork. Inspect native alpha before cleanup. Remove chroma only when present and protect similarly colored details. Check edges and interior gaps on light and dark backgrounds.
