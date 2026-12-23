/**
 * 
<div id="div1" ondrop="drop(event)" ondragover="allowDrop(event)"></div>

<img id="drag1" src="img_logo.gif" draggable="true" ondragstart="drag(event)" width="336" height="69">
 */

/**ondragover="allowDrop(event)" */
function allowDrop(e) {
      e.preventDefault();
}

/**ondragstart="drag(event)" */
function drag(ev) {
      ev.dataTransfer.setData("text", ev.target.id);
}

function drop(ev, optionalCallback) {
      ev.preventDefault();
      var data = ev.dataTransfer.getData("text");
      ev.target.appendChild(document.getElementById(data));
      if(optionalCallback) optionalCallback();
}

function makeDraggable(element) {
      element.draggable = true;

      element.addEventListener("dragstart", function(e) {
            drag(e);
      });
      element.id = "draggable-" + generateUniqueID();
      element.className += element.id;
}

function makeReceiveDraggable(element) {

      element.ondrop = function(e) {
            drop(e);
      };
      element.ondragover = function(e) {
            allowDrop(e);
      };
}

var onPartOverDrop = function(e, dropOverElement, productNo, partNo) {
      e.preventDefault();
      let dropEvent = new CustomEvent("dropEvent",
            {
                  bubbles: false,
                  detail: {
                        dropOverElement: dropOverElement,
                        productNo: productNo,
                        partNo: partNo
                  }
            }
      );
      document.dispatchEvent(dropEvent);
};

class Sortable2 {
      constructor() {

      }
}
/**
 * Drag a menu button over a quote PRODUCT (anywhere on it, its parts included) to run that menu's populate for that
 * product. One set of delegated listeners on the document, added on first use (not per product, not in the tick).
 * Product drags don't reach the part drop targets (ProductComponents' "dropEvent"), so a part-drop menu that happens
 * to be listening isn't triggered too.
 *
 * @example ProductDropTarget.makeDraggable(button, async (productNo) => {...});
 */
class ProductDropTarget {
      /** dataTransfer type that marks a product drag (types are lower case) */
      static TYPE = "application/x-tamperscript-product-drop";
      static PRODUCT_SELECTOR = "div[id^='ord_prod_model_item_']";

      static #installed = false;
      /** the callback of the button being dragged (one drag at a time) */
      static #activeOnDrop = null;
      static #highlighted = null;

      /**
       * @param {HTMLElement} element the button to drag
       * @param {(productNo: number) => any} onDrop gets the product's display number (LineItemOrder)
       */
      static makeDraggable(element, onDrop) {
            ProductDropTarget.#install();
            element.draggable = true;
            element.addEventListener("dragstart", (e) => {
                  ProductDropTarget.#activeOnDrop = onDrop;
                  e.dataTransfer.setData(ProductDropTarget.TYPE, "1");
                  e.dataTransfer.effectAllowed = "copy";
            });
            element.addEventListener("dragend", () => {
                  ProductDropTarget.#activeOnDrop = null;
                  ProductDropTarget.#highlight(null);
            });
            return element;
      }

      static #isProductDrag(e) {
            return !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes(ProductDropTarget.TYPE);
      }

      static #productAt(e) {
            return e.target instanceof Element ? e.target.closest(ProductDropTarget.PRODUCT_SELECTOR) : null;
      }

      static #highlight(productEl) {
            if(ProductDropTarget.#highlighted === productEl) return;
            ProductDropTarget.#highlighted?.classList.remove("dragOver");
            ProductDropTarget.#highlighted = productEl;
            productEl?.classList.add("dragOver");
      }

      static #install() {
            if(ProductDropTarget.#installed) return;
            ProductDropTarget.#installed = true;
            //capture phase: runs before (and stops) the part rows' own dragover/drop handlers
            document.addEventListener("dragover", (e) => {
                  if(!ProductDropTarget.#isProductDrag(e)) return;
                  e.stopPropagation();
                  const productEl = ProductDropTarget.#productAt(e);
                  ProductDropTarget.#highlight(productEl);
                  if(productEl) {
                        e.preventDefault();//allows the drop
                        e.dataTransfer.dropEffect = "copy";
                  }
            }, true);
            document.addEventListener("drop", (e) => {
                  if(!ProductDropTarget.#isProductDrag(e)) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const productEl = ProductDropTarget.#productAt(e);
                  const onDrop = ProductDropTarget.#activeOnDrop;
                  ProductDropTarget.#highlight(null);
                  ProductDropTarget.#activeOnDrop = null;
                  if(!productEl || !onDrop) return;
                  const productNo = Number(ko.contextFor(productEl)?.$data?.LineItemOrder?.());
                  if(!(productNo > 0)) {
                        Toast.warn("Couldn't tell which product that was - drop it on the product again", 5000);
                        return;
                  }
                  Promise.resolve().then(() => onDrop(productNo)).catch(error => {
                        console.error("[TamperScript] product drop failed", error);
                        Toast.error("Adding to product " + productNo + " failed: " + (error?.message || error), 8000);
                  });
            }, true);
      }
}
