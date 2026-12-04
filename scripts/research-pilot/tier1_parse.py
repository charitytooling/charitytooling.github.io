#!/usr/bin/env python3
"""Tier 1, step 2: read each downloaded Form 990 XML and write one record per
sponsor with the fields a rep looks up by hand. No AI, no network.

usage: python3 -I tier1_parse.py <xml_dir> <filing_index.json> <out.json>

Each record keeps its source (the filing's object ID and URL) so a suggestion
can always be traced back to the public filing it came from.
"""
import json, os, re, sys
import xml.etree.ElementTree as ET
from collections import Counter

GT_URL = "https://gt990datalake-rawdata.s3.amazonaws.com/EfileData/XmlFiles/{oid}_public.xml"
PP_URL = "https://projects.propublica.org/nonprofits/organizations/{ein}"

DONOR_ROLE = re.compile(r"DEVELOP|PHILANTH|DONOR|ADVANCE|GIFT|GIVING|STEWARD", re.I)
CHIEF_ROLE = re.compile(r"\bCEO\b|CHIEF EXEC|PRESIDENT|EXECUTIVE DIR|EXEC\.? DIR", re.I)
FINANCE_ROLE = re.compile(r"\bCFO\b|FINANC|TREASURER|CONTROLLER", re.I)
BOARD_ONLY = re.compile(r"^(DIRECTOR|TRUSTEE|BOARD MEMBER|MEMBER|CHAIR(MAN|PERSON|WOMAN)?|VICE.?CHAIR.*)$", re.I)
NOT_A_SITE = {"", "N/A", "NA", "NONE", "0", "N", "NO", "WWW", "HTTP://", "HTTPS://"}


def ln(tag):
    return tag.rsplit("}", 1)[-1]


def child(el, name):
    if el is None:
        return None
    for c in el:
        if ln(c.tag) == name:
            return c
    return None


def text(el, *path):
    for name in path:
        el = child(el, name)
    if el is not None and el.text and el.text.strip():
        return el.text.strip()
    return None


def num(s):
    try:
        return int(float(s))
    except (TypeError, ValueError):
        return None


def clean_site(raw):
    """Return (url, domain) or (None, None) when the filing gives no usable site."""
    if not raw:
        return None, None
    s = raw.strip().strip(".,;").replace(" ", "")
    if s.upper() in NOT_A_SITE or "." not in s or "@" in s:
        return None, None
    host = re.sub(r"^https?://", "", s, flags=re.I).split("/")[0].lower()
    domain = re.sub(r"^www\.", "", host)
    if not re.match(r"^[a-z0-9.-]+\.[a-z]{2,}$", domain):
        return None, None
    return "https://" + host, domain


def business_name(el):
    if el is None:
        return None
    parts = [text(el, "BusinessNameLine1Txt"), text(el, "BusinessNameLine2Txt")]
    return " ".join(p for p in parts if p) or None


def rank_people(people):
    """Order Part VII rows by how useful they are as a first contact."""
    def score(p):
        t = p.get("title") or ""
        hours = p.get("hours") or 0
        s = 0
        if DONOR_ROLE.search(t):
            s += 100
        elif CHIEF_ROLE.search(t):
            s += 60
        elif FINANCE_ROLE.search(t):
            s += 30
        if BOARD_ONLY.match(t.strip()):
            s -= 50
        if hours >= 20:
            s += 20
        return s
    ranked = sorted(people, key=score, reverse=True)
    return [dict(p, role=("donor" if DONOR_ROLE.search(p.get("title") or "") else
                          "chief" if CHIEF_ROLE.search(p.get("title") or "") else
                          "finance" if FINANCE_ROLE.search(p.get("title") or "") else "other"))
            for p in ranked[:3] if score(p) > 0]


