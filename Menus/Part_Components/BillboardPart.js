/**
 * What the Billboard menu's five parts (Sign, Frame, Leg, Footing, Baseplate) share: a box of fields, and Corebridge part names.
 * Saved menus restore each field by its place in the box, so keep the order they're built in and add new ones last. How they're laid out on
 * screen, and which show, is Billboard.js's job. All sizes and cut lists come from BillboardModel.
 */
class BillboardPart {
      container = document.createElement("div");
      onChange;

      constructor(parent, onChange) {
            this.onChange = onChange;
            parent.appendChild(this.container);
      }

      /** @returns {[HTMLElement, HTMLInputElement]} */
      addNumber(label, value, {step = 100, unit = "mm", isRequired = false} = {}) {
            return createInput_Infield(label, value, null, this.onChange, this.container, isRequired, step, unit ? {postfix: unit} : {});
      }

      /** @param {string[] | [string, string][]} options text, or [text, value] */
      addDropdown(label, options, {selected = 0, onChange = this.onChange} = {}) {
            return createDropdown_Infield(label, selected, null, options.map(option => createDropdownOption(...(Array.isArray(option) ? option : [option, option]))), onChange, this.container);
      }

      addTick(label, isTicked = false, onChange = this.onChange) {
            return createCheckbox_Infield(label, isTicked, null, onChange, this.container);
      }

      static number([, input]) {return parseFloat(input.value) || 0;}

      /** fills in a worked-out field without setting off another update */
      static fill([, input], value) {
            const text = String(roundNumber(value, 2));
            if(input.value !== text) input.value = text;
      }

      static hasPart(name) {return predefinedParts_Name_Id.some(({key}) => key === name);}

      /** the first of these that Corebridge has */
      static findPart(...names) {return names.find(name => BillboardPart.hasPart(name)) ?? null;}

      /** [first, second, thickness] of a size such as "75x75x3", "Painted 150x50x4" or "25.4x25.4x1.22 RAD Black/Mill (Qubelok)" */
      static readSize(text) {
            const [, ...sizes] = String(text ?? "").match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)/) ?? [];
            return sizes.length ? sizes.map(Number) : null;
      }

      /** Fills a material dropdown and its sizes from Corebridge's list ([[material, size, size...], ...]). A material with no sizes can't be chosen */
      static fillMaterials([, dropdown], list) {
            list.forEach(([name, ...sizes]) => {
                  const option = createDropdownOption(name + (sizes.length ? "" : " (none in Corebridge)"), name);
                  option.disabled = !sizes.length;
                  dropdown.add(option);
            });
      }

      static fillSizes([, dropdown], sizes) {dropdown.replaceChildren(...sizes.map(size => createDropdownOption(size, size)));}
}

/** Frame and Leg: a steel or aluminium tube, which can be powdercoated or painted */
class BillboardTubePart extends BillboardPart {
      material;
      dimensions;
      flip;
      powdercoat;
      /** litres, colour match, set-up, coats, spray, flash, total or each */
      paint = {};
      isPainted;

      addMaterial(dimensionsLabel, defaultSize) {
            this.material = this.addDropdown("Material", [], {onChange: () => {this.fillDimensions(); this.onChange();}});
            BillboardPart.fillMaterials(this.material, RHSList);
            this.dimensions = this.addDropdown(dimensionsLabel, []);
            this.fillDimensions();
            dropdownSetSelectedText(this.dimensions[1], defaultSize, false);
            this.flip = this.addTick("Flip");
      }

      fillDimensions() {BillboardPart.fillSizes(this.dimensions, RHSList[this.material[1].selectedIndex]?.slice(1) ?? []);}

      addFinish() {
            this.powdercoat = this.addTick("Powdercoated");
      }

      addPaint() {
            const add = (label, value, step, unit) => this.addNumber(label, value, {step, unit});
            this.paint = {
                  litres: add("Litres", null, 0.5, "L"), colourMatch: add("Colour match time", null, 10, "m"), setup: add("Set-up time", 30, 10, "m"), coats: add("Coats", 2, 1, ""),
                  spray: add("Spray time per coat", null, 5, "m"), flash: add("Flash time", 15, 5, "m"), totalEach: this.addDropdown("Total or each", [["Total", "Total"], ["Each (per frame)", "Each"]], {selected: 1})
            };
            this.isPainted = this.addTick("2pac painted");
      }

      /** before v10.813 the 2pac fields showed when it was on, and that wasn't saved: its litres say so */
      restoreOldPaint(wasSaved) {
            if(!wasSaved && BillboardPart.number(this.paint.litres) > 0) setCheckboxChecked(true, this.isPainted[1]);
      }

      get size() {return BillboardPart.readSize(this.dimensions[1].value);}
      get isFlipped() {return this.flip[1].checked;}
      /** seen from the front */
      get width() {return this.size?.[this.isFlipped ? 1 : 0] ?? 0;}
      get depth() {return this.size?.[this.isFlipped ? 0 : 1] ?? 0;}
      get wall() {return this.size?.[2] ?? 0;}

      get isAluminium() {return this.material[1].value === "Aluminium";}

      /** the list leaves "Gal" out of the steel sizes' names, and some haven't got it */
      get partName() {
            const material = this.material[1].value, size = this.dimensions[1].value, name = "RHS - " + material + " " + size;
            return BillboardPart.findPart(name, "RHS - " + material.replace(" Gal", "") + " " + size) ?? name;
      }

      async createPaint(productNo, partIndex, count, description) {
            const {litres, colourMatch, setup, coats, spray, flash, totalEach} = Object.fromEntries(Object.entries(this.paint).map(([name, [, field]]) => [name, field.value])), isTotal = totalEach === "Total";
            await q_AddPart_Painting(productNo, partIndex, true, isTotal, isTotal ? 1 : count, litres, colourMatch, coats, setup, flash, spray, description);
            return partIndex + 1;
      }
}
