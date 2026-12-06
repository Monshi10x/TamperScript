var applyCtxScale = false;
function drawRect(ctx, xOffset, yOffset, width, height, originPoint, colour, lineWidth) {
      var localXOffset = xOffset;
      var localYOffset = yOffset;
      if(!originPoint) originPoint = "TL";
      switch(originPoint) {
            case "TL":
                  //do nothing
                  break;
            case "T":
                  localXOffset -= (width / 2);
                  break;
            case "TR":
                  localXOffset -= width;
                  break;
            case "R":
                  localXOffset -= width;
                  localYOffset -= (height / 2);
                  break;
            case "BR":
                  localXOffset -= width;
                  localYOffset -= height;
                  break;
            case "B":
                  localXOffset -= (width / 2);
                  localYOffset -= height;
                  break;
            case "BL":
                  localYOffset -= height;
                  break;
            case "L":
                  localYOffset -= (height / 2);
                  break;
            case "M":
                  localXOffset -= (width / 2);
                  localYOffset -= (height / 2);
                  break;
            default:
                  alert("error");
                  break;
      }
      ctx.beginPath();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = colour;
      ctx.lineWidth = lineWidth;
      ctx.rect(localXOffset, localYOffset, width, height);
      ctx.stroke();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = 'black';
}

function drawFillRect(ctx, xOffset, yOffset, width, height, originPoint, colour, transparency) {
      var localXOffset = xOffset;
      var localYOffset = yOffset;
      if(!originPoint) originPoint = "TL";
      switch(originPoint) {
            case "TL":
                  //do nothing
                  break;
            case "T":
                  localXOffset -= (width / 2);
                  break;
            case "TR":
                  localXOffset -= width;
                  break;
            case "R":
                  localXOffset -= width;
                  localYOffset -= (height / 2);
                  break;
            case "BR":
                  localXOffset -= width;
                  localYOffset -= height;
                  break;
            case "B":
                  localXOffset -= (width / 2);
                  localYOffset -= height;
                  break;
            case "BL":
                  localYOffset -= height;
                  break;
            case "L":
                  localYOffset -= (height / 2);
                  break;
            case "M":
                  localXOffset -= (width / 2);
                  localYOffset -= (height / 2);
                  break;
            default:
                  break;
      }
      ctx.beginPath();
      ctx.globalAlpha = transparency;
      ctx.fillStyle = colour;
      ctx.fillRect(localXOffset, localYOffset, width, height);
      //reset back to default colour, stroke, transparency
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = 'black';
      ctx.stroke();
}

function drawText(ctx, xOffset, yOffset, height, originPoint, text, colour) {
      var localXOffset = xOffset;
      var localYOffset = yOffset;

      var initialFont = ctx.font;
      var intialFillColour = ctx.fillStyle;
      ctx.font = height + "px Arial Bold";
      ctx.fillStyle = colour;
      ctx.textBaseline = "hanging";
      var width = ctx.measureText(text).width;

      if(!originPoint) originPoint = "TL";
      switch(originPoint) {
            case "TL":
                  //do nothing
                  break;
            case "T":
                  localXOffset -= (width / 2);
                  break;
            case "TR":
                  localXOffset -= width;
                  break;
            case "R":
                  localXOffset -= width;
                  localYOffset -= (height / 2);
                  break;
            case "BR":
                  localXOffset -= width;
                  localYOffset -= height;
                  break;
            case "B":
                  localXOffset -= (width / 2);
                  localYOffset -= height;
                  break;
            case "BL":
                  localYOffset -= height;
                  break;
            case "L":
                  localYOffset -= (height / 2);
                  break;
            case "M":
                  localXOffset -= (width / 2);
                  localYOffset -= (height / 2);
                  break;
            default:
                  alert("error");
                  break;
      }
      ctx.beginPath();
      ctx.fillText(text, localXOffset, localYOffset);
      ctx.stroke();
      ctx.font = initialFont;
      ctx.fillStyle = intialFillColour;
}

function drawMeasurement(ctx, xOffset, yOffset, width, height, text, isTopBottom, textOriginPoint) {
      ctx.beginPath();
      ctx.moveTo(xOffset, yOffset);
      ctx.lineTo(xOffset + width, yOffset + height);
      ctx.stroke();
      if(isTopBottom) {
            ctx.moveTo(xOffset, yOffset - 50);
            ctx.lineTo(xOffset, yOffset + 50);
            ctx.stroke();
            ctx.moveTo(xOffset + 20, yOffset - 30);
            ctx.lineTo(xOffset - 20, yOffset + 30);
            ctx.stroke();
            ctx.moveTo(xOffset + width, yOffset - 50);
            ctx.lineTo(xOffset + width, yOffset + 50);
            ctx.stroke();
            ctx.moveTo(xOffset + width + 20, yOffset - 30);
            ctx.lineTo(xOffset + width - 20, yOffset + 30);
            ctx.stroke();
      }
      else {
            ctx.moveTo(xOffset - 50, yOffset);
            ctx.lineTo(xOffset + 50, yOffset);
            ctx.stroke();
            ctx.moveTo(xOffset - 30, yOffset + 20);
            ctx.lineTo(xOffset + 30, yOffset - 20);
            ctx.stroke();
            ctx.moveTo(xOffset - 50, yOffset + height);
            ctx.lineTo(xOffset + 50, yOffset + height);
            ctx.stroke();
            ctx.moveTo(xOffset - 30, yOffset + height + 20);
            ctx.lineTo(xOffset + 30, yOffset + height - 20);
            ctx.stroke();
      }

      var widthOffset = (width == 0 ? 0 : width / 2);
      var heightOffset = (height == 0 ? 0 : height / 2);
      drawText(ctx, xOffset + widthOffset, yOffset + heightOffset, 80, textOriginPoint, text, 'black');
      // ctx.font = "80px Arial";
      //ctx.fillText(parseFloat(leg.legWidth*2+frame.frameWidth_SideA-tframeOffsetX*2)+"mm", xOffset+(leg.legWidth*2+frame.frameWidth_SideA)/2+measurementTextOffset+tframeOffsetX, yOffset+measurementOffset-measurementTextOffset+minYOffset);


}

function drawMeasurement_Verbose(ctx, xOffset, yOffset, width, height, measurementOrigin, text, textSize, colour, lineWidth, crossScale, offsetFromShape, isTopBottom, textOriginPoint, scalesWithCanvas = false, canvasScale = 1) {

      if(scalesWithCanvas === false) {
            textSize = textSize / canvasScale;
            lineWidth = lineWidth / canvasScale;
            crossScale = crossScale / canvasScale;
            offsetFromShape = offsetFromShape / canvasScale;
      }

      ctx.beginPath();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = colour;
      ctx.lineWidth = lineWidth;

      var widthOffset; //= (width == 0 ? offsetFromShape : width / 2);
      var heightOffset; //= (height == 0 ? offsetFromShape : height / 2);

      switch(measurementOrigin) {
            case "T":
                  xOffset += 0;
                  yOffset -= offsetFromShape;
                  break;
            case "L":
                  xOffset -= offsetFromShape;
                  yOffset += 0;
                  break;
            case "B":
                  xOffset += 0;
                  yOffset += offsetFromShape;
                  break;
            case "R":
                  xOffset += offsetFromShape;
                  yOffset += 0;
                  break;
      }



      ctx.moveTo(xOffset, yOffset);
      ctx.lineTo(xOffset + width, yOffset + height);
      ctx.stroke();

      if(isTopBottom) {
            ctx.moveTo(xOffset, yOffset - 50 * crossScale);
            ctx.lineTo(xOffset, yOffset + 50 * crossScale);
            ctx.stroke();
            ctx.moveTo(xOffset + 20 * crossScale, yOffset - 30 * crossScale);
            ctx.lineTo(xOffset - 20 * crossScale, yOffset + 30 * crossScale);
            ctx.stroke();
            ctx.moveTo(xOffset + width, yOffset - 50 * crossScale);
            ctx.lineTo(xOffset + width, yOffset + 50 * crossScale);
            ctx.stroke();
            ctx.moveTo(xOffset + width + 20 * crossScale, yOffset - 30 * crossScale);
            ctx.lineTo(xOffset + width - 20 * crossScale, yOffset + 30 * crossScale);
            ctx.stroke();
      }
      else {
            ctx.moveTo(xOffset - 50 * crossScale, yOffset);
            ctx.lineTo(xOffset + 50 * crossScale, yOffset);
            ctx.stroke();
            ctx.moveTo(xOffset - 30 * crossScale, yOffset + 20 * crossScale);
            ctx.lineTo(xOffset + 30 * crossScale, yOffset - 20 * crossScale);
            ctx.stroke();
            ctx.moveTo(xOffset - 50 * crossScale, yOffset + height);
            ctx.lineTo(xOffset + 50 * crossScale, yOffset + height);
            ctx.stroke();
            ctx.moveTo(xOffset - 30 * crossScale, yOffset + height + 20 * crossScale);
            ctx.lineTo(xOffset + 30 * crossScale, yOffset + height - 20 * crossScale);
            ctx.stroke();
      }

      var widthOffset = (width == 0 ? 0 : width / 2);
      var heightOffset = (height == 0 ? 0 : height / 2);
      drawText(ctx, xOffset + widthOffset, yOffset + heightOffset, textSize, textOriginPoint, text, colour);
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 0.1;
}

function drawFillCircle(ctx, xOffset, yOffset, radius, originPoint, colour, transparency) {
      var localXOffset = xOffset;
      var localYOffset = yOffset;
      if(!originPoint) originPoint = "TL";
      switch(originPoint) {
            case "TL":
                  //do nothing
                  break;
            case "T":
                  localXOffset -= (radius / 2);
                  break;
            case "TR":
                  localXOffset -= radius;
                  break;
            case "R":
                  localXOffset -= radius;
                  localYOffset -= (radius / 2);
                  break;
            case "BR":
                  localXOffset -= radius;
                  localYOffset -= radius;
                  break;
            case "B":
                  localXOffset -= (radius / 2);
                  localYOffset -= radius;
                  break;
            case "BL":
                  localYOffset -= radius;
                  break;
            case "L":
                  localYOffset -= (radius / 2);
                  break;
            case "M":
                  //localXOffset -= (radius / 2);
                  //localYOffset -= (radius / 2);
                  break;
            default:
                  break;
      }
      ctx.beginPath();
      ctx.globalAlpha = transparency;
      ctx.lineWidth = 0.1;
      ctx.fillStyle = colour;

      ctx.arc(localXOffset, localYOffset, radius, 0, 2 * Math.PI, false);
      ctx.fill();
      //reset back to default colour, stroke, transparency
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = 'black';
      ctx.stroke();
}

function drawLine_WH(ctx, xOffset, yOffset, width, height, colour, thickness, transparency, options = {stroke: null/*[5, 15]*/}) {
      ctx.beginPath();
      ctx.lineWidth = thickness;
      ctx.globalAlpha = transparency;
      ctx.strokeStyle = colour;
      if(options.stroke) {
            ctx.setLineDash(options.stroke);
      }
      ctx.moveTo(xOffset, yOffset);
      ctx.lineTo(xOffset + width, yOffset + height);
      ctx.stroke();
      ctx.closePath();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 0.1;
      if(options.stroke) {
            ctx.setLineDash([]);
      }
}

function drawLine_To(ctx, xOffset, yOffset, newPosX, newPosY, colour, thickness, transparency) {
      ctx.beginPath();
      ctx.lineWidth = thickness;
      ctx.globalAlpha = transparency;
      ctx.strokeStyle = colour;
      ctx.moveTo(xOffset, yOffset);
      ctx.lineTo(newPosX, newPosY);
      ctx.stroke();
      ctx.closePath();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 0.1;
}

function drawDashGrid(ctx, xo, yo, w, h) {
      var spaceY = 50;
      w = parseFloat(w);
      h = parseFloat(h);
      var num = h / spaceY;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(xo, yo, w, h);
      ctx.globalAlpha = 1.0;
      ctx.stroke();
      for(var i = 0; i < num; i++) {
            ctx.beginPath();
            ctx.moveTo(xo, yo + i * spaceY);
            ctx.lineTo(xo + w, yo + (i + 1) * spaceY);
            ctx.stroke();
      }
}

var svg_DPI = 72;
function svg_mmToPixel(mm) {
      return (mm * svg_DPI) / 25.4;
}
function svg_pixelToMM(pixels) {
      return (pixels * 25.4) / svg_DPI;
}

function svg_getTotalPathLength_pixels(svgElement) {
      let totalPathLength = 0;
      for(let i = 0; i < svgElement.childNodes.length; i++) {
            totalPathLength += svgElement.childNodes[i].getTotalLength();
      }
      return totalPathLength;
}

function svg_getTotalPathLength_mm(svgElement) {
      let totalPathLength = 0;
      for(let i = 0; i < svgElement.childNodes.length; i++) {
            totalPathLength += svgElement.childNodes[i].getTotalLength();
      }
      return svg_pixelToMM(totalPathLength);
}

function svg_getPathLength_mm(svgElement) {
      return svg_pixelToMM(svgElement.getTotalLength());
}

function svg_getRectLength_mm(svgElement) {
      return svg_pixelToMM(svgElement.getTotalLength());
}


function addScrollToSVG(svg) {
      svg.onwheel = function(event) {
            event.preventDefault();

            // set the scaling factor (and make sure it's at least 10%)
            let scale = event.deltaY / 1000;
            scale = Math.abs(scale) < .1 ? .1 * event.deltaY / Math.abs(event.deltaY) : scale;

            // get point in SVG space
            let pt = new DOMPoint(event.clientX, event.clientY);
            pt = pt.matrixTransform(svg.getScreenCTM().inverse());

            // get viewbox transform
            let [x, y, width, height] = svg.getAttribute('viewBox').split(' ').map(Number);

            // get pt.x as a proportion of width and pt.y as proportion of height
            let [xPropW, yPropH] = [(pt.x - x) / width, (pt.y - y) / height];

            // calc new width and height, new x2, y2 (using proportions and new width and height)
            let [width2, height2] = [width + width * scale, height + height * scale];
            let x2 = pt.x - xPropW * width2;
            let y2 = pt.y - yPropH * height2;

            svg.setAttribute('viewBox', `${x2} ${y2} ${width2} ${height2}`);
      };
}

function svg_getTotalPathLengths(svgElement) {
      let totalPathLength = 0;
      svg_convertShapesToPaths(svgElement);
      let svgElements = svgElement.getElementsByTagName("*");

      for(let i = 0; i < svgElements.length; i++) {
            if(svgElements[i].nodeName == "g" || svgElements[i].nodeName == "defs" || svgElements[i].nodeName == "style" || svgElements[i].nodeName == "text") continue;

            totalPathLength += svg_getPathLength_mm(svgElements[i]);
      }
      console.log(totalPathLength);
      return totalPathLength;
}

