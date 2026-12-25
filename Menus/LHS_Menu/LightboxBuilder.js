/**
 * Dark style: .ts-darkmenu + .ts-lightboxmenu in Styles_Sales.css restyle the standard fields in place.
 * Saved menu states restore most fields by DOM path. show() still builds the fields in their original order and nesting (c1 to c4, then
 * the sub menus), records those paths (MenuStateSerializer.keepPaths), and only then moves the fields into the cards on screen
 * (layOutCards). So change the look in layOutCards, and add new fields last in their box in the original build.
 */
class LightboxMenu extends LHSMenuWindow {
    /** spray colours as drawn; Custom Colour and unpainted boxes use the drawing's plain grey */
    static #SPRAY_COLOURS = [["White", "#ffffff"],
    ["Black", "#000000"],
    ["Silver", "#c0c0c0"],
    ["Charcoal", "#444444"],
    ["Monument", "#3b3b3b"],
    ["Red", "#ff0000"],
    ["Blue", "#003cff"],
    ["Green", "#0b8a28"],
    ["Yellow", "#f5e642"],
    ["Custom Colour", "linear-gradient(90deg, rgba(255,0,0,1) 0%, rgba(255,248,0,1) 18%, rgba(0,255,29,1) 35%, rgba(0,231,240,1) 52%, rgba(0,13,245,1) 69%, rgba(248,0,242,1) 85%, rgba(255,0,0,1) 100%)"]];

    /** SA-LED's SA2398 */
    static #DEFAULT_LED = {code: "SA2398", watt: "1.08", colour: "6500K", voltage: "24"};

    /** typed-in colours that can be drawn: the Colorbond range, roughly as on screen */
    static #COLORBOND = {
        "surfmist": "#e4e2d5", "classic cream": "#e9dcb8", "paperbark": "#cabfa4", "evening haze": "#c5c2aa", "shale grey": "#bdbfba", "dune": "#b1ada3",
        "cove": "#a59f8a", "windspray": "#888b8a", "bluegum": "#969799", "pale eucalypt": "#7c846a", "gully": "#857e73", "wallaby": "#7f7c78", "jasper": "#6c6153",
        "mangrove": "#737562", "basalt": "#6d6c6e", "woodland grey": "#4b4c46", "ironstone": "#3e434c", "deep ocean": "#364152", "cottage green": "#304c3c",
        "manor red": "#5e1d0e", "night sky": "#000000", "dover white": "#f9fbf1", "southerly": "#d2d1cb"
    };

    /** the #rrggbb of a spray colour: one on the list, a Colorbond name, a hex code or a web colour name; null if it can't be told */
    static #sprayHex(name) {
        const known = LightboxMenu.#SPRAY_COLOURS.find(([listed]) => listed === name)?.[1];
        if(known) return known.startsWith("#") ? known : null;
        const text = String(name ?? "").toLowerCase().replace("colorbond", "").replace("®", "").trim();
        const colorbond = Object.keys(LightboxMenu.#COLORBOND).find(listed => text.includes(listed));
        if(colorbond) return LightboxMenu.#COLORBOND[colorbond];
        const hex = text.match(/#[0-9a-f]{6}\b/)?.[0];
        if(hex) return hex;
        const webName = text.replace(/\s+/g, "");
        if(!/^[a-z]+$/.test(webName) || !CSS.supports("color", webName)) return null;
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.fillStyle = webName;
        return ctx.fillStyle.startsWith("#") ? ctx.fillStyle : null;
    }

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.container.classList.add("ts-darkmenu", "ts-lightboxmenu");
        this.header.classList.add("ld-head");
        this.addPages(1);
        this.getPage(0).classList.add("lb-page");
        this.footer.classList.add("ld-actions");
        this._beacon = new MissingBeacon(this, this.getPage(0));
    }

    getSerializationMenuType() {
        return "lightbox";
    }

    applySerializedPayload(payload = {}) {
        this._isRestoring = true;
        try {
            super.applySerializedPayload(payload);
        } finally {
            this._isRestoring = false;
        }
    }

    onStateRestored(payload = {}, assets = {}) {
        this._restoreOldFields?.(payload.uiState ?? []);
        if(payload.lightboxState && this._lightboxFields) {
            if(Number.isInteger(payload.lightboxState.boxDepthSelectedIndex)) {
                this._lightboxFields.boxDepth[1].selectedIndex = payload.lightboxState.boxDepthSelectedIndex;
                $(this._lightboxFields.boxDepth[1]).change();
            } else if(payload.lightboxState.boxDepth !== undefined) {
                dropdownSetSelectedValue(this._lightboxFields.boxDepth[1], payload.lightboxState.boxDepth);
            }
            //after the depth, which decides the face types on offer
            if(payload.lightboxState.faceType !== undefined) {
                $(this._lightboxFields.faceType[1]).val(payload.lightboxState.faceType).change();
            }
            if(payload.lightboxState.sprayColour !== undefined) {
                dropdownInfieldIconsSearchSetSelected(this._lightboxFields.sprayColour, payload.lightboxState.sprayColour, false, true);
            }
        }
        if(payload.productionState && this._lightboxProduction?.applySerializedState) {
            this._lightboxProduction.applySerializedState(payload.productionState);
        }
        if(payload.installState && this._lightboxInstall?.applySerializedState) {
            this._lightboxInstall.applySerializedState(payload.installState);
        }
        if(payload.artworkState && this._lightboxArtwork) {
            if(payload.artworkState.required !== undefined) this._lightboxArtwork.required = !!payload.artworkState.required;
            if(payload.artworkState.artworkTimeMins !== undefined) this._lightboxArtwork.artworkTime = payload.artworkState.artworkTimeMins;
            if(payload.artworkState.artworkCreateInNewItem !== undefined) this._lightboxArtwork.artworkCreateInNewItem = !!payload.artworkState.artworkCreateInNewItem;
        }
        this._syncCards?.({openIfChanged: true});
    }

    show() {
        this._guide?.close();
        super.show();
        var thisClass = this;

        var page = this.getPage(0);

        while(page.hasChildNodes()) {page.removeChild(page.lastChild);}
        while(this.footer.hasChildNodes()) {this.footer.removeChild(this.footer.lastChild);}

        var lightboxContentContainer = document.createElement('div');
        lightboxContentContainer.className = "lb-form";
        page.insertAdjacentHTML("beforeend", '<header class="ld-pageheader lb-pageheader"><div><div class="ld-breadcrumb">Quick Price / Lightbox</div><h1>Lightbox</h1></div><button type="button" class="ld-smallbtn">Step-by-step</button></header>');
        page.appendChild(lightboxContentContainer);

        var distanceToOutsideBox = 0;
        var ledWidth = 66;
        var ledAllowanceW = 0;
        var ledAllowanceH = 0;
        var numberRows = 0;
        var numberColumns = 0;
        var totalLEDs = 0;
        var totalAmp = 0;
        var productionMinsPerLED = 60 / 50;//50 leds per hour

        var faceToBoxReductionAmount = 10;
        var supportSpacing = 600;
        var supportSpacing_ReinforcedFrame = 1000;
        var supportReductionAmount = 4;
        var supportOrientation = 'vertical';
        var gussetSpacing = 1000;

        var spraying_2pac_LitrePerM2 = 0.5;
        var spray_MinsPerLnm = 1.5;

        var ACMReductionAmount = 4;
        var ACMReductionAmount_IfReinforced = 45 * 2;

        let totalQuantity = new TotalQuantity(lightboxContentContainer, null, lightboxUpdate);

        var c1 = document.createElement('div');
        var fieldMakeInhouse = createCheckbox_Infield("Make inhouse", true, "width:96%", lightboxUpdate, c1);

        var fieldMakeInhouse_OutsourceOption_Cost = createInput_Infield('Supplier cost', null, "display:none;margin-right:500px;margin-left:50px;", lightboxUpdate, c1);

        var fieldMakeInhouse_OutsourceOption_Markup = createInput_Infield('Supplier markup', null, "display:none;margin-right:500px;margin-left:50px;", lightboxUpdate, c1);
        //last in the box, and its old, now empty, container stays: the other fields restore by their place
        const oldQtyPath = "div:nth-of-type(1) > div:nth-of-type(1) > input:nth-of-type(1)";
        c1.appendChild(totalQuantity.l_qty[0]);
        lightboxContentContainer.appendChild(c1);

        var c2 = document.createElement('div');

        var fieldBoxWidth = createInput_Infield("Box width", null, "width:47%", lightboxUpdate, c2, true, 100, {postfix: "mm"});
        fieldBoxWidth.id = "LightboxBuilder_BoxWidth";

        var fieldBoxHeight = createInput_Infield("Box height", null, "width:47%", lightboxUpdate, c2, true, 100, {postfix: "mm"});
        fieldBoxHeight.id = "LightboxBuilder_BoxHeight";

        var fieldBoxDepth = createDropdown_Infield('Box depth', 0, "margin-right:500px;width:47%;",
            [createOptGroup("Single-sided", [createDropdownOption("150 (SS Acrylic)", "150"),
            createDropdownOption("150 (SS Flexface)", "150")]),
            createOptGroup("Double-sided", [createDropdownOption("300 (DS Acrylic)", "300"),
            createDropdownOption("300 (DS Flexface)", "300")])], lightboxUpdate, c2);

        var fieldIsDoubleSided = createCheckbox_Infield("Double-sided", null, "margin-right:500px;border:2px solid #ccc;background-color:#ededed;width:47%", lightboxUpdate, c2);
        //the box depth says it. Kept, out of sight, because the fields after it restore by their place
        fieldIsDoubleSided[0].style.display = "none";

        var fieldIsDoubleSidedReinforcementRequired = createCheckbox_Infield('Requires central reinforcing frame', null, "display:none;margin-left:50px;margin-right:500px;width:47%",
            function() {
                if(fieldIsDoubleSidedReinforcementRequired[1].checked) {
                    fieldIsDoubleSidedReinforcementMaterial[0].disabled = false;
                    fieldIsDoubleSidedReinforcementMaterial[0].style.display = "block";
                } else {
                    fieldIsDoubleSidedReinforcementMaterial[0].disabled = true;
                    fieldIsDoubleSidedReinforcementMaterial[0].style.display = "none";
                }
                lightboxUpdate();
            }, c2);

        var moOptions = [];
        for(var mo = 0; mo < RHSList[2].length - 1; mo++) {
            moOptions[mo] = document.createElement("option");
            moOptions[mo].text = RHSList[2][mo + 1];
        }
        var fieldIsDoubleSidedReinforcementMaterial = createDropdown_Infield("Aluminium RHS material", 12, "display:none;margin-left:50px;margin-right:1000px;width:47%", moOptions, lightboxUpdate, c2);

        //after the older fields, so saved menu states still find those
        const fieldIsSplit = createCheckbox_Infield("Split into pieces", false, "margin-right:500px;width:47%", lightboxUpdate, c2);
        //goes on by itself when the box is too long for one piece, and off again when it isn't, until it's switched by hand
        let isSplitChosen = false;
        fieldIsSplit[1].addEventListener("click", () => {isSplitChosen = true;});
        const fieldSplitDirection = createDropdown_Infield("Split along", 0, "display:none;width:47%",
            [createDropdownOption("Longer side", "Longer side"), createDropdownOption("Width", "Width"), createDropdownOption("Height", "Height")], lightboxUpdate, c2);
        //boxes up to LightboxSplit.ALLOWANCE over it stay whole
        const fieldMaxPiece = createInput_Infield("Max piece length", 2400, "display:none;width:47%", lightboxUpdate, c2, true, 100, {postfix: "mm"});
        const fieldPieceSizes = createInput_Infield("Piece sizes (mm)", null, "display:none;width:96%", lightboxUpdate, c2, false, null);
        const splitBox = document.createElement("div");
        splitBox.className = "lb-split";
        splitBox.innerHTML = '<div class="lb-splithead"><span class="lb-splitcount" aria-live="polite"></span></div><div class="lb-row lb-two"></div><div class="lb-piecebar" aria-hidden="true"></div><small class="lb-note" role="status"></small>';
        const [splitCount, splitRow, pieceBar, splitNote] = [".lb-splitcount", ".lb-row", ".lb-piecebar", ".lb-note"].map(selector => splitBox.querySelector(selector));
        /** the box's pieces, or null when it's in one */
        let split = null, splitProblem = null, suggestedFor = "";
        /** LED centres along the split, and how many are in each piece */
        let splitLeds = null;

        lightboxContentContainer.appendChild(c2);

        var c3 = document.createElement('div');

        var fieldFaceTypeOptions = [createDropdownOption("Acrylic (Printed Translucent with Laminate)", "4.5mm Opal Acrylic with Printed Translucent Vinyl and Laminate"),
        createDropdownOption("Acrylic (Blank)", "Acrylic (Blank)"),
        createDropdownOption("none (Acrylic type)", "none (Acrylic type)"),
        createDropdownOption("ACM Push-through Type", "ACM Push-through Type"),
        createDropdownOption("ACM Intracut Type", "ACM Intracut Type"),
        createDropdownOption("Flexface Banner", "Flexface Banner"),
        createDropdownOption("none (Flexface type)", "none (Flexface type)")];
        var fieldFaceType = createDropdown_Infield("Face type", 0, "margin-right:500px;width:96%", fieldFaceTypeOptions,
            lightboxUpdate, c3);

        //no longer shown: an ACM face, with its vinyl, is made in the 3D menu. Kept because the fields after them restore by their place
        var fieldFaceType_FaceVinylRequired = createCheckbox_Infield('Face requires vinyl', null, "display:none;margin-left:50px;margin-right:500px;width:47%", lightboxUpdate, c3);

        var fieldFaceType_LetterVinylRequired = createCheckbox_Infield('Letters require vinyl', null, "display:none;margin-left:50px;margin-right:500px;width:47%", lightboxUpdate, c3);

        var emptyContainerForRouterBuilder = document.createElement('div');
        emptyContainerForRouterBuilder.style = "width:100%;display:block;float:left";
        c3.appendChild(emptyContainerForRouterBuilder);


        var fieldSprayType = createDropdown_Infield("Spray type", 0, "width:30%",
            [createDropdownOption("Powdercoat", "Powdercoat"),
            createDropdownOption("2pac", "2pac"),
            createDropdownOption("No Painting", "No Painting")], lightboxUpdate, c3);

        var fieldSprayFinish = createDropdown_Infield("Spray finish", 0, "width:30%",
            [createDropdownOption("Gloss", "Gloss"),
            createDropdownOption("Satin", "Satin"),
            createDropdownOption("Matte", "Matte")], lightboxUpdate, c3);

        var fieldSprayColour = createDropdown_Infield_Icons_Search("Spray colour", 0, "width:30%", 100, true,
            LightboxMenu.#SPRAY_COLOURS,
            lightboxUpdate, c3);

        var fieldLightboxShape = createDropdown_Infield("Lightbox shape", 0, "width:47%",
            [createDropdownOption("Rectangle or Square", "Rectangle or Square"),
            createDropdownOption("Circular *Not Supported", "Circular *Not Supported")], lightboxUpdate, c3);

        var fieldMountingType = createDropdown_Infield("Mounting type", 0, "width:47%",
            [createDropdownOption("Back Mounted", "Back Mounted"),
            createDropdownOption("Bottom Mounted", "Bottom Mounted"),
            createDropdownOption("Side Mounted", "Side Mounted"),
            createDropdownOption("Top Mounted", "Top Mounted")], lightboxUpdate, c3);

        lightboxContentContainer.appendChild(c3);

        var c4 = document.createElement('div');
        var fieldIsIlluminated = createCheckbox_Infield('Is Illuminated', true, "width:96%", lightboxUpdate, c4);

        var fieldLEDWatt = createDropdown_Infield("LED brightness", 0, "width:47%",
            [createDropdownOption("1.08w (Standard Brightness)", "1.08"),
            createDropdownOption("1.50w (Premium Brightness)", "1.50")], lightboxUpdate, c4);

        var fieldLEDColour = createDropdown_Infield_Icons_Search("LED colour",
            1,
            "width:47%",
            30,
            true,
            [["3000K", "#f1ff94"],
            ["6500K", "white"],
            ["10000K", "#94e8ff"],
            ["Red", "Red"],
            ["Green", "Green"],
            ["Blue", "Blue"],
            ["RGB", "linear-gradient(90deg, rgba(2,0,36,1) 0%, rgba(255,0,0,1) 15%, rgba(255,248,0,1) 29%, rgba(0,255,29,1) 44%, rgba(0,231,240,1) 59%, rgba(0,13,245,1) 74%, rgba(248,0,242,1) 87%, rgba(0,212,255,1) 100%)"]],
            lightboxUpdate,
            c4);

        var fieldLoading = createInput_Infield('Transformer loading', 80, "width:47%", lightboxUpdate, c4, true, 1, {postfix: "%"});

        var fieldAmpAllowance = createInput_Infield('Amperage allowance', 0, "width:47%", lightboxUpdate, c4, true, 1, {postfix: "A"});

        var fieldVoltage = createDropdown_Infield("Voltage", 1, "width:47%",
            [createDropdownOption("12", "12"),
            createDropdownOption("24", "24")], lightboxUpdate, c4);

        var fieldDimmable = createCheckbox_Infield('Dimmable', null, "width:47%", lightboxUpdate, c4);

        //last in the card: the fields before it restore by their place
        const fieldLEDCode = createInput_Infield("LED code (for the drawings)", LightboxMenu.#DEFAULT_LED.code, "width:96%", lightboxUpdate, c4, false, null);
        fieldLEDCode[1].maxLength = 40;
        //only for an unlit box: a lit one always has its panel
        const fieldHasBack = createCheckbox_Infield("Include ACM back panel", true, "display:none;width:96%", lightboxUpdate, c4);
        let suggestedLEDCode = LightboxMenu.#DEFAULT_LED.code;

        /** the default LED's code goes with its brightness, colour and voltage. One typed in is left alone */
        function updateLEDCode() {
            const {code, watt, colour, voltage} = LightboxMenu.#DEFAULT_LED;
            const suggested = fieldLEDWatt[1].value === watt && fieldLEDColour[1].value === colour && fieldVoltage[1].value === voltage ? code : "";
            if(suggested === suggestedLEDCode) return;
            if(fieldLEDCode[1].value.trim() === suggestedLEDCode) fieldLEDCode[1].value = suggested;
            suggestedLEDCode = suggested;
        }

        /** Corebridge's part for the chosen LED: the right voltage if it has one, or else the same brightness and colour. part is undefined if there's neither */
        function findLEDPart() {
            const name = "LED Module - " + fieldLEDColour[1].value + " " + fieldLEDWatt[1].value + "W", voltage = fieldVoltage[1].value + "V";
            const parts = predefinedParts_Name_Id.filter(({key}) => key.startsWith(name)), own = parts.find(({key}) => key.split(" ").includes(voltage));
            return {name, voltage, part: (own ?? parts[0])?.key, isStandIn: !own};
        }

        this._restoreOldFields = (uiState) => {
            const pathOf = (element) => MenuStateSerializer.getElementPath(element, this.container);
            //menus saved before v10.775 had the quantity in its own card
            const oldQty = uiState.find(({domPath}) => domPath === pathOf(lightboxContentContainer) + " > " + oldQtyPath);
            if(oldQty) $(totalQuantity.l_qty[1]).val(oldQty.value).change();
            //and before v10.770 every box was in one piece
            if(!uiState.some(({domPath}) => domPath === pathOf(fieldIsSplit[1]))) setCheckboxChecked(false, fieldIsSplit[1]);
            //only what differs from the automatic choice was chosen by hand. Before v10.794 it was on for small, one-piece boxes too
            isSplitChosen = fieldIsSplit[1].checked ? !!split && !isLongBox() : isLongBox();
            lightboxUpdate();
            //before v10.792 there was no choice: nearly all of them left it out of an unlit box
            if(!fieldIsIlluminated[1].checked && !uiState.some(({domPath}) => domPath === pathOf(fieldHasBack[1]))) setCheckboxChecked(false, fieldHasBack[1]);
        };

        lightboxContentContainer.appendChild(c4);

        let production = new Production(lightboxContentContainer, null, lightboxUpdate);
        production.headerName = "WELDING PRODUCTION";
        this._lightboxProduction = production;

        let install = new Install(lightboxContentContainer, null, lightboxUpdate);
        this._lightboxInstall = install;

        let artwork = new Artwork(lightboxContentContainer, null, lightboxUpdate);
        this._lightboxArtwork = artwork;
        production.removeModifiers();
        const installRates = [
            {value: InstallLookup["1P $135"], text: "1 person, $135/h", people: 1, price: "$135/h"},
            {value: InstallLookup["2P $270"], text: "2 people, $270/h", people: 2, price: "$270/h"}
        ];
        const hasInstallRates = install.limitInstallRates(installRates);

        //its constructor's Quick Lookup leaves 30 minutes in it
        install.installMinutes = 0;

        MenuStateSerializer.keepPaths(this.container);
        const faceReminder = document.createElement("div");
        faceReminder.className = "lb-reminder";
        faceReminder.setAttribute("role", "status");
        faceReminder.innerHTML = MenuCard.iconHtml("warning") + "<span></span>";
        /** the step-by-step helper's steps, filled in by layOutCards */
        const guideSteps = [];
        const syncCards = layOutCards();
        this._syncCards = (options) => {
            syncCards.forEach(sync => sync(options));
            this._beacon.update();
        };
        this._beacon.watch(lightboxContentContainer);

        /** Moves the fields into the cards on screen. @returns {((options?: {openIfChanged?: boolean}) => void)[]} the cards' summaries and Advanced buttons */
        function layOutCards() {
            const row = (className, ...elements) => {
                const div = document.createElement("div");
                div.className = "lb-row " + className;
                div.append(...elements);
                return div;
            };
            const card = (title, icon, options, ...elements) => {
                const div = document.createElement("div");
                div.append(...elements);
                MenuCard.addHeading(div, title, icon, options);
                return div;
            };
            const relabel = (field, text) => {field.querySelector("p").textContent = text;};
            relabel(totalQuantity.l_qty[0], "Total quantity");

            //out of sight, but still saved with the menu
            const spare = document.createElement("div");
            spare.hidden = true;
            spare.append(fieldIsDoubleSided[0], fieldIsIlluminated[0], fieldFaceType_FaceVinylRequired[0], fieldFaceType_LetterVinylRequired[0]);

            spare.append(fieldIsSplit[0]);
            const splitSwitch = MenuCard.yesNoSwitch(fieldIsSplit, "Split into pieces"), splitHead = splitBox.querySelector(".lb-splithead");
            splitHead.prepend("Split into pieces");
            splitHead.append(splitSwitch.button);
            const backRow = row("lb-one", fieldHasBack[0]);
            fieldPieceSizes[0].classList.add("mc-span2");
            splitRow.append(fieldSplitDirection[0], fieldMaxPiece[0], fieldPieceSizes[0]);
            fieldIsDoubleSidedReinforcementRequired[0].classList.add("mc-span2");
            const sizeRow = row("", fieldBoxWidth[0], fieldBoxHeight[0], fieldBoxDepth[0]), frameRow = row("", fieldIsDoubleSidedReinforcementRequired[0], fieldIsDoubleSidedReinforcementMaterial[0]);
            const faceRow = row("lb-one", fieldFaceType[0]), finishRow = row("", fieldSprayType[0], fieldSprayFinish[0], fieldSprayColour[0]), lightRow = row("lb-two", fieldLEDWatt[0], fieldLEDColour[0]);
            const boxCard = card("Box configuration", "box", {canCollapse: false},
                row("lb-quantity", totalQuantity.l_qty[0], fieldMakeInhouse[0]),
                row("lb-two", fieldMakeInhouse_OutsourceOption_Cost[0], fieldMakeInhouse_OutsourceOption_Markup[0]),
                document.createElement("hr"),
                sizeRow, frameRow, backRow, splitBox);

            const faceCard = card("Face and finish", "paint", {},
                faceRow, faceReminder, emptyContainerForRouterBuilder, finishRow);

            const lightCard = card("Illumination", "light", {}, lightRow);
            MenuCard.addIncludeSwitch(lightCard, fieldIsIlluminated);
            MenuCard.setCollapsed(lightCard, true);
            fieldLEDCode[0].classList.add("mc-span2");

            const weldCard = MenuCard.fromSubMenu(production, "Welding production", "welding");
            const weldTimes = MenuCard.timeRow(production.timeFields, "Welding");
            weldCard.querySelector(".mc-body").append(weldTimes);

            const installCard = MenuCard.fromSubMenu(install, "Installation", "install");
            const {rate, timeBox, quickLookup, quickLookupBox, outsourceCost, outsourceMarkup} = install.layoutFields;
            const times = MenuCard.timeRow(install.timeFields, "Installation");
            const crew = hasInstallRates ? crewButtons(rate) : null;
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
            const outsourceRow = row("lb-two", outsourceCost[0], outsourceMarkup[0]);
            installCard.querySelector(".mc-body").append(timeBox[0], outsourceRow);

            const artCard = MenuCard.fromSubMenu(artwork, "Artwork", "artwork");
            const artTimes = MenuCard.timeRow(artwork.timeFields, "Artwork");
            artCard.querySelector(".mc-body").append(artTimes);

            [...production.advanced.fields, ...install.advanced.fields].filter(field => field.querySelector("p").textContent === "Total or Each").forEach(field => relabel(field, "Total or each"));
            relabel(install.advanced.fields[2], "Is outsourced");
            relabel(artwork.advanced.fields[0], "Create in new product");

            const cards = [boxCard, faceCard, lightCard, weldCard, installCard, artCard];
            cards.forEach(div => div.classList.add("lb-card"));
            lightboxContentContainer.replaceChildren(spare, ...cards);

            const timeOf = (subMenu) => MenuCard.timeSummary(...subMenu.timeFields.map(([, input]) => input.value));
            const switchOf = (div) => div.querySelector(".mc-switch");
            const timeProblem = (subMenu) => subMenu.required && !subMenu.isOutsourced && timeOf(subMenu).isMissing ? "Enter a time, switch it to Excluded, or skip this step." : null;
            guideSteps.push(
                {title: "How big is the box?", hint: "Measured to the outside of the finished box.", icon: "box", fields: [sizeRow, frameRow], problem: () => hasBoxSize() ? null : "Enter the width and height, or skip this step."},
                {title: "Split into pieces", hint: "Long boxes are made in pieces and joined on site.", icon: "move", fields: [splitBox], switchButton: splitSwitch.button, isShown: isLongBox, problem: () => splitProblem},
                {title: "What face does it have?", icon: "face", fields: [faceRow, faceReminder]},
                {title: "How is it finished?", icon: "paint", fields: [finishRow]},
                {title: "Illumination", icon: "light", fields: [lightRow], offFields: [backRow], switchButton: switchOf(lightCard)},
                {title: "Welding time", hint: "For one box.", icon: "welding", fields: [weldTimes], switchButton: switchOf(weldCard), problem: () => timeProblem(production)},
                {title: "Installation", hint: "Who's going, and for how long.", icon: "install", fields: [timeBox[0], outsourceRow], switchButton: switchOf(installCard), problem: () => timeProblem(install)},
                {title: "Artwork time", icon: "artwork", fields: [artTimes], switchButton: switchOf(artCard), problem: () => timeProblem(artwork)},
                {title: "How many boxes?", hint: "Then check it over. You can change anything in the menu.", icon: "quantity", fields: [totalQuantity.l_qty[0]], review: () => [
                    {name: "Box", text: hasBoxSize() ? fieldBoxWidth[1].value + " × " + fieldBoxHeight[1].value + " mm, " + fieldBoxDepth[1].selectedOptions[0].text : "Size not entered", isMissing: !hasBoxSize()},
                    ...cards.slice(1).map(div => ({name: div.querySelector("h3").textContent, text: div.querySelector(".mc-summary").textContent, isMissing: !!div.querySelector(".mc-missing")}))
                ]}
            );
            return [
                splitSwitch.sync,
                MenuCard.addAdvanced(faceCard, {
                    fields: [fieldLightboxShape[0], fieldMountingType[0]], isInHeading: true,
                    isChanged: () => fieldLightboxShape[1].selectedIndex !== 0 || fieldMountingType[1].selectedIndex !== 0
                }),
                MenuCard.addAdvanced(lightCard, {
                    fields: [fieldLoading[0], fieldAmpAllowance[0], fieldVoltage[0], fieldDimmable[0], fieldLEDCode[0]], columns: 3,
                    isChanged: () => parseFloat(fieldLoading[1].value) !== 80 || zeroIfNaNNullBlank(fieldAmpAllowance[1].value) !== 0 || fieldVoltage[1].value !== LightboxMenu.#DEFAULT_LED.voltage
                        || fieldDimmable[1].checked || fieldLEDCode[1].value.trim() !== suggestedLEDCode
                }),
                MenuCard.addAdvanced(weldCard, production.advanced),
                MenuCard.addAdvanced(installCard, install.advanced),
                MenuCard.addAdvanced(artCard, artwork.advanced),
                MenuCard.addSummary(faceCard, () => [faceSummary(), {text: finishText()}]),
                MenuCard.addSummary(lightCard, () => [{text: fieldIsDoubleSided[1].checked ? "Double-sided" : "Single-sided"}, {text: fieldLEDColour[1].value}, {text: fieldVoltage[1].value + "V" + (fieldDimmable[1].checked ? " dimmable" : "")}]),
                MenuCard.addSummary(weldCard, () => [timeOf(production)]),
                MenuCard.addSummary(installCard, () => install.isOutsourced ? [{text: "Outsourced"}] : [timeOf(install), {text: crewText()}]),
                MenuCard.addSummary(artCard, () => [timeOf(artwork)]),
                ...(crew ? [crew.sync] : [])
            ];
        }

        /** "push-through" or "intracut": ACM faces are made in the 3D menu, so the box is created without one. null for the other face types */
        function acmFace() {return {"ACM Push-through Type": "push-through", "ACM Intracut Type": "intracut"}[fieldFaceType[1].value] ?? null;}

        function hasFace() {return !fieldFaceType[1].value.startsWith("none") && !acmFace();}

        function faceSummary() {
            if(acmFace()) return {text: "ACM " + acmFace() + ", face not included"};
            return {text: {"4.5mm Opal Acrylic with Printed Translucent Vinyl and Laminate": "Printed acrylic", "Acrylic (Blank)": "Blank acrylic", "Flexface Banner": "Flexface banner"}[fieldFaceType[1].value] ?? "No face"};
        }

        function finishText() {
            return fieldSprayType[1].value === "No Painting" ? "No painting" : [fieldSprayColour[1].value, fieldSprayFinish[1].value, fieldSprayType[1].value].join(" ");
        }

        function crewText() {
            const people = installRates.find(({value}) => value === install.installRate)?.people;
            return people ? plural(people, "person").replace("persons", "people") : install.installRate;
        }

        /** A button per install rate in place of the dropdown, which stays the field that's read and saved. A lightbox saved at another rate keeps it, and a note says which */
        function crewButtons([container, dropdown]) {
            container.classList.add("mc-source");
            const buttons = document.createElement("div"), note = document.createElement("small");
            buttons.className = "lb-crew";
            buttons.setAttribute("role", "group");
            buttons.setAttribute("aria-label", "Installers and hourly rate");
            note.className = "lb-note";
            installRates.forEach(({value, text, people, price}) => {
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
                const isOther = !installRates.some(({value}) => value === dropdown.value);
                note.hidden = !isOther;
                note.textContent = isOther ? "Saved at another rate: " + dropdown.value : "";
            };
            $(dropdown).on("change", sync);
            sync();
            return {buttons, note, sync};
        }

        const previewCard = document.createElement("div");
        previewCard.className = "ld-results lb-preview";
        previewCard.innerHTML = `
            <div class="ld-boxpreview"></div>
            <div class="ld-previewdetails">
                <div class="ld-previewrow"><span>Box size</span><strong data-out="size"></strong></div>
                <div class="ld-previewrow"><span>Faces</span><strong data-out="faces"></strong></div>
                <div class="ld-previewrow"><span>Finish</span><strong><i class="ld-finishswatch"></i><span data-out="finish"></span></strong></div>
                <div class="ld-previewrow"><span>Manufacturing pieces</span><strong data-out="pieces"></strong></div>
                <div class="ld-previewrow"><span>Face area (per box)</span><strong data-out="area"></strong></div>
                <div class="ld-previewrow ld-divider"><span>Total LEDs</span><strong data-out="leds"></strong></div>
                <div class="ld-previewrow"><span>Total amps</span><strong data-out="amps"></strong></div>
                <div class="ld-previewrow"><span>Best transformer</span><strong data-out="transformer"></strong></div>
            </div>
            <div class="ld-legend"><span><i class="ld-legendlit"></i><span data-out="legendFace"></span></span><span><i class="ld-legendframe"></i>Box</span><span data-out="join"><i class="ld-legendjoin"></i>Piece join</span></div>`;
        page.appendChild(previewCard);
        const boxPreview = new LEDBoxPreview(previewCard.querySelector(".ld-boxpreview"));

        this._lightboxFields = {
            boxDepth: fieldBoxDepth,
            faceType: fieldFaceType,
            sprayColour: fieldSprayColour
        };

        const createProductButton = document.createElement("button");
        createProductButton.type = "button";
        createProductButton.className = "ld-action ld-primary";
        createProductButton.innerHTML = MenuCard.iconHtml("plus") + "Create new Lightbox product";
        createProductButton.addEventListener("click", () => runCreate());
        this.footer.appendChild(createProductButton);

        const dragButton = document.createElement("button");
        dragButton.type = "button";
        dragButton.className = "ld-action ld-drag";
        dragButton.innerHTML = MenuCard.iconHtml("grip") + "Drag onto product to populate";
        dragButton.addEventListener("click", () => {
            if(sizeIsEntered()) Toast.notify("Drag this button onto a product to add the lightbox parts to it.", 4000, {position: "top-right"});
        });
        //before ProductDropTarget's own dragstart, so a box with no size can't be dragged
        dragButton.addEventListener("dragstart", (e) => {
            if(sizeIsEntered()) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        });
        ProductDropTarget.makeDraggable(dragButton, (productNo) => runCreate({existingProductNo: productNo}));
        this.footer.appendChild(dragButton);

        function sizeIsEntered() {
            const hasSize = hasBoxSize();
            if(hasSize && !splitProblem) return true;
            Toast.warn(hasSize ? "Check the piece sizes: " + splitProblem + "." : "Enter the box width and height first.", 4000, {position: "top-right"});
            return false;
        }

        /** reads the split fields. The suggested sizes are filled in again whenever the box or the longest piece changes; typing over them wins until then */
        function updateSplit() {
            const width = parseFloat(fieldBoxWidth[1].value), height = parseFloat(fieldBoxHeight[1].value), most = parseFloat(fieldMaxPiece[1].value);
            if(!isSplitChosen && !thisClass._isRestoring) fieldIsSplit[1].checked = isLongBox();
            const isInhouse = fieldMakeInhouse[1].checked, isSplit = fieldIsSplit[1].checked && isInhouse, direction = fieldSplitDirection[1].value;
            splitBox.hidden = !isInhouse || !hasBoxSize();
            [fieldSplitDirection, fieldMaxPiece, fieldPieceSizes].forEach(([container]) => {container.style.display = isSplit ? "block" : "none";});
            split = splitProblem = null;
            splitNote.textContent = "";
            splitCount.textContent = isSplit ? "" : "1 piece";
            pieceBar.replaceChildren();
            if(!isSplit || !(width > 0 && height > 0)) return;

            const isAlongWidth = direction === "Width" || (direction !== "Height" && width >= height), length = isAlongWidth ? width : height;
            const key = [isAlongWidth, width, height, most].join("|");
            if(!(most >= LightboxSplit.LEAST_PIECE_MM)) splitProblem = "The longest piece must be at least " + LightboxSplit.LEAST_PIECE_MM + " mm";
            else if(key !== suggestedFor) {
                suggestedFor = key;
                fieldPieceSizes[1].value = LightboxSplit.suggest(length, most).join(", ");
            }
            const sizes = LightboxSplit.parse(fieldPieceSizes[1].value);
            splitProblem ??= LightboxSplit.problem(sizes, length);
            splitNote.classList.toggle("lb-problem", !!splitProblem);
            fieldPieceSizes[0].querySelector("p").textContent = "Piece sizes (mm), " + (isAlongWidth ? "left to right" : "bottom to top");
            if(splitProblem) {
                splitCount.textContent = "Check sizes";
                splitNote.textContent = splitProblem;
                return;
            }
            if(sizes.length > 1) split = new LightboxSplit({isAlongWidth, sizes});
            const longest = Math.max(...sizes);
            const isOver = longest > most * LightboxSplit.ALLOWANCE + 0.5;
            splitCount.textContent = plural(sizes.length, "piece");
            pieceBar.append(...sizes.map(size => {
                const piece = document.createElement("i");
                piece.style.flexGrow = size;
                return piece;
            }));
            splitNote.textContent = isOver ? "The longest is over " + most + " mm" : !split && longest > most ? "One piece: close enough to " + most + " mm" : "";
        }

        function hasBackPanel() {return fieldIsIlluminated[1].checked || fieldHasBack[1].checked;}

        function hasBoxSize() {return parseFloat(fieldBoxWidth[1].value) > 0 && parseFloat(fieldBoxHeight[1].value) > 0;}

        /** too long for one piece at the usual longest piece, whatever is in the split fields */
        function isLongBox() {return fieldMakeInhouse[1].checked && hasBoxSize() && Math.max(parseFloat(fieldBoxWidth[1].value), parseFloat(fieldBoxHeight[1].value)) > 2400 * LightboxSplit.ALLOWANCE;}

        function plural(count, word) {return count + " " + word + (count === 1 ? "" : "s");}

        /** "4 @ 2400mm, 2 @ 1200mm": the extrusion for each piece's walls */
        function pieceCuts(sidesOfBox) {return LightboxSplit.tally(split.sizes).map(({length, count}) => 2 * sidesOfBox * count + " @ " + length + "mm").join(", ");}

        function extrusionCutText(boxWidth, boxHeight, sidesOfBox) {
            const whole = (length) => 2 * sidesOfBox + " @ " + length + "mm mitred (per box)", inPieces = pieceCuts(sidesOfBox) + " mitred at the outside corners, square at the joins (per box)";
            return "Cut To: \n" +
                "Width: " + (split.isAlongWidth ? inPieces : whole(boxWidth)) + "\n" +
                "Height: " + (split.isAlongWidth ? whole(boxHeight) : inPieces) + "\n" +
                "Pieces " + (split.isAlongWidth ? "left to right: " : "bottom to top: ") + split.sizes.join(" + ") + "mm\n";
        }

        /** what's powdercoated or painted on one box, or null when it's neither. litresPerSqm = 2pac only. frameDepth = 0 without a reinforcing frame */
        function getCoating(width, height, sides, frameDepth, extrusion) {
            const type = fieldSprayType[1].value;
            if(!fieldMakeInhouse[1].checked || type === "No Painting") return null;
            return {...Powdercoat.lightbox({extrusion, width, height, sides, frameDepth}), litresPerSqm: type === "2pac" ? spraying_2pac_LitrePerM2 : null};
        }

        /** depths 0 and 2 are the acrylic extrusion, 1 the flexface one, 3 (double-sided flexface) a banner on the acrylic extrusion */
        function getExtrusion() {return ["acrylic", "flexface", "acrylic", "banner"][fieldBoxDepth[1].selectedIndex];}

        //one at a time: part numbers would clash if two ran together
        async function runCreate(options = {}) {
            if(thisClass._isCreating || !sizeIsEntered()) return;
            //checked before Corebridge is touched, so half a product isn't left behind
            const isLit = fieldIsIlluminated[1].checked && fieldMakeInhouse[1].checked, led = findLEDPart();
            if(isLit && !(led.part && chooseTransformer()?.name)) {
                Toast.warn(led.part ? "No transformer matches this voltage / dimming." : "Corebridge has no part starting with '" + led.name + "'. Choose another LED brightness or colour.", 8000, {position: "top-right"});
                return;
            }
            if(isLit && led.isStandIn) Toast.warn("Corebridge has no " + led.voltage + " '" + led.name + "' part, so the LEDs are priced as '" + led.part + "'.", 10000, {position: "top-right"});
            thisClass._isCreating = true;
            thisClass.footer.classList.add("ld-busy");
            try {
                await createLightboxProduct(options);
            } catch(error) {
                console.error("[TamperScript] lightbox product failed", error);
                Toast.error("Adding the lightbox parts failed: " + (error?.message || error), 8000, {position: "top-right"});
            } finally {
                thisClass._isCreating = false;
                thisClass.footer.classList.remove("ld-busy");
            }
        }

        /** gussets brace the walls of a banner box on the acrylic extrusion, about every metre along each wall. perBox = both sides */
        function getGussets(width, height) {
            const countAlong = (length) => Math.max(0, Math.ceil(length / gussetSpacing) - 1);
            const alongWidth = countAlong(width), alongHeight = countAlong(height);
            return {alongWidth, alongHeight, perBox: 2 * (alongWidth + alongHeight) * 2};
        }

        /** how the box is built, for the 3D viewer: the same supports, frame and LEDs that createLightboxProduct prices */
        function getConstruction(width, height, sides, frameDepth) {
            const vertical = supportOrientation === "vertical", size = vertical ? width : height;
            //a split box's members are spaced piece by piece
            const isSplitAcross = split?.isAlongWidth === vertical;
            const members = (spacing) => {
                const centres = isSplitAcross ? split.memberCentres(spacing) : null;
                return {count: centres ? centres.length : countAt(spacing), vertical, centres};
            };
            const countAt = (spacing) => Math.ceil(Math.abs(size / spacing - 1));
            const [, frameWidth, frameWall] = fieldIsDoubleSidedReinforcementMaterial[1].value.split("x").map(parseFloat);
            const hasFrame = frameDepth > 0;
            const extrusion = getExtrusion();
            return {
                extrusion,
                coating: getCoating(width, height, sides, frameDepth, extrusion),
                gussets: extrusion === "banner" ? getGussets(width, height) : null,
                faceThickness: extrusion === "banner" ? 0.6 : fieldFaceType[1].value.startsWith("ACM") ? 3 : 4.5, isFaceACM: fieldFaceType[1].value.startsWith("ACM"),
                isLit: fieldIsIlluminated[1].checked, hasPanel: hasBackPanel(), rows: Math.max(0, zeroIfNaN(numberRows)), columns: Math.max(0, zeroIfNaN(numberColumns)),
                supports: hasFrame ? null : members(supportSpacing),
                frameMembers: hasFrame ? members(supportSpacing_ReinforcedFrame) : null,
                split, ...ledPieces(),
                frameMaterial: fieldIsDoubleSidedReinforcementMaterial[1].value, frameWidth: frameWidth || frameDepth, frameWall: frameWall || 3
            };
        }

        /** how a split box's LEDs are shared between its pieces, for the wiring; nothing for a box in one piece */
        function ledPieces() {
            if(!split || !splitLeds) return {};
            return split.isAlongWidth ? {columnCentres: splitLeds.centres, columnPieces: splitLeds.counts} : {rowCentres: splitLeds.centres, rowPieces: splitLeds.counts};
        }

        /** @param {object} [transformer] the one the quote uses; transformerQty covers every box, transformer.i_totalComputedQuantity one */
        /** per box; the preview, the 3D viewer and the created part all use this one */
        function chooseTransformer() {
            return LEDWiringPlan.chooseTransformer({
                columns: numberColumns, rows: numberRows, sides: fieldIsDoubleSided[1].checked ? 2 : 1, totalAmp,
                ampAllowance: fieldAmpAllowance[1].value, dimming: fieldDimmable[1].checked, voltage: fieldVoltage[1].value, ...ledPieces()
            });
        }

        function updatePreview(transformer, transformerQty) {
            const transformerName = transformer?.name;
            const setOutput = (name, text) => {previewCard.querySelector('[data-out="' + name + '"]').textContent = text;};
            const width = parseFloat(fieldBoxWidth[1].value), height = parseFloat(fieldBoxHeight[1].value);
            const isValid = width > 0 && height > 0;
            const sides = fieldIsDoubleSided[1].checked ? 2 : 1;
            const depth = parseFloat(fieldBoxDepth[1].value) / sides;
            //the reinforcing frame sits between the two halves and adds its own depth
            const frameDepth = sides === 2 && fieldIsDoubleSidedReinforcementRequired[1].checked ? zeroIfNaN(parseFloat(fieldIsDoubleSidedReinforcementMaterial[1].value)) : 0;
            const isIlluminated = fieldIsIlluminated[1].checked;
            const light = isIlluminated ? LEDBoxPreview.LIGHT[fieldLEDColour[1].value] || LEDBoxPreview.LIGHT["6500K"] : {stops: ["#c9cbd0"], ink: "#223649"};
            const isPainted = fieldSprayType[1].value !== "No Painting";
            const bodyColour = isPainted ? LightboxMenu.#sprayHex(fieldSprayColour[1].value) : null;
            const wiring = {
                transformerName, cheapest: transformer?.cheapest, transformerAmp: transformer?.amp, transformerQty: Math.max(0, zeroIfNaN(transformer?.i_totalComputedQuantity)),
                ampPerLed: zeroIfNaN(totalAmp / totalLEDs), ampAllowance: zeroIfNaN(parseFloat(fieldAmpAllowance[1].value))
            };
            const faceLabel = isIlluminated ? "Illuminated face" : "Face (not lit)";

            const construction = getConstruction(width, height, sides, frameDepth);
            //the lips of the two sides cover the edges of the frame, so the finished box is that much shallower
            const frameCover = frameDepth > 0 ? ModalLightbox3D.frameCover(construction.extrusion) : 0;

            boxPreview.setBox(isValid ? {width, height, depth, sides, light, frameDepth, frameCover, bodyColour, bodyFinish: fieldSprayFinish[1].value, finishText: finishText(), faceLabel, hasFace: hasFace(), wiring, boxQty: totalQuantity.qty, ledName: "LED Module - " + fieldLEDColour[1].value + " " + fieldLEDWatt[1].value + "W " + fieldVoltage[1].value + "V", ledCode: fieldLEDCode[1].value.trim(), ...construction} : null);

            setOutput("size", isValid ? [width, height, depth * sides + frameDepth - frameCover].join(" × ") + " mm" : "—");
            const pieces = split ? LightboxSplit.tally(split.sizes) : [];
            setOutput("pieces", splitProblem ? "Check sizes" : !isValid ? "—" : !split ? "1 piece" : (pieces.length === 1 ? pieces[0].count + " × " + pieces[0].length : split.sizes.join(" + ")) + " mm");
            previewCard.querySelector('[data-out="pieces"]').parentElement.hidden = !fieldMakeInhouse[1].checked;
            setOutput("area", isValid ? (width * height * sides / 1e6).toFixed(2) + " m²" : "—");
            previewCard.querySelector('[data-out="join"]').hidden = !split;
            setOutput("faces", (sides === 2 ? "Double-sided" : "Single-sided") + (hasFace() ? "" : ", no face"));
            setOutput("finish", finishText());
            setOutput("legendFace", faceLabel);
            previewCard.querySelector(".ld-legendlit").style.background = light.stops.length === 1 ? light.stops[0] : "linear-gradient(to right," + light.stops.join(",") + ")";
            previewCard.querySelectorAll(".ld-legendframe, .ld-finishswatch").forEach(swatch => {swatch.style.background = bodyColour || "";});
            previewCard.querySelector(".ld-finishswatch").hidden = !bodyColour;

            //LEDs only apply to an illuminated box made in-house
            const showLEDs = isIlluminated && fieldMakeInhouse[1].checked;
            ["leds", "amps", "transformer"].forEach(name => {previewCard.querySelector('[data-out="' + name + '"]').parentElement.hidden = !showLEDs;});
            const perBox = totalQuantity.qty === 1 ? "" : totalQuantity.qty + " x ";
            const hasTotals = isValid && Number.isFinite(totalAmp);
            setOutput("leds", hasTotals ? perBox + totalLEDs : "—");
            setOutput("amps", hasTotals ? perBox + roundNumber(totalAmp, 2) + " A @ " + fieldLoading[1].value + "% loading" : "—");
            setOutput("transformer", !hasTotals ? "—" : transformerName ? "(x" + transformerQty + ") " + transformerName : "None match this voltage / dimming");
        }

        function lightboxUpdate() {
            var tempDTF = 0;

            if(fieldBoxDepth[1].value == 300) {
                fieldIsDoubleSided[1].checked = true;
            } else {
                fieldIsDoubleSided[1].checked = false;
            }

            if(fieldIsDoubleSided[1].checked) {
                tempDTF = parseFloat(fieldBoxDepth[1].value) / 2;
            } else {
                tempDTF = parseFloat(fieldBoxDepth[1].value);
            }

            if(!fieldMakeInhouse[1].checked) {
                fieldMakeInhouse_OutsourceOption_Cost[0].disabled = false;
                fieldMakeInhouse_OutsourceOption_Cost[0].style.display = "block";
                fieldMakeInhouse_OutsourceOption_Markup[0].disabled = false;
                fieldMakeInhouse_OutsourceOption_Markup[0].style.display = "block";
            } else {
                fieldMakeInhouse_OutsourceOption_Cost[0].disabled = true;
                fieldMakeInhouse_OutsourceOption_Cost[0].style.display = "none";
                fieldMakeInhouse_OutsourceOption_Markup[0].disabled = true;
                fieldMakeInhouse_OutsourceOption_Markup[0].style.display = "none";
            }

            if(fieldIsDoubleSided[1].checked) {
                fieldIsDoubleSidedReinforcementRequired[0].disabled = false;
                fieldIsDoubleSidedReinforcementRequired[0].style.display = "block";
                fieldIsDoubleSidedReinforcementRequired[0].style.visibility = "visible";

                fieldIsDoubleSidedReinforcementMaterial[0].disabled = false;
                fieldIsDoubleSidedReinforcementMaterial[0].style.visibility = "visible";
            } else {
                fieldIsDoubleSidedReinforcementRequired[0].disabled = true;
                fieldIsDoubleSidedReinforcementRequired[1].checked = false;
                fieldIsDoubleSidedReinforcementRequired[0].style.display = "none";
                fieldIsDoubleSidedReinforcementRequired[0].style.visibility = "hidden";

                fieldIsDoubleSidedReinforcementMaterial[0].disabled = true;
                fieldIsDoubleSidedReinforcementMaterial[0].style.display = "none";
                fieldIsDoubleSidedReinforcementMaterial[0].style.visibility = "hidden";
            }

            distanceToOutsideBox = parseFloat(tempDTF) / 2;
            numberRows = Math.ceil(((parseFloat(fieldBoxHeight[1].value) - 2 * distanceToOutsideBox) / (tempDTF + ledAllowanceH)) + 1);
            numberColumns = Math.ceil((((parseFloat(fieldBoxWidth[1].value) - 2 * distanceToOutsideBox) - ledWidth) / (tempDTF + ledAllowanceW)) + 1);
            //each piece has its own LEDs, so none are over a join
            updateSplit();
            splitLeds = split ? split.ledRun(split.isAlongWidth ? distanceToOutsideBox + ledWidth / 2 : distanceToOutsideBox, tempDTF) : null;
            if(split?.isAlongWidth) numberColumns = splitLeds.centres.length;
            else if(split) numberRows = splitLeds.centres.length;
            totalLEDs = numberRows * numberColumns * (fieldIsDoubleSided[1].checked ? 2 : 1);
            totalAmp = ((totalLEDs * (parseFloat(fieldLEDWatt[1].value.replace(/[^0-9\.]+/g, "")) / (fieldLoading[1].value / 100))) / fieldVoltage[1].value);
            updateLEDCode();
            const transformer = chooseTransformer();

            var allFields = [fieldLEDWatt[0], fieldLoading[0], fieldVoltage[0], fieldLEDColour[0], fieldAmpAllowance[0], fieldDimmable[0]];
            for(var a = 0; a < allFields.length; a++) {
                allFields[a].disabled = false;
                allFields[a].style.visibility = "visible";
                allFields[a].style.display = "block";
            }

            var fieldIsIlluminatedUnchecks = [fieldLEDWatt[0], fieldLoading[0], fieldVoltage[0], fieldLEDColour[0], fieldAmpAllowance[0], fieldDimmable[0]];
            if(!fieldIsIlluminated[1].checked) {
                for(var c = 0; c < fieldIsIlluminatedUnchecks.length; c++) {
                    fieldIsIlluminatedUnchecks[c].disabled = true;
                    fieldIsIlluminatedUnchecks[c].style.visibility = "hidden";
                    fieldIsIlluminatedUnchecks[c].style.display = "none";
                }
            }

            var fieldMakeInhouseUnchecks = [fieldLEDWatt[0], fieldLoading[0], fieldVoltage[0], fieldAmpAllowance[0], fieldIsDoubleSidedReinforcementRequired[0], fieldIsDoubleSidedReinforcementMaterial[0]];
            if(!fieldMakeInhouse[1].checked) {
                for(var d = 0; d < fieldMakeInhouseUnchecks.length; d++) {
                    fieldMakeInhouseUnchecks[d].disabled = true;
                    fieldMakeInhouseUnchecks[d].style.visibility = "hidden";
                    fieldMakeInhouseUnchecks[d].style.display = "none";
                }
                fieldIsDoubleSidedReinforcementRequired[1].checked = false;
            }

            fieldHasBack[0].style.display = fieldMakeInhouse[1].checked && !fieldIsIlluminated[1].checked ? "block" : "none";

            //only the face types that suit the box; the chosen one is kept unless it no longer applies
            const acrylicTypeSelected = (fieldBoxDepth[1].selectedIndex == 0 || fieldBoxDepth[1].selectedIndex == 2);
            const allowedFaceTypes = acrylicTypeSelected ? [0, 1, 2, 3, 4] : [5, 6];
            fieldFaceTypeOptions.forEach((option, index) => {
                const isAllowed = allowedFaceTypes.includes(index);
                option.disabled = !isAllowed;
                option.style.display = isAllowed ? "block" : "none";
            });
            if(!allowedFaceTypes.includes(fieldFaceType[1].selectedIndex)) fieldFaceType[1].selectedIndex = allowedFaceTypes[0];

            updatePreview(transformer, totalQuantity.qty * (transformer?.i_totalComputedQuantity ?? 0));
            faceReminder.hidden = !acmFace();
            faceReminder.querySelector("span").textContent = acmFace() ? "The box will be created without a face. Use the 3D letters menu to create the " + acmFace() + " face." : "";
            thisClass._syncCards();
        }

        //********************************************//
        //                  CREATE CB ITEMS
        //********************************************//
        /** @param {{existingProductNo?: number}} options existingProductNo = add to that product (its name, wording and quantity are kept); left out = make a new product */
        async function createLightboxProduct({existingProductNo = null} = {}) {
            thisClass.minimize();
            const isNewProduct = existingProductNo === null;
            var partIndex = 0;

            var makeInhouse = fieldMakeInhouse[1].checked;
            var makeInhouse_OutsourceMarkup = parseFloat(fieldMakeInhouse_OutsourceOption_Markup[1].value);
            var makeInhouse_OutsourceCost = parseFloat(fieldMakeInhouse_OutsourceOption_Cost[1].value);
            var boxWidth = parseFloat(fieldBoxWidth[1].value);
            var boxHeight = parseFloat(fieldBoxHeight[1].value);
            var boxQty = totalQuantity.qty;
            var boxIsDoubleSided = fieldIsDoubleSided[1].checked;
            var boxDoubleSided_RequiresReinforcement = fieldIsDoubleSidedReinforcementRequired[1].checked;
            var boxDoubleSided_ReinforcementMaterial = fieldIsDoubleSidedReinforcementMaterial[1].value;
            var boxDepth = parseFloat(fieldBoxDepth[1].value);
            var isIlluminated = fieldIsIlluminated[1].checked;
            var faceType = fieldFaceType[1].value;
            var sprayFinish = fieldSprayFinish[1].value;
            var sprayColour = fieldSprayColour[1].value;
            var sprayType = fieldSprayType[1].value;
            var ledColour = fieldLEDColour[1].value;

            //----------MAKE INHOUSE-----------//
            var IH_OS;
            if(makeInhouse) IH_OS = "IH";
            else IH_OS = "OS";

            //----------NON ILLUMINATED-------//
            var BOX_LIGHTBOX;
            if(isIlluminated) BOX_LIGHTBOX = "LIGHTBOX";
            else BOX_LIGHTBOX = "NONILLUMINATED BOX";

            //-----------FACE TYPE------------//
            var FACETYPE;
            console.log(faceType);
            if(faceType == '4.5mm Opal Acrylic with Printed Translucent Vinyl and Laminate' || faceType == 'Acrylic (Blank)' || faceType == 'none (Acrylic type)') FACETYPE = "(Acrylic face Type)";
            else if(faceType == 'Flexface Banner' || faceType == 'none (Flexface type)') FACETYPE = "(Flex-face Banner Type)";
            else if(faceType == 'ACM Push-through Type') FACETYPE = "(ACM Push-through Type)";
            else if(faceType == 'ACM Intracut Type') FACETYPE = "(ACM Intracut Type)";
            else {
                alert('Face type not currently supported with current in-house manufacture. Outsource required');
            }

            //-----------ADD QUICK PRODUCT-----------//
            //await AddQuickProduct("LIGHTBOX"+" "+FACETYPE + " - "+IH_OS);
            if(isNewProduct) await AddBlankProduct();

            //productIndex++;

            var productNo = isNewProduct ? getNumProducts() : existingProductNo;
            var productIndex = productNo;
            const existingProduct = isNewProduct ? null : ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
            if(existingProduct) {
                partIndex = getNumPartsInProduct(productNo);
                //GroupParts groups every ticked part, so parts already ticked in this product would join the lightbox's groups
                existingProduct.Parts().forEach(part => part.PartGroupSelected?.(false));
            }

            partIndex = await thisClass.createSerializedStatePart(productIndex, partIndex, {
                payload: {
                    lightboxState: {
                        boxDepthSelectedIndex: fieldBoxDepth[1].selectedIndex,
                        boxDepth: fieldBoxDepth[1].value,
                        faceType: fieldFaceType[1].value,
                        sprayColour: fieldSprayColour[1].value
                    },
                    productionState: thisClass._lightboxProduction?.getSerializedState?.() || null,
                    installState: thisClass._lightboxInstall?.getSerializedState?.() || null,
                    artworkState: thisClass._lightboxArtwork ? {
                        required: !!thisClass._lightboxArtwork.required,
                        artworkTimeMins: thisClass._lightboxArtwork.artworkTimeMins ?? 0,
                        artworkCreateInNewItem: !!thisClass._lightboxArtwork.artworkCreateInNewItem
                    } : null
                }
            });

            if(isNewProduct) await setProductName(productIndex, "LIGHTBOX " + FACETYPE + " - " + IH_OS);

            //------------FACE-----------//
            if(faceType == 'Acrylic (Blank)') {
                await q_AddPart_DimensionWH(productIndex, partIndex, true, "Acrylic - (sqm) - Opal 2440x1220x4.5 (Mulfords)", boxIsDoubleSided ? 2 : 1, boxWidth - faceToBoxReductionAmount, boxHeight - faceToBoxReductionAmount, "[FACE] Acrylic - (sqm) - Opal 2440x1220x4.5 (Mulfords)", null, false);
                partIndex++;
            } else if(faceType == 'none (Acrylic type)') {
                //nothing to do.
            } else if(faceType == '4.5mm Opal Acrylic with Printed Translucent Vinyl and Laminate') {
                await q_AddPart_DimensionWH(productIndex, partIndex, true, "Acrylic - (sqm) - Opal 2440x1220x4.5 (Mulfords)", boxIsDoubleSided ? 2 : 1, boxWidth - faceToBoxReductionAmount, boxHeight - faceToBoxReductionAmount, "[FACE] Acrylic - (sqm) - Opal 2440x1220x4.5 (Mulfords)", null, true);
                partIndex++;
                await q_AddPart_DimensionWH(productIndex, partIndex, true, VinylLookup["Translucent Printed"], boxIsDoubleSided ? 2 : 1, boxWidth - faceToBoxReductionAmount, boxHeight - faceToBoxReductionAmount, "[FACE] " + VinylLookup["Translucent Printed"], null, true);
                partIndex++;
                await q_AddPart_DimensionWH(productIndex, partIndex, true, LaminateLookup["Translucent"], boxIsDoubleSided ? 2 : 1, boxWidth - faceToBoxReductionAmount, boxHeight - faceToBoxReductionAmount, "[FACE] " + LaminateLookup["Translucent"], null, true);
                partIndex++;
                await q_AddPart_DimensionWH(productIndex, partIndex, true, "zProduction - Opal 4.5mm (Translucent)/sqm", boxIsDoubleSided ? 2 : 1, boxWidth - faceToBoxReductionAmount, boxHeight - faceToBoxReductionAmount, "[FACE] Production - Opal 4.5mm (Translucent)/sqm", null, true);
                partIndex++;
                await GroupParts(productIndex);
            } else if(faceType == 'none (Flexface type)') {
                //nothing to do.
            } else if(faceType == 'Flexface Banner') {
                await q_AddPart_DimensionWH(productIndex, partIndex, true, "Banner - MMT - Lightbox, Illuminated only at night, Life 4 years", boxIsDoubleSided ? 2 : 1, boxWidth + 65, boxHeight + 65, "[FACE] Banner - MMT - Lightbox, Illuminated only at night, Life 4 years", null, false);
                partIndex++;
            } else if(acmFace()) {
                //nothing to do: the face is made in the 3D menu
            } else {
                alert("Face type not supported");
            }

            if(IH_OS == "IH") {
                //----------------EXTRUSION--------------//
                //TODO: IH Flexface Extrusion
                //a double-sided flexface box can't have its flexface capping taken off, so it's the acrylic extrusion with 70x40 angle capping
                const isBannerOnAcrylicExtrusion = FACETYPE == "(Flex-face Banner Type)" && boxIsDoubleSided;
                if(FACETYPE != "(Flex-face Banner Type)" || isBannerOnAcrylicExtrusion) {
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "Extrusion - Lightbox SS 150D Aluminium Mill (DIR 263)", boxIsDoubleSided ? 2 : 1, boxWidth * 2 + boxHeight * 2, null, "[BOX] Extrusion",
                        split ? extrusionCutText(boxWidth, boxHeight, boxIsDoubleSided ? 2 : 1) : "Cut To: \n" +
                        "Width: " + 2 * (boxIsDoubleSided ? 2 : 1) + " @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: " + 2 * (boxIsDoubleSided ? 2 : 1) + " @ " + boxHeight + "mm mitred (per box)\n",
                        true);
                    partIndex++;
                    //----------------CAPPING--------------//
                    let cappingPart = "Angle - Aluminium 25x25x1.6", cappingDescription = "[BOX] Capping", cappingNote = "";
                    if(isBannerOnAcrylicExtrusion) {
                        cappingPart = "Angle - Aluminium 70x40x1.6";
                        cappingDescription = "[BOX] Capping 70x40x1.6 Angle";
                        if(!predefinedParts_Name_Id.some(part => part.key === cappingPart)) {
                            //not in Corebridge (Dec 2026): the closest weight of 1.6 mm angle stands in for its price
                            cappingPart = "Angle - Aluminium 50x50x1.6";
                            cappingNote = "Use 70x40x1.6 angle (priced as 50x50x1.6)\n";
                            Toast.warn("Corebridge has no 'Angle - Aluminium 70x40x1.6' part, so the capping is priced as 50x50x1.6.", 10000, {position: "top-right"});
                        }
                    }
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, cappingPart, boxIsDoubleSided ? 2 : 1, boxWidth * 2 + boxHeight * 2, null, cappingDescription,
                        cappingNote + "Cut To: \n" +
                        "Width: " + 2 * (boxIsDoubleSided ? 2 : 1) + " @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: " + 2 * (boxIsDoubleSided ? 2 : 1) + " @ " + boxHeight + "mm mitred (per box)\n",
                        true);
                    partIndex++;
                    await GroupParts(productIndex);

                    //----------------SAILTRACK--------------//
                    if(isBannerOnAcrylicExtrusion) {
                        await q_AddPart_DimensionWH(productIndex, partIndex, true, "Sailtrack - (perimeter) - Aluminium Mill", 2, boxWidth, boxHeight, "[BOX] Sailtrack - Aluminium Mill", null, false);
                        partIndex++;
                    }

                    //----------------GUSSETS--------------//
                    const gussets = isBannerOnAcrylicExtrusion ? getGussets(boxWidth, boxHeight) : null;
                    if(gussets?.perBox > 0) {
                        await q_AddPart_DimensionWH(productIndex, partIndex, true, "Aluminium - (sqm) - 2400x1200x3 Mill (Ullrich)", gussets.perBox, 72, 103, "[BOX] Gussets",
                            "3mm aluminium, welded to the wall and the foot of the extrusion, about every " + gussetSpacing + "mm\n" +
                            "Width walls: " + gussets.alongWidth + " each (top and bottom, both sides)\n" +
                            "Height walls: " + gussets.alongHeight + " each (left and right, both sides)",
                            false);
                        partIndex++;
                    }
                } else if(FACETYPE == "(Flex-face Banner Type)") {
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "Extrusion - Aluminium Lightbox Flexface 150 (Box)", boxIsDoubleSided ? 2 : 1, boxWidth * 2 + boxHeight * 2 - 4, null, "[BOX] Extrusion",
                        split ? extrusionCutText(boxWidth, boxHeight, 1) : "Cut To: \n" +
                        "Width: " + (2 * (boxIsDoubleSided ? 2 : 1) - 4) + " @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: " + (2 * (boxIsDoubleSided ? 2 : 1) - 4) + " @ " + boxHeight + "mm mitred (per box)\n",
                        false);
                    partIndex++;
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "Extrusion - Aluminium Lightbox Flexface 150 (Capping)", boxIsDoubleSided ? 2 : 1, boxWidth * 2 + boxHeight * 2, null, "[BOX] Capping",
                        "Cut To: \n" +
                        "Width: " + (2 * (boxIsDoubleSided ? 2 : 1)) + " @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: " + (2 * (boxIsDoubleSided ? 2 : 1)) + " @ " + boxHeight + "mm mitred (per box)\n",
                        false);
                    partIndex++;
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "Extrusion - Aluminium Lightbox Flexface 150 (Sailtrack)", boxIsDoubleSided ? 2 : 1, (boxWidth - 20) * 2 + (boxHeight - 20) * 2, null, "[BOX] Sailtrack",
                        "Cut To: \n" +
                        "Width: " + (2 * (boxIsDoubleSided ? 2 : 1) - 20) + " @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: " + (2 * (boxIsDoubleSided ? 2 : 1) - 20) + " @ " + boxHeight + "mm mitred (per box)\n",
                        false);
                    partIndex++;
                }

                //--------------JOINERS--------------//
                if(split) {
                    const isFlexface = FACETYPE == "(Flex-face Banner Type)" && !isBannerOnAcrylicExtrusion, joiners = split.joinerCount(boxIsDoubleSided ? 2 : 1);
                    //Corebridge has no 12x12 RHS (Dec 2026): 20x20 stands in for its price
                    const ownPart = "RHS - Aluminium 12x12x1.6", joinerPart = isFlexface && predefinedParts_Name_Id.some(part => part.key === ownPart) ? ownPart : "RHS - Aluminium 20x20x3";
                    const joinerSize = isFlexface ? "12x12" : "20x20", isStandIn = isFlexface && joinerPart !== ownPart;
                    if(isStandIn) Toast.warn("Corebridge has no 'RHS - Aluminium 12x12' part, so the joiner blocks are priced as 20x20x3.", 10000, {position: "top-right"});
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, joinerPart, joiners, LightboxSplit.JOINER_MM, null, "[JOIN] Joiner blocks " + joinerSize + " RHS",
                        (isStandIn ? "Use 12x12 RHS (priced as 20x20x3)\n" : "") +
                        plural(split.joins.length, "join") + ": " + LightboxSplit.JOINERS_PER_END + " blocks in each extrusion end that's joined, fixed half way into one end (male), the other end slides on (female)\n" +
                        LightboxSplit.SCREWS_PER_HALF + " screws through each half of every block (" + 2 * LightboxSplit.SCREWS_PER_HALF + " a block), " + split.screwCount(boxIsDoubleSided ? 2 : 1) + " per box. Screw the female ends at install",
                        false);
                    partIndex++;
                }

                //--------------SUPPORTS--------------//
                if(!boxDoubleSided_RequiresReinforcement && split) {
                    //between the joins, then one each side of every join
                    const sidesOfBox = boxIsDoubleSided ? 2 : 1, isAcross = split.isAlongWidth;
                    const lengths = isAcross ? split.memberCentres(supportSpacing).map(() => boxHeight - supportReductionAmount)
                        : Array(Math.ceil(Math.abs(boxWidth / supportSpacing - 1))).fill(split.cutLengths(supportReductionAmount / 2, LightboxSplit.SUPPORT_MM)).flat();
                    for(const {length, count} of LightboxSplit.tally(lengths)) {
                        await q_AddPart_DimensionWH(productIndex, partIndex, true, "RHS - Aluminium 25x25x3", count * sidesOfBox, length, null, "[Supports every " + supportSpacing + "mm centers at most]", null, false);
                        partIndex++;
                    }
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "RHS - Aluminium 25x25x3", split.joins.length * 2 * sidesOfBox, (isAcross ? boxHeight : boxWidth) - supportReductionAmount, null,
                        "[JOIN] Supports, one each side of a join", "Welded to the extrusion at both ends, " + (isAcross ? "upright" : "level") + ", flush with the end of the piece. The LED panel's edge sits on it", false);
                    partIndex++;
                } else if(!boxDoubleSided_RequiresReinforcement) {
                    var numSupports = 0;
                    var supportLength = 0;
                    var supportExactSpacing = 0;
                    if(supportOrientation == 'vertical') {
                        numSupports = Math.ceil(Math.abs((boxWidth / supportSpacing) - 1)) * (boxIsDoubleSided ? 2 : 1);
                        supportExactSpacing = roundNumber(boxWidth / (numSupports / (boxIsDoubleSided ? 2 : 1) + 1), 1);//numSupports covers both sides
                        supportLength = boxHeight - supportReductionAmount;
                    } else {
                        numSupports = Math.ceil(Math.abs((boxHeight / supportSpacing) - 1)) * (boxIsDoubleSided ? 2 : 1);
                        supportExactSpacing = roundNumber(boxHeight / (numSupports / (boxIsDoubleSided ? 2 : 1) + 1), 1);//numSupports covers both sides
                        supportLength = boxWidth - supportReductionAmount;
                    }
                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "RHS - Aluminium 25x25x3", numSupports, supportLength, null, "[Supports every " + supportExactSpacing + "mm centers]", null, false);
                    partIndex++;
                }

                //--------DOUBLE-SIDED REINFORCING FRAME---------//
                else {
                    var depthAddedByReinforcing = boxDoubleSided_ReinforcementMaterial.split('x')[0];
                    boxDepth = parseFloat(boxDepth) + parseFloat(depthAddedByReinforcing);
                    ACMReductionAmount = ACMReductionAmount_IfReinforced;

                    var numSupports_ReinforcedFrame = 0;
                    var supportLength_ReinforcedFrame = 0;
                    if(supportOrientation == 'vertical') {
                        numSupports_ReinforcedFrame = Math.ceil(Math.abs((boxWidth / supportSpacing_ReinforcedFrame) - 1));
                        supportLength_ReinforcedFrame = boxHeight - depthAddedByReinforcing * 2;
                    } else {
                        numSupports_ReinforcedFrame = Math.ceil(Math.abs((boxHeight / supportSpacing_ReinforcedFrame) - 1));
                        supportLength_ReinforcedFrame = boxWidth - depthAddedByReinforcing * 2;
                    }
                    var perimeter = boxWidth * 2 + boxHeight * 2;
                    var totalLength = perimeter + supportLength_ReinforcedFrame * numSupports_ReinforcedFrame;
                    let closingText = "";
                    if(split) {
                        //every piece is a whole frame: its walls are cut at the joins and closed off by one more length each side
                        const isAcross = split.isAlongWidth, closers = split.joins.length * 2, closerLength = (isAcross ? boxHeight : boxWidth) - depthAddedByReinforcing * 2;
                        const inner = isAcross ? split.memberCentres(supportSpacing_ReinforcedFrame).map(() => supportLength_ReinforcedFrame)
                            : Array(numSupports_ReinforcedFrame).fill(split.cutLengths(Number(depthAddedByReinforcing), Number(depthAddedByReinforcing))).flat();
                        totalLength = perimeter + inner.reduce((sum, length) => sum + length, 0) + closers * closerLength;
                        closingText = extrusionCutText(boxWidth, boxHeight, 1) + "Closing the pieces at the joins: " + closers + " @ " + closerLength + "mm (per box)\n" +
                            "Supports: " + (LightboxSplit.tally(inner).map(({length, count}) => count + " @ " + length + "mm").join(", ") || "none") + " (per box)";
                    }
                    var partText = closingText ||
                        "Cut To: \n" +
                        "Width: 2 @ " + boxWidth + "mm mitred (per box)\n" +
                        "Height: 2 @ " + boxHeight + "mm mitred (per box)\n" +
                        "Supports: " + numSupports_ReinforcedFrame + " @ " + supportLength_ReinforcedFrame + "mm (per box)";

                    await q_AddPart_DimensionWH(productIndex, partIndex, true, "RHS - Aluminium " + boxDoubleSided_ReinforcementMaterial, 1, totalLength, null, "[BOX] Double-sided Reinforcing Frame", partText, false);
                    partIndex++;
                }

                //the outside faces that are painted (2pac's litres), and the area powdercoating is charged on
                const coating = Powdercoat.lightbox({extrusion: getExtrusion(), width: boxWidth, height: boxHeight, sides: boxIsDoubleSided ? 2 : 1, frameDepth: boxDoubleSided_RequiresReinforcement ? parseFloat(boxDoubleSided_ReinforcementMaterial) : 0});

                //--------------2PAC---------------//
                if(sprayType == "2pac") {
                    var boxLnm = (boxWidth * 2 + boxHeight * 2) / 1000;
                    var litresPaintRequired = coating.sqm * spraying_2pac_LitrePerM2;

                    await q_AddPart_Painting(productIndex, partIndex, true, false, 1, litresPaintRequired, 15, 2, 60, 15, boxLnm * spray_MinsPerLnm, "[PAINTING] 2Pac");
                    partIndex++;
                }

                //--------------POWDERCOATING---------------//
                if(sprayType == "Powdercoat") {
                    const capping = coating.areas.find(({part}) => part === "capping");
                    for(const {part, width, height, sqm} of coating.charged.items) {
                        await q_AddPart_DimensionWH(productIndex, partIndex, true, "Outsource - (sqm) - Powdercoating (ACE) Coat Only", 1, width, height, "[PAINTING] Powdercoat " + part + ", coat only",
                            roundNumber(sqm, 3) + " m2 per box: " + (part === "box" ? width + " x " + height + "mm, one face only (the room the box takes in the powdercoater's booth)" :
                                "outside faces " + capping.side + " + " + capping.front + "mm" + (capping.count > 1 ? " x " + capping.count + " sides" : "") + ", " + width + "mm round the box"),
                            false);
                        partIndex++;
                    }
                }

                //-------------ACM BACK----------------------//
                //one for each piece
                if(hasBackPanel()) {
                    const panels = split ? LightboxSplit.tally(split.sizes).map(({length, count}) => ({count, width: split.isAlongWidth ? length : boxWidth, height: split.isAlongWidth ? boxHeight : length})) : [{count: 1, width: boxWidth, height: boxHeight}];
                    for(const panel of panels) {
                        await q_AddPart_DimensionWH(productIndex, partIndex, true, ACMLookup["2mm White Gloss"], panel.count * (boxIsDoubleSided ? 2 : 1), panel.width, panel.height, isIlluminated ? "[LED] ACM Panel" : "[BOX] ACM Back Panel",
                            false);
                        partIndex++;
                    }
                }

                //-------------LED----------------------//
                if(isIlluminated) {
                    const led = findLEDPart(), ledCode = fieldLEDCode[1].value.trim();
                    await AddPart(led.part, productIndex);
                    partIndex++;
                    await setPartQty(productIndex, partIndex, totalLEDs);
                    await setPartDescription(productIndex, partIndex, '[LED] ' + led.name + " " + led.voltage + (ledCode ? " (" + ledCode + ")" : ""));
                    await savePart(productIndex, partIndex);

                    //TRANSFORMER
                    const {name: transformerName, i_totalComputedQuantity: transformerQty} = chooseTransformer();
                    await AddPart(transformerName, productIndex);
                    partIndex++;
                    await setPartQty(productIndex, partIndex, transformerQty);
                    await setPartDescription(productIndex, partIndex, '[LED] ' + transformerName);
                    await savePart(productIndex, partIndex);

                    //PRODUCTION
                    await AddPart("Production (ea)", productIndex);
                    partIndex++;
                    var ledMins = roundNumber(productionMinsPerLED * totalLEDs, 2);
                    await setProductionTime(productIndex, partIndex, ledMins);
                    await setPartDescription(productIndex, partIndex, "[LED] Production at (" + (60 / productionMinsPerLED) + " LED/h) = " + ledMins + "mins");
                    await savePart(productIndex, partIndex);
                }
            }
            else {
                await AddPart("Outsource - Sambo (ea)", productIndex);
                partIndex++;
                await setPartVendorCostEa(productIndex, partIndex, zeroIfNaNNullBlank(makeInhouse_OutsourceCost));
                await setPartMarkupEa(productIndex, partIndex, makeInhouse_OutsourceMarkup);
                await setPartDescription(productIndex, partIndex, "[BOX] Outsource (Sambo)");
                await savePart(productIndex, partIndex);
            }

            partIndex = await production.Create(productIndex, partIndex);
            partIndex = await artwork.Create(productIndex, partIndex);
            partIndex = await install.Create(productIndex, partIndex);

            //PRODUCT DESCRIPTION
            var productSummary = BOX_LIGHTBOX + ": <br>"
                + "<ul><li>" + boxWidth + "mmW x " + boxHeight + "mmH x " + boxDepth + "mmD</li>"
                + "<li>" + (boxIsDoubleSided ? "Double-Sided" : "Single-Sided") + "</li>"
                + "<li>Finished in " + sprayFinish + " " + sprayColour + " " + sprayType + " paint</li>"
                + "<li>" + (isIlluminated ? ledColour + " Bright Direct LED Lighting " : "No LED Lighting") + "</li></ul>"
                + "<br>FACE: <br>"
                + "<ul><li>" + faceType + "</li></ul>"
                + (install.required ? "<br>Includes Install<br>" : "<br>Supply Only or Install Separately</br>")
                + (artwork.required ? "<br>Includes Artwork<br>" : "<br>Artwork Separately");
            //+
            if(isNewProduct) {
                await setProductSummary(productIndex, productSummary);

                //-----------SET PRODUCT QUANTITY----------//
                await setProductQty(productIndex, boxQty);
            } else {
                //the parts are per box, so the product's own quantity decides how many boxes are charged
                const existingQty = Number(existingProduct.Qty());
                if(existingQty !== Number(boxQty)) {
                    Toast.warn("Product " + productNo + " has a quantity of " + existingQty + ", but the menu's Total Quantity is " + boxQty + ". The parts are per box, so check the product's quantity.", 10000, {position: "top-right"});
                }
            }

            Toast.notify("Done.", 3000, {position: "top-right"});
        }

        lightboxUpdate();

        this._guide = new MenuGuide(this, guideSteps, {fieldsClass: "lb-form", onFieldsReturned: () => this._syncCards()});
        page.querySelector(".lb-pageheader > button").addEventListener("click", () => this._guide.open());
        if(!LHSMenuWindow.isRestoring) this._guide.open();

        //this.interval = setInterval(() => {this.tick();}, 1000 / 2);
    }

    hide() {
        this._guide?.close();
        super.hide();
        //clearInterval(this.interval);
    }

    tick() {
        this.tickUpdate();
    }

    tickUpdate() {

    }
}
