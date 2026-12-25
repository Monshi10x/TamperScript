/**
 * The workshop drawings for a lightbox, as a PDF: the 3D views, cut list, parts, welding schedule, LED panels, router files, wiring and a
 * close-up of every Wago. It only draws: ModalLightbox3D works out what's in the box (#workshopData) and takes the pictures.
 * A3 pages in mm, except the router files, which are bare pages at the panel's real size.
 *
 * Panels are drawn from their LED side, so a double-sided box's rear panels are mirrored: {x, y} below are from the middle of the box, as seen
 * from the front, and a frame (see #frame) turns them into places on the page.
 */
class LightboxDrawings extends WorkshopPdf {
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

      /** @param {{jsPDF: Function, data: object, images: {title: string, note: string, url: string, width: number, height: number}[]}} options */
      constructor({jsPDF, data, images}) {
            super({jsPDF, data, product: "Lightbox"});

            const [cover, ...others] = images;
            this._coverPage(cover, "The box");
            if(data.cuts.length) this.#cutListPage();
            this.#partsPage();
            if(data.weld.length) data.weld.forEach(piece => this.#weldPage(piece));
            others.filter(({isCoating}) => !isCoating).forEach(image => this._imagePage(image));
            if(data.coating) this.#coatingPage(others.find(({isCoating}) => isCoating));
            this.#panelPages();
            if(data.face) this.#facePages();
            if(data.plan) this.#wiringPages();
            this._finishPages();
      }

      // ----- pages -----

      /** which faces are powdercoated or painted, and how the area and its cost (2pac: its litres) are worked out */
      #coatingPage(image) {
            const {coating: {areas, colours, rate, perimeter, sqm, girth, charged, boxQty, finishText, section, litresPerSqm}, boxes} = this._data, {margin, width} = WorkshopPdf.PAGE, f = (value) => this._f(value, 3), money = (value) => "$" + value.toFixed(2);
            const isPaint = !!litresPerSqm, hasBox = !isPaint && charged.hasBox, capping = areas.find(({part}) => part === "capping"), title = isPaint ? "2pac painting" : "Powdercoating";
            const amount = (area) => isPaint ? [f(litresPerSqm) + " L / m\u00b2", f(area * litresPerSqm) + " L"] : [money(rate) + " / m\u00b2", money(area * rate)];
            this._addPage(title, boxes);
            this._image(image, {x: margin, y: 28, w: 250, h: 150});
            this._text((isPaint ? "Coloured = painted. Grey = not painted." : "Coloured = coated. Grey = not coated.") + " Pulled apart so every part shows.", margin, 183, {size: 9, colour: "#555555"});

            //the wall cut through, its coated faces in the same colours
            const scale = 0.62, left = 312, top = 62, x = (u) => left + u * scale, y = (d) => top + (section.depth - d) * scale;
            this._text("One wall, cut through", 276, 34, {size: 11, bold: true});
            this._text("Seen from the end of the box: front at the top, outside on the left", 276, 38.4, {size: 7.5, colour: "#555555"});
            [[section.box, "#b9c0c9"], [section.capping, "#dfe3e8"]].forEach(([outlines, fill]) => outlines.forEach((outline, i) => this._polygon(outline.map(([u, d]) => [x(u), y(d)]), {fill: i ? "#ffffff" : fill, colour: "#222222", width: 0.15})));
            areas.filter(({part}) => part !== "frame").forEach(({part, side, front}) => {
                  const isCapping = part === "capping", away = isCapping ? 1.2 : 3.4, look = {colour: colours[part], width: 1.4}, from = section.depth - side, at = x(isCapping ? 0 : section.inset) - away;
                  this._line([at, y(section.depth) - (front ? away : 0)], [at, y(from)], look);
                  this._dimension([at - (isCapping ? 8 : 17), y(section.depth)], [at - (isCapping ? 8 : 17), y(from)], String(side));
                  if(!front) return;
                  this._line([at, y(section.depth) - away], [x(front), y(section.depth) - away], look);
                  this._dimension([x(0), y(section.depth) - 8], [x(front), y(section.depth) - 8], String(front));
            });
            areas.forEach(({part, name, side}, i) => {
                  this._rectangle(345, 118 + i * 7, 5, 3.6, {fill: colours[part]});
                  this._text(name + (part === "frame" ? ", " + side + " deep" : ""), 352, 121 + i * 7, {size: 9});
            });

            this._y = 191;
            this._heading(isPaint ? "Area and paint" : "Area and cost");
            const round = f(perimeter / 1000) + " m";
            const totals = (area) => boxQty > 1 ? [["Total for " + boxQty + " boxes", "", "", "", f(area * boxQty) + " m\u00b2", ...amount(area * boxQty)]] : [];
            if(hasBox) this._table([{title: "Part", width: 56}, {title: "Charged size", width: 92}, {title: "", width: 30}, {title: "", width: 30}, {title: "Area", width: 34, align: "right"}, {title: "Rate, coat only", width: 40, align: "right"}, {title: "Cost", width: 34, align: "right"}],
                  [...charged.items.map(({part, name, width: w, height: h, sqm: area}) => [name, part === "box" ? this._f(w) + " x " + this._f(h) + " mm" : capping.side + " side + " + capping.front + " front" + (capping.count > 1 ? ", x " + capping.count + " sides" : "") + ", x " + f(w / 1000) + " m round", "", "", f(area) + " m\u00b2", ...amount(area)]),
                        ["Total for one box", "", "", "", f(charged.sqm) + " m\u00b2", ...amount(charged.sqm)], ...totals(charged.sqm)], title);
            else this._table([{title: "Part", width: 56}, {title: isPaint ? "Painted width" : "Coated width", width: 92}, {title: "Sides", width: 20, align: "right"}, {title: "Round the box", width: 40, align: "right"}, {title: "Area", width: 34, align: "right"}, {title: isPaint ? "Paint used" : "Rate, coat only", width: 40, align: "right"}, {title: isPaint ? "Paint" : "Cost", width: 34, align: "right"}],
                  [...areas.map(({name, side, front, count, sqm: area}) => [name, front ? side + " side + " + front + " front = " + (side + front) + " mm" : side + " mm deep", String(count), round, f(area) + " m\u00b2", ...amount(area)]),
                        ["Total for one box", this._f(girth) + " mm in all", "", round, f(sqm) + " m\u00b2", ...amount(sqm)], ...totals(sqm)], title);
            this._y += 6;
            [
                  hasBox ? "Box = width x height of one face, single- or double-sided: the powdercoater charges for the room it takes in their booth. The capping is separate pieces, so its coated faces are charged on top." : "Area = " + (isPaint ? "painted" : "coated") + " width x sides x round the box. Round the box = 2 x (width + height) = " + this._f(perimeter) + " mm; nothing is taken off for the mitres.",
                  isPaint ? "Paint = area x " + f(litresPerSqm) + " L a square metre, the same litres as the quote." : "Cost = area x " + money(rate) + " a square metre, coat only: before markup and GST, with no set-up fee. The quote's own price comes from the Corebridge part \"Outsource - (sqm) - Powdercoating (ACE) Coat Only\".",
                  ...(areas.some(({part}) => part === "box") ? [] : ["Only the capping is " + (isPaint ? "painted" : "coated") + ": it covers the box's walls."]),
                  ...(finishText ? ["Finish: " + finishText] : [])
            ].forEach(text => {this._y += this._text(text, margin, this._y, {size: 9.5, width: width - 2 * margin}) + 1.6;});
      }

