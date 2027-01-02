/** The quote's Product Summary window. The class is in QuickEdit/extension/summaryEditor.js, because the extension uses it too, on the estimate and invoice page */
let productSummaryQuickAdd = null;

function createSummaryHelper() {
	productSummaryQuickAdd = new ProductSummaryQuickAdd();
	markSummaryPreviews();
}

function summaryHelperTick() {
	productSummaryQuickAdd?.tick();
}

/**
 * Pointing at a product's summary button shows its description in the box Corebridge uses for every help tip. This says which of the two it is, so that
 * a description can be on white ("data-summary-preview" in Styles_Sales.css). It only changes at the next thing with a tip, because the box stays for a moment.
 */
function markSummaryPreviews() {
	document.addEventListener("mouseover", event => {
		let helpElement = event.target.closest?.(".help");
		if(!helpElement) return;
		let isSummary = helpElement.classList.contains("summary-filled");
		document.documentElement.toggleAttribute("data-summary-preview", isSummary);
		if(isSummary) SummaryFont.load();
	}, {capture: true, passive: true});
}
