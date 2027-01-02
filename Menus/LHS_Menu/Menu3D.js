class Menu3D extends LHSMenuWindow {

      /** @ViewMode */
      #viewMode;
      /** puts it back on the Cards view */
      #showCards;
      #groupMaterialDuringPartCreation;
      #numProducts = 0;
      #creationOrder = [ProductDetails, Size, SVGCutfile, Coil, Sheet, FrameSubscribable, LED, Transformer, Painting, PowdercoatSubscribable, DirectPrint, Vinyl, Laminate, AppTaping, HandTrimming, PrintMounting, Finishing, ProductionSubscribable, ArtworkSubscribable, InstallSubscribable];


      /** @QuickTemplate */
      addQuickTemplateBtn;
      /**
       * @Size
       */
      #sizeContainer;
      addSizeBtn;
      #sizeArray = [];
      /**
       * @Sheet
       */
      #sheetContainer;
      addSheetBtn;
      /**
       * @Vinyl
       */
      #vinylContainer;
      addVinylBtn;
      /**
       * @Laminate
       */
      #laminateContainer;
      addLaminateBtn;
      /**
       * @AppTape
       */
      #appTapingContainer;
      #appTapingBtn;
      /**
       * @HandTrimming
       */
      #handTrimmingContainer;
      addHandTrimmingBtn;
      /**
       * @PrintMounting
       */
      #printMountingContainer;
      #printMountingBtn;
      /**
       * @Production
       */
      #production;
      #productionContainer;
      addProductionBtn;
      /**
       * @Artwork
       */
      #artwork;
      #artworkContainer;
      addArtworkBtn;
      /**
       * @Install
       */
      #install;
      #installContainer;
      addInstallBtn;
      /**
       * @AllMaterialsArray
       */
      #allMaterials = new ObjectArray();
      get allMaterials() {return this.#allMaterials;};

      #containers = [];
      #productContainers = [];

      #subscriptionTree;
      get subscriptionTree() {
            return {
                  ProductDetails: [],
                  Size: [],
                  Coil: [],
                  Sheet: [Size],
                  FrameSubscribable: [Size],
                  LED: [],
                  Transformer: [],
                  Painting: [],
                  PowdercoatSubscribable: [FrameSubscribable],
                  DirectPrint: [Sheet],
                  Vinyl: [Sheet],
                  Laminate: [Vinyl],
                  AppTaping: [Vinyl],
                  HandTrimming: [Vinyl],
                  PrintMounting: [Sheet],
                  ProductionSubscribable: [Sheet, FrameSubscribable],
                  ArtworkSubscribable: [Size],
                  InstallSubscribable: [Sheet]
            };
      }

      quickTemplates = [
            {name: "10mm Push-through Box", label: "Push-\nthrough", icon: '<rect width="20" height="18" x="2" y="3" rx="1.5"/><path d="m8 17 4-10 4 10M9.5 13.500h5"/>', img: GM_getResourceURL("Image_Template3DPushThrough")},
            {name: "3D Non-lit Letters", label: "3D\nnon-lit", icon: '<path d="M3 20 9 6l6 14M5.5 15h7M9 6l5-2.5 6.5 14L15 20"/>', img: GM_getResourceURL("Image_Template3DNonLit")},
            {name: "3D Front-lit Letters", label: "Front-lit", icon: '<path d="m6 21 6-13 6 13M8.5 16h7M12 1.500V4M4.5 4l1.7 1.700M19.5 4l-1.7 1.700M1.5 11.500H4M20 11.500h2.5"/>', img: GM_getResourceURL("Image_Template3DFrontLit")},
            {name: "3D Halo-lit Letters", label: "Halo-lit", icon: '<path d="m8 17 4-10 4 10M9.5 13.500h5"/><circle cx="12" cy="12" r="10" stroke-dasharray="3 2.3"/>', img: GM_getResourceURL("Image_Template3DHaloLit")},
            {name: "3D 10mm Acrylic Letters", label: "10mm\nacrylic", symbol: "10", img: GM_getResourceURL("Image_Template3DAcrylic10")},
            {name: "3D 20mm Acrylic Letters", label: "20mm\nacrylic", symbol: "20", img: GM_getResourceURL("Image_Template3DAcrylic20")},
            {name: "2D Cut ACM Letters", label: "Cut ACM", icon: '<path d="M6 19 12 5l6 14M8.5 14h7"/>', img: GM_getResourceURL("Image_Template3DCutACM")},
            {name: "2D Cut ACM Letters With Vinyl", label: "Cut ACM\n+ vinyl", icon: '<path d="M3 19 9 5l6 14M5.5 14h7M19 5.500v7M15.5 9h7"/>', img: GM_getResourceURL("Image_Template3DCutACMVinyl")}
      ];


      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);

            this.page1 = this.getPage(0);

            document.addEventListener("loadedPredefinedParts", () => {
                  Material.removeGroupMaterialCheckboxesOutsideSettings();
                  const {templates, viewMode, showCards} = PartCard.addToolbar(this, {
                        templates: this.quickTemplates,
                        onTemplate: () => this.addQuickTemplate(),
                        onViewMode: () => this.updateViewMode(),
                        onOpenAll: () => this.toggleAllOpen(),
                        onCloseAll: () => this.toggleAllClosed(),
                        onSettings: () => this.#openSettingsModal(),
                        classTypes: this.#creationOrder,
                        onAdd: (classType, productNumber) => {
                              const added = this.addBlank(classType, this.page1, {productNumber});
                              this.updateViewMode();
                              return added;
                        },
                        onDeleteProduct: productNumber => this.DeleteProduct(productNumber)
                  });
                  this.addQuickTemplateBtn = templates;
                  this.#viewMode = viewMode;
                  this.#showCards = showCards;
            });

            this.useDarkLook();
            //otherwise what's typed only counts once the field is left
            this.catchEnter(field => field.dispatchEvent(new Event("change", {bubbles: true})));
            this.footer.innerHTML = `<button type="button" class="ld-action ld-primary">${MenuCard.iconHtml("plus")}Create product</button>`;
            this.footer.firstElementChild.addEventListener("click", () => this.CreateProduct(this));
      }

      getSerializationMenuType() {
            return "menu3d";
      }

      async buildSerializablePayload() {
            const classNameToIndex = new Map();
            const serializedItems = [];
            for(let index = 0; index < this.#allMaterials.length; index++) {
                  const item = this.#allMaterials[index];
                  classNameToIndex.set(item, index);
                  serializedItems.push({
                        serializedId: "item-" + index,
                        className: item.constructor?.name || "",
                        productNumber: item.productNumber,
                        typeLabel: item.typeLabel?.innerText || item.Type || "",
                        mapPlace: item.mapPlace,
                        itemUiState: await MenuStateSerializer.captureUiState(item.container),
                        itemState: typeof item.getSerializedState === "function" ? item.getSerializedState() : null
                  });
            }

            for(let i = 0; i < this.#allMaterials.length; i++) {
                  const item = this.#allMaterials[i];
                  serializedItems[i].subscriptionRefs = (item.subscriptions || [])
                        .map((subscription) => classNameToIndex.get(subscription))
                        .filter((subscriptionIndex) => Number.isInteger(subscriptionIndex))
                        .map((subscriptionIndex) => "item-" + subscriptionIndex);
            }

            return {
                  ...await super.buildSerializablePayload(),
                  uiState: [], //never read when a 3D drawing is restored (each item saves its own fields) - must stay after ...super
                  viewMode: this.#viewMode?.[1]?.value || null,
                  groupMaterialDuringPartCreation: Material.groupMaterialDuringPartCreation,
                  items: serializedItems
            };
      }

      applySerializedPayload(payload = {}) {
            this.#restoreSerializedItems(payload);
            this.#applyWindowPayload(payload);
      }

      #restoreSerializedItems(payload = {}) {
            if(!Array.isArray(payload.items)) return;

            this.#clearSerializedItems();

            const classLookup = this.#getSerializableClassLookup();
            const restoredItemsById = new Map();
            let maxProductNumber = 0;

            for(let i = 0; i < payload.items.length; i++) {
                  const itemData = payload.items[i];
                  const classType = classLookup[itemData.className];
                  if(!classType) continue;

                  const newItem = PartCard.dress(new classType(this.page1, this));
                  if(Number.isFinite(itemData.productNumber)) {
                        newItem.productNumber = itemData.productNumber;
                        maxProductNumber = Math.max(maxProductNumber, itemData.productNumber);
                  }
                  if(itemData.mapPlace) newItem.mapPlace = itemData.mapPlace;
                  if(itemData.typeLabel && newItem.typeLabel) {
                        newItem.typeLabel.innerText = itemData.typeLabel;
                  }

                  this.#allMaterials.push(newItem);
                  restoredItemsById.set(itemData.serializedId, newItem);
            }

            this.#numProducts = maxProductNumber;

            for(let i = 0; i < payload.items.length; i++) {
                  const itemData = payload.items[i];
                  const restoredItem = restoredItemsById.get(itemData.serializedId);
                  if(!restoredItem || !Array.isArray(itemData.subscriptionRefs)) continue;

                  for(let s = 0; s < itemData.subscriptionRefs.length; s++) {
                        const parentItem = restoredItemsById.get(itemData.subscriptionRefs[s]);
                        if(parentItem) restoredItem.SubscribeTo(parentItem);
                  }
            }

            if(payload.viewMode && this.#viewMode?.[1]) {
                  this.#viewMode[1].value = payload.viewMode;
            }

            this.updateViewMode();

            for(let i = 0; i < payload.items.length; i++) {
                  const itemData = payload.items[i];
                  const restoredItem = restoredItemsById.get(itemData.serializedId);
                  if(!restoredItem || !Array.isArray(itemData.itemUiState)) continue;
                  MenuStateSerializer.applyUiState(restoredItem.container, itemData.itemUiState);
            }

            for(let i = 0; i < payload.items.length; i++) {
                  const itemData = payload.items[i];
                  const restoredItem = restoredItemsById.get(itemData.serializedId);
                  if(!restoredItem || !itemData.itemState || typeof restoredItem.applySerializedState !== "function") continue;
                  restoredItem.applySerializedState(itemData.itemState);
            }
      }

      #clearSerializedItems() {
            while(this.#allMaterials.length > 0) {
                  this.#allMaterials[0].Delete();
            }
            this.#numProducts = 0;
      }

      #getSerializableClassLookup() {
            return {
                  ProductDetails,
                  Size,
                  SVGCutfile,
                  Coil,
                  Sheet,
                  FrameSubscribable,
                  LED,
                  Transformer,
                  Painting,
                  PowdercoatSubscribable,
                  DirectPrint,
                  Vinyl,
                  Laminate,
                  AppTaping,
                  HandTrimming,
                  PrintMounting,
                  Finishing,
                  ProductionSubscribable,
                  ArtworkSubscribable,
                  InstallSubscribable
            };
      }

      #applyWindowPayload(payload = {}) {
            if(typeof payload.groupMaterialDuringPartCreation === "boolean") {
                  Material.groupMaterialDuringPartCreation = payload.groupMaterialDuringPartCreation;
            }
            if(payload.containerRect) {
                  this.restorePosition(payload.containerRect);
            }

            if(Number.isInteger(payload.currentPageIndex)) {
                  this.jumpToPage(payload.currentPageIndex);
            }
      }

      #openSettingsModal() {
            Material.removeGroupMaterialCheckboxesOutsideSettings();
            let modal = new Modal("Settings", () => { });
            modal.removeOnHide = true;
            PartCard.darkModal(modal, {width: 460, height: 210});
            let groupMaterialDuringPartCreation = createCheckbox_Infield("Group material during part creation", Material.groupMaterialDuringPartCreation, "width:450px;", () => {
                  Material.groupMaterialDuringPartCreation = groupMaterialDuringPartCreation[1].checked;
            }, modal.getBodyElement());
            modal.addFooterElement(createButton("Ok", "width:100px;float:right;", () => {modal.hide();}));
      }

      addQuickTemplate() {
            this.#numProducts++;

            let productDetails = null;
            let size = null;
            let svgCutfile = null;
            let sheet = null;
            let coil = null;
            let led = null;
            let transformer = null;
            let vinyl = null;
            let laminate = null;
            let appTape = null;
            let handTrimming = null;
            let printMounting = null;
            let finishing = null;
            let painting = null;
            let production = null;
            let artwork = null;
            let install = null;

            switch(this.addQuickTemplateBtn.value) {
                  case "3D Non-lit Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D Fabricated Non-lit Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);

                        coil = this.add(Coil, this.page1, [SVGCutfile]);

                        production = this.add(ProductionSubscribable, this.page1, [Coil], {
                              propertiesToAssign: {
                                    typeLabel: "LASER WELD PRODUCTION"
                              }
                        });
                        production.showRequiresInputTag(true);

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Stainless",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Stainless - (sqm) - 2440x1220x1.2 2B (Vulcan)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "STAINLESS SHEET"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Stainless", thickness: "1.2", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Foamed PVC",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Foamed PVC - (sqm) - 2440x1220x10 Matte White (Signex Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "CELUKA SHEET"
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "Foamed PVC", thickness: "10", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE",
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});

                        painting = this.add(Painting, this.page1, [SVGCutfile, Coil], {
                              propertiesToAssign: {
                                    formula: "Fabricated NON-LIT Letters",
                                    numberOfCoats: "x3 (2K for Raw Metals Alum/Steel/Stainless...)"
                              }
                        });

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "3D Front-lit Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D Fabricated Front-lit Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);

                        coil = this.add(Coil, this.page1, [SVGCutfile]);

                        production = this.add(ProductionSubscribable, this.page1, [Coil], {
                              propertiesToAssign: {
                                    typeLabel: "LASER WELD PRODUCTION"
                              }
                        });
                        production.showRequiresInputTag(true);

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Stainless",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Stainless - (sqm) - 2440x1220x1.2 2B (Vulcan)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "STAINLESS SHEET"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Stainless", thickness: "1.2", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Acrylic - (sqm) - Opal 2440x1220x10 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "OPAL FACE SHEET"
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "Acrylic", thickness: "10", profile: "Opal Cut Through And Rebate", quality: "Good Quality"});


                        led = this.add(LED, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    formula: "3D Letters 100D - 200 per m2",
                                    material: "LED Module - 6500K 1.08W 5yr 175deg 12V"
                              }
                        });

                        sheet = this.add(Sheet, this.page1, [svgCutfile, led], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x2x0.15 White Satin/White Gloss (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    typeLabel: "ACM for LEDs",
                                    sheetPerimeterIsCut: false
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "ACM", thickness: "2", profile: "Cut Through", quality: "Fast"});

                        transformer = this.add(Transformer, this.page1, [LED]);

                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE"
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});


                        painting = this.add(Painting, this.page1, [SVGCutfile, Coil], {
                              propertiesToAssign: {
                                    formula: "Fabricated FRONT-LIT Letters",
                                    numberOfCoats: "x3 (2K for Raw Metals Alum/Steel/Stainless...)"
                              }
                        });

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "3D Halo-lit Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D Fabricated Halo-lit Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);

                        coil = this.add(Coil, this.page1, [SVGCutfile]);

                        production = this.add(ProductionSubscribable, this.page1, [Coil], {
                              propertiesToAssign: {
                                    typeLabel: "LASER WELD PRODUCTION"
                              }
                        });
                        production.showRequiresInputTag(true);

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Stainless",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Stainless - (sqm) - 2440x1220x1.2 2B (Vulcan)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "STAINLESS SHEET"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Stainless", thickness: "1.2", profile: "Cut Through", quality: "Good Quality"});


                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Acrylic - (sqm) - Opal 2440x1220x10 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "OPAL BACK SHEET"
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "Acrylic", thickness: "10", profile: "Opal Cut Through And Rebate", quality: "Good Quality"});

                        led = this.add(LED, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    formula: "3D Letters 100D - 200 per m2",
                                    material: "LED Module - 6500K 1.08W 5yr 175deg 12V"
                              }
                        });

                        sheet = this.add(Sheet, this.page1, [svgCutfile, led], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x2x0.15 White Satin/White Gloss (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    typeLabel: "ACM for LEDs",
                                    sheetPerimeterIsCut: false
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "ACM", thickness: "2", profile: "Cut Through", quality: "Fast"});

                        transformer = this.add(Transformer, this.page1, [LED]);

                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE",
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});


                        painting = this.add(Painting, this.page1, [SVGCutfile, Coil], {
                              propertiesToAssign: {
                                    formula: "Fabricated BACK-LIT Letters",
                                    numberOfCoats: "x3 (2K for Raw Metals Alum/Steel/Stainless...)"
                              }
                        });

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "3D 10mm Acrylic Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D 10mm Acrylic Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);


                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    thickness: "10",
                                    sheetMaterial: "Acrylic - (sqm) - White/Black 2440x1220x10 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    preferredCuttingMachine: "laser",
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "ACRYLIC SHEET"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Acrylic", thickness: "10", profile: "Cut Through", quality: "Glossy Edge"});


                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE"
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});


                        painting = this.add(Painting, this.page1, [SVGCutfile, Coil], {
                              propertiesToAssign: {
                                    formula: "10-20mmD Letters",
                                    numberOfCoats: "x2 (2K for Acrylic/ACM)"
                              }
                        });

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "3D 20mm Acrylic Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D 20mm Acrylic Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);


                        sheet = this.add(Sheet, this.page1, [SVGCutfile], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    thickness: "20",
                                    sheetMaterial: "Acrylic - (sqm) - White/Black 2440x1220x20 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    preferredCuttingMachine: "laser",
                                    sheetPerimeterIsCut: false,
                                    typeLabel: "ACRYLIC SHEET"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Acrylic", thickness: "20", profile: "Cut Through", quality: "Glossy Edge"});


                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE"
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});


                        painting = this.add(Painting, this.page1, [SVGCutfile, Coil], {
                              propertiesToAssign: {
                                    formula: "10-20mmD Letters",
                                    numberOfCoats: "x2 (2K for Acrylic/ACM)"
                              }
                        });

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "2D Cut ACM Letters":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "2D Cut ACM Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);

                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    thickness: "3x0.21",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x3x0.21 White Satin/Gloss (Mulfords)",
                                    preferredCuttingMachine: "router",
                                    sheetPerimeterIsCut: false,
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    typeLabel: "ACM SHEET"
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "ACM", thickness: "3", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE"
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});


                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "2D Cut ACM Letters With Vinyl":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "2D Cut ACM Letters"
                              }
                        });

                        svgCutfile = this.add(SVGCutfile, this.page1, []);

                        let acmSheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    thickness: "3x0.21",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x3x0.21 White Satin/Gloss (Mulfords)",
                                    preferredCuttingMachine: "router",
                                    sheetPerimeterIsCut: false,
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    typeLabel: "ACM SHEET"
                              }
                        });
                        acmSheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "ACM", thickness: "3", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [svgCutfile], {
                              propertiesToAssign: {
                                    material: "Corflute",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Corflute - (sqm) - 2440x1220x3 Matte White (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    useOverallSVGSize: true,
                                    pounce: true,
                                    typeLabel: "CORFLUTE POUNCE"
                              }
                        });
                        sheet.setLaserCutProfile({material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Corflute", thickness: "3", profile: "Cut Through", quality: "Good Quality"});

                        vinyl = this.add(Vinyl, this.page1, [acmSheet], {
                              propertiesToAssign: {
                                    bleedDropdown: "ACM",
                                    rollWidth: 1600
                              },
                        });
                        laminate = this.add(Laminate, this.page1, [Vinyl]);
                        printMounting = this.add(PrintMounting, this.page1, [Sheet]);

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  case "10mm Push-through Box":
                        productDetails = this.add(ProductDetails, this.page1, [], {
                              propertiesToAssign: {
                                    productName: "3D Fabricated Non-lit Letters"
                              }
                        });
                        let svgCutfile_lettersOnly = this.add(SVGCutfile, this.page1, [], {
                              propertiesToAssign: {
                                    typeLabel: "SVG Letters Only"
                              }
                        });
                        let svgCutfile_lettersWithVinyl = this.add(SVGCutfile, this.page1, [], {
                              propertiesToAssign: {
                                    typeLabel: "Letters with Vinyl"
                              }
                        });
                        let svgCutfile_sheetWithLetterCutout = this.add(SVGCutfile, this.page1, [], {
                              propertiesToAssign: {
                                    typeLabel: "Sheet with Letter Cut-outs"
                              }
                        });

                        sheet = this.add(Sheet, this.page1, [svgCutfile_lettersOnly], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Acrylic - (sqm) - Opal 2440x1220x10 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    preferredCuttingMachine: "laser",
                                    typeLabel: "10mm OPAL ACRYLIC"
                              }
                        });
                        sheet.addStaticLaserRow("pathLength", "numberOfPaths", {material: "Acrylic", thickness: "10", profile: "Cut Through", quality: "Good Quality"});

                        vinyl = this.add(Vinyl, this.page1, [svgCutfile_lettersWithVinyl], {
                              propertiesToAssign: {
                                    bleedDropdown: "ACM",
                                    material: "Vinyl - Translucent Cast Colours (Avery 5500) - 6-8 yrs",
                                    rollWidth: 1230
                              },
                        });

                        sheet = this.add(Sheet, this.page1, [svgCutfile_lettersOnly], {
                              propertiesToAssign: {
                                    material: "Acrylic",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "Acrylic - (sqm) - Opal 2440x1220x3 (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    useOverallSVGSize: true,
                                    preferredCuttingMachine: "laser",
                                    typeLabel: "3mm OPAL ACRYLIC"
                              }
                        });
                        sheet.addStaticLaserRow("boundingPerimeter", "1", {material: "Acrylic", thickness: "4.5", profile: "Cut Through", quality: "Good Quality"});

                        sheet = this.add(Sheet, this.page1, [svgCutfile_sheetWithLetterCutout], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x3x0.21 White Satin/Gloss (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    sheetPerimeterIsCut: false,
                                    useOverallSVGSize: true,
                                    preferredCuttingMachine: "router",
                                    typeLabel: "ACM Folded Sheet"
                              }
                        });
                        sheet.addStaticLaserRow("boundingPerimeter", "1", {material: "Acrylic", thickness: "4.5", profile: "Cut Through", quality: "Good Quality"});

                        led = this.add(LED, this.page1, [svgCutfile_lettersOnly], {
                              propertiesToAssign: {
                                    formula: "3D Letters 100D - 200 per m2",
                                    material: "LED Module - 6500K 1.08W 5yr 175deg 12V"
                              }
                        });
                        led.showRequiresInputTag(true);

                        sheet = this.add(Sheet, this.page1, [svgCutfile_sheetWithLetterCutout, led], {
                              propertiesToAssign: {
                                    material: "ACM",
                                    sheetSize: "2440x1220",
                                    sheetMaterial: "ACM - (sqm) - 2440x1220x2x0.15 White Satin/White Gloss (Mulfords)",
                                    joinMethod: Sheet.joinMethod["Full Sheet + Offcut"],
                                    typeLabel: "ACM for LEDs",
                                    sheetPerimeterIsCut: false,
                                    useOverallSVGSize: true,
                              }
                        });
                        sheet.addStaticRouterRow("pathLength", "numberOfPaths", {material: "ACM", thickness: "2", profile: "Cut Through", quality: "Fast"});

                        transformer = this.add(Transformer, this.page1, [LED]);

                        production = this.add(ProductionSubscribable, this.page1, [Coil], {
                              propertiesToAssign: {
                                    typeLabel: "Assembly"
                              }
                        });
                        production.showRequiresInputTag(true);

                        artwork = this.add(ArtworkSubscribable, this.page1, [SVGCutfile]);
                        artwork.artworkItem.artworkTime = 60;
                        install = this.add(InstallSubscribable, this.page1, [Sheet]);
                        break;
                  default:
                        break;
            }
            this.updateViewMode();
      }

      add(classType, container, subscribeTo = [], options = {
            UPDATES_PAUSED: true,
            propertiesToAssign: {
                  //material: "ACM",
                  //sheetSize: "2440x1220",
                  //sheetMaterial: "ACM - (sqm) - 2440x1220x3x0.21 Primer/Primer (Mulfords)",
                  //typeLabel: "ACM SHEET"
            },
            itemUpdateOnCompletion: true
      }) {
            let newItem = PartCard.dress(new classType(container, this, options));
            newItem.productNumber = this.getProductNumber();

            Object.assign(newItem, options.propertiesToAssign);

            for(let sub of subscribeTo) {
                  if(typeof sub === 'function') {
                        // It’s a class (subscribe to last created of that type)
                        for(let i = this.#allMaterials.length - 1; i >= 0; i--) {
                              if(this.#allMaterials[i].constructor.name === sub.name) {
                                    newItem.SubscribeTo(this.#allMaterials[i]);
                                    break;
                              }
                        }
                  } else if(typeof sub === 'object' && sub !== null) {
                        // It’s an object instance (subscribe directly)
                        newItem.SubscribeTo(sub);
                  } else {
                        console.warn('Unknown subscription type:', sub);
                  }
            }

            if(options.itemUpdateOnCompletion) {
                  newItem.UPDATES_PAUSED = false;
                  newItem.UpdateFromFields();
            }

            this.#allMaterials.push(newItem);
            this.UpdateFromFields();

            return newItem;
      }

      addBlank(classType, container, options = {productNumber: null}) {
            let newItem = PartCard.dress(new classType(container, this));
            if(options.productNumber != null) newItem.productNumber = options.productNumber;

            this.#allMaterials.push(newItem);

            this.UpdateFromFields();
            return newItem;
      }

      getProductNumber() {
            return this.#numProducts;
      }

      DeleteMaterial(materialObject) {
            console.log("delete material from PanelSigns.js" + materialObject);
            let type = materialObject.constructor.name;

            for(let i = 0; i < this.#allMaterials.length; i++) {
                  if(this.#allMaterials[i] == materialObject) {
                        this.#allMaterials.splice(i, 1);
                        break;
                  }
            }
            this.UpdateFromFields();
            PartCard.refreshSoon();
      }

      DeleteProduct(productNumber) {
            console.log("delete product from PanelSigns.js");
            let materials = this.#allMaterials;
            for(let i = 0; i < materials.length; i++) {
                  if(materials[i].productNumber == productNumber) {
                        materials[i].Delete();
                        i--;
                  }
            }
            this.#numProducts--;
            this.updateViewMode();
      }

      DeleteProductsAll() {
            for(let i = 0; i < this.#numProducts + 1; i++) {
                  this.DeleteProduct(i + 1);
            }
      }

      UpdateFromFields() { }

      toggleAllOpen() {
            for(let i = 0; i < this.#containers.length; i++) {
                  this.#containers[i].Maximize?.();
            }
            for(let i = 0; i < this.#productContainers.length; i++) {
                  this.#productContainers[i].Maximize();
            }
      }

      toggleAllClosed() {
            for(let i = 0; i < this.#containers.length; i++) {
                  this.#containers[i].Minimize?.();
            }
            for(let i = 0; i < this.#productContainers.length; i++) {
                  this.#productContainers[i].Minimize();
            }
      }

      updateViewMode() {
            for(let i = 0; i < this.#productContainers.length; i++) {
                  deleteElement(this.#productContainers[i].container);
            }
            for(let i = 0; i < this.#containers.length; i++) {
                  deleteElement(this.#containers[i].container);
            }
            if(this.#viewMode[1].value == "Per Type") {

                  this.#containers = [/*ProductDetails, Size, SVGCutfile, Sheet, Vinyl, Laminate, Coil, AppTaping, HandTrimming, PrintMounting, Finishing, ProductionSubscribable, ArtworkSubscribable, InstallSubscribable */];

                  for(let i = 0; i < this.#creationOrder.length; i++) {
                        let UIContainer = new UIContainerType3("", PartCard.sentence(this.#creationOrder[i].DISPLAY_NAME), this.page1);

                        this.#containers.push(UIContainer);
                        let addBtn = createButton("Add +", "width:100px;min-height:30px;margin:0px;border:0px;", () => {
                              this.addBlank(this.#creationOrder[i], this.#containers[i].contentContainer);
                        }, null);
                        UIContainer.addHeadingButtons(addBtn);
                  }
                  for(let x = 0; x < this.#containers.length; x++) {
                        let sameItemCount = 0;
                        for(let y = 0; y < this.#allMaterials.length; y++) {
                              let item = this.#allMaterials[y];
                              item.container.style.width = "calc(100% - 16px)";
                              if(item instanceof this.#creationOrder[x]) {
                                    if(sameItemCount == 0) {

                                    }
                                    sameItemCount++;
                                    this.#containers[x].contentContainer.appendChild(item.container);
                              }
                        }
                  }
            } else if(this.#viewMode[1].value == "Per Product") {
                  let uniqueProductNumbers = [];
                  this.#productContainers = [];

                  for(let i = 0; i < this.#allMaterials.length; i++) {
                        let item = this.#allMaterials[i];
                        //make unique list of product numbers
                        if(!uniqueProductNumbers.includes(item.productNumber)) uniqueProductNumbers.push(item.productNumber);
                  }
                  uniqueProductNumbers.sort((a, b) => a - b);

                  for(let i = 0; i < uniqueProductNumbers.length; i++) {
                        let currentProductNumber = uniqueProductNumbers[i];
                        //create product container
                        let newProductContainer = new UIContainerType3("max-height:450px;", "Product " + uniqueProductNumbers[i], this.page1);
                        newProductContainer.contentContainer.style.cssText += "max-height:10000px;";
                        newProductContainer.container.style.cssText += "max-height:10000px;";
                        this.#productContainers.push(newProductContainer);

                        newProductContainer.addHeadingButtons(...PartCard.productButtons(this.#creationOrder, {
                              onAdd: (classType) => this.addBlank(classType, newProductContainer.contentContainer, {productNumber: currentProductNumber}),
                              onDelete: () => this.DeleteProduct(currentProductNumber)
                        }));

                        //add items to it
                        for(let j = 0; j < this.#allMaterials.length; j++) {
                              let item = this.#allMaterials[j];
                              let itemContainer = item.container;
                              item.container.style.width = "calc(100% - 16px)";

                              if(item.productNumber != currentProductNumber) continue;

                              newProductContainer.contentContainer.appendChild(itemContainer);
                        }

                        new Sortable(newProductContainer.contentContainer, {
                              animation: 120,
                              group: 'shared',
                              swapThreshold: 1,
                              ghostClass: 'sortable-ghost',
                              direction: 'vertical',
                              handle: ".sortableHandle"
                        });
                  }
            } else if(this.#viewMode[1].value == "Per Type2") {

                  this.#containers = [/*ProductDetails, Size, SVGCutfile, etc...*/];

                  for(let i = 0; i < this.#creationOrder.length; i++) {
                        let UIContainer = new Object();
                        let d = createDivStyle5("", PartCard.sentence(this.#creationOrder[i].DISPLAY_NAME), this.page1);
                        UIContainer.container = d[0];
                        UIContainer.contentContainer = d[1];
                        this.#containers.push(UIContainer);
                        let addBtn = createButton("+", "width:50px;min-height:100%;margin:0px;border:0px;", () => {
                              this.addBlank(this.#creationOrder[i], this.#containers[i].contentContainer);
                        }, UIContainer.contentContainer);
                  }
                  for(let x = 0; x < this.#containers.length; x++) {
                        let sameItemCount = 0;
                        for(let y = 0; y < this.#allMaterials.length; y++) {
                              let item = this.#allMaterials[y];
                              item.container.style.width = "calc(100% - 70px)";
                              if(item instanceof this.#creationOrder[x]) {
                                    if(sameItemCount == 0) {

                                    }
                                    sameItemCount++;
                                    this.#containers[x].contentContainer.appendChild(item.container);
                              }
                        }
                  }
            } else {
                  alert("Not supported");
            }
      }

      async CreateProduct(parent) {
            parent.minimize();

            let pNo = 0;
            let productNo = 0;
            let partIndex = 0;
            let productDescription = "";

            let uniqueProductNumbers = [];
            for(let i = 0; i < this.#allMaterials.length; i++) {
                  let item = this.#allMaterials[i];
                  //make unique list of product numbers
                  if(!uniqueProductNumbers.includes(item.productNumber)) uniqueProductNumbers.push(item.productNumber);
            }
            uniqueProductNumbers.sort((a, b) => a - b);

            for(let i = 0; i < uniqueProductNumbers.length; i++) {
                  let currentProductNumber = uniqueProductNumbers[i];

                  await AddBlankProduct();
                  productNo = getNumProducts();
                  partIndex = 0;

                  partIndex = await this.createSerializedStatePart(productNo, partIndex, {
                        payload: {sourceProductNumber: currentProductNumber}
                  });

                  for(let j = 0; j < this.#allMaterials.length; j++) {
                        let item = this.#allMaterials[j];
                        if(item.productNumber != currentProductNumber) continue;

                        partIndex = await item.Create(productNo, partIndex);
                        if(item.Description() != "") productDescription += item.Description() + "<br>";
                  }

                  await setProductSummary(productNo, productDescription);
                  productDescription = "";
            }

            Toast.notify("done", 3000, {position: "top-right"});
      }

      hide() {
            super.hide();
            this.#showCards?.();
            this.addQuickTemplateBtn?.close();

            if(this.#numProducts > 0) {
                  this.DeleteProductsAll();
            }
      }
}
