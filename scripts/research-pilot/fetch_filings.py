#!/usr/bin/env python3
"""Tier 1, step 1: download the latest public Form 990 XML for each DAF sponsor.

Input is public reference data only: a JSON file mapping EIN -> latest filing
(built from the IRS e-file index CSVs). Nothing from the customers table is
read or sent. Files come from GivingTuesday's public 990 data lake, one
request per filing, by IRS object ID.

usage: python3 -I fetch_filings.py <filing_index.json> <xml_out_dir> [workers] [reverse]
"""
import json, os, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

BASE = "https://gt990datalake-rawdata.s3.amazonaws.com/EfileData/XmlFiles/{oid}_public.xml"
UA = "nonprofit-research-prototype/0.1"

def fetch(item):
    ein, oid, out = item
    path = os.path.join(out, f"{ein}_{oid}.xml")
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return ein, "cached"
    part = f"{path}.{os.getpid()}.part"
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE.format(oid=oid), headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            with open(part, "wb") as f:
                f.write(data)
            os.replace(part, path)
            return ein, "ok"
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return ein, f"http{e.code}"
            time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    return ein, "failed"

def main():
    index, out = sys.argv[1], sys.argv[2]
    workers = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    best = json.load(open(index))["best"]
    os.makedirs(out, exist_ok=True)
    items = [(ein, v[3], out) for ein, v in best.items()]
    if len(sys.argv) > 4 and sys.argv[4] == "reverse":
        items.reverse()
    counts = {}
    with ThreadPoolExecutor(workers) as ex:
        for i, (ein, status) in enumerate(ex.map(fetch, items), 1):
            counts[status] = counts.get(status, 0) + 1
            if status not in ("ok", "cached"):
                print("miss", ein, status, flush=True)
            if i % 200 == 0:
                print(i, counts, flush=True)
    print("done", counts)

if __name__ == "__main__":
    main()
