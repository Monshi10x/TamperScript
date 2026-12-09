
class MenuMap extends LHSMenuWindow {

      //VARIABLES
      #markers = [];
      SHOW_DEBUG = true;

      //FIELDS
      #f_qty;
      #f_page1;
      #f_createProductBtn;
      #f_truckPackingAndSetupTime;
      #f_searchField;
      #f_setInstallBtn;
      #f_mapContainer;
      #f_timeContainer;
      #f_searchContainer;
      #f_travelDistanceMeters;
      #f_travelTimeMins;
      #f_createParts_DivideEqually;
      #f_createParts_DivideBy$Percentage;
      #f_numberOfMobilisations;
      #f_travelRate;
      #f_mobilisationContainer;
      #f_settingsContainer;
      #f_setting_excludeEWPs;
      #f_setting_excludeArtwork;
      #f_setting_addToSpecificProductsOnly;
      #f_fuelContainer;
      #f_addFuel;
      #f_fuelUsagePer100km;
      #f_fuelSummary;
      #f_dumpItems;
      #f_dumpRemainingTravelBtn;

      static TRAVEL_PART_DESCRIPTION = "TRAVEL [Automatic]";
      /** Fuel for the trip, added/updated/removed alongside every TRAVEL [Automatic] part.
       *  Its pricing template is [Part Rate] x [Total Quantity] x [Litres]: qty stays 1, litres go in the template's Litres field and the $/L is the part's own rate in Corebridge. */
      static FUEL_PART_NAME = "Fuel - Diesel 1L";
      static FUEL_PART_DESCRIPTION = "FUEL [Automatic]";
      /** Ford Ranger 3.2L diesel: official combined ~8.3-9.2 L/100km, real-world loaded work use ~11 */
      static DEFAULT_FUEL_USAGE_PER_100KM = 11;

      /** The LHS "Travel" item's warning icon shows when the quote's travel is short of the trip by this many minutes or more */
      static TRAVEL_SHORTFALL_ALLOWANCE_MINS = 10;
      static #coverageWarningIcon = null;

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
            this.#f_page1 = this.getPage(0);

            this.CreateGUI();