/*
            SVG IMPORT NORMALISATION
            Illustrator "Save As" / "Export As" SVGs (and other editors') are reduced to one clean form before any cut-file maths:
            - geometry only: comments, metadata, Illustrator private data (i:pgf, switch/foreignObject), images, clip paths, masks,
              filters and other definitions are dropped; <use> references are expanded; shapes become paths
            - solid paints: <style> class rules are inlined, inherited fill/stroke is pushed down to each shape, gradient/pattern
              paints (url(#...)) become a solid colour
            - transforms baked into the path data, artwork moved to 0,0 with a fitted viewBox (Save As keeps the whole artboard,
              Export As crops it - after this both are identical)
            - scale: real size comes from width/height vs viewBox. Illustrator Large Canvas files (artboard > 227in / 5.77m) keep
              width/height at full size but write the viewBox at 1/10, which is detected and corrected (x10)
            The result is marked data-tamper-normalized="1" (+ data-tamper-scale) so normalising it again is a no-op.
*/
const SVG_NAMESPACE_URI = "http://www.w3.org/2000/svg";
const SVG_XLINK_NAMESPACE_URI = "http://www.w3.org/1999/xlink";
const SVG_IMPORT_SHAPE_TAGS = ["rect", "circle", "ellipse", "line", "polygon", "polyline"];
const SVG_IMPORT_REMOVED_TAGS = ["metadata", "title", "desc", "script", "foreignObject", "image", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "filter", "marker", "symbol", "style", "defs"];
const SVG_IMPORT_UNWRAPPED_TAGS = ["switch", "a"];
const SVG_IMPORT_INHERITED_PAINT = ["fill", "stroke", "stroke-width", "fill-rule"];

/**
 * @param {string} svgText
 * @param {object} [options]
 * @param {"auto"|number} [options.scale="auto"] "auto" = from width/height vs viewBox (Illustrator Large Canvas -> 10), or a fixed factor
 * @returns {{svgText: string, scale: number, scaleSource: string, scaleIsAmbiguous: boolean, widthMm: number, heightMm: number, alreadyNormalised: boolean, notes: string[]}}
 *          scaleIsAmbiguous: the SVG has no width/height, so Large Canvas (x10) can't be told apart - ask the user
 */
function svg_normalizeImportedSvg(svgText, options = {}) {
      const requestedScale = options.scale ?? "auto";
      const root = svg_parseImportedSvgRoot(svgText);
      const notes = [];

      if(root.getAttribute("data-tamper-normalized") === "1" && requestedScale === "auto") {
            return {svgText: svgText, scale: 1, scaleSource: "already normalised (scale " + (root.getAttribute("data-tamper-scale") || "1") + " applied earlier)", alreadyNormalised: true, notes};
      }

      svg_expandUseElements(root);
      svg_inlineStyleSheetRules(root);
      svg_replaceNonSolidPaints(root, notes);
      svg_pushDownInheritedPaint(root);
      svg_removeNonGeometry(root, notes);
      svg_convertImportedShapesToPaths(root);
      svg_bakeTransformsIntoPaths(root);

      //scale: from width/height vs viewBox (only for files that weren't normalised before - their geometry is already final)
      let scale = 1, scaleSource = "1 (no width/height to compare - assumed actual size)";
      //No width/height (e.g. Illustrator's "Responsive" SVG option): a Large Canvas file (stored at 1/10) is indistinguishable
      //from a normal one, so the caller should ask which size is right instead of guessing.
      let scaleIsAmbiguous = false;
      if(requestedScale !== "auto") {
            scale = parseFloat(requestedScale) || 1;
            scaleSource = scale + " (set manually)";
      } else if(root.getAttribute("data-tamper-normalized") !== "1") {
            const detected = svg_detectImportScale(root);
            scale = detected.scale;
            scaleSource = detected.source;
            scaleIsAmbiguous = detected.isAmbiguous === true;
      }

      svg_fitArtworkToOrigin(root, scale);

      root.removeAttribute("width");
      root.removeAttribute("height");
      root.setAttribute("data-tamper-normalized", "1");
      const previousScale = parseFloat(root.getAttribute("data-tamper-scale")) || 1;
      root.setAttribute("data-tamper-scale", String(roundNumber(previousScale * scale, 6)));

      //resulting artwork size (viewBox is fitted to it) - used to show the candidate sizes when the scale is ambiguous
      const fittedViewBox = (root.getAttribute("viewBox") || "").split(/\s+/).map(parseFloat);
      const widthMm = fittedViewBox.length === 4 ? svg_pixelToMM(fittedViewBox[2]) : null;
      const heightMm = fittedViewBox.length === 4 ? svg_pixelToMM(fittedViewBox[3]) : null;

      return {svgText: new XMLSerializer().serializeToString(root), scale, scaleSource, scaleIsAmbiguous, widthMm, heightMm, alreadyNormalised: false, notes};
}

/**
 * Prepares an SVG stored on a part (e.g. Sheet/Vinyl Join Helper drawings, via DragZoomSVG.unscaledSVGString) for ModalSVG:
 * - keeps the drawing's own per-sheet / per-drop measures (TSVGMeasurement groups) but makes sure they are marked
 *   data-tsvg-measurement - parts created before the marker existed are recognised as a group of only line/path/circle/text
 *   holding a "<number> mm" label. The viewer's shape processing skips marked groups (svg_isMeasurementAnnotation), so they
 *   show as annotation without being counted as shapes or affecting the overall measures / stats.
 * - drops the viewer's own overlay groups (#overallMeasures etc.) if a saved copy has them - the viewer redraws those.
 * - bakes the mm->pt unit scale that unscaledSVGString puts on #mainGcreatedByT (a pure uniform scale) into the geometry. The
 *   viewer's pan/zoom replaces that transform, so mm values were read as points (a 900mm sheet measured 317.5mm).
 * Returns the input unchanged if there is nothing to do or anything fails.
 * @param {string} svgText
 */
function svg_prepareStoredSvgForViewer(svgText) {
      let root;
      try {
            root = svg_parseImportedSvgRoot(svgText);
      } catch(error) {
            return svgText;
      }
      let changed = false;
      let unitScale = 1;//drawing units per mm once the mm->pt scale below is baked in

      //1a. the viewer's own overlays (redrawn dynamically)
      const overlayIds = ["overallMeasures", "itemMeasures", "shapeAreas", "shapeAreaPolygons", "partAreas", "shapeBoundingRects", "itemPoints"];
      for(const id of overlayIds) {
            const overlay = root.querySelector("[id='" + id + "']");
            if(overlay) {
                  overlay.remove();
                  changed = true;
            }
      }
      //1b. the drawing's own measures: keep, but mark legacy (unmarked) ones so the viewer treats them as annotation
      const measurementLabel = /^\s*-?\d+(\.\d+)?\s*mm\s*$/i;
      for(const group of root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "g")) {
            if(group.hasAttribute("data-tsvg-measurement")) continue;
            const children = Array.from(group.children);
            if(children.length === 0) continue;
            const onlyAnnotationParts = children.every(child => ["line", "path", "circle", "text"].includes(child.localName));
            const hasMeasureLabel = children.some(child => child.localName === "text" && measurementLabel.test(child.textContent || ""));
            if(onlyAnnotationParts && hasMeasureLabel) {
                  group.setAttribute("data-tsvg-measurement", "1");
                  changed = true;
            }
      }

      //1c. Vinyl Join Helper drawings: the panel (an unfilled TSVGRectangle) is a dashed reference outline under the vinyl, and the
      //vinyl drops (TSVGRectangle with opacity < 1) stay see-through. Older parts weren't marked; TSVGRectangle writes a use-pattern attribute.
      for(const shape of Array.from(root.querySelectorAll("rect[use-pattern], polygon[use-pattern], path[use-pattern]"))) {
            if(shape.closest("defs, pattern, [data-tsvg-measurement]")) continue;
            const fill = (shape.getAttribute("fill") || "").trim().toLowerCase();
            const opacity = parseFloat(shape.getAttribute("opacity"));
            if(fill === "none" && !shape.hasAttribute("data-tsvg-reference")) {
                  shape.setAttribute("data-tsvg-reference", "1");
                  changed = true;
            } else if(fill !== "none" && opacity > 0 && opacity < 1 && !shape.hasAttribute("data-tsvg-translucent")) {
                  shape.setAttribute("data-tsvg-translucent", "1");
                  changed = true;
            }
      }

      //1d. nested sheet layouts (ModalNest.layoutSvg, one <g data-sheet="N"> per sheet) stored before v10.689 weren't marked: the
      //grey sheet was drawn over the parts and counted as a shape, the label was dropped, and the parts' non-scaling stroke
      //became huge once the viewer set stroke widths for the zoom. Mark them as ModalNest.layoutSvg's storedPart option does.
      for(const sheetGroup of Array.from(root.querySelectorAll("g[data-sheet]"))) {
            for(const child of Array.from(sheetGroup.children)) {
                  const tag = child.localName;
                  if((tag === "rect" || tag === "line") && !child.hasAttribute("data-tsvg-reference")) {
                        child.setAttribute("data-tsvg-reference", "1");
                        if(tag === "rect") child.setAttribute("fill", "none");
                        changed = true;
                  } else if(tag === "text") {
                        const label = root.ownerDocument.createElementNS(SVG_NAMESPACE_URI, "g");
                        label.setAttribute("data-tsvg-measurement", "1");
                        sheetGroup.insertBefore(label, child);
                        label.appendChild(child);
                        changed = true;
                  }
            }
            for(const path of Array.from(sheetGroup.querySelectorAll("[vector-effect]"))) {
                  path.removeAttribute("vector-effect");
                  changed = true;
            }
      }

      //2. mm->pt unit scale on the main group (pan/zoom transforms include translation and are left alone)
      const mainGroup = root.querySelector("[id='mainGcreatedByT']");
      const consolidated = mainGroup?.getAttribute("transform") ? mainGroup.transform?.baseVal?.consolidate() : null;
      if(consolidated) {
            const m = consolidated.matrix;
            const near = (value, target) => Math.abs(value - target) < 1e-6;
            const isPureUniformScale = near(m.b, 0) && near(m.c, 0) && near(m.e, 0) && near(m.f, 0) && m.a > 0 && Math.abs(m.a - m.d) < 1e-6 * m.a;
            if(isPureUniformScale && !near(m.a, 1)) {
                  svg_convertImportedShapesToPaths(mainGroup);
                  unitScale = m.a;
                  const unitScaleMatrix = new DOMMatrix([m.a, 0, 0, m.d, 0, 0]);
                  //The viewer pulls every path out of its groups, so each path gets its full transform (unit scale x any nested
                  //group/own transforms - svg_getTransformToRoot skips #mainGcreatedByT itself) baked in, and nested transforms go.
                  const bakedTexts = [];
                  for(const path of Array.from(mainGroup.getElementsByTagNameNS(SVG_NAMESPACE_URI, "path"))) {
                        const d = path.getAttribute("d");
                        if(!d) continue;
                        path.setAttribute("d", svg_transformPathData(d, unitScaleMatrix.multiply(svg_getTransformToRoot(path, root))));
                        const strokeWidth = parseFloat(path.getAttribute("stroke-width"));
                        if(Number.isFinite(strokeWidth)) path.setAttribute("stroke-width", String(strokeWidth * m.a));
                  }
                  //Labels: move their anchor (x/y and a rotate() centre, as TSVGMeasurement writes them) rather than wrapping them in the
                  //scale - the viewer sizes all text for the current zoom, so a scaled wrapper made them ~2.8x too big.
                  const rotateOnly = /^\s*rotate\(\s*(-?[\d.]+(?:e[+-]?\d+)?)(?:[\s,]+(-?[\d.]+(?:e[+-]?\d+)?)[\s,]+(-?[\d.]+(?:e[+-]?\d+)?))?\s*\)\s*$/i;
                  const movePoint = (matrix, x, y) => [matrix.a * x + matrix.c * y + matrix.e, matrix.b * x + matrix.d * y + matrix.f];
                  for(const text of Array.from(mainGroup.getElementsByTagNameNS(SVG_NAMESPACE_URI, "text"))) {
                        const ownTransform = text.getAttribute("transform") || "";
                        const rotation = ownTransform.match(rotateOnly);
                        if(ownTransform && !rotation) {
                              //anything other than a plain rotate: keep the exact geometry via a full matrix
                              const t = unitScaleMatrix.multiply(svg_getTransformToRoot(text, root));
                              bakedTexts.push([text, "matrix(" + [t.a, t.b, t.c, t.d, t.e, t.f].join(" ") + ")"]);
                              continue;
                        }
                        const toDrawing = unitScaleMatrix.multiply(svg_getTransformToRoot(text.parentElement, root));
                        const x = parseFloat(text.getAttribute("x")) || 0;
                        const y = parseFloat(text.getAttribute("y")) || 0;
                        const [newX, newY] = movePoint(toDrawing, x, y);
                        text.setAttribute("x", String(roundNumber(newX, 3)));
                        text.setAttribute("y", String(roundNumber(newY, 3)));
                        if(rotation) {
                              const centreX = rotation[2] != null ? parseFloat(rotation[2]) : x;
                              const centreY = rotation[3] != null ? parseFloat(rotation[3]) : y;
                              const [newCentreX, newCentreY] = movePoint(toDrawing, centreX, centreY);
                              bakedTexts.push([text, "rotate(" + rotation[1] + " " + roundNumber(newCentreX, 3) + " " + roundNumber(newCentreY, 3) + ")"]);
                        } else {
                              bakedTexts.push([text, null]);
                        }
                  }
                  for(const element of Array.from(mainGroup.querySelectorAll("[transform]"))) element.removeAttribute("transform");
                  for(const [text, transform] of bakedTexts) {
                        if(transform) text.setAttribute("transform", transform);
                  }
                  mainGroup.removeAttribute("transform");
                  changed = true;
            }
      }

      //2b. reference outlines: dashed and unfilled; the dash is sized from the (already baked) stroke width so it zooms with the drawing
      const references = Array.from(root.querySelectorAll("[data-tsvg-reference]"));
      if(references.length > 0) {
            for(const reference of references) {
                  const strokeWidth = parseFloat(reference.getAttribute("stroke-width")) || 1;
                  const dash = Math.max(strokeWidth * 4, 1);
                  reference.setAttribute("fill", "none");
                  if(!reference.getAttribute("stroke") || reference.getAttribute("stroke") === "none") reference.setAttribute("stroke", "#000");
                  reference.setAttribute("stroke-dasharray", roundNumber(dash, 3) + " " + roundNumber(dash * 0.75, 3));
                  reference.style.removeProperty("stroke-dasharray");
            }
            changed = true;
      }

      //3. stored measures that just repeat a piece's full size (nothing split that way) - the viewer's scalable overall measure covers those
      try {
            if(svg_removeRedundantStoredMeasures(root, {groupingGap: 500 * unitScale})) changed = true;
      } catch(error) {
            console.warn("[TamperScript] svg_prepareStoredSvgForViewer: couldn't check stored measures", error);
      }

      return changed ? new XMLSerializer().serializeToString(root) : svgText;
}

