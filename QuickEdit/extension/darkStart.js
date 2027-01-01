/*
                Dark from the start

  The dark quote page is Styles_Sales.css, which our Tampermonkey script adds once the page has loaded, so Corebridge's light look showed for
  a moment on every load. Main.js keeps a copy of that styling in the browser (localStorage), and this puts it on before anything is drawn.
  There's nothing to keep in step: the copy is replaced whenever the styling changes, and Main.js takes this one off again when it adds its own.
  Without a copy (the first load on a computer) nothing happens here, and the page goes dark as before.
  The pages in OWN_STYLES use the same copy, and each has its own part of it, under a class of its own. OrderHome.js does the same for Order.aspx, for a
  computer without this extension. The others only have this, so they stay light there.
*/
(function() {
	"use strict";

	const STYLES_KEY = "quoteDarkStyles"; //also in Main.js
	//the end of a page's address, in lower case, and the class its styling goes by (Styles_Sales.css). A new page also needs its address in manifest.json
	const OWN_STYLES = {
		"/orders/order.aspx": "ts-orderhome", //an estimate or an invoice
		"/orders/orderproduct.aspx": "ts-orderproduct", //one product of an order
		"/sales/dashboard": "ts-salesdashboard", //Sales Home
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
		"/myproducts/pdpeditor.aspx": "ts-pdpeditor" //a quick product, in a window of its own
	};

	let styles = null;
	try {
		styles = localStorage.getItem(STYLES_KEY);
	} catch(error) {
		return;
	}
	if(!styles) return;

	let path = location.pathname.toLowerCase().replace(/\/+$/, "");
	let ownClass = OWN_STYLES[Object.keys(OWN_STYLES).find(end => path.endsWith(end))];
	//a copy from before the page had its own styling would only do half of it
	if(ownClass && !styles.includes("." + ownClass)) return;

	let addStyles = () => {
		let element = document.createElement("style");
		element.id = "quoteDarkEarlyStyles";
		element.textContent = styles;
		document.documentElement.appendChild(element);
		document.documentElement.classList.add("ts-quotedark");
		if(ownClass) document.documentElement.classList.add(ownClass);
	};
	if(document.documentElement) addStyles();
	else new MutationObserver((changes, observer) => {
		if(!document.documentElement) return;
		observer.disconnect();
		addStyles();
	}).observe(document, {childList: true});
})();
