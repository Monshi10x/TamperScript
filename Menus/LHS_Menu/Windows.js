/**
 * Window graphics: a list of windows beside a drawing of them. The windows, their panes and what's on them are one WindowLayout, which both sides change and the quote is made from.
 * The dark look is the Lightbox menu's for the fields and the SVG windows' for the drawing (WindowDrawing); its own styles are .wm-* in Styles_Sales.css.
 *
 * It's saved with the product as windowState (the layout) and the three work cards' own states, so its fields aren't saved by their place in the page.
 */
class WindowMenu extends LHSMenuWindow {
    static #UNDO_STEPS = 60;

    #layout = new WindowLayout();
    /** @type {WindowDrawing} */
    #drawing = null;
    /** scrolls the cards; kept between openings, as the beacon watches it */
    #pane = document.createElement("div");
    #beacon;
    #list;
    #production;
    #install;
    #artwork;
    /** the cards' summaries and Advanced buttons */
    #syncs = [];
    /** the times that follow the sizes */
    #followers = [];
    #undo = [];
    #redo = [];
    /** what the last remembered change was to, so that typing a number is one step */
    #lastChange = null;
    #isCreating = false;
    /** only there when the graphics are of more than one type */
    #perTypeButton = null;

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.addPages(1);
        this.useDarkLook();
        this.container.classList.add("ts-lightboxmenu", "ts-windowmenu");
        this.#pane.className = "vm-pane";
        this.#beacon = new MissingBeacon(this, this.#pane);
        this.catchEnter(field => this.#onEnter(field));
    }

    // ----- opening and closing -----

