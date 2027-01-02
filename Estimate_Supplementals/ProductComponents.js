var GLOBAL_KO_ORDER = null;

function getKOStorageVariable() {
	let product = document.querySelector('div[class^="ord-prod-model-item"]');
	if(!product) return {};

	let db = ko.contextFor(product).$parent.AvalaraDocCodeStatus;

	if(!db) return {};

	if(typeof db == "string") return JSON.parse(db.replaceAll("~", " ").replaceAll("^", '"'));

}

function setKOStorageVariable(newObject) {
	console.log("setting ko obj to ", newObject);

	let product = document.querySelector('div[class^="ord-prod-model-item"]');
	ko.contextFor(product).$parent.AvalaraDocCodeStatus = JSON.stringify(newObject).replaceAll(" ", "~").replaceAll('"', "^");
}

function parseKOStorageVariable(koString) {
	return koString.replaceAll(" ", "~").replaceAll('"', "^");
}

function isSerializationPartDescription(descriptionText) {
	if(typeof descriptionText !== "string") return false;
	return descriptionText.includes("Code [Serialization]") || descriptionText.includes("CODE [Automatic]");
}

function hideSerializationPartChrome(partRoot, partHeader, partDescriptionField) {
	if(!partHeader || !partDescriptionField) return;

	const directChildren = partHeader.children;
	for(let i = 0; i < directChildren.length; i++) {
		const child = directChildren[i];
		//keep/hide decision is cached per element (isPartMoveControl reads innerText, which forces layout) - runs every tick
		let keepChild = serializationChromeKeepDecisions.get(child);
		if(keepChild === undefined || keepChild.index !== i) {
			keepChild = {
				index: i,
				keep: child.contains(partDescriptionField)
					|| child === partDescriptionField
					|| child.classList.contains("restoreStateButton")
					|| child.classList.contains("seeSVGButton")
					|| !!child.querySelector(".partdelete") //Styles_Sales.css hides Edit beside it
					|| isPartMoveControl(child, i)
			};
			serializationChromeKeepDecisions.set(child, keepChild);
		}
		if(!keepChild.keep) {
			setStyleIfChanged(child, "display", "none");
		}
	}

	const descriptionWrapper = partDescriptionField.parentElement;
	if(descriptionWrapper) {
		setStyleIfChanged(descriptionWrapper, "width", "50%");
		setStyleIfChanged(descriptionWrapper, "maxWidth", "50%");
	}

	setStyleIfChanged(partDescriptionField, "width", "100%");
	setStyleIfChanged(partDescriptionField, "maxWidth", "100%");

	if(partRoot) {
		const viewModeWrappers = partRoot.querySelectorAll(".orderProductModelItemViewWrapper");
		for(let i = 0; i < viewModeWrappers.length; i++) {
			setStyleIfChanged(viewModeWrappers[i], "display", "none");
		}

		const viewModePanels = partRoot.querySelectorAll("[id^='pnlViewModePanel_']");
		for(let i = 0; i < viewModePanels.length; i++) {
			setStyleIfChanged(viewModePanels[i], "display", "none");
		}
	}
}

const serializationChromeKeepDecisions = new WeakMap();

function isPartMoveControl(element, childIndex) {
	if(!element) return false;
	if(childIndex === 0) return true;

	const moveControl = element.matches?.('[title*=Move], [id*=Move], [class*=Move], [id*=move], [class*=move]')
		|| element.querySelector?.('[title*=Move], [id*=Move], [class*=Move], [id*=move], [class*=move]');
	if(moveControl) return true;

	const text = element.innerText || element.value || element.title || '';
	return /move/i.test(text);
}

function tryParseSerializedMenuEnvelope(partText) {
	if(typeof MenuStateSerializer === "undefined") return null;
	try {
		return MenuStateSerializer.parseEnvelopeFromStorageText(partText);
	} catch(error) {
		console.warn("Failed to parse serialized menu state.", error);
		return null;
	}
}

//Parsing an envelope (JSON -> checksum -> base64 -> TextDecoder -> JSON) is expensive and partInfoTick runs every 800ms per part,
//so parse results are cached by the exact notes text and only re-parsed when the notes change.
const serializedEnvelopeCache = new Map();
const serializedEnvelopeCacheMaxEntries = 300;

function getCachedSerializedMenuEnvelope(partText) {
	if(serializedEnvelopeCache.has(partText)) return serializedEnvelopeCache.get(partText);
	if(serializedEnvelopeCache.size >= serializedEnvelopeCacheMaxEntries) serializedEnvelopeCache.clear();
	const envelope = tryParseSerializedMenuEnvelope(partText);
	serializedEnvelopeCache.set(partText, envelope);
	return envelope;
}

/** Order subtotal (pre GST) as a number. Reads the KO computed bound to #newSubtotalValue ("$1,234.56"), falling back to the element's text. */
function getOrderSubtotalPreGst() {
	let subtotalText = null;
	if(GLOBAL_KO_ORDER && typeof GLOBAL_KO_ORDER.OrderSummaryPriceNewSubtotal === "function") {
		subtotalText = GLOBAL_KO_ORDER.OrderSummaryPriceNewSubtotal();
	}
	if(typeof subtotalText !== "string") {
		let subtotalElement = document.querySelector('#newSubtotalValue');
		subtotalText = subtotalElement ? subtotalElement.textContent : "0";
	}
	return parseFloat(subtotalText.replace(/\$|,/g, ''));
}

/**
 * Write one of the TamperScript rows in a product's totals table (".classProductTotals tbody").
 * Builds the row's 3 cells only when they're missing or hold a different label, then updates just the value cell's text and the row colour.
 * @param {HTMLTableSectionElement} tbody @param {number} rowNumber 1-based (same as tr:nth-child)
 */
function setProductTotalsRow(tbody, rowNumber, label, valueText, colour) {
	if(!tbody) return;
	let row = tbody.rows[rowNumber - 1];
	if(!row) return;
	let cells = row.cells;
	if(cells.length !== 3 || cells[1].textContent !== label) {
		row.innerHTML = "<td></td><td></td><td></td>";
		cells = row.cells;
		cells[1].textContent = label;
	}
	setTextIfChanged(cells[2], valueText);
	setStyleIfChanged(row, "color", colour);
	setStyleIfChanged(row, "fontWeight", "bold");
}

//Parts with an SVG preview. Registered by partInfoTick; toggled by one 'quoteReview' listener (previously one listener was added per part from inside the tick).
const svgPreviewEntries = new Set();

function registerSvgPreviewPart(partHeader, svgSource) {
	for(const entry of svgPreviewEntries) {
		if(entry.partHeader === partHeader) {
			entry.svgSource = svgSource;
			return;
		}
	}
	svgPreviewEntries.add({partHeader: partHeader, svgSource: svgSource, svgViewer: null});
}

window.addEventListener('quoteReview', () => {
	for(const entry of svgPreviewEntries) {
		if(!entry.partHeader.isConnected) {
			if(entry.svgViewer && typeof entry.svgViewer.Close === "function") entry.svgViewer.Close();
			svgPreviewEntries.delete(entry);
			continue;
		}
		if(!entry.svgViewer) {
			//nested sheet layouts (Sheet.Create, SVG CUTFILE Method 3), pounce and LED menu lightbox drawings get the same preparation as the SVG button
			//viewer (older nested layouts' non-scaling strokes blow up otherwise); other stored drawings are shown as stored, as before
			let previewSvg = entry.svgSource;
			if(previewSvg.includes("data-sheet=") || previewSvg.includes("data-pounce=") || previewSvg.includes("data-lightbox=")) {
				try {previewSvg = svg_prepareStoredSvgForViewer(previewSvg);} catch(error) {console.warn("[TamperScript] nested layout preview prep failed - showing as stored", error);}
			}
			//a drawing with its own sizes (Window menu) is stored for the viewer, which puts its layers in order
			const hasOwnSizes = previewSvg.includes("data-tsvg-ownsizes=");
			entry.svgViewer = new DragZoomSVG("100%", hasOwnSizes ? "420px" : "250px", previewSvg, entry.partHeader, {overrideCssStyles: "outline:none;", ...(hasOwnSizes ? {convertShapesToPaths: true, splitCompoundPaths: true, defaultFontSize: 8} : {})});
			entry.svgViewer.hide();
		}
		entry.svgViewer.toggleShow();
	}
});

async function restoreSerializedMenuState(partText) {
	const envelope = tryParseSerializedMenuEnvelope(partText);
	if(!envelope) {
		Toast.warn("No serialized menu state found in this part.", 3000, {position: "top-right"});
		return;
	}

	const menuLookup = {
		billboard: {menuKey: "billboard", menuGetter: () => menu_Billboard},
		menu3d: {menuKey: "3D", menuGetter: () => menu_3D},
		panelSigns: {menuKey: "panel", menuGetter: () => menu_PanelSigns},
		lightbox: {menuKey: "lightbox", menuGetter: () => menu_Lightbox},
		led: {menuKey: "LED", menuGetter: () => menu_LED},
		vehicle: {menuKey: "vehicle", menuGetter: () => menu_Vehicle},
		window: {menuKey: "window", menuGetter: () => menu_Window},
		pos: {menuKey: "POS", menuGetter: () => menu_POS}
	};

	const target = menuLookup[envelope.menuType];
	if(!target) {
		Toast.warn("Unsupported menu type: " + envelope.menuType, 4000, {position: "top-right"});
		return;
	}

	LHSMenuWindow.isRestoring = true;
	try {
		openMenu(target.menuKey);
	} finally {
		LHSMenuWindow.isRestoring = false;
	}

	for(let attempt = 0; attempt < 10; attempt++) {
		await sleep(150);
		try {
			const menu = target.menuGetter();
			if(!menu || typeof menu.deserializeMenuState !== "function") continue;
			menu.deserializeMenuState(envelope);
			Toast.notify("Menu state restored.", 3000, {position: "top-right"});
			return;
		} catch(error) {
			if(attempt === 9) {
				console.error(error);
				Toast.warn("Failed to restore serialized state.", 4000, {position: "top-right"});
			}
		}
	}
}