/**
 * Removes stored measurement annotations ([data-tsvg-measurement]) that measure a whole piece group end to end.
 * Pieces closer than groupingGap are one group (e.g. a 2440 x 1220 panel split into two 1220 sheets; the Vinyl Join Helper
 * draws drops ~100mm apart, and both Join Helpers draw separate sizes 1000mm apart). A measure spanning the group's full
 * width/height says nothing the viewer's overall / individual measures don't, so only measures of split pieces are kept.
 * @param {SVGSVGElement} root detached root from svg_parseImportedSvgRoot
 * @param {object} [options]
 * @param {number} [options.groupingGap] max distance between pieces of one group, in drawing units (default 500)
 * @returns {boolean} whether anything was removed
 */
function svg_removeRedundantStoredMeasures(root, options = {}) {
      const groupingGap = options.groupingGap ?? 500;
      const measureGroups = Array.from(root.querySelectorAll("[data-tsvg-measurement]")).filter((group) => !group.parentElement?.closest("[data-tsvg-measurement]"));
      if(measureGroups.length === 0) return false;

      const boxOf = (element) => {
            let box = null;
            const tag = element.localName;
            if(tag === "path") {
                  const d = element.getAttribute("d");
                  if(!d) return null;
                  const b = SVGPathCommander.getPathBBox(d);
                  box = {x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height};
            } else if(tag === "line") {
                  const x1 = parseFloat(element.getAttribute("x1")) || 0, y1 = parseFloat(element.getAttribute("y1")) || 0;
                  const x2 = parseFloat(element.getAttribute("x2")) || 0, y2 = parseFloat(element.getAttribute("y2")) || 0;
                  box = {x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2)};
            } else if(tag === "rect") {
                  const x = parseFloat(element.getAttribute("x")) || 0, y = parseFloat(element.getAttribute("y")) || 0;
                  box = {x1: x, y1: y, x2: x + (parseFloat(element.getAttribute("width")) || 0), y2: y + (parseFloat(element.getAttribute("height")) || 0)};
            } else {
                  return null;
            }
            const m = svg_getTransformToRoot(element, root);
            const corners = [[box.x1, box.y1], [box.x2, box.y1], [box.x1, box.y2], [box.x2, box.y2]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
            return {
                  x1: Math.min(...corners.map((c) => c[0])), y1: Math.min(...corners.map((c) => c[1])),
                  x2: Math.max(...corners.map((c) => c[0])), y2: Math.max(...corners.map((c) => c[1]))
            };
      };

      //pieces: geometry outside annotations and defs/patterns
      const pieceBoxes = [];
      for(const element of Array.from(root.querySelectorAll("path, rect, polygon, polyline, line"))) {
            if(svg_isMeasurementAnnotation(element)) continue;
            if(element.closest("defs, pattern, clipPath, mask, marker, symbol")) continue;
            const box = boxOf(element);
            if(box && box.x2 - box.x1 > 0 && box.y2 - box.y1 > 0) pieceBoxes.push(box);
      }
      if(pieceBoxes.length === 0) return false;

      const allX = pieceBoxes.flatMap((b) => [b.x1, b.x2]), allY = pieceBoxes.flatMap((b) => [b.y1, b.y2]);
      const tolerance = Math.max(Math.max(...allX) - Math.min(...allX), Math.max(...allY) - Math.min(...allY)) * 0.002 + 0.01;

      //group pieces that touch or sit within groupingGap of each other
      const near = (a, b) => a.x1 <= b.x2 + groupingGap && b.x1 <= a.x2 + groupingGap && a.y1 <= b.y2 + groupingGap && b.y1 <= a.y2 + groupingGap;
      const groups = [];
      for(const box of pieceBoxes) {
            const touching = groups.filter((g) => near(box, g));
            const merged = {x1: box.x1, y1: box.y1, x2: box.x2, y2: box.y2};
            for(const g of touching) {
                  merged.x1 = Math.min(merged.x1, g.x1); merged.y1 = Math.min(merged.y1, g.y1);
                  merged.x2 = Math.max(merged.x2, g.x2); merged.y2 = Math.max(merged.y2, g.y2);
                  groups.splice(groups.indexOf(g), 1);
            }
            groups.push(merged);
      }
      //merging can make groups touch that didn't before - repeat until stable
      for(let changedGroups = true; changedGroups;) {
            changedGroups = false;
            for(let i = 0; i < groups.length && !changedGroups; i++) {
                  for(let j = i + 1; j < groups.length; j++) {
                        const a = groups[i], b = groups[j];
                        if(near(a, b)) {
                              groups[i] = {x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2)};
                              groups.splice(j, 1);
                              changedGroups = true;
                              break;
                        }
                  }
            }
      }

      let removed = false;
      for(const measureGroup of measureGroups) {
            //span of the dimension line (lines/paths only: handles are circles, labels are text)
            const boxes = Array.from(measureGroup.querySelectorAll("line, path")).map(boxOf).filter(Boolean);
            if(boxes.length === 0) continue;
            const span = {x1: Math.min(...boxes.map((b) => b.x1)), y1: Math.min(...boxes.map((b) => b.y1)), x2: Math.max(...boxes.map((b) => b.x2)), y2: Math.max(...boxes.map((b) => b.y2))};
            const horizontal = span.x2 - span.x1 >= span.y2 - span.y1;
            const [spanStart, spanEnd] = horizontal ? [span.x1, span.x2] : [span.y1, span.y2];

            //the piece group this measure sits against: most overlap along the measured axis, nearest across it
            let best = null;
            for(const g of groups) {
                  const [groupStart, groupEnd] = horizontal ? [g.x1, g.x2] : [g.y1, g.y2];
                  const overlap = Math.min(spanEnd, groupEnd) - Math.max(spanStart, groupStart);
                  if(overlap <= tolerance) continue;
                  const distance = horizontal ? Math.max(0, g.y1 - span.y2, span.y1 - g.y2) : Math.max(0, g.x1 - span.x2, span.x1 - g.x2);
                  if(best === null || overlap > best.overlap + tolerance || (Math.abs(overlap - best.overlap) <= tolerance && distance < best.distance)) best = {g, overlap, distance};
            }
            if(!best) continue;
            const [groupStart, groupEnd] = horizontal ? [best.g.x1, best.g.x2] : [best.g.y1, best.g.y2];
            if(Math.abs(spanStart - groupStart) <= tolerance && Math.abs(spanEnd - groupEnd) <= tolerance) {
                  measureGroup.remove();
                  removed = true;
            }
      }
      return removed;
}

/** Parses SVG text into a detached <svg> element. Resolves DOCTYPE entities (older Illustrator files use &ns_svg; etc). Throws on invalid markup. */
function svg_parseImportedSvgRoot(svgText) {
      if(typeof svgText !== "string" || svgText.trim() === "") throw new Error("Invalid SVG markup: empty");
      let text = svgText.replace(/^﻿/, "").trim();

      const doctypeMatch = text.match(/<!DOCTYPE[^[>]*(\[[\s\S]*?\])?\s*>/i);
      if(doctypeMatch) {
            const entities = {};
            const internalSubset = doctypeMatch[1] || "";
            internalSubset.replace(/<!ENTITY\s+([\w.-]+)\s+"([^"]*)"\s*>/g, (match, name, value) => {entities[name] = value; return match;});
            text = text.replace(doctypeMatch[0], "");
            //defined entities -> their value; other named entities (e.g. &ns_sfw; in Illustrator metadata) -> empty, as they would
            //be a fatal XML error otherwise. The five built-in XML entities are left alone.
            const builtInEntities = ["amp", "lt", "gt", "quot", "apos"];
            text = text.replace(/&([A-Za-z_][\w.-]*);/g, (match, name) => (name in entities ? entities[name] : builtInEntities.includes(name) ? match : ""));
      }

      const parsed = new DOMParser().parseFromString(text, "image/svg+xml");
      const parserError = parsed.querySelector("parsererror");
      if(parserError) throw new Error("Invalid SVG markup: " + parserError.textContent);
      let root = parsed.documentElement;
      if(!root || root.localName.toLowerCase() !== "svg") root = parsed.querySelector("svg");
      if(!root) throw new Error("Invalid SVG markup: no <svg> root element found.");
      return root;
}

function svg_expandUseElements(root) {
      for(let pass = 0; pass < 5; pass++) {
            const uses = Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "use"));
            if(uses.length === 0) return;
            for(const use of uses) {
                  const href = use.getAttribute("href") || use.getAttributeNS(SVG_XLINK_NAMESPACE_URI, "href") || "";
                  const target = href.startsWith("#") ? root.querySelector("[id='" + href.slice(1).replace(/'/g, "\\'") + "']") : null;
                  if(!target || target.contains(use)) {
                        use.remove();
                        continue;
                  }
                  const group = root.ownerDocument.createElementNS(SVG_NAMESPACE_URI, "g");
                  const x = parseFloat(use.getAttribute("x")) || 0;
                  const y = parseFloat(use.getAttribute("y")) || 0;
                  group.setAttribute("transform", (use.getAttribute("transform") || "") + " translate(" + x + " " + y + ")");
                  for(const attr of ["fill", "stroke", "stroke-width", "style", "class"]) {
                        if(use.hasAttribute(attr)) group.setAttribute(attr, use.getAttribute(attr));
                  }
                  const clone = target.cloneNode(true);
                  clone.removeAttribute("id");
                  if(clone.localName === "symbol") {
                        while(clone.firstChild) group.appendChild(clone.firstChild);
                  } else {
                        group.appendChild(clone);
                  }
                  use.replaceWith(group);
            }
      }
}

/** Applies simple <style> rules (Illustrator writes .st0{fill:#...} / .cls-1{...}) as inline styles; inline style keeps priority. */
function svg_inlineStyleSheetRules(root) {
      const styleElements = Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "style"));
      if(styleElements.length === 0) return;
      const fromRules = new Map();
      for(const styleElement of styleElements) {
            const css = (styleElement.textContent || "").replace(/\/\*[\s\S]*?\*\//g, "");
            const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
            let rule;
            while((rule = rulePattern.exec(css))) {
                  const declarations = svg_parseStyleDeclarations(rule[2]);
                  for(const selector of rule[1].split(",").map(s => s.trim()).filter(Boolean)) {
                        if(selector.startsWith("@")) continue;
                        let matches = [];
                        try {matches = root.querySelectorAll(selector);} catch(error) {continue;}
                        for(const element of matches) {
                              const merged = fromRules.get(element) || {};
                              Object.assign(merged, declarations);
                              fromRules.set(element, merged);
                        }
                  }
            }
      }
      for(const [element, declarations] of fromRules) {
            const inline = svg_parseStyleDeclarations(element.getAttribute("style") || "");
            svg_writeStyleDeclarations(element, {...declarations, ...inline});
      }
      //drop the (now inlined) classes, but keep TamperScript's own outerPath/innerPath markers from earlier saves
      for(const element of root.querySelectorAll("[class]")) {
            const kept = (element.getAttribute("class") || "").split(/\s+/).filter(token => token === "outerPath" || token === "innerPath");
            if(kept.length) element.setAttribute("class", kept.join(" "));
            else element.removeAttribute("class");
      }
}

function svg_parseStyleDeclarations(text) {
      const declarations = {};
      for(const part of String(text).split(";")) {
            const colon = part.indexOf(":");
            if(colon < 0) continue;
            const property = part.slice(0, colon).trim().toLowerCase();
            const value = part.slice(colon + 1).trim();
            if(property && value) declarations[property] = value;
      }
      return declarations;
}

function svg_writeStyleDeclarations(element, declarations) {
      const text = Object.entries(declarations).map(([property, value]) => property + ":" + value).join(";");
      if(text) element.setAttribute("style", text);
      else element.removeAttribute("style");
}

/** A paint property from the element's own inline style or presentation attribute (not inherited). */
function svg_getOwnPaint(element, property) {
      const inline = svg_parseStyleDeclarations(element.getAttribute("style") || "");
      if(inline[property] != null) return inline[property];
      return element.getAttribute(property);
}

function svg_setOwnPaint(element, property, value) {
      const inline = svg_parseStyleDeclarations(element.getAttribute("style") || "");
      if(inline[property] != null) {
            inline[property] = value;
            svg_writeStyleDeclarations(element, inline);
      } else {
            element.setAttribute(property, value);
      }
}

/** Gradient / pattern paints (url(#id)) -> the gradient's first stop colour (or grey); currentColor -> black. */
function svg_replaceNonSolidPaints(root, notes) {
      let replacedCount = 0;
      const solidFor = (paintValue) => {
            const idMatch = String(paintValue).match(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/);
            let paintServer = idMatch ? root.querySelector("[id='" + idMatch[1] + "']") : null;
            for(let hops = 0; paintServer && hops < 5; hops++) {
                  const stop = paintServer.getElementsByTagNameNS(SVG_NAMESPACE_URI, "stop")[0];
                  if(stop) return svg_getOwnPaint(stop, "stop-color") || "#000000";
                  const href = paintServer.getAttribute("href") || paintServer.getAttributeNS(SVG_XLINK_NAMESPACE_URI, "href") || "";
                  paintServer = href.startsWith("#") ? root.querySelector("[id='" + href.slice(1) + "']") : null;
            }
            return "#808080";
      };
      for(const element of root.querySelectorAll("*")) {
            for(const property of ["fill", "stroke"]) {
                  const value = svg_getOwnPaint(element, property);
                  if(!value) continue;
                  if(value.includes("url(")) {
                        svg_setOwnPaint(element, property, solidFor(value));
                        replacedCount++;
                  } else if(value.toLowerCase() === "currentcolor") {
                        svg_setOwnPaint(element, property, "#000000");
                  }
            }
      }
      if(replacedCount > 0) notes.push(replacedCount + " gradient/pattern paint(s) converted to solid colours");
}

