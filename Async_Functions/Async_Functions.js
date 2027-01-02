const event_loadedPredefinedQuickProducts = new Event("loadedPredefinedQuickProducts");
const event_loadedPredefinedParts = new Event("loadedPredefinedParts");
const event_loadedPredefinedModifiers = new Event("loadedPredefinedModifiers");
const event_loadedRHSList = new Event("loadedRHSList");
const event_loadedBaseplateList = new Event("loadedBaseplateList");



let corebridgeScrollToViewSuppressionCount = 0;
let corebridgeScrollToViewGuardInstalled = false;
let corebridgeOriginalScrollToView = null;
let corebridgeScrollToViewGuardRetryId = null;
let corebridgeScrollPulseStyleInstalled = false;

function getCorebridgePageWindow() {
    return typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
}

/** @returns {boolean} true while this edit page is being opened out of sight, before Edit is pressed (QuickEdit/extension/editPreload.js). It gets a "tsEditShown" event when it's shown */
function isEditPagePreloading() {
    return getCorebridgePageWindow().frameElement?.dataset?.state === "hidden";
}

function installCorebridgeScrollToViewGuard() {
    const pageWindow = getCorebridgePageWindow();
    if(corebridgeScrollToViewGuardInstalled) {
        return true;
    }

    if(!pageWindow.Ordui || typeof pageWindow.Ordui.ScrollToView !== "function") {
        scheduleCorebridgeScrollToViewGuardInstallRetry();
        return false;
    }

    if(corebridgeScrollToViewGuardRetryId) {
        pageWindow.clearInterval(corebridgeScrollToViewGuardRetryId);
        corebridgeScrollToViewGuardRetryId = null;
    }

    corebridgeOriginalScrollToView = pageWindow.Ordui.ScrollToView;
    pageWindow.Ordui.ScrollToView = function guardedCorebridgeScrollToView(...args) {
        if(corebridgeScrollToViewSuppressionCount > 0) {
            console.warn("[CB ScrollGuard] suppressed Ordui.ScrollToView during async part creation", {args});
            return null;
        }

        const didScroll = scrollToCorebridgeTargetFast({args});
        if(didScroll) {
            return null;
        }

        return corebridgeOriginalScrollToView.apply(this, args);
    };

    corebridgeScrollToViewGuardInstalled = true;
    console.warn("[CB ScrollGuard] installed fast Ordui.ScrollToView override");
    return true;
}

function scheduleCorebridgeScrollToViewGuardInstallRetry() {
    if(corebridgeScrollToViewGuardRetryId) {
        return;
    }

    const pageWindow = getCorebridgePageWindow();
    corebridgeScrollToViewGuardRetryId = pageWindow.setInterval(() => {
        installCorebridgeScrollToViewGuard();
    }, 500);
}

function scrollToCorebridgeTargetFast({args}) {
    const pageWindow = getCorebridgePageWindow();
    const rawTarget = getCorebridgeScrollTarget(args);
    const target = getCorebridgePartScrollTarget(rawTarget);
    if(!target || typeof target.getBoundingClientRect !== "function") {
        return false;
    }

    const fixedHeaderOffset = 90;
    const targetRect = target.getBoundingClientRect();
    const availableViewportHeight = Math.max(0, pageWindow.innerHeight - fixedHeaderOffset);
    const targetDocumentTop = targetRect.top + pageWindow.pageYOffset;
    const centeredTargetTop = targetDocumentTop - fixedHeaderOffset - ((availableViewportHeight - targetRect.height) / 2);
    const maxScrollTop = Math.max(0, pageWindow.document.documentElement.scrollHeight - pageWindow.innerHeight);
    const targetTop = clamp(centeredTargetTop, 0, maxScrollTop);
    const pageJQuery = pageWindow.jQuery || pageWindow.$;

    if(pageJQuery) {
        pageJQuery(pageWindow.document.documentElement).stop(true, true).animate({scrollTop: targetTop}, 10);
        pageJQuery(pageWindow.document.body).stop(true, true).animate({scrollTop: targetTop}, 10);
    }
    else {
        pageWindow.setTimeout(() => pageWindow.scrollTo(0, targetTop), 10);
    }

    pulseCorebridgeScrollTarget(target);

    console.warn("[CB ScrollGuard] fast Ordui.ScrollToView", {
        target: describeCorebridgeScrollTarget(target),
        rawTarget: describeCorebridgeScrollTarget(rawTarget),
        targetTop,
        targetHeight: targetRect.height,
        viewportHeight: pageWindow.innerHeight,
        durationMs: 10,
    });
    return true;
}

function pulseCorebridgeScrollTarget(target) {
    if(!target || !target.classList) {
        return;
    }

    installCorebridgeScrollPulseStyle();
    target.classList.remove("cb-scroll-target-pulse");
    void target.offsetWidth;
    target.classList.add("cb-scroll-target-pulse");
    setTimeout(() => target.classList.remove("cb-scroll-target-pulse"), 650);
}

function installCorebridgeScrollPulseStyle() {
    if(corebridgeScrollPulseStyleInstalled) {
        return;
    }

    const pageDocument = getCorebridgePageWindow().document;
    const style = pageDocument.createElement("style");
    style.textContent = `
        @keyframes cb-scroll-target-blue-pulse {
            0% { box-shadow: 0 0 0 rgba(0, 123, 255, 0); }
            35% { box-shadow: 0 0 18px 5px rgba(0, 123, 255, 0.85); }
            100% { box-shadow: 0 0 0 rgba(0, 123, 255, 0); }
        }

        .cb-scroll-target-pulse {
            animation: cb-scroll-target-blue-pulse 0.6s ease-out 1;
        }
    `;
    (pageDocument.head || pageDocument.documentElement).appendChild(style);
    corebridgeScrollPulseStyleInstalled = true;
}

function getCorebridgePartScrollTarget(target) {
    if(!target || typeof target.closest !== "function") {
        return target;
    }

    return target.closest('div[id^="ord_prod_part_"]') || target;
}

function getCorebridgeScrollTarget(args) {
    for(const arg of args) {
        const target = getCorebridgeScrollTargetFromArg(arg);
        if(target) {
            return target;
        }
    }

    return null;
}

function getCorebridgeScrollTargetFromArg(arg) {
    const pageWindow = getCorebridgePageWindow();
    if(!arg) {
        return null;
    }

    if(arg instanceof pageWindow.Element) {
        return arg;
    }

    if(typeof arg === "string") {
        return pageWindow.document.querySelector(arg);
    }

    if(arg.jquery && arg.length > 0 && arg[0] instanceof pageWindow.Element) {
        return arg[0];
    }

    if(arg.target instanceof pageWindow.Element) {
        return arg.target;
    }

    if(arg.element instanceof pageWindow.Element) {
        return arg.element;
    }

    return null;
}

function describeCorebridgeScrollTarget(target) {
    if(target === getCorebridgePageWindow().document.documentElement) {
        return "html";
    }

    if(target === getCorebridgePageWindow().document.body) {
        return "body";
    }

    const id = target.id ? `#${target.id}` : "";
    const className = typeof target.className === "string" && target.className ? `.${target.className.trim().split(/\s+/).slice(0, 4).join(".")}` : "";
    return `${target.tagName.toLowerCase()}${id}${className}`;
}

function setCorebridgeScrollToViewSuppressed(isSuppressed) {
    installCorebridgeScrollToViewGuard();
    if(isSuppressed) {
        corebridgeScrollToViewSuppressionCount++;
        return;
    }

    corebridgeScrollToViewSuppressionCount = Math.max(0, corebridgeScrollToViewSuppressionCount - 1);
}

async function withCorebridgeScrollToViewSuppressed(callback) {
    setCorebridgeScrollToViewSuppressed(true);
    try {
        return await callback();
    } finally {
        setTimeout(() => setCorebridgeScrollToViewSuppressed(false), 1500);
    }
}

/**
 * Keeps Corebridge's catalogue lists (parts, quick products, modifiers) on this computer, so the menus don't wait for ~1.2 MB on every quote.
 * The saved copy is used straight away, then checked against Corebridge in the background, and swapped in without a reload if it changed.
 * Only for catalogue lists. Never store a quote's own parts or prices here: another person may have changed them.
 */
class CatalogueCache {
    static #STORE_NAME = "tamperScriptCatalogue";
    static #MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; //older copies aren't used at all
    static #RECHECK_AFTER_MS = 10 * 60 * 1000; //a copy checked more recently than this isn't checked again
    static #RECHECK_DELAY_MS = 30000; //leaves the server free for the quote's own parts first

    static #entries = new Map(); //list name -> {text, checkedAt, download, onChange, isComplete, activeCheck}

