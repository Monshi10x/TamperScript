//The estimate and invoice page's Update Product window gets what the quote's Product Summary window has. Corebridge makes its editor again at each opening
{
	let editor = new ProductSummaryQuickAdd();
	setInterval(() => editor.tick(), 800);
}
