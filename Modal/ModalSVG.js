class ModalSVG extends ModalJoinHelper {
      #ID = "ModalSVG " + generateUniqueID();
      #dragZoomSVG;
      #borrowedFields = [];
      #measurementOffset_Small = 10;
      #measurementOffset_Large = 20;
      #textOffset = 10;
      #activeTool;

      #textSize = 15;
      #lineWidth = 1;
      #crossScale = 0.2;
      #offsetFromShape = 15;

      /** @info Draw Each Sheet from matrixSizes, per parent */
      #distanceBetweenParentDraws = 1000;

      #gapBetweenX = 0;
      #gapBetweenXField;
      #gapBetweenY = 0;
      #gapBetweenYField;


      #statsContainer;
      #totalPathLength;
      #totalShapeAreas;
      #viewSettingsContainer;
      #showIndividualMeasures;
      #showOverallMeasures;
      #showIndividualAreas;
      #showShapeAreas;
      #showShapeAreaPolygons;
      #controlsContainer;
      #showShapeBoundingRect;
      #totalBoundingRectAreas;
      #svgText;
      #showPoints;
      #f_saveSVG;
      #svgScale = 1;
      #svgScaleField;
      #svgBaseSize;
      #isUpdatingSvgScale = false;
      #isLoadingShapeAreas = false;
      #pendingShapeAreaPolygonRender = false;
      #widthShouldBeField;
      #heightShouldBeField;
      #calculatedScaleText;
      #applyCalculatedScaleButton;
      #calculatedScaleValue = 1;
      #originalBoundsMm;
      #svgWorkspaceContainer;
      #toolColumnContainer;
      #selectionToolButton;
      #deleteToolButton;
      #grabToolButton;
      /** the hold-to-open Add button (circle/rectangle/square/rounded rectangle fan) */
      #addToolButton;
      #addMenu = null;
      #combineButton = null;
      #lastCombine = "merge";
      #draw = null;
      #pasteRef = null;
      #lastPointer = null;
      #lastAddTool = null;
      /** marquee selection: per-shape cache for the drag ({toDrawing, bounds, rings}), the shapes it would select, and the count bubble */
      #selectCache = null;
      #selectPreview = new Set();
      #selectCount = null;
      /** rounded rectangle radius handle: {path, group, guide, handle, label, drag} */
      #roundRect = null;
      #roundRectLabelTimer = 0;
      #grabDelta = null;
      #knifeToolButton;
      #textToolButton;
      #knife = null;
      #sizeSection = null;
      #sizeWidthField = null;
      #sizeHeightField = null;
      #sizeLockField = null;
      #textSection = null;
      #textFields = null;
      #editingText = null;
      #outlinePrompt = null;

      static ADD_TOOLS = [
            {tool: "Circle Tool", label: "Circle", icon: '<circle cx="12" cy="12" r="8"/>'},
            {tool: "Rectangle Tool", label: "Rectangle", icon: '<rect x="3" y="7" width="18" height="10"/>'},
            {tool: "Square Tool", label: "Square", icon: '<rect x="5" y="5" width="14" height="14"/>'},
            {tool: "Rounded Rectangle Tool", label: "Rounded rectangle", icon: '<rect x="3" y="6" width="18" height="12" rx="4.5"/>'},
            {tool: "Freehand Tool", label: "Freehand", icon: '<path d="M4 15 C3 8 9 3 13 6 C16 8 11 12 14 14 C17 16 21 12 20 8" stroke-linecap="round"/><path d="M4 15 C5 19 11 21 15 19" stroke-linecap="round" stroke-dasharray="2 2.5"/>'},
            {tool: "Pen Tool", label: "Point to point", icon: '<path d="M5 18 L8 6 L18 9 L16 18 Z" stroke-dasharray="0"/><circle cx="5" cy="18" r="2" fill="currentColor"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="18" cy="9" r="2" fill="currentColor"/><circle cx="16" cy="18" r="2" fill="currentColor"/>'}
      ];
      //two squares, back (top-left) and front (bottom-right); the result is filled
      static COMBINE_OPS = [
            {key: "merge", label: "Merge", title: "join the selected shapes into one", icon: '<path d="M3 3 H15 V9 H21 V21 H9 V15 H3 Z" fill="currentColor" fill-opacity=".85"/>'},
            {key: "minus", label: "Minus front", title: "cut the front shapes out of the back one", icon: '<path d="M3 3 H15 V9 H9 V15 H3 Z" fill="currentColor" fill-opacity=".85"/><rect x="9" y="9" width="12" height="12" stroke-dasharray="2.5 2" stroke-width="1.5"/>'},
            {key: "exclude", label: "Exclude", title: "remove where the selected shapes overlap", icon: '<path d="M3 3 H15 V15 H3 Z M9 9 H21 V21 H9 Z" fill="currentColor" fill-opacity=".85" fill-rule="evenodd"/>'},
            {key: "intersect", label: "Intersect", title: "keep only where they all overlap", icon: '<rect x="3" y="3" width="12" height="12" stroke-dasharray="2.5 2" stroke-width="1.5"/><rect x="9" y="9" width="12" height="12" stroke-dasharray="2.5 2" stroke-width="1.5"/><rect x="9" y="9" width="6" height="6" fill="currentColor"/>'}
      ];
      static #iconSvg(inner) {return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' + inner + '</svg>';}
      #drawRectangleMouseDownPos;
      #drawRectanglePreview;
      #drawCircleMouseDownPos;
      #drawCirclePreview;
      #grabShapeTarget;
      #grabStartMousePos;
      #grabOriginalPathData;
      #keyDownRef;
      #contextMenuRef;

      get getTotalPathLengths() {return this.#dragZoomSVG.getTotalPathLengths();}
      get currentTool() {return this.#activeTool;}
      get svgFile() {return this.#dragZoomSVG.svgFile;}

      constructor(headerText, incrementAmount, callback, svgText, callerObject, options = {}) {
            const defaultOptions = {
                  convertShapesToPaths: true,
                  splitCompoundPaths: true,
                  scaleStrokeOnScroll: true,
                  scaleFontOnScroll: true,
                  defaultStrokeWidth: 1,
                  defaultFontSize: 12,
                  hideScaleControl: false,
                  hideSelectionTool: false,
                  hideDeleteTool: false
            };
            const mergedOptions = {...defaultOptions, ...options};
            const controlOptions = {
                  hideScaleControl: mergedOptions.hideScaleControl,
                  hideSelectionTool: mergedOptions.hideSelectionTool,
                  hideDeleteTool: mergedOptions.hideDeleteTool
            };
            const dragZoomOptions = {...mergedOptions};
            delete dragZoomOptions.hideScaleControl;
            delete dragZoomOptions.hideSelectionTool;
            delete dragZoomOptions.hideDeleteTool;
            //a click on a shape selects it; only a click on empty drawing deselects (#trackBackgroundClick)
            dragZoomOptions.clickAddsToSelection = true;

            //only the SVG Cut File card's own visualiser saves back; part previews and View Pounce are view only
            const savesToCard = typeof SVGCutfile !== "undefined" && callerObject instanceof SVGCutfile;
            super(headerText, incrementAmount, callback, {
                  path: savesToCard ? "Quick Price / SVG Cut File" : "Quick Price / SVG",
                  context: "SVG viewer",
                  pieceNoun: "shape",
                  note: savesToCard ? "Save Changes writes the scale and drawn shapes back to the SVG Cut File card." : "",
                  applyText: savesToCard ? "Save changes →" : null,
                  onApply: () => this.#saveChanges(callerObject),
                  closeText: savesToCard ? "Cancel" : "Close",
                  hint: savesToCard ? "Scroll to zoom \u00b7 Drag to pan \u00b7 Ctrl+V pastes shapes copied in Illustrator" : undefined
            });
            this.#svgText = svgText;
            this.container.classList.add("cd-lightstage");
            //not a size entry modal: the overall size is in the headline
            this.#widthShouldBeFocusFix();

            //drawing, with the tools floating over its top left corner
            this.#svgWorkspaceContainer = document.createElement("div");
            this.#svgWorkspaceContainer.className = "cd-svgworkspace";
            this.stageElement.appendChild(this.#svgWorkspaceContainer);

            this.#toolColumnContainer = document.createElement("div");
            this.#toolColumnContainer.className = "cd-tools";
            this.#svgWorkspaceContainer.appendChild(this.#toolColumnContainer);

            this.#dragZoomSVG = new DragZoomSVG("100%", "100%", svgText, this.#svgWorkspaceContainer, dragZoomOptions);
            //the rounded rectangle handle keeps its on-screen size at any zoom
            this.#dragZoomSVG.onTransform = () => this.#layoutRoundRectWidget();
            if(savesToCard && !this.#dragZoomSVG.svg.querySelector(".outerPath")) this.#addBlankGuide();
            this.attachViewer(this.#dragZoomSVG);
            //X-ray: every shape drawn as an outline, so shapes hidden behind others show (remembered)
            const setXray = (on) => this.#dragZoomSVG.svg.classList.toggle("tsvg-xray", on);
            const xrayOn = !!GM_getValue("svgViewer_xray", false);
            this.addViewToggle({
                  label: "X-ray",
                  title: "X-ray: show every shape as an outline, including shapes hidden behind others",
                  icon: '<svg class="cd-xrayicon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.5" y="1.5" width="9" height="9" rx="1"/><rect x="5.5" y="5.5" width="9" height="9" rx="1" stroke-dasharray="2 1.5"/></svg>',
                  pressed: xrayOn,
                  onChange: (on) => {
                        setXray(on);
                        GM_setValue("svgViewer_xray", on);
                  }
            });
            setXray(xrayOn);
            this.#dragZoomSVG.onMouseUpdate = this.onMouseUpdate;
            this.#contextMenuRef = (event) => this.handleContextMenu(event);
            this.#keyDownRef = (event) => this.handleKeyDown(event);
            this.#dragZoomSVG.container.addEventListener('contextmenu', this.#contextMenuRef);
            window.addEventListener('keydown', this.#keyDownRef);
            this.#svgBaseSize = this.getSvgBaseSize(svgText);
            //The geometry as opened is the base for the scale control. Saved SVGs used to carry the pre-scale path in data-base-d,
            //so reopening them (e.g. the SVG preview on a created part) rebuilt the paths from it and showed them back at 1x.
            this.resetBasePathDataToCurrentGeometry();
            this.cacheOriginalBounds();
            this.applyOriginalBoundsToSvgElement(this.#dragZoomSVG.svg);

            this.#statsContainer = this.addInspectorSection("Stats");
            this.#statsContainer.classList.add("cd-grid2");
            const statField = (label, value, unit) => {
                  const field = this.createNumberField(label, value ?? "", () => { }, this.#statsContainer, {unit});
                  field[1].type = "text";
                  field[1].readOnly = true;
                  return field;
            };
            this.#totalPathLength = statField("Total path length", roundNumber(this.#dragZoomSVG.totalPathLengths, 1), "mm");
            this.#totalPathLength[0].classList.add("cd-span2");
            this.#totalShapeAreas = statField("Shape areas", null, "m²");
            this.#totalBoundingRectAreas = statField("Bounding rect areas", null, "m²");

            this.#viewSettingsContainer = this.addInspectorSection("Show");
            this.#viewSettingsContainer.classList.add("cd-checks");
            const checkField = (label, checked, onChange) => this.createCheckField(label, checked, onChange, this.#viewSettingsContainer);

            //a drawing with its own sizes on it (the Window menu's) doesn't need the overall one, there or in the headline
            const hasOwnSizes = this.#dragZoomSVG.svg.hasAttribute("data-tsvg-ownsizes");
            this.container.classList.toggle("cd-ownsizes", hasOwnSizes);
            this.#showOverallMeasures = checkField("Overall measures", !hasOwnSizes, () => {
                  if(this.#showOverallMeasures[1].checked) this.showOverallMeasures();
                  else this.hideOverallMeasures();
            });
            if(!hasOwnSizes) this.showOverallMeasures();


            let measureToggle = new Toggle(() => {this.hideElementMeasures();}, () => {this.showElementMeasures();});
            this.#showIndividualMeasures = checkField("Individual measures", false, () => {
                  measureToggle.toggle();
            });

            let areaToggle = new Toggle(() => {this.hidePartAreas();}, () => {this.showPartAreas();});
            this.#showIndividualAreas = checkField("Individual areas", false, () => {
                  areaToggle.toggle();
            });

            let shapeAreaToggle = new Toggle(() => {this.hideShapeAreas();}, () => {this.showShapeAreas();});
            this.#showShapeAreas = checkField("Shape areas", false, () => {
                  shapeAreaToggle.toggle();
            });

            let shapeAreaPolygonToggle = new Toggle(() => {this.hideShapeAreaPolygons();}, () => {this.showShapeAreaPolygons();});
            this.#showShapeAreaPolygons = checkField("Shape area polygons", false, () => {
                  shapeAreaPolygonToggle.toggle();
            });

            let shapeBoundingRectToggle = new Toggle(() => {this.hideShapeBoundingRect();}, () => {this.showShapeBoundingRect();});
            this.#showShapeBoundingRect = checkField("Shape bounding rects", false, () => {
                  shapeBoundingRectToggle.toggle();
            });

            let pointsToggle = new Toggle(() => {this.hideElementPoints();}, () => {this.showElementPoints();});
            this.#showPoints = checkField("Points", false, () => {
                  pointsToggle.toggle();
            });

            if(!controlOptions.hideScaleControl) {
                  this.#controlsContainer = this.addInspectorSection("Scale");
                  this.#controlsContainer.classList.add("cd-grid2");
                  this.#svgScaleField = this.createNumberField("SVG scale", this.#svgScale, () => {
                        this.updateSvgScaleFromField();
                  }, this.#controlsContainer, {unit: "", step: 0.1});
                  this.#svgScaleField[0].classList.add("cd-span2");

                  this.#widthShouldBeField = this.createNumberField("Width should be", "", () => {
                        this.updateCalculatedScaleFields();
                  }, this.#controlsContainer);
                  this.#heightShouldBeField = this.createNumberField("Height should be", "", () => {
                        this.updateCalculatedScaleFields();
                  }, this.#controlsContainer);
                  for(const field of [this.#widthShouldBeField, this.#heightShouldBeField]) field[1].addEventListener("input", () => this.updateCalculatedScaleFields());

                  this.#calculatedScaleText = document.createElement("p");
                  this.#calculatedScaleText.className = "cd-subtle cd-span2";
                  this.#calculatedScaleText.innerText = "Calculated Scale: --";
                  this.#controlsContainer.appendChild(this.#calculatedScaleText);
                  this.#applyCalculatedScaleButton = document.createElement("button");
                  this.#applyCalculatedScaleButton.type = "button";
                  this.#applyCalculatedScaleButton.className = "cd-button cd-span2";
                  this.#applyCalculatedScaleButton.textContent = "Apply calculated scale";
                  this.#applyCalculatedScaleButton.style.display = "none";
                  this.#controlsContainer.appendChild(this.#applyCalculatedScaleButton);
                  this.#applyCalculatedScaleButton.addEventListener("click", () => {
                        if(!Number.isFinite(this.#calculatedScaleValue)) return;
                        if(this.#svgScaleField?.[1]) {
                              this.#isUpdatingSvgScale = true;
                              this.#svgScaleField[1].value = this.#calculatedScaleValue;
                              this.#isUpdatingSvgScale = false;
                              this.updateSvgScaleFromField();
                        }
                  });
            }

            //editing tools only where the edits can be saved (the SVG Cut File card)
            if(savesToCard) {
                  this.#buildSizeSection();
                  this.#watchSelection();
                  //Ctrl+V: shapes copied in Illustrator (or SVG code) become new shapes
                  this.#pasteRef = (event) => this.#handlePaste(event);
                  document.addEventListener("paste", this.#pasteRef);
                  this.#buildTextSection();
            }

            let deleteTool;
            let selectionTool;
            let grabTool;

            if(!controlOptions.hideSelectionTool) {
                  selectionTool = this.#toolButton(GM_getResourceURL("Icon_Select"), "Select", () => {
                        this.toggleTool("Selection Tool");
                  });
                  this.#selectionToolButton = selectionTool;
            }

            if(!controlOptions.hideDeleteTool) {
                  deleteTool = this.#toolButton(GM_getResourceURL("Icon_Bin2"), "Delete", () => {
                        this.toggleTool("Delete Tool");
                  });
                  this.#deleteToolButton = deleteTool;
            }

            this.#addToolButton = this.#buildAddButton();

            grabTool = this.#toolButton(GM_getResourceURL("Icon_Grab"), "Move shape", () => {
                  this.toggleTool("Grab Tool");
            });
            this.#grabToolButton = grabTool;

            if(savesToCard) this.#knifeToolButton = this.#toolButton('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21 L14 10"/><path d="M14 10 L20 4 C21.5 6 20 9 17 11 Z" fill="currentColor"/><path d="M5 9 l2 2 M9 5 l2 2" stroke-dasharray="2 2"/></svg>', "Knife: drag across shapes to cut them", () => {
                  this.toggleTool("Knife Tool");
            });
            if(savesToCard) this.#combineButton = this.#buildCombineButton();
            if(savesToCard) this.#textToolButton = this.#toolButton('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 6 V4 H19 V6"/><path d="M12 4 V20"/><path d="M9 20 H15"/></svg>', "Text: click the drawing, then type", () => {
                  this.toggleTool("Text Tool");
            });

            this.loadPathArea();
            this.loadBoundingRectAreas();

            this.#f_saveSVG = this.applyButton;//pulses while the scale isn't 1 (updateSavePulse)
            this.applySavedControlSettings();
            this.scheduleInitialFitToSvgBounds();
      }

      /** an empty drawing opens at the size of a sheet, with its outline to show how big things are. Only there to be seen: it isn't saved */
      #addBlankGuide() {
            const guide = document.createElementNS("http://www.w3.org/2000/svg", "g"), [width, height] = [2440, 1220], w = svg_mmToPixel(width), h = svg_mmToPixel(height);
            guide.id = "blankGuide";
            guide.setAttribute("data-tsvg-info", "1");
            guide.style.pointerEvents = "none";
            guide.innerHTML = `<rect width="${w}" height="${h}" fill="none" stroke="#8b929c" stroke-dasharray="${w / 90}" data-tsvg-stroke="1.5"/><text x="${w / 2}" y="${h}" dy="-.7em" fill="#6b727c" text-anchor="middle">${width} x ${height} mm sheet, for scale only</text>`;
            this.#dragZoomSVG.svgG.append(guide);
            this.#dragZoomSVG.refreshElementStyles();
      }

      async #saveChanges(callerObject) {
            if(this.#liveTexts().length) {
                  const converted = await this.convertTextToOutlines();
                  if(!converted) return Toast.error("Not saved: convert the text to outlines first (or delete it)", 6000);
            }
            if(typeof SVGCutfile !== "undefined" && callerObject instanceof SVGCutfile) {
                  callerObject.svgFile = this.buildExportSvgMarkup();
                  callerObject.onFileChange();
            }
            this.hide();
      }

      /** the inherited Width field takes the focus when the modal is built; this modal doesn't use it */
      #widthShouldBeFocusFix() {
            if(document.activeElement === this.widthField?.[1]) this.widthField[1].blur();
      }

      /** a dark tool button for the floating toolbar (the icons are white/blue, drawn for a dark background) */
      #toolButton(iconUrl, label, onClick) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cd-tool";
            button.title = label;
            button.setAttribute("aria-label", label);
            if(String(iconUrl).startsWith("<svg")) {
                  button.classList.add("cd-svgtool");
                  button.innerHTML = iconUrl;
            } else {
                  const image = document.createElement("img");
                  image.src = iconUrl;
                  image.alt = "";
                  button.appendChild(image);
            }
            button.addEventListener("click", onClick);
            this.#toolColumnContainer.appendChild(button);
            return button;
      }

      /** headline: the artwork's overall size and number of shapes */
      #updateSvgSummary() {
            const bounds = this.getOverallSvgBounds();
            const valid = bounds && bounds.width > 0 && bounds.height > 0;
            const shapes = this.#dragZoomSVG?.svgG?.querySelectorAll(".outerPath").length || 0;
            this.updateSummary(shapes, {width: valid ? svg_pixelToMM(bounds.width) : NaN, height: valid ? svg_pixelToMM(bounds.height) : NaN});
      }

      //SHAPE GEOMETRY (Combine, Knife, Text): a shape is its #newPathGroup - one .outerPath and its .innerPath holes.
      //Booleans run on polygons (curves flattened to within SHAPE_FLATTEN units) with polygon-clipping (@require).

      static SHAPE_FLATTEN = 0.05;
      static TEXT_FONTS = [
            {family: "Arial", fallback: "arimo"},
            {family: "Arial Black", fallback: "arimo", bold: true},
            {family: "Calibri", fallback: "arimo"},
            {family: "Century Gothic", fallback: "arimo"},
            {family: "Segoe UI", fallback: "arimo"},
            {family: "Tahoma", fallback: "arimo"},
            {family: "Trebuchet MS", fallback: "arimo"},
            {family: "Verdana", fallback: "arimo"},
            {family: "Impact", fallback: "arimo", bold: true},
            {family: "Times New Roman", fallback: "tinos"},
            {family: "Georgia", fallback: "tinos"},
            {family: "Courier New", fallback: "cousine"}
      ];
      static #fontCache = new Map();

      #shapeEntries({selectedOnly = false} = {}) {
            const group = this.#dragZoomSVG?.svg?.querySelector("#pathGroup");
            if(!group) return [];
            return Array.from(group.querySelectorAll(".outerPath"))
                  .filter((outer) => !selectedOnly || outer.classList.contains("SVGSelected"))
                  .map((outer) => ({
                        outer,
                        group: outer.parentNode,
                        holes: Array.from(outer.parentNode?.querySelectorAll(":scope > .innerPath") || []).filter((hole) => {
                              const parentId = hole.getAttribute("data-outerPathParent");
                              return !parentId || parentId === outer.id;
                        })
                  }));
      }

      /** one path's outline as [x, y] points in the drawing's coordinates (curves flattened) */
      #ringOf(element) {
            let toDrawing = null;
            try {
                  const matrix = this.#dragZoomSVG.svgG.getCTM().inverse().multiply(element.getCTM());
                  if(!matrix.isIdentity) toDrawing = matrix;
            } catch(error) { }
            let segments;
            try {
                  segments = SVGPathCommander.pathToCurve(element.getAttribute("d") || "");
            } catch(error) {
                  return [];
            }
            const ring = [];
            const add = (x, y) => {
                  const point = toDrawing ? new DOMPoint(x, y).matrixTransform(toDrawing) : {x, y};
                  const last = ring[ring.length - 1];
                  if(!last || Math.abs(last[0] - point.x) > 1e-9 || Math.abs(last[1] - point.y) > 1e-9) ring.push([point.x, point.y]);
            };
            let cx = 0, cy = 0;
            for(const segment of segments) {
                  if(segment[0] === "M") {
                        if(ring.length) break;//one subpath per element (split compound paths)
                        cx = segment[1]; cy = segment[2];
                        add(cx, cy);
                  } else if(segment[0] === "C") {
                        const [, x1, y1, x2, y2, x, y] = segment;
                        const length = Math.hypot(x1 - cx, y1 - cy) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2);
                        const chord = Math.hypot(x - cx, y - cy);
                        const flat = length - chord < ModalSVG.SHAPE_FLATTEN;
                        const steps = flat ? 1 : Math.min(96, Math.max(4, Math.ceil(Math.sqrt((length - chord) / ModalSVG.SHAPE_FLATTEN) * 4)));
                        for(let i = 1; i <= steps; i++) {
                              const t = i / steps, u = 1 - t;
                              add(u * u * u * cx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x,
                                    u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y);
                        }
                        cx = x; cy = y;
                  }
            }
            if(ring.length > 1) {
                  const first = ring[0], last = ring[ring.length - 1];
                  if(Math.abs(first[0] - last[0]) < 1e-9 && Math.abs(first[1] - last[1]) < 1e-9) ring.pop();
            }
            return ring.length > 2 ? ring : [];
      }

      #polygonOf(entry) {
            const outer = this.#ringOf(entry.outer);
            if(!outer.length) return null;
            return [outer, ...entry.holes.map((hole) => this.#ringOf(hole)).filter((ring) => ring.length)];
      }

      static #ringToPathData(ring) {
            const round = (value) => Math.round(value * 1000) / 1000;
            return "M " + ring.map(([x, y]) => round(x) + " " + round(y)).join(" L ") + " Z";
      }

      /** a new shape group in #pathGroup: the outer path and its holes (styled like the split compound paths); returns the outer path */
      #addShapeGroup(outerD, holeDs, {style = null} = {}) {
            const pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");
            if(!pathGroup) return null;
            const ns = "http://www.w3.org/2000/svg";
            const group = document.createElementNS(ns, "g");
            group.id = "newPathGroup";
            pathGroup.appendChild(group);
            const outer = document.createElementNS(ns, "path");
            outer.setAttribute("d", outerD);
            outer.dataset.baseD = outerD;
            outer.className.baseVal = "outerPath";
            outer.id = generateUniqueID("outerPath-");
            outer.style.fill = style?.fill || "#000";
            outer.style.stroke = style?.stroke || "black";
            outer.style.opacity = "1";
            group.appendChild(outer);
            for(const holeD of holeDs) {
                  const hole = document.createElementNS(ns, "path");
                  hole.setAttribute("d", holeD);
                  hole.dataset.baseD = holeD;
                  hole.className.baseVal = "innerPath";
                  hole.style.fill = "#fffffe";
                  hole.style.stroke = style?.stroke || "black";
                  hole.style.opacity = "1";
                  hole.setAttribute("data-outerPathParent", outer.id);
                  group.appendChild(hole);
                  this.#dragZoomSVG.initPathElement(hole);
            }
            this.#dragZoomSVG.initPathElement(outer);
            return outer;
      }

      static #styleOf(outer) {
            const computed = window.getComputedStyle(outer);
            const fill = outer.dataset.previousHoverFill || outer.style.fill || outer.getAttribute("fill") || computed.fill;
            return {fill: fill && fill !== "none" ? fill : "#000", stroke: outer.style.stroke || outer.getAttribute("stroke") || "black"};
      }

      #addPolygons(multiPolygon, style) {
            const added = [];
            for(const polygon of multiPolygon) {
                  if(!polygon?.[0]?.length) continue;
                  const outer = this.#addShapeGroup(ModalSVG.#ringToPathData(polygon[0]), polygon.slice(1).map((ring) => ModalSVG.#ringToPathData(ring)), {style});
                  if(outer) added.push(outer);
            }
            return added;
      }

      #afterShapeEdit() {
            this.#dragZoomSVG.refreshElementStyles();
            this.refreshMeasurements();
            this.updateSavePulse();
            this.#updateCombineState();
      }

      //COMBINE: Merge (union), Minus front (the back shape less the others), Exclude (overlaps removed), Intersect

      /** keeps the selection-driven UI (Combine button, Selected shape fields) in step with clicks, the marquee and deletes */
      #watchSelection() {
            if(typeof MutationObserver !== "undefined" && this.#dragZoomSVG?.svgG) {
                  let queued = false;
                  new MutationObserver(() => {
                        if(queued) return;
                        queued = true;
                        queueMicrotask(() => {
                              queued = false;
                              this.#updateCombineState();
                              this.#updateSizeSection();
                        });
                  }).observe(this.#dragZoomSVG.svgG, {subtree: true, childList: true, attributes: true, attributeFilter: ["class"]});
            }
      }

      /** Combine (toolbar): a tap repeats the last operation on the selected shapes, a 0.5 s hold fans out all four */
      #buildCombineButton() {
            const button = this.#buildHoldButton({
                  label: "Combine shapes (hold for more)",
                  onTap: () => this.#combine(this.#lastCombine),
                  onHold: () => this.#openHoldMenu(button, ModalSVG.COMBINE_OPS, {
                        activeKey: this.#lastCombine,
                        onPick: (kind) => {
                              this.#lastCombine = kind;
                              this.#updateCombineState();
                              this.#combine(kind);
                        }
                  })
            });
            button.classList.add("cd-combinetool");
            this.#combineButton = button;
            this.#updateCombineState();
            return button;
      }

      #updateCombineState() {
            const button = this.#combineButton;
            if(!button) return;
            const op = ModalSVG.COMBINE_OPS.find((entry) => entry.key === this.#lastCombine) || ModalSVG.COMBINE_OPS[0];
            const count = this.#shapeEntries({selectedOnly: true}).length;
            const glyph = button.querySelector(".cd-addglyph");
            if(glyph && glyph.dataset.key !== op.key) {
                  glyph.innerHTML = ModalSVG.#iconSvg(op.icon);
                  glyph.dataset.key = op.key;
            }
            button.classList.toggle("cd-dim", count < 2);
            const title = op.label + ": " + op.title + (count < 2 ? " (select two or more shapes)" : " (" + count + " selected)") + ". Hold for Merge, Minus front, Exclude, Intersect.";
            if(button.title !== title) button.title = title;
      }

      //SELECTED SHAPE: the width and height of the one selected shape, which can be typed in to resize it
      //(scaled from its top-left corner). Hidden unless exactly one shape is selected.

      #buildSizeSection() {
            const content = this.addInspectorSection("Selected shape");
            content.classList.add("cd-grid2");
            this.#sizeSection = content.parentNode;
            //top of the panel, so it's in view as soon as a shape is picked
            const first = this.#sizeSection.parentNode?.querySelector(":scope > .cd-section");
            if(first && first !== this.#sizeSection) this.#sizeSection.parentNode.insertBefore(this.#sizeSection, first);
            this.#sizeWidthField = this.createNumberField("Width", "", () => this.#applySizeFields("width"), content, {step: "any", min: "0"});
            this.#sizeHeightField = this.createNumberField("Height", "", () => this.#applySizeFields("height"), content, {step: "any", min: "0"});
            this.#sizeLockField = this.createCheckField("Lock aspect", false, () => { }, content);
            this.#sizeLockField[0].classList.add("cd-span2");
            this.#updateSizeSection();
      }

      /** the one selected shape's paths and bounds, or null unless exactly one shape is selected */
      #singleSelectedShape() {
            const entries = this.#shapeEntries({selectedOnly: true});
            if(entries.length !== 1) return null;
            const elements = [entries[0].outer, ...entries[0].holes];
            const box = this.#boxOf(elements);
            return box ? {elements, box} : null;
      }

      #boxOf(elements) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for(const element of elements) {
                  try {
                        const b = element.getBBox();
                        if(!(b.width > 0 || b.height > 0)) continue;
                        minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
                        maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
                  } catch(error) { }
            }
            const width = maxX - minX, height = maxY - minY;
            return width > 0 && height > 0 ? {x: minX, y: minY, width, height} : null;
      }

      #updateSizeSection({force = false} = {}) {
            if(!this.#sizeSection) return;
            const shape = this.#singleSelectedShape();
            this.#sizeSection.style.display = shape ? "" : "none";
            if(!shape) return;
            const fields = [[this.#sizeWidthField[1], shape.box.width], [this.#sizeHeightField[1], shape.box.height]];
            for(const [input, size] of fields) {
                  if(!force && document.activeElement === input) continue;
                  const text = String(roundNumber(svg_pixelToMM(size), 1));
                  if(input.value !== text) input.value = text;
            }
      }

      #applySizeFields(changed) {
            const shape = this.#singleSelectedShape();
            if(!shape) return;
            const currentWidth = svg_pixelToMM(shape.box.width), currentHeight = svg_pixelToMM(shape.box.height);
            let width = parseFloat(this.#sizeWidthField[1].value);
            let height = parseFloat(this.#sizeHeightField[1].value);
            if(this.#sizeLockField[1].checked) {
                  if(changed === "width") height = width * currentHeight / currentWidth;
                  else width = height * currentWidth / currentHeight;
            }
            if(!(width > 0) || !(height > 0)) return this.#updateSizeSection({force: true});
            this.#resizeElements(shape.elements, shape.box, width, height);
            this.refreshMeasurements();
            this.updateSavePulse();
            this.#updateSizeSection({force: true});
      }

      /** scales paths from the bounds' top-left corner to widthMm x heightMm. Rounded rectangles are redrawn, keeping their corner radius. */
      #resizeElements(elements, box, widthMm, heightMm) {
            const scaleX = svg_mmToPixel(widthMm) / box.width;
            const scaleY = svg_mmToPixel(heightMm) / box.height;
            if(!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) return false;
            const svgScale = Number(this.#svgScale) || 1;
            for(const element of elements) {
                  const pathData = element.getAttribute("d");
                  if(!pathData) continue;
                  try {
                        let next;
                        const roundRect = element.dataset.rrR !== undefined ? ModalSVG.#roundRectOf(element) : null;
                        if(roundRect && Object.values(roundRect).every(Number.isFinite)) {
                              const x = box.x + (roundRect.x - box.x) * scaleX;
                              const y = box.y + (roundRect.y - box.y) * scaleY;
                              const width = roundRect.width * scaleX;
                              const height = roundRect.height * scaleY;
                              const radius = Math.min(roundRect.radius, width / 2, height / 2);
                              next = ModalSVG.roundedRectPathData(x, y, width, height, radius);
                              Object.assign(element.dataset, {rrX: x, rrY: y, rrW: width, rrH: height, rrR: radius});
                        } else {
                              next = new SVGPathCommander(pathData)
                                    .transform({translate: [-box.x, -box.y]})
                                    .transform({scale: [scaleX, scaleY]})
                                    .transform({translate: [box.x, box.y]})
                                    .toString();
                        }
                        element.setAttribute("d", next);
                        //the scale control rebuilds paths from data-base-d x the SVG scale, so the base is the new path at 1x
                        element.dataset.baseD = svgScale === 1 ? next : new SVGPathCommander(next).transform({scale: 1 / svgScale}).toString();
                  } catch(error) {
                        console.warn("Unable to resize shape path.", error);
                  }
            }
            this.#layoutRoundRectWidget();
            return true;
      }

      #combine(kind) {
            if(typeof polygonClipping === "undefined") return Toast.error("The shape library (polygon-clipping) didn't load", 5000);
            const entries = this.#shapeEntries({selectedOnly: true});
            if(entries.length < 2) return Toast.notify("Select two or more shapes first", 3000);
            const polygons = entries.map((entry) => this.#polygonOf(entry));
            if(polygons.some((polygon) => !polygon)) return Toast.error("One of the selected shapes couldn't be read", 4000);
            let result;
            try {
                  if(kind === "merge") result = polygonClipping.union(...polygons);
                  else if(kind === "minus") result = polygonClipping.difference(polygons[0], ...polygons.slice(1));
                  else if(kind === "exclude") result = polygonClipping.xor(...polygons);
                  else result = polygonClipping.intersection(...polygons);
            } catch(error) {
                  console.warn("[TamperScript ModalSVG] shape combine failed", error);
                  return Toast.error("Couldn't combine those shapes", 4000);
            }
            if(!result.length) return Toast.notify(kind === "intersect" ? "Those shapes don't all overlap - nothing changed" : "Nothing would be left - nothing changed", 4000);
            const style = ModalSVG.#styleOf(entries[0].outer);
            for(const entry of entries) entry.group.remove();
            const added = this.#addPolygons(result, style);
            for(const outer of added) outer.classList.add("SVGSelected");
            this.#afterShapeEdit();
      }

      //KNIFE: a straight line dragged across shapes cuts them (a 0.01-unit kerf, far below cutting accuracy)

      #beginKnife() {
            this.#endKnife();
            const start = {...this.#dragZoomSVG.relativeMouseXY};
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("class", "cd-knifeline");
            for(const [name, value] of [["x1", start.x], ["y1", start.y], ["x2", start.x], ["y2", start.y]]) line.setAttribute(name, value);
            const scale = this.#dragZoomSVG.scale || 1;
            line.style.strokeWidth = 2 / scale;
            line.setAttribute("stroke-dasharray", (6 / scale) + " " + (4 / scale));
            line.style.pointerEvents = "none";
            this.#dragZoomSVG.svgG.appendChild(line);
            this.#knife = {start, line};
      }

      #updateKnife() {
            if(!this.#knife) return;
            const mouse = this.#dragZoomSVG.relativeMouseXY;
            this.#knife.line.setAttribute("x2", mouse.x);
            this.#knife.line.setAttribute("y2", mouse.y);
      }

      #endKnife({apply = false} = {}) {
            const knife = this.#knife;
            if(!knife) return;
            this.#knife = null;
            knife.line.remove();
            if(!apply) return;
            const end = {...this.#dragZoomSVG.relativeMouseXY};
            const dx = end.x - knife.start.x, dy = end.y - knife.start.y;
            const length = Math.hypot(dx, dy);
            if(length * (this.#dragZoomSVG.scale || 1) < 6) return;
            if(typeof polygonClipping === "undefined") return Toast.error("The shape library (polygon-clipping) didn't load", 5000);
            const kerf = 0.005;
            const nx = -dy / length * kerf, ny = dx / length * kerf;
            const blade = [[[knife.start.x + nx, knife.start.y + ny], [end.x + nx, end.y + ny], [end.x - nx, end.y - ny], [knife.start.x - nx, knife.start.y - ny]]];
            //every shape the line crosses, selected or not
            const entries = this.#shapeEntries();
            const box = {x0: Math.min(knife.start.x, end.x), y0: Math.min(knife.start.y, end.y), x1: Math.max(knife.start.x, end.x), y1: Math.max(knife.start.y, end.y)};
            let cutShapes = 0, pieces = 0;
            for(const entry of entries) {
                  const polygon = this.#polygonOf(entry);
                  if(!polygon) continue;
                  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                  for(const [x, y] of polygon[0]) {minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);}
                  if(maxX < box.x0 || minX > box.x1 || maxY < box.y0 || minY > box.y1) continue;
                  let result;
                  try {
                        result = polygonClipping.difference(polygon, blade);
                  } catch(error) {
                        continue;
                  }
                  //a line that stops inside the shape only nicks it: leave that shape alone
                  if(result.length < 2) continue;
                  const style = ModalSVG.#styleOf(entry.outer);
                  const wasSelected = entry.outer.classList.contains("SVGSelected");
                  entry.group.remove();
                  const added = this.#addPolygons(result, style);
                  if(wasSelected) for(const outer of added) outer.classList.add("SVGSelected");
                  cutShapes++;
                  pieces += added.length;
            }
            if(!cutShapes) return Toast.notify("Drag the knife right across a shape to cut it", 3000);
            this.#afterShapeEdit();
            Toast.notify("Cut " + cutShapes + " shape" + (cutShapes === 1 ? "" : "s") + " into " + pieces + " pieces", 3000);
      }

      //TEXT: typed as live <text> (in #liveTextGroup, not a shape yet), then converted to outlines - only outlines are cut

      #buildTextSection() {
            const section = this.addInspectorSection("Text");
            this.#textSection = section.closest(".cd-section") || section;
            this.#textSection.style.display = "none";
            section.classList.add("cd-grid2");
            const content = document.createElement("input");
            content.type = "text";
            content.className = "cd-textinput cd-span2";
            content.placeholder = "Click the drawing, then type";
            section.appendChild(content);
            const font = document.createElement("select");
            font.className = "cd-select cd-span2";
            for(const entry of ModalSVG.TEXT_FONTS) {
                  const option = document.createElement("option");
                  option.value = entry.family;
                  option.textContent = entry.family;
                  option.style.fontFamily = "'" + entry.family + "'";
                  font.appendChild(option);
            }
            font.value = GM_getValue("svgText_font", "Arial");
            if(!font.value) font.value = "Arial";
            section.appendChild(font);
            const size = this.createNumberField("Font size", GM_getValue("svgText_sizeMm", 100), () => this.#applyTextFields(), section, {unit: "mm", step: 10, min: 1});
            const bold = this.createCheckField("Bold", GM_getValue("svgText_bold", false), () => this.#applyTextFields(), section);
            const done = document.createElement("button");
            done.type = "button";
            done.className = "cd-button";
            done.textContent = "Done";
            done.addEventListener("click", () => this.#finishText());
            const convert = document.createElement("button");
            convert.type = "button";
            convert.className = "cd-button cd-primarybtn";
            convert.textContent = "Convert to outlines";
            convert.addEventListener("click", () => this.convertTextToOutlines());
            section.append(done, convert);
            const help = document.createElement("p");
            help.className = "cd-subtle cd-span2";
            help.textContent = "Text can't be cut until it's converted to outlines. Uses the font installed on this PC (Chrome asks once), or the same-width open font if it can't.";
            section.appendChild(help);
            content.addEventListener("input", () => this.#applyTextFields());
            font.addEventListener("change", () => this.#applyTextFields());
            content.addEventListener("keydown", (event) => {
                  if(event.key === "Enter" || event.key === "Escape") {
                        event.preventDefault();
                        this.#finishText();
                  }
            });
            this.#textFields = {content, font, size: size[1], bold: bold[1]};
      }

      #liveTextGroup({create = false} = {}) {
            let group = this.#dragZoomSVG.svg.querySelector("#liveTextGroup");
            if(!group && create) {
                  group = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  group.id = "liveTextGroup";
                  this.#dragZoomSVG.svgG.appendChild(group);
            }
            return group;
      }

      #liveTexts() {
            return Array.from(this.#liveTextGroup()?.querySelectorAll("text.tsvg-livetext") || []);
      }

      #textFieldValues() {
            const fields = this.#textFields;
            const family = fields.font.value || "Arial";
            const fontEntry = ModalSVG.TEXT_FONTS.find((entry) => entry.family === family) || ModalSVG.TEXT_FONTS[0];
            return {
                  text: fields.content.value,
                  family,
                  sizeMm: Math.max(1, zeroIfNaNNullBlank(fields.size.value) || 100),
                  bold: !!fields.bold.checked || !!fontEntry.bold
            };
      }

      #styleTextElement(element, values) {
            element.textContent = values.text;
            element.setAttribute("font-family", "'" + values.family + "', sans-serif");
            element.setAttribute("font-size", svg_mmToPixel(values.sizeMm));
            element.setAttribute("font-weight", values.bold ? "bold" : "normal");
            element.dataset.family = values.family;
            element.dataset.sizeMm = values.sizeMm;
            element.dataset.bold = values.bold ? "1" : "";
      }

      #applyTextFields() {
            if(!this.#textFields) return;
            const values = this.#textFieldValues();
            GM_setValue("svgText_font", values.family);
            GM_setValue("svgText_sizeMm", values.sizeMm);
            GM_setValue("svgText_bold", !!this.#textFields.bold.checked);
            if(this.#editingText) this.#styleTextElement(this.#editingText, values);
      }

      #placeText(event) {
            const target = event?.target;
            if(target?.classList?.contains("tsvg-livetext")) return this.#editText(target);
            this.#finishText({prompt: false});
            const point = {...this.#dragZoomSVG.relativeMouseXY};
            const element = document.createElementNS("http://www.w3.org/2000/svg", "text");
            element.setAttribute("class", "tsvg-livetext");
            element.setAttribute("x", point.x);
            element.setAttribute("y", point.y);
            this.#liveTextGroup({create: true}).appendChild(element);
            this.#textFields.content.value = "Text";
            this.#styleTextElement(element, this.#textFieldValues());
            this.#editText(element);
      }

      #editText(element) {
            this.#editingText?.classList.remove("cd-editing");
            this.#editingText = element;
            element.classList.add("cd-editing");
            const fields = this.#textFields;
            fields.content.value = element.textContent;
            if(element.dataset.family) fields.font.value = element.dataset.family;
            if(element.dataset.sizeMm) fields.size.value = element.dataset.sizeMm;
            fields.bold.checked = element.dataset.bold === "1";
            this.#textSection.style.display = "";
            //after the mouseup that placed it, or the click would take the focus back
            setTimeout(() => {
                  fields.content.focus();
                  fields.content.select();
            }, 0);
      }

      /** stop editing; empty text is dropped, and any text left unconverted gets the "convert to outlines" prompt */
      #finishText({prompt = true} = {}) {
            const element = this.#editingText;
            if(element) {
                  element.classList.remove("cd-editing");
                  if(!element.textContent.trim()) element.remove();
                  this.#editingText = null;
            }
            if(prompt) this.#updateOutlinePrompt({force: true});
      }

      /** the banner over the drawing while text isn't outlined yet */
      #updateOutlinePrompt({force = false} = {}) {
            const count = this.#liveTexts().length;
            if(!count) {
                  this.#outlinePrompt?.remove();
                  this.#outlinePrompt = null;
                  return;
            }
            if(!this.#outlinePrompt && !force) return;
            if(!this.#outlinePrompt) {
                  const banner = document.createElement("div");
                  banner.className = "cd-outlineprompt";
                  const text = document.createElement("span");
                  const convert = document.createElement("button");
                  convert.type = "button";
                  convert.className = "cd-button cd-primarybtn";
                  convert.textContent = "Convert to outlines";
                  convert.addEventListener("click", () => this.convertTextToOutlines());
                  const later = document.createElement("button");
                  later.type = "button";
                  later.className = "cd-button";
                  later.textContent = "Later";
                  later.addEventListener("click", () => {
                        this.#outlinePrompt?.remove();
                        this.#outlinePrompt = null;
                  });
                  banner.append(text, convert, later);
                  this.#svgWorkspaceContainer.appendChild(banner);
                  this.#outlinePrompt = banner;
            }
            setTextIfChanged(this.#outlinePrompt.firstChild, count + " text item" + (count === 1 ? " isn't" : "s aren't") + " outlined yet - text can't be cut until it's converted to outlines.");
      }

      /** the font as an opentype.js Font: the one installed on this PC (Local Font Access), else a same-width open font */
      static async #loadFont(family, bold) {
            const key = family + "|" + (bold ? "b" : "r");
            if(!ModalSVG.#fontCache.has(key)) {
                  const promise = ModalSVG.#fetchFont(family, bold);
                  ModalSVG.#fontCache.set(key, promise);
                  promise.catch(() => ModalSVG.#fontCache.delete(key));
            }
            return ModalSVG.#fontCache.get(key);
      }

      static async #fetchFont(family, bold) {
            if(typeof opentype === "undefined") throw new Error("the font library (opentype.js) didn't load");
            const pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
            const query = pageWindow.queryLocalFonts || window.queryLocalFonts;
            if(query) {
                  try {
                        const fonts = (await query.call(pageWindow)).filter((font) => font.family.toLowerCase() === family.toLowerCase() && !/italic|oblique/i.test(font.style));
                        const wanted = fonts.find((font) => bold ? /^bold$/i.test(font.style) : /^(regular|normal|roman|book)$/i.test(font.style))
                              || fonts.find((font) => bold === /bold|black|heavy/i.test(font.style)) || fonts[0];
                        if(wanted) return {font: opentype.parse(await (await wanted.blob()).arrayBuffer()), substitute: null};
                  } catch(error) {
                        console.warn("[TamperScript ModalSVG] installed font not available, using the open substitute", error);
                  }
            }
            const entry = ModalSVG.TEXT_FONTS.find((font) => font.family === family) || ModalSVG.TEXT_FONTS[0];
            const weight = bold && entry.fallback === "arimo" ? 700 : 400;
            const response = await fetch("https://cdn.jsdelivr.net/fontsource/fonts/" + entry.fallback + "@latest/latin-" + weight + "-normal.woff");
            if(!response.ok) throw new Error("couldn't download the substitute font (" + response.status + ")");
            const names = {arimo: "Arimo", tinos: "Tinos", cousine: "Cousine"};
            return {font: opentype.parse(await response.arrayBuffer()), substitute: names[entry.fallback] + (weight === 700 ? " Bold" : "")};
      }

      /** replaces every live text with its letters as shapes (holes and all); returns false if any text couldn't be converted */
      async convertTextToOutlines() {
            this.#finishText({prompt: false});
            const texts = this.#liveTexts();
            if(!texts.length) return true;
            const substitutes = new Set();
            let failed = 0, letters = 0;
            for(const element of texts) {
                  const family = element.dataset.family || "Arial";
                  const bold = element.dataset.bold === "1";
                  let loaded;
                  try {
                        loaded = await ModalSVG.#loadFont(family, bold);
                  } catch(error) {
                        console.warn("[TamperScript ModalSVG] couldn't load a font for", family, error);
                        failed++;
                        continue;
                  }
                  if(loaded.substitute) substitutes.add(family + " → " + loaded.substitute);
                  const x = parseFloat(element.getAttribute("x")) || 0;
                  const y = parseFloat(element.getAttribute("y")) || 0;
                  const pathData = loaded.font.getPath(element.textContent, x, y, parseFloat(element.getAttribute("font-size")) || 72).toPathData(3);
                  const subpaths = pathData ? svg_splitPathIntoSubpaths(pathData) : [];
                  if(subpaths.length) {
                        const roles = svg_classifySubpaths(subpaths);
                        subpaths.forEach((d, index) => {
                              if(roles[index].isHole && roles[index].parentIndex !== null) return;
                              const holes = subpaths.filter((other, otherIndex) => roles[otherIndex].isHole && roles[otherIndex].parentIndex === index);
                              if(this.#addShapeGroup(d, holes, {style: {fill: "#000", stroke: "black"}})) letters++;
                        });
                  }
                  element.remove();
            }
            if(letters) this.#afterShapeEdit();
            this.#updateOutlinePrompt();
            if(substitutes.size) Toast.notify("Converted with the same-width open font: " + [...substitutes].join(", ") + " (the installed font wasn't available)", 6000);
            if(failed) {
                  Toast.error(failed + " text item(s) couldn't be converted (the font didn't load) - they're still text", 6000);
                  this.#updateOutlinePrompt({force: true});
                  return false;
            }
            return true;
      }

      //ADD BUTTON: hold 0.5 s to fan out the shapes

      #buildAddButton() {
            return this.#buildHoldButton({
                  label: "Add a shape (hold)",
                  title: "Hold to add a shape",
                  onTap: () => {
                        //a short press: stop drawing, or pick up the last shape again
                        const drawing = ModalSVG.ADD_TOOLS.some((entry) => entry.tool === this.currentTool);
                        if(drawing) this.setCurrentTool("null");
                        else if(this.#lastAddTool) this.setCurrentTool(this.#lastAddTool);
                  },
                  onHold: () => this.#openHoldMenu(this.#addToolButton, ModalSVG.ADD_TOOLS.map((entry) => ({key: entry.tool, label: entry.label, icon: entry.icon})), {
                        activeKey: this.currentTool,
                        onPick: (tool) => this.setCurrentTool(tool)
                  })
            });
      }

      /** a toolbar button with a hold ring: a short press calls onTap, holding 0.5 s calls onHold (which opens its spiral) */
      #buildHoldButton({label, title = label, onTap, onHold}) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cd-tool cd-addtool";
            button.title = title;
            button.setAttribute("aria-label", label);
            button.innerHTML = '<span class="cd-holdring"></span><span class="cd-addglyph"></span>';
            this.#toolColumnContainer.appendChild(button);

            let timer = 0;
            const cancelHold = () => {
                  clearTimeout(timer);
                  timer = 0;
                  button.classList.remove("cd-holding");
            };
            button.addEventListener("pointerdown", (event) => {
                  if(event.button !== 0) return;
                  event.preventDefault();
                  if(this.#addMenu?.anchor === button) return this.#closeAddMenu();
                  button.classList.add("cd-holding");
                  timer = setTimeout(() => {
                        timer = 0;
                        button.classList.remove("cd-holding");
                        onHold();
                  }, 500);
            });
            button.addEventListener("pointerup", () => {
                  if(!timer) return;
                  cancelHold();
                  onTap();
            });
            button.addEventListener("pointerleave", () => {if(timer) cancelHold();});
            button.addEventListener("pointercancel", cancelHold);
            return button;
      }

      /** fans items ({key, label, icon}) out round the anchor button in a spiral; onPick(key) on a click or a release over one */
      #openHoldMenu(anchor, items, {activeKey, onPick}) {
            this.#closeAddMenu();
            const workspace = this.#svgWorkspaceContainer;
            const buttonRect = anchor.getBoundingClientRect();
            const workspaceRect = workspace.getBoundingClientRect();
            const centerX = buttonRect.left + buttonRect.width / 2 - workspaceRect.left;
            const centerY = buttonRect.top + buttonRect.height / 2 - workspaceRect.top;

            const menu = document.createElement("div");
            menu.className = "cd-addmenu";
            menu.style.left = centerX + "px";
            menu.style.top = centerY + "px";
            const pick = (key) => {
                  this.#closeAddMenu();
                  onPick(key);
            };
            //a spiral: each item a little further round and a little further out (kept to the right of the toolbar)
            const step = items.length > 1 ? Math.min(40, 110 / (items.length - 1)) : 0;
            //far enough out that neighbours stay about 48 px apart
            const baseRadius = Math.max(62, step ? 48 / (step * Math.PI / 180) : 62);
            items.forEach((entry, index) => {
                  const angle = (-50 + index * step) * Math.PI / 180;
                  const radius = baseRadius + index * 8;
                  const item = document.createElement("button");
                  item.type = "button";
                  item.className = "cd-additem";
                  item.dataset.key = entry.key;
                  item.dataset.label = entry.label;
                  item.title = entry.label;
                  item.setAttribute("aria-label", entry.label);
                  item.innerHTML = ModalSVG.#iconSvg(entry.icon);
                  item.style.setProperty("--tx", Math.round(Math.cos(angle) * radius) + "px");
                  item.style.setProperty("--ty", Math.round(Math.sin(angle) * radius) + "px");
                  item.style.setProperty("--d", (index * 45) + "ms");
                  item.toggleAttribute("data-active", activeKey === entry.key);
                  item.addEventListener("click", () => pick(entry.key));
                  menu.appendChild(item);
            });
            workspace.appendChild(menu);
            requestAnimationFrame(() => menu.classList.add("open"));

            //release over an item picks it (press, hold, slide, let go); clicking outside or Escape closes
            const onPointerUp = (event) => {
                  const item = document.elementFromPoint(event.clientX, event.clientY)?.closest?.(".cd-additem");
                  if(item && menu.contains(item)) pick(item.dataset.key);
            };
            const onPointerDown = (event) => {
                  if(!menu.contains(event.target) && !anchor.contains(event.target)) this.#closeAddMenu();
            };
            const onKeyDown = (event) => {if(event.key === "Escape") this.#closeAddMenu();};
            window.addEventListener("pointerup", onPointerUp, {once: true});
            document.addEventListener("pointerdown", onPointerDown, true);
            document.addEventListener("keydown", onKeyDown, true);
            this.#addMenu = {menu, anchor, cleanup: () => {
                  window.removeEventListener("pointerup", onPointerUp);
                  document.removeEventListener("pointerdown", onPointerDown, true);
                  document.removeEventListener("keydown", onKeyDown, true);
            }};
      }

      #closeAddMenu() {
            if(!this.#addMenu) return;
            this.#addMenu.cleanup();
            this.#addMenu.menu.remove();
            this.#addMenu = null;
      }

      //PASTE: Illustrator puts copied art on the Windows clipboard as "image/svg+xml" (beside EPS, PDF, AI and PNG). Chrome lists that
      //item in the paste event but hands it over empty, so it's read with navigator.clipboard.read() - Chrome asks for clipboard
      //permission for the site once. SVG code pasted as text works too. The art goes through svg_normalizeImportedSvg (real size from
      //its mm width/height, Large Canvas x10 included) and svg_formatCompoundPaths (outer shapes + holes), lands centred on the mouse
      //(or the middle of the view) and is left selected.

      async #handlePaste(event) {
            const target = event.target;
            const tag = target?.tagName ? target.tagName.toLowerCase() : "";
            if(["input", "textarea", "select"].includes(tag) || target?.isContentEditable || this.#editingText) return;
            if(!this.#dragZoomSVG?.svg?.isConnected) return;
            const data = event.clipboardData;
            let text = data?.getData("text/plain") || "";
            if(!/<svg[\s>]/i.test(text)) text = "";
            const types = Array.from(data?.types || []);
            if(!text && types.length && !types.includes("image/svg+xml")) return;//something else (plain text, a picture): not ours
            event.preventDefault();
            if(!text) {
                  try {
                        const clipboard = (typeof unsafeWindow !== "undefined" ? unsafeWindow.navigator : navigator).clipboard;
                        for(const item of await clipboard.read()) {
                              if(!item.types.includes("image/svg+xml")) continue;
                              text = await (await item.getType("image/svg+xml")).text();
                              break;
                        }
                  } catch(error) {
                        console.warn("[TamperScript ModalSVG] clipboard read failed", error);
                        return Toast.error("Couldn't read the clipboard. Allow clipboard access for this site (the icon at the left of the address bar), then paste again.", 8000);
                  }
            }
            if(!text) return Toast.notify("Nothing to paste: copy shapes in Illustrator first", 4000);
            this.pasteSvgShapes(text);
      }

      /** adds the shapes of an SVG (markup) as new shapes, centred on the mouse or the view, and selects them; returns how many */
      pasteSvgShapes(svgText) {
            let source;
            try {
                  const normalized = svg_normalizeImportedSvg(svgText, {scale: "auto"});
                  source = svg_makeFromString(normalized.svgText);
                  //attached (hidden) while it's split, so computed fills read right
                  source.style.cssText = "position:absolute;left:-10000px;top:0;width:10px;height:10px;visibility:hidden;";
                  document.body.appendChild(source);
                  try {
                        svg_formatCompoundPaths(source);
                  } finally {
                        source.remove();
                  }
            } catch(error) {
                  console.warn("[TamperScript ModalSVG] paste: couldn't read the SVG", error);
                  Toast.error("The copied artwork couldn't be read as SVG", 5000);
                  return 0;
            }
            const groups = Array.from(source.querySelectorAll("#pathGroup > g")).filter((group) => group.querySelector(".outerPath"));
            if(!groups.length) {
                  Toast.notify("The copied artwork has no shapes to paste", 4000);
                  return 0;
            }
            //bounds of what's pasted, in its own coordinates
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for(const path of source.querySelectorAll("#pathGroup .outerPath")) {
                  try {
                        const box = SVGPathCommander.getPathBBox(path.getAttribute("d") || "");
                        minX = Math.min(minX, box.x); minY = Math.min(minY, box.y);
                        maxX = Math.max(maxX, box.x + box.width); maxY = Math.max(maxY, box.y + box.height);
                  } catch(error) { }
            }
            if(!Number.isFinite(minX)) return 0;
            const centre = this.#pasteCentre();
            const dx = centre.x - (minX + maxX) / 2, dy = centre.y - (minY + maxY) / 2;
            const svgScale = Number(this.#svgScale) || 1;
            const pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");
            if(!pathGroup) return 0;
            this.#dragZoomSVG.svg.querySelectorAll(".SVGSelected").forEach((element) => element.classList.remove("SVGSelected"));
            let count = 0;
            for(const group of groups) {
                  const paths = Array.from(group.querySelectorAll("path"));
                  for(const path of paths) {
                        const moved = new SVGPathCommander(path.getAttribute("d") || "").transform({translate: [dx, dy]}).toString();
                        path.setAttribute("d", moved);
                        path.dataset.baseD = svgScale === 1 ? moved : new SVGPathCommander(moved).transform({scale: 1 / svgScale}).toString();
                  }
                  pathGroup.appendChild(group);
                  for(const path of paths) {
                        this.#dragZoomSVG.initPathElement(path);
                        if(path.classList.contains("outerPath")) {
                              path.classList.add("SVGSelected");
                              count++;
                        }
                  }
            }
            this.#afterShapeEdit();
            Toast.notify("Pasted " + count + " shape" + (count === 1 ? "" : "s") + " (" + roundNumber(svg_pixelToMM(maxX - minX), 1) + " x " + roundNumber(svg_pixelToMM(maxY - minY), 1) + " mm)", 3000);
            return count;
      }

      /** the drawing point under the mouse if it's over the drawing, else the middle of the view */
      #pasteCentre() {
            const rect = this.#dragZoomSVG.svg.getBoundingClientRect();
            const pointer = this.#lastPointer;
            const inside = pointer && pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom;
            const at = inside ? pointer : {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
            this.#dragZoomSVG.updateMouseXY({clientX: at.x, clientY: at.y});
            return {...this.#dragZoomSVG.relativeMouseXY};
      }

      //FREEHAND (drag a closed outline) and POINT TO POINT (click corners; click the first or last point again, or Enter, to close).
      //Both add a closed shape like the other Add tools. Escape drops a point-to-point shape, Backspace its last point.

      #drawPreviewParent() {
            return this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT") || this.#dragZoomSVG.svgG;
      }

      #startDraw(kind) {
            this.#cancelDraw();
            const svgNS = "http://www.w3.org/2000/svg";
            const path = document.createElementNS(svgNS, "path");
            path.setAttribute("class", "cd-drawpreview");
            const dots = document.createElementNS(svgNS, "g");
            dots.setAttribute("class", "cd-drawdots");
            this.#drawPreviewParent().append(path, dots);
            this.#draw = {kind, points: [], path, dots, hover: null};
            return this.#draw;
      }

      #cancelDraw() {
            if(!this.#draw) return;
            this.#draw.path.remove();
            this.#draw.dots.remove();
            this.#draw = null;
      }

      static #fmt(value) {return String(Math.round(value * 1000) / 1000);}

      #renderDraw() {
            const draw = this.#draw;
            if(!draw) return;
            const points = draw.hover ? [...draw.points, draw.hover] : draw.points;
            draw.path.setAttribute("d", points.length ? "M " + points.map((point) => ModalSVG.#fmt(point.x) + " " + ModalSVG.#fmt(point.y)).join(" L ") : "");
            if(draw.kind !== "pen") return;
            const scale = this.#dragZoomSVG.scale || 1;
            const closing = draw.hover && this.#penClosesAt(draw.hover);
            while(draw.dots.childNodes.length > draw.points.length) draw.dots.lastChild.remove();
            draw.points.forEach((point, index) => {
                  let dot = draw.dots.childNodes[index];
                  if(!dot) {
                        dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
                        draw.dots.appendChild(dot);
                  }
                  dot.setAttribute("cx", point.x);
                  dot.setAttribute("cy", point.y);
                  dot.setAttribute("r", (index === 0 && closing ? 6 : 3.5) / scale);
                  dot.setAttribute("class", index === 0 && closing ? "cd-drawdot cd-close" : "cd-drawdot");
            });
      }

      /** within 8 screen px of the first or last point, with 3 or more points: a click there closes the shape */
      #penClosesAt(point) {
            const draw = this.#draw;
            if(draw?.kind !== "pen" || draw.points.length < 3) return false;
            const scale = this.#dragZoomSVG.scale || 1;
            const near = (other) => Math.hypot(point.x - other.x, point.y - other.y) * scale <= 8;
            return near(draw.points[0]) || near(draw.points[draw.points.length - 1]);
      }

      #penClick() {
            const point = {...this.#dragZoomSVG.relativeMouseXY};
            const draw = this.#draw?.kind === "pen" ? this.#draw : this.#startDraw("pen");
            if(this.#penClosesAt(point)) return this.#finishPen();
            draw.points.push(point);
            draw.hover = null;
            this.#renderDraw();
      }

      #finishPen() {
            const draw = this.#draw;
            if(draw?.kind !== "pen") return;
            this.#cancelDraw();
            if(draw.points.length < 3) return;
            this.#commitShapePath("M " + draw.points.map((point) => ModalSVG.#fmt(point.x) + " " + ModalSVG.#fmt(point.y)).join(" L ") + " Z");
      }

      #extendFreehand() {
            const draw = this.#draw;
            if(draw?.kind !== "freehand") return;
            const point = {...this.#dragZoomSVG.relativeMouseXY};
            const last = draw.points[draw.points.length - 1];
            if(last && Math.hypot(point.x - last.x, point.y - last.y) * (this.#dragZoomSVG.scale || 1) < 2) return;
            draw.points.push(point);
            this.#renderDraw();
      }

      #finishFreehand() {
            const draw = this.#draw;
            if(draw?.kind !== "freehand") return;
            this.#cancelDraw();
            const scale = this.#dragZoomSVG.scale || 1;
            //drop the hand wobble (1.5 screen px), then a smooth closed curve through what's left
            const points = ModalSVG.#simplifyLine(draw.points, 1.5 / scale);
            if(points.length < 3) return;
            const xs = points.map((point) => point.x), ys = points.map((point) => point.y);
            if(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * scale < 6) return;
            this.#commitShapePath(ModalSVG.#smoothClosedPath(points));
      }

      /** Ramer-Douglas-Peucker */
      static #simplifyLine(points, tolerance) {
            if(points.length < 3) return points.slice();
            const keep = new Array(points.length).fill(false);
            keep[0] = keep[points.length - 1] = true;
            const stack = [[0, points.length - 1]];
            while(stack.length) {
                  const [start, end] = stack.pop();
                  const a = points[start], b = points[end];
                  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
                  let worst = -1, worstDistance = 0;
                  for(let index = start + 1; index < end; index++) {
                        const p = points[index];
                        const distance = length ? Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / length : Math.hypot(p.x - a.x, p.y - a.y);
                        if(distance > worstDistance) {worstDistance = distance; worst = index;}
                  }
                  if(worst > 0 && worstDistance > tolerance) {
                        keep[worst] = true;
                        stack.push([start, worst], [worst, end]);
                  }
            }
            const result = points.filter((point, index) => keep[index]);
            //the end usually lands near the start: one point is enough there
            const first = result[0], last = result[result.length - 1];
            if(result.length > 3 && Math.hypot(first.x - last.x, first.y - last.y) <= tolerance * 4) result.pop();
            return result;
      }

      /** a closed Catmull-Rom curve through the points, as cubic Beziers */
      static #smoothClosedPath(points) {
            const count = points.length;
            const at = (index) => points[(index + count) % count];
            const f = ModalSVG.#fmt;
            let data = "M " + f(points[0].x) + " " + f(points[0].y);
            for(let index = 0; index < count; index++) {
                  const p0 = at(index - 1), p1 = at(index), p2 = at(index + 1), p3 = at(index + 2);
                  data += " C " + f(p1.x + (p2.x - p0.x) / 6) + " " + f(p1.y + (p2.y - p0.y) / 6) +
                        " " + f(p2.x - (p3.x - p1.x) / 6) + " " + f(p2.y - (p3.y - p1.y) / 6) +
                        " " + f(p2.x) + " " + f(p2.y);
            }
            return data + " Z";
      }

      /** the drag preview for the shape tools: "rectangle" (any size) or "square" (equal sides, sized like the circle tool) */
      #beginDrawPreview(kind) {
            const start = {...this.#dragZoomSVG.relativeMouseXY};
            const preview = new TSVGRectangle(this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT"), {
                  x: start.x, y: start.y, width: 0, height: 0,
                  strokeWidth: (1 / this.#dragZoomSVG.scale), stroke: "black", fill: "#fffffe", opacity: 0.5
            });
            if(kind === "square") {
                  this.#drawCircleMouseDownPos = start;
                  this.#drawCirclePreview = preview;
            } else {
                  this.#drawRectangleMouseDownPos = start;
                  this.#drawRectanglePreview = preview;
            }
      }

      #finalizeSquarePreview() {
            if(!this.#drawCirclePreview) return;
            const size = parseFloat(this.#drawCirclePreview.getAttribute("width")) || 0;
            const x = parseFloat(this.#drawCirclePreview.getAttribute("x")) || 0;
            const y = parseFloat(this.#drawCirclePreview.getAttribute("y")) || 0;
            this.#drawCirclePreview.Delete();
            this.#drawCirclePreview = null;
            this.#drawCircleMouseDownPos = null;
            if(size > 0) this.commitDrawnRectangle(x, y, size, size);
      }

      //ROUNDED RECTANGLES: drawn like a rectangle, then a handle inside the top left corner sets the radius (shown while it changes)

      static roundedRectPathData(x, y, width, height, radius) {
            const r = Math.max(0, Math.min(radius, width / 2, height / 2));
            if(r <= 0) return `M ${x} ${y} L ${x + width} ${y} L ${x + width} ${y + height} L ${x} ${y + height} Z`;
            return `M ${x + r} ${y} L ${x + width - r} ${y} A ${r} ${r} 0 0 1 ${x + width} ${y + r} L ${x + width} ${y + height - r} ` +
                  `A ${r} ${r} 0 0 1 ${x + width - r} ${y + height} L ${x + r} ${y + height} A ${r} ${r} 0 0 1 ${x} ${y + height - r} ` +
                  `L ${x} ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
      }

      static #roundRectOf(path) {
            const d = path.dataset;
            return {x: Number(d.rrX), y: Number(d.rrY), width: Number(d.rrW), height: Number(d.rrH), radius: Number(d.rrR)};
      }

      #finalizeRoundRectPreview() {
            const preview = this.#drawRectanglePreview;
            if(!preview) return;
            const x = parseFloat(preview.getAttribute("x")) || 0;
            const y = parseFloat(preview.getAttribute("y")) || 0;
            const width = parseFloat(preview.getAttribute("width")) || 0;
            const height = parseFloat(preview.getAttribute("height")) || 0;
            preview.Delete();
            this.#drawRectanglePreview = null;
            this.#drawRectangleMouseDownPos = null;
            if(width <= 0 || height <= 0) return;
            const radius = Math.min(width, height) * 0.15;
            const path = this.#commitShapePath(ModalSVG.roundedRectPathData(x, y, width, height, radius));
            Object.assign(path.dataset, {rrX: x, rrY: y, rrW: width, rrH: height, rrR: radius});
            this.#showRoundRectWidget(path, {showLabel: true});
      }

      #showRoundRectWidget(path, {showLabel = false} = {}) {
            this.#clearRoundRectWidget();
            const ns = "http://www.w3.org/2000/svg";
            const group = document.createElementNS(ns, "g");
            group.id = "roundRectWidget";
            const guide = document.createElementNS(ns, "path");
            guide.setAttribute("class", "cd-rrguide");
            guide.setAttribute("fill", "none");
            const handle = document.createElementNS(ns, "circle");
            handle.setAttribute("data-rr-handle", "1");
            handle.setAttribute("class", "cd-rrhandle");
            const label = document.createElementNS(ns, "text");
            label.setAttribute("class", "cd-rrlabel");
            group.append(guide, handle, label);
            this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT")?.appendChild(group);
            this.#roundRect = {path, group, guide, handle, label, drag: false};
            this.#layoutRoundRectWidget();
            if(showLabel) this.#flashRadiusLabel();
      }

      #clearRoundRectWidget() {
            clearTimeout(this.#roundRectLabelTimer);
            this.#roundRect?.group.remove();
            this.#roundRect = null;
      }

      /** puts the handle at the corner (a fixed size on screen), the corner's arc, and the radius label beside the handle */
      #layoutRoundRectWidget() {
            const widget = this.#roundRect;
            if(!widget) return;
            if(!widget.path.isConnected || widget.path.dataset.rrR === undefined) return this.#clearRoundRectWidget();
            const scale = this.#dragZoomSVG.panZoomInstance?.getTransform().scale || this.#dragZoomSVG.scale || 1;
            const {x, y, width, height, radius} = ModalSVG.#roundRectOf(widget.path);
            //never right in the corner, so a 0 radius can still be grabbed
            const inset = Math.min(Math.max(radius, 12 / scale), width / 2, height / 2);
            widget.handle.setAttribute("cx", x + inset);
            widget.handle.setAttribute("cy", y + inset);
            widget.handle.setAttribute("r", 6 / scale);
            widget.handle.style.strokeWidth = 1.5 / scale;
            widget.guide.setAttribute("d", radius > 0 ? `M ${x} ${y + radius} A ${radius} ${radius} 0 0 1 ${x + radius} ${y}` : "");
            widget.guide.style.strokeWidth = 2.5 / scale;
            widget.label.setAttribute("x", x + inset + 12 / scale);
            widget.label.setAttribute("y", y + inset - 10 / scale);
            widget.label.style.fontSize = (13 / scale) + "px";
            widget.label.style.strokeWidth = 3 / scale;
            widget.label.textContent = "R " + roundNumber(svg_pixelToMM(radius), 1) + " mm";
      }

      #flashRadiusLabel() {
            const widget = this.#roundRect;
            if(!widget) return;
            clearTimeout(this.#roundRectLabelTimer);
            widget.group.classList.add("cd-showlabel");
            if(!widget.drag) this.#roundRectLabelTimer = setTimeout(() => widget.group.classList.remove("cd-showlabel"), 1500);
      }

      #beginRadiusDrag() {
            if(!this.#roundRect) return;
            this.#roundRect.drag = true;
            this.#flashRadiusLabel();
      }

      #updateRadiusDrag() {
            const widget = this.#roundRect;
            if(!widget) return;
            const mouse = this.#dragZoomSVG.relativeMouseXY;
            const {x, y, width, height} = ModalSVG.#roundRectOf(widget.path);
            //along the corner's diagonal
            const radius = Math.max(0, Math.min(((mouse.x - x) + (mouse.y - y)) / 2, width / 2, height / 2));
            widget.path.dataset.rrR = radius;
            const pathData = ModalSVG.roundedRectPathData(x, y, width, height, radius);
            widget.path.setAttribute("d", pathData);
            widget.path.dataset.baseD = pathData;
            this.#layoutRoundRectWidget();
      }

      #endRadiusDrag() {
            if(!this.#roundRect) return;
            this.#roundRect.drag = false;
            this.#flashRadiusLabel();
            this.refreshMeasurements();
            this.updateSavePulse();
      }

      //MARQUEE SELECTION: anything the box touches is selected, shown live while dragging

      #beginMarquee() {
            this.#endMarquee({apply: false});
            const start = {...this.#dragZoomSVG.relativeMouseXY};
            this.selectionRect_mouseDownPos = start;
            this.selectionRect = new TSVGRectangle(this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT"), {
                  x: start.x, y: start.y, width: 0, height: 0,
                  strokeWidth: (1 / this.#dragZoomSVG.scale), stroke: "#1d6fe0", fill: "#3b8bf5", opacity: 0.3
            });
            const rect = this.selectionRect.rect;
            if(rect) {
                  //hover and clicks still reach the shapes under it
                  rect.style.pointerEvents = "none";
                  rect.setAttribute("stroke-dasharray", (5 / this.#dragZoomSVG.scale) + " " + (3 / this.#dragZoomSVG.scale));
            }
            this.#selectCache = new Map();
      }

      /** the marquee follows the mouse; the shapes it touches are highlighted and counted */
      #updateMarquee(event) {
            const start = this.selectionRect_mouseDownPos;
            const mouse = this.#dragZoomSVG.relativeMouseXY;
            const box = {x0: Math.min(start.x, mouse.x), y0: Math.min(start.y, mouse.y), x1: Math.max(start.x, mouse.x), y1: Math.max(start.y, mouse.y)};
            this.selectionRect.setAttribute("x", box.x0);
            this.selectionRect.setAttribute("y", box.y0);
            this.selectionRect.setAttribute("width", box.x1 - box.x0);
            this.selectionRect.setAttribute("height", box.y1 - box.y0);

            //a click (under 4px on screen) is left to the shape's own click-to-toggle
            const scale = this.#dragZoomSVG.scale || 1;
            const isClick = (box.x1 - box.x0) * scale < 4 && (box.y1 - box.y0) * scale < 4;
            const hits = new Set();
            if(!isClick) {
                  for(const element of this.#dragZoomSVG.outerPathElements) {
                        if(this.#marqueeTouches(element, box)) hits.add(element);
                  }
            }
            for(const element of this.#selectPreview) if(!hits.has(element)) element.classList.remove("SVGSelectPreview");
            for(const element of hits) element.classList.add("SVGSelectPreview");
            this.#selectPreview = hits;
            this.#showSelectCount(event, hits.size, isClick);
      }

      #endMarquee({apply}) {
            if(apply) for(const element of this.#selectPreview) element.classList.add("SVGSelected");
            for(const element of this.#selectPreview) element.classList.remove("SVGSelectPreview");
            this.#selectPreview = new Set();
            this.#selectCache = null;
            this.#selectCount?.remove();
            this.#selectCount = null;
            if(this.selectionRect) this.selectionRect.Delete();
            this.selectionRect = null;
      }

      /** a small "3 shapes" bubble beside the pointer while dragging */
      #showSelectCount(event, count, hidden) {
            if(!this.#selectCount) {
                  this.#selectCount = document.createElement("div");
                  this.#selectCount.className = "cd-selcount";
                  this.#svgWorkspaceContainer.appendChild(this.#selectCount);
            }
            const bubble = this.#selectCount;
            const show = !hidden && !!event;
            bubble.style.display = show ? "" : "none";
            if(!show) return;
            const rect = this.#svgWorkspaceContainer.getBoundingClientRect();
            bubble.style.left = (event.clientX - rect.left + 14) + "px";
            bubble.style.top = (event.clientY - rect.top + 14) + "px";
            setTextIfChanged(bubble, count + " shape" + (count === 1 ? "" : "s"));
      }

      /**
       * A shape's place in the drawing's coordinates, cached for the drag: its bounds (from getBBox, cheap) and,
       * only once the box reaches those bounds, its outline rings (outer + holes) sampled as points.
       */
      #shapeEntry(element) {
            let entry = this.#selectCache?.get(element);
            if(entry) return entry;
            let toDrawing = null;
            try {
                  const matrix = this.#dragZoomSVG.svgG.getCTM().inverse().multiply(element.getCTM());
                  if(!matrix.isIdentity) toDrawing = matrix;
            } catch(error) { }
            const map = (x, y) => toDrawing ? new DOMPoint(x, y).matrixTransform(toDrawing) : {x, y};
            let bounds = null;
            try {
                  const b = element.getBBox();
                  const corners = [map(b.x, b.y), map(b.x + b.width, b.y), map(b.x, b.y + b.height), map(b.x + b.width, b.y + b.height)];
                  bounds = {
                        minX: Math.min(...corners.map((c) => c.x)), maxX: Math.max(...corners.map((c) => c.x)),
                        minY: Math.min(...corners.map((c) => c.y)), maxY: Math.max(...corners.map((c) => c.y))
                  };
            } catch(error) { }
            entry = {map, bounds, rings: null};
            this.#selectCache?.set(element, entry);
            return entry;
      }

      #shapeRings(element, entry) {
            if(entry.rings) return entry.rings;
            const sample = (path) => {
                  const points = [];
                  try {
                        const length = path.getTotalLength();
                        const count = Math.max(24, Math.min(400, Math.ceil(length / 2)));
                        for(let i = 0; i <= count; i++) {
                              const point = path.getPointAtLength(length * i / count);
                              const mapped = entry.map(point.x, point.y);
                              points.push([mapped.x, mapped.y]);
                        }
                  } catch(error) { }
                  return points;
            };
            const holes = Array.from(element.parentNode?.querySelectorAll(":scope > .innerPath") || []);
            entry.rings = [sample(element), ...holes.map(sample)].filter((ring) => ring.length > 2);
            return entry.rings;
      }

      /** true when any part of the box is over the shape (its fill, not its holes) or crosses its outline */
      #marqueeTouches(element, box) {
            const entry = this.#shapeEntry(element);
            const b = entry.bounds;
            if(!b || b.maxX < box.x0 || b.minX > box.x1 || b.maxY < box.y0 || b.minY > box.y1) return false;
            //the box holds the whole shape
            if(b.minX >= box.x0 && b.maxX <= box.x1 && b.minY >= box.y0 && b.maxY <= box.y1) return true;
            const rings = this.#shapeRings(element, entry);
            if(!rings.length) return false;
            //an outline (outer or a hole's) crosses or lies in the box
            for(const ring of rings) {
                  for(let i = 1; i < ring.length; i++) {
                        if(ModalSVG.#segmentTouchesBox(ring[i - 1], ring[i], box)) return true;
                  }
            }
            //no outline in the box: it's wholly inside the shape or wholly outside it, so its middle decides
            const middle = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
            if(!ModalSVG.#pointInRing(middle, rings[0])) return false;
            return !rings.slice(1).some((hole) => ModalSVG.#pointInRing(middle, hole));
      }

      static #pointInRing([px, py], ring) {
            let inside = false;
            for(let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
                  const [xi, yi] = ring[i], [xj, yj] = ring[j];
                  if((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
      }

      /** Liang-Barsky: does the segment a-b touch the box */
      static #segmentTouchesBox([ax, ay], [bx, by], box) {
            let t0 = 0, t1 = 1;
            const dx = bx - ax, dy = by - ay;
            for(const [p, q] of [[-dx, ax - box.x0], [dx, box.x1 - ax], [-dy, ay - box.y0], [dy, box.y1 - ay]]) {
                  if(p === 0) {
                        if(q < 0) return false;
                        continue;
                  }
                  const t = q / p;
                  if(p < 0) {
                        if(t > t1) return false;
                        if(t > t0) t0 = t;
                  } else {
                        if(t < t0) return false;
                        if(t < t1) t1 = t;
                  }
            }
            return true;
      }

      async loadPathArea() {
            let loader = new Loader(this.#totalShapeAreas[0]);
            let shapeAreaPolygonGroup = this.#dragZoomSVG.svg.querySelector("#shapeAreaPolygons");
            if(shapeAreaPolygonGroup) {
                  shapeAreaPolygonGroup.remove();
                  console.log("Shape area polygons deleted.");
            }
            console.log("Shape area worker started.");
            this.#isLoadingShapeAreas = true;
            let totalArea = await this.#dragZoomSVG.getTotalPathArea_m2();
            this.#isLoadingShapeAreas = false;
            console.log("Shape area worker finished.");
            $(this.#totalShapeAreas[1]).val(Number.isFinite(totalArea) ? roundNumber(totalArea, 4) : totalArea).change();
            loader.Delete();
            if(this.#pendingShapeAreaPolygonRender || this.#showShapeAreaPolygons?.[1]?.checked) {
                  this.#pendingShapeAreaPolygonRender = false;
                  this.showShapeAreaPolygons();
            }
      }

      loadBoundingRectAreas() {
            let loader = new Loader(this.#totalBoundingRectAreas[0]);
            let totalArea = this.#dragZoomSVG.getTotalBoundingRectAreas_m2();
            $(this.#totalBoundingRectAreas[1]).val(Number.isFinite(totalArea) ? roundNumber(totalArea, 4) : totalArea).change();
            loader.Delete();
      }

      UpdateFromFields() {
            this.#dragZoomSVG.UpdateFromFields();
      }

      hide() {
            this.#closeAddMenu();
            this.#endKnife();
            this.#endMarquee({apply: false});
            if(this.#contextMenuRef) this.#dragZoomSVG?.container?.removeEventListener('contextmenu', this.#contextMenuRef);
            if(this.#keyDownRef) window.removeEventListener('keydown', this.#keyDownRef);
            if(this.#pasteRef) document.removeEventListener("paste", this.#pasteRef);
            closeCustomContextMenu();
            this.#dragZoomSVG.Close();
            //this.returnAllBorrowedFields();
            super.hide();
      }

      buildExportSvgMarkup() {
            if(!this.#dragZoomSVG?.svg) return "";

            let svgClone = this.#dragZoomSVG.svg.cloneNode(true);

            //The exported geometry is final: the scale is baked into the paths, so drop the pre-scale copies that made reopened
            //SVGs fall back to 1x, record the cumulative scale, and fit the viewBox to the artwork.
            svgClone.removeAttribute("data-original-width-mm");
            svgClone.removeAttribute("data-original-height-mm");
            svgClone.querySelectorAll("[data-base-d]").forEach((element) => element.removeAttribute("data-base-d"));
            let previousScale = parseFloat(svgClone.getAttribute("data-tamper-scale")) || 1;
            svgClone.setAttribute("data-tamper-scale", String(roundNumber(previousScale * this.#svgScale, 6)));
            svgClone.setAttribute("data-tamper-normalized", "1");
            let bounds = this.getOverallSvgBounds();
            if(bounds && bounds.width > 0 && bounds.height > 0) {
                  svgClone.setAttribute("viewBox", [bounds.x, bounds.y, bounds.width, bounds.height].map((value) => roundNumber(value, 3)).join(" "));
            }

            let mainGroup = svgClone.querySelector("#mainGcreatedByT");
            if(mainGroup) {
                  // Pan/zoom is a view-state concern and should not be exported as model geometry.
                  mainGroup.setAttribute("transform", "matrix(1 0 0 1 0 0)");
            }

            let overlayGroupIds = ["overallMeasures", "itemMeasures", "shapeAreas", "shapeAreaPolygons", "partAreas", "shapeBoundingRects", "itemPoints", "roundRectWidget", "liveTextGroup", "blankGuide"];
            overlayGroupIds.forEach((groupId) => {
                  let group = svgClone.querySelector(`#${groupId}`);
                  if(group) group.remove();
            });
            //the rounded rectangle edit data only means something in this viewer (the import normaliser moves the artwork)
            svgClone.querySelectorAll("[data-rr-r]").forEach((element) => {
                  for(const name of ["data-rr-x", "data-rr-y", "data-rr-w", "data-rr-h", "data-rr-r"]) element.removeAttribute(name);
            });
            svgClone.querySelectorAll(".SVGSelectPreview").forEach((element) => element.classList.remove("SVGSelectPreview"));
            svgClone.querySelectorAll(".cd-knifeline").forEach((element) => element.remove());

            DragZoomSVG.stripViewOnly(svgClone);
            delete svgClone.__shapeAreaPolygons;

            return svgClone.outerHTML;
      }

      onWindowResize(event) {
            super.onWindowResize(event);
            this.#dragZoomSVG.svgWidth = this.#dragZoomSVG.container.getBoundingClientRect().width;
            this.UpdateFromFields();
      }

      addOverallMeasures() {

            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");

            let newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            newGroup.id = "overallMeasures";

            if(!pathGroup) return console.warn("no pathGroup exists");
            //a blank drawing has nothing to measure yet
            if(!pathGroup.querySelector(".outerPath")) return;

            //Stored drawings (Sheet/Vinyl Join Helper) keep their own per-sheet measures above/left of the shapes - push the overall
            //measures out past them so the two don't overlap. The measured value still comes from the shapes (pathGroup) only.
            let annotationClearance = this.getStoredAnnotationClearance(mainGroup, pathGroup);

            let measures = new TSVGMeasurement(newGroup, {
                  target: pathGroup,
                  direction: "both",
                  sides: ["top", "left"],
                  autoLabel: true,
                  unit: "mm",
                  scale: svg_pixelToMM(1),
                  precision: 2,
                  arrowSize: 10,
                  textOffset: 30,
                  stroke: "#000",
                  lineWidth: 40,
                  fontSize: "240px",
                  tickLength: 300,
                  handleRadius: 8,
                  offsetX: 300 + annotationClearance.left,
                  offsetY: 300 + annotationClearance.top,
                  sideHint: null
            });

            mainGroup.appendChild(newGroup);
      }

      /**
       * How far a stored drawing's own measurement annotations ([data-tsvg-measurement], outside the viewer's overlay groups)
       * reach beyond the shapes on the top and left, plus a margin - 0 when there are none.
       * @returns {{top: number, left: number}} in drawing units
       */
      getStoredAnnotationClearance(mainGroup, pathGroup) {
            let clearance = {top: 0, left: 0};
            let annotations = Array.from(mainGroup.querySelectorAll("[data-tsvg-measurement]")).filter((element) =>
                  !element.closest("#overallMeasures") && !element.closest("#itemMeasures") && !element.parentElement?.closest("[data-tsvg-measurement]"));
            if(annotations.length === 0) return clearance;
            try {
                  let shapesBox = pathGroup.getBBox();
                  let minX = Infinity, minY = Infinity;
                  for(let annotation of annotations) {
                        let box = annotation.getBBox();
                        if(!(box.width > 0 || box.height > 0)) continue;
                        minX = Math.min(minX, box.x);
                        minY = Math.min(minY, box.y);
                  }
                  let margin = 150;
                  if(Number.isFinite(minY) && minY < shapesBox.y) clearance.top = shapesBox.y - minY + margin;
                  if(Number.isFinite(minX) && minX < shapesBox.x) clearance.left = shapesBox.x - minX + margin;
            } catch(error) {
                  console.warn("[TamperScript] couldn't measure stored annotations", error);
            }
            return clearance;
      }

      showOverallMeasures() {
            let elements = this.#dragZoomSVG.svg.querySelector("#overallMeasures");
            if(elements) {
                  $(elements).show();
                  this.#dragZoomSVG.syncScaleFromTransform();
                  return;
            }

            this.addOverallMeasures();
            this.#dragZoomSVG.syncScaleFromTransform();
      }

      hideOverallMeasures() {
            let elements = this.#dragZoomSVG.svg.querySelector("#overallMeasures");
            if(elements) $(elements).hide();
      }

      addElementMeasures(element) {
            if(!element || (!element.classList.contains("outerPath") && !element.classList.contains("innerPath"))) return;
            if(element.closest("#itemMeasures") || element.closest("#overallMeasures")) return;
            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let newGroup = mainGroup.querySelector("#itemMeasures");

            if(!newGroup) {
                  newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  newGroup.id = "itemMeasures";
                  mainGroup.appendChild(newGroup);
            }

            let measures = new TSVGMeasurement(newGroup, {
                  target: element,
                  direction: "both",
                  sides: ["top", "left"],
                  autoLabel: true,
                  unit: "mm",
                  scale: svg_pixelToMM(1),
                  precision: 2,
                  arrowSize: 3,
                  textOffset: 5,
                  stroke: "#000",
                  lineWidth: 8,
                  fontSize: "48px",
                  tickLength: 20,
                  handleRadius: 8,
                  offsetX: 10,
                  offsetY: 10,
                  sideHint: null
            });
      }

      showElementMeasures() {
            let elements = this.#dragZoomSVG.svg.querySelector("#itemMeasures");
            if(elements) {
                  $(elements).show();
                  this.#dragZoomSVG.syncScaleFromTransform();
                  return;
            }

            let pathElements = this.#dragZoomSVG.allPathElements;
            for(let i = 0; i < pathElements.length; i++) {
                  this.addElementMeasures(pathElements[i]);
            }
            this.#dragZoomSVG.syncScaleFromTransform();
      }

      hideElementMeasures() {
            let elements = this.#dragZoomSVG.svg.querySelector("#itemMeasures");
            $(elements).hide();
      }

      showShapeAreas() {
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeAreas");
            if(elements) {
                  $(elements).show();
                  return;
            }

            this.addShapeAreas();
      }

      hideShapeAreas() {
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeAreas");
            $(elements).hide();
      }

      showShapeAreaPolygons() {
            if(this.#isLoadingShapeAreas) {
                  this.#pendingShapeAreaPolygonRender = true;
                  return;
            }
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeAreaPolygons");
            if(elements) {
                  $(elements).show();
                  return;
            }

            this.addShapeAreaPolygons();
      }

      hideShapeAreaPolygons() {
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeAreaPolygons");
            $(elements).hide();
      }

      addShapeAreas() {

            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");

            let svgScale = this.#dragZoomSVG.scale;

            let outerPathElements = this.#dragZoomSVG.outerPathElements;
            let innerPathElements = this.#dragZoomSVG.innerPathElements;

            for(let i = 0; i < outerPathElements.length; i++) {

                  let element = outerPathElements[i];
                  let elementId = element.id;
                  let elementArea = zeroIfNaNNullBlank(element.getAttribute("data-area"));

                  let clientRect = element.getBBox();

                  let childrenArea = 0;
                  for(let j = 0; j < innerPathElements.length; j++) {
                        //if inner path has this element as parent (outer-path)
                        if(innerPathElements[j].getAttribute("data-outerPathParent") == elementId) {
                              childrenArea += zeroIfNaNNullBlank(innerPathElements[j].getAttribute("data-area"));
                        }
                  }

                  let shapeArea = elementArea + childrenArea; //note: positive because children areas are negative already.

                  let scaledBox = {
                        width: clientRect.width,
                        height: clientRect.height,
                        x: clientRect.x,
                        y: clientRect.y
                  };

                  let newGroup = mainGroup.querySelector("#shapeAreas");

                  if(!newGroup) {
                        newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                        newGroup.id = "shapeAreas";
                        mainGroup.appendChild(newGroup);
                  }

                  let text = document.createElementNS("http://www.w3.org/2000/svg", "text");
                  text.innerHTML = roundNumber(shapeArea, 2) + " m2";
                  text.style = "font-size:" + 12 / svgScale + "px;";
                  text.setAttribute('fill', `rgb(206, 206, 206)`);
                  text.setAttribute('text-anchor', "middle");
                  text.setAttribute('dominant-baseline', "middle");
                  text.setAttribute('x', scaledBox.x + (scaledBox.width / 2));
                  text.setAttribute('y', scaledBox.y + (scaledBox.height / 2));

                  newGroup.appendChild(text);

            }
      }

      addShapeAreaPolygons() {
            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let svgScale = this.#dragZoomSVG.scale;
            let polygons = this.#dragZoomSVG.shapeAreaPolygons || [];

            if(!polygons.length) return;

            let newGroup = mainGroup.querySelector("#shapeAreaPolygons");
            if(!newGroup) {
                  newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  newGroup.id = "shapeAreaPolygons";
                  mainGroup.appendChild(newGroup);
            }

            let buildPathData = (polygonPoints) => {
                  if(!polygonPoints || polygonPoints.length < 3) return null;
                  let pathParts = polygonPoints.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`);
                  pathParts.push("Z");
                  return pathParts.join(" ");
            };

            let outerPolygons = polygons.filter((polygon) => !polygon.isInner);

            outerPolygons.forEach((outerPolygon) => {
                  let outerPathData = buildPathData(outerPolygon.points);
                  if(!outerPathData) return;

                  let innerPolygons = polygons.filter((polygon) => polygon.isInner && polygon.outerParentId === outerPolygon.elementId);
                  let innerPathData = innerPolygons.map((polygon) => buildPathData(polygon.points)).filter(Boolean).join(" ");

                  let combinedPathData = innerPathData ? `${outerPathData} ${innerPathData}` : outerPathData;

                  let polygonPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
                  polygonPath.setAttribute("d", combinedPathData);
                  polygonPath.setAttribute("fill-rule", "evenodd");
                  polygonPath.style = `fill:rgb(173, 216, 230);stroke:rgb(70, 130, 180);stroke-width:${1 / svgScale};`;
                  newGroup.appendChild(polygonPath);
            });
            console.log("Shape area polygons created.");
      }

      showPartAreas() {
            let elements = this.#dragZoomSVG.svg.querySelector("#partAreas");
            if(elements) {
                  $(elements).show();
                  return;
            }

            let pathElements = this.#dragZoomSVG.allPathElements;
            for(let i = 0; i < pathElements.length; i++) {
                  this.addPartAreas(pathElements[i]);
            }
      }

      hidePartAreas() {
            let elements = this.#dragZoomSVG.svg.querySelector("#partAreas");
            $(elements).hide();
      }

      addShapeBoundingRect() {
            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");
            let svgScale = this.#dragZoomSVG.scale;

            let outerPathElements = this.#dragZoomSVG.outerPathElements;

            for(let i = 0; i < outerPathElements.length; i++) {
                  let element = outerPathElements[i];
                  let clientRect = element.getBBox();

                  let newGroup = mainGroup.querySelector("#shapeBoundingRects");

                  if(!newGroup) {
                        newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                        newGroup.id = "shapeBoundingRects";
                        mainGroup.appendChild(newGroup);
                  }

                  let boundingRect = new TSVGRectangle(newGroup, {
                        x: clientRect.x,
                        y: clientRect.y,
                        width: clientRect.width,
                        height: clientRect.height,
                        strokeWidth: 1 / svgScale,
                        stroke: "black",
                        fill: "#ddd",
                        opacity: 0.8
                  });
            }
      }

      showShapeBoundingRect() {
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeBoundingRects");
            if(elements) {
                  $(elements).show();
                  return;
            }

            this.addShapeBoundingRect();
      }

      hideShapeBoundingRect() {
            let elements = this.#dragZoomSVG.svg.querySelector("#shapeBoundingRects");
            $(elements).hide();
      }

      addPartAreas(element) {
            if(!element || (!element.classList.contains("outerPath") && !element.classList.contains("innerPath"))) return;
            if(element.closest("#itemMeasures") || element.closest("#overallMeasures")) return;
            let timer = setInterval(function() {next();}, 100);

            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");

            let svgScale = this.#dragZoomSVG.scale;

            //waits for the element to be laid out; gives up after ~10s or if it leaves the page (used to poll forever, e.g. zero-size paths)
            let attemptsLeft = 100;
            let next = () => {
                  if(!element.isConnected || --attemptsLeft <= 0) {
                        clearInterval(timer);
                        return;
                  }
                  let clientRect = element.getBoundingClientRect();
                  if(clientRect.width == 0) return;
                  else clearInterval(timer);

                  //in mm
                  let scaledBox = {
                        width: element.getBoundingClientRect().width / svgScale,
                        height: element.getBoundingClientRect().height / svgScale,
                        x: ((element.getBoundingClientRect().x - pathGroup?.getBoundingClientRect().x || 0) / svgScale),
                        y: ((element.getBoundingClientRect().y - pathGroup?.getBoundingClientRect().y || 0) / svgScale)
                  };

                  let newGroup = mainGroup.querySelector("#partAreas");

                  if(!newGroup) {
                        newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                        newGroup.id = "partAreas";
                        mainGroup.appendChild(newGroup);
                  }

                  let text = document.createElementNS("http://www.w3.org/2000/svg", "text");
                  text.innerHTML = roundNumber(element.getAttribute("data-area"), 2) + " m2";
                  text.style = "font-size:" + 12 / svgScale + "px;";
                  text.setAttribute('fill', `rgb(206, 206, 206)`);
                  text.setAttribute('text-anchor', "middle");
                  text.setAttribute('dominant-baseline', "middle");
                  text.setAttribute('x', scaledBox.x + (scaledBox.width / 2));
                  text.setAttribute('y', scaledBox.y + (scaledBox.height / 2));

                  newGroup.appendChild(text);
            };
      }


      addElementPoints() {

            let mainGroup = this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT");
            let svgScale = this.#dragZoomSVG.scale;

            let newGroup = mainGroup.querySelector("#itemPoints");

            if(!newGroup) {
                  newGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  newGroup.id = "itemPoints";
                  mainGroup.appendChild(newGroup);
            }


            this.#dragZoomSVG.allPathElements.forEach((element) => {

                  let d2 = element.getAttribute("d");

                  let path2 = {
                        type: 'path',
                        d: d2
                  };

                  const points = SVGPoints.toPoints(path2);

                  console.log(points);

                  points.forEach((entry) => {
                        if(!entry.x || !entry.y) return;

                        let circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
                        circle.setAttribute('fill', `rgb(0,0,255)`);
                        circle.setAttribute('r', 1 / svgScale);
                        circle.setAttribute('cx', entry.x);
                        circle.setAttribute('cy', entry.y);

                        newGroup.appendChild(circle);
                  });

            });
      }

      showElementPoints() {
            let elements = this.#dragZoomSVG.svg.querySelector("#itemPoints");
            if(elements) {
                  $(elements).show();
                  return;
            }

            this.addElementPoints();

      }

      hideElementPoints() {
            let elements = this.#dragZoomSVG.svg.querySelector("#itemPoints");
            $(elements).hide();
      }

      toggleTool(tool) {
            this.setCurrentTool(this.currentTool === tool ? "null" : tool);
      }

      updateToolButtonStates() {
            let buttons = [
                  {tool: "Selection Tool", button: this.#selectionToolButton},
                  {tool: "Delete Tool", button: this.#deleteToolButton},
                  {tool: "Grab Tool", button: this.#grabToolButton},
                  {tool: "Knife Tool", button: this.#knifeToolButton},
                  {tool: "Text Tool", button: this.#textToolButton}
            ];
            const addTool = ModalSVG.ADD_TOOLS.find((entry) => entry.tool === this.currentTool);
            if(this.#addToolButton) {
                  this.#addToolButton.toggleAttribute("data-active", !!addTool);
                  //shows the shape being drawn, or + when none
                  const glyph = this.#addToolButton.querySelector(".cd-addglyph");
                  if(glyph) glyph.innerHTML = addTool ? ModalSVG.#iconSvg(addTool.icon) : "";
                  this.#addToolButton.title = addTool ? "Drawing: " + addTool.label + " (hold for other shapes, click to stop)" : "Hold to add a shape";
            }

            buttons.forEach((entry) => {
                  if(!entry.button) return;
                  entry.button.toggleAttribute("data-active", this.currentTool === entry.tool);
            });
      }

      updateDragRectanglePreview(mousePos) {
            if(!this.#drawRectanglePreview || !this.#drawRectangleMouseDownPos) return;

            let distX = mousePos.x - this.#drawRectangleMouseDownPos.x;
            let distY = mousePos.y - this.#drawRectangleMouseDownPos.y;

            this.#drawRectanglePreview.setAttribute("x", distX >= 0 ? this.#drawRectangleMouseDownPos.x : mousePos.x);
            this.#drawRectanglePreview.setAttribute("y", distY >= 0 ? this.#drawRectangleMouseDownPos.y : mousePos.y);
            this.#drawRectanglePreview.setAttribute("width", Math.abs(distX));
            this.#drawRectanglePreview.setAttribute("height", Math.abs(distY));
      }

      finalizeDrawRectanglePreview() {
            if(!this.#drawRectanglePreview) return;

            let width = parseFloat(this.#drawRectanglePreview.getAttribute("width")) || 0;
            let height = parseFloat(this.#drawRectanglePreview.getAttribute("height")) || 0;
            if(width <= 0 || height <= 0) {
                  this.#drawRectanglePreview.Delete();
            } else {
                  this.commitDrawnRectangle(
                        parseFloat(this.#drawRectanglePreview.getAttribute("x")) || 0,
                        parseFloat(this.#drawRectanglePreview.getAttribute("y")) || 0,
                        width,
                        height
                  );
                  this.#drawRectanglePreview.Delete();
            }

            this.#drawRectanglePreview = null;
            this.#drawRectangleMouseDownPos = null;
      }

      updateDragCirclePreview(mousePos) {
            if(!this.#drawCirclePreview || !this.#drawCircleMouseDownPos) return;

            let distX = mousePos.x - this.#drawCircleMouseDownPos.x;
            let distY = mousePos.y - this.#drawCircleMouseDownPos.y;
            let size = Math.max(Math.abs(distX), Math.abs(distY));
            let finalX = distX >= 0 ? this.#drawCircleMouseDownPos.x : this.#drawCircleMouseDownPos.x - size;
            let finalY = distY >= 0 ? this.#drawCircleMouseDownPos.y : this.#drawCircleMouseDownPos.y - size;

            this.#drawCirclePreview.setAttribute("x", finalX);
            this.#drawCirclePreview.setAttribute("y", finalY);
            this.#drawCirclePreview.setAttribute("width", size);
            this.#drawCirclePreview.setAttribute("height", size);
      }

      finalizeDrawCirclePreview() {
            if(!this.#drawCirclePreview) return;

            let width = parseFloat(this.#drawCirclePreview.getAttribute("width")) || 0;
            let height = parseFloat(this.#drawCirclePreview.getAttribute("height")) || 0;
            if(width <= 0 || height <= 0) {
                  this.#drawCirclePreview.Delete();
            } else {
                  this.commitDrawnCircle(
                        parseFloat(this.#drawCirclePreview.getAttribute("x")) || 0,
                        parseFloat(this.#drawCirclePreview.getAttribute("y")) || 0,
                        width
                  );
                  this.#drawCirclePreview.Delete();
            }

            this.#drawCirclePreview = null;
            this.#drawCircleMouseDownPos = null;
      }

      beginGrabShape(shapeElement) {
            if(!shapeElement) return false;
            let shapeGroup = shapeElement.parentNode;
            if(!shapeGroup) return false;

            this.#grabShapeTarget = shapeGroup;
            this.#grabStartMousePos = {...this.#dragZoomSVG.relativeMouseXY};
            this.#grabOriginalPathData = Array.from(shapeGroup.querySelectorAll("path")).map((pathElement) => ({
                  element: pathElement,
                  d: pathElement.getAttribute("d") || ""
            }));
            return true;
      }

      updateGrabShape(mousePos) {
            if(!this.#grabShapeTarget || !this.#grabStartMousePos || !this.#grabOriginalPathData?.length) return;

            let deltaX = mousePos.x - this.#grabStartMousePos.x;
            let deltaY = mousePos.y - this.#grabStartMousePos.y;
            this.#grabDelta = {x: deltaX, y: deltaY};

            this.#grabOriginalPathData.forEach((entry) => {
                  if(!entry.d) return;
                  try {
                        let translatedPath = new SVGPathCommander(entry.d)
                              .transform({translate: [deltaX, deltaY]})
                              .toString();
                        entry.element.setAttribute("d", translatedPath);
                  } catch(error) {
                        console.warn("Unable to translate grabbed shape.", error);
                  }
            });
      }

      finalizeGrabShape() {
            if(this.#grabOriginalPathData?.length) {
                  this.#grabOriginalPathData.forEach((entry) => {
                        entry.element.dataset.baseD = entry.element.getAttribute("d") || entry.d;
                        //a moved rounded rectangle keeps its radius handle
                        if(this.#grabDelta && entry.element.dataset.rrR !== undefined) {
                              entry.element.dataset.rrX = Number(entry.element.dataset.rrX) + this.#grabDelta.x;
                              entry.element.dataset.rrY = Number(entry.element.dataset.rrY) + this.#grabDelta.y;
                        }
                  });
                  this.#layoutRoundRectWidget();
                  this.refreshMeasurements();
                  this.updateSavePulse();
            }

            this.#grabShapeTarget = null;
            this.#grabStartMousePos = null;
            this.#grabOriginalPathData = null;
            this.#grabDelta = null;
      }

      deleteSelectedShapes() {
            let groupsToDelete = new Set();
            this.#dragZoomSVG.allPathElements.forEach((element) => {
                  if(element.classList.contains("SVGSelected") && element.parentNode) groupsToDelete.add(element.parentNode);
            });

            if(groupsToDelete.size === 0) return;

            groupsToDelete.forEach((group) => {
                  this.#dragZoomSVG.deleteElement(group);
            });

            this.refreshMeasurements();
            this.updateSavePulse();
            closeCustomContextMenu();
      }

      createRectanglePathData(x, y, width, height) {
            return `M ${x} ${y} L ${x + width} ${y} L ${x + width} ${y + height} L ${x} ${y + height} Z`;
      }

      createCirclePathData(x, y, size) {
            let radius = size / 2;
            let centerX = x + radius;
            let centerY = y + radius;
            return `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 1 0 ${centerX + radius} ${centerY} A ${radius} ${radius} 0 1 0 ${centerX - radius} ${centerY} Z`;
      }

      commitDrawnRectangle(x, y, width, height) {
            return this.#commitShapePath(this.createRectanglePathData(x, y, width, height));
      }

      commitDrawnCircle(x, y, size) {
            return this.#commitShapePath(this.createCirclePathData(x, y, size));
      }

      /** adds a drawn shape (one outer path in its own group in #pathGroup) and returns the path */
      #commitShapePath(pathData) {
            let pathGroup = this.#dragZoomSVG.svg.querySelector("#pathGroup");
            if(!pathGroup) {
                  pathGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  pathGroup.id = "pathGroup";
                  this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT")?.appendChild(pathGroup);
            }

            let newPathGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            newPathGroup.id = "newPathGroup";

            let outerPathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");

            outerPathElement.setAttribute("d", pathData);
            outerPathElement.dataset.baseD = pathData;
            outerPathElement.className.baseVal = "outerPath";
            outerPathElement.id = generateUniqueID("outerPath-");
            outerPathElement.setAttribute("data-area", "0");
            outerPathElement.setAttribute("fill", "#fffffe");
            outerPathElement.setAttribute("stroke", "black");
            outerPathElement.setAttribute("stroke-width", `${1 / this.#dragZoomSVG.scale}`);
            outerPathElement.setAttribute("opacity", "1");

            newPathGroup.appendChild(outerPathElement);
            pathGroup.appendChild(newPathGroup);

            this.#dragZoomSVG.initPathElement(outerPathElement);
            this.#dragZoomSVG.refreshElementStyles();
            this.refreshMeasurements();
            this.updateSavePulse();
            return outerPathElement;
      }

      getContextTargetShape(event) {
            let targetPath = event.target?.closest?.("path");
            if(!targetPath) return null;
            if(targetPath.classList.contains("outerPath")) return targetPath;
            if(targetPath.classList.contains("innerPath")) return targetPath.parentNode?.querySelector?.(".outerPath") || null;
            return null;
      }

      parseColorToHex(colorValue) {
            if(!colorValue) return "#fffffe";
            let value = String(colorValue).trim();
            if(/^#([0-9a-f]{3}){1,2}$/i.test(value)) {
                  if(value.length === 4) {
                        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`.toLowerCase();
                  }
                  return value.toLowerCase();
            }

            let rgbMatch = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
            if(!rgbMatch) return "#fffffe";

            let rgbToHex = (component) => Math.max(0, Math.min(255, parseInt(component, 10))).toString(16).padStart(2, "0");
            return `#${rgbToHex(rgbMatch[1])}${rgbToHex(rgbMatch[2])}${rgbToHex(rgbMatch[3])}`;
      }

      getShapeFillHex(shapeElement) {
            return this.parseColorToHex(shapeElement.style.fill || shapeElement.getAttribute("fill") || window.getComputedStyle(shapeElement)?.fill || "#fffffe");
      }

      applyShapeFill(shapeElement, fillHex) {
            if(!shapeElement) return;
            let outerPath = shapeElement.classList.contains("outerPath") ? shapeElement : shapeElement.parentNode?.querySelector?.(".outerPath");
            if(!outerPath) return;

            outerPath.setAttribute("fill", fillHex);
            outerPath.style.fill = fillHex;
            this.updateSavePulse();
      }

      scaleShapeGroupToSize(shapeElement, targetWidth, targetHeight) {
            if(!shapeElement) return;

            let shapeGroup = shapeElement.parentNode;
            if(!shapeGroup?.getBBox) return;

            let boundingBox;
            try {
                  boundingBox = shapeGroup.getBBox();
            } catch(error) {
                  console.warn("Unable to get shape bounds for resizing.", error);
                  return;
            }

            if(!boundingBox || boundingBox.width <= 0 || boundingBox.height <= 0) return;

            if(!this.#resizeElements(Array.from(shapeGroup.querySelectorAll("path")), boundingBox, targetWidth, targetHeight)) return;

            this.refreshMeasurements();
            this.#updateSizeSection({force: true});
            this.updateSavePulse();
      }

      handleKeyDown(event) {
            const targetTag = (event.target && event.target.tagName) ? event.target.tagName.toLowerCase() : "";
            if(["input", "textarea", "select"].includes(targetTag) || event.target?.isContentEditable) return;

            //point to point: Enter closes, Escape drops it, Backspace/Delete takes the last point off
            if(this.#draw?.kind === "pen") {
                  if(event.key === "Enter") this.#finishPen();
                  else if(event.key === "Escape") this.#cancelDraw();
                  else if(event.key === "Backspace" || event.key === "Delete") {
                        this.#draw.points.pop();
                        if(!this.#draw.points.length) this.#cancelDraw();
                        else this.#renderDraw();
                  } else return;
                  event.preventDefault();
                  return;
            }

            if(event.key !== "Delete" && event.key !== "Backspace") return;

            let selectedShapeExists = Array.from(this.#dragZoomSVG.allPathElements).some((element) => element.classList.contains("SVGSelected"));
            if(!selectedShapeExists) return;

            event.preventDefault();
            this.deleteSelectedShapes();
      }

      async handleContextMenu(event) {
            let targetShape = this.getContextTargetShape(event);
            if(!targetShape) return;

            event.preventDefault();
            this.#dragZoomSVG.updateMouseXY(event);

            const shapeGroup = targetShape.parentNode;
            const shapeBounds = shapeGroup?.getBBox?.() || targetShape.getBBox();

            if(!customContextMenuContainer) initCustomContextMenu();
            setFieldHidden(false, customContextMenuContainer);
            customContextMenuContainer.style.left = event.pageX + "px";
            customContextMenuContainer.style.top = event.pageY + "px";

            removeAllChildrenFromParent(customContextMenuContainer);
            const containerPanel = document.createElement('div');
            containerPanel.style = "padding:0px;display:flex;flex-direction:column;gap:6px;color:white;background-color:" + COLOUR.DarkGrey + ";width:100%;box-shadow:0 4px 12px rgba(0,0,0,0.8);position:relative;cursor:default;user-select:none;padding-top:15px;";
            let dragOffset = {x: 0, y: 0};
            const dragHandle = document.createElement('div');
            dragHandle.innerText = "☰";
            dragHandle.style = "position:absolute;left:5px;top:5px;cursor:grab;color:white;font-size:18px;";
            dragHandle.onmousedown = (e) => {
                  e.preventDefault();
                  dragHandle.style.cursor = "grabbing";
                  dragOffset = {x: e.clientX - customContextMenuContainer.offsetLeft, y: e.clientY - customContextMenuContainer.offsetTop};
                  const move = (ev) => {
                        customContextMenuContainer.style.left = (ev.clientX - dragOffset.x) + "px";
                        customContextMenuContainer.style.top = (ev.clientY - dragOffset.y) + "px";
                  };
                  const up = () => {
                        document.removeEventListener('mousemove', move);
                        document.removeEventListener('mouseup', up);
                        dragHandle.style.cursor = "grab";
                  };
                  document.addEventListener('mousemove', move);
                  document.addEventListener('mouseup', up);
            };
            containerPanel.appendChild(dragHandle);

            let outsideHandler;
            const closeBtn = createButton("X", "background-color:red;width:26px;height:26px;position:absolute;top:6px;right:6px;margin:0px;min-height:26px;border:0px;font-weight:bold;font-size:14px;", () => {
                  if(outsideHandler) document.removeEventListener('mousedown', outsideHandler, true);
                  closeCustomContextMenu();
            });
            containerPanel.appendChild(closeBtn);

            const panel = document.createElement('div');
            panel.style = "padding:10px;display:flex;flex-direction:column;gap:6px;color:white;";

            const title = createText("Shape Options", "color:white;font-weight:bold;margin:0;");
            panel.appendChild(title);

            const widthField = createInput_Infield("Width", roundNumber(svg_pixelToMM(shapeBounds.width), 1), "box-shadow: black 4px 6px 20px 0px;width:calc(100% - 10px);", () => {
                  let nextWidth = parseFloat(widthField[1].value);
                  let nextHeight = parseFloat(heightField[1].value);
                  if(!Number.isFinite(nextWidth) || !Number.isFinite(nextHeight)) return;
                  this.scaleShapeGroupToSize(targetShape, nextWidth, nextHeight);
            }, null, false, 1, {postfix: "mm"});
            widthField[1].setAttribute("min", "0");
            widthField[1].style.width = "calc(100% - 0px)";

            const heightField = createInput_Infield("Height", roundNumber(svg_pixelToMM(shapeBounds.height), 1), "box-shadow: black 4px 6px 20px 0px;width:calc(100% - 10px);", () => {
                  let nextWidth = parseFloat(widthField[1].value);
                  let nextHeight = parseFloat(heightField[1].value);
                  if(!Number.isFinite(nextWidth) || !Number.isFinite(nextHeight)) return;
                  this.scaleShapeGroupToSize(targetShape, nextWidth, nextHeight);
            }, null, false, 1, {postfix: "mm"});
            heightField[1].setAttribute("min", "0");
            heightField[1].style.width = "calc(100% - 0px)";

            const colorRow = document.createElement("div");
            colorRow.style = "display:flex;align-items:center;gap:8px;margin:5px 0px;";
            const colorLabel = createText("Fill Colour", "color:white;margin:0;min-width:80px;");
            const colorInput = document.createElement("input");
            colorInput.type = "color";
            colorInput.value = this.getShapeFillHex(targetShape);
            colorInput.style = "width:48px;height:32px;padding:0;border:0;background:none;cursor:pointer;";
            colorInput.addEventListener("input", () => {
                  this.applyShapeFill(targetShape, colorInput.value);
            });
            colorRow.appendChild(colorLabel);
            colorRow.appendChild(colorInput);

            const eyeDropperBtn = createButton("Eye Dropper", "width:calc(100% - 10px);margin:5px;", async () => {
                  if(typeof EyeDropper === "undefined") {
                        alert("EyeDropper API is not available in this browser.");
                        return;
                  }
                  try {
                        const eyeDropper = new EyeDropper();
                        const result = await eyeDropper.open();
                        if(result?.sRGBHex) {
                              colorInput.value = result.sRGBHex;
                              this.applyShapeFill(targetShape, result.sRGBHex);
                        }
                  } catch(error) {
                        console.warn("EyeDropper cancelled or failed.", error);
                  }
            });
            if(typeof EyeDropper === "undefined") eyeDropperBtn.disabled = true;

            const deleteBtn = createButton("Delete", "background-color:red;border-color:red;width:calc(100% - 10px);margin:5px;", () => {
                  Array.from(shapeGroup?.querySelectorAll?.(".outerPath, .innerPath") || []).forEach((element) => {
                        element.classList.add("SVGSelected");
                  });
                  this.deleteSelectedShapes();
            });

            panel.appendChild(widthField[0]);
            panel.appendChild(heightField[0]);
            panel.appendChild(colorRow);
            panel.appendChild(eyeDropperBtn);
            panel.appendChild(deleteBtn);

            containerPanel.appendChild(panel);
            customContextMenuContainer.appendChild(containerPanel);

            const rectBounds = customContextMenuContainer.getBoundingClientRect();
            let top = rectBounds.top;
            let left = rectBounds.left;
            if(rectBounds.bottom > window.innerHeight) top = Math.max(0, window.innerHeight - rectBounds.height - 10);
            if(rectBounds.right > window.innerWidth) left = Math.max(0, window.innerWidth - rectBounds.width - 10);
            customContextMenuContainer.style.top = `${top}px`;
            customContextMenuContainer.style.left = `${left}px`;

            outsideHandler = (ev) => {
                  if(customContextMenuContainer && !customContextMenuContainer.contains(ev.target)) {
                        closeCustomContextMenu();
                        document.removeEventListener('mousedown', outsideHandler, true);
                  }
            };
            document.addEventListener('mousedown', outsideHandler, true);
      }

      setCurrentTool(tool) {
            if(this.currentTool === "Selection Tool") this.#endMarquee({apply: false});
            if(this.currentTool === "Rectangle Tool") {
                  this.finalizeDrawRectanglePreview();
            }
            if(this.currentTool === "Rounded Rectangle Tool") {
                  this.#finalizeRoundRectPreview();
                  if(tool !== "Rounded Rectangle Tool") this.#clearRoundRectWidget();
            }
            if(this.currentTool === "Circle Tool") {
                  this.finalizeDrawCirclePreview();
            }
            if(this.currentTool === "Square Tool") {
                  this.#finalizeSquarePreview();
            }
            if(this.currentTool === "Pen Tool") this.#finishPen();
            if(this.currentTool === "Freehand Tool") this.#cancelDraw();
            if(ModalSVG.ADD_TOOLS.some((entry) => entry.tool === tool)) this.#lastAddTool = tool;
            if(this.currentTool === "Knife Tool") this.#endKnife();
            if(this.currentTool === "Text Tool" && tool !== "Text Tool") {
                  this.#finishText();
                  if(this.#textSection) this.#textSection.style.display = "none";
            }
            if(tool === "Text Tool" && this.#textSection) this.#textSection.style.display = "";
            if(this.#dragZoomSVG?.svg) this.#dragZoomSVG.svg.style.cursor = tool === "Text Tool" ? "text" : ["Knife Tool", "Freehand Tool", "Pen Tool"].includes(tool) ? "crosshair" : "";
            if(this.currentTool === "Grab Tool") {
                  this.finalizeGrabShape();
            }
            this.#activeTool = tool;
            this.updateToolButtonStates();
            this.refreshMeasurements();
            this.updateTools("Tool Selected");
      }

      updateTools(state, event) {
            switch(this.#activeTool) {
                  case "Selection Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#beginMarquee();
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding && this.selectionRect) this.#updateMarquee(event);
                        } else if(state == "Mouse Up") {
                              if(this.selectionRect) this.#updateMarquee(event);
                              this.#endMarquee({apply: true});
                        }
                        break;
                  case "Rectangle Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              this.#drawRectangleMouseDownPos = {...this.#dragZoomSVG.relativeMouseXY};

                              this.#drawRectanglePreview = new TSVGRectangle(this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT"), {
                                    x: this.#drawRectangleMouseDownPos.x,
                                    y: this.#drawRectangleMouseDownPos.y,
                                    width: 0,
                                    height: 0,
                                    strokeWidth: (1 / this.#dragZoomSVG.scale),
                                    stroke: "black",
                                    fill: "#fffffe",
                                    opacity: 0.5
                              });
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) {
                                    this.updateDragRectanglePreview(this.#dragZoomSVG.relativeMouseXY);
                              }
                        } else if(state == "Mouse Up") {
                              this.updateDragRectanglePreview(this.#dragZoomSVG.relativeMouseXY);
                              this.finalizeDrawRectanglePreview();
                        }
                        break;
                  case "Knife Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#beginKnife();
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) this.#updateKnife();
                        } else if(state == "Mouse Up") {
                              this.#updateKnife();
                              this.#endKnife({apply: true});
                        }
                        break;
                  case "Freehand Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#startDraw("freehand");
                              this.#extendFreehand();
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) this.#extendFreehand();
                        } else if(state == "Mouse Up") {
                              this.#extendFreehand();
                              this.#finishFreehand();
                        }
                        break;
                  case "Pen Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#penClick();
                        } else if(state == "Mouse Move") {
                              if(this.#draw?.kind === "pen") {
                                    this.#draw.hover = {...this.#dragZoomSVG.relativeMouseXY};
                                    this.#renderDraw();
                              }
                        }
                        break;
                  case "Text Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#placeText(event);
                        }
                        break;
                  case "Square Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              this.#beginDrawPreview("square");
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) this.updateDragCirclePreview(this.#dragZoomSVG.relativeMouseXY);
                        } else if(state == "Mouse Up") {
                              this.updateDragCirclePreview(this.#dragZoomSVG.relativeMouseXY);
                              this.#finalizeSquarePreview();
                        }
                        break;
                  case "Rounded Rectangle Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              if(event && event.button !== 0) break;
                              //the radius handle, or an existing rounded rectangle (shows its handle), or draw a new one
                              if(event?.target?.closest?.("[data-rr-handle]")) {
                                    this.#beginRadiusDrag();
                              } else if(event?.target?.dataset?.rrR !== undefined) {
                                    this.#showRoundRectWidget(event.target, {showLabel: true});
                              } else {
                                    this.#beginDrawPreview("rectangle");
                              }
                        } else if(state == "Mouse Move") {
                              if(!this.#dragZoomSVG.isHolding) break;
                              if(this.#roundRect?.drag) this.#updateRadiusDrag();
                              else this.updateDragRectanglePreview(this.#dragZoomSVG.relativeMouseXY);
                        } else if(state == "Mouse Up") {
                              if(this.#roundRect?.drag) {
                                    this.#endRadiusDrag();
                              } else if(this.#drawRectanglePreview) {
                                    this.updateDragRectanglePreview(this.#dragZoomSVG.relativeMouseXY);
                                    this.#finalizeRoundRectPreview();
                              }
                        }
                        break;
                  case "Circle Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              this.#drawCircleMouseDownPos = {...this.#dragZoomSVG.relativeMouseXY};

                              this.#drawCirclePreview = new TSVGRectangle(this.#dragZoomSVG.svg.querySelector("#mainGcreatedByT"), {
                                    x: this.#drawCircleMouseDownPos.x,
                                    y: this.#drawCircleMouseDownPos.y,
                                    width: 0,
                                    height: 0,
                                    strokeWidth: (1 / this.#dragZoomSVG.scale),
                                    stroke: "black",
                                    fill: "#fffffe",
                                    opacity: 0.5
                              });
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) {
                                    this.updateDragCirclePreview(this.#dragZoomSVG.relativeMouseXY);
                              }
                        } else if(state == "Mouse Up") {
                              this.updateDragCirclePreview(this.#dragZoomSVG.relativeMouseXY);
                              this.finalizeDrawCirclePreview();
                        }
                        break;
                  case "Grab Tool":
                        this.#dragZoomSVG.allowPanning = false;

                        if(state == "Mouse Down") {
                              let targetShape = event ? this.getContextTargetShape(event) : null;
                              if(targetShape) {
                                    //a grabbed shape becomes selected (and stays selected after the move)
                                    targetShape.classList.add("SVGSelected");
                                    this.beginGrabShape(targetShape);
                              }
                        } else if(state == "Mouse Move") {
                              if(this.#dragZoomSVG.isHolding) {
                                    this.updateGrabShape(this.#dragZoomSVG.relativeMouseXY);
                              }
                        } else if(state == "Mouse Up") {
                              this.updateGrabShape(this.#dragZoomSVG.relativeMouseXY);
                              this.finalizeGrabShape();
                        }
                        break;
                  case "Delete Tool":
                        this.deleteSelectedShapes();
                        break;

                  default:
                        this.#dragZoomSVG.allowPanning = true;
                        break;
            }
      }

      /**Overrides DragZoomSVG onMouseUpdate*/
      onMouseUpdate = (updateFrom, event) => {
            if(event && Number.isFinite(event.clientX)) this.#lastPointer = {x: event.clientX, y: event.clientY};
            this.#trackBackgroundClick(updateFrom, event);
            this.updateTools(updateFrom, event);
      };

      #backgroundPress = null;
      /** tools where a click on empty drawing deselects everything (the drawing tools and Text add things on a click instead) */
      static #DESELECT_TOOLS = new Set(["null", null, undefined, "Selection Tool", "Grab Tool", "Knife Tool", "Delete Tool"]);

      /** a left click (no drag) on the background - not on a shape; a hole counts as background - deselects every shape */
      #trackBackgroundClick(state, event) {
            if(state === "Mouse Down") {
                  const target = event?.target;
                  const onShape = !!target?.closest?.(".outerPath, #roundRectWidget, .tsvg-livetext");
                  this.#backgroundPress = event && event.button === 0 && !onShape ? {x: event.clientX, y: event.clientY} : null;
            } else if(state === "Mouse Up") {
                  const press = this.#backgroundPress;
                  this.#backgroundPress = null;
                  if(!press || !event || !ModalSVG.#DESELECT_TOOLS.has(this.currentTool)) return;
                  if(Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
                  this.#dragZoomSVG?.svg?.querySelectorAll(".SVGSelected").forEach((element) => element.classList.remove("SVGSelected"));
            }
      }

      parseSvgLength(value) {
            if(!value) return null;
            let match = String(value).trim().match(/^([0-9]*\.?[0-9]+)([a-z%]*)$/i);
            if(!match) return null;
            return {value: parseFloat(match[1]), unit: match[2] || ""};
      }

      getSvgBaseSize(svgText) {
            let svgElement = null;
            if(svgText) {
                  try {
                        svgElement = svg_makeFromString(svgText);
                  } catch(error) {
                        console.warn("Unable to parse SVG text for base size.");
                  }
            }

            if(!svgElement) svgElement = this.#dragZoomSVG?.svg;
            if(!svgElement) return null;

            let widthData = this.parseSvgLength(svgElement.getAttribute("width"));
            let heightData = this.parseSvgLength(svgElement.getAttribute("height"));

            if(!widthData || !heightData) {
                  let viewBox = svgElement.getAttribute("viewBox");
                  if(viewBox) {
                        let viewBoxParts = viewBox.split(/[\s,]+/).map((entry) => parseFloat(entry)).filter((entry) => !Number.isNaN(entry));
                        if(viewBoxParts.length === 4) {
                              widthData = widthData || {value: viewBoxParts[2], unit: "px"};
                              heightData = heightData || {value: viewBoxParts[3], unit: "px"};
                        }
                  }
            }

            if(!widthData || !heightData) return null;

            return {
                  width: widthData.value,
                  height: heightData.value,
                  widthUnit: widthData.unit,
                  heightUnit: heightData.unit
            };
      }

      getOverallSvgBounds() {
            if(!this.#dragZoomSVG?.svg) return null;
            let target = this.#dragZoomSVG.svg.querySelector("#pathGroup") || this.#dragZoomSVG.svgG || this.#dragZoomSVG.svg;
            if(!target?.getBBox) return null;
            try {
                  return target.getBBox();
            } catch(error) {
                  console.warn("Unable to get SVG bounds.", error);
                  return null;
            }
      }

      applyOriginalBoundsToSvgElement(svgElement) {
            if(!svgElement || !this.#originalBoundsMm) return;
            svgElement.setAttribute("data-original-width-mm", this.#originalBoundsMm.width);
            svgElement.setAttribute("data-original-height-mm", this.#originalBoundsMm.height);
      }

      /** Size of the geometry as opened ("Width/Height Should Be" scale from it). Stale data-original-*-mm from older saves is ignored -
       * it described the pre-scale artwork, so the calculated scale came out relative to the wrong size. */
      cacheOriginalBounds() {
            if(this.#originalBoundsMm) return;
            let bounds = this.getOverallSvgBounds();
            if(!bounds || bounds.width <= 0 || bounds.height <= 0) return;
            this.#originalBoundsMm = {
                  width: svg_pixelToMM(bounds.width),
                  height: svg_pixelToMM(bounds.height)
            };
      }

      updateCalculatedScaleFields() {
            this.#updateCalculatedScaleFields();
            //Apply only shows once there's a scale to apply
            if(this.#applyCalculatedScaleButton) {
                  const hasScale = /^Calculated Scale: [0-9.]/.test(this.#calculatedScaleText?.textContent || "") && Number.isFinite(this.#calculatedScaleValue) && this.#calculatedScaleValue > 0;
                  this.#applyCalculatedScaleButton.style.display = hasScale ? "" : "none";
            }
      }

      #updateCalculatedScaleFields() {
            if(!this.#widthShouldBeField || !this.#heightShouldBeField || !this.#calculatedScaleText) return;
            if(!this.#originalBoundsMm) this.cacheOriginalBounds();
            let boundsWidthMm = this.#originalBoundsMm?.width;
            let boundsHeightMm = this.#originalBoundsMm?.height;
            if(!boundsWidthMm || !boundsHeightMm) {
                  this.#calculatedScaleText.innerText = "Calculated Scale: --";
                  this.#calculatedScaleValue = 1;
                  return;
            }

            let widthValue = parseFloat(this.#widthShouldBeField[1].value);
            let heightValue = parseFloat(this.#heightShouldBeField[1].value);

            let widthScale = Number.isFinite(widthValue) ? widthValue / boundsWidthMm : null;
            let heightScale = Number.isFinite(heightValue) ? heightValue / boundsHeightMm : null;

            if(Number.isFinite(widthScale) && Number.isFinite(heightScale)) {
                  this.#calculatedScaleValue = roundNumber((widthScale + heightScale) / 2, 6);
                  this.#calculatedScaleText.innerText = `Calculated Scale: ${this.#calculatedScaleValue} (W ${roundNumber(widthScale, 6)} / H ${roundNumber(heightScale, 6)})`;
                  return;
            }

            if(Number.isFinite(widthScale)) {
                  this.#calculatedScaleValue = roundNumber(widthScale, 6);
                  this.#calculatedScaleText.innerText = `Calculated Scale: ${this.#calculatedScaleValue}`;
                  return;
            }

            if(Number.isFinite(heightScale)) {
                  this.#calculatedScaleValue = roundNumber(heightScale, 6);
                  this.#calculatedScaleText.innerText = `Calculated Scale: ${this.#calculatedScaleValue}`;
                  return;
            }

            this.#calculatedScaleText.innerText = "Calculated Scale: --";
            this.#calculatedScaleValue = 1;
      }

      updateSvgScaleFromField() {
            if(this.#isUpdatingSvgScale) return;
            let scaleValue = parseFloat(this.#svgScaleField[1].value);
            if(!Number.isFinite(scaleValue) || scaleValue <= 0) scaleValue = 1;
            this.#isUpdatingSvgScale = true;
            this.#svgScaleField[1].value = scaleValue;
            this.#isUpdatingSvgScale = false;
            this.applySvgScale(scaleValue);
      }

      applySvgScale(scaleValue) {
            //rescaled paths no longer match the rounded rectangle edit data: they stay as drawn, without the radius handle
            if(scaleValue !== this.#svgScale) {
                  this.#clearRoundRectWidget();
                  this.#dragZoomSVG?.svg?.querySelectorAll("[data-rr-r]").forEach((element) => {
                        for(const name of ["rrX", "rrY", "rrW", "rrH", "rrR"]) delete element.dataset[name];
                  });
            }
            this.#svgScale = scaleValue;
            let shapeAreaPolygonGroup = this.#dragZoomSVG?.svg?.querySelector("#shapeAreaPolygons");
            if(shapeAreaPolygonGroup) shapeAreaPolygonGroup.remove();
            this.scaleSvgPaths(scaleValue);
            if(this.#svgBaseSize && this.#dragZoomSVG?.svg) {
                  let width = roundNumber(this.#svgBaseSize.width * scaleValue, 6);
                  let height = roundNumber(this.#svgBaseSize.height * scaleValue, 6);
            }
            this.#dragZoomSVG.refreshElementStyles();
            this.refreshMeasurements();
            this.fitToSvgBounds();
            this.updateSavePulse();
            this.updateCalculatedScaleFields();
      }

      updateSavePulse() {
            if(!this.#f_saveSVG) return;
            if(this.#svgScale !== 1) {
                  this.#f_saveSVG.classList.add("urgentPulse");
                  return;
            }
            this.#f_saveSVG.classList.remove("urgentPulse");
      }

      resetBasePathDataToCurrentGeometry() {
            if(!this.#dragZoomSVG) return;
            this.#dragZoomSVG.allPathElements.forEach((element) => {
                  element.dataset.baseD = element.getAttribute("d") || "";
            });
      }

      cacheOriginalPathData() {
            if(!this.#dragZoomSVG) return;
            this.#dragZoomSVG.allPathElements.forEach((element) => {
                  if(!element.dataset.baseD) {
                        element.dataset.baseD = element.getAttribute("d") || "";
                  }
            });
      }

      normalizeSvgPathData(pathData) {
            if(!pathData) return null;
            let trimmedPathData = String(pathData).trim();
            if(!trimmedPathData || trimmedPathData.toLowerCase() === "z") return null;

            let normalizedPathData = trimmedPathData
                  .replace(/([Zz])(?:\s*[Zz])+/g, "$1")
                  .replace(/([Zz])\s*(?=[+-]?\d|\.)/g, "$1 M");

            if(!/^[Mm]/.test(normalizedPathData)) {
                  if(/^[+-]?\d|\./.test(normalizedPathData)) {
                        normalizedPathData = `M${normalizedPathData}`;
                  } else {
                        return null;
                  }
            }

            return normalizedPathData;
      }

      scaleSvgPaths(scaleValue) {
            this.cacheOriginalPathData();
            this.#dragZoomSVG.allPathElements.forEach((element) => {
                  let baseD = element.dataset.baseD;
                  if(!baseD) return;
                  let normalizedPathData = this.normalizeSvgPathData(baseD);
                  if(!normalizedPathData) return;
                  try {
                        let scaledPath = new SVGPathCommander(normalizedPathData)
                              .transform({scale: scaleValue})
                              .toString();
                        element.setAttribute("d", scaledPath);
                  } catch(error) {
                        console.warn("Unable to scale SVG path.", error);
                  }
            });
      }

      refreshMeasurements() {
            this.#dragZoomSVG.syncScaleFromTransform();
            if(this.#totalPathLength) {
                  $(this.#totalPathLength[1]).val(roundNumber(this.#dragZoomSVG.totalPathLengths, 1)).change();
            }

            let groupsToRemove = ["overallMeasures", "itemMeasures", "shapeAreas", "shapeAreaPolygons", "partAreas", "shapeBoundingRects", "itemPoints"];
            groupsToRemove.forEach((groupId) => {
                  let group = this.#dragZoomSVG.svg.querySelector(`#${groupId}`);
                  if(group) group.remove();
            });

            this.loadPathArea();
            this.loadBoundingRectAreas();

            if(this.#showOverallMeasures?.[1]?.checked) this.showOverallMeasures();
            if(this.#showIndividualMeasures?.[1]?.checked) this.showElementMeasures();
            if(this.#showIndividualAreas?.[1]?.checked) this.showPartAreas();
            if(this.#showShapeAreas?.[1]?.checked) this.showShapeAreas();
            if(this.#showShapeAreaPolygons?.[1]?.checked) this.showShapeAreaPolygons();
            if(this.#showShapeBoundingRect?.[1]?.checked) this.showShapeBoundingRect();
            if(this.#showPoints?.[1]?.checked) this.showElementPoints();
            this.#dragZoomSVG.syncScaleFromTransform();
            this.#updateSvgSummary();
      }

      fitToSvgBounds() {
            if(!this.#dragZoomSVG?.svg) return;
            this.fitView();
      }

      scheduleInitialFitToSvgBounds() {
            let fitAttempts = [0, 40, 120];
            fitAttempts.forEach((delay) => {
                  setTimeout(() => {
                        if(!this.#dragZoomSVG?.svg || !this.#dragZoomSVG?.container?.isConnected) return;
                        let containerRect = this.#dragZoomSVG.container.getBoundingClientRect();
                        if(containerRect.width <= 0 || containerRect.height <= 0) return;
                        this.fitToSvgBounds();
                  }, delay);
            });
      }

      /** Always opens at 1x: the SVG's geometry is already final (import scale and earlier saves are baked in). The scale used last
       * in the session used to be applied to whatever SVG opened next - including part previews - showing them at the wrong size. */
      applySavedControlSettings() {
            this.#svgScale = 1;
            if(this.#svgScaleField?.[1]) {
                  this.#isUpdatingSvgScale = true;
                  this.#svgScaleField[1].value = this.#svgScale;
                  this.#isUpdatingSvgScale = false;
            }
            this.applySvgScale(this.#svgScale);
      }

}
