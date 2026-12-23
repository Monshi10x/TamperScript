/**
 * Works out how the LEDs of a lightbox are wired, for the 3D viewer (no drawing here, all sizes in mm).
 *
 * A group is one string of LEDs, joined side to side by their own 140 mm leads. It's a ring: back and forth up the left half, over
 * the top, and back and forth down the right half, so its start and end meet at the bottom centre and one joint feeds both (a closed
 * circuit). With an odd number of rows the halves finish at opposite ends of the top row, so the top is cut and re-linked with cable.
 * Each group is fed by one transformer. Every joint is a Wago per polarity.
 */
class LEDWiringPlan {
      static MAX_PER_GROUP = 50;
      static LEAD_MM = 140;
      /** a lead this far short is made up by turning the end LEDs a little; past it, the link is extended */
      static #LEAD_STRETCH = 20;
      static LED_WIDTH = 66;
      static #LED_HEIGHT = 15;
      static WAGO_SIZES = [2, 3, 5, 10];
      /** more LEDs than this is a size still being typed: not worth the wait */
      static #MOST_TO_CHECK = 6000;

      /** {side, number, leds: [column, row][] in string order, transformer, isRing, cutAt: the index before the re-linked top (null = none), joint: {x, y}} */
      groups = [];
      /** {number, side, x, length, height, y, groups, leds, amps}, on the bottom wall */
      transformers = [];
      /** {kind: "lead" | "loop" | "feed", side, points: [x, y][], level?: which layer of the tray} */
      cables = [];
      /**
       * {ways: 1 (inline) | 2 | 3 | 5 | 10, side, x, y, isAcross, isInTray?} - one per polarity at each place.
       * isAcross: the ways, and the two polarities, are side by side from left to right; otherwise up and down
       */
      joints = [];
      /** {side, from, to, y, height}: carries the feeds along the bottom when there's more than one */
      trays = [];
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
            this.groups.forEach(group => this.#wireString(group));
            this.#makeTransformers(count, ampPerLed, avoidX);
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

      /** a block's ring of LEDs, from the bottom centre and back to it */
      static #ring(fromColumn, columnCount, fromRow, rowCount) {
            const half = Math.floor(columnCount / 2);
            //each half from the centre outwards along its bottom row
            const climb = (width, column) => Array.from({length: rowCount}, (_, r) => Array.from({length: width}, (_, c) => [column(r % 2 ? width - 1 - c : c), fromRow + r])).flat();
            const left = climb(half, c => fromColumn + half - 1 - c), right = climb(columnCount - half, c => fromColumn + half + c);
            return {leds: [...left, ...right.reverse()], isRing: true, cutAt: rowCount % 2 ? left.length - 1 : null};
      }

