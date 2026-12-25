class SaledProductsMenu extends LHSMenuWindow {
      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
      }

      show() {
            super.show();
            //built on first open, so it adds nothing to the page's startup time
            if(!this.saledProducts) this.saledProducts = new SaledProducts(this.getPage(0));
            this.saledProducts.registerDropListener();
      }

      hide() {
            if(this.saledProducts) this.saledProducts.unregisterDropListener();
            super.hide();
      }
}

/**
 * SA-LED catalogue: search, add as a costed custom part, and check prices.
 * - Catalogue data: External Files/SaledProducts.json (a snapshot, ~840 KB). It's fetched from GitHub when the menu is first opened
 *   (the branch checked out on this computer, then main), not a @resource: Tampermonkey hands every resource to the script on every
 *   page load.
 * - Live prices: SA-LED's public WooCommerce Store API, one small request per product.
 * All prices are ex GST.
 */
class SaledProducts {
      static API_URL = "https://sa-led.com/wp-json/wc/store/v1/products/";
      static CATALOGUE_BASE_URL = "https://raw.githubusercontent.com/Monshi10x/TamperScript/refs/heads/";
      static CATALOGUE_FILE = "/External%20Files/SaledProducts.json";
      static MARKUP_KEY = "saled_markup";
      static BASIS_KEY = "saled_basis";
      static NOTE_SKU = "SA-LED SKU: ";
      static NOTE_ID = "SA-LED ID: ";
      static NOTE_COST = "SA-LED cost: ";
      static NOTE_BASIS = "SA-LED basis: ";
      static PAGE_SIZE = 24;
      static PHOTOS_AT_ONCE = 4;
      /** SA-LED's Cloudflare refuses requests it doesn't trust. After this many refusals with no success, stop asking. */
      static MAX_REFUSALS = 3;

      constructor(parent) {
            this.parent = parent;
            this.draggedProduct = null;
            this.onDrop = null;
            this.isAdding = false;
            this.shownCount = SaledProducts.PAGE_SIZE;
            this.photoRun = 0;
            this.photoRefusals = 0;
            this.photosWork = false;

            this.injectStyles();
            this.loadCatalogue();
      }

      /* --------------------- catalogue --------------------- */

      async loadCatalogue() {
            this.parent.innerHTML = '<div class="sled"><div class="sledStatus">Loading the SA-LED catalogue…</div></div>';
            const failures = [];
            for(const branch of this.getCatalogueBranches()) {
                  try {
                        const url = SaledProducts.CATALOGUE_BASE_URL + branch.split("/").map(encodeURIComponent).join("/") + SaledProducts.CATALOGUE_FILE;
                        const response = await this.request(url);
                        this.setCatalogue(JSON.parse(response.responseText));
                        console.log("[SaledProducts] catalogue loaded from " + branch);
                        return;
                  } catch(error) {
                        console.warn("[SaledProducts] no catalogue from " + branch, error);
                        failures.push(branch + ": " + error.message);
                  }
            }
            this.showFilePicker("Couldn't load the catalogue from GitHub (" + failures.join(", ") + "). Try again, or choose SaledProducts.json from your computer.");
      }

      /** The branch checked out on this computer (local installs only, same source as VersionBadge), then main. */
      getCatalogueBranches() {
            let head = "";
            try {
                  head = GM_getResourceText("Local_GitHead") || "";
            } catch(error) { /*the published header has no Local_* resources*/}
            const current = head.trim().match(/^ref:\s*refs\/heads\/(.+)$/)?.[1];
            return [...new Set([current, "main"].filter(Boolean))];
      }

      setCatalogue(catalogue) {
            if(!Array.isArray(catalogue?.products) || !Array.isArray(catalogue?.partLinks)) throw new Error("not an SA-LED catalogue file");
            this.catalogue = catalogue;
            this.products = catalogue.products;
            this.productsById = new Map(this.products.map((p) => [p.id, p]));
            this.parent.innerHTML = "";
            this.buildUI();
            this.render();
      }

