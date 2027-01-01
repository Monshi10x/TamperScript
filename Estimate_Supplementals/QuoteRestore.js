/**
 * Puts products from a backup (QuoteBackup) on the quote that's open, at the bottom (user's request).
 *
 * It follows what Corebridge does itself, with Corebridge's own code: a product is unpacked and built the way the edit page loads it, and then copied the way
 * Clone Product copies one. The difference is the saved numbers: a clone keeps the original's, for the server to copy from, but here the original may be gone. So they're
 * taken off, as on something newly added. Checked on QT-22190: the product that was stored is the same as the original but for its numbers.
 * The parts' prices come with the backup, so a product comes back at its old price. Nothing goes to the server until the quote is saved.
 */
class QuoteRestore {
	static #LATER = "quoteRestoreFor"; //set by Restore Backup on the quote's main page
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

	/** 0 while the quote hasn't been saved yet: it has no files then */
	static get orderId() {
		let page = getCorebridgePageWindow();
		return page.OrderProperties.IsDraft ? 0 : Number(page.CurrentOrder?.Id) || 0;
	}

	/** @returns {{name: string, quantity: number, total: number, partNames: string[], saved: object, parts: object[], quantities: object[]}[]} */
	static unpack(backup) {
		let page = getCorebridgePageWindow(), {order, parts, quantities} = structuredClone(backup);
		let info = page.PopulateOrderExtractMinify(order.OrderInformation.OrderInformation);
		page.IntegratePart(info.OrderProducts, order.OrderInformation.Parts);
		page.SetIndexValueHelper(info);
		page.SetVariableAndPropertyByBaseTemplateJsonHelper(info, true);
		let charts = Array.isArray(order.PartDiscountQuantitiesByPartId) ? order.PartDiscountQuantitiesByPartId : [];
		return info.OrderProducts.map(saved => {
			let shortParts = (saved.PartPeekViews?.length ? saved.PartPeekViews : saved.Parts) ?? [];
			return {
				name: saved.Description?.trim() || "(no name)", quantity: saved.Qty, total: Number(saved.TotalPrice) || 0, partNames: shortParts.map(part => part.PartDescription), saved,
				quantities: quantities?.[saved.Id] ?? [], charts,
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
	}

	/** The quote's own discount (Step 3) isn't put back, so the window says if it's another one now. @returns {string} "" if it had none */
	static describeDiscount(backup) {
		let info = getCorebridgePageWindow().PopulateOrderExtractMinify(structuredClone(backup.order.OrderInformation.OrderInformation));
		return QuoteRestore.#describe(Number(info.DiscountPercentage) || 0, Number(info.DiscountPrice) || 0);
	}
	static describeCurrentDiscount() {
		let {CurrentOrder} = getCorebridgePageWindow();
		return QuoteRestore.#describe(Number(CurrentOrder.DiscountPercentage()) || 0, Number(CurrentOrder.DiscountPrice()) || 0);
	}
	static #describe(share, amount) {
		return share ? roundNumber(share * 100, 2) + "%" : amount ? "$" + amount.toFixed(2) : "";
	}

	/**
	 * Adds them at the bottom. If one can't be added, the ones before it are taken off again, so it's all or nothing.
	 * @param {object[]} entries from unpack() @param {{isWhole?: boolean}} [options] isWhole: then everything that was on the quote before is taken off
	 * @returns {Promise<{product: object, entry: object}[]>}
	 */
	static async addProducts(entries, {isWhole = false} = {}) {
		if(!await waitForCorebridgeRequestsIdle({initialDelay: 0, timeout: 30000})) throw new Error("Corebridge is still busy");
		let page = getCorebridgePageWindow(), order = page.CurrentOrder, before = [...order.OrderProducts()], added = [];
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
		}
		page.Pe_Recalc.RecalculatePricing(page.OrderProperties.UseTheLatestProductSetupfee);
		for(let {product} of added) for(let part of product.Parts()) page.OrderStep2.ProductPart_Visiblity(part, false, true, false, null); //closed
		await waitForCorebridgeRequestsIdle();
		return added;
	}

	static #build({saved, parts, quantities, charts}, others) {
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
		Object.assign(data, {Id: 0, ItemAction: CLONE, CloneSourceId: null, ProductNoteList: []});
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
		product.ProductNoteList = [];
		product.MultiQuantitiesIsLoaded(true); //or Corebridge asks its server for them
		product.MultiQuantityExists(quantities.length > 0);
		for(let part of product.Parts()) {
			let chart = charts.find(other => other.PartId === part.PartId);
			if(part.Part && chart) part.Part.SetPartPricingDiscountCharts(chart.PartDiscountQuantitiesChart);
		}
		if(product.Parts().length !== parts.length) throw new Error("Not all of its parts could be put back: " + (saved.Description ?? ""));
		return product;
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