    /**
     * @param {string} name
     * @param {Function} download async, returns the list as a JSON-able object
     * @param {object} [options]
     * @param {Function} [options.onChange] called with the new list when the background check finds a change
     * @param {Function} [options.isComplete] return false for a partly failed download: it's used, but not saved
     * @returns {Promise<object>} a new copy each time, so it's safe to modify
     */
    static async get(name, download, options = {}) {
        let entry = {text: null, checkedAt: 0, download, onChange: options.onChange, isComplete: options.isComplete, activeCheck: null};
        let saved = await CatalogueCache.#read(name);
        if(saved) {
            try {
                let list = JSON.parse(saved.text);
                entry.text = saved.text;
                entry.checkedAt = saved.checkedAt;
                CatalogueCache.#entries.set(name, entry);
                setTimeout(() => CatalogueCache.recheck(name), CatalogueCache.#RECHECK_DELAY_MS);
                return list;
            } catch(error) {
                console.warn("[Catalogue] The saved " + name + " list can't be read - downloading it again", error);
            }
        }
        let list = await download();
        if(!entry.isComplete || entry.isComplete(list)) {
            entry.text = JSON.stringify(list);
            entry.checkedAt = Date.now();
            CatalogueCache.#entries.set(name, entry);
            CatalogueCache.#write(name, entry);
        }
        return list;
    }

    /** The list as JSON text if it's ready now, otherwise null. */
    static getText(name) {
        return CatalogueCache.#entries.get(name)?.text ?? null;
    }

    /** When the list was last the same as the server's, in ms. 0 if there isn't one yet */
    static getCheckedAt(name) {
        return CatalogueCache.#entries.get(name)?.checkedAt ?? 0;
    }

    /**
     * Compares the saved copy with Corebridge's, and swaps it if it changed. Never rejects.
     * @param {object} [options] @param {number} [options.ifOlderThanMs] skips the check if the copy was checked more recently
     * @returns {Promise<boolean>} true if it had changed
     */
    static recheck(name, options = {}) {
        let entry = CatalogueCache.#entries.get(name);
        if(!entry) return Promise.resolve(false);
        if(entry.activeCheck) return entry.activeCheck;
        if(Date.now() - entry.checkedAt < (options.ifOlderThanMs ?? CatalogueCache.#RECHECK_AFTER_MS)) return Promise.resolve(false);
        entry.activeCheck = CatalogueCache.#check(name, entry).finally(() => {entry.activeCheck = null;});
        return entry.activeCheck;
    }

    static async #check(name, entry) {
        try {
            let list = await entry.download();
            if(entry.isComplete && !entry.isComplete(list)) return false;
            let text = JSON.stringify(list);
            let hasChanged = text !== entry.text;
            entry.text = text;
            entry.checkedAt = Date.now();
            CatalogueCache.#write(name, entry);
            if(hasChanged) {
                console.log("[Catalogue] The " + name + " list changed in Corebridge - now using the new one");
                if(entry.onChange) await entry.onChange(list);
            }
            return hasChanged;
        } catch(error) {
            console.warn("[Catalogue] Couldn't check the " + name + " list - still using the saved copy", error);
            return false;
        }
    }

    static #address(name) {
        let user = getCorebridgePageWindow().OrderProperties?.UserName || "";
        return location.origin + "/tamperScriptCatalogue/" + encodeURIComponent(user) + "/" + encodeURIComponent(name);
    }

    static async #read(name) {
        try {
            let response = await (await caches.open(CatalogueCache.#STORE_NAME)).match(CatalogueCache.#address(name));
            if(!response) return null;
            let checkedAt = Number(response.headers.get("x-checked-at"));
            let age = Date.now() - checkedAt;
            if(!(age >= 0 && age < CatalogueCache.#MAX_AGE_MS)) return null;
            return {text: await response.text(), checkedAt};
        } catch(error) {
            console.warn("[Catalogue] Local storage isn't available - downloading from Corebridge", error);
            return null;
        }
    }

    static async #write(name, entry) {
        try {
            let store = await caches.open(CatalogueCache.#STORE_NAME);
            await store.put(CatalogueCache.#address(name), new Response(entry.text, {headers: {"content-type": "application/json", "x-checked-at": String(entry.checkedAt)}}));
        } catch(error) {
            console.warn("[Catalogue] Couldn't save the " + name + " list", error);
        }
    }
}

var predefinedQuickProducts_obj;
var predefinedQuickProducts_Name_Id = [];
/** Throws a readable error for a failed startup request (instead of a JSON parse error on an error page). */
async function readCorebridgeJsonResponse(response, label) {
    if(!response.ok) throw new Error(label + " request failed: HTTP " + response.status);
    return await response.json();
}

/**
 * @param {object} [options]
 * @param {Promise<object>} [options.dataPromise] already-started fetchPredefinedQuickProductsData() (lets init() run the startup requests in parallel)
 * @param {boolean} [options.isRefresh] true when only swapping in a newer list: doesn't fire the "loaded..." event again
 */
async function loadPredefinedQuickProducts(options = {}) {
    var resultStr;
    var resultObj;
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedQuickProductsData());
    predefinedQuickProducts_Name_Id = [];
    resultStr = data.d;
    resultObj = JSON.parse(resultStr);
    predefinedQuickProducts_obj = resultObj.aaData;
    resultObj_num = predefinedQuickProducts_obj.length;
    for(var l = 0; l < predefinedQuickProducts_obj.length; l++) {
        predefinedQuickProducts_Name_Id.push({
            key: predefinedQuickProducts_obj[l].Name,
            value: predefinedQuickProducts_obj[l].Id
        });
    }
    console.log("%cPREDEFINED QUICK PRODUCTS", 'background: blue; color: white');
    console.log(predefinedQuickProducts_obj);
    if(!options.isRefresh) document.dispatchEvent(event_loadedPredefinedQuickProducts);
}

function fetchPredefinedQuickProductsData() {
    return CatalogueCache.get("quickProducts", downloadPredefinedQuickProductsData, {
        onChange: data => loadPredefinedQuickProducts({dataPromise: Promise.resolve(data), isRefresh: true})
    });
}

async function downloadPredefinedQuickProductsData() {
    const response = await fetch("https://sar10686.corebridge.net/SalesModule/MyProducts/PredefinedProducts.asmx/GetPredefinedProducts", {
        "headers": {
            "accept": "application/json, text/javascript, */*; q=0.01",
            "accept-language": "en-US,en;q=0.9",
            "content-type": "application/json; charset=UTF-8",
            "priority": "u=1, i",
            "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx",
        "body": "{\"sEcho\":1,\"iColumns\":4,\"sColumns\":\"\",\"iDisplayStart\":0,\"iDisplayLength\":1000,\"sSearch_1\":\"\",\"sSearch_2\":\"\",\"iSortCol_0\":1,\"sSortDir_0\":\"asc\",\"pageIndex\":1,\"txSearch\":\"\",\"typeId\":\"2\",\"categoryId\":0,\"accId\":0,\"showActive\":\"true\"}",
        "method": "POST",
        "mode": "cors",
        "credentials": "include"
    });
    return await readCorebridgeJsonResponse(response, "Predefined quick products");
}

var predefinedParts_obj;
var predefinedParts_Name_Id = [];
/**
 * @param {object} [options]
 * @param {Promise<object>} [options.dataPromise] already-started fetchPredefinedPartsData()
 * @param {boolean} [options.isRefresh] true when only swapping in a newer list: doesn't fire the "loaded..." event again
 */
async function loadPredefinedParts(options = {}) {
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedPartsData());
    predefinedParts_Name_Id = [];
    predefinedParts_obj = data.PartGridEntries;
    resultObj_num = predefinedParts_obj.length;
    for(var l = 0; l < predefinedParts_obj.length; l++) {
        predefinedParts_Name_Id.push({
            key: predefinedParts_obj[l].Name,
            value: predefinedParts_obj[l].Id
        });
    }
    for(let i = 0; i < predefinedParts_obj.length; i++) {
        let arr = predefinedParts_obj[i].ParentSize.replaceAll("mm", "").replaceAll(" ", "").split("x");
        let wxhString = "" + zeroIfNaNNullBlank(parseFloat(arr[0])) + "x" + zeroIfNaNNullBlank(parseFloat(arr[1]));

        if(predefinedParts_obj[i].Name.includes(" - (sqm) -")) predefinedParts_obj[i].Material = predefinedParts_obj[i].Name.split(" - (sqm) -")[0];
        predefinedParts_obj[i].SheetSize = wxhString;
        predefinedParts_obj[i].SheetWidth = parseFloat(arr[0]);
        predefinedParts_obj[i].SheetHeight = parseFloat(arr[1]);
        predefinedParts_obj[i].IsStocked = predefinedParts_obj[i].Weight.includes("Stocked:true");

    }
    //console.log(predefinedParts_Name_Id);
    console.log("%cPREDEFINED PARTS", 'background: blue; color: white');
    console.log(predefinedParts_obj);
    if(!options.isRefresh) document.dispatchEvent(event_loadedPredefinedParts);
}

function fetchPredefinedPartsData() {
    return CatalogueCache.get("parts", downloadPredefinedPartsData, {
        onChange: async data => {
            await loadPredefinedParts({dataPromise: Promise.resolve(data), isRefresh: true});
            await loadRHSList({isRefresh: true});
            await loadBaseplateList({isRefresh: true});
            Toast.notify("Corebridge's parts list has changed, and quotes now use the new one. Reload the page if a menu you have open doesn't show it.", 8000, {position: "top-right"});
        }
    });
}

//also what Corebridge's own Add Part window asks for, so CorebridgeRequestAnswers can answer it with the same list
const PREDEFINED_PARTS_REQUEST_BODY = "{\"partGroupId\":0,\"partCategoryId\":0,\"txSearch\":\"\",\"pageIndex\":1,\"useGetAllParts\":false}";

async function downloadPredefinedPartsData() {
    const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryProducts/GetPartSearchEntries", {
        "headers": {
            "accept": "application/json, text/javascript, */*; q=0.01",
            "accept-language": "en-US,en;q=0.9",
            "content-type": "application/json; charset=UTF-8",
            "priority": "u=1, i",
            "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx",
        "body": PREDEFINED_PARTS_REQUEST_BODY,
        "method": "POST",
        "mode": "cors",
        "credentials": "include"
    });
    return await readCorebridgeJsonResponse(response, "Predefined parts");
}

var predefinedModifiers_obj;
var predefinedModifiers_Name_Id = [];
/** @param {object} [options] @param {Promise<object>} [options.dataPromise] already-started fetchPredefinedModifiersData() */
async function loadPredefinedModifiers(options = {}) {
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedModifiersData());
    predefinedModifiers_Name_Id = [];
    predefinedModifiers_obj = data.AvaliableModifiers.Modifiers;
    resultObj_num = predefinedModifiers_obj.length;
    for(var l = 0; l < predefinedModifiers_obj.length; l++) {
        predefinedModifiers_Name_Id.push({
            Name: predefinedModifiers_obj[l].Name,
            Id: predefinedModifiers_obj[l].Id
        });
    }
    //console.log(predefinedModifiers_Name_Id);
    console.log("%cPREDEFINED MODIFIERS", 'background: blue; color: white');
    console.log(predefinedModifiers_obj);

}

function fetchPredefinedModifiersData() {
    return CatalogueCache.get("modifiers", downloadPredefinedModifiersData, {
        onChange: async data => {
            await loadPredefinedModifiers({dataPromise: Promise.resolve(data)});
            await CatalogueCache.recheck("modifierDetails", {ifOlderThanMs: 0});
        }
    });
}

async function downloadPredefinedModifiersData() {
    const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryProducts/GetAdditionalModifierRelatedProperties", {
        "headers": {
            "accept": "application/json, text/javascript, */*; q=0.01",
            "accept-language": "en-US,en;q=0.9",
            "content-type": "application/json; charset=UTF-8",
            "sec-ch-ua": "\"Chromium\";v=\"94\", \"Google Chrome\";v=\"94\", \";Not A Brand\";v=\"99\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx",
        "referrerPolicy": "strict-origin-when-cross-origin",
        "body": "[]",
        "method": "POST",
        "mode": "cors",
        "credentials": "include"
    });
    return await readCorebridgeJsonResponse(response, "Predefined modifiers");
}

var modifiersData = [];
/** @param {object} [options] @param {object[]} [options.data] @param {boolean} [options.isRefresh] true when only swapping in newer details */
async function loadModifiersData(options = {}) {
    let data = options.data || await CatalogueCache.get("modifierDetails", downloadModifiersData, {
        onChange: newData => loadModifiersData({data: newData, isRefresh: true}),
        isComplete: newData => newData.length === predefinedModifiers_Name_Id.length
    });
    modifiersData = data.map(item => item.Modifier);

    console.log("%cPREDEFINED MODIFIERS -> DATA", 'background: blue; color: white');
    console.log(modifiersData);
    if(!options.isRefresh) document.dispatchEvent(event_loadedPredefinedModifiers);
}

async function downloadModifiersData() {
    //allSettled: one failed modifier request no longer throws away all the others
    let results = await Promise.allSettled(predefinedModifiers_Name_Id.map(modifier => getModifierData(modifier.Id)));
    let data = [];
    let failedCount = 0;
    for(let i = 0; i < results.length; i++) {
        if(results[i].status === "fulfilled" && results[i].value && results[i].value.Modifier) data.push(results[i].value);
        else failedCount++;
    }
    if(failedCount > 0) console.warn("[TamperScript] " + failedCount + " of " + results.length + " modifier requests failed", results.filter(r => r.status === "rejected").map(r => r.reason));
    return data;
}

async function getModifierData(modifierID) {
    const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryProducts/GetModifier?modifierId=" + modifierID, {
        "headers": {
            "accept": "*/*",
            "accept-language": "en-US,en;q=0.9",
            "content-type": "application/json; charset=utf-8",
            "priority": "u=1, i",
            "sec-ch-ua": "\"Not A(Brand\";v=\"8\", \"Chromium\";v=\"132\", \"Google Chrome\";v=\"132\"",
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": "\"Windows\"",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        //"referrer": "https://sar10686.corebridge.net/SalesModule/Orders/EditOrder.aspx?Edit=1&OrderId=16882&acctid=11079&acctname=TEST",
        "referrerPolicy": "strict-origin-when-cross-origin",
        "body": null,
        "method": "GET",
        "mode": "cors",
        "credentials": "include"
    });
    return await readCorebridgeJsonResponse(response, "Modifier " + modifierID);
}

