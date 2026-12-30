/**
 * The Window menu's windows, their glass and the graphics on it, in mm. Nothing in here draws: WindowDrawing (the picture), Windows.js (the menu, the quote)
 * and anything added later, such as a 3D scene, all read this one model.
 *
 * A window: {id, name, qty, width, height, across, down, mullion, isFree, panes, graphics, note, x, y, isPlaced}
 *   panes:  the glass, {x, y, w, h} from the window's top left corner, y down. A mullion is the gap between two.
 *   graphics: the lowest first, each one shape over the window, cut by the mullions: {type, panes, w, left, h, up}
 *           panes = the glass it's on, by number, or null for all of it. Those panes together are what it's measured in: left from their left, up from their bottom.
 *           w, h = null: as big as the panes, and stays so when the window changes. A size stays as it is. left, up = null: against the right, or the top.
 *           Graphics that overlap are layers, one on top of the other, and each is quoted whole.
 *   across, down: the panes as typed: "3" (equal) or "900, 1200, 900" (their sizes, which then set the width). isFree = panes that aren't a plain grid, from an SVG
 *   note:   something to check, from whoever drew the SVG
 *   x, y:   its place in the picture, kept once isPlaced
 */
class WindowLayout {
      static MULLION_MM = 50;
      static #MIN_PIECE_MM = 10;
      static #MIN_GLASS_MM = 50;
      /** panes of an SVG that are nearer than this belong to one window */
      static #SAME_WINDOW_MM = 260;

      /**
       * What can go on the glass. name = what's quoted; short = on the drawing; wording = the customer's text; parts = [lookup, key] of Corebridge's materials, front to back;
       * isLaminated = takes laminating time
       */
      static TYPES = [
            {name: "Whiteback", short: "Whiteback", colour: "#f0605d", isLaminated: true, wording: "Digitally printed Whiteback Vinyl Laminated in gloss", parts: () => [VinylLookup["Whiteback"], LaminateLookup["Gloss"]]},
            {name: "Greyback", short: "Greyback", colour: "#7d8794", isLaminated: true, wording: "Digitally printed Greyback Vinyl Laminated in gloss", parts: () => [VinylLookup["Blockout"], LaminateLookup["Gloss"]]},
            {name: "Oneway Vision (Laminated)", short: "Oneway lam.", colour: "#2fae66", isLaminated: true, wording: "Digitally printed Oneway Vinyl Laminated in gloss", parts: () => [VinylLookup["Oneway Shopfront"], LaminateLookup["3m Gloss (Standard)"]]},
            {name: "Oneway Vision (Un-Laminated)", short: "Oneway", colour: "#a5cf45", isLaminated: false, wording: "Digitally printed Oneway Vinyl, no laminate", parts: () => [VinylLookup["Oneway Shopfront"]]},
            {name: "Whiteback Reverse (Inside Apply)", short: "Inside apply", colour: "#f2a33c", isLaminated: true, wording: "Digitally printed Clear Vinyl Laminated in White (for Inside Apply)", parts: () => [VinylLookup["Clear"], VinylLookup["Whiteback"]]},
            {name: "Frosting (Blank)", short: "Frosting", colour: "#4fa8ea", isLaminated: false, wording: "Blank Light-silver Frosting", parts: () => [VinylLookup["Frosting"]]},
            {name: "Frosting (Printed)", short: "Printed frost", colour: "#a276e8", isLaminated: false, wording: "Digitally-printed Light-silver Frosting", parts: () => [VinylLookup["Frosting Printed"]]},
            //the vinyl and laminate a new Vinyl and Laminate card start with
            {name: "SAV", short: "SAV", colour: "#d9b51c", isLaminated: true, wording: "Digitally printed Self-Adhesive Vinyl Laminated in gloss", parts: () => [VinylLookup["Air Release"], LaminateLookup["Gloss"]]},
            //SAV with app tape (user request)
            {name: "Cut Vinyl", short: "Cut vinyl", colour: "#e667ad", isLaminated: true, wording: "Digitally printed Cut Vinyl Laminated in gloss, with application tape", parts: () => [VinylLookup["Air Release"], LaminateLookup["Gloss"], AppTapeLookup["Medium Tack"]]}
      ];

      /** "Whiteback", "on Frosting" */
      static labelOf({type, under}) {return [WindowLayout.typeOf(type).short, ...(under.length ? ["on " + [...new Set(under.map(below => WindowLayout.typeOf(below.type).short))].join(" on ")] : [])];}

      static typeOf(name) {return WindowLayout.TYPES.find(type => type.name === name);}

      /** @type {object[]} */
      windows = [];

      // ----- windows -----

      /** a graphic on all of a window's glass */
      static full(type) {return {type, panes: null, w: null, left: 0, h: null, up: 0};}

      add(values = {}) {
            const window = {
                  id: "W" + generateUniqueID(), name: "", qty: 1, width: 0, height: 0, across: "1", down: "1", mullion: WindowLayout.MULLION_MM, isFree: false,
                  panes: [], graphics: [], note: "", x: 0, y: 0, isPlaced: false, ...values
            };
            this.windows.push(window);
            return window;
      }

      remove(window) {this.windows = this.windows.filter(other => other !== window);}

      /** the ones with a size */
      get drawn() {return this.windows.filter(({panes}) => panes.length);}