      /**
       * Whole blocks of rows and columns that can be shared out between the transformers without overloading one. Blocks the full
       * height of the box come first, so every group meets at the bottom, unless that takes half as many groups again.
       * If no neat blocks can do that, the LEDs are divided evenly between the transformers in string order.
       */
      #makeGroups(sides, transformerCount, capacity) {
            const max = LEDWiringPlan.MAX_PER_GROUP, C = this.#columns.length, R = this.#rows.length;
            const neat = LEDWiringPlan.#neatBlocks(C, R, sides, transformerCount, capacity);
            if(neat) {
                  this.groups = neat.blocks.map(({side, block}, i) => ({
                        side, cutAt: null, ...(block[1] > 1 ? LEDWiringPlan.#ring(...block) : {leds: LEDWiringPlan.#serpentine(...block)}),
                        transformer: neat.owners ? neat.owners[i] : null
                  }));
                  return;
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

      /**
       * the best whole blocks for C columns and R rows, or null if none can be shared between the transformers
       * @returns {null|{blocks: {side: number, block: number[]}[], owners: null|number[]}} block = [first column, columns, first row, rows]; owners = each block's transformer
       */
      static #neatBlocks(C, R, sides, transformerCount, capacity) {
            const max = LEDWiringPlan.MAX_PER_GROUP, layouts = [];
            for(let across = 1; across <= C; across++) {
                  const down = Array.from({length: R}, (_, i) => i + 1).find(n => Math.ceil(C / across) * Math.ceil(R / n) <= max);
                  if(!down) continue;
                  //more, smaller groups can be needed to share them out evenly
                  for(let n = down; n <= Math.min(R, down * 2 + 1); n++) layouts.push({across, down: n, count: across * n, isOdd: Math.ceil(R / n) % 2});
            }
            //with an even number of rows the ring closes without cutting the top
            const fewest = Math.min(...layouts.map(layout => layout.count));
            layouts.forEach(layout => {layout.isPreferred = layout.down === 1 && (C / layout.across >= 2 || C === 1) && layout.count <= Math.ceil(fewest * 1.5);});
            layouts.sort((a, b) => b.isPreferred - a.isPreferred || a.count - b.count || a.isOdd - b.isOdd || a.across - b.across);
            const most = Math.ceil(C * R / max) * 2 + 2;
            for(const {across, down} of layouts.filter(layout => layout.count <= most)) {
                  const widths = LEDWiringPlan.#splitEvenly(C, across), heights = LEDWiringPlan.#splitEvenly(R, down);
                  for(const isByRow of across > 1 && down > 1 ? [true, false] : [true]) {
                        const blocks = [];
                        for(let side = 0; side < sides; side++) {
                              const outer = isByRow ? heights : widths, inner = isByRow ? widths : heights;
                              outer.forEach((_, o) => inner.forEach((_, k) => {
                                    const i = o % 2 ? inner.length - 1 - k : k;//neighbours follow each other
                                    const [w, h] = isByRow ? [i, o] : [o, i], sum = (list, n) => list.slice(0, n).reduce((a, b) => a + b, 0);
                                    blocks.push({side, block: [sum(widths, w), widths[w], sum(heights, h), heights[h]]});
                              }));
                        }
                        if(!transformerCount) return {blocks, owners: null};
                        const owners = LEDWiringPlan.#shareOut(blocks.map(({block}) => block[1] * block[3]), transformerCount, capacity);
                        if(owners) return {blocks, owners};
                  }
            }
            return null;
      }

      /**
       * The transformers to quote for a box: the cheapest that leave every LED group a whole block of rows and columns. Often that's
       * the cheapest there is; otherwise it's a spare transformer, or another size.
       * @param {object} options columns, rows (per side), sides, totalAmp, ampAllowance, dimming, voltage
       * @returns {undefined|object} a copy of the transformer with its i_totalComputedQuantity and i_totalComputedPrice, plus
       * cheapest: {name, quantity} when a cheaper choice was passed over; undefined when none matches
       */
      static chooseTransformer({columns, rows, sides, totalAmp, ampAllowance, dimming, voltage}) {
            const allowance = zeroIfNaN(parseFloat(ampAllowance));
            //copies, because the lookup's own objects are shared and overwritten by the next search
            const choices = getCheapestTransformersInOrder(totalAmp, allowance, dimming, voltage).map(transformer => ({...transformer}));
            const cheapest = choices[0], leds = columns * rows * sides;
            const canCheck = cheapest?.i_totalComputedQuantity > 0 && totalAmp > 0 && columns >= 1 && rows >= 1 && leds <= LEDWiringPlan.#MOST_TO_CHECK;
            if(!canCheck) return cheapest;

            let best = null;
            for(const choice of choices) {
                  const least = choice.i_totalComputedQuantity, most = least + Math.max(2, Math.ceil(least / 2));
                  for(let quantity = least; quantity <= most && (!best || quantity * choice.price < best.i_totalComputedPrice); quantity++) {
                        const capacity = (choice.amp + allowance / quantity) / (totalAmp / leds);
                        if(!LEDWiringPlan.#neatBlocks(columns, rows, sides, quantity, capacity)) continue;
                        best = {...choice, i_totalComputedQuantity: quantity, i_totalComputedPrice: quantity * choice.price};
                        break;
                  }
            }
            if(!best) return cheapest;
            const isCheapest = best.name === cheapest.name && best.i_totalComputedQuantity === cheapest.i_totalComputedQuantity;
            return isCheapest ? best : {...best, cheapest: {name: cheapest.name, quantity: cheapest.i_totalComputedQuantity}};
      }

      /** gives each transformer a run of neighbouring groups, as even as it can be. @returns {null|number[]} each group's transformer; null if one would be overloaded */
      static #shareOut(sizes, count, capacity) {
            const most = capacity + 1e-6;
            if(sizes.length < count || Math.max(...sizes) > most || sizes.reduce((a, b) => a + b, 0) > most * count) return null;
            const runs = (limit) => sizes.reduce((list, size, i) => {
                  const last = list[list.length - 1];
                  if(last && last.total + size <= limit) {
                        last.total += size;
                        last.groups.push(i);
                  } else list.push({total: size, groups: [i]});
                  return list;
            }, []);
            //fewer than an even share each can never be enough
            let limit = Math.max(...sizes, Math.ceil(sizes.reduce((a, b) => a + b, 0) / count));
            while(runs(limit).length > count) {
                  limit++;
                  if(limit > most) return null;
            }
            const shared = runs(limit);
            while(shared.length < count) {
                  const index = shared.findIndex(run => run.groups.length > 1);
                  const run = shared[index];
                  shared.splice(index, 1, {groups: run.groups.slice(0, 1)}, {groups: run.groups.slice(1)});
            }
            const owners = [];
            shared.forEach((run, t) => run.groups.forEach(i => {owners[i] = t;}));
            return owners;
      }

      // ----- transformers -----

      /** the free height between the bottom wall and the first row */
      get #channel() {return this.#rows[0] - LEDWiringPlan.#LED_HEIGHT / 2 + this.#edge.y;}

      /** the width of one side's Wagos beside a transformer, both polarities */
      static #wagoRoom(groupCount) {return LEDWiringPlan.distributionWagos(groupCount).reduce((sum, ways) => sum + 2 * LEDWiringPlan.wagoWidth(ways) + 4, 0);}

      static wagoWidth(ways) {return ways === 1 ? 8 : ways * 5.6 + 2;}

      /** on the bottom wall under the middle of their groups, clear of the supports, with their Wagos beside them */
      #makeTransformers(count, ampPerLed, avoidX) {
            this.transformers = Array.from({length: count}, (_, i) => {
                  const groups = this.groups.filter(group => group.transformer === i), leds = groups.reduce((sum, group) => sum + group.leds.length, 0);
                  const onSecond = groups.filter(group => group.side === 1).length;
                  return {number: i + 1, side: onSecond > groups.length / 2 ? 1 : 0, groups, leds, amps: leds * ampPerLed};
            });
            const edgeX = this.#edge.x, height = Math.max(12, Math.min(34, this.#channel - 4));
            [0, 1].forEach(side => {
                  const here = this.transformers.filter(transformer => transformer.side === side), slot = 2 * edgeX / Math.max(1, here.length);
                  const lowJoints = this.groups.filter(group => group.side === side && group.joint.y < this.#rows[0] - 5).map(group => group.joint.x);
                  here.forEach(transformer => {
                        const own = transformer.groups.filter(group => group.side === side);
                        transformer.ideal = own.reduce((sum, {joint}) => sum + joint.x, 0) / own.length;
                        transformer.room = LEDWiringPlan.#wagoRoom(transformer.groups.length);
                        transformer.length = Math.max(40, Math.min(170, slot - transformer.room - 14));
                  });
                  here.sort((a, b) => a.ideal - b.ideal);
                  let left = -edgeX;
                  here.forEach((transformer, i) => {
                        const {ideal, length, room} = transformer, half = length / 2;
                        const after = here.slice(i + 1).reduce((sum, next) => sum + next.length + next.room + 12, 0);//room for the ones still to come
                        const lowest = left + half + 2, highest = Math.max(lowest, edgeX - after - half - room - 6);
                        const places = [ideal, ...Array.from({length: Math.floor((highest - lowest) / 5) + 1}, (_, k) => lowest + k * 5), highest].filter(x => x >= lowest && x <= highest);
                        //room = its Wagos to its right
                        const isClear = (x, list, gap, wagos = 0) => list.every(at => at < x - half - gap || at > x + half + wagos + gap);
                        const usable = [places.filter(x => isClear(x, avoidX, 15) && isClear(x, lowJoints, 24, room)), places.filter(x => isClear(x, avoidX, 15)), places].find(list => list.length);
                        const x = usable.reduce((best, place) => Math.abs(place - ideal) < Math.abs(best - ideal) ? place : best);
                        left = x + half + room + 10;
                        Object.assign(transformer, {x, height, y: -this.#edge.y + height / 2});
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
            const {leds, side, isRing, cutAt} = group, half = LEDWiringPlan.LED_WIDTH / 2, X = this.#columns, Y = this.#rows;
            //a ring starts from the centre, so into the right side of its first LED, and comes back out of the left side of its last
            const {start, end} = isRing ? {start: 1, end: -1} : LEDWiringPlan.#ends(leds);
            const rise = Math.min(24, this.#rowPitch * 0.35);
            let exit = -start;
            leds.slice(1).forEach(([c, r], i) => {
                  const [fromC, fromR] = leds[i], isTurn = r !== fromR;
                  if(i === cutAt) {
                        //the top: cut, and re-linked over the row from its left end to its right end
                        const fromX = this.#lane(fromC, -1, 0.35), toX = this.#lane(c, 1, 0.35), y = Y[r];
                        this.cables.push({kind: "lead", side, points: [[X[fromC] - half, y], [fromX, y]]}, {kind: "lead", side, points: [[X[c] + half, y], [toX, y]]});
                        this.cables.push({kind: "loop", side, points: [[fromX, y], [fromX, y + rise], [toX, y + rise], [toX, y]]});
                        this.joints.push({ways: 2, side, x: fromX, y, isAcross: false}, {ways: 2, side, x: toX, y, isAcross: false});
                        exit = -1;
                        return;
                  }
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
                  this.cables.push({kind: "lead", side, points});
                  if(isExtended) [points[1], points[3]].forEach(([x, y]) => this.joints.push({ways: 1, side, x, y, isAcross: false}));
                  exit = isTurn ? -out : out;//out of the far side of the LED it went into
            });

            const [c0, r0] = leds[0], [c1, r1] = leds[leds.length - 1], isFed = group.transformer !== null;
            if(isRing) {
                  //both ends in the middle: between the two LEDs if there's room for the Wagos, otherwise just below them
                  const a = X[c0] + half, b = X[c1] - half, x = (a + b) / 2, y = Y[r0], isBetween = b - a >= 2 * LEDWiringPlan.wagoWidth(3) + 8;
                  group.joint = {x, y: isBetween ? y + 4 : y - 21};
                  [a, b].forEach(from => this.cables.push({kind: "lead", side, points: isBetween ? [[from, y], [x, y]] : [[from, y], [x, y], [x, group.joint.y]]}));
                  this.joints.push({ways: isFed ? 3 : 2, side, ...group.joint, isAcross: true});
                  return;
            }

            //any other string: 16 AWG from its start to its end closes the circuit
            const startX = this.#lane(c0, start, 0.35);
            group.joint = {x: startX, y: Y[r0]};
            this.cables.push({kind: "lead", side, points: [[X[c0] + start * half, Y[r0]], [startX, Y[r0]]]});
            if(leds.length === 1) {
                  if(isFed) this.joints.push({ways: 2, side, x: startX, y: Y[r0], isAcross: false});
                  return;
            }
            const endX = this.#lane(c1, end, 0.35), over = Y[r1] + rise;
            this.cables.push({kind: "lead", side, points: [[X[c1] + end * half, Y[r1]], [endX, Y[r1]]]});
            this.cables.push({kind: "loop", side, points: Math.abs(startX - endX) < 1 ? [[startX, Y[r0]], [endX, Y[r1]]] : [[startX, Y[r0]], [startX, over], [endX, over], [endX, Y[r1]]]});
            this.joints.push({ways: isFed ? 3 : 2, side, x: startX, y: Y[r0], isAcross: false}, {ways: 2, side, x: endX, y: Y[r1], isAcross: false});
      }

      /** the Wagos that join a transformer to its groups: none for one group (its lead goes straight to the group's own), one if it has enough ways, otherwise linked 10-ways */
      static distributionWagos(groupCount) {
            if(groupCount < 2) return [];
            const one = LEDWiringPlan.WAGO_SIZES.find(ways => ways >= groupCount + 1);
            return one ? [one] : Array(Math.ceil((groupCount - 1) / 8)).fill(10);
      }

      /** transformer -> the Wagos beside it -> along the bottom, in a tray when there are several -> up to each group's joint */
      #runFeeds(side) {
            const trayHeight = Math.max(10, Math.min(24, this.#channel - 6)), trayY = -this.#edge.y + trayHeight / 2 + 1;
            const fed = this.groups.filter(group => group.side === side && group.transformer !== null);
            this.transformers.filter(transformer => transformer.side === side).forEach(transformer => {
                  const wagos = LEDWiringPlan.distributionWagos(transformer.groups.length);
                  transformer.outX = transformer.x;
                  if(!wagos.length) return;
                  let x = transformer.x + transformer.length / 2 + 6;
                  const from = x;
                  wagos.forEach(ways => {
                        const width = 2 * LEDWiringPlan.wagoWidth(ways) + 4;
                        this.joints.push({ways, side, x: x + width / 2, y: trayY, isAcross: true, isInTray: true});
                        x += width;
                  });
                  transformer.outX = (from + x) / 2;
                  this.cables.push({kind: "feed", side, level: 3, points: [[transformer.x + transformer.length / 2, trayY], [transformer.outX, trayY]]});
            });
            const perLevel = Math.max(1, Math.min(3, Math.floor((trayHeight - 4) / 5))), spans = [];
            fed.forEach((group, i) => {
                  const transformer = this.transformers[group.transformer], {joint, leds, isRing} = group, [column, row] = leds[0];
                  const fromX = transformer.side === side ? transformer.outX : transformer.x;
                  const y = trayY + (i % perLevel - (perLevel - 1) / 2) * 5, level = Math.floor(i / perLevel) % 3;
                  if(transformer.side !== side) this.holes.push({side, x: fromX, y});
                  const points = [[fromX, y]];
                  if(row > 0) {
                        //up the gap beside the block, then across under its first row
                        const first = isRing ? Math.min(...leds.map(([c]) => c)) : column, out = isRing ? -1 : LEDWiringPlan.#ends(leds).start;
                        const laneX = this.#lane(first, out, 0.6 + 0.35 * (i % 8) / 8), under = this.#rows[row] - this.#rowPitch * 0.35;
                        points.push([laneX, y], [laneX, under], [joint.x, under]);
                  } else points.push([joint.x, y]);
                  points.push([joint.x, joint.y]);
                  spans.push(points[0][0], points[1][0]);
                  this.cables.push({kind: "feed", side, level, points});
            });
            if(fed.length > 1) this.trays.push({side, from: Math.max(-this.#edge.x, Math.min(...spans) - 12), to: Math.min(this.#edge.x, Math.max(...spans) + 12), y: trayY, height: trayHeight});
      }
}
