class LHSMenuWindow {
    /** true while a menu is opened to restore a saved one into it, so it needn't offer help filling it in */
    static isRestoring = false;

    #container;
    #footer;
    #width;
    #minimizeWidth = 150;
    #maximizeWidth;
    #height;
    #ID;
    #windowTitle;
    #body;
    #currentPageIndex = 0;
    #numPages = 0;
    #xOffset = QUOTE_MENU_WIDTH;
    #yOffset = QUOTE_HEADER_HEIGHT;
    #pageButtonContainer;
    #previousPageBtn;
    #nextPageBtn;
    #pages = [];
    #header;

    #doesTick = false;

    get doesTick() {
        return this.#doesTick;
    }
    set doesTick(value) {
        this.#doesTick = value;
    }

    get header() {
        return this.#header;
    }

    #tickMS = 1000;
    #tickTimer;

    constructor(width, height, ID, windowTitle) {
        this.#width = width;
        this.#maximizeWidth = width;
        this.#height = height;
        this.#ID = ID;
        this.#windowTitle = windowTitle;

        this.#container = document.createElement('div');
        this.#container.id = ID;
        this.#container.style = "z-index:100;background-color:" + COLOUR.MediumGrey + ";color:" + COLOUR.White + ";width:" + this.#width + ";height:" + this.#height + ";position:fixed;top:" + this.#yOffset + "px;left:" + this.#xOffset + "px;display: none;flex-direction: column;overflow: hidden; box-shadow: rgb(0 0 0) 6px 1px 20px -2px;";

        this.createDragableHeaderAndClose();

        this.#body = document.createElement('div');
        this.#body.id = ID + "body";
        this.#body.style = "margin: 0px; min-height: 700px; max-height: 1500px; width: 100%; padding: 0px; color: white; cursor: pointer; border-style: none;flex: 1 1 auto;min-height: 0;overflow: auto; ";

        this.#pageButtonContainer = document.createElement('div');
        this.#pageButtonContainer.id = ID + "pageButtonContainer";
        this.#pageButtonContainer.style = "margin: 0px; min-height: 0px; max-height: 50px; width: 100%; padding: 0px; float: left; color: white; cursor: pointer; border-style: none; overflow-y: none; background-color:white;flex: 0 0 auto;";

        this.#previousPageBtn = createButton("< Back", "width:100px;float:left;margin:0;", this.previousPage);
        setFieldHidden(true, this.#previousPageBtn);
        this.#nextPageBtn = createButton("Next >", "width:100px;float:right;margin:0;", this.nextPage);
        setFieldHidden(true, this.#nextPageBtn);

        this.#footer = document.createElement('div');
        this.#footer.id = ID + "footer";
        this.#footer.style = "margin: 0px; min-height: 35px;max-height: 100px; width: 100%; padding: 0px; float: left; display: block; color: white; cursor: pointer; border-style: none; overflow-y: auto; background-color:#fff;border-top: 1px solid black;flex: 0 0 auto;";

        this.#pageButtonContainer.appendChild(this.#nextPageBtn);
        this.#pageButtonContainer.appendChild(this.#previousPageBtn);
        this.#container.appendChild(this.#body);
        this.#container.appendChild(this.#pageButtonContainer);
        this.#container.appendChild(this.#footer);

        window.addEventListener("resize", (event) => {this.onWindowResize(event);});

        document.getElementsByTagName('body')[0].appendChild(this.#container);
    }

    set container(value) {
        this.#container = value;
    }

    get container() {
        return this.#container;
    }

    setContainerOffset = (xOffset, yOffset) => {
        $(this.container).animate({top: yOffset, left: xOffset});
    };

    resetContainerOffset = () => {
        $(this.container).animate({top: this.#yOffset, left: this.#xOffset});
    };

    /**
     * Puts a restored menu back where its window was saved. One that was docked goes where windows dock now, as the header and the menu beside it have changed size.
     * @param {{left: string|null, top: string|null}} savedRect
     */
    restorePosition(savedRect) {
        const OLD_DOCK_LEFT = "160px"; //until v10.837
        if([OLD_DOCK_LEFT, this.#xOffset + "px"].includes(savedRect.left)) return;
        if(savedRect.left !== null) this.container.style.left = savedRect.left;
        if(savedRect.top !== null) this.container.style.top = savedRect.top;
    }

    /** Gives the window the dark look of the Lightbox and LED menus (.ts-darkmenu in Styles_Sales.css). Call it once, after addPages */
    useDarkLook({hasFooter = true} = {}) {
        this.container.classList.add("ts-darkmenu");
        this.header.classList.add("ld-head");
        this.getPages().forEach(page => page.classList.add("ld-page"));
        this.footer.classList.add("ld-actions");
        this.footer.hidden = !hasFooter;
    }

    /** Fills the first page of a dark window. It has no heading of its own: the window's title bar is enough (user rule). @returns {HTMLElement} the page */
    fillDarkPage(html) {
        const page = this.getPage(0);
        page.innerHTML = `<div class="ld-main">${html}</div>`;
        return page;
    }

    /** Puts a button in the title bar, or replaces the one that's there */
    setTitleButton(text, onClick) {
        this.header.querySelector(".ld-titlebutton")?.remove();
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ld-titlebutton";
        button.textContent = text;
        button.addEventListener("click", onClick);
        this.header.querySelector("p").after(button);
    }

    /**
     * For a dark window with the standard *_Infield fields, which are only restyled inside this form (.lb-form in Styles_Sales.css). Fill it with MenuCard.add.
     * @returns {HTMLElement} the form, on the first page
     */
    addDarkForm() {
        this.container.classList.add("ts-lightboxmenu");
        const form = document.createElement("div");
        form.className = "lb-form";
        this.fillDarkPage("").querySelector(".ld-main").append(form);
        return form;
    }

    /**
     * A small dark window over the page, for one use: it's removed once closed.
     * @param {object} options
     * @param {string} options.path the small text over the title
     * @param {string} options.html what's in it. Escape anything that isn't ours
     * @param {{text: string, isMain?: boolean, onClick?: () => void}[]} options.buttons each closes it first
     * @returns {{modal: Modal, body: HTMLElement}}
     */
    static openPopUp({title, path, html, buttons, width = 760}) {
        const modal = new Modal(title, null);
        modal.removeOnHide = true;
        modal.shouldHideOnEnterKeyPress = false;
        modal.container.classList.add("tsDarkModal", "mp-modal", "lp-modal");
        modal.container.style.width = "min(" + width + "px, calc(100% - 40px))";
        modal.container.style.height = "auto";
        modal.container.style.minHeight = "0px";
        const body = modal.getBodyElement();
        body.innerHTML = `
            <div class="cd-top"><div class="mp-titles"><div class="cd-path"></div><h1></h1></div><button type="button" class="cd-button cd-iconbtn cd-close" title="Close" aria-label="Close">\u00d7</button></div>
            <div class="lp-content">${html}</div>
            <div class="mp-footer lp-buttons"></div>`;
        body.querySelector(".cd-path").textContent = path;
        body.querySelector("h1").textContent = title;
        body.querySelector(".cd-close").addEventListener("click", () => modal.hide());
        buttons.forEach(({text, isMain, onClick}) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cd-button" + (isMain ? " lp-main" : "");
            button.textContent = text;
            button.addEventListener("click", () => {
                modal.hide();
                onClick?.();
            });
            body.querySelector(".lp-buttons").append(button);
        });
        //Corebridge listens for Enter on the whole page: it goes to the next step, or saves the quote
        ["keydown", "keypress", "keyup"].forEach(type => modal.modalOpaqueBackground.addEventListener(type, event => {
            if(event.key !== "Enter" && event.key !== "Escape") return;
            event.stopPropagation();
            if(event.key === "Escape" && type === "keyup") modal.hide();
        }));
        body.querySelector(".cd-close").focus();
        return {modal, body};
    }

    /**
     * Corebridge's own shortcut for Enter moves the quote on a step, so in this window it's caught before Corebridge sees it. It still presses a button or link, and starts a new line in a text box.
     * @param {(field: HTMLElement) => void} [onEnter] what it does in a field instead
     */
    catchEnter(onEnter = () => { }) {
        ["keydown", "keypress", "keyup"].forEach(type => window.addEventListener(type, event => {
            if(event.key !== "Enter" || !this.container.contains(event.target)) return;
            event.stopImmediatePropagation();
            if(event.target.closest("button, a, textarea")) return;
            event.preventDefault();
            if(type === "keydown" && !event.repeat) onEnter(event.target);
        }, true));
    }

    set body(value) {
        this.#body = value;
    }

    get body() {
        return this.#body;
    }

    addPages = (count = 1) => {
        for(let c = 0; c < count; c++) {
            this.#numPages++;
            let newPage = document.createElement('div');
            newPage.id = this.#ID + "body";
            newPage.style = "margin: 0px;height:100%; min-height:400px;max-height:100%;width: 100%; padding: 0px; float: left; display: none; color: white; cursor: pointer; border-style: none; overflow-y: auto; overflow-x:none;background-color:" + COLOUR.MediumGrey + ";";
            if(this.#numPages == 1) setFieldHidden(false, newPage);
            this.#pages.push(newPage);
            this.body.appendChild(newPage);
            if(this.#numPages > 1) {
                setFieldHidden(false, this.#nextPageBtn);
            }
        }
    };

    getPage(pageIndex) {
        return this.#pages[pageIndex];
    }
    getPages() {
        return this.#pages;
    }
    getPageCount() {
        return this.#pages.length;
    }
    clearPages(optional_pageIndex = null) {
        var pages = this.getPages();
        if(optional_pageIndex === null) {
            for(let i = 0; i < pages.length; i++) {
                while(pages[i].hasChildNodes()) {
                    pages[i].removeChild(pages[i].lastChild);
                }
            }
        } else {
            while(pages[optional_pageIndex].hasChildNodes()) {
                pages[optional_pageIndex].removeChild(pages[optional_pageIndex].lastChild);
            }
        }
    }

    nextPage = () => {
        this.jumpToPage(clamp(this.currentPageIndex + 1, 0, Infinity));
    };

    previousPage = () => {
        this.jumpToPage(clamp(this.currentPageIndex - 1, 0, Infinity));
    };

    jumpToPage = (index) => {
        for(let i = 0; i < this.#pages.length; i++) {
            setFieldHidden(true, this.getPage(i));
        }
        this.currentPageIndex = index;
        setFieldHidden(false, this.getPage(index));
        if(this.#numPages == 1) {
            setFieldHidden(true, this.#nextPageBtn);
            setFieldHidden(true, this.#previousPageBtn);
        } else if(index == 0) {
            setFieldHidden(false, this.#nextPageBtn);
            setFieldHidden(true, this.#previousPageBtn);
        } else if(index == this.#numPages - 1) {
            setFieldHidden(true, this.#nextPageBtn);
            setFieldHidden(false, this.#previousPageBtn);
        } else {
            setFieldHidden(false, this.#nextPageBtn);
            setFieldHidden(false, this.#previousPageBtn);
        }
    };

    set currentPageIndex(value) {
        this.#currentPageIndex = value;
    }

    get currentPageIndex() {
        return this.#currentPageIndex;
    }

    set footer(value) {
        this.#footer = value;
    }

    get footer() {
        return this.#footer;
    }

    set buttonContainer(value) {
        this.#pageButtonContainer = value;
    }

    get buttonContainer() {
        return this.#pageButtonContainer;
    }

    clearFooter() {
        while(this.#footer.hasChildNodes()) {
            this.#footer.removeChild(this.#footer.lastChild);
        }
    }

    set width(value) {
        this.#width = value;
        this.container.style.width = value + "px";
    }

    get width() {
        return this.#width;
    }

    set height(value) {
        this.#height = value;
        this.container.style.height = value + "px";
    }

    get height() {
        return this.#height;
    }

    show() {
        this.jumpToPage(0);
        if(this.#doesTick) {
            this.#tickTimer = setInterval(() => {this.tick();}, this.#tickMS);
        }
        this.container.style.display = "flex";
        this.resetContainerOffset();

        this.maximize();
    }

    tick() { }

    hide() {
        clearInterval(this.#tickTimer);
        this.container.style.display = "none";
        deselectSelectorBars();
    }

    minimize() {
        $(this.container).animate({width: this.#minimizeWidth});
    }

    maximize() {
        $(this.container).animate({width: this.#maximizeWidth});
    }

    onWindowResize(event) { }

    createDragableHeaderAndClose() {
        var parentContainerHeader = document.createElement('div');
        parentContainerHeader.id = this.container.id + "header";
        parentContainerHeader.style = "z-index:100;background-color:" + COLOUR.Blue + ";color:white;width:100%;min-height:30px;display: flex;";

        var dockBtn = createButton("<", "background-color:rgb(0 84 255);width:30px;max-height:30px;min-height:30px;float:left;margin:0px;border:0px;padding:2px;", () => {this.resetContainerOffset();});

        parentContainerHeader.appendChild(dockBtn);

        if(this.#windowTitle !== null) {
            var title = createText(this.#windowTitle, "display: flex;flex-grow: 1; color: white; font-weight: bold; font-family: 'Century Gothic', CenturyGothic, AppleGothic, sans-serif;text-align: center;vertical-align: middle;align-content: stretch;justify-content:flex-start;flex-direction:column;flex-wrap:nowrap;text-overflow: ellipsis;overflow: hidden;white-space: nowrap;");
            parentContainerHeader.appendChild(title);
        }

        var minimizeBtn = createButton("-", "background-color:#0085ff;width:30px;max-height:30px;min-height:30px;float:right;margin:0px;border:0px;padding:2px;", () => {this.minimize();});
        minimizeBtn.innerHTML = "&#9644";
        parentContainerHeader.appendChild(minimizeBtn);

        var maximizeBtn = createButton("&#9645", "background-color:#00a8ff;width:30px;max-height:30px;min-height:30px;float:right;margin:0px;border:0px;padding:2px;", () => {this.maximize();});
        maximizeBtn.innerHTML = "&#9645";
        parentContainerHeader.appendChild(maximizeBtn);

        var closeBtn = createButton("X", "background-color:red;width:30px;max-height:30px;min-height:30px;float:right;margin:0px;border:0px;padding:2px;", () => {this.hide();});
        parentContainerHeader.appendChild(closeBtn);

        this.#header = parentContainerHeader;

        this.container.appendChild(parentContainerHeader);
        this.dragElement(parentContainerHeader, this.container);
    }

    getSerializationMenuType() {
        return (this.constructor?.name || "menu").toLowerCase();
    }

    async buildSerializablePayload() {
        const visiblePages = [];
        const pages = this.getPages();
        for(let i = 0; i < pages.length; i++) {
            visiblePages.push(pages[i].style.display !== "none");
        }

        return {
            currentPageIndex: this.currentPageIndex,
            containerRect: {
                left: this.container?.style?.left || null,
                top: this.container?.style?.top || null,
                width: this.container?.style?.width || null,
                height: this.container?.style?.height || null,
                display: this.container?.style?.display || null
            },
            visiblePages,
            uiState: await MenuStateSerializer.captureUiState(this.container)
        };
    }

    applySerializedPayload(payload = {}) {
        if(payload.containerRect) {
            this.restorePosition(payload.containerRect);
        }

        if(Number.isInteger(payload.currentPageIndex)) {
            this.jumpToPage(payload.currentPageIndex);
        }

        if(Array.isArray(payload.uiState)) {
            MenuStateSerializer.applyUiState(this.container, payload.uiState);
        }
    }

    async serializeMenuState(options = {}) {
        if(typeof MenuStateSerializer === "undefined") {
            throw new Error("MenuStateSerializer is not available.");
        }

        const assets = {};
        const payload = {
            ...await this.buildSerializablePayload(),
            ...(options.payload || {})
        };

        if(typeof options.captureAssets === "function") {
            options.captureAssets(assets);
        }
        if(assets.__payload && typeof assets.__payload === "object") {
            Object.assign(payload, assets.__payload);
            delete assets.__payload;
        }

        return MenuStateSerializer.createEnvelope({
            menuType: this.getSerializationMenuType(),
            payload,
            assets,
            schemaVersion: options.schemaVersion
        });
    }

    async createSerializedStatePart(productNo, partIndex = 0, options = {}) {
        const envelope = await this.serializeMenuState(options);
        const serializedText = MenuStateSerializer.serializeEnvelopeToStorageText(envelope, options);

        await AddPart("No Cost Part", productNo);
        partIndex++;
        await setPartDescription(productNo, partIndex, "Code [Serialization]");
        await setPartNotes(productNo, partIndex, serializedText);
        await savePart(productNo, partIndex);
        return partIndex;
    }

    deserializeMenuState(envelope) {
        if(typeof MenuStateSerializer === "undefined") {
            throw new Error("MenuStateSerializer is not available.");
        }

        if(!envelope || envelope.menuType !== this.getSerializationMenuType()) {
            throw new Error("Menu type mismatch for restore.");
        }

        const validity = MenuStateSerializer.verifyEnvelopeIntegrity(envelope);
        if(!validity.valid) {
            throw new Error("Unable to restore state: " + validity.reason);
        }

        this.applySerializedPayload(envelope.payload || {});
        if(typeof this.onStateRestored === "function") {
            this.onStateRestored(envelope.payload || {}, envelope.assets || {});
        }
        return {missingAssets: this.reportMissingAssets(envelope)};
    }

    reportMissingAssets(envelope) {
        const missing = [];
        const assetRefs = envelope?.payload?.assetRefs;
        if(!Array.isArray(assetRefs)) return missing;

        for(let i = 0; i < assetRefs.length; i++) {
            const assetRef = assetRefs[i];
            if(!envelope.assets || !envelope.assets[assetRef]) {
                missing.push(assetRef);
            }
        }
        return missing;
    }

    dragElement(element, parent) {
        var pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
        if(element) {
            element.onmousedown = dragMouseDown;
        } else {
            alert("error");
        }

        function dragMouseDown(e) {
            e = e || window.event;

            pos3 = e.clientX;
            pos4 = e.clientY;

            document.onmouseup = closeDragElement;
            document.onmousemove = elementDrag;
        }

        function elementDrag(e) {
            e = e || window.event;
            e.preventDefault();

            pos1 = pos3 - e.clientX;
            pos2 = pos4 - e.clientY;
            pos3 = e.clientX;
            pos4 = e.clientY;

            parent.style.top = (parent.offsetTop - pos2) + "px";
            parent.style.left = (parent.offsetLeft - pos1) + "px";
        }

        function closeDragElement() {
            document.onmouseup = null;
            document.onmousemove = null;
        }
    }
}

var menuOpen;
var menu_Admin;
var menu_Find;
var menu_Area;
var menu_Lnm;
var menu_LED;
var menu_Lightbox;
var menu_Billboard;
var menu_ProductCompare;
var menu_Window;
var menu_Vehicle;
var menu_creditCardSurcharge;
var menu_3D;
var menu_PanelSigns;
var menu_Charts;
var menu_POS;
var menu_Travel;
var menu_OrderedVinyls;
var menu_Capral;
var menu_Saled;
var menu_Console;
/** The menu's icons: one line, one colour (24 x 24). Several are Lucide's (ISC licence, see MenuCard in LEDBuilder.js) */
const LHS_MENU_ICONS = {
    find: "M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z M21 21l-4.3-4.3",
    area: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M9 15l6-6 M11.5 9H15v3.5 M9 11.5V15h3.5",
    length: "M3 6v12 M21 6v12 M6.5 12h11 M9.5 9l-3 3 3 3 M14.5 9l3 3-3 3",
    led: "M3 9h18v6H3z M7.5 12h.01 M12 12h.01 M16.5 12h.01 M7.5 5V4 M12 5V3 M16.5 5V4 M7.5 20v-1 M12 21v-2 M16.5 20v-1",
    lightbox: "M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z M3.3 7l8.7 5 8.7-5 M12 22V12",
    billboard: "M4 4h16a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M7 14v7 M17 14v7",
    compare: "M12 3v18 M7 21h10 M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2 M16 16l3-8 3 8a5 5 0 0 1-6 0z M2 16l3-8 3 8a5 5 0 0 1-6 0z",
    window: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M12 3v18 M3 12h18",
    panelSigns: "M12 3 2.5 8 12 13l9.5-5z M2.5 12.5 12 17.5l9.5-5 M2.5 17 12 22l9.5-5",
    vehicles: "M19 17h2a1 1 0 0 0 1-1v-3a2 2 0 0 0-1.5-1.9L16 10l-2.7-3.3a2 2 0 0 0-1.5-.7H5.2a2 2 0 0 0-1.7 1L2.2 9.8A4 4 0 0 0 2 11.2V16a1 1 0 0 0 1 1h2 M9 17h6 M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M19 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
    surcharge: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M2 10h20",
    letters3D: "M2.5 20 8 6l5.5 14 M4.6 15h6.8 M8 6l5-2.5L18.5 17l-5 3",
    pos: "M5 3h9l3 13H2z M14 3h2l5.5 17 M4 16l-1 5 M15 16l1 5",
    travel: "M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
    capral: "M4 3h5v12h12v5H4z",
    saled: "M15 14c.2-1 .7-1.7 1.5-2.5A5.4 5.4 0 0 0 18 8.5a6 6 0 0 0-12 0c0 1 .2 2 1.5 3.5.7.7 1.3 1.5 1.5 2.5 M9 18h6 M10 22h4",
    console: "M4 17l6-5-6-5 M12 19h8",
    admin: "M3 6h11 M18 6h3 M3 18h3 M10 18h11 M18 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M10 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M3 12h5 M12 12h9 M12 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"
};

/** The icons on the left. Pointing at it slides it open over the page to show the names (Styles_Sales.css, .lhsMenu) */
async function initLHSMenu() {
    const container = document.createElement("nav");
    container.id = "LHSMenu";
    container.className = "lhsMenu";
    container.setAttribute("aria-label", "Tools");
    //it closes as soon as something is picked, or it would lie over the window that opens, until the mouse goes to another item or comes back
    let pickedItem = null;
    const setPickedItem = item => {
        pickedItem = item;
        container.toggleAttribute("data-picked", item !== null);
    };
    container.addEventListener("mouseleave", () => setPickedItem(null));
    container.addEventListener("mouseover", event => {
        const item = event.target.closest(".lhsMenuItem");
        if(pickedItem && item && item !== pickedItem) setPickedItem(null);
    });
    //the same for the keyboard. A click focuses its item too, but that mustn't keep it open
    container.addEventListener("focusin", event => container.toggleAttribute("data-open", event.target.matches(":focus-visible")));
    container.addEventListener("focusout", () => container.removeAttribute("data-open"));

    const windowHeight = "calc(100% - " + (QUOTE_HEADER_HEIGHT + 3) + "px)";

    menu_Admin = new AdminPanel("400px", "600px", "Admin", "Admin");
    menu_Find = new ProductFinder("400px", windowHeight, "ProductFinder", "Product Finder");
    menu_Area = new AreaMenu("400px", windowHeight, "Area", "Area");
    menu_Lnm = new LnmMenu("400px", windowHeight, "Lnm", "Linear Metre");
    menu_LED = new LEDMenu("1000px", windowHeight, "LED", "LEDs");
    menu_Lightbox = new LightboxMenu("1100px", windowHeight, "Lightbox", "Lightbox");
    menu_Billboard = new BillboardMenu("1200px", windowHeight, "Billboard", "Billboard");
    menu_ProductCompare = new ProductCompareMenu("800px", windowHeight, "Compare", "Compare");
    menu_Window = new WindowMenu("1600px", windowHeight, "Window", "Window");
    menu_Vehicle = new VehicleMenu("1600px", windowHeight, "Vehicle", "Vehicle");
    menu_creditCardSurcharge = new CreditSurchargeMenu("400px", windowHeight, "CreditSurchargeMenu", "Credit Card Surcharge");
    menu_3D = new Menu3D("900px", windowHeight, "3DLetterMenu", "3D Letters");
    menu_PanelSigns = new MenuPanelSigns("900px", windowHeight, "PanelSignsMenu", "Panel Signs");
    menu_Charts = new ChartMenu("900px", "700px", "ChartsMenu", "Charts");
    menu_POS = new MenuPOS("900px", windowHeight, "MenuPOS", "POS");
    menu_Travel = new MenuMap("1000px", windowHeight, "MenuMap", "Travel");
    //Ordered Vinyls is disabled: the Spandex shop it read from is no longer active (the class is kept in OrderedVinyls.js)
    //menu_OrderedVinyls = new OrderedVinyls("900px", windowHeight, "OrderedVinyls", "Ordered Vinyls");
    menu_Capral = new CapralMenu("1000px", windowHeight, "CapralMenu", "Capral");
    menu_Saled = new SaledProductsMenu("1000px", windowHeight, "SaledProductsMenu", "SA-LED Products");
    menu_Console = new ConsoleMenu("500px", windowHeight, "ConsoleMenu", "Console");

    addItem(LHS_MENU_ICONS.find, "Find", "finder");
    addItem(LHS_MENU_ICONS.area, "Area", "m2");
    addItem(LHS_MENU_ICONS.length, "Length", "lnm");
    addItem(LHS_MENU_ICONS.led, "LED", "LED");
    addItem(LHS_MENU_ICONS.lightbox, "Lightbox", "lightbox", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.billboard, "Billboard", "billboard", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.compare, "Compare", "compare", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.window, "Window", "window", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.panelSigns, "Panel Signs", "panel", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.vehicles, "Vehicles", "vehicle", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.surcharge, "Surcharge", "surcharge");
    addItem(LHS_MENU_ICONS.letters3D, "3D Letters", "3D", {unlockListenEvent: "loadedPredefinedParts"});
    addItem(LHS_MENU_ICONS.pos, "POS", "POS");
    const travelItem = addItem(LHS_MENU_ICONS.travel, "Travel", "Travel", {badgeType: "travelCoverage"});
    MenuMap.registerCoverageWarningIcon(travelItem.querySelector(".lhsMenuTravelWarning"));
    //addItem("https://github.com/Monshi10x/TamperScript/raw/main/Images/Icon-Roll.svg", "Ord. Vinyls", "OrderedVinyls"); (disabled, see above)
    addItem(LHS_MENU_ICONS.capral, "Capral", "Capral");
    addItem(LHS_MENU_ICONS.saled, "SA-LED", "Saled", {unlockListenEvent: "loadedPredefinedParts"});
    const consoleItem = addItem(LHS_MENU_ICONS.console, "Console", "console", {badgeType: "consoleErrors"});
    registerConsoleErrorBadge(consoleItem.querySelector(".lhsMenuBadge"));
    addItem(LHS_MENU_ICONS.admin, "Admin", "admin");

    function addItem(icon, text, openMenuName, {unlockListenEvent, badgeType} = {}) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "lhsMenuItem";
        item.dataset.selected = "false";
        item.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icon + '"/></svg><span class="lhsMenuName"></span>';
        item.querySelector(".lhsMenuName").textContent = text;
        item.addEventListener("click", event => {
            if(event.detail > 0) item.blur(); //clicked with the mouse: Enter would press it again, and some menus start afresh each time they're opened
            setPickedItem(item);
            openMenu(openMenuName);
            deselectSelectorBars();
            item.dataset.selected = "true";
        });

        if(badgeType === "consoleErrors") {
            const badge = document.createElement("span");
            badge.className = "lhsMenuBadge";
            badge.style.display = "none";
            item.appendChild(badge);
        }

        //yellow warning triangle, shown (pulsing) by MenuMap.coverageTick while the quote's travel is short
        if(badgeType === "travelCoverage") {
            const warningIcon = document.createElement("span");
            warningIcon.className = "lhsMenuTravelWarning";
            warningIcon.style.display = "none";
            warningIcon.innerHTML = '<svg viewBox="0 0 24 24">'
                + '<path d="M12 2 L23 21.5 H1 Z" fill="#ffd400" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/>'
                + '<rect x="10.9" y="8" width="2.2" height="7.5" rx="1" fill="#000"/>'
                + '<circle cx="12" cy="18.3" r="1.3" fill="#000"/></svg>';
            item.appendChild(warningIcon);
        }

        if(unlockListenEvent) {
            item.disabled = true;
            const loader = new Loader(item);
            document.addEventListener(unlockListenEvent, () => {
                item.disabled = false;
                loader.Delete();
            });
        }

        container.appendChild(item);
        return item;
    }

    document.body.appendChild(container);
}

function hideAllMenu() {
    menu_Admin.hide();
    menu_Find.hide();
    menu_Area.hide();
    menu_Lnm.hide();
    menu_LED.hide();
    menu_Lightbox.hide();
    menu_Billboard.hide();
    menu_ProductCompare.hide();
    menu_Window.hide();
    menu_Vehicle.hide();
    menu_creditCardSurcharge.hide();
    menu_3D.hide();
    menu_PanelSigns.hide();
    menu_Charts.hide();
    menu_POS.hide();
    menu_Travel.hide();
    menu_OrderedVinyls?.hide();//disabled: never created
    menu_Capral.hide();
    menu_Saled.hide();
    menu_Console.hide();
}

function openMenu(menu) {
    if(menuOpen != menu) {
        hideAllMenu();
        if(menu == "LED") {
            menu_LED.show();
        }
        if(menu == "lnm") {
            menu_Lnm.show();
        }
        if(menu == "m2") {
            menu_Area.show();
        }
        if(menu == "finder") {
            menu_Find.show();
        }
        if(menu == "admin") {
            menu_Admin.show();
        }
        if(menu == "lightbox") {
            menu_Lightbox.show();
        }
        if(menu == "billboard") {
            menu_Billboard.show();
        }
        if(menu == "compare") {
            menu_ProductCompare.show();
        }
        if(menu == "window") {
            menu_Window.show();
        }
        if(menu == "panel") {
            menu_PanelSigns.show();
        }
        if(menu == "vehicle") {
            menu_Vehicle.show();
        }
        if(menu == "surcharge") {
            menu_creditCardSurcharge.show();
        }
        if(menu == "3D") {
            menu_3D.show();
        }
        if(menu == "Charts") {
            menu_Charts.show();
        }
        if(menu == "POS") {
            menu_POS.show();
        }
        if(menu == "Travel") {
            menu_Travel.show();
        }
        //Ordered Vinyls is disabled (Spandex shop no longer active)
        //if(menu == "OrderedVinyls") {
        //    menu_OrderedVinyls.show();
        //}
        if(menu == "Capral") {
            menu_Capral.show();
        }
        if(menu == "Saled") {
            menu_Saled.show();
        }
        if(menu == "console") {
            menu_Console.show();
        }
    }
}

function deselectSelectorBars(isSubMenu) {
    if(!isSubMenu) {
        document.querySelectorAll(".lhsMenuItem").forEach(item => {item.dataset.selected = "false";});
    } else {
        var items2 = document.querySelectorAll("#selectorBar2");
        for(var i2 = 0; i2 < items2.length; i2++) {
            items2[i2].style.backgroundColor = "transparent";
        }
    }
}
