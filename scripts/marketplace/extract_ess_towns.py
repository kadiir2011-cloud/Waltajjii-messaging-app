#!/usr/bin/env python3
"""Extract the ESS July 2023 town table and produce a conservative admin crosswalk.

The script deliberately leaves non-exact woreda matches unresolved. It is intended
for reproducible CI extraction; human review is required before Marketplace use.
"""
import argparse, csv, json, re, unicodedata
from collections import Counter
from pathlib import Path

import pdfplumber

ESS_URL = "https://ess.gov.et/wp-content/uploads/2023/09/Population-Size-of-Towns-by-Sex-as-of-July-2023.pdf"
EXPECTED_TOWNS = 973
EXPECTED_MALE = 12_343_990
EXPECTED_FEMALE = 12_481_009
EXPECTED_TOTAL = 24_824_999

def norm(value):
    value = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode()
    value = value.lower().replace("&", " and ")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    value = re.sub(r"\b(wereda|woreda|town)\b", " ", value)
    return " ".join(value.split())

def number(value):
    digits = re.sub(r"[^0-9]", "", str(value or ""))
    return int(digits) if digits else None

def load_admin(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    records = data.get("records", [])
    by_name = {}
    for item in records:
        if item.get("level") == "woreda":
            key = norm(item.get("name_en"))
            if key:
                by_name.setdefault(key, []).append(item)
    return data, by_name

def rows_from_pdf(pdf_path):
    region = zone = woreda = ""
    output = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_no, page in enumerate(pdf.pages, 1):
            for table in page.extract_tables() or []:
                for row in table or []:
                    cells = [re.sub(r"\s+", " ", str(c or "")).strip() for c in row]
                    if not any(cells):
                        continue
                    joined = " ".join(cells).upper()
                    if "TOTAL (" in joined or joined.startswith("TOTAL "):
                        continue
                    nums = [number(c) for c in cells[-3:]]
                    if len(nums) == 3 and all(v is not None for v in nums):
                        # ESS table columns: woreda, town, male, female, total.
                        town = cells[-4] if len(cells) >= 4 else ""
                        admin = cells[-5] if len(cells) >= 5 else ""
                        if not town or not re.search(r"[A-Za-z]", town):
                            continue
                        if admin:
                            woreda = admin
                        if nums[0] + nums[1] != nums[2]:
                            raise ValueError(f"Population arithmetic mismatch on PDF page {page_no}: {cells}")
                        output.append({
                            "region_source": region, "zone_source": zone,
                            "woreda_source": woreda, "town_source": town,
                            "male_2023": nums[0], "female_2023": nums[1],
                            "population_2023": nums[2], "pdf_page": page_no
                        })
                        continue
                    label = next((c for c in cells if c), "")
                    upper = label.upper()
                    if "REGION" in upper or "CITY ADMINISTRATION" in upper:
                        region, zone, woreda = label, "", ""
                    elif "ZONE" in upper and "WEREDA" not in upper and "WOREDA" not in upper:
                        zone, woreda = label, ""
                    elif ("WEREDA" in upper or "WOREDA" in upper) and not any(v is not None for v in nums):
                        woreda = label
    return output

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--admin", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--report", required=True)
    ap.add_argument("--strict", action="store_true")
    args = ap.parse_args()
    admin, index = load_admin(args.admin)
    rows = rows_from_pdf(args.pdf)
    for i, row in enumerate(rows, 1):
        matches = index.get(norm(row["woreda_source"]), [])
        row["parent_woreda_id"] = matches[0]["id"] if len(matches) == 1 else ""
        row["match_status"] = "exact" if len(matches) == 1 else ("ambiguous" if matches else "unmatched")
        row["source_name"] = "Ethiopian Statistical Service"
        row["source_record_id"] = f"ESS-JUL2023-{i:04d}"
        row["verification_status"] = "needs_review"
        row["active"] = "false"
    counts = Counter(r["match_status"] for r in rows)
    totals = {
        "town_records_extracted": len(rows),
        "male_2023": sum(r["male_2023"] for r in rows),
        "female_2023": sum(r["female_2023"] for r in rows),
        "population_2023": sum(r["population_2023"] for r in rows),
        "woreda_match_counts": dict(counts),
        "duplicate_town_names_normalized": [k for k,v in Counter((norm(r["region_source"]),norm(r["zone_source"]),norm(r["woreda_source"]),norm(r["town_source"])) for r in rows).items() if v > 1],
        "expected": {"towns": EXPECTED_TOWNS, "male_2023": EXPECTED_MALE, "female_2023": EXPECTED_FEMALE, "population_2023": EXPECTED_TOTAL},
        "checks": {
            "town_count": len(rows) == EXPECTED_TOWNS,
            "male_total": sum(r["male_2023"] for r in rows) == EXPECTED_MALE,
            "female_total": sum(r["female_2023"] for r in rows) == EXPECTED_FEMALE,
            "population_total": sum(r["population_2023"] for r in rows) == EXPECTED_TOTAL,
            "all_parent_ids_resolved": counts["unmatched"] == 0 and counts["ambiguous"] == 0
        },
        "source_url": ESS_URL,
        "administrative_dataset_version": admin.get("dataset_version")
    }
    fields = ["source_record_id","town_source","region_source","zone_source","woreda_source","parent_woreda_id","male_2023","female_2023","population_2023","source_name","verification_status","active","match_status","pdf_page"]
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=fields); writer.writeheader(); writer.writerows(rows)
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(json.dumps(totals, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    print(json.dumps(totals, indent=2))
    core_ok = all(totals["checks"][k] for k in ("town_count","male_total","female_total","population_total"))
    if args.strict and not core_ok:
        raise SystemExit("ESS extraction totals do not reconcile; inspect the report and parser output.")
if __name__ == "__main__":
    main()
