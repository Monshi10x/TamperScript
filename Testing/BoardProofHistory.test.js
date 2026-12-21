// Run with: node --test Testing/BoardProofHistory.test.js
const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

const cell = textContent => ({textContent});
const row = (...texts) => ({cells: texts.map(cell), querySelectorAll: () => []});
const page = (events, nextPages = []) => {
      let rows = [row("Event Description", "Date / Time", "User"), ...events.map(event => row(...event, "customer"))];
      if(nextPages.length) rows.push({cells: [cell("")], querySelectorAll: () => nextPages.map(n => cell(String(n)))});
      return {querySelector: selector => selector === "#gvOrderHistory" ? {rows} : null};
};
const noHistory = {querySelector: () => null};
const now = Date.UTC(2026, 11, 21, 11, 30);
const context = (extra = {}) => {
      class FixedDate extends Date {static now() {return now;}}
      let ctx = vm.createContext({console: {warn() {}}, Date: FixedDate, URLSearchParams, AbortSignal, ...extra});
      vm.runInContext(source("Async_Functions/Async_Functions_Design.js"), ctx);
      return vm.runInContext("BoardProofHistory", ctx);
};

test("Australian CoreBridge dates parse explicitly with Brisbane offset and calendar days", () => {
      let History = context();
      assert.equal(History.parseDate("10/12/2026 12:47 PM"), Date.UTC(2026, 11, 10, 2, 47));
      assert.equal(History.parseDate("21/12/2026 12:01 AM"), Date.UTC(2026, 11, 20, 14, 1));
      assert.equal(History.parseDate("31/11/2026 12:47 PM"), null);
      assert.equal(History.parseDate("10/12/2026 13:47 PM"), null);
      let result = History.describe({status: "viewed", timestamp: History.parseDate("10/12/2026 12:47 PM"), rawDate: "10/12/2026 12:47 PM"});
      assert.equal(result.text, "Proof portal opened 11 days ago");
      assert.equal(result.tone, "stale");
      assert.match(result.title, /not confirmation that this individual proof PDF was viewed/);
      assert.equal(History.describe({status: "viewed", timestamp: History.parseDate("21/12/2026 12:01 AM"), rawDate: "21/12/2026 12:01 AM"}).text, "Proof portal opened today");
      assert.equal(History.describe({status: "viewed", timestamp: History.parseDate("20/12/2026 12:01 AM"), rawDate: "20/12/2026 12:01 AM"}).text, "Proof portal opened 1 day ago");
});

test("portal access is distinct from proof email sent, WIP status, and other events", () => {
      let History = context();
      let result = History.parsePage(page([
            ["Awaiting Proof Approval Notification Email Sent", "20/12/2026 12:47 PM"],
            ["Customer Portal Direct Link Accessed", "10/12/2026 12:47 PM"],
            ["1 - WIP : Awaiting Proof Approval", "03/12/2026 10:07 AM"],
            ["Customer Portal Direct Link Accessed", "09/12/2026 09:00 AM"]
      ], [2,3]), 1);
      assert.equal(result.status, "viewed");
      assert.equal(result.rawDate, "10/12/2026 12:47 PM");
      assert.equal(History.parsePage(page([["Awaiting Proof Approval Notification Email Sent", "20/12/2026 12:47 PM"]], [2]), 1).hasNextPage, true);
      assert.equal(History.parsePage(page([], [1, 2, "…"]), 2).hasNextPage, true);
      assert.equal(History.parsePage(page([], [1, 2]), 2).hasNextPage, false);
      assert.equal(History.parsePage(noHistory, 1).status, "unavailable");
      assert.equal(History.parsePage(page([["Customer Portal Direct Link Accessed", "unknown"]]), 1).status, "unavailable");
      assert.match(History.describe({status: "not-found"}).text, /No recent/);
      assert.match(History.describe({status: "unavailable"}).text, /unavailable/);
});

