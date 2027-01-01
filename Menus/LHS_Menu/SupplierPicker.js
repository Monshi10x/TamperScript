/**
 * The part of the POS menu that picks a supplier's product and gets its live price. Only when a salesperson presses Get live price, one product at a time:
 * that's what the suppliers agreed to.
 *
 * A supplier (EasySigns, IbsCards) is a class with:
 *   NAME, SHOW_TIP (what its Show me button does), PRODUCTS: {type, name, path}[], type = the POS menu's type
 *   getForm(product): its choices. A form has settle(chosen), which gives the fields that show. It can also have
 *       load(chosen): a promise when those choices need something fetched first, otherwise null
 *       countOf(values, qty): how many there are in all, when that isn't qty
 *       customerLines(values, qty): more lines for the customer
 *       sizeOf(values): {width, height, note} in mm
 *   getPrice(product, values, qty, form): {items, delivery (null = not given), courier, facts}, ex GST and for all of them
 *   showUrl(product, values, qty, form), and SIGN_IN_URL if prices need a login. An error with isSignedOut shows the button for it
 *
 * A field is {name, label, customerLabel, options, min, max, unit}. options null = a whole number that's typed in (unit "" = not mm). An option can have
 * customer: what the customer's text says for it, "" = nothing, and icon: a picture's address (then the whole field shows as pictures).
 */
class SupplierPicker {
      #fieldsBox;
      #button;
      #showButton;
      #signInButton;
      #status;
      #onChange;
      #getQty;
      #product = null;
      #form = null;
      #choices = {};
      #shown = [];
      #price = null; //{key, checkedAt, ...getPrice}
      #isBusy = false;
      #isSignedOut = false;
      #cards = []; //the TCardPickers on show

      static money(value) {return "$" + value.toFixed(2);}

      /** each one's price: a flyer is only cents */
      static moneyEach(value) {return "$" + value.toFixed(value < 1 ? 4 : 2).replace(/(\.\d\d\d*?)0+$/, "$1");}

      /** "2/01/2027, 12:16 am" */
      static timeText(date) {return date.toLocaleDateString("en-AU") + ", " + date.toLocaleTimeString("en-AU", {hour: "numeric", minute: "2-digit"});}

      /** "90 x 55mm", or as much of it as is known */
      static sizeText(size) {
            const sides = [size?.width, size?.height].filter(side => side > 0);
            return sides.length === 2 ? sides.join(" x ") + "mm" : sides.length ? sides[0] + "mm " + (size.width > 0 ? "W" : "H") : "";
      }

      /** Sends the cookies this browser has for the site, so a supplier that's signed in to in Chrome is signed in here too. @returns {Promise<string>} */
      static request(url, {method = "GET", data, headers = {}} = {}) {
            const fail = (reject, text, status) => reject(Object.assign(new Error(text), {status}));
            return new Promise((resolve, reject) => {
                  GM_xmlhttpRequest({
                        method, url, data, headers,
                        timeout: 20000,
                        onload: response => response.status === 200 ? resolve(response.responseText) : fail(reject, "HTTP " + response.status, response.status),
                        onerror: () => fail(reject, "network error"),
                        ontimeout: () => fail(reject, "timed out")
                  });
            });
      }

