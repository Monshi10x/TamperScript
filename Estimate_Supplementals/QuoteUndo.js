/**
 * Ctrl+Z for parts and products that were deleted by mistake (user's request). The last ten are kept until the quote is saved or the page is left, and go back where
 * they were, or at the bottom when nothing that was round them is left (user rule).
 *
 * It's the very same Knockout model that goes back, with its own saved number, as Corebridge does itself when its server refuses a delete (ProductPart_RemovePartProcess,
 * Product_RemoveProductPopulate). On a saved quote the server only hears of a delete when the quote is saved, so for the server nothing has happened. After a save
 * the number is gone there, so what's kept is let go. (A new quote only has a draft there, which is saved again: #saveDraft.)
 * Keeping them costs nothing until something is deleted, and then only the memory it already had.
 */
class QuoteUndo {
	static #LIMIT = 10; //the biggest product seen was 0.5 MB, on a page of over 100 MB
	static #TOAST_MS = 10000;

	static #deleted = []; //{product, part (null = the product itself), name, before, after (what was round it, the nearest first), mates (the other parts of its group), toast}, the last one last
	static #asked = null; //what the question was about. Corebridge also takes out an empty product itself, when a quick product goes in its place
	static #ownDeletes = new WeakSet(); //parts our own code is taking out: a move, or travel that's worked out again
	static #isInstalled = false;
	static #isBusy = false;

