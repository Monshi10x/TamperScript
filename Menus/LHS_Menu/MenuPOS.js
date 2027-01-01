class MenuPOS extends LHSMenuWindow {
      static #BY_HAND = "by hand";
      static #CUSTOM = "Custom"; //the type for anything else: its own name, size, description and link
      /** what suppliers give live prices for */
      static #supplierProducts() {
            return [EasySigns, IbsCards].flatMap(supplier => supplier.PRODUCTS.map(product => ({...product, supplier, key: supplier.NAME + " - " + product.name})));
      }
      /** our own drawings, 120 x 78 */
      static #PICTURES = {
            "Business Cards": '<g stroke="#9aa6b8"><rect x="40" y="13" width="62" height="36" rx="3" fill="#245bc2" transform="rotate(8 71 31)"/><rect x="18" y="29" width="62" height="36" rx="3" fill="#fff"/></g><circle cx="31" cy="42" r="6" fill="#d33d47"/><path d="M43 39h27M43 45h19M25 56h36" stroke="#56647a" stroke-width="2.6"/>',
            "Flyers": '<g stroke="#9aa6b8"><rect x="58" y="9" width="40" height="57" rx="2" fill="#f0a92e" transform="rotate(7 78 38)"/><rect x="25" y="10" width="42" height="59" rx="2" fill="#fff"/></g><path d="M29 14h34v22H29z" fill="#2f9e5b"/><path d="m29 36 11-12 8 8 5-5 10 9z" fill="#1d6f3e"/><path d="M30 43h32M30 49h32M30 55h32M30 61h20" stroke="#56647a" stroke-width="2.2"/>',
            "Corflute - Direct Print": '<path d="M37 46v28M83 46v28" stroke="#8a5a2b" stroke-width="5"/><path d="M14 9h92v43H14z" fill="#fff" stroke="#9aa6b8"/><path d="M14 52h92v5H14z" fill="#dfe5ee" stroke="#9aa6b8"/><path d="M20 52v5M26 52v5M32 52v5M38 52v5M44 52v5M50 52v5M56 52v5M62 52v5M68 52v5M74 52v5M80 52v5M86 52v5M92 52v5M98 52v5" stroke="#9aa6b8"/><path d="M19 14h82v14H19z" fill="#d33d47"/><path d="M27 21h66" stroke="#fff" stroke-width="4"/><path d="M27 36h66M27 44h44" stroke="#56647a" stroke-width="3"/>',
            "Flags": '<g stroke="#39414f" stroke-width="2"><path d="M21 73V24M53 73V14M88 73V10" /><path d="M14 73h14M46 73h14M81 73h14" stroke-width="3"/></g><path d="M21 60C20 30 22 6 33 6c14 0 12 22-12 54z" fill="#245bc2"/><path d="M53 59V16c0-10 20-12 22 0v43z" fill="#2f9e5b"/><path d="M88 10h22v49H88z" fill="#d33d47"/><path d="M27 20c4-4 8 2 4 9M59 24h10M59 32h10M94 21h10M94 29h10M94 37h10" stroke="#fff" stroke-width="3"/>',
            "Vinyl Banners": '<path d="M9 8v64M111 8v64" stroke="#8b95a5" stroke-width="5"/><path d="m11 16 10 6M109 16l-10 6M11 62l10-6M109 62l-10-6" stroke="#39414f" stroke-width="1.6"/><path d="M18 19q42 5 84 0v40q-42 5-84 0z" fill="#245bc2"/><path d="M34 34h52" stroke="#fff" stroke-width="6"/><path d="M42 46h36" stroke="#f0a92e" stroke-width="4"/><g fill="#eef2f8" stroke="#39414f"><circle cx="22" cy="23" r="2"/><circle cx="98" cy="23" r="2"/><circle cx="22" cy="56" r="2"/><circle cx="98" cy="56" r="2"/></g>',
            "Snap Frames": '<path d="M35 5h50v68H35z" fill="#aab4c3" stroke="#6b7789"/><path d="m35 5 7 7M85 5l-7 7M35 73l7-7M85 73l-7-7" stroke="#6b7789"/><path d="M42 12h36v54H42z" fill="#fff" stroke="#6b7789"/><path d="M46 16h28v24H46z" fill="#f0a92e"/><circle cx="60" cy="28" r="7" fill="#d33d47"/><path d="M47 47h26M47 53h26M47 59h16" stroke="#56647a" stroke-width="2.6"/>',
            "Custom": '<path d="m60 8 34 15v33L60 72 26 56V23z" fill="#c99a66" stroke="#8a5a2b"/><path d="m26 23 34 15 34-15M60 38v34" stroke="#8a5a2b"/><path d="m43 15.500 34 15v10l-7-3v-4L36 18.500z" fill="#f0d9bd"/><circle cx="92" cy="57" r="16" fill="#245bc2" stroke="#fff" stroke-width="3"/><path d="M92 49v16M84 57h16" stroke="#fff" stroke-width="4"/>'
      };
      static #pictureOf(type) {
            return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 78" fill="none"><rect width="120" height="78" fill="#eef2f8"/>' + MenuPOS.#PICTURES[type] + "</svg>");
      }

      //VARIABLES

      //FIELDS
      #f_qty;
      #f_costForQty;
      #f_freight;
      #f_supplier;
      #supplierPrice; //SupplierPicker
      #supplierBox;
      #handCard; //for what isn't picked from a supplier's own choices
      #f_typeDropdown;
      #f_gsmDropdown;
      #f_dimensions;
      #f_width;
      #f_height;
      #f_finishDropdown;
      #f_extras;
      #f_isPanelProduct;
      #f_thickness;
      #f_markup;
      #f_freightMarkup;
      #f_sides;
      #isRestoring = false;
      #customCard;
      #f_customName;
      #f_customWidth;
      #f_customHeight;
      #f_customUrl;
      #f_customDescription;
      #artwork;

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
            this.useDarkLook();
            this.catchEnter();
            this.container.classList.add("ts-posmenu");

            this.CreateGUI();
      }

      show() {
            super.show();
            //not while it's being made, with every quote page: the picked type's supplier is asked for its options
            if(!LHSMenuWindow.isRestoring) this.#onTypeChange();
      }

      CreateGUI() {
            const form = this.addDarkForm();
            const typeBody = MenuCard.add(form, "Type", "box"), typeRow = MenuCard.addRow(typeBody);
            this.#f_typeDropdown = createDropdown_Infield_Icons_Search("Type", 0, null, 100, false, Object.keys(MenuPOS.#PICTURES).map(type => [type, MenuPOS.#pictureOf(type)]), () => this.#onTypeChange(), typeRow, true);
            this.#f_typeDropdown[0].classList.add("ps-type");
            this.#f_qty = createInput_Infield("Quantity", null, null, () => this.#onQtyChange(), typeRow, true, 1, {min: 1});

            //only for what a supplier gives live prices for
            this.#supplierBox = document.createElement("div");
            this.#supplierBox.className = "ps-supplier";
            typeBody.append(this.#supplierBox);
            this.#f_supplier = createDropdown_Infield("Price from", 0, null, [], () => this.#pickSupplierProduct(), MenuCard.addRow(this.#supplierBox));
            this.#supplierPrice = new SupplierPicker(this.#supplierBox, {getQty: () => this.#qty, onChange: () => this.#applySupplierPrice()});

            this.#addCustomCard(form);

            const cost = MenuCard.add(form, "Cost", "coins"), costRow = MenuCard.addRow(cost, 3), freightRow = MenuCard.addRow(cost, 3);

            this.#f_costForQty = createInput_Infield("Cost (for 0) +GST", null, null, () => { }, costRow, true, 1, {prefix: "$"});
            this.#f_markup = createInput_Infield("Markup", 2, null, () => { }, costRow, true, 0.1);
            MenuPOS.#addMarkupButtons(costRow, this.#f_markup, [1.5, 1.75, 2]);
            this.#f_freight = createInput_Infield("Freight (for all) +GST", null, null, () => { }, freightRow, false, 1, {prefix: "$"});
            this.#f_freightMarkup = createInput_Infield("Freight markup", 1.5, null, () => { }, freightRow, true, 0.1);
            MenuPOS.#addMarkupButtons(freightRow, this.#f_freightMarkup, [1.3, 1.4, 1.5]);
            for(const field of [this.#f_costForQty, this.#f_freight]) CalculatedField.add(field).isOn = false;
            MenuCard.addSummary(cost.parentElement, () => this.#sellSummary());

            const specs = MenuCard.add(form, "Specs", "sliders");
            this.#handCard = specs.parentElement;
            let container3 = MenuCard.addRow(specs, 3);
            this.#f_isPanelProduct = createCheckbox_Infield("Is Panel Product", false, "width:300px;", () => {
                  this.togglePanelProducts(this.#f_isPanelProduct[1].checked);
            }, MenuCard.addRow(specs));

            this.#f_dimensions = createDropdown_Infield_Icons_Search("Dimensions", 0, null, 10, true, [
                  ["DL (210x99)", "#ffffff"],
                  ["A0 (1189x841)", "#ffffff"],
                  ["A1 (841x594)", "#ffffff"],
                  ["A2 (594x420)", "#ffffff"],
                  ["A3 (297x420)", "#ffffff"],
                  ["A4 (297x210)", "#ffffff"],
                  ["A5 (210x148)", "#ffffff"],
                  ["A6 (148x105)", "#ffffff"],
                  ["A7 (105x75)", "#ffffff"],
                  ["90x55", "#ffffff"],
                  ["600x900", "#ffffff"],
                  ["Custom Size", "#0000ff"]], () => {
                        if(this.#f_dimensions[1].value == "Custom Size") {
                              $(this.#f_width[0]).fadeIn(200);
                              $(this.#f_height[0]).fadeIn(200);
                        } else {
                              $(this.#f_width[0]).fadeOut(200);
                              $(this.#f_height[0]).fadeOut(200);
                        }
                  }, container3, true);

            this.#f_width = createInput_Infield("Width", null, "display:none;", () => { }, container3, true, 1, {postfix: "mm"});
            this.#f_height = createInput_Infield("Height", null, "display:none;", () => { }, container3, true, 1, {postfix: "mm"});

            this.#f_thickness = createInput_Infield("Thickness", null, "display:none;", () => { }, container3, true, 1, {postfix: "mm"});

            this.#f_gsmDropdown = createDropdown_Infield_Icons_Search("GSM", 0, null, 10, true, [
                  ["115", "#ffffff"],
                  ["150", "#ffffff"],
                  ["250", "#ffffff"],
                  ["350", "#ffffff"],
                  ["420", "#ffffff"]], () => { }, container3, true);

            this.#f_finishDropdown = createDropdown_Infield_Icons_Search("Finish", 0, null, 10, true, [
                  ["Gloss", "#ffffff"],
                  ["Silk/Matte", "#ffffff"],
                  ["Matte", "#ffffff"]], () => { }, container3, true);

            this.#f_sides = createDropdown_Infield_Icons_Search("Sides", 0, null, 10, true, [
                  ["Single Sided", "Single Sided"],
                  ["Double Sided", "Double Sided"]], () => { }, container3, true);

            this.#f_extras = createTextarea("Other extras", null, null, () => { }, specs);

            this.#artwork = new Artwork(form, null, null);
            const artworkCard = MenuCard.fromSubMenu(this.#artwork, "Artwork", "artwork");
            artworkCard.classList.add("lb-card");
            artworkCard.querySelector(".mc-body").append(MenuCard.timeRow(this.#artwork.timeFields, "Artwork"));
            MenuCard.addAdvanced(artworkCard, this.#artwork.advanced);
            MenuCard.addSummary(artworkCard, () => [MenuCard.timeSummary(...this.#artwork.timeFields.map(([, input]) => input.value))]);

            //always last (user rule)
            const links = document.createElement("div");
            links.className = "ps-links";
            MenuCard.add(form, "Suppliers", "link").append(links);
            for(const [name, url] of [
                  ["IBS", "https://orders.ibscards.com.au/member/dashboard"],
                  ["Easy Signs", "https://www.easysigns.com.au/"],
                  ["Inhouse Print", "https://inhouseprint.com.au/"],
                  ["DisplayMe", "https://www.displayme.com.au/"],
                  ["Slimline Warehouse", "https://www.slimlinewarehouse.com.au/"]
            ]) MenuPOS.#addLink(links, name, url);

            this.footer.innerHTML = '<button type="button" class="ld-action ld-primary">Create Product</button>';
            this.footer.querySelector("button").addEventListener("click", () => this.Create());
      }

      /** A button that opens a supplier's website in a new tab */
      static #addLink(parent, text, url) {
            const link = createLink("", text, url, "_blank", parent);
            link.removeAttribute("style");
            link.className = "ld-smallbtn";
            link.rel = "noopener";
      }

      #addCustomCard(form) {
            const body = MenuCard.add(form, "Custom item", "sliders"), row = MenuCard.addRow(body, 3);
            this.#customCard = body.parentElement;
            this.#f_customName = createInput_Infield("Product name", null, null, () => { }, row, true);
            this.#f_customWidth = createInput_Infield("Width (mm)", null, null, () => { }, row, false, 100, {min: 0});
            this.#f_customHeight = createInput_Infield("Height (mm)", null, null, () => { }, row, false, 100, {min: 0});
            const urlRow = document.createElement("div");
            urlRow.className = "ps-url";
            body.append(urlRow);
            this.#f_customUrl = createInput_Infield("URL (only for us)", null, null, () => { }, urlRow, false);
            urlRow.insertAdjacentHTML("beforeend", '<button type="button" class="ld-smallbtn">Open</button>');
            urlRow.lastElementChild.addEventListener("click", () => {
                  if(this.#customUrl) window.open(this.#customUrl.href, "_blank", "noopener");
                  else Toast.warn("Enter the link first", 3000, {position: "top-right"});
            });
            this.#f_customDescription = createTextarea("Description for the customer", null, null, () => { }, body);
      }

      /** @returns {URL|null} */
      get #customUrl() {
            const text = this.#f_customUrl[1].value.trim();
            try {
                  const url = text ? new URL(/^[a-z]+:\/\//i.test(text) ? text : "https://" + text) : null;
                  return url && /^https?:$/.test(url.protocol) ? url : null;
            } catch(error) {return null;}
      }

      togglePanelProducts(show = true) {
            if(show) {
                  $(this.#f_thickness[0]).fadeIn(200);

                  $(this.#f_gsmDropdown[0]).fadeOut(200);
                  $(this.#f_finishDropdown[0]).fadeOut(200);
            }
            else {
                  $(this.#f_thickness[0]).fadeOut(200);

                  $(this.#f_gsmDropdown[0]).fadeIn(200);
                  $(this.#f_finishDropdown[0]).fadeIn(200);
            }
      }

      hide() {
            super.hide();
      }

      get #qty() {return parseFloat(this.#f_qty[1].value) || 0;}
      get #cost() {return parseFloat(this.#f_costForQty[1].value) || 0;}
      get #freight() {return parseFloat(this.#f_freight[1].value) || 0;}
      get #markup() {return parseFloat(this.#f_markup[1].value) || 0;}
      get #freightMarkup() {return parseFloat(this.#f_freightMarkup[1].value) || 0;}
      /** how many there are in all: a supplier's variations are each the quantity */
      get #count() {return this.#supplierPrice.product ? this.#supplierPrice.count || 0 : this.#qty;}

      #onQtyChange() {
            this.#supplierPrice.refresh(); //also says what the cost is for
      }

      #onTypeChange() {
            const type = this.#f_typeDropdown[1].value, list = this.#f_supplier[1];
            const isOurs = type in MenuPOS.#PICTURES; //a type can be typed in too
            this.#f_typeDropdown[0].style.setProperty("--ps-picture", isOurs ? 'url("' + MenuPOS.#pictureOf(type) + '")' : "none");
            setCheckboxChecked(type == "Corflute - Direct Print", this.#f_isPanelProduct[1]);
            if(list.dataset.type === type) return;

            list.dataset.type = type;
            const products = MenuPOS.#supplierProducts().filter(product => product.type === type);
            this.#supplierBox.hidden = !products.length;
            list.replaceChildren(...products.map(({key}) => new Option(key)), new Option("Typed in by hand", MenuPOS.#BY_HAND));
            list.selectedIndex = 0;
            if(!this.#isRestoring) this.#pickSupplierProduct();
      }

      /** @param {object} [saved] the picker's state, from a saved menu */
      #pickSupplierProduct(saved = null) {
            const product = MenuPOS.#supplierProducts().find(({key}) => key === this.#f_supplier[1].value) ?? null;
            //its description comes from the supplier's choices
            this.#handCard.hidden = !!product || this.#isCustom;
            this.#customCard.hidden = !this.#isCustom;
            this.#supplierPrice.pick(product, saved);
            //a cost that was typed in was for something else
            if(product) for(const field of [this.#f_costForQty, this.#f_freight]) CalculatedField.of(field).reset();
      }

      /** No price any more (another choice or quantity) empties them, so that an old one never goes on the quote. What's typed in stays */
      #applySupplierPrice() {
            const isOn = !!this.#supplierPrice.product, price = this.#supplierPrice.price;
            this.#f_costForQty[2].innerText = "Cost (for " + this.#count + ") +GST";
            for(const [field, value] of [[this.#f_costForQty, price?.items], [this.#f_freight, price?.delivery]]) {
                  const calculated = CalculatedField.of(field);
                  calculated.isOn = isOn;
                  if(isOn) calculated.set(value == null ? "" : value.toFixed(2), {hasChange: true});
            }
      }

      /** the usual ones (user: typically 1.5-2x, and less on freight: 1.3-1.5x) */
      static #addMarkupButtons(parent, field, markups) {
            const row = document.createElement("div");
            row.className = "ps-markups";
            for(const markup of markups) {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "ld-smallbtn";
                  button.textContent = markup + "x";
                  button.title = "Use a markup of " + markup;
                  button.addEventListener("click", () => $(field[1]).val(markup).change());
                  row.append(button);
            }
            parent.append(row);
      }

      #sellSummary() {
            if(!(this.#count > 0 && this.#cost > 0 && this.#markup > 0)) return [{text: "Sell price shows here"}];
            const {money, moneyEach} = SupplierPicker;
            return [{text: "Sells at " + moneyEach(this.#cost / this.#count * this.#markup) + " each"},
                  {text: money(this.#cost * this.#markup + this.#freight * this.#freightMarkup) + (this.#freight ? " in all with freight" : " in all") + " +GST"}];
      }

      async Create() {
            const [qty, cost, freight, markup, freightMarkup] = [this.#count, this.#cost, this.#freight, this.#markup, this.#freightMarkup], picker = this.#supplierPrice.product ? this.#supplierPrice : null;
            const problem = !(qty > 0) ? "Enter a quantity first"
                  : this.#isCustom && !this.#f_customName[1].value.trim() ? "Enter the product's name first"
                  : !picker && !this.#isCustom && this.#isCustomSize && !(this.#size.width > 0 && this.#size.height > 0) ? "Enter the width and height first"
                  : !(cost > 0) ? (picker ? "Get the live price first, or type the cost in" : "Enter the cost first")
                  : !(markup > 0) ? "Enter a markup first"
                  : freight > 0 && !(freightMarkup > 0) ? "Enter a freight markup first" : "";
            if(problem) {
                  Toast.warn(problem, 4000, {position: "top-right"});
                  return;
            }
            //worked out first: the fields can be changed while it's being created
            const name = picker ? picker.productName() : this.#isCustom ? this.#f_customName[1].value.trim() : this.#type, summary = this.Description();
            const {pricedAt, lines} = this.#priceLog(), priced = " - priced " + pricedAt.toLocaleDateString("en-AU");
            const size = this.#size, sizeText = SupplierPicker.sizeText(size);
            const partName = (picker ? picker.partName() : [name, sizeText].filter(Boolean).join(" ")) + priced;
            const from = picker?.supplierName || (this.#isCustom && this.#customUrl?.hostname.replace(/^www\./, "")) || "supplier", courier = picker?.price?.courier;
            const freightName = "Freight from " + from + (courier && !this.#isTyped(this.#f_freight) ? " (" + courier + ")" : "") + priced;
            const details = picker ? picker.partNotes() : [this.#type + ", qty " + qty, sizeText && "Size: " + sizeText, this.#isCustom ? this.#customUrl?.href : ""];
            //the whole menu is kept with the main part, for its Reload Menu button
            const saved = MenuStateSerializer.serializeEnvelopeToStorageText(await this.serializeMenuState());

            this.minimize();
            await AddBlankProduct();
            let productNo = getNumProducts();
            let newPartIndex = await this.#addCostPart(productNo, "Custom Item Cost-Markup (Ea)", {cost: cost / qty, markup, size, name: partName, notes: [...lines, "", ...details.filter(Boolean), "", saved].join("\n")});
            if(freight > 0) newPartIndex = await this.#addCostPart(productNo, "Freight From Supplier (ea)", {cost: freight / qty, markup: freightMarkup, name: freightName, notes: lines.join("\n")});
            newPartIndex = await this.#artwork.Create(productNo, newPartIndex); //its time is for the whole job: Corebridge doesn't multiply it by the product's quantity
            await setProductQty(productNo, qty);
            await setProductSummary(productNo, summary);
            await setProductName(productNo, name);

            Toast.notify("Done", 3000, {position: "top-right"});
            return newPartIndex;
      }

      /** the user's own, not the supplier's */
      #isTyped(field) {return !this.#supplierPrice.price || CalculatedField.of(field).isManual;}

      /** When it was priced, and how: the live price's own time, or now for one that was typed in. @returns {{pricedAt: Date, lines: string[]}} */
      #priceLog() {
            const picker = this.#supplierPrice, {money, timeText} = SupplierPicker, isTyped = this.#isTyped(this.#f_costForQty);
            const pricedAt = isTyped ? new Date() : picker.price.checkedAt;
            return {pricedAt, lines: [
                  "PRICED " + timeText(pricedAt) + (isTyped ? ", typed in by hand" : ", live from " + picker.supplierName),
                  "Cost " + money(this.#cost) + " for " + this.#count + (this.#freight > 0 ? ", freight " + money(this.#freight) + (!isTyped && this.#isTyped(this.#f_freight) ? " (typed in by hand)" : "") : ", no freight") + ", ex GST. Markup " + this.#markup + "x" + (this.#freight > 0 ? ", on freight " + this.#freightMarkup + "x" : "")
            ]};
      }

      /** As q_AddPart_CostMarkup, but with notes, which have to be there before it's saved. Both parts have the same formula. @returns {Promise<number>} the part's number */
      async #addCostPart(productNo, part, {cost, markup, size = null, name = "", notes = ""}) {
            await AddPart(part, productNo);
            const partNo = getNumPartsInProduct(productNo);
            await setPartVendorCostEa(productNo, partNo, roundNumber(cost, 4));
            await setPartMarkupEa(productNo, partNo, markup);
            await setPartQty(productNo, partNo, 1);
            //only so that it's known: the price doesn't go by it
            if(size?.width > 0) await setPartWidth(productNo, partNo, size.width);
            if(size?.height > 0) await setPartHeight(productNo, partNo, size.height);
            if(name) await setPartDescription(productNo, partNo, name);
            if(notes) await setPartNotes(productNo, partNo, notes);
            await savePart(productNo, partNo);
            return partNo;
      }

      get #type() {return this.#f_typeDropdown[1].value;}
      get #isCustom() {return this.#type === MenuPOS.#CUSTOM;}
      get #isCustomSize() {return this.#f_dimensions[1].value == "Custom Size";}

      /** In mm. It's in the customer's text, and in the main part: its size, name and notes */
      get #size() {
            if(this.#supplierPrice.product) return this.#supplierPrice.size;
            const typed = ([, width], [, height]) => ({width: zeroIfNaNNullBlank(width.value), height: zeroIfNaNNullBlank(height.value)});
            if(this.#isCustom) return typed(this.#f_customWidth, this.#f_customHeight);
            if(this.#isCustomSize) return typed(this.#f_width, this.#f_height);
            const [, width, height] = /(\d+)\s*x\s*(\d+)/.exec(this.#f_dimensions[1].value) ?? [];
            return width ? {width: Number(width), height: Number(height)} : null;
      }

      /* --------------------- saving with the product --------------------- */

      getSerializationMenuType() {return "pos";}

      get #savedFields() {
            return {
                  qty: this.#f_qty, markup: this.#f_markup, freightMarkup: this.#f_freightMarkup,
                  dimensions: this.#f_dimensions, width: this.#f_width, height: this.#f_height, thickness: this.#f_thickness, gsm: this.#f_gsmDropdown, finish: this.#f_finishDropdown, sides: this.#f_sides, extras: [null, this.#f_extras],
                  customName: this.#f_customName, customWidth: this.#f_customWidth, customHeight: this.#f_customHeight, customUrl: this.#f_customUrl, customDescription: [null, this.#f_customDescription]
            };
      }

      async buildSerializablePayload() {
            const ofCost = field => ({value: field[1].value, isTyped: this.#isTyped(field)});
            return {posState: {
                  type: this.#type, supplier: this.#f_supplier[1].value, picker: this.#supplierPrice.product ? this.#supplierPrice.state : null,
                  fields: Object.fromEntries(Object.entries(this.#savedFields).map(([name, [, input]]) => [name, input.value])),
                  isPanelProduct: this.#f_isPanelProduct[1].checked,
                  cost: ofCost(this.#f_costForQty), freight: ofCost(this.#f_freight),
                  artwork: {required: this.#artwork.required, artworkTime: this.#artwork.artworkTimeMins, artworkCreateInNewItem: this.#artwork.artworkCreateInNewItem}
            }};
      }

      onStateRestored({posState}) {
            this.#isRestoring = true; //one supplier's options at a time: the saved one's
            $(this.#f_typeDropdown[1]).val(posState.type).change();
            this.#isRestoring = false;
            for(const [name, [, input]] of Object.entries(this.#savedFields)) if(name in posState.fields) $(input).val(posState.fields[name]).change();
            setCheckboxChecked(posState.isPanelProduct, this.#f_isPanelProduct[1]);
            this.#f_supplier[1].value = posState.supplier;
            if(this.#f_supplier[1].selectedIndex < 0) this.#f_supplier[1].value = MenuPOS.#BY_HAND; //not offered any more
            this.#pickSupplierProduct(posState.picker);
            for(const [field, {value, isTyped}] of [[this.#f_costForQty, posState.cost], [this.#f_freight, posState.freight]]) {
                  if(!isTyped) continue; //comes back with the supplier's price
                  if(this.#supplierPrice.product && value !== "") CalculatedField.of(field).setManual();
                  $(field[1]).val(value).change();
            }
            Object.assign(this.#artwork, posState.artwork);
      }

      /** For what isn't from a supplier's choices: "A4 297 x 210mm" */
      get #fullSize() {
            const name = this.#isCustom || this.#isCustomSize ? "" : this.#f_dimensions[1].value.replace(/\s*\(.*\)|^\d+\s*x\s*\d+$/g, "");
            return [name, SupplierPicker.sizeText(this.#size)].filter(Boolean).join(" ");
      }

      /** The customer's text. What the POS menu makes always has its size (user rule): nobody had to measure anything, so there's no work for other sign companies to use */
      Description() {
            if(this.#supplierPrice.product) return "<ul>" + this.#supplierPrice.customerLines() + "</ul>" + this.#artwork.Description();
            if(this.#isCustom) {
                  const lines = [this.#fullSize && "Size: " + this.#fullSize, ...this.#f_customDescription.value.split("\n")].map(line => line.trim()).filter(Boolean).map(line => "<li>" + line.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</li>");
                  return (lines.length ? "<ul>" + lines.join("") + "</ul>" : "") + this.#artwork.Description();
            }
            const isPanel = this.#f_isPanelProduct[1].checked; //corflute has a thickness, paper a weight and finish
            return "<ul>" +
                  "<li>" + "Size: " + (this.#fullSize || this.#f_dimensions[1].value) + "</li>" +
                  IFELSE(isPanel && this.#f_thickness[1].value, "<li>" + "Thickness: " + this.#f_thickness[1].value + "mm</li>", "") +
                  (isPanel ? "" : "<li>" + "GSM: " + this.#f_gsmDropdown[1].value + "</li>" + "<li>" + "Finish: " + this.#f_finishDropdown[1].value + "</li>") +
                  "<li>" + this.#f_sides[1].value + "</li>" +
                  IFELSE(this.#f_extras.value, "<li>" + "Extras: " + this.#f_extras.value + "</li>", "") +
                  "</ul>" +
                  this.#artwork.Description();
      }
} 