def parse(path, ein, oid):
    root = ET.parse(path).getroot()
    header = child(root, "ReturnHeader")
    data = child(root, "ReturnData")
    filer = child(header, "Filer")
    addr = child(filer, "USAddress")
    form = None
    for name in ("IRS990", "IRS990EZ", "IRS990PF"):
        form = child(data, name)
        if form is not None:
            break

    # First value of each simple tag anywhere in the main form.
    first = {}
    people, programs = [], []
    if form is not None:
        for el in form.iter():
            t = ln(el.tag)
            if t == "Form990PartVIISectionAGrp":
                people.append({
                    "name": text(el, "PersonNm") or business_name(child(el, "BusinessName")),
                    "title": text(el, "TitleTxt"),
                    "hours": float(text(el, "AverageHoursPerWeekRt") or 0),
                    "comp": num(text(el, "ReportableCompFromOrgAmt")),
                    "officer": child(el, "OfficerInd") is not None,
                    "key_employee": child(el, "KeyEmployeeInd") is not None,
                })
            elif t in ("ProgSrvcAccomActy2Grp", "ProgSrvcAccomActy3Grp", "ProgSrvcAccomActyOtherGrp"):
                d = text(el, "Desc")
                if d:
                    programs.append(d[:600])
            elif el.text and el.text.strip() and t not in first:
                first[t] = el.text.strip()
    if first.get("Desc"):
        programs.insert(0, first["Desc"][:600])

    url, domain = clean_site(first.get("WebsiteAddressTxt"))
    filer_state = text(addr, "StateAbbreviationCd")

    daf = None
    sched_d = child(data, "IRS990ScheduleD")
    if sched_d is not None and text(sched_d, "DonorAdvisedFundsHeldCnt"):
        daf = {
            "funds": num(text(sched_d, "DonorAdvisedFundsHeldCnt")),
            "contributions": num(text(sched_d, "DonorAdvisedFundsContriAmt")),
            "grants": num(text(sched_d, "DonorAdvisedFundsGrantsAmt")),
            "value_eoy": num(text(sched_d, "DonorAdvisedFundsVlEOYAmt")),
        }

    grants = None
    sched_i = child(data, "IRS990ScheduleI")
    if sched_i is not None:
        n = total = in_n = in_amt = 0
        states = Counter()
        for rec in sched_i:
            if ln(rec.tag) != "RecipientTable":
                continue
            amt = (num(text(rec, "CashGrantAmt")) or 0) + (num(text(rec, "NonCashAssistanceAmt")) or 0)
            st = text(rec, "USAddress", "StateAbbreviationCd") or "FOREIGN"
            n += 1
            total += amt
            states[st] += amt
            if st == filer_state:
                in_n += 1
                in_amt += amt
        if n:
            grants = {
                "recipients": n,
                "total": total,
                "in_state_share_count": round(in_n / n, 3),
                "in_state_share_amount": round(in_amt / total, 3) if total else None,
                "states": len(states),
                "top_states": [[s, a] for s, a in states.most_common(5)],
            }

    return {
        "ein": ein,
        "object_id": oid,
        "source_url": GT_URL.format(oid=oid),
        "source_page": PP_URL.format(ein=ein),
        "return_type": text(header, "ReturnTypeCd"),
        "tax_period_end": text(header, "TaxPeriodEndDt"),
        "name": business_name(child(filer, "BusinessName")),
        "filing_phone": text(filer, "PhoneNum"),
        "address": {
            "line1": text(addr, "AddressLine1Txt"),
            "city": text(addr, "CityNm"),
            "state": filer_state,
            "zip": text(addr, "ZIPCd"),
        },
        "website_raw": first.get("WebsiteAddressTxt"),
        "website": url,
        "domain": domain,
        "principal_officer": first.get("PrincipalOfficerNm"),
        "signer": {"name": text(header, "BusinessOfficerGrp", "PersonNm"),
                   "title": text(header, "BusinessOfficerGrp", "PersonTitleTxt")},
        "mission": (first.get("ActivityOrMissionDesc") or first.get("MissionDesc") or "")[:1200] or None,
        "programs": programs[:3],
        "employees": num(first.get("TotalEmployeeCnt")),
        "revenue": num(first.get("CYTotalRevenueAmt")),
        "contributions": num(first.get("CYContributionsGrantsAmt")),
        "grants_paid": num(first.get("CYGrantsAndSimilarPaidAmt")),
        "assets_eoy": num(first.get("TotalAssetsEOYAmt")),
        "people_count": len(people),
        "contact_candidates": rank_people(people),
        "daf": daf,
        "grants": grants,
    }


def main():
    xml_dir, index, out = sys.argv[1:4]
    best = json.load(open(index))["best"]
    records, errors = {}, 0
    for ein, v in best.items():
        path = os.path.join(xml_dir, f"{ein}_{v[3]}.xml")
        if not os.path.exists(path):
            continue
        try:
            records[ein] = parse(path, ein, v[3])
        except ET.ParseError:
            errors += 1
    json.dump(records, open(out, "w"), indent=1)

    n = len(records)
    def rate(label, pred):
        k = sum(1 for r in records.values() if pred(r))
        print(f"  {label}: {k}/{n} ({100 * k / n:.0f}%)")
    print(f"sponsors on the public list: {len(best)} | filings parsed: {n} | unreadable: {errors}")
    rate("website", lambda r: r["website"])
    rate("filing phone", lambda r: r["filing_phone"])
    rate("mission text", lambda r: r["mission"])
    rate("any ranked contact candidate", lambda r: r["contact_candidates"])
    rate("donor-facing role named", lambda r: any(p["role"] == "donor" for p in r["contact_candidates"]))
    rate("chief executive named", lambda r: any(p["role"] == "chief" for p in r["contact_candidates"]))
    rate("DAF figures (Schedule D)", lambda r: r["daf"])
    rate("grant recipients (Schedule I)", lambda r: r["grants"])
    rate("tax period ending 2025 or later", lambda r: (r["tax_period_end"] or "") >= "2025")


if __name__ == "__main__":
    main()
