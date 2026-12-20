import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.marketplace import extract_ess_towns as extractor


class FakePage:
    def extract_tables(self, table_settings=None):
        first = [
            ["TIGRAY-REGION", "", "", "", ""],
            ["NORTH WEST TIGRAY-ZONE", "", "", "", ""],
            ["TAHTAY ADIYABO-WEREDA", "Adi Hageray-Town", "6,478", "7,645", "14,123"],
        ]
        second = [
            ["TAHTAY ADIYABO-WEREDA", "Adi Hageray-Town", "6,478", "7,645", "14,123"],
            ["LAELAY ADIYABO-WEREDA", "Adi Daero-Town", "8,146", "9,645", "17,791"],
        ]
        return [first] if not table_settings else [second]


class FakeDocument:
    pages = [FakePage()]

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False


class ExtractorTests(unittest.TestCase):
    def test_combines_table_strategies_and_deduplicates_same_pdf_row(self):
        with mock.patch.object(extractor.pdfplumber, "open", return_value=FakeDocument()):
            rows = extractor.extract("unused.pdf")

        self.assertEqual([row["town_source"] for row in rows], ["Adi Hageray", "Adi Daero"])
        self.assertEqual([row["population_2023"] for row in rows], [14123, 17791])
        self.assertEqual(rows[0]["region_source"], "TIGRAY-REGION")
        self.assertEqual(rows[0]["zone_source"], "NORTH WEST TIGRAY-ZONE")


if __name__ == "__main__":
    unittest.main()
