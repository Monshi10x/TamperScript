/**
 * A dropdown-style field that opens a panel of picture cards (image with its name underneath) in 2+ columns,
 * with a search box. Atlas description-card edges (CSS: .TCardPicker-* in Styles_Sales.css).
 * With isDark it's the dark menus' look, as a plain list of names, or as cards if the options have pictures: then the field shows the picked one's too.
 *
 * @example new TCardPicker({label: "Add Quick Template Product", options: [{label, img}], parent, onChange: (value) => {...}})
 */
class TCardPicker {
      static #MIN_PANEL_WIDTH = 480;
      static #PANEL_GAP = 4;

      #options = [];
      #onChange = null;
      #value = "";
      #isOpen = false;
      #onDocumentPointerDown = (event) => {if(!this.wrapper.contains(event.target) && !this.panel.contains(event.target)) this.close();};
      #onKeyDown = (event) => {if(event.key === "Escape") this.close();};
      /** Enter in the search box picks the first match. Caught before Corebridge, whose own Enter moves the quote on a step, and picked on the way up so no part of the press gets through */
      #onEnter = (event) => {
            if(event.key !== "Enter" || event.target !== this.#search) return;
            event.stopImmediatePropagation();
            event.preventDefault();
            if(event.type !== "keyup") return;
            const card = [...this.#grid.children].find(element => element.style.display !== "none");
            if(card && this.#search.value.trim()) this.#select(card.dataset.value);
      };
      #onReposition = () => this.#position();

      /**
       * @param {{label: string, options: ({label: string, value?: string, img?: string} | [string, string])[], parent?: HTMLElement, style?: string, isDark?: boolean, onChange?: (value: string) => void}} options
       *        options also takes the [text, imageUrl] pairs the icon dropdowns use
       */
      constructor({label, options = [], parent = null, style = "", isDark = false, onChange = null} = {}) {
            this.#options = options.map(option => Array.isArray(option) ?
                  {label: option[0], value: option[0], img: option[1] || ""} :
                  {label: option.label, value: option.value ?? option.label, img: option.img || ""});
            this.#onChange = onChange;

            this.wrapper = document.createElement("div");
            this.wrapper.className = "TCardPicker-field";
            if(style) this.wrapper.style.cssText = style;
            this.wrapper.tabIndex = 0;

            const labelEl = document.createElement("div");
            labelEl.className = "TCardPicker-label";
            labelEl.textContent = label;
            this.#selectedText = document.createElement("div");
            this.#selectedText.className = "TCardPicker-selected";
            this.#selectedText.textContent = "Choose...";
            const arrow = document.createElement("div");
            arrow.className = "TCardPicker-arrow";
            arrow.innerHTML = "&#9660;";
            this.wrapper.append(labelEl, this.#selectedText, arrow);

            //the panel lives on <body> (fixed), so the menu's overflow can't clip it
            this.panel = document.createElement("div");
            const hasPictures = isDark && this.#options.some(({img}) => img);
            this.wrapper.classList.toggle("TCardPicker-pictured", hasPictures);
            this.panel.className = "TCardPicker-panel" + (isDark ? " TCardPicker-dark" : "") + (hasPictures ? " TCardPicker-pictures" : "");
            this.panel.style.display = "none";
            this.#search = document.createElement("input");
            this.#search.className = "TCardPicker-search";
            this.#search.placeholder = "Search...";
            this.#search.autocomplete = "off";
            this.#grid = document.createElement("div");
            this.#grid.className = "TCardPicker-grid";
            this.panel.append(this.#search, this.#grid);

            this.wrapper.addEventListener("click", () => this.#isOpen ? this.close() : this.open());
            this.wrapper.addEventListener("keydown", (event) => {if(event.key === "Enter" || event.key === " ") {event.preventDefault(); this.open();}});
            this.#search.addEventListener("input", () => this.#filter(this.#search.value));
            //one delegated listener for every card
            this.#grid.addEventListener("click", (event) => {
                  const card = event.target.closest(".TCardPicker-card");
                  if(card) this.#select(card.dataset.value);
            });

            if(parent) parent.appendChild(this.wrapper);
      }

      #selectedText;
      #search;
      #grid;

      get value() {return this.#value;}

      /** sets the value without calling onChange */
      set value(value) {
            const option = this.#options.find(o => o.value === value);
            this.#value = option ? option.value : "";
            this.#selectedText.textContent = option ? option.label : "Choose...";
            this.wrapper.style.setProperty("--picked", option?.img ? 'url("' + option.img + '")' : "none");
      }

      open() {
            if(this.#isOpen) return;
            this.#isOpen = true;
            if(!this.#grid.childElementCount) this.#renderCards();
            if(!this.panel.isConnected) document.body.appendChild(this.panel);
            this.panel.style.display = "block";
            this.wrapper.classList.add("open");
            this.#position();
            //only while open (no listeners left behind on a closed picker)
            document.addEventListener("pointerdown", this.#onDocumentPointerDown, true);
            document.addEventListener("keydown", this.#onKeyDown);
            ["keydown", "keypress", "keyup"].forEach(type => window.addEventListener(type, this.#onEnter, true));
            window.addEventListener("resize", this.#onReposition);
            window.addEventListener("scroll", this.#onReposition, true);
            this.#search.focus();
      }

      close() {
            if(!this.#isOpen) return;
            this.#isOpen = false;
            this.panel.style.display = "none";
            this.wrapper.classList.remove("open");
            document.removeEventListener("pointerdown", this.#onDocumentPointerDown, true);
            document.removeEventListener("keydown", this.#onKeyDown);
            ["keydown", "keypress", "keyup"].forEach(type => window.removeEventListener(type, this.#onEnter, true));
            window.removeEventListener("resize", this.#onReposition);
            window.removeEventListener("scroll", this.#onReposition, true);
            if(this.#search.value) {
                  this.#search.value = "";
                  this.#filter("");
            }
      }

      /** removes the field and its panel */
      Delete() {
            this.close();
            this.panel.remove();
            this.wrapper.remove();
      }

      #select(value) {
            this.value = value;
            this.close();
            try {this.#onChange?.(this.#value);} catch(error) {console.error(error);}
      }

      #renderCards() {
            const fragment = document.createDocumentFragment();
            for(const option of this.#options) {
                  const card = document.createElement("button");
                  card.type = "button";
                  card.className = "TCardPicker-card";
                  card.dataset.value = option.value;
                  card.title = option.label;
                  const imageBox = document.createElement("div");
                  imageBox.className = "TCardPicker-image";
                  if(option.img) {
                        const img = document.createElement("img");
                        img.src = option.img;
                        img.alt = "";
                        img.loading = "lazy";
                        imageBox.appendChild(img);
                  }
                  const name = document.createElement("div");
                  name.className = "TCardPicker-name";
                  name.textContent = option.label;
                  card.append(imageBox, name);
                  fragment.appendChild(card);
            }
            this.#grid.appendChild(fragment);
      }

      #filter(term) {
            const words = term.toLowerCase().split(/\s+/).filter(Boolean);
            for(const card of this.#grid.children) {
                  const name = card.title.toLowerCase();
                  card.style.display = words.every(word => name.includes(word)) ? "" : "none";
            }
      }

      /** under the field (above it if there's no room below), at least wide enough for 2 columns, kept on screen */
      #position() {
            const rect = this.wrapper.getBoundingClientRect();
            const gap = TCardPicker.#PANEL_GAP;
            const width = Math.min(Math.max(rect.width, TCardPicker.#MIN_PANEL_WIDTH), window.innerWidth - 16);
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
            const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
            const spaceAbove = rect.top - gap - 8;
            const below = spaceBelow >= 260 || spaceBelow >= spaceAbove;
            const maxHeight = Math.max(160, Math.min(560, below ? spaceBelow : spaceAbove));
            this.panel.style.width = width + "px";
            this.panel.style.left = left + "px";
            this.panel.style.maxHeight = maxHeight + "px";
            this.panel.style.top = below ? (rect.bottom + gap) + "px" : "";
            this.panel.style.bottom = below ? "" : (window.innerHeight - rect.top + gap) + "px";
      }
}
