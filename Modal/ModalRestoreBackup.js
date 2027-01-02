/**
 * The backups of this quote: pick one, and put some of its products at the bottom of the quote, or go back to the whole quote (user's request).
 * Looks like ModalCopyParts, and uses its styles. Opened by Restore Backup on the quote's main page, and by Add below the products.
 */
class ModalRestoreBackup extends Modal {
      #orderId = QuoteRestore.orderId;
      #word = QuoteRestore.isOrder ? "order" : "quote";
      #isWhole = false;
      #isBusy = false;
      #backup = null; //the one that's picked, once it's been read
      #entries = [];
      #quote = null; //the discount, shipping and postage in the backup
      #ticks = [];
      #reading = 0; //only the last one that was picked counts
      #modeButtons;
      #modeText;
      #list;
      #products;
      #count;
      #tickAll;
      #warning;
      #attachments = null; //what Whole quote would lose: null = not looked yet, "failed", or a list
      #isLooking = false;
      #status;
      #applyButton;

      constructor() {
            super("Restore a backup", null);
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;
            const container = this.container;
            container.classList.add("tsDarkModal", "mp-modal", "cw-modal", "rb-modal");
            container.style.width = "min(1040px, calc(100% - 40px))";
            container.style.height = "auto";
            container.style.minHeight = "0px";
            container.style.maxHeight = "calc(100% - 120px)";
            //Corebridge listens for Enter on the whole page: it goes to the next step, or saves the quote
            for(const type of ["keydown", "keypress"]) this.modalOpaqueBackground.addEventListener(type, (event) => {if(event.key === "Enter") event.stopPropagation();});
            this.modalOpaqueBackground.tabIndex = -1;
            this.modalOpaqueBackground.style.outline = "none";

            const body = this.getBodyElement();
            body.innerHTML = `
                  <div class="cd-top"><div class="mp-titles"><div class="cd-path">${QuoteRestore.isOrder ? "Order" : "Quote"}</div><h1>Restore a backup</h1></div><button type="button" class="cd-button cd-iconbtn cd-close" title="Close" aria-label="Close">\u00d7</button></div>
                  <div class="cw-mode"><div><button type="button" class="cd-button">Certain products</button><button type="button" class="cd-button">Whole quote</button></div><p></p></div>
                  <div class="cw-columns">
                        <section data-side="backups"><header><h2>Backups</h2></header><div class="mp-list" role="radiogroup" aria-label="Backups"></div></section>
                        <section data-side="products"><header><h2>Products in it</h2><span></span><button type="button" class="cd-button">Tick all</button></header><div class="mp-list"></div></section>
                  </div>
                  <div class="rb-warning" role="alert" hidden></div>
                  <p class="cw-status" aria-live="polite"></p>
                  <div class="mp-footer cd-actions"><button type="button" class="cd-button">Cancel</button><button type="button" class="cd-button cd-apply"></button></div>`;
            body.querySelector(".cd-close").addEventListener("click", () => this.#close());
            this.#modeButtons = [...body.querySelectorAll(".cw-mode button")];
            this.#modeButtons.forEach((button, index) => button.addEventListener("click", () => {
                  this.#isWhole = index === 1;
                  if(this.#isWhole) this.#lookForAttachments();
                  this.#show();
            }));
            if(QuoteRestore.isOrder) body.querySelector(".cw-mode > div").remove(); //only certain products
            this.#modeText = body.querySelector(".cw-mode p");
            [this.#list, this.#products] = body.querySelectorAll(".mp-list");
            this.#count = body.querySelector('[data-side="products"] header > span');
            this.#tickAll = body.querySelector('[data-side="products"] header > button');
            this.#tickAll.addEventListener("click", () => {
                  const isOn = !this.#ticks.every(tick => tick.checked);
                  this.#ticks.forEach(tick => {tick.checked = isOn;});
                  this.#show();
            });
            this.#warning = body.querySelector(".rb-warning");
            this.#status = body.querySelector(".cw-status");
            const [cancel, apply] = body.querySelectorAll(".mp-footer button");
            cancel.addEventListener("click", () => this.#close());
            this.#applyButton = apply;
            apply.addEventListener("click", () => this.#apply());
            this.#show();
            this.#loadList();
      }

      onMouseOut() {this.#close();}
      #close() {
            if(!this.#isBusy) this.hide();
      }

      static #plural(count, word) {return count + " " + word + (count === 1 ? "" : "s");}
      static #note(list, text) {
            const note = document.createElement("p");
            note.className = "rb-note";
            note.textContent = text;
            list.replaceChildren(note);
      }

      async #loadList() {
            if(!this.#orderId) {
                  ModalRestoreBackup.#note(this.#list, "Save it first: backups are kept in its files.");
                  return;
            }
            ModalRestoreBackup.#note(this.#list, "Looking in the files\u2026");
            try {
                  const backups = await QuoteBackup.list(this.#orderId);
                  if(!backups.length) {
                        ModalRestoreBackup.#note(this.#list, "None yet. Make one with Back Up " + (QuoteRestore.isOrder ? "Order, on the order" : "Estimate, on the quote") + "'s main page.");
                        return;
                  }
                  this.#list.replaceChildren(...backups.map(backup => this.#makeBackupRow(backup)));
                  this.#list.querySelector("input").click(); //the newest
            } catch(error) {
                  console.error("[Quote backup]", error);
                  ModalRestoreBackup.#note(this.#list, "Couldn't get the list: " + error.message + ". Close this and try again.");
            }
      }

      #makeBackupRow(backup) {
            const row = document.createElement("label");
            row.className = "cw-row rb-backup";
            row.innerHTML = '<input type="radio" name="tsBackup"><span class="mp-name"><b></b><small></small></span><span class="mp-price"></span>';
            const when = ModalRestoreBackup.#when(backup);
            row.querySelector("b").textContent = backup.name || when;
            row.querySelector("small").textContent = (backup.name ? when + " \u00b7 " : "") + ModalRestoreBackup.#plural(backup.count, "product");
            row.querySelector(".mp-price").textContent = "$" + backup.total.toFixed(2);
            row.firstChild.addEventListener("change", () => this.#pick(backup));
            return row;
      }

      static #when({savedAt}, hasYear = savedAt.getFullYear() !== new Date().getFullYear()) {
            return savedAt.toLocaleString("en-AU", {day: "numeric", month: "short", year: hasYear ? "numeric" : undefined, hour: "numeric", minute: "2-digit"});
      }

      async #pick(backup) {
            const turn = ++this.#reading;
            this.#backup = this.#quote = null;
            this.#entries = [];
            this.#ticks = [];
            ModalRestoreBackup.#note(this.#products, "Opening it\u2026");
            this.#say("");
            this.#show();
            try {
                  const data = await QuoteBackup.read(this.#orderId, backup.fileName);
                  const {products: entries, quote} = QuoteRestore.unpack(data, (backup.name ? "the backup \u201c" + backup.name + "\u201d of " : "the backup of ") + ModalRestoreBackup.#when(backup, true));
                  if(turn !== this.#reading) return;
                  this.#backup = data;
                  this.#entries = entries;
                  this.#quote = quote;
                  this.#products.replaceChildren();
                  this.#ticks = entries.map((entry, index) => this.#addProductRow(entry, index + 1));
            } catch(error) {
                  if(turn !== this.#reading) return;
                  console.error("[Quote backup]", error);
                  ModalRestoreBackup.#note(this.#products, "Couldn't open it: " + error.message + ".");
            }
            this.#show();
      }

      #addProductRow(entry, number) {
            const row = document.createElement("label");
            row.className = "cw-row";
            row.innerHTML = '<input type="checkbox"><span class="mp-number"></span><span class="mp-name"></span><span class="cw-note"></span><span class="mp-price"></span>';
            const [tick, place, name, note, price] = row.children;
            tick.addEventListener("change", () => this.#show());
            place.textContent = number;
            name.textContent = entry.name;
            row.title = [entry.name, ...(entry.attachments?.proof ? ["Proof: " + (entry.attachments.proofName || entry.attachments.proof)] : []), ...entry.parts.map(part => "  " + part.PartDescription + "  $" + (Number(part.CalculatedPartTotalRetailTotal) || 0).toFixed(2))].join("\n");
            note.textContent = (Number(entry.quantity) > 1 ? "Qty " + entry.quantity + " \u00b7 " : "") + ModalRestoreBackup.#plural(entry.parts.length, "part") + (entry.notes.length ? " \u00b7 " + ModalRestoreBackup.#plural(entry.notes.length, "note") : "") + (entry.attachments?.proof ? " \u00b7 had a proof" : "") + (entry.discount ? " \u00b7 " + entry.discount + " off" : "");
            price.textContent = "$" + entry.total.toFixed(2);
            this.#products.append(row);
            return tick;
      }

      #show() {
            const onQuote = getNumProducts();
            this.#modeButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(this.#isWhole === (index === 1))));
            this.#modeText.textContent = this.#isWhole
                  ? "The quote goes back to this backup, " + (this.#quote?.discount ? "its " + this.#quote.discount + " discount" : "discounts") + ", shipping and description too: what's on it now is taken off. The quote as it was last saved is backed up first." + this.#missingNotes()
                  : "The ticked products are added at the bottom, with their own discounts" + (QuoteRestore.isOrder ? ". They're new work: they start at the order's first status and are due with the rest" : "") + ". Nothing that's on the " + this.#word + " now changes." + this.#compareDiscounts() + this.#missingNotes();
            for(const tick of this.#ticks) tick.disabled = this.#isWhole;
            this.#products.toggleAttribute("data-whole", this.#isWhole);
            const ticked = this.#isWhole ? this.#ticks.length : this.#ticks.filter(tick => tick.checked).length;
            this.#count.textContent = this.#ticks.length && !this.#isWhole ? ticked + " of " + this.#ticks.length + " ticked" : "";
            this.#tickAll.style.visibility = this.#ticks.length && !this.#isWhole ? "" : "hidden";
            this.#tickAll.textContent = this.#ticks.length && this.#ticks.every(tick => tick.checked) ? "Untick all" : "Tick all";
            this.#warning.hidden = !this.#isWhole || !this.#warning.firstChild;
            const isWarned = !this.#isWhole || (this.#attachments !== null && (!this.#attachments.length || this.#warning.querySelector("input").checked));
            this.#applyButton.disabled = !this.#backup || !ticked || !isWarned;
            this.#applyButton.textContent = !this.#backup ? "Pick a backup" : !ticked ? "Tick a product first" : !isWarned ? (this.#attachments ? "Read the warning first" : "Looking for proofs and files\u2026") : this.#isWhole
                  ? "Replace the " + ModalRestoreBackup.#plural(onQuote, "product") + " with these " + ticked : "Add " + ModalRestoreBackup.#plural(ticked, "product") + " at the bottom";
      }

      #missingNotes() {
            return this.#quote?.hasNotes === false ? " This backup is an older one, without product notes." : "";
      }

      /** Proofs and files stay with the product that's taken off, and a backup doesn't have them (user's request) */
      async #lookForAttachments() {
            if(this.#isLooking || Array.isArray(this.#attachments)) return;
            this.#isLooking = true;
            try {
                  this.#attachments = await QuoteRestore.listAttachments();
            } catch(error) {
                  console.error("[Quote backup]", error);
                  this.#attachments = "failed";
            }
            this.#isLooking = false;
            this.#writeWarning();
            this.#show();
      }

      #writeWarning() {
            const list = this.#attachments, title = document.createElement("b"), tick = document.createElement("label");
            this.#warning.replaceChildren();
            if(!list.length) return;
            title.textContent = list === "failed" ? "Couldn't check whether products on this quote have proofs or files. Whole quote loses them, so look on the quote's main page first."
                  : "Whole quote loses what's attached to " + (list.length === 1 ? "this product" : "these " + list.length + " products") + ". Download what you need first:";
            this.#warning.append(title);
            if(list !== "failed") {
                  const rows = document.createElement("ul");
                  for(const {number, name, id, proof, hasFiles} of list) {
                        const row = document.createElement("li"), links = [];
                        if(proof) links.push(["Proof", QuoteBackup.getProofAddress(proof)]);
                        if(hasFiles) links.push(["Files", "/SalesModule/Orders/OrderProduct.aspx?" + new URLSearchParams({OrderProductId: id, OrderId: this.#orderId})]);
                        const text = document.createElement("span");
                        text.textContent = number + "  " + name;
                        row.append(text, ...links.map(([label, address]) => {
                              const link = document.createElement("a");
                              Object.assign(link, {textContent: label, href: address, target: "_blank", rel: "noopener", title: "Opens in a new tab"});
                              return link;
                        }));
                        rows.append(row);
                  }
                  this.#warning.append(rows);
            }
            tick.innerHTML = '<input type="checkbox"> I have what I need, go ahead';
            tick.firstChild.addEventListener("change", () => this.#show());
            this.#warning.append(tick);
      }

      /** A product costs the customer something else if the discount on the whole quote is another one now */
      #compareDiscounts() {
            const then = this.#quote?.discount ?? "", now = QuoteRestore.currentDiscount;
            if(!this.#quote || then === now) return "";
            return " The whole " + this.#word + " had " + (then ? then + " off" : "no discount") + " then, and has " + (now ? now + " off" : "none") + " now.";
      }

      async #apply() {
            if(this.#isBusy || this.#applyButton.disabled) return;
            const isWhole = this.#isWhole, entries = isWhole ? this.#entries : this.#entries.filter((entry, index) => this.#ticks[index].checked);
            this.#isBusy = true;
            this.getBodyElement().inert = true;
            this.modalOpaqueBackground.focus();
            delete this.#status.dataset.isBad;
            try {
                  if(isWhole) await QuoteBackup.save(this.#orderId, {name: "Before restoring", onProgress: (text, share) => this.#say("Backing up the quote first: " + text.toLowerCase(), share * .8)});
                  this.#say("Putting " + ModalRestoreBackup.#plural(entries.length, "product") + " on the " + this.#word + "\u2026", .9);
                  await sleep(30); //so that's seen
                  const added = await QuoteRestore.addProducts(entries, {isWhole});
                  this.#isBusy = false;
                  const notes = this.#getNotes(added);
                  this.hide();
                  Toast.success((isWhole ? "The quote is back to that backup" : ModalRestoreBackup.#plural(added.length, "product") + " added at the bottom") + ". Save the " + this.#word + " to keep " + (isWhole ? "this" : added.length > 1 ? "them" : "it") + ". What " + (added.length > 1 ? "each" : "it") + " cost then is in its product notes", 9000, {position: "top-right"});
                  if(notes.length) Toast.warn(notes.join(" "), 0, {position: "top-right", closeButton: true});
                  document.getElementById("ord_prod_model_item_" + added[0].product.Index)?.scrollIntoView({behavior: "smooth", block: "start"});
            } catch(error) {
                  console.error("[Quote backup]", error);
                  this.#isBusy = false;
                  this.getBodyElement().inert = false;
                  this.#say("Nothing was restored: " + error.message + ".");
                  this.#status.dataset.isBad = "1";
                  this.#show();
            }
      }

      /** What's different from the backup */
      #getNotes(added) {
            return added.flatMap(({product, entry}) => {
                  const now = Number(product.TotalPrice()) || 0;
                  return Math.abs(now - entry.total) < .015 ? [] : ["Product " + product.LineItemOrder() + " is $" + now.toFixed(2) + " now. It was $" + entry.total.toFixed(2) + " in the backup."];
            });
      }

      #say(text, share = null) {
            this.#status.textContent = text;
            this.#status.style.setProperty("--cw-share", (share ?? 0) * 100 + "%");
      }
}
