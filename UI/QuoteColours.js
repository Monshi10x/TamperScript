/**
 * "Colours" panel, pinned to the right of the quote page: a colour picker for each main part of the dark page.
 *
 * - Each colour is one of the --q-... variables at the top of the "Dark quote page" section of Styles_Sales.css. The starting colours are read
 *   from there, so they're only written down once.
 * - Only the colours that were changed are kept (GM_setValue, so per computer), and they're set on <html>, where they win over the stylesheet.
 * - "Copy for Claude" copies the whole list, to be made the new starting colours in the CSS.
 *
 * Built once at startup - nothing runs on the tick.
 */
class QuoteColours {
      static #COLOURS_KEY = "quoteColours_changed";
      static #OPEN_KEY = "quoteColours_isOpen";
      /** Below this the panel would sit over the products, so it starts as its tab */
      static #ROOMY_WIDTH = 1760;
      static #GROUPS = {
            "Page": {
                  "--q-page": "Background",
                  "--q-header": "Top bar",
                  "--q-tabs": "Menu bar"
            },
            "Left containers": {
                  "--q-panel": "Background",
                  "--q-panelhead": "Heading",
                  "--q-paneledge": "Top edge light"
            },
            "Product container": {
                  "--q-strip": "Header",
                  "--q-stripedge": "Header line",
                  "--q-product": "Background",
                  "--q-productedge": "Top edge light",
                  "--q-tray": "Parts area",
                  "--q-inset": "Part being edited",
                  "--q-price": "Price box",
                  "--q-priceedge": "Price box light"
            },
            "Fields and buttons": {
                  "--q-well": "Field",
                  "--q-partfield": "Field in open part",
                  "--q-fieldedge": "Field border",
                  "--q-control": "Button",
                  "--q-soft": "Button edge light",
                  "--q-primary": "Blue button"
            },
            "Text and lines": {
                  "--q-label": "Labels",
                  "--q-edge": "Dividing lines"
            }
      };

      #defaults = {};
      #changed = {};
      #beforeReset = null;
      #rows = {};
      #onSave;
      #saveTimer = null;
      #waitingToDraw = new Map();
      #panel;
      #tab;
      #resetBtn;

      /**
       * @param {object} options
       * @param {string} options.css the text of Styles_Sales.css
       * @param {(savedStyles: string) => void} [options.onSave] called with savedStyles after a change
       */
      constructor({css, onSave = () => { }}) {
            this.#onSave = onSave;
            this.#readDefaults(css);
            this.#readSaved();
            for(let name in this.#changed) document.documentElement.style.setProperty(name, this.#changed[name]);
            this.#build();
            this.#setOpen(GM_getValue(QuoteColours.#OPEN_KEY, window.innerWidth >= QuoteColours.#ROOMY_WIDTH));
      }

      /** The changed colours as CSS, for the page's first paint on the next load (keepDarkStylesForNextLoad in Main.js) */
      get savedStyles() {
            let names = Object.keys(this.#changed);
            if(names.length === 0) return "";
            return "\n.ts-quotedark { " + names.map(name => name + ": " + this.#changed[name] + ";").join(" ") + " }\n";
      }

      #readDefaults(css) {
            let section = css.slice(Math.max(0, css.indexOf("/* ===== Dark quote page")));
            for(let names of Object.values(QuoteColours.#GROUPS)) {
                  for(let name in names) {
                        let match = section.match(new RegExp(name + ": (#[0-9a-f]{6});", "i")); //the first one is where it's set
                        if(match) this.#defaults[name] = match[1].toLowerCase();
                        else console.warn("[TamperScript] " + name + " has no six-digit colour in Styles_Sales.css, so it isn't in the Colours panel");
                  }
            }
      }

      #readSaved() {
            let saved = {};
            try {
                  saved = JSON.parse(GM_getValue(QuoteColours.#COLOURS_KEY, "{}")) || {};
            } catch(error) {
                  console.warn("[TamperScript] The saved quote colours couldn't be read, so the standard ones are used", error);
            }
            for(let name in this.#defaults) {
                  let colour = QuoteColours.#toHex(saved[name]);
                  if(colour && colour !== this.#defaults[name]) this.#changed[name] = colour;
            }
      }

      /** @returns {string|null} "#rrggbb", from that, "rrggbb", "#rgb" or "rgb" */
      static #toHex(text) {
            let digits = String(text ?? "").trim().toLowerCase().replace(/^#/, "");
            if(/^[0-9a-f]{3}$/.test(digits)) digits = digits.replace(/./g, "$&$&");
            return /^[0-9a-f]{6}$/.test(digits) ? "#" + digits : null;
      }

      #current(name) {
            return this.#changed[name] || this.#defaults[name];
      }

      #build() {
            this.#panel = this.#element("div", "qc-panel");
            this.#panel.setAttribute("role", "region");
            this.#panel.setAttribute("aria-label", "Page colours");
            //Enter is Corebridge's shortcut for the next step (and saves on Step 3), and ` is ours: keep typing in here away from both
            for(let type of ["keydown", "keypress", "keyup"]) this.#panel.addEventListener(type, event => event.stopPropagation());

            let top = this.#element("div", "qc-top");
            top.append(this.#element("span", "", "Colours"), this.#button("qc-hide", "Hide", "Fold this away to a tab on the edge of the page", () => this.#setOpen(false, {remember: true})));

            let list = this.#element("div", "qc-list");
            for(let [groupName, names] of Object.entries(QuoteColours.#GROUPS)) {
                  list.append(this.#element("div", "qc-group", groupName));
                  for(let name in names) {
                        if(this.#defaults[name]) list.append(this.#buildRow(name, names[name], groupName));
                  }
            }

            let bottom = this.#element("div", "qc-bottom");
            this.#resetBtn = this.#button("", "Reset all", "Back to the standard colours. Press again to undo", () => this.#resetAll());
            bottom.append(this.#button("qc-copy", "Copy for Claude", "Copies every colour, to paste into the chat", () => this.#copy()), this.#resetBtn);

            this.#panel.append(top, list, bottom);
            this.#tab = this.#button("qc-tab", "Colours", "Change the page's colours", () => this.#setOpen(true, {remember: true}));
            document.body.append(this.#panel, this.#tab);
      }

      #buildRow(name, label, groupName) {
            let row = this.#element("div", "qc-row");
            let labelElement = this.#element("label", "", label);
            let picker = this.#element("input");
            picker.type = "color";
            picker.id = "qc" + name;
            labelElement.htmlFor = picker.id;
            let text = this.#element("input");
            text.type = "text";
            text.maxLength = 7;
            text.spellcheck = false;
            text.autocomplete = "off";
            text.setAttribute("aria-label", groupName + ", " + label + ", colour code");
            let undo = this.#button("qc-undo", "↺", "Back to the standard colour", () => this.#set(name, this.#defaults[name]));

            picker.addEventListener("input", () => this.#set(name, picker.value));
            text.addEventListener("input", () => {
                  let colour = QuoteColours.#toHex(text.value);
                  text.setAttribute("aria-invalid", String(!colour));
                  if(colour && text.value.replace("#", "").length === 6) this.#set(name, colour);
            });
            //a short code (#fff) is only taken once it's finished, and a wrong one goes back to the colour in use
            text.addEventListener("change", () => this.#set(name, QuoteColours.#toHex(text.value) || this.#current(name)));
            text.addEventListener("keydown", event => {
                  if(event.key !== "Enter") return;
                  event.preventDefault();
                  text.blur();
            });

            row.append(labelElement, picker, text, undo);
            this.#rows[name] = {row, picker, text};
            this.#showRow(name);
            return row;
      }

      #showRow(name) {
            let {row, picker, text} = this.#rows[name];
            let colour = this.#current(name);
            if(picker.value !== colour) picker.value = colour;
            if(text.value !== colour) text.value = colour;
            text.removeAttribute("aria-invalid");
            row.toggleAttribute("data-changed", name in this.#changed);
      }

      #set(name, colour, {isReset = false} = {}) {
            if(!isReset) this.#setBeforeReset(null);
            if(colour === this.#defaults[name]) delete this.#changed[name];
            else this.#changed[name] = colour;
            this.#showRow(name);
            this.#draw(name);
            clearTimeout(this.#saveTimer);
            this.#saveTimer = setTimeout(() => this.#save(), 400);
      }

      /** Once a frame at most: dragging in the picker sends far more changes than that, and each one restyles the whole quote */
      #draw(name) {
            if(this.#waitingToDraw.size === 0) requestAnimationFrame(() => {
                  for(let [changedName, colour] of this.#waitingToDraw) {
                        if(colour) document.documentElement.style.setProperty(changedName, colour);
                        else document.documentElement.style.removeProperty(changedName);
                  }
                  this.#waitingToDraw.clear();
            });
            this.#waitingToDraw.set(name, this.#changed[name] || null);
      }

      #save() {
            GM_setValue(QuoteColours.#COLOURS_KEY, JSON.stringify(this.#changed));
            this.#onSave(this.savedStyles);
      }

      #resetAll() {
            let colours = this.#beforeReset || {};
            this.#setBeforeReset(this.#beforeReset ? null : {...this.#changed});
            for(let name in this.#defaults) this.#set(name, colours[name] || this.#defaults[name], {isReset: true});
      }

      #setBeforeReset(colours) {
            this.#beforeReset = colours && Object.keys(colours).length > 0 ? colours : null;
            this.#resetBtn.textContent = this.#beforeReset ? "Undo reset" : "Reset all";
      }

      #copy() {
            let version = "?";
            try {
                  version = GM_info.script.version;
            } catch(error) { }
            let lines = ["CoreBridge quote page colours (TamperScript v" + version + "). Please make these the standard colours."];
            for(let [groupName, names] of Object.entries(QuoteColours.#GROUPS)) {
                  lines.push("", groupName);
                  for(let name in names) {
                        if(!this.#defaults[name]) continue;
                        let was = name in this.#changed ? "  (changed from " + this.#defaults[name] + ")" : "";
                        lines.push("- " + names[name] + " [" + name + "]: " + this.#current(name) + was);
                  }
            }
            GM_setClipboard(lines.join("\n"));
            Toast.success("Colours copied. Paste them into the chat with Claude.", 3000, {position: "top-right"});
      }

      #setOpen(isOpen, {remember = false} = {}) {
            this.#panel.hidden = !isOpen;
            this.#tab.hidden = isOpen;
            if(remember) GM_setValue(QuoteColours.#OPEN_KEY, isOpen);
      }

      #element(tag, className = "", text = "") {
            let element = document.createElement(tag);
            if(className) element.className = className;
            if(text) element.textContent = text;
            return element;
      }

      #button(className, text, tip, onClick) {
            let button = this.#element("button", className, text);
            button.type = "button";
            button.title = tip;
            button.addEventListener("click", onClick);
            return button;
      }
}