      /**
       * Changes a window's size or panes. Graphics at full size follow it, and the others keep theirs
       * @param {{width?: number, height?: number, across?: string, down?: string, mullion?: number}} changes
       */
      resize(window, changes) {
            const {isFree: wasFree} = window, old = {width: window.width, height: window.height}, oldColumns = WindowLayout.#sizes(window.across, 0, 0).length;
            const boxes = wasFree ? window.graphics.map(graphic => this.boxOf(window, graphic)) : [];
            Object.assign(window, changes);
            const hasNewPanes = "across" in changes || "down" in changes || "mullion" in changes;
            if(window.isFree && !hasNewPanes) {
                  const sx = old.width ? window.width / old.width : 1, sy = old.height ? window.height / old.height : 1;
                  if(sx > 0 && sy > 0) window.panes.forEach(box => Object.assign(box, {x: box.x * sx, y: box.y * sy, w: box.w * sx, h: box.h * sy}));
                  return;
            }
            window.isFree = false;
            //a size typed over the panes' own shares it out equally again
            if("width" in changes && !WindowLayout.#isCount(window.across)) window.across = String(WindowLayout.#sizes(window.across, 0, 0).length);
            if("height" in changes && !WindowLayout.#isCount(window.down)) window.down = String(WindowLayout.#sizes(window.down, 0, 0).length);
            const columns = WindowLayout.#sizes(window.across, window.width, window.mullion), rows = WindowLayout.#sizes(window.down, window.height, window.mullion);
            const total = (sizes) => sizes.reduce((sum, size) => sum + size, 0) + (sizes.length - 1) * window.mullion;
            if(!WindowLayout.#isCount(window.across)) window.width = roundNumber(total(columns), 1);
            if(!WindowLayout.#isCount(window.down)) window.height = roundNumber(total(rows), 1);
            window.panes = [...columns, ...rows].every(size => size > 0) ? rows.flatMap((h, r) => columns.map((w, c) => ({
                  x: columns.slice(0, c).reduce((sum, size) => sum + size + window.mullion, 0), y: rows.slice(0, r).reduce((sum, size) => sum + size + window.mullion, 0), w, h
            }))) : [];
            if(!hasNewPanes) return;
            window.graphics = window.graphics.flatMap((graphic, i) => {
                  if(!graphic.panes) return [graphic];
                  //the same places in the new panes. An SVG's own panes have nothing to do with them, so there it's whatever glass is there now
                  const panes = wasFree ? window.panes.flatMap((pane, number) => boxes[i] && WindowLayout.overlap(boxes[i], pane) ? [number] : [])
                        : graphic.panes.filter(number => number % oldColumns < columns.length && Math.floor(number / oldColumns) < rows.length).map(number => Math.floor(number / oldColumns) * columns.length + number % oldColumns);
                  return panes.length ? [{...graphic, panes: this.#allOr(window, panes)}] : [];
            });
      }

      /** null when it's every pane */
      #allOr(window, panes) {return window.panes.length && panes.length >= window.panes.length ? null : [...panes].sort((a, b) => a - b);}

      static #isCount(text) {return /^\s*\d{1,2}\s*$/.test(text) || !String(text).trim();}

      /** "3" -> three equal ones; "900, 2 x 1200" -> [900, 1200, 1200] */
      static #sizes(text, total, mullion) {
            if(WindowLayout.#isCount(text)) {
                  const count = Math.max(1, parseInt(text) || 1);
                  return Array(count).fill((total - (count - 1) * mullion) / count);
            }
            const sizes = [...String(text).matchAll(/(?:(\d{1,2})\s*[x×*]\s*)?(\d+(?:\.\d+)?)/gi)].flatMap(([, count, size]) => Array(parseInt(count) || 1).fill(parseFloat(size))).filter(size => size > 0);
            return sizes.length ? sizes : [total];
      }

      /** A quantity of the same window as one, side by side with mullions between them */
      joinQuantity(window) {
            const {qty, width, height, across, mullion, panes, graphics} = window, own = WindowLayout.#sizes(across, width, mullion).map(size => roundNumber(size, 1)), columns = own.length, isFree = window.isFree;
            window.graphics = [];
            if(isFree) Object.assign(window, {width: qty * width + (qty - 1) * mullion, height, panes: Array.from({length: qty}, (_, i) => panes.map(pane => ({...pane, x: pane.x + i * (width + mullion)}))).flat()});
            else this.resize(window, {across: own.every(size => size === own[0]) ? columns * qty + " x " + own[0] : Array(qty).fill(own).flat().join(", ")});
            window.qty = 1;
            const inCopy = (number, i) => isFree ? number + i * panes.length : (Math.floor(number / columns) * qty + i) * columns + number % columns;
            window.graphics = graphics.flatMap(graphic => {
                  const copies = Array.from({length: qty}, (_, i) => (graphic.panes ?? panes.map((_, number) => number)).map(number => inCopy(number, i)));
                  //a band right across stays one graphic
                  return graphic.w === null ? [{...graphic, panes: this.#allOr(window, copies.flat())}] : copies.map(numbers => ({...graphic, panes: this.#allOr(window, numbers)}));
            });
      }

      // ----- graphics -----

      /** the panes a graphic is on */
      panesOf(window, {panes}) {return panes ?? window.panes.map((_, number) => number);}

      /** what a graphic is measured in: its panes together */
      glassOf(window, graphic) {
            const boxes = this.panesOf(window, graphic).map(number => window.panes[number]).filter(Boolean);
            if(!boxes.length) return null;
            const x = Math.min(...boxes.map(box => box.x)), y = Math.min(...boxes.map(box => box.y));
            return {x, y, w: Math.max(...boxes.map(box => box.x + box.w)) - x, h: Math.max(...boxes.map(box => box.y + box.h)) - y};
      }

      /** @returns {{x: number, y: number, w: number, h: number}|null} the whole shape, from the window's top left corner */
      boxOf(window, graphic) {
            const glass = this.glassOf(window, graphic);
            if(!glass) return null;
            const w = Math.min(graphic.w ?? glass.w, glass.w), h = Math.min(graphic.h ?? glass.h, glass.h);
            return {x: glass.x + Math.min(graphic.left ?? glass.w, glass.w - w), y: glass.y + glass.h - h - Math.min(graphic.up ?? glass.h, glass.h - h), w, h};
      }

      /** Gives a graphic a place on its glass. Where it reaches both sides, it goes on following them */
      setBox(window, graphic, box) {
            const glass = this.glassOf(window, graphic), part = WindowLayout.overlap(box, glass) ?? glass;
            const left = part.x - glass.x, up = glass.y + glass.h - part.y - part.h, right = glass.w - left - part.w, top = glass.h - up - part.h, isAt = (gap) => gap < 0.5;
            Object.assign(graphic, isAt(left) && isAt(right) ? {w: null, left: 0} : {w: part.w, left: isAt(right) ? null : Math.max(left, 0)}, isAt(up) && isAt(top) ? {h: null, up: 0} : {h: part.h, up: isAt(top) ? null : Math.max(up, 0)});
      }

      isFull(window, graphic) {return graphic.w === null && graphic.h === null;}

      /** @returns {{pane: number, x: number, y: number, w: number, h: number, type: string, graphic: object}[]} what's cut: a graphic's part on each of its panes. Without a graphic, all of the window's, the lowest first */
      pieces(window, graphic) {
            if(!graphic) return window.graphics.flatMap(each => this.pieces(window, each));
            const box = this.boxOf(window, graphic);
            return box ? this.panesOf(window, graphic).flatMap(number => {
                  const part = window.panes[number] && WindowLayout.overlap(box, window.panes[number]);
                  return part ? [{...part, pane: number, type: graphic.type, graphic}] : [];
            }) : [];
      }

      /** pieces, each with the ones it's stuck on (the nearest first), and the biggest part of it that can still be seen: where its label goes. null = it's under others */
      layered(window) {
            const pieces = this.pieces(window), isOver = (a, b) => a.pane === b.pane && WindowLayout.overlap(a, b);
            return pieces.map((piece, i) => {
                  const seen = pieces.slice(i + 1).filter(above => isOver(above, piece)).reduce((parts, above) => parts.flatMap(part => WindowLayout.#cutOut(part, above)), [piece]);
                  return {...piece, under: pieces.slice(0, i).filter(below => isOver(below, piece)).reverse(), spot: seen.reduce((best, part) => !best || part.w * part.h > best.w * best.h ? part : best, null)};
            });
      }

      /**
       * Where to turn a corner of a piece back to show what it's stuck on, so that there's always one that can be seen: its own top right corner if it can be,
       * else another of its corners, else a corner of the part that's on something (a band right across a strip has none of its own there).
       * @param {object[]} pieces layered()'s
       * @param {object} piece one of them
       * @returns {{x: number, y: number, right: 1|-1, down: 1|-1, below: object, w: number, h: number}|null} the corner's point, which way the piece lies from it (right = 1: to its
       *   right), the one that shows under it, and the room there is. null when it isn't on anything, or none of that can be seen
       */
      static peelOf(pieces, piece) {
            if(!piece.under.length) return null;
            const above = pieces.slice(pieces.indexOf(piece) + 1).filter(other => other.pane === piece.pane), SPOT = 2;
            const cornersOf = (box) => [[1, 0], [0, 0], [1, 1], [0, 1]].map(([across, along]) => ({x: box.x + across * box.w, y: box.y + along * box.h, right: across ? -1 : 1, down: along ? -1 : 1, w: box.w, h: box.h}));
            const seen = piece.under.flatMap(under => above.reduce((parts, over) => parts.flatMap(part => WindowLayout.#cutOut(part, over)), [WindowLayout.overlap(piece, under)])).sort((a, b) => b.w * b.h - a.w * a.h);
            for(const corner of [piece, ...seen].flatMap(cornersOf)) {
                  const spot = {x: corner.right > 0 ? corner.x : corner.x - SPOT, y: corner.down > 0 ? corner.y : corner.y - SPOT, w: SPOT, h: SPOT};
                  const below = piece.under.find(under => WindowLayout.overlap(under, spot));
                  if(below && !above.some(over => WindowLayout.overlap(over, spot))) return {...corner, below};
            }
            return null;
      }

      /** the graphics one is stuck on, the nearest first */
      under(window, graphic) {return [...new Set(this.layered(window).filter(piece => piece.graphic === graphic).flatMap(({under}) => under.map(below => below.graphic)))];}

      /**
       * Draws a type over part of the picture. It lands on glass only, on top of whatever is there. Drawn over the same type, it's that graphic's new size instead.
       * @param {{x: number, y: number, w: number, h: number}} box in the picture
       * @returns {{window: object, graphic: object}[]} the new graphics
       */
      paint(box, type) {
            if(!type) return [];
            return this.drawn.flatMap(window => {
                  const own = {...box, x: box.x - window.x, y: box.y - window.y}, least = WindowLayout.#MIN_PIECE_MM;
                  const panes = window.panes.flatMap((pane, number) => {
                        const part = WindowLayout.overlap(own, pane);
                        return part && Math.min(part.w, part.h) >= Math.min(least, pane.w, pane.h) ? [number] : [];
                  });
                  return panes.length ? [{window, graphic: this.#put(window, {...WindowLayout.full(type), panes: this.#allOr(window, panes)}, own)}] : [];
            });
      }

      /** Covers a pane. @returns {{window: object, graphic: object}} */
      paintPane(window, number, type) {
            const there = this.pieces(window).find(piece => piece.pane === number && piece.type === type && WindowLayout.isWhole(window, piece));
            return {window, graphic: there?.graphic ?? this.#put(window, {...WindowLayout.full(type), panes: this.#allOr(window, [number])}, window.panes[number])};
      }

      #put(window, graphic, box) {
            this.setBox(window, graphic, box);
            const mine = this.pieces(window, graphic);
            let place = window.graphics.length;
            window.graphics.filter(({type}) => type === graphic.type).forEach(other => {
                  const shared = this.pieces(window, other).filter(piece => mine.some(own => own.pane === piece.pane && WindowLayout.overlap(own, piece))).map(({pane}) => pane);
                  if(!shared.length) return;
                  place = Math.min(place, window.graphics.indexOf(other));
                  this.takeOff(window, other, shared);
            });
            window.graphics.splice(place, 0, graphic);
            return graphic;
      }

      /** Takes a graphic off some of its panes, or away if there are no others */
      takeOff(window, graphic, panes) {
            const box = this.boxOf(window, graphic), left = this.panesOf(window, graphic).filter(number => !panes.includes(number));
            graphic.panes = left;
            const glass = this.glassOf(window, graphic);
            if(!glass || !WindowLayout.overlap(box, glass)) this.removeGraphic(window, graphic);
            else this.setBox(window, graphic, box);
      }

      removeGraphic(window, graphic) {window.graphics = window.graphics.filter(other => other !== graphic);}

      /** Makes a graphic's part on one pane a graphic of its own, so it can be changed by itself. @returns {object} it */
      separate(window, graphic, pane) {
            if(this.panesOf(window, graphic).length === 1) return graphic;
            const piece = this.pieces(window, graphic).find(({pane: number}) => number === pane), own = {...graphic, panes: [pane]};
            const place = window.graphics.indexOf(graphic) + 1;
            this.setBox(window, own, piece);
            this.takeOff(window, graphic, [pane]);
            window.graphics.splice(place, 0, own);
            return own;
      }

      /** Puts a graphic under the nearest one it's stuck on */
      moveUnder(window, graphic) {
            const [below] = this.under(window, graphic);
            if(!below) return;
            this.removeGraphic(window, graphic);
            window.graphics.splice(window.graphics.indexOf(below), 0, graphic);
      }

      /** Cuts a graphic's shape out of the ones it's stuck on, so they're beside each other and not layers */
      cutOutUnder(window, graphic) {
            const box = this.boxOf(window, graphic), mine = this.panesOf(window, graphic);
            this.under(window, graphic).forEach(below => {
                  const shared = this.panesOf(window, below).filter(number => mine.includes(number)), lower = {...below, panes: this.#allOr(window, shared)}, place = window.graphics.indexOf(below);
                  this.setBox(window, lower, this.boxOf(window, below));
                  const left = WindowLayout.#cutOut(this.boxOf(window, lower), box).flatMap(part => {
                        const panes = shared.filter(number => WindowLayout.overlap(part, window.panes[number]));
                        if(!panes.length) return [];
                        const made = {...lower, panes: this.#allOr(window, panes)};
                        this.setBox(window, made, part);
                        return [made];
                  });
                  window.graphics.splice(place + 1, 0, ...left);
                  this.takeOff(window, below, shared);
            });
      }

      /** What's left of a box around another: above and below it, then beside it */
      static #cutOut(box, hole) {
            const part = WindowLayout.overlap(box, hole);
            if(!part) return [box];
            const right = box.x + box.w, bottom = box.y + box.h, partRight = part.x + part.w, partBottom = part.y + part.h;
            return [
                  {x: box.x, y: box.y, w: box.w, h: part.y - box.y}, {x: box.x, y: partBottom, w: box.w, h: bottom - partBottom},
                  {x: box.x, y: part.y, w: part.x - box.x, h: part.h}, {x: partRight, y: part.y, w: right - partRight, h: part.h}
            ].filter(({w, h}) => Math.min(w, h) >= 1).map(left => ({...box, ...left}));
      }

      static overlap(a, b) {
            const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
            return w > 0.5 && h > 0.5 ? {x, y, w, h} : null;
      }

      static isWhole(window, {pane, w, h}) {
            const glass = window.panes[pane];
            return glass.w - w < 1 && glass.h - h < 1;
      }

      /**
       * Sizes or places a graphic on its glass. It grows from the edge it's against: the bottom left unless it's only against the other one
       * @param {{w?: number, h?: number, left?: number, up?: number}} changes left and up = from the glass's left and bottom edges
       */
      sizeGraphic(window, graphic, {w, h, left, up}) {
            const glass = this.glassOf(window, graphic), box = this.boxOf(window, graphic), within = (value, max) => Math.min(Math.max(value, WindowLayout.#MIN_PIECE_MM), max);
            if(w !== undefined) {
                  const size = within(w, glass.w);
                  box.x = graphic.left === null ? box.x + box.w - size : Math.min(box.x, glass.x + glass.w - size);
                  box.w = size;
            }
            if(h !== undefined) {
                  const size = within(h, glass.h);
                  box.y = graphic.up === null ? box.y : Math.max(glass.y, box.y + box.h - size);
                  box.h = size;
            }
            if(left !== undefined) box.x = glass.x + Math.min(Math.max(left, 0), glass.w - box.w);
            if(up !== undefined) box.y = glass.y + glass.h - box.h - Math.min(Math.max(up, 0), glass.h - box.h);
            this.setBox(window, graphic, box);
      }

      // ----- the quote -----

      /** @returns {{type: object, pieces: {w: number, h: number, qty: number}[], count: number, sqm: number}[]} each type used, with its sizes. The same sizes are counted together */
      get quote() {
            const seen = this.drawn.filter(({qty}) => qty > 0).flatMap(window => this.pieces(window).map(piece => ({...piece, qty: window.qty})));
            return WindowLayout.TYPES.map(type => {
                  const sizes = new Map();
                  seen.filter(piece => piece.type === type.name).forEach(({w: exactW, h: exactH, qty}) => {
                        const w = Math.round(exactW), h = Math.round(exactH), key = w + "x" + h;
                        sizes.set(key, {w, h, qty: (sizes.get(key)?.qty ?? 0) + qty});
                  });
                  const pieces = [...sizes.values()];
                  return {type, pieces, count: pieces.reduce((sum, {qty}) => sum + qty, 0), sqm: pieces.reduce((sum, {w, h, qty}) => sum + w * h * qty / 1000000, 0)};
            }).filter(({count}) => count);
      }

      get productionMins() {return this.#sumMins((type, {w, h, qty}) => getProductionTime(qty, w, h, true, type.isLaminated, true, false, false));}
      get installMins() {return this.#sumMins((type, {w, h, qty}) => getInstallTime(qty, w, h));}
      /** whole minutes, rounded up */
      #sumMins(getMins) {return Math.ceil(roundNumber(this.quote.reduce((sum, {type, pieces}) => sum + pieces.reduce((mins, piece) => mins + getMins(type, piece), 0), 0), 2));}

      // ----- the picture -----

      /** how wide a window's frame is drawn */
      static frameOf({mullion}) {return Math.max(30, Math.min(70, mullion));}

      /** @returns {{from: number, to: number, row: number, isUp: boolean}[]} the sizes along the top and up the side: each pane's, then the whole window's a row further out */
      static measuresOf({isFree, panes, width, height}) {
            return [["x", "w", width, false], ["y", "h", height, true]].flatMap(([at, long, whole, isUp]) => {
                  const each = isFree ? [] : [...new Map(panes.map(pane => [pane[at], {from: pane[at], to: pane[at] + pane[long], row: 1, isUp}])).values()], isSplit = each.length > 1;
                  return [...(isSplit ? each : []), {from: 0, to: whole, row: isSplit ? 2 : 1, isUp}];
            });
      }

      /** Places the windows nobody has placed: in rows, standing on the same line, after the ones that are */
      arrange() {
            const drawn = this.drawn, loose = drawn.filter(({isPlaced}) => !isPlaced), placed = drawn.filter(({isPlaced}) => isPlaced);
            if(!loose.length) return;
            const gap = Math.max(350, Math.max(...drawn.map(({width}) => width)) * 0.16), whole = Math.max(...loose.map(({width}) => width), Math.sqrt(loose.reduce((sum, {width, height}) => sum + (width + gap) * (height + gap), 0) * 1.7));
            const start = placed.length ? Math.max(...placed.map(({x, width}) => x + width)) + gap * 1.5 : 0;
            let rows = [[]], used = 0, top = placed.length ? Math.min(...placed.map(({y}) => y)) : 0;
            loose.forEach(window => {
                  if(used && used + window.width > whole + 1) {
                        rows.push([]);
                        used = 0;
                  }
                  rows.at(-1).push(window);
                  used += window.width + gap;
            });
            rows.forEach(row => {
                  const tallest = Math.max(...row.map(({height}) => height));
                  let x = start;
                  row.forEach(window => {
                        Object.assign(window, {x, y: top + tallest - window.height});
                        x += window.width + gap;
                  });
                  top += tallest + gap * 1.25;
            });
      }

      /** @returns {{x: number, y: number, w: number, h: number}|null} */
      get bounds() {
            const drawn = this.drawn;
            if(!drawn.length) return null;
            const x = Math.min(...drawn.map(window => window.x)), y = Math.min(...drawn.map(window => window.y));
            return {x, y, w: Math.max(...drawn.map(window => window.x + window.width)) - x, h: Math.max(...drawn.map(window => window.y + window.height)) - y};
      }

      /** For an SVG whose units weren't mm */
      scale(factor) {
            this.windows.forEach(window => {
                  ["x", "y", "width", "height", "mullion"].forEach(key => {window[key] *= factor;});
                  window.panes.forEach(box => ["x", "y", "w", "h"].forEach(key => {box[key] *= factor;}));
                  window.graphics.forEach(graphic => ["w", "left", "h", "up"].forEach(key => {if(graphic[key] !== null) graphic[key] *= factor;}));
                  if(!WindowLayout.#isCount(window.across)) window.across = WindowLayout.#listSizes(window.panes, "x", "w");
                  if(!WindowLayout.#isCount(window.down)) window.down = WindowLayout.#listSizes(window.panes, "y", "h");
            });
      }

      // ----- saving, and SVGs in and out -----

      toJson() {return JSON.stringify(this.windows);}
      load(json) {this.windows = JSON.parse(json).map(window => window.graphics ? window : this.#fromCover(window));}

      /** v10.851 had one graphic on all the glass, and pieces that took its place */
      #fromCover({cover, pieces, lastPanes, ...window}) {
            window.graphics = cover ? [WindowLayout.full(cover)] : [];
            if(!pieces?.length) return window;
            window.graphics = window.panes.flatMap((pane, number) => {
                  const layers = [{...pane, type: cover}, ...pieces.filter(piece => piece.pane === number)];
                  return layers.flatMap((layer, i) => layers.slice(i + 1).reduce((parts, above) => parts.flatMap(part => WindowLayout.#cutOut(part, above)), [layer])).filter(({type}) => type).map(part => {
                        const graphic = {...WindowLayout.full(part.type), panes: this.#allOr(window, [number])};
                        this.setBox(window, graphic, part);
                        return graphic;
                  });
            });
            return window;
      }

      /** The windows as an SVG that fromSvg reads back: what an AI is asked to write */
      toSvg() {
            const box = this.bounds ?? {x: 0, y: 0, w: 1000, h: 1000}, f = (value) => roundNumber(value, 1), text = (value) => String(value).replace(/[&<>"]/g, letter => "&#" + letter.charCodeAt(0) + ";");
            const rect = ({x, y, w, h}, extra) => `    <rect ${extra} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/>\n`;
            return `<svg xmlns="http://www.w3.org/2000/svg" data-window-layout="1" viewBox="${[box.x, box.y, box.w, box.h].map(f).join(" ")}">\n` + this.drawn.map((window, i) => {
                  const at = (part) => ({...part, x: part.x + window.x, y: part.y + window.y});
                  const [lowest] = window.graphics, isMain = !!lowest && !lowest.panes && this.isFull(window, lowest);
                  //one shape for each graphic, or for each pane when it leaves some out
                  const shapes = window.graphics.slice(isMain ? 1 : 0).flatMap(graphic => {
                        const box = this.boxOf(window, graphic), parts = this.pieces(window, graphic);
                        return (window.panes.filter(pane => WindowLayout.overlap(box, pane)).length === parts.length ? [box] : parts).map(part => ({...part, type: graphic.type}));
                  });
                  return `  <g data-window="${text(window.name || "Window " + (i + 1))}" data-qty="${window.qty}" data-graphic="${text(isMain ? lowest.type : "None")}"${window.note ? ` data-check="${text(window.note)}"` : ""}>\n`
                        + window.panes.map(pane => rect(at(pane), 'data-pane="1"')).join("") + shapes.map(shape => rect(at(shape), `data-graphic="${text(shape.type)}"`)).join("") + "  </g>\n";
            }).join("") + "</svg>";
      }

      /**
       * Reads windows from an SVG: one in the format above, or anybody's, where each closed shape is a piece of glass and any shape round others is a frame.
       * @param {string} source the SVG. An AI's whole reply will do
       * @param {string} defaultType for glass the SVG puts nothing on
       * @returns {{layout: WindowLayout, notes: string[]}} throws an Error that can be shown if there are no windows in it
       */
      static fromSvg(source, defaultType, {width = 0} = {}) {
            const [text] = String(source).match(/<svg[\s\S]*<\/svg>/i) ?? [];
            if(!text) throw new Error("That isn't an SVG. It should start with <svg and end with </svg>.");
            const root = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
            if(root.nodeName === "parsererror" || root.querySelector("parsererror")) throw new Error("That SVG has a mistake in it, so it can't be read.");
            const layout = new WindowLayout(), notes = [], isOurs = !!root.querySelector("[data-pane]");
            const groups = isOurs ? WindowLayout.#readOurs(root) : WindowLayout.#readAny(text, notes, width);
            const paints = [];
            groups.forEach(({name = "", qty = 1, check = "", graphic, panes}) => WindowLayout.#cluster(panes, !!name).forEach((glass, i, all) => {
                  const x = Math.min(...glass.map(pane => pane.x)), y = Math.min(...glass.map(pane => pane.y));
                  const window = layout.add({
                        name: name + (all.length > 1 ? " " + (i + 1) : ""), qty, note: check, x, y, isPlaced: true, isFree: true,
                        width: Math.round(Math.max(...glass.map(pane => pane.x + pane.w)) - x), height: Math.round(Math.max(...glass.map(pane => pane.y + pane.h)) - y),
                        panes: glass.map(pane => ({x: Math.round(pane.x - x), y: Math.round(pane.y - y), w: Math.round(pane.w), h: Math.round(pane.h)})).sort((a, b) => a.y - b.y || a.x - b.x)
                  });
                  layout.#findGrid(window);
                  const type = graphic === undefined ? "" : WindowLayout.#readType(graphic, notes);
                  if(type) window.graphics = [WindowLayout.full(type)];
                  glass.filter(pane => pane.graphic !== undefined).forEach(pane => paints.push(pane));
            }));
            if(!layout.windows.length) throw new Error("There's no glass in that SVG. Each piece of glass needs its own closed shape.");
            if(isOurs) root.querySelectorAll("[data-graphic]:not(g):not([data-pane])").forEach(element => paints.push({...WindowLayout.#boxOf(element), graphic: element.getAttribute("data-graphic")}));
            paints.forEach(box => {
                  if(box.w > 0 && box.h > 0) layout.paint(box, WindowLayout.#readType(box.graphic, notes));
            });
            if(!paints.length && groups.every(({graphic}) => graphic === undefined)) layout.windows.forEach(window => {window.graphics = [WindowLayout.full(defaultType)];});
            //every pane covered in the same thing is one graphic
            layout.windows.forEach(window => {
                  const [first] = window.graphics;
                  if(window.graphics.length > 1 && window.graphics.length === window.panes.length && window.graphics.every(graphic => graphic.type === first.type && graphic.panes?.length === 1 && layout.isFull(window, graphic))) window.graphics = [WindowLayout.full(first.type)];
            });
            if(isOurs && width) layout.scale(width / layout.bounds.w);
            return {layout, notes: [...new Set(notes)]};
      }

      static #readType(text, notes) {
            const plain = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, ""), wanted = plain(text);
            if(!wanted || wanted === "none") return "";
            const found = WindowLayout.TYPES.find(({name, short}) => [name, short].some(value => plain(value) === wanted));
            if(!found) notes.push('"' + text + "\" isn't one of our graphic types, so that glass was left clear.");
            return found?.name ?? "";
      }

      static #readOurs(root) {
            const asPane = (element) => ({...WindowLayout.#boxOf(element), graphic: element.getAttribute("data-graphic") ?? undefined}), taken = new Set();
            const groups = [...root.querySelectorAll("[data-window]")].map(group => {
                  const panes = [...group.querySelectorAll("[data-pane]")].filter(pane => pane.closest("[data-window]") === group);
                  panes.forEach(pane => taken.add(pane));
                  return {
                        name: group.getAttribute("data-window"), qty: Math.max(1, parseInt(group.getAttribute("data-qty")) || 1), check: group.getAttribute("data-check") ?? "",
                        graphic: group.getAttribute("data-graphic") ?? undefined, panes: panes.map(asPane)
                  };
            });
            const loose = [...root.querySelectorAll("[data-pane]")].filter(pane => !taken.has(pane));
            if(loose.length) groups.push({panes: loose.map(asPane)});
            return groups.map(group => ({...group, panes: group.panes.filter(({w, h}) => w > 0 && h > 0)})).filter(({panes}) => panes.length);
      }

      /** Glass from any SVG: Illustrator, Inkscape, a supplier's drawing. width = the real one over all the glass, when the SVG isn't to size */
      static #readAny(text, notes, width) {
            const {svgText, scaleIsAmbiguous} = svg_normalizeImportedSvg(text), root = new DOMParser().parseFromString(svgText, "image/svg+xml").documentElement, mm = svg_pixelToMM(1);
            const shapes = [...root.querySelectorAll("path")].flatMap(path => svg_splitPathIntoSubpaths(path.getAttribute("d")).map(d => WindowLayout.#boxOf(path, d))).map(({x, y, w, h}) => ({x: x * mm, y: y * mm, w: w * mm, h: h * mm}));
            const isInside = (a, b) => a !== b && a.w * a.h < b.w * b.h && a.x > b.x - 2 && a.y > b.y - 2 && a.x + a.w < b.x + b.w + 2 && a.y + a.h < b.y + b.h + 2;
            const least = WindowLayout.#MIN_GLASS_MM, isBig = (min) => ({w, h}) => Math.min(w, h) >= min, getGlass = (boxes) => boxes.filter(box => !boxes.some(other => isInside(other, box)));
            const getWide = (boxes) => Math.max(...boxes.map(({x, w}) => x + w)) - Math.min(...boxes.map(({x}) => x));
            const widest = shapes.length ? Math.max(getWide(shapes), 1) : 1, isTiny = widest < 600;
            //what's too small to be glass goes by the picture's own size until the real one is known
            const guess = getGlass(shapes.filter(isBig(width || isTiny ? widest * 0.015 : least)));
            if(!guess.length) return [];
            const factor = width ? width / getWide(guess) : 1, boxes = [];
            shapes.map(({x, y, w, h}) => ({x: x * factor, y: y * factor, w: w * factor, h: h * factor})).filter(isBig(isTiny && !width ? widest * 0.015 : least)).forEach(box => {
                  if(!boxes.some(other => ["x", "y", "w", "h"].every(key => Math.abs(other[key] - box[key]) < 2))) boxes.push(box);
            });
            if(!width && isTiny) notes.push("This SVG isn't to size. Type the overall width of the glass.");
            else if(!width && scaleIsAmbiguous) notes.push("This SVG doesn't say its real size, so check the overall width.");
            else {
                  const small = shapes.length - shapes.filter(isBig(least / factor)).length;
                  if(small) notes.push(small + (small === 1 ? " shape" : " shapes") + " under " + least + " mm left out.");
            }
            return [{panes: getGlass(boxes)}];
      }

      /** A shape's box, with every transform on it. Only its outline is ever put on the page, never the SVG itself: that could have a script in it */
      static #boxOf(element, d = null) {
            const make = (name) => document.createElementNS(SVG_NAMESPACE_URI, name), svg = make("svg"), group = make("g"), copy = make(d ? "path" : element.localName);
            svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden;overflow:visible";
            ["x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "points", "d"].forEach(name => {if(element.hasAttribute(name)) copy.setAttribute(name, element.getAttribute(name));});
            if(d) copy.setAttribute("d", d);
            let holder = group;
            const transforms = [];
            for(let at = element; at && at.nodeType === 1 && at.localName !== "svg"; at = at.parentNode) if(at.hasAttribute("transform")) transforms.unshift(at.getAttribute("transform"));
            transforms.forEach(transform => {
                  holder = holder.appendChild(make("g"));
                  holder.setAttribute("transform", transform);
            });
            holder.append(copy);
            svg.append(group);
            document.body.append(svg);
            const {x, y, width, height} = group.getBBox();
            svg.remove();
            return {x, y, w: width, h: height};
      }

      /** glass that's close together is one window. A named group stays as it is */
      static #cluster(panes, isNamed) {
            if(isNamed) return [panes];
            const near = WindowLayout.#SAME_WINDOW_MM, groups = [];
            panes.forEach(pane => {
                  const touching = groups.filter(group => group.some(other => pane.x < other.x + other.w + near && other.x < pane.x + pane.w + near && pane.y < other.y + other.h + near && other.y < pane.y + pane.h + near));
                  touching.forEach(group => groups.splice(groups.indexOf(group), 1));
                  groups.push([pane, ...touching.flat()]);
            });
            return groups.sort((a, b) => Math.min(...a.map(({x}) => x)) - Math.min(...b.map(({x}) => x)));
      }

      static #starts(panes, at) {return [...new Set(panes.map(pane => pane[at]))].sort((a, b) => a - b);}
      static #listSizes(panes, at, size) {return WindowLayout.#starts(panes, at).map(start => roundNumber(panes.find(pane => pane[at] === start)[size], 1)).join(", ");}

      /** A read window whose panes are a plain grid with even mullions gets its panes and mullion as they'd be typed, so they can be changed that way */
      #findGrid(window) {
            const {panes} = window, near = (a, b) => Math.abs(a - b) <= 2;
            const read = (at, size) => {
                  const starts = WindowLayout.#starts(panes, at).filter((start, i, all) => !i || !near(start, all[i - 1])), sizes = starts.map(start => panes.find(pane => near(pane[at], start))[size]);
                  return {starts, sizes, gaps: starts.slice(1).map((start, i) => start - starts[i] - sizes[i])};
            };
            const columns = read("x", "w"), rows = read("y", "h"), gaps = [...columns.gaps, ...rows.gaps], mullion = gaps[0] ?? WindowLayout.MULLION_MM;
            const isGrid = panes.length === columns.starts.length * rows.starts.length && gaps.every(gap => near(gap, mullion) && gap > 0)
                  && panes.every(pane => columns.starts.some((x, i) => near(x, pane.x) && near(columns.sizes[i], pane.w)) && rows.starts.some((y, i) => near(y, pane.y) && near(rows.sizes[i], pane.h)));
            if(!isGrid) return;
            window.isFree = false;
            window.mullion = mullion;
            const typed = ({sizes}) => sizes.every(size => near(size, sizes[0])) ? String(sizes.length) : sizes.join(", ");
            Object.assign(window, {across: typed(columns), down: typed(rows)});
      }

      /** What to give an AI with the photo or sketch of the measures */
      static get aiInstructions() {
            return `Draw the windows in the attached photo or sketch as an SVG for our window graphics quoting tool. Reply with the SVG and nothing else.

Rules
1. Work in millimetres: 1 unit is 1 mm, with y going down, seen straight on. Convert any metres or centimetres. Use the written measurements exactly; never measure the picture when a size is written on it.
2. Make one <g data-window="NAME" data-qty="1"> for each window, or for each bank of windows with only mullions between them. Name it so it can be found on site, such as "Front door". Only use data-qty above 1 for identical windows whose places don't matter.
3. In it, put one <rect data-pane="1"> for each piece of glass: the glass you can see, not the frame. The gap between two panes is the mullion, at its true width. If no mullion is given, use ${WindowLayout.MULLION_MM} and say so in data-check.
4. If the graphics are given, put data-graphic="TYPE" on the <g> for what's on all of a window's glass, and a <rect data-graphic="TYPE"> over the glass for anything that's only on part of it, such as a band. Graphics that overlap are layers, one stuck on top of the other, and both are charged: only overlap them when that's what's wanted. If the graphics aren't given, leave them out. TYPE is one of: ${WindowLayout.TYPES.map(({name}) => name).join("; ")}; None.
5. If a size is missing, hard to read, or doesn't add up, draw your best estimate and put data-check="what to check" on that window's <g>. Never leave a guess unmarked.
6. Only <svg>, <g> and <rect>. No transforms, text, styles or other shapes.

Example: a bank of three panes with a frosted band 400 high, and two identical toilet windows.
<svg xmlns="http://www.w3.org/2000/svg" data-window-layout="1" viewBox="0 0 5000 2100">
  <g data-window="Shopfront" data-qty="1">
    <rect data-pane="1" x="0" y="0" width="900" height="2100"/>
    <rect data-pane="1" x="950" y="0" width="1200" height="2100"/>
    <rect data-pane="1" x="2200" y="0" width="900" height="2100"/>
    <rect data-graphic="Frosting (Blank)" x="0" y="900" width="3100" height="400"/>
  </g>
  <g data-window="Toilets" data-qty="2" data-graphic="Frosting (Blank)" data-check="Height is hard to read: 600 or 660?">
    <rect data-pane="1" x="4000" y="0" width="600" height="600"/>
  </g>
</svg>`;
      }

      // ----- the drawing kept with the quote -----

      /** For the part's SVG button: the glass and labels are marked as notes, so the viewer only counts and measures the graphics */
      toPartSvg() {
            const mm = svg_mmToPixel(1), box = this.bounds, f = (value) => roundNumber(value * mm, 1), text = (value) => String(value).replace(/[&<>"]/g, letter => "&#" + letter.charCodeAt(0) + ";");
            //mm in a screen pixel when the drawing is opened, for what's a certain distance from something. Text and lines are sized by the viewer
            const px = Math.max(box.w / 600, box.h / 440), font = "font-family=\"Manrope, Inter, 'Segoe UI', Arial, sans-serif\"";
            const rect = ({x, y, w, h}, look) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" ${look}/>`;
            const line = (...points) => `<path d="M${points.map(([x, y]) => f(x) + " " + f(y)).join("L")}" fill="none" stroke="#6b727c" data-tsvg-stroke="1"/>`;
            //one that's too long for its place is left out until the drawing is zoomed in
            const label = ({x, y, w, h}, lines, {look = 'fill="#14171b"', clear = 0} = {}) => `<text x="${f(x + w / 2)}" y="${f(y + h / 2)}" data-tsvg-room="${f(w - 2 * clear)} ${f(h)}" text-anchor="middle" dominant-baseline="central" ${font} font-weight="600" ${look}>${lines.map(words => `<tspan x="${f(x + w / 2)}">${text(words)}</tspan>`).join("")}</text>`;
            const measure = ({x, y}, {from, to, row, isUp}, edge) => {
                  const out = edge + (row * 19 - 6) * px, tick = 4.5 * px, long = to - from, halo = 'fill="#30353c" stroke="#f3f3f4" paint-order="stroke" data-tsvg-stroke="6"', room = {w: long, h: 1e5};
                  const at = (along, off = 0) => isUp ? [x - out + off, y + along] : [x + along, y - out + off], [cx, cy] = at((from + to) / 2);
                  return line(at(from), at(to)) + [from, to].map(end => line(at(end, -tick), at(end, tick))).join("")
                        + label({x: cx - room.w / 2, y: cy - room.h / 2, ...room}, [Math.round(long)], {look: halo + (isUp ? ` transform="rotate(-90 ${f(cx)} ${f(cy)})"` : "")});
            };
            const drawn = this.drawn.map(window => {
                  const at = (part) => ({...part, x: part.x + window.x, y: part.y + window.y}), {qty, width, height, panes} = window, edge = WindowLayout.frameOf(window), pieces = this.layered(window), measures = WindowLayout.measuresOf(window);
                  const frame = (off) => ({x: window.x - edge + off, y: window.y - edge + off, w: width + 2 * edge, h: height + 2 * edge});
                  const peels = pieces.map(piece => {
                        const corner = WindowLayout.peelOf(pieces, piece);
                        if(!corner) return "";
                        //0, 0 to 1, 1 is the turned back square, with the piece's corner at 1, 0
                        const {below, right, down} = corner, size = Math.min(20 * px, corner.h * 0.6, corner.w * 0.6), {x, y} = at(corner);
                        const points = (...list) => "M" + list.map(([dx, dy]) => f(x + (1 - dx) * right * size) + " " + f(y + dy * down * size)).join("L") + "Z";
                        return `<path d="${points([0, 0], [1, 0], [1, 1])}" fill="${WindowLayout.typeOf(below.type).colour}" stroke="#20242a" data-tsvg-stroke="1"/><path d="${points([0, 0], [0, 1], [1, 1])}" fill="#fff" stroke="#20242a" data-tsvg-stroke="1"/>`;
                  }).join("");
                  const labels = pieces.filter(({spot}) => spot).map(piece => label(at(piece.spot), [...WindowLayout.labelOf(piece), ...(window.isFree || !WindowLayout.isWhole(window, piece) ? [Math.round(piece.w) + " × " + Math.round(piece.h)] : [])], {clear: piece.under.length && piece.spot.h < 85 * px ? 18 * px : 0})).join("");
                  const rows = Math.max(...measures.filter(({isUp}) => !isUp).map(({row}) => row));
                  return {
                        under: (qty > 1 ? [2, 1].map(n => rect(frame(n * 4 * px), 'fill="#c3c8ce" stroke="#8f969f"')).join("") : "") + rect(frame(0), 'fill="#7d848e" stroke="#4c525b"') + panes.map(pane => rect(at(pane), 'fill="#f1f6f9" stroke="#565d67"')).join(""),
                        //the viewer draws the first shape on top
                        shapes: pieces.map(piece => rect(at(piece), `data-tsvg-translucent="1" opacity="${piece.under.length ? 0.93 : 0.82}" fill="${WindowLayout.typeOf(piece.type).colour}" stroke="none"`)).reverse().join(""),
                        above: peels + labels + measures.map(each => measure(window, each, edge)).join("")
                              + `<text x="${f(window.x - edge)}" y="${f(window.y - edge - (rows * 19 + 11) * px)}" dominant-baseline="central" ${font} font-weight="700" fill="#14171b">${text(window.name || "Window " + (this.windows.indexOf(window) + 1))}${qty > 1 ? `<tspan dx=".45em" fill="#1d5fd0">×${qty}</tspan>` : ""}</text>`
                  };
            });
            const all = (key) => drawn.map(window => window[key]).join("");
            return `<svg xmlns="http://www.w3.org/2000/svg" data-tsvg-ownsizes="1" viewBox="${[box.x, box.y, box.w, box.h].map(f).join(" ")}"><g id="mainGcreatedByT"><g data-tsvg-info="1" pointer-events="none">${all("under")}</g>${all("shapes")}<g data-tsvg-info="above" pointer-events="none">${all("above")}</g></g></svg>`;
      }
}
