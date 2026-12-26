"""Work out the wake the 3D boat on the Boat page makes, and write it to media/wake.bin.

    python -I tools/make_wake.py        # needs numpy, takes a few seconds

The waves come from thin-ship theory, the same theory mechanical/propulsion.py uses for wave drag. Each hull counts as a sheet
of small pushes on the water, each as strong as the hull is widening there, and the waves they raise together at SPEED are
solved with an FFT. The hulls' shape is cut from media/boat-v3.glb below the design waterline, so run this again when the
hulls, their spacing or the waterline change (the waterline is WATERLINE in boat-explorer.js).

The theory is for thin hulls. Ours are a quarter as wide as they are long, so it makes the waves behind too high and the bow
wave too low: RISE and BOW set both to about what our CFD of one hull shows. Where the foam goes is drawn by eye.

The file: four 32-bit floats (columns, rows, grid step, first row's z), then the height of every point in 0.01 mm (16-bit),
then its foam (8-bit). Columns run outward from the boat's centreline and rows run aft. Metres, in the 3D model's axes.
"""
import json
import struct
from pathlib import Path

import numpy as np

SITE = Path(__file__).resolve().parent.parent
SPEED = 1.286          # m/s: 2.5 knots, our cruising speed
WATERLINE = -0.13      # height of the still water in the model
SPACING = 0.5          # between the hulls' centrelines
STERN, PROP = 0.47, 0.56
RISE = 0.62            # share of the theory's wave height to keep
BOW = 0.026            # extra height of the water piled up at each bow
STEP, OUT, AHEAD, ASTERN = 0.02, 1.92, -1.1, 3.7      # the grid: spacing, half-width, first and last row


def hull_triangles(name: str) -> np.ndarray:
    data = (SITE / "media/boat-v3.glb").read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc, start = json.loads(data[20:20 + size]), 28 + size

    def read(index: int, kind: str, width: int) -> np.ndarray:
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        at = start + view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(data, kind, a["count"] * width, at).reshape(-1, width)

    node = next(n for n in doc["nodes"] if n.get("name") == name)
    tris = []
    for p in doc["meshes"][node["mesh"]]["primitives"]:
        kind = {5123: "<u2", 5125: "<u4"}[doc["accessors"][p["indices"]]["componentType"]]
        tris.append(read(p["attributes"]["POSITION"], "<f4", 3)[read(p["indices"], kind, 1)[:, 0]].reshape(-1, 3, 3))
    return np.concatenate(tris).astype(float)


def half_widths(tris: np.ndarray, zs: np.ndarray, depths: np.ndarray) -> np.ndarray:
    """Half the hull's width at each station and depth below the waterline (0 where there's no hull)."""
    out = np.zeros((len(zs), len(depths)))
    for i, z in enumerate(zs):
        d = tris[:, :, 2] - z
        hit = (d.min(1) < 0) & (d.max(1) > 0)
        ends = []
        for t, e in zip(tris[hit], d[hit]):
            cut = [t[a] + (t[b] - t[a]) * e[a] / (e[a] - e[b]) for a, b in ((0, 1), (1, 2), (2, 0)) if e[a] * e[b] < 0]
            if len(cut) == 2:
                ends.append(cut)
        if not ends:
            continue
        s = np.array(ends)
        for j, y in enumerate(WATERLINE - depths):
            y0, y1 = s[:, 0, 1], s[:, 1, 1]
            m = (y0 - y) * (y1 - y) < 0
            if m.any():
                x = s[m, 0, 0] + (y - y0[m]) / (y1[m] - y0[m]) * (s[m, 1, 0] - s[m, 0, 0])
                out[i, j] = (x.max() - x.min()) / 2
    return out


