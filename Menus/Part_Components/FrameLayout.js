/**
 * The sizes of one welded frame (mm), for the Frame card. The drawing, the cut list, the lengths and the areas all come from here, so they can't disagree.
 * A frame can be made in several pieces (Frame Pieces X / Y), which are all the same. Uprights and rails inside a piece are spaced so the gaps between them are equal.
 */
class FrameLayout {
    /**
     * @param {{width: number, height: number, section: {face: number, depth: number, wall: number}, isAngle: boolean, verticals: number, horizontals: number,
     *   piecesX: number, piecesY: number, isMitred: boolean, isVerticalFull: boolean}} options face = the section's width seen from the front. isVerticalFull = the uprights run right through and the rails are cut to fit between them
     */
    constructor({width, height, section, isAngle = false, verticals = 0, horizontals = 0, piecesX = 1, piecesY = 1, isMitred = true, isVerticalFull = true}) {
        Object.assign(this, {width, height, section, isAngle, verticals, horizontals, piecesX, piecesY, isMitred, isVerticalFull});
        this.pieceWidth = width / piecesX;
        this.pieceHeight = height / piecesY;
        const {face} = section;
        /** the clear gaps between the members, across and down */
        this.gapX = (this.pieceWidth - face * (2 + verticals)) / (verticals + 1);
        this.gapY = (this.pieceHeight - face * (2 + horizontals)) / (horizontals + 1);
        /** false = the section is too wide for everything to fit */
        this.fits = this.gapX > 0 && this.gapY > 0;
        /** one piece's: {key, label, length, cut, isUp, points}. points = its outline, from the piece's top left corner. The same key = the same cut */
        this.members = this.#makeMembers();
        /** back-stays: set afterwards, because they go by the frame. @type {FrameStays|null} */
        this.stays = null;
    }

    get pieces() {return this.piecesX * this.piecesY;}

