/**
 * Works out how the LEDs of a lightbox are wired, for the 3D viewer (no drawing here, all sizes in mm).
 *
 * A group is one string of LEDs, joined side to side by their own 140 mm leads. It's a ring: back and forth up the left half, over
 * the top, and back and forth down the right half, so its start and end meet at the bottom centre and one joint feeds both (a closed
 * circuit). With an odd number of rows the halves finish at opposite ends of the top row, so the top is cut and re-linked with cable.
 * Each group is fed by one transformer. Every joint is a Wago per polarity.
 * A box made in pieces (see LightboxSplit) keeps every group inside one piece. A transformer can feed groups in several, and each feed that
 * crosses a join has a Wago beside it, so the pieces can be wired in the workshop and connected on site.
 */
class LEDWiringPlan {
      static MAX_PER_GROUP = 50;
      static LEAD_MM = 140;
      /** a lead this far short is made up by turning the end LEDs a little; past it, the link is extended */
      static #LEAD_STRETCH = 20;
      static LED_WIDTH = 66;
      static #LED_HEIGHT = 15;
      static WAGO_SIZES = [2, 3, 5, 10];
      /** the 221 series, from WAGO's datasheets, by number of ways. Every wire goes in the same face, except inline (1), with one in each end; the 10-way is two decks of five */
      static WAGO = {
            1: {part: "221-2411", width: 8.1, height: 8.9, depth: 35.5},
            2: {part: "221-412", width: 13.1, height: 8.3, depth: 18.6},
            3: {part: "221-413", width: 18.7, height: 8.3, depth: 18.6},
            5: {part: "221-415", width: 29.9, height: 8.3, depth: 18.6},
            10: {part: "221-420", width: 29.8, height: 15.8, depth: 18.3}
      };
      static WAGO_PITCH = 5.6;
      /** how high the feeds lie on the panel, over the LEDs' own leads, and how much higher each layer of them is */
      static FEED_HEIGHT = 5;
      static FEED_LAYER = 4;
      /** more LEDs than this is a size still being typed: not worth the wait */
      static #MOST_TO_CHECK = 6000;

      /** {side, number, leds: [column, row][] in string order, transformer, isRing, cutAt: the index before the re-linked top (null = none), joint: {x, y}} */
      groups = [];
      /** {number, side, x, length, height, y, groups, leds, amps}, on the bottom wall */
      transformers = [];
      /**
       * {kind: "lead" | "loop" | "feed", side, points: [x, y][], level?: which layer of the run along the bottom, height?: above the panel, ends?: [start, end]}
       * An end is the Wago port it goes into, {joint, way} (see port()), or null; the points stop short of the port.
       */
      cables = [];
      /**
       * {ways: 1 (inline) | 2 | 3 | 5 | 10, side, x, y, facing: [x, y], room, isFeed?} - one per polarity at each place, side by side.
       * facing: the way its wire entries point; room: how far in front of them the wires turn; isFeed: it
       * shares out a transformer. They're all glued flat on the panel, so nothing goes under one
       */
      joints = [];
      /** {side, from, to, y, width, level}: where several feeds run along the bottom together; level = their top layer */
      runs = [];
      /** where a cable goes through to the other side's panel: {side, x, y} */
      holes = [];
      /** links longer than the LED's lead: how many, the longest, and how many of them need cable added */
      longLinks = {count: 0, length: 0, extended: 0};

      /** feeds that cross from one piece of the box to another, joined by a Wago */
      joinLinks = 0;

      /** false when the groups couldn't be whole blocks of rows and columns */
      hasNeatGroups = true;

      #columns;
      #rows;
      #edge;
      /** the panel's free area: inside the box's leg, which the panel is screwed to once it's wired. No Wago may be past it */
      #clear;
      /** uprights no Wago or transformer can be under, the ones either side of a join included */
      #avoidX;
      /** where the box's pieces meet, from its middle */
      #joins;
      /** how many columns / rows each piece has */
      #columnPieces;
      #rowPieces;