      showFilePicker(message) {
            this.parent.innerHTML = `<div class="sled"><div class="sledStatus">${this.escape(message)}</div><div class="sledBar"><button type="button">Try again</button><input type="file" accept=".json"></div></div>`;
            this.parent.querySelector("button").addEventListener("click", () => this.loadCatalogue());
            this.parent.querySelector("input").addEventListener("change", async (event) => {
                  try {
                        this.setCatalogue(JSON.parse(await event.target.files[0].text()));
                  } catch(error) {
                        this.showFilePicker("That file didn't work: " + error.message);
                  }
            });
      }

      request(url) {
            return new Promise((resolve, reject) => {
                  GM_xmlhttpRequest({
                        method: "GET",
                        url,
                        timeout: 20000,
                        onload: (response) => response.status === 200 ? resolve(response) : reject(new Error("HTTP " + response.status)),
                        onerror: () => reject(new Error("network error")),
                        ontimeout: () => reject(new Error("timed out"))
                  });
            });
      }

      /* --------------------- helpers --------------------- */

      escape(value) {
            return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
      }

      money(value) {
            if(!Number.isFinite(value)) return "N/A";
            return "$" + value.toFixed(value < 2 ? 3 : 2);
      }

      get markup() {
            const value = parseFloat(this.ui.markup.value);
            return Number.isFinite(value) && value > 0 ? value : 2.5;
      }

      hasUnit(product) {
            return product.packQty > 1 && !!product.packUnit;
      }

      /** "pack" = as sold (bag, roll, length). "unit" = per module / metre. */
      getBasis(product) {
            return this.ui.basis.value === "unit" && this.hasUnit(product) ? "unit" : "pack";
      }

      getPackPriceForQty(product, packs, livePrice) {
            //bulk prices only exist in the snapshot, so only trust them while the live base price still matches it
            if(livePrice !== null && Math.abs(livePrice - product.price) > 0.005) return livePrice;
            const tier = product.tiers.filter((t) => packs >= t.min).pop();
            return tier ? tier.price : product.price;
      }

      /** @returns {Promise<{price:number, inStock:boolean}>} */
      async fetchLive(productId) {
            const response = await this.request(SaledProducts.API_URL + productId);
            const data = JSON.parse(response.responseText);
            const price = parseInt(data.prices.price, 10) / Math.pow(10, data.prices.currency_minor_unit);
            if(!(price > 0)) throw new Error("no online price");
            return {price, inStock: data.is_in_stock};
      }

      /** Runs fn over items, two at a time, so SA-LED's slow site isn't hammered. */
      async runPooled(items, fn) {
            let next = 0;
            const worker = async () => {
                  while(next < items.length) {
                        const index = next++;
                        await fn(items[index], index);
                  }
            };
            await Promise.all([worker(), worker()]);
      }

      /* --------------------- UI --------------------- */

      injectStyles() {
            GM_addStyle(`
.sled{padding:12px;font-family:system-ui,Segoe UI,Arial,sans-serif;color:#e8eef6;cursor:default;box-sizing:border-box;}
.sled *{box-sizing:border-box;}
.sledBar{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-bottom:8px;}
.sledBar label{font-size:11px;color:#b5b5b9;display:flex;flex-direction:column;gap:3px;}
.sled input,.sled select{height:34px;margin:0;padding:4px 8px;border-radius:8px;border:1px solid #808086;background:#343437;color:#e8eef6;font-size:13px;}
.sled input[type=checkbox]{height:18px;width:18px;}
.sledSearch{flex:1 1 240px;}.sledSearch input{width:100%;}
.sled button{height:34px;padding:0 12px;border-radius:8px;border:1px solid #5d92f6;background:#245bc2;color:#fff;font-weight:700;cursor:pointer;font-size:12px;}
.sled button:hover{background:#2f6bdc;}.sled button:disabled{opacity:.5;cursor:wait;}
.sledStatus{font-size:12px;color:#b5b5b9;margin:6px 0 10px;}
.sledGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;}
.sledCard{background:#2a2a2d;border:1px solid rgba(255,255,255,.12);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;}
.sledPhoto{height:120px;display:flex;align-items:center;justify-content:center;background:#343437;color:#b5b5b9;font-size:12px;}
.sledPhoto img{width:100%;height:100%;object-fit:contain;background:#fff;}
.sledMore{display:flex;justify-content:center;padding:14px;}
.sledBody{padding:9px;display:flex;flex-direction:column;gap:5px;flex:1;}
.sledName{font-size:12px;font-weight:700;line-height:1.3;}
.sledMeta{font-size:11px;color:#b5b5b9;}
.sledPrice{font-size:15px;font-weight:800;}
.sledOut{color:#ff9b9b;}.sledIn{color:#8fe3a8;}
.sledRow{display:flex;gap:6px;align-items:center;margin-top:auto;}
.sledRow input{width:56px;}.sledRow a{color:#8ab8ff;font-size:12px;}
.sled table{width:100%;border-collapse:collapse;font-size:12px;color:#e8eef6;}
.sled th,.sled td{padding:6px;border-bottom:1px solid rgba(255,255,255,.12);text-align:left;vertical-align:top;}
.sled td.num,.sled th.num{text-align:right;white-space:nowrap;}
.sledUp{color:#ff9b9b;font-weight:700;}.sledDown{color:#8fe3a8;font-weight:700;}`);
      }

