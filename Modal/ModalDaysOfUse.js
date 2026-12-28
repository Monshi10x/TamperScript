/** Asks how many days a hired lift is for. Same look as the drawing windows (.tsDarkModal in Styles_Sales.css, the small parts are .du-*) */
class ModalDaysOfUse extends Modal {
      static #USUAL_DAYS = [1, 2, 3, 5, 10];

      #field;
      #addButton;
      #onAdd;
      #getProductName;

      /**
       * @param {object} options
       * @param {string} options.title
       * @param {(days: number) => string} options.getProductName what the product will be called, shown as the days change
       * @param {(days: number) => void} options.onAdd
       */
      constructor({title, getProductName, onAdd}) {
            super(title, null);
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;
            this.#getProductName = getProductName;
            this.#onAdd = onAdd;

            const container = this.container;
            container.classList.add("tsDarkModal", "mp-modal", "du-modal");
            container.style.width = "min(400px, calc(100% - 40px))";
            container.style.height = "auto";
            container.style.minHeight = "0px";

            const body = this.getBodyElement();
            body.innerHTML = `
                  <div class="cd-top"><div class="mp-titles"><div class="cd-path">Lift hire</div><h1></h1></div><button type="button" class="cd-button cd-iconbtn cd-close" title="Close" aria-label="Close">\u00d7</button></div>
                  <div class="du-days">
                        <label for="ts-days-of-use">Days of use</label>
                        <div class="du-stepper"><button type="button" class="cd-button" data-step="-1" aria-label="One day less">\u2212</button><input id="ts-days-of-use" type="number" min="1" step="1" value="1" autocomplete="off"><button type="button" class="cd-button" data-step="1" aria-label="One day more">+</button></div>
                        <div class="du-usual">${ModalDaysOfUse.#USUAL_DAYS.map(days => `<button type="button" class="cd-button" data-days="${days}">${days}</button>`).join("")}</div>
                        <p></p>
                  </div>
                  <div class="mp-footer cd-actions"><button type="button" class="cd-button" data-cancel>Cancel</button><button type="button" class="cd-button cd-apply">Add to quote</button></div>`;
            body.querySelector("h1").textContent = title;
            this.#field = body.querySelector("input");
            this.#addButton = body.querySelector(".cd-apply");

            this.#field.addEventListener("input", () => this.#update());
            body.addEventListener("click", (event) => {
                  const button = event.target.closest("button");
                  if(!button) return;
                  if(button.dataset.step) this.#setDays(Math.max(1, (this.#days || 0) + Number(button.dataset.step)));
                  else if(button.dataset.days) this.#setDays(Number(button.dataset.days));
                  else if(button === this.#addButton) this.#add();
                  else this.hide();
            });
            //Corebridge listens for Enter on the whole page: it goes to the next step, or saves the quote
            for(const type of ["keydown", "keypress", "keyup"]) this.modalOpaqueBackground.addEventListener(type, (event) => {
                  if(event.key !== "Enter" && event.key !== "Escape") return;
                  event.stopPropagation();
                  if(event.key === "Enter" && event.target.closest("button")) return;
                  event.preventDefault();
                  //on the way up, so that no part of the press reaches Corebridge once the window is gone
                  if(type !== "keyup") return;
                  if(event.key === "Escape") this.hide();
                  else if(event.target === this.#field) this.#add();
            });
            this.#update();
            this.#field.focus();
            this.#field.select();
      }

      /** @returns {number} whole days, or 0 if what's typed isn't */
      get #days() {
            const days = Number(this.#field.value);
            return Number.isInteger(days) && days > 0 ? days : 0;
      }

      #setDays(days) {
            this.#field.value = days;
            this.#update();
      }

      #update() {
            const days = this.#days;
            this.#addButton.disabled = !days;
            this.getBodyElement().querySelector('[data-step="-1"]').disabled = days <= 1;
            this.getBodyElement().querySelectorAll("[data-days]").forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.days) === days)));
            this.getBodyElement().querySelector("p").textContent = days ? "Adds: " + this.#getProductName(days) : "Type a whole number of days, 1 or more.";
      }

      #add() {
            const days = this.#days;
            if(!days) return;
            this.hide();
            this.#onAdd(days);
      }
}
