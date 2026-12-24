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