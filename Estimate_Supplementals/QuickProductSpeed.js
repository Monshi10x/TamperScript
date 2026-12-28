/*
                Quick product speed

  Where the time went (measured on QT-22168, 121 parts, 28 Dec 2026), and what fixes each part of it:
  1. After the product arrives, Corebridge saves a draft of the whole quote with a synchronous request (2.9 MB, 3.1-3.5s to upload, as the
     server is overseas), so the page is frozen until it's done. This was most of the wait.
     -> BackgroundDraft sends the same draft in the background, once the adding is over. Several products added in a row share one draft.
  2. It then "clicks" every window's close button: 46 of them, 43 with nothing attached, 7-10ms each because each click goes up through
     the whole form (0.35-0.45s).
     -> installHiddenCloseFix() leaves out the ones that can't do anything.
  3. The Add Quick Product window made three requests, one after the other, before it listed anything (0.8s, then 0.3s for every search,
     page and category).
     -> QuickProductWindow gets the window ready as the mouse reaches Add, and answers the list from the copy CatalogueCache already has.
  Tried on that quote with made-up replies: the page was free 0.2-0.5s after the product arrived, instead of 4.1-4.5s. The window listed in
  0.2s instead of 0.8s, and a search took 0.05s. What's left is Corebridge's server making the product. Each add logs its times in the console.
*/

/** Corebridge's own Add Quick Product window, without the waiting. */
class QuickProductWindow {
	static #GLOBAL_TYPE = 2; //"Global" quick products, which is what the saved list holds
	static #isPrefetched = false;
	static #saved = {text: null, reply: null};

	/** Fetches the window's layout and its categories, both of which Corebridge keeps for as long as the page is open. */
	static prefetch() {
		if(QuickProductWindow.#isPrefetched) return;
		QuickProductWindow.#isPrefetched = true;
		QuickProductWindow.#prefetch().catch(error => {
			QuickProductWindow.#isPrefetched = false; //Corebridge asks for them itself when the window opens
			console.warn("[Quick product] Couldn't get the window ready", error);
		});
	}

	static async #prefetch() {
		let page = getCorebridgePageWindow();
		let search = page.pdp_search;
		let get = async url => {
			let response = await fetch(url, {credentials: "include", headers: {"x-requested-with": "XMLHttpRequest"}});
			if(!response.ok) throw new Error("HTTP " + response.status);
			return await response.text();
		};
		let [layout, categoriesText] = await Promise.all([
			search.QuickProductAddHtmlCache ? null : get("/SalesModule/Orders/CreateOrderStatic/QuickProductAdd.htm" + page.OrderProperties.Version),
			search.CategoriesPopulateResultData ? null : get(page.ResolveAPIPath("/PredefinedProduct/GetPredefinedProductCategories") + "?TypeId=" + QuickProductWindow.#GLOBAL_TYPE)
		]);
		//the window may have been opened in the meantime
		if(layout && layout.includes("PredefinedProducts") && !search.QuickProductAddHtmlCache) search.QuickProductAddHtmlCache = layout;
		if(categoriesText && !search.CategoriesPopulateResultData) {
			let categories = page.JSON.parse(categoriesText);
			if(categories.IsSuccess && categories.CTypeId === QuickProductWindow.#GLOBAL_TYPE) search.CategoriesPopulateResultData = categories;
		}
	}

	/**
	 * A source for CorebridgeRequestAnswers. Searches the way the server does (name or category, case ignored): the results were the same, in
	 * the same order, for 16 searches and 8 categories.
	 */
	static answerList(url, body) {
		if(!String(url).endsWith("/PredefinedProducts.asmx/GetPredefinedProducts")) return null;
		let request = JSON.parse(body);
		let length = Number(request.iDisplayLength);
		let isSupported = Number(request.typeId) === QuickProductWindow.#GLOBAL_TYPE
			&& Number(request.iSortCol_0) === 1 //the name
			&& String(request.showActive) === "true"
			&& !Number(request.accId) && !request.sSearch_1 && !request.sSearch_2
			&& length > 0 && request.pageIndex >= 1;
		let list = isSupported ? QuickProductWindow.#getList() : null;
		if(!list) return null;

		let text = String(request.txSearch ?? "").toLowerCase();
		let categoryId = Number(request.categoryId) || 0;
		let found = list.aaData.filter(product => {
			let categories = product.PredefinedProductCategories || [];
			if(categoryId && !categories.some(category => category.Id === categoryId)) return false;
			return !text || [product, ...categories].some(({Name}) => String(Name ?? "").toLowerCase().includes(text));
		});
		if(request.sSortDir_0 === "desc") found.reverse();
		let start = (request.pageIndex - 1) * length;
		let reply = {...list, sEcho: request.sEcho, iTotalRecords: found.length, iTotalDisplayRecords: found.length, aaData: found.slice(start, start + length)};

		QuickProductWindow.#recheck();
		return () => JSON.stringify({d: JSON.stringify(reply)});
	}

	static #getList() {
		let text = CatalogueCache.getText("quickProducts");
		if(!text) return null;
		if(text !== QuickProductWindow.#saved.text) QuickProductWindow.#saved = {text, reply: JSON.parse(JSON.parse(text).d)};
		let reply = QuickProductWindow.#saved.reply;
		return reply.IsSuccess && reply.aaData.length > 0 && reply.aaData.length >= reply.iTotalRecords ? reply : null;
	}

	/** Checks the list while it's on show, so a quick product just made or renamed elsewhere turns up by itself. */
	static async #recheck() {
		let hasChanged = await CatalogueCache.recheck("quickProducts", {ifOlderThanMs: 60000});
		if(!hasChanged || !document.querySelector("#PredefinedProducts")?.getClientRects().length) return;
		getCorebridgePageWindow().pdp_search.PdpSearchTable?.fnDraw(false);
	}
}

