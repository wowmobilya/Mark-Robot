import json
import unittest
from pathlib import Path

from design_tools import parse_brief


class BriefCases(unittest.TestCase):
    """tests/designer-brief-cases.test.cjs reads the same file with the JavaScript parser."""

    def test_same_reading_as_the_browser(self):
        cases = json.loads(Path(__file__).with_name("brief_cases.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(cases), 50)
        for case in cases:
            with self.subTest(case["text"]):
                self.assertEqual(parse_brief(case.get("normalized", case["text"])), case["expect"])

    def test_rejects_bad_input(self):
        for bad in (None, 5, "ا"*12001):
            with self.assertRaises(ValueError): parse_brief(bad)


if __name__ == "__main__":
    unittest.main()
