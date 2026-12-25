/** Left column: switches for every product and every part at once. */
let productsAndPartsSwitches = null;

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

    productsAndPartsSwitches = {
        products: createSwitchRow("All products", "On: every product open. Off: every product folded to its name", toggleAllProducts),
        parts: createSwitchRow("All parts", "On: every part's details open. Off: closed", isOn => isOn ? togglePartsOpen() : togglePartsClosed()),
        partsVisible: createSwitchRow("Parts visible", "Off hides every product's parts, and leaves the totals", toggleAllPartsVisible)
    };

    newPanel.appendChild(newPanelHeader2);
    newPanel.appendChild(newPanelContent2);
    sidePanel.appendChild(newPanel);
}

function createSwitchRow(text, tip, onChange) {
    let row = document.createElement("label");
    row.className = "switchRow";
    row.title = tip;
    let label = document.createElement("span");
    label.innerText = text;
    let input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.autocomplete = "off";
    //after the switch has been drawn in its new place: opening every part takes a couple of seconds
    input.addEventListener("change", () => {
        let isOn = input.checked;
        setTimeout(() => onChange(isOn), 30);
    });
    row.append(label, input);
    newPanelContent2.appendChild(row);
    return input;
}

/** The switches follow the quote: one is on only when all of them are, so opening or folding a single product shows here too. */
function productsAndPartsSwitchesTick() {
    let products = [...document.querySelectorAll("#orderProductBody > .ord-prod-model-item")];
    let isOpenable = expander => expander.parentElement.style.display !== "none"; //not on Code parts (hideSerializationPartChrome)
    let expanders = [...document.getElementsByClassName("partExpander")].filter(isOpenable);
    let states = {
        products: products.length > 0 && !products.some(product => product.hasAttribute("data-product-collapsed")),
        parts: expanders.length > 0 && expanders.every(expander => expander.classList.contains("collapse")),
        partsVisible: products.length > 0 && !products.some(product => product.hasAttribute("data-parts-hidden"))
    };
    for(let name in states) {
        if(productsAndPartsSwitches[name].checked !== states[name]) productsAndPartsSwitches[name].checked = states[name];
    }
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