/** Shapes are later pulled out of their groups, so inherited fill/stroke is written onto each shape first. */
function svg_pushDownInheritedPaint(root) {
      const walk = (element, inherited) => {
            const own = {...inherited};
            for(const property of SVG_IMPORT_INHERITED_PAINT) {
                  const value = svg_getOwnPaint(element, property);
                  if(value != null && value !== "inherit") own[property] = value;
            }
            const tag = element.localName;
            if(tag === "path" || tag === "text" || SVG_IMPORT_SHAPE_TAGS.includes(tag)) {
                  for(const property of SVG_IMPORT_INHERITED_PAINT) {
                        if(own[property] != null && svg_getOwnPaint(element, property) == null) element.setAttribute(property, own[property]);
                  }
            }
            for(const child of Array.from(element.children)) walk(child, own);
      };
      walk(root, {});
}

function svg_removeNonGeometry(root, notes) {
      //comments / processing instructions anywhere inside
      const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_PROCESSING_INSTRUCTION);
      const nonElements = [];
      while(walker.nextNode()) nonElements.push(walker.currentNode);
      nonElements.forEach(node => node.remove());

      let imageCount = root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "image").length;
      let clipCount = root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "clipPath").length + root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "mask").length;

      for(const element of Array.from(root.querySelectorAll("*"))) {
            if(!element.isConnected && !root.contains(element)) continue;
            if(element.namespaceURI !== SVG_NAMESPACE_URI || SVG_IMPORT_REMOVED_TAGS.includes(element.localName)) {
                  element.remove();
                  continue;
            }
            for(const attr of ["clip-path", "mask", "filter"]) element.removeAttribute(attr);
            for(const attr of Array.from(element.attributes)) {
                  if(attr.prefix && attr.prefix !== "xml" && attr.prefix !== "xlink" && attr.prefix !== "xmlns") element.removeAttributeNode(attr);
            }
      }
      for(const tag of SVG_IMPORT_UNWRAPPED_TAGS) {
            for(const wrapper of Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, tag))) {
                  const group = root.ownerDocument.createElementNS(SVG_NAMESPACE_URI, "g");
                  for(const attr of ["transform", "fill", "stroke", "stroke-width", "style"]) {
                        if(wrapper.hasAttribute(attr)) group.setAttribute(attr, wrapper.getAttribute(attr));
                  }
                  while(wrapper.firstChild) group.appendChild(wrapper.firstChild);
                  wrapper.replaceWith(group);
            }
      }
      if(imageCount > 0) notes.push(imageCount + " embedded image(s) ignored");
      if(clipCount > 0) notes.push(clipCount + " clipping mask(s) ignored - clipped artwork is used unclipped");
}

function svg_convertImportedShapesToPaths(root) {
      for(const tag of SVG_IMPORT_SHAPE_TAGS) {
            for(const shape of Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, tag))) {
                  try {
                        SVGPathCommander.shapeToPath(shape, true);
                  } catch(error) {
                        console.warn("[TamperScript] couldn't convert <" + tag + "> to a path - ignored", error);
                        shape.remove();
                  }
            }
      }
}

/** Cumulative transform of an element relative to the root <svg> (ancestors' transforms then its own). */
function svg_getTransformToRoot(element, root) {
      let matrix = new DOMMatrix();
      const chain = [];
      for(let node = element; node && node !== root; node = node.parentElement) chain.unshift(node);
      for(const node of chain) {
            const transformText = node.getAttribute("transform");
            if(!transformText) continue;
            //the visualiser's pan/zoom lives on #mainGcreatedByT - view state, not geometry (older saves may still carry it)
            if(node.id === "mainGcreatedByT") continue;
            const consolidated = node.transform?.baseVal?.consolidate();
            if(!consolidated) continue;
            const m = consolidated.matrix;
            matrix = matrix.multiply(new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]));
      }
      return matrix;
}

function svg_isIdentityMatrix(m) {
      const near = (value, target) => Math.abs(value - target) < 1e-9;
      return near(m.a, 1) && near(m.b, 0) && near(m.c, 0) && near(m.d, 1) && near(m.e, 0) && near(m.f, 0);
}

function svg_bakeTransformsIntoPaths(root) {
      for(const path of Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "path"))) {
            const matrix = svg_getTransformToRoot(path, root);
            if(!svg_isIdentityMatrix(matrix)) {
                  const d = path.getAttribute("d");
                  if(d) path.setAttribute("d", svg_transformPathData(d, matrix));
            }
      }
      for(const text of Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "text"))) {
            const m = svg_getTransformToRoot(text, root);
            if(!svg_isIdentityMatrix(m)) text.setAttribute("data-tamper-baked-transform", [m.a, m.b, m.c, m.d, m.e, m.f].join(" "));
      }
      for(const element of Array.from(root.querySelectorAll("[transform]"))) element.removeAttribute("transform");
      for(const text of Array.from(root.querySelectorAll("[data-tamper-baked-transform]"))) {
            text.setAttribute("transform", "matrix(" + text.getAttribute("data-tamper-baked-transform") + ")");
            text.removeAttribute("data-tamper-baked-transform");
      }
}

/**
 * Applies an affine matrix to path data exactly (lines/curves keep their type; arcs are kept for similarity transforms and
 * converted to curves otherwise). Returns absolute path data rounded to 3 decimals.
 * @param {string} d
 * @param {DOMMatrix} m
 */
function svg_transformPathData(d, m) {
      const point = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
      const scaleX = Math.hypot(m.a, m.b);
      const scaleY = Math.hypot(m.c, m.d);
      const determinant = m.a * m.d - m.b * m.c;
      const isSimilarity = Math.abs(scaleX - scaleY) < 1e-9 && Math.abs(m.a * m.c + m.b * m.d) < 1e-9;
      const rotationDegrees = Math.atan2(m.b, m.a) * 180 / Math.PI;

      const segments = SVGPathCommander.pathToAbsolute(d);
      const out = [];
      let current = [0, 0], subpathStart = [0, 0];
      for(const segment of segments) {
            const [command, ...values] = segment;
            switch(command) {
                  case "M": out.push(["M", ...point(values[0], values[1])]); current = [values[0], values[1]]; subpathStart = current; break;
                  case "L": out.push(["L", ...point(values[0], values[1])]); current = [values[0], values[1]]; break;
                  case "H": out.push(["L", ...point(values[0], current[1])]); current = [values[0], current[1]]; break;
                  case "V": out.push(["L", ...point(current[0], values[0])]); current = [current[0], values[0]]; break;
                  case "C": out.push(["C", ...point(values[0], values[1]), ...point(values[2], values[3]), ...point(values[4], values[5])]); current = [values[4], values[5]]; break;
                  case "S": out.push(["S", ...point(values[0], values[1]), ...point(values[2], values[3])]); current = [values[2], values[3]]; break;
                  case "Q": out.push(["Q", ...point(values[0], values[1]), ...point(values[2], values[3])]); current = [values[2], values[3]]; break;
                  case "T": out.push(["T", ...point(values[0], values[1])]); current = [values[0], values[1]]; break;
                  case "A": {
                        const [rx, ry, angle, largeArc, sweep, x, y] = values;
                        if(isSimilarity) {
                              out.push(["A", rx * scaleX, ry * scaleX, angle + rotationDegrees, largeArc, determinant < 0 ? 1 - sweep : sweep, ...point(x, y)]);
                        } else {
                              //non-uniform scale/skew: convert just this arc to cubic curves, then transform those
                              const curves = SVGPathCommander.pathToCurve("M" + current[0] + " " + current[1] + "A" + [rx, ry, angle, largeArc, sweep, x, y].join(" "));
                              for(const curve of curves) {
                                    if(curve[0] !== "C") continue;
                                    out.push(["C", ...point(curve[1], curve[2]), ...point(curve[3], curve[4]), ...point(curve[5], curve[6])]);
                              }
                        }
                        current = [x, y];
                        break;
                  }
                  case "Z": out.push(["Z"]); current = subpathStart; break;
            }
      }
      return SVGPathCommander.pathToString(out, 3);
}

/**
 * Real size from width/height vs viewBox, in this codebase's units (1 user unit = 1pt, see svg_DPI).
 * Illustrator Large Canvas writes width/height at full size and the viewBox at 1/10 -> 10.
 */
function svg_detectImportScale(root) {
      const viewBox = (root.getAttribute("viewBox") || "").split(/[\s,]+/).map(parseFloat);
      const widthPt = svg_lengthToPoints(root.getAttribute("width"));
      const heightPt = svg_lengthToPoints(root.getAttribute("height"));
      if(viewBox.length !== 4 || !(viewBox[2] > 0) || !(widthPt > 0)) return {scale: 1, source: "not in the file (no width/height - e.g. Illustrator \"Responsive\" SVG)", isAmbiguous: true};

      const ratioW = widthPt / viewBox[2];
      const ratioH = heightPt > 0 && viewBox[3] > 0 ? heightPt / viewBox[3] : ratioW;
      if(Math.abs(ratioW - ratioH) / ratioW > 0.02) return {scale: 1, source: "1 (width/height don't match the viewBox proportions - assumed actual size)"};
      if(Math.abs(ratioW - 1) < 0.01) return {scale: 1, source: "1 (width/height match the viewBox)"};
      if(Math.abs(ratioW - 10) / 10 < 0.02) return {scale: 10, source: "10 (Illustrator Large Canvas: width/height are 10x the viewBox)"};
      return {scale: roundNumber(ratioW, 6), source: roundNumber(ratioW, 4) + " (from the SVG's width/height units)"};
}

/** SVG length -> points (72/in). Unitless and px count as points, like Illustrator writes them. % / em -> null. */
function svg_lengthToPoints(value) {
      if(value == null) return null;
      const match = String(value).trim().match(/^([0-9]*\.?[0-9]+(?:e[+-]?\d+)?)\s*([a-z%]*)$/i);
      if(!match) return null;
      const number = parseFloat(match[1]);
      const unitFactors = {"": 1, "px": 1, "pt": 1, "pc": 12, "in": 72, "cm": 72 / 2.54, "mm": 72 / 25.4};
      const factor = unitFactors[match[2].toLowerCase()];
      return factor == null ? null : number * factor;
}

/** Scales the artwork, moves its bounding box to 0,0 and fits the viewBox to it (paths and text). */
function svg_fitArtworkToOrigin(root, scale) {
      const paths = Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "path")).filter(path => path.getAttribute("d"));
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for(const path of paths) {
            try {
                  const box = SVGPathCommander.getPathBBox(path.getAttribute("d"));
                  if(!Number.isFinite(box.x) || !Number.isFinite(box.width)) continue;
                  minX = Math.min(minX, box.x); minY = Math.min(minY, box.y);
                  maxX = Math.max(maxX, box.x + box.width); maxY = Math.max(maxY, box.y + box.height);
            } catch(error) {
                  console.warn("[TamperScript] couldn't measure an SVG path", error);
            }
      }
      if(!Number.isFinite(minX)) return;

      const matrix = new DOMMatrix().scale(scale, scale).translate(-minX, -minY);
      if(!svg_isIdentityMatrix(matrix)) {
            for(const path of paths) path.setAttribute("d", svg_transformPathData(path.getAttribute("d"), matrix));
            for(const text of Array.from(root.getElementsByTagNameNS(SVG_NAMESPACE_URI, "text"))) {
                  const existing = text.getAttribute("transform") || "";
                  text.setAttribute("transform", "matrix(" + [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].join(" ") + ") " + existing);
            }
      }
      root.setAttribute("viewBox", "0 0 " + roundNumber((maxX - minX) * scale, 3) + " " + roundNumber((maxY - minY) * scale, 3));
}

/**
 * Splits path data into its subpaths (absolute, so relative "m" after "z" and lowercase "z" are handled).
 * @returns {string[]} one path data string per subpath, each closed subpath ending in Z
 */
function svg_splitPathIntoSubpaths(d) {
      const subpaths = [];
      let currentSegments = [];
      for(const segment of SVGPathCommander.pathToAbsolute(d)) {
            if(segment[0] === "M" && currentSegments.length > 0) {
                  subpaths.push(currentSegments);
                  currentSegments = [];
            }
            currentSegments.push(segment);
      }
      if(currentSegments.length > 0) subpaths.push(currentSegments);
      return subpaths.filter(segments => segments.length > 1).map(segments => SVGPathCommander.pathToString(segments, 3));
}

/** Polygon approximation of path data (for containment tests). */
function svg_samplePathPolygon(d, sampleCount = 48) {
      const length = SVGPathCommander.getTotalLength(d);
      const points = [];
      if(!(length > 0)) return points;
      for(let i = 0; i < sampleCount; i++) points.push(SVGPathCommander.getPointAtLength(d, (length * i) / sampleCount));
      return points;
}

function svg_isPointInPolygon(point, polygon) {
      let inside = false;
      for(let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const a = polygon[i], b = polygon[j];
            if(((a.y > point.y) !== (b.y > point.y)) && (point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x)) inside = !inside;
      }
      return inside;
}

/**
 * Which subpaths of one compound path are holes: a subpath is a hole when it sits inside an odd number of the others
 * (letters like "o"/"e"), and an outer shape otherwise (separate pieces such as the dot and stem of an "i").
 * @returns {{isHole: boolean, parentIndex: number|null}[]}
 */
function svg_classifySubpaths(subpaths) {
      if(subpaths.length === 1) return [{isHole: false, parentIndex: null}];
      const boxes = subpaths.map(d => {try {return SVGPathCommander.getPathBBox(d);} catch(error) {return null;}});
      const polygons = new Map();
      const polygonOf = (index) => {
            if(!polygons.has(index)) polygons.set(index, svg_samplePathPolygon(subpaths[index]));
            return polygons.get(index);
      };
      const containers = subpaths.map((d, index) => {
            const box = boxes[index];
            if(!box) return [];
            const start = SVGPathCommander.pathToAbsolute(d)[0];
            const probe = {x: start[1], y: start[2]};
            const result = [];
            for(let other = 0; other < subpaths.length; other++) {
                  if(other === index || !boxes[other]) continue;
                  const otherBox = boxes[other];
                  const boxInside = box.x >= otherBox.x - 0.01 && box.y >= otherBox.y - 0.01 && box.x + box.width <= otherBox.x + otherBox.width + 0.01 && box.y + box.height <= otherBox.y + otherBox.height + 0.01;
                  if(!boxInside || otherBox.width * otherBox.height <= box.width * box.height) continue;
                  if(svg_isPointInPolygon(probe, polygonOf(other))) result.push(other);
            }
            return result;
      });
      return containers.map((containing, index) => {
            const isHole = containing.length % 2 === 1;
            let parentIndex = null;
            if(isHole) {
                  //immediate container = the containing subpath that is itself inside the most others
                  parentIndex = containing.reduce((best, candidate) => (best === null || containers[candidate].length > containers[best].length ? candidate : best), null);
            }
            return {isHole, parentIndex};
      });
}