    #makeMembers() {
        const {pieceWidth: w, pieceHeight: h, gapX, gapY, verticals, horizontals, isMitred, isVerticalFull, section: {face: f}} = this, members = [];
        const add = (label, isUp, cut, length, points) => {if(length > 0) members.push({label, isUp, cut, length, points});};
        //an outline starts with its outer edge, which is where an angle's other leg is
        const box = (label, x, y, boxW, boxH, isUp, outer = isUp ? 3 : 0) => {
            const corners = [[x, y], [x + boxW, y], [x + boxW, y + boxH], [x, y + boxH]];
            add(label, isUp, "straight", isUp ? boxH : boxW, [...corners.slice(outer), ...corners.slice(0, outer)]);
        };
        if(isMitred) {
            add("Outer Horizontal", false, "mitred", w, [[0, 0], [w, 0], [w - f, f], [f, f]]);
            add("Outer Horizontal", false, "mitred", w, [[w, h], [0, h], [f, h - f], [w - f, h - f]]);
            add("Outer Vertical", true, "mitred", h, [[0, h], [0, 0], [f, f], [f, h - f]]);
            add("Outer Vertical", true, "mitred", h, [[w, 0], [w, h], [w - f, h - f], [w - f, f]]);
        } else {
            const inX = isVerticalFull ? f : 0, inY = isVerticalFull ? 0 : f;
            box("Outer Horizontal", inX, 0, w - 2 * inX, f, false);
            box("Outer Horizontal", inX, h - f, w - 2 * inX, f, false, 2);
            box("Outer Vertical", 0, inY, f, h - 2 * inY, true);
            box("Outer Vertical", w - f, inY, f, h - 2 * inY, true, 1);
        }
        for(let i = 0; i < verticals; i++) {
            const x = f + gapX + i * (gapX + f);
            if(isVerticalFull) box("Internal Vertical", x, f, f, h - 2 * f, true);
            else for(let part = 0; part <= horizontals; part++) box("Internal Vertical", x, f + part * (gapY + f), f, gapY, true);
        }
        for(let i = 0; i < horizontals; i++) {
            const y = f + gapY + i * (gapY + f);
            if(!isVerticalFull) box("Internal Horizontal", f, y, w - 2 * f, f, false);
            else for(let part = 0; part <= verticals; part++) box("Internal Horizontal", f + part * (gapX + f), y, gapX, f, false);
        }
        const keys = new Map();
        for(const member of members) {
            const same = member.label + roundNumber(member.length, 2);
            if(!keys.has(same)) keys.set(same, String.fromCharCode(65 + keys.size));
            member.key = keys.get(same);
        }
        return members;
    }

    /** What to cut for the whole frame. @returns {{key: string, label: string, cut: string, length: number, qty: number}[]} length = its longest edge */
    get cutList() {
        const list = new Map();
        for(const {key, label, cut, length} of this.members) {
            if(!list.has(key)) list.set(key, {key, label, cut, length: roundNumber(length, 2), qty: 0});
            list.get(key).qty += this.pieces;
        }
        return [...list.values()];
    }

    /** the whole frame's, in mm */
    get totalLength() {return this.cutList.reduce((total, {qty, length}) => total + qty * length, 0);}

    /** The whole frame's welds: the corners, where a member ends against another (tees), and where a rail is cut for an upright it crosses, or the other way round (crosses) */
    get joints() {
        const {verticals, horizontals, pieces} = this;
        return {corners: 4 * pieces, tees: 2 * (verticals + horizontals) * pieces, crosses: verticals * horizontals * pieces};
    }

    /** The middles of the uprights, across the whole frame. Two that stand against each other, where pieces meet, count as one */
    get uprights() {
        const {face} = this.section, all = this.places.slice(0, this.piecesX).flatMap(({x}) => [face / 2, ...Array.from({length: this.verticals}, (_, i) => face * 1.5 + this.gapX + i * (this.gapX + face)), this.pieceWidth - face / 2].map(at => x + at));
        return all.filter((at, i) => i === 0 || at - all[i - 1] > face * 1.5);
    }

    /** What there is to paint on the whole frame, in m²: every outside face of every member, without the ends that are welded against another one. Not the inside of a tube, and not the back-stays */
    get surfaceArea() {
        const {face, depth} = this.section, round = 2 * (face + depth), end = FrameLayout.endArea(this.section, this.isAngle);
        const onePiece = this.members.reduce((total, {label, cut, length}) => total + round * (cut === "mitred" ? length - face : length) - (label.startsWith("Internal") ? 2 * end : 0), 0);
        return onePiece * this.pieces / 1e6;
    }

    /** how much one cut end covers, in mm² */
    static endArea({face, depth, wall}, isAngle) {return isAngle && wall ? wall * (face + depth - wall) : face * depth;}

    /** The room it takes up: width x height, in m² */
    get boundingArea() {return this.width * this.height / 1e6;}

    /** Where each piece starts. @returns {{x: number, y: number}[]} */
    get places() {return Array.from({length: this.pieces}, (_, i) => ({x: i % this.piecesX * this.pieceWidth, y: Math.floor(i / this.piecesX) * this.pieceHeight}));}

    /** The drawing that's kept with the part, for its SVG button: each member is a shape, real size, and its letter is only a note */
    toPartSvg() {
        const mm = svg_mmToPixel(1), f = value => roundNumber(value * mm, 2), {face} = this.section, shapes = [], notes = [];
        for(const {x, y} of this.places) for(const {points, key} of this.members) {
            shapes.push(`<path d="M${points.map(([px, py]) => f(x + px) + " " + f(y + py)).join("L")}Z" fill="#8f98a3" stroke="#23272c" data-tsvg-stroke="1"/>`);
            const xs = points.map(point => point[0]), ys = points.map(point => point[1]), left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left, h = Math.max(...ys) - top;
            notes.push(`<text x="${f(x + left + w / 2)}" y="${f(y + top + h / 2)}" data-tsvg-room="${f(Math.max(w, face * 2))} ${f(Math.max(h, face * 2))}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-weight="700" fill="#14171b" stroke="#fff" paint-order="stroke" data-tsvg-stroke="4"><tspan x="${f(x + left + w / 2)}">${key}</tspan></text>`);
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(this.width)} ${f(this.height)}"><g id="mainGcreatedByT">${shapes.join("")}<g data-tsvg-info="above" pointer-events="none">${notes.join("")}</g></g></svg>`;
    }
}

/**
 * Back-stays: braces from the back of a frame down to the roof it stands on. All the same, side by side. mm.
 * Seen from the side, x = how far behind the frame, y = how far above its bottom.
 */
