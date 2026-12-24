/*
                Quote load accelerator

  Why opening parts was slow (measured on QT-22168, 121 parts, Dec 2026):
  1. Corebridge calls $('.help').tooltip() on EVERY help icon on the page (5,000+) up to 4 times per part opened. The plugin isn't
     idempotent, so each call froze the page ~200-300ms and added another set of hover handlers to every icon.
     -> installHelpTooltipFix() sets up each icon once.
  2. Part details are only fetched when a part is opened (~650ms each).
     -> QuoteLoadAccelerator fetches them all in the background with Corebridge's own loader, without opening or closing anything.
  3. Corebridge's open/close slide takes 400ms.
     -> installFasterPartToggle() shortens it.

  Don't swap in Corebridge's bulk endpoint (GetOrderProductPart?productId=) to save time: it returns Width/Height in mm, whereas
  GetOrderProductPartByOppId (used here) returns inches.
*/

/** Makes Corebridge's $(...).tooltip() skip elements that are already set up. The tooltip's text is read on hover, so it never goes stale. */
function installHelpTooltipFix() {
	let pageJQuery = getCorebridgePageWindow().jQuery;
	let originalTooltip = pageJQuery && pageJQuery.fn.tooltip;
	if(typeof originalTooltip !== "function" || originalTooltip.isTamperFixed) return;
	//only patch the plugin this was tested with
	if(!Function.prototype.toString.call(originalTooltip).includes("divToolTip")) {
		console.warn("[Quote load] Corebridge's tooltip plugin has changed - tooltip fix not applied.");
		return;
	}

	let initialised = new WeakSet();
	let fixedTooltip = function(options) {
		if(options) return originalTooltip.apply(this, arguments);
		let newElements = this.filter(function() {
			if(initialised.has(this)) return false;
			initialised.add(this);
			return true;
		});
		if(newElements.length > 0) originalTooltip.call(newElements);
		return this;
	};
	fixedTooltip.isTamperFixed = true;
	pageJQuery.fn.tooltip = fixedTooltip;
}

/** Shortens Corebridge's 400ms open/close slide. */
function installFasterPartToggle(maximumMs = 80) {
	let ordui = getCorebridgePageWindow().Ordui;
	let originalToggle = ordui && ordui.ToggleExpand;
	if(typeof originalToggle !== "function" || originalToggle.isTamperFaster) return;

	let fasterToggle = function(icon, content, speed, ...rest) {
		return originalToggle.call(this, icon, content, typeof speed === "number" ? Math.min(speed, maximumMs) : speed, ...rest);
	};
	fasterToggle.isTamperFaster = true;
	ordui.ToggleExpand = fasterToggle;
}

/**
 * If a part is already being fetched, a second call for it waits for that request instead of sending another.
 * Without this, opening/editing a part mid-preload would load it twice, and the second response could overwrite an edit.
 */
function installPartRequestSharing(options = {}) {
	let timeoutMs = options.timeoutMs || 30000;
	let orderStep1 = getCorebridgePageWindow().OrderStep1;
	let originalLoad = orderStep1 && orderStep1.GetOrderProductPartByOppIndex;
	if(typeof originalLoad !== "function" || originalLoad.isTamperShared) return;

	let requests = new Map(); //part view-model -> {startedAt, successCallbacks}

	let sharedLoad = function(productIndex, partIndex, onSuccess, onNotNeeded, product, part, tag, criteria, doNotLockProduct) {
		if(!product) product = getCorebridgePageWindow().CurrentOrder.OrderProducts().find(item => item.Index == productIndex);
		if(product && !part) part = product.Parts().find(item => item.Index == partIndex);
		if(!part) return originalLoad.apply(this, arguments);

		let existing = requests.get(part);
		if(existing && Date.now() - existing.startedAt < timeoutMs) {
			existing.successCallbacks.push(onSuccess);
			return;
		}

		let request = {startedAt: Date.now(), successCallbacks: [onSuccess]};
		requests.set(part, request);
		let finish = () => {
			if(requests.get(part) === request) requests.delete(part);
		};
		originalLoad.call(this, productIndex, partIndex, (...results) => {
			finish();
			request.successCallbacks.forEach(callback => {if(callback) callback(...results);});
		}, (...results) => {
			finish();
			if(onNotNeeded) onNotNeeded(...results);
		}, product, part, tag, criteria, doNotLockProduct);
	};
	sharedLoad.isTamperShared = true;
	orderStep1.GetOrderProductPartByOppIndex = sharedLoad;
}

class QuoteLoadAccelerator {
	static #holdCount = 0;

