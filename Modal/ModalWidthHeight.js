class ModalWidthHeight extends Modal {
      #incrementAmount = 100;
      #widthField;
      #heightField;
      constructor(headerText, incrementAmount = 100, callback) {
            super(headerText, callback);

            this.#incrementAmount = incrementAmount;
            let sizeContainer = createDivStyle5(null, "Dimensions", this.getBodyElement())[1];
            this.#widthField = createInput_Infield("Width", 1, "width:45%;", () => {this.UpdateFromFields();}, sizeContainer, true, incrementAmount);
            this.#heightField = createInput_Infield("Height", 1, "width:45%;", () => {this.UpdateFromFields();}, sizeContainer, true, incrementAmount);


            this.addFooterElement(createButton("Ok", "width:100px;float:right;", () => {this.callback(); console.log("in callback");}));
            this.addFooterElement(createButton("Cancel", "width:100px;float:right;", () => {this.hide(); console.log("cancel called");}));

            this.#widthField[1].focus();
      }

      UpdateFromFields() { }

      get width() {return parseFloat(this.#widthField[1].value);}
      set width(val) {$(this.#widthField[1]).val(val).change();}
      get widthField() {return this.#widthField;}

      get height() {return parseFloat(this.#heightField[1].value);}
      set height(val) {$(this.#heightField[1]).val(val).change();}
      get heightField() {return this.#heightField;}
}

/**
 * Dark visualiser look (drawing + settings panel), shared by ModalSheetJoins, ModalVinylJoins, ModalStandoffHelper2, ModalSVG,
 * ModalNest, ModalNestCut and ModalSVG3DViewer (the last two drive their own view through setViewControls).
 * Kept in this file so every bundle that loads ModalWidthHeight has it. Styles: .tsDarkModal in Styles/Styles_Sales.css,
 * all scoped to this modal, so borrowed card fields look normal again once they're returned to the card.
 * The drawing is still a DragZoomSVG (same mouse pan/scroll zoom); its dark colours come from CSS only, so the
 * Join Helper drawing stored in a part's notes is unchanged.
 */
class ModalJoinHelper extends ModalWidthHeight {
      #stage;
      #measure;
      #pill;
      #zoomLabel;
      #zoomControls;
      #work;
      #inspector;
      #applyArea;
      #note;
      #viewer;
      #fitScale = 1;
      #fitRun = 0;
      #pieceNoun;
      #splitDrag = null;
      #applyButton = null;

      /** the main (Apply) button, or null */
      get applyButton() {return this.#applyButton;}

      /** the drawing area: put the DragZoomSVG in here */
      get stageElement() {return this.#stage;}

      show() {
            super.show();
            //after the subclass has set its z-index
            setTimeout(() => this.#clearPageHeader(), 0);
      }

      /**
       * Corebridge's nav bar sits above the backdrop's z-index and hid the top of the modal.
       * Find how far down the page's own elements cover the backdrop and start the backdrop below them.
       */
      #clearPageHeader() {
            const overlay = this.modalOpaqueBackground;
            overlay.style.top = "0px";
            overlay.style.height = "100%";
            const maxY = Math.floor(window.innerHeight / 2);
            let clearY = 0;
            for(const fraction of [0.1, 0.5, 0.9]) {
                  const x = Math.floor(window.innerWidth * fraction);
                  let y = 0;
                  while(y < maxY) {
                        const hit = document.elementFromPoint(x, y);
                        if(!hit || overlay.contains(hit)) break;
                        y += 2;
                  }
                  clearY = Math.max(clearY, y);
            }
            if(clearY > 0) {
                  overlay.style.top = clearY + "px";
                  overlay.style.height = "calc(100% - " + clearY + "px)";
            }
      }

      /**
       * @param {{path?: string, context?: string, pieceNoun?: string, note?: string, applyText?: string|null, onApply?: Function, closeText?: string}} [options]
       * path: small text above the title; context: top right label; pieceNoun: what the drawn numbers count ("sheet", "panel");
       * applyText: the main button (null = no main button); onApply: what it does (default: the modal's callback)
       */
      constructor(headerText, incrementAmount, callback, {path = "Quick Price", context = "", pieceNoun = "panel", note = "", applyText = "Apply layout \u2192", onApply = null, closeText = "Close",
            eyebrow = "Overall layout", hint: hintText = "Scroll to zoom \u00b7 Drag to pan"} = {}) {
            super(headerText, incrementAmount, callback);
            this.#pieceNoun = pieceNoun;

            const container = this.container;
            container.classList.add("tsDarkModal");
            container.style.width = "min(1320px, calc(100% - 60px))";
            container.style.height = "calc(100% - 60px)";
            container.style.maxWidth = "calc(100% - 20px)";
            container.style.maxHeight = "calc(100% - 20px)";
            container.style.minWidth = "700px";
            container.style.minHeight = "480px";

            //the size fields stay (Sheet/Vinyl set width/height on them) but the headline below shows them
            this.widthField[0].parentElement.parentElement.style.display = "none";

            const make = (tag, className, parent, text) => {
                  const el = document.createElement(tag);
                  if(className) el.className = className;
                  if(text != null) el.textContent = text;
                  if(parent) parent.appendChild(el);
                  return el;
            };
            const body = this.getBodyElement();

            //top bar
            const top = make("div", "cd-top", body);
            const titleBlock = make("div", null, top);
            make("div", "cd-path", titleBlock, path);
            make("h1", null, titleBlock, headerText);
            const topRight = make("div", "cd-context", top);
            if(context) make("span", null, topRight, context);
            const closeBtn = make("button", "cd-button cd-iconbtn cd-close", topRight, "\u00d7");
            closeBtn.type = "button";
            closeBtn.title = "Close";
            closeBtn.setAttribute("aria-label", "Close");
            closeBtn.addEventListener("click", () => this.hide());

            this.#work = make("div", "cd-work", body);

            //drawing
            const drawing = make("section", "cd-drawing", this.#work);
            const drawingHead = make("div", "cd-drawinghead", drawing);
            const headline = make("div", null, drawingHead);
            make("div", "cd-eyebrow", headline, eyebrow);
            const measure = make("div", "cd-measure", headline);
            this.#measure = make("span", null, measure, "-");
            make("small", null, measure, " mm");
            this.#pill = make("div", "cd-pill", drawingHead);

            const canvasWrap = make("div", "cd-canvaswrap", drawing);
            this.#stage = make("div", "cd-stage", canvasWrap);
            const canvasBottom = make("div", "cd-canvasbottom", canvasWrap);
            const hint = make("span", "cd-hint", canvasBottom);
            make("span", "cd-glyph cd-mouse", hint);
            hint.appendChild(document.createTextNode(hintText));
            const zoomControls = make("div", "cd-zoomcontrols", canvasBottom);
            this.#zoomControls = zoomControls;
            const zoomButton = (text, label, onClick, className = "cd-button cd-iconbtn") => {
                  const button = make("button", className, zoomControls, text);
                  button.type = "button";
                  button.title = label;
                  button.setAttribute("aria-label", label);
                  button.addEventListener("click", onClick);
                  return button;
            };
            zoomButton("\u2212", "Zoom out", () => this.#zoomBy(1 / 1.2));
            this.#zoomLabel = make("span", "cd-zoomlabel", zoomControls, "100%");
            zoomButton("+", "Zoom in", () => this.#zoomBy(1.2));
            const fitButton = zoomButton("", "Fit drawing", () => this.fitView(), "cd-button");
            make("span", "cd-glyph cd-fit", fitButton);
            fitButton.appendChild(document.createTextNode(" Fit"));

            //divider: drag (or arrow keys) to resize the settings panel, double-click to reset
            const divider = make("button", "cd-divider", this.#work);
            divider.type = "button";
            divider.title = "Drag to resize; double-click to reset";
            divider.setAttribute("aria-label", "Resize drawing and settings; drag or use the left and right arrow keys");
            this.#initDivider(divider);

            //settings
            this.#inspector = make("div", "cd-inspector", this.#work);
            make("h2", null, this.#inspector, "Settings");
            this.#applyArea = make("div", "cd-applyarea", this.#inspector);
            const actions = make("div", "cd-actions", this.#applyArea);
            const closeAction = make("button", "cd-button", actions, closeText);
            closeAction.type = "button";
            closeAction.addEventListener("click", () => this.hide());
            if(applyText != null) {
                  this.#applyButton = make("button", "cd-button cd-apply", actions, applyText);
                  this.#applyButton.type = "button";
                  this.#applyButton.addEventListener("click", () => onApply ? onApply() : this.callback());
            } else {
                  actions.classList.add("cd-single");
            }
            this.#note = make("div", "cd-note", this.#applyArea, note);
      }

      /** marks each borrowed field with its kind (data-cd-role) so the settings panel can lay them out (CSS: .cd-borrowed) */
      borrowFields(...fieldContainers) {
            const result = super.borrowFields(...fieldContainers);
            for(const element of fieldContainers) {
                  if(element instanceof HTMLElement) element.dataset.cdRole = ModalJoinHelper.#roleOf(element);
            }
            return result;
      }

      /** marks a container's own fields (built straight into the panel, not borrowed) for the same layout and dark styling */
      markFieldRoles(container) {
            container.classList.add("cd-borrowed");
            for(const element of container.children) {
                  if(element instanceof HTMLElement && !element.dataset.cdRole) element.dataset.cdRole = ModalJoinHelper.#roleOf(element);
            }
      }

      static #roleOf(element) {
            const child = (selector) => element.querySelector(":scope > " + selector);
            if(child("select")) return "select";
            if(element.querySelector("p#optionText")) return "search";//createDropdown_Infield_Icons_Search
            if(child("input[type=checkbox]")) return "check";
            if(child("input")) return "input";
            if(element.style.borderCollapse === "collapse") return "box";//createDivStyle4
            return "group";
      }

      /** adds a titled section to the settings panel (above Close/Apply) and returns its content element */
      addInspectorSection(title) {
            const section = document.createElement("section");
            section.className = "cd-section";
            const heading = document.createElement("h3");
            heading.textContent = title;
            const content = document.createElement("div");
            content.className = "cd-sectionbody";
            section.append(heading, content);
            this.#inspector.insertBefore(section, this.#applyArea);
            return content;
      }

      /** a labelled number field (label above, unit inside). Returns [container, input] like createInput_Infield. */
      createNumberField(label, value, onChange, parent, {unit = "mm", step = "any", min = "0"} = {}) {
            const wrap = document.createElement("label");
            wrap.className = "cd-field";
            const text = document.createElement("span");
            text.className = "cd-label";
            text.textContent = label;
            const box = document.createElement("span");
            box.className = "cd-num";
            const input = document.createElement("input");
            input.type = "number";
            input.step = step;
            if(min != null) input.min = min;
            input.value = value;
            input.addEventListener("change", onChange);
            box.appendChild(input);
            if(unit) {
                  const unitText = document.createElement("span");
                  unitText.textContent = unit;
                  box.appendChild(unitText);
            }
            wrap.append(text, box);
            if(parent) parent.appendChild(wrap);
            return [wrap, input];
      }

      /** a labelled checkbox. Returns [container, input] like createCheckbox_Infield. */
      createCheckField(label, checked, onChange, parent) {
            const wrap = document.createElement("label");
            wrap.className = "cd-check";
            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = !!checked;
            input.addEventListener("change", onChange);
            wrap.append(input, document.createTextNode(" " + label));
            if(parent) parent.appendChild(wrap);
            return [wrap, input];
      }

      #viewControls = null;
      /**
       * For a view that isn't a DragZoomSVG (ModalNestCut's viewBox, the 3D viewer's camera): the zoom buttons, Fit and the zoom label use these.
       * @param {{zoomBy: (factor: number) => void, fit: () => void, zoomPercent: () => number}} controls
       */
      setViewControls(controls) {
            this.#viewControls = controls;
            this.refreshZoomLabel();
      }

      /**
       * an on/off view button in the bottom bar, before the zoom controls (e.g. ModalSVG X-ray). Returns the button;
       * button.setPressed(bool) changes it without calling onChange.
       */
      addViewToggle({label, title = label, icon = "", pressed = false, onChange}) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cd-button cd-viewtoggle";
            button.title = title;
            button.innerHTML = icon;
            button.appendChild(document.createTextNode((icon ? " " : "") + label));
            button.setPressed = (value) => button.setAttribute("aria-pressed", value ? "true" : "false");
            button.setPressed(pressed);
            button.addEventListener("click", () => {
                  const next = button.getAttribute("aria-pressed") !== "true";
                  button.setPressed(next);
                  onChange?.(next);
            });
            this.#zoomControls.insertBefore(button, this.#zoomControls.firstChild);
            return button;
      }

      /** re-reads the zoom label (call after the view changes, for setViewControls views) */
      refreshZoomLabel() {this.#updateZoomLabel();}

      /** call once the subclass has made its DragZoomSVG (after setting its onTransform) */
      attachViewer(dragZoomSVG) {
            this.#viewer = dragZoomSVG;
            const onTransform = dragZoomSVG.onTransform;
            dragZoomSVG.onTransform = (e) => {
                  if(onTransform) onTransform.call(dragZoomSVG, e);
                  this.#updateZoomLabel();
            };
      }

      /** fit the drawing to the stage; the zoom label counts from here (100% = fitted) */
      /**
       * Labels and measures are resized for the zoom, which changes the drawing's bounds, so one fit lands
       * slightly off. Fit again on the next frames until the view stops moving (it settles in 2-3 passes).
       */
      fitView() {
            if(this.#viewControls) {
                  this.#viewControls.fit();
                  this.#updateZoomLabel();
                  return;
            }
            if(!this.#viewer) return;
            const run = ++this.#fitRun;
            let last = null;
            let pass = 0;
            const fitOnce = () => {
                  if(run !== this.#fitRun || !this.#viewer) return;
                  this.#viewer.centerAndFitSVGContent();
                  const t = this.#viewer.panZoomInstance?.getTransform();
                  if(t && t.scale > 0) this.#fitScale = t.scale;
                  this.#updateZoomLabel();
                  pass++;
                  const settled = t && last && Math.abs(t.scale - last.scale) <= t.scale * 0.001 && Math.abs(t.x - last.x) < 0.5 && Math.abs(t.y - last.y) < 0.5;
                  last = t ? {scale: t.scale, x: t.x, y: t.y} : null;
                  if(!settled && pass < 6) requestAnimationFrame(fitOnce);
            };
            fitOnce();
      }

      /** headline (overall size, mm) and piece count; subclasses call this at the end of draw(). The size defaults to the Width/Height fields. */
      updateSummary(pieceCount, {width = this.width, height = this.height} = {}) {
            const format = (value) => Number.isFinite(value) ? String(roundNumber(value, 2)) : "-";
            setTextIfChanged(this.#measure, format(width) + " \u00d7 " + format(height));
            const count = Math.max(0, pieceCount | 0);
            setTextIfChanged(this.#pill, count + " " + this.#pieceNoun + (count === 1 ? "" : "s"));
      }

      setNote(text) {setTextIfChanged(this.#note, text || "");}

      #zoomBy(factor) {
            if(this.#viewControls) {
                  this.#viewControls.zoomBy(factor);
                  this.#updateZoomLabel();
                  return;
            }
            const panZoom = this.#viewer?.panZoomInstance;
            if(!panZoom) return;
            const rect = this.#viewer.svg.getBoundingClientRect();
            //same point the mouse wheel uses (offset inside the svg), here the middle of the drawing
            panZoom.zoomTo(rect.width / 2, rect.height / 2, factor);
      }

      #updateZoomLabel() {
            if(this.#viewControls) {
                  const percent = this.#viewControls.zoomPercent();
                  if(Number.isFinite(percent) && this.#zoomLabel) setTextIfChanged(this.#zoomLabel, Math.round(percent) + "%");
                  return;
            }
            const scale = this.#viewer?.panZoomInstance?.getTransform().scale;
            if(!(scale > 0) || !this.#zoomLabel) return;
            setTextIfChanged(this.#zoomLabel, Math.round(scale / this.#fitScale * 100) + "%");
      }

      #resizeInspector(desired) {
            const styles = getComputedStyle(this.#work);
            const usable = this.#work.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight) - 2 * parseFloat(styles.columnGap || 0) - 14;
            const maxRight = Math.max(320, usable - 300);
            this.#work.style.setProperty("--right-width", Math.min(maxRight, Math.max(320, desired)) + "px");
      }

      #initDivider(divider) {
            //pointer capture keeps the moves on the divider, so no window listeners are needed
            divider.addEventListener("pointerdown", (e) => {
                  if(e.button !== 0) return;
                  this.#splitDrag = {id: e.pointerId, start: e.clientX, width: this.#inspector.getBoundingClientRect().width};
                  divider.setAttribute("data-dragging", "true");
                  divider.setPointerCapture(e.pointerId);
                  e.preventDefault();
            });
            divider.addEventListener("pointermove", (e) => {
                  if(this.#splitDrag && e.pointerId === this.#splitDrag.id) this.#resizeInspector(this.#splitDrag.width + this.#splitDrag.start - e.clientX);
            });
            const finish = () => {
                  if(!this.#splitDrag) return;
                  this.#splitDrag = null;
                  divider.removeAttribute("data-dragging");
                  this.onWindowResize();
            };
            divider.addEventListener("pointerup", finish);
            divider.addEventListener("pointercancel", finish);
            divider.addEventListener("lostpointercapture", finish);
            divider.addEventListener("keydown", (e) => {
                  if(e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        this.#resizeInspector(this.#inspector.getBoundingClientRect().width + (e.key === "ArrowLeft" ? 20 : -20));
                  }
            });
            divider.addEventListener("dblclick", () => this.#work.style.removeProperty("--right-width"));
      }
}
