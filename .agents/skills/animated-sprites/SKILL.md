---
name: animated-sprites
description: Generate, repair, or review 2D character animations, sprite sheets, pixel art loops, and custom Codex or ChatGPT pets. Use for sprite identity drift, jitter, sliding feet, and visible loop seams.
---

# Animated Sprites

Keep the character recognizable and the action readable at playback size. A planted foot should hold its place on the floor while the body moves above it.

## Establish the target and scope

Inspect the supplied art and identify the requested output and protected frames. Review-only work can use local bytes and stays read-only. Preserve existing asset identity and activation unless asked to change them.

Use the current target contract for state meanings, order, cell geometry, pivot, alpha, durations, triggers and looping. A state called `running` might mean active work. For custom pets, use the available product-specific skill and its current tools for formatting, validation and lifecycle operations.

## Plan the movement

Start from a canonical design and one coordinate system. Plan the view, scale and pivot for the sequence. Identify what stays still, what follows an arc, what supports the weight, and when contact changes. Check key silhouettes before filling in the timed poses. Include the return path for a loop.

Keep poses on the same logical canvas through extraction, packing and playback. Fitting each silhouette to its own bounds causes jumps when a limb extends. Correct only unexplained displacement, preserving intentional lean, bounce and lift.

For generated art, use the required image generation or editing tool. For code-driven motion, animate joints, attachments and weight transfer in the requested renderer. Inspect rendered in-betweens. Warping a flat image cannot supply missing articulation.

## Consult as needed

- **Design, generate or choreograph** — [Art direction and generation](references/art-direction-and-generation.md) covers reference roles, a worked prompt, pose families, timing and directional views.
- **Study an example** — [Sir Finley and Peon](references/pose-studies.md) show how to separate a wave, gaze change, jump or tool strike from unwanted drift.
- **Place frames or investigate jitter** — [Registration and contacts](references/registration.md) covers offsets, foot travel, attachment drift and renderer checks. For a rigid detail on a regular atlas, [measure its displacement](scripts/measure_patch.py) with the example in that guide.
- **Review or preview motion** — [Motion review](references/motion-review.md) covers actual-speed repeats, seams, state changes and comparison footage.
- **Revise or deliver** — [Repair and delivery](references/repair-and-delivery.md) covers approved pixels, targeted fixes, previews and verification after publishing.

## Check the result

Validate the final encoded asset against the target, including required and empty cells, clipping, transparency and file limits. Separately watch it at intended size and timing for identity changes, broken contacts, jitter, cadence and readable action. Check every required row for full acceptance. For repairs, check the changed frames, their neighbors, the wrap or exit, and protected artwork.

Report frame-specific evidence, visual judgments and untested behavior separately. A still sheet cannot establish smooth playback. Show requested previews and only apply authorized changes.
