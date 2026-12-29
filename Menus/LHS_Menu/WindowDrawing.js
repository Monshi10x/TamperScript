/**
 * The Window menu's drawing: a WindowLayout in the SVG windows' look (.tsDarkModal, cd-*, and .wd-* in Styles_Sales.css). Pick a graphic type, then click a pane to cover it
 * or drag over part of it. Select changes, moves and sizes what's there.
 *
 * Everything is drawn in mm. What should stay the same size at any zoom (labels, handles) is in a .wd-px group, which CSS scales by --wd-px: mm per screen pixel.
 */
class WindowDrawing {
      static #SNAP_PX = 9;
      static #CLICK_PX = 4;
      static #GRID_MM = 10;
      static #HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
      /** room kept round the windows when they're fitted, for the labels and the buttons on the left */
      static #ROOM_PX = {left: 138, right: 44, top: 66, bottom: 78};

      #layout;
      #onBefore;
      #onChange;
      #element;
      #stage;
      #bar;
      #barFields = {};
      #zoomLabel;
      #viewer;
      #layer;
      #overlay;
      #tool = "select";
      /** {window, pane: number, piece?: object}[]: pieces, or bare glass */
      #selected = [];
      #fitScale = 1;
      #isFollowing = true;
      #shows = {sizes: true, names: true};
      #resizes = new ResizeObserver(() => {if(this.#isFollowing) this.fit();});

      /**
       * @param {WindowLayout} layout
       * @param {{onBefore: () => void, onChange: () => void, onUndo: () => void, onRedo: () => void, onSvg: (text: string) => void, onSelect: (windows: object[]) => void}} options onBefore = about to change the layout, for undo
       */
      constructor(layout, {onBefore, onChange, onUndo, onRedo, onSvg, onSelect}) {
            this.#layout = layout;
            this.#onBefore = onBefore;
            this.#onChange = onChange;
            this.onSelect = onSelect;
            this.#build({onUndo, onRedo, onSvg});
      }

      get element() {return this.#element;}

      /** once it's on the page */
      start() {
            this.#viewer = new DragZoomSVG("100%", "100%", '<svg xmlns="http://www.w3.org/2000/svg"><g id="mainGcreatedByT"><g class="wd-layer"></g><g class="wd-overlay"></g></g></svg>', this.#stage, {
                  convertShapesToPaths: false, splitCompoundPaths: false, scaleStrokeOnScroll: false, scaleFontOnScroll: false
            });
            this.#layer = this.#viewer.svgG.querySelector(".wd-layer");
            this.#overlay = this.#viewer.svgG.querySelector(".wd-overlay");
            const onTransform = this.#viewer.onTransform;
            this.#viewer.onTransform = (event) => {
                  onTransform?.call(this.#viewer, event);
                  this.#onZoom();
            };
            this.#viewer.svg.addEventListener("wheel", () => {this.#isFollowing = false;}, {passive: true, capture: true});
            this.#resizes.observe(this.#stage);
            this.setTool("select");
            setTimeout(() => this.#isFollowing && this.fit(), 10);//after its own
      }

      close() {
            this.#resizes.disconnect();
            this.#viewer?.Close();
            this.#viewer = null;
      }

      // ----- the frame round it -----

      #build({onUndo, onRedo, onSvg}) {
            const element = this.#element = document.createElement("section");
            element.className = "vm-drawing wd-drawing tsDarkModal cd-lightstage";
            element.setAttribute("aria-label", "Drawing");
            element.innerHTML = `
                  <div class="vm-shown" role="group" aria-label="Drawing options"><span>Show</span><i class="wd-spread"></i></div>
                  <div class="cd-canvaswrap">
                        <div class="cd-stage"></div>
                        <div class="cd-tools vm-tools wd-tools" role="group" aria-label="What to draw with"></div>
                        <div class="wd-empty">Type a window's size, or add windows from a photo or SVG</div>
                        <div class="wd-bar" role="group" aria-label="Selected graphic" hidden></div>
                        <div class="cd-canvasbottom"><span class="cd-hint"><span class="cd-glyph cd-mouse"></span><span></span></span><div class="cd-zoomcontrols"></div></div>
                  </div>
                  <div class="wd-totals" aria-live="polite"></div>`;
            this.#stage = element.querySelector(".cd-stage");
            const button = (parent, className, html, label, onClick) => {
                  const made = document.createElement("button");
                  made.type = "button";
                  made.className = className;
                  made.innerHTML = html;
                  made.title = label;
                  made.setAttribute("aria-label", label);
                  made.addEventListener("click", onClick);
                  parent.append(made);
                  return made;
            };
            const icon = (paths) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";

