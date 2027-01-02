
/**
 * "Convert" panel, pinned to the right of the quote page (user's request, in place of the Colours panel): lengths (mm, cm, m, inches, feet) and currencies.
 * Whatever field is typed in, the others in its group follow.
 *
 * Exchange rates: open.er-api.com, free and without a key. They change once a day, and its terms ask for its link beside them and for no more than about one request a day,
 * so they're kept on this computer (GM_setValue) until the next ones are out, and only asked for while the panel is open.
 *
 * Built once at startup - nothing runs on the tick.
 */
class ConvertPanel {
      static #OPEN_KEY = "convertPanel_isOpen";
      static #RATES_KEY = "convertPanel_rates";
      static #OTHER_KEY = "convertPanel_otherCurrency";
      static #RATES_URL = "https://open.er-api.com/v6/latest/AUD";
      static #MM_IN = {mm: 1, cm: 10, m: 1000, inch: 25.4, foot: 304.8};
      static #LENGTHS = {mm: ["mm", 1], cm: ["cm", 2], m: ["Metres", 4], inch: ["Inches", 3], foot: ["Feet", 4]}; //name, decimals
      static #CURRENCIES = {AUD: "Australian dollar", USD: "US dollar", CNY: "Chinese yuan"};
      static #OTHERS = {EUR: "Euro", GBP: "British pound", NZD: "New Zealand dollar", HKD: "Hong Kong dollar", SGD: "Singapore dollar", JPY: "Japanese yen", TWD: "Taiwan dollar", KRW: "Korean won", THB: "Thai baht", INR: "Indian rupee", CAD: "Canadian dollar", CHF: "Swiss franc"};

      #panel;
      #tab;
      #lengths = {};
      #feetAndInches;
      #money = {}; //by code, and "other"
      #other;
      #otherCode;
      #typed = {code: "AUD", amount: 100}; //what the currencies go by
      #rates = null; //{rates, updated, next}, times in ms
      #isAsking = false;
      #rateLine;
      #rateNote;
      #retry;

      constructor() {
            this.#otherCode = GM_getValue(ConvertPanel.#OTHER_KEY, "EUR");
            if(!(this.#otherCode in ConvertPanel.#OTHERS)) this.#otherCode = "EUR";
            try {
                  this.#rates = JSON.parse(GM_getValue(ConvertPanel.#RATES_KEY, "null"));
            } catch(error) {
                  console.warn("[TamperScript] The saved exchange rates couldn't be read", error);
            }
            this.#build();
            this.#showLengths(1000);
            this.#showMoney();
            this.#setOpen(GM_getValue(ConvertPanel.#OPEN_KEY, false));
      }

      /** @returns {number|null} the length in mm. Takes 1,234.5 and, for inches and feet, fractions (5 3/8) and 5' 6 1/2" */
      static readLength(text, unit) {
            let number = part => {
                  let found = part.trim().match(/^(?:(\d*\.?\d+|\d+\.)(?:[\s-]+(\d+)\s*\/\s*(\d+))?|(\d+)\s*\/\s*(\d+))$/);
                  if(!found) return NaN;
                  let [, whole, top, bottom, onlyTop, onlyBottom] = found;
                  return onlyTop ? onlyTop / onlyBottom : Number(whole) + (top ? top / bottom : 0);
            };
            text = String(text).replace(/,/g, "").replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]|''/g, '"').trim();
            let mm;
            if(/^[^'"]+'/.test(text)) {
                  let [feet, inches] = text.split("'");
                  inches = inches.replace(/"$/, "").trim();
                  mm = number(feet) * 304.8 + (inches ? number(inches) * 25.4 : 0);
            } else if(text.endsWith('"')) mm = number(text.slice(0, -1)) * 25.4;
            else mm = number(text) * ConvertPanel.#MM_IN[unit];
            return Number.isFinite(mm) ? mm : null;
      }

      /** 1000 mm = 3 ft 3 3/8 in, to the nearest 1/16 */
      static toFeetAndInches(mm) {
            let sixteenths = Math.round(mm / 25.4 * 16), feet = Math.floor(sixteenths / 192), inches = Math.floor((sixteenths % 192) / 16), top = sixteenths % 16, bottom = 16;
            while(top && top % 2 === 0) {
                  top /= 2;
                  bottom /= 2;
            }
            return feet + "' " + inches + (top ? " " + top + "/" + bottom : "") + '"';
      }

      #build() {
            this.#panel = this.#element("div", "cv-panel");
            this.#panel.setAttribute("role", "region");
            this.#panel.setAttribute("aria-label", "Convert");
            //Enter is Corebridge's shortcut for the next step (and saves on Step 3), and ` is ours: keep typing in here away from both
            for(let type of ["keydown", "keypress", "keyup"]) this.#panel.addEventListener(type, event => {
                  event.stopPropagation();
                  if(event.key === "Enter") event.preventDefault();
                  if(type === "keydown" && event.key === "Escape") this.#setOpen(false, {remember: true});
            });

