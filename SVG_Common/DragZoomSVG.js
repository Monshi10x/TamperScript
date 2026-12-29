/**
 * @see https://github.com/timmywil/panzoom/ - Archive
 * @see https://github.com/anvaka/panzoom/blob/main/README.md - main panzoom library
 * @see https://github.com/thednp/svg-path-commander
 */
class DragZoomSVG {
      /*
                         
      Variables         */
      #scale = 0.3;
      #scrollSpeed = 0.2;
      #measurementOffset_Small = 10;
      #measurementOffset_Large = 50;
      #textOffset = 5;
      #holding = false;
      #shapePress = null;
      #allowPanning = true;
      #allowZoom = true;
      supportedSVGTypes = ['rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'path', 'text'];

      /**
       * @summary mouse X,Y position relative to SVG Container
       */
      #mouseXY = {x: 0, y: 0};
      /**
       * @summary mouse X,Y position relative to scaled/translated SVG
       */
      #relativeMouseXY = {x: 0, y: 0};
      #panZoomInstance;
      #addOverallMeasure = true;
      #totalPathArea = 0;
      #measurementElements = [];
      #areaElements = [];
      #shapeAreaPolygons = [];
      #scaleMeasurementsWithScale = false;
      #convertShapesToPaths;

      /*
                        
      Fields            */
      #f_svg;
      #f_container;
      #f_mouseMoveRef;
      #f_mouseUpRef;
      #f_mouseDownRef;
      #f_svgG;
      /*
                        
      Getter            */
      get scale() {return this.#scale;}
      get svg() {return this.#f_svg;}
      get svgG() {return this.#f_svgG;}
      set svgWidth(width) {this.#f_svg.width.baseVal.value = width;}
      get svgWidth() {return this.#f_svg.width.baseVal.value;}
      set svgHeight(height) {this.#f_svg.height.baseVal.value = height;}
      get svgHeight() {return this.#f_svg.height.baseVal.value;}
      get totalPathLengths() {
            let totalPathLength = 0;

            let paths = this.allPathElements;
            for(let i = 0; i < paths.length; i++) {
                  totalPathLength += svg_getPathLength_mm(paths[i]);
            }

            return totalPathLength;
      }
      get allPathElements() {return this.#f_svgG.querySelectorAll(".outerPath, .innerPath");}
      get outerPathElements() {return this.#f_svgG.getElementsByClassName("outerPath");}
      get innerPathElements() {return this.#f_svgG.getElementsByClassName("innerPath");}
      get allowPanning() {return this.#allowPanning;}
      get allowZoom() {return this.#allowZoom;}
      get relativeMouseXY() {return this.#relativeMouseXY;}
      get isHolding() {return this.#holding;}
      get svgFile() {return DragZoomSVG.stripViewOnly(this.#f_svg.cloneNode(true)).outerHTML;}
      get container() {return this.#f_container;}
      get shapeAreaPolygons() {return this.#shapeAreaPolygons;}

      get unscaledSVGString() {
            let svgClone = DragZoomSVG.stripViewOnly(this.svg.cloneNode(true));
            let group = svgClone.getElementById("mainGcreatedByT");
            if(group) {
                  group.setAttribute('transform', `matrix(${svg_mmToPixel(1)} 0 0 ${svg_mmToPixel(1)} 0 0)`);
            }

            return svgClone.outerHTML;
      }
      get panZoomInstance() {return this.#panZoomInstance;}
      /*
                        
      Setter            */
      set scale(value) {this.#scale = value;}
      set allowPanning(value) {this.#allowPanning = value;}
      set allowZoom(value) {this.#allowZoom = value;}
      set unscaledSVGString(svgMarkup) {
            if(typeof svgMarkup !== "string" || svgMarkup.trim().length === 0) {
                  console.warn("Unable to set unscaledSVGString: input was empty");
                  return;
            }

            const parser = new DOMParser();
            const parsedDoc = parser.parseFromString(svgMarkup, "image/svg+xml");
            const parserError = parsedDoc.querySelector("parsererror");
            if(parserError) {
                  console.warn("Unable to set unscaledSVGString: invalid SVG markup");
                  return;
            }

            const parsedSvg = parsedDoc.querySelector("svg");
            if(!parsedSvg) {
                  console.warn("Unable to set unscaledSVGString: missing <svg> root");
                  return;
            }

            const parsedGroup = parsedSvg.querySelector("#mainGcreatedByT");
            if(parsedGroup) {
                  parsedGroup.setAttribute("transform", "matrix(1 0 0 1 0 0)");
            }

            this.#f_svg.innerHTML = parsedSvg.innerHTML;
            this.#f_svgG = this.#f_svg.querySelector("#mainGcreatedByT");

            if(!this.#f_svgG) {
                  this.#f_svgG = document.createElementNS("http://www.w3.org/2000/svg", "g");
                  this.#f_svgG.id = "mainGcreatedByT";
                  while(this.#f_svg.firstChild) {
                        this.#f_svgG.appendChild(this.#f_svg.firstChild);
                  }
                  this.#f_svg.appendChild(this.#f_svgG);
            }

            setTimeout(() => {
                  this.centerAndFitSVGContent(this.svg, this.#f_svgG, this.#panZoomInstance);
            }, 1);
      }
      /*
                        
      Start             */
      constructor(svgWidth = "calc(100%)", svgHeight = "500px", svgText = "", parentToAppendTo, options = {}) {
            const defaultOptions = {
                  convertShapesToPaths: true,
                  splitCompoundPaths: true,
                  scaleStrokeOnScroll: true,
                  scaleFontOnScroll: true,
                  defaultStrokeWidth: 1,
                  defaultFontSize: 16,
                  overrideCssStyles: "",
                  //true: a click on a shape only adds it to the selection (Shift/Ctrl-click takes it off); false: a click toggles it
                  clickAddsToSelection: false
            };

            this.options = {...defaultOptions, ...options};

            let _this = this;

            this.#f_container = document.createElement("div");
            this.#f_container.innerHTML = svgText || '<?xml version="1.0" encoding="UTF-8"?><svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" width="1980.32mm" height="1186.57mm" viewBox="0 0 5613.5 3363.5"><g id="mainGcreatedByT" transform="matrix(1 0 0 1 0 0)"></g></svg>';
            this.#f_container.style = "display: block;float: left;;overflow:hidden;width:" + svgWidth + ";height:" + svgHeight;//outline:1px solid black
            this.#f_container.style.cssText += options.overrideCssStyles;
            console.log("width:" + svgWidth + ";height:" + svgHeight + ";");

            this.#f_container.className = "svgContainerDiv";
            if(parentToAppendTo) parentToAppendTo.appendChild(this.#f_container);

            this.#f_svg = this.#f_container.querySelector("svg");
            this.#f_svg.setAttribute("width", 'calc(100%)');
            this.#f_svg.setAttribute("height", 'calc(100%)');
            this.#f_svg.setAttribute("data-scaleStrokeOnScroll", this.options.scaleStrokeOnScroll);
            this.#f_svg.style.cssText += ";background-color:white;";

            this.#f_svgG = this.#f_svg.querySelector("#mainGcreatedByT");
            //Add mainGcreatedByT Group if not already
            if(!this.#f_svgG) {
                  console.log("creating new group");
                  this.#f_svgG = document.createElementNS('http://www.w3.org/2000/svg', "g");
                  this.#f_svgG.id = "mainGcreatedByT";
                  let numChildren = this.#f_svg.children.length;
                  for(let i = 0; i < numChildren; i++) {
                        this.#f_svgG.appendChild(this.#f_svg.children[0]);
                  }
                  this.#f_svg.appendChild(this.#f_svgG);
            }

            this.#panZoomInstance = panzoom(this.#f_svgG, {
                  zoomSpeed: this.#scrollSpeed,
                  initialZoom: _this.#scale,
                  beforeMouseDown: function(e) {
                        return !_this.onBeforeMouseDown(e);
                  },
                  beforeWheel: function(e) {
                        return !_this.onBeforeWheel(e);
                  }
            });
            this.#panZoomInstance.on('zoom', (e) => {
                  this.onZoom(e);
            });

            //Fired when any transformation has happened
            this.#panZoomInstance.on('transform', (e) => {
                  this.onTransform(e);
            });

            if(options.convertShapesToPaths) svg_convertShapesToPaths(this.#f_svgG);
            if(options.splitCompoundPaths) svg_formatCompoundPaths(this.#f_svg);

            //this.#scale = this.#panZoomInstance.getTransform().scale;

            this.initSVGStyles();
            this.#watchHoles();

            this.#f_mouseUpRef = (e) => this.onMouseUp(e);//necessary for removeEventListener
            this.#f_mouseDownRef = (e) => this.onMouseDown(e);//necessary for removeEventListener
            //~60fps
            let lastMove = 0;
            this.#f_mouseMoveRef = (e) => {
                  if(Date.now() - lastMove > 16) {
                        this.onMouseMove(e);
                        lastMove = Date.now();
                  }
            };

            this.#f_svg.addEventListener('mousedown', this.#f_mouseDownRef);
            window.addEventListener('mousemove', this.#f_mouseMoveRef);
            window.addEventListener('mouseup', this.#f_mouseUpRef);

            this.#f_container.onmouseover = (e) => this.onHoverEnter(e);
            this.#f_container.onmouseout = (e) => this.onHoverExit(e);

            setTimeout(() => {
                  this.centerAndFitSVGContent(this.svg, this.#f_svgG, this.#panZoomInstance);
            }, 1);
      }

      /**
       * 
       * @param {*} svg 
       * @param {*} elementToFit 
       * @param {*} panzoomInstance 
       * @param {*} margin 
       * @description arguments are optional and will default otherwise
       */
      centerAndFitSVGContent(svg, elementToFit, panzoomInstance, margin = 40) {
            //defaults:
            if(svg == null) svg = this.svg;
            if(elementToFit == null) elementToFit = this.#f_svgG;
            if(panzoomInstance == null) panzoomInstance = this.#panZoomInstance;

            const bbox = elementToFit.getBBox();
            const containerRect = svg.getBoundingClientRect();

            if(bbox.width <= 0 || bbox.height <= 0) return console.warn("elementToFix width || height <=0");

            const availableWidth = containerRect.width - margin * 2;
            const availableHeight = containerRect.height - margin * 2;
            if(!Number.isFinite(availableWidth) || !Number.isFinite(availableHeight) || availableWidth <= 0 || availableHeight <= 0) {
                  return console.warn("Unable to fit SVG: container size is not ready");
            }

            const scaleX = availableWidth / bbox.width;
            const scaleY = availableHeight / bbox.height;
            const scale = Math.min(scaleX, scaleY);
            if(!Number.isFinite(scale) || scale <= 0) {
                  return console.warn("Unable to fit SVG: invalid scale", scale);
            }

            const scaledWidth = bbox.width * scale;
            const scaledHeight = bbox.height * scale;

            const dx = (containerRect.width - scaledWidth) / 2 - bbox.x * scale;
            const dy = (containerRect.height - scaledHeight) / 2 - bbox.y * scale;
            if(!Number.isFinite(dx) || !Number.isFinite(dy)) {
                  return console.warn("Unable to fit SVG: invalid translation", {dx, dy});
            }

            panzoomInstance.moveTo(0, 0);
            panzoomInstance.zoomAbs(0, 0, scale);
            panzoomInstance.moveTo(dx, dy);
      }

      Close() {
            this.#holeObserver?.disconnect();
            this.#holeObserver = null;
            this.#f_svg.removeEventListener('mousedown', this.#f_mouseDownRef);
            window.removeEventListener('mousemove', this.#f_mouseMoveRef);
            window.removeEventListener('mouseup', this.#f_mouseUpRef);

            this.#f_container.onmouseover = null;
            this.#f_container.onmouseout = null;
            this.#panZoomInstance?.dispose();
            this.deleteElement(this.#f_container);
      }

      onHoverEnter(e) {
            //this.#f_container.style.outlineColor = COLOUR.Blue;
      }

      onHoverExit(e) {
            //this.#f_container.style.outlineColor = COLOUR.Black;
      }

      onMouseDown(e) {
            e.preventDefault();

            this.updateMouseXY(e);

            this.#f_svg.style.cursor = "grabbing";
            this.#holding = true;

            this.onMouseUpdate("Mouse Down", e);
      }

      onMouseMove(e) {
            e.preventDefault();

            this.updateMouseXY(e);

            this.onMouseUpdate("Mouse Move", e);
      }

      onMouseUp(e) {
            this.updateMouseXY(e);

            this.#f_svg.style.cursor = "auto";
            this.#holding = false;

            this.onMouseUpdate("Mouse Up", e);
      }

      onBeforeMouseDown(e) {
            if(!this.#allowPanning) return false;
            else return true;
      }

      onBeforeWheel(e) {
            if(!this.#allowZoom) return false;
            else return true;
      }

      onZoom() {
            this.syncScaleFromTransform();
      }

      syncScaleFromTransform() {
            this.#scale = this.#panZoomInstance.getTransform().scale;
            this.refreshElementStyles();
      }

      refreshElementStyles() {
            let allElements = this.#f_svgG.querySelectorAll(this.supportedSVGTypes.join(", "));
            allElements.forEach(el => {
                  //typed text keeps its real size (ModalSVG's Text tool)
                  if(el.classList?.contains("tsvg-livetext")) return;
                  if(this.options.scaleStrokeOnScroll) el.style.strokeWidth = `${(el.dataset.tsvgStroke ?? this.options.defaultStrokeWidth) / this.#scale}`;
                  if(this.options.scaleFontOnScroll) el.style.fontSize = `${this.options.defaultFontSize / this.#scale}px`;
                  if(el.hasAttribute("data-tsvg-room")) this.#fitLines(el);
            });
      }

      /** An info label (data-tsvg-room = the width and height it has, a <tspan> for each line): only the lines there's room for show, in the middle */
      #fitLines(text) {
            const [width, height] = text.getAttribute("data-tsvg-room").split(" ").map(size => size * this.#scale), size = this.options.defaultFontSize, shown = [];
            [...text.children].forEach(line => {
                  const fits = (shown.length + 1) * size * 1.25 <= height && line.textContent.length * size * 0.56 + 6 <= width;
                  line.style.display = fits ? "" : "none";
                  if(fits) shown.push(line);
            });
            shown.forEach((line, i) => line.setAttribute("dy", i ? "1.25em" : -(shown.length - 1) * 0.625 + "em"));
      }

      async getTotalPathArea_m2() {
            let totalArea = await svg_getTotalPathArea_m2(this.svg, no);
            this.#shapeAreaPolygons = this.svg.__shapeAreaPolygons || [];
            return totalArea;
      }

      getTotalBoundingRectAreas_m2() {
            return svg_getTotalBoundingRectAreas_m2(this.outerPathElements, no);
      }

      parseColorChannels(colorValue) {
            if(!colorValue) return null;
            let rgbMatch = String(colorValue).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
            if(rgbMatch) {
                  return {
                        r: parseInt(rgbMatch[1], 10),
                        g: parseInt(rgbMatch[2], 10),
                        b: parseInt(rgbMatch[3], 10)
                  };
            }

            let hexMatch = String(colorValue).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
            if(!hexMatch) return null;
            let hex = hexMatch[1];
            if(hex.length === 3) hex = `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
            return {
                  r: parseInt(hex.slice(0, 2), 16),
                  g: parseInt(hex.slice(2, 4), 16),
                  b: parseInt(hex.slice(4, 6), 16)
            };
      }

      colorChannelsToHex(channels) {
            if(!channels) return "#fffffe";
            let toHex = (value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
            return `#${toHex(channels.r)}${toHex(channels.g)}${toHex(channels.b)}`;
      }

      getElementFillChannels(element) {
            let fillValue = element.style.fill || element.getAttribute("fill") || window.getComputedStyle(element)?.fill || "#fffffe";
            return this.parseColorChannels(fillValue) || {r: 255, g: 255, b: 254};
      }

      getHoverFillForElement(element) {
            let channels = this.getElementFillChannels(element);
            let luminance = ((0.2126 * channels.r) + (0.7152 * channels.g) + (0.0722 * channels.b)) / 255;
            let adjustTowards = (target, amount) => ({
                  r: channels.r + (target - channels.r) * amount,
                  g: channels.g + (target - channels.g) * amount,
                  b: channels.b + (target - channels.b) * amount
            });

            if(luminance < 0.35) return this.colorChannelsToHex(adjustTowards(255, 0.28));
            if(luminance > 0.72) return this.colorChannelsToHex(adjustTowards(0, 0.18));
            return this.colorChannelsToHex(adjustTowards(255, 0.14));
      }

      initPathElement(element) {
            if(!element || element.__tmPathInitialised === true) return;
            //measurement annotations (stored per-sheet sizes) aren't shapes: no hover/select, so tools can't act on them
            if(svg_isMeasurementAnnotation(element)) return;

            element.__tmPathInitialised = true;
            if(element.dataset?.tmPathInitialised) {
                  delete element.dataset.tmPathInitialised;
            }
            element.setAttribute('stroke-miterlimit', `0`);

            element.addEventListener("mouseover", () => {
                  if(element.classList.contains("innerPath")) return;
                  element.classList.add("SVGHover");
                  element.dataset.previousHoverFill = element.style.fill || element.getAttribute("fill") || window.getComputedStyle(element)?.fill || "#fffffe";
                  element.style.fill = this.getHoverFillForElement(element);
            });
            element.addEventListener("mouseout", () => {
                  if(element.classList.contains("innerPath")) return;
                  element.classList.remove("SVGHover");
                  if(element.dataset.previousHoverFill) {
                        element.style.fill = element.dataset.previousHoverFill;
                  } else {
                        element.style.removeProperty("fill");
                  }
                  delete element.dataset.previousHoverFill;
            });
            element.addEventListener("mousedown", (event) => {
                  if(event.button === 0) this.#shapePress = {x: event.clientX, y: event.clientY};
            });
            element.addEventListener("mouseup", (event) => {
                  if(event.button !== 0) return;
                  if(element.classList.contains("innerPath")) return;
                  const press = this.#shapePress;
                  this.#shapePress = null;
                  //only a click changes the selection: dragging a shape (moving it) or panning over one leaves it as it was
                  if(!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
                  if(this.options.clickAddsToSelection && !(event.shiftKey || event.ctrlKey || event.metaKey)) element.classList.add("SVGSelected");
                  else element.classList.toggle("SVGSelected");
            });
      }

      //HOLES: a split compound path keeps its holes as .innerPath shapes filled #fffffe (that's what's stored and calculated on).
      //The viewer draws them see-through instead: each outer shape gets a mask cutting its holes out, and the holes are drawn
      //unfilled (CSS on svg.tsvg-holemasks). View only: stripViewOnly() takes it all out again when the SVG is read back.

      #holeObserver = null;
      static #maskCount = 0;

      /** removes what the viewer adds for display (hole masks) from an svg element, usually a clone; returns it */
      static stripViewOnly(svgElement) {
            if(!svgElement?.querySelector) return svgElement;
            svgElement.querySelector("#tsvgHoleMasks")?.remove();
            svgElement.querySelectorAll("[data-tsvg-holemask]").forEach((element) => {
                  element.removeAttribute("mask");
                  element.removeAttribute("data-tsvg-holemask");
            });
            svgElement.classList?.remove("tsvg-holemasks");
            if(svgElement.getAttribute("class") === "") svgElement.removeAttribute("class");
            return svgElement;
      }

      /** rebuilds the hole masks when shapes change (moved, scaled, added, deleted) */
      #watchHoles() {
            this.refreshHoleMasks();
            if(typeof MutationObserver === "undefined" || !this.#f_svgG) return;
            this.#holeObserver?.disconnect();
            const isShape = (node) => node.nodeType === 1 && (node.matches?.(".outerPath, .innerPath, #newPathGroup, #pathGroup") || node.querySelector?.(".innerPath"));
            this.#holeObserver = new MutationObserver((mutations) => {
                  const shapesChanged = mutations.some((mutation) => mutation.type === "attributes"
                        ? mutation.target.classList?.contains("innerPath") || mutation.target.classList?.contains("outerPath")
                        : [...mutation.addedNodes, ...mutation.removedNodes].some(isShape));
                  if(shapesChanged) this.refreshHoleMasks();
            });
            this.#holeObserver.observe(this.#f_svgG, {subtree: true, childList: true, attributes: true, attributeFilter: ["d", "transform"]});
      }

      refreshHoleMasks() {
            const svg = this.#f_svg, group = this.#f_svgG;
            if(!svg || !group) return;
            DragZoomSVG.stripViewOnly(svg);
            const holes = Array.from(group.querySelectorAll(".innerPath"));
            if(!holes.length) return;
            const ns = "http://www.w3.org/2000/svg";
            //holes per outer shape: by data-outerPathParent, else every outer shape beside it
            const holesByOuter = new Map();
            for(const hole of holes) {
                  const parentId = hole.getAttribute("data-outerPathParent");
                  const parent = hole.parentNode;
                  let outers = [];
                  if(parentId && parent) outers = Array.from(parent.children).filter((child) => child.id === parentId && child.classList.contains("outerPath"));
                  if(!outers.length && parent) outers = Array.from(parent.children).filter((child) => child.classList?.contains("outerPath"));
                  for(const outer of outers) {
                        if(!holesByOuter.has(outer)) holesByOuter.set(outer, []);
                        holesByOuter.get(outer).push(hole);
                  }
            }
            if(!holesByOuter.size) return;
            const defs = document.createElementNS(ns, "defs");
            defs.id = "tsvgHoleMasks";
            const big = ["-10000000", "-10000000", "20000000", "20000000"];
            for(const [outer, outerHoles] of holesByOuter) {
                  const mask = document.createElementNS(ns, "mask");
                  const id = "tsvgHoleMask" + (++DragZoomSVG.#maskCount);
                  mask.id = id;
                  mask.setAttribute("maskUnits", "userSpaceOnUse");
                  ["x", "y", "width", "height"].forEach((name, index) => mask.setAttribute(name, big[index]));
                  const rect = document.createElementNS(ns, "rect");
                  ["x", "y", "width", "height"].forEach((name, index) => rect.setAttribute(name, big[index]));
                  rect.setAttribute("fill", "#fff");
                  mask.appendChild(rect);
                  for(const hole of outerHoles) {
                        const cut = document.createElementNS(ns, "path");
                        cut.setAttribute("d", hole.getAttribute("d") || "");
                        //the mask is in the outer shape's coordinates: only a transform of the hole's own (not shared) is added
                        const holeTransform = hole.getAttribute("transform");
                        if(holeTransform && holeTransform !== outer.getAttribute("transform")) cut.setAttribute("transform", holeTransform);
                        cut.setAttribute("fill", "#000");
                        mask.appendChild(cut);
                  }
                  defs.appendChild(mask);
                  outer.setAttribute("mask", "url(#" + id + ")");
                  outer.setAttribute("data-tsvg-holemask", "1");
            }
            svg.insertBefore(defs, svg.firstChild);
            svg.classList.add("tsvg-holemasks");
      }

      initSVGStyles() {
            let svgElements = this.#f_svg.getElementsByTagName("path");

            [...svgElements].forEach((element) => {
                  this.initPathElement(element);
            });
      }

      updateMouseXY(e) {
            this.#mouseXY = {
                  x: e.clientX - this.#f_svg.getBoundingClientRect().x,
                  y: e.clientY - this.#f_svg.getBoundingClientRect().y
            };
            this.#relativeMouseXY = {
                  x: ((this.#mouseXY.x - this.#panZoomInstance.getTransform().x) / this.scale),
                  y: ((this.#mouseXY.y - this.#panZoomInstance.getTransform().y) / this.scale)
            };
      }

      UpdateFromFields() { }

      deleteElement(element) {
            deleteElement(element);

            this.UpdateFromFields();
      }

      show() {
            if(this.#f_container) this.#f_container.style.display = "block";
      }

      hide() {
            if(this.#f_container) this.#f_container.style.display = "none";
      }

      toggleShow() {
            if(!this.#f_container) return;

            toggle(this.#f_container.style.display == "none", () => {this.show();}, () => {this.hide();});
      }

      /*overrideable*/onMouseUpdate(updateFrom, event) { }

      /*overrideable*/onTransform(e) { }

}
