
/*
                            
        DESIGN BOARD        
*/
async function getDesignJobs() {


      const response = await fetch("https://sar10686.corebridge.net/SalesModule/Orders/OrderProduct.asmx/GetOrderProductQueueEntriesPaged", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Google Chrome\";v=\"147\", \"Not.A/Brand\";v=\"8\", \"Chromium\";v=\"147\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "body": "{\"sEcho\":2,\"iColumns\":21,\"sColumns\":\"\",\"iDisplayStart\":0,\"iDisplayLength\":1000,\"iSortCol_0\":2,\"sSortDir_0\":\"asc\",\"viewType\":\"design\",\"queueType\":\"design_wip\",\"txSearch\":\"\",\"pageIndex\":1,\"arrQueueFilters\":[null,\"\",null,\"\",\"\",\"\",null,\"\",null,null,\"\",\"\",null,null]}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      console.log(data);
      return data.d.QueueEntries;
}

async function getProductionJobs() {
      const response = await fetch("https://sar10686.corebridge.net/SalesModule/Orders/OrderProduct.asmx/GetOrderProductQueueEntriesPaged", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Chromium\";v=\"128\", \"Not;A=Brand\";v=\"24\", \"Google Chrome\";v=\"128\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/ProductionModule/WipQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"sEcho\":2,\"iColumns\":21,\"sColumns\":\"\",\"iDisplayStart\":0,\"iDisplayLength\":500,\"iSortCol_0\":6,\"sSortDir_0\":\"asc\",\"viewType\":\"production\",\"queueType\":\"production_wip\",\"txSearch\":\"\",\"pageIndex\":1,\"arrQueueFilters\":[null,\"\",null,\"\",\"\",\"\",\"\",\"\",null,null,\"\",\"\",null,null]}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });;
      const data = await response.json();
      console.log(data);
      return data.d.QueueEntries;
}

async function getAwaitingApprovalJobs() {
      const response = await fetch("https://sar10686.corebridge.net/SalesModule/Orders/OrderProduct.asmx/GetOrderProductQueueEntriesPaged", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Chromium\";v=\"124\", \"Google Chrome\";v=\"124\", \"Not-A.Brand\";v=\"99\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignAwaitingApproval.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"sEcho\":2,\"iColumns\":21,\"sColumns\":\"\",\"iDisplayStart\":0,\"iDisplayLength\":500,\"iSortCol_0\":6,\"sSortDir_0\":\"asc\",\"viewType\":\"design\",\"queueType\":\"design_awaiting_approval\",\"txSearch\":\"\",\"pageIndex\":1,\"arrQueueFilters\":[null,\"\",null,\"\",\"\",\"\",null,\"\",null,null,\"\",\"\",null,null]}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      console.log(data);
      return data.d.QueueEntries;
}

async function getOrderData(CB_OrderID, CB_AccountID) {
      console.log(CB_OrderID, CB_AccountID);
      const response = await fetch("https://sar10686.corebridge.net/Api/OrderViewBase/GetOrderProductsView", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "sec-ch-ua": "\"Chromium\";v=\"116\", \"Not)A;Brand\";v=\"24\", \"Google Chrome\";v=\"116\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignOrderView.aspx?OrderId=" + CB_OrderID + "",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"OrderId\":\"" + CB_OrderID + "\",\"OrderAccountId\":" + CB_AccountID + "}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      return data;
}

async function getOrderData_QuoteLevel(CB_OrderID, CB_AccountID, CB_AccountName) {
      let accN1 = CB_AccountName.split(" ").join("+");
      let accN2 = CB_AccountName.split(" ").join("%20");


      const response = await fetch("https://sar10686.corebridge.net/Api/OrderEntryCustomer/GetInitialOneTimeFormFields?OrderType=Order&IsEditMode=true&UseTheLatestProductSetupfee=true&MeasurementUnit=2&OrderIdentifier=00000000-0000-0000-0000-000000000000&OrderMode=OrderEdit&PdpIds=&Convert=&OrderId=" + CB_OrderID + "&Acctid=" + CB_AccountID + "&Acctname=" + accN1 + "&PartId=&TxtPricingTierValue=&UseLite=false&LoadAll=false&LatestProdSetupFee=false", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=utf-8",
                  "sec-ch-ua": "\"Google Chrome\";v=\"123\", \"Not:A-Brand\";v=\"8\", \"Chromium\";v=\"123\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/SalesModule/Orders/EditOrder.aspx?Edit=1&OrderId=" + CB_OrderID + "&acctid=" + CB_AccountID + "&acctname=" + accN2 + '',
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": null,
            "method": "GET",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      return data;
}

/**
 * 
 * @param {*} orderProductId 
 * @param {*} noteTypeID -> Sales=1, Design=2, Production=3, Customer=4, Vendor=5
 * @returns 
 */
async function getProductNotes(orderProductId, noteTypeID) {
      const response = await fetch("https://sar10686.corebridge.net/Api/OrderProduct/GetProductNotesView?orderProductId=" + orderProductId + "&noteTypeId=" + noteTypeID + "&isPdpEdit=false", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=utf-8",
                  "sec-ch-ua": "\"Google Chrome\";v=\"123\", \"Not:A-Brand\";v=\"8\", \"Chromium\";v=\"123\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": null,
            "method": "GET",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      return data;
}

async function getProductNotesAll(orderProductId) {
      let responses = [];
      let data = [];
      for(let i = 1; i <= 5; i++) {
            const response = await fetch("https://sar10686.corebridge.net/Api/OrderProduct/GetProductNotesView?orderProductId=" + orderProductId + "&noteTypeId=" + i + "&isPdpEdit=false", {
                  "headers": {
                        "accept": "*/*",
                        "accept-language": "en-US,en;q=0.9",
                        "content-type": "application/json; charset=utf-8",
                        "sec-ch-ua": "\"Google Chrome\";v=\"123\", \"Not:A-Brand\";v=\"8\", \"Chromium\";v=\"123\"",
                        "sec-ch-ua-mobile": "?0",
                        "sec-ch-ua-platform": "\"Windows\"",
                        "sec-fetch-dest": "empty",
                        "sec-fetch-mode": "cors",
                        "sec-fetch-site": "same-origin",
                        "x-requested-with": "XMLHttpRequest"
                  },
                  "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
                  "referrerPolicy": "strict-origin-when-cross-origin",
                  "body": null,
                  "method": "GET",
                  "mode": "cors",
                  "credentials": "include"
            });
            let item = await response.json();
            data.push(item);
            responses.push(response);
      }
      return data;
}

async function addProductNote(orderProductId, noteText, toSales = false, toDesign = false, toProduction = false, toCustomer = false, toVendor = false) {
      const response = await fetch("https://sar10686.corebridge.net/SalesModule/Orders/Order.asmx/AddOrderProductNote", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Google Chrome\";v=\"125\", \"Chromium\";v=\"125\", \"Not.A/Brand\";v=\"24\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"orderProductId\":\"" + orderProductId + "\",\"noteText\":\"" + noteText + "\",\"selectedNoteTypesText\":\"" + toSales + "|" + toDesign + "|" + toProduction + "|" + toCustomer + "|" + toVendor + "\"}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      console.log(data);
      return data;
}

async function deleteProductNote(noteId) {
      const response = await fetch("https://sar10686.corebridge.net/Api/OrderProduct/DeleteOrderProductNote?orderProductNoteId=" + noteId + "", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=utf-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Google Chrome\";v=\"125\", \"Chromium\";v=\"125\", \"Not.A/Brand\";v=\"24\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": null,
            "method": "GET",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      return data;
}

async function updateItemStatus(orderProductId, currentStatusID, newStatusId) {
      const response = await fetch("https://sar10686.corebridge.net/Api/OrderProduct/UpdateOrderProductStatusChangeWithOPLoad", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "sec-ch-ua": "\"Google Chrome\";v=\"123\", \"Not:A-Brand\";v=\"8\", \"Chromium\";v=\"123\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\n  \"OrderProductId\": " + orderProductId + ",\n  \"CurrentOrderProductStatusId\": \"" + currentStatusID + "\",\n  \"NewOrderProductStatusId\": \"" + newStatusId + "\",\n  \"ViewType\": \"design\",\n  \"VoidNotes\": \"\"\n}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      return data;
}

async function updateItemPriority(orderProductId, orderId, priority, colour, QueuePrioritizationSettingId) {
      const response = await fetch("https://sar10686.corebridge.net/ManagementModule/GlobalSettings/ProductionSettings.asmx/SaveQueuePrioritization", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Chromium\";v=\"124\", \"Google Chrome\";v=\"124\", \"Not-A.Brand\";v=\"99\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"QueuePrioritizationSettingId\":\"" + QueuePrioritizationSettingId + "\",\"Priority\":" + priority + ",\"Color\":\"" + colour + "\",\"OrderId\":\"" + orderId + "\",\"OrderProductId\":\"" + orderProductId + "\"}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();

      PrivateWeb.ManagementModule.ProductionSettingsWebService.SaveQueuePrioritization(QueuePrioritizationSettingId, priority, colour,
            orderId, orderProductId, QueuePrioritization.DoneSaving, QueuePrioritization.OnError, QueuePrioritization.OnTimeOut);

      return data;
}

async function getCustomerEmail(OrderId, AccountId) {
      let res = await fetch("https://sar10686.corebridge.net/MsService.asmx/GetEmailMessage", {
            "headers": {
                  "accept": "*/*",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Google Chrome\";v=\"125\", \"Chromium\";v=\"125\", \"Not.A/Brand\";v=\"24\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/SalesModule/Orders/Order.aspx?OrderId=" + OrderId + "",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"request\":{\"CbEmailReason\":\"CUST_ORDER_INVOICE\",\"OrderIdentifier\":\"\",\"OrderId\":" + OrderId + ",\"AccountId\":" + AccountId + ",\"IsTriggeredFromGrouped\":false}}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      let data = await res.json();
      return data.d.EmailView.To;
}

/**
 * 
 * @param {BigInteger} OrderId i.e. 14777
 * @param {BigInteger} OrderProductId i.e. 56762
 * @param {String} UserIds i.e. "31,20" (ensure no spaces)
 * @returns JSON Data Object
 * @function asynchronous function that assignes user(s) to line item
 */
async function AssignUsersToOrderProduct(OrderId, OrderProductId, UserIds) {
      const response = await fetch("https://sar10686.corebridge.net/Api/OrderProduct/AssignUsersToOrderProduct", {
            "headers": {
                  "accept": "application/json, text/javascript, */*; q=0.01",
                  "accept-language": "en-US,en;q=0.9",
                  "content-type": "application/json; charset=UTF-8",
                  "priority": "u=1, i",
                  "sec-ch-ua": "\"Chromium\";v=\"124\", \"Google Chrome\";v=\"124\", \"Not-A.Brand\";v=\"99\"",
                  "sec-ch-ua-mobile": "?0",
                  "sec-ch-ua-platform": "\"Windows\"",
                  "sec-fetch-dest": "empty",
                  "sec-fetch-mode": "cors",
                  "sec-fetch-site": "same-origin",
                  "x-requested-with": "XMLHttpRequest"
            },
            "referrer": "https://sar10686.corebridge.net/DesignModule/DesignMainQueue.aspx",
            "referrerPolicy": "strict-origin-when-cross-origin",
            "body": "{\"OrderId\":" + OrderId + ",\"OrderProductId\":" + OrderProductId + ",\"UserIds\":\"" + UserIds + "\"}",
            "method": "POST",
            "mode": "cors",
            "credentials": "include"
      });
      const data = await response.json();
      await OrderProductAssignedTo.ShowModal(OrderId, OrderProductId);
      await sleep(500);
      await OrderProductAssignedTo.Save(OrderId, OrderProductId);
      await OrderProductAssignedTo.Close();
      return data;
}

const sleep = (milliseconds) => {
      return new Promise(resolve => setTimeout(resolve, milliseconds));
};

// Read the same order-history panel used by the Sales Order > Order History tab.
// CoreBridge records customer portal access at ORDER level, not individual PDF
// opens. Never report these events as verified views of an individual proof.
class BoardProofHistory {
      static cacheDuration = 5 * 60 * 1000;
      static #cache = new Map();
      static #pending = [];
      static #active = 0;
      static #maxConcurrent = 3;
      static #maxPages = 30; // CoreBridge's visible history limit.

      static read(orderId) {
            let key = String(orderId ?? "");
            if(!/^\d+$/.test(key)) return Promise.resolve({status: "unavailable"});
            let now = Date.now();
            let existing = this.#cache.get(key);
            if(existing && existing.expires > now) return existing.promise;

            // share a running/completed fetch among every product in this order.
            let entry = {expires: Infinity, promise: null};
            entry.promise = new Promise(resolve => {
                  this.#pending.push(async () => {
                        let result;
                        try {
                              result = await this.#load(key);
                        } catch(error) {
                              // A user without access to the Sales history must
                              // still be able to use the Design board.
                              console.warn("Board proof portal history unavailable:", error.message);
                              result = {status: "unavailable"};
                        }
                        entry.expires = Date.now() + (result.status === "unavailable" ? 60000 : this.cacheDuration);
                        resolve(result);
                  });
            });
            this.#cache.set(key, entry);
            this.#drain();
            return entry.promise;
      }

      static #drain() {
            while(this.#active < this.#maxConcurrent && this.#pending.length) {
                  let task = this.#pending.shift();
                  this.#active++;
                  task().finally(() => {
                        this.#active--;
                        this.#drain();
                  });
            }
      }

      static async #load(orderId) {
            for(let page = 1; page <= this.#maxPages; page++) {
                  // PageIndex is empty on the initial request, and one-based
                  // thereafter (the native page-two button sends PageIndex=2).
                  let params = new URLSearchParams({OrderId: orderId, PageIndex: page === 1 ? "" : String(page)});
                  let response = await fetch("/SalesModule/Orders/OrderView/OrderHistory.aspx?" + params, {
                        method: "GET",
                        credentials: "same-origin",
                        cache: "no-store",
                        headers: {"accept": "text/html, */*; q=0.01", "x-requested-with": "XMLHttpRequest"},
                        signal: AbortSignal.timeout(15000)
                  });
                  if(!response.ok) throw new Error("History returned HTTP " + response.status);
                  let html = await response.text();
                  // Inspect the returned HTML without injecting it or executing scripts.
                  let doc = new DOMParser().parseFromString(html, "text/html");
                  let result = this.parsePage(doc, page);
                  if(result.status === "unavailable") return result;
                  // The history is ordered newest-first. The newest portal
                  // access on the first matching page is the most recent one.
                  if(result.status === "viewed") return result;
                  if(!result.hasNextPage) return {status: "not-found"};
            }
            return {status: "not-found"};
      }

      static parsePage(doc, page) {
            let table = doc.querySelector("#gvOrderHistory");
            if(!table) return {status: "unavailable"}; // e.g. login/permission error, unexpected response.
            let rows = Array.from(table.rows);
            let header = rows[0];
            if(!header || !/Event Description/i.test(header.cells[0]?.textContent ?? "") ||
                  !/Date\s*\/\s*Time/i.test(header.cells[1]?.textContent ?? "")) return {status: "unavailable"};

            let latest = null;
            let invalidAccessDate = false;
            for(let row of rows.slice(1)) {
                  if(row.cells.length !== 3) continue;
                  let event = row.cells[0].textContent.replace(/\s+/g, " ").trim();
                  if(event.toLowerCase() !== "customer portal direct link accessed") continue;
                  let rawDate = row.cells[1].textContent.trim();
                  let timestamp = this.parseDate(rawDate);
                  if(timestamp === null || timestamp > Date.now() + 5 * 60 * 1000) {
                        invalidAccessDate = true;
                        continue;
                  }
                  if(!latest || timestamp > latest.timestamp) latest = {status: "viewed", timestamp, rawDate};
            }
            // Do not silently turn a malformed (possibly newer) event into a
            // misleading "not viewed" or older timestamp.
            if(invalidAccessDate) return {status: "unavailable"};
            if(latest) return latest;

            let pager = rows[rows.length - 1];
            let links = pager?.cells.length === 1 ? Array.from(pager.querySelectorAll("a")) : [];
            let hasNextPage = links.some(link => link.textContent.trim() === String(page + 1)) ||
                  /^(?:\.\.\.|…)$/u.test(links.at(-1)?.textContent.trim() ?? "");
            return {status: "not-found", hasNextPage};
      }

      static parseDate(value) {
            // The tenant's visible order history uses Australian dd/MM/yyyy
            // AM/PM timestamps in Brisbane time, which is UTC+10 year round.
            let match = String(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
            if(!match) return null;
            let [,day, month, year, hour, minute, period] = match;
            day = Number(day); month = Number(month); year = Number(year); hour = Number(hour); minute = Number(minute);
            if(hour < 1 || hour > 12 || minute > 59 || month < 1 || month > 12 || day < 1 || day > 31) return null;
            let localHour = hour % 12 + (period.toUpperCase() === "PM" ? 12 : 0);
            let local = Date.UTC(year, month - 1, day, localHour, minute);
            let check = new Date(local);
            if(check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
            return local - 10 * 60 * 60 * 1000;
      }

      static describe(result, now = Date.now()) {
            if(result?.status === "viewed") {
                  // Count local calendar days, independent of the device timezone.
                  let day = 24 * 60 * 60 * 1000, offset = 10 * 60 * 60 * 1000;
                  let days = Math.max(0, Math.floor((now + offset) / day) - Math.floor((result.timestamp + offset) / day));
                  return {
                        text: days === 0 ? "Proof portal opened today" : "Proof portal opened " + days + (days === 1 ? " day ago" : " days ago"),
                        tone: days >= 7 ? "stale" : days >= 3 ? "waiting" : "recent",
                        title: "Last customer portal direct-link access: " + result.rawDate + " (Brisbane time). Order-level activity; not confirmation that this individual proof PDF was viewed."
                  };
            }
            if(result?.status === "not-found") return {
                  text: "No recent proof portal access", tone: "unknown",
                  title: "No customer direct-link access was found in CoreBridge's available order history. This does not prove the proof has never been viewed."
            };
            return {
                  text: "Proof portal history unavailable", tone: "unknown",
                  title: "The sales order history could not be read. No proof-view date can be verified."
            };
      }
}
