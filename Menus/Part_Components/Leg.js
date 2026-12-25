/** Billboard menu: the posts. How many follows from the layout; how long from the height above the ground, the footings and the baseplates */
class Leg extends BillboardTubePart {
      required;
      qtyField;
      heightField;
      capField;

      constructor(parent, onChange) {
            super(parent, onChange);
            this.required = this.addTick("Posts", true);
            this.qtyField = this.addNumber("Qty", 2, {step: 1, unit: ""});
            this.heightField = this.addNumber("Height above ground", 2000, {isRequired: true});
            this.addMaterial("Post size", "75x75x3");
            this.capField = this.addDropdown("Caps", [["Plastic caps", "Plastic Cap"], ["Welded closed", "Weld Closed"], ["Gal caps", "Gal Cap"]]);
            this.addFinish();
            this.addPaint();
      }

      get isOn() {return this.required[1].checked;}
      get isPowdercoated() {return this.isOn && this.powdercoat[1].checked;}
      /** "plastic", "gal" or "welded" */
      get cap() {return {"Plastic Cap": "plastic", "Gal Cap": "gal"}[this.capField[1].value] ?? "welded";}

      get spec() {return {isOn: this.isOn, height: BillboardPart.number(this.heightField), width: this.width, depth: this.depth, wall: this.wall, cap: this.cap, isAluminium: this.isAluminium};}

      /** Corebridge's cap for this size of post. name = what it would be called, part = null when there isn't one. null when the posts are welded closed */
      get capPart() {
            if(this.cap === "welded" || !this.size) return null;
            const [first, second] = this.size, type = "Cap - " + (this.cap === "gal" ? "Gal " : "Plastic "), name = type + first + "x" + second;
            return {name, part: BillboardPart.findPart(name, type + second + "x" + first)};
      }

      /** @param {BillboardModel} model */
      showSizes({postCount}) {BillboardPart.fill(this.qtyField, postCount);}

      /** @param {BillboardModel} model */
      async Create(productNo, partIndex, model) {
            if(!this.isOn) return partIndex;
            const name = this.partName, count = model.postCount, length = roundNumber(model.posts[0].length, 1), cap = this.capPart;
            await AddPart(name, productNo);
            partIndex++;
            await setPartQty(productNo, partIndex, count);
            await setPartWidth(productNo, partIndex, length);
            await setPartText(productNo, partIndex, "Cut To: \nx" + count + " @ " + length + "mm");
            await savePart(productNo, partIndex);
            await setPartDescription(productNo, partIndex, "[LEG] " + name);
            if(cap?.part) {
                  await AddPart(cap.part, productNo);
                  partIndex++;
                  await setPartQty(productNo, partIndex, count);
                  await setPartDescription(productNo, partIndex, "[LEG] " + cap.part);
                  await savePart(productNo, partIndex);
            }
            if(this.isPainted[1].checked) partIndex = await this.createPaint(productNo, partIndex, count, "[LEG] 2Pac Painting");
            return partIndex;
      }

      Description(model, finish) {
            if(!this.isOn) return "";
            return "Leg(s): <br><ul><li>Material: " + this.width + "mmW x " + this.depth + "mmD " + this.material[1].value + "</li><li>Height Above Ground: " + BillboardPart.number(this.heightField) + "mmH</li>" + (finish ? "<li>" + finish + "</li>" : "") + "</ul>";
      }
}
