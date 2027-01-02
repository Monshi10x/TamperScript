/**
 * Backups of a quote or an order, kept as files in its own file list (Notes & Files > Manage Order Files, internal files), so every computer has them (user's request).
 *
 * In this folder because both use it: the extension on the quote's main page (quoteBackupStart.js, Back Up Estimate), and the userscript on the edit page (QuoteRestore.js).
 *
 * A backup is the raw replies Corebridge's own edit page gets when it opens the quote, as it was last saved, so QuoteRestore can hand them to Corebridge's own code again.
 * Product notes aren't in those replies, so they're asked for as well (v10.897, backup.notes).
 * Proofs are left out, because one is often over 10 MB (user's choice). Only what each was called is kept (v10.898, backup.attachments).
 * Sizes: 5 products with 17 parts are 270 KB, 41 KB zipped.
 */
class QuoteBackup {
	static #VERSION = 1;
	static #FILES_PAGE = "/MediaRepository/MediaRepositoryModal.aspx?OrderId=";
	static #TIMEOUT_MS = 60000;
	static #PROOF_PAGE = "/ShowImage.aspx?LoadLocalProof=";
	static #PROOFS_AT_ONCE = 2;
	static #AT_ONCE = 8; //parts asked for together. The server gets no faster above this
	//Corebridge's short names, from Order.FromMinify, Product.FromMinify and PartPeekView
	static #KEYS = {subtotal: "F3", discount: "F1", products: "H2", productId: "A2", partId: "H8", accountId: "C6"};

