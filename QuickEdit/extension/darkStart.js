/*
                Dark from the start

  The dark quote page is Styles_Sales.css, which our Tampermonkey script adds once the page has loaded, so Corebridge's light look showed for
  a moment on every load. This puts the same styling on before anything is drawn. There are two copies of it, and the newer one is used:
  - darkStyles.js, in this folder, generated from Styles_Sales.css. It changes when the extension is reloaded.
  - the one Main.js saves in the browser (localStorage) each time a quote's edit page opens. It also has the colours picked in the Colours panel,
    which are used with either copy.
  Main.js takes this styling off again when it adds its own.
  The pages in OWN_STYLES use the same styling, and each has its own part of it, under a class of its own. OrderHome.js does the same for Order.aspx, for a
  computer without this extension. The others only have this, so they stay light there.
*/
(function() {
	"use strict";

	const STYLES_KEY = "quoteDarkStyles"; //also in Main.js
	//the end of a page's address, in lower case, and the class (or classes) its styling goes by (Styles_Sales.css). A new page also needs its address in manifest.json
	const OWN_STYLES = {
		"/orders/order.aspx": "ts-orderhome", //an estimate or an invoice
		"/orders/orderproduct.aspx": "ts-orderproduct", //one product of an order
		"/sales/dashboard": "ts-salesdashboard", //Sales Home
		"/designmodule/designhome.aspx": "ts-salesdashboard ts-designhome", //the same page with fewer tabs and another menu
		"/productionmodule/productionhome.aspx": "ts-salesdashboard ts-productionhome",
		"/accounts/accountsearch.aspx": "ts-search", //the three searches have the same layout
		"/estimates/estimatesearch.aspx": "ts-search",
		"/orders/ordersearch.aspx": "ts-search",
		"/accounts/account.aspx": "ts-account", //a customer
		"/sales/estimate-queue": "ts-queue", //the Queues menu has one layout
		"/sales/on-account-queue": "ts-queue",
		"/myjobs/estimatedesignneededqueue.aspx": "ts-queue",
		"/myjobs/salesreviewqueue.aspx": "ts-queue",
		"/myjobs/customeractionneededqueue.aspx": "ts-queue",
		"/myjobs/wipsalesqueue.aspx": "ts-queue",
		"/myjobs/schedulingsales.aspx": "ts-queue",
		"/myjobs/vendedqueue.aspx": "ts-queue",
		"/myjobs/multiaddressbuiltqueue.aspx": "ts-queue",
		"/myjobs/pastduequeue.aspx": "ts-queue",
		"/myjobs/allorderqueue.aspx": "ts-queue",
		"/myjobs/allorderproductqueue.aspx": "ts-queue",
		"/contacts/contactsearch.aspx": "ts-lists", //the CRM menu, and Products
		"/contacts/contactsqueue.aspx": "ts-lists",
		"/myproducts/predefinedproductssearch.aspx": "ts-lists",
		"/contacts/addcontact.aspx": "ts-addcontact",
		"/accounts/addaccount.aspx": "ts-addcontact", //a new customer: nearly the same form
		"/accounts/payments.aspx": "ts-payments",
		"/myproducts/pdpeditor.aspx": "ts-pdpeditor" //a quick product, in a window of its own
	};

	let saved = "";
	try {
		saved = localStorage.getItem(STYLES_KEY) || "";
	} catch(error) {} //blocked by the browser: this folder's copy will do
	let styles = getNewestStyles(globalThis.tsDarkStyles || "", saved);
	if(!styles) return;

	let path = location.pathname.toLowerCase().replace(/\/+$/, "");
	let ownClasses = (OWN_STYLES[Object.keys(OWN_STYLES).find(end => path.endsWith(end))] || "").split(" ").filter(Boolean);
	//styling from before the page had its own part would only do half of it
	if(ownClasses.some(name => !styles.includes("." + name))) return;
	//a quote's page hides buttons that our script replaces, so it only goes dark early where that script has run (it's what saves a copy)
	if(ownClasses.length === 0 && !saved) return;

	let addStyles = () => {
		let element = document.createElement("style");
		element.id = "quoteDarkEarlyStyles";
		element.textContent = styles;
		document.documentElement.appendChild(element);
		document.documentElement.classList.add("ts-quotedark", ...ownClasses);
	};
	if(document.documentElement) addStyles();
	else new MutationObserver((changes, observer) => {
		if(!document.documentElement) return;
		observer.disconnect();
		addStyles();
	}).observe(document, {childList: true});

	/** @returns {string} the newer of the two, with the colours picked on this computer */
	function getNewestStyles(own, saved) {
		if(getStamp(saved) >= getStamp(own)) return saved; //the same: the saved one may have a change that's still being worked on
		let colours = saved.match(/\n\.ts-quotedark \{ (?:--q-[\w-]+: #[0-9a-f]{6}; ?)+\}\n$/); //savedStyles in QuoteColours.js puts them last
		return own + (colours ? colours[0] : "");
	}

	/** When that copy of the styling last changed (ReplaceLocalWithGithub.js writes it). Older copies don't say, and count as oldest */
	function getStamp(text) {
		return (text.match(/\/\* dark styles of (\S+) \*\//) || ["", ""])[1];
	}
})();