function svg_makeFromString(svgString) {
      let parser = new DOMParser();
      let parsedDocument = parser.parseFromString(svgString, "image/svg+xml");
      let parserError = parsedDocument.querySelector("parsererror");
      if(parserError) {
            throw new Error("Invalid SVG markup: " + parserError.textContent);
      }

      let svgElement = parsedDocument.documentElement;
      if(!svgElement || svgElement.nodeName.toLowerCase() != "svg") {
            svgElement = parsedDocument.querySelector("svg");
      }
      if(!svgElement) {
            throw new Error("Invalid SVG markup: no <svg> root element found.");
      }

      svgElement = svgElement.cloneNode(true);

      let g = document.createElementNS('http://www.w3.org/2000/svg', "g");
      g.id = "mainGcreatedByT";
      let numChildren = svgElement.children.length;

      for(let i = 0; i < numChildren; i++) {
            g.appendChild(svgElement.children[0]);
      }
      svgElement.appendChild(g);

      return svgElement;
}

function calculateAreaOfPolygon(vertices) {
      var total = 0;

      for(var i = 0, l = vertices.length; i < l; i++) {
            var addX = vertices[i].x;
            var addY = vertices[i == vertices.length - 1 ? 0 : i + 1].y;
            var subX = vertices[i == vertices.length - 1 ? 0 : i + 1].x;
            var subY = vertices[i].y;

            total += (addX * addY * 0.5);
            total -= (subX * subY * 0.5);
      }

      return Math.abs(total);
}

function convertPathToPolygon(pathElement, numberStepsPerPoint = 1) {
      var pathLen = pathElement.getTotalLength();
      //var numSteps = Math.floor(pathLen * 2);
      var numSteps = Math.floor(pathLen * numberStepsPerPoint);
      console.log("num of steps: " + numSteps);
      var points = [];
      for(var i = 0; i < numSteps; i++) {
            var p = pathElement.getPointAtLength(i * pathLen / numSteps);
            points.push(p);
      }
      console.log(points);
      return points;
}

function createPolygonFromPoints(points) {
      let newPolygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      let pointsStr = "";
      for(let i = 0; i < points.length; i++) {
            pointsStr += points[i].x + "," + points[i].y + " ";
      }
      newPolygon.setAttribute("points", pointsStr);
      newPolygon.style = "stroke:purple;stroke-width:0.1;fill:grey;opacity:0.3;";
      return newPolygon;
}

var TOL = Math.pow(10, -9); // Floating point error is likely to be above 1 epsilon

function _almostEqual(a, b, tolerance) {
      if(!tolerance) {
            tolerance = TOL;
      }
      return Math.abs(a - b) < tolerance;
}

// returns true if p lies on the line segment defined by AB, but not at any endpoints
// may need work!
function _onSegment(A, B, p, tolerance) {
      if(!tolerance) {
            tolerance = TOL;
      }

      // vertical line
      if(_almostEqual(A.x, B.x, tolerance) && _almostEqual(p.x, A.x, tolerance)) {
            if(!_almostEqual(p.y, B.y, tolerance) && !_almostEqual(p.y, A.y, tolerance) && p.y < Math.max(B.y, A.y, tolerance) && p.y > Math.min(B.y, A.y, tolerance)) {
                  return true;
            }
            else {
                  return false;
            }
      }

      // horizontal line
      if(_almostEqual(A.y, B.y, tolerance) && _almostEqual(p.y, A.y, tolerance)) {
            if(!_almostEqual(p.x, B.x, tolerance) && !_almostEqual(p.x, A.x, tolerance) && p.x < Math.max(B.x, A.x) && p.x > Math.min(B.x, A.x)) {
                  return true;
            }
            else {
                  return false;
            }
      }

      //range check
      if((p.x < A.x && p.x < B.x) || (p.x > A.x && p.x > B.x) || (p.y < A.y && p.y < B.y) || (p.y > A.y && p.y > B.y)) {
            return false;
      }


      // exclude end points
      if((_almostEqual(p.x, A.x, tolerance) && _almostEqual(p.y, A.y, tolerance)) || (_almostEqual(p.x, B.x, tolerance) && _almostEqual(p.y, B.y, tolerance))) {
            return false;
      }

      var cross = (p.y - A.y) * (B.x - A.x) - (p.x - A.x) * (B.y - A.y);

      if(Math.abs(cross) > tolerance) {
            return false;
      }

      var dot = (p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y);



      if(dot < 0 || _almostEqual(dot, 0, tolerance)) {
            return false;
      }

      var len2 = (B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y);



      if(dot > len2 || _almostEqual(dot, len2, tolerance)) {
            return false;
      }

      return true;
}

// return true if point is in the polygon, false if outside, and null if exactly on a point or edge
/**
 * 
 * @param {*} point {x,y}
 * @param {*} polygon [{x,y}, {x,y}, ...] 
 * @param {*} tolerance 
 * @see https://github.com/Jack000/SVGnest
 * @returns 
 */
function svgNest_pointInPolygon(point, polygon, tolerance) {
      if(!polygon || polygon.length < 3) {
            return null;
      }

      if(!tolerance) {
            tolerance = TOL;
      }

      var inside = false;
      var offsetx = polygon.offsetx || 0;
      var offsety = polygon.offsety || 0;

      for(var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            var xi = polygon[i].x + offsetx;
            var yi = polygon[i].y + offsety;
            var xj = polygon[j].x + offsetx;
            var yj = polygon[j].y + offsety;

            if(_almostEqual(xi, point.x, tolerance) && _almostEqual(yi, point.y, tolerance)) {
                  return null; // no result
            }

            if(_onSegment({x: xi, y: yi}, {x: xj, y: yj}, point, tolerance)) {
                  return null; // exactly on the segment
            }

            if(_almostEqual(xi, xj, tolerance) && _almostEqual(yi, yj, tolerance)) { // ignore very small lines
                  continue;
            }

            var intersect = ((yi > point.y) != (yj > point.y)) && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
            if(intersect) inside = !inside;
      }

      return inside;
}

/**
 * 
 * @param {*} point {x,y}
 * @param {*} precomputedPolygon - use precomputePolygon(polygon) function cached in a variable
 * @returns true or false 
 */
function gpt_isPointInPolygon(point, precomputedPolygon) {
      let {x, y} = point;
      const {polygon, constants, multiples} = precomputedPolygon;
      let inside = false;

      for(let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const yi = polygon[i].y;
            const yj = polygon[j].y;

            if((yi > y) !== (yj > y)) {
                  const xIntersect = multiples[i] * (y - yi) + polygon[i].x;
                  if(x < xIntersect) inside = !inside;
            }
      }

      return inside;
}

/**
 * 
 * @param {*} polygon [{x,y}, {x,y}, ...]
 * @returns cached polygon and calculations to avoid re-calculations, thus improving speed
 */
function gpt_precomputePolygon(polygon) {
      const constants = [];
      const multiples = [];

      for(let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const yi = polygon[i].y;
            const yj = polygon[j].y;
            const xi = polygon[i].x;
            const xj = polygon[j].x;

            if(yi === yj) {
                  constants.push(xi);
                  multiples.push(0);
            } else {
                  const c = (xi - (yi * (xj - xi)) / (yj - yi));
                  const m = (xj - xi) / (yj - yi);
                  constants.push(c);
                  multiples.push(m);
            }
      }

      return {polygon, constants, multiples};
}

// returns the rectangular bounding box of the given polygon
function getPolygonBounds(polygon) {
      if(!polygon || polygon.length < 3) {
            return null;
      }

      var xmin = polygon[0].x;
      var xmax = polygon[0].x;
      var ymin = polygon[0].y;
      var ymax = polygon[0].y;

      for(var i = 1; i < polygon.length; i++) {
            if(polygon[i].x > xmax) {
                  xmax = polygon[i].x;
            }
            else if(polygon[i].x < xmin) {
                  xmin = polygon[i].x;
            }

            if(polygon[i].y > ymax) {
                  ymax = polygon[i].y;
            }
            else if(polygon[i].y < ymin) {
                  ymin = polygon[i].y;
            }
      }

      return {
            x: xmin,
            y: ymin,
            width: xmax - xmin,
            height: ymax - ymin
      };
}

async function svg_getTotalPathArea_m2(svgStringOrObject, useShallowCopy = true) {
      let svg;

      if(useShallowCopy == true && typeof (svgStringOrObject) == "string") {
            svg = svg_makeFromString(svgStringOrObject);
            svg_convertShapesToPaths(svg);
            svg_formatCompoundPaths(svg);
      } else if(useShallowCopy == false) {
            svg = svgStringOrObject;
      } else {
            console.error("cannot use parameters");
      }

      let mainGroup = svg.querySelector("#mainGcreatedByT");
      let svgElements = mainGroup.querySelectorAll(".outerPath, .innerPath");

      let totalArea = 0;

      if(typeof (Worker) !== "undefined") {

            let webWorker = new Worker(GM_getResourceURL("SVGWebWorker"));
            let webWorkerFinished = false;

            let elementDs = [];
            let innerPathElements = [];
            for(let i = 0; i < svgElements.length; i++) {
                  elementDs.push(svgElements[i].getAttribute("d"));
                  innerPathElements.push(svgElements[i].classList.contains("innerPath"));
            }

            webWorker.postMessage({
                  elementDs: elementDs,
                  innerPathElements: innerPathElements
            });
            webWorker.onmessage = async function(event) {
                  if(event.data.totalArea) totalArea = event.data.totalArea;
                  if(event.data.shapeAreas) {

                        for(let i = 0; i < svgElements.length; i++) {
                              svgElements[i].setAttribute("data-area", event.data.shapeAreas[i]);
                        }

                  }
                  if(event.data.shapeAreaPolygons && svg) {
                        let shapeAreaPolygonData = [];
                        for(let i = 0; i < svgElements.length; i++) {
                              let element = svgElements[i];
                              if(element.classList.contains("outerPath") && !element.id) {
                                    element.id = generateUniqueID("outerPath-");
                              }
                              if(element.classList.contains("innerPath") && !element.getAttribute("data-outerPathParent")) {
                                    let parentGroup = element.closest("g");
                                    let siblingOuter = parentGroup?.querySelector(".outerPath");
                                    if(siblingOuter) {
                                          if(!siblingOuter.id) siblingOuter.id = generateUniqueID("outerPath-");
                                          element.setAttribute("data-outerPathParent", siblingOuter.id);
                                    }
                              }
                        }

                        for(let i = 0; i < svgElements.length; i++) {
                              let element = svgElements[i];
                              shapeAreaPolygonData.push({
                                    points: event.data.shapeAreaPolygons[i],
                                    isInner: element.classList.contains("innerPath"),
                                    outerParentId: element.getAttribute("data-outerPathParent") || null,
                                    elementId: element.id || null
                              });
                        }
                        svg.__shapeAreaPolygons = shapeAreaPolygonData;
                  }
                  console.log("%cWEB WORKER DATA AREAS", "background-color:yellow; color:black;");
                  console.log(event.data);
                  webWorker.terminate();
                  webWorkerFinished = true;
            };

            await LoopUntil(() => {if(webWorkerFinished == true) return true; else return false;});
            return totalArea;
      } else {
            console.error("window disabled worker :(");
      }
}

function svg_getTotalSize(svgStringOrObject, useShallowCopy = true) {
      let newSvg = null;
      let tempSvg = null;
      if(useShallowCopy == true && typeof (svgStringOrObject) == "string") {
            newSvg = svg_makeFromString(svgStringOrObject);
            tempSvg = newSvg;

            svg_convertShapesToPaths(newSvg);
            svg_formatCompoundPaths(newSvg);

            document.body.appendChild(newSvg);
            newSvg.style = "display:block;visibility:hidden";

            svgStringOrObject = newSvg.querySelector("#pathGroup").querySelectorAll(".outerPath");
      } else {
            newSvg = svgStringOrObject;
      }

      let pathGroup = newSvg?.querySelector ? newSvg.querySelector("#pathGroup") : null;

      let totalSize = {width: 0, height: 0};
      if(pathGroup) totalSize = {width: svg_pixelToMM(pathGroup.getBBox().width), height: svg_pixelToMM(pathGroup.getBBox().height)};

      if(tempSvg) deleteElement(tempSvg);

      return totalSize;
}

function svg_getTotalBoundingRectAreas_m2(svgStringOrObject, useShallowCopy = true) {
      let newSvg = null;
      let tempSvg = null;
      if(useShallowCopy == true && typeof (svgStringOrObject) == "string") {
            newSvg = svg_makeFromString(svgStringOrObject);
            tempSvg = newSvg;

            svg_convertShapesToPaths(newSvg);
            svg_formatCompoundPaths(newSvg);

            document.body.appendChild(newSvg);
            newSvg.style = "display:block;visibility:hidden";

            svgStringOrObject = newSvg.querySelector("#pathGroup").querySelectorAll(".outerPath");
      }

      let totalArea = 0;

      for(let i = 0; i < svgStringOrObject.length; i++) {
            if(svgStringOrObject[i].nodeName == "g" || svgStringOrObject[i].nodeName == "defs" || svgStringOrObject[i].nodeName == "style" || svgStringOrObject[i].nodeName == "text") continue;

            let element = svgStringOrObject[i];

            let boundingBox = element.getBBox();

            let elementWidth_mm = svg_pixelToMM(boundingBox.width);
            let elementHeight_mm = svg_pixelToMM(boundingBox.height);

            totalArea += elementWidth_mm * elementHeight_mm;
      }

      totalArea /= 1000000;

      if(tempSvg) deleteElement(tempSvg);

      return totalArea;
}

function svg_getPathQty(svgStringOrObject) {
      let newSvg = null;
      let tempSvg = null;
      let useShallowCopy = true;
      if(useShallowCopy == true && typeof (svgStringOrObject) == "string") {
            newSvg = svg_makeFromString(svgStringOrObject);
            tempSvg = newSvg;

            svg_convertShapesToPaths(newSvg);
            svg_formatCompoundPaths(newSvg);

            document.body.appendChild(newSvg);
            newSvg.style = "display:block;visibility:hidden";

            svgStringOrObject = newSvg.querySelector("#pathGroup").getElementsByTagNameNS("http://www.w3.org/2000/svg", "path");
      }
      let returnObject = {
            totalQty: 0,
            innerPaths: 0,
            outerPaths: 0
      };

      for(let i = 0; i < svgStringOrObject.length; i++) {
            if(svgStringOrObject[i].nodeName == "g" || svgStringOrObject[i].nodeName == "defs" || svgStringOrObject[i].nodeName == "style" || svgStringOrObject[i].nodeName == "text") continue;

            let element = svgStringOrObject[i];

            if(element.className.baseVal.includes("outerPath")) returnObject.outerPaths++;
            if(element.className.baseVal.includes("innerPath")) returnObject.innerPaths++;

            returnObject.totalQty++;
      }

      if(tempSvg) deleteElement(tempSvg);

      return returnObject;
}

