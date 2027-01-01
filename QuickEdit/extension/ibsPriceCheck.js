/**
 * Fills in IBS's own order form from the address the POS menu's Show me button opens (IbsCards.showUrl), so that the form shows the exact price: stock, size,
 * sides, quantity, variations, extras, turnaround and the delivery to the shop. Only the address's part after the # is used, and only on that page.
 *
 * It only ever fills in and looks. It never presses Add to Cart, Save as Quote or Save Favourite, and never uploads anything: that's for the user.
 */
class IbsPriceCheck {
      static #MARK = "#corebridge=";
      /** their form can't show the delivery without a company's name */
      static #COMPANY = "Price check";
      #form;
      #note;

      static start() {
            if(!location.hash.startsWith(IbsPriceCheck.#MARK)) return;
            let job;
            try {job = JSON.parse(decodeURIComponent(location.hash.slice(IbsPriceCheck.#MARK.length)));} catch(error) {return;}
            const form = document.querySelector("#product_order_form");
            if(form && job) new IbsPriceCheck(form).#run(job);
      }

      constructor(form) {
            this.#form = form;
            this.#note = document.createElement("div");
            this.#note.setAttribute("role", "status");
            this.#note.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:99999;max-width:340px;padding:12px 15px;background:#1c1c1e;border:1px solid #000;border-radius:10px;box-shadow:inset 0 1px 2px #6b6b72,0 6px 18px rgba(0,0,0,.45);color:#fff;font:14px/1.45 system-ui,sans-serif;";
            document.body.append(this.#note);
      }

      async #run(job) {
            this.#say("Filling this in from CoreBridge…");
            try {
                  await this.#fill(job);
                  this.#say('Filled in from CoreBridge to show the price. Nothing has been ordered or saved. To order it from here, change the company name "' + IbsPriceCheck.#COMPANY + '" in Step 4 and add the artwork.');
            } catch(error) {
                  console.warn("[IBS price check]", error);
                  this.#say("Couldn't fill in " + error.message + ", so the price here isn't the whole one. Fill in the rest by hand.", true);
            }
      }

      async #fill(job) {
            const category = this.#field("product-category"), name = [...category?.options ?? []].find(option => option.text.trim() === job.category)?.value;
            if(!name) throw new Error("the category");
            //their own code may not be listening yet
            const stock = await this.#until(() => {
                  if(category.value !== name || !this.#stockField(job.stock)) this.#set(category, name);
                  return this.#stockField(job.stock);
            }, "the stock", 300);
            this.#set(stock, job.stock);

            const size = await this.#until(() => this.#hasOption(this.#field("size_id"), job.size), "the size");
            this.#set(size, job.size);
            if(job.width) {
                  //both, because they check them together
                  this.#set(this.#field("width"), job.width);
                  this.#set(this.#field("height"), job.height);
            }

            const quantity = await this.#until(() => this.#hasOption(this.#field("quantity"), "other"), "the quantity");
            this.#set(this.#field("versions"), job.versions);
            if(this.#hasOption(quantity, job.quantity)) this.#set(quantity, job.quantity);
            else {
                  this.#set(quantity, "other");
                  this.#set(this.#field("quantity_other"), job.quantity);
            }
            this.#set(await this.#until(() => this.#hasOption(this.#field("colour"), job.colour), "the sides"), job.colour);
            await this.#until(() => this.#isDone(2), "the quantity and sides");

            if(job.extras?.length) {
                  this.#step(3).click();
                  for(const extra of job.extras) await this.#addExtra(extra);
                  await this.#until(() => this.#isDone(3), "the extras");
            }

            this.#set(this.#field("company_name"), IbsPriceCheck.#COMPANY);
            await this.#until(() => this.#isDone(4), "the company name");
            this.#step(6).click();
            const toShop = await this.#until(() => [...this.#form.querySelectorAll('.js__trigger_delivery[data-value="default"]')].find(link => link.offsetParent), "the delivery");
            await this.#settled(); //the turnarounds are drawn again when they come in
            toShop.click();
            await this.#until(() => this.#isDone(6), "the delivery");

            if(job.turnaround) {
                  await this.#settled();
                  const rate = option => parseFloat(option.dataset.value) || 0;
                  const wanted = this.#turnarounds().sort((a, b) => rate(a) - rate(b))[job.turnaround];
                  if(!wanted) throw new Error("the turnaround");
                  const {id} = wanted.dataset;
                  wanted.click();
                  await this.#until(() => this.#turnarounds().some(option => option.dataset.id === id && option.classList.contains("checked")), "the turnaround");
            }
      }

      /** An extra is a tick box of its own, or one of a group (foiling, die cutting...) that's picked from a list. Most also have a choice */
      async #addExtra({id, option}) {
            id = String(parseInt(id));
            const box = document.getElementById("extra-" + id);
            const group = [...this.#form.querySelectorAll(".extras-grouped")].find(group => this.#hasOption(group.querySelector("select.extra_name"), id));
            let choice;
            if(box && !box.closest(".extras-grouped")) {
                  this.#tick(box.closest("label"));
                  choice = [...box.closest("label").parentElement.querySelectorAll("select")].find(select => this.#hasOption(select, option));
            } else if(group) {
                  this.#tick(group.querySelector("label.extra_group"));
                  this.#set(group.querySelector("select.extra_name"), id);
                  choice = [...group.querySelectorAll("#extra-options-" + id + " select")].find(select => this.#hasOption(select, option));
            } else throw new Error("an extra");
            if(option != null) {
                  if(!choice) throw new Error("an extra's choice (" + option + ")");
                  this.#set(choice, option);
            }
            await this.#pause(400);
      }

      /** What's seen of a tick box is a picture of theirs, and only that reacts properly */
      #tick(label) {
            if(!label.querySelector("input").checked) (label.querySelector(".custom") ?? label).click();
      }

      #field(name) {return this.#form.querySelector('[name="' + name + '"]');}
      #hasOption(select, value) {return select && !select.disabled && [...select.options].some(option => option.value === String(value)) ? select : null;}
      #stockField(id) {return [...this.#form.querySelectorAll('select[name="product_type_id"]')].find(select => select.offsetParent && this.#hasOption(select, id));}
      #turnarounds() {return [...this.#form.querySelectorAll(".js__dispatch_option")];}
      #step(number) {return [...this.#form.querySelectorAll("a")].find(link => link.textContent.includes("Step " + number));}
      /** their heading gets a tick once a step is right, and until then a warning */
      #isDone(number) {return /check\s*$/.test(this.#step(number)?.textContent.trim() ?? "");}

      #set(field, value) {
            if(!field) throw new Error("the form (it has changed)");
            field.value = String(value);
            for(const type of ["input", "keyup", "change", "blur"]) field.dispatchEvent(new Event(type, {bubbles: true}));
      }

      #pause(ms) {return new Promise(resolve => setTimeout(resolve, ms));}

      async #until(find, what, interval = 80) {
            for(const end = Date.now() + 15000; Date.now() < end; await this.#pause(interval)) {
                  const found = find();
                  if(found) return found;
            }
            throw new Error(what);
      }

      /** once their turnarounds have been the same for a while */
      async #settled() {
            const look = () => this.#turnarounds().map(({dataset}) => dataset.id + dataset.value).join();
            let before = look(), since = Date.now();
            await this.#until(() => {
                  const now = look();
                  if(now !== before) [before, since] = [now, Date.now()];
                  return now && Date.now() - since > 900;
            }, "the turnaround");
      }

      #say(text, isBad = false) {
            this.#note.textContent = text;
            this.#note.style.color = isBad ? "#ff9ba0" : "#fff";
      }
}

IbsPriceCheck.start();
