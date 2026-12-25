// ==UserScript==
// @name         Corebridge Quick Edit (test)
// @namespace    http://tampermonkey.net/
// @version      0.1
// @description  Opens the edit page without waiting for the server to read the whole quote first. Trial: QT-22168 only.
// @author       Tristan Cargill
// @match        https://sar10686.corebridge.net/SalesModule/Orders/Order.aspx*
// @match        https://sar10686.corebridge.net/SalesModule/Estimates/EditEstimate.aspx*
// @run-at       document-start
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/Monshi10x/TamperScript/features-2026-12-25/QuickEdit/QuickEdit.user.js
// @downloadURL  https://raw.githubusercontent.com/Monshi10x/TamperScript/features-2026-12-25/QuickEdit/QuickEdit.user.js
// ==/UserScript==

/*
                Quick Edit

  EditEstimate.aspx takes the server about 0.07s per part to send (8.6s for 121 parts), because it reads the whole quote first. The page
  it sends has none of that in it, only the quote's id and location: the parts and prices are downloaded once the page is open.
  Asked for without a quote id, the same page takes 0.5s. So this asks for it that way, and puts the id in as the page arrives, before any
  of Corebridge's code has run.

  Tested on QT-22168 (25 Dec 2026): the save requests are the same as the normal page's in all 93,266 values, apart from a random id
  Corebridge makes on every load and our own quote timer. If the id can't be put in, the normal page is opened instead.

  To stop using it, turn the script off in Tampermonkey: nothing else depends on it.
*/
(function() {
	"use strict";

	const TRIAL_ORDER_IDS = ["19391"]; //QT-22168 (customer: Testing). Every other quote opens the normal way
	const ORDER_ID_PARAMETER = "tamperOrderId";
	const LOCATION_ID_PARAMETER = "tamperLocationId";

	//setTimeout: Corebridge sets the Edit address in its own "page is ready" code, which runs after this listener
	if(/\/Orders\/Order\.aspx$/i.test(location.pathname)) document.addEventListener("DOMContentLoaded", () => setTimeout(pointEditButtonAtQuickPage, 0));
	else if(new URLSearchParams(location.search).has(ORDER_ID_PARAMETER)) fillInQuickPage();

	/** On the quote's summary page. Edit still does its own checks first (e.g. for someone else's changes), then goes to this address. */
	function pointEditButtonAtQuickPage() {
		let properties = window.OrderProperties;
		let orderId = String(properties?.OrderId ?? "");
		let locationId = document.getElementById("hfLocationId")?.value ?? "";
		let normalPath = properties?.EditProductWithWizardNavigateUrl;
		if(!TRIAL_ORDER_IDS.includes(orderId) || !properties.IsEstimate || !/^\d+$/.test(locationId) || typeof normalPath !== "string") return;

		let quickPath = normalPath.replace(new RegExp("([?&])OrderId=" + orderId + "&"), "$1");
		if(quickPath === normalPath) return; //not the address this was tested with
		properties.EditProductWithWizardNavigateUrl = quickPath + "&" + ORDER_ID_PARAMETER + "=" + orderId + "&" + LOCATION_ID_PARAMETER + "=" + locationId;
	}

	/** On the edit page, before any of it has arrived. */
	function fillInQuickPage() {
		let address = new URL(location.href);
		let orderId = address.searchParams.get(ORDER_ID_PARAMETER);
		let locationId = address.searchParams.get(LOCATION_ID_PARAMETER);
		//the normal page's address, exactly: Corebridge reads it, and reloading the page then opens the normal one
		let normalAddress = address.pathname + address.search
			.replace("&" + ORDER_ID_PARAMETER + "=" + orderId, "")
			.replace("&" + LOCATION_ID_PARAMETER + "=" + locationId, "")
			.replace(/([?&])Edit=1&/, "$1Edit=1&OrderId=" + orderId + "&");
		if(!TRIAL_ORDER_IDS.includes(orderId) || !/^\d+$/.test(locationId) || !normalAddress.includes("&OrderId=" + orderId + "&")) {
			location.replace(address.pathname + "?Edit=1&OrderId=" + encodeURIComponent(orderId));
			return;
		}
		history.replaceState(null, "", normalAddress);

		let settingsFilled = 0;
		let fill = element => {
			if(element.id === "hdnOrderId") element.value = orderId;
			else if(element.id === "hfLocationId") element.value = locationId;
			else if(element.id === "aspnetForm") element.setAttribute("action", "./EditEstimate.aspx" + location.search);
			else if(element.tagName === "SCRIPT" && !element.src) {
				//the browser waits for this observer before it runs a script that has just arrived
				let blankId = /\bOrderId\s*:\s*0\s*,/g;
				let count = (element.textContent.match(blankId) || []).length;
				if(count > 0) element.textContent = element.textContent.replace(blankId, "OrderId:" + orderId + ",");
				settingsFilled += count;
			}
		};
		let observer = new MutationObserver(changes => changes.forEach(change => change.addedNodes.forEach(node => {if(node.nodeType === Node.ELEMENT_NODE) fill(node);})));
		observer.observe(document, {childList: true, subtree: true});

		//registered first, so it runs before Corebridge sets the page up
		document.addEventListener("DOMContentLoaded", event => {
			observer.disconnect();
			let isFilled = settingsFilled === 1
				&& document.getElementById("hdnOrderId")?.value === orderId
				&& document.getElementById("hfLocationId")?.value === locationId;
			if(isFilled) showLabel();
			else openNormalPage(event, normalAddress);
		});
	}

	/** Without its id, this page would behave like a new quote. So Corebridge's code is never started, and nothing is left on it to click. */
	function openNormalPage(event, normalAddress) {
		console.warn("[Quick Edit] The quote's id couldn't be filled in - opening the normal page");
		event.stopImmediatePropagation();
		window.addEventListener("load", loadEvent => loadEvent.stopImmediatePropagation(), {capture: true});
		document.body.innerHTML = "<p style='margin:80px;font:16px Arial, sans-serif;color:white;'>Opening the quote the normal way\u2026</p>";
		location.replace(normalAddress);
	}

	function showLabel() {
		let label = document.createElement("div");
		label.textContent = "Quick Edit (test)";
		label.title = "This page was opened with the Quick Edit trial. Reload it to open it the normal way.";
		label.style.cssText = "position:fixed;left:170px;bottom:10px;z-index:2003;padding:4px 10px;border-radius:10px;background:#245bc2;color:white;font:600 12px/1.4 Arial, sans-serif;";
		document.body.appendChild(label);
	}
})();
