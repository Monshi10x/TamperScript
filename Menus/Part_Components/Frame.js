/** Billboard menu: the frame behind the sign. Its size follows from the sign's; the size fields are only typed in when there's no sign */
class Frame extends BillboardTubePart {
      static #QUBELOK_SIZE = "25.4x25.4x1.2";

      required;
      a;
      b;
      isQubelokField;
      verticalField;
      horizontalField;
      corners;
      fixing;

      constructor(parent, onChange) {
            super(parent, onChange);
            const addSize = (side, width, height) => ({width: this.addNumber(side + " width", width, {isRequired: true}), height: this.addNumber(side + " height", height, {isRequired: true})});
            this.required = this.addTick("Frame", true);
            this.a = addSize("Side A", 2000, 1000);
            this.b = addSize("Side B", 0, 0);
            this.addMaterial("Tube size", "25x25x1.6");
            this.isQubelokField = this.addTick("Qubelok", false, () => {this.#lockToQubelok(); this.onChange();});
            this.verticalField = this.addNumber("Vertical partitions", 1, {step: 1, unit: ""});
            this.horizontalField = this.addNumber("Horizontal partitions", 0, {step: 1, unit: ""});
            this.corners = this.addDropdown("Corners", ["Mitred", "Open"]);
            this.fixing = this.addDropdown("Fixed to the posts", [["Tek screwed", "Separate From Legs"], ["Welded", "Welded to Legs"]]);
            this.addFinish();
            this.addPaint();
      }

      get isOn() {return this.required[1].checked;}
      get isQubelok() {return this.isQubelokField[1].checked;}
      get isWelded() {return this.fixing[1].value === "Welded to Legs" && !this.isQubelok;}

      get spec() {
            const size = ({width, height}) => ({width: BillboardPart.number(width), height: BillboardPart.number(height)}), count = (field) => Math.min(40, Math.max(0, Math.round(BillboardPart.number(field))));
            return {
                  isOn: this.isOn, a: size(this.a), b: size(this.b), width: this.width, depth: this.depth, wall: this.wall, vertical: count(this.verticalField), horizontal: count(this.horizontalField),
                  isMitred: this.corners[1].value === "Mitred", isWelded: this.isWelded, isQubelok: this.isQubelok, isAluminium: this.isAluminium
            };
      }

      /** Qubelok is one size of aluminium tube, pushed together with plastic joiners */
      #lockToQubelok() {
            const isOn = this.isQubelok, material = this.material[1];
            if(isOn) {
                  material.value = "Aluminium";
                  this.fillDimensions();
                  const option = [...this.dimensions[1].options].find(({text}) => text.includes(Frame.#QUBELOK_SIZE));
                  if(option) option.selected = true;
            }
            [this.material, this.dimensions, this.flip, this.corners, this.fixing].forEach(([container, field]) => setFieldDisabled(isOn, field, container));
      }

      /** @param {BillboardModel} model */
      showSizes({sides: [a, b]}) {
            [[this.a, a.frame], [this.b, b?.frame]].forEach(([{width, height}, size]) => {
                  if(!size) return;
                  BillboardPart.fill(width, size.width);
                  BillboardPart.fill(height, size.height);
            });
      }

      static cutText(side) {
            return "Cut To: \n" + BillboardModel.cutList(side).map(({count, length, cut}) => "x" + count + " @ " + length + "mm (" + cut + ")\n").join("");
      }

      /** @param {BillboardModel} model */
      async Create(productNo, partIndex, model) {
            if(!this.isOn) return partIndex;
            const name = this.partName;
            for(const side of model.sides) {
                  await q_AddPart_DimensionWH(productNo, partIndex, true, name, 1, roundNumber(BillboardModel.tubeLength(side), 1), null, "[FRAME(s)] " + name, Frame.cutText(side), false);
                  partIndex++;
            }
            if(this.isQubelok) {
                  const {corners, tees, crosses} = model.qubelokJoiners, tee = "Qubelok - Plastic 'T' connector";
                  //Corebridge has no cross, so it's charged as a T
                  for(const [part, count, text] of [["Qubelok - Plastic Corner", corners, "Qubelok - Plastic Corner"], [tee, crosses, "Qubelok - Plastic '+' connector"], [tee, tees, tee]]) {
                        if(!count) continue;
                        await q_AddPart_Dimensionless(productNo, partIndex, true, part, count, "[FRAME(s)] " + text, null, null);
                        partIndex++;
                  }
            }
            if(this.isPainted[1].checked) partIndex = await this.createPaint(productNo, partIndex, model.sides.length, "[FRAME(s)] 2Pac Painting");
            return partIndex;
      }

      /** @param {BillboardModel} model */
      Description(model, finish) {
            if(!this.isOn) return "";
            const {vertical, horizontal} = this.spec;
            return "Frame: <br><ul>" + model.sides.map(({name, frame}) => "<li>Size (Side " + name + "): " + roundNumber(frame.width, 1) + "mmW x " + roundNumber(frame.height, 1) + "mmH</li>").join("")
                  + "<li>Material: " + this.material[1].value + " " + this.dimensions[1].value + "</li><li>Partitions: " + vertical + " (V), " + horizontal + " (H)</li>" + (finish ? "<li>" + finish + "</li>" : "") + "</ul>";
      }
}
