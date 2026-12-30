const VEHICLE_HANDLE_TYPES = ['topleft', 'top', 'topright', 'right', 'bottomright', 'bottom', 'bottomleft', 'left', 'center'];
const VEHICLE_RESTORE_DEBUG = true;

function vehicle_createSvgElement(type, attributes = {}) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', type);
      Object.entries(attributes).forEach(([key, value]) => {
            if(value !== undefined && value !== null) {
                  el.setAttribute(key, value);
            }
      });
      return el;
}

function vehicle_pointInPolygon(numCorners, vertsX, vertsY, x, y) {
      let i, j = 0;
      let c = false;
      for(i = 0, j = numCorners - 1; i < numCorners; j = i++) {
            if(((vertsY[i] > y) !== (vertsY[j] > y)) && (x < (vertsX[j] - vertsX[i]) * (y - vertsY[i]) / (vertsY[j] - vertsY[i]) + vertsX[i])) {
                  c = !c;
            }
      }
      return c;
}

function vehicle_cloneRect(rect) {
      return JSON.parse(JSON.stringify(rect));
}

var VehicleMenu_Template;
let VehicleMenu_Production;
let VehicleMenu_TotalQuantity;
let VehicleMenu_Install;
let VehicleMenu_Artwork;

function vehicleToast(message, type = "info") {
      Toast.notify(message, 3000, {position: "top-right", type});
}

class Point {
      constructor(x = 0, y = 0) {
            this.x = x;
            this.y = y;
      }
}

class TextCoord {
      constructor(u = 0, v = 0) {
            this.u = u;
            this.v = v;
      }
}

class Triangle {
      constructor(p0, p1, p2, t0, t1, t2) {
            this.p0 = p0;
            this.p1 = p1;
            this.p2 = p2;
            this.t0 = t0;
            this.t1 = t1;
            this.t2 = t2;
      }
}

/**
 * Vehicle graphics: the dark look of the Lightbox menu for the fields, and of the SVG windows (.tsDarkModal, cd-*) for the drawing beside them. Its own styles are .vm-* in Styles_Sales.css.
 * Saved menus restore most fields by their place in the page, so createContent builds them in the original order, records those places (MenuStateSerializer.keepPaths), and only then
 * moves them into the cards. The graphics' rows are made again from the saved rects.
 */
class VehicleMenu extends LHSMenuWindow {
      static #SELECTED = "#1d6fe0";

