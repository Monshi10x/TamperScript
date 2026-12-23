/**
 * "Cut into pieces": for a part that's bigger than the sheet. The user draws straight cut lines over the part (a
 * suggested set is drawn to start with); each line runs right across the part. The pieces are re-nested in its place.
 * Opened from the Sheet card / Nest modal via SVGCutfile.openCutModal. Created fresh per click (removeOnHide).
 *
 * options = {
 *   part             NestGeometry part (the uncut original)
 *   lines            existing cut lines [[x1,y1,x2,y2],...] (mm, relative to the part's bounding box) or null
 *   sheetW, sheetH   the Sheet card's own sheet (mm): pieces that fit it nest there
 *   sheetSizes       other sheet sizes of the same material that may be ticked for the job: [{width, height, stocked}] (mm)
 *   jobSheets        the sizes ticked so far: [[width, height], ...]
 *   margin           sheet margin (mm)
 *   rotation         nesting rotation setting ("90", "flip", ...)
 *   onApply(lines, jobSheets)   lines = [] removes the cuts; jobSheets = the ticked sizes (saved for the whole SVG card)
 * }
 * A piece goes on the card's sheet when it fits, else on the smallest ticked size that fits (the Sheet card nests it there).
 */
class ModalNestCut extends ModalJoinHelper {
      static SNAP_DEGREES = 3;
      /** On-screen sizes (px), kept the same at any zoom */
      static LABEL_PX = 13;
      static MIN_LABEL_PX = 7;
      static SHEET_LABEL_PX = 12;
      static HANDLE_PX = 6;
      /** zoom range, relative to the fitted view */
      static MAX_ZOOM_IN = 50;
      static MAX_ZOOM_OUT = 4;

      static MEASURE_GAP_PX = 22;
      static METHOD_SETTING = "nestCut_suggestMethod";
      /** piece fills: on the card's sheet / on a larger ticked sheet / fits no ticked sheet */
      static FILL_CARD_SHEET = "#bfe3bf";
      static FILL_OTHER_SHEET = "#bcd6f5";
      static FILL_TOO_BIG = "#f3b5b5";

      #options;
      #part;
      #lines = [];
      #selected = -1;
      #svg;
      #layerSheets;
      #layerMeasures;
      #layerPieces;
      #layerLines;
      #f_status;
      #f_method;
      #bounds;
      /** [{width, height, usableW, usableH, isCard, stocked, ticked}]: the card's sheet first, then the others by area */
      #sheets = [];
      #drag = null;
      #pan = null;
      #lastDown = null;
      #onKeyDown = null;
      /** viewBox: the fitted view and the current (zoomed/panned) one, in drawing units */
      #fitView;
      #view;
      #resizeObserver = null;
      #redrawFrame = 0;

