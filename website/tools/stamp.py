"""Version the site's own files: styles.css?v=..., every script in website/ (site.js?v=..., survey.js?v=...),
and the 3D models, posters and data those scripts load (media/boat-v3.glb?v=...).

GitHub Pages lets browsers cache files for 10 minutes, so right after a deploy a page can load with the previous
stylesheet, script or model. A content hash in the URL makes every change fetch fresh files.
Run after editing styles.css or any script, or after replacing a file in MEDIA:  python -I tools/stamp.py
"""
import hashlib
import re
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
MEDIA = ("media/boat-v3.glb", "media/drive.glb", "media/wake.bin", "media/boat-lite.glb", "media/boat-v3-poster.webp", "media/boat-v3-poster.png",
         "media/v3-carrier.glb", "media/v3-carrier-callouts.json", "media/ponds.json", "img/hero-water-mask.png")
SCRIPTS = sorted(SITE.glob("*.js"))
PAGES = sorted(SITE.glob("*.html"))
TEMPLATE = SITE / "tools" / "build-log.template.html"


def version(path):
    # hashed with plain line endings, so Windows and GitHub agree on a text file's version
    data = path.read_bytes()
    if path.suffix in (".js", ".css", ".json"):
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha1(data).hexdigest()[:8]


def stamp(paths, versions, pattern):
    for path in paths:
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        new = text
        for name, v in versions.items():
            new = re.sub(pattern.format(name=re.escape(name)), rf"\g<1>?v={v}\g<2>", new)
        if new != text:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(new)
            print("stamped", path.relative_to(SITE).as_posix())


# the models and data first: most of their URLs are inside the scripts, whose own versions come next
media = {name: version(SITE / name) for name in MEDIA}
stamp(PAGES + SCRIPTS, media, r"""({name})(?:\?v=[0-9a-f]+)?(["'])""")

code = {p.name: version(p) for p in [SITE / "styles.css", *SCRIPTS]}
stamp(PAGES + [TEMPLATE], code, r"""((?:href|src)="(?:https://ka1e27\.github\.io/dreams/)?{name})(?:\?v=[0-9a-f]+)?(")""")
print("versions:", media | code)
