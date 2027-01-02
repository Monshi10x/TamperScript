/**
 * The Frame card's drawing in 3D (three.js, loaded when it's first wanted): the real tube or angle with its mitres, the back-stays with their plates, and the roof they stand on.
 * Everything comes from a FrameLayout. 1 unit = 1 mm: x = across, y = up, the frame's front at z = 0. Its lights and metal are Studio3D's.
 * It draws only when something changes, and has to be disposed of when it isn't seen, because the browser only allows a few of these.
 */
class FrameScene {
    /** which way to look from */
    static #LOOKS = {plain: [0.62, 0.38, 1], stays: [1, 0.42, -0.95]};
    static #COLOURS = {steel: "#aab1b9", aluminium: "#cfd5db", pointed: "#1f5fe0", lines: "#16181b", measure: "#9fb4d6", bolts: "#7f868e", roof: "#7c7b7d"};
    /** a Colorbond roof sheet (a trapezium rib, like Trimdek): from one rib to the next, and a rib's width at its foot and top, mm */
    static #ROOF = {pitch: 190.5, foot: 54, top: 24};
    /** nearest and furthest, as a share of the distance that shows all of it */
    static #ZOOM = {least: 0.05, most: 3, perDelta: 1 / 400};

    #holder;
    #canvas = document.createElement("canvas");
    #message = document.createElement("p");
    #labels = document.createElement("div");
    #THREE;
    #renderer = null;
    #scene;
    #camera;
    #controls;
    #lights;
    #reflections;
    #roof;
    #parts;
    #lines;
    /** cut's letter -> its material, kept from one drawing to the next so nothing has to be got ready again */
    #metals = new Map();
    #lineMaterials;
    #measures = []; //[{at: Vector3, label: HTMLElement}]
    #frame = null;
    #shape = "";
    #pointed;
    #fitDistance = 1;
    #radius = 1;
    #resizeObserver;
    #nextFrame = 0;
    #isPreparing = false;
    #isClosed = false;