      buildUI() {
            const categories = [...new Set(this.products.map((p) => p.category))].sort();
            const root = document.createElement("div");
            root.className = "sled";
            root.innerHTML = `
<div class="sledBar">
  <label class="sledSearch">Search name, item code, specs<input data-ui="query" type="search" placeholder="e.g. 12V 6500K 1.08W, wago, SA 913"></label>
  <label>Category<select data-ui="category"><option value="">All</option>${categories.map((c) => `<option>${this.escape(c)}</option>`).join("")}</select></label>
  <label>In stock only<input data-ui="stock" type="checkbox"></label>
</div>
<div class="sledBar">
  <label>Cost parts by<select data-ui="basis"><option value="pack">Pack / roll / length as sold</option><option value="unit">Single module / metre</option></select></label>
  <label>Markup x<input data-ui="markup" type="number" step="0.1" min="0.1" style="width:80px"></label>
  <label>Add to product no.<input data-ui="productNo" type="number" min="1" placeholder="last" style="width:90px"></label>
  <button type="button" data-ui="checkQuote">Check SA-LED parts on this quote</button>
  <button type="button" data-ui="checkStock">Check CoreBridge part costs</button>
</div>
<div class="sledStatus" data-ui="status"></div>
<div data-ui="results"></div>`;
            this.parent.appendChild(root);
            //Enter is Corebridge's own shortcut for the next step (and saves the quote on Step 3), so keep it in here
            root.addEventListener("keydown", (event) => {if(event.key === "Enter") event.stopPropagation();});
            this.ui = {};
            root.querySelectorAll("[data-ui]").forEach((el) => {this.ui[el.dataset.ui] = el;});

            this.ui.markup.value = GM_getValue(SaledProducts.MARKUP_KEY, 2.5);
            this.ui.basis.value = GM_getValue(SaledProducts.BASIS_KEY, "pack");
            this.ui.markup.addEventListener("change", () => GM_setValue(SaledProducts.MARKUP_KEY, this.markup));
            this.ui.basis.addEventListener("change", () => {GM_setValue(SaledProducts.BASIS_KEY, this.ui.basis.value); this.render();});
            this.ui.query.addEventListener("input", () => {
                  clearTimeout(this.searchTimer);
                  this.searchTimer = setTimeout(() => this.renderFromTop(), 300);
            });
            this.ui.category.addEventListener("change", () => this.renderFromTop());
            this.ui.stock.addEventListener("change", () => this.renderFromTop());
            this.ui.checkQuote.addEventListener("click", () => this.runCheck(() => this.checkQuoteParts()));
            this.ui.checkStock.addEventListener("click", () => this.runCheck(() => this.checkStockParts()));

            //one delegated listener each, rather than several per card
            this.ui.results.addEventListener("click", (event) => {
                  if(event.target.closest("[data-more]")) {
                        this.showMore();
                        return;
                  }
                  const button = event.target.closest("[data-add]");
                  if(!button) return;
                  const product = this.productsById.get(Number(button.dataset.add));
                  const qty = parseFloat(button.closest(".sledCard").querySelector("input").value) || 1;
                  this.addToQuote(product, parseInt(this.ui.productNo.value, 10) || getNumProducts(), qty);
            });
            this.ui.results.addEventListener("dragstart", (event) => {
                  const card = event.target.closest?.("[data-id]");
                  if(!card) return;
                  this.draggedProduct = {product: this.productsById.get(Number(card.dataset.id)), qty: parseFloat(card.querySelector("input").value) || 1};
                  event.dataTransfer.setData("text/plain", "saled-product");
            });
            this.ui.results.addEventListener("dragend", () => {setTimeout(() => {this.draggedProduct = null;}, 500);});
      }

