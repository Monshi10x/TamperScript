/** The quote's Product Summary window. The class is in QuickEdit/extension/summaryEditor.js, because the extension uses it too, on the estimate and invoice page */
let productSummaryQuickAdd = null;

function createSummaryHelper() {
	productSummaryQuickAdd = new ProductSummaryQuickAdd();
}

function summaryHelperTick() {
	productSummaryQuickAdd?.tick();
}
