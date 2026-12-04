#!/usr/bin/env python3
"""Pick the pilot sample: every sponsor reps kept, plus 100 they archived,
drawn in proportion to tag. The draw is seeded so a re-run picks the same set.

usage: python3 -I pilot_sample.py <reviewed.tsv> <sample.tsv>
"""
import random, sys

rows = [l.rstrip("\n").split("\t") for l in open(sys.argv[1]) if l.strip()]
kept = [r for r in rows if r[1] == "K"]
arch = [r for r in rows if r[1] == "A"]
rng = random.Random(20261204)
picked = []
for tag in sorted({r[2] for r in arch}):
    pool = [r for r in arch if r[2] == tag]
    k = round(100 * len(pool) / len(arch))
    picked += rng.sample(pool, min(k, len(pool)))
sample = kept + picked
with open(sys.argv[2], "w") as f:
    for r in sample:
        f.write("\t".join(r[:3]) + "\n")
print(f"kept {len(kept)} + archived {len(picked)} = {len(sample)}")
