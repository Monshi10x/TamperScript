/**
 * Capral's catalogue: filter it, look at a product, and drag one onto a quote product as a part.
 * Fast because (v10.868): every category is asked for at once; the list is saved on this computer (CatalogueCache), so it opens straight away and is then checked against Capral;
 * each product's filter values are worked out once; and only the cards near the screen are made. Capral gives 250 products a page at most, whatever the limit in the address says.
 */
class CapralMenu extends LHSMenuWindow {
      static #LIST_NAME = "capral";
      static #PAGE_SIZE = 250;
      static #MOST_PAGES = 20;
      /** a list checked more recently than this is taken as current */
      static #CURRENT_MS = 10 * 60 * 1000;
      /** cards made at a time */
      static #BATCH = 48;
      static #PREFERRED_ORDER = ["A", "B", "T", "RADIUS", "LENGTH", "WIDTH", "HEIGHT", "COATING", "ALLOY", "TEMPER"];
      static #collator = new Intl.Collator(undefined, {numeric: true, sensitivity: "base"});

      #statusText;
      #productGrid;
      #loadingProgress;
      #loadingProgressFill;
      #loadingProgressText;
      #categoryDropdown;
      #categoryDropdownContainer;
      /** label -> {dropdown, key}: key = the choices it has now, so it's only filled again with others */
      #filterDropdowns = new Map();
      #filterDropdownContainer;
      #isUpdatingFilters = false;
      #draggedEntry;
      #onDrop;

      /** every product: {key, category, product, values: Map of filter label -> value, card} */
      #entries = [];
      /** the ones the filters leave, and how many of them have been put on the page */
      #matches = [];
      #shownCount = 0;
      /** at the end of the cards: coming near it makes the next ones */
      #more;
      #isLoading = false;
      #hasLoaded = false;
      /** while the list is being compared with Capral's */
      #checking = null;
      #failedCategories = [];

