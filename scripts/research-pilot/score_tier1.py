#!/usr/bin/env python3
"""Score tier 1 output against what reps already did. Prints counts only.

usage: python3 -I score_tier1.py <tier1.json> <reviewed.tsv>

reviewed.tsv has one reviewed sponsor per line, tab separated:
  ein, decision (A = archived, K = kept), tag (C/N/S/X), website the rep typed
It is read from the app's database and must stay out of the repo.
"""
import json, re, sys
from collections import Counter


def domain(url):
    if not url:
        return None
    host = re.sub(r"^https?://", "", url.strip(), flags=re.I).split("/")[0].split("?")[0].lower()
    return re.sub(r"^www\.", "", host) or None


def base(d):
    """Last two labels, so foundation.dts.edu and dts.edu count as the same site."""
    return ".".join(d.split(".")[-2:]) if d else None


def auc(pos, neg):
    """Chance that a random kept sponsor scores above a random archived one."""
    if not pos or not neg:
        return None
    wins = sum((p > n) + 0.5 * (p == n) for p in pos for n in neg)
    return wins / (len(pos) * len(neg))


def main():
    tier1 = json.load(open(sys.argv[1]))
    rows = [l.rstrip("\n").split("\t") for l in open(sys.argv[2]) if l.strip()]
    print(f"reviewed sponsors: {len(rows)} | with a parsed filing: {sum(1 for r in rows if r[0] in tier1)}")

    # 1. Website: the filing's site against the one the rep typed.
    c = Counter()
    for ein, _, _, site in rows:
        if not site:
            continue
        rep = domain(site)
        got = (tier1.get(ein) or {}).get("domain")
        if ein not in tier1:
            c["no filing"] += 1
        elif not got:
            c["filing has no website"] += 1
        elif got == rep or base(got) == base(rep):
            c["same site"] += 1
        else:
            c["different site"] += 1
    total = sum(c.values())
    print(f"\nwebsite check on {total} sponsors where a rep typed a site:")
    for k in ("same site", "different site", "filing has no website", "no filing"):
        print(f"  {k}: {c[k]} ({100 * c[k] / total:.0f}%)")
    both = c["same site"] + c["different site"]
    print(f"  agreement where the filing gives a site: {c['same site']}/{both} ({100 * c['same site'] / both:.0f}%)")

    # 2. Fit: does where the grants go separate kept from archived?
    kept, arch = [], []
    by_tag = {}
    for ein, dec, tag, _ in rows:
        g = (tier1.get(ein) or {}).get("grants")
        if not g or g.get("in_state_share_amount") is None:
            continue
        out_share = 1 - g["in_state_share_amount"]
        (kept if dec == "K" else arch).append(out_share)
        by_tag.setdefault(tag, {"K": [], "A": []})[dec].append(out_share)
    print(f"\nfit check: share of grant dollars leaving the sponsor's own state")
    print(f"  sponsors with a grant list: {len(kept)} kept, {len(arch)} archived")
    med = lambda xs: sorted(xs)[len(xs) // 2] if xs else float("nan")
    print(f"  median out-of-state share: kept {med(kept):.2f}, archived {med(arch):.2f}")
    print(f"  ranking power (0.5 = chance, 1.0 = perfect): {auc(kept, arch):.2f}")
    for tag, d in sorted(by_tag.items()):
        a = auc(d["K"], d["A"])
        print(f"    tag {tag}: {len(d['K'])} kept, {len(d['A'])} archived, ranking power {a:.2f}" if a is not None
              else f"    tag {tag}: {len(d['K'])} kept, {len(d['A'])} archived")
    print("  if every sponsor sending at least X of its grant dollars out of state is suggested 'keep':")
    for x in (0.1, 0.25, 0.5):
        k = sum(1 for v in kept if v >= x)
        a = sum(1 for v in arch if v < x)
        print(f"    X={x:.2f}: finds {k}/{len(kept)} kept ({100 * k / len(kept):.0f}%), "
              f"agrees on {a}/{len(arch)} archived ({100 * a / len(arch):.0f}%)")


if __name__ == "__main__":
    main()
