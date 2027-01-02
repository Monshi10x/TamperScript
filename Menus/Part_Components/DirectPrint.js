/**
 * Quick shelf (row) nester for the flatbed: panels are laid in rows across the printer width,
 * each row is as long (in the feed direction) as its longest panel, and rows are grouped into
 * loads that fit on the bed / extension tables. Panels sharing a row share its print time.
 *
 * Axes: "across" = along the carriage (limited by max print width),
 *       "feed"   = along the belt / bed (limited by max board length).
 */
class DirectPrintNester {
      /** Above this many panels the nest is skipped (too slow for an on-change recalculation) */
      static MAX_PIECES = 5000;

      /**
       * @param {Array<{qty:number, width:number, height:number}>} sizes panel sizes in mm
       * @param {object} options
       * @param {number} options.maxWidth max printable width (mm)
       * @param {number} options.maxLength max board/load length on the bed (mm)
       * @param {number} [options.gap] gap between panels in a row (mm)
       * @param {number} [options.rowGap] gap between rows (mm)
       * @param {boolean} [options.allowRotation]
       * @returns {{rows:Array, loads:Array, unprintable:Array, totalFeed:number, tooMany:boolean}}
       */
      static nest(sizes, options = {}) {
            let maxWidth = options.maxWidth;
            let maxLength = options.maxLength;
            let gap = options.gap ?? 0;
            let rowGap = options.rowGap ?? 0;
            let allowRotation = options.allowRotation ?? true;

            let result = {rows: [], loads: [], unprintable: [], totalFeed: 0, tooMany: false};
            if(!(maxWidth > 0) || !(maxLength > 0)) return result;

            let printable = [];
            let pieceCount = 0;
            sizes.forEach((size, sizeIndex) => {
                  let qty = Math.round(size.qty);
                  if(!(qty > 0 && size.width > 0 && size.height > 0)) return;

                  let fits = DirectPrintNester.#orientations(size.width, size.height, maxWidth, maxLength, allowRotation);
                  if(fits.length === 0) {
                        result.unprintable.push({sizeIndex, qty, width: size.width, height: size.height});
                        return;
                  }
                  printable.push({sizeIndex, qty, width: size.width, height: size.height, fits});
                  pieceCount += qty;
            });

            if(pieceCount > DirectPrintNester.MAX_PIECES) {
                  result.tooMany = true;
                  return result;
            }
            if(pieceCount === 0) return result;

            //Try a few orientation strategies and keep the one with the least feed (= least print time)
            let strategies = allowRotation ? ["longAcross", "shortAcross"] : ["asDrawn"];
            let best = null;
            for(let strategy of strategies) {
                  let pieces = DirectPrintNester.#expand(printable, strategy);
                  let rows = DirectPrintNester.#packRows(pieces, maxWidth, gap);
                  let totalFeed = rows.reduce((total, row) => total + row.feed, 0) + Math.max(0, rows.length - 1) * rowGap;
                  if(best === null || totalFeed < best.totalFeed - 0.001 || (Math.abs(totalFeed - best.totalFeed) <= 0.001 && rows.length < best.rows.length)) {
                        best = {rows, totalFeed};
                  }
            }

            result.rows = best.rows;
            result.totalFeed = best.totalFeed;
            result.loads = DirectPrintNester.#groupLoads(best.rows, maxLength, rowGap);
            return result;
      }

