/** Prices changing materials for better ones over the same size, and puts the difference on the quote as a product */
class ProductCompareMenu extends LHSMenuWindow {

    #page = null;
    #lastRowId = 0;
    #isCreating = false;
    /** {id, names: [cheaper, more expensive], rates: [{cost, price}, {cost, price}] once they're in, pickers, element} */
    #rows = [];
    /** each material's {cost, price} per square metre, asked for once each time the menu is opened */
    #rates = new Map();

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook();
        this.catchEnter();
    }

    show() {
        super.show();
        this.#rows.forEach(row => row.pickers.forEach(picker => picker.Delete()));
        this.#rows = [];
        this.#rates.clear();
        this.#lastRowId = 0;

        const sizeHtml = (key, label) => `<div class="ld-field"><label class="ld-fieldlabel" for="ts-compare-${key}">${label}</label>
            <span class="ld-num"><input id="ts-compare-${key}" type="number" min="0" step="any" autocomplete="off" value="100"><span class="ld-numunit" style="right:12px">mm</span></span></div>`;
        this.#page = this.fillDarkPage("Compare materials", `
            <div class="ld-comparehead">
                <div class="ld-section ld-row">${sizeHtml("width", "Width")}${sizeHtml("height", "Height")}</div>
                <div class="ld-section ld-total"><span>Total difference</span><strong></strong></div>
            </div>
            <div class="ld-section">
                <div class="ld-comparisons"></div>
                <button type="button" class="ld-smallbtn ld-add">${MenuCard.iconHtml("plus")}Add row</button>
            </div>`);
        this.#page.querySelector(".ld-row").addEventListener("input", () => this.#update());
        this.#page.querySelector(".ld-add").addEventListener("click", () => this.#addRow());

        this.footer.innerHTML = `
            <button type="button" class="ld-action ld-primary" data-influence="yes" title="Adds the difference to the quote's price">Create Product, Price Influence</button>
            <button type="button" class="ld-action" data-influence="no" title="Only says what it would cost, without adding to the quote's price">Create Product, No Influence</button>`;
        this.footer.querySelectorAll("button").forEach(button => button.addEventListener("click", () => this.#createProduct(button.dataset.influence === "yes")));
        this.#update();
    }

    #addRow() {
        const materials = [...getPredefinedParts("Vinyl - "), ...getPredefinedParts("Laminate - ")].map(part => ({label: part.Name}));
        const row = {id: ++this.#lastRowId, names: ["", ""], rates: null, hasFailed: false, element: document.createElement("div")};
        row.element.className = "ld-comparison";
        row.pickers = ["Cheaper material", "More expensive"].map((label, i) => new TCardPicker({label, options: materials, isDark: true, onChange: name => {
            row.names[i] = name;
            this.#loadRates(row);
        }}));

        const arrow = document.createElement("i");
        arrow.textContent = "→";
        const difference = document.createElement("div");
        difference.className = "ld-difference";
        difference.innerHTML = "<span>Difference</span><strong></strong>";
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "mc-iconbtn";
        removeButton.title = "Remove";
        removeButton.setAttribute("aria-label", "Remove this row");
        removeButton.innerHTML = MenuCard.iconHtml("cross");
        removeButton.addEventListener("click", () => {
            row.pickers.forEach(picker => picker.Delete());
            row.element.remove();
            this.#rows = this.#rows.filter(other => other !== row);
            this.#update();
        });

        row.element.append(row.pickers[0].wrapper, arrow, row.pickers[1].wrapper, difference, removeButton);
        this.#page.querySelector(".ld-comparisons").appendChild(row.element);
        this.#rows.push(row);
        this.#update();
    }

    async #loadRates(row) {
        const names = [...row.names];
        row.rates = null;
        row.hasFailed = false;
        this.#update();
        if(!names.every(Boolean)) return;
        try {
            const rates = await Promise.all(names.map(name => this.#getRate(name)));
            if(names.some((name, i) => name !== row.names[i])) return; //another material was picked meanwhile
            row.rates = rates;
        } catch(error) {
            console.error(error);
            if(names.some((name, i) => name !== row.names[i])) return;
            names.forEach(name => this.#rates.delete(name));
            row.hasFailed = true;
            Toast.notify("Couldn't get those prices from Corebridge. Pick the material again to retry.", 5000, {position: "top-right"});
        }
        this.#update();
    }

    /** @returns {Promise<{cost: number, price: number}>} */
    #getRate(name) {
        if(!this.#rates.has(name)) {
            this.#rates.set(name, getPart_HighDetail(getPredefinedIdByName(predefinedParts_Name_Id, name, "Part")).then(part => ({cost: part.B9, price: part.A4})));
        }
        return this.#rates.get(name);
    }

    /** @returns {{size: string, rows: {id, names, rates, cost, price}[], cost: number, price: number}} the rows with both prices, and their differences over the size */
    #getComparison() {
        const [width, height] = ["width", "height"].map(key => this.#page.querySelector("#ts-compare-" + key).value);
        const sqm = (width / 1000) * (height / 1000);
        const rows = this.#rows.filter(row => row.rates).map(({id, names, rates: [cheaper, dearer]}) => ({
            id, names, rates: [cheaper, dearer],
            cost: dearer.cost * sqm - cheaper.cost * sqm,
            price: dearer.price * sqm - cheaper.price * sqm
        }));
        return {
            size: width + "mm x " + height + "mm [" + roundNumber(sqm, 2) + " sqm]",
            rows,
            cost: rows.reduce((total, row) => total + zeroIfNaN(row.cost), 0),
            price: rows.reduce((total, row) => total + zeroIfNaN(row.price), 0)
        };
    }

    #update() {
        const {rows, price} = this.#getComparison();
        setTextIfChanged(this.#page.querySelector(".ld-total > strong"), ProductCompareMenu.#money(price));
        for(const row of this.#rows) {
            const difference = rows.find(other => other.id === row.id);
            setTextIfChanged(row.element.querySelector(".ld-difference > strong"),
                difference ? ProductCompareMenu.#money(difference.price) : row.hasFailed ? "No price" : row.names.every(Boolean) ? "..." : "–");
        }
    }

    static #money(amount) {
        return (amount < 0 ? "-$" : "$") + Math.abs(amount).toFixed(2);
    }

    async #createProduct(influencesPrice) {
        if(this.#isCreating) return;
        const comparison = this.#getComparison();
        if(!comparison.rows.length || comparison.rows.length < this.#rows.length) {
            Toast.notify(this.#rows.length ? "Every row needs both materials and their prices first." : "Add a row and pick its materials first.", 4000, {position: "top-right"});
            return;
        }
        const total = {cost: roundNumber(comparison.cost, 2), price: roundNumber(comparison.price, 2)};
        const partText = comparison.size + "\n\n" + comparison.rows.map(({id, names, rates, cost, price}) =>
            "ROW: " + id + "\n - " + names[0] + "[Cost: $" + rates[0].cost + ", Price: $" + rates[0].price + "] ====> \n"
            + " - " + names[1] + "[Cost: $" + rates[1].cost + ", Price: $" + rates[1].price + "]\n "
            + "- Total Difference: $" + cost + "(cost), $" + price + "(price)\n\n").join("")
            + "TOTAL: $" + total.cost + " (cost), $" + total.price + " (price)";
        const summary = "Additional price to convert the following:<br><ul>" + comparison.rows.map(({names}) => "<li>" + names[0] + " ====> " + names[1] + "</li>").join("") + "</ul>"
            + (influencesPrice ? "" : "<br> <b>THIS OPTION WILL COST $" + total.price + "+gst</b>");

        this.#isCreating = true;
        this.footer.classList.add("ld-busy");
        try {
            await AddBlankProduct();
            const productNo = getNumProducts();
            await setProductName(productNo, "Additional Longevity Costs");
            await AddPart(influencesPrice ? "Custom Item Cost-Price (Total)" : "No Cost Part", productNo);
            await setPartDescription(productNo, 1, "Items");
            await openPart(productNo, 1);
            if(influencesPrice) {
                await setPartVendorCostEa(productNo, 1, total.cost);
                await setPartPrice(productNo, 1, total.price);
            }
            await setPartText(productNo, 1, partText);
            await savePart(productNo, 1);
            await setProductSummary(productNo, summary);
            Toast.notify("Done.", 3000, {position: "top-right"});
        } finally {
            this.#isCreating = false;
            this.footer.classList.remove("ld-busy");
        }
    }
}
