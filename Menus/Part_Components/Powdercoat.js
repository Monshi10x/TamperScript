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
       * What's powdercoated on one lightbox, coat only: outside faces x the whole way round (the mitres aren't taken off). No set-up fee.
       * @param {{extrusion: "acrylic"|"banner"|"flexface", width: number, height: number, sides: number, frameDepth?: number}} box mm; frameDepth = a reinforcing frame between the sides
       * @returns {{rate: number, perimeter: number, girth: number, sqm: number, cost: number, areas: {part: string, name: string, side: number, front: number, count: number, girth: number, sqm: number, cost: number}[]}}
       *   girth = the width of all the coated faces together; cost is before markup
       */
      static lightbox({extrusion, width, height, sides, frameDepth = 0}) {
            const {wall, capping} = Powdercoat.#LIGHTBOX[extrusion], rate = Powdercoat.#rateMap["coat only"], perimeter = 2 * (width + height);
            const areas = [
                  {part: "box", name: "Box walls", side: wall, front: 0, count: sides},
                  {part: "capping", name: "Capping", ...capping, count: sides},
                  {part: "frame", name: "Reinforcing frame", side: frameDepth, front: 0, count: 1}
            ].filter(({side}) => side > 0).map(area => {
                  const girth = area.side + area.front, sqm = girth * area.count * perimeter / 1000000;
                  return {...area, girth, sqm, cost: sqm * rate};
            });
            const total = (key) => areas.reduce((sum, area) => sum + area[key], 0);
            return {rate, perimeter, areas, girth: areas.reduce((sum, {girth, count}) => sum + girth * count, 0), sqm: total("sqm"), cost: total("cost")};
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