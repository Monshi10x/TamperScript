/**
 * A lightbox made in pieces that are joined on site (sizes only, all in mm). The pieces have open ends: the extrusion only runs round the
 * outside of the whole box. The LED panel is cut at the joins too; the face, capping, banner and sailtrack run across them.
 * Each side of a join has a 25x25 RHS welded in at both ends to carry the LED panel's edge. Every extrusion end that meets another has two
 * RHS joiner blocks: they're fixed in one end (the male) and slide into the other (the female), with two screws through each half of every block.
 */
class LightboxSplit {
      static SUPPORT_MM = 25;
      static JOINER_MM = 100;
      static JOINERS_PER_END = 2;
      /** through each half of a block, so four a block once the pieces are together */
      static SCREWS_PER_HALF = 2;
      static LEAST_PIECE_MM = 200;
      /** a piece can be this much longer than the longest one asked for before it's split again: 2600 stays whole at 2400 */
      static ALLOWANCE = 1.1;

      /** true = pieces side by side; false = one above the other */
      isAlongWidth;
      sizes;
      /** {from, to, size} along the split, from the middle of the box (left to right, or bottom to top) */
      pieces;
      /** where the pieces meet, from the middle of the box */
      joins;

      /** @param {{isAlongWidth: boolean, sizes: number[]}} options */
      constructor({isAlongWidth, sizes}) {
            this.isAlongWidth = isAlongWidth;
            this.sizes = sizes;
            let at = -sizes.reduce((sum, size) => sum + size, 0) / 2;
            this.pieces = sizes.map(size => ({from: at, to: at += size, size}));
            this.joins = this.pieces.slice(1).map(({from}) => from);
      }

      /** the fewest equal pieces no longer than most, or only a little longer (ALLOWANCE), in whole mm. @returns {number[]} */
      static suggest(length, most) {
            const count = most > 0 ? Math.ceil(length / (most * LightboxSplit.ALLOWANCE) - 1e-9) : 1, stop = (i) => i === count ? length : Math.round(length * i / count);
            return Array.from({length: count}, (_, i) => roundNumber(stop(i + 1) - stop(i), 2));
      }

      /** "2400, 2400 1200" -> [2400, 2400, 1200] */
      static parse(text) {return String(text).split(/[^0-9.]+/).filter(Boolean).map(Number);}

      /** what's wrong with piece sizes for a length, or null */
      static problem(sizes, length) {
            const total = roundNumber(sizes.reduce((sum, size) => sum + size, 0), 2);
            if(!sizes.length || sizes.some(size => !(size > 0))) return "Type each piece's size, e.g. 2400, 2400, 1200";
            if(Math.abs(total - length) > 0.05) return "These add up to " + total + " mm, not " + length + " mm";
            if(sizes.length > 1 && Math.min(...sizes) < LightboxSplit.LEAST_PIECE_MM) return "Each piece must be at least " + LightboxSplit.LEAST_PIECE_MM + " mm";
            return null;
      }

      /** equal lengths counted together. @returns {{length: number, count: number}[]} longest first */
      static tally(lengths) {
            const counts = new Map();
            lengths.map(length => roundNumber(length, 1)).forEach(length => counts.set(length, (counts.get(length) ?? 0) + 1));
            return [...counts].map(([length, count]) => ({length, count})).sort((a, b) => b.length - a.length);
      }

      /**
       * LED centres along the split: each piece has its own evenly spaced run, half a pitch in from a join, so the light stays even across it
       * and the supports fit between. inset = from the outside of the box to the first LED's centre
       * @returns {{centres: number[], counts: number[]}} counts = how many in each piece
       */
      ledRun(inset, pitch) {
            const last = this.pieces.length - 1;
            const runs = this.pieces.map(({from, to}, i) => {
                  const start = from + (i ? pitch / 2 : inset), run = to - (i < last ? pitch / 2 : inset) - start;
                  if(!(run > 0)) return [start + run / 2];
                  const gaps = Math.ceil(run / pitch);
                  return Array.from({length: gaps + 1}, (_, k) => start + run * k / gaps);
            });
            return {centres: runs.flat(), counts: runs.map(run => run.length)};
      }

      /** centres of the members between a piece's ends, no further apart than spacing (not counting the ones at the joins) */
      memberCentres(spacing) {
            return this.pieces.flatMap(({from, size}) => {
                  const count = Math.max(0, Math.ceil(size / spacing - 1));
                  return Array.from({length: count}, (_, i) => from + size * (i + 1) / (count + 1));
            });
      }

      /** the lengths of a member that runs along the split, cut at each join. outer / joined = how much shorter it is at an outside end / at a join */
      cutLengths(outer, joined) {
            const last = this.pieces.length - 1;
            return this.pieces.map(({size}, i) => size - (i ? joined : outer) - (i < last ? joined : outer));
      }

      /** 100 mm joiner blocks for the whole box: two for each of the two walls that cross a join */
      screwCount(sides) {return this.joinerCount(sides) * 2 * LightboxSplit.SCREWS_PER_HALF;}

      joinerCount(sides) {return this.joins.length * 2 * LightboxSplit.JOINERS_PER_END * sides;}
}
