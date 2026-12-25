/**
 * Step-by-step helper over a dark menu: a few of the menu's own fields at a time, with the menu blurred behind it.
 * The fields themselves are moved into it and put back afterwards, so whatever has been entered stays, however it's closed.
 * Moving them is safe for saving only after MenuStateSerializer.keepPaths. Styles: .mg-* in Styles_Sales.css.
 *
 * A step: {title, hint, icon (MenuCard.ICONS), fields: HTMLElement[],
 *   switchButton: a MenuCard switch, whose fields hide while it's off, offFields: HTMLElement[] shown instead while it's off,
 *   isShown: () => boolean, problem: () => string | null (stops Next, not Skip), review: () => {name, text, isMissing}[] listed under the fields}
 */
class MenuGuide {
    /** the boxes for typing in; not the colour lists' */
    static #TYPED = "p + input:not([type=checkbox]), p + p + input";

    static #KEY_EVENTS = ["keydown", "keypress", "keyup"];

    #menu;
    #steps;
    #fieldsClass;
    #onFieldsReturned;
    #overlay = null;
    #step = null;
    /** [field, the comment that keeps its place in the menu] */
    #moved = [];

    /**
     * @param {LHSMenuWindow} menu
     * @param {object[]} steps
     * @param {{fieldsClass?: string, onFieldsReturned?: () => void}} [options] fieldsClass = the class the menu's own field styles hang on
     */
    constructor(menu, steps, {fieldsClass = "", onFieldsReturned = () => { }} = {}) {
        this.#menu = menu;
        this.#steps = steps;
        this.#fieldsClass = fieldsClass;
        this.#onFieldsReturned = onFieldsReturned;
    }

    get isOpen() {return !!this.#overlay;}

    open() {
        if(this.isOpen) return;
        const overlay = document.createElement("div");
        overlay.className = "mg-overlay";
        overlay.style.top = this.#menu.header.offsetHeight + "px";
        overlay.innerHTML = `
            <section class="mg-dialog" role="dialog" aria-modal="true" aria-label="Step-by-step">
                <div class="mg-top"><span class="mg-count" aria-live="polite"></span><button type="button" class="mg-cancel" title="Close this. What you've entered stays">Cancel</button></div>
                <div class="mg-progress" aria-hidden="true"></div>
                <div class="mg-step">
                    <header class="mg-heading"><span class="mg-icon"></span><div><h2></h2><p></p></div><span class="mg-switch"></span></header>
                    <div class="mg-fields ${this.#fieldsClass}"><div class="mc-body"></div><div class="mc-body"></div></div>
                    <div class="mg-review"></div>
                    <p class="mg-problem" role="alert"></p>
                </div>
                <footer class="mg-buttons"><button type="button" class="ld-action mg-back">Back</button><button type="button" class="ld-action mg-skip">Skip</button><button type="button" class="ld-action ld-primary mg-next"></button></footer>
            </section>`;
        this.#overlay = overlay;
        this.#find("cancel").addEventListener("click", () => this.close());
        this.#find("back").addEventListener("click", () => this.#go(-1));
        this.#find("skip").addEventListener("click", () => this.#go(1));
        this.#find("next").addEventListener("click", () => this.#next());
        MenuGuide.#KEY_EVENTS.forEach(type => window.addEventListener(type, this.#onKey, true));
        //jQuery's, because the fields' arrows only fire jQuery events
        $(overlay).on("change keyup input click", () => this.#sync());
        this.#setBehindInert(true);
        this.#menu.container.append(overlay);
        this.#showStep(this.#shownSteps[0]);
    }

    /** puts the fields back where they were, with what's been entered */
    close() {
        if(!this.isOpen) return;
        MenuGuide.#KEY_EVENTS.forEach(type => window.removeEventListener(type, this.#onKey, true));
        this.#returnFields();
        this.#overlay.remove();
        this.#overlay = null;
        this.#setBehindInert(false);
    }

    /**
     * Enter is Next and Escape is Cancel, and Corebridge never hears of either: its own Enter moves the quote page to its next step.
     * On the window, on the way down, so it comes before any of the page's listeners.
     */
    #onKey = (e) => {
        if(e.key !== "Enter" && e.key !== "Escape") return;
        //another part of the page (or a window over this one) that's being used keeps its keys
        if(!this.#overlay.contains(e.target) && e.target !== document.body) return;
        e.stopImmediatePropagation();
        //an open dropdown list takes the key itself
        if(e.target.tagName === "SELECT" && CSS.supports("selector(:open)") && e.target.matches(":open")) return;
        e.preventDefault();
        if(e.type !== "keydown" || e.repeat) return;
        if(e.key === "Escape") this.close();
        else this.#next();
        if(!this.isOpen) MenuGuide.#swallowKeyUp(e.key);
    };

    /** letting go of the key that closed the helper is still part of the same press */
    static #swallowKeyUp(key) {
        const swallow = (e) => {
            if(e.key !== key) return;
            e.stopImmediatePropagation();
            e.preventDefault();
            if(e.type === "keyup") MenuGuide.#KEY_EVENTS.forEach(type => window.removeEventListener(type, swallow, true));
        };
        MenuGuide.#KEY_EVENTS.forEach(type => window.addEventListener(type, swallow, true));
    }

    #find(name) {return this.#overlay.querySelector(".mg-" + name);}

    /** so Tab doesn't wander off into the blurred menu */
    #setBehindInert(isInert) {[this.#menu.body, this.#menu.footer].forEach(element => {element.inert = isInert;});}

    get #typedFields() {return [...this.#find("fields").querySelectorAll(MenuGuide.#TYPED)].filter(element => element.offsetParent);}

    get #shownSteps() {return this.#steps.filter(({isShown}) => isShown?.() ?? true);}

    #next() {
        const problem = this.#step.problem?.();
        if(!problem) return this.#go(1);
        this.#find("problem").textContent = problem;
        (this.#typedFields.find(({value}) => !(parseFloat(value) > 0)) ?? this.#typedFields[0])?.focus();
    }

    #go(by) {
        const steps = this.#shownSteps, step = steps[steps.indexOf(this.#step) + by];
        if(step) this.#showStep(step);
        else if(by > 0) this.close();
    }

