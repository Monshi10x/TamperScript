/**
 * Live prices from easysigns.com.au for the POS menu, with Easy Signs' OK (asked by Tristan, 1 Jan 2027): only when a salesperson asks for one, one at a time.
 * Never look prices up in bulk, or by themselves.
 *
 * Each product's page has a form. Its choices are read from the page, so they're always the ones on offer, and the price is asked for the way their own
 * "Calculate my price" button does it. All prices are ex GST. Resellers pay the public price.
 */
class EasySigns {
      static #SITE = "https://www.easysigns.com.au/products/details/";
      static #KEEP_MS = 20 * 60 * 1000; //their form is only good while the visit lasts
      /** type = the POS menu's type it's for, path = the end of the product's address on their website */
      static PRODUCTS = [
            {type: "Flags", name: "Teardrop Flag", path: "teardrop-banners"},
            {type: "Flags", name: "Bow Flag", path: "bowbanner-f-shape-flag"},
            {type: "Flags", name: "Rectangle Flag", path: "rectangle-flags"},
            {type: "Vinyl Banners", name: "Vinyl Banner", path: "vinyl-banners"}
      ];
      static #forms = new Map();

      static urlOf(product) {return EasySigns.#SITE + product.path;}

      /** Their own Share Quote link: the page opens with all of it filled in, and shows the price */
      static quoteUrl(product, choices, qty) {
            return EasySigns.urlOf(product) + "?" + new URLSearchParams({qty, ...choices, "op-delivery": "deliver", shared_quote: 1});
      }

      /** @returns {Promise<EasySignsForm>} */
      static async getForm(product, {isFresh = false} = {}) {
            const kept = EasySigns.#forms.get(product.path);
            if(kept && !isFresh && Date.now() - kept.openedAt < EasySigns.#KEEP_MS) return kept;
            const form = new EasySignsForm(await EasySigns.#request("GET", product));
            EasySigns.#forms.set(product.path, form);
            return form;
      }

      /**
       * @param {Object<string, string>} choices by field name, only the ones that show
       * @returns {Promise<{each: number, items: number, delivery: number|null, days: number, pieces: number, isOnSale: boolean, nextBreak: {qty: number, each: number}|null}>}
       */
      static async getPrice(product, choices, qty) {
            let reply = await EasySigns.#ask(await EasySigns.getForm(product), product, choices, qty);
            //the visit has run out
            reply ??= await EasySigns.#ask(await EasySigns.getForm(product, {isFresh: true}), product, choices, qty);
            if(!reply) throw new Error("their website didn't give a price");

            const items = parseFloat(reply.item_price), delivery = parseFloat(reply.shipping_price), next = reply.upsell_price_brackets?.[0];
            if(!(items > 0) || parseInt(reply.item_qty) !== qty) throw new Error("their website's answer couldn't be read");
            return {
                  items,
                  each: items / qty,
                  delivery: reply.is_shipping_calculable && !reply.pallet_required && Number.isFinite(delivery) ? delivery : null,
                  days: parseInt(reply.lead_time) || 0,
                  pieces: reply.split_panels?.count ?? 1,
                  isOnSale: !!reply.is_product_on_sale,
                  nextBreak: next ? {qty: next.quantity, each: parseFloat(next.unit_price)} : null
            };
      }

      static async #ask(form, product, choices, qty) {
            try {
                  return JSON.parse(await EasySigns.#request("POST", product, form.toRequest(choices, qty)));
            } catch(error) {
                  if(error instanceof SyntaxError || error.status === 403) return null; //the page itself instead of a price
                  throw error;
            }
      }

      static #request(method, product, data) {
            const fail = (reject, text, status) => reject(Object.assign(new Error(text), {status}));
            return new Promise((resolve, reject) => {
                  GM_xmlhttpRequest({
                        method,
                        url: EasySigns.urlOf(product),
                        data,
                        headers: data ? {
                              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                              "Accept": "application/json, text/javascript, */*; q=0.01",
                              "X-Requested-With": "XMLHttpRequest"
                        } : {},
                        timeout: 20000,
                        onload: response => response.status === 200 ? resolve(response.responseText) : fail(reject, "HTTP " + response.status, response.status),
                        onerror: () => fail(reject, "network error"),
                        ontimeout: () => fail(reject, "timed out")
                  });
            });
      }
}

/**
 * The form on one of their product pages. A choice can give tags ("+o4"), and a field or another choice can need them ("=o4" all of them, "?o4" any):
 * the base's weight is only asked for a square base. A choice can also need a size ("<=h2100", a = area). The same rules as their own page.
 */
class EasySignsForm {
      openedAt = Date.now();
      /** @type {{name: string, label: string, rule: string, min: number, max: number, options: {value: string, text: string, rule: string}[]|null}[]} options null = a size that's typed in */
      fields;
      #rest;

      constructor(html) {
            //a page of its own: nothing in it runs, and only its text is ever shown
            const form = new DOMParser().parseFromString(html, "text/html").querySelector("[name=params_id]")?.form;
            if(!form) throw new Error("their page has changed");
            const elements = [...form.elements].filter(element => element.name && !element.disabled);
            let labels = {};
            try {labels = JSON.parse(form.querySelector("[name=optionFields]").value).labels ?? {};} catch(error) { }

            const isChoice = element => /^item\[.+\]$/.test(element.name);
            this.fields = elements.filter(isChoice).map(element => {
                  const key = element.name.slice(5, -1), limit = name => parseInt(new RegExp("\\b" + name + ":(\\d+)").exec(element.dataset.validation ?? "")?.[1]);
                  return {
                        name: element.name,
                        label: labels[key] ?? key,
                        rule: element.dataset.attributes ?? "",
                        min: limit("min") || 0,
                        max: limit("max") || Infinity,
                        options: element.options ? [...element.options].map(option => ({value: option.value, text: option.textContent.trim(), rule: option.dataset.attributes ?? ""})) : null
                  };
            });
            if(!this.fields.length) throw new Error("their page has changed");
            this.#rest = elements
                  .filter(element => !isChoice(element) && element.name !== "qty" && !/^(submit|button|reset)$/.test(element.type) && (!/^(radio|checkbox)$/.test(element.type) || element.checked))
                  .map(element => [element.name, element.value]);
      }

      static #tags(rule, mark) {return [...rule.matchAll(new RegExp("\\" + mark + "(o\\w)", "g"))].map(match => match[1]);}

      static #fits(rule, width, height) {
            const sizes = {a: width * height, w: width, h: height};
            return [...rule.matchAll(/([<>]=?)([ahw])(\d+)/g)].every(([, sign, of, limit]) => {
                  const size = sizes[of];
                  return sign === "<" ? size < limit : sign === "<=" ? size <= limit : sign === ">" ? size > limit : size >= limit;
            });
      }

      /**
       * What shows for these choices. A choice that isn't there (any more) becomes the first one that is
       * @param {Object<string, string>} chosen by field name
       * @returns {{field: object, value: string, options: object[]|null}[]} the fields that show
       */
      settle(chosen) {
            const values = {...chosen};
            const size = key => parseInt(values["item[" + key + "]"]) || 0;
            let shown = this.fields;
            //one choice can bring another into view, which can bring a third
            for(let round = 0; round < 5; round++) {
                  const tags = new Set();
                  for(const field of shown) {
                        const option = field.options?.find(({value}) => value === values[field.name]) ?? field.options?.[0];
                        if(option) EasySignsForm.#tags(option.rule, "+").forEach(tag => tags.add(tag));
                  }
                  const isOn = option => EasySignsForm.#tags(option.rule, "=").every(tag => tags.has(tag)) && !option.rule.includes("+h") && EasySignsForm.#fits(option.rule, size("width"), size("height"));
                  const before = JSON.stringify([values, shown.length]);
                  shown = this.fields.filter(({rule}) => {
                        const any = EasySignsForm.#tags(rule, "?");
                        return any.length ? any.some(tag => tags.has(tag)) : EasySignsForm.#tags(rule, "=").every(tag => tags.has(tag));
                  });
                  for(const field of shown) {
                        if(!field.options) values[field.name] ??= "";
                        else {
                              const on = field.options.filter(isOn);
                              if(!on.some(({value}) => value === values[field.name])) values[field.name] = on[0]?.value ?? "";
                              field.on = on;
                        }
                  }
                  if(JSON.stringify([values, shown.length]) === before) break;
            }
            return shown.map(field => ({field, value: values[field.name], options: field.options && field.on}));
      }

      toRequest(choices, qty) {
            const request = new URLSearchParams(this.#rest);
            for(const [name, value] of Object.entries({...choices, qty, post_action: "calc_price", is_shipping_required: 1, is_artwork_package_required: 0, is_design_suppressed: 0})) request.set(name, value);
            return request.toString();
      }
}

/** The part of the POS menu that picks a product and gets its price */
class EasySignsPicker {
      #fieldsBox;
      #button;
      #showButton;
      #status;
      #onChange;
      #getQty;
      #product = null;
      #form = null;
      #choices = {};
      #shown = [];
      #price = null; //{key, checkedAt, ...EasySigns.getPrice}
      #isBusy = false;

      /** @param {HTMLElement} parent @param {{getQty: () => number, onChange: () => void}} options onChange = there's a price, or it no longer counts */
      constructor(parent, {getQty, onChange}) {
            this.#getQty = getQty;
            this.#onChange = onChange;
            this.#fieldsBox = MenuCard.addRow(parent, 3);
            const row = document.createElement("div");
            row.className = "ps-live";
            row.innerHTML = '<button type="button" class="ld-action ld-primary">Get live price</button><button type="button" class="ld-action" title="Opens this on Easy Signs\' website, with the price">Show me</button><div aria-live="polite"></div>';
            parent.append(row);
            [this.#button, this.#showButton, this.#status] = row.children;
            this.#button.addEventListener("click", () => this.#fetchPrice());
            this.#showButton.addEventListener("click", () => this.#openWebsite());
            this.#show();
      }

      get product() {return this.#product;}
      /** the price, only while it's for what's picked now */
      get price() {return this.#price?.key === this.#key ? this.#price : null;}
      /** @returns {{label: string, value: string, text: string}[]} what's picked, as their website words it */
      get choices() {return this.#shown.map(({field, value, options}) => ({label: field.label, value, text: options ? options.find(option => option.value === value)?.text ?? "" : value}));}

      get #values() {return Object.fromEntries(this.#shown.map(({field, value}) => [field.name, value]));}
      get #key() {return JSON.stringify([this.#product?.path, this.#getQty(), this.#shown.map(({field, value}) => [field.name, value])]);}

      /** @param {object|null} product one of EasySigns.PRODUCTS */
      async pick(product) {
            this.#product = product;
            this.#form = null;
            this.#choices = {};
            this.#shown = [];
            this.#fieldsBox.replaceChildren();
            this.refresh();
            if(!product) return;
            this.#say("Getting its options from Easy Signs…");
            try {
                  const form = await EasySigns.getForm(product);
                  if(this.#product !== product) return; //another was picked meanwhile
                  this.#form = form;
                  this.#layOut();
            } catch(error) {
                  console.error(error);
                  if(this.#product === product) this.#say("Couldn't open Easy Signs (" + error.message + "). Pick it again to retry, or type the cost in from their website.", "bad");
            }
      }

      /** Something that counts for the price may have changed */
      refresh() {
            this.#show();
            this.#onChange();
      }

      #layOut() {
            const typing = document.activeElement?.closest("[data-es]")?.dataset.es;
            this.#shown = this.#form.settle(this.#choices);
            const key = JSON.stringify(this.#shown.map(({field, options}) => [field.name, options?.map(({value}) => value)]));
            //a size being typed in stays as it is
            if(key !== this.#fieldsBox.dataset.key) {
                  this.#fieldsBox.dataset.key = key;
                  this.#fieldsBox.replaceChildren();
                  for(const {field, value, options} of this.#shown) {
                        const [box, input] = options
                              ? createDropdown_Infield(field.label, Math.max(0, options.findIndex(option => option.value === value)), null, options.map(option => new Option(option.text, option.value)), () => this.#choose(field, input.value), this.#fieldsBox)
                              : createInput_Infield(field.label, value, null, () => this.#choose(field, input.value), this.#fieldsBox, true, 100, {min: 0});
                        box.dataset.es = field.name;
                  }
                  if(typing) this.#fieldsBox.querySelector('[data-es="' + CSS.escape(typing) + '"] :is(select, input)')?.focus();
            }
            this.refresh();
      }

      #choose(field, value) {
            if(this.#choices[field.name] === value) return;
            //what shows now counts as chosen, so that nothing else changes with it
            for(const {field, value} of this.#shown) this.#choices[field.name] = value;
            this.#choices[field.name] = value;
            this.#layOut();
      }

      /** @returns {string} what's wrong, or "" */
      #problem() {
            if(!(Number.isInteger(this.#getQty()) && this.#getQty() >= 1)) return "Enter the quantity first, as a whole number";
            for(const {field, value, options} of this.#shown) {
                  if(options) continue;
                  const size = Number(value);
                  if(!Number.isInteger(size) || size <= 0) return field.label + " is needed, in whole mm";
                  if(size < field.min) return field.label + " has to be " + field.min + " or more";
                  if(size > field.max) return field.label + " can be " + field.max + " at most";
            }
            return "";
      }

      #openWebsite() {
            const problem = this.#problem();
            if(problem) this.#say(problem, "bad");
            else window.open(EasySigns.quoteUrl(this.#product, this.#values, this.#getQty()), "_blank", "noopener");
      }

      async #fetchPrice() {
            if(this.#isBusy || !this.#form) return;
            const problem = this.#problem();
            if(problem) return this.#say(problem, "bad");

            const key = this.#key, product = this.#product, qty = this.#getQty();
            this.#isBusy = true;
            this.#show();
            this.#say("Asking Easy Signs…");
            let failed = null;
            try {
                  this.#price = {...await EasySigns.getPrice(product, this.#values, qty), key, checkedAt: new Date()};
            } catch(error) {
                  console.error(error);
                  failed = error;
            } finally {
                  this.#isBusy = false;
            }
            this.refresh();
            if(failed && this.#key === key) this.#say("No live price (" + failed.message + "). Try again, or type the cost in from their website.", "bad");
      }

      #show() {
            const price = this.price;
            this.#fieldsBox.parentElement.classList.toggle("ps-picked", !!this.#product);
            this.#button.disabled = this.#isBusy || !this.#form;
            this.#showButton.disabled = !this.#form;
            this.#button.classList.toggle("ps-due", !!this.#form && !price && !this.#isBusy);
            if(this.#isBusy) return;
            if(!price) return this.#say(this.#price && this.#form ? "Changed since the last price, so get it again" : "");
            const money = value => "$" + value.toFixed(2);
            this.#say([
                  money(price.each) + " each" + (price.isOnSale ? " (on sale)" : ""),
                  price.delivery === null ? "delivery not given: check it with them" : price.delivery ? "delivery " + money(price.delivery) : "free delivery",
                  price.days ? price.days + " working day" + (price.days > 1 ? "s" : "") + " to make" : "",
                  price.pieces > 1 ? "joined from " + price.pieces + " pieces" : "",
                  price.nextBreak ? money(price.nextBreak.each) + " each from " + price.nextBreak.qty : ""
            ].filter(Boolean).join(" · ") + ". Ex GST, checked " + price.checkedAt.toLocaleTimeString("en-AU", {hour: "numeric", minute: "2-digit"}), "good");
      }

      #say(text, kind = "") {
            this.#status.textContent = text;
            this.#status.dataset.kind = kind;
      }

      /* --------------------- for the quote --------------------- */

      /** Customers don't get measurements, so that other sign companies can't quote from them (user rule) */
      static #forCustomer(text) {
            const plain = text.replace(/\s*\([^)]*\d\s*mm[^)]*\)/gi, "").replace(/\s+-\s+[^-]*\d\s*mm.*$/i, "").trim();
            return /\d\s*mm\b|^custom size$/i.test(plain) ? "As per measurements supplied by the customer" : plain;
      }

      /** @returns {string} the customer's text, as a list's lines */
      customerLines() {
            const lines = this.#shown.map(({field, options}, i) => {
                  if(!options) return "";
                  const {label, text} = this.choices[i];
                  if(/^no\b/i.test(text)) return ""; //No Bag
                  return label + ": " + (/would love one/i.test(text) ? "Included" : EasySignsPicker.#forCustomer(text));
            });
            return [this.#product.name, ...lines].filter(Boolean).map(line => "<li>" + line.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</li>").join("");
      }

      /** the product's name, which the customer sees too */
      productName() {
            const size = EasySignsPicker.#forCustomer(this.choices.find(({label}) => label === "Size")?.text ?? "");
            return this.#product.name + (size && !size.startsWith("As per") ? " - " + size : "");
      }

      /** only for us: what was priced, and when. @param {boolean} isTyped the cost is the user's own */
      partNotes(qty, isTyped) {
            const price = isTyped ? null : this.price;
            return [
                  "Easy Signs " + this.#product.name + ", qty " + qty,
                  ...this.choices.map(({label, text}) => label + ": " + text),
                  price ? "Live price: $" + price.items.toFixed(2) + " for " + qty + (price.delivery === null ? ", delivery not given" : ", delivery $" + price.delivery.toFixed(2)) + ", ex GST, checked " + price.checkedAt.toLocaleString("en-AU") : "Cost typed in by hand",
                  EasySigns.quoteUrl(this.#product, this.#values, qty)
            ].join("\n");
      }

      partName() {
            const typed = this.#shown.filter(({options}) => !options).map(({value}) => value);
            const texts = this.choices.filter((choice, i) => this.#shown[i].options && !/^(no\b|custom size$)/i.test(choice.text)).map(({text}) => text);
            return "Easy Signs " + this.#product.name + ": " + [typed.length ? typed.join(" x ") + "mm" : "", ...texts].filter(Boolean).slice(0, 4).join(", ");
      }
}