test("the native history GET paginates and shares one in-flight request for the same order", async () => {
      let calls = [];
      let History = context({
            DOMParser: class {parseFromString(id) {
                  return id === "first" ? page([["Awaiting Proof Approval Notification Email Sent", "20/12/2026 12:47 PM"]], [2])
                        : page([["Customer Portal Direct Link Accessed", "10/12/2026 12:47 PM"]]);
            }},
            fetch: async (url, options) => {
                  calls.push([url, options]);
                  return {ok: true, text: async () => url.endsWith("PageIndex=") ? "first" : "next"};
            }
      });
      let a = History.read(123), b = History.read("123");
      assert.equal(a, b);
      let result = await a;
      assert.equal(result.status, "viewed");
      assert.deepEqual(calls.map(c => c[0]), [
            "/SalesModule/Orders/OrderView/OrderHistory.aspx?OrderId=123&PageIndex=",
            "/SalesModule/Orders/OrderView/OrderHistory.aspx?OrderId=123&PageIndex=2"
      ]);
      for(let [, options] of calls) {
            assert.equal(options.method, "GET");
            assert.equal(options.credentials, "same-origin");
            assert.equal(options.cache, "no-store");
      }
      assert.equal(await History.read(123), result);
      assert.equal(calls.length, 2);
});

test("a denied/unexpected sales response is unavailable rather than 'never viewed'", async () => {
      let History = context({DOMParser: class {parseFromString() {return noHistory;}},
            fetch: async () => ({ok: true, text: async () => "login page"})});
      assert.equal((await History.read(123)).status, "unavailable");
      assert.equal((await History.read("invalid")).status, "unavailable");
      let denied = context({fetch: async () => ({ok: false, status: 403})});
      assert.equal((await denied.read(123)).status, "unavailable");
});

test("approval lane and drag ghost use the footer while other stages and modal do not", () => {
      let board = source("DesignBoard/JobBoard.js");
      let css = source("Styles/Styles_DesignBoard.css");
      assert.match(board, /if\(WIPStatus === "WIP : Awaiting Proof Approval"\) this\.#watchApprovalActivity/);
      assert.match(board, /BoardProofHistory\.read\(card\.containerObject\.OrderId/);
      assert.match(css, /\.boardProofActivityBand \{display: none;\}/);
      assert.match(css, /\.boardAwaitingApprovalLane > \.UIContainer_Design > \.boardProofActivityBand/);
      assert.match(css, /\.boardLightDragGhost\.UIContainer_Design\.boardHasProofActivity > \.boardProofActivityBand/);
      assert.match(css, /grid-template-rows: 15px 23px/);
      assert.match(css, /\.boardCustomerFilter > input:focus \{[\s\S]*?box-shadow: inset/);
      assert.match(css, /\.boardLightTheme > \.boardLightStage\s*\{[^}]*background: var\(--board-stage-accent\) !important;/);
      assert.match(css, /\.boardLightStageHeading\s*\{[^}]*background: transparent;/);
});

test("light approval band abuts the rail without shifting its label or changing legacy spacing", () => {
      const css = source("Styles/Styles_DesignBoard.css");
      assert.match(css, /--board-card-content-inset: 13px;/);
      assert.match(css, /--board-card-rail-width: 7px;/);
      assert.match(css, /padding: 0 0 0 var\(--board-card-content-inset\) !important;/);
      assert.match(css, /width: var\(--board-card-rail-width\) !important;/);
      assert.match(css, /\.boardAwaitingApprovalLane\.boardLightStageContent > \.UIContainer_Design > \.boardProofActivityBand,\s*\.boardLightDragGhost\.UIContainer_Design > \.boardProofActivityBand \{[^}]*--board-band-extension: calc\(var\(--board-card-content-inset\) - var\(--board-card-rail-width\)\);[^}]*margin-left: calc\(0px - var\(--board-band-extension\)\);[^}]*width: calc\(100% \+ var\(--board-band-extension\)\);[^}]*padding-left: calc\(9px \+ var\(--board-band-extension\)\);/);
});
