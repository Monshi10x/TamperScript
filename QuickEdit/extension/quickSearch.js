/**
 * The Quick Search window (the magnifying glass at the top, or /), on every page the extension keeps dark. Corebridge still searches, and fills in the
 * products as they come into view: this only changes how it's asked and where its results go. The look is the Quick Search section of Styles_Sales.css.
 * Corebridge loads the window's contents again each time it's opened, and its scripts with them (GlobalSearch/GS-Orders.aspx).
 */
class QuickSearch {
	static #OPTIONS = {
		invoice: {label: "Invoice / Estimate #", icon: "number", placeholder: "Invoice or estimate number, or part of it"},
		company: {label: "Company name", icon: "company", placeholder: "Company name, or part of it"}
	};
	static #JOB_NUMBER = /^(\d{5}|(qt|inv)[-\s]*\d+)$/i; //user's rule: five digits are a job's number, and anything else is a company
	static #COLUMNS = {quote: {title: "Quotes", none: "No quotes found"}, order: {title: "Orders", none: "No orders found"}};
	static #MOST_RESULTS = 100; //Corebridge never gives more
	static #ORDER_DRAFT = 12; //the one order status that comes before there's an invoice number

	static #shown = null; //the results that are in the columns
	static #by = ""; //the option that's ticked. "" = nothing typed yet
	static #isPicked = false; //ticked by the user, so what's typed doesn't change it
	static #asked = null; //the search that was sent last
	static #early = null; //what's typed while the window's contents are still on their way. null = they're here

	static install() {
		if(typeof Mousetrap === "undefined" || !Mousetrap.OpenGSOrders) return;
		const open = Mousetrap.OpenGSOrders;
		Mousetrap.OpenGSOrders = (...searchFor) => {
			const result = open.apply(Mousetrap, searchFor);
			if(document.documentElement.classList.contains("ts-quotedark")) this.#waitForContents(() => this.#setUp());
			else this.#waitForContents(() => this.#startTyping(document.getElementById("invoiceSearchData"))); //Corebridge's own look, with two fields
			return result;
		};
		//before Corebridge's own Enter, which is the quote's next step
		for(const type of ["keydown", "keypress", "keyup"]) window.addEventListener(type, event => this.#onKey(event), true);
	}

	static #waitForContents(onReady) {
		if(document.documentElement.classList.contains("ts-quotedark")) for(const id of ["simplemodal-container", "simplemodal-overlay"]) document.getElementById(id)?.setAttribute("data-quick-search", "");
		const contents = document.getElementById("divLoadMouseHelpHere");
		if(!contents) return;
		contents.replaceChildren(); //what was found last time
		this.#early = "";
		const observer = new MutationObserver(() => {
			if(!document.getElementById("divSearchBoxesWrapper")) return;
			observer.disconnect();
			onReady();
		});
		observer.observe(contents, {childList: true});
	}

	static get #box() {return document.getElementById("divSearchBoxesWrapper");}
	/** The one field there is to type in: Corebridge's company field. Its invoice field stays hidden and empty */
	static get #field() {return document.getElementById("companySearchData");}

	static #setUp() {
		const options = this.#make("div", "qs-options");
		options.setAttribute("role", "radiogroup");
		options.setAttribute("aria-label", "Search by");
		for(const [name, {label, icon}] of Object.entries(this.#OPTIONS)) {
			const button = this.#make("button", "qs-option", {by: name});
			button.type = "button";
			button.tabIndex = -1;
			button.setAttribute("role", "radio");
			button.append(this.#make("span", "qs-tick"), this.#make("span", "qs-icon", {icon}), label);
			button.addEventListener("click", () => this.#pick(name));
			options.append(button);
		}
		const field = this.#field, invoiceField = document.getElementById("invoiceSearchData");
		this.#box.prepend(options);
		this.#box.append(this.#make("span", "qs-short", {}, "Type at least " + GSOrderProperties.MinimumCharForSearch + " characters"));
		field.closest(".form-item-wrapper").dataset.field = "";
		field.setAttribute("aria-label", "Job number or company name");
		field.addEventListener("input", () => this.#typed());

		this.#shown = Orders;
		this.#asked = null;
		const ask = GSOrderFunc.GetOrdersByInvoice;
		//whatever started the search: Go gives Corebridge the text as a company's name
		GSOrderFunc.GetOrdersByInvoice = () => {
			this.#asked ??= {text: field.value.trim(), by: this.#by};
			const {text, by} = this.#asked;
			if(by === "invoice") ask(text.replace(/^(qt|inv)[-\s]*/i, (all, start) => start.toUpperCase() + "-"), "");
			else ask("", text);
		};
		const hideLoading = GSOrdui.HideLoading;
		GSOrdui.HideLoading = (...of) => {
			hideLoading.apply(GSOrdui, of);
			//it's called just before the results are put on the page
			if(of[0]?.[0] === this.#box) queueMicrotask(() => this.#onAnswer());
		};

		//opened with something to search for already
		this.#isPicked = !!(invoiceField.value || field.value);
		this.#by = invoiceField.value ? "invoice" : field.value ? "company" : "";
		field.value ||= invoiceField.value;
		invoiceField.value = "";
		this.#showOption();
		this.#startTyping(field);
	}

	/** The cursor in the field, after anything that was typed before it was there */
	static #startTyping(field) {
		const early = this.#early;
		this.#early = null;
		if(!field) return;
		field.focus();
		if(!early) return;
		field.value += early;
		field.dispatchEvent(new Event("input", {bubbles: true}));
		field.setSelectionRange(field.value.length, field.value.length);
	}

	static #onEarlyKey(event) {
		if(event.type !== "keydown" || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
		if(!document.getElementById("simplemodal-container")) this.#early = null; //closed again already
		else if(event.key === "Backspace") this.#early = this.#early.slice(0, -1);
		else if(event.key.length === 1) this.#early += event.key;
		else return;
		if(this.#early === null) return;
		event.preventDefault();
		event.stopImmediatePropagation();
	}

	/** Ticks an option whatever is typed. Pressing that one again goes back to working it out */
	static #pick(name) {
		this.#isPicked = !(this.#isPicked && this.#by === name);
		this.#by = name;
		this.#typed(true);
		this.#field.focus();
	}

	static #typed(wasPicked = false) {
		const field = this.#field, text = field.value.trim();
		if(!text && !wasPicked) this.#isPicked = false; //starting again
		if(!this.#isPicked) this.#by = !text ? "" : this.#JOB_NUMBER.test(text) ? "invoice" : "company";
		delete this.#box.dataset.short;
		this.#showOption();
		//Corebridge only looks at what's typed, and lets Go be pressed, once the field is left
		field.dispatchEvent(new Event("change", {bubbles: true}));
	}

	static #showOption() {
		this.#field.placeholder = this.#isPicked ? this.#OPTIONS[this.#by].placeholder : "Job number or company name";
		for(const button of this.#box.querySelectorAll(".qs-option")) {
			const isTicked = button.dataset.by === this.#by;
			button.setAttribute("aria-checked", isTicked);
			button.toggleAttribute("data-auto", isTicked && !this.#isPicked);
			button.title = isTicked && this.#isPicked ? "Press to have this worked out from what you type" : "Press, or use Tab, to only search by this";
		}
	}

	static #onKey(event) {
		if(this.#early !== null) this.#onEarlyKey(event);
		if(event.key !== "Enter" && event.key !== "Tab") return;
		const box = this.#box;
		if(!box?.querySelector(".qs-options") || !box.contains(event.target) || event.target.id === "quickSearchButton") return;
		event.preventDefault();
		event.stopImmediatePropagation();
		if(event.type !== "keydown" || event.repeat) return;
		if(event.key === "Tab") this.#pick(this.#by === "invoice" ? "company" : "invoice");
		else this.#search();
	}

	static #search() {
		const box = this.#box;
		if(this.#field.value.trim().length < GSOrderProperties.MinimumCharForSearch) box.dataset.short = "";
		else if(!box.querySelector(":scope > .loading")?.offsetParent) document.getElementById("quickSearchButton").click();
	}

	static #onAnswer() {
		const asked = this.#asked;
		this.#asked = null;
		if(!document.getElementById("divOrderResultsWrapper") || Orders === this.#shown) return; //the search failed, and Corebridge says so
		this.#shown = Orders;
		//a number can be part of a company's name, and there are old jobs with four digits, so one that isn't found is looked for the other way too
		if(asked && !Orders.length && !this.#isPicked && /^\d+$/.test(asked.text) && asked.text === this.#field.value.trim()) {
			this.#by = asked.by === "invoice" ? "company" : "invoice"; //after the second, back to what it looked like
			this.#showOption();
			if(!asked.isSecond) {
				this.#asked = {text: asked.text, by: this.#by, isSecond: true};
				GSOrderFunc.GetOrdersByInvoice();
				return;
			}
		}
		this.#arrange();
	}

	/** Quotes on the left, orders on the right */
	static #arrange() {
		const results = document.getElementById("divOrderResultsWrapper");

		const lists = {}, columns = [];
		for(const [kind, {title, none}] of Object.entries(this.#COLUMNS)) {
			const list = lists[kind] = this.#make("div", "qs-list");
			list.addEventListener("scroll", () => this.#fillIn(results), {passive: true});
			for(const order of Orders) {
				if(kind !== (order.InvoiceNumber || order.OrderStatusId === this.#ORDER_DRAFT ? "order" : "quote")) continue;
				const item = document.getElementById("divOrderWrapper_" + order.Id);
				if(!item) continue;
				item.dataset.status = (order.OrderStatus || "").toLowerCase();
				list.append(item);
			}
			const heading = this.#make("div", "qs-heading");
			heading.append(this.#make("span", "qs-icon", {icon: kind}), title, this.#make("span", "qs-count", {}, String(list.childElementCount)));
			if(!list.childElementCount) list.append(this.#make("div", "qs-none", {}, none));
			const column = this.#make("section", "qs-column", {kind});
			column.append(heading, list);
			columns.push(column);
		}
		results.replaceChildren(...columns);
		if(Orders.length >= this.#MOST_RESULTS) results.append(this.#make("div", "qs-most", {}, "Only the first " + Orders.length + " are shown. Type more of the name or number to narrow it down."));
		document.getElementById("simplemodal-container")?.setAttribute("data-quick-search", "found");
		this.#fillIn(results);
	}

	/** Corebridge asks for the products of what's in view when its own box scrolls. It misses every other one, so it's told again until there are none left */
	static #fillIn(results) {
		const waiting = results.getElementsByClassName("ord-prod-model-item-unbinded");
		let before;
		do {
			before = waiting.length;
			if(before) results.dispatchEvent(new Event("scroll"));
		} while(waiting.length < before);
	}

	static #make(tag, className, data = {}, text = "") {
		const element = document.createElement(tag);
		element.className = className;
		Object.assign(element.dataset, data);
		element.textContent = text;
		return element;
	}
}
QuickSearch.install();