      setStatus(text) {
            this.ui.status.textContent = text;
      }

      getFilteredProducts() {
            const words = this.ui.query.value.toLowerCase().split(/\s+/).filter(Boolean);
            return this.products.filter((p) => {
                  if(this.ui.category.value && p.category !== this.ui.category.value) return false;
                  if(this.ui.stock.checked && !p.inStock) return false;
                  p.searchText ??= [p.sku, p.sku.replace(/\s/g, ""), p.name, p.option, p.category, p.sub, p.cct, p.ip].join(" ").toLowerCase();
                  return words.every((w) => p.searchText.includes(w));
            });
      }

      render() {
            const found = this.getFilteredProducts();
            const shown = found.slice(0, this.shownCount);
            this.setStatus(this.getListStatus(found.length, shown.length));
            this.ui.results.innerHTML = `<div class="sledGrid">${shown.map((p) => this.cardHtml(p)).join("")}</div>${this.moreButtonHtml(found.length)}`;
            this.loadPhotos();
      }

      renderFromTop() {
            this.shownCount = SaledProducts.PAGE_SIZE;
            this.render();
      }

      /** Adds the next cards below the current ones, so typed quantities and loaded photos stay. */
      showMore() {
            const found = this.getFilteredProducts();
            const next = found.slice(this.shownCount, this.shownCount + SaledProducts.PAGE_SIZE);
            this.shownCount += next.length;
            this.ui.results.querySelector(".sledGrid").insertAdjacentHTML("beforeend", next.map((p) => this.cardHtml(p)).join(""));
            this.ui.results.querySelector(".sledMore")?.remove();
            this.ui.results.insertAdjacentHTML("beforeend", this.moreButtonHtml(found.length));
            this.setStatus(this.getListStatus(found.length, this.shownCount));
            this.loadPhotos();
      }

      moreButtonHtml(foundCount) {
            const left = foundCount - this.shownCount;
            return left > 0 ? `<div class="sledMore"><button type="button" data-more>Show ${Math.min(left, SaledProducts.PAGE_SIZE)} more</button></div>` : "";
      }

      getListStatus(foundCount, shownCount) {
            return `${foundCount} product${foundCount === 1 ? "" : "s"}` + (foundCount > shownCount ? `, showing ${shownCount}.` : ".")
                  + ` Catalogue prices from ${this.catalogue.fetchedAt}, ex GST. The live price is fetched when you add a part.`
                  + (this.arePhotosBlocked() ? " SA-LED's website is refusing photos, so they're off until you reload the page." : "");
      }

      /* --------------------- photos --------------------- */

      arePhotosBlocked() {
            return !this.photosWork && this.photoRefusals >= SaledProducts.MAX_REFUSALS;
      }

      /** Loads the waiting photos a few at a time. A newer call (new search) takes over from an older one. */
      async loadPhotos() {
            const run = ++this.photoRun;
            const waiting = [...this.ui.results.querySelectorAll(".sledPhoto[data-src]")];
            const wasBlocked = this.arePhotosBlocked();
            const worker = async () => {
                  while(waiting.length > 0 && run === this.photoRun) {
                        const box = waiting.shift();
                        const image = this.arePhotosBlocked() ? null : await this.loadPhoto(box.dataset.src);
                        box.removeAttribute("data-src");
                        if(image) box.replaceChildren(image);
                        else box.textContent = "No photo";
                  }
            };
            await Promise.all(Array.from({length: SaledProducts.PHOTOS_AT_ONCE}, worker));
            if(run === this.photoRun && !wasBlocked && this.arePhotosBlocked() && this.ui.results.querySelector(".sledGrid")) {
                  this.setStatus(this.getListStatus(this.getFilteredProducts().length, this.ui.results.querySelectorAll(".sledCard").length));
            }
      }