      /** the drawing's Add buttons. The size, materials and colour a new graphic starts with */
      static get #GRAPHICS() {
            const panel = {isPanel: true, vinyl: VinylLookup["Air Release"], laminate: LaminateLookup["Gloss"], appTape: "None", colour: "#FF5CFF"};
            return [
                  {name: "Vinyl", rect: {w: 600, h: 600, qty: 1, vinyl: VinylLookup["Air Release"], laminate: LaminateLookup["Gloss"], appTape: AppTapeLookup["Medium Tack"], description: "Vinyl", colour: "#FF5A5A"}},
                  {name: "Oneway", rect: {w: 600, h: 600, qty: 1, vinyl: VinylLookup["Oneway Vehicle"], laminate: LaminateLookup["3m Gloss (Standard)"], appTape: "None", description: "Oneway", colour: "#5EEF7D"}},
                  {name: "Panel", rect: {...panel, w: 600, h: 600, qty: 1, description: "Panel"}},
                  {name: "Tray back", rect: {...panel, w: 1800, h: 300, qty: 1, description: "Tray Back Panel"}},
                  {name: "Tray sides", rect: {...panel, w: 2500, h: 300, qty: 2, description: "Tray Sides Panel"}}
            ];
      }

      /** scrolls the fields; kept between openings, as the beacon watches it */
      #pane = document.createElement("div");
      #beacon;
      /** the cards' summaries and Advanced buttons */
      #syncs = [];
      #viewButtons = [];
      #layoutButtons = [];
      #zoomLabel;
      /** the drawing's scale when it fits: 100% */
      #fitScale = 0.3;
      #dragZoomSVG;
      #svgLayers = {};
      #defs;
      #toastPosition = "top-right";
      #layoutOrientation = "vertical";
      #canvasContainer;
      #rowFieldCache = [];
      #isDraggingRect = false;
      #state = {
            activeRectIndex: null,
            activeRectHandle: null,
            activeImageIndex: null,
            activeImageHandle: null,
            dragStartMouse: null,
            dragStartRect: null,
            dragStartImage: null,
            dragStartImageOffset: null
      };
      #images = [];
      #copiedImage = null;
      #copiedImageScale = null;
      #copiedRectScale = null;

      #canvasWidth = 1000;
      #canvasHeight = 600;

      #showMeasures = false;
      #showQuantity = true;
      #showDescription = true;
      #showBackground = true;
      #showImages = true;
      #showRectangles = true;
      #showHandles = true;
      #suspendZoomRefresh = false;
      /** Blank from Scratch, as it was at the last change */
      #isBlank = false;
      #backgroundLoadToken = 0;

      #onKeyDownHandler = (event) => {this.#handleKeyDown(event);};
      #debugLog(...args) {
            return;
      }
      #flushDebugBlock(label = "snapshot") {
            return;
      }

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
            this.doesTick = false;
            this.useDarkLook();
            this.catchEnter();
            this.container.classList.add("ts-lightboxmenu", "ts-vehiclemenu");
            this.#pane.className = "vm-pane";
            this.#beacon = new MissingBeacon(this, this.#pane);
      }

      getSerializationMenuType() {
            return "vehicle";
      }

      onStateRestored(payload = {}, assets = {}) {
            this.#isBlank = !VehicleMenu_Template.isStandardTemplate;
            this.#backgroundLoadToken++;
            this.#suspendZoomRefresh = true;
            this.#debugLog("onStateRestored:start", {
                  payloadKeys: Object.keys(payload || {}),
                  assetKeys: Object.keys(assets || {}),
                  assetRefs: payload?.assetRefs || []
            });
            if(payload.layoutOrientation) this.#layoutOrientation = payload.layoutOrientation;
            if(typeof payload.showMeasures === "boolean") this.#showMeasures = payload.showMeasures;
            if(typeof payload.showQuantity === "boolean") this.#showQuantity = payload.showQuantity;
            if(typeof payload.showDescription === "boolean") this.#showDescription = payload.showDescription;
            if(typeof payload.showBackground === "boolean") this.#showBackground = payload.showBackground;
            if(typeof payload.showImages === "boolean") this.#showImages = payload.showImages;
            if(typeof payload.showRectangles === "boolean") this.#showRectangles = payload.showRectangles;
            if(typeof payload.showHandles === "boolean") this.#showHandles = payload.showHandles;
            if(Array.isArray(payload.rects)) {
                  this.#debugLog("onStateRestored:rects:incoming", {count: payload.rects.length, sample: payload.rects.slice(0, 3)});
                  this.rects = JSON.parse(JSON.stringify(payload.rects)).map((rect) => {
                        const before = {...rect};
                        this.#ensureRectDefaults(rect);
                        this.#debugLog("onStateRestored:rect:sanitized", {before, after: rect});
                        return rect;
                  });
            }
            if(Array.isArray(payload.rects)) this.#makeRows();
            if(Array.isArray(payload.images)) this.#images = JSON.parse(JSON.stringify(payload.images));
            if(payload.productionState && VehicleMenu_Production) {
                  this.#applyProductionState(payload.productionState);
            }
            if(payload.installState && VehicleMenu_Install) {
                  VehicleMenu_Install.applySerializedState(payload.installState);
            }
            if(payload.artworkState && VehicleMenu_Artwork) {
                  this.#applyArtworkState(payload.artworkState);
            }
            if(Array.isArray(payload.assetRefs) && payload.assetRefs.length > 0) {
                  const firstAsset = assets[payload.assetRefs[0]];
                  this.#debugLog("onStateRestored:asset", {
                        firstAssetRef: payload.assetRefs[0],
                        firstAssetType: firstAsset?.type,
                        hasData: !!firstAsset?.data,
                        dataLength: firstAsset?.data?.length || 0
                  });
                  if(firstAsset?.data && this.#dragZoomSVG) {
                        this.#debugLog("onStateRestored:reinitDragZoomFromAsset", {length: firstAsset.data.length});
                        this.#initDragZoom(this.#canvasContainer, firstAsset.data);
                        this.#initLayers();
                        [this.#svgLayers.images, this.#svgLayers.rects, this.#svgLayers.measures, this.#svgLayers.labels, this.#svgLayers.handles].forEach(layer => {if(layer) layer.innerHTML = "";});
                  }
            }
            //blank templates were saved without their picture until v10.869
            if(!this.#svgLayers.background?.querySelector("image")) this.initBackground();
            this.#applyLayout();
            this.#syncViewButtons();
            this.#syncCards({openIfChanged: true});
            this.#debugLog("onStateRestored:postLayout", {
                  orientation: this.#layoutOrientation,
                  containerRect: this.#dragZoomSVG?.container?.getBoundingClientRect?.(),
                  svgRect: this.#dragZoomSVG?.svg?.getBoundingClientRect?.(),
                  scale: this.#dragZoomSVG?.scale
            });
            this.refresh();

            setTimeout(() => {
                  const containerRect = this.#dragZoomSVG?.container?.getBoundingClientRect?.();
                  this.#debugLog("onStateRestored:delayedFitCheck", {
                        containerRect,
                        svgRect: this.#dragZoomSVG?.svg?.getBoundingClientRect?.(),
                        scale: this.#dragZoomSVG?.scale,
                        rectCount: this.rects?.length || 0
                  });
                  this.#fitCanvasAfterRestore(0);
            }, 100);
      }

      #fitCanvasAfterRestore(retryCount = 0) {
            const containerRect = this.#dragZoomSVG?.container?.getBoundingClientRect?.();
            if(!containerRect) return;

            const minReadyWidth = 300;
            const maxRetries = 12;
            if(containerRect.width < minReadyWidth && retryCount < maxRetries) {
                  this.#debugLog("fitCanvasAfterRestore:retryingForWidth", {retryCount, width: containerRect.width});
                  setTimeout(() => {this.#fitCanvasAfterRestore(retryCount + 1);}, 100);
                  return;
            }

            try {
                  this.#fitDrawing();
            } catch(error) {
                  this.#debugLog("fitCanvasAfterRestore:error", {message: error?.message || error});
            }

            this.#suspendZoomRefresh = false;
            this.refresh();
            this.#flushDebugBlock("postRestore");
      }

      show() {
            super.show();
            super.clearPages();
            super.clearFooter();
            document.addEventListener('keydown', this.#onKeyDownHandler);
            this.createContent();
      }

      hide() {
            this.#images = [];
            this.#state = {
                  activeRectIndex: null,
                  activeRectHandle: null,
                  activeImageIndex: null,
                  activeImageHandle: null,
                  dragStartMouse: null,
                  dragStartRect: null,
                  dragStartImage: null,
                  dragStartImageOffset: null
            };

            document.removeEventListener('keydown', this.#onKeyDownHandler);
            this.#backgroundLoadToken++;
            this.#dragZoomSVG?.Close();
            this.#dragZoomSVG = null;

            super.hide();
      }

      createContent() {
            this.#isBlank = false;
            this.#suspendZoomRefresh = false;
            const page = this.getPage(0), pane = this.#pane;
            pane.replaceChildren();
            page.replaceChildren(pane);

            //the fields, in the original order: see the class comment
            VehicleMenu_TotalQuantity = new TotalQuantity(pane, null, () => { });
            VehicleMenu_Template = new VehicleTemplate(pane, null, () => this.#onTemplateChange(), () => {this.updateRectsFromFields();}, (rowNumber) => {this.deleteRect(rowNumber);});
            VehicleMenu_Production = new Production(pane, null, () => { });
            VehicleMenu_Production.requiredName = "Production";
            VehicleMenu_Install = new Install(pane, null, () => { });
            VehicleMenu_Artwork = new Artwork(pane, null, () => { });
            const workCards = new WorkCards({production: VehicleMenu_Production, install: VehicleMenu_Install, artwork: VehicleMenu_Artwork});
            MenuStateSerializer.keepPaths(this.container);

            const originalAddRow = VehicleMenu_Template.addRow.bind(VehicleMenu_Template);
            VehicleMenu_Template.addRow = (item) => {
                  const res = originalAddRow(item);
                  this.#buildRowCache();
                  return res;
            };
            const originalDeleteRow = VehicleMenu_Template.deleteRow.bind(VehicleMenu_Template);
            VehicleMenu_Template.deleteRow = (rowN) => {
                  const res = originalDeleteRow(rowN);
                  this.#buildRowCache();
                  this.#syncCards();
                  return res;
            };

            this.#layOutCards(workCards);
            const drawing = this.#makeDrawing();
            drawing.querySelector(".vm-shown").append(this.#makeLayoutButtons());
            page.append(drawing);
            this.#initDragZoom(this.#canvasContainer);
            this.#initLayers();
            this.#applyLayout();
            this.#syncViewButtons();

            this.footer.innerHTML = '<button type="button" class="ld-action ld-primary">Create Product</button>';
            this.footer.querySelector("button").addEventListener("click", () => this.#createProduct());

            this.initBackground();
            this.initRects();
            this.refresh();
      }

      // ----- the cards -----

      #layOutCards(workCards) {
            const template = VehicleMenu_Template, form = document.createElement("div"), quantity = VehicleMenu_TotalQuantity.l_qty;
            form.className = "lb-form";
            const vehicle = MenuCard.add(form, "Vehicle", "truck", {canCollapse: false}), relabel = ([container], text) => {container.querySelector("p").textContent = text;};
            relabel(quantity, "Total quantity");
            relabel(template.l_vehicleTypes, "Vehicle type");
            relabel(template.l_predefinedTemplate, "Template");
            relabel(template.l_customTemplate, "Blank template");
            relabel(template.l_wordingSpecific, "Use vinyl specifics in wording");
            const start = this.#makeStartChoice();
            start.prepend(quantity[0]);
            vehicle.append(start);

            const graphicsCard = MenuCard.fromSubMenu(template, "Graphics", "layers");
            graphicsCard.classList.add("lb-card");
            const wording = document.createElement("div");
            wording.className = "vm-wording";
            wording.append(template.l_wordingSpecific[0]);
            graphicsCard.querySelector(".mc-body").append(template.l_itemsContainer, wording);

            const {cards: work, syncs: workSyncs} = workCards.layOut("vehicle", {production: {title: "Production", what: "Production", icon: "manufacture"}});
            VehicleMenu_TotalQuantity.container.remove();
            form.append(graphicsCard, ...work);
            this.#pane.append(form);
            this.#beacon.watch(form);
            this.#syncs = [
                  MenuCard.addSummary(vehicle.parentElement, () => (template.isStandardTemplate ? [template.l_vehicleTypes, template.l_predefinedTemplate] : [template.l_customTemplate]).map(([, dropdown]) => ({text: dropdown.value}))),
                  MenuCard.addSummary(graphicsCard, () => {
                        const sqm = this.rects.reduce((total, {w, h, qty}) => total + w * h * qty / 1000000, 0);
                        return this.rects.length ? [{text: this.rects.length + (this.rects.length === 1 ? " graphic" : " graphics")}, {text: roundNumber(sqm, 2) + " m\u00b2"}] : [{text: "None yet"}];
                  }),
                  ...workSyncs
            ];
      }

      /**
       * Template or Blank from Scratch, as two buttons, each with its own fields under it. They work the "Standard or Custom" dropdown, which stays the field that's read and saved
       * (Standard = Template)
       */
      #makeStartChoice() {
            const template = VehicleMenu_Template, [dropdownBox, dropdown] = template.l_standardCustom, start = document.createElement("div");
            const icon = (paths) => '<svg class="mc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths + "</svg>";
            dropdownBox.classList.add("mc-source");
            start.className = "vm-start";
            start.append(dropdownBox);
            const choices = [
                  {value: "Standard", text: "Template", tip: "Start with a vehicle's ready-made graphics", fields: [template.l_vehicleTypes, template.l_predefinedTemplate],
                        paths: '<path d="M14 16H9m10 0h2a1 1 0 0 0 1-1v-2.500a2 2 0 0 0-1.500-1.900L16 9.500l-2.500-3a2 2 0 0 0-1.500-.7H5.700a2 2 0 0 0-1.700 1L2.500 9.500a4 4 0 0 0-.5 1.900V15a1 1 0 0 0 1 1h1"/><circle cx="6.500" cy="16.500" r="2"/><circle cx="16.500" cy="16.500" r="2"/>'},
                  {value: "Custom", text: "Blank from Scratch", tip: "Start with nothing on it and add your own graphics", fields: [template.l_customTemplate],
                        paths: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11.500v6M9 14.500h6"/>'}
            ].map(({value, text, tip, fields, paths}) => {
                  const choice = document.createElement("div"), button = document.createElement("button");
                  choice.className = "vm-choice";
                  button.type = "button";
                  button.className = "vm-startbtn";
                  button.title = tip;
                  button.innerHTML = icon(paths) + "<span></span>";
                  button.lastChild.textContent = text;
                  //starting again takes the graphics off, so not for the one that's already on
                  button.addEventListener("click", () => {if(dropdown.value !== value) dropdownSetSelectedValue(dropdown, value);});
                  choice.append(button, ...fields.map(([field]) => {
                        const under = document.createElement("div");
                        under.className = "vm-under";
                        under.innerHTML = icon('<path d="M5 2v11a3 3 0 0 0 3 3h11M15 12l4 4-4 4"/>');
                        under.append(field);
                        return under;
                  }));
                  start.append(choice);
                  return {value, button};
            });
            const sync = () => choices.forEach(({value, button}) => button.setAttribute("aria-pressed", String(dropdown.value === value)));
            //jQuery's, because a restored menu and the buttons fire different kinds of event
            $(dropdown).on("change", sync);
            sync();
            return start;
      }

      #syncCards(options) {
            this.#syncs.forEach(sync => sync(options));
            this.#beacon.update();
      }

      // ----- the drawing -----

      /** whether the drawing goes beside the form or below it */
      #makeLayoutButtons() {
            const layouts = document.createElement("div");
            layouts.className = "vm-layouts";
            layouts.setAttribute("role", "group");
            layouts.setAttribute("aria-label", "Where the drawing goes");
            this.#layoutButtons = [["vertical", "Drawing beside", "M12 4v16"], ["horizontal", "Drawing below", "M3 12h18"]].map(([layout, label, line]) => {
                  const button = VehicleMenu.#makeButton("cd-button cd-iconbtn", label, () => {
                        this.#layoutOrientation = layout;
                        this.#applyLayout();
                        this.#fitDrawing();
                        this.refresh();
                  });
                  button.innerHTML = '<svg class="mc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect width="18" height="16" x="3" y="4" rx="2"/><path d="' + line + '"/></svg>';
                  button.dataset.layout = layout;
                  layouts.append(button);
                  return button;
            });
            return layouts;
      }

      /** the drawing in the SVG windows' look: what's shown over it, the Add buttons floating on it, and the zoom under it */
      #makeDrawing() {
            const drawing = document.createElement("section");
            drawing.className = "vm-drawing tsDarkModal cd-lightstage";
            drawing.setAttribute("aria-label", "Drawing");
            drawing.innerHTML = `
                  <div class="vm-shown" role="group" aria-label="Show on the drawing"><span>Show</span></div>
                  <div class="cd-canvaswrap">
                        <div class="cd-stage"></div>
                        <div class="cd-tools vm-tools" role="group" aria-label="Add to the drawing"></div>
                        <div class="cd-canvasbottom">
                              <span class="cd-hint"><span class="cd-glyph cd-mouse"></span>Scroll to zoom · Drag to pan · Right-click for options</span>
                              <div class="cd-zoomcontrols"></div>
                        </div>
                  </div>`;
            this.#canvasContainer = drawing.querySelector(".cd-stage");

            this.#viewButtons = [
                  ["Measures", () => this.#showMeasures, (isOn) => {this.#showMeasures = isOn;}],
                  ["Quantity", () => this.#showQuantity, (isOn) => {this.#showQuantity = isOn;}],
                  ["Names", () => this.#showDescription, (isOn) => {this.#showDescription = isOn;}],
                  ["Vehicle", () => this.#showBackground, (isOn) => {this.#showBackground = isOn;}],
                  ["Images", () => this.#showImages, (isOn) => {this.#showImages = isOn;}],
                  ["Graphics", () => this.#showRectangles, (isOn) => {this.#showRectangles = isOn;}],
                  ["Handles", () => this.#showHandles, (isOn) => {this.#showHandles = isOn;}]
            ].map(([text, isShown, setShown]) => {
                  const button = VehicleMenu.#makeButton("cd-button cd-viewtoggle", "", () => {
                        setShown(!isShown());
                        this.#syncViewButtons();
                        this.refresh();
                  });
                  button.textContent = text;
                  drawing.querySelector(".vm-shown").append(button);
                  return {button, isShown};
            });

            const tools = drawing.querySelector(".vm-tools");
            const addTool = (icon, text, label, onClick) => {
                  const button = VehicleMenu.#makeButton("cd-tool vm-tool", label, onClick);
                  button.innerHTML = icon + "<span></span>";
                  button.querySelector("span").textContent = text;
                  tools.append(button);
            };
            const line = (paths) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
            VehicleMenu.#GRAPHICS.forEach(({name, rect}) => {
                  //its shape, as it'll be drawn
                  const width = 20, height = Math.max(6, Math.min(16, width * rect.h / rect.w));
                  const icon = `<svg viewBox="0 0 24 20" aria-hidden="true"><rect x="2" y="${10 - height / 2}" width="${width}" height="${height}" rx="1.5" fill="${rect.colour}" stroke="#fff" stroke-opacity=".55"/></svg>`;
                  addTool(icon, name, "Add " + name.toLowerCase(), () => this.#addGraphic(rect));
            });
            const imageInput = document.createElement("input");
            imageInput.type = "file";
            imageInput.multiple = true;
            imageInput.accept = "image/jpeg, image/png, image/svg+xml";
            imageInput.hidden = true;
            imageInput.dataset.serializationSkip = "true";//the images themselves are saved
            imageInput.addEventListener("change", () => this.#addImageFiles(imageInput));
            tools.append(imageInput);
            addTool(line('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'), "Images", "Add images", () => imageInput.click());
            addTool(line('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4"/>'), "SVG convert", "Convert an EPS to SVG (opens CloudConvert)", () => window.open("https://cloudconvert.com/eps-to-svg", "_blank"));
            addTool(line('<rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'), "Copy template", "Copy these graphics as a template", () => {
                  vehicleToast("Template Copied to Clipboard", "success");
                  saveToClipboard(JSON.stringify(this.rects));
            });

            const zoom = drawing.querySelector(".cd-zoomcontrols"), zoomBy = (factor) => {
                  const {width, height} = this.#dragZoomSVG.svg.getBoundingClientRect();
                  this.#dragZoomSVG.panZoomInstance.zoomTo(width / 2, height / 2, factor);
            };
            const zoomOut = VehicleMenu.#makeButton("cd-button cd-iconbtn", "Zoom out", () => zoomBy(1 / 1.2)), zoomIn = VehicleMenu.#makeButton("cd-button cd-iconbtn", "Zoom in", () => zoomBy(1.2));
            const fit = VehicleMenu.#makeButton("cd-button", "Fit drawing", () => this.#fitDrawing());
            zoomOut.textContent = "\u2212";
            zoomIn.textContent = "+";
            fit.innerHTML = '<span class="cd-glyph cd-fit"></span> Fit';
            this.#zoomLabel = document.createElement("span");
            this.#zoomLabel.className = "cd-zoomlabel";
            zoom.append(zoomOut, this.#zoomLabel, zoomIn, fit);
            return drawing;
      }

      static #makeButton(className, label, onClick) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = className;
            if(label) {
                  button.title = label;
                  button.setAttribute("aria-label", label);
            }
            button.addEventListener("click", onClick);
            return button;
      }

      #syncViewButtons() {
            this.#viewButtons.forEach(({button, isShown}) => button.setAttribute("aria-pressed", String(isShown())));
      }

      /** @param {object} rect one of #GRAPHICS */
      #addGraphic(rect) {
            const {x, y} = this.#getCenterPosReal(), item = {x: x - rect.w / 2, y: y - rect.h / 2, ...rect};
            this.#ensureRectDefaults(item);
            this.rects.push(item);
            VehicleMenu_Template.addRow(item);
            this.updateFromTemplateFields();
            this.#syncCards();
            this.refresh();
      }

      async #addImageFiles(input) {
            const files = [...input.files].filter(({type}) => type.startsWith("image/"));
            if(files.length < input.files.length) vehicleToast("Only pictures can be added", "error");
            input.value = "";//so the same one can be added again
            const sources = await Promise.all(files.map(file => MenuStateSerializer.readFileAsDataUrl(file)));
            await this.addSkewableImages(null, null, sources);
            this.refresh();
      }

      /** Fits the vehicle, or whatever there is if it has no picture */
      #fitDrawing() {
            const {background, rects} = this.#svgLayers, viewer = this.#dragZoomSVG;
            if(!viewer) return;
            const target = background?.querySelector("image") ? background : rects?.childNodes.length ? rects : viewer.svgG;
            viewer.centerAndFitSVGContent(viewer.svg, target, viewer.panZoomInstance);
            const {scale} = viewer.panZoomInstance.getTransform();
            if(scale > 0) this.#fitScale = scale;
            this.#showZoom();
      }

      #showZoom() {
            const scale = this.#dragZoomSVG?.panZoomInstance?.getTransform().scale;
            if(scale > 0 && this.#zoomLabel) setTextIfChanged(this.#zoomLabel, Math.round(scale / this.#fitScale * 100) + "%");
      }

      // ----- creating it -----

      async #createProduct() {
            this.minimize();
            await AddBlankProduct();
            const productNo = getNumProducts();
            let partNo = 0;
            this.#showMeasures = true;
            this.#syncViewButtons();
            this.#clearSelections();//the handles would be saved with the drawing
            this.refresh();
            partNo = await this.createSerializedStatePart(productNo, partNo, {
                  payload: {
                        layoutOrientation: this.#layoutOrientation,
                        showMeasures: this.#showMeasures,
                        showQuantity: this.#showQuantity,
                        showDescription: this.#showDescription,
                        showBackground: this.#showBackground,
                        showImages: this.#showImages,
                        showRectangles: this.#showRectangles,
                        showHandles: this.#showHandles,
                        productionState: this.#getProductionState(),
                        installState: VehicleMenu_Install?.getSerializedState?.() || null,
                        artworkState: this.#getArtworkState(),
                        rects: JSON.parse(JSON.stringify(this.rects || [])),
                        images: JSON.parse(JSON.stringify(this.#images || []))
                  },
                  captureAssets: (assets) => {
                        if(!this.#dragZoomSVG?.unscaledSVGString) return;
                        const fullSvgMarkup = this.#dragZoomSVG.unscaledSVGString;
                        const sanitizedSvgMarkup = this.#getSerializedBackgroundSvgMarkup();
                        const assetRef = MenuStateSerializer.registerAsset(assets, {
                              type: "svg",
                              mime: "image/svg+xml",
                              encoding: "utf8",
                              data: sanitizedSvgMarkup || fullSvgMarkup
                        });
                        const previewAssetRef = MenuStateSerializer.registerAsset(assets, {
                              type: "svg",
                              mime: "image/svg+xml",
                              encoding: "utf8",
                              data: fullSvgMarkup
                        });
                        assets.__payload = {assetRefs: [assetRef], previewAssetRef};
                  }
            });
            await setProductName(productNo, "Vehicle Graphics");
            partNo = await VehicleMenu_Template.Create(productNo, partNo);
            partNo = await VehicleMenu_Production.Create(productNo, partNo);
            partNo = await VehicleMenu_Install.Create(productNo, partNo);
            await VehicleMenu_TotalQuantity.Create(productNo, partNo);
            const pSummary = VehicleMenu_Template.Description() +
                  VehicleMenu_Production.Description() +
                  VehicleMenu_Artwork.Description() +
                  VehicleMenu_Install.Description();

            await setProductSummary(productNo, pSummary);
            //last, as it can make a product of its own
            await VehicleMenu_Artwork.Create(productNo, partNo);
            vehicleToast("Done.", "success");
      }

      #initDragZoom(container, optionalSvgMarkup = null) {
            const svgTemplate = optionalSvgMarkup || '<?xml version="1.0" encoding="UTF-8"?><svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" width="8000mm" height="6000mm" viewBox="0 0 8000 6000"><g id="mainGcreatedByT" transform="matrix(1 0 0 1 0 0)"></g></svg>';

            this.#dragZoomSVG?.Close();
            this.#dragZoomSVG = new DragZoomSVG("100%", "100%", svgTemplate, container, {
                  convertShapesToPaths: false,
                  scaleStrokeOnScroll: false,
                  scaleFontOnScroll: true,
                  defaultStrokeWidth: 1,
                  defaultFontSize: 12
            });

            const baseOnZoom = this.#dragZoomSVG.onZoom.bind(this.#dragZoomSVG);
            this.#dragZoomSVG.onZoom = () => {
                  baseOnZoom();
                  if(this.#suspendZoomRefresh) return;
                  this.refresh();
            };

            const baseOnTransform = this.#dragZoomSVG.onTransform;
            this.#dragZoomSVG.onTransform = (event) => {
                  baseOnTransform?.call(this.#dragZoomSVG, event);
                  this.#showZoom();
            };

            this.#dragZoomSVG.onMouseUpdate = () => { };

            this.#dragZoomSVG.container.addEventListener('contextmenu', (event) => this.#handleContextMenu(event));
            this.#dragZoomSVG.container.addEventListener('click', () => {this.#clearSelections(); this.refresh();});
      }

      #applyLayout() {
            this.getPage(0).dataset.layout = this.#layoutOrientation;
            this.#layoutButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.layout === this.#layoutOrientation)));
      }

      #initLayers() {
            const svg = this.#dragZoomSVG.svg;
            const svgG = this.#dragZoomSVG.svgG;
            if(!svg || !svgG) return;

            this.#defs = svg.querySelector('#vehicle-defs');
            if(!this.#defs) {
                  this.#defs = vehicle_createSvgElement('defs', {id: 'vehicle-defs'});
                  svg.insertBefore(this.#defs, svg.firstChild);
            }

            const getOrCreateLayer = (id) => {
                  let layer = svgG.querySelector('#' + id);
                  if(!layer) layer = vehicle_createSvgElement('g', {id});
                  svgG.appendChild(layer);
                  this.#debugLog("initLayers:layer", {id, childCount: layer.childNodes?.length || 0});
                  return layer;
            };

            this.#svgLayers.background = getOrCreateLayer('vehicle-background-layer');
            this.#svgLayers.images = getOrCreateLayer('vehicle-images-layer');
            this.#svgLayers.rects = getOrCreateLayer('vehicle-rect-layer');
            this.#svgLayers.measures = getOrCreateLayer('vehicle-measure-layer');
            this.#svgLayers.labels = getOrCreateLayer('vehicle-label-layer');
            this.#svgLayers.handles = getOrCreateLayer('vehicle-handle-layer');
            this.#debugLog("initLayers:complete", {
                  hasDefs: !!this.#defs,
                  svgChildCount: svg.childNodes?.length || 0,
                  svgGChildCount: svgG.childNodes?.length || 0
            });
      }

      get rects() {
            if(!this._rects) this._rects = [];
            return this._rects;
      }

      set rects(val) {this._rects = val;}

      /** Another template or vehicle. On a blank one it's only the picture behind that changes: the graphics and images already on it stay */
      #onTemplateChange() {
            const isStaying = this.#isBlank && !VehicleMenu_Template.isStandardTemplate;
            this.#isBlank = !VehicleMenu_Template.isStandardTemplate;
            if(!isStaying) {
                  this.#images = [];
                  this.initRects();
            }
            this.refresh();
            this.#syncCards();
            this.initBackground();
      }

      initRects() {
            if(!VehicleMenu_Template.isStandardTemplate) {
                  this.rects = [];
                  VehicleMenu_Template.clearRows();
            } else {
                  this.rects = VehicleMenu_Template.selectedTemplateData.template_rects.map((rect) => ({
                        x: parseFloat(rect.x),
                        y: parseFloat(rect.y),
                        w: roundNumber(parseFloat(rect.w), 2),
                        h: roundNumber(parseFloat(rect.h), 2),
                        qty: parseFloat(rect.qty),
                        isPanel: rect.isPanel,
                        vinyl: rect.vinyl,
                        laminate: rect.laminate,
                        appTape: rect.appTape,
                        description: rect.description,
                        colour: rect.colour
                  }));
                  this.#makeRows();

                  VehicleMenu_Production.required = true;
                  VehicleMenu_Production.productionTime = VehicleMenu_Template.selectedTemplateData.production_time;
                  VehicleMenu_Production.productionTotalEach = VehicleMenu_Template.selectedTemplateData.production_TE;

                  const [mins, hours, days] = getMHD(VehicleMenu_Template.selectedTemplateData.install_time);
                  VehicleMenu_Install.installMinutes = mins;
                  VehicleMenu_Install.installHours = hours;
                  VehicleMenu_Install.installDays = days;
                  VehicleMenu_Install.installRate = VehicleMenu_Template.selectedTemplateData.install_rate;
                  VehicleMenu_Install.installTotalEach = VehicleMenu_Template.selectedTemplateData.install_TE;
            }
            this.#buildRowCache();
            this.#syncCards();
      }

      /** the graphics' rows, from the rects */
      #makeRows() {
            VehicleMenu_Template.clearRows();
            this.rects.forEach((item) => VehicleMenu_Template.addRow(vehicle_cloneRect(item)));
            this.updateFromTemplateFields();
      }

      /** the vehicle's picture, at its real size. Custom Image has none */
      initBackground() {
            //also stops one that's still loading, such as the first vehicle's while a saved menu is put back
            const loadToken = ++this.#backgroundLoadToken, [, url, width, height] = VehicleMenu_Template.templateData;
            this.#svgLayers.background.innerHTML = "";
            if(!url) return;
            const img = new Image();
            img.onload = () => {
                  if(loadToken !== this.#backgroundLoadToken) return;
                  this.#svgLayers.background.appendChild(vehicle_createSvgElement('image', {href: url, width, height, x: 0, y: 0, preserveAspectRatio: 'none'}));
                  this.#fitDrawing();
            };
            img.onerror = () => {
                  if(loadToken === this.#backgroundLoadToken) vehicleToast("The vehicle's picture couldn't be loaded", 'error');
            };
            img.src = url;
      }

      refresh() {
                  this.#debugLog("refresh:start", {
                  rectCount: this.rects?.length || 0,
                  imageCount: this.#images?.length || 0,
                  showMeasures: this.#showMeasures,
                  scale: this.#dragZoomSVG?.scale
            });
            this.#defs.innerHTML = "";
            this.#svgLayers.images.innerHTML = "";
            this.#svgLayers.rects.innerHTML = "";
            this.#svgLayers.handles.innerHTML = "";
            this.#svgLayers.labels.innerHTML = "";
            this.#svgLayers.measures.innerHTML = "";

            this.#applyLayerVisibility();

            if(this.#showImages) this.#renderImages();
            if(this.#showRectangles) this.#renderRects();
            this.#debugLog("refresh:end", {
                  rectLayerChildren: this.#svgLayers.rects?.childNodes?.length || 0,
                  measureLayerChildren: this.#svgLayers.measures?.childNodes?.length || 0
            });
      }

      #applyBackgroundScale(scaleW = 1, scaleH = 1) {
            const bgImage = this.#svgLayers.background?.querySelector('image');
            if(!bgImage) {
                  vehicleToast('No background image found to scale', 'error');
                  return;
            }
            const currentW = parseFloat(bgImage.getAttribute('width')) || bgImage.width?.baseVal?.value || 0;
            const currentH = parseFloat(bgImage.getAttribute('height')) || bgImage.height?.baseVal?.value || 0;
            if(!currentW || !currentH) {
                  vehicleToast('Unable to determine background size', 'error');
                  return;
            }
            const newW = currentW * scaleW;
            const newH = currentH * scaleH;
            bgImage.setAttribute('width', newW);
            bgImage.setAttribute('height', newH);
            this.refresh();
            vehicleToast(`Background scaled to ${newW.toFixed(1)} x ${newH.toFixed(1)}`, 'success');
      }

      #applyLayerVisibility() {
            const setDisplay = (layer, isVisible) => {
                  if(layer) layer.setAttribute('display', isVisible ? 'inline' : 'none');
            };

            setDisplay(this.#svgLayers.background, this.#showBackground);
            setDisplay(this.#svgLayers.images, this.#showImages);
            setDisplay(this.#svgLayers.rects, this.#showRectangles);
            setDisplay(this.#svgLayers.labels, this.#showRectangles && (this.#showDescription || this.#showQuantity));
            setDisplay(this.#svgLayers.handles, this.#showHandles);
            setDisplay(this.#svgLayers.measures, this.#showMeasures);
      }

      #renderRects() {
            const scale = this.#dragZoomSVG.scale || 1;
            const renderScale = Math.max(scale, 0.1);
            const handleRadius = 8 / renderScale;
            const textSize = 14 / renderScale;

            this.rects.forEach((rect, index) => {
                  this.#debugLog("renderRect:input", {
                        index,
                        rect,
                        finite: {
                              x: Number.isFinite(Number(rect?.x)),
                              y: Number.isFinite(Number(rect?.y)),
                              w: Number.isFinite(Number(rect?.w)),
                              h: Number.isFinite(Number(rect?.h)),
                              qty: Number.isFinite(Number(rect?.qty))
                        }
                  });
                  const rectEl = vehicle_createSvgElement('rect', {
                        x: rect.x,
                        y: rect.y,
                        width: rect.w,
                        height: rect.h,
                        fill: rect.colour,
                        'fill-opacity': 0.65,
                        stroke: this.#state.activeRectIndex === index ? VehicleMenu.#SELECTED : COLOUR.Black,
                        'stroke-width': 1 / renderScale
                  });
                  rectEl.addEventListener('mousedown', (e) => this.#startRectDrag(e, index, 'center'));
                  rectEl.addEventListener('click', (e) => {e.stopPropagation(); this.#selectRect(index);});
                  rectEl.addEventListener('mouseenter', () => {
                        rectEl.setAttribute('stroke-width', 2 / renderScale);
                        this.#dragZoomSVG.svg.style.cursor = 'grab';
                  });
                  rectEl.addEventListener('mouseleave', () => {
                        rectEl.setAttribute('stroke-width', 1 / renderScale);
                        this.#dragZoomSVG.svg.style.cursor = 'auto';
                  });
                  this.#svgLayers.rects.appendChild(rectEl);

                  if(this.#showDescription && rect.description) {
                        const text = vehicle_createSvgElement('text', {
                              x: rect.x + rect.w / 2,
                              y: rect.y + rect.h / 2,
                              'text-anchor': 'middle',
                              'alignment-baseline': 'middle',
                              'font-size': `${textSize}px`,
                              fill: COLOUR.Black,
                              'pointer-events': 'none'
                        });
                        text.textContent = rect.description;
                        this.#svgLayers.labels.appendChild(text);
                  }

                  if(this.#showQuantity) {
                        const qtyText = vehicle_createSvgElement('text', {
                              x: rect.x + rect.w / 2,
                              y: rect.y,
                              'text-anchor': 'middle',
                              'alignment-baseline': 'hanging',
                              'font-size': `${textSize}px`,
                              fill: COLOUR.Black,
                              'pointer-events': 'none'
                        });
                        qtyText.textContent = `x${rect.qty}`;
                        this.#svgLayers.labels.appendChild(qtyText);
                  }

                  if(this.#showMeasures) {
                        const invalidRect = !Number.isFinite(Number(rect?.x)) ||
                              !Number.isFinite(Number(rect?.y)) ||
                              !Number.isFinite(Number(rect?.w)) ||
                              !Number.isFinite(Number(rect?.h));
                        if(invalidRect) {
                              this.#debugLog("renderRect:skipMeasurement-invalidRect", {index, rect});
                              return;
                        }
                        this.#debugLog("renderRect:measurement", {
                              index,
                              rectBBox: {
                                    x: rectEl.getAttribute("x"),
                                    y: rectEl.getAttribute("y"),
                                    width: rectEl.getAttribute("width"),
                                    height: rectEl.getAttribute("height")
                              },
                              scale
                        });
                        new TSVGMeasurement(this.#svgLayers.measures, {
                              target: rectEl,
                              direction: 'both',
                              sides: ['top', 'left'],
                              autoLabel: true,
                              unit: 'mm',
                              scale: 1,
                              precision: 1,
                              arrowSize: 10 / renderScale,
                              textOffset: 15 / renderScale,
                              lineWidth: 0.5 / renderScale,
                              fontSize: `${14 / renderScale}px`,
                              tickLength: 15 / renderScale,
                              handleRadius: 6 / renderScale,
                              offsetY: 20 / renderScale,
                              offsetX: 20 / renderScale,
                              textBackgroundColor: "yellow"
                        });
                  }

                  if(this.#state.activeRectIndex === index && this.#showHandles) {
                        VEHICLE_HANDLE_TYPES.forEach((handleType) => {
                              const pos = this.#getHandlePosition(rect, handleType);
                              const isActive = this.#state.activeRectHandle === handleType;
                              const baseFill = isActive ? VehicleMenu.#SELECTED : "#fff";
                              const baseRadius = isActive ? handleRadius * 1.3 : handleRadius;
                              const handle = vehicle_createSvgElement('circle', {
                                    cx: pos.x,
                                    cy: pos.y,
                                    r: baseRadius,
                                    fill: baseFill,
                                    stroke: VehicleMenu.#SELECTED,
                                    'stroke-width': 1.5 / renderScale
                              });
                              handle.addEventListener('mousedown', (e) => this.#startRectDrag(e, index, handleType));
                              handle.addEventListener('mouseenter', () => {
                                    handle.setAttribute('fill', VehicleMenu.#SELECTED);
                                    handle.setAttribute('r', handleRadius * 1.2);
                                    this.#dragZoomSVG.svg.style.cursor = 'grab';
                              });
                              handle.addEventListener('mouseleave', () => {
                                    handle.setAttribute('fill', baseFill);
                                    handle.setAttribute('r', baseRadius);
                                    this.#dragZoomSVG.svg.style.cursor = 'auto';
                              });
                              this.#svgLayers.handles.appendChild(handle);
                        });
                  }
            });
      }

      #renderImages() {
            const scale = this.#dragZoomSVG.scale || 1;
            const renderScale = Math.max(scale, 0.1);
            const handleRadius = 8 / renderScale;

            this.#images.forEach((imageObj, imgIndex) => {
                  const imgEl = vehicle_createSvgElement('image', {
                        x: imageObj.x,
                        y: imageObj.y,
                        width: imageObj.w,
                        height: imageObj.h,
                        'preserveAspectRatio': 'none'
                  });
                  imgEl.setAttributeNS('http://www.w3.org/1999/xlink', 'href', imageObj.src);
                  this.#svgLayers.images.appendChild(imgEl);

                  const outline = vehicle_createSvgElement('rect', {
                        x: imageObj.x,
                        y: imageObj.y,
                        width: imageObj.w,
                        height: imageObj.h,
                        fill: 'none',
                        stroke: COLOUR.Black,
                        'stroke-width': 1 / renderScale,
                        'stroke-dasharray': '6 4'
                  });
                  outline.addEventListener('mousedown', (e) => this.#startImageDrag(e, imgIndex, 'center'));
                  outline.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.#state.activeImageIndex = imgIndex;
                        this.#state.activeImageHandle = null;
                        this.#state.activeRectIndex = null;
                        this.refresh();
                  });
                  outline.addEventListener('mouseenter', () => {this.#dragZoomSVG.svg.style.cursor = 'grab';});
                  outline.addEventListener('mouseleave', () => {this.#dragZoomSVG.svg.style.cursor = 'auto';});
                  this.#svgLayers.images.appendChild(outline);

                  const overlay = vehicle_createSvgElement('rect', {
                        x: imageObj.x,
                        y: imageObj.y,
                        width: imageObj.w,
                        height: imageObj.h,
                        fill: 'transparent'
                  });
                  overlay.addEventListener('mousedown', (e) => this.#startImageDrag(e, imgIndex, 'grabbable'));
                  overlay.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.#state.activeImageIndex = imgIndex;
                        this.#state.activeImageHandle = null;
                        this.#state.activeRectIndex = null;
                        this.refresh();
                  });
                  overlay.addEventListener('mouseenter', () => {this.#dragZoomSVG.svg.style.cursor = 'grab';});
                  overlay.addEventListener('mouseleave', () => {this.#dragZoomSVG.svg.style.cursor = 'auto';});
                  this.#svgLayers.images.appendChild(overlay);

                  if(this.#state.activeImageIndex === imgIndex && this.#showHandles) {
                        VEHICLE_HANDLE_TYPES.forEach((handleType) => {
                              const pos = this.#getImageHandlePosition(imageObj, handleType);
                              const isActive = this.#state.activeImageHandle === handleType;
                              const baseFill = isActive ? VehicleMenu.#SELECTED : "#fff";
                              const baseRadius = isActive ? handleRadius * 1.3 : handleRadius;
                              const handle = vehicle_createSvgElement('circle', {
                                    cx: pos.x,
                                    cy: pos.y,
                                    r: baseRadius,
                                    fill: baseFill,
                                    stroke: VehicleMenu.#SELECTED,
                                    'stroke-width': 1.5 / renderScale
                              });
                              handle.addEventListener('mousedown', (e) => this.#startImageDrag(e, imgIndex, handleType));
                              handle.addEventListener('mouseenter', () => {
                                    handle.setAttribute('fill', VehicleMenu.#SELECTED);
                                    handle.setAttribute('r', handleRadius * 1.2);
                                    this.#dragZoomSVG.svg.style.cursor = 'grab';
                              });
                              handle.addEventListener('mouseleave', () => {
                                    handle.setAttribute('fill', baseFill);
                                    handle.setAttribute('r', baseRadius);
                                    this.#dragZoomSVG.svg.style.cursor = 'auto';
                              });
                              this.#svgLayers.handles.appendChild(handle);
                        });
                  }
            });
      }

      #startRectDrag(event, rectIndex, handleType) {
            event.preventDefault();
            event.stopPropagation();
            this.#dragZoomSVG.allowPanning = false;
            this.#dragZoomSVG.updateMouseXY(event);

            this.#selectRect(rectIndex);
            this.#state.activeImageIndex = null;
            this.#state.activeRectHandle = handleType;
            this.#state.dragStartMouse = {...this.#dragZoomSVG.relativeMouseXY};
            this.#state.dragStartRect = vehicle_cloneRect(this.rects[rectIndex]);
            this.#isDraggingRect = true;
            this.#dragZoomSVG.svg.style.cursor = 'grabbing';

            const onMove = (e) => {
                  this.#dragZoomSVG.updateMouseXY(e);
                  this.#updateRectFromDrag(rectIndex);
                  this.refresh();
            };
            const onUp = () => {
                  window.removeEventListener('mousemove', onMove);
                  window.removeEventListener('mouseup', onUp);
                  this.#dragZoomSVG.allowPanning = true;
                  this.#state.activeRectHandle = null;
                  this.#state.dragStartMouse = null;
                  this.#state.dragStartRect = null;
                  this.#syncRowFromRect(rectIndex);
                  this.#isDraggingRect = false;
                  this.refresh();
                  this.#dragZoomSVG.svg.style.cursor = 'auto';
            };

            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
      }

      #startImageDrag(event, imageIndex, cornerIndex) {
            event.preventDefault();
            event.stopPropagation();
            this.#dragZoomSVG.allowPanning = false;
            this.#dragZoomSVG.updateMouseXY(event);

            this.#state.activeRectIndex = null;
            this.#state.activeImageIndex = imageIndex;
            this.#state.activeImageHandle = cornerIndex;
            this.#state.dragStartMouse = {...this.#dragZoomSVG.relativeMouseXY};
            this.#state.dragStartImage = vehicle_cloneRect(this.#images[imageIndex]);
            this.#state.dragStartImageOffset = {
                  dx: this.#dragZoomSVG.relativeMouseXY.x - this.#images[imageIndex].x,
                  dy: this.#dragZoomSVG.relativeMouseXY.y - this.#images[imageIndex].y
            };
            this.#dragZoomSVG.svg.style.cursor = 'grabbing';

            const onMove = (e) => {
                  this.#dragZoomSVG.updateMouseXY(e);
                  this.#updateImageFromDrag(imageIndex);
                  this.refresh();
            };
            const onUp = () => {
                  window.removeEventListener('mousemove', onMove);
                  window.removeEventListener('mouseup', onUp);
                  this.#dragZoomSVG.allowPanning = true;
                  this.#state.activeImageHandle = null;
                  this.#state.dragStartMouse = null;
                  this.#state.dragStartImage = null;
                  this.#state.dragStartImageOffset = null;
                  this.refresh();
                  this.#dragZoomSVG.svg.style.cursor = 'auto';
            };

            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
      }

      #updateRectFromDrag(index) {
            const rect = this.rects[index];
            const startRect = this.#state.dragStartRect;
            const mouse = this.#dragZoomSVG.relativeMouseXY;
            const dx = mouse.x - this.#state.dragStartMouse.x;
            const dy = mouse.y - this.#state.dragStartMouse.y;

            switch(this.#state.activeRectHandle) {
                  case 'topleft':
                        rect.x = startRect.x + dx;
                        rect.y = startRect.y + dy;
                        rect.w = startRect.w - dx;
                        rect.h = startRect.h - dy;
                        break;
                  case 'top':
                        rect.y = startRect.y + dy;
                        rect.h = startRect.h - dy;
                        break;
                  case 'topright':
                        rect.y = startRect.y + dy;
                        rect.w = startRect.w + dx;
                        rect.h = startRect.h - dy;
                        break;
                  case 'right':
                        rect.w = startRect.w + dx;
                        break;
                  case 'bottomright':
                        rect.w = startRect.w + dx;
                        rect.h = startRect.h + dy;
                        break;
                  case 'bottom':
                        rect.h = startRect.h + dy;
                        break;
                  case 'bottomleft':
                        rect.x = startRect.x + dx;
                        rect.w = startRect.w - dx;
                        rect.h = startRect.h + dy;
                        break;
                  case 'left':
                        rect.x = startRect.x + dx;
                        rect.w = startRect.w - dx;
                        break;
                  default:
                        rect.x = startRect.x + dx;
                        rect.y = startRect.y + dy;
                        break;
            }
            rect.w = Math.max(rect.w, 1);
            rect.h = Math.max(rect.h, 1);
      }

      #updateImageFromDrag(index) {
            const image = this.#images[index];
            const start = this.#state.dragStartImage;
            const mouse = this.#dragZoomSVG.relativeMouseXY;
            const dx = mouse.x - this.#state.dragStartMouse.x;
            const dy = mouse.y - this.#state.dragStartMouse.y;

            switch(this.#state.activeImageHandle) {
                  case 'grabbable':
                        image.x = mouse.x - this.#state.dragStartImageOffset.dx;
                        image.y = mouse.y - this.#state.dragStartImageOffset.dy;
                        break;
                  case 'topleft':
                        image.x = start.x + dx;
                        image.y = start.y + dy;
                        image.w = start.w - dx;
                        image.h = start.h - dy;
                        break;
                  case 'top':
                        image.y = start.y + dy;
                        image.h = start.h - dy;
                        break;
                  case 'topright':
                        image.y = start.y + dy;
                        image.w = start.w + dx;
                        image.h = start.h - dy;
                        break;
                  case 'right':
                        image.w = start.w + dx;
                        break;
                  case 'bottomright':
                        image.w = start.w + dx;
                        image.h = start.h + dy;
                        break;
                  case 'bottom':
                        image.h = start.h + dy;
                        break;
                  case 'bottomleft':
                        image.x = start.x + dx;
                        image.w = start.w - dx;
                        image.h = start.h + dy;
                        break;
                  case 'left':
                        image.x = start.x + dx;
                        image.w = start.w - dx;
                        break;
                  default:
                        image.x = start.x + dx;
                        image.y = start.y + dy;
                        break;
            }
            image.w = Math.max(image.w, 1);
            image.h = Math.max(image.h, 1);
      }

      #selectRect(index) {
            this.#state.activeRectIndex = index;
            this.#state.activeImageIndex = null;
      }

      #clearSelections() {
            this.#state.activeRectIndex = null;
            this.#state.activeRectHandle = null;
            this.#state.activeImageIndex = null;
            this.#state.activeImageHandle = null;
      }

      #getHandlePosition(rect, handleType) {
            switch(handleType) {
                  case 'topleft': return {x: rect.x, y: rect.y};
                  case 'top': return {x: rect.x + rect.w / 2, y: rect.y};
                  case 'topright': return {x: rect.x + rect.w, y: rect.y};
                  case 'right': return {x: rect.x + rect.w, y: rect.y + rect.h / 2};
                  case 'bottomright': return {x: rect.x + rect.w, y: rect.y + rect.h};
                  case 'bottom': return {x: rect.x + rect.w / 2, y: rect.y + rect.h};
                  case 'bottomleft': return {x: rect.x, y: rect.y + rect.h};
                  case 'left': return {x: rect.x, y: rect.y + rect.h / 2};
                  default: return {x: rect.x + rect.w / 2, y: rect.y + rect.h / 2};
            }
      }

      #getImageHandlePosition(img, handleType) {
            return this.#getHandlePosition({x: img.x, y: img.y, w: img.w, h: img.h}, handleType);
      }

      updateRectsFromFields() {
            this.#ensureRowCache();
            for(let n = 0; n < this.rects.length; n++) {
                  const cache = this.#rowFieldCache[n];
                  if(!cache) continue;
                  this.rects[n].description = cache.description.value;
                  const parsedW = parseFloat(cache.width.value);
                  const parsedH = parseFloat(cache.height.value);
                  const parsedQty = parseFloat(cache.quantity.value);
                  this.rects[n].w = isNaN(parsedW) ? this.rects[n].w : parsedW;
                  this.rects[n].h = isNaN(parsedH) ? this.rects[n].h : parsedH;
                  this.rects[n].qty = isNaN(parsedQty) ? this.rects[n].qty : parsedQty;
                  this.rects[n].appTape = cache.tape.value;
                  this.rects[n].vinyl = cache.vinyl.value;
                  this.rects[n].laminate = cache.laminate.value;
                  this.rects[n].isPanel = !!cache.panel?.checked;
            }
            this.#syncCards();
            this.refresh();
      }

      updateFromTemplateFields() {
            this.#ensureRowCache();
            for(let n = 0; n < this.rects.length; n++) {
                  const cache = this.#rowFieldCache[n];
                  if(!cache) continue;
                  cache.description.value = this.rects[n].description;
                  cache.quantity.value = this.rects[n].qty;
                  cache.width.value = this.rects[n].w;
                  cache.height.value = this.rects[n].h;
                  cache.tape.value = this.rects[n].appTape;
                  cache.vinyl.value = this.rects[n].vinyl;
                  cache.laminate.value = this.rects[n].laminate;
            }
      }

      deleteRect(rowNumber) {
            this.rects.splice(rowNumber, 1);
            this.#buildRowCache();
            this.refresh();
      }

      #deleteRectAndRow(rowNumber) {
            if(rowNumber === false || rowNumber === null || rowNumber === undefined) return;
            this.rects.splice(rowNumber, 1);
            const rows = VehicleMenu_Template.rows;
            if(rows[rowNumber]) rows[rowNumber].remove();
            this.#state.activeRectIndex = null;
            this.#state.activeRectHandle = null;
            this.#buildRowCache();
            this.#syncCards();
            this.refresh();
      }

      async addSkewableImages(xOffset, yOffset, srcArray, c1, c2, c3, c4) {
            for(let y = 0; y < srcArray.length; y++) {
                  const image = new Image();
                  image.src = srcArray[y];
                  await new Promise((resolve, reject) => {
                        image.onload = resolve;
                        image.onerror = reject;
                  });

                  const isSVG = srcArray[y].includes('image/svg+xml') || srcArray[y].includes('.svg');
                  const widthMM = pixelToMM(image.width);
                  const heightMM = pixelToMM(image.height);
                  const width = isSVG ? widthMM : image.width;
                  const height = isSVG ? heightMM : image.height;

                  const center = this.#getCenterPosReal();
                  const defaultX = (xOffset ?? center.x - width / 2);
                  const defaultY = (yOffset ?? center.y - height / 2);

                  this.#images.push({
                        image,
                        src: srcArray[y],
                        width,
                        height,
                        x: c1?.x ?? defaultX,
                        y: c1?.y ?? defaultY,
                        w: c2?.x ? (c2.x - (c1?.x ?? defaultX)) : width,
                        h: c4?.y ? (c4.y - (c1?.y ?? defaultY)) : height,
                        naturalW: width,
                        naturalH: height
                  });
            }
      }

      #getCenterPosReal() {
            const boundingRect = this.#dragZoomSVG.container.getBoundingClientRect();
            const width = boundingRect.right - boundingRect.left;
            const height = boundingRect.bottom - boundingRect.top;
            const transform = this.#dragZoomSVG.panZoomInstance ? this.#dragZoomSVG.panZoomInstance.getTransform() : {x: 0, y: 0, scale: this.#dragZoomSVG.scale || 1};
            const scale = transform.scale || this.#dragZoomSVG.scale || 1;
            return {
                  x: (width / 2 - transform.x) / scale,
                  y: (height / 2 - transform.y) / scale
            };
      }

      #ensureRectDefaults(item) {
            const toFiniteNumber = (value, fallback) => {
                  const parsed = Number(value);
                  return Number.isFinite(parsed) ? parsed : fallback;
            };
            const before = {x: item?.x, y: item?.y, w: item?.w, h: item?.h, qty: item?.qty, description: item?.description, colour: item?.colour};
            item.x = toFiniteNumber(item.x, 0);
            item.y = toFiniteNumber(item.y, 0);
            item.w = toFiniteNumber(item.w, 100);
            item.h = toFiniteNumber(item.h, 100);
            item.qty = toFiniteNumber(item.qty, 1);
            item.description = item.description || "";
            item.colour = item.colour || COLOUR.Blue;
            this.#debugLog("ensureRectDefaults", {before, after: item});
      }

      #getProductionState() {
            return VehicleMenu_Production?.getSerializedState?.() || {
                  required: !!VehicleMenu_Production?.required,
                  qty: VehicleMenu_Production?.qty ?? 1,
                  productionTotalEach: VehicleMenu_Production?.productionTotalEach ?? "Each",
                  productionTimeMins: VehicleMenu_Production?.productionTimeMins ?? 0
            };
      }

      #applyProductionState(state = {}) {
            if(!VehicleMenu_Production || !state || typeof state !== "object") return;
            if(typeof VehicleMenu_Production.applySerializedState === "function") {
                  VehicleMenu_Production.applySerializedState(state);
                  this.#debugLog("applyProductionState", state);
                  return;
            }
            if(state.required !== undefined) VehicleMenu_Production.required = !!state.required;
            if(state.qty !== undefined) VehicleMenu_Production.qty = state.qty;
            if(state.productionTotalEach !== undefined) VehicleMenu_Production.productionTotalEach = state.productionTotalEach;
            if(state.productionTimeMins !== undefined) VehicleMenu_Production.productionTime = state.productionTimeMins;
            this.#debugLog("applyProductionState", state);
      }

      #getArtworkState() {
            return {
                  required: !!VehicleMenu_Artwork?.required,
                  artworkTimeMins: VehicleMenu_Artwork?.artworkTimeMins ?? 0,
                  artworkCreateInNewItem: !!VehicleMenu_Artwork?.artworkCreateInNewItem
            };
      }

      #getSerializedBackgroundSvgMarkup() {
            const source = this.#dragZoomSVG?.unscaledSVGString;
            if(!source || typeof source !== "string") return source;
            try {
                  const parser = new DOMParser();
                  const parsedDoc = parser.parseFromString(source, "image/svg+xml");
                  const parsedSvg = parsedDoc.querySelector("svg");
                  const mainGroup = parsedSvg?.querySelector("#mainGcreatedByT");
                  if(!parsedSvg || !mainGroup) return source;

                  const removableLayerIds = [
                        "vehicle-images-layer",
                        "vehicle-rect-layer",
                        "vehicle-measure-layer",
                        "vehicle-label-layer",
                        "vehicle-handle-layer"
                  ];
                  removableLayerIds.forEach((layerId) => {
                        const layer = mainGroup.querySelector(`#${layerId}`);
                        if(layer) layer.remove();
                  });

                  return parsedSvg.outerHTML;
            } catch(error) {
                  this.#debugLog("getSerializedBackgroundSvgMarkup:error", {message: error?.message || error});
                  return source;
            }
      }

      #applyArtworkState(state = {}) {
            if(!VehicleMenu_Artwork || !state || typeof state !== "object") return;
            if(state.required !== undefined) VehicleMenu_Artwork.required = !!state.required;
            if(state.artworkTimeMins !== undefined) VehicleMenu_Artwork.artworkTime = state.artworkTimeMins;
            if(state.artworkCreateInNewItem !== undefined) VehicleMenu_Artwork.artworkCreateInNewItem = !!state.artworkCreateInNewItem;
            this.#debugLog("applyArtworkState", state);
      }

      #buildRowCache() {
            this.#rowFieldCache = [];
            VehicleMenu_Template.rows.forEach((row) => {
                  this.#rowFieldCache.push({
                        description: row.querySelector('#description'),
                        quantity: row.querySelector('#quantity'),
                        width: row.querySelector('#width'),
                        height: row.querySelector('#height'),
                        tape: row.querySelector('#tape'),
                        vinyl: row.querySelector('#vinyl'),
                        laminate: row.querySelector('#laminate'),
                        panel: row.querySelector('#panel')
                  });
            });
      }

      #ensureRowCache() {
            if(VehicleMenu_Template.rows.length !== this.#rowFieldCache.length) this.#buildRowCache();
      }

      #setRowTape(index, value) {
            this.#ensureRowCache();
            const cache = this.#rowFieldCache[index];
            if(cache?.tape) dropdownSetSelectedText(cache.tape, value, false, true);
      }

      #syncRowFromRect(index) {
            this.#ensureRowCache();
            const cache = this.#rowFieldCache[index];
            if(!cache) return;
            cache.description.value = this.rects[index].description;
            cache.quantity.value = this.rects[index].qty;
            cache.width.value = roundNumber(this.rects[index].w, 1);
            cache.height.value = roundNumber(this.rects[index].h, 1);
            cache.tape.value = this.rects[index].appTape;
            cache.vinyl.value = this.rects[index].vinyl;
            cache.laminate.value = this.rects[index].laminate;
            this.#syncCards();
      }

      #handleContextMenu(event) {
            event.preventDefault();
            this.#dragZoomSVG.updateMouseXY(event);
            const pos = this.#dragZoomSVG.relativeMouseXY;

            const rectIndex = this.#getRectAtPosition(pos.x, pos.y);
            const imageIndex = this.#getSkewRectAtPosition(pos.x, pos.y);

            if(rectIndex !== false) this.#openRectOptions(event, rectIndex);
            else if(imageIndex !== false) this.#openImageOptions(event, imageIndex, pos);
            else this.#openBackgroundOptions(event);
      }

      #openRectOptions(event, rectIndex) {
            const rect = this.rects[rectIndex], changed = () => {this.refresh(); this.updateFromTemplateFields(); this.#syncCards();};
            const {addField, addHeading, addButton, close} = this.#openOptions(event, "Graphic");
            addField("Name", rect.description, (value) => {rect.description = value; changed();}, {type: "text"});
            addField("Quantity", rect.qty, (value) => {rect.qty = value; changed();}, {unit: ""});
            const width = addField("Width", rect.w, (value) => {rect.w = value; changed();}, {isHalf: true}), height = addField("Height", rect.h, (value) => {rect.h = value; changed();}, {isHalf: true});
            addHeading("Work out a scale");
            const targetWidth = addField("Width should be", rect.w, null, {isHalf: true}), targetHeight = addField("Height should be", rect.h, null, {isHalf: true});
            addButton("Save scale", () => {
                  this.#copiedRectScale = {w: (parseFloat(targetWidth.value) || rect.w) / rect.w, h: (parseFloat(targetHeight.value) || rect.h) / rect.h};
                  vehicleToast(`Saved scale W:${this.#copiedRectScale.w.toFixed(3)} H:${this.#copiedRectScale.h.toFixed(3)}`, "success");
            }, {isHalf: true});
            addButton("Apply saved scale", () => {
                  if(!this.#copiedRectScale) return vehicleToast('No saved scale found', "error");
                  rect.w = rect.w * this.#copiedRectScale.w;
                  rect.h = rect.h * this.#copiedRectScale.h;
                  width.value = roundNumber(rect.w, 1);
                  height.value = roundNumber(rect.h, 1);
                  changed();
                  vehicleToast('Applied saved scale', "success");
            }, {isHalf: true});
            addButton("Delete graphic", () => {
                  this.#deleteRectAndRow(rectIndex);
                  close();
            }, {isDanger: true});
      }

      #openImageOptions(event, imageIndex, pos) {
            const img = this.#images[imageIndex];
            const {addField, addButton, close} = this.#openOptions(event, "Image");
            const width = addField("Width", img.w, (value) => {img.w = value; this.refresh();}, {isHalf: true}), height = addField("Height", img.h, (value) => {img.h = value; this.refresh();}, {isHalf: true});
            const showSize = () => {
                  width.value = roundNumber(img.w, 1);
                  height.value = roundNumber(img.h, 1);
            };
            addButton("Copy", () => {this.#copySkewableRect(imageIndex); vehicleToast('Image copied', "success");}, {isHalf: true});
            addButton("Paste", () => {this.#pasteSkewableRect(pos.x, pos.y); this.refresh(); vehicleToast('Image pasted', "success");}, {isHalf: true});
            addButton("Copy scale", () => {
                  this.#copiedImageScale = {w: img.w, h: img.h};
                  this.#copiedRectScale = {w: img.w / img.naturalW, h: img.h / img.naturalH};
                  vehicleToast('Image scale copied', "success");
            }, {isHalf: true});
            addButton("Apply copied scale", () => {
                  if(this.#copiedRectScale) {
                        img.w = img.w * this.#copiedRectScale.w;
                        img.h = img.h * this.#copiedRectScale.h;
                        vehicleToast('Saved scale applied', "success");
                  } else if(this.#copiedImageScale) {
                        img.w = this.#copiedImageScale.w;
                        img.h = this.#copiedImageScale.h;
                        vehicleToast('Copied image scale applied', "success");
                  } else return vehicleToast('No saved scale found', "error");
                  showSize();
                  this.refresh();
            }, {isHalf: true});
            addButton("Reset size", () => {this.#resetSkewableRect(imageIndex); showSize(); vehicleToast('Image reset', "info");});
            addButton("Delete image", () => {
                  this.#deleteSkewableRect(imageIndex);
                  close();
                  vehicleToast('Image deleted', "info");
            }, {isDanger: true});
      }

      #openBackgroundOptions(event) {
            const {addField, addButton} = this.#openOptions(event, "Vehicle picture");
            const width = addField("Width scale", 1, null, {unit: "x", isHalf: true}), height = addField("Height scale", 1, null, {unit: "x", isHalf: true});
            addButton("Apply scale", () => this.#applyBackgroundScale(parseFloat(width.value) || 1, parseFloat(height.value) || 1), {isHalf: true});
            addButton("Apply copied scale", () => {
                  if(this.#copiedRectScale) this.#applyBackgroundScale(this.#copiedRectScale.w, this.#copiedRectScale.h);
                  else vehicleToast('No copied scale found', 'error');
            }, {isHalf: true});
      }

      /** The small window a right-click on the drawing opens beside the mouse. It closes on a click outside it, or Escape */
      #openOptions(event, title) {
            if(!customContextMenuContainer) initCustomContextMenu();
            const box = customContextMenuContainer, panel = document.createElement("div");
            setFieldHidden(false, box);
            removeAllChildrenFromParent(box);
            box.classList.add("tsDarkModal", "vm-options");
            panel.className = "vm-optionsbody";
            panel.innerHTML = '<div class="vm-optionshead"><h2></h2><button type="button" class="cd-button cd-iconbtn cd-close" title="Close" aria-label="Close">\u00d7</button></div>';
            panel.querySelector("h2").textContent = title;
            box.append(panel);

            const outsideHandler = (e) => {if(!box.contains(e.target)) close();};
            const close = () => {
                  document.removeEventListener("mousedown", outsideHandler, true);
                  if(customContextMenuContainer === box) closeCustomContextMenu();
            };
            document.addEventListener("mousedown", outsideHandler, true);
            panel.querySelector(".cd-close").addEventListener("click", close);
            //Corebridge listens for Enter on the whole page: it goes to the next step
            ["keydown", "keypress", "keyup"].forEach(type => panel.addEventListener(type, (e) => {
                  if(e.key !== "Enter" && e.key !== "Escape") return;
                  e.stopPropagation();
                  if(e.key === "Escape") close();
                  else if(!e.target.closest("button")) e.preventDefault();
            }));

            const head = panel.querySelector(".vm-optionshead");
            head.addEventListener("pointerdown", (e) => {
                  if(e.target.closest("button")) return;
                  const start = {x: e.clientX - box.offsetLeft, y: e.clientY - box.offsetTop};
                  const move = (ev) => {
                        box.style.left = (ev.clientX - start.x) + "px";
                        box.style.top = (ev.clientY - start.y) + "px";
                  };
                  head.setPointerCapture(e.pointerId);
                  head.addEventListener("pointermove", move);
                  head.addEventListener("lostpointercapture", () => head.removeEventListener("pointermove", move), {once: true});
            });

            const add = (element, isHalf) => {
                  if(!isHalf) element.classList.add("cd-span2");
                  panel.append(element);
                  //all of it on the screen
                  const {offsetWidth, offsetHeight} = box, left = Math.min(event.clientX, window.innerWidth - offsetWidth - 10), top = Math.min(event.clientY, window.innerHeight - offsetHeight - 10);
                  box.style.left = Math.max(10, left) + window.scrollX + "px";
                  box.style.top = Math.max(10, top) + window.scrollY + "px";
                  return element;
            };
            return {
                  close,
                  addHeading: (text) => {
                        const heading = document.createElement("h3");
                        heading.textContent = text;
                        add(heading);
                  },
                  /** onInput gets a number, only while there's one that isn't negative (or any text) */
                  addField: (label, value, onInput, {type = "number", unit = "mm", isHalf = false} = {}) => {
                        const field = document.createElement("label"), input = document.createElement("input"), isNumber = type === "number";
                        field.className = "cd-field";
                        field.innerHTML = '<span class="cd-label"></span><span class="cd-num"><span></span></span>';
                        field.querySelector(".cd-label").textContent = label;
                        field.querySelector(".cd-num > span").textContent = isNumber ? unit : "";
                        input.type = type;
                        if(isNumber) Object.assign(input, {step: "any", min: "0"});
                        input.value = isNumber ? roundNumber(value, 1) : value;
                        if(onInput) input.addEventListener("input", () => {
                              const typed = isNumber ? parseFloat(input.value) : input.value;
                              if(!isNumber || typed >= 0) onInput(typed);
                        });
                        field.querySelector(".cd-num").prepend(input);
                        add(field, isHalf);
                        return input;
                  },
                  addButton: (text, onClick, {isHalf = false, isDanger = false} = {}) => {
                        const button = VehicleMenu.#makeButton("cd-button" + (isDanger ? " vm-danger" : ""), "", onClick);
                        button.textContent = text;
                        add(button, isHalf);
                  }
            };
      }

      resetView() {
            const instance = this.#dragZoomSVG.panZoomInstance;
            if(instance) {
                  instance.moveTo(0, 0);
                  instance.zoomAbs(0, 0, 0.3);
            }
            this.#dragZoomSVG.onZoom();
            this.refresh();
      }

      #getRectAtPosition(xPos, yPos) {
            for(let s = 0; s < this.rects.length; s++) {
                  if(xPos >= this.rects[s].x && xPos <= this.rects[s].x + this.rects[s].w && yPos >= this.rects[s].y && yPos <= this.rects[s].y + this.rects[s].h) return s;
            }
            return false;
      }

      #getSkewRectAtPosition(xPos, yPos) {
            for(let s = 0; s < this.#images.length; s++) {
                  const img = this.#images[s];
                  if(xPos >= img.x && xPos <= img.x + img.w && yPos >= img.y && yPos <= img.y + img.h) return s;
            }
            return false;
      }

      #handleKeyDown(event) {
            if(event.key !== "Delete" && event.key !== "Backspace") return;

            const targetTag = (event.target && event.target.tagName) ? event.target.tagName.toLowerCase() : "";
            if(["input", "textarea", "select"].includes(targetTag) || event.target?.isContentEditable) return;

            if(this.#state.activeRectIndex !== null && this.#state.activeRectIndex !== undefined) {
                  event.preventDefault();
                  this.#deleteRectAndRow(this.#state.activeRectIndex);
            }
      }

      #setQtyRect(shapeIndex) {
            const modal = new ModalSingleInput("Enter New Quantity", () => {
                  this.rects[shapeIndex].qty = parseFloat(modal.value);
                  this.refresh();
            });
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
            $(modal.valField[1]).val(this.rects[shapeIndex].qty).change();
      }

      #setSizeRect(shapeIndex) {
            const modal = new ModalWidthHeight("Change Size", 100, () => {
                  this.rects[shapeIndex].w = parseFloat(modal.width);
                  this.rects[shapeIndex].h = parseFloat(modal.height);
                  this.refresh();
            });
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
            $(modal.widthField[1]).val(this.rects[shapeIndex].w).change();
            $(modal.heightField[1]).val(this.rects[shapeIndex].h).change();
      }

      #setDescriptionRect(shapeIndex) {
            const modal = new ModalSingleInputText("Enter Description", () => {
                  this.rects[shapeIndex].description = modal.value;
                  this.refresh();
            });
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
            $(modal.valField[1]).val(this.rects[shapeIndex].description).change();
      }

      #setIsRTARect(shapeIndex) {
            const modal = new ModalSingleInputCheckbox("Set Is RTA", () => {
                  modal.value === true ? this.rects[shapeIndex].appTape = AppTapeLookup["Medium Tack"] : this.rects[shapeIndex].appTape = "None";
                  this.refresh();
            });
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
            $(modal.valField[1]).prop("checked", this.rects[shapeIndex].appTape === "None" ? false : true).change();
      }

      #getScaleRect(shapeIndex) {
            const rectWidth = this.rects[shapeIndex].w;
            const rectHeight = this.rects[shapeIndex].h;
            const modal = new ModalWidthHeightWithCalcResult("Reverse Engineer Scale", "Width should be", "Height should be", "New Width Scale", "New Height Scale", function() {
                  $(modal.calcWidthField[1]).val(modal.width / rectWidth).change();
            }, function() {
                  $(modal.calcHeightField[1]).val(modal.height / rectHeight).change();
            }, null);
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
      }

      #deleteSkewableRect(shapeIndex) {
            if(shapeIndex !== null && shapeIndex !== false) {
                  this.#images.splice(shapeIndex, 1);
                  this.refresh();
            } else {
                  alert("cant delete SkewableRects");
            }
      }

      #scaleSkewableRect(shapeIndex) {
            const modal = new ModalWidthHeight("Apply Scale", 1, () => {
                  const scaleW = (modal.width || modal.width !== 0) ? modal.width - 1 : 0;
                  const scaleH = (modal.height || modal.height !== 0) ? modal.height - 1 : 0;
                  const img = this.#images[shapeIndex];
                  const centerCoord = {x: img.x + img.w / 2, y: img.y + img.h / 2};
                  img.x = centerCoord.x + (img.x - centerCoord.x) * (1 + scaleW);
                  img.y = centerCoord.y + (img.y - centerCoord.y) * (1 + scaleH);
                  img.w = img.w * (1 + scaleW);
                  img.h = img.h * (1 + scaleH);
                  this.refresh();
            });
            modal.removeOnHide = true;
            modal.setContainerSize(300, 300);
      }

      #copySkewableRect(shapeIndex) {
            const image = this.#images[shapeIndex];
            this.#copiedImage = {
                  src: image.src,
                  x: image.x,
                  y: image.y,
                  w: image.w,
                  h: image.h
            };
      }

      async #pasteSkewableRect(xPos, yPos) {
            if(this.#copiedImage != null) {
                  await this.addSkewableImages(xPos, yPos, [this.#copiedImage.src]);
                  const newImage = this.#images[this.#images.length - 1];
                  newImage.x = this.#copiedImage.x;
                  newImage.y = this.#copiedImage.y;
                  newImage.w = this.#copiedImage.w;
                  newImage.h = this.#copiedImage.h;
                  this.refresh();
            }
      }

      #resetSkewableRect(shapeIndex) {
            const image = this.#images[shapeIndex];
            const isSVG = image.src.includes('image/svg+xml') || image.src.includes('.svg');
            const widthMM = pixelToMM(image.image.width);
            const heightMM = pixelToMM(image.image.height);
            const width = isSVG ? widthMM : image.image.width;
            const height = isSVG ? heightMM : image.image.height;

            image.w = width;
            image.h = height;
            this.refresh();
      }

      async #saveSkewableImageToFile(shapeIndex) {
            const content = JSON.stringify([
                  {x: this.#images[shapeIndex].x, y: this.#images[shapeIndex].y, w: this.#images[shapeIndex].w, h: this.#images[shapeIndex].h},
                  this.#images[shapeIndex].src
            ]);
            await downloadFileContent_Text_SingleFile(content);
      }

      async #openSkewableImageFromFile(event, xPos, yPos) {
            const content = await getFileContent_Text_SingleFile(event);
            const parsedContent = JSON.parse(content);
            const rect = parsedContent[0];
            await this.addSkewableImages(rect.x, rect.y, [parsedContent[1]]);
            this.refresh();
      }
}

