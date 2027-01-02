/**
 * Puts products from a backup (QuoteBackup) on the quote that's open, at the bottom (user's request).
 *
 * It follows what Corebridge does itself, with Corebridge's own code: a product is unpacked and built the way the edit page loads it, and then copied the way
 * Clone Product copies one. The difference is the saved numbers: a clone keeps the original's, for the server to copy from, but here the original may be gone. So they're
 * taken off, as on something newly added. Checked on QT-22190: the product that was stored is the same as the original but for its numbers.
 * The parts' prices and the product's discount come with the backup, so a product comes back at its old price. What that was is also written down in an internal note on the
 * product, for when it's priced again later. Nothing goes to the server until the quote is saved.
 */
class QuoteRestore {
	static #LATER = "quoteRestoreFor"; //set by Restore Backup on the quote's main page
	static #SALES = 1;
	static #NOTE_TYPES = [1, 2, 3, 4, 5]; //Sales, Design, Production, Customer, Vendor
	static #INTERNAL = [1, 2, 3];
	static #DATES = ["DesignDueDate", "DesignDueDateDisplay", "DesignDueDateDateTimeOffSetDisplay", "ProductDueDate", "ProductDueDateDisplay", "ProductDueDateDateTimeOffSetDisplay"];
	static #isAsked = null;

