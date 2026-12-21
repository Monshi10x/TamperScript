class UIContainer_Design2 {
      /* Variables */
      allowHoverAnimations = true;
      currentUser;
      #usersWithSalesPermissions = ["ben", "tristan", "pearl"];
      #overrideCssStyles;
      #parentObjectToAppendTo;
      #jobNameText;
      #customerNameText;
      #isMinimized = false;
      #whenClosedReturnBorrowed = true;
      #install_qrcode;
      #headingContainer_Height = 30;
      #jobNameHeadingContainer_Height = 30;
      #customerNameHeadingContainer_Height = 30;
      #addedHeadingItems_combinedWidth = 0;
      #Id;
      #OrderId;
      #Priority;
      #QueuePrioritySettingId;
      #WIPOptions = [
            "WIP : In Design",
            "WIP : Awaiting Proof Approval",
            "WIP : In Design Revision",
            "WIP : Proof Approved",
            "WIP : In Production",
            "WIP : Outsourced Product",
            "WIP : Design Review",
            "WIP : Sales Review"
      ];
      #allOrderProductStatuses = [
            {
                  "Id": 12,
                  "Name": "ESTIMATE",
                  "CbText": "QUOTE : Quote",
                  "CustomerText": "Quote",
                  "Sequence": 10,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 34,
                  "Name": "DESIGN NEEDED",
                  "CbText": "QUOTE : Design Needed (Concept or Cut Files)",
                  "CustomerText": "Quote",
                  "Sequence": 20,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 42,
                  "Name": "SALES REVIEW (FROM DESIGN)",
                  "CbText": "QUOTE : Quote for Review",
                  "CustomerText": "Quote",
                  "Sequence": 25,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 35,
                  "Name": "AWAITING CUSTOMER APPROVAL",
                  "CbText": "QUOTE : Awaiting Customer Approval",
                  "CustomerText": "Need Customer Approval",
                  "Sequence": 30,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 38,
                  "Name": "DESIGN REVISION",
                  "CbText": "QUOTE : Revision",
                  "CustomerText": "Quote : Under Revision",
                  "Sequence": 40,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 36,
                  "Name": "APPROVED",
                  "CbText": "QUOTE : Approved",
                  "CustomerText": "Quote : Approved",
                  "Sequence": 50,
                  "AllowCustomization": null,
                  "OrderStatusId": 6,
                  "IsDisabled": false
            },
            {
                  "Id": 37,
                  "Name": "CANCELLED",
                  "CbText": "QUOTE : Cancelled",
                  "CustomerText": "Cancelled",
                  "Sequence": 60,
                  "AllowCustomization": null,
                  "OrderStatusId": 13,
                  "IsDisabled": false
            },
            {
                  "Id": 18,
                  "Name": "ORDER REVIEW",
                  "CbText": "WIP : Finalize Order Details for Design",
                  "CustomerText": "Prepping For Design",
                  "Sequence": 70,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 7,
                  "Name": "IN DESIGN",
                  "CbText": "WIP : In Design",
                  "CustomerText": "In Design",
                  "Sequence": 80,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 41,
                  "Name": "AWAITING CUSTOMER ACTION",
                  "CbText": "WIP : Awaiting Customer Action",
                  "CustomerText": "Customer Action Needed",
                  "Sequence": 85,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 9,
                  "Name": "AWAITING PROOF APPROVAL",
                  "CbText": "WIP : Awaiting Proof Approval",
                  "CustomerText": "Requires Proof Approval",
                  "Sequence": 90,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 10,
                  "Name": "IN DESIGN REVISION",
                  "CbText": "WIP : In Design Revision",
                  "CustomerText": "In Design Revision",
                  "Sequence": 100,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 14,
                  "Name": "PROOF APPROVED",
                  "CbText": "WIP : Proof Approved",
                  "CustomerText": "Proof Approved",
                  "Sequence": 110,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 8,
                  "Name": "IN PRODUCTION",
                  "CbText": "WIP : In Production",
                  "CustomerText": "In Production",
                  "Sequence": 120,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 26,
                  "Name": "VENDED PRODUCT",
                  "CbText": "WIP : Outsourced Product",
                  "CustomerText": "In Production",
                  "Sequence": 130,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 43,
                  "Name": "QUALITY CONTROL",
                  "CbText": "WIP : Quality Control",
                  "CustomerText": "In Production",
                  "Sequence": 135,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 19,
                  "Name": "DESIGN REVIEW (FROM PRODUCTION)",
                  "CbText": "WIP : Design Review",
                  "CustomerText": "In Production",
                  "Sequence": 140,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 24,
                  "Name": "SALES REVIEW (FROM DESIGN)",
                  "CbText": "WIP : Sales Review",
                  "CustomerText": "Quality Control",
                  "Sequence": 150,
                  "AllowCustomization": null,
                  "OrderStatusId": 4,
                  "IsDisabled": false
            },
            {
                  "Id": 6,
                  "Name": "BUILT",
                  "CbText": "BUILT",
                  "CustomerText": "BUILT",
                  "Sequence": 160,
                  "AllowCustomization": null,
                  "OrderStatusId": 9,
                  "IsDisabled": false
            },
            {
                  "Id": 5,
                  "Name": "BUILT",
                  "CbText": "BUILT",
                  "CustomerText": "BUILT",
                  "Sequence": 170,
                  "AllowCustomization": null,
                  "OrderStatusId": 9,
                  "IsDisabled": true
            },
            {
                  "Id": 20,
                  "Name": "BUILT",
                  "CbText": "BUILT",
                  "CustomerText": "BUILT",
                  "Sequence": 180,
                  "AllowCustomization": null,
                  "OrderStatusId": 9,
                  "IsDisabled": true
            },
            {
                  "Id": 21,
                  "Name": "BUILT",
                  "CbText": "BUILT",
                  "CustomerText": "BUILT",
                  "Sequence": 190,
                  "AllowCustomization": null,
                  "OrderStatusId": 9,
                  "IsDisabled": true
            },
            {
                  "Id": 4,
                  "Name": "COMPLETED",
                  "CbText": "COMPLETED",
                  "CustomerText": "COMPLETED",
                  "Sequence": 200,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": false
            },
            {
                  "Id": 2,
                  "Name": "COMPLETED",
                  "CbText": "COMPLETED",
                  "CustomerText": "COMPLETED",
                  "Sequence": 210,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": true
            },
            {
                  "Id": 3,
                  "Name": "COMPLETED",
                  "CbText": "COMPLETED",
                  "CustomerText": "COMPLETED",
                  "Sequence": 220,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": true
            },
            {
                  "Id": 22,
                  "Name": "COMPLETED",
                  "CbText": "COMPLETED",
                  "CustomerText": "COMPLETED",
                  "Sequence": 230,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": true
            },
            {
                  "Id": 27,
                  "Name": "ON ACCOUNT",
                  "CbText": "COMPLETED : On Account",
                  "CustomerText": "On Account",
                  "Sequence": 240,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": false
            },
            {
                  "Id": 28,
                  "Name": "PAST DUE",
                  "CbText": "COMPLETED : Past Due",
                  "CustomerText": "Past Due",
                  "Sequence": 250,
                  "AllowCustomization": null,
                  "OrderStatusId": 2,
                  "IsDisabled": false
            },
            {
                  "Id": 29,
                  "Name": "PAID IN FULL",
                  "CbText": "CLOSED : Paid In Full",
                  "CustomerText": "Paid In Full",
                  "Sequence": 260,
                  "AllowCustomization": null,
                  "OrderStatusId": 1,
                  "IsDisabled": false
            },
            {
                  "Id": 11,
                  "Name": "VOIDED",
                  "CbText": "VOIDED",
                  "CustomerText": "Voided",
                  "Sequence": 270,
                  "AllowCustomization": null,
                  "OrderStatusId": 5,
                  "IsDisabled": false
            },
            {
                  "Id": 13,
                  "Name": "NONE",
                  "CbText": "NONE",
                  "CustomerText": "Order Closed",
                  "Sequence": 1000,
                  "AllowCustomization": false,
                  "OrderStatusId": 5,
                  "IsDisabled": false
            },
            {
                  "Id": 1,
                  "Name": "CLOSED",
                  "CbText": "CLOSED : Closed",
                  "CustomerText": "Order Closed",
                  "Sequence": 1010,
                  "AllowCustomization": false,
                  "OrderStatusId": 1,
                  "IsDisabled": false
            },
            {
                  "Id": 25,
                  "Name": "OLD_CLOSED",
                  "CbText": "IMPORT_CLOSED",
                  "CustomerText": "Old Closed",
                  "Sequence": 1020,
                  "AllowCustomization": false,
                  "OrderStatusId": 1,
                  "IsDisabled": false
            }
      ];
      #jobObject = [/**{
                  "Id": 57855,
                  "OrderId": 16078,
                  "OrderDescription": "Reorder: Vehicle Magnets (2 x In total)",
                  "OrderStatusId": 4,
                  "OrderStatusName": "WIP",
                  "LocationId": 2,
                  "AccountId": 8120,
                  "LineItemOrder": 1,
                  "TotalProductsInOrder": 3,
                  "OrderProductStatusId": 14,
                  "OrderProductStatusTextWithOrderStatus": "WIP : Proof Approved",
                  "OrderProductTagsId": 0,
                  "OrderProductTagsName": "none",
                  "EnteredByUsername": "Ben Jones",
                  "DesignerUserId": -1,
                  "DesignerName": "Open",
                  "SalesPersonId": 18,
                  "SalesPersonName": "Ben Jones",
                  "SalesPersonId2": 0,
                  "SalesPersonName2": "--- No Set ---",
                  "CompanyName": "Organic Pest Control",
                  "Description": "VEHICLE MAGNETS - 610mm x 400mm - set of 2",
                  "OrderInvoiceNumber": "INV-18890",
                  "OrderEstimateNumber": null,
                  "OrderDueDate": "04/07/2024 04:00 PM",
                  "ProductDueDate": "04/07/2024 04:00 PM",
                  "DesignDueDate": "27/06/2024 01:00 PM",
                  "FixedDueDate": false,
                  "TotalPrice": 453.96,
                  "IsMerged": false,
                  "AssignedUsers": " Leandri Hayward",
                  "ExternalImagePath": null,
                  "IsUsingTaxJarTax": false,
                  "TotalPaid": 499.36,
                  "SearchEncodedDueDateRangeTypeNames": "DueNext7Days",
                  "SearchEncodedPartIds": "",
                  "SearchEncodedPartCategoryIds": "",
                  "SearchEncodedProductionMachineIds": "",
                  "SearchEncodedProductSubStatusIds": "#0S",
                  "QueueColor": "queue-gradientRed",
                  "SearchQueueResponsibiltyIds": "#8Q",
                  "ProductsSummaryOrderView": null,
                  "ProductionLocationId": 2,
                  "ProductionLocationName": "Springwood",
                  "QueuePrioritySettingId": 8,
                  "QueuePrioritySettingOrder": 5,
                  "QueuePriority": 1,
                  "QueuePrioritySettingColor": "#ffc000",
                  "OrderContactName": "Stuart Granger",
                  "OrderContactWorkPhone": "07 3299 6006",
                  "OrderContactCellPhone": "0412 455 610",
                  "ProofFileName": "proof_16078_57855_0.pdf",
                  "OrderProductPartTagIds": [],
                  "ArtworkID": "",
                  "EcommExternalImagePath": null,
                  "OrderNotes": null,
                  "OrderFixedDueDate": false,

                  containerObject: UIContainer_Design2
            }*/
      ];
      modalIsOpen = false;
      #hasLoadedSecondaryData;
      #loadSecondaryFieldsPromise;
      #numOfNotes_Type = {
            Design: 0,
            Sales: 0,
            Production: 0,
            Vendor: 0,
            Customer: 0
      };
      #notes = [
            {
                  "name": "sales",
                  "container": null,
                  "qty": 0,
                  "loader": null,
                  "button": null,
                  "qtyCircle": null,
                  "recipient": null
            },
            {
                  "name": "design",
                  "container": null,
                  "qty": 0,
                  "loader": null,
                  "button": null,
                  "qtyCircle": null,
                  "recipient": null
            },
            {
                  "name": "production",
                  "container": null,
                  "qty": 0,
                  "loader": null,
                  "button": null,
                  "qtyCircle": null,
                  "recipient": null
            },
            {
                  "name": "customer",
                  "container": null,
                  "qty": 0,
                  "loader": null,
                  "button": null,
                  "qtyCircle": null,
                  "recipient": null
            },
            {
                  "name": "vendor",
                  "container": null,
                  "qty": 0,
                  "loader": null,
                  "button": null,
                  "qtyCircle": null,
                  "recipient": null
            }
      ];
      #productNotes;
      #noteQtyCircles = [];
      #installAddress = "";

      /*Field*/
      #f_jobNameTextField;
      #f_customerNameTextField;
      #f_container;
      #f_headingContainer;
      #f_popOutBtn;
      #f_popOutModal;
      #f_contentContainer;
      #f_customerNameHeadingContainer;
      #f_jobNameHeadingContainer;
      #f_jobNoBtn;
      #f_itemNoBtn;
      #f_jobColour;
      #f_jobOrder;
      #f_openInSalesBtn;
      #f_proofLink;
      #f_descriptionFieldContainer;
      #f_descriptionLoader;
      #f_customerContactDiv;
      #f_customerEmail;
      #f_emailLoader;
      #f_productQty;
      #f_productQtyLoader;
      #f_designer;
      #f_designerChip;
      #f_assignDesignerAllBtn;
      #f_WIPStatus;
      #f_lineItemDescriptionText;
      #f_partsText;
      #f_partsLoader;
      #f_addNoteInput;
      #f_illustratorDiv;
      #f_address;
      #f_installAddressMissingBadge;

      /*Getter*/
      get container() {return this.#f_container;}
      get customerNameText() {return this.#customerNameText;}
      get jobNameText() {return this.#jobNameText;}
      get headingContainer() {return this.#f_headingContainer;}
      get whenClosedReturnBorrowed() {return this.#whenClosedReturnBorrowed;}
      get contentContainer() {return this.#f_contentContainer;}
      get Id() {return this.#Id;}
      get OrderId() {return this.#OrderId;}
      get Priority() {return this.#Priority;}
      get jobColour() {return RGBToHex(this.#f_jobColour.style.backgroundColor);}//
      get QueuePrioritySettingId() {return this.#QueuePrioritySettingId;}
      get jobOrder() {return this.#f_jobOrder.innerText;}
      get jobObject() {return this.#jobObject;}
      get userCanSeeCosting() {return this.#usersWithSalesPermissions.includes(this.currentUser);}
      get designer() {return this.#f_designer[1].options[this.#f_designer[1].selectedIndex].text;}
      get CompanyName() {return this.#jobObject.CompanyName;}

      hasAttachedProof() {
            return typeof this.#jobObject.ProofFileName === "string" &&
                  this.#jobObject.ProofFileName.trim() !== "" &&
                  this.#jobObject.ProofFileName.trim().toLowerCase() !== "null" &&
                  this.#jobObject.ProofFileName.trim().toLowerCase() !== "undefined";
      }

      /*Setter*/
      set whenClosedReturnBorrowed(val) {
            this.#whenClosedReturnBorrowed = val;
            if(this.#f_popOutModal) this.#f_popOutModal.whenClosedReturnBorrowed = val;
      }
      set Id(value) {this.#Id = value;}
      set OrderId(value) {this.#OrderId = value;}
      set Priority(value) {this.#Priority = value;}
      set jobColour(value) {
            this.#f_jobColour.style.backgroundColor = value;
      }
      set QueuePrioritySettingId(value) {this.#QueuePrioritySettingId = value;}

      setOrder(value) {this.#f_jobOrder.innerText = value;}
      setColour(value) {this.#f_jobColour.style.backgroundColor = value;}
      setStatusId(value) {this.#jobObject.OrderProductStatusId = value;}
      setWIP(value) {
            for(let i = 0; i < this.#f_WIPStatus[1].options.length; i++) {
                  if(this.#f_WIPStatus[1].options[i].innerText === value) {
                        this.#f_WIPStatus[1].options.selectedIndex = i;
                        return;
                  }
            }
      }

      constructor(overrideCssStyles, jobObject, parentObjectToAppendTo) {
            this.#overrideCssStyles = overrideCssStyles;
            this.#jobObject = jobObject;
            this.#parentObjectToAppendTo = parentObjectToAppendTo;

            this.currentUser = document.querySelector("#CurrentUserLabel").innerText;

            this.CreateGUI();
            this.Minimize();
      }

      CreateGUI() {
            let self = this;

            this.#f_container = document.createElement("div");
            this.#f_container.className = "UIContainer_Design";
            this.#f_container.style = STYLE.Div3;
            this.#f_container.style.cssText += "display:flex;flex-direction:column;border:1px solid rgb(0,0,0,0.6);cursor:auto;width: calc(100% - 40px);margin:10px 20px;position:relative;";
            this.#f_container.style.boxShadow = "rgb(0, 0, 0, 0.5) 0px 0px 20px 0px";
            this.#f_container.style.cssText += this.#overrideCssStyles;

            this.#f_installAddressMissingBadge = document.createElement("div");
            this.#f_installAddressMissingBadge.classList.add("jobBoardInstallAddressBadge");
            this.#f_installAddressMissingBadge.style.cssText = "display:none;position:absolute;top:6px;left:6px;width:12px;height:12px;border-radius:50%;background-color:#d00000;z-index:10;border:1px solid #ffffff;";
            this.#f_installAddressMissingBadge.title = "install address missing";
            this.#f_installAddressMissingBadge.addEventListener("click", async (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  await this.openSetInstallAddressModal();
            });
            this.#f_container.appendChild(this.#f_installAddressMissingBadge);

            if(this.#parentObjectToAppendTo != null) {
                  this.#parentObjectToAppendTo.appendChild(this.#f_container);
            }
            /*
            Hover Animations*/
            $(this.#f_container).hover(function() {
                  if(self.allowHoverAnimations) {
                        this.style.boxShadow = "rgb(0, 0, 0, 0.9) 0px 0px 20px 0.5px";
                        this.style.cssText += "transform: scale(1.01, 1.01);";
                  }
            }, function() {
                  this.style.boxShadow = "rgb(0, 0, 0, 0.5) 0px 0px 20px 0px";
                  this.style.cssText += "transform: scale(1.0, 1.0);";
            });

            /*
            Header*/
            this.#f_headingContainer = document.createElement("div");
            this.#f_headingContainer.classList.add("jobBoardCardHeading");
            this.#f_headingContainer.style = "width:100%;height:" + this.#headingContainer_Height + "px;box-sizing:border-box;";

            this.#f_headingContainer.addEventListener("click", (e) => {
                  if(e.target == this.#f_headingContainer) {
                        this.popOut();
                  }
            });
            this.#f_container.appendChild(this.#f_headingContainer);
            /*
            Customer Name*/
            this.#f_customerNameHeadingContainer = document.createElement("div");
            this.#f_customerNameHeadingContainer.classList.add("jobBoardCardCustomer");
            this.#f_customerNameHeadingContainer.style = "width:100%;height:" + this.#customerNameHeadingContainer_Height + "px;box-sizing:border-box;";
            this.#f_container.appendChild(this.#f_customerNameHeadingContainer);

            this.#f_customerNameTextField = document.createElement("h3");
            this.#f_customerNameTextField.innerText = this.#jobObject.CompanyName;
            this.#f_customerNameTextField.style = "float: left; height: 30px; margin: 0px 0px 0px 0px; background-color: " + COLOUR.White +
                  "; width: calc(100%); box-sizing: border-box; padding: 0px; font-size: 16px; color: " + COLOUR.Black + "; text-align: center; line-height: 30px; border: 1px solid " + COLOUR.White +
                  ";overflow: hidden;text-overflow: ellipsis;white-space: nowrap;padding-left: 4px;padding-right: 4px;";
            this.#f_customerNameHeadingContainer.appendChild(this.#f_customerNameTextField);

            this.#f_customerNameHeadingContainer.addEventListener("click", () => {
                  this.popOut();
            });
            /*
            Job Name*/
            this.#f_jobNameHeadingContainer = document.createElement("div");
            this.#f_jobNameHeadingContainer.classList.add("jobBoardCardProduct");
            this.#f_jobNameHeadingContainer.style = "width:100%;height:" + this.#jobNameHeadingContainer_Height + "px;box-sizing:border-box;";
            this.#f_container.appendChild(this.#f_jobNameHeadingContainer);

            this.#f_jobNameTextField = document.createElement("h3");
            this.#f_jobNameTextField.innerText = this.#jobObject.Description;
            this.#f_jobNameTextField.style = "float: left; height: 30px; margin: 0px 0px 0px 0px; background-color: " + COLOUR.White +
                  "; width: calc(100%); box-sizing: border-box; padding: 0px; font-size: 10px; color: " + COLOUR.DarkGrey +
                  "; text-align: center; line-height: 30px; border: 1px solid " + COLOUR.White + ";overflow: hidden;text-overflow: ellipsis;white-space: nowrap;padding-left: 4px;padding-right: 4px;";
            this.#f_jobNameHeadingContainer.appendChild(this.#f_jobNameTextField);

            this.#f_jobNameHeadingContainer.addEventListener("click", () => {
                  this.popOut();
            });
            /*
            Content Container*/
            this.#f_contentContainer = document.createElement("div");
            this.#f_contentContainer.style = "width:100%;max-height:calc(100% - 30px);display:block;overflow: auto;background-color:" + COLOUR.MidGrey;
            this.#f_container.appendChild(this.#f_contentContainer);
            /*
            Job Colour*/
            this.#f_jobColour = document.createElement("div");
            this.#f_jobColour.style = "display: block; float: left; width: " + 30 + "px;height:" + 30 + "px; border:none;padding:0px; position:relative;color:black;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + (this.#jobObject.QueuePrioritySettingColor == null ? "white" : this.#jobObject.QueuePrioritySettingColor) + ";";
            this.#f_jobColour.id = "jobColour";
            this.addHeadingButtons(this.#f_jobColour);
            /*
            Job Order*/
            this.#f_jobOrder = createButton(this.#jobObject.QueuePriority, "display: block; float: left; width: " + 30 + "px;height:" + 30 + "px; border:none;pointer-events:none;padding:2px; color:black;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.White + ";", () => { });

            this.#f_jobOrder.id = "queuePriority";
            this.addHeadingButtons(this.#f_jobOrder);
            /*
            Job Number*/
            this.#f_jobNoBtn = createLink("display: block; float: left; width: " + 80 + "px;height:" + 30 + "px; border:none;color:White;text-align:center;line-height:30px;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Black + ";", this.#jobObject.OrderInvoiceNumber, "/DesignModule/DesignOrderView.aspx?OrderId=" + this.#jobObject.OrderId, "_blank", this.#f_contentContainer);
            this.#f_jobNoBtn.classList.add("jobBoardInvoice");
            this.addHeadingButtons(this.#f_jobNoBtn);
            /*
            Item Number*/
            this.#f_itemNoBtn = createLink("display: block; float: left; width: " + 40 + "px;height:" + 30 + "px; border:none;color:White;text-align:center;line-height:30px;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.DarkGrey, this.#jobObject.LineItemOrder + "/" + this.#jobObject.TotalProductsInOrder, "/DesignModule/DesignProductEdit.aspx?OrderProductId=" + this.#jobObject.Id + "&OrderId=" + this.#jobObject.OrderId, "_blank", this.#f_contentContainer);
            this.#f_itemNoBtn.classList.add("jobBoardItemIndex");
            this.addHeadingButtons(this.#f_itemNoBtn);
            /*
            Open In Sales*/
            if(this.userCanSeeCosting) {
                  this.#f_openInSalesBtn = createLink("display: block; float: left; width: " + 30 + "px;height:" + 30 + "px; border:none;color:White;text-align:center;line-height:30px;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Blue + ";cursor: pointer;font-size:13px;text-align:center;line-height:30px;", "S", "/SalesModule/Orders/Order.aspx?OrderId=" + this.#jobObject.OrderId, "new window", this.#f_contentContainer);
                  this.#f_openInSalesBtn.classList.add("jobBoardSales");
                  this.addHeadingButtons(this.#f_openInSalesBtn);
            }

            let designerChipInfo = this.getDesignerChipInfo();
            if(designerChipInfo) {
                  this.#f_designerChip = this.createDesignerChip(designerChipInfo);
                  this.addHeadingButtons(this.#f_designerChip);
            }
            /*
            Proof*/
            if(this.hasAttachedProof()) {
                  const proofFileName = this.#jobObject.ProofFileName.trim();
                  this.#f_proofLink = createLink("display: block; float: right; width: 30px; background-color: " + COLOUR.White + "; color:white;min-height: 30px; margin: 0px; border:0px solid " + COLOUR.Blue + ";cursor: pointer;font-size:10px;text-align:center;line-height:30px;", "", "../../ShowImage.aspx?LoadLocalProof=" + encodeURIComponent(proofFileName), "new window", this.#f_contentContainer);
                  this.#f_proofLink.style.backgroundImage = "url(/Themes/Images/icon_view_proof.png)";
                  this.#f_proofLink.style.cssText += "background-repeat: no-repeat;background-size:100%;background-position:center center";
                  this.#f_proofLink.classList.add("jobBoardProof");
                  this.#f_proofLink.setAttribute("aria-label", "View proof");
                  this.#f_proofLink.title = "View proof";
                  // Keep the PNG for the legacy theme; the modern template
                  // shows the equivalent scalable picture icon instead.
                  this.#f_proofLink.appendChild(this.#createProofSvg());
                  this.addHeadingButtons(this.#f_proofLink);
                  BoardProofActions.bind(this.#f_proofLink, "../../ShowImage.aspx?LoadLocalProof=" + encodeURIComponent(proofFileName));
            }
            /*
            Visit Buttons*/
            let buttonsContainer = createDivStyle5("width:calc(100%);", "VISIT", this.#f_contentContainer)[1];
            createLink("display: block; float: left; width: 200px; background-color: " + COLOUR.Blue + "; color:white;min-height: 35px; margin: 10px; border:4px solid " + COLOUR.Blue + ";cursor: pointer;font-size:14px;text-align:center;line-height:35px;", "UPLOAD PROOF", "/DesignModule/DesignProductEdit.aspx?OrderProductId=" + this.#jobObject.Id + "&OrderId=" + this.#jobObject.OrderId, "new window", buttonsContainer);
            createLink("display: block; float: left; width: 200px; background-color: " + COLOUR.Blue + "; color:white;min-height: 35px; margin: 10px; border:4px solid " + COLOUR.Blue + ";cursor: pointer;font-size:14px;text-align:center;line-height:35px;", "see ORDER", "/DesignModule/DesignOrderView.aspx?OrderId=" + this.#jobObject.OrderId, "new window", buttonsContainer);
            createLink("display: block; float: left; width: 200px; background-color: " + COLOUR.Blue + "; color:white;min-height: 35px; margin: 10px; border:4px solid " + COLOUR.Blue + ";cursor: pointer;font-size:14px;text-align:center;line-height:35px;", "see ITEM", "/DesignModule/DesignProductEdit.aspx?OrderProductId=" + this.#jobObject.Id + "&OrderId=" + this.#jobObject.OrderId, "new window", buttonsContainer);
            if(this.userCanSeeCosting)
                  createLink("display: block; float: left; width: 200px; background-color: " + COLOUR.Blue + "; color:white;min-height: 35px; margin: 10px; border:4px solid " + COLOUR.Blue + ";cursor: pointer;font-size:14px;text-align:center;line-height:35px;", "open in SALES", "/SalesModule/Orders/Order.aspx?OrderId=" + this.#jobObject.OrderId, "new window", buttonsContainer);
            /*
            Description*/
            this.#f_descriptionFieldContainer = createDivStyle5("width:calc(100%);", "DESCRIPTION", this.#f_contentContainer)[1];
            this.#f_descriptionFieldContainer.style.cssText += "min-height:200px;max-height:200px;overflow-y:scroll;";

            this.#f_lineItemDescriptionText = createText("", "width:100%;height: 100%;padding:10px;", this.#f_descriptionFieldContainer);

            this.#f_descriptionLoader = new Loader(this.#f_descriptionFieldContainer);
            /*
            About*/
            let inhouseDiv = createDivStyle5("width:calc(100%);", "ABOUT", this.#f_contentContainer)[1];

            //Product Qty
            this.#f_productQty = createInput_Infield("product Qty", null, null, null, inhouseDiv, false, null);
            setFieldDisabled(true, this.#f_productQty[1], this.#f_productQty[0]);
            this.#f_productQtyLoader = new Loader(this.#f_productQty[0]);

            //Designer
            let designerRow = document.createElement("div");
            designerRow.style = "display:flex;align-items:center;gap:8px;width:100%;";
            inhouseDiv.appendChild(designerRow);

            this.#f_designer = createDropdown_Infield("Designer", 2, "",
                  [createDropdownOption("Darren Frankish", "20"),
                  createDropdownOption("Michelly Bressan", "33"),
                  createDropdownOption("null", "")], async () => {
                        let loader = new Loader(this.#f_designer[0]);

                        await AssignUsersToOrderProduct(this.#jobObject.OrderId, this.#jobObject.Id, this.#f_designer[1].value);

                        this.updateDesignerSelection(this.#f_designer[1].value, this.#f_designer[1].options[this.#f_designer[1].selectedIndex].text);

                        loader.Delete();
                  }, null);

            designerRow.appendChild(this.#f_designer[0]);

            this.#f_assignDesignerAllBtn = createButton("assign designer to all items", "height:30px;min-height:30px;font-size:11px;line-height:14px;padding:0px 10px;margin-top:6px;margin-left:4px;", async () => {
                  await this.assignDesignerToAllItems();
            }, null);
            designerRow.appendChild(this.#f_assignDesignerAllBtn);

            for(let x = 0; x < this.#f_designer[1].options.length; x++) {

                  let val1 = "" + this.#f_designer[1].options[x].innerText.toString().replaceAll(" ", "");
                  let val2 = "";

                  if(this.#jobObject.AssignedUsers == null) val2 += "null";
                  else val2 += this.#jobObject.AssignedUsers.toString().replaceAll(" ", "");

                  if(val1 == val2) {
                        this.#f_designer[1].selectedIndex = x;
                        break;
                  }
            }

            //WIP
            let dropdownOptions = [];
            for(let j = 0; j < this.#WIPOptions.length; j++) {
                  let WIPID = 0;
                  for(let k = 0; k < this.#allOrderProductStatuses.length; k++) {
                        if(this.#allOrderProductStatuses[k]['CbText'] == this.#WIPOptions[j]) {
                              WIPID = this.#allOrderProductStatuses[k]['Id'];
                        }
                  }
                  dropdownOptions.push(createDropdownOption(this.#WIPOptions[j], WIPID));
            }
            this.#f_WIPStatus = createDropdown_Infield("WIP Status", 0, "", dropdownOptions, async () => {
                  this.OnWIPChange();
            }, inhouseDiv);

            for(let x = 0; x < this.#f_WIPStatus[1].options.length; x++) {
                  if(this.#jobObject.OrderProductStatusTextWithOrderStatus == this.#f_WIPStatus[1].options[x].innerText) {
                        this.#f_WIPStatus[1].selectedIndex = x;
                        break;
                  }
            }

            //Sales Person
            createInput_Infield("Sales Person", this.#jobObject.SalesPersonName, null, () => { }, inhouseDiv, false, null);

            //Item Price
            if(this.userCanSeeCosting) createInput_Infield("Item Price", this.#jobObject.TotalPrice, null, () => { }, inhouseDiv, false, null, {prefix: "$"});

            /*
            Customer*/
            this.#f_customerContactDiv = createDivStyle5("width:calc(100%);", "CUSTOMER", this.#f_contentContainer)[1];

            createInput_Infield("Contact Name", this.#jobObject.OrderContactName, null, () => { }, this.#f_customerContactDiv, false, null);
            createInput_Infield("Contact Phone", this.#jobObject.OrderContactWorkPhone, null, () => { }, this.#f_customerContactDiv, false, null);
            createInput_Infield("Contact Phone 2", this.#jobObject.OrderContactCellPhone, null, () => { }, this.#f_customerContactDiv, false, null);
            this.#f_customerEmail = createInput_Infield("Contact Email", "", null, () => { }, this.#f_customerContactDiv, false, null);
            this.#f_emailLoader = new Loader(this.#f_customerEmail[0]);

            /*
            Notes Container*/
            let notesContainer = createDivStyle5("width:calc(100%);", "NOTES", this.#f_contentContainer)[1];
            AddCssStyle("overflow-y:auto;", notesContainer);

            for(let n = 0; n < this.#notes.length; n++) {
                  this.#notes[n].button = createButton(this.#notes[n].name, "width:20%;height:50px;margin:0px;position:relative;padding-top:20px;", () => {
                        this.toggleNoteContainers(this.#notes[n].name);
                  }, notesContainer);

                  this.#notes[n].qtyCircle = this.createQtyCircle(0, this.#notes[n].button);
            }
            for(let n = 0; n < this.#notes.length; n++) {
                  this.#notes[n].recipient = createCheckbox_Infield("", false, "width:20%;padding-left: calc(10% - 20px);margin:0px;", () => { }, notesContainer, null);
            }
            let recipientsLabel = createLabel("Recipients", "width:100%;margin:0px;margin-bottom:20px;height:10px;font-size:12px;background-color:" + COLOUR.MediumGrey + ";color:black;text-align:center;", notesContainer);

            this.#f_addNoteInput = createTextarea("Add Note", "", "width:80%;margin:0px;box-sizing:border-box;height:35px;margin:10px;margin-right:0px;resize: vertical;box-shadow:none;", () => { }, notesContainer);
            let addNoteBtn = createButton("+ Add Note", "width:calc(20% - 20px);margin:10px;margin-left:0px;", async () => {
                  let loader = new Loader(addNoteBtn);

                  await this.addNote(this.#f_addNoteInput.value, null, null, null);

                  loader.Delete();
                  this.#f_addNoteInput.value = "";
            }, notesContainer);

            for(let n = 0; n < this.#notes.length; n++) {
                  this.#notes[n].container = document.createElement("div");
                  this.#notes[n].container.style = "width:calc(100% - 20px);margin:10px;min-height:100px;max-height:300px;overflow-y:auto;box-shadow: rgba(0, 0, 0, 0.5) 0px 0px 20px 0px;background-color:" + COLOUR.MidGrey;
                  notesContainer.appendChild(this.#notes[n].container);

                  this.#notes[n].loader = new Loader(this.#notes[n].container);
            }

            this.toggleNoteContainers("design");

            /*
            Address*/
            this.addressContainer = createDivStyle5("width:calc(100%);", "ADDRESS", this.#f_contentContainer)[1];
            this.#f_address = createInput_Infield("Address", "", "width:calc(100% - 16px);", () => { }, this.addressContainer, false, null);

            /*
            Address QR Code*/
            this.addressQRContainer = createDivStyle5("width:calc(100%);", "ADDRESS QR CODE", this.#f_contentContainer)[1];

            /*
            Parts Container*/
            let partsContainer = createDivStyle5("width:calc(100%);", "PARTS", this.#f_contentContainer)[1];
            partsContainer.style.cssText += "min-height:100px;max-height:300px;overflow-y:scroll;";

            this.#f_partsText = createText("", "width:100%;height: 100%;padding:10px;", partsContainer);
            this.#f_partsLoader = new Loader(partsContainer);
            /*
            Illustrator*/
            this.#f_illustratorDiv = createDivStyle5("width:calc(100%);", "ILLUSTRATOR", this.#f_contentContainer)[1];

      }

      ///Notes
      toggleNoteContainers(noteTypeToShow = "Design") {
            let _noteTypeToShow = noteTypeToShow.toLowerCase();

            for(let n = 0; n < this.#notes.length; n++) {
                  $(this.#notes[n].container).hide();
                  this.#notes[n].button.style.borderBottomColor = COLOUR.Blue;

                  if(this.#notes[n].name.toLowerCase() === _noteTypeToShow) {
                        $(this.#notes[n].container).show();
                        this.#notes[n].button.style.borderBottomColor = "red";
                  }
            }
      }

      async loadNotes() {
            this.#productNotes = await getProductNotesAll(this.#jobObject.Id);

            for(let n = 0; n < this.#notes.length; n++) {
                  removeAllChildrenFromParent(this.#notes[n].container);

                  let numOfNotes = this.#productNotes[n].ProductionNotes.length;

                  //Add Notes
                  for(let x = numOfNotes - 1; x >= 0; x--) {

                        if(this.#productNotes[n].ProductionNotes[x].IsHidden) continue;

                        await this.addNote(this.#productNotes[n].ProductionNotes[x].Note, this.#productNotes[n].ProductionNotes[x].CreatedByName, this.#productNotes[n].ProductionNotes[x].Id, n);
                  }
                  if(this.#notes[n].loader) this.#notes[n].loader.Delete();
            }
      }

      async addNote(text, createdBy, noteId, typeIndex = 1/*Design*/) {
            if(!createdBy) createdBy = this.currentUser;

            if(noteId == null || typeIndex == null) {
                  let rArray = [];
                  for(let n = 0; n < this.#notes.length; n++) {
                        rArray.push(this.#notes[n].recipient[1].checked);
                  }

                  let addedNote = await addProductNote(this.#jobObject.Id, text, ...rArray);
                  for(let n = 0; n < this.#notes.length; n++) {
                        if(this.#notes[n].recipient[1].checked) {
                              let addedNote = await getProductNotes(this.#jobObject.Id, n + 1);
                              await this.addNote(text, createdBy, addedNote.ProductionNotes[0].Id, n);
                        }
                  }
            } else {
                  let newNote = createDiv("width:calc(100% - 20px);margin:10px;min-height:40px;background-color:#eee;padding:10px;display:none;padding-bottom:20px;position:relative;" + STYLE.DropShadow, null);
                  newNote.id = noteId;

                  let noteText = createText(text, "width:calc(100% - 120px);height:100%;", newNote);

                  let deleteButton = createButton("X", "width:30px;height:15px;margin:0px;float:right;background-color:" + COLOUR.Red + ";transform: translate(10px, -10px);", async () => {
                        let loader = new Loader(newNote);
                        await this.deleteNote(noteId, typeIndex);
                        loader.Delete();
                        deleteElement(newNote);
                        deleteElement(deleteButton);
                        deleteElement(noteText);
                        deleteElement(createdByText);
                  }, newNote);

                  let createdByText = createText(createdBy, "width:100%;height:20px;position:absolute;bottom:0px;right:0px;text-align:right;position;color:" + COLOUR.MidGrey, newNote);

                  this.#notes[typeIndex].qty++;
                  this.updateQtyCircles();

                  let containerToAppendTo = this.#notes[typeIndex].container;
                  if(containerToAppendTo.firstChild) {
                        insertBefore(newNote, containerToAppendTo.firstChild);
                  } else {
                        containerToAppendTo.appendChild(newNote);
                  }
                  $(newNote).fadeIn(500);
            }
      }

      async deleteNote(noteId, typeIndex) {
            await deleteProductNote(noteId);
            this.#notes[typeIndex].qty--;
            this.updateQtyCircles();
      }

      ///Qty Circles
      createQtyCircle(qty, attachedTo) {
            let numberDisplayDiv = document.createElement("div");
            numberDisplayDiv.innerText = qty;
            numberDisplayDiv.style = "display:none;width:20px;height:15px;background-color:red;border-radius:10px;font-size:10px;font-weight:bold;position:absolute;top:0px;left:calc(50% - 10px);color:white;padding-top:4px;";
            attachedTo.appendChild(numberDisplayDiv);
            return numberDisplayDiv;
      }

      updateQtyCircles() {
            for(let n = 0; n < this.#notes.length; n++) {
                  this.#notes[n].qtyCircle.innerText = this.#notes[n].qty;
                  if(this.#notes[n].qty == 0) $(this.#notes[n].qtyCircle).hide();
                  else $(this.#notes[n].qtyCircle).show();
            }
      }

      ///WIP
      async OnWIPChange() {
            let loader = new Loader(this.#f_WIPStatus[0]);
            await updateItemStatus(this.#jobObject.Id, this.#f_WIPStatus[1].value, this.#f_WIPStatus[1].options[this.#f_WIPStatus[1].selectedIndex].value);

            $("#imgExpander_" + this.#jobObject.Id).click();
            $("#imgExpander_" + this.#jobObject.Id).click();

            this.#f_popOutModal.hide();
            setFieldDisabled(false, this.#f_popOutBtn);
            this.popOutLeave();
            this.onCallback();
            this.modalIsOpen = false;

            document.dispatchEvent(new CustomEvent("WIPStatusChange", {
                  bubbles: true,
                  detail: {
                        container: this.#f_container,
                        newWIPStatus: this.#f_WIPStatus[1].selectedOptions[0].innerText,
                        parentContainer: this.#f_container.parentNode
                  }
            }));

            loader.Delete();
      }
      /**@Overrideable */
      onPopOut() { };

      /**@Overrideable */
      onPopOutLeave() { };

      /**@Overrideable */
      onCallback() { }

      toggleMinimize() {
            toggle(this.#f_contentContainer.style.display == "none", this.Maximize, this.Minimize);
      }

      Hide() {
            this.#f_contentContainer.style.display == "none";
      }

      Minimize() {
            this.#isMinimized = true;
            this.#f_contentContainer.style.display = "none";
      }

      Maximize() {
            this.#isMinimized = false;
            this.#f_contentContainer.style.display = "block";
      }

      popOut() {
            if(this.modalIsOpen) return;

            this.allowHoverAnimations = false;

            let self = this;
            let cb = function() {
                  setFieldDisabled(false, self.#f_popOutBtn);
                  self.popOutLeave();
                  self.onCallback();
                  self.modalIsOpen = false;
            };
            this.#f_popOutModal = new ModalProductPopOut("Expanded View", cb, self.#f_container);
            this.#f_popOutModal.shouldHideOnEnterKeyPress = false;
            this.#f_popOutModal.whenClosedReturnBorrowed = this.#whenClosedReturnBorrowed;

            this.modalIsOpen = true;

            setFieldDisabled(true, this.#f_popOutBtn);

            this.prePopOutState = this.#isMinimized;
            this.Maximize();
            this.#f_contentContainer.style.maxHeight = "100%";
            this.#f_container.style.maxHeight = "10000px";
            this.#f_container.style.cssText += "margin:0px;width:100%;";

            this.onPopOut();
            this.loadSecondaryFields();
      }

      popOutLeave() {
            if(this.prePopOutState == true) this.Minimize(); else this.Maximize();//if was minimized before, restore to minimized
            this.allowHoverAnimations = true;
            this.onPopOutLeave();
      }

      async loadSecondaryFields() {
            if(this.#loadSecondaryFieldsPromise) {
                  await this.#loadSecondaryFieldsPromise;
                  return;
            }
            if(this.#hasLoadedSecondaryData && this.#installAddress != null) {
                  await this.borrowGoogleMap();
            }
            if(this.#hasLoadedSecondaryData) return;

            this.#loadSecondaryFieldsPromise = this.loadSecondaryFieldsInner();
            try {
                  await this.#loadSecondaryFieldsPromise;
            } finally {
                  this.#loadSecondaryFieldsPromise = null;
            }
      }

      async loadSecondaryFieldsInner() {
            //Load Email
            this.#f_customerEmail[1].value = await getCustomerEmail(this.#jobObject.OrderId, this.#jobObject.AccountId);
            this.#f_emailLoader.Delete();


            //Load other Quote-scope data
            let data = await getOrderData_QuoteLevel(this.#jobObject.OrderId, this.#jobObject.AccountId, this.#jobObject.CompanyName);

            let lineItemOrder = this.#jobObject.LineItemOrder;
            let productQty = data.OrderInformation.OrderInformation.H2[lineItemOrder - 1].B0;
            let lineItemDescription = data.OrderInformation.OrderInformation.H2[lineItemOrder - 1].I1;
            let amountPaid = data.OrderInformation.OrderInformation.G0;
            let amountDue = data.OrderInformation.OrderInformation.F9;
            let partPreviewsArray = data.OrderInformation.OrderInformation.H2[lineItemOrder - 1].PartPeekViews;

            this.#f_lineItemDescriptionText.innerHTML = lineItemDescription;
            this.#f_descriptionLoader.Delete();

            this.#f_productQty[1].value = productQty;
            this.#f_productQtyLoader.Delete();

            let partsString = "";
            let partsStringWithoutNumbering = "";
            for(let a = 0; a < partPreviewsArray.length; a++) {
                  let partName = partPreviewsArray[a].O2;
                  partsString += (a + 1) + ': ' + partName + '\n';
                  partsStringWithoutNumbering += partName + '\n';
            }
            this.#f_partsText.innerText = partsString;
            this.#f_partsLoader.Delete();

            /*
            Payment*/
            if(this.userCanSeeCosting) {
                  let paymentDueBtn = createButton("$", "display: block; float: right; width: " + 30 + "px;height:" + 30 +
                        "px; border:none;padding:2px; color:black;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Yellow + ";", () => {
                              let paymentModal = new ModalSingleInput("Payment Due - " + this.#jobObject.CompanyName + " - " + this.#jobObject.OrderInvoiceNumber, () => { });
                              paymentModal.value = amountDue;
                              setFieldDisabled(true, paymentModal.valField[1], paymentModal.valField[0]);
                              paymentModal.setContainerSize(400, 300);
                        });
                  let paymentNotDueBtn = createButton("&#10003", "display: block; float: right; width: " + 30 + "px;height:" + 30 +
                        "px; border:none;padding:2px; color:White;min-height: 20px; margin: 0px 0px 0px 0px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;background-color:" + COLOUR.Green + ";", () => { });
                  paymentNotDueBtn.innerHTML = "&#10003";

                  if(amountDue > 0) {
                        this.addHeadingButtons(paymentDueBtn);
                  } else {
                        this.addHeadingButtons(paymentNotDueBtn);
                  }
            }
            /*
            Address*/
            this.#installAddress = null;
            if(data.OrderInformation.OrderInformation.M1) {
                  let koStorageString = data.OrderInformation.OrderInformation.M1;
                  let koStorageObject = JSON.parse(this.parseKOStorageVariable(koStorageString));
                  this.#installAddress = koStorageObject.formattedInstallAddress;

                  $(this.#f_address[1]).val(this.#installAddress);

                  GoogleMap.borrowGoogleMap(this.addressContainer);

                  googleMapContainer.style.cssText += "width:calc(100%);height:500px;";

                  console.log(GOOGLE_MAP_WORK_ADDRESS_STRING, this.#installAddress);

                  TODO("No Address Set");
                  if(this.#installAddress != null) {

                        console.log(GoogleMap.createURLString_Directions(GOOGLE_MAP_WORK_ADDRESS_STRING, this.#installAddress));

                        await GoogleMap.showDirections(this.#installAddress);

                        let qrCodeDiv = document.createElement("div");
                        qrCodeDiv.style = "padding:20px;background-color:white;";
                        this.addressQRContainer.appendChild(qrCodeDiv);

                        this.#install_qrcode = new QRCode(qrCodeDiv, {
                              text: GoogleMap.createURLString_Directions(GOOGLE_MAP_WORK_ADDRESS_STRING, this.#installAddress),
                              width: 200,
                              height: 200,
                              colorDark: '#000',
                              colorLight: '#fff',
                              correctLevel: QRCode.CorrectLevel.L
                        });

                  }
            }
            this.updateInstallAddressMissingBadge(!this.#installAddress);

            function groupByPhrases(items, phrases) {
                  return items.reduce((acc, item) => {
                        const match = phrases.find(p => item.trim().toLowerCase().startsWith(p.toLowerCase()));
                        if(match) {
                              const after = item.slice(match.length).trim();
                              if(!acc[match]) acc[match] = [];
                              acc[match].push(after);
                        }
                        return acc;
                  }, {});
            }

            console.log(partsStringWithoutNumbering.split("\n"));
            // Example:
            const groupedPartTypes = groupByPhrases(partsStringWithoutNumbering.split("\n"), ["Vinyl -", "Laminate -", "ACM -", "Acrylic -", "Corflute -", "Foamed PVC -", "Aluminium -"]);
            console.log(groupedPartTypes);

            /* Output:
            {
              "Vinyl -": ["Polymeric Whiteback (Orajet 3650G)"],
              "Laminate -": ["Polymeric Gloss (Oraguard 215G)"]
            }
            */
            /*
            Illustrator*/
            let button = createIconButton(GM_getResourceURL("Icon_AdobeIllustrator"), "Copy For Illustrator", "width:200px;height:35px;", async () => {

                  let x = '<?xml version="1.0" encoding="UTF-8"?>' +
                        '<svg id = "Layer_1" data-name="Layer 1" xmlns = "http://www.w3.org/2000/svg" width = "210mm" height = "297mm" viewBox = "0 0 595.28 841.89">' +
                        '<g>' +
                        '<text x="0" y="15" fill="black">' + ('Client: ' + this.#jobObject.CompanyName.replace("&", "and")) + '</text>' +
                        '<text x="0" y="30" fill="black">' + ('Job: ' + this.#jobObject.OrderDescription.replace("&", "and")) + '</text>' +
                        '<text x="0" y="45" fill="black">' + 'Description: ' + lineItemDescription.replace("<br>", "      ").replace("&nbsp;", "         ").replace(/<[^>]+>/g, '') + '</text>' +
                        '<text x="0" y="60" fill="black">' + 'Invoice Number: ' + this.#jobObject.OrderInvoiceNumber + '</text>' +
                        '<text x="0" y="75" fill="black">' + 'Line Item: ' + lineItemOrder + '</text>' +
                        '<text x="0" y="90" fill="black">' + 'Product Qty: ' + productQty + '</text>' +
                        '<text x="0" y="105" fill="black">' + 'Customer Name: ' + this.#jobObject.OrderContactName.replace("&", "and") + '</text>' +
                        '<text x="0" y="120" fill="black">' + 'Contact Phone 1: ' + this.#jobObject.OrderContactWorkPhone + '</text>' +
                        '<text x="0" y="135" fill="black">' + 'Contact Phone 2: ' + this.#jobObject.OrderContactCellPhone + '</text>' +
                        '<text x="0" y="150" fill="black">' + 'Sales Person: ' + this.#jobObject.SalesPersonName + '</text>' +
                        '<text x="0" y="165" fill="black">' + 'Item Description: ' + this.#jobObject.Description.replace("&", "and") + '</text>' +
                        '<text x="0" y="180" fill="black">' + 'Address: ' + this.#installAddress + '</text>' +
                        '<text x="0" y="195" fill="black">' + 'Parts: ' + partsString.replace("&", "and") + '</text>' +
                        '<rect x="0" y="210" width = "595.28" height = "841.89" fill = "none" stroke = "#969696" stroke-miterlimit="10"/>' +
                        '</g>' +
                        '</svg>';

                  console.log(this.#f_lineItemDescriptionText.innerText);
                  let x2 = //this.#f_lineItemDescriptionText.innerText +
                        '<? xml version = "1.0" encoding = "UTF-8" ?> <svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" width="297.35mm" height="210.35mm" viewBox="0 0 842.89 596.28">' +
                        '<text transform="translate(68.44 91.19)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.CompanyName.replace("&", "and") + '</tspan></text>' +
                        '<text transform="translate(68.44 102.58)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + '' + '</tspan></text>' +
                        '<text transform="translate(68.44 113.97)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.OrderDescription.replace("&", "and") + '</tspan></text>' +
                        '<text transform="translate(68.44 125.45)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.OrderInvoiceNumber.replace("INV-", "") + '</tspan></text>' +
                        '<text transform="translate(68.44 136.92)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + lineItemOrder + '</tspan></text>' +
                        '<text transform="translate(68.44 149.58)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + getDate() + '</tspan></text>' +
                        '<text transform="translate(68.44 160.45)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 'x' + productQty + '</tspan></text>' +
                        '<text transform="translate(68.44 172.70)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 0 + '</tspan></text>' +//size
                        '<text transform="translate(68.44 184.49)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 0 + '</tspan></text>' +//substrate
                        '<text transform="translate(68.44 196.73)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + groupedPartTypes['Vinyl -'] + '</tspan></text>' +//media
                        '<text transform="translate(68.44 208.48)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + groupedPartTypes['Laminate -'] + '</tspan></text>' +//laminate
                        '<text transform="translate(68.44 220.36)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 0 + '</tspan></text>' +//other
                        '<text transform="translate(68.44 233.96)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#installAddress + '</tspan></text>' +
                        '<text transform="translate(68.44 244.66)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 0 + '</tspan></text>' + //addr line 2
                        '<text transform="translate(68.44 255.59)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + 0 + '</tspan></text>' +//proof #
                        '<text transform="translate(68.62 270.75)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.SalesPersonName + '</tspan></text>' +
                        '<text transform="translate(68.44 281.78)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.OrderContactName.replace("&", "and") + '</tspan></text>' +
                        '<text transform="translate(68.44 293.89)" style="font-family:ArialMT, Arial; font-size:8.59px; isolation:isolate;"><tspan x="0" y="0">' + this.#jobObject.OrderContactWorkPhone + " | " + this.#jobObject.OrderContactCellPhone + '</tspan></text>' +
                        '<text transform="translate(68.44 313.01)" style="font-family:ArialMT, Arial; font-size:6px; isolation:isolate;"><tspan x="0" y="0">' + 'tbc file path' + '</tspan></text>' +
                        '<rect x=".5" y=".5" width="841.908" height="595.288" style="fill:none; stroke:#000; stroke-miterlimit:10;" />' +
                        '</svg>';

                  saveToClipboard(x2);
                  console.log(x2);

                  //var parser = new DOMParser();
                  //var doc = parser.parseFromString(x2, "image/svg+xml");

            }, this.#f_illustratorDiv, true);

            console.log(data);

            await this.loadNotes();

            this.#hasLoadedSecondaryData = true;
      }

      updateInstallAddressMissingBadge(isMissing) {
            if(!this.#f_installAddressMissingBadge) return;
            this.#f_installAddressMissingBadge.style.display = isMissing ? "block" : "none";
      }

      async openSetInstallAddressModal() {
            let modal = new Modal("Set Install Address - " + this.#jobObject.OrderInvoiceNumber, null);
            modal.shouldHideOnEnterKeyPress = false;
            modal.setContainerSize(650, 260);

            let bodyContainer = document.createElement("div");
            bodyContainer.style.cssText = "padding:12px;display:flex;flex-direction:column;gap:10px;";
            modal.addBodyElement(bodyContainer);

            let searchField = createInput_Infield("Install Address", this.#installAddress || "", "width:calc(100% - 16px);", () => { }, bodyContainer, false, null);
            searchField[1].style.cssText += "width:100%;";

            let helperText = createText("Pick a valid address from the autocomplete list, then save to all items in this order.", "width:100%;color:#444;", bodyContainer);
            helperText.style.cssText += STYLE.Text1;

            let selectedAddress = null;
            let placeAutocomplete = null;

            try {
                  await google.maps.importLibrary("places");
                  placeAutocomplete = new google.maps.places.Autocomplete(searchField[1], {
                        fields: ["formatted_address", "geometry", "name"],
                        strictBounds: false
                  });
                  placeAutocomplete.addListener("place_changed", () => {
                        let place = placeAutocomplete.getPlace();
                        if(!place || !place.geometry || !place.geometry.location) {
                              selectedAddress = null;
                              return;
                        }
                        selectedAddress = place.formatted_address;
                  });
            } catch(error) {
                  console.warn(error);
                  Toast.warn("Google Places autocomplete is unavailable.", 4000, {position: "top-right"});
            }

            modal.addFooterElement(createButton("Save", "width:100px;float:right;", async () => {
                  let formattedAddress = selectedAddress || searchField[1].value?.trim();
                  if(!formattedAddress) {
                        Toast.warn("Please choose a valid install address first.", 3000, {position: "top-right"});
                        return;
                  }

                  let saveResult = await this.trySetOrderInstallAddressInKOStorage({formattedAddress});
                  if(!saveResult.success) {
                        Toast.warn(saveResult.message, 5000, {position: "top-right"});
                        return;
                  }

                  this.updateInstallAddressForAllOrderItems({formattedAddress});
                  Toast.notify("Install address updated for this order.", 3000, {position: "top-right"});
                  modal.hide();
            }));
            modal.addFooterElement(createButton("Cancel", "width:100px;float:right;", () => {
                  modal.hide();
            }));
      }

      updateInstallAddressForAllOrderItems({formattedAddress} = {}) {
            let pageContainers = document.querySelectorAll(".UIContainer_Design");
            for(let i = 0; i < pageContainers.length; i++) {
                  let containerObject = pageContainers[i].containerObject;
                  if(!containerObject || containerObject.OrderId !== this.#jobObject.OrderId) continue;
                  containerObject.setInstallAddressValue({formattedAddress});
            }
      }

      setInstallAddressValue({formattedAddress} = {}) {
            this.#installAddress = formattedAddress || null;
            if(this.#f_address) {
                  $(this.#f_address[1]).val(this.#installAddress || "");
            }
            this.updateInstallAddressMissingBadge(!this.#installAddress);
      }

      async trySetOrderInstallAddressInKOStorage({formattedAddress} = {}) {
            let globalSetter = window.setOrderInstallAddressForOrder;
            if(typeof globalSetter === "function") {
                  try {
                        await globalSetter({
                              orderId: this.#jobObject.OrderId,
                              accountId: this.#jobObject.AccountId,
                              accountName: this.#jobObject.CompanyName,
                              formattedInstallAddress: formattedAddress
                        });
                        return {success: true};
                  } catch(error) {
                        console.warn(error);
                        return {success: false, message: "Unable to save install address to KO storage."};
                  }
            }

            return {success: false, message: "Install address could not be persisted: missing async KOStorage setter on Design Board."};
      }

      async borrowGoogleMap() {
            if(!this.#installAddress) return;
            GoogleMap.borrowGoogleMap(this.addressContainer);

            googleMapContainer.style.cssText += "width:calc(100%);height:500px;";

            //console.log(GoogleMap.createURLString_Directions(GOOGLE_MAP_WORK_ADDRESS_STRING, this.#installAddress));

            if(!this.#installAddress) return;
            await GoogleMap.showDirections(this.#installAddress);
      }

      addHeadingButtons(...itemContainers) {
            for(let i = 0; i < itemContainers.length; i++) {
                  this.#f_headingContainer.appendChild(itemContainers[i]);
                  this.#addedHeadingItems_combinedWidth += itemContainers[i].offsetWidth;
            }
      }

      getDesignerChipInfo({designerSource} = {}) {
            let resolvedDesignerSource = designerSource ?? this.#jobObject.AssignedUsers;
            if(!resolvedDesignerSource || resolvedDesignerSource === "null") {
                  resolvedDesignerSource = this.#jobObject.DesignerName;
            }
            if(!resolvedDesignerSource) {
                  return null;
            }

            let normalizedDesigner = resolvedDesignerSource.toLowerCase();
            let designerConfig = [
                  {key: "darren", label: "Darren", colour: "#00958f"},
                  {key: "michelly", label: "Michelly", colour: "#17aa02"}
            ];

            for(let i = 0; i < designerConfig.length; i++) {
                  if(normalizedDesigner.includes(designerConfig[i].key)) {
                        return designerConfig[i];
                  }
            }

            return null;
      }

      updateDesignerSelection(userId, userLabel) {
            for(let i = 0; i < this.#f_designer[1].options.length; i++) {
                  if(this.#f_designer[1].options[i].value === userId) {
                        this.#f_designer[1].selectedIndex = i;
                        break;
                  }
            }

            this.#jobObject.AssignedUsers = userLabel;
            this.#jobObject.DesignerName = userLabel;
            this.updateDesignerChipForLabel(userLabel);
      }

      updateDesignerChipForLabel(userLabel) {
            let designerChipInfo = this.getDesignerChipInfo({designerSource: userLabel});
            if(!designerChipInfo && this.#f_designerChip) {
                  this.#f_designerChip.remove();
                  this.#f_designerChip = null;
                  return;
            }

            if(designerChipInfo && !this.#f_designerChip) {
                  this.#f_designerChip = this.createDesignerChip(designerChipInfo);
                  this.addHeadingButtons(this.#f_designerChip);
                  return;
            }

            if(designerChipInfo && this.#f_designerChip) {
                  this.#f_designerChip.innerText = designerChipInfo.label;
                  this.#f_designerChip.style.backgroundColor = designerChipInfo.colour;
            }
      }

      async assignDesignerToAllItems() {
            let designerValue = this.#f_designer[1].value;
            let designerLabel = this.#f_designer[1].options[this.#f_designer[1].selectedIndex].text;

            if(!designerValue) return;

            let loader = new Loader(this.#f_designer[0]);
            let orderProductIds = new Set();
            let jobNumber = this.#jobObject.OrderInvoiceNumber;
            let orderId = this.#jobObject.OrderId;

            let pageContainers = document.querySelectorAll(".UIContainer_Design");
            for(let i = 0; i < pageContainers.length; i++) {
                  let containerObject = pageContainers[i].containerObject;
                  if(!containerObject || !containerObject.jobObject) continue;
                  let jobObject = containerObject.jobObject;
                  if(jobObject.OrderId === orderId || jobObject.OrderInvoiceNumber === jobNumber) {
                        containerObject.updateDesignerSelection(designerValue, designerLabel);
                        orderProductIds.add(jobObject.Id);
                  }
            }

            let orderData = await getOrderData(orderId, this.#jobObject.AccountId);
            let orderProducts = orderData?.d?.OrderProducts ?? orderData?.OrderProducts ?? orderData?.d?.OrderProductList ?? orderData?.OrderProductList ?? [];

            for(let i = 0; i < orderProducts.length; i++) {
                  let orderProductId = orderProducts[i].OrderProductId ?? orderProducts[i].OrderProductID ?? orderProducts[i].Id;
                  if(orderProductId != null) {
                        orderProductIds.add(orderProductId);
                  }
            }

            let assignments = [];
            orderProductIds.forEach((orderProductId) => {
                  assignments.push(AssignUsersToOrderProduct(orderId, orderProductId, designerValue));
            });
            await Promise.all(assignments);

            loader.Delete();
      }

      #createProofSvg() {
            let ns = "http://www.w3.org/2000/svg";
            let svg = document.createElementNS(ns, "svg");
            svg.setAttribute("class", "jobBoardProofSvg");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "1.8");
            svg.setAttribute("stroke-linecap", "round");
            svg.setAttribute("stroke-linejoin", "round");
            svg.setAttribute("aria-hidden", "true");
            svg.setAttribute("focusable", "false");
            svg.style.display = "none";

            let frame = document.createElementNS(ns, "rect");
            for(let [key, value] of Object.entries({x: 2.5, y: 2.5, width: 19, height: 19, rx: 2.5})) frame.setAttribute(key, value);
            svg.appendChild(frame);

            let sun = document.createElementNS(ns, "circle");
            for(let [key, value] of Object.entries({cx: 8, cy: 8, r: 2})) sun.setAttribute(key, value);
            svg.appendChild(sun);

            let mountains = document.createElementNS(ns, "path");
            mountains.setAttribute("d", "M3 16.5l5-5 4 4 4.5-5 4.5 4.5");
            svg.appendChild(mountains);
            return svg;
      }

      createDesignerChip({label, colour}) {
            let chip = document.createElement("div");
            chip.innerText = label;
            chip.classList.add("jobBoardDesigner");
            chip.style = "display: block; float: left; height: 22px; border:none; padding: 2px 14px; color:white; font-size:10px; font-weight:600; line-height:22px; margin: 2px 0px 0px 6px; background-color:" + colour + "; border-radius: 999px; box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px;";
            return chip;
      }

      parseKOStorageVariable(koString) {
            return koString.replaceAll("~", " ").replaceAll("^", '"');
      }

}

// Shared by Design and Production cards. Keep the long-press controls opt-in
// to the light board; ordinary proof clicks and the legacy template still work.
class BoardProofActions {
      static holdDuration = 2000;
      static #activeMenu = null;
      static #pdfRenderer = null;

      static bind(link, proofUrl) {
            let isModern = () => Boolean(link.closest(".boardLightStageContent"));
            // Some cards are constructed before being appended to a lane.
            if(!isModern() && !(typeof JobBoard !== "undefined" && JobBoard.boardTheme === "light")) return;
            link.title = "View proof (hold 2 seconds for options)";
            let timer = null;
            let pressed = null;
            let suppressClick = false;
            let cancel = () => {
                  clearTimeout(timer);
                  timer = null;
                  pressed = null;
                  link.classList.remove("boardProofHolding");
            };

            link.tabIndex = 0;
            link.setAttribute("aria-haspopup", "dialog");
            link.setAttribute("aria-expanded", "false");

            link.addEventListener("pointerdown", (event) => {
                  cancel();
                  suppressClick = false;
                  if(!isModern() || event.button !== 0 || event.isPrimary === false) return;
                  pressed = {id: event.pointerId, x: event.clientX, y: event.clientY};
                  link.classList.add("boardProofHolding");
                  timer = setTimeout(() => {
                        if(!pressed || !link.isConnected || !isModern()) {cancel(); return;}
                        // Keep the release of this long press on the originating icon.
                        // The following click is consumed before createLink opens the viewer.
                        try {link.setPointerCapture(pressed.id);} catch (_) {}
                        suppressClick = true;
                        cancel();
                        BoardProofActions.openMenu(link, proofUrl);
                  }, BoardProofActions.holdDuration);
            });
            link.addEventListener("pointermove", (event) => {
                  if(pressed && (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 8)) cancel();
            });
            for(let name of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture", "blur"])
                  link.addEventListener(name, cancel);
            // Capture is necessary: createLink already has its own click listener.
            link.addEventListener("click", (event) => {
                  if(!suppressClick) return;
                  suppressClick = false;
                  event.preventDefault();
                  event.stopImmediatePropagation();
            }, true);
            link.addEventListener("contextmenu", (event) => {
                  if(isModern() && (pressed || suppressClick)) event.preventDefault();
            });
            link.addEventListener("keydown", (event) => {
                  if(!isModern()) return;
                  if(event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                        event.preventDefault();
                        cancel();
                        BoardProofActions.openMenu(link, proofUrl);
                  } else if((event.key === "Enter" || event.key === " ") && !event.repeat) {
                        event.preventDefault();
                        suppressClick = false;
                        link.click();
                  }
            });
      }

      // Add future ring actions here; the positioning automatically distributes
      // them around the same circle. No disabled placeholder buttons.
      static options(proofUrl) {
            return [{label: "Print", icon: "print", action: () => BoardProofActions.printProof(proofUrl)}];
      }

      static #icon(name) {
            let ns = "http://www.w3.org/2000/svg";
            let svg = document.createElementNS(ns, "svg");
            for(let [key, value] of Object.entries({viewBox: "0 0 24 24", fill: "none",
                  stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round",
                  "stroke-linejoin": "round", "aria-hidden": "true"})) svg.setAttribute(key, value);
            let path = document.createElementNS(ns, "path");
            path.setAttribute("d", name === "print"
                  ? "M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6zM18 12h1"
                  : "M6 6l12 12M18 6L6 18");
            svg.appendChild(path);
            return svg;
      }

      static openMenu(link, proofUrl) {
            this.#activeMenu?.();
            let overlay = document.createElement("div");
            overlay.className = "boardLightProofOverlay";
            let ring = document.createElement("div");
            ring.className = "boardLightProofRing";
            ring.setAttribute("role", "dialog");
            ring.setAttribute("aria-label", "Proof actions");
            ring.setAttribute("aria-modal", "true");

            // Anchor the menu to the proof, but keep its ring and options on screen.
            let rect = link.getBoundingClientRect();
            let clamp = (value, size) => size < 220 ? size / 2 : Math.max(110, Math.min(size - 110, value));
            ring.style.left = clamp(rect.left + rect.width / 2, window.innerWidth) + "px";
            ring.style.top = clamp(rect.top + rect.height / 2, window.innerHeight) + "px";
            overlay.appendChild(ring);

            let close = ({restoreFocus = true} = {}) => {
                  overlay.remove();
                  document.removeEventListener("keydown", handleKey);
                  window.removeEventListener("resize", handleResize);
                  link.setAttribute("aria-expanded", "false");
                  if(this.#activeMenu === close) this.#activeMenu = null;
                  if(restoreFocus && link.isConnected) link.focus({preventScroll: true});
            };
            let handleResize = () => close();
            let controls = [];
            let handleKey = (event) => {
                  if(event.key === "Escape") {event.preventDefault(); close(); return;}
                  // Trap Tab inside the short-lived, modal ring.
                  if(event.key === "Tab" && controls.length) {
                        event.preventDefault();
                        let index = controls.indexOf(document.activeElement);
                        controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
                  }
            };

            let center = document.createElement("button");
            center.type = "button";
            center.className = "boardLightProofClose";
            center.setAttribute("aria-label", "Close proof options");
            center.appendChild(this.#icon("close"));
            center.onclick = () => close();
            ring.appendChild(center);
            controls.push(center);

            let options = this.options(proofUrl);
            for(let [index, option] of options.entries()) {
                  let angle = -Math.PI / 2 + index * 2 * Math.PI / options.length;
                  let button = document.createElement("button");
                  button.type = "button";
                  button.className = "boardLightProofOption";
                  button.style.setProperty("--ring-x", Math.cos(angle) * 73 + "px");
                  button.style.setProperty("--ring-y", Math.sin(angle) * 73 + "px");
                  button.appendChild(this.#icon(option.icon));
                  let label = document.createElement("span");
                  label.textContent = option.label;
                  button.appendChild(label);
                  button.onclick = () => {
                        close({restoreFocus: false});
                        option.action();
                  };
                  ring.appendChild(button);
                  controls.push(button);
            }
            overlay.addEventListener("click", (event) => {if(event.target === overlay) close();});
            // Do not let the board's horizontal-scrolling listeners handle this menu.
            overlay.addEventListener("mousedown", (event) => event.stopPropagation());
            document.body.appendChild(overlay);
            this.#activeMenu = close;
            link.setAttribute("aria-expanded", "true");
            document.addEventListener("keydown", handleKey);
            window.addEventListener("resize", handleResize);
            controls[1]?.focus({preventScroll: true});
      }

      static pageLayout(width, height) {
            if(!(width > 0 && height > 0)) throw new Error("Invalid proof page dimensions");
            let landscape = width > height;
            // A4 minus an 8 mm clearance on every side, with a small rounding
            // allowance to prevent extra blank pages in Chrome's print preview.
            let maxWidth = landscape ? 280 : 193;
            let maxHeight = landscape ? 193 : 280;
            let scale = Math.min(maxWidth / width, maxHeight / height);
            return {landscape, widthMm: width * scale, heightMm: height * scale,
                  renderScale: scale * 300 / 25.4};
      }

      static async #getPdfRenderer() {
            // The pinned module and worker are cached by Tampermonkey at install
            // time. No customer proof leaves CoreBridge or goes to a PDF service.
            if(!this.#pdfRenderer) {
                  this.#pdfRenderer = (async () => {
                        let module = GM_getResourceText("BoardProofPdfModule");
                        let worker = GM_getResourceText("BoardProofPdfWorker");
                        if(!module || !worker) throw new Error("The PDF resources are missing. Update the board userscript.");
                        let moduleUrl = URL.createObjectURL(new Blob([module], {type: "text/javascript"}));
                        let workerUrl = URL.createObjectURL(new Blob([worker], {type: "text/javascript"}));
                        try {
                              let renderer = await import(moduleUrl);
                              renderer.GlobalWorkerOptions.workerSrc = workerUrl;
                              return renderer;
                        } catch(error) {
                              URL.revokeObjectURL(workerUrl);
                              throw error;
                        } finally {
                              URL.revokeObjectURL(moduleUrl);
                        }
                  })().catch((error) => {
                        this.#pdfRenderer = null;
                        throw error;
                  });
            }
            return this.#pdfRenderer;
      }

      static #printCss = `
            @page proofPortrait {size: A4 portrait; margin: 0;}
            @page proofLandscape {size: A4 landscape; margin: 0;}
            * {box-sizing: border-box;}
            body {margin: 0; background: #eef2f7; color: #23344b; font: 14px Arial, sans-serif;}
            .toolbar {display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 20px; background: white; border-bottom: 1px solid #b8c3d0;}
            .toolbar button, .toolbar a {font: 600 14px Arial,sans-serif; border: 1px solid #b8c3d0; padding: 10px 16px; border-radius: 7px; cursor: pointer; color: #23436b; background: white; text-decoration: none;}
            .toolbar button {background: #23436b; color: white;}
            .toolbar button:disabled {opacity: .5; cursor: default;}
            .toolbar p {margin: 0; flex: 1 1 180px;}
            .sheet {page: proofPortrait; width: 209.7mm; height: 296.7mm; background: white; padding: 8mm; display: flex; justify-content: center; align-items: center; margin: 15px auto; box-shadow: 0 3px 12px #5673; break-after: page;}
            .sheet.landscape {page: proofLandscape; width: 296.7mm; height: 209.7mm;}
            .sheet:last-child {break-after: auto;}
            .sheet canvas, .sheet img {display: block; flex: 0 0 auto; max-width: 100%; max-height: 100%; object-fit: contain;}
            @media print {
                  html, body {background: white; print-color-adjust: exact; -webkit-print-color-adjust: exact;}
                  .toolbar {display: none !important;}
                  .sheet {margin: 0; box-shadow: none; print-color-adjust: exact; -webkit-print-color-adjust: exact;}
            }
      `;

      static #addSheet(doc, pages, layout, artwork) {
            let sheet = doc.createElement("section");
            sheet.className = "sheet" + (layout.landscape ? " landscape" : "");
            artwork.style.width = layout.widthMm + "mm";
            artwork.style.height = layout.heightMm + "mm";
            sheet.appendChild(artwork);
            pages.appendChild(sheet);
      }

      static async printProof(proofUrl) {
            // Reserve the popup synchronously during the actual menu click.
            // Printing is intentionally through Chrome's dialog, not silent.
            let sourceUrl = new URL(proofUrl, window.location.href);
            if(sourceUrl.origin !== new URL(window.location.href).origin) return;
            let popup = window.open("", "_blank", "width=1100,height=850,scrollbars=yes");
            if(!popup) {window.alert("Allow pop-ups for this board to print proofs."); return;}
            let doc = popup.document;
            doc.title = "Proof — A4 colour";
            let style = doc.createElement("style");
            style.textContent = this.#printCss;
            doc.head.appendChild(style);
            let toolbar = doc.createElement("div");
            toolbar.className = "toolbar";
            let printButton = doc.createElement("button");
            printButton.type = "button";
            printButton.textContent = "Print A4 colour";
            printButton.disabled = true;
            printButton.onclick = () => {popup.focus(); popup.print();};
            let original = doc.createElement("a");
            original.href = sourceUrl.href;
            original.textContent = "Open original proof";
            let status = doc.createElement("p");
            status.textContent = "Preparing A4 colour proof…";
            toolbar.append(printButton, original, status);
            doc.body.appendChild(toolbar);
            let pages = doc.createElement("main");
            doc.body.appendChild(pages);

            let loadingTask = null;
            let imageUrl = null;
            try {
                  // Only the already-authorised same-origin proof route is fetched.
                  let response = await fetch(original.href, {credentials: "same-origin"});
                  if(!response.ok) throw new Error("Proof could not be loaded (" + response.status + ")");
                  let data = new Uint8Array(await response.arrayBuffer());
                  let mime = response.headers.get("content-type") || "";
                  if(new TextDecoder().decode(data.subarray(0, 5)) === "%PDF-") {
                        let renderer = await this.#getPdfRenderer();
                        loadingTask = renderer.getDocument({data, ownerDocument: doc, isEvalSupported: false, useSystemFonts: true});
                        let pdf = await loadingTask.promise;
                        for(let i = 1; i <= pdf.numPages; i++) {
                              if(popup.closed) return;
                              status.textContent = "Preparing page " + i + " of " + pdf.numPages + "…";
                              let page = await pdf.getPage(i);
                              let natural = page.getViewport({scale: 1});
                              let layout = this.pageLayout(natural.width, natural.height);
                              let viewport = page.getViewport({scale: layout.renderScale});
                              let canvas = doc.createElement("canvas");
                              canvas.width = Math.ceil(viewport.width);
                              canvas.height = Math.ceil(viewport.height);
                              await page.render({canvasContext: canvas.getContext("2d"), viewport,
                                    background: "#ffffff", intent: "print"}).promise;
                              this.#addSheet(doc, pages, layout, canvas);
                              page.cleanup();
                        }
                  } else if(/^image\/(png|jpe?g|gif|webp|bmp)(?:;|$)/i.test(mime)) {
                        imageUrl = URL.createObjectURL(new Blob([data], {type: mime}));
                        let img = doc.createElement("img");
                        img.src = imageUrl;
                        await img.decode();
                        this.#addSheet(doc, pages, this.pageLayout(img.naturalWidth, img.naturalHeight), img);
                  } else {
                        throw new Error("The server did not return a printable proof file.");
                  }
                  if(popup.closed) return;
                  printButton.disabled = false;
                  status.textContent = "A4 · Colour · Fit to page. Confirm A4 and Colour in the printer dialog.";
                  // Layout must have completed before Chrome creates print preview.
                  await new Promise(resolve => popup.requestAnimationFrame(() => popup.requestAnimationFrame(resolve)));
                  if(!popup.closed) {popup.focus(); popup.print();}
            } catch(error) {
                  console.error("Proof print preparation failed:", error);
                  if(!popup.closed) {
                        pages.replaceChildren();
                        status.textContent = "Could not prepare the A4 proof. Open the original proof and choose A4, Colour and Fit to page in the printer dialog.";
                  }
            } finally {
                  if(loadingTask) await loadingTask.destroy().catch(() => {});
                  // The image URL must remain available while the preview is open.
                  if(imageUrl) {
                        if(popup.closed) URL.revokeObjectURL(imageUrl);
                        else popup.addEventListener("pagehide", () => URL.revokeObjectURL(imageUrl), {once: true});
                  }
            }
      }
}
