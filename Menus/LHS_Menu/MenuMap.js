
class MenuMap extends LHSMenuWindow {

      //VARIABLES
      #markers = [];
      SHOW_DEBUG = true;

      //FIELDS
      #f_workspace;
      #f_truckPackingAndSetupTime;
      #f_searchField;
      /** What the field said when its address was picked from Google's list */
      #pickedText;
      #f_setInstallBtn;
      #f_mapContainer;
      #f_travelDistanceMeters;
      #f_travelTimeMins;
      #f_createParts_DivideEqually;
      #f_createParts_DivideBy$Percentage;
      #f_numberOfMobilisations;
      #f_travelRate;
      #f_mobilisationContainer;
      #f_setting_excludeEWPs;
      #f_setting_excludeArtwork;
      #f_setting_addToSpecificProductsOnly;
      #f_addFuel;
      #f_fuelUsagePer100km;
      #f_fuelSummary;
      #f_towingUsage = {};
      #f_dumpItems;
      #f_dumpRemainingTravelBtn;
      /** the cards' lines under their titles */
      #syncs = [];

      static TRAVEL_PART_DESCRIPTION = "TRAVEL [Automatic]";
      /** Fuel for the trip, added/updated/removed alongside every TRAVEL [Automatic] part.
       *  Its pricing template is [Part Rate] x [Total Quantity] x [Litres]: qty stays 1, litres go in the template's Litres field and the $/L is the part's own rate in Corebridge. */
      static FUEL_PART_NAME = "Fuel - Diesel 1L";
      static FUEL_PART_DESCRIPTION = "FUEL [Automatic]";
      /** Ford Ranger 3.2L diesel: official combined ~8.3-9.2 L/100km, real-world loaded work use ~11 */
      static DEFAULT_FUEL_USAGE_PER_100KM = 11;
      /**
       * The lifts are towed with the Isuzu. What it uses over the Ranger goes on the lift's own product, if there is one on the quote (user rule, v10.904); the
       * Ranger's share stays with the travel. The Spidey took a whole 100L tank to Toowoomba and back, 257 km. The scissor lift takes a third less than the Spidey.
       */
      static LIFTS = {
            spidey: {name: "Spidey", isProduct: name => /\btraccess\b|\bspidey\b/i.test(name)},
            scissor: {name: "scissor lift", isProduct: name => /\bewp\b/i.test(name) && /\bscissor\b/i.test(name)}
      };
      static DEFAULT_SPIDEY_USAGE_PER_100KM = 39;
      static SCISSOR_SHARE_OF_SPIDEY = 2 / 3;

      /** The LHS "Travel" item's warning icon shows when the quote's travel is short of the trip by this many minutes or more */
      static TRAVEL_SHORTFALL_ALLOWANCE_MINS = 10;
      static #coverageWarningIcon = null;
      /** the menu's "Dump remaining travel" row, only there while the quote is short of travel (coverageTick) */
      static #dumpRow = null;

      get travelRate() {
            return this.#f_travelRate[1].value;
      }

      get fuelUsagePer100km() {return zeroIfNaNNullBlank(this.#f_fuelUsagePer100km[1].value);}
      get addFuel() {return this.#f_addFuel[1].checked;}

      /** Fuel settings are remembered between quotes (Tampermonkey storage) */
      static #readSetting(key, fallback) {
            try {
                  if(typeof GM_getValue !== "function") return fallback;
                  const value = GM_getValue(key, fallback);
                  return value === undefined || value === null || value === "" ? fallback : value;
            } catch(error) {
                  return fallback;
            }
      }

      static #saveSetting(key, value) {
            try {
                  if(typeof GM_setValue === "function") GM_setValue(key, value);
            } catch(error) {
                  console.warn("[TamperScript] couldn't save setting " + key, error);
            }
      }

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.addPages(1);
            this.useDarkLook();
            this.container.classList.add("ts-travelmenu");
            //Corebridge's own shortcut for Enter moves the quote on. Stopped on the way up, not down (catchEnter): Google's address list needs it first
            ["keydown", "keypress", "keyup"].forEach(type => this.container.addEventListener(type, event => {if(event.key === "Enter") event.stopPropagation();}));

            this.CreateGUI();

            document.addEventListener("googleMapLoaded", (e) => {
                  if(googleMap == null || googleMapContainer == null) return;

                  this.onGoogleMapHasLoaded();
            });
      }

      CreateGUI() {
            const form = this.addDarkForm();
            this.#f_workspace = document.createElement("div");
            this.#f_workspace.className = "ld-workspace";
            form.before(this.#f_workspace);
            this.#f_workspace.append(form);

            ///SEARCH
            const addressBody = MenuCard.add(form, "Install address", "pin");
            const searchRow = document.createElement("div");
            searchRow.className = "tm-search";
            addressBody.append(searchRow);
            this.#f_searchField = createInput_Infield("Search", null, null, async () => { }, searchRow, false, null);

            this.#f_setInstallBtn = MenuMap.#makeButton("Set as install address", "ld-smallbtn", () => {if(this.#checkMobilisations()) this.onsetOrderInstallAddress();});
            searchRow.append(this.#f_setInstallBtn);

            ///TIMES
            const timesRow = MenuCard.addRow(addressBody);
            //from Google, until another is typed in
            this.#f_travelDistanceMeters = createInput_Infield("Distance there", 0, null, () => {this.updateFuelSummary();}, timesRow, false, 1, {postfix: "km"});
            this.#f_travelTimeMins = createInput_Infield("Travel time there", 0, null, () => { }, timesRow, false, 1, {postfix: "mins"});
            [this.#f_travelDistanceMeters, this.#f_travelTimeMins].forEach(field => CalculatedField.add(field));

            ///MOBILISATION
            const mobilisationBody = MenuCard.add(form, "Mobilisation", "truck");
            this.#f_mobilisationContainer = MenuCard.addRow(mobilisationBody);

            this.#f_truckPackingAndSetupTime = createInput_Infield("Truck packing and setup", 30, null, () => { }, this.#f_mobilisationContainer, false, 5, {postfix: "mins"});

            //nothing in it to start with, so that it's always somebody's decision (user rule)
            this.#f_numberOfMobilisations = createInput_Infield("Number of mobilisations", null, null, () => {this.updateFuelSummary();}, this.#f_mobilisationContainer, false, 1, {postfix: ""});
            Object.assign(this.#f_numberOfMobilisations[1], {required: true, min: 1, placeholder: "Required"});//red until it's entered (.ts-travelmenu in the CSS)
            this.#syncs.push(MenuCard.addSummary(mobilisationBody.parentElement, () => {
                  const count = this.#mobilisations;
                  return [count > 0 ? {text: count + (count === 1 ? " mobilisation" : " mobilisations")} : {text: "Mobilisations not entered", isMissing: true}];
            }));

            ///FUEL (added/updated with travel)
            const fuelBody = MenuCard.add(form, "Fuel", "fuel");
            const fuelRow = MenuCard.addRow(fuelBody);

            this.#f_addFuel = createCheckbox_Infield("Add " + MenuMap.FUEL_PART_NAME, MenuMap.#readSetting("travelFuel_addFuel", true), null, () => {
                  MenuMap.#saveSetting("travelFuel_addFuel", this.#f_addFuel[1].checked);
                  this.updateFuelSummary();
            }, fuelRow);

