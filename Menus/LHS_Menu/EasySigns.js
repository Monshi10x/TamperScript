/**
 * Live prices from easysigns.com.au for the POS menu, with Easy Signs' OK (asked by Tristan, 1 Jan 2027): only when a salesperson asks for one, one at a time.
 * Never look prices up in bulk, or by themselves.
 *
 * Each product's page has a form. Its choices are read from the page, so they're always the ones on offer, and the price is asked for the way their own
 * "Calculate my price" button does it. All prices are ex GST. Resellers pay the public price.
 */
class EasySigns { //a supplier for SupplierPicker, which says what it needs
      static NAME = "Easy Signs";
      static SHOW_TIP = "Opens this on Easy Signs' website, with the price";
      static #SITE = "https://www.easysigns.com.au/products/details/";
      static #KEEP_MS = 20 * 60 * 1000; //their form is only good while the visit lasts
      /**
       * type = the POS menu's type it's for, path = the end of the product's address on their website.
       * widths = a flag's width (mm) for each of its overall heights. Their choices only give the height: these are from their size guides (2 Jan 2027)
       */
      static PRODUCTS = [
            {type: "Flags", name: "Teardrop Flag", path: "teardrop-banners", widths: {1830: 485, 2300: 800, 2700: 900, 3700: 1100, 4650: 1100}},
            {type: "Flags", name: "Bow Flag", path: "bowbanner-f-shape-flag", widths: {2000: 410, 2400: 700, 3000: 750, 4000: 750, 4950: 800}},
            {type: "Flags", name: "Rectangle Flag", path: "rectangle-flags", widths: {1510: 700, 2160: 700, 3150: 700, 4160: 700}},
            {type: "Vinyl Banners", name: "Vinyl Banner", path: "vinyl-banners"}
      ];
      static #forms = new Map();
      static #icons = null;

      /** Our own drawing of a choice (Images/EasySigns-Options.svg), "" if there's none. @param {string} id "base-spike": the field and the choice on their website */
      static iconOf(id) {
            if(!EasySigns.#icons) {
                  EasySigns.#icons = new Map();
                  try {
                        const sheet = new DOMParser().parseFromString(GM_getResourceText("EasySignsOptions"), "image/svg+xml");
                        for(const icon of sheet.querySelectorAll("svg > svg[id]")) {
                              for(const [name, value] of [["width", 240], ["height", 180], ["x", 0], ["y", 0], ["fill", "none"], ["stroke-linejoin", "round"]]) icon.setAttribute(name, value);
                              EasySigns.#icons.set(icon.id, "data:image/svg+xml," + encodeURIComponent(new XMLSerializer().serializeToString(icon)));
                        }
                  } catch(error) {
                        console.warn("[Easy Signs] no pictures", error);
                  }
            }
            return EasySigns.#icons.get(id) ?? "";
      }

      static urlOf(product) {return EasySigns.#SITE + product.path;}

      /** Their own Share Quote link: the page opens with all of it filled in, and shows the price */
      static showUrl(product, choices, qty) {
            return EasySigns.urlOf(product) + "?" + new URLSearchParams({qty, ...choices, "op-delivery": "deliver", shared_quote: 1});
      }

      /** @returns {Promise<EasySignsForm>} */
      static async getForm(product, {isFresh = false} = {}) {
            const kept = EasySigns.#forms.get(product.path);
            if(kept && !isFresh && Date.now() - kept.openedAt < EasySigns.#KEEP_MS) return kept;
            const form = new EasySignsForm(await EasySigns.#request("GET", product), product);
            EasySigns.#forms.set(product.path, form);
            return form;
      }

      /**
       * @param {Object<string, string>} choices by field name, only the ones that show
       * @returns {Promise<{items: number, delivery: number|null, facts: string[]}>} for all of them
       */
      static async getPrice(product, choices, qty) {
            let reply = await EasySigns.#ask(await EasySigns.getForm(product), product, choices, qty);
            //the visit has run out
            reply ??= await EasySigns.#ask(await EasySigns.getForm(product, {isFresh: true}), product, choices, qty);
            if(!reply) throw new Error("their website didn't give a price");

            const items = parseFloat(reply.item_price), delivery = parseFloat(reply.shipping_price), next = reply.upsell_price_brackets?.[0];
            if(!(items > 0) || parseInt(reply.item_qty) !== qty) throw new Error("their website's answer couldn't be read");
            const days = parseInt(reply.lead_time) || 0, pieces = reply.split_panels?.count ?? 1;
            return {
                  items,
                  delivery: reply.is_shipping_calculable && !reply.pallet_required && Number.isFinite(delivery) ? delivery : null,
                  facts: [
                        reply.is_product_on_sale ? "on sale" : "",
                        days ? days + " working day" + (days > 1 ? "s" : "") + " to make" : "",
                        pieces > 1 ? "joined from " + pieces + " pieces" : "",
                        next ? SupplierPicker.money(parseFloat(next.unit_price)) + " each from " + next.quantity : ""
                  ]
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
            return SupplierPicker.request(EasySigns.urlOf(product), {
                  method,
                  data,
                  headers: data ? {
                        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                        "Accept": "application/json, text/javascript, */*; q=0.01",
                        "X-Requested-With": "XMLHttpRequest"
                  } : {}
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
      #widths;

      constructor(html, {widths} = {}) {
            this.#widths = widths;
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
                        options: element.options ? [...element.options].map(option => ({value: option.value, text: option.textContent.trim(), rule: option.dataset.attributes ?? "", icon: EasySigns.iconOf(key + "-" + option.value)})) : null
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

      /** in mm. A flag's is overall, as they sell it: 400 of its height is the pole below the flag */
      sizeOf(values) {
            const typed = ["width", "height"].map(key => parseInt(values["item[" + key + "]"]));
            if(typed.every(side => side > 0)) return {width: typed[0], height: typed[1]};
            const text = this.fields.find(({name}) => name === "item[size]")?.options?.find(({value}) => value === values["item[size]"])?.text ?? "";
            const both = /(\d+)\s*mm\s*W\s*x\s*(\d+)\s*mm\s*H/i.exec(text);
            if(both) return {width: Number(both[1]), height: Number(both[2])};
            const height = Number(/(\d+)\s*mm\s*H/i.exec(text)?.[1]), width = this.#widths?.[height];
            return height ? {width, height, note: width ? "overall, flag " + width + " x " + (height - 400) + "mm" : ""} : null;
      }

      toRequest(choices, qty) {
            const request = new URLSearchParams(this.#rest);
            for(const [name, value] of Object.entries({...choices, qty, post_action: "calc_price", is_shipping_required: 1, is_artwork_package_required: 0, is_design_suppressed: 0})) request.set(name, value);
            return request.toString();
      }
}
