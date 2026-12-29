/** Works out the credit card surcharge on what the customer is paying now, and adds it to the quote as a product. The figures follow the quote while it's open */
class CreditSurchargeMenu extends LHSMenuWindow {
      /** Corebridge's quick product. Earlier surcharges are found by this name, so it can't be changed on the quote (lockProductName) */
      static PRODUCT_NAME = "Credit Card Surcharge - 2.5%";
      static #UPDATE_MS = 500;
      /** button -> how much of the order is being paid */
      static #TAKE = {half: "50%", full: "100%", balance: "Balance due", custom: "Custom amount"};

      surchargePercentage = 2.5;

      #page;
      #customAmount;
      #take = "half";
      #interval;
      #isCreating = false;

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
            this.useDarkLook();
            this.catchEnter();

            const rowHtml = (key, label) => `<div class="ld-previewrow"><span>${label}</span><strong data-out="${key}"></strong></div>`;
            this.#page = this.fillDarkPage("Card surcharge", `
                  <div class="ld-section ld-total"><span>Amount to take (inc GST)</span><strong data-out="toTake"></strong><em data-out="surchargeNote"></em></div>
                  <div class="ld-section" data-title="Order (inc GST)" data-icon="quantity">
                        ${rowHtml("balance", "Balance due")}
                        ${rowHtml("price", "Order price")}
                        ${rowHtml("priceBefore", "Price without earlier surcharges")}
                  </div>
                  <div class="ld-section" data-title="Paying now" data-icon="coins">
                        <div class="cs-take" role="group" aria-label="How much is being paid now">
                              ${Object.entries(CreditSurchargeMenu.#TAKE).map(([key, text]) => `<button type="button" class="ld-smallbtn" data-take="${key}">${text}</button>`).join("")}
                        </div>
                        <div class="ld-field" hidden><label class="ld-fieldlabel" for="ts-surcharge-custom">Custom amount</label>
                              <span class="ld-num ld-plain"><input id="ts-surcharge-custom" type="number" step="any" value="0" autocomplete="off"><span class="ld-numunit">$</span></span></div>
                        ${rowHtml("adjusted", "Paying now")}
                        ${rowHtml("surcharge", "Surcharge, " + this.surchargePercentage + "%")}
                  </div>
                  <div class="lb-reminder">${MenuCard.iconHtml("warning")}<span>The product this adds has its name locked: it's how earlier surcharges are found.</span></div>`);
            this.#page.querySelectorAll("[data-icon]").forEach(card => MenuCard.addHeading(card, card.dataset.title, card.dataset.icon, {canCollapse: false}));
            this.container.classList.add("ts-lightboxmenu");
            this.#customAmount = this.#page.querySelector("#ts-surcharge-custom");
            this.#customAmount.addEventListener("input", () => this.fieldChangeUpdate());
            this.#page.querySelector(".cs-take").addEventListener("click", event => {
                  const button = event.target.closest("[data-take]");
                  if(!button) return;
                  this.#take = button.dataset.take;
                  this.fieldChangeUpdate();
                  if(this.#take === "custom") this.#customAmount.select();
            });

            this.footer.innerHTML = '<button type="button" class="ld-action ld-primary">Create Product</button>';
            this.footer.querySelector("button").addEventListener("click", () => this.createProduct());
      }

      /**
       * Makes a surcharge product's name on the quote read only. Every tick, as Corebridge redraws products.
       * @param {HTMLElement} productElement
       * @param {string} name the product's name
       */
      static lockProductName(productElement, name) {
            const field = productElement.querySelector('input[id^="productDescription_"]'), isLocked = name === CreditSurchargeMenu.PRODUCT_NAME;
            if(!field || field.readOnly === isLocked) return;
            field.readOnly = isLocked;
            field.title = isLocked ? "This name is locked: it's how the Card surcharge menu finds earlier surcharges" : "";
      }

