// Run with: node --test Testing/BoardCustomerFilter.test.js
// No CoreBridge requests or browser dependencies.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function setup(jobs) {
      class Element {
            constructor(tag) {
                  this.tag = tag;
                  this.children = [];
                  this.style = {};
                  this.attributes = {};
                  this.events = {};
                  this.value = "";
                  this.classList = {toggle() {}};
            }
            appendChild(child) {this.children.push(child);}
            replaceChildren() {this.children = [];}
            setAttribute(key, value) {this.attributes[key] = value;}
            addEventListener(type, fn) {(this.events[type] ??= []).push(fn);}
            dispatch(type, extra = {}) {
                  for(let fn of this.events[type] ?? []) fn({target: this, preventDefault() {}, ...extra});
            }
            contains(node) {return this === node || this.children.some(child => child.contains(node));}
            getBoundingClientRect() {return {left: 20, top: 20, bottom: 68, width: 278};}
            focus() {this.focused = true;}
      }
      let doc = new Element("document");
      doc.body = new Element("body");
      doc.createElement = (tag) => new Element(tag);
      let win = new Element("window");
      win.innerWidth = 1024;
      win.innerHeight = 768;
      let changes = 0;
      let ctx = vm.createContext({document: doc, window: win, jobs, onChange: () => changes++});
      vm.runInContext(source("DesignBoard/JobBoard.js"), ctx);
      let filter = vm.runInContext("new BoardCustomerFilter({getJobs: () => jobs, onChange, lightTheme: true})", ctx);
      let [label, input, toggle] = filter.element.children;
      let panel = doc.body.children[0];
      let [bar, search, list] = panel.children;
      let clear = bar.children[1];
      return {filter, input, toggle, panel, search, list, clear, doc, changes: () => changes,
            open() {toggle.dispatch("click");},
            rows() {return list.children.filter(row => row.tag === "label");},
            tick(name, checked = true) {
                  let row = this.rows().find(row => row.children[1].textContent === name);
                  assert.ok(row, "customer exists in dropdown: " + name);
                  let checkbox = row.children[0];
                  checkbox.checked = checked;
                  checkbox.dispatch("change");
            }};
}

test("list contains sorted unique board customers rather than one entry per job", () => {
      let {open, rows, panel, toggle} = setup([
            {CompanyName: "Zeta Signs"}, {CompanyName: "Acme"}, {CompanyName: " acme "},
            {CompanyName: "Beta"}, {CompanyName: null}, {CompanyName: ""}
      ]);
      open();
      assert.equal(panel.hidden, false);
      assert.equal(toggle.attributes["aria-expanded"], "true");
      assert.deepEqual(rows().map(row => row.children[1].textContent), ["Acme", "Beta", "Zeta Signs"]);
});

test("checkboxes select any of several customers while text search intersects", () => {
      let fixture = setup([{CompanyName: "Acme"}, {CompanyName: "Beta"}, {CompanyName: "Gamma"}]);
      let {filter, input, panel, toggle, clear} = fixture;
      fixture.open();
      assert.equal(filter.matches("Gamma"), true);
      assert.equal(filter.matches(null), true);
      fixture.tick("Acme");
      fixture.tick("Gamma");
      assert.equal(panel.hidden, false, "selecting a company must leave list open");
      assert.equal(toggle.textContent, "2 selected");
      assert.equal(filter.matches(" ACME "), true);
      assert.equal(filter.matches("Gamma"), true);
      assert.equal(filter.matches("Beta"), false);
      assert.equal(filter.matches(null), false);
      input.value = "ac";
      input.dispatch("input");
      assert.equal(filter.matches("Acme"), true);
      assert.equal(filter.matches("Gamma"), false);
      input.value = "";
      input.dispatch("input");
      clear.dispatch("click");
      assert.equal(toggle.textContent, "All");
      assert.equal(filter.matches("Beta"), true);
      assert.equal(fixture.changes(), 5);
});

test("searching the dropdown preserves ticks and refresh prunes customers who left the board", () => {
      let jobs = [{CompanyName: "Acme"}, {CompanyName: "Beta"}, {CompanyName: "Gamma"}];
      let fixture = setup(jobs);
      fixture.open();
      fixture.tick("Acme");
      fixture.search.value = "bet";
      fixture.search.dispatch("input");
      assert.deepEqual(fixture.rows().map(row => row.children[1].textContent), ["Beta"]);
      fixture.tick("Beta");
      fixture.search.value = "";
      fixture.search.dispatch("input");
      assert.deepEqual(fixture.rows().map(row => row.children[0].checked), [true, true, false]);
      jobs.splice(0, 1);
      jobs.push({CompanyName: "Delta"});
      fixture.filter.refresh();
      assert.deepEqual(fixture.rows().map(row => row.children[1].textContent), ["Beta", "Delta", "Gamma"]);
      assert.equal(fixture.toggle.textContent, "1 selected");
      assert.equal(fixture.filter.matches("Beta"), true);
      assert.equal(fixture.filter.matches("Gamma"), false);
      fixture.doc.dispatch("keydown", {key: "Escape"});
      assert.equal(fixture.panel.hidden, true);
      assert.equal(fixture.toggle.focused, true);
      fixture.open();
      fixture.doc.dispatch("pointerdown", {target: fixture.doc.body});
      assert.equal(fixture.panel.hidden, true);
});

test("both board types integrate the same customer filter with their existing filters", () => {
      for(let file of ["DesignBoard/DesignBoard2.js", "ProductionBoard/ProductionBoard.js"]) {
            let code = source(file);
            assert.match(code, /new BoardCustomerFilter\(\{[\s\S]*?getJobs: \(\) => this\.#jobObjects\.filter\(job => job\.containerObject\?\.container\?\.isConnected\)/);
            assert.match(code, /this\.AddToHeader\(this\.#f_companyFilter\.element\)/);
            assert.match(code, /!this\.#f_companyFilter\.matches\(this\.#jobObjects\[j\]\.CompanyName\)/);
            assert.match(code, /self\.#f_companyFilter\.refresh\(\)/);
            assert.match(code, /jobDesigner != filterValue/);
      }
      assert.match(source("DesignBoard/DesignBoard2.js"), /jobNo\.toLowerCase\(\)\.includes\(/);
});
