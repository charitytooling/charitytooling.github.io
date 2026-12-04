#!/usr/bin/env python3
"""Tier 1 fallback: pull filings the data lake does not have straight from the
IRS monthly zip files, without downloading the whole zip.

The IRS server accepts byte-range requests, so this reads each zip's table of
contents, then fetches only the members it needs.

usage: python3 -I fetch_from_irs.py <filing_index.json> <xml_out_dir>
"""
import io, json, os, struct, subprocess, sys, tempfile, urllib.request, zipfile, zlib

UA = "nonprofit-research-prototype/0.1"
URL = "https://apps.irs.gov/pub/epostcard/990/xml/{year}/{batch}.zip"


def http_range(url, start, end):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Range": f"bytes={start}-{end}"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read()


def size_of(url):
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return int(r.headers["Content-Length"])


class Tail(io.RawIOBase):
    """Just enough of a file object for zipfile to read the table of contents:
    the last `keep` bytes of the remote file, addressed by absolute offset."""

    def __init__(self, url, total, keep):
        self.total, self.base, self.pos = total, max(0, total - keep), 0
        self.buf = http_range(url, self.base, total - 1)

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.total + off
        return self.pos

    def read(self, n=-1):
        if self.pos < self.base:
            raise IOError("table of contents larger than the tail that was fetched")
        i = self.pos - self.base
        data = self.buf[i:] if n < 0 else self.buf[i:i + n]
        self.pos += len(data)
        return data


def member(url, zi):
    start = zi.header_offset
    raw = http_range(url, start, start + 30 + 1024 + zi.compress_size)
    name_len, extra_len = struct.unpack("<HH", raw[26:30])
    head = 30 + name_len + extra_len
    body = raw[head:head + zi.compress_size]
    if zi.compress_type == zipfile.ZIP_STORED:
        return body
    if zi.compress_type == zipfile.ZIP_DEFLATED:
        return zlib.decompressobj(-15).decompress(body)
    # Some IRS batches use Deflate64, which Python cannot unpack. Wrap the one
    # member in a tiny zip of its own and let the system `unzip` read it.
    name = raw[30:30 + name_len]
    flags, method, mtime, mdate = struct.unpack("<HHHH", raw[6:14])
    local = raw[:26] + struct.pack("<HH", name_len, 0) + name + body
    local = local[:14] + struct.pack("<III", zi.CRC, zi.compress_size, zi.file_size) + local[26:]
    local = local[:6] + struct.pack("<H", flags & ~0x08) + local[8:]
    central = struct.pack("<4sHHHHHHIIIHHHHHII", b"PK\x01\x02", 20, 21, flags & ~0x08, method, mtime, mdate,
                          zi.CRC, zi.compress_size, zi.file_size, name_len, 0, 0, 0, 0, 0, 0) + name
    eocd = struct.pack("<4sHHHHIIH", b"PK\x05\x06", 0, 0, 1, 1, len(central), len(local), 0)
    with tempfile.NamedTemporaryFile(suffix=".zip") as tmp:
        tmp.write(local + central + eocd)
        tmp.flush()
        return subprocess.run(["unzip", "-p", tmp.name], check=True, capture_output=True).stdout


def main():
    index, out = sys.argv[1], sys.argv[2]
    best = json.load(open(index))["best"]
    have = {f.split("_")[0] for f in os.listdir(out) if f.endswith(".xml")}
    todo = {}
    for ein, v in best.items():
        if ein not in have:
            todo.setdefault(v[5], {})[v[3]] = ein
    got = 0
    for batch, wanted in sorted(todo.items()):
        # The index sometimes names part A when the file sits in part B or C
        # of the same month, so try the sibling parts until everything is found.
        hits = 0
        for letter in "ABCD":
            if not wanted:
                break
            part = batch[:-1] + letter
            url = URL.format(year=part[:4], batch=part)
            try:
                zf = zipfile.ZipFile(Tail(url, size_of(url), 14_000_000))
            except Exception as e:
                if letter == batch[-1].upper():
                    print("skip", part, type(e).__name__, str(e)[:80], flush=True)
                continue
            for zi in zf.infolist():
                oid = zi.filename.rsplit("/", 1)[-1].split("_")[0]
                if oid in wanted:
                    try:
                        data = member(url, zi)
                        with open(os.path.join(out, f"{wanted[oid]}_{oid}.xml"), "wb") as f:
                            f.write(data)
                        hits += 1
                        del wanted[oid]
                    except Exception as e:
                        print("miss", wanted[oid], type(e).__name__, flush=True)
        got += hits
        print(batch, f"fetched {hits}, still missing {len(wanted)}", flush=True)
    print("done", got)


if __name__ == "__main__":
    main()