      /** @param {HTMLElement} parent @param {{getQty: () => number, onChange: () => void}} options onChange = there's a price, or it no longer counts */
      constructor(parent, {getQty, onChange}) {
            this.#getQty = getQty;
            this.#onChange = onChange;
            this.#fieldsBox = MenuCard.addRow(parent, 3);
            const row = document.createElement("div");
            row.className = "ps-live";
            row.innerHTML = '<button type="button" class="ld-action ld-primary">Get live price</button><button type="button" class="ld-action">Show me</button><button type="button" class="ld-action ld-primary" hidden></button><div aria-live="polite"></div>';
            parent.append(row);
            [this.#button, this.#showButton, this.#signInButton, this.#status] = row.children;
            this.#button.addEventListener("click", () => this.#fetchPrice());
            this.#showButton.addEventListener("click", () => this.#openWebsite());
            this.#signInButton.addEventListener("click", () => this.#signIn());
            this.#show();
      }

      get product() {return this.#product;}
      get supplierName() {return this.#supplier?.NAME ?? "";}
      /** @returns {{width: number|undefined, height: number, note?: string}|null} in mm */
      get size() {
            const size = this.#form?.sizeOf?.(this.#values);
            return size && (size.width > 0 || size.height > 0) ? size : null;
      }
      /** for the saved menu: pick() takes it back */
      get state() {
            const price = this.price;
            return {choices: this.#values, price: price && {items: price.items, delivery: price.delivery, courier: price.courier, checkedAt: price.checkedAt.toISOString()}};
      }
      get #supplier() {return this.#product?.supplier;}
      /** the price, only while it's for what's picked now */
      get price() {return this.#price?.key === this.#key ? this.#price : null;}
      /** how many there are in all: the quantity, times the variations */
      get count() {return this.#form?.countOf?.(this.#values, this.#getQty()) ?? this.#getQty();}
      /** @returns {{field: object, value: string, text: string, customer: string|undefined}[]} what's picked, as their website words it */
      get #picked() {
            return this.#shown.map(({field, value, options}) => {
                  const option = options?.find(option => option.value === value);
                  return {field, value, text: options ? option?.text ?? "" : value, customer: option?.customer};
            });
      }

      get #values() {return Object.fromEntries(this.#shown.map(({field, value}) => [field.name, value]));}
      get #key() {return JSON.stringify([this.#supplier?.NAME, this.#product?.path, this.#getQty(), this.#shown.map(({field, value}) => [field.name, value])]);}

      /**
       * @param {object|null} product one of a supplier's PRODUCTS, with its supplier
       * @param {object} [saved] state, from a menu saved with a quote. Its price only counts if all its choices are still offered
       */
      async pick(product, saved = null) {
            this.#product = product;
            this.#form = null;
            this.#choices = {};
            this.#shown = [];
            this.#isSignedOut = false;
            this.#clearFields();
            delete this.#fieldsBox.dataset.key;
            this.refresh();
            if(!product) return;
            this.#showButton.title = product.supplier.SHOW_TIP;
            this.#signInButton.textContent = "Sign in to " + product.supplier.NAME;
            this.#say("Getting its options from " + product.supplier.NAME + "…");
            try {
                  const form = await product.supplier.getForm(product);
                  if(this.#product !== product) return; //another was picked meanwhile
                  if(saved) {
                        await form.load?.(saved.choices);
                        if(this.#product !== product) return;
                        this.#choices = {...saved.choices};
                  }
                  this.#form = form;
                  this.#layOut();
                  if(saved?.price) {
                        const values = this.#values;
                        if(Object.entries(saved.choices).every(([name, value]) => values[name] === value)) {
                              this.#price = {...saved.price, facts: [], checkedAt: new Date(saved.price.checkedAt), key: this.#key};
                              this.refresh();
                        } else this.#say(product.supplier.NAME + "'s options have changed since this was quoted: check them, and get the price again", "bad");
                  }
            } catch(error) {
                  if(this.#product === product) this.#fail(error, "Couldn't open " + product.supplier.NAME + " (" + error.message + "). Pick it again to retry, or type the cost in from their website.");
            }
      }

      /** Something that counts for the price may have changed */
      refresh() {
            this.#show();
            this.#onChange();
      }

      #fail(error, text) {
            console.error(error);
            this.#isSignedOut = !!error.isSignedOut;
            this.#show();
            this.#say(this.#isSignedOut ? this.#supplier.NAME + " is signed out in this browser. Sign in with Remember Me ticked, then come back here." : text, "bad");
      }

      #clearFields() {
            this.#cards.forEach(cards => cards.Delete()); //their lists are on the page itself
            this.#cards = [];
            this.#fieldsBox.replaceChildren();
      }

      #layOut() {
            const typing = document.activeElement?.closest("[data-es]")?.dataset.es;
            this.#shown = this.#form.settle(this.#choices);
            const key = JSON.stringify(this.#shown.map(({field, options}) => [field.name, options?.map(({value}) => value)]));
            //a size being typed in stays as it is
            if(key !== this.#fieldsBox.dataset.key) {
                  this.#fieldsBox.dataset.key = key;
                  this.#clearFields();
                  for(const {field, value, options} of this.#shown) {
                        if(options?.some(({icon}) => icon)) {
                              const cards = new TCardPicker({label: field.label, options: options.map(({value, text, icon}) => ({value, label: text, img: icon})), isDark: true, parent: this.#fieldsBox, onChange: value => this.#choose(field, value)});
                              cards.value = value;
                              cards.wrapper.dataset.es = field.name;
                              this.#cards.push(cards);
                              continue;
                        }
                        const [box, input] = options
                              ? createDropdown_Infield(field.label, Math.max(0, options.findIndex(option => option.value === value)), null, options.map(option => new Option(option.text, option.value)), () => this.#choose(field, input.value), this.#fieldsBox)
                              : createInput_Infield(field.label, value, null, () => this.#choose(field, input.value), this.#fieldsBox, true, field.unit === "" ? 1 : 100, {min: 0});
                        box.dataset.es = field.name;
                  }
                  if(typing) this.#fieldsBox.querySelector('[data-es="' + CSS.escape(typing) + '"] :is(select, input)')?.focus();
            }
            this.refresh();
      }

      async #choose(field, value) {
            if(this.#choices[field.name] === value) return;
            //what shows now counts as chosen, so that nothing else changes with it
            for(const {field, value} of this.#shown) this.#choices[field.name] = value;
            this.#choices[field.name] = value;

            const form = this.#form, loading = form.load?.(this.#choices);
            if(loading) {
                  //the old price is for something else already
                  this.#shown = this.#shown.map(shown => shown.field === field ? {...shown, value} : shown);
                  this.refresh();
                  this.#button.disabled = true;
                  this.#say("Getting its options from " + this.#supplier.NAME + "…");
                  try {
                        await loading;
                  } catch(error) {
                        if(this.#form === form && this.#choices[field.name] === value) {
                              delete this.#choices[field.name]; //so that it can be picked again
                              this.#fail(error, "Couldn't get its options (" + error.message + "). Pick another, then this one again.");
                              this.#button.disabled = true;
                        }
                        return;
                  }
                  if(this.#form !== form || this.#choices[field.name] !== value) return; //something else was picked meanwhile
            }
            this.#layOut();
      }

      /** @returns {string} what's wrong, or "" */
      #problem() {
            if(!(Number.isInteger(this.#getQty()) && this.#getQty() >= 1)) return "Enter the quantity first, as a whole number";
            for(const {field, value, options} of this.#shown) {
                  if(options) continue;
                  const number = Number(value);
                  if(!Number.isInteger(number) || number <= 0) return field.label + " is needed, as a whole number" + (field.unit === "" ? "" : " of mm");
                  if(number < field.min) return field.label + " has to be " + field.min + " or more";
                  if(number > field.max) return field.label + " can be " + field.max + " at most";
            }
            return "";
      }

      #openWebsite() {
            const problem = this.#problem();
            if(problem) this.#say(problem, "bad");
            else window.open(this.#supplier.showUrl(this.#product, this.#values, this.#getQty(), this.#form), "_blank", "noopener");
      }

      /** Tries again by itself once the user is back from signing in */
      #signIn() {
            const product = this.#product;
            window.open(product.supplier.SIGN_IN_URL, "_blank", "noopener");
            window.addEventListener("focus", () => {
                  if(this.#product !== product || !this.#isSignedOut) return;
                  if(this.#form) this.#fetchPrice();
                  else this.pick(product);
            }, {once: true});
      }

      async #fetchPrice() {
            if(this.#isBusy || !this.#form) return;
            const problem = this.#problem();
            if(problem) return this.#say(problem, "bad");

            const key = this.#key, product = this.#product, qty = this.#getQty();
            this.#isBusy = true;
            this.#isSignedOut = false;
            this.#show();
            this.#say("Asking " + product.supplier.NAME + "…");
            let failed = null;
            try {
                  this.#price = {...await product.supplier.getPrice(product, this.#values, qty, this.#form), key, checkedAt: new Date()};
            } catch(error) {
                  failed = error;
            } finally {
                  this.#isBusy = false;
            }
            this.refresh();
            if(failed && this.#key === key) this.#fail(failed, "No live price (" + failed.message + "). Try again, or type the cost in from their website.");
      }

      #show() {
            const price = this.price, {money} = SupplierPicker;
            this.#fieldsBox.parentElement.classList.toggle("ps-picked", !!this.#product);
            this.#button.disabled = this.#isBusy || !this.#form;
            this.#showButton.disabled = !this.#form;
            this.#signInButton.hidden = !this.#isSignedOut;
            this.#button.hidden = this.#showButton.hidden = this.#isSignedOut;
            const isOld = !!price && Date.now() - price.checkedAt > 24 * 60 * 60 * 1000; //from a saved menu
            this.#button.classList.toggle("ps-due", !!this.#form && (!price || isOld) && !this.#isBusy);
            if(this.#isBusy) return;
            if(!price) return this.#say(this.#price && this.#form ? "Changed since the last price, so get it again" : "");
            const each = price.items / this.count;
            this.#say([
                  each < 1 ? money(price.items) + " for " + this.count : money(each) + " each",
                  price.delivery === null ? "delivery not given: check it with them" : price.delivery ? "delivery " + money(price.delivery) + (price.courier ? " (" + price.courier + ")" : "") : "free delivery",
                  ...price.facts
            ].filter(Boolean).join(" · ") + ". Ex GST, checked " + (isOld ? SupplierPicker.timeText(price.checkedAt) + ": get it again for today's price" : price.checkedAt.toLocaleTimeString("en-AU", {hour: "numeric", minute: "2-digit"})), isOld ? "old" : "good");
      }

      #say(text, kind = "") {
            this.#status.textContent = text;
            this.#status.dataset.kind = kind;
      }

      /* --------------------- for the quote --------------------- */

      /** What they call the picked size, "Large" or "A4", or "" when that's only its measurements */
      get #sizeName() {
            const text = (this.#picked.find(({field}) => field.label === "Size")?.text ?? "").replace(/\s*\([^)]*\)/g, "");
            return /\d\s*mm|^custom/i.test(text) ? "" : text;
      }

      /** "Large 1100 x 3700mm overall, flag 1100 x 3300mm" */
      get #fullSize() {return [this.#sizeName, SupplierPicker.sizeText(this.size), this.size?.note].filter(Boolean).join(" ");}

      /** @returns {string} the customer's text, as a list's lines. Always with the size: nobody had to measure anything for these (user rule) */
      customerLines() {
            const lines = this.#picked.map(({field, text, customer}) => {
                  if(field.label === "Size") return "Size: " + this.#fullSize;
                  if(!field.options) return "";
                  if(customer !== undefined) return customer && (field.customerLabel ?? field.label) + ": " + customer;
                  if(/^no\b/i.test(text)) return ""; //No Bag
                  return field.label + ": " + (/would love one/i.test(text) ? "Included" : text);
            });
            return [this.#product.name, ...lines, ...this.#form.customerLines?.(this.#values, this.#getQty()) ?? []]
                  .filter(Boolean).map(line => "<li>" + line.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</li>").join("");
      }

      /** the product's name, which the customer sees too */
      productName() {
            const size = this.#sizeName || SupplierPicker.sizeText(this.size);
            return this.#product.name + (size && size !== "Standard" ? " - " + size : "");
      }

      /** only for us: what was priced. @returns {string[]} lines */
      partNotes() {
            const qty = this.#getQty(), size = this.size;
            return [
                  this.#supplier.NAME + " " + this.#product.name + ", qty " + qty + (this.count !== qty ? " of each, " + this.count + " in all" : ""),
                  size ? "Size: " + SupplierPicker.sizeText(size) + (size.note ? " " + size.note : "") : "",
                  ...this.#picked.filter(({field, value}) => value && (field.options || field.unit === "")).map(({field, text}) => (field.label === "Size" ? "Their size: " : field.label + ": ") + text),
                  this.#form ? this.#supplier.showUrl(this.#product, this.#values, qty, this.#form) : ""
            ];
      }

      partName() {
            const shown = this.#picked.filter(({field, value, text}) => field.options && value && !/^(no\b|custom size|standard$)/i.test(text));
            const size = [this.#sizeName === "Standard" ? "" : this.#sizeName, SupplierPicker.sizeText(this.size)].filter(Boolean).join(" ");
            const texts = shown.filter(({field}) => field.label !== "Size").map(({field, text}) => /would love one/i.test(text) ? field.label : text.replace(/\s*\(\+[^)]*\)/, ""));
            //"Square Base" says nothing beside "Square Base (10kg)"
            const own = texts.filter((text, i) => !texts.some((other, j) => j !== i && other.length > text.length && other.startsWith(text)));
            return this.#supplier.NAME + " " + this.#product.name + ": " + [size, ...own].filter(Boolean).slice(0, 6).join(", ");
      }
}