            const shown = element.querySelector(".vm-shown"), spread = shown.querySelector(".wd-spread");
            [["sizes", "Sizes"], ["names", "Graphic names"]].forEach(([key, text]) => {
                  const toggle = button(shown, "cd-button", text, "Show " + text.toLowerCase(), () => {
                        this.#shows[key] = !this.#shows[key];
                        toggle.setAttribute("aria-pressed", String(this.#shows[key]));
                        this.draw();
                  });
                  toggle.setAttribute("aria-pressed", "true");
                  spread.before(toggle);
            });
            this.undoButton = button(shown, "cd-button cd-iconbtn wd-undo", icon('<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>'), "Undo (Ctrl+Z)", onUndo);
            this.redoButton = button(shown, "cd-button cd-iconbtn wd-undo", icon('<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>'), "Redo (Ctrl+Y)", onRedo);

            const tools = element.querySelector(".cd-tools"), addTool = (tool, html, text, label) => {
                  const made = button(tools, "cd-tool vm-tool", html + "<span></span>", label, () => this.setTool(tool));
                  made.querySelector("span").textContent = text;
                  made.dataset.tool = tool;
            };
            addTool("select", icon('<path d="m4 3 7 17 2.5-7.5L21 10z"/>'), "Select", "Select, move and size");
            WindowLayout.TYPES.forEach(({name, short, colour}) => addTool(name, `<svg viewBox="0 0 24 20" aria-hidden="true"><rect x="3" y="2" width="18" height="16" rx="2" fill="${colour}" stroke="#fff" stroke-opacity=".55"/></svg>`, short, name + ": click a pane, or drag over part of it"));
            addTool("", icon('<path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13.6 3.7a1.5 1.5 0 0 1 2.1 0l5.6 5.6a1.5 1.5 0 0 1 0 2.1L12 21M22 21H7M5 11l9 9"/>'), "Erase", "Erase: click a graphic, or drag over part of it");

            const zoom = element.querySelector(".cd-zoomcontrols"), zoomBy = (factor) => {
                  const {width, height} = this.#viewer.svg.getBoundingClientRect();
                  this.#isFollowing = false;
                  this.#viewer.panZoomInstance.zoomTo(width / 2, height / 2, factor);
            };
            button(zoom, "cd-button cd-iconbtn", "\u2212", "Zoom out", () => zoomBy(1 / 1.2));
            this.#zoomLabel = zoom.appendChild(document.createElement("span"));
            this.#zoomLabel.className = "cd-zoomlabel";
            button(zoom, "cd-button cd-iconbtn", "+", "Zoom in", () => zoomBy(1.2));
            button(zoom, "cd-button", '<span class="cd-glyph cd-fit"></span> Fit', "Fit drawing", () => this.fit());
            this.#buildBar(button, icon);

            const stage = this.#stage;
            stage.addEventListener("pointerdown", (event) => this.#onDown(event), true);
            stage.addEventListener("contextmenu", (event) => event.preventDefault());
            stage.addEventListener("dblclick", (event) => event.stopPropagation(), true);
            element.addEventListener("dragover", (event) => event.preventDefault());
            element.addEventListener("drop", async (event) => {
                  event.preventDefault();
                  const file = [...event.dataTransfer.files].find(({name, type}) => type === "image/svg+xml" || /\.svg$/i.test(name));
                  if(file) onSvg(await file.text());
                  else if(event.dataTransfer.files.length) Toast.notify("Drop an SVG here. For a photo, use From a photo or SVG.", 5000, {position: "top-right"});
            });
      }

      setTool(tool) {
            this.#tool = tool;
            this.#element.querySelectorAll("[data-tool]").forEach(button => {
                  button.toggleAttribute("data-active", button.dataset.tool === tool);
                  button.setAttribute("aria-pressed", String(button.dataset.tool === tool));
            });
            this.#stage.dataset.tool = tool === "select" ? "select" : "draw";
            const isEraser = !tool;
            setTextIfChanged(this.#element.querySelector(".cd-hint > span:last-child"), tool === "select" ? "Click to select · Shift for more · Drag to move" : (isEraser ? "Click a graphic to erase it" : "Click a pane to cover it") + " · Drag for part of it · Right-drag to pan");
            if(tool !== "select") this.select([]);
      }

      // ----- drawing it -----

      /** @param {{isNew?: boolean}} [options] isNew = these are other windows, so nothing's selected and the view starts again */
      draw({isNew = false} = {}) {
            if(!this.#viewer) return;
            if(isNew) {
                  this.#selected = [];
                  this.#isFollowing = true;
            }
            //after an undo or a change of panes, what was selected may be gone
            this.#selected = this.#selected.filter(({window, piece, pane}) => this.#layout.windows.includes(window) && (piece ? window.pieces.includes(piece) : window.panes[pane]));
            this.#layout.arrange();
            this.#layer.innerHTML = this.#layout.drawn.map((window, i) => this.#windowMarkup(window, i)).join("");
            this.#element.querySelector(".wd-empty").hidden = !!this.#layout.drawn.length;
            this.#showTotals();
            this.#showSelection();
            if(this.#isFollowing) this.fit();
            else this.#fitLabels();
      }

      #windowMarkup(window, index) {
            const f = (value) => roundNumber(value, 1), {x, y, width, height, panes, qty, name} = window, pieces = this.#layout.visible(window), clear = window.pieces.filter(({type}) => !type), edge = Math.max(30, Math.min(70, window.mullion));
            const rect = (box, className, extra = "") => `<rect class="${className}" x="${f(box.x + x)}" y="${f(box.y + y)}" width="${f(box.w)}" height="${f(box.h)}" ${extra}/>`;
            const text = (value) => String(value).replace(/[&<>"]/g, letter => "&#" + letter.charCodeAt(0) + ";");
            const size = ({w, h}) => Math.round(w) + " × " + Math.round(h);
            /** lines of text in the middle of a box, hidden by #fitLabels when they don't fit in it */
            const label = (box, lines, className = "") => `<g class="wd-label" transform="translate(${f(box.x + x + box.w / 2)} ${f(box.y + y + box.h / 2)})" data-w="${f(box.w)}" data-h="${f(box.h)}"><g class="wd-px">`
                  + lines.map((line, i) => `<text class="${className}" y="${(i - (lines.length - 1) / 2) * 14}" data-chars="${line.length}">${text(line)}</text>`).join("") + "</g></g>";
            /** a measure along the top (or the left side, turned), so many rows out */
            const measure = (from, to, row, isUp) => {
                  const [ax, ay] = isUp ? [x - edge, y + from] : [x + from, y - edge], out = -(row * 19 - 6), long = to - from, turn = isUp ? " rotate(90)" : "";
                  //turned, "out" is still away from the window: that's what the sign below is for
                  const way = isUp ? -out : out, end = (at) => `<g transform="translate(${f(at)} 0)"><path class="wd-px" d="M0 ${way - 4}V${way + 4}"/></g>`;
                  return `<g class="wd-measure" transform="translate(${f(ax)} ${f(ay)})${turn}"><path d="M0 0H${f(long)}" style="transform:translateY(calc(var(--wd-px) * ${way}px))"/>${end(0)}${end(long)}`
                        + `<g class="wd-label" transform="translate(${f(long / 2)} 0)" data-w="${f(long)}" data-h="1e6"><g class="wd-px"><text y="${way}" ${isUp ? `transform="rotate(180 0 ${way})"` : ""} data-chars="${String(Math.round(long)).length}">${Math.round(long)}</text></g></g></g>`;
            };
            const spans = (at, long) => window.isFree ? [] : [...new Map(panes.map(pane => [pane[at], [pane[at], pane[at] + pane[long]]])).values()];
            const measures = !this.#shows.sizes ? "" : [[spans("x", "w"), width, false], [spans("y", "h"), height, true]].map(([list, whole, isUp]) =>
                  (list.length > 1 ? list.map(([from, to]) => measure(from, to, 1, isUp)).join("") : "") + measure(0, whole, list.length > 1 ? 2 : 1, isUp)).join("");

            const covered = new Set([...pieces, ...clear].map(({pane}) => pane));
            const labels = pieces.map(piece => label(piece, [this.#shows.names && WindowLayout.typeOf(piece.type).short, this.#shows.sizes && (window.isFree || !WindowLayout.isWhole(window, piece)) && size(piece)].filter(Boolean))).join("")
                  + (window.isFree && this.#shows.sizes ? panes.filter((pane, i) => !covered.has(i)).map(pane => label(pane, [size(pane)], "wd-dim")).join("") : "");
            const caption = (name || "Window " + (this.#layout.windows.indexOf(window) + 1)), top = (this.#shows.sizes ? (spans("x", "w").length > 1 ? 2 : 1) * 19 : 0) + 11;
            return `<g data-index="${index}">` + (qty > 1 ? [2, 1].map(n => `<g style="transform:translate(calc(var(--wd-px) * ${n * 4}px), calc(var(--wd-px) * ${n * 4}px))">${rect({x: -edge, y: -edge, w: width + 2 * edge, h: height + 2 * edge}, "wd-ghost")}</g>`).join("") : "")
                  + rect({x: -edge, y: -edge, w: width + 2 * edge, h: height + 2 * edge}, "wd-frame") + panes.map(pane => rect(pane, "wd-glass")).join("")
                  + pieces.map(piece => rect(piece, "wd-piece", `fill="${WindowLayout.typeOf(piece.type).colour}"`)).join("") + clear.map(piece => rect(piece, "wd-clear")).join("") + labels + measures
                  + `<g transform="translate(${f(x - edge)} ${f(y - edge)})"><g class="wd-px"><text class="wd-name" y="${-top}">${text(caption)}${qty > 1 ? `<tspan class="wd-qty" dx="6">×${qty}</tspan>` : ""}</text></g></g></g>`;
      }

      /** labels only show where there's room for them */
      #fitLabels() {
            const {scale} = this.#viewer.panZoomInstance.getTransform();
            this.#layer.querySelectorAll(".wd-label").forEach(label => {
                  const across = label.dataset.w * scale, lines = [...label.querySelectorAll("text")];
                  let tall = label.dataset.h * scale;
                  lines.forEach(line => {
                        const fits = tall >= 15 && across >= line.dataset.chars * 6.2 + 6;
                        line.style.display = fits ? "" : "none";
                        if(fits) tall -= 14;
                  });
                  //the ones that show stay in the middle
                  if(lines.length > 1) {
                        const shown = lines.filter(line => line.style.display !== "none");
                        shown.forEach((line, i) => line.setAttribute("y", (i - (shown.length - 1) / 2) * 14));
                  }
            });
      }

      #onZoom() {
            const {scale} = this.#viewer.panZoomInstance.getTransform();
            if(!(scale > 0)) return;
            this.#viewer.svgG.style.setProperty("--wd-px", String(1 / scale));
            setTextIfChanged(this.#zoomLabel, Math.round(scale / this.#fitScale * 100) + "%");
            this.#fitLabels();
      }

      fit() {
            const box = this.#layout.bounds, {width, height} = this.#viewer?.svg.getBoundingClientRect() ?? {};
            if(!box || !(width > 0)) return;
            const {left, right, top, bottom} = WindowDrawing.#ROOM_PX, across = Math.max(60, width - left - right), down = Math.max(60, height - top - bottom);
            const scale = this.#fitScale = Math.min(across / box.w, down / box.h, 0.6), view = this.#viewer.panZoomInstance;
            view.moveTo(0, 0);
            view.zoomAbs(0, 0, scale);
            view.moveTo(left + (across - box.w * scale) / 2 - box.x * scale, top + (down - box.h * scale) / 2 - box.y * scale);
            this.#isFollowing = true;
            this.#onZoom();
      }

      #showTotals() {
            const quote = this.#layout.quote, key = JSON.stringify(quote.map(({type, count, sqm}) => [type.name, count, sqm])), box = this.#element.querySelector(".wd-totals");
            if(box.dataset.shown === key) return;
            box.dataset.shown = key;
            box.replaceChildren(...(quote.length ? quote.map(({type, count, sqm}) => {
                  const total = document.createElement("span");
                  total.innerHTML = `<i style="background:${type.colour}"></i><b></b> <strong></strong>`;
                  total.querySelector("b").textContent = type.name;
                  total.querySelector("strong").textContent = roundNumber(sqm, 2) + " m² · " + count + (count === 1 ? " piece" : " pieces");
                  return total;
            }) : ["No graphics yet"]));
      }

      // ----- what's selected -----

      select(items) {
            this.#selected = items;
            this.#showSelection();
            this.onSelect(items.map(({window}) => window));
      }

      /** outlines, and handles when it's one piece */
      #showSelection() {
            if(!this.#overlay) return;
            const boxOf = ({window, piece, pane}) => {
                  const box = piece ?? window.panes[pane];
                  return {...box, x: box.x + window.x, y: box.y + window.y};
            };
            const [only] = this.#selected;
            this.#overlay.innerHTML = this.#selected.map(boxOf).map(({x, y, w, h}) => `<rect class="wd-selected" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("")
                  + (this.#selected.length === 1 && only.piece ? WindowDrawing.#HANDLES.map(way => {
                        const {x, y, w, h} = boxOf(only), at = [way.includes("w") ? x : way.includes("e") ? x + w : x + w / 2, way.includes("n") ? y : way.includes("s") ? y + h : y + h / 2];
                        return `<g transform="translate(${at.join(" ")})"><circle class="wd-px wd-handle" r="5" data-way="${way}" style="cursor:${way}-resize"/></g>`;
                  }).join("") : "");
            this.#showBar();
      }

      #buildBar(button, icon) {
            const bar = this.#bar = this.#element.querySelector(".wd-bar"), type = document.createElement("select"), fields = this.#barFields = {type};
            type.setAttribute("aria-label", "Graphic type");
            type.innerHTML = '<option value="" hidden></option>' + WindowLayout.TYPES.map(({name}) => `<option>${name}</option>`).join("") + '<option value="none">No graphic</option>';
            type.addEventListener("change", () => this.#setSelectedType(type.value === "none" ? "" : type.value));
            bar.append(type);
            [["w", "W", "Width"], ["h", "H", "Height"], ["left", "Left", "From the left of the glass"], ["up", "Up", "From the bottom of the glass"]].forEach(([key, text, title]) => {
                  const field = document.createElement("label"), input = document.createElement("input");
                  field.title = title + ", in mm";
                  field.append(text, input);
                  Object.assign(input, {type: "number", min: "0", step: "1"});
                  input.setAttribute("aria-label", title);
                  input.addEventListener("input", () => {
                        const value = parseFloat(input.value);
                        if(!(value >= (key === "w" || key === "h" ? 1 : 0))) return;
                        this.#onBefore("bar-" + key);
                        this.#selected.forEach(({window, piece}) => piece && this.#layout.sizePiece(window, piece, {[key]: value}));
                        this.#refresh();
                  });
                  input.addEventListener("change", () => {
                        this.#selected.forEach(({window, piece}) => piece && this.#layout.settle(window, piece));
                        this.#refresh();
                        this.#showBar({isForced: true});
                  });
                  fields[key] = input;
                  bar.append(field);
            });
            fields.whole = button(bar, "cd-button", "Fill pane", "Fill the whole pane", () => {
                  this.#onBefore();
                  this.#repaint(({window, piece, pane}) => this.#layout.paintPane(window, pane, piece.type));
            });
            fields.remove = button(bar, "cd-button cd-iconbtn", icon('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5"/>'), "Remove (Delete)", () => this.removeSelected());
      }

      /** fields being typed in aren't written over */
      #showBar({isForced = false} = {}) {
            const pieces = this.#selected.filter(({piece}) => piece), {type, whole, remove, ...numbers} = this.#barFields;
            this.#bar.hidden = !this.#selected.length;
            if(!this.#selected.length) return;
            const same = (values) => values.every(value => value === values[0]) ? values[0] : "";
            type.value = same(this.#selected.map(({window, piece}) => (piece ?? {type: window.cover}).type || "none"));
            const figures = ({window, piece, pane}) => {
                  const glass = window.panes[pane];
                  return {w: piece.w, h: piece.h, left: piece.x - glass.x, up: glass.y + glass.h - piece.y - piece.h};
            };
            Object.entries(numbers).forEach(([key, input]) => {
                  input.parentElement.hidden = !pieces.length;
                  if(pieces.length && (isForced || document.activeElement !== input)) input.value = same(pieces.map(item => String(Math.round(figures(item)[key]))));
            });
            whole.hidden = !pieces.some(({window, piece}) => !WindowLayout.isWhole(window, piece));
            remove.hidden = !pieces.length;
      }

      #setSelectedType(name) {
            this.#onBefore();
            this.#repaint(({window, piece, pane}) => {
                  if(!piece) return this.#layout.paintPane(window, pane, name);
                  piece.type = name;
                  this.#layout.settle(window, piece);
                  return [{window, piece}];
            });
      }

      /** changes each selected thing, and selects what comes out of it */
      #repaint(change) {
            const made = this.#selected.flatMap(change).filter(({window, piece}) => window.pieces.includes(piece));
            this.#selected = made.map(({window, piece}) => ({window, piece, pane: piece.pane}));
            this.#refresh();
      }