      #CAPRAL_CATEGORY_MIN = 25;
      #CAPRAL_CATEGORY_MAX = 40;
      #CAPRAL_ENDPOINT = "https://s1k2jek8fa.execute-api.ap-southeast-2.amazonaws.com/production/internal/v1/product_list";
      #CAPRAL_CATEGORY_LABELS = new Map([
            [25, "Angle"],
            [26, "U Channel"],
            [27, "Tee Section"],
            [28, "Flat Bar"],
            [29, "RHS"],
            [30, "SHS"],
            [31, "Square Solid"],
            [32, "Round Hollow"],
            [33, "Round Solid"],
            [34, "Machining Round Bar"],
            [36, "Sheet"],
            [37, "Plate"],
            [38, "Treadplate"],
            [39, "Specialties"]
      ]);

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
            this.useDarkLook({hasFooter: false});
            this.catchEnter();
            this.container.classList.add("ts-capralmenu");

            this.createGUI();
      }

      show() {
            super.show();
            this.registerDropListener();
            if(this.#hasLoaded) this.#check();
            else this.loadAllCategories();
      }

      hide() {
            if(this.#onDrop) {
                  document.removeEventListener("dropEvent", this.#onDrop);
            }
            super.hide();
      }

      createGUI() {
            const form = this.addDarkForm();

            const filters = MenuCard.add(form, "Filters", "sliders");
            filters.parentElement.classList.add("cp-filters");

            this.#categoryDropdownContainer = document.createElement("div");
            this.#categoryDropdownContainer.className = "cp-category";
            filters.append(this.#categoryDropdownContainer);
            this.#categoryDropdown = new TDropdown({
                  label: "Category",
                  options: [{label: "All categories (loading…)", value: "all", img: ""}],
                  defaultValue: "all",
                  parent: this.#categoryDropdownContainer,
                  onChange: () => this.applyFilter()
            });
            this.setCategoryDropdownDisabled(true);

            this.#filterDropdownContainer = document.createElement("div");
            this.#filterDropdownContainer.className = "cp-dropdowns";
            filters.append(this.#filterDropdownContainer);

            const bottomRow = document.createElement("div");
            bottomRow.className = "cp-status";
            this.#statusText = document.createElement("span");
            this.#statusText.textContent = "Load Capral products to begin.";
            const [resetButton, reloadButton] = ["Reset filters", "Reload"].map(text => {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "ld-smallbtn";
                  button.textContent = text;
                  return button;
            });
            resetButton.addEventListener("click", () => this.resetFilters());
            reloadButton.title = "Ask Capral for the list again";
            reloadButton.addEventListener("click", () => this.#hasLoaded ? this.#check({isForced: true}) : this.loadAllCategories());
            bottomRow.append(this.#statusText, resetButton, reloadButton);

            this.#loadingProgress = document.createElement("div");
            this.#loadingProgress.className = "cp-progress";
            this.#loadingProgress.hidden = true;
            this.#loadingProgress.innerHTML = "<span></span><div><i></i></div>";
            this.#loadingProgressText = this.#loadingProgress.querySelector("span");
            this.#loadingProgressFill = this.#loadingProgress.querySelector("i");
            filters.append(bottomRow, this.#loadingProgress);

            this.#productGrid = document.createElement("div");
            this.#productGrid.className = "cp-grid";
            this.#more = document.createElement("div");
            this.#more.className = "cp-more";
            form.append(this.#productGrid, this.#more);
            new IntersectionObserver(([{isIntersecting}]) => {if(isIntersecting) this.#showMore();}, {root: this.getPage(0), rootMargin: "900px 0px"}).observe(this.#more);
      }

      // ----- loading -----

      /** From this computer if it's saved here, and then checked against Capral. Otherwise from Capral, showing each category as it comes */
      async loadAllCategories() {
            if(this.#isLoading) return;
            this.#isLoading = true;
            try {
                  //the same download is used for checking later, when a part of the list mustn't take the place of all of it
                  const list = await CatalogueCache.get(CapralMenu.#LIST_NAME, () => this.#download(this.#isLoading ? {onCategory: (categories) => this.#useCategories(categories)} : {}), {
                        onChange: (changed) => this.#useCategories(changed),
                        isComplete: () => !this.#failedCategories.length
                  });
                  this.#useCategories(list);
                  this.#hasLoaded = this.#entries.length > 0 && CatalogueCache.getCheckedAt(CapralMenu.#LIST_NAME) > 0;
            } finally {
                  this.#isLoading = false;
                  this.showLoadingProgress(false);
                  this.setCategoryDropdownDisabled(!this.#entries.length);
            }
            this.#showStatus();
            if(this.#hasLoaded) this.#check();
      }

      /** Compares the list with Capral's, if that hasn't been done lately. @returns {Promise<void>} */
      #check({isForced = false} = {}) {
            const age = Date.now() - CatalogueCache.getCheckedAt(CapralMenu.#LIST_NAME);
            if(!this.#checking && (isForced || age > CapralMenu.#CURRENT_MS)) {
                  this.#checking = CatalogueCache.recheck(CapralMenu.#LIST_NAME, {ifOlderThanMs: 0}).finally(() => {
                        this.#checking = null;
                        this.#showStatus();
                  });
                  this.#showStatus();
            }
            return this.#checking ?? Promise.resolve();
      }

      get #isCurrent() {return Date.now() - CatalogueCache.getCheckedAt(CapralMenu.#LIST_NAME) < 60 * 60 * 1000;}

      /**
       * @param {{onCategory?: (categories: object[]) => void}} [options] told what there is so far, after each category
       * @returns {Promise<{category: number, image: string|null, products: object[]}[]>} the categories that have products, in order. #failedCategories says which couldn't be read
       */
      async #download({onCategory} = {}) {
            const numbers = Array.from({length: this.#CAPRAL_CATEGORY_MAX - this.#CAPRAL_CATEGORY_MIN + 1}, (_, i) => this.#CAPRAL_CATEGORY_MIN + i), found = new Map(), failed = [];
            const inOrder = () => numbers.filter(number => found.get(number)?.products.length).map(number => found.get(number));
            let done = 0;
            if(onCategory) this.showLoadingProgress(true);
            await Promise.all(numbers.map(async (number) => {
                  try {
                        found.set(number, await this.fetchCategory(number));
                  } catch(error) {
                        console.error("Capral fetch error for category " + number, error);
                        failed.push(number);
                  }
                  done++;
                  if(!onCategory) return;
                  this.updateLoadingProgress(done, numbers.length);
                  onCategory(inOrder());
            }));
            this.#failedCategories = failed.sort((a, b) => a - b);
            return inOrder();
      }

      /** One category, however many pages it takes. Throws if Capral doesn't answer */
      async fetchCategory(category) {
            const products = [];
            let image = null;
            for(let page = 1; page <= CapralMenu.#MOST_PAGES; page++) {
                  const response = await fetch(this.#CAPRAL_ENDPOINT + "?include=variants,custom_fields&limit=" + CapralMenu.#PAGE_SIZE + "&page=" + page + "&category=" + category + "&group_id=2670", {
                        method: "GET", mode: "cors", credentials: "omit", headers: {"Accept": "application/json"}
                  });
                  if(!response.ok) throw new Error("HTTP " + response.status);
                  const data = await response.json(), found = this.extractProducts(data);
                  image ??= this.extractCategoryImage(data);
                  products.push(...found);
                  if(found.length < CapralMenu.#PAGE_SIZE) break;
            }
            return {category, image: image || this.extractCategoryImageFromProducts(products), products: products.map(product => this.#slim(product))};
      }

      /** What's used of a product. Capral's own is about 13 kB, mostly settings of its web shop */
      #slim({id, name, title, description, sku, type, product_type, category, custom_fields, variants, ...rest}) {
            return {
                  id, name, title, description, sku, type: type || product_type, category, image: this.extractImageUrl({custom_fields, variants, ...rest}),
                  custom_fields: (Array.isArray(custom_fields) ? custom_fields : []).map(({name: field, value}) => ({name: field, value})),
                  variants: (Array.isArray(variants) ? variants : []).map(({sku: code, price}) => ({sku: code, price}))
            };
      }

      /** Shows a list, keeping the filters and the place it's scrolled to */
      #useCategories(categories) {
            this.#entries = categories.flatMap(({category, products}) => products.map(product => ({
                  key: category + "/" + product.id, category: String(category), product, values: new Map(this.getDimensionPairs(product).map(({label, value}) => [label, value])), card: null
            })));
            this.#categoryDropdown.setOptions([{label: "All categories", value: "all", img: ""}, ...categories.map(({category, image, products}) => ({
                  label: this.#categoryName(category) + " (" + products.length + ")", value: String(category), img: image || ""
            }))]);
            this.applyFilter({isSamePlace: true});
      }

      #categoryName(category) {return this.#CAPRAL_CATEGORY_LABELS.get(Number(category)) || "Category " + category;}

      #showStatus() {
            const total = this.#entries.length, failed = this.#failedCategories, checkedAt = CatalogueCache.getCheckedAt(CapralMenu.#LIST_NAME);
            if(!total) return this.updateStatus(this.#isLoading ? "Loading from Capral…" : "No Capral products were returned. Check your connection or try again" + (failed.length ? " (failed categories: " + failed.join(", ") + ")" : "") + ".");
            const count = this.#matches.length === total ? total + " products" : this.#matches.length + " of " + total + " products", mins = Math.round((Date.now() - checkedAt) / 60000);
            const age = mins < 2 ? "just now" : mins < 90 ? mins + " min ago" : new Date(checkedAt).toLocaleString("en-AU", {day: "numeric", month: "short", hour: "numeric", minute: "2-digit"});
            this.updateStatus(count + (this.#isLoading ? " so far…" : this.#checking ? ". Checking Capral's current prices…" : checkedAt ? ". Prices checked " + age + "." : ".")
                  + (failed.length && !this.#isLoading && !this.#checking ? " Couldn't load " + (failed.length > 4 ? failed.length + " categories" : failed.map(number => this.#categoryName(number)).join(", ")) + "." : ""));
      }

      setCategoryDropdownDisabled(disabled) {
            this.#categoryDropdown.element.style.pointerEvents = disabled ? "none" : "auto";
            this.#categoryDropdown.element.style.opacity = disabled ? "0.6" : "1";
      }

      updateStatus(text) {
            setTextIfChanged(this.#statusText, text);
      }

      extractProducts(apiResponse) {
            if(!apiResponse) return [];
            const directArray = Array.isArray(apiResponse) ? apiResponse : null;
            if(directArray) return directArray;

            const dataField = apiResponse.data ?? apiResponse.results ?? apiResponse.products;
            if(Array.isArray(dataField)) return dataField;
            if(Array.isArray(dataField?.data)) return dataField.data;
            return [];
      }

      extractCategoryImage(apiResponse) {
            if(!apiResponse) return null;
            const category = apiResponse.category ?? apiResponse.category_data ?? apiResponse.categoryInfo;
            const candidates = [
                  category?.image_url,
                  category?.image,
                  category?.image?.url,
                  category?.image?.src,
                  apiResponse.category_image,
                  apiResponse.image,
                  apiResponse.image_url,
                  apiResponse.images?.[0]?.src,
                  apiResponse.images?.[0]?.url
            ];
            return candidates.find((value) => typeof value === "string" && value.length > 0) || null;
      }

      extractCategoryImageFromProducts(products) {
            if(!Array.isArray(products)) return null;
            for(const product of products) {
                  const imageUrl = this.extractImageUrl(product);
                  if(this.isNonEmptyString(imageUrl)) return imageUrl;
            }
            return null;
      }

      // ----- the cards -----

      /** The filters' products, from the first again. @param {{isSamePlace?: boolean}} [options] isSamePlace = with as many of them made as there were */
      #showMatches({isSamePlace = false} = {}) {
            const count = Math.max(CapralMenu.#BATCH, isSamePlace ? this.#shownCount : 0);
            this.#shownCount = Math.min(count, this.#matches.length);
            this.#productGrid.replaceChildren(...this.#matches.slice(0, this.#shownCount).map(entry => entry.card ??= this.#makeCard(entry)));
            this.#more.hidden = this.#shownCount >= this.#matches.length;
            if(!isSamePlace) this.getPage(0).scrollTop = 0;
      }

      #showMore() {
            if(this.#shownCount >= this.#matches.length) return;
            const next = this.#matches.slice(this.#shownCount, this.#shownCount + CapralMenu.#BATCH);
            this.#productGrid.append(...next.map(entry => entry.card ??= this.#makeCard(entry)));
            this.#shownCount += next.length;
            //hidden and shown again, or the observer wouldn't say anything while it stays in reach
            this.#more.hidden = true;
            if(this.#shownCount < this.#matches.length) requestAnimationFrame(() => {this.#more.hidden = this.#shownCount >= this.#matches.length;});
      }

      #makeCard(entry) {
            const {product, category} = entry, card = document.createElement("div");
            card.className = "cp-card";
            card.dataset.category = category;
            if(product.image) card.append(this.createCardImage(product.image, product.name || product.title || "Capral product image"));

            const add = (parent, className, text) => {
                  const element = document.createElement("div");
                  element.className = className;
                  if(text) element.textContent = text;
                  parent.append(element);
                  return element;
            };
            const head = add(card, "cp-cardhead");
            add(head, "cp-title", product.description || "N/A");
            const dragButton = document.createElement("button");
            dragButton.type = "button";
            dragButton.className = "ld-smallbtn cp-drag";
            dragButton.title = "Drag onto a product to add it as a part";
            dragButton.innerHTML = MenuCard.iconHtml("grip") + "Drag";
            dragButton.draggable = true;
            dragButton.addEventListener("dragstart", (event) => {
                  this.#draggedEntry = entry;
                  if(event.dataTransfer) {
                        event.dataTransfer.setData("text/plain", "capral-product");
                  }
            });
            head.append(dragButton);
            add(card, "cp-name", product.name || product.title || "Unnamed product");

            const dimensionPills = this.createDimensionPills(product);
            if(dimensionPills) card.append(dimensionPills);

            const variantPrices = this.extractVariantPrices(product);
            add(card, "cp-price", "Cost: " + (variantPrices.length ? this.formatPrices(variantPrices) : "N/A"));
            add(card, "cp-badge", "Category " + category);
            card.addEventListener("click", () => this.showProductModal(product, category));
            return card;
      }

      extractVariantPrices(product) {
            if(!product || !Array.isArray(product.variants)) return [];
            const priceSet = new Set();
            for(const variant of product.variants) {
                  if(variant && typeof variant.price === "number") {
                        priceSet.add(variant.price);
                  }
            }
            return Array.from(priceSet.values()).sort((a, b) => a - b);
      }

      formatPrices(values) {
            return values.map((value) => "$" + Number(value).toFixed(2)).join(" | ");
      }

      showProductModal(product, category) {
            const {body} = LHSMenuWindow.openPopUp({
                  title: product.name || "Product",
                  path: "Capral / Category " + category,
                  html: '<dl class="lp-list"></dl><pre></pre>',
                  buttons: [{text: "Close"}]
            });

            const imageUrl = product.image;
            if(imageUrl) body.querySelector(".lp-content").prepend(this.createCardImage(imageUrl, product.name || product.title || "Capral product image"));

            const variantPrices = this.extractVariantPrices(product);
            const list = body.querySelector("dl");
            Object.entries({
                  Name: product.name || "N/A",
                  Type: product.type || product.product_type || "N/A",
                  Category: category,
                  Cost: variantPrices.length ? this.formatPrices(variantPrices) : "N/A",
                  SKU: product.sku || (product.variants && product.variants[0] ? product.variants[0].sku || "N/A" : "N/A")
            }).forEach(([label, text]) => {
                  const term = document.createElement("dt"), detail = document.createElement("dd");
                  term.textContent = label;
                  detail.textContent = text;
                  list.append(term, detail);
            });
            body.querySelector("pre").textContent = JSON.stringify(product, null, 2);
      }

      extractImageUrl(product) {
            if(!product) return null;
            const productImage = this.extractImageUrlFromFields(product.custom_fields);
            if(this.isValidImageUrl(productImage)) return productImage;
            if(Array.isArray(product.variants)) {
                  for(const variant of product.variants) {
                        const variantImage = this.extractImageUrlFromFields(variant?.custom_fields);
                        if(this.isValidImageUrl(variantImage)) return variantImage;
                  }
            }
            return null;
      }

      extractImageUrlFromFields(customFields) {
            if(!Array.isArray(customFields)) return null;
            const imageField = customFields.find((field) => field?.name === "Google_Merchant_Image_2_URL");
            if(!imageField || !imageField.value) return null;
            return typeof imageField.value === "string" ? imageField.value.trim() : imageField.value;
      }

      isNonEmptyString(value) {
            return typeof value === "string" && value.trim().length > 0;
      }

      isValidImageUrl(value) {
            if(!this.isNonEmptyString(value)) return false;
            if(value.trim().toUpperCase() === "NONE") return false;
            return true;
      }

      createDimensionPills(product) {
            if(!product || !Array.isArray(product.custom_fields)) return null;
            const dimensionFields = product.custom_fields.filter((field) => {
                  if(!field?.name) return false;
                  if(!(field.name === "LENGTH" || field.name.startsWith("DIMENSION_") || field.name === "COATING_DESC" || field.name === "WIDTH" || field.name === "HEIGHT" || field.name === "ALLOY" || field.name === "TEMPER")) return false;
                  return this.isValidDimensionValue(field.value);
            });

            if(dimensionFields.length === 0) return null;

            const preferredOrder = ["A", "B", "T", "RADIUS", "LENGTH", "WIDTH", "HEIGHT", "COATING_DESC", "ALLOY", "TEMPER"];
            dimensionFields.sort((a, b) => {
                  const aLabel = this.getDimensionLabel(a.name);
                  const bLabel = this.getDimensionLabel(b.name);
                  const aIndex = preferredOrder.indexOf(aLabel);
                  const bIndex = preferredOrder.indexOf(bLabel);
                  if(aIndex !== -1 || bIndex !== -1) {
                        if(aIndex === -1) return 1;
                        if(bIndex === -1) return -1;
                        return aIndex - bIndex;
                  }
                  return aLabel.localeCompare(bLabel);
            });

            const wrapper = document.createElement("div");
            wrapper.className = "cp-pills";

            for(const field of dimensionFields) {
                  const labelText = this.getDimensionLabel(field.name);
                  const isPrimary = ["A", "B", "T", "RADIUS", "LENGTH", "WIDTH", "HEIGHT", "COATING_DESC"].includes(labelText);
                  const pill = document.createElement("div");
                  pill.className = "cp-pill" + (isPrimary ? " cp-main" : "");

                  const label = document.createElement("span");
                  label.innerText = labelText;

                  const value = document.createElement("strong");
                  value.innerText = this.formatDimensionValue(field.value);

                  pill.appendChild(label);
                  pill.appendChild(value);
                  wrapper.appendChild(pill);
            }

            return wrapper;
      }

      isValidDimensionValue(value) {
            if(value === null || value === undefined) return false;
            if(typeof value === "number") return value !== 0;
            const trimmed = String(value).trim();
            if(trimmed.length === 0) return false;
            if(trimmed.toUpperCase() === "NONE") return false;
            const numeric = Number(trimmed);
            if(!Number.isNaN(numeric) && numeric === 0) return false;
            if(trimmed === "0.00") return false;
            return true;
      }

      formatDimensionValue(value) {
            if(value === null || value === undefined) return "";
            const numeric = Number(value);
            if(!Number.isNaN(numeric)) {
                  return numeric.toString();
            }
            const trimmed = String(value).trim();
            if(trimmed.includes(".")) {
                  const parsed = Number(trimmed);
                  if(!Number.isNaN(parsed)) return parsed.toString();
                  return trimmed.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
            }
            return trimmed;
      }

      getDimensionLabel(fieldName) {
            if(!fieldName) return "";
            if(fieldName === "LENGTH") return "LENGTH";
            if(fieldName === "WIDTH") return "WIDTH";
            if(fieldName === "HEIGHT") return "HEIGHT";
            if(fieldName === "COATING_DESC") return "COATING";
            if(fieldName === "ALLOY") return "ALLOY";
            if(fieldName === "TEMPER") return "TEMPER";
            if(fieldName.startsWith("DIMENSION_")) {
                  return fieldName.replace("DIMENSION_", "");
            }
            return fieldName;
      }

      // ----- the filters -----

      resetFilters() {
            this.#isUpdatingFilters = true;
            this.#filterDropdowns.forEach(({dropdown}) => dropdown.setValue(""));
            this.#isUpdatingFilters = false;
            this.applyFilter();
      }

      /** Shows what the category and filters leave, and offers each filter only the values that would leave something. @param {{isSamePlace?: boolean}} [options] see #showMatches */
      applyFilter(options) {
            //a dropdown also calls this as it's being made
            if(this.#isUpdatingFilters || !this.#productGrid) return;
            const category = this.#categoryDropdown?.getValue() || "all", inCategory = category === "all" ? this.#entries : this.#entries.filter(entry => entry.category === category);
            const labels = CapralMenu.#sortLabels(new Set(inCategory.flatMap(({values}) => [...values.keys()])));
            let chosen = new Map([...this.#filterDropdowns].map(([label, {dropdown}]) => [label, dropdown.getValue()]).filter(([label, value]) => value && labels.includes(label)));
            let {matches, choices} = CapralMenu.#filter(inCategory, chosen, labels);
            //another category may not have a value that was chosen
            while([...chosen].some(([label, value]) => !choices.get(label).has(value))) {
                  chosen = new Map([...chosen].filter(([label, value]) => choices.get(label).has(value)));
                  ({matches, choices} = CapralMenu.#filter(inCategory, chosen, labels));
            }
            this.#matches = matches;
            this.#fillFilters(labels, choices, chosen);
            this.#showMatches(options);
            this.#showStatus();
      }

      /**
       * One pass over the products. One that every filter lets through counts for every filter's choices; one that only a single filter stops, for that filter's
       * @returns {{matches: object[], choices: Map<string, Set<string>>}}
       */
      static #filter(entries, chosen, labels) {
            const matches = [], choices = new Map(labels.map(label => [label, new Set()])), wanted = [...chosen];
            for(const entry of entries) {
                  let stopped = 0, stoppedBy = null;
                  for(const [label, value] of wanted) {
                        if(entry.values.get(label) === value) continue;
                        stoppedBy = label;
                        if(++stopped > 1) break;
                  }
                  if(stopped > 1) continue;
                  if(stopped) {
                        if(entry.values.has(stoppedBy)) choices.get(stoppedBy).add(entry.values.get(stoppedBy));
                        continue;
                  }
                  matches.push(entry);
                  for(const [label, value] of entry.values) choices.get(label).add(value);
            }
            return {matches, choices};
      }

      /** a dropdown for each label. They're kept, and only given other choices when those have changed */
      #fillFilters(labels, choices, chosen) {
            this.#isUpdatingFilters = true;
            for(const label of labels) {
                  if(!this.#filterDropdowns.has(label)) this.#filterDropdowns.set(label, {dropdown: new TDropdown({label, options: [], defaultValue: "", onChange: () => this.applyFilter()}), key: ""});
                  const filter = this.#filterDropdowns.get(label), values = [...choices.get(label)].sort(CapralMenu.#collator.compare), key = values.join("|");
                  if(filter.key !== key) {
                        filter.key = key;
                        filter.dropdown.setOptions(values.map(value => ({label: value, value, img: ""})));
                  }
                  if(filter.dropdown.getValue() !== (chosen.get(label) ?? "")) filter.dropdown.setValue(chosen.get(label) ?? "");
            }
            const elements = labels.map(label => this.#filterDropdowns.get(label).dropdown.element), now = this.#filterDropdownContainer.children;
            if(now.length !== elements.length || elements.some((element, i) => element !== now[i])) this.#filterDropdownContainer.replaceChildren(...elements);
            this.#filterDropdowns.forEach(({dropdown}, label) => {if(!labels.includes(label) && dropdown.getValue()) dropdown.setValue("");});
            this.#isUpdatingFilters = false;
      }

      static #sortLabels(labels) {
            const place = label => (CapralMenu.#PREFERRED_ORDER.indexOf(label) + 1) || 100;
            return [...labels].sort((a, b) => place(a) - place(b) || CapralMenu.#collator.compare(a, b));
      }

      getDimensionPairs(product) {
            if(!product || !Array.isArray(product.custom_fields)) return [];
            const pairs = [];
            for(const field of product.custom_fields) {
                  if(!field?.name) continue;
                  if(!(field.name === "LENGTH" || field.name.startsWith("DIMENSION_") || field.name === "COATING_DESC" || field.name === "WIDTH" || field.name === "HEIGHT" || field.name === "ALLOY" || field.name === "TEMPER")) continue;
                  if(!this.isValidDimensionValue(field.value)) continue;
                  const label = this.getDimensionLabel(field.name);
                  const value = this.formatDimensionValue(field.value);
                  if(label && value) pairs.push({label: label, value: value});
            }
            return pairs;
      }

      createCardImage(url, altText) {
            const image = document.createElement("img");
            image.loading = "lazy";
            image.decoding = "async";
            image.className = "cp-image";
            image.alt = altText;
            image.src = url;
            return image;
      }

      registerDropListener() {
            if(this.#onDrop) {
                  document.removeEventListener("dropEvent", this.#onDrop);
            }
            this.#onDrop = async (event) => {
                  if(!this.#draggedEntry || !event?.detail?.productNo) return;
                  const productNo = event.detail.productNo, {key, product: dragged} = this.#draggedEntry;
                  this.#draggedEntry = null;
                  //the saved list's price could be an old one
                  if(this.#hasLoaded && !this.#isCurrent) this.#check({isForced: true});
                  if(this.#checking) {
                        Toast.notify("Checking Capral's current price first…", 3000, {position: "top-right"});
                        await this.#checking;
                  }
                  const product = this.#entries.find(entry => entry.key === key)?.product ?? dragged;
                  if(this.#hasLoaded && !this.#isCurrent) Toast.warn("Capral's current price couldn't be checked, so " + (product.description || product.name) + " went on at the last one saved here. Check it before the quote goes out.", 10000, {position: "top-right"});
                  const cost = this.getDraggedProductCost(product);
                  const description = this.getDraggedProductDescription(product);
                  const partNo = getNumPartsInProduct(productNo);
                  const createdPartNo = await q_AddPart_CostMarkup(productNo, partNo, true, false, 1, cost, 2.5, description);
                  await setPartNotes(productNo, createdPartNo, this.buildPartNotes(product));
            };
            document.addEventListener("dropEvent", this.#onDrop);
      }

      getDraggedProductCost(product) {
            const prices = this.extractVariantPrices(product);
            if(prices.length > 0) return prices[0];
            return 0;
      }

      getDraggedProductDescription(product) {
            const base = product.description || product.name || product.title || "Capral Item";
            return base.includes("(Capral)") ? base : base + " (Capral)";
      }

      showLoadingProgress(isLoading) {
            this.updateLoadingProgress(0, 1);
            this.#loadingProgress.hidden = !isLoading;
      }

      updateLoadingProgress(current, total) {
            if(!this.#loadingProgressFill || !this.#loadingProgressText) return;
            const safeTotal = total || 1;
            const percent = Math.round((current / safeTotal) * 100);
            this.#loadingProgressFill.style.width = percent + "%";
            this.#loadingProgressText.innerText = "Loaded " + current + " of " + safeTotal + " categories";
      }

      buildPartNotes(product) {
            const sku = this.getProductSku(product);
            const prices = this.extractVariantPrices(product);
            const dimensions = this.getDimensionPairs(product);
            const dimensionText = dimensions.length
                  ? dimensions.map((pair) => pair.label + ": " + pair.value).join(", ")
                  : "N/A";
            const priceText = prices.length ? this.formatPrices(prices) : "N/A";
            return [
                  "Name: " + (product.name || product.title || "N/A"),
                  "Description: " + (product.description || "N/A"),
                  "SKU: " + (sku || "N/A"),
                  "Cost: " + priceText,
                  "Category: " + (product.category || "N/A"),
                  "Dimensions: " + dimensionText
            ].join("\n");
      }

      getProductSku(product) {
            if(product?.sku) return product.sku;
            if(Array.isArray(product?.variants)) {
                  const variantWithSku = product.variants.find((variant) => variant?.sku);
                  if(variantWithSku) return variantWithSku.sku;
            }
            return null;
      }
}
