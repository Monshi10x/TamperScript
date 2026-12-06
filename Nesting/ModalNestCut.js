/**
 * "Cut into pieces": for a part that's bigger than the sheet. The user draws straight cut lines over the part (a
 * suggested set is drawn to start with); each line runs right across the part. The pieces are re-nested in its place.
 * Opened from the Sheet card / Nest modal via SVGCutfile.openCutModal. Created fresh per click (removeOnHide).
 *
 * options = {
 *   part             NestGeometry part (the uncut original)
 *   lines            existing cut lines [[x1,y1,x2,y2],...] (mm, relative to the part's bounding box) or null
 *   sheetW, sheetH   sheet the pieces must fit (mm)
 *   margin           sheet margin (mm)
 *   rotation         nesting rotation setting ("90", "flip", ...)
 *   onApply(lines)   lines = [] removes the cuts
 * }
 */
class ModalNestCut extends Modal {
      static SNAP_DEGREES = 3;

      #options;
      #part;
      #lines = [];
      #selected = -1;
      #svg;
      #layerPieces;
      #layerLines;
      #f_status;
      #bounds;
      #usableW = 0;
      #usableH = 0;
      #drag = null;
      #lastDown = null;
      #onKeyDown = null;

      get lines() {return this.#lines.map(l => l.slice());}

      constructor(headerText, options = {}) {
            super(headerText || "Cut Part Into Pieces", null);
            this.#options = options;
            this.#part = options.part;
            this.shouldHideOnEnterKeyPress = false;
            this.container.style.width = "70%";
            this.container.style.height = "85%";
            this.modalOpaqueBackground.style.zIndex = "1006";

            const margin = Number(options.margin) || 0;
            this.#usableW = Math.max(options.sheetW, options.sheetH) - margin * 2;
            this.#usableH = Math.min(options.sheetW, options.sheetH) - margin * 2;
            const b = NestGeometry.ringBounds(this.#part.outer);
            this.#bounds = {x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY};

            this.#buildBody();
            this.#buildFooter();
            this.#lines = (options.lines && options.lines.length ? options.lines : NestGeometry.suggestCuts(this.#part, this.#usableW, this.#usableH, options.rotation)).map(l => l.slice());
            this.#redraw();

            this.#onKeyDown = (event) => {
                  if((event.key === "Delete" || event.key === "Backspace") && this.#selected >= 0 && !/input|textarea/i.test(event.target?.tagName || "")) {
                        this.#lines.splice(this.#selected, 1);
                        this.#selected = -1;
                        this.#redraw();
                        event.preventDefault();
                  }
            };
            document.addEventListener("keydown", this.#onKeyDown);
      }

      #buildBody() {
            const body = this.getBodyElement();
            const info = createDivStyle5(null, "Cut Lines", body)[1];
            createText("Part " + Math.round(this.#bounds.w) + " x " + Math.round(this.#bounds.h) + "mm. The sheet fits " + Math.round(this.#usableW) + " x " + Math.round(this.#usableH) + "mm (after margins). " +
                  "Drag across the part to add a cut (hold Shift for any angle; otherwise it snaps level/upright). Drag a cut's ends to move them, drag its middle to slide it, double-click (or select + Delete) to remove it. " +
                  "Each cut runs right across the part.", "width:calc(100% - 20px);margin:6px 10px;font-size:12px;", info);
            const row = createDiv("width:calc(100% - 20px);display:flex;align-items:center;gap:10px;margin:6px 10px;flex-wrap:wrap;", null, info);
            createButton("Suggest Cuts", "width:130px;height:32px;margin:0px;", () => {
                  this.#lines = NestGeometry.suggestCuts(this.#part, this.#usableW, this.#usableH, this.#options.rotation);
                  this.#selected = -1;
                  this.#redraw();
            }, row);
            createButton("Add Upright Cut", "width:140px;height:32px;margin:0px;", () => this.#addLine("v"), row);
            createButton("Add Level Cut", "width:130px;height:32px;margin:0px;", () => this.#addLine("h"), row);
            createButton("Remove All", "width:120px;height:32px;margin:0px;", () => {
                  this.#lines = [];
                  this.#selected = -1;
                  this.#redraw();
            }, row);
            this.#f_status = createText("", "font-size:14px;font-weight:bold;", row);

            const holder = createDiv("width:calc(100% - 20px);height:calc(100% - 150px);min-height:380px;margin:6px 10px;border:1px solid #999;background:#fafafa;", null, body);
            const pad = Math.max(this.#bounds.w, this.#bounds.h) * 0.06 + 20;
            const svg = document.createElementNS(SVG_NAMESPACE_URI, "svg");
            svg.setAttribute("viewBox", [this.#bounds.x - pad, this.#bounds.y - pad, this.#bounds.w + pad * 2, this.#bounds.h + pad * 2].join(" "));
            svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
            svg.setAttribute("style", "width:100%;height:100%;cursor:crosshair;user-select:none;touch-action:none;");
            holder.appendChild(svg);
            this.#svg = svg;

            //the usable sheet area, for scale
            const sheet = document.createElementNS(SVG_NAMESPACE_URI, "rect");
            sheet.setAttribute("x", this.#bounds.x);
            sheet.setAttribute("y", this.#bounds.y);
            sheet.setAttribute("width", this.#usableW);
            sheet.setAttribute("height", this.#usableH);
            sheet.setAttribute("fill", "none");
            sheet.setAttribute("stroke", "#888");
            sheet.setAttribute("stroke-dasharray", "20 12");
            sheet.setAttribute("vector-effect", "non-scaling-stroke");
            svg.appendChild(sheet);
            const sheetLabel = document.createElementNS(SVG_NAMESPACE_URI, "text");
            sheetLabel.setAttribute("x", this.#bounds.x + 4);
            sheetLabel.setAttribute("y", this.#bounds.y - pad * 0.25);
            sheetLabel.setAttribute("font-size", pad * 0.4);
            sheetLabel.setAttribute("fill", "#888");
            sheetLabel.textContent = "usable sheet " + Math.round(this.#usableW) + " x " + Math.round(this.#usableH);
            svg.appendChild(sheetLabel);

            this.#layerPieces = document.createElementNS(SVG_NAMESPACE_URI, "g");
            this.#layerLines = document.createElementNS(SVG_NAMESPACE_URI, "g");
            svg.appendChild(this.#layerPieces);
            svg.appendChild(this.#layerLines);

            svg.addEventListener("pointerdown", (event) => this.#pointerDown(event));
            svg.addEventListener("pointermove", (event) => this.#pointerMove(event));
            svg.addEventListener("pointerup", (event) => this.#pointerUp(event));
            svg.addEventListener("pointercancel", (event) => this.#pointerUp(event));
      }

      #buildFooter() {
            this.addFooterElement(createButton("Cancel", "width:100px;float:right;", () => this.hide()));
            this.addFooterElement(createButton("Apply Cuts", "width:130px;float:right;background-color:" + COLOUR.Orange + ";color:white;", () => {
                  const lines = this.lines;
                  this.hide();
                  if(this.#options.onApply) this.#options.onApply(lines);
            }));
            if(this.#options.lines && this.#options.lines.length) {
                  this.addFooterElement(createButton("Don't Cut (restore part)", "width:200px;float:right;", () => {
                        this.hide();
                        if(this.#options.onApply) this.#options.onApply([]);
                  }));
            }
      }

      /** a new cut through the middle of the part (relative coordinates) */
      #addLine(direction) {
            const {w, h} = this.#bounds;
            this.#lines.push(direction === "v" ? [w / 2, -10, w / 2, h + 10] : [-10, h / 2, w + 10, h / 2]);
            this.#selected = this.#lines.length - 1;
            this.#redraw();
      }

      /** pointer -> part-relative mm */
      #toLocal(event) {
            const pt = this.#svg.createSVGPoint();
            pt.x = event.clientX;
            pt.y = event.clientY;
            const ctm = this.#svg.getScreenCTM();
            const p = ctm ? pt.matrixTransform(ctm.inverse()) : pt;
            return [p.x - this.#bounds.x, p.y - this.#bounds.y];
      }

      /** level / upright unless Shift is held */
      #snap(x1, y1, x2, y2, free) {
            if(free) return [x2, y2];
            const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
            const toLevel = Math.min(Math.abs(angle), Math.abs(180 - Math.abs(angle)));
            const toUpright = Math.abs(90 - Math.abs(angle));
            if(toLevel <= 45) return [x2, y1];
            if(toUpright < 45) return [x1, y2];
            return [x2, y2];
      }

      #pointerDown(event) {
            if(event.button !== 0) return;
            const [x, y] = this.#toLocal(event);
            const target = event.target;
            const lineIndex = target?.getAttribute?.("data-line");
            const handle = target?.getAttribute?.("data-handle");
            if(lineIndex !== null && lineIndex !== undefined) {
                  const index = Number(lineIndex);
                  //double-click a cut to remove it (handled here: pointerdown redraws the lines, so dblclick can't find them)
                  const now = Date.now();
                  if(this.#lastDown && this.#lastDown.index === index && now - this.#lastDown.time < 450) {
                        this.#lastDown = null;
                        this.#lines.splice(index, 1);
                        this.#selected = -1;
                        this.#redraw();
                        event.preventDefault();
                        return;
                  }
                  this.#lastDown = {index, time: now};
                  this.#selected = index;
                  this.#drag = {mode: handle === "a" ? "a" : handle === "b" ? "b" : "move", index, startX: x, startY: y, original: this.#lines[index].slice()};
            } else {
                  this.#lines.push([x, y, x, y]);
                  this.#selected = this.#lines.length - 1;
                  this.#drag = {mode: "new", index: this.#selected, startX: x, startY: y};
            }
            this.#svg.setPointerCapture?.(event.pointerId);
            this.#redraw();
            event.preventDefault();
      }

      #pointerMove(event) {
            const drag = this.#drag;
            if(!drag) return;
            const [x, y] = this.#toLocal(event);
            const line = this.#lines[drag.index];
            if(!line) return;
            if(drag.mode === "new" || drag.mode === "b") {
                  const [sx, sy] = this.#snap(line[0], line[1], x, y, event.shiftKey);
                  line[2] = sx;
                  line[3] = sy;
            } else if(drag.mode === "a") {
                  const [sx, sy] = this.#snap(line[2], line[3], x, y, event.shiftKey);
                  line[0] = sx;
                  line[1] = sy;
            } else {
                  const dx = x - drag.startX, dy = y - drag.startY;
                  const o = drag.original;
                  this.#lines[drag.index] = [o[0] + dx, o[1] + dy, o[2] + dx, o[3] + dy];
            }
            this.#redraw({linesOnly: true});
      }

      #pointerUp(event) {
            const drag = this.#drag;
            if(!drag) return;
            this.#drag = null;
            const line = this.#lines[drag.index];
            //a click without a drag doesn't make a cut
            if(drag.mode === "new" && line && Math.hypot(line[2] - line[0], line[3] - line[1]) < Math.max(this.#bounds.w, this.#bounds.h) * 0.01) {
                  this.#lines.splice(drag.index, 1);
                  this.#selected = -1;
            }
            if(line) this.#lines[drag.index] = line.map(v => Math.round(v * 10) / 10);
            this.#redraw();
      }

      /** pieces for the current lines (or the error) */
      #pieces() {
            try {
                  return {pieces: NestGeometry.splitPart(this.#part, this.#lines)};
            } catch(error) {
                  return {pieces: [], error: String(error?.message || error)};
            }
      }

      #redraw(options = {}) {
            const ns = SVG_NAMESPACE_URI;
            const scale = Math.max(this.#bounds.w, this.#bounds.h);
            //lines (drawn extended across the part, as they cut)
            this.#layerLines.innerHTML = "";
            this.#lines.forEach((line, index) => {
                  const selected = index === this.#selected;
                  const [ax, ay, bx, by] = [line[0] + this.#bounds.x, line[1] + this.#bounds.y, line[2] + this.#bounds.x, line[3] + this.#bounds.y];
                  const len = Math.hypot(bx - ax, by - ay) || 1;
                  const ux = (bx - ax) / len, uy = (by - ay) / len, reach = scale * 2;
                  const extended = document.createElementNS(ns, "line");
                  extended.setAttribute("x1", ax - ux * reach);
                  extended.setAttribute("y1", ay - uy * reach);
                  extended.setAttribute("x2", bx + ux * reach);
                  extended.setAttribute("y2", by + uy * reach);
                  extended.setAttribute("stroke", COLOUR.Red);
                  extended.setAttribute("stroke-width", "1");
                  extended.setAttribute("stroke-dasharray", "6 6");
                  extended.setAttribute("vector-effect", "non-scaling-stroke");
                  extended.setAttribute("pointer-events", "none");
                  this.#layerLines.appendChild(extended);

                  const body = document.createElementNS(ns, "line");
                  body.setAttribute("x1", ax);
                  body.setAttribute("y1", ay);
                  body.setAttribute("x2", bx);
                  body.setAttribute("y2", by);
                  body.setAttribute("stroke", selected ? COLOUR.Orange : COLOUR.Red);
                  body.setAttribute("stroke-width", selected ? "4" : "3");
                  body.setAttribute("vector-effect", "non-scaling-stroke");
                  body.setAttribute("data-line", index);
                  body.style.cursor = "move";
                  this.#layerLines.appendChild(body);
                  //a wide invisible hit area
                  const hit = body.cloneNode();
                  hit.setAttribute("stroke", "transparent");
                  hit.setAttribute("stroke-width", "14");
                  this.#layerLines.appendChild(hit);

                  for(const [name, x, y] of [["a", ax, ay], ["b", bx, by]]) {
                        const dot = document.createElementNS(ns, "circle");
                        dot.setAttribute("cx", x);
                        dot.setAttribute("cy", y);
                        dot.setAttribute("r", scale * 0.012 + 2);
                        dot.setAttribute("fill", selected ? COLOUR.Orange : "white");
                        dot.setAttribute("stroke", COLOUR.Red);
                        dot.setAttribute("vector-effect", "non-scaling-stroke");
                        dot.setAttribute("data-line", index);
                        dot.setAttribute("data-handle", name);
                        dot.style.cursor = "grab";
                        this.#layerLines.appendChild(dot);
                  }
            });
            if(options.linesOnly) return;

            //pieces: green when they fit the sheet, red when they still don't
            const {pieces, error} = this.#pieces();
            this.#layerPieces.innerHTML = "";
            let tooBig = 0;
            const k = NestGeometry.unitToMm;
            pieces.forEach(piece => {
                  const fits = NestGeometry.fitsSheet(piece, this.#usableW, this.#usableH, this.#options.rotation);
                  if(!fits) tooBig++;
                  const path = document.createElementNS(ns, "path");
                  path.setAttribute("d", piece.d.join(" "));
                  path.setAttribute("transform", "scale(" + k + ")");
                  path.setAttribute("fill", fits ? "#bfe3bf" : "#f3b5b5");
                  path.setAttribute("fill-rule", "evenodd");
                  path.setAttribute("stroke", "#222");
                  path.setAttribute("stroke-width", "1");
                  path.setAttribute("vector-effect", "non-scaling-stroke");
                  this.#layerPieces.appendChild(path);
                  const b = NestGeometry.ringBounds(piece.outer);
                  const label = document.createElementNS(ns, "text");
                  label.setAttribute("x", (b.minX + b.maxX) / 2);
                  label.setAttribute("y", (b.minY + b.maxY) / 2);
                  label.setAttribute("font-size", Math.max(10, scale * 0.025));
                  label.setAttribute("text-anchor", "middle");
                  label.setAttribute("fill", "#222");
                  label.setAttribute("pointer-events", "none");
                  label.textContent = Math.round(piece.widthMm) + " x " + Math.round(piece.heightMm);
                  this.#layerPieces.appendChild(label);
            });
            if(error) {
                  this.#f_status.textContent = "Can't cut: " + error;
                  this.#f_status.style.color = COLOUR.Red;
            } else {
                  this.#f_status.textContent = pieces.length + " piece" + (pieces.length === 1 ? "" : "s") + (tooBig ? " - " + tooBig + " still too big for the sheet" : " - all fit the sheet");
                  this.#f_status.style.color = tooBig ? COLOUR.Red : COLOUR.Green;
            }
      }

      hide() {
            if(this.#onKeyDown) {
                  document.removeEventListener("keydown", this.#onKeyDown);
                  this.#onKeyDown = null;
            }
            super.hide();
      }
}