/**
 * Sends the draft Corebridge saves after a quick product in the background, once things are quiet.
 * Only for a quote that has an id: a new one takes on the reply to its first draft, so nothing may change in the meantime.
 * Saving the quote waits for a draft that's on its way. Otherwise the older copy could arrive last.
 */
class BackgroundDraft {
	static #QUIET_MS = 1500;
	static #LONGEST_WAIT_MS = 20000;
	static #TIMEOUT_MS = 90000;

	static #timer = 0;
	static #askedAt = 0;
	static #lastInputAt = 0;
	static #sending = null; //a promise while a draft is on its way
	static #newestDate = null; //when the server last changed the quote, as it told us
	static #originalSave = null;

	static get isSending() {
		return BackgroundDraft.#sending !== null;
	}

	static install() {
		let page = getCorebridgePageWindow();
		let step2 = page.OrderStep2;
		let step3 = page.OrderStep3;
		if(typeof step2?.SaveDraftOrder !== "function" || typeof step3?.Order_SaveOrder !== "function" || step2.SaveDraftOrder.isTamperBackground) return;

		let originalDraft = step2.SaveDraftOrder;
		BackgroundDraft.#originalSave = originalDraft;
		step2.SaveDraftOrder = function(onSuccess, onError, onFinished, isAsync, isQuickProduct) {
			let isBackground = isQuickProduct === true && isAsync === false && page.CurrentOrder.Id > 0;
			if(isBackground) {
				BackgroundDraft.#schedule();
				onFinished(); //takes the loading cover off the window
				return;
			}
			clearTimeout(BackgroundDraft.#timer); //this one has everything in it
			BackgroundDraft.#afterSending(() => originalDraft.apply(this, arguments));
		};
		step2.SaveDraftOrder.isTamperBackground = true;

		let originalSave = step3.Order_SaveOrder;
		step3.Order_SaveOrder = function() {
			return BackgroundDraft.#afterSending(() => {
				let result = originalSave.apply(this, arguments);
				if(step3.Order_SaveOrderInProgress) clearTimeout(BackgroundDraft.#timer); //the save has everything in it
				return result;
			}, {message: "Finishing the draft..."});
		};

		let noteInput = () => {BackgroundDraft.#lastInputAt = Date.now();};
		["pointerdown", "keydown", "wheel"].forEach(type => document.addEventListener(type, noteInput, {capture: true, passive: true}));
	}

	/** Runs it straight away, or once the draft on its way has arrived. */
	static #afterSending(run, {message = null} = {}) {
		if(!BackgroundDraft.#sending) {
			BackgroundDraft.#keepNewestDate();
			return run();
		}
		let page = getCorebridgePageWindow();
		if(message) page.showUpdatingBox(message);
		BackgroundDraft.#sending.then(() => {
			if(message) page.hideUpdatingBox();
			BackgroundDraft.#afterSending(run, {message});
		});
	}

	static #schedule() {
		BackgroundDraft.#askedAt = Date.now();
		BackgroundDraft.#plan(BackgroundDraft.#QUIET_MS);
	}

	static #plan(delay) {
		clearTimeout(BackgroundDraft.#timer);
		BackgroundDraft.#timer = setTimeout(() => BackgroundDraft.#sendWhenQuiet(), delay);
	}

	static #sendWhenQuiet() {
		let page = getCorebridgePageWindow();
		let isBusy = BackgroundDraft.isSending || page.jQuery.active > 0 || isLoading() || isSaveInProgress() || page.OrderStep3.Order_SaveOrderInProgress;
		//packing up the quote holds the page for about 0.1s, so not while someone is typing
		let isInUse = Date.now() - BackgroundDraft.#lastInputAt < BackgroundDraft.#QUIET_MS && Date.now() - BackgroundDraft.#askedAt < BackgroundDraft.#LONGEST_WAIT_MS;
		if(isBusy || isInUse) BackgroundDraft.#plan(300);
		else BackgroundDraft.#send();
	}

	static #send() {
		let page = getCorebridgePageWindow();
		BackgroundDraft.#keepNewestDate();
		let sending = new Promise(resolve => {
			setTimeout(resolve, BackgroundDraft.#TIMEOUT_MS); //never hold up a save for ever
			let onError = (data, message) => console.warn("[Quick product] The draft wasn't saved. Saving the quote still saves everything.", message);
			try {
				BackgroundDraft.#originalSave.call(page.OrderStep2, () => { }, onError, resolve, true, true);
			} catch(error) {
				onError(null, error);
				resolve();
			}
		}).then(() => {
			BackgroundDraft.#sending = null;
			BackgroundDraft.#noteDate();
		});
		BackgroundDraft.#sending = sending;
	}

	/*
	  The reply says when the server changed the quote, and Corebridge refuses to save a copy with an older date ("Estimate copy is
	  outdated"). A repricing that was asked for before the reply arrived puts the old date back, so the newest one is kept here.
	*/
	static #noteDate() {
		let page = getCorebridgePageWindow();
		let date = page.CurrentOrder.ModifiedDate;
		if(date) BackgroundDraft.#newestDate = page.JSON.parse(page.ko.toJSON(date));
	}

	static #keepNewestDate() {
		let current = getCorebridgePageWindow().CurrentOrder.ModifiedDate;
		if(!BackgroundDraft.#newestDate || typeof current?.SetValues !== "function") return;
		let getTime = ({DateTimeOffset}) => Date.parse(typeof DateTimeOffset === "function" ? DateTimeOffset() : DateTimeOffset);
		if(getTime(current) < getTime(BackgroundDraft.#newestDate)) current.SetValues(BackgroundDraft.#newestDate);
	}
}

/** Makes $(".simplemodal-close").trigger("click") leave out buttons that aren't on the screen and have nothing attached to them. */
function installHiddenCloseFix() {
	let pageJQuery = getCorebridgePageWindow().jQuery;
	let jQueryEvent = pageJQuery?.event;
	if(!jQueryEvent || typeof jQueryEvent.trigger !== "function" || jQueryEvent.trigger.isTamperCloseFixed) return;
	let doesNothing = element => /^(DIV|SPAN|IMG)$/.test(element.tagName)
		&& element.classList.contains("simplemodal-close")
		&& !element.onclick
		&& !pageJQuery._data(element, "events")?.click
		&& element.getClientRects().length === 0;

	let originalTrigger = jQueryEvent.trigger;
	let trigger = function(event, data, element) {
		if(event === "click" && element?.nodeType === 1 && doesNothing(element)) return;
		return originalTrigger.apply(this, arguments);
	};
	trigger.isTamperFast = originalTrigger.isTamperFast;
	trigger.isTamperCloseFixed = true;
	jQueryEvent.trigger = trigger;
}

/** One line in the console for every quick product and its draft, to see where the time goes. */
function installQuickProductTimes() {
	let pageJQuery = getCorebridgePageWindow().jQuery;
	if(typeof pageJQuery?.ajaxPrefilter !== "function") return;
	let seconds = ms => (ms / 1000).toFixed(1) + "s";
	pageJQuery.ajaxPrefilter((options, original, request) => {
		let isAdd = String(options.url).endsWith("/AddPredefinedProductToOrder");
		if(!isAdd && !String(options.url).endsWith("/SaveDraft")) return;
		let startedAt = performance.now();
		let size = Math.round(String(options.data ?? "").length / 1024) + " KB sent";
		request.always(() => {
			let repliedAt = performance.now();
			let server = seconds(repliedAt - startedAt);
			if(!isAdd) console.log("[Quick product] Draft saved in " + server + (options.async === false ? " with the page frozen" : " in the background") + " (" + size + ")");
			else setTimeout(() => console.log("[Quick product] Server " + server + " (" + size + "), page " + seconds(performance.now() - repliedAt)), 0);
		});
	});
}

/** @param {CorebridgeRequestAnswers} answers */
function installQuickProductSpeed(answers) {
	answers.add((url, body) => QuickProductWindow.answerList(url, body));
	installHiddenCloseFix();
	installQuickProductTimes();
	let hasSaveFunctions = () => {
		let {OrderStep2, OrderStep3} = getCorebridgePageWindow();
		return typeof OrderStep2?.SaveDraftOrder === "function" && typeof OrderStep3?.Order_SaveOrder === "function"; //waitUntil needs exactly true
	};
	waitUntil(hasSaveFunctions, {interval: 200, timeout: 60000, showToast: false, label: "Corebridge's save functions"})
		.then(() => BackgroundDraft.install())
		.catch(error => console.warn("[Quick product] Drafts are saved Corebridge's way", error));
}