      removeSelected() {
            const pieces = this.#selected.filter(({piece}) => piece);
            if(!pieces.length) return;
            this.#onBefore();
            pieces.forEach(({window, piece}) => this.#layout.removePiece(window, piece));
            this.select([]);
            this.#refresh();
      }

      #refresh() {
            const isFollowing = this.#isFollowing;
            this.#isFollowing = false;//the view stays still while it's being worked on
            this.draw();
            this.#isFollowing = isFollowing;
            this.#onChange();
      }

      /** @returns {boolean} whether it was one of the drawing's keys */
      onKey(event) {
            if(event.key === "Escape" && (this.#selected.length || this.#tool !== "select")) this.#selected.length ? this.select([]) : this.setTool("select");
            else if((event.key === "Delete" || event.key === "Backspace") && this.#selected.some(({piece}) => piece)) this.removeSelected();
            else return false;
            return true;
      }

      // ----- the mouse -----

      #toMm({clientX, clientY}) {
            const at = new DOMPoint(clientX, clientY).matrixTransform(this.#viewer.svgG.getScreenCTM().inverse());
            return {x: at.x, y: at.y};
      }

      #hit({x, y}) {
            const isIn = (box, at) => at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h;
            for(const window of this.#layout.drawn) {
                  const at = {x: x - window.x, y: y - window.y};
                  if(!isIn({x: -40, y: -40, w: window.width + 80, h: window.height + 80}, at)) continue;
                  const piece = window.pieces.findLast(box => isIn(box, at)), pane = piece ? piece.pane : window.panes.findIndex(box => isIn(box, at));
                  return {window, piece, pane};
            }
            return null;
      }

      /** the edges a drag can catch on */
      #edges(except = []) {
            const edges = {x: [], y: []};
            this.#layout.drawn.forEach(window => [...window.panes, ...window.pieces.filter(piece => !except.includes(piece))].forEach(({x, y, w, h}) => {
                  edges.x.push(x + window.x, x + w + window.x);
                  edges.y.push(y + window.y, y + h + window.y);
            }));
            return edges;
      }

      /** onto an edge that's close, or whole tens of mm from the nearest one */
      #snap(value, edges) {
            if(!edges.length) return value;
            const {scale} = this.#viewer.panZoomInstance.getTransform(), nearest = edges.reduce((best, edge) => Math.abs(edge - value) < Math.abs(best - value) ? edge : best), step = WindowDrawing.#GRID_MM;
            return Math.abs(nearest - value) * scale < WindowDrawing.#SNAP_PX ? nearest : nearest + Math.round((value - nearest) / step) * step;
      }

      #onDown(event) {
            document.activeElement?.blur?.();//the drawing's own mousedown doesn't, and Delete would go to the field
            const viewer = this.#viewer;
            viewer.allowPanning = false;
            if(event.button === 1 || event.button === 2) {
                  let last = event;
                  this.#isFollowing = false;
                  return this.#drag(event, (move) => {
                        viewer.panZoomInstance.moveBy(move.clientX - last.clientX, move.clientY - last.clientY, false);
                        last = move;
                  });
            }
            if(event.button !== 0) return;
            const start = this.#toMm(event);
            if(this.#tool !== "select") return this.#startPaint(event, start);
            const way = event.target.dataset?.way, hit = this.#hit(start);
            if(way) return this.#startResize(event, way);
            if(!hit) {
                  if(!event.shiftKey) this.select([]);
                  viewer.allowPanning = true;
                  return this.#drag(event, () => {this.#isFollowing = false;});
            }
            const isIt = (item) => item.window === hit.window && item.piece === hit.piece && item.pane === hit.pane, already = this.#selected.some(isIt);
            if(hit.pane >= 0) {
                  if(event.shiftKey) return this.select(already ? this.#selected.filter(item => !isIt(item)) : [...this.#selected, hit]);
                  if(!already) this.select([hit]);
            } else this.select([]);
            if(hit.piece) this.#startMove(event, start);
            else this.#startMoveWindow(event, start, hit.window);
      }

      /** follows the mouse until it's let go */
      #drag(event, onMove, onEnd = () => { }) {
            const stage = this.#stage, {clientX, clientY, pointerId} = event;
            let hasMoved = false;
            const move = (e) => {
                  hasMoved ||= Math.hypot(e.clientX - clientX, e.clientY - clientY) >= WindowDrawing.#CLICK_PX;
                  if(hasMoved) onMove(e);
            };
            const end = () => {
                  stage.removeEventListener("pointermove", move);
                  stage.removeEventListener("lostpointercapture", end);
                  if(this.#viewer) onEnd(hasMoved);
            };
            stage.setPointerCapture(pointerId);
            stage.addEventListener("pointermove", move);
            stage.addEventListener("lostpointercapture", end);
      }

      #startPaint(event, start) {
            const type = this.#tool, edges = this.#edges(), from = {x: this.#snap(start.x, edges.x), y: this.#snap(start.y, edges.y)}, colour = WindowLayout.typeOf(type)?.colour ?? "#f1f6f9";
            let box = null;
            this.#drag(event, (move) => {
                  const at = this.#toMm(move), x = this.#snap(at.x, edges.x), y = this.#snap(at.y, edges.y);
                  box = {x: Math.min(x, from.x), y: Math.min(y, from.y), w: Math.abs(x - from.x), h: Math.abs(y - from.y)};
                  //what will land on the glass, and how big it is
                  const parts = this.#layout.drawn.flatMap(window => window.panes.map(pane => WindowLayout.overlap(box, {...pane, x: pane.x + window.x, y: pane.y + window.y})).filter(Boolean));
                  this.#overlay.innerHTML = parts.map(({x: px, y: py, w, h}) => `<rect class="wd-new" fill="${colour}" x="${px}" y="${py}" width="${w}" height="${h}"/>`).join("") + `<rect class="wd-dragged" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/>`
                        + `<g transform="translate(${at.x} ${at.y})"><text class="wd-px wd-tip" x="14" y="24">${Math.round(box.w)} × ${Math.round(box.h)}</text></g>`;
            }, (hasMoved) => {
                  this.#overlay.innerHTML = "";
                  if(!hasMoved) {
                        const hit = this.#hit(start);
                        if(!(hit?.pane >= 0)) return;
                        this.#onBefore();
                        //the eraser takes off what's drawn, then the main graphic under it
                        if(!type && hit.piece?.type) this.#layout.removePiece(hit.window, hit.piece);
                        else this.#layout.paintPane(hit.window, hit.pane, type);
                  } else {
                        if(!box?.w || !box.h) return;
                        this.#onBefore();
                        const made = this.#layout.paint(box, type);
                        //selected, so its exact size can be typed straight away
                        this.#selected = made.map(({window, piece}) => ({window, piece, pane: piece.pane}));
                  }
                  this.#refresh();
            });
      }

      #startMove(event, start) {
            const items = this.#selected.filter(({piece}) => piece).map(item => ({...item, from: {...item.piece}})), edges = this.#edges(items.map(({piece}) => piece)), [{window, from: lead}] = items;
            let isRemembered = false;
            this.#drag(event, (move) => {
                  if(!isRemembered) this.#onBefore();
                  isRemembered = true;
                  const at = this.#toMm(move), shift = {};
                  //whichever of its two edges is nearer to something
                  [["x", "w"], ["y", "h"]].forEach(([axis, long]) => {
                        const wanted = lead[axis] + at[axis] - start[axis] + window[axis], near = this.#snap(wanted, edges[axis]), far = this.#snap(wanted + lead[long], edges[axis]) - lead[long];
                        shift[axis] = (Math.abs(near - wanted) <= Math.abs(far - wanted) ? near : far) - window[axis] - lead[axis];
                  });
                  items.forEach(({window: own, piece, pane, from}) => {
                        const glass = own.panes[pane];
                        piece.x = Math.min(Math.max(from.x + shift.x, glass.x), glass.x + glass.w - from.w);
                        piece.y = Math.min(Math.max(from.y + shift.y, glass.y), glass.y + glass.h - from.h);
                  });
                  this.#redraw();
            }, (hasMoved) => {
                  if(!hasMoved) return;
                  items.forEach(({window: own, piece}) => this.#layout.settle(own, piece));
                  this.#refresh();
            });
      }

      #startResize(event, way) {
            const [{window, piece, pane}] = this.#selected, glass = window.panes[pane], edges = this.#edges([piece]), right = piece.x + piece.w, bottom = piece.y + piece.h, least = 10;
            this.#onBefore();
            this.#drag(event, (move) => {
                  const at = this.#toMm(move), x = this.#snap(at.x, edges.x) - window.x, y = this.#snap(at.y, edges.y) - window.y;
                  if(way.includes("w")) Object.assign(piece, {x: Math.min(Math.max(x, glass.x), right - least)});
                  if(way.includes("w")) piece.w = right - piece.x;
                  if(way.includes("e")) piece.w = Math.min(Math.max(x, piece.x + least), glass.x + glass.w) - piece.x;
                  if(way.includes("n")) piece.y = Math.min(Math.max(y, glass.y), bottom - least);
                  if(way.includes("n")) piece.h = bottom - piece.y;
                  if(way.includes("s")) piece.h = Math.min(Math.max(y, piece.y + least), glass.y + glass.h) - piece.y;
                  this.#redraw();
            }, () => {
                  this.#layout.settle(window, piece);
                  this.#refresh();
            });
      }

      #startMoveWindow(event, start, window) {
            const from = {x: window.x, y: window.y}, others = this.#layout.drawn.filter(other => other !== window);
            const edges = {x: others.flatMap(({x, width}) => [x, x + width]), y: others.flatMap(({y, height}) => [y, y + height])};
            let isRemembered = false;
            this.#drag(event, (move) => {
                  if(!isRemembered) {
                        this.#onBefore();
                        this.#layout.drawn.forEach(drawn => {drawn.isPlaced = true;});//or the rest would close up behind it
                  }
                  isRemembered = true;
                  const at = this.#toMm(move), y = from.y + at.y - start.y + window.height;
                  window.x = from.x + at.x - start.x;
                  window.y = this.#snap(y, edges.y) - window.height;//stands on the same line as another
                  this.#redraw();
            }, (hasMoved) => {if(hasMoved) this.#refresh();});
      }

      /** while dragging: the picture only */
      #redraw() {
            const isFollowing = this.#isFollowing;
            this.#isFollowing = false;
            this.draw();
            this.#isFollowing = isFollowing;
      }
}
