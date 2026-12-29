class Install extends SubMenu {

	#isOutsourced;
	#quickLookup;
	#quickLookupContainer;
	#quickItem;
	#quickInstall_sub;
	#qtyContainer;
	#qty;
	#installTimeTotalEach;
	#timeContainer;
	#install_InstallRate;
	#install_InstallMinutes;
	#install_InstallHours;
	#install_InstallDays;
	#travelContainer;
	#install_TravelRate;
	#install_TravelMinutes;
	#install_TravelHours;
	#install_TravelDays;
	#outsourceCost;
	#outsourceMarkup;
	#outsourcedContainer;

	constructor(parentObject, canvasCtx, updateFunction, sizeClass) {
		super(parentObject, canvasCtx, updateFunction, "INSTALL");

		this.#qtyContainer = createDivStyle5(null, "Quantity", this.contentContainer);

		this.#qty = createInput_Infield("Qty", 1, "width:30%;display:block;", () => { }, this.#qtyContainer[1], true, 1);

		this.#installTimeTotalEach = createDropdown_Infield("Total or Each", 1, "width:30%;display:block;margin-right:20%;", [
			createDropdownOption("Total", "Total"),
			createDropdownOption("Each", "Each"),
		], () => {this.Update();}, this.#qtyContainer[1]);

		///Outsourced
		this.#outsourcedContainer = createDivStyle5(null, "Outsourced", this.contentContainer);
		this.#isOutsourced = createCheckbox_Infield("Is Outsourced", false, null, () => {this.syncVisibilityFromState();}, this.#outsourcedContainer[1]);
		this.#outsourceCost = createInput_Infield("Outsource Cost", null, "width:30%;display:block;margin-left:40px;", () => { }, this.#outsourcedContainer[1], true, 1, {prefix: "$"});
		$(this.#outsourceCost[0]).hide();
		this.#outsourceMarkup = createInput_Infield("Markup", null, "width:30%;display:block;", () => { }, this.#outsourcedContainer[1], true, 1, {postfix: "x"});
		$(this.#outsourceMarkup[0]).hide();

		///Install Rate
		this.#timeContainer = createDivStyle5(null, "Time", this.contentContainer);
		this.#install_InstallRate = createDropdown_Infield("Install Rate", 1, "display:block;width:63%;margin-right:20%;", [], () => {/*this.Update();*/}, this.#timeContainer[1]);

		let dropdownOptions = [];
		let modifierOptions = getModifierDropdown_Name_Price_Cost("Install IH (ea)");
		modifierOptions.forEach((element) => {
			dropdownOptions.push(createDropdownOption(element.Name, element.Name));
		});
		if(dropdownOptions != null) {
			dropdownOptions.forEach((item) => {
				this.#install_InstallRate[1].add(item);
			});
		}

		///Install Times
		this.#install_InstallMinutes = createInput_Infield("Install Minutes", 0, "width:25%;display:block;margin-left:40px;", () => {/*this.Update();*/}, this.#timeContainer[1], false, 10, {min: 0});
		this.#install_InstallHours = createInput_Infield("Install Hours", 0, "width:25%;display:block", () => {/*this.Update();*/}, this.#timeContainer[1], false, 1, {min: 0});
		this.#install_InstallDays = createInput_Infield("Install Days (8h)", 0, "width:25%;display:block", () => {/*this.Update();*/}, this.#timeContainer[1], false, 1, {min: 0});


		///Quick Lookup

		this.#quickLookupContainer = createDivStyle5(null, "Quick Lookup", this.#timeContainer[1]);
		this.#quickLookup = createCheckbox_Infield("Quick Lookup", false, null, () => {
			$(this.#quickItem[0]).toggle();
			$(this.#quickInstall_sub[0]).toggle();
			this.UpdateInstallTimes();
		}, this.#quickLookupContainer[1]);

		let installTypes = [];
		let types = Object.getOwnPropertyNames(InstallTimesLookup);
		for(let i = 0; i < types.length; i++) {
			installTypes.push(createDropdownOption(types[i], types[i]));
		}
		this.#quickItem = createDropdown_Infield("Type", 0, "margin-left:40px;width:40%;", installTypes, () => {
			this.UpdateInstallLookup();
		}, this.#quickLookupContainer[1]);
		$(this.#quickItem[0]).hide();

		this.#quickInstall_sub = createDropdown_Infield_Icons_Search("Size", 0, "width:40%", 150, false, [], () => {
			this.UpdateInstallTimes();
		}, this.#quickLookupContainer[1], false);
		this.UpdateInstallLookup();
		$(this.#quickInstall_sub[0]).hide();

		///Travel Rate
		this.#travelContainer = createDivStyle5("display:none;", "Travel", this.contentContainer);

		this.#install_TravelRate = createDropdown_Infield("Travel Rate", 1, "display:block;width:63%;margin-right:20%;", [], () => {this.Update();}, this.#travelContainer[1]);

		dropdownOptions = [];
		modifierOptions = getModifierDropdown_Name_Price_Cost("Travel IH (ea)");
		modifierOptions.forEach((element) => {
			dropdownOptions.push(createDropdownOption(element.Name, element.Name));
		});
		if(dropdownOptions != null) {
			dropdownOptions.forEach((item) => {
				this.#install_TravelRate[1].add(item);
			});
		}

		///Travel Times
		this.#install_TravelMinutes = createInput_Infield("Travel Minutes", null, "width:25%;display:block;margin-left:40px", () => {this.Update();}, this.#travelContainer[1], false, 10);
		this.#install_TravelHours = createInput_Infield("Travel Hours", null, "width:25%;display:block;", () => {this.Update();}, this.#travelContainer[1], false, 1);
		this.#install_TravelDays = createInput_Infield("Travel Days (8h)", null, "width:25%;display:block;", () => {this.Update();}, this.#travelContainer[1], false, 1);

	}

	/** for MenuCard.timeRow */
	get timeFields() {return [this.#install_InstallMinutes, this.#install_InstallHours, this.#install_InstallDays];}

	/** the other fields a menu may lay out itself. The boxes ([container, content]) hide and show with what's in them */
	get layoutFields() {
		return {
			rate: this.#install_InstallRate, timeBox: this.#timeContainer, quickLookup: this.#quickLookup, quickLookupBox: this.#quickLookupContainer,
			outsourceCost: this.#outsourceCost, outsourceMarkup: this.#outsourceMarkup, travelRate: this.#install_TravelRate, travelMinutes: this.#install_TravelMinutes
		};
	}

	/**
	 * Corebridge spells the same rate differently from list to list ("Travel 2 Person (Min) $270/h" each, "Travel 2 Persons (Min) $270/h" total), so this goes by its people and price.
	 * @param {string} name an install or travel rate
	 * @param {string[]} names the list to look in
	 * @returns {string|undefined}
	 */
	static findSameRate(name, names) {
		const keyOf = (rate) => {
			const parts = /(\d) Persons?\b(.*)\$(\d+)\/h/.exec(rate);
			return parts ? [parts[1], parts[2].includes("Signarama"), parts[3]].join() : rate;
		};
		return names.includes(name) ? name : names.find(other => keyOf(other) === keyOf(name));
	}

	get isOutsourced() {return this.#isOutsourced[1].checked;}

	/** for MenuCard.addAdvanced */
	get advanced() {
		return {
			fields: [this.#qty[0], this.#installTimeTotalEach[0], this.#isOutsourced[0]],
			isChanged: () => parseFloat(this.qty) !== 1 || this.installTotalEach !== "Each" || this.#isOutsourced[1].checked
		};
	}

	/**
	 * Offers only these install rates, the first one chosen. The others are hidden, not removed, so an older saved menu keeps the rate it was quoted at.
	 * @param {{value: string, text: string}[]} rates value = Corebridge's name for the rate
	 * @returns {boolean} false if Corebridge hasn't got them all: every rate is offered then
	 */
	limitInstallRates(rates) {
		const dropdown = this.#install_InstallRate[1], options = [...dropdown.options];
		const missing = rates.filter(({value}) => !options.some(option => option.value === value));
		if(missing.length) {
			console.warn("Install rates not in Corebridge: " + missing.map(({value}) => value).join(", "));
			return false;
		}
		options.forEach(option => {
			const rate = rates.find(({value}) => value === option.value);
			option.hidden = !rate;
			if(rate) option.text = rate.text;
		});
		dropdownSetSelectedValue(dropdown, rates[0].value);
		return true;
	}

	get installTotalEach() {return this.#installTimeTotalEach[1].value;}
	set installTotalEach(value) {this.#installTimeTotalEach[1].value = value;}

	get installMinutes() {return zeroIfNaNNullBlank(this.#install_InstallMinutes[1].value);}
	set installMinutes(value) {$(this.#install_InstallMinutes[1]).val(value).change();}

	get installHours() {return zeroIfNaNNullBlank(this.#install_InstallHours[1].value);}
	set installHours(value) {$(this.#install_InstallHours[1]).val(value).change();}

	get installDays() {return zeroIfNaNNullBlank(this.#install_InstallDays[1].value);}
	set installDays(value) {$(this.#install_InstallDays[1]).val(value).change();}

	get installRate() {return this.#install_InstallRate[1].value;}
	set installRate(value) {this.#install_InstallRate[1].value = value;}

	get travelMinutes() {return zeroIfNaNNullBlank(this.#install_TravelMinutes[1].value);}
	set travelMinutes(value) {$(this.#install_TravelMinutes[1]).val(value).change();}

	get travelHours() {return zeroIfNaNNullBlank(this.#install_TravelHours[1].value);}
	set travelHours(value) {$(this.#install_TravelHours[1]).val(value).change();}

	get travelDays() {return zeroIfNaNNullBlank(this.#install_TravelDays[1].value);}
	set travelDays(value) {$(this.#install_TravelDays[1]).val(value).change();}

	get travelRate() {return this.#install_TravelRate[1].value;}
	set travelRate(value) {this.#install_TravelRate[1].value = value;}

	get qty() {return zeroIfNaNNullBlank(this.#qty[1].value);}

		getSerializedState() {
			return {
				required: this.required,
				qty: this.qty,
				installTotalEach: this.installTotalEach,
			installRate: this.installRate,
			installMinutes: this.installMinutes,
			installHours: this.installHours,
			installDays: this.installDays,
			travelRate: this.travelRate,
			travelMinutes: this.travelMinutes,
			travelHours: this.travelHours,
			travelDays: this.travelDays,
			isOutsourced: this.#isOutsourced[1].checked,
			outsourceCost: zeroIfNaNNullBlank(this.#outsourceCost[1].value),
			outsourceMarkup: zeroIfNaNNullBlank(this.#outsourceMarkup[1].value),
			quickLookup: this.#quickLookup[1].checked,
			quickItem: this.#quickItem[1].value,
			quickInstallSub: this.#quickInstall_sub[1].value
		};
	}

		applySerializedState(state = {}) {
			if(!state || typeof state !== "object") return;
			if(state.required !== undefined) {
				this.required = !!state.required;
			}

			if(state.qty !== undefined) {
				$(this.#qty[1]).val(state.qty).change();
		}
		if(state.installTotalEach !== undefined) {
			this.#installTimeTotalEach[1].value = state.installTotalEach;
		}

			setCheckboxChecked(!!state.isOutsourced, this.#isOutsourced[1]);
			this.syncVisibilityFromState();
			$(this.#outsourceCost[1]).val(state.outsourceCost ?? "").change();
			$(this.#outsourceMarkup[1]).val(state.outsourceMarkup ?? "").change();

		if(state.quickItem) {
			this.#quickItem[1].value = state.quickItem;
			this.UpdateInstallLookup();
		}

			setCheckboxChecked(!!state.quickLookup, this.#quickLookup[1]);
			setFieldHidden(!state.quickLookup, this.#quickItem[0], this.#quickItem[0]);
			setFieldHidden(!state.quickLookup, this.#quickInstall_sub[0], this.#quickInstall_sub[0]);

		if(state.quickInstallSub) {
			this.#quickInstall_sub[6]();
			this.#quickInstall_sub[1].value = state.quickInstallSub;
			this.#quickInstall_sub[7]();
		}

		if(state.installRate !== undefined) {
			dropdownSetSelectedValue(this.#install_InstallRate[1], state.installRate);
		}
		if(state.travelRate !== undefined) {
			dropdownSetSelectedValue(this.#install_TravelRate[1], state.travelRate);
		}

		this.installMinutes = state.installMinutes ?? 0;
		this.installHours = state.installHours ?? 0;
		this.installDays = state.installDays ?? 0;
		this.travelMinutes = state.travelMinutes ?? 0;
		this.travelHours = state.travelHours ?? 0;
		this.travelDays = state.travelDays ?? 0;
	}

	UpdateInstallLookup() {
		let chosenLookupType = this.#quickItem[1].value;
		let types = Object.getOwnPropertyNames(InstallTimesLookup[chosenLookupType]);
		let array = [];
		for(let i = 0; i < types.length; i++) {
			let key = Object.keys(InstallTimesLookup[chosenLookupType])[i];
			let obj = InstallTimesLookup[chosenLookupType][key];
			array.push([types[i], obj.imageURL == null ? "null" : obj.imageURL]);
		}
		deleteElement(this.#quickInstall_sub[0]);
		this.#quickInstall_sub = createDropdown_Infield_Icons_Search("Size", 0, "width:40%", 150, false, array, () => {
			this.UpdateInstallTimes();
		}, this.#quickLookupContainer[1], false);
		this.UpdateInstallTimes();

	}

	UpdateInstallTimes() {
		console.log(this.#quickItem[1].value);
		console.log(this.#quickInstall_sub[1].value);

		let chosenLookupType = this.#quickItem[1].value;

		let types = Object.getOwnPropertyNames(InstallTimesLookup[chosenLookupType]);
		for(let i = 0; i < types.length; i++) {

			let key = Object.keys(InstallTimesLookup[chosenLookupType])[i];
			let obj = InstallTimesLookup[chosenLookupType][key];

			if(key == this.#quickInstall_sub[1].value) {
				if(obj.installers == 1) {
					dropdownSetSelectedValue(this.#install_InstallRate[1], InstallLookup["1P $135"]);
				}
				if(obj.installers == 2) {
					dropdownSetSelectedValue(this.#install_InstallRate[1], InstallLookup["2P $270"]);
				}
				let mhd = getMHD(obj.minutes);
				this.installMinutes = mhd[0];
				this.installHours = mhd[1];
				this.installDays = mhd[2];
			}
		}
	}

	Update() {
		this.callback();
	}

	syncVisibilityFromState() {
		const isOutsourced = !!this.#isOutsourced[1].checked;
		const quickLookup = !!this.#quickLookup[1].checked;
		setFieldHidden(!isOutsourced, this.#outsourceMarkup[0], this.#outsourceMarkup[0]);
		setFieldHidden(!isOutsourced, this.#outsourceCost[0], this.#outsourceCost[0]);
		//an outsourced install is only a quantity, a cost and a markup
		setFieldHidden(isOutsourced, this.#timeContainer[0]);
		setFieldHidden(isOutsourced, this.#quickLookup[0]);
		setFieldHidden(!quickLookup, this.#quickItem[0], this.#quickItem[0]);
		setFieldHidden(!quickLookup, this.#quickInstall_sub[0], this.#quickInstall_sub[0]);
	}

	async Create(productNo, partIndex) {
		partIndex = await super.Create(productNo, partIndex);
		if(this.required) {
			if(this.installTotalEach == "Total") {
				if(this.#isOutsourced[1].checked) {
					await AddPart("Custom Item Cost-Markup (Total)", productNo);
					partIndex++;
					await setPartQty(productNo, partIndex, this.qty);
					await setPartDescription(productNo, partIndex, "OUTSOURCED INSTALL");
					await setPartVendorCostEa(productNo, partIndex, zeroIfNaNNullBlank(this.#outsourceCost[1].value));
					await setPartMarkup(productNo, partIndex, zeroIfNaNNullBlank(this.#outsourceMarkup[1].value));
					await savePart(productNo, partIndex);
				}
				else {
					await AddPart("Install - IH", productNo);
					partIndex++;
					await setPartQty(productNo, partIndex, this.qty);
					await setPartDescription(productNo, partIndex, "[INSTALL (total)]" + (this.#quickLookup[1].checked ? " - QL[" + this.#quickItem[1].value + ", " + this.#quickInstall_sub[1].value + "]" : ""));
					await setInstallTimeMHD(productNo, partIndex, this.installMinutes, this.installHours, this.installDays);
					await setInstallPartType(productNo, partIndex, this.installRate);
					await setTravelTimeMHD(productNo, partIndex, this.travelMinutes, this.travelHours, this.travelDays);
					await setTravelType(productNo, partIndex, Install.findSameRate(this.travelRate, (getModifierDropdown_Name_Price_Cost("Travel IH") ?? []).map(({Name}) => Name)) ?? this.travelRate);
					await savePart(productNo, partIndex);
				}
			} else {
				if(this.#isOutsourced[1].checked) {
					await AddPart("Custom Item Cost-Markup (Ea)", productNo);
					partIndex++;
					await setPartQty(productNo, partIndex, this.qty);
					await setPartDescription(productNo, partIndex, "OUTSOURCED INSTALL");
					await setPartVendorCostEa(productNo, partIndex, zeroIfNaNNullBlank(this.#outsourceCost[1].value));
					await setPartMarkupEa(productNo, partIndex, zeroIfNaNNullBlank(this.#outsourceMarkup[1].value));
					await savePart(productNo, partIndex);
				} else {
					await AddPart("Install - IH (ea)", productNo);
					partIndex++;
					await setPartQty(productNo, partIndex, this.qty);
					await setPartDescription(productNo, partIndex, "[INSTALL (ea)]" + (this.#quickLookup[1].checked ? " - QL[" + this.#quickItem[1].value + ", " + this.#quickInstall_sub[1].value + "]" : ""));
					await setInstallTimeMHDEa(productNo, partIndex, this.installMinutes, this.installHours, this.installDays);
					await setInstallPartTypeEa(productNo, partIndex, this.installRate);
					await setTravelTimeMHDEa(productNo, partIndex, this.travelMinutes, this.travelHours, this.travelDays);
					await setTravelTypeEa(productNo, partIndex, this.travelRate);
					await savePart(productNo, partIndex);
				}
			}
		}
		return partIndex;
	}

	Description() {
		super.Description();
		if(!this.required) return "Install separately";
		return "Includes Install";
	}
}

var install_WindowGraphics_PerSqm = 12;
var install_WindowGraphics_TrimPerLnm = 2;
function getInstallTime(quantity, width, height) {
	var totalSqm = (width / 1000) * (height / 1000) * quantity;
	var totalTrimLnm = (width / 1000 + height / 1000) * quantity;
	var time = 0;

	time +=
		totalSqm * install_WindowGraphics_PerSqm +
		totalTrimLnm * install_WindowGraphics_TrimPerLnm;

	return roundNumber(time, 2);
}
