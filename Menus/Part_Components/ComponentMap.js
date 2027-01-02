/**
 * The Map view of Panel Signs and 3D Letters: each component card as a node, with a line from the card its sizes come from to the one that uses them.
 * Drag from a node's dot to another node to join them, or let go on nothing to add a new one there that's already joined; the cross on a line separates them.
 * Edit opens the card in its usual window.
 * The cards themselves stay in the menu, hidden, so everything else goes on reading them as before. The map only draws what the cards say (their subscriptions),
 * and joins and separates them with their own SubscribeTo / UnSubscribeFrom.
 * Styles: .cm-* in Styles_Sales.css. NODE and GAP below are the sizes used there too.
 */
class ComponentMap {
    static #NODE = {width: 204, height: 80};
    static #GAP = {x: 62, y: 20};
    /** a product's frame, round its nodes */
    static #PAD = {side: 22, top: 62, bottom: 22};
    static #PRODUCT_GAP = 26;
    static #ZOOM = {least: 0.25, most: 2};
    /** a press that moves less than this is a click */
    static #CLICK_PX = 4;
    /** a line let go nearer to its dot than this was only a click on the dot */
    static #LEAST_LINE_PX = 24;
    /** the list of components, at its biggest */
    static #PICKER = {width: 236, height: 330};
    static #SVG = "http://www.w3.org/2000/svg";
    static #PENCIL = '<path d="M12 20h9M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z"/>';
    static #maps = new Set();

