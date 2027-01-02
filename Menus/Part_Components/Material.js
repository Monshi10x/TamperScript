class Material extends SubscriptionManager {
      /*
                         
       Variables         */
      #isMinimized = true;
      #showIDInContainer = false;
      #productNumber = -1;
      #Type = "";
      #UNIQUEID = generateUniqueID();
      #backgroundColor = COLOUR.Black;
      #textColor = COLOUR.White;
      static DISPLAY_NAME = "MATERIAL";
      static groupMaterialDuringPartCreation = true;

      static removeGroupMaterialCheckboxesOutsideSettings() {
            document.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
                  let container = checkbox.parentElement;
                  let isGroupMaterialCheckbox = container?.textContent?.trim() === "Group material during part creation";
                  if(isGroupMaterialCheckbox && !container.closest(".modalContainerBody")) deleteElement(container);
            });
      }
      UPDATES_PAUSED = false;
      /*
                        
      FIELDS            */
      #f_overallQtyContainer;
      #f_qty;
      #f_width;
      #f_height;
      #f_lockBtn;
      #f_deleteBtn;
      #f_container;
      #f_typeLabel;
      #f_subscriptionNode;
      #f_productNumberLabel;
      #f_subscribedToLabel;
      #f_subscriptionsContainer;
      #f_minimizeBtn;
      #f_subscriptionsModal;
      #f_lhsMenuWindow;
      #f_popOutModal;
      #f_popOutBtn;
      #f_debugTextArea;
      #f_requiresInputTag;
      #f_grabHandle;
      /*
                        
      GETTER            */
      get qty() {return zeroIfNaNNullBlank(this.#f_qty[1].value);}
      get qtyField() {return this.#f_qty[1];}
      /** Its quantity is worked out, until the user types their own */
      calculateQty(value) {CalculatedField.add(this.#f_qty).set(value);}
      /** @param {boolean} isCalculated false = it's only ever typed in (LED without its formula) */
      setQtyCalculated(isCalculated) {CalculatedField.add(this.#f_qty).isOn = isCalculated;}
      get width() {return zeroIfNaNNullBlank(this.#f_width[1].value);}
      get height() {return zeroIfNaNNullBlank(this.#f_height[1].value);}
      get container() {return this.#f_container;}
      get Type() {return this.TYPE;}
      get ID() {return this.#Type + "-" + this.#UNIQUEID;}
      get typeLabel() {return this.#f_typeLabel;}
      get productNumber() {return this.#productNumber;}
      /** the menu this card belongs to (PanelSigns, Menu3D...) */
      get lhsMenuWindow() {return this.#f_lhsMenuWindow;}
      get inheritedRowSizeLabel() {return this.#f_subscribedToLabel;}
      get backgroundColor() {return this.#backgroundColor;}
      get textColor() {return this.#textColor;}
      get DEBUG_SHOW() {return false;}

      /*
                        
      SETTER            */
      set Type(type) {this.#Type = type;};
      set productNumber(value) {this.#productNumber = value; this.#f_productNumberLabel.innerText = value;}
      set backgroundColor(color) {this.#backgroundColor = color;}
      set textColor(color) {this.#textColor = color;}
      set qty(value) {this.#f_qty[1].value = value;}
      set typeLabel(value) {this.#f_typeLabel.innerText = value;}
      showRequiresInputTag(value) {if(value == true) $(this.#f_requiresInputTag[0]).show(); else $(this.#f_requiresInputTag[0]).hide();}

      /*
                        
      START             */
      constructor(parentContainer, lhsMenuWindow, options = {UPDATES_PAUSED: false}) {
            super();
            if(!(lhsMenuWindow instanceof LHSMenuWindow)) console.warn('[TamperScript] ' + this.constructor.name + ': parameter 2 should be an instance of LHSMenuWindow', lhsMenuWindow);
            this.#f_lhsMenuWindow = lhsMenuWindow;

            this.UPDATES_PAUSED = options.UPDATES_PAUSED;

            this.#f_container = document.createElement("div");
            this.#f_container.style =
                  "display: block; float: left; width: calc(100% - 16px);min-height:20px; background-color:" +
                  COLOUR.White +
                  ";border:2px solid;border-color: black;margin:8px;box-shadow: rgb(0 0 0 / 80%) 3px 4px 10px 0px;padding:0px;overflow:hidden;box-sizing: border-box";
            parentContainer.appendChild(this.#f_container);
            this.#f_container.addEventListener("click", (e) => {
                  if(e.target == this.#f_container && this.#isMinimized == true) this.onPopOut();
            });

            this.#f_grabHandle = document.createElement("div");
            this.#f_grabHandle.style = `display:block;width:24px;height:40px;background-color:${COLOUR.DarkGrey};padding:0px;margin:0px;float:left;`;
            this.#f_grabHandle.className = "sortableHandle";
            // Icon
            const icon = document.createElement('div');
            icon.textContent = '⋮⋮'; // vertical grip dots
            icon.style.fontSize = '20px';
            icon.style.lineHeight = '40px';
            icon.style.color = 'white';
            icon.style.textAlign = 'center';
            icon.style.marginTop = '0px';
            icon.style.pointerEvents = 'none'; // important for SortableJS

            this.#f_grabHandle.appendChild(icon);
            this.#f_container.appendChild(this.#f_grabHandle);




            this.#f_productNumberLabel = createButton(this.productNumber, "height:40px;margin:0px;background-color:" + this.backgroundColor + ";width:60px;font-size:10px;color:" + this.textColor + ";text-align:center;line-height:30px;border:1px solid " + this.backgroundColor + ";", () => {
                  let modal = new ModalSingleInput("Enter New Product Number", () => {
                        this.productNumber = modal.value;
                        this.onProductNumberChange();
                  });
                  modal.removeOnHide = true;
                  modal.value = this.productNumber;
                  PartCard.darkModal(modal, {width: 340, height: 190});
            }, this.#f_container);
            this.#f_productNumberLabel.classList.add("pc-no");

            this.#f_typeLabel = createText(this.Type, "height:40px;margin:0px;background-color:" + this.backgroundColor + ";width:150px;font-size:10px;color:" + this.textColor + ";text-align:center;line-height:30px;border:1px solid " + this.backgroundColor + ";", this.#f_container);
            this.#f_typeLabel.classList.add("pc-name");
            this.#f_typeLabel.addEventListener("click", () => {
                  if(this.#isMinimized == true) this.onPopOut();
            });

            this.#f_subscriptionNode = new TNode(this.#f_container,
                  {
                        nodeType: "subscriptionNode",
                        overrideCssStyle: {backgroundColor: "#469a8fff", height: '30px', width: '30px', margin: "4px", float: "left"},
                        canAcceptNodes: true,
                        icon: "https://raw.githubusercontent.com/Monshi10x/TamperScript/refs/heads/main/Images/Icon-Network.svg",
                        onAcceptDrop: ({node, target}) => {
                              for(let i = 0; i < this.#f_lhsMenuWindow.allMaterials.length; i++) {
                                    //1. Find the matching target element class
                                    if(target.getAttribute("data-subscription-id") == this.#f_lhsMenuWindow.allMaterials[i].ID) {
                                          //2. Ensure the target does not subscribe to this (circular)
                                          if(this.#f_lhsMenuWindow.allMaterials[i].isSubscribedTo(this)) {
                                                Toast.error("Circular Subscriptions not allowed", 4000);
                                                return;
                                          };
                                          const giver = this.#f_lhsMenuWindow.allMaterials[i];
                                          if(!SubscriptionManager.canUse(giver.constructor, this.constructor)) return Toast.notify(PartCard.nameOf(this) + " can't use what " + PartCard.nameOf(giver) + " gives", 4000);

                                          return this.SubscribeTo(this.#f_lhsMenuWindow.allMaterials[i]);
                                    }
                              }
                        }
                  });
            this.#f_subscriptionNode.el.classList.add("TNodeAccept");
            this.#f_subscriptionNode.el.dataset.acceptTypes = "subscriptionNode";
            this.#f_subscriptionNode.el.dataset.subscriptionId = this.ID;
            /*
            Subscriptions */
            this.#f_subscriptionsModal = createIconButton("https://cdn.gorilladash.com/images/media/6144522/signarama-australia-noun-multiple-assign-2848055-635d23b3b3f2b.png", "Subscriptions",
                  "width: 150px; height: 40px; margin: 0px;margin-left:0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.DarkGrey, () => {this.OpenSubscriptionsModal();}, this.#f_container);
            this.#f_subscriptionsModal.classList.add("pc-subs");
            this.#f_subscriptionsModal.title = "Choose which cards this one takes its sizes from";

            this.#f_subscriptionsContainer = document.createElement("div");
            this.#f_subscriptionsContainer.className = "pc-from";
            this.#f_subscriptionsContainer.style = "height:40px;width:20%;background-color:white;box-sizing:border-box;float:left;margin:0px;";
            this.#f_subscriptionsContainer.addEventListener("click", (e) => {
                  if(e.target == this.#f_subscriptionsContainer && this.#isMinimized == true) this.onPopOut();
            });
            this.#f_container.appendChild(this.#f_subscriptionsContainer);

            this.#f_requiresInputTag = createToken("Requires Your Input!", false, "background-color:red;color:white;pointer-events:none", this.#f_container);
            this.#f_requiresInputTag[0].classList.add("pc-needs");
            this.showRequiresInputTag(false);

            $(this.#f_container).hover(function() {
                  $(this).css("box-shadow", "rgba(0, 0, 0, 1) 3px 4px 10px 0px");
            }, function() {
                  $(this).css("box-shadow", "rgba(0, 0, 0, 0.8) 3px 4px 10px 0px");
            });

            this.#f_deleteBtn = createIconButton(GM_getResourceURL("Icon_Bin"), "", "display: block; float: right; width: 35px;height:40px; border:none;padding:0px;color:white;min-height: 20px; margin: 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Red + ";", () => {this.Delete();});
            this.#f_deleteBtn.classList.add("pc-delete");
            this.#f_container.appendChild(this.#f_deleteBtn);

            this.#f_minimizeBtn = createButton("-", "display: block; float: right; width: 35px;height:40px; border:none;padding:2px; color:white;min-height: 20px; margin: 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.LightBlue + ";", () => {this.toggleMinimize();});
            this.#f_minimizeBtn.classList.add("pc-min");
            this.#f_container.appendChild(this.#f_minimizeBtn);

            this.#f_popOutBtn = createButton("\u274F", "display: block; float: right; width: 35px;height:40px; border:none;padding:2px; color:white;min-height: 20px; margin: 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.DarkBlue + ";", () => {
                  this.onPopOut();
            }, this.#f_container);
            this.#f_popOutBtn.classList.add("pc-pop");

            if(this.#showIDInContainer) createLabel(this.ID, "width:100%", this.#f_container);

            this.#f_overallQtyContainer = createDivStyle5(null, "Overall Qty", this.#f_container)[1];


            this.#f_debugTextArea = createTextarea("DEBUG", "", "width:90%;", () => { }, this.#f_overallQtyContainer);
            this.#f_debugTextArea.classList.add("pc-debug");
            if(!this.DEBUG_SHOW) $(this.#f_debugTextArea).hide();

            this.#f_qty = createInput_Infield("Qty", 1, "width:20%", () => {this.UpdateFromFields();}, this.#f_overallQtyContainer, true, 1);
            setFieldDisabled(false, this.#f_qty[1], this.#f_qty[0]);

            this.Minimize();
      }

      /*overrides*/UpdateFromFields() {
            if(this.UPDATES_PAUSED) return;

            this.UpdateSubscribedLabel();
            this.UpdateDebug();
            PartCard.refreshSoon();
      }

      UpdateDebug() {
            let debugData = "INHERITED DATA:\n";

            this.SUBSCRIPTION_DATA.forEach((subscription/**{parent: p, data: [{...}]}*/) => {

                  debugData += subscription.parent.constructor.name + "\n";
                  debugData += JSON.stringify(subscription.data, null, 4) + "\n\n";
            });

            debugData += "SEND DATA:\n";

            debugData += IFELSE(this.DATA_FOR_SUBSCRIBERS.parent !== null, this.DATA_FOR_SUBSCRIBERS.parent?.constructor.name + "\n", "");
            debugData += IFELSE(this.DATA_FOR_SUBSCRIBERS.data !== null, JSON.stringify(this.DATA_FOR_SUBSCRIBERS.data, null, 4) + "\n\n", "");

            this.#f_debugTextArea.value = debugData;
      }

      OpenSubscriptionsModal() {
            PartCard.darkModal(new ModalManageSubscriptions2("Manage Subscriptions", () => {
                  this.UpdateFromFields();
            }, this, this.#f_lhsMenuWindow), {width: 620, height: 560});
      }

      UpdateSubscribedLabel() {
            removeAllChildrenFromParent(this.#f_subscriptionsContainer);
            for(let i = 0; i < this.subscriptions.length; i++) {
                  const subSlot = document.createElement("span"), name = PartCard.nameOf(this.subscriptions[i]);
                  subSlot.style.setProperty("--pc-colour", PartCard.colourOf(this.subscriptions[i]));
                  subSlot.textContent = name;
                  const isUsed = SubscriptionManager.canUse(this.subscriptions[i].constructor, this.constructor);
                  subSlot.classList.toggle("pc-unused", !isUsed);
                  subSlot.title = isUsed ? "Takes its sizes from " + name + " (product " + this.subscriptions[i].productNumber + ")" : name + " has nothing this card can use";
                  this.#f_subscriptionsContainer.appendChild(subSlot);
            }
      }

      getQWHD() {
            for(let i = 0; i < this.subscriptions.length; i++) {
                  return this.subscriptions[i]?.getQWHD();
            }
            return new QWHD(0, 0, 0, 0);
      };

      Delete() {
            this.#f_lhsMenuWindow.DeleteMaterial(this);
            super.Delete();

            deleteElement(this.#f_container);
      }

      toggleMinimize() {
            if(this.#isMinimized) this.Maximize();
            else this.Minimize();
      }

      Maximize() {
            this.#isMinimized = false;
            this.#f_container.style.maxHeight = "10000px";
            this.#f_container.classList.remove("pc-closed");
            this.#f_minimizeBtn.innerText = "-";
      }

      Minimize() {
            this.#isMinimized = true;
            this.#f_container.style.maxHeight = "44px";
            this.#f_container.classList.add("pc-closed");
            this.#f_minimizeBtn.innerText = "▭";
      }

      onPopOut() {
            this.prePopOutState = this.#isMinimized;

            this.#f_popOutModal = new ModalProductPopOut("Expanded View", () => {
                  this.onPopOutLeave();
            }, this.#f_container);
            PartCard.darkModal(this.#f_popOutModal);

            setFieldDisabled(true, this.#f_popOutBtn);

            this.#f_container.style.cssText += "margin:0px;width:100%;border:0px;";
            this.Maximize();
      }

      onPopOutLeave() {
            if(this.prePopOutState == true) this.Minimize(); else this.Maximize();

            setFieldDisabled(false, this.#f_popOutBtn);
      }

      onProductNumberChange() {
            this.UpdateFromFields();
      }

      /*
       CorebridgeCreate*/
      async Create(productNo, partIndex) {
            return partIndex;
      }

      async createDimensionParts(productNo, partIndex, partFullName, sizeEntries, options = {}) {
            let validEntries = sizeEntries.filter((entry) => entry && entry.qty > 0 && entry.width > 0 && entry.height > 0);
            if(validEntries.length === 0) return partIndex;

            let partDescription = options.partDescription ?? partFullName;
            let partInnerText = options.partInnerText ?? "";
            let tickSelected = options.tickSelected ?? false;
            let svgString = options.svgString ?? null;

            if(!Material.groupMaterialDuringPartCreation) {
                  for(let i = 0; i < validEntries.length; i++) {
                        let entry = validEntries[i];
                        partIndex = await q_AddPart_DimensionWH(productNo, partIndex, true, partFullName, entry.qty, entry.width, entry.height, partDescription, partInnerText, tickSelected, svgString);
                  }
                  return partIndex;
            }

            let totalAreaMm2 = validEntries.reduce((total, entry) => total + entry.qty * entry.width * entry.height, 0);
            let averageSide = roundNumber(Math.sqrt(totalAreaMm2), 2);
            let sizeList = validEntries.map((entry) => "x" + entry.qty + " @ " + roundNumber(entry.width, 2) + "mmW x " + roundNumber(entry.height, 2) + "mmH").join("\n");
            let groupedPartText = [partInnerText, sizeList].filter((text) => text).join("\n");

            return q_AddPart_DimensionWH(productNo, partIndex, true, partFullName, 1, averageSide, averageSide, partDescription, groupedPartText, tickSelected, svgString);
      }

      Description() {
            return "";
      }
}
