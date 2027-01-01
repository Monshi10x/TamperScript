/**
 * Live trade prices from IBS (orders.ibscards.com.au) for business cards and flyers in the POS menu, with IBS's OK (asked by Tristan, Jan 2027): only when a
 * salesperson asks for one, one at a time.
 *
 * Their own order form's pricing is asked, with the shop's login in this browser, so it's our own price with our discounts and the delivery to the shop.
 * The account's number and delivery address are read from their order page each time: never put them, or a password, in this file, because the repo is public.
 * Nothing here orders, saves or changes anything there.
 */
class IbsCards { //a supplier for SupplierPicker, which says what it needs
      static NAME = "IBS";
      static SHOW_TIP = "Opens IBS's order form with all of this filled in, and the price";
      static #SITE = "https://orders.ibscards.com.au/";
      static SIGN_IN_URL = IbsCards.#SITE + "auth/login";
      static #KEEP_MS = 20 * 60 * 1000;
      /** path = what their website calls the category, in the ids of its menu: "business-card-2-..." */
      static PRODUCTS = [
            {type: "Business Cards", name: "Business Cards", path: "business-card"},
            {type: "Flyers", name: "Flyers", path: "flyers"}
      ];
      static #account = null; //{openedAt, number, address, page}
      static #stocks = new Map(); //a stock's id -> its sizes, colours, quantities and extras

