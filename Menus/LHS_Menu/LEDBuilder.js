/**
 * Interactive 3D box drawing (LED and Lightbox menus): a dimensioned lightbox on a canvas. Drag to rotate, or jump to the
 * front/rear view. Adds its own heading, Front/Rear buttons and canvas to the parent (styled by .ts-darkmenu).
 * It only redraws when something changes (setBox, a drag, a view change or a resize).
 */
class LEDBoxPreview {
    /** how each LED colour is drawn (swatch, legend and drawing); ink = the text colour on top of it; summary = its line in the product summary */
    static LIGHT = {
        "3000K": {stops: ["#ffe7a7"], ink: "#223649", summary: "3000K (Warm White) Bright LED Lighting"},
        "6500K": {stops: ["#edf6ff"], ink: "#223649", summary: "6500K (Cool White) Bright LED Lighting"},
        "10000K": {stops: ["#97d3ff"], ink: "#223649", summary: "10000K Bright LED Lighting"},
        "Red": {stops: ["#e5383b"], ink: "#ffffff", summary: "Bright Red LED Lighting"},
        "Green": {stops: ["#2fa84f"], ink: "#ffffff", summary: "Bright Green LED Lighting"},
        "Blue": {stops: ["#2f62e0"], ink: "#ffffff", summary: "Bright Blue LED Lighting"},
        "RGB": {stops: ["#e5383b", "#2fa84f", "#2f62e0"], ink: "#ffffff", summary: "RGB (Colour Changing) LED Lighting"}
    };

    /** Lucide "box" (ISC) */
    static #ICON_3D = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>';

    static #START_YAW = 0.5;
    static #START_PITCH = 0.29;

    #canvas;
    #ctx;
    #yaw = LEDBoxPreview.#START_YAW;
    #pitch = LEDBoxPreview.#START_PITCH;
    #view = "front";
    #drag = null;
    #frame = 0;
    #viewButtons;
    #button3D;
    /** null = nothing valid to draw */
    #box = null;