      /** @returns {Promise<HTMLImageElement|null>} null if it couldn't be loaded */
      loadPhoto(url) {
            return new Promise((resolve) => {
                  const image = new Image();
                  image.draggable = false;
                  image.alt = "";
                  image.onload = () => {
                        this.photosWork = true;
                        resolve(image);
                  };
                  image.onerror = () => {
                        this.photoRefusals++;
                        resolve(null);
                  };
                  image.src = url;
            });
      }

      cardHtml(p) {
            const isUnit = this.getBasis(p) === "unit";
            const price = !p.price ? "Price on request" : isUnit ? `${this.money(p.unitPrice)} / ${this.escape(p.packUnit)}` : this.money(p.price);
            const other = !this.hasUnit(p) || !p.price ? "" : isUnit ? `Sold in ${p.packQty} ${this.escape(p.packUnit)} packs at ${this.money(p.price)}` : `${p.packQty} ${this.escape(p.packUnit)} pack = ${this.money(p.unitPrice)} / ${this.escape(p.packUnit)}`;
            const bulk = p.tiers.slice(1).map((t) => `${t.min}+ ${this.money(t.price)}`).join(", ");
            return `<div class="sledCard" data-id="${p.id}" draggable="${p.price ? "true" : "false"}">
<div class="sledPhoto" data-src="${this.escape(p.image)}"></div>
<div class="sledBody">
<div class="sledName">${this.escape(p.name)}</div>
<div class="sledMeta">${this.escape(p.sku)}${p.option ? " · " + this.escape(p.option) : ""}</div>
<div class="sledPrice">${price}</div>
${other ? `<div class="sledMeta">${other}</div>` : ""}${bulk ? `<div class="sledMeta">Bulk: ${bulk}</div>` : ""}
<div class="sledMeta ${p.inStock ? "sledIn" : "sledOut"}">${p.inStock ? "In stock" : "Out of stock"} (${this.escape(this.catalogue.fetchedAt)})</div>
<div class="sledRow"><input type="number" min="1" value="1" title="Qty (${isUnit ? this.escape(p.packUnit) + "s" : "packs"})">${p.price ? `<button type="button" data-add="${p.id}">Add</button>` : ""}<a href="${this.escape(p.url)}" target="_blank" rel="noopener">Open</a></div>
</div></div>`;
      }

      /* --------------------- add to quote --------------------- */

      registerDropListener() {
            this.unregisterDropListener();
            this.onDrop = (event) => {
                  if(!this.draggedProduct || !event?.detail?.productNo) return;
                  const {product, qty} = this.draggedProduct;
                  this.draggedProduct = null;
                  this.addToQuote(product, event.detail.productNo, qty);
            };
            document.addEventListener("dropEvent", this.onDrop);
      }

      unregisterDropListener() {
            if(this.onDrop) document.removeEventListener("dropEvent", this.onDrop);
            this.onDrop = null;
      }

