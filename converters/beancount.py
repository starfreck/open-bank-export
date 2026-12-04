#!/usr/bin/env python3
"""Convert normalized or raw open-bank-export JSON into Beancount ledger entries."""

import argparse
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def clean(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def esc(s):
    return clean(s).replace("\\", "\\\\").replace('"', '\\"')


def acct_slug(name):
    slug = re.sub(r"[^A-Za-z0-9]+", "-", clean(name)).strip("-")
    return slug or "Account"


def normalize_via_loader(raw_text, bank=None):
    cmd = ["node", str(ROOT / "src" / "normalize.mjs")]
    if bank:
        cmd.extend(["--bank", bank])
    res = subprocess.run(
        cmd,
        input=raw_text,
        text=True,
        capture_output=True,
        check=True,
    )
    return json.loads(res.stdout)


def format_beancount(rows):
    out = []
    for r in rows:
        amt = float(r.get("amount") or 0)
        flag = "!" if r.get("status") == "PENDING" else "*"
        acct = "Assets:Accounts:" + acct_slug(r.get("account") or "Default")
        counter = "Income:Uncategorized" if amt >= 0 else "Expenses:Uncategorized"
        payee = esc(r.get("payee") or "Unknown")
        narration = esc(r.get("description") or r.get("payee"))
        ccy = r.get("currency") or "CAD"
        out.append(f'{r["date"]} {flag} "{payee}" "{narration}"')
        out.append(f"  {acct:<45} {amt:>10.2f} {ccy}")
        out.append(f"  {counter}")
        out.append("")
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description="Convert bank export JSON to Beancount")
    parser.add_argument("input", nargs="?", help="Input JSON file (defaults to stdin)")
    parser.add_argument("-b", "--bank", help="Institution path, e.g. Canada/Scotiabank")
    parser.add_argument("-o", "--out", help="Output .beancount file (defaults to stdout)")
    args = parser.parse_args()

    raw_text = open(args.input, encoding="utf-8").read() if args.input else sys.stdin.read()
    parsed = json.loads(raw_text)
    rows = parsed if isinstance(parsed, list) else normalize_via_loader(raw_text, args.bank)
    text = format_beancount(rows)

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text)
    else:
        sys.stdout.write(text)


if __name__ == "__main__":
    main()
