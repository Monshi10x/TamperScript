/**
 * An A3 workshop PDF in the shop's style (its header and logo, tables, measures), for LightboxDrawings and BillboardDrawings to add their pages to.
 * Everything is in mm, from the top left of the page. Its members start with _ because only those two use them.
 */
class WorkshopPdf {
      static PAGE = {width: 420, height: 297, margin: 12, top: 30, bottom: 285};
      static BLACK = "#0d0d0d";
      static RED = "#ff2f1a";
      static DARK_RED = "#c11f0e";
      /** the shop's logo, from its proof template, on that header's black */
      static #LOGO = "data:image/png;base64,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";

      _pdf;
      /** {size, date, summary: [name, text][], contents: string[], ledCode?} and whatever its own pages need */
      _data;
      /** how far down the page the next thing goes */
      _y = 0;
      #product;
      /** page number -> its header, drawn at the end once the number of pages is known */
      #headers = new Map();
      #isFirst = true;

      constructor({jsPDF, data, product}) {
            this._pdf = new jsPDF({unit: "mm", format: "a3", orientation: "landscape", compress: true});
            this._pdf.setProperties({title: product + " workshop drawings " + data.size, author: "Signarama Springwood"});
            this._pdf.setLineJoin("round");
            this._data = data;
            this.#product = product;
      }

      save(name) {this._pdf.save(name);}

      // ----- pages -----

