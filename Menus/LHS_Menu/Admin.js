var global_orderMinimum_Price_Install = 95;
var global_orderMinimum_Profit = 60;
var global_orderMinimum_Profit_InstallJob = 100;
var global_orderMinimum_Price = 95;
var global_orderContainsAnInstall = false;
var global_containsOtherInformation = false;
var global_password = "ChewyYoda93";

/** The order minimums behind the console's errors. Locked until the password is typed in, each time it's opened. Changes last until the page is reloaded */
class AdminPanel extends LHSMenuWindow {

    static #UNLOCKED = -10000000;

    #page = null;

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook({hasFooter: false});
        this.catchEnter();
    }

    show() {
        super.show();
        const fieldHtml = (key, label, value) => `<div class="ld-field"><label class="ld-fieldlabel" for="ts-admin-${key}">${label}</label><span class="ld-num ld-plain">
            <input id="ts-admin-${key}" type="number" step="any" data-minimum="${key}" value="${value}" autocomplete="off"><span class="ld-numunit">$</span></span></div>`;
        this.#page = this.fillDarkPage("Admin", `
            <div class="ld-section" data-title="Password" data-icon="lock">
                <span class="ld-num ld-textfield"><input id="ts-admin-password" type="password" autocomplete="one-time-code" aria-label="Password"></span>
            </div>
            <div class="ld-section ld-minimums" data-title="Order minimums" data-icon="sliders">
                <div class="ld-row">
                    ${fieldHtml("price", "Price", global_orderMinimum_Price)}
                    ${fieldHtml("profit", "Profit", global_orderMinimum_Profit)}
                    ${fieldHtml("installPrice", "Install price", global_orderMinimum_Price_Install)}
                    ${fieldHtml("installProfit", "Profit, jobs with install", global_orderMinimum_Profit_InstallJob)}
                </div>
                <button type="button" class="ld-smallbtn">Unlock all errors</button>
            </div>`);
        this.#page.querySelectorAll(".ld-section").forEach(card => MenuCard.addHeading(card, card.dataset.title, card.dataset.icon, {canCollapse: false}));
        this.#page.querySelector("#ts-admin-password").addEventListener("input", () => this.#updateLock());
        this.#page.querySelector(".ld-minimums").addEventListener("change", () => this.#applyMinimums());
        this.#page.querySelector(".ld-smallbtn").addEventListener("click", () => this.#unlockAllErrors());
        this.#updateLock();
    }

    get #minimumFields() {
        return [...this.#page.querySelectorAll("[data-minimum]")];
    }

    #updateLock() {
        const isLocked = this.#page.querySelector("#ts-admin-password").value !== global_password;
        this.#minimumFields.forEach(field => {field.disabled = isLocked;});
        this.#page.querySelector(".ld-smallbtn").disabled = isLocked;
    }

    #applyMinimums() {
        const values = Object.fromEntries(this.#minimumFields.map(field => [field.dataset.minimum, parseFloat(field.value)]));
        if(!isNaN(values.price)) global_orderMinimum_Price = values.price;
        if(!isNaN(values.profit)) global_orderMinimum_Profit = values.profit;
        if(!isNaN(values.installPrice)) global_orderMinimum_Price_Install = values.installPrice;
        if(!isNaN(values.installProfit)) global_orderMinimum_Profit_InstallJob = values.installProfit;
        updateErrors();
    }

    #unlockAllErrors() {
        this.#minimumFields.forEach(field => {field.value = AdminPanel.#UNLOCKED;});
        this.#applyMinimums();
    }
}
