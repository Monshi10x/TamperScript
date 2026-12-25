/**
 * Re-orders the quote's products: drag any of them, or send one straight to the top, the bottom or a position. Same look as the drawing windows
 * (.tsDarkModal in Styles_Sales.css). Opened by a product's Move button, and by Re-Order Products in the left column.
 */
class ModalMoveProduct extends Modal {
      #product;
      #list;
      #positionField;
      #applyButton;
      #original;
      #models = new Map(); //row -> Knockout model

      /** @param {object|null} product the Knockout model of the product to move, or null to only re-order the list */
      constructor(product = null) {
            super(product ? "Move product" : "Re-order products", null);
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;
            this.#product = product;

            const container = this.container;
            container.classList.add("tsDarkModal", "mp-modal");
            container.style.width = "min(640px, calc(100% - 40px))";
            container.style.height = "auto";
            container.style.minHeight = "0px";
            container.style.maxHeight = "calc(100% - 190px)";
            //Corebridge listens for Enter on the whole page: it goes to the next step, or saves the quote
            for(const type of ["keydown", "keypress"]) this.modalOpaqueBackground.addEventListener(type, (event) => {if(event.key === "Enter") event.stopPropagation();});

            const body = this.getBodyElement();
            const top = ModalMoveProduct.#make("div", "cd-top", body);
            const titles = ModalMoveProduct.#make("div", "mp-titles", top);
            ModalMoveProduct.#make("div", "cd-path", titles, "Quote products");
            ModalMoveProduct.#make("h1", "", titles, product ? "Move product" : "Re-order products");
            const close = this.#makeButton("cd-button cd-iconbtn cd-close", top, "\u00d7", () => this.hide());
            close.title = "Close";
            close.setAttribute("aria-label", "Close");

            if(product) this.#createQuickMoves(body);
            this.#createList(body);

            const footer = ModalMoveProduct.#make("div", "mp-footer cd-actions", body);
            this.#makeButton("cd-button", footer, "Cancel", () => this.hide());
            this.#applyButton = this.#makeButton("cd-button cd-apply", footer, "Apply new order", () => this.#apply());
            this.#applyButton.disabled = true;

            this.#list.querySelector(".mp-current")?.scrollIntoView({block: "nearest"});
      }

      static #make(tag, className, parent, text) {
            const element = document.createElement(tag);
            if(className) element.className = className;
            if(text != null) element.textContent = text;
            parent.appendChild(element);
            return element;
      }

      #makeButton(className, parent, text, onClick) {
            const button = ModalMoveProduct.#make("button", className, parent, text);
            button.type = "button";
            button.addEventListener("click", onClick);
            return button;
      }

      /** These move the product and finish, along with anything that's been dragged first. */
      #createQuickMoves(body) {
            const row = ModalMoveProduct.#make("div", "mp-quick", body);
            this.#makeButton("cd-button", row, "Move first", () => this.#sendTo(1));
            this.#makeButton("cd-button", row, "Move last", () => this.#sendTo(Infinity));
            const position = ModalMoveProduct.#make("label", "mp-position", row, "Move to position");
            this.#positionField = document.createElement("input");
            this.#positionField.type = "number";
            this.#positionField.min = "1";
            this.#positionField.value = this.#product.LineItemOrder();
            position.appendChild(this.#positionField);
            const go = () => {
                  const place = parseInt(this.#positionField.value);
                  if(place >= 1) this.#sendTo(place);
                  else this.#positionField.focus();
            };
            this.#positionField.addEventListener("focus", () => this.#positionField.select());
            this.#positionField.addEventListener("keydown", (event) => {
                  if(event.key !== "Enter") return;
                  event.preventDefault();
                  go();
            });
            this.#makeButton("cd-button", row, "Go", go);
      }

      #createList(body) {
            this.#list = ModalMoveProduct.#make("div", "mp-list", body);
            document.querySelectorAll("#orderProductBody > .ord-prod-model-item").forEach((element) => {
                  const product = ko.contextFor(element).$data;
                  const row = ModalMoveProduct.#make("div", "mp-row", this.#list);
                  row.classList.toggle("mp-current", product === this.#product);
                  ModalMoveProduct.#make("span", "mp-grip", row);
                  ModalMoveProduct.#make("span", "mp-number", row);
                  ModalMoveProduct.#make("span", "mp-name", row, element.querySelector("input[id^='productDescription']")?.value.trim() || "(no name)");
                  ModalMoveProduct.#make("span", "mp-price", row, "$" + (Number(product.TotalPrice()) || 0).toFixed(2));
                  this.#models.set(row, product);
            });
            this.#original = this.#order;
            this.#showOrder();

            //as on the design board (JobBoard.js)
            new Sortable(this.#list, {
                  animation: 120, swapThreshold: 1, direction: "vertical", draggable: ".mp-row", ghostClass: "sortable-ghost",
                  forceFallback: true, fallbackOnBody: true, fallbackClass: "mp-dragcard", fallbackTolerance: 3,
                  onEnd: () => this.#showOrder()
            });
      }

      get #order() {return [...this.#list.children].map((row) => this.#models.get(row));}

      #showOrder() {
            [...this.#list.children].forEach((row, index) => {row.querySelector(".mp-number").textContent = index + 1;});
            if(this.#applyButton) this.#applyButton.disabled = this.#order.every((product, index) => product === this.#original[index]);
      }

      /** @param {number} place 1-based */
      #sendTo(place) {
            const row = this.#list.querySelector(".mp-current");
            row.remove();
            this.#list.insertBefore(row, this.#list.children[place - 1] ?? null);
            this.#apply();
      }

      #apply() {
            const isMoved = setProductOrder(this.#order);
            this.hide();
            if(isMoved) Toast.notify("Products re-ordered", 3000, {position: "top-right"});
      }
}
