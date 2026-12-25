/**
 * Post and panel signs. The same dark menu as the Lightbox one (.ts-darkmenu + .ts-lightboxmenu, and .bb-* for its own bits, in Styles_Sales.css).
 *
 * The fields are Sign, Frame, Leg, Footing and Baseplate (Part_Components); every size, cut list and warning comes from one BillboardModel, made again
 * at each change, which the 3D scene, the 2D drawing, the PDF and the created parts all read.
 *
 * Saved menus restore most fields by their place in the page. show() builds them in the original order (one div each: layout, quantity, sign, frame,
 * posts, footings, baseplates, production, install, artwork), records those places (MenuStateSerializer.keepPaths), and only then moves them into
 * the cards (#layOutCards). So change the look there, and add new boxes last.
 */
class BillboardMenu extends LHSMenuWindow {
      static #COATING_PART = "Outsource - (sqm) - Powdercoating (ACE) Coat Only";
      static #PAINT_LITRES_PER_SQM = 0.5;
      /** saved with the menu in a part's notes, so they're kept small */
      static #PICTURE = {longest: 1100, most: 140000};

      #layout = BillboardModel.DEFAULT_LAYOUT;
      #layoutButtons = [];
      #totalQuantity;
      #sign;
      #frame;
      #leg;
      #footing;
      #baseplate;
      #production;
      #install;
      #artwork;
      #gloss;
      #colour;
      #model;
      #syncs = [];
      #guide = null;
      #beacon;
      #scene = null;
      #drawing = null;
      #drawingFor = "";
      /** "A front" -> picture, a data URL */
      #pictures = new Map();
      #ui = {};
      #is3D = GM_getValue("billboardMenu_is3D", true);
      #showGround = true;
      #isUpdating = false;
      #isRestoring = false;
      #isCreating = false;

      constructor(width, height, ID, windowTitle) {
            super(width, height, ID, windowTitle);
            this.container.classList.add("ts-darkmenu", "ts-lightboxmenu", "ts-billboardmenu");
            this.header.classList.add("ld-head");
            this.addPages(1);
            this.getPage(0).classList.add("lb-page");
            this.footer.classList.add("ld-actions");
            this.#beacon = new MissingBeacon(this, this.getPage(0));
            this.doesTick = false;
      }

      // ----- opening and closing -----

      show() {
            this.#close();
            super.show();
            this.#layout = BillboardModel.DEFAULT_LAYOUT;
            this.#pictures = new Map();
            this.#drawingFor = "";
            this.getPage(0).replaceChildren();
            this.footer.replaceChildren();
            this.#build();
      }

      hide() {
            this.#close();
            super.hide();
      }

