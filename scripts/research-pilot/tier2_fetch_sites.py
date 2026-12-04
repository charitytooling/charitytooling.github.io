#!/usr/bin/env python3
"""Tier 2, step 1: fetch each sponsor's own public site and keep the page text.

For every sponsor in the sample, start from the website its own Form 990
states (tier 1), fetch the home page, then up to five more pages whose link
looks like about / staff / contact / grants / donor-advised funds.

Polite by design: honours robots.txt, one request a second per site, at most
six pages a site, and identifies itself. Sends nothing but page requests.

usage: python3 -I tier2_fetch_sites.py <tier1.json> <sample.tsv> <pages_dir> [workers]
"""
import json, os, re, sys, time, urllib.parse, urllib.request, urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser

UA = "nonprofit-research-prototype/0.1"
MAX_PAGES = 6
MAX_BYTES = 1_500_000
MAX_CHARS = 12_000
WANT = [
    (re.compile(r"donor.?advised|\bdaf\b|giving.?fund|open.?a.?fund|start.?a.?fund", re.I), 5),
    (re.compile(r"staff|team|our.?people|leadership|who.?we.?are", re.I), 4),
    (re.compile(r"contact", re.I), 4),
    (re.compile(r"grant|apply|nonprofit|funding", re.I), 3),
    (re.compile(r"about|mission|what.?we.?do", re.I), 2),
    (re.compile(r"donor|give|giving|fund", re.I), 1),
]
SKIP = re.compile(r"\.(pdf|jpg|jpeg|png|gif|zip|docx?|xlsx?|mp4|ics)(\?|$)|mailto:|tel:|javascript:|/wp-json|/feed|login|cart|calendar|event|news|blog|press", re.I)