    show() {
        this.#close();
        super.show();
        this.clearFooter();
        this.#layout = new WindowLayout();
        this.#undo = [];
        this.#redo = [];
        this.#build();
        this.#layout.add({graphics: [WindowLayout.full(WindowLayout.TYPES[0].name)]});
        this.#showAll({isNew: true});
        document.addEventListener("keydown", this.#onKey);
        document.addEventListener("paste", this.#onPaste);
        if(!LHSMenuWindow.isRestoring) this.#list.querySelector("input").focus();
    }

    hide() {
        this.#close();
        super.hide();
    }

    #close() {
        document.removeEventListener("keydown", this.#onKey);
        document.removeEventListener("paste", this.#onPaste);
        this.#drawing?.close();
        this.#drawing = null;
    }

    // ----- the cards -----

    #build() {
        const page = this.getPage(0), pane = this.#pane, form = document.createElement("div");
        pane.replaceChildren(form);
        form.className = "lb-form";
        page.replaceChildren(pane);
        page.insertAdjacentHTML("afterbegin", '<header class="ld-pageheader"><div class="ld-breadcrumb">Quick Price / Window</div><h1>Window graphics</h1></header>');

        const body = MenuCard.add(form, "Windows", "frame", {canCollapse: false}), card = body.parentElement;
        body.innerHTML = `
            <div class="wm-line wm-heads" aria-hidden="true"><span>Qty</span><span>Width</span><span>Height</span><span>Graphic</span></div>
            <div class="wm-list"></div>
            <div class="wm-adds"></div>`;
        this.#list = body.querySelector(".wm-list");
        body.querySelector(".wm-adds").append(
            WindowMenu.#makeButton("Add window", "plus", () => this.#addWindow()),
            WindowMenu.#makeButton("From a photo or SVG", "upload", () => this.#openImport())
        );

        this.#production = new Production(form, null, null);
        this.#install = new Install(form, null, null);
        this.#artwork = new Artwork(form, null, null);
        const {cards: work, syncs} = new WorkCards({production: this.#production, install: this.#install, artwork: this.#artwork}).layOut("job", {production: {title: "Production", what: "Production", icon: "manufacture"}});
        const {rate} = this.#install.layoutFields, usual = WorkCards.RATES[1].value; //2 people
        if([...rate[1].options].some(({value}) => value === usual)) dropdownSetSelectedValue(rate[1], usual);
        form.append(...work);
        const [productionCard, installCard] = work;
        this.#followers = [
            WindowMenu.#followSizes(productionCard, this.#production.timeFields, () => this.#layout.productionMins),
            WindowMenu.#followSizes(installCard, this.#install.timeFields, () => this.#layout.installMins)
        ];
        this.#syncs = [
            MenuCard.addSummary(card, () => {
                const count = this.#layout.drawn.reduce((sum, {qty}) => sum + qty, 0), checks = this.#layout.windows.filter(({note}) => note).length;
                return [{text: count ? count + (count === 1 ? " window" : " windows") : "None yet"}, ...(checks ? [{text: checks + " to check"}] : [])];
            }),
            ...syncs
        ];

        this.#drawing = new WindowDrawing(this.#layout, {
            onBefore: (what) => this.#remember(what),
            onChange: () => this.#showAll({isFromDrawing: true}),
            onUndo: () => this.#step(this.#undo, this.#redo),
            onRedo: () => this.#step(this.#redo, this.#undo),
            onSvg: (text) => this.#openImport(text),
            onSelect: (items) => this.#markRows(items.map(({window}) => window), items.map(({graphic}) => graphic))
        });
        page.append(this.#drawing.element);
        this.#drawing.start();
        this.#beacon.watch(form);

        this.footer.innerHTML = `
            <button type="button" class="ld-action ld-primary">Create Product</button>
            <button type="button" class="ld-action" title="The production and install times are shared out by area. Artwork goes on the first">Create a Product per Graphic Type</button>
            <button type="button" class="ld-action ld-drag">${MenuCard.iconHtml("grip")}Drag onto product to populate</button>`;
        const [createButton, perTypeButton, dragButton] = this.footer.children;
        this.#perTypeButton = perTypeButton;
        createButton.addEventListener("click", () => this.#create());
        perTypeButton.addEventListener("click", () => this.#create({isPerType: true}));
        dragButton.addEventListener("click", () => {
            if(this.#hasGraphics()) Toast.notify("Drag this button onto a product to add the window graphics to it.", 4000, {position: "top-right"});
        });
        //before ProductDropTarget's own dragstart, so nothing can't be dragged
        dragButton.addEventListener("dragstart", (e) => {
            if(this.#hasGraphics()) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        });
        ProductDropTarget.makeDraggable(dragButton, (productNo) => this.#create({existingProductNo: productNo}));
    }

    #hasGraphics() {
        if(this.#layout.quote.length) return true;
        Toast.warn("There are no graphics to quote yet. Give a window its size and a graphic type.", 5000, {position: "top-right"});
        return false;
    }

    /**
     * Makes a card's time follow the sizes until another is typed over it
     * @param {HTMLElement} card
     * @param {[HTMLElement, HTMLInputElement][]} fields its minutes, hours and days
     * @param {() => number} getMins
     * @returns {{update: () => void, note: () => void}} note = after its time was put back by something else
     */
    static #followSizes(card, fields, getMins) {
        const note = document.createElement("div"), text = document.createElement("span"), useButton = document.createElement("button");
        note.className = "wm-worked";
        useButton.type = "button";
        useButton.className = "ld-smallbtn";
        useButton.textContent = "Use that";
        note.append(text, useButton);
        card.querySelector(".mc-times").after(note);
        let workedOut = 0;
        const typed = () => fields.reduce((sum, [, input], i) => sum + zeroIfNaNNullBlank(input.value) * [1, 60, 60 * dayHours][i], 0), isFollowing = () => Math.abs(typed() - workedOut) < 0.02;
        const showNote = () => {
            const [mins, hours, days] = getMHD(workedOut);
            setTextIfChanged(text, isFollowing() ? "Worked out from the sizes." : "The sizes give " + MenuCard.timeSummary(roundNumber(mins, 2), hours, days).text + ".");
            useButton.hidden = isFollowing();
            note.hidden = !workedOut;
        };
        const fill = () => {
            const [mins, hours, days] = getMHD(workedOut);
            [roundNumber(mins, 2), hours, days].forEach((value, i) => $(fields[i][1]).val(value).change());
            showNote();
        };
        useButton.addEventListener("click", fill);
        $(card).on("change keyup input", showNote);
        showNote();
        return {
            note: () => {
                workedOut = getMins();
                showNote();
            },
            update: () => {
                const wasFollowing = isFollowing(), mins = getMins();
                if(mins === workedOut) return;
                workedOut = mins;
                if(wasFollowing) fill();
                else showNote();
            }
        };
    }

    // ----- the list of windows -----

    /** Everything after a change. The rows are only made again when the windows themselves are others, so a field being typed in stays */
    #showAll({isNew = false, isFromDrawing = false} = {}) {
        const {windows} = this.#layout, rows = [...this.#list.children];
        if(rows.length !== windows.length || rows.some((row, i) => row.dataset.id !== windows[i].id)) {
            const open = new Set(rows.filter(row => row.querySelector(".wm-more") && !row.querySelector(".wm-more").hidden).map(row => row.dataset.id));
            this.#list.replaceChildren(...windows.map(window => this.#makeRow(window, open.has(window.id))));
        }
        this.#fillRows();
        if(!isFromDrawing) this.#drawing.draw({isNew});
        this.#drawing.undoButton.disabled = !this.#undo.length;
        this.#drawing.redoButton.disabled = !this.#redo.length;
        this.#perTypeButton.hidden = this.#layout.quote.length < 2;
        this.#followers.forEach(({update}) => update());
        this.#syncCards();
    }

    #syncCards(options) {
        this.#syncs.forEach(sync => sync(options));
        this.#beacon.update();
    }

    #makeRow(window, isOpen) {
        const row = document.createElement("div"), id = window.id;
        row.className = "wm-window";
        row.dataset.id = id;
        const box = (key, label, attributes = 'type="number" min="0" step="1"') => `<span class="ld-num ld-plain"><input data-key="${key}" data-serialization-skip="true" ${attributes} autocomplete="off" aria-label="${label}"></span>`;
        const field = (key, label, html) => `<label class="ld-field"><span class="ld-fieldlabel">${label}</span>${html}</label>`;
        row.innerHTML = `
            <div class="wm-line">${box("qty", "Quantity", 'type="number" min="1" step="1"')}${box("width", "Width in mm")}${box("height", "Height in mm")}
                <span class="ld-select"><select data-key="type" data-serialization-skip="true" aria-label="Graphic type">
                    ${WindowLayout.TYPES.map(({name}) => `<option>${name}</option>`).join("")}<option value="">No graphic</option></select></span>
                <button type="button" class="mc-iconbtn" data-do="panes" title="Panes and name" aria-label="Panes and name"><svg class="mc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect width="18" height="16" x="3" y="4" rx="1"/><path d="M9 4v16M15 4v16"/></svg></button>
                <button type="button" class="mc-iconbtn" data-do="remove" title="Remove" aria-label="Remove this window">${MenuCard.iconHtml("cross")}</button></div>
            <div class="wm-check" hidden>${MenuCard.iconHtml("warning")}<span></span><button type="button" class="ld-smallbtn" data-do="checked">Checked</button></div>
            <div class="wm-more" ${isOpen ? "" : "hidden"}>
                ${field("across", "Panes across", box("across", "Panes across: how many, or their widths", 'type="text" placeholder="3 or 900, 1200, 900"'))}
                ${field("down", "Panes down", box("down", "Panes down: how many, or their heights", 'type="text" placeholder="1 or 600, 2100"'))}
                ${field("mullion", "Mullion", box("mullion", "Mullion width in mm"))}
                ${field("name", "Name", box("name", "Name", 'type="text" placeholder="Front door"'))}
                <div class="wm-more-buttons"><button type="button" class="ld-smallbtn" data-do="join"></button></div>
            </div>
            <div class="wm-layers" hidden></div>`;
        const find = () => this.#layout.windows.find(other => other.id === id);
        row.addEventListener("input", ({target}) => this.#onField(find(), target));
        row.addEventListener("focusin", ({target}) => {
            if(!target.closest(".wm-layers")) this.#markRows([find()]);
            if(target.matches("input")) target.select();//so typing replaces what's there
        });
        row.addEventListener("click", ({target}) => {
            const action = target.closest("[data-do]")?.dataset.do, more = row.querySelector(".wm-more");
            if(action === "panes") {
                more.hidden = !more.hidden;
                this.#fillRows();
            }
            if(action === "remove") {
                this.#remember();
                this.#layout.remove(find());
                if(!this.#layout.windows.length) this.#layout.add({graphics: [WindowLayout.full(WindowLayout.TYPES[0].name)]});
                this.#showAll();
            }
            if(action === "join") {
                this.#remember();
                this.#layout.joinQuantity(find());
                this.#showAll();
            }
            const graphic = find()?.graphics[target.closest("[data-graphic]")?.dataset.graphic];
            if(action === "pick") this.#drawing.pick(find(), graphic);
            if(action === "takeoff") {
                this.#remember();
                this.#layout.removeGraphic(find(), graphic);
                this.#showAll();
            }
            if(action === "checked") {
                this.#remember();
                find().note = "";
                this.#showAll();
            }
        });
        return row;
    }

    #onField(window, input) {
        const {key} = input.dataset, number = parseFloat(input.value);
        this.#remember(window.id + key);
        //the row's own is the lowest one
        if(key === "type") {
            if(!input.value) window.graphics.shift();
            else if(window.graphics.length) window.graphics[0].type = input.value;
            else window.graphics.push(WindowLayout.full(input.value));
        }
        else if(key === "name") window.name = input.value;
        else if(key === "qty") window.qty = number > 0 ? Math.round(number) : 0;
        else this.#layout.resize(window, {[key]: key === "across" || key === "down" ? input.value : number > 0 ? number : 0});
        this.#showAll();
    }

    /** what's in the rows, except the field being typed in */
    #fillRows() {
        [...this.#list.children].forEach((row, i) => {
            const window = this.#layout.windows[i], values = {...window, type: window.graphics[0]?.type ?? "", width: window.width || "", height: window.height || "", across: window.isFree ? "" : window.across, down: window.isFree ? "" : window.down};
            row.querySelectorAll("[data-key]").forEach(input => {
                const value = String(values[input.dataset.key]);
                if(input !== document.activeElement && input.value !== value) input.value = value;
            });
            const colours = [...new Set(window.graphics.length ? window.graphics.map(({type}) => type) : [""])].map(name => WindowLayout.typeOf(name)?.colour ?? "#55555b");
            row.style.setProperty("--wm-colour", "linear-gradient(" + colours.map((colour, n) => colour + " " + n / colours.length * 100 + "% " + (n + 1) / colours.length * 100 + "%").join(", ") + ")");
            this.#fillLayers(row.querySelector(".wm-layers"), window);
            const check = row.querySelector(".wm-check"), join = row.querySelector("[data-do=join]"), panes = row.querySelector("[data-do=panes]");
            check.hidden = !window.note;
            setTextIfChanged(check.querySelector("span"), "Check: " + window.note);
            join.hidden = !(window.qty > 1 && window.panes.length && window.qty <= 40);
            setTextIfChanged(join, "Draw all " + window.qty + " side by side, with mullions");
            panes.setAttribute("aria-expanded", String(!row.querySelector(".wm-more").hidden));
            panes.classList.toggle("wm-hasmore", window.panes.length > 1 || !!window.name);
            row.querySelector("[data-key=across]").placeholder = window.isFree ? window.panes.length + " panes, from the SVG" : "3 or 900, 1200, 900";
        });
    }

    /** What's on a window, the top one first. Only when there's more to say than the row does */
    #fillLayers(box, window) {
        const layout = this.#layout, {graphics, panes} = window, isPlain = !panes.length || !graphics.length || (graphics.length === 1 && !graphics[0].panes && layout.isFull(window, graphics[0]));
        box.hidden = isPlain;
        const html = isPlain ? "" : graphics.map((graphic, i) => {
            const {w, h, y} = layout.boxOf(window, graphic), glass = layout.glassOf(window, graphic), up = Math.round(glass.y + glass.h - y - h), type = WindowLayout.typeOf(graphic.type), under = layout.under(window, graphic).map(below => WindowLayout.typeOf(below.type).short);
            const numbers = graphic.panes?.map(number => number + 1), where = numbers ? (numbers.length === 1 ? "Pane " : "Panes ") + numbers.join(", ") + " · " : "";
            return `<div class="wm-layer" data-graphic="${i}"><button type="button" data-do="pick" title="Show it on the drawing"><i style="background:${type.colour}"></i><b>${type.short}</b><span>${where}${Math.round(w)} × ${Math.round(h)}${up ? ", " + up + " up" : ""}${under.length ? " · on " + [...new Set(under)].join(" and ") : ""}</span></button>
                <button type="button" class="mc-iconbtn" data-do="takeoff" title="Remove this graphic" aria-label="Remove ${type.short}">${MenuCard.iconHtml("cross")}</button></div>`;
        }).reverse().join("");
        if(box.dataset.shown === html) return;
        box.dataset.shown = html;
        box.innerHTML = html;
    }

    /** @param {object[]} [graphics] the selected ones */
    #markRows(windows, graphics = []) {
        [...this.#list.children].forEach((row, i) => {
            const window = this.#layout.windows[i];
            row.classList.toggle("wm-current", windows.includes(window));
            row.querySelectorAll(".wm-layer").forEach(line => line.classList.toggle("wm-picked", graphics.includes(window.graphics[line.dataset.graphic])));
        });
    }

