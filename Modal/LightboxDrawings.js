/**
 * The workshop drawings for a lightbox, as a PDF: the 3D views, cut list, parts, welding schedule, LED panels, router files, wiring and a
 * close-up of every Wago. It only draws: ModalLightbox3D works out what's in the box (#workshopData) and takes the pictures.
 * A3 pages in mm, except the router files, which are bare pages at the panel's real size.
 *
 * Panels are drawn from their LED side, so a double-sided box's rear panels are mirrored: {x, y} below are from the middle of the box, as seen
 * from the front, and a frame (see #frame) turns them into places on the page.
 */
class LightboxDrawings {
      static #PAGE = {width: 420, height: 297, margin: 12, top: 30, bottom: 285};
      static #BLACK = "#0d0d0d";
      static #RED = "#ff2f1a";
      static #DARK_RED = "#c11f0e";
      static #WIRE_RED = "#d22f2f";
      /** each transformer's groups, the same colours as the 3D viewer, and a paler one behind the LEDs */
      static #TINTS = {"#3b82f6": "#dbe8fd", "#f59e0b": "#fdeccd", "#10b981": "#d0f1e6", "#ec4899": "#fbdaea", "#8b5cf6": "#e7defd", "#ef4444": "#fcdada", "#14b8a6": "#d1f1ee", "#a3a31a": "#ededd1"};
      /** what the router does with each colour */
      static #CUT = "#ff0000";
      static #DRILL = "#0000ff";
      static #PEN = "#000000";
      /** the pen's letters, single lines: each path is x, y pairs of digits, 6 high (down the page) and mostly 4 wide */
      static #STROKES = {
            A: "062046 1333", B: "06003041423303 3344453606", C: "4130100105163645", D: "00063645413000", E: "40000646 0333", F: "400006 0333", G: "413010010516364543 4323", H: "0006 4046 0343",
            I: "0020 1016 0626", J: "4045361605", K: "0006 400346", L: "000646", M: "0600234046", N: "06004640", O: "103041453616050110", P: "06003041423303", Q: "103041453616050110 2446", R: "06003041423303 2346",
            S: "413010010213334445361605", T: "0040 2026", U: "000516364540", V: "002640", W: "0016233640", X: "0046 4006", Y: "002340 2326", Z: "00400646",
            0: "103041453616050110", 1: "011016", 2: "01103041420646", 3: "004022324345361605", 4: "36300444", 5: "400002324345361605", 6: "30100105163645443303", 7: "004016", 8: "103041423313020110 1304051636454433", 9: "16364541301001021343",
            "-": "0333", "+": "0343 2125", "_": "0646", "/": "0640", ".": "0506", ",": "1506", ":": "0102 0506", "(": "10010516", ")": "00111506", "#": "1016 3036 0242 0444"
      };
      /** a PDF page can't be longer than 5080 mm */
      static #LONGEST_PAGE = 5070;
      /** the shop's logo, from its proof template, on that header's black */
      static #LOGO = "data:image/png;base64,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";

      #pdf;
      #data;
      #y = 0;
      /** page number -> its header, drawn at the end once the number of pages is known */
      #headers = new Map();
      #isFirst = true;

      /** @param {{jsPDF: Function, data: object, images: {title: string, note: string, url: string, width: number, height: number}[]}} options */
      constructor({jsPDF, data, images}) {
            this.#pdf = new jsPDF({unit: "mm", format: "a3", orientation: "landscape", compress: true});
            this.#pdf.setProperties({title: "Lightbox workshop drawings " + data.size, author: "Signarama Springwood"});
            this.#pdf.setLineJoin("round");
            this.#data = data;

            const [cover, ...others] = images;
            this.#coverPage(cover);
            if(data.cuts.length) this.#cutListPage();
            this.#partsPage();
            if(data.weld.length) data.weld.forEach(piece => this.#weldPage(piece));
            others.filter(({isCoating}) => !isCoating).forEach(image => this.#imagePage(image));
            if(data.coating) this.#coatingPage(others.find(({isCoating}) => isCoating));
            this.#panelPages();
            if(data.face) this.#facePages();
            if(data.plan) this.#wiringPages();
            this.#finishPages();
      }

      save(name) {this.#pdf.save(name);}

      // ----- pages -----

      #addPage(title, subtitle = "") {
            if(!this.#isFirst) this.#pdf.addPage("a3", "landscape");
            this.#isFirst = false;
            const number = this.#pdf.getNumberOfPages();
            this.#headers.set(number, {title, subtitle});
            this.#pdf.outline.add(null, title + (subtitle ? " - " + subtitle : ""), {pageNumber: number});
            this.#y = LightboxDrawings.#PAGE.top;
      }

      #finishPages() {
            const pdf = this.#pdf, {width, height, margin} = LightboxDrawings.#PAGE, count = pdf.getNumberOfPages(), {size, date} = this.#data;
            this.#headers.forEach(({title, subtitle}, number) => {
                  pdf.setPage(number);
                  this.#polygon([[0, 0], [width, 0], [width, 17], [width / 2, 14], [0, 17]], {fill: LightboxDrawings.#BLACK});
                  //the red fold under the black, as on the shop's proofs
                  this.#polygon([[0, 17], [width / 2, 14], [width, 17], [width, 21], [width / 2, 18], [0, 21]], {fill: LightboxDrawings.#RED});
                  this.#polygon([[0, 21], [width * 0.24, 15.6], [width * 0.24, 19.5]], {fill: LightboxDrawings.#DARK_RED});
                  this.#polygon([[width, 21], [width * 0.76, 15.6], [width * 0.76, 19.5]], {fill: LightboxDrawings.#DARK_RED});
                  pdf.addImage(LightboxDrawings.#LOGO, "PNG", 8, 1.6, 55, 12.4);
                  this.#text(title, width / 2, 8, {size: 17, bold: true, colour: "#ffffff", align: "center"});
                  if(subtitle) this.#text(subtitle, width / 2, 12.6, {size: 9, colour: "#e5e5e5", align: "center"});
                  this.#text("Lightbox " + size, width - margin, 6, {size: 10, bold: true, colour: "#ffffff", align: "right"});
                  this.#text(date + "   Page " + number + " of " + count, width - margin, 11, {size: 9, colour: "#e5e5e5", align: "right"});
                  if(this.#data.ledCode) this.#text("LED code: " + this.#data.ledCode, margin, height - 4.5, {size: 9, bold: true});
                  this.#text("All sizes in mm. Seen from the front unless it says otherwise.", width - margin, height - 4.5, {size: 8, colour: "#6b6b6b", align: "right"});
            });
      }

      #coverPage(image) {
            const {summary, contents} = this.#data, {width, margin} = LightboxDrawings.#PAGE;
            this.#addPage("Workshop drawings", image.title);
            this.#image(image, {x: margin, y: 30, w: 268, h: 205});
            const x = margin + 276, w = width - margin - x;
            this.#y = 34;
            this.#heading("The box", x);
            summary.forEach(([name, text]) => {
                  this.#text(name, x, this.#y, {size: 9, bold: true});
                  this.#y += this.#text(text, x + 32, this.#y, {size: 9, width: w - 32}) + 1.6;
            });
            this.#y += 4;
            this.#heading("In this file", x);
            contents.forEach(text => {this.#y += this.#text(text, x, this.#y, {size: 9, width: w}) + 1.2;});
            this.#text(image.note, margin, 241, {size: 9, colour: "#555555"});
      }

      #imagePage(image) {
            const {width, margin} = LightboxDrawings.#PAGE;
            this.#addPage(image.title);
            this.#image(image, {x: margin, y: 28, w: width - 2 * margin, h: 246});
            this.#text(image.note, margin, 281, {size: 9, colour: "#555555"});
      }

      /** which faces are powdercoated or painted, and how the area and its cost (2pac: its litres) are worked out */
      #coatingPage(image) {
            const {coating: {areas, colours, rate, perimeter, sqm, girth, charged, boxQty, finishText, section, litresPerSqm}, boxes} = this.#data, {margin, width} = LightboxDrawings.#PAGE, f = (value) => this.#f(value, 3), money = (value) => "$" + value.toFixed(2);
            const isPaint = !!litresPerSqm, hasBox = !isPaint && charged.hasBox, capping = areas.find(({part}) => part === "capping"), title = isPaint ? "2pac painting" : "Powdercoating";
            const amount = (area) => isPaint ? [f(litresPerSqm) + " L / m\u00b2", f(area * litresPerSqm) + " L"] : [money(rate) + " / m\u00b2", money(area * rate)];
            this.#addPage(title, boxes);
            this.#image(image, {x: margin, y: 28, w: 250, h: 150});
            this.#text((isPaint ? "Coloured = painted. Grey = not painted." : "Coloured = coated. Grey = not coated.") + " Pulled apart so every part shows.", margin, 183, {size: 9, colour: "#555555"});

            //the wall cut through, its coated faces in the same colours
            const scale = 0.62, left = 312, top = 62, x = (u) => left + u * scale, y = (d) => top + (section.depth - d) * scale;
            this.#text("One wall, cut through", 276, 34, {size: 11, bold: true});
            this.#text("Seen from the end of the box: front at the top, outside on the left", 276, 38.4, {size: 7.5, colour: "#555555"});
            [[section.box, "#b9c0c9"], [section.capping, "#dfe3e8"]].forEach(([outlines, fill]) => outlines.forEach((outline, i) => this.#polygon(outline.map(([u, d]) => [x(u), y(d)]), {fill: i ? "#ffffff" : fill, colour: "#222222", width: 0.15})));
            areas.filter(({part}) => part !== "frame").forEach(({part, side, front}) => {
                  const isCapping = part === "capping", away = isCapping ? 1.2 : 3.4, look = {colour: colours[part], width: 1.4}, from = section.depth - side, at = x(isCapping ? 0 : section.inset) - away;
                  this.#line([at, y(section.depth) - (front ? away : 0)], [at, y(from)], look);
                  this.#dimension([at - (isCapping ? 8 : 17), y(section.depth)], [at - (isCapping ? 8 : 17), y(from)], String(side));
                  if(!front) return;
                  this.#line([at, y(section.depth) - away], [x(front), y(section.depth) - away], look);
                  this.#dimension([x(0), y(section.depth) - 8], [x(front), y(section.depth) - 8], String(front));
            });
            areas.forEach(({part, name, side}, i) => {
                  this.#rectangle(345, 118 + i * 7, 5, 3.6, {fill: colours[part]});
                  this.#text(name + (part === "frame" ? ", " + side + " deep" : ""), 352, 121 + i * 7, {size: 9});
            });

            this.#y = 191;
            this.#heading(isPaint ? "Area and paint" : "Area and cost");
            const round = f(perimeter / 1000) + " m";
            const totals = (area) => boxQty > 1 ? [["Total for " + boxQty + " boxes", "", "", "", f(area * boxQty) + " m\u00b2", ...amount(area * boxQty)]] : [];
            if(hasBox) this.#table([{title: "Part", width: 56}, {title: "Charged size", width: 92}, {title: "", width: 30}, {title: "", width: 30}, {title: "Area", width: 34, align: "right"}, {title: "Rate, coat only", width: 40, align: "right"}, {title: "Cost", width: 34, align: "right"}],
                  [...charged.items.map(({part, name, width: w, height: h, sqm: area}) => [name, part === "box" ? this.#f(w) + " x " + this.#f(h) + " mm" : capping.side + " side + " + capping.front + " front" + (capping.count > 1 ? ", x " + capping.count + " sides" : "") + ", x " + f(w / 1000) + " m round", "", "", f(area) + " m\u00b2", ...amount(area)]),
                        ["Total for one box", "", "", "", f(charged.sqm) + " m\u00b2", ...amount(charged.sqm)], ...totals(charged.sqm)], title);
            else this.#table([{title: "Part", width: 56}, {title: isPaint ? "Painted width" : "Coated width", width: 92}, {title: "Sides", width: 20, align: "right"}, {title: "Round the box", width: 40, align: "right"}, {title: "Area", width: 34, align: "right"}, {title: isPaint ? "Paint used" : "Rate, coat only", width: 40, align: "right"}, {title: isPaint ? "Paint" : "Cost", width: 34, align: "right"}],
                  [...areas.map(({name, side, front, count, sqm: area}) => [name, front ? side + " side + " + front + " front = " + (side + front) + " mm" : side + " mm deep", String(count), round, f(area) + " m\u00b2", ...amount(area)]),
                        ["Total for one box", this.#f(girth) + " mm in all", "", round, f(sqm) + " m\u00b2", ...amount(sqm)], ...totals(sqm)], title);
            this.#y += 6;
            [
                  hasBox ? "Box = width x height of one face, single- or double-sided: the powdercoater charges for the room it takes in their booth. The capping is separate pieces, so its coated faces are charged on top." : "Area = " + (isPaint ? "painted" : "coated") + " width x sides x round the box. Round the box = 2 x (width + height) = " + this.#f(perimeter) + " mm; nothing is taken off for the mitres.",
                  isPaint ? "Paint = area x " + f(litresPerSqm) + " L a square metre, the same litres as the quote." : "Cost = area x " + money(rate) + " a square metre, coat only: before markup and GST, with no set-up fee. The quote's own price comes from the Corebridge part \"Outsource - (sqm) - Powdercoating (ACE) Coat Only\".",
                  ...(areas.some(({part}) => part === "box") ? [] : ["Only the capping is " + (isPaint ? "painted" : "coated") + ": it covers the box's walls."]),
                  ...(finishText ? ["Finish: " + finishText] : [])
            ].forEach(text => {this.#y += this.#text(text, margin, this.#y, {size: 9.5, width: width - 2 * margin}) + 1.6;});
      }

      #image({url, width, height}, {x, y, w, h}) {
            const scale = Math.min(w / width, h / height);
            this.#pdf.addImage(url, "JPEG", x + (w - width * scale) / 2, y + (h - height * scale) / 2, width * scale, height * scale);
      }

      #cutListPage() {
            const {cuts, sheets, boxes} = this.#data;
            this.#addPage("Cut list", boxes);
            this.#heading("Extrusion, angle and RHS");
            this.#table([{title: "Item", width: 58}, {title: "Material", width: 92}, {title: "Qty", width: 16, align: "right"}, {title: "Length", width: 24, align: "right"}, {title: "Ends", width: 62}, {title: "Total", width: 24, align: "right"}, {title: "Notes", width: 120}],
                  cuts.map(({item, material, qty, length, ends, note = ""}) => [item, material, String(qty), this.#f(length), ends, this.#f(qty * length / 1000, 2) + " m", note]), "Cut list");
            this.#text("Lengths are to the long point of a mitre.", LightboxDrawings.#PAGE.margin, this.#y + 5, {size: 8.5, colour: "#555555"});
            this.#y += 13;
            if(!sheets.length) return;
            this.#room(30, "Cut list");
            this.#heading("Sheet");
            this.#table([{title: "Item", width: 58}, {title: "Material", width: 92}, {title: "Qty", width: 16, align: "right"}, {title: "Width", width: 24, align: "right"}, {title: "Height", width: 24, align: "right"}, {title: "Notes", width: 182}],
                  sheets.map(({item, material, qty, width, height, note = ""}) => [item, material, String(qty), this.#f(width), this.#f(height), note]), "Cut list");
      }

      #partsPage() {
            this.#addPage("Parts and materials", this.#data.boxes);
            this.#table([{title: "Item", width: 78}, {title: "Quantity", width: 40, align: "right"}, {title: "Notes", width: 278}], this.#data.parts.map(({item, qty, note = ""}) => [item, String(qty), note]), "Parts and materials");
      }

      // ----- welding -----

      /**
       * a piece from the front with the walls round it: every member's middle from the inside of the outer wall. The walls are drawn thicker than
       * they are, outwards, so the inside faces the measures are taken from are in their real places.
       * walls = the sides that have one (a split box's piece is open at a join)
       */
      #weldPage({title, note, outside, inside, walls, members, gussets, joiners, count, section}) {
            this.#addPage("Welding schedule", title + (count ? "  (" + count + ")" : ""));
            const {width, margin} = LightboxDrawings.#PAGE, uprights = members.filter(member => member.vertical), levels = members.filter(member => !member.vertical);
            const frame = this.#frame({x: margin + (levels.length ? 40 : 22), y: 45, w: width - 2 * margin - (levels.length ? 60 : 42), h: 100}, outside);
            const {X, Y} = frame, wall = Math.max(2.4 / frame.scale, inside.x1 - outside.x1, outside.y2 - inside.y2);
            const drawn = {x1: inside.x1 - (walls.left ? wall : 0), x2: inside.x2 + (walls.right ? wall : 0), y1: inside.y1 - (walls.bottom ? wall : 0), y2: inside.y2 + (walls.top ? wall : 0)};
            this.#rect(frame, drawn, {fill: "#aab3be"});
            this.#rect(frame, inside, {fill: "#ffffff"});
            //each wall's two faces and its mitres; nothing across an open end
            const edge = (x1, y1, x2, y2, look = {}) => this.#line([X(x1), Y(y1)], [X(x2), Y(y2)], {colour: "#222222", width: 0.35, ...look});
            [["left", "x1", "y"], ["right", "x2", "y"], ["bottom", "y1", "x"], ["top", "y2", "x"]].forEach(([name, key, along]) => {
                  const line = (box, look) => along === "y" ? edge(box[key], box.y1, box[key], box.y2, look) : edge(box.x1, box[key], box.x2, box[key], look);
                  if(!walls[name]) return line(inside, {width: 0.25, dash: [2, 1.5]});
                  line(drawn);
                  line(inside);
            });
            [["left", "x1"], ["right", "x2"]].forEach(([side, x]) => [["bottom", "y1"], ["top", "y2"]].forEach(([end, y]) => {
                  if(walls[side] && walls[end]) edge(drawn[x], drawn[y], inside[x], inside[y], {width: 0.2});
            }));
            members.forEach(({vertical, at, from, to, size, isJoin}) => {
                  const box = vertical ? {x1: at - size / 2, x2: at + size / 2, y1: from, y2: to} : {x1: from, x2: to, y1: at - size / 2, y2: at + size / 2};
                  this.#rect(frame, box, {fill: isJoin ? "#f9c9a6" : "#c4ccd6", colour: "#222222", width: 0.2});
                  this.#line(vertical ? [X(at), Y(to) - 1.5] : [X(from) - 1.5, Y(at)], vertical ? [X(at), Y(from) + 1.5] : [X(to) + 1.5, Y(at)], {colour: LightboxDrawings.#WIRE_RED, width: 0.15, dash: [3, 0.8, 0.6, 0.8]});
            });
            gussets.forEach(({x, y, isAlongWidth, end}) => this.#line([X(x), Y(y)], isAlongWidth ? [X(x), Y(y - end * 72)] : [X(x - end * 72), Y(y)], {colour: "#7a3fb0", width: 0.6}));
            joiners.forEach(box => this.#rect(frame, box, {fill: "#7fb2e5", colour: "#1d4f80", width: 0.15}));

            //from one end, like a tape hooked on the inside
            const tape = (list, isUpright) => {
                  const start = isUpright ? inside.x1 : inside.y1, stop = isUpright ? inside.x2 : inside.y2, base = isUpright ? Y(drawn.y1) + 5 : X(drawn.x1) - 5, from = isUpright ? Y(inside.y1) - base : base - X(inside.x1);
                  const at = (value) => isUpright ? X(value) : Y(value), point = (along, away) => isUpright ? [along, base + away] : [base - away, along];
                  this.#line(point(at(start), 3), point(at(stop), 3), {colour: "#444444", width: 0.2});
                  const step = isUpright ? 4 : 3;
                  let last = -Infinity, row = 0;
                  [{at: start, text: "0"}, ...list.map(member => ({at: member.at, text: this.#f(member.at - start), bold: true})), {at: stop, text: this.#f(stop - start)}].forEach(stopAt => {
                        const place = at(stopAt.at);
                        row = Math.abs(place - last) < (isUpright ? 11 : 4) ? (row + 1) % 3 : 0;
                        last = place;
                        const shift = !isUpright && row ? -3.6 * row : 0, end = point(place + shift, 4.5 + row * step);
                        this.#line(point(place, from), point(place, 4), {colour: "#444444", width: 0.2});
                        this.#line(point(place, 4), end, {colour: "#444444", width: 0.2});
                        const [x, y] = point(place + shift, 5 + row * step);
                        this.#text(stopAt.text, isUpright ? x : x - 0.5, isUpright ? y + 2.8 : y + 1.1, {size: 8, bold: stopAt.bold, align: isUpright ? "center" : "right"});
                  });
            };
            if(uprights.length || !levels.length) tape(uprights, true);
            if(levels.length) tape(levels, false);
            this.#dimension([X(drawn.x1), Y(drawn.y2) - 6], [X(drawn.x2), Y(drawn.y2) - 6], this.#f(outside.x2 - outside.x1) + " outside", {bold: true});
            this.#dimension([X(drawn.x2) + 8, Y(drawn.y1)], [X(drawn.x2) + 8, Y(drawn.y2)], this.#f(outside.y2 - outside.y1) + " outside", {bold: true});
            this.#y = Math.max(Y(drawn.y1) + 26, 150);
            this.#y += this.#text(note, margin, this.#y, {size: 9, width: width - 2 * margin}) + 4;
            if(section && members.length) this.#weldSection(section, this.#y);
            const gaps = (list, start) => list.map((member, i) => member.at - (i ? list[i - 1].at : start));
            const rows = [[uprights, inside.x1, "Upright"], [levels, inside.y1, "Level"]].flatMap(([list, start, name]) => {
                  const steps = gaps(list, start);
                  return list.map((member, i) => [name + " " + (i + 1), member.name, this.#f(member.at - start), this.#f(steps[i]), this.#f(member.to - member.from), member.weld]);
            });
            this.#table([{title: "Member", width: 30}, {title: "What", width: 96}, {title: "Centre from inside", width: 40, align: "right"}, {title: "From the last one", width: 38, align: "right"}, {title: "Length", width: 28, align: "right"}, {title: "Weld", width: 78}],
                  rows, "Welding schedule");
            const gussetRows = [[true, 1, "Top wall, from the left"], [true, -1, "Bottom wall, from the left"], [false, -1, "Left wall, from the bottom"], [false, 1, "Right wall, from the bottom"]].map(([isAlongWidth, end, name]) => {
                  const own = gussets.filter(gusset => gusset.isAlongWidth === isAlongWidth && gusset.end === end).map(({x, y}) => isAlongWidth ? x - inside.x1 : y - inside.y1).sort((a, b) => a - b);
                  return own.length ? [name, own.map(value => this.#f(value)).join(",  ")] : null;
            }).filter(Boolean);
            if(!gussetRows.length) return;
            this.#y += 5;
            this.#room(30, "Welding schedule");
            this.#heading("Gussets (3 mm, purple): middles from the inside of the box");
            this.#table([{title: "Wall", width: 70}, {title: "Middles", width: 240}], gussetRows, "Welding schedule");
      }

      /**
       * beside the table: one wall cut through and the first support next to it (the space between is shortened), where the tape goes.
       * outlines = the wall's own, [in from its outside, depth from the back][]; insideAt = its inside face
       */
      #weldSection({outlines, name, depth, insideAt, support: {size, wall, depth: supportDepth}}, top) {
            const scale = Math.min(0.42, 60 / depth), left = 340, supportAt = insideAt + 70, x = (u) => left + u * scale, y = (d) => top + 15 + (depth - d) * scale;
            this.#text("Where to measure from", left - 8, top + 3, {size: 11, bold: true});
            this.#text("Seen from the end of the box, back at the bottom", left - 8, top + 7.2, {size: 7.5, colour: "#555555"});
            outlines.forEach((outline, i) => this.#polygon(outline.map(([u, d]) => [x(u), y(d)]), {fill: i ? "#ffffff" : "#aab3be", colour: "#222222", width: 0.2}));
            const tube = (inset, look) => this.#rectangle(x(supportAt - size / 2 + inset), y(supportDepth + size - inset), (size - 2 * inset) * scale, (size - 2 * inset) * scale, {colour: "#222222", width: 0.2, ...look});
            tube(0, {fill: "#c4ccd6"});
            tube(wall, {fill: "#ffffff"});
            const base = y(0) + 7, red = {colour: LightboxDrawings.#WIRE_RED, width: 0.25};
            this.#line([x(insideAt), y(supportDepth)], [x(insideAt), base + 2], red);
            this.#line([x(supportAt), y(supportDepth + size) - 2], [x(supportAt), base + 2], {...red, dash: [3, 0.8, 0.6, 0.8]});
            this.#dimension([x(insideAt), base], [x(supportAt), base], "measure");
            const tip = (from, to, text) => {
                  this.#line(from, to, {colour: "#444444", width: 0.2});
                  this.#text(text, to[0] + 1, to[1] + 1, {size: 8});
            };
            const right = x(supportAt + size / 2) + 5;
            tip([x(supportAt + size / 2), y(supportDepth + size / 2)], [right, y(supportDepth + size / 2)], "Middle of the RHS");
            tip([x(insideAt), y(supportDepth + size / 2)], [right, y(supportDepth + size / 2) - 13], "Inside of the wall");
            this.#text(name, x(0), y(depth) - 1.5, {size: 8});
      }

      // ----- LED panels -----

      #panelPages() {
            const {panels} = this.#data, unique = [];
            //panels that are the same are drawn once
            panels.forEach(panel => {
                  const {rect, leds, rivets, holes, slots, isMirrored} = panel, joints = this.#jointsOn(panel), fromLeft = ([x, y]) => [roundNumber(isMirrored ? rect.x2 - x : x - rect.x1, 1), roundNumber(y - rect.y1, 1)];
                  const shape = JSON.stringify([fromLeft([isMirrored ? rect.x1 : rect.x2, rect.y2]), leds.map(fromLeft).sort(), rivets.map(fromLeft).sort(), holes.map(fromLeft).sort(), this.#groupBorders(panel).map(line => line.map(fromLeft).sort()).sort(), joints.map(({x, y, ways}) => [...fromLeft([x, y]), ways]).sort(), slots.map(({x1, x2, y1, y2}) => [fromLeft([x1, y1]), fromLeft([x2, y2])].sort()).sort()]);
                  const same = unique.find(other => other.shape === shape);
                  if(same) same.names.push(panel.name);
                  else unique.push({shape, names: [panel.name], panel});
            });
            unique.forEach(({names, panel}) => this.#panelPage(names, panel));
            unique.forEach(({names, panel}) => {
                  this.#routerPage(names, panel);
                  this.#cutFilePage(names, panel);
            });
      }

      /** a panel's own Wagos */
      #jointsOn({side, rect}) {return (this.#data.plan?.joints ?? []).filter(joint => joint.side === side && joint.x >= rect.x1 && joint.x <= rect.x2 && joint.y >= rect.y1 && joint.y <= rect.y2);}

      /** the panel as it's made up: LEDs, silicone, rivet holes and the sizes to check them by */
      #panelPage(names, panel) {
            const {rect, leds, rivets, holes, slots, isMirrored} = panel, {width, margin} = LightboxDrawings.#PAGE, {led, bead, rivet, panelName} = this.#data;
            this.#addPage(panelName, names.join(", ") + "  (make " + names.length + ")");
            const frame = this.#frame({x: margin + 28, y: 34, w: width - 2 * margin - 36, h: 160}, rect, isMirrored);
            this.#outline(frame, panel, {fill: "#f7f8fa", colour: "#222222", width: 0.35});
            leds.forEach(place => this.#led(frame, place));
            rivets.forEach(([x, y]) => this.#circle([frame.X(x), frame.Y(y)], Math.max(0.55, rivet.hole / 2 * frame.scale), {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25}));
            holes.forEach(([x, y]) => this.#circle([frame.X(x), frame.Y(y)], 7 * frame.scale, {fill: "#ffffff", colour: LightboxDrawings.#CUT, width: 0.25}));
            this.#wagoMarks(frame, panel, 0.12);
            this.#panelMeasures(frame, panel);

            const top = 222, fit = "The panel is 2 mm smaller than its opening, 1 mm at each edge, to allow for the welds moving";
            if(!leds.length) {
                  //an unlit box's back
                  [this.#count(rivets.length, "rivet hole") + " (blue), " + rivet.hole + " mm, drilled right through", ...(slots.length ? [this.#count(slots.length, "slot") + " for the gussets"] : []), fit, "Gloss white side in, matte white side out"
                        + (isMirrored ? ". Seen from the rear of the box" : "")].forEach((text, i) => this.#text(text, margin, top + i * 6, {size: 10}));
                  return;
            }
            //what each LED needs, bigger than life
            const scale = 1.1, x = margin + 8, w = led.width * scale, h = led.height * scale;
            this.#text("Each LED", margin, top - 7, {size: 11, bold: true});
            this.#rectangle(x - 5, top - 1, w + 10, h + 14, {fill: "#f7f8fa", colour: "#c9ccd1", width: 0.15});
            this.#ledAt(x, top + 6, scale);
            this.#line([x, top + 6 + h / 2], [x + w, top + 6 + h / 2], {colour: LightboxDrawings.#PEN, width: 0.35, dash: [2, 1]});
            const tip = (from, to, text) => {
                  this.#line(from, to, {colour: "#444444", width: 0.2});
                  this.#text(text, to[0] + 1.5, to[1] + 1.1, {size: 8.5});
            };
            tip([x + w - 6, top + 5.4], [x + w + 14, top + 2], "Bead of clear or white silicone, " + bead.diameter + " mm, along the whole top edge");
            tip([x + w, top + 6 + h / 2], [x + w + 14, top + 11], "Pen line from the router, under the LED: centre the LED on it, end to end");
            tip([x + w - 6, top + 6 + h * 0.9], [x + w + 14, top + 20], "LED, double-sided tape on its back, " + led.width + " x " + led.height);
            const lines = [
                  this.#count(leds.length, "LED") + " on this panel, about " + Math.ceil(leds.length * bead.mlEach) + " ml of silicone",
                  this.#count(rivets.length, "rivet hole") + " (blue), " + rivet.hole + " mm, drilled right through. They're clear of the LEDs and the wires, so fit the LEDs to the pen lines",
                  ...(this.#jointsOn(panel).length ? ["Wagos are drawn on by the router too: W5 is a 5-way, W1 an inline"] : []),
                  ...(slots.length ? [this.#count(slots.length, "slot") + " for the gussets"] : []), ...(holes.length ? [this.#count(holes.length, "hole") + " (red), 14 mm, for the cables to the other side"] : []),
                  fit,
                  ...(isMirrored ? ["Seen from the rear of the box, the side its LEDs are on"] : [])
            ];
            let line = top + 1;
            lines.forEach(text => {line += this.#text(text, 245, line, {size: 9, width: 160}) + 1.8;});
      }

      /** overall size, and where the LEDs are from the left and the bottom */
      #panelMeasures({X, Y, isMirrored}, {rect, leds}) {
            const left = Math.min(X(rect.x1), X(rect.x2)), right = Math.max(X(rect.x1), X(rect.x2)), top = Y(rect.y2), bottom = Y(rect.y1), f = (value) => this.#f(value);
            this.#dimension([left, bottom + 12], [right, bottom + 12], f(rect.x2 - rect.x1), {bold: true});
            this.#dimension([left - 21, bottom], [left - 21, top], f(rect.y2 - rect.y1), {bold: true});
            if(!leds.length) return;
            const along = [...new Set(leds.map(([x]) => roundNumber(isMirrored ? rect.x2 - x : x - rect.x1, 2)))].sort((a, b) => a - b), up = [...new Set(leds.map(([, y]) => roundNumber(y - rect.y1, 2)))].sort((a, b) => a - b);
            const x = (value) => X(isMirrored ? rect.x2 - value : rect.x1 + value), y = (value) => Y(rect.y1 + value);
            this.#dimension([left, bottom + 5], [x(along[0]), bottom + 5], f(along[0]));
            if(along.length > 1) this.#dimension([x(along[0]), bottom + 5], [x(along[1]), bottom + 5], f(along[1] - along[0]) + (along.length > 2 ? " (x " + (along.length - 1) + ")" : ""));
            this.#dimension([left - 6, bottom], [left - 6, y(up[0])], f(up[0]));
            if(up.length > 1) this.#dimension([left - 6, y(up[0])], [left - 6, y(up[1])], f(up[1] - up[0]) + (up.length > 2 ? " (x " + (up.length - 1) + ")" : ""));
      }

      /** the router's lines, big enough to check, with what each colour is */
      #routerPage(names, panel) {
            const {rect, leds, rivets, holes, slots, isMirrored} = panel, {width, margin} = LightboxDrawings.#PAGE, {rivet, led} = this.#data, joints = this.#jointsOn(panel);
            this.#addPage("Router drawing", names.join(", ") + "  (cut " + names.length + ")");
            const frame = this.#frame({x: margin + 28, y: 34, w: width - 2 * margin - 36, h: 178}, rect, isMirrored);
            this.#outline(frame, panel, {colour: LightboxDrawings.#CUT, width: 0.3});
            this.#routerMarks(frame, panel, 0.2);
            this.#panelMeasures(frame, panel);
            const key = [
                  [LightboxDrawings.#CUT, "Cut", "Outside of the panel" + (slots.length ? ", " + this.#count(slots.length, "slot") + " for gussets" : "") + (holes.length ? ", " + this.#count(holes.length, "cable hole") : "")],
                  [LightboxDrawings.#DRILL, "Drill", this.#count(rivets.length, "rivet hole") + ", " + rivet.hole + " mm"],
                  ...(!leds.length ? [] : [[LightboxDrawings.#PEN, "Pen", this.#count(leds.length, "line") + ", " + led.width + " mm: the middle of each LED" + (joints.length ? ". " + this.#count(joints.length * 2, "Wago") + ": W5 = 5-way, W1 = inline" : "") + (this.#groupsOn(panel).length ? ". " + this.#count(this.#groupsOn(panel).length, "LED group border") : "")
                        + (this.#data.ledCode ? this.#codeSpot(panel) ? ". LED code " + this.#data.ledCode : ". No room for the LED code" : "")]])
            ];
            key.forEach(([colour, name, text], i) => {
                  this.#line([margin, 240 + i * 7], [margin + 14, 240 + i * 7], {colour, width: 0.6});
                  this.#text(name, margin + 18, 241.2 + i * 7, {size: 10, bold: true});
                  this.#text(text, margin + 32, 241.2 + i * 7, {size: 10});
            });
            this.#text("2 mm ACM, gloss white face up (the " + (leds.length ? "LED side" : "inside") + ")." + (isMirrored ? " Seen from the rear of the box." : ""), 210, 241.2, {size: 10});
            this.#text(this.#cutFileNote(rect), 210, 248.2, {size: 10, bold: true});
      }

      #cutScale({x1, x2, y1, y2}) {return Math.max(x2 - x1, y2 - y1) + 20 > LightboxDrawings.#LONGEST_PAGE ? 0.1 : 1;}

      /** a page the real size of what's cut, with no heading. @returns its frame */
      #barePage(rect, name, isMirrored = false) {
            const scale = this.#cutScale(rect), edge = 10 * scale, w = (rect.x2 - rect.x1) * scale, h = (rect.y2 - rect.y1) * scale, pdf = this.#pdf;
            pdf.addPage([w + 2 * edge, h + 2 * edge], w >= h ? "landscape" : "portrait");
            pdf.outline.add(null, "CUT FILE " + (scale === 1 ? "1:1" : "1:10") + " - " + name, {pageNumber: pdf.getNumberOfPages()});
            return this.#frame({x: edge, y: edge, w, h}, rect, isMirrored);
      }

      /** the acrylic face: a drawing with its sizes, then its cut file */
      #facePages() {
            const {margin, width: pageWidth} = LightboxDrawings.#PAGE, {width, height, qty, thickness, smaller, boxWidth, boxHeight} = this.#data.face;
            const rect = {x1: -width / 2, x2: width / 2, y1: -height / 2, y2: height / 2}, box = {x1: -boxWidth / 2, x2: boxWidth / 2, y1: -boxHeight / 2, y2: boxHeight / 2};
            this.#addPage("Acrylic face", "(cut " + qty + ")");
            const frame = this.#frame({x: margin + 28, y: 34, w: pageWidth - 2 * margin - 36, h: 178}, box);
            this.#rect(frame, box, {colour: "#8a9099", width: 0.15});
            this.#rect(frame, rect, {fill: "#f4f8fb", colour: LightboxDrawings.#CUT, width: 0.3});
            this.#panelMeasures(frame, {rect, leds: []});
            [[LightboxDrawings.#CUT, "Cut", "Outside of the face, " + this.#f(width) + " x " + this.#f(height)], ["#8a9099", "Box", "Outside of the lightbox, " + this.#f(boxWidth) + " x " + this.#f(boxHeight) + ", for reference: not in the cut file"]].forEach(([colour, name, text], i) => {
                  this.#line([margin, 240 + i * 7], [margin + 14, 240 + i * 7], {colour, width: 0.6});
                  this.#text(name, margin + 18, 241.2 + i * 7, {size: 10, bold: true});
                  this.#text(text, margin + 32, 241.2 + i * 7, {size: 10});
            });
            this.#text(thickness + " mm acrylic. " + smaller + " mm smaller than the lightbox on every side.", 230, 241.2, {size: 10});
            this.#text(this.#cutFileNote(rect), 230, 248.2, {size: 10, bold: true, width: pageWidth - margin - 230});
            this.#rect(this.#barePage(rect, "Acrylic face"), rect, {colour: LightboxDrawings.#CUT, width: 0.1});
      }

      #cutFileNote(rect) {return "The next page is the cut file: only these lines, at " + (this.#cutScale(rect) === 1 ? "full size." : "1:10, because a PDF page can't be longer than 5080 mm. Scale it up 1000%.");}

      /** nothing on this page but what the router follows */
      #cutFilePage(names, panel) {
            const {rect, isMirrored} = panel;
            const frame = this.#barePage(rect, names.join(", "), isMirrored);
            this.#outline(frame, panel, {colour: LightboxDrawings.#CUT, width: 0.1});
            this.#routerMarks(frame, panel, 0.1);
      }

      #routerMarks(frame, panel, width) {
            const {leds, rivets, holes} = panel;
            const {led, rivet} = this.#data, {X, Y, scale} = frame;
            rivets.forEach(([x, y]) => this.#circle([X(x), Y(y)], rivet.hole / 2 * scale, {colour: LightboxDrawings.#DRILL, width}));
            holes.forEach(([x, y]) => this.#circle([X(x), Y(y)], 7 * scale, {colour: LightboxDrawings.#CUT, width}));
            //row by row, back and forth, so the pen travels least
            const rows = [...new Set(leds.map(([, y]) => y))].sort((a, b) => a - b);
            rows.forEach((row, i) => {
                  const turn = i % 2 ? -1 : 1, y = Y(row);
                  leds.filter(place => place[1] === row).sort((a, b) => turn * (a[0] - b[0])).forEach(([x]) => this.#line([X(x - turn * led.width / 2), y], [X(x + turn * led.width / 2), y], {colour: LightboxDrawings.#PEN, width}));
            });
            this.#wagoMarks(frame, panel, width);
            this.#groupBorders(panel).forEach(([from, to]) => this.#line([X(from[0]), Y(from[1])], [X(to[0]), Y(to[1])], {colour: LightboxDrawings.#PEN, width}));
            const spot = this.#codeSpot(panel);
            if(spot) this.#penText(this.#data.ledCode, X(spot.x), Y(spot.y), {w: spot.w * scale, h: spot.h * scale}, {colour: LightboxDrawings.#PEN, width});
      }

      /** where each Wago is glued, with its size in it: W5 = 5-way, W1 = inline */
      #wagoMarks(frame, panel, width) {
            const {X, Y, scale} = frame, look = {colour: LightboxDrawings.#PEN, width};
            this.#jointsOn(panel).forEach(({x, y, ways, facing}) => [1, -1].forEach(end => {
                  const {width: wide, depth} = LEDWiringPlan.WAGO[ways], shift = end * (wide / 2 + 1);
                  const [cx, cy, w, h] = facing[1] ? [x + shift, y, wide, depth] : [x, y + shift, depth, wide];
                  this.#rect(frame, {x1: cx - w / 2, x2: cx + w / 2, y1: cy - h / 2, y2: cy + h / 2}, look);
                  this.#penText("W" + ways, X(cx), Y(cy), {w: (w - 2.4) * scale, h: Math.min(7, h - 2.4) * scale}, look);
            }));
      }

      /** @returns {{width: number, lines: number[][][]}[]} each letter's lines in a box 1 high */
      static #glyphs(text) {
            return [...text.toUpperCase()].map(letter => {
                  const lines = (LightboxDrawings.#STROKES[letter] ?? "").split(" ").filter(Boolean).map(path => path.match(/../g).map(([x, y]) => [x / 6, y / 6]));
                  return {lines, width: lines.length ? Math.max(...lines.flat().map(([x]) => x)) : 0.4};
            });
      }

      static #PEN_GAP = 0.25;
      static #penWidth(glyphs) {return glyphs.reduce((sum, {width}) => sum + width, 0) + LightboxDrawings.#PEN_GAP * (glyphs.length - 1);}

      /** single lines for a pen to follow, not a font's outlines, as big as fits in {w, h} round a middle */
      #penText(text, x, y, {w, h}, look) {
            const glyphs = LightboxDrawings.#glyphs(text), wide = LightboxDrawings.#penWidth(glyphs), size = Math.min(h, w / wide);
            let left = x - wide * size / 2;
            glyphs.forEach(({width, lines}) => {
                  lines.forEach(line => this.#path(line.map(([u, v]) => [left + u * size, y + (v - 0.5) * size]), look));
                  left += (width + LightboxDrawings.#PEN_GAP) * size;
            });
      }

      /** the LED groups on a panel, each with a border just inside its share of it. box = null for one that isn't a whole block */
      #groupsOn({side, rect}) {
            const {plan, pitch} = this.#data, isHere = ([x, y]) => x > rect.x1 && x < rect.x2 && y > rect.y1 && y < rect.y2;
            return (plan?.groups ?? []).filter(group => group.side === side && isHere(this.#ledPlace(group.leds[0]))).map(group => {
                  const places = group.leds.map(led => this.#ledPlace(led)), xs = places.map(([x]) => x), ys = places.map(([, y]) => y), inset = 4;
                  const isBlock = new Set(xs).size * new Set(ys).size === places.length;
                  return {group, places, box: {x1: Math.max(rect.x1, Math.min(...xs) - pitch.x / 2) + inset, x2: Math.min(rect.x2, Math.max(...xs) + pitch.x / 2) - inset,
                        y1: Math.max(rect.y1, Math.min(...ys) - pitch.y / 2) + inset, y2: Math.min(rect.y2, Math.max(...ys) + pitch.y / 2) - inset}, isBlock};
            });
      }

      /** the groups' borders for the pen, broken where a Wago or a cable hole is. @returns {number[][][]} [[x, y], [x, y]][] */
      #groupBorders(panel) {
            const {rect} = panel, {pitch} = this.#data, lines = [], near = 2;
            const gaps = [...this.#jointsOn(panel).map(joint => ({x: joint.x, y: joint.y, ...LEDWiringPlan.footprint(joint)})).map(({x, y, w, h}) => ({x1: x - w - near, x2: x + w + near, y1: y - h - near, y2: y + h + near})),
                  ...panel.holes.map(([x, y]) => ({x1: x - 7 - near, x2: x + 7 + near, y1: y - 7 - near, y2: y + 7 + near}))];
            const add = (isLevel, at, from, to) => {
                  let runs = [[from, to]];
                  gaps.forEach(gap => {
                        const [low, high, start, stop] = isLevel ? [gap.y1, gap.y2, gap.x1, gap.x2] : [gap.x1, gap.x2, gap.y1, gap.y2];
                        if(at > low && at < high) runs = runs.flatMap(([a, b]) => stop <= a || start >= b ? [[a, b]] : [[a, start], [stop, b]].filter(([c, d]) => d - c > 1));
                  });
                  runs.forEach(([a, b]) => lines.push(isLevel ? [[a, at], [b, at]] : [[at, a], [at, b]]));
            };
            const groups = this.#groupsOn(panel);
            groups.filter(({isBlock}) => isBlock).forEach(({box: {x1, x2, y1, y2}}) => {
                  add(true, y1, x1, x2);
                  add(false, x2, y1, y2);
                  add(true, y2, x1, x2);
                  add(false, x1, y1, y2);
            });
            //one that ends part way along a row: round the outside of its own LEDs' shares, once where two groups meet
            const seen = new Set();
            groups.filter(({isBlock}) => !isBlock).forEach(({places}) => {
                  const isOwn = (x, y) => places.some(([px, py]) => Math.abs(px - x) < pitch.x / 2 && Math.abs(py - y) < pitch.y / 2);
                  places.forEach(([x, y]) => [[true, 1], [true, -1], [false, 1], [false, -1]].forEach(([isLevel, end]) => {
                        if(isLevel ? isOwn(x, y + end * pitch.y) : isOwn(x + end * pitch.x, y)) return;
                        const within = (value, low, high) => Math.max(low + 4, Math.min(high - 4, value));
                        const line = isLevel ? [within(y + end * pitch.y / 2, rect.y1, rect.y2), within(x - pitch.x / 2, rect.x1, rect.x2), within(x + pitch.x / 2, rect.x1, rect.x2)]
                              : [within(x + end * pitch.x / 2, rect.x1, rect.x2), within(y - pitch.y / 2, rect.y1, rect.y2), within(y + pitch.y / 2, rect.y1, rect.y2)];
                        const key = isLevel + line.map(value => this.#f(value)).join();
                        if(!seen.has(key)) add(isLevel, ...line);
                        seen.add(key);
                  }));
            });
            return lines;
      }

      #codeSpots = new Map();

      /**
       * the biggest clear spot for the LED code on a panel, from the top left: off the LEDs, Wagos, holes, group borders and transformers, and where it can
       * be out from under the supports and wires. @returns {{x: number, y: number, w: number, h: number}|null} its middle; null = no room, or no code
       */
      #codeSpot(panel) {
            const {ledCode, led, bead, plan, supports} = this.#data;
            if(!ledCode) return null;
            if(this.#codeSpots.has(panel)) return this.#codeSpots.get(panel);
            const {rect, side} = panel, round = (x, y, w, h) => ({x1: x - w, x2: x + w, y1: y - h, y2: y + h});
            const solid = [
                  ...panel.leds.map(([x, y]) => round(x, y, led.width / 2, led.height / 2 + bead.diameter)), ...panel.rivets.map(([x, y]) => round(x, y, 3, 3)), ...panel.holes.map(([x, y]) => round(x, y, 7, 7)), ...panel.slots,
                  ...this.#jointsOn(panel).map(joint => round(joint.x, joint.y, LEDWiringPlan.footprint(joint).w, LEDWiringPlan.footprint(joint).h)),
                  ...(plan?.transformers ?? []).filter(transformer => transformer.side === side).map(({x, y, length, height}) => round(x, y, length / 2, height / 2)),
                  ...this.#groupBorders(panel).map(([[ax, ay], [bx, by]]) => ({x1: Math.min(ax, bx), x2: Math.max(ax, bx), y1: Math.min(ay, by), y2: Math.max(ay, by)}))
            ];
            const above = [
                  ...supports.map(({vertical, at, from, to, size}) => vertical ? {x1: at - size / 2, x2: at + size / 2, y1: from, y2: to} : {x1: from, x2: to, y1: at - size / 2, y2: at + size / 2}),
                  ...(plan?.cables ?? []).filter(cable => cable.side === side).flatMap(cable => {
                        const path = LEDWiringPlan.wireRoute(cable);
                        return path.slice(1).map(([x, y], i) => ({x1: Math.min(x, path[i][0]), x2: Math.max(x, path[i][0]), y1: Math.min(y, path[i][1]), y2: Math.max(y, path[i][1])}));
                  })
            ];
            const wide = LightboxDrawings.#penWidth(LightboxDrawings.#glyphs(ledCode)), clear = 4;
            //65 mm in, the box's leg doesn't cover it
            const find = (obstacles, edge) => {
                  for(const h of [20, 15, 12, 10, 8, 6]) {
                        const w = wide * h;
                        for(let y = rect.y2 - edge - h / 2; y > rect.y1 + edge + h / 2; y -= 5) {
                              const row = obstacles.filter(({y1, y2}) => y2 > y - h / 2 - clear && y1 < y + h / 2 + clear);
                              for(let left = rect.x1 + edge; left + w < rect.x2 - edge; left += 10) {
                                    if(row.every(({x1, x2}) => x2 <= left - clear || x1 >= left + w + clear)) return {x: left + w / 2, y, w, h};
                              }
                        }
                  }
                  return null;
            };
            const spot = find([...solid, ...above], 65) ?? find([...solid, ...above], 10) ?? find(solid, 10);
            this.#codeSpots.set(panel, spot);
            return spot;
      }

      /** a panel's edge, going round its gusset slots */
      #outline(frame, {rect: {x1, x2, y1, y2}, slots}, look) {
            const cuts = slots.map(slot => ({...slot, x1: Math.max(x1, slot.x1), x2: Math.min(x2, slot.x2), y1: Math.max(y1, slot.y1), y2: Math.min(y2, slot.y2)}));
            const at = (test, key) => cuts.filter(test).sort((a, b) => a[key] - b[key]), points = [[x1, y1]];
            at(cut => cut.y1 === y1 && cut.x1 > x1 && cut.x2 < x2, "x1").forEach(cut => points.push([cut.x1, y1], [cut.x1, cut.y2], [cut.x2, cut.y2], [cut.x2, y1]));
            points.push([x2, y1]);
            at(cut => cut.x2 === x2 && cut.y1 > y1 && cut.y2 < y2, "y1").forEach(cut => points.push([x2, cut.y1], [cut.x1, cut.y1], [cut.x1, cut.y2], [x2, cut.y2]));
            points.push([x2, y2]);
            at(cut => cut.y2 === y2 && cut.x1 > x1 && cut.x2 < x2, "x1").reverse().forEach(cut => points.push([cut.x2, y2], [cut.x2, cut.y1], [cut.x1, cut.y1], [cut.x1, y2]));
            points.push([x1, y2]);
            at(cut => cut.x1 === x1 && cut.y1 > y1 && cut.y2 < y2, "y1").reverse().forEach(cut => points.push([x1, cut.y2], [cut.x2, cut.y2], [cut.x2, cut.y1], [x1, cut.y1]));
            this.#polygon(points.map(([x, y]) => [frame.X(x), frame.Y(y)]), look);
      }

      // ----- wiring -----

      #wiringPages() {
            const {panels} = this.#data;
            //every joint's key: panel by panel, up from the bottom left. J, because W5 on the panel means a 5-way Wago
            let number = 0;
            const own = panels.map(panel => {
                  const {isMirrored} = panel, row = (y) => Math.round(y / 60);
                  const joints = this.#jointsOn(panel).sort((a, b) => row(a.y) - row(b.y) || (isMirrored ? b.x - a.x : a.x - b.x)).map(joint => ({joint, key: "J" + ++number}));
                  return {panel, joints};
            });
            const keys = new Map(own.flatMap(({joints}) => joints.map(({joint, key}) => [joint, key])));
            own.forEach(({panel, joints}) => {
                  this.#wiringPage(panel, joints);
                  this.#cableTable(panel, keys);
                  this.#wagoPages(panel, joints, keys);
            });
      }

      #wiringPage(panel, joints) {
            const {rect, side, name, isMirrored} = panel, {plan, transformerColours, transformerName, pitch} = this.#data, {width, margin} = LightboxDrawings.#PAGE;
            this.#addPage("LED wiring", name + (isMirrored ? ", seen from the rear" : ""));
            const frame = this.#frame({x: margin, y: 33, w: width - 2 * margin, h: 212}, rect, isMirrored), {X, Y, scale} = frame;
            const area = this.#pageBox(frame, rect);
            this.#outline(frame, panel, {fill: "#ffffff", colour: "#222222", width: 0.35});
            const own = this.#groupsOn(panel), groups = own.map(({group}) => group);
            const labels = [];
            own.forEach(({group, places, box}) => {
                  const ys = places.map(([, y]) => y);
                  const colour = group.transformer === null ? "#7a7a7a" : transformerColours[group.transformer % transformerColours.length];
                  places.forEach(([x, y]) => this.#rect(frame, {x1: Math.max(rect.x1, x - pitch.x / 2), x2: Math.min(rect.x2, x + pitch.x / 2), y1: Math.max(rect.y1, y - pitch.y / 2), y2: Math.min(rect.y2, y + pitch.y / 2)}, {fill: LightboxDrawings.#TINTS[colour] ?? "#eeeeee"}));
                  if(group.isRing) this.#rect(frame, box, {colour, width: 0.4});
                  const rows = [...new Set(ys)].sort((a, b) => a - b), middle = Math.floor((rows.length - 1) / 2);
                  labels.push({x: (box.x1 + box.x2) / 2, y: rows.length > 1 ? (rows[middle] + rows[middle + 1]) / 2 : rows[0] + pitch.y * 0.3, colour, text: "G" + group.number + "  " + group.leds.length + " LEDs" + (group.transformer === null ? "" : "  T" + (group.transformer + 1))});
            });
            panel.leds.forEach(place => this.#led(frame, place, {isPlain: true}));
            panel.rivets.forEach(([x, y]) => this.#circle([X(x), Y(y)], 0.45, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.15}));
            this.#clipped(area, () => {
                  plan.cables.filter(cable => cable.side === side).forEach(cable => this.#cable(frame, cable, Math.max(0.28, 2.8 * scale)));
                  joints.forEach(({joint}) => this.#wago(frame, joint, {isPlain: true}));
            });
            plan.transformers.filter(transformer => transformer.side === side && transformer.x > rect.x1 && transformer.x < rect.x2).forEach(({number, x, y, length, height}) => {
                  const colour = transformerColours[(number - 1) % transformerColours.length], box = {x1: x - length / 2, x2: x + length / 2, y1: y - height / 2, y2: y + height / 2};
                  this.#rect(frame, box, {fill: colour, colour: "#222222", width: 0.25});
                  this.#text("T" + number, X(x), Y(y) + Math.min(1.6, height * scale * 0.2), {size: Math.max(5, Math.min(11, height * scale * 1.8)), bold: true, colour: "#ffffff", align: "center"});
            });
            labels.forEach(({x, y, text, colour}) => this.#tag(text, X(x), Y(y), {fill: "#ffffff", colour, size: 8.5}));
            //each key sits off the side of its Wagos the wires don't come out of
            joints.forEach(({joint, key}) => {
                  const {h} = LEDWiringPlan.footprint(joint), side = joint.facing[1] > 0 ? -1 : 1;
                  this.#key(key, X(joint.x), Y(joint.y + side * h) - side * 2.6);
            });

            const feeds = plan.transformers.filter(transformer => groups.some(group => group.transformer === transformer.number - 1));
            let y = 252;
            this.#line([margin, y - 1], [margin + 10, y - 1], {colour: LightboxDrawings.#WIRE_RED, width: 0.7});
            this.#text("Red, positive", margin + 13, y, {size: 9});
            this.#wire([[margin + 42, y - 1], [margin + 52, y - 1]], "white", 0.7);
            this.#text("White, negative", margin + 55, y, {size: 9});
            this.#key("J1", margin + 92, y - 1);
            this.#text("A joint, one red Wago and one white: see its close-up", margin + 97, y, {size: 9});
            this.#circle([margin + 194, y - 1], 0.8, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25});
            this.#text("Rivet", margin + 197, y, {size: 9});
            y += 7;
            feeds.forEach(({number, side: own, groups: fed, leds, amps}) => {
                  const text = "T" + number + ": " + transformerName + (own === side ? "" : " (on the other side)") + ", feeds G" + fed.map(group => group.number).join(", G") + ". " + leds + " LEDs, " + this.#f(amps) + " A used";
                  this.#rectangle(margin, y - 2.6, 4, 3.2, {fill: transformerColours[(number - 1) % transformerColours.length]});
                  this.#text(text, margin + 6, y, {size: 9});
                  y += 5;
            });
            this.#text("Each group is a ring: its first and last LEDs meet at one pair of Wagos. LEDs join side to side with their own " + LEDWiringPlan.LEAD_MM + " mm leads. Glue every Wago flat to the panel.", margin, Math.min(y + 1, 284), {size: 9, colour: "#555555"});
      }

      /** where the 16 AWG goes, to cut it before the panel is wired */
      #cableTable({side, rect, name, isMirrored}, keys) {
            const {plan} = this.#data, rows = new Map();
            plan.cables.filter(cable => cable.side === side).forEach(cable => {
                  const isAdded = cable.kind === "lead" && cable.ends?.every(Boolean), [x, y] = cable.points[0];
                  if(cable.kind === "lead" && !isAdded || x < rect.x1 || x > rect.x2 || y < rect.y1 || y > rect.y2) return;
                  const length = Math.ceil((LightboxDrawings.#lengthOf(LEDWiringPlan.wireRoute(cable)) + 60) / 10) * 10;
                  const ends = [0, 1].map(i => this.#endName(cable, i, keys, isMirrored)), key = [...ends, length, isAdded].join("|");
                  const row = rows.get(key) ?? {ends, length, isAdded, count: 0};
                  row.count++;
                  rows.set(key, row);
            });
            if(!rows.size) return;
            this.#addPage("Cable cut list", name);
            const list = [...rows.values()], metres = list.reduce((sum, {length, count}) => sum + length * count, 0) / 1000;
            this.#text("Cut one red and one white of each. The lengths are approximate and include 30 mm at each end; strip 11 mm for a Wago. " + this.#f(metres, 1) + " m of each colour on this panel.", LightboxDrawings.#PAGE.margin, this.#y + 3, {size: 9.5});
            this.#y += 8;
            this.#table([{title: "From", width: 120}, {title: "To", width: 120}, {title: "Cable", width: 40}, {title: "Length", width: 36, align: "right"}, {title: "Pairs", width: 24, align: "right"}],
                  list.map(({ends, length, isAdded, count}) => [...ends, isAdded ? "To suit the LED lead" : "16 AWG", String(length), String(count)]), "Cable cut list");
      }

      /** a close-up of every pair of Wagos and what goes in each way */
      #wagoPages(panel, joints, keys) {
            if(!joints.length) return;
            const {margin, width} = LightboxDrawings.#PAGE, {plan} = this.#data, {rect, side, isMirrored} = panel, across = 3, down = 3, gap = 5;
            const w = (width - 2 * margin - (across - 1) * gap) / across, h = 80, cables = plan.cables.filter(cable => cable.side === side);
            joints.forEach(({joint, key}, i) => {
                  const place = i % (across * down);
                  if(!place) this.#addPage("Wago close-ups", panel.name + (isMirrored ? ", seen from the rear" : "") + ", " + joints[i].key + " to " + joints[Math.min(joints.length, i + across * down) - 1].key);
                  const x = margin + place % across * (w + gap), y = 28 + Math.floor(place / across) * (h + gap), part = LEDWiringPlan.WAGO[joint.ways], view = {w: 84, h: 78};
                  this.#rectangle(x, y, w, h, {colour: "#9aa0a8", width: 0.25});

                  const middle = {x: joint.x - joint.facing[0] * 6, y: joint.y + joint.facing[1] * 14}, reach = {x: 48, y: 48 * view.h / view.w}, box = {x1: middle.x - reach.x, x2: middle.x + reach.x, y1: middle.y - reach.y, y2: middle.y + reach.y};
                  const frame = this.#frame({x: x + 1, y: y + 1, w: view.w, h: view.h}, box, isMirrored);
                  this.#clipped({x: x + 1, y: y + 1, w: view.w, h: view.h}, () => {
                        this.#rect(frame, box, {fill: "#eceef1"});
                        this.#outline(frame, panel, {fill: "#fbfcfd", colour: "#666666", width: 0.3});
                        const isNear = ([px, py], far) => Math.abs(px - middle.x) < reach.x + far && Math.abs(py - middle.y) < reach.y + far;
                        panel.leds.filter(place => isNear(place, 40)).forEach(place => this.#led(frame, place));
                        panel.rivets.filter(place => isNear(place, 5)).forEach(([px, py]) => this.#circle([frame.X(px), frame.Y(py)], this.#data.rivet.hole / 2 * frame.scale, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25}));
                        panel.holes.filter(place => isNear(place, 10)).forEach(([px, py]) => this.#circle([frame.X(px), frame.Y(py)], 7 * frame.scale, {fill: "#d5d8dc", colour: LightboxDrawings.#CUT, width: 0.25}));
                        const isOwn = (cable) => !!cable.ends?.some(end => end?.joint === joint);
                        [false, true].forEach(own => cables.filter(cable => isOwn(cable) === own).forEach(cable => this.#cable(frame, cable, (cable.kind === "lead" ? 1.8 : 2.8) * frame.scale, {isFaint: !own})));
                        joints.filter(other => other.joint !== joint && isNear([other.joint.x, other.joint.y], 40)).forEach(other => {
                              this.#wago(frame, other.joint, {isFaint: true});
                              if(isNear([other.joint.x, other.joint.y], -4)) this.#key(other.key, frame.X(other.joint.x), frame.Y(other.joint.y));
                        });
                        this.#wago(frame, joint);
                  });

                  const left = x + view.w + 4, room = x + w - left - 1.5;
                  this.#key(key, left + 4, y + 6, 1.6);
                  this.#text((joint.ways === 1 ? "Inline" : joint.ways + "-way") + "  (W" + joint.ways + ")", left + 11, y + 6, {size: 10, bold: true});
                  this.#text("2 x " + part.part, left + 11, y + 9.8, {size: 7.5, colour: "#555555"});
                  const fromLeft = isMirrored ? rect.x2 - joint.x : joint.x - rect.x1;
                  let line = y + 15.5;
                  line += this.#text(this.#f(fromLeft, 0) + " from the panel's left, " + this.#f(joint.y - rect.y1, 0) + " up", left, line, {size: 7.5, colour: "#555555", width: room}) + 1.5;
                  const ways = joint.ways === 1 ? 2 : joint.ways, entries = Array.from({length: ways}, (_, way) => {
                        const cable = cables.find(other => other.ends?.some(end => end?.joint === joint && end.way === way));
                        return cable ? this.#endName(cable, cable.ends.findIndex(end => end?.joint === joint && end.way === way) ? 0 : 1, keys, isMirrored) : "Spare";
                  });
                  entries.forEach((text, way) => {
                        this.#text(String(way + 1), left, line, {size: 8, bold: true});
                        line += this.#text(text, left + 4, line, {size: 8, width: room - 4}) + (ways > 5 ? 0.4 : 1.2);
                  });
                  if(line < y + h - 9) this.#text("Same ways in the red Wago and the white one", left, y + h - 5, {size: 6.8, colour: "#555555", width: room});
            });
      }

      /** what's at one end of a cable, in words */
      #endName({side, kind, points, ends}, i, keys, isMirrored) {
            const {plan, columns, rows, led} = this.#data, port = ends?.[i];
            if(port) return keys.get(port.joint) + " way " + (port.way + 1);
            const [x, y] = points[i ? points.length - 1 : 0], transformerAt = (own) => plan.transformers.find(transformer => transformer.side === own && Math.abs(transformer.x - x) < 0.5);
            if(kind === "lead") {
                  const row = rows.findIndex(at => Math.abs(at - y) < 1), column = columns.findIndex(at => Math.abs(Math.abs(at - x) - led.width / 2) < 1);
                  const group = plan.groups.find(group => group.side === side && group.leds.some(([c, r]) => c === column && r === row));
                  return row < 0 || column < 0 ? "LED" : "LED " + ((isMirrored ? columns.length - 1 - column : column) + 1) + " in row " + (row + 1) + (group ? ", G" + group.number : "");
            }
            const own = transformerAt(side), other = transformerAt(1 - side);
            if(own && !(plan.holes.some(hole => hole.side === side && Math.abs(hole.x - x) < 0.5) && i)) return "T" + own.number + " output";
            return "Through the panel" + (own || other ? (own ? " to the other side" : " to T" + other.number) : "");
      }

      static #lengthOf(path) {return path.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - path[i][0], y - path[i][1]), 0);}

      #ledPlace([column, row]) {return [this.#data.columns[column], this.#data.rows[row]];}

      #cable(frame, cable, width, {isFaint = false} = {}) {
            ["red", "white"].forEach((colour, polarity) => {
                  const path = LightboxDrawings.#distinct(LEDWiringPlan.wireRoute(cable, polarity));
                  this.#wire(ModalLightbox3D.bend(path, 6).map(([x, y]) => [frame.X(x), frame.Y(y)]), colour, width, isFaint);
            });
      }

      static #distinct(path) {return path.filter(([x, y], i) => !i || Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) > 0.5);}

      /** white wire has a grey edge so it shows on the panel */
      #wire(path, colour, width, isFaint = false) {
            if(colour === "white") {
                  this.#path(path, {colour: isFaint ? "#c5c9ce" : "#5a6068", width});
                  this.#path(path, {colour: "#ffffff", width: width * 0.62});
            } else this.#path(path, {colour: isFaint ? "#efb3b3" : LightboxDrawings.#WIRE_RED, width});
      }

      /** a pair of Wagos from above, wires in: levers over the entries, numbered as in the tables */
      #wago(frame, joint, {isPlain = false, isFaint = false} = {}) {
            const {ways, x, y, facing: [fx, fy]} = joint, {width, depth} = LEDWiringPlan.WAGO[ways], columns = Math.min(5, ways), half = depth / 2, isInline = ways === 1;
            [0, 1].forEach(polarity => {
                  const centre = (polarity ? -1 : 1) * (width / 2 + 1), place = (u, v) => fy ? [x + centre + u, y + fy * v] : [x + fx * v, y + centre + u];
                  const block = (u1, u2, v1, v2, look) => {
                        const [[ax, ay], [bx, by]] = [place(u1, v1), place(u2, v2)];
                        this.#rect(frame, {x1: Math.min(ax, bx), x2: Math.max(ax, bx), y1: Math.min(ay, by), y2: Math.max(ay, by)}, look);
                  };
                  block(-width / 2, width / 2, -half, half, {fill: isFaint ? "#eef1f4" : "#dbe3ea", colour: polarity ? "#4d545c" : LightboxDrawings.#WIRE_RED, width: isPlain ? 0.12 : 0.4});
                  if(isPlain) return block(-width / 2 + 1, width / 2 - 1, half - 8, half, {fill: "#f47a16"});
                  const pitch = LEDWiringPlan.WAGO_PITCH;
                  for(let way = 0; way < ways; way++) {
                        //the 10-way's lower deck is under its upper one: drawn half as long, further back
                        const u = isInline ? 0 : (way % 5 - (columns - 1) / 2) * pitch, isBack = ways === 10 && way < 5;
                        (isInline ? [1, -1] : [1]).forEach((end, i) => {
                              const [v1, v2] = isBack ? [half - 16, half - 10] : ways === 10 ? [half - 8, half] : [half - 11, half];
                              block(u - pitch / 2 + 0.35, u + pitch / 2 - 0.35, end * v1, end * v2, {fill: isFaint ? "#fbd3b4" : "#f47a16", colour: "#a34a05", width: 0.12});
                              const [tx, ty] = place(u, end * (v1 + v2) / 2);
                              if(!isFaint) this.#text(String(isInline ? i + 1 : way + 1), frame.X(tx), frame.Y(ty) + 1, {size: 8, bold: true, align: "center"});
                        });
                  }
            });
      }

      // ----- LEDs -----

      #led({X, Y, scale, isMirrored}, [x, y], {isPlain = false} = {}) {
            const {led} = this.#data;
            this.#ledAt(X(x + (isMirrored ? 1 : -1) * led.width / 2), Y(y + led.height / 2), scale, isPlain);
      }

      /** left, top on the page */
      #ledAt(left, top, scale, isPlain = false) {
            const {led, bead, lightColour} = this.#data, w = led.width * scale, h = led.height * scale;
            this.#rectangle(left, top, w, h, {fill: "#ffffff", colour: "#6a7078", width: Math.min(0.2, h * 0.08)});
            [-22, 0, 22].forEach(offset => this.#circle([left + w / 2 + offset * scale, top + h / 2], 5 * scale, {fill: lightColour, colour: "#8b8e92", width: Math.min(0.15, h * 0.06)}));
            if(!isPlain) this.#path([[left + bead.diameter / 2 * scale, top - scale], [left + w - bead.diameter / 2 * scale, top - scale]], {colour: "#58b4c4", width: bead.diameter * scale * 0.8});
      }

      // ----- drawing -----

      #f(value, places = 1) {return String(roundNumber(value, places));}

      #count(count, word) {return count + " " + word + (count === 1 ? "" : "s");}

      /** fits a rectangle of the box (mm, y up) into an area of the page (y down) */
      #frame({x, y, w, h}, {x1, x2, y1, y2}, isMirrored = false) {
            const scale = Math.min(w / (x2 - x1), h / (y2 - y1)), left = x + (w - (x2 - x1) * scale) / 2, top = y + (h - (y2 - y1) * scale) / 2;
            return {scale, isMirrored, X: (at) => left + (isMirrored ? x2 - at : at - x1) * scale, Y: (at) => top + (y2 - at) * scale};
      }

      #pageBox({X, Y}, {x1, x2, y1, y2}) {return {x: Math.min(X(x1), X(x2)), y: Y(y2), w: Math.abs(X(x2) - X(x1)), h: Y(y1) - Y(y2)};}

      #rect(frame, box, look) {
            const {x, y, w, h} = this.#pageBox(frame, box);
            this.#rectangle(x, y, w, h, look);
      }

      #style({fill, colour, width = 0.2}) {
            if(fill) this.#pdf.setFillColor(fill);
            if(colour) {
                  this.#pdf.setDrawColor(colour);
                  this.#pdf.setLineWidth(width);
            }
            return fill && colour ? "FD" : fill ? "F" : "S";
      }

      #rectangle(x, y, w, h, look) {this.#pdf.rect(x, y, w, h, this.#style(look));}

      #circle([x, y], radius, look) {this.#pdf.circle(x, y, radius, this.#style(look));}

      #polygon(points, look) {this.#pdf.lines(LightboxDrawings.#steps(points), ...points[0], [1, 1], this.#style(look), true);}

      #path(points, look) {
            this.#pdf.setLineCap("round");
            this.#pdf.lines(LightboxDrawings.#steps(points), ...points[0], [1, 1], this.#style(look), false);
            this.#pdf.setLineCap("butt");
      }

      static #steps(points) {return points.slice(1).map(([x, y], i) => [x - points[i][0], y - points[i][1]]);}

      #line(from, to, {dash = null, ...look}) {
            this.#style(look);
            if(dash) this.#pdf.setLineDashPattern(dash, 0);
            this.#pdf.line(...from, ...to);
            if(dash) this.#pdf.setLineDashPattern([], 0);
      }

      #clipped({x, y, w, h}, draw) {
            const pdf = this.#pdf;
            pdf.saveGraphicsState();
            pdf.rect(x, y, w, h, null);
            pdf.clip();
            pdf.discardPath();
            draw();
            pdf.restoreGraphicsState();
            pdf.setLineJoin("round");
      }

      /** @returns {number} how far down the page it goes, mm (one line's worth for text without a width) */
      #text(text, x, y, {size = 9, bold = false, colour = "#1a1a1a", align = "left", width = null, angle = 0} = {}) {
            const pdf = this.#pdf;
            pdf.setFont("helvetica", bold ? "bold" : "normal");
            pdf.setFontSize(size);
            pdf.setTextColor(colour);
            const lines = Array.isArray(text) ? text : width ? pdf.splitTextToSize(String(text), width) : [String(text)];
            pdf.text(lines, x, y, {align, angle, lineHeightFactor: 1.18});
            return lines.length * size * 0.3528 * 1.18;
      }

      #heading(text, x = LightboxDrawings.#PAGE.margin) {
            this.#text(text, x, this.#y + 3, {size: 13, bold: true});
            this.#line([x, this.#y + 5], [x + 30, this.#y + 5], {colour: LightboxDrawings.#RED, width: 0.8});
            this.#y += 11;
      }

      /** a new page if there isn't this much left */
      #room(height, title) {if(this.#y + height > LightboxDrawings.#PAGE.bottom) this.#addPage(title, "continued");}

      #table(columns, rows, title) {
            const pdf = this.#pdf, {margin} = LightboxDrawings.#PAGE, size = 9, line = size * 0.3528 * 1.18, total = columns.reduce((sum, column) => sum + column.width, 0);
            const cell = (text, column, x, y, look) => this.#text(text, column.align === "right" ? x + column.width - 2 : x + 2, y, {size, align: column.align, ...look});
            const each = (draw) => columns.reduce((x, column, i) => {
                  draw(column, x, i);
                  return x + column.width;
            }, margin);
            const header = () => {
                  this.#rectangle(margin, this.#y, total, 7, {fill: LightboxDrawings.#BLACK});
                  each((column, x) => cell(column.title, column, x, this.#y + 4.8, {bold: true, colour: "#ffffff"}));
                  this.#y += 7;
            };
            header();
            rows.forEach((row, index) => {
                  pdf.setFont("helvetica", "normal");
                  pdf.setFontSize(size);
                  const lines = row.map((text, i) => pdf.splitTextToSize(String(text), columns[i].width - 4)), height = Math.max(...lines.map(list => list.length)) * line + 2.6;
                  if(this.#y + height > LightboxDrawings.#PAGE.bottom) {
                        this.#addPage(title, "continued");
                        header();
                  }
                  if(index % 2) this.#rectangle(margin, this.#y, total, height, {fill: "#f2f3f5"});
                  each((column, x, i) => cell(lines[i], column, x, this.#y + 4.2, {bold: !i}));
                  this.#y += height;
                  this.#line([margin, this.#y], [margin + total, this.#y], {colour: "#d3d6da", width: 0.15});
            });
      }

      /** a measure between two points, level or upright, its text over the middle on white */
      #dimension([ax, ay], [bx, by], text, {bold = false} = {}) {
            const isLevel = Math.abs(ay - by) < 0.01, length = Math.hypot(bx - ax, by - ay), colour = "#444444";
            this.#line([ax, ay], [bx, by], {colour, width: 0.2});
            [[ax, ay], [bx, by]].forEach(([x, y]) => {
                  this.#line(isLevel ? [x, y - 1.6] : [x - 1.6, y], isLevel ? [x, y + 1.6] : [x + 1.6, y], {colour, width: 0.2});
                  this.#line([x - 0.8, y + 0.8], [x + 0.8, y - 0.8], {colour, width: 0.35});
            });
            const size = bold ? 9.5 : 8;
            this.#pdf.setFont("helvetica", bold ? "bold" : "normal");
            this.#pdf.setFontSize(size);
            const wide = this.#pdf.getTextWidth(text), isInside = wide + 4 < length, high = size * 0.3528;
            const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
            if(isInside) {
                  this.#rectangle(...(isLevel ? [x - wide / 2 - 1, y - high / 2, wide + 2, high] : [x - high / 2, y - wide / 2 - 1, high, wide + 2]), {fill: "#ffffff"});
                  this.#text(text, isLevel ? x - wide / 2 : x + high * 0.36, isLevel ? y + high * 0.36 : y + wide / 2, {size, bold, angle: isLevel ? 0 : 90});
            } else if(isLevel) this.#text(text, x, y + 4.4, {size: 7, align: "center"});
            else this.#text(text, x - 1.4, y + 0.9, {size: 7, align: "right"});
      }

      #tag(text, x, y, {fill, colour, size}) {
            this.#pdf.setFont("helvetica", "bold");
            this.#pdf.setFontSize(size);
            const w = this.#pdf.getTextWidth(text) + 4, h = size * 0.3528 + 2.4;
            this.#pdf.roundedRect(x - w / 2, y - h / 2, w, h, 1, 1, this.#style({fill, colour, width: 0.4}));
            this.#text(text, x, y + size * 0.3528 * 0.36, {size, bold: true, align: "center"});
      }

      /** a joint's key, white on black */
      #key(text, x, y, scale = 1) {
            const size = 6 * scale;
            this.#pdf.setFont("helvetica", "bold");
            this.#pdf.setFontSize(size);
            const w = this.#pdf.getTextWidth(text) + 1.6 * scale, h = 3.2 * scale;
            this.#pdf.roundedRect(x - w / 2, y - h / 2, w, h, h / 2.5, h / 2.5, this.#style({fill: LightboxDrawings.#BLACK, colour: "#ffffff", width: 0.2}));
            this.#text(text, x, y + size * 0.3528 * 0.36, {size, bold: true, colour: "#ffffff", align: "center"});
      }
}