      /** @returns {Promise<IbsForm>} */
      static async getForm(product) {
            const {page} = await IbsCards.#getAccount();
            const stocks = [...page.querySelectorAll('a[id^="' + product.path + '-"][href*="/shop/product/"]')]
                  .map(link => ({id: new RegExp("^" + product.path + "-(\\d+)-").exec(link.id)?.[1], name: link.textContent.trim()}))
                  .filter(({id, name}) => id && name);
            if(!stocks.length) throw new Error("their page has changed");
            const form = new IbsForm(stocks, IbsCards.#getStock);
            await form.load({});
            return form;
      }

      /** Their order form has no link that fills it in, so our Chrome extension does that (ibsPriceCheck.js). Without it, the form opens empty */
      static showUrl(product, values, qty, form) {
            const {context, width, height, extras} = form.toJob(values);
            return IbsCards.#SITE + "member/orders/quick#corebridge=" + encodeURIComponent(JSON.stringify({
                  category: product.name, stock: context.product_id, size: context.size_id, ...context.width ? {width, height} : {},
                  quantity: qty, versions: context.versions, colour: context.colour_id,
                  ...extras.length ? {extras: extras.map(({id, option}) => ({id, option}))} : {},
                  ...values.turnaround ? {turnaround: Number(values.turnaround)} : {}
            }));
      }

      static async getPrice(product, values, qty, form) {
            const {number, address} = await IbsCards.#getAccount();
            const job = form.toJob(values);
            const ask = (quantity, more) => IbsCards.#getJson("api/v3/pricing/product?" + new URLSearchParams({
                  context: JSON.stringify({organisation_id: number, ...job.context, quantity, sample: "no", ...more})
            }));

            //which turnarounds there are, and when it would leave
            const turnaround = await IbsCards.#getJson("api/v3/products/dispatch/" + [job.context.product_id, job.context.size_id, job.context.colour_id].join("/") + "/standard?" + new URLSearchParams([
                  ["product_id", job.context.product_id], ["colour", job.context.colour_id], ...job.extras.map(({name}) => ["extras[]", name]), ["option", ""], ["discount_code", ""], ["width", job.width], ["height", job.height]
            ]));
            //{next_day: "50.00", 2_days: "25.00", 3_days: "0.00"}: which days they are depends on the stock and the extras, so it goes by what they cost
            const rates = turnaround.options ?? {}, speeds = Object.keys(rates).sort((a, b) => rates[a] - rates[b]);
            const dispatch_option = speeds[values.turnaround || 0] ?? null;
            if(values.turnaround && !dispatch_option) throw new Error("they don't offer that turnaround for this");

            const count = form.countOf(values, qty), nextQty = job.quantities.find(quantity => quantity > qty);
            const [reply, next] = await Promise.all([
                  ask(qty, {dispatch_option, delivery: address ? [{courier_option_id: null, quantity: count, line_1: "", line_2: null, ...address, country: "Australia", branding: false, authorise: true, consolidate: "0", default_address: true}] : []}),
                  nextQty ? ask(nextQty, {dispatch_option, delivery: []}).catch(() => null) : null
            ]);
            //the extras, a rush and the discount (more variations cost less) are all in it
            const itemsOf = reply => reply.subtotal - reply.discount + reply.dispatch;
            const items = itemsOf(reply), {money} = SupplierPicker;
            if(!(reply.print > 0 && items > 0)) throw new Error("their website's answer couldn't be read");

            const courier = reply.couriers?.[0]?.options?.find(option => option.selected);
            const day = text => new Date(text).toLocaleDateString("en-AU", {weekday: "short", day: "numeric", month: "short"});
            return {
                  items,
                  delivery: courier && reply.delivery >= 0 ? reply.delivery : null,
                  courier: courier ? courier.name + " " + courier.service : "",
                  facts: [
                        reply.extras > 0 ? "with " + money(reply.extras) + " of extras" : "",
                        reply.discount > 0 ? money(reply.discount) + " discount taken off" : "",
                        reply.dispatch > 0 ? "with " + money(reply.dispatch) + " for " + dispatch_option.replace("_", " ") + " turnaround" : "",
                        !(reply.dispatch > 0) && turnaround.order_before && turnaround.order_dispatch ? "leaves them " + day(turnaround.order_dispatch) + " if ordered by " + day(turnaround.order_before) + " " + new Date(turnaround.order_before).toLocaleTimeString("en-AU", {hour: "numeric", minute: "2-digit"}) : "",
                        next && itemsOf(next) > 0 ? nextQty + (count !== qty ? " of each" : "") + " would be " + money(itemsOf(next)) : ""
                  ]
            };
      }

      static #signedOut() {
            IbsCards.#account = null;
            return Object.assign(new Error("signed out"), {isSignedOut: true});
      }

      static async #getAccount() {
            if(IbsCards.#account && Date.now() - IbsCards.#account.openedAt < IbsCards.#KEEP_MS) return IbsCards.#account;
            //a page of its own: nothing in it runs. Signed out, it's their login page
            const html = await SupplierPicker.request(IbsCards.#SITE + "member/orders/quick"), page = new DOMParser().parseFromString(html, "text/html");
            const number = page.querySelector('[name="organisation_id"]')?.value;
            if(!number) {
                  if(page.querySelector('input[type="password"]')) throw IbsCards.#signedOut();
                  throw new Error("their page has changed");
            }
            //"8 Example Street, UNDERWOOD QLD, 4119, AUSTRALIA"
            const address = /data-display-address\s*=\s*"[^"]*?,\s*([^,"]+?)\s+(ACT|NSW|NT|QLD|SA|TAS|VIC|WA),\s*(\d{4})\b/.exec(html);
            return IbsCards.#account = {openedAt: Date.now(), number, page, address: address && {suburb: address[1], state: address[2], postcode: address[3]}};
      }

      static #getStock = async id => {
            if(!IbsCards.#stocks.has(id)) {
                  const reply = await IbsCards.#getJson("api/v3/products/id/" + id + "/order_form");
                  const stock = Object.values(reply).flatMap(category => Object.values(category?.types ?? {})).find(type => String(type.id) === id);
                  if(!stock?.sizes || !stock.colours) throw new Error("their website's answer couldn't be read");
                  IbsCards.#stocks.set(id, stock);
            }
            return IbsCards.#stocks.get(id);
      };

      static async #getJson(path) {
            try {
                  return JSON.parse(await SupplierPicker.request(IbsCards.#SITE + path, {headers: {"Accept": "application/json", "X-Requested-With": "XMLHttpRequest"}}));
            } catch(error) {
                  if(error.status === 401) throw IbsCards.#signedOut();
                  if(error.status === 404) throw new Error("they don't have a price for this size and quantity");
                  if(error instanceof SyntaxError) throw new Error("their website's answer couldn't be read");
                  throw error;
            }
      }
}

/**
 * Their order form's choices for one category. Sizes, sides and extras are kept by name, because their numbers are different for each stock.
 */
class IbsForm {
      static #MAX_EXTRAS = 4;
      #stocks;
      #getStock;
      #loaded = new Map();

      /** @param {{id: string, name: string}[]} stocks @param {(id: string) => Promise<object>} getStock */
      constructor(stocks, getStock) {
            this.#stocks = stocks;
            this.#getStock = getStock;
      }

      #stockOf(chosen) {return this.#stocks.some(({id}) => id === chosen.stock) ? chosen.stock : this.#stocks[0].id;}

      load(chosen) {
            const id = this.#stockOf(chosen);
            return this.#loaded.has(id) ? null : this.#getStock(id).then(stock => {this.#loaded.set(id, stock);});
      }

      countOf(values, qty) {return qty * (parseInt(values.versions) || 1);}

      /** in mm: the way round that their name for it has it, "Standard (90 x 55)" */
      sizeOf(values) {
            const size = IbsForm.#sizes(this.#loaded.get(values.stock)).find(({name}) => name === values.size);
            if(IbsForm.#isOpenSize(size)) return {width: parseInt(values.width), height: parseInt(values.height)};
            const named = /(\d+)\s*x\s*(\d+)/.exec(size.name);
            return named ? {width: Number(named[1]), height: Number(named[2])} : {width: parseFloat(size.width), height: parseFloat(size.height)};
      }

      customerLines(values, qty) {
            const versions = parseInt(values.versions) || 1;
            return versions > 1 ? [versions + " variations, " + qty + " of each"] : [];
      }

      static #sizes(stock) {return Object.values(stock.sizes).sort((a, b) => a.sort - b.sort);}
      /** a size of its own has to be typed in */
      static #isOpenSize(size) {return !(parseFloat(size.width) > 0 && parseFloat(size.height) > 0);}

      /** Each extra that's on or off, or a choice. Not the ones that need a number (padding, bundling, numbering): those are for their website */
      static #extras(size) {
            return Object.values(size.extras?.optional ?? {}).sort((a, b) => a.sort - b.sort).flatMap(extra => {
                  const plain = extra.extra.replace(/\s+-\s+(new|existing) block.*$/i, "").replace(/\s*\([^)]*\)/g, "").trim();
                  if(extra.type === "checkbox") return [{id: extra.id, name: extra.extra, option: null, value: extra.name, text: extra.name, customer: plain}];
                  if(extra.type !== "option") return [];
                  //customers don't get measurements (user rule)
                  return (extra.options ?? []).map(option => ({id: extra.id, name: extra.extra, option, value: extra.name + "|" + option, text: extra.name + ": " + option, customer: plain + (/\d\s*(mm|x)/i.test(option) ? "" : ": " + option)}));
            });
      }

      settle(chosen) {
            const shown = [];
            const add = (name, label, options, field = {}) => {
                  const value = options ? options.find(option => option.value === chosen[name])?.value ?? options[0].value : chosen[name] ?? field.first ?? "";
                  shown.push({field: {name, label, options, ...field}, value, options});
                  return value;
            };

            const stock = this.#loaded.get(add("stock", "Stock", this.#stocks.map(({id, name}) => ({value: id, text: name}))));
            const sizes = IbsForm.#sizes(stock), sizeName = add("size", "Size", sizes.map(({name}) => ({
                  value: name, text: name, customer: /^custom/i.test(name) ? "As per measurements supplied by the customer" : name.replace(/\s*\([^)]*\)/g, "")
            })));
            const size = sizes.find(({name}) => name === sizeName);
            if(IbsForm.#isOpenSize(size)) {
                  const longest = Math.max(stock.max_width, stock.max_height) || Infinity, shortest = Math.min(stock.min_width, stock.min_height) || 1;
                  add("width", "Width (mm)", null, {min: shortest, max: longest});
                  add("height", "Height (mm)", null, {min: shortest, max: longest});
            }
            add("colour", "Printed", Object.values(stock.colours).map(({name}) => ({value: name, text: name, customer: name.replace(/^CMYK\s+/i, "")})));
            add("versions", "Variations (quantity of each)", null, {first: "1", min: 1, max: 200, unit: ""});
            add("turnaround", "Turnaround", [{value: "", text: "Standard", customer: ""}, {value: "1", text: "Faster (+25% or so)", customer: ""}, {value: "2", text: "Fastest (+50% or so)", customer: ""}]);

            //one more each time one is picked
            const extras = IbsForm.#extras(size), taken = new Set();
            for(let i = 0; i < IbsForm.#MAX_EXTRAS; i++) {
                  const left = extras.filter(({id}) => !taken.has(id));
                  if(!left.length) break;
                  const value = add("extra" + i, i ? "Another extra" : "Extra", [{value: "", text: "None", customer: ""}, ...left], {customerLabel: "Finishing"});
                  if(!value) break;
                  taken.add(left.find(extra => extra.value === value).id);
            }
            return shown;
      }

      /** What they have to be asked for these choices */
      toJob(values) {
            const stock = this.#loaded.get(values.stock), size = IbsForm.#sizes(stock).find(({name}) => name === values.size);
            const extras = IbsForm.#extras(size).filter(({value}) => Object.keys(values).some(name => name.startsWith("extra") && values[name] === value));
            const isOpen = IbsForm.#isOpenSize(size), width = isOpen ? parseInt(values.width) : size.width, height = isOpen ? parseInt(values.height) : size.height;
            return {
                  context: {
                        product_id: Number(stock.id),
                        size_id: Number(size.id),
                        colour_id: Number(Object.values(stock.colours).find(({name}) => name === values.colour).id),
                        versions: parseInt(values.versions) || 1,
                        ...isOpen ? {width, height} : {},
                        ...extras.length ? {extras: Object.fromEntries(extras.map(({id, option}) => [id, option]))} : {}
                  },
                  width, height,
                  extras,
                  quantities: Object.values(stock.quantities ?? {}).map(Number).sort((a, b) => a - b)
            };
      }
}
