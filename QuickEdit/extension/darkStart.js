/*
                Dark from the start

  The dark quote page is Styles_Sales.css, which our Tampermonkey script adds once the page has loaded, so Corebridge's light look showed for
  a moment on every load. Main.js keeps a copy of that styling in the browser (localStorage), and this puts it on before anything is drawn.
  There's nothing to keep in step: the copy is replaced whenever the styling changes, and Main.js takes this one off again when it adds its own.
  Without a copy (the first load on a computer) nothing happens here, and the page goes dark as before.
  The page an estimate or an invoice opens on (Order.aspx) uses the same copy. OrderHome.js does the same there, for a computer without this extension.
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

	//the page an estimate or an invoice opens on has its own part of the styling, which a copy from before v10.844 hasn't got
	let isOrderPage = location.pathname.toLowerCase().endsWith("/orders/order.aspx");
	if(isOrderPage && !styles.includes(".ts-orderhome")) return;

	let addStyles = () => {
		let element = document.createElement("style");
		element.id = "quoteDarkEarlyStyles";
		element.textContent = styles;
		document.documentElement.appendChild(element);
		document.documentElement.classList.add("ts-quotedark");
		if(isOrderPage) document.documentElement.classList.add("ts-orderhome");
	};
	if(document.documentElement) addStyles();
	else new MutationObserver((changes, observer) => {
		if(!document.documentElement) return;
		observer.disconnect();
		addStyles();
	}).observe(document, {childList: true});
})();