class VehicleTemplate extends SubMenu {
      UNIQUEID = "VEHICLE_TEMPLATE-" + generateUniqueID();
      uniqueKeys = ["panel", "vinyl", "laminate"];
      appTapeIsSumOfAll = true;

      constructor(parentObject, ctx, updateFunction, fieldChangeUpdateFunction, fieldDeleteFunction) {
            super(parentObject, ctx, updateFunction, "Vehicle Template");

            this.createGUI(parentObject, updateFunction, fieldChangeUpdateFunction, fieldDeleteFunction);
      }

      blankTemplates = blankVehicleTemplates;
      predefinedTemplates = predefinedVehicleTemplates;

      createGUI(parentObject, updateFunction, fieldChangeFunction, fieldDeleteFunction) {
            this.fieldChangeFunction = fieldChangeFunction;
            this.fieldDeleteFunction = fieldDeleteFunction;

            var tempThis = this;
            this.l_wordingSpecific = createCheckbox_Infield("Use Vinyl Specifics in wording", false, "width:300px;float:left;", () => {tempThis.useSpecificsInWording = tempThis.l_wordingSpecific[1].checked;}, this.contentContainer);

            createHeading_Numbered(1, "Choose Template", "width:97%", this.contentContainer);

            this.l_standardCustom = createDropdown_Infield("Standard or Custom", 0, "width:25%", [createDropdownOption("Standard", "Standard"), createDropdownOption("Custom", "Custom")], this.changeStandardCustom, this.contentContainer);
            var dropdownItems_types = [];
            for(var l = 0; l < this.predefinedTemplates.length; l++) {
                  dropdownItems_types.push(createDropdownOption(this.predefinedTemplates[l][0], this.predefinedTemplates[l][0]));
            }
            this.l_vehicleTypes = createDropdown_Infield("Vehicle Type", 0, "width:25%", dropdownItems_types, this.changeVehicleTypes, this.contentContainer);

            this.l_predefinedTemplate = createDropdown_Infield("Predefined Templates", 0, "width:25%", this.predefinedTemplateNames, this.callback, this.contentContainer);

            var dropdownItems = [];
            for(var t = 0; t < this.blankTemplates.length; t++) {
                  dropdownItems.push(createDropdownOption(this.blankTemplates[t][0], this.blankTemplates[t][0]));
            }

            this.l_customTemplate = createDropdown_Infield("Custom Template", 0, "margin-left:50px;margin-right:70%", dropdownItems, this.callback, this.contentContainer);
            setFieldDisabled(true, this.l_customTemplate[1], this.l_customTemplate[0]);
            setFieldHidden(true, this.l_customTemplate[1], this.l_customTemplate[0]);

            createHeading_Numbered(2, "Rows", "width:97%", this.contentContainer);

            this.l_itemsContainer = document.createElement("div");
            this.l_itemsContainer.className = "vm-rows";
            this.contentContainer.appendChild(this.l_itemsContainer);
      }