            this.#f_fuelUsagePer100km = createInput_Infield("Fuel usage (Ford Ranger 3.2L)", MenuMap.#readSetting("travelFuel_usagePer100km", MenuMap.DEFAULT_FUEL_USAGE_PER_100KM), null, () => {
                  MenuMap.#saveSetting("travelFuel_usagePer100km", this.fuelUsagePer100km);
                  this.updateFuelSummary();
            }, fuelRow, false, 0.5, {postfix: "L/100km"});

            //towing a lift: the scissor's follows the Spidey's, until another is typed in
            const towingRow = MenuCard.addRow(fuelBody);
            const spidey = this.#f_towingUsage.spidey = createInput_Infield("Isuzu towing the Spidey", MenuMap.#readSetting("travelFuel_spideyPer100km", MenuMap.DEFAULT_SPIDEY_USAGE_PER_100KM), null, () => {
                  MenuMap.#saveSetting("travelFuel_spideyPer100km", zeroIfNaNNullBlank(spidey[1].value));
                  this.#updateScissorUsage();
                  this.updateFuelSummary();
            }, towingRow, false, 0.5, {postfix: "L/100km"});
            const ownScissor = MenuMap.#readSetting("travelFuel_scissorPer100km", "");
            const scissor = this.#f_towingUsage.scissor = createInput_Infield("Isuzu towing the scissor lift", ownScissor, null, () => {
                  MenuMap.#saveSetting("travelFuel_scissorPer100km", CalculatedField.of(scissor).isManual ? zeroIfNaNNullBlank(scissor[1].value) : "");
                  this.updateFuelSummary();
            }, towingRow, false, 0.5, {postfix: "L/100km"});
            CalculatedField.add(scissor);
            if(ownScissor !== "") CalculatedField.of(scissor).setManual();
            this.#updateScissorUsage();

            this.#f_fuelSummary = document.createElement("small");
            this.#f_fuelSummary.className = "lb-note";
            fuelBody.append(this.#f_fuelSummary);
            this.updateFuelSummary();

            document.addEventListener("loadedPredefinedModifiers", (e) => {
                  let dropdownOptions = [];
                  let modifierOptions = getModifierDropdown_Name_Price_Cost("Travel IH");
                  modifierOptions.forEach((element) => {
                        dropdownOptions.push(createDropdownOption(element.Name, element.Name));
                  });
                  this.#f_travelRate = createDropdown_Infield("Travel rate", 0, null, dropdownOptions, () => { }, this.#f_mobilisationContainer);
                  //one or two people, as for an install (user rule). Two unless it's changed
                  const rates = WorkCards.travelRates(this.#f_travelRate[1]);
                  if(!rates) return;
                  dropdownSetSelectedValue(this.#f_travelRate[1], rates.find(({people}) => people === 2).value);
                  this.#f_mobilisationContainer.prepend(WorkCards.rateButtons(this.#f_travelRate, rates, "People travelling and hourly rate").buttons);
                  this.#f_mobilisationContainer.style.gridTemplateColumns = "minmax(140px,1.2fr) minmax(0,1fr) minmax(0,1.2fr)";
            });

            ///SETTINGS
            const settingsBody = MenuCard.add(form, "Which products", "sliders");
            const excludeRow = MenuCard.addRow(settingsBody);
            this.#f_setting_excludeEWPs = createCheckbox_Infield("Exclude EWPs", true, null, () => { }, excludeRow);
            this.#f_setting_excludeArtwork = createCheckbox_Infield("Exclude artwork", true, null, () => { }, excludeRow);

            this.#f_setting_addToSpecificProductsOnly = createTextarea("Only these products, e.g. 1,3,5 (empty = all of them)", "", null, () => { }, settingsBody);
            this.#f_setting_addToSpecificProductsOnly.setAttribute("aria-label", "Add to these products only");
            const selectButton = MenuMap.#makeButton("Select products", "ld-smallbtn tm-select", () => this.#openProductPicker());
            selectButton.title = "Pick them from a list of the quote's products";
            settingsBody.append(selectButton);
            this.#syncs.push(MenuCard.addSummary(settingsBody.parentElement, () => {
                  const text = this.#f_setting_addToSpecificProductsOnly.value.trim();
                  return [{text: text ? "Only " + text : "All of them"}];
            }));

            ///DUMP REMAINING TRAVEL (items added after the customer agreed the travel: only these items change)
            const dumpRow = document.createElement("div");
            dumpRow.className = "lb-form tm-dump";
            this.#f_dumpItems = createInput_Infield("Item no(s) for remaining travel, e.g. 6,7 or 6-8", "", null, null, dumpRow, false, null);
            this.#f_dumpItems[1].addEventListener("keydown", async (event) => {
                  if(event.key === "Enter") await this.openDumpRemainingTravel();
            });
            this.#f_dumpRemainingTravelBtn = MenuMap.#makeButton("Dump remaining travel into item(s)", "ld-action", () => this.openDumpRemainingTravel());
            dumpRow.append(this.#f_dumpRemainingTravelBtn);
            dumpRow.hidden = true;
            MenuMap.#dumpRow = dumpRow;

            ///CREATE
            this.#f_createParts_DivideEqually = MenuMap.#makeButton("Create, split equally", "ld-action ld-primary", () => this.Create("Split Equally"));
            this.#f_createParts_DivideBy$Percentage = MenuMap.#makeButton("Create, split by $ percentage", "ld-action ld-primary", () => this.Create("Divide By $ Percentage"));
            this.footer.append(dumpRow, this.#f_createParts_DivideEqually, this.#f_createParts_DivideBy$Percentage);
      }

      static #makeButton(text, className, onClick) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = className;
            button.textContent = text;
            button.addEventListener("click", onClick);
            return button;
      }

      onGoogleMapHasLoaded() {
            this.#f_mapContainer = document.createElement("div");
            this.#f_mapContainer.className = "ld-results tm-map";
            this.#f_workspace.append(this.#f_mapContainer);

            GoogleMap.borrowGoogleMap(this.#f_mapContainer);

            googleMapContainer.style.cssText += "width:100%;height:100%;";

      }

      show() {
            super.show();

            (async () => {
                  await this.bindAutoComplete();
                  await this.loadOrderAddress();
                  await GoogleMap.showDirections(this.#f_searchField[1].value);
                  await this.updateTravelFields(this.#f_searchField[1].value);
            })();
      }

      async loadOrderAddress() {
            let ko = getKOStorageVariable();
            if(!ko) return;

            this.#calculatedFields.forEach(({field, key, flag}) => {
                  const calculated = CalculatedField.of(field);
                  if(!ko[key] || calculated.isManual) return;
                  if(ko.typedTravel & flag) {
                        field[1].value = ko[key];
                        calculated.setManual();
                  } else calculated.set(ko[key]);
            });
            if(ko.numberOfMobilisations) $(this.#f_numberOfMobilisations[1]).val(ko.numberOfMobilisations);
            if(ko.truckPackingAndSetupTime) $(this.#f_truckPackingAndSetupTime[1]).val(ko.truckPackingAndSetupTime);
            this.#syncs.forEach(sync => sync());
            this.updateFuelSummary();

            if(!ko.formattedInstallAddress) return;

            if(this.SHOW_DEBUG) console.log(ko);

            $(this.#f_searchField[1]).val(ko.formattedInstallAddress);
      }

      async onsetOrderInstallAddress() {
            GoogleMap.deleteAllMapMarkers();
            GoogleMap.deleteAllDirections();

            await GoogleMap.showDirections(this.#f_searchField[1].value);
            await this.updateTravelFields(this.#f_searchField[1].value);
            await this.setOrderInstallAddress();
      }

      async bindAutoComplete() {
            await google.maps.importLibrary("places");

            this.placeAutocomplete = new google.maps.places.Autocomplete(this.#f_searchField[1], {
                  fields: ["formatted_address", "geometry", "name", "address_components", "icon"],
                  strictBounds: false,
            });
            this.placeAutocomplete.bindTo('bounds', googleMap);

            this.placeAutocomplete.addListener("place_changed", async () => {
                  let place = this.placeAutocomplete.getPlace();

                  if(!place) return;

                  if(!place.address_components) {
                        Toast.warn("Please pick the address from the list", 4000, {position: "top-right"});
                        return;
                  }
                  this.formattedAddressString = this.formatedAddressString(place);
                  this.#pickedText = this.#f_searchField[1].value;

                  GoogleMap.deleteAllMapMarkers();
                  GoogleMap.deleteAllDirections();

                  let address = place.formatted_address;

                  if(!place.geometry || !place.geometry.location) {
                        window.alert("No details available for input: '" + place.name + "'");
                        return;
                  }

                  if(place.geometry.viewport) {
                        googleMap.fitBounds(place.geometry.viewport);
                  } else {
                        googleMap.setCenter(place.geometry.location);
                        googleMap.setZoom(17);
                  }

                  GoogleMap.createMarker(place.geometry.location, "<b style='color:black'>" + address + "</b>");

                  await GoogleMap.showDirections(address);
                  await this.updateTravelFields(address);
            });
      }


      formatedAddressString(place) {
            if(!place.address_components) {
                  throw new Error("Invalid place object: no address_components found.");
            }
            const {street, city, state, postcode, country} = AddressSearch.readPlace(place);
            return `${street}, ${city}, ${state}, ${postcode}, ${country}`;
      }

      async setOrderInstallAddress() {
            let koStorageObject = getKOStorageVariable();

            //what was picked from Google's list, unless the field has something else in it now, such as the address the quote already had.
            //(that was wiped whenever travel was created again without searching for it again)
            const text = this.#f_searchField[1].value.trim();
            const oldAddress = koStorageObject.formattedInstallAddress;
            koStorageObject.formattedInstallAddress = (text === this.#pickedText?.trim() ? this.formattedAddressString : text) || undefined;
            if(koStorageObject.formattedInstallAddress !== oldAddress) InstallDelivery.onAddressChanged(koStorageObject);
            this.#putTravelFigures(koStorageObject);

            if(this.SHOW_DEBUG) console.log(JSON.stringify(koStorageObject));

            setKOStorageVariable(koStorageObject);
      }

      async updateTravelFields(destinationAddress) {
            if(!destinationAddress) return;

            let updatedStats = await GoogleMap.getTravelStats(destinationAddress);

            CalculatedField.of(this.#f_travelDistanceMeters).set(roundNumber(updatedStats.distance / 1000, 2), {hasChange: true});
            CalculatedField.of(this.#f_travelTimeMins).set(roundNumber(updatedStats.duration / 60, 2), {hasChange: true});
            this.updateFuelSummary();
      }

      /** Return-trip fuel for all mobilisations: {totalKm, litres} */
      getTripFuel() {
            const oneWayKm = zeroIfNaNNullBlank(this.#f_travelDistanceMeters?.[1]?.value);
            const mobilisations = zeroIfNaNNullBlank(this.#f_numberOfMobilisations?.[1]?.value);
            const totalKm = oneWayKm * 2 * mobilisations;
            const litres = totalKm * this.fuelUsagePer100km / 100;
            return {totalKm, litres};
      }

      #updateScissorUsage() {
            if(!this.#f_towingUsage.scissor) return;
            CalculatedField.of(this.#f_towingUsage.scissor).set(roundNumber(zeroIfNaNNullBlank(this.#f_towingUsage.spidey[1].value) * MenuMap.SCISSOR_SHARE_OF_SPIDEY, 1));
      }

      /** @returns {{productNo: number, name: string, usage: number, litres: number}[]} the quote's lifts, and the fuel towing each takes over the Ranger's for the same trip */
      #getTowedLifts() {
            const {totalKm} = this.getTripFuel();
            return getProductNames().flatMap((productName, i) => {
                  const kind = Object.keys(MenuMap.LIFTS).find(key => MenuMap.LIFTS[key].isProduct(productName));
                  if(!kind) return [];
                  const usage = zeroIfNaNNullBlank(this.#f_towingUsage[kind][1].value);
                  return [{productNo: i + 1, name: MenuMap.LIFTS[kind].name, usage, litres: Math.max(0, usage - this.fuelUsagePer100km) * totalKm / 100}];
            });
      }

      updateFuelSummary() {
            if(!this.#f_fuelSummary || !this.#f_fuelUsagePer100km) return;
            if(!this.addFuel) {
                  setTextIfChanged(this.#f_fuelSummary, "Fuel will not be added (and existing " + MenuMap.FUEL_PART_DESCRIPTION + " parts are removed on Create).");
                  return;
            }
            if(!(this.#mobilisations > 0)) {
                  setTextIfChanged(this.#f_fuelSummary, "Worked out once the number of mobilisations is entered.");
                  return;
            }
            const fuel = this.getTripFuel();
            setTextIfChanged(this.#f_fuelSummary, "Trip: " + roundNumber(fuel.totalKm, 1) + " km (return x mobilisations) x " + this.fuelUsagePer100km + " L/100km = "
                  + roundNumber(fuel.litres, 2) + " L, split across products like travel and priced at the part's own $/L rate in Corebridge."
                  + this.#getTowedLifts().map(lift => " Towing the " + lift.name + ": " + roundNumber(lift.litres, 2) + " L more (" + lift.usage + " instead of " + this.fuelUsagePer100km + " L/100km), on product " + lift.productNo + ".").join(""));
      }

      hide() {
            super.hide();
      }

      get #mobilisations() {return zeroIfNaNNullBlank(this.#f_numberOfMobilisations[1].value);}

      /** Google's figures. key = its name in the quote's storage, flag = its bit in typedTravel there, which says it's the user's own */
      get #calculatedFields() {
            return [{field: this.#f_travelDistanceMeters, key: "travelDistance", flag: 1}, {field: this.#f_travelTimeMins, key: "travelTime", flag: 2}];
      }

      /** the menu's figures, into the quote's storage object */
      #putTravelFigures(stored) {
            this.#calculatedFields.forEach(({field, key}) => {stored[key] = field[1].value || 0;});
            const typed = this.#calculatedFields.reduce((flags, {field, flag}) => flags | (CalculatedField.of(field).isManual ? flag : 0), 0);
            if(typed) stored.typedTravel = typed;
            else delete stored.typedTravel;
            stored.numberOfMobilisations = this.#f_numberOfMobilisations[1].value || 0;
            stored.truckPackingAndSetupTime = this.#f_truckPackingAndSetupTime[1].value || 0;
      }

      /** @returns {boolean} false, and says so, while the number of mobilisations hasn't been entered */
      #checkMobilisations() {
            if(this.#mobilisations > 0) return true;
            const [container, input] = this.#f_numberOfMobilisations;
            MenuCard.show(container);
            input.focus();
            Toast.error("Enter the number of mobilisations first.", 5000, {position: "top-right"});
            return false;
      }

      /** @returns {number[]|null} the products typed in or selected, none = all of them. null, and says so, if one isn't on the quote */
      #readProductNumbers() {
            const numProducts = getNumProducts(), {numbers, invalid} = MenuMap.parseItemNumbers(this.#f_setting_addToSpecificProductsOnly.value, numProducts);
            if(!invalid.length) return numbers;
            Toast.error("Not a product on this quote: " + invalid.join(", ") + " (products are 1 to " + numProducts + ")", 6000, {position: "top-right"});
            return null;
      }

      /** The quote's products as a list to tick, for "Only these products" */
      #openProductPicker() {
            const list = this.#f_setting_addToSpecificProductsOnly, names = getProductNames();
            if(!names.length) return Toast.notify("There are no products on the quote yet.", 4000, {position: "top-right"});
            const use = (numbers) => {
                  list.value = numbers.join(", ");
                  $(list).change();
            };
            const ticked = () => ticks.filter(tick => tick.checked).map(tick => Number(tick.value));
            const {body} = LHSMenuWindow.openPopUp({
                  title: "Select products", path: "Travel", width: 620,
                  html: `<p>Travel and fuel are shared between the products you tick, and taken off any others.</p>
                        <div class="lp-tablebox tm-picker"><table><thead><tr><th><label><input type="checkbox" aria-label="All of them">Item</label></th><th>Product</th><th>Price</th></tr></thead><tbody></tbody></table></div>`,
                  buttons: [{text: "Cancel"}, {text: "All products", onClick: () => use([])}, {text: "Use these", isMain: true, onClick: () => use(ticked())}]
            });
            const table = body.querySelector("tbody"), all = body.querySelector("thead input"), useButton = body.querySelector(".lp-main");
            const chosen = MenuMap.parseItemNumbers(list.value, names.length).numbers;
            const ticks = names.map((name, i) => {
                  const row = table.insertRow(), label = document.createElement("label"), tick = document.createElement("input");
                  tick.type = "checkbox";
                  tick.value = i + 1;
                  tick.checked = chosen.includes(i + 1);
                  tick.setAttribute("aria-label", "Item " + (i + 1) + ", " + name);
                  label.append(tick, String(i + 1));
                  row.insertCell().append(label);
                  row.insertCell().textContent = name;
                  row.cells[1].title = name;
                  const setting = [["ewp", this.#f_setting_excludeEWPs, "Exclude EWPs"], ["artwork", this.#f_setting_excludeArtwork, "Exclude artwork"]].find(([word, [, box]]) => box.checked && name.toLowerCase().includes(word));
                  if(setting) {
                        const note = document.createElement("small");
                        const isTowed = Object.values(MenuMap.LIFTS).some(lift => lift.isProduct(name));
                        note.textContent = isTowed ? "Only gets its extra towing fuel while " + setting[2] + " is ticked" : "Gets none while " + setting[2] + " is ticked";
                        row.cells[1].append(note);
                  }
                  row.insertCell().textContent = "$" + roundNumber(zeroIfNaNNullBlank(getProductPrice(i + 1)), 2).toFixed(2);
                  //anywhere on the row
                  row.addEventListener("click", ({target}) => {if(!target.closest("label")) tick.click();});
                  return tick;
            });
            const sync = () => {
                  const count = ticked().length;
                  all.checked = count === ticks.length;
                  all.indeterminate = count > 0 && count < ticks.length;
                  useButton.disabled = !count;
                  setTextIfChanged(useButton, count ? "Use " + (count === 1 ? "this product" : "these " + count + " products") : "Use these");
            };
            all.addEventListener("change", () => {
                  ticks.forEach(tick => {tick.checked = all.checked;});
                  sync();
            });
            table.addEventListener("change", sync);
            sync();
      }

      async Create(method) {
            if(!this.#checkMobilisations()) return;
            const productNumbersToAddTo = this.#readProductNumbers();
            if(!productNumbersToAddTo) return;
            this.minimize();

            await this.onsetOrderInstallAddress();

            let totalOrderPrice = 0;
            let totalOrderPriceLessTravel = 0;
            let travelPrices = [];
            let numProducts = getNumProducts();
            let numProductsToDivideAgainst = numProducts;
            let productNames = getProductNames();
            let numberOfMobilisations = this.#f_numberOfMobilisations[1].value;

            let totalTravelMins = zeroIfNaNNullBlank(this.#f_travelTimeMins[1].value) * 2 * numberOfMobilisations + zeroIfNaNNullBlank(this.#f_truckPackingAndSetupTime[1].value);
            let totalTravelDistance = zeroIfNaNNullBlank(this.#f_travelDistanceMeters[1].value) * 2 * numberOfMobilisations;

            let priceOfProductsNotIncluded = 0;

            let domProducts = document.getElementsByClassName("ord-prod-model-item");

            //Fuel is skipped (with a message) if the fuel part can't be found, so travel still gets created
            let addFuel = this.addFuel && this.#isFuelPartAvailable();
            let tripFuel = this.getTripFuel();
            let towedLifts = this.#getTowedLifts();

            //delete travel-auto (and fuel-auto) parts from those that dont need it anymore
            for(let i = 0; i < numProducts; i++) {

                  let partNamesInProduct = getPartNamesInProduct(i + 1);
                  let travelPartNo = null;
                  let travelPrice = 0;
                  let fuelPartNo = null;
                  let fuelPrice = 0;
                  let productPrice = getProductPrice(i + 1);
                  let productNumberIsPartOfList = productNumbersToAddTo.includes(i + 1);
                  let productNumberListEmpty = productNumbersToAddTo.length == 0;
                  let includesTravel = false;

                  for(let j = 0; j < partNamesInProduct.length; j++) {
                        if(partNamesInProduct[j] == MenuMap.TRAVEL_PART_DESCRIPTION) {
                              travelPartNo = j + 1;
                              includesTravel = true;
                              travelPrice = this.#getPartHeaderPrice(domProducts[i], j);
                        }
                        if(partNamesInProduct[j] == MenuMap.FUEL_PART_DESCRIPTION) {
                              fuelPartNo = j + 1;
                              fuelPrice = this.#getPartHeaderPrice(domProducts[i], j);
                        }
                  }

                  //"excluding travel" = the product's own value: travel AND fuel are both left out (splits and $0 checks)
                  travelPrices.push({
                        productNo: i + 1,
                        includesTravel: includesTravel,
                        productPrice: productPrice,
                        travelPrice: travelPrice,
                        fuelPrice: fuelPrice,
                        excludedFromCalculations: false,
                        priceExcludingTravel: productPrice - travelPrice - fuelPrice
                  });

                  if(productNumberIsPartOfList) continue;
                  if(travelPartNo == null && towedLifts.some(lift => lift.productNo === i + 1)) continue; //its towing fuel is put right at the end
                  if(/*doesn't include travel or fuel*/travelPartNo == null && fuelPartNo == null) continue;

                  //no value of its own, or travel limited to other products -> remove travel and fuel together
                  if(travelPrices[i].priceExcludingTravel == 0 || !productNumberListEmpty) {
                        await this.#deleteParts(i + 1, [travelPartNo, fuelPartNo]);

                        travelPrices[i] = {
                              productNo: i + 1,
                              includesTravel: false,
                              productPrice: productPrice,
                              travelPrice: 0,
                              fuelPrice: 0,
                              excludedFromCalculations: false,
                              priceExcludingTravel: productPrice - travelPrice - fuelPrice
                        };
                  }
            }

            for(let i = 0; i < numProducts; i++) {

                  //totalOrderPrice += productPrice;
                  totalOrderPriceLessTravel += travelPrices[i].priceExcludingTravel;

                  //if not part of list
                  if(productNumbersToAddTo.length != 0 && !productNumbersToAddTo.includes(i + 1)) {
                        numProductsToDivideAgainst--;
                        priceOfProductsNotIncluded += travelPrices[i].priceExcludingTravel;
                        travelPrices[i].excludedFromCalculations = true;
                        continue;
                  }

                  if(travelPrices[i].priceExcludingTravel == 0 && !productNumbersToAddTo.includes(i + 1)) {
                        numProductsToDivideAgainst--;
                        priceOfProductsNotIncluded += travelPrices[i].priceExcludingTravel;
                        travelPrices[i].excludedFromCalculations = true;
                        continue;
                  }

                  //if ewp
                  if(productNames[i].toLowerCase().includes("ewp") && this.#f_setting_excludeEWPs[1].checked) {
                        numProductsToDivideAgainst--;
                        priceOfProductsNotIncluded += travelPrices[i].priceExcludingTravel;
                        travelPrices[i].excludedFromCalculations = true;
                        continue;
                  }

                  //if artwork
                  if(productNames[i].toLowerCase().includes("artwork") && this.#f_setting_excludeArtwork[1].checked) {
                        numProductsToDivideAgainst--;
                        priceOfProductsNotIncluded += travelPrices[i].priceExcludingTravel;
                        travelPrices[i].excludedFromCalculations = true;
                        continue;
                  }
            }

            //if product numbers specified
            if(productNumbersToAddTo.length != 0) {
                  //one that's on the list but left out as an EWP or artwork gets no share, so the others have all of it
                  numProductsToDivideAgainst = productNumbersToAddTo.filter(productNo => !travelPrices[productNo - 1].excludedFromCalculations).length;
            }

            //Final Creation
            for(let i = 0; i < numProducts; i++) {
                  let productPrice = getProductPrice(i + 1);
                  let productPriceLessTravel = travelPrices[i].priceExcludingTravel;


                  if(travelPrices[i].excludedFromCalculations == true) continue;

                  let productNo = i + 1;
                  let partIndex = getNumPartsInProduct(productNo); //last index by default

                  let productIncludesTravelAlready = {value: false, index: null};
                  let partNamesInProduct = getPartNamesInProduct(productNo);

                  for(let j = 0; j < partNamesInProduct.length; j++) {
                        if(partNamesInProduct[j] != MenuMap.TRAVEL_PART_DESCRIPTION) continue;

                        productIncludesTravelAlready.value = true;
                        productIncludesTravelAlready.index = j + 1;
                        partIndex = j + 1;
                  }

                  //this product's share of the trip - the same share is used for travel time and fuel
                  let productShare = 0;

                  let travelPrices_reduced = travelPrices.filter(item => item["excludedFromCalculations"] === false);

                  if(method == "Split Equally") {
                        productShare = 1 / numProductsToDivideAgainst;
                  } else if(method == "Divide By $ Percentage") {

                        let isAllZeros = travelPrices_reduced.every(item => item['priceExcludingTravel'] === 0);


                        if(isAllZeros) {
                              productShare = 1 / numProductsToDivideAgainst;
                        } else {
                              productShare = productPriceLessTravel / (totalOrderPriceLessTravel - priceOfProductsNotIncluded);
                        }
                  }

                  let productTravelTime = totalTravelMins * productShare;

                  if(productIncludesTravelAlready.value == false) {
                        await AddPart("Install - IH", productNo);
                        partIndex++;
                        console.log("adding part ", productNo, partIndex);
                        await setPartDescription(productNo, partIndex, MenuMap.TRAVEL_PART_DESCRIPTION);
                        setPartDescriptionDisabled(productNo, partIndex, true);
                        await setTravelTimeMHD(productNo, partIndex, productTravelTime, 0, 0);
                        await setTravelType(productNo, partIndex, this.travelRate);
                        await savePart(productNo, partIndex);
                  } else if(productIncludesTravelAlready.value == true) {
                        console.log("opening part ", productNo, partIndex);
                        await openPart(productNo, partIndex);
                        await setTravelTimeMHD(productNo, partIndex, productTravelTime, 0, 0);
                        await setTravelType(productNo, partIndex, this.travelRate);
                        await savePart(productNo, partIndex);
                  }

                  //FUEL [Automatic] - same product, same share as travel
                  let lift = towedLifts.find(lift => lift.productNo === productNo);
                  if(lift) lift.share = tripFuel.litres * productShare;
                  else await this.#createOrUpdateFuelPart(productNo, addFuel ? tripFuel.litres * productShare : 0, tripFuel);
            }

            //towing a lift: on its own product, also when EWPs are left out of the travel
            for(const lift of towedLifts) await this.#createOrUpdateFuelPart(lift.productNo, addFuel ? lift.litres + (lift.share ?? 0) : 0, tripFuel, lift);

            Toast.notify("Done", 3000, {position: "top-right"});
      }

      //DUMP REMAINING TRAVEL INTO ITEM(S)
      //Travel already agreed with the customer stays on its items: only the shortfall (trip needs - quote has) is added, to the items typed in.

      /** "6, 7, 9-11" -> [6, 7, 9, 10, 11] (sorted, unique); {numbers, invalid} where invalid lists anything that isn't an item on the quote */
      static parseItemNumbers(text, numProducts) {
            const numbers = new Set();
            const invalid = [];
            for(const token of String(text || "").split(/[,;\s]+/).filter(Boolean)) {
                  const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
                  const from = range ? Number(range[1]) : Number(token);
                  const to = range ? Number(range[2]) : Number(token);
                  if(!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > numProducts) {
                        invalid.push(token);
                        continue;
                  }
                  for(let n = from; n <= to; n++) numbers.add(n);
            }
            return {numbers: [...numbers].sort((a, b) => a - b), invalid};
      }

      /**
       * Splits minutes across items: "even" or "dollar" (by each item's value excluding travel and fuel; even if they're all $0).
       * Rounded to 0.01 min, with the rounding left on the last item so the total is exact.
       * @param {{productNo:number, value:number}[]} items
       * @returns {number[]} minutes per item, same order
       */
      static splitMinutes(totalMins, items, method) {
            if(!items.length) return [];
            const totalValue = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
            const byDollar = method === "dollar" && totalValue > 0;
            const shares = items.map(item => byDollar ? Math.max(0, item.value) / totalValue : 1 / items.length);
            const mins = shares.map(share => roundNumber(totalMins * share, 2));
            const assigned = mins.slice(0, -1).reduce((sum, m) => sum + m, 0);
            mins[mins.length - 1] = roundNumber(totalMins - assigned, 2);
            return mins;
      }

      /** Trip minutes from the menu's fields: (one-way x 2 x mobilisations) + packing/setup */
      #requiredTravelMinsFromFields() {
            return zeroIfNaNNullBlank(this.#f_travelTimeMins[1].value) * 2 * zeroIfNaNNullBlank(this.#f_numberOfMobilisations[1].value)
                  + zeroIfNaNNullBlank(this.#f_truckPackingAndSetupTime[1].value);
      }

      /** Stores the menu's travel figures on the quote (as Create does) without touching the stored install address */
      #storeTravelFigures() {
            const stored = getKOStorageVariable();
            if(!stored) return;
            this.#putTravelFigures(stored);
            setKOStorageVariable(stored);
      }

      /** Knockout part view-model (1-based numbers) */
      #koPart(productNo, partNo) {
            const product = ko.contextFor(document.querySelector(Field.Product(productNo)))?.$data;
            return product && typeof product.Parts === "function" ? product.Parts()[partNo - 1] : null;
      }

      /** {productNo, name, value (excl. travel + fuel parts), travelMins (all travel already on it)} */
      #dumpItemInfo(productNo) {
            const domProduct = document.getElementsByClassName("ord-prod-model-item")[productNo - 1];
            const partNames = getPartNamesInProduct(productNo);
            let value = getProductPrice(productNo);
            let travelMins = 0;
            for(let j = 0; j < partNames.length; j++) {
                  if(partNames[j] == MenuMap.TRAVEL_PART_DESCRIPTION || partNames[j] == MenuMap.FUEL_PART_DESCRIPTION) value -= this.#getPartHeaderPrice(domProduct, j);
                  travelMins += MenuMap.#getPartTravelMins(this.#koPart(productNo, j + 1));
            }
            return {productNo, name: getProductNames()[productNo - 1] || "", value, travelMins};
      }

      /** Footer button: checks the item numbers and the shortfall, then shows the split options */
      async openDumpRemainingTravel() {
            const numProducts = getNumProducts();
            const {numbers, invalid} = MenuMap.parseItemNumbers(this.#f_dumpItems[1].value, numProducts);
            if(invalid.length) {
                  Toast.error("Not an item on this quote: " + invalid.join(", ") + " (items are 1 to " + numProducts + ")", 6000, {position: "top-right"});
                  return;
            }
            if(!numbers.length) {
                  Toast.error("Type the item number(s) to put the remaining travel into, e.g. 6,7 or 6-8", 6000, {position: "top-right"});
                  return;
            }
            if(!this.#checkMobilisations()) return;
            const requiredMins = this.#requiredTravelMinsFromFields();
            if(!(zeroIfNaNNullBlank(this.#f_travelTimeMins[1].value) > 0)) {
                  Toast.error("No travel time yet: set the install address first.", 6000, {position: "top-right"});
                  return;
            }
            const quoteMins = MenuMap.getQuoteTravelMins();
            const remainingMins = roundNumber(requiredMins - quoteMins, 2);
            if(!(remainingMins > 0)) {
                  Toast.notify("Nothing to add: the quote already has " + roundNumber(quoteMins, 0) + " mins of travel and the trip needs " + roundNumber(requiredMins, 0) + " mins.", 6000, {position: "top-right"});
                  return;
            }

            const items = numbers.map(productNo => this.#dumpItemInfo(productNo));
            this.#showDumpModal(items, {requiredMins, quoteMins, remainingMins});
      }

      #showDumpModal(items, figures) {
            const even = MenuMap.splitMinutes(figures.remainingMins, items, "even");
            const dollar = MenuMap.splitMinutes(figures.remainingMins, items, "dollar");
            const allZero = items.every(item => !(item.value > 0));

            const notes = [];
            if(items.some(item => item.travelMins > 0)) notes.push("Items that already have travel keep it: the new minutes are added on top of their " + MenuMap.TRAVEL_PART_DESCRIPTION + " part (or a new one is added).");
            if(allZero) notes.push("None of these items has a value yet, so By $ Percentage splits evenly.");
            notes.push("Fuel isn't changed. Using Create later re-splits travel across the whole quote.");

            const {body} = LHSMenuWindow.openPopUp({
                  title: "Dump remaining travel",
                  path: "Travel",
                  html: `<p>The trip needs ${roundNumber(figures.requiredMins, 2)} mins of travel and the quote has ${roundNumber(figures.quoteMins, 2)} mins, so
                        <b>${roundNumber(figures.remainingMins, 2)} mins</b> are missing. They're added to the item(s) below only: travel on every other item is left as it is.</p>
                        <div class="lp-tablebox"><table><thead><tr><th>Item</th><th>Product</th><th>Value excl. travel</th><th>Travel now</th><th>+ Split evenly</th><th>+ By $ percentage</th></tr></thead><tbody></tbody></table></div>
                        <p class="lp-note"></p>`,
                  buttons: [
                        {text: "Cancel"},
                        {text: "Split by $ percentage", isMain: true, onClick: () => this.#dumpTravel(items, dollar)},
                        {text: "Split evenly", isMain: true, onClick: () => this.#dumpTravel(items, even)}
                  ]
            });
            body.querySelector(".lp-note").textContent = notes.join(" ");
            const table = body.querySelector("tbody");
            items.forEach((item, i) => {
                  const row = table.insertRow();
                  ["#" + item.productNo, item.name, "$" + roundNumber(item.value, 2).toFixed(2), roundNumber(item.travelMins, 2) + " mins", even[i] + " mins", dollar[i] + " mins"].forEach(text => {row.insertCell().textContent = text;});
                  row.cells[1].title = item.name;
                  row.cells[3].classList.toggle("lp-warn", item.travelMins > 0);
            });
      }

      /** Adds each item's minutes to its TRAVEL [Automatic] part, adding the part (Install - IH, this menu's travel rate) if it has none */
      async #dumpTravel(items, minsPerItem) {
            this.minimize();
            this.#storeTravelFigures();

            for(let i = 0; i < items.length; i++) {
                  const mins = minsPerItem[i];
                  if(!(mins > 0)) continue;
                  const productNo = items[i].productNo;
                  let partNo = this.#findPartByDescription(productNo, MenuMap.TRAVEL_PART_DESCRIPTION);

                  if(partNo == null) {
                        await AddPart("Install - IH", productNo);
                        partNo = getNumPartsInProduct(productNo);
                        await setPartDescription(productNo, partNo, MenuMap.TRAVEL_PART_DESCRIPTION);
                        setPartDescriptionDisabled(productNo, partNo, true);
                        await setTravelTimeMHD(productNo, partNo, mins, 0, 0);
                        if(this.travelRate) await setTravelType(productNo, partNo, this.travelRate);
                  } else {
                        //keep what's on it (as minutes, whatever mix of minutes/hours/days it was in) and its rate
                        const existingMins = MenuMap.#getPartTravelMins(this.#koPart(productNo, partNo), true);
                        await openPart(productNo, partNo);
                        await setTravelTimeMHD(productNo, partNo, roundNumber(existingMins + mins, 2), 0, 0);
                  }
                  await savePart(productNo, partNo);
            }

            Toast.notify("Added " + roundNumber(minsPerItem.reduce((sum, m) => sum + m, 0), 2) + " mins of travel to item(s) " + items.map(item => "#" + item.productNo).join(", "), 4000, {position: "top-right"});
      }

      /** Price shown in a part's header (.partPrice, written by partInfoTick) */
      #getPartHeaderPrice(domProduct, partIndexZeroBased) {
            const header = domProduct.getElementsByClassName("ord-prod-part-header")[partIndexZeroBased];
            const label = header ? header.getElementsByClassName("partPrice")[0] : null;
            return label ? zeroIfNaNNullBlank(parseFloat(label.textContent.replace(/\$|,/g, ""))) : 0;
      }

      /** Deletes parts by 1-based number, highest first so the remaining numbers stay valid */
      async #deleteParts(productNo, partNumbers) {
            const toDelete = partNumbers.filter((partNo) => partNo != null).sort((a, b) => b - a);
            for(const partNo of toDelete) {
                  await DeletePart(productNo, partNo);
            }
      }

      #findPartByDescription(productNo, description) {
            const partNames = getPartNamesInProduct(productNo);
            const index = partNames.indexOf(description);
            return index >= 0 ? index + 1 : null;
      }

      #isFuelPartAvailable() {
            const exists = Array.isArray(predefinedParts_Name_Id) && predefinedParts_Name_Id.some((entry) => entry.key === MenuMap.FUEL_PART_NAME);
            if(!exists) Toast.error("Fuel not added: part '" + MenuMap.FUEL_PART_NAME + "' wasn't found in Corebridge. Travel is still created.", 8000, {position: "top-right"});
            return exists;
      }

      /**
       * Adds, updates or removes this product's FUEL [Automatic] part ("Fuel - Diesel 1L": qty 1, litres in the template's Litres field).
       * litres <= 0 (fuel turned off, no distance) removes an existing fuel part.
       * lift (from #getTowedLifts) = the product is a lift, so the litres are for towing it, plus its share of the trip (lift.share) if it has one.
       */
      async #createOrUpdateFuelPart(productNo, litres, tripFuel, lift = null) {
            let fuelPartNo = this.#findPartByDescription(productNo, MenuMap.FUEL_PART_DESCRIPTION);
            let litresRounded = roundNumber(litres, 2);

            if(!(litresRounded > 0)) {
                  if(fuelPartNo != null) await DeletePart(productNo, fuelPartNo);
                  return;
            }

            if(fuelPartNo == null) {
                  await AddPart(MenuMap.FUEL_PART_NAME, productNo);
                  fuelPartNo = getNumPartsInProduct(productNo);
                  await setPartDescription(productNo, fuelPartNo, MenuMap.FUEL_PART_DESCRIPTION);
                  setPartDescriptionDisabled(productNo, fuelPartNo, true);
            } else {
                  await openPart(productNo, fuelPartNo);
            }

            await setPartQty(productNo, fuelPartNo, 1);
            await setFuelLitres(productNo, fuelPartNo, litresRounded);
            //internal note so the figure can be checked later
            const share = lift ? lift.share ?? 0 : litres, notes = [];
            if(lift) notes.push("Towing fuel: " + roundNumber(lift.litres, 2) + " L over the Ford Ranger's (" + roundNumber(tripFuel.totalKm, 1) + " km x (" + lift.usage + " - " + this.fuelUsagePer100km
                  + ") L/100km, Isuzu towing the " + lift.name + ")");
            if(share > 0) notes.push("Auto fuel: " + roundNumber(share, 2) + " L of " + roundNumber(tripFuel.litres, 2) + " L trip total ("
                  + roundNumber(tripFuel.totalKm, 1) + " km x " + this.fuelUsagePer100km + " L/100km, Ford Ranger 3.2L)");
            await setPartNotes(productNo, fuelPartNo, notes.join(". "));
            await savePart(productNo, fuelPartNo);
      }

      Description() {
            return "";
      }

      //TRAVEL COVERAGE WARNING (LHS menu "Travel" item)

      /** Called once by initLHSMenu with the Travel item's warning icon */
      static registerCoverageWarningIcon(iconElement) {
            MenuMap.#coverageWarningIcon = iconElement;
      }

      /**
       * Travel the whole trip needs: (one-way mins x 2 x mobilisations) + packing/setup, as last stored by the Travel menu
       * (Set As Install Address / Create). null if travel hasn't been set up on this quote.
       */
      static getRequiredTravelMins() {
            let stored;
            try {
                  stored = getKOStorageVariable();
            } catch(error) {
                  return null;
            }
            if(!stored) return null;

            const oneWayMins = zeroIfNaNNullBlank(stored.travelTime);
            if(!(oneWayMins > 0)) return null;

            //one at least, while the number hasn't been entered
            return oneWayMins * 2 * (zeroIfNaNNullBlank(stored.numberOfMobilisations) || 1) + zeroIfNaNNullBlank(stored.truckPackingAndSetupTime);
      }

      /** Travel minutes across every part of the quote ("Travel IH" modifiers, plus "Travel IH (ea)" x part qty), read from the Knockout view-models */
      static getQuoteTravelMins() {
            const productBody = document.querySelector(".ord-prod-body");
            if(!productBody) return 0;
            const orderVM = ko.contextFor(productBody)?.$parent;
            const products = orderVM && typeof orderVM.OrderProducts === "function" ? orderVM.OrderProducts() : [];

            let total = 0;
            for(const product of products) {
                  const parts = typeof product.Parts === "function" ? product.Parts() : [];
                  for(const part of parts) total += MenuMap.#getPartTravelMins(part);
            }
            return total;
      }

      /** totalOnly: just the part's "Travel IH" (total) minutes, leaving out "Travel IH (ea)" */
      static #getPartTravelMins(part, totalOnly = false) {
            const unwrap = ko.utils.unwrapObservable;
            const modifiers = Array.isArray(part?.ProductPartModifiers) ? part.ProductPartModifiers : [];
            let partMins = 0;

            for(const modifier of modifiers) {
                  //Corebridge prefixes some modifier names ("x_Travel IH"): the shown name is the last piece
                  const name = String(unwrap(modifier?.Name) || "").split("_").pop().trim();
                  const isEach = name === "Travel IH (ea)";
                  if(name !== "Travel IH" && !isEach) continue;
                  if(isEach && totalOnly) continue;

                  const variables = unwrap(modifier.Variables) || [];
                  let modifierMins = 0;
                  for(let i = 0; i < variables.length; i++) {
                        const variable = variables[i];
                        const label = String(unwrap(variable.Label) || unwrap(variable.BaseTemplateVariable?.Label) || "").toLowerCase();
                        const value = zeroIfNaNNullBlank(parseFloat(unwrap(variable.Value)));
                        //Minutes / Hours / Days (8h), in that order if the label isn't readable
                        const unit = label.startsWith("min") ? 0 : label.startsWith("hour") ? 1 : label.startsWith("day") ? 2 : i;
                        if(unit === 0) modifierMins += value;
                        else if(unit === 1) modifierMins += value * 60;
                        else if(unit === 2) modifierMins += value * dayHours * 60;
                  }

                  partMins += isEach ? modifierMins * zeroIfNaNNullBlank(unwrap(part.Quantity)) : modifierMins;
            }
            return partMins;
      }

      /** {requiredMins, quoteMins, shortMins}, or null if travel hasn't been set up on this quote */
      static getTravelCoverage() {
            const requiredMins = MenuMap.getRequiredTravelMins();
            if(requiredMins == null) return null;
            const quoteMins = MenuMap.getQuoteTravelMins();
            return {requiredMins, quoteMins, shortMins: requiredMins - quoteMins};
      }

      /** Tick step: while the quote's travel is short by the allowance or more, shows the pulsing warning icon on the Travel item and the menu's Dump remaining travel row */
      static coverageTick() {
            const icon = MenuMap.#coverageWarningIcon, dumpRow = MenuMap.#dumpRow;
            if(!icon && !dumpRow) return;

            const coverage = MenuMap.getTravelCoverage();
            const isShort = coverage != null && roundNumber(coverage.shortMins, 2) >= MenuMap.TRAVEL_SHORTFALL_ALLOWANCE_MINS;

            if(dumpRow && dumpRow.hidden === isShort) dumpRow.hidden = !isShort;
            if(!icon) return;
            setStyleIfChanged(icon, "display", isShort ? "block" : "none");
            if(!isShort) return;

            const tooltip = "Travel not fully covered: the quote has " + roundNumber(coverage.quoteMins, 0) + " mins of travel, the trip needs "
                  + roundNumber(coverage.requiredMins, 0) + " mins (short by " + roundNumber(coverage.shortMins, 0) + " mins). Open Travel and Create to update it.";
            if(icon.title !== tooltip) icon.title = tooltip;
      }
}

/**
 * A new quote with an install address is delivered there: once Step 3 is open, it changes Corebridge's In-Store Pickup to Installed, with the customer
 * location "Other" (the customer's own location is often their billing address) and the install address filled in (user rule, v10.878).
 *
 * It decides once for each install address, and deliverySet in the quote's storage says how, so a delivery that's changed by hand afterwards stays:
 * SET = done, LEFT = it had been chosen by hand already, MOVED = it was SET, and then the install address changed, so it's filled in again.
 */
class InstallDelivery {
      static #SET = 1;
      static #LEFT = 2;
      static #MOVED = 3;
      //Corebridge's own numbers
      static #PICKUP = 1;
      static #INSTALLED = 4;
      static #OTHER_LOCATION = -2;

      static #isBusy = false;

      /** @param {object} stored the quote's storage, about to be saved with another install address */
      static onAddressChanged(stored) {
            if(stored.deliverySet === this.#SET) stored.deliverySet = this.#MOVED;
            else if(stored.deliverySet === this.#LEFT) delete stored.deliverySet;
      }

      static tick() {
            //it isn't shown for a saved quote: Corebridge only changes the delivery of one on its order page (Address Info)
            if(this.#isBusy || !document.getElementById("ddlUpdateDeliveryMethod_Order")?.offsetParent) return;
            const {OrderProperties, OrderStep3} = getCorebridgePageWindow();
            if(!OrderProperties?.IsEstimate || OrderProperties.IsQuickPrice || !OrderStep3) return;
            const {formattedInstallAddress, deliverySet} = getKOStorageVariable() ?? {};
            if(!formattedInstallAddress || deliverySet === this.#SET || deliverySet === this.#LEFT) return;

            this.#isBusy = true;
            this.#decide(formattedInstallAddress)
                  .catch(error => {
                        this.#remember(this.#LEFT);//or it would be tried again every tick
                        console.error("[InstallDelivery]", error);
                        Toast.warn("The delivery couldn't be set to the install address. Please check it below.", 8000, {position: "top-right"});
                  })
                  .finally(() => {this.#isBusy = false;});
      }

      static async #decide(text) {
            //opening Step 3 loads the delivery, which would overwrite what's filled in here
            await waitForCorebridgeRequestsIdle();

            const method = document.getElementById("ddlUpdateDeliveryMethod_Order"), location = document.getElementById("ddShippingAddresses_Order");
            const street = document.getElementById("ShippingStreetTextBox"), taxGroup = document.getElementById("ddAccountLocationTaxGroups");
            const wasMoved = getKOStorageVariable().deliverySet === this.#MOVED;
            const isOurs = wasMoved && Number(method.value) === this.#INSTALLED && Number(location.value) === this.#OTHER_LOCATION;
            if(Number(method.value) !== this.#PICKUP && !isOurs) {
                  this.#remember(this.#LEFT);
                  return;
            }

            const address = AddressSearch.readText(text);
            if(!address.street || !address.city) {
                  this.#remember(this.#LEFT);
                  Toast.warn("The install address has no street or suburb, so the delivery is still In-Store Pickup: " + text, 10000, {position: "top-right"});
                  return;
            }

            const taxGroupBefore = taxGroup?.value;
            if(!isOurs) {
                  this.#choose(method, this.#INSTALLED);
                  await waitUntil(() => [...location.options].some(option => Number(option.value) === this.#OTHER_LOCATION), {interval: 50, initialDelay: 0, timeout: 10000, label: "the customer locations"});
                  this.#choose(location, this.#OTHER_LOCATION);
                  await waitUntil(() => !street.disabled, {interval: 50, initialDelay: 0, timeout: 10000, label: "the installation address"});
            }
            await AddressSearch.fill(street, address);
            //"Other" makes Corebridge clear the tax group, and the quote can't be saved without one
            if(taxGroupBefore && taxGroup.value !== taxGroupBefore) this.#choose(taxGroup, taxGroupBefore);
            this.#remember(this.#SET);
            Toast.notify("Delivery set to Installed at " + text, 6000, {position: "top-right"});
      }

      /** Corebridge only hears about it from the event */
      static #choose(list, value) {
            list.value = String(value);
            list.dispatchEvent(new Event("change", {bubbles: true}));
      }

      static #remember(deliverySet) {
            setKOStorageVariable({...getKOStorageVariable(), deliverySet});
      }
}