            let top = this.#element("div", "cv-top");
            top.append(this.#element("span", "", "Convert"), this.#button("cv-hide", "Hide", "Fold this away to a tab on the edge of the page", () => this.#setOpen(false, {remember: true})));

            let lengths = this.#element("div", "cv-group");
            lengths.append(this.#element("h2", "", "Length"));
            for(let [unit, [name]] of Object.entries(ConvertPanel.#LENGTHS)) {
                  let {row, field} = this.#buildRow(name, () => {
                        let mm = ConvertPanel.readLength(field.value, unit);
                        field.toggleAttribute("data-wrong", mm === null && field.value.trim() !== "");
                        this.#showLengths(mm, unit);
                  });
                  this.#lengths[unit] = field;
                  lengths.append(row);
            }
            this.#lengths.inch.title = "Fractions work too: 5 3/8";
            this.#lengths.foot.title = "5' 6 1/2\" works too";
            this.#feetAndInches = this.#element("p", "cv-line");
            lengths.append(this.#feetAndInches);

            let money = this.#element("div", "cv-group");
            money.append(this.#element("h2", "", "Currency"));
            for(let code of [...Object.keys(ConvertPanel.#CURRENCIES), "other"]) {
                  let {row, field, label} = this.#buildRow(code, () => {
                        let amount = Number(field.value.replace(/[,$\u00a5\s]/g, "")), isWrong = !Number.isFinite(amount);
                        field.toggleAttribute("data-wrong", isWrong);
                        this.#typed = {code: this.#codeOf(code), amount: field.value.trim() === "" || isWrong ? null : amount};
                        this.#showMoney(code);
                  });
                  this.#money[code] = field;
                  field.addEventListener("focus", () => {if(this.#rates && Date.now() >= this.#rates.next) this.#askForRates();}); //left open overnight
                  if(code === "other") {
                        this.#other = this.#element("select");
                        this.#other.setAttribute("aria-label", "Another currency");
                        for(let [other, name] of Object.entries(ConvertPanel.#OTHERS)) this.#other.add(new Option(other, other, false, other === this.#otherCode));
                        for(let option of this.#other.options) option.title = ConvertPanel.#OTHERS[option.value];
                        this.#other.addEventListener("change", () => {
                              if(this.#typed.code === this.#otherCode) this.#typed = {code: "AUD", amount: this.#convert("AUD")};
                              this.#otherCode = this.#other.value;
                              GM_setValue(ConvertPanel.#OTHER_KEY, this.#otherCode);
                              this.#showMoney();
                        });
                        label.replaceWith(this.#other);
                        field.setAttribute("aria-label", "Amount in the other currency");
                  } else label.title = ConvertPanel.#CURRENCIES[code];
                  money.append(row);
            }
            this.#rateLine = this.#element("p", "cv-line");
            this.#rateNote = this.#element("p", "cv-note");
            this.#retry = this.#button("cv-retry", "Try again", "Ask for today's rates again", () => this.#askForRates());
            let source = this.#element("a", "", "Rates By Exchange Rate API"); //their terms ask for this link, in these words
            Object.assign(source, {href: "https://www.exchangerate-api.com", target: "_blank", rel: "noopener"});
            let sourceLine = this.#element("p", "cv-note");
            sourceLine.append(source);
            money.append(this.#rateLine, this.#rateNote, this.#retry, sourceLine);

            this.#panel.append(top, lengths, money);
            this.#tab = this.#button("cv-tab", "Convert", "mm, inches and feet, and currencies", () => {
                  this.#setOpen(true, {remember: true});
                  this.#lengths.mm.select();
            });
            document.body.append(this.#panel, this.#tab);
      }

      #buildRow(name, onInput) {
            let row = this.#element("div", "cv-row"), label = this.#element("label", "", name), field = this.#element("input");
            field.type = "text";
            field.inputMode = "decimal";
            field.autocomplete = "off";
            field.spellcheck = false;
            field.id = "cv-" + name.toLowerCase();
            label.htmlFor = field.id;
            field.addEventListener("input", onInput);
            field.addEventListener("focus", () => field.select());
            let copy = this.#button("cv-copy", "Copy", "Copy this number", () => {
                  if(!field.value) return;
                  GM_setClipboard(field.value.replace(/,/g, ""));
                  copy.textContent = "Copied";
                  setTimeout(() => {copy.textContent = "Copy";}, 1200);
            });
            row.append(label, field, copy);
            return {row, field, label};
      }

      /** @param {string} [typedIn] the field that's being typed in is left alone */
      #showLengths(mm, typedIn) {
            for(let [unit, field] of Object.entries(this.#lengths)) {
                  if(unit === typedIn) continue;
                  field.removeAttribute("data-wrong");
                  field.value = mm === null ? "" : (mm / ConvertPanel.#MM_IN[unit]).toLocaleString("en-AU", {maximumFractionDigits: ConvertPanel.#LENGTHS[unit][1]});
            }
            this.#feetAndInches.textContent = mm === null ? "\u00a0" : "= " + ConvertPanel.toFeetAndInches(mm) + "  (nearest 1/16\")";
      }

      #codeOf(key) {return key === "other" ? this.#otherCode : key;}

      /** @returns {number|null} */
      #convert(code) {
            let {code: from, amount} = this.#typed, rates = this.#rates?.rates;
            if(amount === null) return null;
            if(code === from) return amount;
            return rates?.[from] && rates[code] ? amount / rates[from] * rates[code] : null;
      }

      #showMoney(typedIn) {
            for(let [key, field] of Object.entries(this.#money)) {
                  if(key === typedIn) continue;
                  field.removeAttribute("data-wrong");
                  field.value = this.#convert(this.#codeOf(key))?.toLocaleString("en-AU", {minimumFractionDigits: 2, maximumFractionDigits: 2}) ?? "";
            }
            let rates = this.#rates?.rates;
            this.#rateLine.textContent = rates ? "1 USD = " + (1 / rates.USD).toFixed(4) + " AUD = " + (rates.CNY / rates.USD).toFixed(4) + " CNY" : "";
      }

      #showRateNote(problem = "") {
            let date = this.#rates && new Date(this.#rates.updated).toLocaleDateString("en-AU", {day: "numeric", month: "short", year: "numeric"});
            this.#rateNote.textContent = this.#isAsking ? "Getting today's rates\u2026" : problem ? problem + (date ? " These are from " + date + "." : "") : "Market rates, " + date + ". A bank or card charges more.";
            this.#rateNote.toggleAttribute("data-wrong", !!problem && !this.#isAsking);
            this.#retry.hidden = !problem || this.#isAsking;
      }

      async #askForRates() {
            if(this.#isAsking) return;
            this.#isAsking = true;
            this.#showRateNote();
            let problem = "";
            try {
                  let response = await fetch(ConvertPanel.#RATES_URL, {credentials: "omit", signal: AbortSignal.timeout(15000)});
                  if(!response.ok) throw new Error("It answered " + response.status);
                  let reply = await response.json();
                  if(reply.result !== "success" || !(reply.rates?.USD > 0) || !(reply.rates?.CNY > 0)) throw new Error(reply["error-type"] || "There are no rates in its answer");
                  this.#rates = {rates: reply.rates, updated: reply.time_last_update_unix * 1000, next: reply.time_next_update_unix * 1000};
                  GM_setValue(ConvertPanel.#RATES_KEY, JSON.stringify(this.#rates));
            } catch(error) {
                  console.warn("[TamperScript] Exchange rates:", error);
                  problem = "Couldn't get today's rates.";
            }
            this.#isAsking = false;
            let typing = Object.keys(this.#money).find(key => this.#money[key] === document.activeElement);
            this.#showMoney(typing);
            this.#showRateNote(problem);
      }

      #setOpen(isOpen, {remember = false} = {}) {
            this.#panel.hidden = !isOpen;
            this.#tab.hidden = isOpen;
            if(remember) GM_setValue(ConvertPanel.#OPEN_KEY, isOpen);
            if(!isOpen) return;
            if(!this.#rates || Date.now() >= this.#rates.next) this.#askForRates();
            else this.#showRateNote();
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
