/*
                Quote load accelerator

  Why quotes were slow (measured on QT-22168, 121 parts, Dec 2026), and what fixes each part of it:
  1. Corebridge calls $('.help').tooltip() on EVERY help icon on the page (5,000+) up to 4 times per part opened. The plugin isn't
     idempotent, so each call froze the page ~200-300ms and added another set of hover handlers to every icon.
     -> installHelpTooltipFix() sets up each icon once.
  2. Part details are only fetched when a part is opened (~650ms each).
     -> QuoteLoadAccelerator loads them all in the background, without opening or closing anything. PartDetailsCache starts the
        downloads as soon as the quote's part list arrives, while Corebridge is still building the page.
  3. Corebridge's open/close slide takes 400ms.
     -> installFasterPartToggle() shortens it.
  4. The server takes 2-9s to send EditEstimate.aspx (longer for bigger quotes).
     -> OrderHome.js (prefetchEditPage) asks Chrome to download it while the quote's summary page is open. Chrome doesn't always do it.

  The server manages about 8 parts a second however many are asked for at once (10 and 24 took the same time), which sets the total.
  Don't swap in Corebridge's bulk endpoint (GetOrderProductPart?productId=) to beat that: it returns Width/Height in mm and drops the
  unit they were entered in, whereas GetOrderProductPartByOppId (used here) returns inches plus the unit.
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

/**
 * Downloads part details ahead of time and hands them to Corebridge's own loader when it asks for them, so everything after the
 * download (view-models, prices, units) is still Corebridge's code. Uses the same requests Corebridge would send.
 */
class PartDetailsCache {
	static #DETAILS_PATH = "/OrderEntryProducts/GetOrderProductPartByOppId";
	static #MACHINES_PATH = "/OrderEntryProducts/GetPartProductionMachines";
	static #MAX_AGE_MS = 60000;
	static #TIMEOUT_MS = 30000;

	#details = new Map(); //order part id -> {startedAt, isSettled, hasFailed, response}. Each is used once.
	#machines = new Map(); //Corebridge part id -> response. The same for every quote part made from that part.
	#isInstalled = false;

	install() {
		let common = getCorebridgePageWindow().Common;
		let originalGetUrlData = common && common.GetUrlData;
		if(typeof originalGetUrlData !== "function" || originalGetUrlData.isTamperCached) return;

		let cache = this;
		let cachedGetUrlData = function(url, data, onSuccess) {
			let response = cache.#find(url, data);
			if(!response) return originalGetUrlData.apply(this, arguments);
			//if our download failed, let Corebridge make its own request and show its own message
			response.then(text => {
				let result = JSON.parse(text);
				if(!result.IsSuccess) throw new Error("Corebridge reported a failure");
				return result;
			}).then(result => onSuccess(result, "success"), () => originalGetUrlData.apply(this, arguments));
		};
		cachedGetUrlData.isTamperCached = true;
		common.GetUrlData = cachedGetUrlData;
		this.#isInstalled = true;
	}

