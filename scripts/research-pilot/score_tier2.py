#!/usr/bin/env python3
"""Score tier 2 suggestions against what reps decided. Prints counts only.

usage: python3 -I score_tier2.py <sample.tsv> <tier2_model.jsonl> [more .jsonl ...]

sample.tsv columns: ein, decision (A = archived, K = kept), tag.
"""
import json, sys
from collections import Counter

decision = {}
for l in open(sys.argv[1]):
    if l.strip():
        ein, dec = l.split("\t")[:2]
        decision[ein] = dec

for path in sys.argv[2:]:
    rows = [json.loads(l) for l in open(path)]
    ok = [r for r in rows if "result" in r]
    model = rows[0]["model"] if rows else path
    print(f"\n{model}: {len(rows)} sponsors, {len(ok)} with an answer")
    for dec, label in (("K", "kept by reps"), ("A", "archived by reps")):
        c = Counter(r["result"]["fit"]["suggestion"] for r in ok if decision.get(r["ein"]) == dec)
        n = sum(c.values())
        if n:
            print(f"  {label} ({n}): " + ", ".join(f"{k} {c[k]} ({100 * c[k] / n:.0f}%)" for k in ("keep", "unsure", "archive")))
    n = len(ok) or 1
    quote = sum(1 for r in ok if r["checks"]["quote_found"])
    site = sum(1 for r in ok if r["result"]["site_matches_sponsor"])
    with_contact = sum(1 for r in ok if r["result"]["contacts"])
    with_email = sum(1 for r in ok if any(c["email"] for c in r["result"]["contacts"]))
    donor = sum(1 for r in ok if any(c["role"] == "donor_services" for c in r["result"]["contacts"]))
    dropped = sum(r["checks"]["contacts_in"] - r["checks"]["contacts_kept"] for r in ok)
    bad = sum(r["checks"]["emails_dropped"] + r["checks"]["phones_dropped"] for r in ok)
    print(f"  evidence quote found in the source text: {quote}/{n} ({100 * quote / n:.0f}%)")
    print(f"  site judged to be the sponsor's own: {site}/{n}")
    print(f"  sponsors with a contact: {with_contact}/{n}; with an email: {with_email}; with a donor-services person: {donor}")
    print(f"  dropped by the checks: {dropped} contacts, {bad} emails or phones")
    spent = sum(r.get("cost", 0) for r in rows)
    tin = sum(r["usage"]["input_tokens"] for r in rows if "usage" in r)
    tout = sum(r["usage"]["output_tokens"] for r in rows if "usage" in r)
    print(f"  tokens: {tin:,} in, {tout:,} out | cost ${spent:.2f}, ${100 * spent / max(1, len(rows)):.2f} per 100 sponsors")
