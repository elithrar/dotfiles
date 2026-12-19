# Sir Finley and Peon

Use these examples to decide what should move and what to measure. Carry the relationships into the requested character's design. The measurements belong to the reference drawings only.

The optional source sheets in the dotfiles checkout are `.codex/pets/sir-finley/spritesheet.png` and `.codex/pets/peon/spritesheet.png`. Each has eight columns of 192×208 cells. Indices below start at zero and run left to right, top to bottom. No download or pet operation is needed.

## Sir Finley — isolate a gesture

**Wave, cells 24–27.** The raised hand opens beside the face. Follow the wrist into the forearm while the helmet, monocle and feet keep the character recognizable. The best integer offsets for the two foot patches below were (0, 0) throughout the row, even though the paint varies. Holding the contact does not require freezing every pixel.

**Look, cells 72–87.** Read the tilt of the helmet brim, the visible eyes and the chin together. The brim hides part of the face when looking down. The monocle belongs to one eye even when the head turns away. Keep the viewer's attention on the change in gaze by stabilizing the stance. Check 79 → 80 and 87 → 72 as well as within each row.

**Jump, cells 32–36.** The lowest foot pixels sit at y = 200, 180, 187, 200, 200 at alpha ≥ 128. The same anchor that helps a wave would erase the airborne poses if forced onto every frame here. Match the departure and landing to rest, and let the body compress on impact.

## Peon — separate the tool from the support

**Work, cells 56–61.** Follow the pick from low through the lift, high point, downswing, strike and recovery. The hands share a rigid shaft. Check their spacing along it, the bend in both elbows and the weight moving into the strike.

At cell 60 the pick crosses in front of one boot. At alpha ≥ 128 the silhouette reaches y = 196 while the unobstructed screen-right sole ends at y = 193. That sole stays within y = 192–193 throughout the row. Aligning each silhouette bottom to y = 193 would lift the worker three pixels on impact. Use the visible boot, inspect the other leg through the overlap and check the tool arc separately.

## Reproduce the patch checks

From the skill directory, with `DOTFILES` pointing to the checkout, compare the feet independently. These checks measure local translation, leaving timing and appearance for playback review.

```sh
pets="$DOTFILES/.codex/pets"
uv run scripts/measure_patch.py "$pets/sir-finley/spritesheet.png" --cell 192 208 --frames 24 25 26 27 --patch 42 176 45 28 --radius 5
uv run scripts/measure_patch.py "$pets/sir-finley/spritesheet.png" --cell 192 208 --frames 24 25 26 27 --patch 92 175 51 26 --radius 5
uv run scripts/measure_patch.py "$pets/peon/spritesheet.png" --cell 192 208 --frames 56 57 58 59 60 61 --patch 127 170 40 28 --radius 6
```
