
class Sheet extends Material {
      //see SubscriptionManager
      static GIVES = ["QWHD", "matrixSizes", "matrixQtys", "paintedArea", "sheetMaterial", "material", "thickness", "cutData"];
      static NEEDS = ["QWHD", "nest", "wattage"];
      static DISPLAY_NAME = "SHEET";
      /*override*/get Type() {return "SHEET";}

      #cuttingHeader;
      #cuttingContainer;
      #cuttingJoinNote;
      #visualiser;
      #dataForSubscribers;
      #joinHelperBtn;
      #joinHelperHeader;
      #outputSizeTable;
      /** its section, hidden while there are no sizes */
      #f_finalOutputSizes;
      #cuttingNote;
      #guillotineProduction;
      #cutByHandProduction;
      #router;
      #laser;
      #finishingHeader;
      #finishingProduction;
      #f_foldSideContainer;
      #isFolded;
      #foldedTop;
      #foldedLeft;
      #foldedBottom;
      #foldedRight;
      #updateOrderBtn;
      #flipSheet = false;
      preferredCuttingMachine = null;
      #totalPerimeter = 0;
      #flip;
      #supplierCuts;
      #material;
      #thickness;
      #finish;
      #sheetSize;
      #f_returnDepth;
      #sheetMaterial;
      #filtersHeader;
      #hasGrain;
      #grainDirection;
      #totalNumberGuillotineCuts = 0;
      #totalNumberSupplierCuts = 0;
      #totalRouterPerimeter = 0;
      #totalRouterNumberOfShapes = 0;
      #totalLaserPerimeter;
      #totalLaserNumberOfShapes;
      #totalNumberHandCuts = 0;
      #method1;
      #method2;
      #currentJoinMethod = "Even Joins";