      /** Orientations of a panel that fit the printer: [{across, feed, rotated}] */
      static #orientations(width, height, maxWidth, maxLength, allowRotation) {
            let candidates = [{across: width, feed: height, rotated: false}];
            if(allowRotation && width !== height) candidates.push({across: height, feed: width, rotated: true});
            return candidates.filter((c) => c.across <= maxWidth && c.feed <= maxLength);
      }

      static #expand(printable, strategy) {
            let pieces = [];
            printable.forEach((item) => {
                  let orientation = item.fits[0];
                  if(strategy === "longAcross") {
                        orientation = item.fits.reduce((a, b) => (b.across > a.across ? b : a));
                  } else if(strategy === "shortAcross") {
                        orientation = item.fits.reduce((a, b) => (b.across < a.across ? b : a));
                  } else {
                        orientation = item.fits.find((f) => !f.rotated) ?? item.fits[0];
                  }
                  for(let i = 0; i < item.qty; i++) {
                        pieces.push({sizeIndex: item.sizeIndex, across: orientation.across, feed: orientation.feed, rotated: orientation.rotated});
                  }
            });
            //First-fit decreasing by feed length: a row's length is set by its first (longest) panel
            pieces.sort((a, b) => (b.feed - a.feed) || (b.across - a.across));
            return pieces;
      }

      static #packRows(pieces, maxWidth, gap) {
            let rows = [];
            let openRows = [];
            let minAcrossRemaining = Infinity;
            for(let i = pieces.length - 1; i >= 0; i--) minAcrossRemaining = Math.min(minAcrossRemaining, pieces[i].across);

            for(let i = 0; i < pieces.length; i++) {
                  let piece = pieces[i];
                  let placed = false;
                  for(let r = 0; r < openRows.length; r++) {
                        let row = openRows[r];
                        let x = row.usedAcross + gap;
                        if(x + piece.across <= maxWidth) {
                              row.pieces.push({...piece, x});
                              row.usedAcross = x + piece.across;
                              placed = true;
                              //close rows that can no longer take even the narrowest panel (keeps the search short)
                              if(row.usedAcross + gap + minAcrossRemaining > maxWidth) openRows.splice(r, 1);
                              break;
                        }
                  }
                  if(!placed) {
                        let row = {feed: piece.feed, usedAcross: piece.across, pieces: [{...piece, x: 0}]};
                        rows.push(row);
                        if(row.usedAcross + gap + minAcrossRemaining <= maxWidth) openRows.push(row);
                  }
            }
            return rows;
      }

      static #groupLoads(rows, maxLength, rowGap) {
            let loads = [];
            let current = null;
            rows.forEach((row, rowIndex) => {
                  let needed = current ? current.feed + rowGap + row.feed : row.feed;
                  if(current === null || needed > maxLength) {
                        current = {feed: row.feed, rowIndexes: [rowIndex], panels: row.pieces.length};
                        loads.push(current);
                  } else {
                        current.feed = needed;
                        current.rowIndexes.push(rowIndex);
                        current.panels += row.pieces.length;
                  }
                  row.loadIndex = loads.length - 1;
            });
            return loads;
      }
}

/**
 * DIRECT PRINT: direct-to-substrate printing on the HP Latex R530 flatbed.
 * Subscribes to panel sizes (Sheet / Size), nests them across the print width,
 * and works out print time (from print mode, white ink mode and colour profile), setup/handling
 * and supervision labour, and ink litres.
 */
class DirectPrint extends Material {
      //see SubscriptionManager
      static GIVES = ["QWHD"];
      static NEEDS = ["QWHD"];
      static DISPLAY_NAME = "DIRECT PRINT";
      /*override*/get Type() {return "DIRECT PRINT";}

      /*
      Printer: HP Latex R530 (HP datasheet c09144309, Mar 2025)
        - Rigid board size 148 x 210 mm to 1615 x 1524 mm, up to 1615 x 6000 mm with two sets of optional extension tables
        - Max media width 1626 mm (rolls), max thickness 50 mm */
      static PRINTER_NAME = "HP Latex R530";
      static DEFAULT_MAX_WIDTH = 1615;
      /** our setup: the longest board the intake and output tables take is 2.8 m */
      static MAX_BOARD_LENGTH = 2800;
      static BED_OPTIONS = [
            {label: "No extension tables (1524 mm)", length: 1524},
            {label: "Intake + output tables (2800 mm)", length: DirectPrint.MAX_BOARD_LENGTH}
      ];
      static DEFAULT_BED_INDEX = 1;

      /** Colour print modes, speeds from HP's datasheet (rigid, m2/hr) */
      static PRINT_MODES = [
            {name: "Draft (4-pass)", passes: 4, speed: 31},
            {name: "Fast (6-pass)", passes: 6, speed: 24},
            {name: "Standard (12-pass)", passes: 12, speed: 15.5},
            {name: "Quality (16-pass)", passes: 16, speed: 11.5}
      ];
      static DEFAULT_PRINT_MODE_INDEX = 2;

      /**
       * White ink modes, speeds from HP's datasheet. When white is used the white mode's speed governs.
       * whiteMlPerSqm / colourLayers are ESTIMATES - calibrate against the printer's job accounting.
       * floods: true = white covers the whole panel area, false = white follows the image coverage.
       */
      static WHITE_MODES = [
            {name: "No white", speed: null, whiteMlPerSqm: 0, floods: false, colourLayers: 1, wording: ""},
            {name: "White Spot (100%)", speed: 9.2, whiteMlPerSqm: 10, floods: false, colourLayers: 1, wording: " with spot white ink"},
            {name: "White Overflood (100%)", speed: 6.2, whiteMlPerSqm: 10, floods: true, colourLayers: 1, wording: " with a white ink backing layer"},
            {name: "White Underflood (100%)", speed: 4.2, whiteMlPerSqm: 10, floods: true, colourLayers: 1, wording: " over a white ink base layer"},
            {name: "White Underflood (160%)", speed: 3.1, whiteMlPerSqm: 16, floods: true, colourLayers: 1, wording: " over a high-opacity white ink base layer"},
            {name: "3 Layers (colour/white/colour)", speed: 2.1, whiteMlPerSqm: 10, floods: true, colourLayers: 2, wording: " as a 3-layer day/night print (colour/white/colour)"},
            {name: "5 Layers (colour/white/black/white/colour)", speed: 1.3, whiteMlPerSqm: 20, floods: true, colourLayers: 3, wording: " as a 5-layer double-sided print"}
      ];

