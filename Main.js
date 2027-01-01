var sleepMS = 50;
var menuXOffset = QUOTE_MENU_WIDTH;
var dayHours = 8;
var widthText;
var heightText;
var nameText;
var width;
var height;
var parts;
var products;
var partCost;
var partCostElement;
var partPrice;
var partPriceElement;
var productNumber;
var productTotalPrice;
var productTotalPricePostDiscounts;
var productTotalCost;
var partNumber;
var prevPartNumber;
var prevProductNumber;
var totalNumberOfProducts;
var productQty;
var partQty;
var quickSearchInputField;
var quickSearchContainer;
var totalOrderCost = 0;
var totalOrderPricePreGst = 0;
var totalOrderPriceIncGst = 0;
var totalOrderProfit = 0;
var totalOrderInstallCost = 0;
var totalOrderInstallPrice = 0;
var totalOrderInstallProfit = 0;
var installSummary;
var quoteSeconds_CurrentSession = 0;
var quoteSeconds_Stored = 0;
var quoteSeconds_Total = 0;
var saveReminder;
var quoteReorder;
let leftColumn;


(function() {
  "use strict";

  if(leaveUnfilledQuickEditPage()) return;
  installCorebridgeScrollToViewGuardFromMain();

  let head = document.head || document.documentElement;

  var script2 = document.createElement("script");
  script2.textContent = GM_getResourceText("GoogleScript");
  script2.async = true;
  script2.defer = true;
  head.appendChild(script2);


  var script = document.createElement("script");
  script.src = "https://maps.googleapis.com/maps/api/js?key=" + GOOGLE_MAP_API_KEY + "&loading=async&libraries=maps,places,marker&v=beta&callback=initMap";
  script.async = true;
  script.defer = true;
  head.appendChild(script);

  const myCss = GM_getResourceText("IMPORTED_CSS");
  GM_addStyle(myCss);
  document.documentElement.classList.add("ts-quotedark"); //turns on the "Dark quote page" section of Styles_Sales.css
  let quoteColours = new QuoteColours({css: myCss, onSave: savedStyles => keepDarkStylesForNextLoad(myCss + savedStyles)});
  keepDarkStylesForNextLoad(myCss + quoteColours.savedStyles);

  leftColumn = new LeftColumn();
  createCostAnalysisSummaryContainer();
  new QuoteLoadAccelerator();
  createTogglePartsContainer();
  createSummaryHelper();
  installSummary = new InstallSummary();
  saveReminder = new SaveReminder();
  quoteReorder = new QuoteReorder();
  installProductDiscountFields();
  DeleteHold.install();
  PartNameTip.install();
  new VersionBadge();
  initLHSMenu();
  init();
  updateErrors();
  createLog();
  hideLog();
  keyboardTick();

  setInterval(function() {
    tick();
  }, 800);
  setInterval(function() {
    tickSecond();
  }, 1000);
})();

/**
 * The Quick Edit extension (QuickEdit/extension) opens the edit page without the quote's id and fills it in. If the extension is off on this
 * PC, such an address opens as a blank estimate, so go to the quote's normal address instead.
 * @returns {boolean} true if the page is being left
 */
function leaveUnfilledQuickEditPage() {
  let quickIds = location.search.match(/&OrderId=&quickOrderId=(\d+)&quickLocationId=\d+/);
  let page = getCorebridgePageWindow();
  if(!quickIds || String(page.OrderProperties?.OrderId) === quickIds[1]) return false;
  page.onbeforeunload = null;
  location.replace(location.pathname + location.search.replace(quickIds[0], "&OrderId=" + quickIds[1]) + location.hash);
  return true;
}

/**
 * Saves the dark quote page's styling in the browser, so the Quick Edit extension (QuickEdit/extension/darkStart.js) can put it on before the
 * next page is drawn. Without that, Corebridge's light look shows until this script starts.
 */
function keepDarkStylesForNextLoad(css) {
  const STYLES_KEY = "quoteDarkStyles"; //also in darkStart.js
  document.getElementById("quoteDarkEarlyStyles")?.remove(); //the real ones are on now
  let start = css.indexOf("/* ===== Dark quote page");
  try {
    if(start < 0) localStorage.removeItem(STYLES_KEY);
    else if(localStorage.getItem(STYLES_KEY) !== css.slice(start)) localStorage.setItem(STYLES_KEY, css.slice(start));
  } catch(error) {
    console.warn("[TamperScript] The dark styling wasn't saved, so the next page will start light", error);
  }
}

async function init() {
  document.getElementById("ctl00_RibbonsTabs").style = "position:fixed;";
  document.getElementById("MainContent").style = "margin-top:" + (QUOTE_HEADER_HEIGHT - 3) + "px;";
  nextStepBtn = document.getElementById("btnGoToOrderStep2");
  nextStepBtn2 = document.getElementById("btnGoToOrderStep3");
  orderStep1Btn = document.getElementById("orderStep1Btn");
  orderStep2Btn = document.getElementById("orderStep2Btn");
  orderStep3Btn = document.getElementById("orderStep3Btn");

  let mapDiv = document.createElement("div");
  mapDiv.id = "map";
  document.getElementById("MainContent").appendChild(mapDiv);

  createPartCombinedPrice();
  addQuickFindProducts();
  await loadStartupData();
}

