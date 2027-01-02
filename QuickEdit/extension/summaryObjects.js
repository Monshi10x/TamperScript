/**
 * Pictures, SVG drawings and tables in the product summary (user's request), with their settings. Used by ProductSummaryQuickAdd (summaryEditor.js).
 *
 * In the summary's HTML each one is a box of its own, and everything about it is in its inline styles, because the same HTML is shown on the quote's own pages and drawn in the white
 * quote PDF, where none of our CSS is:
 *   <div data-ts-object="picture"> (left, centre or right) > <div> (its size, and the box round it) > <img> or <svg>
 *   <div data-ts-object="table"> > <table>
 * The settings are read back from those styles, so they also work on a summary that was saved long ago.
 *
 * Pictures go in as data, not as a link, so nothing can go missing later. They're made smaller first: they're saved with the product, and loaded with every page that shows it.
 */
class SummaryObjects {
	/** The width of a summary with a table, box or picture in the white quote PDF: 490 pt */
	static QUOTE_WIDTH = 653;
	static #LONGEST_SIDE = 1200; //px. At the full width of the quote that's about 180 dpi
	static #MOST_BYTES = 220000;
	static #MOST_SVG = 200000; //letters. A bigger drawing goes in as a picture
	static #PADDING = 10;
	static #BOX = {background: "#fafafb", border: "1px solid #d9d9dc", borderRadius: "6px", padding: SummaryObjects.#PADDING + "px"};
	static #SVG_TAGS = new Set("svg g path rect circle ellipse line polyline polygon text tspan textPath defs use symbol clipPath mask linearGradient radialGradient stop pattern image marker title".split(" "));

	#getEditor;
	#onChange;
	#getWidth;
	#selected = null;
	#panel;
	#outline;
	#isShown = "";
	#place = "";
	#pickedAt = 0;

