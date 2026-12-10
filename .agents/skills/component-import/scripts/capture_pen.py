"""Capture a CodePen (or similar) pen's HTML/CSS/JS straight to disk.

Cheap path: no browser, no context cost. CodePen answers 403 to a bare
`urllib` request, but serves the page to a normal browser UA, and the pen
payload sits in `<textarea id="init-data">` as JSON (`__item`).

    python capture_pen.py https://codepen.io/user/pen/abc123 --name my-slug
    python capture_pen.py <url> --name x --out components_examples/x
    python capture_pen.py <url> --name x --force

Writes `<out>/capture.json` with {html, css, js, head, js_library,
css_pre_processor, js_pre_processor, title, url}. Prints sizes only, never the
source, so the capture costs nothing in context.

Exit codes:
    0 captured
    3 preprocessor is not `none` (ask for compiled output, do not translate)
    4 no pen payload found (fall back to the browser snippet, then to an export)
"""

from __future__ import annotations

import argparse
import html as htmlmod
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

TIMEOUT = 25
MAX_BYTES = 800_000
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Upgrade-Insecure-Requests": "1",
}

TEXTAREA = re.compile(r'<textarea[^>]*id="init-data"[^>]*>(.*?)</textarea>', re.S)
FIELDS = ("html", "css", "js", "head")


def extract_item(page: str) -> dict | None:
    match = TEXTAREA.search(page)
    if not match:
        return None
    try:
        data = json.loads(htmlmod.unescape(match.group(1)))
    except json.JSONDecodeError:
        return None
    item = data.get("__item")
    if isinstance(item, str):
        try:
            item = json.loads(item)
        except json.JSONDecodeError:
            return None
    return item if isinstance(item, dict) else None


def main() -> int:
    ap = argparse.ArgumentParser(description="Capture a pen's source to capture.json.")
    ap.add_argument("url")
    ap.add_argument("--name", required=True)
    ap.add_argument("--out")
    ap.add_argument("--force", action="store_true", help="overwrite an existing capture")
    args = ap.parse_args()

    out = Path(args.out or f"components_examples/{args.name}")
    target = out / "capture.json"
    if target.exists() and not args.force:
        print(f"capture already exists at {target}; pass --force to replace", file=sys.stderr)
        return 2

    request = urllib.request.Request(args.url, headers=HEADERS)
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
            page = response.read(MAX_BYTES).decode("utf-8", "replace")
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as error:
        print(f"fetch failed: {error}", file=sys.stderr)
        print("fall back to scripts/extract_pen.js in the browser, then to an export.", file=sys.stderr)
        return 4

    item = extract_item(page)
    if not item:
        print("no pen payload (textarea#init-data) in the page.", file=sys.stderr)
        print("fall back to scripts/extract_pen.js in the browser, then to an export.", file=sys.stderr)
        return 4

    css_pre = item.get("css_pre_processor") or "none"
    js_pre = item.get("js_pre_processor") or "none"
    if css_pre != "none" or js_pre != "none":
        print(f"STOP: preprocessors css={css_pre} js={js_pre}.", file=sys.stderr)
        print("Ask for compiled HTML/CSS/JS instead of translating.", file=sys.stderr)
        return 3

    capture = {field: item.get(field) or "" for field in FIELDS}
    capture.update(
        js_library=item.get("js_library") or "",
        css_pre_processor=css_pre,
        js_pre_processor=js_pre,
        title=item.get("title") or "",
        url=args.url,
    )
    out.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(capture, ensure_ascii=False), encoding="utf-8")
    sizes = ", ".join(f"{field}:{len(capture[field])}" for field in FIELDS)
    print(f"saved {target} ({sizes})")
    if capture["js_library"]:
        print(f"note: js_library={capture['js_library']} (use only if already in package.json)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
