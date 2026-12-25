/** Billboard menu: the plates on the bottom of the posts. With footings too, they're buried in the concrete */
class Baseplate extends BillboardPart {
      required;
      qtyField;
      material;
      dimensions;
      holesField;
      holeDiameterField;

      constructor(parent, onChange) {
            super(parent, onChange);
            this.required = this.addTick("Baseplates");
            this.qtyField = this.addNumber("Qty", 2, {step: 1, unit: ""});
            this.material = this.addDropdown("Material", [], {onChange: () => {this.#fillDimensions(); this.onChange();}});
            BillboardPart.fillMaterials(this.material, BaseplateList);
            this.dimensions = this.addDropdown("Plate size", []);
            this.#fillDimensions();
            this.holesField = this.addNumber("Holes", 4, {step: 1, unit: ""});
            this.holeDiameterField = this.addNumber("Hole diameter", 13, {step: 0.5});
      }

      #fillDimensions() {BillboardPart.fillSizes(this.dimensions, BaseplateList[this.material[1].selectedIndex]?.slice(1) ?? []);}

      get isOn() {return this.required[1].checked;}
      get size() {return BillboardPart.readSize(this.dimensions[1].value);}
      get partName() {return "Baseplate - " + this.material[1].value + " " + this.dimensions[1].value;}

      get spec() {
            const [width = 0, length = 0, thickness = 0] = this.size ?? [];
            return {isOn: this.isOn, width, length, thickness, holes: Math.min(24, Math.max(0, Math.round(BillboardPart.number(this.holesField)))), holeDiameter: BillboardPart.number(this.holeDiameterField)};
      }

      /** @param {BillboardModel} model */
      showSizes({postCount}) {BillboardPart.fill(this.qtyField, postCount);}

      /** @param {BillboardModel} model */
      async Create(productNo, partIndex, model) {
            if(!this.isOn) return partIndex;
            const name = this.partName;
            await AddPart(name, productNo);
            partIndex++;
            await setPartQty(productNo, partIndex, model.postCount);
            await savePart(productNo, partIndex);
            await setPartDescription(productNo, partIndex, name);
            return partIndex;
      }

      Description() {
            if(!this.isOn) return "";
            const {width, length, thickness} = this.spec;
            return "Baseplates: <br><ul><li>Size: " + width + "mmW x " + length + "mmL x " + thickness + "mmH</li><li>Material: " + this.material[1].value + "</li></ul>";
      }
}