      /**
       * Colour profiles (vividness). Higher ink density = more ink and slower curing.
       * colourMlPerSqm (at 100% coverage) and speedFactor are ESTIMATES - calibrate on the printer.
       */
      static PROFILES = [
            {name: "Standard (100% ink density)", colourMlPerSqm: 9, speedFactor: 1},
            {name: "Vivid (125% ink density)", colourMlPerSqm: 11.5, speedFactor: 0.85},
            {name: "Max Saturation / Backlit (150%)", colourMlPerSqm: 13.5, speedFactor: 0.7}
      ];

      /** Ink part (id 2478): same Litres pricing template (103) as fuel ([Part Rate] x [Total Quantity] x [Litres]) */
      static INK_PART_NAME = "Ink - HP530";
      static INK_PART_DESCRIPTION = "INK [Automatic] HP Latex";

      static #PREVIEW_COLOURS = ["#4f8cff", "#ff9f1c", "#2ec4b6", "#e71d36", "#9b5de5", "#00bb63", "#f15bb5", "#8d6e63"];
      static #PREVIEW_MAX_LOADS = 6;

      get backgroundColor() {return COLOUR.Purple;}
      get textColor() {return COLOUR.White;}

      #dataForSubscribers = [];
      #panels = [];
      #nest = null;
      #printTime = 0;
      #inkLitres = 0;
      #printedArea = 0;

      /*
      Fields*/
      #f_inheritedSizeTable;
      #f_maxWidth;
      #f_bedOption;
      #f_maxLength;
      #f_panelGap;
      #f_rowGap;
      #f_allowRotation;
      #f_printMode;
      #f_whiteMode;
      #f_profile;
      #f_overrideSpeed;
      #f_speed;
      #f_timeBasis;
      #f_loadOverhead;
      #f_nestSummary;
      #f_rowTable;
      #f_preview;
      #f_printTime;
      #f_jobSetup;
      #f_loadSetup;
      #f_panelHandling;
      #f_setupTotal;
      #f_supervisionPercent;
      #f_supervisionTotal;
      #f_coverage;
      #f_inkWaste;
      #f_printedArea;
      #f_colourLitres;
      #f_whiteLitres;
      #f_inkLitres;
      #f_addInk;
      #f_setupProduction;
      #f_supervisionProduction;