      get lines() {return this.#lines.map(l => l.slice());}

      constructor(headerText, options = {}) {
            super(headerText || "Cut Part Into Pieces", 1, null, {
                  path: "Quick Price / SVG Cut File",
                  context: "Cut into pieces",
                  eyebrow: "Part size",
                  pieceNoun: "piece",
                  hint: "Drag across the part to cut · Scroll to zoom · Right-drag to pan",
                  note: "Pieces are re-nested in the part's place.",
                  applyText: "Apply cuts →",
                  onApply: () => this.#apply(),
                  closeText: "Cancel"
            });
            this.#options = options;
            this.#part = options.part;
            this.shouldHideOnEnterKeyPress = false;
            this.container.classList.add("cd-lightstage", "cd-nestcut");
            this.modalOpaqueBackground.style.zIndex = "1006";

            this.#sheets = ModalNestCut.#sheetList(options);
            const b = NestGeometry.ringBounds(this.#part.outer);
            this.#bounds = {x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY};

            this.#buildBody();
            this.setViewControls({
                  zoomBy: (factor) => this.#zoomBy(factor),
                  fit: () => this.#setView({...this.#fitView}),
                  zoomPercent: () => this.#fitView.w / this.#view.w * 100
            });
            this.#lines = (options.lines && options.lines.length ? options.lines : this.#suggest()).map(l => l.slice());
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

      /** the card's sheet, then the other sizes of the material (deduplicated, by area), with their usable size and tick */
      static #sheetList(options) {
            const margin = Number(options.margin) || 0;
            const key = (w, h) => Math.round(Math.max(w, h)) + "x" + Math.round(Math.min(w, h));
            const ticked = new Set((options.jobSheets || []).map(([w, h]) => key(w, h)));
            const make = (width, height, extra) => ({
                  width: Math.max(width, height),
                  height: Math.min(width, height),
                  usableW: Math.max(width, height) - margin * 2,
                  usableH: Math.min(width, height) - margin * 2,
                  ...extra
            });
            const list = [make(options.sheetW, options.sheetH, {isCard: true, stocked: true, ticked: true})];
            const seen = new Set([key(options.sheetW, options.sheetH)]);
            const others = (options.sheetSizes || []).filter(s => s.width > 0 && s.height > 0).slice().sort((a, b) => a.width * a.height - b.width * b.height);
            for(const size of others) {
                  const k = key(size.width, size.height);
                  if(seen.has(k)) continue;
                  seen.add(k);
                  list.push(make(size.width, size.height, {isCard: false, stocked: size.stocked !== false, ticked: ticked.has(k)}));
            }
            return list;
      }

      get #tickedSheets() {return this.#sheets.filter(s => s.ticked && s.usableW > 0 && s.usableH > 0);}

      /** the ticked sizes other than the card's own: [[width, height], ...] */
      get jobSheets() {return this.#sheets.filter(s => s.ticked && !s.isCard).map(s => [s.width, s.height]);}

      get #method() {return this.#f_method?.[1]?.value === "offcut" ? "offcut" : "even";}

      #suggest() {
            const card = this.#sheets[0];
            return NestGeometry.suggestCuts(this.#part, card.usableW, card.usableH, this.#options.rotation, {
                  sheets: this.#tickedSheets.map(s => ({w: s.usableW, h: s.usableH})),
                  method: this.#method
            });
      }

      /** the sheet a piece goes on: the card's sheet if it fits, else the smallest ticked one that fits, else null */
      #sheetFor(piece) {
            for(const sheet of this.#tickedSheets) {
                  if(NestGeometry.fitsSheet(piece, sheet.usableW, sheet.usableH, this.#options.rotation)) return sheet;
            }
            return null;
      }

      static #sizeText(sheet) {return Math.round(sheet.width) + "x" + Math.round(sheet.height);}

      static #readSetting(key, fallback) {
            try {
                  return typeof GM_getValue === "function" ? GM_getValue(key, fallback) : fallback;
            } catch(error) {
                  return fallback;
            }
      }

      #buildBody() {
            const card = this.#sheets[0];
            const button = (text, onClick, parent, className = "cd-button") => {
                  const element = document.createElement("button");
                  element.type = "button";
                  element.className = className;
                  element.textContent = text;
                  element.addEventListener("click", onClick);
                  parent.appendChild(element);
                  return element;
            };

            const cuts = this.addInspectorSection("Cuts");
            this.#f_status = document.createElement("p");
            this.#f_status.className = "cd-stat";
            cuts.appendChild(this.#f_status);
            const methodRow = document.createElement("div");
            cuts.appendChild(methodRow);
            const savedMethod = ModalNestCut.#readSetting(ModalNestCut.METHOD_SETTING, "even");
            const methodIndex = Math.max(0, NestGeometry.SUGGEST_METHODS.findIndex(([value]) => value === savedMethod));
            this.#f_method = createDropdown_Infield("Suggest Method", methodIndex, "", NestGeometry.SUGGEST_METHODS.map(([value, text]) => createDropdownOption(text, value)), () => {
                  try {if(typeof GM_setValue === "function") GM_setValue(ModalNestCut.METHOD_SETTING, this.#method);} catch(error) { }
            }, methodRow);
            this.markFieldRoles(methodRow);
            this.#f_method[0].dataset.cdRole = "wide";
            const actions = document.createElement("div");
            actions.className = "cd-grid2";
            cuts.appendChild(actions);
            button("Suggest cuts", () => {
                  this.#lines = this.#suggest();
                  this.#selected = -1;
                  this.#redraw();
            }, actions, "cd-button cd-primarybtn");
            button("Remove all", () => {
                  this.#lines = [];
                  this.#selected = -1;
                  this.#redraw();
            }, actions);
            button("Add upright cut", () => this.#addLine("v"), actions);
            button("Add level cut", () => this.#addLine("h"), actions);
            if(this.#options.lines && this.#options.lines.length) {
                  button("Don't cut (restore part)", () => {
                        const jobSheets = this.jobSheets;
                        this.hide();
                        if(this.#options.onApply) this.#options.onApply([], jobSheets);
                  }, actions, "cd-button cd-span2");
            }

            //sheet sizes for the job: the card's sheet always, plus any ticked sizes of the same material (pieces too big for the card's sheet go on them)
            const sheetBox = this.addInspectorSection("Sheet sizes for this job");
            sheetBox.classList.add("cd-checks");
            this.#sheets.forEach(sheet => {
                  const label = ModalNestCut.#sizeText(sheet) + (sheet.isCard ? " (card's sheet)" : sheet.stocked ? "" : " (not stocked)");
                  const tick = this.createCheckField(label, sheet.ticked, () => {
                        sheet.ticked = tick[1].checked;
                        this.#redraw();
                  }, sheetBox);
                  //the card's own sheet is always used
                  if(sheet.isCard) tick[1].disabled = true;
            });
            if(this.#sheets.length === 1) {
                  const none = document.createElement("p");
                  none.className = "cd-subtle";
                  none.textContent = "(no other sizes of this material)";
                  sheetBox.appendChild(none);
            }

            const help = this.addInspectorSection("How to cut");
            const helpText = document.createElement("p");
            helpText.className = "cd-subtle";
            helpText.textContent = "The card's sheet fits " + Math.round(card.usableW) + " x " + Math.round(card.usableH) + "mm (after margins). " +
                  "Drag across the part to add a cut (hold Shift for any angle; otherwise it snaps level/upright). Drag a cut's ends to move them, drag its middle to slide it, double-click (or select + Delete) to remove it. " +
                  "Each cut runs right across the part. Pieces are green on the card's sheet, blue on a larger ticked sheet, red when no ticked sheet fits.";
            help.appendChild(helpText);

            const holder = this.stageElement;
            //room round the part for the sheet labels and the overall measures
            const pad = Math.max(this.#bounds.w, this.#bounds.h) * 0.09 + 20;
            const svg = document.createElementNS(SVG_NAMESPACE_URI, "svg");
            this.#svg = svg;
            //fit the part and the largest sheet outline (drawn from the part's top left)
            const fitW = Math.max(this.#bounds.w, ...this.#sheets.map(s => s.usableW));
            const fitH = Math.max(this.#bounds.h, ...this.#sheets.map(s => s.usableH));
            this.#fitView = {x: this.#bounds.x - pad, y: this.#bounds.y - pad, w: fitW + pad * 2, h: fitH + pad * 2};
            this.#view = {...this.#fitView};
            svg.setAttribute("viewBox", [this.#view.x, this.#view.y, this.#view.w, this.#view.h].join(" "));
            svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
            svg.setAttribute("style", "position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;user-select:none;touch-action:none;");
            holder.appendChild(svg);

            //the ticked sheets' usable areas (for scale) and the overall measures: drawn by #drawSheets / #drawMeasures
            this.#layerSheets = document.createElementNS(SVG_NAMESPACE_URI, "g");
            this.#layerMeasures = document.createElementNS(SVG_NAMESPACE_URI, "g");
            this.#layerMeasures.setAttribute("pointer-events", "none");
            this.#layerPieces = document.createElementNS(SVG_NAMESPACE_URI, "g");
            this.#layerLines = document.createElementNS(SVG_NAMESPACE_URI, "g");
            svg.appendChild(this.#layerSheets);
            svg.appendChild(this.#layerPieces);
            svg.appendChild(this.#layerMeasures);
            svg.appendChild(this.#layerLines);

            svg.addEventListener("pointerdown", (event) => this.#pointerDown(event));
            svg.addEventListener("pointermove", (event) => this.#pointerMove(event));
            svg.addEventListener("pointerup", (event) => this.#pointerUp(event));
            svg.addEventListener("pointercancel", (event) => this.#pointerUp(event));
            svg.addEventListener("wheel", (event) => this.#onWheel(event), {passive: false});
            //right-drag pans, so no context menu
            svg.addEventListener("contextmenu", (event) => event.preventDefault());

            //labels are sized in screen pixels: re-size them when the viewer's size changes (including when the modal first shows)
            if(typeof ResizeObserver === "function") {
                  this.#resizeObserver = new ResizeObserver(() => this.#applyViewScale());
                  this.#resizeObserver.observe(svg);
            }
      }

      //ZOOM / PAN (the viewBox; #toLocal uses the screen CTM, so cutting works at any zoom)

      #setView(view) {
            const minW = this.#fitView.w / ModalNestCut.MAX_ZOOM_IN;
            const maxW = this.#fitView.w * ModalNestCut.MAX_ZOOM_OUT;
            if(view.w < minW || view.w > maxW) return;
            this.#view = view;
            this.#svg.setAttribute("viewBox", [view.x, view.y, view.w, view.h].join(" "));
            this.#applyViewScale();
            this.refreshZoomLabel();
      }

      /** factor > 1 zooms in, about a point in drawing units (default: the middle of the view) */
      #zoomBy(factor, point = null) {
            const v = this.#view;
            const p = point || {x: v.x + v.w / 2, y: v.y + v.h / 2};
            const s = 1 / factor;
            //keeps p at the same place on screen (also with "meet" letterboxing: the offset doesn't change)
            this.#setView({x: p.x - (p.x - v.x) * s, y: p.y - (p.y - v.y) * s, w: v.w * s, h: v.h * s});
      }

      #onWheel(event) {
            event.preventDefault();
            const [lx, ly] = this.#toLocal(event);
            this.#zoomBy(Math.exp(-event.deltaY * 0.0015), {x: lx + this.#bounds.x, y: ly + this.#bounds.y});
      }

      /** drawing units per screen pixel at the current zoom */
      #unitsPerPx() {
            const ctm = this.#svg.getScreenCTM?.();
            const pxPerUnit = ctm ? Math.hypot(ctm.a, ctm.b) : 0;
            if(pxPerUnit > 0 && Number.isFinite(pxPerUnit)) return 1 / pxPerUnit;
            //not laid out yet (modal not shown): guess from the box; the ResizeObserver corrects it once it shows
            const width = this.#svg.clientWidth || 900;
            const height = this.#svg.clientHeight || 500;
            return Math.max(this.#view.w / width, this.#view.h / height);
      }

      /**
       * Sizes the text and handles for the current zoom: a fixed size on screen, and piece labels also shrink to fit
       * inside their own piece (so they never overlap) and are hidden when that's too small to read - zoom in to see them.
       */
      #applyViewScale() {
            if(!this.#svg) return;
            const upp = this.#unitsPerPx();

            this.#drawSheets(upp);
            this.#drawMeasures(upp);

            const labels = this.#layerPieces.querySelectorAll("text[data-fit-w]");
            for(const label of labels) {
                  const chars = Math.max(1, label.textContent.length);
                  const fitW = Number(label.dataset.fitW), fitH = Number(label.dataset.fitH);
                  const maxSize = ModalNestCut.LABEL_PX * upp;
                  //the biggest size that fits the piece, written across it or (tall, thin pieces) up it
                  const across = Math.min(maxSize, fitW * 0.9 / (chars * 0.6), fitH * 0.5);
                  const upwards = Math.min(maxSize, fitH * 0.9 / (chars * 0.6), fitW * 0.5);
                  const rotate = upwards > across;
                  const size = rotate ? upwards : across;
                  label.setAttribute("font-size", size);
                  label.setAttribute("stroke-width", size * 0.2);
                  if(rotate) label.setAttribute("transform", "rotate(-90 " + label.getAttribute("x") + " " + label.getAttribute("y") + ")");
                  else label.removeAttribute("transform");
                  label.style.display = size >= ModalNestCut.MIN_LABEL_PX * upp ? "" : "none";
            }

            const handles = this.#layerLines.querySelectorAll("circle[data-handle]");
            for(const handle of handles) handle.setAttribute("r", ModalNestCut.HANDLE_PX * upp);
      }

      #svgElement(tag, attributes, parent, text = null) {
            const element = document.createElementNS(SVG_NAMESPACE_URI, tag);
            for(const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
            if(text !== null) element.textContent = text;
            parent.appendChild(element);
            return element;
      }

      /** each ticked sheet's usable area from the part's top left (dashed), labelled at its top right (the card's sheet at its top left) */
      #drawSheets(upp) {
            const layer = this.#layerSheets;
            layer.textContent = "";
            const {x, y} = this.#bounds;
            for(const sheet of this.#tickedSheets) {
                  const colour = sheet.isCard ? "#888" : "#3b78c4";
                  this.#svgElement("rect", {x, y, width: sheet.usableW, height: sheet.usableH, fill: "none", stroke: colour,
                        "stroke-dasharray": (8 * upp) + " " + (5 * upp), "vector-effect": "non-scaling-stroke", "pointer-events": "none"}, layer);
                  this.#svgElement("text", {x: sheet.isCard ? x : x + sheet.usableW, y: y - 5 * upp, "text-anchor": sheet.isCard ? "start" : "end",
                        "font-size": ModalNestCut.SHEET_LABEL_PX * upp, fill: colour, "pointer-events": "none"}, layer,
                        "usable " + ModalNestCut.#sizeText(sheet) + " sheet: " + Math.round(sheet.usableW) + " x " + Math.round(sheet.usableH));
            }
      }

      /** the part's overall width (below it) and height (left of it), sized and placed for the zoom */
      #drawMeasures(upp) {
            const layer = this.#layerMeasures;
            layer.textContent = "";
            const {x, y, w, h} = this.#bounds;
            const gap = ModalNestCut.MEASURE_GAP_PX * upp, tick = 5 * upp, font = ModalNestCut.LABEL_PX * upp;
            const colour = "#333";
            const line = (x1, y1, x2, y2) => this.#svgElement("line", {x1, y1, x2, y2, stroke: colour, "stroke-width": 1, "vector-effect": "non-scaling-stroke"}, layer);
            const text = (tx, ty, content, extra = {}) => this.#svgElement("text", {x: tx, y: ty, "font-size": font, fill: colour, stroke: "#fafafa", "stroke-width": font * 0.25,
                  "paint-order": "stroke", "text-anchor": "middle", ...extra}, layer, content);

            //overall width: below the part and below any sheet outline that reaches further down
            const lowest = Math.max(h, ...this.#tickedSheets.map(s => s.usableH));
            const my = y + lowest + gap;
            line(x, y + h + 3 * upp, x, my + tick);
            line(x + w, y + h + 3 * upp, x + w, my + tick);
            line(x, my, x + w, my);
            line(x - tick, my + tick, x + tick, my - tick);
            line(x + w - tick, my + tick, x + w + tick, my - tick);
            text(x + w / 2, my + 4 * upp, Math.round(w) + " mm", {"dominant-baseline": "hanging"});

            //overall height
            const mx = x - gap;
            line(x - 3 * upp, y, mx - tick, y);
            line(x - 3 * upp, y + h, mx - tick, y + h);
            line(mx, y, mx, y + h);
            line(mx - tick, y + tick, mx + tick, y - tick);
            line(mx - tick, y + h + tick, mx + tick, y + h - tick);
            const ty = y + h / 2, tx = mx - 4 * upp;
            text(tx, ty, Math.round(h) + " mm", {transform: "rotate(-90 " + tx + " " + ty + ")"});
      }

      /** full redraw (pieces + labels) at most once a frame, for live updates while dragging */
      #scheduleRedraw() {
            if(this.#redrawFrame) return;
            this.#redrawFrame = requestAnimationFrame(() => {
                  this.#redrawFrame = 0;
                  this.#redraw();
            });
      }

      /** Apply cuts (the settings panel's main button) */
      #apply() {
            const lines = this.lines;
            const jobSheets = this.jobSheets;
            this.hide();
            if(this.#options.onApply) this.#options.onApply(lines, jobSheets);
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
            //right or middle button: pan
            if(event.button === 1 || event.button === 2) {
                  this.#pan = {clientX: event.clientX, clientY: event.clientY, view: {...this.#view}, upp: this.#unitsPerPx()};
                  this.#svg.setPointerCapture?.(event.pointerId);
                  this.#svg.style.cursor = "grabbing";
                  event.preventDefault();
                  return;
            }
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
            const pan = this.#pan;
            if(pan) {
                  const v = pan.view;
                  this.#setView({x: v.x - (event.clientX - pan.clientX) * pan.upp, y: v.y - (event.clientY - pan.clientY) * pan.upp, w: v.w, h: v.h});
                  return;
            }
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
            //the line follows the pointer straight away; the pieces and their labels catch up once a frame
            this.#redraw({linesOnly: true});
            this.#scheduleRedraw();
      }

      #pointerUp(event) {
            if(this.#pan) {
                  this.#pan = null;
                  this.#svg.style.cursor = "crosshair";
                  return;
            }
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
                        dot.setAttribute("r", ModalNestCut.HANDLE_PX * this.#unitsPerPx());
                        dot.setAttribute("fill", selected ? COLOUR.Orange : "white");
                        dot.setAttribute("stroke", COLOUR.Red);
                        dot.setAttribute("vector-effect", "non-scaling-stroke");
                        dot.setAttribute("data-line", index);
                        dot.setAttribute("data-handle", name);
                        dot.style.cursor = "grab";
                        this.#layerLines.appendChild(dot);
                  }
            });
            if(options.linesOnly) {
                  this.#applyViewScale();
                  return;
            }
            //this full redraw covers any one still waiting for a frame
            if(this.#redrawFrame) {
                  cancelAnimationFrame(this.#redrawFrame);
                  this.#redrawFrame = 0;
            }

            //pieces: green on the card's sheet, blue on a larger ticked sheet, red when no ticked sheet fits
            const {pieces, error} = this.#pieces();
            this.#layerPieces.innerHTML = "";
            let tooBig = 0;
            const perSheet = new Map();
            const k = NestGeometry.unitToMm;
            pieces.forEach(piece => {
                  const sheet = this.#sheetFor(piece);
                  if(sheet) perSheet.set(sheet, (perSheet.get(sheet) || 0) + 1);
                  else tooBig++;
                  const fill = !sheet ? ModalNestCut.FILL_TOO_BIG : sheet.isCard ? ModalNestCut.FILL_CARD_SHEET : ModalNestCut.FILL_OTHER_SHEET;
                  const path = document.createElementNS(ns, "path");
                  path.setAttribute("d", piece.d.join(" "));
                  path.setAttribute("transform", "scale(" + k + ")");
                  path.setAttribute("fill", fill);
                  path.setAttribute("fill-rule", "evenodd");
                  path.setAttribute("stroke", "#222");
                  path.setAttribute("stroke-width", "1");
                  path.setAttribute("vector-effect", "non-scaling-stroke");
                  this.#layerPieces.appendChild(path);
                  const b = NestGeometry.ringBounds(piece.outer);
                  const label = document.createElementNS(ns, "text");
                  label.setAttribute("x", (b.minX + b.maxX) / 2);
                  label.setAttribute("y", (b.minY + b.maxY) / 2);
                  label.setAttribute("text-anchor", "middle");
                  label.setAttribute("dominant-baseline", "central");
                  label.setAttribute("fill", "#222");
                  //a light halo so the size reads over the cut lines
                  label.setAttribute("stroke", fill);
                  label.setAttribute("paint-order", "stroke");
                  label.setAttribute("pointer-events", "none");
                  //the room the label has: #applyViewScale sizes it to fit inside its piece
                  label.dataset.fitW = b.maxX - b.minX;
                  label.dataset.fitH = b.maxY - b.minY;
                  label.textContent = Math.round(piece.widthMm) + " x " + Math.round(piece.heightMm) + (sheet && !sheet.isCard ? " on " + ModalNestCut.#sizeText(sheet) : "");
                  this.#layerPieces.appendChild(label);
            });
            this.#applyViewScale();
            this.updateSummary(pieces.length, {width: this.#bounds.w, height: this.#bounds.h});
            if(error) {
                  this.#f_status.textContent = "Can't cut: " + error;
                  this.#f_status.classList.add("cd-bad");
                  this.#f_status.classList.remove("cd-good");
            } else {
                  const onSheets = this.#tickedSheets.filter(s => perSheet.has(s)).map(s => perSheet.get(s) + " on " + ModalNestCut.#sizeText(s)).join(", ");
                  this.#f_status.textContent = pieces.length + " piece" + (pieces.length === 1 ? "" : "s") + (onSheets ? " - " + onSheets : "") +
                        (tooBig ? " - " + tooBig + " too big for every ticked sheet" : "");
                  this.#f_status.classList.toggle("cd-bad", !!tooBig);
                  this.#f_status.classList.toggle("cd-good", !tooBig);
            }
      }

      hide() {
            if(this.#onKeyDown) {
                  document.removeEventListener("keydown", this.#onKeyDown);
                  this.#onKeyDown = null;
            }
            this.#resizeObserver?.disconnect();
            this.#resizeObserver = null;
            if(this.#redrawFrame) cancelAnimationFrame(this.#redrawFrame);
            this.#redrawFrame = 0;
            super.hide();
      }
}
