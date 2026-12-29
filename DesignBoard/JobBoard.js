
// Shared by Design and Production boards. Empty selection means all customers;
// selected companies are OR-ed together, then intersected with the text search.
class BoardCustomerFilter {
      static #nextId = 0;
      #getJobs;
      #onChange;
      #customers = [];
      #selected = new Set();
      #input;
      #toggle;
      #panel;
      #search;
      #list;
      #clear;
      #open = false;
      element;

      static key(value) {
            return String(value ?? "").trim().toLowerCase();
      }

      static customers(jobs) {
            let names = new Map();
            for(let job of jobs) {
                  let name = String(job.CompanyName ?? "").trim();
                  let key = this.key(name);
                  if(key && !names.has(key)) names.set(key, name);
            }
            return Array.from(names, ([key, name]) => ({key, name}))
                  .sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: "base", numeric: true}));
      }

      constructor({getJobs, onChange, lightTheme = false}) {
            this.#getJobs = getJobs;
            this.#onChange = onChange;
            let id = "board-customer-filter-" + (++BoardCustomerFilter.#nextId);

            this.element = document.createElement("div");
            this.element.className = "boardCustomerFilter";
            let label = document.createElement("label");
            label.htmlFor = id;
            label.textContent = "Company Name";
            this.element.appendChild(label);

            this.#input = document.createElement("input");
            this.#input.id = id;
            this.#input.type = "search";
            this.#input.autocomplete = "off";
            this.#input.placeholder = "Search companies";
            this.#input.addEventListener("input", () => this.#onChange());
            this.element.appendChild(this.#input);

            this.#toggle = document.createElement("button");
            this.#toggle.type = "button";
            this.#toggle.className = "boardCustomerFilterToggle";
            this.#toggle.setAttribute("aria-expanded", "false");
            this.#toggle.setAttribute("aria-controls", id + "-panel");
            this.#toggle.setAttribute("aria-label", "Choose board customers (all customers)");
            this.#toggle.title = "Choose board customers";
            this.#toggle.addEventListener("click", () => this.#open ? this.close() : this.open());
            this.element.appendChild(this.#toggle);

            // The header clips its fields and sits next to a scrollable board.
            // Mount the popup on body so neither the header nor lanes clip it.
            this.#panel = document.createElement("div");
            this.#panel.id = id + "-panel";
            this.#panel.className = "boardCustomerFilterPanel" + (lightTheme ? " boardCustomerFilterLight" : "");
            this.#panel.setAttribute("role", "group");
            this.#panel.setAttribute("aria-label", "Choose board customers");
            this.#panel.hidden = true;

            let bar = document.createElement("div");
            bar.className = "boardCustomerFilterBar";
            let title = document.createElement("strong");
            title.textContent = "Customers";
            bar.appendChild(title);

            this.#clear = document.createElement("button");
            this.#clear.type = "button";
            this.#clear.className = "boardCustomerFilterClear";
            this.#clear.textContent = "Clear selection";
            this.#clear.addEventListener("click", () => {
                  this.#selected.clear();
                  this.#renderList();
                  this.#updateSummary();
                  this.#onChange();
            });
            bar.appendChild(this.#clear);
            this.#panel.appendChild(bar);

            this.#search = document.createElement("input");
            this.#search.type = "search";
            this.#search.placeholder = "Find a customer…";
            this.#search.setAttribute("aria-label", "Find a customer in the list");
            this.#search.autocomplete = "off";
            this.#search.addEventListener("input", () => this.#renderList());
            this.#panel.appendChild(this.#search);

            this.#list = document.createElement("div");
            this.#list.className = "boardCustomerFilterList";
            this.#panel.appendChild(this.#list);
            document.body.appendChild(this.#panel);

            document.addEventListener("pointerdown", (event) => {
                  if(this.#open && !this.element.contains(event.target) && !this.#panel.contains(event.target)) this.close();
            }, true);
            document.addEventListener("focusin", (event) => {
                  if(this.#open && !this.element.contains(event.target) && !this.#panel.contains(event.target)) this.close();
            });
            document.addEventListener("keydown", (event) => {
                  if(this.#open && event.key === "Escape") {
                        event.preventDefault();
                        this.close(true);
                  }
            });
            window.addEventListener("resize", () => {if(this.#open) this.#position();});
            window.addEventListener("scroll", (event) => {
                  if(this.#open && (event.target === window || !this.#panel.contains(event.target))) this.#position();
            }, true);
            this.#updateSummary();
      }

      matches(companyName) {
            let key = BoardCustomerFilter.key(companyName);
            return (!this.#selected.size || this.#selected.has(key)) &&
                  key.includes(BoardCustomerFilter.key(this.#input.value));
      }

      refresh() {
            this.#customers = BoardCustomerFilter.customers(this.#getJobs());
            let available = new Set(this.#customers.map(customer => customer.key));
            let oldSize = this.#selected.size;
            for(let key of this.#selected) if(!available.has(key)) this.#selected.delete(key);
            if(this.#open) this.#renderList();
            this.#updateSummary();
            if(oldSize !== this.#selected.size) this.#onChange();
      }

      open() {
            if(this.#open) return;
            this.#open = true;
            this.#search.value = "";
            this.refresh();
            this.#panel.hidden = false;
            this.#toggle.setAttribute("aria-expanded", "true");
            this.#position();
            this.#search.focus({preventScroll: true});
      }

      close(returnFocus = false) {
            if(!this.#open) return;
            this.#open = false;
            this.#panel.hidden = true;
            this.#toggle.setAttribute("aria-expanded", "false");
            if(returnFocus) this.#toggle.focus({preventScroll: true});
      }

      #position() {
            let rect = this.element.getBoundingClientRect();
            let width = Math.max(0, Math.min(Math.max(rect.width, 300), window.innerWidth - 16));
            let below = window.innerHeight - rect.bottom - 14;
            let above = rect.top - 14;
            let placeAbove = below < 260 && above > below;
            let available = Math.max(0, placeAbove ? above : below);
            let height = Math.min(380, available);
            this.#panel.style.width = width + "px";
            this.#panel.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + "px";
            this.#panel.style.maxHeight = height + "px";
            this.#panel.style.top = placeAbove ? "auto" : (rect.bottom + 6) + "px";
            this.#panel.style.bottom = placeAbove ? (window.innerHeight - rect.top + 6) + "px" : "auto";
      }

      #updateSummary() {
            let count = this.#selected.size;
            this.#toggle.textContent = count ? count + " selected" : "All";
            this.#toggle.setAttribute("aria-label", "Choose board customers (" +
                  (count ? count + " selected" : "all customers") + ")");
            this.#toggle.classList.toggle("hasSelection", count > 0);
            this.#clear.disabled = !count;
      }

      #renderList() {
            let query = BoardCustomerFilter.key(this.#search.value);
            this.#list.replaceChildren();
            for(let customer of this.#customers) {
                  if(!customer.key.includes(query)) continue;
                  let row = document.createElement("label");
                  row.className = "boardCustomerFilterRow";
                  let tick = document.createElement("input");
                  tick.type = "checkbox";
                  tick.checked = this.#selected.has(customer.key);
                  tick.addEventListener("change", () => {
                        if(tick.checked) this.#selected.add(customer.key);
                        else this.#selected.delete(customer.key);
                        this.#updateSummary();
                        this.#onChange();
                  });
                  row.appendChild(tick);
                  let name = document.createElement("span");
                  name.textContent = customer.name;
                  row.appendChild(name);
                  this.#list.appendChild(row);
            }
            if(!this.#list.children.length) {
                  let empty = document.createElement("div");
                  empty.className = "boardCustomerFilterEmpty";
                  empty.textContent = this.#customers.length ? "No matching customers" : "No customers on this board";
                  this.#list.appendChild(empty);
            }
      }
}


class JobBoard {
      // Keep the legacy layout available for troubleshooting. Light/dark mode is
      // a separate presentation preference and never changes queue behaviour.
      static boardTheme = "light";
      static #appearanceKey = "tamperScript.boardAppearance";
      static #jobAppearanceKey = "tamperScript.designJobAppearance";

      // Use the original queue colour without tinting or remapping it. Choose
      // black or white labels by WCAG relative luminance so pale and dark lanes
      // remain equally legible in either appearance mode.
      static stageTextColour(colour) {
            let hex = String(colour).trim();
            if(!/^#[a-f0-9]{6}$/i.test(hex)) return "#fff";
            let channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
                  .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
            let luminance = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
            return luminance >= .179128784747792 ? "#000" : "#fff";
      }

      // The design board itself is always dark (.ts-boardheader), so there the switch is only for the jobs opened from it. They're dark
      // unless light is chosen, and that's saved apart from the production board's choice, which is for its whole page.
      #isJobsOnly = document.documentElement.classList.contains("ts-boardheader");
      #darkMode = this.#isJobsOnly;
      #themeToggle;
      #headerFilters;

      #isLightTheme = false;
      currentUser;
      #parentToAppendTo;
      #scrollableContainer;
      columnContainers = [/**{title: "", containerObject: UIContainerType3},...*/];
      #defaultView = "Card View";
      optionsHeader;

      constructor(parentToAppendTo) {
            this.#parentToAppendTo = parentToAppendTo;

            this.Init();
      }

      Init() {
            this.currentUser = document.querySelector("#CurrentUserLabel").innerText;
            this.#scrollableContainer = document.createElement("div");
            this.#scrollableContainer.style = "display:flex;float:left;width:100vw;height:calc(100vh - 157px);background-color:" + COLOUR.DarkGrey + ";flex-wrap: nowrap;overflow: auto;overflow-x:scroll;margin-bottom:0px;";
            this.#scrollableContainer.classList.add("x-scrollable");
            this.#isLightTheme = JobBoard.boardTheme === "light";
            if(this.#isLightTheme) {
                  this.#scrollableContainer.classList.add("boardLightTheme");
                  document.body.classList.add("boardModernPage");
                  try {
                        this.#darkMode = this.#isDarkChoice(window.localStorage.getItem(this.#storageKey));
                  } catch(error) { /* Storage may be blocked; keep the default mode. */ }
                  this.#applyAppearance();
                  // Keep other open tabs with the same setting in sync.
                  window.addEventListener("storage", event => {
                        if(event.key === this.#storageKey || event.key === null) {
                              this.#darkMode = this.#isDarkChoice(event.newValue);
                              this.#applyAppearance();
                        }
                  });
                  JobBoard.#loadLightFonts();
            }
            this.MakeSideScrollable(this.#scrollableContainer);
            this.#parentToAppendTo.appendChild(this.#scrollableContainer);

            this.CreateOptionsHeader();
      }

      static #fontsLoaded = false;

      static #loadLightFonts() {
            if(this.#fontsLoaded || typeof GM_getResourceURL !== "function" || typeof GM_addStyle !== "function") return;
            // Installation-cached fonts avoid runtime requests to Google while
            // designers work. Keep the legacy board on its original typeface.
            let faces = [];
            for(let weight of [400, 500, 600, 700]) {
                  try {
                        let url = GM_getResourceURL("BoardPoppins" + weight);
                        if(url) faces.push('@font-face {font-family:"Board Poppins";font-weight:' + weight +
                              ';font-style:normal;font-display:swap;src:url(' + JSON.stringify(url) + ') format("woff2");}');
                  } catch(error) {
                        console.warn("Board Poppins font " + weight + " not available:", error);
                  }
            }
            if(faces.length) GM_addStyle(faces.join("\n"));
            this.#fontsLoaded = true;
      }

      MakeSideScrollable(slider) {
            //Scroll Container
            let isDown = false;
            let startX;
            let scrollLeft;

            window.addEventListener('mousedown', (e) => {
                  if(e.target.classList.contains("x-scrollable")) {
                        e.preventDefault();
                        isDown = true;
                        slider.classList.add('active');
                        startX = e.pageX - slider.offsetLeft;
                        scrollLeft = slider.scrollLeft;
                  }
            });
            window.addEventListener('mouseleave', () => {

            });
            window.addEventListener('mouseup', () => {
                  isDown = false;
                  slider.classList.remove('active');
            });
            window.addEventListener('mousemove', (e) => {
                  if(!isDown) return;

                  e.preventDefault();
                  const x = e.pageX - slider.offsetLeft;
                  const walk = (x - startX) * 1;
                  slider.scrollLeft = scrollLeft - walk;
            });
      }

      CreateOptionsHeader() {
            this.optionsHeader = document.createElement("div");
            this.optionsHeader.style = "width:100%;height:75px;display:block;float: left;background-color:" + COLOUR.DarkGrey;
            this.#headerFilters = this.optionsHeader;
            if(this.#isLightTheme) {
                  this.optionsHeader.classList.add("boardLightOptions");
                  this.#headerFilters = document.createElement("div");
                  this.#headerFilters.className = "boardHeaderFilters";
                  this.optionsHeader.appendChild(this.#headerFilters);

                  this.#themeToggle = document.createElement("button");
                  this.#themeToggle.className = "boardThemeToggle";
                  this.#themeToggle.type = "button";
                  this.#themeToggle.setAttribute("aria-label", "Dark mode");
                  this.#themeToggle.addEventListener("click", () => {
                        this.#darkMode = !this.#darkMode;
                        this.#applyAppearance();
                        try {
                              window.localStorage.setItem(this.#storageKey, this.#darkMode ? "dark" : "light");
                        } catch(error) { /* The toggle still works if persistence is unavailable. */ }
                  });
                  this.optionsHeader.appendChild(this.#themeToggle);
                  this.#applyAppearance();
            }

            let existingJobBoard = document.querySelector("#MainContent");
            let existingJobBoardFooter = document.querySelector("#divFooterLogoWrapper");

            insertBefore(this.optionsHeader, existingJobBoard);

            let option_viewType = createDropdown_Infield("View", 1, "width:200px;box-shadow:none;",
                  [createDropdownOption("List View", "List View"),
                  createDropdownOption("Card View", "Card View"),
                  createDropdownOption("All", "All")], () => {
                        if(option_viewType[1].value == "List View") {
                              $(existingJobBoard).show();
                              $(existingJobBoardFooter).show();
                              $(this.#scrollableContainer).hide();
                        } else if(option_viewType[1].value == "Card View") {
                              $(existingJobBoard).hide();
                              $(existingJobBoardFooter).hide();
                              $(this.#scrollableContainer).show();
                        } else if(option_viewType[1].value == "All") {
                              $(existingJobBoard).show();
                              $(existingJobBoardFooter).show();
                              $(this.#scrollableContainer).show();
                        }
                  }, this.#headerFilters);

            switch(this.#defaultView) {
                  case "List View":
                        $(existingJobBoard).show();
                        $(existingJobBoardFooter).show();
                        $(this.#scrollableContainer).hide();
                        break;

                  case "Card View":
                        $(existingJobBoard).hide();
                        $(existingJobBoardFooter).hide();
                        $(this.#scrollableContainer).show();
                        break;

                  case "All":
                        $(existingJobBoard).show();
                        $(existingJobBoardFooter).show();
                        $(this.#scrollableContainer).show();
                        break;

                  default: break;
            }
      }

      get #storageKey() {
            return this.#isJobsOnly ? JobBoard.#jobAppearanceKey : JobBoard.#appearanceKey;
      }

      /** Whether a saved choice ("dark", "light", or null for none yet) means dark. */
      #isDarkChoice(choice) {
            return this.#isJobsOnly ? choice !== "light" : choice === "dark";
      }

      #applyAppearance() {
            if(this.#darkMode) document.body.classList.add("boardDarkMode");
            else document.body.classList.remove("boardDarkMode");
            if(this.#themeToggle) {
                  this.#themeToggle.textContent = (this.#darkMode ? "☀  Light" : "☾  Dark") + (this.#isJobsOnly ? " jobs" : "");
                  this.#themeToggle.setAttribute("aria-label", this.#isJobsOnly ? "Open jobs in dark mode" : "Dark mode");
                  this.#themeToggle.setAttribute("aria-pressed", String(this.#darkMode));
                  let newMode = this.#darkMode ? "light" : "dark";
                  this.#themeToggle.title = this.#isJobsOnly ? "Open jobs in " + newMode + " mode" : "Switch to " + newMode + " mode";
            }
      }

      AddToHeader(element) {
            this.#headerFilters.appendChild(element);
      }

      CreateBoard(title = "", colour = "#ff0000", CBQueueID, CBStateId, WIPStatus) {
            let container = new UIContainerType3("width:calc(17%);min-width:350px;max-width:450px;height:calc(100%);flex: 0 0 auto;margin:0px;", title, this.#scrollableContainer);
            container.container.style.cssText += "background-color:" + colour + ";";
            container.contentContainer.style.cssText += "min-height:calc(100% - 30px)";
            container.contentContainer.backgroundColour = colour;
            container.contentContainer.CBQueueID = CBQueueID;
            container.contentContainer.CBStateId = CBStateId;
            container.contentContainer.WIPStatus = WIPStatus;
            container.contentContainer.classList.add("x-scrollable");
            container.headingContainer.classList.add("x-scrollable");

            if(this.#isLightTheme) this.#styleLightStage(container, colour);

            let _this = this;
            new Sortable(container.contentContainer, {
                  animation: 120,
                  group: 'shared',
                  swapThreshold: 1,
                  ghostClass: 'sortable-ghost',
                  direction: 'vertical',

                  //Draw our own copy of the card that follows the mouse, instead of the browser's native drag image,
                  //which stopped showing in Chrome. On body so the scrolling columns can't clip it.
                  forceFallback: true,
                  fallbackOnBody: true,
                  // A body-level fallback clone cannot inherit the lane's modern styles.
                  fallbackClass: this.#isLightTheme ? "boardLightDragGhost" : "sortable-fallback",
                  // Interacting with the proof, including holding it for the ring
                  // menu, must never start a card drag. Other card targets are unchanged.
                  filter: this.#isLightTheme ? ".jobBoardProof" : undefined,
                  preventOnFilter: false,
                  fallbackTolerance: 3,//a few px of wobble is still a click (opens the job)

                  onStart: (event) => this.#highlightColumn(event.from),
                  onEnd: function(event) {
                        _this.#highlightColumn(null);
                        _this.#previewDroppedColour(event);
                        _this.OnMoveEnd(event);
                  },
                  onMove: (evt, originalEvent) => {
                        this.#highlightColumn(evt.to);
                        return _this.OnMove(evt, originalEvent);
                  },
            });
            this.columnContainers.push({title: title, containerObject: container});

            // Only the Awaiting Approval stage gets the activity strip; drag and
            // WIP moves use the actual lane, rather than a stale status string.
            if(WIPStatus === "WIP : Awaiting Proof Approval") this.#watchApprovalActivity(container.contentContainer);


            for(let x = 0; x < container.headingContainer.children.length; x++) {
                  container.headingContainer.children[x].classList.add("x-scrollable");
            }
      }

      #approvalActivity = new WeakMap();

      #watchApprovalActivity(lane) {
            lane.classList.add("boardAwaitingApprovalLane");
            let refresh = () => {
                  for(let card of Array.from(lane.children)) {
                        if(!card.containerObject || !card.classList.contains("UIContainer_Design")) continue;
                        this.#refreshApprovalCard(card);
                  }
            };
            new MutationObserver((records = []) => {
                  for(let record of records) for(let card of record.removedNodes) {
                        if(card.parentNode !== lane) card.classList?.remove("boardHasProofActivity");
                  }
                  refresh();
            }).observe(lane, {childList: true});
            // Keep the band's timestamp current while the board stays open.
            let timer = setInterval(() => {
                  if(!lane.isConnected) {clearInterval(timer); return;}
                  if(!document.hidden) refresh();
            }, 5 * 60 * 1000);
            refresh();
      }

      #refreshApprovalCard(card) {
            let state = this.#approvalActivity.get(card);
            if(!state) {
                  let band = document.createElement("div");
                  band.className = "boardProofActivityBand";
                  band.textContent = "Checking proof portal activity…";
                  band.dataset.tone = "unknown";
                  band.addEventListener("click", () => card.containerObject.popOut?.());
                  card.appendChild(band);
                  state = {band, result: null, loading: false, expires: 0};
                  this.#approvalActivity.set(card, state);
            }
            card.classList.add("boardHasProofActivity");
            if(typeof BoardProofHistory === "undefined") {
                  state.band.textContent = "Proof portal history unavailable";
                  return;
            }
            let paint = () => {
                  let summary = BoardProofHistory.describe(state.result);
                  state.band.textContent = summary.text;
                  state.band.title = summary.title;
                  state.band.dataset.tone = summary.tone;
            };
            if(state.result) paint();
            if(state.loading || state.expires > Date.now()) return;
            state.loading = true;
            BoardProofHistory.read(card.containerObject.OrderId ?? card.containerObject.jobObject?.OrderId)
                  .then(result => {
                        state.result = result;
                        state.expires = Date.now() + (result.status === "unavailable" ? 60000 : BoardProofHistory.cacheDuration);
                        paint();
                  })
                  .catch(() => {
                        state.result = {status: "unavailable"};
                        state.expires = Date.now() + 60000;
                        paint();
                  })
                  .finally(() => {state.loading = false;});
      }

      #styleLightStage(container, colour) {
            // The visible lane and the saved CoreBridge queue use the same original colour.
            // Only text and UI affordances adapt for contrast.
            container.container.classList.add("boardLightStage");
            container.container.style.setProperty("--board-stage-colour", colour);
            container.container.style.setProperty("--board-stage-ink", JobBoard.stageTextColour(colour));
            container.headingContainer.classList.add("boardLightStageHeading");
            container.contentContainer.classList.add("boardLightStageContent");

            // Only the light theme hides the state-level minimize/pop-out buttons.
            // The original card-level interactions are not affected.
            for(let button of container.headingContainer.querySelectorAll(":scope > button")) {
                  button.hidden = true;
                  button.style.display = "none";
            }

            let count = document.createElement("span");
            count.classList.add("boardLightStageCount");
            count.title = "Total jobs in this stage (including filtered jobs)";
            let updateCount = () => {
                  let total = Array.from(container.contentContainer.children).filter((card) =>
                        card.containerObject && card.classList.contains("UIContainer_Design")
                  ).length;
                  count.textContent = total;
                  count.setAttribute("aria-label", total + " jobs in stage");
            };
            container.headingContainer.appendChild(count);
            updateCount();

            // Counts follow the real cards on initial load, drag/reorder and WIP changes.
            // Watch only this lane's direct children, not every nested card mutation.
            new MutationObserver(updateCount).observe(container.contentContainer, {childList: true});
      }

      #colourPreviews = new WeakMap();

      #previewDroppedColour(event) {
            let card = event.item;
            let target = event.to;
            if(event.from === target || !target?.backgroundColour || !card?.containerObject || card.parentNode !== target) return;

            // Paint the destination colour immediately, without overwriting the
            // job's saved inline colour (the queue uses that to detect changes).
            let preview = {container: target, colour: target.backgroundColour};
            this.#colourPreviews.set(card, preview);
            card.style.setProperty("--board-job-preview-colour", preview.colour);
            card.classList.add("boardJobColourPreview");
            this.#setUrgentAppearance(card, preview.colour);
      }

      #setUrgentAppearance(card, colour) {
            if(colour === "#ff0000") card.classList.add("urgentPulse");
            else card.classList.remove("urgentPulse");
      }

      #finishColourPreview(card, container, preview) {
            // If another drag occurred while this API request was pending,
            // leave its newer preview in place for the next queued update.
            if(!preview || preview.container !== container || card.parentNode !== container ||
                  this.#colourPreviews.get(card) !== preview) return;

            this.#colourPreviews.delete(card);
            card.classList.remove("boardJobColourPreview");
            card.style.removeProperty("--board-job-preview-colour");
            // The inline colour now reflects either a successful priority save
            // or, on failure, the previous confirmed colour.
            this.#setUrgentAppearance(card, card.containerObject.jobColour);
      }

      #highlightedColumn = null;

      /** Darkens the column a dragged card is over (.boardColumnDragOver); null clears it. */
      #highlightColumn(list) {
            let column = this.columnContainers.find((column) => column.containerObject.contentContainer === list)?.containerObject.container ?? null;
            if(column === this.#highlightedColumn) return;

            this.#highlightedColumn?.classList.remove("boardColumnDragOver");
            column?.classList.add("boardColumnDragOver");
            this.#highlightedColumn = column;
      }

      OnMoveEnd(event) {/*Override*/}

      OnMove(evt, originalEvent) {/*Override*/}

      /** Logs every card update to the console ("[Board update ...]") so a stuck loader can be traced. */
      static logJobUpdates = true;

      #jobUpdateQueue = Promise.resolve();
      #jobUpdateRunNo = 0;

      /** Saves the dragged/updated cards of one column. Queued: runs used to overlap (drag "from" and "to", a reorder
       * calling it twice on the same column, WIP changes, the next drag), each reading container.children while the
       * other changed it. Resolves when this column's run has finished. */
      UpdateJobsInContainer(targetContainer, {reason = "load/WIP"} = {}) {
            let runNo = ++this.#jobUpdateRunNo;
            let run = this.#jobUpdateQueue.then(() => this.#updateJobsInContainerNow(targetContainer, runNo, reason));
            this.#jobUpdateQueue = run.catch(() => { });
            return run;
      }

      /** Saves the moved cards of both columns of a finished drag. */
      UpdateJobsAfterMove(event) {
            let run = this.UpdateJobsInContainer(event.from, {reason: event.from === event.to ? "reorder" : "drag from"});
            if(event.to !== event.from) run = this.UpdateJobsInContainer(event.to, {reason: "drag to"});
            return run;
      }

      #logJobUpdate(method, ...args) {
            if(JobBoard.logJobUpdates) console[method](...args);
      }

      async #updateJobsInContainerNow(container, runNo, reason) {
            let title = this.columnContainers.find((column) => column.containerObject.contentContainer === container)?.title ?? "?";
            let tag = "[Board update #" + runNo + " " + reason + " \"" + title + "\"]";
            let cards = Array.from(container.children).filter((card) => card.containerObject);
            this.#logJobUpdate("log", tag + " " + cards.length + " cards");

            for(let card of cards) {
                  let job = card.containerObject;
                  let colourPreview = this.#colourPreviews.get(card);
                  let position = Array.prototype.indexOf.call(container.children, card);
                  if(position < 0) {
                        //dragged somewhere else during this run; that drag queues its own update
                        this.#logJobUpdate("log", tag + " job " + job.Id + " left this column during the update, skipped");
                        continue;
                  }

                  let currentOrder = job.jobOrder;
                  let currentColour = job.jobColour;
                  let currentStatusId = job.jobObject.OrderProductStatusId;

                  let newOrder = position + 1;
                  let newColour = container.backgroundColour;
                  let newStateId = container.CBStateId;

                  let orderHasChanged = currentOrder != newOrder;
                  let colourHasChanged = currentColour != newColour;
                  let statusIdHasChanged = currentStatusId != newStateId && newStateId != null;

                  this.#setUrgentAppearance(card, newColour);

                  if(!(orderHasChanged || colourHasChanged || statusIdHasChanged)) {
                        this.#finishColourPreview(card, container, colourPreview);
                        continue;
                  }

                  let jobTag = tag + " job " + job.Id + " (order " + job.OrderId + ")";
                  let changes = (orderHasChanged ? " order " + currentOrder + "→" + newOrder : "") +
                        (colourHasChanged ? " colour " + currentColour + "→" + newColour : "") +
                        (statusIdHasChanged ? " status " + currentStatusId + "→" + newStateId : "");
                  let started = performance.now();
                  let step = "start";
                  this.#logJobUpdate("log", jobTag + changes + ": start");

                  let loader = new Loader(card);
                  try {
                        if(orderHasChanged || colourHasChanged) {
                              step = "updateItemPriority";
                              let result = await updateItemPriority(job.Id, job.OrderId, newOrder, newColour, container.CBQueueID);
                              this.#logJobUpdate("log", jobTag + " priority saved in " + Math.round(performance.now() - started) + " ms:", JSON.stringify(result)?.slice(0, 300));

                              job.setOrder(newOrder);
                              job.setColour(newColour);
                        }

                        if(statusIdHasChanged) {
                              step = "updateItemStatus";
                              let result = await updateItemStatus(job.Id, currentStatusId, newStateId);
                              this.#logJobUpdate("log", jobTag + " status saved in " + Math.round(performance.now() - started) + " ms:", JSON.stringify(result)?.slice(0, 300));

                              step = "setStatusId/setWIP";
                              job.setStatusId(newStateId);
                              if(container.WIPStatus) job.setWIP(container.WIPStatus);

                              step = "refresh expander";
                              $("#imgExpander_" + job.Id).click();
                              await sleep(100);
                              $("#imgExpander_" + job.Id).click();
                        }
                        this.#logJobUpdate("log", jobTag + ": done in " + Math.round(performance.now() - started) + " ms");
                  } catch(error) {
                        this.#logJobUpdate("error", jobTag + ": FAILED at " + step + " after " + Math.round(performance.now() - started) + " ms -", error);
                        //Toast.js isn't in the Production Board's includes
                        if(typeof Toast !== "undefined") Toast.error("Couldn't save job " + job.Id + " (" + step + "). See the console.", 8000, {position: "top-right"});
                  } finally {
                        this.#finishColourPreview(card, container, colourPreview);
                        loader.Delete();
                  }
            }
            this.#logJobUpdate("log", tag + " finished");
      }
}
