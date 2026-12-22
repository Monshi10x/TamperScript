// Run with: node --test Testing/JobBoardTheme.test.js
// Tests shared board construction without connecting to CoreBridge.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function setupBoard(theme, {savePriority = async () => ({}), historyReader = null, storage = new Map()} = {}) {
      let observers = new Map();
      class Element {
            constructor(tag) {
                  this.tagName = tag.toUpperCase();
                  this.children = [];
                  this.dataset = {};
                  let classes = new Set();
                  this.classList = {
                        add: (...names) => names.forEach((name) => classes.add(name)),
                        remove: (name) => classes.delete(name),
                        contains: (name) => classes.has(name)
                  };
                  this.attributes = {};
                  this.events = {};
                  let css = {cssText: "", setProperty(name, value) {this[name] = value;}, removeProperty(name) {delete this[name];}};
                  Object.defineProperty(this, "style", {
                        get: () => css,
                        set: (value) => {css.cssText = value;}
                  });
            }
            appendChild(child) {
                  if(child.parentNode) child.parentNode.removeChild(child);
                  this.children.push(child);
                  child.parentNode = this;
                  for(let callback of observers.get(this) ?? []) callback([{addedNodes: [child], removedNodes: []}]);
                  return child;
            }
            removeChild(child) {
                  this.children.splice(this.children.indexOf(child), 1);
                  child.parentNode = null;
                  for(let callback of observers.get(this) ?? []) callback([{addedNodes: [], removedNodes: [child]}]);
            }
            addEventListener(name, callback) {this.events[name] = callback;}
            querySelectorAll(selector) {
                  assert.equal(selector, ":scope > button");
                  return this.children.filter((child) => child.tagName === "BUTTON");
            }
            setAttribute(name, value) {this.attributes[name] = value;}
      }
      const body = new Element("body");
      const main = body.appendChild(new Element("main"));
      const footer = body.appendChild(new Element("footer"));
      const document = {
            body,
            createElement: (tag) => new Element(tag),
            querySelector: (selector) => ({
                  "#CurrentUserLabel": {innerText: "test"},
                  "#MainContent": main,
                  "#divFooterLogoWrapper": footer
            })[selector]
      };
      class Sortable {
            constructor(element, options) {element.sortableOptions = options;}
      }
      const windowEvents = {};
      const context = vm.createContext({
            document, window: {
                  addEventListener(name, callback) {windowEvents[name] = callback;},
                  localStorage: {getItem(key) {return storage.get(key) ?? null;}, setItem(key, value) {storage.set(key, value);}}
            }, Sortable, console, performance,
            setInterval() {return 1;}, clearInterval() {},
            BoardProofHistory: historyReader,
            Loader: class {Delete() {}},
            updateItemPriority: savePriority,
            updateItemStatus: async () => ({}),
            sleep: async () => {},
            MutationObserver: class {
                  constructor(callback) {this.callback = callback;}
                  observe(element, options) {
                        assert.equal(options.childList, true);
                        assert.equal(options.subtree, undefined);
                        if(!observers.has(element)) observers.set(element, []);
                        observers.get(element).push(this.callback);
                  }
            },
            COLOUR: {DarkGrey: "#333", LightBlue: "#00a1ff", DarkBlue: "#000088"},
            STYLE: {Div3: ""},
            $: () => ({hide() {}, show() {}, click() {}}),
            createButton: (label, style, callback, parent) => {
                  const element = new Element("button");
                  element.innerText = label;
                  element.style = style;
                  element.onclick = callback;
                  if(parent) parent.appendChild(element);
                  return element;
            },
            insertBefore: (element) => body.appendChild(element),
            createDropdownOption: () => ({}),
            createDropdown_Infield: (...args) => {
                  const element = new Element("div");
                  args[5].appendChild(element);
                  return [element, {value: "Card View"}];
            }
      });
      vm.runInContext(source("UI/UIContainerType3.js"), context);
      vm.runInContext(source("DesignBoard/JobBoard.js"), context);
      const board = vm.runInContext(`JobBoard.boardTheme = ${JSON.stringify(theme)}; JobBoard.logJobUpdates = false; new JobBoard(document.querySelector("#MainContent"))`, context);
      board.CreateBoard("Hold", "#a5a5a5", "9", "8", "WIP : In Production");
      board.CreateBoard("Prep", "#4472c4", "5", "8", "WIP : In Production");
      const first = board.columnContainers[0].containerObject;
      const second = board.columnContainers[1].containerObject;
      return {board, first, second, body, windowEvents, storage, createCard() {
            const card = new Element("div");
            card.classList.add("UIContainer_Design");
            card.containerObject = {
                  Id: 1, OrderId: 2, jobOrder: 1, jobColour: "#a5a5a5",
                  jobObject: {OrderProductStatusId: "8"},
                  setOrder(value) {this.jobOrder = value;},
                  setColour(value) {this.jobColour = value;},
                  setStatusId(value) {this.jobObject.OrderProductStatusId = value;},
                  setWIP() {}
            };
            return card;
      }};
}

test("light theme hides only stage controls, without changing queue metadata or sorting", () => {
      const {board, first} = setupBoard("light");
      assert.ok(board.optionsHeader.classList.contains("boardLightOptions"));
      assert.ok(first.container.parentNode.classList.contains("boardLightTheme"));
      assert.ok(first.container.classList.contains("boardLightStage"));
      assert.equal(first.container.style["--board-stage-colour"], "#a5a5a5");
      assert.equal(first.container.style["--board-stage-ink"], "#000");
      assert.equal(first.contentContainer.backgroundColour, "#a5a5a5");
      assert.equal(first.contentContainer.CBQueueID, "9");
      assert.equal(first.contentContainer.CBStateId, "8");
      assert.equal(first.contentContainer.WIPStatus, "WIP : In Production");
      assert.equal(first.contentContainer.sortableOptions.group, "shared");
      assert.equal(first.contentContainer.sortableOptions.fallbackClass, "boardLightDragGhost");
      assert.equal(first.contentContainer.sortableOptions.filter, ".jobBoardProof");
      assert.equal(first.contentContainer.sortableOptions.preventOnFilter, false);
      assert.equal(first.headingContainer.querySelectorAll(":scope > button").length, 2);
      for(const button of first.headingContainer.querySelectorAll(":scope > button")) {
            assert.equal(button.hidden, true);
            assert.equal(button.style.display, "none");
      }
});

test("modern theme toggle changes presentation in place and remembers the preference across boards", () => {
      const {board, first, second, body, windowEvents, storage, createCard} = setupBoard("light");
      const [filters, toggle] = board.optionsHeader.children;
      assert.equal(toggle.tagName, "BUTTON");
      assert.equal(toggle.attributes["aria-pressed"], "false");
      assert.match(toggle.textContent, /Dark/);
      assert.ok(body.classList.contains("boardModernPage"));
      assert.ok(!body.classList.contains("boardDarkMode"));
      assert.equal(filters.children.length, 1);
      const card = createCard();
      first.contentContainer.appendChild(card);
      const sortable = first.contentContainer.sortableOptions;
      // Toggle while a card and filter control are already live.
      board.AddToHeader(createCard());
      let originalFilters = [...filters.children];
      toggle.events.click();
      assert.equal(toggle.attributes["aria-pressed"], "true");
      assert.match(toggle.textContent, /Light/);
      assert.ok(body.classList.contains("boardDarkMode"));
      assert.equal(storage.get("tamperScript.boardAppearance"), "dark");
      assert.deepEqual(filters.children, originalFilters);
      assert.equal(first.contentContainer.children[0], card);
      assert.equal(first.contentContainer.sortableOptions, sortable);
      assert.equal(second.contentContainer.backgroundColour, "#4472c4");
      const reopened = setupBoard("light", {storage});
      assert.ok(reopened.body.classList.contains("boardDarkMode"));
      assert.equal(reopened.board.optionsHeader.children[1].attributes["aria-pressed"], "true");
      toggle.events.click();
      assert.ok(!body.classList.contains("boardDarkMode"));
      assert.equal(storage.get("tamperScript.boardAppearance"), "light");
      reopened.windowEvents.storage({key: "tamperScript.boardAppearance", newValue: "light"});
      assert.ok(!reopened.body.classList.contains("boardDarkMode"));
      assert.equal(reopened.board.optionsHeader.children[1].attributes["aria-pressed"], "false");
});