    #addWindow() {
        this.#remember();
        const last = this.#layout.windows.at(-1);
        this.#layout.add({graphics: [WindowLayout.full(last?.graphics[0]?.type ?? WindowLayout.TYPES[0].name)]});
        this.#showAll();
        this.#list.lastElementChild.querySelector("input").focus();
    }

    /** Enter goes along the row, and on to a new window after the last */
    #onEnter(field) {
        const line = field.closest(".wm-window > .wm-line");
        if(!line) return;
        const inputs = [...line.querySelectorAll("input")], next = inputs[inputs.indexOf(field) + 1] ?? line.parentElement.nextElementSibling?.querySelector("input");
        if(next) next.focus();
        else this.#addWindow();
    }

    // ----- undo, keys and pasting -----

    /** Call before a change. @param {string} [what] the same as the last time = still the same step */
    #remember(what = null) {
        if(what && what === this.#lastChange) return;
        this.#lastChange = what;
        this.#undo.push(this.#layout.toJson());
        if(this.#undo.length > WindowMenu.#UNDO_STEPS) this.#undo.shift();
        this.#redo = [];
    }

    #step(from, to) {
        if(!from.length) return;
        to.push(this.#layout.toJson());
        this.#layout.load(from.pop());
        this.#lastChange = null;
        document.activeElement?.blur?.();//or that field keeps what was typed
        this.#showAll();
    }

    get #isBehind() {return !!document.querySelector(".lp-modal") || this.container.style.display === "none";}

    #onKey = (event) => {
        if(this.#isBehind) return;
        const isTyping = event.target.matches?.("input:not([type=checkbox]), textarea, select, [contenteditable=true]");
        if((event.ctrlKey || event.metaKey) && !event.altKey && ["z", "y"].includes(event.key.toLowerCase()) && (!isTyping || this.#list.contains(event.target))) {
            event.preventDefault();
            const isRedo = event.key.toLowerCase() === "y" || event.shiftKey;
            this.#step(isRedo ? this.#redo : this.#undo, isRedo ? this.#undo : this.#redo);
        } else if(!isTyping && this.#drawing.onKey(event)) event.preventDefault();
    };

    #onPaste = (event) => {
        if(this.#isBehind || event.target.matches?.("textarea, [contenteditable=true]")) return;
        const text = event.clipboardData?.getData("text") ?? "";
        if(!/<svg[\s>]/i.test(text)) return;
        event.preventDefault();
        this.#openImport(text);
    };

    // ----- from a photo or SVG -----

    /** @param {string} [text] an SVG that's already here */
    #openImport(text = "") {
        const hasWindows = this.#layout.drawn.length > 0;
        let found = null;
        const use = (isAdding) => {
            const {layout} = found;
            this.#remember();
            if(isAdding) {
                const {x, y, w} = this.#layout.bounds, at = layout.bounds;
                this.#layout.drawn.forEach(window => {window.isPlaced = true;});
                layout.windows.forEach(window => {
                    window.x += x + w + Math.max(500, w * 0.15) - at.x;
                    window.y += y - at.y;
                });
                this.#layout.windows = [...this.#layout.drawn, ...layout.windows];
            } else this.#layout.windows = layout.windows;
            this.#showAll({isNew: true});
        };
        const {body} = LHSMenuWindow.openPopUp({
            title: "Windows from a photo or SVG", path: "Window graphics", width: 860,
            html: `
                <ol class="wi-steps"><li>Copy the instructions, and give them to an AI with the photo or sketch of the measures.</li><li>Paste the SVG it writes below. A drawing from Illustrator works too: each closed shape is a piece of glass.</li></ol>
                <div class="wi-buttons">
                    <button type="button" class="cd-button" data-do="copy">Copy instructions for AI</button>
                    <button type="button" class="cd-button" data-do="file">Choose an SVG file</button>
                    ${hasWindows ? '<button type="button" class="cd-button" data-do="export" title="To change them in Illustrator, or have an AI do it">Copy these windows as SVG</button>' : ""}
                    <input type="file" accept=".svg,image/svg+xml" hidden></div>
                <textarea id="window-svg" aria-label="SVG of the windows" spellcheck="false" placeholder="&lt;svg ...&gt;"></textarea>
                <div class="wi-found" role="status" hidden><div class="wi-picture"></div><div class="wi-facts"><strong></strong>
                    <label class="cd-field"><span class="cd-label">Overall width: change it if the SVG isn't to size</span><span class="cd-num"><input type="number" min="1" step="1" id="window-svg-width"><span>mm</span></span></label><ul></ul></div></div>`,
            buttons: [{text: "Cancel"}, ...(hasWindows ? [{text: "Add to these windows", onClick: () => use(true)}] : []), {text: hasWindows ? "Replace these windows" : "Use these windows", isMain: true, onClick: () => use(false)}]
        });
        body.closest(".lp-modal").classList.add("wi-modal");
        const area = body.querySelector("textarea"), file = body.querySelector("input[type=file]"), box = body.querySelector(".wi-found"), width = body.querySelector("#window-svg-width"), facts = body.querySelector("strong"), list = body.querySelector("ul");
        const uses = [...body.querySelectorAll(".lp-buttons > button")].slice(1);
        const showFound = () => {
            const {layout, notes} = found, {x, y, w, h} = layout.bounds, panes = layout.windows.reduce((sum, window) => sum + window.panes.length, 0), count = layout.windows.length, edge = Math.max(w, h) * 0.02;
            facts.textContent = count + (count === 1 ? " window, " : " windows, ") + panes + (panes === 1 ? " pane" : " panes") + ". " + Math.round(w) + " × " + Math.round(h) + " mm overall.";
            if(document.activeElement !== width) width.value = Math.round(w);
            const rect = (window, part, look) => `<rect x="${part.x + window.x}" y="${part.y + window.y}" width="${part.w}" height="${part.h}" ${look}/>`;
            body.querySelector(".wi-picture").innerHTML = `<svg viewBox="${x - edge} ${y - edge} ${w + 2 * edge} ${h + 2 * edge}" aria-hidden="true">` + layout.windows.map(window =>
                rect(window, {x: -edge / 2, y: -edge / 2, w: window.width + edge, h: window.height + edge}, 'fill="#8c939d"') + window.panes.map(pane => rect(window, pane, 'fill="#eef4f8"')).join("")
                + layout.pieces(window).map(piece => rect(window, piece, `fill="${WindowLayout.typeOf(piece.type).colour}" opacity=".8"`)).join("")).join("") + "</svg>";
            list.replaceChildren(...[...layout.windows.filter(({note}) => note).map(({name, note}) => (name ? name + ": " : "") + note), ...notes].map(words => {
                const item = document.createElement("li");
                item.textContent = words;
                return item;
            }));
        };
        const read = (size = 0) => {
            const source = area.value.trim();
            found = null;
            list.replaceChildren();
            let problem = "";
            if(source) try {
                found = WindowLayout.fromSvg(source, this.#layout.windows.at(-1)?.graphics[0]?.type ?? WindowLayout.TYPES[0].name, {width: size});
            } catch(error) {
                problem = error.message;
            }
            box.hidden = !source;
            box.classList.toggle("wi-problem", !!problem);
            uses.forEach(button => {button.disabled = !found;});
            if(found) showFound();
            else facts.textContent = problem;
        };
        area.addEventListener("input", () => read());
        width.addEventListener("input", () => {
            const wanted = parseFloat(width.value);
            if(found && wanted >= 100) read(wanted);
        });
        const copy = (button, words) => {
            saveToClipboard(words);
            button.textContent = "Copied";
        };
        body.querySelector(".wi-buttons").addEventListener("click", ({target}) => {
            if(target.dataset.do === "copy") copy(target, WindowLayout.aiInstructions);
            if(target.dataset.do === "export") copy(target, this.#layout.toSvg());
            if(target.dataset.do === "file") file.click();
        });
        file.addEventListener("change", async () => {
            if(!file.files[0]) return;
            area.value = await file.files[0].text();
            read();
        });
        area.value = text;
        read();
        area.focus();
    }

    // ----- saving with the product -----

    getSerializationMenuType() {return "window";}

    async buildSerializablePayload() {
        return {
            windowState: {windows: JSON.parse(this.#layout.toJson())},
            productionState: this.#production.getSerializedState(), installState: this.#install.getSerializedState(),
            artworkState: {required: this.#artwork.required, artworkTimeMins: this.#artwork.artworkTimeMins, artworkCreateInNewItem: this.#artwork.artworkCreateInNewItem}
        };
    }

    onStateRestored({windowState, productionState, installState, artworkState}) {
        if(windowState?.windows?.length) this.#layout.load(JSON.stringify(windowState.windows));
        this.#undo = [];
        this.#production.applySerializedState(productionState);
        this.#install.applySerializedState(installState);
        Object.assign(this.#artwork, {required: artworkState.required, artworkTime: artworkState.artworkTimeMins, artworkCreateInNewItem: artworkState.artworkCreateInNewItem});
        this.#followers.forEach(({note}) => note());
        this.#showAll({isNew: true});
        this.#syncCards({openIfChanged: true});
    }

    // ----- creating -----

    /** @param {{isPerType?: boolean, existingProductNo?: number}} options isPerType = a product for each graphic type. existingProductNo = add it all to that product */
    async #create({isPerType = false, existingProductNo = null} = {}) {
        const quote = this.#layout.quote;
        if(this.#isCreating || !this.#hasGraphics()) return;
        const checks = this.#layout.windows.filter(({note}) => note).length;
        if(checks) Toast.warn(checks + (checks === 1 ? " window is" : " windows are") + " still marked to check.", 8000, {position: "top-right"});
        this.#isCreating = true;
        this.footer.classList.add("ld-busy");
        this.minimize();
        try {
            const total = quote.reduce((sum, {sqm}) => sum + sqm, 0), jobs = isPerType ? quote.map(line => [line]) : [quote];
            for(const [i, lines] of jobs.entries()) await this.#createProduct(lines, {isFirst: i === 0, share: lines.reduce((sum, {sqm}) => sum + sqm, 0) / total, existingProductNo});
            Toast.notify("Done.", 3000, {position: "top-right"});
        } finally {
            this.#isCreating = false;
            this.footer.classList.remove("ld-busy");
        }
    }

    /**
     * @param {object[]} lines of the layout's quote
     * @param {{isFirst: boolean, share: number, existingProductNo?: number}} options share = of the whole job's area. existingProductNo = add to that product: its name, quantity and wording stay
     */
    async #createProduct(lines, {isFirst, share, existingProductNo = null}) {
        const isNew = existingProductNo === null;
        if(isNew) await AddBlankProduct();
        const productNo = isNew ? getNumProducts() : existingProductNo;
        let partNo = 0;
        if(isNew) await setProductName(productNo, "WINDOW GRAPHICS");
        else partNo = this.#prepareExisting(productNo);
        //the first one can bring the whole menu back
        if(isFirst) partNo = await this.createSerializedStatePart(productNo, partNo, {captureAssets: (assets) => {
            assets.__payload = {previewAssetRef: MenuStateSerializer.registerAsset(assets, {type: "svg", mime: "image/svg+xml", encoding: "utf8", data: this.#layout.toPartSvg()})};
        }});

        const isMixed = lines.length > 1;
        for(const {type, pieces, sqm} of lines) {
            if(isMixed) partNo = await WindowMenu.#addHeading(productNo, partNo, type.name);
            const side = roundNumber(Math.sqrt(sqm) * 1000, 2), sizes = pieces.map(({qty, w, h}) => "x" + qty + " @ " + w + "mmW x " + h + "mmH\n").join("");
            for(const part of type.parts()) partNo = await q_AddPart_DimensionWH(productNo, partNo, true, part, 1, side, side, part, sizes, true);
            await GroupParts(productNo);
        }
        //or they'd look like the last type's
        if(isMixed && [this.#production, this.#install, this.#artwork].some(({required}) => required)) partNo = await WindowMenu.#addHeading(productNo, partNo, "All graphics");

        partNo = await this.#withShare(this.#production.timeFields, share, () => this.#production.Create(productNo, partNo));
        //an outsourced install is one price, which can't be shared out by time
        if(isFirst || !this.#install.isOutsourced) partNo = await this.#withShare(this.#install.timeFields, share, () => this.#install.Create(productNo, partNo));

        const graphics = "Window Graphics<ul>" + lines.map(({type}) => "<li>TYPE: " + type.wording + "</li>").join("") + "</ul>";
        if(isNew) await setProductSummary(productNo, graphics + this.#install.Description() + "<br>" + this.#artwork.Description());
        else await appendProductSummary(productNo, graphics + [this.#install, this.#artwork].filter(({required}) => required).map(card => card.Description()).join("<br>"));
        //last, as it can make a product of its own
        if(isFirst) await this.#artwork.Create(productNo, partNo);
    }

    /** @returns {number} how many parts the product has, which the new ones go after */
    #prepareExisting(productNo) {
        const product = ko.contextFor(document.querySelector(Field.Product(productNo))).$data, qty = Number(product.Qty?.());
        //GroupParts groups every ticked part, so parts already ticked would join the graphics' groups
        product.Parts().forEach(part => part.PartGroupSelected?.(false));
        if(qty > 1) Toast.warn("Product " + productNo + " has a quantity of " + qty + ", so the window graphics are charged " + qty + " times.", 10000, {position: "top-right"});
        return getNumPartsInProduct(productNo);
    }

    /** a part that's only there as a heading */
    static async #addHeading(productNo, partNo, text) {
        await AddPart("No Cost Part", productNo);
        await setPartDescription(productNo, partNo + 1, "@ " + text);
        await savePart(productNo, partNo + 1);
        return partNo + 1;
    }

    /** Runs create with only a share of the time in the fields, then puts it all back */
    async #withShare(fields, share, create) {
        if(share > 0.9999) return create();
        const typed = fields.map(([, input]) => input.value), mins = typed.reduce((sum, value, i) => sum + zeroIfNaNNullBlank(value) * [1, 60, 60 * dayHours][i], 0);
        const [m, h, d] = getMHD(roundNumber(mins * share, 2));
        [roundNumber(m, 2), h, d].forEach((value, i) => {fields[i][1].value = value;});
        try {
            return await create();
        } finally {
            typed.forEach((value, i) => {fields[i][1].value = value;});
        }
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
}
