/**
 * The workshop drawings for a billboard, as a PDF: 3D views, overall sizes, each side's frame with its cut list, the posts and plates, the footings
 * and what's powdercoated. It only draws: the sizes are the BillboardModel's, the pictures BillboardScene's.
 */
class BillboardDrawings extends WorkshopPdf {
      static #LOOKS = {
            soil: {fill: "#e4d5bf"}, ground: {colour: "#4d8b31", width: 0.6}, footing: {fill: "#c4c3bd", colour: "#6f6e69", width: 0.2}, footingAbove: {fill: "#dddcd8", colour: "#6f6e69", width: 0.2}, post: {fill: "#aab2bd", colour: "#38414d", width: 0.25},
            plate: {fill: "#59626e", colour: "#262c34", width: 0.2}, cap: {fill: "#23262b"}, frame: {fill: "#d5e0f0", colour: "#345d96", width: 0.25}, sign: {colour: "#1c4f9c", width: 0.6}, signEdge: {fill: "#2f6fd6", colour: "#1c4f9c", width: 0.2},
            join: {colour: "#e02b20", width: 0.5, dash: [3, 2]}, screw: {fill: "#e08a00"}, cage: {colour: "#8a4a26", width: 0.4}
      };
      static #ROW_MM = 8;
      static #KINDS = {rail: "Top and bottom", end: "Ends", vertical: "Uprights", horizontal: "Cross bars"};

      #model;

      /** @param {{jsPDF: Function, data: object, images: object[], model: BillboardModel}} options data = see ModalBillboard3D's #workshopData */
      constructor({jsPDF, data, images, model}) {
            super({jsPDF, data, product: "Billboard"});
            this.#model = model;
            const [cover, ...others] = images, {frame, posts, footing} = model.spec;
            this._coverPage(cover, "The sign");
            this.#overallPage();
            if(frame.isOn) model.sides.forEach(side => this.#framePage(side));
            if(posts.isOn) this.#postsPage();
            if(footing.isOn) this.#footingsPage();
            if(data.coating.length) this.#coatingPage();
            this.#partsPage();
            others.forEach(image => this._imagePage(image));
            this._finishPages();
      }

      /** draws a BillboardViews view in an area of the page, with room round it for its measures */
      #view(view, {x, y, w, h}, {hasTitle = true, bold = false} = {}) {
            const room = (side) => Math.max(0, ...view.measures.filter(measure => measure.side === side).map(({row}) => row)) * BillboardDrawings.#ROW_MM + 4, [left, right, above, below] = ["left", "right", "top", "bottom"].map(room), top = hasTitle ? 7 : 0;
            if(hasTitle) this._text(view.title, x + w / 2, y + 4, {size: 11, bold: true, align: "center"});
            const frame = this._frame({x: x + left, y: y + above + top, w: w - left - right, h: h - above - below - top}, {x1: view.x0, x2: view.x1, y1: view.y0, y2: view.y1}), at = ([px, py]) => [frame.X(px), frame.Y(py)];
            view.shapes.forEach(({look, points, circle, radius, line}) => {
                  const style = BillboardDrawings.#LOOKS[look];
                  if(points) this._polygon(points.map(at), style);
                  else if(circle) this._circle(at(circle), Math.max(0.5, radius * frame.scale), style);
                  else this._line(...line.map(at), style);
            });
            view.measures.forEach(measure => {
                  const {from, to, text} = BillboardViews.placeMeasure(view, measure, BillboardDrawings.#ROW_MM / frame.scale);
                  this._dimension(at(from), at(to), text, {bold});
            });
            return frame;
      }

      #overallPage() {
            const {width, margin, top} = WorkshopPdf.PAGE, model = this.#model, views = model.sides.map(side => BillboardViews.elevation(model, side)), wide = width - 2 * margin, each = (wide - 12 * (views.length - 1)) / views.length;
            this._addPage("Overall sizes", this._data.layout);
            views.forEach((view, i) => this.#view(view, {x: margin + i * (each + 12), y: top, w: each, h: 158}, {bold: true}));
            this.#view(BillboardViews.plan(model), {x: margin, y: top + 162, w: wide * 0.56, h: 88});
            const x = margin + wide * 0.6;
            this._y = top + 166;
            this._heading("Check first", x);
            const notes = this._data.notes.length ? this._data.notes : ["Nothing stands out."];
            notes.forEach(text => {this._y += this._text("- " + text, x, this._y, {size: 9.5, width: wide * 0.4}) + 1.5;});
            this._y += 3;
            this._text("Red dashes = joins between sheets. Orange dots = tek screws.", x, this._y, {size: 8.5, colour: "#555555"});
      }

      #framePage(side) {
            const {width, margin, top} = WorkshopPdf.PAGE, {spec: {frame}} = this.#model;
            this._addPage("Frame" + (this.#model.hasCorner ? ", side " + side.name : ""), this._data.frameMaterial);
            this.#view(BillboardViews.frame(side), {x: margin, y: top, w: 250, h: 236}, {hasTitle: false, bold: true});
            this._text("Uprights are measured to their left edge, cross bars to their bottom edge. Seen from the front.", margin, 276, {size: 9, colour: "#555555"});
            const x = margin + 262, w = width - margin - x;
            this._y = top;
            this._heading("Cut list", x);
            const cuts = BillboardModel.cutList(side), columns = [0, 14, 44, 72];
            [["Qty", "Length", "Cut", "For"], ...cuts.map(({count, length, cut, kind}) => ["x " + count, this._f(length) + " mm", cut, BillboardDrawings.#KINDS[kind]])].forEach((row, i) => {
                  row.forEach((text, j) => this._text(text, x + columns[j], this._y, {size: 10, bold: !i || j < 2}));
                  this._y += 2;
                  this._line([x, this._y], [x + w, this._y], {colour: i ? "#d3d6da" : "#444444", width: 0.2});
                  this._y += 5;
            });
            this._text("Total " + this._f(BillboardModel.tubeLength(side) / 1000, 2) + " m of " + this._data.frameMaterial + ". Mitred lengths are to the long point.", x, this._y, {size: 8.5, colour: "#555555", width: w});
            this._y += 14;
            this._heading("Putting it together", x);
            const lines = [
                  frame.isQubelok ? "Push together with Qubelok plastic joiners." : "Weld every joint all round, then grind the front flat so the sheet sits on it.",
                  ...(this.#model.isWeldedIn ? ["The posts are the frame's ends: weld the rails and cross bars straight to them."] : frame.isWelded ? ["Weld the frame to the front of the posts."] : side.screws.length ? ["Fix to the posts with " + this._count(side.screws.length, "tek screw") + ", through the frame."] : []),
                  "Check the diagonals: both " + this._f(Math.hypot(side.frame.width, side.frame.height), 0) + " mm."
            ];
            lines.forEach(text => {this._y += this._text(text, x, this._y, {size: 9.5, width: w}) + 2;});
      }

      #postsPage() {
            const {margin, top} = WorkshopPdf.PAGE, model = this.#model, {spec: {posts, baseplate}, posts: [{length}], postCount} = model;
            this._addPage("Posts" + (baseplate.isOn ? " and baseplates" : ""), this._data.postMaterial);
            this._heading("Posts");
            this._table([{title: "Item", width: 62}, {title: "Material", width: 100}, {title: "Qty", width: 20, align: "right"}, {title: "Length", width: 32, align: "right"}, {title: "Top", width: 60}, {title: "Notes", width: 122}],
                  [["Post", this._data.postMaterial, String(postCount), this._f(length) + " mm", this._data.capText, "Cut square at both ends"]], "Posts");
            this._y += 8;
            const y = this._y, post = {x0: 0, x1: length, y0: 0, y1: posts.width, measures: [{side: "top", row: 1, from: 0, to: length}, {side: "left", row: 1, from: 0, to: posts.width}], shapes: [{look: "post", points: [[0, 0], [length, 0], [length, posts.width], [0, posts.width]]}], title: "Post, lying down"};
            const {footing} = model.spec, marks = [[-model.posts[0].bottom, "Ground level"], ...model.sides.slice(0, 1).map(side => [side.bottom - model.posts[0].bottom, "Bottom of the " + (model.spec.frame.isOn ? "frame" : "sign")])].filter(([at]) => at > 1 && at < length - 1);
            marks.forEach(([at], i) => {
                  post.shapes.push({look: "join", line: [[at, -posts.width * 0.2], [at, posts.width * 1.2]]});
                  post.measures.push({side: "bottom", row: i + 1, from: 0, to: at});
            });
            const frame = this.#view(post, {x: margin, y, w: 396, h: 78}, {bold: true});
            marks.forEach(([at, text]) => this._text(text, frame.X(at) + 2, frame.Y(posts.width) - 1.5, {size: 8.5, colour: "#c11f0e"}));
            if(!baseplate.isOn) return;
            const {width, length: long, thickness, holes, holeDiameter} = baseplate, places = BillboardScene.holePlaces(baseplate), box = (look, w, l) => ({look, points: [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]});
            const measures = [{side: "top", row: 2, from: -width / 2, to: width / 2}, {side: "left", row: 2, from: -long / 2, to: long / 2}];
            const spread = (i) => [...new Set(places.map(place => roundNumber(place[i], 2)))].sort((a, b) => a - b), [us, vs] = [spread(0), spread(1)];
            if(us.length > 1) measures.push({side: "top", row: 1, from: us[0], to: us.at(-1)});
            if(vs.length > 1) measures.push({side: "left", row: 1, from: vs[0], to: vs.at(-1)});
            const plate = {title: "Baseplate, from above", x0: -width / 2, x1: width / 2, y0: -long / 2, y1: long / 2, measures, shapes: [box("frame", width, long), box("post", posts.width, posts.depth), ...places.map(circle => ({look: "cap", circle, radius: holeDiameter / 2}))]};
            const below = top + 118;
            this.#view(plate, {x: margin, y: below, w: 180, h: 132}, {bold: true});
            const x = margin + 200;
            this._y = below;
            this._heading("Baseplates", x);
            [postCount + " of " + this._data.plateMaterial + ", " + width + " x " + long + " x " + thickness + " mm.", holes ? "Each with " + this._count(holes, "hole") + ", " + this._f(holeDiameter) + " mm." : "No holes.", "Weld the post in the middle, all round, square to the plate.",
                  footing.isOn ? "The plates are buried in the footings." : "The plates sit on the ground and are bolted down."].forEach(text => {this._y += this._text(text, x, this._y, {size: 10, width: 180}) + 2;});
      }

      #footingsPage() {
            const {margin, top} = WorkshopPdf.PAGE, model = this.#model, {spec: {footing, baseplate, posts}, posts: list, postCount} = model, {depth, diameter, hasCage} = footing, radius = diameter / 2, up = Math.min(400, model.top * 0.3);
            this._addPage("Footings", this._count(postCount, "footing"));
            const box = (look, x0, x1, y0, y1) => ({look, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]}), w = posts.isOn ? posts.width : 0, bottom = posts.isOn ? list[0].bottom : 0, wide = radius + diameter * 0.45;
            const view = {
                  title: "One footing, cut through", x0: -wide, x1: wide, y0: -depth - 100, y1: up,
                  shapes: [box("soil", -wide, wide, -depth - 100, 0), box("footing", -radius, radius, -depth, 0), ...(hasCage ? [-1, 1].map(way => ({look: "cage", line: [[way * radius * 0.65, -depth + 50], [way * radius * 0.65, -50]]})) : []),
                        ...(posts.isOn ? [box("post", -w / 2, w / 2, bottom, up)] : []), ...(baseplate.isOn ? [box("plate", -baseplate.width / 2, baseplate.width / 2, bottom - baseplate.thickness, bottom)] : []), {look: "ground", line: [[-wide, 0], [wide, 0]]}],
                  measures: [{side: "right", row: 1, from: -depth, to: 0}, {side: "bottom", row: 1, from: -radius, to: radius}]
            };
            this.#view(view, {x: margin, y: top, w: 170, h: 150}, {bold: true});
            this.#view({...BillboardViews.plan(model), title: "Where they go, from above (front at the bottom)"}, {x: margin + 186, y: top, w: 210, h: 150}, {bold: true});
            this._y = top + 160;
            this._heading("Setting out");
            const [first] = list;
            this._table([{title: "Post", width: 40}, {title: "Across from post 1", width: 70, align: "right"}, {title: "Back from post 1", width: 70, align: "right"}, {title: "Hole", width: 90}, {title: "Concrete", width: 126}],
                  list.map((post, i) => [String(i + 1), this._f((post.x0 + post.x1 - first.x0 - first.x1) / 2) + " mm", this._f((first.z0 + first.z1 - post.z0 - post.z1) / 2) + " mm", diameter + " mm wide x " + depth + " mm deep", this._f(model.concreteVolume, 3) + " m\u00b3"]), "Footings");
            this._text("Middle to middle. All together " + this._f(model.concreteVolume * postCount, 3) + " m\u00b3, about " + Math.ceil(model.concreteBags) + " bags of " + BillboardModel.BAG_KG + " kg. " + this._data.concreteText, margin, this._y + 6, {size: 9.5});
      }

      #coatingPage() {
            const {coating, finishText} = this._data, {margin, width} = WorkshopPdf.PAGE, sum = coating.reduce((total, {sqm}) => total + sqm, 0);
            this._addPage("Powdercoating", finishText);
            this._table([{title: "Part", width: 76}, {title: "Qty", width: 20, align: "right"}, {title: "Charged size", width: 74}, {title: "Area", width: 36, align: "right"}, {title: "How it's worked out", width: 190}],
                  [...coating.map(({part, count, width: w, height: h, sqm, text}) => [part.charAt(0).toUpperCase() + part.slice(1), String(count), this._f(w) + " x " + this._f(h) + " mm", this._f(sqm, 3) + " m\u00b2", text]), ["Total for one sign", "", "", this._f(sum, 3) + " m\u00b2", ""]], "Powdercoating");
            this._text("Finish: " + finishText + ". The quote's price comes from the Corebridge part \"Outsource - (sqm) - Powdercoating (ACE) Coat Only\".", margin, this._y + 7, {size: 9.5, width: width - 2 * margin});
      }

      #partsPage() {
            this._addPage("Parts and materials", this._data.quantity > 1 ? "For one sign of " + this._data.quantity : "");
            this._table([{title: "Item", width: 96}, {title: "Quantity", width: 70}, {title: "Notes", width: 230}], this._data.parts, "Parts and materials");
      }
}
