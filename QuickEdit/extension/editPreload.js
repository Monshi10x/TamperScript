/**
 * Opens the edit page out of sight while an estimate's or order's main page is being looked at, so it's ready when Edit is pressed (user's request).
 *
 * It's the real edit page, in a frame behind the main page. Chrome can do this by itself ("prerender"), but it never would on the work PC (2 Jan 2027).
 * Edit still does Corebridge's own checks and then goes to the edit page's address. That step is caught here (Navigation API): the address changes as it always did,
 * so refresh, back and bookmarks work, but the frame is shown instead of a new page being loaded.
 *
 * It's never an old version: pressing Edit asks for the quote's products and prices again, and the frame is only shown if the reply is the same as the one it was built
 * from, last-changed date included. Otherwise the edit page is loaded the normal way. It's also checked when you come back to the tab, and after something
 * has been changed on the main page, so that a new one is usually ready by the time Edit is pressed.
 *
 * In the frame, EditFrame keeps the page quiet until it's shown, and sends anything that leaves it to the whole tab.
 * To turn it off on a computer: localStorage.setItem("quoteEditPreload", "off")
 */
class EditPreload {
	static FRAME_ID = "tsEditPreload"; //also in quickEdit.js
	static #WAIT = 1500; //ms on the page before it starts, so a quick look costs nothing
	static #FRESH = 4000; //ms. What was asked for this recently isn't asked for again
	static #LONGEST = 4000; //ms. If the check takes longer than this, the edit page is opened the normal way
	static #SLOWEST = 20000; //ms. The main page has always arrived by then
	static #BACKGROUND = 5 * 60 * 1000; //ms. A tab that's been in the background this long gives the memory back (about 150 MB for a big quote)
	static #CHANGES = /\/(?!Get|Check|Load|Search|postEvent)[^/?]*(?:\?|$)/i; //a request whose name doesn't say that it only reads

	static #frame = null;
	static #isShown = false;
	static #check = null; //{at, result}: the one that was started by pressing Edit
	static #isCurrent = null; //what that said, just before the edit page is opened
	static #isGoing = false;
	static #dropTimer = 0;
	static #changeTimer = 0;
	static #stayTimer = 0;

