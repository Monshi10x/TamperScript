/**
 * Powdercoating by ACE, charged by the square metre (the Outsource parts). Takes what's to be coated from the cards it's joined to (Frame, Sheet, Coil, SVG cutfile, Size) and gives nothing on.
 * How each piece is charged is Powdercoat.charge: a frame or other large object by its two largest sides, a beam or length by its faces.
 */
class PowdercoatSubscribable extends Material {
      //see SubscriptionManager
      static GIVES = [];
      static NEEDS = ["coating", "QWHD", "paintedArea"];
      static DISPLAY_NAME = "POWDERCOATING";
      /** name here -> the end of the part's name in Corebridge */
      static METHODS = {"Coat only": "Coat Only", "Prime and coat": "Prime & Coat", "Blast and coat": "Blast & Coat", "Blast, prime and coat": "Blast & Prime & Coat"};
      static CHARGED_BY = {automatic: "What each piece is", size: "Two largest sides (frames, large objects)", faces: "Surface area (beams, lengths)"};

      #table;
      #method;
      #chargedBy;
      #colour;
      #finish;
      #area;
      #pieces = []; //[{name, qty, width, height, sqm, text, from}]

      /*override*/get Type() {return "POWDERCOATING";}
      get backgroundColor() {return "#a8552f";}
      get textColor() {return COLOUR.White;}

      get method() {return this.#method[1].value;}
      set method(value) {$(this.#method[1]).val(value).change();}
      get chargedBy() {return this.#chargedBy[1].value;}
      set chargedBy(value) {$(this.#chargedBy[1]).val(value).change();}
      get colour() {return this.#colour[1].value.trim();}
      set colour(value) {$(this.#colour[1]).val(value).change();}

      /** beside its name, and on its node in the map */
      get cardSummary() {
            const area = CalculatedField.of(this.#area).valueOr(this.#chargedSqm);
            return area > 0 ? [roundNumber(area, 2) + " m²", this.method] : ["Nothing to coat yet"];
      }

      constructor(parentContainer, lhsMenuWindow, options) {
            super(parentContainer, lhsMenuWindow, options);
            const update = () => {this.UpdateFromFields();}, dropdown = (label, names, parent) => createDropdown_Infield(label, 0, "width:30%;", names.map(name => createDropdownOption(name, name)), update, parent);

            const coating = createDivStyle5(null, "Coating", this.container)[1];
            this.#method = dropdown("Method", Object.keys(PowdercoatSubscribable.METHODS), coating);
            this.#colour = createInput_Infield("Colour", "", "width:30%;", update, coating, false, null);
            this.#colour[1].placeholder = "Not chosen yet";
            this.#finish = dropdown("Finish", Studio3D.FINISHES, coating);

            const charged = createDivStyle5(null, "Charged area", this.container)[1];
            this.#chargedBy = dropdown("Charge by", Object.values(PowdercoatSubscribable.CHARGED_BY), charged);
            this.#area = createInput_Infield("Charged area", 0, "width:30%;", update, charged, false, 0.1, {postfix: "m2"});
            CalculatedField.add(this.#area);
            this.#table = new Table(charged, "100%", 20, 250);
            this.#table.container.style.cssText += "width:calc(100% - 20px);margin:10px;";
            this.#table.setHeading("Qty", "Piece", "Charged size (mm)", "Square metres", "Charged by", "From");

            this.DATA_FOR_SUBSCRIBERS = {parent: this, data: []};
            this.UpdateFromFields();
      }

      get #chargedSqm() {return this.#pieces.reduce((total, {sqm}) => total + sqm, 0);}

      UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;
            super.UpdateFromFields();
            const {CHARGED_BY} = PowdercoatSubscribable, by = Object.keys(CHARGED_BY).find(key => CHARGED_BY[key] === this.chargedBy);
            this.#pieces = this.SUBSCRIPTION_DATA.flatMap(({parent, data}) => (data ?? []).flatMap(entry => Powdercoat.piecesOf(entry, PartCard.nameOf(parent)).map(piece => ({...Powdercoat.charge({...piece, qty: piece.qty * this.qty}, by), from: PartCard.nameOf(parent)}))));
            this.#table.deleteAllRows();
            if(this.#pieces.length === 0) this.#table.addRow("-", "-", "-", "-", "-", "-");
            for(const {qty, name, width, height, sqm, text, from} of this.#pieces) this.#table.addRow(qty, name, roundNumber(width, 1) + " x " + roundNumber(height, 1), roundNumber(sqm, 3), text, from);
            CalculatedField.of(this.#area).set(roundNumber(this.#chargedSqm, 3));
      }

      getSerializedState() {return {method: this.method, chargedBy: this.chargedBy, colour: this.colour, finish: this.#finish[1].value};}

      applySerializedState(state = {}) {
            for(const [key, field] of [["method", this.#method], ["chargedBy", this.#chargedBy], ["colour", this.#colour], ["finish", this.#finish]]) if(state?.[key] !== undefined) field[1].value = state[key];
            this.UpdateFromFields();
      }

      async Create(productNo, partIndex) {
            partIndex = await super.Create(productNo, partIndex);
            const part = "Outsource - (sqm) - Powdercoating (ACE) " + PowdercoatSubscribable.METHODS[this.method], colour = this.colour ? this.colour + " " + this.#finish[1].value : "? colour not chosen";
            const area = CalculatedField.of(this.#area);
            //an area the user typed isn't any piece's, so it goes on as one
            const pieces = area.isManual ? [{qty: 1, name: "Area as typed", width: 1000, height: area.valueOr(0) * 1000, text: "the area typed in the menu"}] : this.#pieces;
            for(const {qty, name, width, height, text} of pieces) {
                  if(!(qty * width * height > 0)) continue;
                  partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, part, qty, roundNumber(width, 1), roundNumber(height, 1), "[POWDERCOAT] " + name + ", " + colour, this.method + ". Charged by " + text, false);
            }
            return partIndex;
      }

      /** what the customer reads: no measurements */
      Description() {
            if(CalculatedField.of(this.#area).valueOr(this.#chargedSqm) <= 0) return "";
            return "Powdercoated" + (this.colour ? " " + this.colour + ", " + this.#finish[1].value.toLowerCase() + " finish" : ", colour to be confirmed");
      }
}
