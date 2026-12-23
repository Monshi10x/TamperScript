/**
 * Runs nesting jobs.
 * 1. The local helper (nest-server.exe on this PC, http://127.0.0.1:47811), if it's running: native C++, multi-threaded.
 * 2. Otherwise the same engine compiled to WebAssembly (@resource NestWorker), in a few Web Workers with different
 *    random seeds; the best result wins.
 * Results are cached by request, so re-opening a quote or re-rendering a menu doesn't nest again.
 * Nothing here runs on the tick() path - it's only called from user actions and component updates.
 */
class NestEngineClient {
      static LOCAL_URL = "http://127.0.0.1:47811";
      static LOCAL_CHECK_TIMEOUT_MS = 400;
      /** don't re-probe a missing local helper more often than this */
      static LOCAL_RECHECK_MS = 30000;
      static DEFAULT_TIME_MS = 1500;

      static #local = {available: null, checkedAt: 0, threads: 0, probe: null};
      static #cache = new Map();
      static #workers = [];
      static #workerFailed = false;
      static #nextMessageId = 1;
      static #pending = new Map();
      static #mainThreadRun = null;

      /** "local" | "browser" | null (unknown yet) */
      static get lastEngine() {return NestEngineClient.#lastEngine;}
      static #lastEngine = null;

      /** Rotation dropdown value -> engine rotation spec */
      static rotationSpec(value) {
            switch(String(value)) {
                  case "none": return {mode: "none", step: 0};
                  case "flip": return {mode: "flip", step: 180};
                  default: {
                        const step = parseFloat(value);
                        return {mode: "step", step: step > 0 ? step : 90};
                  }
            }
      }

      static get rotationOptions() {
            return [
                  ["90", "0/90/180/270 (recommended)"],
                  ["flip", "0/180 only (grain / brushed finish)"],
                  ["none", "No rotation"],
                  ["45", "Every 45°"],
                  ["15", "Every 15° (slower)"]
            ];
      }

      /** Sheet margin 0: cut pieces / joins may use the full sheet (the engine places a part that exactly fills it) */
      static get defaultSettings() {
            return {spacing: 6, margin: 0, rotation: "90", resolution: 2, timeMs: NestEngineClient.DEFAULT_TIME_MS, lastSheet: "used"};
      }
      /** the margin before v10.696: a remembered 10 is moved to the new 0 once (marginV2 marks it done) */
      static #OLD_DEFAULT_MARGIN = 10;

      /** ids of parts the engine couldn't place because they're bigger than the sheet (not just out of sheets) */
      static oversizePartIds(result) {
            return new Set((result?.unplaced || []).filter(u => /larger/i.test(u.reason || "")).map(u => u.partId));
      }

      /** settings remembered between jobs (GM_setValue) */
      static loadSettings() {
            let saved = {};
            try {
                  saved = JSON.parse(GM_getValue("nesting_settings", "{}")) || {};
            } catch(error) {saved = {};}
            if(!saved.marginV2) {
                  if(Number(saved.margin) === NestEngineClient.#OLD_DEFAULT_MARGIN) saved.margin = 0;
                  saved.marginV2 = true;
                  NestEngineClient.saveSettings(saved);
            }
            return {...NestEngineClient.defaultSettings, ...saved};
      }

      static saveSettings(settings) {
            try {
                  //marginV2: a margin saved from now on is the user's own choice, never reset
                  GM_setValue("nesting_settings", JSON.stringify({...settings, marginV2: true}));
            } catch(error) { }
      }

      /**
       * Builds an engine request.
       * @param {object[]} parts NestGeometry parts
       * @param {{sheetW:number, sheetH:number, copies?:number, spacing?:number, margin?:number, rotation?:string, resolution?:number, timeMs?:number, qtyOverrides?:object}} options
       */
      static buildRequest(parts, options) {
            const s = {...NestEngineClient.defaultSettings, ...options};
            //the engine fills along x and measures used length along x: give it the sheet landscape
            const sheetW = Math.max(s.sheetW, s.sheetH), sheetH = Math.min(s.sheetW, s.sheetH);
            const copies = Math.max(0, Math.round(s.copies ?? 1));
            return {
                  sheets: [{id: sheetW + "x" + sheetH, w: sheetW, h: sheetH, qty: -1, margin: Number(s.margin) || 0}],
                  spacing: Number(s.spacing) || 0,
                  resolution: Number(s.resolution) || 2,
                  rotation: NestEngineClient.rotationSpec(s.rotation),
                  timeMs: Number(s.timeMs) || NestEngineClient.DEFAULT_TIME_MS,
                  seed: 1,
                  parts: parts.map(p => ({
                        id: p.id,
                        qty: Math.max(0, Math.round((s.qtyOverrides?.[p.id] ?? p.qty) * copies)),
                        outer: p.outer.map(v => Math.round(v * 1000) / 1000),
                        holes: p.holes.map(h => h.map(v => Math.round(v * 1000) / 1000))
                  })).filter(p => p.qty > 0)
            };
      }

      static requestKey(request) {
            //FNV-1a over the JSON: cheap and good enough to tell jobs apart
            const text = JSON.stringify(request);
            let h1 = 0x811c9dc5, h2 = 0x01000193 ^ text.length;
            for(let i = 0; i < text.length; i++) {
                  const c = text.charCodeAt(i);
                  h1 = Math.imul(h1 ^ c, 16777619);
                  h2 = Math.imul(h2 ^ c, 2246822519);
            }
            return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + ":" + text.length;
      }

      static getCached(request) {
            const hit = NestEngineClient.#cache.get(NestEngineClient.requestKey(request));
            return hit ? JSON.parse(JSON.stringify(hit)) : null;
      }

      /** true when a is better: fewer unplaced, fewer sheets, shorter last sheet, higher yield */
      static isBetter(a, b) {
            if(!b || !b.ok) return !!(a && a.ok);
            if(!a || !a.ok) return false;
            const ua = (a.unplaced || []).reduce((n, u) => n + u.count, 0);
            const ub = (b.unplaced || []).reduce((n, u) => n + u.count, 0);
            if(ua !== ub) return ua < ub;
            if(a.sheetCount !== b.sheetCount) return a.sheetCount < b.sheetCount;
            if(Math.round(a.lastSheetUsedW * 2) !== Math.round(b.lastSheetUsedW * 2)) return a.lastSheetUsedW < b.lastSheetUsedW;
            return a.yield > b.yield;
      }

      /**
       * @param {object} request see buildRequest / Nesting/engine/README.md
       * @param {{preferLocal?: boolean, workers?: number, useCache?: boolean}} options
       * @returns {Promise<object>} engine result (+ engineLabel)
       */
      static async nest(request, options = {}) {
            const preferLocal = options.preferLocal !== false;
            const useCache = options.useCache !== false;
            const key = NestEngineClient.requestKey(request);
            if(useCache && NestEngineClient.#cache.has(key)) return JSON.parse(JSON.stringify(NestEngineClient.#cache.get(key)));

            let result = null;
            if(preferLocal && await NestEngineClient.isLocalAvailable()) {
                  try {
                        result = await NestEngineClient.#useFullTime(request, async (roundRequest) => {
                              const round = await NestEngineClient.#nestLocal(roundRequest);
                              round.engineLabel = "Local engine (" + NestEngineClient.#local.threads + " threads)";
                              return round;
                        });
                        NestEngineClient.#lastEngine = "local";
                  } catch(error) {
                        console.warn("[TamperScript nesting] local engine failed - using the browser engine", error);
                        NestEngineClient.#local.available = false;
                        NestEngineClient.#local.checkedAt = Date.now();
                  }
            }
            if(!result) {
                  result = await NestEngineClient.#useFullTime(request, (roundRequest) => NestEngineClient.#nestBrowser(roundRequest, options.workers));
                  NestEngineClient.#lastEngine = "browser";
            }
            if(!result || !result.ok) throw new Error(result?.error || "nesting failed");

            if(NestEngineClient.#cache.size > 30) NestEngineClient.#cache.delete(NestEngineClient.#cache.keys().next().value);
            NestEngineClient.#cache.set(key, result);
            return JSON.parse(JSON.stringify(result));
      }

      /** Probes the local helper (cached; re-probed at most every LOCAL_RECHECK_MS while it's missing). */
      static async isLocalAvailable(force = false) {
            const local = NestEngineClient.#local;
            if(!force && local.available === true) return true;
            if(!force && local.available === false && Date.now() - local.checkedAt < NestEngineClient.LOCAL_RECHECK_MS) return false;
            if(local.probe) return local.probe;
            local.probe = NestEngineClient.#request("GET", NestEngineClient.LOCAL_URL + "/health", null, NestEngineClient.LOCAL_CHECK_TIMEOUT_MS)
                  .then(text => {
                        const health = JSON.parse(text);
                        local.available = health && health.ok === true;
                        local.threads = health.threads || 0;
                        return local.available;
                  })
                  .catch(() => {
                        local.available = false;
                        return false;
                  })
                  .finally(() => {
                        local.checkedAt = Date.now();
                        local.probe = null;
                  });
            return local.probe;
      }

      /**
       * The engine stops early once 60 layouts in a row find nothing better (keeps small jobs instant), so a long search time
       * (Thorough / Custom: anything over the Normal 1.5 s) runs fresh rounds with new seeds until the time is used, keeping the best.
       */
      static async #useFullTime(request, runRound) {
            const budget = Number(request.timeMs) || NestEngineClient.DEFAULT_TIME_MS;
            const t0 = performance.now();
            let best = null, iterations = 0, rounds = 0, label = "";
            do {
                  const remaining = budget - (performance.now() - t0);
                  const round = await runRound({...request, timeMs: Math.max(200, Math.round(remaining)), seed: (request.seed || 1) + rounds * 100003});
                  rounds++;
                  if(!round?.ok) {
                        if(!best) best = round;
                        break;
                  }
                  iterations += round.iterations || 0;
                  label = round.engineLabel || label;
                  if(NestEngineClient.isBetter(round, best)) best = round;
            } while(budget > NestEngineClient.DEFAULT_TIME_MS && performance.now() - t0 < budget - 250);
            if(best?.ok && rounds > 1) {
                  best.iterations = iterations;
                  best.ms = Math.round(performance.now() - t0);
                  best.engineLabel = label + ", " + rounds + " rounds";
            }
            return best;
      }

      static async #nestLocal(request) {
            const timeout = (request.timeMs || NestEngineClient.DEFAULT_TIME_MS) + 30000;
            const text = await NestEngineClient.#request("POST", NestEngineClient.LOCAL_URL + "/nest", JSON.stringify(request), timeout);
            const result = JSON.parse(text);
            if(!result.ok) throw new Error(result.error || "local engine error");
            return result;
      }