function getModifierDropdown_Name_Price_Cost(modifierName) {
    let listItemsObject = [];

    for(let i = 0; i < modifiersData.length; i++) {
        if(modifiersData[i].Name != modifierName) continue;
        if(!modifiersData[i].VariableRateListItems) continue;

        let listItems = modifiersData[i].VariableRateListItems.replaceAll("~0", "").split(":");
        listItems.shift();
        for(let j = 0; j < listItems.length; j += 4) {
            listItemsObject.push({Name: listItems[j], Price: listItems[j + 1], Cost: listItems[j + 2], Rate: listItems[j + 3]});
        }

        return listItemsObject;
    }

    return null;
}


var RHSList = [];
/** @param {object} [options] @param {boolean} [options.isRefresh] true when only swapping in a newer list */
async function loadRHSList(options = {}) {
    var RHS_Aluminium_Parts = await getPredefinedParts("RHS - Aluminium");
    var RHS_Aluminium = ["Aluminium"];
    for(var a = 0; a < RHS_Aluminium_Parts.length; a++) {
        //var size=RHS_Aluminium_Parts[a].ParentSize.replace(/<[^>]+>/g, '').replaceAll("mm","").replaceAll(" ",'').split("x");
        //var w=size[0];
        //var h=size[1];
        //var d=RHS_Aluminium_Parts[a].Thickness;
        //var combinedMeasure=w+"x"+h+"x"+d;
        //RHS_Aluminium.push(combinedMeasure);

        var name = RHS_Aluminium_Parts[a].Name.replace("RHS - Aluminium ", "");
        RHS_Aluminium.push(name);
    }

    var RHS_Steel_Parts = await getPredefinedParts("RHS - Steel");
    var RHS_Steel = ["Steel Gal"];
    for(var b = 0; b < RHS_Steel_Parts.length; b++) {
        /* var size2=RHS_Steel_Parts[b].ParentSize.replace(/<[^>]+>/g, '').replaceAll("mm","").replaceAll(" ",'').split("x");
        var w2=size2[0];
        var h2=size2[1];
        var d2=RHS_Steel_Parts[b].Thickness;
        var combinedMeasure2=w2+"x"+h2+"x"+d2;
        RHS_Steel.push(combinedMeasure2);*/

        var name2 = RHS_Steel_Parts[b].Name.replace("RHS - Steel ", "").replaceAll("Gal ", "");
        RHS_Steel.push(name2);
    }
    var BlueSteel = ["Blue Steel"];
    var StainlessSteel = ["Stainless Steel"];
    RHSList.splice(0, RHSList.length, RHS_Steel, BlueSteel, RHS_Aluminium, StainlessSteel);
    console.log("%cRHS PARTS", 'background: blue; color: white');
    console.log(RHSList);
    if(!options.isRefresh) document.dispatchEvent(event_loadedRHSList);
}

var BaseplateList = [];
/** @param {object} [options] @param {boolean} [options.isRefresh] true when only swapping in a newer list */
async function loadBaseplateList(options = {}) {
    //var Baseplate_Aluminium_Parts=await getPredefinedParts("RHS - Aluminium");
    var Baseplate_Aluminium = ["Aluminium"];
    /*for(var a=0;a<RHS_Aluminium_Parts.length;a++){
        var size=RHS_Aluminium_Parts[a].ParentSize.replace(/<[^>]+>/g, '').replaceAll("mm","").replaceAll(" ",'').split("x");
        var w=size[0];
        var h=size[1];
        var d=RHS_Aluminium_Parts[a].Thickness;
        var combinedMeasure=w+"x"+h+"x"+d;
        RHS_Aluminium.push(combinedMeasure);
    }*/

    var Baseplate_Steel_Parts = await getPredefinedParts("Baseplate - Steel");
    var Baseplate_Steel = ["Steel"];
    for(var b = 0; b < Baseplate_Steel_Parts.length; b++) {
        var size2 = Baseplate_Steel_Parts[b].ParentSize.replace(/<[^>]+>/g, '').replaceAll("mm", "").replaceAll(" ", '').split("x");
        var w2 = size2[0];
        var h2 = size2[1];
        var d2 = Baseplate_Steel_Parts[b].Thickness;
        var combinedMeasure2 = w2 + "x" + h2 + "x" + d2;
        Baseplate_Steel.push(combinedMeasure2);
    }
    var BlueSteel = ["Blue Steel"];
    var StainlessSteel = ["Stainless Steel"];
    BaseplateList.splice(0, BaseplateList.length, Baseplate_Steel, BlueSteel, Baseplate_Aluminium, StainlessSteel);
    console.log("%cBASEPLATE PARTS", 'background: blue; color: white');
    console.log(BaseplateList);
    if(!options.isRefresh) document.dispatchEvent(event_loadedBaseplateList);
}

var VinylLookup;
var LaminateLookup;
var AppTapeLookup;
var InstallLookup;
var InstallTimesLookup;
var TravelLookup;
var ACMLookup;
var RouterToolpathTimeLookup;
var LaserToolpathTimeLookup;
var PartItemsLookup;
var TransformerLookup;
var predefinedVehicleTemplates;
var blankVehicleTemplates;
window.addEventListener("load", (event) => {
    TransformerLookup = JSON.parse(GM_getResourceText("JSONTransformers"));
    console.log(TransformerLookup);
    TransformerLookup = TransformerLookup.transformers;

    predefinedVehicleTemplates = JSON.parse(GM_getResourceText("JSONPredefinedVehicleTemplates"));
    console.log(predefinedVehicleTemplates);
    predefinedVehicleTemplates = predefinedVehicleTemplates.predefinedVehicleTemplates;

    blankVehicleTemplates = JSON.parse(GM_getResourceText("JSONBlankVehicleTemplates"));
    console.log(blankVehicleTemplates);
    blankVehicleTemplates = blankVehicleTemplates.blankVehicleTemplates;

    RouterToolpathTimeLookup = JSON.parse(GM_getResourceText("JSONRouter"));
    console.log(RouterToolpathTimeLookup);
    RouterToolpathTimeLookup = RouterToolpathTimeLookup.RouterToolpathTimes;

    LaserToolpathTimeLookup = JSON.parse(GM_getResourceText("JSONLaser"));
    console.log(LaserToolpathTimeLookup);
    LaserToolpathTimeLookup = LaserToolpathTimeLookup.LaserToolpathTimes;

    PartItemsLookup = JSON.parse(GM_getResourceText("JSONPartItems"));
    console.log(PartItemsLookup);
    VinylLookup = PartItemsLookup.VinylLookup;
    LaminateLookup = PartItemsLookup.LaminateLookup;
    AppTapeLookup = PartItemsLookup.AppTapeLookup;
    InstallLookup = PartItemsLookup.InstallLookup;
    TravelLookup = PartItemsLookup.TravelLookup;
    ACMLookup = PartItemsLookup.ACMLookup;

    InstallTimesLookup = JSON.parse(GM_getResourceText("JSONInstallTimes"));
    console.log(InstallTimesLookup);
    InstallTimesLookup = InstallTimesLookup.InstallTimes;
});

/**
 * True once Corebridge has put all of the quote's products on the page. The saved parts list can be ready well before that,
 * so anything that looks at which products a quote has must wait for this first.
 */
function areQuoteProductsLoaded() {
    const page = getCorebridgePageWindow();
    if(page.OrderStep1.DoneInitialization !== true || page.OrderProperties.LockStepButton === true || isSaveInProgress()) return false;
    return !page.OrderProperties.IsEditMode || page.CurrentOrder.OrderProducts().length > 0;
}

//The OTHER INFORMATION quick product every quote gets, unless it already has one of them
const DEFAULT_OTHER_INFORMATION = "OTHER INFORMATION - All";
document.addEventListener("loadedPredefinedParts", async () => {
    const isMissing = () => !getCorebridgePageWindow().CurrentOrder.OrderProducts().some(product => (product.Description() || "").includes("OTHER INFORMATION"));
    try {
        await waitUntil(areQuoteProductsLoaded, {interval: 100, showToast: false, label: "the quote's products"});
    } catch(error) {
        console.warn("[TamperScript] OTHER INFORMATION wasn't checked: " + error.message);
        return;
    }
    if(!isMissing()) return;
    //a computer's saved list can be older than the quick product: it's brought up to date after 30 s
    const isListed = () => predefinedQuickProducts_Name_Id.some(entry => (entry.key || "").trim() === DEFAULT_OTHER_INFORMATION);
    if(!isListed()) await waitUntil(isListed, {interval: 1000, initialDelay: 0, timeout: 45000, showToast: false, label: DEFAULT_OTHER_INFORMATION}).catch(() => {});
    if(isMissing()) await AddQuickProduct(DEFAULT_OTHER_INFORMATION);
});

function getPredefinedParts(searchName) {
    var searchedPart = $.grep(predefinedParts_obj, function(obj) {return obj.Name.includes(searchName);});
    return searchedPart;
}

function getPredefinedParts_AllThicknesses(searchName) {
    var searchedPart = $.grep(predefinedParts_obj, function(obj) {return obj.Name.includes(searchName);});
    var thicknesses = [];
    for(var i = 0; i < searchedPart.length; i++) {
        if(!thicknesses.contains(searchedPart[i].Thickness)) thicknesses.push(searchedPart[i].Thickness);
    }
    return thicknesses;
}

