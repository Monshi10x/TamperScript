/**
 * The Welding production, Installation and Artwork cards of a dark menu (Lightbox, Billboard): a time row each, with the rest behind Advanced.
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

    #production;
    #install;
    #artwork;
    #rates;
    #hasRates;

    /** @param {{production: Production, install: Install, artwork: Artwork}} sections */
    constructor({production, install, artwork}) {
        this.#production = production;
        this.#install = install;
        this.#artwork = artwork;
        this.#rates = WorkCards.RATES;
        production.removeModifiers();
        this.#hasRates = install.limitInstallRates(this.#rates);
        //its constructor's Quick Lookup leaves 30 minutes in it
        install.installMinutes = 0;
    }

    /**
     * @param {string} each what the times are for: "box", "sign"
     * @returns {{cards: HTMLElement[], steps: object[], syncs: ((options?: {openIfChanged?: boolean}) => void)[]}} steps = the three cards' MenuGuide steps;
     *   syncs = their summaries and Advanced buttons
     */
    layOut(each) {
        const production = this.#production, install = this.#install, artwork = this.#artwork;
        const weldCard = MenuCard.fromSubMenu(production, "Welding production", "welding");
        const weldTimes = MenuCard.timeRow(production.timeFields, "Welding");
        weldCard.querySelector(".mc-body").append(weldTimes);

        const installCard = MenuCard.fromSubMenu(install, "Installation", "install");
        const {rate, timeBox, quickLookup, quickLookupBox, outsourceCost, outsourceMarkup} = install.layoutFields;
        const times = MenuCard.timeRow(install.timeFields, "Installation");
        const crew = this.#hasRates ? this.#crewButtons(rate) : null;
        if(crew) times.prepend(crew.buttons);
        times.classList.toggle("lb-crewtimes", !!crew);
        //these boxes' own headings (heading, arrow, content) aren't needed: the card's is enough
        [timeBox, quickLookupBox].forEach(([box, content]) => {
            box.replaceChildren(content);
            [box, content].forEach(element => element.removeAttribute("style"));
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

        const artCard = MenuCard.fromSubMenu(artwork, "Artwork", "artwork");
        [weldCard, installCard, artCard].forEach(card => card.classList.add("lb-card"));
        const artTimes = MenuCard.timeRow(artwork.timeFields, "Artwork");
        artCard.querySelector(".mc-body").append(artTimes);

        const relabel = (field, text) => {field.querySelector("p").textContent = text;};
        [...production.advanced.fields, ...install.advanced.fields].filter(field => field.querySelector("p").textContent === "Total or Each").forEach(field => relabel(field, "Total or each"));
        relabel(install.advanced.fields[2], "Is outsourced");
        relabel(artwork.advanced.fields[0], "Create in new product");

        const timeOf = (subMenu) => MenuCard.timeSummary(...subMenu.timeFields.map(([, input]) => input.value));
        const switchOf = (card) => card.querySelector(".mc-switch");
        const timeProblem = (subMenu) => subMenu.required && !subMenu.isOutsourced && timeOf(subMenu).isMissing ? "Enter a time, switch it to Excluded, or skip this step." : null;
        return {
            cards: [weldCard, installCard, artCard],
            steps: [
                {title: "Welding time", hint: "For one " + each + ".", icon: "welding", fields: [weldTimes], switchButton: switchOf(weldCard), problem: () => timeProblem(production)},
                {title: "Installation", hint: "Who's going, and for how long.", icon: "install", fields: [timeBox[0], outsourceRow], switchButton: switchOf(installCard), problem: () => timeProblem(install)},
                {title: "Artwork time", icon: "artwork", fields: [artTimes], switchButton: switchOf(artCard), problem: () => timeProblem(artwork)}
            ],
            syncs: [
                MenuCard.addAdvanced(weldCard, production.advanced),
                MenuCard.addAdvanced(installCard, install.advanced),
                MenuCard.addAdvanced(artCard, artwork.advanced),
                MenuCard.addSummary(weldCard, () => [timeOf(production)]),
                MenuCard.addSummary(installCard, () => install.isOutsourced ? [{text: "Outsourced"}] : [timeOf(install), {text: this.#crewText()}]),
                MenuCard.addSummary(artCard, () => [timeOf(artwork)]),
                ...(crew ? [crew.sync] : [])
            ]
        };
    }

    #crewText() {
        const people = this.#rates.find(({value}) => value === this.#install.installRate)?.people;
        return people ? people + (people === 1 ? " person" : " people") : this.#install.installRate;
    }

    /** A button per install rate in place of the dropdown, which stays the field that's read and saved. A menu saved at another rate keeps it, and a note says which */
    #crewButtons([container, dropdown]) {
        container.classList.add("mc-source");
        const buttons = document.createElement("div"), note = document.createElement("small");
        buttons.className = "lb-crew";
        buttons.setAttribute("role", "group");
        buttons.setAttribute("aria-label", "Installers and hourly rate");
        note.className = "lb-note";
        this.#rates.forEach(({value, text, people, price}) => {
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
            const isOther = !this.#rates.some(({value}) => value === dropdown.value);
            note.hidden = !isOther;
            note.textContent = isOther ? "Saved at another rate: " + dropdown.value : "";
        };
        $(dropdown).on("change", sync);
        sync();
        return {buttons, note, sync};
    }
}
