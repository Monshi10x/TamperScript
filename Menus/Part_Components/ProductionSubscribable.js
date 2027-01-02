class ProductionSubscribable extends Material {
      //see SubscriptionManager
      static GIVES = [];
      static DISPLAY_NAME = "PRODUCTION";
      /*override*/get Type() {return "PRODUCTION";}

      /**
       * @Inherited
       * @example
       * [{parent: 'SHEET-1699952073332-95570559', data: []},
       * {parent: 'SHEET-1699952073332-95574529', data: []}]
       */
      //#inheritedData2 = [];
      #inheritedSizes = [];
      #inheritedSizeTable;

      /**
      * @Subscribers
      * @Updated on table changes
      * @example 
      *          [{qty: 4, width: '2440', height: '1220'},
      *           {qty: 4, width: '2440', height: '580' },
      *           {qty: 1, width: '240',  height: '1220'},
      *           {qty: 1, width: '240',  height: '580' }]
      */
      #dataForSubscribers = [];

      #productionItem;
      #autoPartDescription = null;
      #hadAutoTime = false;
      get productionItem() {return this.#productionItem;}

      constructor(parentObject, sizeClass, type) {
            super(parentObject, sizeClass, type);

            /*
            InheritedParentSizeSplits*/
            let f_container_inheritedParentSizeSplits = createDivStyle5(null, "Inherited Parent Size Splits", this.container)[1];

            this.#inheritedSizeTable = new Table(f_container_inheritedParentSizeSplits, "100%", 20, 250);
            this.#inheritedSizeTable.container.style.cssText += "width:calc(100% - 20px);margin:10px;";
            this.#inheritedSizeTable.setHeading("Qty", "Width", "Height");
            this.#inheritedSizeTable.addRow("-", "-", "-");

            let f_container_production = createDivStyle5(null, "Production", this.container)[1];

            this.#productionItem = new Production(f_container_production, null, () => { }, null);
            //now, or a typed time couldn't be told from one that's worked out when a menu is opened again
            CalculatedField.add(this.#productionItem.timeFields).isOn = false;

            this.UpdateDataForSubscribers();
      }

      /*
      Inherited*/
      UpdateFromFields() {
            super.UpdateFromFields();

            this.UpdateFromInheritedData();
            this.UpdateDataForSubscribers();
            this.UpdateSubscribedLabel();
            this.PushToSubscribers();
      }

      UpdateDataForSubscribers() {
            this.DATA_FOR_SUBSCRIBERS = {
                  parent: this,
                  data: this.#dataForSubscribers
            };
      }

      UpdateFromInheritedData = () => {
            this.#inheritedSizes = [];
            this.#inheritedSizeTable.deleteAllRows();
            let autoProductionTimeMins = 0;
            let hasAutoProductionTime = false;
            let autoHeaderLabel = null;
            this.#autoPartDescription = null;

            //Per Parent Subscription:
            for(let a = 0; a < this.SUBSCRIPTION_DATA.length; a++) {
                  let recievedInputSizes = this.SUBSCRIPTION_DATA[a].data;
                  for(let i = 0; i < recievedInputSizes.length; i++) {
                        if(!recievedInputSizes[i].QWHD) continue/**Only this iteration*/;
                        this.#inheritedSizeTable.addRow(recievedInputSizes[i].QWHD.qty, roundNumber(recievedInputSizes[i].QWHD.width, 2), roundNumber(recievedInputSizes[i].QWHD.height, 2));

                        if(recievedInputSizes[i].productionTimeMins != null) {
                              autoProductionTimeMins += zeroIfNaNNullBlank(recievedInputSizes[i].productionTimeMins);
                              hasAutoProductionTime = true;
                        }

                        if(recievedInputSizes[i].productionLabel) {
                              autoHeaderLabel = recievedInputSizes[i].productionLabel;
                        }

                        if(recievedInputSizes[i].productionPartDescription) {
                              this.#autoPartDescription = recievedInputSizes[i].productionPartDescription;
                        }
                  }
            }

            if(hasAutoProductionTime) {
                  this.#productionItem.calculateTime(roundNumber(autoProductionTimeMins, 2));
                  this.#productionItem.productionTotalEach = "Total";
                  this.#productionItem.qty = 1;
                  this.#productionItem.required = true;
                  this.#productionItem.headerName = autoHeaderLabel || "Production";
            } else if(this.#hadAutoTime || this.#isDoneByFrame) {
                  //the card it came from does that work itself
                  this.#productionItem.calculateTime(0);
                  this.#productionItem.headerName = "Production";
            }
            CalculatedField.of(this.#productionItem.timeFields[0]).isOn = hasAutoProductionTime;
            this.#hadAutoTime = hasAutoProductionTime;
      };

      /** joined to a Frame that has its welding on the quote already */
      get #isDoneByFrame() {return !this.#hadAutoTime && this.SUBSCRIPTION_DATA.some(({parent}) => parent instanceof FrameSubscribable);}

      async Create(productNo, partIndex) {
            await super.Create(productNo, partIndex);
            //unless it was given a time of its own, there's nothing left for it to add
            if(this.#isDoneByFrame && !(this.#productionItem.productionTimeMins > 0)) return partIndex;
            let previousPartIndex = partIndex;
            partIndex = await this.#productionItem.Create(productNo, partIndex);
            if(this.#autoPartDescription && partIndex > previousPartIndex) {
                  await setPartDescription(productNo, partIndex, this.#autoPartDescription);
            }
            return partIndex;
      }
}