function getPredefinedParts_AllFinishes(searchName) {
    var searchedPart = $.grep(predefinedParts_obj, function(obj) {return obj.Name.includes(searchName);});
    var finishes = [];
    for(var i = 0; i < searchedPart.length; i++) {
        if(!finishes.contains(searchedPart[i].Finish)) finishes.push(searchedPart[i].Finish);
    }
    return finishes;
}

function getPredefinedParts_RefinedSearch(searchName, thickness, finish, sheetSize, material) {
    var searchedPart = $.grep(predefinedParts_obj, function(obj) {return obj.Name.includes(searchName);});
    var result = [];
    for(var i = 0; i < searchedPart.length; i++) {
        let _material = searchedPart[i].Name.split(" - (sqm) -")[0];
        let wh = searchedPart[i].ParentSize.replaceAll("mm", "").replaceAll(" ", "").split("x");
        let _sheetSize = "" + zeroIfNaNNullBlank(parseFloat(wh[0])) + "x" + zeroIfNaNNullBlank(parseFloat(wh[1]));

        var c1 = false,
            c2 = false,
            c3 = false,
            c4 = false;

        if(thickness) {
            c1 = searchedPart[i].Thickness == thickness;
        } else c1 = true; //skip case if null, same as is true
        if(finish) {
            c2 = searchedPart[i].Finish == finish;
        } else c2 = true;
        if(material) {
            c3 = _material == material;
        } else c3 = true;
        if(sheetSize) {
            c4 = _sheetSize == sheetSize;
        } else c4 = true;

        if(c1 && c2 && c3 && c4) {
            result.push(searchedPart[i]);
            continue;
        }

        if(!thickness && !finish && !sheetSize && !material) result.push(searchedPart[i]); // case where all are null

    }
    return result;
}

function getPredefinedParts_Name_FromLimitedName(searchName) {
    var splitSearchName = searchName.replace(/ -/g, '').split(" ");
    let checker = (arr, target) => target.every(v => arr.includes(v));
    for(var a = 0; a < predefinedParts_Name_Id.length; a++) {
        var partName = predefinedParts_Name_Id[a].key.replace(/ -/g, '').split(" ");
        if(checker(partName, splitSearchName)) return predefinedParts_Name_Id[a].key;
    }
}

function getPredefinedParts_Name_FromContains(searchName, ...args) {
    alert("not ready");
}

function getPredefinedParts_Sheen(searchName) {
    let parts = getPredefinedParts(searchName);
    var sheens = [];
    for(var i = 0; i < parts.length; i++) {
        let partWeight = parts[i].Weight;
        const partWeight_Json = Object.fromEntries(
            partWeight.split(",").map(pair => {
                const [key, value] = pair.split(":").map(s => s.trim());
                return [key, value];
            })
        );

        if(!sheens.contains(partWeight_Json.Sheen)) sheens.push(partWeight_Json.Sheen);
    }
    return sheens;
}

async function getPart_HighDetail(partId) {
    const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryProducts/GetProductPart?partId=" + partId + "", {
        "headers": {
            "accept": "*/*",
            "accept-language": "en-US,en;q=0.9",
            "content-type": "application/json; charset=utf-8",
            "sec-ch-ua": "\" Not;A Brand\";v=\"99\", \"Google Chrome\";v=\"91\", \"Chromium\";v=\"91\"",
            "sec-ch-ua-mobile": "?0",
            "sec-fetch-dest": "empty",
            "sec-fetch-mode": "cors",
            "sec-fetch-site": "same-origin",
            "x-requested-with": "XMLHttpRequest"
        },
        "referrer": "https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx",
        "referrerPolicy": "strict-origin-when-cross-origin",
        "body": null,
        "method": "GET",
        "mode": "cors",
        "credentials": "include"
    });
    const data = await response.json();
    return data.PartView;
}

async function getPart_HighDetail2(searchName) {
    var partId = getPredefinedIdByName(predefinedParts_Name_Id, searchName, "Part");
    return await getPart_HighDetail(partId);
}

let productAddQueue = Promise.resolve();
/**
 * Adds products one at a time, each once Corebridge has finished with whatever it was doing. On a quote that isn't saved yet, Corebridge sends the whole quote
 * to add a quick product, and then replaces it with the reply: a second product added in the meantime was lost.
 * @param {Function} add
 */
function queueProductAdd(add) {
    const result = productAddQueue.then(async () => {
        await waitForCorebridgeRequestsIdle({initialDelay: 0});
        noteNewProducts(); //so it knows which were here before
        return add();
    });
    productAddQueue = result.catch(() => { });
    return result;
}

function noteNewProducts() {
    runTickStep("newProductParts", () => NewProductParts.tick());
}

async function AddQuickProduct(name) {
    await queueProductAdd(async () => {
        const linkedId = getPredefinedIdByName(predefinedQuickProducts_Name_Id, name, "Quick product");
        const products = () => getCorebridgePageWindow().CurrentOrder.OrderProducts();
        const countBefore = products().length;
        const isLastEmpty = countBefore > 0 && !products()[countBefore - 1].Parts()?.length; //Corebridge puts the quick product in place of it
        pdp_search.AddPredefinedProductToOrder(parseInt(linkedId));

        await waitForCorebridgeIdle();
        if(products().length <= countBefore && !(isLastEmpty && products().at(-1).Parts()?.length)) {
            Toast.error("Corebridge didn't add '" + name.trim() + "'. Please try it again.", 8000, {position: "top-right"});
            throw new Error("Quick product '" + name + "' wasn't added");
        }
        noteNewProducts();
        console.log("successfully added quick product " + name);
        await sleep(sleepMS);
    });
}
async function AddBlankProduct() {
    await queueProductAdd(async () => {
        OrderStep2.CreateProduct({});

        await waitForCorebridgeIdle();
        noteNewProducts(); //while it's still blank
        console.log("successfully added blank product");
        await sleep(sleepMS);
    });
}
async function DeleteProduct(productNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;

    OrderStep2.Product_RemoveProduct(productContext);

    await waitForConfirmDialog();

    document.querySelector("#yesButton").click();

    await waitForCorebridgeIdle();
    console.log("successfully deleted product " + productNo);
    await sleep(sleepMS);
}
/**
 * Puts the quote's products in a new order. Corebridge's own drag takes a product out and puts it back, which redraws it and so opens everything
 * in it. This tells Knockout about the finished order once, and it then moves the products' existing elements, so whatever is open, closed,
 * collapsed or half typed stays that way.
 * @param {object[]} order every product's Knockout model @returns {boolean} true if anything moved
 */
function setProductOrder(order) {
    let page = getCorebridgePageWindow();
    let products = page.CurrentOrder.OrderProducts;
    let list = products();
    if(order.length !== list.length || !list.every(product => order.includes(product))) throw new Error("setProductOrder needs every product once");
    if(order.every((product, index) => product === list[index])) return false;

    //Corebridge has a hidden submit button in every part. The browser searches the whole form for each one that moves (see createButton in UI.js)
    let submitButtons = document.querySelectorAll("#orderProductBody input[type='submit']");
    submitButtons.forEach(button => {button.type = "button";});
    products.valueWillMutate();
    list.splice(0, list.length, ...order);
    products.valueHasMutated();
    submitButtons.forEach(button => {button.type = "submit";});
    //the numbers, which are also the order it's saved in: the first half of Corebridge's OrderProductsMoveEvent (the rest is for a redrawn product)
    page.ChangeRowIdentifierByArrayPosition(list, (item, lineItemOrder) => {item.LineItemOrder(lineItemOrder);});
    return true;
}
/** @param {number} currentIndex 0-based @param {number} newIndex 0-based @returns {boolean} true if it moved */
function reorderProduct(currentIndex, newIndex) {
    let order = [...getCorebridgePageWindow().CurrentOrder.OrderProducts()];
    order.splice(newIndex, 0, order.splice(currentIndex, 1)[0]);
    return setProductOrder(order);
}
/**
 * Moves a part to another place in its product, the same way. Corebridge's own checks still run first (it has rules about grouped parts, and says so).
 * @param {object} product its Knockout model @param {number} currentIndex 0-based @param {number} newIndex 0-based @returns {boolean} true if it moved
 */
