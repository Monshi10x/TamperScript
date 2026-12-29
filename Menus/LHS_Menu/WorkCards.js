/**
 * The Production (or Welding production), Installation and Artwork cards of a dark menu (Lightbox, Billboard, Vehicle): a time row each, with the rest behind Advanced.
 * productionCard, installCard and artworkCard make one card each (Panel Signs and 3D Letters, through PartCard).
 * A menu that only has an install uses prepareInstall and installCard (Window), and one that only has a rate uses rateButtons (Travel).
 * Make it before MenuStateSerializer.keepPaths, and call layOut after: that moves the Production, Install and Artwork sections' own fields into the cards.
 * Styles: .mc-*, .lb-crew* and .lb-lookup in Styles_Sales.css.
 */
class WorkCards {
    /** the install rates offered. value = Corebridge's name for it */
    static get RATES() {
        return [
            {value: InstallLookup["1P $135"], text: "1 person, $135/h", people: 1, price: "$135/h"},
            {value: InstallLookup["2P $270"], text: "2 people, $270/h", people: 2, price: "$270/h"}
        ];
    }

    /** the same two for travel. @param {HTMLSelectElement} dropdown of Corebridge's travel rates. @returns {object[]|null} null if it hasn't got them both */
    static travelRates(dropdown) {
        const names = [...dropdown.options].map(option => option.value);
        const rates = WorkCards.RATES.map(rate => ({...rate, value: Install.findSameRate(rate.value, names)}));
        if(rates.every(({value}) => value)) return rates;
        console.warn("Travel rates not in Corebridge: " + rates.filter(({value}) => !value).map(({text}) => text).join(", "));
        return null;
    }

    #production;
    #install;
    #artwork;
    #hasRates;

    /** @param {{production: Production, install: Install, artwork: Artwork}} sections */
    constructor({production, install, artwork}) {
        this.#production = production;
        this.#install = install;
        this.#artwork = artwork;
        production.removeModifiers();
        this.#hasRates = WorkCards.prepareInstall(install);
    }

    /** Offers only our two rates, and starts it at no time. Call it before installCard. @returns {boolean} false if Corebridge hasn't got both rates: every rate is offered then */
    static prepareInstall(install) {
        //its constructor's Quick Lookup leaves 30 minutes in it
        install.installMinutes = 0;
        return install.limitInstallRates(WorkCards.RATES);
    }