	static start() {
		if(window.top !== window || typeof window.navigation?.addEventListener !== "function") return;
		try {
			if(localStorage.getItem("quoteEditPreload") === "off") return;
		} catch(error) {
			return;
		}
		navigation.addEventListener("navigate", event => this.#onNavigate(event));
		window.addEventListener("popstate", () => this.#onBack());
		window.addEventListener("blur", () => this.#keepFocus());
		document.addEventListener("click", event => {
			if(event.target.closest?.("#lbEditOrder") && this.#frame && !this.#isShown) this.#check = {at: performance.now(), result: this.#isUnchanged()};
		}, true);
		document.addEventListener("visibilitychange", () => this.#onVisibility());
		let begin = () => setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => this.#load()), this.#WAIT);
		if(document.readyState === "complete") begin();
		else window.addEventListener("load", begin, {once: true});
		window.jQuery?.(document).ajaxComplete((event, request, options) => this.#onRequest(options));
	}

	/** @returns {string|null} where Edit goes, if that can be opened in advance: quickEdit.js has set it to the quick address, and the quote can be edited */
	static get #address() {
		let link = document.getElementById("lbEditOrder"), path = window.OrderProperties?.EditProductWithWizardNavigateUrl;
		if(!link || link.hasAttribute("disabled") || link.classList.contains("btnDisabled2") || !path?.includes("&quickOrderId=") || typeof window.ResolvePath !== "function") return null;
		let url = new URL(window.ResolvePath(path), location.href);
		return url.origin === location.origin ? url.href : null;
	}

	static #load() {
		let address = this.#address;
		if(this.#frame || this.#isShown || !address || document.visibilityState !== "visible") return;
		let frame = document.createElement("iframe");
		frame.id = this.FRAME_ID;
		frame.title = "Edit";
		frame.dataset.state = "hidden";
		frame.inert = true;
		frame.tabIndex = -1;
		//its real size from the start, so nothing has to be laid out again
		frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;margin:0;border:0;opacity:0;pointer-events:none;z-index:-1;color-scheme:normal;";
		frame.src = address;
		frame.addEventListener("load", () => {if(!this.#isShown && !this.#isUsable) this.#drop();}); //signed out, or not the page it was made for
		this.#frame = frame;
		document.body.append(frame);
	}

	static #drop() {
		if(this.#isShown) return;
		this.#frame?.remove();
		this.#frame = this.#check = this.#isCurrent = null;
	}

	/** The page that was asked for, and it hasn't come to anything it would have to tell you */
	static get #isUsable() {
		try {
			return this.#frame.isConnected && !this.#frame.dataset.failed && [this.#frame.src, "about:blank"].includes(this.#frame.contentWindow.location.href);
		} catch(error) {
			return false;
		}
	}

	/** @returns {Promise<boolean>} false = the quote was changed since the frame was opened, or that can't be told */
	static async #isUnchanged() {
		let products = this.#frame?.tsProducts; //from quickEdit.js
		if(!products) return true; //it hasn't asked for anything yet, so it can't be old
		if(performance.timeOrigin + performance.now() - products.askedAt < this.#FRESH) return true;
		try {
			//asked here, not by the frame: a page that's being replaced never gets its answers
			let response = await fetch(products.url, {headers: {"accept": "application/json, text/javascript, */*; q=0.01", "x-requested-with": "XMLHttpRequest"}, credentials: "same-origin", signal: AbortSignal.timeout(this.#LONGEST)});
			return response.ok && products.text !== null && this.#comparable(await response.text()) === this.#comparable(products.text);
		} catch(error) {
			return false;
		}
	}

	/** Corebridge puts a new random id in every reply. Everything else is the quote */
	static #comparable(text) {
		let reply = JSON.parse(text), order = reply.OrderInformation?.OrderInformation;
		if(!order) throw new Error("not the reply it's made for");
		if(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(order.A0)) delete order.A0;
		return JSON.stringify(reply);
	}

	static #onNavigate(event) {
		if(!this.#frame || event.destination.url !== this.#frame.src) return;
		if(!["push", "replace"].includes(event.navigationType) || event.formData || !event.canIntercept) return;
		if(this.#isShown) { //Edit was pressed twice
			if(event.cancelable) event.preventDefault();
			return;
		}
		if(!this.#isUsable) {
			this.#drop();
			return;
		}
		if(this.#isCurrent === true) event.intercept({focusReset: "manual", scroll: "manual", handler: async () => this.#show()});
		else if(this.#isCurrent === false) this.#drop(); //and the page is loaded the normal way
		else if(event.cancelable) {
			//asked first, and then it goes to the address again. (Changing the address first and reloading if it's old didn't work: Chrome ignored some of those reloads)
			event.preventDefault();
			if(!this.#isGoing) this.#goWhenChecked(event.destination.url, event.navigationType);
		}
	}

	static async #goWhenChecked(url, type) {
		this.#isGoing = true;
		let isUnchanged = await (this.#check?.at > performance.now() - 15000 ? this.#check.result : this.#isUnchanged());
		await new Promise(resolve => setTimeout(resolve, 0)); //while it's still cancelling the first one, Chrome drops another one too, and Edit does nothing
		this.#isGoing = false;
		this.#isCurrent = isUnchanged && this.#isUsable;
		if(type === "replace") location.replace(url);
		else location.assign(url);
	}

	static #show() {
		let frame = this.#frame, page = frame.contentWindow;
		this.#isShown = true;
		clearTimeout(this.#dropTimer);
		clearTimeout(this.#changeTimer);
		let styles = document.createElement("style");
		styles.textContent = "html[data-ts-editing], html[data-ts-editing] body { overflow: hidden !important; } html[data-ts-editing] body > :not(#" + this.FRAME_ID + ") { display: none !important; }";
		document.head.append(styles);
		document.documentElement.dataset.tsEditing = "";
		frame.dataset.state = "shown";
		frame.inert = false;
		frame.removeAttribute("tabindex");
		Object.assign(frame.style, {opacity: "", pointerEvents: "", zIndex: 2147483000});
		page.focus();
		page.dispatchEvent(new page.Event("tsEditShown"));
		page.dispatchEvent(new page.Event("resize")); //the main page's scroll bar is gone
		let copyTitle = () => {if(page.document.title) document.title = page.document.title;};
		copyTitle();
		if(page.document.head) new MutationObserver(copyTitle).observe(page.document.head, {childList: true, subtree: true, characterData: true});
	}

	/** Back from the edit page: the address is the main page's again. That's loaded anew, because the quote may have been saved. Chrome asks first if something isn't saved */
	static #onBack() {
		if(!this.#isShown || location.href === this.#frame.src) return;
		location.reload();
		//still here: they chose to stay. Not sooner, because this would also stop a main page that's slow to arrive (1 s was too soon)
		clearTimeout(this.#stayTimer);
		this.#stayTimer = setTimeout(() => history.forward(), this.#SLOWEST);
	}

	static #onVisibility() {
		if(this.#isShown) return;
		clearTimeout(this.#dropTimer);
		if(document.visibilityState === "hidden") this.#dropTimer = setTimeout(() => this.#drop(), this.#BACKGROUND);
		else this.#renew();
	}

	/** Something may have been changed on the main page itself */
	static #onRequest(options) {
		let path = new URL(options?.url ?? "", location.href);
		if(this.#isShown || String(options?.type).toUpperCase() !== "POST" || !this.#CHANGES.test(path.pathname)) return;
		clearTimeout(this.#changeTimer);
		this.#changeTimer = setTimeout(() => this.#renew(), 2000);
	}

	/** Opens the edit page again if the quote has changed */
	static async #renew() {
		let frame = this.#frame;
		if(frame && await this.#isUnchanged()) return;
		if(this.#isShown || frame !== this.#frame) return;
		this.#drop();
		this.#load();
	}

	/** Corebridge puts the cursor in a field as the edit page opens. EditFrame stops that, and this is in case something gets past it */
	static #keepFocus() {
		if(this.#frame && !this.#isShown && document.activeElement === this.#frame) this.#frame.blur();
	}
}

/** On the edit page inside the frame, before any of its own code. */
class EditFrame {
	static get #isHidden() {return window.frameElement?.dataset.state === "hidden";}

	static start() {
		let frame = window.frameElement;
		//first in line, so Corebridge's "leave this page?" is never asked about a page nobody has seen
		window.addEventListener("beforeunload", event => {if(this.#isHidden) event.stopImmediatePropagation();});
		for(let owner of [window, HTMLElement.prototype]) {
			let focus = owner.focus;
			owner.focus = function(...options) {
				if(!EditFrame.#isHidden) return focus.apply(this, options);
			};
		}
		//it can't ask or tell anything while it's hidden, so then it's opened the normal way
		for(let name of ["alert", "confirm", "prompt"]) {
			let ask = window[name];
			window[name] = function(...text) {
				if(!EditFrame.#isHidden) return ask.apply(window, text);
				frame.dataset.failed = name;
				return name === "confirm" ? false : undefined;
			};
		}
		navigation.addEventListener("navigate", event => {
			if(this.#isHidden || event.destination.sameDocument || event.formData || event.downloadRequest !== null || !event.cancelable) return;
			event.preventDefault();
			if(event.navigationType === "reload") window.top.location.reload();
			else if(event.navigationType === "replace") window.top.location.replace(event.destination.url);
			else window.top.location.assign(event.destination.url);
		});
		//forms too. Not with <base target="_top">: Corebridge's "javascript:" links would run in the main page
		let aim = form => {if(!this.#isHidden && !form.getAttribute("target")) form.setAttribute("target", "_top");};
		let submit = HTMLFormElement.prototype.submit;
		HTMLFormElement.prototype.submit = function() {
			aim(this);
			return submit.call(this);
		};
		window.addEventListener("submit", event => aim(event.target), true);
	}
}

if(/\/Orders\/Order\.aspx$/i.test(location.pathname)) document.addEventListener("DOMContentLoaded", () => EditPreload.start());
else if(window.top !== window && window.frameElement?.id === EditPreload.FRAME_ID) EditFrame.start();