      /**
       * @param {object} options
       * @param {number[]} options.columns, options.rows LED centres from the middle of the box, left to right and bottom to top
       * @param {number} options.sides 1 or 2, the same LEDs on each
       * @param {{x: number, y: number}} options.edge from the middle of the box to the inner face of its walls
       * @param {{x: number, y: number}} [options.clear] from the middle of the box to the inner edge of its leg; the walls if there's none
       * @param {number} options.transformerQty 0 = not known, the groups are left unfed
       * @param {number} options.transformerAmp of one transformer
       * @param {number} options.ampPerLed including the loading allowance, as the quote works it out
       * @param {number} [options.ampAllowance] amps the quote leaves out
       * @param {number[]} [options.avoidX] uprights a transformer can't sit across
       * @param {{x: number[], y: number[]}} [options.joins] where a box made in pieces is joined, from its middle
       * @param {number[]} [options.columnPieces], [options.rowPieces] how many columns / rows are in each piece
       */
      constructor({columns, rows, sides, edge, clear = edge, transformerQty = 0, transformerAmp = 0, ampPerLed = 0, ampAllowance = 0, avoidX = [], joins = {x: [], y: []}, columnPieces = null, rowPieces = null}) {
            this.#columns = columns;
            this.#rows = rows;
            this.#edge = edge;
            this.#clear = {x: clear.x - 1, y: clear.y - 1};
            const besideJoin = LightboxSplit.SUPPORT_MM / 2;
            this.#avoidX = [...avoidX, ...joins.x.flatMap(at => [at - besideJoin, at + besideJoin])];
            this.#joins = joins;
            this.#columnPieces = columnPieces ?? [columns.length];
            this.#rowPieces = rowPieces ?? [rows.length];
            const canFeed = transformerQty > 0 && ampPerLed > 0;
            const count = canFeed ? transformerQty : 0;
            const capacity = canFeed ? (transformerAmp + ampAllowance / count) / ampPerLed : Infinity;
            this.#makeGroups(sides, count, capacity);
            this.groups.forEach((group, i) => {group.number = i + 1;});
            this.groups.forEach(group => this.#wireString(group));
            this.#makeTransformers(count, ampPerLed, this.#avoidX);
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

      /** columns (or rows) shared out into about this many blocks, none of which crosses from one piece of the box to the next */
      static #divide(pieces, parts) {
            const total = pieces.reduce((a, b) => a + b, 0);
            return pieces.flatMap(count => LEDWiringPlan.#splitEvenly(count, Math.max(1, Math.ceil(count * parts / total))));
      }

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
            const max = LEDWiringPlan.MAX_PER_GROUP;
            const neat = LEDWiringPlan.#neatBlocks(this.#columnPieces, this.#rowPieces, sides, transformerCount, capacity);
            if(neat) {
                  this.groups = neat.blocks.map(({side, block}, i) => ({
                        side, cutAt: null, ...(block[1] > 1 ? LEDWiringPlan.#ring(...block) : {leds: LEDWiringPlan.#serpentine(...block)}),
                        transformer: neat.owners ? neat.owners[i] : null
                  }));
                  return;
            }

            this.hasNeatGroups = false;
            //every piece of every side, one after the other
            const zones = [];
            let count = 0;
            for(let side = 0; side < sides; side++) {
                  this.#rowPieces.forEach((rowCount, r) => this.#columnPieces.forEach((columnCount, c) => {
                        const before = (pieces, i) => pieces.slice(0, i).reduce((a, b) => a + b, 0);
                        const leds = LEDWiringPlan.#serpentine(before(this.#columnPieces, c), columnCount, before(this.#rowPieces, r), rowCount);
                        zones.push({side, leds, start: count});
                        count += leds.length;
                  }));
            }
            let start = 0;
            LEDWiringPlan.#splitEvenly(count, Math.max(1, transformerCount)).forEach((share, t) => {
                  const end = start + share;
                  zones.forEach(({side, leds, start: zoneStart}) => {
                        const from = Math.max(start, zoneStart) - zoneStart, to = Math.min(end, zoneStart + leds.length) - zoneStart;
                        if(to <= from) return;
                        let at = from;
                        LEDWiringPlan.#splitEvenly(to - from, Math.ceil((to - from) / max)).forEach(size => {
                              this.groups.push({side, leds: leds.slice(at, at += size), transformer: transformerCount ? t : null});
                        });
                  });
                  start = end;
            });
      }

      /**
       * the best whole blocks for the columns and rows in each piece of the box, or null if none can be shared between the transformers
       * @returns {null|{blocks: {side: number, block: number[]}[], owners: null|number[]}} block = [first column, columns, first row, rows]; owners = each block's transformer
       */
      static #neatBlocks(columnPieces, rowPieces, sides, transformerCount, capacity) {
            const max = LEDWiringPlan.MAX_PER_GROUP, layouts = [], total = (list) => list.reduce((a, b) => a + b, 0), C = total(columnPieces), R = total(rowPieces);
            const rowChoices = Array.from({length: R}, (_, i) => LEDWiringPlan.#divide(rowPieces, i + 1));
            for(let across = 1; across <= C; across++) {
                  const widths = LEDWiringPlan.#divide(columnPieces, across), widest = Math.max(...widths);
                  const down = rowChoices.findIndex(heights => widest * Math.max(...heights) <= max) + 1;
                  if(!down) continue;
                  //more, smaller groups can be needed to share them out evenly
                  for(let n = down; n <= Math.min(R, down * 2 + 1); n++) {
                        const heights = rowChoices[n - 1];
                        layouts.push({across, widths, heights, count: widths.length * heights.length, isOdd: Math.max(...heights) % 2});
                  }
            }
            //with an even number of rows the ring closes without cutting the top
            const fewest = Math.min(...layouts.map(layout => layout.count));
            layouts.forEach(layout => {layout.isPreferred = layout.heights.length === rowPieces.length && (Math.min(...layout.widths) >= 2 || C === 1) && layout.count <= Math.ceil(fewest * 1.5);});
            layouts.sort((a, b) => b.isPreferred - a.isPreferred || a.count - b.count || a.isOdd - b.isOdd || a.across - b.across);
            const most = Math.max(Math.ceil(C * R / max), columnPieces.length * rowPieces.length) * 2 + 2;
            for(const {widths, heights} of layouts.filter(layout => layout.count <= most)) {
                  for(const isByRow of widths.length > 1 && heights.length > 1 ? [true, false] : [true]) {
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
       * @param {object} options columns, rows (per side), sides, totalAmp, ampAllowance, dimming, voltage, and columnPieces, rowPieces for a box made in pieces
       * @returns {undefined|object} a copy of the transformer with its i_totalComputedQuantity and i_totalComputedPrice, plus
       * cheapest: {name, quantity} when a cheaper choice was passed over; undefined when none matches
       */
      static chooseTransformer({columns, rows, sides, totalAmp, ampAllowance, dimming, voltage, columnPieces = null, rowPieces = null}) {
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
                        if(!LEDWiringPlan.#neatBlocks(columnPieces ?? [columns], rowPieces ?? [rows], sides, quantity, capacity)) continue;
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

      static wagoWidth(ways) {return LEDWiringPlan.WAGO[ways].width;}

      /**
       * where a wire goes into a Wago. polarity 0 = positive, 1 = negative; ways count from the left (or the bottom), the 10-way's lower deck first
       * @returns {{x: number, y: number, out: number[], height: number}} out: the way the entry points; height: above the Wago's base
       */
      static port({ways, x, y, facing}, polarity, way) {
            const {width, height, depth} = LEDWiringPlan.WAGO[ways], isInline = ways === 1, columns = Math.min(5, ways);
            const across = (polarity ? -1 : 1) * (width / 2 + 1) + (isInline ? 0 : (way % 5 - (columns - 1) / 2) * LEDWiringPlan.WAGO_PITCH);
            const out = isInline && way === 1 ? facing.map(value => -value) : facing, isUpright = facing[1] !== 0;
            return {
                  x: x + out[0] * depth / 2 + (isUpright ? across : 0), y: y + out[1] * depth / 2 + (isUpright ? 0 : across), out,
                  height: isInline ? height / 2 : ways === 10 ? (way < 5 ? 4 : height - 4) : 3.4
            };
      }

      /** half the width and height of the pair of Wagos at a joint. @returns {{w: number, h: number}} */
      static footprint({ways, facing}) {
            const {width, depth} = LEDWiringPlan.WAGO[ways];
            return facing[1] ? {w: width + 1, h: depth / 2} : {w: depth / 2, h: width + 1};
      }

      /**
       * a cable's way across the panel [x, y][], into the ports at its ends. Without a polarity it's the middle of the pair
       * @param {object} cable one of this.cables
       * @param {number} [polarity] 0 = red, 1 = white
       */
      static wireRoute({kind, points, ends}, polarity = null) {
            const apart = polarity === null ? 0 : (polarity ? -1 : 1) * (kind === "lead" ? 1.5 : 1.9);
            const [start, end] = (ends ?? [null, null]).map(port => {
                  if(!port) return [];
                  const sides = (polarity === null ? [0, 1] : [polarity]).map(own => LEDWiringPlan.port(port.joint, own, port.way));
                  const middle = (key) => sides.reduce((sum, side) => sum + key(side), 0) / sides.length;
                  return [port.joint.room, -2].map(out => [middle(side => side.x + side.out[0] * out), middle(side => side.y + side.out[1] * out)]);
            });
            return [...start.reverse(), ...points.map(([x, y]) => [x + apart, y + apart]), ...end];
      }

      /** the free height between the box's leg and the first row's LEDs, on the panel */
      get #panelChannel() {return this.#rows[0] - LEDWiringPlan.#LED_HEIGHT / 2 + this.#clear.y;}

      /** the feeds' run along the bottom: its middle and width */
      get #run() {
            //by the wall when there's no room between the leg and the first row
            const isInside = this.#panelChannel >= 16, width = Math.max(10, Math.min(24, (isInside ? this.#panelChannel : this.#channel) - 6));
            //2 off the wall, so the lowest wire is 12 mm clear of the rivets through a flexface box's leg
            return {width, y: -(isInside ? this.#clear : this.#edge).y + width / 2 + (isInside ? 1 : 2)};
      }

      #addJoint(joint) {
            const added = {room: 9, ...joint};
            this.joints.push(added);
            return added;
      }

      /** a joint at a string's end, its entries facing down: between the LEDs, or just above their row when it's raised */
      #addHangingJoint({ways, side, x, row, isRaised}) {
            const y = this.#rows[row], face = y + (isRaised ? 14.5 : 2), run = this.#run;
            if(isRaised) return this.#addJoint({ways, side, x, y: face + LEDWiringPlan.WAGO[ways].depth / 2, facing: [0, -1], room: 5});
            const free = row === 0 ? face - run.y - run.width / 2 - 2 : 14;//above the feeds
            return this.#addJoint({ways, side, x, y: face + LEDWiringPlan.WAGO[ways].depth / 2, facing: [0, -1], room: Math.min(14, Math.max(7, free))});
      }

      /** on the bottom wall under the middle of their groups, clear of the supports and of the groups' own Wagos (their cables are cut to suit) */
      #makeTransformers(count, ampPerLed, avoidX) {
            this.transformers = Array.from({length: count}, (_, i) => {
                  const groups = this.groups.filter(group => group.transformer === i), leds = groups.reduce((sum, group) => sum + group.leds.length, 0);
                  const onSecond = groups.filter(group => group.side === 1).length;
                  return {number: i + 1, side: onSecond > groups.length / 2 ? 1 : 0, groups, leds, amps: leds * ampPerLed};
            });
            const edgeX = this.#edge.x, height = Math.max(12, Math.min(34, this.#channel - 4));
            [0, 1].forEach(side => {
                  const here = this.transformers.filter(transformer => transformer.side === side), slot = 2 * edgeX / Math.max(1, here.length);
                  const lowJoints = this.groups.filter(group => group.side === side && group.leds[0][1] === 0).map(group => group.joint.x);
                  here.forEach(transformer => {
                        const own = transformer.groups.filter(group => group.side === side);
                        transformer.ideal = own.reduce((sum, {joint}) => sum + joint.x, 0) / own.length;
                        transformer.length = Math.max(40, Math.min(170, slot - 14));
                  });
                  here.sort((a, b) => a.ideal - b.ideal);
                  let left = -edgeX;
                  here.forEach((transformer, i) => {
                        const {ideal, length} = transformer, half = length / 2;
                        const after = here.slice(i + 1).reduce((sum, next) => sum + next.length + 12, 0);//room for the ones still to come
                        const lowest = left + half + 2, highest = Math.max(lowest, edgeX - after - half - 6);
                        const places = [ideal, ...Array.from({length: Math.floor((highest - lowest) / 5) + 1}, (_, k) => lowest + k * 5), highest].filter(x => x >= lowest && x <= highest);
                        const isClear = (x, list, gap) => list.every(at => at < x - half - gap || at > x + half + gap);
                        const [from, to] = this.#ownSpan(transformer, side), own = places.filter(x => x >= from && x <= to && isClear(x, avoidX, 15));
                        const usable = [own.filter(x => isClear(x, lowJoints, 24)), own, places.filter(x => isClear(x, avoidX, 15) && isClear(x, lowJoints, 24)), places.filter(x => isClear(x, avoidX, 15)), places].find(list => list.length);
                        const x = usable.reduce((best, place) => Math.abs(place - ideal) < Math.abs(best - ideal) ? place : best);
                        left = x + half + 10;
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

      /** an x in the gap beside a column; share = 0 at the LED to 1 at the next one (or the box's leg, which would lie on the cable) */
      #lane(column, side, share) {
            const exit = this.#columns[column] + side * LEDWiringPlan.LED_WIDTH / 2, next = this.#columns[column + side];
            const join = this.#joins.x.find(at => (at - exit) * side > 0 && (next === undefined || (next - at) * side > 0));
            //not under the upright beside a join
            const room = join !== undefined ? Math.abs(join - exit) - LightboxSplit.SUPPORT_MM - 3 : next === undefined ? this.#clear.x - side * exit : Math.abs(next - exit) - LEDWiringPlan.LED_WIDTH / 2;
            return exit + side * Math.max(4, Math.min(60, room)) * share;
      }

      get #columnPitch() {return this.#columns.length > 1 ? this.#columns[1] - this.#columns[0] : 100;}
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
                        //the top: cut, and re-linked over the row from its left end to its right end. The Wagos lie over the end LEDs, facing each other
                        const {depth, width} = LEDWiringPlan.WAGO[2], y = Y[r], reach = width + 1;
                        //over the row, or under it when that would be on the leg
                        const isUnder = y + 8.5 + 2 * reach > this.#clear.y && y - 27 - reach > -this.#clear.y;
                        const way = isUnder ? 1 : 0, dodge = y + (isUnder ? -9.5 : 9.5), over = isUnder ? y - 27 : Math.min(y + 27, this.#clear.y - reach);
                        const [left, right] = [[fromC, 1], [c, -1]].map(([column, inward]) => {
                              const outside = X[column] - inward * half, face = outside + inward * (depth + 0.4);
                              const joint = this.#addJoint({ways: 2, side, x: face - inward * depth / 2, y: over, facing: [inward, 0]});
                              this.cables.push({kind: "lead", side, ends: [null, {joint, way}], points: [[outside, y], [outside - inward * 6, y], [outside - inward * 6, dodge], [face + inward * 9, dodge]]});
                              return {joint, x: face + inward * 14};
                        });
                        this.cables.push({kind: "loop", side, ends: [{joint: left.joint, way: 1 - way}, {joint: right.joint, way: 1 - way}], points: [[left.x, over], [right.x, over]]});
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
                  const aside = out * Math.min(16, Math.abs(this.#lane(fromC, out, 0.3) - a[0]));
                  if(isExtended) {
                        this.#extendLead(side, a, b, isTurn ? aside : 0);
                        exit = isTurn ? -out : out;
                        return;
                  }
                  //the spare lead hangs in a shallow bow
                  const bow = isTurn ? [aside, 0] : [0, -9];
                  const points = [0, 0.25, 0.5, 0.75, 1].map(t => [a[0] + (b[0] - a[0]) * t + bow[0] * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + bow[1] * 4 * t * (1 - t)]);
                  this.cables.push({kind: "lead", side, points});
                  exit = isTurn ? -out : out;//out of the far side of the LED it went into
            });

            const [c0, r0] = leds[0], [c1, r1] = leds[leds.length - 1], isFed = group.transformer !== null;
            if(isRing) {
                  //both ends in the middle: between the two LEDs if there's room for the Wagos, otherwise just above them (below would be on the leg), facing down either way
                  const a = X[c0] + half, b = X[c1] - half, x = (a + b) / 2, y = Y[r0], ways = isFed ? 3 : 2, isRaised = b - a < 2 * LEDWiringPlan.WAGO[ways].width + 26;
                  const joint = group.joint = this.#addHangingJoint({ways, side, x, row: r0, isRaised}), run = y + (isRaised ? 14.5 : 2) - joint.room;
                  const aside = isRaised ? 4 : 6;
                  [[a, Math.min(a + aside, x - 2), 0], [b, Math.max(b - aside, x + 2), ways - 1]].forEach(([from, down, way]) => this.cables.push({kind: "lead", side, ends: [null, {joint, way}], points: [[from, y], [down, y], [down, run]]}));
                  Object.assign(group, {feedWay: 1, feedPath: [[x, run - 5]]});
                  return;
            }

            //any other string: 16 AWG from its start to its end closes the circuit
            const startExit = X[c0] + start * half, y0 = Y[r0], isAlone = leds.length === 1;
            /** a joint's middle: beside the LED, moved in over it where that would be on the leg or under the support at a join */
            const inside = (x, ways) => {
                  const width = LEDWiringPlan.WAGO[ways].width + 1, most = this.#clear.x - width, offJoin = LightboxSplit.SUPPORT_MM + 2 + width;
                  const join = this.#joins.x.find(at => Math.abs(x - at) < offJoin);
                  if(join !== undefined) return {x: join + Math.sign(x - join) * offJoin, isRaised: true};
                  return Math.abs(x) > most ? {x: Math.sign(x) * most, isRaised: true} : {x, isRaised: false};
            };
            if(isAlone && !isFed) {
                  const startX = this.#lane(c0, start, 0.5);
                  group.joint = {x: startX, y: y0};
                  this.cables.push({kind: "lead", side, points: [[startExit, y0], [startX, y0]]});
                  return;
            }
            const ways = isFed && !isAlone ? 3 : 2, {x: startX, isRaised} = inside(this.#lane(c0, start, 0.5), ways);
            const joint = group.joint = this.#addHangingJoint({ways, side, x: startX, row: r0, isRaised}), run = y0 + (isRaised ? 14.5 : 2) - joint.room;
            const near = start > 0 ? 0 : ways - 1, far = ways - 1 - near;//the LED is to the left when the string starts from its right side
            this.cables.push({kind: "lead", side, ends: [null, {joint, way: near}], points: [[startExit, y0], [startExit + start * 5, y0], [startExit + start * 5, run]]});
            Object.assign(group, {feedWay: isAlone ? far : 1, feedPath: isRaised ? [[startExit + start * 10, y0 - 12], [startExit + start * 10, run]] : [[startX, run - 5]]});
            if(isAlone) return;
            const endExit = X[c1] + end * half, {x: endX, isRaised: isEndMoved} = inside(this.#lane(c1, end, 0.5), 2), y1 = Y[r1], over = y1 + Math.max(22, rise);
            const last = this.#addJoint({ways: 2, side, x: endX, y: y1 + (isEndMoved ? -14.5 : 1) - LEDWiringPlan.WAGO[2].depth / 2, facing: [0, 1], room: isEndMoved ? 5 : 9});
            const nearEnd = end > 0 ? 0 : 1, beside = startX + start * (LEDWiringPlan.WAGO[ways].width + 7);
            this.cables.push({kind: "lead", side, ends: [null, {joint: last, way: nearEnd}], points: [[endExit, y1], [endExit + end * 4, y1], [endExit + end * 4, y1 + (isEndMoved ? -9.5 : 13)]]});
            this.cables.push({kind: "loop", side, ends: [{joint, way: far}, {joint: last, way: 1 - nearEnd}], points: [[beside, run], [beside, over], ...(isEndMoved ? [[endExit + end * 10, over], [endExit + end * 10, y1 - 9.5]] : [[endX, over]])]});
      }

      /** a link too long for the LED's own lead: cable let into it with an inline Wago at each end. aside = how far out of the LEDs' way it goes up */
      #extendLead(side, a, b, aside) {
            const isUp = a[1] !== b[1], along = isUp ? [0, Math.sign(b[1] - a[1])] : [Math.sign(b[0] - a[0]), 0];
            const start = [a[0] + aside, a[1]], length = Math.abs(isUp ? b[1] - a[1] : b[0] - a[0]);
            const at = (distance) => [start[0] + along[0] * distance, start[1] + along[1] * distance];
            const reach = LEDWiringPlan.WAGO[1].depth / 2 + 9;
            const [first, second] = [length * 0.27, length * 0.73].map(distance => {
                  const [x, y] = at(distance);
                  return this.#addJoint({ways: 1, side, x, y, facing: along.map(value => -value)});
            });
            const between = length * 0.46 > 2 * reach ? [at(length * 0.27 + reach), at(length * 0.73 - reach)] : [at(length / 2)];
            const lead = {kind: "lead", side};
            this.cables.push({...lead, ends: [null, {joint: first, way: 0}], points: [a, ...(aside ? [start] : []), at(length * 0.27 - reach)]});
            this.cables.push({...lead, ends: [{joint: first, way: 1}, {joint: second, way: 0}], points: between});
            this.cables.push({...lead, ends: [{joint: second, way: 1}, null], points: [at(length * 0.73 + reach), ...(aside ? [at(length)] : []), b]});
      }

      /** the Wagos that join a transformer to its groups: none for one group (its lead goes straight to the group's own), one if it has enough ways, otherwise linked 10-ways */
      static distributionWagos(groupCount) {
            if(groupCount < 2) return [];
            const one = LEDWiringPlan.WAGO_SIZES.find(ways => ways >= groupCount + 1);
            return one ? [one] : Array(Math.ceil((groupCount - 1) / 8)).fill(10);
      }

      /** how far across the panel a transformer's own LEDs go: it, its Wagos and its cables stay inside this. @returns {[number, number]} */
      #ownSpan({groups}, side) {
            const own = groups.filter(group => group.side === side), columns = (own.length ? own : groups).flatMap(({leds}) => leds.map(([column]) => column));
            const half = LEDWiringPlan.LED_WIDTH / 2;
            return [this.#columns[Math.min(...columns)] - half, this.#columns[Math.max(...columns)] + half];
      }

      /**
       * Where the Wagos that share out a transformer go: flat on the panel just above a row, in line with a gap between two LEDs so their
       * wires come up through it, and among the transformer's own groups. Clear of every other Wago, lead, LED and support, and of the box's leg.
       * @returns {{x: number, row: number, gap: number}} gap = the width between the LEDs under it; 0 = it's over an LED, which the wires cross
       */
      #findFeedSpot(side, ways, near, [from, to]) {
            const {depth} = LEDWiringPlan.WAGO[ways], X = this.#columns, Y = this.#rows, half = LEDWiringPlan.LED_WIDTH / 2, reach = LEDWiringPlan.wagoWidth(ways) + 1;
            const boxes = this.joints.filter(joint => joint.side === side).map(joint => {
                  const wago = LEDWiringPlan.WAGO[joint.ways], across = wago.width + 1, along = wago.depth / 2;
                  return joint.facing[1] ? {x: joint.x, y: joint.y, w: across, h: along} : {x: joint.x, y: joint.y, w: along, h: across};
            });
            const wires = this.cables.filter(cable => cable.side === side && cable.kind !== "feed").flatMap(({points}) => points.slice(1).map(([x, y], i) => {
                  const [fromX, fromY] = points[i];
                  return {x: (x + fromX) / 2, y: (y + fromY) / 2, w: Math.abs(x - fromX) / 2 + 2, h: Math.abs(y - fromY) / 2 + 2};
            }));
            const leds = Y.flatMap(y => X.map(x => ({x, y, w: half, h: LEDWiringPlan.#LED_HEIGHT / 2})));
            const obstacles = [...boxes, ...wires, ...leds, ...this.#avoidX.map(x => ({x, y: 0, w: 13.5, h: Infinity})), ...this.#joins.y.map(y => ({x: 0, y, w: Infinity, h: LightboxSplit.SUPPORT_MM + 1}))];
            const isClear = (x, y, w, h, list) => list.every(item => Math.abs(x - item.x) >= w + item.w || Math.abs(y - item.y) >= h + item.h);
            const gaps = X.slice(1).map((x, i) => ({x: (x + X[i]) / 2, gap: x - X[i] - 2 * half, cost: 0}));
            //over an LED only when no gap is free, as the wires would cross its bulbs
            const others = [...X.map(x => ({x, gap: 0, cost: 5000})), ...Array.from({length: Math.floor(2 * this.#clear.x / 10)}, (_, i) => ({x: i * 10 - this.#clear.x, gap: 0, cost: 5150}))];
            let best = null;
            Y.forEach((rowY, row) => {
                  const y = rowY + 14.5 + depth / 2;
                  if(y + depth / 2 > this.#clear.y) return;
                  (row ? gaps : [...gaps, ...others]).forEach(({x, gap, cost}) => {
                        //the gap beside its own LEDs is next best; anywhere further is among another transformer's groups
                        const outside = Math.max(0, from - x, x - to), total = Math.abs(x - near) + cost + row * 1000 + (outside ? outside < this.#columnPitch ? 500 : 2e4 : 0);
                        if(best && total >= best.total || Math.abs(x) + reach > this.#clear.x || !isClear(x, y, reach + 1, depth / 2 + 1, obstacles)) return;
                        //its wires come up past the rows below
                        const isBlocked = row && !isClear(x, (y + Y[0]) / 2, gap / 2, (y - Y[0]) / 2, boxes);
                        if(isBlocked && best && total + 1e5 >= best.total) return;//only when there's nowhere else, on a very narrow box
                        best = {x, row, gap, total: total + (isBlocked ? 1e5 : 0)};
                  });
            });
            const most = Math.max(0, this.#clear.x - reach);
            return best ?? {x: Math.max(-most, Math.min(most, near)), row: 0, gap: 0};
      }

      /** transformer -> along the bottom -> its Wagos, up on the panel -> back along the bottom -> up to each group's joint */
      #runFeeds(side) {
            const {width: runWidth, y: runY} = this.#run;
            const allFed = this.groups.filter(group => group.transformer !== null), fed = allFed.filter(group => group.side === side);
            //groups on the other side, fed from here
            const across = allFed.filter(group => group.side !== side && this.transformers[group.transformer].side === side);
            const here = this.transformers.filter(transformer => transformer.side === side), spans = [];
            const perLevel = Math.max(1, Math.min(3, Math.floor((runWidth - 4) / 5)));
            let laneCount = 0;
            /** the next cable's place in the run */
            const nextLane = () => {
                  const i = laneCount++;
                  return {y: runY + (i % perLevel - (perLevel - 1) / 2) * 5, level: Math.floor(i / perLevel) % 3};
            };
            /** from a port, down through the gap under it (or over the LED) to the run. A third number is the height off the panel */
            const drop = ({joint, way}, y) => {
                  const {gap, row, x: middle, ways} = joint, columns = Math.min(5, ways), rowY = this.#rows[row], pitch = gap ? Math.min(LEDWiringPlan.WAGO_PITCH, (gap - 10) / columns) : 4;
                  const x = middle + (way % 5 - (columns - 1) / 2 + (way > 4 ? 0.5 : 0)) * pitch;
                  spans.push(x);
                  if(!gap) return [[x, rowY + 10], [x, rowY + 9.5, 13], [x, rowY - 9.5, 13], [x, rowY - 11], [x, y]];
                  //a gap as wide as the Wagos lets the wires fan out in it; otherwise they do once they're past the LEDs
                  return [[x, rowY + (gap > 2 * LEDWiringPlan.wagoWidth(ways) ? -8 : 9.5)], [x, y]];
            };
            here.forEach(transformer => {
                  transformer.ports = [];//one for each of its groups
                  const joints = [];
                  LEDWiringPlan.distributionWagos(transformer.groups.length).forEach(ways => {
                        const {x, row, gap} = this.#findFeedSpot(side, ways, joints.length ? joints[joints.length - 1].x : transformer.x, this.#ownSpan(transformer, side));
                        joints.push(this.#addJoint({ways, side, x, y: this.#rows[row] + 14.5 + LEDWiringPlan.WAGO[ways].depth / 2, facing: [0, -1], room: 5, isFeed: true, transformer: transformer.number - 1, row, gap}));
                  });
                  joints.forEach((joint, k) => {
                        const next = joints[k + 1], {y, level} = nextLane(), port = {joint, way: 0}, last = joints[k - 1];
                        if(last) {
                              const from = {joint: last, way: last.ways - 1};
                              this.cables.push({kind: "feed", side, level, ends: [from, port], points: [...drop(from, y), ...drop(port, y).reverse()]});
                        } else {
                              spans.push(transformer.x);
                              this.cables.push({kind: "feed", side, level, ends: [null, port], points: [[transformer.x, y], ...drop(port, y).reverse()]});
                        }
                        for(let way = 1; way < joint.ways - (next ? 1 : 0); way++) transformer.ports.push({joint, way});
                  });
            });
            //groups on the other side: through the panel, behind the transformer
            across.forEach(group => {
                  const transformer = this.transformers[group.transformer], port = transformer.ports[transformer.groups.indexOf(group)];
                  const {y, level} = port ? nextLane() : {y: runY};
                  this.holes.push({side, x: transformer.x, y});
                  if(port) this.cables.push({kind: "feed", side, level, ends: [port, null], points: [...drop(port, y), [transformer.x, y]]});
            });
            fed.forEach((group, i) => {
                  const transformer = this.transformers[group.transformer], {joint, leds, isRing, feedWay, feedPath} = group, [column, row] = leds[0], [upX] = feedPath[0];
                  const port = transformer.side === side ? transformer.ports[transformer.groups.indexOf(group)] : null, {y, level} = nextLane();
                  if(transformer.side !== side) this.holes.push({side, x: transformer.x, y});
                  const points = port ? drop(port, y) : [[transformer.x, y]];
                  if(!port) spans.push(transformer.x);
                  if(row > 0) {
                        //up the gap beside the block, then across under its first row
                        const first = isRing ? Math.min(...leds.map(([c]) => c)) : column, out = isRing ? -1 : LEDWiringPlan.#ends(leds).start;
                        const laneX = this.#lane(first, out, 0.6 + 0.35 * (i % 8) / 8), under = this.#rows[row] - this.#rowPitch * (this.#joins.y.length ? 0.27 : 0.35);//above the support at a join
                        points.push([laneX, y], [laneX, under], [upX, under]);
                        spans.push(laneX);
                  } else {
                        points.push([upX, y]);
                        spans.push(upX);
                  }
                  points.push(...feedPath);
                  this.cables.push({kind: "feed", side, level, ends: [port, {joint, way: feedWay}], points});
            });
            this.#linkAcrossJoins(side, drop);
            if(laneCount > 1) this.runs.push({side, from: Math.max(-this.#edge.x, Math.min(...spans) - 12), to: Math.min(this.#edge.x, Math.max(...spans) + 12), y: runY, width: runWidth, level: Math.min(2, Math.floor((laneCount - 1) / perLevel))});
      }

      /** lets a Wago into each feed beside every join it crosses. drop(port, y) = the way from a port down to the run along the bottom */
      #linkAcrossJoins(side, drop) {
            const joins = [0, 1].flatMap(axis => this.#joins[axis ? "y" : "x"].map(at => ({axis, at})));
            if(!joins.length) return;
            this.cables.filter(cable => cable.side === side && cable.kind === "feed").forEach(feed => {
                  const crossed = new Set();
                  for(let cable = feed; cable;) cable = this.#linkFirstJoin(cable, joins, crossed, drop);
            });
      }

      /** @returns {object|null} the rest of the cable past the first join it crosses, or null when it crosses no more */
      #linkFirstJoin(cable, joins, crossed, drop) {
            const {side, points, ends} = cable;
            for(let i = 1; i < points.length; i++) {
                  const from = points[i - 1], to = points[i];
                  const join = joins.filter(({axis, at}) => !crossed.has(axis + ":" + at) && (from[axis] - at) * (to[axis] - at) < 0)
                        .sort((a, b) => Math.abs(a.at - from[a.axis]) - Math.abs(b.at - from[b.axis]))[0];
                  if(!join) continue;
                  crossed.add(join.axis + ":" + join.at);
                  this.joinLinks++;
                  const direction = Math.sign(to[join.axis] - from[join.axis]);
                  const link = join.axis ? this.#linkUpwards(side, from, to[1], join.at) : this.#linkAlong(side, from[1], direction, join.at, drop);
                  const rest = {...cable, ends: [link.out, ends[1]], points: [...link.after, ...points.slice(i)]};
                  Object.assign(cable, {ends: [ends[0], link.into], points: [...points.slice(0, i), ...link.before]});
                  this.cables.push(rest);
                  return rest;
            }
            return null;
      }

      /** a feed along the bottom: a 2-way just above a row beside the join, its wires coming up between the LEDs like a transformer's own */
      #linkAlong(side, y, direction, at, drop) {
            const reach = this.#columnPitch * 1.6, {x, row, gap} = this.#findFeedSpot(side, 2, at + direction * 50, [at - reach, at + reach]);
            const joint = this.#addJoint({ways: 2, side, x, y: this.#rows[row] + 14.5 + LEDWiringPlan.WAGO[2].depth / 2, facing: [0, -1], room: 5, isFeed: true, row, gap});
            //ways count from the left
            const into = {joint, way: direction > 0 ? 0 : 1}, out = {joint, way: direction > 0 ? 1 : 0};
            return {into, out, before: drop(into, y).reverse(), after: drop(out, y)};
      }

      /** a feed going up beside the LEDs: an inline Wago in it, just short of the support at the join or just past it */
      #linkUpwards(side, [cableX, fromY], toY, at) {
            const direction = Math.sign(toY - fromY);
            const {width, depth} = LEDWiringPlan.WAGO[1], half = depth / 2, most = this.#clear.x - width - 1;
            const x = Math.max(-most, Math.min(most, cableX)), first = LightboxSplit.SUPPORT_MM + 3 + half;
            const others = this.joints.filter(joint => joint.side === side).map(({ways, x, y, facing}) => {
                  const wago = LEDWiringPlan.WAGO[ways], across = wago.width + 1, along = wago.depth / 2;
                  return facing[1] ? {x, y, w: across, h: along} : {x, y, w: along, h: across};
            });
            this.#joins.y.forEach(y => others.push({x, y, w: 0, h: LightboxSplit.SUPPORT_MM}));
            const isClear = (y) => Math.min(Math.abs(y - fromY), Math.abs(y - toY)) > half + 10 && (y - fromY) * (y - toY) < 0 && others.every(item => Math.abs(x - item.x) >= width + 1 + item.w || Math.abs(y - item.y) >= half + item.h + 2);
            const places = Array.from({length: 100}, (_, i) => [at - direction * (first + i * 10), at + direction * (first + i * 10)]).flat();
            const y = places.find(isClear) ?? places[0];
            const joint = this.#addJoint({ways: 1, side, x, y, facing: [0, -direction]}), reach = half + joint.room;
            const beside = (sign) => [[cableX, y + sign * direction * (reach + 1)], [x, y + sign * direction * reach]];
            return {into: {joint, way: 0}, out: {joint, way: 1}, before: beside(-1), after: beside(1).reverse()};
      }
}
