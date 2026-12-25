/**
 * A BillboardModel's flat drawings, as lists of shapes and measures: BillboardViews.toSvg turns them into the menu's 2D drawing (and the layout
 * buttons' pictures), and BillboardDrawings into PDF pages. All in mm, y up from the ground.
 *
 * A view: {title, x0, x1, y0, y1, shapes, measures}
 *   shape: {look, points: [x, y][]} | {look, circle: [x, y], radius} | {look, line: [[x, y], [x, y]]}
 *   measure: {side: "top" | "bottom" | "left" | "right", row: 1.., from, to} along that side of the view
 */
class BillboardViews {
      static #SVG_LOOKS = {
            soil: 'fill="#d9c3a6" stroke="none"', ground: 'stroke="#4d8b31" stroke-width="3" fill="none"', footing: 'fill="#b9b8b2" stroke="#6f6e69"', footingAbove: 'fill="#b9b8b2" fill-opacity="0.45" stroke="#6f6e69" stroke-dasharray="6 4"', post: 'fill="#8e98a5" stroke="#38414d"', plate: 'fill="#59626e" stroke="#262c34"',
            cap: 'fill="#23262b" stroke="none"', frame: 'fill="#c8d6ea" stroke="#345d96"', sign: 'fill="#ffffff" fill-opacity="0.6" stroke="#1c4f9c" stroke-width="1.6"', signEdge: 'fill="#2f6fd6" stroke="#1c4f9c"', join: 'stroke="#e02b20" stroke-width="1.6" stroke-dasharray="7 5" fill="none"',
            screw: 'fill="#e08a00" stroke="none"', cage: 'stroke="#8a4a26" fill="none"'
      };

      static #box(look, x0, x1, y0, y1) {return {look, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]};}

      /** a tube of the frame, its ends cut at 45 degrees where it's mitred */
      static #tube({x0, x1, y0, y1, runsUp, isMitred}, {width}, middleY) {
            if(!isMitred) return BillboardViews.#box("frame", x0, x1, y0, y1);
            const t = runsUp ? x1 - x0 : y1 - y0;
            if(runsUp) return {look: "frame", points: x0 < width / 2 ? [[x0, y0], [x1, y0 + t], [x1, y1 - t], [x0, y1]] : [[x0, y0 + t], [x1, y0], [x1, y1], [x0, y1 - t]]};
            return {look: "frame", points: y0 > middleY ? [[x0, y1], [x1, y1], [x1 - t, y0], [x0 + t, y0]] : [[x0, y0], [x1, y0], [x1 - t, y1], [x0 + t, y1]]};
      }

      /** one side of the sign, straight on from its front */
      static elevation(model, side, {hasGround = true} = {}) {
            const {spec: {posts, frame, footing, baseplate}, posts: [post]} = model, {front, tubes, screws, postSpans} = side, box = BillboardViews.#box, shapes = [], measures = [];
            const face = front ?? {x: 0, y: side.bottom, width: side.frame.width, height: side.frame.height, sheets: null};
            const spans = posts.isOn ? postSpans : [], middles = spans.map(([from, to]) => (from + to) / 2), radius = footing.isOn && posts.isOn ? footing.diameter / 2 : 0;
            const x0 = Math.min(face.x, frame.isOn ? 0 : face.x, ...spans.map(([from]) => from)), x1 = Math.max(face.x + face.width, frame.isOn ? side.frame.width : 0, ...spans.map(([, to]) => to));
            const low = posts.isOn ? Math.min(0, post.bottom) : 0, wide = Math.max(200, (x1 - x0) * 0.08), out = [Math.min(x0, ...middles.map(at => at - radius)), Math.max(x1, ...middles.map(at => at + radius))];
            if(hasGround) shapes.push(box("soil", out[0] - wide, out[1] + wide, low - 120, 0));
            middles.forEach(at => {
                  if(footing.isOn) shapes.push(box("footing", at - radius, at + radius, -footing.depth, 0));
                  if(footing.isOn && footing.hasCage) [-1, 0, 1].forEach(way => shapes.push({look: "cage", line: [[at + way * radius * 0.65, -footing.depth + 50], [at + way * radius * 0.65, -50]]}));
            });
            if(hasGround) shapes.push({look: "ground", line: [[out[0] - wide, 0], [out[1] + wide, 0]]});
            spans.forEach(([from, to]) => {
                  shapes.push(box("post", from, to, post.bottom, post.top));
                  if(baseplate.isOn) shapes.push(box("plate", (from + to - baseplate.width) / 2, (from + to + baseplate.width) / 2, post.bottom - baseplate.thickness, post.bottom));
                  if(posts.cap !== "welded") shapes.push(box("cap", from, to, post.top, post.top + 5));
            });
            tubes.forEach(tube => shapes.push(BillboardViews.#tube(tube, side.frame, side.bottom + side.frame.height / 2)));
            if(front) {
                  shapes.push(box("sign", front.x, front.x + front.width, front.y, front.y + front.height));
                  front.sheets.columns.forEach(({at}) => shapes.push({look: "join", line: [[front.x + at, front.y], [front.x + at, front.y + front.height]]}));
                  front.sheets.rows.forEach(({at}) => shapes.push({look: "join", line: [[front.x, front.y + at], [front.x + front.width, front.y + at]]}));
            }
            screws.forEach(({x, y}) => shapes.push({look: "screw", circle: [x, y], radius: 7}));

            measures.push({side: "top", row: 1, from: face.x, to: face.x + face.width});
            if(x1 - x0 - face.width > 0.5) measures.push({side: "top", row: 2, from: x0, to: x1});
            measures.push({side: "left", row: 1, from: face.y, to: face.y + face.height});
            if(posts.isOn && Math.abs(face.y) > 0.5) measures.push({side: "left", row: 1, from: 0, to: face.y});
            if(posts.isOn && Math.abs(face.y) > 0.5) measures.push({side: "left", row: 2, from: 0, to: model.top});
            if(posts.isOn) measures.push({side: "right", row: footing.isOn ? 2 : 1, from: post.bottom, to: post.top});
            if(footing.isOn && middles.length) measures.push({side: "right", row: 1, from: -footing.depth, to: 0}, {side: "bottom", row: 1, from: middles[0] - radius, to: middles[0] + radius});
            return {title: model.hasCorner ? "Side " + side.name : "Front", x0: out[0] - (hasGround ? wide : 0), x1: out[1] + (hasGround ? wide : 0), y0: low - (hasGround ? 120 : 0), y1: model.top, shapes, measures};
      }

      /** the frame alone, with where its uprights and bars go: to their near edges, from the left and the bottom */
      static frame(side) {
            const {frame: {width, height}, bottom, tubes} = side, shapes = tubes.map(tube => BillboardViews.#tube(tube, side.frame, bottom + height / 2)).map(shape => ({...shape, points: shape.points.map(([x, y]) => [x, y - bottom])}));
            const starts = (kind, key, from) => [...new Set(tubes.filter(tube => tube.kind === kind).map(tube => roundNumber(tube[key] - from, 1)))].sort((a, b) => a - b);
            const measures = [{side: "top", row: 1, from: 0, to: width}, {side: "left", row: 1, from: 0, to: height}];
            starts("vertical", "x0", 0).forEach((at, i) => measures.push({side: "bottom", row: i + 1, from: 0, to: at}));
            starts("horizontal", "y0", bottom).forEach((at, i) => measures.push({side: "right", row: i + 1, from: 0, to: at}));
            return {title: "Frame, side " + side.name, x0: 0, x1: width, y0: 0, y1: height, shapes, measures};
      }

      /** from above, the front towards the bottom */
      static plan(model, {hasMeasures = true, hasFootings = true} = {}) {
            const {spec: {posts, frame, footing, baseplate}, sides, overall} = model, shapes = [], measures = [];
            const place = (look, side, x0, x1, z0, z1) => shapes.push({look, points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => {
                  const [atX, atZ] = BillboardModel.toWhole(side, x, z);
                  return [atX, -atZ];
            })});
            const out = {x0: overall.x0, x1: overall.x1, z0: overall.z0, z1: overall.z1};
            if(posts.isOn) model.posts.forEach(({x0, x1, z0, z1}) => {
                  const middle = [(x0 + x1) / 2, -(z0 + z1) / 2], isTurned = Math.abs(x1 - x0 - posts.width) > 0.01;
                  if(footing.isOn && hasFootings) {
                        shapes.unshift({look: "footingAbove", circle: middle, radius: footing.diameter / 2});
                        Object.assign(out, {x0: Math.min(out.x0, middle[0] - footing.diameter / 2), x1: Math.max(out.x1, middle[0] + footing.diameter / 2), z0: Math.min(out.z0, -middle[1] - footing.diameter / 2), z1: Math.max(out.z1, -middle[1] + footing.diameter / 2)});
                  }
                  if(baseplate.isOn && !footing.isOn && hasFootings) {
                        const [w, l] = isTurned ? [baseplate.length, baseplate.width] : [baseplate.width, baseplate.length];
                        shapes.push(BillboardViews.#box("plate", middle[0] - w / 2, middle[0] + w / 2, middle[1] - l / 2, middle[1] + l / 2));
                  }
                  shapes.push(BillboardViews.#box("post", x0, x1, -z1, -z0));
            });
            sides.forEach(side => {
                  if(frame.isOn) place("frame", side, 0, side.frame.width, -side.depth, 0);
                  [side.front, side.back].filter(Boolean).forEach(({x, width, z0, z1}) => place("signEdge", side, x, x + width, z0, z1));
            });
            if(hasMeasures) {
                  measures.push({side: "bottom", row: 1, from: overall.x0, to: overall.x1}, {side: "right", row: 1, from: -overall.z1, to: -overall.z0});
                  if(posts.isOn && model.postCount > 1) measures.push({side: "bottom", row: 2, from: (model.posts[0].x0 + model.posts[0].x1) / 2, to: (model.posts[1].x0 + model.posts[1].x1) / 2});
            }
            return {title: "From above", x0: out.x0, x1: out.x1, y0: -out.z1, y1: -out.z0, shapes, measures};
      }

      /** where a measure goes, each row this far out: {from: [x, y], to: [x, y], text} and the edge it's taken from */
      static placeMeasure({x0, x1, y0, y1}, {side, row, from, to}, rowMm) {
            const out = row * rowMm, isLevel = side === "top" || side === "bottom", at = {top: y1 + out, bottom: y0 - out, left: x0 - out, right: x1 + out}[side];
            return {isLevel, from: isLevel ? [from, at] : [at, from], to: isLevel ? [to, at] : [at, to], text: String(roundNumber(Math.abs(to - from), 1))};
      }

      // ----- the menu's drawing -----

      /** the front, side B when there is one, and from above under them. @returns {string} markup in mm, y down, for a DragZoomSVG's group */
      static toSvg(model, {hasGround = true} = {}) {
            const views = model.sides.map(side => BillboardViews.elevation(model, side, {hasGround})), above = BillboardViews.plan(model), size = Math.max(...views.map(({x0, x1, y0, y1}) => Math.max(x1 - x0, y1 - y0))), across = views.reduce((sum, {x0, x1}) => sum + x1 - x0, 0), row = Math.max(size * 0.085, across * 0.062), gap = row * 5.5;
            let left = 0;
            const [first] = views, parts = views.map(view => {
                  const markup = BillboardViews.#svgView(view, left - view.x0, 0, row);
                  left += view.x1 - view.x0 + gap;
                  return markup;
            });
            parts.push(BillboardViews.#svgView(above, -above.x0 + (first.x1 - first.x0 - (above.x1 - above.x0)) / 2, -first.y0 + gap + above.y1, row));
            return parts.join("");
      }

      /** the top view alone, for a layout button. The thin sign is drawn thicker, so it can be seen */
      static thumbnail(model) {
            const view = BillboardViews.plan(model, {hasMeasures: false, hasFootings: false}), w = view.x1 - view.x0, h = view.y1 - view.y0, edge = Math.max(w, h) * 0.06;
            return '<svg viewBox="' + [view.x0 - edge, -view.y1 - edge, w + 2 * edge, h + 2 * edge].map(value => roundNumber(value, 1)).join(" ") + '" aria-hidden="true">'
                  + view.shapes.map(({look, points}) => '<polygon class="bb-' + look + '" points="' + points.map(([x, y]) => roundNumber(x, 1) + "," + roundNumber(-y, 1)).join(" ") + '"/>').join("") + "</svg>";
      }

      static #svgView(view, dx, dy, row) {
            const f = (value) => roundNumber(value, 2), at = ([x, y]) => [f(x + dx), f(dy - y)], hold = 'vector-effect="non-scaling-stroke"';
            const shapes = view.shapes.map(({look, points, circle, radius, line}) => {
                  const style = hold + " " + BillboardViews.#SVG_LOOKS[look];
                  if(points) return '<polygon points="' + points.map(point => at(point).join(",")).join(" ") + '" ' + style + "/>";
                  if(circle) return '<circle cx="' + at(circle)[0] + '" cy="' + at(circle)[1] + '" r="' + f(radius) + '" ' + style + "/>";
                  const [[x1, y1], [x2, y2]] = line.map(at);
                  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" ' + style + "/>";
            });
            const tick = row * 0.16;
            const text = (string, x, y, extra = "") => '<text x="' + f(x) + '" y="' + f(y) + '" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" fill="#111417" stroke="#ffffff" stroke-width="4" paint-order="stroke" ' + hold + " " + extra + ">" + string + "</text>";
            const measures = view.measures.map(measure => {
                  const {isLevel, from, to, text: label} = BillboardViews.placeMeasure(view, measure, row), [x1, y1] = at(from), [x2, y2] = at(to), line = (a, b, c, d) => '<line x1="' + f(a) + '" y1="' + f(b) + '" x2="' + f(c) + '" y2="' + f(d) + '" stroke="#30353c" fill="none" ' + hold + "/>";
                  const ends = [[x1, y1], [x2, y2]].map(([x, y]) => isLevel ? line(x, y - tick, x, y + tick) : line(x - tick, y, x + tick, y)).join("");
                  const x = (x1 + x2) / 2, y = (y1 + y2) / 2;
                  return '<g data-tsvg-measurement="1">' + line(x1, y1, x2, y2) + ends + text(label, x, y, isLevel ? "" : 'transform="rotate(-90 ' + f(x) + " " + f(y) + ')"') + "</g>";
            });
            const rows = Math.max(0, ...view.measures.filter(({side}) => side === "top").map(measure => measure.row));
            const title = '<g data-tsvg-measurement="1">' + text(view.title, (view.x0 + view.x1) / 2 + dx, dy - view.y1 - (rows + 0.9) * row, 'font-weight="700"') + "</g>";
            return shapes.join("") + measures.join("") + title;
      }
}
