/**
 * Left column: buttons that put every product, or every part, in the same state. Each says what pressing it does next, going by what was last chosen here:
 * opening or folding a single one doesn't change them (user rule).
 */

function createTogglePartsContainer() {
    var newPanel = document.createElement('div');
    newPanel.className = "ord-box";
    newPanel.style = "margin-top: 10px;border: 1px solid #999;float: left;width: 219px;overflow: hidden;background: #fff;";

    newPanelHeader2 = document.createElement('span');
    newPanelHeader2.className = "ord-box ord-title";
    newPanelHeader2.style = "background-color:" + COLOUR.Blue + ";";
    newPanelHeader2.innerHTML = "Products & Parts";

    newPanelContent2 = document.createElement('div');
    newPanelContent2.className = "ord-box ord-body";
    newPanelContent2.style = "font-family: 'Roboto', sans-serif, Arial;font-style: normal;font-weight: 400;font-size: 13px;color: #444;float: left; width: 100%; padding: 5px; box-sizing: border-box; border-bottom: 1px solid rgb(204, 204, 204); display: block;";

    //isOn is how Corebridge opens a quote
    let buttons = document.createElement("div");
    buttons.className = "partsButtons";
    buttons.append(
        createStateButton({turnOnText: "Open Products", turnOffText: "Close Products", isOn: true, tip: "Every product: open, or folded to its name", onChange: toggleAllProducts}),
        createStateButton({turnOnText: "Show Parts", turnOffText: "Hide Parts", isOn: true, tip: "Every product's list of parts. The totals stay", onChange: toggleAllPartsVisible}),
        createStateButton({turnOnText: "Open Parts", turnOffText: "Close Parts", isOn: false, tip: "Every part's details", onChange: isOn => isOn ? togglePartsOpen() : togglePartsClosed()})
    );
    newPanelContent2.appendChild(buttons);

    newPanel.appendChild(newPanelHeader2);
    newPanel.appendChild(newPanelContent2);
    leftColumn.addCard(newPanel, {title: "Products & Parts"});
}

/** A button that says what pressing it does, so its text swaps each time */
function createStateButton({turnOnText, turnOffText, isOn, tip, onChange}) {
    let button = document.createElement("button");
    button.type = "button";
    button.title = tip;
    button.textContent = isOn ? turnOffText : turnOnText;
    button.addEventListener("click", () => {
        isOn = !isOn;
        button.textContent = isOn ? turnOffText : turnOnText;
        setTimeout(() => onChange(isOn), 30); //once the new text has been drawn: opening every part takes a couple of seconds
    });
    return button;
}

/** The same as pressing the arrow on each product's strip (createProductCollapseBtn in ProductComponents.js). */
function toggleAllProducts(isOpen) {
    document.querySelectorAll(".ord-prod-model-item .productCollapseBtn").forEach(button => {
        if(button.closest(".ord-prod-model-item").hasAttribute("data-product-collapsed") === isOpen) button.click();
    });
}
/** The same as pressing the arrow beside each product's Open and Close. */
function toggleAllPartsVisible(isVisible) {
    document.querySelectorAll(".ord-prod-model-item .showProductParts").forEach(button => {
        if(button.closest(".ord-prod-model-item").hasAttribute("data-parts-hidden") === isVisible) button.click();
    });
}
function togglePartsOpen() {
    $('.partExpander').not('.partExpander.collapse').click();
    $('.partExpander.collapse').show();
}
function togglePartsClosed() {
    $('.partExpander.collapse').click();
    $('.partExpander').not('.partExpander').show();
}
