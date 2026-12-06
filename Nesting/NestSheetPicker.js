/**
 * Chooses sheet materials for nesting (SVG CUTFILE Method 3), from the predefined sheet parts (predefinedParts_obj:
 * Name "ACM - (sqm) - 2440x1220x3x0.21 Primer/Primer (Mulfords)", Material, Thickness, Finish, SheetWidth/Height, IsStocked).
 *
 * House rules:
 * - Stocked sheets before unstocked, then the cheaper sheet.
 * - Primer sheets are the cheapest, but only when the finish is covered by vinyl (Primer is only made in 2440x1220x3).
 * - Otherwise the sheet's own finish shows, so it must stay as chosen (white or black ACM...).
 * - A part bigger than the standard sheet goes on a larger sheet of the same material and thickness; with vinyl on, the
 *   finish doesn't matter.
 */
class NestSheetPicker {
      /** PartGridEntries keys that may hold a price (the first finite number wins) */
      static PRICE_KEYS = ["Cost", "UnitCost", "PartCost", "BaseCost", "Price", "UnitPrice", "Rate"];
      static SHEET_TAG = " - (sqm) - ";

      static #all() {
            return (typeof predefinedParts_obj !== "undefined" && Array.isArray(predefinedParts_obj)) ? predefinedParts_obj : [];
      }

      /** the predefined sheet part with this exact name (or one containing it), or null */
      static entry(name) {
            if(!name) return null;
            const all = NestSheetPicker.#all();
            return all.find(p => p.Name === name) || all.find(p => p.Name && p.Name.includes(name)) || null;
      }

      static isPrimer(entry) {
            return /primer/i.test(entry?.Finish || "") || /primer/i.test(entry?.Name || "");
      }

      /** "primer" | "white" | "black" | the finish itself (lower case): the colour of the show face */
      static finishFamily(entry) {
            if(NestSheetPicker.isPrimer(entry)) return "primer";
            const face = String(entry?.Finish || "").split("/")[0].trim().toLowerCase();
            if(face.includes("white")) return "white";
            if(face.includes("black")) return "black";
            return face;
      }

      static #width(entry) {return Math.max(entry.SheetWidth || 0, entry.SheetHeight || 0);}
      static #height(entry) {return Math.min(entry.SheetWidth || 0, entry.SheetHeight || 0);}
      static #area(entry) {return (entry.SheetWidth || 0) * (entry.SheetHeight || 0);}

      /** $ per m² if the part carries a price, else null */
      static costPerM2(entry) {
            for(const key of NestSheetPicker.PRICE_KEYS) {
                  const raw = entry?.[key];
                  const value = typeof raw === "number" ? raw : parseFloat(String(raw ?? "").replace(/[^0-9.\-]/g, ""));
                  if(Number.isFinite(value) && value > 0) return value;
            }
            return null;
      }

      /** used when no price is known: Primer, then white, then black, then the rest */
      static #finishRank(entry) {
            const family = NestSheetPicker.finishFamily(entry);
            if(family === "primer") return 0;
            if(family === "white") return 1;
            if(family === "black") return 2;
            return 3;
      }

      /**
       * Sort order: stocked first, then cheaper per m² (or Primer < white < black < others when there's no price),
       * then the smaller sheet, then (optionally) the same finish as preferFinish, then the name.
       */
      static compare(a, b, options = {}) {
            if(!!a.IsStocked !== !!b.IsStocked) return a.IsStocked ? -1 : 1;
            const costA = NestSheetPicker.costPerM2(a), costB = NestSheetPicker.costPerM2(b);
            if(costA != null && costB != null && Math.abs(costA - costB) > 0.005) return costA - costB;
            const rankA = NestSheetPicker.#finishRank(a), rankB = NestSheetPicker.#finishRank(b);
            if(rankA !== rankB) return rankA - rankB;
            const areaA = NestSheetPicker.#area(a), areaB = NestSheetPicker.#area(b);
            if(areaA !== areaB) return areaA - areaB;
            if(options.preferFinish) {
                  const sameA = a.Finish === options.preferFinish, sameB = b.Finish === options.preferFinish;
                  if(sameA !== sameB) return sameA ? -1 : 1;
            }
            return String(a.Name).localeCompare(String(b.Name));
      }

      /**
       * Sheets of the same material and thickness as base.
       * @param {object} base predefined sheet part
       * @param {{finishFree?: boolean}} options finishFree: any finish will do (vinyl/paint covers it); otherwise same colour family
       */
      static candidates(base, options = {}) {
            if(!base) return [];
            const family = NestSheetPicker.finishFamily(base);
            return NestSheetPicker.#all().filter(p => {
                  if(!p.Name || !p.Name.includes(NestSheetPicker.SHEET_TAG)) return false;
                  if(p.Material !== base.Material || String(p.Thickness) !== String(base.Thickness)) return false;
                  if(!(p.SheetWidth > 0 && p.SheetHeight > 0)) return false;
                  if(options.finishFree) return true;
                  return NestSheetPicker.finishFamily(p) === family;
            });
      }

      /**
       * The standard sheet to nest on.
       * - Vinyl on: the cheapest stocked sheet of this material/thickness/size, any finish (ACM 3mm -> Primer 2440x1220).
       * - No vinyl: the same sheet, swapped for a stocked twin (same size and finish) if it's unstocked.
       * @returns {{entry: object, reason: string} | null} null = keep the current sheet
       */
      static baseSheet(currentName, options = {}) {
            const current = NestSheetPicker.entry(currentName);
            if(!current) return null;
            const sameSize = p => NestSheetPicker.#width(p) === NestSheetPicker.#width(current) && NestSheetPicker.#height(p) === NestSheetPicker.#height(current);
            let pool;
            let reason;
            if(options.vinyl) {
                  pool = NestSheetPicker.candidates(current, {finishFree: true}).filter(sameSize);
                  reason = "vinyl covers the finish";
            } else {
                  if(NestSheetPicker.isPrimer(current)) return null;
                  pool = NestSheetPicker.candidates(current).filter(p => sameSize(p) && p.Finish === current.Finish);
                  reason = "stocked";
            }
            if(!pool.length) return null;
            pool.sort((a, b) => NestSheetPicker.compare(a, b));
            const best = pool[0];
            if(best.Name === current.Name) return null;
            //only move off the chosen sheet when it's a real improvement
            if(NestSheetPicker.compare(best, current) >= 0) return null;
            return {entry: best, reason};
      }

      /**
       * A larger sheet for parts that don't fit the standard sheet.
       * @param {object[]} parts NestGeometry parts that are too big
       * @param {object} base predefined sheet part (the standard sheet)
       * @param {{finishFree?: boolean, rotation?: string, margin?: number}} options
       * @returns {object|null} predefined sheet part
       */
      static largerSheetFor(parts, base, options = {}) {
            if(!base || !parts?.length) return null;
            const baseArea = NestSheetPicker.#area(base);
            const margin = Number(options.margin) || 0;
            const pool = NestSheetPicker.candidates(base, {finishFree: !!options.finishFree}).filter(p => {
                  if(NestSheetPicker.#area(p) <= baseArea && NestSheetPicker.#width(p) <= NestSheetPicker.#width(base)) return false;
                  const usableW = NestSheetPicker.#width(p) - margin * 2, usableH = NestSheetPicker.#height(p) - margin * 2;
                  return parts.every(part => NestGeometry.fitsSheet(part, usableW, usableH, options.rotation));
            });
            if(!pool.length) return null;
            pool.sort((a, b) => NestSheetPicker.compare(a, b, {preferFinish: options.finishFree ? null : base.Finish}));
            return pool[0];
      }

      /** "ACM Primer/Primer 2440x1220 (stocked)" */
      static label(entry) {
            if(!entry) return "";
            return (entry.Material || "") + " " + (entry.Finish || "") + " " + NestSheetPicker.#width(entry) + "x" + NestSheetPicker.#height(entry) + (entry.IsStocked ? " (stocked)" : " (not stocked)");
      }
}
