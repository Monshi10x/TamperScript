/*
                Quick Edit

  EditEstimate.aspx takes the server about 0.07s per part to send (8.6s for 121 parts), because it reads the whole quote first. The page
  it sends has none of that in it, only the quote's id and location: the parts and prices are downloaded once the page is open.
  Asked for without a quote id, the same page takes 0.5s. So this asks for it that way, and puts the id in as the page arrives, before any
  of Corebridge's code has run.

  Tested 25 Dec 2026: on QT-22168 the save requests were the same as the normal page's in all 98,782 values, apart from a random id Corebridge
  makes on every load and our own quote timer. On 19 recent estimates the page itself was the same once filled in. If the id can't be put
  in, the normal page is opened instead. Estimates only: orders open the normal way.

  This is a small Chrome extension, not a Tampermonkey script, because it has to run before any of the page's own code. Tampermonkey
  started it after the page had already set itself up, every time (4 of 4 on the work PC, 25 Dec 2026), which opened a blank estimate.
  Chrome always runs an extension's "document_start" script first.

  To stop using it, turn it off at chrome://extensions: nothing else depends on it.
*/
(function() {
	"use strict";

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
		if(properties?.IsEstimate !== true || !/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(locationId) || typeof normalPath !== "string") return;

		//only the address this was tested with. The ids go where OrderId was, before the customer's name, because a name can hold # or &
		let normalStart = "/EditEstimate.aspx?Edit=1&OrderId=" + orderId + "&";
		if(!normalPath.includes(normalStart)) return;
		properties.EditProductWithWizardNavigateUrl = normalPath.replace(normalStart, "/EditEstimate.aspx?Edit=1&" + quickIds(orderId, locationId) + "&");
	}

	function quickIds(orderId, locationId) {
		return ORDER_ID_PARAMETER + "=" + orderId + "&" + LOCATION_ID_PARAMETER + "=" + locationId;
	}

	/** On the edit page, before any of it has arrived. */
	function fillInQuickPage() {
		let address = new URL(location.href);
		let orderId = address.searchParams.get(ORDER_ID_PARAMETER);
		let locationId = address.searchParams.get(LOCATION_ID_PARAMETER);
		//the normal page's address, exactly: Corebridge reads it, and reloading the page then opens the normal one
		let normalAddress = address.pathname + address.search.replace("&" + quickIds(orderId, locationId) + "&", "&OrderId=" + orderId + "&") + address.hash;
		if(!/^[1-9]\d*$/.test(orderId) || !/^[1-9]\d*$/.test(locationId) || !address.search.startsWith("?Edit=1&" + quickIds(orderId, locationId) + "&")) {
			location.replace(address.pathname + "?Edit=1&OrderId=" + encodeURIComponent(orderId));
			return;
		}
		history.replaceState(null, "", normalAddress);
		//should never happen, but a page that has started without its id must not be left open
		if(document.readyState !== "loading" || document.scripts.length > 0) {
			window.onbeforeunload = null;
			openNormalPage(null, normalAddress);
			return;
		}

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
		if(event) event.stopImmediatePropagation();
		document.addEventListener("DOMContentLoaded", readyEvent => readyEvent.stopImmediatePropagation(), {capture: true});
		window.addEventListener("load", loadEvent => loadEvent.stopImmediatePropagation(), {capture: true});
		if(document.body) document.body.innerHTML = "<p style='margin:80px;font:16px Arial, sans-serif;color:white;'>Opening the quote the normal way\u2026</p>";
		location.replace(normalAddress);
	}

	function showLabel() {
		let label = document.createElement("div");
		label.textContent = "Quick Edit";
		label.title = "This page was opened with Quick Edit. Reload it to open it the normal way.";
		label.style.cssText = "position:fixed;left:170px;bottom:10px;z-index:2003;padding:4px 10px;border-radius:10px;background:#245bc2;color:white;font:600 12px/1.4 Arial, sans-serif;";
		document.body.appendChild(label);
	}
})();
