class SVGCutfile extends SubscriptionManager {
      /*
                        
      Variables         */
      static DISPLAY_NAME = "SVG CUTFILE";
      #Type = "SVG CUTFILE";
      #UNIQUEID = generateUniqueID();
      #productNumber = -1;
      #includeSizeInDescription = false;
      #showIDInContainer = true;
      #backgroundColor = COLOUR.BrightGreen;
      #textColor = COLOUR.White;
      /**
       * @Subscribers
       * @Updated on table changes
       * @example 
       *          [{qty: 4, width: '2440', height: '1220'},
       *           {qty: 4, width: '2440', height: '580'},
       *           {qty: 1, width: '240', height: '1220'},
       *           {qty: 1, width: '240', height: '580'}]
       */
      #dataForSubscribers = [];
      #totalBoundingRectAreas = 0;
      #totalShapeQty = 0;
      #totalNumberPaths = 0;
      #shapeAreas;
      #overallSize;
      /*
                        
      Fields            */
      #f_container;
      #f_grabHandle;
      #f_productNumberLabel;
      #f_typeLabel;
      #f_subscriptionNode;
      #f_subscribedToLabel;
      #f_visualiser;
      #f_visualiserBtn;
      #svg3dViewer;
      #f_svgFile;
      #f_deleteBtn;
      #f_minimizeBtn;
      #isMinimized = false;
      #f_fileChooser;
      #f_setting_IncludeSizeInDescription;

      #f_shapeAreas;
      #f_sizeMethod1;
      #f_sizeMethod2;
      /** Method 3 - nested (true shape): sheets come from the nesting engine (Nesting/), see Sheet.UpdateFromInheritedData */
      #f_sizeMethod3;
      #f_nestContainer;
      #f_nestSpacing;
      #f_nestMargin;
      #f_nestRotation;
      #f_nestLastSheet;
      /** hidden: cut lines for parts too big for the sheet, JSON {shapeSignature: [[x1,y1,x2,y2],...]} (see ModalNestCut) */
      #f_nestCuts;
      #f_nestCutsStatus;
      #f_nestCutsClearBtn;
      /** hidden: what the Nest window's Apply sets that has no visible field here, JSON {qty: {"id|shapeSignature": n}, resolution, timeMs} */
      #f_nestExtra;
      #f_nestQtyStatus;
      #f_nestQtyResetBtn;
      /** hidden: other sheet sizes ticked for this job in the cut window, JSON [[width, height], ...] (mm). The Sheet card nests shapes
       *  too big for its own sheet on the smallest of these that fits them. */
      #f_nestJobSheets;
      #nestPartsCache = {key: null, parts: null};
      #f_totalBoundingRectAreas;
      #f_lhsMenuWindow;
      #f_width;
      #f_height;
      #f_qty;
      #f_pathLength;
      #f_svgStringChooser;
      /** the file exactly as loaded/pasted; #f_svgFile is the normalised (cleaned + scaled) version every calculation uses */
      #svgFileOriginal = "";
      /** "auto" | "1" | "10" */
      #importScaleSetting = "auto";
      #f_importScale;
      #f_importStatus;
      /** original text the "which size is it?" question was last shown for (asked once per loaded file) */
      #scaleQuestionAskedFor = null;
      /** increments per onFileChange so an older, slower run can't overwrite a newer result */
      #fileChangeRun = 0;
      #f_nestBtn;

