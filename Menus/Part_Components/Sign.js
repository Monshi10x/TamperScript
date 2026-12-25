/** Billboard menu: the sheets or banners. The backs' sizes follow from the fronts' (BillboardModel.sizes); their fields are only kept to be saved */
class Sign extends BillboardPart {
      static TYPES = {acm: "ACM with Digitally Printed and Laminated Vinyl", blank: "ACM (Blank)", banner: "High-quality Long-term Sail-track Banner"};

      required = this.addTick("Sign", true);
      aFront = this.#addSize("Side A", 2000, 1000);
      bFront = this.#addSize("Side B", 2000, 1000);
      aBack = this.#addSize("Side A back", 2000, 1000);
      bBack = this.#addSize("Side B back", 2000, 1000);
      signType = this.addDropdown("Sign type", [["Printed ACM", Sign.TYPES.acm], ["Blank ACM", Sign.TYPES.blank], ["Sail-track banner", Sign.TYPES.banner]]);
      signSides = this.addDropdown("Sides", ["Single-sided", "Double-sided"]);
      backIsBlank = this.addTick("Back is blank");

      #addSize(side, width, height) {return {width: this.addNumber(side + " width", width, {isRequired: true}), height: this.addNumber(side + " height", height, {isRequired: true})};}

      get isOn() {return this.required[1].checked;}
      get type() {return Object.keys(Sign.TYPES).find(type => Sign.TYPES[type] === this.signType[1].value) ?? "acm";}
      get isDouble() {return this.signSides[1].value === "Double-sided";}
      get isBackBlank() {return this.isDouble && this.type === "acm" && this.backIsBlank[1].checked;}

      get spec() {
            const size = ({width, height}) => ({width: BillboardPart.number(width), height: BillboardPart.number(height)});
            return {isOn: this.isOn, type: this.type, isDouble: this.isDouble, isBackBlank: this.isBackBlank, a: size(this.aFront), b: size(this.bFront)};
      }

      /** @param {BillboardModel} model */
      showSizes({sides: [a, b]}) {
            [[this.aBack, a.back], [this.bBack, b?.back]].forEach(([{width, height}, face]) => {
                  if(!face) return;
                  BillboardPart.fill(width, face.width);
                  BillboardPart.fill(height, face.height);
            });
      }

      /** @param {BillboardModel} model */
      async Create(productNo, partIndex, model) {
            if(!this.isOn) return partIndex;
            for(const {side, face} of model.faces) {
                  const where = "[Side " + side.name + " - " + (face.isBack ? "Back" : "Front") + "] ";
                  for(const [part, text] of this.#partsOf(face)) {
                        await q_AddPart_DimensionWH(productNo, partIndex, true, part, 1, face.width, face.height, where + text, null, true);
                        partIndex++;
                  }
                  await GroupParts(productNo);
            }
            return partIndex;
      }

      /** [part, description] */
      #partsOf(face) {
            const banner = "Banner - MMT - Signage, Viewing Distance +5m, Life 4+ years", sailtrack = "Sailtrack - (perimeter) - Aluminium Black/White";
            if(this.type === "banner") return [[banner, banner], [sailtrack, sailtrack]];
            const same = (part) => [part, part], sheet = same(ACMLookup["Standard Primer"]);
            return face.isBlank ? [sheet] : [sheet, same(VinylLookup["Air Release"]), same(LaminateLookup["Gloss"]), ["zProduction - ACM/sqm", "Production - ACM/sqm"]];
      }

      /** @param {BillboardModel} model */
      Description(model) {
            if(!this.isOn) return "";
            const size = ({name, front}) => "<li>Size (Side " + name + "): " + front.width + "mmW x " + front.height + "mmH</li>";
            return "Sign: <br><ul>" + model.sides.map(size).join("") + "<li>Sign Type: " + this.signType[1].value + "</li><li>" + this.signSides[1].value + (this.isBackBlank ? ", back blank" : "") + "</li></ul>";
      }
}