/**
 * Annotations in stored drawings: never shapes (not split, restyled, selectable, or counted in stats / overall bounds), just drawn.
 *   [data-tsvg-measurement] - TSVGMeasurement groups (per-sheet / per-drop sizes)
 *   [data-tsvg-reference]   - reference outlines, e.g. the panel drawn dashed under the vinyl in the Vinyl Join Helper
 */
const SVG_ANNOTATION_SELECTOR = "[data-tsvg-measurement], [data-tsvg-reference]";

/** Is this element part of an annotation (measurement or reference outline)? Those are drawn with the artwork and must never be treated as shapes. */
function svg_isMeasurementAnnotation(element) {
      return !!(element && element.closest && element.closest(SVG_ANNOTATION_SELECTOR));
}

function svg_convertShapesToPaths(svgObject) {
      let svgElements = svgObject.getElementsByTagName("*");
      let supportedTypes = ['rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline'];

      for(let i = 0; i < svgElements.length; i++) {
            if(!supportedTypes.includes(svgElements[i].nodeName)) continue;
            //measurement lines/handles stay as they are - they're annotation, not geometry
            if(svg_isMeasurementAnnotation(svgElements[i])) continue;

            let newShape = SVGPathCommander.shapeToPath(svgElements[i], /*transferAllAttributes*/true);
      }

      return svgObject;
}

function svg_formatCompoundPaths(svgObject) {

      let mainGroup = svgObject.querySelector("#mainGcreatedByT");
      let pathGroup = svgObject.querySelector("#pathGroup");

      if(!pathGroup) {
            pathGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            pathGroup.id = "pathGroup";
            mainGroup.appendChild(pathGroup);
      }

      //measurement annotations (e.g. a stored Join Helper's per-sheet sizes) are kept where they are and not counted as shapes
      let svgElements = Array.from(mainGroup.getElementsByTagName("path")).filter(path => !svg_isMeasurementAnnotation(path));

      //format outer/inner paths
      for(let i = svgElements.length - 1; i >= 0; i--) {

            let pathClass = svgElements[i].classList;

            if(pathClass.contains("innerPath") || pathClass.contains("outerPath")) continue;

            let pathString = svgElements[i].getAttribute("d");
            let sourcePath = svgElements[i];
            let sourceStyle = sourcePath.getAttribute("style") || "";
            let sourceFill = svg_getShapeFill(sourcePath);
            let sourceStroke = svg_getShapeStroke(sourcePath);

            //Split into subpaths (handles relative "m" after "z" and lowercase "z"), then decide holes by containment.
            //Previously every subpath after the first was treated as a hole, so separate pieces of one compound path
            //(the stem of an "i", "%", grouped shapes) were drawn white and their area subtracted.
            let subpaths = [];
            let subpathRoles = [];
            try {
                  subpaths = svg_splitPathIntoSubpaths(pathString || "");
                  subpathRoles = svg_classifySubpaths(subpaths);
            } catch(error) {
                  console.warn("[TamperScript] couldn't split compound path - kept as one shape", error);
                  subpaths = pathString ? [pathString] : [];
                  subpathRoles = subpaths.map(() => ({isHole: false, parentIndex: null}));
            }

            //Shape Group:
            let newPathGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            newPathGroup.id = "newPathGroup";
            pathGroup.appendChild(newPathGroup);

            let outerPathIds = subpaths.map((subpath, j) => subpathRoles[j].isHole ? null : generateUniqueID("outerPath-"));
            for(let j = 0; j < subpaths.length; j++) {
                  let role = subpathRoles[j];

                  //Outer shape
                  if(!role.isHole) {
                        let outerPathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");
                        outerPathElement.setAttribute("d", subpaths[j]);
                        svg_copyPathPresentationAttributes(sourcePath, outerPathElement);
                        outerPathElement.style.cssText += sourceStyle ? ";" + sourceStyle : "";
                        //solid, except shapes drawn see-through on purpose (Vinyl Join Helper drops over the panel outline)
                        outerPathElement.style.opacity = sourcePath.hasAttribute("data-tsvg-translucent") ? (sourcePath.getAttribute("opacity") || "0.5") : "1";
                        outerPathElement.style.stroke = sourceStroke;
                        outerPathElement.style.fill = sourceFill;
                        outerPathElement.className.baseVal = "outerPath";
                        outerPathElement.id = outerPathIds[j];
                        newPathGroup.appendChild(outerPathElement);
                  }
                  //Hole inside another subpath
                  else {
                        let innerPathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");
                        innerPathElement.setAttribute("d", subpaths[j]);
                        svg_copyPathPresentationAttributes(sourcePath, innerPathElement);
                        innerPathElement.style.cssText += sourceStyle ? ";" + sourceStyle : "";
                        innerPathElement.style.opacity = "1";
                        innerPathElement.style.stroke = sourceStroke;
                        innerPathElement.style.fill = "#fffffe";
                        innerPathElement.className.baseVal = "innerPath";
                        let parentId = role.parentIndex !== null ? outerPathIds[role.parentIndex] : null;
                        if(parentId) innerPathElement.setAttribute("data-outerPathParent", parentId);
                        newPathGroup.appendChild(innerPathElement);
                  }
            }

            //remove previous unformatted elements
            deleteElement(svgElements[i]);
            svgElements.splice(i, 1);
      }

      //Delete Un-used <g> (emptied above) - but never measurement annotations, or groups holding them
      mainGroup.querySelectorAll('g:not([id])').forEach(group => {
            if(svg_isMeasurementAnnotation(group) || group.querySelector(SVG_ANNOTATION_SELECTOR)) return;
            deleteElement(group);
      });

      return svgObject;
}


function svg_copyPathPresentationAttributes(sourcePath, targetPath) {
      if(!sourcePath || !targetPath) return;

      const excludedAttributes = new Set(["d", "id", "class", "style", "data-outerPathParent"]);
      for(let i = 0; i < sourcePath.attributes.length; i++) {
            let attr = sourcePath.attributes[i];
            if(excludedAttributes.has(attr.name)) continue;
            targetPath.setAttribute(attr.name, attr.value);
      }
}

function svg_getShapeFill(pathElement) {
      if(!pathElement) return "#fffffe";

      let computedStyle = window.getComputedStyle(pathElement);
      let computedFill = computedStyle?.fill;
      if(computedFill && computedFill !== "none" && computedFill !== "transparent") return computedFill;

      let attrFill = pathElement.getAttribute("fill");
      if(attrFill && attrFill !== "none" && attrFill !== "transparent") return attrFill;

      let styleFill = pathElement.style?.fill;
      if(styleFill && styleFill !== "none" && styleFill !== "transparent") return styleFill;

      return "#fffffe";
}

function svg_getShapeStroke(pathElement) {
      if(!pathElement) return "";

      let computedStyle = window.getComputedStyle(pathElement);
      let computedStroke = computedStyle?.stroke;
      if(computedStroke && computedStroke !== "none" && computedStroke !== "transparent") return computedStroke;

      let attrStroke = pathElement.getAttribute("stroke");
      if(attrStroke && attrStroke !== "none" && attrStroke !== "transparent") return attrStroke;

      let styleStroke = pathElement.style?.stroke;
      if(styleStroke && styleStroke !== "none" && styleStroke !== "transparent") return styleStroke;

      return "";
}

const SummarizePathString = (function() {
      const
            regSplit = /([\+\-.0-9]+)|\s*[\s,]\s*/
            , isLowerCase = str => /^[a-z]*$/.test(str)
            , codPath =
            {
                  M: ['x', 'y']
                  , L: ['x', 'y']
                  , H: ['x']
                  , V: ['y']
                  , Z: []
                  , C: ['x1', 'y1', 'x2', 'y2', 'x', 'y']
                  , S: ['x2', 'y2', 'x', 'y']
                  , Q: ['x1', 'y1', 'x', 'y']
                  , T: ['x', 'y']
                  , A: ['rX', 'rY', 'rotation', 'arc', 'sweep', 'x', 'y']
            };
      return function(pathStr) {
            let
                  res = []
                  , arr = pathStr.split(regSplit).filter(Boolean)
                  , relativ = false
                  ;
            for(let i = 0; i < arr.length;) {
                  let cmd = isNaN(arr[i]) ? arr[i++] : relativ ? 'l' : 'L';
                  relativ = isLowerCase(cmd);
                  res.push(codPath[cmd.toUpperCase()].reduce((a, c) => {a[c] = Number(arr[i++]); return a;}, {cmd}));
            }
            return res;
      };
})();

class TSVGRectangle {

      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            this.patternId = `pattern-${Math.random().toString(36).substr(2, 8)}`;

            this.options = {
                  x: 0,
                  y: 0,
                  width: 100,
                  height: 50,
                  rx: 0,
                  ry: 0,
                  miter: 40,
                  miterSides: [],
                  fill: 'blue',
                  stroke: 'black',
                  strokeWidth: 1,
                  origin: 'top-left',
                  usePattern: false,
                  patternType: 'hatch45',// Available patternType values: 'hatch45', 'hatchHorizontal', 'hatchVertical', 'soil'
                  hatchFill: 'none',
                  hatchLineColor: 'black',
                  hatchLineWidth: 4,
                  hatchSpacing: 20,
                  ...options
            };

            if(this.options.usePattern) {
                  const fillColor = this.options.hatchFill === 'none'
                        ? this.options.fill
                        : this.options.hatchFill;
                  this.ensurePattern(fillColor);
                  this.options.fill = `url(#${this.patternId})`;
            }

