/**
 * The Quick Search window (the magnifying glass at the top, or /), on every page the extension keeps dark. Corebridge still searches, and fills in the
 * products as they come into view: this only changes how it's asked and where its results go. The look is the Quick Search section of Styles_Sales.css.
 * Corebridge loads the window's contents again each time it's opened, and its scripts with them (GlobalSearch/GS-Orders.aspx).
 */
class QuickSearch {
	static #OPTIONS = {
		invoice: {label: "Invoice / Estimate #", icon: "number", fieldId: "invoiceSearchData", placeholder: "Invoice or estimate number"},
		company: {label: "Company name", icon: "company", fieldId: "companySearchData", placeholder: "Company name, or part of it"}
	};
	static #COLUMNS = {quote: {title: "Quotes", none: "No quotes found"}, order: {title: "Orders", none: "No orders found"}};
	static #MOST_RESULTS = 100; //Corebridge never gives more
	static #ORDER_DRAFT = 12; //the one order status that comes before there's an invoice number

	static #shown = null; //the results that are in the columns

	static install() {
		if(typeof Mousetrap === "undefined" || !Mousetrap.OpenGSOrders) return;
		const open = Mousetrap.OpenGSOrders;
		Mousetrap.OpenGSOrders = (...searchFor) => {
			const result = open.apply(Mousetrap, searchFor);
			if(document.documentElement.classList.contains("ts-quotedark")) this.#waitForContents();
			return result;
		};
		//before Corebridge's own Enter, which is the quote's next step
		for(const type of ["keydown", "keypress", "keyup"]) window.addEventListener(type, event => this.#onKey(event), true);
	}

	static #waitForContents() {
		for(const id of ["simplemodal-container", "simplemodal-overlay"]) document.getElementById(id)?.setAttribute("data-quick-search", "");
		const contents = document.getElementById("divLoadMouseHelpHere");
		if(!contents) return;
		contents.replaceChildren(); //what was found last time
		const observer = new MutationObserver(() => {
			if(!document.getElementById("divSearchBoxesWrapper")) return;
			observer.disconnect();
			this.#setUp();
		});
		observer.observe(contents, {childList: true});
	}

	static get #box() {return document.getElementById("divSearchBoxesWrapper");}
	static #fieldOf(name) {return document.getElementById(this.#OPTIONS[name].fieldId);}

	static #setUp() {
		const options = document.createElement("div");
		options.className = "qs-options";
		options.setAttribute("role", "radiogroup");
		options.setAttribute("aria-label", "Search by");
		for(const [name, {label, icon, placeholder}] of Object.entries(this.#OPTIONS)) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "qs-option";
			button.dataset.by = name;
			button.tabIndex = -1;
			button.title = "Tab changes between the two";
			button.setAttribute("role", "radio");
			button.append(this.#make("span", "qs-tick"), this.#make("span", "qs-icon", {icon}), label);
			button.addEventListener("click", () => this.#choose(name));
			options.append(button);

			const field = this.#fieldOf(name);
			field.placeholder = placeholder;
			field.setAttribute("aria-label", label);
			field.closest(".form-item-wrapper").dataset.field = name;
			//Corebridge only looks at what's typed, and lets Go be pressed, once the field is left
			field.addEventListener("input", () => this.#typed(field));
		}
		this.#box.prepend(options);
		this.#box.append(this.#make("span", "qs-short", {}, "Type at least " + GSOrderProperties.MinimumCharForSearch + " characters"));

		this.#shown = Orders;
		const hideLoading = GSOrdui.HideLoading;
		GSOrdui.HideLoading = (...of) => {
			hideLoading.apply(GSOrdui, of);
			//it's called just before the results are put on the page
			if(of[0]?.[0] === this.#box) queueMicrotask(() => this.#arrange());
		};
		this.#choose(this.#fieldOf("company").value ? "company" : "invoice");
	}

	/** The text goes along, in case it was typed in the wrong one. Only one of them is ever searched for */
	static #choose(name) {
		const field = this.#fieldOf(name), other = this.#fieldOf(name === "invoice" ? "company" : "invoice");
		if(other.value) {
			field.value = other.value;
			other.value = "";
		}
		this.#box.dataset.by = name;
		for(const button of this.#box.querySelectorAll(".qs-option")) button.setAttribute("aria-checked", button.dataset.by === name);
		this.#typed(field);
		field.focus();
	}

	static #typed(field) {
		delete this.#box.dataset.short;
		field.dispatchEvent(new Event("change", {bubbles: true}));
	}

	static #onKey(event) {
		if(event.key !== "Enter" && event.key !== "Tab") return;
		const box = this.#box;
		if(!box?.dataset.by || !box.contains(event.target) || event.target.id === "quickSearchButton") return;
		event.preventDefault();
		event.stopImmediatePropagation();
		if(event.type !== "keydown" || event.repeat) return;
		if(event.key === "Tab") this.#choose(box.dataset.by === "invoice" ? "company" : "invoice");
		else this.#search();
	}

	static #search() {
		const box = this.#box, field = this.#fieldOf(box.dataset.by);
		if(field.value.trim().length < GSOrderProperties.MinimumCharForSearch) box.dataset.short = "";
		else if(!box.querySelector(":scope > .loading")?.offsetParent) document.getElementById("quickSearchButton").click();
	}

	/** Quotes on the left, orders on the right */
	static #arrange() {
		const results = document.getElementById("divOrderResultsWrapper");
		if(!results || Orders === this.#shown) return; //the search failed, and Corebridge says so
		this.#shown = Orders;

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