	/** Stops new preload requests (e.g. while a tool waits for Corebridge to be idle before saving a part). Always pair with release(). */
	static hold() {QuoteLoadAccelerator.#holdCount++;}
	static release() {QuoteLoadAccelerator.#holdCount = Math.max(0, QuoteLoadAccelerator.#holdCount - 1);}

	#activeLoad = null;
	#progressListeners = new Set();
	#progress = {completed: 0, total: 0};

	/**
	 * @param {object} [options]
	 * @param {number} [options.concurrency=10] Corebridge's server gets no faster above ~10 at once
	 * @param {number} [options.partTimeoutMs=30000]
	 * @param {boolean} [options.autoStart=true] load every part as soon as the quote is ready
	 */
	constructor(options = {}) {
		this.concurrency = options.concurrency ?? 10;
		this.partTimeoutMs = options.partTimeoutMs ?? 30000;

		installHelpTooltipFix();
		installFasterPartToggle();
		installPartRequestSharing({timeoutMs: this.partTimeoutMs});
		if(options.autoStart ?? true) this.#autoStart();
	}

	/**
	 * Loads the details of every part that isn't loaded yet, nearest to the screen first. Joins a load that is already running.
	 * @param {object} [options]
	 * @param {Function} [options.onProgress] called with {completed, total}
	 * @returns {Promise<{completed: number, total: number}>}
	 */
	async loadAll(options = {}) {
		let onProgress = typeof options.onProgress === "function" ? options.onProgress : null;
		if(onProgress) this.#progressListeners.add(onProgress);
		try {
			if(!this.#activeLoad) this.#activeLoad = this.#run().finally(() => {this.#activeLoad = null;});
			else if(onProgress) onProgress({...this.#progress});
			return await this.#activeLoad;
		} finally {
			if(onProgress) this.#progressListeners.delete(onProgress);
		}
	}

	async #autoStart() {
		try {
			await waitUntil(() => this.#isQuoteReady(), {interval: 250, timeout: 120000, showToast: false, label: "the quote to load"});
			let startedAt = Date.now();
			let result = await this.loadAll();
			if(result.total > 0) console.log("[Quote load] " + result.completed + " of " + result.total + " parts ready in " + ((Date.now() - startedAt) / 1000).toFixed(1) + "s");
		} catch(error) {
			console.warn("[Quote load] Parts were not preloaded - they will load when opened.", error);
		}
	}

	#isQuoteReady() {
		let page = getCorebridgePageWindow();
		return page.CurrentOrder.OrderProducts().length > 0 && !this.#isPaused() && page.jQuery.active === 0;
	}

	#isPaused() {
		return QuoteLoadAccelerator.#holdCount > 0 || getCorebridgePageWindow().OrderInitialize.OrderInformationAjaxInProcess === true;
	}

	async #run() {
		let attempted = new WeakSet();
		let failed = false;
		this.#progress = {completed: 0, total: this.#findPendingParts(attempted).length};
		this.#notifyProgress();

		let loadNext = async () => {
			while(!failed) {
				if(this.#isPaused()) {
					await sleep(100);
					continue;
				}
				//looked up fresh each time, so parts deleted or opened by the user meanwhile are skipped
				let next = this.#findPendingParts(attempted)[0];
				if(!next) return;
				attempted.add(next.part);

				if(await this.#loadPart(next)) {
					this.#progress.completed++;
					this.#notifyProgress();
				} else {
					failed = true; //don't keep hitting a server that's failing; unloaded parts still load when opened
					console.warn("[Quote load] Stopped preloading: a part didn't load.");
				}
			}
		};

		await Promise.all(Array.from({length: Math.min(this.concurrency, this.#progress.total)}, loadNext));
		return {...this.#progress};
	}

	/** Parts saved in Corebridge whose details aren't loaded, nearest to the visible area first. */
	#findPendingParts(attempted) {
		let page = getCorebridgePageWindow();
		let notLoaded = page.Enums.LoadType.Notloaded;
		let screenMiddle = window.innerHeight / 2;
		let products = [];

		page.CurrentOrder.OrderProducts().forEach(product => {
			if(!(product.Id > 0)) return;
			let parts = product.Parts().filter(part => part.Id > 0 && part.DataLoadType() === notLoaded && !attempted.has(part));
			if(parts.length === 0) return;
			let element = document.getElementById("ord_prod_model_item_" + product.Index);
			let box = element ? element.getBoundingClientRect() : null;
			let distance = box ? Math.max(box.top - screenMiddle, screenMiddle - box.bottom, 0) : Infinity;
			products.push({product, parts, distance});
		});

		products.sort((a, b) => a.distance - b.distance);
		return products.flatMap(({product, parts}) => parts.map(part => ({product, part})));
	}

	/** @returns {Promise<boolean>} true once the part's details are loaded */
	#loadPart({product, part}) {
		let page = getCorebridgePageWindow();
		return new Promise(resolve => {
			let isLoaded = () => part.DataLoadType() !== page.Enums.LoadType.Notloaded;
			let timeout = setTimeout(() => resolve(isLoaded()), this.partTimeoutMs);
			let done = () => {
				clearTimeout(timeout);
				resolve(isLoaded());
			};
			//the last argument stops Corebridge locking the whole product while the part loads
			page.OrderStep1.GetOrderProductPartByOppIndex(product.Index, part.Index, done, done, product, part, "all", null, true);
		});
	}

	#notifyProgress() {
		this.#progressListeners.forEach(listener => listener({...this.#progress}));
	}
}
