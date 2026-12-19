"""Prints the SQL that puts the section images into the Newsroom article bodies.

  python3 scripts/newsroom-assets/insert_sql.py > /tmp/insert_images.sql

Uses SPECS (cards drawn by section_card.py into public/newsroom/sections) and REUSE (earlier release covers
that already exist in public/newsroom, so nothing is drawn for them). Each image goes on its own line after
the heading named in `after`. Run it only after the images are deployed; each statement skips an article
that already has section images.
"""
import pathlib, sys
from collections import defaultdict

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from specs import REUSE, SPECS

NL = "chr(10)||chr(10)"


def statements() -> list[str]:
    by = defaultdict(list)
    for s in SPECS:
        by[s["slug"]].append((s["after"], f"/newsroom/sections/{s['file']}", s["alt"]))
    for r in REUSE:
        by[r["slug"]].append((r["after"], r["src"], r["alt"]))
    out = []
    for slug, items in by.items():
        expr = "body"
        for after, src, alt in items:
            assert "$q$" not in alt + after
            h = f"$q$## {after}$q$||{NL}"
            expr = f"replace({expr}, {h}, {h}||$q$![{alt}]({src})$q$||{NL})"
        out.append(
            f"update newsroom_articles set body = {expr}, updated_at = now() where slug = '{slug}' "
            "and body not like '%/newsroom/sections/%' returning slug, "
            "(select count(*) from regexp_matches(body, '!\\[', 'g')) as images;"
        )
    return out


if __name__ == "__main__":
    print("\n".join(statements()))