    #showStep(step) {
        this.#returnFields();
        this.#step = step;
        const {title, hint = "", icon, fields = [], offFields = [], switchButton} = step, [onBody, offBody] = this.#find("fields").children;
        this.#find("icon").innerHTML = MenuCard.iconHtml(icon);
        this.#overlay.querySelector("h2").textContent = title;
        this.#overlay.querySelector(".mg-heading p").textContent = hint;
        fields.forEach(field => this.#borrow(field, onBody));
        offFields.forEach(field => this.#borrow(field, offBody));
        if(switchButton) this.#borrow(switchButton, this.#find("switch"));
        this.#find("review").replaceChildren(...(step.review?.() ?? []).map(({name, text, isMissing}) => {
            const row = document.createElement("div"), value = document.createElement("strong");
            value.textContent = text;
            value.classList.toggle("mg-missing", !!isMissing);
            row.append(name, value);
            return row;
        }));
        this.#sync();
        const motion = this.#find("step");
        if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches) motion.animate([{opacity: 0, transform: "translateY(6px)"}, {opacity: 1, transform: "none"}], {duration: 180, easing: "ease-out"});
        //straight to typing, or Enter for the next step where there's nothing to type
        const [input] = this.#typedFields;
        (input ?? this.#find("next")).focus({preventScroll: true});
        input?.select();
    }

    #sync() {
        if(!this.isOpen) return;
        const steps = this.#shownSteps, at = steps.indexOf(this.#step), isLast = at === steps.length - 1;
        this.#find("count").textContent = "Step " + (at + 1) + " of " + steps.length;
        this.#find("progress").replaceChildren(...steps.map((_, i) => {
            const bar = document.createElement("i");
            bar.classList.toggle("mg-done", i <= at);
            return bar;
        }));
        this.#find("back").hidden = at === 0;
        this.#find("skip").hidden = isLast;
        this.#find("next").textContent = isLast ? "Done" : "Next";
        const isOff = this.#step.switchButton?.getAttribute("aria-checked") === "false", [onBody, offBody] = this.#find("fields").children;
        onBody.hidden = isOff;
        offBody.hidden = !isOff;
        this.#find("fields").hidden = isOff && !this.#step.offFields;
        if(!this.#step.problem?.()) this.#find("problem").textContent = "";
    }

    #borrow(field, holder) {
        const place = document.createComment("in the step-by-step helper");
        field.replaceWith(place);
        holder.append(field);
        this.#moved.push([field, place]);
    }

    #returnFields() {
        if(!this.#moved.length) return;
        this.#moved.forEach(([field, place]) => place.replaceWith(field));
        this.#moved = [];
        this.#onFieldsReturned();
    }
}
