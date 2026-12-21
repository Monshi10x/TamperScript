
class JobBoard {
      // BACKEND APPEARANCE OPTION (applies to both Design and Production boards):
      // "light" = modern colour lanes; "legacy" = original board and stage controls.
      // Change this value and reload the board to switch styles.
      static boardTheme = "light";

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
            if(this.#isLightTheme) this.optionsHeader.classList.add("boardLightOptions");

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
                  }, this.optionsHeader);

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

      AddToHeader(element) {
            this.optionsHeader.appendChild(element);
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

            for(let x = 0; x < container.headingContainer.children.length; x++) {
                  container.headingContainer.children[x].classList.add("x-scrollable");
            }
      }

      #styleLightStage(container, colour) {
            // Keep the real queue colour unchanged for drag-and-drop and CoreBridge saves;
            // the lighter lane surface is purely a CSS presentation of that colour.
            container.container.classList.add("boardLightStage");
            container.container.style.setProperty("--board-stage-colour", colour);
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