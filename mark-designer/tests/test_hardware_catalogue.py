from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from hardware import list_hardware, manufacturer_catalogue, save_hardware


class HardwareCatalogueTests(unittest.TestCase):
    def test_paired_manufacturer_specs_are_nominal(self):
        items = {item["reference"]: item for item in manufacturer_catalogue()}
        cam, bolt = items["262.26.034"], items["262.28.920"]
        self.assertEqual(cam["technical"]["pair_sku"], bolt["reference"])
        self.assertEqual(bolt["technical"]["pair_sku"], cam["reference"])
        self.assertEqual(cam["measurements_mm"]["cam_face_bore_depth"], 13.5)
        self.assertEqual(cam["technical"]["tolerances_mm"]["cam_face_bore_depth"], {"minus": 0, "plus": 0.5})
        self.assertEqual(bolt["measurements_mm"], {"cam_center_setback":34, "cam_panel_edge_bore_diameter":7,
                                                  "mating_panel_pilot_diameter":5, "thread_length":8})
        self.assertEqual(items["039.00.061"]["technical"]["thread"], "M6")
        self.assertEqual(items["039.00.061"]["measurements_mm"]["insert_bore_depth"], 15)
        self.assertNotIn("mating_panel_pilot_diameter", items["015.31.880"]["measurements_mm"])
        for item in items.values():
            self.assertFalse(item["approved"])
            self.assertFalse(item["technical"]["drilling_release"])
            self.assertEqual(item["reference"], item["technical"]["sku"])
            self.assertEqual(set(item["measurements_mm"]), set(item["technical"]["labels_ar"]))

    def test_workspace_and_manufacturer_approvals_are_separate(self):
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "design.db"
            row = {"label":"Measured jig","kind":"fixture","manufacturer":"WOW","reference":"Workshop 1",
                   "measurements_mm":{"span":30},"approved":True,"technical":{"drilling_release":True}}
            new = save_hardware(db, "one", row)
            self.assertTrue(new["approved"])
            self.assertNotIn("technical", new)
            self.assertEqual(list_hardware(db,"one"), [new] + manufacturer_catalogue())
            self.assertEqual(list_hardware(db,"two"), manufacturer_catalogue())
            with self.assertRaises(ValueError):
                save_hardware(db, "one", manufacturer_catalogue()[0])


if __name__ == "__main__":
    unittest.main()