      #cutListPage() {
            const {cuts, sheets, boxes} = this._data;
            this._addPage("Cut list", boxes);
            this._heading("Extrusion, angle and RHS");
            this._table([{title: "Item", width: 58}, {title: "Material", width: 92}, {title: "Qty", width: 16, align: "right"}, {title: "Length", width: 24, align: "right"}, {title: "Ends", width: 62}, {title: "Total", width: 24, align: "right"}, {title: "Notes", width: 120}],
                  cuts.map(({item, material, qty, length, ends, note = ""}) => [item, material, String(qty), this._f(length), ends, this._f(qty * length / 1000, 2) + " m", note]), "Cut list");
            this._text("Lengths are to the long point of a mitre.", WorkshopPdf.PAGE.margin, this._y + 5, {size: 8.5, colour: "#555555"});
            this._y += 13;
            if(!sheets.length) return;
            this._room(30, "Cut list");
            this._heading("Sheet");
            this._table([{title: "Item", width: 58}, {title: "Material", width: 92}, {title: "Qty", width: 16, align: "right"}, {title: "Width", width: 24, align: "right"}, {title: "Height", width: 24, align: "right"}, {title: "Notes", width: 182}],
                  sheets.map(({item, material, qty, width, height, note = ""}) => [item, material, String(qty), this._f(width), this._f(height), note]), "Cut list");
      }

      #partsPage() {
            this._addPage("Parts and materials", this._data.boxes);
            this._table([{title: "Item", width: 78}, {title: "Quantity", width: 40, align: "right"}, {title: "Notes", width: 278}], this._data.parts.map(({item, qty, note = ""}) => [item, String(qty), note]), "Parts and materials");
      }

      // ----- welding -----

      /**
       * a piece from the front with the walls round it: every member's middle from the inside of the outer wall. The walls are drawn thicker than
       * they are, outwards, so the inside faces the measures are taken from are in their real places.
       * walls = the sides that have one (a split box's piece is open at a join)
       */
      #weldPage({title, note, outside, inside, walls, members, gussets, joiners, count, section}) {
            this._addPage("Welding schedule", title + (count ? "  (" + count + ")" : ""));
            const {width, margin} = WorkshopPdf.PAGE, uprights = members.filter(member => member.vertical), levels = members.filter(member => !member.vertical);
            const frame = this._frame({x: margin + (levels.length ? 40 : 22), y: 45, w: width - 2 * margin - (levels.length ? 60 : 42), h: 100}, outside);
            const {X, Y} = frame, wall = Math.max(2.4 / frame.scale, inside.x1 - outside.x1, outside.y2 - inside.y2);
            const drawn = {x1: inside.x1 - (walls.left ? wall : 0), x2: inside.x2 + (walls.right ? wall : 0), y1: inside.y1 - (walls.bottom ? wall : 0), y2: inside.y2 + (walls.top ? wall : 0)};
            this._rect(frame, drawn, {fill: "#aab3be"});
            this._rect(frame, inside, {fill: "#ffffff"});
            //each wall's two faces and its mitres; nothing across an open end
            const edge = (x1, y1, x2, y2, look = {}) => this._line([X(x1), Y(y1)], [X(x2), Y(y2)], {colour: "#222222", width: 0.35, ...look});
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
                  this._rect(frame, box, {fill: isJoin ? "#f9c9a6" : "#c4ccd6", colour: "#222222", width: 0.2});
                  this._line(vertical ? [X(at), Y(to) - 1.5] : [X(from) - 1.5, Y(at)], vertical ? [X(at), Y(from) + 1.5] : [X(to) + 1.5, Y(at)], {colour: LightboxDrawings.#WIRE_RED, width: 0.15, dash: [3, 0.8, 0.6, 0.8]});
            });
            gussets.forEach(({x, y, isAlongWidth, end}) => this._line([X(x), Y(y)], isAlongWidth ? [X(x), Y(y - end * 72)] : [X(x - end * 72), Y(y)], {colour: "#7a3fb0", width: 0.6}));
            joiners.forEach(box => this._rect(frame, box, {fill: "#7fb2e5", colour: "#1d4f80", width: 0.15}));

            //from one end, like a tape hooked on the inside
            const tape = (list, isUpright) => {
                  const start = isUpright ? inside.x1 : inside.y1, stop = isUpright ? inside.x2 : inside.y2, base = isUpright ? Y(drawn.y1) + 5 : X(drawn.x1) - 5, from = isUpright ? Y(inside.y1) - base : base - X(inside.x1);
                  const at = (value) => isUpright ? X(value) : Y(value), point = (along, away) => isUpright ? [along, base + away] : [base - away, along];
                  this._line(point(at(start), 3), point(at(stop), 3), {colour: "#444444", width: 0.2});
                  const step = isUpright ? 4 : 3;
                  let last = -Infinity, row = 0;
                  [{at: start, text: "0"}, ...list.map(member => ({at: member.at, text: this._f(member.at - start), bold: true})), {at: stop, text: this._f(stop - start)}].forEach(stopAt => {
                        const place = at(stopAt.at);
                        row = Math.abs(place - last) < (isUpright ? 11 : 4) ? (row + 1) % 3 : 0;
                        last = place;
                        const shift = !isUpright && row ? -3.6 * row : 0, end = point(place + shift, 4.5 + row * step);
                        this._line(point(place, from), point(place, 4), {colour: "#444444", width: 0.2});
                        this._line(point(place, 4), end, {colour: "#444444", width: 0.2});
                        const [x, y] = point(place + shift, 5 + row * step);
                        this._text(stopAt.text, isUpright ? x : x - 0.5, isUpright ? y + 2.8 : y + 1.1, {size: 8, bold: stopAt.bold, align: isUpright ? "center" : "right"});
                  });
            };
            if(uprights.length || !levels.length) tape(uprights, true);
            if(levels.length) tape(levels, false);
            this._dimension([X(drawn.x1), Y(drawn.y2) - 6], [X(drawn.x2), Y(drawn.y2) - 6], this._f(outside.x2 - outside.x1) + " outside", {bold: true});
            this._dimension([X(drawn.x2) + 8, Y(drawn.y1)], [X(drawn.x2) + 8, Y(drawn.y2)], this._f(outside.y2 - outside.y1) + " outside", {bold: true});
            this._y = Math.max(Y(drawn.y1) + 26, 150);
            this._y += this._text(note, margin, this._y, {size: 9, width: width - 2 * margin}) + 4;
            if(section && members.length) this.#weldSection(section, this._y);
            const gaps = (list, start) => list.map((member, i) => member.at - (i ? list[i - 1].at : start));
            const rows = [[uprights, inside.x1, "Upright"], [levels, inside.y1, "Level"]].flatMap(([list, start, name]) => {
                  const steps = gaps(list, start);
                  return list.map((member, i) => [name + " " + (i + 1), member.name, this._f(member.at - start), this._f(steps[i]), this._f(member.to - member.from), member.weld]);
            });
            this._table([{title: "Member", width: 30}, {title: "What", width: 96}, {title: "Centre from inside", width: 40, align: "right"}, {title: "From the last one", width: 38, align: "right"}, {title: "Length", width: 28, align: "right"}, {title: "Weld", width: 78}],
                  rows, "Welding schedule");
            const gussetRows = [[true, 1, "Top wall, from the left"], [true, -1, "Bottom wall, from the left"], [false, -1, "Left wall, from the bottom"], [false, 1, "Right wall, from the bottom"]].map(([isAlongWidth, end, name]) => {
                  const own = gussets.filter(gusset => gusset.isAlongWidth === isAlongWidth && gusset.end === end).map(({x, y}) => isAlongWidth ? x - inside.x1 : y - inside.y1).sort((a, b) => a - b);
                  return own.length ? [name, own.map(value => this._f(value)).join(",  ")] : null;
            }).filter(Boolean);
            if(!gussetRows.length) return;
            this._y += 5;
            this._room(30, "Welding schedule");
            this._heading("Gussets (3 mm, purple): middles from the inside of the box");
            this._table([{title: "Wall", width: 70}, {title: "Middles", width: 240}], gussetRows, "Welding schedule");
      }

      /**
       * beside the table: one wall cut through and the first support next to it (the space between is shortened), where the tape goes.
       * outlines = the wall's own, [in from its outside, depth from the back][]; insideAt = its inside face
       */
      #weldSection({outlines, name, depth, insideAt, support: {size, wall, depth: supportDepth}}, top) {
            const scale = Math.min(0.42, 60 / depth), left = 340, supportAt = insideAt + 70, x = (u) => left + u * scale, y = (d) => top + 15 + (depth - d) * scale;
            this._text("Where to measure from", left - 8, top + 3, {size: 11, bold: true});
            this._text("Seen from the end of the box, back at the bottom", left - 8, top + 7.2, {size: 7.5, colour: "#555555"});
            outlines.forEach((outline, i) => this._polygon(outline.map(([u, d]) => [x(u), y(d)]), {fill: i ? "#ffffff" : "#aab3be", colour: "#222222", width: 0.2}));
            const tube = (inset, look) => this._rectangle(x(supportAt - size / 2 + inset), y(supportDepth + size - inset), (size - 2 * inset) * scale, (size - 2 * inset) * scale, {colour: "#222222", width: 0.2, ...look});
            tube(0, {fill: "#c4ccd6"});
            tube(wall, {fill: "#ffffff"});
            const base = y(0) + 7, red = {colour: LightboxDrawings.#WIRE_RED, width: 0.25};
            this._line([x(insideAt), y(supportDepth)], [x(insideAt), base + 2], red);
            this._line([x(supportAt), y(supportDepth + size) - 2], [x(supportAt), base + 2], {...red, dash: [3, 0.8, 0.6, 0.8]});
            this._dimension([x(insideAt), base], [x(supportAt), base], "measure");
            const tip = (from, to, text) => {
                  this._line(from, to, {colour: "#444444", width: 0.2});
                  this._text(text, to[0] + 1, to[1] + 1, {size: 8});
            };
            const right = x(supportAt + size / 2) + 5;
            tip([x(supportAt + size / 2), y(supportDepth + size / 2)], [right, y(supportDepth + size / 2)], "Middle of the RHS");
            tip([x(insideAt), y(supportDepth + size / 2)], [right, y(supportDepth + size / 2) - 13], "Inside of the wall");
            this._text(name, x(0), y(depth) - 1.5, {size: 8});
      }

      // ----- LED panels -----

      #panelPages() {
            const {panels} = this._data, unique = [];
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
      #jointsOn({side, rect}) {return (this._data.plan?.joints ?? []).filter(joint => joint.side === side && joint.x >= rect.x1 && joint.x <= rect.x2 && joint.y >= rect.y1 && joint.y <= rect.y2);}

      /** the panel as it's made up: LEDs, silicone, rivet holes and the sizes to check them by */
      #panelPage(names, panel) {
            const {rect, leds, rivets, holes, slots, isMirrored} = panel, {width, margin} = WorkshopPdf.PAGE, {led, bead, rivet, panelName} = this._data;
            this._addPage(panelName, names.join(", ") + "  (make " + names.length + ")");
            const frame = this._frame({x: margin + 28, y: 34, w: width - 2 * margin - 36, h: 160}, rect, isMirrored);
            this.#outline(frame, panel, {fill: "#f7f8fa", colour: "#222222", width: 0.35});
            leds.forEach(place => this.#led(frame, place));
            rivets.forEach(([x, y]) => this._circle([frame.X(x), frame.Y(y)], Math.max(0.55, rivet.hole / 2 * frame.scale), {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25}));
            holes.forEach(([x, y]) => this._circle([frame.X(x), frame.Y(y)], 7 * frame.scale, {fill: "#ffffff", colour: LightboxDrawings.#CUT, width: 0.25}));
            this.#wagoMarks(frame, panel, 0.12);
            this.#panelMeasures(frame, panel);

            const top = 222, fit = "The panel is 2 mm smaller than its opening, 1 mm at each edge, to allow for the welds moving";
            if(!leds.length) {
                  //an unlit box's back
                  [this._count(rivets.length, "rivet hole") + " (blue), " + rivet.hole + " mm, drilled right through", ...(slots.length ? [this._count(slots.length, "slot") + " for the gussets"] : []), fit, "Gloss white side in, matte white side out"
                        + (isMirrored ? ". Seen from the rear of the box" : "")].forEach((text, i) => this._text(text, margin, top + i * 6, {size: 10}));
                  return;
            }
            //what each LED needs, bigger than life
            const scale = 1.1, x = margin + 8, w = led.width * scale, h = led.height * scale;
            this._text("Each LED", margin, top - 7, {size: 11, bold: true});
            this._rectangle(x - 5, top - 1, w + 10, h + 14, {fill: "#f7f8fa", colour: "#c9ccd1", width: 0.15});
            this.#ledAt(x, top + 6, scale);
            this._line([x, top + 6 + h / 2], [x + w, top + 6 + h / 2], {colour: LightboxDrawings.#PEN, width: 0.35, dash: [2, 1]});
            const tip = (from, to, text) => {
                  this._line(from, to, {colour: "#444444", width: 0.2});
                  this._text(text, to[0] + 1.5, to[1] + 1.1, {size: 8.5});
            };
            tip([x + w - 6, top + 5.4], [x + w + 14, top + 2], "Bead of clear or white silicone, " + bead.diameter + " mm, along the whole top edge");
            tip([x + w, top + 6 + h / 2], [x + w + 14, top + 11], "Pen line from the router, under the LED: centre the LED on it, end to end");
            tip([x + w - 6, top + 6 + h * 0.9], [x + w + 14, top + 20], "LED, double-sided tape on its back, " + led.width + " x " + led.height);
            const lines = [
                  this._count(leds.length, "LED") + " on this panel, about " + Math.ceil(leds.length * bead.mlEach) + " ml of silicone",
                  this._count(rivets.length, "rivet hole") + " (blue), " + rivet.hole + " mm, drilled right through. They're clear of the LEDs and the wires, so fit the LEDs to the pen lines",
                  ...(this.#jointsOn(panel).length ? ["Wagos are drawn on by the router too: W5 is a 5-way, W1 an inline"] : []),
                  ...(slots.length ? [this._count(slots.length, "slot") + " for the gussets"] : []), ...(holes.length ? [this._count(holes.length, "hole") + " (red), 14 mm, for the cables to the other side"] : []),
                  fit,
                  ...(isMirrored ? ["Seen from the rear of the box, the side its LEDs are on"] : [])
            ];
            let line = top + 1;
            lines.forEach(text => {line += this._text(text, 245, line, {size: 9, width: 160}) + 1.8;});
      }

      /** overall size, and where the LEDs are from the left and the bottom */
      #panelMeasures({X, Y, isMirrored}, {rect, leds}) {
            const left = Math.min(X(rect.x1), X(rect.x2)), right = Math.max(X(rect.x1), X(rect.x2)), top = Y(rect.y2), bottom = Y(rect.y1), f = (value) => this._f(value);
            this._dimension([left, bottom + 12], [right, bottom + 12], f(rect.x2 - rect.x1), {bold: true});
            this._dimension([left - 21, bottom], [left - 21, top], f(rect.y2 - rect.y1), {bold: true});
            if(!leds.length) return;
            const along = [...new Set(leds.map(([x]) => roundNumber(isMirrored ? rect.x2 - x : x - rect.x1, 2)))].sort((a, b) => a - b), up = [...new Set(leds.map(([, y]) => roundNumber(y - rect.y1, 2)))].sort((a, b) => a - b);
            const x = (value) => X(isMirrored ? rect.x2 - value : rect.x1 + value), y = (value) => Y(rect.y1 + value);
            this._dimension([left, bottom + 5], [x(along[0]), bottom + 5], f(along[0]));
            if(along.length > 1) this._dimension([x(along[0]), bottom + 5], [x(along[1]), bottom + 5], f(along[1] - along[0]) + (along.length > 2 ? " (x " + (along.length - 1) + ")" : ""));
            this._dimension([left - 6, bottom], [left - 6, y(up[0])], f(up[0]));
            if(up.length > 1) this._dimension([left - 6, y(up[0])], [left - 6, y(up[1])], f(up[1] - up[0]) + (up.length > 2 ? " (x " + (up.length - 1) + ")" : ""));
      }

      /** the router's lines, big enough to check, with what each colour is */
      #routerPage(names, panel) {
            const {rect, leds, rivets, holes, slots, isMirrored} = panel, {width, margin} = WorkshopPdf.PAGE, {rivet, led} = this._data, joints = this.#jointsOn(panel);
            this._addPage("Router drawing", names.join(", ") + "  (cut " + names.length + ")");
            const frame = this._frame({x: margin + 28, y: 34, w: width - 2 * margin - 36, h: 178}, rect, isMirrored);
            this.#outline(frame, panel, {colour: LightboxDrawings.#CUT, width: 0.3});
            this.#routerMarks(frame, panel, 0.2);
            this.#panelMeasures(frame, panel);
            const key = [
                  [LightboxDrawings.#CUT, "Cut", "Outside of the panel" + (slots.length ? ", " + this._count(slots.length, "slot") + " for gussets" : "") + (holes.length ? ", " + this._count(holes.length, "cable hole") : "")],
                  [LightboxDrawings.#DRILL, "Drill", this._count(rivets.length, "rivet hole") + ", " + rivet.hole + " mm"],
                  ...(!leds.length ? [] : [[LightboxDrawings.#PEN, "Pen", this._count(leds.length, "line") + ", " + led.width + " mm: the middle of each LED" + (joints.length ? ". " + this._count(joints.length * 2, "Wago") + ": W5 = 5-way, W1 = inline" : "") + (this.#groupsOn(panel).length ? ". " + this._count(this.#groupsOn(panel).length, "LED group border") : "")
                        + (this._data.ledCode ? this.#codeSpot(panel) ? ". LED code " + this._data.ledCode : ". No room for the LED code" : "")]])
            ];
            key.forEach(([colour, name, text], i) => {
                  this._line([margin, 240 + i * 7], [margin + 14, 240 + i * 7], {colour, width: 0.6});
                  this._text(name, margin + 18, 241.2 + i * 7, {size: 10, bold: true});
                  this._text(text, margin + 32, 241.2 + i * 7, {size: 10});
            });
            this._text("2 mm ACM, gloss white face up (the " + (leds.length ? "LED side" : "inside") + ")." + (isMirrored ? " Seen from the rear of the box." : ""), 210, 241.2, {size: 10});
            this._text(this.#cutFileNote(rect), 210, 248.2, {size: 10, bold: true});
      }

      #cutScale({x1, x2, y1, y2}) {return Math.max(x2 - x1, y2 - y1) + 20 > LightboxDrawings.#LONGEST_PAGE ? 0.1 : 1;}

      /** a page the real size of what's cut, with no heading. @returns its frame */
      #barePage(rect, name, isMirrored = false) {
            const scale = this.#cutScale(rect), edge = 10 * scale, w = (rect.x2 - rect.x1) * scale, h = (rect.y2 - rect.y1) * scale, pdf = this._pdf;
            pdf.addPage([w + 2 * edge, h + 2 * edge], w >= h ? "landscape" : "portrait");
            pdf.outline.add(null, "CUT FILE " + (scale === 1 ? "1:1" : "1:10") + " - " + name, {pageNumber: pdf.getNumberOfPages()});
            return this._frame({x: edge, y: edge, w, h}, rect, isMirrored);
      }

      /** the acrylic face: a drawing with its sizes, then its cut file */
      #facePages() {
            const {margin, width: pageWidth} = WorkshopPdf.PAGE, {width, height, qty, thickness, smaller, boxWidth, boxHeight} = this._data.face;
            const rect = {x1: -width / 2, x2: width / 2, y1: -height / 2, y2: height / 2}, box = {x1: -boxWidth / 2, x2: boxWidth / 2, y1: -boxHeight / 2, y2: boxHeight / 2};
            this._addPage("Acrylic face", "(cut " + qty + ")");
            const frame = this._frame({x: margin + 28, y: 34, w: pageWidth - 2 * margin - 36, h: 178}, box);
            this._rect(frame, box, {colour: "#8a9099", width: 0.15});
            this._rect(frame, rect, {fill: "#f4f8fb", colour: LightboxDrawings.#CUT, width: 0.3});
            this.#panelMeasures(frame, {rect, leds: []});
            [[LightboxDrawings.#CUT, "Cut", "Outside of the face, " + this._f(width) + " x " + this._f(height)], ["#8a9099", "Box", "Outside of the lightbox, " + this._f(boxWidth) + " x " + this._f(boxHeight) + ", for reference: not in the cut file"]].forEach(([colour, name, text], i) => {
                  this._line([margin, 240 + i * 7], [margin + 14, 240 + i * 7], {colour, width: 0.6});
                  this._text(name, margin + 18, 241.2 + i * 7, {size: 10, bold: true});
                  this._text(text, margin + 32, 241.2 + i * 7, {size: 10});
            });
            this._text(thickness + " mm acrylic. " + smaller + " mm smaller than the lightbox on every side.", 230, 241.2, {size: 10});
            this._text(this.#cutFileNote(rect), 230, 248.2, {size: 10, bold: true, width: pageWidth - margin - 230});
            this._rect(this.#barePage(rect, "Acrylic face"), rect, {colour: LightboxDrawings.#CUT, width: 0.1});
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
            const {led, rivet} = this._data, {X, Y, scale} = frame;
            rivets.forEach(([x, y]) => this._circle([X(x), Y(y)], rivet.hole / 2 * scale, {colour: LightboxDrawings.#DRILL, width}));
            holes.forEach(([x, y]) => this._circle([X(x), Y(y)], 7 * scale, {colour: LightboxDrawings.#CUT, width}));
            //row by row, back and forth, so the pen travels least
            const rows = [...new Set(leds.map(([, y]) => y))].sort((a, b) => a - b);
            rows.forEach((row, i) => {
                  const turn = i % 2 ? -1 : 1, y = Y(row);
                  leds.filter(place => place[1] === row).sort((a, b) => turn * (a[0] - b[0])).forEach(([x]) => this._line([X(x - turn * led.width / 2), y], [X(x + turn * led.width / 2), y], {colour: LightboxDrawings.#PEN, width}));
            });
            this.#wagoMarks(frame, panel, width);
            this.#groupBorders(panel).forEach(([from, to]) => this._line([X(from[0]), Y(from[1])], [X(to[0]), Y(to[1])], {colour: LightboxDrawings.#PEN, width}));
            const spot = this.#codeSpot(panel);
            if(spot) this.#penText(this._data.ledCode, X(spot.x), Y(spot.y), {w: spot.w * scale, h: spot.h * scale}, {colour: LightboxDrawings.#PEN, width});
      }

      /** where each Wago is glued, with its size in it: W5 = 5-way, W1 = inline */
      #wagoMarks(frame, panel, width) {
            const {X, Y, scale} = frame, look = {colour: LightboxDrawings.#PEN, width};
            this.#jointsOn(panel).forEach(({x, y, ways, facing}) => [1, -1].forEach(end => {
                  const {width: wide, depth} = LEDWiringPlan.WAGO[ways], shift = end * (wide / 2 + 1);
                  const [cx, cy, w, h] = facing[1] ? [x + shift, y, wide, depth] : [x, y + shift, depth, wide];
                  this._rect(frame, {x1: cx - w / 2, x2: cx + w / 2, y1: cy - h / 2, y2: cy + h / 2}, look);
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
                  lines.forEach(line => this._path(line.map(([u, v]) => [left + u * size, y + (v - 0.5) * size]), look));
                  left += (width + LightboxDrawings.#PEN_GAP) * size;
            });
      }

      /** the LED groups on a panel, each with a border just inside its share of it. box = null for one that isn't a whole block */
      #groupsOn({side, rect}) {
            const {plan, pitch} = this._data, isHere = ([x, y]) => x > rect.x1 && x < rect.x2 && y > rect.y1 && y < rect.y2;
            return (plan?.groups ?? []).filter(group => group.side === side && isHere(this.#ledPlace(group.leds[0]))).map(group => {
                  const places = group.leds.map(led => this.#ledPlace(led)), xs = places.map(([x]) => x), ys = places.map(([, y]) => y), inset = 4;
                  const isBlock = new Set(xs).size * new Set(ys).size === places.length;
                  return {group, places, box: {x1: Math.max(rect.x1, Math.min(...xs) - pitch.x / 2) + inset, x2: Math.min(rect.x2, Math.max(...xs) + pitch.x / 2) - inset,
                        y1: Math.max(rect.y1, Math.min(...ys) - pitch.y / 2) + inset, y2: Math.min(rect.y2, Math.max(...ys) + pitch.y / 2) - inset}, isBlock};
            });
      }

      /** the groups' borders for the pen, broken where a Wago or a cable hole is. @returns {number[][][]} [[x, y], [x, y]][] */
      #groupBorders(panel) {
            const {rect} = panel, {pitch} = this._data, lines = [], near = 2;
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
                        const key = isLevel + line.map(value => this._f(value)).join();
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
            const {ledCode, led, bead, plan, supports} = this._data;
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
            this._polygon(points.map(([x, y]) => [frame.X(x), frame.Y(y)]), look);
      }

      // ----- wiring -----

      #wiringPages() {
            const {panels} = this._data;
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
            const {rect, side, name, isMirrored} = panel, {plan, transformerColours, transformerName, pitch} = this._data, {width, margin} = WorkshopPdf.PAGE;
            this._addPage("LED wiring", name + (isMirrored ? ", seen from the rear" : ""));
            const frame = this._frame({x: margin, y: 33, w: width - 2 * margin, h: 212}, rect, isMirrored), {X, Y, scale} = frame;
            const area = this._pageBox(frame, rect);
            this.#outline(frame, panel, {fill: "#ffffff", colour: "#222222", width: 0.35});
            const own = this.#groupsOn(panel), groups = own.map(({group}) => group);
            const labels = [];
            own.forEach(({group, places, box}) => {
                  const ys = places.map(([, y]) => y);
                  const colour = group.transformer === null ? "#7a7a7a" : transformerColours[group.transformer % transformerColours.length];
                  places.forEach(([x, y]) => this._rect(frame, {x1: Math.max(rect.x1, x - pitch.x / 2), x2: Math.min(rect.x2, x + pitch.x / 2), y1: Math.max(rect.y1, y - pitch.y / 2), y2: Math.min(rect.y2, y + pitch.y / 2)}, {fill: LightboxDrawings.#TINTS[colour] ?? "#eeeeee"}));
                  if(group.isRing) this._rect(frame, box, {colour, width: 0.4});
                  const rows = [...new Set(ys)].sort((a, b) => a - b), middle = Math.floor((rows.length - 1) / 2);
                  labels.push({x: (box.x1 + box.x2) / 2, y: rows.length > 1 ? (rows[middle] + rows[middle + 1]) / 2 : rows[0] + pitch.y * 0.3, colour, text: "G" + group.number + "  " + group.leds.length + " LEDs" + (group.transformer === null ? "" : "  T" + (group.transformer + 1))});
            });
            panel.leds.forEach(place => this.#led(frame, place, {isPlain: true}));
            panel.rivets.forEach(([x, y]) => this._circle([X(x), Y(y)], 0.45, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.15}));
            this._clipped(area, () => {
                  plan.cables.filter(cable => cable.side === side).forEach(cable => this.#cable(frame, cable, Math.max(0.28, 2.8 * scale)));
                  joints.forEach(({joint}) => this.#wago(frame, joint, {isPlain: true}));
            });
            plan.transformers.filter(transformer => transformer.side === side && transformer.x > rect.x1 && transformer.x < rect.x2).forEach(({number, x, y, length, height}) => {
                  const colour = transformerColours[(number - 1) % transformerColours.length], box = {x1: x - length / 2, x2: x + length / 2, y1: y - height / 2, y2: y + height / 2};
                  this._rect(frame, box, {fill: colour, colour: "#222222", width: 0.25});
                  this._text("T" + number, X(x), Y(y) + Math.min(1.6, height * scale * 0.2), {size: Math.max(5, Math.min(11, height * scale * 1.8)), bold: true, colour: "#ffffff", align: "center"});
            });
            labels.forEach(({x, y, text, colour}) => this._tag(text, X(x), Y(y), {fill: "#ffffff", colour, size: 8.5}));
            //each key sits off the side of its Wagos the wires don't come out of
            joints.forEach(({joint, key}) => {
                  const {h} = LEDWiringPlan.footprint(joint), side = joint.facing[1] > 0 ? -1 : 1;
                  this._key(key, X(joint.x), Y(joint.y + side * h) - side * 2.6);
            });

            const feeds = plan.transformers.filter(transformer => groups.some(group => group.transformer === transformer.number - 1));
            let y = 252;
            this._line([margin, y - 1], [margin + 10, y - 1], {colour: LightboxDrawings.#WIRE_RED, width: 0.7});
            this._text("Red, positive", margin + 13, y, {size: 9});
            this.#wire([[margin + 42, y - 1], [margin + 52, y - 1]], "white", 0.7);
            this._text("White, negative", margin + 55, y, {size: 9});
            this._key("J1", margin + 92, y - 1);
            this._text("A joint, one red Wago and one white: see its close-up", margin + 97, y, {size: 9});
            this._circle([margin + 194, y - 1], 0.8, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25});
            this._text("Rivet", margin + 197, y, {size: 9});
            y += 7;
            feeds.forEach(({number, side: own, groups: fed, leds, amps}) => {
                  const text = "T" + number + ": " + transformerName + (own === side ? "" : " (on the other side)") + ", feeds G" + fed.map(group => group.number).join(", G") + ". " + leds + " LEDs, " + this._f(amps) + " A used";
                  this._rectangle(margin, y - 2.6, 4, 3.2, {fill: transformerColours[(number - 1) % transformerColours.length]});
                  this._text(text, margin + 6, y, {size: 9});
                  y += 5;
            });
            this._text("Each group is a ring: its first and last LEDs meet at one pair of Wagos. LEDs join side to side with their own " + LEDWiringPlan.LEAD_MM + " mm leads. Glue every Wago flat to the panel.", margin, Math.min(y + 1, 284), {size: 9, colour: "#555555"});
      }

      /** where the 16 AWG goes, to cut it before the panel is wired */
      #cableTable({side, rect, name, isMirrored}, keys) {
            const {plan} = this._data, rows = new Map();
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
            this._addPage("Cable cut list", name);
            const list = [...rows.values()], metres = list.reduce((sum, {length, count}) => sum + length * count, 0) / 1000;
            this._text("Cut one red and one white of each. The lengths are approximate and include 30 mm at each end; strip 11 mm for a Wago. " + this._f(metres, 1) + " m of each colour on this panel.", WorkshopPdf.PAGE.margin, this._y + 3, {size: 9.5});
            this._y += 8;
            this._table([{title: "From", width: 120}, {title: "To", width: 120}, {title: "Cable", width: 40}, {title: "Length", width: 36, align: "right"}, {title: "Pairs", width: 24, align: "right"}],
                  list.map(({ends, length, isAdded, count}) => [...ends, isAdded ? "To suit the LED lead" : "16 AWG", String(length), String(count)]), "Cable cut list");
      }

      /** a close-up of every pair of Wagos and what goes in each way */
      #wagoPages(panel, joints, keys) {
            if(!joints.length) return;
            const {margin, width} = WorkshopPdf.PAGE, {plan} = this._data, {rect, side, isMirrored} = panel, across = 3, down = 3, gap = 5;
            const w = (width - 2 * margin - (across - 1) * gap) / across, h = 80, cables = plan.cables.filter(cable => cable.side === side);
            joints.forEach(({joint, key}, i) => {
                  const place = i % (across * down);
                  if(!place) this._addPage("Wago close-ups", panel.name + (isMirrored ? ", seen from the rear" : "") + ", " + joints[i].key + " to " + joints[Math.min(joints.length, i + across * down) - 1].key);
                  const x = margin + place % across * (w + gap), y = 28 + Math.floor(place / across) * (h + gap), part = LEDWiringPlan.WAGO[joint.ways], view = {w: 84, h: 78};
                  this._rectangle(x, y, w, h, {colour: "#9aa0a8", width: 0.25});

                  const middle = {x: joint.x - joint.facing[0] * 6, y: joint.y + joint.facing[1] * 14}, reach = {x: 48, y: 48 * view.h / view.w}, box = {x1: middle.x - reach.x, x2: middle.x + reach.x, y1: middle.y - reach.y, y2: middle.y + reach.y};
                  const frame = this._frame({x: x + 1, y: y + 1, w: view.w, h: view.h}, box, isMirrored);
                  this._clipped({x: x + 1, y: y + 1, w: view.w, h: view.h}, () => {
                        this._rect(frame, box, {fill: "#eceef1"});
                        this.#outline(frame, panel, {fill: "#fbfcfd", colour: "#666666", width: 0.3});
                        const isNear = ([px, py], far) => Math.abs(px - middle.x) < reach.x + far && Math.abs(py - middle.y) < reach.y + far;
                        panel.leds.filter(place => isNear(place, 40)).forEach(place => this.#led(frame, place));
                        panel.rivets.filter(place => isNear(place, 5)).forEach(([px, py]) => this._circle([frame.X(px), frame.Y(py)], this._data.rivet.hole / 2 * frame.scale, {fill: "#ffffff", colour: LightboxDrawings.#DRILL, width: 0.25}));
                        panel.holes.filter(place => isNear(place, 10)).forEach(([px, py]) => this._circle([frame.X(px), frame.Y(py)], 7 * frame.scale, {fill: "#d5d8dc", colour: LightboxDrawings.#CUT, width: 0.25}));
                        const isOwn = (cable) => !!cable.ends?.some(end => end?.joint === joint);
                        [false, true].forEach(own => cables.filter(cable => isOwn(cable) === own).forEach(cable => this.#cable(frame, cable, (cable.kind === "lead" ? 1.8 : 2.8) * frame.scale, {isFaint: !own})));
                        joints.filter(other => other.joint !== joint && isNear([other.joint.x, other.joint.y], 40)).forEach(other => {
                              this.#wago(frame, other.joint, {isFaint: true});
                              if(isNear([other.joint.x, other.joint.y], -4)) this._key(other.key, frame.X(other.joint.x), frame.Y(other.joint.y));
                        });
                        this.#wago(frame, joint);
                  });

                  const left = x + view.w + 4, room = x + w - left - 1.5;
                  this._key(key, left + 4, y + 6, 1.6);
                  this._text((joint.ways === 1 ? "Inline" : joint.ways + "-way") + "  (W" + joint.ways + ")", left + 11, y + 6, {size: 10, bold: true});
                  this._text("2 x " + part.part, left + 11, y + 9.8, {size: 7.5, colour: "#555555"});
                  const fromLeft = isMirrored ? rect.x2 - joint.x : joint.x - rect.x1;
                  let line = y + 15.5;
                  line += this._text(this._f(fromLeft, 0) + " from the panel's left, " + this._f(joint.y - rect.y1, 0) + " up", left, line, {size: 7.5, colour: "#555555", width: room}) + 1.5;
                  const ways = joint.ways === 1 ? 2 : joint.ways, entries = Array.from({length: ways}, (_, way) => {
                        const cable = cables.find(other => other.ends?.some(end => end?.joint === joint && end.way === way));
                        return cable ? this.#endName(cable, cable.ends.findIndex(end => end?.joint === joint && end.way === way) ? 0 : 1, keys, isMirrored) : "Spare";
                  });
                  entries.forEach((text, way) => {
                        this._text(String(way + 1), left, line, {size: 8, bold: true});
                        line += this._text(text, left + 4, line, {size: 8, width: room - 4}) + (ways > 5 ? 0.4 : 1.2);
                  });
                  if(line < y + h - 9) this._text("Same ways in the red Wago and the white one", left, y + h - 5, {size: 6.8, colour: "#555555", width: room});
            });
      }

      /** what's at one end of a cable, in words */
      #endName({side, kind, points, ends}, i, keys, isMirrored) {
            const {plan, columns, rows, led} = this._data, port = ends?.[i];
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

      #ledPlace([column, row]) {return [this._data.columns[column], this._data.rows[row]];}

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
                  this._path(path, {colour: isFaint ? "#c5c9ce" : "#5a6068", width});
                  this._path(path, {colour: "#ffffff", width: width * 0.62});
            } else this._path(path, {colour: isFaint ? "#efb3b3" : LightboxDrawings.#WIRE_RED, width});
      }

      /** a pair of Wagos from above, wires in: levers over the entries, numbered as in the tables */
      #wago(frame, joint, {isPlain = false, isFaint = false} = {}) {
            const {ways, x, y, facing: [fx, fy]} = joint, {width, depth} = LEDWiringPlan.WAGO[ways], columns = Math.min(5, ways), half = depth / 2, isInline = ways === 1;
            [0, 1].forEach(polarity => {
                  const centre = (polarity ? -1 : 1) * (width / 2 + 1), place = (u, v) => fy ? [x + centre + u, y + fy * v] : [x + fx * v, y + centre + u];
                  const block = (u1, u2, v1, v2, look) => {
                        const [[ax, ay], [bx, by]] = [place(u1, v1), place(u2, v2)];
                        this._rect(frame, {x1: Math.min(ax, bx), x2: Math.max(ax, bx), y1: Math.min(ay, by), y2: Math.max(ay, by)}, look);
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
                              if(!isFaint) this._text(String(isInline ? i + 1 : way + 1), frame.X(tx), frame.Y(ty) + 1, {size: 8, bold: true, align: "center"});
                        });
                  }
            });
      }

      // ----- LEDs -----

      #led({X, Y, scale, isMirrored}, [x, y], {isPlain = false} = {}) {
            const {led} = this._data;
            this.#ledAt(X(x + (isMirrored ? 1 : -1) * led.width / 2), Y(y + led.height / 2), scale, isPlain);
      }

      /** left, top on the page */
      #ledAt(left, top, scale, isPlain = false) {
            const {led, bead, lightColour} = this._data, w = led.width * scale, h = led.height * scale;
            this._rectangle(left, top, w, h, {fill: "#ffffff", colour: "#6a7078", width: Math.min(0.2, h * 0.08)});
            [-22, 0, 22].forEach(offset => this._circle([left + w / 2 + offset * scale, top + h / 2], 5 * scale, {fill: lightColour, colour: "#8b8e92", width: Math.min(0.15, h * 0.06)}));
            if(!isPlain) this._path([[left + bead.diameter / 2 * scale, top - scale], [left + w - bead.diameter / 2 * scale, top - scale]], {colour: "#58b4c4", width: bead.diameter * scale * 0.8});
      }
}
