class WindowMenu extends LHSMenuWindow {
    #rows = [
        /*
        {
            uniqueID: null,
            artworkObject: null,
        }
        */
    ];

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook();
        this.catchEnter();
        this.container.classList.add("ts-windowmenu");
    }

    show() {
        super.show();

        this.clearFooter();
        this.#rows = []; //or each row would get the artwork of one from the last time this was open
        this.createContent();
    }

    createContent() {
        const page = this.getPage(0);
        const footer = this.footer;
        const thisClass = this;
        const form = this.addDarkForm("Window graphics");

        const rowsContainer = document.createElement("div");
        rowsContainer.className = "wm-rows";
        const addRowButton = WindowMenu.#makeButton("Add window graphic", "plus", addRow);
        form.append(rowsContainer, addRowButton);

        function numberRows() {
            rowsContainer.querySelectorAll(".wm-row > .mc-head h3").forEach((heading, i) => {heading.textContent = "Window graphic " + (i + 1);});
        }

        function addRow() {
            const uniqueRowID = "ROW-" + generateUniqueID();

            const row = document.createElement("div");
            row.className = "lb-card wm-row";
            row.id = "windowField_Row";
            rowsContainer.appendChild(row);
            MenuCard.addHeading(row, "Window graphic", "frame");
            const body = row.querySelector(".mc-body");

            row.querySelector(".mc-arrow").before(WindowMenu.#makeRemoveButton("Remove this window graphic", () => {
                thisClass.#rows = thisClass.#rows.filter(other => other.uniqueID !== uniqueRowID);
                row.remove();
                numberRows();
            }));

            const types = MenuCard.addRow(body);
            const vinylType = createDropdown_Infield("Type", 0, null,
                [createDropdownOption("Whiteback", "Whiteback"),
                createDropdownOption("Greyback", "Greyback"),
                createDropdownOption("Oneway Vision (Laminated)", "Oneway Vision (Laminated)"),
                createDropdownOption("Oneway Vision (Un-Laminated)", "Oneway Vision (Un-Laminated)"),
                createDropdownOption("Whiteback Reverse (Inside Apply)", "Whiteback Reverse (Inside Apply)"),
                createDropdownOption("Frosting (Blank)", "Frosting (Blank)"),
                createDropdownOption("Frosting (Printed)", "Frosting (Printed)")], updateCalculatedFields, types);
            vinylType[1].id = "windowField_VinylType";
            const cuttingType = createDropdown_Infield("Cutting type", 0, null,
                [createDropdownOption("Rectangular", "Rectangular"),
                createDropdownOption("Circular or Plotted 1-piece", "Circular or Plotted 1-piece"),
                createDropdownOption("Cut Lettering or Intracut", "Cut Lettering or Intracut")], updateCalculatedFields, types);
            cuttingType[1].id = "windowField_CuttingType";

            const sizes = document.createElement("div");
            sizes.className = "wm-sizes";
            body.append(sizes, WindowMenu.#makeButton("Add size", "plus", addSizeGroup));

            const production = createInputCalculated_Infield("Production mins (1 person, $135/h)", 0, null, null, true, MenuCard.addRow(body));
            production[1].id = "windowField_Production";
            production[0].classList.add("wm-calculated");

            const install = WindowMenu.#makeInstall(body);

            const artwork = new Artwork(body, null, function() { });
            const artworkCard = MenuCard.fromSubMenu(artwork, "Artwork", "artwork");
            artworkCard.classList.add("wm-part");
            artworkCard.querySelector(".mc-body").append(MenuCard.timeRow(artwork.timeFields, "Artwork"));
            MenuCard.addAdvanced(artworkCard, artwork.advanced);
            MenuCard.addSummary(artworkCard, () => [MenuCard.timeSummary(...artwork.timeFields.map(([, input]) => input.value))]);

            thisClass.#rows.push({
                uniqueID: uniqueRowID,
                artworkObject: artwork,
                install
            });

            addSizeGroup();
            const updateSummary = MenuCard.addSummary(row, () => [{text: vinylType[1].value}, {text: WindowMenu.#getSqm(row) + " m²"}]);
            numberRows();

            function addSizeGroup() {
                const size = document.createElement("div");
                size.className = "wm-size";
                sizes.append(size);
                createInput_Infield("Quantity", null, null, updateCalculatedFields, size, true, 1)[1].id = "windowField_Qty";
                createInput_Infield("Width", null, null, updateCalculatedFields, size, true, 100, {postfix: "mm"})[1].id = "windowField_Width";
                createInput_Infield("Height", null, null, updateCalculatedFields, size, true, 100, {postfix: "mm"})[1].id = "windowField_Height";
                size.append(WindowMenu.#makeRemoveButton("Remove this size", () => {
                    size.remove();
                    updateCalculatedFields();
                    updateSummary();
                }));
            }

            function updateCalculatedFields() {
                var productionTime = 0;
                var installTime = 0;
                var quantitys = row.querySelectorAll("#windowField_Qty");
                var widths = row.querySelectorAll("#windowField_Width");
                var heights = row.querySelectorAll("#windowField_Height");
                for(var l = 0; l < quantitys.length; l++) {
                    var isRectangular = (cuttingType[1].value == "Rectangular" ? true : false);
                    var requiresLaminating = (vinylType[1].value == "Oneway Vision (Un-Laminated)" ||
                        vinylType[1].value == "Oneway Vision (Un-Laminated)" ||
                        vinylType[1].value == "Frosting (Blank)" ||
                        vinylType[1].value == "Frosting (Printed)" ? false : true);
                    var requiresPlotting = (cuttingType[1].value == "Rectangular" ? false : true);
                    productionTime += getProductionTime(quantitys[l].value, widths[l].value, heights[l].value, isRectangular, requiresLaminating, !requiresPlotting, requiresPlotting, requiresPlotting);
                    installTime += getInstallTime(quantitys[l].value, widths[l].value, heights[l].value);
                }
                $(production[2]).val(productionTime).change();
                install.setWorkedOut(installTime);
            }
        }

        async function create(multipleProductsTF) {
            thisClass.minimize();
            var rows = page.querySelectorAll("#windowField_Row");
            for(var r = 0; r < rows.length; r++) {
                var productWording = '';
                //if 'spread into multiple products' ticked then
                if(multipleProductsTF) {
                    await AddBlankProduct();
                    var productNo = getNumProducts();
                    await setProductName(productNo, "WINDOW GRAPHICS");
                    var partNo = 0;
                } else {
                    if(r == 0) {
                        await AddBlankProduct();
                        var productNo = getNumProducts();
                        await setProductName(productNo, "WINDOW GRAPHICS");
                        var partNo = 0;
                    }
                }

                var dimensionDescription = '';
                var totalSqm = 0;

                var quantitys = rows[r].querySelectorAll("#windowField_Qty");
                var widths = rows[r].querySelectorAll("#windowField_Width");
                var heights = rows[r].querySelectorAll("#windowField_Height");
                for(var l = 0; l < quantitys.length; l++) {
                    var rowSqm = parseFloat(quantitys[l].value) *
                        (parseFloat(widths[l].value) / 1000) *
                        (parseFloat(heights[l].value) / 1000);
                    totalSqm += rowSqm;
                    dimensionDescription += "x" + quantitys[l].value + " @ " + widths[l].value + "mmW " + "x " + heights[l].value + "mmH" + "\n";
                }

                let mergedAverageSqrt = Math.sqrt(totalSqm);
                let mergedAverageSqrt_mm = mergedAverageSqrt * 1000;

                var cuttingType = rows[r].querySelector("#windowField_CuttingType");

                //----------------CREATE VINYL--------------//
                var vinylType = rows[r].querySelector("#windowField_VinylType");
                switch(vinylType.value) {
                    case "Whiteback":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Whiteback"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Whiteback"], dimensionDescription, true);
                        partNo++;
                        await q_AddPart_DimensionWH(productNo, partNo, true, LaminateLookup["Gloss"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), LaminateLookup["Gloss"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally printed Whiteback Vinyl Laminated in gloss" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Whiteback Reverse (Inside Apply)":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Clear"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Clear"], dimensionDescription, true);
                        partNo++;
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Whiteback"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Whiteback"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally printed Clear Vinyl Laminated in White (for Inside Apply)" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Greyback":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Blockout"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Blockout"], dimensionDescription, true);
                        partNo++;
                        await q_AddPart_DimensionWH(productNo, partNo, true, LaminateLookup["Gloss"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), LaminateLookup["Gloss"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally printed Greyback Vinyl Laminated in gloss" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Oneway Vision (Laminated)":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Oneway Shopfront"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Oneway Shopfront"], dimensionDescription, true);
                        partNo++;
                        await q_AddPart_DimensionWH(productNo, partNo, true, LaminateLookup["3m Gloss (Standard)"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), LaminateLookup["3m Gloss (Standard)"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally printed Oneway Vinyl Laminated in gloss" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Oneway Vision (Un-Laminated)":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Oneway Shopfront"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Oneway Shopfront"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally printed Oneway Vinyl, no laminate" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Frosting (Blank)":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Frosting"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Frosting"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Blank Light-silver Frosting" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    case "Frosting (Printed)":
                        await q_AddPart_DimensionWH(productNo, partNo, true, VinylLookup["Frosting Printed"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), VinylLookup["Frosting Printed"], dimensionDescription, true);
                        partNo++;
                        productWording = "Window Graphics" +
                            "<ul>" +
                            "<li>" + "TYPE: Digitally-printed Light-silver Frosting" + "</li>" +
                            "<li>" + "CUTTING TYPE: " + cuttingType.value + "</li>" +
                            "<br>" +
                            "</ul>" +
                            "Includes Install";
                        break;
                    default:
                        alert("error");
                }


                //--------------CREATE APP-TAPE---------------//
                if(cuttingType.value == "Cut Lettering or Intracut") {
                    await q_AddPart_DimensionWH(productNo, partNo, true, AppTapeLookup["Medium Tack"], 1, roundNumber(mergedAverageSqrt_mm, 2), roundNumber(mergedAverageSqrt_mm, 2), AppTapeLookup["Medium Tack"], dimensionDescription, true);
                    partNo++;
                    await GroupParts(productNo);
                } else {
                    await GroupParts(productNo);
                }

                //--------------CREATE PRODUCTION---------------//
                var production = rows[r].querySelector("#windowField_Production");
                await AddPart("Production (ea)", productNo);
                partNo++;
                await setPartQty(productNo, partNo, 1);
                await setPartDescription(productNo, partNo, "Production");
                await setProductionTime(productNo, partNo, parseFloat(production.value));
                await savePart(productNo, partNo);

                //-------------CREATE ARTWORK------------------//
                partNo = await thisClass.#rows[r].artworkObject.Create(productNo, partNo);


                //-------------CREATE INSTALL------------------//
                const {installObject, hasTravel} = thisClass.#rows[r].install;
                if(!hasTravel()) installObject.travelMinutes = 0;
                partNo = await installObject.Create(productNo, partNo);

                await setProductSummary(productNo, productWording.replace("Includes Install", installObject.Description()));
                /*
    
                */
            }

            Toast.notify("Done.", 3000, {position: "top-right"});
        }

        footer.innerHTML = `
            <button type="button" class="ld-action ld-primary" title="A product for each window graphic">Create Multiple Products</button>
            <button type="button" class="ld-action" title="One product with every window graphic in it">Create Merged Product</button>`;
        footer.querySelectorAll("button").forEach((button, i) => button.addEventListener("click", () => create(i === 0)));
    }

    /**
     * A window graphic's Installation card, the same as the Lightbox menu's, with setup / travel in it. Its time follows the sizes until another is typed over it.
     * @returns {{installObject: Install, hasTravel: () => boolean, setWorkedOut: (mins: number) => void}}
     */
    static #makeInstall(body) {
        const install = new Install(body, null, () => { });
        const hasRates = WorkCards.prepareInstall(install);
        const {card, syncs} = WorkCards.installCard(install, hasRates);
        card.classList.add("wm-part");
        const {rate, travelRate, travelMinutes} = install.layoutFields;
        const usual = WorkCards.RATES[1].value; //2 people
        if([...rate[1].options].some(({value}) => value === usual)) dropdownSetSelectedValue(rate[1], usual);

        //what the time was worked out as, under the times
        const note = document.createElement("div"), noteText = document.createElement("span"), useButton = document.createElement("button");
        note.className = "wm-worked";
        useButton.type = "button";
        useButton.className = "ld-smallbtn";
        useButton.textContent = "Use that";
        note.append(noteText, useButton);
        card.querySelector(".lb-crewtimes, .mc-times").after(note);
        let workedOut = 0;
        const getMins = () => install.installMinutes + install.installHours * 60 + install.installDays * 60 * dayHours;
        const isWorkedOut = () => Math.abs(getMins() - workedOut) < 0.02;
        const syncNote = () => {
            setTextIfChanged(noteText, isWorkedOut() ? "Worked out from the sizes." : "The sizes give " + workedOut + " minutes.");
            useButton.hidden = isWorkedOut();
            note.hidden = !workedOut;
        };
        const fill = () => {
            const [mins, hours, days] = getMHD(workedOut);
            install.installDays = days;
            install.installHours = hours;
            install.installMinutes = roundNumber(mins, 2);
            syncs.forEach(sync => sync());
            syncNote();
        };
        useButton.addEventListener("click", fill);

        //the tick and what it fills in, boxed like Quick Lookup
        const travelBox = document.createElement("div"), travelRow = document.createElement("div");
        travelBox.className = "lb-lookup";
        travelRow.className = "lb-row lb-two";
        const setup = createCheckbox_Infield("Include setup/travel", false, null, () => syncTravel(), travelBox);
        const rates = WorkCards.travelRates(travelRate[1]);
        if(rates) {
            dropdownSetSelectedValue(travelRate[1], rates[1].value);
            travelRow.append(WorkCards.rateButtons(travelRate, rates, "People travelling and hourly rate").buttons);
        }
        travelRow.append(travelRate[0], travelMinutes[0]);
        travelMinutes[0].removeAttribute("style");
        travelMinutes[0].querySelector("p").textContent = "Setup/travel minutes";
        travelBox.append(travelRow);
        card.querySelector(".mc-advrow").before(travelBox);
        const syncTravel = () => {
            travelRow.hidden = !setup[1].checked;
            travelBox.hidden = install.isOutsourced; //that's only a cost
        };
        $(card).on("change keyup input", () => {syncNote(); syncTravel();});
        syncTravel();
        syncNote();

        return {
            installObject: install,
            hasTravel: () => setup[1].checked,
            setWorkedOut: (mins) => {
                const isFollowing = isWorkedOut();
                workedOut = roundNumber(mins, 2);
                if(isFollowing) fill();
                else syncNote();
            }
        };
    }

    /** The square metres of all its sizes that are filled in */
    static #getSqm(row) {
        const sqm = [...row.querySelectorAll(".wm-size")].reduce((total, size) => {
            const [qty, width, height] = ["Qty", "Width", "Height"].map(name => zeroIfNaNNullBlank(size.querySelector("#windowField_" + name).value));
            return total + qty * width * height / 1000000;
        }, 0);
        return roundNumber(sqm, 2);
    }

    static #makeButton(text, icon, onClick) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ld-smallbtn ld-add";
        button.innerHTML = MenuCard.iconHtml(icon);
        button.append(text);
        button.addEventListener("click", () => onClick());
        return button;
    }

    static #makeRemoveButton(label, onClick) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "mc-iconbtn";
        button.title = "Remove";
        button.setAttribute("aria-label", label);
        button.innerHTML = MenuCard.iconHtml("cross");
        button.addEventListener("click", onClick);
        return button;
    }

    hide() {
        super.hide();
    }

}



/*
function createWindowContainer() {
    var windowContainer;
    windowContainer = document.createElement('div');
    windowContainer.id = "windowContainer";

    document.getElementsByTagName('body')[0].appendChild(windowContainer);

    windowContainer.style = "z-index:100;background-color:" + COLOUR.MediumGrey + ";color:white;width:600px;min-height:400px;position:fixed;top:82px;left:" + menuXOffset + "px;display:none;overflow:auto;";
}*/
/*function showWindowContainer() {
    
}
function hideWindowContainer() {
    windowContainer.style.display = "none";

    while(windowContainer.childElementCount > 0) {windowContainer.removeChild(windowContainer.lastChild);}
    maximizeWindowContainer();
}
function minimizeWindowContainer() {
    windowContainer.style.width = "100px";
}
function maximizeWindowContainer() {
    windowContainer.style.width = "600px";
}*/
