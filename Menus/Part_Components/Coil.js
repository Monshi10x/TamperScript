class Coil extends Material {
      //see SubscriptionManager
      static GIVES = ["QWHD", "qty", "totalLength", "returnDepth", "paintedArea"];
      static NEEDS = ["pathLength"];
      /*
                        
      Variables         */
      static DISPLAY_NAME = "COIL";
      /**
      /**
       * @Inherited*/
      #dataForSubscribers = [];
      defaultRunSpeed = new UOM(500, "mm/min");
      defaultSetupTime = new UOM(5, "mins");
      /*
                        
      Fields            */
      #f_production;
      #f_material;
      #f_materialTotalLength;
      #f_inheritedSizeTable;
      #f_outputSizeTable;
      #f_machineSetupTime;
      #f_machineRunSpeed;
      #f_machineLengthToRun;
      #f_machineRunTime;
      #f_machineTotalTime;
      /*
                        
      Getter            */
      /*override*/get Type() {return "COIL";}
      get machineRunTime() {return zeroIfNaNNullBlank(this.#f_machineRunTime[1].value);}
      get machineTotalTime() {return zeroIfNaNNullBlank(this.#f_machineTotalTime[1].value);}
      get machineSetupTime() {return zeroIfNaNNullBlank(this.#f_machineSetupTime[1].value);}
      get backgroundColor() {return COLOUR.Purple;}
      get textColor() {return COLOUR.White;}
      get returnDepth() {
            let material = this.#f_material[1].value;
            let actualDepth = 0;
            material.split(" ").forEach((value) => {
                  if(value.includes("x")) {
                        actualDepth = parseFloat(value.split("x")[0]);
                  }
            });
            return actualDepth || 0;
      }
      get DEBUG_SHOW() {return true;}
      /*
                        
      Setter            */
      set material(value) {$(this.#f_material[1]).val(value).change();}
      /*
                        
      Start             */
      constructor(parentObject, sizeClass, type) {
            super(parentObject, sizeClass, type);

            /*
            InheritedParentSizeSplits*/
            let f_container_inheritedParentSizeSplits = createDivStyle5(null, "Inherited Parent Size Splits", this.container)[1];

            this.#f_inheritedSizeTable = new Table(f_container_inheritedParentSizeSplits, "100%", 20, 250);
            this.#f_inheritedSizeTable.setHeading("Qty", "Length (mm)");
            this.#f_inheritedSizeTable.addRow("-", "-");
            this.#f_inheritedSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";

            /*
            Material*/
            let f_container_material = createDivStyle5(null, "Coil", this.container)[1];

            this.#f_materialTotalLength = createInput_Infield("Total Length", 0, null, () => { }, f_container_material, false, 1, {postfix: "mm"});
            setFieldDisabled(true, this.#f_materialTotalLength[1], this.#f_materialTotalLength[0]);

            var coilParts = getPredefinedParts("Coil - ");
            var coilDropdownElements = [];
            coilParts.forEach(element => coilDropdownElements.push([element.Name, GM_getResourceURL("Image_Coil")]));

            this.#f_material = createDropdown_Infield_Icons_Search("Coil", 0, "width:60%;", 50, false, coilDropdownElements, () => {this.UpdateFromFields();}, f_container_material);

            /*
            Machine*/
            let f_container_machine = createDivStyle5(null, "Machine", this.container)[1];

            let f_setupContainer = createDivStyle5(null, "Setup", f_container_machine)[1];
            this.#f_machineSetupTime = createInput_Infield("Setup Time Average", this.defaultSetupTime.as("mins"), "width:30%;", () => {this.UpdateFromFields();}, f_setupContainer, false, 0.1, {postfix: "min"});

            let f_runContainer = createDivStyle5(null, "Run", f_container_machine)[1];
            this.#f_machineLengthToRun = createInput_Infield("Length to Run", -1, "width:30%;", () => {this.UpdateFromFields();}, f_runContainer, false, 1, {postfix: "m"});
            setFieldDisabled(true, this.#f_machineLengthToRun[1], this.#f_machineLengthToRun[0]);
            this.#f_machineRunSpeed = createInput_Infield("Run Speed", this.defaultRunSpeed.as("m/min"), "width:30%;", () => {this.UpdateFromFields();}, f_runContainer, false, 0.1, {postfix: "m/min"});
            this.#f_machineRunTime = createInput_Infield("Run Time", -1, "width:30%;", () => {this.UpdateFromFields();}, f_runContainer, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_machineRunTime[1], this.#f_machineRunTime[0]);

            let f_totalContainer = createDivStyle5(null, "Total", f_container_machine)[1];
            this.#f_machineTotalTime = createInput_Infield("Total Time", -1, "width:30%;", () => {this.UpdateFromFields();}, f_totalContainer, false, 1, {postfix: "mins"});
            setFieldDisabled(true, this.#f_machineTotalTime[1], this.#f_machineTotalTime[0]);

            /*
            Production*/
            let f_container_production = createDivStyle5(null, "Channel Bending Production", this.container)[1];

            this.#f_production = new Production(f_container_production, null, function() { }, this.sizeClass);
            this.#f_production.showContainerDiv = true;
            this.#f_production.calculateTime(20);
            this.#f_production.headerName = "Channel Bending Production";
            this.#f_production.required = true;
            this.#f_production.showRequiredCkb = false;
            this.#f_production.requiredName = "Required";

            /*
            OutputSizes*/
            let f_container_outputSizes = createDivStyle5(null, "Output Sizes", this.container)[1];

            this.#f_outputSizeTable = new Table(f_container_outputSizes, "100%", 20, 250);
            this.#f_outputSizeTable.setHeading("Qty", "Length");
            this.#f_outputSizeTable.addRow("-", "-");
            this.#f_outputSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";

            /*
            Update*/
            this.UpdateFromFields();
      }

      /*
      Inherited*/
      UpdateFromFields() {
            super.UpdateFromFields();

            this.UpdateFromInheritedData();

            this.UpdateMachineTimes();
            this.UpdateProductionTimes();

            this.UpdateOutput();
            this.UpdateDataForSubscribers();
            this.PushToSubscribers();
      }

      UpdateDataForSubscribers() {
            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
      }

      /** round every shape, for each of QWHD's qty: an SVG cutfile's includes the quantities changed in the Nest window */
      static #lengthOf(dataEntry) {return dataEntry.outlineLengthPerSet ?? dataEntry.pathLength;}

      /** what it can go round: anything else joined to it has no outline. @returns {{qty: number, length: number}[]} */
      get #outlines() {
            return this.SUBSCRIPTION_DATA.flatMap(({data}) => data ?? []).filter(entry => entry.QWHD && Coil.#lengthOf(entry) !== undefined)
                  .map(entry => ({qty: zeroIfNaNNullBlank(entry.QWHD.qty) * this.qty, length: zeroIfNaNNullBlank(Coil.#lengthOf(entry))}));
      }

      UpdateFromInheritedData = () => {
            this.#f_inheritedSizeTable.deleteAllRows();
            for(const {qty, length} of this.#outlines) this.#f_inheritedSizeTable.addRow(qty, roundNumber(length, 2));
      };

      UpdateMachineTimes() {
            const totalLength_mm = this.#outlines.reduce((total, {qty, length}) => total + qty * length, 0);

            let runSpeed_mMin = zeroIfNaNNullBlank(this.#f_machineRunSpeed[1].value);
            this.#f_machineLengthToRun[1].value = roundNumber(mmToM(totalLength_mm), 2);
            this.#f_machineRunTime[1].value = roundNumber(mmToM(totalLength_mm) / runSpeed_mMin, 2);
            this.#f_machineTotalTime[1].value = this.machineSetupTime + this.machineRunTime;
      }

      UpdateProductionTimes() {
            this.#f_production.calculateTime(this.machineTotalTime);
      }

      UpdateOutput() {
            this.#dataForSubscribers = [];
            this.#f_outputSizeTable.deleteAllRows();

            for(const {qty, length} of this.#outlines) {
                  this.#dataForSubscribers.push({
                        QWHD: new QWHD(qty, length, this.returnDepth), qty, totalLength: length, returnDepth: this.returnDepth,
                        paintedArea: mmToM(length) * mmToM(this.returnDepth) * qty
                  });
                  this.#f_outputSizeTable.addRow(qty, roundNumber(length, 2));
            }

            $(this.#f_materialTotalLength[1]).val(combinedLnm(this.#dataForSubscribers, false)).change();
      };

      async Create(productNo, partIndex) {
            partIndex = await super.Create(productNo, partIndex);
            var name = this.#f_material[1].value;

            for(let i = 0; i < this.#dataForSubscribers.length; i++) {
                  let partQty = this.#dataForSubscribers[i].qty;
                  let partLength = this.#dataForSubscribers[i].totalLength;
                  partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, name, partQty, partLength, null, name, "", false);
            }
            partIndex = await this.#f_production.Create(productNo, partIndex);

            return partIndex;
      }

      Description() {
            super.Description();

            return this.returnDepth + "mmD returns";
      }
}