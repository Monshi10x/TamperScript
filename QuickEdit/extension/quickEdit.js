/*
                Quick Edit

  EditEstimate.aspx takes the server about 0.07s per part to send (8.6s for 121 parts), because it reads the whole quote first. The page
  it sends has none of that in it, only the quote's id and location: the parts and prices are downloaded once the page is open.
  Asked for without a quote id, the same page takes 0.5s. So this asks for it that way, and puts the id in as the page arrives, before any
  of Corebridge's code has run.

  The address stays as it is (OrderId empty, quickOrderId set), so refreshing the page is just as quick. An edit page that was opened the
  normal way gets that address too once it's open, or every refresh of it would go on taking the server 2-9s. If the extension is off, Main.js
  notices the unfilled page and goes to the normal address.

  It also asks for the quote's products and prices (Corebridge's first request) while the page is still arriving, and hands Corebridge the
  reply when it asks. The address of that request is learnt from the last edit page, and only used if it turns out to match exactly.

  Tested 25 Dec 2026: on QT-22168 the save requests were the same as the normal page's in all 98,782 values, apart from a random id Corebridge
  makes on every load and our own quote timer. On 19 recent estimates the page itself was the same once filled in. If the id can't be put
  in, the normal page is opened instead.

  Orders too, from 2 Jan 2027 (v2.14): EditOrder.aspx took 8.3s for INV-22170, and 0.6s without its id. Without one the server takes it for an
  estimate, so what an order has in its settings is put in as well (KINDS). They were the same on every order looked at, whatever its age.

  This is a small Chrome extension, not a Tampermonkey script, because it has to run before any of the page's own code. Tampermonkey
  started it after the page had already set itself up, every time (4 of 4 on the work PC, 25 Dec 2026), which opened a blank estimate.
  Chrome always runs an extension's "document_start" script first.

  To stop using it, turn it off at chrome://extensions: nothing else depends on it.
*/
(function() {
	"use strict";

	const ORDER_ID_PARAMETER = "quickOrderId";
	const LOCATION_ID_PARAMETER = "quickLocationId";
	const PRODUCTS_REQUEST_PATH = "/OrderEntryCustomer/GetInitialOneTimeFormFields";
	//The two edit pages are the same but for these settings. The server writes an estimate's when it isn't told which one it is
	const KINDS = {
		estimate: {page: "EditEstimate.aspx", type: "Estimate", settings: {Mode: '"EstimateEdit"', OrderType: '"Estimate"', SysOrderType: "3"}, requestKey: "quickEditProductsRequest"},
		order: {page: "EditOrder.aspx", type: "Order", settings: {Mode: '"OrderEdit"', OrderType: '"Order"', SysOrderType: "5"}, requestKey: "quickEditOrderProductsRequest"}
	};

	//the edit page that's being opened out of sight (editPreload.js). No other frame is any of our business
	const PRELOAD = window.top !== window && window.frameElement?.id === "tsEditPreload" ? window.frameElement : null;
	if(window.top !== window && !PRELOAD) return;

	//setTimeout: Corebridge sets the Edit address in its own "page is ready" code, which runs after this listener
	if(/\/Orders\/Order\.aspx$/i.test(location.pathname)) document.addEventListener("DOMContentLoaded", () => setTimeout(pointEditButtonAtQuickPage, 0));
	else if(new URLSearchParams(location.search).has(ORDER_ID_PARAMETER)) fillInQuickPage();
	else document.addEventListener("DOMContentLoaded", () => setTimeout(makeRefreshQuick, 0));

	/** @returns {object|undefined} which of KINDS this edit page is, by its address */
	function getKind() {
		return Object.values(KINDS).find(({page}) => location.pathname.toLowerCase().endsWith("/" + page.toLowerCase()));
	}

	/** On the quote's summary page. Edit still does its own checks first (e.g. for someone else's changes), then goes to this address. */
	function pointEditButtonAtQuickPage() {
		let properties = window.OrderProperties;
		let orderId = String(properties?.OrderId ?? "");
		let locationId = document.getElementById("hfLocationId")?.value ?? "";
		let normalPath = properties?.EditProductWithWizardNavigateUrl;
		if(typeof properties?.IsEstimate !== "boolean" || !/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(locationId) || typeof normalPath !== "string") return;

		//only the address this was tested with. The ids go where OrderId was, before the customer's name, because a name can hold # or &
		if(!properties.IsEstimate && properties.IsDraft !== false) return; //a draft hasn't been tested
		let {page} = properties.IsEstimate ? KINDS.estimate : KINDS.order;
		let normalStart = "/" + page + "?Edit=1&OrderId=" + orderId + "&";
		if(!normalPath.includes(normalStart)) return;
		properties.EditProductWithWizardNavigateUrl = normalPath.replace(normalStart, "/" + page + "?Edit=1&" + quickIds(orderId, locationId) + "&");
	}

	/** On an edit page that was opened the normal way (e.g. before the extension was on). It stays as it is: only the address changes, so the next refresh is quick. */
	function makeRefreshQuick() {
		let properties = window.OrderProperties;
		let orderId = String(properties?.OrderId ?? "");
		let locationId = document.getElementById("hfLocationId")?.value ?? "";
		let kind = getKind();
		if(!kind || properties?.Mode !== JSON.parse(kind.settings.Mode) || properties.OrderType !== kind.type || !/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(locationId)) return;

		//only the address this was tested with, not one that asks for something more (e.g. converting)
		let normalStart = "?Edit=1&OrderId=" + orderId + "&";
		if(!location.search.startsWith(normalStart)) return;
		if([...new URLSearchParams(location.search).keys()].slice(2).some(name => !/^(acctid|acctname)$/i.test(name))) return;
		history.replaceState(history.state, "", location.pathname + location.search.replace(normalStart, "?Edit=1&" + quickIds(orderId, locationId) + "&") + location.hash);
	}

	function quickIds(orderId, locationId) {
		return "OrderId=&" + ORDER_ID_PARAMETER + "=" + orderId + "&" + LOCATION_ID_PARAMETER + "=" + locationId;
	}

	/** On the edit page, before any of it has arrived. */
	function fillInQuickPage() {
		let address = new URL(location.href);
		let orderId = address.searchParams.get(ORDER_ID_PARAMETER);
		let locationId = address.searchParams.get(LOCATION_ID_PARAMETER);
		let normalAddress = address.pathname + address.search.replace("&" + quickIds(orderId, locationId) + "&", "&OrderId=" + orderId + "&") + address.hash;
		let kind = getKind();
		if(!kind || !/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(locationId) || !address.search.startsWith("?Edit=1&" + quickIds(orderId, locationId) + "&")) {
			location.replace(address.pathname + "?Edit=1&OrderId=" + encodeURIComponent(orderId));
			return;
		}
		//should never happen, but a page that has started without its id must not be left open
		if(document.readyState !== "loading" || document.scripts.length > 0) {
			window.onbeforeunload = null;
			openNormalPage(null, normalAddress);
			return;
		}

		let products = requestProductsEarly(kind, orderId, address.searchParams);
		let settingsFilled = 0;
		let fill = element => {
			if(element.id === "hdnOrderId") element.value = orderId;
			else if(element.id === "hfLocationId") element.value = locationId;
			else if(element.id === "aspnetForm") element.setAttribute("action", normalAddress.replace(address.pathname, "./" + kind.page));
			else if(element.tagName === "SCRIPT" && !element.src) {
				//the browser waits for this observer before it runs a script that has just arrived
				let blankId = /\bOrderId\s*:\s*0\s*,/g;
				let count = (element.textContent.match(blankId) || []).length;
				if(count === 0) return;
				let text = element.textContent.replace(blankId, "OrderId:" + orderId + ",");
				if(kind !== KINDS.estimate) for(let [name, value] of Object.entries(kind.settings)) {
					let blank = new RegExp("\\b" + name + "\\s*:\\s*" + KINDS.estimate.settings[name] + "\\s*,", "g");
					if((text.match(blank) || []).length !== 1) count = NaN; //not the page this was made for: the normal one is opened
					text = text.replace(blank, name + ": " + value + ",");
				}
				element.textContent = text;
				settingsFilled += count;
			}
		};
		let fillAll = (changes, fillOne) => changes.forEach(change => change.addedNodes.forEach(node => {if(node.nodeType === Node.ELEMENT_NODE) fillOne(node);}));
		let observer = new MutationObserver(changes => fillAll(changes, fill));
		observer.observe(document, {childList: true, subtree: true});

		//registered first, so it runs before Corebridge sets the page up
		document.addEventListener("DOMContentLoaded", event => {
			//the end of a page that arrives all at once may not have been looked at yet (v2.15). Its scripts have already run, though, so those can't be filled in any more
			fillAll(observer.takeRecords(), element => {if(element.tagName !== "SCRIPT") fill(element);});
			observer.disconnect();
			let isFilled = settingsFilled === 1
				&& document.getElementById("hdnOrderId")?.value === orderId
				&& document.getElementById("hfLocationId")?.value === locationId;
			if(!isFilled) {
				openNormalPage(event, normalAddress);
				return;
			}
			showLabel();
			watchProductsRequest(kind, products);
		});
	}

	/** Without its id, this page would behave like a new quote. So Corebridge's code is never started, and nothing is left on it to click. */
	function openNormalPage(event, normalAddress) {
		if(PRELOAD) PRELOAD.dataset.failed = "not filled in"; //editPreload.js takes it away, and Edit opens the page itself
		console.warn("[Quick Edit] The quote's id couldn't be filled in - opening the normal page");
		if(event) event.stopImmediatePropagation();
		document.addEventListener("DOMContentLoaded", readyEvent => readyEvent.stopImmediatePropagation(), {capture: true});
		window.addEventListener("load", loadEvent => loadEvent.stopImmediatePropagation(), {capture: true});
		if(document.body) document.body.innerHTML = "<p style='margin:80px;font:16px Arial, sans-serif;color:white;'>Opening the quote the normal way\u2026</p>";
		if(!PRELOAD) location.replace(normalAddress);
	}

	/** @returns {{url: string, reply: Promise<string>}|null} null the first time, when there's no address to go on */
	function requestProductsEarly(kind, orderId, parameters) {
		try {
			let template = localStorage.getItem(kind.requestKey);
			if(!template) return null;
			let values = {OrderId: orderId, Acctid: parameters.get("acctid") ?? "", Acctname: parameters.get("acctname") ?? ""};
			//encoded the way Corebridge's jQuery does it
			let url = template.replace(/([?&])(OrderId|Acctid|Acctname)=[^&]*/g, (match, start, name) => start + name + "=" + encodeURIComponent(values[name]).replace(/%20/g, "+"));
			return askForProducts(url);
		} catch(error) {
			return null;
		}
	}

	/** The reply is also what editPreload.js later compares with, to see if the quote has changed since */
	function askForProducts(url) {
		let products = {url, askedAt: performance.timeOrigin + performance.now(), text: null, reply: fetchText(url)};
		products.reply.then(text => {products.text = text;}, () => { }); //an error is dealt with if Corebridge asks for it
		if(PRELOAD) PRELOAD.tsProducts = products;
		return products;
	}

	async function fetchText(url) {
		let response = await fetch(url, {headers: {"accept": "application/json, text/javascript, */*; q=0.01", "x-requested-with": "XMLHttpRequest"}, credentials: "same-origin"});
		if(!response.ok) throw Object.assign(new Error("HTTP " + response.status), {status: response.status});
		return await response.text();
	}

	/**
	 * Gives Corebridge the early reply for its first request, if it's exactly the one we sent, and remembers the address for next time.
	 * Everything after that, including any error message, is Corebridge's own code.
	 */
	function watchProductsRequest(kind, products) {
		if(typeof window.jQuery?.ajaxTransport !== "function") return;
		let isSeen = false;
		window.jQuery.ajaxTransport("+*", options => {
			if(isSeen || String(options.type).toUpperCase() !== "GET" || !String(options.url).includes(PRODUCTS_REQUEST_PATH + "?")) return;
			isSeen = true;
			try {
				localStorage.setItem(kind.requestKey, options.url);
			} catch(error) {
				console.warn("[Quick Edit] The products request wasn't remembered", error);
			}
			if(products?.url !== options.url) {
				if(!PRELOAD) return; //jQuery sends it normally
				products = askForProducts(options.url);
			}

			let isAborted = false;
			return {
				send: (headers, complete) => {
					let finish = (status, statusText, text) => setTimeout(() => {if(!isAborted) complete(status, statusText, {text}, "Content-Type: application/json");}, 0);
					products.reply.catch(() => fetchText(products.url)).then(text => finish(200, "success", text), error => finish(error.status || 500, "error", ""));
				},
				abort: () => {isAborted = true;}
			};
		});
	}

	/** In Corebridge's header, beside our version badge (UI/VersionBadge.js), and the same shape. */
	function showLabel() {
		let label = document.createElement("div");
		label.id = "quickEditLabel";
		label.textContent = "Quick Edit";
		label.title = "This page was opened with the Quick Edit extension, without waiting for the server to read the whole quote first.";
		label.style.cssText = "font-size:12px;line-height:20px;padding:0px 10px;border-radius:10px;color:white;font-weight:bold;white-space:nowrap;cursor:default;font-family:Arial, sans-serif;background:#245bc2;";
		let header = document.getElementById("LogInfoDiv");
		label.style.cssText += header ? "float:right;margin:12px 12px 0px 0px;" : "position:fixed;top:12px;right:320px;z-index:2003;";
		(header || document.body).appendChild(label);
	}
})();