      get rows() {return [...this.l_itemsContainer.children];}

      changeVehicleTypes = () => {
            $(this.l_predefinedTemplate[1]).empty();
            var newTemplates = this.predefinedTemplateNames;
            if(newTemplates != []) {
                  for(var x = 0; x < newTemplates.length; x++) {
                        this.l_predefinedTemplate[1].add(newTemplates[x]);
                  }
            }
            this.callback();
      };

      changeStandardCustom = () => {
            if(this.l_standardCustom[1].value == "Standard") {
                  setFieldDisabled(true, this.l_customTemplate[1], this.l_customTemplate[0]);
                  setFieldHidden(true, this.l_customTemplate[1], this.l_customTemplate[0]);
                  setFieldDisabled(false, this.l_vehicleTypes[1], this.l_vehicleTypes[0]);
                  setFieldHidden(false, this.l_vehicleTypes[1], this.l_vehicleTypes[0]);
                  setFieldDisabled(false, this.l_predefinedTemplate[1], this.l_predefinedTemplate[0]);
                  setFieldHidden(false, this.l_predefinedTemplate[1], this.l_predefinedTemplate[0]);
                  this.changeVehicleTypes();
            } else {
                  setFieldDisabled(false, this.l_customTemplate[1], this.l_customTemplate[0]);
                  setFieldHidden(false, this.l_customTemplate[1], this.l_customTemplate[0]);
                  setFieldDisabled(true, this.l_vehicleTypes[1], this.l_vehicleTypes[0]);
                  setFieldHidden(true, this.l_vehicleTypes[1], this.l_vehicleTypes[0]);
                  setFieldDisabled(true, this.l_predefinedTemplate[1], this.l_predefinedTemplate[0]);
                  setFieldHidden(true, this.l_predefinedTemplate[1], this.l_predefinedTemplate[0]);
            }
            this.callback();
      };

