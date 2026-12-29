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

      static #partLengths = new WeakMap();

      /** the length (mm) and number of outlines and holes that are cut for these parts, and their area (mm2), each times its quantity */
      static cutTotals(parts) {
            const totals = {length: 0, paths: 0, area: 0};
            for(const part of parts) {
                  //kept by its paths, which stay the same object when only the quantity is changed
                  let length = NestGeometry.#partLengths.get(part.d);
                  if(length == null) {
                        length = 0;
                        [part.outer, ...part.holes].forEach((ring, i) => {
                              let exact = 0;
                              try {exact = SVGPathCommander.getTotalLength(part.d[i]) * NestGeometry.unitToMm;} catch(error) { /* use the polygon */ }
                              length += exact > 0 ? exact : NestGeometry.ringPerimeter(ring);
                        });
                        NestGeometry.#partLengths.set(part.d, length);
                  }
                  totals.length += length * part.qty;
                  totals.paths += (1 + part.holes.length) * part.qty;
                  totals.area += part.areaMm2 * part.qty;
            }
            return totals;
      }

      /**
       * The length (mm) round the original shapes, as many times as they're nested. A shape that's been cut into pieces counts
       * as often as its pieces do, without the edges where it's been cut.
       * @param {object[]} original the parts before cutting
       * @param {object[]} parts those that are nested
       */
      static outlineLength(original, parts) {
            return original.reduce((sum, part) => {
                  const pieces = parts.filter(({id, cutFrom}) => (cutFrom ?? id) === part.id);
                  const own = NestGeometry.cutTotals([{...part, qty: 1}]).length, one = NestGeometry.cutTotals(pieces.map(piece => ({...piece, qty: 1}))).length;
                  return sum + (one > 0 ? own * NestGeometry.cutTotals(pieces).length / one : 0);
            }, 0);
      }

      static #outerMostCache = new Map();

      /**
       * The outer-most outlines of an SVG: each shape's outside edge, without its holes and without shapes that sit inside
       * another shape (islands in a counter). Used for install-template pounces, where each letter/logo is cut out of the
       * pounce by its outside edge only.
       * @param {string} svgText normalised SVG text (SVGCutfile's #f_svgFile)
       * @returns {{rings: number[][], lengthsMm: number[], totalLengthMm: number, count: number, bounds: object|null}}
       *   rings in mm ([x0,y0,x1,y1,...], SVG position), lengths from the exact path (curves included)
       */
      static outerMostShapes(svgText) {
            const empty = {rings: [], lengthsMm: [], totalLengthMm: 0, count: 0, bounds: null};
            if(!svgText) return empty;
            if(NestGeometry.#outerMostCache.has(svgText)) return NestGeometry.#outerMostCache.get(svgText);
            let parts;
            try {
                  parts = NestGeometry.partsFromSvg(svgText, {groupIdentical: false}).parts;
            } catch(error) {
                  console.warn("[TamperScript] couldn't read the SVG's outer paths", error);
                  return empty;
            }
            const shapes = parts.map(part => ({part, bounds: NestGeometry.ringBounds(part.outer), area: Math.abs(NestGeometry.ringArea(part.outer))}));
            const insideAnother = (shape) => shapes.some(other => {
                  if(other === shape || other.area <= shape.area) return false;
                  const a = shape.bounds, b = other.bounds;
                  if(a.minX < b.minX || a.minY < b.minY || a.maxX > b.maxX || a.maxY > b.maxY) return false;
                  //the outline is inside the other's outside edge when its points are (two points, for points on the edge)
                  const ring = shape.part.outer;
                  const half = Math.floor(ring.length / 4) * 2;
                  return NestGeometry.pointInRing(ring[0], ring[1], other.part.outer) && NestGeometry.pointInRing(ring[half], ring[half + 1], other.part.outer);
            });
            const k = NestGeometry.unitToMm;
            const kept = shapes.filter(shape => !insideAnother(shape));
            const rings = kept.map(shape => shape.part.outer);
            const lengthsMm = kept.map(shape => {
                  try {
                        const length = SVGPathCommander.getTotalLength(shape.part.d[0]) * k;
                        if(Number.isFinite(length) && length > 0) return length;
                  } catch(error) { /* fall back to the polygon */ }
                  return NestGeometry.ringPerimeter(shape.part.outer);
            });
            let bounds = null;
            for(const shape of kept) {
                  const b = shape.bounds;
                  bounds = bounds ? {minX: Math.min(bounds.minX, b.minX), minY: Math.min(bounds.minY, b.minY), maxX: Math.max(bounds.maxX, b.maxX), maxY: Math.max(bounds.maxY, b.maxY)} : {...b};
            }
            const result = {rings, lengthsMm, totalLengthMm: lengthsMm.reduce((sum, length) => sum + length, 0), count: rings.length, bounds};
            if(NestGeometry.#outerMostCache.size > 10) NestGeometry.#outerMostCache.clear();
            NestGeometry.#outerMostCache.set(svgText, result);
            return result;
      }

      /** even-odd point in polygon ([x0,y0,...]) */
      static pointInRing(x, y, ring) {
            let inside = false;
            const n = ring.length / 2;
            for(let i = 0, j = n - 1; i < n; j = i++) {
                  const xi = ring[i * 2], yi = ring[i * 2 + 1], xj = ring[j * 2], yj = ring[j * 2 + 1];
                  if((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
      }

      static ringPerimeter(ring) {
            let length = 0;
            const n = ring.length / 2;
            for(let i = 0, j = n - 1; i < n; j = i++) length += Math.hypot(ring[i * 2] - ring[j * 2], ring[i * 2 + 1] - ring[j * 2 + 1]);
            return length;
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

      /** angles (degrees, 0..180) the engine may try for a rotation setting ("90", "flip", "none", "45"...) */
      static rotationAngles(rotation) {
            const spec = NestEngineClient.rotationSpec(rotation ?? "90");
            if(spec.mode === "none" || spec.mode === "flip") return [0];
            const angles = [];
            for(let a = 0; a < 180 - 1e-9; a += spec.step) angles.push(a);
            return angles.length ? angles : [0];
      }

      /** {w, h} of the ring's bounding box after rotating it by deg */
      static rotatedSize(ring, deg) {
            const rad = deg * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for(let i = 0; i < ring.length; i += 2) {
                  const x = ring[i] * c - ring[i + 1] * s, y = ring[i] * s + ring[i + 1] * c;
                  if(x < minX) minX = x;
                  if(x > maxX) maxX = x;
                  if(y < minY) minY = y;
                  if(y > maxY) maxY = y;
            }
            return {w: maxX - minX, h: maxY - minY};
      }

      /** true when the part fits a usableW x usableH area (landscape, like the engine's sheets) in an allowed rotation */
      static fitsSheet(part, usableW, usableH, rotation) {
            const W = Math.max(usableW, usableH), H = Math.min(usableW, usableH);
            const tol = 0.01;
            return NestGeometry.rotationAngles(rotation).some(angle => {
                  const size = NestGeometry.rotatedSize(part.outer, angle);
                  return size.w <= W + tol && size.h <= H + tol;
            });
      }

      /** stable key for a shape (same for identical shapes in any position), used to remember its cut lines */
      static shapeSignature(part) {
            return part.holes.length + ":" + Math.round(part.areaMm2) + ":" + Math.round(part.widthMm) + "x" + Math.round(part.heightMm);
      }

      static SUGGEST_METHODS = [["even", "Even joins"], ["offcut", "Full sheet + offcut"]];

      /**
       * Straight cuts (a grid: every cut runs right across the part) so each piece fits one of the sheets.
       * Picks the fewest pieces, then the least sheet area (smaller sheets), then the fewest cuts.
       * @param {number} usableW, usableH the usable sheet area (used when options.sheets is empty)
       * @param {{sheets?: {w:number, h:number}[], method?: "even"|"offcut"}} options
       *   sheets: usable sizes that may be mixed (e.g. 2440x1220 and 3050x1500, less margins); each piece may go on any of them
       *   method: "even" = equal pieces each way; "offcut" = full-sheet pieces, then what's left over as the last piece
       * @returns {number[][]} lines [x1,y1,x2,y2] in mm, relative to the part's bounding box (0,0 = top left)
       */
      static suggestCuts(part, usableW, usableH, rotation, options = {}) {
            const given = options.sheets?.length ? options.sheets : [{w: usableW, h: usableH}];
            //right up to the usable size (the engine places a piece that exactly fills it); landscape like the engine's sheets
            const sheets = given.map(s => ({W: Math.max(s.w, s.h), H: Math.min(s.w, s.h)})).filter(s => s.W > 0 && s.H > 0);
            if(!sheets.length) return [];
            const allow90 = NestGeometry.rotationAngles(rotation).some(a => Math.abs(a - 90) < 1e-6);
            const method = options.method === "offcut" ? "offcut" : "even";
            const w = part.widthMm, h = part.heightMm;

            //the area of the smallest sheet a cw x ch cell fits, or Infinity (each piece nests on its own, so may turn 90 on its own)
            const cellArea = (cw, ch) => {
                  let best = Infinity;
                  for(const s of sheets) {
                        if((cw <= s.W + 0.01 && ch <= s.H + 0.01) || (allow90 && cw <= s.H + 0.01 && ch <= s.W + 0.01)) best = Math.min(best, s.W * s.H);
                  }
                  return best;
            };
            const capsX = new Set(sheets.map(s => s.W)), capsY = new Set(sheets.map(s => s.H));
            if(allow90) sheets.forEach(s => {capsX.add(s.H); capsY.add(s.W);});
            const colOptions = NestGeometry.#splitLength(w, [...capsX], method);
            const rowOptions = NestGeometry.#splitLength(h, [...capsY], method);

            let best = null;
            for(const rows of rowOptions) {
                  for(const cols of colOptions) {
                        const pieces = rows.length * cols.length;
                        if(best && pieces > best.pieces) continue;
                        let area = 0;
                        for(const rh of rows) {
                              for(const cw of cols) {
                                    area += cellArea(cw, rh);
                                    if(area === Infinity) break;
                              }
                              if(area === Infinity) break;
                        }
                        if(area === Infinity) continue;
                        const cuts = rows.length + cols.length;
                        if(!best || pieces < best.pieces || (pieces === best.pieces && (area < best.area - 1 || (Math.abs(area - best.area) <= 1 && cuts < best.cuts)))) {
                              best = {pieces, area, cuts, rows, cols};
                        }
                  }
            }
            if(!best) return [];

            //to 0.01 mm, so a piece cut right at the sheet size stays within fitsSheet's tolerance
            const round = v => Math.round(v * 100) / 100;
            const lines = [];
            let x = 0;
            for(let i = 0; i < best.cols.length - 1; i++) {
                  x += best.cols[i];
                  lines.push([x, -10, x, h + 10].map(round));
            }
            let y = 0;
            for(let j = 0; j < best.rows.length - 1; j++) {
                  y += best.rows[j];
                  lines.push([-10, y, w + 10, y].map(round));
            }
            return lines;
      }

      /**
       * Ways to split a length into segments that each fit one of the capacities: [[segment, ...], ...].
       * even: n equal segments (every n that fits). offcut: full-capacity segments (largest first), then the remainder.
       */
      static #splitLength(total, caps, method) {
            caps = caps.filter(c => c > 0).sort((a, b) => b - a);
            if(!caps.length || !(total > 0)) return [];
            const maxCap = caps[0], minCap = caps[caps.length - 1];
            const maxPieces = Math.min(60, Math.ceil(total / minCap) + 1);
            const out = [];
            if(total <= maxCap) out.push([total]);
            if(method === "even") {
                  for(let n = Math.max(2, Math.ceil(total / maxCap)); n <= maxPieces; n++) out.push(new Array(n).fill(total / n));
                  return out;
            }
            //offcut: multisets of full segments (non-increasing), each followed by the remainder (which must fit a capacity)
            const limit = 4000;
            const walk = (start, used, segments) => {
                  if(out.length >= limit || segments.length >= maxPieces) return;
                  for(let i = start; i < caps.length; i++) {
                        const sum = used + caps[i];
                        if(sum >= total - 0.5) {
                              //(nearly) exactly full: no offcut piece
                              if(sum <= total + 0.5 && segments.length) out.push(segments.concat([total - used]));
                              continue;
                        }
                        const next = segments.concat([caps[i]]);
                        if(total - sum <= maxCap) out.push(next.concat([total - sum]));
                        walk(i, sum, next);
                  }
            };
            walk(0, 0, []);
            return out;
      }

      /**
       * Splits a part along straight cut lines (each extended right across the part). Needs polygonClipping (@require).
       * @param {object} part NestGeometry part
       * @param {number[][]} lines [x1,y1,x2,y2] in mm relative to the part's bounding box
       * @returns {object[]} pieces: NestGeometry parts (id part.id + "c" + n, qty = part.qty, cutFrom = part.id), largest first
       */
      static splitPart(part, lines) {
            if(typeof polygonClipping === "undefined") throw new Error("the polygon-clipping library didn't load");
            const b = NestGeometry.ringBounds(part.outer);
            const toPts = ring => {
                  const pts = [];
                  for(let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
                  return pts;
            };
            let pieces = [[toPts(part.outer)].concat(part.holes.map(toPts))];
            const reach = (b.maxX - b.minX + b.maxY - b.minY) * 4 + 1000;
            for(const line of lines || []) {
                  const x1 = line[0] + b.minX, y1 = line[1] + b.minY, x2 = line[2] + b.minX, y2 = line[3] + b.minY;
                  const len = Math.hypot(x2 - x1, y2 - y1);
                  if(!(len > 1e-6)) continue;
                  //the line, extended, and the two half planes either side of it (as big rectangles)
                  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
                  const ax = x1 - ux * reach, ay = y1 - uy * reach, bx = x1 + ux * reach, by = y1 + uy * reach;
                  const side = s => [[[ax, ay], [bx, by], [bx + nx * reach * s, by + ny * reach * s], [ax + nx * reach * s, ay + ny * reach * s], [ax, ay]]];
                  const next = [];
                  for(const piece of pieces) {
                        for(const s of [1, -1]) {
                              for(const polygon of polygonClipping.intersection(piece, side(s))) next.push(polygon);
                        }
                  }
                  pieces = next;
            }
            const k = NestGeometry.unitToMm;
            const flat = pts => {
                  const ring = [];
                  const n = pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.length - 1 : pts.length;
                  for(let i = 0; i < n; i++) ring.push(pts[i][0], pts[i][1]);
                  return ring;
            };
            const toD = ring => {
                  let d = "";
                  for(let i = 0; i < ring.length; i += 2) d += (i ? "L" : "M") + roundNumber(ring[i] / k, 4) + " " + roundNumber(ring[i + 1] / k, 4);
                  return d + "Z";
            };
            const out = [];
            for(const polygon of pieces) {
                  const outer = flat(polygon[0]);
                  const holes = polygon.slice(1).map(flat).filter(r => r.length >= 6);
                  if(outer.length < 6) continue;
                  let area = Math.abs(NestGeometry.ringArea(outer));
                  for(const h of holes) area -= Math.abs(NestGeometry.ringArea(h));
                  if(area < 1) continue; //slivers under 1 mm²
                  const bounds = NestGeometry.ringBounds(outer);
                  out.push({
                        qty: part.qty,
                        outer,
                        holes,
                        d: [toD(outer)].concat(holes.map(toD)),
                        areaMm2: area,
                        widthMm: bounds.maxX - bounds.minX,
                        heightMm: bounds.maxY - bounds.minY,
                        cutFrom: part.id
                  });
            }
            out.sort((p, q) => q.areaMm2 - p.areaMm2);
            out.forEach((piece, index) => {piece.id = part.id + "c" + index;});
            return out;
      }

      /**
       * Applies stored cut lines to parts: each cut part is replaced by its pieces.
       * @param {object[]} parts NestGeometry parts
       * @param {object} cuts {shapeSignature: [[x1,y1,x2,y2],...]}
       */
      static applyCuts(parts, cuts) {
            if(!cuts || !Object.keys(cuts).length) return parts;
            const out = [];
            for(const part of parts) {
                  const lines = cuts[NestGeometry.shapeSignature(part)];
                  if(!lines || !lines.length) {
                        out.push(part);
                        continue;
                  }
                  try {
                        const pieces = NestGeometry.splitPart(part, lines);
                        if(pieces.length) out.push(...pieces);
                        else out.push(part);
                  } catch(error) {
                        console.warn("[TamperScript nesting] couldn't cut part " + part.id, error);
                        out.push(part);
                  }
            }
            return out;
      }
}