	/** @param {{getEditor: () => HTMLElement, onChange: () => void, getWidth: () => number}} options getWidth: how wide this summary is on the quote, in px */
	constructor({getEditor, onChange, getWidth}) {
		this.#getWidth = getWidth;
		this.#getEditor = getEditor;
		this.#onChange = onChange;
		this.#panel = document.createElement("div");
		this.#panel.className = "summaryObject";
		this.#outline = document.createElement("div");
		this.#outline.className = "summaryObjectOutline";
		this.#outline.hidden = true;

		document.addEventListener("click", event => {
			let editor = this.#getEditor();
			if(this.#selected) for(let wait of [0, 150]) setTimeout(() => this.tick(), wait); //into the code view, or back. The newer editor takes a moment
			if(!editor?.contains(event.target)) return;
			this.select(event.target.closest("[data-ts-object]"));
		}, true);
		document.addEventListener("selectionchange", () => { //the cursor moved into or out of a table with the arrow keys
			let editor = this.#getEditor(), node = document.getSelection().anchorNode;
			if(!editor?.contains(node) || performance.now() - this.#pickedAt < 200) return; //something just put in a cell stays picked
			let table = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest("[data-ts-object='table']");
			if(table !== this.#selected && (table || this.#selected?.dataset.tsObject === "table")) this.select(table);
		});
		document.addEventListener("keydown", event => this.#onKeyDown(event), true);
		for(let type of ["scroll", "resize"]) window.addEventListener(type, () => this.#placeOutline(), {capture: true, passive: true});
		this.#write();
	}

	/** The settings, and the line round what's picked. Both belong in our own panel: the text itself gets nothing that would be saved */
	get elements() {return [this.#panel, this.#outline];}

	/** Each tick: what's picked may have been deleted, or the window closed */
	tick() {
		if(this.#selected && !this.#getEditor()?.contains(this.#selected)) this.select(null);
		else this.#placeOutline();
	}

	select(object) {
		this.#selected = object ?? null;
		this.#pickedAt = performance.now();
		this.#write();
		this.#placeOutline();
	}

	// ---------- what goes in ----------

	static makeTable({columns = 3, rows = 4} = {}) {
		let holder = document.createElement("div"), table = document.createElement("table"), body = table.createTBody();
		holder.dataset.tsObject = "table";
		for(let i = 0; i < rows; i++) {
			let row = body.insertRow();
			for(let j = 0; j < columns; j++) row.append(SummaryObjects.#makeCell(i === 0 ? "th" : "td", i === 0 ? "Heading " + (j + 1) : ""));
		}
		table.style.cssText = "width:100%;border-collapse:collapse";
		holder.style.cssText = "margin:6px 0";
		holder.append(table);
		SummaryObjects.#paintTable(table);
		return holder.outerHTML;
	}

	static #makeCell(tag, text = "") {
		let cell = document.createElement(tag);
		if(text) cell.textContent = text;
		else cell.innerHTML = "<br>"; //or there's nowhere to click
		return cell;
	}

	/** Dark words on light rows: Corebridge's own PDF leaves the colours behind words out, and white words would be gone there */
	static #paintTable(table) {
		let hasStripes = table.dataset.tsPlain !== "1", count = 0;
		for(let row of table.rows) {
			let isHeading = row.cells[0]?.tagName === "TH";
			let background = isHeading ? "#e4e4e8" : hasStripes && count++ % 2 === 1 ? "#f3f3f5" : "#ffffff";
			for(let cell of row.cells) {
				Object.assign(cell.style, {background, padding: "5px 9px", textAlign: cell.style.textAlign || "left", verticalAlign: "top", borderBottom: isHeading ? "2px solid #ce1026" : "1px solid #d9d9dc"});
				cell.style.fontWeight = isHeading ? "bold" : "";
			}
		}
	}

	/** @param {"picture"|"svg"} kind @param {string} content the <img> or <svg> @param {number} ratio width / height @param {number} [width] its own, in px: a small picture isn't made bigger */
	static #wrap(kind, content, ratio, width = Infinity) {
		//a tall one at the full width would take a whole page
		let share = Math.max(10, Math.min(100, Math.round(75 * ratio))), size = width < SummaryObjects.QUOTE_WIDTH * share / 100 ? Math.max(10, width) + "px" : share + "%";
		return '<div data-ts-object="' + kind + '" style="margin:6px 0;text-align:left"><div style="box-sizing:border-box;display:inline-block;width:' + size + ';max-width:100%;vertical-align:top">' + content + "</div></div>";
	}

	/** @param {Blob} file @returns {Promise<string>} the HTML for it */
	static async makePicture(file) {
		if(file.type === "image/svg+xml" || /\.svg$/i.test(file.name ?? "")) return SummaryObjects.makeSvg(await file.text());
		let bitmap;
		try {
			bitmap = await createImageBitmap(file);
		} catch(error) {
			throw new Error("This file isn't a picture that can be shown. Use a JPG, PNG or WebP");
		}
		let {width, height} = bitmap, data;
		if(/^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= SummaryObjects.#MOST_BYTES && Math.max(width, height) <= SummaryObjects.#LONGEST_SIDE) data = await SummaryObjects.#toData(file);
		else data = await SummaryObjects.#shrink(bitmap, file.type);
		bitmap.close();
		return SummaryObjects.#wrap("picture", '<img src="' + data + '" alt="" style="display:block;width:100%;height:auto">', width / height, width);
	}

	static #toData(blob) {
		return new Promise((resolve, reject) => {
			let reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = () => reject(new Error("The picture couldn't be read"));
			reader.readAsDataURL(blob);
		});
	}

	static async #shrink(bitmap, type) {
		let draw = scale => {
			let canvas = document.createElement("canvas");
			canvas.width = Math.max(1, Math.round(bitmap.width * scale));
			canvas.height = Math.max(1, Math.round(bitmap.height * scale));
			let pen = canvas.getContext("2d");
			pen.imageSmoothingQuality = "high";
			pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
			return canvas;
		};
		let toBlob = (canvas, kind, quality) => new Promise(resolve => canvas.toBlob(resolve, kind, quality));
		let scale = Math.min(1, SummaryObjects.#LONGEST_SIDE / Math.max(bitmap.width, bitmap.height)), isClear = false;
		if(type !== "image/jpeg") { //see-through anywhere? On a small copy: going over every pixel is slow in Tampermonkey
			let small = document.createElement("canvas");
			small.width = small.height = 48;
			let pen = small.getContext("2d", {willReadFrequently: true});
			pen.drawImage(bitmap, 0, 0, 48, 48);
			let pixels = pen.getImageData(0, 0, 48, 48).data;
			for(let i = 3; i < pixels.length && !isClear; i += 4) isClear = pixels[i] < 250;
		}
		for(;;) {
			let canvas = draw(scale), best = null;
			for(let [kind, quality] of isClear ? [["image/png"], ["image/webp", .85]] : [["image/jpeg", .86], ["image/jpeg", .75]]) {
				best = await toBlob(canvas, kind, quality);
				if(best && best.size <= SummaryObjects.#MOST_BYTES) break;
			}
			if(!best) throw new Error("The picture couldn't be made smaller");
			if(best.size <= SummaryObjects.#MOST_BYTES || scale * Math.max(bitmap.width, bitmap.height) < 400) return SummaryObjects.#toData(best);
			scale *= .8;
		}
	}

	static isSvg(text) {return /^\s*(?:<\?xml|<!doctype svg|<!--|<svg[\s>])/i.test(text) && /<svg[\s>]/i.test(text);}

	/** @param {string} text the code of an SVG @returns {Promise<string>} the HTML for it */
	static async makeSvg(text) {
		let {svg, ratio} = SummaryObjects.#cleanSvg(text);
		if(svg.outerHTML.length <= SummaryObjects.#MOST_SVG) return SummaryObjects.#wrap("svg", svg.outerHTML, ratio);
		//too much to keep as a drawing
		let copy = svg.cloneNode(true), width = ratio >= 1 ? 1600 : Math.round(1600 * ratio);
		copy.removeAttribute("style");
		copy.setAttribute("width", width);
		copy.setAttribute("height", Math.max(1, Math.round(width / ratio)));
		let picture = new Image();
		picture.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
		try {
			await picture.decode();
		} catch(error) {
			throw new Error("This drawing is too big to go in");
		}
		let data = await SummaryObjects.#shrink(await createImageBitmap(picture), "image/png");
		return SummaryObjects.#wrap("picture", '<img src="' + data + '" alt="" style="display:block;width:100%;height:auto">', ratio);
	}

	/**
	 * Only shapes, words and colours are let in. An SVG can have a script in it, and this goes on the quote's pages and the customer's. Its <style> rules become inline styles and its
	 * ids get a name of their own, because both would count for the whole page.
	 */
	static #cleanSvg(text) {
		let start = text.search(/<svg[\s>]/i), end = text.toLowerCase().lastIndexOf("</svg>");
		if(start < 0 || end < 0) throw new Error("There's no complete SVG in that");
		let code = text.slice(start, end + 6), source = new DOMParser().parseFromString(code, "image/svg+xml").documentElement;
		//Illustrator's older files use short names from a heading that's left out here. The page's own reader doesn't mind
		if(source.localName !== "svg" || source.getElementsByTagName("parsererror").length || source.namespaceURI !== "http://www.w3.org/2000/svg") source = new DOMParser().parseFromString(code, "text/html").querySelector("svg");
		if(!source) throw new Error("This SVG couldn't be read");
		let svg = document.implementation.createHTMLDocument("").importNode(source, true); //a page of its own: nothing in it can run or load there

		SummaryObjects.#inlineStyles(svg);
		let isOutside = value => /url\(\s*(?!["']?#)|expression|javascript:|@import/i.test(value);
		for(let element of [svg, ...svg.querySelectorAll("*")]) {
			if(!SummaryObjects.#SVG_TAGS.has(element.localName)) {
				if(element.localName === "a" || element.localName === "switch") element.replaceWith(...element.childNodes);
				else element.remove();
				continue;
			}
			for(let {name, value} of [...element.attributes]) {
				let isLink = /^(?:xlink:)?href$/i.test(name);
				if(isLink && (value.startsWith("#") || /^data:image\/(?:png|jpe?g|webp|gif);/i.test(value))) {
					element.removeAttribute(name);
					element.setAttribute("href", value);
				} else if(isLink || /^on/i.test(name) || /^(?:class|xmlns|data-.*|tabindex|xml:space)$/i.test(name) || (name.includes(":") && name !== "xml:space") || (name !== "style" && isOutside(value))) element.removeAttribute(name);
			}
			if(element.style) for(let name of [...element.style]) if(name.startsWith("background") || isOutside(element.style.getPropertyValue(name))) element.style.removeProperty(name);
			if(element.getAttribute("style") === "") element.removeAttribute("style");
			if(/^(?:image|use)$/.test(element.localName) && !element.hasAttribute("href")) element.remove();
		}

		let prefix = "s" + Math.random().toString(36).slice(2, 7) + "-", used = new Set([...svg.outerHTML.matchAll(/(?:url\((?:&quot;|["'])?|href=")#([^"')&]+)/g)].map(found => found[1]));
		for(let element of [svg, ...svg.querySelectorAll("*")]) for(let {name, value} of [...element.attributes]) {
			if(name === "id") {
				if(used.has(value)) element.id = prefix + value;
				else element.removeAttribute("id");
			} else if(name === "href" && value.startsWith("#")) element.setAttribute(name, "#" + prefix + value.slice(1));
			else if(value.includes("url(")) element.setAttribute(name, value.replace(/url\(\s*["']?#([^"')]+)["']?\s*\)/g, "url(#" + prefix + "$1)"));
		}

		let box = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
		if(box.length !== 4 || !box.every(Number.isFinite) || !(box[2] > 0 && box[3] > 0)) {
			let width = parseFloat(svg.getAttribute("width")), height = parseFloat(svg.getAttribute("height"));
			box = width > 0 && height > 0 && !/%/.test(svg.getAttribute("width") + svg.getAttribute("height")) ? [0, 0, width, height] : SummaryObjects.#measure(svg);
		}
		svg.setAttribute("viewBox", box.join(" "));
		for(let name of ["width", "height", "x", "y", "version", "enable-background", "preserveAspectRatio"]) svg.removeAttribute(name);
		svg.setAttribute("style", "display:block;width:100%;height:auto");
		//places finer than 1/10,000 of its size can't be seen. Cut off, not written again: ".5.25" is two numbers
		let digits = Math.max(1, Math.min(6, 4 - Math.floor(Math.log10(Math.max(box[2], box[3]))))), long = new RegExp("(\\.\\d{" + digits + "})\\d+", "g");
		for(let element of svg.querySelectorAll("path, polygon, polyline")) for(let name of ["d", "points"]) if(element.hasAttribute(name)) element.setAttribute(name, element.getAttribute(name).replace(long, "$1"));
		if(!svg.querySelector("path, rect, circle, ellipse, line, polyline, polygon, text, image, use")) throw new Error("There's nothing to show in that SVG");
		return {svg, ratio: box[2] / box[3]};
	}

	static #inlineStyles(svg) {
		for(let style of svg.querySelectorAll("style")) {
			let sheet = new CSSStyleSheet();
			try {
				sheet.replaceSync(style.textContent.replace(/<!\[CDATA\[|\]\]>/g, ""));
			} catch(error) {
				console.warn("[TamperScript] SVG styles:", error);
			}
			let own = new Map(); //what's on the element itself wins over the rules
			for(let rule of sheet.cssRules) {
				if(!rule.selectorText) continue;
				let elements = [];
				try {
					elements = [...svg.querySelectorAll(rule.selectorText)];
				} catch(error) { } //a rule this browser doesn't know
				for(let element of elements) {
					if(!element.style) continue;
					if(!own.has(element)) own.set(element, new Set(element.style));
					for(let name of rule.style) if(!own.get(element).has(name)) element.style.setProperty(name, rule.style.getPropertyValue(name));
				}
			}
		}
	}

	/** For an SVG that doesn't say how big it is */
	static #measure(svg) {
		let copy = document.importNode(svg, true), holder = document.createElement("div");
		holder.style.cssText = "position:fixed;left:-10000px;top:0;width:1000px;height:1000px;visibility:hidden";
		holder.attachShadow({mode: "closed"}).append(copy);
		document.body.append(holder);
		let {x, y, width, height} = copy.getBBox();
		holder.remove();
		if(!(width > 0 && height > 0)) throw new Error("This SVG doesn't say how big it is");
		return [x, y, width, height];
	}

	// ---------- settings ----------

	/** The box that has the size */
	get #frame() {return this.#selected.firstElementChild;}
	get #content() {return this.#frame?.firstElementChild;}

	#read() {
		let object = this.#selected, kind = object.dataset.tsObject, frame = this.#frame, width = frame.style.width;
		if(kind === "table") return {kind, width: parseFloat(width) || 100, hasHeading: frame.rows[0]?.cells[0]?.tagName === "TH", hasStripes: frame.dataset.tsPlain !== "1"};
		let content = this.#content, isBoxed = !!frame.style.borderStyle && frame.style.borderStyle !== "none", edges = isBoxed ? 2 * SummaryObjects.#PADDING + 2 : 0, box = content.viewBox?.baseVal;
		return {
			kind, isBoxed, isPixels: width.endsWith("px"), width: width.endsWith("px") ? Math.round(parseFloat(width) - edges) : parseFloat(width) || 100,
			height: content.style.height.endsWith("px") ? Math.round(parseFloat(content.style.height)) : "", align: object.style.textAlign || "left",
			ratio: box ? box.width / box.height : content.naturalWidth / content.naturalHeight || 1
		};
	}

	#write() {
		let object = this.#selected, kind = object?.dataset.tsObject ?? "";
		if(this.#isShown === kind && kind) { //the same form: only the values, so that a field being typed in stays
			this.#fill();
			return;
		}
		this.#isShown = kind;
		if(!object) {
			this.#panel.innerHTML = '<p class="summaryObjectHint">Click a picture, SVG or table in the text to change it here. Pictures and SVGs can also be pasted or dropped straight into the text.</p>';
			return;
		}
		let button = (action, text, tip = "") => '<button type="button" data-action="' + action + '"' + (tip ? ' title="' + tip + '"' : "") + ">" + text + "</button>";
		let tick = (name, text) => '<label class="summaryObjectTick"><input type="checkbox" data-field="' + name + '">' + text + "</label>";
		let choices = (name, list) => '<div class="summaryObjectChoice" role="group">' + list.map(([value, text]) => '<button type="button" data-choice="' + name + '" data-value="' + value + '">' + text + "</button>").join("") + "</div>";
		this.#panel.innerHTML = '<div class="summaryQuickTitle">' + {picture: "Picture", svg: "SVG drawing", table: "Table"}[kind] + "</div>" + (kind === "table"
			? '<div class="summaryObjectRow summaryObjectGrid">' + button("rowAdd", "+ Row", "Under the row the cursor is in") + button("rowRemove", "\u2212 Row", "The row the cursor is in") + button("columnAdd", "+ Column", "Right of the column the cursor is in") + button("columnRemove", "\u2212 Column", "The column the cursor is in") + "</div>"
				+ '<div class="summaryObjectRow"><label>Width %<input type="number" data-field="width" min="10" max="100" step="5"></label></div>' + tick("hasHeading", "Heading row") + tick("hasStripes", "Alternating row colour")
				+ '<p class="summaryObjectHint">Tab goes to the next cell, and adds a row after the last one.</p>'
			: choices("unit", [["%", "% of width"], ["px", "Pixels"]])
				+ '<div class="summaryObjectRow" data-unit="%"><input type="range" data-field="width" min="5" max="100" step="1" aria-label="Width, %"><label>Width %<input type="number" data-field="width" min="5" max="100"></label></div>'
				+ '<div class="summaryObjectRow" data-unit="px"><label>Width px<input type="number" data-field="width" min="10" max="2000"></label><label>Height px<input type="number" data-field="height" min="10" max="2000" placeholder="auto"></label></div>'
				+ '<p class="summaryObjectHint" data-unit="px">It keeps its shape and fits inside this size. This summary is ' + this.#getWidth() + " px wide on the quote.</p>"
				+ choices("align", [["left", "Left"], ["center", "Centre"], ["right", "Right"]]) + tick("isBoxed", "Box around it"))
			+ '<div class="summaryObjectRow">' + button("remove", "Remove") + "</div>";
		for(let item of this.#panel.querySelectorAll("button")) {
			item.addEventListener("mousedown", event => event.preventDefault()); //keeps the cursor in the text
			item.addEventListener("click", () => item.dataset.action ? this.#act(item.dataset.action) : this.#set({[item.dataset.choice]: item.dataset.value}));
		}
		for(let field of this.#panel.querySelectorAll("input")) {
			let name = field.dataset.field;
			field.addEventListener(field.type === "checkbox" ? "change" : "input", () => {
				if(field.type === "checkbox") this.#set({[name]: field.checked});
				else if(name === "height" && field.value === "") this.#set({height: ""});
				else if(field.checkValidity() && field.value !== "") this.#set({[name]: Number(field.value)}); //half typed numbers wait
			});
			field.addEventListener("blur", () => this.#selected && this.#fill());
			for(let type of ["keydown", "keypress", "keyup"]) field.addEventListener(type, event => { //Enter is Corebridge's shortcut for the next step
				event.stopPropagation();
				if(event.key === "Enter") event.preventDefault();
			});
		}
		this.#fill();
	}

	#fill() {
		let now = this.#read(), unit = now.isPixels ? "px" : "%";
		for(let part of this.#panel.querySelectorAll("[data-unit]")) part.hidden = part.dataset.unit !== unit;
		for(let item of this.#panel.querySelectorAll("[data-choice]")) item.setAttribute("aria-pressed", String(item.dataset.value === (item.dataset.choice === "unit" ? unit : now.align)));
		for(let field of this.#panel.querySelectorAll("input")) {
			if(field.type === "checkbox") field.checked = now[field.dataset.field];
			else if(field !== document.activeElement) field.value = now[field.dataset.field];
		}
	}

	#set(change) {
		let now = this.#read(), frame = this.#frame;
		if(now.kind === "table") {
			if("width" in change) frame.style.width = change.width + "%";
			if("hasStripes" in change) change.hasStripes ? delete frame.dataset.tsPlain : frame.dataset.tsPlain = "1";
			if("hasHeading" in change) for(let cell of [...frame.rows[0].cells]) {
				let other = document.createElement(change.hasHeading ? "th" : "td");
				other.style.textAlign = cell.style.textAlign;
				other.append(...cell.childNodes);
				cell.replaceWith(other);
			}
			SummaryObjects.#paintTable(frame);
			this.#done();
			return;
		}
		let next = {...now, ...change}, content = this.#content;
		if("unit" in change) {
			next.isPixels = change.unit === "px";
			if(next.isPixels !== now.isPixels) { //it stays as big as it is
				next.width = next.isPixels ? Math.round(this.#getWidth() * now.width / 100) : Math.max(5, Math.min(100, Math.round(now.width / this.#getWidth() * 100)));
				next.height = "";
			}
		}
		let edges = next.isBoxed ? 2 * SummaryObjects.#PADDING + 2 : 0;
		for(let [name, value] of Object.entries(SummaryObjects.#BOX)) frame.style[name] = next.isBoxed ? value : "";
		frame.style.width = next.isPixels ? next.width + edges + "px" : next.width + "%";
		content.style.height = next.isPixels && next.height ? next.height + "px" : "auto";
		content.style.objectFit = next.isPixels && next.height && next.kind === "picture" ? "contain" : "";
		this.#selected.style.textAlign = next.align;
		this.#done();
	}

	#act(action) {
		if(action === "remove") {
			let object = this.#selected;
			this.select(null);
			object.remove();
			this.#onChange();
			return;
		}
		let table = this.#frame, cell = this.#cellAtCursor() ?? table.rows[table.rows.length - 1].cells[table.rows[0].cells.length - 1], row = cell.parentElement, column = cell.cellIndex;
		if(action === "rowAdd") this.#addRow(row);
		else if(action === "rowRemove" && table.rows.length > 1) {
			let next = row.nextElementSibling ?? row.previousElementSibling;
			row.remove();
			this.#goTo(next.cells[column]);
		} else if(action === "columnAdd") {
			for(let other of table.rows) other.cells[column].after(SummaryObjects.#makeCell(other.cells[column].tagName, other.cells[column].tagName === "TH" ? "Heading" : ""));
			this.#goTo(row.cells[column + 1]);
		} else if(action === "columnRemove" && row.cells.length > 1) {
			for(let other of table.rows) other.cells[column]?.remove();
			this.#goTo(row.cells[Math.min(column, row.cells.length - 1)]);
		}
		SummaryObjects.#paintTable(table);
		this.#done();
	}

	#addRow(after) {
		let row = document.createElement("tr");
		for(let cell of after.cells) {
			let copy = SummaryObjects.#makeCell("td");
			copy.style.textAlign = cell.style.textAlign;
			row.append(copy);
		}
		after.after(row);
		this.#goTo(row.cells[0]);
	}

	#cellAtCursor() {
		let node = document.getSelection().anchorNode, cell = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest("td, th");
		return cell && this.#selected?.contains(cell) ? cell : null;
	}

	#goTo(cell) {
		let range = document.createRange();
		range.selectNodeContents(cell);
		if(!cell.textContent) range.collapse(true);
		this.#getEditor().focus({preventScroll: true});
		document.getSelection().removeAllRanges();
		document.getSelection().addRange(range);
	}

	#onKeyDown(event) {
		let editor = this.#getEditor();
		if(!this.#selected || !editor?.contains(event.target)) return;
		if(this.#selected.dataset.tsObject === "table") {
			let cell = event.key === "Tab" ? this.#cellAtCursor() : null;
			if(!cell) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			let cells = [...this.#frame.querySelectorAll("td, th")], next = cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)];
			if(next) this.#goTo(next);
			else if(!event.shiftKey) {
				this.#addRow(cell.parentElement);
				SummaryObjects.#paintTable(this.#frame);
				this.#done();
			}
		} else if(event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			event.stopImmediatePropagation();
			this.#act("remove");
		} else if(event.key.length === 1 && !event.ctrlKey && !event.metaKey) this.select(null); //typing goes on beside it
	}

	#done() {
		this.#fill();
		this.#placeOutline();
		this.#onChange();
	}

	/** Over the text, not in it */
	#placeOutline() {
		let editor = this.#selected && this.#getEditor(), target = editor?.contains(this.#selected) && editor.offsetParent ? this.#frame : null;
		if(!target) {
			if(!this.#outline.hidden) this.#outline.hidden = true;
			return;
		}
		let view = editor.parentElement, inside = view.getBoundingClientRect(), toolbar = view.querySelector(".trumbowyg-button-pane")?.getBoundingClientRect(), box = target.getBoundingClientRect();
		let left = Math.max(inside.left, box.left - 3), top = Math.max(toolbar?.bottom ?? inside.top, box.top - 3), right = Math.min(inside.left + view.clientWidth, box.right + 3), bottom = Math.min(inside.bottom, box.bottom + 3);
		this.#outline.hidden = right <= left || bottom <= top;
		let place = "left:" + left + "px;top:" + top + "px;width:" + (right - left) + "px;height:" + (bottom - top) + "px";
		if(this.#place !== place) this.#outline.style.cssText = this.#place = place;
	}
}
