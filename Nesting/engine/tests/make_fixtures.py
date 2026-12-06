"""Builds nesting test requests (JSON) into a folder.

Needs: pip install fonttools shapely   (dev only, not used by the engine)
Usage: python make_fixtures.py OUT_DIR
"""
import json
import math
import random
import sys
from pathlib import Path

from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont
from shapely.geometry import Polygon

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def flat(ring):
      return [round(v, 3) for p in ring for v in p]


def request(parts, sheets=None, spacing=6, resolution=2, rotation=None, **extra):
      req = {
            "sheets": sheets or [{"id": "2440x1220", "w": 2440, "h": 1220, "qty": -1, "margin": 10}],
            "spacing": spacing,
            "resolution": resolution,
            "rotation": rotation or {"mode": "step", "step": 90},
            "timeMs": 1500,
            "seed": 1,
            "parts": parts,
      }
      req.update(extra)
      return req


def rect(w, h):
      return [(0, 0), (w, 0), (w, h), (0, h)]


def circle(cx, cy, r, n=64, reverse=False):
      pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
      return pts[::-1] if reverse else pts


def star(r1, r2, n, rng):
      pts = []
      for i in range(2 * n):
            r = (r1 if i % 2 == 0 else r2) * rng.uniform(0.85, 1.15)
            a = math.pi * i / n
            pts.append((r1 * 1.2 + r * math.cos(a), r1 * 1.2 + r * math.sin(a)))
      return pts


def glyph_parts(text, height_mm):
      font = TTFont(FONT)
      gs = font.getGlyphSet()
      cmap = font.getBestCmap()
      upm = font["head"].unitsPerEm
      scale = height_mm / (upm * 0.73)
      parts = []
      for ch in text:
            if ch == " ":
                  continue
            pen = RecordingPen()
            gs[cmap[ord(ch)]].draw(pen)
            contours, cur = [], []
            last = None
            for op, args in pen.value:
                  if op == "moveTo":
                        cur = [args[0]]
                        last = args[0]
                  elif op == "lineTo":
                        cur.append(args[0])
                        last = args[0]
                  elif op == "qCurveTo":
                        # TrueType quadratic spline with implied on-curve points
                        pts = list(args)
                        on_end = pts[-1]
                        offs = pts[:-1]
                        start = last
                        for k, off in enumerate(offs):
                              end = on_end if k == len(offs) - 1 else ((off[0] + offs[k + 1][0]) / 2, (off[1] + offs[k + 1][1]) / 2)
                              for t in [i / 6 for i in range(1, 7)]:
                                    x = (1 - t) ** 2 * start[0] + 2 * (1 - t) * t * off[0] + t * t * end[0]
                                    y = (1 - t) ** 2 * start[1] + 2 * (1 - t) * t * off[1] + t * t * end[1]
                                    cur.append((x, y))
                              start = end
                        last = on_end
                  elif op in ("closePath", "endPath"):
                        if len(cur) >= 3:
                              contours.append([(x * scale, -y * scale) for x, y in cur])
                        cur = []
            polys = [Polygon(c) for c in contours]
            # outer = contained by an even number of others
            outers = []
            for i, p in enumerate(polys):
                  depth = sum(1 for j, q in enumerate(polys) if j != i and q.contains(p.representative_point()) and q.area > p.area)
                  if depth % 2 == 0:
                        outers.append(i)
            for i in outers:
                  holes = [c for j, c in enumerate(contours) if j != i and j not in outers and polys[i].contains(polys[j].representative_point())]
                  parts.append({"id": f"{ch}{len(parts)}", "qty": 1, "outer": flat(contours[i]), "holes": [flat(h) for h in holes]})
      return parts


def main(out):
      out = Path(out)
      out.mkdir(parents=True, exist_ok=True)
      rng = random.Random(7)
      fx = {}
      # four 250x300 blocks: must all fit on one sheet
      fx["blocks4"] = request([{"id": "block", "qty": 4, "outer": flat(rect(250, 300))}])
      # mixed rectangles
      fx["rects"] = request([{"id": f"r{i}", "qty": rng.randint(1, 4), "outer": flat(rect(rng.randint(80, 700), rng.randint(60, 500)))} for i in range(30)])
      # random stars / concave
      fx["stars"] = request([{"id": f"s{i}", "qty": 2, "outer": flat(star(rng.randint(60, 220), rng.randint(25, 80), rng.randint(4, 9), rng))} for i in range(40)])
      # letters with counters, 300 mm tall, two copies of a sign
      letters = glyph_parts("SIGNARAMA SPRINGWOOD", 300)
      for p in letters:
            p["qty"] = 2
      fx["letters"] = request(letters)
      # part-in-part: rings with free holes + small parts that fit in them
      fx["ring"] = request([
            {"id": "ring", "qty": 2, "outer": flat(circle(400, 400, 400)), "holes": [flat(circle(400, 400, 330, reverse=True))]},
            {"id": "sq", "qty": 8, "outer": flat(rect(150, 150))},
      ], sheets=[{"id": "1300x900", "w": 1300, "h": 900, "qty": -1, "margin": 10}])
      # big job: 200+ letters
      big = glyph_parts("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 200)
      for p in big:
            p["qty"] = 6
      fx["big"] = request(big)
      # free rotation
      fx["stars15"] = request(fx["stars"]["parts"], rotation={"mode": "step", "step": 15})
      # too big + limited stock
      fx["limits"] = request([{"id": "huge", "qty": 1, "outer": flat(rect(3000, 1500))}, {"id": "half", "qty": 5, "outer": flat(rect(1200, 1200))}],
                             sheets=[{"id": "2440x1220", "w": 2440, "h": 1220, "qty": 2, "margin": 10}])
      for name, req in fx.items():
            (out / f"{name}.json").write_text(json.dumps(req))
      print("wrote", ", ".join(fx))


if __name__ == "__main__":
      main(sys.argv[1] if len(sys.argv) > 1 else "fixtures")
