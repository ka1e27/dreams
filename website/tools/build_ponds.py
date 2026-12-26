"""Build media/ponds.json: the ponds "Map a pond yourself" (survey.js) has ready to go, so they need no other service.

Shorelines come from OpenStreetMap (through Nominatim) and depth lines from MassGIS's "MassWildlife Inland Bathymetry",
which is free for anyone to use with credit; the section's credit line names both. A pond the state hasn't measured has
no "feet", and survey.js makes its depths up and says so. Every other pond is looked up live by survey.js.
Run it after adding a pond, then run tools/stamp.py:  python -I tools/build_ponds.py
"""
import json
import math
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "media" / "ponds.json"
PONDS = [   # id, what to look up, the state's name for it (None: not measured)
    ("jamaica", "Jamaica Pond, Boston", "Jamaica Pond"),
    ("walden", "Walden Pond, Concord, Massachusetts", "Walden Pond"),
    ("muddy", "Leverett Pond, Boston", None),
]
NOMINATIM = "https://nominatim.openstreetmap.org/search"
DEPTHS = "https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/AGOL/MassWildlife_Inland_Bathymetry/FeatureServer/0/query"
STEP = 1e5          # coordinates are whole numbers of 1/100,000 degree (about 1 m), each one stored as the change from the last


def get(url, **query):
    req = urllib.request.Request(f"{url}?{urllib.parse.urlencode(query)}", headers={"User-Agent": "build-ponds/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def simplify(pts, tol):
    """Douglas-Peucker, in metres."""
    if len(pts) < 3:
        return pts
    kx, ky = 111320 * math.cos(math.radians(pts[0][1])), 110540
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = (bx - ax) * kx, (by - ay) * ky
        size = math.hypot(dx, dy)
        far, at = tol, None
        for i in range(a + 1, b):
            px, py = (pts[i][0] - ax) * kx, (pts[i][1] - ay) * ky
            d = abs(px * dy - py * dx) / size if size > 1e-6 else math.hypot(px, py)
            if d > far:
                far, at = d, i
        if at is not None:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def join(lines):
    """Chain pieces that share an end: the state stores some ponds' lines in thousands of them."""
    ends = defaultdict(list)
    for i, l in enumerate(lines):
        ends[tuple(l[0])].append(i)
        ends[tuple(l[-1])].append(i)
    used, out = set(), []
    for i, l in enumerate(lines):
        if i in used:
            continue
        used.add(i)
        chain = list(l)
        for _ in range(2):
            while True:
                n = next((j for j in ends[tuple(chain[-1])] if j not in used), None)
                if n is None:
                    break
                used.add(n)
                m = lines[n]
                chain += m[1:] if tuple(m[0]) == tuple(chain[-1]) else m[-2::-1]
            chain.reverse()
        out.append(chain)
    return out


def length(pts):
    k = 111320 * math.cos(math.radians(pts[0][1]))
    return sum(math.hypot((b[0] - a[0]) * k, (b[1] - a[1]) * 110540) for a, b in zip(pts, pts[1:]))


def pack(pts):
    out, last = [], (0, 0)
    for x, y in pts:
        p = (round(x * STEP), round(y * STEP))
        if out and p == last:
            continue
        out += [p[0] - last[0], p[1] - last[1]]
        last = p
    return out


ponds = {}
for key, query, state in PONDS:
    hit = next(r for r in get(NOMINATIM, q=query, format="jsonv2", limit=5, polygon_geojson=1) if r["category"] in ("water", "natural"))
    shape = hit["geojson"]
    rings = shape["coordinates"] if shape["type"] == "Polygon" else [r for p in shape["coordinates"] for r in p]
    pond = {"shore": [pack(simplify(r, 0.7)) for r in rings if length(r) > 12]}
    if state:
        pieces, at = defaultdict(list), 0
        while True:
            page = get(DEPTHS, where=f"NAME='{state}' AND SHORE=0", outFields="DEPTH", outSR=4326, geometryPrecision=6, resultOffset=at, f="geojson")["features"]
            for f in page:
                g = f["geometry"]
                pieces[f["properties"]["DEPTH"]] += [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
            at += len(page)
            if len(page) < 2000:
                break
        pond["feet"] = {d: [pack(simplify(l, 1.6)) for l in join(ls) if length(l) > 25] for d, ls in sorted(pieces.items())}
    ponds[key] = pond
    print(key, hit["display_name"][:60], "| shore", [len(r) // 2 for r in pond["shore"]], "| lines", {d: (len(v), sum(len(l) // 2 for l in v)) for d, v in pond.get("feet", {}).items()})
    time.sleep(1.2)     # Nominatim asks for no more than one request a second
OUT.write_text(json.dumps(ponds, separators=(",", ":")), encoding="utf-8", newline="\n")
print(OUT.name, OUT.stat().st_size, "bytes")
