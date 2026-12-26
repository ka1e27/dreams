"""Write each board callout's part outlines into media/v3-carrier-callouts.json, read from the KiCad layout.

Every callout names its parts in "refs", in groups that get one outline each: [["J13", "J14"], ["A2"]].
This fills in "boxes" to match: [left, top, right, bottom] in mm from the board's top-left corner, seen from the top.
The 3D board on the Boat page (board-viewer.js) draws its outlines round those boxes and sets the camera by them.
Run it with KiCad's own Python after the board or a callout's parts change, then run tools/stamp.py:
  "C:\\Program Files\\KiCad\\10.0\\bin\\python.exe" -X utf8 -I tools/callout_boxes.py
"""
import json
from pathlib import Path

import pcbnew

SITE = Path(__file__).resolve().parents[1]
BOARD = SITE.parent / "Boat_PCB" / "Boat_PCB_V3" / "Boat_PCB_V3.kicad_pcb"
CALLOUTS = SITE / "media" / "v3-carrier-callouts.json"

board = pcbnew.LoadBoard(str(BOARD))
edge = pcbnew.SHAPE_POLY_SET()
board.GetBoardPolygonOutlines(edge, False)
left, top = pcbnew.ToMM(edge.BBox().GetLeft()), pcbnew.ToMM(edge.BBox().GetTop())


def box(ref):
    """The part's body, from its fabrication-layer drawing."""
    part = board.FindFootprintByReference(ref)
    if part is None:
        raise SystemExit(f"{ref} isn't on the board: fix its callout's refs")
    fab = pcbnew.B_Fab if part.IsFlipped() else pcbnew.F_Fab
    body = [d.GetBoundingBox() for d in part.GraphicalItems() if d.GetLayer() == fab and d.GetClass() == "PCB_SHAPE"]
    mm = pcbnew.ToMM
    return [round(v, 1) for v in (min(mm(b.GetLeft()) for b in body) - left, min(mm(b.GetTop()) for b in body) - top,
                                  max(mm(b.GetRight()) for b in body) - left, max(mm(b.GetBottom()) for b in body) - top)]


stops = json.loads(CALLOUTS.read_text(encoding="utf-8"))
for stop in stops:
    stop["boxes"] = [[box(ref) for ref in group] for group in stop["refs"]]
    print(stop["id"], stop["boxes"])
row = lambda stop: "  {\n" + ",\n".join(f'    "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in stop.items()) + "\n  }"
CALLOUTS.write_text("[\n" + ",\n".join(map(row, stops)) + "\n]\n", encoding="utf-8", newline="\n")
