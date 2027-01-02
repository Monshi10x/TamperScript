class FrameSubscribable extends Material {
      //see SubscriptionManager
      static GIVES = ["QWHD", "paintedArea", "surfaceArea", "boundingArea", "coating", "material", "partName", "productionTimeMins", "productionLabel", "productionPartDescription"];
      static NEEDS = ["QWHD"];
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
            minsPerCross: 2,
            minsPerBoltHole: 2 //drilled through a back-stay and its upright
      };
      /** Back-stays: same section as the frame; a plate that leaves this much beside the stay for bolts, mm; how it's fixed at the frame */
      static SAME_SECTION = "Same as the frame";
      static PLATE = {automatic: "Automatic size", none: "No plate", boltRoom: 80};
      static TOP_FIXING = {welded: "Welded to the frame", bolted: "Bolted on with a plate", through: "Bolted through, inside the frame"};
      static FOOT_FIXING = {plate: "Base plate, welded on", angle: "Angle, screwed to the roof"};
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
      #isWeldingOwn = true;
      #productionSubscribable;
      #surfaceAreaField;
      #boundingAreaField;
      #exportedTable;
      #paintedBy;
      #drawing;
      #stays; //{isOn, qty, section, height, distance, clearance, fall, plate, fixing}: fields
      #staysContainer;
      #staysWarning;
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
            this.#f_production.requiredField[1].addEventListener("change", () => {
                  if(this.#f_production.required !== this.#isWeldingOwn) this.UpdateFromFields();
            });

            const summaryContainer = createDivStyle5(null, "Cut Notes", this.container)[1];
            this.#summaryField = createTextarea("Cut Notes", "", "width:calc(100% - 20px);margin:10px;height:220px;", () => {}, summaryContainer);
            setFieldDisabled(true, this.#summaryField);

            const [exportedSection, exportedContainer] = createDivStyle5(null, "Exported Data", this.container);
            this.#exportedTable = new Table(exportedContainer, "100%", 20, 250);
            this.#exportedTable.setHeading("Qty", "Width", "Height", "Length (m)", "Surface area (m²)", "Bounding area (m²)", "Painted area (m²)");
            this.#paintedBy = createDropdown_Infield("Painted Area Is", 0, "width:260px;", Object.values(FrameSubscribable.PAINTED_BY).map(name => createDropdownOption(name, name)), () => {this.UpdateFromFields();}, exportedContainer);

            const [staysSection, staysContainer] = createDivStyle5(null, "Back-stays", this.container);
            this.#makeStays(staysContainer);

            //saved menus restore by where a field was made, so it's only now that these are moved
            MenuStateSerializer.keepPaths(this.container);
            drawingSection.before(staysSection);
            const {isOn, every, qty, section, fixing, height, distance, clearance, fall, foot, plate, angle, angleLength} = this.#stays;
            staysContainer.prepend(...[isOn, every, qty, section, fixing, height, distance, clearance, fall, foot, plate, angle, angleLength].map(([container]) => container));
            drawingSection.after(this.#makeAdvanced([statsSection, inheritedSection, exportedSection]));

            this.#refreshPartOptions();
            this.UpdateFromFields();
      }

      UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;

            super.UpdateFromFields();
            const frameEntries = this.#collectFrameEntries();
            this.#frameEntries = frameEntries;
            this.#isWeldingOwn = this.#f_production.required;
            this.#dataForSubscribers = frameEntries.map(({QWHD, paintedArea, surfaceArea, boundingArea, coating, materialType, partName, productionTimeMins, productionLabel, productionPartDescription}) => ({
                  QWHD, paintedArea, surfaceArea, boundingArea, coating, material: materialType, partName,
                  //the frame puts its own welding on the quote. Only when that's switched off is it a Production card's to add
                  ...(this.#isWeldingOwn ? {} : {productionTimeMins, productionLabel, productionPartDescription})
            }));
            this.#renderInheritedSizes(frameEntries);
            this.#renderStats(frameEntries);
            this.#renderExported(frameEntries);
            this.#showStays(frameEntries);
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

      /** Braces from the back of the frame down to the roof. Only the tick box shows until they're on */
      #makeStays(container) {
            const update = () => {this.UpdateFromFields();}, number = (label, value, postfix) => createInput_Infield(label, value, "width:120px;", update, container, true, 1, postfix ? {postfix} : undefined);
            const dropdown = (label, names) => createDropdown_Infield(label, 0, "width:180px;", names.map(name => createDropdownOption(name, name)), update, container);
            this.#staysContainer = container;
            container.classList.add("fd-stays");
            this.#stays = {
                  isOn: createCheckbox_Infield("Back-stays to the roof", false, "width:200px;", update, container),
                  qty: number("Qty", 2),
                  section: dropdown("Section", [FrameSubscribable.SAME_SECTION]),
                  height: number("Fixed up the frame", 0, "mm"),
                  distance: number("Foot behind frame", 0, "mm"),
                  clearance: number("Roof below frame", 0, "mm"),
                  fall: number("Roof falls away", 0, "°"),
                  plate: dropdown("Foot plate", [FrameSubscribable.PLATE.automatic, FrameSubscribable.PLATE.none]),
                  fixing: dropdown("At the frame", Object.values(FrameSubscribable.TOP_FIXING)),
                  //saved menus restore by where a field was made, so new ones are made last. They're put in order once that's been noted
                  every: number("Stay every", 1, "uprights"),
                  foot: dropdown("At the roof", Object.values(FrameSubscribable.FOOT_FIXING)),
                  angle: dropdown("Roof angle", []),
                  angleLength: number("Angle length", 150, "mm")
            };
            //the user's own way to do it
            for(const [field, name] of [[this.#stays.fixing, FrameSubscribable.TOP_FIXING.through], [this.#stays.foot, FrameSubscribable.FOOT_FIXING.angle]]) field[1].value = name;
            this.#stays.every[0].title = "1 = a stay behind every upright, 2 = every second one. There's always one at each end";
            this.#stays.fall[0].title = "The roof's slope behind the frame, in degrees. Below 0 when it rises away from the frame";
            [this.#stays.qty, this.#stays.height, this.#stays.distance].forEach(field => CalculatedField.add(field));
            this.#staysWarning = document.createElement("p");
            this.#staysWarning.className = "fd-warning";
            this.#staysWarning.hidden = true;
            container.append(this.#staysWarning);
      }

      /** the plates in Corebridge. @returns {{name: string, width: number, length: number, thickness: number}[]} the smallest first */
      #getPlates() {
            return (typeof predefinedParts_obj === "undefined" || !Array.isArray(predefinedParts_obj) ? [] : predefinedParts_obj).filter(({Name}) => Name?.startsWith("Baseplate - " + this.materialType + " ")).map(({Name: name}) => {
                  const [width, length, thickness] = (name.match(/[\d.]+/g) ?? []).map(Number);
                  return {name, width, length, thickness};
            }).filter(({thickness}) => thickness > 0).sort((a, b) => a.width * a.length - b.width * b.length);
      }

      /** the angles in Corebridge, the smallest first. Steel stays take them too: there are only aluminium ones. @returns {{name: string, upright: number, flat: number, wall: number}[]} */
      #getAngles() {
            return (typeof predefinedParts_obj === "undefined" || !Array.isArray(predefinedParts_obj) ? [] : predefinedParts_obj).filter(({Name}) => Name?.startsWith("Angle - ")).map(({Name: name}) => {
                  const {face, depth, wall} = this.#parseSectionDimensions(name, false) ?? {};
                  return {name, upright: face, flat: depth, wall};
            }).filter(({wall}) => wall > 0).sort((a, b) => a.upright + a.flat - b.upright - b.flat || a.wall - b.wall);
      }

      /**
       * A frame's back-stays, with the figures that weren't typed worked out for its size: one behind each upright (or every so many), three quarters up, and as far back as they're high (45 degrees)
       * @returns {{stays: FrameStays, partName: string, platePartName: string|null, anglePartName: string|null, defaults: number[], warnings: string[]}|null}
       */
      #buildStays(layout, framePartName) {
            const fields = this.#stays, {PLATE, SAME_SECTION, TOP_FIXING, FOOT_FIXING} = FrameSubscribable, {TOP, FOOT} = FrameStays, value = field => zeroIfNaNNullBlank(field[1].value), own = (field, exact) => CalculatedField.of(field).valueOr(exact);
            if(!fields.isOn[1].checked || !layout.fits) return null;
            const clearance = Math.max(value(fields.clearance), 0), fall = Math.min(Math.max(value(fields.fall), -40), 40), count = FrameStays.countFor(layout.uprights.length, value(fields.every)), high = Math.round(layout.height * 0.75);
            const height = own(fields.height, high), back = Math.round(height + clearance), distance = own(fields.distance, back);
            const partName = fields.section[1].value === SAME_SECTION ? framePartName : fields.section[1].value, isSame = partName === framePartName;
            const section = isSame ? layout.section : this.#parseSectionDimensions(partName, false), isAngle = partName.includes("Angle -");
            const {top, foot} = this.#stayFixing;
            const options = {count: Math.min(Math.max(Math.round(own(fields.qty, count)), 1), 50), section, isAngle, height, distance, clearance, fall, top, foot};

            const plates = this.#getPlates(), chosen = fields.plate[1].value, warnings = [], needsPlate = top === TOP.plate || foot === FOOT.plate;
            //how much of the plate the stay covers, along the roof and across
            const footLength = section.depth / Math.max(Math.sin((new FrameStays(layout, options).slope - fall) * Math.PI / 180), 0.2);
            const hasRoom = ({width, length}) => length >= footLength && width >= section.face && (width >= section.face + PLATE.boltRoom || length >= footLength + PLATE.boltRoom);
            const plate = !needsPlate || chosen === PLATE.none ? null : chosen === PLATE.automatic ? plates.find(hasRoom) ?? plates.at(-1) ?? null : plates.find(({name}) => name === chosen) ?? null;
            const picked = foot === FOOT.angle ? this.#getAngles().find(({name}) => name === fields.angle[1].value) : null, angle = picked && {...picked, length: Math.min(Math.max(value(fields.angleLength), 20), 6000)};
            const stays = new FrameStays(layout, {...options, plate, angle});
            warnings.push(...stays.warnings);
            if(plate && !hasRoom(plate)) warnings.push("The " + plate.width + " x " + plate.length + " plate has little room for bolts beside the back-stay.");
            if(needsPlate && !plate && chosen !== PLATE.none) warnings.push("CoreBridge has no " + this.materialType.toLowerCase() + " plates, so none are added. An angle at the roof does without.");
            if(!plate && top === TOP.plate) warnings.push("Bolting them on needs a plate, so they're counted as welded to the frame.");
            if(foot === FOOT.angle && !angle) warnings.push("CoreBridge has no angles to choose from, so none are added.");
            return {stays, partName, platePartName: plate?.name ?? null, anglePartName: angle?.name ?? null, defaults: [count, high, back], warnings};
      }

      /** what's picked for the two ends, in FrameStays's words */
      get #stayFixing() {
            const {TOP_FIXING, FOOT_FIXING} = FrameSubscribable, {TOP, FOOT} = FrameStays, {fixing, foot} = this.#stays;
            return {top: {[TOP_FIXING.bolted]: TOP.plate, [TOP_FIXING.through]: TOP.through}[fixing[1].value] ?? TOP.welded, foot: foot[1].value === FOOT_FIXING.angle ? FOOT.angle : FOOT.plate};
      }

      /** the figures that are worked out, what shows, and what's wrong */
      #showStays(frameEntries) {
            const {isOn, qty, height, distance, plate, angle, angleLength} = this.#stays, first = frameEntries.find(({stays}) => stays)?.stays, warnings = [...new Set(frameEntries.flatMap(({stays}) => stays?.warnings ?? []))];
            const {top, foot} = this.#stayFixing, isAngled = foot === FrameStays.FOOT.angle;
            this.#staysContainer.classList.toggle("fd-off", !isOn[1].checked);
            plate[0].classList.toggle("fd-unused", isAngled && top !== FrameStays.TOP.plate);
            for(const [container] of [angle, angleLength]) container.classList.toggle("fd-unused", !isAngled);
            if(first) [qty, height, distance].forEach((field, i) => CalculatedField.of(field).set(first.defaults[i]));
            setTextIfChanged(this.#staysWarning, warnings.join(" "));
            this.#staysWarning.hidden = warnings.length === 0;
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
            for(const {QWHD: {qty, width, height}, stays, totalLengthMmPerFrame, surfaceArea, boundingArea, paintedArea} of frameEntries) {
                  this.#exportedTable.addRow(qty, roundNumber(width, 2), roundNumber(height, 2), roundNumber(mmToM((totalLengthMmPerFrame + (stays?.stays.totalLength ?? 0)) * qty), 2), roundNumber(surfaceArea, 2), roundNumber(boundingArea, 2), roundNumber(paintedArea, 2));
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
            this.#totalLengthField[1].value = roundNumber(firstEntry.totalLengthMmPerFrame + (firstEntry.stays?.stays.totalLength ?? 0), 2);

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
                  if(entry.staysNotes) notes.push(entry.staysNotes);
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

            const backStays = this.#buildStays(layout, selectedPart.Name), stays = backStays?.stays ?? null;
            layout.stays = stays;

            const {corners, tees, crosses} = layout.joints, {setupMins, minsPerPiece, minsPerCorner, minsPerTee, minsPerCross, minsPerBoltHole} = FrameSubscribable.PRODUCTION_DEFAULTS;
            //a back-stay's ends are cut at an angle and welded all round, like a corner
            const staysMins = stays ? (stays.count + stays.angleCount) * minsPerPiece + stays.welds * minsPerCorner + stays.boltCount * minsPerBoltHole : 0;
            const totalProductionMins = roundNumber(setupMins + totalPiecesPerFrame * minsPerPiece + corners * minsPerCorner + tees * minsPerTee + crosses * minsPerCross + staysMins, 2) * qty;
            //for every copy, as the other cards send theirs
            const staysArea = (stays?.surfaceArea ?? 0) * qty;
            const surfaceArea = layout.surfaceArea * qty + staysArea;
            const boundingArea = layout.boundingArea * qty;
            const coating = layout.coating.map(piece => ({...piece, qty: piece.qty * qty}));

            const cutLines = layout.cutList.map((member) => member.key + ": x" + member.qty + " @ " + roundNumber(member.length, 2) + "mm - " + member.label + " (" + member.cut + ")");
            const cutNotes = [
                  "Section: " + selectedPart.Name,
                  "Corner Type: " + cornerType,
                  "Total Length per Frame: " + roundNumber(totalLengthMmPerFrame, 2) + "mm",
                  "Surface Area per Frame: " + roundNumber(layout.surfaceArea, 2) + "m2",
                  "Corners: " + corners + ", Tee Joints: " + tees + ", Cross Joints: " + crosses,
                  "Cut To:",
                  cutLines.join("\n")
            ].join("\n");
            const staysNotes = stays && [
                  "Back-stays per Frame: " + stays.count,
                  "Section: " + backStays.partName,
                  "S: x" + stays.count + " @ " + stays.length + "mm - longest edge, ends cut " + stays.cuts[0] + "deg (at the frame) and " + stays.cuts[1] + "deg (at the foot) from square",
                  (stays.bolt ? "Bolted through" : "Fixed") + " " + roundNumber(stays.height, 1) + "mm up the frame (middle of the stay), " + {
                        [FrameStays.TOP.welded]: "welded to the frame",
                        [FrameStays.TOP.plate]: "bolted on with a plate",
                        [FrameStays.TOP.through]: "inside the frame beside an upright, one bolt through both, " + roundNumber(layout.section.face + stays.section.face, 1) + "mm across the two"
                  }[stays.top],
                  "Foot " + roundNumber(stays.distance, 1) + "mm behind the frame" + (stays.clearance ? ", roof " + stays.clearance + "mm below the frame" : "") + (stays.fall ? ", roof " + (stays.fall > 0 ? "falls" : "rises") + " away " + Math.abs(stays.fall) + "deg" : ""),
                  ...(stays.plate ? ["P: x" + stays.plateCount + " " + backStays.platePartName] : []),
                  ...(stays.angle ? ["L: x" + stays.angleCount + " @ " + stays.angle.length + "mm " + backStays.anglePartName + " - screwed to the roof, and a screw through the stay and the angle"] : []),
                  ...(stays.bolt ? ["B: x" + stays.boltCount + " bolt with nut and washers (not priced)"] : []),
                  "Surface Area per Frame: " + roundNumber(stays.surfaceArea, 2) + "m2"
            ].join("\n");

            return {
                  layout,
                  from,
                  inheritedQty: qwhd.qty,
                  QWHD: new QWHD(qty, qwhd.width, qwhd.height, qwhd.depth),
                  surfaceArea,
                  boundingArea,
                  paintedArea: this.paintedBy === FrameSubscribable.PAINTED_BY.bounding ? coating.reduce((total, piece) => total + Powdercoat.charge(piece).sqm, 0) : surfaceArea,
                  coating,
                  stays: backStays,
                  staysNotes,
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
            if(this.#stays) this.#refreshStaysOptions(parts);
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

      #refreshStaysOptions(parts) {
            const {SAME_SECTION, PLATE} = FrameSubscribable, fill = ([, field], names, labelOf = name => name) => {
                  const before = field.value;
                  field.replaceChildren(...names.map(name => createDropdownOption(labelOf(name), name)));
                  field.value = names.includes(before) ? before : names[0] ?? "";
            };
            fill(this.#stays.section, [SAME_SECTION, ...parts.map(({Name}) => Name)]);
            const angles = this.#getAngles().map(({name}) => name), {value: before} = this.#stays.angle[1];
            fill(this.#stays.angle, angles, name => name.replace(/^Angle - /, ""));
            if(!before) this.#stays.angle[1].value = angles.find(name => /\D50x50x3\b/.test(name)) ?? angles.find(name => /\D40x40x/.test(name)) ?? angles[0] ?? "";
            fill(this.#stays.plate, [PLATE.automatic, PLATE.none, ...this.#getPlates().map(({name}) => name)]);
      }

      #parseSectionDimensions(partName, isFlipped = this.flipSection) {
            if(!partName) return null;
            const compactName = ("" + partName).replaceAll(" ", "");
            const match = compactName.match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))?/);
            if(!match) return null;

            let face = zeroIfNaNNullBlank(parseFloat(match[1]));
            let depth = zeroIfNaNNullBlank(parseFloat(match[2]));
            if(isFlipped) {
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
                  paintedBy: this.paintedBy,
                  stays: {section: this.#stays.section[1].value, plate: this.#stays.plate[1].value, angle: this.#stays.angle[1].value}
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
            //v10.908 only had a plate at the roof
            if(state.stays && state.stays.angle === undefined) this.#stays.foot[1].value = FrameSubscribable.FOOT_FIXING.plate;
            //these lists follow the material, so they're only picked now
            for(const key of ["section", "plate", "angle"]) if([...this.#stays[key][1].options].some(({value}) => value === state.stays?.[key])) this.#stays[key][1].value = state.stays[key];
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
                  if(entry.stays) partIndex = await this.#createStays(productNo, partIndex, entry);
            }
            if(this.#f_production) partIndex = await this.#f_production.Create(productNo, partIndex);
            else if(this.#productionSubscribable?.Create) partIndex = await this.#productionSubscribable.Create(productNo, partIndex);
            return partIndex;
      }

      async #createStays(productNo, partIndex, {QWHD: {qty}, stays: {stays, partName, platePartName, anglePartName}, staysNotes}) {
            partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, partName, qty * stays.count, stays.length, null, "[BACK-STAYS] " + partName, staysNotes, false, stays.toPartSvg());
            if(platePartName) {
                  await AddPart(platePartName, productNo);
                  partIndex++;
                  await setPartQty(productNo, partIndex, qty * stays.plateCount);
                  await setPartDescription(productNo, partIndex, "[BACK-STAYS] " + platePartName);
                  await savePart(productNo, partIndex);
            }
            if(anglePartName) partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, anglePartName, qty * stays.angleCount, stays.angle.length, null, "[BACK-STAYS] Roof angles " + anglePartName, "Screwed to the roof, with a screw through the back-stay and the angle", false);
            return partIndex;
      }

      Description() {
            if(!this.framePartName) return "";
            return "Includes welded frame made from " + this.materialType + (this.#frameEntries.some(({stays}) => stays) ? ", with back-stays down to the roof" : "");
      }
}
