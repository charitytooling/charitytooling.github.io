#!/usr/bin/env python3
"""Tier 2 without an API key: split the prompts that still need an answer into
even slices, one slice per agent session.

Reads the <ein>.txt files tier2_judge.py --write-prompts made, leaves out any
EIN that already has an answer file, and deals the rest into N slices of about
the same total size, so no session gets all the long sites. Slice files hold
one EIN per line and are named slice_<start>.txt upward. They say which
sponsors are customers, so keep them in out/ with the rest.

usage: python3 -I make_slices.py <prompts_dir> <answers_dir> <slices_dir> <N> [first_number]
"""
import os, sys

prompts, answers, slices, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
first = int(sys.argv[5]) if len(sys.argv) > 5 else 1
todo = sorted(
    ((os.path.getsize(os.path.join(prompts, f)), f[:-4]) for f in os.listdir(prompts)
     if f.endswith(".txt") and not os.path.exists(os.path.join(answers, f[:-4] + ".json"))),
    reverse=True)
out = [[] for _ in range(n)]
for i, (_, ein) in enumerate(todo):
    # Deal back and forth, largest first, so the totals stay close.
    out[i % n if (i // n) % 2 == 0 else n - 1 - (i % n)].append(ein)
os.makedirs(slices, exist_ok=True)
size = dict((e, s) for s, e in todo)
for k, eins in enumerate(out):
    path = os.path.join(slices, f"slice_{first + k:02d}.txt")
    with open(path, "w") as f:
        f.write("\n".join(sorted(eins)) + "\n")
    print(f"{os.path.basename(path)}: {len(eins)} sponsors, {sum(size[e] for e in eins) // 1000:,} KB of prompts")
print(f"still to answer: {len(todo)}")
