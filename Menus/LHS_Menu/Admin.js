var global_orderMinimum_Price_Install = 95;
var global_orderMinimum_Profit = 60;
var global_orderMinimum_Profit_InstallJob = 100;
var global_orderMinimum_Price = 300; //+GST (user rule, v10.885)
var global_orderContainsAnInstall = false;
var global_containsOtherInformation = false;
/** The Admin window's password, as a salted PBKDF2-SHA256 hash because this repo is public. Set a new one with `node SetAdminPassword.js`, never by hand */
const ADMIN_PASSWORD = {salt: "845c94b4e8833d9fa37ac2ea2c9155d7", iterations: 600000, hash: "d5d5196c093cd4cc0b271164b74c843f276fa15cd32e98a48ce5ea3f13707720"};

/** The order minimums behind the console's errors. Locked until the password is typed in, each time it's opened. Changes last until the page is reloaded */
class AdminPanel extends LHSMenuWindow {

    static #UNLOCKED = -10000000;
    /** The hash is slow on purpose, so it's only worked out once the typing has stopped for this long */
    static #TYPING_PAUSE_MS = 350;

    #page = null;
    #checkNo = 0;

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
        this.#page = this.fillDarkPage(`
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

    /** Locks straight away, then unlocks if what's typed in turns out to be the password */
    async #updateLock() {
        const checkNo = ++this.#checkNo;
        const page = this.#page;
        const password = page.querySelector("#ts-admin-password").value;
        this.#setLocked(true);
        if(!password) return;

        await new Promise(resolve => setTimeout(resolve, AdminPanel.#TYPING_PAUSE_MS));
        if(checkNo !== this.#checkNo) return;
        const isRight = await AdminPanel.#isPassword(password);
        //something else may have been typed, or the window opened again, while it was being worked out
        if(isRight && checkNo === this.#checkNo && page === this.#page) this.#setLocked(false);
    }

    #setLocked(isLocked) {
        this.#minimumFields.forEach(field => {field.disabled = isLocked;});
        this.#page.querySelector(".ld-smallbtn").disabled = isLocked;
    }

    static async #isPassword(password) {
        const salt = Uint8Array.from(ADMIN_PASSWORD.salt.match(/../g), pair => parseInt(pair, 16));
        const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt, iterations: ADMIN_PASSWORD.iterations}, key, 256);
        return [...new Uint8Array(bits)].map(byte => byte.toString(16).padStart(2, "0")).join("") === ADMIN_PASSWORD.hash;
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
