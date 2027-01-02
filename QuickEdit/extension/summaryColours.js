/**
 * Text colour and Highlight in the product summary editor's toolbar, beside Important (user's request). Used by ProductSummaryQuickAdd (summaryEditor.js), on the quote and on the
 * estimate and invoice page, so it only uses what both have.
 *
 * A button opens a small palette. The colour goes on with the browser's own editing commands, as inline styles, so the quote PDF shows it and Ctrl+Z undoes it.
 */
class SummaryColours {
	static #KINDS = {
		text: {
			title: "Text colour", tip: "Text colour: for the highlighted words, or for what's typed next", command: "foreColor", property: "color", none: "Automatic", last: "#ce1026",
			colours: {Black: "#19191b", Grey: "#77777d", Red: "#ce1026", Orange: "#d96b00", Green: "#1e8a3c", Blue: "#1a5fb4", Purple: "#7a3fa0"}
		},
		highlight: {
			title: "Highlight", tip: "Highlight: a colour behind the highlighted words, or behind what's typed next", command: "hiliteColor", property: "background-color", none: "No highlight", last: "#fff176",
			colours: {Yellow: "#fff176", Orange: "#ffd9a8", Pink: "#ffcfdc", Green: "#c8f0c6", Blue: "#c9e2ff", Purple: "#e3d3fa", Grey: "#dedee3"}
		}
	};
	/** Put on and taken straight off again: that's how a colour is cleared from just the highlighted words, when they're part of a longer coloured piece */
	static #CLEARED = "rgb(1, 2, 3)";

	#getEditor;
	#getCaret;
	#onChange;
	#palette;
	#kind = null;
	#range = null;
	#last = {};
	#buttons = {};

	/** @param {{getEditor: () => HTMLElement, getCaret: () => Range, onChange: () => void}} options getCaret: where the cursor last was in the text */
	constructor({getEditor, getCaret, onChange}) {
		this.#getEditor = getEditor;
		this.#getCaret = getCaret;
		this.#onChange = onChange;
		this.#palette = document.createElement("div");
		this.#palette.className = "summaryPalette";
		this.#palette.hidden = true;
		for(let type of ["keydown", "keypress", "keyup"]) this.#palette.addEventListener(type, event => event.stopPropagation()); //Enter is Corebridge's shortcut for the next step
		document.addEventListener("mousedown", event => {
			if(!this.#palette.hidden && !this.#palette.contains(event.target) && !event.target.closest?.(".trumbowyg-textcolour-button, .trumbowyg-highlight-button")) this.close();
		}, true);
		document.addEventListener("keydown", event => {
			if(event.key !== "Escape" || this.#palette.hidden) return;
			event.stopImmediatePropagation(); //closes the palette, not the window
			event.preventDefault();
			this.close();
		}, true);
		for(let type of ["scroll", "resize"]) window.addEventListener(type, () => this.close(), {capture: true, passive: true});
	}

	/** It belongs in our own panel, over the text and not in it */
	get element() {return this.#palette;}

	/** @returns {HTMLButtonElement} one for the toolbar. @param {"text"|"highlight"} kind */
	createButton(kind) {
		let button = document.createElement("button"), {title, tip, last} = SummaryColours.#KINDS[kind];
		button.type = "button";
		button.className = kind === "text" ? "trumbowyg-textcolour-button" : "trumbowyg-highlight-button";
		button.textContent = title;
		button.title = tip;
		button.setAttribute("aria-haspopup", "true");
		button.style.setProperty("--last", this.#last[kind] = last);
		button.addEventListener("mousedown", event => event.preventDefault()); //keeps the words highlighted
		button.addEventListener("click", () => {
			if(button.closest(".trumbowyg-disable")) return; //the code view
			if(!this.#palette.hidden && this.#kind === kind) this.close();
			else this.#open(kind, button);
		});
		this.#buttons[kind] = button;
		return button;
	}

	close() {
		if(!this.#palette.hidden) this.#palette.hidden = true;
	}

	#open(kind, button) {
		let {title, none, colours} = SummaryColours.#KINDS[kind], editor = this.#getEditor(), selection = document.getSelection();
		this.#kind = kind;
		this.#range = selection.rangeCount > 0 && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode) ? selection.getRangeAt(0).cloneRange() : this.#getCaret()?.cloneRange() ?? null;

		let heading = document.createElement("div"), swatches = document.createElement("div"), row = document.createElement("div"), custom = document.createElement("label"), picker = document.createElement("input");
		heading.className = "summaryQuickTitle";
		heading.textContent = title;
		swatches.className = "summarySwatches";
		for(let [name, colour] of Object.entries(colours)) {
			let swatch = this.#paletteButton("", () => this.#apply(colour));
			swatch.className = "summarySwatch";
			swatch.title = name;
			swatch.setAttribute("aria-label", name);
			swatch.style.setProperty("--swatch", colour);
			swatches.append(swatch);
		}
		row.className = "summaryPaletteRow";
		custom.className = "summaryCustomColour";
		picker.type = "color";
		picker.value = this.#last[kind];
		picker.addEventListener("change", () => this.#apply(picker.value));
		custom.append(picker, "Other\u2026");
		row.append(this.#paletteButton(none, () => this.#clear()), custom);
		this.#palette.replaceChildren(heading, swatches, row);

		let place = button.getBoundingClientRect();
		this.#palette.hidden = false;
		this.#palette.style.left = Math.min(place.left, window.innerWidth - this.#palette.offsetWidth - 10) + "px";
		this.#palette.style.top = place.bottom + 6 + "px";
	}

	#paletteButton(text, onClick) {
		let button = document.createElement("button");
		button.type = "button";
		button.textContent = text;
		button.addEventListener("mousedown", event => event.preventDefault());
		button.addEventListener("click", onClick);
		return button;
	}

	/** Back to the words that were highlighted: the colour picker takes the cursor out of the text. @returns {boolean} false if there's no text to go back to */
	#goBack() {
		let editor = this.#getEditor(), selection = document.getSelection();
		if(!editor?.offsetParent) return false;
		editor.focus({preventScroll: true});
		if(!this.#range || !editor.contains(this.#range.commonAncestorContainer)) {
			this.#range = document.createRange();
			this.#range.selectNodeContents(editor);
			this.#range.collapse(false);
		}
		selection.removeAllRanges();
		selection.addRange(this.#range);
		return true;
	}

	#run(colour) {
		document.execCommand("styleWithCSS", false, true); //a style, not <font>
		document.execCommand(SummaryColours.#KINDS[this.#kind].command, false, colour);
		let setBack = () => document.execCommand("styleWithCSS", false, false);
		if(document.getSelection().isCollapsed) this.#getEditor().addEventListener("input", setBack, {once: true}); //the colour only goes in with the next letter
		else setBack();
	}

	#apply(colour) {
		this.close();
		if(!this.#goBack()) return;
		this.#last[this.#kind] = colour;
		this.#buttons[this.#kind].style.setProperty("--last", colour);
		this.#run(colour);
		this.#onChange();
	}

	#clear() {
		this.close();
		if(!this.#goBack() || document.getSelection().isCollapsed) return;
		this.#run(SummaryColours.#CLEARED);
		let {property} = SummaryColours.#KINDS[this.#kind];
		for(let element of this.#getEditor().querySelectorAll("[style]")) {
			if(element.style.getPropertyValue(property) !== SummaryColours.#CLEARED) continue;
			element.style.removeProperty(property);
			if(element.getAttribute("style") !== "") continue;
			element.removeAttribute("style");
			if(element.tagName === "SPAN" && element.attributes.length === 0) element.replaceWith(...element.childNodes);
		}
		this.#onChange();
	}
}