	/** Each tick, because Corebridge's page isn't ready at once */
	static tick() {
		let page = getCorebridgePageWindow();
		if(!QuoteUndo.#isInstalled) QuoteUndo.#install(page);
		if(page.OrderStep3?.Order_SaveOrderInProgress) QuoteUndo.#forget();
	}

	/** This part's next delete isn't a person's, so there's nothing to undo */
	static ignore(part) {QuoteUndo.#ownDeletes.add(part);}

	static #install(page) {
		let step2 = page.OrderStep2, step3 = page.OrderStep3;
		if(typeof step2?.ProductPart_RemovePartProcess !== "function" || typeof step2.Product_RemoveProductPopulate !== "function" || typeof step3?.Order_SaveOrder !== "function") return;
		QuoteUndo.#isInstalled = true;

		//both only ask. The model's own function runs once the answer is yes
		let removePart = step2.ProductPart_RemovePartProcess;
		step2.ProductPart_RemovePartProcess = function(part, product) {
			QuoteUndo.#asked = part;
			QuoteUndo.#watch(product, "RemovePart", () => product.Parts(), (part, before) => {
				if(QuoteUndo.#ownDeletes.delete(part)) return;
				let mates = part.LineItemLabelMinor() ? before.filter(other => other !== part && other.LineItemLabelMinor() && other.LineItemLabelMajor() === part.LineItemLabelMajor()) : [];
				for(let other of QuoteUndo.#deleted) if(other.mates.includes(part)) mates.push(other.part); //a whole group deleted one by one
				QuoteUndo.#note({product, part, name: part.PartDescription() || part.Part?.DetailedName || "part", mates}, before);
			});
			return removePart.apply(this, arguments);
		};
		let removeProduct = step2.Product_RemoveProductPopulate;
		step2.Product_RemoveProductPopulate = function(product) {
			QuoteUndo.#asked = product;
			QuoteUndo.#watch(page.CurrentOrder, "RemoveOrderProduct", () => page.CurrentOrder.OrderProducts(), (product, before) => QuoteUndo.#note({product, part: null, name: product.Description() || "product", mates: []}, before));
			return removeProduct.apply(this, arguments);
		};
		let save = step3.Order_SaveOrder;
		step3.Order_SaveOrder = function() {
			let result = save.apply(this, arguments);
			if(step3.Order_SaveOrderInProgress) QuoteUndo.#forget();
			return result;
		};
		//on the window, so that a menu with an undo of its own (Window) comes first
		window.addEventListener("keydown", QuoteUndo.#onKey);
	}

	/** Reports what a model's own remove function really took out. Once for each model */
	static #watch(model, functionName, getList, onRemoved) {
		let remove = model[functionName];
		if(remove.isTamperWatched) return;
		model[functionName] = function() {
			let before = [...getList()];
			let result = remove.apply(this, arguments);
			let after = getList();
			for(let item of before) if(item === QuoteUndo.#asked && !after.includes(item)) onRemoved(item, before);
			return result;
		};
		model[functionName].isTamperWatched = true;
	}

	/** @param {Array} list what was in the product, or on the quote, just before the delete */
	static #note(entry, list) {
		//with the ones deleted before it in their places too, so that they can be undone in any order
		let whole = [...list];
		for(let other of [...QuoteUndo.#deleted].reverse()) {
			if(Boolean(other.part) !== Boolean(entry.part) || (entry.part && !QuoteUndo.#isSame(other.product, entry.product))) continue;
			whole.splice(QuoteUndo.#findPlace(other, whole).index, 0, other.part ?? other.product);
		}
		let index = whole.indexOf(entry.part ?? entry.product);
		entry.before = whole.slice(0, index).reverse();
		entry.after = whole.slice(index + 1);

		QuoteUndo.#deleted.push(entry);
		if(QuoteUndo.#deleted.length > QuoteUndo.#LIMIT) QuoteUndo.#drop(QuoteUndo.#deleted[0]);
		entry.toast = Toast.notify("Deleted " + QuoteUndo.#short(entry.name), QuoteUndo.#TOAST_MS, {
			position: "top-right", icon: "\u21b6", closeOnClick: false,
			actions: [{label: "Undo (Ctrl+Z)", onClick: () => QuoteUndo.#undo(entry)}]
		});
	}

	/** Corebridge can have made an item's model again since. A new one has no saved number yet, so there it goes by its place number and name */
	static #isSame(a, b) {
		if(a === b) return true;
		if(a.Id !== b.Id) return false;
		let getName = item => (item.PartDescription ?? item.Description)();
		return a.Id > 0 || (a.Index === b.Index && getName(a) === getName(b));
	}

	/** Beside the nearest thing that was beside it and still is there. Nothing left: the bottom */
	static #findPlace({before, after, mates}, list) {
		let isMate = item => mates.includes(item);
		let find = items => {
			for(let item of items) {
				let index = list.findIndex(other => QuoteUndo.#isSame(other, item));
				if(index > -1) return index;
			}
			return -1;
		};
		for(let [above, below] of [[before.filter(isMate), after.filter(isMate)], [before, after]]) { //its own group first
			let previous = find(above);
			if(previous > -1) return {index: previous + 1, isOldPlace: true};
			let next = find(below);
			if(next > -1) return {index: next, isOldPlace: true};
		}
		return {index: list.length, isOldPlace: list.length === 0};
	}

	static #short(name) {return name.length > 70 ? name.slice(0, 67) + "\u2026" : name;}

	static #drop(entry) {
		QuoteUndo.#deleted = QuoteUndo.#deleted.filter(other => other !== entry);
		entry.toast?.dismiss();
	}

	static #forget() {for(let entry of QuoteUndo.#deleted) QuoteUndo.#drop(entry);}

	static #onKey = event => {
		if(event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "z") return;
		//typing has its own undo
		if(event.target.matches?.("input:not([type=checkbox], [type=radio], [type=button]), textarea, select, [contenteditable=true], [contenteditable=true] *")) return;
		if(!QuoteUndo.#deleted.length || QuoteUndo.#isBehindWindow()) return;
		event.preventDefault();
		if(!event.repeat) QuoteUndo.#undo(QuoteUndo.#deleted.at(-1));
	};

	static #isBehindWindow() {
		let list = document.querySelector("#orderProductBody");
		if(!list?.getClientRects().length) return true; //another step
		return isConfirmingModalYesNoOpen() || [...document.querySelectorAll(".modalOpaqueBackground")].some(box => box.getClientRects().length);
	}

	static async #undo(entry) {
		if(QuoteUndo.#isBusy || !QuoteUndo.#deleted.includes(entry)) return;
		QuoteUndo.#isBusy = true;
		try {
			//it may still be working out the prices without it
			if(!await waitForCorebridgeRequestsIdle({initialDelay: 0})) {
				Toast.warn("Corebridge is still busy: try the undo again in a moment", 5000, {position: "top-right"});
				return;
			}
			if(!QuoteUndo.#deleted.includes(entry)) return; //saved meanwhile
			QuoteUndo.#drop(entry);
			let element = entry.part ? QuoteUndo.#putBackPart(entry) : QuoteUndo.#putBackProduct(entry);
			if(!element) return;
			element.toggleAttribute("data-put-back", true);
			element.addEventListener("animationend", event => {if(event.target === element) element.removeAttribute("data-put-back");});
			element.scrollIntoView({behavior: "smooth", block: entry.part ? "center" : "start"});
		} catch(error) {
			console.error("[Undo]", error);
			Toast.error("Couldn't put " + QuoteUndo.#short(entry.name) + " back. Check the quote before you save it", 0, {position: "top-right", closeButton: true});
		} finally {
			QuoteUndo.#isBusy = false;
		}
	}

	/** Two new ones can't share an Index: Corebridge gives the next free one, which can be the deleted one's */
	static #makeIndexFree(item, others, page) {
		if(others.some(other => other.Index === item.Index)) item.Index = page.GenerateIndex(others);
	}

	static #putBackPart(entry) {
		let {part, name} = entry;
		let page = getCorebridgePageWindow(), products = page.CurrentOrder.OrderProducts();
		let product = products.find(other => other === entry.product) ?? products.find(other => QuoteUndo.#isSame(other, entry.product));
		if(!product) {
			Toast.warn("Not put back: the product it was in isn't on the quote any more", 6000, {position: "top-right"});
			return null;
		}
		let parts = product.Parts();
		if(parts.includes(part) || (part.Id > 0 && parts.some(other => other.Id === part.Id))) return null; //Corebridge has put it back itself

		QuoteUndo.#makeIndexFree(part, parts, page);
		let {index, isOldPlace} = QuoteUndo.#findPlace(entry, parts);
		let group = QuoteUndo.#findGroup(entry, parts, index);
		if(group) {
			part.LineItemLabelMajor(group.LineItemLabelMajor());
			part.LineItemLabelMinor(part.LineItemLabelMinor() || 1); //PartsMoveEvent gives it its letter
		} else {
			while(QuoteUndo.#isInsideGroup(parts, index)) index++; //one made since: a group's parts have to stay together
			part.LineItemLabelMajor(page.GenerateLineItemMajor(parts));
			//the rest of its group can still be undone as well, and joins it then
			if(!entry.mates.some(mate => QuoteUndo.#deleted.some(other => other.part === mate))) part.LineItemLabelMinor(null);
		}
		part.SetParentObject(product);
		if(part.ModeId() !== 2) part.ModeId(2); //it was being edited
		product.Parts.splice(index, 0, part);
		product.PartsMoveEvent({item: part}); //the numbers, and its drawing: the same as after Corebridge's own drag
		page.Pe_Recalc.RecalculatePricing(page.OrderProperties.UseTheLatestProductSetupfee, product.Index);
		page.OrderStep2.Product_RefreshMultiQuantities(product.Index);
		QuoteUndo.#saveDraft(page);
		Toast.success("Put back " + QuoteUndo.#short(name) + (isOldPlace ? " in product " : ", at the bottom of product ") + product.LineItemOrder()
			+ (entry.mates.length && !part.LineItemLabelMinor() ? ". It isn't in its group any more" : ""), 4000, {position: "top-right"});
		return document.getElementById("ord_prod_part_" + product.Index + "_" + part.Index);
	}

	/** A part of the group it was in that's beside its place, if that's still a group */
	static #findGroup({mates}, parts, index) {
		return [parts[index - 1], parts[index]].find(other => other?.LineItemLabelMinor() && mates.some(mate => QuoteUndo.#isSame(mate, other))) ?? null;
	}

	static #isInsideGroup(parts, index) {
		let previous = parts[index - 1], next = parts[index];
		return Boolean(previous?.LineItemLabelMinor() && next?.LineItemLabelMinor() && previous.LineItemLabelMajor() === next.LineItemLabelMajor());
	}

	/** A quote that hasn't been saved yet has a draft on the server, and Corebridge saved it again without the deleted item */
	static #saveDraft(page) {
		if(page.OrderProperties.IsEditMode && !page.OrderProperties.IsDraft) return;
		page.showUpdatingBox("Saving the draft..."); //its reply can change the quote, so nothing is typed meanwhile
		page.OrderInitialize.OrderInformationAjaxInProcess = true;
		let onError = (data, message) => console.warn("[Undo] The draft wasn't saved. Saving the quote still saves everything.", message);
		page.OrderStep2.SaveDraftOrder(() => { }, onError, () => {
			page.OrderInitialize.OrderInformationAjaxInProcess = false;
			page.hideUpdatingBox();
		}, true, false);
	}

	static #putBackProduct(entry) {
		let {product} = entry;
		let page = getCorebridgePageWindow(), order = page.CurrentOrder, products = order.OrderProducts();
		if(products.includes(product) || (product.Id > 0 && products.some(other => other.Id === product.Id))) return null;

		QuoteUndo.#makeIndexFree(product, products, page);
		product.SetParentObject(order);
		let {index, isOldPlace} = QuoteUndo.#findPlace(entry, products);
		order.OrderProducts.splice(index, 0, product);
		order.OrderProductsMoveEvent({item: product});
		page.Pe_Recalc.RecalculatePricing(page.OrderProperties.UseTheLatestProductSetupfee);
		for(let part of product.Parts()) page.OrderStep2.ProductPart_Visiblity(part, false, true, false, null); //closed
		QuoteUndo.#saveDraft(page);
		Toast.success("Put back " + QuoteUndo.#short(product.Description() || "the product") + (isOldPlace ? ", as product " : ", at the bottom, as product ") + product.LineItemOrder(), 4000, {position: "top-right"});
		return document.getElementById("ord_prod_model_item_" + product.Index);
	}
}
