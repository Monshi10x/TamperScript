class ModalSheetJoins extends ModalJoinHelper {

      #ID = "ModalSheetJoins " + generateUniqueID();
      dragZoomSVG;
      #borrowedFields = [];


      #textSize = 15;
      #lineWidth = 1;
      #crossScale = 0.2;
      #offsetFromShape = 15;

      /** @info Draw Each Sheet from matrixSizes, per parent */
      #distanceBetweenParentDraws = 1000;

      //An array of multiple parents matrixSizes
      #sizeArrays = [];

      /**
       * Optional cut-outs (e.g. an install-template pounce's letters), per sheet subscription matrix of the first size array:
       * cutOuts[j] = rings [x0,y0,...] in mm relative to that matrix's whole panel (0,0 = its top left), or null.
       * Each sheet piece draws the part of each cut-out inside it (split at the joins), white over the sheet.
       */
      #cutOuts = [];
      #cutOutPathCache = new Map();
      setCutOuts(cutOuts) {
            const next = Array.isArray(cutOuts) ? cutOuts : [];
            const same = next.length === this.#cutOuts.length && next.every((rings, j) => rings === this.#cutOuts[j]);
            if(!same) this.#cutOutPathCache.clear();
            this.#cutOuts = next;
      }

      /** path data (mm, relative to the piece) for the cut-outs inside one sheet piece; cached, as draw() runs on every pan/zoom */
      #cutOutPathData(rings, sx, sy, w, h) {
            const key = rings.length + "|" + sx + "|" + sy + "|" + w + "|" + h;
            const cache = this.#cutOutPathCache.get(rings) || new Map();
            this.#cutOutPathCache.set(rings, cache);
            if(cache.has(key)) return cache.get(key);
            const f = (value) => roundNumber(value, 3);
            const pathOf = (points) => "M" + points.map(([x, y]) => f(x - sx) + " " + f(y - sy)).join("L") + "Z";
            const box = [[sx, sy], [sx + w, sy], [sx + w, sy + h], [sx, sy + h], [sx, sy]];
            let d = "";
            for(const ring of rings) {
                  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                  const points = [];
                  for(let i = 0; i < ring.length; i += 2) {
                        points.push([ring[i], ring[i + 1]]);
                        minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
                        minY = Math.min(minY, ring[i + 1]); maxY = Math.max(maxY, ring[i + 1]);
                  }
                  if(maxX <= sx || minX >= sx + w || maxY <= sy || minY >= sy + h) continue;
                  if(minX >= sx && maxX <= sx + w && minY >= sy && maxY <= sy + h) {
                        d += pathOf(points);
                        continue;
                  }
                  //crosses a join: only the part on this piece
                  if(typeof polygonClipping === "undefined") continue;
                  try {
                        for(const polygon of polygonClipping.intersection([points.concat([points[0]])], [box])) {
                              for(const polygonRing of polygon) d += pathOf(polygonRing.slice(0, -1));
                        }
                  } catch(error) {
                        console.warn("[TamperScript] couldn't split a cut-out at a sheet join", error);
                  }
            }
            cache.set(key, d);
            return d;
      }
      setSizeArrays(...sizeArrays) {
            this.#sizeArrays = sizeArrays;
            this.UpdateFromFields();
      }

      #sheetSizeField;
      setSheetSizeField(field) {
            this.#sheetSizeField = field;
      }

      get sheetSize() {
            let array = this.#sheetSizeField.value.replaceAll(" ", "").replaceAll("mm", "").split("x");
            return [array[0], array[1]];
      }

      #flippedField;
      setFlippedField(field) {
            this.#flippedField = field;
      }

      get flipped() {
            if(!this.#flippedField) return false;
            return this.#flippedField.checked;
      }

      #hasGrainField;
      setHasGrainField(field) {
            this.#hasGrainField = field;
      }

      get hasGrain() {
            if(!this.#hasGrainField) return false;
            return this.#hasGrainField.checked;
      }

      #grainDirectionField;
      setGrainDirectionField(field) {
            this.#grainDirectionField = field;
      }

      get grainDirection() {
            if(!this.#grainDirectionField) return false;
            return this.#grainDirectionField.value;
      }

      #isFoldedField;
      setIsFoldedField(field) {
            this.#isFoldedField = field;
      }

      get isFolded() {
            if(!this.#isFoldedField) return false;
            return this.#isFoldedField.checked;
      }

      #foldFields = [];
      setFoldFields(topField, leftField, rightField, bottomField) {
            this.#foldFields = [topField, leftField, rightField, bottomField];
      }

      get folds() {
            if(!this.#foldFields) return false;
            return [
                  this.#foldFields[0],
                  this.#foldFields[1],
                  this.#foldFields[2],
                  this.#foldFields[3]];
      }

      #foldDepth;
      setFoldDepth(field) {this.#foldDepth = field;}
      get foldDepth() {return this.#foldDepth;}

      get svgFile() {return this.dragZoomSVG.svgFile;}
      get unscaledSVGString() {return this.dragZoomSVG.unscaledSVGString;}

      #gapBetweenX = 0;
      #gapBetweenXField;
      #gapBetweenY = 0;
      #gapBetweenYField;

      #containerBeforeCanvas;
      #containerAfterCanvas;

      /*override*/get shouldShowOnCreation() {return false;};

      constructor(headerText, incrementAmount, callback, sheetClass) {
            super(headerText, incrementAmount, callback, {
                  path: "Quick Price / Sheet",
                  context: "Sheet layout",
                  pieceNoun: "sheet",
                  note: "Changes here update the Sheet card as you make them."
            });

            this.sheetClass = sheetClass;

            setFieldDisabled(true, this.widthField[1], this.widthField[0]);
            setFieldDisabled(true, this.heightField[1], this.heightField[0]);


            this.svgContainer = this.stageElement;

            this.dragZoomSVG = new DragZoomSVG("100%", "100%", null, this.svgContainer,
                  {
                        convertShapesToPaths: true,
                        splitCompoundPaths: false,
                        scaleStrokeOnScroll: true,
                        scaleFontOnScroll: true,
                        defaultStrokeWidth: 1,
                        defaultFontSize: 12
                  });
            this.dragZoomSVG.onTransform = () => {this.draw();};
            this.attachViewer(this.dragZoomSVG);

            //the Sheet card's own fields are borrowed into here while the modal is open
            this.#containerBeforeCanvas = this.addInspectorSection("Material and sheet");
            this.#containerBeforeCanvas.classList.add("cd-borrowed");
            this.borrowFieldsContainer = this.#containerBeforeCanvas;

            //drawing only: spreads the drawn sheets apart, doesn't change the sizes
            this.#containerAfterCanvas = this.addInspectorSection("Panel gaps (drawing only)");
            this.#containerAfterCanvas.classList.add("cd-grid2");
            this.#gapBetweenXField = this.createNumberField("Horizontal (X)", this.#gapBetweenX, () => {this.#gapBetweenX = zeroIfNaNNullBlank(this.#gapBetweenXField[1].value); this.UpdateFromFields();}, this.#containerAfterCanvas, {step: 10});
            this.#gapBetweenYField = this.createNumberField("Vertical (Y)", this.#gapBetweenY, () => {this.#gapBetweenY = zeroIfNaNNullBlank(this.#gapBetweenYField[1].value); this.UpdateFromFields();}, this.#containerAfterCanvas, {step: 10});
      }

      show() {
            super.show();

            this.modalOpaqueBackground.style.zIndex = "1004";

            if(this.dragZoomSVG) {
                  setTimeout(() => {
                        this.fitView();
                  }, 1);
            }
      }

      UpdateFromFields() {
            super.UpdateFromFields();

            if(this.dragZoomSVG) {
                  this.draw();
                  this.dragZoomSVG.UpdateFromFields();
            }
      }

      shapes = [];
      measurements = [];
      DrawRect(params) {
            let rect = new TSVGRectangle(this.dragZoomSVG.svgG, {
                  fill: COLOUR.LightBlue,
                  strokeWidth: 2 / this.dragZoomSVG.scale,
                  stroke: "black",
                  opacity: 1,
                  usePattern: false,
                  patternType: 'hatchHorizontal',// Available patternType values: 'hatch45', 'hatchHorizontal', 'hatchVertical', 'soil'
                  hatchFill: 'none',
                  hatchLineColor: 'black',
                  hatchLineWidth: 4,
                  hatchSpacing: 20,
                  ...params
            });

            this.shapes.push(rect);

            return rect.rect;
      }

      DrawLine(params) {
            let line = new TSVGLine(this.dragZoomSVG.svgG, {
                  stroke: 'black',
                  'stroke-width': 2 / this.dragZoomSVG.scale,
                  ...params
            });

            this.shapes.push(line);

            return line.line;
      }

      draw() {
            for(let r = this.shapes.length - 1; r >= 0; r--) {
                  this.shapes[r].Delete();
            }
            this.shapes = [];

            for(let r = this.measurements.length - 1; r >= 0; r--) {
                  this.measurements[r].Delete();
            }
            this.measurements = [];

            let xo = 0, yo = 0;
            let sheetNumber = 1;

            for(let i = 0; i < this.#sizeArrays.length; i++) {//per parent subscriptions matrix (i.e. Sheet or Size Matrix)
                  for(let j = 0; j < this.#sizeArrays[i].length; j++) {//per sheet subscription matrix
                        let matrixSize = this.#sizeArrays[i][j];
                        const cutOuts = i === 0 ? this.#cutOuts[j] : null;
                        let sourceY = 0;//this piece's position in the whole panel (the cut-outs' coordinates), without the view gaps

                        let isFirstRow, isFirstColumn, isLastRow, isLastColumn = false;

                        for(let r = 0; r < matrixSize.length; r++) {//per matrix row
                              xo = 0;
                              let sourceX = 0;
                              isFirstRow = r == 0;
                              isLastRow = r == matrixSize.length - 1;

                              for(let c = 0; c < matrixSize[r].length; c++) {//per matrix column i.e. size [w, h]
                                    isFirstColumn = c == 0;
                                    isLastColumn = c == matrixSize[r].length - 1;

                                    let [rectWidth, rectHeight] = matrixSize[r][c];

                                    let rectWidth_Initial = rectWidth;

                                    //draw matrixSize
                                    let rect = this.DrawRect({
                                          x: xo,
                                          y: yo,
                                          width: rectWidth,
                                          height: rectHeight,
                                          usePattern: this.hasGrain,
                                          patternType: ((this.flipped && this.grainDirection == "With Short Side") || (!this.flipped && this.grainDirection == "With Long Side")) ? 'hatchHorizontal' : 'hatchVertical'

                                    });
                                    if(cutOuts?.length) {
                                          const d = this.#cutOutPathData(cutOuts, sourceX, sourceY, rectWidth, rectHeight);
                                          if(d) {
                                                const cutOut = document.createElementNS(SVG_NAMESPACE_URI, "path");
                                                cutOut.setAttribute("d", d);
                                                cutOut.setAttribute("transform", "translate(" + xo + " " + yo + ")");
                                                cutOut.setAttribute("fill", "white");
                                                cutOut.setAttribute("fill-rule", "evenodd");
                                                cutOut.setAttribute("stroke", "black");
                                                cutOut.setAttribute("stroke-width", String(2 / this.dragZoomSVG.scale));
                                                this.dragZoomSVG.svgG.appendChild(cutOut);
                                                this.shapes.push({Delete: () => cutOut.remove()});
                                          }
                                    }
                                    sourceX += rectWidth;
                                    this.shapes.push(createCenteredRectangleNumber(this.dragZoomSVG.svgG, sheetNumber++, xo, yo, rectWidth, rectHeight));

                                    if(isFirstRow) {
                                          this.measurements.push(new TSVGMeasurement(this.dragZoomSVG.svgG, {
                                                direction: "width",
                                                x1: xo,
                                                y1: yo,
                                                x2: xo + rectWidth,
                                                y2: yo,
                                                autoLabel: true,
                                                text: roundNumber(rectWidth, 2) + " mm",
                                                deletable: true,
                                                unit: "mm",
                                                precision: 2,
                                                scale: 1,
                                                arrowSize: 10 / this.dragZoomSVG.scale,
                                                textOffset: 10 / this.dragZoomSVG.scale,
                                                stroke: "#000",
                                                sides: ["top"],
                                                lineWidth: 2 / this.dragZoomSVG.scale,
                                                fontSize: 12 / this.dragZoomSVG.scale + "px",
                                                tickLength: 20 / this.dragZoomSVG.scale,
                                                handleRadius: 8 / this.dragZoomSVG.scale,
                                                offsetX: 0,
                                                offsetY: -20 / this.dragZoomSVG.scale
                                          }));
                                    }

                                    if(isFirstColumn) {
                                          this.measurements.push(new TSVGMeasurement(this.dragZoomSVG.svgG, {
                                                direction: "height",
                                                x1: xo,
                                                y1: yo,
                                                x2: xo,
                                                y2: yo + rectHeight,
                                                autoLabel: true,
                                                text: roundNumber(rectHeight, 2) + " mm",
                                                deletable: true,
                                                unit: "mm",
                                                precision: 2,
                                                scale: 1,
                                                arrowSize: 10 / this.dragZoomSVG.scale,
                                                textOffset: 10 / this.dragZoomSVG.scale,
                                                stroke: "#000",
                                                sides: ["left"],
                                                lineWidth: 2 / this.dragZoomSVG.scale,
                                                fontSize: 12 / this.dragZoomSVG.scale + "px",
                                                tickLength: 20 / this.dragZoomSVG.scale,
                                                handleRadius: 8 / this.dragZoomSVG.scale,
                                                offsetX: -20 / this.dragZoomSVG.scale,
                                                offsetY: 0,
                                                sideHint: "left"
                                          }));
                                    }

                                    //draw grain
                                    if(this.hasGrain) {
                                          rect.setAttribute('usePattern', true);
                                          rect.setAttribute('useHatch', 'hatchHorizontal');
                                    }

                                    if(this.isFolded) {
                                          //top
                                          if(this.folds[0].checked && isFirstRow) {
                                                this.DrawLine({
                                                      x1: xo,
                                                      y1: yo + this.foldDepth,
                                                      x2: xo + rectWidth,
                                                      y2: yo + this.foldDepth,
                                                      stroke: "red"
                                                });
                                                ///drawLine_WH(canvasCtx, xo, yo + this.foldDepth, rectWidth, 0, COLOUR.Black, 1, 1, {stroke: [10, 10]});
                                          }
                                          //left
                                          if(this.folds[1].checked && isFirstColumn) {
                                                this.DrawLine({
                                                      x1: xo + this.foldDepth,
                                                      y1: yo,
                                                      x2: xo + this.foldDepth,
                                                      y2: yo + rectHeight,
                                                      stroke: "red"
                                                });
                                                ///drawLine_WH(canvasCtx, xo + this.foldDepth, yo, 0, rectHeight, COLOUR.Black, 1, 1, {stroke: [10, 10]});
                                          }
                                          //right
                                          if(this.folds[2].checked && isLastColumn) {
                                                this.DrawLine({
                                                      x1: xo + rectWidth - this.foldDepth,
                                                      y1: yo,
                                                      x2: xo + rectWidth - this.foldDepth,
                                                      y2: yo + rectHeight,
                                                      stroke: "red"
                                                });
                                                ///drawLine_WH(canvasCtx, xo + rectWidth - this.foldDepth, yo, 0, rectHeight, COLOUR.Black, 1, 1, {stroke: [10, 10]});
                                          }
                                          //bottom
                                          if(this.folds[3].checked && isLastRow) {
                                                this.DrawLine({
                                                      x1: xo,
                                                      y1: yo + rectHeight - this.foldDepth,
                                                      x2: xo + rectWidth,
                                                      y2: yo + rectHeight - this.foldDepth,
                                                      stroke: "red"
                                                });
                                                ///drawLine_WH(canvasCtx, xo, yo + rectHeight - this.foldDepth, rectWidth, 0, COLOUR.Black, 1, 1, {stroke: [10, 10]});
                                          }

                                          //top/Left corner
                                          if(this.folds[0].checked && this.folds[1].checked && isFirstRow && isFirstColumn) {
                                                ///drawFillRect(canvasCtx, xo - 1, yo - 1, this.foldDepth + 2, this.#foldDepth + 2, "TL", COLOUR.White, 1);
                                          }
                                          //top/right corner
                                          if(this.folds[0].checked && this.folds[2].checked && isFirstRow && isLastColumn) {
                                                ///drawFillRect(canvasCtx, xo + rectWidth + 1, yo - 1, this.foldDepth + 2, this.#foldDepth + 2, "TR", COLOUR.White, 1);
                                          }
                                          //bottom/left corner
                                          if(this.folds[3].checked && this.folds[1].checked && isLastRow && isFirstColumn) {
                                                ///drawFillRect(canvasCtx, xo - 1, yo + rectHeight - this.foldDepth - 1, this.foldDepth + 2, this.#foldDepth + 2, "TL", COLOUR.White, 1);
                                          }
                                          //bottom/right corner
                                          if(this.folds[3].checked && this.folds[2].checked && isLastRow && isLastColumn) {
                                                ///drawFillRect(canvasCtx, xo + rectWidth + 1, yo + rectHeight - this.foldDepth - 1, this.foldDepth + 2, this.#foldDepth + 2, "TR", COLOUR.White, 1);
                                          }
                                    }

                                    xo += rectWidth_Initial + this.#gapBetweenX;
                              }
                              sourceY += matrixSize[r][0][1];
                              yo += matrixSize[r][0][1] + this.#gapBetweenY;
                        }
                        yo += this.#distanceBetweenParentDraws;
                  }
            }
            this.updateSummary(sheetNumber - 1);
      }

      hide() {
            //this.returnAllBorrowedFields();
            super.hide();
      }

      onWindowResize(event) {
            super.onWindowResize(event);
            if(this.dragZoomSVG) this.dragZoomSVG.canvasWidth = this.container.getBoundingClientRect().width;
            this.UpdateFromFields();
      }
}
