#!/usr/bin/env python3
"""Extract ESS July 2023 town records from PDF text lines; never activate records."""
import argparse, csv, json, re, unicodedata
from collections import Counter
from pathlib import Path
import pdfplumber

ESS_URL = "https://ess.gov.et/wp-content/uploads/2023/09/Population-Size-of-Towns-by-Sex-as-of-July-2023.pdf"
EXPECTED = {"towns": 973, "male_2023": 12343990, "female_2023": 12481009, "population_2023": 24824999}
NUM = re.compile(r"([0-9][0-9,]*)\s+([0-9][0-9,]*)\s+([0-9][0-9,]*)\s*$")
def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii","ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+"," ",s)
    s = re.sub(r"\b(wereda|woreda|town)\b"," ",s)
    return " ".join(s.split())
def load_admin(path):
    data=json.loads(Path(path).read_text(encoding="utf-8"))
    idx={}
    for r in data.get("records",[]):
        if r.get("level")=="woreda": idx.setdefault(norm(r.get("name_en")),[]).append(r)
    return data,idx
def page_lines(page):
    # Group individual PDF words by vertical baseline. This avoids pdfplumber's
    # table detector merging multiple adjacent town rows into one cell.
    words=page.extract_words(x_tolerance=2,y_tolerance=3,keep_blank_chars=False)
    groups={}
    for w in words: groups.setdefault(round(w["top"]/2)*2,[]).append(w)
    return [" ".join(w["text"] for w in sorted(ws,key=lambda x:x["x0"])) for _,ws in sorted(groups.items())]
def extract(pdf):
    rows=[]; region=zone=woreda=""
    with pdfplumber.open(pdf) as doc:
        for pno,page in enumerate(doc.pages,1):
            for raw in page_lines(page):
                line=re.sub(r"\s+"," ",raw).strip()
                if not line: continue
                m=NUM.search(line)
                if m:
                    male,female,total=map(lambda x:int(x.replace(",","")),m.groups())
                    if male+female != total:
                        raise ValueError(f"Population arithmetic mismatch page {pno}: {line}")
                    left=line[:m.start()].strip(" -|")
                    if not left or "TOTAL" in left.upper(): continue
                    # Woreda label is a leading all-caps segment ending in WEREDA/WOREDA.
                    wm=re.match(r"^(.+?(?:WEREDA|WOREDA))\s+(.+)$",left,re.I)
                    if wm:
                        woreda=wm.group(1).strip(); town=wm.group(2).strip()
                    else:
                        town=left.strip()
                    town=re.sub(r"\s*[-/]?TOWN\s*$","",town,flags=re.I).strip()
                    if not town or not re.search(r"[A-Za-z]",town): continue
                    rows.append({"region_source":region,"zone_source":zone,"woreda_source":woreda,
                        "town_source":town,"male_2023":male,"female_2023":female,
                        "population_2023":total,"pdf_page":pno})
                    continue
                u=line.upper()
                if "TOTAL (" in u: continue
                if u.endswith("-REGION") or "CITY ADMINISTRATION" in u:
                    region=line; zone=""; woreda=""
                elif u.endswith("-ZONE") or re.match(r"^ZONE\s+\d+",u):
                    zone=line; woreda=""
                elif re.search(r"(?:WEREDA|WOREDA)$",u):
                    woreda=line
    return rows
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--pdf",required=True); ap.add_argument("--admin",required=True)
    ap.add_argument("--out",required=True); ap.add_argument("--report",required=True)
    a=ap.parse_args(); admin,idx=load_admin(a.admin); rows=extract(a.pdf)
    for i,r in enumerate(rows,1):
        matches=idx.get(norm(r["woreda_source"]),[])
        r.update(parent_woreda_id=matches[0]["id"] if len(matches)==1 else "",
            match_status="exact" if len(matches)==1 else ("ambiguous" if matches else "unmatched"),
            source_record_id=f"ESS-JUL2023-{i:04d}",source_name="Ethiopian Statistical Service",
            verification_status="needs_review",active="false")
    counts=Counter(r["match_status"] for r in rows)
    totals={"town_records_extracted":len(rows),
        "male_2023":sum(r["male_2023"] for r in rows),
        "female_2023":sum(r["female_2023"] for r in rows),
        "population_2023":sum(r["population_2023"] for r in rows),
        "woreda_match_counts":dict(counts),
        "duplicate_town_names_normalized":[k for k,v in Counter((norm(r["region_source"]),norm(r["zone_source"]),norm(r["woreda_source"]),norm(r["town_source"])) for r in rows).items() if v>1],
        "expected":EXPECTED,
        "checks":{"town_count":len(rows)==EXPECTED["towns"],
          "male_total":sum(r["male_2023"] for r in rows)==EXPECTED["male_2023"],
          "female_total":sum(r["female_2023"] for r in rows)==EXPECTED["female_2023"],
          "population_total":sum(r["population_2023"] for r in rows)==EXPECTED["population_2023"],
          "all_parent_ids_resolved":counts["unmatched"]==0 and counts["ambiguous"]==0},
        "source_url":ESS_URL,"administrative_dataset_version":admin.get("dataset_version")}
    Path(a.out).parent.mkdir(parents=True,exist_ok=True)
    fields=["source_record_id","town_source","region_source","zone_source","woreda_source","parent_woreda_id","male_2023","female_2023","population_2023","source_name","verification_status","active","match_status","pdf_page"]
    with open(a.out,"w",newline="",encoding="utf-8-sig") as f:
        w=csv.DictWriter(f,fieldnames=fields); w.writeheader(); w.writerows(rows)
    Path(a.report).parent.mkdir(parents=True,exist_ok=True)
    Path(a.report).write_text(json.dumps(totals,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print(json.dumps(totals,indent=2))
    if not all(totals["checks"][k] for k in ("town_count","male_total","female_total","population_total")):
        raise SystemExit("ESS totals do not reconcile; review the generated audit artifact.")
if __name__=="__main__": main()
