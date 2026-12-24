"""Build the two light 3D models the site loads beside media/boat-v3.glb.

    python -I tools/make_models.py <prop-system.glb>

media/drive.glb      one drive (belt plate, pulleys, motor mount, leg and pod, prop) from the team's SolidWorks part
                     "Boat V2.1 Prop System", for the Boat page's 3D boat. boat-explorer.js places it on both hulls.
media/boat-lite.glb  the whole boat with its drives, simplified, for the home page's survey (survey.js).

<prop-system.glb> is that part's display triangles, one node per SolidWorks body, metres, Z up, +y toward the bow
(made by _directions/drive/sw_tess.ps1 and tess2glb.py; not in the repo). Its hull sits exactly where the port hull
of boat-v3.glb does, so one axis swap lines the two up: (x, y, z) -> (x, z, -y).

Points are snapped to a small grid to drop triangles too fine to see, then stored as 16-bit integers
(KHR_mesh_quantization, which three.js reads without a decoder).
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

SITE = Path(__file__).resolve().parents[1]
MEDIA = SITE / "media"

# drive part -> (SolidWorks bodies, kind, grid in mm)
DRIVE = {
    "plate": (["Boss-Extrude1"], "white", 0.25),
    "pulley-motor": (["Boss-Extrude7"], "white", 0.25),           # 15 teeth, on the motor; apart so they can turn at 2:1
    "pulley-prop": (["lower pulley abs OD"], "white", 0.25),       # 30 teeth, on the prop shaft
    "mount": (["Fillet18"], "printed", 0.4),
    "leg": (["Boss-Extrude4", "Intersect1[1]", "Intersect1[4]", "Fillet24"], "printed", 0.5),
    "prop": (["Revolve1"], "printed", 0.7),
}


def read_glb(path):
    """name -> (extras, positions (n, 3, 3), normals (n, 3, 3)) with triangles spelled out."""
    b = Path(path).read_bytes()
    jl = struct.unpack_from("<I", b, 12)[0]
    js = json.loads(b[20:20 + jl])
    blob = b[28 + jl:]
    ctype = {5126: ("<f4", 4), 5125: ("<u4", 4), 5123: ("<u2", 2), 5121: ("u1", 1)}
    width = {"SCALAR": 1, "VEC3": 3}

    def acc(i):
        a = js["accessors"][i]
        bv = js["bufferViews"][a["bufferView"]]
        dt, size = ctype[a["componentType"]]
        w = width[a["type"]]
        off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = bv.get("byteStride", size * w)
        if stride == size * w:
            return np.frombuffer(blob, dt, a["count"] * w, off).reshape(-1, w)
        return np.stack([np.frombuffer(blob, dt, w, off + k * stride) for k in range(a["count"])])

    out = {}
    for n in js["nodes"]:
        if n.get("mesh") is None:
            continue
        pos, nrm = [], []
        for p in js["meshes"][n["mesh"]]["primitives"]:
            v, m = acc(p["attributes"]["POSITION"]).astype(float), acc(p["attributes"]["NORMAL"]).astype(float)
            i = acc(p["indices"]).ravel() if "indices" in p else np.arange(len(v))
            pos.append(v[i].reshape(-1, 3, 3))
            nrm.append(m[i].reshape(-1, 3, 3))
        out[n["name"]] = (n.get("extras", {}), np.concatenate(pos), np.concatenate(nrm))
    return out


def simplify(pos, nrm, grid_mm):
    """Snap to a grid: every point in a cell moves to the cell's average; normals stay split across sharp edges."""
    v, n = pos.reshape(-1, 3), nrm.reshape(-1, 3)
    cell = np.floor(v / (grid_mm / 1000)).astype(np.int64)
    _, ci = np.unique(cell, axis=0, return_inverse=True)
    ci = ci.ravel()
    cnt = np.bincount(ci)
    mean = np.stack([np.bincount(ci, v[:, k]) / cnt for k in range(3)], 1)
    key = np.concatenate([ci[:, None], np.round(n * 2).astype(np.int64)], 1)
    _, first, vi = np.unique(key, axis=0, return_index=True, return_inverse=True)
    vi = vi.ravel()
    nm = np.stack([np.bincount(vi, n[:, k]) for k in range(3)], 1)
    nm /= np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9)
    p = mean[ci[first]]
    tri = vi.reshape(-1, 3)
    c = ci.reshape(-1, 3)
    tri = tri[(c[:, 0] != c[:, 1]) & (c[:, 1] != c[:, 2]) & (c[:, 0] != c[:, 2])]
    _, keep = np.unique(np.sort(tri, 1), axis=0, return_index=True)
    tri = tri[np.sort(keep)]
    used, tri = np.unique(tri, return_inverse=True)
    return p[used], nm[used], tri.reshape(-1, 3)


def outside(p, tri):
    """Drop triangles nobody can see from outside: a ray along their normal runs into the same part again
    (the inside of a hull, the bridge's hollow, bolt holes)."""
    a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]
    e1, e2 = b - a, c - a
    n = np.cross(e1, e2)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    o = (a + b + c) / 3 + n * 2e-4
    hit = np.zeros(len(tri), bool)
    for k in range(0, len(tri), 400):
        d, org = n[k:k + 400, None], o[k:k + 400, None]
        h = np.cross(d, e2[None])
        det = (e1[None] * h).sum(-1)
        with np.errstate(divide="ignore", invalid="ignore"):
            f = 1 / det
            s = org - a[None]
            u = f * (s * h).sum(-1)
            q = np.cross(s, e1[None])
            v = f * (d * q).sum(-1)
            t = f * (e2[None] * q).sum(-1)
            hit[k:k + 400] = ((np.abs(det) > 1e-14) & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-5)).any(1)
    return tri[~hit]


