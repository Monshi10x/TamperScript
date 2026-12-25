/**
 * A post and panel sign worked out in full from the menu's fields: every tube, sheet, footing and screw, with its size and place (all in mm).
 * Sizes only, no drawing and no page. The 2D drawing, the 3D scene, the workshop PDF and the parts put on the quote all read it, so they can't disagree.
 *
 * Whole sign: x to the right, y up from the ground, z towards the front; the posts' front is z = 0.
 * Each side of the sign has its own flat coordinates: x along it from the left (as seen from its front), y up, z out from the frame's front.
 * Side A faces the front. Side B (3 posts) runs back from the right-hand corner and faces right.
 */
class BillboardModel {
    /** the names saved with a quote's menu, so never change them. place = where the frame goes */
    static LAYOUTS = {
        "2 Post, Centre Frame, Centre Sign": {posts: 2, place: "centre", label: "Between the posts"},
        "2 Post, Forward Frame, Front Sign": {posts: 2, place: "forward", label: "Flush, sign over the posts"},
        "2 Post, Front Frame, Front Sign": {posts: 2, place: "front", label: "In front of the posts"},
        "3 Post, Centre Frame, Centre Sign": {posts: 3, place: "centre", label: "Corner, between the posts"},
        "3 Post, Forward Frame, Front Sign": {posts: 3, place: "forward", label: "Corner, sign over the posts"},
        "3 Post, Front Frame, Front Sign": {posts: 3, place: "front", label: "Corner, in front of the posts"},
        "1 Post, Front Frame, Front Sign": {posts: 1, place: "front", label: "One post"}
    };
    static DEFAULT_LAYOUT = "2 Post, Centre Frame, Centre Sign";

    static SHEET = {width: 2440, height: 1220, thickness: 3};
    static #BANNER_THICKNESS = 1;
    /** tek screws through the frame into the posts */
    static #SCREW_SPACING = 400;
    static #SCREW_FROM_END = 50;
    /** phillips screws through the sheets into the bars: at the corners and about this far apart */
    static #SIGN_SCREW_SPACING = 600;
    /** how much of a sheet's edge has to be on a bar */
    static #JOIN_BEARING = 8;
    static BAG_KG = 20;
    static #CONCRETE_KG_PER_CUBIC_M = 2406;

    layout;
    spec;
    /** [{name: "A" | "B", x, z, turn: 0 | 90, frame: {x, width, height}, front, back, tubes: [], screws: [], postSpans}] */
    sides = [];
    /** [{x0, x1, z0, z1, top, bottom, length}] */
    posts = [];
    /** what to look at before it's made: [{text, isError}] */
    warnings = [];

    /**
     * @param {object} spec
     * @param {string} spec.layout one of LAYOUTS
     * @param {{isOn: boolean, type: "acm" | "blank" | "banner", isDouble: boolean, isBackBlank: boolean, a: {width, height}, b: {width, height}}} spec.sign
     * @param {{isOn: boolean, a, b, width, depth, wall, vertical, horizontal, isMitred, isWelded, isQubelok}} spec.frame a and b are only used without a sign
     * @param {{isOn: boolean, height, width, depth, wall}} spec.posts height above the ground
     * @param {{isOn: boolean, depth, diameter, hasCage}} spec.footing
     * @param {{isOn: boolean, width, length, thickness, holes, holeDiameter}} spec.baseplate
     */
    constructor(spec) {
        this.spec = spec;
        this.layout = BillboardModel.LAYOUTS[spec.layout] ?? BillboardModel.LAYOUTS[BillboardModel.DEFAULT_LAYOUT];
        this.#place();
        this.sides.forEach(side => {
            side.tubes = spec.frame.isOn ? this.#tubes(side) : [];
            side.screws = this.#screws(side);
            [side.front, side.back].filter(Boolean).forEach(face => {
                face.sheets = this.#sheets(side, face);
                face.screws = this.#signScrews(side, face);
            });
        });
        this.#check();
    }

