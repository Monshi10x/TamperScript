class FrameSubscribable extends Material {
      static DISPLAY_NAME = "FRAME";
      static CORNER_TYPES = {
            mitred45: "Mitred 45",
            buttWeld: "Butt Weld"
      };
      static PRODUCTION_DEFAULTS = {
            setupMins: 12,
            minsPerPiece: 0.75,
            minsPerCorner: 3,
            minsPerTee: 1.5,
            minsPerCross: 2
      };
      static FRAME_KEYWORDS = ["RHS - ", "SHS - ", "Angle - "];
      static JOIN_PREFERENCES = {
            verticalFull: "Verticals Full Length",
            horizontalFull: "Horizontals Full Length"
      };
      /** what a Painting card paints, or is charged for */
      static PAINTED_BY = {
            surface: "Surface area (paint)",
            bounding: "Bounding area (width x height)"
      };

      #inheritedSizeTable;
      #materialType;
      #partDropdown;
      #verticals;
      #horizontals;
      #framePiecesX;
      #framePiecesY;
      #cornerType;
      #joinPreference;
      #flipSection;
      #faceField;
      #depthField;
      #wallField;
      #totalLengthField;
      #productionTimeField;
      #summaryField;
      #f_production;
      #productionSubscribable;
      #surfaceAreaField;
      #boundingAreaField;
      #exportedTable;
      #paintedBy;
      #drawing;
      #dataForSubscribers = [];
      #frameEntries = []; //the same, with each frame's FrameLayout

      /*override*/get Type() {return "FRAME";}
      get backgroundColor() {return COLOUR.DarkGrey;}
      get textColor() {return COLOUR.White;}

      get materialType() {return this.#materialType[1].value;}
      set materialType(value) {
            this.#materialType[1].value = value;
            this.#refreshPartOptions();
            this.UpdateFromFields();
      }

      get framePartName() {return this.#partDropdown[1].value;}
      set framePartName(value) {
            this.#refreshPartOptions(value);
            this.UpdateFromFields();
      }

      get verticals() {return zeroIfNaNNullBlank(this.#verticals[1].value);}
      set verticals(value) {$(this.#verticals[1]).val(value).change();}

      get horizontals() {return zeroIfNaNNullBlank(this.#horizontals[1].value);}
      set horizontals(value) {$(this.#horizontals[1]).val(value).change();}
      get framePiecesX() {return Math.max(1, zeroIfNaNNullBlank(this.#framePiecesX[1].value));}
      set framePiecesX(value) {$(this.#framePiecesX[1]).val(value).change();}
      get framePiecesY() {return Math.max(1, zeroIfNaNNullBlank(this.#framePiecesY[1].value));}
      set framePiecesY(value) {$(this.#framePiecesY[1]).val(value).change();}

      get cornerType() {return this.#cornerType[1].value;}
      set cornerType(value) {$(this.#cornerType[1]).val(value).change();}

      get joinPreference() {return this.#joinPreference[1].value;}
      set joinPreference(value) {$(this.#joinPreference[1]).val(value).change();}
      get flipSection() {return !!this.#flipSection[1].checked;}
      set flipSection(value) {this.#flipSection[1].checked = !!value; $(this.#flipSection[1]).change();}

      get paintedBy() {return this.#paintedBy[1].value;}
      set paintedBy(value) {$(this.#paintedBy[1]).val(value).change();}

      constructor(parentContainer, lhsMenuWindow, options = {UPDATES_PAUSED: false}) {
            super(parentContainer, lhsMenuWindow, options);

            const [inheritedSection, inheritedContainer] = createDivStyle5(null, "Inherited Data", this.container);
            this.#inheritedSizeTable = new Table(inheritedContainer, "100%", 20, 250);
            this.#inheritedSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";
            this.#inheritedSizeTable.setHeading("Qty", "Width", "Height", "From");
            this.#inheritedSizeTable.addRow("-", "-", "-", "-");

            const frameContainer = createDivStyle5(null, "Frame Setup", this.container)[1];
            frameContainer.classList.add("fd-setup");
            this.#materialType = createDropdown_Infield("Material Type", 0, "width:180px;", [
                  createDropdownOption("Steel", "Steel"),
                  createDropdownOption("Aluminium", "Aluminium")
            ], () => {
                  this.#refreshPartOptions();
                  this.UpdateFromFields();
            }, frameContainer);
            this.#partDropdown = createDropdown_Infield("Section", 0, "width:48%;", [], () => {this.UpdateFromFields();}, frameContainer);
            this.#flipSection = createCheckbox_Infield("Flip Section", false, "width:160px;", () => {this.UpdateFromFields();}, frameContainer);
            this.#verticals = createInput_Infield("Verticals", 0, "width:120px;", () => {this.UpdateFromFields();}, frameContainer, true, 1);
            this.#horizontals = createInput_Infield("Horizontals", 0, "width:120px;", () => {this.UpdateFromFields();}, frameContainer, true, 1);
            this.#framePiecesX = createInput_Infield("Frame Pieces X", 1, "width:120px;", () => {this.UpdateFromFields();}, frameContainer, true, 1);
            this.#framePiecesY = createInput_Infield("Frame Pieces Y", 1, "width:120px;", () => {this.UpdateFromFields();}, frameContainer, true, 1);
            this.#cornerType = createDropdown_Infield("Corner Type", 0, "width:180px;", [
                  createDropdownOption(FrameSubscribable.CORNER_TYPES.mitred45, FrameSubscribable.CORNER_TYPES.mitred45),
                  createDropdownOption(FrameSubscribable.CORNER_TYPES.buttWeld, FrameSubscribable.CORNER_TYPES.buttWeld)
            ], () => {this.UpdateFromFields();}, frameContainer);
            this.#joinPreference = createDropdown_Infield("Join Preference", 0, "width:220px;", [
                  createDropdownOption(FrameSubscribable.JOIN_PREFERENCES.verticalFull, FrameSubscribable.JOIN_PREFERENCES.verticalFull),
                  createDropdownOption(FrameSubscribable.JOIN_PREFERENCES.horizontalFull, FrameSubscribable.JOIN_PREFERENCES.horizontalFull)
            ], () => {this.UpdateFromFields();}, frameContainer);

            const [statsSection, statsContainer] = createDivStyle5(null, "Stats", this.container);
            this.#faceField = createInput_Infield("Face", 0, "width:110px;", () => {}, statsContainer, false, 0.1, {postfix: "mm"});
            this.#depthField = createInput_Infield("Depth", 0, "width:110px;", () => {}, statsContainer, false, 0.1, {postfix: "mm"});
            this.#wallField = createInput_Infield("Wall", 0, "width:110px;", () => {}, statsContainer, false, 0.1, {postfix: "mm"});
            this.#totalLengthField = createInput_Infield("Length Per Frame", 0, "width:160px;", () => {}, statsContainer, false, 1, {postfix: "mm"});
            this.#productionTimeField = createInput_Infield("Welding Time", 0, "width:160px;", () => {}, statsContainer, false, 1, {postfix: "mins"});
            this.#surfaceAreaField = createInput_Infield("Surface Area", 0, "width:160px;", () => {}, statsContainer, false, 0.1, {postfix: "m2"});
            this.#boundingAreaField = createInput_Infield("Bounding Area", 0, "width:160px;", () => {}, statsContainer, false, 0.1, {postfix: "m2"});
            setFieldDisabled(true, this.#surfaceAreaField[1], this.#surfaceAreaField[0]);
            setFieldDisabled(true, this.#boundingAreaField[1], this.#boundingAreaField[0]);
            setFieldDisabled(true, this.#faceField[1], this.#faceField[0]);
            setFieldDisabled(true, this.#depthField[1], this.#depthField[0]);
            setFieldDisabled(true, this.#wallField[1], this.#wallField[0]);
            setFieldDisabled(true, this.#totalLengthField[1], this.#totalLengthField[0]);
            setFieldDisabled(true, this.#productionTimeField[1], this.#productionTimeField[0]);

            const [drawingSection, drawingContainer] = createDivStyle5(null, "Visualiser", this.container);
            drawingSection.classList.add("fd-row");
            this.#drawing = new FrameDrawing(drawingContainer);

            const productionContainer = createDivStyle5(null, "Frame Production", this.container)[1];
            this.#f_production = new Production(productionContainer, null, function() { }, null);
            this.#f_production.showContainerDiv = true;
            this.#f_production.calculateTime(0);
            this.#f_production.headerName = "Frame Production";
            this.#f_production.required = true;
            this.#f_production.showRequiredCkb = false;
            this.#f_production.requiredName = "Required";
            this.#productionSubscribable = this.#f_production;

            const summaryContainer = createDivStyle5(null, "Cut Notes", this.container)[1];
            this.#summaryField = createTextarea("Cut Notes", "", "width:calc(100% - 20px);margin:10px;height:220px;", () => {}, summaryContainer);
            setFieldDisabled(true, this.#summaryField);

            const [exportedSection, exportedContainer] = createDivStyle5(null, "Exported Data", this.container);
            this.#exportedTable = new Table(exportedContainer, "100%", 20, 250);
            this.#exportedTable.setHeading("Qty", "Width", "Height", "Length (m)", "Surface area (m²)", "Bounding area (m²)", "Painted area (m²)");
            this.#paintedBy = createDropdown_Infield("Painted Area Is", 0, "width:260px;", Object.values(FrameSubscribable.PAINTED_BY).map(name => createDropdownOption(name, name)), () => {this.UpdateFromFields();}, exportedContainer);

            //saved menus restore by where a field was made, so it's only now that these are moved
            MenuStateSerializer.keepPaths(this.container);
            drawingSection.after(this.#makeAdvanced([statsSection, inheritedSection, exportedSection]));

            this.#refreshPartOptions();
            this.UpdateFromFields();
      }

      UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;

            super.UpdateFromFields();
            const frameEntries = this.#collectFrameEntries();
            this.#frameEntries = frameEntries;
            this.#dataForSubscribers = frameEntries.map(({layout, ...entry}) => entry);
            this.#renderInheritedSizes(frameEntries);
            this.#renderStats(frameEntries);
            this.#renderExported(frameEntries);
            this.#drawing.show(frameEntries.map(({layout, QWHD: {qty}, materialType}) => ({layout, qty, isAluminium: materialType === "Aluminium"})));
            this.#renderProductionSpecs(frameEntries);
            this.#renderCutNotes(frameEntries);
            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
            this.UpdateSubscribedLabel();
            this.PushToSubscribers();
            if(this.#productionSubscribable) this.#productionSubscribable.UpdateFromFields();
      }

      /** Advanced, and what it shows: nobody needs the figures every time (user's request). @param {HTMLElement[]} sections */
      #makeAdvanced(sections) {
            const box = document.createElement("div"), button = document.createElement("button"), panel = document.createElement("div");
            box.className = "pc-advanced";
            button.type = "button";
            button.className = "mc-advbtn";
            button.innerHTML = MenuCard.iconHtml("sliders") + "<span>Advanced</span>";
            panel.append(...sections);
            const setOpen = isOpen => {
                  panel.hidden = !isOpen;
                  button.setAttribute("aria-expanded", String(isOpen));
                  button.title = isOpen ? "Hide the stats and data" : "Show the stats, and the data this card takes in and passes on";
            };
            button.addEventListener("click", () => setOpen(panel.hidden));
            setOpen(false);
            box.append(button, panel);
            return box;
      }

      /** What it takes from the other cards */
      #renderInheritedSizes(frameEntries) {
            this.#inheritedSizeTable.deleteAllRows();
            if(frameEntries.length === 0) this.#inheritedSizeTable.addRow("-", "-", "-", "-");
            for(const {inheritedQty, QWHD: {width, height}, from} of frameEntries) this.#inheritedSizeTable.addRow(inheritedQty, roundNumber(width, 2), roundNumber(height, 2), from);
      }

      /** What the cards that take their sizes from this one get. All but the size are for every copy together */
      #renderExported(frameEntries) {
            this.#exportedTable.deleteAllRows();
            if(frameEntries.length === 0) this.#exportedTable.addRow("-", "-", "-", "-", "-", "-", "-");
            for(const {QWHD: {qty, width, height}, totalLengthMmPerFrame, surfaceArea, boundingArea, paintedArea} of frameEntries) {
                  this.#exportedTable.addRow(qty, roundNumber(width, 2), roundNumber(height, 2), roundNumber(mmToM(totalLengthMmPerFrame * qty), 2), roundNumber(surfaceArea, 2), roundNumber(boundingArea, 2), roundNumber(paintedArea, 2));
            }
      }

      #renderStats(frameEntries) {
            const firstEntry = frameEntries[0];
            if(!firstEntry) {
                  this.#faceField[1].value = 0;
                  this.#depthField[1].value = 0;
                  this.#wallField[1].value = 0;
                  this.#totalLengthField[1].value = 0;
                  this.#productionTimeField[1].value = 0;
                  this.#surfaceAreaField[1].value = 0;
                  this.#boundingAreaField[1].value = 0;
                  return;
            }

            this.#faceField[1].value = roundNumber(firstEntry.section.face, 2);
            this.#depthField[1].value = roundNumber(firstEntry.section.depth, 2);
            this.#wallField[1].value = roundNumber(firstEntry.section.wall, 2);
            this.#totalLengthField[1].value = roundNumber(firstEntry.totalLengthMmPerFrame, 2);

            let totalProductionMins = 0;
            for(let i = 0; i < frameEntries.length; i++) {
                  totalProductionMins += frameEntries[i].productionTimeMins;
            }
            this.#productionTimeField[1].value = roundNumber(totalProductionMins, 2);
            for(const [field, key] of [[this.#surfaceAreaField, "surfaceArea"], [this.#boundingAreaField, "boundingArea"]]) field[1].value = roundNumber(frameEntries.reduce((total, entry) => total + entry[key], 0), 2);
      }



      #renderProductionSpecs(frameEntries) {
            if(!this.#f_production) return;
            let totalProductionMins = 0;
            let headerName = "Frame Production";
            for(let i = 0; i < frameEntries.length; i++) {
                  totalProductionMins += zeroIfNaNNullBlank(frameEntries[i].productionTimeMins);
                  if(frameEntries[i].productionLabel) headerName = frameEntries[i].productionLabel;
            }
            this.#f_production.calculateTime(roundNumber(totalProductionMins, 2));
            this.#f_production.headerName = headerName;
            this.#f_production.calculateRequired(totalProductionMins > 0);
      }

      #renderCutNotes(frameEntries) {
            if(frameEntries.length === 0) {
                  this.#summaryField.value = "";
                  return;
            }

            const notes = [];
            for(let i = 0; i < frameEntries.length; i++) {
                  const entry = frameEntries[i];
                  notes.push("Frame " + (i + 1) + ": x" + entry.QWHD.qty + " @ " + roundNumber(entry.QWHD.width, 2) + "W x " + roundNumber(entry.QWHD.height, 2) + "H");
                  notes.push(entry.cutNotes);
            }
            this.#summaryField.value = notes.join("\n\n");
      }

      #collectFrameEntries() {
            const result = [];
            const selectedPart = this.#getSelectedPart();
            const section = this.#parseSectionDimensions(selectedPart?.Name || this.framePartName);
            if(!selectedPart || !section) return result;

            const subscriptions = this.SUBSCRIPTION_DATA;
            for(let s = 0; s < subscriptions.length; s++) {
                  const subscription = subscriptions[s];
                  for(let i = 0; i < subscription.data.length; i++) {
                        const qwhd = subscription.data[i]?.QWHD;
                        if(!qwhd || qwhd.width <= 0 || qwhd.height <= 0 || qwhd.qty <= 0) continue;
                        result.push(this.#buildEntryFromQwhd(qwhd, selectedPart, section, PartCard.nameOf(subscription.parent)));
                  }
            }

            return result;
      }

      #buildEntryFromQwhd(qwhd, selectedPart, section, from) {
            const {verticals, horizontals, piecesX, piecesY, cornerType, joinPreference} = {verticals: this.verticals, horizontals: this.horizontals, piecesX: this.framePiecesX, piecesY: this.framePiecesY, cornerType: this.cornerType, joinPreference: this.joinPreference};
            const layout = new FrameLayout({
                  width: zeroIfNaNNullBlank(qwhd.width), height: zeroIfNaNNullBlank(qwhd.height), section, isAngle: selectedPart.Name.includes("Angle -"), verticals, horizontals, piecesX, piecesY,
                  isMitred: cornerType === FrameSubscribable.CORNER_TYPES.mitred45, isVerticalFull: joinPreference === FrameSubscribable.JOIN_PREFERENCES.verticalFull
            });
            const members = layout.cutList.map(({qty, length, label, cut}) => ({qty, length, label, cutType: cut}));
            const totalLengthMmPerFrame = layout.totalLength;
            const totalPiecesPerFrame = members.reduce((total, member) => total + member.qty, 0);
            const qty = qwhd.qty * this.qty;

            const cornerJointCount = 4;
            const teeJoints = verticals * 2 + horizontals * 2;
            const crossJoints = 0;
            const totalProductionMins = roundNumber(
                  FrameSubscribable.PRODUCTION_DEFAULTS.setupMins +
                  totalPiecesPerFrame * FrameSubscribable.PRODUCTION_DEFAULTS.minsPerPiece +
                  cornerJointCount * FrameSubscribable.PRODUCTION_DEFAULTS.minsPerCorner +
                  teeJoints * FrameSubscribable.PRODUCTION_DEFAULTS.minsPerTee +
                  crossJoints * FrameSubscribable.PRODUCTION_DEFAULTS.minsPerCross,
                  2
            ) * qty;
            //for every copy, as the other cards send theirs
            const surfaceArea = layout.surfaceArea * qty;
            const boundingArea = layout.boundingArea * qty;

            const cutLines = layout.cutList.map((member) => member.key + ": x" + member.qty + " @ " + roundNumber(member.length, 2) + "mm - " + member.label + " (" + member.cut + ")");
            const cutNotes = [
                  "Section: " + selectedPart.Name,
                  "Corner Type: " + cornerType,
                  "Total Length per Frame: " + roundNumber(totalLengthMmPerFrame, 2) + "mm",
                  "Surface Area per Frame: " + roundNumber(layout.surfaceArea, 2) + "m2",
                  "Corners: " + cornerJointCount + ", Tee Joints: " + teeJoints + ", Cross Joints: " + crossJoints,
                  "Cut To:",
                  cutLines.join("\n")
            ].join("\n");

            return {
                  layout,
                  from,
                  inheritedQty: qwhd.qty,
                  QWHD: new QWHD(qty, qwhd.width, qwhd.height, qwhd.depth),
                  surfaceArea,
                  boundingArea,
                  paintedArea: this.paintedBy === FrameSubscribable.PAINTED_BY.bounding ? boundingArea : surfaceArea,
                  materialType: this.materialType,
                  partName: selectedPart.Name,
                  section,
                  verticals,
                  horizontals,
                  joinPreference,
                  piecesX,
                  piecesY,
                  cornerType,
                  members,
                  totalLengthMmPerFrame,
                  productionTimeMins: totalProductionMins,
                  productionLabel: "WELDING",
                  productionPartDescription: "[WELDING]",
                  cutNotes
            };
      }

      #getSelectedPart() {
            if(typeof predefinedParts_obj === "undefined" || !Array.isArray(predefinedParts_obj)) return null;
            for(let i = 0; i < predefinedParts_obj.length; i++) {
                  if(predefinedParts_obj[i].Name === this.framePartName) return predefinedParts_obj[i];
            }
            return null;
      }

      #getFrameCapableParts() {
            if(typeof predefinedParts_obj === "undefined" || !Array.isArray(predefinedParts_obj)) return [];

            const family = this.materialType;
            const results = predefinedParts_obj.filter((part) => {
                  if(!part?.Name) return false;
                  if(!part.Name.includes(family)) return false;
                  for(let i = 0; i < FrameSubscribable.FRAME_KEYWORDS.length; i++) {
                        if(part.Name.includes(FrameSubscribable.FRAME_KEYWORDS[i])) return true;
                  }
                  return false;
            });

            results.sort((a, b) => a.Name.localeCompare(b.Name));
            return results;
      }

      #refreshPartOptions(preferredName = null) {
            const partField = this.#partDropdown[1];
            const currentValue = preferredName || partField.value;
            while(partField.options.length > 0) {
                  partField.remove(0);
            }

            const parts = this.#getFrameCapableParts();
            for(let i = 0; i < parts.length; i++) {
                  const partName = parts[i].Name;
                  let label = partName;
                  if(partName.includes("RHS -") || partName.includes("SHS -")) label = "□ " + partName;
                  if(partName.includes("Angle -")) label = "∟ " + partName;
                  partField.add(createDropdownOption(label, partName));
            }

            if(parts.length === 0) {
                  partField.add(createDropdownOption("No matching frame parts found", ""));
                  partField.value = "";
                  return;
            }

            const matchedValue = parts.find((part) => part.Name === currentValue)?.Name || parts[0].Name;
            partField.value = matchedValue;
      }

      #parseSectionDimensions(partName) {
            if(!partName) return null;
            const compactName = ("" + partName).replaceAll(" ", "");
            const match = compactName.match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))?/);
            if(!match) return null;

            let face = zeroIfNaNNullBlank(parseFloat(match[1]));
            let depth = zeroIfNaNNullBlank(parseFloat(match[2]));
            if(this.flipSection) {
                  const temp = face;
                  face = depth;
                  depth = temp;
            }
            return {
                  face,
                  depth,
                  wall: zeroIfNaNNullBlank(parseFloat(match[3]))
            };
      }

      getSerializedState() {
            return {
                  materialType: this.materialType,
                  framePartName: this.framePartName,
                  verticals: this.verticals,
                  horizontals: this.horizontals,
                  cornerType: this.cornerType,
                  joinPreference: this.joinPreference,
                  framePiecesX: this.framePiecesX,
                  framePiecesY: this.framePiecesY,
                  flipSection: this.flipSection,
                  paintedBy: this.paintedBy
            };
      }

      applySerializedState(state = {}) {
            if(!state || typeof state !== "object") return;
            if(state.materialType !== undefined) this.materialType = state.materialType;
            if(state.framePartName !== undefined) this.framePartName = state.framePartName;
            if(state.verticals !== undefined) this.verticals = state.verticals;
            if(state.horizontals !== undefined) this.horizontals = state.horizontals;
            if(state.cornerType !== undefined) this.cornerType = state.cornerType;
            if(state.joinPreference !== undefined) this.joinPreference = state.joinPreference;
            if(state.framePiecesX !== undefined) this.framePiecesX = state.framePiecesX;
            if(state.framePiecesY !== undefined) this.framePiecesY = state.framePiecesY;
            if(state.flipSection !== undefined) this.flipSection = state.flipSection;
            if(state.paintedBy !== undefined) this.paintedBy = state.paintedBy;
            this.UpdateFromFields();
      }

      async Create(productNo, partIndex) {
            partIndex = await super.Create(productNo, partIndex);
            for(const entry of this.#frameEntries) {
                  partIndex = await q_AddPart_DimensionWH(
                        productNo,
                        partIndex,
                        true,
                        entry.partName,
                        entry.QWHD.qty,
                        entry.totalLengthMmPerFrame,
                        null,
                        "[FRAME] " + entry.partName,
                        entry.cutNotes || "",
                        false,
                        entry.layout.toPartSvg()
                  );
            }
            if(this.#f_production) partIndex = await this.#f_production.Create(productNo, partIndex);
            else if(this.#productionSubscribable?.Create) partIndex = await this.#productionSubscribable.Create(productNo, partIndex);
            return partIndex;
      }

      Description() {
            if(!this.framePartName) return "";
            return "Includes welded frame made from " + this.materialType;
      }
}
