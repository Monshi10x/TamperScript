/**
 * Nesting modal: settings, run, preview and download of a nested sheet layout.
 * Opened from an SVG CUTFILE card ("Nest...") or a Sheet card ("Nest Layout"). Created fresh per click (removeOnHide).
 *
 * options = {
 *   svgText        normalised SVG (SVGCutfile #f_svgFile) - or parts (NestGeometry parts)
 *   copies         copies of the whole artwork (default 1)
 *   sheetW, sheetH sheet size in mm (preset list is used when not given)
 *   lockSheet      true when the sheet size comes from a Sheet card (no preset picker)
 *   settings       {spacing, margin, rotation, resolution, timeMs, lastSheet}
 *   onApply(settings, result, copies, qtyOverrides)  optional: shows an "Apply" button; qtyOverrides {partId: qty} from the shape list
 *   pickLargerSheet(parts, settings)  optional: for parts too big for the sheet -> {name, label, width, height} | null
 *   onCutPart(partId, {sheetW, sheetH, margin, rotation})  optional: shows "Cut Into Pieces..." for parts too big
 *   initialExtra   {name, label, result}: the larger-sheet nest to show with initialResult
 * }
 */
class ModalNest extends Modal {
      static SHEET_PRESETS = [[2440, 1220], [3050, 1500], [3050, 2050], [2400, 1200], [1830, 1220], [1220, 610]];
      static RESOLUTION_OPTIONS = [["1", "1 mm (tightest, slower)"], ["2", "2 mm (recommended)"], ["3", "3 mm"], ["5", "5 mm (fastest)"]];
      static TIME_OPTIONS = [["500", "Quick (0.5 s)"], ["1500", "Normal (1.5 s)"], ["5000", "Thorough (5 s)"]];
      static SHEET_GAP_MM = 120;

      #options;
      #parts = [];
      #shapeCount = 0;
      #result = null;
      /** oversize parts nested on a larger sheet: {name, label, result} */
      #extra = null;
      #running = false;

      #f_sheetPreset;
      #f_sheetW;
      #f_sheetH;
      #f_copies;
      #f_margin;
      #f_spacing;
      #f_rotation;
      #f_resolution;
      #f_time;
      #f_lastSheet;
      #f_partsSummary;
      #partQtyFields = new Map();
      #f_status;
      #f_busy;
      #loader = null;
      #f_stats;
      #f_oversize;
      #previewContainer;
      #dragZoom = null;
      #f_applyBtn;
      #f_downloadBtn;

