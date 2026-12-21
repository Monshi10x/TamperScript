// Run with: node --test Testing/JobBoardTheme.test.js
// Tests shared board construction without connecting to CoreBridge.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function setupBoard(theme, {savePriority = async () => ({})} = {}) {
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
                  observers.get(this)?.();
                  return child;
            }
            removeChild(child) {
                  this.children.splice(this.children.indexOf(child), 1);
                  child.parentNode = null;
                  observers.get(this)?.();
            }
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
      const context = vm.createContext({
            document, window: {addEventListener() {}}, Sortable, console, performance,
            Loader: class {Delete() {}},
            updateItemPriority: savePriority,
            updateItemStatus: async () => ({}),
            sleep: async () => {},
            MutationObserver: class {
                  constructor(callback) {this.callback = callback;}
                  observe(element, options) {
                        assert.equal(options.childList, true);
                        assert.equal(options.subtree, undefined);
                        observers.set(element, this.callback);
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
      return {board, first, second, createCard() {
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
      assert.equal(first.contentContainer.backgroundColour, "#a5a5a5");
      assert.equal(first.contentContainer.CBQueueID, "9");
      assert.equal(first.contentContainer.CBStateId, "8");
      assert.equal(first.contentContainer.WIPStatus, "WIP : In Production");
      assert.equal(first.contentContainer.sortableOptions.group, "shared");
      assert.equal(first.contentContainer.sortableOptions.fallbackClass, "boardLightDragGhost");
      assert.equal(first.headingContainer.querySelectorAll(":scope > button").length, 2);
      for(const button of first.headingContainer.querySelectorAll(":scope > button")) {
            assert.equal(button.hidden, true);
            assert.equal(button.style.display, "none");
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
      assert.ok(!first.container.parentNode.classList.contains("boardLightTheme"));
      assert.ok(!first.container.classList.contains("boardLightStage"));
      assert.equal(first.contentContainer.sortableOptions.fallbackClass, "sortable-fallback");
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


test("modern cards use wider lanes, Atlas-style perimeter and actual full-height colour rail", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      assert.match(css, /\.boardLightTheme > \.boardLightStage\s*\{[^}]*min-width:\s*320px\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design\s*\{[^}]*border-radius:\s*10px\s*!important[^}]*inset 0 0 0 1px/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design:not\(\.urgentPulse\)\s*\{[^}]*border-color:\s*#b8c3d0\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardCardHeading > #jobColour\s*\{[^}]*position:\s*absolute\s*!important[^}]*top:\s*calc\(0px - var\(--board-card-border-width\)\)[^}]*bottom:\s*calc\(0px - var\(--board-card-border-width\)\)[^}]*left:\s*calc\(0px - var\(--board-card-border-width\)\)[^}]*height:\s*auto\s*!important/);
      assert.match(css, /\.jobBoardCardProduct > h3\s*\{[^}]*background:\s*transparent\s*!important/);
      const cardCode = source("UI/UIContainer_Design2.js");
      assert.ok(cardCode.includes("get jobColour() {return RGBToHex(this.#f_jobColour.style.backgroundColor);}"));
      assert.ok(cardCode.includes("setColour(value) {this.#f_jobColour.style.backgroundColor = value;}"));
      assert.ok(cardCode.includes('classList.add("jobBoardInstallAddressBadge")'));
});

test("proof SVG is pinned to the right and the floating card shares live styles", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      const cardCode = source("UI/UIContainer_Design2.js");
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardCardHeading > \.jobBoardProof\s*\{[^}]*position:\s*absolute\s*!important[^}]*right:\s*8px[^}]*background-image:\s*none\s*!important/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design > \.jobBoardCardHeading:has\(> \.jobBoardProof\)\s*\{[^}]*padding-right:\s*40px/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design \.jobBoardProof > \.jobBoardProofSvg\s*\{[^}]*display:\s*block\s*!important/);
      assert.match(cardCode, /document\.createElementNS\(ns, "svg"\)/);
      assert.match(cardCode, /svg\.style\.display = "none"/);
      assert.match(cardCode, /icon_view_proof\.png/);
      for(const [, declarations] of css.matchAll(/\.boardLightDragGhost\.UIContainer_Design\s*\{([^}]*)\}/g)) {
            assert.doesNotMatch(declarations, /(?:^|[;\n])\s*(?:position|width|transform):/);
      }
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
