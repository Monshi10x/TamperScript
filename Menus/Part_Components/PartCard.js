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
        PartCard.#cards.set(card, {item, summary, syncs});
        //jQuery's, because the fields' arrows only fire jQuery events
        $(card).on("change keyup click", () => PartCard.refreshSoon());
        PartCard.refreshSoon();
        return item;
    }

    /**
     * The top of a menu of cards: its title, the template picker, how the cards are grouped, open / close all and the settings
     * @param {LHSMenuWindow} menu a dark one
     * @param {{title: string, templates: [string, string][], onTemplate: () => void, onViewMode: () => void, onOpenAll: () => void, onCloseAll: () => void, onSettings: () => void}} options
     * @returns {{templates: TCardPicker, viewMode: [HTMLElement, HTMLSelectElement]}}
     */
    static addToolbar(menu, {title, templates, onTemplate, onViewMode, onOpenAll, onCloseAll, onSettings}) {
        menu.container.classList.add("ts-lightboxmenu", "ts-buildmenu");
        const page = menu.getPage(0);
        page.classList.add("bm-page");
        const heading = document.createElement("div");
        heading.className = "ld-pageheader bm-heading";
        heading.innerHTML = `<div><div class="ld-breadcrumb">Quick Price / ${title}</div><h1>${title}</h1></div>
            <button type="button" class="ld-smallbtn">Open all</button><button type="button" class="ld-smallbtn">Close all</button>
            <button type="button" class="mc-iconbtn" title="Settings" aria-label="Settings">${MenuCard.iconHtml("sliders")}</button>`;
        heading.querySelectorAll("button").forEach((button, i) => button.addEventListener("click", [onOpenAll, onCloseAll, onSettings][i]));
        const row = document.createElement("div");
        row.className = "bm-toolbar lb-form";
        page.append(heading, row);
        const picker = new TCardPicker({label: "Add a template", options: templates, parent: row, isDark: true, hasPictures: true, onChange: () => onTemplate()});
        const viewMode = createDropdown_Infield("Group cards", 1, "", [createDropdownOption("Per Type", "Per Type"), createDropdownOption("Per Product", "Per Product"), createDropdownOption("Per Type2", "Per Type2")], () => onViewMode(), row);
        return {templates: picker, viewMode};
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
            options: classTypes.map(({name, DISPLAY_NAME}) => ({label: PartCard.sentence(DISPLAY_NAME), value: name})),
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
        });
    }

    static #refresh(card) {
        const {item, summary, syncs} = PartCard.#cards.get(card);
        const name = PartCard.nameOf(item), label = item.typeLabel;
        if(label.dataset.name !== name) label.dataset.name = name;
        syncs.forEach(sync => sync());
        const {text, isMissing} = PartCard.#summaryOf(card, item);
        if(summary.dataset.text === text) return;
        summary.dataset.text = summary.title = text;
        summary.replaceChildren(text);
        summary.classList.toggle("mc-missing", !!isMissing);
        if(isMissing) summary.insertAdjacentHTML("afterbegin", '<i class="mc-ripple" aria-hidden="true"></i>');
    }

    /** What the card uses, so that a closed one can still be read: its material, or else its time. A time that has to be typed in and hasn't been is red, as in the other menus */
    static #summaryOf(card, item) {
        const material = card.querySelector(".ts-sectionbody > div > p:first-child + div:has(+ button)");
        if(material) return {text: material.textContent.trim()};
        const parts = [...card.querySelectorAll(".pc-work .mc-card:not(.mc-excluded) .mc-summary > span")];
        if(!parts.length && card.querySelector(".pc-work .mc-excluded")) return {text: "Not included"};
        return {text: parts.map(({textContent}) => textContent).join(" · "), isMissing: parts.some(part => part.classList.contains("mc-missing"))};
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
