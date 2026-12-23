/**
 * Works out how the LEDs of a lightbox are wired, for the 3D viewer (no drawing here, all sizes in mm).
 *
 * A group is one string of LEDs, joined side to side by their own 140 mm leads, going back and forth along the rows. 16 AWG cable
 * runs from the group's start to its end, so it's fed from both ends (a closed circuit). Each group is fed by one transformer.
 * Every joint is a Wago per polarity.
 */
class LEDWiringPlan {
      static MAX_PER_GROUP = 50;
      static LEAD_MM = 140;
      /** a lead this far short is made up by turning the end LEDs a little; past it, the link is extended */
      static #LEAD_STRETCH = 20;
      static LED_WIDTH = 66;
      static #LED_HEIGHT = 15;
      static WAGO_SIZES = [2, 3, 5, 10];

      /** {side, number, leds: [column, row][] in string order, transformer} */
      groups = [];
      /** {number, side, x, length, height, y, groups, leds, amps} */
      transformers = [];
      /** {kind: "lead" | "loop" | "feed", side, points: [x, y][], isExtended?} */
      cables = [];
      /** {ways: 1 (inline) | 2 | 3 | 5 | 10, side, x, y, isAcross} - one per polarity at each place */
      joints = [];
      /** where a cable goes through to the other side's panel: {side, x, y} */
      holes = [];
      /** links longer than the LED's lead: how many, the longest, and how many of them need cable added */
      longLinks = {count: 0, length: 0, extended: 0};

      /** false when the groups couldn't be whole blocks of rows and columns */
      hasNeatGroups = true;

      #columns;
      #rows;
      #edge;

      /**
       * @param {object} options
       * @param {number[]} options.columns, options.rows LED centres from the middle of the box, left to right and bottom to top
       * @param {number} options.sides 1 or 2, the same LEDs on each
       * @param {{x: number, y: number}} options.edge from the middle of the box to the inner face of its walls
       * @param {number} options.transformerQty 0 = not known, the groups are left unfed
       * @param {number} options.transformerAmp of one transformer
       * @param {number} options.ampPerLed including the loading allowance, as the quote works it out
       * @param {number} [options.ampAllowance] amps the quote leaves out
       * @param {number[]} [options.avoidX] uprights a transformer can't sit across
       */
      constructor({columns, rows, sides, edge, transformerQty = 0, transformerAmp = 0, ampPerLed = 0, ampAllowance = 0, avoidX = []}) {
            this.#columns = columns;
            this.#rows = rows;
            this.#edge = edge;
            const canFeed = transformerQty > 0 && ampPerLed > 0;
            const count = canFeed ? transformerQty : 0;
            const capacity = canFeed ? (transformerAmp + ampAllowance / count) / ampPerLed : Infinity;
            this.#makeGroups(sides, count, capacity);
            this.groups.forEach((group, i) => {group.number = i + 1;});
            this.#makeTransformers(count, ampPerLed, avoidX);
            this.groups.forEach(group => this.#wireString(group));
            for(let side = 0; side < sides; side++) this.#runFeeds(side);
      }

      /** how many of each Wago (both polarities), ways -> count */
      get wagoCounts() {
            const counts = new Map();
            this.joints.forEach(({ways}) => counts.set(ways, (counts.get(ways) ?? 0) + 2));
            return new Map([...counts].sort((a, b) => a[0] - b[0]));
      }

      /** metres of 16 AWG pair */
      get cableMetres() {
            return this.cables.filter(cable => cable.kind !== "lead").reduce((sum, {points}) =>
                  sum + points.slice(1).reduce((length, [x, y], i) => length + Math.hypot(x - points[i][0], y - points[i][1]), 0), 0) / 1000;
      }

      // ----- groups -----

      static #splitEvenly(total, parts) {return Array.from({length: parts}, (_, i) => Math.floor(total * (i + 1) / parts) - Math.floor(total * i / parts));}

      /** back and forth along the rows of a block, from its bottom left */
      static #serpentine(fromColumn, columnCount, fromRow, rowCount) {
            return Array.from({length: rowCount}, (_, r) => Array.from({length: columnCount}, (_, c) => [fromColumn + (r % 2 ? columnCount - 1 - c : c), fromRow + r])).flat();
      }

