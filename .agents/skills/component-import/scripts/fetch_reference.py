"""Condense an HTML/CSS reference (CodePen, blog, demo page) into a token-cheap summary.

Stdlib only. Never dumps raw source to stdout — writes budgeted artifacts instead.

Usage:
    python scripts/fetch_reference.py <url-or-local-path> --name <slug> [--out components_examples/<slug>]
    python scripts/fetch_reference.py <url> --name beam --slice css-vars
    python scripts/fetch_reference.py --help

Output in <out>/:
    summary.md   — short human/agent briefing (only file you read first)
    summary.json — stats, effect signals, tokens, slices metadata
    raw/         — truncated body.html / styles.css / notes.md (pull slices on demand)
"""

from __future__ import annotations

import argparse
import html as htmlmod
import json
import re
import sys
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

MAX_DOWNLOAD = 300_000
TIMEOUT = 20
UA = {"User-Agent": "Mozilla/5.0 (component-import skill; token-saver)"}

# (concept-id, regex, modern-web-guidance guide id)
SIGNALS = [
    ("scroll-entry-exit", r"ScrollTrigger|IntersectionObserver|view-timeline|animation-timeline|scroll-driven", "scroll-entry-exit-effects"),
    ("scroll-progress", r"scroll-progress|progress.*scroll|scaleX.*scroll|scrollY", "scroll-progress-indicator"),
    ("parallax", r"parallax|background-attachment\s*:\s*fixed|translate3d.*scroll", "parallax-scroll-effects"),
    ("scrollytelling", r"scrollytelling|pin.*scroll|scrub", "scrollytelling"),
    ("sticky-state", r"position\s*:\s*sticky|sticky", "state-aware-sticky-headers"),
    ("hover-spotlight", r":hover|mousemove|pointermove|radial-gradient.*var\(--(mx|my|x|y)", "motion"),
    ("tilt-3d", r"perspective|rotateX|rotateY|transform-style\s*:\s*preserve-3d", "motion"),
    ("physics-easing", r"cubic-bezier|spring|lerp|requestAnimationFrame", "physics-based-easing"),
    ("entry-exit", r"@starting-style|enter.*exit|view-transition|::view-transition", "animate-element-entry-exit"),
    ("webgl-shader", r"WebGL|GLSL|fragmentShader|vertexShader|uniform\s+\w+|three(\.js|min)?", "apply-webgl-shaders"),
    ("canvas-2d", r"<canvas|getContext\(\s*['\"]2d|particles?|confetti", "large-scene-rendering"),
    ("keyframes", r"@keyframes", "motion"),
    ("transitions", r"transition\s*:", "motion"),
    ("blend-glow", r"mix-blend-mode|backdrop-filter|filter\s*:\s*blur|box-shadow.*glow", "visual-effects"),
    ("anchor-position", r"anchor-name|position-anchor|position-area", "anchor-positioning-tab-underline"),
    ("container-queries", r"@container|container-type", "size-aware-styling"),
    ("fluid-type", r"clamp\(|min\(|max\(.*vw", "fluid-scaling"),
    ("dark-mode", r"prefers-color-scheme|\.dark|data-theme", "dark-mode"),
    ("reduced-motion", r"prefers-reduced-motion", "motion"),
    ("cursor-only", r"cursor\s*:|mousemove(?!.*(keyboard|focus|touch))", "natural-interactions"),
    ("external-font", r"fonts\.googleapis|@font-face", "typography"),
    ("fixed-px", r":\s*\d{2,}px", "responsive-design"),
]

TOKEN_RES = {
    "colors": re.compile(r"#(?:[0-9a-fA-F]{3,8})\b|hsla?\([^)]*\)|oklch\([^)]*\)|rgba?\([^)]*\)"),
    "vars": re.compile(r"--[\w-]+\s*:\s*([^;]+);"),
    "radii": re.compile(r"border-radius\s*:\s*([^;]+);"),
    "fonts": re.compile(r"font-family\s*:\s*([^;]+);"),
    "durations": re.compile(r"(?:transition|animation)[^;{]*?(\d+(?:\.\d+)?m?s)"),
}


class StructParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tag_counts: dict[str, int] = {}
        self.classes: dict[str, int] = {}
        self.ids: list[str] = []
        self.inline_handlers = 0
        self.styles: list[str] = []
        self.linked_css: list[str] = []
        self.script_srcs: list[str] = []
        self._in_style = False
        self._buf: list[str] = []
        self.text_len = 0

    def handle_starttag(self, tag, attrs):
        self.tag_counts[tag] = self.tag_counts.get(tag, 0) + 1
        d = dict(attrs)
        for c in d.get("class", "").split():
            self.classes[c] = self.classes.get(c, 0) + 1
        if "id" in d and len(self.ids) < 50:
            self.ids.append(d["id"])
        self.inline_handlers += sum(1 for k in d if k.startswith("on"))
        if tag == "style":
            self._in_style = True
            self._buf = []
        if tag == "link" and "stylesheet" in d.get("rel", ""):
            self.linked_css.append(d.get("href", ""))
        if tag == "script" and d.get("src"):
            self.script_srcs.append(d["src"])

    def handle_endtag(self, tag):
        if tag == "style" and self._in_style:
            self._in_style = False
            self.styles.append("".join(self._buf))

    def handle_data(self, data):
        if self._in_style:
            self._buf.append(data)
        else:
            self.text_len += len(data.strip())


def fetch(url: str) -> tuple[str, str]:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:  # noqa: S310
        raw = r.read(MAX_DOWNLOAD)
        ctype = r.headers.get("Content-Type", "")
    text = raw.decode("utf-8", errors="replace")
    final = r.url if hasattr(r, "url") else url
    return text, f"{ctype} <- {final}"


def extract_codepen_embedded(page: str) -> dict | None:
    """CodePen serves an app shell; props are embedded as JSON. Grab them if present."""
    for pat in (r'"html"\s*:\s*"(.*?)"\s*,\s*"css"', r"window\.__pen\s*=\s*(\{.*?\});", r"__NEXT_DATA__[^>]*>(.*?)</script>"):
        m = re.search(pat, page, re.S)
        if not m:
            continue
        try:
            # Only the NEXT_DATA blob is full JSON; others are hints, not parsed.
            if "NEXT_DATA" in pat:
                data = json.loads(htmlmod.unescape(m.group(1)))
                s = json.dumps(data)
                if "html" in s and "css" in s:
                    return {"hint": "NEXT_DATA blob saved; extract html/css/js fields", "size": len(s)}
        except (json.JSONDecodeError, ValueError):
            continue
    return None


def top(counter: dict[str, int], n: int = 20) -> dict[str, int]:
    return dict(sorted(counter.items(), key=lambda kv: -kv[1])[:n])