test("original queue colours remain exact with accessible heading text in both modes", () => {
      let ctx = vm.createContext({});
      vm.runInContext(source("DesignBoard/JobBoard.js"), ctx);
      let textColour = vm.runInContext("JobBoard.stageTextColour", ctx);
      let queueColours = new Set();
      for(let file of ["DesignBoard/DesignBoard2.js", "ProductionBoard/ProductionBoard.js"]) {
            for(let match of source(file).matchAll(/colour: "(#[a-f0-9]{6})", WIPStatus:/g)) queueColours.add(match[1]);
      }
      assert.deepEqual([...queueColours].sort(), [
            "#4472c4", "#47ad8b", "#84f5cf", "#a5a5a5", "#a9d08e", "#be32ed",
            "#d984f5", "#d9e1f2", "#ed7d31", "#ff0000", "#ff9999", "#ffc000"
      ].sort());
      const luminance = colour => {
            let channels = colour.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
            return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
      };
      const {board} = setupBoard("light");
      for(let colour of queueColours) {
            let ink = textColour(colour);
            assert.ok(["#000", "#fff"].includes(ink));
            let contrast = ink === "#fff" ? 1.05 / (luminance(colour) + .05) : (luminance(colour) + .05) / .05;
            assert.ok(contrast >= 4.5, colour + " " + ink);
            board.CreateBoard("State", colour, "test", "8", "WIP : In Production");
            let stage = board.columnContainers.at(-1).containerObject;
            assert.equal(stage.container.style["--board-stage-colour"], colour);
            assert.equal(stage.container.style["--board-stage-ink"], ink);
            assert.equal(stage.contentContainer.backgroundColour, colour);
      }
});

test("stage counts follow the same real cards when added or moved", () => {
      const {first, second, createCard} = setupBoard("light");
      const count = (stage) => stage.headingContainer.children.find((element) =>
            element.classList.contains("boardLightStageCount")).textContent;
      assert.equal(count(first), 0);
      const card = createCard();
      first.contentContainer.appendChild(card);
      assert.equal(count(first), 1);
      second.contentContainer.appendChild(card);
      assert.equal(count(first), 0);
      assert.equal(count(second), 1);
      second.contentContainer.removeChild(card);
      assert.equal(count(second), 0);
});

test("legacy theme leaves original state controls and board intact", () => {
      const {board, first} = setupBoard("legacy");
      assert.ok(!board.optionsHeader.classList.contains("boardLightOptions"));
      assert.equal(board.optionsHeader.children.length, 1);
      assert.ok(!first.container.parentNode.classList.contains("boardLightTheme"));
      assert.ok(!first.container.classList.contains("boardLightStage"));
      assert.equal(first.contentContainer.sortableOptions.fallbackClass, "sortable-fallback");
      assert.equal(first.contentContainer.sortableOptions.filter, undefined);
      assert.equal(first.contentContainer.backgroundColour, "#a5a5a5");
      assert.equal(first.headingContainer.children.length, 3);
      for(const button of first.headingContainer.querySelectorAll(":scope > button")) {
            assert.notEqual(button.hidden, true);
            assert.notEqual(button.style.display, "none");
      }
      first.Minimize();
      assert.equal(first.contentContainer.style.display, "none");
      first.Maximize();
      assert.equal(first.contentContainer.style.display, "block");
});

test("CSS untruncates card text and is scoped to the modern board", () => {
      const css = source("Styles/Styles_DesignBoard.css").split("/* Modern colour lanes")[1].replace(/^[\s\S]*?\*\//, "").replace(/\/\*[\s\S]*?\*\//g, "");
      assert.ok(css.includes("white-space: normal !important"));
      assert.ok(css.includes("text-overflow: clip !important"));
      for(const selector of css.matchAll(/(?:^|\})\s*([^{}]+)\{/g)) {
            for(const rule of selector[1].split(",")) assert.match(rule.trim(), /^\.boardLight/);
      }
});


test("solid stage colour and white job cards are independent of board appearance", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      const lane = css.match(/\.boardLightTheme > \.boardLightStage\s*\{([^}]*)\}/)[1];
      const heading = css.match(/\.boardLightStageHeading\s*\{([^}]*)\}/)[1];
      const card = css.match(/\.boardLightStageContent > \.UIContainer_Design,\s*\.boardLightDragGhost\.UIContainer_Design\s*\{([^}]*)\}/)[1];
      assert.match(lane, /background: var\(--board-stage-colour\) !important/);
      assert.doesNotMatch(lane, /color-mix|--board-lane-strength/);
      assert.match(heading, /background: transparent/);
      assert.match(css, /\.boardLightStageHeading > h3\s*\{[^}]*color: var\(--board-stage-ink\) !important/);
      assert.match(css, /\.boardLightStageCount\s*\{[^}]*color: var\(--board-stage-ink\)/);
      assert.match(card, /--board-card:\s*#ffffff;/);
      assert.match(card, /--board-ink:\s*#172536;/);
      assert.match(card, /--board-muted:\s*#455971;/);
      assert.match(card, /color-scheme:\s*light;/);
      assert.match(css, /\.boardModernPage\.boardDarkMode\s*\{[^}]*--board-plane:\s*#101722;/);
      assert.match(css, /\.boardModernPage\.boardDarkMode\s*\{[^}]*--board-card:\s*#182332;/);
});

test("modern cards use wider lanes, Atlas-style perimeter and actual full-height colour rail", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      assert.match(css, /\.boardLightTheme > \.boardLightStage\s*\{[^}]*min-width:\s*320px\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design\s*\{[^}]*border-radius:\s*13px\s*!important[^}]*box-shadow: var\(--board-card-shadow\)/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design:not\(\.urgentPulse\)\s*\{[^}]*border-color:\s*var\(--board-job-border\)\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardCardHeading > #jobColour\s*\{[^}]*position:\s*absolute\s*!important[^}]*top:\s*0;[^}]*bottom:\s*0;[^}]*left:\s*0;[^}]*height:\s*auto\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design\s*\{[^}]*overflow:\s*hidden/);
      assert.match(css, /\.jobBoardCardProduct > h3\s*\{[^}]*background:\s*transparent\s*!important/);
      assert.match(css, /--board-job-border: #90969c #60666d #353a40 #777e85;/);
      assert.match(css, /--board-card-shadow: inset 0 1px 0 #fff,[^;]*0 4px 8px #0003;/);
      assert.match(css, /--board-card-hover-shadow: inset 0 1px 0 #fff/);
      const cardCode = source("UI/UIContainer_Design2.js");
      assert.ok(cardCode.includes("get jobColour() {return RGBToHex(this.#f_jobColour.style.backgroundColor);}"));
      assert.ok(cardCode.includes("setColour(value) {this.#f_jobColour.style.backgroundColor = value;}"));
      assert.ok(cardCode.includes('classList.add("jobBoardInstallAddressBadge")'));
});

test("proof SVG sits at the end of the bottom action row and the floating card shares live styles", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      const cardCode = source("UI/UIContainer_Design2.js");
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardCardHeading > \.jobBoardProof\s*\{[^}]*position:\s*static\s*!important[^}]*order:\s*1;[^}]*margin-left:\s*auto\s*!important[^}]*background-image:\s*none\s*!important/);
      assert.doesNotMatch(css, /\.jobBoardCardHeading:has\(> \.jobBoardProof\)\s*\{[^}]*padding-right:/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardProof > \.jobBoardProofSvg\s*\{[^}]*display:\s*block\s*!important/);
      assert.match(cardCode, /document\.createElementNS\(ns, "svg"\)/);
      assert.match(cardCode, /svg\.style\.display = "none"/);
      assert.match(cardCode, /icon_view_proof\.png/);
      for(const [, declarations] of css.matchAll(/\.boardLightDragGhost\.UIContainer_Design\s*\{([^}]*)\}/g)) {
            assert.doesNotMatch(declarations, /(?:^|[;\n])\s*(?:position|width|transform):/);
      }
});

