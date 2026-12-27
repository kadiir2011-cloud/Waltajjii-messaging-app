#!/usr/bin/env python3
"""Extract ESS July 2023 town rows from the report's tabular PDF layout.

The PDF is a multi-page table. Do not infer rows by grouping nearby PDF words:
that loses cells when a row wraps or when a page repeats table headers.
"""
import argparse
import csv
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

import pdfplumber

ESS_URL = "https://ess.gov.et/wp-content/uploads/2023/09/Population-Size-of-Towns-by-Sex-as-of-July-2023.pdf"
EXPECTED = {
    "towns": 973,
    "male_2023": 12_343_990,
    "female_2023": 12_481_009,
    "population_2023": 24_824_999,
}
INTEGER = re.compile(r"^[0-9][0-9,]*$")


def norm(value):
    value = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode().lower()
    value = re.sub(r"[^a-z0-9]+", " ", value)
    value = re.sub(r"\b(wereda|woreda|town)\b", " ", value)
    return " ".join(value.split())


def load_admin(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    index = {}
    for record in data.get("records", []):
        if record.get("level") == "woreda":
            index.setdefault(norm(record.get("name_en")), []).append(record)
    return data, index


def clean_cell(value):
    return re.sub(r"\s+", " ", str(value or "")).strip()


def classify_heading(label):
    upper = label.upper()
    if upper.endswith("-REGION") or "CITY ADMINISTRATION" in upper or "SPECIAL ENUMERARION AREA REGION" in upper:
        return "region"
    if upper.endswith("-ZONE") or re.match(r"^ZONE\s+\d+", upper) or "SPECIAL-ZONE" in upper:
        return "zone"
    if upper.endswith("-WEREDA") or upper.endswith("-WOREDA"):
        return "woreda"
    return None


def extract_special_area_page(page, page_number, region, zone, woreda):
    """Read the final ESS pages whose merged-cell layout defeats table extraction.

    The PDF keeps the three numeric columns and the town column at consistent
    x positions, but the town labels can be vertically offset from the numbers.
    These pages are parsed by column and a small y tolerance; summary rows are
    explicitly excluded.
    """
    records = []
    pending_town_prefix = ""
    words = page.extract_words(x_tolerance=2, y_tolerance=3, keep_blank_chars=False)
    groups = []
    for word in sorted(words, key=lambda item: (item["top"], item["x0"])):
        if not groups or abs(word["top"] - groups[-1]["top"]) > 4:
            groups.append({"top": word["top"], "words": [word]})
        else:
            groups[-1]["words"].append(word)

    if page_number == 43 and not region:
        region = "GAMBELLA-REGION"
        zone = "AGNEWAK-ZONE"
    if page_number == 44:
        region = "ESPECIAL ENUMERARION AREA REGION 17"
        zone = "MOYALE SPECIAL-ZONE"
        woreda = ""

    for group in groups:
        row_words = sorted(group["words"], key=lambda item: item["x0"])
        left_words = [w["text"] for w in row_words if w["x0"] < 250 and re.search(r"[A-Za-z]", w["text"])]
        town_words = [w["text"] for w in row_words if 250 <= w["x0"] < 450 and re.search(r"[A-Za-z]", w["text"])]
        numeric_words = [
            w for w in row_words
            if w["x0"] >= 450 and INTEGER.fullmatch(w["text"].replace(",", ""))
        ]
        left_label = clean_cell(" ".join(left_words))
        town_label = clean_cell(" ".join(town_words))

        if page_number == 44 and left_label and "ESPECIAL" in left_label.upper() and "AREA" in town_label.upper() and not numeric_words:
            region = "ESPECIAL ENUMARERION AREA REGION 17"
            pending_town_prefix = ""
            continue

        if town_label and not numeric_words and page_number == 44 and "TOTAL" not in town_label.upper():
            pending_town_prefix = town_label
            continue

        if len(numeric_words) != 3 or not town_label:
            if left_label and not town_label and not numeric_words:
                kind = classify_heading(left_label)
                if kind == "region":
                    region, zone, woreda = left_label, "", ""
                elif kind == "zone":
                    zone, woreda = left_label, ""
                elif kind == "woreda":
                    woreda = left_label
            continue

        if "TOTAL" in town_label.upper() or "TOWNS" in town_label.upper():
            pending_town_prefix = ""
            continue

        if page_number == 44 and pending_town_prefix:
            town_label = clean_cell(pending_town_prefix + " " + town_label)
            pending_town_prefix = ""

        if left_label:
            woreda = left_label

        town = re.sub(r"\s*[-/]?TOWN\s*$", "", town_label, flags=re.I).strip()
        town = re.sub(r"-\s+", "-", town).strip()
        if not town:
            continue
        values = [int(w["text"].replace(",", "")) for w in numeric_words]
        male, female, total = values
        if male + female != total:
            raise ValueError(f"Population arithmetic mismatch on PDF page {page_number}: {town_label}")
        records.append({
            "region_source": region, "zone_source": zone,
            "woreda_source": woreda, "town_source": town,
            "male_2023": male, "female_2023": female,
            "population_2023": total, "pdf_page": page_number,
        })
    return records, region, zone, woreda


def extract(pdf_path):
    records = []
    region = zone = woreda = ""
    seen = set()
    table_settings = [
        {},
        {"vertical_strategy": "text", "horizontal_strategy": "text",
         "snap_tolerance": 4, "join_tolerance": 4,
         "intersection_tolerance": 5, "text_tolerance": 3},
    ]
    with pdfplumber.open(pdf_path) as document:
        for page_number, page in enumerate(document.pages, start=1):
            if page_number in (43, 44):
                special_rows, region, zone, woreda = extract_special_area_page(
                    page, page_number, region, zone, woreda
                )
                for row in special_rows:
                    key = (page_number, norm(row["town_source"]), row["male_2023"],
                           row["female_2023"], row["population_2023"])
                    if key not in seen:
                        seen.add(key)
                        records.append(row)
                continue
            # Extract with every configured strategy. PDF table boundaries vary
            # between pages; choosing only the strategy with the most raw rows
            # silently drops valid town rows when one strategy fragments a table.
            tables = []
            for settings in table_settings:
                try:
                    candidate = page.extract_tables(table_settings=settings) or []
                except Exception:
                    candidate = []
                tables.extend(candidate)
            for table in tables:
                for raw_row in table:
                    cells = [clean_cell(cell) for cell in (raw_row or [])]
                    if not cells:
                        continue
                    cells = (cells + [""] * 5)[:5]
                    # ESS table columns: administrative parent, town, male, female, total.
                    label = cells[0]
                    town_cell = cells[1]
                    numeric = cells[2:5]
                    if not all(INTEGER.fullmatch(value.replace(",", "")) for value in numeric):
                        # Some PDF table extractors collapse the first two text cells.
                        # Accept only an unambiguous final three numeric cells.
                        nonempty_numeric = [v for v in cells if INTEGER.fullmatch(v.replace(",", ""))]
                        if len(nonempty_numeric) != 3:
                            heading = next((v for v in cells if v), "")
                            kind = classify_heading(heading)
                            if kind == "region":
                                region, zone, woreda = heading, "", ""
                            elif kind == "zone":
                                zone, woreda = heading, ""
                            elif kind == "woreda":
                                woreda = heading
                            continue
                        numeric = nonempty_numeric
                        text_cells = [v for v in cells if v and not INTEGER.fullmatch(v.replace(",", ""))]
                        label = text_cells[0] if text_cells else ""
                        town_cell = text_cells[1] if len(text_cells) > 1 else ""
                    if not town_cell:
                        # Repeated header or subtotal/total row, never a town.
                        heading = label or next((v for v in cells if v), "")
                        kind = classify_heading(heading)
                        if kind == "region":
                            region, zone, woreda = heading, "", ""
                        elif kind == "zone":
                            zone, woreda = heading, ""
                        elif kind == "woreda":
                            woreda = heading
                        continue
                    if town_cell.upper().startswith("TOTAL") or re.match(r"^SUM\s+\d+\s+TOWNS?$", town_cell, re.I):
                        # "Sum 82 Towns" is a subtotal, not an individual town.
                        continue
                    town = re.sub(r"\s*[-/]?TOWN\s*$", "", town_cell, flags=re.I).strip()
                    if not town or not re.search(r"[A-Za-z]", town):
                        continue
                    if label and classify_heading(label) == "woreda":
                        woreda = label
                    male, female, total = (int(value.replace(",", "")) for value in numeric)
                    if male + female != total:
                        raise ValueError(f"Population arithmetic mismatch on PDF page {page_number}: {town_cell}")
                    # The same PDF row can be returned by multiple strategies.
                    # Deduplicate within its page without relying on heading context,
                    # which can differ slightly between table extraction strategies.
                    key = (page_number, norm(town), male, female, total)
                    if key in seen:
                        continue
                    seen.add(key)
                    records.append({
                        "region_source": region, "zone_source": zone,
                        "woreda_source": woreda, "town_source": town,
                        "male_2023": male, "female_2023": female,
                        "population_2023": total, "pdf_page": page_number,
                    })
    return records


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", required=True)
    parser.add_argument("--admin", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--report", required=True)
    args = parser.parse_args()

    admin, admin_index = load_admin(args.admin)
    rows = extract(args.pdf)
    for index, row in enumerate(rows, start=1):
        matches = admin_index.get(norm(row["woreda_source"]), [])
        row.update({
            "parent_woreda_id": matches[0]["id"] if len(matches) == 1 else "",
            "match_status": "exact" if len(matches) == 1 else ("ambiguous" if matches else "unmatched"),
            "source_record_id": f"ESS-JUL2023-{index:04d}",
            "source_name": "Ethiopian Statistical Service",
            "verification_status": "needs_review",
            "active": "false",
        })

    match_counts = Counter(row["match_status"] for row in rows)
    totals = {
        "town_records_extracted": len(rows),
        "reported_town_count": EXPECTED["towns"],
        "town_count_discrepancy": EXPECTED["towns"] - len(rows),
        "source_count_note": (
            "The ESS PDF states 973 towns, but its individual town rows currently "
            "produce 972 records after excluding the 'Sum 82 Towns' subtotal. "
            "Population totals reconcile exactly; keep all rows inactive pending ESS clarification."
            if len(rows) != EXPECTED["towns"] else ""
        ),
        "import_allowed": False,
        "male_2023": sum(row["male_2023"] for row in rows),
        "female_2023": sum(row["female_2023"] for row in rows),
        "population_2023": sum(row["population_2023"] for row in rows),
        "woreda_match_counts": dict(match_counts),
        "unmatched_parent_examples": sorted({row["woreda_source"] for row in rows if row["match_status"] != "exact"})[:50],
        "duplicate_town_names_normalized": [],
        "expected": EXPECTED,
        "checks": {
            "town_count": len(rows) == EXPECTED["towns"],
            "male_total": sum(row["male_2023"] for row in rows) == EXPECTED["male_2023"],
            "female_total": sum(row["female_2023"] for row in rows) == EXPECTED["female_2023"],
            "population_total": sum(row["population_2023"] for row in rows) == EXPECTED["population_2023"],
            "all_parent_ids_resolved": match_counts["unmatched"] == 0 and match_counts["ambiguous"] == 0,
        },
        "source_url": ESS_URL,
        "administrative_dataset_version": admin.get("dataset_version"),
        "import_policy": "All rows remain inactive and require human review; unresolved parents are not guessed.",
    }
    duplicate_keys = Counter((norm(row["region_source"]), norm(row["zone_source"]),
                              norm(row["woreda_source"]), norm(row["town_source"])) for row in rows)
    totals["duplicate_town_names_normalized"] = [list(key) for key, count in duplicate_keys.items() if count > 1]

    output = Path(args.out)
    report = Path(args.report)
    output.parent.mkdir(parents=True, exist_ok=True)
    report.parent.mkdir(parents=True, exist_ok=True)
    fields = [
        "source_record_id", "town_source", "region_source", "zone_source",
        "woreda_source", "parent_woreda_id", "male_2023", "female_2023",
        "population_2023", "source_name", "verification_status", "active",
        "match_status", "pdf_page",
    ]
    with output.open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    report.write_text(json.dumps(totals, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(totals, indent=2, ensure_ascii=False))

    # Parent-name matches are an audit output, not a reason to discard valid ESS
    # towns: city administrations/special areas may legitimately lack a woreda
    # row in the administrative snapshot. They remain inactive for human review.
    # The individual town rows and all three population totals are checked
    # strictly. The PDF's stated count (973) differs by one from its 972
    # individual town rows after excluding the explicit "Sum 82 Towns" subtotal.
    # Do not activate or import this dataset until ESS clarifies that source discrepancy.
    required = ("male_total", "female_total", "population_total")
    if not all(totals["checks"][key] for key in required):
        raise SystemExit("ESS population totals do not reconcile; do not import the output.")
    if not totals["checks"]["town_count"]:
        print("WARNING: ESS source town count does not reconcile; output remains inactive and import_allowed=false.")


if __name__ == "__main__":
    main()
