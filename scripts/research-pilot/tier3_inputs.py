#!/usr/bin/env python3
"""Tier 3, step 1: write one short brief per sponsor for the web-search agent.

Each brief holds only public facts: what the Form 990 says, and what tier 2
found on the sponsor's own site. It never includes rep notes, rep-entered
contacts, or the name of the charity doing the research.

usage: python3 -I tier3_inputs.py <tier1.json> <eins.txt> <briefs_dir> <pages_dir> [tier2.jsonl ...]
"""
import json, os, sys

tier1 = json.load(open(sys.argv[1]))
eins = [l.split()[0] for l in open(sys.argv[2]) if l.strip()]
out = sys.argv[3]
pages_dir = sys.argv[4]
tier2 = {}
for path in sys.argv[5:]:
    for l in open(path):
        r = json.loads(l)
        if "result" in r:
            tier2[r["ein"]] = r["result"]
os.makedirs(out, exist_ok=True)


def site_phone(ein):
    path = os.path.join(pages_dir, ein + ".json")
    if not os.path.exists(path):
        return None
    wp = json.load(open(path)).get("website_phone")
    return wp["phone"] if wp else None


for ein in eins:
    r = tier1.get(ein)
    if not r:
        continue
    a = r["address"]
    lines = [f"Sponsor: {r['name']}", f"Place: {a['city']}, {a['state']}", f"EIN: {ein}",
             f"Website on its Form 990: {r['website'] or 'none given'}",
             f"Filing phone (on its Form 990): {r['filing_phone'] or 'none given'}",
             f"Website phone (main number shown on its own site): {site_phone(ein) or 'not found yet'}",
             f"Mission (Form 990): {(r['mission'] or 'not stated')[:400]}"]
    for p in r["contact_candidates"]:
        lines.append(f"Officer or key employee on the Form 990: {p['name']}, {p['title']}")
    t2 = tier2.get(ein)
    if t2:
        lines.append(f"Already read from the sponsor's own site: {'yes' if t2['site_matches_sponsor'] else 'no usable site text'}")
        for c in t2["contacts"]:
            lines.append(f"Found on its site: {c['name']}, {c['title']}; email {c['email'] or 'none'}; "
                         f"phone {c['phone'] or 'none'}; page {c['source_url']}")
    else:
        lines.append("The sponsor's own site has not been read yet.")
    with open(os.path.join(out, ein + ".txt"), "w") as f:
        f.write("\n".join(lines) + "\n")
print("briefs written:", len(os.listdir(out)))