function reorderPart(product, currentIndex, newIndex) {
    let page = getCorebridgePageWindow();
    let parts = product.Parts;
    let list = parts();
    let move = {item: list[currentIndex], sourceParent: parts, targetParent: parts, sourceIndex: currentIndex, targetIndex: newIndex, cancelDrop: false};
    product.PartsBeforeMoveEvent(move); //also pauses Corebridge's own watching of the list
    if(move.cancelDrop) {
        parts.PlaySubscription();
        return false;
    }
    parts.valueWillMutate();
    let part = list.splice(currentIndex, 1)[0];
    list.splice(newIndex, 0, part);
    parts.valueHasMutated();
    //the part numbers and the order they're saved in: the first half of Corebridge's PartsMoveEvent (the rest is for a redrawn part)
    page.ChangeRowIdentifierByArrayPosition(list, (item, lineItemOrder, major, minor) => {
        item.LineItemOrder(lineItemOrder);
        item.LineItemLabelMajor(major);
        if(page.HasValue(item.LineItemLabelMinor())) item.LineItemLabelMinor(minor);
    });
    parts.PlaySubscription();
    return true;
}
async function AddPart(name, productNo) {
    console.log("Add Part " + name);
    const initialPartCount = getNumPartsInProduct(productNo);
    var linkedId = getPredefinedIdByName(predefinedParts_Name_Id, name, "Part");
    var c = ko.contextFor(document.querySelector(Field.Product(productNo)));
    await withCorebridgeScrollToViewSuppressed(async () => {
        OrderStep2.SearchPartModal_PartSelectedHandler(linkedId, c.$data, null);

        await waitForCorebridgeIdle();

        //follows an idle wait (not an action), so it can check straight away
        await waitUntil(() => getNumPartsInProduct(productNo) > initialPartCount, {initialDelay: 0, timeout: 30000, label: "part '" + name + "' to appear in product " + productNo});

        console.log("successfully added part " + name + " to item " + productNo);
        await sleep(sleepMS);
    });
}
/** @param {{canUndo?: boolean}} [options] canUndo: a person deleted it, so Ctrl+Z puts it back (QuoteUndo) */
async function DeletePart(productNo, partNo, {canUndo = false} = {}) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var partList = productContext.Parts();
    var part = partList[partNo - 1];

    if(!canUndo) QuoteUndo.ignore(part);
    OrderStep2.ProductPart_RemovePart(part, productContext);

    await waitForConfirmDialog();

    document.querySelector("#yesButton").click();

    await waitForCorebridgeIdle();
    console.log("successfully removed part " + partNo);
    await sleep(sleepMS);
}
async function openPart(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    $('#partExpander_' + productNo + '_' + (partNo)).not('.partExpander.collapse').click();
    await sleep(100);
    $('#partExpander_' + productNo + '_' + (partNo) + ".collapse").show();

    await sleep(100);

    await waitForCorebridgeIdle();

    await sleep(200);

    part.ModeId(1);

    await sleep(200);

    part.ModeId(1);

    console.log("open part " + partNo);

    await sleep(sleepMS);
}
async function tickSelected(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.LinkedBtn(productNo, partNo)));
    productContext.$data.PartGroupSelected(value);
    console.log("ticked part " + partNo);
    //await sleep(sleepMS);
}
async function GroupParts(productNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    OrderStep2.Product_GroupOrderProductParts(productContext);
    console.log("grouped parts " + productNo);
    // await sleep(sleepMS);
}
async function setPartWidth(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];
    part.WidthNumeric(value);

    //bug:
    var secondaryField = document.querySelector(Field.WidthField(productNo, partNo));
    if(secondaryField) secondaryField.value = value;

    console.log("set width " + partNo);
    //await sleep(sleepMS);
}
async function setPartHeight(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo, partNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];
    part.HeightNumeric(value);

    //bug:
    var secondaryField = document.querySelector(Field.HeightField(productNo, partNo));
    if(secondaryField) secondaryField.value = value;

    console.log("set height " + partNo);
    //await sleep(sleepMS);
}
async function setPartQty(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    part.Quantity(value);
    console.log("set quantity " + partNo);
    //await sleep(sleepMS);
}
async function setPartBorderColour(productNo, partNo, value) {
    var partBorder = document.querySelector(Field.PartBorderField(productNo, partNo));
    partBorder.style.border = "5px solid " + value;
    //await sleep(sleepMS);
}
async function setProductQty(productNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.ProductQtyField(productNo))).$data;
    var productQtyItem = document.querySelector(Field.ProductQtyField(productNo));

    productContext.Qty(value);
    OrderStep2.Product_UpdateQuantityChange($(productQtyItem));

    await waitForCorebridgeIdle();

    console.log("set product quantity " + productNo);
    // await sleep(sleepMS);
    return productNo;
}
async function setProductName(productNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.ProductQtyField(productNo))).$data;

    productContext.Description(value);

    await waitForCorebridgeIdle();

    console.log("set product name " + productNo);
    //await sleep(sleepMS);
    return productNo;
}
async function setProductSummary(productNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;

    productContext.ProductSummary(value);
    console.log("set product summary " + productNo);
    await sleep(sleepMS);
    return productNo;
}
/** adds wording after what a product already says, and never takes any away (a menu dropped onto a product) */
async function appendProductSummary(productNo, html) {
    if(!html) return productNo;
    const existing = String(ko.contextFor(document.querySelector(Field.Product(productNo))).$data.ProductSummary() ?? "").trim();
    return setProductSummary(productNo, existing ? existing + "<br>" + html : html);
}
async function setPartMarkup(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.MarkupField(productNo, partNo)));

    productContext.$data.Value(value);
    console.log("set markup " + partNo + " to " + value);
    // await sleep(sleepMS);
    return partNo;
}
async function setPartMarkupEa(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.MarkupFieldEach(productNo, partNo)));

    productContext.$data.Value(value);
    console.log("set markup " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPartDescription(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    await sleep(sleepMS);
    console.log(productNo, partNo, value, partList);
    part.PartDescription(value);
    console.log("set part description " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
function setPartDescriptionDisabled(productNo, partNo, tf) {
    let product = document.querySelector(Field.Product(productNo));
    let partDescription = product.querySelectorAll(".txtPartDescription")[partNo - 1];

    partDescription.style.color = COLOUR.Blue;
    partDescription.disabled = tf;

}
async function setPartText(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    part.PartText(value);
    console.log("set part text " + partNo);
    // await sleep(sleepMS);
    return partNo;
}
async function setPartNotes(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    document.querySelector(Field.NotesField(productNo, partNo)).maxLength = 1000000;
    part.PartNotes(value);
    console.log("set part notes in " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
async function setPartVendorCostEa(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];
    part.VendorCost(value);
    console.log("set part vendor cost " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
async function setPartPriceEa(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PriceFieldEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set part price to " + partNo);
    // await sleep(sleepMS);
    return partNo;
}
async function setPartPrice(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PriceFieldTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set part price to " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
//ARTWORK
async function setArtworkTime(productNo, partNo, value) {
    var time = getMHD(value);

    ko.contextFor(Field.ArtworkTimeTotal(productNo, partNo)[0]).$data.Value(time[0]);
    ko.contextFor(Field.ArtworkTimeTotal(productNo, partNo)[1]).$data.Value(time[1]);
    ko.contextFor(Field.ArtworkTimeTotal(productNo, partNo)[2]).$data.Value(time[2]);

    console.log("set minutes " + partNo + " to " + time);
    // await sleep(sleepMS);
    return partNo;
}
async function setArtworkTimeEa(productNo, partNo, value) {
    var time = getMHD(value);

    ko.contextFor(Field.ArtworkTimeEach(productNo, partNo)[0]).$data.Value(time[0]);
    ko.contextFor(Field.ArtworkTimeEach(productNo, partNo)[1]).$data.Value(time[1]);
    ko.contextFor(Field.ArtworkTimeEach(productNo, partNo)[2]).$data.Value(time[2]);

    console.log("set minutes ea " + partNo + " to " + value);
    // await sleep(sleepMS);
    return partNo;
}
//PRODUCTION
async function setProductionTime(productNo, partNo, value) {
    var time = getMHD(value);

    ko.contextFor(Field.ProductionTime(productNo, partNo)[0]).$data.Value(time[0]);
    ko.contextFor(Field.ProductionTime(productNo, partNo)[1]).$data.Value(time[1]);
    ko.contextFor(Field.ProductionTime(productNo, partNo)[2]).$data.Value(time[2]);

    console.log("set minutes " + partNo + " to " + time);
    // await sleep(sleepMS);
    return partNo;
}
//INSTALL
async function setInstallTime(productNo, partNo, value) {
    var time = getMHD(value);
    var fields = Field.InstallTimeTotal(productNo, partNo);
    console.log(fields);

    ko.contextFor(fields[0]).$data.Value(time[0]);
    ko.contextFor(fields[1]).$data.Value(time[1]);
    ko.contextFor(fields[2]).$data.Value(time[2]);

    console.log("set install minutes " + partNo + " to " + time);
    // await sleep(sleepMS);
    return partNo;
}
async function setInstallTimeEa(productNo, partNo, value) {
    var time = getMHD(value);
    var fields = Field.InstallTimeEach(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(time[0]);
    ko.contextFor(fields[1]).$data.Value(time[1]);
    ko.contextFor(fields[2]).$data.Value(time[2]);

    console.log("set install ea minutes " + partNo + " to " + time);
    //await sleep(sleepMS);
    return partNo;
}
async function setInstallTimeMHD(productNo, partNo, minutes, hours, days) {
    var fields = Field.InstallTimeTotal(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(zeroIfNaN(parseFloat(minutes)));
    ko.contextFor(fields[1]).$data.Value(zeroIfNaN(parseFloat(hours)));
    ko.contextFor(fields[2]).$data.Value(zeroIfNaN(parseFloat(days)));

    console.log("set install minutes " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
async function setInstallTimeMHDEa(productNo, partNo, minutes, hours, days) {
    var fields = Field.InstallTimeEach(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(zeroIfNaN(parseFloat(minutes)));
    ko.contextFor(fields[1]).$data.Value(zeroIfNaN(parseFloat(hours)));
    ko.contextFor(fields[2]).$data.Value(zeroIfNaN(parseFloat(days)));

    console.log("set install ea minutes " + partNo);
    // await sleep(sleepMS);
    return partNo;
}
async function setInstallPartType(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.InstallTypeTotal(productNo, partNo)));

    productContext.$data.ListDataItemChangeValue(value);
    console.log("set install type of " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setInstallPartTypeEa(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.InstallTypeEach(productNo, partNo)));

    productContext.$data.ListDataItemChangeValue(value);
    console.log("set install type ea of " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setTravelTime(productNo, partNo, value) {
    var time = getMHD(value);
    var fields = Field.TravelTimeTotal(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(time[0]);
    ko.contextFor(fields[1]).$data.Value(time[1]);
    ko.contextFor(fields[2]).$data.Value(time[2]);

    console.log("set travel minutes " + partNo + " to " + time);
    //await sleep(sleepMS);
    return partNo;
}
async function setTravelTimeEa(productNo, partNo, value) {
    var time = getMHD(value);
    var fields = Field.TravelTimeEach(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(time[0]);
    ko.contextFor(fields[1]).$data.Value(time[1]);
    ko.contextFor(fields[2]).$data.Value(time[2]);

    console.log("set travel ea minutes " + partNo + " to " + time);
    //await sleep(sleepMS);
    return partNo;
}
async function setTravelTimeMHD(productNo, partNo, minutes, hours, days) {
    var fields = Field.TravelTimeTotal(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(zeroIfNaN(parseFloat(minutes)));
    ko.contextFor(fields[1]).$data.Value(zeroIfNaN(parseFloat(hours)));
    ko.contextFor(fields[2]).$data.Value(zeroIfNaN(parseFloat(days)));

    console.log("set travel minutes " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
async function setTravelTimeMHDEa(productNo, partNo, minutes, hours, days) {
    var fields = Field.TravelTimeEach(productNo, partNo);

    ko.contextFor(fields[0]).$data.Value(zeroIfNaN(parseFloat(minutes)));
    ko.contextFor(fields[1]).$data.Value(zeroIfNaN(parseFloat(hours)));
    ko.contextFor(fields[2]).$data.Value(zeroIfNaN(parseFloat(days)));

    console.log("set travel ea minutes " + partNo);
    //await sleep(sleepMS);
    return partNo;
}
async function setTravelType(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.TravelTypeTotal(productNo, partNo)));

    productContext.$data.ListDataItemChangeValue(value);
    console.log("set travel type of " + partNo + " to " + value);
    // await sleep(sleepMS);
    return partNo;
}
async function setTravelTypeEa(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.TravelTypeEach(productNo, partNo)));

    productContext.$data.ListDataItemChangeValue(value);
    console.log("set travel type ea of " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
/**
 * A pricing-template variable's input in a part, by the template's variable id.
 * The input's DOM id is "data_id_" + its Id: that is the template VariableId on a newly added part, but the saved value's own Id
 * once the quote has been saved and reloaded (e.g. data_id_611269 for Litres, VariableId 112). So match on the Knockout
 * VariableId too, not just the DOM id.
 */
function getPartTemplateVariableInput(productNo, partNo, variableId) {
    let partElement = document.querySelector("#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo));
    if(!partElement) return null;
    let inputs = partElement.querySelectorAll("[id^='data_id_']");
    for(let i = 0; i < inputs.length; i++) {
        if(inputs[i].id === "data_id_" + variableId) return inputs[i];
        let variable = ko.dataFor(inputs[i]);
        if(variable && variable.VariableId === variableId) return inputs[i];
    }
    return null;
}
/** Template variable 112 "Litres" (pricing template 103: [Part Rate] x [Total Quantity] x [Litres]), used by fuel and ink */
const TEMPLATE_VARIABLE_LITRES = 112;
//FUEL
/** "Fuel - Diesel 1L" pricing template ([Part Rate] x [Total Quantity] x [Litres]): sets the Litres variable */
async function setFuelLitres(productNo, partNo, value) {
    let litresField = getPartTemplateVariableInput(productNo, partNo, TEMPLATE_VARIABLE_LITRES);
    if(!litresField) throw new Error("Fuel Litres field (template variable " + TEMPLATE_VARIABLE_LITRES + ") not found in part " + partNo + " - has the fuel part's pricing template changed?");

    ko.contextFor(litresField).$data.Value(parseFloat(value));
    console.log("set fuel litres " + partNo + " to " + value);
    return partNo;
}
//INK
/** HP Latex ink part (DirectPrint): uses the same Litres pricing template as fuel ([Part Rate] x [Total Quantity] x [Litres]) */
async function setInkLitres(productNo, partNo, value) {
    let litresField = getPartTemplateVariableInput(productNo, partNo, TEMPLATE_VARIABLE_LITRES);
    if(!litresField) throw new Error("Ink Litres field (template variable " + TEMPLATE_VARIABLE_LITRES + ") not found in part " + partNo + " - does the ink part use the Litres pricing template (103)?");

    ko.contextFor(litresField).$data.Value(parseFloat(value));
    console.log("set ink litres " + partNo + " to " + value);
    return partNo;
}
//PAINT
async function setPaintLitresEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintLitresEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintLitresTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintLitresTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintColourMatchTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintColourMatchTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintColourMatchTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintColourMatchTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintNumberCoatsEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintNumberCoatsEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintNumberCoatsTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintNumberCoatsTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintSetupTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintSetupTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintSetupTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintSetupTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintFlashTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintFlashTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintFlashTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintFlashTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintSprayTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintSprayTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setPaintSprayTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.PaintSprayTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
//***********************************************************************//
//          newOrEdit: True if new part, false if edit
//          totalOrEach: True if total, false if each
//***********************************************************************//
async function q_AddPart_Painting(productNo, partNo, newOrEdit, totalOrEach = false, partQty, paintLitres, colourMatchTime, numberCoats, setupTime, flashTime, sprayTime, partDescription) {
    //if new
    if(newOrEdit) {
        await AddPart(totalOrEach ? "Painting - Valtspar 2Pac 2K" : "Painting - Valtspar 2Pac 2K (ea)", productNo);
        partNo++;
    }
    //if edit
    else {
        await openPart(productNo, partNo);
    }
    await setFields(totalOrEach);
    if(partQty) await setPartQty(productNo, partNo, partQty);
    if(partDescription) await setPartDescription(productNo, partNo, partDescription);
    await savePart(productNo, partNo);

    async function setFields(totalTF) {
        //if total
        if(totalTF) {
            await setPaintLitresTotal(productNo, partNo, paintLitres);
            await setPaintColourMatchTimeTotal(productNo, partNo, colourMatchTime);
            await setPaintNumberCoatsTotal(productNo, partNo, numberCoats);
            await setPaintSetupTimeTotal(productNo, partNo, setupTime);
            await setPaintFlashTimeTotal(productNo, partNo, flashTime);
            await setPaintSprayTimeTotal(productNo, partNo, sprayTime);
        }
        //if each
        else {
            await setPaintLitresEach(productNo, partNo, paintLitres);
            await setPaintColourMatchTimeEach(productNo, partNo, colourMatchTime);
            await setPaintNumberCoatsEach(productNo, partNo, numberCoats);
            await setPaintSetupTimeEach(productNo, partNo, setupTime);
            await setPaintFlashTimeEach(productNo, partNo, flashTime);
            await setPaintSprayTimeEach(productNo, partNo, sprayTime);
        }
    }

    return partNo;
}
//***********************************************************************//
//          newOrEdit: True if new part, false if edit
//          totalOrEach: True if total, false if each
//***********************************************************************//
async function q_AddPart_CostMarkup(productNo, partNo, newOrEdit, totalOrEach, partQty, partCost, partMarkup, partDescription) {
    //if new
    if(newOrEdit) {
        await AddPart(totalOrEach ? "Custom Item Cost-Markup (Total)" : "Custom Item Cost-Markup (Ea)", productNo);
        partNo++;
    }
    //if edit
    else {
        await openPart(productNo, partNo);
    }
    await setFields(totalOrEach);
    if(partQty) await setPartQty(productNo, partNo, partQty);
    if(partDescription) await setPartDescription(productNo, partNo, partDescription);
    await savePart(productNo, partNo);

    async function setFields(totalTF) {
        //if total
        if(totalTF) {
            await setPartVendorCostEa(productNo, partNo, partCost);
            await setPartMarkup(productNo, partNo, partMarkup);
        }
        //if each
        else {
            await setPartVendorCostEa(productNo, partNo, partCost);
            await setPartMarkupEa(productNo, partNo, partMarkup);
        }
    }

    return partNo;
}
//***********************************************************************//
//          newOrEdit: True if new part, false if edit
//          totalOrEach: True if total, false if each
//***********************************************************************//
async function q_AddPart_CostPrice(productNo, partNo, newOrEdit, totalOrEach, partQty, partCost, partPrice, partDescription) {
    //if new
    if(newOrEdit) {
        await AddPart(totalOrEach ? "Custom Item Cost-Price (Total)" : "Custom Item Cost-Price (Ea)", productNo);
        partNo++;
    }
    //if edit
    else {
        await openPart(productNo, partNo);
    }
    await setFields(totalOrEach);
    if(partQty) await setPartQty(productNo, partNo, partQty);
    if(partDescription) await setPartDescription(productNo, partNo, partDescription);
    await savePart(productNo, partNo);

    async function setFields(totalTF) {
        //if total
        if(totalTF) {
            await setPartVendorCostEa(productNo, partNo, partCost);
            await setPartPrice(productNo, partNo, partPrice);

        }
        //if each
        else {
            await setPartVendorCostEa(productNo, partNo, partCost);
            await setPartPriceEa(productNo, partNo, partPrice);
        }
    }

    return partNo;
}
//***********************************************************************//
//          newOrEdit: True if new part, false if edit
//***********************************************************************//
async function q_AddPart_DimensionWH(productNo, partNo, newOrEdit, partName, partQty, partWidth, partHeight, partDescription, partInnerText, tickSelectedTF, partInnerNotes) {
    //if new
    if(newOrEdit) {
        await AddPart(partName, productNo);
        partNo++;
    }
    //if edit
    else {
        await openPart(productNo, partNo);
    }
    if(partQty) await setPartQty(productNo, partNo, partQty);
    if(partWidth) await setPartWidth(productNo, partNo, partWidth);
    if(partHeight) await setPartHeight(productNo, partNo, partHeight);
    if(partDescription) await setPartDescription(productNo, partNo, partDescription);
    if(partInnerText) await setPartText(productNo, partNo, partInnerText);
    if(partInnerNotes) await setPartNotes(productNo, partNo, partInnerNotes);
    if(tickSelectedTF) await tickSelected(productNo, partNo, tickSelectedTF);
    await savePart(productNo, partNo);
    return partNo;
}
//***********************************************************************//
//          newOrEdit: True if new part, false if edit
//***********************************************************************//
async function q_AddPart_Dimensionless(productNo, partNo, newOrEdit, partName, partQty, partDescription, partInnerText, tickSelectedTF, partInnerNotes) {
    //if new
    if(newOrEdit) {
        await AddPart(partName, productNo);
        partNo++;
    }
    //if edit
    else {
        await openPart(productNo, partNo);
    }
    if(partQty) await setPartQty(productNo, partNo, partQty);
    if(partDescription) await setPartDescription(productNo, partNo, partDescription);
    if(partInnerText) await setPartText(productNo, partNo, partInnerText);
    if(partInnerNotes) await setPartNotes(productNo, partNo, partInnerNotes);
    if(tickSelectedTF) await tickSelected(productNo, partNo, tickSelectedTF);
    await savePart(productNo, partNo);
    return partNo;
}

//ROUTER
async function setRouterSetupTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterSetupTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterSetupTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterSetupTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("set paint litres " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterSetupOnceOff(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterSetupOnceOff(productNo, partNo)));

    productContext.$data.ValueDisplay(value);
    console.log("setRouterSetupOnceOff " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterRunTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterRunTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("setRouterRunTime " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterRunTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterRunTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("setRouterRunTime " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterPostJobTimeEach(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterPostJobTimeEach(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("setRouterPostJobTime " + partNo + " to " + value);
    //await sleep(sleepMS);
    return partNo;
}
async function setRouterPostJobTimeTotal(productNo, partNo, value) {
    var productContext = ko.contextFor(document.querySelector(Field.RouterPostJobTimeTotal(productNo, partNo)));

    productContext.$data.Value(parseFloat(value));
    console.log("setRouterPostJobTime " + partNo + " to " + value);
    // await sleep(sleepMS);
    return partNo;
}
//PARTS
async function switchPart(productNo, partNo, newPartName) {
    //was: $.grep(...) result was always truthy (an array), so the alert never showed and [0].value threw instead
    var linkedId = getPredefinedIdByName(predefinedParts_Name_Id, newPartName, "Part");
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();

    OrderStep2.SearchPartModal_SwitchPartEventClick(linkedId, productContext.$data, null, partList[partNo - 1]);

    await waitForCorebridgeIdle();
    console.log("successfully switched part " + newPartName + " on item " + partNo);
    await sleep(sleepMS);
    return partNo;
}
async function savePart(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo)));
    var partList = productContext.$data.Parts();
    var part = partList[partNo - 1];

    //qty/size/description setters can trigger Corebridge requests (e.g. repricing) that start a moment later - Corebridge won't save
    //the part while they run ("waiting for a process to finish to save part"), so wait for them first (default initialDelay covers the start-up gap)
    await waitForCorebridgeRequestsIdle();

    const stateBeforeSave = getPartSaveDiagnostics(part);
    part.SavePartEvent(part);

    await waitForCorebridgeIdle();
    logPartSaveDiagnostics(productNo, partNo, stateBeforeSave, getPartSaveDiagnostics(part));
    console.log("save part " + partNo);
    await sleep(sleepMS);
    return partNo;
}

/** Part fields that may show whether a save took (not yet verified on the live page - used for diagnostics only). */
function getPartSaveDiagnostics(part) {
    return {
        modeId: typeof part.ModeId === "function" ? part.ModeId() : undefined,
        productPartSaved: part.ProductPartSaved
    };
}

function logPartSaveDiagnostics(productNo, partNo, before, after) {
    if(before.modeId === after.modeId && before.productPartSaved === after.productPartSaved) {
        console.warn("[TamperScript savePart] product " + productNo + " part " + partNo + ": nothing changed after save - it may not have saved", {before, after, corebridgeRequestsInFlight: getCorebridgeRequestCount()});
    } else {
        console.debug("[TamperScript savePart] product " + productNo + " part " + partNo + " saved", {before, after});
    }
}
async function copyPart(currentProductNo, currentPartNo, newProductNo) {
    console.log(currentProductNo + " " + newProductNo);
    var currentProductContext = ko.contextFor(document.querySelector(Field.Product(currentProductNo))).$data;
    var currentPartContext = currentProductContext.Parts()[currentPartNo - 1];
    var currentPartContext_ParentObject = currentPartContext.GetParentObject();

    var newProductContext = ko.contextFor(document.querySelector(Field.Product(newProductNo))).$data;

    console.log(currentProductContext, currentPartContext, currentPartContext_ParentObject, newProductContext);

    $(Field.Product_ProvidesRealNo(currentProductNo) + ' .partExpander').not('.partExpander.collapse').click();
    $(Field.Product_ProvidesRealNo(currentProductNo) + ' .partExpander.collapse').show();
    //$(Field.Product_ProvidesRealNo(currentProductNo) + ' .partExpander.collapse').click();
    //$(Field.Product_ProvidesRealNo(currentProductNo) + ' .partExpander').not('.partExpander').show();
    await sleep(sleepMS);

    await waitForCorebridgeIdle();

    currentPartContext.SetParentObject(newProductContext);//is fix
    OrderStep2.ProductPart_ClonePartProcess(currentPartContext, newProductContext);
    currentPartContext.SetParentObject(currentPartContext_ParentObject);//is fix


    await waitForCorebridgeIdle();
    console.log("copy part from " + currentProductNo + "(" + getRealProductNo(currentProductNo) + ") to " + newProductNo + "(" + getRealProductNo(newProductNo) + ")");
    await sleep(sleepMS);
    return newProductNo;
}

function getRealProductNo(productNo) {
    var orderContext = ko.contextFor(document.querySelectorAll("div[id^='ord_prod_model_item_']")[productNo - 1]).$parent;
    var products = orderContext.OrderProducts();
    var realProductNo = products[productNo - 1].Index;
    return realProductNo;
}
function getProductIndexFromRealNo(productNo) {
    var items = document.querySelectorAll("div[id^='ord_prod_model_item_']");
    var ind = -1;
    items.forEach(function(item, index) {
        if(item.id == "ord_prod_model_item_" + productNo) ind = index + 1;
    });
    return ind;
}
function getRealPartNo(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var parts = productContext.Parts();
    var realPartNo = parts[partNo - 1].Index;
    return realPartNo;
}
function getPartIndexFromReal(productNo, realPartNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var parts = productContext.Parts();
    for(let i = 0; i < parts.length; i++) {
        if(parts[i].Index == realPartNo) return i + 1;
    }

    return realPartNo;
}
function getProductNames() {
    var arr = [];

    for(var n = 0; n < getNumProducts(); n++) {
        var productContext = ko.contextFor(document.querySelector(Field.ProductQtyField(n + 1))).$data;

        arr.push(productContext.Description());
    }
    return arr;
}
function getProductsWithName(name) {
    var products = getProductNames();
    var arr = [];
    for(var n = 0; n < products.length; n++) {
        if(products[n] == name) {
            arr.push(n + 1);
        }
    }
    return arr;
}
function getNumProducts() {
    var products = ko.contextFor(document.querySelector(".ord-prod-body")).$parent.OrderProducts();
    return products.length;
}
function getPartNamesInProduct(productNo) {
    let partNames = [];
    let domProduct = document.querySelector(Field.Product(productNo));


    let parts = domProduct.querySelectorAll(".txtPartDescription");

    for(let i = 0; i < parts.length; i++) {
        partNames.push(parts[i].value);
    }

    return partNames;
}

function getKoPartsInProduct(productNo) {
    let parts = [];
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;

    parts.push(productContext.Parts());
    return parts;
}


function getNumParts() {
    var products = ko.contextFor(document.querySelector(".ord-prod-body")).$parent.OrderProducts();
    var n = 0;
    for(var product = 0; product < products.length; product++) {
        n += products[product].Parts().length;
    }
    return n;
}
function getNumPartsInProduct(productNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    return productContext.Parts().length;
}
function getPartIntrinsicWidth(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var part = productContext.Parts()[partNo - 1];
    return parseFloat(part.Part.ParentWidth);
}
function getPartIntrinsicHeight(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var part = productContext.Parts()[partNo - 1];
    return parseFloat(part.Part.ParentHeight);
}
function getPartIntrinsicWeight(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var part = productContext.Parts()[partNo - 1];
    return parseFloat(part.Part.Weight);
}
function getPartIntrinsicThickness(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var part = productContext.Parts()[partNo - 1];
    return parseFloat(part.Part.Thickness);
}
function getPartIntrinsicColor(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var part = productContext.Parts()[partNo - 1];
    return part.Part.Color();
}

function getProductPrice(productNo) {
    var products = ko.contextFor(document.querySelector(".ord-prod-body")).$parent.OrderProducts();
    return products[productNo - 1].TotalPrice();
}

var loadingDivs;
function isLoading() {
    var a = false, b = false;

    loadingDivs = document.querySelectorAll("div[id^='ord_prod_model_item_']>div.loading");

    if(document.querySelector("body > div.upForLinks") != null) {
        if(document.querySelector("body > div.upForLinks").style.display == "block") a = true;
    }
    for(var i = 0; i < loadingDivs.length; i++) {
        if(loadingDivs[i].style.display == "block") b = true;
    }

    var isLoading = a || b;
    return isLoading;
}
function isSaveInProgress() {
    return OrderInitialize.OrderInformationAjaxInProcess;
}
function isConfirmingModalYesNoOpen() {
    if(document.querySelector("#simplemodal-container")) return true;
    return false;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/*
            WAITING ON COREBRIDGE
            One polling helper instead of copy-pasted setInterval loops. Every wait has a timeout, so a failed Corebridge request
            (spinner never clears, part never appears, confirm dialog never opens) rejects with a message instead of hanging the menu forever.
*/
const COREBRIDGE_WAIT_TIMEOUT_MS = 60000;

/**
 * Resolves once conditionFn() returns true; rejects (with a Toast) after the timeout.
 * @param {Function} conditionFn
 * @param {object} [options]
 * @param {number} [options.interval=sleepMS] ms between checks
 * @param {number} [options.initialDelay=interval] ms before the first check. Keep it > 0 straight after triggering a Corebridge action:
 *                 Corebridge may show its loading state asynchronously, so an immediate check could see "idle" before the request starts.
 * @param {number} [options.timeout=COREBRIDGE_WAIT_TIMEOUT_MS] use Infinity for no timeout
 * @param {string} [options.label] what is being waited for (used in the timeout message)
 * @param {boolean} [options.showToast=true] show a Toast on timeout
 */
function waitUntil(conditionFn, options = {}) {
    const interval = options.interval ?? sleepMS;
    const initialDelay = options.initialDelay ?? interval;
    const timeout = options.timeout ?? COREBRIDGE_WAIT_TIMEOUT_MS;
    const label = options.label || "condition";

    return new Promise((resolve, reject) => {
        const startTime = Date.now();
        let lastError = null;
        const check = () => {
            let conditionMet = false;
            try {
                conditionMet = conditionFn() === true;
            } catch(error) {
                //the DOM/KO can be mid re-render - treat as "not yet" and keep polling
                lastError = error;
            }
            if(conditionMet) {
                resolve();
                return;
            }
            if(Date.now() - startTime >= timeout) {
                const message = "Timed out after " + (timeout >= 1000 ? Math.round(timeout / 1000) + "s" : timeout + "ms") + " waiting for " + label + (lastError ? " (" + (lastError.message || lastError) + ")" : "");
                if(options.showToast !== false && typeof Toast !== "undefined") Toast.error(message, 0, {position: "top-right"});
                reject(new Error(message));
                return;
            }
            setTimeout(check, interval);
        };
        setTimeout(check, initialDelay);
    });
}

/** Resolves when Corebridge has no loading overlay and no order save in flight. @param {object} [options] same as waitUntil */
async function waitForCorebridgeIdle(options = {}) {
    await waitUntil(() => isLoading() == false && isSaveInProgress() == false, {label: "Corebridge to finish loading/saving", ...options});
    resetExecuted();
}

/** Number of the page's own jQuery AJAX requests in flight (Corebridge's repricing/part loading etc.). */
function getCorebridgeRequestCount() {
    try {
        const pageJQuery = getCorebridgePageWindow().jQuery;
        const active = pageJQuery && typeof pageJQuery.active === "number" ? pageJQuery.active : 0;
        return Math.max(0, active - (typeof BackgroundDraft !== "undefined" && BackgroundDraft.isSending ? 1 : 0)); //nothing has to wait for the draft
    } catch(error) {
        return 0;
    }
}

/**
 * Waits until Corebridge is idle AND none of its background requests are running.
 * Corebridge refuses to save a part ("waiting for a process to finish to save part") while e.g. the repricing request
 * fired by a qty/size change is still in flight - isLoading()/isSaveInProgress() don't see those requests.
 * Never rejects: after the timeout it logs a warning and continues (same as the old behaviour, which didn't wait at all).
 * @param {object} [options] same as waitUntil
 * @returns {Promise<boolean>} false if it timed out
 */
async function waitForCorebridgeRequestsIdle(options = {}) {
    //pause the background part preload, otherwise its requests would keep this waiting
    const canHold = typeof QuoteLoadAccelerator !== "undefined";
    if(canHold) QuoteLoadAccelerator.hold();
    try {
        await waitUntil(() => getCorebridgeRequestCount() === 0 && isLoading() == false && isSaveInProgress() == false, {label: "Corebridge background requests to finish", timeout: 10000, showToast: false, ...options});
        return true;
    } catch(error) {
        console.warn("[TamperScript] " + error.message + " - continuing anyway");
        return false;
    } finally {
        if(canHold) QuoteLoadAccelerator.release();
    }
}

/** Resolves when Corebridge's Yes/No confirm dialog is open. @param {object} [options] same as waitUntil */
function waitForConfirmDialog(options = {}) {
    return waitUntil(() => isConfirmingModalYesNoOpen(), {label: "the confirm dialog", timeout: 15000, ...options});
}

/**
 * Id of a predefined part/product by exact name. Throws (with a Toast) when the name isn't found, instead of a TypeError on [0].value.
 * @param {Array<{key: string, value: *}>} nameIdList e.g. predefinedParts_Name_Id
 * @param {string} name
 * @param {string} kindLabel e.g. "Part" - used in the message
 */
function getPredefinedIdByName(nameIdList, name, kindLabel) {
    let message = null;
    if(!Array.isArray(nameIdList) || nameIdList.length === 0) {
        message = "Corebridge's " + kindLabel.toLowerCase() + " list hasn't loaded yet - try again in a moment.";
    } else {
        const match = nameIdList.find(entry => entry.key === name);
        if(match) return match.value;
        //the same name with other spaces, dashes or capitals, as long as there's only one
        const plainName = text => text.toLowerCase().replace(/\s+/g, " ").replace(/\s*-\s*/g, "-").trim();
        const similar = nameIdList.filter(entry => plainName(entry.key || "") === plainName(name));
        if(similar.length === 1) return similar[0].value;
        message = kindLabel + " '" + name + "' wasn't found in Corebridge.";
    }
    if(typeof Toast !== "undefined") Toast.error(message, 8000, {position: "top-right"});
    throw new Error(message);
}

var Field = {
    Product: function(productNo) {
        return "#ord_prod_model_item_" + getRealProductNo(productNo);
    },
    Product_ProvidesRealNo: function(productNo) {
        return "#ord_prod_model_item_" + productNo;
    },
    LinkedBtn: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        return "#ord_prod_part_" + realProductNo + "_" + realPartNo;
    },
    WidthField: function(productNo, partNo) {
        return "#txtWidth_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + "_clone";
    },
    HeightField: function(productNo, partNo) {
        return "#txtHeight_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + "_clone";
    },
    NotesField: function(productNo, partNo) {
        return "#txtPartNotes_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo);
    },
    PartBorderField: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo);
    },
    PriceFieldTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_105";
    },
    PriceFieldEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_92";
    },
    ProductQtyField: function(productNo) {
        return "#productQuantity_" + getRealProductNo(productNo);
    },
    MarkupField: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_107";
    },
    MarkupFieldEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_96";
    },
    ArtworkTimeTotal: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        var fields = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo).querySelectorAll("input[id^='data_id_']");
        return [fields[0], fields[1], fields[2]];
    },
    ArtworkTimeEach: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        var fields = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo).querySelectorAll("input[id^='data_id_']");
        return [fields[0], fields[1], fields[2]];
    },
    ProductionTime: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        var fields = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo).querySelectorAll("input[id^='data_id_']");
        return [fields[0], fields[1], fields[2]];
    },
    //--------INSTALL-------//
    InstallTimeEach: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        var min = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_523");
        var hour = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_524");
        var day = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_525");
        return [min, hour, day];
    },
    InstallTimeTotal: function(productNo, partNo) {
        var realProductNo = getRealProductNo(productNo);
        var realPartNo = getRealPartNo(productNo, partNo);
        var min = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_532");
        var hour = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_533");
        var day = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_534");
        return [min, hour, day];
    },
    InstallTypeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #modifierDynamicDataView_" + getRealPartNo(productNo, partNo) + "_" + 1 + " #pnlInputPanel_List0 > select";//Find better solution rather than using first index.
    },
    InstallTypeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #modifierDynamicDataView_" + getRealPartNo(productNo, partNo) + "_" + 1 + " #pnlInputPanel_List0 > select";//Find better solution rather than using first index.
    },
    //--------TRAVEL-------//
    TravelTimeEach: function(productNo, partNo) {
        /* var realProductNo = getRealProductNo(productNo);
         var realPartNo = getRealPartNo(productNo, partNo);
         var min = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_509");
         var hour = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_510");
         var day = document.querySelector("#ord_prod_part_" + realProductNo + "_" + realPartNo + " #data_id_511");
         return [min, hour, day];*/

        let part = document.querySelector("#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo));
        let modifierName = "Travel IH (ea)";
        let modifierHeading = part.querySelectorAll(".divModifierHeaderWrapper");
        let foundModifierContainer = null;

        modifierHeading.forEach((element) => {
            if(element.children[0].innerText == modifierName) {
                return foundModifierContainer = element.nextElementSibling.nextElementSibling;
            }
        });

        if(foundModifierContainer != null) {
            let [min, hour, day] = foundModifierContainer.querySelectorAll("input[id^='data_id_']");
            return [min, hour, day];
        }

        return null;
    },
    TravelTimeTotal: function(productNo, partNo) {
        let part = document.querySelector("#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo));
        let modifierName = "Travel IH";
        let modifierHeading = part.querySelectorAll(".divModifierHeaderWrapper");
        let foundModifierContainer = null;

        modifierHeading.forEach((element) => {
            if(element.children[0].innerText == modifierName) {
                return foundModifierContainer = element.nextElementSibling.nextElementSibling;
            }
        });

        if(foundModifierContainer != null) {
            let [min, hour, day] = foundModifierContainer.querySelectorAll("input[id^='data_id_']");
            return [min, hour, day];
        }

        return null;
    },
    TravelTypeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #modifierDynamicDataView_" + getRealPartNo(productNo, partNo) + "_" + 2 + " #pnlInputPanel_List0 > select";//Find better solution rather than using first index.
    },
    TravelTypeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #modifierDynamicDataView_" + getRealPartNo(productNo, partNo) + "_" + 2 + " #pnlInputPanel_List0 > select";//Find better solution rather than using first index.
    },
    //--------PAINTING-------//
    PaintLitresEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_547";
    },
    PaintLitresTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_548";
    },
    PaintColourMatchTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_491";
    },
    PaintColourMatchTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_486";
    },
    PaintNumberCoatsEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_493";
    },
    PaintNumberCoatsTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_488";
    },
    PaintSetupTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_492";
    },
    PaintSetupTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_487";
    },
    PaintFlashTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_494";
    },
    PaintFlashTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_489";
    },
    PaintSprayTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_495";
    },
    PaintSprayTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_490";
    },
    //--------ROUTER CUTTING-------//
    RouterSetupTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_479";
    },
    RouterSetupTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_543";
    },
    RouterSetupOnceOff: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_546";
    },
    RouterRunTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_480";
    },
    RouterRunTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_544";
    },
    RouterPostJobTimeTotal: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_481";
    },
    RouterPostJobTimeEach: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " #data_id_545";
    }
};
var executed = false;
function resetExecuted() {
    executed = false;
}

