"""Renders a nesting result to one SVG (sheets stacked) for eyeballing.  Usage: python render.py request.json result.json out.svg"""
import json
import math
import sys


def ring(flat):
      return [(flat[i], flat[i + 1]) for i in range(0, len(flat) - 1, 2)]


def main(req_path, res_path, out_path):
      req = json.load(open(req_path))
      res = json.load(open(res_path))
      parts = {p["id"]: p for p in req["parts"]}
      gap = 60
      y0 = 0
      body = []
      width = 0
      for sheet in res["sheets"]:
            w, h = sheet["w"], sheet["h"]
            width = max(width, w)
            body.append(f'<g transform="translate(0 {y0})"><rect width="{w}" height="{h}" fill="#f4f4f4" stroke="#333" stroke-width="2"/>')
            body.append(f'<line x1="{sheet["usedW"]}" y1="0" x2="{sheet["usedW"]}" y2="{h}" stroke="red" stroke-dasharray="10 6" stroke-width="2"/>')
            for pl in sheet["placements"]:
                  p = parts[pl["partId"]]
                  d = ""
                  for r in [ring(p["outer"])] + [ring(hh) for hh in p.get("holes", [])]:
                        d += "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y in r) + "Z"
                  hue = (hash(pl["partId"]) % 360)
                  body.append(f'<path d="{d}" fill="hsl({hue},60%,60%)" fill-rule="evenodd" stroke="#000" stroke-width="1" '
                              f'transform="translate({pl["x"]} {pl["y"]}) rotate({pl["rot"]})"/>')
            body.append("</g>")
            y0 += h + gap
      svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 {width + 20} {y0 + 20}" width="{(width + 20) / 2}" height="{(y0 + 20) / 2}">' + "".join(body) + "</svg>"
      open(out_path, "w").write(svg)


if __name__ == "__main__":
      main(*sys.argv[1:4])