class Page(HTMLParser):
    """Collect visible text, links and the mailto/tel values on a page."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.text, self.links, self.extra = [], [], []
        self.skip = 0
        self.href = None
        self.label = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "svg", "template"):
            self.skip += 1
        if tag == "a":
            href = dict(attrs).get("href") or ""
            if href.lower().startswith(("mailto:", "tel:")):
                self.extra.append(href.split(":", 1)[1].split("?")[0])
            self.href, self.label = href, []
        if tag in ("p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "section", "td"):
            self.text.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg", "template") and self.skip:
            self.skip -= 1
        if tag == "a" and self.href is not None:
            self.links.append((self.href, " ".join(self.label).strip()))
            self.href = None

    def handle_data(self, data):
        if self.skip:
            return
        self.text.append(data)
        if self.href is not None:
            self.label.append(data.strip())


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,*/*;q=0.5"})
    with urllib.request.urlopen(req, timeout=20) as r:
        ctype = r.headers.get("Content-Type", "")
        if "html" not in ctype and "text" not in ctype:
            raise ValueError("not html: " + ctype)
        raw = r.read(MAX_BYTES)
        charset = r.headers.get_content_charset() or "utf-8"
        return r.geturl(), raw.decode(charset, errors="replace")


PHONE = re.compile(r"(?<![\d.])(?:\+?1[\s.-]?)?\(?([2-9]\d{2})\)?[\s.-]{0,2}([2-9]\d{2})[\s.-]?(\d{4})(?!\d)")
LINKED = "Linked addresses and numbers: "


def find_phones(text):
    """US phone numbers on a page, as 10 digits, in order of appearance.

    Returns {"linked": numbers the page marks up as click-to-call,
             "printed": numbers printed in the text}. Fax numbers are left out.
    """
    body, _, tail = text.partition("\n" + LINKED)
    linked = []
    for part in tail.split(", "):
        d = re.sub(r"\D", "", part)
        if "@" not in part and len(d) in (10, 11):
            linked.append(d[-10:])
    printed = []
    for m in PHONE.finditer(body):
        before = body[max(0, m.start() - 14):m.start()].lower()
        if "fax" in before or re.search(r"\bf[:.]\s*$", before):
            continue
        printed.append("".join(m.groups()))
    keep = lambda xs: list(dict.fromkeys(xs))
    return {"linked": keep(linked), "printed": keep(printed)}


def front_door(pages):
    """Pick the site's main phone: the number a visitor is shown most often.

    A main line sits in the header or footer of every page and on the contact
    page; a staff member's direct line appears once. Returns None when the
    site prints no phone number.
    """
    score, where = {}, {}
    for i, pg in enumerate(pages):
        ph = pg.get("phones") or find_phones(pg["text"])
        contact = "contact" in pg["url"].lower()
        for n in set(ph["linked"]) | set(ph["printed"]):
            pts = 1 + (3 if n in ph["linked"] else 0) + (3 if contact else 0) + (2 if i == 0 else 0)
            score[n] = score.get(n, 0) + pts
            if n not in where or contact:
                where[n] = pg["url"]
    if not score:
        return None
    ranked = sorted(score, key=score.get, reverse=True)
    best = ranked[0]
    return {"phone": best, "source_url": where[best],
            "pages_showing_it": sum(1 for pg in pages if best in "".join(
                (pg.get("phones") or find_phones(pg["text"]))["linked"] + (pg.get("phones") or find_phones(pg["text"]))["printed"])),
            "other_numbers": ranked[1:4]}


def read(url):
    final, html = get(url)
    p = Page()
    p.feed(html)
    text = re.sub(r"[ \t\r\f\v]+", " ", "".join(p.text))
    text = re.sub(r"\n\s*\n+", "\n", text).strip()
    if p.extra:
        text += "\n" + LINKED + ", ".join(sorted(set(p.extra)))
    return final, text, p.links


def site(ein, start):
    out = {"ein": ein, "start": start, "pages": [], "error": None, "website_phone": None}
    try:
        home, text, links = read(start)
    except Exception as e:
        # Many small sites only answer on http or without www.
        try:
            home, text, links = read(start.replace("https://", "http://"))
        except Exception:
            out["error"] = type(e).__name__ + ": " + str(e)[:120]
            return out
    host = urllib.parse.urlparse(home).netloc.lower()
    robots = urllib.robotparser.RobotFileParser()
    try:
        robots.set_url(urllib.parse.urljoin(home, "/robots.txt"))
        robots.read()
    except Exception:
        robots = None
    # Phones are read from the whole page: the footer is often past the text cut.
    out["pages"].append({"url": home, "text": text[:MAX_CHARS], "phones": find_phones(text)})

    scored = {}
    for href, label in links:
        url = urllib.parse.urldefrag(urllib.parse.urljoin(home, href))[0]
        u = urllib.parse.urlparse(url)
        if u.scheme not in ("http", "https") or u.netloc.lower().replace("www.", "") != host.replace("www.", ""):
            continue
        if SKIP.search(url) or url.rstrip("/") == home.rstrip("/"):
            continue
        s = max((w for rx, w in WANT if rx.search(u.path) or rx.search(label)), default=0)
        if s:
            # Prefer short paths: /staff beats /news/2019/new-staff-member.
            scored[url] = max(scored.get(url, 0), s * 10 - u.path.count("/"))
    for url in sorted(scored, key=scored.get, reverse=True)[:MAX_PAGES - 1]:
        if robots is not None and not robots.can_fetch(UA, url):
            continue
        time.sleep(1)
        try:
            final, text, _ = read(url)
            if len(text) > 200:
                out["pages"].append({"url": final, "text": text[:MAX_CHARS], "phones": find_phones(text)})
        except Exception:
            continue
    out["website_phone"] = front_door(out["pages"])
    return out


def main():
    tier1 = json.load(open(sys.argv[1]))
    eins = [l.split("\t")[0] for l in open(sys.argv[2]) if l.strip()]
    pages_dir = sys.argv[3]
    workers = int(sys.argv[4]) if len(sys.argv) > 4 else 8
    os.makedirs(pages_dir, exist_ok=True)

    def work(ein):
        path = os.path.join(pages_dir, ein + ".json")
        if os.path.exists(path):
            return json.load(open(path))
        start = (tier1.get(ein) or {}).get("website")
        res = site(ein, start) if start else {"ein": ein, "start": None, "pages": [], "error": "no website in filing"}
        json.dump(res, open(path, "w"))
        return res

    with ThreadPoolExecutor(workers) as ex:
        results = list(ex.map(work, eins))
    n = len(results)
    ok = [r for r in results if r["pages"]]
    print(f"sponsors: {n} | site read: {len(ok)} | no website in filing: {sum(1 for r in results if not r['start'])} | "
          f"site did not answer: {sum(1 for r in results if r['start'] and not r['pages'])}")
    if ok:
        pages = sorted(len(r["pages"]) for r in ok)
        chars = sorted(sum(len(p["text"]) for p in r["pages"]) for r in ok)
        print(f"pages per site: median {pages[len(pages) // 2]} | text per site: median {chars[len(chars) // 2]:,} chars, "
              f"max {chars[-1]:,}")
        thin = sum(1 for c in chars if c < 1500)
        print(f"sites with under 1,500 chars of text (likely built in JavaScript): {thin}")
        # Two different doors: the phone on the public filing and the one on the website.
        digits = lambda v: re.sub(r"\D", "", v or "")[-10:]
        found = {r["ein"]: r["website_phone"]["phone"] for r in ok if r.get("website_phone")}
        same = sum(1 for e, n in found.items() if digits((tier1.get(e) or {}).get("filing_phone")) == n)
        elsewhere = sum(1 for r in ok if r.get("website_phone") and
                        digits((tier1.get(r["ein"]) or {}).get("filing_phone")) in r["website_phone"]["other_numbers"])
        print(f"website phone found: {len(found)} of {len(ok)} sites read | same as the filing phone: {same} | "
              f"different: {len(found) - same} (filing phone shown elsewhere on the site for {elsewhere} of those)")


if __name__ == "__main__":
    main()