    get hasCorner() {return this.layout.posts === 3;}
    get postCount() {return this.layout.posts;}
    /** the top of the sign, the frame and the posts */
    get top() {return this.spec.posts.height;}
    get isBetweenPosts() {return this.layout.place !== "front";}
    /** welded between the posts, which are then its ends. In front of them it keeps its own ends */
    get isWeldedIn() {return this.spec.frame.isWelded && !this.spec.frame.isQubelok && this.isBetweenPosts && this.spec.posts.isOn;}

    get #skin() {return this.spec.sign.type === "banner" ? BillboardModel.#BANNER_THICKNESS : BillboardModel.SHEET.thickness;}

    /** the sizes that follow from the sign's: the frame behind it and its back. Sizes of the frame alone when there's no sign */
    static sizes({layout, sign, frame, posts}) {
        const {posts: count, place} = BillboardModel.LAYOUTS[layout] ?? BillboardModel.LAYOUTS[BillboardModel.DEFAULT_LAYOUT];
        const W = posts.width, D = posts.depth, fd = frame.isOn ? frame.depth : 0, isCorner = count === 3;
        /** front - frame, and frame - back */
        const lessA = {centre: [0, 0], forward: [2 * W, 0], front: [0, count === 1 ? 0 : isCorner ? 2 * W + fd : 2 * W]}[place];
        const lessB = {centre: [0, 0], forward: [W + D, 0], front: [fd, W + D]}[place];
        const side = (less, front, own) => {
            const frameSize = sign.isOn ? {width: front.width - less[0], height: front.height} : own;
            return {front: sign.isOn ? front : null, frame: frameSize, back: sign.isOn ? {width: frameSize.width - less[1], height: front.height} : null};
        };
        return {a: side(lessA, sign.a, frame.a), b: isCorner ? side(lessB, sign.b, frame.b) : null};
    }