test("compact cards show customer, job, then actions with the item fraction but no queue position", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      // Same order in each live lane and the floating Sortable clone.
      for(const [name, order] of [["Customer", -3], ["Product", -2], ["Heading", -1]]) {
            const live = ".boardLightStageContent > .UIContainer_Design > .jobBoardCard" + name;
            const ghost = ".boardLightDragGhost.UIContainer_Design > .jobBoardCard" + name;
            assert.ok(css.includes(live + ",\n" + ghost + " {"));
            const rules = css.split(ghost + " {").slice(1).map(rule => rule.split("}")[0]);
            assert.ok(rules.some(rule => rule.includes("order: " + order + ";")));
      }
      const hidden = css.split(".boardLightStageContent .jobBoardCardHeading > #queuePriority,")[1].split("}")[0];
      assert.ok(hidden.includes(".boardLightDragGhost.UIContainer_Design .jobBoardCardHeading > #queuePriority"));
      assert.ok(hidden.includes("display: none !important;"));
      assert.doesNotMatch(hidden, /jobBoardItemIndex/);
      for(const selector of [
            ".boardLightStageContent .jobBoardCardHeading > .jobBoardItemIndex",
            ".boardLightDragGhost.UIContainer_Design .jobBoardCardHeading > .jobBoardItemIndex"
      ]) {
            const matchingRules = css.split("}").filter(rule => rule.includes(selector));
            assert.ok(matchingRules.some(rule => rule.includes("height: 23px !important;")));
            assert.ok(matchingRules.some(rule => rule.includes("background: var(--board-field) !important;")));
            assert.ok(matchingRules.every(rule => !/display:\s*none/.test(rule)));
      }
      assert.match(css, /\.boardLightExpandedModal \.boardLightExpandedHero #queuePriority\s*\{[^}]*background:/);
      assert.match(css, /\.boardLightExpandedModal \.boardLightExpandedHero \.jobBoardItemIndex\s*\{[^}]*background:/);
      // The elements and underlying queue/item data are not deleted, so
      // the expanded view and existing reorder logic still have access.
      const cardCode = source("UI/UIContainer_Design2.js");
      assert.ok(cardCode.includes('this.#f_jobOrder.id = "queuePriority"'));
      assert.ok(cardCode.includes('this.#f_itemNoBtn.classList.add("jobBoardItemIndex")'));
      assert.ok(cardCode.includes('this.#jobObject.LineItemOrder + "/" + this.#jobObject.TotalProductsInOrder'));
});
 
test("a dropped card previews its new colour immediately, while still saving its queue", async () => {
      let release;
      const pending = new Promise((resolve) => {release = resolve;});
      const calls = [];
      const {board, first, second, createCard} = setupBoard("light", {
            savePriority: (...args) => {calls.push(args); return pending;}
      });
      const card = createCard();
      first.contentContainer.appendChild(card);
      let completion;
      board.OnMoveEnd = (event) => {completion = board.UpdateJobsAfterMove(event);};
      second.contentContainer.appendChild(card);
      second.contentContainer.sortableOptions.onEnd({item: card, from: first.contentContainer, to: second.contentContainer});
      assert.ok(card.classList.contains("boardJobColourPreview"));
      assert.equal(card.style["--board-job-preview-colour"], "#4472c4");
      assert.equal(card.containerObject.jobColour, "#a5a5a5");
      release({});
      await completion;
      assert.deepEqual(calls, [[1, 2, 1, "#4472c4", "5"]]);
      assert.equal(card.containerObject.jobColour, "#4472c4");
      assert.ok(!card.classList.contains("boardJobColourPreview"));
      assert.equal(card.style["--board-job-preview-colour"], undefined);
});

test("a failed save removes the preview and shows the last confirmed job colour", async () => {
      const {board, first, second, createCard} = setupBoard("light", {
            savePriority: async () => {throw new Error("simulated failed save");}
      });
      const card = createCard();
      first.contentContainer.appendChild(card);
      let completion;
      board.OnMoveEnd = (event) => {completion = board.UpdateJobsAfterMove(event);};
      second.contentContainer.appendChild(card);
      second.contentContainer.sortableOptions.onEnd({item: card, from: first.contentContainer, to: second.contentContainer});
      assert.equal(card.style["--board-job-preview-colour"], "#4472c4");
      await completion;
      assert.equal(card.containerObject.jobColour, "#a5a5a5");
      assert.ok(!card.classList.contains("boardJobColourPreview"));
});

test("a second drop retains its new colour during an earlier in-flight save", async () => {
      let releaseFirst;
      let startedFirst;
      const firstStarted = new Promise((resolve) => {startedFirst = resolve;});
      const pendingFirst = new Promise((resolve) => {releaseFirst = resolve;});
      let calls = [];
      const {board, first, second, createCard} = setupBoard("light", {
            savePriority: (...args) => {
                  calls.push(args);
                  if(calls.length === 1) {startedFirst(); return pendingFirst;}
                  return {};
            }
      });
      const card = createCard();
      first.contentContainer.appendChild(card);
      let completion;
      board.OnMoveEnd = (event) => {completion = board.UpdateJobsAfterMove(event);};
      function move(from, to) {
            to.contentContainer.appendChild(card);
            to.contentContainer.sortableOptions.onEnd({item: card, from: from.contentContainer, to: to.contentContainer});
      }
      move(first, second);
      await firstStarted;
      move(second, first);
      assert.equal(card.style["--board-job-preview-colour"], "#a5a5a5");
      releaseFirst({});
      await completion;
      assert.deepEqual(calls.map((args) => args.slice(3)), [["#4472c4", "5"], ["#a5a5a5", "9"]]);
      assert.equal(card.containerObject.jobColour, "#a5a5a5");
      assert.ok(!card.classList.contains("boardJobColourPreview"));
});

function setupProofActions({modern = true} = {}) {
      let now = 0;
      let nextId = 0;
      let timers = new Map();
      let events = new Map();
      let classes = new Set();
      let attrs = new Map();
      let link = {
            isConnected: true,
            closest: () => modern ? {} : null,
            setAttribute: (name, value) => attrs.set(name, value),
            classList: {add: name => classes.add(name), remove: name => classes.delete(name)},
            addEventListener(name, callback, capture) {
                  let entries = events.get(name) || [];
                  entries.push({callback, capture});
                  events.set(name, entries);
            },
            setPointerCapture() {},
            click() {fire("click");}
      };
      const context = vm.createContext({
            console,
            setTimeout(callback, ms) {let id = ++nextId; timers.set(id, {when: now + ms, callback}); return id;},
            clearTimeout(id) {timers.delete(id);}
      });
      vm.runInContext(source("UI/UIContainer_Design2.js"), context);
      const actions = vm.runInContext("BoardProofActions", context);
      let menus = 0, clicks = 0;
      actions.openMenu = (actualLink, url) => {
            assert.equal(actualLink, link);
            assert.equal(url, "/proof.pdf");
            menus++;
      };
      link.addEventListener("click", () => clicks++);
      actions.bind(link, "/proof.pdf");
      function fire(name, overrides = {}) {
            let stopped = false;
            let event = {button: 0, pointerId: 1, clientX: 10, clientY: 20, isPrimary: true,
                  preventDefault() {}, stopImmediatePropagation() {stopped = true;}, ...overrides};
            for(let entry of [...(events.get(name) || [])].sort((a, b) => Number(Boolean(b.capture)) - Number(Boolean(a.capture)))) {
                  entry.callback(event);
                  if(stopped) break;
            }
      }
      function advance(ms) {
            now += ms;
            for(let [id, item] of [...timers]) if(item.when <= now) {timers.delete(id); item.callback();}
      }
      return {actions, classes, attrs, link, fire, advance, counts: () => ({menus, clicks})};
}