      get maxWidth() {return zeroIfNaNNullBlank(this.#f_maxWidth[1].value);}
      get maxLength() {return Math.min(zeroIfNaNNullBlank(this.#f_maxLength[1].value), DirectPrint.MAX_BOARD_LENGTH);}
      get printMode() {return DirectPrint.PRINT_MODES[this.#f_printMode[1].selectedIndex] ?? DirectPrint.PRINT_MODES[DirectPrint.DEFAULT_PRINT_MODE_INDEX];}
      get whiteMode() {return DirectPrint.WHITE_MODES[this.#f_whiteMode[1].selectedIndex] ?? DirectPrint.WHITE_MODES[0];}
      get profile() {return DirectPrint.PROFILES[this.#f_profile[1].selectedIndex] ?? DirectPrint.PROFILES[0];}
      get printSpeed() {return zeroIfNaNNullBlank(this.#f_speed[1].value);}
      get printTime() {return this.#printTime;}
      get inkLitres() {return this.#inkLitres;}
      get addInk() {return this.#f_addInk[1].checked;}

      set printMode(name) {DirectPrint.#selectByText(this.#f_printMode[1], name);}
      set whiteMode(name) {DirectPrint.#selectByText(this.#f_whiteMode[1], name);}
      set profile(name) {DirectPrint.#selectByText(this.#f_profile[1], name);}

      /** Printer size settings are remembered between quotes (Tampermonkey storage) */
      static #readSetting(key, fallback) {
            try {
                  if(typeof GM_getValue !== "function") return fallback;
                  const value = GM_getValue(key, fallback);
                  return value === undefined || value === null || value === "" ? fallback : value;
            } catch(error) {
                  return fallback;
            }
      }

      static #saveSetting(key, value) {
            try {
                  if(typeof GM_setValue === "function") GM_setValue(key, value);
            } catch(error) {
                  console.warn("[TamperScript] DirectPrint: couldn't save setting " + key, error);
            }
      }

      static #selectByText(select, text) {
            for(let i = 0; i < select.options.length; i++) {
                  if(select.options[i].text === text) {
                        select.selectedIndex = i;
                        $(select).change();
                        return;
                  }
            }
            console.warn("[TamperScript] DirectPrint: option not found: " + text);
      }

      constructor(parentObject, lhsMenuWindow, options = {UPDATES_PAUSED: false}) {
            super(parentObject, lhsMenuWindow, options);
            let update = () => {this.UpdateFromFields();};

            /*
            Inherited sizes*/
            let f_container_inherited = createDivStyle5(null, "Inherited Panel Sizes", this.container)[1];
            this.#f_inheritedSizeTable = new Table(f_container_inherited, "100%", 20, 250);
            this.#f_inheritedSizeTable.setHeading("Qty", "Width", "Height", "Fits Printer");
            this.#f_inheritedSizeTable.addRow("-", "-", "-", "-");
            this.#f_inheritedSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";

            /*
            Printer*/
            let f_container_printer = createDivStyle5(null, "Printer - " + DirectPrint.PRINTER_NAME, this.container)[1];
            //settings saved before the 2.8 m limit could point at a removed option (3048 / 6000 mm tables)
            let savedBedIndex = Number(DirectPrint.#readSetting("directPrint_bedIndex", DirectPrint.DEFAULT_BED_INDEX));
            if(!(savedBedIndex >= 0 && savedBedIndex < DirectPrint.BED_OPTIONS.length)) savedBedIndex = DirectPrint.DEFAULT_BED_INDEX;
            let savedMaxLength = Math.min(zeroIfNaNNullBlank(DirectPrint.#readSetting("directPrint_maxLength", DirectPrint.BED_OPTIONS[savedBedIndex].length)), DirectPrint.MAX_BOARD_LENGTH) || DirectPrint.BED_OPTIONS[savedBedIndex].length;
            this.#f_maxWidth = createInput_Infield("Max Print Width", DirectPrint.#readSetting("directPrint_maxWidth", DirectPrint.DEFAULT_MAX_WIDTH), "width:30%;", () => {
                  DirectPrint.#saveSetting("directPrint_maxWidth", this.maxWidth);
                  this.UpdateFromFields();
            }, f_container_printer, false, 1, {postfix: "mm"});
            this.#f_bedOption = createDropdown_Infield("Bed / Extension Tables", savedBedIndex, "width:30%;",
                  DirectPrint.BED_OPTIONS.map((option) => createDropdownOption(option.label, option.length)), () => {
                        DirectPrint.#saveSetting("directPrint_bedIndex", this.#f_bedOption[1].selectedIndex);
                        this.#f_maxLength[1].value = this.#f_bedOption[1].value;
                        DirectPrint.#saveSetting("directPrint_maxLength", this.maxLength);
                        this.UpdateFromFields();
                  }, f_container_printer);
            this.#f_maxLength = createInput_Infield("Max Board Length (max " + DirectPrint.MAX_BOARD_LENGTH + ")", savedMaxLength, "width:30%;", () => {
                  //never longer than the intake/output tables take
                  if(zeroIfNaNNullBlank(this.#f_maxLength[1].value) > DirectPrint.MAX_BOARD_LENGTH) this.#f_maxLength[1].value = DirectPrint.MAX_BOARD_LENGTH;
                  DirectPrint.#saveSetting("directPrint_maxLength", this.maxLength);
                  this.UpdateFromFields();
            }, f_container_printer, false, 1, {postfix: "mm"});

            /*
            Print mode*/
            let f_container_mode = createDivStyle5(null, "Print Mode", this.container)[1];
            this.#f_printMode = createDropdown_Infield("Print Mode (passes)", DirectPrint.DEFAULT_PRINT_MODE_INDEX, "width:30%;",
                  DirectPrint.PRINT_MODES.map((mode) => createDropdownOption(mode.name, mode.name)), () => {this.#onModeChange();}, f_container_mode);
            this.#f_whiteMode = createDropdown_Infield("White Ink", 0, "width:30%;",
                  DirectPrint.WHITE_MODES.map((mode) => createDropdownOption(mode.name, mode.name)), () => {this.#onModeChange();}, f_container_mode);
            this.#f_profile = createDropdown_Infield("Colour Profile", 0, "width:30%;",
                  DirectPrint.PROFILES.map((profile) => createDropdownOption(profile.name, profile.name)), () => {this.#onModeChange();}, f_container_mode);
            this.#f_overrideSpeed = createCheckbox_Infield("Override Speed", false, "width:30%;", () => {this.#onModeChange();}, f_container_mode);
            this.#f_speed = createInput_Infield("Print Speed", this.#modeSpeed(), "width:30%;", update, f_container_mode, false, 0.1, {postfix: "m2/hr"});
            this.#f_timeBasis = createDropdown_Infield("Time Basis", 0, "width:30%;", [
                  createDropdownOption("Full print width per row (conservative)", "full"),
                  createDropdownOption("Used row width only", "used")], update, f_container_mode);
            this.#f_loadOverhead = createInput_Infield("Printer Overhead per Load", 2, "width:30%;", update, f_container_mode, false, 0.5, {postfix: "mins"});
            setFieldDisabled(true, this.#f_speed[1], this.#f_speed[0]);

            /*
            Nesting*/
            let f_container_nesting = createDivStyle5(null, "Nesting", this.container)[1];
            this.#f_panelGap = createInput_Infield("Gap Between Panels", 20, "width:30%;", update, f_container_nesting, false, 5, {postfix: "mm"});
            this.#f_rowGap = createInput_Infield("Gap Between Rows", 50, "width:30%;", update, f_container_nesting, false, 5, {postfix: "mm"});
            this.#f_allowRotation = createCheckbox_Infield("Allow Rotation", true, "width:30%;", update, f_container_nesting);
            this.#f_nestSummary = createText("-", "width:calc(100% - 20px);height:auto;margin:10px;white-space:pre-wrap;", f_container_nesting);
            this.#f_preview = document.createElement("div");
            this.#f_preview.className = "pc-preview";
            this.#f_preview.style = "float:left;width:calc(100% - 20px);margin:10px;";
            f_container_nesting.appendChild(this.#f_preview);
            this.#f_rowTable = new Table(f_container_nesting, "100%", 20, 250);
            this.#f_rowTable.setHeading("Row", "Load", "Panels", "Width Used", "Row Length", "Print Time");
            this.#f_rowTable.addRow("-", "-", "-", "-", "-", "-");
            this.#f_rowTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";

            /*
            Time*/
            let f_container_time = createDivStyle5(null, "Time", this.container)[1];
            this.#f_printTime = createInput_Infield("Total Print Time", 0, "width:30%;", null, f_container_time, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_printTime[1], this.#f_printTime[0]);
            createHr(null, f_container_time);
            this.#f_jobSetup = createInput_Infield("Job Setup (RIP, profile, nozzle check)", 15, "width:30%;", update, f_container_time, false, 1, {postfix: "mins"});
            this.#f_loadSetup = createInput_Infield("Setup per Load (position, vacuum, origin)", 5, "width:30%;", update, f_container_time, false, 1, {postfix: "mins"});
            this.#f_panelHandling = createInput_Infield("Handling per Panel (load, unload, clean)", 1.5, "width:30%;", update, f_container_time, false, 0.5, {postfix: "mins"});
            this.#f_setupTotal = createInput_Infield("Total Setup & Handling", 0, "width:30%;", null, f_container_time, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_setupTotal[1], this.#f_setupTotal[0]);
            createHr(null, f_container_time);
            this.#f_supervisionPercent = createInput_Infield("Supervision (% of print time)", 100, "width:30%;", update, f_container_time, false, 10, {postfix: "%"});
            this.#f_supervisionTotal = createInput_Infield("Total Supervision", 0, "width:30%;", null, f_container_time, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_supervisionTotal[1], this.#f_supervisionTotal[0]);

            /*
            Ink*/
            let f_container_ink = createDivStyle5(null, "Ink (HP Latex)", this.container)[1];
            this.#f_coverage = createInput_Infield("Image Coverage", 60, "width:30%;", update, f_container_ink, false, 5, {postfix: "%"});
            this.#f_inkWaste = createInput_Infield("Maintenance / Waste Allowance", 10, "width:30%;", update, f_container_ink, false, 5, {postfix: "%"});
            this.#f_printedArea = createInput_Infield("Printed Area", 0, "width:30%;", null, f_container_ink, false, 1, {postfix: "m2"});
            setFieldDisabled(true, this.#f_printedArea[1], this.#f_printedArea[0]);
            this.#f_colourLitres = createInput_Infield("Colour Ink", 0, "width:30%;", null, f_container_ink, false, 0.01, {postfix: "L"});
            setFieldDisabled(true, this.#f_colourLitres[1], this.#f_colourLitres[0]);
            this.#f_whiteLitres = createInput_Infield("White Ink", 0, "width:30%;", null, f_container_ink, false, 0.01, {postfix: "L"});
            setFieldDisabled(true, this.#f_whiteLitres[1], this.#f_whiteLitres[0]);
            this.#f_inkLitres = createInput_Infield("Total Ink", 0, "width:30%;", null, f_container_ink, false, 0.01, {postfix: "L"});
            setFieldDisabled(true, this.#f_inkLitres[1], this.#f_inkLitres[0]);
            this.#f_addInk = createCheckbox_Infield("Add Ink Part (" + DirectPrint.INK_PART_NAME + ")", true, "width:calc(60% + 10px);", update, f_container_ink);

            /*
            Production*/
            let f_container_production = createDivStyle5(null, "Production", this.container)[1];
            this.#f_setupProduction = new Production(f_container_production, null, function() { }, undefined);
            this.#f_setupProduction.showContainerDiv = true;
            this.#f_setupProduction.headerName = "Direct Print Setup & Handling";
            this.#f_setupProduction.required = true;
            this.#f_setupProduction.showRequiredCkb = false;
            this.#f_setupProduction.requiredName = "Required";

            this.#f_supervisionProduction = new Production(f_container_production, null, function() { }, undefined);
            this.#f_supervisionProduction.showContainerDiv = true;
            this.#f_supervisionProduction.headerName = "Direct Print Supervision";
            this.#f_supervisionProduction.required = true;
            this.#f_supervisionProduction.showRequiredCkb = false;
            this.#f_supervisionProduction.requiredName = "Required";

            this.UpdateFromFields();
      }

      #modeSpeed() {
            let speed = this.printMode.speed;
            if(this.whiteMode.speed != null) speed = Math.min(speed, this.whiteMode.speed);
            return roundNumber(speed * this.profile.speedFactor, 2);
      }

      #onModeChange() {
            let override = this.#f_overrideSpeed[1].checked;
            setFieldDisabled(!override, this.#f_speed[1], this.#f_speed[0]);
            if(!override) this.#f_speed[1].value = this.#modeSpeed();
            this.UpdateFromFields();
      }

      /*
      Inherited*/
      UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;

            this.#UpdatePanels();
            this.#UpdateNest();
            this.#UpdateTimes();
            this.#UpdateInk();
            this.#UpdatePreview();
            this.#UpdateDataForSubscribers();
            this.PushToSubscribers();

            super.UpdateFromFields();
      }

      /**
       * The product's qty (its PRODUCT DETAILS card). The whole run is nested and set up once, so a product qty of 6 prints
       * like a size qty of 6; the per-product parts (Production (ea), ink) are then divided by it, as Corebridge multiplies them back.
       */
      #productQty() {
            const items = this.lhsMenuWindow?.allMaterials || [];
            for(let i = 0; i < items.length; i++) {
                  const item = items[i];
                  if(item instanceof ProductDetails && item.productNumber == this.productNumber) return Math.max(1, item.qty || 1);
            }
            return 1;
      }

      /** PRODUCT DETAILS qty changed (see ProductDetails.#notifyProductQtyChange) */
      onProductQtyChange() {
            this.UpdateFromFields();
      }

      #UpdatePanels() {
            this.#panels = [];
            const productQty = this.#productQty();
            this.SUBSCRIPTION_DATA.forEach((subscription/**{parent: p, data: [{...}]}*/) => {
                  subscription.data.forEach((dataEntry/**{QWHD: QWHD}*/) => {
                        if(!dataEntry.QWHD) return/**Only this iteration*/;
                        //perProduct: what one product needs (passed on to subscribers); qty: the whole run, for nesting
                        const perProduct = dataEntry.QWHD.qty * this.qty;
                        this.#panels.push({qty: perProduct * productQty, perProduct, width: dataEntry.QWHD.width, height: dataEntry.QWHD.height});
                  });
            });
      }

      /** Production (ea) parts are multiplied by the product qty in Corebridge: give them the run's time divided by it */
      #perProductionPart(production, totalMinutes) {
            const each = production.productionTotalEach !== "Total";
            return roundNumber(each ? totalMinutes / this.#productQty() : totalMinutes, 2);
      }

      #UpdateNest() {
            this.#nest = DirectPrintNester.nest(this.#panels, {
                  maxWidth: this.maxWidth,
                  maxLength: this.maxLength,
                  gap: zeroIfNaNNullBlank(this.#f_panelGap[1].value),
                  rowGap: zeroIfNaNNullBlank(this.#f_rowGap[1].value),
                  allowRotation: this.#f_allowRotation[1].checked
            });

            //Inherited table, flag panels the printer can't take
            this.#f_inheritedSizeTable.deleteAllRows();
            let unprintableIndexes = new Set(this.#nest.unprintable.map((item) => item.sizeIndex));
            this.#panels.forEach((panel, index) => {
                  let fits = !unprintableIndexes.has(index);
                  this.#f_inheritedSizeTable.addRow(panel.qty, roundNumber(panel.width, 1), roundNumber(panel.height, 1), fits ? "yes" : "NO - too big");
                  let cell = this.#f_inheritedSizeTable.getCell(index + 1, 4);
                  cell.style.backgroundColor = fits ? "white" : "red";
                  cell.style.color = fits ? "black" : "white";
            });

            this.showRequiresInputTag(this.#nest.unprintable.length > 0 || this.#nest.tooMany);
            if(this.#nest.tooMany) {
                  this.#f_nestSummary.innerText = "Too many panels to nest (> " + DirectPrintNester.MAX_PIECES + ").";
            }
      }

      /** Print time per row: the carriage covers the row's width (full print width by default) for the row's length plus the row gap */
      #rowPrintMinutes(row) {
            let speed = this.printSpeed;
            if(!(speed > 0)) return 0;
            let sweepWidth = this.#f_timeBasis[1].value === "used" ? row.usedAcross : this.maxWidth;
            let feed = row.feed + zeroIfNaNNullBlank(this.#f_rowGap[1].value);
            let area = mmToM(sweepWidth) * mmToM(feed);
            return area / speed * 60;
      }

      #UpdateTimes() {
            let rows = this.#nest.rows;
            let loads = this.#nest.loads;
            let panelCount = rows.reduce((total, row) => total + row.pieces.length, 0);

            this.#f_rowTable.deleteAllRows();
            let printTime = 0;
            rows.forEach((row, index) => {
                  let minutes = this.#rowPrintMinutes(row);
                  printTime += minutes;
                  this.#f_rowTable.addRow(index + 1, row.loadIndex + 1, row.pieces.length, roundNumber(row.usedAcross, 0) + "mm", roundNumber(row.feed, 0) + "mm", roundNumber(minutes, 1) + " min");
            });
            printTime += loads.length * zeroIfNaNNullBlank(this.#f_loadOverhead[1].value);
            this.#printTime = printTime;
            this.#f_printTime[1].value = roundNumber(printTime, 1);

            let setupTotal = 0;
            if(panelCount > 0) {
                  setupTotal = zeroIfNaNNullBlank(this.#f_jobSetup[1].value)
                        + loads.length * zeroIfNaNNullBlank(this.#f_loadSetup[1].value)
                        + panelCount * zeroIfNaNNullBlank(this.#f_panelHandling[1].value);
            }
            let supervisionTotal = printTime * zeroIfNaNNullBlank(this.#f_supervisionPercent[1].value) / 100;
            this.#f_setupTotal[1].value = roundNumber(setupTotal, 1);
            this.#f_supervisionTotal[1].value = roundNumber(supervisionTotal, 1);
            this.#f_setupProduction.productionTime = this.#perProductionPart(this.#f_setupProduction, setupTotal);
            this.#f_supervisionProduction.productionTime = this.#perProductionPart(this.#f_supervisionProduction, supervisionTotal);

            if(!this.#nest.tooMany) {
                  let summary = panelCount + " panel(s) in " + rows.length + " row(s) / " + loads.length + " load(s), total bed length " + roundNumber(mmToM(this.#nest.totalFeed), 2) + " m";
                  const productQty = this.#productQty();
                  if(productQty > 1) summary += "\nProduct qty " + productQty + ": nested and set up as one run; production (ea) and ink are the run's total ÷ " + productQty;
                  summary += "\nPrint " + roundNumber(printTime, 1) + " min @ " + this.printSpeed + " m2/hr (" + this.printMode.name + (this.whiteMode.speed != null ? ", " + this.whiteMode.name : "") + ", " + this.profile.name + ")";
                  if(this.#nest.unprintable.length > 0) {
                        summary += "\nNOT NESTED (bigger than " + this.maxWidth + " x " + this.maxLength + "mm): " + this.#nest.unprintable.map((item) => "x" + item.qty + " " + item.width + "x" + item.height).join(", ");
                  }
                  this.#f_nestSummary.innerText = summary;
            }
      }

      #UpdateInk() {
            let printedArea = 0;
            this.#nest.rows.forEach((row) => row.pieces.forEach((piece) => {printedArea += mmToM(piece.across) * mmToM(piece.feed);}));
            this.#printedArea = printedArea;

            let coverage = zeroIfNaNNullBlank(this.#f_coverage[1].value) / 100;
            let waste = 1 + zeroIfNaNNullBlank(this.#f_inkWaste[1].value) / 100;
            let white = this.whiteMode;
            let colourLitres = printedArea * this.profile.colourMlPerSqm * white.colourLayers * coverage / 1000 * waste;
            let whiteLitres = printedArea * white.whiteMlPerSqm * (white.floods ? 1 : coverage) / 1000 * waste;
            this.#inkLitres = colourLitres + whiteLitres;

            this.#f_printedArea[1].value = roundNumber(printedArea, 2);
            this.#f_colourLitres[1].value = roundNumber(colourLitres, 3);
            this.#f_whiteLitres[1].value = roundNumber(whiteLitres, 3);
            this.#f_inkLitres[1].value = roundNumber(this.#inkLitres, 3);
      }

      /** Top-down view of each load: bed outline, panels in rows (feed runs down the page) */
      #UpdatePreview() {
            let loads = this.#nest.loads;
            let rows = this.#nest.rows;
            if(loads.length === 0) {
                  setHtmlIfChanged(this.#f_preview, "");
                  return;
            }
            let rowGap = zeroIfNaNNullBlank(this.#f_rowGap[1].value);
            let bedWidth = this.maxWidth;
            let bedLength = this.maxLength;
            let pad = 40;
            let html = "";
            loads.slice(0, DirectPrint.#PREVIEW_MAX_LOADS).forEach((load, loadIndex) => {
                  let shapes = "";
                  let y = 0;
                  load.rowIndexes.forEach((rowIndex) => {
                        let row = rows[rowIndex];
                        row.pieces.forEach((piece) => {
                              let colour = DirectPrint.#PREVIEW_COLOURS[piece.sizeIndex % DirectPrint.#PREVIEW_COLOURS.length];
                              shapes += '<rect x="' + piece.x + '" y="' + y + '" width="' + piece.across + '" height="' + piece.feed + '" fill="' + colour + '" fill-opacity="0.75" stroke="#000" stroke-width="4"/>';
                        });
                        y += row.feed + rowGap;
                  });
                  let viewBox = (-pad) + " " + (-pad) + " " + (bedWidth + pad * 2) + " " + (bedLength + pad * 2);
                  html += '<div style="display:inline-block;width:150px;margin:0 8px 8px 0;vertical-align:top;font-size:11px;color:#333;text-align:center;">'
                        + 'Load ' + (loadIndex + 1) + ' (' + load.panels + ' panels)'
                        + '<svg viewBox="' + viewBox + '" style="width:100%;height:auto;background:#f4f4f4;border:1px solid #999;" xmlns="http://www.w3.org/2000/svg">'
                        + '<rect x="0" y="0" width="' + bedWidth + '" height="' + bedLength + '" fill="#fff" stroke="#888" stroke-width="6" stroke-dasharray="30 20"/>'
                        + shapes + '</svg></div>';
            });
            if(loads.length > DirectPrint.#PREVIEW_MAX_LOADS) html += '<div style="font-size:11px;color:#333;">+ ' + (loads.length - DirectPrint.#PREVIEW_MAX_LOADS) + ' more load(s)</div>';
            setHtmlIfChanged(this.#f_preview, html);
      }

      #UpdateDataForSubscribers() {
            //Pass the panel sizes on, so finishing/install etc. can subscribe to this
            //per product: the product qty is applied by Corebridge, so passing the whole run would count it twice
            this.#dataForSubscribers = this.#panels.map((panel) => ({QWHD: new QWHD(panel.perProduct, panel.width, panel.height)}));
            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
      }

      #isInkPartAvailable() {
            const exists = Array.isArray(predefinedParts_Name_Id) && predefinedParts_Name_Id.some((entry) => entry.key === DirectPrint.INK_PART_NAME);
            if(!exists) Toast.warn("Ink not added: part '" + DirectPrint.INK_PART_NAME + "' wasn't found in Corebridge. Direct print labour is still created.", 8000, {position: "top-right"});
            return exists;
      }

      async Create(productNo, partIndex) {
            partIndex = await super.Create(productNo, partIndex);
            //recalculate: Total/Each on the production cards may have changed since the last update
            this.UpdateFromFields();
            if(this.#nest == null || this.#nest.rows.length === 0) return partIndex;

            if(this.#nest.unprintable.length > 0) {
                  Toast.warn("Direct Print: some panels are bigger than the printer bed and were left out of the print time.", 8000, {position: "top-right"});
            }

            partIndex = await this.#f_setupProduction.Create(productNo, partIndex);
            partIndex = await this.#f_supervisionProduction.Create(productNo, partIndex);

            //the ink part (qty 1) is multiplied by the product qty in Corebridge: each product gets its share of the run
            const productQty = this.#productQty();
            let litres = roundNumber(this.#inkLitres / productQty, 3);
            if(this.addInk && litres > 0 && this.#isInkPartAvailable()) {
                  await AddPart(DirectPrint.INK_PART_NAME, productNo);
                  partIndex++;
                  await setPartQty(productNo, partIndex, 1);
                  await setInkLitres(productNo, partIndex, litres);
                  await setPartDescription(productNo, partIndex, DirectPrint.INK_PART_DESCRIPTION);
                  await setPartNotes(productNo, partIndex, "Auto ink: " + litres + " L each" + (productQty > 1 ? " (" + roundNumber(this.#inkLitres, 3) + " L for the run of " + productQty + ")" : "") + " (colour " + this.#f_colourLitres[1].value + " L, white " + this.#f_whiteLitres[1].value + " L) for "
                        + roundNumber(this.#printedArea, 2) + " m2 printed, " + this.#f_coverage[1].value + "% coverage, " + this.printMode.name + ", " + this.whiteMode.name + ", " + this.profile.name
                        + ", +" + this.#f_inkWaste[1].value + "% maintenance/waste. Print time " + roundNumber(this.#printTime, 1) + " min.");
                  await savePart(productNo, partIndex);
            }

            return partIndex;
      }

      Description() {
            if(this.#nest == null || this.#nest.rows.length === 0) return "";
            return "Direct-to-substrate print with HP Latex eco-safe water-based inks" + this.whiteMode.wording;
      }
}