    #place() {
        const {spec, layout: {posts: count, place}} = this, {a, b} = BillboardModel.sizes(spec), W = spec.posts.width, D = spec.posts.depth, H = this.top;
        const fd = spec.frame.isOn ? spec.frame.depth : 0, isCorner = count === 3, F = a.frame.width, isDouble = spec.sign.isOn && spec.sign.isDouble;
        const footing = spec.footing.isOn ? spec.footing.depth : 0, plate = spec.baseplate.isOn ? spec.baseplate.thickness : 0;
        const post = (x0, z1, width = W, depth = D) => ({x0, x1: x0 + width, z0: z1 - depth, z1, top: H, bottom: plate - footing, length: H - plate + footing});
        /** offsets: how far the front (and back) sheet starts before (after) the frame's left end */
        const side = (name, {front, frame, back}, {x, z, turn = 0, frontX = 0, backX = 0, postSpans}) => {
            const bottom = H - frame.height, face = (size, from, isBack) => size && {x: from, width: size.width, height: size.height, y: H - size.height, isBack, isBlank: spec.sign.type === "blank" || (isBack && spec.sign.isBackBlank), z0: isBack ? -fd - this.#skin : 0, z1: isBack ? -fd : this.#skin};
            return {name, x, z, turn, bottom, depth: fd, frame, front: face(front, frontX, false), back: isDouble ? face(back, backX, true) : null, postSpans};
        };

        if(count === 1) {
            this.posts = [post(F / 2 - W / 2, 0)];
            //a double-sided sign's back sheet goes between the frame and the post
            this.sides = [side("A", a, {x: 0, z: fd + (isDouble ? this.#skin : 0), postSpans: [[F / 2 - W / 2, F / 2 + W / 2]]})];
            return;
        }
        const right = place === "front" ? F - W - (isCorner ? fd : 0) : W + F;
        this.posts = [post(0, 0), post(right, 0)];
        this.sides = [side("A", a, place === "centre" ? {x: W, z: -(D - fd) / 2, postSpans: [[-W, 0], [F, F + W]]}
            : place === "forward" ? {x: W, z: 0, frontX: -W, postSpans: [[-W, 0], [F, F + W]]}
                : {x: 0, z: fd, backX: W, postSpans: [[0, W], [right, right + W]]})];
        if(!isCorner) return;

        const FB = b.frame.width;
        if(place === "front") {
            this.posts.push(post(F - fd - D, -FB + W, D, W));
            this.sides.push(side("B", b, {x: F, z: 0, turn: 90, frontX: -fd, backX: D, postSpans: [[0, D], [FB - W, FB]]}));
        } else {
            const isCentre = place === "centre", middle = right + W / 2;
            this.posts.push(post(isCentre ? middle - D / 2 : right + W - D, -D - FB, D, W));
            this.sides.push(side("B", b, {x: isCentre ? middle + fd / 2 : right + W, z: -D, turn: 90, frontX: isCentre ? 0 : -D, postSpans: [[-D, 0], [FB, FB + W]]}));
        }
    }

    // ----- frame -----

    /** The bars of one side: [{kind: "rail" | "end" | "vertical" | "horizontal", x0, x1, y0, y1, runsUp, isMitred, length}] */
    #tubes(side) {
        const {width: t, vertical, horizontal, isMitred, isQubelok} = this.spec.frame, {frame: {width: F, height: h}, bottom} = side, isWeldedIn = this.isWeldedIn, tubes = [];
        if(!(F > 2 * t && h > 2 * t && t > 0)) return tubes;
        const add = (kind, x0, x1, y0, y1, runsUp, mitred = false) => tubes.push({kind, x0, x1, y0: bottom + y0, y1: bottom + y1, runsUp, isMitred: mitred, length: runsUp ? y1 - y0 : x1 - x0});
        const mitred = isMitred && !isWeldedIn && !isQubelok;
        add("rail", 0, F, h - t, h, false, mitred);
        add("rail", 0, F, 0, t, false, mitred);
        const from = isWeldedIn ? 0 : t, inside = F - 2 * from, gap = (inside - vertical * t) / (vertical + 1), gapUp = (h - 2 * t - horizontal * t) / (horizontal + 1);
        if(!isWeldedIn) [0, F - t].forEach(x => add("end", x, x + t, mitred ? 0 : t, mitred ? h : h - t, true, mitred));
        for(let i = 0; i < vertical; i++) {
            const x = from + (i + 1) * gap + i * t;
            add("vertical", x, x + t, t, h - t, true);
        }
        for(let j = 0; j < horizontal; j++) {
            const y = t + (j + 1) * gapUp + j * t;
            for(let i = 0; i <= vertical; i++) {
                const x = from + i * (gap + t);
                add("horizontal", x, x + gap, y, y + t, false);
            }
        }
        return tubes;
    }

    /** [{length, count, cut}] for one side, in the order the workshop reads them */
    static cutList(side) {
        const cuts = new Map();
        side.tubes.forEach(({kind, length, isMitred}) => {
            const size = roundNumber(length, 1), key = kind + size;
            const cut = cuts.get(key) ?? {kind, length: size, count: 0, cut: isMitred ? "mitred" : "straight"};
            cut.count++;
            cuts.set(key, cut);
        });
        return [...cuts.values()];
    }

    static tubeLength(side) {return side.tubes.reduce((sum, {length}) => sum + length, 0);}

    /** plastic joiners in a Qubelok frame */
    get qubelokJoiners() {
        const {vertical, horizontal} = this.spec.frame, count = this.sides.length;
        return {corners: 4 * count, tees: (2 * vertical + 2 * horizontal) * count, crosses: vertical * horizontal * count};
    }

    /** tek screws holding one side's frame to the posts: [{x, y, z, way: [x, z]}] in the side's own coordinates, way = the way they go in */
    #screws(side) {
        const {frame, posts} = this.spec;
        if(!frame.isOn || !posts.isOn || !side.tubes.length || (frame.isWelded && !frame.isQubelok)) return [];
        const t = frame.width, middle = -side.depth / 2, low = Math.max(side.bottom, 0);
        const heights = () => {
            const from = low + BillboardModel.#SCREW_FROM_END, to = this.top - BillboardModel.#SCREW_FROM_END, count = Math.max(1, Math.ceil((to - from) / BillboardModel.#SCREW_SPACING));
            return Array.from({length: count + 1}, (_, i) => from + (to - from) * i / count);
        };
        if(this.isBetweenPosts) return [[t, -1], [side.frame.width - t, 1]].flatMap(([x, way]) => heights().map(y => ({x, y, z: middle, way: [way, 0]})));
        return side.postSpans.flatMap(([from, to]) => {
            const upright = side.tubes.filter(({runsUp}) => runsUp).map(({x0, x1}) => [Math.max(x0, from), Math.min(x1, to)]).find(([x0, x1]) => x1 - x0 >= 12);
            if(upright) return heights().map(y => ({x: (upright[0] + upright[1]) / 2, y, z: 0, way: [0, -1]}));
            //no upright over this post, so through every bar that crosses it
            const x = (from + to) / 2, rows = new Set(side.tubes.filter(({runsUp, x0, x1}) => !runsUp && x0 <= x && x1 >= x).map(({y0, y1}) => (y0 + y1) / 2));
            return [...rows].map(y => ({x, y, z: 0, way: [0, -1]}));
        });
    }

    get screwCount() {return this.sides.reduce((sum, {screws}) => sum + screws.length, 0);}

    /**
     * phillips screws holding a face's sheets: round each sheet, in the middle of the bars its edges are on, at the corners and about every 600 mm.
     * An edge with no bar behind it has none. @returns {{x: number, y: number}[]} in the side's own coordinates
     */
    #signScrews(side, face) {
        const {sign, frame, posts} = this.spec, places = new Map();
        if(sign.type === "banner" || !(face.width > 0 && face.height > 0)) return [];
        //the posts are behind the front too when the frame is flush with them, or there's no frame
        const isOnPosts = posts.isOn && !face.isBack && (this.layout.place === "forward" || (!frame.isOn && this.layout.place === "front"));
        const uprights = [...side.tubes.filter(({runsUp}) => runsUp), ...(isOnPosts ? side.postSpans.map(([x0, x1]) => ({x0, x1, y0: 0, y1: this.top})) : [])], levels = side.tubes.filter(({runsUp}) => !runsUp), members = [...uprights, ...levels];
        const least = BillboardModel.#JOIN_BEARING, isOn = (x, y) => members.some(({x0, x1, y0, y1}) => x > x0 && x < x1 && y > y0 && y < y1);
        /** the middle of the part of a bar that's under this edge of a sheet, or null. from and to: the sheet's two edges, isEnd = the one at to */
        const line = (bars, [low, high], from, to, isEnd) => {
            const under = bars.map(bar => [Math.max(bar[low], from), Math.min(bar[high], to)]).filter(([a, b]) => b - a >= least).sort((p, q) => isEnd ? q[1] - p[1] : p[0] - q[0])[0];
            return under && Math.abs((isEnd ? to - under[1] : under[0] - from)) < 100 ? (under[0] + under[1]) / 2 : null;
        };
        const add = (x, y) => {if(isOn(x, y)) places.set(roundNumber(x, 0) + "," + roundNumber(y, 0), {x, y});};
        const along = (from, to, place) => {
            const count = Math.max(1, Math.ceil((to - from) / BillboardModel.#SIGN_SCREW_SPACING - 1e-6));
            for(let i = 0; i <= count; i++) place(from + (to - from) * i / count);
        };
        BillboardModel.sheetPieces(face).forEach(piece => {
            const x0 = face.x + piece.x, y0 = face.y + piece.y, x1 = x0 + piece.width, y1 = y0 + piece.height, inset = Math.max(frame.width / 2 || 0, 12);
            const [left, right] = [false, true].map(isEnd => line(uprights, ["x0", "x1"], x0, x1, isEnd)), [bottom, top] = [false, true].map(isEnd => line(levels, ["y0", "y1"], y0, y1, isEnd));
            const span = [left ?? x0 + inset, right ?? x1 - inset], rise = [bottom ?? y0 + inset, top ?? y1 - inset];
            [bottom, top].filter(y => y !== null).forEach(y => along(...span, (x) => add(x, y)));
            [left, right].filter(x => x !== null).forEach(x => along(...rise, (y) => add(x, y)));
        });
        return [...places.values()];
    }

    get signScrewCount() {return this.faces.reduce((sum, {face}) => sum + face.screws.length, 0);}

    // ----- sheets -----

    /** the middles of the bars a sheet's edge can be fixed to, from the face's own left (or bottom) */
    #bars(side, face, isUpright) {
        const bars = side.tubes.filter(({runsUp, kind}) => runsUp === isUpright && kind !== "rail").map(({x0, x1, y0, y1}) => isUpright ? (x0 + x1) / 2 - face.x : (y0 + y1) / 2 - face.y);
        //the posts of a flush frame carry the sign's front too, along with their half of the frame's end
        if(isUpright && this.layout.place === "forward" && !face.isBack && this.spec.posts.isOn) side.postSpans.forEach(([from, to]) => bars.push((from + to) / 2 - face.x));
        const size = isUpright ? face.width : face.height;
        return [...new Set(bars.map(at => roundNumber(at, 2)))].filter(at => at > BillboardModel.#JOIN_BEARING && at < size - BillboardModel.#JOIN_BEARING).sort((a, b) => a - b);
    }

    /** Places for the joins so no piece is over most: on the bars, with one more piece if that's what it takes, or else evenly spaced */
    static #joins(size, most, bars) {
        const pieces = Math.ceil(size / most - 1e-6);
        const evenly = (count) => Array.from({length: count - 1}, (_, i) => size * (i + 1) / count);
        if(!(pieces > 1)) return [];
        const onBars = (even) => {
            let best = null;
            const choose = (chosen, cost) => {
                if(best && cost >= best.cost) return;
                const last = chosen.at(-1) ?? 0;
                if(chosen.length === even.length) {
                    if(size - last <= most + 0.01) best = {cost, chosen};
                    return;
                }
                bars.filter(at => at > last && at - last <= most + 0.01).forEach(at => choose([...chosen, at], cost + Math.abs(at - even[chosen.length])));
            };
            if(bars.length <= 40) choose([], 0);
            return best?.chosen.map(at => ({at, isOnBar: true}));
        };
        return onBars(evenly(pieces)) ?? onBars(evenly(pieces + 1)) ?? evenly(pieces).map(at => ({at, isOnBar: bars.some(bar => Math.abs(bar - at) < 1)}));
    }

    /** How a face is made up from standard sheets, butted together: {columns: [{at, isOnBar}], rows: [...], count, isUpright}. A banner is one piece */
    #sheets(side, face) {
        const {width, height} = BillboardModel.SHEET;
        if(this.spec.sign.type === "banner" || !(face.width > 0 && face.height > 0)) return {columns: [], rows: [], count: 1, isUpright: false};
        const upright = this.#bars(side, face, true), level = this.#bars(side, face, false);
        const options = [[width, height, false], [height, width, true]].map(([w, h, isUpright]) => {
            const columns = BillboardModel.#joins(face.width, w, upright), rows = BillboardModel.#joins(face.height, h, level);
            return {columns, rows, isUpright, count: (columns.length + 1) * (rows.length + 1), loose: [...columns, ...rows].filter(({isOnBar}) => !isOnBar).length};
        });
        return options.sort((a, b) => !!a.loose - !!b.loose || a.count - b.count || a.loose - b.loose)[0];
    }

    /** the pieces of a face, from its bottom left: [{x, y, width, height}] */
    static sheetPieces({width, height, sheets}) {
        const across = [0, ...sheets.columns.map(({at}) => at), width], up = [0, ...sheets.rows.map(({at}) => at), height];
        return up.slice(1).flatMap((top, j) => across.slice(1).map((end, i) => ({x: across[i], y: up[j], width: end - across[i], height: top - up[j]})));
    }

    get faces() {return this.sides.flatMap(side => [side.front, side.back].filter(Boolean).map(face => ({side, face, name: "Side " + side.name + (face.isBack ? " back" : " front")})));}

    // ----- in the ground -----

    /** per footing, less the post that stands in it */
    get concreteVolume() {
        const {footing: {isOn, depth, diameter}, posts} = this.spec;
        if(!isOn) return 0;
        const radius = diameter / 2000;
        return depth / 1000 * (Math.PI * radius * radius - posts.width / 1000 * posts.depth / 1000);
    }

    /** 20 kg bags for all the footings, not rounded up */
    get concreteBags() {return Math.max(0, this.postCount * this.concreteVolume * BillboardModel.#CONCRETE_KG_PER_CUBIC_M / BillboardModel.BAG_KG);}

    // ----- powdercoating -----

    /**
     * What the powdercoater charges for. A frame takes up its width x height in the booth, so that's its area (one face, whichever way round);
     * loose posts are charged for their outside faces, and the baseplates welded to them for both faces; posts welded to the frame hang with it, so they and their plates count in its width and height.
     * @returns {{part: string, width: number, height: number, count: number, sqm: number, text: string}[]}
     */
    coating({frame, posts}) {
        const {posts: {width: W, depth: D, isOn}, baseplate: plate} = this.spec, items = [], over = plate.isOn ? Math.max(0, plate.width - W) : 0, thick = plate.isOn ? plate.thickness : 0, f = (value) => roundNumber(value, 1);
        const add = (part, width, height, count, text) => items.push({part, width: f(width), height: f(height), count, sqm: width * height * count / 1e6, text});
        const isOne = this.isWeldedIn && frame && posts;
        if(frame && this.spec.frame.isOn) this.sides.forEach(({name, frame: {width, height}}, i) => {
            if(isOne) add("frame and posts, side " + name, width + (i ? 1 : 2) * W + over, this.posts[0].length + thick, 1, "welded together, so it's one frame: the room it takes in the powdercoater's booth");
            else add("frame, side " + name, width, height, 1, "one face only: the room the frame takes in the powdercoater's booth");
        });
        if(posts && isOn && !(isOne && this.spec.frame.isOn)) add("posts", 2 * (W + D), this.posts[0].length, this.postCount, "all four outside faces (" + f(2 * (W + D)) + "mm round) x " + f(this.posts[0].length) + "mm long");
        if(posts && isOn && plate.isOn && !(isOne && this.spec.frame.isOn)) add("baseplates", plate.width, plate.length, 2 * this.postCount, "both faces of the " + this.postCount + " plates welded to the posts");
        return items;
    }

    /** outside faces of the tube, and the posts' baseplates, for paint: m2 */
    get paintedArea() {
        const {frame, posts, baseplate} = this.spec, plates = baseplate.isOn ? 2 * baseplate.width * baseplate.length * this.postCount / 1e6 : 0, frameMm = this.sides.reduce((sum, side) => sum + BillboardModel.tubeLength(side), 0);
        return {frame: frame.isOn ? 2 * (frame.width + frame.depth) * frameMm / 1e6 : 0, posts: posts.isOn ? 2 * (posts.width + posts.depth) * this.posts[0].length * this.postCount / 1e6 + plates : 0};
    }

    // ----- sizes and checks -----

    /** the whole sign from outside to outside, above the ground */
    get overall() {
        const points = [
            ...(this.spec.posts.isOn ? this.posts.flatMap(({x0, x1, z0, z1}) => [[x0, z0], [x1, z1]]) : []),
            ...this.sides.flatMap(side => [...(this.spec.frame.isOn ? [[0, -side.depth], [side.frame.width, 0]] : []), ...[side.front, side.back].filter(Boolean).flatMap(({x, width, z0, z1}) => [[x, z0], [x + width, z1]])].map(([x, z]) => BillboardModel.toWhole(side, x, z)))
        ];
        const range = (i) => points.length ? [Math.min(...points.map(p => p[i])), Math.max(...points.map(p => p[i]))] : [0, 0], [x0, x1] = range(0), [z0, z1] = range(1);
        return {x0, x1, z0, z1, width: x1 - x0, depth: z1 - z0, height: this.top};
    }

    /** a place on a side, seen in the whole sign from above */
    static toWhole({x, z, turn}, sideX, sideZ) {return turn ? [x + sideZ, z - sideX] : [x + sideX, z + sideZ];}

    #check() {
        const {sign, frame, posts, footing, baseplate} = this.spec, warn = (text, isError = false) => this.warnings.push({text, isError});
        const isSize = ({width, height}) => width > 0 && height > 0;
        if(!sign.isOn && !frame.isOn && !posts.isOn) return warn("Include the sign, the frame or the posts", true);
        this.sides.forEach(side => {
            const of = this.hasCorner ? " on side " + side.name : "";
            if(!isSize(side.frame) || (side.front && !isSize(side.front))) return warn((sign.isOn ? "The sign needs a width and height" : "The frame needs a width and height") + of, true);
            if(frame.isOn && !side.tubes.length) return warn("The frame is too small for its tube" + of, true);
            if(frame.isOn && side.tubes.some(({length}) => !(length > 0))) return warn("There are too many partitions for the frame" + of, true);
            if(posts.isOn && side.bottom < 0) warn("The sign is taller than the posts, so it reaches " + roundNumber(-side.bottom, 1) + " mm into the ground" + of, true);
            [side.front, side.back].filter(Boolean).forEach(face => {
                const {sheets} = face, where = of + (face.isBack ? " (back)" : "");
                const loose = (joins) => joins.filter(({isOnBar}) => !isOnBar).map(({at}) => roundNumber(at, 0) + " mm").join(", ");
                const [up, across] = [loose(sheets.columns), loose(sheets.rows)];
                if(up) warn("No upright behind the sheet join" + where + ", " + up + " from the left." + this.#suggest("vertical", side.name, face.isBack));
                if(across) warn("No bar behind the sheet join" + where + ", " + across + " from the bottom." + this.#suggest("horizontal", side.name, face.isBack));
            });
        });
        if(posts.isOn && !(posts.height > 0)) warn("The posts need a height above the ground", true);
        if(footing.isOn && !(footing.depth > 0 && footing.diameter > 0)) warn("The footings need a depth and diameter", true);
        else if(footing.isOn) {
            const across = baseplate.isOn ? Math.hypot(baseplate.width, baseplate.length) : Math.hypot(posts.width, posts.depth);
            if(across > footing.diameter) warn("The " + (baseplate.isOn ? "baseplate" : "post") + " is " + roundNumber(across, 0) + " mm corner to corner, wider than the " + roundNumber(footing.diameter, 0) + " mm footing hole");
        }
        if(this.spec.sign.isOn && !frame.isOn && posts.isOn && this.isBetweenPosts) warn("There's no frame to hold the sign between the posts");
    }

    /** " Try 2 vertical partitions" when that would put a bar behind every such join */
    #suggest(which, sideName, isBack) {
        const {spec} = this;
        if(!spec.frame.isOn || spec.isTrial) return "";
        for(let count = spec.frame[which] + 1; count <= 12; count++) {
            const trial = new BillboardModel({...spec, isTrial: true, frame: {...spec.frame, [which]: count}}), side = trial.sides.find(({name}) => name === sideName), {sheets} = isBack ? side.back : side.front;
            if((which === "vertical" ? sheets.columns : sheets.rows).every(({isOnBar}) => isOnBar)) return " Try " + count + " " + which + " partition" + (count === 1 ? "" : "s") + ".";
        }
        return "";
    }

    get error() {return this.warnings.find(({isError}) => isError)?.text ?? null;}
}
