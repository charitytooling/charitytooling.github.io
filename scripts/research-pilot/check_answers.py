#!/usr/bin/env python3
"""Tier 2 without an API key: check the answers an agent session wrote for one
slice of sponsors, before tier2_judge.py --collect reads them.

For each EIN in the slice it looks for <answers_dir>/<ein>.json, checks it
against the schema the prompt asks for, and applies the same tests --collect
does: the fit quote must be word for word in the prompt's material, and each
contact's name, email and phone must be there too. Prints counts and the EINs
that still need work; never prints page text or answers.

  MISSING  no answer file yet
  INVALID  not JSON, or does not match the schema
  QUOTE    the fit quote is not word for word in the material
  CONTACT  a name, email or phone is not in the material

usage: python3 -I check_answers.py <slice.txt> [prompts_dir] [answers_dir]
       (defaults: out/prompts and out/answers beside this script)
"""
import json, os, re, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
slice_path = sys.argv[1]
prompts = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OUT, "prompts")
answers = sys.argv[3] if len(sys.argv) > 3 else os.path.join(OUT, "answers")

LEVEL = {"high", "medium", "low"}
FIT = {"suggestion": {"keep", "archive", "unsure"},
       "geographic_scope": {"local", "regional", "statewide", "national", "international", "unclear"},
       "restriction": None, "note": None, "evidence_quote": None, "evidence_url": None, "confidence": LEVEL}
CONTACT = {"name": None, "title": None, "email": None, "phone": None, "source_url": None,
           "role": {"donor_services", "grants", "executive", "finance", "other"}, "confidence": LEVEL}


def obj(o, spec, where):
    if not isinstance(o, dict):
        return f"{where} is not an object"
    if set(o) != set(spec):
        return f"{where} keys differ: missing {sorted(set(spec) - set(o))}, extra {sorted(set(o) - set(spec))}"
    for k, allowed in spec.items():
        if not isinstance(o[k], str):
            return f"{where}.{k} is not a string"
        if allowed and o[k] not in allowed:
            return f"{where}.{k} is not one of {sorted(allowed)}"
    return None


def problem(a):
    if not isinstance(a, dict) or set(a) != {"site_matches_sponsor", "fit", "contacts"}:
        return "top-level keys must be exactly site_matches_sponsor, fit, contacts"
    if not isinstance(a["site_matches_sponsor"], bool):
        return "site_matches_sponsor is not true/false"
    e = obj(a["fit"], FIT, "fit")
    if e:
        return e
    if not isinstance(a["contacts"], list) or len(a["contacts"]) > 3:
        return "contacts must be a list of at most three"
    for i, c in enumerate(a["contacts"]):
        e = obj(c, CONTACT, f"contacts[{i}]")
        if e:
            return e
    return None


squash = lambda s: re.sub(r"\s+", " ", s or "").strip().lower()
digits = lambda s: re.sub(r"\D", "", s or "")

eins = [l.split()[0] for l in open(slice_path) if l.strip()]
missing, invalid, no_quote, dropped = [], [], [], []
ok = 0
for ein in eins:
    path = os.path.join(answers, ein + ".json")
    if not os.path.exists(path):
        missing.append(ein)
        continue
    try:
        a = json.load(open(path))
    except ValueError:
        invalid.append((ein, "not valid JSON"))
        continue
    e = problem(a)
    if e:
        invalid.append((ein, e))
        continue
    ok += 1
    hay = squash(open(os.path.join(prompts, ein + ".txt")).read().split("<form_990>", 1)[-1])
    hay = "<form_990>" + hay
    q = squash(a["fit"]["evidence_quote"])
    if not q or q not in hay:
        no_quote.append(ein)
    for c in a["contacts"]:
        bad = []
        if squash(c["name"]) not in hay:
            bad.append("name")
        if c["email"] and c["email"].lower() not in hay:
            bad.append("email")
        if c["phone"] and digits(c["phone"])[-10:] not in digits(hay):
            bad.append("phone")
        if bad:
            dropped.append((ein, "/".join(bad)))

print(f"slice: {len(eins)} sponsors | valid answers: {ok} | missing: {len(missing)} | invalid: {len(invalid)}")
print(f"fit quote not word for word in the material: {len(no_quote)} | contact details not in the material: {len(dropped)}")
for ein in missing[:200]:
    print("MISSING", ein)
for ein, why in invalid:
    print("INVALID", ein, "-", why)
for ein in no_quote:
    print("QUOTE", ein)
for ein, what in dropped:
    print("CONTACT", ein, what)
