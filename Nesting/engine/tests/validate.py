"""Checks a nesting result against its request with exact geometry:
every placed part is inside its sheet minus the margin, parts are at least `spacing` apart,
and every requested instance is either placed or reported unplaced.

Usage: python validate.py request.json result.json
"""
import json
import math
import sys

from shapely import affinity
from shapely.geometry import Polygon, box
from shapely.strtree import STRtree


def ring(flat):
      return [(flat[i], flat[i + 1]) for i in range(0, len(flat) - 1, 2)]


def main(req_path, res_path):
      req = json.load(open(req_path))
      res = json.load(open(res_path))
      if not res.get("ok"):
            print("FAIL engine error:", res.get("error"))
            return 1
      parts = {p["id"]: p for p in req["parts"]}
      sheets = {s["id"]: s for s in req["sheets"]}
      spacing = req.get("spacing", 0)
      tol = 1e-3
      errors = []
      placed_count = {}
      total_area = 0
      for si, sheet in enumerate(res["sheets"]):
            s = sheets[sheet["sheetId"]]
            m = s.get("margin", 0)
            inner = box(m - tol, m - tol, s["w"] - m + tol, s["h"] - m + tol)
            geoms = []
            for pl in sheet["placements"]:
                  p = parts[pl["partId"]]
                  poly = Polygon(ring(p["outer"]), [ring(h) for h in p.get("holes", [])]).buffer(0)
                  poly = affinity.rotate(poly, pl["rot"], origin=(0, 0))
                  poly = affinity.translate(poly, pl["x"], pl["y"])
                  geoms.append(poly)
                  total_area += poly.area
                  placed_count[pl["partId"]] = placed_count.get(pl["partId"], 0) + 1
                  if not inner.contains(poly):
                        errors.append(f"sheet {si}: {pl['partId']}#{pl['n']} outside usable area")
            tree = STRtree(geoms)
            for i, g in enumerate(geoms):
                  for j in tree.query(g.buffer(spacing)):
                        j = int(j)
                        if j <= i:
                              continue
                        d = g.distance(geoms[j])
                        if d < spacing - tol:
                              errors.append(f"sheet {si}: parts {i} and {j} gap {d:.3f} < {spacing}")
      unplaced = {u["partId"]: u["count"] for u in res.get("unplaced", [])}
      for pid, p in parts.items():
            if placed_count.get(pid, 0) + unplaced.get(pid, 0) != p["qty"]:
                  errors.append(f"{pid}: placed {placed_count.get(pid, 0)} + unplaced {unplaced.get(pid, 0)} != qty {p['qty']}")
      sheet_area = sum(sheets[s["sheetId"]]["w"] * sheets[s["sheetId"]]["h"] for s in res["sheets"])
      bbox_area = 0
      for pid, p in parts.items():
            r = ring(p["outer"])
            xs, ys = [q[0] for q in r], [q[1] for q in r]
            bbox_area += (max(xs) - min(xs) + spacing) * (max(ys) - min(ys) + spacing) * p["qty"]
      print(f"sheets={res['sheetCount']} yield={res['yield']:.3f} lastUsedW={res['lastSheetUsedW']} "
            f"iters={res['iterations']} ms={res['ms']} unplaced={sum(unplaced.values())} "
            f"(bbox-area lower bound sheets={math.ceil(bbox_area / (sheet_area / max(1, res['sheetCount']))) if res['sheetCount'] else 0})")
      if errors:
            print("FAIL", len(errors), "problems:")
            for e in errors[:20]:
                  print("  ", e)
            return 1
      print("OK")
      return 0


if __name__ == "__main__":
      sys.exit(main(sys.argv[1], sys.argv[2]))
