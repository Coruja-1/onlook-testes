"""Analyze a captured HTML/CSS/JS reference. No network code.

Input (pick one):
    --capture pen.json         capture JSON: {html, css, js, head?, js_library?,
                               css_pre_processor?, js_pre_processor?} or a CodePen
                               `textarea#init-data` dump (with `__item`).
    --html a.html [--css b.css] [--js c.js]
    --src <folder>             uses index.html / styles.css / scripts.js if present

Output in --out (default components_examples/<name>):
    summary.md    briefing, capped at 1200 chars (the only file to read first)
    summary.json  stats, behaviour, concepts, tokens
    source/       truncated html / css / js for on-demand slices

Slices (never paste raw source into chat):
    --slice summary|behavior|css-vars|selectors|body|js --budget N
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SUMMARY_CAP = 1200
DEFAULT_BUDGET = 2000
MAX_SOURCE = 80_000

# (concept-id, family, regex, modern-web-guidance guide id or "none")
SIGNALS = [
    ("scroll-driven", "scroll", r"ScrollTrigger|IntersectionObserver|view-timeline|animation-timeline", "scroll-entry-exit-effects"),
    ("scroll-progress", "scroll", r"scroll-progress|progress.*scroll|scaleX.*scroll", "scroll-progress-indicator"),
    ("parallax", "scroll", r"parallax|background-attachment\s*:\s*fixed|translate3d.*scroll", "parallax-scroll-effects"),
    ("scrollytelling", "scroll", r"scrollytelling|pin.*scroll|scrub", "scrollytelling"),
    ("sticky-state", "scroll", r"position\s*:\s*sticky", "state-aware-sticky-headers"),
    ("hover-spotlight", "pointer", r"radial-gradient.*var\(--(mx|my|x|y)|--(mx|my|mouse-x|mouse-y)", "motion"),
    ("tilt-3d", "pointer", r"perspective|rotateX|rotateY|preserve-3d", "motion"),
    ("pointer-inertia", "pointer", r"pointermove|mousemove|velocity|friction|lerp", "physics-based-easing"),
    ("spring-easing", "motion", r"cubic-bezier|spring|stiffness|damping", "physics-based-easing"),
    ("entry-exit", "motion", r"@starting-style|view-transition|::view-transition", "animate-element-entry-exit"),
    ("keyframes", "motion", r"@keyframes", "motion"),
    ("transitions", "motion", r"transition\s*:", "motion"),
    ("webgl-shader", "shader", r"WebGL|GLSL|fragmentShader|vertexShader|preserveDrawingBuffer", "apply-webgl-shaders"),
    ("canvas-2d", "canvas", r"<canvas|getContext\(\s*['\"]2d", "large-scene-rendering"),
    ("particles", "canvas", r"particles?|confetti", "large-scene-rendering"),
    ("phosphor-trail", "canvas", r"fillRect\(0,\s*0,\s*w,\s*h\)|globalAlpha.*0\.\d|shadowBlur", "visual-effects"),
    ("blend-glow", "visual", r"mix-blend-mode|backdrop-filter|filter\s*:\s*blur", "visual-effects"),
    ("gradient-mask", "visual", r"mask-image|-webkit-mask|clip-path", "visual-effects"),
    ("anchor-position", "layout", r"anchor-name|position-anchor|position-area", "anchor-positioning-tab-underline"),
    ("container-queries", "layout", r"@container|container-type", "size-aware-styling"),
    ("fluid-scaling", "layout", r"clamp\(|min\(\d+.*vw", "fluid-scaling"),
    ("dark-mode", "theme", r"prefers-color-scheme|data-theme|\.dark\b", "dark-mode"),
    ("reduced-motion", "a11y", r"prefers-reduced-motion", "motion"),
    ("cursor-only", "a11y", r"cursor\s*:\s*pointer|mousemove", "natural-interactions"),
    ("external-font", "type", r"fonts\.googleapis|@font-face|font-family\s*:\s*['\"](?!(?:ui-|system-|sans-serif|monospace))", "typography"),
    ("fixed-px", "layout", r":\s*\d{2,}px", "responsive-design"),
]

LIBS = {
    "three": r"three(\.min)?\.js|THREE\.",
    "gsap": r"gsap|TweenMax|TweenLite|ScrollTrigger",
    "p5": r"\bp5(\.min)?\.js|new\s+p5\(",
    "matter": r"matter(\.min)?\.js|Matter\.Engine",
    "jquery": r"jquery|\$\(document\)",
    "anime": r"anime(\.min)?\.js|anime\(",
    "datgui": r"dat\.gui",
    "lodash": r"lodash|_\.(each|map|forEach)",
}

TOKEN_RES = {
    "colors": re.compile(r"#(?:[0-9a-fA-F]{3,8})\b|hsla?\([^)]*\)|oklch\([^)]*\)|rgba?\([^)]*\)"),
    "vars": re.compile(r"(--[\w-]+)\s*:\s*([^;]+);"),
    "radii": re.compile(r"border-radius\s*:\s*([^;]+);"),
    "fonts": re.compile(r"font-family\s*:\s*([^;]+);"),
    "durations": re.compile(r"(?:transition|animation)[^;{]*?(\d+(?:\.\d+)?m?s)"),
}


class StructParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags: dict[str, int] = {}
        self.classes: dict[str, int] = {}
        self.ids: list[str] = []
        self.inline_handlers = 0
        self.handler_names: set[str] = set()
        self.styles: list[str] = []
        self.scripts: list[str] = []
        self.linked_css: list[str] = []
        self.script_srcs: list[str] = []
        self.text_len = 0
        self._buf: list[str] = []
        self._mode: str | None = None

    def handle_starttag(self, tag, attrs):
        self.tags[tag] = self.tags.get(tag, 0) + 1
        d = dict(attrs)
        for c in d.get("class", "").split():
            self.classes[c] = self.classes.get(c, 0) + 1
        if "id" in d and len(self.ids) < 50:
            self.ids.append(d["id"])
        self.inline_handlers += sum(1 for k in d if k.startswith("on"))
        self.handler_names.update(k for k in d if k.startswith("on"))
        if tag in ("style", "script"):
            self._mode = tag
            self._buf = []
        if tag == "link" and "stylesheet" in d.get("rel", ""):
            self.linked_css.append(d.get("href", ""))
        if tag == "script" and d.get("src"):
            self.script_srcs.append(d["src"])

    def handle_endtag(self, tag):
        if tag == self._mode:
            body = "".join(self._buf)
            (self.styles if tag == "style" else self.scripts).append(body)
            self._mode = None

    def handle_data(self, data):
        if self._mode:
            self._buf.append(data)
        else:
            self.text_len += len(data.strip())


def load_capture(path: Path) -> dict:
    raw = json.loads(path.read_text(encoding="utf-8", errors="replace"))
    if isinstance(raw, dict) and "__item" in raw:
        item = raw["__item"]
        raw = json.loads(item) if isinstance(item, str) else item
    if not isinstance(raw, dict):
        raise SystemExit("capture JSON must be an object with html/css/js")
    return raw


def top(counter: dict[str, int], n: int = 15) -> dict[str, int]:
    return dict(sorted(counter.items(), key=lambda kv: -kv[1])[:n])


def analyze(html: str, css: str, js: str) -> dict:
    parser = StructParser()
    parser.feed(html)
    css_all = "\n".join(filter(None, [css, *parser.styles])).strip()
    js_all = "\n".join(filter(None, [js, *parser.scripts])).strip()
    corpus = "\n".join((html, css_all, js_all))

    behavior = {
        "listeners": sorted(set(re.findall(r"addEventListener\(\s*['\"]([\w-]+)", js_all)))
                     or sorted(parser.handler_names),
        "timers": sorted({t for t in ("requestAnimationFrame", "setInterval", "setTimeout", "clearInterval", "cancelAnimationFrame") if t in js_all}),
        "observers": sorted({o for o in ("IntersectionObserver", "ResizeObserver", "MutationObserver") if o in js_all}),
        "globals": sorted({g for g in ("document.body", "window.innerWidth", "window.innerHeight", "document.documentElement", "localStorage", "matchMedia") if g in js_all}),
        "lifecycle": sorted({l for l in ("DOMContentLoaded", "window.onload", "load", "visibilitychange") if l in js_all}),
        "canvas": "getContext" in js_all,
        "libs": sorted(name for name, rx in LIBS.items() if re.search(rx, js_all, re.I)),
        "inline_handlers": parser.inline_handlers,
        "script_bytes": len(js_all),
    }

    concepts = [
        {"id": cid, "family": fam, "guide": gid}
        for cid, fam, rx, gid in SIGNALS
        if re.search(rx, corpus, re.I)
    ]
    tokens = {k: sorted(set(rx.findall(css_all)))[:24] for k, rx in TOKEN_RES.items()}
    selectors = sorted(set(re.findall(r"([.#][\w-]+)\s*[{,>:\s]", css_all)))[:40]

    return {
        "elements": sum(parser.tags.values()),
        "tags": top(parser.tags),
        "top_classes": top(parser.classes),
        "ids": parser.ids[:20],
        "text_chars": parser.text_len,
        "css_chars": len(css_all),
        "js_chars": len(js_all),
        "linked_css": parser.linked_css[:10],
        "script_srcs": parser.script_srcs[:10],
        "behavior": behavior,
        "concepts": concepts,
        "tokens": tokens,
        "selectors": selectors[:30],
    }, css_all, js_all, html


def build_summary(name: str, origin: str, data: dict) -> str:
    b = data["behavior"]
    concepts = ", ".join(f"{c['id']}={c['guide']}" for c in data["concepts"]) or "none"
    libs = ", ".join(b["libs"]) or "none"
    lines = [
        f"# {name} - reference briefing",
        "",
        f"- origin: {origin[:120]}",
        f"- structure: {data['elements']} elements, {len(data['top_classes'])} classes, "
        f"{b['inline_handlers']} inline handlers, {data['text_chars']} text chars",
        f"- css: {data['css_chars']} chars, {len(data['linked_css'])} linked sheets",
        f"- js: {data['js_chars']} chars, libs: {libs}",
        f"- listeners: {', '.join(b['listeners']) or 'none'}",
        f"- timers: {', '.join(b['timers']) or 'none'} | observers: {', '.join(b['observers']) or 'none'}",
        f"- **concepts ({len(data['concepts'])}):** {concepts}",
        f"- tokens: {sum(len(v) for v in data['tokens'].values())} values",
        "- next: `--slice behavior|css-vars|selectors|body|js --budget N`",
    ]
    text = "\n".join(lines) + "\n"
    return text[:SUMMARY_CAP]


def main() -> int:
    ap = argparse.ArgumentParser(description="Analyze a captured HTML/CSS/JS reference.")
    ap.add_argument("--name", required=True, help="slug; output defaults to components_examples/<name>")
    ap.add_argument("--capture", help="capture JSON (pen dump or {html,css,js})")
    ap.add_argument("--html")
    ap.add_argument("--css")
    ap.add_argument("--js")
    ap.add_argument("--src", help="folder holding index.html / styles.css / scripts.js")
    ap.add_argument("--out")
    ap.add_argument("--origin", default="", help="URL or note for the briefing")
    ap.add_argument("--slice", default="summary",
                    choices=["summary", "behavior", "css-vars", "selectors", "body", "js"])
    ap.add_argument("--budget", type=int, default=DEFAULT_BUDGET)
    args = ap.parse_args()

    html = css = js = ""
    origin = args.origin
    if args.capture:
        cap = load_capture(Path(args.capture))
        html, css, js = cap.get("html", ""), cap.get("css", ""), cap.get("js", "")
        head = cap.get("head") or ""
        if head and head not in html:
            html = f"{html}\n{head}"
        origin = origin or cap.get("title", "") or args.capture
        if cap.get("url"):
            origin = f"{origin} <{cap['url']}>" if origin else cap["url"]
        for key in ("css_pre_processor", "js_pre_processor"):
            value = cap.get(key)
            if value and value != "none":
                print(f"STOP: {key}={value}. Ask for compiled output instead of translating.", file=sys.stderr)
                return 3
        if cap.get("js_library"):
            print(f"note: js_library={cap['js_library']} (use it only if already in package.json)", file=sys.stderr)
    elif args.src:
        folder = Path(args.src)
        html = (folder / "index.html").read_text(encoding="utf-8", errors="replace")
        css = (folder / "styles.css").read_text(encoding="utf-8", errors="replace") if (folder / "styles.css").exists() else ""
        js = (folder / "scripts.js").read_text(encoding="utf-8", errors="replace") if (folder / "scripts.js").exists() else ""
        origin = origin or str(folder)
    elif args.html:
        html = Path(args.html).read_text(encoding="utf-8", errors="replace")
        css = Path(args.css).read_text(encoding="utf-8", errors="replace") if args.css else ""
        js = Path(args.js).read_text(encoding="utf-8", errors="replace") if args.js else ""
        origin = origin or args.html
    else:
        print("error: pass --capture, --src, or --html (with optional --css/--js)", file=sys.stderr)
        return 2

    if not html.strip() and not css.strip() and not js.strip():
        print("STOP: empty capture. Re-capture or ask for the export.", file=sys.stderr)
        return 4

    data, css_all, js_all, html_src = analyze(html, css, js)
    out = Path(args.out or f"components_examples/{args.name}")
    (out / "source").mkdir(parents=True, exist_ok=True)

    summary = build_summary(args.name, origin, data)
    (out / "summary.md").write_text(summary, encoding="utf-8")
    payload = {"name": args.name, "origin": origin, **data}
    (out / "summary.json").write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")
    (out / "source" / "index.html").write_text(html_src[:MAX_SOURCE], encoding="utf-8")
    (out / "source" / "styles.css").write_text(css_all[:MAX_SOURCE], encoding="utf-8")
    (out / "source" / "scripts.js").write_text(js_all[:MAX_SOURCE], encoding="utf-8")

    def emit(text: str) -> None:
        # Console do Windows não cobre emoji/tipografia da referência; troca
        # por "?" em vez de estourar. O arquivo em disco continua UTF-8.
        enc = sys.stdout.encoding or "utf-8"
        safe = text.encode(enc, "replace").decode(enc, "replace")
        print(safe[: args.budget])

    if args.slice == "summary":
        emit(summary)
        print(f"artifacts: {out}/summary.md {out}/summary.json source/")
    elif args.slice == "behavior":
        emit(json.dumps(data["behavior"], indent=1, ensure_ascii=False))
    elif args.slice == "css-vars":
        emit(json.dumps(data["tokens"], indent=1, ensure_ascii=False))
    elif args.slice == "selectors":
        emit(json.dumps(data["selectors"][:30], indent=1, ensure_ascii=False))
    elif args.slice == "body":
        body = re.sub(r"<script[\s\S]*?</script>", "", html_src, flags=re.I)
        body = re.sub(r"<style[\s\S]*?</style>", "", body, flags=re.I)
        emit(re.sub(r"\s+", " ", body).strip())
    elif args.slice == "js":
        emit(re.sub(r"\s+", " ", js_all).strip())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
