/**
 * What's in an open part (not being edited): its size, area and modifiers on the left, cost beside retail on the right. The user's pick of five
 * mock-ups (v10.839). It stands in for Corebridge's three boxes and their four sliding price panels, which are still on the page but hidden (CSS):
 * the figures are read from there, and Switch part and Override price press Corebridge's own links.
 */
class PartSummary {
	/** .partExpander has this class while its part is open */
	static #OPEN = "collapse";
	static #TIME_UNITS = {days: "days", hours: "h", minutes: "min"};
	static #ICON_SWITCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/></svg>';

	/** the receipt's rows: [name, label, cost, retail], the last two as in Corebridge's class names (part-price-costForAll-machines) */
	static #ROWS = [
		["part", "Part", "basePart", "partSubtotal"],
		["machines", "Machines", "machines", null],
		["disposables", "Machine disposables", "machineDisposables", null],
		["machineLabour", "Machine labour", "machineLabor", null],
		["partLabour", "Part labour", "partLabor", null],
		["work", "Machines and labour", null, null],
		["subtotal", "Subtotal", "partSubtotal", null],
		["modifiers", "Modifiers", "modifiers", "modifiers"],
		["total", "Total", "partTotal", "partTotal"]
	];
	/** only listed when they cost something, otherwise they share the "Machines and labour" row */
	static #WORK_ROWS = ["machines", "disposables", "machineLabour", "partLabour"];

	static #summaries = new WeakMap();
	static #tip = null;

	/** Keeps an open part's summary up to date. Runs each tick, and as a part is opened */
	static refresh(partElement) {
		if(!partElement.querySelector(".partExpander")?.classList.contains(PartSummary.#OPEN)) return;
		PartSummary.#show(partElement);
	}

	static #show(partElement) {
		const panel = partElement.querySelector("[id^='pnlViewModePanel_']");
		if(!panel) return;
		let summary = PartSummary.#summaries.get(panel);
		if(!summary) {
			summary = new PartSummary(partElement, panel);
			PartSummary.#summaries.set(panel, summary);
		}
		summary.#update();
	}

	/** Fills in a part's summary before Corebridge slides it open, not at the next tick */
	static watchOpening() {
		document.addEventListener("click", event => {
			const partElement = event.target.closest?.(".partExpander")?.closest("div[id^='ord_prod_part_']");
			if(!partElement) return;
			try {PartSummary.#show(partElement);} catch(error) {console.error(error);}
		}, true);
	}

	#part;
	#panel;
	#element;
	/** "All" or "One", as in Corebridge's class names */
	#per = "All";
	/** elements found before, by what was asked for */
	#found = new Map();

	constructor(partElement, panel) {
		this.#part = partElement;
		this.#panel = panel;
		this.#element = document.createElement("div");
		this.#element.className = "partSummary";
		this.#element.innerHTML = `
			<div class="ps-details">
				<div class="ps-name"><button type="button" class="ps-switch">${PartSummary.#ICON_SWITCH}Switch part</button><span></span></div>
				<div class="ps-facts"></div>
				<div class="ps-more"></div>
				<div class="ps-modifiers"></div>
			</div>
			<div class="ps-receipt">
				<div class="ps-row ps-head">
					<span class="ps-per" role="group" aria-label="Prices for"><button type="button" data-per="All">Total</button><button type="button" data-per="One">Each</button></span><b>Cost</b><b>Retail</b>
				</div>
				${PartSummary.#ROWS.map(([name, label]) => `<div class="ps-row" data-row="${name}"><span>${label}</span><span data-of="cost"></span><span data-of="retail"></span></div>`).join("")}
				<div class="ps-foot">
					<span class="ps-discount"><span data-of="discountHelp" tabindex="0">Qty discount</span> <span data-of="discount"></span></span>
					<span class="ps-discount" data-row="sizeDiscount"><span>Size discount</span> <span data-of="sizeDiscount"></span></span>
					<button type="button" class="ps-override">Override price</button>
				</div>
			</div>`;
		this.#element.querySelector(".ps-switch").addEventListener("click", () => this.#panel.querySelector("[id^='hlSwitchPart_']").click());
		this.#element.querySelector(".ps-override").addEventListener("click", () => this.#pricePanel().querySelector(".clsOpenPriceOverride").click());
		this.#element.querySelector(".ps-per").addEventListener("click", event => {
			const per = event.target.closest("button")?.dataset.per;
			if(!per) return;
			this.#per = per;
			this.#update();
		});
		["mouseover", "focusin"].forEach(type => this.#element.addEventListener(type, event => this.#showTip(event.target.closest("[data-tip]"))));
		["mouseout", "focusout"].forEach(type => this.#element.addEventListener(type, () => PartSummary.#hideTip()));

		panel.appendChild(this.#element);
		panel.dataset.summary = ""; //the CSS hides Corebridge's boxes
	}

	#update() {
		this.#updateDetails();
		this.#updateModifiers();
		this.#updateReceipt();
	}

	/* ----- left: the part ----- */

	#updateDetails() {
		const lines = PartSummary.#readLines(this.#panel.querySelector("[id^='lblPartInformation_']"));
		const take = label => {
			const at = lines.findIndex(line => line.label === label);
			return at < 0 ? "" : lines.splice(at, 1)[0].value;
		};
		const name = take("Name"), qty = take("Part Qty"), sides = ["Width", "Height", "Depth"].map(take);
		setTextIfChanged(this.#element.querySelector(".ps-name > span"), name);

		const facts = [], more = [];
		const koPart = ko.contextFor(this.#part).$data;
		const totalQty = parseFloat(koPart.CalculatedTotalPartQuantity) || 0; //the product's quantity is already in this
		const isInParts = totalQty > 1;
		const hasSize = koPart.Width() > 0 && koPart.Height() > 0;
		const isBySize = hasSize && !!sides[0]; //Corebridge only shows the size of a part that's priced by it
		if(hasSize && !isBySize) facts.push(["Size", roundNumber(koPart.Width(), 2) + " x " + roundNumber(koPart.Height(), 2) + " mm"]);
		else if(hasSize) {
			const eachSqm = koPart.Width() * koPart.Height() / 1000000;
			facts.push(["Size", PartSummary.#joinSides(sides)]);
			facts.push([isInParts ? "Area (" + roundNumber(eachSqm, 4) + " each)" : "Area", roundNumber(eachSqm * (totalQty || 1), 4) + " m²"]);
		} else {
			//one side only, such as a length
			["Width", "Height", "Depth"].forEach((label, i) => {if(sides[i]) facts.push([label, sides[i].replace(/(\d)([a-z])/i, "$1 $2")]);});
		}
		facts.push([totalQty && totalQty !== parseFloat(qty) ? "Part qty (" + totalQty + " in all)" : "Part qty", qty]);

		if(isBySize && totalQty) {
			const sqm = koPart.Width() * koPart.Height() / 1000000 * totalQty;
			more.push(["Cost / m²", PartSummary.#money(this.#text("costForAll-partTotal") === "–" ? NaN : this.#amount("costForAll-partTotal") / sqm)], ["Price / m²", PartSummary.#money(koPart.CalculatedPartTotalRetailTotal / sqm)]);
		}
		more.push(...this.#groupFacts(koPart, isBySize));
		lines.forEach(({label, value}) => {if(value) more.push([label, value]);});

		const escape = PartSummary.#escape;
		setHtmlIfChanged(this.#element.querySelector(".ps-facts"), facts.map(([label, value]) => `<span><b>${escape(value)}</b><i>${escape(label)}</i></span>`).join(""));
		setHtmlIfChanged(this.#element.querySelector(".ps-more"), more.map(([label, value]) => `<span>${escape(label)} <b>${escape(value)}</b></span>`).join(""));
	}

	/** Only for a part that's grouped with others: "Part 2.A" and "Part 2.B" are one group */
	#groupFacts(koPart, hasSize) {
		const groupOf = part => parseInt(part.GetPartHeader().replace("Part ", ""));
		const koProduct = ko.contextFor(this.#part).$parent;
		const group = koProduct.Parts().filter(part => groupOf(part) === groupOf(koPart));
		if(group.length < 2) return [];

		const facts = [];
		if(hasSize) {
			const perSqm = group.reduce((total, part) => {
				const sqm = part.Width() * part.Height() / 1000000 * part.CalculatedTotalPartQuantity;
				return total + (sqm > 0 ? part.CalculatedPartTotalRetailTotal / sqm : 0);
			}, 0);
			facts.push(["Group / m²", PartSummary.#money(perSqm)]);
		}
		const price = group.reduce((total, part) => total + zeroIfNaN(part.CalculatedPartTotalRetailTotal), 0);
		const productQty = parseFloat(koProduct.Qty()) || 1;
		facts.push(["Group price", PartSummary.#money(price) + (productQty > 1 ? " (" + PartSummary.#money(price / productQty) + " ea)" : "")]);
		return facts;
	}

	#updateModifiers() {
		const modifiers = [];
		PartSummary.#readLines(this.#panel.querySelector("[id^='lblModifierInfo_']")).forEach(line => {
			if(line.isHeading) modifiers.push({name: line.label, lines: []});
			else if(modifiers.length) modifiers.at(-1).lines.push(line);
			else modifiers.push({name: "", lines: [line]});
		});
		setHtmlIfChanged(this.#element.querySelector(".ps-modifiers"), modifiers.map(({name, lines}) => {
			const {text, isUnused} = PartSummary.#describeModifier(lines);
			return `<div${isUnused ? ' class="ps-zero"' : ""}><b>${PartSummary.#escape(name)}</b><span>${PartSummary.#escape(text)}</span></div>`;
		}).join(""));
	}

	/** "- Minutes (ea): 75.00", "- Hours (ea): 0.00" and "- Install: Install 1 Person..." become "75 min each, Install 1 Person..." */
	static #describeModifier(lines) {
		const times = {}, rest = [];
		let unit = "", isPerItem = false;
		for(const {label, value} of lines) {
			const time = label.match(/^(minutes|hours|days)\s*(?:\((.*)\))?$/i);
			if(!time || isNaN(parseFloat(value))) {
				//"Install: Install 1 Person" says it twice
				rest.push(!label ? value : value.toLowerCase().startsWith(label.toLowerCase()) ? value : label + " " + value.replace(/^(-?\d+)\.0+$/, "$1"));
				continue;
			}
			const name = time[1].toLowerCase(), amount = parseFloat(value);
			unit ||= PartSummary.#TIME_UNITS[name];
			isPerItem ||= /\bea\b/i.test(time[2] || "");
			if(amount) times[name] = amount + " " + (name === "days" && amount === 1 ? "day" : PartSummary.#TIME_UNITS[name]) + (/8h/i.test(time[2] || "") ? " (8 h)" : "");
		}
		const used = Object.keys(PartSummary.#TIME_UNITS).map(name => times[name]).filter(Boolean);
		const isUnused = !!unit && !used.length;
		if(unit) rest.unshift((used.join(" ") || "0 " + unit) + (isPerItem ? " each" : ""));
		return {text: rest.join(", "), isUnused};
	}

	/* ----- right: what it costs ----- */

	#updateReceipt() {
		const per = this.#per;
		this.#element.querySelectorAll(".ps-per > button").forEach(button => {
			const isPressed = String(button.dataset.per === per);
			if(button.getAttribute("aria-pressed") !== isPressed) button.setAttribute("aria-pressed", isPressed);
		});

		const hasWork = PartSummary.#WORK_ROWS.some(name => this.#amount(`costFor${per}-${PartSummary.#ROWS.find(row => row[0] === name)[2]}`));
		for(const [name, , cost, retail] of PartSummary.#ROWS) {
			const row = this.#element.querySelector(`[data-row="${name}"]`);
			let isShown = true;
			if(name === "work") isShown = !hasWork;
			else if(name === "subtotal") isShown = hasWork;
			else if(PartSummary.#WORK_ROWS.includes(name)) isShown = !!this.#amount(`costFor${per}-${cost}`);
			if(row.hidden === isShown) row.hidden = !isShown;
			if(!isShown) continue;
			if(name === "work") {
				this.#writeAmount(row.querySelector('[data-of="cost"]'), this.#text(`costFor${per}-machines`), null);
				continue;
			}
			if(cost) this.#writeAmount(row.querySelector('[data-of="cost"]'), this.#text(`costFor${per}-${cost}`), this.#source(`costFor${per}-${cost}`));
			if(retail) this.#writeAmount(row.querySelector('[data-of="retail"]'), this.#text(`retailFor${per}-${retail}`), this.#source(`retailFor${per}-${retail}`));
		}

		const discount = this.#source(`retailFor${per}-quantityDiscount`);
		this.#writeAmount(this.#element.querySelector('[data-of="discount"]'), this.#text(`retailFor${per}-quantityDiscount`), discount);
		PartSummary.#setTip(this.#element.querySelector('[data-of="discountHelp"]'), discount?.closest("tr").querySelector("[id^='data_helpNextQuantityBreak']"));

		const sizeDiscount = this.#find("sizeDiscount" + per, () => discount?.closest("tbody").querySelector("[id*='VolumeDiscount'] > span[id^='viewModeLbl']"));
		const sizeRow = this.#element.querySelector('[data-row="sizeDiscount"]');
		const hasSizeDiscount = !!sizeDiscount && sizeDiscount.closest("tr").style.display !== "none" && !!PartSummary.#parse(sizeDiscount.textContent);
		if(sizeRow.hidden === hasSizeDiscount) sizeRow.hidden = !hasSizeDiscount;
		if(hasSizeDiscount) this.#writeAmount(sizeRow.querySelector('[data-of="sizeDiscount"]'), sizeDiscount.textContent.trim(), sizeDiscount);
	}

	/** @param {HTMLElement|null} source Corebridge's own amount, for what its row's tip and icons say */
	#writeAmount(element, text, source) {
		setTextIfChanged(element, text);
		const isZero = !PartSummary.#parse(text);
		if(element.classList.contains("ps-zero") !== isZero) element.classList.toggle("ps-zero", isZero);

		const row = source?.closest("tr");
		//Corebridge's (i) after a price that was typed over, or that comes from the vendor's
		const overrideIcon = row && [...row.querySelectorAll("img[id*='HasBeenOverrid']")].find(PartSummary.#isIconShown);
		if(element.classList.contains("ps-overridden") !== !!overrideIcon) element.classList.toggle("ps-overridden", !!overrideIcon);
		const tip = overrideIcon ? document.getElementById("data_" + overrideIcon.id) : row?.querySelector("div[id^='data_viewModeLbl'], div[id^='data_helpVolume']");
		PartSummary.#setTip(element, tip);
	}

	static #isIconShown(icon) {
		return icon.style.display ? icon.style.display !== "none" : !icon.classList.contains("hide");
	}

	/** Corebridge has a set of panels for each way of pricing. The other set is hidden inline */
	#pricePanel() {
		return [...this.#panel.querySelectorAll(":scope > .pnlPricingAllViews")].find(panel => panel.style.display !== "none") || this.#panel.querySelector(".pnlPricingAllViews");
	}

	/** @param {string} name the end of Corebridge's class for it, e.g. "costForAll-partTotal" */
	#source(name) {
		const pricePanel = this.#pricePanel();
		return this.#find(pricePanel.id + name, () => pricePanel.querySelector("span.part-price-" + name));
	}

	#find(key, search) {
		let element = this.#found.get(key);
		if(!element?.isConnected) {
			element = search();
			this.#found.set(key, element);
		}
		return element;
	}

	/** "$-.--" is Corebridge's before the part's details are in */
	#text(name) {
		const text = this.#source(name)?.textContent.trim() || "";
		return /\d/.test(text) ? text : "–";
	}

	#amount(name) {
		return PartSummary.#parse(this.#text(name));
	}

	static #parse(text) {
		return parseFloat(text.replace(/[$,\s]/g, "")) || 0;
	}

	static #money(amount) {
		return isFinite(amount) ? "$" + Number(amount).toLocaleString("en-AU", {minimumFractionDigits: 2, maximumFractionDigits: 2}) : "–";
	}

	/** ["1200mm", "600mm", ""] -> "1200 x 600 mm" */
	static #joinSides(sides) {
		const parts = sides.filter(Boolean).map(side => side.match(/^([\d.,]+)\s*(.*)$/) || [side, side, ""]);
		const unit = parts[0]?.[2];
		return parts.every(part => part[2] === unit) ? parts.map(part => part[1]).join(" x ") + " " + unit : parts.map(part => part[0]).join(" x ");
	}

	/** Corebridge's text as lines: a bold heading with its value after it, or "- Label: value" */
	static #readLines(source) {
		const lines = [];
		let bold = "", text = "";
		const finish = () => {
			const line = text.replace(/\s+/g, " ").trim().replace(/^- /, "");
			if(bold && !line) lines.push({label: bold.replace(/:$/, ""), value: "", isHeading: true});
			else if(bold) lines.push({label: bold.replace(/:$/, ""), value: line});
			else if(line) {
				const at = line.indexOf(": ");
				lines.push(at > 0 ? {label: line.slice(0, at), value: line.slice(at + 2)} : {label: "", value: line.replace(/:$/, "")});
			}
			bold = text = "";
		};
		source?.childNodes.forEach(node => {
			if(node.nodeName === "BR") finish();
			else if(node.nodeType === Node.ELEMENT_NODE && !bold && !text.trim()) bold = node.textContent.trim();
			else text += node.textContent;
		});
		finish();
		return lines;
	}

	static #escape(text) {
		return String(text).replace(/[&<>"]/g, character => "&#" + character.charCodeAt(0) + ";");
	}

	/* ----- tips: what Corebridge's own help shows for the same amount ----- */

	static #setTip(element, source) {
		const id = source?.textContent.trim() ? source.id : "";
		if((element.dataset.tip || "") === id) return;
		if(id) element.dataset.tip = id;
		else delete element.dataset.tip;
	}

	#showTip(element) {
		if(!element) return;
		const source = document.getElementById(element.dataset.tip);
		if(!source) return;
		PartSummary.#hideTip();
		const tip = PartSummary.#tip = document.createElement("div");
		tip.className = "ps-tip";
		tip.innerHTML = source.innerHTML;
		tip.querySelectorAll("[id], [data-bind]").forEach(copy => {
			copy.removeAttribute("id");
			copy.removeAttribute("data-bind");
		});
		document.body.appendChild(tip);
		const at = element.getBoundingClientRect(), size = tip.getBoundingClientRect();
		tip.style.left = Math.max(8, Math.min(at.right - size.width, window.innerWidth - size.width - 8)) + "px";
		tip.style.top = (at.bottom + 6 + size.height > window.innerHeight ? at.top - size.height - 6 : at.bottom + 6) + "px";
	}

	static #hideTip() {
		PartSummary.#tip?.remove();
		PartSummary.#tip = null;
	}
}

PartSummary.watchOpening();
