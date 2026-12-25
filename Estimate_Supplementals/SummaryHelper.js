/** Quick lines for the customer's product summary, inside Corebridge's Product Summary window: under its editor, and Important (!) in the editor's toolbar. */
class ProductSummaryQuickAdd {
	static #LINES = ["Includes Install", "Install Not Included, or Separately", "Includes Artwork & Proofing", "Supply Only", "Includes Freight & Handling"];

	#element = null;
	#panels = document.getElementsByClassName("summaryQuickAdd"); //live
	#importantItems = null;
	#caret = null; //where the typing cursor last was in the editor

	constructor() {
		document.addEventListener("selectionchange", () => {
			let selection = document.getSelection();
			if(selection.rangeCount > 0 && this.#editor?.contains(selection.anchorNode)) this.#caret = selection.getRangeAt(0).cloneRange();
		});
		//Corebridge builds the toolbar as the window opens: add to it then, not up to a tick later
		document.addEventListener("click", event => {
			if(event.target.closest?.("[id^='productSummary_']")) this.#watchOpening(performance.now() + 2000);
		}, true);
	}

	#watchOpening(until) {
		this.tick();
		if(!this.#importantItems?.[0].isConnected && performance.now() < until) requestAnimationFrame(() => this.#watchOpening(until));
	}

	get #modal() {return document.getElementById("modalProductSummary");}
	get #editor() {return this.#modal?.querySelector(".trumbowyg-editor");}

	/** Called every tick. When its window closes, Corebridge swaps it for a copy, with a copy of this panel in it whose buttons do nothing: that has to go. */
	tick() {
		let editorBox = this.#modal?.querySelector("#txtProductSummary")?.closest("#modalProductSummary > div");
		if(!editorBox) return;
		if(!this.#element) this.#create();
		if(this.#panels.length !== 1 || editorBox.nextElementSibling !== this.#element) {
			[...this.#panels].forEach(panel => panel.remove());
			editorBox.after(this.#element);
		}
		this.#addToToolbar(editorBox);
	}

	#addToToolbar(editorBox) {
		let lastButton = editorBox.querySelector(".trumbowyg-button-pane .trumbowyg-orderedList-button")?.parentElement;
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
		this.#element.append(title, lines);

		let separator = document.createElement("li");
		separator.className = "trumbowyg-separator summaryImportantItem";
		let importantItem = document.createElement("li");
		importantItem.className = "summaryImportantItem";
		let important = this.#createButton("Important", () => {
			if(important.closest(".trumbowyg-disable")) return; //the HTML view
			if(!this.#markSelectionImportant()) this.#add("<div style='color: red;'><b>Important</b></div>");
		});
		important.className = "trumbowyg-important-button";
		important.title = "Important: makes the highlighted text bold red, or adds \"Important\" if nothing is highlighted";
		importantItem.append(important);
		this.#importantItems = [separator, importantItem];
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
		if(!editor || selection.isCollapsed || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode) || selection.toString().trim() === "") return false;
		//the browser's own editing commands, as the other toolbar buttons use, so Ctrl+Z undoes it
		document.execCommand("styleWithCSS", false, false); //<b>, like the B button
		if(!document.queryCommandState("bold")) document.execCommand("bold");
		document.execCommand("styleWithCSS", false, true); //a style, not <font>
		document.execCommand("foreColor", false, "red");
		document.execCommand("styleWithCSS", false, false);
		$(editor).trigger("keyup");
		return true;
	}

	/** Puts a line of its own in at the cursor, or at the end if the editor hasn't been clicked in. Nothing else in the text changes. */
	#add(line) {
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
		else if(after === "") line += "<br>"; //ready to type the next line
		else if(!isAtLineEnd) after = "<br>" + after;

		editor.innerHTML = before + line + MARKER + after;
		this.#putCaretAtMarker(editor, MARKER);

		$(editor).keyup();
		$(editor).trigger("keyup");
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

let productSummaryQuickAdd = null;

function createSummaryHelper() {
	productSummaryQuickAdd = new ProductSummaryQuickAdd();
}

function summaryHelperTick() {
	productSummaryQuickAdd?.tick();
}
