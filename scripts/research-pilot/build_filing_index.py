#!/usr/bin/env python3
"""Tier 1, step 0: find each DAF sponsor's latest Form 990 in the IRS e-file
index. Reads only public files and prints counts only.

Inputs:
  <irs_dir>      holds index_2024.csv, index_2025.csv, index_2026.csv from
                 https://apps.irs.gov/pub/epostcard/990/xml/<year>/index_<year>.csv
  <daf_eins.txt> the public DAF sponsor EINs, one per line (daf_eins in
                 https://daftooling.com/data/bootstrap.json)

usage: python3 -I build_filing_index.py <irs_dir> <daf_eins.txt> <out/filing_index.json>
"""
import csv, sys, collections, json, os
irs, eins_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
daf = set(open(eins_path).read().split())
best = {}   # ein -> (tax_period, sub_date, return_type, object_id, year, batch)
counts = collections.Counter()
hdr = None
for y in ("2024", "2025", "2026"):
    p = os.path.join(irs, f"index_{y}.csv")
    with open(p, newline="", encoding="utf-8", errors="replace") as f:
        r = csv.DictReader(f)
        hdr = r.fieldnames
        n = 0
        for row in r:
            n += 1
            ein = (row.get("EIN") or "").strip().zfill(9)
            if ein not in daf:
                continue
            rt = (row.get("RETURN_TYPE") or "").strip()
            counts[(y, rt)] += 1
            if rt == "990T":
                continue
            key = ((row.get("TAX_PERIOD") or "").strip(), (row.get("SUB_DATE") or "").strip())
            cur = best.get(ein)
            if cur is None or key > cur[:2]:
                best[ein] = (key[0], key[1], rt, (row.get("OBJECT_ID") or "").strip(), y, (row.get("XML_BATCH_ID") or "").strip())
        print(f"index {y}: {n} rows")
print("index columns:", hdr)
print("DAF EINs:", len(daf), "| with a 990-series e-filing in 2024-2026 index:", len(best), f"({100*len(best)/len(daf):.1f}%)")
print("latest filing by return type:", dict(collections.Counter(v[2] for v in best.values())))
print("latest filing by tax-period year:", dict(sorted(collections.Counter(v[0][:4] for v in best.values()).items())))
print("latest filing by index year:", dict(sorted(collections.Counter(v[4] for v in best.values()).items())))
print("latest filing by batch (top 12):", collections.Counter(v[5] for v in best.values()).most_common(12))
json.dump({"best": best, "missing": sorted(daf - set(best))}, open(out_path, "w"))
print("missing count:", len(daf - set(best)))