      get predefinedTemplateNames() {
            var items = [];
            var vehicleTypesIndex = this.l_vehicleTypes[1].selectedIndex;
            var numberPredefinedTemplates = this.predefinedTemplates[vehicleTypesIndex].length - 4;
            for(var a = 4; a < numberPredefinedTemplates + 4; a++) {
                  items.push(createDropdownOption(this.predefinedTemplates[vehicleTypesIndex][a].name, this.predefinedTemplates[vehicleTypesIndex][a].name));
            }
            return items;
      }

      get customTemplate() {
            return this.l_customTemplate;
      }

      get isStandardTemplate() {
            return this.l_standardCustom[1].value == "Standard";
      }

      get customTemplateChosen() {
            return this.customTemplate[1].value;
      }

      get templateData() {
            if(this.isStandardTemplate) {
                  var index = this.l_vehicleTypes[1].selectedIndex;
                  return this.predefinedTemplates[index];
            } else {
                  var index2 = this.customTemplate[1].selectedIndex;
                  return this.blankTemplates[index2];
            }
      }

      get selectedTemplateData() {
            if(this.isStandardTemplate) {
                  var vehicleTypeIndex = this.l_vehicleTypes[1].selectedIndex;
                  var chosenTemplateIndex = this.l_predefinedTemplate[1].selectedIndex;
                  return JSON.parse(JSON.stringify(this.predefinedTemplates[vehicleTypeIndex][chosenTemplateIndex + 4]));
            } else {
                  return false;
            }
      }