            document.addEventListener("googleMapLoaded", (e) => {
                  if(googleMap == null || googleMapContainer == null) return;

                  this.onGoogleMapHasLoaded();
            });
      }

      CreateGUI() {
            //this.clearPages(0);
            ///SEARCH
            this.#f_searchContainer = createDivStyle5(null, "Search", this.#f_page1)[1];

            this.#f_searchField = createInput_Infield("Search", null, "width:calc(100% - 16px);", async () => { }, this.#f_searchContainer, false, null);
            this.#f_searchField[1].style.cssText += "width:100%;";

            this.#f_setInstallBtn = createButton("Set As Install Address", null, async () => {
                  await this.onsetOrderInstallAddress();
            }, this.#f_searchContainer);

            ///TIMES
            this.#f_timeContainer = createDivStyle5(null, "Times", this.#f_page1)[1];

            this.#f_travelDistanceMeters = createInput_Infield("Distance To", 0, "width:200px;", () => { }, this.#f_timeContainer, false, 1, {postfix: "km"});
            setFieldDisabled(true, this.#f_travelDistanceMeters[1], this.#f_travelDistanceMeters[0]);

            this.#f_travelTimeMins = createInput_Infield("Travel Time To", 0, "width:200px;", () => { }, this.#f_timeContainer, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_travelTimeMins[1], this.#f_travelTimeMins[0]);

            ///MOBILISATION
            this.#f_mobilisationContainer = createDivStyle5(null, "Mobilisation", this.#f_page1)[1];

            this.#f_truckPackingAndSetupTime = createInput_Infield("Truck Packing And Setup Time", 30, "width:200px;", () => { }, this.#f_mobilisationContainer, false, 5, {postfix: "mins"});

            this.#f_numberOfMobilisations = createInput_Infield("Number of Mobilisations", 1, "width:200px;", () => {this.updateFuelSummary();}, this.#f_mobilisationContainer, false, 1, {postfix: ""});

            ///FUEL (added/updated with travel)
            this.#f_fuelContainer = createDivStyle5(null, "Fuel", this.#f_page1)[1];

            this.#f_addFuel = createCheckbox_Infield("Add Fuel (" + MenuMap.FUEL_PART_NAME + ")", MenuMap.#readSetting("travelFuel_addFuel", true), "width:220px;", () => {
                  MenuMap.#saveSetting("travelFuel_addFuel", this.#f_addFuel[1].checked);
                  this.updateFuelSummary();
            }, this.#f_fuelContainer);

            this.#f_fuelUsagePer100km = createInput_Infield("Fuel Usage (Ford Ranger 3.2L)", MenuMap.#readSetting("travelFuel_usagePer100km", MenuMap.DEFAULT_FUEL_USAGE_PER_100KM), "width:220px;", () => {
                  MenuMap.#saveSetting("travelFuel_usagePer100km", this.fuelUsagePer100km);
                  this.updateFuelSummary();
            }, this.#f_fuelContainer, false, 0.5, {postfix: "L/100km"});

            this.#f_fuelSummary = createText("", "width:calc(100% - 20px);margin:5px 10px;font-size:12px;", this.#f_fuelContainer);
            this.updateFuelSummary();

            document.addEventListener("loadedPredefinedModifiers", (e) => {
                  let dropdownOptions = [];
                  let modifierOptions = getModifierDropdown_Name_Price_Cost("Travel IH");
                  modifierOptions.forEach((element) => {
                        dropdownOptions.push(createDropdownOption(element.Name, element.Name));
                  });
                  this.#f_travelRate = createDropdown_Infield("Travel Rate", 5, null, dropdownOptions, () => { }, this.#f_mobilisationContainer);
            });

            ///SETTINGS
            this.#f_settingsContainer = createDivStyle5(null, "Settings", this.#f_page1)[1];

            this.#f_setting_excludeEWPs = createCheckbox_Infield("Exclude EWPs", true, "width:20%;", () => { }, this.#f_settingsContainer);
            this.#f_setting_excludeArtwork = createCheckbox_Infield("Exclude Artwork", true, "width:20%;", () => { }, this.#f_settingsContainer);

            this.#f_setting_addToSpecificProductsOnly = createTextarea("Add To Specific Products Only (separate by comma) i.e. 1,3,5", "", "", () => { });
            this.#f_settingsContainer.appendChild(this.#f_setting_addToSpecificProductsOnly);

            ///CREATE
            this.#f_createParts_DivideEqually = createButton('Create -> Split Equally', "margin:0px;width:50%", async () => {
                  await this.Create("Split Equally");
            });
            this.footer.appendChild(this.#f_createParts_DivideEqually);

            this.#f_createParts_DivideBy$Percentage = createButton('Create -> Divide By $ Percentage', "margin:0px;width:50%", async () => {
                  await this.Create("Divide By $ Percentage");
            });
            this.footer.appendChild(this.#f_createParts_DivideBy$Percentage);

            ///DUMP REMAINING TRAVEL (items added after the customer agreed the travel: only these items change)
            this.#f_dumpItems = createInput_Infield("Item No(s) for remaining travel, e.g. 6,7 or 6-8", "", "float:left;width:calc(40% - 10px);margin:5px;box-sizing:border-box;", null, this.footer, false, null);
            this.#f_dumpItems[1].style.cssText += "width:100%;";
            this.#f_dumpItems[1].addEventListener("keydown", async (event) => {
                  if(event.key === "Enter") await this.openDumpRemainingTravel();
            });
            this.#f_dumpRemainingTravelBtn = createButton("Dump Remaining Travel Into Item(s)", "margin:5px;width:calc(60% - 10px);background-color:" + COLOUR.Orange + ";border-color:" + COLOUR.Orange + ";", async () => {
                  await this.openDumpRemainingTravel();
            }, this.footer);
      }

      onGoogleMapHasLoaded() {
            this.#f_mapContainer = createDivStyle5(null, "Map", this.#f_page1)[1];

            GoogleMap.borrowGoogleMap(this.#f_mapContainer);

            googleMapContainer.style.cssText += "width:calc(100%);height:600px;";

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

            if(ko.travelDistance) $(this.#f_travelDistanceMeters[1]).val(ko.travelDistance);
            if(ko.travelTime) $(this.#f_travelTimeMins[1]).val(ko.travelTime);
            if(ko.numberOfMobilisations) $(this.#f_numberOfMobilisations[1]).val(ko.numberOfMobilisations);
            if(ko.truckPackingAndSetupTime) $(this.#f_truckPackingAndSetupTime[1]).val(ko.truckPackingAndSetupTime);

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

                  this.formattedAddressString = this.formatedAddressString(place);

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

            const components = {
                  street_number: '',
                  route: '',
                  locality: '',          // City
                  administrative_area_level_1: '', // State
                  postal_code: '',
                  country: ''
            };

            place.address_components.forEach(component => {
                  const types = component.types;
                  if(types.includes('street_number')) {
                        components.street_number = component.long_name;
                  }
                  if(types.includes('route')) {
                        components.route = component.long_name;
                  }
                  if(types.includes('locality')) {
                        components.locality = component.long_name;
                  }
                  if(types.includes('administrative_area_level_1')) {
                        components.administrative_area_level_1 = component.short_name;
                  }
                  if(types.includes('postal_code')) {
                        components.postal_code = component.long_name;
                  }
                  if(types.includes('country')) {
                        components.country = component.long_name;
                  }
            });

            // Build your final string
            const street = [components.street_number, components.route].filter(Boolean).join(' ');

            return `${street}, ${components.locality}, ${components.administrative_area_level_1}, ${components.postal_code}, ${components.country}`;
      }

      formatedAddressObject(place) {
            if(!place.address_components) {
                  throw new Error("Invalid place object: no address_components found.");
            }

            const components = {
                  street_number: '',
                  route: '',
                  locality: '',                  // City
                  administrative_area_level_1: '',// State
                  postal_code: '',
                  country: ''
            };

            place.address_components.forEach(component => {
                  const types = component.types;
                  if(types.includes('street_number')) {
                        components.street_number = component.long_name;
                  }
                  if(types.includes('route')) {
                        components.route = component.long_name;
                  }
                  if(types.includes('locality')) {
                        components.locality = component.long_name;
                  }
                  if(types.includes('administrative_area_level_1')) {
                        components.administrative_area_level_1 = component.short_name;
                  }
                  if(types.includes('postal_code')) {
                        components.postal_code = component.long_name;
                  }
                  if(types.includes('country')) {
                        components.country = component.long_name;
                  }
            });

            const street = [components.street_number, components.route].filter(Boolean).join(' ');

            return {
                  street: street || null,
                  city: components.locality || null,
                  state: components.administrative_area_level_1 || null,
                  postcode: components.postal_code || null,
                  country: components.country || null
            };
      }


      async setOrderInstallAddress() {
            let koStorageObject = getKOStorageVariable();

            koStorageObject.formattedInstallAddress = this.formattedAddressString;
            //koStorageObject.installAddress = this.#f_searchField[1].value;
            koStorageObject.travelDistance = this.#f_travelDistanceMeters[1].value || 0;
            koStorageObject.travelTime = this.#f_travelTimeMins[1].value || 0;
            koStorageObject.numberOfMobilisations = this.#f_numberOfMobilisations[1].value || 0;
            koStorageObject.truckPackingAndSetupTime = this.#f_truckPackingAndSetupTime[1].value || 0;

            if(this.SHOW_DEBUG) console.log(JSON.stringify(koStorageObject));

            setKOStorageVariable(koStorageObject);
      }

      async updateTravelFields(destinationAddress) {
            if(!destinationAddress) return;

            let updatedStats = await GoogleMap.getTravelStats(destinationAddress);

            $(this.#f_travelDistanceMeters[1]).val(roundNumber(updatedStats.distance / 1000, 2)).change();
            $(this.#f_travelTimeMins[1]).val(roundNumber(updatedStats.duration / 60, 2)).change();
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

      updateFuelSummary() {
            if(!this.#f_fuelSummary || !this.#f_fuelUsagePer100km) return;
            if(!this.addFuel) {
                  setTextIfChanged(this.#f_fuelSummary, "Fuel will not be added (and existing " + MenuMap.FUEL_PART_DESCRIPTION + " parts are removed on Create).");
                  return;
            }
            const fuel = this.getTripFuel();
            setTextIfChanged(this.#f_fuelSummary, "Trip: " + roundNumber(fuel.totalKm, 1) + " km (return x mobilisations) x " + this.fuelUsagePer100km + " L/100km = "
                  + roundNumber(fuel.litres, 2) + " L, split across products like travel and priced at the part's own $/L rate in Corebridge.");
      }

      hide() {
            super.hide();
      }

      async Create(method) {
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

            let productNumbersToAddTo = this.#f_setting_addToSpecificProductsOnly.value.replace(" ", "");
            productNumbersToAddTo = productNumbersToAddTo ? productNumbersToAddTo.split(",").map(Number) : [];
            let priceOfProductsNotIncluded = 0;

            let domProducts = document.getElementsByClassName("ord-prod-model-item");

            //Fuel is skipped (with a message) if the fuel part can't be found, so travel still gets created
            let addFuel = this.addFuel && this.#isFuelPartAvailable();
            let tripFuel = this.getTripFuel();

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
                  numProductsToDivideAgainst = productNumbersToAddTo.length;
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
                  await this.#createOrUpdateFuelPart(productNo, addFuel ? tripFuel.litres * productShare : 0, tripFuel);
            }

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
            stored.travelDistance = this.#f_travelDistanceMeters[1].value || 0;
            stored.travelTime = this.#f_travelTimeMins[1].value || 0;
            stored.numberOfMobilisations = this.#f_numberOfMobilisations[1].value || 0;
            stored.truckPackingAndSetupTime = this.#f_truckPackingAndSetupTime[1].value || 0;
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
            const modal = new Modal("Dump Remaining Travel Into Item(s)", () => { });
            modal.removeOnHide = true;
            modal.setContainerSize(760, Math.min(window.innerHeight - 220, 260 + items.length * 32));

            const body = modal.getBodyElement();
            const even = MenuMap.splitMinutes(figures.remainingMins, items, "even");
            const dollar = MenuMap.splitMinutes(figures.remainingMins, items, "dollar");
            const allZero = items.every(item => !(item.value > 0));

            createText("The trip needs " + roundNumber(figures.requiredMins, 2) + " mins of travel and the quote has " + roundNumber(figures.quoteMins, 2)
                  + " mins, so " + roundNumber(figures.remainingMins, 2) + " mins are missing. They're added to the item(s) below only: travel on every other item is left as it is.",
                  "width:calc(100% - 20px);margin:10px;font-size:13px;", body);

            const table = document.createElement("table");
            table.style = "width:calc(100% - 20px);margin:0px 10px;border-collapse:collapse;font-size:13px;color:#000;";
            const cell = (row, text, isHeader, extra = "") => {
                  const td = document.createElement(isHeader ? "th" : "td");
                  td.innerText = text;
                  td.style = "border:1px solid #bbb;padding:4px 6px;text-align:" + (isHeader ? "center" : "left") + ";" + (isHeader ? "background-color:" + COLOUR.LightBlue + ";" : "") + extra;
                  row.appendChild(td);
            };
            const header = table.insertRow();
            ["Item", "Product", "Value excl. travel", "Travel now", "+ Split Evenly", "+ By $ Percentage"].forEach(text => cell(header, text, true));
            items.forEach((item, i) => {
                  const row = table.insertRow();
                  cell(row, "#" + item.productNo, false);
                  cell(row, item.name, false, "max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;");
                  cell(row, "$" + roundNumber(item.value, 2).toFixed(2), false, "text-align:right;");
                  cell(row, roundNumber(item.travelMins, 2) + " mins", false, "text-align:right;" + (item.travelMins > 0 ? "color:" + COLOUR.Orange + ";font-weight:bold;" : ""));
                  cell(row, even[i] + " mins", false, "text-align:right;");
                  cell(row, dollar[i] + " mins", false, "text-align:right;");
            });
            body.appendChild(table);

            const notes = [];
            if(items.some(item => item.travelMins > 0)) notes.push("Items that already have travel keep it: the new minutes are added on top of their " + MenuMap.TRAVEL_PART_DESCRIPTION + " part (or a new one is added).");
            if(allZero) notes.push("None of these items has a value yet, so By $ Percentage splits evenly.");
            notes.push("Fuel isn't changed. Using Create later re-splits travel across the whole quote.");
            createText(notes.join(" "), "width:calc(100% - 20px);margin:10px;font-size:12px;color:#444;", body);

            const apply = async (mins) => {
                  modal.hide();
                  await this.#dumpTravel(items, mins);
            };
            modal.addFooterElement(createButton("Split Evenly", "width:180px;margin:7px 10px;", () => apply(even)));
            modal.addFooterElement(createButton("Split By $ Percentage", "width:200px;margin:7px 10px;", () => apply(dollar)));
            modal.addFooterElement(createButton("Cancel", "width:120px;margin:7px 10px;float:right;background-color:" + COLOUR.Orange + ";border-color:" + COLOUR.Orange + ";", () => modal.hide()));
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
       */
      async #createOrUpdateFuelPart(productNo, litres, tripFuel) {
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
            await setPartNotes(productNo, fuelPartNo, "Auto fuel: " + litresRounded + " L of " + roundNumber(tripFuel.litres, 2) + " L trip total ("
                  + roundNumber(tripFuel.totalKm, 1) + " km x " + this.fuelUsagePer100km + " L/100km, Ford Ranger 3.2L)");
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

            return oneWayMins * 2 * zeroIfNaNNullBlank(stored.numberOfMobilisations) + zeroIfNaNNullBlank(stored.truckPackingAndSetupTime);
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

      /** Tick step: shows the pulsing warning icon on the Travel item while the quote's travel is short by the allowance or more */
      static coverageTick() {
            const icon = MenuMap.#coverageWarningIcon;
            if(!icon) return;

            const coverage = MenuMap.getTravelCoverage();
            const isShort = coverage != null && roundNumber(coverage.shortMins, 2) >= MenuMap.TRAVEL_SHORTFALL_ALLOWANCE_MINS;

            setStyleIfChanged(icon, "display", isShort ? "block" : "none");
            if(!isShort) return;

            const tooltip = "Travel not fully covered: the quote has " + roundNumber(coverage.quoteMins, 0) + " mins of travel, the trip needs "
                  + roundNumber(coverage.requiredMins, 0) + " mins (short by " + roundNumber(coverage.shortMins, 0) + " mins). Open Travel and Create to update it.";
            if(icon.title !== tooltip) icon.title = tooltip;
      }
}