def waves(z: np.ndarray, depths: np.ndarray, half: np.ndarray, h: float = 0.01, nz: int = 4096, nx: int = 2048,
          fade: float = 0.12, soft: float = 0.016) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Height of the water round both hulls, moving at SPEED. fade lets the waves die out before they wrap round the grid;
    soft leaves out ripples too short for the grid."""
    k0, dz = 9.81 / SPEED**2, z[1] - z[0]
    widening = np.diff(np.vstack([np.zeros((1, len(depths))), half]), axis=0) / dz
    kz, kx = 2 * np.pi * np.fft.fftfreq(nz, h)[:, None], 2 * np.pi * np.fft.rfftfreq(nx, h)[None]
    k = np.hypot(kz, kx)
    ks = np.concatenate([[0], np.geomspace(0.05, k.max() * 1.01, 400)])
    along = np.exp(-1j * np.outer(kz[:, 0], z - dz / 2)) * dz
    down = np.exp(-np.outer(depths, ks)) * (depths[1] - depths[0])
    table, row = along @ widening @ down, np.arange(nz)[:, None]
    i = np.clip(np.searchsorted(ks, k) - 1, 0, len(ks) - 2)
    t = (k - ks[i]) / (ks[i + 1] - ks[i])
    push = table[row, i] * (1 - t) + table[row, i + 1] * t
    away = k0 * k - kz**2 + 1j * fade * kz
    away[0, 0] = 1
    spectrum = 2 * push * (1j * kz + fade) / away * np.exp(-(k * soft) ** 2 / 2) * 2 * np.cos(kx * SPACING / 2)
    spectrum[0, 0] = 0
    height = np.fft.irfft2(spectrum, (nz, nx)) / h**2
    first = round(-4.0 / h)                                    # start 4 m ahead of the boat's middle
    return (np.arange(nz) + first) * h, np.arange(nx // 2) * h, np.roll(height, -first, axis=0)[:, :nx // 2]


def ramp(a: float, b: float, v: np.ndarray) -> np.ndarray:
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def main() -> None:
    z, depths = np.arange(-STERN + 1e-4, STERN - 1e-4, 0.005), np.arange(0.0005, 0.1185, 0.0025)
    half = half_widths(hull_triangles("Port hull"), z, depths)
    tail = np.arange(1, 81) / 80                               # the water closes in behind the flat stern over 0.4 m
    shape = np.vstack([half, half[-1] * (0.5 + 0.5 * np.cos(np.pi * tail))[:, None]])
    rows, cols = np.arange(AHEAD, ASTERN + 1e-6, STEP), np.arange(0, OUT + 1e-6, STEP)
    v, u = np.meshgrid(rows, cols, indexing="ij")

    def solve(soft: float) -> np.ndarray:
        zz, _, full = waves(z[0] + np.arange(len(shape)) * 0.005, depths, shape, soft=soft)
        return RISE * full[np.ix_(np.round((rows - zz[0]) / 0.01).astype(int), np.round(cols / 0.01).astype(int))]

    stirred = np.exp(-(u / 0.24) ** 4) * ramp(0.0, 0.3, v - STERN)    # between the hulls' wakes the propellers churn the water,
    height = solve(0.016) * (1 - stirred) + solve(0.07) * stirred     # so only the longer waves get through

    side = np.interp(rows, z, half[:, 0], left=0, right=0)[:, None]
    off = np.maximum(np.abs(u - SPACING / 2) - side, 0)        # how far from the hull's side
    run = v + STERN                                            # how far behind the bow
    pile = ramp(-0.05, 0.05, run) * (1 - ramp(0.06, 0.30, run)) * np.exp(-np.hypot(off, np.minimum(run, 0)) / 0.05)
    height += BOW * pile

    aft, wash = v - STERN, v - PROP
    slope = np.hypot(*np.gradient(height, STEP))
    mid = np.abs(u - SPACING / 2)
    at_hull = (run > 0) & (aft < 0)
    foam = np.maximum.reduce([
        0.95 * pile**0.7,
        np.where(at_hull, 0.62 * np.exp(-off / 0.022), 0),                                            # along the hulls
        np.where(at_hull, 0.85 * ramp(0.05, 0.2, run) * (1 - ramp(0.25, 0.75, run))
                 * np.exp(-((off - 0.20 * run) / (0.02 + 0.07 * run)) ** 2), 0),                      # the bow wave's crest
        np.where(aft > 0, 0.8 * np.exp(-((mid - 0.11) / (0.016 + 0.06 * aft)) ** 2 - aft / 0.9), 0),   # off the stern's corners
        np.where(wash > 0, np.exp(-(mid / (0.055 + 0.085 * wash)) ** 2 - wash / 2.0) * ramp(0, 0.12, wash), 0),   # the propellers
        0.55 * ramp(0.13, 0.34, slope) * ramp(0, 0.016, height),                                       # steep crests
    ])
    out = np.concatenate([np.array([len(cols), len(rows), STEP, AHEAD], "<f4").view("u1"),
                          np.round(height * 1e5).astype("<i2").ravel().view("u1"),
                          np.round(np.clip(foam, 0, 1) * 255).astype("u1").ravel()])
    (SITE / "media/wake.bin").write_bytes(out.tobytes())
    print(f"media/wake.bin: {len(cols)} x {len(rows)} points, {out.nbytes / 1000:.0f} kB; "
          f"waves {height.min() * 1000:.0f} to {height.max() * 1000:.0f} mm, {2 * np.pi * SPEED**2 / 9.81:.2f} m from crest to crest")


if __name__ == "__main__":
    main()
