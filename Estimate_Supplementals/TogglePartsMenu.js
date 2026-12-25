/** Left column: open or close every product, or every part, at once. */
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

    createToggleAllRow("All products", () => toggleAllProducts(true), () => toggleAllProducts(false));
    createToggleAllRow("All parts", togglePartsOpen, togglePartsClosed);

    newPanel.appendChild(newPanelHeader2);
    newPanel.appendChild(newPanelContent2);

    let togglePartsVisible = createCheckbox_Infield("Toggle Parts Visible", true, "", () => {
        let elements = document.querySelectorAll(".showProductParts");

        for(let i = 0; i < elements.length; i++) {

            IFELSEF(togglePartsVisible[1].checked && elements[i].innerHTML == "▼", () => {$(elements[i]).click();}, () => { });
            IFELSEF(!togglePartsVisible[1].checked && elements[i].innerHTML == "▲", () => {$(elements[i]).click();}, () => { });
        }

    }, newPanelContent2);

    sidePanel.appendChild(newPanel);
}

function createToggleAllRow(text, onOpen, onClose) {
    let row = document.createElement("div");
    row.className = "toggleAllRow";
    let label = document.createElement("span");
    label.innerText = text;
    row.appendChild(label);
    createButton("Open", "width: 60px; height: 20px;font-size:12px;margin:2px;", onOpen, row);
    createButton("Close", "width: 60px; height: 20px;font-size:12px;margin:2px;", onClose, row);
    newPanelContent2.appendChild(row);
}

/** The same as pressing the arrow on each product's strip (createProductCollapseBtn in ProductComponents.js). */
function toggleAllProducts(isOpen) {
    document.querySelectorAll(".ord-prod-model-item .productCollapseBtn").forEach(button => {
        if(button.closest(".ord-prod-model-item").hasAttribute("data-product-collapsed") === isOpen) button.click();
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