def main() -> int:
    ap = argparse.ArgumentParser(description="Condense an HTML/CSS reference into budgeted artifacts.")
    ap.add_argument("source", help="URL (codepen, blog, demo) or local .html path")
    ap.add_argument("--name", required=True, help="slug: components_examples/<name>/")
    ap.add_argument("--out", default="", help="output dir (default components_examples/<name>)")
    ap.add_argument("--slice", choices=["summary", "css-vars", "selectors", "body"], default="summary")
    ap.add_argument("--extra-css", default="", help="local .css path appended (split html+css refs)")
    ap.add_argument("--budget-chars", type=int, default=6000)
    args = ap.parse_args()

    out = Path(args.out or f"components_examples/{args.name}")
    raw_dir = out / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    src = args.source
    if Path(src).exists():
        page = Path(src).read_text(encoding="utf-8", errors="replace")
        origin = f"local file {src}"
    else:
        if not src.startswith(("http://", "https://")):
            print(f"error: not a URL nor a local file: {src}", file=sys.stderr)
            return 2
        # CodePen /pen/ pages need the full pen URL; oEmbed has no code. Fetch page as-is.
        page, origin = fetch(src)
        if "codepen.io" in src:
            emb = extract_codepen_embedded(page)
            (raw_dir / "codepen-note.json").write_text(
                json.dumps({"origin": origin, "embedded": emb,
                            "tip": "If styles/body look empty, open the pen, Copy HTML/CSS via UI into raw/."},
                           indent=1), encoding="utf-8")

    parser = StructParser()
    parser.feed(page)
    css_all = "\n".join(parser.styles)
    if args.extra_css:
        css_all += "\n" + Path(args.extra_css).read_text(encoding="utf-8", errors="replace")[:80_000]
    soup_text = f"{page}\n{css_all}"

    signals = [{"concept": cid, "guide": gid}
               for cid, rx, gid in SIGNALS if re.search(rx, soup_text, re.I)]
    tokens = {k: sorted(set(rx.findall(css_all)))[:30] for k, rx in TOKEN_RES.items()}
    selectors = sorted(set(re.findall(r"([.#][\w-]+)\s*[{,>:\s]", css_all)))[:60]

    n_elements = sum(parser.tag_counts.values())
    summary = {
        "name": args.name, "origin": origin[:200],
        "elements": n_elements, "tags": top(parser.tag_counts, 15),
        "top_classes": top(parser.classes), "ids": parser.ids[:20],
        "inline_handlers": parser.inline_handlers, "text_chars": parser.text_len,
        "style_blocks": len(parser.styles), "css_chars": len(css_all),
        "linked_css": parser.linked_css[:10], "scripts": parser.script_srcs[:10],
        "concepts": signals, "concept_count": len(signals),
        "tokens": tokens, "selectors_sample": selectors[:30],
    }
    (out / "summary.json").write_text(json.dumps(summary, indent=1)[: args.budget_chars * 4], encoding="utf-8")

    # Truncated raws for on-demand slices (never auto-read in full).
    body = re.sub(r"<script[\s\S]*?</script>", "", page, flags=re.I)
    body = re.sub(r"<style[\s\S]*?</style>", "", body, flags=re.I)
    (raw_dir / "body.html").write_text(body[:40_000], encoding="utf-8")
    (raw_dir / "styles.css").write_text(css_all[:80_000] or "/* no <style> blocks found; see linked_css in summary.json */",
                                        encoding="utf-8")

    concepts = ", ".join(f"{s['concept']}=>{s['guide']}" for s in signals) or "none detected"
    md = (
        f"# {args.name} - reference briefing\n\n"
        f"- origin: {origin[:160]}\n"
        f"- structure: {n_elements} elements, {len(parser.tag_counts)} tag kinds, "
        f"{len(parser.classes)} classes, {parser.inline_handlers} inline handlers\n"
        f"- css: {len(parser.styles)} <style> blocks ({len(css_all)} chars), "
        f"{len(parser.linked_css)} linked sheets, {len(parser.script_srcs)} scripts\n"
        f"- **concepts ({len(signals)}):** {concepts}\n"
        f"- tokens kept: {sum(len(v) for v in tokens.values())} values "
        f"(colors/vars/radii/fonts/durations, capped at 30 each)\n"
        f"- next: read ONLY the slice you need: "
        f"`summary.json` (~stats), `raw/styles.css` (first 200 lines), "
        f"`raw/body.html` (structure only). Do not paste raws into chat.\n"
    )
    (out / "summary.md").write_text(md, encoding="utf-8")

    if args.slice == "summary":
        print(md)
        print(f"artifacts: {out}/summary.md {out}/summary.json raw/")
    elif args.slice == "css-vars":
        print(json.dumps(tokens, indent=1)[: args.budget_chars])
    elif args.slice == "selectors":
        print(json.dumps(selectors[:30], indent=1)[: args.budget_chars])
    elif args.slice == "body":
        print(body[: args.budget_chars])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
