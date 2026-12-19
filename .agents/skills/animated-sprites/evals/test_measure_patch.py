"""Exercise the installed CLI via 'uv run --with pillow evals/test_measure_patch.py'."""

import csv
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/measure_patch.py"


class PatchTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "grid.png"
        self.sheet = Image.new("RGBA", (32, 32))
        self.dot(0, 7, 7)

    def dot(self, cell, x, y, color=(128, 32, 64, 255)):
        row, col = divmod(cell, 2)
        self.sheet.putpixel((16 * col + x, 16 * row + y), color)

    def invoke(
        self,
        frames=(0, 1),
        *,
        cell=(16, 16),
        patch=(6, 6, 3, 3),
        radius=4,
        **save_options,
    ):
        self.sheet.save(self.path, **save_options)
        before = self.path.read_bytes()
        args = [
            "--cell",
            *cell,
            "--frames",
            *frames,
            "--patch",
            *patch,
            "--radius",
            radius,
        ]
        result = subprocess.run(
            [sys.executable, SCRIPT, self.path, *map(str, args)],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(self.path.read_bytes(), before)
        return result

    def read_rows(self, *frames, **options):
        result = self.invoke(frames, **options)
        self.assertEqual(result.returncode, 0, result.stderr)
        return list(csv.DictReader(result.stdout.splitlines()))

    def test_offsets_use_first_selected_cell_even_across_rows_and_wrap(self):
        self.dot(1, 9, 6)
        self.dot(2, 6, 9)
        self.dot(1, 8, 6, (255, 127, 64, 0))  # Hidden RGB must not affect the score.
        rows = self.read_rows(0, 2, 1, 0)
        self.assertEqual(
            [(r["cell"], r["dx"], r["dy"]) for r in rows],
            [("0", "0", "0"), ("2", "-1", "2"), ("1", "2", "-1"), ("0", "0", "0")],
        )
        self.assertTrue(all(float(r["mae"]) == 0 < float(r["next_mae"]) for r in rows))
        seam = self.read_rows(1, 0, patch=(8, 5, 3, 3))[-1]
        self.assertEqual((seam["dx"], seam["dy"]), ("-2", "1"))

    def test_reports_near_alternative_and_search_boundary(self):
        self.dot(1, 11, 7, (129, 32, 64, 255))
        self.dot(1, 5, 7, (130, 32, 64, 255))
        row = self.read_rows(0, 1)[1]
        self.assertEqual((row["dx"], row["status"]), ("4", "boundary"))
        self.assertAlmostEqual(float(row["mae"]), 1 / 36)
        self.assertAlmostEqual(float(row["next_mae"]), 2 / 36)

    def test_fixed_landmark_with_changing_silhouette(self):
        self.dot(1, 7, 7)
        self.dot(1, 1, 14)
        self.dot(2, 7, 7)
        self.dot(2, 14, 2)
        for row in self.read_rows(0, 1, 2):
            self.assertEqual((row["dx"], row["dy"]), ("0", "0"))

    def test_rejects_animated_input_instead_of_measuring_only_the_first_image(self):
        result = self.invoke(
            save_all=True, append_images=[Image.new("RGBA", self.sheet.size)]
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("single atlas", result.stderr)

    def test_ambiguous_and_empty_cells_do_not_supply_coordinates(self):
        self.dot(1, 5, 7)
        self.dot(1, 9, 7)
        self.dot(3, 2, 7)  # The search in blank cell 2 must not see cell 3.
        _, tied, empty = self.read_rows(0, 1, 2, radius=14)
        self.assertEqual([tied["status"], empty["status"]], ["tie", "flat"])
        for row in (tied, empty):
            self.assertEqual((row["dx"], row["dy"]), ("", ""))

    def test_rejects_ambiguous_reference(self):
        self.dot(0, 3, 7)
        result = self.invoke()
        self.assertEqual(result.returncode, 2)
        self.assertIn("reference repeats", result.stderr)

    def test_invalid_input_fails_without_partial_csv(self):
        for options in (
            {"cell": (15, 16)},
            {"cell": (0, 16)},
            {"frames": (0, -1)},
            {"frames": (0, 4)},
            {"frames": (0,)},
            {"radius": 0},
            {"patch": (14, 4, 3, 3)},
            {"patch": (0, 0, 3, 3)},
        ):
            with self.subTest(options=options):
                result = self.invoke(**options)
                self.assertEqual(result.returncode, 2)
                self.assertFalse(result.stdout)


if __name__ == "__main__":
    unittest.main()
