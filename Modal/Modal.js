class Modal {

      #modalContainer;
      get container() {return this.#modalContainer;}

      modalOpaqueBackground;
      #headerContainer;
      #headerText;

      #f_mouseDownRef;
      #f_windowResizeRef;
      #f_mouseMoveRef;
      #f_keyUpRef;
      #dragZonesCreated = false;
      #hasHiddenNextStep = false;

      #bodyContainer;
      getBodyElement() {return this.#bodyContainer;}

      #footerContainer;

      #callbackFunction;
      get callbackFunction() {return this.#callbackFunction;}
      set callbackFunction(value) {this.#callbackFunction = value;}

      shouldHideOnEnterKeyPress = true;

      /** Opt-in for modals created fresh for one use (e.g. inside a click handler): hide() also removes the modal from the page,
       * instead of leaving a hidden overlay in <body> forever. Set it after construction - some modals call hide() while constructing.
       * Don't use it on modals that are kept and shown again. */
      removeOnHide = false;
      /*overrideable*/get shouldShowOnCreation() {return true;};

      #borrowedFields = [];
      #borrowFieldsContainer;
      get borrowFieldsContainer() {return this.#borrowFieldsContainer;}
      set borrowFieldsContainer(containerElement) {this.#borrowFieldsContainer = containerElement;}

      setContainerSize(width = 300, height = 300) {
            this.#modalContainer.style.width = width + 'px';
            this.#modalContainer.style.height = height + 'px';
      }

      constructor(headerText, callbackFunction) {
            this.#headerText = headerText;
            this.#callbackFunction = callbackFunction;

            this.createGUI();
      }

      createGUI() {
            this.modalOpaqueBackground = document.createElement('div');
            this.modalOpaqueBackground.style = "display: none;position: fixed;z-index: 1000;left: 0;top: 0;width: 100%;height: 100%;overflow: auto;background-color: rgb(0, 0, 0);background-color: rgba(0, 0, 0, 0.5);overflow-y: auto;display: flex; align - items: center;justify - content: center; ";
            this.modalOpaqueBackground.className = "modalOpaqueBackground";
            document.body.appendChild(this.modalOpaqueBackground);

            this.#modalContainer = document.createElement('div');
            this.#modalContainer.className = 'modalContainer';
            this.#modalContainer.style = "width:60%;height:80%;min-height:300px;min-width:300px;max-height:calc(100% - 200px);max-width:calc(100% - 200px);position:relative;z-index:1002;background-color:white;margin: auto;" + STYLE.DropShadow;
            this.modalOpaqueBackground.appendChild(this.#modalContainer);

            this.#headerContainer = createText(this.#headerText, "width:100%;height:30px;text-align: center;color:white;margin:0px;background-color:" + COLOUR.Blue + ";" + STYLE.HeaderFont);
            this.#headerContainer.className = 'modalContainerHeader';
            this.#modalContainer.appendChild(this.#headerContainer);

            this.#bodyContainer = document.createElement('div');
            this.#bodyContainer.className = 'modalContainerBody';
            this.#bodyContainer.style = "width:100%;min-height:50px;display:block;z-index:1002;background-color:white;margin:0px;overflow-y:auto;margin-bottom:50px;height:calc(100% - 80px)";
            this.#modalContainer.appendChild(this.#bodyContainer);

            this.#footerContainer = document.createElement('div');
            this.#footerContainer.className = 'modalContainerFooter';
            this.#footerContainer.style = "width:100%;height:50px;display:block;position:absolute;bottom:0px;background-color:" + COLOUR.Blue;
            this.#modalContainer.appendChild(this.#footerContainer);

            if(this.shouldShowOnCreation) this.show();
            else this.hide();
      }

      show() {
            this.modalOpaqueBackground.style.display = 'block';
            this.modalOpaqueBackground.style.display = 'flex';

            this.#f_mouseDownRef = (e) => this.onMouseDown(e);
            this.modalOpaqueBackground.addEventListener("mousedown", this.#f_mouseDownRef);

            this.#f_windowResizeRef = (e) => this.onWindowResize(e);
            this.modalOpaqueBackground.addEventListener("resize", this.#f_windowResizeRef);

            this.#f_mouseMoveRef = (e) => this.onMouseMove(e);
            this.modalOpaqueBackground.addEventListener("mousemove", this.#f_mouseMoveRef);

            this.#f_keyUpRef = (e) => this.onKeyUp(e);
            this.modalOpaqueBackground.addEventListener("keyup", this.#f_keyUpRef, {bubbles: false});

            //once per modal - show() used to add another 8 resize grips (+ listeners) every time a reused modal opened
            if(!this.#dragZonesCreated) {
                  //corners only: an edge grip sat over the body's scroll bar, so scrolling near the edge resized the window
                  createWindowDragZones(this.container, 20, (event) => this.onWindowResize(event), {edges: false});
                  this.#dragZonesCreated = true;
            }

            let nextStepButton = document.getElementById("btnGoToOrderStep2");
            if(nextStepButton?.offsetParent) { //only when it's on show: on the later steps Corebridge has already hidden it
                  nextStepButton.style.display = "none";
                  this.#hasHiddenNextStep = true;
            }
      }

      hide() {
            this.modalOpaqueBackground.style.display = 'none';
            //removeAllChildrenFromParent(this.modalOpaqueBackground);
            if(this.#hasHiddenNextStep) $("#btnGoToOrderStep2").show();
            this.#hasHiddenNextStep = false;
            //deleteElement(this.modalOpaqueBackground);
            this.returnAllBorrowedFields();
            this.modalOpaqueBackground.removeEventListener("mousedown", this.#f_mouseDownRef);
            this.modalOpaqueBackground.removeEventListener("resize", this.#f_windowResizeRef);
            this.modalOpaqueBackground.removeEventListener("mousemove", this.#f_mouseMoveRef);
            this.modalOpaqueBackground.removeEventListener("keyup", this.#f_keyUpRef);
            if(this.removeOnHide) this.Delete();
      }

      Delete() {
            deleteElement(this.modalOpaqueBackground);
      }

      addFooterElement(element) {
            this.#footerContainer.appendChild(element);
            return element;
      }

      addBodyElement(element, appendAfterChild = null) {
            if(appendAfterChild == null) {
                  this.#bodyContainer.appendChild(element);
            } else {
                  insertAfter(element, appendAfterChild);
            }
            return element;
      }

      callback(/*args*/) {
            if(this.#callbackFunction) {
                  this.#callbackFunction(arguments);
            }
            this.hide();
      };

      onMouseDown(event) {
            if(event.target.className == "modalOpaqueBackground") this.onMouseOut();
      }

      onMouseOut() {
            this.hide();
      }

      onMouseMove(event) { }

      onWindowResize(event) { }

      onKeyUp(event) {
            if(event.key === "Enter" && this.shouldHideOnEnterKeyPress) this.hide();
      }

      borrowFields(...fieldContainers) {
            if(!this.borrowFieldsContainer) return Error("must set a borrowFieldsContainer");
            this.#borrowedFields = [];

            for(let i = 0; i < fieldContainers.length; i++) {
                  let elementToBorrow = fieldContainers[i];
                  let placeholderBefore = document.createElement("div");
                  let placeholderAfter = document.createElement("div");

                  insertBefore(placeholderBefore, elementToBorrow);
                  insertAfter(placeholderAfter, elementToBorrow);

                  this.#borrowedFields.push({
                        elementToBorrow: elementToBorrow,
                        placeholderBefore: placeholderBefore,
                        placeholderAfter: placeholderAfter,
                        currentCssStyle: elementToBorrow.style.cssText
                  });
            }
            for(let i = 0; i < fieldContainers.length; i++) {
                  let elementToBorrow = fieldContainers[i];
                  this.borrowFieldsContainer.appendChild(elementToBorrow);
            }
      }

      returnAllBorrowedFields() {
            for(let i = this.#borrowedFields.length - 1; i >= 0; i--) {
                  insertAfter(this.#borrowedFields[i].elementToBorrow, this.#borrowedFields[i].placeholderBefore);
                  deleteElement(this.#borrowedFields[i].placeholderBefore);
                  deleteElement(this.#borrowedFields[i].placeholderAfter);
            }
            this.#borrowedFields = [];
      }
}

// Board pop-outs are available whenever the base Modal is loaded, including older
// production userscripts whose @require still points at Modal/ModalPopOut.js.
Modal.ProductPopOut = class ModalProductPopOut extends Modal {
      #containersToBorrow;
      #borrowedFields = [];

      whenClosedReturnBorrowed = true;

      constructor(headerText, callback, ...containersToBorrow) {
            super(headerText, callback);
            this.#containersToBorrow = containersToBorrow;

            this.setContainerSize(1100, 1000);
            this.borrowFieldsContainer = this.getBodyElement();
            this.borrowFields(...containersToBorrow);

            this.btn = createButton("Close", "width:100px;float:right;", () => {
                  if(this.whenClosedReturnBorrowed == true) this.returnAllBorrowedFields();
                  this.callback();
            });

            this.addFooterElement(this.btn);
      }

      /**@Override */
      /*note this is similar, but not exactly same as Modal's method*/
      borrowFields(...fieldContainers) {
            this.#borrowedFields = [];
            for(let i = 0; i < fieldContainers.length; i++) {
                  let borrowedElement = fieldContainers[i];
                  let placeholder = document.createElement("div");
                  placeholder.style = borrowedElement.style.cssText + ";opacity:0.2;height:" + borrowedElement.clientHeight + "px;";
                  insertAfter(placeholder, borrowedElement);

                  this.#borrowedFields.push({
                        fieldContainer: borrowedElement,
                        placeholder: placeholder,
                        returnBeforeElement: borrowedElement.nextElementSibling,
                        currentCssStyle: borrowedElement.style.cssText
                  });

                  this.addBodyElement(borrowedElement);
            }
      }

      /**@Override */
      /*note this is similar, but not exactly same as Modal's method*/
      returnAllBorrowedFields() {
            for(let i = 0; i < this.#borrowedFields.length; i++) {
                  this.#borrowedFields[i].placeholder.replaceWith(this.#borrowedFields[i].fieldContainer);
                  this.#borrowedFields[i].fieldContainer.style = this.#borrowedFields[i].currentCssStyle;

                  deleteElement(this.#borrowedFields[i].placeholder);
            }
            this.#borrowedFields = [];
      }


      /**@Override */
      onMouseOut() {
            this.callback();
      }

      hide() {
            if(this.whenClosedReturnBorrowed == true) this.returnAllBorrowedFields();
            super.hide();
      }

};