      /** What Blank drawing starts with: nothing on it yet, at its real size, so Import Scale has nothing to ask */
      static #BLANK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6917 3458" data-tamper-normalized="1" data-tamper-scale="1"></svg>';
      /*
                        
      Getter            */
      get container() {return this.#f_container;}
      get Type() {return this.#Type;}
      get ID() {return this.#Type + "-" + this.#UNIQUEID;}
      get qty() {return zeroIfNaNNullBlank(this.#f_qty[1].value);}
      get pathLength() {return zeroIfNaNNullBlank(this.#f_pathLength[1].value);}
      get productNumber() {return this.#productNumber;}
      get typeLabel() {return this.#f_typeLabel;}
      get inheritedRowSizeLabel() {return this.#f_subscribedToLabel;}
      get backgroundColor() {return this.#backgroundColor;}
      get textColor() {return this.#textColor;}
      /*
                        
      Setter            */
      set Type(type) {this.#Type = type;};
      set productNumber(value) {this.#productNumber = value; this.#f_productNumberLabel.innerText = value;}
      set qty(value) {$(this.#f_qty[1]).val(value).change();};
      set pathLength(value) {$(this.#f_pathLength[1]).val(value).change();};
      /** e.g. the visualiser's "Save Changes" - already normalised markup, so the import scale goes back to Auto (no re-scaling) */
      set svgFile(value) {
            this.#svgFileOriginal = value;
            this.#setImportScaleSetting("auto");
      }
      set typeLabel(value) {this.#f_typeLabel.innerText = value;}
      /*
                        
      Start             */
      constructor(parentContainer, lhsMenuWindow, options = {UPDATES_PAUSED: false}) {
            super();
            if(!(lhsMenuWindow instanceof LHSMenuWindow)) console.warn('[TamperScript] ' + this.constructor.name + ': parameter 2 should be an instance of LHSMenuWindow', lhsMenuWindow);
            this.#f_lhsMenuWindow = lhsMenuWindow;

            this.UPDATES_PAUSED = options.UPDATES_PAUSED;

            this.#f_container = document.createElement("div");
            this.#f_container.style =
                  "display: block; float: left; width: calc(100% - 16px);min-height:20px; background-color:" +
                  COLOUR.White +
                  ";border:2px solid;border-color: black;margin:8px;box-shadow: rgb(0 0 0 / 80%) 3px 4px 10px 0px;padding:0px;overflow:hidden;box-sizing: border-box;";
            if(parentContainer != null) parentContainer.appendChild(this.#f_container);
            $(this.#f_container).hover(function() {
                  $(this).css("box-shadow", "rgba(0, 0, 0, 1) 3px 4px 10px 0px");
            }, function() {
                  $(this).css("box-shadow", "rgba(0, 0, 0, 0.8) 3px 4px 10px 0px");
            });

            this.#f_grabHandle = document.createElement("div");
            this.#f_grabHandle.style = `display:block;width:24px;height:40px;background-color:${COLOUR.DarkGrey};padding:0px;margin:0px;float:left;`;
            this.#f_grabHandle.className = "sortableHandle";
            // Icon
            const icon = document.createElement('div');
            icon.textContent = '⋮⋮'; // vertical grip dots
            icon.style.fontSize = '20px';
            icon.style.lineHeight = '40px';
            icon.style.color = 'white';
            icon.style.textAlign = 'center';
            icon.style.marginTop = '0px';
            icon.style.pointerEvents = 'none'; // important for SortableJS

            this.#f_grabHandle.appendChild(icon);
            this.#f_container.appendChild(this.#f_grabHandle);

            this.#f_productNumberLabel = createButton(this.productNumber, "height:40px;margin:0px;background-color:" + this.backgroundColor + ";width:60px;font-size:10px;color:" + this.textColor + ";text-align:center;line-height:30px;border:1px solid " + this.backgroundColor + ";", () => {
                  let modal = new ModalSingleInput("Enter New Product Number", () => {
                        this.productNumber = modal.value;

                        this.UpdateFromFields();
                  });
                  modal.removeOnHide = true;
                  modal.value = this.productNumber;
                  PartCard.darkModal(modal, {width: 340, height: 190});
            }, this.#f_container);
            this.#f_productNumberLabel.classList.add("pc-no");

            this.#f_typeLabel = createText(this.#Type, "height:40px;margin:0px;background-color:" + this.#backgroundColor + ";width:150px;font-size:10px;color:" + this.#textColor + ";text-align:center;line-height:30px;position:relative;border:1px solid " + this.#backgroundColor + ";", this.#f_container);
            this.#f_typeLabel.classList.add("pc-name");

            this.#f_subscriptionNode = new TNode(this.#f_container,
                  {
                        nodeType: "subscriptionNode",
                        overrideCssStyle: {backgroundColor: "#469a8fff", height: '30px', width: '30px', margin: "4px", float: "left"},
                        canAcceptNodes: true,
                        icon: "https://raw.githubusercontent.com/Monshi10x/TamperScript/refs/heads/main/Images/Icon-Network.svg",
                        onAcceptDrop: ({node, target}) => {
                              for(let i = 0; i < this.#f_lhsMenuWindow.allMaterials.length; i++) {
                                    //1. Find the matching target element class
                                    if(target.getAttribute("data-subscription-id") == this.#f_lhsMenuWindow.allMaterials[i].ID) {
                                          //2. Ensure the target does not subscribe to this (circular)
                                          if(this.#f_lhsMenuWindow.allMaterials[i].isSubscribedTo(this)) {
                                                Toast.error("Circular Subscriptions not allowed", 4000);
                                                return;
                                          };

                                          return this.SubscribeTo(this.#f_lhsMenuWindow.allMaterials[i]);
                                    }
                              }
                        }
                  });
            this.#f_subscriptionNode.el.classList.add("TNodeAccept");
            this.#f_subscriptionNode.el.dataset.acceptTypes = "subscriptionNode";
            this.#f_subscriptionNode.el.dataset.subscriptionId = this.ID;

            this.#f_qty = createInput_Infield("Qty", 1, "width:80px;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, this.#f_container, true, 1);

            this.#f_pathLength = createInput_Infield("Path Length", null, "width:13%;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, this.#f_container, true, 100, {postfix: "mm"});
            CalculatedField.add(this.#f_pathLength);

            this.#f_shapeAreas = createInput_Infield("Shape Areas", null, "width:13%;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, this.#f_container, true, 100, {postfix: "m2"});
            CalculatedField.add(this.#f_shapeAreas);

            this.#f_totalBoundingRectAreas = createInput_Infield("Bounding Rect Areas", null, "width:15%;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, this.#f_container, true, 100, {postfix: "m2"});
            CalculatedField.add(this.#f_totalBoundingRectAreas);

            let settingsButton = createButton("", "width:40px;height:40px;margin:0px;margin-left:5px;margin-right:10px;font-size:20px;", () => {
                  this.#openSettingsModal();
            }, this.#f_container);
            settingsButton.innerHTML = MenuCard.iconHtml("sliders");
            settingsButton.title = "Settings";

            this.#f_deleteBtn = createIconButton(GM_getResourceURL("Icon_Bin"), "", "display: block; float: right; width: 35px;height:40px; border:none;padding:0px; color:white;min-height: 20px; margin: 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Red + ";", () => {this.Delete();}, this.#f_container);
            this.#f_deleteBtn.classList.add("pc-delete");

            this.#f_minimizeBtn = createButton("-", "display:block;float:right;width:35px;height:40px;border:none;padding:2px;margin:0px;", () => {this.toggleMinimize();}, this.#f_container);
            this.#f_minimizeBtn.classList.add("pc-min");
            this.Maximize();

            let f_container_fileChooser = createDivStyle5(null, "File", this.#f_container)[1];

            createText("Paste SVG code, choose a file, or start with a blank drawing", "width:100%;", f_container_fileChooser);

            this.#f_svgStringChooser = createTextarea("SVG Text", "", "width:calc(50% - 10px);box-sizing:border-box;", async () => {
                  if(this.#f_svgStringChooser.value == "") return;

                  this.#svgFileOriginal = this.#f_svgStringChooser.value;

                  await this.onFileChange();
            }, f_container_fileChooser);

            //already saved once as svgFile in getSerializedState(), which also refills this box on restore
            this.#f_svgStringChooser.setAttribute("data-serialization-skip", "true");

            this.#f_fileChooser = createFileChooserButton("", "margin:5px;min-height:40px;width:calc(50% - 10px);box-sizing:border-box;", async (fileContent) => {
                  if(!fileContent) return;

                  this.#svgFileOriginal = fileContent;

                  await this.onFileChange();
            }, f_container_fileChooser);
            this.#f_fileChooser.setAttribute("data-serialization-skip", "true");

            //Import scale: Auto reads it from the SVG (Illustrator Large Canvas files are 1/10 size). Only detectable when the SVG has
            //width/height - Illustrator's "Responsive" SVG option removes them, so pick x10 manually for those Large Canvas files.
            this.#f_importScale = createDropdown_Infield("Import Scale", 0, "width:calc(50% - 10px);box-sizing:border-box;margin:5px;", [
                  createDropdownOption("Auto (detect from SVG)", "auto"),
                  createDropdownOption("x1 (actual size)", "1"),
                  createDropdownOption("x10 (Illustrator Large Canvas)", "10")
            ], async () => {
                  this.#importScaleSetting = this.#f_importScale[1].value;
                  if(this.#svgFileOriginal) await this.onFileChange();
            }, f_container_fileChooser);
            this.#f_importStatus = createText("", "width:calc(50% - 10px);box-sizing:border-box;margin:5px;font-size:11px;color:" + COLOUR.DarkGrey + ";", f_container_fileChooser);

            this.#svg3dViewer = new ModalSVG3DViewer(f_container_fileChooser, {
                  svgTextProvider: () => this.#f_svgFile,
                  //letters made with a coil are as deep as it's wide (user rule)
                  depthProvider: () => this.subscribers.find(subscriber => subscriber instanceof Coil)?.returnDepth
            });

            this.#f_visualiserBtn = createIconButton("https://cdn.gorilladash.com/images/media/6195615/signarama-australia-searching-63ad3d8672602.png", "Visualiser", "width:calc(100% - 10px);display:none;height:40px;margin:5px;background-color:" + COLOUR.Orange + ";", () => this.#openVisualiser(), f_container_fileChooser, true);

            this.#styleFileBox(f_container_fileChooser);


            this.#f_setting_IncludeSizeInDescription = createCheckbox_Infield("Include Size(s) In Description", false, "width: 450px;", () => {
                  this.#includeSizeInDescription = this.#f_setting_IncludeSizeInDescription[1].checked;
            });

            let f_container_materialUsage = createDivStyle5(null, "Material Usage", this.#f_container)[1];

            ///method 1
            this.#f_sizeMethod1 = createCheckbox_Infield("Method 1 - Use Bounding Rect Areas", false, "width:300px;", () => {
                  this.UpdateFromFields();
            }, f_container_materialUsage);

            let icon_boundingArea = document.createElement('img');
            icon_boundingArea.src = GM_getResourceURL("Icon_BoundingArea");
            icon_boundingArea.style = "display:block;float:left;width:calc(100% - 20px);padding:10px;";
            this.#f_sizeMethod1[0].appendChild(icon_boundingArea);

            ///method 2
            this.#f_sizeMethod2 = createCheckbox_Infield("Method 2 - Use Shape Areas", false, "width:300px;", () => {
                  this.UpdateFromFields();
            }, f_container_materialUsage);

            let icon_shapeArea = document.createElement('img');
            icon_shapeArea.src = GM_getResourceURL("Icon_ShapeArea");
            icon_shapeArea.style = "display:block;float:left;width:calc(100% - 20px);padding:10px;";
            this.#f_sizeMethod2[0].appendChild(icon_shapeArea);

            ///method 3 (appended after methods 1/2 so saved menu states still map onto the same fields)
            this.#f_sizeMethod3 = createCheckbox_Infield("Method 3 - Nested (true shape)", true, "width:300px;", () => {
                  this.UpdateFromFields();
            }, f_container_materialUsage);
            this.#f_sizeMethod3[0].title = "Packs the real shapes onto the Sheet card's sheet (letters interlock, small parts go in holes). The Sheet charges full sheets, then a strip for the last one.";

            let icon_nested = document.createElement('img');
            icon_nested.src = GM_getResourceURL("Icon_Nested");
            icon_nested.style = "display:block;float:left;width:calc(100% - 20px);padding:10px;";
            this.#f_sizeMethod3[0].appendChild(icon_nested);

            checkboxesAddToSelectionGroup(true, this.#f_sizeMethod1, this.#f_sizeMethod2, this.#f_sizeMethod3);

            this.#buildNestSettings(f_container_materialUsage);
            this.#showMethod();

            //only for the cards that take their sizes from this one, so it isn't shown (user request). It keeps its place, which saved menus restore by
            const [f_outputSizes, f_container_outputSizes] = createDivStyle5(null, "Output Sizes", this.#f_container);
            f_outputSizes.style.display = "none";

            this.#f_width = createInput_Infield("Width", null, "width:20%;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, f_container_outputSizes, true, 100, {postfix: "mm"});
            setFieldDisabled(true, this.#f_width[1], this.#f_width[0]);

            this.#f_height = createInput_Infield("Height", null, "width:20%;margin:0px 5px;box-shadow:none;box-sizing: border-box;", () => {this.UpdateFromFields();}, f_container_outputSizes, true, 100, {postfix: "mm"});
            setFieldDisabled(true, this.#f_height[1], this.#f_height[0]);

            this.UpdateFromFields();
      }

      toggleMinimize() {
            if(this.#isMinimized) this.Maximize();
            else this.Minimize();
      }

      Maximize() {this.#setMinimized(false);}
      Minimize() {this.#setMinimized(true);}

      /** folded up, only its name and the row of figures show */
      #setMinimized(isMinimized) {
            this.#isMinimized = isMinimized;
            this.#f_container.classList.toggle("pc-closed", isMinimized);
            const label = isMinimized ? "Open" : "Collapse";
            this.#f_minimizeBtn.title = label;
            this.#f_minimizeBtn.setAttribute("aria-label", label + " SVG cutfile");
            this.#f_minimizeBtn.setAttribute("aria-expanded", String(!isMinimized));
      }

      get isMinimized() {return this.#isMinimized;}

      #openVisualiser() {
            try {
                  this.#f_visualiser = new ModalSVG("SVG", 100, () => {
                        this.UpdateFromFields();
                  }, this.#f_svgFile, this);
            } catch(error) {
                  console.error(error);
                  alert(error?.message || "Unable to open SVG visualiser.");
            }
      }

      /** nothing on the card yet, or over what's there once that's been confirmed: an empty drawing, opened to draw on */
      #startBlank() {
            if(!this.#hasShapes) return this.#openBlank();
            Toast.confirm("Start with a blank drawing? The shapes on this SVG cutfile card go.", {yesLabel: "Start blank", noLabel: "Keep them", type: "warn", duration: 0, position: "top-right", onYes: () => this.#openBlank()});
      }

      async #openBlank() {
            this.#f_svgStringChooser.value = "";
            this.#f_fileChooser.value = "";
            this.svgFile = SVGCutfile.#BLANK_SVG;
            await this.onFileChange();
            this.#openVisualiser();
      }

      #buildNestSettings(parent) {
            const saved = NestEngineClient.loadSettings();
            this.#f_nestContainer = createDiv("width:calc(100% - 20px);margin:5px 10px;", null, parent);
            this.#f_nestContainer.className = "pc-group";
            createText("Nesting (Method 3)", "width:100%;font-size:12px;font-weight:bold;", this.#f_nestContainer);
            this.#f_nestSpacing = createInput_Infield("Gap Between Parts", saved.spacing, "width:120px;", () => {this.UpdateFromFields();}, this.#f_nestContainer, true, 1, {postfix: "mm"});
            this.#f_nestMargin = createInput_Infield("Sheet Margin", saved.margin, "width:110px;", () => {this.UpdateFromFields();}, this.#f_nestContainer, true, 1, {postfix: "mm"});
            const rotationIndex = Math.max(0, NestEngineClient.rotationOptions.findIndex(([v]) => v === String(saved.rotation)));
            this.#f_nestRotation = createDropdown_Infield("Rotation", rotationIndex, "width:230px;", NestEngineClient.rotationOptions.map(([v, t]) => createDropdownOption(t, v)), () => {this.UpdateFromFields();}, this.#f_nestContainer);
            this.#f_nestLastSheet = createDropdown_Infield("Charge Last Sheet As", saved.lastSheet === "used" ? 1 : 0, "width:200px;", [createDropdownOption("Full sheet", "full"), createDropdownOption("Strip (used length)", "used")], () => {this.UpdateFromFields();}, this.#f_nestContainer);
            this.#f_nestBtn = createButton("Nest...", "width:120px;height:40px;margin:5px;", () => this.openNestModal(), this.#f_nestContainer);
            this.#f_nestBtn.classList.add("pc-nest");
            //cut lines (Method 1 for oversize parts) - appended last so saved menu states still map onto the fields above
            this.#f_nestCuts = createInput("Nest Cuts", "", "display:none;", () => {this.#updateCutsStatus(); this.UpdateFromFields();}, this.#f_nestContainer);
            this.#f_nestCutsStatus = createText("", "display:none;font-size:12px;margin:5px;", this.#f_nestContainer);
            this.#f_nestCutsClearBtn = createButton("Remove Cuts", "display:none;width:120px;height:30px;margin:5px;", () => this.setNestCuts({}), this.#f_nestContainer);
            //shape quantities / accuracy / search time from the Nest window (appended after the cut fields, for the same reason)
            this.#f_nestExtra = createInput("Nest Extra", "", "display:none;", () => {this.#updateQtyStatus(); this.UpdateFromFields();}, this.#f_nestContainer);
            this.#f_nestQtyStatus = createText("", "display:none;font-size:12px;margin:5px;", this.#f_nestContainer);
            this.#f_nestQtyResetBtn = createButton("Reset Shape Quantities", "display:none;width:180px;height:30px;margin:5px;", () => {
                  this.#setNestExtra({...this.#nestExtra, qty: {}});
                  this.UpdateFromFields();
            }, this.#f_nestContainer);
            //job sheet sizes from the cut window (appended last, for the same reason)
            this.#f_nestJobSheets = createInput("Nest Job Sheets", "", "display:none;", () => {this.#updateCutsStatus(); this.UpdateFromFields();}, this.#f_nestContainer);
      }

      /** other sheet sizes ticked for this job: [[width, height], ...] (mm) */
      get nestJobSheets() {
            try {
                  const sizes = JSON.parse(this.#f_nestJobSheets?.value || "[]");
                  return Array.isArray(sizes) ? sizes.filter(s => Array.isArray(s) && s[0] > 0 && s[1] > 0) : [];
            } catch(error) {
                  return [];
            }
      }

      setNestJobSheets(sizes) {
            const clean = (sizes || []).filter(s => Array.isArray(s) && s[0] > 0 && s[1] > 0).map(([w, h]) => [Math.round(w), Math.round(h)]);
            this.#f_nestJobSheets.value = clean.length ? JSON.stringify(clean) : "";
            this.#updateCutsStatus();
      }

      /** {qty: {"partId|shapeSignature": n}, resolution?, timeMs?} */
      get #nestExtra() {
            try {
                  const extra = JSON.parse(this.#f_nestExtra?.value || "{}");
                  return extra && typeof extra === "object" ? extra : {};
            } catch(error) {
                  return {};
            }
      }

      #setNestExtra(extra) {
            const clean = {};
            if(extra.qty && Object.keys(extra.qty).length) clean.qty = extra.qty;
            if(extra.resolution > 0) clean.resolution = extra.resolution;
            if(extra.timeMs > 0) clean.timeMs = extra.timeMs;
            if(extra.savedLayout) clean.savedLayout = extra.savedLayout;
            this.#f_nestExtra.value = Object.keys(clean).length ? JSON.stringify(clean) : "";
            this.#updateQtyStatus();
      }

      static #qtyKey(part) {return part.id + "|" + NestGeometry.shapeSignature(part);}

      #updateQtyStatus() {
            if(!this.#f_nestQtyStatus) return;
            const count = Object.keys(this.#nestExtra.qty || {}).length;
            setTextIfChanged(this.#f_nestQtyStatus, count ? count + " shape quantit" + (count === 1 ? "y" : "ies") + " changed in the Nest window" : "");
            setStyleIfChanged(this.#f_nestQtyStatus, "display", count ? "inline-block" : "none");
            setStyleIfChanged(this.#f_nestQtyResetBtn, "display", count ? "inline-block" : "none");
      }

      /**
       * Saves what the Nest window's Apply sets, so the Sheet card nests exactly what the window showed
       * (same request -> the cached result is reused, no re-nest).
       * @param {object} settings {spacing, margin, rotation, lastSheet, resolution, timeMs}
       * @param {{copies?: number, qtyOverrides?: object}} options qtyOverrides {partId: qty} (parts as getNestParts() returns them)
       */
      applyNestSettings(settings, options = {}) {
            $(this.#f_nestSpacing[1]).val(settings.spacing);
            $(this.#f_nestMargin[1]).val(settings.margin);
            //grain forces 0/180 in the window: keep the card's own rotation then (the Sheet applies grain itself)
            if(!options.keepRotation) dropdownSetSelectedValue(this.#f_nestRotation[1], settings.rotation);
            dropdownSetSelectedValue(this.#f_nestLastSheet[1], settings.lastSheet);
            if(options.copies > 0 && options.copies !== this.qty) $(this.#f_qty[1]).val(options.copies);

            const qty = {};
            const parts = this.getNestParts({originalQty: true}) || [];
            for(const part of parts) {
                  const value = options.qtyOverrides?.[part.id];
                  if(value == null || !(value >= 0)) continue;
                  if(Math.round(value) !== part.qty) qty[SVGCutfile.#qtyKey(part)] = Math.round(value);
            }
            const saved = NestEngineClient.defaultSettings;
            this.#setNestExtra({
                  qty,
                  resolution: Number(settings.resolution) !== saved.resolution ? Number(settings.resolution) : 0,
                  timeMs: Number(settings.timeMs) !== saved.timeMs ? Number(settings.timeMs) : 0
            });
            this.#setNestExtra({...this.#nestExtra, savedLayout: this.#layoutKey});
            if(!this.isNested) this.#f_sizeMethod3[1].click();
            else this.UpdateFromFields();
      }

      /** {shapeSignature: lines} cut lines for oversize parts */
      get nestCuts() {
            try {
                  const cuts = JSON.parse(this.#f_nestCuts?.value || "{}");
                  return cuts && typeof cuts === "object" ? cuts : {};
            } catch(error) {
                  return {};
            }
      }

      setNestCuts(cuts) {
            const clean = {};
            for(const [key, lines] of Object.entries(cuts || {})) if(Array.isArray(lines) && lines.length) clean[key] = lines;
            this.#f_nestCuts.value = Object.keys(clean).length ? JSON.stringify(clean) : "";
            this.#updateCutsStatus();
            this.UpdateFromFields();
      }

      #updateCutsStatus() {
            if(!this.#f_nestCutsStatus) return;
            const count = Object.keys(this.nestCuts).length;
            const jobSheets = this.nestJobSheets;
            const sheetsText = jobSheets.length ? "too-big pieces/shapes go on " + jobSheets.map(([w, h]) => w + "x" + h).join(" / ") : "";
            const text = count ? count + " oversize shape(s) cut into pieces for nesting" + (sheetsText ? " - " + sheetsText : "") : sheetsText ? "Sheet sizes for this job: " + sheetsText : "";
            setTextIfChanged(this.#f_nestCutsStatus, text);
            setStyleIfChanged(this.#f_nestCutsStatus, "display", text ? "inline-block" : "none");
            setStyleIfChanged(this.#f_nestCutsClearBtn, "display", count ? "inline-block" : "none");
      }

      get isNested() {return !!this.#f_sizeMethod3?.[1].checked;}

      /** Only the area the ticked method uses can be typed in, and the Nesting settings only show with Method 3. Its Nest button pulses until the layout has been saved */
      #showMethod() {
            if(!this.#f_nestContainer) return;
            const isBounding = this.#f_sizeMethod1[1].checked;
            [[this.#f_shapeAreas, isBounding], [this.#f_totalBoundingRectAreas, !isBounding]].forEach(([field, isOff]) => {
                  if(field[1].disabled !== isOff) setFieldDisabled(isOff, field[1], field[0]);
            });
            //the ticked one can't be unticked, only another one ticked
            [this.#f_sizeMethod1, this.#f_sizeMethod2, this.#f_sizeMethod3].forEach(([container, checkbox]) => setStyleIfChanged(container, "pointer-events", checkbox.checked ? "none" : "all"));
            setStyleIfChanged(this.#f_nestContainer, "display", this.isNested ? "block" : "none");
            const layout = this.isNested ? this.#layoutKey : "";
            this.#f_nestBtn.classList.toggle("pc-nestnow", !!layout && layout !== this.#nestExtra.savedLayout);
      }

      /** the file read once for the two below, because it can be long and this is asked for with every change */
      #lastRead = {svg: null, hash: "", hasShapes: false};
      get #readFile() {
            const svg = this.#f_svgFile || "";
            if(this.#lastRead.svg !== svg) this.#lastRead = {svg, hash: MenuStateSerializer.hashString(svg), hasShapes: this.#isValidSvgText(svg) && this.getNumberOfShapes().totalQty > 0};
            return this.#lastRead;
      }
      get #hasShapes() {return this.#readFile.hasShapes;}

      /** the shapes and the settings a layout is made from: another one means the saved layout is no longer this one. Empty without shapes */
      get #layoutKey() {
            if(!this.#hasShapes) return "";
            const {spacing, margin, rotation, lastSheet} = this.nestSettings;
            return MenuStateSerializer.hashString([this.#readFile.hash, this.qty, spacing, margin, rotation, lastSheet, this.#f_nestCuts.value, this.#f_nestJobSheets.value, JSON.stringify(this.#nestExtra.qty ?? {})].join("|"));
      }

      /** nesting settings for the engine (Sheet adds the sheet size and grain) */
      get nestSettings() {
            return {
                  spacing: zeroIfNaNNullBlank(this.#f_nestSpacing[1].value),
                  margin: zeroIfNaNNullBlank(this.#f_nestMargin[1].value),
                  rotation: this.#f_nestRotation[1].value,
                  lastSheet: this.#f_nestLastSheet[1].value,
                  resolution: this.#nestExtra.resolution || NestEngineClient.defaultSettings.resolution,
                  timeMs: this.#nestExtra.timeMs || NestEngineClient.defaultSettings.timeMs
            };
      }

      /**
       * NestGeometry parts of the current file, or null (no/invalid SVG).
       * Parts with stored cut lines are replaced by their pieces (options.uncut: the original parts), and quantities
       * changed in the Nest window are applied (options.originalQty: the file's quantities).
       */
      getNestParts(options = {}) {
            const parts = this.#getNestPartsCut(options);
            if(!parts || options.uncut || options.originalQty) return parts;
            const qty = this.#nestExtra.qty;
            if(!qty || !Object.keys(qty).length) return parts;
            return parts.map(part => {
                  const value = qty[SVGCutfile.#qtyKey(part)];
                  return value != null && value !== part.qty ? {...part, qty: value} : part;
            });
      }

      #getNestPartsCut(options = {}) {
            if(!this.#f_svgFile || !this.#isValidSvgText(this.#f_svgFile)) return null;
            let parts;
            try {
                  parts = NestGeometry.partsFromSvg(this.#f_svgFile).parts;
            } catch(error) {
                  console.warn("[TamperScript nesting] couldn't read shapes", error);
                  return null;
            }
            if(options.uncut) return parts;
            const cutsText = this.#f_nestCuts?.value || "";
            if(!cutsText) return parts;
            //cutting is slower than reading the file: cache by file + cuts
            const key = cutsText + "|" + this.#f_svgFile.length + "|" + parts.length;
            if(this.#nestPartsCache.key === key && this.#nestPartsCache.svg === this.#f_svgFile) return this.#nestPartsCache.parts;
            const cut = NestGeometry.applyCuts(parts, this.nestCuts);
            this.#nestPartsCache = {key, svg: this.#f_svgFile, parts: cut};
            return cut;
      }

      /**
       * Opens the cut-into-pieces modal for a part (a piece id like "p3c1" opens its original part "p3").
       * @param {string} partId
       * @param {{sheetW:number, sheetH:number, margin?:number, rotation?:string, onApplied?:function}} sheet the sheet the pieces must fit
       */
      openCutModal(partId, sheet) {
            const originalId = String(partId).replace(/c\d+$/, "");
            const part = (this.getNestParts({uncut: true}) || []).find(p => p.id === originalId);
            if(!part) return Toast.error("That shape is no longer in the SVG", 4000);
            if(!(sheet?.sheetW > 0 && sheet?.sheetH > 0)) return Toast.error("Choose a sheet first", 4000);
            const signature = NestGeometry.shapeSignature(part);
            const modal = new ModalNestCut("Cut Into Pieces - " + Math.round(part.widthMm) + " x " + Math.round(part.heightMm) + "mm shape" + (part.qty > 1 ? " (x" + part.qty + ")" : ""), {
                  part,
                  lines: this.nestCuts[signature] || null,
                  sheetW: sheet.sheetW,
                  sheetH: sheet.sheetH,
                  //other sizes of the Sheet card's material that can be ticked for the job
                  sheetSizes: this.#subscribedSheet()?.getJobSheetSizes?.() || [],
                  jobSheets: this.nestJobSheets,
                  margin: sheet.margin ?? this.nestSettings.margin,
                  rotation: sheet.rotation ?? this.nestSettings.rotation,
                  onApply: (lines, jobSheets) => {
                        const cuts = this.nestCuts;
                        if(lines.length) cuts[signature] = lines;
                        else delete cuts[signature];
                        if(jobSheets) this.setNestJobSheets(jobSheets);
                        this.setNestCuts(cuts);
                        if(lines.length) Toast.notify("Shape cut into " + NestGeometry.splitPart(part, lines).length + " pieces - re-nesting", 4000);
                        sheet.onApplied?.();
                  }
            });
            modal.removeOnHide = true;
            return modal;
      }

      /** glasses; on hover a glint sweeps across the lenses (CSS on .ts-lensglint) */
      static #ICON_VISUALISER = '<svg viewBox="0 0 32 32" aria-hidden="true">' +
            '<defs><clipPath id="tsVisualiserLenses"><rect x="3" y="11" width="11" height="9" rx="3.5"/><rect x="18" y="11" width="11" height="9" rx="3.5"/></clipPath></defs>' +
            '<g fill="rgba(93,146,246,.28)" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="11" width="11" height="9" rx="3.5"/><rect x="18" y="11" width="11" height="9" rx="3.5"/></g>' +
            '<path d="M14 14.6 Q16 12.6 18 14.6 M3.4 13.2 L1.2 10.4 M28.6 13.2 L30.8 10.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' +
            '<g clip-path="url(#tsVisualiserLenses)"><path class="ts-lensglint" d="M-4 24 L4 6 L7.5 6 L-0.5 24 Z M1.5 24 L9.5 6 L10.8 6 L2.8 24 Z" fill="#fff" opacity=".85"/></g></svg>';

      static #ICON_3D = '<svg viewBox="0 0 32 32" aria-hidden="true"><g class="ts-cube" stroke="#fff" stroke-width="1.4" stroke-linejoin="round">' +
            '<path d="M16 3 L28 9.5 L16 16 L4 9.5 Z" fill="#8fb6ff"/><path d="M4 9.5 L16 16 L16 29 L4 22.5 Z" fill="#3f78e0"/>' +
            '<path d="M28 9.5 L16 16 L16 29 L28 22.5 Z" fill="#245bc2"/></g>' +
            '<path class="ts-cube-axis" d="M16 16 L16 29 M16 16 L4 9.5 M16 16 L28 9.5" stroke="#fff" stroke-opacity=".35" stroke-width=".8" stroke-dasharray="1.5 1.5" fill="none"/></svg>';

      /** the File box in the dark style: chooser, SVG text, Import Scale, and Visualiser / 3D Viewer side by side */
      #styleFileBox(box) {
            box.classList.add("ts-svgfile");
            this.#f_svgStringChooser.classList.add("ts-textarea");
            this.#f_svgStringChooser.placeholder = "Paste SVG code here...";
            this.#f_fileChooser.classList.add("ts-file");
            this.#f_importScale[0].classList.add("ts-infield");
            this.#f_importStatus.classList.add("ts-status");
            const intro = box.firstElementChild;
            if(intro && intro.tagName === "P") intro.classList.add("ts-intro");

            //appended after every saved field, so the menu state's DOM paths don't move
            const row = document.createElement("div");
            row.className = "ts-viewrow";
            box.appendChild(row);
            const viewButton = (button, iconHtml, label) => {
                  if(!button) return;
                  const hidden = button.style.display === "none";
                  button.removeAttribute("style");
                  button.className = "ts-viewbtn";
                  button.innerHTML = '<span class="ts-viewicon">' + iconHtml + '</span><span class="ts-viewlabel">' + label + '</span>';
                  if(hidden) button.style.display = "none";
                  row.appendChild(button);
            };
            viewButton(this.#f_visualiserBtn, SVGCutfile.#ICON_VISUALISER, "Visualiser");
            viewButton(this.#svg3dViewer?.button, SVGCutfile.#ICON_3D, "3D Viewer");

            const blank = document.createElement("button");
            blank.type = "button";
            blank.className = "ts-blank";
            blank.innerHTML = MenuCard.iconHtml("artwork") + "Blank drawing";
            blank.title = "Start with an empty drawing and draw the shapes yourself";
            blank.addEventListener("click", () => this.#startBlank());
            box.append(blank);
      }

      /** the first subscribed Sheet card (its sheet size is used for nesting) */
      #subscribedSheet() {
            return this.subscribers.find(subscriber => subscriber instanceof Sheet) || null;
      }

      openNestModal() {
            const parts = this.getNestParts();
            if(!parts || !parts.length) return Toast.error("Load an SVG with closed shapes first", 4000);
            const options = {parts, copies: this.qty || 1, settings: this.nestSettings};
            const sheet = this.#subscribedSheet();
            const sheetInfo = sheet?.getNestSheetInfo?.();
            if(sheetInfo) {
                  options.sheetW = sheetInfo.width;
                  options.sheetH = sheetInfo.height;
                  options.lockSheet = true;
                  if(sheetInfo.hasGrain && options.settings.rotation !== "none") options.settings = {...options.settings, rotation: "flip"};
                  //shapes too big for the sheet: the Sheet card's larger sheet (Method 2)
                  //...or a size ticked for the job in the cut window (used even with Auto-pick off)
                  const jobSheets = this.nestJobSheets;
                  if(sheet.nestAutoPick || jobSheets.length) options.pickLargerSheet = (oversizeParts, settings) => sheet.pickLargerSheet(oversizeParts, settings, {jobSheets, tickedOnly: !sheet.nestAutoPick});
            }
            //...or cut them into pieces (Method 1); the modal reopens with the pieces
            let modal = null;
            options.onCutPart = (partId, sheetSize) => {
                  this.openCutModal(partId, {...sheetSize, onApplied: () => {
                        modal?.hide();
                        this.openNestModal();
                  }});
            };
            const grainForced = !!sheetInfo?.hasGrain;
            options.onApply = (settings, result, copies, qtyOverrides) => {
                  this.applyNestSettings(settings, {copies, qtyOverrides, keepRotation: grainForced && settings.rotation === "flip"});
            };
            modal = new ModalNest("Nest Shapes - SVG Cutfile", options);
            modal.removeOnHide = true;
      }

      #setImportScaleSetting(value) {
            this.#importScaleSetting = value;
            if(this.#f_importScale?.[1]) this.#f_importScale[1].value = value;
      }

      /** Cleans and scales the original file into #f_svgFile (see svg_normalizeImportedSvg). Invalid SVG -> #f_svgFile keeps the raw text so validation fails as before. */
      #normaliseOriginalSvg() {
            if(!this.#svgFileOriginal) {
                  this.#f_svgFile = this.#svgFileOriginal;
                  setTextIfChanged(this.#f_importStatus, "");
                  return;
            }
            try {
                  const result = svg_normalizeImportedSvg(this.#svgFileOriginal, {scale: this.#importScaleSetting});
                  this.#f_svgFile = result.svgText;
                  let statusText = "Scale: " + result.scaleSource;
                  if(result.scaleIsAmbiguous) statusText = "Scale: NOT CONFIRMED - " + result.scaleSource + ". Using x1 until you choose.";
                  setTextIfChanged(this.#f_importStatus, statusText + (result.notes.length ? " | " + result.notes.join(", ") : ""));
                  setStyleIfChanged(this.#f_importStatus, "color", result.scaleIsAmbiguous ? COLOUR.Red : COLOUR.DarkGrey);
                  if(result.scaleIsAmbiguous) this.#askWhichScaleIsRight(result);
            } catch(error) {
                  console.warn("[TamperScript] SVG import failed", error);
                  this.#f_svgFile = this.#svgFileOriginal;
                  setTextIfChanged(this.#f_importStatus, "Couldn't read this SVG: " + (error?.message || error));
            }
      }

      /**
       * The SVG has no size information, so an Illustrator Large Canvas file (stored at 1/10) looks exactly like a normal one.
       * Ask once per file instead of guessing - a 10x mistake goes straight into the quote. The answer becomes this card's
       * explicit Import Scale (saved with the menu state, so restoring doesn't ask again).
       */
      #askWhichScaleIsRight(result) {
            if(this.#scaleQuestionAskedFor === this.#svgFileOriginal) return;
            this.#scaleQuestionAskedFor = this.#svgFileOriginal;
            if(typeof Toast === "undefined" || typeof Toast.confirm !== "function" || !result.widthMm || !result.heightMm) return;

            const formatSize = (widthMm, heightMm) => {
                  const asText = (mm) => mm >= 1000 ? roundNumber(mm / 1000, 2) + " m" : Math.round(mm) + " mm";
                  return asText(widthMm) + " x " + asText(heightMm);
            };
            Toast.confirm("SVG Cutfile: this SVG has no size information (Illustrator \"Responsive\" SVG), so a Large Canvas file can't be detected. Which is its actual size?", {
                  yesLabel: formatSize(result.widthMm, result.heightMm) + " (x1)",
                  noLabel: formatSize(result.widthMm * 10, result.heightMm * 10) + " (x10 Large Canvas)",
                  type: "warn",
                  duration: 0,
                  position: "top-right",
                  // Cancel (x) leaves it at x1, and the import status keeps showing "Scale: NOT CONFIRMED".
                  closeButton: true,
                  onYes: async () => {
                        this.#setImportScaleSetting("1");
                        await this.onFileChange();
                  },
                  onNo: async () => {
                        this.#setImportScaleSetting("10");
                        await this.onFileChange();
                  }
            });
      }

      async onFileChange() {
            this.#normaliseOriginalSvg();
            const isValidSvg = this.#isValidSvgText(this.#f_svgFile);
            if(isValidSvg) {
                  $(this.#f_visualiserBtn).show();
                  this.#svg3dViewer?.setButtonVisible(true);
            } else {
                  $(this.#f_visualiserBtn).hide();
                  this.#svg3dViewer?.setButtonVisible(false);
                  CalculatedField.of(this.#f_pathLength).set(0, {hasChange: true});
                  CalculatedField.of(this.#f_shapeAreas).set(0, {hasChange: true});
                  CalculatedField.of(this.#f_totalBoundingRectAreas).set(0, {hasChange: true});
                  this.#overallSize = null;
                  this.#shapeAreas = 0;
                  this.#totalBoundingRectAreas = 0;
                  this.UpdateFromFields();
                  return;
            }

            CalculatedField.of(this.#f_pathLength).set(roundNumber(svg_getTotalPathLengths(svg_makeFromString(this.#f_svgFile)), 2), {hasChange: true});

            //Overall Size
            this.#overallSize = svg_getTotalSize(this.#f_svgFile, true);
            console.log(this.#overallSize);

            //path Area (web worker - async). If another load/scale change started meanwhile, this run's result is stale: drop it.
            const run = ++this.#fileChangeRun;
            let loader = new Loader(this.#f_shapeAreas[0]);
            const shapeAreas = await svg_getTotalPathArea_m2(this.#f_svgFile);
            loader.Delete();
            if(run !== this.#fileChangeRun) return;
            this.#shapeAreas = shapeAreas;
            CalculatedField.of(this.#f_shapeAreas).set(roundNumber(this.#shapeAreas, 4), {hasChange: true});

            //Bounding Rects
            let loader2 = new Loader(this.#f_totalBoundingRectAreas[0]);
            this.#totalBoundingRectAreas = svg_getTotalBoundingRectAreas_m2(this.#f_svgFile, yes);
            CalculatedField.of(this.#f_totalBoundingRectAreas).set(roundNumber(this.#totalBoundingRectAreas, 4), {hasChange: true});
            loader2.Delete();

            this.UpdateFromFields();
      }

      /*overrides*/UpdateFromFields() {
            this.#showMethod();
            super.UpdateFromFields();

            this.UpdateWH();
            this.UpdateDataForSubscribers();
            this.PushToSubscribers();
      }

      /** m²: the file's, or what the user typed over it */
      get #usedShapeAreas() {return CalculatedField.of(this.#f_shapeAreas).valueOr(this.#shapeAreas);}
      get #usedBoundingRectAreas() {return CalculatedField.of(this.#f_totalBoundingRectAreas).valueOr(this.#totalBoundingRectAreas);}

      UpdateWH() {
            //method 3 (nested) also uses shape areas here; the Sheet card nests the real shapes
            let useBoundingRectArea = this.#f_sizeMethod1[1].checked;
            const share = this.#getNestShare(), area = (useBoundingRectArea ? this.#usedBoundingRectAreas : this.#usedShapeAreas) * share.area / share.sets;

            const sqrtWidth = Math.sqrt(area * 1000000), sqrtHeight = sqrtWidth;

            this.#f_width[3]();//pause Callback
            this.#f_height[3]();//pause Callback
            $(this.#f_width[1]).val(zeroIfNaNNullBlank(roundNumber(sqrtWidth, 3))).change();
            $(this.#f_height[1]).val(zeroIfNaNNullBlank(roundNumber(sqrtHeight, 3))).change();
            this.#f_width[4]();//resume Callback
            this.#f_height[4]();//resume Callback
      }
      /**
       * @summary this.#dataForSubscribers = [{ qty, pathLength, shapeAreas, boundingRectAreas },...]
       */
      /**
       * How much more there is in a nested job than in the artwork alone: the quantities set in the Nest window, and the pieces of
       * shapes that have been cut into pieces. In proportion, so that figures that have been typed in still count.
       * @returns {{cutLength: number, outline: number, area: number, paths: number, sets: number}} times the artwork's own; paths =
       *   outlines and holes to add. outline is without the new edges where a shape has been cut into pieces. sets = the whole
       *   number of artworks nearest to it, so that every shape nested 3 times is the same as Qty 3 for the cards that go by size
       */
      #getNestShare() {
            const parts = this.isNested ? this.getNestParts() : null, original = parts?.length ? this.getNestParts({uncut: true}) : null;
            if(!original) return {cutLength: 1, outline: 1, area: 1, paths: 0, sets: 1};
            const before = NestGeometry.cutTotals(original), after = NestGeometry.cutTotals(parts);
            const share = (now, was) => was > 0 ? now / was : 1, area = share(after.area, before.area);
            return {
                  cutLength: share(after.length, before.length),
                  outline: share(NestGeometry.outlineLength(original, parts), before.length),
                  area,
                  paths: after.paths - before.paths,
                  sets: Math.max(1, Math.round(area))
            };
      }

      UpdateDataForSubscribers() {
            this.#dataForSubscribers = [];

            let overallWidthMM = zeroIfNaNNullBlank(this.#overallSize?.width);
            let overallHeightMM = zeroIfNaNNullBlank(this.#overallSize?.height);
            let pathLength = zeroIfNaNNullBlank(this.pathLength);
            let shapeAreas = zeroIfNaNNullBlank(this.#usedShapeAreas);
            let boundingRectAreas = zeroIfNaNNullBlank(this.#usedBoundingRectAreas);
            let pathQty = this.getNumberOfShapes();
            let numberOfSheets = zeroIfNaNNullBlank(this.qty);

            //Method 3: subscribers that can nest (Sheet) get the real shapes; the others keep using QWHD
            let nest = null;
            if(this.isNested) {
                  const parts = this.getNestParts();
                  if(parts && parts.length) nest = {parts, copies: zeroIfNaNNullBlank(this.qty), settings: this.nestSettings, jobSheets: this.nestJobSheets};
            }

            const share = this.#getNestShare();

            this.#dataForSubscribers.push({
                  nest: nest,
                  overallSize: this.#overallSize,
                  pathLength: pathLength,
                  //the card's own Qty. QWHD's also has the sets of a nested job in it (#getNestShare), and what's PerSet goes with that
                  copies: numberOfSheets,
                  //round every shape, for letter returns
                  outlineLengthPerSet: pathLength * share.outline / share.sets,
                  shapeAreas: shapeAreas,
                  //with the Nest window's quantities, for LEDs
                  shapeAreasPerSet: shapeAreas * share.area / share.sets,
                  boundingRectAreas: boundingRectAreas,
                  overallWidthMM: overallWidthMM,
                  overallHeightMM: overallHeightMM,
                  //every copy's, like the Sheet's
                  paintedArea: shapeAreas * share.area * numberOfSheets,
                  pathQty: pathQty,
                  //outer-most outlines only (install-template pounce cut-outs); worked out when a subscriber asks for them
                  getOuterMostShapes: () => this.outerMostShapes,
                  QWHD: this.getQWHD(),
                  cutData: {
                        cutPathLength: pathLength * share.cutLength * numberOfSheets,
                        numberOfCutPaths: Math.max(0, ((pathQty.totalQty || 0) + share.paths) * numberOfSheets),
                        numberOfSheets: numberOfSheets,
                        lengthOfGroovesToCut: 0,
                        numberOfGroovePaths: 0,
                        numberOfPenStrokes: 0,
                        penStrokeLength: 100,
                        shapeAreas: shapeAreas,
                        boundingRectAreas: boundingRectAreas,
                        overallWidthMM: overallWidthMM,
                        overallHeightMM: overallHeightMM
                  }
            });

            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
      }

      /** the outer-most outlines of the artwork (NestGeometry.outerMostShapes, cached per file) */
      get outerMostShapes() {
            return NestGeometry.outerMostShapes(this.#f_svgFile || "");
      }

      getNumberOfShapes() {
            if(!this.#f_svgFile) return 0;
            return svg_getPathQty(this.#f_svgFile);
      }

      getQWHD() {
            let qty = zeroIfNaNNullBlank(this.qty) * this.#getNestShare().sets;
            let width = zeroIfNaNNullBlank(this.#f_width[1].value);
            let height = zeroIfNaNNullBlank(this.#f_height[1].value);
            let depth = 0;

            return new QWHD(qty, width, height, depth);
      }

      #isValidSvgText(svgText) {
            if(!svgText) return false;
            const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
            if(parsed.querySelector("parsererror")) return false;
            const root = parsed.documentElement;
            return root && root.tagName && root.tagName.toLowerCase() === "svg";
      }

      #openSettingsModal() {
            let modal = new Modal("Settings", () => { });
            modal.removeOnHide = true;
            PartCard.darkModal(modal, {width: 460, height: 240});
            modal.addBodyElement(this.#f_setting_IncludeSizeInDescription[0]);
            modal.addFooterElement(createButton("Ok", "width:100px;float:right;", () => {modal.hide();}));
      }

      /**
       * @CorebridgeCreate
       */
      async Create(productNo, partIndex) {
            await AddPart("No Cost Part", productNo);
            partIndex++;
            await setPartDescription(productNo, partIndex, "CODE [Automatic]");
            partIndex = await setPartNotes(productNo, partIndex, this.#f_svgFile);
            await savePart(productNo, partIndex);
            return partIndex;
      }

      getSerializedState() {
            //the original file + chosen scale (the normalised version is rebuilt on restore - same result, half the stored size)
            return {
                  svgFile: this.#svgFileOriginal || "",
                  importScale: this.#importScaleSetting,
                  includeSizeInDescription: this.#includeSizeInDescription,
                  shapeAreas: this.#shapeAreas || 0,
                  totalBoundingRectAreas: this.#totalBoundingRectAreas || 0,
                  overallSize: this.#overallSize || null
            };
      }

      async applySerializedState(state = {}) {
            //saves from before there was a Method 3, which is ticked to start with
            if(this.isNested && (this.#f_sizeMethod1[1].checked || this.#f_sizeMethod2[1].checked)) this.#f_sizeMethod3[1].checked = false;
            //svgFile = the original file; importScale is missing in older saves (-> Auto)
            if(typeof state.svgFile === "string") {
                  this.#svgFileOriginal = state.svgFile;
                  this.#setImportScaleSetting(typeof state.importScale === "string" ? state.importScale : "auto");
                  this.#f_svgStringChooser.value = state.svgFile;
                  await this.onFileChange();
            }

            if(typeof state.includeSizeInDescription === "boolean") {
                  this.#includeSizeInDescription = state.includeSizeInDescription;
                  this.#f_setting_IncludeSizeInDescription[1].checked = state.includeSizeInDescription;
            }
      }

      Description() {
            return "";
      }
      /**
      * @DeleteThis
      */
      Delete() {
            super.Delete();
            this.#f_lhsMenuWindow.DeleteMaterial(this);
            deleteElement(this.#f_container);
      }
}