      async addToQuote(product, productNo, qty) {
            if(this.isAdding) return;
            if(!(productNo >= 1 && productNo <= getNumProducts())) {
                  Toast.warn("Product " + productNo + " isn't on this quote. Add a product first.", 5000, {position: "top-right"});
                  return;
            }
            this.isAdding = true;
            try {
                  this.setStatus("Getting the live price for " + product.sku + "…");
                  let live = null;
                  let source = "live price";
                  try {
                        live = await this.fetchLive(product.id);
                  } catch(error) {
                        source = "catalogue price from " + this.catalogue.fetchedAt;
                        Toast.warn("Couldn't get the live SA-LED price (" + error.message + "). Using the " + source + ".", 6000, {position: "top-right"});
                  }
                  const basis = this.getBasis(product);
                  const packs = basis === "unit" ? Math.ceil(qty / product.packQty) : qty;
                  const packPrice = this.getPackPriceForQty(product, packs, live ? live.price : null);
                  const cost = roundNumber(basis === "unit" ? packPrice / product.packQty : packPrice, 4);

                  //same steps as q_AddPart_CostMarkup, but with the notes set before the save so they're stored with the part
                  await AddPart("Custom Item Cost-Markup (Ea)", productNo);
                  const partNo = getNumPartsInProduct(productNo);
                  await setPartVendorCostEa(productNo, partNo, cost);
                  await setPartMarkupEa(productNo, partNo, this.markup);
                  await setPartQty(productNo, partNo, qty);
                  await setPartDescription(productNo, partNo, `${product.name}${product.option ? " - " + product.option : ""} (SA-LED ${product.sku})`);
                  await setPartNotes(productNo, partNo, this.buildPartNotes(product, {basis, cost, source}));
                  await savePart(productNo, partNo);

                  this.setStatus(`Added ${qty} x ${product.sku} to product ${productNo} at ${this.money(cost)} cost (${source}).`);
                  if(live && !live.inStock) Toast.warn(product.sku + " is out of stock at SA-LED right now.", 6000, {position: "top-right"});
                  else Toast.success("Added " + product.sku, 3000, {position: "top-right"});
            } catch(error) {
                  console.error(error);
                  this.setStatus("Couldn't add " + product.sku + ": " + error.message);
                  Toast.warn("Couldn't finish adding " + product.sku + ". Check the part on the quote.", 6000, {position: "top-right"});
            } finally {
                  this.isAdding = false;
            }
      }

      buildPartNotes(product, {basis, cost, source}) {
            return [
                  SaledProducts.NOTE_SKU + product.sku,
                  SaledProducts.NOTE_ID + product.id,
                  SaledProducts.NOTE_COST + cost,
                  SaledProducts.NOTE_BASIS + (basis === "unit" ? "per " + product.packUnit + ", sold in packs of " + product.packQty : "pack as sold"),
                  "Price: ex GST, " + source + ", added " + new Date().toLocaleDateString("en-AU"),
                  product.url
            ].join("\n");
      }

      /* --------------------- price checks --------------------- */

      async runCheck(check) {
            this.ui.checkQuote.disabled = this.ui.checkStock.disabled = true;
            try {
                  await check();
            } catch(error) {
                  console.error(error);
                  this.setStatus("Price check failed: " + error.message);
            } finally {
                  this.ui.checkQuote.disabled = this.ui.checkStock.disabled = false;
            }
      }

      readNote(notes, prefix) {
            const line = notes.split("\n").find((l) => l.startsWith(prefix));
            return line ? line.slice(prefix.length).trim() : null;
      }

      /** Compares SA-LED parts added by this menu with today's SA-LED price. Changes nothing on the quote. */
      async checkQuoteParts() {
            const rows = [];
            for(let productNo = 1; productNo <= getNumProducts(); productNo++) {
                  const parts = getKoPartsInProduct(productNo)[0];
                  parts.forEach((part, index) => {
                        const notes = String(ko.unwrap(part.PartNotes) || "");
                        const id = Number(this.readNote(notes, SaledProducts.NOTE_ID));
                        if(!id) return;
                        const isUnit = (this.readNote(notes, SaledProducts.NOTE_BASIS) || "").startsWith("per ");
                        rows.push({
                              where: `Product ${productNo}, part ${index + 1}`,
                              name: this.readNote(notes, SaledProducts.NOTE_SKU),
                              id, isUnit,
                              qty: parseFloat(ko.unwrap(part.Quantity)) || 1,
                              //the cost on the part itself, in case it was edited after adding
                              cost: parseFloat(ko.unwrap(part.VendorCost)) || parseFloat(this.readNote(notes, SaledProducts.NOTE_COST))
                        });
                  });
            }
            if(rows.length === 0) {
                  this.setStatus("No parts on this quote were added from the SA-LED menu.");
                  this.ui.results.innerHTML = "";
                  return;
            }
            await this.compareAndRender(rows);
      }