            this.rect = this.createRectangle();
      }

      camelToKebab(str) {
            return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
      }

      ensurePattern(hatchFill) {
            const svgNS = 'http://www.w3.org/2000/svg';
            this.defs = document.createElementNS(svgNS, 'defs');

            let pattern;
            switch(this.options.patternType) {
                  case 'hatchHorizontal':
                        pattern = this.createHatchHorizontalPattern(svgNS, hatchFill);
                        break;
                  case 'hatchVertical':
                        pattern = this.createHatchVerticalPattern(svgNS, hatchFill);
                        break;
                  case 'soil':
                        pattern = this.createSoilPattern(svgNS, hatchFill);
                        break;
                  case 'hatch45':
                  default:
                        pattern = this.createHatch45Pattern(svgNS, hatchFill);
            }

            this.defs.appendChild(pattern);
            const svg = this.parentToAppendTo.closest('svg');
            if(svg) svg.insertBefore(this.defs, svg.firstChild);
      }

      createHatch45Pattern(svgNS, hatchFill) {
            const spacing = this.options.hatchSpacing;
            const pattern = document.createElementNS(svgNS, 'pattern');
            pattern.setAttribute('id', this.patternId);
            pattern.setAttribute('patternUnits', 'userSpaceOnUse');
            pattern.setAttribute('width', spacing);
            pattern.setAttribute('height', spacing);
            pattern.setAttribute('patternTransform', 'rotate(45)');

            const background = document.createElementNS(svgNS, 'rect');
            background.setAttribute('width', spacing);
            background.setAttribute('height', spacing);
            background.setAttribute('fill', hatchFill);
            pattern.appendChild(background);

            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', '0');
            line.setAttribute('y1', '0');
            line.setAttribute('x2', '0');
            line.setAttribute('y2', spacing);
            line.setAttribute('stroke', this.options.hatchLineColor);
            line.setAttribute('stroke-width', this.options.hatchLineWidth);
            pattern.appendChild(line);

            return pattern;
      }

      createHatchHorizontalPattern(svgNS, hatchFill) {
            const spacing = this.options.hatchSpacing;
            const pattern = document.createElementNS(svgNS, 'pattern');
            pattern.setAttribute('id', this.patternId);
            pattern.setAttribute('patternUnits', 'userSpaceOnUse');
            pattern.setAttribute('width', spacing);
            pattern.setAttribute('height', spacing);

            const background = document.createElementNS(svgNS, 'rect');
            background.setAttribute('width', spacing);
            background.setAttribute('height', spacing);
            background.setAttribute('fill', hatchFill);
            pattern.appendChild(background);

            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', '0');
            line.setAttribute('y1', '0');
            line.setAttribute('x2', spacing);
            line.setAttribute('y2', '0');
            line.setAttribute('stroke', this.options.hatchLineColor);
            line.setAttribute('stroke-width', this.options.hatchLineWidth);
            pattern.appendChild(line);

            return pattern;
      }

      createHatchVerticalPattern(svgNS, hatchFill) {
            const spacing = this.options.hatchSpacing;
            const pattern = document.createElementNS(svgNS, 'pattern');
            pattern.setAttribute('id', this.patternId);
            pattern.setAttribute('patternUnits', 'userSpaceOnUse');
            pattern.setAttribute('width', spacing);
            pattern.setAttribute('height', spacing);

            const background = document.createElementNS(svgNS, 'rect');
            background.setAttribute('width', spacing);
            background.setAttribute('height', spacing);
            background.setAttribute('fill', hatchFill);
            pattern.appendChild(background);

            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', '0');
            line.setAttribute('y1', '0');
            line.setAttribute('x2', '0');
            line.setAttribute('y2', spacing);
            line.setAttribute('stroke', this.options.hatchLineColor);
            line.setAttribute('stroke-width', this.options.hatchLineWidth);
            pattern.appendChild(line);

            return pattern;
      }

      createSoilPattern(svgNS, hatchFill) {
            const patternSize = 240;
            const pattern = document.createElementNS(svgNS, 'pattern');
            pattern.setAttribute('id', this.patternId);
            pattern.setAttribute('patternUnits', 'userSpaceOnUse');
            pattern.setAttribute('width', patternSize);
            pattern.setAttribute('height', patternSize);

            const background = document.createElementNS(svgNS, 'rect');
            background.setAttribute('width', patternSize);
            background.setAttribute('height', patternSize);
            background.setAttribute('fill', hatchFill);
            pattern.appendChild(background);

            const specks = [
                  {cx: 36, cy: 60, r: 9.6},
                  {cx: 180, cy: 84, r: 12},
                  {cx: 120, cy: 180, r: 7.2},
                  {cx: 72, cy: 132, r: 8.4},
                  {cx: 216, cy: 216, r: 6}
            ];
            specks.forEach(s => {
                  const dot = document.createElementNS(svgNS, 'circle');
                  dot.setAttribute('cx', s.cx);
                  dot.setAttribute('cy', s.cy);
                  dot.setAttribute('r', s.r);
                  dot.setAttribute('fill', this.options.hatchLineColor);
                  pattern.appendChild(dot);
            });

            return pattern;
      }

      adjustCoordinatesForOrigin(x, y, width, height, origin) {
            switch(origin) {
                  case 'TL': case 'top-left': return {x, y};
                  case 'T': case 'top-middle': return {x: x - width / 2, y};
                  case 'TR': case 'top-right': return {x: x - width, y};
                  case 'L': case 'center-left': return {x, y: y - height / 2};
                  case 'M': case 'center': return {x: x - width / 2, y: y - height / 2};
                  case 'R': case 'center-right': return {x: x - width, y: y - height / 2};
                  case 'BL': case 'bottom-left': return {x, y: y - height};
                  case 'B': case 'bottom-middle': return {x: x - width / 2, y: y - height};
                  case 'BR': case 'bottom-right': return {x: x - width, y: y - height};
                  default: return {x, y};
            }
      }

      createRectangle() {
            const svgNS = 'http://www.w3.org/2000/svg';
            let rect = document.createElementNS(svgNS, 'rect');
            if(this.options.miter && this.options.miterSides.length > 0) {
                  rect = document.createElementNS(svgNS, 'polygon');
            }

            const {x, y, width, height, origin, ...attrs} = this.options;
            const adjusted = this.adjustCoordinatesForOrigin(x, y, width, height, origin);
            const has = side => this.options.miterSides.includes(side);
            const miter = this.options.miter;
            const points = [];

            if(has('top-left')) {
                  points.push([adjusted.x, adjusted.y + miter]);
                  points.push([adjusted.x + miter, adjusted.y]);
            } else {
                  points.push([adjusted.x, adjusted.y]);
            }
            if(has('top-right')) {
                  points.push([adjusted.x + width - miter, adjusted.y]);
                  points.push([adjusted.x + width, adjusted.y + miter]);
            } else {
                  points.push([adjusted.x + width, adjusted.y]);
            }
            if(has('bottom-right')) {
                  points.push([adjusted.x + width, adjusted.y + height - miter]);
                  points.push([adjusted.x + width - miter, adjusted.y + height]);
            } else {
                  points.push([adjusted.x + width, adjusted.y + height]);
            }
            if(has('bottom-left')) {
                  points.push([adjusted.x + miter, adjusted.y + height]);
                  points.push([adjusted.x, adjusted.y + height - miter]);
            } else {
                  points.push([adjusted.x, adjusted.y + height]);
            }

            if(rect.tagName === 'polygon') {
                  rect.setAttribute('points', points.map(p => p.join(',')).join(' '));
            } else {
                  rect.setAttribute('x', adjusted.x);
                  rect.setAttribute('y', adjusted.y);
                  rect.setAttribute('width', width);
                  rect.setAttribute('height', height);
            }

            for(const key in attrs) {
                  if(key !== 'origin') {
                        rect.setAttribute(this.camelToKebab(key), attrs[key]);
                  }
            }

            this.parentToAppendTo.appendChild(rect);
            return rect;
      }

      updateAttributes(newOptions = {}) {
            Object.assign(this.options, newOptions);
            if(this.options.usePattern) {
                  const fillColor = this.options.hatchFill === 'none'
                        ? this.options.fill
                        : this.options.hatchFill;
                  this.ensurePattern(fillColor);
                  this.options.fill = `url(#${this.patternId})`;
            }

            const {x, y, width, height, origin} = this.options;
            const adjusted = this.adjustCoordinatesForOrigin(x, y, width, height, origin);
            const has = side => this.options.miterSides.includes(side);
            const miter = this.options.miter;
            const points = [];

            if(has('top-left')) {
                  points.push([adjusted.x, adjusted.y + miter]);
                  points.push([adjusted.x + miter, adjusted.y]);
            } else {
                  points.push([adjusted.x, adjusted.y]);
            }
            if(has('top-right')) {
                  points.push([adjusted.x + width - miter, adjusted.y]);
                  points.push([adjusted.x + width, adjusted.y + miter]);
            } else {
                  points.push([adjusted.x + width, adjusted.y]);
            }
            if(has('bottom-right')) {
                  points.push([adjusted.x + width, adjusted.y + height - miter]);
                  points.push([adjusted.x + width - miter, adjusted.y + height]);
            } else {
                  points.push([adjusted.x + width, adjusted.y + height]);
            }
            if(has('bottom-left')) {
                  points.push([adjusted.x + miter, adjusted.y + height]);
                  points.push([adjusted.x, adjusted.y + height - miter]);
            } else {
                  points.push([adjusted.x, adjusted.y + height]);
            }

            if(this.rect.tagName === 'polygon') {
                  this.rect.setAttribute('points', points.map(p => p.join(',')).join(' '));
            } else {
                  this.rect.setAttribute('x', adjusted.x);
                  this.rect.setAttribute('y', adjusted.y);
                  this.rect.setAttribute('width', width);
                  this.rect.setAttribute('height', height);
            }

            for(const key in newOptions) {
                  if(!['x', 'y', 'width', 'height', 'origin'].includes(key)) {
                        this.rect.setAttribute(this.camelToKebab(key), newOptions[key]);
                  }
            }
      }

      getAttribute(attr) {
            return this.rect.getAttribute(attr);
      }

      setAttribute(attr, value) {
            this.options[attr] = value;
            if(['x', 'y', 'width', 'height', 'origin', 'miter', 'miterSides', 'usePattern', 'hatchFill', 'hatchLineColor', 'hatchLineWidth', 'hatchSpacing', 'patternType'].includes(attr)) {
                  this.updateAttributes({});
            } else {
                  this.rect.setAttribute(this.camelToKebab(attr), value);
            }
      }

      Delete() {
            if(this.rect?.parentNode) {
                  this.rect.parentNode.removeChild(this.rect);
            }
            if(this.defs?.parentNode) {
                  this.defs.parentNode.removeChild(this.defs);
            }
      }
}






class TSVGLine {
      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            this.options = {
                  x1: 0,
                  y1: 0,
                  x2: 100,
                  y2: 100,
                  stroke: 'black',
                  strokeWidth: 2,
                  ...options // Override defaults with user options
            };
            if(this.options.width) this.options.x2 += this.options.width;
            if(this.options.height) this.options.y2 += this.options.height;

            this.line = this.createLine();
      }

      createLine() {
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

            for(const key in this.options) {
                  line.setAttribute(key, this.options[key]);
            }

            this.parentToAppendTo.appendChild(line);
            return line;
      }

      updateAttributes(newOptions = {}) {
            Object.assign(this.options, newOptions);
            for(const key in newOptions) {
                  this.line.setAttribute(key, newOptions[key]);
            }
      }

      getAttribute(attr) {
            return this.line.getAttribute(attr);
      }

      setAttribute(attr, value) {
            this.options[attr] = value;
            this.line.setAttribute(attr, value);
      }

      Delete() {
            deleteElement(this.line);
      }
}

class TSVGCircle {
      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            this.hatchId = `hatch45-${Math.random().toString(36).substr(2, 8)}`; // Unique hatch ID

            this.options = {
                  cx: 50,
                  cy: 50,
                  r: 25,
                  stroke: 'black',
                  strokeWidth: 2,
                  fill: 'blue',
                  origin: 'center',
                  usePattern: false,
                  hatchFill: 'none',
                  hatchLineColor: 'black',
                  hatchLineWidth: 4,
                  hatchSpacing: 20,
                  ...options
            };

            if(this.options.usePattern) {
                  this.ensureHatchPattern(this.options.hatchFill === 'none' ? this.options.fill : this.options.hatchFill);
                  this.options.fill = `url(#${this.hatchId})`;
            }

            this.circle = this.createCircle();
      }

      ensureHatchPattern(hatchFill) {
            const spacing = this.options.hatchSpacing || 10;
            const svgNS = 'http://www.w3.org/2000/svg';
            this.defs = document.createElementNS(svgNS, 'defs');
            const pattern = document.createElementNS(svgNS, 'pattern');
            pattern.setAttribute('id', this.hatchId);
            pattern.setAttribute('patternUnits', 'userSpaceOnUse');
            pattern.setAttribute('width', spacing);
            pattern.setAttribute('height', spacing);
            pattern.setAttribute('patternTransform', 'rotate(45)');

            const background = document.createElementNS(svgNS, 'rect');
            background.setAttribute('width', spacing);
            background.setAttribute('height', spacing);
            background.setAttribute('fill', hatchFill || 'none');

            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', '0');
            line.setAttribute('y1', '0');
            line.setAttribute('x2', '0');
            line.setAttribute('y2', spacing);
            line.setAttribute('stroke', this.options.hatchLineColor);
            line.setAttribute('stroke-width', this.options.hatchLineWidth);

            pattern.appendChild(background);
            pattern.appendChild(line);
            this.defs.appendChild(pattern);

            const svg = this.parentToAppendTo.closest('svg');
            if(svg) svg.insertBefore(this.defs, svg.firstChild);
      }

      adjustCoordinatesForOrigin(cx, cy, origin) {
            switch(origin) {
                  case "TL": case 'top-left': return {cx, cy};
                  case "T": case 'top-middle': return {cx, cy};
                  case "TR": case 'top-right': return {cx, cy};
                  case "L": case 'center-left': return {cx, cy};
                  case "M": case 'center': return {cx, cy};
                  case "R": case 'center-right': return {cx, cy};
                  case "BL": case 'bottom-left': return {cx, cy};
                  case "B": case 'bottom-middle': return {cx, cy};
                  case "BR": case 'bottom-right': return {cx, cy};
                  default: return {cx, cy};
            }
      }

      createCircle() {
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            const {cx, cy, origin, ...attrs} = this.options;
            const adjusted = this.adjustCoordinatesForOrigin(cx, cy, origin);

            circle.setAttribute('cx', adjusted.cx);
            circle.setAttribute('cy', adjusted.cy);

            for(const key in attrs) {
                  if(key !== 'origin') circle.setAttribute(key, attrs[key]);
            }

            this.parentToAppendTo.appendChild(circle);
            return circle;
      }

      updateAttributes(newOptions = {}) {
            Object.assign(this.options, newOptions);

            if(this.options.usePattern) {
                  this.ensureHatchPattern(this.options.hatchFill === 'none' ? this.options.fill : this.options.hatchFill);
                  this.options.fill = `url(#${this.hatchId})`;
            }

            const {cx, cy, origin} = this.options;
            const adjusted = this.adjustCoordinatesForOrigin(cx, cy, origin);

            this.circle.setAttribute('cx', adjusted.cx);
            this.circle.setAttribute('cy', adjusted.cy);

            for(const key in this.options) {
                  if(!['cx', 'cy', 'origin'].includes(key)) {
                        this.circle.setAttribute(key, this.options[key]);
                  }
            }
      }

      getAttribute(attr) {
            return this.circle.getAttribute(attr);
      }

      setAttribute(attr, value) {
            this.options[attr] = value;
            if(['cx', 'cy', 'origin', 'usePattern', 'hatchFill', 'hatchLineColor', 'hatchLineWidth', 'hatchSpacing'].includes(attr)) {
                  this.updateAttributes({});
            } else {
                  this.circle.setAttribute(attr, value);
            }
      }

      Delete() {
            if(this.circle?.parentNode) {
                  this.circle.parentNode.removeChild(this.circle);
            }
            if(this.defs?.parentNode) {
                  this.defs.parentNode.removeChild(this.defs);
            }
      }
}


class TSVGEllipse {
      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            this.options = {
                  cx: 50,
                  cy: 50,
                  rx: 40,
                  ry: 20,
                  fill: 'blue',
                  stroke: 'black',
                  strokeWidth: 2,
                  ...options // Override defaults with user options
            };

            this.ellipse = this.createEllipse();
      }

      createEllipse() {
            const ellipse = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');

            for(const key in this.options) {
                  ellipse.setAttribute(key, this.options[key]);
            }

            this.parentToAppendTo.appendChild(ellipse);
            return ellipse;
      }

      updateAttributes(newOptions = {}) {
            Object.assign(this.options, newOptions);
            for(const key in newOptions) {
                  this.ellipse.setAttribute(key, newOptions[key]);
            }
      }

      getAttribute(attr) {
            return this.ellipse.getAttribute(attr);
      }

      setAttribute(attr, value) {
            this.options[attr] = value;
            this.ellipse.setAttribute(attr, value);
      }

      Delete() {
            deleteElement(this.ellipse);
      }
}

class TSVGPolygon {
      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            this.options = {
                  points: [], // Array of {x, y} objects
                  fill: 'blue',
                  stroke: 'black',
                  strokeWidth: 2,
                  ...options // Override defaults with user options
            };
            this.polygon = this.createPolygon();
      }

      createPolygon() {
            const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            this.updateAttributes(this.options);
            this.parentToAppendTo.appendChild(polygon);
            return polygon;
      }

      updateAttributes(newOptions = {}) {
            if(newOptions.points) {
                  newOptions.points = newOptions.points.map(point => `${point.x},${point.y}`).join(" ");
            }
            Object.assign(this.options, newOptions);
            for(const key in newOptions) {
                  this.polygon.setAttribute(key, newOptions[key]);
            }
      }

      getAttribute(attr) {
            if(attr === 'points') {
                  return this.options.points.split(" ").map(point => {
                        const [x, y] = point.split(",").map(Number);
                        return {x, y};
                  });
            }
            return this.polygon.getAttribute(attr);
      }

      setAttribute(attr, value) {
            if(attr === 'points') {
                  value = value.map(point => `${point.x},${point.y}`).join(" ");
            }
            this.options[attr] = value;
            this.polygon.setAttribute(attr, value);
      }

      Delete() {
            deleteElement(this.polygon);
      }
}

class TSVGText {
      constructor(parentToAppendTo, options = {}) {
            this.parentToAppendTo = parentToAppendTo;
            // Updated default options. The "anchor" option now drives both horizontal and vertical alignment.
            this.options = {
                  x: 0,
                  y: 0,
                  text: '',
                  fontSize: '16px',
                  fill: 'black',
                  anchor: "middle", // Default anchor set to center middle
                  ...options // Override defaults with user options
            };
            this.textElement = this.createText();
            // If an anchor is provided, update the text element accordingly.
            if(this.options.anchor) {
                  this.setAnchor(this.options.anchor);
            }
      }

      createText() {
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            this.textElement = text;
            // Set basic attributes first.
            this.updateAttributes(this.options);
            text.textContent = this.options.text;
            this.parentToAppendTo.appendChild(text);
            return text;
      }

