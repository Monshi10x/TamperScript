class Powdercoat {
      static #rateMap = {
            "coat only": 35,
            "prime and coat": 70,
            "blast and coat": 70,
            "blast, prime and coat": 105
      };

      /**
       * Calculate powder coating cost based on area and method.
       * 
       * @param {number} areaM2 - Area in square meters
       * @param {string} coatMethod - One of:
       *     "Coat Only",
       *     "Prime and Coat",
       *     "Blast and Coat",
       *     "Blast, Prime and Coat"
       * @returns {number} Total cost
       */
      static cost(areaM2, coatMethod) {
            if(typeof areaM2 !== 'number' || areaM2 <= 0) {
                  throw new Error("areaM2 must be a positive number.");
            }

            const rate = this.#rateMap[coatMethod?.toLowerCase()];
            if(rate === undefined) {
                  console.warn(`Unknown coat method: "${coatMethod}". Returning cost 0.`);
                  return 0;
            }

            return rate * areaM2;
      }

      /** up to this wide, mm, and this many times as long, something is a beam or length, not a large object */
      static #LENGTH = {widest: 250, times: 6};

      /**
       * What a card's entry for the cards joined to it is to the powdercoater. A Frame says it itself (FrameLayout.coating); the rest goes by what they send
       * @param {{coating?: object[], QWHD?: QWHD, paintedArea?: number, totalLength?: number, returnDepth?: number, qty?: number}} entry its areas are for every copy
       * @returns {{name: string, qty: number, sides: number[], skin: [number, number], isLength: boolean}[]} for charge()
       */
      static piecesOf(entry, name) {
            if(entry.coating) return entry.coating;
            if(entry.totalLength > 0 && entry.returnDepth > 0) return [{name, qty: entry.qty, sides: [entry.totalLength, entry.returnDepth], skin: [entry.totalLength, entry.returnDepth], isLength: true}];
            const {qty = 0, width = 0, height = 0, depth = 0} = entry.QWHD ?? {};
            if(!(qty > 0 && width > 0 && height > 0)) return [];
            //cut shapes: only what's left of the size they're cut from
            if(entry.overallSize !== undefined) return entry.paintedArea > 0 ? [{name: "Cut shapes", qty, sides: [width, height], skin: [1000, entry.paintedArea * 1000 / qty], isLength: true}] : [];
            const sides = [width, height, zeroIfNaNNullBlank(depth)], [long, second, third] = [...sides].sort((a, b) => b - a), {widest, times} = Powdercoat.#LENGTH, isLength = third > 0 && second <= widest && long >= second * times;
            //a length is coated all the way round; a panel on its front and folded sides, which it knows itself
            return [{name, qty, sides, skin: isLength ? [long, 2 * (second + third)] : entry.paintedArea > 0 ? [1000, entry.paintedArea * 1000 / qty] : [long, second], isLength}];
      }

      /**
       * How the powdercoater charges for a piece (the user's rules): a frame or large object by its two largest sides, which is the room it takes in the booth; a beam or length by all its faces.
       * @param {{name: string, qty: number, sides: number[], skin: [number, number], isLength: boolean}} piece sides = its overall size, mm; skin = all its faces together as one rectangle
       * @param {"automatic"|"size"|"faces"} [by] automatic = by what it is
       * @returns {{name: string, qty: number, width: number, height: number, sqm: number, text: string}} the size to quote, and the square metres of all of them
       */
      static charge({name, qty, sides, skin, isLength}, by = "automatic") {
            const isFaces = by === "automatic" ? isLength : by === "faces", [width, height] = isFaces ? skin : [...sides].sort((a, b) => b - a);
            return {name, qty, width, height, sqm: qty * width * height / 1000000, text: isFaces ? "surface area" : "two largest sides"};
      }

      /** a lightbox's coated faces, mm: the wall's depth, then the capping's outside faces. Flexface capping covers the whole wall, so the box under it isn't coated */
      static #LIGHTBOX = {
            acrylic: {wall: 150, capping: {side: 25, front: 25}},
            banner: {wall: 150, capping: {side: 40, front: 70}},
            flexface: {wall: 0, capping: {side: 150, front: 7}}
      };

      /**
       * What's coated on one lightbox and what the powdercoater charges for it, coat only, no set-up fee.
       * Coated (areas, girth, sqm; 2pac's litres use these): outside faces x the whole way round, the mitres aren't taken off.
       * Charged: a box on the acrylic extrusion goes in whole, so it's the room it takes in their booth: width x height once, however many sides
       * (a reinforcing frame is welded in, so it's part of that). Its capping goes in as separate pieces, so its coated faces are charged on top.
       * Flexface is only its capping.
       * @param {{extrusion: "acrylic"|"banner"|"flexface", width: number, height: number, sides: number, frameDepth?: number}} box mm; frameDepth = a reinforcing frame between the sides
       * @returns {{rate: number, perimeter: number, girth: number, sqm: number, areas: {part: string, name: string, side: number, front: number, count: number, girth: number, sqm: number}[], charged: {hasBox: boolean, sqm: number, cost: number, items: {part: "box"|"capping", name: string, width: number, height: number, sqm: number, cost: number}[]}}}
       *   girth = the width of all the coated faces together; charged.items = the sizes to quote, mm; cost is before markup
       */
      static lightbox({extrusion, width, height, sides, frameDepth = 0}) {
            const {wall, capping} = Powdercoat.#LIGHTBOX[extrusion], rate = Powdercoat.#rateMap["coat only"], perimeter = 2 * (width + height);
            const areas = [
                  {part: "box", name: "Box walls", side: wall, front: 0, count: sides},
                  {part: "capping", name: "Capping", ...capping, count: sides},
                  {part: "frame", name: "Reinforcing frame", side: frameDepth, front: 0, count: 1}
            ].filter(({side}) => side > 0).map(area => {
                  const girth = area.side + area.front;
                  return {...area, girth, sqm: girth * area.count * perimeter / 1000000};
            });
            const girth = areas.reduce((sum, area) => sum + area.girth * area.count, 0), hasBox = extrusion !== "flexface", cappingGirth = (capping.side + capping.front) * sides;
            const items = [...(hasBox ? [{part: "box", name: "Box, one face", width, height}] : []), {part: "capping", name: "Capping", width: perimeter, height: cappingGirth}].map(item => {
                  const sqm = item.width * item.height / 1000000;
                  return {...item, sqm, cost: sqm * rate};
            });
            const total = (key) => items.reduce((sum, item) => sum + item[key], 0);
            return {rate, perimeter, areas, girth, sqm: girth * perimeter / 1000000, charged: {hasBox, items, sqm: total("sqm"), cost: total("cost")}};
      }

      /**
       * List all available coating methods.
       * @returns {string[]}
       */
      static getAvailableMethods() {
            return Object.keys(this.#rateMap).map(
                  method => method.replace(/\b\w/g, c => c.toUpperCase())
            );
      }
}