	/** Reads the quote as it was last saved, and puts it in the quote's files. @returns {Promise<object>} the backup, as list() gives it */
	static async save(orderId, {name = "", onProgress = () => {}} = {}) {
		onProgress("Reading the products\u2026", 0);
		let backup = await QuoteBackup.#gather(orderId, share => onProgress("Reading the products\u2026", share * .5));
		let info = backup.order.OrderInformation.OrderInformation, count = info[QuoteBackup.#KEYS.products].length;
		if(!count) throw new Error("There are no products on it");
		let total = (Number(info[QuoteBackup.#KEYS.subtotal]) || 0) - (Number(info[QuoteBackup.#KEYS.discount]) || 0); //after the quote's own discount, before shipping and GST
		let fileName = QuoteBackup.#toFileName({count, total, name});
		onProgress("Saving it in the files\u2026", .6);
		let zipped = await new Response(new Blob([JSON.stringify(backup)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
		await QuoteBackup.#upload(orderId, new File([zipped], fileName, {type: "application/gzip"}));
		let saved = (await QuoteBackup.list(orderId)).find(other => other.fileName === fileName);
		if(!saved) throw new Error("Corebridge didn't keep the file");
		onProgress("", 1);
		return {...saved, hasProofNames: !!backup.attachments};
	}

	/** @returns {Promise<{fileName: string, savedAt: Date, count: number, total: number, name: string, url: string}[]>} the newest first. url only works for a while */
	static async list(orderId) {
		let response = await fetch(QuoteBackup.#FILES_PAGE + orderId, {credentials: "include", signal: AbortSignal.timeout(QuoteBackup.#TIMEOUT_MS)});
		if(!response.ok) throw new Error("Corebridge's file list answered " + response.status);
		let page = new DOMParser().parseFromString(await response.text(), "text/html"), backups = [];
		for(let link of page.querySelectorAll("a[href*='amazonaws.com/']")) {
			//the text shown is cut short
			let fileName = decodeURIComponent(new URL(link.href).pathname.split("/").at(-1));
			let found = fileName.match(/^Backup (\d{4})-(\d\d)-(\d\d) (\d\d)\.(\d\d)\.(\d\d) - (\d+) products? - ([\d.]+)(?: - (.*?))?\.json\.gz$/);
			if(!found) continue;
			let [year, month, day, hour, minute, second, count] = found.slice(1, 8).map(Number);
			backups.push({fileName, savedAt: new Date(year, month - 1, day, hour, minute, second), count, total: Number(found[8]), name: found[9] ?? "", url: link.href});
		}
		return backups.sort((a, b) => b.savedAt - a.savedAt);
	}

	/** @returns {Promise<object>} what #gather made */
	static async read(orderId, fileName) {
		let file = (await QuoteBackup.list(orderId)).find(backup => backup.fileName === fileName); //again, because its address may have run out
		if(!file) throw new Error("That backup isn't in the files any more");
		let response = await fetch(file.url, {signal: AbortSignal.timeout(QuoteBackup.#TIMEOUT_MS)});
		if(!response.ok) throw new Error("The file couldn't be downloaded (" + response.status + ")");
		let text = await new Response((await response.blob()).stream().pipeThrough(new DecompressionStream("gzip"))).text();
		let backup = JSON.parse(text);
		if(backup.format !== "corebridge-quote-backup") throw new Error("This file isn't a backup that can be restored");
		if(backup.version > QuoteBackup.#VERSION) throw new Error("This backup was made by a newer version of the script");
		if(Number(backup.orderId) !== Number(orderId)) throw new Error("This backup is from another job");
		return backup;
	}

	static async #gather(orderId, onShare) {
		let keys = QuoteBackup.#KEYS;
		let order = await QuoteBackup.#ask("/OrderEntryCustomer/GetInitialOneTimeFormFields", {
			OrderType: "Order", IsEditMode: true, UseTheLatestProductSetupfee: true, MeasurementUnit: 2, OrderIdentifier: "00000000-0000-0000-0000-000000000000", OrderMode: "OrderEdit",
			PdpIds: "", Convert: "", OrderId: orderId, Acctid: "", Acctname: "", PartId: "", TxtPricingTierValue: "", UseLite: false, LoadAll: false, LatestProdSetupFee: false
		});
		let products = order.OrderInformation?.OrderInformation?.[keys.products];
		if(!products) throw new Error("Corebridge didn't send the quote");
		let partIds = products.flatMap(product => (product.PartPeekViews ?? []).map(part => part[keys.partId])), parts = {}, quantities = {}, notes = {}, attachments = null, done = 0;
		let jobs = [
			...partIds.map(id => async () => {
				parts[id] = await QuoteBackup.#ask("/OrderEntryProducts/GetOrderProductPartByOppId", {oppId: id, criteria: "", isDraft: false, existInIntegrationObjectMaps: order.ExistInIntegrationObjectMaps ?? false});
			}),
			...products.map(product => async () => {
				quantities[product[keys.productId]] = (await QuoteBackup.#ask("/OrderEntryProducts/GetProductMultiQuantities", {orderProductIds: product[keys.productId]})).MultiQuantities ?? [];
			}),
			...products.map(product => async () => {
				let id = product[keys.productId], reply = await QuoteBackup.#ask("/OrderProduct/GetProductNotesView", {orderProductId: id, noteTypeId: 0, isPdpEdit: false}); //0 = every tab
				notes[id] = (reply.ProductionNotes ?? []).filter(note => !note.IsHidden) //deleted ones
					.map(({Id, NoteTypeId, Note, CreatedByName, CreateDateTime}) => ({id: Id, type: NoteTypeId, text: Note, by: CreatedByName, at: CreateDateTime?.Display}));
			})
		];
		try {
			attachments = await QuoteBackup.listAttachments(orderId, order.OrderInformation.OrderInformation[keys.accountId]);
		} catch(error) { //a backup without them is better than none
			console.warn("[Quote backup] Proofs and files:", error);
		}
		let proofJobs = Object.values(attachments ?? {}).filter(({proof}) => proof).map(item => async () => {
			item.proofName = await QuoteBackup.#readProofName(item.proof);
		});
		let total = jobs.length + proofJobs.length;
		let run = (list, atOnce) => Promise.all(Array.from({length: atOnce}, async () => {
			while(list.length) {
				await list.shift()();
				onShare(++done / total);
			}
		}));
		await run(jobs, QuoteBackup.#AT_ONCE);
		await run(proofJobs, QuoteBackup.#PROOFS_AT_ONCE);
		return {format: "corebridge-quote-backup", version: QuoteBackup.#VERSION, orderId: Number(orderId), savedAt: new Date().toISOString(), order, parts, quantities, notes, attachments};
	}

	/** What the quote's main page asks for its list of products. @returns {Promise<Object<string, {proof: string, hasFiles: boolean}>>} by product id, only those with a proof or files */
	static async listAttachments(orderId, accountId) {
		let response = await fetch("/Api/OrderViewBase/GetOrderProductsView", {
			method: "POST", body: JSON.stringify({OrderId: Number(orderId), OrderAccountId: Number(accountId)}), credentials: "include", signal: AbortSignal.timeout(QuoteBackup.#TIMEOUT_MS),
			headers: {"accept": "application/json", "content-type": "application/json; charset=utf-8", "x-requested-with": "XMLHttpRequest"}
		});
		if(!response.ok) throw new Error("Corebridge answered " + response.status);
		let reply = await response.json();
		if(!reply.IsSuccess || !Array.isArray(reply.OrderProducts)) throw new Error(reply.Message || "Corebridge couldn't list the products");
		return Object.fromEntries(reply.OrderProducts.filter(product => product.ProofFileName || product.LargeFileManagementFilesPresent)
			.map(product => [product.Id, {proof: product.ProofFileName || "", hasFiles: product.LargeFileManagementFilesPresent === true}]));
	}

	static getProofAddress(proof) {return QuoteBackup.#PROOF_PAGE + encodeURIComponent(proof);}

	/** Corebridge calls every proof proof_<order>_<product>_0.pdf. A PDF has the name it had in Illustrator inside it, often at the very end. "" if there's none */
	static async #readProofName(proof) {
		try {
			let response = await fetch(QuoteBackup.getProofAddress(proof), {credentials: "include", signal: AbortSignal.timeout(QuoteBackup.#TIMEOUT_MS)});
			return response.ok ? QuoteBackup.#readPdfTitle(new Uint8Array(await response.arrayBuffer())) : "";
		} catch(error) {
			console.warn("[Quote backup] Name of " + proof + ":", error);
			return "";
		}
	}

	static #readPdfTitle(bytes) {
		let text = new TextDecoder("latin1").decode(bytes); //one letter a byte, so places in it are places in the file
		if(!text.startsWith("%PDF")) return "";
		let names = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'"};
		let titles = [...text.matchAll(/<dc:title>\s*<rdf:Alt>\s*<rdf:li[^>]*>([^<]*)</gd)].map(found => new TextDecoder().decode(bytes.subarray(...found.indices[1]))
			.replace(/&(amp|lt|gt|quot|apos);/g, (all, name) => names[name]).trim()).filter(Boolean);
		//the older way of writing it. Placed pictures can have a title of their own in the first way, so this one decides
		let older = [...text.matchAll(/\/Title\s*\(((?:\\[\s\S]|[^\\()])*)\)/g)].map(found => found[1].replace(/\\([()\\])/g, "$1").trim());
		let title = titles.find(one => older.includes(one)) ?? titles.at(-1) ?? older.find(one => /^[\x20-\x7e]+$/.test(one)) ?? "";
		return title.slice(0, 200);
	}

	static async #ask(path, parameters) {
		let response = await fetch("/Api" + path + "?" + new URLSearchParams(parameters), {
			headers: {"accept": "application/json", "x-requested-with": "XMLHttpRequest"}, credentials: "include", signal: AbortSignal.timeout(QuoteBackup.#TIMEOUT_MS)
		});
		if(!response.ok) throw new Error("Corebridge answered " + response.status);
		let reply = await response.json();
		if(!reply.IsSuccess) throw new Error(reply.Message || "Corebridge couldn't read the quote");
		return reply;
	}

	/** What the list shows is all in the name, so that a backup is only downloaded when it's picked. Corebridge refuses letters with accents and the like */
	static #toFileName({count, total, name}) {
		let now = new Date(), two = number => String(number).padStart(2, "0");
		let date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-"), time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join(".");
		name = name.normalize("NFD").replace(/[^A-Za-z0-9 _.,()-]/g, "").replace(/\s+/g, " ").trim().slice(0, 50).trim();
		return "Backup " + date + " " + time + " - " + count + (count === 1 ? " product" : " products") + " - " + total.toFixed(2) + (name ? " - " + name : "") + ".json.gz";
	}

	/** Through Corebridge's own file window, out of sight: it has the permission to store files, and reloads itself once the file is in */
	static async #upload(orderId, file) {
		let frame = document.createElement("iframe");
		frame.style.display = "none";
		let getNextLoad = () => new Promise((resolve, reject) => {
			let timer = setTimeout(() => reject(new Error("Corebridge's file window didn't answer")), QuoteBackup.#TIMEOUT_MS);
			frame.addEventListener("load", () => {
				clearTimeout(timer);
				resolve();
			}, {once: true});
		});
		try {
			let loaded = getNextLoad();
			frame.src = QuoteBackup.#FILES_PAGE + orderId;
			document.body.append(frame);
			await loaded;
			let page = frame.contentDocument, isInternal = page.querySelector("#IsCompanyRecipient"), input = page.querySelector("#upload");
			if(!isInternal || !input) throw new Error("Corebridge's file window has changed");
			if(!isInternal.checked) isInternal.click();
			if(!isInternal.checked) throw new Error("The file couldn't be marked as internal");
			let files = new DataTransfer();
			files.items.add(file);
			let reloaded = getNextLoad();
			input.files = files.files;
			input.dispatchEvent(new Event("change", {bubbles: true}));
			await reloaded;
		} finally {
			frame.remove();
		}
	}
}
