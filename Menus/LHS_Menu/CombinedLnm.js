/**
 * Adds up a list of sizes, then puts the total on a part: drag the button at the bottom onto it. Base of the Length and Area menus.
 * A subclass says what a row holds (columns), and turns the rows into the result (calculate).
 */
class SizeListMenu extends LHSMenuWindow {

    /** the button is being dragged, so a drop on a part is meant for this menu */
    #isDragging = false;
    #isPopulating = false;
    #page = null;

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook();
        this.catchEnter(() => this.#addRow());
    }

    /** @returns {{key: string, label: string, value?: string}[]} */
    get columns() {return [];}

    get pageTitle() {return "";}

    /**
     * @param {object[]} rows the filled in ones, {[column key]: number}
     * @returns {{headline: string, detail: string, partText: string}} partText goes in the part's notes
     */
    calculate(rows) {return {headline: "", detail: "", partText: ""};}

    /** Fills in the open part's size */
    async setPartSize(productNo, partNo, result) { }

    show() {
        super.show();
        const labels = this.columns.map(column => `<span>${column.label}</span>`).join("");
        this.#page = this.fillDarkPage(this.pageTitle, `
            <div class="ld-section ld-total"><span>Total</span><strong data-out="headline"></strong><em data-out="detail"></em></div>
            <div class="ld-section ld-sizes" style="--ld-columns:${this.columns.length}">
                <div class="ld-sizerow ld-sizelabels">${labels}</div>
                <div class="ld-sizerows"></div>
                <button type="button" class="ld-smallbtn ld-add">${MenuCard.iconHtml("plus")}Add size</button>
            </div>`);
        this.#page.querySelector(".ld-sizerows").addEventListener("input", () => this.#update());
        this.#page.querySelector(".ld-add").addEventListener("click", () => this.#addRow());
        this.#addRow();

        this.footer.innerHTML = `<button type="button" class="ld-action ld-drag" draggable="true">${MenuCard.iconHtml("grip")}Drag onto part to populate</button>`;
        const dragButton = this.footer.querySelector(".ld-drag");
        dragButton.addEventListener("click", () => {
            if(this.#hasSizes()) Toast.notify("Drag this button onto a part to put the total on it.", 4000, {position: "top-right"});
        });
        dragButton.addEventListener("dragstart", event => {
            this.#isDragging = !this.#isPopulating && this.#hasSizes();
            if(!this.#isDragging) event.preventDefault();
        });
        dragButton.addEventListener("dragend", () => {this.#isDragging = false;});
        document.addEventListener("dropEvent", this.#onDrop);
    }

    hide() {
        document.removeEventListener("dropEvent", this.#onDrop);
        super.hide();
    }

    #onDrop = event => {
        if(!this.#isDragging) return;
        this.#isDragging = false;
        this.#populate(parseFloat(event.detail.productNo), event.detail.partNo);
    };

    async #populate(productNo, partNo) {
        const result = this.calculate(this.#getRows());
        this.#isPopulating = true;
        this.footer.classList.add("ld-busy");
        try {
            await openPart(productNo, partNo);
            await this.setPartSize(productNo, partNo, result);
            await setPartText(productNo, partNo, result.partText);
            await savePart(productNo, partNo);
            Toast.notify("Done.", 3000, {position: "top-right"});
        } finally {
            this.#isPopulating = false;
            this.footer.classList.remove("ld-busy");
        }
    }

    #addRow() {
        const row = document.createElement("div");
        row.className = "ld-sizerow";
        row.innerHTML = this.columns.map(column => `<span class="ld-num ld-plain"><input type="number" min="0" step="any" autocomplete="off" placeholder="—" data-key="${column.key}" value="${column.value ?? ""}" aria-label="${column.label}"></span>`).join("")
            + `<button type="button" class="mc-iconbtn" aria-label="Remove this size" title="Remove">${MenuCard.iconHtml("cross")}</button>`;
        row.querySelector("button").addEventListener("click", () => {
            row.remove();
            if(!this.#page.querySelector(".ld-sizerows").childElementCount) this.#addRow();
            this.#update();
        });
        this.#page.querySelector(".ld-sizerows").appendChild(row);
        this.#update();
        row.scrollIntoView({block: "nearest"});
        row.querySelector("input").focus();
    }

    /** only the rows with every box filled in */
    #getRows() {
        return [...this.#page.querySelectorAll(".ld-sizerows > .ld-sizerow")]
            .map(row => Object.fromEntries([...row.querySelectorAll("input")].map(input => [input.dataset.key, parseFloat(input.value)])))
            .filter(row => Object.values(row).every(value => value > 0));
    }

    #hasSizes() {
        if(this.#getRows().length) return true;
        Toast.notify("Type in a size first.", 3000, {position: "top-right"});
        return false;
    }

    #update() {
        const {headline, detail} = this.calculate(this.#getRows());
        setTextIfChanged(this.#page.querySelector('[data-out="headline"]'), headline);
        setTextIfChanged(this.#page.querySelector('[data-out="detail"]'), detail);
    }
}

class LnmMenu extends SizeListMenu {

    get columns() {return [{key: "length", label: "Length (mm)"}, {key: "qty", label: "Qty", value: "1"}];}

    get pageTitle() {return "Linear metres";}

    calculate(rows) {
        const lengthMm = roundNumber(rows.reduce((total, row) => total + row.length * row.qty, 0), 2);
        return {
            lengthMm,
            headline: lengthMm + " mm",
            detail: roundNumber(lengthMm / 1000, 2) + " lm",
            partText: rows.map(row => "x " + row.qty + " @ " + row.length + "mm\n").join("") + "\nTOTAL: " + lengthMm + " ln mm"
        };
    }

    async setPartSize(productNo, partNo, {lengthMm}) {
        await setPartWidth(productNo, partNo, lengthMm);
    }
}
