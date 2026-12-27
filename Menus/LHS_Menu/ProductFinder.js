/** Lists the quote's products. Picking one scrolls the page to it */
class ProductFinder extends LHSMenuWindow {

    static #GAP_ABOVE_PRODUCT = 14;

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook({hasFooter: false});
    }

    show() {
        super.show();
        const page = this.fillDarkPage("Find a product", '<div class="ld-find"></div>');
        const list = page.querySelector(".ld-find");

        document.querySelectorAll("input[id^='productDescription']").forEach((nameField, i) => {
            const item = document.createElement("button");
            item.type = "button";
            item.className = "ld-product";
            item.innerHTML = "<b></b><span></span>";
            item.querySelector("b").textContent = i + 1;
            item.querySelector("span").textContent = nameField.value || "No name";
            item.title = nameField.value;
            item.addEventListener("click", () => {
                const product = nameField.closest(".ord-prod-model-item");
                if(!product) return;
                window.scrollTo({top: product.getBoundingClientRect().top + window.scrollY - QUOTE_HEADER_HEIGHT - ProductFinder.#GAP_ABOVE_PRODUCT, behavior: "smooth"});
            });
            list.appendChild(item);
        });
        if(!list.childElementCount) list.innerHTML = '<div class="ld-empty">There are no products on this quote yet.</div>';
    }
}