    /** @param {HTMLElement} parentContainer */
    constructor(parentContainer) {
        parentContainer.insertAdjacentHTML("beforeend", `
            <div class="ld-previewheading">
                <div><h2>Box preview</h2><span class="ld-previewhint">${MenuCard.iconHtml("move")}Drag to rotate</span></div>
                <div class="ld-viewbuttons">
                    <button class="ld-smallbtn" type="button" data-view="front" aria-pressed="true">Front</button>
                    <button class="ld-smallbtn" type="button" data-view="rear" aria-pressed="false">Rear</button>
                </div>
            </div>
            <div class="ld-resultcanvas"></div>
            <button class="ld-smallbtn ld-3dbtn" type="button" disabled>${LEDBoxPreview.#ICON_3D}3D viewer</button>`);
        this.#button3D = parentContainer.querySelector(".ld-3dbtn");
        this.#button3D.addEventListener("click", () => {if(this.#box) new ModalLightbox3D(this.#box);});
        this.#viewButtons = parentContainer.querySelectorAll("[data-view]");
        this.#viewButtons.forEach(button => button.addEventListener("click", () => this.showView(button.dataset.view)));

        this.#canvas = document.createElement("canvas");
        this.#canvas.className = "ld-iso";
        this.#canvas.setAttribute("aria-label", "Interactive lightbox drawing with width, height and depth dimensions");
        parentContainer.querySelector(".ld-resultcanvas").appendChild(this.#canvas);
        this.#ctx = this.#canvas.getContext("2d");

        this.#canvas.addEventListener("pointerdown", (e) => {
            if(e.button !== 0) return;
            this.#drag = {id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.#yaw, pitch: this.#pitch};
            this.#canvas.setPointerCapture(e.pointerId);
        });
        this.#canvas.addEventListener("pointermove", (e) => {
            if(!this.#drag || this.#drag.id !== e.pointerId) return;
            this.#yaw = this.#drag.yaw - (e.clientX - this.#drag.x) * 0.009;
            this.#pitch = Math.min(0.68, Math.max(0.08, this.#drag.pitch + (e.clientY - this.#drag.y) * 0.006));
            this.#setView(Math.cos(this.#yaw) >= 0 ? "front" : "rear");
            this.#requestDraw();
        });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => {
            this.#canvas.addEventListener(type, () => {this.#drag = null;});
        });
        new ResizeObserver(() => this.#requestDraw()).observe(this.#canvas);
    }

    /**
     * @param {null|{width: number, height: number, depth: number, sides: number, light: {stops: string[], ink: string}, frameDepth?: number, frameCover?: number,
     *   bodyColour?: string, faceLabel?: string, hasFace?: boolean}} box sizes in mm. depth is per side; light = one of LIGHT (or any
     *   face colour); frameDepth = a frame between the two sides, frameCover = how much of it the sides' lips cover; bodyColour = #rrggbb; hasFace: false draws the box open.
     *   For the 3D viewer only (see ModalLightbox3D): extrusion ("acrylic" / "flexface" / "plain"), isLit, rows, columns, faceThickness, isFaceACM,
     *   supports and frameMembers ({count, vertical}), frameMaterial, frameWidth, frameWall, bodyFinish ("Gloss" / "Satin" / "Matte"), finishText,
     *   split (a LightboxSplit, also drawn here) with columnCentres / columnPieces or rowCentres / rowPieces, boxQty, ledName, ledCode (typed by the user, for the PDF and the pen), isPanelOnly (only the LED panel is being made, so its PDF has no box parts), wiring (transformerName, transformerAmp, transformerQty per box, cheapest, ampPerLed, ampAllowance: see LEDWiringPlan)
     */
    setBox(box) {
        this.#box = box && {frameDepth: 0, frameCover: 0, bodyColour: null, faceLabel: "Illuminated face", hasFace: true, ...box};
        this.#button3D.disabled = !this.#box;
        this.#requestDraw();
    }

    showView(view) {
        this.#yaw = view === "front" ? LEDBoxPreview.#START_YAW : Math.PI - LEDBoxPreview.#START_YAW;
        this.#pitch = LEDBoxPreview.#START_PITCH;
        this.#setView(view);
        this.#requestDraw();
    }

    #setView(view) {
        if(view === this.#view) return;
        this.#view = view;
        this.#viewButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.view === view)));
    }

    #requestDraw() {
        if(!this.#frame) this.#frame = requestAnimationFrame(() => this.#draw());
    }

    #label(text, x, y, align = "center") {
        const ctx = this.#ctx;
        ctx.font = "12px Inter,Segoe UI,Arial,sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const textWidth = ctx.measureText(text).width;
        //kept inside the canvas
        let left = align === "center" ? x - textWidth / 2 : x - textWidth;
        left = Math.max(5, Math.min(this.#canvas.clientWidth - textWidth - 5, left));
        y = Math.max(11, Math.min(this.#canvas.clientHeight - 11, y));
        ctx.fillStyle = "#101012";
        ctx.fillRect(left - 4, y - 9, textWidth + 8, 18);
        ctx.fillStyle = "#e2e5ea";
        ctx.fillText(text, left, y);
    }

    #line(a, b, {stroke = "#aeb9c8", width = 1.2, dash = []} = {}) {
        const ctx = this.#ctx;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    #dimension(a, b, offset, text, position = "below") {
        const start = {x: a.x + offset.x, y: a.y + offset.y};
        const end = {x: b.x + offset.x, y: b.y + offset.y};
        this.#line(a, start, {stroke: "#77808c", width: 1});
        this.#line(b, end, {stroke: "#77808c", width: 1});
        this.#line(start, end);
        const dx = end.x - start.x, dy = end.y - start.y, length = Math.hypot(dx, dy) || 1;
        const tickX = -dy / length * 4, tickY = dx / length * 4;
        [start, end].forEach(p => this.#line({x: p.x - tickX, y: p.y - tickY}, {x: p.x + tickX, y: p.y + tickY}));

        const x = (start.x + end.x) / 2, y = (start.y + end.y) / 2;
        if(position === "left") this.#label(text, x - 7, y, "right");
        else this.#label(text, x, position === "above" ? y - 13 : y + 13);
    }

    #draw() {
        this.#frame = 0;
        const canvas = this.#canvas, ctx = this.#ctx;
        const canvasW = canvas.clientWidth, canvasH = canvas.clientHeight;
        if(!canvasW || !canvasH) return;//menu hidden: the ResizeObserver redraws when it's shown

        const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(canvasW * pixelRatio);
        canvas.height = Math.round(canvasH * pixelRatio);
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        //grid
        ctx.strokeStyle = "#202126";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for(let x = 12; x < canvasW; x += 24) {ctx.moveTo(x, 0); ctx.lineTo(x, canvasH);}
        for(let y = 12; y < canvasH; y += 24) {ctx.moveTo(0, y); ctx.lineTo(canvasW, y);}
        ctx.stroke();

        if(!this.#box) {
            this.#label("Enter box dimensions", canvasW / 2, canvasH / 2);
            return;
        }

        const {width: w, height: h, depth: d, sides, light, frameDepth, frameCover, bodyColour, faceLabel, hasFace, split} = this.#box;
        const shownFrame = frameDepth - frameCover, total = d * sides + shownFrame;
        const body = LEDBoxPreview.#bodyShades(bodyColour);
        const cosYaw = Math.cos(this.#yaw), sinYaw = Math.sin(this.#yaw);
        const cosPitch = Math.cos(this.#pitch), sinPitch = Math.sin(this.#pitch);
        const rotate = (x, y, z) => {
            const rx = x * cosYaw - z * sinYaw, rz = x * sinYaw + z * cosYaw;
            return {x: rx, y: -y * cosPitch + rz * sinPitch, depth: y * sinPitch + rz * cosPitch};
        };

        //corners 0-3 = rear face, 4-7 = front face
        const corners = [-total / 2, total / 2].flatMap(z => [[-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z]]);
        const rotated = corners.map(corner => rotate(...corner));
        const xs = rotated.map(p => p.x), ys = rotated.map(p => p.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const padX = canvasW < 340 ? 47 : 61, padY = 58;
        const scale = Math.max(0.0001, Math.min((canvasW - 2 * padX) / (maxX - minX || 1), (canvasH - 2 * padY) / (maxY - minY || 1)));
        const centreX = canvasW / 2 - (maxX + minX) / 2 * scale, centreY = canvasH / 2 - (maxY + minY) / 2 * scale + 2;
        const project = (x, y, z) => {
            const p = rotate(x, y, z);
            return {x: centreX + p.x * scale, y: centreY + p.y * scale, depth: p.depth};
        };
        const q = corners.map(corner => project(...corner));

        const faces = [
            {ids: [0, 1, 2, 3], fill: "#333841", lit: hasFace && sides === 2},
            {ids: [4, 5, 6, 7], fill: "#333841", lit: hasFace},
            {ids: [0, 4, 7, 3], fill: body.left},
            {ids: [1, 5, 6, 2], fill: body.right},
            {ids: [3, 2, 6, 7], fill: body.top},
            {ids: [0, 1, 5, 4], fill: body.bottom}
        ];
        //furthest first, so the nearer faces cover them
        const faceDepth = (face) => face.ids.reduce((sum, i) => sum + q[i].depth, 0);
        faces.sort((a, b) => faceDepth(a) - faceDepth(b));
        faces.forEach(face => {
            ctx.beginPath();
            face.ids.forEach((i, n) => n ? ctx.lineTo(q[i].x, q[i].y) : ctx.moveTo(q[i].x, q[i].y));
            ctx.closePath();
            ctx.fillStyle = face.lit ? this.#lightFill(light.stops, face.ids.map(i => q[i].x)) : face.fill;
            ctx.fill();
            ctx.strokeStyle = face.lit ? "#a9d5f9" : "#8c9caf";
            ctx.lineWidth = 1.05;
            ctx.stroke();
        });

        //double sided: the two halves meet on a central plane, or either side of the reinforcing frame
        if(sides === 2) {
            const sideX = sinYaw >= 0 ? w / 2 : -w / 2;
            const centreLine = {stroke: body.line, dash: [4, 3]};
            for(const z of shownFrame > 0 ? [-shownFrame / 2, shownFrame / 2] : [0]) {
                this.#line(project(-w / 2, h / 2, z), project(w / 2, h / 2, z), centreLine);
                this.#line(project(sideX, -h / 2, z), project(sideX, h / 2, z), centreLine);
            }
        }

        //where the box's pieces join: round the body, and dashed over the face, which isn't cut there
        (split?.joins ?? []).forEach(at => {
            const onFace = (z) => split.isAlongWidth ? [project(at, -h / 2, z), project(at, h / 2, z)] : [project(-w / 2, at, z), project(w / 2, at, z)];
            this.#line(...onFace(cosYaw >= 0 ? total / 2 : -total / 2), {stroke: !(hasFace && (cosYaw >= 0 || sides === 2)) ? "#8ebaff" : light.ink === "#ffffff" ? light.ink : "#3f74b5", width: 1.4, dash: [5, 4]});
            const sideX = sinYaw >= 0 ? w / 2 : -w / 2, edge = (z) => split.isAlongWidth ? project(at, h / 2, z) : project(sideX, at, z);
            this.#line(edge(-total / 2), edge(total / 2), {stroke: body.line, width: 1.4});
        });

        const isFront = cosYaw >= 0;
        const face = isFront ? [4, 5, 6, 7] : [0, 1, 2, 3];
        const leftEdge = q[face[0]].x < q[face[1]].x ? [face[0], face[3]] : [face[1], face[2]];
        this.#dimension(q[face[0]], q[face[1]], {x: 0, y: 25}, w + " mm");
        this.#dimension(q[leftEdge[0]], q[leftEdge[1]], {x: -20, y: 0}, h + " mm", "left");
        const [depthStart, depthEnd] = sinYaw >= 0 ? [q[2], q[6]] : [q[3], q[7]];
        this.#dimension(depthStart, depthEnd, {x: (depthStart.x + depthEnd.x) / 2 > canvasW / 2 ? 10 : -10, y: -24},
            sides === 2 ? d + " × 2 " + (frameDepth > 0 ? "+ " + frameDepth + (frameCover > 0 ? " − " + frameCover : "") + " " : "") + "= " + roundNumber(total, 2) + " mm" : d + " mm", "above");

        const faceWidthPx = Math.abs(cosYaw) * w * scale;
        if(faceWidthPx > 70) {
            const isLit = hasFace && (isFront || sides === 2);
            ctx.font = "600 12px Inter,Segoe UI,Arial,sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = isLit ? light.ink : "#e4eaf0";
            ctx.fillText(!isFront && sides !== 2 ? "Rear backing" : !hasFace ? "Open (no face)" : isFront ? faceLabel : faceLabel + " (rear)",
                face.reduce((sum, i) => sum + q[i].x / 4, 0), face.reduce((sum, i) => sum + q[i].y / 4, 0),
                Math.min(canvasW - 24, faceWidthPx * 0.85));
        }
    }

    /** Slightly different tones per side, so the box still reads as 3D in any colour (black and white included) */
    static #bodyShades(colour) {
        if(!/^#[0-9a-f]{6}$/i.test(colour || "")) return {left: "#3b4552", right: "#434f5d", top: "#56616d", bottom: "#252a32", line: "#ced8e3"};
        const mix = (from, to, amount) => from.map((value, i) => value + (to[i] - value) * amount);
        const css = (rgb) => "rgb(" + rgb.map(Math.round).join(",") + ")";
        const base = mix([1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16)), [128, 128, 128], 0.12);
        const isPale = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11 > 140;
        return {
            left: css(mix(base, [0, 0, 0], 0.25)), right: css(mix(base, [0, 0, 0], 0.15)),
            top: css(mix(base, [255, 255, 255], 0.12)), bottom: css(mix(base, [0, 0, 0], 0.5)),
            line: isPale ? "#30363f" : "#ced8e3"
        };
    }

    #lightFill(stops, xs) {
        if(stops.length === 1) return stops[0];
        const gradient = this.#ctx.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
        stops.forEach((colour, i) => gradient.addColorStop(i / (stops.length - 1), colour));
        return gradient;
    }
}

/**
 * Cards of the dark menus (LED and Lightbox): a heading with an icon, title, summary line, optional Included / Excluded switch and
 * collapse arrow, over a body that can have an Advanced panel. Styled by .mc-* under .ts-darkmenu in Styles_Sales.css. Collapsing uses
 * the body's hidden attribute, so it never touches the inline display that hides individual fields. The switch is a button that clicks the card's own (hidden) tick box, so saved menu
 * states, which hold the tick box, don't change.
 *
 * ICONS: Lucide (https://lucide.dev), ISC License, Copyright (c) 2026 Lucide Icons and Contributors. Permission to use, copy, modify,
 * and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and
 * this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO
 * THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL,
 * DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION
 * OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */
class MenuCard {
    static ICONS = {
        quantity: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
        manufacture: '<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1M12 18h1M7 18h1"/>',
        box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
        paint: '<rect width="16" height="6" x="2" y="2" rx="2"/><path d="M10 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect width="4" height="6" x="8" y="16" rx="1"/>',
        light: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
        power: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
        welding: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
        install: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>',
        warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01"/>',
        face: '<rect width="20" height="12" x="2" y="6" rx="2"/><path d="M6 10h12M6 14h7"/>',
        posts: '<path d="M6 3v18M18 3v18M3 21h18M6 5h12M6 11h12"/>',
        frame: '<rect width="18" height="14" x="3" y="5" rx="1"/><path d="M12 5v14M3 12h18"/>',
        ground: '<path d="M2 9h20M9 2v7M15 2v7M7 9v9a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9M4 9l-2 3M22 12l-2-3"/>',
        coins: '<circle cx="12" cy="12" r="9"/><path d="M15 9.2A2.8 2.8 0 0 0 12.3 8h-.8a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-.8A2.8 2.8 0 0 1 9 14.8M12 6v2M12 16v2"/>',
        link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.8 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.8-1.7"/>',
        pin: '<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
        truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.7a1 1 0 0 0-.2-.6l-3.5-4.3a1 1 0 0 0-.8-.4H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
        fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.8a2 2 0 0 0-.6-1.4L18 5"/>',
        upload: '<path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
        arrow: '<path d="m6 9 6 6 6-6"/>',
        sliders: '<path d="M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3"/>',
        move: '<path d="M12 2v20M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M5 9l-3 3 3 3M9 5l3-3 3 3"/>',
        person: '<circle cx="12" cy="5" r="1"/><path d="m9 20 3-6 3 6M6 8l6 2 6-2M12 10v4"/>',
        plus: '<path d="M5 12h14M12 5v14"/>',
        cross: '<path d="M18 6 6 18M6 6l12 12"/>',
        lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        layers: '<path d="M12 3 2.5 8 12 13l9.5-5zM2.5 12.5l9.5 5 9.5-5M2.5 17l9.5 5 9.5-5"/>',
        grip: '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
        artwork: '<path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z"/><path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18"/><path d="m2.3 2.3 7.286 7.286"/><circle cx="11" cy="11" r="2"/>'
    };

    static iconHtml(icon) {
        return '<svg class="mc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + MenuCard.ICONS[icon] + "</svg>";
    }

    /** Adds the heading to a card and puts everything already in it in the card's body. The summary beside the title is empty until addSummary */
    static addHeading(card, title, icon, {canCollapse = true} = {}) {
        card.classList.add("mc-card");
        const body = document.createElement("div");
        body.className = "mc-body";
        body.append(...card.childNodes);
        const head = document.createElement("header");
        head.className = "mc-head";
        head.innerHTML = MenuCard.iconHtml(icon) + '<div class="mc-name"><h3></h3><span class="mc-summary" aria-live="polite" hidden></span></div>';
        head.querySelector("h3").textContent = title;
        card.append(head, body);
        if(!canCollapse) return;
        const arrow = document.createElement("button");
        arrow.type = "button";
        arrow.className = "mc-iconbtn mc-arrow";
        arrow.setAttribute("aria-label", "Collapse or expand " + title);
        arrow.innerHTML = MenuCard.iconHtml("arrow");
        arrow.addEventListener("click", () => {
            const switchButton = head.querySelector(".mc-switch");
            //opening a card that isn't included includes it
            if(card.classList.contains("mc-excluded")) switchButton.click();
            else MenuCard.setCollapsed(card, !card.classList.contains("mc-collapsed"));
        });
        head.appendChild(arrow);
        MenuCard.setCollapsed(card, false);
    }

    /** Adds an empty card to a dark menu's form. @returns {HTMLElement} its body, for the fields */
    static add(form, title, icon, options) {
        const card = document.createElement("div");
        card.className = "lb-card";
        form.append(card);
        MenuCard.addHeading(card, title, icon, options);
        return card.querySelector(".mc-body");
    }

    /** Adds a row of fields to a card. @param {number} [columns] @returns {HTMLElement} */
    static addRow(body, columns = 2) {
        const row = document.createElement("div");
        row.className = "lb-row";
        row.style.gridTemplateColumns = "repeat(" + columns + ", minmax(0,1fr))";
        body.append(row);
        return row;
    }

    static setCollapsed(card, isCollapsed) {
        card.classList.toggle("mc-collapsed", isCollapsed);
        card.querySelector(".mc-arrow")?.setAttribute("aria-expanded", String(!isCollapsed));
        MenuCard.#reveal(card.querySelector(".mc-body"), !isCollapsed);
    }

    /** panel -> the animation it's in the middle of */
    static #revealing = new WeakMap();

    /** Opens or closes a panel with a short slide. A panel that isn't on screen, or a user who prefers no motion, gets no animation */
    static #reveal(panel, isOpen) {
        const running = MenuCard.#revealing.get(panel);
        if(running ? running.isOpen === isOpen : panel.hidden === !isOpen) return;
        const shape = () => {
            const {height, paddingTop, paddingBottom, marginTop, opacity} = getComputedStyle(panel);
            return {height, paddingTop, paddingBottom, marginTop, opacity};
        };
        const closed = {height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", opacity: 0.35};
        const start = panel.hidden ? closed : shape();
        running?.animation.cancel();
        MenuCard.#revealing.delete(panel);
        panel.hidden = false;
        if(!panel.offsetParent || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            panel.hidden = !isOpen;
            return;
        }
        const animation = panel.animate([{...start, overflow: "hidden"}, {...(isOpen ? shape() : closed), overflow: "hidden"}], {duration: isOpen ? 170 : 125, easing: isOpen ? "cubic-bezier(.16,1,.3,1)" : "cubic-bezier(.4,0,.2,1)", fill: "forwards"});
        MenuCard.#revealing.set(panel, {animation, isOpen});
        animation.onfinish = () => {
            panel.hidden = !isOpen;
            animation.cancel();
            MenuCard.#revealing.delete(panel);
        };
    }

    /**
     * Included / Excluded switch for a card that has a tick box for it. Excluding also closes the card.
     * @param {HTMLElement} card
     * @param {[HTMLElement, HTMLInputElement]} checkboxField the createCheckbox_Infield result (hidden while the card is in a dark menu)
     */
    static addIncludeSwitch(card, checkboxField) {
        const [container, checkbox] = checkboxField;
        container.classList.add("mc-source");
        const switchButton = document.createElement("button");
        switchButton.type = "button";
        switchButton.className = "mc-switch";
        switchButton.setAttribute("role", "switch");
        switchButton.setAttribute("aria-label", "Include " + card.querySelector(".mc-head h3").textContent);
        switchButton.innerHTML = "<span></span><i></i>";
        switchButton.addEventListener("click", () => checkbox.click());
        card.querySelector(".mc-name").after(switchButton);

        const sync = () => {
            const isIncluded = checkbox.checked, wasExcluded = card.classList.contains("mc-excluded");
            switchButton.setAttribute("aria-checked", String(isIncluded));
            switchButton.querySelector("span").textContent = isIncluded ? "Included" : "Excluded";
            card.classList.toggle("mc-excluded", !isIncluded);
            if(!isIncluded || wasExcluded) MenuCard.setCollapsed(card, !isIncluded);
        };
        checkbox.addEventListener("change", sync);
        sync();
    }

    /** A Yes / No switch that works a tick box, which it replaces on screen. @returns {{button: HTMLButtonElement, sync: () => void}} */
    static yesNoSwitch([container, checkbox], label) {
        container.classList.add("mc-source");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "mc-switch";
        button.setAttribute("role", "switch");
        button.setAttribute("aria-label", label);
        button.innerHTML = "<span></span><i></i>";
        button.addEventListener("click", () => checkbox.click());
        const sync = () => {
            button.setAttribute("aria-checked", String(checkbox.checked));
            button.querySelector("span").textContent = checkbox.checked ? "Yes" : "No";
        };
        $(checkbox).on("change", sync);
        sync();
        return {button, sync};
    }

    /**
     * The line under the card's title that says what's in it, so a collapsed card can still be read.
     * @param {() => {text: string, isMissing?: boolean}[]} getParts isMissing = shown in red
     * @returns {() => void} call when something outside the card changes it
     */
    static addSummary(card, getParts) {
        const summary = card.querySelector(".mc-summary");
        summary.hidden = false;
        let shown = null;
        const sync = () => {
            const parts = card.classList.contains("mc-excluded") ? [{text: "Not included"}] : getParts();
            const key = JSON.stringify(parts);
            if(key === shown) return;
            shown = key;
            summary.replaceChildren(...parts.flatMap(({text, isMissing}, i) => {
                const span = document.createElement("span");
                span.textContent = text;
                span.classList.toggle("mc-missing", !!isMissing);
                if(isMissing) span.insertAdjacentHTML("afterbegin", '<i class="mc-ripple" aria-hidden="true"></i>');
                return i ? [" · ", span] : [span];
            }));
        };
        //jQuery's, because the fields' arrows and the restore only fire jQuery events
        $(card).on("change keyup input", sync);
        sync();
        return sync;
    }

    /** "1 D 2 h 30 m" for addSummary, or a red "Time not entered" */
    static timeSummary(mins, hours, days) {
        const text = [[days, "D"], [hours, "h"], [mins, "m"]].filter(([value]) => parseFloat(value) > 0).map(([value, unit]) => parseFloat(value) + " " + unit).join(" ");
        return text ? {text} : {text: "Time not entered", isMissing: true};
    }

    /**
     * Advanced button: opens a panel in the card with its less used fields. They still count when hidden, so a dot on it says when any isn't at its default.
     * @param {HTMLElement} card
     * @param {{fields: HTMLElement[], isChanged: () => boolean, columns?: number, beside?: HTMLElement[]}} options
     *   fields are moved into the panel. beside = fields that share the button's row
     * @returns {(options?: {openIfChanged?: boolean}) => void} call after restoring a saved menu (openIfChanged), or when something outside the card changes it
     */
    static addAdvanced(card, {fields, isChanged, columns = 2, beside = []}) {
        const panel = document.createElement("div");
        panel.className = "mc-advpanel";
        panel.style.setProperty("--mc-columns", columns);
        panel.hidden = true;
        panel.append(...fields);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "mc-advbtn";
        button.innerHTML = MenuCard.iconHtml("sliders") + "<span>Advanced</span>";
        const sync = () => {
            const isOn = card.classList.contains("mc-advanced"), isHidingChanges = !isOn && isChanged();
            button.setAttribute("aria-expanded", String(isOn));
            button.classList.toggle("mc-changed", isHidingChanges);
            button.title = isHidingChanges ? "Some advanced settings have been changed" : isOn ? "Hide the advanced settings" : "Show the advanced settings";
        };
        const setOn = (isOn) => {
            card.classList.toggle("mc-advanced", isOn);
            MenuCard.#reveal(panel, isOn);
            sync();
        };
        button.addEventListener("click", () => {
            setOn(!card.classList.contains("mc-advanced"));
        });
        $(card).on("change keyup input", sync);

        const row = document.createElement("div");
        row.className = "mc-advrow";
        row.append(...beside, button);
        card.querySelector(".mc-body").append(row, panel);
        sync();
        return ({openIfChanged = false} = {}) => openIfChanged ? setOn(isChanged()) : sync();
    }

    /** Opens whatever hides a field: its card, and the Advanced panel if it's in there */
    static show(field) {
        const card = field.closest(".mc-card");
        MenuCard.setCollapsed(card, false);
        if(field.closest(".mc-advpanel")?.hidden) card.querySelector(".mc-advbtn").click();
    }

    /**
     * Minutes / hours / days boxes in a row, each with its unit inside instead of a label above.
     * @param {[HTMLElement, HTMLInputElement][]} fields createInput_Infield results, in that order
     */
    static timeRow(fields, what) {
        const row = document.createElement("div");
        row.className = "mc-times";
        fields.forEach(([container, input], i) => {
            container.classList.add("mc-time");
            container.dataset.unit = ["m", "h", "D"][i];
            container.title = [what + " minutes", what + " hours", what + " days (8 hours each)"][i];
            input.setAttribute("aria-label", container.title);
            input.placeholder = "0";
            row.append(container);
        });
        return row;
    }

    /**
     * Rebuilds a Production / Install / Artwork section (SubMenu) as a card with an empty body to put its fields in. The fields nobody moves stay in its own, now hidden, box,
     * so they're still saved. Call MenuStateSerializer.keepPaths first. The heading only changes on screen: headerName also names the created part.
     */
    static fromSubMenu(subMenu, title, icon) {
        const card = subMenu.container.container, spare = subMenu.contentContainer;
        subMenu.container.headingContainer.remove();
        spare.remove();
        card.removeAttribute("style");
        card.classList.remove("ts-box");
        MenuCard.addHeading(card, title, icon);
        spare.removeAttribute("style");
        spare.hidden = true;
        card.prepend(spare);
        MenuCard.addIncludeSwitch(card, subMenu.requiredField);
        return card;
    }
}

/**
 * Red beacons at the bottom and top of a dark menu's page, pointing to anything marked missing (.mc-missing) that's scrolled out of view.
 * Clicking one scrolls to the nearest. Made once a menu; watch() each time its form is rebuilt.
 */
class MissingBeacon {
    static #MARGIN_PX = 12;

    #menu;
    #page;
    #form = null;
    #frame = 0;
    #resizes = new ResizeObserver(() => this.update());
    #down = this.#makeBeacon("down");
    #up = this.#makeBeacon("up");

    constructor(menu, page) {
        this.#menu = menu;
        this.#page = page;
        menu.container.append(this.#down.button, this.#up.button);
        //on the way down, for both scroll bars: in a short window the body around the page scrolls too
        menu.body.addEventListener("scroll", () => this.update(), {passive: true, capture: true});
        window.addEventListener("resize", () => this.update());
        //jQuery's, because the fields' arrows only fire jQuery events
        $(page).on("change keyup input click", () => this.update());
        this.#resizes.observe(page);
    }

    /** @param {HTMLElement} form the column the beacons sit over; also watched for cards opening and closing */
    watch(form) {
        if(this.#form) this.#resizes.unobserve(this.#form);
        this.#form = form;
        this.#resizes.observe(form);
    }

    /** once a frame at most, after whatever changed has finished */
    update() {
        this.#frame ||= requestAnimationFrame(() => {
            this.#frame = 0;
            this.#place();
        });
    }

    #makeBeacon(direction) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "mc-beacon mc-beacon-" + direction;
        button.hidden = true;
        button.innerHTML = '<i class="mc-ripple" aria-hidden="true"></i><b>' + MenuCard.iconHtml("arrow") + "</b><span></span>";
        const beacon = {button, target: null};
        button.addEventListener("click", () => beacon.target?.scrollIntoView({block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}));
        return beacon;
    }

    #place() {
        const page = this.#page.getBoundingClientRect(), box = this.#menu.container.getBoundingClientRect(), form = this.#form?.getBoundingClientRect();
        const body = this.#menu.body.getBoundingClientRect(), top = Math.max(page.top, body.top, 0), bottom = Math.min(page.bottom, body.bottom, this.#menu.footer.getBoundingClientRect().top, window.innerHeight);
        //not over the step-by-step helper, nor a minimised menu
        const isUsable = form && page.width > 300 && !this.#menu.body.inert;
        const missing = !isUsable ? [] : [...this.#page.querySelectorAll(".mc-missing")].filter(element => element.offsetParent).map(element => ({element, rect: element.getBoundingClientRect()}));
        const below = missing.filter(({rect}) => rect.bottom > bottom), above = missing.filter(({rect}) => rect.top < top);
        const middle = form ? form.left + form.width / 2 - box.left - this.#menu.container.clientLeft : 0;
        [[this.#down, below, below[0]], [this.#up, above, above.at(-1)]].forEach(([beacon, list, nearest]) => {
            const {button} = beacon;
            beacon.target = nearest?.element ?? null;
            button.hidden = !list.length;
            if(!list.length) return;
            setTextIfChanged(button.querySelector("span"), list.length === 1 ? "Time not entered" : list.length + " times not entered");
            button.style.left = middle + "px";
            button.style.top = (beacon === this.#down ? bottom - MissingBeacon.#MARGIN_PX - button.offsetHeight : top + MissingBeacon.#MARGIN_PX) - box.top - this.#menu.container.clientTop + "px";
        });
    }
}

/** Dark style: everything is scoped to .ts-darkmenu in Styles_Sales.css */
class LEDMenu extends LHSMenuWindow {

    static #LED_WIDTH_MM = 66;
    static #LED_HEIGHT_MM = 15;//drawing only
    static #PRODUCTION_LEDS_PER_HOUR = 50;//1 bag

    #page = null;
    #fields = null;
    #preview = null;
    #pendingState = null;
    #isCreating = false;
    /** the cards' summary and Advanced dot. {openIfChanged: true} after a restore */
    #syncCards = () => { };

    constructor(width, height, ID, windowTitle) {
        super(width, height, ID, windowTitle);
        this.container.classList.add("ts-darkmenu");
        this.header.classList.add("ld-head");
        this.addPages(1);
    }

    getSerializationMenuType() {
        return "led";
    }

    async buildSerializablePayload() {
        return {
            ...await super.buildSerializablePayload(),
            ledState: this.getLEDState()
        };
    }

    getLEDState() {
        if(!this.#fields) return this.#pendingState;
        const f = this.#fields;
        return {
            boxWidth: f.boxWidth.value,
            boxHeight: f.boxHeight.value,
            depthPerSide: f.depthPerSide.value,
            numberOfSides: parseInt(f.numberOfSides.value),
            ledWatt: f.ledWatt.value,
            ledColour: f.ledColour.value,
            loading: f.loading.value,
            ampAllowance: f.ampAllowance.value,
            voltage: f.voltage.value,
            dimmable: f.dimmable.checked,
            ledCode: f.ledCode.value
        };
    }

    onStateRestored(payload = {}) {
        this.#pendingState = payload.ledState || null;
        this.#applyPendingState();
    }

    #applyPendingState() {
        if(!this.#fields || !this.#pendingState) return;
        for(const [key, value] of Object.entries(this.#pendingState)) {
            const field = this.#fields[key];
            if(!field || value === undefined || value === null) continue;
            if(field.type === "checkbox") field.checked = !!value;
            else field.value = value;
        }
        this.#pendingState = null;
        this.#update();
        this.#syncCards({openIfChanged: true});
    }

    show() {
        super.show();
        if(this.#fields) return;
        this.#build();
        this.#applyPendingState();
        this.#update();
    }

    #build() {
        const page = this.getPage(0);
        page.classList.add("ld-page");
        page.innerHTML = `
            <div class="ld-main">
                <div class="ld-pageheader"><div class="ld-breadcrumb">Quick Price / LED</div><h1>LEDs</h1></div>
                <div class="ld-workspace">
                    <div class="ld-form">
                        <div class="ld-section" data-title="Box dimensions" data-icon="box">
                            <div class="ld-row">
                                ${LEDMenu.#numberHtml("boxWidth", "Box width", "mm", {min: 1, increment: 100})}
                                ${LEDMenu.#numberHtml("boxHeight", "Box height", "mm", {min: 1, increment: 100})}
                                ${LEDMenu.#numberHtml("depthPerSide", "Depth to face (per side)", "mm", {min: 1, increment: 10})}
                                ${LEDMenu.#selectHtml("numberOfSides", "Number of sides", [["1", "1"], ["2", "2"]])}
                            </div>
                        </div>
                        <div class="ld-section" data-title="LEDs" data-icon="light">
                            <div class="ld-row">
                                ${LEDMenu.#selectHtml("ledWatt", "LED brightness", [["1.08", "1.08 W (Standard)"], ["1.50", "1.50 W (Premium)"]])}
                                <div class="ld-colourrow">
                                    ${LEDMenu.#selectHtml("ledColour", "LED colour", Object.keys(LEDBoxPreview.LIGHT).map(name => [name, name]), "6500K")}
                                    <span class="ld-swatch"></span>
                                </div>
                            </div>
                            <div class="ld-advfields">
                                ${LEDMenu.#numberHtml("loading", "Transformer loading", "%", {min: 1, max: 100, value: 80})}
                                ${LEDMenu.#numberHtml("ampAllowance", "Amperage allowance", "A", {min: 0, value: 0})}
                                ${LEDMenu.#selectHtml("voltage", "Voltage", [["12", "12 V"], ["24", "24 V"]])}
                                <label class="ld-check"><input type="checkbox" data-field="dimmable" data-serialization-skip="true">Dimmable</label>
                                <div class="ld-field mc-span2"><label class="ld-fieldlabel" for="ts-led-ledCode">LED code (for the drawings)</label><span class="ld-num ld-textfield">
                                    <input id="ts-led-ledCode" type="text" data-field="ledCode" data-serialization-skip="true" maxlength="40" autocomplete="off">
                                </span></div>
                            </div>
                        </div>
                    </div>
                    <div class="ld-results">
                        <div class="ld-boxpreview"></div>
                        <div class="ld-previewdetails">
                            <div class="ld-previewrow"><span>Illuminated faces</span><strong data-out="faces"></strong></div>
                            <div class="ld-previewrow"><span>Depth to face</span><strong data-out="depth"></strong></div>
                            <div class="ld-previewrow"><span>Total box depth</span><strong data-out="totalDepth"></strong></div>
                            <div class="ld-previewrow ld-divider"><span>Total LEDs</span><strong data-out="leds"></strong></div>
                            <div class="ld-previewrow"><span>Total amps</span><strong data-out="amps"></strong></div>
                            <div class="ld-previewrow"><span>Best transformer</span><strong data-out="transformer"></strong></div>
                        </div>
                        <div class="ld-legend"><span><i class="ld-legendlit"></i>Illuminated face</span><span><i class="ld-legendframe"></i>Box &amp; backing</span></div>
                    </div>
                </div>
            </div>`;
        this.#page = page;
        const f = this.#fields = {};
        page.querySelectorAll("[data-field]").forEach(field => {f[field.dataset.field] = field;});
        const [boxCard, ledCard] = page.querySelectorAll(".ld-section");
        [boxCard, ledCard].forEach(card => MenuCard.addHeading(card, card.dataset.title, card.dataset.icon, {canCollapse: false}));
        const advancedFields = ledCard.querySelector(".ld-advfields");
        const syncAdvanced = MenuCard.addAdvanced(ledCard, {
            fields: [...advancedFields.children], columns: 3,
            isChanged: () => parseFloat(f.loading.value) !== 80 || parseFloat(f.ampAllowance.value) !== 0 || f.voltage.value !== "12" || f.dimmable.checked || f.ledCode.value.trim() !== ""
        });
        advancedFields.remove();
        const syncSummary = MenuCard.addSummary(ledCard, () => [{text: f.numberOfSides.value === "2" ? "Double-sided" : "Single-sided"}, {text: f.ledColour.value}, {text: f.voltage.value + "V" + (f.dimmable.checked ? " dimmable" : "")}]);
        this.#syncCards = (options) => {
            syncAdvanced(options);
            syncSummary();
        };
        page.addEventListener("input", () => this.#update());
        page.addEventListener("change", () => this.#update());
        page.addEventListener("click", (e) => {
            const stepButton = e.target.closest("[data-step]");
            if(stepButton) this.#stepField(stepButton);
        });

        this.#preview = new LEDBoxPreview(page.querySelector(".ld-boxpreview"));

        const footer = this.footer;
        footer.classList.add("ld-actions");
        footer.innerHTML = `
            <button type="button" class="ld-action ld-primary">${MenuCard.iconHtml("plus")}Create new product</button>
            <button type="button" class="ld-action ld-drag">${MenuCard.iconHtml("grip")}Drag onto product to populate</button>`;
        footer.querySelector(".ld-primary").addEventListener("click", () => this.#createProduct());

        const dragButton = footer.querySelector(".ld-drag");
        dragButton.addEventListener("click", () => {
            if(this.#fieldsAreValid()) Toast.notify("Drag this button onto a product to add the LED parts to it.", 4000, {position: "top-right"});
        });
        //before ProductDropTarget's own dragstart, so an incomplete form can't be dragged
        dragButton.addEventListener("dragstart", (e) => {
            if(this.#fieldsAreValid()) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        });
        ProductDropTarget.makeDraggable(dragButton, (productNo) => this.#createProduct({productNo}));
    }

    static #numberHtml(key, label, unit, {min, max = null, increment = 1, value = ""}) {
        return `<div class="ld-field"><label class="ld-fieldlabel" for="ts-led-${key}">${label}</label><span class="ld-num">
            <input id="ts-led-${key}" type="number" data-field="${key}" data-serialization-skip="true" data-increment="${increment}" step="any" min="${min}"
                ${max === null ? "" : `max="${max}"`} value="${value}" placeholder="—" autocomplete="off" required>
            <span class="ld-numunit">${unit}</span>
            <span class="ld-stepper"><button type="button" tabindex="-1" data-step="1" aria-label="Increase ${label}"></button><button type="button" tabindex="-1" data-step="-1" aria-label="Decrease ${label}"></button></span>
        </span></div>`;
    }

    static #selectHtml(key, label, options, selected = options[0][0]) {
        return `<div class="ld-field"><label class="ld-fieldlabel" for="ts-led-${key}">${label}</label><span class="ld-select">
            <select id="ts-led-${key}" data-field="${key}" data-serialization-skip="true">
                ${options.map(([value, text]) => `<option value="${value}"${value === selected ? " selected" : ""}>${text}</option>`).join("")}
            </select></span></div>`;
    }

    #stepField(button) {
        const input = button.closest(".ld-num").querySelector("input");
        let value = zeroIfNaN(parseFloat(input.value)) + Number(button.dataset.step) * Number(input.dataset.increment);
        value = Math.max(Number(input.min), value);
        if(input.max !== "") value = Math.min(Number(input.max), value);
        input.value = roundNumber(value, 2);
        this.#update();
    }

    /** Shows the browser's own message on the first field that isn't filled in properly */
    #fieldsAreValid() {
        const invalidField = Object.values(this.#fields).find(field => !field.checkValidity());
        if(!invalidField) return true;
        //a hidden field can't show its message
        MenuCard.show(invalidField);
        invalidField.reportValidity();
        return false;
    }

    /** @returns {null|object} null until every field is valid */
    #calculate() {
        const f = this.#fields;
        if(!Object.values(f).every(field => field.checkValidity())) return null;

        const width = parseFloat(f.boxWidth.value), height = parseFloat(f.boxHeight.value), depth = parseFloat(f.depthPerSide.value);
        const sides = parseInt(f.numberOfSides.value);
        //LEDs are spaced at the depth to the face, starting half of that in from the edge
        const rows = Math.ceil((height - depth) / depth + 1);
        const columns = Math.ceil((width - depth - LEDMenu.#LED_WIDTH_MM) / depth + 1);
        const totalLEDs = Math.max(0, rows * columns * sides);
        const totalAmp = totalLEDs * (parseFloat(f.ledWatt.value) / (parseFloat(f.loading.value) / 100)) / parseFloat(f.voltage.value);

        const transformer = LEDWiringPlan.chooseTransformer({
            columns, rows, sides, totalAmp, ampAllowance: f.ampAllowance.value, dimming: f.dimmable.checked, voltage: f.voltage.value
        });
        return {
            width, height, depth, sides, rows, columns, totalLEDs, totalAmp,
            transformerName: transformer?.name ?? null,
            transformerAmp: transformer?.amp,
            cheapestTransformer: transformer?.cheapest,
            //0 when the amperage allowance covers the whole load
            transformerQty: Math.max(0, transformer?.i_totalComputedQuantity ?? 0)
        };
    }

    #update() {
        const f = this.#fields;
        this.#syncCards();
        const light = LEDBoxPreview.LIGHT[f.ledColour.value] || LEDBoxPreview.LIGHT["6500K"];
        const css = light.stops.length === 1 ? light.stops[0] : "linear-gradient(to right," + light.stops.join(",") + ")";
        this.#page.querySelector(".ld-swatch").style.background = css;
        this.#page.querySelector(".ld-legendlit").style.background = css;

        //the drawing only needs the box; the totals need every field
        const boxIsValid = [f.boxWidth, f.boxHeight, f.depthPerSide].every(field => field.checkValidity());
        const depth = parseFloat(f.depthPerSide.value), sides = parseInt(f.numberOfSides.value) || 1;
        const result = this.#calculate();
        //150 mm per side is the depth of our acrylic extrusion
        const construction = {extrusion: depth === 150 ? "acrylic" : "plain", rows: Math.max(0, result?.rows ?? 0), columns: Math.max(0, result?.columns ?? 0)};
        const wiring = result && {
            transformerName: result.transformerName, transformerAmp: result.transformerAmp, transformerQty: result.transformerQty, cheapest: result.cheapestTransformer,
            ampPerLed: result.totalLEDs > 0 ? result.totalAmp / result.totalLEDs : 0, ampAllowance: parseFloat(f.ampAllowance.value)
        };
        this.#preview.setBox(boxIsValid ? {width: parseFloat(f.boxWidth.value), height: parseFloat(f.boxHeight.value), depth, sides, light, wiring, isPanelOnly: true, ledName: "LED Module - " + f.ledColour.value + " " + f.ledWatt.value + "W", ledCode: f.ledCode.value.trim(), ...construction} : null);

        const setOutput = (name, text) => {this.#page.querySelector(`[data-out="${name}"]`).textContent = text;};
        setOutput("faces", sides + (sides === 1 ? " face" : " faces"));
        setOutput("depth", boxIsValid ? depth + " mm per side" : "—");
        setOutput("totalDepth", boxIsValid ? roundNumber(depth * sides, 2) + " mm" : "—");

        setOutput("leds", result ? result.totalLEDs : "—");
        setOutput("amps", result ? roundNumber(result.totalAmp, 2) + " A @ " + f.loading.value + "% loading" : "—");
        setOutput("transformer", !result ? "—" : result.transformerName ? "(x" + result.transformerQty + ") " + result.transformerName : "None match this voltage / dimming");
    }

    /**
     * To-scale drawing (mm) stored on the ACM part: the front view with every LED, and a side view showing the depth.
     * Only the front panel is a shape, so the viewer's overall measures are the box size; the rest is marked as annotation.
     */
    static #lightboxSvg({width, height, depth, sides, rows, columns}, light) {
        const f = (value) => roundNumber(value, 2);
        const ledW = LEDMenu.#LED_WIDTH_MM, ledH = LEDMenu.#LED_HEIGHT_MM;
        //centres from half a depth in, evenly spread; a single row/column sits in the middle
        const spread = (count, size, inset) => Array.from({length: count}, (_, i) => count === 1 ? size / 2 : inset + i * (size - 2 * inset) / (count - 1));
        const ledX = spread(columns, width, (depth + ledW) / 2), ledY = spread(rows, height, depth / 2);
        const leds = ledY.map(y => ledX.map(x => "M" + f(x - ledW / 2) + " " + f(y - ledH / 2) + "h" + ledW + "v" + ledH + "h-" + ledW + "z").join("")).join("");

        const totalDepth = depth * sides;
        const sideX = width + Math.max(150, width * 0.12), dimY = height + Math.max(40, height * 0.06);
        const reference = 'fill="none" data-tsvg-reference="1"';
        const label = (x, y, text, anchor = "start") => '<g data-tsvg-measurement="1"><text x="' + f(x) + '" y="' + f(y) + '" font-size="40" fill="#333" text-anchor="' + anchor + '">' + text + "</text></g>";
        const line = (x1, y1, x2, y2) => '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" stroke="#000" stroke-width="2"/>';

        let body = '<path d="M0 0H' + f(width) + "V" + f(height) + 'H0Z" fill="' + (light.stops.length === 1 ? light.stops[0] : "#d9d9e3") + '" stroke="#000" stroke-width="2" opacity="0.55" data-tsvg-translucent="1"/>';
        body += '<path d="' + leds + '" stroke="#245bc2" stroke-width="2" ' + reference + "/>";
        body += label(0, dimY, "Front: " + columns + " x " + rows + " = " + columns * rows + " LEDs" + (sides === 2 ? " per side" : ""));
        body += '<rect x="' + f(sideX) + '" y="0" width="' + f(totalDepth) + '" height="' + f(height) + '" stroke="#000" stroke-width="2" ' + reference + "/>";
        if(sides === 2) body += '<line x1="' + f(sideX + depth) + '" y1="0" x2="' + f(sideX + depth) + '" y2="' + f(height) + '" stroke="#245bc2" stroke-width="2" ' + reference + "/>";
        const tick = Math.max(10, height * 0.015);
        body += '<g data-tsvg-measurement="1">' + line(sideX, dimY, sideX + totalDepth, dimY) + line(sideX, dimY - tick, sideX, dimY + tick) + line(sideX + totalDepth, dimY - tick, sideX + totalDepth, dimY + tick) + "</g>";
        body += label(sideX + totalDepth / 2, dimY + Math.max(50, height * 0.07), "Depth " + (sides === 2 ? f(depth) + " x 2 = " : "") + f(totalDepth) + " mm", "middle");

        const k = svg_mmToPixel(1);
        const viewW = f((sideX + totalDepth) * k), viewH = f((dimY + Math.max(80, height * 0.1)) * k);
        return '<svg xmlns="' + SVG_NAMESPACE_URI + '" data-lightbox="1" width="' + viewW + '" height="' + viewH + '" viewBox="0 0 ' + viewW + " " + viewH + '">'
            + '<g id="mainGcreatedByT" transform="matrix(' + k + " 0 0 " + k + ' 0 0)">' + body + "</g></svg>";
    }

    /** @param {{productNo?: number}} options productNo = add to that product; left out = make a new product */
    async #createProduct({productNo = null} = {}) {
        if(this.#isCreating || !this.#fieldsAreValid()) return;

        //everything is read and checked before Corebridge is touched, so a problem can't leave half a product behind
        const result = this.#calculate();
        const {width, height, sides, totalLEDs, transformerName, transformerQty} = result;
        const light = LEDBoxPreview.LIGHT[this.#fields.ledColour.value];
        const ledName = "LED Module - " + this.#fields.ledColour.value + " " + this.#fields.ledWatt.value + "W";
        const ledPart = predefinedParts_Name_Id?.find(part => part.key.startsWith(ledName));
        let problem = null;
        if(totalLEDs < 1) problem = "The box is too small for any LEDs.";
        else if(!transformerName) problem = "No transformer matches this voltage / dimming.";
        else if(!ledPart) problem = "No part starting with '" + ledName + "' was found in Corebridge.";
        if(problem) {
            Toast.warn(problem, 6000, {position: "top-right"});
            return;
        }

        const lightboxSvg = LEDMenu.#lightboxSvg(result, light);

        this.#isCreating = true;
        this.footer.classList.add("ld-busy");
        this.minimize();
        try {
            const isNewProduct = productNo === null;
            let partIndex = 0;
            if(isNewProduct) {
                await AddBlankProduct();
                productNo = getNumProducts();
                await setProductName(productNo, "LED Panels");
            } else {
                partIndex = getNumPartsInProduct(productNo);
            }

            //ACM, with the lightbox drawing in its notes (opened by the part's SVG button)
            await q_AddPart_DimensionWH(productNo, partIndex, true, ACMLookup["Standard White Gloss"], sides, width, height, "[LED] ACM Panel", false, false, lightboxSvg);
            partIndex++;

            //LED
            await AddPart(ledPart.key, productNo);
            partIndex++;
            await setPartQty(productNo, partIndex, totalLEDs);
            await setPartDescription(productNo, partIndex, "[LED] " + ledName);
            await savePart(productNo, partIndex);

            //TRANSFORMER
            await AddPart(transformerName, productNo);
            partIndex++;
            await setPartQty(productNo, partIndex, transformerQty);
            await setPartDescription(productNo, partIndex, "[LED] " + transformerName);
            await savePart(productNo, partIndex);

            //PRODUCTION
            await AddPart("Production (ea)", productNo);
            partIndex++;
            const productionMins = roundNumber(60 / LEDMenu.#PRODUCTION_LEDS_PER_HOUR * totalLEDs, 2);
            await setProductionTime(productNo, partIndex, productionMins);
            await setPartDescription(productNo, partIndex, "[LED] Production @ (" + LEDMenu.#PRODUCTION_LEDS_PER_HOUR + " LED/h) = " + productionMins + "mins");
            await savePart(productNo, partIndex);

            await this.createSerializedStatePart(productNo, partIndex);

            if(isNewProduct) {
                const sideDescription = sides === 2 ? "Double-Sided" : "Single-Sided";
                await setProductSummary(productNo, "<div>LED light panels</div><div><ul><li>" + sideDescription + "<br></li><li>" + light.summary + "</li><li>Outdoor use<br></li></ul></div><div>Includes supply of transformers and connectors.</div><div>Install price not included - see install item below if applicable.</div><div>Final connection to mains to be done by licenced electrician - see other information below.</div>");
            }
            Toast.notify("Done.", 3000, {position: "top-right"});
        } catch(error) {
            console.error("[TamperScript] LED product failed", error);
            Toast.error("Adding the LED parts failed: " + (error?.message || error), 8000, {position: "top-right"});
        } finally {
            this.#isCreating = false;
            this.footer.classList.remove("ld-busy");
        }
    }
}