      #sheetPerimeterIsCut = true;
      #useOverallSVGSize = false;
      /** install-template pounce (true/false), or null = decide from the card label (menus saved before v10.691) */
      #pounce = null;
      /** border added on every side of an install-template pounce, mm */
      static pounceBorderMm = 20;
      static pounceTypeLabel = "CORFLUTE POUNCE";
      #f_viewPounceBtn;
      /** charge every cut piece as a whole sheet (offcuts of e.g. magnetic ACM aren't reused) */
      #f_chargeFullSheet;
      #f_chargeFullSheetHazard;
      #f_chargeFullSheetNote;
      /** sheets we normally charge in full: Charge Full Sheet is flagged with a hazard icon for these */
      static chargeFullSheetMaterials = [/magnet/i];
      static hazardIconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
            '<path d="M12 2.2 L23 21.3 H1 Z" fill="#FFC400" stroke="#1A1A1A" stroke-width="1.6" stroke-linejoin="round"/>' +
            '<rect x="10.8" y="8.4" width="2.4" height="7.2" rx="1.1" fill="#1A1A1A"/>' +
            '<circle cx="12" cy="18.3" r="1.35" fill="#1A1A1A"/></svg>';
      #finalOutputSizesHeader;
      /**
       * @Updated on table changes
       * @example
       *          [[4, 2440, 1220, 0, select, 0, 29280],
       *           [4, 2440, 580, 1, select, 4, 24160]
       *           [1, 240, 1220, 1, select, 1, 2920]
       *           [1, 240, 580, 2, select, 2, 1640]]
       */
      #outputSizeTableData = [];
      /** row of Final Output Sizes -> the Panel Cutting Type the user picked in it */
      #chosenCuttingTypes = {};
      #filterOrder = ['Material', 'Sheet Size', 'Thickness', 'Finish'];
      #sheetSizeOptions = [];
      #finishOptions = [];
      #thicknessOptions = [];
      /** @example ['ACM - (sqm)', 'Matte Colours Alucobond', '1000x1000', '3x0.30'] */
      #searchTerms = [];
      #parts = [];
      #materialOptions = [
            createDropdownOption("ACM", "ACM"),
            createDropdownOption("Acrylic", "Acrylic"),
            createDropdownOption("Aluminium", "Aluminium"),
            createDropdownOption("Mondoclad", "Mondoclad"),
            createDropdownOption("Foamed PVC", "Foamed PVC"),
            createDropdownOption("Corflute", "Corflute"),
            createDropdownOption("Polycarb", "Polycarb"),
            createDropdownOption("Stainless", "Stainless"),
            createDropdownOption("HDPE", "HDPE"),
            createDropdownOption("Signwhite", "Signwhite")];

      #materialsWithUsableFactoryEdge = ["ACM", "Aluminium", "Foamed PVC", "Corflute", "HDPE", "Signwhite"];

      #cuttingOptions = {
            "Guillotine": createDropdownOption("Guillotine - Standard Rectangle (ACM, Signwhite)", "Guillotine"),
            "None": createDropdownOption("None - (standard sheet)", "None"),
            "Router": createDropdownOption("Router - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Router"),
            "Laser": createDropdownOption("Laser - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Laser"),
            "Hand": createDropdownOption("Cut By Hand - (PVC, Corflute)", "Cut By Hand"),
            "Supplier": createDropdownOption("Cut By Supplier", "Cut By Supplier")
      };
      /**
       * @matrixSizes
       * @Updated on table changes or Join Helper
       * @Results are left to right, then top to bottom
       * @example [
       *                [//inherited size 1
                              [[2440, 1220], [2440, 1220], [2440, 1220], [2440, 1220], [240, 1220]],//row 1
                              [[2440, 1220], [2440, 1220], [2440, 1220], [2440, 1220], [240, 1220]],//row 2
                              [[2440, 110], [2440, 110], [2440, 110], [2440, 110], [240, 110]]//row 3
                        ]
                  ];
      */
      #matrixSizes = [];
      /**
       * @Inherited
       * @example
       * [{parent: 'SHEET-1699952073332-95570559', data: []},
       * {parent: 'SHEET-1699952073332-95574529', data: []}]
       */
      /**
       * @example [QWHD(), QWHD(),...]
       */
      #inheritedSizes = [];
      #inheritedSizeTable;
      /** Nesting (SVG CUTFILE Method 3): request key -> {promise} | {result} | {error}; filled asynchronously */
      #nestJobs = new Map();
      /** nested layouts used by the current output: [{result, parts}] */
      #currentNests = [];
      #f_nestStatus;
      #f_nestStatusText;
      #f_nestBusy;
      #nestLoader = null;
      #f_nestLayoutBtn;
      #f_nestCutBtn;
      /** nesting picks the sheets (vinyl -> Primer, stocked first, larger sheet for shapes too big); off once the user picks a sheet */
      #f_nestAutoPick;
      /** shapes too big for the sheet in the current nests: [{source, partId}] */
      #nestOversize = [];

      /**
       * @Subscribers
       * @Updated on table changes
       * @example
       *          [{qty: 4, width: '2440', height: '1220'},
       *           {qty: 4, width: '2440', height: '580'},
       *           {qty: 1, width: '240', height: '1220'},
       *           {qty: 1, width: '240', height: '580'}]
       */
      //#dataForSubscribers = [];

      addStaticRouterRow() {
            console.warn("Sheet.addStaticRouterRow is deprecated. Router rows must be managed by Router.");
      }

      setRouterCutProfile() {
            console.warn("Sheet.setRouterCutProfile is deprecated. Router profiles must be managed by Router.");
      }

      addStaticLaserRow() {
            console.warn("Sheet.addStaticLaserRow is deprecated. Laser rows must be managed by Laser.");
      }

      setLaserCutProfile() {
            console.warn("Sheet.setLaserCutProfile is deprecated. Laser profiles must be managed by Laser.");
      }

      getSheetMaterialDetails() {
            let sheetMaterial = this.#sheetMaterial[1].value;
            let material = null;
            let thickness = null;

            if(typeof getPredefinedParts === "function") {
                  let part = getPredefinedParts(sheetMaterial)[0];
                  if(part) {
                        material = part.Material ?? null;
                        thickness = part.Thickness ?? null;
                  }
            }

            if(material == null && sheetMaterial) {
                  material = sheetMaterial.split(" - ")[0].trim() || null;
            }

            if(thickness == null && typeof predefinedParts_obj !== "undefined" && predefinedParts_obj) {
                  let matchedPart = predefinedParts_obj.find(p => p.Name === sheetMaterial) || predefinedParts_obj.find(p => p.Name && p.Name.includes(sheetMaterial));
                  if(matchedPart && matchedPart.Thickness) thickness = matchedPart.Thickness;
            }

            return {material, thickness, sheetMaterial};
      }


      static guillotineCutsPerType = {
            "Standard Sheet": 0,
            "One Side Sheet Size": 1,
            "Smaller Than Standard Sheet": 2,
            "Bigger Than Standard Sheet": 0
      };
      static guillotineMaxCutWidth = 2480;
      static guillotineMaxRunLength = 20000;
      static guillotinePerCutTime = 5;
      static guillotineMaterialsCanCut = [
            "ACM",
            "Signwhite",
            "Polycarb"
      ];
      static routerMaterialsCanCut = [
            "ACM",
            "Acrylic",
            "Aluminium",
            "Mondoclad",
            "Foamed PVC",
            "Polycarb",
            "HDPE",
            "MDF"
      ];
      static laserMaterialsCanCut = [
            "Acrylic",
            "Aluminium",
            "Polycarb",
            "HDPE",
            "Corflute",
            "Stainless",
            "Copper",
            "Brass",
            "MDF",
            "Steel"
      ];
      static handMaterialsCanCut = [
            "ACM",
            "Foamed PVC",
            "Corflute",
            "Polycarb",
            "HDPE"
      ];
      static handPerCutTime = 10;
      static joinMethod = {
            "Full Sheet + Offcut": "Use Full Sheets + End Offcut",
            "Even Joins": "Even Joins"
      };
      static getCutVsSheetType = (width, height, sheetWidth, sheetHeight) => {
            let [w, h] = convertDimensionsToLandscape(width, height);
            let [sw, sh] = convertDimensionsToLandscape(sheetWidth, sheetHeight);

            if(w == sw && h == sh) return "Standard Sheet";
            if(w > sw || h > sh) return "Bigger Than Standard Sheet";
            if(w == sw || h == sh || w == sh || h == sw) return "One Side Sheet Size";

            return "Smaller Than Standard Sheet";
      };
      /**
       * @returns array [[w,h], [w,h]...]
       */
      static cutResultsByMethod(method, width, height, sheetWidth, sheetHeight, flipSheet = false, groupBySize = false) {
            let returnArray = [];

            if(flipSheet) {
                  let tempW = sheetWidth, tempH = sheetHeight;
                  sheetWidth = tempH;
                  sheetHeight = tempW;
            }

            if(method == Sheet.joinMethod["Full Sheet + Offcut"]) {
                  let numbersheetsW, numbersheetsH, eachSheetWidth, eachSheetHeight;

                  numbersheetsW = Math.ceil(width / sheetWidth);
                  numbersheetsH = Math.ceil(height / sheetHeight);

                  for(let w = 0; w < numbersheetsW; w++) {
                        if(w == numbersheetsW - 1) {
                              eachSheetWidth = width - (sheetWidth * (w));
                        } else {
                              eachSheetWidth = sheetWidth;
                        }

                        for(let h = 0; h < numbersheetsH; h++) {
                              if(h == numbersheetsH - 1) {
                                    eachSheetHeight = height - (sheetHeight * (h));
                              } else {
                                    eachSheetHeight = sheetHeight;
                              }
                              returnArray.push([eachSheetWidth, eachSheetHeight]);
                        }
                  }
            }

            if(method == Sheet.joinMethod["Even Joins"]) {
                  let numbersheetsW, numbersheetsH, eachSheetWidth, eachSheetHeight;

                  numbersheetsW = Math.ceil(width / sheetWidth);
                  numbersheetsH = Math.ceil(height / sheetHeight);
                  eachSheetWidth = width / numbersheetsW;
                  eachSheetHeight = height / numbersheetsH;

                  for(let w = 0; w < numbersheetsW; w++) {
                        for(let h = 0; h < numbersheetsH; h++) {
                              returnArray.push([eachSheetWidth, eachSheetHeight]);
                        }
                  }
            }

            if(groupBySize) return uniqueSizeArrayWithOccurenceCount(returnArray);
            return returnArray;
      }
      /** 
       * @Returns matrix array of sheets
       * @Results are left to right, then top to bottom
       * @example [
                  [[2440, 1220], [2440, 1220], [2440, 1220], [2440, 1220], [240, 1220]],//row 1
                  [[2440, 1220], [2440, 1220], [2440, 1220], [2440, 1220], [240, 1220]],//row 2
                  [[2440, 110], [2440, 110], [2440, 110], [2440, 110], [240, 110]]//row 3
                  ];
      */
      static getMatrixSizes(method, width, height, sheetWidth, sheetHeight, flipSheet = false) {
            let matrixSizes = [];

            let returnArray = Sheet.cutResultsByMethod(method, width, height, sheetWidth, sheetHeight, flipSheet);

            if(flipSheet) {
                  let tempW = sheetWidth, tempH = sheetHeight;
                  sheetWidth = tempH;
                  sheetHeight = tempW;
            }

            let numbersheetsW = Math.ceil(width / sheetWidth);
            let numbersheetsH = Math.ceil(height / sheetHeight);

            /** @MatrixSizes */
            for(let y = 0; y < numbersheetsH; y++) {
                  matrixSizes.push([]);
                  for(let x = 0; x < numbersheetsW * numbersheetsH; x++) {
                        if(x % numbersheetsH == y) {
                              matrixSizes[y].push(returnArray[x]);
                        }
                  }

            }

            return matrixSizes;
      }
      /**
       * @Guillotine
       */

      static canGuillotineSheet = (cutWidth, cutHeight, sheetWidth, sheetHeight, material) => {
            let [w, h] = convertDimensionsToLandscape(cutWidth, cutHeight);
            let [sw, sh] = convertDimensionsToLandscape(sheetWidth, sheetHeight);

            if(!Sheet.guillotineMaterialsCanCut.includes(material)) {
                  return false;
            }

            if(sw > Sheet.guillotineMaxRunLength ||
                  sh > Sheet.guillotineMaxRunLength ||
                  w > Sheet.guillotineMaxRunLength ||
                  h > Sheet.guillotineMaxRunLength) return false;
            if(sw > Sheet.guillotineMaxCutWidth && sh > Sheet.guillotineMaxCutWidth) return false;
            if(w > Sheet.guillotineMaxCutWidth && h > Sheet.guillotineMaxCutWidth) return false;
            if(w > Sheet.guillotineMaxCutWidth && h != sh) return false;
            return true;
      };
      static getNumberOfGuillotineCuts = (width, height, sheetWidth, sheetHeight) => {
            return Sheet.guillotineCutsPerType[Sheet.getCutVsSheetType(width, height, sheetWidth, sheetHeight)];
      };
      /**
       * @Router
       */
      static canRouterSheet = (cutWidth, cutHeight, sheetWidth, sheetHeight, material) => {
            if(!Sheet.routerMaterialsCanCut.includes(material)) {
                  return false;
            }
            let [maxCutW, maxCutH] = convertDimensionsToLandscape(Router.maxCutSize.width, Router.maxCutSize.height);
            let [sw, sh] = convertDimensionsToLandscape(sheetWidth, sheetHeight);
            let [w, h] = convertDimensionsToLandscape(cutWidth, cutHeight);

            if(sw > maxCutW || sh > maxCutH || w > maxCutW || h > maxCutH) return false;
            return true;
      };
      /**
       * @Laser
       */
      static canLaserSheet = (cutWidth, cutHeight, sheetWidth, sheetHeight, material) => {
            if(!Sheet.laserMaterialsCanCut.includes(material)) {
                  return false;
            }
            let [maxCutW, maxCutH] = convertDimensionsToLandscape(Laser.maxCutSize.width, Laser.maxCutSize.height);
            let [sw, sh] = convertDimensionsToLandscape(sheetWidth, sheetHeight);
            let [w, h] = convertDimensionsToLandscape(cutWidth, cutHeight);

            if(sw > maxCutW || sh > maxCutH || w > maxCutW || h > maxCutH) return false;
            return true;
      };
      /**
       * @HandCutting
       */
      static canHandCutSheet = (cutWidth, cutHeight, sheetWidth, sheetHeight, material) => {
            if(!Sheet.handMaterialsCanCut.includes(material)) {
                  return false;
            }
            return true;
      };

      set material(value) {$(this.#material[1]).val(value).change();}
      set thickness(value) {$(this.#thickness[1]).val(value).change();}
      set finish(value) {$(this.#finish[1]).val(value).change();}
      set sheetSize(value) {$(this.#sheetSize[1]).val(value).change();}
      set sheetMaterial(value) {$(this.#sheetMaterial[1]).val(value).change();}
      set joinMethod(value) {
            if(value === Sheet.joinMethod["Even Joins"]) {setCheckboxChecked(true, this.#method1[1]); setCheckboxChecked(false, this.#method2[1]);}
            if(value === Sheet.joinMethod["Full Sheet + Offcut"]) {setCheckboxChecked(false, this.#method1[1]); setCheckboxChecked(true, this.#method2[1]);}
            this.updateJoinMethod();
      }
      /** charge each cut piece as a whole sheet of this card's sheet (or its larger sheet) */
      set chargeFullSheet(value) {
            setCheckboxChecked(!!value, this.#f_chargeFullSheet[1]);
            this.UpdateFromFields();
      }
      get chargeFullSheet() {return !!this.#f_chargeFullSheet?.[1].checked;}

      /** the chosen sheet is one we normally charge in full (e.g. magnetic ACM) */
      get isFullSheetMaterial() {
            const name = this.#sheetMaterial?.[1].value || "";
            return Sheet.chargeFullSheetMaterials.some(pattern => pattern.test(name));
      }

      set sheetPerimeterIsCut(value) {
            this.#sheetPerimeterIsCut = value;
            this.UpdateFromFields();
      }

      set useOverallSVGSize(value) {
            this.#useOverallSVGSize = value;
            this.UpdateFromFields();
      }

      /**
       * Install-template pounce (Menu3D's CORFLUTE POUNCE): the whole artwork's overall size plus pounceBorderMm on every side
       * (never nested), with each shape's outer-most outline cut out (the letters/logos are glued into the cut-outs, so
       * holes and shapes inside other shapes aren't cut). Laser cut by default; the cut-outs count in the laser time.
       */
      set pounce(value) {
            this.#pounce = !!value;
            this.UpdateFromFields();
      }
      get isPounce() {
            if(this.#pounce !== null) return this.#pounce;
            return (this.typeLabel?.innerText || "").trim().toUpperCase() === Sheet.pounceTypeLabel;
      }

      /** settings the menus set when they build the card (saved with the menu state, so a reloaded card keeps them) */
      getSerializedState() {
            return {
                  pounce: this.#pounce,
                  useOverallSVGSize: this.#useOverallSVGSize,
                  sheetPerimeterIsCut: this.#sheetPerimeterIsCut,
                  preferredCuttingMachine: this.preferredCuttingMachine,
                  chosenCuttingTypes: this.#chosenCuttingTypes,
                  //what was typed in their rows, which only exist once there's a size to cut
                  typedRouterRows: this.#router.typedRows,
                  typedLaserRows: this.#laser.typedRows
            };
      }

      applySerializedState(state = {}) {
            if(typeof state.pounce === "boolean") this.#pounce = state.pounce;
            if(typeof state.useOverallSVGSize === "boolean") this.#useOverallSVGSize = state.useOverallSVGSize;
            if(typeof state.sheetPerimeterIsCut === "boolean") this.#sheetPerimeterIsCut = state.sheetPerimeterIsCut;
            if(state.preferredCuttingMachine === null || typeof state.preferredCuttingMachine === "string") this.preferredCuttingMachine = state.preferredCuttingMachine;
            if(state.chosenCuttingTypes) this.#chosenCuttingTypes = state.chosenCuttingTypes;
            if(state.typedRouterRows) this.#router.typedRows = state.typedRouterRows;
            if(state.typedLaserRows) this.#laser.typedRows = state.typedLaserRows;
            this.UpdateFromFields();
      }

      setSheetMaterial(value, triggerChange = true) {
            dropdownSetSelectedText(this.#material[1], value, triggerChange);
            this.setFilters(triggerChange);
      }
      setSheetSize(value, triggerChange = true) {
            dropdownSetSelectedText(this.#sheetSize[1], value, triggerChange);
            this.setFilters(triggerChange);
      }
      setSheetThickness(value, triggerChange = true) {
            dropdownSetSelectedText(this.#thickness[1], value, triggerChange);
            this.setFilters(triggerChange);
      }
      setSheetFinish(value, triggerChange = true) {
            dropdownSetSelectedText(this.#finish[1], value, triggerChange);
            this.setFilters(triggerChange);
      }
      setAllCuttingTypeDisabled = (disabledTF) => {
            for(let c = 0; c < Object.keys(this.#cuttingOptions).length; c++) {
                  setFieldDisabled(disabledTF, this.#cuttingOptions[Object.keys(this.#cuttingOptions)[c]], this.#cuttingOptions[Object.keys(this.#cuttingOptions)[c]]);
            }
      };
      updateJoinMethod() {
            if(this.#method1[1].checked) this.#currentJoinMethod = Sheet.joinMethod["Even Joins"];
            else this.#currentJoinMethod = Sheet.joinMethod["Full Sheet + Offcut"];
      }
      setFilters(triggerChange = true) {
            let chosenMaterial = this.#material[1].value || null;
            let chosenSheetSize = this.#sheetSize[1].value || null;
            let chosenThickness = this.#thickness[1].value || null;
            let chosenFinish = this.#finish[1].value || null;

            ///Note, the below might seem inefficient, but it is required for the search algorithm among multiple dropdowns

            //Material
            let materialOptionsArray = new TArray();
            materialOptionsArray.push("");
            let foundParts = getPredefinedParts_RefinedSearch("- (sqm) -", chosenThickness, chosenFinish, chosenSheetSize, null);
            for(let i = 0; i < foundParts.length; i++) {
                  materialOptionsArray.push(foundParts[i].Material);
            }

            //sheet size
            let sheetOptionsArray = new TArray();
            sheetOptionsArray.push("");
            foundParts = getPredefinedParts_RefinedSearch("- (sqm) -", chosenThickness, chosenFinish, null, chosenMaterial);
            for(let i = 0; i < foundParts.length; i++) {
                  sheetOptionsArray.push(foundParts[i].SheetSize);
            }

            //Thickness
            let thicknessOptionsArray = new TArray();
            thicknessOptionsArray.push("");
            foundParts = getPredefinedParts_RefinedSearch("- (sqm) -", null, chosenFinish, chosenSheetSize, chosenMaterial);
            for(let i = 0; i < foundParts.length; i++) {
                  thicknessOptionsArray.push(foundParts[i].Thickness);
            }

            //finish
            let finishOptionsArray = new TArray();
            finishOptionsArray.push("");
            foundParts = getPredefinedParts_RefinedSearch("- (sqm) -", chosenThickness, null, chosenSheetSize, chosenMaterial);
            for(let i = 0; i < foundParts.length; i++) {
                  finishOptionsArray.push(foundParts[i].Finish);
            }

            materialOptionsArray = materialOptionsArray.uniqueArrayElements().sort();
            sheetOptionsArray = sheetOptionsArray.uniqueArrayElements().sort();
            thicknessOptionsArray = thicknessOptionsArray.uniqueArrayElements().sort();
            finishOptionsArray = finishOptionsArray.uniqueArrayElements().sort();

            dropdownSetOptions(this.#material[1], ...materialOptionsArray);
            dropdownSetOptions(this.#sheetSize[1], ...sheetOptionsArray);
            dropdownSetOptions(this.#thickness[1], ...thicknessOptionsArray);
            dropdownSetOptions(this.#finish[1], ...finishOptionsArray);

            dropdownSetSelectedText(this.#material[1], chosenMaterial, false);
            dropdownSetSelectedText(this.#sheetSize[1], chosenSheetSize, false);
            dropdownSetSelectedText(this.#thickness[1], chosenThickness, false);
            dropdownSetSelectedText(this.#finish[1], chosenFinish, false);

            let searchString =
                  IFELSE(this.#material[1].value != "", this.#material[1].value + " ", "") +
                  IFELSE(this.#sheetSize[1].value != "", this.#sheetSize[1].value + " ", "") +
                  IFELSE(this.#thickness[1].value != "", "x" + this.#thickness[1].value + " ", "") +
                  IFELSE(this.#finish[1].value != "", this.#finish[1].value + " ", "");

            if(triggerChange) $(this.#sheetMaterial[4]).val(searchString).change();
            else $(this.#sheetMaterial[4]).val(searchString);

            this.#sheetMaterial[5]();
      }
      createCuttingOptions = (width, height, foldDepth, sheetWidth, sheetHeight, material) => {
            let returnArray = [];
            let sheetIsFolded = this.#isFolded[1].checked && foldDepth > 0;
            let isStandardSheet = Sheet.getCutVsSheetType(width, height, sheetWidth, sheetHeight) == "Standard Sheet" && !sheetIsFolded;
            let canUseFactoryEdge = this.#materialsWithUsableFactoryEdge.includes(material) && !sheetIsFolded;
            let canGuillotineSheet = Sheet.canGuillotineSheet(width, height, sheetWidth, sheetHeight, material) && !sheetIsFolded;
            let canRouterSheet = Sheet.canRouterSheet(width, height, sheetWidth, sheetHeight, material);
            let canLaserSheet = Sheet.canLaserSheet(width, height, sheetWidth, sheetHeight, material);
            let canHandCutSheet = Sheet.canHandCutSheet(width, height, sheetWidth, sheetHeight, material) && !sheetIsFolded;
            if(width === null && height === null && sheetWidth === null && sheetHeight === null) {
                  returnArray = [
                        createDropdownOption("None - (standard sheet)", "None"),
                        createDropdownOption("Guillotine - Standard Rectangle (ACM, Signwhite)", "Guillotine"),
                        createDropdownOption("Router - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Router"),
                        createDropdownOption("Laser - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Laser"),
                        createDropdownOption("Cut By Hand - (PVC, Corflute)", "Cut By Hand"),
                        createDropdownOption("Cut By Supplier", "Cut By Supplier")
                  ];
            } else {
                  returnArray = [
                        setFieldDisabled(!isStandardSheet || !canUseFactoryEdge, createDropdownOption("None - (standard sheet)", "None")),
                        setFieldDisabled(!canGuillotineSheet, createDropdownOption("Guillotine - Standard Rectangle (ACM, Signwhite)", "Guillotine")),
                        setFieldDisabled(!canRouterSheet, createDropdownOption("Router - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Router")),
                        setFieldDisabled(!canLaserSheet, createDropdownOption("Laser - Custom Contour (Circular, Rounded Corners, Irregular Shape)", "Laser")),
                        setFieldDisabled(!canHandCutSheet, createDropdownOption("Cut By Hand - (PVC, Corflute)", "Cut By Hand")),
                        createDropdownOption("Cut By Supplier", "Cut By Supplier")
                  ];
            }
            return returnArray;
      };
      /**
       * 
       * @param {*} machine "router" || "laser" || "guillotine"
       */
      setCuttingMachine(machine = "router") {
            switch(machine) {
                  case "router":
                        this.preferredCuttingMachine = "router";
                        this.UpdateFromFields();
                        break;
                  case "laser":
                        this.preferredCuttingMachine = "laser";
                        this.UpdateFromFields();
                        break;
                  case "guillotine":
                        this.preferredCuttingMachine = "guillotine";
                        this.UpdateFromFields();
                        break;
                  default: break;
            }
      }
      /**
       * @Sheets
       */
      getSheetSizeWH() {
            var arr = getPredefinedParts(this.#sheetMaterial[1].value)[0].ParentSize.replaceAll("mm", "").replaceAll(" ", "").split("x");
            return [zeroIfNaNNullBlank(parseFloat(arr[0])), zeroIfNaNNullBlank(parseFloat(arr[1]))];
      }

      get matrixSizes() {return this.#matrixSizes;}
      get currentJoinMethod() {return this.#currentJoinMethod;}
      get backgroundColor() {return COLOUR.Orange;}
      get textColor() {return COLOUR.White;}
      get DEBUG_SHOW() {return true;}
      get router() {return this.#router;}

      getSheetDropdownOptions() {
            let materialsToUse = [];
            this.#materialOptions.forEach((item) => {
                  materialsToUse.push(item.value);
            });

            let optionsArray = [];
            for(let i = 0; i < materialsToUse.length; i++) {
                  let foundParts = getPredefinedParts_RefinedSearch(materialsToUse[i] + " - ");
                  for(let j = 0; j < foundParts.length; j++) {
                        optionsArray.push([foundParts[j].Name, foundParts[j].IsStocked ? GM_getResourceURL("Image_IsStocked") : null]);
                  }
            }

            return optionsArray;
      }


      constructor(parentContainer, LHSMenuWindow, options = {UPDATES_PAUSED: false}) {
            super(parentContainer, LHSMenuWindow, options);

            /*
            InheritedParentSizeSplits*/
            let f_container_inheritedParentSizeSplits = createDivStyle5(null, "Inherited Parent Size Splits", this.container)[1];
            this.#inheritedSizeTable = new Table(f_container_inheritedParentSizeSplits, "100%", 20, 250);
            this.#inheritedSizeTable.setHeading("Qty", "Width", "Height", "Depth");
            this.#inheritedSizeTable.addRow("-", "-", "-", "-");
            this.#inheritedSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";
            //nesting status (appended after the table, so saved menu states still map onto the same fields)
            this.#f_nestStatus = createText("", "display:none;width:calc(100% - 160px);margin:0px 10px 10px;font-size:12px;", f_container_inheritedParentSizeSplits);
            //loading spinner (spans: they don't shift the saved DOM paths of the fields after this)
            this.#f_nestBusy = document.createElement("span");
            this.#f_nestBusy.style.cssText = "display:none;width:30px;height:30px;vertical-align:middle;margin-right:8px;";
            this.#f_nestStatusText = document.createElement("span");
            this.#f_nestStatus.append(this.#f_nestBusy, this.#f_nestStatusText);
            this.#f_nestLayoutBtn = createButton("Nest Layout", "display:none;width:120px;height:30px;margin:0px 10px 10px;background-color:" + COLOUR.Orange + ";color:white;", () => this.openNestLayout(), f_container_inheritedParentSizeSplits);
            this.#f_nestCutBtn = createButton("Cut Oversize Shapes...", "display:none;width:180px;height:30px;margin:0px 10px 10px;", () => this.openNestCut(), f_container_inheritedParentSizeSplits);
            this.#f_nestAutoPick = createCheckbox_Infield("Auto-pick sheet (vinyl on: Primer; stocked first; larger sheet for oversize shapes)", true, "display:none;width:calc(100% - 20px);height:auto;min-height:30px;margin:0px 10px 10px;", () => this.UpdateFromFields(), f_container_inheritedParentSizeSplits);
            //install-template pounce: the drawing that goes on the created part (after the fields above, for saved menu states)
            this.#f_viewPounceBtn = createButton("View Pounce", "display:none;width:120px;height:30px;margin:0px 10px 10px;background-color:" + COLOUR.Orange + ";color:white;", () => this.openPounceView(), f_container_inheritedParentSizeSplits);

            /*
            Sheet Size*/
            let f_container_sheetSize = createDivStyle5("width:calc(100%)", "Sheet To Use", this.container);
            f_container_sheetSize[1].id = "iojsdnbgkjasngjknas";

            let sheetFilterContainer = createDivStyle5("width:calc(100%)", "Filters", f_container_sheetSize[1]);

            this.#material = createDropdown_Infield("Material", 0, "width:80px", [createDropdownOption("", "")].concat(this.#materialOptions), () => {this.setFilters();}, sheetFilterContainer[1]);

            this.#sheetSize = createDropdown_Infield("Sheet Size", 0, "width:130px;", [], () => {this.setFilters();}, sheetFilterContainer[1]);
            this.#sheetSize[1].id = "Sheet Size";

            this.#thickness = createDropdown_Infield("Thickness", 0, "width:80px", [], () => {this.setFilters();}, sheetFilterContainer[1]);

            this.#finish = createDropdown_Infield("Finish", 0, "width:100px;", [], () => {this.setFilters();}, sheetFilterContainer[1]);

            this.#sheetMaterial = createDropdown_Infield_Icons_Search("Sheet Material", 0, "width:calc(100% - 12px);", 40, false, this.getSheetDropdownOptions(), () => {this.UpdateFromFields();}, f_container_sheetSize[1], false);
            //a sheet the user picks themselves is kept: nesting stops auto-picking
            //(capture phase: before the dropdown's own handler runs UpdateFromFields)
            this.#sheetMaterial[3].addEventListener("click", (event) => {if(event.isTrusted) this.#sheetPickedByUser();}, true);
            [this.#material, this.#sheetSize, this.#thickness, this.#finish].forEach(field => field[1].addEventListener("change", (event) => {if(event.isTrusted) this.#sheetPickedByUser();}, true));

            //Charge Full Sheet (last in this box, so saved menu states still map onto the fields above)
            this.#f_chargeFullSheet = createCheckbox_Infield("Charge Full Sheet", false, "width:calc(50% - 20px);margin:0px 10px 10px;padding-right:36px;", () => {this.UpdateFromFields();}, f_container_sheetSize[1]);
            //spans: they don't shift the saved DOM path of the checkbox
            this.#f_chargeFullSheetHazard = document.createElement("span");
            this.#f_chargeFullSheetHazard.innerHTML = Sheet.hazardIconSvg;
            this.#f_chargeFullSheetHazard.title = "We typically charge the full sheet for this material (offcuts aren't reused)";
            this.#f_chargeFullSheetHazard.style.cssText = "display:none;position:absolute;top:9px;right:8px;width:22px;height:22px;line-height:0;";
            this.#f_chargeFullSheetNote = document.createElement("span");
            this.#f_chargeFullSheetNote.style.cssText = "display:none;clear:both;margin:0px 8px 6px 32px;font-size:12px;color:" + COLOUR.DarkGrey + ";";
            this.#f_chargeFullSheet[0].append(this.#f_chargeFullSheetHazard, this.#f_chargeFullSheetNote);

            /*
            Folded*/
            let f_container_folded = createDivStyle5(null, "Folded", this.container)[1];
            this.#f_foldSideContainer = document.createElement('div');
            this.#f_foldSideContainer.className = "pc-group pc-fold";

            this.#isFolded = createCheckbox_Infield("Is Folded", false, "width:calc(50% - 20px);margin:10px;", () => {
                  if(this.#isFolded[1].checked) {
                        setFieldHidden(false, this.#foldedTop[1], this.#foldedTop[0]);
                        setFieldHidden(false, this.#foldedLeft[1], this.#foldedLeft[0]);
                        setFieldHidden(false, this.#foldedRight[1], this.#foldedRight[0]);
                        setFieldHidden(false, this.#foldedBottom[1], this.#foldedBottom[0]);
                        setFieldHidden(false, this.#f_returnDepth[1], this.#f_returnDepth[0]);
                  } else {
                        setFieldHidden(true, this.#foldedTop[1], this.#foldedTop[0]);
                        setFieldHidden(true, this.#foldedLeft[1], this.#foldedLeft[0]);
                        setFieldHidden(true, this.#foldedRight[1], this.#foldedRight[0]);
                        setFieldHidden(true, this.#foldedBottom[1], this.#foldedBottom[0]);
                        setFieldHidden(true, this.#f_returnDepth[1], this.#f_returnDepth[0]);
                  }
                  this.UpdateFromFields();
            }, this.#f_foldSideContainer);

            this.#f_returnDepth = createInput_Infield("Return Depth", 0, "", () => {this.UpdateFromFields();}, this.#f_foldSideContainer, false, 10, {postfix: "mm"});
            this.#foldedTop = createCheckbox_Infield("Top", false, "margin-left: 20%; width:20%;margin-right: 50%; ", () => {this.UpdateFromFields();}, this.#f_foldSideContainer);
            this.#foldedLeft = createCheckbox_Infield("Left", false, "width:20%;margin-right: 20%;", () => {this.UpdateFromFields();}, this.#f_foldSideContainer);
            this.#foldedRight = createCheckbox_Infield("Right", false, " width:20%;margin-right: 30%;", () => {this.UpdateFromFields();}, this.#f_foldSideContainer);
            this.#foldedBottom = createCheckbox_Infield("Bottom", false, "margin-left: 20%;width:20%;", () => {this.UpdateFromFields();}, this.#f_foldSideContainer);
            setFieldHidden(true, this.#foldedTop[1], this.#foldedTop[0]);
            setFieldHidden(true, this.#foldedLeft[1], this.#foldedLeft[0]);
            setFieldHidden(true, this.#foldedRight[1], this.#foldedRight[0]);
            setFieldHidden(true, this.#foldedBottom[1], this.#foldedBottom[0]);
            setFieldHidden(true, this.#f_returnDepth[1], this.#f_returnDepth[0]);
            [[this.#foldedTop, "top"], [this.#foldedLeft, "left"], [this.#foldedRight, "right"], [this.#foldedBottom, "bottom"]].forEach(([[container], side]) => {container.dataset.side = side;});
            f_container_folded.appendChild(this.#f_foldSideContainer);
            /*
            Joins*/
            let f_container_joins = createDivStyle5(null, "Joins", this.container)[1];


            this.#joinHelperBtn = createIconButton("https://cdn.gorilladash.com/images/media/6195615/signarama-australia-searching-63ad3d8672602.png", "Visualiser", "width:calc(100% - 20px);margin-right:55%;height:40px;background-color:" + COLOUR.Orange + ";", () => {
                  //the filter dropdowns on their own (not their Filters box), so the Join Helper can lay them out
                  this.#visualiser.borrowFields(this.#material[0], this.#sheetSize[0], this.#thickness[0], this.#finish[0], this.#sheetMaterial[0], this.#flip[0], this.#hasGrain[0], methodContainer, this.#f_foldSideContainer);
                  this.#visualiser.setFlippedField(this.#flip[1]);
                  this.#visualiser.setSheetSizeField(this.#sheetSize[1]);
                  this.#visualiser.setHasGrainField(this.#hasGrain[1]);
                  this.#visualiser.setGrainDirectionField(this.#grainDirection[1]);
                  this.#visualiser.setFoldFields(this.#foldedTop[1], this.#foldedLeft[1], this.#foldedRight[1], this.#foldedBottom[1]);
                  this.#visualiser.setFoldDepth(this.#f_returnDepth[1]);//read live by the modal
                  this.#f_foldSideContainer.dataset.cdHeading = "Folded";//heading shown in the dark modal only
                  this.#visualiser.setIsFoldedField(this.#isFolded[1]);
                  this.#visualiser.width = this.getQWHD().width;
                  this.#visualiser.height = this.getQWHD().height;
                  this.#visualiser.setSizeArrays(this.#matrixSizes);
                  this.#visualiser.show();
            }, f_container_joins, true);

            let methodContainer = createDivStyle4("width:calc(50% - 20px);", f_container_joins);
            methodContainer.className = "pc-group";
            let useMethod1 = (this.currentJoinMethod == "Use Full Sheets + End Offcut");
            let methodText = createText("Join Method", null, methodContainer);
            this.#method1 = createCheckbox_Infield("Even Joins", !useMethod1, "min-width:250px", () => {this.updateJoinMethod(); this.UpdateFromFields();}, methodContainer, false);
            this.#method2 = createCheckbox_Infield("Use Full Sheets + End Offcut", useMethod1, "min-width:250px", () => {this.updateJoinMethod(); this.UpdateFromFields();}, methodContainer, false);

            checkboxesAddToSelectionGroup(true, this.#method1, this.#method2);

            let flipDiagram;
            this.#flip = createCheckbox_Infield("Flip", this.#flipSheet, "width:calc(50% - 20px);margin:10px;", () => {
                  this.#flipSheet = this.#flip[1].checked;
                  if(this.#flipSheet) {
                        flipDiagram.style.marginTop = "0px";
                        flipDiagram.style.height = "30px";
                        flipDiagram.style.width = "10px";
                  } else {
                        flipDiagram.style.marginTop = "10px";
                        flipDiagram.style.height = "10px";
                        flipDiagram.style.width = "30px";
                  }
                  this.UpdateFromFields();
            }, f_container_joins, true);
            flipDiagram = createDiv("background-color:yellow;width:30px;height:10px;margin-top:10px;", null, this.#flip[0]);
            flipDiagram.className = "sheetFlipDiagram";//the Join Helper's dark look draws it as a small swatch

            this.#hasGrain = createCheckbox_Infield("Has Grain", false, "width:calc(50% - 20px);margin:10px;", () => {
                  setFieldHidden(!this.#hasGrain[1].checked, this.#grainDirection[1], this.#grainDirection[0]);

                  this.UpdateFromFields();
            }, f_container_joins, true);

            this.#grainDirection = createDropdown_Infield("Grain Direction", 0, "width:calc(50% - 20px);", [createDropdownOption("With Long Side", "With Long Side"), createDropdownOption("With Short Side", "With Short Side")], () => { }, f_container_joins);
            setFieldDisabled(true, this.#grainDirection[1], this.#grainDirection[0]);
            setFieldHidden(true, this.#grainDirection[1], this.#grainDirection[0]);

            /*
            FinalOutputSizes*/
            const [f_finalOutputSizes, f_container_finalOutputSizes] = createDivStyle5(null, "Final Output Sizes", this.container);
            this.#f_finalOutputSizes = f_finalOutputSizes;
            f_finalOutputSizes.style.display = "none";
            this.#outputSizeTable = new Table(f_container_finalOutputSizes, "100%", 20, 250);
            this.#outputSizeTable.setHeading("Qty", "Width", "Height", "Cuts Each", "Machine Type", "Cuts Total", "Total Router Perimeter");
            this.#outputSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";

            /*
            Cutting*/
            let f_container_cutting = createDivStyle5(null, "Cutting", this.container)[1];
            this.#cuttingJoinNote = createLabel("Note: Some sizes bigger than sheet size. Increase sheet size or use helper to establish joins", "width:95%;font-weight:bold;display:none;color:red;padding-bottom:5px;", f_container_cutting);

            //Guillotine
            this.#guillotineProduction = new Production(f_container_cutting, null, function() { }, null);
            this.#guillotineProduction.showContainerDiv = true;
            this.#guillotineProduction.headerName = "Guillotine";
            this.#guillotineProduction.productionTime = Sheet.guillotinePerCutTime;
            this.#guillotineProduction.required = true;
            this.#guillotineProduction.showRequiredCkb = true;
            this.#guillotineProduction.requiredName = "Required";
            this.#guillotineProduction.SubscribeTo(this);

            //Router
            this.#router = new Router(f_container_cutting, null, null, null, {required: false});
            this.#router.showContainer = false;
            this.#router.required = false;
            this.#router.SubscribeTo(this);

            //Laser
            this.#laser = new Laser(f_container_cutting, null, null, null);
            this.#laser.showContainer = false;
            this.#laser.required = false;
            this.#laser.SubscribeTo(this);

            //Supplier
            this.#supplierCuts = new Supplier(f_container_cutting, null, () => { });
            this.#supplierCuts.required = false;
            this.#supplierCuts.SubscribeTo(this);

            //HandCutting
            this.#cutByHandProduction = new Production(f_container_cutting, null, function() { }, null);
            this.#cutByHandProduction.showContainerDiv = true;
            this.#cutByHandProduction.headerName = "Hand Cutting";
            this.#cutByHandProduction.productionTime = Sheet.handPerCutTime;
            this.#cutByHandProduction.required = true;
            this.#cutByHandProduction.showRequiredCkb = true;
            this.#cutByHandProduction.requiredName = "Required";
            this.#cutByHandProduction.SubscribeTo(this);

            this.#visualiser = new ModalSheetJoins("Join Helper", 100, () => {
                  this.UpdateFromFields();
            }, this);

            // this.container.appendChild(this.#visualiser.dragZoomSVG.container);
            //TODO: Borrow DragZoom

            this.UpdateFromFields();
      }

      /*overrides*/UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;

            this.UpdateFromInheritedData();
            this.UpdateGrainDirection();
            this.UpdateOutput();
            this.UpdateOutputTable();
            this.UpdateVisualizer();

            this.UpdateDataForSubscribers();
            this.PushToSubscribers();

            super.UpdateFromFields();
      }

      UpdateFromInheritedData = () => {
            this.#inheritedSizes = [];
            this.#inheritedSizeTable.deleteAllRows();
            this.#currentNests = [];
            this.#nestOversize = [];
            let nestStatus = [];

            this.SUBSCRIPTION_DATA.forEach((subscription/**{parent: p, data: [{...}]}*/) => {

                  subscription.data.forEach((dataEntry/**{overallSize: {width, height}, QWHD: QWHD}*/) => {
                        //SVG CUTFILE Method 3: whole sheets from the nesting engine (until it answers, the equal-area size below is used).
                        //Not for useOverallSVGSize sheets (e.g. the corflute pounce, an install template): they need the whole overall size.
                        const useOverallSize = (this.#useOverallSVGSize || this.isPounce) && dataEntry.overallSize;
                        if(dataEntry.nest && !useOverallSize) {
                              const nested = this.#nestedSizesFor(dataEntry.nest, subscription.parent);
                              nestStatus.push(nested.status);
                              if(nested.sizes) {
                                    nested.sizes.forEach(size => {
                                          const qwhd = new QWHD(size.qty, size.width, size.height, 0);
                                          //oversize shapes on a larger sheet: {name, width, height}
                                          if(size.sheet) qwhd.sheetOverride = size.sheet;
                                          this.#inheritedSizes.push(qwhd);
                                          this.#inheritedSizeTable.addRow(size.sheet ? size.qty + " (" + size.sheet.width + "x" + size.sheet.height + " sheet)" : size.qty, size.width, size.height, 0);
                                    });
                                    return;
                              }
                        }
                        if(useOverallSize) {
                              //install-template pounce: a border on every side, and the artwork's outer-most outlines cut out
                              const border = this.isPounce ? Sheet.pounceBorderMm : 0;
                              //a pounce is one install template, however many copies there are
                              const qty = this.isPounce ? 1 : dataEntry.copies ?? 1;
                              const qwhd = new QWHD(qty, dataEntry.overallSize.width + border * 2, dataEntry.overallSize.height + border * 2, 0);
                              if(this.isPounce) qwhd.pounce = {overallSize: dataEntry.overallSize, border, getOuterMostShapes: dataEntry.getOuterMostShapes || (() => null)};
                              this.#inheritedSizes.push(qwhd);
                              this.#inheritedSizeTable.addRow(qty, roundNumber(qwhd.width, 2), roundNumber(qwhd.height, 2), 0);
                              return;
                        }
                        else if(dataEntry.QWHD) {
                              this.#inheritedSizes.push(dataEntry.QWHD);
                              this.#inheritedSizeTable.addRow(dataEntry.QWHD.qty, dataEntry.QWHD.width, dataEntry.QWHD.height, dataEntry.QWHD.depth);
                        }
                  });
            });


            if(this.SUBSCRIPTION_DATA.length == 0) {
                  this.#inheritedSizes.push(new QWHD(this.qty, 0, 0, 0));
                  this.#inheritedSizeTable.addRow(this.qty, 0, 0, 0);
            }

            if(this.#f_nestStatus) {
                  setTextIfChanged(this.#f_nestStatusText, nestStatus.map(s => s.text).join(" | "));
                  this.#setNestBusy(nestStatus.some(s => s.busy));
                  setStyleIfChanged(this.#f_nestStatus, "color", nestStatus.some(s => s.isError) ? COLOUR.Red : COLOUR.DarkGrey);
                  setStyleIfChanged(this.#f_nestStatus, "display", nestStatus.length ? "block" : "none");
                  setStyleIfChanged(this.#f_nestLayoutBtn, "display", this.#currentNests.length ? "inline-block" : "none");
                  setStyleIfChanged(this.#f_nestCutBtn, "display", this.#nestOversize.length ? "inline-block" : "none");
                  setStyleIfChanged(this.#f_nestAutoPick[0], "display", nestStatus.length ? "block" : "none");
            }
            if(this.#f_viewPounceBtn) setStyleIfChanged(this.#f_viewPounceBtn, "display", this.#inheritedSizes.some(size => size.pounce) ? "inline-block" : "none");
      };

      /** the loading spinner beside the nesting status, while a nest is running */
      #setNestBusy(busy) {
            if(busy && !this.#nestLoader) {
                  this.#f_nestBusy.style.display = "inline-block";
                  this.#nestLoader = new Loader(this.#f_nestBusy);
            } else if(!busy && this.#nestLoader) {
                  this.#nestLoader.Delete();
                  this.#nestLoader = null;
                  this.#f_nestBusy.style.display = "none";
            }
      }

      get nestAutoPick() {return !!this.#f_nestAutoPick?.[1].checked;}

      /** the user chose a sheet (dropdown or filters): keep it, stop auto-picking */
      #sheetPickedByUser() {
            if(!this.nestAutoPick || this.#f_nestAutoPick[0].style.display === "none") return;
            setCheckboxChecked(false, this.#f_nestAutoPick[1]);
            Toast.notify("Auto-pick sheet is off for this card - your sheet choice is kept", 4000);
      }

      /** a card that covers the sheet's finish (Vinyl, Painting) takes this sheet's output, directly or further down */
      #finishIsCovered(options = {}) {
            const covering = [typeof Vinyl !== "undefined" ? Vinyl : null];
            if(!options.vinylOnly && typeof Painting !== "undefined") covering.push(Painting);
            const seen = new Set();
            const walk = (node, depth) => {
                  if(!node || depth > 3 || seen.has(node)) return false;
                  seen.add(node);
                  return (node.subscribers || []).some(sub => covering.some(type => type && sub instanceof type) || walk(sub, depth + 1));
            };
            return walk(this, 0);
      }

      /** vinyl on: the standard sheet becomes the cheapest stocked one (ACM 3mm -> Primer 2440x1220); see NestSheetPicker */
      #autoPickBaseSheet() {
            const current = this.#sheetMaterial[1].value;
            //a sheet chosen for what it is (e.g. magnetic ACM) must not become a cheaper Primer sheet
            if(this.isFullSheetMaterial) return;
            const pick = NestSheetPicker.baseSheet(current, {vinyl: this.#finishIsCovered({vinylOnly: true})});
            if(!pick || pick.entry.Name === current) return;
            //set without the dropdown's callback: this runs inside UpdateFromFields
            this.#sheetMaterial[6]();
            $(this.#sheetMaterial[1]).val(pick.entry.Name).change();
            this.#sheetMaterial[7]();
            this.UpdateGrainDirection();
            Toast.notify("Sheet set to " + NestSheetPicker.label(pick.entry) + " - " + pick.reason, 5000);
      }

      /**
       * A larger sheet of the same material for shapes too big for the chosen sheet: {name, label, width, height} | null.
       * Any finish when vinyl/paint covers it (or the sheet is Primer), otherwise the same colour.
       */
      pickLargerSheet(parts, settings = {}, options = {}) {
            const base = NestSheetPicker.entry(this.#sheetMaterial[1].value);
            if(!base) return null;
            //sizes ticked for the job in the cut window come first: the smallest that fits all of them
            const info = options.jobSheets?.length ? this.getNestSheetInfo() : null;
            if(info) {
                  const margin = Number(settings.margin) || 0;
                  const ticked = this.#jobSheetEntries(options.jobSheets, info).sheets
                        .find(s => parts.every(part => NestGeometry.fitsSheet(part, s.width - margin * 2, s.height - margin * 2, settings.rotation)));
                  if(ticked) return ticked;
            }
            //Auto-pick off: only a ticked size may be used
            if(options.tickedOnly) return null;
            const finishFree = this.#finishIsCovered() || NestSheetPicker.isPrimer(base);
            const entry = NestSheetPicker.largerSheetFor(parts, base, {finishFree, rotation: settings.rotation, margin: settings.margin});
            if(!entry) return null;
            return {
                  name: entry.Name,
                  label: NestSheetPicker.label(entry),
                  width: Math.max(entry.SheetWidth, entry.SheetHeight),
                  height: Math.min(entry.SheetWidth, entry.SheetHeight)
            };
      }

      /** sheets of this card's material (any finish when vinyl/paint covers it or it's Primer, else the same colour): {base, finishFree, pool} */
      #materialSheets() {
            const base = NestSheetPicker.entry(this.#sheetMaterial[1].value);
            if(!base) return null;
            const finishFree = this.#finishIsCovered() || NestSheetPicker.isPrimer(base);
            return {base, finishFree, pool: NestSheetPicker.candidates(base, {finishFree})};
      }

      /** the sheet sizes of this material, for ticking in the cut window: [{width, height, stocked}] (mm, landscape) */
      getJobSheetSizes() {
            const material = this.#materialSheets();
            if(!material) return [];
            const sizes = new Map();
            for(const entry of material.pool) {
                  const width = Math.max(entry.SheetWidth, entry.SheetHeight), height = Math.min(entry.SheetWidth, entry.SheetHeight);
                  const key = width + "x" + height;
                  const size = sizes.get(key) || {width, height, stocked: false};
                  size.stocked = size.stocked || !!entry.IsStocked;
                  sizes.set(key, size);
            }
            return [...sizes.values()].sort((a, b) => a.width * a.height - b.width * b.height);
      }

      /**
       * The sizes ticked for the job in the cut window, as this material's sheet parts (the best of each size), smallest first.
       * The card's own size is left out (it's the main nest). missing = ticked sizes this material doesn't come in.
       * @returns {{sheets: {name, label, width, height}[], missing: string[]}}
       */
      #jobSheetEntries(jobSheets, info) {
            const out = {sheets: [], missing: []};
            if(!jobSheets?.length) return out;
            const material = this.#materialSheets();
            const ownW = Math.max(info.width, info.height), ownH = Math.min(info.width, info.height);
            for(const [w, h] of jobSheets) {
                  const width = Math.max(w, h), height = Math.min(w, h);
                  if(Math.round(width) === Math.round(ownW) && Math.round(height) === Math.round(ownH)) continue;
                  const pool = (material?.pool || []).filter(p => Math.round(Math.max(p.SheetWidth, p.SheetHeight)) === Math.round(width) && Math.round(Math.min(p.SheetWidth, p.SheetHeight)) === Math.round(height));
                  if(!pool.length) {
                        out.missing.push(width + "x" + height);
                        continue;
                  }
                  pool.sort((a, b) => NestSheetPicker.compare(a, b, {preferFinish: material.finishFree ? null : material.base.Finish}));
                  out.sheets.push({name: pool[0].Name, label: NestSheetPicker.label(pool[0]), width, height});
            }
            out.sheets.sort((a, b) => a.width * a.height - b.width * b.height);
            return out;
      }

      /** a nesting job for this request: {promise} while running, then {result} or {error}; re-runs UpdateFromFields when done */
      #nestJob(request) {
            const key = NestEngineClient.requestKey(request);
            let job = this.#nestJobs.get(key);
            if(job) return job;
            job = {};
            job.promise = NestEngineClient.nest(request).then(result => {
                  result.request = {sheetW: request.sheets[0].w, sheetH: request.sheets[0].h, margin: request.sheets[0].margin};
                  this.#nestJobs.set(key, {result});
            }).catch(error => {
                  console.error("[TamperScript nesting]", error);
                  this.#nestJobs.set(key, {error: String(error?.message || error)});
                  Toast.error("Nesting failed: " + (error?.message || error), 5000);
            }).finally(() => {
                  this.UpdateFromFields();
            });
            if(this.#nestJobs.size > 16) this.#nestJobs.delete(this.#nestJobs.keys().next().value);
            this.#nestJobs.set(key, job);
            return job;
      }

      /** {width, height, hasGrain} of the chosen sheet material, or null (none chosen yet) */
      getNestSheetInfo() {
            let width = 0, height = 0;
            try {
                  [width, height] = this.getSheetSizeWH();
            } catch(error) {
                  return null;
            }
            if(!(width > 0 && height > 0)) return null;
            return {width, height, hasGrain: !!this.#hasGrain?.[1].checked};
      }

      /**
       * Sheet sizes for one nested SVG CUTFILE entry: {sizes: [{qty,width,height,sheet?}] | null, status: {text, isError}}.
       * Full sheets, then the last sheet as a strip (or full, per the card's setting). Shapes too big for the sheet go on a
       * larger sheet of the same material (size.sheet = {name, width, height}) when Auto-pick is on, or must be cut.
       * sizes is null while the engine is still working (or failed): the caller falls back to the entry's QWHD.
       */
      #nestedSizesFor(nest, source) {
            if(this.nestAutoPick) this.#autoPickBaseSheet();
            const info = this.getNestSheetInfo();
            if(!info) return {sizes: null, status: {text: "Nesting: choose a Sheet Material first.", isError: true}};
            let settings = {...nest.settings};
            //grain: parts may only be turned upside down
            if(info.hasGrain && settings.rotation !== "none") settings.rotation = "flip";
            const request = NestEngineClient.buildRequest(nest.parts, {...settings, sheetW: info.width, sheetH: info.height, copies: nest.copies});
            if(!request.parts.length) return {sizes: [], status: {text: "Nesting: nothing to nest (qty 0).", isError: false}};

            const job = this.#nestJob(request);
            if(job.error) return {sizes: null, status: {text: "Nesting failed (" + job.error + ") - using the equal-area size.", isError: true}};
            if(!job.result) return {sizes: null, status: {text: "Nesting... (sizes below are provisional)", isError: false, busy: true}};

            const result = job.result;
            const summary = ModalNest.summarise(result, settings.lastSheet);
            const sizes = summary.sizes.slice();
            const entry = {result, parts: nest.parts, settings, copies: nest.copies, source, extra: null};
            this.#currentNests.push(entry);
            let text = "Nested: " + summary.text;
            let isError = false;
            let busy = false;

            //shapes too big for this sheet: Method 2 (larger sheet) when auto-picking, Method 1 (cut into pieces) always offered
            const oversizeIds = NestEngineClient.oversizePartIds(result);
            const oversizeCount = (result.unplaced || []).filter(u => oversizeIds.has(u.partId)).reduce((n, u) => n + u.count, 0);
            const otherUnplaced = (result.unplaced || []).filter(u => !oversizeIds.has(u.partId)).reduce((n, u) => n + u.count, 0);
            if(oversizeIds.size) {
                  const oversizeParts = nest.parts.filter(p => oversizeIds.has(p.id));
                  const unplacedCount = parts => {
                        const ids = new Set(parts.map(p => p.id));
                        return (result.unplaced || []).filter(u => ids.has(u.partId)).reduce((n, u) => n + u.count, 0);
                  };
                  //each larger sheet and the shapes nested on it: [{sheet: {name, label, width, height}, parts}]
                  const groups = [];
                  const addToGroup = (sheet, part) => {
                        let group = groups.find(g => g.sheet.name === sheet.name);
                        if(!group) groups.push(group = {sheet, parts: []});
                        group.parts.push(part);
                  };
                  //1. sizes ticked for this job in the cut window (whether or not Auto-pick is on): each shape on the smallest that fits it
                  const job = this.#jobSheetEntries(nest.jobSheets, info);
                  const margin = Number(settings.margin) || 0;
                  let rest = [];
                  for(const part of oversizeParts) {
                        const sheet = job.sheets.find(s => NestGeometry.fitsSheet(part, s.width - margin * 2, s.height - margin * 2, settings.rotation));
                        if(sheet) addToGroup(sheet, part);
                        else rest.push(part);
                  }
                  if(job.missing.length) text += " - ticked sheet size(s) " + job.missing.join(", ") + " aren't available in this material";
                  //2. the rest: the larger sheet Auto-pick chooses
                  const larger = rest.length ? this.pickLargerSheet(rest, settings) : null;
                  if(larger && this.nestAutoPick) {
                        rest.forEach(part => addToGroup(larger, part));
                        rest = [];
                  }

                  const handledIds = new Set();
                  const extras = [];
                  for(const {sheet, parts} of groups) {
                        const count = unplacedCount(parts);
                        const request2 = NestEngineClient.buildRequest(parts, {...settings, sheetW: sheet.width, sheetH: sheet.height, copies: nest.copies});
                        const job2 = this.#nestJob(request2);
                        if(job2.result) {
                              const summary2 = ModalNest.summarise(job2.result, settings.lastSheet);
                              summary2.sizes.forEach(size => sizes.push({...size, sheet: {name: sheet.name, width: sheet.width, height: sheet.height}}));
                              extras.push({name: sheet.name, label: sheet.label, result: job2.result});
                              const stillUnplaced = (job2.result.unplaced || []).reduce((n, u) => n + u.count, 0);
                              text += " + " + count + " shape(s) too big for it on " + sheet.label + ": " + summary2.text;
                              if(stillUnplaced) {
                                    text += " - " + stillUnplaced + " still don't fit!";
                                    isError = true;
                              } else {
                                    parts.forEach(part => handledIds.add(part.id));
                              }
                        } else if(job2.error) {
                              text += " - " + count + " shape(s) too big; nesting them on " + sheet.label + " failed";
                              isError = true;
                        } else {
                              text += " + nesting " + count + " oversize shape(s) on " + sheet.label + "...";
                              parts.forEach(part => handledIds.add(part.id));
                              busy = true;
                        }
                  }
                  entry.extras = extras;
                  entry.extra = extras[0] || null;
                  if(rest.length) {
                        const count = unplacedCount(rest);
                        if(larger) text += " - " + count + " shape(s) too big for this sheet: cut them into pieces, or use " + larger.label + " (tick Auto-pick sheet, or tick its size in the cut window)";
                        else text += " - " + count + " shape(s) too big for any " + (NestSheetPicker.entry(this.#sheetMaterial[1].value)?.Material || "") + " sheet: cut them into pieces";
                        isError = true;
                  }
                  //cutting is always offered for shapes too big for the standard sheet
                  oversizeParts.forEach(part => this.#nestOversize.push({source, partId: part.id, handled: handledIds.has(part.id)}));
            }
            if(otherUnplaced) {
                  text += " - " + otherUnplaced + " shape(s) couldn't be placed!";
                  isError = true;
            }
            text += " (" + (result.engineLabel || "") + ")";
            return {sizes, status: {text, isError, busy}};
      }

      /** waits for nesting jobs still running (so Create doesn't use provisional sizes) */
      async waitForNesting() {
            const pending = Array.from(this.#nestJobs.values()).filter(job => job.promise && !job.result && !job.error).map(job => job.promise);
            if(pending.length) await Promise.all(pending);
      }

      /**
       * Install-template pounce drawing for the created part's notes (and View Pounce): each pounce panel outline with the
       * artwork's outer-most outlines as holes, the sheet joins as dashed reference lines and a label - in mm, wrapped like the
       * stored Join Helper drawings (#mainGcreatedByT with an mm->pt scale) so the part's SVG viewer opens it. null = no pounce.
       */
      pounceSvg() {
            const pounces = [];
            this.#inheritedSizes.forEach((size, index) => {if(size.pounce) pounces.push({size, matrix: this.#matrixSizes[index] || null});});
            if(!pounces.length) return null;
            const gap = 300;
            const f = (value) => roundNumber(value, 3);
            let y = 0, width = 0, body = "";
            for(const {size, matrix} of pounces) {
                  const W = size.width, H = size.height;
                  const {border} = size.pounce;
                  const outer = size.pounce.getOuterMostShapes() || {rings: [], count: 0, totalLengthMm: 0, bounds: null};
                  let d = "M0 0H" + f(W) + "V" + f(H) + "H0Z";
                  for(const ring of Sheet.#pounceCutOutRings(size)) {
                        d += "M" + f(ring[0]) + " " + f(ring[1]);
                        for(let i = 2; i < ring.length; i += 2) d += "L" + f(ring[i]) + " " + f(ring[i + 1]);
                        d += "Z";
                  }
                  body += '<g data-pounce="1" transform="translate(0 ' + f(y) + ')">';
                  //see-through (data-tsvg-translucent keeps the opacity in the viewer), so the join lines show: the viewer draws shapes over annotations
                  body += '<path d="' + d + '" fill="' + COLOUR.LightBlue + '" fill-rule="evenodd" stroke="#000" stroke-width="1" opacity="0.55" data-tsvg-translucent="1"/>';
                  //sheet joins (Join Helper matrix: rows of [width, height])
                  if(matrix?.length) {
                        let x = 0;
                        for(let c = 0; c < matrix[0].length - 1; c++) {
                              x += Number(matrix[0][c]?.[0]) || 0;
                              if(x > 0 && x < W) body += '<line x1="' + f(x) + '" y1="0" x2="' + f(x) + '" y2="' + f(H) + '" stroke="' + COLOUR.Red + '" stroke-width="4" data-tsvg-reference="1"/>';
                        }
                        let yy = 0;
                        for(let r = 0; r < matrix.length - 1; r++) {
                              yy += Number(matrix[r]?.[0]?.[1]) || 0;
                              if(yy > 0 && yy < H) body += '<line x1="0" y1="' + f(yy) + '" x2="' + f(W) + '" y2="' + f(yy) + '" stroke="' + COLOUR.Red + '" stroke-width="4" data-tsvg-reference="1"/>';
                        }
                  }
                  const label = "Pounce (install template) - " + Math.round(W) + " x " + Math.round(H) + "mm incl. " + border + "mm border - " + outer.count + " cut-outs (outside edges only), " + roundNumber(outer.totalLengthMm / 1000, 2) + "m";
                  body += '<g data-tsvg-measurement="1"><text x="0" y="-15" font-size="40" fill="#333">' + label + "</text></g>";
                  body += "</g>";
                  width = Math.max(width, W);
                  y += H + gap;
            }
            const height = Math.max(0, y - gap);
            const k = svg_mmToPixel(1);
            return '<svg xmlns="' + SVG_NAMESPACE_URI + '" width="' + f(width * k) + '" height="' + f((height + 60) * k) + '" viewBox="0 ' + f(-60 * k) + " " + f(width * k) + " " + f((height + 60) * k) + '">' +
                  '<g id="mainGcreatedByT" transform="matrix(' + k + " 0 0 " + k + ' 0 0)">' + body + "</g></svg>";
      }

      /**
       * A pounce's cut-outs in pounce coordinates (mm, 0,0 = the pounce's top left): the artwork's outer-most outlines,
       * centred inside the border. Cached on the size entry (rebuilt with the inherited sizes).
       * @param {QWHD} size an inherited size with .pounce
       * @returns {number[][]} rings [x0,y0,x1,y1,...]
       */
      static #pounceCutOutRings(size) {
            if(size.pounce.cutOutRings) return size.pounce.cutOutRings;
            const {overallSize, border} = size.pounce;
            const outer = size.pounce.getOuterMostShapes() || {rings: [], bounds: null};
            const b = outer.bounds;
            const dx = b ? border + (overallSize.width - (b.maxX - b.minX)) / 2 - b.minX : border;
            const dy = b ? border + (overallSize.height - (b.maxY - b.minY)) / 2 - b.minY : border;
            size.pounce.cutOutRings = outer.rings.map(ring => ring.map((value, i) => value + (i % 2 ? dy : dx)));
            return size.pounce.cutOutRings;
      }

      /** the pounce drawing in the SVG viewer, as the created part's SVG button will show it */
      openPounceView() {
            const svgText = this.pounceSvg();
            if(!svgText) return;
            let previewSvg = svgText;
            try {previewSvg = svg_prepareStoredSvgForViewer(svgText);} catch(error) {console.warn("[TamperScript] pounce preview prep failed", error);}
            const modal = new ModalSVG("Pounce (install template)", 1, () => { }, previewSvg, null, {convertShapesToPaths: true, splitCompoundPaths: true, defaultStrokeWidth: 2});
            modal.removeOnHide = true;
      }

      openNestLayout() {
            const nest = this.#currentNests[0];
            if(!nest) return;
            const modal = new ModalNest("Nest Layout - Sheet", {
                  parts: nest.parts,
                  copies: nest.copies,
                  sheetW: nest.result.request?.sheetW,
                  sheetH: nest.result.request?.sheetH,
                  lockSheet: true,
                  settings: nest.settings,
                  initialResult: nest.result,
                  initialExtra: nest.extra,
                  pickLargerSheet: this.nestAutoPick || nest.source?.nestJobSheets?.length ? (parts, settings) => this.pickLargerSheet(parts, settings, {jobSheets: nest.source?.nestJobSheets, tickedOnly: !this.nestAutoPick}) : null,
                  onCutPart: nest.source?.openCutModal ? (partId, sheet) => {
                        nest.source.openCutModal(partId, {...sheet, onApplied: () => modal.hide()});
                  } : null,
                  //quantities / settings changed here go back to the SVG CUTFILE card, like its own Nest... window
                  onApply: nest.source?.applyNestSettings ? (settings, result, copies, qtyOverrides) => {
                        const grain = !!this.getNestSheetInfo()?.hasGrain;
                        nest.source.applyNestSettings(settings, {copies, qtyOverrides, keepRotation: grain && settings.rotation === "flip"});
                  } : null
            });
            modal.removeOnHide = true;
      }

      /** Method 1 for shapes too big for the sheet: cut the first one into pieces (the button shows while any remain) */
      openNestCut() {
            const oversize = this.#nestOversize[0];
            const info = this.getNestSheetInfo();
            if(!oversize || !info || !oversize.source?.openCutModal) return;
            const nest = this.#currentNests.find(n => n.source === oversize.source);
            oversize.source.openCutModal(oversize.partId, {
                  sheetW: info.width,
                  sheetH: info.height,
                  margin: nest?.settings.margin,
                  rotation: nest?.settings.rotation
            });
      }

      UpdateGrainDirection() {
            let hasGrain = false;
            let grainDirection = "";

            var partFullName = this.#sheetMaterial[1].value;
            var part = getPredefinedParts(partFullName)[0];

            if(part) {
                  if(part.Color) {
                        if(part.Color.includes("{")) {
                              let colourString = JSON.parse(part.Color.substring(1, part.Color.length - 1));
                              if(colourString.grainDirection) {
                                    hasGrain = true;
                                    grainDirection = colourString.grainDirection;
                              }
                        }
                  }
            }

            if(hasGrain) {
                  setCheckboxChecked(true, this.#hasGrain[1]);
                  dropdownSetSelectedValue(this.#grainDirection[1], grainDirection);
            } else {
                  setCheckboxChecked(false, this.#hasGrain[1]);
            }
      }

      UpdateOutput = () => {
            this.#outputSizeTable.deleteAllRows();
            this.#outputSizeTableData = [];
            this.#dataForSubscribers = [];
            this.#matrixSizes = [];

            this.#totalNumberGuillotineCuts = 0;
            this.#totalNumberSupplierCuts = 0;
            this.#totalRouterPerimeter = 0;
            this.#totalRouterNumberOfShapes = 0;

            let [sheetSizeWidth, sheetSizeHeight] = this.getSheetSizeWH();
            let sheetMaterialDetails = this.getSheetMaterialDetails();

            let mustBeRouterCut = false;
            let _this = this;
            this.SUBSCRIPTION_DATA.forEach((subscription/**{parent: p, data: [{...}]}*/) => {

                  subscription.data.forEach((dataEntry/**{pathQty: {}}*/) => {

                        if(subscription.parent instanceof LED) {
                              mustBeRouterCut = true;
                              _this.preferredCuttingMachine = "router";
                        }
                  });
            });

            for(let i = 0; i < this.#inheritedSizes.length; i++) {

                  setFieldHidden(true, this.#cuttingJoinNote);
                  this.setAllCuttingTypeDisabled(false);

                  let currentMaterial = sheetMaterialDetails.material ?? "";

                  let subscriptionQty = this.#inheritedSizes[i].qty;
                  let rowWidth = this.#inheritedSizes[i].width;
                  let rowHeight = this.#inheritedSizes[i].height;
                  //nested shapes too big for the chosen sheet are on a larger sheet of the same material
                  const sheetOverride = this.#inheritedSizes[i].sheetOverride || null;
                  const rowSheetWidth = sheetOverride ? sheetOverride.width : sheetSizeWidth;
                  const rowSheetHeight = sheetOverride ? sheetOverride.height : sheetSizeHeight;

                  if(this.#isFolded[1].checked) {
                        if(this.#foldedTop[1].checked)
                              rowHeight += parseFloat(this.#f_returnDepth[1].value);//this.#inheritedSizes[i].depth;
                        if(this.#foldedLeft[1].checked)
                              rowWidth += parseFloat(this.#f_returnDepth[1].value);//this.#inheritedSizes[i].depth;
                        if(this.#foldedRight[1].checked)
                              rowWidth += parseFloat(this.#f_returnDepth[1].value); //this.#inheritedSizes[i].depth;
                        if(this.#foldedBottom[1].checked)
                              rowHeight += parseFloat(this.#f_returnDepth[1].value); //this.#inheritedSizes[i].depth;
                  }

                  let uniqueSizes = Sheet.cutResultsByMethod(this.currentJoinMethod, rowWidth, rowHeight, rowSheetWidth, rowSheetHeight, this.#flipSheet, true);

                  this.#matrixSizes.push(Sheet.getMatrixSizes(this.currentJoinMethod, rowWidth, rowHeight, rowSheetWidth, rowSheetHeight, this.#flipSheet));
                  this.#dataForSubscribers.push({
                        matrixSizes: this.#matrixSizes,
                        //how many there are of each
                        matrixQtys: this.#inheritedSizes.map(size => size.qty * this.qty),
                        sheetMaterial: sheetOverride ? sheetOverride.name : sheetMaterialDetails.sheetMaterial,
                        material: sheetMaterialDetails.material,
                        thickness: sheetMaterialDetails.thickness
                  });

                  for(let u = 0; u < uniqueSizes.length; u++) {
                        let w = uniqueSizes[u].width;
                        let h = uniqueSizes[u].height;
                        let q = uniqueSizes[u].qty;
                        let d = parseFloat(this.#f_returnDepth[1].value);//uniqueSizes[u].depth;
                        let qty = q * this.qty * subscriptionQty;
                        let paintedArea =
                              mmToM(w) * mmToM(h) * qty +
                              2 * mmToM(d) * mmToM(w) * qty +
                              2 * mmToM(d) * mmToM(h) * qty;

                        let numberCutsPerSheet = Sheet.getNumberOfGuillotineCuts(w, h, rowSheetWidth, rowSheetHeight);
                        let totalNumberCuts = numberCutsPerSheet * qty;

                        this.#totalPerimeter = roundNumber((w * 2 + h * 2) * qty, 2);
                        let options = this.createCuttingOptions(w, h, d, rowSheetWidth, rowSheetHeight, currentMaterial);

                        let cuttingTypeDropDown = createDropdown_Infield("Panel Cutting Type", 0, ";width:-webkit-fill-available;", options, () => {
                              this.UpdateOutputTable();
                              this.UpdateDataForSubscribers();
                              this.PushToSubscribers();
                        }, null);

                        this.#dataForSubscribers.push({QWHD: new QWHD(qty, w, h, d), paintedArea: paintedArea});

                        this.#outputSizeTable.addRow(sheetOverride ? qty + " (" + sheetOverride.width + "x" + sheetOverride.height + " sheet)" : qty, roundNumber(w, 2), roundNumber(h, 2), numberCutsPerSheet, cuttingTypeDropDown[0], totalNumberCuts, this.#totalPerimeter);
                        //[7]: the larger sheet's part name (null = this card's Sheet Material); [8]: the sheet it's cut from (Charge Full Sheet)
                        this.#outputSizeTableData.push([qty, roundNumber(w, 2), roundNumber(h, 2), numberCutsPerSheet, cuttingTypeDropDown[1], totalNumberCuts, this.#totalPerimeter, sheetOverride ? sheetOverride.name : null, {width: rowSheetWidth, height: rowSheetHeight}]);

                        //a pounce's cut-outs are lasered, so the pounce is too unless the menu says otherwise
                        const preferredMachine = this.preferredCuttingMachine ?? (this.isPounce ? "laser" : null);
                        if(preferredMachine == null) dropdownSetSelectedIndexToNextAvailable(cuttingTypeDropDown[1], yes);
                        if(preferredMachine == "router") dropdownSetSelectedValue(cuttingTypeDropDown[1], this.#cuttingOptions.Router.value);
                        if(preferredMachine == "laser") dropdownSetSelectedValue(cuttingTypeDropDown[1], this.#cuttingOptions.Laser.value);
                        if(preferredMachine == "guillotine") dropdownSetSelectedValue(cuttingTypeDropDown[1], this.#cuttingOptions.Guillotine.value);
                        //the rows are made again with every change, but what the user picked in one stays, if it can still be cut that way
                        const row = this.#outputSizeTableData.length - 1, chosen = this.#chosenCuttingTypes[row];
                        if([...cuttingTypeDropDown[1].options].some(({value, disabled}) => value === chosen && !disabled)) dropdownSetSelectedValue(cuttingTypeDropDown[1], chosen);
                        cuttingTypeDropDown[1].addEventListener("input", () => {this.#chosenCuttingTypes[row] = cuttingTypeDropDown[1].value;});
                  }
            }
            setStyleIfChanged(this.#f_finalOutputSizes, "display", this.#outputSizeTableData.length ? "flex" : "none");
            this.#updateChargeFullSheet();
      };

      /** hazard icon on Charge Full Sheet for sheets we normally charge in full, and what it charges when ticked */
      #updateChargeFullSheet() {
            if(!this.#f_chargeFullSheet) return;
            const flagged = this.isFullSheetMaterial;
            setStyleIfChanged(this.#f_chargeFullSheetHazard, "display", flagged ? "block" : "none");
            setStyleIfChanged(this.#f_chargeFullSheet[0], "outline", flagged ? "2px solid #FFC400" : "");
            let note = "";
            if(this.chargeFullSheet) {
                  const sheets = this.#fullSheetEntries();
                  note = sheets.length ? "Charging " + sheets.map(s => s.qty + " x " + roundNumber(s.width, 2) + "x" + roundNumber(s.height, 2)).join(", ") + " full sheet(s)" : "";
            } else if(flagged) {
                  note = "We typically charge the full sheet for this material";
            }
            setTextIfChanged(this.#f_chargeFullSheetNote, note);
            setStyleIfChanged(this.#f_chargeFullSheetNote, "display", note ? "block" : "none");
      }

      /** each cut piece as a whole sheet: [{qty, width, height, sheetName}] (sheetName null = this card's sheet), same sheets added up */
      #fullSheetEntries() {
            const bySheet = new Map();
            this.#outputSizeTableData.forEach(([qty, , , , , , , sheetName, sheet]) => {
                  if(!sheet || !(sheet.width > 0) || !(sheet.height > 0)) return;
                  const key = (sheetName || "") + "|" + sheet.width + "x" + sheet.height;
                  const entry = bySheet.get(key) || {qty: 0, width: sheet.width, height: sheet.height, sheetName: sheetName || null};
                  entry.qty += qty;
                  bySheet.set(key, entry);
            });
            return [...bySheet.values()];
      }

      UpdateOutputTable() {
            this.#totalNumberGuillotineCuts = 0;
            this.#totalNumberHandCuts = 0;
            this.#totalNumberSupplierCuts = 0;
            this.#totalRouterPerimeter = 0;
            this.#totalRouterNumberOfShapes = 0;
            this.#totalLaserPerimeter = 0;
            this.#totalLaserNumberOfShapes = 0;

            let numberOfPaths = 0;
            let numberOfArtworkPaths = 0;
            let penMarkingQty = 0;
            let penMarkingLength = 0;
            let pathLength = 0;
            let boundingPerimeter = 0;
            let pounceCutOuts = 0;

            let overallSVGSizes = [];

            this.SUBSCRIPTION_DATA.forEach((subscription/**{parent: p, data: [{...}]}*/) => {

                  subscription.data.forEach((dataEntry/**{pathLength:{},pathQty: {}}*/) => {

                        //install-template pounce: only the artwork's outer-most outlines are cut (see set pounce)
                        if(this.isPounce && subscription.parent instanceof SVGCutfile && dataEntry.overallSize) {
                              const outer = dataEntry.getOuterMostShapes?.();
                              if(outer) {
                                    pounceCutOuts += outer.count * this.qty;
                                    pathLength += outer.totalLengthMm * this.qty;
                                    return;
                              }
                        }

                        if(subscription.parent instanceof SVGCutfile) {
                              //every copy, except on a pounce, which is only ever one panel. A whole overall size goes by the copies
                              //alone, because the Nest window's quantities don't apply to it
                              const isOverall = (this.#useOverallSVGSize || this.isPounce) && dataEntry.overallSize;
                              const copies = this.isPounce ? 1 : dataEntry.copies ?? 1;
                              numberOfArtworkPaths += (Number(isOverall ? dataEntry.pathQty?.totalQty * copies : dataEntry.cutData?.numberOfCutPaths) || 0) * this.qty;
                              pathLength += (Number(isOverall ? dataEntry.pathLength * copies : dataEntry.cutData?.cutPathLength) || 0) * this.qty;
                        } else if(dataEntry.cutData?.numberOfCutPaths != null) {
                              numberOfPaths += Number(dataEntry.cutData.numberOfCutPaths) || 0;
                        } else if(dataEntry.pathQty) {
                              numberOfPaths += dataEntry.pathQty.totalQty;
                        }
                        if(subscription.parent instanceof LED) {
                              penMarkingQty += dataEntry.qty;
                              penMarkingLength += dataEntry.qty * 100;
                        }
                        if(subscription.parent instanceof SVGCutfile) {
                              boundingPerimeter += (dataEntry.overallSize?.width * 2 + dataEntry.overallSize?.height * 2) * dataEntry.QWHD.qty;
                              overallSVGSizes.push(dataEntry.overallSize);
                        }
                  });
            });

            for(let i = 0; i < this.#outputSizeTableData.length; i++) {
                  this.#outputSizeTable.getCell(i + 1, 6).style.backgroundColor = "white";
                  this.#outputSizeTable.getCell(i + 1, 7).style.backgroundColor = "white";
                  //alert(this.#outputSizeTableData[i][4].value);
                  switch(this.#outputSizeTableData[i][4].value) {
                        case "Router":
                              this.#totalRouterPerimeter += this.#outputSizeTableData[i][6];
                              this.#totalRouterNumberOfShapes += this.#outputSizeTableData[i][0];
                              this.#outputSizeTable.getCell(i + 1, 7).style.backgroundColor = COLOUR.LightBlue;
                              break;
                        case "Laser":
                              this.#totalLaserPerimeter += this.#outputSizeTableData[i][6];
                              this.#totalLaserNumberOfShapes += this.#outputSizeTableData[i][0];
                              this.#outputSizeTable.getCell(i + 1, 7).style.backgroundColor = COLOUR.LightBlue;
                              break;
                        case "Guillotine":
                              this.#totalNumberGuillotineCuts += this.#outputSizeTableData[i][5];
                              this.#outputSizeTable.getCell(i + 1, 6).style.backgroundColor = COLOUR.LightBlue;
                              break;
                        case "None":
                              break;
                        case "Cut By Hand":
                              this.#totalNumberHandCuts += this.#outputSizeTableData[i][5];
                              this.#outputSizeTable.getCell(i + 1, 6).style.backgroundColor = COLOUR.LightBlue;
                              break;
                        case "Cut By Supplier":
                              this.#totalNumberSupplierCuts += this.#outputSizeTableData[i][5];
                              this.#outputSizeTable.getCell(i + 1, 6).style.backgroundColor = COLOUR.LightBlue;
                              break;
                        default:
                              break;
                  }
            }

            this.#guillotineProduction.calculateQty(this.#totalNumberGuillotineCuts);
            Sheet.#showWhenUsed(this.#guillotineProduction, this.#totalNumberGuillotineCuts > 0);

            Sheet.#showWhenUsed(this.#router, this.#totalRouterPerimeter + this.#totalRouterNumberOfShapes > 0);

            Sheet.#showWhenUsed(this.#laser, this.#totalLaserPerimeter + this.#totalLaserNumberOfShapes > 0);

            ///FOLDED
            let lengthOfGroovesToCut = 0;
            let numberOfGroovePaths = 0;
            if(this.#isFolded[1].checked && parseFloat(this.#f_returnDepth[1].value) > 0) {
                  let foldPerimeter = 0;
                  let numberShapes = 0;
                  let foldedTop = this.#foldedTop[1].checked;
                  let foldedLeft = this.#foldedLeft[1].checked;
                  let foldedRight = this.#foldedRight[1].checked;
                  let foldedBottom = this.#foldedBottom[1].checked;

                  for(let i = 0; i < this.#matrixSizes.length; i++) {//per subscription
                        //no size yet, or its card has just been deleted
                        if(!this.#matrixSizes[i][0]) continue;
                        let numberRows = this.#matrixSizes[i].length;
                        let numberColumns = this.#matrixSizes[i][0].length;
                        const copies = this.#inheritedSizes[i].qty * this.qty;
                        numberShapes += ((foldedTop ? numberColumns : 0) + (foldedLeft ? numberRows : 0) + (foldedRight ? numberRows : 0) + (foldedBottom ? numberColumns : 0)) * copies;
                        /*per row*/for(let j = 0; j < this.#matrixSizes[i].length; j++) {
                              /*per item in row*/for(let k = 0; k < this.#matrixSizes[i][j].length; k++) {
                                    /*first row*/if(j == 0) {
                                          foldPerimeter += foldedTop ? this.#matrixSizes[i][j][k][0/*width*/] * copies : 0;
                                          foldPerimeter += foldedBottom ? this.#matrixSizes[i][j][k][0/*width*/] * copies : 0;
                                    }
                                    /*first column*/if(k == 0) {
                                          foldPerimeter += foldedLeft ? this.#matrixSizes[i][j][k][1/*height*/] * copies : 0;
                                          foldPerimeter += foldedRight ? this.#matrixSizes[i][j][k][1/*height*/] * copies : 0;
                                    }
                              }
                        }
                  }

                  lengthOfGroovesToCut = foldPerimeter;
                  numberOfGroovePaths = numberOfPaths == 0 ? numberShapes : numberOfPaths;
            }

            let sheetMaterialDetails = this.getSheetMaterialDetails();
            let totalCncShapes = this.#totalRouterNumberOfShapes + this.#totalLaserNumberOfShapes;
            //the artwork's shapes and their holes, or a pounce's cut-outs, plus each panel's outside edge if that's cut
            const numberOfCutPaths = numberOfArtworkPaths + pounceCutOuts + (this.#sheetPerimeterIsCut ? numberOfPaths || totalCncShapes : 0);
            let totalCncPerimeter = this.#sheetPerimeterIsCut ? this.#totalRouterPerimeter + this.#totalLaserPerimeter : 0;
            let cutPathLengthForCnc = totalCncPerimeter + pathLength;

            let cutDataEntry = {
                  sheetMaterial: sheetMaterialDetails.sheetMaterial,
                  material: sheetMaterialDetails.material,
                  thickness: sheetMaterialDetails.thickness,
                  cutData: {
                        cutPathLength: cutPathLengthForCnc,
                        numberOfCutPaths: numberOfCutPaths,
                        numberOfSheets: totalCncShapes,
                        lengthOfGroovesToCut: lengthOfGroovesToCut,
                        numberOfGroovePaths: numberOfGroovePaths,
                        numberOfPenStrokes: penMarkingQty,
                        penStrokeLength: penMarkingQty > 0 ? penMarkingLength / penMarkingQty : 100
                  }
            };

            let cutDataIndex = this.#dataForSubscribers.findIndex(entry => entry.cutData);
            if(cutDataIndex >= 0) {
                  this.#dataForSubscribers[cutDataIndex] = cutDataEntry;
            } else {
                  this.#dataForSubscribers.push(cutDataEntry);
            }


            Sheet.#showWhenUsed(this.#supplierCuts, this.#totalNumberSupplierCuts > 0);

            this.#cutByHandProduction.calculateQty(this.#totalNumberHandCuts);
            Sheet.#showWhenUsed(this.#cutByHandProduction, this.#totalNumberHandCuts > 0);

      }

      /** a way of cutting is only on, and open, when this sheet has some for it */
      static #showWhenUsed(section, isUsed) {
            section.calculateRequired(isUsed);
            if(section.required) section.Maximize();
            else section.Minimize();
      }

      UpdateVisualizer() {
            if(this.#visualiser) {
                  //install-template pounce: the Join Helper draws the letters/logos cut out of the panels, as the part's drawing does
                  this.#visualiser.setCutOuts(this.#inheritedSizes.map(size => size.pounce ? Sheet.#pounceCutOutRings(size) : null));
                  this.#visualiser.setSizeArrays(this.#matrixSizes);
                  this.#visualiser.UpdateFromFields();
            }
      }

      UpdateDataForSubscribers() {
            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
      }

      /*overrides*/ async Create(productNo, partIndex) {
            await this.waitForNesting();
            partIndex = await super.Create(productNo, partIndex);
            var name = this.#material[1].value + " - (sqm) - " + this.#finish[1].value + " " + this.#sheetSize[1].value.replaceAll("mm", "").replaceAll(" ", "") + "x" + this.#thickness[1].value;
            //var partFullName = getPredefinedParts_Name_FromLimitedName(name);
            var partFullName = this.#sheetMaterial[1].value;

            //rows on this card's sheet, then rows on larger sheets (nested shapes too big for it), one material line each
            const rowsBySheet = new Map([[null, []]]);
            this.#outputSizeTableData.forEach(([qty, width, height, , , , , sheetName]) => {
                  const key = sheetName || null;
                  if(!rowsBySheet.has(key)) rowsBySheet.set(key, []);
                  rowsBySheet.get(key).push({qty, width, height});
            });
            //Charge Full Sheet: each cut piece is charged as the whole sheet it's cut from (the cut sizes go in the part text)
            const fullSheets = this.chargeFullSheet ? this.#fullSheetEntries() : null;
            for(const [sheetName, cutEntries] of rowsBySheet) {
                  let sizeEntries = cutEntries;
                  let partInnerText = "";
                  if(fullSheets) {
                        sizeEntries = fullSheets.filter(s => s.sheetName === sheetName).map(({qty, width, height}) => ({qty, width, height}));
                        partInnerText = "Charged as full sheets. Cut sizes:\n" + cutEntries.filter(e => e.qty > 0).map(e => "x" + e.qty + " @ " + roundNumber(e.width, 2) + "mmW x " + roundNumber(e.height, 2) + "mmH").join("\n");
                  }
                  //nested (SVG CUTFILE Method 3): the part notes get the nested layout instead of the joins drawing
                  let svgString = this.#visualiser.unscaledSVGString;
                  const pounceSvg = sheetName === null ? this.pounceSvg() : null;
                  if(pounceSvg) {
                        svgString = pounceSvg;
                  } else if(sheetName === null) {
                        if(this.#currentNests.length === 1) svgString = ModalNest.layoutSvg(this.#currentNests[0].result, this.#currentNests[0].parts, {forViewer: true, storedPart: true});
                  } else {
                        //a nest can put its oversize shapes on several larger sheets (sizes ticked in the cut window)
                        const extras = this.#currentNests.flatMap(n => (n.extras || (n.extra ? [n.extra] : [])).filter(e => e.name === sheetName).map(extra => ({extra, parts: n.parts})));
                        if(extras.length === 1) svgString = ModalNest.layoutSvg(extras[0].extra.result, extras[0].parts, {forViewer: true, storedPart: true});
                  }
                  partIndex = await this.createDimensionParts(productNo, partIndex, sheetName || partFullName, sizeEntries, {svgString: svgString, partInnerText: partInnerText});
            }

            partIndex = await this.#guillotineProduction.Create(productNo, partIndex);
            partIndex = await this.#router.Create(productNo, partIndex);
            partIndex = await this.#laser.Create(productNo, partIndex);
            partIndex = await this.#supplierCuts.Create(productNo, partIndex);
            partIndex = await this.#cutByHandProduction.Create(productNo, partIndex);

            return partIndex;
      }

      /*overrides*/Description() {
            super.Description();

            return "";//this.#thickness[1].value + "mm " + this.#finish[1].value + " finish " + this.#material[1].value + " panel";
      }
}
