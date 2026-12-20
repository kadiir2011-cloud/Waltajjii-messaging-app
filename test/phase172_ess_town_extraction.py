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

    def test_special_pages_extract_all_town_rows_and_skip_subtotals(self):
        def word(text, x0, top):
            return {"text": text, "x0": x0, "top": top}

        class Page43:
            def extract_words(self, **_):
                return [
                    word("GAMBELLA", 96, 80), word("ZURIYA-WEREDA", 150, 80),
                    word("Abol-Town", 310, 80),
                    word("1,508", 491, 76.5), word("1,389", 578, 76.5), word("2,897", 657, 76.5),
                    word("(Total", 310, 100), word("12", 350, 100), word("Towns)", 365, 100),
                    word("107,000", 491, 100), word("99,001", 578, 100), word("206,001", 657, 100),
                ]

        rows, _, _, _ = extractor.extract_special_area_page(Page43(), 43, "GAMBELLA-REGION", "AGNEWAK-ZONE", "")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["town_source"], "Abol")
        self.assertEqual(rows[0]["population_2023"], 2897)

    def test_special_region_separated_urban_labels_are_joined(self):
        def word(text, x0, top):
            return {"text": text, "x0": x0, "top": top}

        class Page44:
            def extract_words(self, **_):
                return [
                    word("Moyale", 310, 127.9), word("Special", 355, 127.9), word("Wereda-", 395, 127.9),
                    word("MOYALE", 96, 139.3), word("SPECIAL-WEREDA", 145, 139.3), word("Urban", 310, 139.3),
                    word("31,752", 482, 136), word("27,206", 570, 136), word("58,958", 648, 136),
                    word("Afdem", 310, 150.7), word("Special", 350, 150.7), word("wereda", 390, 150.7),
                    word("AFDEM", 96, 162.3), word("SPECIAL-WEREDA", 145, 162.3), word("Urban", 310, 162.3),
                    word("1,248", 482, 158.9), word("794", 570, 158.9), word("2,042", 648, 158.9),
                ]

        rows, _, _, _ = extractor.extract_special_area_page(Page44(), 44, "", "", "")
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["town_source"], "Moyale Special Wereda- Urban")
        self.assertEqual(rows[0]["population_2023"], 58958)
        self.assertEqual(rows[1]["population_2023"], 2042)

    def test_combines_table_strategies_and_deduplicates_same_pdf_row(self):
        with mock.patch.object(extractor.pdfplumber, "open", return_value=FakeDocument()):
            rows = extractor.extract("unused.pdf")

        self.assertEqual([row["town_source"] for row in rows], ["Adi Hageray", "Adi Daero"])
        self.assertEqual([row["population_2023"] for row in rows], [14123, 17791])
        self.assertEqual(rows[0]["region_source"], "TIGRAY-REGION")
        self.assertEqual(rows[0]["zone_source"], "NORTH WEST TIGRAY-ZONE")


if __name__ == "__main__":
    unittest.main()