      addRow = (item) => {
            var rowContainer = document.createElement('div');
            rowContainer.id = "rowContainer";
            rowContainer.className = "vm-row";
            if(item) rowContainer.style.setProperty("--vm-colour", item.colour);
            const sizeRow = document.createElement("div"), materialRow = document.createElement("div");
            sizeRow.className = "lb-row vm-sizes";
            materialRow.className = "lb-row vm-materials";
            rowContainer.append(sizeRow, materialRow);

            //const descriptionOptions = ["fender", "bonnet", "back", "tub", "roof", "front door left", "front door right", "rear door left", "rear door right", "tailgate", "front bumper", "rear bumper", "front quarter left", "front quarter right", "rear quarter left", "rear quarter right", "side skirt left", "side skirt right"];
            var description = createInput_Infield("Name", null, null, () => {this.fieldChangeFunction();}, sizeRow, false);
            description[1].id = "description";


            var quantity = createInput_Infield("Qty", 1, null, () => {this.fieldChangeFunction();}, sizeRow, false, 1);
            quantity[1].id = "quantity";
            quantity[1].setAttribute("min", "0");
            var width = createInput_Infield("Width", 0, null, () => {this.fieldChangeFunction();}, sizeRow, false, 50, {postfix: "mm"});
            width[1].id = "width";
            width[1].setAttribute("min", "0");
            var height = createInput_Infield("Height", 0, null, () => {this.fieldChangeFunction();}, sizeRow, false, 50, {postfix: "mm"});
            height[1].id = "height";
            height[1].setAttribute("min", "0");

            const combos = document.createElement("div");
            combos.className = "vm-combos";
            const addCombo = (text, label, vinylName, laminateName) => {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "ld-smallbtn";
                  button.textContent = text;
                  button.title = label;
                  button.addEventListener("click", () => {
                        dropdownInfieldIconsSearchSetSelected(vinyl, vinylName, false, true);
                        dropdownInfieldIconsSearchSetSelected(laminate, laminateName, false, true);
                  });
                  combos.append(button);
            };
            addCombo("3M", "3M vinyl and laminate", VinylLookup["3M Vehicle"], LaminateLookup["3m Gloss (Standard)"]);
            addCombo("Poly", "Polymeric vinyl and laminate", VinylLookup["Air Release"], LaminateLookup["Gloss"]);

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "mc-iconbtn";
            deleteBtn.title = "Remove";
            deleteBtn.setAttribute("aria-label", "Remove this graphic");
            deleteBtn.innerHTML = MenuCard.iconHtml("cross");
            deleteBtn.addEventListener("click", () => this.deleteRow(this.rows.indexOf(rowContainer)));
            sizeRow.append(deleteBtn);

            var vinylParts = getPredefinedParts("Vinyl - ");
            var vinylDropdownElements = [];
            vinylDropdownElements.push(["None", "white"]);
            vinylParts.forEach((element) => {
                  let weightField = element.Weight;
                  if(weightField == "") vinylDropdownElements.push([element.Name, "white"]);
                  else {
                        let isStocked = false;
                        if(element.Weight.includes("Stocked:true")) isStocked = true;

                        if(isStocked) vinylDropdownElements.push([element.Name, "blue"]);
                  }
            });

            var vinyl = createDropdown_Infield_Icons_Search("Vinyl", 0, null, 10, true, vinylDropdownElements, () => {this.fieldChangeFunction();}, materialRow);
            vinyl[1].id = "vinyl";
            vinyl[6]();
            $(vinyl[1]).val(item ? item.vinyl : VinylLookup["Air Release"]).change();
            vinyl[7]();

            var laminateParts = getPredefinedParts("Laminate - ");
            var laminateDropdownElements = [];
            laminateDropdownElements.push(["None", "white"]);
            laminateParts.forEach((element) => {
                  let weightField = element.Weight;
                  if(weightField == "") laminateDropdownElements.push([element.Name, "white"]);
                  else {
                        let isStocked = false;
                        if(element.Weight.includes("Stocked:true")) isStocked = true;

                        if(isStocked) laminateDropdownElements.push([element.Name, "blue"]);
                  }
            });
            var laminate = createDropdown_Infield_Icons_Search("Laminate", 0, null, 10, true, laminateDropdownElements, () => {this.fieldChangeFunction();}, materialRow);
            laminate[1].id = "laminate";
            laminate[6]();
            $(laminate[1]).val(item ? item.laminate : LaminateLookup["Gloss"]).change();
            laminate[7]();

            if(item) {
                  if(item.isPanel == true) {
                        var panel = createCheckbox_Infield("On panel", true, null, () => {this.fieldChangeFunction();}, combos);
                        panel[1].id = "panel";
                  }
            }

            var tapeParts = getPredefinedParts("Tape - ");
            var tapeDropdownElements = [];
            tapeDropdownElements.push(["None", "white"]);
            tapeParts.forEach(element => tapeDropdownElements.push([element.Name, "white"]));
            var tape = createDropdown_Infield_Icons_Search("App tape", 0, null, 0, true, tapeDropdownElements, () => {this.fieldChangeFunction();}, materialRow);
            tape[1].id = "tape";
            tape[6]();
            $(tape[1]).val(item ? item.appTape : AppTapeLookup["Medium Tack"]).change();
            tape[7]();

            materialRow.append(combos);
            this.l_itemsContainer.appendChild(rowContainer);
      };