      get balanceDueIncGst() {
            const firstProduct = document.querySelector("#ord_prod_model_item_1");
            if(firstProduct == null) return null;
            return ko.contextFor(firstProduct).$parent.BalanceDue();
      }

      get priceIncGst() {
            return Math.round((totalOrderPriceIncGst) * 100) / 100;
      }

      get adjustedAmountIncGst() {
            if(this.#take === "balance") return zeroIfNaN(zeroIfNull(parseFloat(this.balanceDueIncGst)));
            if(this.#take === "custom") return zeroIfNaN(zeroIfNull(parseFloat(this.#customAmount.value)));
            return this.priceExcludingPreviousSurchargesIncGst * (this.#take === "half" ? 0.5 : 1);
      }

      get creditSurchargeIncGst() {
            return parseFloat(this.adjustedAmountIncGst * (this.surchargePercentage / 100));
      }

      get amountToExcludeIncGst() {
            var productsWithName = getProductsWithName(CreditSurchargeMenu.PRODUCT_NAME);
            var amount = 0;
            for(var n = 0; n < productsWithName.length; n++) {
                  amount += getProductPrice(productsWithName[n]);
            }
            return amount;
      }

      get priceExcludingPreviousSurchargesIncGst() {
            return zeroIfNaN(zeroIfNull(parseFloat(this.priceIncGst - this.amountToExcludeIncGst)));
      }

      get amountToTakeIncGst() {
            return roundNumber((this.adjustedAmountIncGst + this.creditSurchargeIncGst), 2);
      }

      show() {
            super.show();
            clearInterval(this.#interval);
            this.#interval = setInterval(() => this.fieldChangeUpdate(), CreditSurchargeMenu.#UPDATE_MS);
            this.fieldChangeUpdate();
      }

      hide() {
            super.hide();
            clearInterval(this.#interval);
      }

      fieldChangeUpdate() {
            const surcharge = CreditSurchargeMenu.#money(this.creditSurchargeIncGst);
            const figures = {
                  balance: CreditSurchargeMenu.#money(this.balanceDueIncGst),
                  price: CreditSurchargeMenu.#money(this.priceIncGst),
                  priceBefore: CreditSurchargeMenu.#money(this.priceExcludingPreviousSurchargesIncGst),
                  adjusted: CreditSurchargeMenu.#money(this.adjustedAmountIncGst),
                  surcharge,
                  surchargeNote: surcharge + " of it is the surcharge",
                  toTake: CreditSurchargeMenu.#money(this.amountToTakeIncGst)
            };
            for(const [key, text] of Object.entries(figures)) setTextIfChanged(this.#page.querySelector(`[data-out="${key}"]`), text);
            this.#page.querySelectorAll("[data-take]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.take === this.#take)));
            this.#customAmount.closest(".ld-field").hidden = this.#take !== "custom";
      }

      static #money(amount) {
            const value = parseFloat(amount);
            if(!Number.isFinite(value)) return "–";
            return (value < 0 ? "-$" : "$") + Math.abs(value).toLocaleString("en-AU", {minimumFractionDigits: 2, maximumFractionDigits: 2});
      }

      async createProduct() {
            if(this.#isCreating) return;
            this.#isCreating = true;
            this.footer.classList.add("ld-busy");
            const surcharge = this.creditSurchargeIncGst; //what's on screen: adding the product moves the order's price
            try {
                  this.minimize();
                  await AddQuickProduct(CreditSurchargeMenu.PRODUCT_NAME);
                  const productNo = getNumProducts();
                  await DeletePart(productNo, 1);
                  await q_AddPart_CostPrice(productNo, 0, true, false, 1, surcharge, surcharge, "Credit card surcharge");
                  Toast.notify("done", 3000, {position: "top-right"});
            } finally {
                  this.#isCreating = false;
                  this.footer.classList.remove("ld-busy");
            }
      }

}
