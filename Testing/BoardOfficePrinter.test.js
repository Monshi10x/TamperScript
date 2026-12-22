const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const {webcrypto} = require("node:crypto");
const source = fs.readFileSync(path.join(__dirname, "..", "UI", "UIContainer_Design2.js"), "utf8");
const KEY = "a".repeat(64);
const PAIRING = "http://192.168.1.45:8765|" + KEY;
const API = {service: "signarama-proof-print", version: 1};
function setup(handler, {pairing = PAIRING} = {}) {
      let calls = [], notices = [], fetches = [];
      const ctx = vm.createContext({
            URL, TextDecoder, TextEncoder, Blob, crypto: webcrypto,
            GM_getValue: () => pairing,
            GM_xmlhttpRequest: options => {
                  calls.push(options);
                  handler(options);
            },
            fetch: async (url, options) => {
                  fetches.push({url, options});
                  return {ok: true, url, headers: {get: () => "application/pdf"},
                        arrayBuffer: async () => new TextEncoder().encode("%PDF-1.4 test content").buffer};
            },
            setTimeout: () => 1
      });
      vm.runInContext(source, ctx);
      const client = vm.runInContext("BoardOfficePrinter", ctx);
      const actions = vm.runInContext("BoardProofActions", ctx);
      const url = new URL("https://corebridge.example/ShowImage.aspx?LoadLocalProof=proof.pdf");
      return {client, actions, calls, notices, fetches, url,
            notify: (text, error) => notices.push({text,error})};
}
function respond(req, status, body) {
      req.onload({status, responseText: JSON.stringify(body), finalUrl: req.url});
}
test("only explicit private IPv4 pairing codes are accepted", () => {
      let {client} = setup(() => {});
      assert.equal(client.config().base, "http://192.168.1.45:8765");
      for(const host of ["https://example.com:8765", "http://8.8.8.8:8765", "http://192.168.01.2:8765",
            "http://127.0.0.2:8765", "http://192.168.1.1:8765/path", "http://user@192.168.1.1:8765",
            "http://172.32.0.1:8765", "http://192.168.1.1:65536", "http://192.168.1.1:80"])
            assert.equal(client.parsePairing(host + "|" + KEY), null, host);
      assert.ok(client.parsePairing("https://10.0.0.5:8765|" + KEY));
      assert.ok(client.parsePairing("http://127.0.0.1:8765|" + KEY));
      assert.equal(client.parsePairing("http://192.168.1.1:8765|short"), null);
});
test("healthy host receives original proof bytes and returns a receipt without browser rendering", async () => {
      const {client, actions, calls, fetches, notices, url, notify} = setup(req => {
            if(req.method === "GET") respond(req, 200, {...API, accepting:true});
            else respond(req, 202, {...API, accepted:true, id:req.headers["X-Print-Request-ID"], state:"queued"});
      });
      const result = await client.tryPrint(url, client.config(), notify);
      assert.equal(result.kind, "accepted");
      assert.equal(calls.length, 2);
      assert.equal(calls[0].method, "GET");
      const post = calls[1];
      assert.equal(post.method, "POST");
      assert.equal(post.url, "http://192.168.1.45:8765/v1/jobs");
      assert.equal(post.headers.Authorization, "Bearer " + KEY);
      assert.equal(post.anonymous, true);
      assert.equal(post.redirect, "error");
      assert.match(post.headers["X-Print-Request-ID"], /^[a-f0-9]{32}$/);
      assert.equal(await post.data.text(), "%PDF-1.4 test content");
      assert.equal(fetches.length, 1);
      assert.equal(fetches[0].options.credentials, "same-origin");
      assert.ok(notices.some(n => n.text.includes("queued")));
      assert.equal(actions.options("proof.pdf").length, 2);
      assert.equal(actions.options("proof.pdf")[1].label, "Browser Print");
});
test("unavailable host fails before upload and browser fallback is safe", async () => {
      const {client, calls, fetches, url, notify} = setup(req => req.onerror());
      const result = await client.tryPrint(url, client.config(), notify);
      assert.equal(result.kind, "fallback");
      assert.equal(calls.length, 1);
      assert.equal(fetches.length, 0);
});
test("explicit rejected upload reuses the downloaded proof for fallback", async () => {
      const {client, calls, fetches, url, notify} = setup(req => {
            if(req.method === "GET") respond(req, 200, {...API, accepting:true});
            else respond(req, 429, {...API, accepted:false, error:"Queue full"});
      });
      const result = await client.tryPrint(url, client.config(), notify);
      assert.equal(result.kind, "fallback");
      assert.equal(new TextDecoder().decode(result.downloaded.data), "%PDF-1.4 test content");
      assert.equal(calls.length, 2);
      assert.equal(fetches.length, 1);
});
test("lost upload response recovers the same receipt and never sends a second POST", async () => {
      let id;
      const {client, calls, url, notify} = setup(req => {
            if(req.url.endsWith("/health")) respond(req, 200, {...API, accepting:true});
            else if(req.method === "POST") {id = req.headers["X-Print-Request-ID"]; req.ontimeout();}
            else respond(req, 200, {...API, id, state:"spooled"});
      });
      const result = await client.tryPrint(url, client.config(), notify);
      assert.equal(result.kind, "accepted");
      assert.equal(result.id, id);
      assert.equal(calls.filter(r => r.method === "POST").length, 1);
      assert.ok(calls[2].url.endsWith(id));
});
test("ambiguous acceptance does not automatically print twice", async () => {
      const {client, calls, notices, url, notify} = setup(req => {
            if(req.url.endsWith("/health")) respond(req, 200, {...API, accepting:true});
            else req.onerror();
      });
      const result = await client.tryPrint(url, client.config(), notify);
      assert.equal(result.kind, "uncertain");
      assert.equal(calls.filter(r => r.method === "POST").length, 1);
      assert.ok(notices.some(n => n.text.includes("uncertain")));
});
test("unpaired users keep the existing single Print action", () => {
      const {actions, client} = setup(()=>{}, {pairing:""});
      assert.equal(client.config(), null);
      assert.equal(actions.options("proof.pdf").length, 1);
});
test("launchers grant scoped office print menu and network support", () => {
      for(const name of ["TamperStartDesign.js","TamperStartDesign_Work.js","TamperStartProduction.js",
            "TamperStartProduction_Work.js","LocalIncludesDesignBoard.txt","LocalIncludesProductionBoard.txt"]) {
            const code = fs.readFileSync(path.join(__dirname, "..", name), "utf8");
            assert.match(code, /@grant\s+GM_registerMenuCommand/);
            assert.match(code, /@grant\s+GM_xmlhttpRequest/);
            assert.doesNotMatch(code, /@connect\s+\*/);
      }
});