    /** draws every map that's showing again. Called by PartCard once a frame at most, after any card has changed */
    static refreshAll() {ComponentMap.#maps.forEach(map => map.#refresh());}

    #menu;
    #classTypes;
    #onAdd;
    #onDeleteProduct;
    element;
    #stage;
    #world;
    #wires;
    #cut;
    #empty;
    #zoomLabel;
    #isOn = false;
    /** the stage's, when the map was last fitted to it */
    #size = "";
    /** left and top of the world in the stage, in px, and its scale */
    #view = {x: 0, y: 0, scale: 1};
    /** item -> {element, name, about, place: {x, y} in its product} */
    #nodes = new Map();
    /** product number -> {element, title, x, y} */
    #products = new Map();
    /** "source ID>target ID" -> {group, source, target, line, hit} */
    #links = new Map();
    /** while a link is being drawn: {item, isFromSource, ghost, over} */
    #joining = null;
    /** closes the list of components a line was let go for. null when there isn't one */
    #closePicker = null;

    /**
     * @param {LHSMenuWindow} menu with allMaterials
     * @param {{classTypes: Function[], onAdd: (classType: Function, productNumber: number) => object, onDeleteProduct: (productNumber: number) => void}} options
     */
    constructor(menu, {classTypes, onAdd, onDeleteProduct}) {
        this.#menu = menu;
        this.#classTypes = classTypes;
        this.#onAdd = onAdd;
        this.#onDeleteProduct = onDeleteProduct;
        this.element = document.createElement("div");
        this.element.className = "cm-map";
        this.element.hidden = true;
        this.element.innerHTML = `
            <div class="cm-bar"><span class="cm-hint">Drag from a card's dot to another card to join them, or to an empty spot to add a new one</span>
                <button type="button" class="ld-smallbtn" data-do="tidy" title="Put every card back in rows">Tidy up</button>
                <button type="button" class="ld-smallbtn" data-do="out" title="Zoom out" aria-label="Zoom out">−</button><output></output>
                <button type="button" class="ld-smallbtn" data-do="in" title="Zoom in" aria-label="Zoom in">+</button>
                <button type="button" class="ld-smallbtn" data-do="fit" title="Show everything">Fit</button></div>
            <div class="cm-stage"><div class="cm-world"><svg class="cm-wires" aria-hidden="true"></svg><button type="button" class="cm-cut" hidden>${MenuCard.iconHtml("cross")}</button></div>
                <p class="cm-empty">Hold Template to add a product</p></div>`;
        this.#stage = this.element.querySelector(".cm-stage");
        this.#world = this.element.querySelector(".cm-world");
        this.#wires = this.element.querySelector(".cm-wires");
        this.#cut = this.element.querySelector(".cm-cut");
        this.#empty = this.element.querySelector(".cm-empty");
        this.#zoomLabel = this.element.querySelector("output");
        const actions = {tidy: () => this.#tidy(), fit: () => this.#fit(), in: () => this.#zoomBy(1.2), out: () => this.#zoomBy(1 / 1.2)};
        this.element.querySelector(".cm-bar").addEventListener("click", event => actions[event.target.closest("button")?.dataset.do]?.());
        this.#stage.addEventListener("wheel", event => this.#onWheel(event), {passive: false});
        this.#stage.addEventListener("pointerdown", event => this.#onBackground(event));
        this.#cut.addEventListener("click", () => this.#separate());
        this.#cut.addEventListener("pointerleave", event => this.#leaveLink(event));
        ComponentMap.#maps.add(this);
    }

    get isOn() {return this.#isOn;}

    /** shows or hides the map */
    set isOn(isOn) {
        this.#isOn = isOn;
        this.element.hidden = !isOn;
        this.#closePicker?.();
        if(!isOn) return;
        this.#refresh();
        this.#fit();
    }

    /** the menu was opened, or its window changed size */
    onResize() {
        if(!this.#isOn || !this.#stage.clientWidth) return;
        const size = this.#stage.clientWidth + "x" + this.#stage.clientHeight;
        if(this.#size === size) return;
        this.#size = size;
        this.#refresh();
        this.#fit();
    }

    /* ===== what the cards say ===== */

    /** what sizes itself (Size, SVG cutfile, Product details) takes nothing from another card */
    static #takesSizes(item) {return ComponentMap.#canTake(item.constructor);}
    static #givesSizes(item) {return ComponentMap.#canGive(item.constructor);}
    /** the same for a kind of component */
    static #canTake(classType) {return classType.prototype instanceof Material;}
    static #canGive(classType) {return classType.GIVES.length > 0;}

    /** why target can't take its sizes from source, or "" when it can */
    static #whyNot(source, target) {
        const from = PartCard.nameOf(source), to = PartCard.nameOf(target);
        if(source === target) return "A card can't be joined to itself";
        if(!ComponentMap.#givesSizes(source)) return from + " has no sizes to give";
        if(!ComponentMap.#takesSizes(target)) return to + " doesn't take its sizes from another card";
        if(target.isSubscribedTo(source)) return to + " is already joined to " + from;
        if(target.wouldLoop(source)) return "That would go round in a circle: " + from + " already gets its sizes from " + to;
        if(!SubscriptionManager.canUse(source.constructor, target.constructor)) return to + " can't use what " + from + " gives";
        return "";
    }

    #join(source, target) {
        const reason = ComponentMap.#whyNot(source, target);
        if(reason) return Toast.notify(reason, 4000, {position: "top-right"});
        try {
            target.SubscribeTo(source);
        } catch(error) {
            console.warn("[TamperScript] these cards can't be joined", error);
            target.UnSubscribeFrom(source);
            Toast.notify(PartCard.nameOf(target) + " can't use what " + PartCard.nameOf(source) + " gives", 4000, {position: "top-right"});
        }
        PartCard.refreshSoon();
    }

    /** takes away the link the cross is on */
    #separate() {
        const {source, target} = this.#links.get(this.#cut.dataset.link);
        this.#cut.hidden = true;
        target.UnSubscribeFrom(source);
        PartCard.refreshSoon();
    }

    /** opens the card in its usual window */
    #edit(item) {
        if(item.onPopOut) return item.onPopOut();
        const isSmall = !(item instanceof SVGCutfile), wasMinimized = !!item.isMinimized;
        if(wasMinimized) item.Maximize();
        PartCard.darkModal(new ModalProductPopOut(PartCard.nameOf(item), () => {
            if(wasMinimized) item.Minimize();
            PartCard.refreshSoon();
        }, item.container), isSmall ? {width: 860, height: 230} : {});
    }

    /* ===== drawing ===== */

    #refresh() {
        if(!this.#isOn) return;
        const items = [...this.#menu.allMaterials], numbers = [...new Set(items.map(item => Number(item.productNumber)))].sort((a, b) => a - b);
        this.#empty.hidden = items.length > 0;
        for(const [item, {element}] of this.#nodes) {
            if(items.includes(item)) continue;
            element.remove();
            this.#nodes.delete(item);
        }
        const isAnotherProduct = numbers.some(number => !this.#products.has(number));
        for(const [number, {element}] of this.#products) {
            if(numbers.includes(number)) continue;
            element.remove();
            this.#products.delete(number);
        }
        const added = items.filter(item => !this.#nodes.has(item));
        added.forEach(item => this.#makeNode(item));
        numbers.forEach(number => {
            if(!this.#products.has(number)) this.#makeProduct(number);
            this.#findPlaces(items.filter(item => Number(item.productNumber) === number));
        });
        items.forEach(item => this.#updateNode(item));
        this.#layOutProducts();
        this.#updateLinks(items);
        //a new product is shown whole, anything else only if it can't be seen
        if(isAnotherProduct || added.some(item => !this.#isInView(item))) this.#fit();
        //the Template ring scrolls the menu down to show itself
        if(isAnotherProduct) this.element.closest(".bm-page")?.scrollTo({top: 0, behavior: "smooth"});
    }

    #makeNode(item) {
        const element = document.createElement("div");
        element.className = "cm-node";
        element.innerHTML = `<span class="cm-icon">${PartCard.iconHtml(item.constructor.name)}</span><b></b><span class="cm-about"></span>
            <span class="cm-buttons"><button type="button" class="pc-delete" title="Delete"></button><button type="button" class="cm-edit" title="Edit">${ProductRing.iconHtml(ComponentMap.#PENCIL)}</button></span>`;
        const [remove, edit] = element.querySelectorAll("button");
        edit.addEventListener("click", () => this.#edit(item));
        remove.addEventListener("click", () => item.Delete());
        element.addEventListener("dblclick", event => {if(!event.target.closest("button, .cm-port")) this.#edit(item);});
        element.addEventListener("pointerdown", event => this.#onNode(event, item));
        [[ComponentMap.#takesSizes(item), "in", "Takes its sizes from. Drag to a card to join them"], [ComponentMap.#givesSizes(item), "out", "Gives its sizes to. Drag to a card to join them"]].forEach(([hasPort, side, tip]) => {
            if(!hasPort) return;
            const port = document.createElement("i");
            port.className = "cm-port cm-" + side;
            port.title = tip;
            element.append(port);
        });
        this.#world.append(element);
        const place = item.mapPlace;
        this.#nodes.set(item, {element, name: element.querySelector("b"), about: element.querySelector(".cm-about"), place: Number.isFinite(place?.x) && Number.isFinite(place?.y) ? {x: place.x, y: place.y} : null});
    }

    #updateNode(item) {
        const {element, name, about} = this.#nodes.get(item), text = PartCard.nameOf(item);
        element.style.setProperty("--pc-colour", PartCard.colourOf(item));
        if(name.textContent !== text) {
            name.textContent = text;
            name.title = text;
            element.querySelectorAll(".cm-buttons > button").forEach((button, i) => button.setAttribute("aria-label", ["Delete ", "Edit "][i] + text));
        }
        const parts = PartCard.describe(item), whole = parts.map(part => part.textContent ?? part).join(" · ");
        if(about.title === whole && about.childNodes.length) return;
        about.title = whole;
        about.replaceChildren(...parts.flatMap((part, i) => i ? [" · ", part] : [part]));
    }

    #makeProduct(number) {
        const element = document.createElement("div"), head = document.createElement("div"), title = document.createElement("div");
        element.className = "cm-product";
        head.className = "cm-head ts-boxhead";
        title.className = "ts-boxtitle";
        title.textContent = "Product " + number;
        head.append(title, ...PartCard.productButtons(this.#classTypes, {onAdd: classType => this.#onAdd(classType, number), onDelete: () => this.#onDeleteProduct(number)}));
        element.append(head);
        //under the lines, except for its heading, whose list has to be over the nodes
        this.#world.prepend(element);
        this.#products.set(number, {element, x: 0, y: 0});
    }

    /** where a node is in the world */
    #placeOf(item) {
        const product = this.#products.get(Number(item.productNumber)), {place} = this.#nodes.get(item);
        return {x: product.x + ComponentMap.#PAD.side + place.x, y: product.y + ComponentMap.#PAD.top + place.y};
    }

    /** one product under the other, each as big as its nodes need */
    #layOutProducts() {
        const {width, height} = ComponentMap.#NODE, {side, top, bottom} = ComponentMap.#PAD;
        const numbers = [...this.#products.keys()].sort((a, b) => a - b);
        let y = 0;
        numbers.forEach(number => {
            const product = this.#products.get(number), items = [...this.#nodes.keys()].filter(item => Number(item.productNumber) === number);
            const places = items.map(item => this.#nodes.get(item).place);
            product.y = y;
            product.width = Math.max(420, Math.max(0, ...places.map(place => place.x)) + width + side * 2);
            product.height = Math.max(0, ...places.map(place => place.y)) + height + top + bottom;
            //not a transform, which would put its list of components under the nodes
            product.element.style.cssText = `top: ${y}px; width: ${product.width}px; height: ${product.height}px;`;
            y += product.height + ComponentMap.#PRODUCT_GAP;
            items.forEach(item => {
                const at = this.#placeOf(item);
                this.#nodes.get(item).element.style.transform = `translate(${at.x}px, ${at.y}px)`;
            });
        });
    }

    /* ===== where the nodes go ===== */

    /** gives every node of a product that has no place yet a free one. The others stay where they are */
    #findPlaces(items) {
        const missing = items.filter(item => !this.#nodes.get(item).place);
        if(!missing.length) return;
        const {width, height} = ComponentMap.#NODE, gap = ComponentMap.#GAP, cells = ComponentMap.#layOut(items, this.#classTypes);
        const taken = items.map(item => this.#nodes.get(item).place).filter(Boolean);
        missing.forEach(item => {
            const {column, row} = cells.get(item), place = {x: column * (width + gap.x), y: row * (height + gap.y)};
            while(taken.some(other => Math.abs(other.x - place.x) < width + 10 && Math.abs(other.y - place.y) < height + 10)) place.y += height + gap.y;
            taken.push(place);
            this.#nodes.get(item).place = place;
        });
    }

    /**
     * Each card in the column after the last of those it takes its sizes from, and beside it if there's room
     * @returns {Map<object, {column: number, row: number}>}
     */
    static #layOut(items, classTypes) {
        const order = item => classTypes.indexOf(item.constructor), sorted = [...items].sort((a, b) => order(a) - order(b));
        const parentsOf = item => item.subscriptions.filter(parent => items.includes(parent)), columns = new Map();
        const columnOf = item => {
            if(!columns.has(item)) columns.set(item, Math.max(-1, ...parentsOf(item).map(columnOf)) + 1);
            return columns.get(item);
        };
        const cells = new Map(), nextRow = [];
        const put = (item, row) => {
            const column = columnOf(item);
            row = Math.max(row, nextRow[column] ?? 0);
            nextRow[column] = row + 1;
            cells.set(item, {column, row});
            sorted.filter(child => parentsOf(child).find(parent => columnOf(parent) === columnOf(child) - 1) === item).forEach(child => put(child, row));
        };
        const roots = sorted.filter(item => !parentsOf(item).length);
        //the ones that feed nothing last, so they aren't in the way of the lines
        const isJoined = item => sorted.some(child => parentsOf(child).includes(item));
        [...roots.filter(isJoined), ...roots.filter(item => !isJoined(item))].forEach(item => put(item, 0));
        return cells;
    }

    #tidy() {
        this.#nodes.forEach((node, item) => {
            node.place = null;
            delete item.mapPlace;
        });
        this.#refresh();
        this.#fit();
    }

    /* ===== the lines ===== */

    #updateLinks(items) {
        const wanted = new Map();
        items.forEach(target => target.subscriptions.forEach(source => {
            if(this.#nodes.has(source)) wanted.set(source.ID + ">" + target.ID, {source, target});
        }));
        for(const [key, {group}] of this.#links) {
            if(wanted.has(key)) continue;
            group.remove();
            this.#links.delete(key);
            if(this.#cut.dataset.link === key) this.#cut.hidden = true;
        }
        wanted.forEach((link, key) => {
            if(!this.#links.has(key)) this.#makeLink(key, link);
        });
        this.#drawLinks();
    }

    #makeLink(key, {source, target}) {
        const group = document.createElementNS(ComponentMap.#SVG, "g");
        const [line, hit] = ["cm-line", "cm-hit"].map(className => {
            const path = document.createElementNS(ComponentMap.#SVG, "path");
            path.setAttribute("class", className);
            group.append(path);
            return path;
        });
        group.style.setProperty("--pc-colour", PartCard.colourOf(source));
        hit.addEventListener("pointerenter", event => this.#enterLink(event, key));
        hit.addEventListener("pointerleave", event => this.#leaveLink(event));
        this.#wires.append(group);
        this.#links.set(key, {group, source, target, line, hit});
    }

    static #curve(from, to) {
        const across = to.x - from.x, bend = across > 0 ? Math.min(150, across / 2) : Math.min(150, Math.max(50, -across / 2));
        return `M${from.x} ${from.y}C${from.x + bend} ${from.y} ${to.x - bend} ${to.y} ${to.x} ${to.y}`;
    }

    /** @param {"in"|"out"} side */
    #portOf(item, side) {
        const {x, y} = this.#placeOf(item), {width, height} = ComponentMap.#NODE;
        return {x: side === "out" ? x + width : x, y: y + height / 2};
    }

    /** A line that would go behind other nodes on its way goes along the gap beside its target's row instead */
    #route(source, target, boxes) {
        const from = this.#portOf(source, "out"), to = this.#portOf(target, "in"), {width, height} = ComponentMap.#NODE;
        const between = boxes.filter(({item, x}) => item !== source && item !== target && x > from.x && x + width < to.x);
        //the curve's height at each share of the way
        const heightAt = share => from.y + (to.y - from.y) * share * share * (3 - 2 * share);
        const isBlocked = between.some(({x, y}) => [0, 0.2, 0.4, 0.6, 0.8, 1].some(part => {
            const at = heightAt((x + width * part - from.x) / (to.x - from.x));
            return at > y - 4 && at < y + height + 4;
        }));
        if(!isBlocked) return ComponentMap.#curve(from, to);
        const side = from.y <= to.y ? -1 : 1, lane = to.y + side * (height + ComponentMap.#GAP.y) / 2;
        const start = {x: Math.min(...between.map(({x}) => x)) - 6, y: lane}, end = {x: Math.max(...between.map(({x}) => x)) + width + 6, y: lane};
        return ComponentMap.#curve(from, start) + "L" + end.x + " " + end.y + ComponentMap.#curve(end, to).replace(/^M[^C]*/, "");
    }

    #drawLinks() {
        const boxes = [...this.#nodes.keys()].map(item => ({item, ...this.#placeOf(item)}));
        this.#links.forEach(({source, target, line, hit}) => {
            const d = this.#route(source, target, boxes);
            line.setAttribute("d", d);
            hit.setAttribute("d", d);
        });
    }

    /** the cross comes up on the line, where the mouse is */
    #enterLink(event, key) {
        if(this.#joining || event.buttons) return;
        const {group, hit, source, target} = this.#links.get(key), at = this.#toWorld(event);
        const length = hit.getTotalLength(), steps = 40;
        let best = null;
        for(let i = 2; i <= steps - 2; i++) {
            const point = hit.getPointAtLength(length * i / steps), distance = Math.hypot(point.x - at.x, point.y - at.y);
            if(!best || distance < best.distance) best = {point, distance};
        }
        this.#unmarkLinks();
        group.classList.add("cm-hot");
        this.#cut.dataset.link = key;
        this.#cut.title = "Separate " + PartCard.nameOf(target) + " from " + PartCard.nameOf(source);
        this.#cut.setAttribute("aria-label", this.#cut.title);
        this.#cut.style.transform = `translate(${best.point.x - 13}px, ${best.point.y - 13}px)`;
        this.#cut.hidden = false;
    }

    #leaveLink({relatedTarget}) {
        if(relatedTarget === this.#cut || this.#cut.contains(relatedTarget) || relatedTarget === this.#links.get(this.#cut.dataset.link)?.hit) return;
        this.#cut.hidden = true;
        this.#unmarkLinks();
    }

    #unmarkLinks() {this.#wires.querySelectorAll(".cm-hot").forEach(group => group.classList.remove("cm-hot"));}

    /* ===== the mouse ===== */

    #toWorld({clientX, clientY}) {
        const stage = this.#stage.getBoundingClientRect(), {x, y, scale} = this.#view;
        return {x: (clientX - stage.left - x) / scale, y: (clientY - stage.top - y) / scale};
    }

    /** follows the mouse until it's let go. onEnd isn't told where if the drag was taken away (Escape on a touch screen, another window) */
    #follow(event, onMove, onEnd) {
        const stop = last => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", stop);
            window.removeEventListener("pointercancel", stop);
            onEnd?.(last.type === "pointerup" ? last : null);
        };
        const move = next => {if(next.pointerId === event.pointerId) onMove(next);};
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
    }

    /** dragging the background moves the map */
    #onBackground(event) {
        if(event.button > 1 || event.target.closest(".cm-node, .cm-head > :not(.ts-boxtitle), .cm-cut")) return;
        event.preventDefault();
        const {x, y} = this.#view;
        this.#stage.classList.add("cm-moving");
        this.#follow(event, next => this.#setView({x: x + next.clientX - event.clientX, y: y + next.clientY - event.clientY}), () => this.#stage.classList.remove("cm-moving"));
    }

    #onNode(event, item) {
        if(event.button !== 0 || event.target.closest("button")) return;
        event.preventDefault();
        event.stopPropagation();
        const port = event.target.closest(".cm-port");
        if(port) return this.#startJoining(event, item, port.classList.contains("cm-out"));
        const node = this.#nodes.get(item), start = {...node.place};
        let hasMoved = false;
        node.element.classList.add("cm-held");
        this.#follow(event, next => {
            const dx = next.clientX - event.clientX, dy = next.clientY - event.clientY;
            hasMoved ||= Math.hypot(dx, dy) >= ComponentMap.#CLICK_PX;
            if(!hasMoved) return;
            node.place = {x: Math.max(0, Math.round(start.x + dx / this.#view.scale)), y: Math.max(0, Math.round(start.y + dy / this.#view.scale))};
            this.#layOutProducts();
            this.#drawLinks();
        }, () => {
            node.element.classList.remove("cm-held");
            //saved with the menu
            if(hasMoved) item.mapPlace = node.place;
        });
    }

    /** draws a line from a node's dot, and joins it to the node it's let go on */
    #startJoining(event, item, isFromSource) {
        const ghost = document.createElementNS(ComponentMap.#SVG, "path"), pair = other => isFromSource ? [item, other] : [other, item];
        ghost.setAttribute("class", "cm-ghost");
        ghost.style.setProperty("--pc-colour", isFromSource ? PartCard.colourOf(item) : "#d0d0d3");
        this.#wires.append(ghost);
        this.#joining = {item};
        this.#cut.hidden = true;
        this.element.classList.add("cm-joining");
        this.#nodes.forEach(({element}, other) => element.classList.toggle("cm-can", !ComponentMap.#whyNot(...pair(other))));
        const nodeAt = ({clientX, clientY}) => {
            const element = document.elementFromPoint(clientX, clientY)?.closest(".cm-node");
            return [...this.#nodes].find(([, node]) => node.element === element)?.[0] ?? null;
        };
        let over = null;
        const draw = next => {
            const now = nodeAt(next);
            if(over !== now) {
                this.#nodes.get(over)?.element.classList.remove("cm-over");
                this.#nodes.get(now)?.element.classList.add("cm-over");
                over = now;
            }
            const canJoin = over && !ComponentMap.#whyNot(...pair(over));
            const own = this.#portOf(item, isFromSource ? "out" : "in"), end = canJoin ? this.#portOf(over, isFromSource ? "in" : "out") : this.#toWorld(next);
            ghost.setAttribute("d", isFromSource ? ComponentMap.#curve(own, end) : ComponentMap.#curve(end, own));
        };
        draw(event);
        this.#follow(event, draw, last => {
            const other = last && nodeAt(last);
            this.#joining = null;
            this.element.classList.remove("cm-joining");
            this.#nodes.forEach(({element}) => element.classList.remove("cm-can", "cm-over"));
            const isOnNothing = last && !other && document.elementFromPoint(last.clientX, last.clientY)?.closest(".cm-stage") === this.#stage;
            //the line stays while something is picked for its end
            if(isOnNothing && Math.hypot(last.clientX - event.clientX, last.clientY - event.clientY) > ComponentMap.#LEAST_LINE_PX) return this.#pickNew(item, isFromSource, last, ghost);
            ghost.remove();
            if(other && other !== item) this.#join(...pair(other));
        });
    }

    /* ===== a new node at the end of a line ===== */

    /**
     * Lists the components that can be joined to a node, where its line was let go. The one that's picked is added there and joined.
     * @param {boolean} isFromSource true = the line comes from the node's sizes, so the new one takes them
     * @param {{clientX: number, clientY: number}} event where it was let go
     * @param {SVGElement} ghost the line, taken away once this closes
     */
    #pickNew(item, isFromSource, event, ghost) {
        this.#closePicker?.();
        const at = this.#toWorld(event), stage = this.#stage.getBoundingClientRect(), {width, height} = ComponentMap.#PICKER;
        const picker = document.createElement("div"), search = document.createElement("input"), list = document.createElement("div");
        picker.className = "cm-pick";
        picker.setAttribute("role", "dialog");
        picker.setAttribute("aria-label", "Add a component");
        picker.innerHTML = "<strong></strong>";
        picker.firstChild.textContent = isFromSource ? "Add, using sizes from " + PartCard.nameOf(item) : "Add, giving sizes to " + PartCard.nameOf(item);
        search.type = "text";
        search.placeholder = "Search...";
        search.setAttribute("aria-label", "Search the components");
        search.dataset.serializationSkip = "true";
        list.className = "cm-picklist";
        this.#classTypes.filter(classType => isFromSource ? ComponentMap.#canTake(classType) && SubscriptionManager.canUse(item.constructor, classType) : SubscriptionManager.canUse(classType, item.constructor)).forEach(classType => {
            const button = document.createElement("button");
            button.type = "button";
            button.innerHTML = PartCard.iconHtml(classType.name) + "<span></span>";
            button.lastChild.textContent = PartCard.sentence(classType.DISPLAY_NAME);
            button.addEventListener("click", () => {
                close();
                this.#addAt(classType, item, isFromSource, at);
            });
            list.append(button);
        });
        picker.append(search, list);
        //beside where the line ends, and all of it in the map
        const within = (value, size, whole) => Math.max(6, Math.min(value, whole - size - 6)), x = event.clientX - stage.left, y = event.clientY - stage.top;
        picker.style.left = within(isFromSource ? x + 8 : x - width - 8, width, stage.width) + "px";
        picker.style.top = within(y - 24, Math.min(height, stage.height - 12), stage.height) + "px";
        picker.style.maxHeight = Math.min(height, stage.height - 12) + "px";

        const shown = () => [...list.children].filter(button => !button.hidden);
        const onOutside = ({target}) => {if(!picker.contains(target)) close();};
        const close = () => {
            window.removeEventListener("pointerdown", onOutside, true);
            picker.remove();
            ghost.remove();
            this.#closePicker = null;
        };
        this.#closePicker = close;
        window.addEventListener("pointerdown", onOutside, true);
        ["wheel", "pointerdown", "dblclick"].forEach(type => picker.addEventListener(type, inside => inside.stopPropagation()));
        search.addEventListener("input", () => {
            const wanted = search.value.trim().toLowerCase();
            [...list.children].forEach(button => {button.hidden = !button.textContent.toLowerCase().includes(wanted);});
        });
        picker.addEventListener("keydown", key => {
            if(key.key === "Escape") close();
            else if(key.key === "ArrowDown" || key.key === "ArrowUp") {
                const buttons = shown(), now = buttons.indexOf(document.activeElement), next = now + (key.key === "ArrowDown" ? 1 : -1);
                (next < 0 ? search : buttons[Math.min(next, buttons.length - 1)])?.focus();
            } else return;
            key.preventDefault();
            key.stopPropagation();
        });
        //Enter in a menu is caught before it gets here, and tells its field instead: see catchEnter
        search.addEventListener("change", change => {
            change.stopPropagation();
            if(!change.isTrusted && search.value.trim()) shown()[0]?.click();
        });
        this.#stage.append(picker);
        search.focus({preventScroll: true});
    }

    /** Adds a component with its dot at a place in the world, in the product that's there or else its neighbour's, and joins the two */
    #addAt(classType, neighbour, isFromSource, at) {
        const isIn = ({x, y, width, height}) => at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height;
        const own = Number(neighbour.productNumber), number = [...this.#products].find(([, product]) => isIn(product))?.[0] ?? own;
        const {width, height} = ComponentMap.#NODE, {side, top} = ComponentMap.#PAD, product = this.#products.get(number);
        const place = {x: Math.round(at.x - product.x - side - (isFromSource ? 0 : width)), y: Math.round(at.y - product.y - top - height / 2)};
        const others = [...this.#nodes].filter(([item]) => Number(item.productNumber) === number);
        //past the product's left or top edge: everything in it moves over instead, and the view with it
        const over = {x: Math.max(0, -place.x), y: Math.max(0, -place.y)};
        if(over.x || over.y) {
            others.forEach(([item, node]) => {node.place = item.mapPlace = {x: node.place.x + over.x, y: node.place.y + over.y};});
            place.x += over.x;
            place.y += over.y;
            this.#setView({x: this.#view.x - over.x * this.#view.scale, y: this.#view.y - over.y * this.#view.scale});
        }
        while(others.some(([, node]) => Math.abs(node.place.x - place.x) < width + 10 && Math.abs(node.place.y - place.y) < height + 10)) place.y += ComponentMap.#GAP.y;
        const added = this.#onAdd(classType, number);
        added.mapPlace = place;
        this.#join(...(isFromSource ? [neighbour, added] : [added, neighbour]));
    }

    /* ===== zoom ===== */

    #setView(view) {
        Object.assign(this.#view, view);
        const {x, y, scale} = this.#view;
        this.#world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        this.#stage.style.setProperty("--cm-x", x + "px");
        this.#stage.style.setProperty("--cm-y", y + "px");
        this.#stage.style.setProperty("--cm-dots", 20 * scale + "px");
        this.#zoomLabel.textContent = Math.round(scale * 100) + "%";
    }

    #onWheel(event) {
        //the list of components scrolls by itself
        if(event.target.closest(".TDropdown-list")) return event.stopPropagation();
        event.preventDefault();
        event.stopPropagation();
        const stage = this.#stage.getBoundingClientRect();
        this.#zoomBy(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0013)), {x: event.clientX - stage.left, y: event.clientY - stage.top});
    }

    /** @param {{x: number, y: number}} [at] what stays still, in px of the stage. Its middle otherwise */
    #zoomBy(factor, at = {x: this.#stage.clientWidth / 2, y: this.#stage.clientHeight / 2}) {
        const {x, y, scale} = this.#view, {least, most} = ComponentMap.#ZOOM, next = Math.min(most, Math.max(least, scale * factor)), change = next / scale;
        this.#setView({x: at.x - (at.x - x) * change, y: at.y - (at.y - y) * change, scale: next});
    }

    /** the whole map, never bigger than life */
    #fit() {
        const MARGIN = 16, width = this.#stage.clientWidth, height = this.#stage.clientHeight, products = [...this.#products.values()];
        if(!products.length || !width) return this.#setView({x: MARGIN, y: MARGIN, scale: 1});
        const across = Math.max(...products.map(product => product.width)), down = Math.max(...products.map(product => product.y + product.height));
        const scale = Math.min(1, Math.max(ComponentMap.#ZOOM.least, Math.min((width - MARGIN * 2) / across, (height - MARGIN * 2) / down)));
        this.#setView({scale, x: Math.max(MARGIN, (width - across * scale) / 2), y: Math.max(MARGIN, (height - down * scale) / 2)});
    }

    #isInView(item) {
        const at = this.#placeOf(item), {x, y, scale} = this.#view, {width, height} = ComponentMap.#NODE;
        return at.x * scale + x >= 0 && at.y * scale + y >= 0 && (at.x + width) * scale + x <= this.#stage.clientWidth && (at.y + height) * scale + y <= this.#stage.clientHeight;
    }
}