class FrameStays {
    /**
     * @param {FrameLayout} frame
     * @param {{count: number, section: {face: number, depth: number, wall: number}, isAngle: boolean, height: number, distance: number, clearance: number, fall: number,
     *   plate: {width: number, length: number, thickness: number}|null, isBolted: boolean}} options height = from the frame's bottom to the middle of a stay's top end, distance = from the frame's back to the middle of its foot,
     *   clearance = from the roof up to the frame's bottom, fall = the roof's slope in degrees, down and away behind the frame (minus: up). plate = under each foot, and with isBolted one at the frame too
     */
    constructor(frame, {count, section, isAngle = false, height, distance, clearance = 0, fall = 0, plate = null, isBolted = false}) {
        Object.assign(this, {frame, count, section, isAngle, height, distance, clearance, fall, plate, isBolted: isBolted && !!plate});
        const slope = fall * Math.PI / 180, thick = plate?.thickness ?? 0, face = this.isBolted ? thick : 0;
        /** straight up from the roof */
        this.up = [Math.sin(slope), Math.cos(slope)];
        /** where the foot is on the roof, and the ends of the stay's middle line */
        this.foot = [distance, this.roofAt(distance)];
        const start = [face, height], end = [this.foot[0] + this.up[0] * thick, this.foot[1] + this.up[1] * thick], long = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
        const way = [(end[0] - start[0]) / long, (end[1] - start[1]) / long], half = section.depth / 2;
        const edge = side => {
            const at = [start[0] - way[1] * half * side, start[1] + way[0] * half * side], across = this.up[0] * way[0] + this.up[1] * way[1];
            const along = distance => [at[0] + way[0] * distance, at[1] + way[1] * distance];
            return [along((face - at[0]) / way[0]), along((this.up[0] * (end[0] - at[0]) + this.up[1] * (end[1] - at[1])) / across)];
        };
        const [top, bottom] = [edge(1), edge(-1)], size = ([[x1, y1], [x2, y2]]) => Math.hypot(x2 - x1, y2 - y1);
        /** one stay's outline: along its top edge from the frame to its foot, and back along the bottom one */
        this.points = [top[0], top[1], bottom[1], bottom[0]];
        /** what to cut: its longest edge */
        this.length = roundNumber(Math.max(size(top), size(bottom)), 1);
        this.middleLength = long;
        /** degrees: how steep it is, and how far each end's cut is from square */
        this.angle = Math.atan2(-way[1], way[0]) * 180 / Math.PI;
        this.cuts = [this.angle, 90 - (this.angle - fall)].map(cut => roundNumber(Math.abs(cut), 1));
        /** @type {{x: number, isBacked: boolean}[]} across the frame. isBacked = there's an upright for it */
        this.places = this.#places();
    }

    /** the roof's height */
    roofAt(x) {return -this.clearance - x * Math.tan(this.fall * Math.PI / 180);}