    /** @param {HTMLElement} holder filled by the scene */
    constructor(holder) {
        this.#holder = holder;
        this.#labels.className = "fd-labels";
        this.#message.textContent = "Loading the 3D view...";
        holder.replaceChildren(this.#canvas, this.#labels, this.#message);
        this.#start();
    }

    /** @param {{layout: FrameLayout, isAluminium: boolean}} frame */
    show(frame) {
        if(frame === this.#frame) return;
        this.#frame = frame;
        if(!this.#renderer) return;
        this.#build();
        this.#requestDraw();
    }

    /** Lights up one cut. undefined = none */
    point(key) {
        this.#pointed = key;
        this.#metals.forEach((metal, of) => metal.emissive.set(of === key ? FrameScene.#COLOURS.pointed : "#000000"));
        this.#requestDraw();
    }

    fit() {
        if(!this.#renderer) return;
        const way = this.#camera.position.clone().sub(this.#controls.target).normalize();
        this.#measureFit(way);
        this.#controls.target.set(0, 0, 0);
        this.#camera.position.copy(way.multiplyScalar(this.#fitDistance));
        this.#controls.update();
        this.#requestDraw();
    }

    zoomBy(factor) {
        if(!this.#renderer) return;
        const {least, most} = FrameScene.#ZOOM, way = this.#camera.position.clone().sub(this.#controls.target), far = way.length();
        way.multiplyScalar(Math.min(Math.max(far / factor, this.#fitDistance * least), this.#fitDistance * most) / far);
        this.#camera.position.copy(this.#controls.target).add(way);
        this.#controls.update();
        this.#requestDraw();
    }

    dispose() {
        this.#isClosed = true;
        cancelAnimationFrame(this.#nextFrame);
        this.#resizeObserver?.disconnect();
        this.#holder.replaceChildren();
        if(!this.#isPreparing) this.#free();
    }

    #free() {
        if(!this.#renderer) return;
        this.#controls.dispose();
        Studio3D.dispose(this.#scene);
        this.#metals.forEach(metal => metal.dispose());
        Object.values(this.#lineMaterials).forEach(material => material.dispose());
        Object.values(this.#lights).forEach(light => light.dispose());
        this.#reflections.dispose();
        this.#renderer.dispose();
        this.#renderer.forceContextLoss();
        this.#renderer = null;
    }

    #fail(text, error) {
        console.error("[TamperScript] " + text, error);
        this.#message.textContent = text;
    }

    async #start() {
        let OrbitControls;
        try {
            await injectSvg3DViewerImportMap();
            [this.#THREE, {OrbitControls}] = await Promise.all([import("three"), import("three/examples/jsm/controls/OrbitControls.js")]);
        } catch(error) {
            return this.#fail("The 3D view couldn't load. Check the internet connection and press 3D again.", error);
        }
        if(this.#isClosed) return;
        const THREE = this.#THREE;
        try {
            this.#renderer = new THREE.WebGLRenderer({canvas: this.#canvas, antialias: true});
        } catch(error) {
            return this.#fail("This browser couldn't start 3D graphics (WebGL).", error);
        }
        const renderer = this.#renderer;
        renderer.debug.checkShaderErrors = false; //checking waits for the graphics card, with the page frozen
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = false; //they only change when the frame does, not as the view turns
        this.#scene = new THREE.Scene();
        this.#scene.background = new THREE.Color(Studio3D.BACKGROUND);
        this.#camera = new THREE.PerspectiveCamera(34, 1, 1, 100000);
        this.#lights = Studio3D.addLights(THREE, this.#scene, this.#camera);
        this.#lights.key.castShadow = true;
        this.#reflections = Studio3D.makeReflections(THREE, renderer);
        this.#scene.environment = this.#reflections.texture;
        this.#lineMaterials = {
            joint: new THREE.LineBasicMaterial({color: FrameScene.#COLOURS.lines, transparent: true, opacity: 0.55}),
            measure: new THREE.LineBasicMaterial({color: FrameScene.#COLOURS.measure, depthTest: false, transparent: true})
        };
        //always there, or the graphics card would have to be got ready again for the first back-stay
        this.#roof = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({color: FrameScene.#COLOURS.roof, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6, side: THREE.DoubleSide}));
        this.#roof.receiveShadow = true;
        this.#parts = new THREE.Group();
        this.#lines = new THREE.Group();
        this.#scene.add(this.#roof, this.#parts, this.#lines);

        this.#controls = new OrbitControls(this.#camera, this.#canvas);
        this.#controls.enableDamping = false; //it stops when the mouse does
        this.#controls.enableZoom = false;
        this.#controls.screenSpacePanning = true;
        this.#controls.addEventListener("change", () => this.#requestDraw());
        this.#canvas.addEventListener("wheel", event => {
            if(!event.ctrlKey) return; //the card scrolls
            event.preventDefault();
            this.zoomBy(Math.exp(-event.deltaY * FrameScene.#ZOOM.perDelta));
        }, {passive: false});
        this.#resize();
        this.#resizeObserver = new ResizeObserver(() => this.#resize());
        this.#resizeObserver.observe(this.#holder);
        if(this.#frame) this.#build();

        //in the background, or the first picture would freeze the page
        this.#isPreparing = true;
        try {
            await renderer.compileAsync(this.#scene, this.#camera);
        } catch(error) {
            console.warn("[TamperScript] 3D materials will be prepared as they're drawn", error);
        }
        this.#isPreparing = false;
        if(this.#isClosed) return this.#free();
        this.#message.remove();
        this.#requestDraw();
    }

    #resize() {
        const {clientWidth: w, clientHeight: h} = this.#holder;
        if(!w || !h || !this.#renderer) return;
        this.#renderer.setSize(w, h, false);
        this.#camera.aspect = w / h;
        this.#camera.updateProjectionMatrix();
        if(this.#frame && this.#shape) {
            const before = this.#fitDistance;
            this.#measureFit(this.#camera.position.clone().sub(this.#controls.target).normalize());
            this.zoomBy(before / this.#fitDistance);
        }
        this.#requestDraw();
    }

    #requestDraw() {
        if(this.#nextFrame || !this.#renderer || this.#isPreparing || this.#isClosed) return;
        this.#nextFrame = requestAnimationFrame(() => {
            this.#nextFrame = 0;
            if(!this.#renderer || this.#isClosed || !this.#holder.clientWidth) return;
            const far = this.#camera.position.length(), near = Math.max(1, (far - this.#radius) * 0.8);
            Object.assign(this.#camera, {near, far: Math.max(far, 0) + this.#radius * 2});
            this.#camera.updateProjectionMatrix();
            this.#renderer.render(this.#scene, this.#camera);
            this.#placeLabels();
        });
    }

    /** the sizes' words stay the same size and the right way up, so they're on the page, over the picture */
    #placeLabels() {
        const {clientWidth: w, clientHeight: h} = this.#holder;
        for(const {at, label} of this.#measures) {
            const spot = at.clone().project(this.#camera);
            label.style.transform = `translate(${roundNumber((spot.x + 1) * w / 2, 1)}px, ${roundNumber((1 - spot.y) * h / 2, 1)}px) translate(-50%, -50%)`;
            label.hidden = spot.z > 1;
        }
    }

    // ----- what's drawn -----

    #build() {
        const THREE = this.#THREE, {layout, isAluminium} = this.#frame, {width, height, section: {depth}, stays} = layout;
        for(const group of [this.#parts, this.#lines]) group.children.splice(0).forEach(child => child.geometry.dispose()); //their materials are kept
        this.#measures = [];
        this.#labels.replaceChildren();
        if(!layout.fits) return;

        //the middle of everything is the middle of the view
        const lowest = Math.min(0, -(stays?.clearance ?? 0), stays?.roofAt(stays.distance) ?? 0), back = stays ? depth + stays.distance : depth, middle = [width / 2, (height + lowest) / 2, -back / 2];
        const put = ([x, y, z]) => [x - middle[0], y - middle[1], z - middle[2]], colour = isAluminium ? FrameScene.#COLOURS.aluminium : FrameScene.#COLOURS.steel, longest = Math.max(width, height - lowest, back);

        for(const {x, y} of layout.places) for(const {points: [a, b, c, d], key} of layout.members) {
            const mix = (from, to, share) => [x + from[0] + (to[0] - from[0]) * share, height - y - from[1] - (to[1] - from[1]) * share], {face} = layout.section;
            this.#add(FrameScene.#sweep(layout.section, layout.isAngle, (u, v, isEnd) => put([...(isEnd ? mix(b, c, u / face) : mix(a, d, u / face)), -v])), key, colour, longest);
        }
        if(stays) this.#buildStays(stays, depth, put, colour, longest);
        this.#roof.visible = !!stays;

        const off = longest * 0.05 + 30, line = (a, b, words, side) => this.#measure(put(a), put(b), words, side, off);
        line([0, height, 0], [width, height, 0], roundNumber(width, 1), [0, 1, 0]);
        line([0, 0, 0], [0, height, 0], roundNumber(height, 1), [-1, 0, 0]);
        if(stays) {
            const x = stays.places.at(-1).x + stays.section.face / 2, [footX, footY] = stays.footAt, [start, end] = [[x, stays.height, stays.bolt ? -depth / 2 : -depth], [x, footY, -depth - footX]];
            line([x, 0, start[2]], start, roundNumber(stays.height, 1) + " up", [1, 0, 0]);
            line([x, footY, -depth], end, roundNumber(footX, 1) + " back", [1, 0, 0]);
            this.#label(new THREE.Vector3(...put(start)).lerp(new THREE.Vector3(...put(end)), 0.5), roundNumber(stays.length, 1) + " stay");
        }

        this.#radius = Math.hypot(width, height - lowest, back) / 2 + off * 2;
        Studio3D.fitShadows([this.#lights.key], {center: new THREE.Vector3(), radius: this.#radius});
        this.#renderer.shadowMap.needsUpdate = true;
        //another size, or back-stays on or off: look at all of it again. Anything else leaves the view where it is
        const shape = [width, height, back, lowest].map(Math.round).join();
        if(shape === this.#shape) return;
        const isFirst = !this.#shape || stays && this.#shape.split(",")[2] === String(Math.round(depth));
        this.#shape = shape;
        if(isFirst) this.#camera.position.set(...FrameScene.#LOOKS[stays ? "stays" : "plain"]);
        this.fit();
    }

    /** the distance that shows all of it, looking from a direction (a unit vector) */
    #measureFit(way) {
        const THREE = this.#THREE, [width, height, back, lowest] = this.#shape.split(",").map(Number), room = Math.max(width, height) * 0.1 + 40;
        const half = new THREE.Vector3(width + room, height - lowest + room, back + room).multiplyScalar(0.5), box = new THREE.Box3(half.clone().negate(), half);
        this.#fitDistance = Studio3D.fitDistance(THREE, this.#camera, way, box);
    }

    #buildStays(stays, depth, put, colour, longest) {
        const {section, points: [topStart, topEnd, lowEnd, lowStart], plate, angle, up, bolt, screwAt, footAt, frame} = stays, {width} = frame, along = [up[1], -up[0]];
        const mix = (from, to, share) => [from[1] + (to[1] - from[1]) * share, -depth - from[0] - (to[0] - from[0]) * share], at = (x, [back, high]) => put([x, high, -depth - back]);
        /** a bolt or screw, round a line: u and v = two directions across it, [x, back, up] */
        const rod = (key, from, to, u, v, radius) => this.#add(FrameScene.#prism(Array.from({length: 6}, (_, i) => [Math.cos(i * Math.PI / 3) * radius, Math.sin(i * Math.PI / 3) * radius]), (i, isFar, [across, over]) => {
            const [x, back, high] = (isFar ? to : from).map((value, axis) => value + u[axis] * across + v[axis] * over);
            return at(x, [back, high]);
        }), key, FrameScene.#COLOURS.bolts, longest);
        const sideways = (key, x1, x2, [back, high], radius) => rod(key, [x1, back, high], [x2, back, high], [0, 1, 0], [0, 0, 1], radius);
        for(const {x, upright} of stays.places) {
            //seen from the side its depth is across, so it's swept the other way round
            this.#add(FrameScene.#sweep({face: section.depth, depth: section.face, wall: section.wall}, stays.isAngle, (u, v, isEnd) => put([x - section.face / 2 + v, ...(isEnd ? mix(topEnd, lowEnd, u / section.depth) : mix(topStart, lowStart, u / section.depth))])), "S", colour, longest);
            const inward = x > width / 2 ? -1 : 1, side = x + inward * section.face / 2;
            for(const [outline, key] of stays.fixings) {
                const block = (points, x1, x2) => this.#add(FrameScene.#prism(points, (i, isFar, point) => at(isFar ? x2 : x1, point)), key, colour, longest);
                if(key === "P") block(outline, x - plate.width / 2, x + plate.width / 2);
                else {
                    const [a, b] = outline, thick = point => [point[0] + up[0] * angle.wall, point[1] + up[1] * angle.wall];
                    block(outline, side, side + inward * angle.wall);
                    block([a, b, thick(b), thick(a)], side + inward * angle.wall, side + inward * angle.flat);
                }
            }
            if(bolt) {
                const ends = [upright - inward * frame.section.face / 2, side];
                sideways("B", ...ends, bolt, 6);
                sideways("B", ends[0], ends[0] - inward * 8, bolt, 11);
                sideways("B", ends[1], ends[1] + inward * 11, bolt, 11);
            }
            if(angle) {
                const head = side + inward * angle.wall, middle = side + inward * (angle.flat + angle.wall) / 2;
                sideways("L", head, head + inward * 6, screwAt, 6);
                for(const share of [-0.3, 0.3]) {
                    const [from, to] = [angle.wall, angle.wall + 6].map(high => [middle, ...footAt.map((value, i) => value + along[i] * angle.length * share + up[i] * high)]);
                    rod("L", from, to, [1, 0, 0], [0, ...along], 6);
                }
            }
        }

        //the ribs run down the slope, and everything stands on top of them
        const over = Math.max(longest * 0.08, 150), {pitch, foot, top} = FrameScene.#ROOF, {RIB} = FrameStays, ends = [-depth - over, stays.distance + over], profile = [];
        for(let x = -Math.ceil(over / pitch) * pitch; x <= width + over; x += pitch) profile.push([x - foot / 2, RIB], [x - top / 2, 0], [x + top / 2, 0], [x + foot / 2, RIB]);
        const spot = ([x, down], back) => at(x, [back - up[0] * down, stays.roofAt(back) - 1 - up[1] * down]);
        this.#roof.geometry.dispose();
        this.#roof.geometry = this.#geometry(profile.slice(1).map((to, i) => [spot(profile[i], ends[0]), spot(to, ends[0]), spot(to, ends[1]), spot(profile[i], ends[1])]));
    }

    /** @param {number[][][]} quads four corners each */
    #geometry(quads) {
        const geometry = new this.#THREE.BufferGeometry();
        geometry.setAttribute("position", new this.#THREE.Float32BufferAttribute(quads.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 3));
        geometry.computeVertexNormals();
        return geometry;
    }

    /** one cut, with thin lines where it ends, so the joins show */
    #add({faces, edges}, key, colour, longest) {
        const THREE = this.#THREE;
        if(!this.#metals.has(key)) this.#metals.set(key, Studio3D.reflective(THREE, Object.assign(Studio3D.metal(THREE), {emissive: new THREE.Color(key === this.#pointed ? FrameScene.#COLOURS.pointed : "#000000"), emissiveIntensity: 0.55}), longest * 0.75 + 1200));
        const metal = this.#metals.get(key), mesh = new THREE.Mesh(this.#geometry(faces), metal);
        metal.color.set(colour);
        mesh.castShadow = mesh.receiveShadow = true;
        this.#parts.add(mesh);
        const lines = new THREE.BufferGeometry();
        lines.setAttribute("position", new THREE.Float32BufferAttribute(edges.flatMap(loop => loop.flatMap((point, i) => [...point, ...loop[(i + 1) % loop.length]])), 3));
        this.#parts.add(new THREE.LineSegments(lines, this.#lineMaterials.joint));
    }

    #measure(a, b, words, side, off) {
        const THREE = this.#THREE, move = (point, by) => point.map((value, i) => value + side[i] * by), [from, to] = [move(a, off), move(b, off)];
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute([from, to, move(a, off * 0.2), move(a, off * 1.25), move(b, off * 0.2), move(b, off * 1.25)].flat(), 3));
        this.#lines.add(new THREE.LineSegments(geometry, this.#lineMaterials.measure));
        this.#label(new THREE.Vector3(...from).lerp(new THREE.Vector3(...to), 0.5), words);
    }

    #label(at, words) {
        const label = document.createElement("span");
        label.textContent = words;
        this.#labels.append(label);
        this.#measures.push({at, label});
    }

    // ----- shapes, as lists of quads -----

    /** A flat outline (4 or 6 corners) with a thickness. @param {(i: number, isFar: boolean, corner: number[]) => number[]} at where a corner of it is */
    static #prism(outline, at) {
        const near = outline.map((corner, i) => at(i, false, corner)), far = outline.map((corner, i) => at(i, true, corner)), {length} = outline;
        const ends = [near, far].flatMap(([a, b, c, d, e, f]) => length === 6 ? [[a, b, c, d], [a, d, e, f]] : [[a, b, c, d]]);
        return {faces: [...ends, ...near.map((point, i) => [point, near[(i + 1) % length], far[(i + 1) % length], far[i]])], edges: [near, far]};
    }

    /**
     * A tube or angle from one cut end to the other
     * @param {(u: number, v: number, isEnd: boolean) => number[]} at u = across its face from its outer edge, v = its depth from the front
     */
    static #sweep({face, depth, wall}, isAngle, at) {
        const t = Math.min(wall || Math.min(face, depth) * 0.06, face / 2.2, depth / 2.2);
        const loops = isAngle ? [[[0, 0], [face, 0], [face, t], [t, t], [t, depth], [0, depth]]] : [FrameScene.#rounded(0, 0, face, depth, t * 2), FrameScene.#rounded(t, t, face - t, depth - t, t)];
        const caps = isAngle ? [[[0, 0], [face, 0], [face, t], [0, t]], [[0, t], [t, t], [t, depth], [0, depth]]] : loops[0].map((corner, i, {length}) => [corner, loops[0][(i + 1) % length], loops[1][(i + 1) % length], loops[1][i]]);
        const sides = loops.flatMap(loop => loop.map(([u, v], i) => {
            const [u2, v2] = loop[(i + 1) % loop.length];
            return [at(u, v, false), at(u2, v2, false), at(u2, v2, true), at(u, v, true)];
        }));
        const ends = [false, true];
        return {faces: [...sides, ...ends.flatMap(isEnd => caps.map(cap => cap.map(([u, v]) => at(u, v, isEnd))))], edges: ends.map(isEnd => loops[0].map(([u, v]) => at(u, v, isEnd)))};
    }

    static #rounded(u0, v0, u1, v1, radius) {
        const r = Math.min(radius, (u1 - u0) / 2.2, (v1 - v0) / 2.2), steps = 4;
        return [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]].flatMap(([u, v, from]) => Array.from({length: steps + 1}, (_, i) => {
            const turn = (from + 90 * i / steps) * Math.PI / 180;
            return [u + r * Math.cos(turn), v + r * Math.sin(turn)];
        }));
    }
}