//The three independent startup requests run in parallel, but are processed (and their "loaded..." events fired) in the
//original order - e.g. the loadedPredefinedParts handler adds the OTHER INFORMATION quick product, so quick products must load first.
//Each step is isolated: one failed request no longer stops everything after it.
async function loadStartupData() {
  let quickProductsRequest = fetchPredefinedQuickProductsData();
  let partsRequest = fetchPredefinedPartsData();
  let modifiersRequest = fetchPredefinedModifiersData();
  //handled by the steps below - stops "unhandled rejection" noise while an earlier step is still running
  [quickProductsRequest, partsRequest, modifiersRequest].forEach(request => request.catch(() => { }));
  //saved lists are ready almost at once, but the menus also need the lookups that Async_Functions.js reads on the page's load event
  await waitForPageLoad();

  await runStartupStep("predefined quick products", () => loadPredefinedQuickProducts({dataPromise: quickProductsRequest}));
  let partsLoaded = await runStartupStep("predefined parts", () => loadPredefinedParts({dataPromise: partsRequest}));
  let modifiersLoaded = await runStartupStep("predefined modifiers", () => loadPredefinedModifiers({dataPromise: modifiersRequest}));
  if(modifiersLoaded) await runStartupStep("modifier details", () => loadModifiersData());
  if(partsLoaded) {
    await runStartupStep("RHS list", () => loadRHSList());
    await runStartupStep("baseplate list", () => loadBaseplateList());
  }
}

/** Resolves after the page's load event, and so after the load listeners added before this was called. */
function waitForPageLoad() {
  if(document.readyState === "complete") return new Promise(resolve => setTimeout(resolve, 0));
  return new Promise(resolve => window.addEventListener("load", () => setTimeout(resolve, 0), {once: true}));
}

/** @returns {Promise<boolean>} true if the step succeeded */
async function runStartupStep(name, stepFunction) {
  try {
    await stepFunction();
    return true;
  } catch(error) {
    console.error("[TamperScript startup] Failed to load " + name, error);
    if(typeof Toast !== "undefined") Toast.error("TamperScript couldn't load " + name + " from Corebridge - some menus may not work. Reload the page to retry.", 0, {position: "top-right"});
    return false;
  }
}

function tick() {
  if(ReorderDrag.isDragging) return; //the page and Corebridge's data are in different orders until the drop
  runTickStep("quoteReorder", () => quoteReorder.tick());
  runTickStep("newProductParts", () => NewProductParts.tick());
  runTickStep("quoteUndo", () => QuoteUndo.tick());
  runTickStep("quoteRestore", () => QuoteRestore.tick());
  runTickStep("partInfoTick", partInfoTick);
  runTickStep("costAnalysisSummaryTick", costAnalysisSummaryTick);
  runTickStep("summaryHelperTick", summaryHelperTick);
  runTickStep("installSummary.update", () => installSummary.update());
  runTickStep("leftColumnTick", () => leftColumn.tick());
  runTickStep("addressSearchTick", () => AddressSearch.tick());
  runTickStep("installDeliveryTick", () => InstallDelivery.tick());
  runTickStep("consoleTick", consoleTick);
  runTickStep("travelCoverageTick", () => MenuMap.coverageTick());
}

//Each tick step is isolated so one failure doesn't skip the others; each distinct error is logged once (not every 800ms).
const loggedTickErrors = new Set();
function runTickStep(name, stepFunction) {
  try {
    stepFunction();
  } catch(error) {
    let errorKey = name + ": " + (error && error.message);
    if(!loggedTickErrors.has(errorKey)) {
      loggedTickErrors.add(errorKey);
      console.error("[TamperScript tick] " + errorKey, error);
    }
  }
}


function tickSecond() {
  quoteSeconds_CurrentSession++;
}

const event_testing = new Event("testingEvent");

const quoteReviewEvent = new CustomEvent('quoteReview', {
  detail: {
    foo: 'test',
    value: 123
  },
  bubbles: true,
  cancelable: true
});

function keyboardTick() {
  $(document.body).keyup(function(e) {
    if(e.keyCode == KEYCODE.GRAVE_ACCENT_TILDE) {
      document.dispatchEvent(quoteReviewEvent);
      console.log("dispatched quoteReviewEvent");
    }
    if(e.keyCode == 188) {
      //var t = new ModalStandoffHelper("Standoff Helper", 100, null);
      //console.log(getProductPrice(1));
    }
  });
  $(document).keydown(function(e) {
    if(e.which == 81) {
      //window.dispatchEvent(event_testing);
    }
    if(e.which == 87) {
      //test3();
    }
    if(e.which == 69) {
      //test2();
    }
    if(e.which == 82) {
    }
  });
}

function installCorebridgeScrollToViewGuardFromMain() {
  if(typeof installCorebridgeScrollToViewGuard === "function") {
    installCorebridgeScrollToViewGuard();
  }
  else {
    console.warn("[CB ScrollGuard] installer was not available when Main.js started");
  }
}
