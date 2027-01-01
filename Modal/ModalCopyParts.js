/**
 * Copies or moves a product's parts: tick the parts on the left, and where they go on the right (one or more products, a new one, or both).
 * Same look as ModalMoveProduct. Opened by the copy button on a part, which starts out ticked.
 *
 * A move is a copy, and then the originals are deleted: only once every copy has arrived.
 */
class ModalCopyParts extends Modal {
      #productNo; //of the product the parts are in. Products and parts go by their place, because Corebridge replaces their Knockout models while it copies
      #isMove = false;
      #isBusy = false;
      #partTicks = [];
      #productTicks = [];
      #newTick;
      #newName;
      #modeButtons;
      #modeText;
      #counts = {};
      #status;
      #applyButton;

      /** @param {HTMLElement} partElement the part whose button was pressed */
      constructor(partElement) {
            super("Copy or move parts", null);
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;
            const part = ko.contextFor(partElement).$data, product = ko.contextFor(partElement).$parent, products = ModalCopyParts.#products();
            this.#productNo = products.indexOf(product) + 1;

            const container = this.container;
            container.classList.add("tsDarkModal", "mp-modal", "cw-modal");
            container.style.width = "min(980px, calc(100% - 40px))";
            container.style.height = "auto";
            container.style.minHeight = "0px";
            container.style.maxHeight = "calc(100% - 120px)";
            //Corebridge listens for Enter on the whole page: it goes to the next step, or saves the quote. Focus stays in here while it works
            for(const type of ["keydown", "keypress"]) this.modalOpaqueBackground.addEventListener(type, (event) => {if(event.key === "Enter") event.stopPropagation();});
            this.modalOpaqueBackground.tabIndex = -1;
            this.modalOpaqueBackground.style.outline = "none";

            const body = this.getBodyElement();
            body.innerHTML = `
                  <div class="cd-top"><div class="mp-titles"><div class="cd-path"></div><h1>Copy or move parts</h1></div><button type="button" class="cd-button cd-iconbtn cd-close" title="Close" aria-label="Close">\u00d7</button></div>
                  <div class="cw-mode"><div><button type="button" class="cd-button">Copy</button><button type="button" class="cd-button">Move</button></div><p></p></div>
                  <div class="cw-columns">
                        <section data-side="parts"><header><h2>Parts</h2><span></span><button type="button" class="cd-button">Tick all</button></header><div class="mp-list"></div></section>
                        <section data-side="products"><header><h2>To these products</h2><span></span><button type="button" class="cd-button">Tick all</button></header><div class="mp-list"></div></section>
                  </div>
                  <p class="cw-status" aria-live="polite"></p>
                  <div class="mp-footer cd-actions"><button type="button" class="cd-button">Cancel</button><button type="button" class="cd-button cd-apply"></button></div>`;
            body.querySelector(".cd-path").textContent = "Product " + this.#productNo + " \u00b7 " + ModalCopyParts.#nameOf(product);
            body.querySelector(".cd-close").addEventListener("click", () => this.hide());
            this.#modeButtons = [...body.querySelectorAll(".cw-mode button")];
            this.#modeButtons.forEach((button, index) => button.addEventListener("click", () => {
                  this.#isMove = index === 1;
                  this.#show();
            }));
            this.#modeText = body.querySelector(".cw-mode p");
            this.#status = body.querySelector(".cw-status");
            const [cancel, apply] = body.querySelectorAll(".mp-footer button");
            cancel.addEventListener("click", () => this.hide());
            this.#applyButton = apply;
            apply.addEventListener("click", () => this.#apply());

            const [partList, productList] = body.querySelectorAll(".mp-list");
            this.#partTicks = product.Parts().map((each, index) => this.#addRow(partList, {
                  number: index + 1,
                  name: each.PartDescription() || each.Part?.DetailedName || "(no name)",
                  note: each.LineItemLabelMinor?.() != null ? "Grouped" : "",
                  noteTip: "A copy isn't in the group",
                  price: each.CalculatedPartTotalRetailTotal,
                  isTicked: each === part
            }));
            this.#productTicks = products.map((each, index) => this.#addRow(productList, {
                  number: index + 1,
                  name: ModalCopyParts.#nameOf(each),
                  note: each === product ? "They're in here" : "",
                  price: each.TotalPrice()
            }));
            this.#newTick = this.#addRow(productList, {number: "+", name: "New product", isNew: true});
            for(const [side, getTicks] of [["parts", () => this.#partTicks], ["products", () => this.#productTicks]]) {
                  const header = body.querySelector('[data-side="' + side + '"] > header');
                  this.#counts[side] = {text: header.children[1], button: header.children[2], getTicks};
                  header.children[2].addEventListener("click", () => {
                        const ticks = ModalCopyParts.#common(getTicks()), isOn = !ticks.every(tick => tick.checked);
                        ticks.forEach(tick => {tick.checked = isOn;});
                        this.#show();
                  });
            }
            this.#show();

            const ticked = this.#partTicks.find(tick => tick.checked);
            ticked?.closest(".cw-row").scrollIntoView({block: "nearest"});
            ticked?.focus({preventScroll: true});
      }

      static #products() {return ko.contextFor(document.querySelector(".ord-prod-model-item")).$parent.OrderProducts();}
      static #nameOf(product) {return product.Description()?.trim() || "(no name)";}
      static #plural(count, word) {return count + " " + word + (count === 1 ? "" : "s");}
      /** what Tick all is about: not the parts' own product */
      static #common(ticks) {return ticks.filter(tick => !tick.closest(".cw-row").dataset.own);}

      onMouseOut() {
            if(!this.#isBusy) this.hide();
      }

      /** @returns {HTMLInputElement} its tick box. The whole row ticks it */
      #addRow(list, {number, name, note = "", noteTip = "", price, isTicked = false, isNew = false}) {
            const row = document.createElement(isNew ? "div" : "label");
            row.className = "cw-row";
            row.innerHTML = '<input type="checkbox"><span class="mp-number"></span><span class="mp-name"></span>';
            const tick = row.firstChild;
            tick.checked = isTicked;
            tick.addEventListener("change", () => this.#show());
            row.children[1].textContent = number;
            row.children[2].textContent = row.children[2].title = name;
            if(isNew) {
                  row.classList.add("cw-new");
                  this.#newName = document.createElement("input");
                  this.#newName.type = "text";
                  this.#newName.placeholder = "Its name";
                  this.#newName.setAttribute("aria-label", "The new product's name");
                  this.#newName.addEventListener("input", () => {
                        if(this.#newName.value && !tick.checked) {
                              tick.checked = true;
                              this.#show();
                        }
                  });
                  row.append(this.#newName);
                  tick.setAttribute("aria-label", name);
                  row.addEventListener("click", event => {
                        if(event.target === tick || event.target === this.#newName) return;
                        tick.click();
                        if(tick.checked) this.#newName.focus();
                  });
            }
            if(note) {
                  const tag = document.createElement("span");
                  tag.className = "cw-note";
                  tag.textContent = note;
                  tag.title = noteTip;
                  row.append(tag);
                  if(!noteTip) row.dataset.own = "1";
            }
            if(price != null) {
                  const cost = document.createElement("span");
                  cost.className = "mp-price";
                  cost.textContent = "$" + (Number(price) || 0).toFixed(2);
                  row.append(cost);
            }
            list.append(row);
            return tick;
      }

      static #placesOf(ticks) {return ticks.flatMap((tick, index) => tick.checked && !tick.disabled ? [index + 1] : []);}

      #show() {
            const own = this.#productTicks[this.#productNo - 1];
            own.disabled = this.#isMove; //they're there already
            if(this.#isMove) own.checked = false;
            this.#modeButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(this.#isMove === (index === 1))));
            this.#modeText.textContent = this.#isMove ? "The ticked parts are taken out of product " + this.#productNo + "." : "The ticked parts stay in product " + this.#productNo + " as well.";
            for(const [side, {text, button, getTicks}] of Object.entries(this.#counts)) {
                  const ticks = getTicks(), common = ModalCopyParts.#common(ticks), on = ticks.filter(tick => tick.checked).length;
                  text.textContent = side === "parts" ? on + " of " + ticks.length + " ticked" : on + (this.#newTick.checked ? 1 : 0) + " ticked";
                  button.textContent = common.length && common.every(tick => tick.checked) ? "Untick all" : "Tick all";
                  button.disabled = !common.length;
            }
            const parts = ModalCopyParts.#placesOf(this.#partTicks).length, targets = ModalCopyParts.#placesOf(this.#productTicks).length, isNew = this.#newTick.checked;
            const to = targets === 0 && isNew ? "a new product" : ModalCopyParts.#plural(targets, "product") + (isNew ? " and a new one" : "");
            this.#applyButton.disabled = !parts || !(targets || isNew);
            this.#applyButton.textContent = !parts ? "Tick a part first" : !(targets || isNew) ? "Tick where " + (parts === 1 ? "it goes" : "they go") : (this.#isMove ? "Move " : "Copy ") + ModalCopyParts.#plural(parts, "part") + " to " + to;
      }

      async #apply() {
            if(this.#isBusy || this.#applyButton.disabled) return;
            const isMove = this.#isMove, from = this.#productNo, parts = ModalCopyParts.#placesOf(this.#partTicks), targets = ModalCopyParts.#placesOf(this.#productTicks), isNew = this.#newTick.checked, newName = this.#newName.value.trim();
            const done = this.#applyButton.textContent.replace(/^Copy/, "Copied").replace(/^Move/, "Moved");
            const inAll = parts.length * (targets.length + (isNew ? 1 : 0)), wasOpen = ModalCopyParts.#openParts(from);
            let copied = 0, deleted = 0;

            this.#isBusy = true;
            this.getBodyElement().inert = true;
            this.modalOpaqueBackground.focus();
            try {
                  if(isNew) {
                        this.#say("Adding the new product\u2026");
                        const before = getNumProducts();
                        await AddBlankProduct();
                        await waitUntil(() => getNumProducts() > before, {initialDelay: 0, timeout: 15000, label: "the new product"});
                        targets.push(getNumProducts());
                        if(newName) await setProductName(targets.at(-1), newName);
                  }
                  for(const target of targets) {
                        for(const part of parts) {
                              this.#say("Copying part " + (copied + 1) + " of " + inAll + "\u2026", copied / inAll);
                              const before = getNumPartsInProduct(target);
                              await copyPart(from, part, target);
                              await waitUntil(() => getNumPartsInProduct(target) > before, {initialDelay: 0, timeout: 15000, label: "the copied part"});
                              copied++;
                        }
                  }
                  //from the last one up, so that the others keep their places
                  if(isMove) for(const part of parts.toReversed()) {
                        this.#say("Taking part " + (deleted + 1) + " of " + parts.length + " out of product " + from + "\u2026", 1);
                        const before = getNumPartsInProduct(from);
                        await DeletePart(from, part);
                        await waitUntil(() => getNumPartsInProduct(from) < before, {initialDelay: 0, timeout: 15000, label: "the moved part to be taken out"});
                        deleted++;
                  }
                  try {
                        ModalCopyParts.#closeOpened(from, wasOpen);
                  } catch(error) {console.warn("[Copy parts] couldn't close them again", error);} //only looks
                  this.#isBusy = false;
                  this.hide();
                  Toast.notify(done, 3000, {position: "top-right"});
            } catch(error) {
                  console.error(error);
                  this.#isBusy = false;
                  this.getBodyElement().inert = false;
                  for(const control of this.getBodyElement().querySelectorAll(".cw-mode button, .cw-columns :is(button, input), .cd-apply")) control.disabled = true;
                  this.#applyButton.textContent = "Stopped";
                  this.#say("Corebridge didn't finish this. " + copied + " of " + inAll + " copied" + (!isMove ? "" : deleted ? ", and " + deleted + " of " + parts.length + " taken out of product " + from : ", and nothing was taken out of product " + from) + ". Close this and check the products.");
                  this.#status.dataset.isBad = "1";
            }
      }

      #say(text, share = null) {
            this.#status.textContent = text;
            this.#status.style.setProperty("--cw-share", (share ?? 0) * 100 + "%");
      }

      /** copyPart opens all of the product's parts. @returns {Set<number>} the ones that are open now, by their Index */
      static #openParts(productNo) {
            return new Set(ModalCopyParts.#products()[productNo - 1].Parts().map(part => part.Index).filter(index => ModalCopyParts.#isOpen(productNo, index)));
      }

      static #isOpen(productNo, partIndex) {
            return !!document.querySelector("#ord_prod_part_" + getRealProductNo(productNo) + "_" + partIndex + " .partExpander.collapse");
      }

      static #closeOpened(productNo, wasOpen) {
            const {OrderStep2} = getCorebridgePageWindow();
            for(const part of ModalCopyParts.#products()[productNo - 1].Parts()) {
                  if(!wasOpen.has(part.Index) && ModalCopyParts.#isOpen(productNo, part.Index)) OrderStep2.ProductPart_Visiblity(part, false, true, false, null);
            }
      }
}
