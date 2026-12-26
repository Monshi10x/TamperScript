/**
 * Left column: switches that put every product, or every part, in the same state. They only say what was last chosen here: opening or folding a single one
 * doesn't change them (user rule).
 */

function createTogglePartsContainer() {
    sidePanel = document.getElementById('divLeftColumn');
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
    createSwitchRow({onText: "Showing Products", offText: "Products Hidden", isOn: true, tip: "Open every product, or fold them all to their names", onChange: toggleAllProducts});
    createSwitchRow({onText: "Showing Part Details", offText: "Part Details Hidden", isOn: false, tip: "Open or close the details of every part", onChange: isOn => isOn ? togglePartsOpen() : togglePartsClosed()});
    createSwitchRow({onText: "Showing Parts", offText: "Parts Hidden", isOn: true, tip: "Show or hide every product's parts. The totals stay", onChange: toggleAllPartsVisible});

    newPanel.appendChild(newPanelHeader2);
    newPanel.appendChild(newPanelContent2);
    sidePanel.appendChild(newPanel);
}

function createSwitchRow({onText, offText, isOn, tip, onChange}) {
    let row = document.createElement("label");
    row.className = "switchRow";
    row.title = tip;
    let label = document.createElement("span");
    label.textContent = isOn ? onText : offText;
    let input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.autocomplete = "off";
    input.checked = isOn;
    //after the switch has been drawn in its new place: opening every part takes a couple of seconds
    input.addEventListener("change", () => {
        let isOnNow = input.checked;
        label.textContent = isOnNow ? onText : offText;
        setTimeout(() => onChange(isOnNow), 30);
    });
    row.append(label, input);
    newPanelContent2.appendChild(row);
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
