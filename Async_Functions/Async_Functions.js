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
 */
async function loadPredefinedQuickProducts(options = {}) {
    predefinedQuickProducts_Name_Id = [];
    var resultStr;
    var resultObj;
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedQuickProductsData());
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
    document.dispatchEvent(event_loadedPredefinedQuickProducts);
}

async function fetchPredefinedQuickProductsData() {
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
/** @param {object} [options] @param {Promise<object>} [options.dataPromise] already-started fetchPredefinedPartsData() */
async function loadPredefinedParts(options = {}) {
    predefinedParts_Name_Id = [];
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedPartsData());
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
    document.dispatchEvent(event_loadedPredefinedParts);
}

async function fetchPredefinedPartsData() {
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
        "body": "{\"partGroupId\":0,\"partCategoryId\":0,\"txSearch\":\"\",\"pageIndex\":1,\"useGetAllParts\":false}",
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
    predefinedModifiers_Name_Id = [];
    var resultObj_num;
    const data = await (options.dataPromise || fetchPredefinedModifiersData());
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

async function fetchPredefinedModifiersData() {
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
async function loadModifiersData() {
    console.log(predefinedModifiers_Name_Id);
    let promises = [];
    for(let i = 0; i < predefinedModifiers_Name_Id.length; i++) {
        promises.push(getModifierData(predefinedModifiers_Name_Id[i].Id));
        //const data = await response.json(); console.log(data)
    }

    //allSettled: one failed modifier request no longer throws away all the others
    let results = await Promise.allSettled(promises);
    let data = [];
    let failedCount = 0;
    for(let i = 0; i < results.length; i++) {
        if(results[i].status === "fulfilled" && results[i].value && results[i].value.Modifier) data.push(results[i].value);
        else failedCount++;
    }
    if(failedCount > 0) console.warn("[TamperScript] " + failedCount + " of " + results.length + " modifier requests failed", results.filter(r => r.status === "rejected").map(r => r.reason));
    console.log(data);
    for(let i = 0; i < data.length; i++) {
        modifiersData.push(data[i].Modifier);
    }

    console.log("%cPREDEFINED MODIFIERS -> DATA", 'background: blue; color: white');
    console.log(modifiersData);
    document.dispatchEvent(event_loadedPredefinedModifiers);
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
async function loadRHSList() {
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
    RHSList.push(RHS_Steel);
    RHSList.push(BlueSteel);
    RHSList.push(RHS_Aluminium);
    RHSList.push(StainlessSteel);
    console.log("%cRHS PARTS", 'background: blue; color: white');
    console.log(RHSList);
    document.dispatchEvent(event_loadedRHSList);
}

var BaseplateList = [];
async function loadBaseplateList() {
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
    BaseplateList.push(Baseplate_Steel);
    BaseplateList.push(BlueSteel);
    BaseplateList.push(Baseplate_Aluminium);
    BaseplateList.push(StainlessSteel);
    console.log("%cBASEPLATE PARTS", 'background: blue; color: white');
    console.log(BaseplateList);
    document.dispatchEvent(event_loadedBaseplateList);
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

document.addEventListener("loadedPredefinedParts", (event) => {
    var productNameElements = document.querySelectorAll("input[id^='productDescription']");
    let isAdded = false;
    for(let i = 0; i < productNameElements.length; i++) {
        if(productNameElements[i].value.includes("OTHER INFORMATION")) isAdded = true;
    }
    async function f() {
        await AddQuickProduct(" OTHER INFORMATION - Standard");
    }

    if(!isAdded) f();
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

async function AddQuickProduct(name) {
    var linkedId = getPredefinedIdByName(predefinedQuickProducts_Name_Id, name, "Quick product");
    pdp_search.AddPredefinedProductToOrder(parseInt(linkedId));

    await waitForCorebridgeIdle();
    console.log("successfully added quick product " + name);
    await sleep(sleepMS);
}
async function AddBlankProduct() {
    OrderStep2.CreateProduct({});

    await waitForCorebridgeIdle();
    console.log("successfully added blank product");
    await sleep(sleepMS);
}
async function DeleteProduct(productNo) {
    var productContext = ko.contextFor(document.querySelector(Field.ProductQtyField(productNo))).$data;

    OrderStep2.Product_RemoveProduct(productContext);

    await waitForConfirmDialog();

    document.querySelector("#yesButton").click();

    await waitForCorebridgeIdle();
    console.log("successfully deleted product " + productNo);
    await sleep(sleepMS);
}
async function MoveProduct(currentIndex, newIndex) {
    console.log(currentIndex + " " + newIndex);
    var listProducts = document.getElementsByClassName("ord-prod-model-item");
    var products = ko.contextFor(document.querySelector(".ord-prod-body")).$parent.OrderProducts();
    var order = ko.contextFor(document.querySelector(".ord-prod-body")).$parent;
    var table = document.getElementsByClassName("product-finalize-item step3-product-duedate-div");

    var orderProductBody = document.querySelector("#orderProductBody");

    var element = products[currentIndex];

    newIndex = clamp(newIndex, 0, getNumProducts() - 1);

    products.splice(currentIndex, 1);
    products.splice(newIndex, 0, element);

    //insertBefore
    if(newIndex < currentIndex) {
        orderProductBody.insertBefore(listProducts[currentIndex], listProducts[newIndex]);
        //productSummaryWrapper.insertBefore(productSummaryWrapperRow, table[newIndex]);
        //productSummaryWrapper.insertBefore(brAfter, table[newIndex].nextSibling);
    }
    //insertAfter
    else {
        if(listProducts[newIndex].nextSibling == null) {
            orderProductBody.appendChild(listProducts[currentIndex]);
            //productSummaryWrapper.appendChild(productSummaryWrapperRow);
            //productSummaryWrapper.appendChild(brAfter);
        } else {
            orderProductBody.insertBefore(listProducts[currentIndex], listProducts[newIndex].nextSibling);
            //productSummaryWrapper.insertBefore(productSummaryWrapperRow, table[newIndex].nextSibling);
            //productSummaryWrapper.insertBefore(brAfter, table[newIndex]);
        }
    }

    products = ko.contextFor(document.querySelector(".ord-prod-body")).$parent.OrderProducts();
    listProducts = document.getElementsByClassName("ord-prod-model-item");

    $(products[newIndex].LineItemOrder(newIndex + 1)).change();

    order.OrderProductsMoveEvent({
        item: products[newIndex], sourceIndex: newIndex, sourceParentNode: document.querySelector("div#orderProductBody.ko_container.ui-sortable"), targetIndex: 1, cancelDrop: false
    });

    await AddBlankProduct();
    await DeleteProduct(getNumProducts());
    Toast.notify("Move Successful", 3000, {position: "top-right"});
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
async function DeletePart(productNo, partNo) {
    var productContext = ko.contextFor(document.querySelector(Field.Product(productNo))).$data;
    var partList = productContext.Parts();
    var part = partList[partNo - 1];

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
        return pageJQuery && typeof pageJQuery.active === "number" ? pageJQuery.active : 0;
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
    try {
        await waitUntil(() => getCorebridgeRequestCount() === 0 && isLoading() == false && isSaveInProgress() == false, {label: "Corebridge background requests to finish", timeout: 10000, showToast: false, ...options});
        return true;
    } catch(error) {
        console.warn("[TamperScript] " + error.message + " - continuing anyway");
        return false;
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
    EditPartBtn: function(productNo, partNo) {
        return "#lbEditPart_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo);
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
    NameField: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div.ord-prod-part-header > span:nth-child(6) > input";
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
    PartQtyField: function(productNo, partNo) {
        return "#txtQuantity_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo);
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
    LinkedToGroupTickbox: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div.ord-prod-part-header > span:nth-child(5) > input[type=checkbox]";
    },
    GroupBtn: function(productNo, partNo) {
        return "#ord-prod-model-content_" + getRealProductNo(productNo) + " > div.ord-prod-header > div:nth-child(2) > span:nth-child(1) > a";
    },
    UnGroupBtn: function(productNo, partNo) {
        return "#ord_prod_part_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div.ord-prod-part-header > span:nth-child(6) > a";
    },
    SwitchPartBtn: function(productNo, partNo) {
        return "#hlSwitchPart_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo);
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
    },
    //--------SAVE PART-------//
    SavePartBtn: function(productNo, partNo) {
        return "#pnlEditModePanel_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div:nth-child(4) > a";
    },
    SavePartBtn_Closed: function(productNo, partNo) {
        if(document.querySelector("#lbEditPart_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo)).style.display != "none") return true;
        else return false;
    },
    QuickProductSearchField: function(productNo, partNo) {
        return "#txSearch";
    },
    AddQuickProductBtn: function(productNo, partNo) {
        return "#hlAddQuickProduct";
    },
    AddQuickProduct_Closed: function(productNo, partNo) {
        if(document.querySelector("#divPredefinedProductsSearchModal").style.display != "block") return true;//is closed;
        else return false;//not closed
    },
    QuickProductSearchFirstItem: function(productNo, partNo) {
        return "#PredefinedProducts > tbody > tr > td.sorting_1";
    },
    //---------ADD PART---------//
    AddPartBtn: function(productNo, partNo) {
        return "#ord-prod-model-content_" + getRealProductNo(productNo) + " > div.ord-prod-footer > div.lbAdd > #lnkAddPart";
    },
    AddPartBtn_Visible: function(productNo, partNo) {
        if(document.querySelector("#ord-prod-model-content_" + getRealProductNo(productNo) + " > div.ord-prod-header > div:nth-child(2) > span:nth-child(1) > a") != null) return true;//is visible
        else return false;//not visible
    },
    AddPartSearchField: function(productNo, partNo) {
        return "#tblPartSearch_filter > label > input[type=text]";
    },
    AddPartSearchFirstItem: function(productNo, partNo) {
        return "#tblPartSearch_loadedParts > tr:nth-child(1) > td.sorting_1";
    },
    AddPart_Closed: function(productNo, partNo) {
        if(document.querySelector("#modalPartSearch").style.display != "block") return true;//is closed;
        else return false;//not closed
    },
    //----------MODIFIERS----------//
    AddModifierBtn: function(productNo, partNo) {
        return "#pnlEditModePanel_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div:nth-child(5) > a";
    },
    AddModifierBtn_Visible: function(productNo, partNo) {
        if(document.querySelector("#pnlEditModePanel_" + getRealProductNo(productNo) + "_" + getRealPartNo(productNo, partNo) + " > div:nth-child(5) > a") != null) return true;//is visible
        else return false;//not visible
    },
    AddModifierSearchField: function(productNo, partNo) {
        return "#modalSelectAdditionalModifier > div.modalSectionBg > div:nth-child(8) > input";
    },
    AddModifierSearchFirstItem: function(productNo, partNo) {
        return "body > ul:nth-child(33) > li > a";
    },

};
function modalsOpen() {
    var a = document.querySelector("#modalPartSearch").style.display == "block";
    var b = document.querySelector("#divPredefinedProductsSearchModal").style.display == "block";
    var c = document.querySelector("#modalPartSearch").style.display == "block";

    if(a == true || b == true || c == true) return true;
    else return false;
}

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
        "setTravelTypeEa", "setPaintLitresEach", "setPaintLitresTotal", "setPaintColourMatchTimeEach",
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