      _addPage(title, subtitle = "") {
            if(!this.#isFirst) this._pdf.addPage("a3", "landscape");
            this.#isFirst = false;
            const number = this._pdf.getNumberOfPages();
            this.#headers.set(number, {title, subtitle});
            this._pdf.outline.add(null, title + (subtitle ? " - " + subtitle : ""), {pageNumber: number});
            this._y = WorkshopPdf.PAGE.top;
      }

      _finishPages() {
            const pdf = this._pdf, {width, height, margin} = WorkshopPdf.PAGE, count = pdf.getNumberOfPages(), {size, date} = this._data;
            this.#headers.forEach(({title, subtitle}, number) => {
                  pdf.setPage(number);
                  this._polygon([[0, 0], [width, 0], [width, 17], [width / 2, 14], [0, 17]], {fill: WorkshopPdf.BLACK});
                  //the red fold under the black, as on the shop's proofs
                  this._polygon([[0, 17], [width / 2, 14], [width, 17], [width, 21], [width / 2, 18], [0, 21]], {fill: WorkshopPdf.RED});
                  this._polygon([[0, 21], [width * 0.24, 15.6], [width * 0.24, 19.5]], {fill: WorkshopPdf.DARK_RED});
                  this._polygon([[width, 21], [width * 0.76, 15.6], [width * 0.76, 19.5]], {fill: WorkshopPdf.DARK_RED});
                  pdf.addImage(WorkshopPdf.#LOGO, "PNG", 8, 1.6, 55, 12.4);
                  this._text(title, width / 2, 8, {size: 17, bold: true, colour: "#ffffff", align: "center"});
                  if(subtitle) this._text(subtitle, width / 2, 12.6, {size: 9, colour: "#e5e5e5", align: "center"});
                  this._text(this.#product + " " + size, width - margin, 6, {size: 10, bold: true, colour: "#ffffff", align: "right"});
                  this._text(date + "   Page " + number + " of " + count, width - margin, 11, {size: 9, colour: "#e5e5e5", align: "right"});
                  if(this._data.ledCode) this._text("LED code: " + this._data.ledCode, margin, height - 4.5, {size: 9, bold: true});
                  this._text("All sizes in mm. Seen from the front unless it says otherwise.", width - margin, height - 4.5, {size: 8, colour: "#6b6b6b", align: "right"});
            });
      }

      _coverPage(image, heading) {
            const {summary, contents} = this._data, {width, margin} = WorkshopPdf.PAGE;
            this._addPage("Workshop drawings", image.title);
            this._image(image, {x: margin, y: 30, w: 268, h: 205});
            const x = margin + 276, w = width - margin - x;
            this._y = 34;
            this._heading(heading, x);
            summary.forEach(([name, text]) => {
                  this._text(name, x, this._y, {size: 9, bold: true});
                  this._y += this._text(text, x + 32, this._y, {size: 9, width: w - 32}) + 1.6;
            });
            this._y += 4;
            this._heading("In this file", x);
            contents.forEach(text => {this._y += this._text(text, x, this._y, {size: 9, width: w}) + 1.2;});
            this._text(image.note, margin, 241, {size: 9, colour: "#555555"});
      }

      _imagePage(image) {
            const {width, margin} = WorkshopPdf.PAGE;
            this._addPage(image.title);
            this._image(image, {x: margin, y: 28, w: width - 2 * margin, h: 246});
            this._text(image.note, margin, 281, {size: 9, colour: "#555555"});
      }

      _image({url, width, height}, {x, y, w, h}) {
            const scale = Math.min(w / width, h / height);
            this._pdf.addImage(url, "JPEG", x + (w - width * scale) / 2, y + (h - height * scale) / 2, width * scale, height * scale);
      }

      // ----- drawing -----

      _f(value, places = 1) {return String(roundNumber(value, places));}

      _count(count, word) {return count + " " + word + (count === 1 ? "" : "s");}

      /** fits a rectangle of the box (mm, y up) into an area of the page (y down) */
      _frame({x, y, w, h}, {x1, x2, y1, y2}, isMirrored = false) {
            const scale = Math.min(w / (x2 - x1), h / (y2 - y1)), left = x + (w - (x2 - x1) * scale) / 2, top = y + (h - (y2 - y1) * scale) / 2;
            return {scale, isMirrored, X: (at) => left + (isMirrored ? x2 - at : at - x1) * scale, Y: (at) => top + (y2 - at) * scale};
      }

      _pageBox({X, Y}, {x1, x2, y1, y2}) {return {x: Math.min(X(x1), X(x2)), y: Y(y2), w: Math.abs(X(x2) - X(x1)), h: Y(y1) - Y(y2)};}

      _rect(frame, box, look) {
            const {x, y, w, h} = this._pageBox(frame, box);
            this._rectangle(x, y, w, h, look);
      }

      _style({fill, colour, width = 0.2}) {
            if(fill) this._pdf.setFillColor(fill);
            if(colour) {
                  this._pdf.setDrawColor(colour);
                  this._pdf.setLineWidth(width);
            }
            return fill && colour ? "FD" : fill ? "F" : "S";
      }

      _rectangle(x, y, w, h, look) {this._pdf.rect(x, y, w, h, this._style(look));}

      _circle([x, y], radius, look) {this._pdf.circle(x, y, radius, this._style(look));}

      _polygon(points, look) {this._pdf.lines(WorkshopPdf.#steps(points), ...points[0], [1, 1], this._style(look), true);}

      _path(points, look) {
            this._pdf.setLineCap("round");
            this._pdf.lines(WorkshopPdf.#steps(points), ...points[0], [1, 1], this._style(look), false);
            this._pdf.setLineCap("butt");
      }

      static #steps(points) {return points.slice(1).map(([x, y], i) => [x - points[i][0], y - points[i][1]]);}

      _line(from, to, {dash = null, ...look}) {
            this._style(look);
            if(dash) this._pdf.setLineDashPattern(dash, 0);
            this._pdf.line(...from, ...to);
            if(dash) this._pdf.setLineDashPattern([], 0);
      }

      _clipped({x, y, w, h}, draw) {
            const pdf = this._pdf;
            pdf.saveGraphicsState();
            pdf.rect(x, y, w, h, null);
            pdf.clip();
            pdf.discardPath();
            draw();
            pdf.restoreGraphicsState();
            pdf.setLineJoin("round");
      }

      /** @returns {number} how far down the page it goes, mm (one line's worth for text without a width) */
      _text(text, x, y, {size = 9, bold = false, colour = "#1a1a1a", align = "left", width = null, angle = 0} = {}) {
            const pdf = this._pdf;
            pdf.setFont("helvetica", bold ? "bold" : "normal");
            pdf.setFontSize(size);
            pdf.setTextColor(colour);
            const lines = Array.isArray(text) ? text : width ? pdf.splitTextToSize(String(text), width) : [String(text)];
            pdf.text(lines, x, y, {align, angle, lineHeightFactor: 1.18});
            return lines.length * size * 0.3528 * 1.18;
      }

      _heading(text, x = WorkshopPdf.PAGE.margin) {
            this._text(text, x, this._y + 3, {size: 13, bold: true});
            this._line([x, this._y + 5], [x + 30, this._y + 5], {colour: WorkshopPdf.RED, width: 0.8});
            this._y += 11;
      }

      /** a new page if there isn't this much left */
      _room(height, title) {if(this._y + height > WorkshopPdf.PAGE.bottom) this._addPage(title, "continued");}

      _table(columns, rows, title) {
            const pdf = this._pdf, {margin} = WorkshopPdf.PAGE, size = 9, line = size * 0.3528 * 1.18, total = columns.reduce((sum, column) => sum + column.width, 0);
            const cell = (text, column, x, y, look) => this._text(text, column.align === "right" ? x + column.width - 2 : x + 2, y, {size, align: column.align, ...look});
            const each = (draw) => columns.reduce((x, column, i) => {
                  draw(column, x, i);
                  return x + column.width;
            }, margin);
            const header = () => {
                  this._rectangle(margin, this._y, total, 7, {fill: WorkshopPdf.BLACK});
                  each((column, x) => cell(column.title, column, x, this._y + 4.8, {bold: true, colour: "#ffffff"}));
                  this._y += 7;
            };
            header();
            rows.forEach((row, index) => {
                  pdf.setFont("helvetica", "normal");
                  pdf.setFontSize(size);
                  const lines = row.map((text, i) => pdf.splitTextToSize(String(text), columns[i].width - 4)), height = Math.max(...lines.map(list => list.length)) * line + 2.6;
                  if(this._y + height > WorkshopPdf.PAGE.bottom) {
                        this._addPage(title, "continued");
                        header();
                  }
                  if(index % 2) this._rectangle(margin, this._y, total, height, {fill: "#f2f3f5"});
                  each((column, x, i) => cell(lines[i], column, x, this._y + 4.2, {bold: !i}));
                  this._y += height;
                  this._line([margin, this._y], [margin + total, this._y], {colour: "#d3d6da", width: 0.15});
            });
      }

      /** a measure between two points, level or upright, its text over the middle on white */
      _dimension([ax, ay], [bx, by], text, {bold = false} = {}) {
            const isLevel = Math.abs(ay - by) < 0.01, length = Math.hypot(bx - ax, by - ay), colour = "#444444";
            this._line([ax, ay], [bx, by], {colour, width: 0.2});
            [[ax, ay], [bx, by]].forEach(([x, y]) => {
                  this._line(isLevel ? [x, y - 1.6] : [x - 1.6, y], isLevel ? [x, y + 1.6] : [x + 1.6, y], {colour, width: 0.2});
                  this._line([x - 0.8, y + 0.8], [x + 0.8, y - 0.8], {colour, width: 0.35});
            });
            const size = bold ? 9.5 : 8;
            this._pdf.setFont("helvetica", bold ? "bold" : "normal");
            this._pdf.setFontSize(size);
            const wide = this._pdf.getTextWidth(text), isInside = wide + 4 < length, high = size * 0.3528;
            const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
            if(isInside) {
                  this._rectangle(...(isLevel ? [x - wide / 2 - 1, y - high / 2, wide + 2, high] : [x - high / 2, y - wide / 2 - 1, high, wide + 2]), {fill: "#ffffff"});
                  this._text(text, isLevel ? x - wide / 2 : x + high * 0.36, isLevel ? y + high * 0.36 : y + wide / 2, {size, bold, angle: isLevel ? 0 : 90});
            } else if(isLevel) this._text(text, x, y + 4.4, {size: 7, align: "center"});
            else this._text(text, x - 1.4, y + 0.9, {size: 7, align: "right"});
      }

      _tag(text, x, y, {fill, colour, size}) {
            this._pdf.setFont("helvetica", "bold");
            this._pdf.setFontSize(size);
            const w = this._pdf.getTextWidth(text) + 4, h = size * 0.3528 + 2.4;
            this._pdf.roundedRect(x - w / 2, y - h / 2, w, h, 1, 1, this._style({fill, colour, width: 0.4}));
            this._text(text, x, y + size * 0.3528 * 0.36, {size, bold: true, align: "center"});
      }

      /** a joint's key, white on black */
      _key(text, x, y, scale = 1) {
            const size = 6 * scale;
            this._pdf.setFont("helvetica", "bold");
            this._pdf.setFontSize(size);
            const w = this._pdf.getTextWidth(text) + 1.6 * scale, h = 3.2 * scale;
            this._pdf.roundedRect(x - w / 2, y - h / 2, w, h, h / 2.5, h / 2.5, this._style({fill: WorkshopPdf.BLACK, colour: "#ffffff", width: 0.2}));
            this._text(text, x, y + size * 0.3528 * 0.36, {size, bold: true, colour: "#ffffff", align: "center"});
      }
}
