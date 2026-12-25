/** Billboard menu: the concrete the posts stand in */
class Footing extends BillboardPart {
      static #BAG_PART = "Concrete - 20kg Bag Rapid-set (Bastion)";

      required = this.addTick("Footings");
      qtyField = this.addNumber("Qty", 2, {step: 1, unit: ""});
      depthField = this.addNumber("Hole depth", 600, {isRequired: true});
      diameterField = this.addNumber("Hole diameter", 200, {isRequired: true, step: 50});
      material = this.addDropdown("Concrete", [["Rapid-set bags", "Bag - Rapid-set Concrete"], ["Slow-set bags", "Bag - Slow-set Concrete"], ["Concrete truck", "Concrete Truck"]]);
      truckCost = this.#addMoney("Truck cost");
      truckMarkup = this.addNumber("Truck markup", null, {step: 0.1, unit: "x"});
      truckTotalEach = this.addDropdown("Total or each", [["Total", "Total"], ["Each (per footing)", "Each"]]);
      bags = this.addNumber("20 kg bags", 0, {step: 1, unit: ""});
      cageCost = this.#addMoney("Cage cost");
      cageMarkup = this.addNumber("Cage markup", null, {step: 0.1, unit: "x"});
      cageTotalEach = this.addDropdown("Total or each", [["Total", "Total"], ["Each (per footing)", "Each"]]);
      hasCageField = this.addTick("Steel cage");
      isBagsTyped = this.addTick("Use my own number of bags");

      #addMoney(label) {return createInput_Infield(label, null, null, this.onChange, this.container, false, 10, {prefix: "$"});}

      get isOn() {return this.required[1].checked;}
      get isTruck() {return this.material[1].value === "Concrete Truck";}
      get hasCage() {return this.hasCageField[1].checked;}
      get spec() {return {isOn: this.isOn, depth: BillboardPart.number(this.depthField), diameter: BillboardPart.number(this.diameterField), hasCage: this.isOn && this.hasCage};}

      /** @param {BillboardModel} model */
      showSizes({postCount, concreteBags}) {
            BillboardPart.fill(this.qtyField, postCount);
            if(!this.isBagsTyped[1].checked) BillboardPart.fill(this.bags, concreteBags);
      }

      /** before v10.813 a cage was on when its fields showed, and that wasn't saved: its cost says so */
      restoreOldCage(wasSaved) {
            if(!wasSaved && BillboardPart.number(this.cageCost) > 0) setCheckboxChecked(true, this.hasCageField[1]);
      }

      /** @param {BillboardModel} model */
      async Create(productNo, partIndex, model) {
            if(!this.isOn) return partIndex;
            const count = model.postCount;
            if(this.isTruck) {
                  const isTotal = this.truckTotalEach[1].value === "Total";
                  partIndex = await this.#createCost(productNo, partIndex, {isTotal, count, cost: this.truckCost, markup: this.truckMarkup, text: "[FOOTING] - Concrete Truck"});
            } else {
                  //Corebridge has no slow-set bag, so both are charged as rapid-set
                  await AddPart(Footing.#BAG_PART, productNo);
                  partIndex++;
                  await setPartQty(productNo, partIndex, Math.ceil(BillboardPart.number(this.bags)));
                  await setPartDescription(productNo, partIndex, "[FOOTING] - Concrete" + (this.material[1].value.includes("Slow") ? " (slow-set)" : ""));
                  await savePart(productNo, partIndex);
            }
            if(this.hasCage) partIndex = await this.#createCost(productNo, partIndex, {isTotal: this.cageTotalEach[1].value === "Total", count, cost: this.cageCost, markup: this.cageMarkup, text: "[FOOTING] - Cage"});
            return partIndex;
      }

      async #createCost(productNo, partIndex, {isTotal, count, cost, markup, text}) {
            await q_AddPart_CostMarkup(productNo, partIndex, true, isTotal, isTotal ? 1 : count, BillboardPart.number(cost), BillboardPart.number(markup), text);
            return partIndex + 1;
      }

      Description() {
            if(!this.isOn) return "";
            const {depth, diameter, hasCage} = this.spec;
            return "Footing(s): <br><ul><li>Depth: " + depth + "mmD, Diameter: " + diameter + "mmW</li>" + (hasCage ? "<li>Welded Steel Cage with J-bolts</li>" : "") + "</ul>";
      }
}
