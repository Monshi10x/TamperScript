/**
 * A "Find address" row above Address 1 in Corebridge's address forms: pick an address from Google's list and it fills in the fields below.
 *
 * - On the quote pages our userscript runs this (tick). On the customer, contact and order pages, which don't have that userscript, the Quick Edit extension does
 *   (addressSearchStart.js). It lives in the extension's folder because the extension can't read files outside it.
 * - Corebridge keeps many of these fields in Knockout, which only notices a change event. A value without one shows in the box but isn't saved:
 *   that's how "Use Install Address" made customers with no billing address, which then couldn't be quoted. So always fill in through fill().
 * - The row has no name or data-bind, so Corebridge never sends or sees it.
 */
class AddressSearch {
      /** What comes before "StreetTextBox" in the forms' ids */
      static #PREFIXES = ["AccountBilling", "AccountShipping", "Billing", "Shipping", "AddShipping", "PreviewShipping", "txtReqBilling", "txtReqShipping", "OrderAddress"];
      static #PRODUCT_STREET = "txtShippingAddressStreet1_"; //Step 3, a product with its own delivery address
      static #AUSTRALIAN_STATES = "ACT|NSW|NT|QLD|SA|TAS|VIC|WA";
      /** Addresses round here are listed first. Others still show */
      static #NEARBY = {north: -26.4, south: -28.4, west: 151.9, east: 153.7};
      static #KEY_FILE = "https://raw.githubusercontent.com/Monshi10x/TamperScript/main/GoogleMap/GoogleMap.js";

      static #rows = new Map(); //street field -> its row
      static #google = null;

