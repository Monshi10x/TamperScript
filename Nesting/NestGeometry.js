/**
 * SVG -> nesting parts.
 *
 * Takes a TamperScript SVG (normalised by svg_normalizeImportedSvg: 1 user unit = 1 pt, transforms baked) and returns
 * one part per outer shape, with its holes, as flattened polygons in mm for the nesting engine (Nesting/engine).
 * Each part also keeps its original path data (SVG units) so layouts and cut files are drawn from the real curves.
 *
 * Outer/hole roles come from svg_formatCompoundPaths (a subpath is a hole when it sits inside an odd number of the
 * others), the same rule the rest of the SVG tools use.
 */
class NestGeometry {
      /** max distance (mm) between a curve and its flattened polygon */
      static flattenToleranceMm = 0.25;
      /** Douglas-Peucker tolerance (mm) after flattening */
      static simplifyToleranceMm = 0.2;
      /** shapes whose outline points all match within this distance (mm) are treated as identical parts */
      static identicalToleranceMm = 0.3;

      static #cache = new Map();

      /** mm per SVG user unit (1 pt) */
      static get unitToMm() {return svg_pixelToMM(1);}

      /**
       * @param {string} svgText normalised SVG text (SVGCutfile's #f_svgFile)
       * @param {{groupIdentical?: boolean}} options
       * @returns {{parts: NestPart[], shapeCount: number, totalAreaMm2: number}}
       *   NestPart = {id, qty, outer:number[], holes:number[][], d:string[] (outer first, SVG units), areaMm2, widthMm, heightMm}
       */
      static partsFromSvg(svgText, options = {}) {
            const groupIdentical = options.groupIdentical !== false;
            const cacheKey = (groupIdentical ? "g:" : "s:") + svgText;
            if(NestGeometry.#cache.has(cacheKey)) return NestGeometry.#cache.get(cacheKey);

            const svg = svg_makeFromString(svgText);
            svg_convertShapesToPaths(svg);
            svg_formatCompoundPaths(svg);

            const k = NestGeometry.unitToMm;
            const outers = Array.from(svg.querySelectorAll(".outerPath"));
            const inners = Array.from(svg.querySelectorAll(".innerPath"));
            const holesByOuter = new Map();
            for(const inner of inners) {
                  const parentId = inner.getAttribute("data-outerPathParent") || inner.getAttribute("data-outerpathparent");
                  if(!parentId) continue;
                  if(!holesByOuter.has(parentId)) holesByOuter.set(parentId, []);
                  holesByOuter.get(parentId).push(inner.getAttribute("d") || "");
            }

            const parts = [];
            //candidates for "identical" grouping, bucketed by point counts
            const byKey = new Map();
            let shapeCount = 0;
            let totalAreaMm2 = 0;
            for(const outer of outers) {
                  const outerD = outer.getAttribute("d") || "";
                  const outerRing = NestGeometry.ringFromPathData(outerD, k);
                  if(outerRing.length < 6) continue;
                  const holeDs = holesByOuter.get(outer.id) || [];
                  const holeRings = holeDs.map(d => NestGeometry.ringFromPathData(d, k)).filter(r => r.length >= 6);

                  const bbox = NestGeometry.ringBounds(outerRing);
                  let area = Math.abs(NestGeometry.ringArea(outerRing));
                  for(const h of holeRings) area -= Math.abs(NestGeometry.ringArea(h));
                  area = Math.max(0, area);
                  shapeCount++;
                  totalAreaMm2 += area;

                  if(groupIdentical) {
                        const key = holeRings.length + ":" + Math.round(area / 100);
                        const bucket = (byKey.get(key) || []).concat(byKey.get(holeRings.length + ":" + (Math.round(area / 100) - 1)) || [], byKey.get(holeRings.length + ":" + (Math.round(area / 100) + 1)) || []);
                        const existing = bucket.find(candidate => NestGeometry.#sameShape(candidate, outerRing, holeRings, bbox, area));
                        if(existing) {
                              existing.qty++;
                              continue;
                        }
                        const part = NestGeometry.#makePart(parts.length, outerRing, holeRings, outerD, holeDs, area, bbox);
                        if(!byKey.has(key)) byKey.set(key, []);
                        byKey.get(key).push(part);
                        parts.push(part);
                  } else {
                        parts.push(NestGeometry.#makePart(parts.length, outerRing, holeRings, outerD, holeDs, area, bbox));
                  }
            }

            const result = {parts, shapeCount, totalAreaMm2};
            if(NestGeometry.#cache.size > 10) NestGeometry.#cache.clear();
            NestGeometry.#cache.set(cacheKey, result);
            return result;
      }

      static #makePart(index, outerRing, holeRings, outerD, holeDs, area, bbox) {
            return {
                  id: "p" + index,
                  qty: 1,
                  outer: outerRing,
                  holes: holeRings,
                  d: [outerD].concat(holeDs),
                  areaMm2: area,
                  widthMm: bbox.maxX - bbox.minX,
                  heightMm: bbox.maxY - bbox.minY
            };
      }

      /**
       * Same shape up to a translation: same size, area and hole count, and every vertex of each outline lies within
       * a small distance of the other outline (point counts may differ after simplification).
       */
      static #sameShape(part, outerRing, holeRings, bbox, area) {
            const tol = NestGeometry.identicalToleranceMm;
            if(part.holes.length !== holeRings.length) return false;
            if(Math.abs(part.widthMm - (bbox.maxX - bbox.minX)) > tol || Math.abs(part.heightMm - (bbox.maxY - bbox.minY)) > tol) return false;
            if(Math.abs(part.areaMm2 - area) > Math.max(1, area * 0.005)) return false;
            const own = NestGeometry.ringBounds(part.outer);
            const dx = own.minX - bbox.minX, dy = own.minY - bbox.minY;
            const near = tol + NestGeometry.simplifyToleranceMm * 2;
            const shifted = (rings, ox, oy) => rings.map(r => r.map((v, i) => v + (i % 2 ? oy : ox)));
            const a = [part.outer].concat(part.holes);
            const b = shifted([outerRing].concat(holeRings), dx, dy);
            return NestGeometry.#verticesNear(a, b, near) && NestGeometry.#verticesNear(b, a, near);
      }

      /** every vertex of rings a is within dist of some edge of rings b */
      static #verticesNear(a, b, dist) {
            const d2 = dist * dist;
            for(const ring of a) {
                  for(let i = 0; i < ring.length; i += 2) {
                        const px = ring[i], py = ring[i + 1];
                        let ok = false;
                        for(const other of b) {
                              const n = other.length / 2;
                              for(let j = 0, k = n - 1; j < n && !ok; k = j++) {
                                    const ax = other[k * 2], ay = other[k * 2 + 1], bx = other[j * 2], by = other[j * 2 + 1];
                                    const ex = bx - ax, ey = by - ay;
                                    const len2 = ex * ex + ey * ey;
                                    let t = len2 > 0 ? ((px - ax) * ex + (py - ay) * ey) / len2 : 0;
                                    t = Math.max(0, Math.min(1, t));
                                    const qx = ax + t * ex - px, qy = ay + t * ey - py;
                                    if(qx * qx + qy * qy <= d2) ok = true;
                              }
                              if(ok) break;
                        }
                        if(!ok) return false;
                  }
            }
            return true;
      }

      /**
       * Flattens one subpath (path data in SVG units) into a polygon in mm: [x0,y0,x1,y1,...] (not closed).
       * Curves (incl. arcs, via SVGPathCommander.pathToCurve) are subdivided to flattenToleranceMm, then simplified.
       */
      static ringFromPathData(d, unitToMm = NestGeometry.unitToMm) {
            if(!d) return [];
            let segments;
            try {
                  segments = SVGPathCommander.pathToCurve(d);
            } catch(error) {
                  console.warn("[TamperScript nesting] couldn't read path", error);
                  return [];
            }
            const tol = NestGeometry.flattenToleranceMm / unitToMm;
            const pts = [];
            let cx = 0, cy = 0;
            for(const seg of segments) {
                  const cmd = seg[0];
                  if(cmd === "M") {
                        if(pts.length) break; //one subpath only (callers pass split subpaths)
                        cx = seg[1]; cy = seg[2];
                        pts.push(cx, cy);
                  } else if(cmd === "L") {
                        cx = seg[1]; cy = seg[2];
                        pts.push(cx, cy);
                  } else if(cmd === "C") {
                        NestGeometry.#flattenCubic(cx, cy, seg[1], seg[2], seg[3], seg[4], seg[5], seg[6], tol, pts, 0);
                        cx = seg[5]; cy = seg[6];
                  } else if(cmd === "Q") {
                        //quadratic -> cubic
                        const c1x = cx + (2 / 3) * (seg[1] - cx), c1y = cy + (2 / 3) * (seg[2] - cy);
                        const c2x = seg[3] + (2 / 3) * (seg[1] - seg[3]), c2y = seg[4] + (2 / 3) * (seg[2] - seg[4]);
                        NestGeometry.#flattenCubic(cx, cy, c1x, c1y, c2x, c2y, seg[3], seg[4], tol, pts, 0);
                        cx = seg[3]; cy = seg[4];
                  }
            }
            //to mm, drop the closing duplicate
            const ring = [];
            for(let i = 0; i < pts.length; i += 2) {
                  const x = pts[i] * unitToMm, y = pts[i + 1] * unitToMm;
                  const n = ring.length;
                  if(n >= 2 && Math.abs(ring[n - 2] - x) < 1e-6 && Math.abs(ring[n - 1] - y) < 1e-6) continue;
                  ring.push(x, y);
            }
            const n = ring.length;
            if(n >= 4 && Math.abs(ring[0] - ring[n - 2]) < 1e-6 && Math.abs(ring[1] - ring[n - 1]) < 1e-6) ring.length = n - 2;
            return NestGeometry.simplifyRing(ring, NestGeometry.simplifyToleranceMm);
      }

      static #flattenCubic(x0, y0, x1, y1, x2, y2, x3, y3, tol, out, depth) {
            //flat enough when both control points are within tol of the chord
            const dx = x3 - x0, dy = y3 - y0;
            const len = Math.hypot(dx, dy);
            let d1, d2;
            if(len < 1e-12) {
                  d1 = Math.hypot(x1 - x0, y1 - y0);
                  d2 = Math.hypot(x2 - x0, y2 - y0);
            } else {
                  d1 = Math.abs((x1 - x0) * dy - (y1 - y0) * dx) / len;
                  d2 = Math.abs((x2 - x0) * dy - (y2 - y0) * dx) / len;
            }
            if(depth >= 12 || Math.max(d1, d2) <= tol) {
                  out.push(x3, y3);
                  return;
            }
            const x01 = (x0 + x1) / 2, y01 = (y0 + y1) / 2;
            const x12 = (x1 + x2) / 2, y12 = (y1 + y2) / 2;
            const x23 = (x2 + x3) / 2, y23 = (y2 + y3) / 2;
            const xa = (x01 + x12) / 2, ya = (y01 + y12) / 2;
            const xb = (x12 + x23) / 2, yb = (y12 + y23) / 2;
            const xm = (xa + xb) / 2, ym = (ya + yb) / 2;
            NestGeometry.#flattenCubic(x0, y0, x01, y01, xa, ya, xm, ym, tol, out, depth + 1);
            NestGeometry.#flattenCubic(xm, ym, xb, yb, x23, y23, x3, y3, tol, out, depth + 1);
      }

