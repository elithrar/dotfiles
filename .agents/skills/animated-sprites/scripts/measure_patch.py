# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow"]
# ///
"""Estimate integer motion of a rigid detail on a regular, unpadded sprite sheet."""

import argparse
import csv
import sys
from heapq import nsmallest
from typing import NamedTuple

from PIL import Image, ImageChops


class Match(NamedTuple):
    dx: int | None
    dy: int | None
    mae: float
    next_mae: float
    status: str


def flat(patch: Image.Image) -> bool:
    return all(low == high for low, high in patch.getextrema())


def match(
    frame: Image.Image, reference: Image.Image, x: int, y: int, radius: int
) -> Match:
    # Never sample padding outside the logical cell or borrow another pose's pixels.
    w, h = reference.size
    left, right = max(-radius, -x), min(radius, frame.width - x - w)
    top, bottom = max(-radius, -y), min(radius, frame.height - y - h)

    def candidates():
        for dy in range(top, bottom + 1):
            for dx in range(left, right + 1):
                patch = frame.crop((x + dx, y + dy, x + dx + w, y + dy + h))
                difference = ImageChops.difference(reference, patch)
                yield sum(difference.tobytes()), dx, dy, patch

    best, runner_up = nsmallest(2, candidates())
    error, dx, dy, patch = best
    channels = w * h * 4
    mae, next_mae = error / channels, runner_up[0] / channels
    if flat(patch):
        return Match(None, None, mae, next_mae, "flat")
    if error == runner_up[0]:
        return Match(None, None, mae, next_mae, "tie")
    boundary = dx in (left, right) or dy in (top, bottom)
    return Match(dx, dy, mae, next_mae, "boundary" if boundary else "candidate")


def measure(sheet, cell, frames, patch, radius):
    width, height = cell
    x, y, w, h = patch
    if getattr(sheet, "n_frames", 1) != 1:
        raise ValueError("supply a single atlas, not an animated file")
    if min(cell) <= 0 or sheet.width % width or sheet.height % height:
        raise ValueError("positive cell dimensions must divide the sheet exactly")
    if min(x, y) < 0 or min(w, h) <= 0 or x + w > width or y + h > height:
        raise ValueError("patch must fit entirely inside one cell")
    if w == width or h == height or radius < 1:
        raise ValueError("leave room to search in both axes and use a positive radius")
    columns = sheet.width // width
    count = columns * (sheet.height // height)
    if len(frames) < 2 or min(frames) < 0 or max(frames) >= count:
        raise ValueError(
            f"select at least two cells in the range 0 through {count - 1}"
        )

    def read(index):
        row, col = divmod(index, columns)
        origin_x, origin_y = col * width, row * height
        box = (origin_x, origin_y, origin_x + width, origin_y + height)
        # Premultiply so invisible RGB noise cannot move a match.
        return sheet.crop(box).convert("RGBA").convert("RGBa")

    reference = read(frames[0]).crop((x, y, x + w, y + h))
    if flat(reference):
        raise ValueError("choose a reference patch with visible contrast")
    for index in frames:
        result = match(read(index), reference, x, y, radius)
        if index == frames[0] and result.status == "tie":
            raise ValueError(
                "reference repeats in the search area, choose a distinct detail"
            )
        yield index, *result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sheet")
    parser.add_argument("--cell", type=int, nargs=2, required=True, metavar=("W", "H"))
    parser.add_argument(
        "--frames",
        type=int,
        nargs="+",
        required=True,
        help="zero-based row-major cell indices, reference first",
    )
    parser.add_argument(
        "--patch",
        type=int,
        nargs=4,
        required=True,
        metavar=("X", "Y", "W", "H"),
        help="rectangle relative to the reference cell's top left",
    )
    parser.add_argument(
        "--radius", type=int, default=4, help="search ± pixels per axis"
    )
    args = parser.parse_args()
    try:
        with Image.open(args.sheet) as sheet:
            rows = list(measure(sheet, args.cell, args.frames, args.patch, args.radius))
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        parser.error(str(exc))
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("cell", *Match._fields))
    writer.writerows(rows)


if __name__ == "__main__":
    main()