      deleteRow = (rowN) => {
            const row = this.rows[rowN];
            this.fieldDeleteFunction(rowN);
            row.remove();
      };

      clearRows = () => {
            while(this.l_itemsContainer.childElementCount > 0) {
                  this.l_itemsContainer.removeChild(this.l_itemsContainer.lastChild);
            }
      };

      toggle = () => {
            if(!this.required) {
            } else {

            }
            this.callback();
      };

      Update() { }

      rowObjects = [];
      uniqueGroupsByKeys = [];
      async Create(productNo, partIndex) {
            this.rowObjects = [];
            this.uniqueGroupsByKeys = [];
            if(this.required) {
                  var rows = this.rows;
                  for(let i = 0; i < rows.length; i++) {
                        var includesPanelYN = !!rows[i].querySelector("#panel")?.checked;
                        this.rowObjects.push({
                              description: rows[i].querySelector("#description").value,
                              width: rows[i].querySelector("#width").value,
                              height: rows[i].querySelector("#height").value,
                              quantity: rows[i].querySelector("#quantity").value,
                              vinyl: rows[i].querySelector("#vinyl").value,
                              laminate: rows[i].querySelector("#laminate").value,
                              appTape: rows[i].querySelector("#tape").value,
                              includesPanel: includesPanelYN,
                              panel: (includesPanelYN ? ACMLookup["Standard Primer"] : false)
                        });
                        var uniqueItem = {};
                        for(var key of this.uniqueKeys) {
                              uniqueItem[key] = this.rowObjects[i][key];
                        }

                        if(i == 0) {
                              this.uniqueGroupsByKeys.push(uniqueItem);
                        } else {
                              var isFound = this.uniqueGroupsByKeys.find(element => {
                                    for(var key of this.uniqueKeys) {
                                          if(element[key] !== this.rowObjects[i][key]) return false;
                                    }
                                    return true;
                              });

                              if(!isFound) {
                                    this.uniqueGroupsByKeys.push(uniqueItem);
                              }
                        }
                  }
                  for(let i = 0; i < this.uniqueGroupsByKeys.length; i++) {
                        let descriptionText = "";

                        let area = 0;
                        for(let row = 0; row < this.rowObjects.length; row++) {
                              var lastItem = row == this.rowObjects.length - 1;
                              var isInGroup = true;
                              for(var key of this.uniqueKeys) {
                                    if(this.rowObjects[row][key] !== this.uniqueGroupsByKeys[i][key]) {
                                          isInGroup = false;
                                    }
                              }
                              if(isInGroup) {
                                    descriptionText += "x" + this.rowObjects[row].quantity + " @ " +
                                          roundNumber(this.rowObjects[row].width, 2) + "mmW x " +
                                          roundNumber(this.rowObjects[row].height, 2) + "mmH (" +
                                          this.rowObjects[row].description + ")" + "\n";
                                    area += this.rowObjects[row].quantity * mmToM(this.rowObjects[row].width) * mmToM(this.rowObjects[row].height);
                              }

                              if(lastItem) {
                                    var squareSide = roundNumber(Math.sqrt(m2ToMM2(area)), 2);
                                    for(let value in this.uniqueGroupsByKeys[i]) {
                                          if(this.uniqueGroupsByKeys[i][value] === false || this.uniqueGroupsByKeys[i][value] === 'None') continue;
                                          partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, this.uniqueGroupsByKeys[i][value], 1, squareSide, squareSide, this.uniqueGroupsByKeys[i][value], descriptionText, true);
                                    }

                                    await GroupParts(productNo);

                              }
                        }

                  }
                  if(this.appTapeIsSumOfAll) {
                        let appText = "";
                        let area = 0;
                        for(let row = 0; row < this.rowObjects.length; row++) {
                              if(this.rowObjects[row].appTape != "None") {
                                    appText += "x" + this.rowObjects[row].quantity + " @ " +
                                          roundNumber(this.rowObjects[row].width, 2) + "mmW x " +
                                          roundNumber(this.rowObjects[row].height, 2) + "mmH (" +
                                          this.rowObjects[row].description + ")" + "\n";
                                    area += this.rowObjects[row].quantity * mmToM(this.rowObjects[row].width) * mmToM(this.rowObjects[row].height);
                              }
                        }
                        if(area != 0) {
                              var squareSide = roundNumber(Math.sqrt(m2ToMM2(area)), 2);
                              partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, AppTapeLookup["Medium Tack"], 1, squareSide, squareSide, "App Tape (for all)", appText, no);
                        }
                  }
                  console.log(this.uniqueGroupsByKeys);
            }
            return partIndex;
      }

      set useSpecificsInWording(value) {
            this.l_useSpecificsInWording = value;
      }

      get useSpecificsInWording() {
            return this.l_useSpecificsInWording;
      }

      Description() {
            let str = "";
            str += "High quality Vehicle Graphics" + "<br>" +
                  "Coverage Includes: " +
                  "<ul>";
            for(let row = 0; row < this.rowObjects.length; row++) {
                  str += "<li>" + this.rowObjects[row].description + "</li>";
            }
            str += "</ul>" + "<br>";
            if(this.useSpecificsInWording) {
                  str += "Specific Materials Used: " + "<ul>";
                  for(var i = 0; i < this.uniqueGroupsByKeys.length; i++) {
                        var value = this.uniqueGroupsByKeys[i];
                        str += "<li>" + "Group " + (i + 1) + "</li>";
                        str += "<ul>";
                        $.each(value, function(idx2, val2) {
                              if(val2 != false) {

                                    str += "<li>" + val2 + "</li>";

                              }
                        });
                        str += "</ul>";
                  }
                  str += "</ul>" + "<br>";
            }
            str += "Vehicles must be brought in clean where graphics are applied, or an additional cleaning charge of $95/h+gst will be applied" + "<br>" + "<br>";

            return str;
      }
}