	/** Starts downloading a part's details, unless that's already been done. Resolves when finished, whether or not it worked. */
	async download(orderPartId) {
		if(!this.#isInstalled || this.#details.has(orderPartId)) return;
		let page = getCorebridgePageWindow();
		let entry = {startedAt: Date.now(), isSettled: false};
		entry.response = this.#request(PartDetailsCache.#DETAILS_PATH, {
			oppId: orderPartId,
			criteria: "",
			isDraft: page.OrderProperties.IsDraft ?? "",
			existInIntegrationObjectMaps: page.CurrentOrder.ExistInIntegrationObjectMaps ?? ""
		});
		this.#details.set(orderPartId, entry);
		await entry.response.catch(() => {entry.hasFailed = true;});
		entry.isSettled = true;
	}

	/** True once a part's download has finished, whether or not it worked. */
	isSettled(orderPartId) {
		let entry = this.#details.get(orderPartId);
		return !this.#isInstalled || (entry ? entry.isSettled : false);
	}

	/** True if a part's download failed. Forgets it too, so a retry downloads it again. */
	takeFailure(orderPartId) {
		if(!this.#details.get(orderPartId)?.hasFailed) return false;
		this.#details.delete(orderPartId);
		return true;
	}

	get settledCount() {
		let count = 0;
		this.#details.forEach(entry => {if(entry.isSettled) count++;});
		return count;
	}

	#find(url, data) {
		if(!data) return null;
		if(String(url).endsWith(PartDetailsCache.#DETAILS_PATH)) {
			let entry = this.#details.get(data.oppId);
			//Corebridge is already fetching this one itself: remember it, so it isn't downloaded a second time
			if(!entry) this.#details.set(data.oppId, {startedAt: Date.now(), isSettled: false, response: null});
			if(!entry || !entry.response || data.criteria) return null;
			let response = entry.response;
			entry.response = null;
			return Date.now() - entry.startedAt < PartDetailsCache.#MAX_AGE_MS ? response : null;
		}
		if(String(url).endsWith(PartDetailsCache.#MACHINES_PATH) && data.partId) {
			if(!this.#machines.has(data.partId)) this.#machines.set(data.partId, this.#request(PartDetailsCache.#MACHINES_PATH, {partId: data.partId}));
			return this.#machines.get(data.partId);
		}
		return null;
	}

	/** @returns {Promise<string>} the response text (parsed separately for each use, because Corebridge changes the object it's given) */
	async #request(path, parameters) {
		let response = await fetch(getCorebridgePageWindow().Common.ResolveAPIPath(path) + "?" + new URLSearchParams(parameters), {
			headers: {"accept": "application/json", "x-requested-with": "XMLHttpRequest"},
			credentials: "include",
			signal: AbortSignal.timeout(PartDetailsCache.#TIMEOUT_MS)
		});
		if(!response.ok) throw new Error("HTTP " + response.status);
		return await response.text();
	}
}

/** Small "Loading parts 45%" bar in the Corebridge header (top right, beside the version badge). Goes away once every part is loaded. */
class QuoteLoadProgress {
	#bar;
	#fill;
	#label;
	#onRetry;

	/** @param {object} [options] @param {Function} [options.onRetry] called when it's clicked after some parts didn't load */
	constructor(options = {}) {
		this.#onRetry = options.onRetry;
	}

	/** Downloading is nearly all of the wait, so it's most of the bar. @param {{completed: number, downloaded: number, total: number}} progress */
	update({completed, downloaded, total}) {
		if(total === 0) return;
		if(!this.#bar) this.#create();
		let share = (0.8 * Math.min(Math.max(downloaded, completed), total) + 0.2 * completed) / total;
		let percent = Math.floor(share * 100);
		this.#bar.setAttribute("aria-valuenow", percent);
		this.#fill.style.width = percent + "%";
		this.#label.textContent = "Loading parts " + percent + "%";
	}

	/** @param {{completed: number, total: number}} result */
	finish({completed, total}) {
		if(!this.#bar) return;
		let bar = this.#bar;
		if(completed < total) {
			this.#fill.style.width = "100%";
			this.#fill.style.background = "#b45309";
			this.#label.textContent = (total - completed) + (total - completed === 1 ? " part" : " parts") + " not loaded";
			bar.title = "They will load when you open them. Click to try again.";
			bar.style.cursor = "pointer";
			bar.addEventListener("click", () => {
				this.#remove(bar);
				if(this.#onRetry) this.#onRetry();
			}, {once: true});
			return;
		}
		this.#fill.style.width = "100%";
		this.#fill.style.background = "#15803d";
		this.#label.textContent = "All parts loaded";
		setTimeout(() => {bar.style.opacity = "0";}, 2000);
		setTimeout(() => this.#remove(bar), 2600);
	}

	#remove(bar) {
		bar.remove();
		if(this.#bar === bar) this.#bar = null;
	}

	#create() {
		this.#bar = document.createElement("div");
		this.#bar.id = "tamperScriptQuoteLoadProgress";
		this.#bar.setAttribute("role", "progressbar");
		this.#bar.setAttribute("aria-label", "Loading quote parts");
		this.#bar.setAttribute("aria-valuemin", "0");
		this.#bar.setAttribute("aria-valuemax", "100");
		this.#bar.title = "Loading the details of every part, so they open straight away. You can keep working.";
		this.#bar.style.cssText = "position:relative;overflow:hidden;box-sizing:border-box;width:150px;height:20px;border-radius:10px;background:#4b5563;color:white;font:bold 12px/20px Arial, sans-serif;text-align:center;white-space:nowrap;cursor:default;opacity:1;transition:opacity 500ms;";

		this.#fill = document.createElement("div");
		this.#fill.style.cssText = "position:absolute;left:0;top:0;bottom:0;width:0%;background:#2563eb;transition:width 200ms linear;";
		this.#label = document.createElement("span");
		this.#label.style.cssText = "position:relative;color:white;";
		this.#bar.append(this.#fill, this.#label);

		//same place as VersionBadge: #LogInfoDiv's children all float right, so this lands to the left of the badge
		let headerContainer = document.getElementById("LogInfoDiv");
		if(headerContainer) {
			this.#bar.style.float = "right";
			this.#bar.style.margin = "12px 12px 0px 0px";
			headerContainer.appendChild(this.#bar);
		} else {
			this.#bar.style.position = "fixed";
			this.#bar.style.top = "12px";
			this.#bar.style.right = "480px";
			this.#bar.style.zIndex = "2003";
			document.body.appendChild(this.#bar);
		}
	}
}

class QuoteLoadAccelerator {
	static #MAX_FAILURES = 3;
	static #holdCount = 0;

	/** Stops parts being loaded into the quote (e.g. while a tool waits for Corebridge to be idle before saving a part). Always pair with release(). */
	static hold() {QuoteLoadAccelerator.#holdCount++;}
	static release() {QuoteLoadAccelerator.#holdCount = Math.max(0, QuoteLoadAccelerator.#holdCount - 1);}

	#cache = new PartDetailsCache();
	#progressBar = new QuoteLoadProgress({onRetry: () => this.loadAll()});
	#activeLoad = null;
	#progressListeners = new Set();
	#progress = {completed: 0, total: 0};

	/**
	 * @param {object} [options]
	 * @param {number} [options.concurrency=10] downloads at once. Corebridge's server gets no faster above ~10
	 * @param {number} [options.partTimeoutMs=30000]
	 * @param {boolean} [options.autoStart=true] load every part as soon as the quote opens
	 */
	constructor(options = {}) {
		this.concurrency = options.concurrency ?? 10;
		this.partTimeoutMs = options.partTimeoutMs ?? 30000;

		installHelpTooltipFix();
		installFasterPartToggle();
		installPartRequestSharing({timeoutMs: this.partTimeoutMs});
		this.#cache.install();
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
		let hasProducts = () => getCorebridgePageWindow().CurrentOrder.OrderProducts().length > 0;
		try {
			await waitUntil(() => hasProducts() && !this.#isPaused(), {interval: 100, timeout: 120000, showToast: false, label: "the quote's products"});
		} catch(error) {
			return; //a new, empty quote
		}
		try {
			let startedAt = Date.now();
			let result = await this.loadAll();
			if(result.total > 0) console.log("[Quote load] " + result.completed + " of " + result.total + " parts ready in " + ((Date.now() - startedAt) / 1000).toFixed(1) + "s");
		} catch(error) {
			console.warn("[Quote load] Parts were not preloaded - they will load when opened.", error);
		}
	}

	#isPaused() {
		return QuoteLoadAccelerator.#holdCount > 0 || getCorebridgePageWindow().OrderInitialize.OrderInformationAjaxInProcess === true;
	}

	async #run() {
		let attempted = new Set(); //order part ids
		this.#progress = {completed: 0, total: this.#findPendingParts(attempted).length};
		this.#notifyProgress();
		if(this.#progress.total > 0) {
			let state = {failedCount: 0, isStopped: false, areDownloadsFinished: false};
			await Promise.all([this.#downloadParts(state), this.#loadDownloadedParts(attempted, state)]);
		}
		this.#progressBar.finish(this.#progress);
		return {...this.#progress};
	}

	/** Downloads only: safe while Corebridge is still setting up the page, because nothing in the quote changes. */
	async #downloadParts(state) {
		let requested = new Set();
		let downloadNext = async () => {
			while(!state.isStopped) {
				let next = this.#findPendingParts(requested)[0]; //looked up fresh each time, so scrolling changes the order
				if(!next) return;
				requested.add(next.id);
				await this.#cache.download(next.id);
				this.#showProgress();
			}
		};
		await Promise.all(Array.from({length: this.concurrency}, downloadNext));
		state.areDownloadsFinished = true;
	}

	/** Puts the downloaded details into the quote with Corebridge's own loader, a part at a time so the page stays responsive. */
	async #loadDownloadedParts(attempted, state) {
		await waitUntil(() => getCorebridgePageWindow().jQuery.active === 0, {interval: 100, timeout: 20000, showToast: false, label: "Corebridge to finish setting up"}).catch(() => { });

		while(true) {
			if(this.#isPaused()) {
				await sleep(100);
				continue;
			}
			let pending = this.#findPendingParts(attempted);
			this.#updateProgress(pending.length + state.failedCount);
			if(pending.length === 0 || state.isStopped) return;

			let ready = pending.find(item => item.isBound && (state.areDownloadsFinished || this.#cache.isSettled(item.id)));
			let unbound = pending.find(item => !item.isBound);
			if(ready) {
				attempted.add(ready.id);
				//a part that failed is left to load when it's opened; after a few, stop bothering a server that's struggling
				if(this.#cache.takeFailure(ready.id) || !await this.#loadPart(ready)) {
					state.failedCount++;
					state.isStopped = state.failedCount >= QuoteLoadAccelerator.#MAX_FAILURES;
					console.warn("[Quote load] A part didn't load in the background: " + ready.id);
				}
				await sleep(0);
			} else if(unbound) {
				//Corebridge only builds a product's part rows once it's scrolled into view
				getCorebridgePageWindow().OrderStep1.BindProduct(unbound.product.Index);
				if(unbound.product.Parts().length === 0) unbound.product.PartsUnbinded.forEach(part => attempted.add(part.Id));
				await sleep(0);
			} else {
				await sleep(50);
			}
		}
	}

	/** Parts saved in Corebridge whose details aren't loaded, nearest to the visible area first. @param {Set<number>} excludedIds */
	#findPendingParts(excludedIds) {
		let page = getCorebridgePageWindow();
		let notLoaded = page.Enums.LoadType.Notloaded;
		let screenMiddle = window.innerHeight / 2;
		let products = [];

		page.CurrentOrder.OrderProducts().forEach(product => {
			if(!(product.Id > 0)) return;
			let isBound = product.Parts().length > 0;
			let parts = isBound ? product.Parts().filter(part => part.DataLoadType() === notLoaded) : (product.PartsUnbinded || []);
			parts = parts.filter(part => part.Id > 0 && !excludedIds.has(part.Id));
			if(parts.length === 0) return;
			let element = document.getElementById("ord_prod_model_item_" + product.Index);
			let box = element ? element.getBoundingClientRect() : null;
			let distance = box ? Math.max(box.top - screenMiddle, screenMiddle - box.bottom, 0) : Infinity;
			products.push({product, parts, isBound, distance});
		});

		products.sort((a, b) => a.distance - b.distance);
		return products.flatMap(({product, parts, isBound}) => parts.map(part => ({product, part, id: part.Id, isBound})));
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

	#updateProgress(remaining) {
		let completed = Math.max(0, this.#progress.total - remaining);
		if(completed === this.#progress.completed) return;
		this.#progress.completed = completed;
		this.#notifyProgress();
	}

	#showProgress() {
		this.#progressBar.update({...this.#progress, downloaded: this.#cache.settledCount});
	}

	#notifyProgress() {
		this.#showProgress();
		this.#progressListeners.forEach(listener => listener({...this.#progress}));
	}
}
