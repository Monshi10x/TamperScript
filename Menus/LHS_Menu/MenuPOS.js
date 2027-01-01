class MenuPOS extends LHSMenuWindow {

      //VARIABLES

      //FIELDS
      #f_qty;
      #f_costForQty;
      #f_freight;
      #f_supplier;
      #supplierPrice; //EasySignsPicker
      #handCards; //for what isn't picked from a supplier's own choices
      #f_link_IBS;
      #f_link_EasySigns;
      #f_link_InhousePrint;
      #f_link_DisplayMe;
      #f_link_SlimlineWarehouse;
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
      #f_sides;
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
      }

      CreateGUI() {
            const form = this.addDarkForm();
            const source = MenuCard.add(form, "Quantity and price", "quantity"), sourceRow = MenuCard.addRow(source);
            this.#f_qty = createInput_Infield("Quantity", null, null, () => this.#onQtyChange(), sourceRow, true, 1, {min: 1});
            this.#f_supplier = createDropdown_Infield("Price from", 0, null, [new Option("Typed in by hand", ""), ...EasySigns.PRODUCTS.map(({name, path}) => new Option("Easy Signs - " + name, path))], () => this.#pickSupplierProduct(), sourceRow);
            this.#supplierPrice = new EasySignsPicker(source, {getQty: () => this.#qty, onChange: () => this.#applySupplierPrice()});

            const typeBody = MenuCard.add(form, "Type", "box");
            let container = MenuCard.addRow(typeBody);

            this.#f_typeDropdown = createDropdown_Infield_Icons_Search("Type", 0, null, 100, false, [
                  ["Business Cards", "https://orders.ibscards.com.au/assets/images/Products/5400.png"],
                  ["Flyers", "https://orders.ibscards.com.au/assets/images/Products/5407.png"],
                  ["Corflute - Direct Print", "https://onespotprint.com.au/wp-content/uploads/2018/07/Corflute-Signs-1-One-Spot-Print.jpg"],
                  ["Flags", ""],
                  ["Snap Frames", ""]], () => {
                        setCheckboxChecked(this.#f_typeDropdown[1].value == "Corflute - Direct Print", this.#f_isPanelProduct[1]);
                  }, container, true);

            this.#f_isPanelProduct = createCheckbox_Infield("Is Panel Product", false, "width:300px;", () => {
                  this.togglePanelProducts(this.#f_isPanelProduct[1].checked);
            }, container);

            const cost = MenuCard.add(form, "Cost", "coins"), container2 = MenuCard.addRow(cost, 3);

            this.#f_costForQty = createInput_Infield("Cost (for 0) +GST", null, null, () => { }, container2, true, 1, {prefix: "$"});
            this.#f_freight = createInput_Infield("Freight (for all) +GST", null, null, () => { }, container2, false, 1, {prefix: "$"});
            for(const field of [this.#f_costForQty, this.#f_freight]) CalculatedField.add(field).isOn = false;

            this.#f_markup = createInput_Infield("Markup", 2, null, () => { }, container2, true, 0.1);
            this.#addMarkupButtons(cost);
            MenuCard.addSummary(cost.parentElement, () => this.#sellSummary());

            const specs = MenuCard.add(form, "Specs", "sliders");
            this.#handCards = [typeBody.parentElement, specs.parentElement];
            let container3 = MenuCard.addRow(specs, 3);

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

            const links = document.createElement("div");
            links.className = "ps-links";
            MenuCard.add(form, "Suppliers", "link").append(links);

            this.#f_link_IBS = MenuPOS.#addLink(links, "IBS", "https://orders.ibscards.com.au/member/dashboard");
            this.#f_link_EasySigns = MenuPOS.#addLink(links, "Easy Signs", "https://www.easysigns.com.au/");
            this.#f_link_InhousePrint = MenuPOS.#addLink(links, "Inhouse Print", "https://inhouseprint.com.au/");
            this.#f_link_DisplayMe = MenuPOS.#addLink(links, "DisplayMe", "https://www.displayme.com.au/");
            this.#f_link_SlimlineWarehouse = MenuPOS.#addLink(links, "Slimline Warehouse", "https://www.slimlinewarehouse.com.au/");

            this.#artwork = new Artwork(form, null, null);
            const artworkCard = MenuCard.fromSubMenu(this.#artwork, "Artwork", "artwork");
            artworkCard.classList.add("lb-card");
            artworkCard.querySelector(".mc-body").append(MenuCard.timeRow(this.#artwork.timeFields, "Artwork"));
            MenuCard.addAdvanced(artworkCard, this.#artwork.advanced);
            MenuCard.addSummary(artworkCard, () => [MenuCard.timeSummary(...this.#artwork.timeFields.map(([, input]) => input.value))]);

            this.footer.innerHTML = '<button type="button" class="ld-action ld-primary">Create Product</button>';
            this.footer.querySelector("button").addEventListener("click", () => this.Create());
      }

      /** A button that opens a supplier's website in its own window */
      static #addLink(parent, text, url) {
            const link = createLink("", text, url, "new window", parent);
            link.removeAttribute("style");
            link.className = "ld-smallbtn";
            link.tabIndex = 0;
            link.setAttribute("role", "button");
            link.addEventListener("keydown", event => {if(event.key === " ") {event.preventDefault(); link.click();}});
            return link;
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

      #onQtyChange() {
            this.#f_costForQty[2].innerText = "Cost (for " + this.#f_qty[1].value + ") +GST";
            this.#supplierPrice.refresh();
      }

      #pickSupplierProduct() {
            const product = EasySigns.PRODUCTS.find(({path}) => path === this.#f_supplier[1].value) ?? null;
            //its description comes from the supplier's choices
            for(const card of this.#handCards) card.hidden = !!product;
            this.#supplierPrice.pick(product);
            //a cost that was typed in was for something else
            if(product) for(const field of [this.#f_costForQty, this.#f_freight]) CalculatedField.of(field).reset();
      }

      /** No price any more (another choice or quantity) empties them, so that an old one never goes on the quote. What's typed in stays */
      #applySupplierPrice() {
            const isOn = !!this.#supplierPrice.product, price = this.#supplierPrice.price;
            for(const [field, value] of [[this.#f_costForQty, price?.items], [this.#f_freight, price?.delivery]]) {
                  const calculated = CalculatedField.of(field);
                  calculated.isOn = isOn;
                  if(isOn) calculated.set(value == null ? "" : value.toFixed(2), {hasChange: true});
            }
      }

      /** the usual ones (user: typically 1.5-2x) */
      #addMarkupButtons(parent) {
            const row = document.createElement("div");
            row.className = "ps-markups";
            for(const markup of [1.5, 1.75, 2]) {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "ld-smallbtn";
                  button.textContent = markup + "x";
                  button.title = "Use a markup of " + markup;
                  button.addEventListener("click", () => $(this.#f_markup[1]).val(markup).change());
                  row.append(button);
            }
            parent.append(row);
      }

      #sellSummary() {
            if(!(this.#qty > 0 && this.#cost > 0 && this.#markup > 0)) return [{text: "Sell price shows here"}];
            const money = value => "$" + value.toFixed(2);
            return [{text: "Sells at " + money(this.#cost / this.#qty * this.#markup) + " each"},
                  {text: money((this.#cost + this.#freight) * this.#markup) + (this.#freight ? " in all with freight" : " in all") + " +GST"}];
      }

      async Create() {
            const [qty, cost, freight, markup] = [this.#qty, this.#cost, this.#freight, this.#markup], picker = this.#supplierPrice.product ? this.#supplierPrice : null;
            const problem = !(qty > 0) ? "Enter a quantity first"
                  : !(cost > 0) ? (picker ? "Get the live price first, or type the cost in" : "Enter the cost first")
                  : !(markup > 0) ? "Enter a markup first" : "";
            if(problem) {
                  Toast.warn(problem, 4000, {position: "top-right"});
                  return;
            }
            //worked out first: the fields can be changed while it's being created
            const isTyped = CalculatedField.of(this.#f_costForQty).isManual;
            const name = picker ? picker.productName() : this.#f_typeDropdown[1].value, summary = this.Description();
            const partName = picker ? picker.partName() : this.#customSizeNote(), notes = picker ? picker.partNotes(qty, isTyped) : "";

            this.minimize();
            await AddBlankProduct();
            let productNo = getNumProducts();
            let newPartIndex = await this.#addCostPart(productNo, {cost: cost / qty, markup, name: partName, notes});
            if(freight > 0) newPartIndex = await this.#addCostPart(productNo, {cost: freight / qty, markup, name: "Freight from supplier"});
            newPartIndex = await this.#artwork.Create(productNo, newPartIndex); //its time is for the whole job: Corebridge doesn't multiply it by the product's quantity
            await setProductQty(productNo, qty);
            await setProductSummary(productNo, summary);
            await setProductName(productNo, name);

            Toast.notify("Done", 3000, {position: "top-right"});
            return newPartIndex;
      }

      /** As q_AddPart_CostMarkup, but with notes, which have to be there before it's saved. @returns {Promise<number>} the part's number */
      async #addCostPart(productNo, {cost, markup, name = "", notes = ""}) {
            await AddPart("Custom Item Cost-Markup (Ea)", productNo);
            const partNo = getNumPartsInProduct(productNo);
            await setPartVendorCostEa(productNo, partNo, roundNumber(cost, 4));
            await setPartMarkupEa(productNo, partNo, markup);
            await setPartQty(productNo, partNo, 1);
            if(name) await setPartDescription(productNo, partNo, name);
            if(notes) await setPartNotes(productNo, partNo, notes);
            await savePart(productNo, partNo);
            return partNo;
      }

      get #isCustomSize() {return this.#f_dimensions[1].value == "Custom Size";}

      /** The part's name says what a custom size is. Only we see it: the customer's text doesn't give measurements, so other sign companies can't quote from them (user rule) */
      #customSizeNote() {
            const [width, height] = [this.#f_width, this.#f_height].map(([, input]) => zeroIfNaNNullBlank(input.value));
            return this.#isCustomSize && width > 0 && height > 0 ? this.#f_typeDropdown[1].value + " " + width + " x " + height + "mm" : "";
      }

      //catchNull(value, valueIfNull)
      Description() {
            if(this.#supplierPrice.product) return "<ul>" + this.#supplierPrice.customerLines() + "</ul>" + this.#artwork.Description();
            return "<ul>" +
                  "<li>" + "Size: " + (this.#isCustomSize ? "As per measurements supplied by the customer" : this.#f_dimensions[1].value) + "</li>" +
                  IFELSE(isVisible(this.#f_thickness[0]), "<li>" + "Thickness: " + this.#f_thickness[1].value + "mm</li>", "") +
                  "<li>" + "GSM: " + this.#f_gsmDropdown[1].value + "</li>" +
                  "<li>" + "Finish: " + this.#f_finishDropdown[1].value + "</li>" +
                  "<li>" + this.#f_sides[1].value + "</li>" +
                  IFELSE(this.#f_extras.value, "<li>" + "Extras: " + this.#f_extras.value + "</li>", "") +
                  "</ul>" +
                  this.#artwork.Description();
      }
} 
