/**
 * The billboard on the full screen: BillboardScene with a panel of views, sliders and parts, and the workshop PDF.
 * Opened by the blue 3D viewer button under the Billboard menu's drawing.
 */
class ModalBillboard3D extends ModalJoinHelper {
      static #PARTS = {sign: "Sign", back: "Back sign", frame: "Frame", posts: "Posts", caps: "Post caps", plates: "Baseplates", screws: "Screws", footings: "Footings", cage: "Steel cage", grass: "Grass", trees: "Trees", person: "Person, 1.75 m"};

      #scene;
      #model;
      #details;
      #panel;
      #exportButton = document.createElement("button");
      #inputs = {};
      #checks = {};
      #isClosed = false;
      #isExporting = false;

      /**
       * @param {object} options
       * @param {BillboardModel} options.model
       * @param {object} options.finish see BillboardScene.show
       * @param {Map<string, string>} options.artwork "A front" -> picture
       * @param {object} options.details names and words for the PDF, see BillboardMenu's #details
       */
      constructor({model, finish, artwork, details}) {
            super("Billboard 3D viewer", 1, () => { }, {
                  path: "Quick Price / Billboard", context: "3D viewer", eyebrow: "Overall size", pieceNoun: "side",
                  hint: "Drag to orbit \u00b7 Right-drag to pan \u00b7 Scroll to zoom", applyText: null
            });
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;//Enter in a field would close it
            this.modalOpaqueBackground.style.zIndex = "1004";
            this.#model = model;
            this.#details = details;

            const holder = document.createElement("div"), fps = document.createElement("div");
            holder.style = "position:absolute;inset:0;background-color:#17181b;";
            this.stageElement.appendChild(holder);
            this.#scene = new BillboardScene(holder, {
                  view: {textSize: 1.35},
                  onReady: () => {
                        this.#panel.inert = false;
                        this.#exportButton.disabled = false;
                  },
                  onMove: () => this.refreshZoomLabel(),
                  onDraw: (ms) => {fps.textContent = Math.round(1000 / Math.max(1, ms)) + " fps";}
            });
            fps.style = "position:absolute;top:8px;left:10px;color:#fff;text-shadow:0 1px 2px #000;font-size:11px;font-variant-numeric:tabular-nums;pointer-events:none;";
            fps.title = "Frames drawn per second while the view moves";
            const exportButton = this.#exportButton;
            exportButton.type = "button";
            exportButton.className = "cd-button";
            exportButton.style = "position:absolute;top:10px;right:10px;";
            exportButton.title = "Workshop drawings: sizes, frame cut list, posts, footings and parts";
            exportButton.textContent = "PDF";
            exportButton.disabled = true;
            exportButton.addEventListener("click", () => this.#exportPdf());
            holder.append(fps, exportButton);

            this.#buildPanel();
            this.#panel = this.stageElement.closest(".tsDarkModal").querySelector(".cd-inspector");
            this.#panel.inert = true;//until the sign is there to change
            this.setViewControls({zoomBy: (factor) => this.#scene.zoomBy(factor), fit: () => this.#scene.fit(), zoomPercent: () => this.#scene.zoomPercent});
            this.updateSummary(model.sides.length, {width: roundNumber(model.overall.width, 1), height: model.top});
            this.#scene.show(model, finish);
            artwork.forEach((url, face) => this.#scene.setArtwork(face, url));
      }

      hide() {
            super.hide();
            if(this.#isClosed) return;
            this.#isClosed = true;
            this.#scene?.dispose();
      }

      /** the parts this sign has */
      get #parts() {
            const model = this.#model, {posts, frame, footing, baseplate} = model.spec, faces = model.faces;
            const has = {
                  sign: faces.length > 0, back: faces.some(({face}) => face.isBack), frame: frame.isOn, posts: posts.isOn, caps: posts.isOn, plates: posts.isOn && baseplate.isOn,
                  screws: model.screwCount > 0 || model.signScrewCount > 0 || (posts.isOn && baseplate.isOn && !footing.isOn), footings: posts.isOn && (footing.isOn || baseplate.isOn), cage: posts.isOn && footing.isOn && footing.hasCage, grass: true, trees: true, person: true
            };
            return Object.keys(ModalBillboard3D.#PARTS).filter(part => has[part]);
      }

      /** changes the view, with the sliders and ticks to match */
      #setView(change, options) {
            this.#scene.setView(change, options);
            Object.entries(this.#inputs).forEach(([key, input]) => {if(change[key] !== undefined) input.value = change[key];});
            if(change.hidden) Object.entries(this.#checks).forEach(([part, input]) => {input.checked = !change.hidden.includes(part);});
      }

      /** the scene is rebuilt at the next frame, and only then is there something to fit */
      #lookOnceDrawn(view) {
            requestAnimationFrame(() => requestAnimationFrame(() => {if(!this.#isClosed) this.#scene.lookFrom(view);}));
      }

      #buildPanel() {
            const button = (parent, text, onClick) => {
                  const element = document.createElement("button");
                  element.type = "button";
                  element.className = "cd-button";
                  element.textContent = text;
                  element.addEventListener("click", onClick);
                  parent.appendChild(element);
            };
            const {frame, posts, footing} = this.#model.spec, hasGround = posts.isOn && footing.isOn;
            const show = this.addInspectorSection("Show");
            show.classList.add("cd-grid2");
            button(show, "Finished", () => this.#setView({explode: 0, grass: 1, hidden: []}, {refit: true}));
            button(show, "Exploded", () => {
                  this.#setView({explode: 100, grass: 0.35, hidden: []});
                  this.#lookOnceDrawn("apart");
            });
            if(frame.isOn && this.#model.faces.length) button(show, "Frame only", () => this.#setView({explode: 0, hidden: ["sign", "back"]}));
            if(hasGround) button(show, "In the ground", () => {
                  this.#setView({explode: 0, grass: 0.15, hidden: []});
                  this.#lookOnceDrawn("footings");
            });

            const camera = this.addInspectorSection("Look from");
            camera.classList.add("cd-grid2");
            [["Front", "front"], ["Rear", "rear"], ["Straight on", "straight"], ["Side", "side"], ["Above", "above"]].forEach(([text, view]) => button(camera, text, () => this.#scene.lookFrom(view)));

            const sliders = this.addInspectorSection("Adjust");
            const slider = (label, key, max, value) => {
                  const row = document.createElement("label");
                  row.className = "cd-row";
                  row.innerHTML = '<span class="cd-rowlabel">' + label + '</span><input class="cd-range" type="range" min="0" max="' + max + '" step="' + max / 100 + '" value="' + value + '">';
                  this.#inputs[key] = row.querySelector("input");
                  this.#inputs[key].addEventListener("input", () => this.#scene.setView({[key]: parseFloat(this.#inputs[key].value)}));
                  sliders.appendChild(row);
            };
            slider("Grass", "grass", 1, this.#scene.view.grass);
            if(hasGround) slider("Concrete", "concrete", 1, this.#scene.view.concrete);
            slider("Pull apart", "explode", 100, 0);

            const parts = this.addInspectorSection("Parts");
            parts.classList.add("cd-checks");
            this.#parts.forEach(part => {[, this.#checks[part]] = this.createCheckField(ModalBillboard3D.#PARTS[part], true, (e) => this.#scene.setHidden(part, !e.target.checked), parts);});
            [["Measures", "measures"], ["Shadows", "shadows"], ["Sky", "sky"]].forEach(([text, key]) => this.createCheckField(text, this.#scene.view[key], (e) => this.#scene.setView({[key]: e.target.checked}), parts));

            const list = this.addInspectorSection("Construction");
            this.#details.summary.forEach(([name, text]) => {
                  const row = document.createElement("div"), label = document.createElement("span"), value = document.createElement("span");
                  row.className = "cd-row cd-subtle";
                  label.className = "cd-rowlabel";
                  label.textContent = name;
                  value.textContent = text;
                  row.append(label, value);
                  list.appendChild(row);
            });
      }

      // ----- PDF -----

      async #exportPdf() {
            if(!this.#scene.isReady || this.#isExporting) return;
            this.#isExporting = true;
            this.#exportButton.disabled = true;
            this.#exportButton.textContent = "Making the PDF...";
            this.#panel.inert = true;
            try {
                  //only fetched when it's wanted; pinned, like three.js
                  const [{jsPDF}] = await Promise.all([import("https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm"), new Promise(resolve => setTimeout(resolve, 50))]);
                  if(this.#isClosed) return;
                  const images = await this.#scene.takePictures(this.#pictures());
                  if(!images) return;
                  const {width} = this.#model.overall, size = roundNumber(width, 0) + "x" + roundNumber(this.#model.top, 0);
                  new BillboardDrawings({jsPDF, images, model: this.#model, data: this.#workshopData()}).save("Billboard " + size + " workshop drawings.pdf");
            } catch(error) {
                  console.error("[TamperScript] billboard PDF failed", error);
                  Toast.error("The PDF couldn't be made: " + (error?.message || error), 8000, {position: "top-right"});
            } finally {
                  this.#isExporting = false;
                  if(!this.#isClosed) {
                        this.#exportButton.textContent = "PDF";
                        this.#exportButton.disabled = false;
                        this.#panel.inert = false;
                  }
            }
      }

      #pictures() {
            const {frame, posts} = this.#model.spec, plain = {explode: 0, measures: false, grass: 1, concrete: 0.6, shadows: true, sky: true};
            return [
                  {title: "Finished sign", note: "Sizes are on the next page.", look: "front", view: {...plain, measures: true}, width: 2100, height: 1600},
                  ...(frame.isOn && this.#model.faces.length ? [{title: "Frame and posts", note: "Without the sheets.", look: "front", view: {...plain, hidden: ["sign", "back", "person"]}}] : []),
                  {title: "Pulled apart", note: "The parts and how they go together.", look: "apart", view: {...plain, explode: 100, grass: 0.35}},
                  {title: "From behind", note: "", look: "rear", view: {...plain, hidden: ["person"]}},
                  ...(posts.isOn ? [{title: "In the ground", note: "The grass is see-through.", look: "footings", view: {...plain, grass: 0.15, hidden: ["person", "trees"]}}] : [])
            ];
      }

      #workshopData() {
            const model = this.#model, {overall, spec} = model, {width, depth} = overall, f = (value) => roundNumber(value, 1), details = this.#details;
            const contents = ["3D views", "Overall sizes", ...(spec.frame.isOn ? ["Frame, with its cut list"] : []), ...(spec.posts.isOn ? ["Posts" + (spec.baseplate.isOn ? " and baseplates" : "")] : []), ...(spec.footing.isOn ? ["Footings"] : []), ...(details.coating.length ? ["Powdercoating"] : []), "Parts and materials"];
            return {
                  ...details, size: f(width) + " x " + f(model.top) + (model.hasCorner ? " x " + f(depth) + " deep" : ""), date: new Date().toLocaleDateString("en-AU"), contents,
                  notes: model.warnings.map(({text}) => text)
            };
      }
}