      /** Adds the row to forms that have come onto the page. Cheap: looks up ids, and only searches Step 3 while it's showing */
      static tick() {
            for(let [street, row] of this.#rows) {
                  if(!street.isConnected || !row.isConnected) this.#rows.delete(street);
                  else {
                        let display = street.disabled ? "none" : ""; //a pickup address can't be changed
                        if(row.style.display !== display) row.style.display = display;
                  }
            }
            let streets = this.#PREFIXES.flatMap(prefix => [...document.querySelectorAll("#" + prefix + "StreetTextBox")]);
            streets.push(...document.querySelectorAll("#txtShippingStreet, #" + this.#PRODUCT_STREET + "All"));
            let step3 = document.getElementById("finalizeOrder");
            if(step3?.offsetParent) streets.push(...step3.querySelectorAll("[id^='" + this.#PRODUCT_STREET + "']"));
            for(let street of streets) if(!this.#rows.has(street)) this.#addRow(street);
      }

      /**
       * Fills in the form that a street field belongs to
       * @param {HTMLInputElement} street its Address 1 field
       * @param {{street: string, city: string, state: string, postcode: string, countryCode?: string}} address
       */
      static async fill(street, address) {
            let form = this.#getForm(street);
            let [line1, line2] = this.#splitStreet(address.street, street.maxLength);
            this.#write(street, line1);
            this.#write(form.street2, line2);
            this.#write(form.city, address.city);

            let {country} = form, code = address.countryCode;
            if(country && code && country.value !== code && [...country.options].some(option => option.value === code)) {
                  this.#write(country, code);
                  //Corebridge asks its server for that country's states
                  for(let i = 0; i < 25 && !this.#findOption(form.stateList, address.state); i++) await new Promise(resolve => setTimeout(resolve, 100));
            }
            let option = this.#findOption(form.stateList, address.state);
            if(option && form.stateList.style.display !== "none") this.#write(form.stateList, option.value);
            else this.#write(form.state, address.state);
            this.#write(form.postcode, address.postcode);
      }

      /**
       * Reads an address that was saved as text: ours ("8 Ferguson Street, Underwood, QLD, 4119, Australia") or Google's
       * ("8 Ferguson St, Underwood QLD 4119, Australia")
       */
      static readText(text) {
            text = String(text ?? "").trim();
            let google = text.match(new RegExp("^(?:(.+),\\s*)?([^,]+?)\\s+(" + this.#AUSTRALIAN_STATES + ")(?:\\s+(\\d{4}))?(?:,\\s*Australia)?$", "i"));
            if(google) return {street: google[1] ?? "", city: google[2], state: google[3].toUpperCase(), postcode: google[4] ?? "", countryCode: "AU"};

            let parts = text.split(",").map(part => part.trim());
            if(parts.length < 5) return {street: text, city: "", state: "", postcode: ""};
            let [city, state, postcode, country] = parts.slice(-4);
            return {street: parts.slice(0, -4).join(", "), city, state, postcode, countryCode: country === "Australia" ? "AU" : undefined};
      }

      /**
       * @param {google.maps.places.PlaceResult} place with its address_components
       * @param {string} [typed] what was typed to find it: Google often leaves out a unit it doesn't know
       */
      static readPlace(place, typed = "") {
            let find = (type, length = "long_name") => place.address_components.find(component => component.types.includes(type))?.[length] ?? "";
            let number = find("street_number"), unit = find("subpremise"), route = find("route");

            let typedUnit = typed.match(/^\s*(?:(unit|u|shop|suite|lot|flat|apartment|apt|level|tenancy)\s*)?([a-z]?\d+[a-z]?)\s*[\/,]?\s+(\d+[a-z]?(?:-\d+)?)\s/i)
                  ?? typed.match(/^\s*(?:(unit|u|shop|suite|lot|flat|apartment|apt|level|tenancy)\s*)?([a-z]?\d+[a-z]?)\s*\/\s*(\d+[a-z]?(?:-\d+)?)\s/i);
            if(route && !number) number = typedUnit?.[3] ?? typed.match(/^\s*(\d+[a-z]?(?:-\d+)?)\s+[a-z]/i)?.[1] ?? "";
            if(!unit && typedUnit && typedUnit[3].toLowerCase() === number.toLowerCase()) unit = (typedUnit[1] ?? "") + " " + typedUnit[2];
            //"3/8 Ferguson Street", but "Shop 3, 8 Ferguson Street". Google gives the unit back the way it was typed: "unit 3"
            unit = unit.trim().replace(/^(?:unit|u|flat|apartment|apt)\.?\s*(?=[a-z]?\d)/i, "").replace(/^[a-z]/, letter => letter.toUpperCase());
            let street = [number, route].filter(Boolean).join(" ");
            if(unit && street) street = unit + (/\s/.test(unit) ? ", " : "/") + street;

            return {
                  street: street || find("premise") || (place.types?.includes("establishment") ? place.name ?? "" : ""),
                  city: find("locality") || find("postal_town") || find("sublocality") || find("administrative_area_level_2"),
                  state: find("administrative_area_level_1", "short_name"),
                  postcode: find("postal_code"),
                  country: find("country"),
                  countryCode: find("country", "short_name")
            };
      }

      /** The form's other fields. Ids are used more than once on some pages, so each is looked for from the street field outwards */
      static #getForm(street) {
            let find = (...ids) => {
                  for(let parent = street.parentElement; parent; parent = parent.parentElement) {
                        for(let id of ids) {
                              let field = parent.querySelector("#" + CSS.escape(id));
                              if(field) return field;
                        }
                  }
                  return null;
            };
            if(street.id === "txtShippingStreet") {
                  return {street2: find("txtShippingStreet2"), city: find("txtShippingCity"), stateList: find("ddlShippingState"), postcode: find("txtShippingPostalCode")};
            }
            if(street.id.startsWith(this.#PRODUCT_STREET)) {
                  let product = street.id.slice(this.#PRODUCT_STREET.length);
                  return {street2: find("txtShippingAddressStreet2_" + product), city: find("txtShippingAddressCity_" + product),
                        stateList: find("ddShippingAddressState_" + product), postcode: find("txtShippingAddressZip_" + product)};
            }
            let prefix = street.id.replace(/StreetTextBox$/, "");
            return {street2: find(prefix + "Street2TextBox", prefix + "StreetTextBox2"), city: find(prefix + "CityTextBox"), stateList: find(prefix + "StateDropDown"),
                  state: find(prefix + "StateTextBox"), postcode: find(prefix + "PostalCodeTextBox"), country: find(prefix + "AddressCountryDropdown")};
      }

      static #write(field, value) {
            if(!field || field.value === (value ?? "")) return;
            field.value = value ?? "";
            for(let type of ["input", "change"]) field.dispatchEvent(new Event(type, {bubbles: true}));
      }

      static #findOption(list, state) {
            if(!list || !state) return null;
            let name = state.toLowerCase();
            return [...list.options].find(option => [option.value, option.text].some(text => text.trim().toLowerCase() === name)) ?? null;
      }

      /** Corebridge takes 40 characters a line in most forms */
      static #splitStreet(street, maxLength) {
            street = street ?? "";
            if(maxLength <= 0 || street.length <= maxLength) return [street, ""];
            let end = street.lastIndexOf(", ", maxLength) + 1 || street.lastIndexOf(" ", maxLength);
            if(end <= 0) end = maxLength;
            return [street.slice(0, end).replace(/,\s*$/, ""), street.slice(end).trim()];
      }

      /** The new row copies the look of the street field's own: a table row, or a div with a label in it */
      static #addRow(street) {
            let streetRow = street.closest("tr, .row");
            if(!streetRow) return;
            //closing a window swaps it for a copy, with a dead copy of our row in it
            streetRow.parentElement.querySelectorAll(":scope > .ts-addresssearch").forEach(old => {if(old.nextElementSibling === streetRow) old.remove();});

            let input = document.createElement("input");
            input.type = "text";
            input.className = street.className.replace(/\baddressText\w+|\bdefaultInput\b/g, "").trim();
            input.style.cssText = street.style.cssText;
            input.style.display = "";
            input.placeholder = "Start typing it here";
            input.title = "Pick an address from Google's list to fill in the fields below";
            input.setAttribute("aria-label", "Find address");
            input.autocomplete = "off";

            let isTable = streetRow.tagName === "TR", row = document.createElement(streetRow.tagName);
            row.className = (isTable ? "" : streetRow.className + " ") + "ts-addresssearch";
            row.style.cssText = streetRow.style.cssText;
            let streetLabel = isTable ? streetRow.cells[0] : streetRow.querySelector("span");
            let label = document.createElement(isTable ? "td" : "span");
            label.style.cssText = streetLabel?.style.cssText ?? "";
            label.textContent = "Find address:";
            let message = document.createElement("small");
            message.setAttribute("role", "status");
            if(isTable) {
                  let cell = document.createElement("td");
                  cell.append(input, message);
                  row.append(label, cell);
            } else row.append(label, input, message);

            //Enter picks from Google's list. It mustn't send Corebridge's form, or move the quote to its next step
            for(let type of ["keydown", "keypress", "keyup"]) row.addEventListener(type, event => {
                  event.stopPropagation();
                  if(event.key === "Enter") event.preventDefault();
            });
            input.addEventListener("focus", () => this.#attachGoogle(input, street, message), {once: true});

            streetRow.before(row);
            this.#rows.set(street, row);
      }

      static async #attachGoogle(input, street, message) {
            let typed = "";
            input.addEventListener("input", () => {
                  typed = input.value;
                  message.textContent = "";
            });
            try {
                  let {Autocomplete} = await (this.#google ??= this.#loadGoogle());
                  let autocomplete = new Autocomplete(input, {fields: ["address_components", "name", "types"], bounds: this.#NEARBY, strictBounds: false});
                  autocomplete.addListener("place_changed", async () => {
                        let place = autocomplete.getPlace();
                        if(!place?.address_components) {
                              message.textContent = "Pick one from the list";
                              return;
                        }
                        message.textContent = "";
                        await this.fill(street, this.readPlace(place, typed));
                        setTimeout(() => {input.value = typed = "";}); //Google writes the address in it after this
                  });
            } catch(error) {
                  this.#google = null;
                  console.warn("[AddressSearch] Google's address search didn't load", error);
                  message.textContent = "Google's address search isn't available. Please type the address in below";
            }
      }

      /** @returns {Promise<google.maps.PlacesLibrary>} */
      static async #loadGoogle() {
            let page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
            if(!page.google?.maps?.importLibrary) {
                  //the quote pages load Google's map themselves. Elsewhere it's only loaded once it's needed, with the key from its one place
                  let key = (await (await fetch(this.#KEY_FILE)).text()).match(/GOOGLE_MAP_API_KEY = "([^"]+)"/)?.[1];
                  if(!key) throw new Error("No key in " + this.#KEY_FILE);
                  await new Promise((resolve, reject) => {
                        page.tsGoogleReady = resolve;
                        let script = document.createElement("script");
                        script.src = "https://maps.googleapis.com/maps/api/js?key=" + key + "&loading=async&libraries=places&callback=tsGoogleReady";
                        script.onerror = () => reject(new Error("Google's script was blocked"));
                        document.head.append(script);
                  });
            }
            return page.google.maps.importLibrary("places");
      }
}