      /** Compares CoreBridge's own LED / transformer / wire part costs with SA-LED. Read-only. */
      async checkStockParts() {
            const rows = [];
            await this.runPooled(this.catalogue.partLinks, async (link, index) => {
                  this.setStatus(`Reading CoreBridge part ${index + 1} of ${this.catalogue.partLinks.length}…`);
                  const partView = await getPart_HighDetail(link.partId);
                  //CoreBridge returns short field names: B9 = cost, A4 = sell rate (checked against the parts list, Dec 2026)
                  rows.push({where: link.partName, name: link.sku + (link.confidence === "match" ? "" : " (" + (link.confidence === "likely" ? "likely match" : "please check match") + ")"), id: link.saledId, isUnit: link.basis === "unit", qty: 1, cost: parseFloat(partView?.B9), sell: parseFloat(partView?.A4)});
            });
            await this.compareAndRender(rows);
      }

      async compareAndRender(rows) {
            let done = 0;
            let refusals = 0;
            let anyLoaded = false;
            await this.runPooled(rows, async (row) => {
                  const product = this.productsById.get(row.id);
                  try {
                        if(!product) throw new Error("not in the catalogue file");
                        if(!anyLoaded && refusals >= SaledProducts.MAX_REFUSALS) throw new Error("not checked");
                        const live = await this.fetchLive(row.id);
                        anyLoaded = true;
                        const packs = row.isUnit ? Math.ceil(row.qty / product.packQty) : row.qty;
                        const packPrice = this.getPackPriceForQty(product, packs, live.price);
                        row.now = row.isUnit ? packPrice / product.packQty : packPrice;
                        row.inStock = live.inStock;
                        row.url = product.url;
                  } catch(error) {
                        row.error = error.message;
                        if(error.message === "HTTP 403") refusals++;
                  }
                  this.setStatus(`Checking live SA-LED prices: ${++done} of ${rows.length}…`);
            });

            const change = (row) => row.now && row.cost ? row.now / row.cost - 1 : 0;
            rows.sort((a, b) => change(b) - change(a));
            const changed = rows.filter((row) => Math.abs(change(row)) > 0.02).length;
            const failed = rows.filter((row) => row.error).length;
            const hasSell = rows.some((row) => Number.isFinite(row.sell));
            if(!anyLoaded && refusals > 0) {
                  this.setStatus("SA-LED's website is refusing price checks right now, so nothing was compared. Try again later. Nothing was changed.");
            } else this.setStatus(`${rows.length} parts checked, ${changed} differ by more than 2%` + (failed ? `, ${failed} couldn't be checked` : "") + ". Nothing was changed.");
            this.ui.results.innerHTML = `<table><thead><tr><th>Part</th><th>SA-LED item</th><th class="num">Your cost</th><th class="num">SA-LED now</th><th class="num">Change</th>${hasSell ? '<th class="num">Sell</th><th class="num">Markup now</th>' : ""}<th>Stock</th></tr></thead><tbody>${rows.map((row) => {
                  const percent = change(row) * 100;
                  const style = percent > 2 ? "sledUp" : percent < -2 ? "sledDown" : "";
                  const markup = row.sell / row.now;
                  return `<tr><td>${this.escape(row.where)}</td><td>${row.url ? `<a style="color:#8ab8ff" target="_blank" rel="noopener" href="${this.escape(row.url)}">${this.escape(row.name)}</a>` : this.escape(row.name)}</td><td class="num">${this.money(row.cost)}</td><td class="num">${row.error ? this.escape(row.error) : this.money(row.now)}</td><td class="num ${style}">${row.error ? "" : (percent > 0 ? "+" : "") + percent.toFixed(0) + "%"}</td>${hasSell ? `<td class="num">${this.money(row.sell)}</td><td class="num ${markup < 1 ? "sledUp" : ""}">${row.error ? "" : markup.toFixed(2) + "x"}</td>` : ""}<td>${row.error ? "" : row.inStock ? "In stock" : '<span class="sledOut">Out</span>'}</td></tr>`;
            }).join("")}</tbody></table>`;
      }
}
