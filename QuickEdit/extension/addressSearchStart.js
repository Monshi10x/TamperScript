//The customer and contact pages have no userscript to run AddressSearch. Their address windows come and go, so it looks for new ones now and then
AddressSearch.tick();
setInterval(() => AddressSearch.tick(), 800);