    /**
     * @param {string} each what the times are for: "box", "sign"
     * @param {{production?: {title: string, what: string, icon: string}}} [options] what the first card is called
     * @returns {{cards: HTMLElement[], steps: object[], syncs: ((options?: {openIfChanged?: boolean}) => void)[]}} steps = the three cards' MenuGuide steps;
     *   syncs = their summaries and Advanced buttons
     */
    layOut(each, {production: {title, what, icon} = {title: "Welding production", what: "Welding", icon: "welding"}} = {}) {
        const production = this.#production, install = this.#install, artwork = this.#artwork;
        const {card: weldCard, times: weldTimes, syncs: weldSyncs} = WorkCards.productionCard(production, {title, what, icon});
        const {card: installCard, fields: installFields, syncs: installSyncs} = WorkCards.installCard(install, this.#hasRates);
        const {card: artCard, times: artTimes, syncs: artSyncs} = WorkCards.artworkCard(artwork);

        const switchOf = (card) => card.querySelector(".mc-switch");
        const timeProblem = (subMenu) => subMenu.required && !subMenu.isOutsourced && WorkCards.#timeOf(subMenu).isMissing ? "Enter a time, switch it to Excluded, or skip this step." : null;
        return {
            cards: [weldCard, installCard, artCard],
            steps: [
                {title: what + " time", hint: "For one " + each + ".", icon, fields: [weldTimes], switchButton: switchOf(weldCard), problem: () => timeProblem(production)},
                {title: "Installation", hint: "Who's going, and for how long.", icon: "install", fields: installFields, switchButton: switchOf(installCard), problem: () => timeProblem(install)},
                {title: "Artwork time", icon: "artwork", fields: [artTimes], switchButton: switchOf(artCard), problem: () => timeProblem(artwork)}
            ],
            syncs: [...weldSyncs, ...artSyncs, ...installSyncs]
        };
    }

    /**
     * A Production section as a card: a time row, with the rest behind Advanced.
     * @param {Production} production
     * @param {{title: string, what?: string, icon?: string, isTimeNeeded?: boolean}} options isTimeNeeded = false: no red warning while there's no time, because it's worked out
     * @returns {{card: HTMLElement, times: HTMLElement, syncs: ((options?: {openIfChanged?: boolean}) => void)[]}}
     */
    static productionCard(production, {title, what = title, icon = "manufacture", isTimeNeeded = true}) {
        const card = MenuCard.fromSubMenu(production, title, icon);
        const times = MenuCard.timeRow(production.timeFields, what);
        card.querySelector(".mc-body").append(times);
        card.classList.add("lb-card");
        production.advanced.fields.filter(field => field.querySelector("p").textContent === "Total or Each").forEach(field => WorkCards.#relabel(field, "Total or each"));
        return {card, times, syncs: [
            MenuCard.addAdvanced(card, production.advanced),
            MenuCard.addSummary(card, () => {
                const time = WorkCards.#timeOf(production);
                return [time.isMissing && !isTimeNeeded ? {text: "No time yet"} : time];
            })
        ]};
    }

    /** An Artwork section as a card. @param {Artwork} artwork @returns the same as productionCard */
    static artworkCard(artwork) {
        const card = MenuCard.fromSubMenu(artwork, "Artwork", "artwork");
        card.classList.add("lb-card");
        const times = MenuCard.timeRow(artwork.timeFields, "Artwork");
        card.querySelector(".mc-body").append(times);
        WorkCards.#relabel(artwork.advanced.fields[0], "Create in new product");
        return {card, times, syncs: [MenuCard.addAdvanced(card, artwork.advanced), MenuCard.addSummary(card, () => [WorkCards.#timeOf(artwork)])]};
    }

    static #relabel(field, text) {field.querySelector("p").textContent = text;}
    static #timeOf(subMenu) {return MenuCard.timeSummary(...subMenu.timeFields.map(([, input]) => input.value));}

    /**
     * An Install section as the Installation card: who's going as two buttons, the times beside them, Quick Lookup under them and the rest behind Advanced.
     * @param {Install} install
     * @param {boolean} hasRates from prepareInstall
     * @returns {{card: HTMLElement, fields: HTMLElement[], syncs: ((options?: {openIfChanged?: boolean}) => void)[]}}
     */
    static installCard(install, hasRates) {
        const installCard = MenuCard.fromSubMenu(install, "Installation", "install");
        installCard.classList.add("lb-card");
        const {rate, timeBox, quickLookup, quickLookupBox, outsourceCost, outsourceMarkup} = install.layoutFields;
        const times = MenuCard.timeRow(install.timeFields, "Installation");
        const crew = hasRates ? WorkCards.rateButtons(rate, WorkCards.RATES, "Installers and hourly rate") : null;
        if(crew) times.prepend(crew.buttons);
        times.classList.toggle("lb-crewtimes", !!crew);
        //these boxes' own headings (heading, arrow, content) aren't needed: the card's is enough
        [timeBox, quickLookupBox].forEach(([box, content]) => {
            box.replaceChildren(content);
            [box, content].forEach(element => {
                element.removeAttribute("style");
                element.removeAttribute("class");
            });
        });
        //the tick and what it fills in, in a box of their own
        const lookup = document.createElement("div");
        lookup.className = "lb-lookup";
        timeBox[1].replaceChildren(...[rate[0], crew?.note, times, lookup].filter(Boolean));
        quickLookupBox[1].className = "lb-row lb-two";
        //holds the tick box's place: the size list is rebuilt whenever the type changes, and is saved by its place
        const placeHolder = document.createElement("div");
        placeHolder.style.display = "none";
        quickLookup[0].before(placeHolder);
        lookup.append(quickLookup[0], quickLookupBox[0]);
        const outsourceRow = document.createElement("div");
        outsourceRow.className = "lb-row lb-two";
        outsourceRow.append(outsourceCost[0], outsourceMarkup[0]);
        installCard.querySelector(".mc-body").append(timeBox[0], outsourceRow);
        WorkCards.#relabel(install.advanced.fields[1], "Total or each");
        WorkCards.#relabel(install.advanced.fields[2], "Is outsourced");

        const crewText = () => {
            const people = WorkCards.RATES.find(({value}) => value === install.installRate)?.people;
            return people ? people + (people === 1 ? " person" : " people") : install.installRate;
        };
        return {
            card: installCard,
            fields: [timeBox[0], outsourceRow],
            syncs: [
                MenuCard.addAdvanced(installCard, install.advanced),
                MenuCard.addSummary(installCard, () => install.isOutsourced ? [{text: "Outsourced"}] : [WorkCards.#timeOf(install), {text: crewText()}]),
                ...(crew ? [crew.sync] : [])
            ]
        };
    }

    /**
     * A button per rate in place of a dropdown, which stays the field that's read and saved. A menu saved at another rate keeps it, and a note says which
     * @param {[HTMLElement, HTMLSelectElement]} field createDropdown_Infield's
     * @param {object[]} rates RATES, or travelRates
     * @param {string} label read out for the pair of them
     * @returns {{buttons: HTMLElement, note: HTMLElement, sync: () => void}}
     */
    static rateButtons([container, dropdown], rates, label) {
        container.classList.add("mc-source");
        const buttons = document.createElement("div"), note = document.createElement("small");
        buttons.className = "lb-crew";
        buttons.setAttribute("role", "group");
        buttons.setAttribute("aria-label", label);
        note.className = "lb-note";
        rates.forEach(({value, text, people, price}) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "lb-crewbtn";
            button.dataset.rate = value;
            button.title = text;
            button.setAttribute("aria-label", text);
            button.innerHTML = "<span>" + MenuCard.iconHtml("person").repeat(people) + "</span><strong>" + price + "</strong>";
            button.addEventListener("click", () => dropdownSetSelectedValue(dropdown, value));
            buttons.append(button);
        });
        const sync = () => {
            [...buttons.children].forEach(button => button.setAttribute("aria-pressed", String(button.dataset.rate === dropdown.value)));
            const isOther = !rates.some(({value}) => value === dropdown.value);
            note.hidden = !isOther;
            note.textContent = isOther ? "Saved at another rate: " + dropdown.value : "";
        };
        $(dropdown).on("change", sync);
        sync();
        return {buttons, note, sync};
    }
}
