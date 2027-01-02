/** Back Up Estimate (or Order) and Restore Backup, on the main page of a quote or an order (Orders/Order.aspx), where you are after Step 3 (user's request). Styles: "Quote backups" in Styles_Sales.css */
class QuoteBackupButtons {
	static start() {
		let menu = document.querySelector("#divOrderViewNav"), edit = menu?.querySelector("#lbEditOrder"), page = typeof OrderProperties === "undefined" ? null : OrderProperties;
		let orderId = Number(new URLSearchParams(location.search).get("OrderId")) || Number(page?.OrderId);
		if(!edit || !orderId || typeof page?.IsEstimate !== "boolean" || menu.querySelector("#qbBackUp")) return;

		let word = page.IsEstimate ? "Estimate" : "Order";
		let add = (id, text, icon, after, onClick) => {
			let link = document.createElement("a");
			link.id = id;
			link.className = "OVLinks";
			link.href = "#";
			link.innerHTML = '<i class="fal ' + icon + '"></i>';
			link.append(text);
			link.addEventListener("click", event => {
				event.preventDefault();
				onClick();
			});
			after.after(link);
			return link;
		};
		let backUp = add("qbBackUp", "Back Up " + word, "fa-archive", menu.querySelector("#imgbtnCloneProduct") ?? edit, () => QuoteBackupButtons.#ask(orderId, word.toLowerCase()));
		add("qbRestore", "Restore Backup", "fa-history", backUp, () => {
			if(edit.hasAttribute("disabled") || edit.classList.contains("btnDisabled2") || ["COMPLETED", "CLOSED", "VOIDED", "CANCELLED"].includes(page.OrderStatus)) {
				QuoteBackupButtons.#tell("This " + word.toLowerCase() + " can't be edited any more, so nothing can be restored on it.");
				return;
			}
			//restoring needs the edit page: QuoteRestore.js opens its window there
			sessionStorage.setItem("quoteRestoreFor", orderId);
			edit.click();
		});
	}

	static #tell(text) {
		document.querySelector("dialog.qb-dialog")?.remove();
		let dialog = document.createElement("dialog");
		dialog.className = "qb-dialog";
		dialog.innerHTML = '<h2>Restore Backup</h2><p></p><div><button type="button">Close</button></div>';
		dialog.querySelector("p").textContent = text;
		dialog.querySelector("button").addEventListener("click", () => dialog.close());
		dialog.addEventListener("close", () => dialog.remove());
		document.body.append(dialog);
		dialog.showModal();
	}

	static #ask(orderId, word) {
		document.querySelector("dialog.qb-dialog")?.remove();
		let dialog = document.createElement("dialog");
		dialog.className = "qb-dialog";
		dialog.innerHTML = `
			<h2>Back up this ${word}</h2>
			<p>Keeps a copy of every product as it was last saved, in this ${word}'s internal files. Customers don't see it.</p>
			<label>Name (optional)<input type="text" maxlength="50" placeholder="e.g. Original, before changes" autocomplete="off"></label>
			<p class="qb-status" aria-live="polite"></p>
			<div><button type="button">Cancel</button><button type="button" class="qb-main">Back up</button></div>`;
		let input = dialog.querySelector("input"), status = dialog.querySelector(".qb-status"), [cancel, apply] = dialog.querySelectorAll("button"), isBusy = false;
		let say = (text, share = 0) => {
			status.textContent = text;
			status.style.setProperty("--qb-share", share * 100 + "%");
		};
		let run = async () => {
			if(isBusy) return;
			isBusy = input.disabled = apply.disabled = cancel.disabled = true;
			delete status.dataset.isBad;
			try {
				let saved = await QuoteBackup.save(orderId, {name: input.value, onProgress: say});
				say("");
				status.dataset.isDone = "1";
				status.textContent = "Backed up: " + saved.count + (saved.count === 1 ? " product" : " products") + ", $" + saved.total.toFixed(2) + " +GST." + (saved.hasProofNames === false ? " The names of its proofs couldn't be read." : "");
				apply.remove();
				input.parentElement.remove();
				cancel.textContent = "Close";
			} catch(error) {
				console.error("[Quote backup]", error);
				status.dataset.isBad = "1";
				say("Not backed up: " + error.message + ". Try again.");
				input.disabled = apply.disabled = false;
			}
			isBusy = cancel.disabled = false;
			cancel.focus();
		};
		cancel.addEventListener("click", () => dialog.close());
		apply.addEventListener("click", run);
		dialog.addEventListener("cancel", event => {if(isBusy) event.preventDefault();});
		dialog.addEventListener("close", () => dialog.remove());
		dialog.addEventListener("keydown", event => {
			event.stopPropagation(); //Corebridge has shortcuts of its own
			if(event.key !== "Enter" || event.target !== input) return;
			event.preventDefault();
			run();
		});
		document.body.append(dialog);
		dialog.showModal();
		input.focus();
	}
}
QuoteBackupButtons.start();