    /** on the uprights, spread out evenly; with more stays than uprights, evenly across */
    #places() {
        const {uprights} = this.frame, {count} = this;
        if(count <= uprights.length) return Array.from({length: count}, (_, i) => ({x: uprights[count === 1 ? uprights.length >> 1 : Math.round(i * (uprights.length - 1) / (count - 1))], isBacked: true}));
        const [first, last] = [uprights[0], uprights.at(-1)], reach = this.frame.section.face / 2;
        return Array.from({length: count}, (_, i) => first + i * (last - first) / (count - 1)).map(x => ({x, isBacked: uprights.some(upright => Math.abs(upright - x) <= reach)}));
    }

    /** What's wrong or worth a look, in words. @returns {string[]} */
    get warnings() {
        const list = [], loose = this.places.filter(({isBacked}) => !isBacked).length, [topY] = this.points.map(([, y]) => y).sort((a, b) => b - a);
        if(!(this.height > 0 && this.distance > 0) || this.angle <= 0) return ["The back-stays need a height up the frame and a distance back that make them slope down to the roof."];
        if(topY > this.frame.height) list.push("The top of the back-stays is above the frame. Fix them lower.");
        if(this.angle > 70) list.push("The back-stays are very steep, so they hold the frame back less. Put their feet further back.");
        if(loose) list.push(loose + (loose === 1 ? " back-stay has" : " back-stays have") + " no upright to be fixed to. Add verticals or use fewer.");
        return list;
    }

    /** the whole frame's */
    get totalLength() {return this.count * this.length;}
    get plateCount() {return this.plate ? this.count * (this.isBolted ? 2 : 1) : 0;}
    /** ends that are welded: at the frame (to it, or to the plate that's bolted on), and to the plate under the foot */
    get welds() {return this.count * (this.plate ? 2 : 1);}

    /** to paint, in m²: every outside face of the stays, and both faces of the plates less what's welded on */
    get surfaceArea() {
        const {face, depth} = this.section, plates = this.plate ? this.plateCount * (2 * this.plate.width * this.plate.length - FrameLayout.endArea(this.section, this.isAngle)) : 0;
        return (this.count * 2 * (face + depth) * this.middleLength + plates) / 1e6;
    }

    /** One stay from the side, real size, for its part's SVG button. The frame, plates and roof are only notes */
    toPartSvg() {
        const mm = svg_mmToPixel(1), {height, section: {depth}} = this.frame, f = value => roundNumber(value * mm, 2), line = points => "M" + points.map(([x, y]) => f(x) + " " + f(height - y)).join("L") + "Z";
        const roof = [[-depth * 2, this.roofAt(-depth * 2)], [this.distance * 1.15, this.roofAt(this.distance * 1.15)]];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-depth * 2)} 0 ${f(depth * 2 + this.distance * 1.15)} ${f(height - Math.min(roof[0][1], roof[1][1]))}"><g id="mainGcreatedByT"><g data-tsvg-info="1" pointer-events="none">
            <path d="${line([[-depth, 0], [0, 0], [0, height], [-depth, height]])}" fill="#d5dade" stroke="#8b939c" data-tsvg-stroke="1"/>${this.platePoints.map(points => `<path d="${line(points)}" fill="#6b727c" stroke="#3c4249" data-tsvg-stroke="1"/>`).join("")}
            <path d="M${roof.map(([x, y]) => f(x) + " " + f(height - y)).join("L")}" fill="none" stroke="#3c4249" data-tsvg-stroke="2"/></g><path d="${line(this.points)}" fill="#8f98a3" stroke="#23272c" data-tsvg-stroke="1"/></g></svg>`;
    }

    /** the plates' outlines from the side: the one under the foot, and the one at the frame */
    get platePoints() {
        if(!this.plate) return [];
        const {length, thickness} = this.plate, [nx, ny] = this.up, along = [ny, -nx], [x, y] = this.foot, at = (a, b) => [x + along[0] * a + nx * b, y + along[1] * a + ny * b];
        const foot = [at(-length / 2, 0), at(length / 2, 0), at(length / 2, thickness), at(-length / 2, thickness)];
        return this.isBolted ? [foot, [[0, this.height - length / 2], [thickness, this.height - length / 2], [thickness, this.height + length / 2], [0, this.height + length / 2]]] : [foot];
    }
}

/**
 * The Frame card's drawing: the frame with its sizes, the section it's made from and the cut list, where pointing at a cut shows where it goes. Styles: .fd-* in Styles_Sales.css.
 * It's drawn again whenever its box changes size, because a closed card has none: fitting it once, while the card was closed, is what used to cut it off.
 */
class FrameDrawing {
    static #MOST_ZOOM = 12;
    static #id = 0;

    #box;
    #stage;
    #side;
    #tabs;
    #frames = []; //[{layout, qty, isAluminium}]
    #shown = 0;
    #view = {zoom: 1, x: 0, y: 0}; //x, y = how far it's been dragged, in px
    #gradient = "fdMetal" + FrameDrawing.#id++;
    #look = "front"; //or "side" (with back-stays), or "3d"
    #views;
    #hint;
    #space; //where the 3D goes
    /** @type {FrameScene|null} only while it's seen */
    #scene = null;

    constructor(parent) {
        this.#box = document.createElement("div");
        this.#box.className = "fd-box";
        this.#box.innerHTML = `<div class="fd-main"><div class="fd-top"><div class="fd-views" role="group" aria-label="View">${[["front", "Front"], ["side", "Side"], ["3d", "3D"]].map(([look, name]) => `<button type="button" data-look="${look}">${name}</button>`).join("")}</div><div class="fd-tabs" role="group" aria-label="Frame"></div></div>
            <div class="fd-stage"></div><div class="fd-3d" hidden></div><div class="fd-zoom"><span></span><button type="button" title="Zoom out" aria-label="Zoom out">−</button><button type="button" title="Show all of it">Fit</button><button type="button" title="Zoom in" aria-label="Zoom in">+</button></div></div>
            <div class="fd-side"></div>`;
        parent.append(this.#box);
        this.#stage = this.#box.querySelector(".fd-stage");
        this.#side = this.#box.querySelector(".fd-side");
        this.#tabs = this.#box.querySelector(".fd-tabs");
        this.#space = this.#box.querySelector(".fd-3d");
        this.#hint = this.#box.querySelector(".fd-zoom > span");
        this.#views = this.#box.querySelectorAll(".fd-views > button");
        this.#views.forEach(button => button.addEventListener("click", () => this.#lookFrom(button.dataset.look)));
        const [out, fit, closer] = this.#box.querySelectorAll(".fd-zoom > button");
        out.addEventListener("click", () => this.#zoomBy(1 / 1.4));
        closer.addEventListener("click", () => this.#zoomBy(1.4));
        fit.addEventListener("click", () => this.#fit());
        this.#stage.addEventListener("wheel", event => {
            if(!event.ctrlKey) return; //the card scrolls
            event.preventDefault();
            const {left, top} = this.#stage.getBoundingClientRect();
            this.#zoomBy(Math.exp(-event.deltaY / 400), {x: event.clientX - left, y: event.clientY - top});
        }, {passive: false});
        this.#stage.addEventListener("pointerdown", event => this.#drag(event));
        for(const type of ["pointerover", "pointerout"]) this.#box.addEventListener(type, event => this.#point(type === "pointerover" ? event.target.closest("[data-cut]")?.dataset.cut : undefined));
        const observer = new ResizeObserver(() => this.#draw());
        observer.observe(this.#stage);
        observer.observe(this.#space);
        this.#lookFrom("front");
    }

    #lookFrom(look) {
        this.#look = look;
        const is3D = look === "3d";
        this.#views.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.look === look)));
        this.#stage.hidden = is3D;
        this.#space.hidden = !is3D;
        this.#hint.textContent = is3D ? "Drag to turn, right-drag to move, Ctrl + scroll to zoom" : "Ctrl + scroll to zoom, drag to move";
        if(!is3D) this.#close3D();
        this.#fit();
    }

    #close3D() {
        this.#scene?.dispose();
        this.#scene = null;
    }

    /** @param {{layout: FrameLayout, qty: number, isAluminium: boolean}[]} frames one for each size the card takes */
    show(frames) {
        this.#frames = frames;
        this.#shown = Math.min(this.#shown, Math.max(frames.length - 1, 0));
        this.#box.classList.toggle("fd-empty", frames.length === 0);
        const hasStays = !!frames[this.#shown]?.layout.stays;
        this.#box.classList.toggle("fd-hasstays", hasStays);
        if(this.#look === "side" && !hasStays) this.#lookFrom("front");
        this.#tabs.replaceChildren(...(frames.length < 2 ? [] : frames.map(({layout, qty}, i) => {
            const tab = document.createElement("button");
            tab.type = "button";
            tab.textContent = (qty > 1 ? qty + " of " : "") + roundNumber(layout.width, 1) + " × " + roundNumber(layout.height, 1);
            tab.setAttribute("aria-pressed", String(i === this.#shown));
            tab.addEventListener("click", () => {
                this.#shown = i;
                this.#view = {zoom: 1, x: 0, y: 0};
                this.show(this.#frames);
            });
            return tab;
        })));
        this.#showSide();
        this.#draw();
    }

    #fit() {
        this.#scene?.fit();
        this.#view = {zoom: 1, x: 0, y: 0};
        this.#draw();
    }

    /** @param {{x: number, y: number}} [at] what stays where it is, in px from the drawing's corner. Its middle when left out */
    #zoomBy(factor, at = {x: this.#stage.clientWidth / 2, y: this.#stage.clientHeight / 2}) {
        if(this.#scene) return this.#scene.zoomBy(factor);
        const {zoom, x, y} = this.#view, next = Math.min(Math.max(zoom * factor, 1), FrameDrawing.#MOST_ZOOM), share = next / zoom;
        const middle = {x: this.#stage.clientWidth / 2, y: this.#stage.clientHeight / 2};
        this.#view = next === 1 ? {zoom: 1, x: 0, y: 0} : {zoom: next, x: (at.x - middle.x) * (1 - share) + x * share, y: (at.y - middle.y) * (1 - share) + y * share};
        this.#draw();
    }

    #drag(event) {
        if(event.button !== 0 || this.#view.zoom === 1) return;
        event.preventDefault();
        const {x, y} = this.#view, {clientX, clientY, pointerId} = event, stop = new AbortController();
        this.#stage.setPointerCapture(pointerId);
        this.#stage.addEventListener("pointermove", move => {
            Object.assign(this.#view, {x: x + move.clientX - clientX, y: y + move.clientY - clientY});
            this.#draw();
        }, {signal: stop.signal});
        for(const type of ["pointerup", "pointercancel"]) this.#stage.addEventListener(type, () => stop.abort(), {signal: stop.signal});
    }

    /** Lights up one cut, in the drawing and in the list */
    #point(key) {
        this.#box.classList.toggle("fd-pointing", key !== undefined);
        this.#box.querySelectorAll("[data-cut]").forEach(element => element.classList.toggle("fd-on", element.dataset.cut === key));
        this.#scene?.point(key);
    }

    #showSide() {
        const frame = this.#frames[this.#shown];
        if(!frame) {
            this.#side.replaceChildren();
            return;
        }
        const {layout, qty} = frame, mm = value => roundNumber(value, 1), total = value => roundNumber(value * qty, 2);
        this.#side.innerHTML = `<div class="fd-section">${this.#sectionSvg(layout)}</div>
            <div class="fd-cuts"><b>Cut list${qty > 1 ? " for each" : ""}</b>${layout.cutList.map(({key, qty: count, length, label, cut}) =>
                `<div data-cut="${key}"><i>${key}</i><span>${count} × ${mm(length)} mm</span><small>${label.replace("Horizontal", "rail").replace("Vertical", "upright")}${cut === "mitred" ? ", mitred" : ""}</small></div>`).join("")}${layout.stays ? this.#staysList(layout.stays) : ""}</div>
            <dl class="fd-totals"><div><dt>Length</dt><dd>${total((layout.totalLength + (layout.stays?.totalLength ?? 0)) / 1000)} m</dd></div><div><dt>Surface area</dt><dd>${total(layout.surfaceArea + (layout.stays?.surfaceArea ?? 0))} m²</dd></div><div><dt>Bounding area</dt><dd>${total(layout.boundingArea)} m²</dd></div></dl>`;
    }

    #staysList({count, length, cuts: [top, foot], plate, plateCount}) {
        const plates = plate ? `<div data-cut="P"><i>P</i><span>${plateCount} × ${plate.width} × ${plate.length} × ${plate.thickness}</span><small>Plate for the back-stays</small></div>` : "";
        return `<div data-cut="S"><i>S</i><span>${count} × ${roundNumber(length, 1)} mm</span><small>Back-stay, cut ${top}° at the frame, ${foot}° at the foot</small></div>` + plates;
    }

    /** What the section looks like from its end, as it stands in the frame: its face across */
    #sectionSvg({section: {face, depth, wall}, isAngle}) {
        const scale = 62 / Math.max(face, depth), w = face * scale, h = depth * scale, t = Math.max((wall || Math.min(face, depth) * 0.06) * scale, 1.5), x = 30 + (62 - w) / 2, y = 8 + (62 - h) / 2;
        const shape = isAngle ? `M${x} ${y}h${t}v${h - t}h${w - t}v${t}h${-w}Z` : `M${x} ${y}h${w}v${h}h${-w}ZM${x + t} ${y + t}v${h - 2 * t}h${w - 2 * t}v${-(h - 2 * t)}Z`;
        const line = `M${x} ${y + h + 7}h${w}M${x} ${y + h + 4}v6M${x + w} ${y + h + 4}v6M${x - 7} ${y}v${h}M${x - 10} ${y}h6M${x - 10} ${y + h}h6`, mm = value => roundNumber(value, 1);
        return `<svg viewBox="0 0 110 96" role="img" aria-label="Section: face ${mm(face)}, depth ${mm(depth)}, wall ${mm(wall)} mm"><path class="fd-profile" d="${shape}" style="fill:#a9b2bc !important"/><path class="fd-line" d="${line}"/>
            <text x="${x + w / 2}" y="${y + h + 18}">${mm(face)}</text><text x="${x - 14}" y="${y + h / 2}" transform="rotate(-90 ${x - 14} ${y + h / 2})">${mm(depth)}</text></svg>
            <div><b>Section</b><span>Face ${mm(face)} mm</span><span>Depth ${mm(depth)} mm</span>${wall ? `<span>Wall ${mm(wall)} mm</span>` : ""}</div>`;
    }

    #draw() {
        const frame = this.#frames[this.#shown], is3D = this.#look === "3d", room = {w: this.#stage.clientWidth, h: this.#stage.clientHeight};
        this.#box.classList.toggle("fd-zoomed", this.#view.zoom > 1 && !is3D);
        this.#box.classList.toggle("fd-nofit", !!frame && !frame.layout.fits);
        if(is3D) {
            //not while the card or menu is closed
            if(!frame?.layout.fits || !this.#space.clientWidth) return this.#close3D();
            this.#scene ??= new FrameScene(this.#space);
            this.#scene.show(frame);
            return;
        }
        if(!frame) {
            this.#stage.innerHTML = "<p>Join a Size card to this one, or enter its size, to see the frame.</p>";
            return;
        }
        if(!room.w || !room.h) return; //the card is closed: it's drawn once it's open
        if(!frame.layout.fits) {
            this.#stage.innerHTML = `<p class="fd-wrong">This section doesn't fit: ${frame.layout.gapX <= 0 ? "the uprights leave no gap across" : "the rails leave no gap down"}. Use fewer of them or a smaller section.</p>`;
            return;
        }
        if(this.#look === "side") this.#drawSide(frame, room);
        else this.#drawFront(frame, room);
    }

    /**
     * Where things go in the picture, for something of a size with some room round it, as it's zoomed and dragged now. null = the stage had to change height, and it's drawn again
     * @returns {{scale: number, atX: (mm: number) => number, atY: (mm: number) => number}|null}
     */
    #scaleTo({width, height}, edge, room, tallest = 350) {
        const ideal = Math.round(Math.min(Math.max((room.w - edge.left - edge.right) * height / width + edge.top + edge.bottom, 230), tallest));
        if(Math.abs(ideal - room.h) > 1) {
            this.#stage.style.height = ideal + "px";
            return null;
        }
        const {zoom, x, y} = this.#view, fit = Math.min((room.w - edge.left - edge.right) / width, (room.h - edge.top - edge.bottom) / height), scale = Math.max(fit, 1e-4) * zoom;
        const middle = {x: edge.left + (room.w - edge.left - edge.right) / 2, y: edge.top + (room.h - edge.top - edge.bottom) / 2};
        return {
            scale,
            atX: value => roundNumber(room.w / 2 + (middle.x - room.w / 2) * zoom + x + (value - width / 2) * scale, 2),
            atY: value => roundNumber(room.h / 2 + (middle.y - room.h / 2) * zoom + y + (value - height / 2) * scale, 2)
        };
    }

    /** One size along a line (isUp: down a side), from a to b px. Left out when it has no room for its words */
    static #size(a, b, at, words, isUp = false) {
        words = String(words);
        if(b - a < words.length * 7 + 8) return "";
        const centre = (a + b) / 2, [x, y] = isUp ? [at, centre] : [centre, at];
        const line = isUp ? `M${at} ${a}V${b}M${at - 4} ${a}h8M${at - 4} ${b}h8` : `M${a} ${at}H${b}M${a} ${at - 4}v8M${b} ${at - 4}v8`;
        return `<path class="fd-line" d="${line}"/><text class="fd-size" x="${x}" y="${y}"${isUp ? ` transform="rotate(-90 ${x} ${y})"` : ""}>${words}</text>`;
    }

    /** The frame, one back-stay and the roof, from the side */
    #drawSide({layout, isAluminium}, room) {
        const {height, stays, section: {depth}} = layout, mm = value => roundNumber(value, 1), past = Math.max(stays.distance * 0.06, 60), from = -depth - past, to = stays.distance + Math.max(past, (stays.plate?.length ?? 0) * 0.6);
        const roof = [from, to].map(x => [x, stays.roofAt(x)]), low = Math.min(roof[0][1], roof[1][1], stays.foot[1]), high = Math.max(height, roof[0][1], roof[1][1]), edge = {left: 66, top: 22, right: 20, bottom: 40};
        const places = this.#scaleTo({width: to - from, height: high - low}, edge, room, 440);
        if(!places) return;
        const atX = x => places.atX(x - from), atY = y => places.atY(high - y), path = points => "M" + points.map(([x, y]) => atX(x) + " " + atY(y)).join("L");
        const [topStart, topEnd, lowEnd, lowStart] = stays.points, tag = {x: (atX(topStart[0]) + atX(topEnd[0]) + atX(lowEnd[0]) + atX(lowStart[0])) / 4, y: (atY(topStart[1]) + atY(topEnd[1]) + atY(lowEnd[1]) + atY(lowStart[1])) / 4};
        const [light, metal, dark] = FrameDrawing.#metal(isAluminium), left = atX(from) - 4;
        this.#stage.innerHTML = `<svg width="${room.w}" height="${room.h}" role="img" aria-label="Back-stay from the side: ${mm(stays.length)} mm"><defs><linearGradient id="${this.#gradient}"><stop offset="0" stop-color="${metal}"/><stop offset=".3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
            <path class="fd-roof" d="${path(roof)}"/>
            <g><title>Frame, ${mm(height)} mm high</title><path d="${path([[-depth, 0], [0, 0], [0, height], [-depth, height]])}Z" style="fill:url(#${this.#gradient}) !important"/></g>
            <g data-cut="S"><title>Back-stay: ${mm(stays.length)} mm along its longest edge</title><path d="${path(stays.points)}Z" style="fill:${metal} !important"/></g>
            <g data-cut="P">${stays.platePoints.map(points => `<path d="${path(points)}Z" style="fill:${dark} !important"/>`).join("")}</g>
            ${FrameDrawing.#size(atY(height), atY(0), left - 28, mm(height), true)}${FrameDrawing.#size(atY(stays.height), atY(0), left, mm(stays.height), true)}${stays.clearance ? FrameDrawing.#size(atY(0), atY(-stays.clearance), left, mm(stays.clearance), true) : ""}
            ${FrameDrawing.#size(atX(0), atX(stays.distance), atY(low) + 24, mm(stays.distance))}
            <text class="fd-size" x="${tag.x}" y="${tag.y - 24}">${mm(stays.length)} mm at ${mm(stays.angle)}°</text><g class="fd-tag" data-cut="S"><circle cx="${tag.x}" cy="${tag.y}" r="8.5"/><text x="${tag.x}" y="${tag.y}">S</text></g></svg>`;
    }

    /** light, middle and dark */
    static #metal(isAluminium) {return isAluminium ? ["#f2f6f9", "#c3ced8", "#93a1ae"] : ["#d3d8dd", "#98a1ab", "#69727c"];}

    #drawFront({layout, isAluminium}, room) {
        const {width, height, pieceWidth, pieceHeight, piecesX, piecesY, verticals, horizontals, gapX, gapY, section: {face}} = layout;
        //rows of sizes: the overall ones on the top and left, the gaps and pieces on the bottom and right
        const right = (horizontals ? 1 : 0) + (piecesY > 1 ? 1 : 0), below = (verticals ? 1 : 0) + (piecesX > 1 ? 1 : 0), ROW = 24;
        const places = this.#scaleTo(layout, {left: 42, top: 38, right: 20 + right * ROW, bottom: 20 + below * ROW}, room);
        if(!places) return;
        const {scale, atX, atY} = places, mm = value => roundNumber(value, 1), long = face * scale;

        //the letters go over everything, each in the middle of a gap so that no other member crosses it
        const tags = [], members = layout.places.map((place, piece) => layout.members.map(({points, isUp, key, label, length, cut}) => {
            const xs = points.map(point => point[0]), ys = points.map(point => point[1]), [left, across] = [Math.min(...xs), Math.max(...xs)], [top, down] = [Math.min(...ys), Math.max(...ys)];
            if(piece === 0 && length * scale > 30) {
                const x = atX(!isUp && verticals && across - left > gapX + 1 ? face + gapX / 2 : (left + across) / 2), y = atY(isUp && horizontals && down - top > gapY + 1 ? face + gapY / 2 : (top + down) / 2);
                tags.push(`<g class="fd-tag" data-cut="${key}"><circle cx="${x}" cy="${y}" r="8.5"/><text x="${x}" y="${y}">${key}</text></g>`);
            }
            return `<g data-cut="${key}"><title>${label}: ${mm(length)} mm${cut === "mitred" ? ", mitred" : ""}</title><path d="M${points.map(([x, y]) => atX(place.x + x) + " " + atY(place.y + y)).join("L")}Z" style="fill:url(#${this.#gradient}${isUp ? "Up" : ""}) !important"/></g>`;
        }).join("")).join("");

        /** one size along the top or bottom (isUp: down a side), off = px from the frame's edge */
        const size = (from, to, off, {isUp = false, isFar = false} = {}) => {
            const [a, b] = isUp ? [atY(from), atY(to)] : [atX(from), atX(to)], at = isUp ? isFar ? atX(width) + off : atX(0) - off : isFar ? atY(height) + off : atY(0) - off;
            return FrameDrawing.#size(a, b, at, mm(to - from), isUp);
        };
        //where the back-stays are fixed, behind it
        for(const {x, isBacked} of layout.stays?.places ?? []) {
            const at = {x: atX(x), y: atY(height - layout.stays.height)};
            tags.push(`<g class="fd-tag fd-staytag${isBacked ? "" : " fd-loose"}" data-cut="S"><title>Back-stay, fixed ${mm(layout.stays.height)} mm up${isBacked ? "" : ". There's no upright here"}</title><circle cx="${at.x}" cy="${at.y}" r="8.5"/><text x="${at.x}" y="${at.y}">S</text></g>`);
        }
        const sizes = [size(0, width, 22), size(0, height, 22, {isUp: true})];
        for(let i = 0; verticals && i <= verticals; i++) sizes.push(size(face + i * (gapX + face), face + i * (gapX + face) + gapX, 20, {isFar: true}));
        for(let i = 0; horizontals && i <= horizontals; i++) sizes.push(size(face + i * (gapY + face), face + i * (gapY + face) + gapY, 20, {isUp: true, isFar: true}));
        for(let i = 0; piecesX > 1 && i < piecesX; i++) sizes.push(size(i * pieceWidth, (i + 1) * pieceWidth, 20 + (verticals ? ROW : 0), {isFar: true}));
        for(let i = 0; piecesY > 1 && i < piecesY; i++) sizes.push(size(i * pieceHeight, (i + 1) * pieceHeight, 20 + (horizontals ? ROW : 0), {isUp: true, isFar: true}));

        const [light, metal, dark] = FrameDrawing.#metal(isAluminium);
        const stops = `<stop offset="0" stop-color="${metal}"/><stop offset=".3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>`;
        this.#stage.innerHTML = `<svg width="${room.w}" height="${room.h}" class="${long < 5 ? "fd-thin" : ""}" role="img" aria-label="Frame ${mm(width)} x ${mm(height)} mm"><defs><linearGradient id="${this.#gradient}" x2="0" y2="1">${stops}</linearGradient><linearGradient id="${this.#gradient}Up">${stops}</linearGradient></defs>${members}${sizes.join("")}${tags.join("")}</svg>`;
    }
}
