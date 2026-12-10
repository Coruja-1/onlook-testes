"""Query and append to the effects ledger (docs/effects/EFFECTS.md).

The ledger is the memory of effects already learned, so a new Component can
compose from them instead of rediscovering. One row per mechanism.

    python effects.py list                      # compact table
    python effects.py list --family canvas      # filter by family
    python effects.py list --guide motion       # filter by guide id
    python effects.py list --component matrix-terminal
    python effects.py append --id phosphor-trail --family canvas \
        --guide visual-effects --mechanism "fade parcial + shadowBlur acumulado" \
        --where src/components/ui/matrix-terminal.tsx --component matrix-terminal \
        --params "FADE alpha .4, blur 9" --caveat "cache offscreen: 1 draw por linha"

`append` dedupes by id: existing row gets the component added to `usado por`
and only changed parameters are rewritten.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

LEDGER = Path("docs/effects/EFFECTS.md")
COLUMNS = ["conceito", "familia", "guia", "mecanismo", "onde vive", "parametros", "usado por", "armadilhas"]
SHORT = ["conceito", "familia", "guia", "usado por"]


def load(path: Path) -> list[list[str]]:
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line.startswith("|") or line.startswith("|---") or line.startswith("| conceito"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if len(cells) == len(COLUMNS):
            rows.append(cells)
    return rows


def row_of(cells: list[str]) -> str:
    return "| " + " | ".join(cells) + " |"


def write(path: Path, rows: list[list[str]]) -> None:
    for r in rows:
        if len(r) != len(COLUMNS):
            raise SystemExit(f"row with {len(r)} cells, expected {len(COLUMNS)}: {r}")
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    start = next((i for i, l in enumerate(lines) if l.startswith("| conceito")), None)
    if start is None:
        preamble, postamble = lines, []
    else:
        end = start
        while end < len(lines) and lines[end].strip().startswith("|"):
            end += 1
        preamble, postamble = lines[:start], lines[end:]
    table = [
        "| " + " | ".join(COLUMNS) + " |",
        "|" + "|".join(["---"] * len(COLUMNS)) + "|",
    ] + [row_of(r) for r in rows]
    path.write_text("\n".join(preamble + table + postamble).rstrip() + "\n", encoding="utf-8")


def cmd_list(rows: list[list[str]], args) -> int:
    def keep(r: list[str]) -> bool:
        idx = {c: i for i, c in enumerate(COLUMNS)}
        if args.family and args.family.lower() not in r[idx["familia"]].lower():
            return False
        if args.guide and args.guide.lower() not in r[idx["guia"]].lower():
            return False
        if args.component and args.component.lower() not in r[idx["usado por"]].lower():
            return False
        if args.query:
            blob = " ".join(r).lower()
            if args.query.lower() not in blob:
                return False
        return True

    picked = [r for r in rows if keep(r)]
    if not picked:
        print("no concept matched. try a broader filter or `list`.")
        return 0
    idx = {c: i for i, c in enumerate(COLUMNS)}
    if args.full:
        print(row_of(SHORT + ["mecanismo", "onde vive"]))
        print("|" + "|".join(["---"] * 6) + "|")
        for r in picked:
            print(row_of([r[idx[c]] for c in SHORT] + [r[idx["mecanismo"]], r[idx["onde vive"]]]))
    else:
        print(row_of(SHORT))
        for r in picked:
            print(row_of([r[idx[c]] for c in SHORT]))
    print(f"\n{len(picked)}/{len(rows)} conceitos")
    return 0


def cmd_append(rows: list[list[str]], args) -> int:
    idx = {c: i for i, c in enumerate(COLUMNS)}
    for r in rows:
        if r[idx["conceito"]] == args.id:
            changes = []
            if args.component:
                used = [u.strip() for u in r[idx["usado por"]].split(",") if u.strip()]
                if args.component not in used:
                    used.append(args.component)
                    r[idx["usado por"]] = ", ".join(used)
                    changes.append("usado por")
            for flag, col in (("where", "onde vive"), ("params", "parametros"), ("caveat", "armadilhas")):
                value = getattr(args, flag)
                if value and value != r[idx[col]]:
                    r[idx[col]] = value
                    changes.append(col)
            if args.guide and args.guide != r[idx["guia"]]:
                r[idx["guia"]] = args.guide
                changes.append("guia")
            print(f"updated {args.id}: {', '.join(changes) if changes else 'no change'}")
            return 0

    if not (args.mechanism and args.component):
        print("new concept needs --mechanism and --component", file=sys.stderr)
        return 2
    rows.append([
        args.id,
        args.family or "unknown",
        args.guide or "none",
        args.mechanism,
        args.where or "",
        args.params or "",
        args.component,
        args.caveat or "",
    ])
    print(f"added {args.id}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Effects ledger: query what the project already knows.")
    ap.add_argument("command", choices=["list", "append"])
    ap.add_argument("--ledger", default=str(LEDGER))
    ap.add_argument("--family")
    ap.add_argument("--guide")
    ap.add_argument("--component")
    ap.add_argument("--query")
    ap.add_argument("--full", action="store_true", help="include mechanism and file columns")
    ap.add_argument("--id")
    ap.add_argument("--mechanism")
    ap.add_argument("--where")
    ap.add_argument("--params")
    ap.add_argument("--caveat")
    args = ap.parse_args()

    path = Path(args.ledger)
    rows = load(path)
    if args.command == "list":
        return cmd_list(rows, args)
    if not args.id:
        print("append needs --id", file=sys.stderr)
        return 2
    code = cmd_append(rows, args)
    if code == 0:
        write(path, rows)
    return code


if __name__ == "__main__":
    raise SystemExit(main())
