/**
 * Quick lines, layouts, pictures, SVGs and tables for the customer's product summary, inside Corebridge's own windows for it: beside the editor, and Important (!) in the editor's
 * toolbar. The window itself is made to fill the page by the styles that hang on data-summary-editor ("Product Summary window" in Styles_Sales.css).
 *
 * Two windows: Product Summary on a quote's edit page (#modalProductSummary; the userscript @requires this file, see SummaryHelper.js) and Update Product on the estimate and
 * invoice page (#modalProductDesc; the extension runs it there, see summaryEditorStart.js). That page has a newer editor and no userscript of ours that could share code, so
 * this file only uses what both pages have: Corebridge's ko and jQuery.
 */
class ProductSummaryQuickAdd {
	static #LINES = ["Includes Install", "Install Not Included, or Separately", "Includes Artwork & Proofing", "Supply Only", "Includes Freight & Handling"];
	/** Ready-made layouts for the white quote design (OrderHome/corebridge-email-pdf-editor.user.js draws them from this HTML).
	 * Corebridge's own PDF drops the boxes and icons, so each row has to read as a plain line of text there too: no tables, and no words in an SVG. */
	static #BLOCKS = {
		"Note box": "<div style='background:#fff0f1;border-left:4px solid #ce1026;border-radius:6px;padding:7px 11px;margin:5px 0'><b style='color:#ce1026'>Please note:</b> type the note here</div>",
		"Warning box": "<div style='display:flex;gap:9px;background:#fff7d6;border-left:4px solid #f2b600;border-radius:6px;padding:7px 11px;margin:5px 0'><svg width='17' height='17' viewBox='0 0 24 24' fill='none' stroke-linecap='round' stroke-linejoin='round' style='flex:none'><path d='M12 3.2L22 20.8H2Z' fill='#ffc400' stroke='#3a2c00' stroke-width='2'></path><path d='M12 9.8v4.7M12 17.7v.1' stroke='#3a2c00' stroke-width='2.3'></path></svg><div><b style='color:#8a5a00'>Warning:</b> type the warning here</div></div>",
		"Spec list": "<div style='background:#ffffff;border:1px solid #d9d9dc;border-radius:6px;padding:3px 11px;margin:5px 0'>" + ["Material", "Finish", "Fixing"].map((name, i) => "<div style='display:flex;padding:4px 0" + (i ? ";border-top:1px solid #d9d9dc" : "") + "'><span style='flex:0 0 110px'>" + name + ":&nbsp;</span><b>type here</b></div>").join("") + "</div>",
		"Tick list": ["First point", "Second point", "Third point"].map(text => "<div style='display:flex;gap:7px;margin:3px 0'><svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='#ce1026' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round' style='flex:none;margin-top:2px'><path d='M20 6L9 17l-5-5'></path></svg><span>" + text + "</span></div>").join(""),
	};

	#element = null;
	#panels = document.getElementsByClassName("summaryQuickAdd"); //live
	#importantItems = null;
	#caret = null; //where the typing cursor last was in the editor
	#objects = new SummaryObjects({getEditor: () => this.#editor, onChange: () => this.#tellCorebridge(), getWidth: () => this.#quoteWidth});
	#colours = new SummaryColours({getEditor: () => this.#editor, getCaret: () => this.#caret, onChange: () => this.#tellCorebridge()});
	#product = null; //Corebridge's own data of the product whose summary is open
	#quoteWidth = 400;
	#widthNote;
	#svgBox;
	#message;
	#messageTimer;

	constructor() {
		document.addEventListener("selectionchange", () => {
			let selection = document.getSelection();
			if(selection.rangeCount > 0 && this.#editor?.contains(selection.anchorNode)) this.#caret = selection.getRangeAt(0).cloneRange();
		});
		//Corebridge builds the toolbar as the window opens: add to it then, not up to a tick later
		document.addEventListener("click", event => {
			let opener = event.target.closest?.("[id^='productSummary_'], [id^='lnkEditProductDesc']");
			if(!opener) return;
			this.#product = ko.contextFor(opener.closest("div[class^='ord-prod-model-item'], .POItem") ?? opener)?.$data ?? null;
			SummaryFont.load();
			this.#watchOpening(performance.now() + 2000);
		}, true);
		window.addEventListener("resize", () => this.#fitToQuote());
		document.addEventListener("paste", event => this.#onPaste(event), true);
		for(let type of ["dragover", "drop"]) document.addEventListener(type, event => this.#onDrop(event), true);
	}

	#watchOpening(until) {
		this.tick();
		if(!this.#importantItems?.[0].isConnected && performance.now() < until) requestAnimationFrame(() => this.#watchOpening(until));
	}

	/** The one that's open. The estimate and invoice page has both, and one of them is always hidden */
	get #modal() {return document.querySelector("#simplemodal-container :is(#modalProductSummary, #modalProductDesc)");}
	get #editor() {return this.#modal?.querySelector(".trumbowyg-editor");}

	/** Called every tick. When its window closes, Corebridge swaps it for a copy, with a copy of this panel in it whose buttons do nothing: that has to go. */
	tick() {
		let textBox = this.#modal?.querySelector(".trumbowyg-box"), container = document.getElementById("simplemodal-container"), page = document.documentElement;
		if(page.hasAttribute("data-summary-open") !== !!textBox) page.toggleAttribute("data-summary-open", !!textBox); //the bars that float over every window step aside
		if(!textBox) return;
		if(!this.#element) this.#create();
		let editorBox = textBox.closest("#modalProductSummary > div") ?? textBox;
		if(!container.dataset.summaryEditor) { //a new one at each opening, and so is what's behind it
			container.dataset.summaryEditor = "1";
			document.getElementById("simplemodal-overlay")?.setAttribute("data-summary-editor", "1");
			//the newer editor puts tags of its own in place of some: what's saved has to be what the quote's page would save
			let options = jQuery(textBox.querySelector("textarea")).data("trumbowyg")?.o;
			if(options?.semantic) options.semantic = false;
		}
		this.#fitToQuote();
		this.#objects.tick();
		if(this.#panels.length !== 1 || editorBox.nextElementSibling !== this.#element) {
			[...this.#panels].forEach(panel => panel.remove());
			editorBox.after(this.#element);
		}
		this.#addToToolbar(editorBox);
	}

	/**
	 * The text as wide as on the white quote, with its font and sizes ("Product Summary window" in Styles_Sales.css), so its lines break where they will there. All of it is shown
	 * bigger by the same amount (--quotezoom). The widths are those of build() in OrderHome/corebridge-email-pdf-editor.user.js: change them together.
	 */
	#fitToQuote() {
		let editor = this.#editor, box = editor?.parentElement;
		if(!box?.clientWidth || !this.#widthNote) return;
		let name = this.#modal.querySelector("#txtProductDesc")?.value ?? this.#product?.Description?.() ?? ""; //the Update Product window has the name too
		let isInfo = /^\??\s*other information\b/i.test(name), isWide = isInfo || ProductSummaryQuickAdd.#isWide(editor), hasOffer = isWide && !isInfo && this.#hasDiscount(editor);
		let points = isInfo ? 523.28 : isWide ? 490 - (hasOffer ? 90 : 0) : 300, width = Math.round(points / .75);
		let zoom = Math.min(1.6, (box.clientWidth - 40) / (Math.max(SummaryObjects.QUOTE_WIDTH, width) + 28)).toFixed(3), style = this.#modal.style;
		if(style.getPropertyValue("--quotewidth") !== width + "px") style.setProperty("--quotewidth", width + "px");
		if(style.getPropertyValue("--quotezoom") !== zoom) style.setProperty("--quotezoom", zoom);
		this.#quoteWidth = width;
		let note = "Shown as wide as on the quote or invoice. " + (isInfo ? "Other information has a page of its own there." : !isWide ? "Words alone get a narrow column there. A table, box, picture, SVG or highlight makes it wider."
			: hasOffer ? "It's a little narrower here, because the discount is shown beside it." : "This is the full width. Words alone get a narrower column.");
		if(this.#widthNote.textContent !== note) this.#widthNote.textContent = note;
	}

	/** The same rule as wide() in the quote PDF's script. Its discount block is left out there, because the white design draws its own */
	static #isWide(editor) {
		let start = editor.querySelector('[data-cbdisc="start"]'), end = editor.querySelector('[data-cbdisc="end"]'), after = Node.DOCUMENT_POSITION_FOLLOWING;
		let counts = element => !start || !end || !(element === start || element === end || end.contains(element) || ((start.compareDocumentPosition(element) & after) && (element.compareDocumentPosition(end) & after)));
		for(let element of editor.querySelectorAll("table, svg, img, style, [bgcolor]")) if(counts(element)) return true;
		let isFromWord = !!editor.querySelector('[class^="Mso"]'); //Word's own boxes and backgrounds are left out there too
		for(let element of editor.querySelectorAll("[style]")) for(let name of element.style) {
			if(!/^(background-color|background-image|border.*-width|width|display|box-shadow|float|position)$/.test(name) || (isFromWord && /^(background|border)/.test(name))) continue;
			if(!/^(|normal|none|initial|inherit|unset|auto|start|left|0|0px|transparent|rgba\(0, 0, 0, 0\)|block|inline)$/.test(element.style.getPropertyValue(name)) && counts(element)) return true;
		}
		return false;
	}

	#hasDiscount(editor) {
		let product = this.#product;
		return Number(product?.DiscountPercentage?.()) > 0 || Number(product?.DiscountPrice?.()) > 0 || !!editor.querySelector('[data-cbdisc="start"]');
	}

	#addToToolbar(editorBox) {
		let lastButton = editorBox.querySelector(".trumbowyg-button-pane .trumbowyg-orderedList-button")?.parentElement; //its <li>, or its group in the newer editor
		if(!lastButton || lastButton.nextElementSibling === this.#importantItems[0]) return;
		lastButton.parentElement.querySelectorAll(".summaryImportantItem").forEach(copy => copy.remove());
		lastButton.after(...this.#importantItems);
	}

	#create() {
		this.#element = document.createElement("div");
		this.#element.className = "summaryQuickAdd";

		let title = document.createElement("div");
		title.className = "summaryQuickTitle";
		title.textContent = "Quick add";

		let lines = document.createElement("div");
		lines.className = "summaryQuickLines";
		ProductSummaryQuickAdd.#LINES.forEach(text => lines.appendChild(this.#createButton(text, () => this.#add(text))));

		let blocksTitle = document.createElement("div");
		blocksTitle.className = "summaryQuickTitle";
		blocksTitle.textContent = "Layouts for the white design";
		let blocks = document.createElement("div");
		blocks.className = "summaryQuickLines";
		Object.entries(ProductSummaryQuickAdd.#BLOCKS).forEach(([name, html]) => blocks.appendChild(this.#createButton(name, () => this.#add(html, {isBox: true}))));
		blocks.append(
			this.#createButton("Table", () => this.#addObject(SummaryObjects.makeTable())),
			this.#createButton("Picture", () => this.#chooseFile("image/*")),
			this.#createButton("SVG", () => this.#openSvgBox(this.#svgBox.hidden))
		);
		this.#svgBox = this.#createSvgBox();
		this.#message = document.createElement("p");
		this.#message.className = "summaryMessage";
		this.#message.setAttribute("role", "alert");
		this.#message.hidden = true;
		this.#widthNote = document.createElement("p");
		this.#widthNote.className = "summaryObjectHint summaryWidthNote";
		this.#element.append(title, lines, blocksTitle, blocks, this.#svgBox, this.#message, ...this.#objects.elements, this.#widthNote, this.#colours.element);

		let important = this.#createButton("Important", () => {
			if(important.closest(".trumbowyg-disable")) return; //the HTML view
			if(!this.#markSelectionImportant()) this.#add("<div style='color: red;'><b>Important</b></div>");
		});
		important.className = "trumbowyg-important-button";
		important.title = "Important: makes the highlighted text bold red, or adds \"Important\" if nothing is highlighted";
		let buttons = [important, this.#colours.createButton("text"), this.#colours.createButton("highlight")];
		if(this.#modal.querySelector(".trumbowyg-button-group")) { //the newer editor has them in groups, and a group has its own line before it
			let group = document.createElement("div");
			group.className = "trumbowyg-button-group summaryImportantItem";
			group.append(...buttons);
			this.#importantItems = [group];
		} else this.#importantItems = [null, ...buttons].map(button => {
			let item = document.createElement("li");
			item.className = "summaryImportantItem" + (button ? "" : " trumbowyg-separator");
			if(button) item.append(button);
			return item;
		});
	}

	#createButton(text, onClick) {
		let button = document.createElement("button");
		button.type = "button";
		button.textContent = text;
		button.addEventListener("mousedown", event => event.preventDefault()); //keeps the cursor in the editor
		button.addEventListener("click", onClick);
		return button;
	}

	/** Makes highlighted text bold red, the same as the Important line. @returns {boolean} false if nothing in the editor is highlighted */
	#markSelectionImportant() {
		let editor = this.#editor;
		let selection = document.getSelection();
		if(!editor || selection.isCollapsed || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return false;
		//the browser's own editing commands, as the other toolbar buttons use, so Ctrl+Z undoes it
		document.execCommand("styleWithCSS", false, false); //<b>, like the B button
		if(!document.queryCommandState("bold")) document.execCommand("bold");
		document.execCommand("styleWithCSS", false, true); //a style, not <font>
		document.execCommand("foreColor", false, "red");
		document.execCommand("styleWithCSS", false, false);
		jQuery(editor).trigger("keyup");
		return true;
	}

	/** Puts a line of its own in at the cursor, or at the end if the editor hasn't been clicked in. Nothing else in the text changes. */
	#add(line, {isBox = false} = {}) {
		let editor = this.#editor;
		if(!editor) return;
		let range = this.#caret && editor.contains(this.#caret.startContainer) ? this.#caret : null;
		if(!range) {
			range = document.createRange();
			range.selectNodeContents(editor);
			range.collapse(false);
		}
		range.deleteContents();
		const MARKER = "\u0001";
		range.insertNode(document.createTextNode(MARKER));

		let [before, after] = editor.innerHTML.split(MARKER);
		let isBlock = line.startsWith("<div"); //takes a line of its own without breaks
		let isAtLineStart = before === "" || /(?:<br>|<\/?(?:div|p|ul|ol|li)\b[^>]*>)$/.test(before);
		let isAtLineEnd = after === "" || /^(?:<br>|<\/?(?:div|p|ul|ol|li)\b)/.test(after);
		if(!isAtLineStart && !isBlock) line = "<br>" + line;
		if(isBlock) after = after.replace(/^<br>/, "");
		else if(after === "" || after === "<br>") line += "<br>"; //ready to type the next line
		else if(!isAtLineEnd) after = "<br>" + after;

		if(isBox && after === "") after = "<br>"; //somewhere to type below the box, not in it
		editor.innerHTML = before + line + MARKER + after;
		this.#putCaretAtMarker(editor, MARKER);
		this.#tellCorebridge();
	}

	/** Corebridge takes the text from the editor after a key has been let go */
	#tellCorebridge() {
		let editor = this.#editor;
		if(!editor) return;
		jQuery(editor).trigger("keyup");
		editor.dispatchEvent(new KeyboardEvent("keyup", {bubbles: true}));
		this.#fitToQuote();
	}

	#tell(text) {
		this.#message.textContent = text;
		this.#message.hidden = false;
		clearTimeout(this.#messageTimer);
		this.#messageTimer = setTimeout(() => {this.#message.hidden = true;}, 8000);
	}

	// ---------- pictures, SVGs and tables ----------

	/** In the text at the cursor, and picked, so that its settings show */
	#addObject(html) {
		let editor = this.#editor;
		if(!editor) return;
		if(!editor.offsetParent) {
			this.#tell("Go back from the code view first (the <> button).");
			return;
		}
		let isTable = html.includes('data-ts-object="table"'), start = this.#caret && editor.contains(this.#caret.startContainer) ? this.#caret.startContainer : null;
		let around = (start?.nodeType === Node.ELEMENT_NODE ? start : start?.parentElement)?.closest("[data-ts-object]");
		if(around && (isTable || around.dataset.tsObject !== "table")) { //after it, not in it. Only a table can have something in its cells
			this.#caret.setStartAfter(around);
			this.#caret.collapse(true);
		}
		this.#add(html.replace("<div ", "<div data-ts-new "), {isBox: true});
		let added = editor.querySelector("[data-ts-new]");
		added?.removeAttribute("data-ts-new");
		this.#tellCorebridge();
		this.#objects.select(added);
		added?.scrollIntoView({block: "nearest"});
	}

	/** @param {() => Promise<string>} make */
	async #addMade(make) {
		try {
			this.#addObject(await make());
			this.#openSvgBox(false);
			return true;
		} catch(error) {
			console.warn("[TamperScript] Product summary:", error);
			this.#tell(error.message + ".");
			return false;
		}
	}

	#chooseFile(accept) {
		let input = document.createElement("input");
		input.type = "file";
		input.accept = accept;
		input.addEventListener("change", () => input.files[0] && this.#addMade(() => SummaryObjects.makePicture(input.files[0])));
		input.click();
	}

	#createSvgBox() {
		let box = document.createElement("div"), text = document.createElement("textarea"), row = document.createElement("div");
		box.className = "summarySvgBox";
		box.hidden = true;
		text.placeholder = "Paste here (Ctrl+V): SVG code, or artwork copied in Illustrator";
		text.spellcheck = false;
		text.setAttribute("aria-label", "SVG code");
		for(let type of ["keydown", "keypress", "keyup"]) text.addEventListener(type, event => event.stopPropagation()); //Enter is Corebridge's shortcut for the next step
		row.className = "summaryQuickLines";
		row.append(
			this.#createButton("Add", async () => {
				if(!text.value.trim()) text.focus();
				else if(await this.#addMade(() => SummaryObjects.makeSvg(text.value))) text.value = "";
			}),
			this.#createButton("Choose a file", () => this.#chooseFile(".svg,image/svg+xml")),
			this.#createButton("Cancel", () => this.#openSvgBox(false))
		);
		box.append(text, row);
		return box;
	}

	#openSvgBox(isOpen) {
		this.#svgBox.hidden = !isOpen;
		if(isOpen) this.#svgBox.querySelector("textarea").focus();
		else this.#svgBox.querySelector("textarea").value = "";
	}

	/** SVG code, artwork from Illustrator, or a picture. Anything else is pasted by the editor itself */
	async #onPaste(event) {
		let isInBox = this.#svgBox?.contains(event.target), data = event.clipboardData;
		if(!data || !(isInBox || this.#editor?.contains(event.target))) return;
		let text = data.getData("text/plain"), take = () => {
			event.preventDefault();
			event.stopImmediatePropagation();
		};
		if(SummaryObjects.isSvg(text)) {
			take();
			await this.#addMade(() => SummaryObjects.makeSvg(text));
			return;
		}
		let pictures = [...data.files].filter(file => file.type.startsWith("image/")); //before the first wait: it's emptied after that
		if([...data.types].includes("image/svg+xml") && !text.trim()) { //Illustrator: Chrome names it here, but only hands it over this way
			take();
			let code = "";
			try {
				for(let item of await (typeof unsafeWindow === "undefined" ? window : unsafeWindow).navigator.clipboard.read()) if(item.types.includes("image/svg+xml")) code = await (await item.getType("image/svg+xml")).text();
			} catch(error) {
				console.warn("[TamperScript] Product summary, clipboard:", error);
				if(!pictures.length) this.#tell("Couldn't read the clipboard. Allow clipboard access for this site (the icon at the left of the address bar), then paste again.");
			}
			if(code) await this.#addMade(() => SummaryObjects.makeSvg(code));
			else if(pictures.length) await this.#addMade(() => SummaryObjects.makePicture(pictures[0]));
			return;
		}
		//Word and Excel copy their text as a picture too: then the text is what's wanted
		if(!pictures.length || text.trim()) return;
		take();
		for(let picture of pictures) await this.#addMade(() => SummaryObjects.makePicture(picture));
	}

	async #onDrop(event) {
		if(!event.dataTransfer?.types.includes("Files") || !document.getElementById("simplemodal-container")?.contains(event.target) || !this.#modal?.contains(event.target)) return;
		event.preventDefault(); //anywhere in the window, or the browser would open the file in place of the quote
		event.stopImmediatePropagation();
		if(event.type !== "drop") return;
		let files = [...event.dataTransfer.files], place = this.#editor?.contains(event.target) ? document.caretRangeFromPoint(event.clientX, event.clientY) : null;
		for(let file of files) await this.#addMade(async () => {
			let html = await SummaryObjects.makePicture(file);
			if(place && file === files[0]) { //only now: the cursor may have moved while it was made
				if(place.startContainer.nodeType === Node.TEXT_NODE) place.setStart(place.startContainer, place.startContainer.length); //after the words, not between them
				place.collapse(true);
				this.#caret = place;
			}
			return html;
		});
	}

	#putCaretAtMarker(editor, marker) {
		let walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
		while(walker.nextNode()) {
			let node = walker.currentNode;
			let position = node.data.indexOf(marker);
			if(position < 0) continue;
			node.deleteData(position, marker.length);
			let range = document.createRange();
			range.setStart(node, position);
			range.collapse(true);
			editor.focus();
			let selection = document.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			this.#caret = range.cloneRange();
			return;
		}
	}
}