      get result() {return this.#result;}

      constructor(headerText, options = {}) {
            super(headerText || "Nest Shapes Onto Sheets", null);
            this.#options = options;
            this.shouldHideOnEnterKeyPress = false;
            this.container.style.width = "80%";
            this.container.style.height = "90%";
            this.modalOpaqueBackground.style.zIndex = "1004";

            if(options.parts) {
                  this.#parts = options.parts;
                  this.#shapeCount = options.parts.reduce((n, p) => n + p.qty, 0);
            } else if(options.svgText) {
                  const geometry = NestGeometry.partsFromSvg(options.svgText);
                  this.#parts = geometry.parts;
                  this.#shapeCount = geometry.shapeCount;
            }

            this.#buildSettings();
            this.#buildParts();
            this.#buildRunRow();
            this.#buildFooter();

            if(options.initialResult) {
                  this.#result = options.initialResult;
                  this.#extra = options.initialExtra || null;
                  this.#showResult();
            } else if(this.#parts.length) {
                  this.run();
            } else {
                  this.#setStatus("No closed shapes found in this SVG.", COLOUR.Red);
            }
      }

      /** current settings from the fields */
      get settings() {
            return {
                  spacing: zeroIfNaNNullBlank(this.#f_spacing[1].value),
                  margin: zeroIfNaNNullBlank(this.#f_margin[1].value),
                  rotation: this.#f_rotation[1].value,
                  resolution: zeroIfNaNNullBlank(this.#f_resolution[1].value) || 2,
                  timeMs: zeroIfNaNNullBlank(this.#f_time[1].value) || NestEngineClient.DEFAULT_TIME_MS,
                  lastSheet: this.#f_lastSheet[1].value
            };
      }

      get sheetSize() {
            return [zeroIfNaNNullBlank(this.#f_sheetW[1].value), zeroIfNaNNullBlank(this.#f_sheetH[1].value)];
      }

      #buildSettings() {
            const o = this.#options;
            const s = {...NestEngineClient.loadSettings(), ...(o.settings || {})};
            const body = this.getBodyElement();
            const box = createDivStyle5(null, "Settings", body)[1];

            let sheetW = o.sheetW || ModalNest.SHEET_PRESETS[0][0];
            let sheetH = o.sheetH || ModalNest.SHEET_PRESETS[0][1];
            const presetOptions = ModalNest.SHEET_PRESETS.map(([w, h]) => createDropdownOption(w + " x " + h + "mm", w + "x" + h));
            presetOptions.push(createDropdownOption("Custom", "custom"));
            this.#f_sheetPreset = createDropdown_Infield("Sheet Size", 0, "width:160px;", presetOptions, () => {
                  const value = this.#f_sheetPreset[1].value;
                  if(value !== "custom") {
                        const [w, h] = value.split("x").map(Number);
                        this.#f_sheetW[1].value = w;
                        this.#f_sheetH[1].value = h;
                  }
                  setFieldDisabled(value !== "custom", this.#f_sheetW[1], this.#f_sheetW[0]);
                  setFieldDisabled(value !== "custom", this.#f_sheetH[1], this.#f_sheetH[0]);
            }, box);
            this.#f_sheetW = createInput_Infield("Sheet Width", sheetW, "width:110px;", null, box, true, 10, {postfix: "mm"});
            this.#f_sheetH = createInput_Infield("Sheet Height", sheetH, "width:110px;", null, box, true, 10, {postfix: "mm"});
            const presetValue = sheetW + "x" + sheetH;
            const presetIndex = Array.from(this.#f_sheetPreset[1].options).findIndex(opt => opt.value === presetValue);
            this.#f_sheetPreset[1].selectedIndex = presetIndex >= 0 ? presetIndex : this.#f_sheetPreset[1].options.length - 1;
            const isPreset = presetIndex >= 0;
            setFieldDisabled(isPreset || !!o.lockSheet, this.#f_sheetW[1], this.#f_sheetW[0]);
            setFieldDisabled(isPreset || !!o.lockSheet, this.#f_sheetH[1], this.#f_sheetH[0]);
            if(o.lockSheet) setFieldDisabled(true, this.#f_sheetPreset[1], this.#f_sheetPreset[0]);

            this.#f_copies = createInput_Infield("Copies of Artwork", o.copies ?? 1, "width:110px;", null, box, true, 1);
            this.#f_margin = createInput_Infield("Sheet Margin", s.margin, "width:110px;", null, box, true, 1, {postfix: "mm"});
            this.#f_spacing = createInput_Infield("Gap Between Parts", s.spacing, "width:120px;", null, box, true, 1, {postfix: "mm"});

            const optionIndex = (list, value) => Math.max(0, list.findIndex(([v]) => String(v) === String(value)));
            this.#f_rotation = createDropdown_Infield("Rotation", optionIndex(NestEngineClient.rotationOptions, s.rotation), "width:230px;",
                  NestEngineClient.rotationOptions.map(([v, t]) => createDropdownOption(t, v)), null, box);
            this.#f_resolution = createDropdown_Infield("Accuracy", optionIndex(ModalNest.RESOLUTION_OPTIONS, s.resolution), "width:170px;",
                  ModalNest.RESOLUTION_OPTIONS.map(([v, t]) => createDropdownOption(t, v)), null, box);
            this.#f_time = createDropdown_Infield("Search Time", optionIndex(ModalNest.TIME_OPTIONS, s.timeMs), "width:150px;",
                  ModalNest.TIME_OPTIONS.map(([v, t]) => createDropdownOption(t, v)), null, box);
            this.#f_lastSheet = createDropdown_Infield("Charge Last Sheet As", s.lastSheet === "used" ? 1 : 0, "width:200px;",
                  [createDropdownOption("Full sheet", "full"), createDropdownOption("Strip (used length)", "used")], () => this.#showStats(), box);
      }

      #buildParts() {
            const box = createDivStyle5(null, "Shapes", this.getBodyElement())[1];
            this.#f_partsSummary = createText(this.#parts.length + " unique shape(s), " + this.#shapeCount + " per artwork copy. Change a quantity below to nest more or fewer of one shape.",
                  "width:calc(100% - 20px);margin:6px 10px;font-size:12px;", box);
            const list = createDiv("width:calc(100% - 20px);max-height:160px;overflow-y:auto;margin:0px 10px 6px;", null, box);
            const maxListed = 200;
            this.#parts.slice(0, maxListed).forEach((part, index) => {
                  const label = "#" + (index + 1) + "  " + Math.round(part.widthMm) + " x " + Math.round(part.heightMm) + "mm";
                  //thumbnail beside the field, not inside it (the field's up/down arrows sit on its right edge)
                  const tile = createDiv("display:inline-flex;align-items:center;vertical-align:top;margin:0px 4px 0px 0px;", null, list);
                  tile.appendChild(ModalNest.#thumbnail(part));
                  const field = createInput_Infield(label, part.qty, "width:150px;", null, tile, false, 1);
                  this.#partQtyFields.set(part.id, field);
            });
            if(this.#parts.length > maxListed) createText("(" + (this.#parts.length - maxListed) + " more not listed - they use their quantity from the file)", "font-size:11px;", list);
      }

      static #thumbnail(part) {
            const b = NestGeometry.ringBounds(part.outer);
            const k = NestGeometry.unitToMm;
            const svg = document.createElementNS(SVG_NAMESPACE_URI, "svg");
            svg.setAttribute("viewBox", [b.minX, b.minY, Math.max(1, b.maxX - b.minX), Math.max(1, b.maxY - b.minY)].join(" "));
            svg.setAttribute("style", "flex:none;width:30px;height:30px;margin:2px 2px 2px 6px;");
            const path = document.createElementNS(SVG_NAMESPACE_URI, "path");
            path.setAttribute("d", part.d.join(" "));
            path.setAttribute("transform", "scale(" + k + ")");
            path.setAttribute("fill", "#555");
            path.setAttribute("fill-rule", "evenodd");
            svg.appendChild(path);
            return svg;
      }

      #buildRunRow() {
            const box = createDivStyle5(null, "Result", this.getBodyElement())[1];
            const row = createDiv("width:100%;display:flex;align-items:center;gap:10px;margin:6px 10px;", null, box);
            createButton("Nest", "width:120px;height:36px;margin:0px;background-color:" + COLOUR.Orange + ";color:white;", () => this.run(), row);
            this.#f_busy = createDiv("display:none;flex:none;width:30px;height:30px;margin:0px;padding:0px;border:none;box-shadow:none;background:none;", null, row);
            this.#f_status = createText("", "font-size:12px;color:" + COLOUR.DarkGrey + ";", row);
            this.#f_stats = createText("", "width:calc(100% - 20px);margin:4px 10px;font-size:14px;font-weight:bold;", box);
            this.#f_oversize = createDiv("display:none;width:calc(100% - 20px);margin:4px 10px;", null, box);
            this.#previewContainer = createDiv("width:calc(100% - 20px);height:480px;margin:6px 10px;border:1px solid #999;", null, box);
      }

      #buildFooter() {
            this.addFooterElement(createButton("Close", "width:100px;float:right;", () => this.hide()));
            this.#f_downloadBtn = this.addFooterElement(createButton("Download Sheet SVGs", "width:190px;float:right;", () => this.downloadSheets()));
            if(this.#options.onApply) {
                  this.#f_applyBtn = this.addFooterElement(createButton("Apply", "width:100px;float:right;", () => {
                        const settings = this.settings;
                        NestEngineClient.saveSettings(settings);
                        this.#options.onApply(settings, this.#result, this.copies, this.qtyOverrides);
                        this.hide();
                  }));
            }
      }

      get copies() {return zeroIfNaNNullBlank(this.#f_copies[1].value);}

      /** {partId: qty} as typed in the shape list */
      get qtyOverrides() {
            const qty = {};
            this.#partQtyFields.forEach((field, id) => {qty[id] = zeroIfNaNNullBlank(field[1].value);});
            return qty;
      }

      /** loading spinner beside the Nest button, and the preview dimmed, while the engine works */
      #setBusy(busy) {
            if(busy && !this.#loader) {
                  this.#f_busy.style.display = "block";
                  this.#loader = new Loader(this.#f_busy);
            } else if(!busy && this.#loader) {
                  this.#loader.Delete();
                  this.#loader = null;
                  this.#f_busy.style.display = "none";
            }
            this.#previewContainer.style.opacity = busy ? "0.4" : "";
            //Apply waits for the result it would apply
            if(this.#f_applyBtn) {
                  this.#f_applyBtn.disabled = busy;
                  this.#f_applyBtn.style.opacity = busy ? "0.5" : "";
            }
      }

      #setStatus(text, colour) {
            this.#f_status.textContent = text;
            this.#f_status.style.color = colour || COLOUR.DarkGrey;
      }

      async run() {
            if(this.#running || !this.#parts.length) return;
            const [sheetW, sheetH] = this.sheetSize;
            if(!(sheetW > 0 && sheetH > 0)) return this.#setStatus("Enter a sheet size.", COLOUR.Red);
            const settings = this.settings;
            const qtyOverrides = this.qtyOverrides;
            const request = NestEngineClient.buildRequest(this.#parts, {...settings, sheetW, sheetH, copies: this.copies, qtyOverrides});
            if(!request.parts.length) return this.#setStatus("Nothing to nest (all quantities are 0).", COLOUR.Red);

            this.#running = true;
            this.#setBusy(true);
            this.#setStatus("Nesting...");
            try {
                  this.#result = await NestEngineClient.nest(request);
                  this.#result.request = {sheetW: request.sheets[0].w, sheetH: request.sheets[0].h, margin: request.sheets[0].margin};
                  this.#extra = await this.#nestOversize(settings, qtyOverrides);
                  this.#showResult();
            } catch(error) {
                  console.error(error);
                  this.#setStatus("Nesting failed: " + (error?.message || error), COLOUR.Red);
            } finally {
                  this.#running = false;
                  this.#setBusy(false);
            }
      }

      /** parts the engine reported as bigger than the sheet */
      #oversizeParts() {
            const ids = NestEngineClient.oversizePartIds(this.#result);
            return this.#parts.filter(p => ids.has(p.id));
      }

      /** nests the parts too big for the sheet on the larger sheet pickLargerSheet chooses: {name, label, result} | null */
      async #nestOversize(settings, qtyOverrides) {
            const oversize = this.#oversizeParts();
            if(!oversize.length || !this.#options.pickLargerSheet) return null;
            const sheet = this.#options.pickLargerSheet(oversize, settings);
            if(!sheet) return null;
            const request = NestEngineClient.buildRequest(oversize, {...settings, sheetW: sheet.width, sheetH: sheet.height, copies: this.copies, qtyOverrides});
            if(!request.parts.length) return null;
            const result = await NestEngineClient.nest(request);
            result.request = {sheetW: request.sheets[0].w, sheetH: request.sheets[0].h, margin: request.sheets[0].margin};
            return {name: sheet.name, label: sheet.label, result};
      }

      /** the standard sheets followed by the larger sheets (labelled), for the preview and downloads */
      #combinedResult() {
            const r = this.#result;
            if(!r || !this.#extra?.result?.sheets?.length) return r;
            return {...r, sheets: (r.sheets || []).concat(this.#extra.result.sheets.map(sheet => ({...sheet, label: this.#extra.label})))};
      }

      #showResult() {
            const r = this.#result;
            if(!r) return;
            this.#setStatus(r.engineLabel ? r.engineLabel + " - " + r.ms + " ms, " + r.iterations + " layouts tried" : "");
            this.#showStats();
            this.#showOversize();
            const svgText = ModalNest.layoutSvg(this.#combinedResult(), this.#parts, {forViewer: true});
            if(this.#dragZoom) this.#dragZoom.Close();
            this.#dragZoom = new DragZoomSVG("calc(100%)", "100%", svgText, this.#previewContainer, {
                  convertShapesToPaths: false,
                  splitCompoundPaths: false,
                  scaleStrokeOnScroll: false
            });
      }

      #showStats() {
            const r = this.#result;
            if(!r) return;
            const summary = ModalNest.summarise(r, this.#f_lastSheet[1].value);
            let text = summary.text;
            const oversizeIds = NestEngineClient.oversizePartIds(r);
            const extra = this.#extra?.result;
            //shapes too big for the sheet are fine when they went on the larger sheet
            let unplaced = (r.unplaced || []).filter(u => !(extra && oversizeIds.has(u.partId))).reduce((n, u) => n + u.count, 0);
            if(extra) {
                  unplaced += (extra.unplaced || []).reduce((n, u) => n + u.count, 0);
                  text += "  +  larger sheet " + this.#extra.label + ": " + ModalNest.summarise(extra, this.#f_lastSheet[1].value).text;
            }
            if(unplaced) text += "  |  " + unplaced + " shape(s) did NOT fit";
            this.#f_stats.textContent = text;
            this.#f_stats.style.color = unplaced ? COLOUR.Red : "black";
      }

      /** one row per shape too big for the sheet: its size, where it went (larger sheet) and Cut Into Pieces */
      #showOversize() {
            const box = this.#f_oversize;
            box.innerHTML = "";
            const oversize = this.#oversizeParts();
            box.style.display = oversize.length ? "block" : "none";
            if(!oversize.length) return;
            const [sheetW, sheetH] = this.sheetSize;
            const settings = this.settings;
            createText(oversize.length + " shape(s) are bigger than the " + sheetW + " x " + sheetH + "mm sheet. Either cut them into pieces (joined on site), or use a larger sheet:",
                  "width:100%;font-size:12px;color:" + COLOUR.Red + ";", box);
            const extra = this.#extra;
            oversize.forEach(part => {
                  const row = createDiv("width:100%;display:flex;align-items:center;gap:10px;margin:3px 0px;font-size:12px;", null, box);
                  row.appendChild(ModalNest.#thumbnail(part));
                  const qty = Math.round((zeroIfNaNNullBlank(this.#partQtyFields.get(part.id)?.[1].value ?? part.qty)) * this.copies);
                  createText(qty + " x " + Math.round(part.widthMm) + " x " + Math.round(part.heightMm) + "mm", "width:150px;flex:none;", row);
                  if(this.#options.onCutPart) {
                        createButton("Cut Into Pieces...", "width:150px;height:28px;margin:0px;", () => this.#options.onCutPart(part.id, {sheetW, sheetH, margin: settings.margin, rotation: settings.rotation}), row);
                  }
                  const placed = extra?.result && !(extra.result.unplaced || []).some(u => u.partId === part.id);
                  const text = placed ? "or on a larger sheet: " + extra.label + " (shown below the standard sheets)" :
                        this.#options.pickLargerSheet ? "no larger " + (extra ? "sheet fits it" : "sheet of this material fits it") : "";
                  if(text) createText(text, "flex:1;width:auto;color:" + (placed ? COLOUR.Green : COLOUR.Red) + ";", row);
            });
      }

      /** {fullSheets, lastSheetUsedW, sheetW, sheetH, text, sizes:[{qty,width,height}]} for charging */
      static summarise(result, lastSheetMode = "full", offcutStepMm = 50) {
            const sheets = result.sheets || [];
            const sheetW = sheets[0]?.w || result.request?.sheetW || 0;
            const sheetH = sheets[0]?.h || result.request?.sheetH || 0;
            const count = sheets.length;
            const lastUsed = count ? sheets[count - 1].usedW : 0;
            const sizes = [];
            let text = count + " sheet" + (count === 1 ? "" : "s") + " of " + sheetW + " x " + sheetH + "mm, " + Math.round((result.yield || 0) * 100) + "% material used";
            if(count && lastSheetMode === "used") {
                  const margin = result.request?.margin || 0;
                  const usedLength = Math.min(sheetW, Math.ceil((lastUsed + margin) / offcutStepMm) * offcutStepMm);
                  if(count > 1) sizes.push({qty: count - 1, width: sheetW, height: sheetH});
                  sizes.push({qty: 1, width: usedLength, height: sheetH});
                  text += usedLength < sheetW ? " - charged as " + (count > 1 ? (count - 1) + " full + " : "") + "1 strip " + usedLength + " x " + sheetH + "mm" : " - all full sheets";
            } else if(count) {
                  sizes.push({qty: count, width: sheetW, height: sheetH});
                  text += " - last sheet uses " + Math.round(lastUsed) + "mm of " + sheetW + "mm";
            }
            return {sheetCount: count, sheetW, sheetH, lastSheetUsedW: lastUsed, sizes, text};
      }

      /** SVG matrix for a placement: final = R(rot) * (k * p) + (x, y), p in SVG units */
      static placementMatrix(placement) {
            const k = NestGeometry.unitToMm;
            const rad = placement.rot * Math.PI / 180;
            let c = Math.cos(rad), s = Math.sin(rad);
            if(Math.abs(c) < 1e-12) c = 0;
            if(Math.abs(s) < 1e-12) s = 0;
            return {a: k * c, b: k * s, c: -k * s, d: k * c, e: placement.x, f: placement.y};
      }

      /**
       * All sheets stacked vertically, in mm. forViewer: wrapped like the stored Join Helper drawings
       * (mm geometry in #mainGcreatedByT with an mm->pt scale), so part notes and the SVG viewers can open it.
       * storedPart (with forViewer): marked up for the part's SVG button viewer, see below.
       */
      static layoutSvg(result, parts, options = {}) {
            const partById = new Map(parts.map(p => [p.id, p]));
            const gap = ModalNest.SHEET_GAP_MM;
            let y = 0, width = 0, body = "";
            //storedPart (Sheet.Create's part notes, opened by the part's SVG button through svg_prepareStoredSvgForViewer):
            //the sheet outline and used-length line are reference outlines and the label an annotation (SVG_ANNOTATION_SELECTOR),
            //so the viewer draws them but only the nested shapes count (stats, overall measures) and the sheet isn't drawn over
            //them; no non-scaling-stroke, because that viewer sets stroke widths for the zoom itself
            const stored = !!options.storedPart;
            const reference = stored ? ' data-tsvg-reference="1"' : '';
            (result.sheets || []).forEach((sheet, index) => {
                  width = Math.max(width, sheet.w);
                  body += '<g data-sheet="' + (index + 1) + '" transform="translate(0 ' + y + ')">';
                  body += '<rect x="0" y="0" width="' + sheet.w + '" height="' + sheet.h + '" fill="' + (stored ? 'none' : '#f2f2f2') + '" stroke="#333" stroke-width="2"' + reference + '/>';
                  if(sheet.usedW < sheet.w) body += '<line x1="' + sheet.usedW + '" y1="0" x2="' + sheet.usedW + '" y2="' + sheet.h + '" stroke="' + COLOUR.Red + '" stroke-width="2" stroke-dasharray="12 8"' + reference + '/>';
                  const label = 'Sheet ' + (index + 1) + ' of ' + result.sheets.length + (sheet.label ? ' - ' + ModalNest.#escape(sheet.label) : '') + ' - ' + Math.round(sheet.w) + ' x ' + Math.round(sheet.h) + 'mm - ' + sheet.placements.length + ' parts - used ' + Math.round(sheet.usedW) + 'mm';
                  const text = '<text x="0" y="-15" font-size="40" fill="#333">' + label + '</text>';
                  body += stored ? '<g data-tsvg-measurement="1">' + text + '</g>' : text;
                  for(const placement of sheet.placements) {
                        const part = partById.get(placement.partId);
                        if(!part) continue;
                        const m = ModalNest.placementMatrix(placement);
                        body += '<path d="' + part.d.join(" ") + '" fill="' + COLOUR.LightBlue + '" fill-rule="evenodd" stroke="#000" stroke-width="1"' + (stored ? '' : ' vector-effect="non-scaling-stroke"') + ' transform="matrix(' + [m.a, m.b, m.c, m.d, m.e, m.f].join(" ") + ')"/>';
                  }
                  body += "</g>";
                  y += sheet.h + gap;
            });
            const height = Math.max(0, y - gap);
            if(options.forViewer) {
                  const k = svg_mmToPixel(1);
                  return '<svg xmlns="' + SVG_NAMESPACE_URI + '" width="' + roundNumber(width * k, 3) + '" height="' + roundNumber((height + 60) * k, 3) + '" viewBox="0 ' + roundNumber(-60 * k, 3) + ' ' + roundNumber(width * k, 3) + ' ' + roundNumber((height + 60) * k, 3) + '">' +
                        '<g id="mainGcreatedByT" transform="matrix(' + k + ' 0 0 ' + k + ' 0 0)">' + body + "</g></svg>";
            }
            return '<svg xmlns="' + SVG_NAMESPACE_URI + '" width="' + width + 'mm" height="' + (height + 60) + 'mm" viewBox="0 -60 ' + width + " " + (height + 60) + '">' + body + "</svg>";
      }

      static #escape(text) {
            return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      }

      /** One cut file per sheet: mm units, geometry baked (no transforms), sheet outline on its own layer. */
      static sheetCutFileSvg(sheet, parts) {
            const partById = new Map(parts.map(p => [p.id, p]));
            let paths = "";
            for(const placement of sheet.placements) {
                  const part = partById.get(placement.partId);
                  if(!part) continue;
                  const m = ModalNest.placementMatrix(placement);
                  const d = part.d.map(sub => svg_transformPathData(sub, m)).join(" ");
                  paths += '<path d="' + d + '" fill="none" stroke="#000" stroke-width="0.25" fill-rule="evenodd"/>';
            }
            return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="' + SVG_NAMESPACE_URI + '" width="' + sheet.w + 'mm" height="' + sheet.h + 'mm" viewBox="0 0 ' + sheet.w + " " + sheet.h + '">' +
                  '<g id="sheet"><rect x="0" y="0" width="' + sheet.w + '" height="' + sheet.h + '" fill="none" stroke="#ff0000" stroke-width="0.25"/></g>' +
                  '<g id="parts">' + paths + "</g></svg>";
      }

      downloadSheets() {
            const r = this.#combinedResult();
            if(!r || !r.sheets?.length) return;
            r.sheets.forEach((sheet, index) => {
                  const blob = new Blob([ModalNest.sheetCutFileSvg(sheet, this.#parts)], {type: "image/svg+xml"});
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "nest-sheet-" + (index + 1) + "-of-" + r.sheets.length + "-" + sheet.w + "x" + sheet.h + ".svg";
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 5000);
            });
      }

      hide() {
            if(this.#dragZoom) {
                  this.#dragZoom.Close();
                  this.#dragZoom = null;
            }
            super.hide();
      }
}