	/** Each tick: opens the window if that's what the edit page was opened for */
	static tick() {
		QuoteRestore.#isAsked ??= sessionStorage.getItem(QuoteRestore.#LATER);
		if(!QuoteRestore.#isAsked) return;
		let page = getCorebridgePageWindow(), orderId = QuoteRestore.orderId;
		if(!orderId || !areQuoteProductsLoaded() || !document.querySelector(".ord-prod-model-item") || isLoading()) return;
		sessionStorage.removeItem(QuoteRestore.#LATER);
		let isThisQuote = Number(QuoteRestore.#isAsked) === orderId;
		QuoteRestore.#isAsked = "";
		if(isThisQuote && page.OrderProperties.IsEditMode) new ModalRestoreBackup();
	}

	/** @returns {boolean} then only certain products can be put back: the ones on it have statuses, proofs, work orders and purchase orders */
	static get isOrder() {return getCorebridgePageWindow().OrderProperties.IsEstimate === false;}

	/** 0 while the quote hasn't been saved yet: it has no files then */
	static get orderId() {
		let page = getCorebridgePageWindow();
		return page.OrderProperties.IsDraft ? 0 : Number(page.CurrentOrder?.Id) || 0;
	}

	/**
	 * @param {string} label what the backup is called in the note
	 * @returns {{products: {name: string, quantity: number, total: number, discount: string, saved: object, parts: object[], quantities: object[], notes: object[], attachments: ?{proof: string, proofName: string, hasFiles: boolean}}[], quote: object}} total: after
	 * the product's own discount, before the quote's. quote: the description, discount, shipping and postage of the whole quote. quote.hasNotes: false for a backup from before v10.897, without product notes
	 */
	static unpack(backup, label = "a backup") {
		let page = getCorebridgePageWindow(), {order, parts, quantities, notes, attachments} = structuredClone(backup);
		let info = page.PopulateOrderExtractMinify(order.OrderInformation.OrderInformation);
		page.IntegratePart(info.OrderProducts, order.OrderInformation.Parts);
		page.SetIndexValueHelper(info);
		page.SetVariableAndPropertyByBaseTemplateJsonHelper(info, true);
		let charts = Array.isArray(order.PartDiscountQuantitiesByPartId) ? order.PartDiscountQuantitiesByPartId : [];
		let quote = {
			label, description: info.Description, hasNotes: !!notes, discountType: info.OrderDiscountTypeId, discountShare: info.DiscountPercentage, discountAmount: info.DiscountPrice, shipping: info.ManualShippingAmount, postage: info.PostageAmount,
			discount: QuoteRestore.#describeDiscount(info.OrderDiscountTypeId, (Number(info.DiscountPercentage) || 0) * 100, info.DiscountPrice)
		};
		let subtotal = Number(info.SubTotalPrice) || 0;
		quote.leftShare = subtotal ? 1 - (Number(info.DiscountPrice) || 0) / subtotal : 1;
		let products = info.OrderProducts.map(saved => {
			let shortParts = (saved.PartPeekViews?.length ? saved.PartPeekViews : saved.Parts) ?? [];
			return {
				name: saved.Description?.trim() || "(no name)", quantity: saved.Qty, total: Number(saved.TotalPrice) || 0, saved, quote,
				discount: QuoteRestore.#describeDiscount(saved.DiscountTypeId, saved.DiscountPercentage, saved.DiscountPrice),
				quantities: quantities?.[saved.Id] ?? [], charts, notes: notes?.[saved.Id] ?? [], attachments: attachments?.[saved.Id] ?? null,
				parts: shortParts.map((short, index) => {
					let reply = parts[short.Id];
					if(!reply?.OrderProductPart) throw new Error("A part is missing from this backup: " + short.PartDescription);
					let part = page.ProductPart.FromMinify(reply.OrderProductPart);
					part.Part = page.PartView.FromMinify(reply.Part);
					page.SetIndexValueHelperProductPartLevel([part]);
					page.SetVariableAndPropertyByBaseTemplateJsonHelperProductPart([part]);
					for(let key of ["LineItemOrder", "LineItemLabelMajor", "LineItemLabelMinor", "PartDescription", "TaxesPrice", "WasTaxed", "TaxableWhenOrdered"]) if(short[key] !== undefined) part[key] = short[key];
					part.Index = index + 1;
					return part;
				})
			};
		});
		return {products, quote};
	}

	/** What Whole quote would lose. @returns {Promise<{number: number, name: string, id: number, proof: string, hasFiles: boolean}[]>} */
	static async listAttachments() {
		let {CurrentOrder: order, ko: pageKo} = getCorebridgePageWindow(), found = await QuoteBackup.listAttachments(order.Id, pageKo.utils.unwrapObservable(order.AccountId));
		return order.OrderProducts().filter(product => found[product.Id]).map(product => ({number: product.LineItemOrder(), name: product.Description(), id: product.Id, ...found[product.Id]}));
	}

	/** The discount on the whole quote (Step 3) as it is now. "" if there's none */
	static get currentDiscount() {
		let {CurrentOrder: order} = getCorebridgePageWindow();
		return QuoteRestore.#describeDiscount(order.OrderDiscountTypeId(), (Number(order.DiscountPercentage()) || 0) * 100, order.DiscountPrice());
	}

	static #describeDiscount(type, percentage, amount) {
		let {OrderDiscountType} = getCorebridgePageWindow().Enums;
		percentage = Number(percentage) || 0;
		amount = Number(amount) || 0;
		if(Number(type) === OrderDiscountType.Amount || !percentage) return amount ? "$" + amount.toFixed(2) : "";
		return roundNumber(percentage, 2) + "%";
	}

	/** The prices as Step 3 does it: Corebridge's pricing reads these */
	static #setQuoteFields({description, discountType, discountShare, discountAmount, shipping, postage}) {
		let {CurrentOrder: order} = getCorebridgePageWindow();
		order.OrderDiscountTypeId.PauseSubscription(); //it's only for Step 3's own fields
		order.OrderDiscountTypeId(discountType ?? null);
		order.DiscountPercentage(discountShare ?? 0);
		order.DiscountPrice(discountAmount ?? 0);
		order.OrderDiscountTypeId.PlaySubscription();
		order.ManualShippingAmount(shipping ?? null);
		order.PostageAmount(postage ?? 0);
		if(description) order.Description(description);
	}

	/**
	 * Adds them at the bottom. If one can't be added, the ones before it are taken off again, so it's all or nothing.
	 * @param {object[]} entries products from unpack() @param {{isWhole?: boolean}} [options] isWhole: then everything that was on the quote before is taken off, and the quote's
	 * own description, discount, shipping and postage go back too
	 * @returns {Promise<{product: object, entry: object}[]>}
	 */
	static async addProducts(entries, {isWhole = false} = {}) {
		if(!await waitForCorebridgeRequestsIdle({initialDelay: 0, timeout: 30000})) throw new Error("Corebridge is still busy");
		let page = getCorebridgePageWindow(), order = page.CurrentOrder, before = [...order.OrderProducts()], added = [];
		if(isWhole && QuoteRestore.isOrder) throw new Error("The products of an order can't all be replaced");
		if(isWhole) await QuoteRestore.#checkRemovable(before);
		try {
			for(let entry of entries) {
				let product = QuoteRestore.#build(entry, order.OrderProducts());
				order.OrderProducts.push(product);
				added.push({product, entry});
				order.OrderProductsMoveEvent({item: product}); //its number, and its parts to looking instead of editing
				await sleep(0);
			}
		} catch(error) {
			for(let {product} of added) order.RemoveOrderProduct(product.Index);
			if(added.length) page.Pe_Recalc.RecalculatePricing(page.OrderProperties.UseTheLatestProductSetupfee);
			throw error;
		}
		if(isWhole) {
			for(let product of before) order.RemoveOrderProduct(product.Index);
			order.OrderProductsMoveEvent({item: added[0].product}); //numbers them from 1
			QuoteRestore.#setQuoteFields(entries[0].quote);
		}
		page.Pe_Recalc.RecalculatePricing(page.OrderProperties.UseTheLatestProductSetupfee);
		for(let {product} of added) for(let part of product.Parts()) page.OrderStep2.ProductPart_Visiblity(part, false, true, false, null); //closed
		await waitForCorebridgeRequestsIdle();
		return added;
	}

	static #build(entry, others) {
		let {saved, parts, quantities, charts} = entry;
		let page = getCorebridgePageWindow(), {ko: pageKo, CurrentOrder: order, Enums} = page, CLONE = Enums.ItemAction.Clone;
		//1. the way the edit page loads it
		let loaded = new page.Product();
		loaded.SetValues({...saved, Parts: parts, PartPeekViews: null, PartsUnbinded: [], IsOrderProductPartsUnbinded: false}, order, null);
		page.SetObjectValue(loaded.MultiQuantities, quantities, loaded, () => new page.OrderProductMultiQuantity(), null, null);

		//2. the way Clone Product copies it, as something new
		let data = JSON.parse(pageKo.toJSON(loaded)), list = value => Array.isArray(value) ? value : [];
		let freshFields = fields => list(fields).forEach(field => {field.Id = field.VariableId;}); //as on a part that's just been added
		let example = others.find(other => other.Id > 0); //Corebridge sets these after loading
		if(example) for(let key of ["GlobalLocationPartMultiplierPercentage", "GlobalLocationModifierMultiplierPercentage", "GlobalLocationSetupFeeMultiplierPercentage"]) data[key] = pageKo.utils.unwrapObservable(example[key]);
		//on an order it's new work, due with the rest (a backup from when it was a quote has no dates). Corebridge's server gives it the status of a new product, whatever it's sent
		if(example && QuoteRestore.isOrder) for(let key of QuoteRestore.#DATES) data[key] = JSON.parse(pageKo.toJSON({value: example[key]})).value ?? null;
		Object.assign(data, {Id: 0, ItemAction: CLONE, CloneSourceId: null, ProductNoteList: [], ProofApproved: false});
		for(let item of [...list(data.OrderProductSetupFees), ...list(data.MultiQuantities)]) Object.assign(item, {Id: 0, OrderProductId: 0});
		for(let part of data.Parts) {
			Object.assign(part, {Id: 0, OrderProductId: 0, ItemAction: CLONE});
			freshFields(part.Variables);
			for(let step of list(part.ProductPartMachineSteps)) step.Id = 0;
			for(let key of ["ProductPartModifiers", "OldProductPartModifiers", "ProductPartModifiersDisplay"]) for(let modifier of list(part[key])) {
				Object.assign(modifier, {Id: 0, OrderProductPartId: 0, ItemAction: CLONE});
				freshFields(modifier.Variables);
			}
		}
		let product = new page.Product();
		product.SetValues(data, order, Enums.ObjectSetValueModeEnum.Clone);
		product.Id = 0;
		product.Index = page.GenerateIndex(others);
		product.LineItemOrder(page.GenerateLineItemOrder(others));
		let notes = entry.notes.toSorted((a, b) => a.id - b.id).map(note => ({type: note.type, text: QuoteRestore.#writeNote(note)})); //the oldest first
		if(entry.total || entry.attachments || parts.some(part => Number(part.CalculatedPartTotalRetailTotal))) notes.push({type: QuoteRestore.#SALES, text: QuoteRestore.#writePriceRecord(entry)}); //not for the information products
		product.ProductNoteList = notes.map(({type, text}, index) => {
			let note = new page.OrderProductNoteData();
			//SelectedNoteTypesText is who it's for. Without it the whole quote can't be saved
			note.SetValues({Index: index + 1, Id: 0, NoteTypeId: 0, NoteTypeDisplay: "", SelectedNoteTypesText: QuoteRestore.#NOTE_TYPES.map(other => other === type).join("|"), OrderProductId: "0", Note: text}, product);
			return note;
		});
		product.MultiQuantitiesIsLoaded(true); //or Corebridge asks its server for them
		product.MultiQuantityExists(quantities.length > 0);
		for(let part of product.Parts()) {
			let chart = charts.find(other => other.PartId === part.PartId);
			if(part.Part && chart) part.Part.SetPartPricingDiscountCharts(chart.PartDiscountQuantitiesChart);
		}
		if(product.Parts().length !== parts.length) throw new Error("Not all of its parts could be put back: " + (saved.Description ?? ""));
		return product;
	}

	/** Corebridge stores it as a new note of whoever restores it, so it says whose it was. Not on Customer and Vendor notes, which others may read */
	static #writeNote({type, text, by, at}) {
		text = String(text ?? "");
		if(!QuoteRestore.#INTERNAL.includes(type) || /\(written by [^()]*\)$/.test(text)) return text; //it says so already if it has been restored before
		return text + "<br>(written by " + String(by || "unknown").replace(/[&<>()]/g, "") + (at ? ", " + at : "") + ")";
	}

	/** What it cost then, part by part. Customers don't see product notes */
	static #writePriceRecord({saved, parts, total, discount, quote, attachments}) {
		let money = amount => "$" + (Number(amount) || 0).toFixed(2), safe = text => String(text ?? "").replace(/[&<>]/g, letter => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"})[letter]);
		let lines = ["PRICE RECORD: restored from " + safe(quote.label) + ".", "Price then: " + money(total) + " +GST" + (discount ? ", after its " + discount + " discount (" + money(saved.CalculatedPartsTotalRetail) + " before)." : ".")];
		if(quote.discount) lines.push("With the " + quote.discount + " discount on the whole quote: " + money(total * quote.leftShare) + ".");
		let priced = parts.filter(part => Number(part.CalculatedPartTotalRetailTotal) > 0);
		if(priced.length) lines.push("Parts then" + (discount ? ", after its discount" : "") + ":", ...priced.map(part => safe(part.PartDescription || part.Part?.DetailedName) + ": " + money(part.CalculatedPartTotalRetailTotal)));
		if(attachments?.proof) lines.push("Proof then: " + safe(attachments.proofName ? attachments.proofName + " (Corebridge's " + attachments.proof + ")" : attachments.proof) + ". It hasn't been attached again.");
		if(attachments?.hasFiles) lines.push("It had files attached too. They aren't in the backup.");
		return lines.join("<br>");
	}

	/** Corebridge's own question before it deletes a product */
	static async #checkRemovable(products) {
		let {OrderStep2} = getCorebridgePageWindow();
		for(let product of products) {
			if(!(product.Id > 0)) continue;
			let response = await fetch(OrderStep2.ProductDeleteCheckURL + "?" + new URLSearchParams({productId: product.Id}), {headers: {"accept": "application/json", "x-requested-with": "XMLHttpRequest"}, credentials: "include"});
			let reply = response.ok ? await response.json() : null;
			if(!reply?.IsSuccess) throw new Error("Corebridge didn't say whether product " + product.LineItemOrder() + " may be taken off");
			if(reply.IsXPSShipmentExists === true) throw new Error("Product " + product.LineItemOrder() + " has been shipped, so it can't be taken off");
		}
	}
}