      /**
       * Whole blocks of rows and columns, as few as possible, that can be shared out between the transformers without overloading one.
       * If no neat blocks can do that, the LEDs are divided evenly between the transformers in string order.
       */
      #makeGroups(sides, transformerCount, capacity) {
            const max = LEDWiringPlan.MAX_PER_GROUP, C = this.#columns.length, R = this.#rows.length;
            const layouts = [];
            for(let across = 1; across <= C; across++) {
                  const down = Array.from({length: R}, (_, i) => i + 1).find(n => Math.ceil(C / across) * Math.ceil(R / n) <= max);
                  if(!down) continue;
                  //more, smaller groups can be needed to share them out evenly
                  for(let n = down; n <= Math.min(R, down * 2 + 1); n++) layouts.push({across, down: n, count: across * n, isOdd: Math.ceil(R / n) % 2});
            }
            //a string with an even number of rows ends beside its start, which saves cable
            layouts.sort((a, b) => a.count - b.count || a.isOdd - b.isOdd || a.across - b.across);
            const most = Math.ceil(C * R / max) * 2 + 2;
            for(const {across, down} of layouts.filter(layout => layout.count <= most)) {
                  const widths = LEDWiringPlan.#splitEvenly(C, across), heights = LEDWiringPlan.#splitEvenly(R, down);
                  for(const isByRow of across > 1 && down > 1 ? [true, false] : [true]) {
                        const groups = [];
                        for(let side = 0; side < sides; side++) {
                              const outer = isByRow ? heights : widths, inner = isByRow ? widths : heights;
                              outer.forEach((_, o) => inner.forEach((_, k) => {
                                    const i = o % 2 ? inner.length - 1 - k : k;//neighbours follow each other
                                    const [w, h] = isByRow ? [i, o] : [o, i], sum = (list, n) => list.slice(0, n).reduce((a, b) => a + b, 0);
                                    groups.push({side, leds: LEDWiringPlan.#serpentine(sum(widths, w), widths[w], sum(heights, h), heights[h]), transformer: null});
                              }));
                        }
                        if(!transformerCount || LEDWiringPlan.#shareOut(groups, transformerCount, capacity)) {
                              this.groups = groups;
                              return;
                        }
                  }
            }

            this.hasNeatGroups = false;
            const perSide = C * R, all = LEDWiringPlan.#serpentine(0, C, 0, R);
            let start = 0;
            LEDWiringPlan.#splitEvenly(perSide * sides, Math.max(1, transformerCount)).forEach((share, t) => {
                  const end = start + share;
                  for(let side = Math.floor(start / perSide); side * perSide < end; side++) {
                        const from = Math.max(start, side * perSide), to = Math.min(end, (side + 1) * perSide);
                        let at = from - side * perSide;
                        LEDWiringPlan.#splitEvenly(to - from, Math.ceil((to - from) / max)).forEach(size => {
                              this.groups.push({side, leds: all.slice(at, at += size), transformer: transformerCount ? t : null});
                        });
                  }
                  start = end;
            });
      }

      /** gives each transformer a run of neighbouring groups, as even as it can be. @returns {boolean} false if one would be overloaded */
      static #shareOut(groups, count, capacity) {
            if(groups.length < count) return false;
            const sizes = groups.map(group => group.leds.length);
            const runs = (limit) => sizes.reduce((list, size, i) => {
                  const last = list[list.length - 1];
                  if(last && last.total + size <= limit) {
                        last.total += size;
                        last.groups.push(i);
                  } else list.push({total: size, groups: [i]});
                  return list;
            }, []);
            let limit = Math.max(...sizes);
            while(runs(limit).length > count) limit++;
            if(limit > capacity + 1e-6) return false;
            const shared = runs(limit);
            while(shared.length < count) {
                  const index = shared.findIndex(run => run.groups.length > 1);
                  const run = shared[index];
                  shared.splice(index, 1, {groups: run.groups.slice(0, 1)}, {groups: run.groups.slice(1)});
            }
            shared.forEach((run, t) => run.groups.forEach(i => {groups[i].transformer = t;}));
            return true;
      }

      // ----- transformers -----

      #makeTransformers(count, ampPerLed, avoidX) {
            this.transformers = Array.from({length: count}, (_, i) => {
                  const groups = this.groups.filter(group => group.transformer === i), leds = groups.reduce((sum, group) => sum + group.leds.length, 0);
                  const onSecond = groups.filter(group => group.side === 1).length;
                  return {number: i + 1, side: onSecond > groups.length / 2 ? 1 : 0, groups, leds, amps: leds * ampPerLed};
            });
            //they lie on the bottom wall, below the first row, each under a gap between two columns so its cable can go up
            const {x: edgeX, y: edgeY} = this.#edge, bottom = this.#rows[0] - LEDWiringPlan.#LED_HEIGHT / 2;
            const height = Math.max(12, Math.min(38, bottom + edgeY - 4));
            [0, 1].forEach(side => {
                  const here = this.transformers.filter(transformer => transformer.side === side);
                  const length = Math.min(170, 2 * edgeX / Math.max(1, here.length) - 15);
                  const middle = ({groups}) => groups.flatMap(group => group.leds).reduce((sum, [c]) => sum + this.#columns[c], 0) / groups.reduce((sum, group) => sum + group.leds.length, 0);
                  const isClear = (x) => Math.abs(x) + length / 2 <= edgeX;
                  const gaps = this.#columns.slice(1).map((x, i) => (x + this.#columns[i]) / 2).filter(isClear);
                  const unblocked = gaps.filter(x => avoidX.every(at => Math.abs(at - x) > length / 2 + 18));
                  let left = -Infinity;
                  here.sort((a, b) => middle(a) - middle(b)).forEach((transformer, i) => {
                        const ideal = here.length === 1 ? middle(transformer) : -edgeX + 2 * edgeX * (i + 0.5) / here.length;
                        const nearest = (places) => places.filter(x => x - length / 2 > left + 5).reduce((best, x) => best === null || Math.abs(x - ideal) < Math.abs(best - ideal) ? x : best, null);
                        let x = nearest(unblocked);
                        //leave room for the ones still to come
                        if(x === null || Math.abs(x - ideal) > edgeX / here.length) x = nearest(gaps) ?? ideal;
                        if(Math.abs(x - ideal) > edgeX / here.length) x = ideal;
                        left = x + length / 2;
                        Object.assign(transformer, {x, length, height, y: -edgeY + height / 2});
                  });
            });
      }

      // ----- cables -----

      /** which side of an LED its string comes in / goes out: -1 left, 1 right */
      static #ends(leds) {
            const direction = (a, b, otherwise) => a && b && a[1] === b[1] ? Math.sign(b[0] - a[0]) : otherwise;
            const n = leds.length, first = n > 1 ? direction(leds[0], leds[1], null) : 1;
            const last = n > 1 ? direction(leds[n - 2], leds[n - 1], null) : 1;
            //one LED wide: straight up, turning at alternate sides
            return {start: -(first ?? 1), end: last ?? (n % 2 ? 1 : -1)};
      }

      /** an x in the gap beside a column; share = 0 at the LED to 1 at the next one (or the wall) */
      #lane(column, side, share) {
            const exit = this.#columns[column] + side * LEDWiringPlan.LED_WIDTH / 2, next = this.#columns[column + side];
            const room = next === undefined ? this.#edge.x - side * exit : Math.abs(next - exit) - LEDWiringPlan.LED_WIDTH / 2;
            return exit + side * Math.max(4, Math.min(60, room)) * share;
      }

      get #rowPitch() {return this.#rows.length > 1 ? this.#rows[1] - this.#rows[0] : 100;}

      #wireString(group) {
            const {leds, side} = group, half = LEDWiringPlan.LED_WIDTH / 2, X = this.#columns, Y = this.#rows;
            const {start, end} = LEDWiringPlan.#ends(leds);
            let exit = -start;
            leds.slice(1).forEach(([c, r], i) => {
                  const [fromC, fromR] = leds[i], isTurn = r !== fromR;
                  const out = isTurn ? exit : Math.sign(c - fromC), into = isTurn ? out : -out;
                  const a = [X[fromC] + out * half, Y[fromR]], b = [X[c] + into * half, Y[r]];
                  const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
                  const isExtended = length > LEDWiringPlan.LEAD_MM + LEDWiringPlan.#LEAD_STRETCH;
                  if(length > LEDWiringPlan.LEAD_MM + 0.5) {
                        this.longLinks.count++;
                        this.longLinks.length = Math.max(this.longLinks.length, length);
                        if(isExtended) this.longLinks.extended++;
                  }
                  //the spare lead hangs in a shallow bow
                  const bow = isTurn ? [out * Math.min(16, Math.abs(this.#lane(fromC, out, 0.3) - a[0])), 0] : [0, -9];
                  const points = [0, 0.25, 0.5, 0.75, 1].map(t => [a[0] + (b[0] - a[0]) * t + bow[0] * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + bow[1] * 4 * t * (1 - t)]);
                  this.cables.push({kind: "lead", side, points, isExtended});
                  if(isExtended) [points[1], points[3]].forEach(([x, y]) => this.joints.push({ways: 1, side, x, y, isAcross: false}));
                  exit = isTurn ? -out : out;//out of the far side of the LED it went into
            });

            //the start and end joints, in the gaps beside the first and last LED
            const [c0, r0] = leds[0], [c1, r1] = leds[leds.length - 1];
            const startX = this.#lane(c0, start, 0.35), isFed = group.transformer !== null;
            group.start = {x: startX, y: Y[r0], column: c0, exit: start};
            this.cables.push({kind: "lead", side, points: [[X[c0] + start * half, Y[r0]], [startX, Y[r0]]]});
            if(leds.length === 1) {
                  if(isFed) this.joints.push({ways: 2, side, x: startX, y: Y[r0], isAcross: false});
                  return;
            }
            const endX = this.#lane(c1, end, 0.35), over = Y[r1] + Math.min(24, this.#rowPitch * 0.35);
            this.cables.push({kind: "lead", side, points: [[X[c1] + end * half, Y[r1]], [endX, Y[r1]]]});
            this.cables.push({kind: "loop", side, points: Math.abs(startX - endX) < 1 ? [[startX, Y[r0]], [endX, Y[r1]]] : [[startX, Y[r0]], [startX, over], [endX, over], [endX, Y[r1]]]});
            this.joints.push({ways: isFed ? 3 : 2, side, x: startX, y: Y[r0], isAcross: false}, {ways: 2, side, x: endX, y: Y[r1], isAcross: false});
      }

      /** the Wagos that join a transformer to its groups: one if it has enough ways, otherwise linked 10-ways */
      static distributionWagos(groupCount) {
            if(groupCount === 1) return [1];//straight on
            const one = LEDWiringPlan.WAGO_SIZES.find(ways => ways >= groupCount + 1);
            return one ? [one] : Array(Math.ceil((groupCount - 1) / 8)).fill(10);
      }

      /** transformer -> its Wagos, in the gap above the first row -> along that gap -> up beside each group to its start */
      #runFeeds(side) {
            const gapY = this.#rows[0] + (this.#rows.length > 1 ? this.#rowPitch * 0.5 : 40);
            const fed = this.groups.filter(group => group.side === side && group.transformer !== null);
            const spread = Math.min(5, (this.#rowPitch - 70) / Math.max(1, fed.length));
            this.transformers.filter(transformer => transformer.side === side).forEach(({x, y, height, groups}) => {
                  this.cables.push({kind: "feed", side, points: [[x, y + height / 2], [x, gapY]]});
                  LEDWiringPlan.distributionWagos(groups.length).forEach((ways, i, list) => this.joints.push({ways, side, x: x + (i - (list.length - 1) / 2) * 62, y: gapY, isAcross: true}));
            });
            fed.forEach((group, i) => {
                  const transformer = this.transformers[group.transformer], {start} = group;
                  const y = gapY + (i - (fed.length - 1) / 2) * Math.max(0, spread);
                  const laneX = this.#lane(start.column, start.exit, 0.6 + 0.35 * (i % 8) / 8);
                  if(transformer.side !== side) this.holes.push({side, x: transformer.x, y});
                  this.cables.push({kind: "feed", side, points: [[transformer.x, y], [laneX, y], [laneX, start.y - 10], [start.x, start.y - 10], [start.x, start.y]]});
            });
      }
}
