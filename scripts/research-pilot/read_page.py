#!/usr/bin/env python3
"""Print the visible text of one public web page (first 12,000 characters).
Same polite reader tier 2 uses: identifies itself, 20 second timeout, HTML only.

usage: python3 -I read_page.py <url>
"""
import os, sys

# -I drops the script's folder from the import path; add it back for our own module.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tier2_fetch_sites import read, MAX_CHARS  # noqa: E402

try:
    final, text, _ = read(sys.argv[1])
    print("URL:", final)
    print(text[:MAX_CHARS])
except Exception as e:
    print("COULD NOT READ:", type(e).__name__, str(e)[:120])
    sys.exit(1)