      #close() {
            this.#guide?.close();
            this.#scene?.dispose();
            this.#drawing?.Close();
            this.#scene = this.#drawing = null;
      }

      #build() {
            const page = this.getPage(0), form = document.createElement("div"), update = () => this.UpdateFromFields();
            form.className = "lb-form";
            page.insertAdjacentHTML("beforeend", '<header class="ld-pageheader lb-pageheader"><div><div class="ld-breadcrumb">Quick Price / Billboard</div><h1>Post and panel sign</h1></div><button type="button" class="ld-smallbtn">Step-by-step</button></header>');
            page.append(form);

            this.#isUpdating = true;//until every part is there
            const layouts = this.#makeLayoutButtons();
            form.append(layouts);
            this.#totalQuantity = new TotalQuantity(form, null, update);
            this.#sign = new Sign(form, update);
            this.#frame = new Frame(form, update);
            this.#leg = new Leg(form, update);
            this.#footing = new Footing(form, update);
            this.#baseplate = new Baseplate(form, update);
            this.#production = new Production(form, null, update);
            this.#install = new Install(form, null, update);
            this.#artwork = new Artwork(form, null, update);
            const finish = document.createElement("div");
            form.append(finish);
            this.#gloss = createDropdown_Infield("Finish", 0, null, ["Gloss", "Satin", "Matte"].map(name => createDropdownOption(name, name)), update, finish);
            this.#colour = createDropdown_Infield_Icons_Search("Colour", 0, null, 100, true, LightboxMenu.SPRAY_COLOURS, update, finish);
            const workCards = new WorkCards({production: this.#production, install: this.#install, artwork: this.#artwork});

            MenuStateSerializer.keepPaths(this.container);
            this.#model = new BillboardModel(this.#spec);//the cards' summaries read it
            const steps = this.#layOutCards(form, layouts, workCards);
            this.#beacon.watch(form);
            this.#makePreview(page);
            this.#makeButtons();
            this.#isUpdating = false;
            this.UpdateFromFields();

            this.#guide = new MenuGuide(this, steps, {fieldsClass: "lb-form", onFieldsReturned: () => this.#syncCards()});
            page.querySelector(".lb-pageheader > button").addEventListener("click", () => this.#guide.open());
            if(!LHSMenuWindow.isRestoring) this.#guide.open();
      }

      #makeLayoutButtons() {
            const box = document.createElement("div");
            box.className = "bb-layouts";
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", "Layout");
            const size = {width: 1000, height: 500}, posts = {isOn: true, height: 1000, width: 120, depth: 120, wall: 3};
            this.#layoutButtons = Object.entries(BillboardModel.LAYOUTS).map(([name, {posts: count, label}]) => {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "bb-layout";
                  button.dataset.layout = name;
                  button.title = label + ", seen from above";
                  //thick parts, so they show at this size
                  const model = new BillboardModel({
                        layout: name, posts, sign: {isOn: true, type: "acm", isDouble: false, isBackBlank: false, a: size, b: size}, footing: {isOn: false}, baseplate: {isOn: false},
                        frame: {isOn: true, a: size, b: size, width: 40, depth: 60, wall: 2, vertical: 0, horizontal: 0, isMitred: true, isWelded: false, isQubelok: false}
                  });
                  button.innerHTML = BillboardViews.thumbnail(model) + "<strong></strong><small></small>";
                  button.querySelector("strong").textContent = count + (count === 1 ? " post" : " posts");
                  button.querySelector("small").textContent = count === 1 ? "Sign in front" : label.replace("Corner, ", "").replace(/^./, letter => letter.toUpperCase());
                  button.addEventListener("click", () => this.#setLayout(name));
                  box.append(button);
                  return button;
            });
            return box;
      }

      #setLayout(name) {
            this.#layout = BillboardModel.LAYOUTS[name] ? name : BillboardModel.DEFAULT_LAYOUT;
            this.UpdateFromFields();
      }

      // ----- the cards -----

      /** Moves the fields into the cards on screen. @returns {object[]} the step-by-step helper's steps */
      #layOutCards(form, layouts, workCards) {
            const sign = this.#sign, frame = this.#frame, leg = this.#leg, footing = this.#footing, plate = this.#baseplate, ui = this.#ui = {};
            const div = (className, ...elements) => {
                  const element = document.createElement("div");
                  element.className = className;
                  element.append(...elements);
                  return element;
            };
            const row = (className, ...fields) => div("lb-row " + className, ...fields.map(field => Array.isArray(field) ? field[0] : field));
            const card = (title, icon, options, ...elements) => {
                  const element = div("", ...elements);
                  MenuCard.addHeading(element, title, icon, options);
                  element.classList.add("lb-card");
                  return element;
            };
            const heading = (text) => {
                  const element = div("bb-subhead");
                  element.textContent = text;
                  return element;
            };
            const note = () => {
                  const element = document.createElement("small");
                  element.className = "lb-note";
                  return element;
            };
            const quantity = this.#totalQuantity.l_qty;
            quantity[0].querySelector("p").textContent = "Total quantity";

            //worked out from the other fields, so out of sight, but still saved with the menu
            const spare = div("", ...[sign.aBack, sign.bBack].flatMap(({width, height}) => [width[0], height[0]]), leg.qtyField[0], footing.qtyField[0], plate.qtyField[0]);
            spare.hidden = true;

            ui.signSizes = row("lb-two", sign.aFront.width, sign.aFront.height, sign.bFront.width, sign.bFront.height);
            ui.frameSizes = row("lb-two", frame.a.width, frame.a.height, frame.b.width, frame.b.height);
            ui.corner = [sign.bFront, frame.b].flatMap(({width, height}) => [width, height]);
            ui.sheetNote = note();
            ui.sizes = div("bb-group", ui.signSizes, ui.frameSizes);
            const heightRow = row("lb-two", leg.heightField), signRow = row("lb-two", sign.signType, sign.signSides, sign.backIsBlank);
            ui.pictures = div("bb-pictures");
            const layoutCard = card("Layout and size", "box", {canCollapse: false}, row("lb-quantity", quantity, div("")), layouts, ui.sizes, heightRow);
            const signCard = card("Sign", "face", {}, signRow, ui.sheetNote, ui.pictures);
            MenuCard.addIncludeSwitch(signCard, sign.required);

            const postRow = row("", leg.material, leg.dimensions, leg.capField);
            ui.capNote = note();
            const postCard = card("Posts", "posts", {}, postRow, ui.capNote);
            MenuCard.addIncludeSwitch(postCard, leg.required);

            const tubeRow = row("", frame.material, frame.dimensions, frame.fixing), barRow = row("lb-two", frame.verticalField, frame.horizontalField);
            ui.joinNote = note();
            const frameCard = card("Frame", "frame", {}, tubeRow, barRow, ui.joinNote);
            MenuCard.addIncludeSwitch(frameCard, frame.required);

            ui.footingFields = div("bb-group",
                  row("", footing.depthField, footing.diameterField, footing.material),
                  row("lb-two", footing.bags, footing.isBagsTyped),
                  row("", footing.truckCost, footing.truckMarkup, footing.truckTotalEach),
                  row("lb-one", footing.hasCageField),
                  row("", footing.cageCost, footing.cageMarkup, footing.cageTotalEach));
            ui.plateFields = div("bb-group", row("lb-two", plate.material, plate.dimensions, plate.holesField, plate.holeDiameterField));
            ui.groundNote = note();
            const groundRow = row("lb-two", footing.required, plate.required);
            const groundCard = card("In the ground", "ground", {}, groundRow, ui.footingFields, ui.plateFields, ui.groundNote);

            const relabel = ([container], text) => {container.querySelector("p").textContent = text;};
            relabel(leg.powdercoat, "Powdercoat the posts");
            relabel(leg.isPainted, "2pac the posts");
            relabel(frame.powdercoat, "Powdercoat the frame");
            relabel(frame.isPainted, "2pac the frame");
            relabel(plate.required, "Baseplates");
            const paintFields = ({paint: {litres, colourMatch, setup, coats, spray, flash, totalEach}}, title) => div("bb-group", heading(title), row("", litres, coats, spray, flash, setup, colourMatch, totalEach));
            ui.legPaint = paintFields(leg, "2pac, posts");
            ui.framePaint = paintFields(frame, "2pac, frame");
            ui.finishRow = row("lb-two", this.#gloss, this.#colour);
            ui.finishNote = note();
            const tickRow = row("lb-two", leg.powdercoat, frame.powdercoat, leg.isPainted, frame.isPainted);
            const finishCard = card("Finish", "paint", {}, tickRow, ui.finishRow, ui.legPaint, ui.framePaint, ui.finishNote);
            //one or the other, when it's ticked by hand. Menus saved with both keep both
            [leg, frame].forEach(({powdercoat: [, coat], isPainted: [, paint]}) => [[coat, paint], [paint, coat]].forEach(([own, other]) => own.addEventListener("click", (e) => {
                  if(e.isTrusted && own.checked && other.checked) setCheckboxChecked(false, other);
            })));

            const {cards: work, steps: workSteps, syncs: workSyncs} = workCards.layOut("sign");
            const cards = [layoutCard, signCard, postCard, frameCard, groundCard, finishCard, ...work];
            //and whatever no card took (the switches' own tick boxes): a field that isn't on the page neither works nor gets saved
            spare.append(...[...form.children].filter(element => !cards.includes(element)));
            form.replaceChildren(spare, ...cards);

            const switchOf = (element) => element.querySelector(".mc-switch"), one = (parts) => parts.filter(Boolean).map(text => ({text}));
            this.#syncs = [
                  MenuCard.addAdvanced(postCard, {fields: [leg.flip[0]], isInHeading: true, isChanged: () => leg.isFlipped}),
                  MenuCard.addAdvanced(frameCard, {fields: [frame.corners[0], frame.flip[0], frame.isQubelokField[0]], isInHeading: true, columns: 3, isChanged: () => frame.isFlipped || frame.isQubelok || frame.corners[1].value !== "Mitred"}),
                  MenuCard.addSummary(layoutCard, () => one([BillboardModel.LAYOUTS[this.#layout].posts + (BillboardModel.LAYOUTS[this.#layout].posts === 1 ? " post" : " posts"), this.#sizeText()])),
                  MenuCard.addSummary(signCard, () => one([sign.signType[1].selectedOptions[0].text, sign.signSides[1].value])),
                  MenuCard.addSummary(postCard, () => leg.size ? one([leg.width + " x " + leg.depth + " " + leg.material[1].value, leg.capField[1].selectedOptions[0].text]) : [{text: "No size chosen", isMissing: true}]),
                  MenuCard.addSummary(frameCard, () => frame.size ? one([frame.dimensions[1].value + " " + frame.material[1].value, frame.isQubelok ? "Qubelok" : frame.fixing[1].selectedOptions[0].text]) : [{text: "No size chosen", isMissing: true}]),
                  MenuCard.addSummary(groundCard, () => one([footing.isOn ? "Footings " + footing.diameterField[1].value + " x " + footing.depthField[1].value + " deep" : "", plate.isOn ? "Baseplates" : "", footing.isOn || plate.isOn ? "" : "No footings or plates"])),
                  MenuCard.addSummary(finishCard, () => one([this.#finishOf(leg) && leg.isOn ? "Posts " + this.#finishOf(leg) : "", this.#finishOf(frame) && frame.isOn ? "Frame " + this.#finishOf(frame) : "", this.#hasColour ? this.#colourName : "Not painted"])),
                  ...workSyncs
            ];
            return [
                  {title: "What's the layout?", hint: "Seen from above, with the front at the bottom.", icon: "box", fields: [layouts]},
                  {title: "How big is it?", hint: "The height is from the ground to the top of the posts.", icon: "move", fields: [ui.sizes, heightRow], problem: () => this.#model.error},
                  {title: "What's the sign made of?", icon: "face", fields: [signRow], switchButton: switchOf(signCard)},
                  {title: "Posts", icon: "posts", fields: [postRow, ui.capNote], switchButton: switchOf(postCard), problem: () => leg.isOn && !leg.size ? "Choose a post size." : null},
                  {title: "Frame", hint: "Sheets are 2440 x 1220, and need a bar behind each join.", icon: "frame", fields: [tubeRow, barRow, ui.joinNote], switchButton: switchOf(frameCard), problem: () => this.#model.error},
                  {title: "What holds it up?", icon: "ground", fields: [groundRow, ui.footingFields, ui.plateFields, ui.groundNote], problem: () => this.#model.error},
                  {title: "Is it painted?", icon: "paint", fields: [tickRow, ui.finishRow, ui.legPaint, ui.framePaint]},
                  ...workSteps,
                  {title: "How many signs?", hint: "Then check it over. You can change anything in the menu.", icon: "quantity", fields: [quantity[0]], review: () => [
                        {name: "Size", text: this.#model.error ?? this.#sizeText(), isMissing: !!this.#model.error},
                        ...cards.slice(1).map(element => ({name: element.querySelector("h3").textContent, text: element.querySelector(".mc-summary").textContent, isMissing: !!element.querySelector(".mc-missing")}))
                  ]}
            ];
      }

      #syncCards(options) {
            this.#syncs.forEach(sync => sync(options));
            this.#beacon.update();
      }

      // ----- the drawing beside them -----

      #makePreview(page) {
            const card = document.createElement("div"), ui = this.#ui;
            card.className = "ld-results lb-preview";
            card.innerHTML = `
                  <div class="ld-previewheading"><h2>Preview</h2><div class="ld-viewbuttons">
                        <button type="button" class="ld-smallbtn" data-view="3d">3D</button><button type="button" class="ld-smallbtn" data-view="2d">2D</button></div></div>
                  <div class="ld-resultcanvas"><div class="bb-3d"></div><div class="bb-2d" hidden></div></div>
                  <div class="bb-viewbar"><button type="button" class="ld-smallbtn" data-look="front">Front</button><button type="button" class="ld-smallbtn" data-look="rear">Rear</button><button type="button" class="ld-smallbtn" data-look="footings">Footings</button>
                        <label>Grass<input type="range" min="0" max="1" step="0.05" value="1" data-serialization-skip="true" aria-label="How solid the grass is"></label></div>
                  <button type="button" class="ld-smallbtn ld-3dbtn">Open full-screen 3D viewer</button>
                  <div class="bb-warnings" role="status"></div>
                  <div class="ld-previewdetails"></div>`;
            page.append(card);
            [ui.holder3D, ui.holder2D, ui.viewBar, ui.viewerButton, ui.warnings, ui.details] = [".bb-3d", ".bb-2d", ".bb-viewbar", ".ld-3dbtn", ".bb-warnings", ".ld-previewdetails"].map(selector => card.querySelector(selector));
            ui.viewButtons = [...card.querySelectorAll("[data-view]")];
            const grass = card.querySelector("input[type=range]");
            ui.viewButtons.forEach(button => button.addEventListener("click", () => {
                  this.#is3D = button.dataset.view === "3d";
                  GM_setValue("billboardMenu_is3D", this.#is3D);
                  this.#showView();
            }));
            card.querySelectorAll("[data-look]").forEach(button => button.addEventListener("click", () => {
                  //the footings can't be seen through solid grass
                  if(button.dataset.look === "footings" && grass.value > 0.4) {
                        grass.value = 0.2;
                        this.#scene?.setView({grass: 0.2});
                  }
                  this.#scene?.lookFrom(button.dataset.look);
            }));
            grass.addEventListener("input", () => this.#scene?.setView({grass: parseFloat(grass.value)}));
            ui.viewerButton.addEventListener("click", () => new ModalBillboard3D({model: this.#model, finish: this.#paintwork, artwork: this.#pictures, details: this.#details}));
      }

      #showView() {
            const {holder3D, holder2D, viewBar, viewButtons} = this.#ui;
            holder3D.hidden = !this.#is3D;
            holder2D.hidden = this.#is3D;
            viewBar.hidden = !this.#is3D;
            viewButtons.forEach(button => button.setAttribute("aria-pressed", String((button.dataset.view === "3d") === this.#is3D)));
            if(this.#is3D) {
                  if(!this.#scene) {
                        this.#scene = new BillboardScene(holder3D, {view: {textSize: 1.9}});
                        this.#pictures.forEach((url, face) => this.#scene.setArtwork(face, url));
                  }
                  this.#scene.show(this.#model, this.#paintwork);
            } else this.#draw2D();
      }

      /** also kept up to date when it's not showing, just before it's saved with the product */
      #draw2D() {
            if(this.#model.error) return;
            const markup = BillboardViews.toSvg(this.#model, {hasGround: this.#showGround});
            this.#drawing ??= new DragZoomSVG("100%", "100%", '<svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" width="1000mm" height="1000mm" viewBox="0 0 2834.65 2834.65"></svg>', this.#ui.holder2D, {
                  convertShapesToPaths: false, splitCompoundPaths: false, scaleStrokeOnScroll: false, scaleFontOnScroll: true, defaultFontSize: 12
            });
            if(markup !== this.#drawingFor) this.#drawing.svgG.innerHTML = markup;
            if(this.#is3D) {
                  this.#drawingFor = markup;
                  return;
            }
            const isNew = markup !== this.#drawingFor || !this.#ui.isFitted;
            this.#drawingFor = markup;
            this.#ui.isFitted = true;
            if(isNew) this.#drawing.centerAndFitSVGContent(null, null, null, 18);
            this.#drawing.onZoom();
      }

      // ----- keeping it all together -----

      get #spec() {
            return {layout: this.#layout, sign: this.#sign.spec, frame: this.#frame.spec, posts: this.#leg.spec, footing: this.#footing.spec, baseplate: this.#baseplate.spec};
      }

      UpdateFromFields() {
            if(this.#isUpdating) return;
            this.#isUpdating = true;
            try {
                  this.#model = new BillboardModel(this.#spec);
                  //while a saved menu's fields come back one by one, a worked-out size could overwrite a typed one
                  if(!this.#model.error && !this.#isRestoring) [this.#sign, this.#frame, this.#leg, this.#footing, this.#baseplate].forEach(part => part.showSizes(this.#model));
                  this.#showFields();
                  this.#showNotes();
                  this.#showPictures();
                  this.#showDetails();
                  if(!this.#isRestoring) this.#showView();
                  this.#syncCards();
            } finally {
                  this.#isUpdating = false;
            }
      }

      /** only the fields that count for what's been chosen */
      #showFields() {
            const ui = this.#ui, sign = this.#sign, frame = this.#frame, leg = this.#leg, footing = this.#footing, isSignOn = sign.isOn;
            const show = (isOn, ...fields) => fields.forEach(([container]) => {container.style.display = isOn ? "block" : "none";});
            const showBox = (isOn, box) => {box.hidden = !isOn;};
            this.#layoutButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.layout === this.#layout)));
            showBox(isSignOn, ui.signSizes);
            showBox(!isSignOn, ui.frameSizes);
            show(this.#model.hasCorner, ...ui.corner);
            [[sign.aFront, "Sign"], [frame.a, "Frame"]].forEach(([{width, height}, name]) => [[width, " width"], [height, " height"]].forEach(([[container], what]) => setTextIfChanged(container.querySelector("p"), (this.#model.hasCorner ? "Side A" : name) + what)));
            show(sign.isDouble && sign.type === "acm", sign.backIsBlank);
            showBox(isSignOn && sign.type !== "blank", ui.pictures);
            showBox(footing.isOn, ui.footingFields);
            show(footing.isTruck, footing.truckCost, footing.truckMarkup, footing.truckTotalEach);
            show(!footing.isTruck, footing.bags, footing.isBagsTyped);
            show(footing.hasCage, footing.cageCost, footing.cageMarkup, footing.cageTotalEach);
            showBox(this.#baseplate.isOn, ui.plateFields);
            showBox(leg.isOn && leg.isPainted[1].checked, ui.legPaint);
            showBox(frame.isOn && frame.isPainted[1].checked, ui.framePaint);
            showBox(this.#hasColour, ui.finishRow);
            show(leg.isOn, leg.powdercoat, leg.isPainted);
            show(frame.isOn, frame.powdercoat, frame.isPainted);
      }

      #showNotes() {
            const ui = this.#ui, model = this.#model, {frame} = model.spec, cap = this.#leg.isOn ? this.#leg.capPart : null, f = (value) => roundNumber(value, 2);
            const say = (element, text, isProblem = false) => {
                  setTextIfChanged(element, text);
                  element.classList.toggle("lb-problem", isProblem);
            };
            const joins = model.warnings.filter(({text}) => text.includes("behind the sheet join")).map(({text}) => text);
            say(ui.joinNote, joins.join(" "), true);
            say(ui.sheetNote, model.error || !this.#sign.isOn || this.#sign.type === "banner" ? "" : model.faces.map(({face: {sheets: {count}}, name}) => (model.faces.length > 1 ? name + ": " : "") + count + (count === 1 ? " sheet" : " sheets, butt joined")).join(". "));
            say(ui.capNote, cap && !cap.part ? "Corebridge has no \"" + cap.name + "\" part, so caps won't be added." : "", true);
            say(ui.groundNote, this.#footing.isOn && this.#baseplate.isOn ? "The plates are buried in the footings." : "");
            const area = model.paintedArea, litres = [["Posts", this.#leg, area.posts], ["Frame", this.#frame, area.frame]].filter(([, part]) => part.isOn && part.isPainted[1].checked).map(([name, , sqm]) => name + ": " + f(sqm) + " m\u00b2, about " + f(sqm * BillboardMenu.#PAINT_LITRES_PER_SQM) + " L.");
            const coated = model.error ? [] : this.#coating.map(({part, sqm}) => part.replace(/^./, letter => letter.toUpperCase()) + ": " + f(sqm) + " m\u00b2 powdercoated.");
            say(ui.finishNote, [...coated, ...litres].join(" "));
            const seen = [...model.warnings.map(({text, isError}) => ({text, isError})), ...(cap && !cap.part ? [{text: "Corebridge has no \"" + cap.name + "\" part."}] : [])], key = JSON.stringify(seen);
            if(ui.warnings.dataset.shown === key) return;
            ui.warnings.dataset.shown = key;
            ui.warnings.replaceChildren(...seen.map(({text}) => {
                  const line = document.createElement("div"), words = document.createElement("span");
                  line.className = "lb-reminder";
                  line.innerHTML = MenuCard.iconHtml("warning");
                  words.textContent = text;
                  line.append(words);
                  return line;
            }));
      }

      #showDetails() {
            const {details, viewerButton} = this.#ui, {error} = this.#model;
            viewerButton.disabled = !!error;
            const rows = error ? [] : this.#summary, key = JSON.stringify(rows);
            if(details.dataset.shown === key) return;
            details.dataset.shown = key;
            details.replaceChildren(...rows.map(([name, text]) => {
                  const line = document.createElement("div"), label = document.createElement("span"), value = document.createElement("strong");
                  line.className = "ld-previewrow";
                  label.textContent = name;
                  value.textContent = text;
                  line.append(label, value);
                  return line;
            }));
      }

      // ----- words and colours -----

      #sizeText() {
            const {sides: [a, b], error} = this.#model;
            if(error) return "Check the sizes";
            const size = ({front, frame}) => roundNumber((front ?? frame).width, 1) + " x " + roundNumber((front ?? frame).height, 1);
            return size(a) + (b ? " and " + size(b) : "") + " mm";
      }

      /** "powdercoated", "2pac" or "" */
      #finishOf(part) {return part.powdercoat[1].checked ? "powdercoated" : part.isPainted[1].checked ? "2pac" : "";}

      get #hasColour() {return [this.#leg, this.#frame].some(part => part.isOn && this.#finishOf(part));}
      get #colourName() {return this.#gloss[1].value + " " + this.#colour[1].value;}

      /** for the 3D scene */
      get #paintwork() {
            const hex = LightboxMenu.sprayHex(this.#colour[1].value) ?? "#8d949c", of = (part) => this.#finishOf(part) ? hex : null;
            return {posts: of(this.#leg), frame: of(this.#frame), finish: this.#gloss[1].value};
      }

      get #coating() {return this.#model.coating({frame: this.#frame.isOn && this.#frame.powdercoat[1].checked, posts: this.#leg.isPowdercoated});}

      /** for the product's summary */
      #finishText(part) {
            const finish = this.#finishOf(part);
            return finish ? {powdercoated: "Powdercoated ", "2pac": "2pac painted "}[finish] + this.#colourName : "";
      }

      /** what it's made of, for under the drawing, the 3D viewer and the PDF: [name, text][] */
      get #summary() {
            const model = this.#model, {spec: {sign, frame, posts, footing, baseplate}, overall, posts: [post]} = model, f = (value, places = 0) => roundNumber(value, places), leg = this.#leg, tube = this.#frame;
            const metres = model.sides.reduce((sum, side) => sum + BillboardModel.tubeLength(side), 0) / 1000, cap = leg.capPart;
            return [
                  ["Overall size", f(overall.width, 1) + " wide, " + f(model.top, 1) + " high" + (model.hasCorner ? ", " + f(overall.depth, 1) + " deep" : "")],
                  ...(sign.isOn ? [["Sign", this.#sign.signType[1].selectedOptions[0].text + ", " + this.#sign.signSides[1].value.toLowerCase()]] : []),
                  ...(sign.isOn && sign.type !== "banner" ? [["Sheets", model.faces.reduce((sum, {face}) => sum + face.sheets.count, 0) + " of 2440 x 1220 or less"]] : []),
                  ...(frame.isOn ? [["Frame", tube.dimensions[1].value + " " + tube.material[1].value + ", " + f(metres, 2) + " m"]] : []),
                  ...(posts.isOn ? [["Posts", model.postCount + " of " + leg.dimensions[1].value + " " + leg.material[1].value + ", " + f(post.length, 1) + " long"], ["Caps", cap ? cap.name.replace("Cap - ", "") : "Welded closed"]] : []),
                  ...(model.screwCount ? [["Tek screws", String(model.screwCount)]] : []),
                  ...(baseplate.isOn ? [["Baseplates", model.postCount + " of " + this.#baseplate.dimensions[1].value]] : []),
                  ...(footing.isOn ? [["Footings", model.postCount + " of " + footing.diameter + " wide x " + footing.depth + " deep"], ["Concrete", f(model.concreteVolume * model.postCount, 3) + " m\u00b3, " + Math.ceil(model.concreteBags) + " bags"]] : []),
                  ["Finish", this.#hasColour ? [this.#finishText(leg) && leg.isOn ? "Posts: " + this.#finishText(leg) : "", this.#finishText(tube) && tube.isOn ? "Frame: " + this.#finishText(tube) : ""].filter(Boolean).join(". ") : "Not painted"]
            ];
      }

      /** names and words for the 3D viewer's panel and the PDF */
      get #details() {
            const model = this.#model, {frame, posts, footing, baseplate, sign} = model.spec, leg = this.#leg, tube = this.#frame, cap = leg.capPart, count = String(model.postCount);
            const tubeName = (part) => part.material[1].value + " " + part.dimensions[1].value, {corners, tees, crosses} = model.qubelokJoiners;
            const area = (faces) => roundNumber(faces.reduce((sum, {face}) => sum + face.width * face.height, 0) / 1e6, 2) + " m\u00b2";
            return {
                  summary: this.#summary, layout: BillboardModel.LAYOUTS[this.#layout].label, quantity: this.#totalQuantity.qty, coating: this.#coating, finishText: this.#colourName,
                  frameMaterial: tubeName(tube), postMaterial: tubeName(leg), plateMaterial: this.#baseplate.material[1].value.toLowerCase() + " plate", capText: cap ? cap.name.replace("Cap - ", "") + " cap" : "Welded closed",
                  concreteText: this.#footing.isTruck ? "Quoted as a concrete truck." : "Quoted as " + Math.ceil(BillboardPart.number(this.#footing.bags)) + " " + this.#footing.material[1].selectedOptions[0].text.toLowerCase() + ".",
                  parts: [
                        ...(sign.isOn ? model.faces.map(({side, face, name}) => [(model.hasCorner ? name : face.isBack ? "Back" : "Front") + ": " + this.#sign.signType[1].selectedOptions[0].text, area([{side, face}]), roundNumber(face.width, 1) + " x " + roundNumber(face.height, 1) + " mm" + (face.isBlank ? ", blank" : "")
                              + (face.sheets.count > 1 ? ", in " + face.sheets.count + " sheets: " + BillboardModel.sheetPieces(face).map(({width, height}) => roundNumber(width, 1) + " x " + roundNumber(height, 1)).join(", ") : "")]) : []),
                        ...(frame.isOn ? [["Frame tube: " + tubeName(tube), roundNumber(model.sides.reduce((sum, side) => sum + BillboardModel.tubeLength(side), 0) / 1000, 2) + " m", "See the cut list"]] : []),
                        ...(frame.isOn && frame.isQubelok ? [["Qubelok joiners", String(corners + tees + crosses), corners + " corners, " + tees + " Ts, " + crosses + " crosses"]] : []),
                        ...(posts.isOn ? [["Post: " + tubeName(leg), count, roundNumber(model.posts[0].length, 1) + " mm long"]] : []),
                        ...(posts.isOn && cap ? [[cap.name, count, cap.part ? "" : "Not in Corebridge"]] : []),
                        ...(model.screwCount ? [["Tek screws", String(model.screwCount), "Through the frame into the posts, about every 400 mm. Not priced"]] : []),
                        ...(baseplate.isOn ? [["Baseplate: " + this.#baseplate.material[1].value + " " + this.#baseplate.dimensions[1].value, count, baseplate.holes + " holes, " + baseplate.holeDiameter + " mm"]] : []),
                        ...(footing.isOn ? [["Concrete", roundNumber(model.concreteVolume * model.postCount, 3) + " m\u00b3", "About " + Math.ceil(model.concreteBags) + " bags of 20 kg"]] : []),
                        ...(footing.hasCage ? [["Steel cage", count, "Welded, with J-bolts"]] : [])
                  ]
            };
      }

      // ----- the customer's artwork -----

      #showPictures() {
            const {pictures} = this.#ui, faces = this.#model.error ? [] : this.#model.faces.filter(({face}) => !face.isBlank), names = faces.map(({side, face}) => side.name + (face.isBack ? " back" : " front")), isAlone = !this.#model.hasCorner;
            const key = names.map(name => name + (this.#pictures.get(name)?.length ?? 0)).join();
            if(pictures.dataset.shown === key) return;
            pictures.dataset.shown = key;
            pictures.replaceChildren(...faces.map(({face}, i) => {
                  const name = names[i], own = this.#pictures.get(name), url = own ?? (face.isBack ? this.#pictures.get(name.replace("back", "front")) : null), holder = document.createElement("div"), button = document.createElement("button"), label = document.createElement("span");
                  holder.className = "bb-picture";
                  button.type = "button";
                  button.className = "bb-picturebtn";
                  button.title = "Choose a picture of the customer's artwork, or drop one here. Only for the 3D view";
                  if(url) button.style.backgroundImage = "url(" + url + ")";
                  label.textContent = (isAlone ? (face.isBack ? "Back" : "Front") : "Side " + name) + (own ? "" : url ? " (same as front)" : " artwork");
                  button.append(label);
                  button.addEventListener("click", () => this.#choosePicture(name));
                  button.addEventListener("dragover", (e) => e.preventDefault());
                  button.addEventListener("drop", (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        this.#addPicture(name, e.dataTransfer.files[0]);
                  });
                  holder.append(button);
                  if(own) {
                        const remove = document.createElement("button");
                        remove.type = "button";
                        remove.className = "bb-pictureremove";
                        remove.textContent = "\u00d7";
                        remove.setAttribute("aria-label", "Remove the artwork");
                        remove.addEventListener("click", () => this.#setPicture(name, null));
                        holder.append(remove);
                  }
                  return holder;
            }));
      }

      #choosePicture(face) {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "image/*";
            input.addEventListener("change", () => this.#addPicture(face, input.files[0]));
            input.click();
      }

      async #addPicture(face, file) {
            if(!file) return;
            const url = URL.createObjectURL(file);
            try {
                  const image = new Image();
                  image.src = url;
                  await image.decode();
                  this.#setPicture(face, BillboardMenu.#shrink(image));
            } catch(error) {
                  console.warn("[TamperScript] artwork picture", error);
                  Toast.warn("That file can't be shown as a picture. Use a JPG, PNG or SVG.", 5000, {position: "top-right"});
            } finally {
                  URL.revokeObjectURL(url);
            }
      }

      /** a JPEG small enough to save with the menu */
      static #shrink(image) {
            const {longest, most} = BillboardMenu.#PICTURE, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
            let url = "", size = longest;
            for(let quality = 0.85; ; quality -= 0.12) {
                  const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
                  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                  ctx.fillStyle = "#ffffff";
                  ctx.fillRect(0, 0, canvas.width, canvas.height);
                  ctx.imageSmoothingQuality = "high";
                  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                  url = canvas.toDataURL("image/jpeg", quality);
                  if(url.length <= most || size < 300) return url;
                  if(quality < 0.5) {
                        quality = 0.85;
                        size *= 0.75;
                  }
            }
      }

      #setPicture(face, url) {
            if(url) this.#pictures.set(face, url);
            else this.#pictures.delete(face);
            this.#scene?.setArtwork(face, url);
            this.#showPictures();
      }

      // ----- saving and restoring -----

      getSerializationMenuType() {return "billboard";}

      applySerializedPayload(payload = {}) {
            this.#isRestoring = true;
            try {
                  super.applySerializedPayload(payload);
            } finally {
                  this.#isRestoring = false;
            }
      }

      onStateRestored(payload = {}) {
            const {uiState = [], attachmentType, showGround, installState, billboardState = {}} = payload, savedOf = ([, field]) => uiState.find(({domPath}) => domPath === MenuStateSerializer.getElementPath(field, this.container)), wasSaved = (field) => !!savedOf(field);
            if(typeof showGround === "boolean") this.#showGround = showGround;
            this.#leg.restoreOldPaint(wasSaved(this.#leg.isPainted));
            this.#frame.restoreOldPaint(wasSaved(this.#frame.isPainted));
            this.#footing.restoreOldCage(wasSaved(this.#footing.hasCageField));
            //its Quick Lookup writes over the minutes as it's restored. Before v10.813 only the fields were saved
            if(installState) this.#install.applySerializedState(installState);
            else this.#install.timeFields.forEach(field => {
                  const saved = savedOf(field);
                  if(saved && field[1].value !== String(saved.value ?? "")) $(field[1]).val(saved.value).change();
            });
            if(billboardState.colour) dropdownInfieldIconsSearchSetSelected(this.#colour, billboardState.colour, false, true);
            Object.entries(billboardState.artwork ?? {}).forEach(([face, url]) => {if(String(url).startsWith("data:image/")) this.#setPicture(face, url);});
            this.#setLayout(attachmentType ?? BillboardModel.DEFAULT_LAYOUT);
            this.#syncCards({openIfChanged: true});
      }

      get #savedState() {
            this.#draw2D();
            return {
                  payload: {attachmentType: this.#layout, showGround: this.#showGround, installState: this.#install.getSerializedState(), billboardState: {colour: this.#colour[1].value, artwork: Object.fromEntries(this.#pictures)}},
                  captureAssets: (assets) => {
                        const data = this.#drawing?.unscaledSVGString;
                        if(!data) return;
                        const assetRef = MenuStateSerializer.registerAsset(assets, {type: "svg", mime: "image/svg+xml", encoding: "utf8", data});
                        assets.__payload = {assetRefs: [assetRef], previewAssetRef: assetRef};
                  }
            };
      }

      // ----- creating -----

      #makeButtons() {
            const make = (className, icon, text) => {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "ld-action " + className;
                  button.innerHTML = MenuCard.iconHtml(icon) + text;
                  this.footer.append(button);
                  return button;
            };
            make("ld-primary", "plus", "Create new Billboard product").addEventListener("click", () => this.#runCreate());
            const drag = make("ld-drag", "grip", "Drag onto product to populate");
            drag.addEventListener("click", () => {if(this.#isReady()) Toast.notify("Drag this button onto a product to add the billboard's parts to it.", 4000, {position: "top-right"});});
            //before ProductDropTarget's own dragstart, so a sign that can't be made can't be dragged
            drag.addEventListener("dragstart", (e) => {
                  if(this.#isReady()) return;
                  e.preventDefault();
                  e.stopImmediatePropagation();
            });
            ProductDropTarget.makeDraggable(drag, (productNo) => this.#runCreate({existingProductNo: productNo}));
      }

      /** checked before Corebridge is touched, so half a product isn't left behind */
      #isReady() {
            const noSize = [["post", this.#leg], ["frame", this.#frame], ["baseplate", this.#baseplate]].find(([, part]) => part.isOn && !part.size);
            const missing = [this.#leg, this.#frame, this.#baseplate].filter(part => part.isOn && part.size && !BillboardPart.hasPart(part.partName)).map(part => "\"" + part.partName + "\"");
            const problem = noSize ? "Choose a " + noSize[0] + " size." : this.#model.error ?? (missing.length ? "Corebridge has no part called " + missing.join(" or ") + ". Choose another size." : this.#coating.length && !BillboardPart.hasPart(BillboardMenu.#COATING_PART) ? "Corebridge has no part called \"" + BillboardMenu.#COATING_PART + "\"." : null);
            if(problem) Toast.warn(problem, 6000, {position: "top-right"});
            return !problem;
      }

      //one at a time: part numbers would clash if two ran together
      async #runCreate(options = {}) {
            if(this.#isCreating || !this.#isReady()) return;
            const cap = this.#leg.isOn ? this.#leg.capPart : null;
            if(cap && !cap.part) Toast.warn("Corebridge has no \"" + cap.name + "\" part, so the caps haven't been added.", 10000, {position: "top-right"});
            this.#isCreating = true;
            this.footer.classList.add("ld-busy");
            try {
                  await this.#create(options);
            } catch(error) {
                  console.error("[TamperScript] billboard product failed", error);
                  Toast.error("Adding the billboard's parts failed: " + (error?.message || error), 8000, {position: "top-right"});
            } finally {
                  this.#isCreating = false;
                  this.footer.classList.remove("ld-busy");
            }
      }

      async #create({existingProductNo = null}) {
            const isNew = existingProductNo === null, model = this.#model, coating = this.#coating, saved = this.#savedState;
            this.minimize();
            if(isNew) await AddBlankProduct();
            const productNo = isNew ? getNumProducts() : existingProductNo, existing = isNew ? null : ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
            let partIndex = 0;
            if(isNew) {
                  await setProductName(productNo, "POST and PANEL SIGN");
                  const described = [this.#sign.Description(model), this.#frame.Description(model, this.#finishText(this.#frame)), this.#leg.Description(model, this.#finishText(this.#leg)), this.#baseplate.Description(), this.#footing.Description(), this.#artwork.Description(), this.#install.Description()];
                  await setProductSummary(productNo, "Post and Panel / Billboard Sign <br><br>" + described.join(""));
            } else {
                  partIndex = getNumPartsInProduct(productNo);
                  //GroupParts groups every ticked part, so parts already ticked in this product would join the sign's groups
                  existing.Parts().forEach(part => part.PartGroupSelected?.(false));
            }

            partIndex = await this.createSerializedStatePart(productNo, partIndex, saved);
            partIndex = await this.#sign.Create(productNo, partIndex, model);
            partIndex = await this.#leg.Create(productNo, partIndex, model);
            partIndex = await this.#frame.Create(productNo, partIndex, model);
            for(const {part, width, height, count, text} of coating) {
                  await q_AddPart_DimensionWH(productNo, partIndex, true, BillboardMenu.#COATING_PART, count, width, height, "[POWDERCOAT] " + part.replace(/^./, letter => letter.toUpperCase()) + ", " + this.#colourName, "Charged by " + text, false);
                  partIndex++;
            }
            partIndex = await this.#baseplate.Create(productNo, partIndex, model);
            partIndex = await this.#footing.Create(productNo, partIndex, model);
            partIndex = await this.#production.Create(productNo, partIndex);
            partIndex = await this.#install.Create(productNo, partIndex);
            partIndex = await this.#artwork.Create(productNo, partIndex);

            const quantity = this.#totalQuantity.qty;
            if(isNew) await setProductQty(productNo, quantity);
            else if(Number(existing.Qty()) !== Number(quantity)) {
                  //the parts are per sign, so the product's own quantity decides how many are charged
                  Toast.warn("Product " + productNo + " has a quantity of " + Number(existing.Qty()) + ", but the menu's Total quantity is " + quantity + ". The parts are per sign, so check the product's quantity.", 10000, {position: "top-right"});
            }
            Toast.notify("Done.", 3000, {position: "top-right"});
      }
}
