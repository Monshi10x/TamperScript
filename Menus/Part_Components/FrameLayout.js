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
    }

    get pieces() {return this.piecesX * this.piecesY;}

    #makeMembers() {
        const {pieceWidth: w, pieceHeight: h, gapX, gapY, verticals, horizontals, isMitred, isVerticalFull, section: {face: f}} = this, members = [];
        const add = (label, isUp, cut, length, points) => {if(length > 0) members.push({label, isUp, cut, length, points});};
        const box = (label, x, y, boxW, boxH, isUp) => add(label, isUp, "straight", isUp ? boxH : boxW, [[x, y], [x + boxW, y], [x + boxW, y + boxH], [x, y + boxH]]);
        if(isMitred) {
            add("Outer Horizontal", false, "mitred", w, [[0, 0], [w, 0], [w - f, f], [f, f]]);
            add("Outer Horizontal", false, "mitred", w, [[f, h - f], [w - f, h - f], [w, h], [0, h]]);
            add("Outer Vertical", true, "mitred", h, [[0, 0], [f, f], [f, h - f], [0, h]]);
            add("Outer Vertical", true, "mitred", h, [[w, 0], [w, h], [w - f, h - f], [w - f, f]]);
        } else {
            const inX = isVerticalFull ? f : 0, inY = isVerticalFull ? 0 : f;
            for(const y of [0, h - f]) box("Outer Horizontal", inX, y, w - 2 * inX, f, false);
            for(const x of [0, w - f]) box("Outer Vertical", x, inY, f, h - 2 * inY, true);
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

    /** What there is to paint on the whole frame, in m²: every outside face of every member, without the ends that are welded against another one. Not the inside of a tube */
    get surfaceArea() {
        const {face, depth, wall} = this.section, round = 2 * (face + depth), end = this.isAngle && wall ? wall * (face + depth - wall) : face * depth;
        const onePiece = this.members.reduce((total, {label, cut, length}) => total + round * (cut === "mitred" ? length - face : length) - (label.startsWith("Internal") ? 2 * end : 0), 0);
        return onePiece * this.pieces / 1e6;
    }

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

    constructor(parent) {
        this.#box = document.createElement("div");
        this.#box.className = "fd-box";
        this.#box.innerHTML = `<div class="fd-main"><div class="fd-tabs" role="group" aria-label="Frame"></div><div class="fd-stage"></div>
            <div class="fd-zoom"><span>Ctrl + scroll to zoom, drag to move</span><button type="button" title="Zoom out" aria-label="Zoom out">−</button><button type="button" title="Show all of it">Fit</button><button type="button" title="Zoom in" aria-label="Zoom in">+</button></div></div>
            <div class="fd-side"></div>`;
        parent.append(this.#box);
        this.#stage = this.#box.querySelector(".fd-stage");
        this.#side = this.#box.querySelector(".fd-side");
        this.#tabs = this.#box.querySelector(".fd-tabs");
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
        new ResizeObserver(() => this.#draw()).observe(this.#stage);
    }

    /** @param {{layout: FrameLayout, qty: number, isAluminium: boolean}[]} frames one for each size the card takes */
    show(frames) {
        this.#frames = frames;
        this.#shown = Math.min(this.#shown, Math.max(frames.length - 1, 0));
        this.#box.classList.toggle("fd-empty", frames.length === 0);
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
        this.#view = {zoom: 1, x: 0, y: 0};
        this.#draw();
    }

    /** @param {{x: number, y: number}} [at] what stays where it is, in px from the drawing's corner. Its middle when left out */
    #zoomBy(factor, at = {x: this.#stage.clientWidth / 2, y: this.#stage.clientHeight / 2}) {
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
                `<div data-cut="${key}"><i>${key}</i><span>${count} × ${mm(length)} mm</span><small>${label.replace("Horizontal", "rail").replace("Vertical", "upright")}${cut === "mitred" ? ", mitred" : ""}</small></div>`).join("")}</div>
            <dl class="fd-totals"><div><dt>Length</dt><dd>${total(layout.totalLength / 1000)} m</dd></div><div><dt>Surface area</dt><dd>${total(layout.surfaceArea)} m²</dd></div><div><dt>Bounding area</dt><dd>${total(layout.boundingArea)} m²</dd></div></dl>`;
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
        const frame = this.#frames[this.#shown], room = {w: this.#stage.clientWidth, h: this.#stage.clientHeight};
        this.#box.classList.toggle("fd-zoomed", this.#view.zoom > 1);
        this.#box.classList.toggle("fd-nofit", !!frame && !frame.layout.fits);
        if(!frame) {
            this.#stage.innerHTML = "<p>Join a Size card to this one, or enter its size, to see the frame.</p>";
            return;
        }
        if(!room.w || !room.h) return; //the card is closed: it's drawn once it's open
        const {layout, isAluminium} = frame, {width, height, pieceWidth, pieceHeight, piecesX, piecesY, verticals, horizontals, gapX, gapY, section: {face}} = layout;
        if(!layout.fits) {
            this.#stage.innerHTML = `<p class="fd-wrong">This section doesn't fit: ${layout.gapX <= 0 ? "the uprights leave no gap across" : "the rails leave no gap down"}. Use fewer of them or a smaller section.</p>`;
            return;
        }
        //rows of sizes: the overall ones on the top and left, the gaps and pieces on the bottom and right
        const right = (horizontals ? 1 : 0) + (piecesY > 1 ? 1 : 0), below = (verticals ? 1 : 0) + (piecesX > 1 ? 1 : 0), ROW = 24, edge = {left: 42, top: 38, right: 20 + right * ROW, bottom: 20 + below * ROW};
        const ideal = Math.round(Math.min(Math.max((room.w - edge.left - edge.right) * height / width + edge.top + edge.bottom, 230), 350));
        if(Math.abs(ideal - room.h) > 1) { //it's drawn again at its new height
            this.#stage.style.height = ideal + "px";
            return;
        }
        const fit = Math.min((room.w - edge.left - edge.right) / width, (room.h - edge.top - edge.bottom) / height), scale = Math.max(fit, 1e-4) * this.#view.zoom;
        const middle = {x: edge.left + (room.w - edge.left - edge.right) / 2, y: edge.top + (room.h - edge.top - edge.bottom) / 2};
        const atX = value => roundNumber(room.w / 2 + (middle.x - room.w / 2) * this.#view.zoom + this.#view.x + (value - width / 2) * scale, 2), atY = value => roundNumber(room.h / 2 + (middle.y - room.h / 2) * this.#view.zoom + this.#view.y + (value - height / 2) * scale, 2);
        const mm = value => roundNumber(value, 1), long = face * scale;

        //the letters go over everything, each in the middle of a gap so that no other member crosses it
        const tags = [], members = layout.places.map((place, piece) => layout.members.map(({points, isUp, key, label, length, cut}) => {
            const xs = points.map(point => point[0]), ys = points.map(point => point[1]), [left, across] = [Math.min(...xs), Math.max(...xs)], [top, down] = [Math.min(...ys), Math.max(...ys)];
            if(piece === 0 && length * scale > 30) {
                const x = atX(!isUp && verticals && across - left > gapX + 1 ? face + gapX / 2 : (left + across) / 2), y = atY(isUp && horizontals && down - top > gapY + 1 ? face + gapY / 2 : (top + down) / 2);
                tags.push(`<g class="fd-tag" data-cut="${key}"><circle cx="${x}" cy="${y}" r="8.5"/><text x="${x}" y="${y}">${key}</text></g>`);
            }
            return `<g data-cut="${key}"><title>${label}: ${mm(length)} mm${cut === "mitred" ? ", mitred" : ""}</title><path d="M${points.map(([x, y]) => atX(place.x + x) + " " + atY(place.y + y)).join("L")}Z" style="fill:url(#${this.#gradient}${isUp ? "Up" : ""}) !important"/></g>`;
        }).join("")).join("");

        /** one size along the top or bottom (isUp: down a side), off = px from the frame's edge. Left out when it has no room for its words */
        const size = (from, to, off, {isUp = false, isFar = false} = {}) => {
            const [a, b] = isUp ? [atY(from), atY(to)] : [atX(from), atX(to)], at = isUp ? isFar ? atX(width) + off : atX(0) - off : isFar ? atY(height) + off : atY(0) - off, words = String(mm(to - from));
            if(b - a < words.length * 7 + 8) return "";
            const centre = (a + b) / 2, [x, y] = isUp ? [at, centre] : [centre, at];
            const line = isUp ? `M${at} ${a}V${b}M${at - 4} ${a}h8M${at - 4} ${b}h8` : `M${a} ${at}H${b}M${a} ${at - 4}v8M${b} ${at - 4}v8`;
            return `<path class="fd-line" d="${line}"/><text class="fd-size" x="${x}" y="${y}"${isUp ? ` transform="rotate(-90 ${x} ${y})"` : ""}>${words}</text>`;
        };
        const sizes = [size(0, width, 22), size(0, height, 22, {isUp: true})];
        for(let i = 0; verticals && i <= verticals; i++) sizes.push(size(face + i * (gapX + face), face + i * (gapX + face) + gapX, 20, {isFar: true}));
        for(let i = 0; horizontals && i <= horizontals; i++) sizes.push(size(face + i * (gapY + face), face + i * (gapY + face) + gapY, 20, {isUp: true, isFar: true}));
        for(let i = 0; piecesX > 1 && i < piecesX; i++) sizes.push(size(i * pieceWidth, (i + 1) * pieceWidth, 20 + (verticals ? ROW : 0), {isFar: true}));
        for(let i = 0; piecesY > 1 && i < piecesY; i++) sizes.push(size(i * pieceHeight, (i + 1) * pieceHeight, 20 + (horizontals ? ROW : 0), {isUp: true, isFar: true}));

        const [light, metal, dark] = isAluminium ? ["#f2f6f9", "#c3ced8", "#93a1ae"] : ["#d3d8dd", "#98a1ab", "#69727c"];
        const stops = `<stop offset="0" stop-color="${metal}"/><stop offset=".3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>`;
        this.#stage.innerHTML = `<svg width="${room.w}" height="${room.h}" class="${long < 5 ? "fd-thin" : ""}" role="img" aria-label="Frame ${mm(width)} x ${mm(height)} mm"><defs><linearGradient id="${this.#gradient}" x2="0" y2="1">${stops}</linearGradient><linearGradient id="${this.#gradient}Up">${stops}</linearGradient></defs>${members}${sizes.join("")}${tags.join("")}</svg>`;
    }
}