      /** GM_xmlhttpRequest (needs @connect 127.0.0.1) - plain fetch from the https Corebridge page to http://127.0.0.1 is blocked as mixed content */
      static #request(method, url, body, timeoutMs) {
            return new Promise((resolve, reject) => {
                  if(typeof GM_xmlhttpRequest !== "function") return reject(new Error("GM_xmlhttpRequest unavailable"));
                  GM_xmlhttpRequest({
                        method,
                        url,
                        data: body ?? undefined,
                        headers: body ? {"Content-Type": "application/json"} : {},
                        timeout: timeoutMs,
                        onload: (response) => {
                              if(response.status >= 200 && response.status < 300) resolve(response.responseText);
                              else reject(new Error("HTTP " + response.status));
                        },
                        onerror: () => reject(new Error("network error")),
                        ontimeout: () => reject(new Error("timeout"))
                  });
            });
      }

      static get browserWorkerCount() {
            const cores = navigator.hardwareConcurrency || 2;
            return Math.max(1, Math.min(4, cores - 1));
      }

      static async #nestBrowser(request, workerCount) {
            const count = Math.max(1, workerCount || NestEngineClient.browserWorkerCount);
            const t0 = performance.now();
            let results;
            if(NestEngineClient.#ensureWorkers(count)) {
                  const jobs = [];
                  for(let i = 0; i < count; i++) jobs.push(NestEngineClient.#runInWorker(i, {...request, seed: (request.seed || 1) + i * 1000}));
                  results = await Promise.all(jobs.map(job => job.catch(error => ({ok: false, error: String(error?.message || error)}))));
            } else {
                  //no workers (blocked by the page?): one run on the main thread with a shorter budget
                  results = [await NestEngineClient.#runOnMainThread({...request, timeMs: Math.min(request.timeMs || 0, 600)})];
            }
            let best = null;
            for(const r of results) if(NestEngineClient.isBetter(r, best)) best = r;
            if(!best) best = results[0];
            if(best?.ok) {
                  best.iterations = results.reduce((n, r) => n + (r.ok ? r.iterations : 0), 0);
                  best.ms = Math.round(performance.now() - t0);
                  best.engineLabel = "Browser engine (" + results.length + (results.length === 1 ? " worker)" : " workers)");
            }
            return best;
      }

      static #ensureWorkers(count) {
            if(NestEngineClient.#workerFailed) return false;
            try {
                  while(NestEngineClient.#workers.length < count) {
                        const worker = new Worker(GM_getResourceURL("NestWorker"));
                        worker.onmessage = (event) => {
                              const {id, result, error} = event.data || {};
                              const pending = NestEngineClient.#pending.get(id);
                              if(!pending) return;
                              NestEngineClient.#pending.delete(id);
                              if(error) pending.reject(new Error(error));
                              else pending.resolve(result);
                        };
                        worker.onerror = (event) => {
                              console.warn("[TamperScript nesting] worker error", event?.message || event);
                        };
                        NestEngineClient.#workers.push(worker);
                  }
                  return true;
            } catch(error) {
                  console.warn("[TamperScript nesting] can't start Web Workers - running on the main thread", error);
                  NestEngineClient.#workerFailed = true;
                  return false;
            }
      }

      static #runInWorker(index, request) {
            return new Promise((resolve, reject) => {
                  const id = NestEngineClient.#nextMessageId++;
                  NestEngineClient.#pending.set(id, {resolve, reject});
                  NestEngineClient.#workers[index].postMessage({id, request});
            });
      }

      static async #runOnMainThread(request) {
            if(!NestEngineClient.#mainThreadRun) {
                  const code = GM_getResourceText("NestWorker");
                  NestEngineClient.#mainThreadRun = new Function(code + "\n;return __tamperNestRun;")();
            }
            return NestEngineClient.#mainThreadRun(request);
      }

      /** frees the browser workers (they're kept between jobs otherwise) */
      static terminateWorkers() {
            NestEngineClient.#workers.forEach(w => w.terminate());
            NestEngineClient.#workers = [];
            NestEngineClient.#pending.forEach(p => p.reject(new Error("terminated")));
            NestEngineClient.#pending.clear();
      }
}