      /** Douglas-Peucker on a closed ring [x,y,...]; keeps at least 3 points */
      static simplifyRing(ring, tol) {
            const n = ring.length / 2;
            if(n <= 4 || !(tol > 0)) return ring;
            //split the ring at the point farthest from point 0, simplify both halves
            let far = 0, farD = -1;
            for(let i = 1; i < n; i++) {
                  const d = Math.hypot(ring[i * 2] - ring[0], ring[i * 2 + 1] - ring[1]);
                  if(d > farD) {farD = d; far = i;}
            }
            const keep = new Uint8Array(n);
            keep[0] = 1;
            keep[far] = 1;
            const stack = [[0, far], [far, n]];
            const px = (i) => ring[(i % n) * 2], py = (i) => ring[(i % n) * 2 + 1];
            while(stack.length) {
                  const [a, b] = stack.pop();
                  if(b - a < 2) continue;
                  const ax = px(a), ay = py(a), bx = px(b), by = py(b);
                  const dx = bx - ax, dy = by - ay;
                  const len2 = dx * dx + dy * dy;
                  let idx = -1, maxD = -1;
                  for(let i = a + 1; i < b; i++) {
                        let t = len2 > 0 ? ((px(i) - ax) * dx + (py(i) - ay) * dy) / len2 : 0;
                        t = Math.max(0, Math.min(1, t));
                        const d = Math.hypot(ax + t * dx - px(i), ay + t * dy - py(i));
                        if(d > maxD) {maxD = d; idx = i;}
                  }
                  if(maxD > tol) {
                        keep[idx % n] = 1;
                        stack.push([a, idx], [idx, b]);
                  }
            }
            const out = [];
            for(let i = 0; i < n; i++) if(keep[i]) out.push(ring[i * 2], ring[i * 2 + 1]);
            return out.length >= 6 ? out : ring;
      }

      static ringArea(ring) {
            let a = 0;
            const n = ring.length / 2;
            for(let i = 0, j = n - 1; i < n; j = i++) a += (ring[j * 2] + ring[i * 2]) * (ring[j * 2 + 1] - ring[i * 2 + 1]);
            return a / 2;
      }

      static ringBounds(ring) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for(let i = 0; i < ring.length; i += 2) {
                  minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
                  minY = Math.min(minY, ring[i + 1]); maxY = Math.max(maxY, ring[i + 1]);
            }
            return {minX, minY, maxX, maxY};
      }
}