function partInfoTick() {
	products = document.querySelectorAll('div[class^="ord-prod-model-item"]');

	var order_totalInstallPrice = 0;
	var order_totalInstallCost = 0;
	var orderMinimum_Profit = 0;
	var orderMinimum_Profit_InstallJob = 0;
	var orderMinimum_Price = 0;
	var containsOtherInformation = false;
	var containsAnyInstall = false;
	totalOrderCost = 0;
	let partCombinedPrice = 0;
	let partCombinedPrice_anyIsTicked = false;

	//******************************//
	//           PRODUCT            //
	//******************************//

	//console.log(ko.contextFor(products[0]).$parent.AvalaraDocCode);
	GLOBAL_KO_ORDER = products[0] ? ko.contextFor(products[0]).$parent : null;
	//ko.contextFor(products[0]).$parent.TaxJarDocCode = "{quoteSeconds_Stored: 0}";
	for(var product = 0; product < products.length; product++) {
		let koProduct = ko.contextFor(products[product]).$data;
		var koParts = koProduct.Parts();
		let koProductPricePreDiscount = koProduct.PartTotals();
		let koProductPricePostDiscount = koProduct.TotalPrice();

		//AVALARA
		if(product == 0) {
			if(quoteSeconds_Total == 0) {
				quoteSeconds_Stored = zeroIfNull(ko.contextFor(products[product]).$parent.AvalaraDocCode);
				quoteSeconds_Total = quoteSeconds_Stored + quoteSeconds_CurrentSession;
			} else {
				quoteSeconds_Total = quoteSeconds_Stored + quoteSeconds_CurrentSession;
				ko.contextFor(products[product]).$parent.AvalaraDocCode = quoteSeconds_Total;
			}
		}

		/*
		if(product == 0) {
			let currentAvalara = ko.contextFor(products[product]).$parent.AvalaraDocCode;
			let databaseVar = ko.contextFor(products[product]).$parent.PhoneValidation;
			if(quoteSeconds_Total == 0) {
				//console.log(typeof JSON.parse(ko.contextFor(products[product]).$parent.AvalaraDocCode), ko.contextFor(products[product]).$parent.AvalaraDocCode);

				if(currentAvalara == null || currentAvalara == "")
					ko.contextFor(products[product]).$parent.AvalaraDocCode =0;
				//if(typeof JSON.parse(currentAvalara) == "number")
				//	ko.contextFor(products[product]).$parent.AvalaraDocCode = {"quoteSeconds_Stored": currentAvalara};

				//console.log(currentAvalara);
				let avalaraObject = currentAvalara;//JSON.parse(currentAvalara.replace("[", '"').replace("]", '"'));
				console.log(avalaraObject);
				quoteSeconds_Stored = zeroIfNull(avalaraObject.quoteSeconds_Stored);
				quoteSeconds_Total = quoteSeconds_Stored + quoteSeconds_CurrentSession;
			} else {
				quoteSeconds_Total = quoteSeconds_Stored + quoteSeconds_CurrentSession;

				let avalaraObject = currentAvalara;//JSON.parse(currentAvalara.replace("[", '"').replace("]", '"'));
				avalaraObject.quoteSeconds_Stored = quoteSeconds_Total;
				ko.contextFor(products[product]).$parent.AvalaraDocCode = avalaraObject;//JSON.stringify(avalaraObject);
			}
		}*/
		totalNumberOfProducts = products.length;
		productQty = parseInt(koProduct.Qty());
		parts = products[product].querySelectorAll('div[id^="ord_prod_part_"]');


		let productHeader = products[product].querySelector("div.ord-prod-header > div:nth-child(2)");
		let productFooter = products[product].querySelector(".ord-prod-footer");

		//Header/footer buttons: the last-created button of each group is the sentinel, so the per-button checks only run when a group is missing
		let productElement = products[product];
		if(!productElement.querySelector(".showProductParts")) {
			if(!productElement.querySelector(".addOpenAllBtn")) {
				createOpenPartsBtn(productHeader, "addOpenAllBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addCloseAllBtn")) {
				createClosePartsBtn(productHeader, "addCloseAllBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".moveProductBtn")) {
				//beside Clone and Delete
				createMoveProductBtn(productElement.querySelector(".ord-prod-action") || productHeader, "moveProductBtn", koProduct.LineItemOrder() - 1, productElement);
				createProductNotesBtn(productElement.querySelector(".ord-prod-action") || productHeader, productElement);
			}
			createCloseProductPartsBtn(productHeader, "showProductParts", koProduct.LineItemOrder() - 1, productElement);
			createPartsHeading(productHeader);
			productElement.addEventListener("change", () => markTickedParts(productElement, ko.contextFor(productElement).$data)); //straight away, not at the next tick
			PartGrouping.install(productElement);
			createProductCollapseBtn(productElement);
			labelProductFields(productElement);
		}
		markTickedParts(productElement, koProduct); //grouping parts unticks them
		CreditSurchargeMenu.lockProductName(productElement, koProduct.Description());
		setTextIfChanged(productElement.querySelector(".productStripPrice"), formatPartPrice(koProductPricePostDiscount));

		if(!productElement.querySelector(".addMissingBtn")) {
			if(!productElement.querySelector(".addArtworkBtn")) {
				createAddArtworkBtn(productFooter, "addArtworkBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addInstallBtn")) {
				createAddInstallBtn(productFooter, "addInstallBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addProductionBtn")) {
				createAddProductionBtn(productFooter, "addProductionBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addRouterBtn")) {
				createAddRouterBtn(productFooter, "addRouterBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addPaintingBtn")) {
				createAddPaintingBtn(productFooter, "addPaintingBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addKitEaBtn")) {
				createAddKitBtn(productFooter, "addKitEaBtn", product + 1, productElement);
			}
			if(!productElement.querySelector(".addBreakBtn")) {
				createAddBreakBtn(productFooter, "addBreakBtn", product + 1, productElement);
			}
			createAddMissingBtn(productFooter, "addMissingBtn", product + 1, productElement);
			new ProductAddRing(productFooter); //stands in for all of these
			new ProductMoreRing(productFooter);
		}
		ProductMoreRing.refresh(productElement);

		//******************************//
		//            PART              //
		//******************************//
		for(var part = 0; part < parts.length; part++) {
			let koPart = koParts[part];
			let koCostFor1 = koPart.CalculatedBasePartCostEach;
			let koPartQty = koPart.CalculatedTotalPartQuantity;
			let koPartTotalCost = koCostFor1 * koPartQty;
			//NOTE: Cant use KO for cost because Corebridge is shit.
			let koPartTotalPrice = koPart.CalculatedPartTotalRetailTotal;
			let koPartName = koPart.Part.DetailedName;
			var partHasInstall = false;
			let koPartDescription = koPart.PartDescription();
			let isSerializationPart = isSerializationPartDescription(koPartDescription);
			let partHeader = parts[part].querySelector(".ord-prod-part-header");
			let partDescriptionField = parts[part].querySelector(".txtPartDescription");

			let p1 = parts[part];

			if(!p1.classList.contains("itemDragOver")) {
				p1.classList.add("itemDragOver");
				p1.addEventListener("dragover", (e) => {
					e.preventDefault();

					if(!p1.classList.contains("dragOver")) {
						p1.classList.add("dragOver");
					}
				});
			}
			if(!p1.classList.contains("itemDragLeave")) {
				p1.classList.add("itemDragLeave");
				p1.addEventListener("dragleave", (e) => {
					e.preventDefault();

					if(p1.contains(document.elementFromPoint(e.clientX, e.clientY))) {
						return;
					}

					p1.classList.remove("dragOver");
				});
			}

			if(!p1.classList.contains("itemDrop")) {
				p1.classList.add("itemDrop");
				let droppedOnProduct = koProduct;
				p1.addEventListener("drop", (e) => {
					p1.classList.remove("dragOver");
					let productNumber = droppedOnProduct.LineItemOrder(); //now, not when the part was drawn: products keep their elements when reordered
					onPartOverDrop(e, p1, productNumber, getPartIndexFromReal(productNumber, koPart.Index));
				});
			}

			partCost = 0;
			partCostElement = parts[part].querySelectorAll("span[id^='viewModeLblPartTotalCostTotal']");
			let costResult = 0;
			for(var x = 0; x < partCostElement.length; x++) {
				//textContent, not innerText: innerText forces a layout on every part every tick
				let c = partCostElement[x].textContent.replace(/\$|,/g, '').trim();
				if(c != "-.--") {
					costResult += zeroIfNaN(parseFloat(c));
				}
				if(x == partCostElement.length - 1) {
					partCost = costResult;
					productTotalCost += partCost;
				}
			}

			productTotalPrice += koPartTotalPrice;

			partQty = koPartQty;

			if(koPartName != null) {
				partHasInstall = koPartName.toLowerCase().includes("install");
				if(partHasInstall) containsAnyInstall = true;

				if(koPartName.includes("Other Information")) {
					containsOtherInformation = koPartName.includes("Other Information");
				}
			}
			if(isSerializationPart) {
				setPartFlag(p1, "code");
			} else if(koPartDescription.includes("@")) {
				//a real part can have an @ in its name too, and still needs its buttons
				setPartFlag(p1, koPartName?.includes("No Cost") && !koPartTotalPrice ? "text" : "heading");
			} else if(koPartDescription.includes("?")) {
				setPartFlag(p1, "review");
			} else {
				setPartFlag(p1, null);
			}

			let partDescriptionDisabled = false;
			//automatic parts (Travel menu: travel + fuel) and serialization parts: locked, blue description
			if(koPartDescription.includes("TRAVEL [Automatic]") || koPartDescription.includes("FUEL [Automatic]") || isSerializationPart) {
				let relevantPart = partDescriptionField;
				if(!relevantPart.disabled) relevantPart.disabled = true;
				partDescriptionDisabled = true;
				setStyleIfChanged(relevantPart, "color", COLOUR.Blue);
				setStyleIfChanged(relevantPart, "border", "0px");
			}



			productNumber = product + 1;
			partNumber = part + 1;

			var partHasLoaded = (koPartName != "") || (koPartName == null) || (isNaN(koPartName));

			if(partHeader.querySelector(".partMoreRing")) PartMoreRing.refresh(p1);
			else {
				new PartMoreRing(p1);
				let editButton = partHeader.querySelector("a[id^='lbEditPart_']");
				if(editButton) editButton.title = "Edit part";
				let deleteButton = partHeader.querySelector(".partdelete");
				if(deleteButton) deleteButton.title = "Delete part\nHold for 1 second: delete it without being asked";
			}

			if(partHasLoaded && !partDescriptionDisabled && !p1.querySelector(".partNameBtn")) {
				createNameBtn(partHeader, "partNameBtn", partDescriptionField, koPartName);
			}

			//if(koPartDescription.includes("CODE [Automatic]")) {
				let partText = koPart.PartNotes();
				const serializedEnvelope = getCachedSerializedMenuEnvelope(partText);
				if(serializedEnvelope && !partHeader.querySelector(".restoreStateButton")) {
					let restoreBtn = createButton("RELOAD MENU", "height:27px;min-height:29px;width:95px;padding:0px;margin:0px 5px;font-size:11px;background-color:" + COLOUR.Orange, () => {
						restoreSerializedMenuState(partText);
					}, partHeader);
					restoreBtn.classList.add('restoreStateButton');
				}
				const svgAssetRef = serializedEnvelope?.payload?.assetRefs?.find((assetRef) => {
					const asset = serializedEnvelope?.assets?.[assetRef];
					if(!asset) return false;
					if(asset.type === "svg") return true;
					if(typeof asset.mime === "string" && asset.mime.includes("svg")) return true;
					return false;
				});
				const previewSvgAssetRef = serializedEnvelope?.payload?.previewAssetRef;
				const previewSvgAssetData = previewSvgAssetRef ? serializedEnvelope?.assets?.[previewSvgAssetRef]?.data : null;
				const svgAssetData = svgAssetRef ? serializedEnvelope?.assets?.[svgAssetRef]?.data : null;
				const canShowSvgButton = !!previewSvgAssetData || !!svgAssetData || (!serializedEnvelope && partText.includes("svg")); //the code of a saved menu can have those letters in it
				if(canShowSvgButton && !partHeader.querySelector(".seeSVGButton")) {
					const svgSource = previewSvgAssetData || svgAssetData || partText;
					let btn = createButton("SVG", "height:27px;min-height:29px;width:50px;padding:0px;margin:0px 5px;font-size:11px;background-color:" + COLOUR.Orange, () => {
						//Same shape processing as the SVG Cutfile visualiser: the overall/individual measures and areas are drawn around the
						//#pathGroup that splitCompoundPaths builds - with it off, "Show Overall Measures" had nothing to measure.
						//Already-processed SVGs (visualiser saves) are safe: classified paths are skipped and an existing #pathGroup is reused.
						//Stored drawings (Sheet/Vinyl Join Helper) carry their own measurement lines and an mm->pt scale the viewer would
						//discard - strip/bake them so only the viewer's own (correctly sized) measures show. Stored notes are untouched.
						let previewSvg = svgSource;
						try {previewSvg = svg_prepareStoredSvgForViewer(svgSource);} catch(error) {console.warn("[TamperScript] SVG preview prep failed - showing as stored", error);}
						let modalSVG = new ModalSVG("Part SVG", 1, () => { }, previewSvg, null, {convertShapesToPaths: true, splitCompoundPaths: true, defaultStrokeWidth: 2, scaleStrokeOnScroll: !svgSource.includes('data-scaleStrokeOnScroll="false"')});
						modalSVG.removeOnHide = true;
					}, partHeader);
					btn.classList.add('seeSVGButton');
					btn.title = "See this part's SVG";
					//toggled by the single module-level 'quoteReview' listener (see registerSvgPreviewPart)
					registerSvgPreviewPart(partHeader, svgSource);
				}
			//}

			if(isSerializationPart) {
				hideSerializationPartChrome(parts[part], partHeader, partDescriptionField);
			}

			partPrice = koPartTotalPrice;

			let partPriceLabel = p1.querySelector(".partPrice");
			if(!partPriceLabel) {
				let label = createLabel(formatPartPrice(partPrice), "color:blue;font-weight:bold;width:80px;height:30px;font-size:14px;float:right;", partHeader);
				label.className = "partPrice";
				label.classList.toggle("zeroPrice", !partPrice);

				if(!isSerializationPart) {
					partDescriptionField.style.cssText += "width:330px;"; //leaves room for the Update and SVG buttons and the price
				}
			} else {
				setTextIfChanged(partPriceLabel, formatPartPrice(partPrice));
				if(partPriceLabel.classList.contains("zeroPrice") !== !partPrice) partPriceLabel.classList.toggle("zeroPrice", !partPrice);
			}

			if(partHasInstall && partPrice == 0) {
				//same element setPartBorderColour() resolves to (#ord_prod_part_<real>_<real>), without the selector rebuild + async retry wrapper every tick
				setStyleIfChanged(p1, "border", "5px solid red");
			}

			if(partHasInstall) {
				global_orderContainsAnInstall = true;
				order_totalInstallPrice += partPrice;
				order_totalInstallCost += partCost;
			}
			if(!isSerializationPart) PartSummary.refresh(p1);
		}

		var classProductTotals = document.getElementsByClassName("classProductTotals")[product];
		var classProductTotalsTable = classProductTotals.getElementsByTagName('tbody')[0];
		var rowsL = classProductTotals.getElementsByTagName("tr").length;
		if(rowsL <= 6) {
			$(classProductTotals).find('tbody').append("<tr><td></td><td>Profit</td><td>$0</td></tr>");
		}
		if(rowsL <= 7) {
			$(classProductTotals).find('tbody').append("<tr><td></td><td>Price/Sqm</td><td>$0</td></tr>");
		}
		if(rowsL <= 8) {
			$(classProductTotals).find('tbody').append("<tr><td></td><td>Total Cost</td><td>$0</td></tr>");
		}

		var profit = koProductPricePostDiscount - productTotalCost;
		setProductTotalsRow(classProductTotalsTable, 5, "Total Cost:", formatPartPrice(productTotalCost), COLOUR.Blue);
		setProductTotalsRow(classProductTotalsTable, 6, "Total Profit:", formatPartPrice(profit), profit > 0 ? COLOUR.Blue : COLOUR.Red);
		if(containsAnyInstall) {
			orderMinimum_Profit_InstallJob += profit;
		}

		totalOrderCost += productTotalCost;
		profit = 0;
		productTotalPrice = 0;
		productTotalCost = 0;
	}

	//******************************//
	//            ORDER             //
	//******************************//

	//Combined Price
	let partCombinedPriceContainer = document.getElementById("partCombinedPriceContainer");
	if(partCombinedPrice_anyIsTicked) {
		setHtmlIfChanged(partCombinedPriceContainer, "Combined: <br>$" + roundNumber(partCombinedPrice, 2));
		setStyleIfChanged(partCombinedPriceContainer, "display", "block");
	} else {
		setHtmlIfChanged(partCombinedPriceContainer, "Combined: <br>$" + 0);
		setStyleIfChanged(partCombinedPriceContainer, "display", "none");
	}

	partCombinedPrice = 0;
	totalOrderPricePreGst = getOrderSubtotalPreGst();
	totalOrderPriceIncGst = totalOrderPricePreGst * 1.1;
	orderMinimum_Price = totalOrderPricePreGst;
	totalOrderProfit = totalOrderPricePreGst - totalOrderCost;
	orderMinimum_Profit = totalOrderProfit;
	global_containsOtherInformation = containsOtherInformation;
	if(containsAnyInstall) {
		installSummary.price = order_totalInstallPrice;
		installSummary.cost = order_totalInstallCost;
		if(order_totalInstallPrice < global_orderMinimum_Price_Install || (order_totalInstallPrice == 0 == global_orderMinimum_Price_Install)) {
			addLogText(error_global_orderMinimum_Price_Install.name, error_global_orderMinimum_Price_Install.value);
		} else {
			removeLogText(error_global_orderMinimum_Price_Install.name);
		}
		if(orderMinimum_Profit_InstallJob < global_orderMinimum_Profit_InstallJob || (orderMinimum_Profit_InstallJob == 0 == global_orderMinimum_Profit_InstallJob)) {
			addLogText(error_global_orderMinimum_Profit_InstallJob.name, error_global_orderMinimum_Profit_InstallJob.value);
		} else {
			removeLogText(error_global_orderMinimum_Profit_InstallJob.name);
		}
	} else {
		installSummary.price = 0;
		installSummary.cost = 0;
		removeLogText(error_global_orderMinimum_Price_Install.name);
		removeLogText(error_global_orderMinimum_Profit_InstallJob.name);
	}
	if(orderMinimum_Profit < global_orderMinimum_Profit || (orderMinimum_Profit == 0 == global_orderMinimum_Profit)) {
		addLogText(error_global_orderMinimum_Profit.name, error_global_orderMinimum_Profit.value);
	} else {
		removeLogText(error_global_orderMinimum_Profit.name);
	}
	if(orderMinimum_Price < global_orderMinimum_Price || (orderMinimum_Price == 0 == global_orderMinimum_Price)) {
		addLogText(error_global_orderMinimum_Price.name, error_global_orderMinimum_Price.value);
	} else {
		removeLogText(error_global_orderMinimum_Price.name);
	}
	var conditional = false;
	if(document.getElementById("step1SubText").innerHTML == "Estimate Details") {
		if(document.getElementById("orderStep1Btn").classList.contains("btnstp-step-selected")) conditional = false;
		else conditional = true;
	} else if(document.getElementById("step1SubText").innerHTML == "Create Products") {
		conditional = true;
	} else {
		conditional = false;
	}
	if(logContainsErrors() && conditional) ensureStepButtonsHidden();
	else ensureStepButtonsSeen();

	function createOpenPartsBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("Open", "height:27px;min-height:27px;width:68px;padding:0px;margin:0px 5px;font-size:11px;", async function() {
			var l_ProductIndex = ko.contextFor(productInstance).$data.Index;
			await OpenPartBtn(l_ProductIndex);
		}, partInstance);
		btn.className = classN;
	}

	function createClosePartsBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("Close", "height:27px;min-height:27px;width:68px;padding:0px;margin:0px 5px;font-size:11px;", async function() {
			var l_ProductIndex = ko.contextFor(productInstance).$data.Index;
			await ClosePartBtn(l_ProductIndex);
		}, partInstance);
		btn.className = classN;
	}

	function createMoveProductBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("Move", "height:27px;min-height:27px;width:68px;padding:0px;margin:0px 5px;font-size:11px;", () => {
			new ModalMoveProduct(ko.contextFor(productInstance).$data);
		}, partInstance);
		btn.className = classN;
	}

	/** Presses Corebridge's Manage Product Notes link, which is hidden: it lives in another row, and Corebridge finds it there. */
	function createProductNotesBtn(parent, productInstance) {
		let btn = createButton("Product Notes", "height:27px;min-height:27px;padding:0px;margin:0px 5px;font-size:11px;", () => {
			productInstance.querySelector("a[id^='hlPopViewNotesMngrModal_']")?.click();
		}, parent);
		btn.type = "button";
		btn.className = "productNotesBtn";
		btn.title = "Manage product notes";
	}

	function createCloseProductPartsBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("▲", "height:27px;min-height:27px;width:25px;padding:0px;margin:0px 5px;font-size:11px;", async function() {
			toggle(btn.innerHTML == "▲", () => {btn.innerHTML = "▼";}, () => {btn.innerHTML = "▲";});
			//Styles_Sales.css hides the parts and the add buttons, and leaves the product's totals and prices showing
			slideFold(productInstance, "parts", btn.innerHTML != "▲");
		}, partInstance);
		//btn.innerHTML = "&#9650";
		btn.className = classN;
		btn.title = "Show or hide this product's parts";
	}

	/** Folds the whole product up to its name strip (Styles_Sales.css), which then shows its price. Only for looks: nothing in the quote changes. */
	function createProductCollapseBtn(productElement) {
		let strip = productElement.querySelector(".product-description-wrapper");
		if(!strip) return;
		let price = document.createElement("span");
		price.className = "productStripPrice";
		price.title = "Product retail price";
		let btn = createButton("Collapse", "", () => {
			let isCollapsed = !productElement.hasAttribute("data-product-collapsed");
			slideFold(productElement, "product", isCollapsed);
			btn.setAttribute("aria-expanded", String(!isCollapsed));
			btn.title = isCollapsed ? "Open this product" : "Collapse this product";
		});
		btn.type = "button";
		btn.className = "productCollapseBtn";
		btn.title = "Collapse this product";
		btn.setAttribute("aria-expanded", "true");
		strip.append(price, btn);
	}

	/** Hover tips instead of labels. */
	function labelProductFields(productElement) {
		let name = productElement.querySelector("input[id^='productDescription_']");
		if(name) {
			name.title = "Product name";
			name.placeholder = "Product name";
		}
		let quantity = productElement.querySelector(".classProductQuantity");
		if(quantity) quantity.title = "Product quantity";
		let groupButton = productElement.querySelector(".ord-prod-header > div:nth-child(2) > span > a.btnAddProduct"); //the first: the other is Notes
		if(groupButton) groupButton.title = "Group selected parts";
		let deleteButton = productElement.querySelector(".ord-prod-action .delete-prod");
		if(deleteButton) deleteButton.title = "Delete product\nHold for 1 second: delete it without being asked";
	}

	/** Styles_Sales.css shows Corebridge's Group Selected Parts button only while a part is ticked. */
	function markTickedParts(productElement, koProduct) {
		productElement.toggleAttribute("data-parts-ticked", koProduct.Parts().some(part => part.PartGroupSelected?.()));
	}

	/** "Parts". Added last, because Corebridge's own controls here are found by their position. */
	function createPartsHeading(productHeader) {
		let title = document.createElement("div");
		title.className = "partsTitle";
		title.append("Parts");
		productHeader.append(title);
	}

	/** Styles_Sales.css shows these differently: "text" (a No Cost "@" part, only there as a heading), "heading" (any other "@" part, yellow), "review" ("?", red), "code" (a saved menu). */
	function setPartFlag(partElement, flag) {
		if((partElement.dataset.partFlag ?? null) === flag) return;
		if(flag) partElement.dataset.partFlag = flag;
		else delete partElement.dataset.partFlag;
	}

	function formatPartPrice(price) {
		return Number.isFinite(price) ? (price < 0 ? "-$" : "$") + Math.abs(price).toFixed(2) : "$" + price;
	}

	function createNameBtn(partInstance, classN, inputElement, newTextElement) {
		let btn = createButton("Update", "height:27px;min-height:29px;width:60px;padding:0px;margin:0px 5px;font-size:11px;", function() {
			var event = new Event('change');
			$(inputElement).val(newTextElement).change();
			inputElement.dispatchEvent(event);
			$(inputElement).off("change");
		}, partInstance);
		btn.className = classN;
		btn.title = "Pull the part's name from the catalogue again";
		inputElement.parentElement.after(btn); //Styles_Sales.css shows it in the end of the name's field
	}

	function createPartCombinedPrice(partHead, classN, partInstance) {
		let btn = createCheckbox("", false, "width:15px;padding:0px;", () => { }, partHead);

		btn.className = classN;
	}


	function createAddArtworkBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("Artwork", "width:80px;height:31px;padding:0px;margin:2px;margin-left:10px;font-size:11px;", async function() {
			var l_ProductIndex = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
			await AddPart("Artwork and Print Files", l_ProductIndex);
			var partIndex = getNumPartsInProduct(l_ProductIndex);
			await setPartDescription(l_ProductIndex, partIndex, "Artwork and Print Files");
		}, partInstance);
		btn.className = classN;
	}

	function createAddInstallBtn(partInstance, classN, productIndex, productInstance) {
		var createAddInstallBtn = createOptGroupDropdown(classN, partInstance, classN, "Add Install", 0, "width: 120px;margin-left:10px;font-size:11px;",
			[createDropdownOption("Install - IH (ea)", "Install - IH (ea)"),
			createDropdownOption("Install - IH", "Install - IH")],
			async function() {
				var productNo = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
				await AddPart(createAddInstallBtn.value, productNo);
				var partIndex = getNumPartsInProduct(productNo);
				await setPartDescription(productNo, partIndex, createAddInstallBtn.value);
			});
	}
	function createAddProductionBtn(partInstance, classN, productIndex, productInstance) {
		var createAddProductionBtn = createOptGroupDropdown(classN, partInstance, classN, "Add Production", 0, "width: 120px;margin-left:10px;font-size:11px;",
			[createDropdownOption("Production (ea)", "Production (ea)"),
			createDropdownOption("Production (total)", "Production")],
			async function() {
				var productNo = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
				await AddPart(createAddProductionBtn.value, productNo);
				var partIndex = getNumPartsInProduct(productNo);
				await setPartDescription(productNo, partIndex, createAddProductionBtn.value);
			});
	}
	function createAddRouterBtn(partInstance, classN, productIndex, productInstance) {
		var createAddRouterBtn = createOptGroupDropdown(classN, partInstance, classN, "Add Router", 0, "width: 120px;margin-left:10px;font-size:11px;",
			[createDropdownOption("Router (ea)", "Router Cutting (ea)"),
			createDropdownOption("Router (total)", "Router Cutting (total)")],
			async function() {
				var productNo = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
				await AddPart(createAddRouterBtn.value, productNo);
				var partIndex = getNumPartsInProduct(productNo);
				await setPartDescription(productNo, partIndex, createAddRouterBtn.value);
			});
	}
	function createAddPaintingBtn(partInstance, classN, productIndex, productInstance) {
		var createAddPaintingBtn = createOptGroupDropdown(classN, partInstance, classN, "Add Painting", 0, "width: 120px;margin-left:10px;font-size:11px;",
			[createDropdownOption("Painting (ea)", "Painting - Valtspar 2Pac 2K (ea)"),
			createDropdownOption("Painting (total)", "Painting - Valtspar 2Pac 2K")],
			async function() {
				var productNo = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
				await AddPart(createAddPaintingBtn.value, productNo);
				var partIndex = getNumPartsInProduct(productNo);
				await setPartDescription(productNo, partIndex, createAddPaintingBtn.value);
			});
	}
	function createAddKitBtn(partInstance, classN, productIndex, productInstance) {
		var div = document.createElement("div");
		div.style = "float: left; background-color: none;margin:0px;margin-left:10px;padding:2px;font-size:11px;";

		var dropdown = createDropdown("Add Kit", 0, STYLE.Button, null);
		dropdown.style = STYLE.Button + "width: 120px;margin:0px;font-size:11px;";
		dropdown.className = classN;
		dropdown.id = classN;
		dropdown.innerHTML = "Add Kit";
		var initialdropdownBackgroundColor = dropdown.style.backgroundColor;
		$(dropdown).hover(() => {
			$(dropdown).css("background-color", "white");
			$(dropdown).css("color", initialdropdownBackgroundColor);
		}, () => {
			$(dropdown).css("background-color", initialdropdownBackgroundColor);
			$(dropdown).css("color", "white");
		});

		var groups = [];
		groups.push(createOptGroup("Standard", [createDropdownOption("Orafol Vinyl + Gloss Lam"),
		createDropdownOption("Orafol Vinyl + Gloss Lam + App Tape")]));
		groups.push(createOptGroup("Window", [createDropdownOption("Whiteback + Gloss"),
		createDropdownOption("Grayback + Gloss"),
		createDropdownOption("Frosting (Plain)"),
		createDropdownOption("Frosting (Cutout)"),
		createDropdownOption("Frosting (Printed)")]));
		groups.push(createOptGroup("Oneway", [createDropdownOption("Shopfront Oneway + Lam"),
		createDropdownOption("Vehicle Oneway + Lam")]));
		groups.push(createOptGroup("Reverse", [createDropdownOption("Clear + Whiteback")]));
		groups.push(createOptGroup("3M", [createDropdownOption("3M Vinyl + 3M Lam")]));
		groups.push(createOptGroup("Translucent", [createDropdownOption("Trans Vinyl + Trans Lam")]));
		groups.push(createOptGroup("High Tac", [createDropdownOption("Hightac Vinyl + Satin Lam")]));

		groups.forEach(function(item) {
			dropdown.add(item);
		});
		div.appendChild(dropdown);

		var addBtn = createButton("+", "width:30px;", function() {
			let modal = new ModalWidthHeight("Enter Dimensions", 100, () => {addParts(dropdown.value, modal.width, modal.height);});
			modal.removeOnHide = true;
		});
		addBtn.style = STYLE.Button + "width:30px;margin:0px;margin-left:3px;";
		div.appendChild(addBtn);
		partInstance.appendChild(div);
		var initialBtnBackgroundColor = addBtn.style.backgroundColor;
		$(addBtn).hover(() => {
			$(addBtn).css("background-color", "white");
			$(addBtn).css("color", initialBtnBackgroundColor);
		}, () => {
			$(addBtn).css("background-color", initialBtnBackgroundColor);
			$(addBtn).css("color", "white");
		});

		async function addParts(part, width, height) {
			var l_ProductIndex = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
			var name;
			if(part == "Orafol Vinyl + Gloss Lam") {
				name = VinylLookup["Air Release"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Gloss"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Orafol Vinyl + Gloss Lam + App Tape") {
				name = VinylLookup["Air Release"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Gloss"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = AppTapeLookup["Medium Tack"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Whiteback + Gloss") {
				name = VinylLookup["Whiteback"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Gloss"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Grayback + Gloss") {
				name = VinylLookup["Blockout"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Gloss"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Frosting (Plain)") {
				name = VinylLookup["Frosting"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name, false);
			} else if(part == "Frosting (Cutout)") {
				name = VinylLookup["Frosting"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = AppTapeLookup["Medium Tack"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Frosting (Printed)") {
				name = VinylLookup["Frosting Printed"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name, false);
			} else if(part == "Shopfront Oneway + Lam") {
				name = VinylLookup["Oneway Shopfront"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Oneway Shopfront"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Vehicle Oneway + Lam") {
				name = VinylLookup["Oneway Vehicle"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Oneway Vehicle"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Clear + Whiteback") {
				name = VinylLookup["Clear"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = VinylLookup["Whiteback"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "3M Vinyl + 3M Lam") {
				name = VinylLookup["3M Vehicle"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["3m Gloss (Standard)"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Trans Vinyl + Trans Lam") {
				name = VinylLookup["Translucent Printed"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Translucent"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			} else if(part == "Hightac Vinyl + Satin Lam") {
				name = VinylLookup["High Tack"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				name = LaminateLookup["Satin"];
				await AddPart(name, l_ProductIndex);
				await populateGenericDimensions(name);
				await GroupParts(l_ProductIndex);
			}
			Toast.notify("Done.", 3000, {position: "top-right"});

			async function populateGenericDimensions(name, optionalTickSelected) {
				var partNoR = getNumPartsInProduct(l_ProductIndex);
				await setPartWidth(l_ProductIndex, partNoR, width);
				await setPartHeight(l_ProductIndex, partNoR, height);
				await setPartDescription(l_ProductIndex, partNoR, name);
				await savePart(l_ProductIndex, partNoR);
				await tickSelected(l_ProductIndex, partNoR, optionalTickSelected == null ? true : optionalTickSelected);
			}
		}
	}

	function createAddBreakBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("@", "width:50px;height:31px;padding:0px;margin:2px;margin-left:10px;font-size:11px;", async function() {
			var l_ProductIndex = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
			await AddPart("No Cost Part", l_ProductIndex);
			var partIndex = getNumPartsInProduct(l_ProductIndex);
			await setPartDescription(l_ProductIndex, partIndex, "@");
			await savePart(l_ProductIndex, partIndex);
			await ClosePartBtn(l_ProductIndex);
		}, partInstance);
		btn.className = classN;
	}

	function createAddMissingBtn(partInstance, classN, productIndex, productInstance) {
		let btn = createButton("?", "width:50px;height:31px;padding:0px;margin:2px;margin-left:10px;font-size:11px;", async function() {
			var l_ProductIndex = getProductIndexFromRealNo(ko.contextFor(productInstance).$data.Index);
			await AddPart("No Cost Part", l_ProductIndex);
			var partIndex = getNumPartsInProduct(l_ProductIndex);
			await setPartDescription(l_ProductIndex, partIndex, "?");
			await savePart(l_ProductIndex, partIndex);
			await ClosePartBtn(l_ProductIndex);
		}, partInstance);
		btn.className = classN;
	}

	function ensureStepButtonsHidden() {
		setStepButtonsState("none", "none", "#e1edd0");
	}
	function ensureStepButtonsSeen() {
		setStepButtonsState("block", "initial", "black");
	}
	function setStepButtonsState(stepsDisplay, pointerEvents, colour) {
		setStyleIfChanged(document.getElementById("orderStepsBtn"), "display", stepsDisplay);
		for(let stepButton of [nextStepBtn, nextStepBtn2, orderStep2Btn, orderStep3Btn]) {
			setStyleIfChanged(stepButton, "pointerEvents", pointerEvents);
			setStyleIfChanged(stepButton, "color", colour);
		}
	}

	function updateNameBtn(partInstance, text) {
		partInstance.value = text;
	}

	order_totalInstallPrice = 0;
	order_totalInstallCost = 0;
	orderMinimum_Profit = 0;
	orderMinimum_Profit_InstallJob = 0;
	orderMinimum_Price = 0;
	containsAnyInstall = false;
	global_orderContainsAnInstall = false;
}

/**
 * Dragging products and parts into a new order, set up like the design board's cards (JobBoard.js): our own copy follows the mouse and the others
 * slide out of the way. Replaces Corebridge's drags, which redraw what they move. While dragging, everything in the list is folded to one row each,
 * because an open one can be taller than the screen. Afterwards each is as it was.
 */
class ReorderDrag {
	static isDragging = false;

	#list;
	#page = document.getElementById("orderProductBody");
	#foldedClass;
	#onDrop;
	#isCorebridgeDragOff = false;
	#submitButtons = []; //Corebridge's, during a drag

	/**
	 * @param {HTMLElement} list
	 * @param {{draggable: string, handle: string, foldedClass: string, cardClass: string, onDrop: function(HTMLElement, number, number)}} options
	 *        foldedClass is on the list during a drag, cardClass is on the copy under the mouse. onDrop gets the element and its old and new place (0-based)
	 */
	constructor(list, {draggable, handle, foldedClass, cardClass, onDrop}) {
		this.#list = list;
		this.#foldedClass = foldedClass;
		this.#onDrop = onDrop;
		new Sortable(list, {
			animation: 120,
			swapThreshold: 1,
			direction: "vertical",
			draggable, handle,
			ghostClass: "sortable-ghost",
			//Draw our own copy, on body so nothing clips it, as on the design board
			forceFallback: true,
			fallbackOnBody: true,
			fallbackClass: cardClass,
			fallbackTolerance: 3,
			scrollSensitivity: 90,
			scrollSpeed: 16,
			onClone: event => this.#start(event.item), //just before Sortable makes the copy
			onEnd: event => this.#end(event)
		});
	}

	/** Corebridge sets its own drag up a little after it draws the list. Only its handle is taken away: Knockout still expects the rest of it. */
	turnOffCorebridgeDrag() {
		if(this.#isCorebridgeDragOff) return;
		let list = getCorebridgePageWindow().jQuery(this.#list);
		if(!list.data("sortable")) return;
		list.sortable("option", "handle", ".noCorebridgeDrag");
		this.#isCorebridgeDragOff = true;
	}

	#start(item) {
		ReorderDrag.isDragging = true;
		document.activeElement?.blur(); //so a half-typed field is taken in
		//Corebridge has a hidden submit button in every part. The browser searches the whole form for each one that moves (see createButton in UI.js)
		this.#submitButtons = [...this.#list.querySelectorAll("input[type='submit']")];
		this.#submitButtons.forEach(button => {button.type = "button";});
		this.#keepInPlace(item, () => {
			this.#list.classList.add(this.#foldedClass);
			this.#page.style.paddingBottom = window.innerHeight + "px";
		});
	}

	#end(event) {
		try {
			if(event.oldDraggableIndex !== event.newDraggableIndex) this.#onDrop(event.item, event.oldDraggableIndex, event.newDraggableIndex);
		} finally {
			this.#keepInPlace(event.item, () => {
				this.#list.classList.remove(this.#foldedClass);
				this.#page.style.paddingTop = "";
				this.#page.style.paddingBottom = "";
			});
			this.#submitButtons.forEach(button => {button.type = "submit";});
			this.#submitButtons = [];
			ReorderDrag.isDragging = false;
		}
	}

	/** Runs something that changes the page's height, then scrolls so the item is still under the mouse. */
	#keepInPlace(item, change) {
		let top = item.getBoundingClientRect().top;
		change();
		let scrollTo = window.scrollY + item.getBoundingClientRect().top - top;
		if(scrollTo < 0 && this.#list.classList.contains(this.#foldedClass)) this.#page.style.paddingTop = -scrollTo + "px";
		window.scrollTo(window.scrollX, Math.max(0, scrollTo));
	}
}

/** Products are dragged by their number, parts by the dots at the start of their row. */
class QuoteReorder {
	#productDrag = null;
	#partDrags = new Map(); //by the element that holds a product's parts

	tick() {
		let productList = document.getElementById("orderProductBody");
		if(!productList) return;
		if(!this.#productDrag) {
			this.#productDrag = new ReorderDrag(productList, {
				draggable: ".ord-prod-model-item", handle: ".draggable-handle-product", foldedClass: "productsReordering", cardClass: "productDragCard",
				onDrop: (item, oldIndex, newIndex) => reorderProduct(oldIndex, newIndex)
			});
		}
		this.#productDrag.turnOffCorebridgeDrag();

		for(let partList of this.#partDrags.keys()) if(!partList.isConnected) this.#partDrags.delete(partList); //a deleted product
		productList.querySelectorAll(".ord-prod-model-item > .ord-prod-model-content > .ord-prod-body").forEach(partList => {
			if(!this.#partDrags.has(partList)) {
				this.#partDrags.set(partList, new ReorderDrag(partList, {
					draggable: ".ord-prod-part", handle: ".draggable-handle-part", foldedClass: "partsReordering", cardClass: "partDragCard",
					onDrop: (item, oldIndex, newIndex) => this.#dropPart(partList, item, oldIndex, newIndex)
				}));
			}
			this.#partDrags.get(partList).turnOffCorebridgeDrag();
		});
	}

	#dropPart(partList, item, oldIndex, newIndex) {
		if(reorderPart(ko.contextFor(partList).$data, oldIndex, newIndex)) return;
		//not allowed there: put it back where it came from
		item.remove();
		partList.insertBefore(item, partList.querySelectorAll(":scope > .ord-prod-part")[oldIndex] ?? null);
	}
}

/**
 * Folds or opens a product, or just its parts, with a short slide like the one Corebridge's part arrows have. The state is on the product straight away
 * (data-product-collapsed / data-parts-hidden): data-folding keeps what's being folded on show until the slide has finished.
 * @param {"product"|"parts"} what
 */
function slideFold(productElement, what, isFolded) {
	let isParts = what === "parts";
	let state = isParts ? "data-parts-hidden" : "data-product-collapsed";
	let box = isParts ? productElement.querySelector(".ord-prod-body") : productElement;
	let place = productElement.getBoundingClientRect();
	let isSeen = place.bottom > 0 && place.top < window.innerHeight && !(isParts && productElement.hasAttribute("data-product-collapsed"));
	if(!box || !isSeen || matchMedia("(prefers-reduced-motion: reduce)").matches) {
		productElement.removeAttribute("data-folding");
		productElement.toggleAttribute(state, isFolded);
		return;
	}
	let from = box.offsetHeight; //part way, if it was still sliding
	box.getAnimations().forEach(animation => animation.id === "slideFold" && animation.cancel());
	productElement.setAttribute("data-folding", what);
	productElement.toggleAttribute(state, isFolded);
	let to = isParts && isFolded ? 0 : box.offsetHeight;

	let start = {height: from + "px"}, end = {height: to + "px"};
	if(isParts) Object.assign(isFolded ? end : start, {minHeight: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0});
	let slide = box.animate([start, end], {duration: 220, easing: "ease"});
	slide.id = "slideFold";
	slide.onfinish = () => productElement.removeAttribute("data-folding");
}

/**
 * A round button on a product with a ring of choices round it, like the Add button of the SVG viewer's drawing tools (ModalSVG.js). Hold it for 0.5s to open the ring,
 * slide onto a choice and let go, or let go in the middle and click one. The real controls are still on the page, hidden by Styles_Sales.css: the choices only press them, so what they do
 * stays in one place. This is the base of ProductAddRing and ProductMoreRing.
 */
class ProductRing {
	static #HOLD_MS = 500;
	/** a longer list than this scrolls, and can be searched by typing */
	static #LONG_LIST = 14;
	/** Corebridge's fixed header covers this much of the top */
	static #HEADER_HEIGHT = QUOTE_HEADER_HEIGHT + 5;
	static #openRing = null;

	footer;
	button;
	#holder;
	#radius;
	#menu = null;
	#typed = "";
	#timer = 0;

	/**
	 * @param {HTMLElement} footer the product's footer
	 * @param {object} options
	 * @param {string} [options.label]
	 * @param {string} options.face HTML shown over the label
	 * @param {string} options.tip
	 * @param {string} [options.className]
	 * @param {number} [options.radius] from its middle to a choice's, in px
	 */
	constructor(footer, {label = "", face, tip, className = "", radius = 98}) {
		this.footer = footer;
		this.#radius = radius;
		this.#holder = document.createElement("div");
		this.#holder.className = ("addRing " + className).trim();
		this.button = document.createElement("button");
		this.button.type = "button";
		this.button.className = "addRingBtn";
		this.button.title = tip;
		this.button.innerHTML = '<span class="addRingFill"></span>' + face + (label ? "<span>" + label + "</span>" : "");
		this.#holder.appendChild(this.button);
		footer.appendChild(this.#holder);

		this.button.addEventListener("pointerdown", event => {
			if(event.button !== 0) return;
			event.preventDefault();
			if(this.#menu) this.close();
			else this.#startHold();
		});
		this.button.addEventListener("pointerup", () => {
			if(!this.#timer) return;
			this.#cancelHold();
			this.onQuickClick();
		});
		this.button.addEventListener("pointerleave", () => this.#cancelHold());
		this.button.addEventListener("pointercancel", () => this.#cancelHold());
		this.button.addEventListener("contextmenu", event => event.preventDefault()); //a long touch
		this.button.addEventListener("click", event => {if(event.detail === 0) this.open();}); //the keyboard, which can't hold
	}

	#startHold() {
		this.button.classList.add("addRingHolding");
		this.#timer = setTimeout(() => {
			this.#cancelHold();
			this.open();
		}, ProductRing.#HOLD_MS);
	}

	#cancelHold() {
		clearTimeout(this.#timer);
		this.#timer = 0;
		this.button.classList.remove("addRingHolding");
	}

	/** The button was let go before the ring opened. Does nothing, unless a ring has a use for it */
	onQuickClick() {}

	/** @returns {Array<object|null>} the choices, clockwise from the top, for #createItem. null leaves a gap */
	getChoices() {
		return [];
	}

	open() {
		ProductRing.#openRing?.close();
		ProductRing.#openRing = this;
		let menu = document.createElement("div");
		menu.className = "addRingMenu";
		let choices = this.getChoices();
		choices.forEach((choice, index) => {
			if(choice) menu.appendChild(this.#createItem(choice, (-90 + index * 360 / choices.length) * Math.PI / 180, index));
		});
		this.button.after(menu);
		this.button.classList.add("addRingOpen");
		this.#holder.toggleAttribute("data-open", true);
		this.#menu = menu;
		this.#typed = "";
		requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add("open")));

		window.addEventListener("pointerup", this.#onRelease, {once: true});
		document.addEventListener("pointerdown", this.#onPressElsewhere, true);
		document.addEventListener("keydown", this.#onKey, true);
	}

	close() {
		if(!this.#menu) return;
		this.#menu.remove();
		this.#menu = null;
		this.button.classList.remove("addRingOpen");
		this.#holder.removeAttribute("data-open");
		if(ProductRing.#openRing === this) ProductRing.#openRing = null;
		window.removeEventListener("pointerup", this.#onRelease);
		document.removeEventListener("pointerdown", this.#onPressElsewhere, true);
		document.removeEventListener("keydown", this.#onKey, true);
	}

	#onRelease = event => {
		let target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".addRingMenu button");
		if(target && this.#menu?.contains(target)) target.click();
	};
	#onPressElsewhere = event => {
		if(!this.#menu.contains(event.target) && !this.button.contains(event.target)) this.close();
	};
	#onKey = event => {
		if(event.key === "Escape") {
			event.stopPropagation();
			this.close();
		} else if(this.#searchLongList(event)) {
			event.preventDefault();
			event.stopPropagation(); //Enter would also take Corebridge to the next step
		}
	};

	/** Typing while a long list shows narrows it down, and Enter takes the first one left. @returns {boolean} true if the key was for the list */
	#searchLongList(event) {
		let list = this.#menu.querySelector(".addRingKindsLong");
		if(!list || list.getClientRects().length === 0 || event.ctrlKey || event.altKey || event.metaKey) return false;
		let kinds = [...list.querySelectorAll("button")];
		if(event.key === "Enter") {
			if(this.#typed.trim()) kinds.find(kind => !kind.hidden)?.click();
			return true;
		}
		if(event.key === "Backspace") this.#typed = this.#typed.slice(0, -1);
		else if(event.key.length === 1) this.#typed += event.key;
		else return false;
		let words = this.#typed.toLowerCase().split(/\s+/).filter(word => word);
		kinds.forEach(kind => kind.hidden = !words.every(word => kind.textContent.toLowerCase().includes(word)));
		list.querySelector(".addRingSearch").textContent = this.#typed.trim() ? "Find: " + this.#typed : "Type to find";
		list.scrollTop = 0;
		list.parentElement.classList.add("addRingPinned"); //so it stays if the mouse is moved off it
		return true;
	}

	/**
	 * @param {object} choice
	 * @param {string} choice.label
	 * @param {string} [choice.icon] a MenuCard icon's name, or the inside of an svg
	 * @param {string} [choice.symbol] instead of an icon
	 * @param {string} [choice.tip]
	 * @param {boolean} [choice.isOn] shown as switched on, in the colour of the dot on the ring's own button (--ring-dot)
	 * @param {boolean} [choice.isLocked]
	 * @param {Array<{text: string, isChosen: boolean}>} [choice.kinds] listed beside it
	 * @param {(kindIndex?: number) => void} choice.press called without a kind when the round button itself is pressed
	 * @param {boolean} [choice.needsKind] the round button only shows the list
	 * @param {{src: string, name: string}} [choice.picture] shown beside it while it's pointed at
	 * @param {() => void} [choice.onPoint] the mouse is on it
	 */
	#createItem(choice, angle, index) {
		let item = document.createElement("div");
		item.className = "addRingItem";
		item.style.setProperty("--x", Math.round(Math.cos(angle) * this.#radius) + "px");
		item.style.setProperty("--y", Math.round(Math.sin(angle) * this.#radius) + "px");
		item.style.setProperty("--d", index * 35 + "ms");

		let button = document.createElement("button");
		button.type = "button";
		button.className = "addRingChoice" + (choice.isOn ? " addRingOn" : "");
		button.disabled = !!choice.isLocked;
		if(choice.tip) button.title = choice.tip;
		if(choice.symbol) {
			button.innerHTML = "<b>" + choice.symbol + "</b>";
			button.dataset.symbol = choice.symbol;
		} else button.innerHTML = ProductRing.iconHtml(choice.icon);
		let label = document.createElement("span");
		label.textContent = choice.label;
		button.appendChild(label);
		button.addEventListener("click", () => {
			if(choice.needsKind) {
				item.classList.add("addRingPinned");
				return this.#placeKinds(item);
			}
			this.close();
			choice.press();
		});
		item.appendChild(button);
		if(choice.onPoint) item.addEventListener("pointerenter", choice.onPoint);
		if(choice.picture) {
			let picture = document.createElement("div"), image = document.createElement("img");
			picture.className = "addRingPicture" + (Math.cos(angle) < -.01 ? " addRingPictureLeft" : "");
			image.src = choice.picture.src;
			image.alt = "";
			image.loading = "lazy";
			picture.append(image, choice.picture.name);
			item.appendChild(picture);
		}
		if(!choice.kinds) return item;

		let kinds = document.createElement("div");
		let isLong = choice.kinds.length > ProductRing.#LONG_LIST;
		kinds.className = "addRingKinds" + (Math.cos(angle) < -.01 ? " addRingKindsLeft" : "") + (isLong ? " addRingKindsLong" : "");
		if(isLong) {
			let search = document.createElement("div");
			search.className = "addRingSearch";
			search.textContent = "Type to find";
			kinds.appendChild(search);
		}
		choice.kinds.forEach(({text, isChosen}, kindIndex) => {
			let kind = document.createElement("button");
			kind.type = "button";
			kind.textContent = text;
			kind.classList.toggle("addRingChosen", isChosen);
			kind.addEventListener("click", () => {
				this.close();
				choice.press(kindIndex);
			});
			kinds.appendChild(kind);
		});
		item.appendChild(kinds);
		item.addEventListener("pointerenter", () => this.#placeKinds(item));
		return item;
	}

	static iconHtml(icon) {
		return MenuCard.ICONS[icon] ? MenuCard.iconHtml(icon) : MenuCard.iconHtml("plus").replace(MenuCard.ICONS.plus, icon);
	}

	/** Keeps the list on the screen, and a long one at the kind it's on */
	#placeKinds(item) {
		let kinds = item.querySelector(".addRingKinds");
		if(!kinds) return;
		kinds.style.marginTop = "";
		let box = kinds.getBoundingClientRect(), gap = 8;
		if(box.top < ProductRing.#HEADER_HEIGHT) kinds.style.marginTop = (ProductRing.#HEADER_HEIGHT - box.top) + "px";
		else if(box.bottom > window.innerHeight - gap) kinds.style.marginTop = (window.innerHeight - gap - box.bottom) + "px";
		let chosen = kinds.querySelector(".addRingChosen");
		if(chosen && !this.#typed) kinds.scrollTop = chosen.offsetTop - kinds.clientHeight / 2;
	}
}

/**
 * Add: a click opens Corebridge's Select Part window, and holding it for 0.5s opens a ring of the usual parts. A choice with several kinds lists them beside it,
 * and keeps the last one used on this product.
 */
class ProductAddRing extends ProductRing {
	/** clockwise from the top. The ones with several kinds are on the right as far as they fit, where there's room to list them */
	static #CHOICES = [
		{label: "Any part", control: ".lbAdd a", icon: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5M11 8v6M8 11h6"/>', tip: "Choose from the full parts list (the same as a quick click on Add)"},
		{label: "Install", control: ".addInstallBtn", icon: "install"},
		{label: "Vinyl", control: ".addKitEaBtn", icon: '<path d="M12.8 2.2a2 2 0 0 0-1.6 0L2.6 6.1a1 1 0 0 0 0 1.8l8.6 3.9a2 2 0 0 0 1.6 0l8.6-3.9a1 1 0 0 0 0-1.8z"/><path d="M2 12a1 1 0 0 0 .6.9l8.6 3.9a2 2 0 0 0 1.6 0l8.6-3.9a1 1 0 0 0 .6-.9M2 17a1 1 0 0 0 .6.9l8.6 3.9a2 2 0 0 0 1.6 0l8.6-3.9a1 1 0 0 0 .6-.9"/>'},
		{label: "Production", control: ".addProductionBtn", icon: "manufacture"},
		{label: "Router", control: ".addRouterBtn", icon: '<path d="M8 2h8v9H8zM10 11v4l2 6 2-6v-4M8 6h8M3 21h5M16 21h5"/>'},
		{label: "Painting", control: ".addPaintingBtn", icon: "paint"},
		{label: "Artwork", control: ".addArtworkBtn", icon: "artwork"},
		{label: "Heading", control: ".addBreakBtn", symbol: "@", tip: "@ part: a yellow heading"},
		{label: "To check", control: ".addMissingBtn", symbol: "?", tip: "? part: a red reminder to check something"}
	];

	constructor(footer) {
		super(footer, {label: "Add", face: "<b>+</b>", tip: "Click: choose any part. Hold: the usual parts, @ and ?"});
	}

	/** Corebridge's Select Part window */
	onQuickClick() {
		let addPart = this.footer.querySelector(".lbAdd a");
		if(addPart) addPart.click();
		else this.open();
	}

	/** A control is the hidden button, or the dropdown that has its + button after it */
	getChoices() {
		return ProductAddRing.#CHOICES.map(choice => {
			let control = this.footer.querySelector(choice.control);
			if(!control) return null;
			if(control.tagName !== "SELECT") return {...choice, press: () => control.click()};
			return {
				...choice,
				kinds: [...control.options].map(option => ({text: option.text, isChosen: option.selected})), //the chosen one is what the round button adds
				press: kindIndex => {
					if(kindIndex !== undefined) control.selectedIndex = kindIndex;
					control.nextElementSibling.click();
				}
			};
		});
	}
}

/** More, beside Add: Corebridge's own controls for a product that aren't needed often. Opens on a hold, like Add. An amber dot says a category is set or it's vended. */
class ProductMoreRing extends ProductRing {
	constructor(footer) {
		super(footer, {
			label: "More",
			face: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
			tip: "Hold: more options",
			className: "moreRing"
		});
	}

	static #controls(productElement) {
		return {
			pricing: productElement.querySelector(".classProductTotals .btnPricingOptions:not(.cbdisc-btn)"),
			category: productElement.querySelector(".ddOrderProductCategory"),
			quickProduct: productElement.querySelector(".ord-prod-action a.create-quick-prod"),
			vended: productElement.querySelector(".product-description-wrapper input[name='chkIsVended']")
		};
	}

	/** Knockout hides a control that doesn't apply just now with its own inline style */
	static #isOffered(control) {
		return !!control && control.style.display !== "none" && control.closest("span[data-bind]")?.style.display !== "none";
	}

	/** Each tick: the button shows what's set, because the controls themselves are out of sight */
	static refresh(productElement) {
		let ring = productElement.querySelector(".moreRing");
		if(!ring) return;
		let {category, vended} = ProductMoreRing.#controls(productElement);
		let categoryName = category?.selectedIndex > 0 ? category.selectedOptions[0].text.trim() : "None";
		ring.toggleAttribute("data-changed", categoryName !== "None" || !!vended?.checked);
		let tip = "Hold: more options\nCategory: " + categoryName + "\nVended: " + (vended?.checked ? "Yes" : "No");
		if(ring.firstElementChild.title !== tip) ring.firstElementChild.title = tip;
	}

	getChoices() {
		let {pricing, category, quickProduct, vended} = ProductMoreRing.#controls(this.footer.closest(".ord-prod-model-item"));
		let isOffered = ProductMoreRing.#isOffered;
		return [
			isOffered(pricing) ? {label: "Multiple\nquantities", tip: "Pricing Multiple Quantities", icon: '<path d="M14 17H5M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>', press: () => pricing.click()} : null,
			isOffered(category) ? {
				label: "Category",
				isOn: category.selectedIndex > 0,
				tip: "Product category: " + (category.selectedOptions[0]?.text.trim() || "None"),
				icon: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".7"/>',
				kinds: [...category.options].map(option => ({text: option.text.trim(), isChosen: option.selected})),
				needsKind: true,
				press: kindIndex => {
					category.selectedIndex = kindIndex;
					category.dispatchEvent(new Event("change", {bubbles: true}));
				}
			} : null,
			isOffered(quickProduct) ? {label: "Quick\nproduct", tip: "Create Quick Product", icon: "plus", press: () => quickProduct.click()} : null,
			isOffered(vended) ? {
				label: "Is vended",
				tip: vended.disabled ? "Corebridge has this locked on this product" : vended.checked ? "Vended: press to turn off" : "Not vended: press to turn on",
				icon: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.6a1 1 0 0 0-.2-.6l-3.5-4.4a1 1 0 0 0-.8-.4H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
				isOn: vended.checked,
				isLocked: vended.disabled,
				press: () => vended.click()
			} : null
		];
	}
}

/**
 * Any parts of a product can be ticked and grouped together (user rule, v10.904). Corebridge switches the other tick boxes off once a part is ticked whose size is in
 * other units, such as a coil (its length is in metres): ticked first, it left no other part to group it with.
 * Its reason is that a grouped part's size follows its group, number for number. So in a group with different units, the odd ones out keep their own size.
 */
class PartGrouping {
	/** Once for each product element */
	static install(productElement) {
		productElement.addEventListener("change", event => {
			if(event.target.name === "cbPartSelected") PartGrouping.#unlock(productElement);
		});
		productElement.addEventListener("click", event => {
			if(event.target.closest("a.btnAddProduct")?.textContent.trim() === "Group Selected Parts") PartGrouping.#onGroup(productElement);
		}, true); //before Corebridge unticks them
	}

	static #getParts(productElement) {return ko.contextFor(productElement).$data.Parts();}

	static #unlock(productElement) {
		for(let part of PartGrouping.#getParts(productElement)) {
			if(part.GroupOrderProductPartsLockUnitTypeEnabled?.() !== false) continue;
			part.GroupOrderProductPartsLockUnitTypeEnabled(true);
			if(ko.isObservable(part.PartGroupSelectedTitle)) part.PartGroupSelectedTitle("");
		}
	}

	/** @returns {string} the units of a part's size, "" for one without a size */
	static #getUnits(part) {
		let value = name => ko.utils.unwrapObservable(part[name]);
		if(!value("Width") && !value("Height")) return "";
		return (value("WidthSelectedUnitTypeId") || value("WidthUnitType")) + "x" + (value("HeightSelectedUnitTypeId") || value("HeightUnitType"));
	}

	/** @returns {Set<number>} which of these parts (by their Index) have other units than most */
	static findOddUnits(parts) {
		let withSize = parts.map(part => ({index: part.Index, units: PartGrouping.#getUnits(part)})).filter(({units}) => units);
		let counts = {};
		for(let {units} of withSize) counts[units] = (counts[units] ?? 0) + 1;
		let usual = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
		return new Set(withSize.filter(({units}) => units !== usual).map(({index}) => index));
	}

	static #onGroup(productElement) {
		let odd = PartGrouping.findOddUnits(PartGrouping.#getParts(productElement).filter(part => part.PartGroupSelected?.()));
		if(!odd.size) return;
		let getOdd = () => PartGrouping.#getParts(productElement).filter(part => odd.has(part.Index));
		waitUntil(() => getOdd().length === odd.size && getOdd().every(part => part.LineItemLabelMinor() != null), {interval: 100, initialDelay: 0, timeout: 15000, showToast: false, label: "the parts to be grouped"}).then(() => {
			for(let part of getOdd()) if(part.IsLinkedToGroup()) part.UnLinkedEvent(part);
			Toast.notify("Grouped. " + getOdd().map(part => part.GetPartHeader()).join(", ") + (odd.size === 1 ? " keeps its own size" : " keep their own sizes") + ", because the units are different.", 6000, {position: "top-right"});
		}).catch(error => console.warn("[PartGrouping] the parts weren't grouped", error));
	}
}

/**
 * More, on each part: the four buttons the row had no room for. Three dots that open their ring on a hold, with a blue dot while the part's size follows its group.
 * Clone, Ungroup and the size link are Corebridge's own controls, hidden by Styles_Sales.css, and are only pressed here.
 */
class PartMoreRing extends ProductRing {
	#part;

	/** @param {HTMLElement} partElement */
	constructor(partElement) {
		super(partElement.querySelector(".ord-prod-part-header"), {
			face: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
			tip: "Hold: more options",
			className: "partMoreRing",
			radius: 70
		});
		this.#part = partElement;
		this.button.setAttribute("aria-label", "More options for this part");
		PartMoreRing.refresh(partElement);
	}

	static #controls(partElement) {
		let [linked, unlinked] = partElement.querySelectorAll(".icon-linked-parts > img");
		let isGrouped = ko.contextFor(partElement).$data.LineItemLabelMinor?.() != null;
		return {
			clone: partElement.querySelector(".partCloneBtn"),
			ungroup: isGrouped ? partElement.querySelector(".txtPartDescription + a") : null,
			linked: isGrouped ? linked : null,
			unlinked: isGrouped ? unlinked : null
		};
	}

	/** Corebridge hides the one of its two pictures that doesn't apply. Both are in a hidden box, so only their own style tells */
	static #isSizeLinked({linked}) {return !!linked && getComputedStyle(linked).display !== "none";}

	/** Each tick */
	static refresh(partElement) {
		let ring = partElement.querySelector(".partMoreRing"), controls = PartMoreRing.#controls(partElement), isLinked = PartMoreRing.#isSizeLinked(controls);
		if(ring.hasAttribute("data-linked") !== isLinked) ring.toggleAttribute("data-linked", isLinked);
		let isHidden = controls.clone?.parentElement.style.display === "none"; //with Edit and Delete
		if(ring.hidden !== isHidden) ring.hidden = isHidden;
		let tip = "Hold: more options" + (!controls.linked ? "" : isLinked ? "\nSize linked to its group" : "\nSize not linked to its group");
		if(ring.firstElementChild.title !== tip) ring.firstElementChild.title = tip;
	}

	/** Corebridge clips each part and the boxes round it, and the product's footer lies over them */
	#letOut(isOpen) {
		let body = this.#part.closest(".ord-prod-body");
		for(let box = this.#part; box; box = box === body ? null : box.parentElement) box.toggleAttribute("data-ring-open", isOpen);
	}

	open() {
		super.open();
		this.#letOut(true);
	}

	close() {
		super.close();
		this.#letOut(false);
	}

	getChoices() {
		let controls = PartMoreRing.#controls(this.#part), {clone, ungroup, linked, unlinked} = controls, isLinked = PartMoreRing.#isSizeLinked(controls);
		return [
			ungroup ? {
				label: "Ungroup",
				tip: "Every part in this group goes back to being on its own",
				icon: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
				press: () => ungroup.click()
			} : null,
			clone && clone.style.display !== "none" ? {
				label: "Clone",
				tip: "Clone part: the same part again in this product",
				icon: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5M14.5 11.5v6M11.5 14.5h6"/>',
				onPoint: () => clone.dispatchEvent(new PointerEvent("pointerover", {bubbles: true})), //PartEditPrefetch gets it ready
				press: () => clone.click()
			} : null,
			linked && unlinked ? {
				label: isLinked ? "Size\nlinked" : "Size not\nlinked",
				tip: isLinked ? "This part's width, height and depth follow its group. Press to unlink it" : "This part keeps its own width, height and depth. Press to link it to its group",
				icon: isLinked ? '<path d="M9 17H7A5 5 0 0 1 7 7h2M15 7h2a5 5 0 1 1 0 10h-2M8 12h8"/>' : '<path d="M9 17H7A5 5 0 0 1 7 7M15 7h2a5 5 0 0 1 4 8M8 12h4M2 2l20 20"/>',
				isOn: isLinked,
				press: () => {
					(isLinked ? linked : unlinked).click();
					PartMoreRing.refresh(this.#part);
				}
			} : null,
			{
				label: "Copy or\nmove",
				tip: "Copy or move to other products",
				icon: '<path d="M12 20.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5h7L17.5 8v3M12.5 3.5v5h5M13 16h7.5M17.5 13l3 3-3 3"/>',
				press: () => new ModalCopyParts(this.#part)
			}
		];
	}
}

/** Holding a part's or a product's delete button for 1s deletes it straight away, without Corebridge's "Are you sure" (user's request). A click still asks. */
class DeleteHold {
	static #HOLD_MS = 1000;
	static #button = null; //being held
	static #timer = 0;
	static #usedButton = null; //its hold is done, so letting go of it isn't a click
	static #isDeleting = false;

	static install() {
		document.addEventListener("pointerdown", event => {
			DeleteHold.#usedButton = null;
			let button = event.button === 0 && event.target.closest?.(".ord-prod-part-header .partdelete, .ord-prod-action .delete-prod");
			if(button) DeleteHold.#start(button);
		}, true);
		document.addEventListener("pointerup", DeleteHold.#cancel, true);
		document.addEventListener("pointercancel", DeleteHold.#cancel, true);
		document.addEventListener("pointerout", event => {
			if(DeleteHold.#button && !DeleteHold.#button.contains(event.relatedTarget)) DeleteHold.#cancel();
		}, true);
		//before Corebridge's own
		window.addEventListener("click", event => {
			if(!DeleteHold.#usedButton?.contains(event.target)) return;
			DeleteHold.#usedButton = null;
			event.preventDefault();
			event.stopImmediatePropagation();
		}, true);
	}

	static #start(button) {
		DeleteHold.#cancel();
		DeleteHold.#button = button;
		button.toggleAttribute("data-holding", true); //fills up red
		DeleteHold.#timer = setTimeout(() => {
			DeleteHold.#cancel();
			DeleteHold.#usedButton = button;
			DeleteHold.#delete(button);
		}, DeleteHold.#HOLD_MS);
	}

	static #cancel = () => {
		clearTimeout(DeleteHold.#timer);
		DeleteHold.#button?.removeAttribute("data-holding");
		DeleteHold.#button = null;
	};

	static async #delete(button) {
		if(DeleteHold.#isDeleting || isConfirmingModalYesNoOpen()) {
			Toast.warn("Not deleted: wait for the last one to finish", 3000, {position: "top-right"});
			return;
		}
		let partElement = button.closest(".ord-prod-part"), productElement = button.closest(".ord-prod-model-item"), page = document.documentElement;
		let {$data: product, $parent: order} = ko.contextFor(productElement);
		let productNo = order.OrderProducts().indexOf(product) + 1, partNo = partElement ? product.Parts().indexOf(ko.contextFor(partElement).$data) + 1 : null;
		if(!productNo || partNo === 0) return;
		DeleteHold.#isDeleting = true;
		page.toggleAttribute("data-deleting-item", true); //Corebridge's question is answered without being seen
		try {
			if(partElement) await DeletePart(productNo, partNo, {canUndo: true});
			else {
				productElement.toggleAttribute("data-deleting", true); //Corebridge asks its server first whether it may go
				await DeleteProduct(productNo);
			}
		} catch(error) {
			console.error("[Delete]", error);
			Toast.error("Couldn't delete that " + (partElement ? "part" : "product") + ": try again with a click", 6000, {position: "top-right"});
		} finally {
			page.removeAttribute("data-deleting-item"); //anything else it had to say, such as that the product has been shipped, shows now
			productElement.removeAttribute("data-deleting");
			DeleteHold.#isDeleting = false;
		}
	}
}

/** The whole name of a part, once the mouse has been on it for 1s, if it doesn't fit in its field */
class PartNameTip {
	static #WAIT_MS = 1000;
	static #timer = 0;
	static #tip = null;

	static install() {
		document.addEventListener("pointerover", event => {
			if(!event.target.matches?.(".txtPartDescription")) return;
			PartNameTip.#hide();
			PartNameTip.#timer = setTimeout(() => PartNameTip.#show(event.target), PartNameTip.#WAIT_MS);
		}, {passive: true});
		document.addEventListener("pointerout", event => {if(event.target.matches?.(".txtPartDescription")) PartNameTip.#hide();}, {passive: true});
		for(let type of ["pointerdown", "keydown", "scroll", "wheel"]) document.addEventListener(type, () => PartNameTip.#hide(), {passive: true, capture: true});
	}

	static #show(field) {
		if(!field.isConnected || field.scrollWidth <= field.clientWidth) return;
		let box = field.getBoundingClientRect(), tip = document.createElement("div");
		tip.className = "partNameTip";
		tip.textContent = field.value;
		tip.style.left = box.left + "px";
		tip.style.maxWidth = Math.max(box.width, 300) + "px";
		document.body.append(tip);
		let top = box.bottom + 6;
		tip.style.top = (top + tip.offsetHeight > window.innerHeight ? box.top - 6 - tip.offsetHeight : top) + "px";
		PartNameTip.#tip = tip;
	}

	static #hide() {
		clearTimeout(PartNameTip.#timer);
		PartNameTip.#tip?.remove();
		PartNameTip.#tip = null;
	}
}

/**
 * Add, below the products: everything that adds a whole product. A click adds a blank one and holding it for 0.5s opens the ring, like a product's own Add.
 * Add Product and Add Quick Product press Corebridge's own buttons, which are hidden.
 */
class QuoteAddRing extends ProductRing {
	/** quick products: [name in the list, the quick product's name in Corebridge if that's different] */
	static #ARTWORK = [
		["Signage", " ARTWORK, PROOFING & CONVERSION TO PRINT READY FORMAT- Signage"],
		["Logo Design", "ARTWORK AND PROOFING - Logo Design"],
		["Graphic Design", "ARTWORK AND PROOFING - Graphic Design"],
		["Vehicle Graphics", " ARTWORK, PROOFING & CONVERSION TO PRINT READY FORMAT - Vehicle Graphics and Wraps"]
	];
	static #INSTALL = [[" INSTALL - IH"], [" INSTALL - IH (ea)"], ["REMOVAL - IH"], ["REMOVAL - VEHICLE GRAPHICS"], ["INSTALL - OS"], ["INSTALL - OSE"]];

	/** Corebridge's own OTHER INFORMATION quick products, so the names always match and new ones are in the list too. The one every quote gets is first */
	static get #otherInformation() {
		let kinds = new Map();
		for(let {Name} of predefinedQuickProducts_obj || []) {
			let kind = Name.match(/^\s*OTHER INFORMATION\s*-\s*(.+?)\s*$/i)?.[1];
			if(!kind) continue;
			if(kind === kind.toUpperCase()) kind = kind.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase());
			if(!kinds.has(kind)) kinds.set(kind, Name);
		}
		return [...kinds].sort(([a], [b]) => (b === "All") - (a === "All") || a.localeCompare(b));
	}

	/** the name last added from each list, which its round button adds again */
	#chosen = new Map();

	constructor(footer) {
		super(footer, {label: "Add", face: "<b>+</b>", tip: "Click: add a blank product. Hold: quick products, other information, artwork, install and lifts"});
		this.button.addEventListener("pointerenter", () => QuickProductWindow.prefetch());
	}

	onQuickClick() {
		queueProductAdd(() => this.footer.querySelector("#hlAddProduct").click());
	}

	/** The ones with several kinds are on the left: Add is at the right-hand end of the products, so that's where there's room to list them */
	getChoices() {
		return [
			{label: "Blank\nproduct", tip: "Add Blank Product (the same as a quick click on Add)", icon: "box", press: () => this.onQuickClick()},
			{label: "Quick\nproduct", tip: "Add Quick Product", icon: '<path d="M4 14a1 1 0 0 1-.8-1.6l9.9-10.2a.5.5 0 0 1 .9.4l-2 6A1 1 0 0 0 13 10h7a1 1 0 0 1 .8 1.6l-9.9 10.2a.5.5 0 0 1-.9-.4l2-6A1 1 0 0 0 11 14z"/>', press: () => this.footer.querySelector("#hlAddQuickProduct").click()},
			{label: "Spidey", tip: "Add Spidey (boom lift)", icon: '<path d="M17 2v4h5V2M17 5 4 7l9 6M8 13h9v4H8zM8 16l-4 1-2 5M17 16l3 1 2 5"/>', press: () => QuoteAddRing.#addSpidey()},
			{label: "Scissor", tip: "Add Scissor lift", icon: '<path d="M4 2v4h16V2M7 6l10 6.5L7 19M17 6 7 12.5 17 19M3 19h18"/><circle cx="7" cy="21.5" r="1"/><circle cx="17" cy="21.5" r="1"/>', press: () => QuoteAddRing.#addScissor()},
			{label: "From\nbackup", tip: QuoteRestore.orderId ? "Products from a backup of this " + (QuoteRestore.isOrder ? "order" : "quote") : "Save it first: backups are kept in its files", isLocked: !QuoteRestore.orderId, icon: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7.5V12l3.2 2"/>', press: () => new ModalRestoreBackup()},
			this.#quickProducts("Install", "install", QuoteAddRing.#INSTALL),
			this.#quickProducts("Artwork", "artwork", QuoteAddRing.#ARTWORK),
			this.#quickProducts("Other info", '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', QuoteAddRing.#otherInformation)
		];
	}

	#quickProducts(label, icon, products) {
		if(!products.length) return {label, icon, tip: "Corebridge's list hasn't loaded yet", isLocked: true, press: () => {}};
		let chosen = Math.max(0, products.findIndex(product => product.at(-1) === this.#chosen.get(label)));
		return {
			label, icon,
			tip: "Add " + products[chosen][0].trim(),
			kinds: products.map(([name], index) => ({text: name.trim(), isChosen: index === chosen})),
			press: (kindIndex = chosen) => {
				let name = products[kindIndex].at(-1);
				this.#chosen.set(label, name);
				AddQuickProduct(name);
			}
		};
	}

	static #addSpidey() {
		QuoteAddRing.#addLift({
			title: "Spidey",
			name: "EWP - CTE Traccess Diesel Boom",
			summary: "Boom lift for elevated access.",
			hire: {part: "EWP - _CTE Traccess Diesel Boom (DAILY)", description: "EWP - Traccess"},
			transport: {part: "EWP - _CTE Traccess Diesel Boom Transport - 10km and under", description: "Transport"}
		});
	}

	static #addScissor() {
		QuoteAddRing.#addLift({
			title: "Scissor lift",
			name: "EWP - 26ft Scissor",
			summary: "26ft Trailer Mounted Scissor Lift for elevated access.",
			hire: {part: "EWP - _Scissor Trailer Drawn 26ft (DAILY)", description: "EWP - _Scissor Trailer Drawn 26ft"}
		});
	}

	/** Asks for the days, then adds the hire as its own product */
	static #addLift({title, name, summary, hire, transport}) {
		let getProductName = days => name + " (" + days + " Days)";
		new ModalDaysOfUse({title, getProductName, onAdd: async days => {
			await AddBlankProduct();
			let productNo = getNumProducts();
			await setProductName(productNo, getProductName(days));
			await setProductSummary(productNo, summary + "&nbsp;<div>Delivered to site&nbsp;</div><div><div><br></div><div>Allowance made for " + days + " days hire.&nbsp;</div><div><br></div><div><i><b>Best estimate at the time of quoting is that we will require this EWP. Should a larger EWP be required there will be additional costs for a larger machine including Transport to site.</b></i></div></div>");

			await AddPart(hire.part, productNo);
			await setPartQty(productNo, 1, days);
			await setPartDescription(productNo, 1, hire.description);
			await savePart(productNo, 1);

			if(transport) {
				await AddPart(transport.part, productNo);
				await setPartDescription(productNo, 2, transport.description);
				await savePart(productNo, 2);
			}
			Toast.notify("done", 3000, {position: "top-right"});
		}});
	}
}

/**
 * Closes the parts of every product that's added, however it was (user rule): Corebridge opens them all. One that arrives with its parts (a quick product, a clone,
 * a pasted one) is closed straight away. One that starts blank is only closed once whatever is adding its parts has finished, so a menu isn't disturbed.
 * A part added to a product later is left as Corebridge has it.
 */
class NewProductParts {
	/** nothing about a new product's parts has changed for this long: it's finished */
	static #QUIET_MS = 3000;
	/** a blank product that nobody adds a part to in this time is left alone */
	static #BLANK_MS = 10000;
	static #VIEW_MODE = 2;

	/** Products seen before. Corebridge replaces them all when a quick product is added, and redraws the old ones closed */
	static #known = null;
	/** started blank: product -> {state, changedAt} */
	static #unfinished = new Map();

	static tick() {
		let page = getCorebridgePageWindow();
		if(!NewProductParts.#known) {
			if(areQuoteProductsLoaded()) NewProductParts.#known = new WeakSet(page.CurrentOrder.OrderProducts());
			return;
		}
		if(isLoading() || isSaveInProgress()) return;

		let products = page.CurrentOrder.OrderProducts();
		for(let product of products) {
			if(NewProductParts.#known.has(product)) continue;
			NewProductParts.#known.add(product);
			if(NewProductParts.#isReady(product)) NewProductParts.#close(product);
			else NewProductParts.#unfinished.set(product, {state: "", changedAt: Date.now()});
		}
		for(let [product, progress] of NewProductParts.#unfinished) {
			let parts = product.Parts() || [];
			let state = parts.map(part => part.Index + ":" + part.ModeId()).join();
			if(state !== progress.state) {
				progress.state = state;
				progress.changedAt = Date.now();
			}
			let quietFor = Date.now() - progress.changedAt;
			let isFinished = NewProductParts.#isReady(product) && quietFor > NewProductParts.#QUIET_MS;
			if(isFinished) NewProductParts.#close(product);
			if(isFinished || !products.includes(product) || (!parts.length && quietFor > NewProductParts.#BLANK_MS)) NewProductParts.#unfinished.delete(product);
		}
	}

	/** It has parts, and none is being edited */
	static #isReady(product) {
		let parts = product.Parts() || [];
		return parts.length > 0 && parts.every(part => part.ModeId() === NewProductParts.#VIEW_MODE);
	}

	static #close(product) {
		let {OrderStep2} = getCorebridgePageWindow();
		product.Parts().forEach(part => OrderStep2.ProductPart_Visiblity(part, false, true, false, null)); //its details, its arrow, whether the arrow says it's open
	}
}

/** Product discount window: both amounts can be typed in straight away. Corebridge locks each one until its dot is picked, so pick it on the way in. */
function installProductDiscountFields() {
	const DOTS = {txtDiscountPercentageProduct: "#rbDiscountPercentageTypeProduct", txtDiscountAmountProduct: "#rbDiscountAmountTypeProduct"};
	document.addEventListener("focusin", event => {
		let dot = DOTS[event.target.id] && event.target.closest(".standardModal")?.querySelector(DOTS[event.target.id]);
		if(!dot) return;
		if(!dot.checked) dot.click();
		event.target.select();
	});
	//pressing the card, away from its field
	document.addEventListener("click", event => {
		let field = Object.keys(DOTS).find(id => DOTS[id] === "#" + event.target.id);
		if(field) event.target.closest(".standardModal")?.querySelector("#" + field)?.focus();
	});
}

function OpenPartBtn(productNumber) {
	$(Field.Product_ProvidesRealNo(productNumber) + ' .partExpander').not('.partExpander.collapse').click();
	$(Field.Product_ProvidesRealNo(productNumber) + ' .partExpander.collapse').show();
}
function ClosePartBtn(productNumber, partNumber = null) {
	if(partNumber == null) {
		$(Field.Product_ProvidesRealNo(productNumber) + ' .partExpander.collapse').click();
		$(Field.Product_ProvidesRealNo(productNumber) + ' .partExpander').not('.partExpander').show();
	} else {

	}
}

function tickAllParts(partN) {
	var boxes = document.querySelectorAll(".ord-prod-model-item")[partN].querySelectorAll('input[name^="cbPartSelected"]');
	for(var a = 0; a < boxes.length; a++) {
		$(boxes[a]).trigger('click');
	}
}

function createPartCombinedPrice() {
	let container = document.createElement('div');
	container.style = "display:none;position:fixed;right:0px;top:" + QUOTE_HEADER_HEIGHT + "px;background-color:" + COLOUR.Blue + ";width:100px;height:30px;color:white;padding:10px;box-shadow:rgb(0, 0, 0) -6px 1px 20px -2px";
	container.id = "partCombinedPriceContainer";
	document.body.appendChild(container);
}

function showPartCombinedPrice() {
	let container = document.getElementById("partCombinedPriceContainer");
	container.style.display = "block";
}

function hidePartCombinedPrice() {
	let container = document.getElementById("partCombinedPriceContainer");
	container.style.display = "none";
}

function addQuickFindProducts() {
	new QuoteAddRing(document.querySelector("#orderProductFooter"));
}
