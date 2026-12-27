/** The quote's errors and warnings (Console.js) */
class ConsoleMenu extends LHSMenuWindow {

    /** what's on show, so the list is only redrawn when it changes */
    #shown = null;

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook({hasFooter: false});
        this.doesTick = true;
    }

    show() {
        super.show();
        if(this.#shown === null) this.fillDarkPage("Console", '<div class="ld-messages"></div>');
        this.tick();
    }

    tick() {
        const messages = [...logText.entries()];
        const shown = JSON.stringify(messages);
        if(shown === this.#shown) return;
        this.#shown = shown;

        const list = this.getPage(0).querySelector(".ld-messages");
        list.replaceChildren(...messages.map(([key, message]) => {
            const isError = key.startsWith("error_");
            const row = document.createElement("div");
            row.className = "ld-section ld-message" + (isError ? " ld-iserror" : "");
            row.innerHTML = MenuCard.iconHtml("warning") + "<div><b></b><span></span></div>";
            row.querySelector("b").textContent = isError ? "Error" : "Warning";
            row.querySelector("span").textContent = message.replace(/^(Error|Warning) -> /, "");
            return row;
        }));
        if(!messages.length) list.innerHTML = '<div class="ld-empty">No errors or warnings on this quote.</div>';
    }
}
