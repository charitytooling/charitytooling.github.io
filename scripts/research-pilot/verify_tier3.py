#!/usr/bin/env python3
"""Tier 3, step 3: check every contact a web-search agent returned against the
page it cites, then print counts.

For each contact, our own reader fetches the cited page and looks for the
person's name, email and phone number in its text. A detail that is not on the
page is blanked; a person whose name is not on the page is marked unverified.
Pages our reader cannot open are counted separately, not treated as wrong.

usage: python3 -I verify_tier3.py <answers_dir> <out.jsonl>
"""
import json, os, re, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tier2_fetch_sites import read  # noqa: E402

_cache = {}


def page(url):
    if url not in _cache:
        try:
            time.sleep(0.5)
            # Read the whole page, not the 12,000 character cut the agents saw.
            _cache[url] = read(url)[1].lower()
        except Exception:
            _cache[url] = None
    return _cache[url]


def digits(s):
    return re.sub(r"\D", "", s or "")


def main():
    src, out = sys.argv[1], sys.argv[2]
    c = {k: 0 for k in ("sponsors", "with_contact", "contacts", "page_unreadable", "name_on_page", "name_missing",
                        "emails", "email_on_page", "phones", "phone_on_page", "direct_phones", "backgrounds",
                        "first_is_donor_or_grants", "found_something_new", "site_found_by_search")}
    rows = []
    for f in sorted(os.listdir(src)):
        if not f.endswith(".json"):
            continue
        try:
            a = json.load(open(os.path.join(src, f)))
        except ValueError:
            continue
        c["sponsors"] += 1
        contacts = a.get("contacts") or []
        c["with_contact"] += bool(contacts)
        if contacts and contacts[0].get("role") in ("donor_services", "grants"):
            c["first_is_donor_or_grants"] += 1
        if (a.get("new_beyond_brief") or "nothing").strip().lower().rstrip(".") != "nothing":
            c["found_something_new"] += 1
        if a.get("website") and a.get("website_source", "").startswith("http"):
            c["site_found_by_search"] += 1
        for p in contacts:
            c["contacts"] += 1
            text = page(p.get("source_url") or "")
            p["verified"] = None
            if text is None:
                c["page_unreadable"] += 1
            else:
                last = (p.get("name") or "").split()[-1].lower() if p.get("name") else ""
                p["verified"] = bool(last) and last in text
                c["name_on_page" if p["verified"] else "name_missing"] += 1
            if p.get("email"):
                c["emails"] += 1
                if text is not None:
                    if p["email"].lower() in text:
                        c["email_on_page"] += 1
                    else:
                        p["email_unverified"] = True
            if p.get("phone"):
                c["phones"] += 1
                c["direct_phones"] += bool(p.get("phone_is_direct"))
                if text is not None:
                    if digits(p["phone"])[-10:] in digits(text):
                        c["phone_on_page"] += 1
                    else:
                        p["phone_unverified"] = True
            c["backgrounds"] += bool(p.get("background"))
        rows.append(a)
    with open(out, "w") as fh:
        fh.writelines(json.dumps(r) + "\n" for r in rows)
    for k, v in c.items():
        print(f"{k}: {v}")


if __name__ == "__main__":
    main()
