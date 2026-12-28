/*
                Dark from the start

  The dark quote page is Styles_Sales.css, which our Tampermonkey script adds once the page has loaded, so Corebridge's light look showed for
  a moment on every load. Main.js keeps a copy of that styling in the browser (localStorage), and this puts it on before anything is drawn.
  There's nothing to keep in step: the copy is replaced whenever the styling changes, and Main.js takes this one off again when it adds its own.
  Without a copy (the first load on a computer) nothing happens here, and the page goes dark as before.
  The page an estimate opens on (Order.aspx) uses the same copy. OrderHome.js does the same there, for a computer without this extension.
*/
(function() {
	"use strict";

	const STYLES_KEY = "quoteDarkStyles"; //also in Main.js

	let styles = null;
	try {
		styles = localStorage.getItem(STYLES_KEY);
	} catch(error) {
		return;
	}
	if(!styles) return;

	let addStyles = () => {
		let element = document.createElement("style");
		element.id = "quoteDarkEarlyStyles";
		element.textContent = styles;
		document.documentElement.appendChild(element);
		document.documentElement.classList.add("ts-quotedark");
	};
	//Order.aspx shows estimates and orders, and only estimates have the dark look. The page's title says which, and it arrives before anything is drawn
	if(location.pathname.toLowerCase().endsWith("/orders/order.aspx")) {
		if(!styles.includes(".ts-orderhome")) return; //a copy from before v10.844, which hasn't got this page's part
		let addToEstimate = () => {
			if(!document.title.trim().startsWith("Estimate")) return;
			addStyles();
			document.documentElement.classList.add("ts-orderhome");
		};
		let isKnown = () => document.title.trim() !== "" || document.body !== null;
		if(isKnown()) addToEstimate();
		else new MutationObserver((changes, observer) => {
			if(!isKnown()) return;
			observer.disconnect();
			addToEstimate();
		}).observe(document, {childList: true, subtree: true});
		return;
	}

	if(document.documentElement) addStyles();
	else new MutationObserver((changes, observer) => {
		if(!document.documentElement) return;
		observer.disconnect();
		addStyles();
	}).observe(document, {childList: true});
})();