const SET_FUNCTION_RETRY_DELAYS_MS = [200, 500, 1000, 2000, 5000, 5000, 5000];
const SET_FUNCTION_RETRY_ALERT_START_ATTEMPT = 4;
function showSetFunctionRetryToast(message, isPermanent = false) {
    if(typeof Toast !== "undefined" && Toast?.warn) {
        Toast.warn(message, isPermanent ? 0 : 2500, {position: "top-right"});
    } else {
        console.warn(message);
    }
}

function resolveNamedFunction(functionName) {
    try {
        if(typeof globalThis[functionName] === "function") {
            return globalThis[functionName];
        }
    } catch(error) { }

    try {
        const scopedFn = eval(functionName);
        if(typeof scopedFn === "function") return scopedFn;
    } catch(error) { }

    return null;
}

function assignNamedFunction(functionName, wrappedFn) {
    let assigned = false;
    try {
        if(typeof globalThis[functionName] === "function") {
            globalThis[functionName] = wrappedFn;
            assigned = true;
        }
    } catch(error) { }

    try {
        eval(functionName + " = wrappedFn");
        assigned = true;
    } catch(error) { }

    return assigned;
}

function wrapSetFunctionWithRetry(functionName) {
    const originalFn = resolveNamedFunction(functionName);
    if(typeof originalFn !== "function") return;
    if(originalFn.__isSetRetryWrapped) return;

    const wrappedFn = async function(...args) {
        let lastError = null;
        for(let attemptIndex = 0; attemptIndex < SET_FUNCTION_RETRY_DELAYS_MS.length; attemptIndex++) {
            const attemptNo = attemptIndex + 1;
            try {
                return await originalFn(...args);
            } catch(error) {
                lastError = error;
                const hasMoreAttempts = attemptIndex < SET_FUNCTION_RETRY_DELAYS_MS.length - 1;
                if(hasMoreAttempts) {
                    if(attemptNo >= SET_FUNCTION_RETRY_ALERT_START_ATTEMPT) {
                        showSetFunctionRetryToast(functionName + " failed (attempt " + attemptNo + "/" + SET_FUNCTION_RETRY_DELAYS_MS.length + "). Retrying...");
                    }
                    await sleep(SET_FUNCTION_RETRY_DELAYS_MS[attemptIndex]);
                    continue;
                }

                const finalErrorMessage = functionName + " failed after " + SET_FUNCTION_RETRY_DELAYS_MS.length + " attempts. " + (error?.message || error || "");
                showSetFunctionRetryToast(finalErrorMessage, true);
                throw error;
            }
        }
        throw lastError;
    };

    wrappedFn.__isSetRetryWrapped = true;
    wrappedFn.__originalSetFn = originalFn;
    assignNamedFunction(functionName, wrappedFn);
}