test("short proof clicks still open the existing viewer; one-second hold opens ring without viewer", () => {
      let {fire, advance, counts, classes} = setupProofActions();
      fire("pointerdown");
      assert.ok(classes.has("boardProofHolding"));
      advance(999);
      assert.deepEqual(counts(), {menus: 0, clicks: 0});
      fire("pointerup");
      fire("click");
      assert.deepEqual(counts(), {menus: 0, clicks: 1});
      fire("pointerdown");
      advance(1000);
      fire("pointerup");
      fire("click");
      assert.deepEqual(counts(), {menus: 1, clicks: 1});
      assert.ok(!classes.has("boardProofHolding"));
      fire("pointerdown");
      fire("pointerup");
      fire("click");
      assert.deepEqual(counts(), {menus: 1, clicks: 2});
});

test("movement, cancellation and legacy theme cannot accidentally open a proof ring", () => {
      let {fire, advance, counts} = setupProofActions();
      fire("pointerdown");
      fire("pointermove", {clientX: 30});
      advance(1000);
      fire("pointerdown");
      fire("pointercancel");
      advance(1000);
      fire("pointerdown");
      fire("pointerleave");
      advance(1000);
      assert.deepEqual(counts(), {menus: 0, clicks: 0});
      let legacy = setupProofActions({modern: false});
      legacy.fire("pointerdown");
      legacy.advance(1000);
      legacy.fire("pointerup");
      legacy.fire("click");
      assert.deepEqual(legacy.counts(), {menus: 0, clicks: 1});
});

