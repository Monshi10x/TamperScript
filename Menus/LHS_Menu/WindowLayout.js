/**
 * The Window menu's windows, their glass and the graphics on it, in mm. Nothing in here draws: WindowDrawing (the picture), Windows.js (the menu, the quote)
 * and anything added later, such as a 3D scene, all read this one model.
 *
 * A window: {id, name, qty, width, height, across, down, mullion, isFree, panes, pieces, cover, note, x, y, isPlaced}
 *   panes:  the glass, {x, y, w, h} from the window's top left corner, y down. A mullion is the gap between two.
 *   cover:  the main graphic: a type's name, on all of the glass, or "" for none
 *   pieces: what's drawn over that, the last on top: {pane, x, y, w, h, type}, from the same corner. pane = its glass, by number, so none crosses a mullion. type "" = left clear.
 *           They're kept whole, however they overlap, so moving one shows what was under it. visible() works out what can be seen, which is what's quoted.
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
            {name: "Frosting (Printed)", short: "Printed frost", colour: "#a276e8", isLaminated: false, wording: "Digitally-printed Light-silver Frosting", parts: () => [VinylLookup["Frosting Printed"]]}
      ];

      static typeOf(name) {return WindowLayout.TYPES.find(type => type.name === name);}

      /** @type {object[]} */
      windows = [];

      // ----- windows -----

      add(values = {}) {
            const window = {
                  id: "W" + generateUniqueID(), name: "", qty: 1, width: 0, height: 0, across: "1", down: "1", mullion: WindowLayout.MULLION_MM, isFree: false,
                  panes: [], pieces: [], cover: WindowLayout.TYPES[0].name, note: "", x: 0, y: 0, isPlaced: false, ...values
            };
            this.windows.push(window);
            return window;
      }

      remove(window) {this.windows = this.windows.filter(other => other !== window);}

      /** the ones with a size */
      get drawn() {return this.windows.filter(({panes}) => panes.length);}

      /**
       * Changes a window's size or panes, and keeps its graphics: a piece stays against whichever edges of its glass it was against
       * @param {{width?: number, height?: number, across?: string, down?: string, mullion?: number}} changes
       */
      resize(window, changes) {
            const {panes: before, pieces, isFree: wasFree} = window, old = {width: window.width, height: window.height};
            Object.assign(window, changes);
            const hasNewPanes = "across" in changes || "down" in changes || "mullion" in changes;
            if(window.isFree && !hasNewPanes) {
                  const sx = old.width ? window.width / old.width : 1, sy = old.height ? window.height / old.height : 1;
                  if(!(sx > 0) || !(sy > 0)) return;
                  [...window.panes, ...pieces].forEach(box => Object.assign(box, {x: box.x * sx, y: box.y * sy, w: box.w * sx, h: box.h * sy}));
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
            const panes = [...columns, ...rows].every(size => size > 0) ? rows.flatMap((h, r) => columns.map((w, c) => ({
                  x: columns.slice(0, c).reduce((sum, size) => sum + size + window.mullion, 0), y: rows.slice(0, r).reduce((sum, size) => sum + size + window.mullion, 0), w, h
            }))) : [];
            window.panes = panes;
            //halfway through typing a size there may be no glass, but what's drawn is wanted again in a moment
            if(!panes.length) return void (window.lastPanes ??= before);
            const from = before.length ? before : window.lastPanes ?? [], oldColumns = new Set(from.map(({x}) => x)).size;
            delete window.lastPanes;
            window.pieces = wasFree
                  //the panes have nothing to do with the old ones, so what's drawn lands on whatever glass is there now
                  ? pieces.flatMap(piece => panes.map((pane, number) => ({...piece, ...WindowLayout.overlap(piece, pane), pane: WindowLayout.overlap(piece, pane) ? number : null})).filter(({pane}) => pane !== null))
                  : pieces.map(piece => {
                        const c = piece.pane % oldColumns, r = Math.floor(piece.pane / oldColumns);
                        return c < columns.length && r < rows.length ? WindowLayout.#refit(piece, from[piece.pane], panes, r * columns.length + c) : null;
                  }).filter(Boolean);
      }

      /** @returns {object} the piece in another pane, against the same edges */
      static #refit(piece, from, panes, number) {
            const to = panes[number];
            const along = (at, size, start, length, newStart, newLength, isFromEnd) => {
                  const isAtStart = at - start < 1, isAtEnd = start + length - at - size < 1;
                  if(isAtStart && isAtEnd) return [newStart, newLength];
                  const fits = Math.min(size, newLength);
                  if(isAtStart || (!isAtEnd && !isFromEnd)) return [newStart + Math.min(at - start, newLength - fits), fits];
                  return [newStart + newLength - fits - Math.min(start + length - at - size, newLength - fits), fits];
            };
            const [x, w] = along(piece.x, piece.w, from.x, from.w, to.x, to.w, false), [y, h] = along(piece.y, piece.h, from.y, from.h, to.y, to.h, true);
            return {...piece, pane: number, x, y, w, h};
      }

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
            const {qty, width, height, across, mullion, panes, pieces} = window, own = WindowLayout.#sizes(across, width, mullion).map(size => roundNumber(size, 1)), rows = window.isFree ? 0 : panes.length / own.length;
            if(!rows) {
                  //panes of its own sizes and places: they're just repeated
                  window.panes = Array.from({length: qty}, (_, i) => panes.map(pane => ({...pane, x: pane.x + i * (width + mullion)}))).flat();
                  window.pieces = Array.from({length: qty}, (_, i) => pieces.map(piece => ({...piece, x: piece.x + i * (width + mullion), pane: piece.pane + i * panes.length}))).flat();
                  Object.assign(window, {qty: 1, width: qty * width + (qty - 1) * mullion, height});
                  return;
            }
            window.pieces = [];
            this.resize(window, {across: own.every(size => size === own[0]) ? own.length * qty + " x " + own[0] : Array(qty).fill(own).flat().join(", ")});
            window.qty = 1;
            window.pieces = Array.from({length: qty}, (_, i) => pieces.map(piece => WindowLayout.#refit(piece, panes[piece.pane], window.panes, Math.floor(piece.pane / own.length) * own.length * qty + i * own.length + piece.pane % own.length))).flat();
      }

      // ----- graphics -----

      /**
       * Draws a type over part of the picture. It lands on glass only, so one drag across a mullion makes a piece on each side.
       * @param {{x: number, y: number, w: number, h: number}} box in the picture
       * @param {string} type "" leaves the glass clear
       * @returns {{window: object, piece: object}[]} the new pieces
       */
      paint(box, type) {
            return this.drawn.flatMap(window => window.panes.flatMap((pane, number) => {
                  const part = WindowLayout.overlap({...box, x: box.x - window.x, y: box.y - window.y}, pane);
                  return part ? this.#put(window, {...part, pane: number, type}) : [];
            }));
      }

      paintPane(window, number, type) {return this.#put(window, {...window.panes[number], pane: number, type});}

      #put(window, piece) {
            window.pieces.push(piece);
            this.settle(window, piece);
            //the main graphic drawn on itself makes no difference
            const isNeeded = piece.type !== window.cover || window.pieces.some(other => other !== piece && other.pane === piece.pane && WindowLayout.overlap(other, piece));
            if(!isNeeded) this.removePiece(window, piece);
            return isNeeded ? [{window, piece}] : [];
      }

      removePiece(window, piece) {window.pieces = window.pieces.filter(other => other !== piece);}

      /** after a piece has been drawn, moved or resized: it goes on top, and any it hides completely are dropped */
      settle(window, piece) {
            const isHidden = (other) => other.pane === piece.pane && other.x >= piece.x - 1 && other.y >= piece.y - 1 && other.x + other.w <= piece.x + piece.w + 1 && other.y + other.h <= piece.y + piece.h + 1;
            window.pieces = [...window.pieces.filter(other => other !== piece && !isHidden(other)), piece];
      }

      /** @returns {{pane: number, x: number, y: number, w: number, h: number, type: string}[]} the graphics as they'd be cut: no overlaps, and one sheet wherever one will do */
      visible(window) {
            const seen = window.panes.flatMap((pane, number) => {
                  const layers = [{...pane, pane: number, type: window.cover}, ...window.pieces.filter(piece => piece.pane === number)];
                  return layers.flatMap((layer, i) => layers.slice(i + 1).reduce((parts, above) => parts.flatMap(part => WindowLayout.#cutOut(part, above)), [layer]));
            }).filter(({type}) => type).map(({pane, x, y, w, h, type}) => ({pane, x, y, w, h, type}));
            return WindowLayout.#join(seen);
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

      static #join(boxes) {
            const isSame = (a, b) => Math.abs(a - b) < 1, touches = (from, long, near, nearLong) => isSame(from + long, near) || isSame(near + nearLong, from), joined = [];
            boxes.forEach(box => {
                  let piece = box;
                  for(;;) {
                        const other = joined.findIndex(near => near.pane === piece.pane && near.type === piece.type && (
                              (isSame(near.x, piece.x) && isSame(near.w, piece.w) && touches(near.y, near.h, piece.y, piece.h)) || (isSame(near.y, piece.y) && isSame(near.h, piece.h) && touches(near.x, near.w, piece.x, piece.w))));
                        if(other < 0) break;
                        const [near] = joined.splice(other, 1), x = Math.min(piece.x, near.x), y = Math.min(piece.y, near.y);
                        piece = {...piece, x, y, w: Math.max(piece.x + piece.w, near.x + near.w) - x, h: Math.max(piece.y + piece.h, near.y + near.h) - y};
                  }
                  joined.push(piece);
            });
            return joined;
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
       * Sizes or places a piece in its glass. It grows from the edge it's against: the bottom left unless it's only against the other one
       * @param {{w?: number, h?: number, left?: number, up?: number}} changes left and up = from the glass's left and bottom edges
       */
      sizePiece(window, piece, {w, h, left, up}) {
            const pane = window.panes[piece.pane], least = WindowLayout.#MIN_PIECE_MM, within = (value, max) => Math.min(Math.max(value, least), max);
            const isRight = piece.x - pane.x > 1 && pane.x + pane.w - piece.x - piece.w < 1, isTop = pane.y + pane.h - piece.y - piece.h > 1 && piece.y - pane.y < 1;
            if(w !== undefined) {
                  const size = within(w, pane.w);
                  piece.x = isRight ? piece.x + piece.w - size : Math.min(piece.x, pane.x + pane.w - size);
                  piece.w = size;
            }
            if(h !== undefined) {
                  const size = within(h, pane.h);
                  piece.y = isTop ? piece.y : Math.max(pane.y, piece.y + piece.h - size);
                  piece.h = size;
            }
            if(left !== undefined) piece.x = pane.x + Math.min(Math.max(left, 0), pane.w - piece.w);
            if(up !== undefined) piece.y = pane.y + pane.h - piece.h - Math.min(Math.max(up, 0), pane.h - piece.h);
      }

      // ----- the quote -----

      /** @returns {{type: object, pieces: {w: number, h: number, qty: number}[], count: number, sqm: number}[]} each type used, with its sizes. The same sizes are counted together */
      get quote() {
            const seen = this.drawn.filter(({qty}) => qty > 0).flatMap(window => this.visible(window).map(piece => ({...piece, qty: window.qty})));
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
                  [...window.panes, ...window.pieces].forEach(box => ["x", "y", "w", "h"].forEach(key => {box[key] *= factor;}));
                  if(!WindowLayout.#isCount(window.across)) window.across = WindowLayout.#listSizes(window.panes, "x", "w");
                  if(!WindowLayout.#isCount(window.down)) window.down = WindowLayout.#listSizes(window.panes, "y", "h");
            });
      }

      // ----- saving, and SVGs in and out -----

      toJson() {return JSON.stringify(this.windows);}
      load(json) {this.windows = JSON.parse(json);}

      /** The windows as an SVG that fromSvg reads back: what an AI is asked to write */
      toSvg() {
            const box = this.bounds ?? {x: 0, y: 0, w: 1000, h: 1000}, f = (value) => roundNumber(value, 1), text = (value) => String(value).replace(/[&<>"]/g, letter => "&#" + letter.charCodeAt(0) + ";");
            const rect = ({x, y, w, h}, extra) => `    <rect ${extra} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/>\n`;
            return `<svg xmlns="http://www.w3.org/2000/svg" data-window-layout="1" viewBox="${[box.x, box.y, box.w, box.h].map(f).join(" ")}">\n` + this.drawn.map((window, i) => {
                  const at = (part) => ({...part, x: part.x + window.x, y: part.y + window.y});
                  return `  <g data-window="${text(window.name || "Window " + (i + 1))}" data-qty="${window.qty}" data-graphic="${text(window.cover || "None")}"${window.note ? ` data-check="${text(window.note)}"` : ""}>\n`
                        + window.panes.map(pane => rect(at(pane), 'data-pane="1"')).join("") + window.pieces.map(piece => rect(at(piece), `data-graphic="${text(piece.type || "None")}"`)).join("") + "  </g>\n";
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
                        name: name + (all.length > 1 ? " " + (i + 1) : ""), qty, note: check, x, y, isPlaced: true, isFree: true, cover: "",
                        width: Math.round(Math.max(...glass.map(pane => pane.x + pane.w)) - x), height: Math.round(Math.max(...glass.map(pane => pane.y + pane.h)) - y),
                        panes: glass.map(pane => ({x: Math.round(pane.x - x), y: Math.round(pane.y - y), w: Math.round(pane.w), h: Math.round(pane.h)})).sort((a, b) => a.y - b.y || a.x - b.x)
                  });
                  layout.#findGrid(window);
                  if(graphic !== undefined) window.cover = WindowLayout.#readType(graphic, notes);
                  glass.filter(pane => pane.graphic !== undefined).forEach(pane => paints.push(pane));
            }));
            if(!layout.windows.length) throw new Error("There's no glass in that SVG. Each piece of glass needs its own closed shape.");
            if(isOurs) root.querySelectorAll("[data-graphic]:not(g):not([data-pane])").forEach(element => paints.push({...WindowLayout.#boxOf(element), graphic: element.getAttribute("data-graphic")}));
            paints.forEach(box => {
                  if(box.w > 0 && box.h > 0) layout.paint(box, WindowLayout.#readType(box.graphic, notes));
            });
            if(!paints.length && groups.every(({graphic}) => graphic === undefined)) layout.windows.forEach(window => {window.cover = defaultType;});
            //every pane covered in the same thing is its main graphic
            layout.windows.filter(({cover}) => !cover).forEach(window => {
                  const [first] = window.pieces;
                  if(first && window.pieces.length === window.panes.length && window.pieces.every(piece => piece.type === first.type && WindowLayout.isWhole(window, piece))) Object.assign(window, {cover: first.type, pieces: []});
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
4. If the graphics are given, put data-graphic="TYPE" on the <g> for what's on all of a window's glass, and a <rect data-graphic="TYPE"> over the glass for anything that's only on part of it. If they aren't given, leave them out. TYPE is one of: ${WindowLayout.TYPES.map(({name}) => name).join("; ")}; None.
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
            const f = (value) => roundNumber(value, 1), text = (value) => String(value).replace(/[&<>"]/g, letter => "&#" + letter.charCodeAt(0) + ";"), box = this.bounds, mm = svg_mmToPixel(1);
            const rect = ({x, y, w, h}, look) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" ${look}/>`;
            const label = (words, x, y) => `<g data-tsvg-measurement="1"><text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" fill="#000" stroke="none">${text(words)}</text></g>`;
            const parts = this.drawn.map((window, i) => {
                  const at = (part) => ({...part, x: part.x + window.x, y: part.y + window.y});
                  return window.panes.map(pane => rect(at(pane), 'data-tsvg-reference="1" fill="none" stroke="#6d7580"')).join("")
                        + this.visible(window).map(at).map(piece => rect(piece, `data-tsvg-translucent="1" opacity="0.75" fill="${WindowLayout.typeOf(piece.type).colour}" stroke="#23272d"`) + label(WindowLayout.typeOf(piece.type).short, piece.x + piece.w / 2, piece.y + piece.h / 2)).join("")
                        + label((window.name || "Window " + (i + 1)) + (window.qty > 1 ? " ×" + window.qty : ""), window.x + window.width / 2, window.y + window.height + Math.max(120, box.h * 0.07));
            });
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[box.x, box.y, box.w, box.h].map(value => f(value * mm)).join(" ")}"><g id="mainGcreatedByT" transform="matrix(${mm} 0 0 ${mm} 0 0)">${parts.join("")}</g></svg>`;
      }
}
