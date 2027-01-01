//The customer, contact and order pages have no userscript that runs AddressSearch. Their address windows come and go, so it looks for new ones now and then
AddressSearch.tick();
setInterval(() => AddressSearch.tick(), 800);
