"""Writes a test SVG of letter outlines (compound paths with counters), in pt like Illustrator exports.
Usage: python make_test_svg.py TEXT HEIGHT_MM OUT.svg"""
import sys

from make_fixtures import glyph_parts

PT_PER_MM = 72 / 25.4


def main(text, height, out):
      height = float(height)
      parts = glyph_parts(text, float(height))
      x_off = 0
      paths = []
      for p in parts:
            rings = [p["outer"]] + p["holes"]
            xs = p["outer"][0::2]
            minx = min(xs)
            d = ""
            for r in rings:
                  pts = [((r[i] - minx + x_off) * PT_PER_MM, (r[i + 1] + height) * PT_PER_MM) for i in range(0, len(r), 2)]
                  d += "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in pts) + "Z"
            paths.append(f'<path d="{d}" fill="#000"/>')
            x_off += max(xs) - minx + 20
      w, h = x_off * PT_PER_MM, height * 1.3 * PT_PER_MM
      svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.1f}pt" height="{h:.1f}pt" viewBox="0 0 {w:.1f} {h:.1f}">'
             + "".join(paths) + "</svg>")
      open(out, "w").write(svg)


if __name__ == "__main__":
      main(*sys.argv[1:4])