test("BoardProofActions routes the Print action through the paired service, without creating any print frame", async () => {
      let frames = 0, posts = 0, notifications = [];
      const ctx = vm.createContext({
            URL, TextDecoder, TextEncoder, Blob, crypto: webcrypto,
            GM_getValue: () => PAIRING,
            GM_xmlhttpRequest: req => {
                  if(req.method === "POST") {
                        posts++;
                        respond(req, 202, {...API, accepted:true, id:req.headers["X-Print-Request-ID"], state:"spooled"});
                  } else respond(req, 200, {...API, accepting:true});
            },
            window: {location:{href:"https://corebridge.example/ProductionModule/WipQueue.aspx"}},
            document: {
                  body: {appendChild(element) {notifications.push(element);}},
                  createElement(tag) {
                        if(tag==="iframe") frames++;
                        return {setAttribute() {}, remove() {}};
                  }
            },
            fetch: async url => ({ok:true,url,headers:{get:()=>"application/pdf"},
                  arrayBuffer: async () => new TextEncoder().encode("%PDF-1.4 original proof").buffer}),
            setTimeout: () => 1, clearTimeout() {}
      });
      vm.runInContext(source, ctx);
      const actions = vm.runInContext("BoardProofActions", ctx);
      await actions.printProof("../ShowImage.aspx?LoadLocalProof=proof.pdf");
      assert.equal(posts, 1);
      assert.equal(frames, 0);
      assert.ok(notifications.some(n => n.textContent.includes("submitted to Windows printer")));
});