test("the ring has an extensible Print action, keyboard access and A4 no-crop layouts", () => {
      let {actions, fire, counts} = setupProofActions();
      fire("keydown", {key: "F10", shiftKey: true});
      assert.deepEqual(counts(), {menus: 1, clicks: 0});
      let options = actions.options("/proof.pdf");
      assert.equal(options.length, 1);
      assert.equal(options[0].label, "Print");
      let called;
      actions.printProof = url => {called = url;};
      options[0].action();
      assert.equal(called, "/proof.pdf");

      for(let [w, h] of [[1000, 1200], [1200, 1000], [4000, 100], [100, 4000], [595.28, 841.89]]) {
            let layout = actions.pageLayout(w, h);
            assert.equal(layout.landscape, w > h);
            assert.ok(layout.widthMm <= (layout.landscape ? 280 : 193) + 0.001);
            assert.ok(layout.heightMm <= (layout.landscape ? 193 : 280) + 0.001);
            assert.ok(Math.abs(layout.widthMm / layout.heightMm - w / h) < 0.0001);
            assert.ok(layout.renderScale > 0);
      }
      assert.throws(() => actions.pageLayout(0, 100), /Invalid proof/);
      let proofCode = source("UI/UIContainer_Design2.js");
      assert.match(proofCode, /@page proofPortrait \{size: A4 portrait/);
      assert.match(proofCode, /@page proofLandscape \{size: A4 landscape/);
      assert.match(proofCode, /print-color-adjust: exact/);
      assert.match(proofCode, /isEvalSupported: false/);
      assert.match(proofCode, /printWindow\.print\(\)/);
      for(let launcher of ["TamperStartDesign.js", "TamperStartDesign_Work.js", "TamperStartProduction.js", "TamperStartProduction_Work.js"]) {
            assert.match(source(launcher), /Vendor[\\/]BoardPdf[\\/]pdf-worker\.js/);
            assert.match(source(launcher), /Vendor[\\/]BoardPdf[\\/]pdf\.js/);
            for(let weight of [400, 500, 600, 700]) assert.match(source(launcher), new RegExp("BoardPoppins" + weight + " https://fonts.gstatic.com/"));
      }
});
test("light card heading actions animate on hover, ring is fixed above scrolling lanes", () => {
      let css = source("Styles/Styles_DesignBoard.css");
      assert.match(css, /\.boardLightStageContent \.jobBoardCardHeading > a:hover,[^{}]*\{[^}]*transform:\s*translateY\(-1px\) scale\(1\.05\)/);
      assert.match(css, /\.boardLightProofOverlay\s*\{[^}]*position:\s*fixed/);
      assert.match(css, /\.boardLightProofRing\s*\{[^}]*animation:\s*boardLightProofRingIn/);
      assert.match(css, /\.boardLightProofOverlay\s*\{[^}]*background:\s*transparent/);
      assert.match(css, /\.boardLightProofRing\s*\{[^}]*background:\s*transparent[^}]*box-shadow:\s*none/);
      assert.match(css, /\.boardLightProofRing button\s*\{[^}]*background:\s*transparent/);
      assert.match(css, /boardLightProofHold 1s/);
      assert.match(css, /font-family: "Board Poppins", Poppins, Arial, sans-serif !important/);
});

test("printing renders every PDF page in an offscreen frame, calls print once, and never prints on a load error", async () => {
      class Element {
            constructor(tag) {this.tag = tag; this.children = []; this.style = {};}
            appendChild(child) {this.children.push(child); child.parentNode = this; return child;}
            append(...children) {children.forEach(child => this.appendChild(child));}
            setAttribute() {}
            getContext() {return {};}
            remove() {if(this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this);}
      }
      function makeFrame() {
            let frame = new Element("iframe");
            let doc = {head: new Element("head"), body: new Element("body"), createElement: tag => new Element(tag)};
            let prints = 0;
            frame.contentDocument = doc;
            frame.contentWindow = {print() {prints++;}, addEventListener() {}};
            return {frame, doc, prints: () => prints};
      }
      let active = makeFrame();
      let requests = [];
      let successful = true;
      let body = new Element("body");
      const renderer = {
            getDocument({data, isEvalSupported, useWasm}) {
                  assert.equal(isEvalSupported, false);
                  assert.equal(useWasm, false);
                  assert.equal(data[0], 37);
                  let sizes = [[595, 842], [842, 595]];
                  return {promise: Promise.resolve({numPages: sizes.length, async getPage(i) {
                        let [w,h] = sizes[i-1];
                        return {getViewport({scale}) {return {width:w*scale,height:h*scale};},
                              render({intent}) {assert.equal(intent, "print"); return {promise:Promise.resolve()};},
                              cleanup() {}};
                  }}), destroy: async () => {}};
            }
      };
      let notices = [];
      const context = vm.createContext({
            document: {body, createElement(tag) {if(tag === "iframe") return active.frame; let e = new Element(tag); if(tag === "div") notices.push(e); return e;}},
            window: {location: {href: "https://example.test/DesignModule/Queue.aspx"}, requestAnimationFrame: callback => callback()},
            console: {error() {}}, TextDecoder, URL, BoardProofPdf: renderer, BoardProofPdfWorker: {},
            setTimeout() {return 1;}, clearTimeout() {},
            fetch: async (url, options) => {
                  requests.push({url, credentials: options.credentials});
                  return {ok: successful, status: successful ? 200 : 404, headers: {get: () => "application/pdf"},
                        arrayBuffer: async () => new TextEncoder().encode("%PDF-").buffer};
            }
      });
      vm.runInContext(source("UI/UIContainer_Design2.js"), context);
      let actions = vm.runInContext("BoardProofActions", context);
      await actions.printProof("../ShowImage.aspx?LoadLocalProof=example.pdf");
      assert.deepEqual(requests, [{url: "https://example.test/ShowImage.aspx?LoadLocalProof=example.pdf", credentials: "same-origin"}]);
      let [pages] = active.doc.body.children;
      assert.equal(pages.children.length, 2);
      assert.equal(pages.children[0].className, "sheet");
      assert.equal(pages.children[1].className, "sheet landscape");
      assert.ok(pages.children.every(sheet => sheet.children[0].width > 0));
      assert.equal(active.prints(), 1);
      assert.ok(notices.some(n => n.textContent === "Proof sent to Chrome printing."));
      active = makeFrame();
      successful = false;
      await actions.printProof("../ShowImage.aspx?LoadLocalProof=example.pdf");
      assert.equal(active.prints(), 0);
      assert.ok(!body.children.includes(active.frame));
      assert.ok(notices.some(n => n.textContent.includes("Proof could not be loaded (404)")));
      let before = requests.length;
      await actions.printProof("https://other.example/proof.pdf");
      assert.equal(requests.length, before, "do not fetch proofs from arbitrary origins");
});


test("sales access is explicit and fails closed for designers and unknown users", () => {
      const ctx = vm.createContext({});
      vm.runInContext(source("UI/UIContainer_Design2.js"), ctx);
      const permitted = vm.runInContext("UIContainer_Design2.canViewSalesDetails", ctx);
      for(let username of ["ben", "tristan", "pearl", " BEN ", "Pearl"]) assert.ok(permitted(username));
      for(let username of ["darren", "michelly", "designer", "sales", "unknown", "", null, undefined, 1, "benny"]) assert.equal(permitted(username), false);

      let cardCode = source("UI/UIContainer_Design2.js");
      assert.match(cardCode, /if\(this\.userCanSeeCosting\) \{\s*this\.#f_itemPrice = createInput_Infield\("Item Price", ""/);
      assert.match(cardCode, /async #refreshItemPrice\(\) \{\s*if\(!this\.userCanSeeCosting/);
      assert.match(cardCode, /let amountDue = this\.userCanSeeCosting \?/);
      assert.match(cardCode, /if\(this\.userCanSeeCosting\)\s*createLink\([^\n]*"open in SALES"/);
      assert.match(cardCode, /if\(this\.userCanSeeCosting\) \{\s*let paymentDueBtn/);
      assert.doesNotMatch(cardCode, /Copy For Illustrator|#f_illustratorDiv|ILLUSTRATOR/);
      for(let path of ["DesignBoard/DesignBoard2.js", "ProductionBoard/ProductionBoard.js"]) {
            let code = source(path);
            assert.ok(code.includes("UIContainer_Design2.canViewSalesDetails(this.currentUser)"));
            assert.doesNotMatch(code, /#usersWithSalesPermissions/);
      }
});

test("modern expanded layout reuses all live sections and restores their exact order on close", () => {
      class Element {
            constructor(tag) {
                  this.tagName = tag;
                  this.children = [];
                  this.parentNode = null;
                  this.style = {maxHeight: "", setProperty(key, value) {this[key] = value;}};
                  this.attributes = {};
                  this.events = {};
                  this.classNames = new Set();
                  this.classList = {
                        add: (...names) => names.forEach(name => this.classNames.add(name)),
                        remove: (...names) => names.forEach(name => this.classNames.delete(name)),
                        contains: name => this.classNames.has(name)
                  };
            }
            set className(value) {this.classNames = new Set(value.split(" "));}
            appendChild(child) {this.insertBefore(child, null); return child;}
            append(...nodes) {for(let node of nodes) this.appendChild(node);}
            insertBefore(child, before) {
                  if(child.parentNode) child.remove();
                  if(before) this.children.splice(this.children.indexOf(before), 0, child);
                  else this.children.push(child);
                  child.parentNode = this;
            }
            remove() {
                  if(!this.parentNode) return;
                  this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
                  this.parentNode = null;
            }
            setAttribute(name, value) {this.attributes[name] = value;}
            addEventListener(name, listener) {this.events[name] = listener;}
            focus() {}
            querySelector(selector) {return this.children.find(child => child.classList.contains(selector.slice(1)));}
      }

      // Replicate the measured native CoreBridge header (45px) and navigation
      // ribbon (37px). Their geometry, not the screen height, determines clearance.
      let headerRect = {top: 0, bottom: 45, height: 45};
      let ribbonRect = {top: 45, bottom: 82, height: 37};
      let boardHeaderRect = {top: 82, bottom: 157, height: 75};
      const windowEvents = new Map();
      let observerCallback, observed = [], disconnects = 0;
      const nativeHeader = {getBoundingClientRect: () => headerRect};
      const nativeRibbon = {getBoundingClientRect: () => ribbonRect};
      const boardHeader = {getBoundingClientRect: () => boardHeaderRect};
      const ctx = vm.createContext({
            document: {
                  createElement: tag => new Element(tag),
                  querySelector: selector => ({
                        "#Header": nativeHeader,
                        "#ctl00_RibbonsTabs": nativeRibbon,
                        ".boardLightOptions": boardHeader
                  })[selector]
            },
            window: {
                  addEventListener: (name, callback) => windowEvents.set(name, callback),
                  removeEventListener: (name, callback) => {
                        assert.equal(windowEvents.get(name), callback);
                        windowEvents.delete(name);
                  }
            },
            ResizeObserver: class {
                  constructor(callback) {observerCallback = callback;}
                  observe(element) {observed.push(element);}
                  disconnect() {disconnects++;}
            }
      });
      vm.runInContext(source("UI/UIContainer_Design2.js"), ctx);
      const Layout = vm.runInContext("BoardExpandedLayout", ctx);
      const card = new Element("card"), content = new Element("content");
      const heroNodes = ["missing-address", "heading", "customer", "product"].map(tag => new Element(tag));
      card.append(...heroNodes, content);
      const sectionOrder = ["designer", "visit", "description", "about", "customer", "notes", "address", "qr", "parts"];
      const sections = Object.fromEntries(sectionOrder.map(key => [key, new Element(key)]));
      content.append(...sectionOrder.map(key => sections[key]));
      const originalCard = [...card.children], originalContent = [...content.children];
      const container = new Element("modal"), header = new Element("header");
      header.classList.add("modalContainerHeader");
      container.append(header);
      const overlay = new Element("overlay");
      let closes = 0;
      const modal = {
            modalOpaqueBackground: overlay, container, setContainerSize() {},
            btn: {click() {closes++;}}
      };
      const make = () => new Layout({modal, card, content, sections, heroNodes,
            stageName: "Awaiting Approval", stageColour: "#ffc000", stageInk: "#000", originalContentMaxHeight: "calc(100% - 30px)"});

      let expanded = make();
      assert.equal(overlay.style["--board-native-header-bottom"], "82px");
      assert.deepEqual(observed, [nativeHeader, nativeRibbon]);
      ribbonRect = {top: 45, bottom: 104, height: 59};
      boardHeaderRect = {top: 104, bottom: 179, height: 75};
      observerCallback();
      assert.equal(overlay.style["--board-native-header-bottom"], "104px");
      // Browser zoom/resize and window scrolling both recalculate clearance.
      ribbonRect = {top: 45, bottom: 91.4, height: 46.4};
      boardHeaderRect = {top: 91.4, bottom: 166.4, height: 75};
      windowEvents.get("resize")();
      assert.equal(overlay.style["--board-native-header-bottom"], "92px");
      ribbonRect = {top: -5, bottom: 41, height: 46};
      boardHeaderRect = {top: 41, bottom: 116, height: 75};
      windowEvents.get("scroll")();
      assert.equal(overlay.style["--board-native-header-bottom"], "45px");
      assert.equal(expanded.hero.style["--detail-stage"], "#ffc000");
      assert.equal(expanded.hero.style["--detail-stage-ink"], "#000");
      assert.equal(expanded.hero.children.at(-1).textContent, "Awaiting Approval");
      assert.ok(card.classList.contains("boardLightExpandedCard"));
      assert.deepEqual(content.children, [sections.designer, sections.visit, expanded.grid]);
      assert.deepEqual(expanded.grid.children[0].children, [sections.description, sections.notes, sections.parts]);
      assert.deepEqual(expanded.grid.children[1].children, [sections.about, sections.customer, sections.address, sections.qr]);
      // Same node and its live state, including late async data, survive the layout.
      sections.notes.liveData = {newNote: "Loaded while expanded"};
      sections.designer.liveData = {selected: "Darren"};
      assert.match(source("UI/UIContainer_Design2.js"), /this\.#createDetailSection\("DESIGNER", "designer"\)[\s\S]*?designerSection\.appendChild\(designerRow\)[\s\S]*?designerRow\.appendChild\(this\.#f_assignDesignerAllBtn\)[\s\S]*?this\.#createDetailSection\("VISIT", "visit"\)/);
      header.children[0].events.click();
      overlay.events.keyup({key: "Escape"});
      overlay.events.mousedown({target: overlay});
      assert.equal(closes, 3);
      expanded.restore();
      assert.equal(windowEvents.size, 0);
      assert.equal(disconnects, 1);
      assert.deepEqual(card.children, originalCard);
      assert.deepEqual(content.children, originalContent);
      assert.equal(sections.notes.liveData.newNote, "Loaded while expanded");
      assert.equal(sections.designer.liveData.selected, "Darren");
      assert.equal(content.style.maxHeight, "calc(100% - 30px)");
      assert.ok(!card.classList.contains("boardLightExpandedCard"));
      assert.ok(!content.classList.contains("boardLightExpandedContent"));
      expanded = make();
      expanded.restore();
      assert.equal(windowEvents.size, 0);
      assert.equal(disconnects, 2);
      assert.deepEqual(card.children, originalCard);
      assert.deepEqual(content.children, originalContent);
});

test("expanded popup reserves native header clearance and keeps its own header/footer in view", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      const overlay = css.match(/\.boardLightExpandedOverlay\s*\{([^}]*)\}/)[1];
      const modal = css.match(/\.boardLightExpandedModal\s*\{([^}]*)\}/)[1];
      assert.match(overlay, /top: var\(--board-native-header-bottom\) !important/);
      assert.match(overlay, /height: calc\(100dvh - var\(--board-native-header-bottom\)\) !important/);
      assert.match(overlay, /padding: var\(--board-modal-gap\)/);
      assert.match(modal, /box-sizing: border-box/);
      assert.match(modal, /max-height: min\(1000px, calc\(100dvh - var\(--board-native-header-bottom\) - var\(--board-modal-gap\) - var\(--board-modal-gap\)\)\) !important/);
      for(let name of ["Header", "Footer"]) {
            assert.match(css, new RegExp("boardLightExpandedModal > \\.modalContainer" + name + "\\s*\\{[^}]*flex: 0 0 auto;"));
      }
      assert.match(css, /\.boardLightExpandedModal > \.modalContainerBody\s*\{[^}]*flex: 1 1 auto;[^}]*min-height: 0 !important;[^}]*overflow: auto !important;/);
      assert.match(css, /@media \(max-width: 560px\)\s*\{\s*\.boardLightExpandedOverlay \{--board-modal-gap: 6px;\}/);
      assert.doesNotMatch(css, /max-height: calc\(100dvh - 12px\)/);
});

test("expanded UI depth, responsive layout and SVG proof style stay scoped to the modern modal", () => {
      let css = source("Styles/Styles_DesignBoard.css");
      let modern = css.split("/* Modern expanded job view.")[1].split("/* Modern colour lanes")[0];
      assert.match(modern, /--detail-panel-shadow: inset 0 1px 0 #fff, 0 1px 2px/);
      assert.match(modern, /\.boardLightExpandedModal \{[^}]*0 22px 65px/);
      assert.match(modern, /\.boardLightExpandedModal \.boardLightExpandedGrid \{[^}]*grid-template-columns: minmax\(0, 1.25fr\) minmax\(0, 1fr\)/);
      assert.match(modern, /\.boardLightExpandedModal \.boardDetailField \{[^}]*box-shadow: inset/);
      assert.match(modern, /\.boardLightExpandedModal \.boardDetailSectionBody \{[^}]*display: block !important/);
      assert.match(modern, /\.boardLightExpandedModal \.jobBoardProofSvg \{[^}]*display: block !important/);
      assert.match(modern, /@media \(max-width: 900px\)[^]*?grid-template-columns: minmax\(0, 1fr\)/);
      assert.match(source("UI/UIContainer_Design2.js"), /link\.closest\("\.boardLightStageContent, \.boardLightExpandedModal"\)/);
});


test("board launchers load the PDF worker and renderer before the board card from the same source", () => {
      for(let p of ["TamperStartDesign.js", "TamperStartDesign_Work.js", "TamperStartProduction.js", "TamperStartProduction_Work.js"]) {
            let code = source(p);
            let lines = code.split("\n");
            let dependencies = lines.filter(line => line.startsWith("// @require")).map(line => line.replace(/^\/\/ @require\s+/, ""));
            let worker = dependencies.findIndex(url => /Vendor[/\\\\]BoardPdf[/\\\\]pdf-worker\.js$/.test(url));
            let renderer = dependencies.findIndex(url => /Vendor[/\\\\]BoardPdf[/\\\\]pdf\.js$/.test(url));
            let boardCard = dependencies.findIndex(url => /UI[/\\\\]UIContainer_Design2\.js$/.test(url));
            assert.ok(worker >= 0 && renderer > worker && boardCard > renderer, p);
            let root = dependencies[worker].replace(/Vendor[/\\\\]BoardPdf[/\\\\]pdf-worker\.js$/, "");
            assert.equal(dependencies[renderer].replace(/Vendor[/\\\\]BoardPdf[/\\\\]pdf\.js$/, ""), root);
            assert.equal(dependencies[boardCard].replace(/UI[/\\\\]UIContainer_Design2\.js$/, ""), root);
            for(let tag of ["@updateURL", "@downloadURL"]) {
                  let line = lines.find(line => line.includes(tag));
                  assert.ok(line?.endsWith(root + p), p + " " + tag);
            }
      }
});


test("item price uses the actual order product total, matched by ID, including genuine zero", async () => {
      const ctx = vm.createContext({});
      vm.runInContext(source("UI/UIContainer_Design2.js"), ctx);
      const pricing = vm.runInContext("BoardItemPricing", ctx);
      let requests = 0, fallbacks = 0;
      const job = {Id: 123, OrderId: 456, AccountId: 789, TotalPrice: 0};
      const fetchOrder = async (order, account) => {
            requests++;
            assert.equal(order, 456);
            assert.equal(account, 789);
            return {d: {OrderProducts: [
                  {Id: 124, ProductTotalDisplay: "$99.00"},
                  {OrderProductId: "123", ProductTotalDisplay: "$1,485.00", UnitPriceDisplay: "$742.50", TotalPrice: 0}
            ]}};
      };
      const readNative = async () => {fallbacks++; return "$50.00";};
      let result = await pricing.resolve({job, canViewSales: true, fetchOrder, readNative});
      assert.equal(result.amount, 1485);
      assert.equal(result.source, "order");
      assert.equal(requests, 1);
      assert.equal(fallbacks, 0);
      result = await pricing.resolve({job, canViewSales: true, fetchOrder: async () => ({OrderProductList: [{Id: 123, ProductTotalDisplay: "$0.00"}]}), readNative});
      assert.equal(result.amount, 0);
      assert.equal(result.source, "order");
      assert.equal(fallbacks, 0);
      result = await pricing.resolve({job, canViewSales: false, fetchOrder, readNative});
      assert.equal(result, null);
      assert.equal(requests, 1, "designers must not fetch pricing");
      assert.equal(fallbacks, 0);
});

test("price falls back to the matching visible native total, not a queue zero or wrong line", async () => {
      const ctx = vm.createContext({});
      vm.runInContext(source("UI/UIContainer_Design2.js"), ctx);
      const pricing = vm.runInContext("BoardItemPricing", ctx);
      const job = {Id: 123, OrderId: 456, AccountId: 789, TotalPrice: 0};
      let reads = 0;
      const result = await pricing.resolve({job, canViewSales: true,
            fetchOrder: async () => ({OrderProducts: [{Id: 124, ProductTotalDisplay: "$1,485.00"}, {Id: 123, TotalPrice: 0}]}),
            readNative: async selected => {reads++; assert.equal(selected.Id, 123); return "$275.50";}});
      assert.equal(result.amount, 275.50);
      assert.equal(result.source, "native");
      assert.equal(reads, 1);
      const unavailable = {canViewSales: true, fetchOrder: async () => {throw Error("Denied");}, readNative: async () => null};
      assert.equal(await pricing.resolve({job, ...unavailable}), null);
      const oldQueue = await pricing.resolve({job: {...job, TotalPrice: 125}, ...unavailable});
      assert.equal(oldQueue.amount, 125);
      assert.equal(oldQueue.source, "queue");
      assert.equal(pricing.parse(""), null);
      assert.equal(pricing.parse("unavailable"), null);
      assert.equal(pricing.parse("$2,400.75"), 2400.75);
      assert.equal(pricing.parse("($24.50)"), -24.50);
      assert.equal(pricing.parse("12abc"), null);
      assert.equal(pricing.parse("$0.00"), 0);
});

test("native price fallback reads only the visible line-total span and cleans up", async () => {
      const ctx = vm.createContext({});
      let code = source("UI/UIContainer_Design2.js");
      vm.runInContext(code, ctx);
      const pricing = vm.runInContext("BoardItemPricing", ctx);
      let removed = 0, observed = 0;
      let span = {textContent: "$1,485.00", getClientRects: () => [{}]};
      let frame = {style: {}, setAttribute() {}, remove() {removed++;},
            contentWindow: {location: {pathname: "/DesignModule/DesignOrderView.aspx", href: "https://example.test/DesignModule/DesignOrderView.aspx?OrderId=456"},
                  getComputedStyle: () => ({visibility: "visible"})},
            contentDocument: {body: {}, getElementById(id) {
                  assert.equal(id, "divProductPrice123");
                  return {querySelector(selector) {
                        assert.equal(selector, ":scope > span[data-bind*='ProductTotalDisplay']");
                        return span;
                  }};
            }},
            addEventListener(name, fn) {assert.equal(name, "load"); this.load = fn;}};
      Object.assign(ctx, {URL, window: {location: {origin: "https://example.test"}},
            document: {createElement: () => frame, body: {appendChild(node) {node.load();}}},
            MutationObserver: class {constructor(fn) {} observe() {observed++;} disconnect() {}},
            setTimeout: () => 1, clearTimeout() {}});
      assert.equal(await pricing.readNative({Id: 123, OrderId: 456}), 1485);
      assert.equal(observed, 1);
      assert.equal(removed, 1);
      // The native DOM's explicit visibility is the permission boundary for the fallback.
      assert.match(code, /!total\.getClientRects\(\)\.length \|\| win\.getComputedStyle\(total\)\.visibility !== "visible"/);
});

test("invoice has a visible hoverable button and only the printer ring option is solid", () => {
      let css = source("Styles/Styles_DesignBoard.css");
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardCardHeading > \.jobBoardInvoice\s*\{[^}]*background: var\(--board-accent-soft\) !important/);
      assert.match(css, /\.boardLightStageContent \.jobBoardCardHeading > \.jobBoardInvoice:hover,[^{}]*\{[^}]*background: #285da5 !important/);
      assert.match(css, /\.boardLightProofRing \.boardLightProofOption--print\s*\{[^}]*background: #285da5;[^}]*color: #fff;/);
      assert.match(css, /\.boardLightProofRing \.boardLightProofOption--print svg\s*\{[^}]*filter: none/);
      assert.match(css, /\.boardLightProofOverlay\s*\{[^}]*background: transparent/);
      assert.match(source("UI/UIContainer_Design2.js"), /button\.classList\.add\("boardLightProofOption--" \+ option\.icon\)/);
});


test("legacy Array.remove still works but does not appear in array iteration", () => {
      const context = vm.createContext({console, document: {}});
      vm.runInContext(source("Common/Common.js"), context);
      assert.equal(vm.runInContext(`(() => {
            let a = [1, 2, 1, 3];
            let returned = a.remove(1, 3);
            return returned === a && a.length === 1 && a[0] === 2 &&
                  !Object.getOwnPropertyDescriptor(Array.prototype, "remove").enumerable &&
                  Object.keys(Array.prototype).length === 0;
      })()`, context), true);
});

test("real PDF.js worker opens a colour proof after preserving legacy methods as non-enumerable", async () => {
      // Execute the actual vendored worker and renderer, not the print mock.
      // A browser-like isolated VM makes the same prototype guard reproducible.
      const context = vm.createContext({
            console: {log() {}, warn() {}, info() {}, error() {}},
            URL, URLSearchParams, AbortController, AbortSignal, EventTarget, Event,
            ReadableStream, WritableStream, TransformStream, Blob, fetch, Response, Request, Headers,
            TextDecoder, TextEncoder, DOMException, performance, structuredClone, setTimeout, clearTimeout, queueMicrotask,
            location: {href: "https://example.test/DesignModule/DesignMainQueue.aspx"},
            navigator: {platform: "Win32", userAgent: "Chrome/157"},
            DOMMatrix: class {}, ImageData: class {}, Path2D: class {}
      });
      context.window = context;
      context.self = context;
      // Recent Chrome has these methods; older Node builds running this test may not.
      vm.runInContext(`if(!Uint8Array.prototype.toHex) Object.defineProperty(Uint8Array.prototype, "toHex", {
            value: function() {return Array.from(this, b => b.toString(16).padStart(2, "0")).join("");}, configurable: true});
            if(!Map.prototype.getOrInsertComputed) Object.defineProperty(Map.prototype, "getOrInsertComputed", {
                  value: function(key, fn) {if(!this.has(key)) this.set(key, fn(key)); return this.get(key);}, configurable: true});`, context);
      for(let file of ["Vendor/BoardPdf/pdf-worker.js", "Vendor/BoardPdf/pdf.js", "UI/UIContainer_Design2.js"]) {
            vm.runInContext(source(file), context, {filename: file});
      }
      vm.runInContext(`Array.prototype.contains = function(value) {return this.includes(value);};
            Array.prototype.remove = function(value) {let i = this.indexOf(value); if(i >= 0) this.splice(i, 1); return this;};
            const originalContains = Array.prototype.contains;
            const originalRemove = Array.prototype.remove;`, context);

      const workerStart = 'BoardProofPdfWorker.WorkerMessageHandler.createDocumentHandler({docId:"test",apiVersion:BoardProofPdf.version},{addEventListener(){},postMessage(){}})';
      // Reproduce the exact production error before applying the fix.
      assert.throws(() => vm.runInContext(workerStart, context), /unexpected enumerable property "contains"/);
      vm.runInContext("BoardProofActions.preparePdfRuntime()", context);
      assert.equal(vm.runInContext(`Array.prototype.contains === originalContains && Array.prototype.remove === originalRemove &&
            [3].contains(3) && [1,2].remove(1).length === 1 &&
            Object.getOwnPropertyDescriptor(Array.prototype, "contains").writable &&
            Object.getOwnPropertyDescriptor(Array.prototype, "contains").configurable &&
            Object.keys(Array.prototype).length === 0`, context), true);
      assert.equal(vm.runInContext(workerStart, context), "test_worker");

      // A non-method is not disguised or removed: PDF.js's guard still works.
      vm.runInContext("Array.prototype.unexpectedData = 42; BoardProofActions.preparePdfRuntime()", context);
      assert.throws(() => vm.runInContext(workerStart, context), /unexpected enumerable property "unexpectedData"/);
      vm.runInContext("delete Array.prototype.unexpectedData", context);

      // Minimal real A4 PDF with a coloured rectangle and a correct xref table.
      let stream = "0 0 1 rg 20 20 100 100 re f\n";
      let objects = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>",
            "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream"
      ];
      let pdfSource = "%PDF-1.4\n", offsets = [];
      for(let [i, obj] of objects.entries()) {
            offsets.push(pdfSource.length);
            pdfSource += (i + 1) + " 0 obj\n" + obj + "\nendobj\n";
      }
      let xref = pdfSource.length;
      pdfSource += "xref\n0 5\n0000000000 65535 f \n" +
            offsets.map(offset => String(offset).padStart(10, "0") + " 00000 n \n").join("") +
            "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
      context.pdfData = Array.from(Buffer.from(pdfSource));
      let task = vm.runInContext('BoardProofPdf.getDocument({data:new Uint8Array(pdfData),isEvalSupported:false,useWasm:false,useSystemFonts:true,useWorkerFetch:false,ownerDocument:{}})', context);
      try {
            let pdf = await task.promise;
            assert.equal(pdf.numPages, 1);
            let page = await pdf.getPage(1);
            assert.equal(page.getViewport({scale: 1}).width, 595);
            let op = await page.getOperatorList({intent: "print"});
            assert.ok(op.fnArray.length >= 2, "actual worker generated print drawing instructions");
      } finally {await task.destroy();}
});


test("production WIP opens and returns live cards with either popup dependency path", () => {
      // Reproduce the WIP launcher's legacy or missing separate @require.
      // The actual popup implementation must work using only Modal.js.
      class Element {
            constructor() {
                  this.children = [];
                  let style = {cssText: ""};
                  Object.defineProperty(this, "style", {
                        get: () => style,
                        set: (value) => {style.cssText = value;}
                  });
            }
            appendChild(child) {
                  if(child.parentNode) child.parentNode.removeChild(child);
                  child.parentNode = this;
                  this.children.push(child);
                  return child;
            }
            removeChild(child) {
                  this.children.splice(this.children.indexOf(child), 1);
                  child.parentNode = null;
            }
            get nextElementSibling() {
                  return this.parentNode?.children[this.parentNode.children.indexOf(this) + 1];
            }
            replaceWith(replacement) {
                  assert.ok(this.parentNode, "a placeholder must only be returned once");
                  let parent = this.parentNode;
                  if(replacement.parentNode) replacement.parentNode.removeChild(replacement);
                  let index = parent.children.indexOf(this);
                  parent.children[index] = replacement;
                  replacement.parentNode = parent;
                  this.parentNode = null;
            }
            addEventListener() {}
            removeEventListener() {}
      }
      for(let includes of [[], ["Modal/ModalPopOut.js"], ["Modal/ModalProductPopOut.js"],
            ["Modal/ModalPopOut.js", "Modal/ModalProductPopOut.js"]]) {
            let body = new Element(), lane = body.appendChild(new Element());
            let card = lane.appendChild(new Element()), nextCard = lane.appendChild(new Element());
            card.style = "width:280px;";
            card.clientHeight = 100;
            let details = card.appendChild(new Element());
            let closes = 0;
            let context = vm.createContext({
                  console, document: {body, createElement: () => new Element()},
                  STYLE: {DropShadow: "", HeaderFont: ""}, COLOUR: {Blue: "#0055aa"},
                  $: () => ({hide() {}, show() {}}), createWindowDragZones() {},
                  createText: () => new Element(),
                  createButton: (label, style, callback) => Object.assign(new Element(), {onclick: callback}),
                  insertAfter: (node, reference) => {
                        let parent = reference.parentNode;
                        if(node.parentNode) node.parentNode.removeChild(node);
                        parent.children.splice(parent.children.indexOf(reference) + 1, 0, node);
                        node.parentNode = parent;
                  },
                  deleteElement: (node) => node.parentNode?.removeChild(node),
                  card, closed: () => closes++
            });
            vm.runInContext(source("Modal/Modal.js"), context);
            for(let file of includes) vm.runInContext(source(file), context);
            vm.runInContext(source("UI/UIContainer_Design2.js"), context);
            if(!includes.includes("Modal/ModalProductPopOut.js")) {
                  assert.equal(vm.runInContext("typeof ModalProductPopOut", context), "undefined");
            }
            assert.equal(vm.runInContext("typeof Modal.ProductPopOut", context), "function");
            for(let i = 0; i < 2; i++) {
                  const modal = vm.runInContext('new Modal.ProductPopOut("Expanded View", closed, card)', context);
                  assert.equal(modal.modalOpaqueBackground.style.display, "flex");
                  assert.equal(card.parentNode, modal.getBodyElement());
                  assert.equal(card.children[0], details);
                  assert.equal(lane.children[1], nextCard);
                  if(i === 0) modal.btn.onclick(); else modal.onMouseOut();
                  assert.equal(modal.modalOpaqueBackground.style.display, "none");
                  assert.equal(card.parentNode, lane);
                  assert.deepEqual(lane.children, [card, nextCard]);
                  assert.equal(card.style.cssText, "width:280px;");
            }
            assert.equal(closes, 2);
      }
      assert.match(source("UI/UIContainer_Design2.js"), /let ProductPopOut = Modal\.ProductPopOut \?\?/);
      assert.match(source("UI/UIContainer_Design2.js"), /new ProductPopOut\("Expanded View", cb, self\.#f_container\)/);
});

test("WIP optional integrations do not prevent additional job details from loading", () => {
      let card = source("UI/UIContainer_Design2.js");
      assert.match(card, /async borrowGoogleMap\(\) \{\s*if\(!this\.#installAddress \|\| typeof GoogleMap === "undefined"/);
      assert.match(card, /typeof QRCode !== "undefined"/);
      assert.match(card, /catch\(error\) \{\s*console\.warn\("Board install map or QR code unavailable:", error\);\s*\}[\s\S]*?await this\.loadNotes\(\)/);
      let production = source("ProductionBoard/ProductionBoard.js");
      assert.match(production, /OnJobPopOut\(\) \{\s*if\(typeof ToggleTimerPause === "function"\)/);
      assert.match(production, /OnJobPopOutLeave\(\) \{\s*if\(typeof ToggleTimerPause === "function"\)/);
});


test("approval footer follows the live card across lane moves, without repeatedly fetching history", async () => {
      for(let theme of ["light", "legacy"]) {
            let reads = 0;
            const {board, first, createCard} = setupBoard(theme, {historyReader: {
                  cacheDuration: 300000,
                  read(orderId) {assert.equal(orderId, 2); reads++; return Promise.resolve({status: "viewed"});},
                  describe() {return {text: "Proof portal opened 11 days ago", tone: "stale", title: "Last portal access"};}
            }});
            board.CreateBoard("Awaiting Approval", "#ed7d31", "16", "9", "WIP : Awaiting Proof Approval");
            let lane = board.columnContainers[2].containerObject.contentContainer;
            assert.equal(lane.classList.contains("boardAwaitingApprovalLane"), true);
            let card = createCard();
            first.contentContainer.appendChild(card);
            assert.equal(card.children.length, 0);
            lane.appendChild(card);
            assert.equal(card.classList.contains("boardHasProofActivity"), true);
            await new Promise(resolve => setImmediate(resolve));
            assert.equal(card.children.length, 1);
            assert.equal(card.children[0].className, "boardProofActivityBand");
            assert.equal(card.children[0].textContent, "Proof portal opened 11 days ago");
            assert.equal(card.children[0].dataset.tone, "stale");
            assert.equal(reads, 1);
            first.contentContainer.appendChild(card);
            assert.equal(card.classList.contains("boardHasProofActivity"), false);
            lane.appendChild(card);
            assert.equal(card.classList.contains("boardHasProofActivity"), true);
            assert.equal(card.children.length, 1, "no duplicate footer after returning a borrowed or moved card");
            assert.equal(reads, 1);
      }
});
