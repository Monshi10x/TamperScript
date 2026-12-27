/**
 * Keeps the column left of the products (steps, Order Summary, Save and our own cards) in view, however far the page is scrolled or zoomed in. Corebridge pins it to
 * the window at its full height, so its bottom couldn't be reached in a low window, and the LHS menu covered it in a narrow one.
 *
 * It's always pinned under the header (Styles_Sales.css), and takes the first of these that fits:
 *   1. one column
 *   2. two: our cards go left of Corebridge's, if there's room (data-two). The products only move over as far as they have to
 *   3. our cards fold to one line with their main figure, from the bottom one up, as many as it takes (data-fold). Opening one folds others if it has to
 *   4. the steps share one row (data-slim), then Order Summary keeps only New Subtotal, Tax and Total (data-short)
 * If that isn't enough, our cards scroll by themselves. Corebridge's own controls stay where they are in the page: only our cards are in a box of ours.
 */
class LeftColumn {
	static #HEADER_HEIGHT = QUOTE_HEADER_HEIGHT + 1;
	static #MENU_WIDTH = QUOTE_MENU_WIDTH;
	static #GAP = 10;
	/** Corebridge's column, and its products beside it */
	static #COLUMN_WIDTH = 230;
	/** what the second column adds: a card and a gap */
	static #SECOND_WIDTH = 231;
	/** Corebridge's HELP tab, on the right of the window */
	static #HELP_WIDTH = 42;
	static #SQUEEZES = ["data-two", "data-fold", "data-slim", "data-short"];

	/** our cards go in here */
	cards;
	#column = document.getElementById("divLeftColumn");
	#page = this.#column.closest("#MainContent");
	#products = this.#column.parentElement.querySelector(":scope > .panel-right");
	#figures = [];
	#shift = 0;
	#arrangedFor = "";
	#observer = new ResizeObserver(() => this.#arrangeIfChanged());

	constructor() {
		this.cards = document.createElement("div");
		this.cards.className = "leftCards";
		[...this.#column.children].forEach(element => this.#observer.observe(element));
		this.#column.appendChild(this.cards);
		this.#observer.observe(document.getElementById("Header")); //as wide as the page without its scroll bar
		window.addEventListener("resize", () => this.#arrangeIfChanged());
	}

	/**
	 * @param {HTMLElement} card
	 * @param {object} options
	 * @param {string} options.title on the bar it folds to
	 * @param {string} [options.figureName] the bar's hover tip
	 * @param {() => string} [options.getFigure]
	 */
	addCard(card, {title, figureName = "", getFigure = null}) {
		let bar = document.createElement("button");
		bar.type = "button";
		bar.className = "leftCardBar";
		bar.setAttribute("aria-expanded", "false");
		bar.innerHTML = '<span></span><b></b><svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m2 4 4 4 4-4"/></svg>';
		bar.firstChild.textContent = title;
		if(figureName) bar.title = figureName;
		bar.addEventListener("click", () => this.#open(card.hasAttribute("data-open") ? null : card));
		card.prepend(bar);
		card.classList.add("leftCard");
		this.cards.appendChild(card);
		if(getFigure) this.#figures.push({element: bar.querySelector("b"), getFigure});
		this.#observer.observe(card);
	}

	tick() {
		this.#figures.forEach(({element, getFigure}) => setTextIfChanged(element, getFigure()));
	}

	#open(cardToOpen) {
		this.#foldable().forEach(card => card.toggleAttribute("data-open", card === cardToOpen));
		this.#arrange();
		cardToOpen?.scrollIntoView({block: "nearest"});
	}

	/** @returns {HTMLElement[]} our cards, the first to fold first */
	#foldable() {
		return [...this.cards.querySelectorAll(":scope > .leftCard")].reverse();
	}

	/** Arranging changes the sizes that are watched, so it only counts when they differ from what it left behind */
	#arrangeIfChanged() {
		if(this.#arrangedFor !== this.#sizes()) this.#arrange();
	}
	#sizes() {
		return [document.documentElement.clientWidth, window.innerHeight, ...[...this.#column.children, ...this.cards.children].map(element => element.offsetHeight)].join();
	}

	#arrange() {
		let room = window.innerHeight - LeftColumn.#HEADER_HEIGHT;
		let pageWidth = document.documentElement.clientWidth;
		if(!this.#page.style.left) this.#shift = 0; //init() in Main.js clears the page's styles
		let products = this.#products.getBoundingClientRect();
		let left = products.left + window.scrollX - this.#shift - LeftColumn.#COLUMN_WIDTH; //where Corebridge has the column
		let firstLeft = LeftColumn.#MENU_WIDTH + LeftColumn.#GAP;
		let width = LeftColumn.#COLUMN_WIDTH + products.width;

		let cards = this.#foldable();
		let openCard = cards.find(card => card.hasAttribute("data-open"));
		let isCardsFitting = () => this.cards.offsetTop + this.cards.offsetHeight <= room;
		let isMainFitting = () => this.#mainHeight() <= room;
		cards.forEach(card => ["data-open", "data-folded"].forEach(state => card.removeAttribute(state)));
		LeftColumn.#SQUEEZES.forEach(squeeze => this.#column.removeAttribute(squeeze));
		this.cards.style.maxHeight = "";
		for(let squeeze of LeftColumn.#SQUEEZES) {
			if(isCardsFitting() && isMainFitting()) break;
			if(squeeze === "data-two" && firstLeft + LeftColumn.#SECOND_WIDTH + width + LeftColumn.#HELP_WIDTH > pageWidth) continue;
			if(squeeze === "data-fold" && isCardsFitting()) continue;
			if((squeeze === "data-slim" || squeeze === "data-short") && isMainFitting() && this.#column.hasAttribute("data-two")) continue; //it wouldn't help our cards
			this.#column.setAttribute(squeeze, "");
			if(squeeze === "data-fold") cards.forEach(card => !isCardsFitting() && card.setAttribute("data-folded", ""));
		}
		if(openCard?.hasAttribute("data-folded")) { //otherwise there's room for it now anyway
			openCard.removeAttribute("data-folded");
			openCard.setAttribute("data-open", "");
			cards.forEach(card => card !== openCard && !isCardsFitting() && card.setAttribute("data-folded", ""));
		}
		cards.forEach(card => card.firstChild.setAttribute("aria-expanded", String(!card.hasAttribute("data-folded"))));
		this.cards.style.maxHeight = Math.max(room - this.cards.offsetTop, 80) + "px";

		let isTwo = this.#column.hasAttribute("data-two");
		this.#shift = Math.max(0, Math.ceil(firstLeft + (isTwo ? LeftColumn.#SECOND_WIDTH : 0) - left));
		this.#page.style.left = this.#shift ? "calc(50% + " + this.#shift + "px)" : "";
		this.#column.style.left = left + this.#shift - (isTwo ? LeftColumn.#SECOND_WIDTH : 0) + "px";
		this.#column.toggleAttribute("data-over", firstLeft + width > pageWidth); //the products can be scrolled sideways, behind it
		this.#arrangedFor = this.#sizes();
	}

	/** Corebridge's part of the column. In one column, our cards are under it and count by themselves */
	#mainHeight() {
		return [...this.#column.children].reduce((bottom, element) => element === this.cards || element.offsetHeight === 0 ? bottom : Math.max(bottom, element.offsetTop + element.offsetHeight), 0);
	}
}