def shell(p, n, tri):
    """outside(), then drop the points left unused."""
    tri = outside(p, tri)
    used, tri = np.unique(tri, return_inverse=True)
    return p[used], n[used], tri.reshape(-1, 3)


def write_glb(path, parts, generator):
    """parts: list of (node name, extras, positions, normals, triangles). Each mesh hangs under a node of its own at the
    origin, so code can move that node without knowing about the quantization transform."""
    blob, views, accs, meshes, nodes = bytearray(), [], [], [], [{"name": "root", "children": []}]

    def add(arr, target, stride=None):
        while len(blob) % 4:
            blob.append(0)
        raw = arr.tobytes()
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw), "target": target}
        if stride:
            view["byteStride"] = stride
        views.append(view)
        blob.extend(raw)
        return len(views) - 1

    for name, extras, p, n, tri in parts:
        lo, hi = p.min(0), p.max(0)
        mid, half = (lo + hi) / 2, max((hi - lo).max() / 2, 1e-6)
        q = np.zeros((len(p), 4), "<i2")
        q[:, :3] = np.round((p - mid) / half * 32767)
        qn = np.zeros((len(n), 4), "i1")
        qn[:, :3] = np.round(n * 127)
        accs.append({"bufferView": add(q, 34962, 8), "componentType": 5122, "normalized": True, "count": len(p), "type": "VEC3",
                     "min": q[:, :3].min(0).tolist(), "max": q[:, :3].max(0).tolist()})
        accs.append({"bufferView": add(qn, 34962, 4), "componentType": 5120, "normalized": True, "count": len(n), "type": "VEC3"})
        big = len(p) > 65535
        accs.append({"bufferView": add(tri.astype("<u4" if big else "<u2").ravel(), 34963), "componentType": 5125 if big else 5123,
                     "count": tri.size, "type": "SCALAR"})
        meshes.append({"primitives": [{"attributes": {"POSITION": len(accs) - 3, "NORMAL": len(accs) - 2}, "indices": len(accs) - 1}]})
        nodes.append({"name": name, "extras": extras, "children": [len(nodes) + 1]})
        nodes[0]["children"].append(len(nodes) - 1)
        nodes.append({"mesh": len(meshes) - 1, "translation": mid.tolist(), "scale": [half] * 3})
    js = {"asset": {"version": "2.0", "generator": generator}, "extensionsUsed": ["KHR_mesh_quantization"],
          "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0]}], "nodes": nodes, "meshes": meshes,
          "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(blob) + (-len(blob) % 4)}]}
    j = json.dumps(js, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    blob += b"\0" * (-len(blob) % 4)
    path.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack("<II", len(j), 0x4E4F534A) + j
                     + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
    print(f"{path.relative_to(SITE).as_posix()}: {path.stat().st_size / 1024:.0f} KB, {sum(len(t) for *_, t in parts):,} triangles")


def to_boat(a):
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)


part = {k: (to_boat(p), to_boat(n)) for k, (_, p, n) in read_glb(sys.argv[1]).items()}
boat = read_glb(MEDIA / "boat-v3.glb")

# the two models share a hull: check they really line up before trusting the drive's position
a, b = part["Intersect1[3]"][0].reshape(-1, 3), boat["Port hull"][1].reshape(-1, 3)
off = np.abs(np.r_[a.min(0) - b.min(0), a.max(0) - b.max(0)]).max() * 1000
print(f"port hull, drive part against boat model: {off:.2f} mm apart at most")
assert off < 0.5, "the drive part and the boat model no longer share the same hull position"

drive = []
for pid, (bodies, kind, grid) in DRIVE.items():
    p = np.concatenate([part[x][0] for x in bodies])
    n = np.concatenate([part[x][1] for x in bodies])
    drive.append((pid, {"id": pid, "kind": kind}, *simplify(p, n, grid)))
write_glb(MEDIA / "drive.glb", drive, "D.R.E.A.M.S make_models (SolidWorks display triangles)")

# the light boat: the port side only; survey.js copies each "side" part 0.5 m to starboard. (The starboard hull
# differs only inside, under its deck: bosses and bracket pockets.)
lite = []
for name, grid in {"Port hull": 9, "Port deck plate": 7, "Bridge": 8}.items():
    ex, p, n = boat[name]
    pid = ex["id"].replace("-port", "")
    lite.append((pid, {"id": pid, "kind": ex["kind"], "side": name != "Bridge"}, *shell(*simplify(p, n, grid))))
ex, p, n = boat["“Dr. Eams” lettering"]
lite.append(("name", {"id": "name", "kind": "name", "side": False}, *simplify(p, n, 2.4)))
for pid, (bodies, kind, _) in DRIVE.items():
    p = np.concatenate([part[x][0] for x in bodies])
    n = np.concatenate([part[x][1] for x in bodies])
    lite.append((pid, {"id": pid, "kind": kind, "side": True}, *shell(*simplify(p, n, 3.6 if pid == "prop" else 5))))
write_glb(MEDIA / "boat-lite.glb", lite, "D.R.E.A.M.S make_models (simplified)")
