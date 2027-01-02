class MenuPanelSigns extends LHSMenuWindow {

	/** @ViewMode */
	#viewMode;
	/** puts it back on the Cards view */
	#showCards;
	#groupMaterialDuringPartCreation;
	#numProducts = 0;
	#creationOrder = [ProductDetails, Size, SVGCutfile, Coil, Sheet, FrameSubscribable, LED, Transformer, Painting, PowdercoatSubscribable, DirectPrint, Vinyl, Laminate, AppTaping, HandTrimming, PrintMounting, Finishing, ProductionSubscribable, ArtworkSubscribable, InstallSubscribable];


	/** @QuickTemplate */
	#addQuickTemplateBtn;
	/**
	 * @Size
	 */
	#sizeContainer;
	#addSizeBtn;
	#sizeArray = [];
	/**
	 * @Sheet
	 */
	#sheetContainer;
	#addSheetBtn;
	/**
	 * @Vinyl
	 */
	#vinylContainer;
	#addVinylBtn;
	/**
	 * @Laminate
	 */
	#laminateContainer;
	#addLaminateBtn;
	/**
	 * @AppTape
	 */
	#appTapingContainer;
	#appTapingBtn;
	/**
	 * @HandTrimming
	 */
	#handTrimmingContainer;
	#addHandTrimmingBtn;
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
	#addProductionBtn;
	/**
	 * @Artwork
	 */
	#artwork;
	#artworkContainer;
	#addArtworkBtn;
	/**
	 * @Install
	 */
	#install;
	#installContainer;
	#addInstallBtn;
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

	/** the Magnetic Whiteboard template picture (magnetic ACM with magnets and marker writing), inline so it needs no resource */
	static #magneticWhiteboardSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200"><defs><linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.55" stop-color="#F3F5F7"/><stop offset="1" stop-color="#E3E7EB"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9CED3"/><stop offset="0.45" stop-color="#8E959C"/><stop offset="0.55" stop-color="#2E3236"/><stop offset="1" stop-color="#9AA1A8"/></linearGradient><linearGradient id="sideEdge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B9BFC5"/><stop offset="0.5" stop-color="#3A3F44"/><stop offset="1" stop-color="#8E959C"/></linearGradient><radialGradient id="magRed" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#FF8A80"/><stop offset="0.6" stop-color="#E53935"/><stop offset="1" stop-color="#9E1C1A"/></radialGradient><radialGradient id="magBlue" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#90CAF9"/><stop offset="0.6" stop-color="#1E88E5"/><stop offset="1" stop-color="#0D47A1"/></radialGradient><radialGradient id="magYellow" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#FFF59D"/><stop offset="0.6" stop-color="#FBC02D"/><stop offset="1" stop-color="#C17900"/></radialGradient><filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="1.5" dy="2.5" stdDeviation="1.6" flood-color="#000" flood-opacity="0.35"/></filter></defs><rect width="300" height="200" fill="#DDE3EA"/><g filter="url(#shadow)"><polygon points="30,24 266,14 280,170 22,182" fill="url(#face)" stroke="#AEB4BA" stroke-width="1"/><polygon points="22,182 280,170 280,177 22,189" fill="url(#edge)"/><polygon points="266,14 272,16 286,172 280,170" fill="url(#sideEdge)"/><polygon points="280,170 286,172 286,179 280,177" fill="#5B6167"/></g><polygon points="40,30 120,27 70,176 28,177" fill="#FFFFFF" opacity="0.45"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M52 52 H74 M63 52 V74" stroke="#1565C0" stroke-width="3.2"/><path d="M86 64 c-6 0 -7 10 0 10 c6 0 7 -10 0 -10 z" stroke="#1565C0" stroke-width="3"/><path d="M112 50 V74 M112 74 c-10 1 -10 -12 0 -10" stroke="#1565C0" stroke-width="3"/><path d="M128 64 c-6 0 -7 10 0 10 c6 0 7 -10 0 -10 z" stroke="#1565C0" stroke-width="3"/><path d="M56 92 l4 5 l8 -10" stroke="#2E7D32" stroke-width="3"/><path d="M76 92 c10 -4 18 4 28 0 s18 -4 28 0 s14 3 22 -1" stroke="#263238" stroke-width="2.6"/><path d="M56 114 l4 5 l8 -10" stroke="#2E7D32" stroke-width="3"/><path d="M76 114 c8 -5 16 5 26 0 s16 -4 24 1" stroke="#263238" stroke-width="2.6"/><path d="M56 134 h12 v-0" stroke="#263238" stroke-width="2.6"/><path d="M76 135 c9 -5 15 4 24 0 s14 -4 22 0 s12 3 18 -2" stroke="#263238" stroke-width="2.6"/><path d="M150 140 c10 -14 18 12 28 -2 s16 12 26 -2 s14 10 22 -4" stroke="#D32F2F" stroke-width="3"/><ellipse cx="200" cy="96" rx="34" ry="17" transform="rotate(-6 200 96)" stroke="#D32F2F" stroke-width="2.6"/><path d="M180 98 c5 -6 9 4 14 -2 s9 5 14 -1 s7 4 11 -1" stroke="#263238" stroke-width="2.4"/><path d="M150 118 C160 112 166 108 172 104 M164 102 l9 1 l-4 8" stroke="#D32F2F" stroke-width="2.6"/></g><g transform="rotate(-28 210 160)" filter="url(#shadow)"><rect x="176" y="153" width="58" height="13" rx="3" fill="#ECEFF1" stroke="#90A4AE" stroke-width="1"/><rect x="176" y="153" width="14" height="13" rx="2" fill="#1565C0"/><polygon points="234,155 244,158 244,161 234,164" fill="#37474F"/><polygon points="244,158 250,159.5 244,161" fill="#1565C0"/></g><g filter="url(#shadow)"><circle cx="238" cy="44" r="13" fill="url(#magRed)"/><circle cx="238" cy="44" r="13" fill="none" stroke="#7F1513" stroke-width="1"/><circle cx="44" cy="160" r="11" fill="url(#magBlue)"/><circle cx="44" cy="160" r="11" fill="none" stroke="#0B3A80" stroke-width="1"/><polygon points="196,38 226,40 224,66 194,64" fill="#FFF59D" stroke="#E0C542" stroke-width="0.8"/><path d="M200 50 h18 M200 56 h14" stroke="#8D6E00" stroke-width="1.6" stroke-linecap="round"/><circle cx="211" cy="40" r="7.5" fill="url(#magYellow)"/></g><g transform="translate(246 96) rotate(18)"><g filter="url(#shadow)"><path d="M-14 -16 V6 a14 14 0 0 0 28 0 V-16 h-8 V6 a6 6 0 0 1 -12 0 V-16 z" fill="#E53935" stroke="#8E1B19" stroke-width="1"/><rect x="-14" y="-24" width="8" height="8" fill="#ECEFF1" stroke="#78909C" stroke-width="0.8"/><rect x="6" y="-24" width="8" height="8" fill="#ECEFF1" stroke="#78909C" stroke-width="0.8"/></g><g fill="none" stroke="#546E7A" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2 3"><path d="M-10 -26 C-10 -38 10 -38 10 -26"/><path d="M-10 -27 C-12 -46 12 -46 10 -27"/></g></g></svg>`;

	quickTemplates = [
		{name: "ACM", label: "ACM", icon: '<path d="M3 7h18v10H3zM3 10h18M3 14h18"/>', img: "https://d2ngzhadqk6uhe.cloudfront.net/deanssign/images/product/Deans-Aluminum-Composite-Board.jpg"},
		{name: "Aluminium", label: "Aluminium", symbol: "Al", img: "https://github.com/Monshi10x/TamperScript/raw/main/Images/AluminiumPanelWithPrint.png"},
		{name: "Lightbox Face - Opal Acrylic", label: "Lightbox\nface", icon: '<rect width="16" height="10" x="4" y="7" rx="1.5"/><path d="M12 1.500V4M12 20v2.500M5 2.5 6.2 4.500M19 2.500l-1.2 2M5 21.500l1.2-2M19 21.500l-1.2-2"/>', img: "https://cdn.gorilladash.com/images/media/5077257/signarama-australia-img-6911-2-small-thumbnail-61611e9ab2f0f.jpg"},
		{name: "Clear Acrylic", label: "Clear\nacrylic", icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 13l6-6M10.5 16.500l6-6"/>', img: "https://m.media-amazon.com/images/I/71hK5AoWC-L._AC_UF894,1000_QL80_.jpg"},
		{name: "Foam PVC", label: "Foam PVC", icon: '<path d="M3 6h18v12H3z"/><circle cx="8" cy="10" r=".8"/><circle cx="13" cy="13" r=".8"/><circle cx="17" cy="9.5" r=".8"/><circle cx="8" cy="14.5" r=".8"/><circle cx="17" cy="14.5" r=".8"/>', img: "https://5.imimg.com/data5/RN/UM/MY-14219350/white-pvc-foam-sheet-500x500.jpg"},
		{name: "Signwhite", label: "Signwhite", icon: '<rect width="20" height="13" x="2" y="5.5" rx="1"/>', img: "https://img.archiexpo.com/images_ae/photo-g/158002-12419012.jpg"},
		{name: "Corflute (Direct Print)", label: "Corflute", icon: '<path d="M3 6h18v12H3zM7.5 6v12M12 6v12M16.5 6v12"/>', img: GM_getResourceURL("Image_Corflute")},
		{name: "Magnetic Whiteboard", label: "Magnetic\nboard", icon: '<path d="m6 15-4-4 6.7-6.800a7.8 7.8 0 0 1 11 11L13 22l-4-4 6.4-6.400a2.1 2.1 0 0 0-3-3zM5 8l4 4M12 15l4 4"/>', img: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(MenuPanelSigns.#magneticWhiteboardSvg)},
		{name: "Wall Graphics", label: "Wall\ngraphics", icon: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.100a2 2 0 0 0-2.8 0L6 21"/>', img: "https://cdn.gorilladash.com/images/media/6161323/signarama-australia-img-3113-thumbnail-638306a183cd0.jpg"}
	];


	constructor(width, height, ID, windowTitle) {
		super(width, height, ID, windowTitle);
		this.addPages(1);

		this.page1 = this.getPage(0);

		document.addEventListener("loadedPredefinedParts", () => {
			Material.removeGroupMaterialCheckboxesOutsideSettings();
			const {templates, viewMode, showCards} = PartCard.addToolbar(this, {
				templates: this.quickTemplates,
				onTemplate: () => this.#addQuickTemplate(),
				onViewMode: () => this.#updateViewMode(),
				onOpenAll: () => this.#toggleAllOpen(),
				onCloseAll: () => this.#toggleAllClosed(),
				onSettings: () => this.#openSettingsModal(),
				classTypes: this.#creationOrder,
				onAdd: (classType, productNumber) => {
					const added = this.#addBlank(classType, this.page1, {productNumber});
					this.#updateViewMode();
					return added;
				},
				onDeleteProduct: productNumber => this.DeleteProduct(productNumber)
			});
			this.#addQuickTemplateBtn = templates;
			this.#viewMode = viewMode;
			this.#showCards = showCards;
		});

		this.useDarkLook();
		//otherwise what's typed only counts once the field is left
		this.catchEnter(field => field.dispatchEvent(new Event("change", {bubbles: true})));
		this.footer.innerHTML = `
			<button type="button" class="ld-action ld-primary">${MenuCard.iconHtml("plus")}Create product</button>
			<button type="button" class="ld-action ld-drag">${MenuCard.iconHtml("grip")}Drag onto product to populate</button>`;
		const [createButton, dragButton] = this.footer.children;
		createButton.addEventListener("click", () => this.CreateProduct(this));
		dragButton.addEventListener("click", () => Toast.notify("Drag this button onto a product to add these parts to it.", 4000, {position: "top-right"}));
		//drag over an existing quote product: the parts go into it instead of a new product
		ProductDropTarget.makeDraggable(dragButton, (productNo) => this.PopulateProduct(productNo));
	}

	getSerializationMenuType() {
		return "panelSigns";
	}

	async buildSerializablePayload() {
		const classNameToIndex = new Map();
		const serializedIdByItem = new Map();
		const serializedItems = [];
		for(let index = 0; index < this.#allMaterials.length; index++) {
			const item = this.#allMaterials[index];
			classNameToIndex.set(item, index);
			serializedIdByItem.set(item, "item-" + index);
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
		const domOrderedItems = this.#allMaterials
			.slice()
			.sort((itemA, itemB) => {
				if(itemA === itemB) return 0;
				if(!itemA?.container || !itemB?.container) return 0;
				const position = itemA.container.compareDocumentPosition(itemB.container);
				if(position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
				if(position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
				return 0;
			})
			.map((item) => serializedIdByItem.get(item))
			.filter((serializedId) => typeof serializedId === "string");

		return {
			...await super.buildSerializablePayload(),
			viewMode: this.#viewMode?.[1]?.value || null,
			groupMaterialDuringPartCreation: Material.groupMaterialDuringPartCreation,
			items: serializedItems,
			itemOrder: domOrderedItems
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
		this.#applySerializedItemOrder(payload.itemOrder, restoredItemsById);

		if(payload.viewMode && this.#viewMode?.[1]) {
			this.#viewMode[1].value = payload.viewMode;
		}

		this.#updateViewMode();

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

	#applySerializedItemOrder(serializedOrder = [], restoredItemsById = new Map()) {
		if(!Array.isArray(serializedOrder) || serializedOrder.length === 0) return;

		const orderedItems = [];
		const usedItems = new Set();

		for(let i = 0; i < serializedOrder.length; i++) {
			const restoredItem = restoredItemsById.get(serializedOrder[i]);
			if(!restoredItem || usedItems.has(restoredItem)) continue;
			orderedItems.push(restoredItem);
			usedItems.add(restoredItem);
		}

		for(let i = 0; i < this.#allMaterials.length; i++) {
			const item = this.#allMaterials[i];
			if(usedItems.has(item)) continue;
			orderedItems.push(item);
		}

		this.#allMaterials.splice(0, this.#allMaterials.length, ...orderedItems);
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

	#addQuickTemplate() {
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

		switch(this.#addQuickTemplateBtn.value) {
			case "ACM":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "ACM Panel Sign",
						description: "3mm ACM Panel with Digitally Printed Vinyl"
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2440,
						height: 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "ACM",
						sheetSize: "2440x1220",
						sheetMaterial: "ACM - (sqm) - 2440x1220x3x0.21 Primer/Primer (Mulfords)"
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet]);
				laminate = this.#add(Laminate, this.page1, [Vinyl]);
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Aluminium":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Aluminium Panel Sign",
						description: "3mm Aluminium Panel with Digitally Printed Vinyl"
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2400,
						height: 1200
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Aluminium",
						sheetSize: "2400x1200",
						thickness: 3
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet]);
				laminate = this.#add(Laminate, this.page1, [Vinyl]);
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Lightbox Face - Opal Acrylic":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Acrylic Lightbox Face",
						description: "4.5mm Opal Acrylic with Digitally Printed Vinyl"
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2440,
						height: 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Acrylic",
						sheetSize: "2440x1220",
						thickness: "4.5",
						finish: "Opal"
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet], {
					propertiesToAssign: {
						material: VinylLookup["Clear"],
						bleedDropdown: "Lightbox Faces"
					},
				});
				laminate = this.#add(Laminate, this.page1, [Vinyl], {
					propertiesToAssign: {
						material: LaminateLookup["Gloss"]
					},
				});
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Clear Acrylic":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Clear Acrylic Panel with Stand-offs",
						description: "6mm Clear Acrylic with Digitally Printed Vinyl"
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2440,
						height: 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Acrylic",
						sheetSize: "2440mm x 1220mm",
						thickness: "6",
						finish: "Clear",
						preferredCuttingMachine: "laser"
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet], {
					propertiesToAssign: {
						material: VinylLookup["Clear"],
						bleedDropdown: "Reverse Acrylics"
					},
				});
				laminate = this.#add(Laminate, this.page1, [Vinyl], {
					propertiesToAssign: {
						material: LaminateLookup["Whiteback"]
					},
				});
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				finishing = this.#add(Finishing, this.page1, [Sheet], {
					propertiesToAssign: {
						standOffRequired: true
					},
				});
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Foam PVC":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Foam PVC Panel Sign",
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2440,
						height: 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Foamed PVC",
						sheetSize: "2440mm x 1220mm",
						thickness: "3"
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet], {
					propertiesToAssign: {
						bleedDropdown: "ACM"
					},
				});
				laminate = this.#add(Laminate, this.page1, [Vinyl]);
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Signwhite":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Signwhite Panel Sign",
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 2440,
						height: 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Signwhite",
						sheetSize: "2400mm x 1200mm",
						thickness: "0.55"
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet], {
					propertiesToAssign: {
						bleedDropdown: "ACM"
					},
				});
				laminate = this.#add(Laminate, this.page1, [Vinyl]);
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Corflute (Direct Print)":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Corflute Panel Sign",
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 600,
						height: 900
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						material: "Corflute",
						sheetSize: "600mm x 900mm",
						thickness: "5",
						sheetSize: "600x900"
					}, itemUpdateOnCompletion: true
				});

				//printed straight onto the corflute (no vinyl, laminate, trimming or mounting)
				this.#add(DirectPrint, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			case "Magnetic Whiteboard": {
				//part names come from Corebridge's list, so find them by name (a Toast says if one isn't there)
				const magneticSheet = MenuPanelSigns.#findMagneticAcmSheet();
				const dryEraseLaminate = MenuPanelSigns.#findDryEraseLaminate();
				const sheetSize = magneticSheet ? MenuPanelSigns.#sheetSizeOf(magneticSheet) : null;

				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Magnetic Whiteboard",
						description: "Magnetic ACM Whiteboard with Digitally Printed Vinyl and Dry Erase Laminate"
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: sheetSize ? sheetSize.width : 2440,
						height: sheetSize ? sheetSize.height : 1220
					}, itemUpdateOnCompletion: true
				});

				sheet = this.#add(Sheet, this.page1, [Size], {
					UPDATES_PAUSED: true,
					propertiesToAssign: magneticSheet ? {
						material: magneticSheet.Name.split(" - (sqm) -")[0].trim(),
						sheetSize: sheetSize.width + "x" + sheetSize.height,
						//Charge Full Sheet stays off: the Sheet card flags it with a hazard icon for magnetic sheets, the user decides
						sheetMaterial: magneticSheet.Name
					} : {
						//no magnetic ACM part found: white ACM, so the card still prices (the Toast says to pick the sheet)
						material: "ACM",
						sheetSize: "2440x1220",
						sheetMaterial: ACMLookup["Standard White Gloss"]
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [Sheet]);
				laminate = this.#add(Laminate, this.page1, [Vinyl], dryEraseLaminate ? {
					propertiesToAssign: {
						material: dryEraseLaminate.Name
					},
				} : undefined);
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				printMounting = this.#add(PrintMounting, this.page1, [Sheet]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Sheet]);
				break;
			}
			case "Wall Graphics":
				productDetails = this.#add(ProductDetails, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						productLocation: "",
						productName: "Vinyl Wall Graphics",
					}, itemUpdateOnCompletion: true
				});

				size = this.#add(Size, this.page1, [], {
					UPDATES_PAUSED: true,
					propertiesToAssign: {
						width: 1200,
						height: 2400
					}, itemUpdateOnCompletion: true
				});

				vinyl = this.#add(Vinyl, this.page1, [size], {
					propertiesToAssign: {
						material: VinylLookup["High Tack"],
						bleedDropdown: "Wall Graphics",
						isJoinHorizontal: false
					},
				});

				laminate = this.#add(Laminate, this.page1, [Vinyl], {
					propertiesToAssign: {
						material: LaminateLookup["Satin"]
					},
				});
				handTrimming = this.#add(HandTrimming, this.page1, [Vinyl]);
				artwork = this.#add(ArtworkSubscribable, this.page1, [Size]);
				artwork.artworkItem.artworkTime = 60;
				install = this.#add(InstallSubscribable, this.page1, [Size]);
				break;
			default:
				break;
		}
		this.#updateViewMode();
	}

	/** the magnetic ACM sheet part (stocked first, then 2440x1220), or null with a Toast */
	static #findMagneticAcmSheet() {
		const parts = (predefinedParts_obj || []).filter(p => p.Name && p.Name.includes("- (sqm) -") && /magnet/i.test(p.Name));
		const acm = parts.filter(p => p.Name.trim().toUpperCase().startsWith("ACM"));
		const pool = acm.length ? acm : parts;
		if(!pool.length) {
			Toast.warn("Magnetic Whiteboard: no magnetic ACM sheet part found in Corebridge - pick the sheet on the Sheet card", 8000);
			return null;
		}
		const score = (p) => (p.IsStocked ? 0 : 2) + (MenuPanelSigns.#sheetSizeOf(p).width === 2440 ? 0 : 1);
		return pool.slice().sort((a, b) => score(a) - score(b))[0];
	}

	/** the whiteboard / dry erase laminate part (a "Laminate - " part first), or null with a Toast */
	static #findDryEraseLaminate() {
		const isDryErase = (p) => p.Name && /dry.?erase|whiteboard/i.test(p.Name);
		const parts = (predefinedParts_obj || []).filter(isDryErase);
		const found = parts.find(p => p.Name.includes("Laminate - ")) || parts.find(p => !p.Name.includes("- (sqm) -"));
		if(!found) Toast.warn("Magnetic Whiteboard: no whiteboard dry erase laminate part found in Corebridge - pick it on the Laminate card", 8000);
		return found || null;
	}

	/** a sheet part's size from its ParentSize ("2440mm x 1220mm"): {width, height} mm */
	static #sheetSizeOf(part) {
		const [width, height] = String(part.ParentSize || "").replaceAll("mm", "").replaceAll(" ", "").split("x").map(v => zeroIfNaNNullBlank(parseFloat(v)));
		return {width, height};
	}

	#add(classType, container, subscribeTo = [], options = {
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
		newItem.productNumber = this.#getProductNumber();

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
		this.#UpdateFromFields();

		return newItem;
	}

	#addBlank(classType, container, options = {productNumber: null}) {
		let newItem = PartCard.dress(new classType(container, this));
		if(options.productNumber != null) newItem.productNumber = options.productNumber;

		this.#allMaterials.push(newItem);

		this.#UpdateFromFields();
		return newItem;
	}

	#getProductNumber() {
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
		this.#UpdateFromFields();
		PartCard.refreshSoon();
	}

	DeleteProduct(productNumber) {
		console.log("delete product from PanelSigns.js");
		let materials = this.#allMaterials;
		for(let i = 0; i < materials.length; i++) {
			if(materials[i].productNumber == productNumber) {
				materials[i].UPDATES_PAUSED = true;//since all is being deleted and no continued reference or updates
				materials[i].Delete();
				i--;
			}
		}
		this.#numProducts--;
		this.#updateViewMode();
	}

	DeleteProductsAll() {
		for(let i = 0; i < this.#numProducts + 1; i++) {
			this.DeleteProduct(i + 1);
		}
	}

	#UpdateFromFields() { }

	#toggleAllOpen() {
		for(let i = 0; i < this.#containers.length; i++) {
			this.#containers[i].Maximize?.();
		}
		for(let i = 0; i < this.#productContainers.length; i++) {
			this.#productContainers[i].Maximize();
		}
	}

	#toggleAllClosed() {
		for(let i = 0; i < this.#containers.length; i++) {
			this.#containers[i].Minimize?.();
		}
		for(let i = 0; i < this.#productContainers.length; i++) {
			this.#productContainers[i].Minimize();
		}
	}

	#updateViewMode() {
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
					this.#addBlank(this.#creationOrder[i], this.#containers[i].contentContainer);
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
					onAdd: (classType) => this.#addBlank(classType, newProductContainer.contentContainer, {productNumber: currentProductNumber}),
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
					this.#addBlank(this.#creationOrder[i], this.#containers[i].contentContainer);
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

	/** the menu's product numbers, in order */
	#menuProductNumbers() {
		let uniqueProductNumbers = [];
		for(let i = 0; i < this.#allMaterials.length; i++) {
			let item = this.#allMaterials[i];
			if(!uniqueProductNumbers.includes(item.productNumber)) uniqueProductNumbers.push(item.productNumber);
		}
		return uniqueProductNumbers.sort((a, b) => a - b);
	}

	/**
	 * Adds one menu product's parts to quote product productNo after partIndex.
	 * intoExisting: the quote product already exists, so its name and qty are kept (PRODUCT DETAILS isn't created).
	 * @returns {Promise<{partIndex: number, description: string}>}
	 */
	async #createMenuProduct(menuProductNumber, productNo, partIndex, {intoExisting = false} = {}) {
		let description = "";
		partIndex = await this.createSerializedStatePart(productNo, partIndex, {
			payload: {sourceProductNumber: menuProductNumber}
		});

		let hasVinyl = false;
		for(let j = 0; j < this.#allMaterials.length; j++) {
			let item = this.#allMaterials[j];
			if(item.productNumber != menuProductNumber) continue;
			if(item instanceof Vinyl) hasVinyl = true;
		}

		for(let j = 0; j < this.#allMaterials.length; j++) {
			let item = this.#allMaterials[j];
			if(item.productNumber != menuProductNumber) continue;
			if(intoExisting && item instanceof ProductDetails) continue;

			partIndex = await item.Create(productNo, partIndex);
			let itemDescription = item.Description();
			//a product that's already there may have its own install or artwork
			if(intoExisting && /^(Install|Artwork) separately$/.test(itemDescription)) itemDescription = "";
			if(itemDescription && !hasVinyl) itemDescription = itemDescription.replace(" with Digitally Printed Vinyl", "");
			if(itemDescription != "") description += itemDescription + "<br>";
		}
		return {partIndex, description};
	}

	async CreateProduct(parent) {
		parent.minimize();

		const menuProductNumbers = this.#menuProductNumbers();
		for(let i = 0; i < menuProductNumbers.length; i++) {
			await AddBlankProduct();
			const productNo = getNumProducts();
			const result = await this.#createMenuProduct(menuProductNumbers[i], productNo, 0);
			await setProductSummary(productNo, result.description);
		}

		Toast.notify("done", 3000, {position: "top-right"});
	}

	/**
	 * Drag and Drop over Product: every menu product's parts go into that quote product, after its own parts.
	 * Its name and qty are kept, and the new wording is added after its existing wording.
	 */
	async PopulateProduct(productNo) {
		const menuProductNumbers = this.#menuProductNumbers();
		if(!menuProductNumbers.length) {
			Toast.warn("Panel Signs has nothing to add - add a template or components first", 5000);
			return;
		}
		this.minimize();

		const productEl = document.querySelector(Field.Product(productNo));
		const koProduct = productEl ? ko.contextFor(productEl)?.$data : null;
		if(!koProduct) {
			Toast.error("Product " + productNo + " wasn't found on the quote", 6000);
			return;
		}

		let partIndex = getNumPartsInProduct(productNo);
		let description = "";
		for(let i = 0; i < menuProductNumbers.length; i++) {
			const result = await this.#createMenuProduct(menuProductNumbers[i], productNo, partIndex, {intoExisting: true});
			partIndex = result.partIndex;
			description += result.description;
		}

		//add to the product's wording, never replace it
		await appendProductSummary(productNo, description);

		Toast.notify("Added to product " + productNo, 3000, {position: "top-right"});
	}

	hide() {
		super.hide();
		this.#showCards?.();
		this.#addQuickTemplateBtn?.close();

		if(this.#numProducts > 0) {
			this.DeleteProductsAll();
		}
	}
}
