/**
 * The dark look of the component cards (Size, Sheet, Vinyl, Install...) in Panel Signs and 3D Letters, and of the small windows they open.
 * The cards go on building themselves as they always have: dress() only marks them and puts their Production, Install and Artwork sections in the Lightbox menu's cards.
 * Saved menus restore by each field's place in its card, so nothing may be put before or between a card's fields. New things go at the end of it.
 * Styles: .pc-*, .bm-* and .ts-section / .ts-box in Styles_Sales.css.
 */
class PartCard {
    /** what's written in capitals because it's an abbreviation */
    static #ABBREVIATIONS = new Set(["SVG", "LED", "ACM", "PVC", "HP", "RTA", "RHS", "3D", "2D", "UV", "CNC"]);
    /** some cards' colours are too dark to be seen here: card's colour -> the one shown */
    static get #COLOURS() {return {[COLOUR.Black]: "#9a9aa3", [COLOUR.DarkGrey]: "#b98a5a", [COLOUR.DarkBlue]: "#4d74ff"};}

    /** component's class name -> a MenuCard icon's name, or the inside of an svg (Lucide's, or drawn like them) */
    static #ICONS = {
        ProductDetails: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
        Size: '<rect x="8" y="3" width="13" height="13" rx="1"/><path d="M3 3v13M1.5 3h3M1.5 16h3M8 21h13M8 19.500v3M21 19.500v3"/>',
        SVGCutfile: '<circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 17A12 12 0 0 1 17 5"/>',
        Coil: '<circle cx="11" cy="11" r="8"/><circle cx="11" cy="11" r="4.5"/><circle cx="11" cy="11" r="1"/><path d="M11 19h11"/>',
        Sheet: '<path d="M7.5 4H22l-5.5 13H2zM2 17v3h14.500L22 7V4"/>',
        FrameSubscribable: "frame",
        LED: "light",
        Transformer: "power",
        Painting: "paint",
        PowdercoatSubscribable: '<path d="M3 6h10v5H3zM5 11l-1 9h4l1-9"/><path d="M17 8.500h.01M20.500 5.500h.01M20.500 8.500h.01M20.500 11.500h.01"/>',
        DirectPrint: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
        Vinyl: '<ellipse cx="6" cy="6.5" rx="3" ry="4"/><path d="M6 2.500h12c1.7 0 3 1.8 3 4V21H9V6.500M18 10.500H9"/>',
        Laminate: "layers",
        AppTaping: '<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="3"/><path d="M10 17.500h11l-1.5 2 1.5 2H10"/>',
        HandTrimming: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 12 12M20 4 8.1 15.900M14.8 14.8 20 20"/>',
        PrintMounting: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.100a2 2 0 0 0-2.8 0L6 21"/>',
        Finishing: '<rect width="20" height="15" x="2" y="4.5" rx="1.5"/><circle cx="6" cy="8.5" r="1"/><circle cx="18" cy="8.5" r="1"/><circle cx="6" cy="15.5" r="1"/><circle cx="18" cy="15.5" r="1"/>',
        ProductionSubscribable: "manufacture",
        ArtworkSubscribable: "artwork",
        InstallSubscribable: "install"
    };
    /** @param {string} className a component's */
    static iconHtml(className) {return ProductRing.iconHtml(PartCard.#ICONS[className]);}

    /** card's element -> {item, syncs} */
    static #cards = new WeakMap();
    static #frame = 0;

    /** Call straight after making a card, before anything is restored into it. @param {Material|Size|SVGCutfile|ProductDetails} item @returns the same item */
    static dress(item) {
        const card = item.container;
        card.classList.add("pc-card", "lb-form");
        card.style.setProperty("--pc-colour", PartCard.colourOf(item));
        item.typeLabel.previousElementSibling.title = "Product number. Press to put it in another product";

        const sections = [...card.querySelectorAll(".ts-box")].map(SubMenu.of);
        if(sections.length) MenuStateSerializer.keepPaths(card);
        const syncs = sections.flatMap(section => PartCard.#layOut(section, item));

        const summary = document.createElement("span");
        summary.className = "pc-summary";
        card.append(summary);
        card.insertAdjacentHTML("beforeend", PartCard.iconHtml(item.constructor.name));
        PartCard.#cards.set(card, {item, summary, syncs});
        //jQuery's, because the fields' arrows only fire jQuery events
        $(card).on("change keyup click", () => PartCard.refreshSoon());
        PartCard.refreshSoon();
        return item;
    }

    /**
     * What's always in a menu of cards: Cards or Map, how the cards are grouped, open / close all and the settings at the top, and the round Template button after the products
     * @param {LHSMenuWindow} menu a dark one
     * @param {{templates: object[], onTemplate: () => void, onViewMode: () => void, onOpenAll: () => void, onCloseAll: () => void, onSettings: () => void,
     *   classTypes: Function[], onAdd: (classType: Function, productNumber: number) => void, onDeleteProduct: (productNumber: number) => void}} options the last three are for the map
     * onAdd returns the new card.
     * @returns {{templates: TemplateRing, viewMode: [HTMLElement, HTMLSelectElement], showCards: () => void}} showCards = back to the Cards view, for when the menu closes
     */
    static addToolbar(menu, {templates, onTemplate, onViewMode, onOpenAll, onCloseAll, onSettings, classTypes, onAdd, onDeleteProduct}) {
        menu.container.classList.add("ts-lightboxmenu", "ts-buildmenu");
        const page = menu.getPage(0);
        page.classList.add("bm-page");
        const bar = document.createElement("div");
        bar.className = "bm-toolbar lb-form";
        page.append(bar);
        const viewMode = createDropdown_Infield("Group cards", 1, "", [createDropdownOption("Per Type", "Per Type"), createDropdownOption("Per Product", "Per Product"), createDropdownOption("Per Type2", "Per Type2")], () => onViewMode(), bar);
        bar.insertAdjacentHTML("beforeend", `<button type="button" class="ld-smallbtn">Open all</button><button type="button" class="ld-smallbtn">Close all</button>
            <button type="button" class="mc-iconbtn" title="Settings" aria-label="Settings">${MenuCard.iconHtml("sliders")}</button>`);
        bar.querySelectorAll(":scope > button").forEach((button, i) => button.addEventListener("click", [onOpenAll, onCloseAll, onSettings][i]));
        const map = new ComponentMap(menu, {classTypes, onAdd, onDeleteProduct});
        bar.after(map.element);
        const showCards = PartCard.#addViewSwitch(bar, page, map);
        const add = document.createElement("div");
        add.className = "bm-add";
        page.append(add);
        return {templates: new TemplateRing(add, templates, onTemplate), viewMode, showCards};
    }

    /** Cards or Map. A menu always opens on Cards (user rule). @returns {() => void} shows the cards */
    static #addViewSwitch(bar, page, map) {
        const box = document.createElement("div");
        box.className = "bm-views";
        box.setAttribute("role", "group");
        box.setAttribute("aria-label", "View");
        box.innerHTML = '<button type="button" class="ld-smallbtn">Cards</button><button type="button" class="ld-smallbtn" title="How the cards are joined, and to join or separate them">Map</button>';
        bar.prepend(box);
        const set = isMap => {
            page.classList.toggle("bm-mapview", isMap);
            [...box.children].forEach((button, i) => button.setAttribute("aria-pressed", String(!!i === isMap)));
            map.isOn = isMap;
        };
        [...box.children].forEach((button, i) => button.addEventListener("click", () => set(!!i)));
        set(false);
        //its size is only known once the menu is on the page, and it changes with the window
        new ResizeObserver(() => map.onResize()).observe(map.element);
        return () => set(false);
    }

    /**
     * What goes in a product's heading: the list of components to add, and its delete button
     * @param {Function[]} classTypes
     * @param {{onAdd: (classType: Function) => void, onDelete: () => void}} options
     * @returns {HTMLElement[]}
     */
    static productButtons(classTypes, {onAdd, onDelete}) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "pc-delete";
        remove.title = "Take this product out of the menu";
        remove.setAttribute("aria-label", remove.title);
        remove.addEventListener("click", onDelete);
        const list = new TDropdown({
            label: "Add component",
            options: classTypes.map(({name, DISPLAY_NAME}) => ({label: PartCard.sentence(DISPLAY_NAME), value: name, icon: PartCard.iconHtml(name)})),
            onChange: (name) => {
                if(!name) return;
                onAdd(classTypes.find(classType => classType.name === name));
                //so the same one can be picked again
                list.setValue("");
            }
        });
        return [remove, list.wrapper];
    }

    /** the card's name as it's shown: "SVG cutfile" for "SVG CUTFILE" */
    static nameOf(item) {return PartCard.sentence(item.typeLabel?.textContent || item.Type);}

    static sentence(text) {
        const words = String(text).split(" ").map(word => PartCard.#ABBREVIATIONS.has(word) || !/^([^a-z]+|[A-Z][a-z]+)$/.test(word) ? word : word.toLowerCase()).join(" ");
        return words.charAt(0).toUpperCase() + words.slice(1);
    }

    static colourOf(item) {return PartCard.#COLOURS[item.backgroundColor] ?? item.backgroundColor;}

    /** brings every card's name, summary and switches up to date, once whatever is going on has finished */
    static refreshSoon() {
        PartCard.#frame ||= requestAnimationFrame(() => {
            PartCard.#frame = 0;
            document.querySelectorAll(".ts-darkmenu .pc-card").forEach(card => PartCard.#refresh(card));
            ComponentMap.refreshAll();
        });
    }

    static #refresh(card) {
        const {item, summary, syncs} = PartCard.#cards.get(card);
        const name = PartCard.nameOf(item), label = item.typeLabel;
        if(label.dataset.name !== name) label.dataset.name = name;
        syncs.forEach(sync => sync());
        const parts = item.cardSummary ?? PartCard.#summaryOf(card), text = parts.map(part => part.textContent ?? part).join(" · ");
        if(summary.title === text) return;
        summary.title = text;
        summary.replaceChildren(...parts.flatMap((part, i) => i ? [" · ", part] : [part]));
    }

    /**
     * What the card uses, so that a closed one can still be read: its material, or else its time, in its work card's own words ("Time not entered" is red there)
     * @returns {(string|HTMLElement)[]}
     */
    static #summaryOf(card) {
        const material = card.querySelector(".ts-sectionbody > div > p:first-child + div:has(+ button)");
        if(material) return [material.textContent.trim()];
        const parts = [...card.querySelectorAll(".pc-work .mc-card:not(.mc-excluded) .mc-summary > span")];
        if(!parts.length && card.querySelector(".pc-work .mc-excluded")) return ["Not included"];
        return parts.map(part => part.cloneNode(true));
    }

    /**
     * What a card is and uses, in a few words, for its node in the map
     * @returns {(string|HTMLElement)[]}
     */
    static describe(item) {
        const missing = text => {
            const span = document.createElement("span");
            span.className = "cm-missing";
            span.textContent = text;
            return span;
        };
        const copies = item.qty === 1 ? [] : ["x" + item.qty];
        if(item instanceof ProductDetails) return [item.productName[1].value.trim() || "No name yet", ...copies];
        if(item instanceof Size) return item.width && item.height ? [item.width + " × " + item.height + " mm", ...copies] : [missing("Size not entered")];
        if(item instanceof SVGCutfile) {
            const shapes = item.getNumberOfShapes().outerPaths, size = item.DATA_FOR_SUBSCRIBERS.data?.[0]?.overallSize;
            return shapes ? [Math.round(size?.width || 0) + " × " + Math.round(size?.height || 0) + " mm", shapes + (shapes === 1 ? " shape" : " shapes"), ...copies] : [missing("No artwork yet")];
        }
        //without the parts of its name that every one of them has: "ACM · 2440x1220x3x0.21 Primer/Primer"
        const parts = (item.cardSummary ?? PartCard.#summaryOf(item.container)).map(part => typeof part !== "string" ? part.classList.contains("mc-missing") ? missing(part.textContent) : part
            : part.replace(/ - \((sqm|perimeter|lnm|ea)\) - /i, " · ").replace(/^(Vinyl|Laminate|Tape|Coil|LED Module) - /, "").replace(/ \([^()]*\)$/, ""));
        if(item instanceof LED || item instanceof Transformer) parts.unshift("x" + item.qty);
        if(getComputedStyle(item.container.querySelector(".pc-needs")).display !== "none") parts.unshift(missing("Needs your input"));
        return parts;
    }

    /** Puts a section in the other menus' kind of card. @returns {(() => void)[]} what keeps its heading right */
    static #layOut(section, item) {
        const element = section.container.container, isHidden = element.style.display === "none", box = element.closest(".ts-section");
        const isAsked = item instanceof ProductionSubscribable || item instanceof InstallSubscribable || item instanceof ArtworkSubscribable;
        let card, syncs;
        if(section instanceof Install) {
            const hasRates = WorkCards.prepareInstall(section);
            ({card, syncs} = WorkCards.installCard(section, hasRates));
        } else if(section instanceof Artwork) {
            ({card, syncs} = WorkCards.artworkCard(section));
        } else if(section instanceof Production) {
            section.removeModifiers();
            ({card, syncs} = WorkCards.productionCard(section, {title: PartCard.#titleOf(section), isTimeNeeded: isAsked}));
            const title = card.querySelector(".mc-name > h3");
            //the name can come from the cards it takes its sizes from
            syncs.push(() => {
                const text = PartCard.#titleOf(section);
                if(title.textContent !== text) title.textContent = text;
            });
        } else {
            //CNC Router, CNC Laser and Supplier: only the heading changes
            const body = section.contentContainer;
            card = MenuCard.fromSubMenu(section, PartCard.#titleOf(section), "sliders");
            card.querySelector(".mc-body").append(body);
            body.hidden = false;
            syncs = [];
        }
        if(isHidden) card.style.display = "none";
        card.classList.add("pc-workcard");
        //one on its own doesn't need the section's name as well
        if(box && box.querySelectorAll(".ts-box, .pc-workcard").length === 1) box.classList.add("pc-work");
        return syncs;
    }

    static #titleOf(section) {return PartCard.sentence(section.header.textContent);}

    /**
     * Gives a small window the menus' dark look, and stops Enter in it from reaching Corebridge, whose own Enter moves the quote on a step
     * @param {Modal} modal
     * @param {{width?: number, height?: number}} [size] in px, the most it needs
     * @returns {Modal} the same one
     */
    static darkModal(modal, {width, height} = {}) {
        modal.container.classList.add("ts-darkmenu", "ts-lightboxmenu", "pc-modal");
        modal.getBodyElement().classList.add("lb-form");
        if(width) {
            modal.container.style.width = "min(" + width + "px, calc(100% - 40px))";
            modal.container.style.height = height + "px";
            modal.container.style.minHeight = "0px";
        }
        modal.modalOpaqueBackground.addEventListener("keydown", event => {
            if(event.key === "Enter") event.stopPropagation();
        });
        return modal;
    }
}

/** Template, after the products in Panel Signs and 3D Letters: a ring of the ready-made products, like Add below the quote's own products. It only opens on a hold (user rule). */
class TemplateRing extends ProductRing {
    #templates;
    #onPick;
    /** the last one picked */
    value = "";

    /**
     * @param {HTMLElement} parent
     * @param {{name: string, img: string, label: string, icon?: string, symbol?: string}[]} templates clockwise from the top. label = its short name, in two lines at most
     * @param {() => void} onPick value is the one picked
     */
    constructor(parent, templates, onPick) {
        super(parent, {label: "Template", face: "<b>+</b>", tip: "Hold: add a ready-made product"});
        this.#templates = templates;
        this.#onPick = onPick;
    }

    getChoices() {
        return this.#templates.map(({name, img, label, icon, symbol}) => ({label, icon, symbol, tip: name, picture: {src: img, name}, press: () => {
            this.value = name;
            this.#onPick();
        }}));
    }

    open() {
        super.open();
        //not before the mouse is let go: moving the ring under it would pick something
        window.addEventListener("pointerup", () => setTimeout(() => this.#showWhole()), {once: true});
    }

    /** scrolls the menu so that none of the ring is cut off */
    #showWhole() {
        const ring = this.footer.querySelector(".addRingMenu"), page = this.footer.closest(".ld-page");
        if(!ring) return;
        const REACH = 142, {top} = ring.getBoundingClientRect(), view = page.getBoundingClientRect();
        if(top + REACH > view.bottom) page.scrollBy({top: top + REACH - view.bottom, behavior: "smooth"});
        else if(top - REACH < view.top) page.scrollBy({top: top - REACH - view.top, behavior: "smooth"});
    }
}