function initializeSetFunctionRetries() {
    const setFunctionNames = [
        "setPartWidth", "setPartHeight", "setPartQty", "setPartBorderColour", "setProductQty",
        "setProductName", "setProductSummary", "setPartMarkup", "setPartMarkupEa", "setPartDescription",
        "setPartText", "setPartNotes", "setPartVendorCostEa", "setPartPriceEa", "setPartPrice",
        "setArtworkTime", "setArtworkTimeEa", "setProductionTime", "setInstallTime", "setInstallTimeEa",
        "setInstallTimeMHD", "setInstallTimeMHDEa", "setInstallPartType", "setInstallPartTypeEa",
        "setTravelTime", "setTravelTimeEa", "setTravelTimeMHD", "setTravelTimeMHDEa", "setTravelType",
        "setTravelTypeEa", "setFuelLitres", "setInkLitres","setPaintLitresEach", "setPaintLitresTotal", "setPaintColourMatchTimeEach",
        "setPaintColourMatchTimeTotal", "setPaintNumberCoatsEach", "setPaintNumberCoatsTotal",
        "setPaintSetupTimeEach", "setPaintSetupTimeTotal", "setPaintFlashTimeEach", "setPaintFlashTimeTotal",
        "setPaintSprayTimeEach", "setPaintSprayTimeTotal", "setRouterSetupTimeEach", "setRouterSetupTimeTotal",
        "setRouterSetupOnceOff", "setRouterRunTimeEach", "setRouterRunTimeTotal", "setRouterPostJobTimeEach",
        "setRouterPostJobTimeTotal"
    ];

    for(let i = 0; i < setFunctionNames.length; i++) {
        wrapSetFunctionWithRetry(setFunctionNames[i]);
    }
}
initializeSetFunctionRetries();

/** Legacy name - prefer waitUntil(). No timeout (used for the SVG web worker, which can legitimately take a while on big files). */
async function LoopUntil(condition, intervalMS = 10) {
    const conditionFn = typeof condition == "function" ? () => condition() == true : () => false;
    await waitUntil(conditionFn, {interval: intervalMS, timeout: Infinity, label: "LoopUntil condition"});
}