      updateAttributes(newOptions = {}) {
            Object.assign(this.options, newOptions);
            for(const key in newOptions) {
                  this.textElement.setAttribute(key, newOptions[key]);
            }
      }

      getAttribute(attr) {
            return this.textElement.getAttribute(attr);
      }

      setAttribute(attr, value) {
            this.options[attr] = value;
            this.textElement.setAttribute(attr, value);
      }

      /**
       * setAnchor(anchor)
       * Allows the user to set the text anchor using strings such as "top", "left", "bottom", "right",
       * or compound strings like "top left", "bottom right", etc.
       */
      setAnchor(anchor) {
            this.options.anchor = anchor;
            // Split the input into words and standardize to lowercase.
            const words = anchor.toLowerCase().split(" ");
            let horizontal = null;
            let vertical = null;

            if(words.length === 1) {
                  // If only one word is provided, decide based on the word:
                  if(["left", "right", "center"].includes(words[0])) {
                        horizontal = words[0];
                        vertical = "middle"; // default vertical alignment
                  } else if(["top", "bottom"].includes(words[0])) {
                        vertical = words[0];
                        horizontal = "center"; // default horizontal alignment
                  } else {
                        // Fallback to center if unrecognized.
                        horizontal = "center";
                        vertical = "middle";
                  }
            } else {
                  // If two words are provided, check for a vertical word.
                  if(["top", "bottom"].includes(words[0])) {
                        vertical = words[0];
                        horizontal = words[1];
                  } else {
                        horizontal = words[0];
                        vertical = words[1];
                  }
            }

            // Map horizontal alignment to SVG text-anchor values.
            let textAnchorValue;
            switch(horizontal) {
                  case "left":
                        textAnchorValue = "start";
                        break;
                  case "right":
                        textAnchorValue = "end";
                        break;
                  default:
                        textAnchorValue = "middle";
            }

            // Map vertical alignment to SVG dominant-baseline values.
            let dominantBaselineValue;
            switch(vertical) {
                  case "top":
                        dominantBaselineValue = "hanging";
                        break;
                  case "bottom":
                        dominantBaselineValue = "baseline";
                        break;
                  default:
                        dominantBaselineValue = "middle";
            }

            // Update the text element with the computed anchor values.
            this.setAttribute("text-anchor", textAnchorValue);
            this.setAttribute("dominant-baseline", dominantBaselineValue);
      }

      Delete() {
            deleteElement(this.textElement);
      }
}

function createCenteredRectangleNumber(parentToAppendTo, number, x, y, width, height) {
      return new TSVGText(parentToAppendTo, {
            x: x + width / 2,
            y: y + height / 2,
            text: number,
            "font-size": Math.max(20, Math.min(width, height) * 0.2) + "px",
            fill: COLOUR.Black,
            anchor: "center"
      });
}

function getRandomPointsInPath(pathElement, numberOfPoints) {
      if(!(pathElement instanceof SVGPathElement)) {
            throw new Error("Expected an SVGPathElement");
      }

      const bbox = pathElement.getBBox();
      const pathLength = pathElement.getTotalLength();
      const points = [];

      const canvas = document.createElement("canvas");
      canvas.width = bbox.width;
      canvas.height = bbox.height;
      const ctx = canvas.getContext("2d");

      // Convert SVG path to canvas path
      const path2d = new Path2D(pathElement.getAttribute("d"));

      let attempts = 0;
      const maxAttempts = numberOfPoints * 100;

      while(points.length < numberOfPoints && attempts < maxAttempts) {
            const x = bbox.x + Math.random() * bbox.width;
            const y = bbox.y + Math.random() * bbox.height;
            if(ctx.isPointInPath(path2d, x, y)) {
                  points.push({x, y});
            }
            attempts++;
      }

      if(points.length < numberOfPoints) {
            console.warn(`Only found ${points.length} points after ${attempts} attempts`);
      }

      return points;
}

class TSVGMeasurement {
      static idCounter = 0;

      constructor(svgElement, options = {}) {
            if(!(svgElement instanceof SVGElement)) {
                  throw new Error("First argument must be an SVG element.");
            }

            this.svgElement = svgElement;
            this.subMeasures = [];

            const {
                  x1, y1, x2, y2,
                  target,
                  direction = "both",
                  sides = [],
                  autoLabel = false,
                  unit = "mm",
                  scale = 1,
                  precision = 0,
                  arrowSize = 30,
                  textOffset = 100,
                  stroke = "#000",
                  lineWidth = 1,
                  fontSize = "12px",
                  tickLength = 100,
                  handleRadius = 8,
                  offsetX = 0,
                  offsetY = 0,
                  textBackgroundColor = null,
                  sideHint = null
            } = options;

            this.sideHint = sideHint;

            if(target instanceof SVGGraphicsElement) {
                  const bbox = target.getBBox();

                  const apply = (cond, x1, y1, x2, y2, sideHint) => {
                        if(cond) {
                              this.subMeasures.push(new TSVGMeasurement(svgElement, {
                                    x1, y1, x2, y2,
                                    autoLabel, unit, scale, precision,
                                    arrowSize, textOffset, stroke, fontSize,
                                    tickLength, handleRadius, lineWidth,
                                    sideHint,
                                    textBackgroundColor
                              }));
                        }
                  };

                  const useSides = sides.length > 0;
                  const doWidth = direction === "width" || direction === "both";
                  const doHeight = direction === "height" || direction === "both";

                  apply(useSides ? sides.includes("top") : doWidth,
                        bbox.x, bbox.y - offsetY, bbox.x + bbox.width, bbox.y - offsetY, 'top');

                  apply(useSides ? sides.includes("bottom") : doWidth,
                        bbox.x, bbox.y + bbox.height + offsetY, bbox.x + bbox.width, bbox.y + bbox.height + offsetY, 'bottom');

                  apply(useSides ? sides.includes("left") : doHeight,
                        bbox.x - offsetX, bbox.y, bbox.x - offsetX, bbox.y + bbox.height, 'left');

                  apply(useSides ? sides.includes("right") : doHeight,
                        bbox.x + bbox.width + offsetX, bbox.y, bbox.x + bbox.width + offsetX, bbox.y + bbox.height, 'right');

                  return;
            }

            this.x1 = x1 + offsetX;
            this.y1 = y1 + offsetY;
            this.x2 = x2 + offsetX;
            this.y2 = y2 + offsetY;
            this.text = options.text ?? null;

            this.autoLabel = autoLabel;
            this.unit = unit;
            this.scale = scale;
            this.precision = precision;
            this.arrowSize = arrowSize;
            this.textOffset = textOffset;
            this.stroke = stroke;
            this.lineWidth = lineWidth;
            this.fontSize = fontSize;
            this.tickLength = tickLength;
            this.handleRadius = handleRadius;
            this.textBackgroundColor = textBackgroundColor;
            this.textBackgroundFilterId = null;

            this.group = document.createElementNS("http://www.w3.org/2000/svg", "g");
            //marks annotation (not geometry) - e.g. Join Helper drawings stored on parts carry these; svg_prepareStoredSvgForViewer strips them
            this.group.setAttribute("data-tsvg-measurement", "1");

            this.createElements();
            this.svgElement.appendChild(this.group);
            this.update();
      }

      createSVGElement(type, attributes = {}) {
            const el = document.createElementNS("http://www.w3.org/2000/svg", type);
            for(const [key, value] of Object.entries(attributes)) {
                  el.setAttribute(key, value);
            }
            return el;
      }

      createElements() {
            this.line = this.createSVGElement("line", {
                  stroke: this.stroke,
                  "stroke-width": this.lineWidth
            });

            this.arrowHead1 = this.createSVGElement("path", {fill: this.stroke});
            this.arrowHead2 = this.createSVGElement("path", {fill: this.stroke});

            this.tick1 = this.createSVGElement("line", {stroke: this.stroke, "stroke-width": this.lineWidth});
            this.tick2 = this.createSVGElement("line", {stroke: this.stroke, "stroke-width": this.lineWidth});

            this.label = this.createSVGElement("text", {
                  fill: this.stroke,
                  "font-size": this.fontSize,
                  "text-anchor": this.getTextAnchor(),
                  "alignment-baseline": this.getAlignmentBaseline(),
            });

            if(this.textBackgroundColor) {
                  this.textBackgroundFilterId = this.ensureTextBackgroundFilter(this.textBackgroundColor);
                  if(this.textBackgroundFilterId) this.label.setAttribute("filter", `url(#${this.textBackgroundFilterId})`);
            }

            this.group.append(this.line, this.arrowHead1, this.arrowHead2, this.tick1, this.tick2, this.label);
      }

      getTextAnchor() {
            return 'middle';
      }

      ensureTextBackgroundFilter(color) {
            const svgRoot = this.group.ownerSVGElement || (this.svgElement instanceof SVGSVGElement ? this.svgElement : this.svgElement.ownerSVGElement);
            if(!svgRoot) return null;

            let defs = svgRoot.querySelector('defs');
            if(!defs) {
                  defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
                  svgRoot.insertBefore(defs, svgRoot.firstChild);
            }

            const existing = defs.querySelector(`filter[data-tsvg-bg='${color}']`);
            if(existing) return existing.id;

            const filterId = `tsvg-text-bg-${TSVGMeasurement.idCounter++}`;
            const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
            filter.setAttribute("x", "0");
            filter.setAttribute("y", "0");
            filter.setAttribute("width", "1");
            filter.setAttribute("height", "1");
            filter.setAttribute("id", filterId);
            filter.dataset.tsvgBg = color;

            const flood = document.createElementNS("http://www.w3.org/2000/svg", "feFlood");
            flood.setAttribute("flood-color", color);
            flood.setAttribute("result", "bg");

            const merge = document.createElementNS("http://www.w3.org/2000/svg", "feMerge");
            const mergeNodeBg = document.createElementNS("http://www.w3.org/2000/svg", "feMergeNode");
            mergeNodeBg.setAttribute("in", "bg");
            const mergeNodeSource = document.createElementNS("http://www.w3.org/2000/svg", "feMergeNode");
            mergeNodeSource.setAttribute("in", "SourceGraphic");
            merge.append(mergeNodeBg, mergeNodeSource);

            filter.append(flood, merge);
            defs.appendChild(filter);
            return filterId;
      }

      getAlignmentBaseline() {
            switch(this.sideHint) {
                  case 'top': return 'baseline';
                  case 'bottom': return 'hanging';
                  default: return 'baseline';
            }
      }

      getSmartOffset(dx, dy) {
            const length = Math.sqrt(dx * dx + dy * dy);
            if(length === 0) return [0, 0];
            const px = -dy / length;
            const py = dx / length;

            switch(this.sideHint) {
                  case 'top': return [-px * this.textOffset, -py * this.textOffset];
                  case 'bottom': return [px * this.textOffset, py * this.textOffset];
                  case 'left': return [px * this.textOffset, py * this.textOffset];
                  case 'right': return [-px * this.textOffset, -py * this.textOffset];
                  default: return [-px * this.textOffset, -py * this.textOffset];
            }
      }

      setArrowhead(pathElement, x, y, dx, dy, direction = 1) {
            const len = Math.sqrt(dx * dx + dy * dy);
            if(len === 0) return;

            const ux = dx / len;
            const uy = dy / len;
            const size = this.arrowSize;
            const px = -uy;
            const py = ux;

            const baseX = x + direction * ux * size;
            const baseY = y + direction * uy * size;

            const leftX = baseX + px * size * 0.5;
            const leftY = baseY + py * size * 0.5;

            const rightX = baseX - px * size * 0.5;
            const rightY = baseY - py * size * 0.5;

            const d = `M ${x} ${y} L ${leftX} ${leftY} L ${rightX} ${rightY} Z`;
            pathElement.setAttribute("d", d);
      }

      update() {
            const dx = this.x2 - this.x1;
            const dy = this.y2 - this.y1;
            const length = Math.sqrt(dx * dx + dy * dy);
            const ux = dx / length;
            const uy = dy / length;

            const tickInset = this.tickLength / 2 + 1;
            const adjX1 = this.x1 + ux * tickInset;
            const adjY1 = this.y1 + uy * tickInset;
            const adjX2 = this.x2 - ux * tickInset;
            const adjY2 = this.y2 - uy * tickInset;

            this.line.setAttribute("x1", this.x1);
            this.line.setAttribute("y1", this.y1);
            this.line.setAttribute("x2", this.x2);
            this.line.setAttribute("y2", this.y2);

            const px = -dy / length;
            const py = dx / length;
            const tx = px * this.tickLength / 2;
            const ty = py * this.tickLength / 2;

            this.tick1.setAttribute("x1", this.x1 - tx);
            this.tick1.setAttribute("y1", this.y1 - ty);
            this.tick1.setAttribute("x2", this.x1 + tx);
            this.tick1.setAttribute("y2", this.y1 + ty);

            this.tick2.setAttribute("x1", this.x2 - tx);
            this.tick2.setAttribute("y1", this.y2 - ty);
            this.tick2.setAttribute("x2", this.x2 + tx);
            this.tick2.setAttribute("y2", this.y2 + ty);

            const midX = (this.x1 + this.x2) / 2;
            const midY = (this.y1 + this.y2) / 2;
            const [offsetX, offsetY] = this.getSmartOffset(dx, dy);

            const labelX = midX + offsetX;
            const labelY = midY + offsetY;

            let angle = Math.atan2(dy, dx) * (180 / Math.PI);
            if(angle > 90 || angle < -90 || this.sideHint === 'left') {
                  angle += 180;
            }

            const scaledLength = length * this.scale;
            let formattedLength = scaledLength.toFixed(this.precision);
            if(this.precision > 0 && parseFloat(formattedLength) % 1 === 0) {
                  formattedLength = parseFloat(formattedLength).toFixed(0);
            }

            this.label.setAttribute("x", labelX);
            this.label.setAttribute("y", labelY);
            this.label.setAttribute("transform", `rotate(${angle} ${labelX} ${labelY})`);
            this.label.setAttribute("text-anchor", this.getTextAnchor());
            this.label.setAttribute("alignment-baseline", this.getAlignmentBaseline());
            this.label.textContent = this.autoLabel ? `${formattedLength} ${this.unit}` : this.text;

            this.setArrowhead(this.arrowHead1, this.x1, this.y1, dx, dy, 1);
            this.setArrowhead(this.arrowHead2, this.x2, this.y2, dx, dy, -1);
      }

      Delete = () => {
            if(this.group && this.group.parentNode) {
                  this.group.parentNode.removeChild(this.group);
            }

            if(this.subMeasures.length > 0) {
                  for(let i = 0; i < this.subMeasures.length; i++) {
                        this.subMeasures[i].Delete();
                  }
            }
      };
}
