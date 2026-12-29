/**
 * A field whose value is worked out, until another is typed in: from then on it's never changed again, until its reset button is pressed.
 * Its small button shows which it is: slowly turning arrows while it's worked out, an amber arrow back once it's the user's own.
 * Only what the user does counts as typed (typing, or the field's up and down arrows). Values set by code are the calculation's.
 * Saved with its menu by MenuStateSerializer ("manual"). Styles: .cf-* in Styles_Sales.css.
 */
class CalculatedField {
    static #ICON_AUTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11a8.5 8.5 0 0 0-15.3-4L3 9.5M3 4v5.5h5.5M3.5 13a8.5 8.5 0 0 0 15.3 4l2.2-2.5M21 20v-5.5h-5.5"/></svg>';
    static #ICON_RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
    /** input -> CalculatedField */
    static #byInput = new WeakMap();

    #inputs;
    #values;
    #isManual = false;
    /** true while it's this that changes the field, not the user */
    #isFilling = false;
    #badge = null;

    /**
     * @param {[HTMLElement, HTMLElement]|[HTMLElement, HTMLElement][]} fields a *_Infield, or several that are one figure (minutes, hours and days)
     * @param {{hasBadge?: boolean, list?: HTMLElement}} [options] hasBadge false = nothing to see or press, it only remembers what the user chose (a tick box, a table's dropdowns).
     *   list = where the user picks from (createDropdown_Infield_Icons_Search's fourth)
     */
    static add(fields, {hasBadge = true, list = null} = {}) {
        fields = Array.isArray(fields[0]) ? fields : [fields];
        return CalculatedField.#byInput.get(fields[0][1]) ?? new CalculatedField(fields, hasBadge, list);
    }

    /** @param {[HTMLElement, HTMLElement]|HTMLElement} field any of its fields, or their inputs. undefined if it isn't a calculated one */
    static of(field) {return CalculatedField.#byInput.get(field instanceof Element ? field : field[1]);}

    constructor(fields, hasBadge, list) {
        this.#inputs = fields.map(([, input]) => input);
        //until something has been worked out: what it starts with
        if(this.#inputs.some(input => input.value !== "")) this.#values = this.#inputs.map(input => input.value);
        this.#inputs.forEach(input => {
            CalculatedField.#byInput.set(input, this);
            input.addEventListener("input", () => {
                if(this.#isFilling) return;
                if(input.type === "checkbox") this.#isManual = !input.checked;
                else this.setManual();
            });
        });
        //before the arrow's own click, which works everything out again
        if(list) list.addEventListener("click", () => this.setManual(), true);
        else fields.forEach(([container]) => container.addEventListener("click", event => {
            if(event.target.closest("button")) this.setManual();
        }, true));
        if(!hasBadge) return;
        fields.forEach(([container]) => container.classList.add("cf-field"));
        //a span at the end, so the fields' places in saved menus stay the same
        this.#badge = document.createElement("span");
        this.#badge.className = "cf-badge";
        this.#badge.setAttribute("role", "button");
        this.#badge.addEventListener("click", event => {
            event.stopPropagation();
            this.reset();
        });
        fields[0][0].append(this.#badge);
        this.#show();
    }

    /** true once the user has put in a value of their own */
    get isManual() {return this.#isManual;}

    /** false = nothing is worked out for it just now, so its button isn't there */
    set isOn(value) {
        this.#badge.hidden = !value;
    }

    /**
     * The result of the calculation. Goes in the field unless the user has their own there
     * @param {number|string|(number|string)[]} value one for each of its fields
     * @param {{hasChange?: boolean}} [options] true = also tells the field's own code
     */
    set(value, {hasChange = false} = {}) {
        this.#values = Array.isArray(value) ? value : [value];
        this.#show();
        if(!this.#isManual) this.#fill(hasChange);
    }

    /** @param {number} exact the calculation's own result, as the field's can be rounded @returns {number} what counts: that, or the user's own */
    valueOr(exact) {return this.#isManual ? zeroIfNaNNullBlank(this.#inputs[0].value) : exact;}

    /** what's in it is the user's own from now on */
    setManual() {
        if(this.#isManual) return;
        this.#isManual = true;
        this.#show();
    }

    /** back to the calculation */
    reset() {
        if(!this.#isManual) return;
        this.#isManual = false;
        this.#show();
        this.#fill(true);
    }

    /** For a tick box that switches itself: turns it on or off, but never back on once the user has turned it off */
    tick(isOn) {
        this.#isFilling = true;
        setCheckboxChecked(isOn && !this.#isManual, this.#inputs[0]);
        this.#isFilling = false;
    }

    #fill(hasChange) {
        if(!this.#values) return;
        this.#inputs.forEach((input, i) => {
            const text = String(this.#values[i] ?? "");
            if(input.value !== text) input.value = text;
            if(hasChange) $(input).change();
        });
    }

    #show() {
        if(!this.#badge) return;
        const state = this.#isManual ? "manual" : "auto";
        if(this.#badge.dataset.state !== state) {
            this.#badge.dataset.state = state;
            this.#badge.innerHTML = this.#isManual ? CalculatedField.#ICON_RESET : CalculatedField.#ICON_AUTO;
        }
        const worked = this.#values?.map((value, i) => value + (this.#values.length > 1 ? ["m", "h", "D"][i] : "")).join(" ");
        const tip = this.#isManual ? "Your own value, kept until you press this. Calculated: " + (worked ?? "nothing yet") : "Calculated. Type over it to use your own";
        if(this.#badge.title !== tip) this.#badge.title = tip;
    }
}
