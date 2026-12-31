// ==UserScript==
// @name         CoreBridge - Edit & re-attach quote PDF in Email Estimate
// @namespace    signarama-springwood
// @version      2.9.3
// @description  In the Email Estimate / Email Invoice window: replaces CoreBridge's fixed PDF with the white Signarama design as the window opens. Product summaries keep their own formatting (boxes, tables, lists, images, inline SVG). Figures are copied and checked; if anything is unclear, CoreBridge's own PDF stays attached. Also: number suffix, discount badge, preview, restore. Print Estimate, Print Invoice and Packing Slip open the same design.
// @match        https://sar10686.corebridge.net/SalesModule/Orders/Order.aspx*
// @require      https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js#sha256=0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f
// @require      https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js#sha256=d8df561b9fba98e24f2e5130e40948809281bbbc55a20c412359f1a0a5eb35a6
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/*
 HOW TO USE
 1. Open the estimate or invoice and click Email Estimate / Email Invoice as usual. Nothing else to press: the white
    design is made and attached in place of CoreBridge's PDF as the window opens (v2.1). Send waits until it's done.
 2. The "Quote PDF" panel beside the window says what was attached. Click Preview to check it, then Send.
    If anything in CoreBridge's PDF can't be read for certain, CoreBridge's own PDF stays attached and the panel says why.
 3. Optional: type a suffix in "Number suffix" (A, B, -2, REV1...) or change a tick, then click "Update PDF".
    Untick "White design" for CoreBridge's layout with the suffix and badge. "Restore original" puts CoreBridge's PDF back.
 PRINTING (v2.2): Print Estimate, Print Invoice and (v2.3) Packing Slip open the white design in a new tab, with Print, Download (INV-22170.pdf) and "CoreBridge's own PDF".
    If it can't be made, that tab shows CoreBridge's PDF and says why. Ctrl+click opens CoreBridge's PDF straight away.
 Notes: every figure is copied from the PDF that "Print Estimate" / "Print Invoice" makes, and the sums are checked.
 Nothing is changed in CoreBridge itself.
*/

// CoreBridge quote PDF editor core (no DOM). Works on the SSRS PDF that CoreBridge's Print/Email Estimate makes.
// It edits the page content streams directly, so replaced text is really gone (not just covered up).
//   inspect(bytes)            -> { number, discounts, greyLines }
//   edit(bytes, opts)         -> { bytes, report }   opts: { suffix, number, styleDiscount, removeGreyLine }
// Needs pdf-lib (global PDFLib in the browser, or pass it in).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.CBQuotePdfCore = factory;
})(typeof self !== 'undefined' ? self : this, function makeCore(PDFLib) {
  const { PDFDocument, PDFName, PDFArray, PDFRef, PDFNumber, rgb, StandardFonts, decodePDFRawStream } = PDFLib;

  const latin1 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
  const toBytes = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };

  function unescapeLit(s) {
    return s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (m, c) => {
      if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8) & 255);
      return { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }[c] || '';
    });
  }
  const escapeLit = (s) => s.replace(/[\\()]/g, (c) => '\\' + c);
  // SSRS writes some text with an Identity-encoded TrueType font as hex glyph ids. The glyphs follow the
  // standard Mac order, so id + 29 = ASCII for the printable range. Anything else reads as a space.
  const hexToText = (h) => { let s = ''; for (let i = 0; i + 3 < h.length; i += 4) { const g = parseInt(h.substr(i, 4), 16); s += g >= 3 && g <= 97 ? String.fromCharCode(g + 29) : ' '; } return s; };

  // ---- Fonts ----
  function fontTable(pdf, page) {
    const out = {};
    const res = page.node.Resources && page.node.Resources();
    const fd = res && res.lookup(PDFName.of('Font'));
    if (!fd) return out;
    fd.keys().forEach((k) => {
      const f = fd.lookup(k); const name = k.asString().slice(1);
      const base = f.lookup(PDFName.of('BaseFont')); const sub = f.lookup(PDFName.of('Subtype'));
      const first = f.lookup(PDFName.of('FirstChar')); const w = f.lookup(PDFName.of('Widths'));
      out[name] = {
        base: base ? base.asString().replace(/#20/g, ' ') : '',
        simple: !!w && String(sub) !== '/Type0',
        first: first ? first.asNumber() : 0,
        widths: w ? w.asArray().map((n) => (n.asNumber ? n.asNumber() : 0)) : [],
      };
    });
    return out;
  }
  function textWidth(font, str, size) {
    if (!font || !font.simple) return str.length * size * 0.55;
    let w = 0; for (const ch of str) { const c = ch.charCodeAt(0) - font.first; w += (font.widths[c] != null ? font.widths[c] : 500); }
    return (w * size) / 1000;
  }

  // ---- Content stream ----
  function getContent(pdf, page) {
    const c = page.node.get(PDFName.of('Contents'));
    const refs = c instanceof PDFArray ? c.asArray() : [c];
    return refs.map((r) => { const s = pdf.context.lookup(r); return latin1(decodePDFRawStream(s).decode()); }).join('\n');
  }
  function setContent(pdf, page, str) {
    const stream = pdf.context.flateStream(toBytes(str));
    page.node.set(PDFName.of('Contents'), pdf.context.register(stream));
  }

  // Walk q/Q, clip rectangles, text blocks and thin filled rectangles (strike-through lines).
  const TOK = /BT\s[\s\S]*?\sET|([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+re\s+W\s+n|([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+re\s+f\b|(^|\s)q(?=\s)|(^|\s)Q(?=\s|$)/g;
  function parse(str, fonts) {
    const runs = [], rects = [], stack = [null]; let m; TOK.lastIndex = 0;
    while ((m = TOK.exec(str))) {
      const t = m[0];
      if (t.startsWith('BT')) {
        const f = t.match(/\/(\S+)\s+([-\d.]+)\s+Tf/); const col = t.match(/([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg/);
        const td = t.match(/([-\d.]+)\s+([-\d.]+)\s+Td/);
        const lit = t.match(/\(((?:\\[\s\S]|[^\\)])*)\)\s*Tj/); const hex = !lit && t.match(/<([0-9a-fA-F\s]*)>\s*Tj/);
        if (!f || !td || (!lit && !hex) || /\bTJ\b|\bTm\b/.test(t)) continue;
        const font = fonts[f[1]]; const size = +f[2];
        const text = lit ? unescapeLit(lit[1]) : hexToText(hex[1].replace(/\s/g, ''));
        runs.push({ start: m.index, end: m.index + t.length, raw: t, font: f[1], fontInfo: font, size, x: +td[1], y: +td[2], text, hex: !lit,
          color: col ? [+col[1], +col[2], +col[3]] : [0, 0, 0], w: textWidth(lit ? font : null, text, size), clip: stack[stack.length - 1] });
      } else if (m[1] != null) { stack[stack.length - 1] = { x: +m[1], y: +m[2], w: +m[3], h: +m[4] }; }
      else if (m[5] != null) { rects.push({ start: m.index, end: m.index + t.length, x: +m[5], y: +m[6], w: +m[7], h: +m[8] }); }
      else if (/q$/.test(t)) stack.push(stack[stack.length - 1]);
      else if (/Q$/.test(t)) { if (stack.length > 1) stack.pop(); }
    }
    return { runs, rects };
  }

  function lines(runs) {
    const out = [];
    runs.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((r) => {
      let l = out.find((L) => Math.abs(L.y - r.y) < 0.6 && L.clip === r.clip);
      if (!l) { l = { y: r.y, clip: r.clip, runs: [] }; out.push(l); }
      l.runs.push(r);
    });
    out.forEach((l) => { l.runs.sort((a, b) => a.x - b.x); l.text = l.runs.map((r) => r.text).join('').replace(/ /g, ' '); });
    return out;
  }

  // "SPECIAL OFFER 15% OFF | Was $398.98 | Now $339.13 + GST (… ea) | You save $59.85"
  const DISC_RE = /^\s*(?:SPECIAL OFFER\s*)?(\S+%?\s*OFF)\s*\|?\s*Was\s*\$([\d,]+\.\d\d)\s*\|?\s*Now\s*\$([\d,]+\.\d\d)\s*\+\s*GST\s*(\([^)]*\))?\s*\|?\s*You save\s*\$([\d,]+\.\d\d)\s*$/i;
  const RULE_RE = /^\s*(?:_{20,}|={20,})\s*$/;
  const GREY_RE = /Product Discount/i;
  const NUM_RE = /^\s*((?:QT|INV|SO|EST|ORD)-?\d{3,})\s*$/i;

  async function load(bytes) {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const pages = pdf.getPages().map((page) => { const fonts = fontTable(pdf, page); const str = getContent(pdf, page); const p = parse(str, fonts); return { page, fonts, str, ...p, lines: lines(p.runs) }; });
    return { pdf, pages };
  }

  function findNumber(pages) {
    let best = null;
    pages.forEach((P) => P.runs.forEach((r) => { const m = r.text.match(NUM_RE); if (m && (!best || r.size > best.size)) best = { number: m[1], size: r.size }; }));
    return best && best.number;
  }

  function findDiscounts(P) {
    const out = [];
    P.lines.forEach((l) => {
      const m = l.text.match(DISC_RE); if (!m) return;
      const near = (dir) => P.lines.filter((o) => o !== l && RULE_RE.test(o.text) && (dir > 0 ? o.y > l.y : o.y < l.y) && Math.abs(o.y - l.y) < 40)
        .sort((a, b) => Math.abs(a.y - l.y) - Math.abs(b.y - l.y))[0];
      out.push({ line: l, above: near(1), below: near(-1), headline: m[1].replace(/\s+/g, ' ').toUpperCase(), was: m[2], now: m[3], each: m[4] || '', save: m[5] });
    });
    return out;
  }

  async function inspect(bytes) {
    const { pages } = await load(bytes);
    return {
      number: findNumber(pages),
      pages: pages.length,
      discounts: pages.reduce((n, P) => n + findDiscounts(P).length, 0),
      greyLines: pages.reduce((n, P) => n + P.lines.filter((l) => GREY_RE.test(l.text) && !DISC_RE.test(l.text)).length, 0),
      text: pages.map((P) => P.lines.map((l) => l.text)),
    };
  }

  // ---- Drawing helpers (pdf-lib, appended after the original content) ----
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const COL = { red: hex('#c00000'), green: hex('#0a7a2f'), grey: hex('#6f6f6f'), pink: hex('#fdeeee'), white: rgb(1, 1, 1) };
  function rounded(page, x, y, w, h, r, o) {
    r = Math.min(r, h / 2, w / 2);
    const p = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    page.drawSvgPath(p, Object.assign({ x, y: y + h }, o)); // svg y runs down from the given origin
  }

  // v1.1 badge: small, bottom-right of the product's text box, about 1/3 of its width and two text lines tall.
  // Left half: red with the discount (15% OFF / $40.00 OFF). Right half: "YOU SAVE" over the saving in green.
  function drawDiscount(page, d, F) {
    const l = d.line; const clip = l.clip || { x: 0, y: 0, w: page.getWidth(), h: page.getHeight() };
    const lineH = 12.3; // SSRS line pitch for 9pt text
    const W = Math.max(120, Math.min(clip.w / 3, 200)), H = lineH * 2;
    const x0 = clip.x + clip.w - W - 3;
    const bottomRule = d.below ? d.below.y - 2 : l.y - 4;
    const y0 = Math.max(clip.y + 1.5, Math.min(bottomRule, clip.y + 1.5 + 40));
    const half = W / 2, r = 4;
    // outline + right half (white), then the red left half with only its left corners rounded
    rounded(page, x0, y0, W, H, r, { color: COL.white, borderColor: COL.red, borderWidth: 0.8 });
    const p = `M ${r} 0 H ${half} V ${H} H ${r} A ${r} ${r} 0 0 1 0 ${H - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    page.drawSvgPath(p, { x: x0, y: y0 + H, color: COL.red });
    const fit = (font, text, max, size) => { while (size > 5 && font.widthOfTextAtSize(text, size) > max) size -= 0.25; return size; };
    const head = d.headline.replace(/\s+/g, ' ');
    const hs = fit(F.b, head, half - 8, 12);
    page.drawText(head, { x: x0 + (half - F.b.widthOfTextAtSize(head, hs)) / 2, y: y0 + H / 2 - hs * 0.36, size: hs, font: F.b, color: COL.white });
    const lab = 'YOU SAVE', ls = 6.5;
    const amt = '$' + d.save; const as = fit(F.b, amt, half - 8, 11);
    page.drawText(lab, { x: x0 + half + (half - F.r.widthOfTextAtSize(lab, ls)) / 2, y: y0 + H - 3 - ls * 0.75, size: ls, font: F.r, color: COL.grey });
    page.drawText(amt, { x: x0 + half + (half - F.b.widthOfTextAtSize(amt, as)) / 2, y: y0 + 4, size: as, font: F.b, color: COL.green });
  }

  async function edit(bytes, opts) {
    opts = Object.assign({ suffix: '', number: '', styleDiscount: true }, opts || {});
    if (opts.removeGreyLine == null) opts.removeGreyLine = !!opts.styleDiscount;
    const { pdf, pages } = await load(bytes);
    const report = { number: findNumber(pages), newNumber: null, numberRuns: 0, numberRedrawn: 0, discounts: 0, greyLines: 0 };
    const F = { r: await pdf.embedFont(StandardFonts.Helvetica), b: await pdf.embedFont(StandardFonts.HelveticaBold) };
    const number = opts.number || report.number; const suffix = (opts.suffix || '').trim();
    if (suffix && number) report.newNumber = number + suffix;

    // Characters each font can print = characters it already prints somewhere (the fonts are subsets).
    const glyphs = {};
    pages.forEach((P) => P.runs.forEach((r) => { if (!r.hex) { const k = r.fontInfo ? r.fontInfo.base : r.font; glyphs[k] = (glyphs[k] || '') + r.text; } }));

    for (const P of pages) {
      const cuts = []; // [start, end, replacement]
      const later = []; // drawing to do after the stream is replaced
      if (suffix && number) {
        const re = new RegExp('(?<![A-Za-z0-9])' + number.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '(?![A-Za-z0-9])');
        P.runs.filter((r) => !r.hex && re.test(r.text)).forEach((r) => {
          const text = r.text.replace(re, number + suffix);
          const dw = textWidth(r.fontInfo, text, r.size) - r.w;
          let x = r.x;
          if (r.clip) {
            const gl = r.x - r.clip.x, gr = r.clip.x + r.clip.w - (r.x + r.w);
            if (Math.abs(gl - gr) < 2) x -= dw / 2; else if (gr < gl) x -= dw;
          }
          const key = r.fontInfo ? r.fontInfo.base : r.font;
          const canPrint = [...suffix].every((ch) => (glyphs[key] || '').indexOf(ch) >= 0);
          if (canPrint) {
            const raw = r.raw.replace(/([-\d.]+)\s+([-\d.]+)\s+Td/, (+x.toFixed(3)) + ' ' + r.y + ' Td').replace(/\(((?:\\[\s\S]|[^\\)])*)\)\s*Tj/, '(' + escapeLit(text) + ') Tj');
            cuts.push([r.start, r.end, raw]);
          } else {
            cuts.push([r.start, r.end, '']);
            const font = /bold/i.test(r.fontInfo && r.fontInfo.base) ? F.b : F.r;
            const w = font.widthOfTextAtSize(text, r.size);
            let fx = r.x; if (r.clip) { const gl = r.x - r.clip.x, gr = r.clip.x + r.clip.w - (r.x + r.w); if (Math.abs(gl - gr) < 2) fx = r.x + r.w / 2 - w / 2; else if (gr < gl) fx = r.x + r.w - w; }
            later.push(() => P.page.drawText(text, { x: fx, y: r.y, size: r.size, font, color: rgb(...r.color) }));
            report.numberRedrawn++;
          }
          report.numberRuns++;
        });
      }
      if (opts.styleDiscount) {
        findDiscounts(P).forEach((d) => {
          const dropRuns = [...d.line.runs, ...(d.above ? d.above.runs : []), ...(d.below ? d.below.runs : [])];
          dropRuns.forEach((r) => cuts.push([r.start, r.end, '']));
          const x0 = d.line.runs[0].x, x1 = d.line.runs[d.line.runs.length - 1].x + 400;
          P.rects.filter((q) => Math.abs(q.h) < 1.5 && q.y >= d.line.y - 2 && q.y <= d.line.y + 12 && q.x >= x0 - 1 && q.x <= x1).forEach((q) => cuts.push([q.start, q.end, '']));
          later.push(() => drawDiscount(P.page, d, F));
          report.discounts++;
        });
      }
      if (opts.removeGreyLine) {
        P.lines.filter((l) => GREY_RE.test(l.text) && !DISC_RE.test(l.text)).forEach((l) => {
          l.runs.forEach((r) => cuts.push([r.start, r.end, '']));
          report.greyLines++;
        });
      }
      if (!cuts.length && !later.length) continue;
      cuts.sort((a, b) => b[0] - a[0]);
      let s = P.str; let lastStart = Infinity;
      cuts.forEach(([a, b, rep]) => { if (b > lastStart) return; s = s.slice(0, a) + rep + s.slice(b); lastStart = a; });
      setContent(pdf, P.page, s);
      later.forEach((fn) => fn());
    }
    const out = await pdf.save({ useObjectStreams: false });
    return { bytes: out, report };
  }

  return { inspect, edit, _internal: { parse, lines, hexToText, DISC_RE } };
});

// ===== White quote design (v2) =====
// read(bytes)  -> the quote's contents, read from CoreBridge's own (SSRS) PDF. Throws if anything is unclear.
// build(quote) -> a new PDF in the white design. Throws if any word of the quote didn't make it onto the page.
// Nothing here guesses a price: figures are copied as printed, and the sums are checked before anything is drawn.
function CBWhiteQuote(PDFLib, fontkit, ASSETS) {
  const { PDFDocument, PDFName, PDFArray, PDFRawStream, PDFDict, StandardFonts, rgb, decodePDFRawStream } = PDFLib, P = PDFLib, rich = typeof document === 'undefined' ? null : CBRichHtml(ASSETS);
  class Unreadable extends Error {}
  const fail = (m) => { throw new Unreadable(m); };
  const WIN = { 128: '€', 130: '‚', 132: '„', 133: '…', 139: '‹', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—', 153: '™', 155: '›' };
  const bytesToStr = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return s; };
  const streamText = (s) => bytesToStr(s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents());

  // ---------- reading: fonts ----------
  function parseCMap(src) {
    const map = {}; const uni = (h) => { let s = ''; for (let i = 0; i + 3 < h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return s; };
    (src.match(/beginbfchar[\s\S]*?endbfchar/g) || []).forEach((b) => { for (const m of b.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) map[parseInt(m[1], 16)] = uni(m[2]); });
    (src.match(/beginbfrange[\s\S]*?endbfrange/g) || []).forEach((b) => {
      for (const m of b.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f]+)>|\[([^\]]*)\])/gi)) {
        const a = parseInt(m[1], 16), z = parseInt(m[2], 16);
        if (m[3]) { const base = uni(m[3]); for (let c = a; c <= z && c - a < 65536; c++) map[c] = base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + c - a); }
        else [...m[4].matchAll(/<([0-9a-f]+)>/gi)].forEach((x, i) => { map[a + i] = uni(x[1]); });
      }
    });
    return map;
  }
  function readFonts(resources) {
    const out = {}; const fd = resources && resources.lookup(PDFName.of('Font')); if (!fd) return out;
    fd.keys().forEach((k) => {
      const f = fd.lookup(k); const get = (d, n) => d && d.lookup(PDFName.of(n)); const num = (n, d) => (n && n.asNumber ? n.asNumber() : d);
      const base = get(f, 'BaseFont'); const type0 = String(get(f, 'Subtype')) === '/Type0'; const cm = get(f, 'ToUnicode');
      const font = { name: base ? String(base) : '', type0, map: cm ? parseCMap(streamText(cm)) : null, widths: {}, dw: type0 ? 1000 : 500 };
      font.bold = /bold|black|heavy/i.test(font.name);
      if (type0) {
        const df = get(f, 'DescendantFonts').lookup(0); font.dw = num(get(df, 'DW'), 1000); const W = get(df, 'W');
        if (W) for (let i = 0; i < W.size();) { const c = W.lookup(i).asNumber(), n = W.lookup(i + 1);
          if (n instanceof PDFArray) { for (let j = 0; j < n.size(); j++) font.widths[c + j] = n.lookup(j).asNumber(); i += 2; }
          else { for (let j = c; j <= n.asNumber(); j++) font.widths[j] = W.lookup(i + 2).asNumber(); i += 3; } }
      } else { const w = get(f, 'Widths'), first = num(get(f, 'FirstChar'), 0); if (w) for (let i = 0; i < w.size(); i++) font.widths[first + i] = num(w.lookup(i), 0); }
      out[String(k).slice(1)] = font;
    });
    return out;
  }
  function decode(font, raw, size) {
    if (!font) fail('part of the text uses a font it could not look up');
    let t = '', w = 0, first = 0, open = true;
    for (let i = 0; i < raw.length; i += font.type0 ? 2 : 1) {
      const c = font.type0 ? (raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1) : raw.charCodeAt(i);
      let ch = font.map && font.map[c];
      if (ch == null) ch = font.type0 ? (c >= 3 && c <= 97 ? String.fromCharCode(c + 29) : '\ufffd') : WIN[c] || String.fromCharCode(c); // SSRS glyph ids: +29 = ASCII
      t += ch; if (/\s/.test(ch) && t.trim()) open = false; w += font.widths[c] != null ? font.widths[c] : font.dw; if (open) first = w;
    }
    return { text: t.replace(/\u00a0/g, ' '), w: (w * size) / 1000, first: (first * size) / 1000 };
  }

  // ---------- reading: page content ----------
  const TOKEN = /%[^\r\n]*|\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|<<|>>|<[0-9a-fA-F\s]*>|\[|\]|\/[^\s()<>[\]{}/%]*|[^\s()<>[\]{}/%]+/g;
  const unesc = (s) => s.replace(/\\(\r\n|[\s\S][0-7]{0,2})/g, (m, c) => {
    if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8) & 255);
    const r = c.slice(1); c = c[0]; return ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '\n': '', '\r': '' }[c] ?? c) + r; });
  const unhex = (h) => { h = h.replace(/[<>\s]/g, ''); if (h.length % 2) h += '0'; let s = ''; for (let i = 0; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.substr(i, 2), 16)); return s; };
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  function readRuns(str, fonts, resources) {
    const runs = []; let g = { m: [1, 0, 0, 1, 0, 0], clip: null, color: [0, 0, 0], font: null, size: 0, tl: 0, tc: 0, tw: 0 }; const stack = [];
    let tm = g.m, lm = g.m, ops = [], arr = null, rect = null;
    const show = (raw) => {
      const d = decode(g.font, raw, g.size), M = mul(tm, g.m), k = Math.hypot(M[2], M[3]) || 1, w = d.w + g.tc * d.text.length + g.tw * (d.text.split(' ').length - 1);
      if (d.text.trim()) { if (Math.abs(M[1]) > 0.01) fail('some text is rotated'); runs.push({ x: M[4], y: M[5], w: w * M[0], first: d.first * M[0], size: g.size * k, text: d.text, bold: g.font.bold, color: g.color, clip: g.clip }); }
      tm = mul([1, 0, 0, 1, w, 0], tm);
    };
    const move = (x, y) => { lm = mul([1, 0, 0, 1, x, y], lm); tm = lm; };
    const N = (n) => ops.slice(-n).map(Number);
    str = str.replace(/\bBI\s[\s\S]*?\sEI\b/g, ' ');
    for (const [t] of str.matchAll(TOKEN)) {
      if (t[0] === '%') continue;
      if (t === '[') { arr = []; continue; } if (t === ']') { ops.push(arr || []); arr = null; continue; }
      if (/^[(</]/.test(t) || /^[-+.\d]+$/.test(t)) { (arr || ops).push(t); continue; }
      const s = (o) => (o[0] === '(' ? unesc(o.slice(1, -1)) : unhex(o)), last = ops[ops.length - 1];
      switch (t) {
        case 'q': stack.push({ ...g }); break;
        case 'Q': if (stack.length) g = stack.pop(); break;
        case 'cm': g.m = mul(N(6), g.m); break;
        case 're': { const [x, y, w, h] = N(4), a = mul([1, 0, 0, 1, x, y], g.m); rect = { x: a[4], y: a[5], w: w * g.m[0], h: h * g.m[3] }; break; }
        case 'W': case 'W*': if (rect) g.clip = rect; break;
        case 'BT': tm = lm = [1, 0, 0, 1, 0, 0]; break;
        case 'Tf': g.font = fonts[ops[ops.length - 2].slice(1)]; g.size = +last; break;
        case 'TL': g.tl = +last; break; case 'Tc': g.tc = +last; break; case 'Tw': g.tw = +last; break;
        case 'Td': move(...N(2)); break; case 'TD': g.tl = -last; move(...N(2)); break;
        case 'Tm': tm = lm = N(6); break; case 'T*': move(0, -g.tl); break;
        case 'Tj': show(s(last)); break; case "'": case '"': move(0, -g.tl); show(s(last)); break;
        case 'TJ': last.forEach((o) => { if (/^[(<]/.test(o)) show(s(o)); else tm = mul([1, 0, 0, 1, (-o / 1000) * g.size, 0], tm); }); break;
        case 'rg': g.color = N(3); break; case 'g': g.color = [+last, +last, +last]; break;
        case 'k': { const [c, m, y, k] = N(4); g.color = [c, m, y].map((v) => (1 - v) * (1 - k)); break; }
        case 'Do': { const xo = resources.lookup(PDFName.of('XObject')), o = xo && xo.lookup(PDFName.of(last.slice(1))); if (o && String(o.dict.lookup(PDFName.of('Subtype'))) === '/Form' && /\bT[jJ]\b/.test(streamText(o))) fail('some text is inside a drawing'); break; }
      }
      ops = [];
    }
    return runs;
  }
  // runs on the same height -> one line; joined left to right, with a space wherever there's a gap
  function toLines(runs) {
    const out = [];
    runs.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((r) => { let l = out.find((o) => Math.abs(o.y - r.y) < Math.min(2.5, r.size * 0.3)); if (!l) out.push((l = { y: r.y, runs: [] })); l.runs.push(r); });
    out.forEach((l) => { l.runs.sort((a, b) => a.x - b.x); finish(l); });
    return out;
  }
  function finish(l) {
    let end = null; l.segs = [];
    l.runs.forEach((r) => {
      const prev = l.segs[l.segs.length - 1]; let t = r.text;
      if (prev && !/\s$/.test(prev.t) && !/^\s/.test(t) && r.x - end > r.size * 0.16) t = ' ' + t;
      l.segs.push({ t, bold: r.bold, color: r.color }); end = r.x + r.w;
    });
    l.text = l.segs.map((s) => s.t).join('').replace(/\s+/g, ' ').trim(); l.x = l.runs[0].x; l.end = end; l.size = Math.max(...l.runs.map((r) => r.size)); l.clip = l.runs[0].clip;
  }
  // SSRS breaks long lines itself. A line is a continuation when its first word wouldn't have fitted on the line before.
  function unwrap(lines, width) {
    const out = []; let prev = null;
    const pitch = Math.min(...lines.slice(1).map((l, i) => lines[i].y - l.y).filter((d) => d > 4), Infinity);
    lines.forEach((l) => {
      const right = prev && (prev.clip && prev.clip.w < width * 1.3 && prev.clip.w > 40 ? Math.min(prev.clip.x + prev.clip.w, prev.x0 + width) : prev.x0 + width);
      const wFirst = l.runs[0].first, gap = prev ? prev.y - l.y : 0;
      const para = prev && gap > Math.max(pitch, l.size) * 1.45;
      if (prev && !para && prev.end + l.size * 0.25 + wFirst > right - 6 && !/^[•\-–*]\s/.test(l.text)) { const o = out[out.length - 1]; o.segs.push({ t: ' ', bold: false, color: [0, 0, 0] }, ...l.segs); o.text += ' ' + l.text; }
      else out.push({ segs: l.segs.slice(), text: l.text, gap: !!para });
      prev = { y: l.y, end: l.end, x0: prev && !para ? Math.min(prev.x0, l.x) : l.x, clip: l.clip };
    });
    return out;
  }

  // ---------- reading: the quote or invoice ----------
  const MONEY = /^\(?-?\$?\(?-?[\d,]+\.\d{2,4}\)?$/, QTY = /^[\d,]+(\.\d+)?$/;
  const val = (t) => { const n = parseFloat(t.replace(/[^\d.]/g, '')); return /^\(|-/.test(t) ? -n : n; };
  const NUMBER = /^(?:QT|EST|INV)-?\d{3,}\S*$/i;
  const DISC = /^(?:SPECIAL OFFER\s*)?(\S+%?\s*OFF)\s*\|?\s*Was\s*\$([\d,]+\.\d\d).*?You save\s*\$([\d,]+\.\d\d)\s*$/i, GREY = /Product Discount/i, RULE = /^[\s_=]{12,}$/;
  const isRule = (t) => RULE.test(t);

  // ---------- reading: a product's description, offer and sum, then the totals ----------
  function describe(q, it, ls) {
    it.desc = [];
    ls.forEach((l) => {
      const d = l.text.match(DISC), g = !d && GREY.test(l.text) && l.text.match(/(?:\(?\s*([\d.]+)\s*%\s*\)?)?\s*\$\s*([\d,]+\.\d\d)\s*$/);
      if (d) it.offer = { head: d[1].toUpperCase().replace(/\s+/g, ' '), save: '$' + d[3] };
      else if (g) { if (!it.offer) it.offer = { head: g[1] ? +g[1] + '% OFF' : '$' + g[2] + ' OFF', save: '$' + g[2] }; }
      else it.desc.push(l);
    });
    q.source.push(it.name, ...it.desc.map((l) => l.text));
    [it.figs, ...it.options].forEach((f) => { q.source.push(f.qty, f.unit, f.amt); const n = val(f.qty); if (Math.abs(n * val(f.unit) - val(f.amt)) > 0.006 * n + 0.011) fail('product ' + it.no + ': ' + f.qty + ' x ' + f.unit + ' does not make ' + f.amt); });
  }
  function addUp(q) {
    // --- totals must add up
    const find = (re) => q.totals.find((t) => re.test(t.label)); const sub = find(/^sub ?total$/i), grand = find(/^(grand )?total( \(?inc.*)?$/i);
    if (!sub || !grand) fail('the Subtotal and Grand Total were not found');
    const si = q.totals.indexOf(sub), gi = q.totals.indexOf(grand); const before = q.totals.slice(0, si), mid = q.totals.slice(si + 1, gi);
    const sum = q.items.reduce((s, it) => s + val(it.figs.amt), 0) + before.reduce((s, t) => s + val(t.amt), 0);
    if (Math.abs(sum - val(sub.amt)) > 0.011 * q.items.length + 0.001) fail('the products add up to $' + sum.toFixed(2) + ' but the Subtotal says ' + sub.amt);
    const all = val(sub.amt) + mid.reduce((s, t) => s + val(t.amt), 0);
    if (gi < si || Math.abs(all - val(grand.amt)) > 0.021) fail('the Subtotal and taxes do not make the Grand Total');
    q.grand = grand; q.above = q.totals.slice(0, gi); q.below = q.totals.slice(gi + 1); q.deposit = q.below.find((t) => /deposit/i.test(t.label));
    q.totals.forEach((t) => q.source.push(t.amt));
  }

  // ---------- reading: CoreBridge's reports Estimate_v2_en_US and Invoice_v2_en_US (the same layout) ----------
  // Every cell of these reports is drawn inside its own clip box, so each piece of text is placed by its box, not by guessing.
  // They also hold text nobody can see: a second UNIT PRICE column (white figures under a heading in the heading's
  // own grey, always the same as the visible price) and "PO Number:" when there isn't one. That is left out.
  const near = (a, b, t = 4) => Math.abs(a - b) < t, white = (r) => Math.min(...r.color) > 0.97, txt = (rs) => rs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
  const cell = (rs) => { const l = { y: rs[0].y, runs: rs.slice().sort((a, b) => a.x - b.x) }; finish(l); return l; };
  const odd = (r) => fail('there is text in an unexpected place: "' + r.text.trim().slice(0, 50) + '"');
  // the offer line and the rules round it stand alone: they're as wide as the box, so they'd look like one wrapped paragraph
  const flow = (ls, w) => { const out = []; let part = []; const flush = () => { if (part.length) out.push(...unwrap(part, w)); part = []; }; ls.forEach((l) => { if (isRule(l.text) || /^[_\s]+$/.test(l.text)) flush(); /* a rule, or the end of one that wrapped */ else if (DISC.test(l.text) || GREY.test(l.text)) { flush(); part = [l]; flush(); } else part.push(l); }); flush(); return out; };
  // what a customer type's payment terms mean to the customer (Tristan, 29 Dec 2026)
  const TERMS = { 'cash customer': '50% Deposit | 50% Before Install or Supply' };

  // the text above the table: labels with their values, each person's email and phones, and anything else as "Label: value"
  function readHead(q, top, num, title) {
    // one entry per box and line; a box holding "Label:" is followed by its value in the same box or the next one along
    const cells = []; toLines(top.filter((r) => r !== num && !title.includes(r))).forEach((l) => { const by = []; l.runs.forEach((r) => { const c = by.find((o) => near(o.clip.x, r.clip.x, 1) && near(o.clip.w, r.clip.w, 1)); if (c) c.rs.push(r); else by.push({ clip: r.clip, rs: [r] }); }); by.sort((a, b) => a.clip.x - b.clip.x).forEach((c) => cells.push(Object.assign(cell(c.rs), { box: c.clip, line: l }))); });
    const fields = [], inBox = (c, b) => b && near(c.box.x, b.x, 1) && near(c.box.w, b.w, 1);
    cells.filter((c) => c.text).forEach((c) => {
      const value = fields.slice().reverse().find((f) => inBox(c, f.valueBox)); // the next line of an address, or the value beside a label
      if (value) { const f = fields.find((o) => o.line === c.line && inBox(c, o.valueBox) && o.open); (f || value).v.push(c.text); if (f) f.open = false; return; }
      const m = c.text.match(/^([a-z][a-z .\/#()-]{1,30}):\s*(.*)$/i);
      if (m) {
        const next = m[2] ? null : cells.find((o) => o.line === c.line && o.box.x > c.box.x + c.box.w - 6 && o.box.x < c.box.x + c.box.w + 12);
        fields.push({ label: m[1].trim(), v: m[2] ? [m[2]] : [], line: c.line, y: c.y, box: c.box, valueBox: next && next.box, open: true }); return;
      }
      const same = fields.slice().reverse().find((f) => inBox(c, f.box) && f.v.length); if (same) { same.v.push(c.text); return; } // a value that wrapped
      if (c.box.x + c.box.w < num.clip.x && c.y > num.y - 40) return; // the shop's own address, beside the logo
      odd(c.runs[0]);
    });
    // Email and phones belong to the person above them in the same column
    const PERSON = /^(e-?mail|(work|cell|home|mobile|main|office)?\s*(phone|mobile|cell|fax)|phone|fax|mobile)$/i, KEY = [['date', /^created date$/i], ['terms', /^payment terms$/i], ['desc', /^(order )?description$/i], ['bill', /^(bill|invoice) to$/i],
      ['ship', /^(pick ?up( at| from)?|ship(ping)?( to| address)?|deliver(y|ed)?( to| at| address)?|install(ation)?( to| at| address)?)$/i], ['req', /^((ordered|requested) by|order contact)$/i], ['sales', /^sales ?person$/i], ['po', /^po ?(number|#|no\.?)$/i]];
    fields.forEach((f) => {
      const k = KEY.find(([, re]) => re.test(f.label));
      if (k) { if (q.head[k[0]]) fail('"' + f.label + '" is there twice'); q.head[k[0]] = { label: f.label, v: f.v, f }; return; }
      if (PERSON.test(f.label)) { const p = ['req', 'sales'].map((n) => q.head[n]).filter((o) => o && near(o.f.box.x, f.box.x) && o.f.y > f.y).sort((a, b) => a.f.y - b.f.y)[0]; if (!p) fail('"' + f.label + '" is not under a name'); f.v.forEach((t) => { if (!p.v.includes(t)) p.v.push(t); }); return; }
      if (/^abn$/i.test(f.label) && f.v.join('').replace(/\D/g, '') === ASSETS.shop.abn.replace(/\D/g, '')) return; // printed with the payment details
      if (f.v.length) q.extra.push(f.label + ': ' + f.v.join(' '));
    });
    // the country goes on the suburb's line
    ['bill', 'ship'].forEach((k) => { const v = q.head[k] && q.head[k].v, n = v ? v.findIndex((t, i) => i > 1 && /^([A-Z]{2}|Australia)$/.test(t)) : -1; if (n > 0) v.splice(n - 1, 2, v[n - 1] + ', ' + v[n]); });
    if (q.head.terms) q.head.terms.v = q.head.terms.v.map((t) => TERMS[t.trim().toLowerCase()] || t);
  }
  function readPages(pages) {
    pages = pages.map((runs) => runs.filter((r) => !white(r)));
    if (pages.flat().some((r) => !r.clip)) fail('the layout has changed (text outside its box)');
    const headLine = toLines(pages[0]).find((l) => /^qty$/i.test(txt(l.runs.filter((r) => /qty/i.test(r.text)))) && l.runs.some((r) => /^amount$/i.test(r.text.trim())));
    if (!headLine) fail('the product table (QTY, UNIT PRICE, AMOUNT) was not found on page 1');
    const headCells = headLine.runs.filter((r) => Math.min(...r.color) < 0.6), H = (re, what) => { const f = headCells.filter((r) => re.test(r.text.trim())); if (f.length !== 1) fail('the ' + what + ' column was not clear'); return f[0].clip; };
    const X = { no: H(/^no\.?$/i, 'NO.'), name: H(/^product summary$/i, 'Product Summary'), qty: H(/^qty$/i, 'QTY'), unit: H(/^unit price$/i, 'UNIT PRICE'), amt: H(/^amount$/i, 'AMOUNT') };
    if (headCells.length !== 5) fail('the product table has a column this script does not know');
    const q = { kind: 'quote', items: [], totals: [], notes: [], terms: [], head: {}, extra: [], source: [], valid: null };

    // --- the heading of page 1
    const top = pages[0].filter((r) => r.y > headLine.y + 3);
    const num = top.filter((r) => NUMBER.test(r.text.trim())).sort((a, b) => b.size - a.size)[0]; if (!num) fail('the quote or invoice number was not found'); q.number = num.text.trim();
    const inv = /^INV/i.test(q.number); if (inv) q.kind = 'invoice';
    const title = top.filter((r) => r.size > num.size && near(r.clip.x, num.clip.x)); q.heading = title.length ? txt(title) : ''; if (!q.heading) fail('the heading was not found');
    readHead(q, top, num, title);
    const one = (k) => (q.head[k] ? q.head[k].v.join(' ') : '');
    q.date = one('date'); q.payTerms = one('terms'); q.title = one('desc'); q.po = one('po');
    if (!/\d{1,2}[\/\- ]\w+[\/\- ]\d{2,4}/.test(q.date)) fail('the created date was not found');
    if (!q.head.bill || !q.head.bill.v.length) fail('the Bill To details were not found');
    Object.values(q.head).forEach((o) => q.source.push(...o.v)); q.source.push(q.number, ...(inv ? [q.heading] : []), ...q.extra);

    // --- products, totals, notes and terms: which box is each run in?
    const tail = { notes: [], terms: [] }; let item = null, descW = 0;
    pages.forEach((runs, pi) => {
      const part = { no: [], name: [], qty: [], unit: [], amt: [], desc: [], label: [], sum: [], notes: [], terms: [], opts: [], grey: [], sign: [] };
      toLines(runs.filter((r) => r.y < 45)).forEach((l) => { const t = l.text.replace(/\s+/g, ' '); if (!/^(Generated On: [\d\/]+ [\d:]+ ?[AP]M )?Page \d+ of \d+$/i.test(t)) fail('the page footer was not clear: "' + t.slice(0, 60) + '"'); });
      runs.filter((r) => r.y >= 45 && (pi || r.y < headLine.y - 3)).forEach((r) => {
        const c = r.clip, end = c.x + c.w, fig = ['qty', 'unit', 'amt'].find((k) => near(c.x, X[k].x) && near(c.w, X[k].w, 6));
        const k = fig || (near(c.x, X.no.x) && near(c.w, X.no.w, 6) ? 'no' : near(c.x, X.name.x) && end < X.qty.x + 2 ? 'name' : c.x > X.name.x + 6 && c.x < X.name.x + 40 && c.w > 300 && end < X.amt.x + 2 ? 'desc'
          : c.x < X.name.x - 10 && c.w > 500 ? 'terms' : c.x < X.name.x - 10 && c.w > 280 && end < X.unit.x ? 'notes' : near(c.x, 371, 8) && near(c.w, 106, 12) ? 'label' : near(c.x, 480, 8) && near(c.w, 95, 12) ? 'sum'
          : near(c.x, X.unit.x - 88, 6) && near(c.w, 118, 12) ? 'opts' : near(c.x, X.unit.x - 88, 6) && near(c.w, 228, 12) ? 'grey' : /^(signature|date):$/i.test(r.text.trim()) && c.w < 80 ? 'sign' : null);
        if (!k) odd(r); part[k].push(r);
      });
      // a product's row: its number's box is as tall as the row, so a name that wraps above and below the number is still in it
      const rows = []; part.no.forEach((r) => rows.push({ no: r.text.trim(), lo: r.clip.y, hi: r.clip.y + r.clip.h, name: [], qty: [], unit: [], amt: [] })); rows.sort((a, b) => b.hi - a.hi);
      ['name', 'qty', 'unit', 'amt'].forEach((k) => part[k].forEach((r) => { const w = rows.find((o) => r.y > o.lo - 1 && r.y < o.hi + 1); if (!w) fail('this is not beside a product number: "' + r.text.trim().slice(0, 50) + '"'); w[k].push(r); }));
      const made = rows.map((w) => {
        const figs = { qty: txt(w.qty), unit: txt(w.unit), amt: txt(w.amt) }; if (!/^\d+$/.test(w.no)) fail('a product number was not clear: "' + w.no + '"');
        if (!w.name.length) fail('product ' + w.no + ' has no name');
        if (!QTY.test(figs.qty) || !MONEY.test(figs.unit) || !MONEY.test(figs.amt)) fail('the figures of product ' + w.no + ' were not clear: ' + [figs.qty, figs.unit, figs.amt].join(' / '));
        const name = toLines(w.name).reduce((s, l) => s + (!s || /-$/.test(s) ? '' : ' ') + l.text, '');
        return { no: w.no, name, figs, lines: [], options: [], hi: w.hi };
      });
      const lines = toLines(part.desc).filter((l) => l.text), before = item; let n = 0;
      const until = (y) => { while (n < made.length && made[n].hi > y) { item = made[n++]; q.items.push(item); } };
      lines.forEach((l) => { until(l.y); if (!item) fail('there is text above the first product: "' + l.text.slice(0, 50) + '"'); item.lines.push(l); descW = Math.max(descW, l.clip.w); });
      // under the description: OTHER QTY OPTIONS ("x5 @ $339.13 = $1,695.64") and CoreBridge's grey discount line
      const owner = (l) => { const o = made.filter((m) => m.hi > l.y).pop() || (made.length ? before : item); if (!o) fail('this is not under a product: "' + l.text.slice(0, 50) + '"'); return o; };
      toLines(part.opts).forEach((l) => { if (/^other qty options:?$/i.test(l.text)) return; const m = l.text.match(/^x ?([\d,]+) ?@ ?(\$[\d,.]+) ?= ?(\$[\d,.]+)$/i); if (!m || !MONEY.test(m[2]) || !MONEY.test(m[3])) fail('this quantity option was not clear: "' + l.text.slice(0, 50) + '"'); owner(l).options.push({ qty: m[1], unit: m[2], amt: m[3] }); });
      toLines(part.grey).forEach((l) => { if (!GREY.test(l.text)) fail('this line was not clear: "' + l.text.slice(0, 50) + '"'); owner(l).lines.push(l); });
      until(-Infinity); if (part.sign.length) q.sign = true;
      if ((q.totals.length || tail.notes.length || tail.terms.length) && (part.no.length || part.desc.length)) fail('there are products after the totals');
      toLines([...part.label, ...part.sum]).forEach((l) => { const lab = txt(l.runs.filter((r) => part.label.includes(r))).replace(/\s*:$/, ''), amt = txt(l.runs.filter((r) => part.sum.includes(r))); if (!lab || !MONEY.test(amt)) fail('this line of the totals was not clear: "' + l.text.slice(0, 60) + '"'); q.totals.push({ label: lab, amt }); });
      ['notes', 'terms'].forEach((k) => tail[k].push(...toLines(part[k]).filter((l) => l.text)));
    });
    if (!q.items.length) fail('no products were found');
    q.items.forEach((it, i) => { if (+it.no !== i + 1) fail('product ' + (i + 1) + ' is missing or out of order'); describe(q, it, flow(it.lines, descW)); });
    addUp(q);

    // --- payment notes and terms
    const S = ASSETS.shop, digits = (t) => t.replace(/\D/g, ''), blocks = (ls) => (ls.length ? unwrap(ls, Math.max(...ls.map((l) => l.end)) - Math.min(...ls.map((l) => l.x)) + 6) : []).filter((l) => !isRule(l.text));
    // no longer printed (Tristan, 29 Dec 2026): cards aren't accepted any more, and who owns the signage until it's paid for
    const GONE = [/^we (also )?accept\b.*\b(visa|mastercard|amex|credit cards?)\b/i, /^all signage remains the property of signarama springwood until full payment is received\.?$/i, /^payments? by credit cards? incurs? an? [\d.]+% surcharge\.?$/i];
    const gone = (l) => GONE.some((re) => re.test(l.text));
    q.notes = blocks(tail.notes).filter((l) => !gone(l)); const abnLine = (l) => /^ABN\b/i.test(l.text) && digits(l.text).startsWith(digits(S.abn)) && l.text.includes(S.payee);
    // the payment steps take the place of exactly these lines, and only when the details match; every other line is kept word for word
    const has = { bsb: false, acc: false, abn: false, mail: false };
    q.payNotes = q.notes.filter((l) => {
      const t = l.text;
      if (/^BSB\D*[\d -]+$/i.test(t) && digits(t) === S.bsb) return !(has.bsb = true);
      if (/^(ACC|Account)\D*[\d -]+$/i.test(t) && digits(t) === S.account) return !(has.acc = true);
      if (abnLine(l)) return !(has.abn = true);
      if (/^Please email (or fax )?confirmation of payment to:/i.test(t)) { if (t.includes(S.email)) has.mail = true; return false; }
      if (t === S.email) return !(has.mail = true);
      const days = !inv && t.match(/^(?:this )?quot(?:e|ation) (?:is |remains )?valid for (?:a period of )?(?:[a-z-]+ )?\(?(\d+)\)? days from the date shown\.?$/i); if (days) { q.valid = days[1]; return false; } // the design prints this itself
      return !/^EFT payments can be made to:$/i.test(t);
    });
    q.bankOk = has.bsb && has.acc && has.abn && has.mail; if (!q.bankOk) q.valid = null; // then the notes are printed whole if (q.payNotes.length) q.payNotes[0].gap = false;
    q.source.push(...(q.bankOk ? q.payNotes : q.notes).map((l) => l.text));
    q.terms = blocks(tail.terms).filter((l) => !abnLine(l) && !gone(l)); if (!q.terms.length) fail('the terms were not found'); q.source.push(...q.terms.map((l) => l.text));
    return q;
  }

  // ---------- reading: the packing slip (report AddressPackingSlip) ----------
  // Same boxes idea, but there are no product numbers: a product is one row of boxes, its name is the first line of its text, and a
  // row that runs over the page is drawn on both pages, with the quantity only where the row's middle is.
  function readSlip(pages) {
    pages = pages.map((runs) => runs.filter((r) => !white(r)));
    if (pages.flat().some((r) => !r.clip)) fail('the layout has changed (text outside its box)');
    const headLine = toLines(pages[0]).find((l) => l.runs.length === 2 && /^description$/i.test(l.runs[0].text.trim()) && /^quantity$/i.test(l.runs[1].text.trim())); if (!headLine) fail('the product table (Description, Quantity) was not found on page 1');
    const D = headLine.runs[0].clip, Q = headLine.runs[1].clip, q = { kind: 'slip', items: [], totals: [], notes: [], terms: [], head: {}, extra: [], source: [], valid: null };
    const top = pages[0].filter((r) => r.y > headLine.y + 3), num = top.filter((r) => NUMBER.test(r.text.trim())).sort((a, b) => b.size - a.size)[0]; if (!num) fail('the order number was not found'); q.number = num.text.trim();
    const title = top.filter((r) => r.size > num.size && near(r.clip.x, num.clip.x)); q.heading = txt(title); if (!q.heading) fail('the heading was not found');
    readHead(q, top, num, title);
    q.title = q.head.desc ? q.head.desc.v.join(' ') : ''; q.po = q.head.po ? q.head.po.v.join(' ') : ''; if (!q.head.bill || !q.head.bill.v.length) fail('the Bill To details were not found');
    Object.values(q.head).forEach((o) => q.source.push(...o.v)); q.source.push(q.number, ...q.extra);
    const repeat = pages[0].filter((r) => r.clip.y >= num.clip.y - 2), pageTop = num.clip.y; let last = null;
    pages.forEach((runs, pi) => {
      const rows = [];
      toLines(runs.filter((r) => r.y < 60 && r.clip.y < 60 && !near(r.clip.x, D.x, 1) || (r.y < 60 && r.clip.w > D.w + 20))).forEach((l) => {
        const m = l.text.match(/^(\d{1,2}\/\d{1,2}\/\d{4}) [\d:]+ ?[AP]M$/i); if (m) { q.date = m[1]; return; }
        if (!/^Printed Name:[\s_]*Signature:[\s_]*Date:[\s_]*$/i.test(l.text)) fail('the page footer was not clear: "' + l.text.slice(0, 60) + '"');
      });
      runs.forEach((r) => {
        const c = r.clip, isDesc = near(c.x, D.x) && near(c.w, D.w, 6), isQty = near(c.x, Q.x) && near(c.w, Q.w, 6);
        if (r.y < 60 && !isDesc && !isQty) return; // the footer, read above
        if (!pi && r.y >= headLine.y - 3) return;
        if (!isDesc && !isQty) { if (pi && repeat.some((o) => o.text === r.text && near(o.x, r.x, 2) && near(o.y, r.y, 2))) return; odd(r); }
        let w = rows.find((o) => near(o.lo, c.y, 1.5) && near(o.hi, c.y + c.h, 1.5)); if (!w) rows.push((w = { lo: c.y, hi: c.y + c.h, desc: [], qty: [] })); w[isDesc ? 'desc' : 'qty'].push(r);
      });
      rows.sort((a, b) => b.hi - a.hi).forEach((w, i) => {
        const goesOn = pi > 0 && !i && w.hi > pageTop + 2; if (goesOn && (!last || last.lo > 80)) fail('a product that runs onto page ' + (pi + 1) + ' was not clear');
        if (!goesOn) q.items.push({ lines: [], options: [], figs: { qty: '' } });
        const it = q.items[q.items.length - 1], n = txt(w.qty); it.lines.push(...toLines(w.desc).filter((l) => l.text));
        if (n) { if (!QTY.test(n) || (it.figs.qty && it.figs.qty !== n)) fail('this quantity was not clear: "' + n.slice(0, 20) + '"'); it.figs.qty = n; }
        last = w;
      });
    });
    if (!q.items.length) fail('no products were found');
    q.items.forEach((it, i) => {
      it.no = String(i + 1); // the report has no numbers. addHtml gives them the invoice's own when a product isn't on the slip
      const ls = flow(it.lines, D.w); if (!ls.length) fail('a product has no name'); it.name = ls[0].text; if (!it.figs.qty) fail('the quantity of "' + it.name.slice(0, 40) + '" was not found');
      it.desc = ls.slice(1).filter((l) => !DISC.test(l.text) && !GREY.test(l.text)); // no prices on a packing slip
      q.source.push(it.name, it.figs.qty, ...it.desc.map((l) => l.text));
    });
    return q;
  }

  async function read(bytes) {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const pages = pdf.getPages().map((p) => {
      const res = p.node.Resources(), c = p.node.Contents(); const list = c instanceof PDFArray ? c.asArray().map((r) => pdf.context.lookup(r)) : [c];
      return readRuns(list.map(streamText).join('\n'), readFonts(res), res);
    });
    if (!pages.flat().length) fail('there is no readable text in the PDF');
    if (pages.flat().some((r) => r.text.includes('\ufffd') && r.text.replace(/\ufffd/g, '').trim())) fail('some characters could not be read');
    // a lone unknown sign is a bullet, and so are the round and square ones of nested lists, which the font doesn't have
    pages.flat().forEach((r) => { r.text = r.text.replace(/[◦▪■○]/g, '•'); });
    pages.flat().forEach((r) => { if (/^\s*\ufffd+\s*$/.test(r.text)) r.text = '• '; });

    return pages[0].some((r) => r.size > 18 && /^packing slip$/i.test(r.text.trim())) ? readSlip(pages) : readPages(pages);
  }

  // ---------- drawing ----------
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const C = { red: hex('#ce1026'), pink: hex('#fff0f1'), pinkEdge: hex('#ffd9dd'), ink: hex('#19191b'), text: hex('#454549'), muted: hex('#5c5c61'), grey: hex('#a9a9ae'), line: hex('#d9d9dc'), field: hex('#f5f5f6'), dark: hex('#343437'), white: rgb(1, 1, 1), black: rgb(0, 0, 0),
    redSide: hex('#8c0a19'), redEdge: hex('#b00d20'), item: hex('#f1f1f3'), itemEdge: hex('#d2d2d7'), itemSide: hex('#aeaeb6'), soft: hex('#e4e4e8'), shadow: hex('#1c1f2b') };
  const W = 595.28, HT = 841.89, L = 26, R = W - 26, FOOT = HT - 34, GAP = 9;
  // The raised look (Tristan, 31 Dec 2026). How thick the solid edges under things are, and the space before each product
  const DEEP = { banner: 4, bar: 2.6, item: 3 }, BETWEEN = 11;

  async function build(q, opts) {
    opts = Object.assign({ suffix: '', badge: true, now: new Date() }, opts);
    const inv = q.kind === 'invoice', slip = q.kind === 'slip', heading = inv || slip ? q.heading.toUpperCase() : 'QUOTATION', number = q.number + (opts.suffix || ''), pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
    pdf.setTitle(number + (slip ? ' Packing Slip' : '')); /* also the file's name when it's printed to a PDF */ pdf.setAuthor(ASSETS.shop.name);
    const F = {}; for (const w of [500, 700, 800]) F[w] = await pdf.embedFont(ASSETS['m' + w], { subset: true });
    const helv = await pdf.embedFont(StandardFonts.HelveticaBold), LG = ASSETS.logo; // red vector logo
    const has = new Set(F[500].getCharacterSet()), hasH = new Set(helv.getCharacterSet()); const drawn = [], later = []; let pg = null, y = 0;
    const parts = (t, w) => { const o = []; for (const ch of t) { const c = ch.codePointAt(0), f = has.has(c) ? F[w] : hasH.has(c) ? helv : fail('the character "' + ch + '" cannot be printed'); const p = o[o.length - 1]; if (p && p.f === f) p.t += ch; else o.push({ t: ch, f }); } return o; };
    const width = (t, s, w = 500) => parts(t, w).reduce((n, p) => n + p.f.widthOfTextAtSize(p.t, s), 0);
    const put = (page, t, x, top, s, { w = 500, c = C.text, align = 'left' } = {}) => { if (align === 'right') x -= width(t, s, w); if (align === 'center') x -= width(t, s, w) / 2; parts(t, w).forEach((p) => { page.drawText(p.t, { x, y: HT - top - s, size: s, font: p.f, color: c }); x += p.f.widthOfTextAtSize(p.t, s); }); };
    const text = (t, x, top, s, o) => { t = String(t); drawn.push(t); put(pg, t, x, top, s, o); };
    // A soft shadow: the shape's outline, drawn wider and wider and nearly clear each time. It's all shapes, no pictures, so it stays sharp and small
    const shade = (path, x, top, { dy = 3, dark = 0.2, c = C.shadow } = {}) => { const n = 16, at = { x, y: HT - top - dy }; pg.drawSvgPath(path, { ...at, color: c, opacity: dark / 2 }); for (let i = 1; i <= n; i++) pg.drawSvgPath(path, { ...at, borderColor: c, borderWidth: 11 * Math.pow(i / n, 1.5), borderOpacity: dark / n }); };
    // a solid edge under a shape, as if it were thick, with its shadow: the shape again, a little lower each time. bw = the width of the shape's own line, which is half
    // outside it, so the edge needs it too or their corners don't meet. whole = the edge as one shape, for a slanted side that steps would leave ragged
    const raise = (path, x, top, deep, c, { bw = 0, whole = null, ...shadow } = {}) => { shade(path, x, top + deep, { dy: 0.4, ...shadow }); if (whole) return pg.drawSvgPath(whole, { x, y: HT - top, color: c }); for (let d = deep; d > 0; d -= 0.3) pg.drawSvgPath(path, { x, y: HT - top - d, color: c, ...(bw ? { borderColor: c, borderWidth: bw } : {}) }); };
    // lift: true = a soft shadow under it. deep = the thickness of a solid edge under it, in the colour side
    const box = (x, top, w, h, r, { fill, edge = null, bw = 0.75, lift = false, deep = 0, side = null } = {}) => { const k = r * 0.5523, p = `M ${r} 0 H ${w - r} C ${w - r + k} 0 ${w} ${r - k} ${w} ${r} V ${h - r} C ${w} ${h - r + k} ${w - r + k} ${h} ${w - r} ${h} H ${r} C ${r - k} ${h} 0 ${h - r + k} 0 ${h - r} V ${r} C 0 ${r - k} ${r - k} 0 ${r} 0 Z`; if (deep) raise(p, x, top, deep, side, { dark: 0.34, c: side }); else if (lift) { shade(p, x, top); edge = C.soft; } pg.drawSvgPath(p, { x, y: HT - top, color: fill, borderColor: edge || undefined, borderWidth: edge ? bw : 0 }); };
    const rule = (x1, x2, top, c = C.line, t = 0.75) => pg.drawLine({ start: { x: x1, y: HT - top }, end: { x: x2, y: HT - top }, thickness: t, color: c });
    const icon = (name, x, top, size, c) => ASSETS.icons[name].forEach((d) => pg.drawSvgPath(d, { x, y: HT - top, scale: size / 24, borderColor: c, borderWidth: 1.8, borderLineCap: 1 }));
    const fit = (t, max, s, w, min = 6) => { while (s > min && width(t, s, w) > max) s -= 0.25; return s; };
    // styled wrapping: -> lines of [{t, w, c}]. A word too long for the column is cut, but counted whole
    const wrap = (segs, max, s, base = 500) => {
      const words = []; let glue = false;
      segs.forEach((g) => g.t.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) { glue = false; return; } const grey = Math.max(...g.color) - Math.min(...g.color) < 0.12; const p = { t, w: g.bold ? Math.max(700, base) : base, c: grey ? null : rgb(...g.color) }; if (glue) words[words.length - 1].push(p); else words.push([p]); glue = true; }));
      const sp = width(' ', s, base) || s * 0.28, out = [[]]; let x = 0;
      words.forEach((wd) => { let ww = wd.reduce((n, p) => n + width(p.t, s, p.w), 0); drawn.push(wd.map((p) => p.t).join(''));
        if (ww > max) { const cut = []; wd.forEach((p) => { for (const ch of p.t) { const l = cut[cut.length - 1]; if (l && l.reduce((n, o) => n + width(o.t, s, o.w), 0) + width(ch, s, p.w) <= max) { const e = l[l.length - 1]; if (e.w === p.w && e.c === p.c) e.t += ch; else l.push({ ...p, t: ch }); } else cut.push([{ ...p, t: ch }]); } }); cut.forEach((l) => { if (out[out.length - 1].length) out.push([]); out[out.length - 1].push(...l); }); x = max; return; }
        if (x && x + sp + ww > max) { out.push([]); x = 0; } if (x) { out[out.length - 1].push({ t: ' ', w: base, sp }); x += sp; } out[out.length - 1].push(...wd); x += ww; });
      return out;
    };
    const plain = (t) => [{ t, bold: false, color: [0, 0, 0] }];
    const lineOut = (l, x, top, s, c = C.text) => l.forEach((p) => { if (p.sp) { x += p.sp; return; } put(pg, p.t, x, top, s, { w: p.w, c: p.c || c }); x += width(p.t, s, p.w); });

    // --- summaries laid out from their HTML (see CBRichHtml). Anything that goes wrong there leaves that product as plain text
    const canPrint = (t) => [...t].every((ch) => { const c = ch.codePointAt(0); return has.has(c) || hasH.has(c) || /[\s\u200b-\u200d\u2060\ufeff\u00ad]/.test(ch); }), notes = [], pics = new Map();
    for (const it of q.items) {
      it.rich = null; if (it.plainWhy) notes.push('Product ' + (it.no || it.name) + ' is plain text: ' + it.plainWhy); if (!it.html || !rich) continue;
      try {
        const isInfo = /^\??\s*other information\b/i.test(it.name), badge = it.offer && opts.badge ? 90 : 0;
        const x = await rich.layout(it.html, isInfo ? { narrow: R - L - 20, full: R - L - 20, printable: canPrint } : { narrow: 300, full: (slip ? 450 : 490) - badge, printable: canPrint });
        for (const o of x.ops) if (o.t === 'img') { if (!pics.has(o.data)) { const b = rich.bytesOf(o.data); pics.set(o.data, o.png ? await pdf.embedPng(b) : await pdf.embedJpg(b)); } o.pic = pics.get(o.data); }
        const tall = Math.max(...x.cuts.map((c, i) => (i ? c - x.cuts[i - 1] : 0))) * x.k; if (tall > 580) { if (tall > 2300) throw new Error('something in its summary is too tall for a page'); x.k *= 580 / tall; } // one thing taller than a page is made smaller
        it.rich = x; [...new Set(x.warn)].forEach((w) => notes.push('Product ' + (it.no || it.name) + ': ' + w));
      } catch (e) { console.warn('[CB email PDF] rich summary', e); notes.push('Product ' + (it.no || it.name) + ' is plain text: ' + e.message); }
    }
    // draws the part of a layout between a and b (its own px) with its top left corner at left, top
    const drawRich = (X, a, b, left, top) => {
      const k = X.k, xx = (v) => left + v * k, yy = (v) => HT - (top + (v - a) * k), col = (c) => rgb(c[0], c[1], c[2]), op = (...o) => pg.pushOperators(...o), fillOp = (n) => P.PDFOperator.of(n), gs = new Map();
      const alpha = (v) => { v = Math.max(0, Math.min(1, Math.round(v * 100) / 100)); if (!gs.has(v)) gs.set(v, pg.node.newExtGState('CBA', pdf.context.obj({ Type: 'ExtGState', ca: v, CA: v }))); return P.setGraphicsState(gs.get(v)); };
      const rr = (x, y, w, h, q4) => { // a rounded box, clockwise from the top left. y is the top, in the layout's px
        const c = 0.4477, [tl, tr, br, bl] = q4.map((v) => Math.max(0, v)), M = (m, n) => P.moveTo(xx(m), yy(n)), l = (m, n) => P.lineTo(xx(m), yy(n)), cv = (m1, n1, m2, n2, m, n) => P.appendBezierCurve(xx(m1), yy(n1), xx(m2), yy(n2), xx(m), yy(n)), x2 = x + w, y2 = y + h;
        return [M(x + tl, y), l(x2 - tr, y), ...(tr ? [cv(x2 - tr * c, y, x2, y + tr * c, x2, y + tr)] : []), l(x2, y2 - br), ...(br ? [cv(x2, y2 - br * c, x2 - br * c, y2, x2 - br, y2)] : []), l(x + bl, y2), ...(bl ? [cv(x + bl * c, y2, x, y2 - bl * c, x, y2 - bl)] : []), l(x, y + tl), ...(tl ? [cv(x, y + tl * c, x + tl * c, y, x + tl, y)] : []), P.closePath()];
      };
      const clipTo = (c) => op(...rr(c.x, c.y, c.w, c.h, [0, 0, 0, 0]), P.clip(), P.endPath());
      const box = (o) => {
        const [t, r, u, l] = o.b.map((x) => (x.c[3] ? x.w : 0)), inner = [o.x + l, o.y + t, o.w - l - r, o.h - t - u, [o.rad[0] - Math.max(t, l), o.rad[1] - Math.max(t, r), o.rad[2] - Math.max(u, r), o.rad[3] - Math.max(u, l)]];
        if (o.bg[3]) op(P.pushGraphicsState(), alpha(o.bg[3] * o.op), P.setFillingRgbColor(...o.bg.slice(0, 3)), ...rr(o.x, o.y, o.w, o.h, o.rad), P.fill(), P.popGraphicsState());
        const same = o.b.every((x) => x.w === o.b[0].w && x.style === o.b[0].style && x.c.join() === o.b[0].c.join()), f = o.b[0], dashed = (x) => /^(dashed|dotted)$/.test(x.style), dash = (x) => [P.setLineWidth(x.w * k), P.setStrokingRgbColor(...x.c.slice(0, 3)), P.setDashPattern((x.style === 'dotted' ? [x.w, x.w] : [x.w * 3, x.w * 2]).map((v) => v * k), 0)];
        if (!(t || r || u || l)) return; op(P.pushGraphicsState(), alpha(o.op * Math.max(...o.b.filter((x) => x.w).map((x) => x.c[3]))));
        if (same && dashed(f)) op(...dash(f), ...rr(o.x + f.w / 2, o.y + f.w / 2, o.w - f.w, o.h - f.w, o.rad.map((v) => (v ? v - f.w / 2 : 0))), P.stroke());
        else if (same) op(P.setFillingRgbColor(...f.c.slice(0, 3)), ...rr(o.x, o.y, o.w, o.h, o.rad), ...rr(...inner), fillOp('f*'));
        else {
          op(...rr(o.x, o.y, o.w, o.h, o.rad), ...rr(...inner), P.clipEvenOdd(), P.endPath()); const x2 = o.x + o.w, y2 = o.y + o.h, m = Math.min(o.w, o.h) / 2;
          // each side is cut off from the next along the line that joins the outer corner to the inner one, as a browser does
          const inn = (sx, sy, wx, wy, rad) => { const n = Math.max(wx, wy, 0.01), z = Math.min(m, Math.max(n, rad)) / n; return [(sx ? x2 : o.x) + (sx ? -1 : 1) * wx * z, (sy ? y2 : o.y) + (sy ? -1 : 1) * wy * z]; };
          const TL = inn(0, 0, l, t, o.rad[0]), TR = inn(1, 0, r, t, o.rad[1]), BR = inn(1, 1, r, u, o.rad[2]), BL = inn(0, 1, l, u, o.rad[3]), at = [[[o.x, o.y], [x2, o.y], TR, TL], [[x2, o.y], [x2, y2], BR, TR], [[x2, y2], [o.x, y2], BL, BR], [[o.x, y2], [o.x, o.y], TL, BL]];
          [0, 1, 2, 3].forEach((i) => { const e = o.b[i]; if (!e.w || !e.c[3]) return; if (dashed(e)) { const h = e.w / 2, [p1, p2] = [[[o.x, o.y + h], [x2, o.y + h]], [[x2 - h, o.y], [x2 - h, y2]], [[o.x, y2 - h], [x2, y2 - h]], [[o.x + h, o.y], [o.x + h, y2]]][i]; op(...dash(e), P.moveTo(xx(p1[0]), yy(p1[1])), P.lineTo(xx(p2[0]), yy(p2[1])), P.stroke()); return; }
            op(P.setFillingRgbColor(...e.c.slice(0, 3)), ...at[i].map(([m1, n1], j) => (j ? P.lineTo : P.moveTo)(xx(m1), yy(n1))), P.closePath(), P.fill()); });
        }
        op(P.popGraphicsState());
      };
      op(P.pushGraphicsState()); clipTo({ x: -60, y: a, w: (R - L) / k + 120, h: b - a });
      X.ops.forEach((o) => {
        if (o.y1 <= a || o.y0 >= b || (o.solid && ((o.y0 + o.y1) / 2 < a || (o.y0 + o.y1) / 2 >= b))) return;
        if (o.t === 'box') return box(o);
        if (o.t === 'line') { op(P.pushGraphicsState(), alpha(o.op * o.c[3]), P.setStrokingRgbColor(...o.c.slice(0, 3)), P.setLineWidth(o.th * k), P.moveTo(xx(o.x1), yy(o.y)), P.lineTo(xx(o.x2), yy(o.y)), P.stroke(), P.popGraphicsState()); return; }
        if (o.t === 'link') { const ref = pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [xx(o.x), yy(o.y + o.h), xx(o.x + o.w), yy(o.y)], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: P.PDFString.of(o.url.replace(/[()\\]/g, encodeURIComponent)) } })); pg.node.addAnnot(ref); return; }
        op(P.pushGraphicsState()); if (o.clip) clipTo(o.clip);
        if (o.t === 'img') { if (o.rad) op(...rr(o.x, o.y, o.w, o.h, [o.rad, o.rad, o.rad, o.rad]), P.clip(), P.endPath()); pg.drawImage(o.pic, { x: xx(o.x), y: yy(o.y + o.h), width: o.w * k, height: o.h * k, opacity: o.op }); }
        if (o.t === 'text') {
          const size = o.size * k, one = (t, x) => { let px = xx(x); parts(t, o.weight).forEach((p) => { pg.drawText(p.t, { x: px, y: yy(o.base), size, font: p.f, color: col(o.c), opacity: o.op * o.c[3], ...(o.ital ? { ySkew: P.degrees(10) } : {}) }); px += p.f.widthOfTextAtSize(p.t, size); }); };
          if (o.words.length > 1 && Math.abs(width(o.s, size, o.weight) - o.w * k) > 0.6) o.words.forEach((w) => one(w.s, w.x)); else one(o.s, o.x);
        }
        if (o.t === 'path') {
          const m = o.m; op(P.concatTransformationMatrix(m[0] * k, -m[1] * k, m[2] * k, -m[3] * k, xx(m[4]), yy(m[5])), P.concatTransformationMatrix(1, 0, 0, -1, 0, 0), P.setLineJoin(o.join));
          pg.drawSvgPath(o.d, { x: 0, y: 0, ...(o.fill ? { color: col(o.fill), opacity: o.fo * o.fill[3] } : {}), ...(o.stroke ? { borderColor: col(o.stroke), borderWidth: o.sw, borderOpacity: o.so * o.stroke[3], borderLineCap: o.cap, ...(o.dash.length ? { borderDashArray: o.dash } : {}) } : {}) });
          if (o.eo) { const l = pg.getContentStream().operators, i = l.length - 2; l[i] = fillOp(o.stroke ? 'B*' : 'f*'); }
        }
        op(P.popGraphicsState());
      });
      op(P.popGraphicsState());
    };
    // the last place a layout can be cut within a height, or null when hardly anything would fit
    const cutAt = (X, from, room) => { const c = X.cuts.filter((v) => v > from + 1 && (v - from) * X.k <= room); return c.length && (c[c.length - 1] - from) * X.k > 24 ? c[c.length - 1] : null; };

    const newPage = (first) => {
      pg = pdf.addPage([W, HT]); { const k = 150 / LG.w; pg.drawSvgPath(LG.d, { x: L - LG.x * k, y: HT - 11.5 + LG.y * k, scale: k, color: C.red }); } rule(0, W, 56);
      if (first) { put(pg, slip ? 'DATE PRINTED' : 'CREATED DATE', R, 14, 7, { c: C.muted, align: 'right' }); text(q.date, R, 23, 13, { w: 700, c: C.ink, align: 'right' }); y = 67; }
      else { text(number, R, 21, 12, { w: 700, c: C.red, align: 'right' }); y = 70; }
      rule(0, W, FOOT);
      const p = pg, n = pdf.getPageCount(); later.push((count) => { const keep = pg; pg = p; const d = opts.now, two = (v) => String(v).padStart(2, '0'); put(p, 'Generated ' + two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + (d.getHours() % 12 || 12) + ':' + two(d.getMinutes()) + (d.getHours() < 12 ? ' AM' : ' PM'), L, FOOT + 12, 7.5, { c: C.muted }); box(R - 62, FOOT + 7, 62, 20, 10, { fill: C.dark }); put(p, 'Page ' + n + '/' + count, R - 31, FOOT + 12.5, 7.5, { w: 700, c: C.white, align: 'center' }); pg = keep; });
    };
    const LIMIT = FOOT - 10;

    // --- page 1: banner and cards
    newPage(true);
    { const band = 'M -4 0 H 531 L 494 73 H -4 Z', bw = 1.1, o = bw / 2, D = DEEP.banner, at = (v) => 531 + o * Math.hypot(37, 73) / 73 - v * 37 / 73; /* at(v): the outside of the line down its slanted side, v below the top */ /* its left end is off the page. A line between the two reds runs round the face (user rule: a little darker than the face, lighter than the edge under it) */ raise(band, 0, y, DEEP.banner, C.redSide, { bw, whole: `M -4 0 H 500 L ${at(-o)} ${-o} V ${D - o} L ${at(73 + o)} ${73 + o + D} H -4 Z` }); pg.drawSvgPath(band, { x: 0, y: HT - y, color: C.red, borderColor: C.redEdge, borderWidth: bw }); }
    const s1 = fit(heading + number, 420, 32, 800, 14); put(pg, heading, L, y + 5, s1, { w: 800, c: C.white }); if (inv) drawn.push(q.heading); text(number, L + width(heading, s1, 800) + 26, y + 5, s1, { w: 800, c: C.white });
    if (q.title) { const t = wrap(plain(q.title), 455, fit(q.title, 455, 12.5, 700, 8), 700)[0].length ? q.title : ''; text(t, L, y + 47, fit(t, 455, 12.5, 700, 5), { w: 700, c: C.white }); }
    y += 83 + DEEP.banner;
    const cw = (R - L - GAP) / 2, V = (k) => (q.head[k] ? q.head[k].v : []);
    const phones = (v) => { const o = []; v.forEach((t) => { const ph = /^[\d\s()+-]{8,}$/.test(t); if (ph && o.length && o[o.length - 1].ph) o[o.length - 1].t += ' / ' + t; else o.push({ t, ph }); }); return o.map((p) => p.t); };
    const bill = V('bill').slice(), req = V('req'); if (req.length && (inv || slip)) { const ph = (t) => /^[\d\s()+-]{8,}$/.test(t); bill.push(...[req.filter((t) => !ph(t)).join(' | '), req.filter(ph).join(' / ')].filter(Boolean)); } else if (req.length) bill.push(req.join(' | '));
    const cards = [['card', 'PAYMENT TERMS', [...(q.payTerms || '-').split(/\s*\|\s*/).filter(Boolean), ...(q.extra || [])], true], ['user', 'SALESPERSON', phones(V('sales')), true], ['doc', 'BILL TO', [...bill, ...((inv || slip) && !q.po ? [] : ['PO number: ' + (q.po || '__________')])]], ['pin', (q.head.ship ? q.head.ship.label : 'Pickup at').toUpperCase(), V('ship')]];
    if (slip) { cards.splice(0, 2); cards[0][2].push(...q.extra); }
    for (let i = 0; i < cards.length; i += 2) {
      const set = cards.slice(i, i + 2).map(([ic, title, v, big]) => ({ ic, title, rows: v.flatMap((t, n) => { const s = big && !n ? fit(t, cw - 58, 10.5, 700, 9) : 8.3; return wrap(plain(t), cw - 58, s, big && !n ? 700 : 500).map((l) => ({ l, s, c: big && !n ? C.ink : C.text })); }) }));
      const h = Math.max(...set.map((c) => 27 + c.rows.reduce((n, r) => n + r.s * 1.42, 0)), 45);
      set.forEach((c, n) => { const x = L + n * (cw + GAP); box(x, y, cw, h, 8, { fill: C.white, lift: true }); box(x + 10, y + 8, 28, 28, 6, { fill: C.field, edge: C.line }); icon(c.ic, x + 16.5, y + 14.5, 15, C.dark); put(pg, c.title, x + 48, y + 8, 7.5, { w: 700, c: C.muted }); let t = y + 19; c.rows.forEach((r) => { lineOut(r.l, x + 48, t, r.s, r.c); t += r.s * 1.42; }); });
      y += h + GAP;
    }
    y += 1;

    // --- payment and totals, above the products (Tristan, 29 Dec 2026)
    if (!slip) {
    const lw = cw, rw = cw, rx = L + lw + GAP, shop = ASSETS.shop; let pay;
    // a step's lines are text, or a row of pills: [[label, value], ...]
    const lineH = (s) => (Array.isArray(s) ? 20 : 10.8), stepsH = (steps) => steps.reduce((n, [, ...b]) => n + 15 + b.reduce((m, s) => m + lineH(s), 0), 0);
    const pills = (list, x, top) => list.forEach(([k, v]) => { const kw = width(k, 7, 700), pw = kw + width(v, 8.8, 700) + 21; box(x, top + 2, pw, 16, 8, { fill: C.pink, edge: C.pinkEdge }); put(pg, k, x + 8, top + 6.2, 7, { w: 700, c: C.red }); put(pg, v, x + 13 + kw, top + 5, 8.8, { w: 700, c: C.ink }); x += pw + 5; });
    const drawSteps = (steps, t) => { steps.forEach(([a, ...b], i) => { box(L + 11, t - 1.5, 14, 14, 7, { fill: C.field, edge: C.line }); put(pg, String(i + 1), L + 18, t + 0.8, 7.5, { w: 700, c: C.dark, align: 'center' }); put(pg, a, L + 33, t, 8.3, { w: 700, c: C.ink }); t += 11; b.forEach((s) => { if (Array.isArray(s)) pills(s, L + 33, t); else put(pg, s, L + 33, t, 7.9); t += lineH(s); }); t += 4; }); return t; };
    if (q.bankOk) { // the payment steps, cash, then any other payment line word for word. The ABN is at the end of the terms
      const more = q.payNotes.flatMap((n) => wrap(n.segs, lw - 22, 7.9)), dep = q.deposit && val(q.deposit.amt) < val(q.grand.amt) - 0.005 ? 'deposit' : 'full amount';
      const steps = [[inv ? 'Pay by EFT (bank transfer)' : 'Transfer the ' + dep + ' by EFT', shop.payee, [['BSB', shop.bsb], ['ACC', shop.account]]], ['Use ' + number + ' as the payment reference'], ['Email your payment confirmation', shop.email]];
      pay = { h: 24 + stepsH(steps) + 25 + more.length * 11, draw: (top) => { const t = drawSteps(steps, top + 24); rule(L + 11, L + lw - 11, t + 2); put(pg, 'We also accept cash in-store.', L + 11, t + 8, 7.9); more.forEach((l, i) => lineOut(l, L + 11, t + 19 + i * 11, 7.9)); } };
    } else { const ls = q.notes.flatMap((n) => wrap(n.segs, lw - 22, 7.9)); pay = { h: 32 + ls.length * 11, draw: (top) => ls.forEach((l, i) => lineOut(l, L + 11, top + 24 + i * 11, 7.9)) }; }
    const others = q.below.filter((t) => t !== q.deposit), totH = 8 + q.above.length * 17 + 6 + 38 + (q.deposit ? 29 : 0) + others.length * 17 + (q.valid ? 26 : 8), bh = Math.max(pay.h, totH);
    if (y + bh > LIMIT + 6) newPage(); if (y + bh > LIMIT + 6) fail('the payment notes are too long for a page');
    box(L, y, lw, bh, 8, { fill: C.white, lift: true }); put(pg, 'PAYMENT DETAILS', L + 11, y + 8, 9, { w: 700, c: C.red }); pay.draw(y);
    box(rx, y, rw, bh, 8, { fill: C.white, lift: true }); let t = y + 8; const tx = rx + 11, tr = R - 11;
    const nice = (s) => (/^tax(es)?$/i.test(s) ? 'GST' : s);
    const row = (o) => { put(pg, nice(o.label), tx, t + 2, 9.5); text(o.amt, tr, t + 2, 9.5, { w: 700, c: C.ink, align: 'right' }); t += 17; };
    q.above.forEach(row); t += 6; box(tx, t, tr - tx, 38, 6, { edge: C.red, bw: 1.5 }); put(pg, 'GRAND TOTAL', tx + 10, t + 13, 9.5, { w: 700, c: C.red }); const gs = fit(q.grand.amt, tr - tx - 100, 23, 800, 10); text(q.grand.amt, tr - 10, t + 17 - gs * 0.55, gs, { w: 800, c: C.red, align: 'right' }); t += 43;
    if (inv) others.forEach(row); // Amount Paid comes before the deposit, as on CoreBridge's invoice
    if (q.deposit) { box(tx, t, tr - tx, 24, 6, { fill: C.pink, edge: C.pinkEdge }); put(pg, 'Deposit required', tx + 10, t + 6, 9.5, { w: 700, c: C.red }); text(q.deposit.amt, tr - 10, t + 6, 9.5, { w: 700, c: C.red, align: 'right' }); t += 29; }
    if (!inv) others.forEach(row); if (q.valid) put(pg, 'Quote valid for ' + q.valid + ' days from the date shown.', tx, y + bh - 18, 7.9);
    y += bh + 8;
    }

    // --- products
    const info = q.items.filter((it) => /^\??\s*other information\b/i.test(it.name) && it.desc.length > 3);
    const cx = L + 26, cwid = R - cx, xr = R - 10, colX = slip ? { qty: xr } : { qty: xr - 158, unit: xr - 84, amt: xr }, nx = cx + 10, DW = slip ? cwid - 80 : 300, DS = 7.7, DP = DS * 1.38;
    // A product's card. Its top left corner goes round the product's number (Tristan, 31 Dec 2026). TX = the numbers' middle, RING = the card's radius round one
    const RING = 11.5, TX = L + RING, CORNER = 6, BEND = 9, isLow = (h) => h < RING * 2 + BEND + CORNER; // too low for the bend: the whole left end is round
    const card = (top, h) => {
      const w = R - L, e = cx - L, k = 0.5523, j = 1 - k, r = isLow(h) ? Math.min(RING, h / 2) : RING, c = CORNER, d = r * 2;
      const right = `M ${r} 0 H ${w - c} C ${w - c * j} 0 ${w} ${c * j} ${w} ${c} V ${h - c} C ${w} ${h - c * j} ${w - c * j} ${h} ${w - c} ${h}`, round = `C ${r * j} ${d} 0 ${d - r * j} 0 ${r} C 0 ${r * j} ${r * j} 0 ${r} 0 Z`;
      const left = isLow(h) ? `H ${r} C ${r * j} ${h} 0 ${h - r * j} 0 ${h - r} V ${r} C 0 ${r * j} ${r * j} 0 ${r} 0 Z` : `H ${e + c} C ${e + c * j} ${h} ${e} ${h - c * j} ${e} ${h - c} V ${d + BEND} C ${e} ${d + BEND * j} ${e - BEND * j} ${d} ${e - BEND} ${d} H ${r} ${round}`;
      const path = right + ' ' + left; raise(path, L, top, DEEP.item, C.itemSide, { bw: 0.75 }); pg.drawSvgPath(path, { x: L, y: HT - top, color: C.item, borderColor: C.itemEdge, borderWidth: 0.75 });
    };
    const itemBlocks = (it) => {
      const isInfo = info.includes(it), lines = (isInfo || it.rich ? [] : it.desc).flatMap((d) => wrap(d.segs, DW, DS).map((l, i) => ({ l, gap: d.gap && !i })));
      const nameLines = wrap([{ t: it.name, bold: true, color: [0, 0, 0] }], colX.qty - nx - (slip ? 60 : 31), 8.8, 700), greyOffer = it.offer && !opts.badge, line = isInfo || it.rich || lines.length || greyOffer ? 7 : 0; // room for the short line between the name and its text
      const offH = it.offer && opts.badge ? 28 : 0, optH = it.options.length ? it.options.length * 15 + 5 : 0; const chunk = [];
      const hd = nameLines.length * 12.5 + line, h = (ls) => 12 + hd + (isInfo ? DP + 1 : 0) + Math.max(ls.reduce((n, o) => n + DP + (o.gap ? 4 : 0), 0) + (greyOffer ? DP : 0), offH ? offH - 0 + 2 : 0);
      const draw = (ls, cont, last, ht) => (top) => {
        card(top, ht); let t = top + 5;
        nameLines.forEach((l, i) => { lineOut(l, nx, t, 8.8, C.ink); if (!i && cont) put(pg, '(continued)', xr, t, 8, { c: C.muted, align: 'right' }); if (!i && !cont) { text(it.figs.qty, colX.qty, t, 8.8, { w: slip ? 700 : 500, c: slip ? C.ink : C.text, align: 'right' }); if (!slip) { text(it.figs.unit, colX.unit, t, 8.8, { align: 'right' }); text(it.figs.amt, colX.amt, t, 8.8, { w: 700, c: C.ink, align: 'right' }); } } t += 12.5; });
        if (line) { rule(nx, nx + 34, t + 2.5, C.grey, 1); t += line; }
        const dt = t; if (isInfo) { const p = pg, tt = t; later.push(() => put(p, 'See Other Information on page ' + it.infoPage + '.', nx, tt, DS)); t += DP; }
        ls.forEach((o) => { if (o.gap) t += 4; lineOut(o.l, nx, t, DS); t += DP; });
        if (greyOffer && last && !(it.rich && !isInfo)) put(pg, 'Product discount applied: ' + it.offer.head + ', saving ' + it.offer.save, nx, t, DS, { c: C.muted });
        if (offH && !cont) { const s2 = 'Save ' + it.offer.save, bw = Math.max(width(it.offer.head, 12.5, 800), width(s2, 7.2, 700)) + 16; box(xr - bw, dt + 1, bw, offH, 5, { fill: C.pink, edge: C.pinkEdge }); put(pg, it.offer.head, xr - 8, dt + 2.5, 12.5, { w: 800, c: C.red, align: 'right' }); put(pg, s2, xr - 8, dt + 17.5, 7.2, { w: 700, c: C.ink, align: 'right' }); }
        if (last && it.options.length) { let o = top + ht - optH; it.options.forEach((f, i) => { rule(cx + 10, xr, o); if (!i) put(pg, 'OTHER QTY OPTIONS', nx, o + 3, 7.5, { w: 700, c: C.muted }); text(f.qty, colX.qty, o + 2.5, 8.3, { align: 'right' }); text(f.unit, colX.unit, o + 2.5, 8.3, { align: 'right' }); text(f.amt, colX.amt, o + 2.5, 8.3, { align: 'right' }); o += 15; }); }
      };
      if (it.rich && !isInfo) { // the same card with the summary's own look in it
        const X = it.rich, grey = greyOffer ? DP + 3 : 0, hh = (a, b) => 13 + hd + Math.max((b - a) * X.k + (b === X.bottom ? grey : 0), offH && a === X.top ? offH + 2 : 0) + (b === X.bottom ? optH : 0);
        const mk = (a, b) => ({ full: hh(a, b), draw: (top) => { draw([], a !== X.top, b === X.bottom, hh(a, b))(top); if (grey && b === X.bottom) put(pg, 'Product discount applied: ' + it.offer.head + ', saving ' + it.offer.save, nx, top + 7 + hd + (b - a) * X.k + 2, DS, { c: C.muted }); drawRich(X, a, b, nx, top + 6 + hd); },
          split: (room) => { const c = cutAt(X, a, room - 13 - hd); return c == null || c >= b ? null : [mk(a, c), mk(c, b)]; } });
        return mk(X.top, X.bottom);
      }
      return { full: h(lines) + optH, draw: draw(lines, false, true, h(lines) + optH), split: (room) => { // for a description longer than the page
        let a = lines.length; while (a > 0 && h(lines.slice(0, a)) > room) a--; if (a < 3) return null; const b = lines.slice(a); lines.length = a; const ht = h(lines);
        const mk = (ls) => { const hh = h(ls) + optH; return { full: hh, draw: draw(ls, true, true, hh), split: (rm) => { let k = ls.length; while (k > 0 && h(ls.slice(0, k)) > rm) k--; if (k < 3) return null; const more = ls.slice(k), hk = h(ls.slice(0, k)); return [{ full: hk, draw: draw(ls.slice(0, k), true, false, hk) }, mk(more)]; } }; };
        return [{ full: ht, draw: draw(lines.slice(), false, false, ht) }, mk(b)]; } };
    };
    // The items hang off a timeline down the left (Tristan, 29 Dec 2026): a numbered dot for each, and where the list goes on over the page
    // the line turns to dashes and says how many are still to come. It stops at the last item, so its end is the end of the list.
    const queue = q.items.map((it) => Object.assign(itemBlocks(it), { it })), MORE = 28, BAR = 24, tint = C.grey; let first = true;
    const vline = (y1, y2, dashed) => { if (y2 > y1) pg.drawLine({ start: { x: TX, y: HT - y1 }, end: { x: TX, y: HT - y2 }, thickness: 1.5, color: tint, ...(dashed ? { dashArray: [2.5, 2.5] } : {}) }); };
    const dot = (mid, rad, fill, edge) => pg.drawCircle({ x: TX, y: HT - mid, size: rad, color: fill, ...(edge ? { borderColor: edge, borderWidth: 1.25 } : {}) });
    while (queue.length) {
      const room = LIMIT + 6 - y; let used = (first ? 24 : 0) + BAR; const here = [];
      while (queue.length) {
        const b = queue[0], keep = queue.length > 1 ? MORE : 0; if (used + BETWEEN + b.full + keep <= room) { here.push(queue.shift()); used += BETWEEN + b.full; continue; }
        const tooLong = b.full > LIMIT - 70 - BAR - BETWEEN - MORE, sp = tooLong && b.split && b.split(room - used - BETWEEN - MORE);
        if (sp) { queue.shift(); here.push(Object.assign(sp[0], { it: b.it, cont: b.cont })); used += BETWEEN + sp[0].full; queue.unshift(Object.assign(sp[1], { it: b.it, cont: true })); } break;
      }
      if (here.length) {
        let t = y; if (first) { icon('box', L, t + 1, 15, C.text); put(pg, 'PRODUCT SUMMARY', L + 22, t + 1, 13, { w: 800, c: C.ink }); t += 24; }
        box(L, t, R - L, 21, 6, { fill: C.dark, deep: DEEP.bar, side: C.black }); [['PRODUCT', nx, 'left'], ['QTY', colX.qty, 'right'], ...(slip ? [] : [['UNIT PRICE', colX.unit, 'right'], ['TOTAL (+ GST)', colX.amt, 'right']])].forEach(([a, x, align]) => put(pg, a, x, t + 5.5, 7.5, { w: 700, c: C.white, align })); t += BAR;
        const mids = [], ends = []; here.forEach((b) => { t += BETWEEN; mids.push(t + RING); ends.push(t + DEEP.item + (isLow(b.full) ? b.full : RING * 2)); b.draw(t); t += b.full; });
        if (!first) vline(t - used + BAR - 3 + DEEP.bar, mids[0] - RING, true); ends.slice(0, -1).forEach((end, i) => vline(end, mids[i + 1] - RING)); // the line runs between the cards, never through one
        const left = queue.filter((b) => !b.cont).length;
        if (queue.length) { // still more to come
          const mid = t + 18, more = left + (left === 1 ? ' more item' : ' more items') + ' to come'; vline(ends[ends.length - 1], mid - 7, true); dot(mid, 7, C.field, C.grey); icon('down', TX - 5, mid - 5, 10, C.dark);
          const say = (queue[0].cont ? 'Item ' + queue[0].it.no + ' continues' + (left ? ', ' + more : '') : more), sw = width(say, 8, 700); put(pg, say, cx, mid - 5, 8, { w: 700, c: C.ink }); put(pg, 'from page ' + (pdf.getPageCount() + 1), cx + sw + 4, mid - 5, 8, { c: C.muted });
        }
        here.forEach((b, i) => { const no = b.it.no; dot(mids[i], 8.5, b.cont ? C.white : C.dark, C.dark); put(pg, no, TX, mids[i] - 4.6, no.length > 2 ? 6.5 : 8, { w: 800, c: b.cont ? C.dark : C.white, align: 'center' }); });
        y = t + (queue.length ? 0 : 12); first = false;
      } else if (y < 75) fail('a product is too long for a page');
      if (queue.length) newPage();
    }

    // --- a packing slip is signed for under its products
    if (slip) {
      if (y + 74 > LIMIT + 6) newPage(); box(L, y, R - L, 74, 8, { fill: C.white, lift: true });
      [['PRINTED NAME', 14, 190], ['SIGNATURE', 206, 396], ['DATE', 412, R - L - 14]].forEach(([a, x1, x2]) => { put(pg, a, L + x1, y + 10, 8, { w: 700, c: C.red }); rule(L + x1, L + x2, y + 60, C.ink); });
    }

    // --- text pages: Other Information, then Terms
    const textPages = (title, paras, s, pad) => {
      newPage(); const P = s * 1.5, tw = R - L - pad * 2; const heading = () => { pg.drawRectangle({ x: L, y: HT - y - 20.5, width: 4, height: 20.5, color: C.red }); put(pg, title, L + 14, y + 0.5, 17, { w: 800, c: C.ink }); y += 31; }; heading();
      const groups = []; paras.forEach((p) => { if (p.head) groups.push({ title: p.head, ps: [] }); if (p.head && !p.text) return; if (!groups.length) groups.push({ ps: [] }); groups[groups.length - 1].ps.push(p); });
      groups.forEach((g) => {
        let ls = g.ps.flatMap((p, i) => wrap(p.segs, tw, s).map((l, n) => ({ l, gap: i && !n ? (pad < 12 ? 4 : 5) : 0 }))); let hd = g.title; const size = (a) => a.reduce((n, o) => n + P + o.gap, 0);
        if (hd && !g.madeUp) drawn.push(hd);
        do { const top = pad * 1.5 + (hd ? 15 : 0), room = LIMIT - y - top; let k = ls.length; while (k > 0 && size(ls.slice(0, k)) > room) k--;
          if (k < ls.length && (k < 3 || size(ls) < LIMIT - 105 - top)) { if (y > 105) { newPage(); heading(); continue; } if (k < 1) fail(title + ' is too long for a page'); }
          const part = ls.slice(0, k), h = top + size(part); box(L, y, R - L, h, 8, { fill: C.white, lift: true }); let t2 = y + pad * 0.7; if (hd) { put(pg, hd, L + pad, t2, 9, { w: 700, c: C.red }); t2 += 15; } part.forEach((o) => { t2 += o.gap; lineOut(o.l, L + pad, t2 + 1, s); t2 += P; }); y += h + 7; ls = ls.slice(k); hd = null;
        } while (ls.length || hd);
      });
    };
    const isHead = (p) => p.text.length < 60 && !/[.,]$/.test(p.text) && ((p.text === p.text.toUpperCase() && /[A-Z]{3}/.test(p.text)) || (p.segs.every((g) => g.bold || !g.t.trim())) || /^SWMS and inductions$/i.test(p.text));
    const richPages = (title, X) => {
      const heading = () => { newPage(); pg.drawRectangle({ x: L, y: HT - y - 20.5, width: 4, height: 20.5, color: C.red }); put(pg, title, L + 14, y + 0.5, 17, { w: 800, c: C.ink }); y += 31; };
      for (let a = X.top; a < X.bottom - 0.5;) { heading(); const room = LIMIT - y - 20, b = (X.bottom - a) * X.k <= room ? X.bottom : cutAt(X, a, room); if (b == null) fail(title + ' has something too tall for a page'); const h = (b - a) * X.k + 20; box(L, y, R - L, h, 8, { fill: C.white, lift: true }); drawRich(X, a, b, L + 10, y + 10); y += h + GAP; a = b; }
    };
    info.forEach((it) => { const at = pdf.getPageCount() + 1; if (it.rich) richPages('OTHER INFORMATION', it.rich); else textPages('OTHER INFORMATION', it.desc.map((p) => (isHead(p) ? { head: p.text } : p)), 8.8, 10); it.infoPage = at; });
    if (!slip) {
    const madeUp = [[/^terms of payment/i, 'PAYMENT & COLLECTION'], [/^customer['’]?s['’]? acceptance/i, 'CUSTOMER ACCEPTANCE']];
    textPages(inv ? 'INVOICE TERMS' : 'TERMS & ACCEPTANCE', q.terms.map((p) => { if (isHead(p)) return { head: p.text }; const m = madeUp.find(([re]) => re.test(p.text)); return m ? { ...p, head: m[1] } : p; }), 9, 14);
    if (!inv || q.sign) { if (y + 125 > LIMIT) newPage(); y += 2; box(L, y, R - L, 96, 8, { fill: C.white, lift: true }); put(pg, 'SIGNATURE', L + 14, y + 12, 9, { w: 700, c: C.red }); put(pg, 'DATE', L + 366, y + 12, 9, { w: 700, c: C.red }); rule(L + 14, L + 350, y + 80, C.ink); rule(L + 366, R - 14, y + 80, C.ink); y += 108; } else if (y + 14 > LIMIT) newPage();
    put(pg, ASSETS.shop.payee + ' / ABN ' + ASSETS.shop.abn, L, y, 8, { c: C.muted });
    }
    later.forEach((fn) => fn(pdf.getPageCount()));

    // --- every word read must have been drawn
    const words = (a) => { const m = new Map(); a.join(' ').split(/[\s|]+/).forEach((x) => { if (x && !/^[•\-–/:]+$/.test(x)) m.set(x, (m.get(x) || 0) + 1); }); return m; };
    const have = words(drawn), miss = [], viaHtml = words(q.items.filter((it) => it.rich).flatMap((it) => it.desc.map((l) => l.text))); words(q.source.map((x) => (x === q.number ? number : x))).forEach((n, k) => { if ((have.get(k) || 0) < n - (viaHtml.get(k) || 0)) miss.push(k); });
    if (miss.length) fail('some text was left out: ' + miss.slice(0, 6).join(' '));
    return { bytes: await pdf.save(), pages: pdf.getPageCount(), number, notes };
  }
  return { read, build, Unreadable, addHtml: rich ? rich.addHtml : () => {} };
}

// =====================================================================
// CBRichHtml: the product summaries as they were typed (HTML, inline SVG, images), for the white design
// =====================================================================
// CoreBridge saves a summary's HTML untouched, but its PDF drops boxes, tables, images and SVGs. So the wording is
// checked against CoreBridge's PDF, and the look comes from the saved HTML.
// The browser does the layout, in a hidden frame that can't run scripts. The result is copied out as text, boxes and
// paths (still sharp and selectable in the PDF). Only what a PDF can't draw (gradients, shadows, filters, symbols the
// font doesn't have) becomes a picture. 1 CSS px = 0.75 pt, as in print.
function CBRichHtml(ASSETS) {
  const NS = 'http://www.w3.org/2000/svg', PX = 0.75, MARKS = /[\s\u00a0\u200b\u200c\u200d\u2060\ufeff\u00ad•◦▪·]/g, UNREAD = '?¦\ufffd';
  const parse = (html) => new DOMParser().parseFromString('<!doctype html><body>' + html, 'text/html');

  // ---------- which summary belongs to which product ----------
  // the discount block of the Discount graphics helper is left out: the design draws its own badge
  function withoutOffer(doc) {
    const a = doc.querySelector('[data-cbdisc="start"]'), b = doc.querySelector('[data-cbdisc="end"]'); if (!a || !b) return;
    const r = doc.createRange(); r.setStartBefore(a); r.setEndAfter(b); r.deleteContents();
  }
  // text pasted from Word brings Word's own sizes, spacing and white background. Only its bold, colours and lists are wanted
  function withoutWord(doc, html) {
    if (!/class="?Mso|<o:p|mso-/i.test(html)) return;
    doc.body.querySelectorAll('[style]').forEach((e) => ['font-size', 'line-height', 'margin', 'text-indent', 'background', 'letter-spacing', 'border', 'padding'].forEach((k) => e.style.removeProperty(k)));
  }
  const roman = (n) => [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, c]) => { while (n >= v) { s += c; n -= v; } return s; }, '');
  const numeral = (n, type) => (/alpha|latin|^a$/i.test(type) ? String.fromCharCode(96 + ((n - 1) % 26) + 1) : /roman|^i$/i.test(type) ? roman(n) : String(n));
  function listNumber(li) { let n = li.parentElement.start || 1; for (const o of li.parentElement.children) { if (o.tagName !== 'LI') continue; if (o.hasAttribute('value')) n = o.value; if (o === li) return n; n++; } return n; }
  // the words as CoreBridge would print them. Some may or may not be there: white text, text in an SVG, rules made of ____
  function chunks(doc, inner) {
    const out = [];
    const walk = (el, maybe) => el.childNodes.forEach((n) => {
      if (n.nodeType === 3) { if (n.data.replace(MARKS, '')) out.push({ t: n.data.replace(MARKS, ''), maybe: maybe || /^[\s_=]{12,}$/.test(n.data) }); return; }
      if (n.nodeType !== 1) return;
      const c = ((n.style && n.style.color) || (n.getAttribute('color') || '')).replace(/\s/g, '').toLowerCase(), light = c ? /^(white|#fff|#ffffff|rgb\(255,255,255\))$/.test(c) : maybe === 'white';
      if (n.tagName === 'LI' && n.parentElement.tagName === 'OL') { const deep = n.parentElement.parentElement.closest('ol'); out.push({ t: numeral(listNumber(n), deep ? inner : 'decimal') + '.', maybe: false }); }
      walk(n, /^(svg|style|script|title|noscript|template)$/i.test(n.tagName) || maybe === true ? true : light ? 'white' : false);
    });
    walk(doc.body, false); return out;
  }
  function eat(pdf, p, t) {
    for (const c of t) {
      if (pdf[p] === c) { p++; continue; }
      if (c.codePointAt(0) < 128) return -1;
      if (p < pdf.length && UNREAD.includes(pdf[p])) p++; // CoreBridge prints a symbol it doesn't have as "?" or leaves it out
    }
    return p;
  }
  function sameWords(pdf, parts) {
    let at = new Set([0]);
    for (const c of parts) { const next = new Set(); at.forEach((p) => { const e = eat(pdf, p, c.t); if (e >= 0) next.add(e); if (c.maybe) next.add(p); }); if (!next.size) return false; at = next; }
    return at.has(pdf.length);
  }
  // Gives each product its HTML, but only when the words are the same as in CoreBridge's PDF. Lines that aren't from the
  // summary (a part's own text) can stand before or after it and are kept.
  function addHtml(q, rows) {
    const used = new Set(), esc = (t) => t.replace(/[&<>]/g, (c) => '&#' + c.charCodeAt(0) + ';'), line = (l) => '<div>' + l.segs.map((s) => (s.bold ? '<b>' + esc(s.t) + '</b>' : esc(s.t))).join('') + '</div>';
    rows.forEach((r) => { r.doc = parse(r.html || ''); withoutOffer(r.doc); withoutWord(r.doc, r.html || ''); });
    if (q.kind === 'slip') { // a slip can be for some of the products only: number them as on the invoice, which has them in the page's order
      let at = -1; const nos = q.items.map((it) => (at = rows.findIndex((r, n) => n > at && same(r.name, it.name)), at < 0 ? (at = rows.length, 0) : at + 1));
      if (nos.every(Boolean)) q.items.forEach((it, i) => { it.no = String(nos[i]); });
    }
    q.items.forEach((it, i) => {
      const wants = /^\??\s*other information\b/i.test(it.name) ? wide : needed; // those pages have their own layout, with headings
      const lines = it.desc.map((l) => l.text.replace(MARKS, '')), order = rows.map((r, n) => ({ r, n })).filter(({ n }) => !used.has(n)).sort((a, b) => (b.n === i) - (a.n === i));
      let formatted = false, named = false;
      for (const { r, n } of order) {
        if (!same(r.name, it.name)) continue; named = true;
        if (!wants(r.doc)) { if (n === i) break; continue; }
        formatted = true;
        const tries = r.doc.querySelector('ol ol, ul ol') ? ['decimal', 'roman', 'alpha'] : ['decimal'];
        for (const inner of tries) {
          const parts = chunks(r.doc, inner);
          for (let a = 0; a <= lines.length; a++) for (let b = lines.length; b >= a; b--) if (sameWords(lines.slice(a, b).join(''), parts)) {
            used.add(n); it.html = it.desc.slice(0, a).map(line).join('') + r.doc.body.innerHTML + it.desc.slice(b).map(line).join(''); return;
          }
        }
      }
      if (!named && rows.some((r) => wants(r.doc))) it.plainWhy = 'it was not found on this page. Refresh the page and try again';
      if (formatted) it.plainWhy = "its summary here isn't worded like CoreBridge's PDF. Refresh the page and try again";
    });
  }
  const same = (a, b) => { const f = (t) => String(t || '').replace(/[^a-z0-9]/gi, '').toLowerCase(), x = f(a), y = f(b); return x === y || (x.length > 9 && y.startsWith(x)); }; // the page shortens long names
  // plain wording (line breaks, bold, colour) keeps the design's own text style
  const PLAIN = /^(color|font-weight|font-family|font-style|font-variant.*|text-indent|orphans|widows|white-space.*|word-spacing|letter-spacing|-webkit-.*|text-decoration.*|background-(?!color|image).*|outline.*|margin.*|line-height|text-align|display|font-stretch|font-size-adjust|font-kerning|font-optical-sizing|font-feature-settings|font-variation-settings)$/;
  const TAGS = 'table,svg,img,u,s,strike,del,ins,i,em,ul,ol,h1,h2,h3,h4,h5,h6,hr,sub,sup,mark,small,big,center,blockquote,a[href],pre,code,style,font[size],[align],[bgcolor]';
  const empty = (v) => /^(|normal|none|initial|inherit|unset|auto|start|left|0|0px|transparent|rgba\(0, 0, 0, 0\)|block|inline)$/.test(v);
  function needed(doc) {
    if (doc.body.querySelector(TAGS)) return true;
    if (/[^\u0000-\u024f\u2010-\u2027\u2030-\u203a\u20ac\u2122\u00a0\u200b-\u200d\ufeff]/.test(doc.body.textContent)) return true; // ticks, stars, arrows
    return [...doc.body.querySelectorAll('[style]')].some((e) => [...e.style].some((p) => { const v = e.style.getPropertyValue(p); if (empty(v)) return false; return !PLAIN.test(p) || /^(display|text-align|margin|letter-spacing|line-height|font-style|text-decoration-line|white-space)/.test(p); }));
  }
  // boxes, tables and pictures get the product's whole width; wording alone keeps the narrower column
  const wide = (doc) => !!doc.body.querySelector('table,svg,img,style,[bgcolor]') || [...doc.body.querySelectorAll('[style]')].some((e) => [...e.style].some((p) => /^(background-color|background-image|border.*-width|width|display|box-shadow|float|position)$/.test(p) && !empty(e.style.getPropertyValue(p))));

  // ---------- the hidden frame ----------
  const CSS = (w) => ['500', '700', '800'].map((n) => `@font-face{font-family:CBM;font-weight:${n};src:url(data:font/ttf;base64,${ASSETS['m' + n]})}`).join('') + `
    html,body{margin:0;padding:0;background:none}body{position:relative;display:flow-root;width:${w}px;font-size:${7.7 / PX}px;font-weight:500;line-height:1.38;color:#454549;overflow-wrap:anywhere}
    *{font-family:CBM!important;font-kerning:none!important;font-variant-ligatures:none!important;text-rendering:geometricPrecision!important;animation:none!important;transition:none!important;box-sizing:border-box}
    :not(svg,svg *){transform:none!important}
    b,strong,th{font-weight:700}h1,h2,h3,h4,h5,h6{margin:.35em 0 .2em;font-weight:800;line-height:1.2;color:#19191b}h1{font-size:1.8em}h2{font-size:1.5em}h3{font-size:1.25em}h4,h5,h6{font-size:1em}
    p{margin:0 0 .4em}ul,ol{margin:.2em 0;padding-left:1.5em;list-style:none}li{position:relative}hr{border:0;border-top:1px solid #d9d9dc;margin:.6em 0}
    table{border-spacing:0;font-size:inherit;color:inherit}td,th{vertical-align:top;text-align:left}mark{background:#fff3a3;color:inherit}a{color:#1565c0}
    img,svg{max-width:100%;vertical-align:middle}img{height:auto}blockquote{margin:.3em 0;padding-left:.8em;border-left:2px solid #d9d9dc}sub,sup{font-size:.7em;line-height:0}
    .cbm-g{display:block;height:5px}.cbm-g+.cbm-g{display:none}.cbm-n{position:absolute;right:100%;margin-right:.45em;white-space:nowrap}.cbm-d{position:absolute;left:-.95em;top:.52em;width:.34em;height:.34em;border-radius:50%;background:currentColor}.cbm-o{background:none;border:1px solid currentColor}.cbm-s{border-radius:0}`;
  const toData = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('the picture could not be opened')); i.src = src; });
  const later = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]);
  const bytesOf = (dataUrl) => { const s = atob(dataUrl.split(',')[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  async function open(html, w, warn) {
    const doc = parse(html), body = doc.body;
    body.querySelectorAll('script,iframe,object,embed,link,meta,base,form>input,video,audio,template,noscript,canvas,[data-cbdisc]').forEach((e) => { if (e.hasAttribute('data-cbdisc') && e.textContent.trim()) return; e.remove(); });
    // pictures are fetched first, so the frame itself never needs the network
    for (const img of [...body.querySelectorAll('img')]) {
      try {
        let src = img.getAttribute('src') || ''; if (!/^data:image\//i.test(src)) { if (!/^https:\/\//i.test(src)) throw new Error('no address'); const r = await later(fetch(src, { credentials: 'omit' }), 15000, 'too slow'); if (!r.ok) throw new Error(r.status); src = await toData(await r.blob()); }
        await later(loadImg(src), 15000, 'too slow'); img.setAttribute('src', src); ['srcset', 'loading', 'sizes'].forEach((a) => img.removeAttribute(a));
      } catch (e) { img.remove(); warn.push('a picture could not be loaded, so it was left out'); }
    }
    // blank lines are drawn as a small gap, as in the rest of the design
    const blank = (n) => n && ((n.nodeType === 3 && !n.data.replace(/[\s\u00a0]/g, '')) || (n.nodeType === 1 && /^(DIV|P|SPAN|B|STRONG|I|U)$/.test(n.tagName) && !n.getAttribute('style') && !n.textContent.replace(/[\s\u00a0]/g, '') && !n.querySelector('img,svg,hr,[style]'))), gap = () => { const g = doc.createElement('span'); g.className = 'cbm-g'; return g; };
    body.querySelectorAll('br').forEach((br) => { let p = br.previousSibling; while (p && p.nodeType === 3 && !p.data.trim()) p = p.previousSibling; const own = !p && blank(br.parentElement) && br.parentElement !== body; if (own) return; if ((p && (p.tagName === 'BR' || p.className === 'cbm-g')) || (p && /^(DIV|P|UL|OL|TABLE|H[1-6])$/.test(p.tagName))) br.replaceWith(gap()); });
    body.querySelectorAll('div,p').forEach((e) => { if (e.isConnected && blank(e) && (e.querySelector('br') || e.textContent.includes('\u00a0'))) e.replaceWith(gap()); });
    body.querySelectorAll('li').forEach((li) => {
      const ol = li.parentElement.tagName === 'OL', own = [li, li.parentElement].map((e) => (e.style && e.style.listStyleType) || e.getAttribute('type') || '').find(Boolean) || ''; if (own === 'none') return;
      let deep = 0; for (let e = li.parentElement.parentElement; e; e = e.parentElement) if (/^(UL|OL)$/.test(e.tagName)) deep++;
      const m = doc.createElement('span'); if (ol || /decimal|alpha|roman|latin/.test(own)) { m.className = 'cbm-n'; m.textContent = numeral(listNumber(li), own || ['decimal', 'alpha', 'roman'][deep % 3]) + '.'; } else m.className = 'cbm-d' + (own === 'circle' || (!own && deep === 1) ? ' cbm-o' : own === 'square' || (!own && deep > 1) ? ' cbm-s' : '');
      li.prepend(m);
    });
    const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + (w + 40) + 'px;height:800px;border:0;visibility:hidden';
    const ready = new Promise((ok) => { f.onload = ok; });
    f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'"><style>' + CSS(w) + '</style></head><body>' + body.innerHTML + '</body></html>';
    document.body.appendChild(f);
    try {
      await later(ready, 15000, 'its summary took too long to lay out'); const d = f.contentDocument;
      await later(Promise.all(['500', '700', '800'].map((n) => d.fonts.load(n + ' 10px CBM', 'Aa'))), 10000, 'the font did not load'); if (![...d.fonts].every((x) => x.status === 'loaded')) throw new Error('the font did not load');
      await later(Promise.all([...d.images].map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))), 15000, 'a picture took too long');
      return { f, d };
    } catch (e) { f.remove(); throw e; }
  }

  // ---------- copying the layout ----------
  // d with every number apart and arc flags split, because the PDF library misreads the short form ("a1 1 0 01.5.5")
  function tidyPath(d) {
    const N = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }, out = []; let i = 0;
    const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
    while (skip(), i < d.length) {
      const c = d[i]; if (!/[a-z]/i.test(c) || !(c.toLowerCase() in N)) return out.join(' '); i++; const n = N[c.toLowerCase()]; if (!n) { out.push(c); continue; }
      let first = true;
      for (;;) {
        skip(); const args = [];
        for (let k = 0; k < n; k++) { skip(); if (n === 7 && (k === 3 || k === 4)) { args.push(d[i++]); continue; } const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(d.slice(i, i + 40)); if (!m) break; args.push(+m[0]); i += m[0].length; }
        if (args.length < n) break;
        out.push(first ? c : c === 'm' ? 'l' : c === 'M' ? 'L' : c, ...args); first = false;
      }
      if (first) return out.join(' ');
    }
    return out.join(' ');
  }
  const RASTER = 'use,symbol,mask,clipPath,filter,pattern,image,foreignObject,marker,linearGradient,radialGradient,textPath,switch';

  async function layout(html, { narrow, full, printable }) {
    const warn = [], w = Math.round((wide(parse(html)) ? full : narrow) / PX), { f, d } = await open(html, w, warn);
    try {
      const win = f.contentWindow, ops = [], cs = (e) => win.getComputedStyle(e), num = (v) => parseFloat(v) || 0;
      const seen = new Map(), pen = canvas(1, 1).getContext('2d', { willReadFrequently: true });
      const colour = (v) => { if (seen.has(v)) return seen.get(v); const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(v); let c; if (m) c = [m[1] / 255, m[2] / 255, m[3] / 255, m[4] == null ? 1 : +m[4]]; else { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = v; pen.fillRect(0, 0, 1, 1); const p = pen.getImageData(0, 0, 1, 1).data; c = [p[0] / 255, p[1] / 255, p[2] / 255, p[3] / 255]; } seen.set(v, c); return c; };
      // where the baseline sits in a line of this font
      const probe = d.createElement('div'); probe.style.cssText = 'position:absolute;font-size:100px;line-height:1'; probe.innerHTML = '<span>x</span><i style="display:inline-block;width:1px;height:0"></i>'; d.body.appendChild(probe);
      const pr = probe.firstChild.getBoundingClientRect(), BASE = (probe.lastChild.getBoundingClientRect().bottom - pr.top) / pr.height, EM = 100 / pr.height; probe.remove();
      const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
      const symbol = (s, r, size, c, op) => { // a character the font doesn't have, drawn with the computer's own fonts
        const K = 8, g = canvas(1, 1).getContext('2d'), font = size * K + 'px "Segoe UI Symbol","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.font = font; const mw0 = g.measureText(s).width / K, z = Math.min(1, r.width / mw0), mw = mw0 * z, W2 = Math.max(mw, r.width) + size * 0.2, H2 = size * 1.6, k = canvas(W2 * K, H2 * K), x = k.getContext('2d');
        x.font = font; x.fillStyle = `rgb(${c.slice(0, 3).map((v) => Math.round(v * 255)).join()})`; x.translate(size * 0.1 * K, size * 1.15 * K); x.scale(z, z); x.fillText(s, 0, 0); const top = r.top + r.height * BASE - size * 1.15;
        ops.push({ t: 'img', png: true, data: k.toDataURL('image/png'), x: r.left - size * 0.1 + Math.max(0, (r.width - mw) / 2), y: top, w: W2, h: H2, op, y0: r.top, y1: r.bottom, solid: true });
      };

      function textNode(n, s, st, svg) {
        const v = n.data, range = d.createRange(), size0 = num(s.fontSize) * (svg ? svg.k : 1), c = colour(svg ? s.fill : s.color), weight = +s.fontWeight >= 750 ? 800 : +s.fontWeight >= 600 ? 700 : 500, ital = /italic|oblique/.test(s.fontStyle);
        const caps = (t) => (s.textTransform === 'uppercase' ? t.toUpperCase() : s.textTransform === 'lowercase' ? t.toLowerCase() : s.textTransform === 'capitalize' ? t.replace(/^\S/, (x) => x.toUpperCase()) : t).replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\u2060\ufeff\u00ad\ufe0e\ufe0f]/g, '');
        if (svg && (s.fill === 'none' || !c[3])) return;
        let run = null; const flush = () => { if (run) ops.push(run); run = null; };
        const piece = (from, to, r, joined) => {
          const t = caps(v.slice(from, to)); if (!t.trim() || !r.width) return;
          if (run && joined && Math.abs(run.r.top - r.top) < 0.5) { run.words.push({ s: t, x: r.left }); run.s += ' ' + t; run.w = r.right - run.x; run.r = r; return; }
          flush(); run = { t: 'text', s: t, words: [{ s: t, x: r.left }], x: r.left, w: r.width, base: r.top + r.height * BASE, size: size0, weight, ital, c, op: st.op, clip: svg && svg.clip, r, y0: r.top, y1: r.bottom, solid: true };
        };
        for (const m of v.matchAll(/[^ \t\n\r\f]+/g)) {
          const a = m.index, z = a + m[0].length; range.setStart(n, a); range.setEnd(n, z); const rs = [...range.getClientRects()].filter((r) => r.width > 0); if (!rs.length) continue;
          const letters = [...seg.segment(m[0])], odd = letters.some((g) => !printable(g.segment)), apart = num(s.letterSpacing) !== 0 && s.letterSpacing !== 'normal';
          if (rs.length === 1 && !odd && !apart) { piece(a, z, rs[0], /^[ \t\n\r\f]+$/.test(v.slice(run ? run.end : 0, a)) && !/^pre|break-spaces/.test(s.whiteSpace)); if (run) run.end = z; continue; }
          flush(); let from = null, last = null; const put = (to) => { if (from != null) { piece(from, to, last, false); flush(); } from = last = null; };
          letters.forEach((g) => { // a broken word, spaced letters, or a symbol: letter by letter
            const i = a + g.index, j = i + g.segment.length; range.setStart(n, i); range.setEnd(n, j); const r = range.getClientRects()[0]; if (!r || !r.width) return;
            if (!printable(g.segment)) { put(i); symbol(g.segment, r, size0, c, st.op); return; }
            if (from != null && (apart || Math.abs(last.top - r.top) > 0.5)) put(i);
            if (from == null) { from = i; last = { left: r.left, top: r.top, height: r.height, bottom: r.bottom, right: r.right, width: r.width }; } else { last.right = r.right; last.width = r.right - last.left; }
          }); put(z);
        }
        flush();
        if (!svg) st.deco.forEach((o) => { const rg = d.createRange(); rg.selectNodeContents(n); const lines = []; [...rg.getClientRects()].forEach((r) => { const l = lines.find((x) => Math.abs(x.top - r.top) < 1); if (l) { l.l = Math.min(l.l, r.left); l.r = Math.max(l.r, r.right); } else lines.push({ top: r.top, h: r.height, l: r.left, r: r.right }); });
          lines.forEach((l) => { if (l.r - l.l < 0.5) return; const b = l.top + l.h * BASE, e = l.h * EM; ops.push({ t: 'line', x1: l.l, x2: l.r, y: o.under ? b + e * 0.13 : b - e * 0.28, th: Math.max(0.6, e * 0.06), c: o.c, op: st.op, y0: l.top, y1: l.top + l.h, solid: true }); }); });
      }

      const side = ['Top', 'Right', 'Bottom', 'Left'];
      async function boxOf(e, s, st) {
        const paper = s.display === 'inline' && !num(s.paddingLeft) && colour(s.backgroundColor).slice(0, 3).every((v) => v > 0.99), bg = paper ? [1, 1, 1, 0] : colour(s.backgroundColor), b = side.map((k) => ({ w: s['border' + k + 'Style'] === 'none' || s['border' + k + 'Style'] === 'hidden' ? 0 : num(s['border' + k + 'Width']), c: colour(s['border' + k + 'Color']), style: s['border' + k + 'Style'] }));
        const hard = s.backgroundImage !== 'none' || s.boxShadow !== 'none', lined = b.some((x) => x.w && x.c[3]); if (!hard && !bg[3] && !lined) return;
        const cell = /^table-cell$/.test(s.display) && s.borderCollapse === 'collapse';
        for (const r0 of s.display === 'inline' ? e.getClientRects() : [e.getBoundingClientRect()]) {
          if (!r0.width && !r0.height) continue; const o = cell ? b.map((x) => x.w / 2) : [0, 0, 0, 0], r = { x: r0.left - o[3], y: r0.top - o[0], w: r0.width + o[1] + o[3], h: r0.height + o[0] + o[2] };
          if (hard) { const p = await picture(r, s).catch(() => null); if (p) { ops.push({ ...p, op: st.op }); continue; } warn.push('a background was too complex to draw'); }
          const max = Math.min(r.w, r.h) / 2, rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => { const v = s['border' + k + 'Radius'].split(' ')[0]; return Math.min(max, /%$/.test(v) ? (num(v) / 100) * Math.min(r.w, r.h) : num(v)); });
          ops.push({ t: 'box', ...r, rad, bg, b, op: st.op, y0: r.y, y1: r.y + r.h, solid: r.h < 60 });
        }
      }
      // a gradient or a shadow: the box alone, as a picture
      async function picture(r, s) {
        const pad = s.boxShadow === 'none' ? 0 : Math.min(60, Math.ceil(Math.max(...(s.boxShadow.match(/-?[\d.]+px/g) || ['0']).map((v) => Math.abs(parseFloat(v)))) * 2)), K = Math.min(5, 3000 / Math.max(r.w, r.h));
        const css = ['background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'box-shadow'].map((k) => k + ':' + s.getPropertyValue(k)).join(';').replace(/"/g, "'").replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const W2 = r.w + pad * 2, H2 = r.h + pad * 2, img = await later(loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="${NS}" width="${W2 * K}" height="${H2 * K}" viewBox="0 0 ${W2} ${H2}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="box-sizing:border-box;position:absolute;left:${pad}px;top:${pad}px;width:${r.w}px;height:${r.h}px;${css}"></div></foreignObject></svg>`)), 10000, 'too slow');
        const k = canvas(W2 * K, H2 * K); k.getContext('2d').drawImage(img, 0, 0, k.width, k.height);
        return { t: 'img', png: true, data: k.toDataURL('image/png'), x: r.x - pad, y: r.y - pad, w: W2, h: H2, y0: r.y, y1: r.y + r.h, x2: r.x + r.w, solid: r.h < 60 };
      }
      const content = (e, s) => { const r = e.getBoundingClientRect(), p = side.map((k) => num(s['padding' + k]) + num(s['border' + k + 'Width'])); return { x: r.left + p[3], y: r.top + p[0], w: r.width - p[1] - p[3], h: r.height - p[0] - p[2] }; };
      async function image(e, s, st) {
        const r = content(e, s), src = e.getAttribute('src'); if (r.w <= 0 || r.h <= 0) return; let png = /^data:image\/png/i.test(src), data = src; const big = e.naturalWidth > r.w * PX * 5 || s.objectFit === 'cover' || s.objectFit === 'contain';
        if (!(png || /^data:image\/jpe?g/i.test(src)) || big || src.length > 3e6) { // other kinds, and pictures much bigger than they're shown
          const jpg = /^data:image\/jpe?g/i.test(src), K = 4, k = canvas(r.w * K, r.h * K), x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; const nw = e.naturalWidth || r.w, nh = e.naturalHeight || r.h, z = s.objectFit === 'cover' ? Math.max(k.width / nw, k.height / nh) : s.objectFit === 'contain' ? Math.min(k.width / nw, k.height / nh) : 0, fill = !z;
          x.drawImage(e, fill ? 0 : (k.width - nw * z) / 2, fill ? 0 : (k.height - nh * z) / 2, fill ? k.width : nw * z, fill ? k.height : nh * z); const asJpg = jpg && s.objectFit !== 'contain'; png = !asJpg; data = k.toDataURL(asJpg ? 'image/jpeg' : 'image/png', 0.9);
        }
        const rad = Math.min(num(s.borderTopLeftRadius) * (/%/.test(s.borderTopLeftRadius) ? Math.min(r.w, r.h) / 100 : 1), r.w / 2, r.h / 2);
        ops.push({ t: 'img', png, data, ...r, rad, op: st.op, y0: r.y, y1: r.y + r.h, solid: true });
      }
      async function drawing(e, s, st) {
        const r = content(e, s); if (r.w <= 0 || r.h <= 0) return; const clip = s.overflow === 'visible' ? null : r, all = [...e.querySelectorAll('*')].filter((n) => !n.closest('defs,title,desc,metadata,style')), mine = [], keep = ops.length;
        let hard = !!e.querySelector(RASTER);
        if (!hard) for (const n of all) {
          const c = cs(n), tag = n.tagName.toLowerCase(); if (c.display === 'none' || c.visibility !== 'visible') continue;
          let op = st.op; for (let p = n; p && p !== e; p = p.parentElement) op *= num(cs(p).opacity); const M = n.getScreenCTM && n.getScreenCTM(); if (!M) continue;
          if (/url\(/.test(c.fill + c.stroke) || c.mixBlendMode !== 'normal' || c.filter !== 'none' || (c.clipPath && c.clipPath !== 'none')) { hard = true; break; }
          const V = (k) => n[k].baseVal.value; let p = null;
          if (tag === 'path') p = tidyPath(c.d && /^path\(/.test(c.d) ? c.d.replace(/^path\((?:evenodd, )?"|"\)$/g, '') : n.getAttribute('d') || '');
          else if (tag === 'rect') { const [x, y, a, h] = ['x', 'y', 'width', 'height'].map(V); let rx = V('rx'), ry = V('ry'); if (!n.hasAttribute('ry') && !ry) ry = rx; if (!n.hasAttribute('rx') && !rx) rx = ry; rx = Math.min(rx, a / 2); ry = Math.min(ry, h / 2); if (a > 0 && h > 0) p = rx && ry ? `M ${x + rx} ${y} H ${x + a - rx} A ${rx} ${ry} 0 0 1 ${x + a} ${y + ry} V ${y + h - ry} A ${rx} ${ry} 0 0 1 ${x + a - rx} ${y + h} H ${x + rx} A ${rx} ${ry} 0 0 1 ${x} ${y + h - ry} V ${y + ry} A ${rx} ${ry} 0 0 1 ${x + rx} ${y} Z` : `M ${x} ${y} H ${x + a} V ${y + h} H ${x} Z`; }
          else if (tag === 'circle' || tag === 'ellipse') { const x = V('cx'), y = V('cy'), a = tag === 'circle' ? V('r') : V('rx'), b = tag === 'circle' ? a : V('ry'); if (a > 0 && b > 0) p = `M ${x - a} ${y} A ${a} ${b} 0 0 1 ${x + a} ${y} A ${a} ${b} 0 0 1 ${x - a} ${y} Z`; }
          else if (tag === 'line') p = `M ${V('x1')} ${V('y1')} L ${V('x2')} ${V('y2')}`;
          else if (tag === 'polyline' || tag === 'polygon') { const pts = [...n.points].map((q) => q.x + ' ' + q.y); if (pts.length > 1) p = 'M ' + pts.join(' L ') + (tag === 'polygon' ? ' Z' : ''); }
          else if (tag === 'text' || tag === 'tspan') {
            if (Math.abs(M.b) > 0.001 || Math.abs(M.c) > 0.001 || Math.abs(M.a - M.d) > 0.001 || n.hasAttribute('rotate') || (c.stroke !== 'none' && num(c.strokeWidth))) { hard = true; break; }
            [...n.childNodes].forEach((x) => { if (x.nodeType === 3 && x.data.trim()) textNode(x, c, { op: op * num(c.fillOpacity), deco: [] }, { k: M.a, clip }); }); continue;
          }
          if (!p) continue;
          const fill = c.fill === 'none' || tag === 'line' ? null : colour(c.fill), stroke = c.stroke === 'none' || !num(c.strokeWidth) ? null : colour(c.stroke);
          if (fill && c.fillRule === 'evenodd') p = { d: p, eo: true };
          if (fill || stroke) ops.push({ t: 'path', d: p.d || p, eo: !!p.eo, m: [M.a, M.b, M.c, M.d, M.e, M.f], fill, fo: num(c.fillOpacity) * op, stroke, so: num(c.strokeOpacity) * op, sw: num(c.strokeWidth), cap: { round: 1, square: 2 }[c.strokeLinecap] || 0, join: { round: 1, bevel: 2 }[c.strokeLinejoin] || 0, dash: c.strokeDasharray === 'none' ? [] : c.strokeDasharray.split(/[ ,]+/).map(num), clip, y0: r.y, y1: r.y + r.h, solid: true });
        }
        if (hard) {
          ops.length = keep; const copy = e.cloneNode(true), at = (k) => num(e.getAttribute(k)); copy.setAttribute('xmlns', NS); if (!copy.hasAttribute('viewBox')) copy.setAttribute('viewBox', '0 0 ' + (at('width') || r.w) + ' ' + (at('height') || r.h));
          const K = Math.min(8, 3000 / Math.max(r.w, r.h)); copy.setAttribute('width', r.w * K); copy.setAttribute('height', r.h * K); copy.setAttribute('style', 'color:' + s.color + ';fill:' + s.fill + ';stroke:' + s.stroke);
          const css = d.createElementNS(NS, 'style'); css.textContent = (e.querySelector('text') ? CSS(100) : '') + [...d.body.querySelectorAll('style')].map((x) => x.textContent).join('\n'); copy.prepend(css);
          const img = await later(loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))), 10000, 'an SVG took too long'), k = canvas(r.w * K, r.h * K); k.getContext('2d').drawImage(img, 0, 0, k.width, k.height);
          ops.push({ t: 'img', png: true, data: k.toDataURL('image/png'), ...r, op: st.op, y0: r.y, y1: r.y + r.h, solid: true });
        }
        ops.slice(keep).forEach((o) => { o.y0 = Math.min(o.y0, r.y); o.y1 = Math.max(o.y1, r.y + r.h); }); // an SVG is never cut in two
      }
      async function walk(e, st) {
        const s = cs(e); if (s.display === 'none' || /^(STYLE|SCRIPT|TITLE|BR)$/.test(e.tagName)) return; st = { op: st.op * num(s.opacity), deco: st.deco };
        if (s.visibility === 'visible' && e !== d.body) await boxOf(e, s, st);
        if (e.tagName.toLowerCase() === 'svg') return s.visibility === 'visible' ? drawing(e, s, st) : null; if (e.tagName === 'IMG') return image(e, s, st);
        const line = s.textDecorationLine; if (line && line !== 'none') { const c = colour(s.textDecorationColor); st = { ...st, deco: [...st.deco, ...(/underline/.test(line) ? [{ under: true, c }] : []), ...(/line-through/.test(line) ? [{ under: false, c }] : [])] }; }
        if (e.tagName === 'A' && /^(https?:|mailto:|tel:)/i.test(e.getAttribute('href') || '')) for (const r of e.getClientRects()) ops.push({ t: 'link', url: e.href, x: r.left, y: r.top, w: r.width, h: r.height, y0: r.top, y1: r.bottom, solid: true });
        for (const n of e.childNodes) { if (n.nodeType === 3) { if (s.visibility === 'visible' && n.data.trim()) textNode(n, s, st); } else if (n.nodeType === 1) await walk(n, st); }
      }
      await walk(d.body, { op: 1, deco: [] });
      if (!ops.length) throw new Error('its summary came out empty');
      // starts at the first thing drawn and ends at the last; anything wider than the page is made smaller to fit
      const top = Math.min(0, ...ops.map((o) => o.y0)), bottom = Math.max(...ops.map((o) => o.y1)), right = Math.max(w, ...ops.map((o) => (o.x2 != null ? o.x2 : o.x == null ? 0 : o.x + (o.w || 0)))), k = right > w + 1 ? w / right : 1;
      // places where a page can end: between things, never through text, a picture or a small box
      const solid = ops.filter((o) => o.solid).sort((a, b) => a.y0 - b.y0), cuts = [top]; let end = -Infinity; solid.forEach((o) => { if (o.y0 >= end - 0.5 && end > -Infinity) cuts.push(Math.max(cuts[cuts.length - 1], Math.min(o.y0, end + (o.y0 - end) / 2))); end = Math.max(end, o.y1); }); cuts.push(bottom);
      return { ops, k: k * PX, top, bottom, cuts: [...new Set(cuts)], warn };
    } finally { f.remove(); }
  }
  return { addHtml, layout, bytesOf };
}

// fonts (Manrope, SIL Open Font License), logo, icons and the shop's payment details
const CB_WHITE_ASSETS = {"m500":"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","m700":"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","m800":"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","logo":{"d":"M267 5L5 66.56C5 66.56 82.51 68.33 120.1 181.68ZM62.33 61.64C85.08 66.75 123.28 125.66 123.5 159.15C110.72 122.25 64.18 69.48 39.44 67.05L62.33 61.64ZM126.03 124.83C131.16 126.09 136.63 126.69 142.3 126.61C146.49 126.56 150.98 126.1 155.47 125.1L129.05 156.61C130.81 150.61 126.9 137.51 120.1 122.83C121.97 123.65 123.95 124.33 126.03 124.83ZM112.58 94.39L110.01 103.51C97.08 81.26 80.47 60.68 69.26 59.58L131.8 44.82C128.85 47.65 126.29 51.09 124.29 55.24C123.42 57.06 122.7 58.9 122.16 60.74C120.81 64.89 120.54 69.01 121.35 72.76C122.08 75.77 123.7 78.35 126.06 80.27C128.39 82.24 131.2 83.7 134.37 84.6L144.46 87.28L153.63 89.47L159.75 91.15C162.24 91.85 165.63 93.24 166.64 95.63C167.6 97.87 166.09 102.07 163.65 104.49C160.91 107.24 156.15 108.7 152.45 109.19C146.52 109.98 135.49 110.29 132.71 105.7C132.21 104.84 132.12 103.76 132.47 102.64L134.79 94.39ZM191.63 42.17C187.9 37.84 182.95 35.35 177.3 34.08L245.16 18.07L188.14 86.1C186.99 81.31 183.65 77.72 178.12 75.52C175.44 74.44 172.63 73.54 169.73 72.82L148.9 67.59C146.92 67.19 145.11 66.46 143.57 65.42C141.79 64.09 141.63 61.75 142.32 59.47C145.51 48.88 161.66 49.14 168.06 50.95C172.09 52.07 175.73 55.07 174.45 59.81L172.17 67.9L192.74 67.9L195.05 59.65C196.75 52.98 195.51 46.68 191.63 42.17ZM416.5 154.13L416.5 137.26L410.06 137.26L410.06 135.36L425.3 135.36L425.3 137.26L418.96 137.26L418.96 154.13ZM429.74 154.13L427.46 154.13L427.46 134.62L429.74 134.62L429.74 142.97C430.23 142.24 430.68 141.67 431.13 141.32C431.6 140.98 432.08 140.71 432.56 140.51C433.04 140.34 433.6 140.26 434.2 140.26C435.05 140.26 435.81 140.43 436.49 140.78C437.17 141.12 437.71 141.62 438.07 142.3C438.45 142.97 438.65 144.05 438.65 145.53L438.65 154.13L436.38 154.13L436.38 146.51C436.38 145.29 436.29 144.45 436.13 143.93C435.96 143.43 435.65 143.03 435.2 142.75C434.75 142.47 434.22 142.32 433.64 142.32C432.97 142.32 432.34 142.52 431.74 142.9C431.13 143.28 430.65 143.83 430.28 144.53C429.92 145.21 429.74 146.21 429.74 147.5ZM450.97 150.66L453.25 150.66L453.25 150.79C453.25 151.37 453 151.99 452.52 152.62C452.04 153.23 451.41 153.71 450.61 154.03C449.83 154.34 448.92 154.51 447.9 154.51C445.81 154.51 444.23 153.85 443.1 152.52C441.96 151.17 441.41 149.49 441.41 147.47C441.41 145.39 441.99 143.67 443.2 142.3C444.38 140.94 445.93 140.26 447.79 140.26C448.83 140.26 449.78 140.48 450.61 140.91C451.44 141.36 452.12 142.05 452.59 142.98C453.08 143.93 453.33 145.24 453.33 146.92L453.33 147.67L443.65 147.67C443.65 149.11 444.03 150.29 444.83 151.22C445.63 152.17 446.71 152.63 448.09 152.63C449.1 152.63 449.83 152.45 450.28 152.05C450.74 151.67 450.97 151.25 450.97 150.79ZM443.78 145.97L451.16 145.97L451.16 145.71C451.16 145.06 451.01 144.46 450.69 143.88C450.39 143.28 449.96 142.84 449.43 142.55C448.9 142.27 448.27 142.14 447.55 142.14C446.71 142.14 445.93 142.47 445.21 143.13C444.5 143.8 444.02 144.76 443.78 145.97M464.74 154.13L460.86 140.63L463.21 140.63L465.62 149.03L465.94 151.04L466.2 151.04L466.57 149.03L468.99 140.63L471.25 140.63L473.97 149.01L474.44 151.04L474.69 151.04L475.05 149.01L477.45 140.63L479.6 140.63L475.68 154.13L473.41 154.13L470.6 145.31L470.22 143.35L470.02 143.35L469.62 145.31L467.03 154.13ZM490.18 154.13C489.95 153.4 489.83 152.78 489.83 152.25C488.84 153.23 487.99 153.85 487.28 154.11C486.58 154.38 485.9 154.51 485.25 154.51C484.17 154.51 483.24 154.18 482.48 153.53C481.7 152.87 481.3 151.97 481.3 150.81C481.3 149.51 481.85 148.5 482.96 147.78C484.04 147.07 485.93 146.46 488.6 145.96L489.83 145.71L489.83 144.2C489.83 143.37 489.55 142.79 488.99 142.44C488.42 142.12 487.74 141.96 486.96 141.96C486.01 141.96 485.27 142.15 484.75 142.55C484.22 142.97 483.95 143.45 483.95 144L483.95 144.2L481.5 144.2L481.5 144.01C481.5 143.42 481.75 142.8 482.24 142.15C482.76 141.52 483.42 141.04 484.27 140.73C485.12 140.39 486.05 140.24 487.06 140.24C488.04 140.24 488.94 140.39 489.75 140.69C490.56 141.01 491.18 141.42 491.53 141.94C491.91 142.45 492.09 143.43 492.09 144.86L492.09 150.11C492.09 150.69 492.11 151.3 492.14 151.94C492.16 152.57 492.31 153.3 492.57 154.13ZM489.83 147.32L489.14 147.49C486.84 148.03 485.37 148.56 484.72 149.06C484.09 149.58 483.76 150.16 483.76 150.86C483.76 151.21 483.86 151.54 484.04 151.85C484.24 152.15 484.52 152.38 484.88 152.57C485.27 152.73 485.65 152.82 486.01 152.82C486.64 152.82 487.26 152.63 487.87 152.27C488.49 151.9 488.99 151.4 489.32 150.79C489.65 150.18 489.83 149.46 489.83 148.66ZM500.05 153.55L494.18 140.63L496.69 140.63L501.26 150.66L505.54 140.63L507.82 140.63L502.07 154.14C501.29 155.97 500.64 157.18 500.13 157.76C499.61 158.36 499.07 158.78 498.47 159.03C497.89 159.26 497.11 159.39 496.14 159.39L494.43 159.39L494.43 157.5L495.71 157.5C496.36 157.5 496.91 157.43 497.37 157.27C497.85 157.1 498.25 156.83 498.55 156.47C498.87 156.1 499.28 155.31 499.81 154.08ZM524.04 152.22L524.04 154.11C522.93 154.38 522.08 154.51 521.5 154.51C520.65 154.51 519.89 154.34 519.21 154.01C518.53 153.66 518.01 153.18 517.65 152.52C517.3 151.87 517.12 150.86 517.12 149.44L517.12 142.5L514.78 142.5L514.78 140.63L517.12 140.63L517.12 137.44L519.39 137.44L519.39 140.63L523.38 140.63L523.38 142.5L519.39 142.5L519.39 148.81C519.39 149.99 519.49 150.82 519.69 151.29C519.86 151.74 520.16 152.09 520.57 152.3C520.97 152.52 521.45 152.63 522 152.63C522.45 152.63 523.13 152.5 524.04 152.22M532.56 154.51C530.78 154.51 529.27 153.91 528.01 152.72C526.75 151.5 526.12 149.73 526.12 147.37C526.12 145.01 526.75 143.25 528.01 142.05C529.27 140.84 530.78 140.26 532.56 140.26C534.34 140.26 535.87 140.84 537.11 142.05C538.37 143.25 538.99 145.01 538.99 147.37C538.99 149.73 538.37 151.5 537.11 152.72C535.87 153.91 534.34 154.51 532.56 154.51M532.56 152.63C533.79 152.63 534.77 152.15 535.52 151.19C536.26 150.23 536.65 148.95 536.65 147.37C536.65 145.79 536.26 144.55 535.52 143.57C534.77 142.6 533.79 142.14 532.56 142.14C531.33 142.14 530.35 142.6 529.61 143.57C528.86 144.55 528.49 145.79 528.49 147.37C528.49 148.95 528.86 150.23 529.61 151.19C530.35 152.15 531.33 152.63 532.56 152.63M557.11 151.29C556.66 152.23 556.04 152.93 555.3 153.41C554.56 153.9 553.68 154.14 552.67 154.14C551.04 154.14 549.7 153.5 548.65 152.25C547.59 150.99 547.06 149.33 547.06 147.27C547.06 145.91 547.31 144.68 547.79 143.57C548.25 142.45 548.92 141.62 549.78 141.08C550.63 140.53 551.63 140.26 552.77 140.26C553.62 140.26 554.38 140.43 555.06 140.76C555.74 141.09 556.42 141.76 557.11 142.79L557.11 140.63L559.38 140.63L559.38 151.67C559.38 154.44 559.08 156.27 558.48 157.15C557.9 158.05 557.16 158.69 556.28 159.13C555.36 159.56 554.32 159.77 553.1 159.77C551.97 159.77 550.98 159.61 550.08 159.28C549.18 158.94 548.52 158.5 548.05 157.91C547.59 157.33 547.36 156.73 547.36 156.12L547.36 155.92L549.62 155.92L549.62 156.1C549.62 156.7 549.95 157.18 550.61 157.53C551.26 157.9 552.07 158.08 553.07 158.08C553.9 158.08 554.58 157.93 555.16 157.65C555.76 157.38 556.23 156.92 556.57 156.3C556.92 155.69 557.11 154.54 557.11 152.9ZM557.11 146.97C557.11 145.53 556.72 144.36 555.98 143.47C555.25 142.57 554.33 142.12 553.3 142.12C552.19 142.12 551.28 142.59 550.55 143.48C549.8 144.38 549.45 145.64 549.45 147.29C549.45 148.32 549.58 149.21 549.88 149.99C550.18 150.76 550.63 151.35 551.24 151.75C551.87 152.15 552.54 152.35 553.25 152.35C554.4 152.35 555.33 151.85 556.04 150.86C556.76 149.86 557.11 148.56 557.11 146.97M565.24 154.13L562.97 154.13L562.97 140.63L565.24 140.63L565.24 143.02C565.62 142.32 566.02 141.79 566.47 141.41C566.92 141.03 567.38 140.74 567.88 140.54C568.38 140.36 568.9 140.26 569.41 140.26C569.89 140.26 570.29 140.31 570.64 140.46L570.64 142.79C570.11 142.52 569.53 142.4 568.95 142.4C568.08 142.4 567.25 142.79 566.44 143.52C565.64 144.25 565.24 145.58 565.24 147.45ZM578.41 154.51C576.63 154.51 575.12 153.91 573.86 152.72C572.6 151.5 571.98 149.73 571.98 147.37C571.98 145.01 572.6 143.25 573.86 142.05C575.12 140.84 576.63 140.26 578.41 140.26C580.2 140.26 581.72 140.84 582.98 142.05C584.22 143.25 584.85 145.01 584.85 147.37C584.85 149.73 584.22 151.5 582.98 152.72C581.72 153.91 580.2 154.51 578.41 154.51M578.41 152.63C579.64 152.63 580.62 152.15 581.37 151.19C582.11 150.23 582.48 148.95 582.48 147.37C582.48 145.79 582.11 144.55 581.37 143.57C580.62 142.6 579.64 142.14 578.41 142.14C577.2 142.14 576.22 142.6 575.46 143.57C574.71 144.55 574.34 145.79 574.34 147.37C574.34 148.95 574.71 150.23 575.46 151.19C576.22 152.15 577.2 152.63 578.41 152.63M590.27 154.13L586.37 140.63L588.74 140.63L591.15 149.03L591.46 151.04L591.71 151.04L592.08 149.03L594.5 140.63L596.78 140.63L599.5 149.01L599.97 151.04L600.2 151.04L600.56 149.01L602.97 140.63L605.11 140.63L601.23 154.13L598.92 154.13L596.13 145.31L595.75 143.35L595.55 143.35L595.15 145.31L592.56 154.13ZM617.54 153.55L611.67 140.63L614.18 140.63L618.75 150.66L623.03 140.63L625.31 140.63L619.56 154.14C618.78 155.97 618.15 157.18 617.64 157.76C617.1 158.36 616.56 158.78 615.97 159.03C615.39 159.26 614.61 159.39 613.65 159.39L611.94 159.39L611.94 157.5L613.22 157.5C613.85 157.5 614.4 157.43 614.86 157.27C615.34 157.1 615.74 156.83 616.06 156.47C616.36 156.1 616.77 155.31 617.3 154.08ZM633.18 154.51C631.4 154.51 629.87 153.91 628.61 152.72C627.37 151.5 626.74 149.73 626.74 147.37C626.74 145.01 627.37 143.25 628.61 142.05C629.87 140.84 631.4 140.26 633.18 140.26C634.96 140.26 636.47 140.84 637.73 142.05C638.97 143.25 639.62 145.01 639.62 147.37C639.62 149.73 638.97 151.5 637.73 152.72C636.47 153.91 634.96 154.51 633.18 154.51M633.18 152.63C634.39 152.63 635.39 152.15 636.13 151.19C636.87 150.23 637.25 148.95 637.25 147.37C637.25 145.79 636.87 144.55 636.13 143.57C635.39 142.6 634.39 142.14 633.18 142.14C631.95 142.14 630.97 142.6 630.22 143.57C629.48 144.55 629.09 145.79 629.09 147.37C629.09 148.95 629.48 150.23 630.22 151.19C630.97 152.15 631.95 152.63 633.18 152.63M651.25 140.63L653.52 140.63L653.52 154.13L651.25 154.13L651.25 151.77C650.78 152.5 650.32 153.05 649.87 153.41C649.4 153.76 648.94 154.04 648.46 154.24C647.97 154.43 647.46 154.51 646.9 154.51C645.63 154.51 644.55 154.16 643.67 153.45C642.79 152.75 642.35 151.32 642.35 149.2L642.35 140.63L644.64 140.63L644.64 148.23C644.64 150.23 644.9 151.4 645.42 151.82C645.95 152.23 646.6 152.45 647.39 152.45C648.06 152.45 648.71 152.25 649.3 151.85C649.9 151.47 650.37 150.92 650.73 150.21C651.06 149.49 651.25 148.53 651.25 147.27ZM659.4 154.13L657.12 154.13L657.12 140.63L659.4 140.63L659.4 143.02C659.78 142.32 660.18 141.79 660.63 141.41C661.08 141.03 661.54 140.74 662.04 140.54C662.56 140.36 663.05 140.26 663.57 140.26C664.05 140.26 664.45 140.31 664.8 140.46L664.8 142.79C664.25 142.52 663.7 142.4 663.09 142.4C662.24 142.4 661.39 142.79 660.6 143.52C659.78 144.25 659.4 145.58 659.4 147.45ZM674.68 154.13L672.4 154.13C672.44 153.7 672.49 153.15 672.5 152.52C672.54 151.87 672.57 151.35 672.57 150.96C672.59 150.56 672.6 150.28 672.6 150.14L672.6 134.62L674.88 134.62L674.88 142.97C675.38 142.2 675.84 141.64 676.29 141.31C676.7 140.96 677.19 140.69 677.7 140.51C678.21 140.34 678.76 140.26 679.33 140.26C680.37 140.26 681.32 140.54 682.17 141.09C683.03 141.66 683.7 142.49 684.19 143.6C684.67 144.71 684.91 145.97 684.91 147.35C684.91 149.39 684.41 151.11 683.4 152.47C682.42 153.83 681.02 154.51 679.23 154.51C678.63 154.51 678.08 154.43 677.57 154.26C677.05 154.09 676.59 153.85 676.21 153.51C675.79 153.18 675.36 152.62 674.88 151.77L674.79 152.75C674.76 153.3 674.73 153.75 674.68 154.13M674.88 147.39C674.88 148.91 675.21 150.18 675.87 151.16C676.54 152.15 677.48 152.63 678.7 152.63C679.79 152.63 680.71 152.2 681.44 151.32C682.17 150.46 682.53 149.16 682.53 147.42C682.53 145.41 682.17 144 681.42 143.22C680.67 142.42 679.78 142.04 678.75 142.04C678.02 142.04 677.33 142.25 676.72 142.67C676.11 143.1 675.62 143.75 675.33 144.6C675.03 145.46 674.88 146.37 674.88 147.39M696.55 140.63L698.82 140.63L698.82 154.13L696.55 154.13L696.55 151.77C696.08 152.5 695.62 153.05 695.15 153.41C694.71 153.76 694.24 154.04 693.76 154.24C693.28 154.43 692.75 154.51 692.18 154.51C690.92 154.51 689.86 154.16 688.96 153.45C688.1 152.75 687.65 151.32 687.65 149.2L687.65 140.63L689.92 140.63L689.92 148.23C689.92 150.23 690.19 151.4 690.72 151.82C691.23 152.23 691.9 152.45 692.68 152.45C693.36 152.45 693.99 152.25 694.59 151.85C695.19 151.47 695.67 150.92 696.02 150.21C696.37 149.49 696.55 148.53 696.55 147.27ZM701.58 150.56L703.86 150.56L703.86 150.62C703.86 151.19 704.07 151.67 704.52 152.05C704.97 152.45 705.73 152.63 706.79 152.63C707.74 152.63 708.49 152.4 709.09 151.95C709.65 151.5 709.95 150.97 709.95 150.36C709.95 149.53 709.38 148.95 708.24 148.6L707.08 148.23L706.3 148L704.74 147.52C702.93 146.87 702.03 145.79 702.03 144.28C702.03 143.2 702.48 142.27 703.34 141.46C704.2 140.64 705.5 140.24 707.23 140.24C708.92 140.24 710.12 140.59 710.83 141.29C711.56 141.97 711.93 142.75 711.93 143.58L711.93 143.63L709.62 143.63L709.62 143.58C709.62 143.13 709.4 142.79 708.94 142.52C708.49 142.27 707.87 142.12 707.09 142.12C706.18 142.12 705.5 142.32 705.02 142.69C704.52 143.07 704.29 143.53 704.29 144.08C704.29 144.5 704.44 144.83 704.75 145.09C705.05 145.34 705.58 145.59 706.33 145.79L707.43 146.09L708.22 146.34C709.34 146.64 710.03 146.87 710.3 146.99C710.56 147.12 710.85 147.3 711.13 147.5C711.51 147.8 711.79 148.13 711.96 148.55C712.16 148.96 712.24 149.43 712.24 149.98C712.24 151.25 711.79 152.33 710.85 153.2C709.93 154.08 708.59 154.51 706.81 154.51C705.68 154.51 704.75 154.34 704.02 154.01C703.27 153.68 702.69 153.21 702.24 152.63C701.8 152.05 701.58 151.37 701.58 150.62ZM715.16 135.36L717.42 135.36L717.42 137.64L715.16 137.64ZM715.16 140.63L717.42 140.63L717.42 154.13L715.16 154.13ZM723.3 154.13L721.03 154.13L721.03 140.63L723.3 140.63L723.3 142.97C723.78 142.24 724.25 141.67 724.7 141.32C725.16 140.98 725.63 140.71 726.12 140.51C726.61 140.34 727.15 140.26 727.77 140.26C728.62 140.26 729.38 140.43 730.06 140.78C730.74 141.12 731.27 141.62 731.64 142.3C732.02 142.97 732.2 144.05 732.2 145.53L732.2 154.13L729.93 154.13L729.93 146.51C729.93 145.29 729.84 144.45 729.68 143.93C729.53 143.43 729.21 143.03 728.73 142.75C728.27 142.47 727.75 142.32 727.2 142.32C726.54 142.32 725.89 142.52 725.29 142.9C724.7 143.28 724.21 143.83 723.85 144.53C723.48 145.21 723.3 146.21 723.3 147.5ZM744.52 150.66L746.82 150.66L746.82 150.79C746.82 151.37 746.57 151.99 746.08 152.62C745.6 153.23 744.97 153.71 744.18 154.03C743.39 154.34 742.48 154.51 741.45 154.51C739.38 154.51 737.78 153.85 736.65 152.52C735.52 151.17 734.96 149.49 734.96 147.47C734.96 145.39 735.56 143.67 736.75 142.3C737.93 140.94 739.48 140.26 741.35 140.26C742.4 140.26 743.33 140.48 744.18 140.91C745.01 141.36 745.67 142.05 746.15 142.98C746.65 143.93 746.9 145.24 746.9 146.92L746.9 147.67L737.2 147.67C737.2 149.11 737.6 150.29 738.4 151.22C739.18 152.17 740.26 152.63 741.65 152.63C742.66 152.63 743.39 152.45 743.84 152.05C744.31 151.67 744.52 151.25 744.52 150.79ZM737.35 145.97L744.72 145.97L744.72 145.71C744.72 145.06 744.56 144.46 744.26 143.88C743.94 143.28 743.53 142.84 743 142.55C742.45 142.27 741.83 142.14 741.12 142.14C740.27 142.14 739.48 142.47 738.76 143.13C738.05 143.8 737.58 144.76 737.35 145.97M749.17 150.56L751.45 150.56L751.45 150.62C751.45 151.19 751.68 151.67 752.13 152.05C752.58 152.45 753.33 152.63 754.39 152.63C755.32 152.63 756.08 152.4 756.66 151.95C757.24 151.5 757.54 150.97 757.54 150.36C757.54 149.53 756.96 148.95 755.83 148.6L754.67 148.23L753.89 148L752.33 147.52C750.52 146.87 749.62 145.79 749.62 144.28C749.62 143.2 750.07 142.27 750.93 141.46C751.8 140.64 753.09 140.24 754.8 140.24C756.51 140.24 757.71 140.59 758.42 141.29C759.14 141.97 759.5 142.75 759.5 143.58L759.5 143.63L757.21 143.63L757.21 143.58C757.21 143.13 756.98 142.79 756.51 142.52C756.07 142.27 755.47 142.12 754.7 142.12C753.79 142.12 753.08 142.32 752.59 142.69C752.13 143.07 751.88 143.53 751.88 144.08C751.88 144.5 752.03 144.83 752.35 145.09C752.64 145.34 753.19 145.59 753.92 145.79L755.02 146.09L755.82 146.34C756.93 146.64 757.61 146.87 757.89 146.99C758.16 147.12 758.42 147.3 758.71 147.5C759.09 147.8 759.39 148.13 759.55 148.55C759.74 148.96 759.83 149.43 759.83 149.98C759.83 151.25 759.37 152.33 758.46 153.2C757.53 154.08 756.18 154.51 754.4 154.51C753.29 154.51 752.35 154.34 751.6 154.01C750.87 153.68 750.29 153.21 749.84 152.63C749.41 152.05 749.17 151.37 749.17 150.62ZM761.91 150.56L764.19 150.56L764.19 150.62C764.19 151.19 764.4 151.67 764.85 152.05C765.3 152.45 766.05 152.63 767.12 152.63C768.05 152.63 768.82 152.4 769.4 151.95C769.98 151.5 770.28 150.97 770.28 150.36C770.28 149.53 769.7 148.95 768.55 148.6L767.41 148.23L766.63 148L765.05 147.52C763.26 146.87 762.36 145.79 762.36 144.28C762.36 143.2 762.81 142.27 763.67 141.46C764.53 140.64 765.83 140.24 767.56 140.24C769.23 140.24 770.45 140.59 771.16 141.29C771.87 141.97 772.22 142.75 772.22 143.58L772.22 143.63L769.95 143.63L769.95 143.58C769.95 143.13 769.73 142.79 769.27 142.52C768.8 142.27 768.19 142.12 767.42 142.12C766.53 142.12 765.83 142.32 765.33 142.69C764.85 143.07 764.62 143.53 764.62 144.08C764.62 144.5 764.77 144.83 765.08 145.09C765.38 145.34 765.91 145.59 766.66 145.79L767.76 146.09L768.55 146.34C769.67 146.64 770.35 146.87 770.63 146.99C770.89 147.12 771.16 147.3 771.44 147.5C771.82 147.8 772.12 148.13 772.31 148.55C772.47 148.96 772.57 149.43 772.57 149.98C772.57 151.25 772.11 152.33 771.18 153.2C770.25 154.08 768.9 154.51 767.14 154.51C766.01 154.51 765.08 154.34 764.34 154.01C763.6 153.68 763.02 153.21 762.57 152.63C762.14 152.05 761.91 151.37 761.91 150.62ZM543.01 86.08L532.66 124.65L547.94 124.65L555.43 96.67C555.81 95.26 556.34 93.85 557.02 92.47C557.69 91.11 558.62 89.84 559.76 88.73C561.01 87.55 562.45 86.62 564 86.03C566.17 85.24 568.36 84.88 570.46 84.95C573.25 85.01 573.08 85.01 575.11 85.23L579.22 69.78C576.37 69.27 573.21 69.49 570.07 70.4C565.51 71.81 562.69 74.83 559.7 78.32C559.95 76.29 559.35 74.47 558.04 73.24C557.35 72.49 556.51 71.91 555.56 71.51C554.66 71.1 553.65 70.88 552.56 70.86L544.22 70.86L540.65 84.2L541.46 84.15C542.03 84.13 542.51 84.35 542.77 84.76C543.02 85.11 543.11 85.58 543.01 86.08M613.47 104.19C612.57 107.18 607.09 110.2 606.76 110.37C597.51 115.04 586.43 113.61 586.83 103.2C586.88 101.5 587.15 99.76 587.59 98.02C588.89 93.22 592.04 87.39 597.41 85C602.04 82.92 608.27 82.5 612.09 84.56C614.23 85.74 615.81 87.6 616.64 89.91C616.77 90.94 616.69 92.04 616.37 93.17ZM626.15 109.79L636.38 71.61L622.3 71.61L621.36 75.16C619.4 72.74 616.24 71.05 612.97 70.25C608.68 69.2 602.94 69.9 598.01 71.46C585.27 75.46 576.92 86.14 573.76 98.02C569.41 114.51 574.76 126.33 591.9 126.3C598.01 126.28 604.73 123.59 609.7 118.59C609.63 119.27 609.7 119.94 609.86 120.53C610.36 122.29 611.56 123.59 613.18 124.37C613.9 124.7 614.68 124.88 615.53 124.92L624.29 124.92L627.83 111.68C626.77 111.53 625.87 111.07 626.15 109.79M333.49 70.86L329.32 84.15L331.11 84.15C331.61 84.17 331.91 84.4 332.16 84.76C332.42 85.11 332.51 85.58 332.39 86.08L325.13 113.19C324.78 114.55 324.68 115.88 324.85 117.15C325.17 119.75 326.18 121.88 328.04 123.49C328.87 124.22 329.98 124.63 331.24 124.65L337.32 124.65L349.28 79.98C350.69 74.78 348.03 70.7 342.6 70.86ZM369.82 90.71C370.97 88.95 372.43 87.37 374.14 86.08L374.17 86.04C377.71 83.62 383.3 82.5 386.56 83.47C389.15 84.27 391.13 86.03 392.16 88.43C392.37 88.96 392.39 89.58 392.22 90.23L388.97 103.2C388.67 104.39 388.04 105.59 387.12 106.62C384.03 109.84 378.49 111.37 374.44 111.33C370.58 111.27 367.56 109.24 366.45 105.92C365.7 103.66 365.95 100.71 366.63 98.05C367.26 95.54 368.34 93.07 369.82 90.71M403.41 71.33C398.3 72.69 396.32 76.26 395.91 77.14C394.45 71.89 388.7 69.44 383.05 69.49C373.04 69.55 363.81 75.65 358.21 85.1C350.81 97.55 347.42 117.48 360.32 123.21C362.89 124.39 365.83 124.97 368.97 124.95C374.79 124.98 379.43 123.31 384.1 118.46C383.45 121.38 382.54 124.3 381.34 127.21C378.27 134.32 370.45 134.7 365.29 133.62C362.4 133 362.01 131.56 362.2 128.74L345.87 128.74C342.4 141.62 354.49 145.87 364.8 145.97C372.73 146.06 383.75 144.3 390.68 137.01C392.24 135.35 393.58 133.55 394.68 131.64C395.73 129.85 396.56 127.99 397.17 126.1L398.65 121.16L408.11 85.79C408.26 85.31 408.61 85.03 409.04 84.75C409.94 84.18 410.19 84.18 411.32 84.13L414.87 70.86L406.75 70.86C405.66 70.86 404.53 71.01 403.41 71.33M420.44 86.37L410.17 124.65L416.05 124.65C417.31 124.63 418.61 124.27 419.87 123.61C422.58 122.18 424.77 120.18 426.48 117.76C427.31 116.6 427.93 115.34 428.27 114.07L433.67 93.9C435.13 87.59 440.2 82.55 446.74 82.59C448.37 82.57 449.9 82.9 451.19 83.58C454.18 85.36 453.17 88.9 452.37 92.17L446.54 113.99C446.19 115.25 446.13 116.53 446.32 117.71C446.71 120.17 447.75 122.19 449.65 123.61C450.54 124.29 451.69 124.65 452.97 124.65L458.93 124.65L468.83 87.74C472.03 76.23 465.72 69.57 454.79 69.49C448.62 69.42 442.04 72.29 437.34 77.62C437.59 75.1 436.64 72.89 434.77 71.61C434.1 71.11 433.26 70.86 432.33 70.86L421.83 70.86L418.26 84.18L419.04 84.15C419.56 84.15 419.97 84.4 420.14 84.81L420.15 84.86C420.45 85.28 420.54 85.81 420.44 86.37M512.92 103.94C512.02 106.92 506.52 109.94 506.19 110.1C496.94 114.77 485.88 113.34 486.26 102.95C486.33 101.24 486.6 99.51 487.06 97.77C488.34 92.95 491.49 87.14 496.84 84.73C501.49 82.65 507.72 82.26 511.54 84.3C513.68 85.49 515.24 87.35 516.09 89.65C516.22 90.69 516.14 91.79 515.82 92.9ZM525.6 109.52L535.83 71.35L521.75 71.35L520.79 74.9C518.86 72.47 515.67 70.8 512.42 70C508.13 68.94 502.39 69.63 497.44 71.2C484.7 75.2 476.35 85.88 473.21 97.77C468.86 114.24 474.21 126.06 491.34 126.03C497.46 126.01 504.18 123.32 509.15 118.34C509.08 119.02 509.15 119.69 509.31 120.28C509.81 122.04 511.01 123.34 512.63 124.1C513.33 124.45 514.13 124.63 514.98 124.65L523.74 124.65L527.28 111.43C526.22 111.28 525.32 110.82 525.6 109.52M641.56 84.15C642.06 84.18 642.48 84.43 642.69 84.83L642.71 84.86C643.03 85.23 643.13 85.74 643.01 86.29L632.73 124.65L637.15 124.65C638.44 124.63 639.82 124.34 641.15 123.8C644.06 122.66 646.56 120.85 648.64 118.37C649.6 117.26 650.3 115.98 650.67 114.67L656.73 92.05C657.34 89.78 658.42 87.15 660.3 85.23C661.11 84.4 662.07 83.73 663.1 83.32C664.55 82.72 665.66 82.62 667.06 82.59C674.16 82.52 673.25 86.99 671.9 92.47L663.29 124.65L678.55 124.65L687.15 92.52C687.75 89.96 689.09 87.45 691.04 85.29C692.98 83.22 695.97 82.55 698.38 82.59C700.15 82.6 701.66 83.34 702.54 84.61C703.12 85.54 703.39 86.67 703.27 87.9C703.17 89.3 702.93 90.71 702.54 92.15L696.71 113.87C696.38 115.17 696.33 116.45 696.56 117.63C697.06 120.27 698.23 122.24 700.28 123.62C701.23 124.27 702.41 124.63 703.71 124.65L709.09 124.65L718.98 87.74C722.19 76.24 715.89 69.55 704.95 69.49C700.02 69.44 694.57 71.73 690.49 75.71L688.89 77.32L687.55 74.47C685.57 70.7 681.02 69.49 676.47 69.49C672.27 69.49 668.4 70.85 664.5 73.49C662.62 74.77 661.24 76.03 659.75 77.77C659.96 75.03 658.79 72.69 656.56 71.53C655.81 71.1 654.95 70.86 654 70.86L643.69 70.86L640.12 84.15ZM262.59 120.92C265 122.61 267.77 123.85 270.81 124.63C274.72 125.63 278.87 126.11 283.18 126.06C293.55 125.93 306.38 122.31 313.49 111.8C315.45 108.88 316.86 105.72 317.61 102.55C319.85 94.2 317.44 88.2 310.44 85.29C308.39 84.43 306.27 83.7 304.06 83.14L288.2 78.97C286.69 78.65 285.33 78.05 284.15 77.22C282.79 76.16 282.69 74.3 283.2 72.47C285.63 64.02 297.91 64.24 302.78 65.68C305.84 66.58 308.61 68.97 307.65 72.74L305.9 79.2L321.55 79.2L323.32 72.62C324.6 67.31 323.65 62.26 320.71 58.67C316.1 53.08 309.09 51.32 301.25 51.37C289.05 51.43 275.75 55.52 269.48 69.12C268.82 70.55 268.27 72.03 267.86 73.49C266.84 76.81 266.64 80.1 267.26 83.09C267.81 85.49 269.04 87.55 270.83 89.08C272.61 90.64 274.75 91.82 277.14 92.54L284.83 94.68L291.8 96.42L296.45 97.77C298.35 98.31 300.94 99.43 301.7 101.34C302.43 103.11 301.27 106.48 299.43 108.41C297.33 110.6 293.71 111.77 290.91 112.16C286.41 112.79 278 113.03 275.89 109.37C275.51 108.68 275.45 107.81 275.71 106.93L277.47 100.34L260.57 100.34L258.23 109.14C256.91 114.09 259.09 118.49 262.59 120.92M335.28 59.07C334.6 61.46 334.95 63.76 336.23 65.42C338.97 69.15 344.63 68.85 349 65.42C353.68 61.75 354.96 56.05 352.42 52.63C349.88 49.09 344.18 49.08 339.71 52.58C339.68 52.6 339.68 52.61 339.65 52.63C337.45 54.32 335.88 56.65 335.28 59.07M762.03 103.94C761.13 106.92 755.65 109.94 755.3 110.1C746.07 114.77 734.99 113.34 735.39 102.95C735.44 101.24 735.71 99.51 736.15 97.77C737.45 92.95 740.6 87.14 745.97 84.73C750.6 82.65 756.83 82.26 760.65 84.3C762.77 85.49 764.37 87.35 765.2 89.65C765.33 90.69 765.23 91.79 764.93 92.9ZM774.71 109.52L784.93 71.35L770.84 71.35L769.9 74.9C767.96 72.47 764.78 70.8 761.55 70C757.23 68.94 751.5 69.63 746.57 71.2C733.81 75.2 725.46 85.88 722.32 97.77C717.97 114.24 723.32 126.06 740.46 126.03C746.57 126.01 753.29 123.32 758.26 118.34C758.19 119.02 758.24 119.69 758.42 120.28C758.92 122.04 760.12 123.34 761.74 124.1C762.44 124.45 763.24 124.63 764.09 124.65L772.85 124.65L776.39 111.43C775.33 111.28 774.43 110.82 774.71 109.52M797.73 66.73L800.97 66.73L800.97 67.21L799.62 67.21L799.62 70.71L799.09 70.71L799.09 67.21L797.73 67.21ZM804.75 70.71L804.75 68.36C804.75 68.24 804.77 67.74 804.77 67.36L804.75 67.36L803.64 70.71L803.11 70.71L801.98 67.38L801.96 67.38C801.96 67.74 801.98 68.24 801.98 68.36L801.98 70.71L801.45 70.71L801.45 66.73L802.23 66.73L803.36 70.1L803.39 70.1L804.52 66.73L805.29 66.73L805.29 70.71ZM569.64 28.12C569.14 23.57 566.12 21.63 561.77 21.63C558.2 21.63 554.65 22.9 554.65 27.06C554.65 30.96 559.71 31.54 564.83 32.7C569.91 33.85 574.97 35.63 574.97 41.85C574.97 48.63 568.35 51.33 562.57 51.33C555.44 51.33 549.45 47.86 549.45 40.13L553.45 40.13C553.45 45.47 557.89 47.78 562.7 47.78C566.52 47.78 570.76 46.59 570.76 42C570.76 37.63 565.67 36.87 560.61 35.77C555.53 34.66 550.41 33.18 550.41 27.36C550.41 20.91 556.16 18.07 561.94 18.07C568.43 18.07 573.38 21.13 573.65 28.12ZM590.28 30.38C585.2 30.38 583.24 34.75 583.24 39.06C583.24 43.6 585.3 47.78 590.5 47.78C595.67 47.78 597.39 43.38 597.39 38.88C597.39 34.56 595.17 30.38 590.28 30.38M579.61 27.59L583.38 27.59L583.38 30.69L583.48 30.69C584.72 28.15 587.66 27.06 590.82 27.06C597.89 27.06 601.39 32.65 601.39 39.15C601.39 45.64 597.92 51.12 590.9 51.12C588.54 51.12 585.17 50.22 583.48 47.52L583.38 47.52L583.38 59.39L579.61 59.39ZM605.71 27.59L609.28 27.59L609.28 32.44L609.37 32.44C611.19 28.73 613.72 26.91 617.82 27.06L617.82 31.06C611.72 31.06 609.5 34.53 609.5 40.34L609.5 50.57L605.71 50.57ZM621.07 27.59L624.84 27.59L624.84 50.57L621.07 50.57ZM624.84 23.45L621.07 23.45L621.07 18.82L624.84 18.82ZM630.72 27.59L634.27 27.59L634.27 31.22L634.36 31.22C635.97 28.38 638.54 27.06 641.83 27.06C647.89 27.06 649.75 30.53 649.75 35.46L649.75 50.57L645.97 50.57L645.97 35.01C645.97 32.2 644.19 30.38 641.3 30.38C636.72 30.38 634.51 33.45 634.51 37.58L634.51 50.57L630.72 50.57ZM671.56 38.61C671.56 34.56 669.78 30.38 665.01 30.38C660.16 30.38 658.2 34.35 658.2 38.75C658.2 42.88 659.73 47.52 664.7 47.52C669.68 47.52 671.56 42.93 671.56 38.61M675.29 48.63C675.29 56.1 671.87 59.92 664.61 59.92C660.3 59.92 655.31 58.18 655.1 53.16L658.89 53.16C659.05 55.92 662.34 56.9 664.83 56.9C669.78 56.9 671.74 53.34 671.74 48.18L671.74 46.67L671.64 46.67C670.39 49.46 667.37 50.85 664.48 50.85C657.62 50.85 654.2 45.47 654.2 39.2C654.2 33.77 656.88 27.04 664.83 27.04C667.74 27.04 670.31 28.34 671.69 30.88L671.64 30.88L671.74 30.88L671.74 27.59L675.29 27.59ZM703.76 50.59L699.75 50.59L695.09 32.3L695 32.3L690.37 50.59L686.29 50.59L678.9 27.59L683.08 27.59L688.28 46.4L688.36 46.4L692.99 27.59L697.13 27.59L701.95 46.4L702.03 46.4L707.19 27.59L711.1 27.59ZM724.18 47.78C728.13 47.78 731.34 44.66 731.34 39.1C731.34 33.5 728.13 30.38 724.18 30.38C720.23 30.38 717.02 33.5 717.02 39.1C717.02 44.66 720.23 47.78 724.18 47.78M724.18 27.04C731.47 27.04 735.34 32.34 735.34 39.1C735.34 45.82 731.47 51.1 724.18 51.1C716.89 51.1 713.02 45.82 713.02 39.1C713.02 32.34 716.89 27.04 724.18 27.04M749.72 47.78C753.67 47.78 756.88 44.66 756.88 39.1C756.88 33.5 753.67 30.38 749.72 30.38C745.75 30.38 742.55 33.5 742.55 39.1C742.55 44.66 745.75 47.78 749.72 47.78M749.72 27.04C757.01 27.04 760.88 32.34 760.88 39.1C760.88 45.82 757.01 51.1 749.72 51.1C742.41 51.1 738.55 45.82 738.55 39.1C738.55 32.34 742.41 27.04 749.72 27.04M775.21 47.78C780.28 47.78 782.24 43.41 782.24 39.1C782.24 34.56 780.19 30.38 774.98 30.38C769.82 30.38 768.09 34.79 768.09 39.28C768.09 43.6 770.31 47.78 775.21 47.78M785.87 50.59L782.1 50.59L782.1 47.47L782 47.47C780.76 50.01 777.84 51.1 774.66 51.1C767.59 51.1 764.09 45.51 764.09 39.01C764.09 32.52 767.56 27.04 774.58 27.04C776.94 27.04 780.33 27.94 782 30.66L782.1 30.66L782.1 18.82L785.87 18.82Z","x":5,"y":5,"w":800.29,"h":176.68},"icons":{"down":["M6 9.5l6 6 6-6"],"card":["M4 5H20A2 2 0 0 1 22 7V17A2 2 0 0 1 20 19H4A2 2 0 0 1 2 17V7A2 2 0 0 1 4 5Z","M2 10h20M6 15h4"],"user":["M8 8A4 4 0 1 0 16 8A4 4 0 1 0 8 8Z","M4 21c.6-4.2 3.7-6.5 8-6.5s7.4 2.3 8 6.5"],"doc":["M7 3H17A2 2 0 0 1 19 5V19A2 2 0 0 1 17 21H7A2 2 0 0 1 5 19V5A2 2 0 0 1 7 3Z","M9 8h6M9 12h6M9 16h6"],"pin":["M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0z","M9 10A3 3 0 1 0 15 10A3 3 0 1 0 9 10Z"],"box":["M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z","m3.3 7 8.7 5 8.7-5M12 22V12"]},"shop":{"name":"Signarama Springwood","payee":"The Trustee for Cargill Investment Trust","bsb":"014218","account":"306470312","abn":"38 870 286 244","email":"admin.springwood@signarama.com.au"}};

// ===== Email modal flow =====
(function () {
  'use strict';
  // Tampermonkey runs @require files in its own scope, so pdf-lib's PDFLib is a local name there, not window.PDFLib.
  const lib = (typeof PDFLib !== 'undefined' && PDFLib) || window.PDFLib;
  if (!lib) { console.error('[CB email PDF] pdf-lib did not load (check the @require line / network).'); return; }
  const core = CBQuotePdfCore(lib);
  const fk = (typeof fontkit !== 'undefined' && fontkit) || window.fontkit;
  const white = fk ? CBWhiteQuote(lib, fk, CB_WHITE_ASSETS) : null;
  if (!white) console.error('[CB email PDF] fontkit did not load, so the white design is off.');
  const pdfName = () => (S && S.originalName) || (el(ID.name) && el(ID.name).value) || '';
  const hasWhite = () => /^(QT|EST|INV)-?\d/i.test(pdfName()); // quotes and invoices
  const $ = window.jQuery;
  const C = { red: '#c00000', green: '#0a7a2f', grey: '#8a8a8a' };
  const ID = { modal: 'clientEmailFormOneModal', name: 'txtClientEmailFormOneAttachmentName', subject: 'txtClientEmailFormOneSubject', send: 'btnClientEmailFormOne', reason: 'hfClientEmailCbEmailReason', list: 'divClientEmailAttachments', files: 'divHTMLFileObjs', print: 'hlPrintInvoice' };
  const el = (id) => document.getElementById(id);

  // State for the open modal. Reset every time the modal closes.
  let S = null;
  const fresh = () => ({ originalName: '', shownNo: '', removed: false, busy: false, auto: false, seen: '', file: null, docN: null, bytes: null });

  // ---- Send button: greyed out while the quote PDF is removed and nothing has been re-attached ----
  function pdfsAttached() { return [...document.querySelectorAll('#' + ID.list + ' .attachName')].filter((s) => /\.pdf$/i.test(s.textContent.trim())).length; }
  function blocked() { return S && (S.busy || (S.removed && !pdfsAttached())); }
  function syncSend() {
    const b = el(ID.send); if (!b || !S) return;
    if (blocked()) {
      b.disabled = true; b.setAttribute('data-cbpdf-block', '1');
      b.title = S.busy ? 'Making the PDF…' : 'Attach the edited quote PDF first';
    } else if (b.getAttribute('data-cbpdf-block')) {
      b.removeAttribute('data-cbpdf-block'); b.disabled = false; b.title = '';
    }
  }
  // Belt and braces: even if something re-enables the button, sending is refused while blocked.
  function ensureWrap() {
    if (typeof window.SendClientEmailFormEmail !== 'function' || window.SendClientEmailFormEmail._cbpdf) return;
    const orig = window.SendClientEmailFormEmail;
    window.SendClientEmailFormEmail = function () {
      if (blocked()) { setMsg(S.busy ? 'The PDF is still being made. Send again in a moment.' : 'The PDF was removed. Attach the edited PDF (or Restore original) before sending.', true); syncSend(); return; }
      // CoreBridge's server attaches its own estimate/invoice PDF to every "Estimate" (or "Invoice") email,
      // whatever the attachment name says. When our edited PDF replaces it, send as the "Action Needed"
      // email type instead, which carries no server PDF (tested 28 Nov 2026). Subject, body, recipients and
      // our attachment are unchanged. The type is put back straight after, as CoreBridge reads it synchronously.
      const hf = el(ID.reason);
      const swap = S && S.removed && pdfsAttached() && hf && /^CUST_ORDER_(ESTIMATE|INVOICE)$/.test(hf.value);
      const was = hf && hf.value;
      if (swap) hf.value = 'CUST_ACTION_NEEDED';
      try { return orig.apply(this, arguments); } finally { if (swap) hf.value = was; }
    };
    window.SendClientEmailFormEmail._cbpdf = true;
  }

  function setMsg(t, bad) { const m = el('cbpdf-msg'); if (m) { m.textContent = t; m.className = 'cbpdf-msg ' + (bad ? 'is-error' : 'is-ok'); } }

  // ---- Attachment helpers (use CoreBridge's own attachment list so its upload code sends the file) ----
  function attachFile(file) {
    const A = window.cbEmailAttachment;
    const n = document.querySelectorAll('input[name="docs"]').length + 1 + Math.floor(Math.random() * 1000) + 100;
    const input = document.createElement('input'); input.type = 'file'; input.id = 'docs_' + n; input.name = 'docs';
    const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
    el(ID.files).appendChild(input);
    if (!A.AddToList(file.name, n)) { input.remove(); throw new Error('An attachment called ' + file.name + ' is already on this email. Remove it first.'); }
    A.attachmentSize = (A.attachmentSize || 0) + file.size;
    const item = el('docsObjId_' + n); if (item) item.setAttribute('data-cbpdf', '1');
    return n;
  }
  function detachFile(n) {
    const item = el('docsObjId_' + n); const close = item && item.querySelector('.eClose');
    if (close) window.cbEmailAttachment.Remove($(close));
    else { const i = el('docs_' + n); if (i) i.remove(); }
  }

  // Removing the fixed PDF: CoreBridge sends $('#txtClientEmailFormOneAttachmentName').val() as AttachmentName.
  // A blank value still makes the server attach its own PDF (it arrives as an unnamed file), so the input is
  // taken out of the page: .val() is then undefined and AttachmentName is left out of the request.
  // A placeholder keeps its spot; the input goes back on Restore and whenever the modal closes.
  function putInputBack() {
    const ph = el('cbpdf-attach-placeholder');
    if (ph && S && S.inputEl) { S.inputEl.value = S.originalName; ph.replaceWith(S.inputEl); }
    else if (ph && window._cbpdfInput) { window._cbpdfInput.value = window._cbpdfInput.dataset.cbpdfOrig || ''; ph.replaceWith(window._cbpdfInput); }
  }
  function removeOriginal() {
    const inp = el(ID.name); if (!inp || S.removed) return;
    S.originalName = S.originalName || inp.value; S.inputEl = inp;
    window._cbpdfInput = inp; inp.dataset.cbpdfOrig = S.originalName;
    const ph = document.createElement('span'); ph.id = 'cbpdf-attach-placeholder';
    ph.innerHTML = '<s style="color:#8f8f8f">' + String(S.originalName).replace(/[&<>]/g, '') + '</s> <span style="color:#c00000">removed</span>';
    inp.replaceWith(ph);
    S.removed = true; render();
  }
  // Only the number in the subject is changed, so anything typed there is kept.
  function setSubjectNo(from, to) { const sub = el(ID.subject); if (sub && from && to && from !== to) sub.value = sub.value.split(from).join(to); S.shownNo = to; }
  function restoreOriginal() {
    if (S.docN) { detachFile(S.docN); S.docN = null; }
    putInputBack();
    setSubjectNo(S.shownNo, S.originalName.replace(/\.pdf$/i, ''));
    S.removed = false; S.file = null; render(); setMsg("CoreBridge's own PDF is attached.");
  }

  async function getPdf(href) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000);
    try {
      const res = await fetch(new URL(href, location.href).href, { credentials: 'same-origin', signal: stop.signal }), buf = new Uint8Array(await res.arrayBuffer());
      if (!res.ok || String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) !== '%PDF') throw new Error('CoreBridge did not return a PDF (' + res.status + ')');
      return buf;
    } catch (e) { throw e.name === 'AbortError' ? new Error('CoreBridge took too long to make the PDF') : e; } finally { clearTimeout(timer); }
  }

  // the order page keeps every product's summary as it was typed, in a hidden field beside its name
  function summaries() {
    return [...document.querySelectorAll('.ov-product-description')].map((e) => { const f = e.querySelector('input[type="hidden"]'); return { name: (e.querySelector('.description-ellipsis') || e).textContent.replace(/\s+/g, ' ').trim(), html: f ? f.value : '' }; });
  }
  async function makeWhite(buf, number, opts) {
    const q = await white.read(buf);
    if (number && q.number !== number) throw new Error('the PDF says ' + q.number + ' but this page is for ' + number);
    white.addHtml(q, summaries());
    return { ...(await white.build(q, opts)), q };
  }

  // Makes the new PDF first and only then swaps it in, so CoreBridge's own PDF stays attached until there's something to replace it.
  // Runs by itself when the window opens (see autoStart), and from the button after that.
  async function makeAndAttach() {
    if (S.busy) return;
    if (S.grouped) { setMsg(GROUPED, true); return; }
    const me = S, suffix = cleanSuffix(el('cbpdf-suffix').value); // me: the window can be closed while this runs
    const useWhite = !!(white && hasWhite() && el('cbpdf-white').checked), badge = el('cbpdf-disc').checked; // the grey line goes whenever the badge is drawn
    const print = el(ID.print);
    if (!print) { setMsg("Could not find the Print link on this page, so CoreBridge's own PDF is still attached.", true); return; }
    S.originalName = S.originalName || (el(ID.name) ? el(ID.name).value : ''); S.busy = true; render(); syncSend(); setMsg('Making the ' + (useWhite ? 'white design' : 'edited PDF') + '…');
    try {
      const buf = await getPdf(print.getAttribute('href')), number = me.originalName.replace(/\.pdf$/i, '');
      let made;
      if (useWhite) {
        made = await makeWhite(buf, number, { suffix, badge });
      } else made = await core.edit(buf, { number: number || undefined, suffix, styleDiscount: badge });
      if (S !== me) return; // the window was closed meanwhile
      const { bytes, report } = made, newNo = useWhite ? made.number : report.newNumber || number || 'Quote', name = newNo + '.pdf';
      if (S.docN) { detachFile(S.docN); S.docN = null; }
      removeOriginal();
      S.file = new File([bytes], name, { type: 'application/pdf' }); S.bytes = bytes;
      S.docN = attachFile(S.file);
      setSubjectNo(S.shownNo || number, newNo); // "... QT-22169" -> "... QT-22169A"
      if (useWhite) {
        const k = made.q.items.length;
        setMsg('Attached ' + name + ' in the white design (' + made.pages + ' pages): ' + k + ' product' + (k === 1 ? '' : 's') + ', total ' + made.q.grand.amt + '. Check it with Preview.' + (made.notes.length ? ' ' + made.notes.join('. ') + '.' : ''));
        return;
      }
      const bits = [];
      if (suffix) bits.push(report.numberRuns ? 'number ' + newNo : 'number not found in the PDF');
      if (badge) bits.push(report.discounts + ' discount badge' + (report.discounts === 1 ? '' : 's'));
      if (badge && report.greyLines) bits.push(report.greyLines + ' grey line(s) removed');
      setMsg('Attached ' + name + ' (' + Math.round(bytes.length / 1024) + ' KB): ' + bits.join(', ') + '. Check it with Preview.');
    } catch (e) {
      console.error('[CB email PDF]', e);
      if (S !== me) return;
      restoreOriginal();
      setMsg((useWhite ? 'White design not used: ' : 'Could not make the PDF: ') + e.message + ". CoreBridge's own PDF is still attached." + (useWhite ? ' To use its layout with the suffix and badge, untick White design.' : ''), true);
    } finally { me.busy = false; if (S === me) { render(); syncSend(); } }
  }

  // The small "email" link in the Grouped Products box opens the same window, but its PDF is another report
  // (Invoice_v2_Grouped_en_US). The Print link gives the itemised one, which must not go out in its place.
  let groupedClick = false;
  document.addEventListener('click', (e) => { const a = e.target && e.target.closest && e.target.closest('#lnkGroupedProductInvoiceEmail, #hlEmailInvoiceOrEstimate'); if (a) groupedClick = a.id === 'lnkGroupedProductInvoiceEmail'; }, true);
  const GROUPED = "This is the Grouped Products email, which has its own PDF layout, so CoreBridge's own PDF stays attached.";

  // Email Estimate and Email Invoice (both just "Email" in CoreBridge's own page) use these two email types. The others carry no PDF.
  // CoreBridge fills the window in after opening it, so wait until the type and the PDF's name have stayed the same for one tick.
  function autoStart() {
    if (S.auto || S.busy || S.removed) return;
    const reason = (el(ID.reason) || {}).value || '', key = reason + '|' + pdfName();
    if (!/^CUST_ORDER_(ESTIMATE|INVOICE)$/.test(reason) || !hasWhite() || !/\.pdf$/i.test(pdfName())) return;
    if (S.seen !== key) { S.seen = key; return; }
    S.auto = true;
    if (S.grouped) { setMsg(GROUPED, true); return; }
    if (!white) { setMsg("White design not used: a library it needs did not load. CoreBridge's own PDF is still attached.", true); return; }
    makeAndAttach();
  }

  // ---- Print Estimate / Print Invoice ----
  // The tab runs its own small script and makes its own blob address, so it goes on working after the order page is left.
  const PRINT_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Making the PDF…</title><style>
  html,body{height:100%;margin:0}body{display:flex;flex-direction:column;background:#111;color:#f4f4f4;font:14px/1.4 "Segoe UI",Arial,sans-serif}
  header{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:8px 14px;background:#1b1b1d;border-bottom:1px solid #000}
  #msg{flex:1 1 240px}#msg.bad{color:#ffb0a8}header>[hidden]{display:none}
  button,a.b{font:600 13px/1 "Segoe UI",Arial,sans-serif;color:#fff;background:#2a2a2d;border:1px solid #000;border-radius:6px;padding:9px 14px;text-decoration:none;cursor:pointer;box-shadow:inset 0 1px 2px #6a6a70}
  #print{background:#1f57c8}button:focus-visible,a.b:focus-visible{outline:2px solid #fff;outline-offset:2px}iframe{flex:1;border:0;width:100%;background:#2a2a2d}
  </style></head><body><header><span id="msg" role="status">Making the PDF…</span><button type="button" id="print" hidden>Print</button><a class="b" id="save" hidden>Save</a><a class="b" id="own" hidden>CoreBridge's own PDF</a></header><iframe id="pdf" title="PDF"></iframe>
  <script>
  var el = function (id) { return document.getElementById(id); }, own = '', shown = false; // Chrome's own PDF bar is off: its download button names the file after the blob's address, a row of random letters
  function start(href) { own = href; el('own').href = href; setTimeout(function () { if (!shown) location.replace(own); }, 60000); } // the order page was left before the PDF was made
  function show(o) {
    shown = true; document.title = o.title; el('msg').textContent = o.msg; el('msg').className = o.bad ? 'bad' : '';
    var url = URL.createObjectURL(new Blob([o.bytes], { type: 'application/pdf' })); el('pdf').src = url + '#toolbar=0';
    el('save').href = url; el('save').download = o.name; el('save').textContent = 'Download ' + o.name; el('save').hidden = el('print').hidden = false; el('own').hidden = !!o.bad || !own;
  }
  function printPdf() { var w = el('pdf').contentWindow; w.focus(); w.print(); }
  el('print').onclick = printPdf;
  addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && shown) { e.preventDefault(); el('save').click(); return; } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && shown) { e.preventDefault(); printPdf(); } });
  </scr` + `ipt></body></html>`;
  async function printWhite(tab, href, number) {
    let buf = null;
    try {
      buf = await getPdf(href);
      const made = await makeWhite(buf, number, { badge: true }), k = made.q.items.length;
      const slip = made.q.kind === 'slip', name = made.number + (slip ? ' Packing Slip' : '');
      if (!tab.closed) tab.show({ bytes: made.bytes, name: name + '.pdf', title: name, msg: name + ': ' + k + ' product' + (k === 1 ? '' : 's') + (slip ? '' : ', total ' + made.q.grand.amt) + (made.notes.length ? '. ' + made.notes.join('. ') + '.' : '') });
    } catch (e) {
      console.error('[CB email PDF]', e);
      if (tab.closed) return;
      if (!buf) { tab.location.replace(href); return; } // let CoreBridge show its own error
      tab.show({ bytes: buf, name: (number || 'CoreBridge') + '.pdf', title: number || 'CoreBridge PDF', bad: true, msg: 'White design not used: ' + e.message + ". This is CoreBridge's own PDF." });
    }
  }
  // -> the new tab, or null when pop-ups are blocked (CoreBridge's PDF then opens as usual)
  function openTab() {
    const tab = window.open('', '_blank'); if (!tab) return null;
    tab.document.open(); tab.document.write(PRINT_PAGE); tab.document.close(); return tab;
  }
  function openWhite(address) {
    const tab = openTab(), href = new URL(address, location.href).href; if (!tab) return null;
    tab.start(href);
    printWhite(tab, href, (document.title.match(/\b(?:QT|EST|INV)-?\d{3,}\w*/i) || [''])[0]);
    return tab;
  }
  const isPlainClick = (e) => !e || !(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('#' + ID.print + ', a[id^="lnkPackingSlip_"]');
    if (!a || !white || e.defaultPrevented || !isPlainClick(e)) return; // already handled: a second copy of this script
    if (!/RenderReport\.aspx/i.test(a.getAttribute('href') || '') || a.hasAttribute('disabled')) return; // CoreBridge switches the link off on a voided order
    if (openWhite(a.getAttribute('href'))) e.preventDefault();
  }, true);
  // The Packing Slip button runs CoreBridge's PackingSlip.Open, which opens the PDF with window.open. Only that call is caught, only while it runs.
  function wrapPackingSlip() {
    const P = window.PackingSlip; if (!white || !P) return;
    ['Open', 'Print'].forEach((k) => {
      const was = P[k]; if (typeof was !== 'function' || was._cbpdf) return;
      P[k] = function () {
        if (!isPlainClick(window.event)) return was.apply(this, arguments);
        const open = window.open;
        window.open = function (u) { window.open = open; const tab = /RenderReport\.aspx/i.test(u) && /[?&]ReportName=\w*PackingSlip/i.test(u) && openWhite(u); return tab || open.apply(window, arguments); };
        try { return was.apply(this, arguments); } finally { window.open = open; }
      };
      P[k]._cbpdf = true;
    });
  }

  // ---- Panel (Atlas Tools style: dark #111 card, #333 border, gold primary action, Bebas heading) ----
  // Any suffix: letters, digits, space, - _ . ( ) #, up to 15 characters. Slashes etc. would break the file name.
  function cleanSuffix(v) { return String(v || '').replace(/[^A-Za-z0-9 _.()#-]/g, '').replace(/\s+/g, ' ').slice(0, 15).replace(/^\s+|\s+$/g, ''); }
  const CSS = `
  .cbpdf{--g:#f5a900;--t:#f4f4f4;--m:#b9b9b9;--s:#8f8f8f;--b:#333;--e:#ffb0a8;--ok:#7fd99a;box-sizing:border-box;margin:8px 0;padding:12px 14px;background:#111;border:1px solid var(--b);border-radius:10px;box-shadow:0 18px 34px rgba(0,0,0,.36),inset 0 0 0 1px rgba(255,255,255,.035);color:var(--t);font:13px/1.45 Helvetica,Arial,sans-serif;text-align:left}
  .cbpdf-dock{position:fixed;z-index:1000002;width:260px;overflow:auto}
  .cbpdf-dock .cbpdf{margin:0}
  .cbpdf-dock.is-narrow .cbpdf{padding:10px 12px}
  .cbpdf *{box-sizing:border-box}.cbpdf [hidden]{display:none!important}
  .cbpdf-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
  .cbpdf-title{font-family:'Bebas Neue',AtlasBebas,Impact,'Arial Narrow',sans-serif;font-weight:400;font-size:20px;letter-spacing:.045em;text-transform:uppercase;line-height:1;color:var(--t);white-space:nowrap}
  .cbpdf-title b{color:var(--g);font-weight:400}
  .cbpdf-chip{font-size:11px;padding:2px 8px;border-radius:8px;border:1px solid var(--b);color:var(--m);white-space:nowrap}
  .cbpdf-chip.is-ready{border-color:#2f6b40;color:var(--ok)}.cbpdf-chip.is-wait{border-color:#6b3a35;color:var(--e)}
  .cbpdf-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
  .cbpdf-file{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t)}
  .cbpdf-file s{color:var(--s)}
  .cbpdf label.cbpdf-lbl{display:block;font-size:12px;color:var(--m);margin:0 0 4px;font-weight:700;letter-spacing:.02em}
  .cbpdf-field{flex:1 1 140px;min-width:0}
  .cbpdf input.cbpdf-in{width:100%;height:36px;padding:6px 10px;border:1px solid var(--b);border-radius:8px;background:linear-gradient(180deg,rgba(255,255,255,.035),rgba(255,255,255,.008)),#070707;color:var(--t);font:13px Helvetica,Arial,sans-serif;transition:border-color 160ms,box-shadow 160ms}
  .cbpdf input.cbpdf-in::placeholder{color:var(--s)}
  .cbpdf input.cbpdf-in:focus{outline:0;border-color:var(--g);box-shadow:0 0 0 3px rgba(245,169,0,.18)}
  .cbpdf-preview{font-size:12px;color:var(--m);margin-top:4px}.cbpdf-preview b{color:var(--g);font-variant-numeric:tabular-nums}
  .cbpdf-check{display:flex;gap:8px;align-items:flex-start;cursor:pointer;color:var(--t);font-size:13px;margin-top:10px}
  .cbpdf-check input{accent-color:#f5a900;width:16px;height:16px;margin:1px 0 0}
  .cbpdf-check small{display:block;color:var(--s);font-size:11px}
  .cbpdf button.cbpdf-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:8px 16px;border-radius:8px;border:1px solid var(--g);background:linear-gradient(180deg,#ffc33d,#f5a900);color:#050505;font:900 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;box-shadow:0 0 24px rgba(245,169,0,.16);transition:transform 180ms,box-shadow 180ms}
  .cbpdf button.cbpdf-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 0 28px rgba(245,169,0,.26)}
  .cbpdf button.cbpdf-btn.sec{background:rgba(0,0,0,.36);color:var(--t);box-shadow:none;border-color:var(--b)}
  .cbpdf button.cbpdf-btn.sec:hover:not(:disabled){border-color:var(--g);background:rgba(245,181,0,.1)}
  .cbpdf button.cbpdf-btn.sm{min-height:28px;padding:5px 10px;font-size:11px}
  .cbpdf button.cbpdf-btn:disabled{opacity:.55;cursor:not-allowed}
  .cbpdf button.cbpdf-btn:focus-visible,.cbpdf-check input:focus-visible{outline:2px solid var(--g);outline-offset:2px}
  .cbpdf-msg{margin-top:8px;font-size:12px;color:var(--m)}.cbpdf-msg.is-error{color:var(--e)}.cbpdf-msg.is-ok{color:var(--ok)}
  .cbpdf-msg:empty{display:none}
  #btnClientEmailFormOne[data-cbpdf-block]{opacity:.45!important;filter:grayscale(1)!important;cursor:not-allowed!important}
  @media (prefers-reduced-motion:reduce){.cbpdf *{transition:none!important}.cbpdf button.cbpdf-btn:hover{transform:none!important}}`;
  function addCss() { if (el('cbpdf-css')) return; const st = document.createElement('style'); st.id = 'cbpdf-css'; st.textContent = CSS; document.head.appendChild(st); }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function render() {
    const p = el('cbpdf-panel'); if (!p || !S) return;
    const inp = el(ID.name);
    const orig = S.originalName || (inp && inp.value) || '';
    p.querySelector('#cbpdf-orig').innerHTML = S.removed ? '<s>' + esc(orig || 'PDF') + '</s>' : esc(orig || 'No PDF on this email');
    const chip = p.querySelector('#cbpdf-chip');
    if (S.busy) { chip.textContent = 'Working…'; chip.className = 'cbpdf-chip'; }
    else if (S.removed && S.docN) { chip.textContent = 'Attached'; chip.className = 'cbpdf-chip is-ready'; }
    else if (S.removed) { chip.textContent = 'No PDF attached'; chip.className = 'cbpdf-chip is-wait'; }
    else { chip.textContent = 'Original'; chip.className = 'cbpdf-chip'; }
    p.querySelector('#cbpdf-remove').hidden = S.removed;
    p.querySelector('#cbpdf-restore').hidden = !S.removed;
    p.querySelector('#cbpdf-preview').hidden = !(S.file && S.docN);
    p.querySelector('#cbpdf-make').disabled = S.busy;
    p.querySelector('#cbpdf-whiterow').hidden = !(white && hasWhite());
    p.querySelector('#cbpdf-kind').textContent = /^INV/i.test(orig) ? 'Invoice' : 'Quote';
    p.querySelector('#cbpdf-make').textContent = S.docN ? 'Update PDF' : 'Edit & re-attach PDF';
    const base = orig.replace(/\.pdf$/i, '');
    const suf = cleanSuffix(p.querySelector('#cbpdf-suffix').value);
    p.querySelector('#cbpdf-newno').innerHTML = base ? (suf ? 'New number: <b>' + esc(base + suf) + '</b>' : 'Keeps <b>' + esc(base) + '</b>') : '';
  }
  // The modal box is the nearest fixed/absolute ancestor of the form that has a size.
  function modalBox() {
    let e = el(ID.modal);
    while (e && e !== document.body) { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); if ((cs.position === 'fixed' || cs.position === 'absolute') && r.width > 200 && r.height > 200) return e; e = e.parentElement; }
    return el(ID.modal);
  }
  function place() {
    const p = el('cbpdf-panel'); if (!p) return;
    const r = modalBox().getBoundingClientRect();
    const W = 260, gap = 12, top = Math.max(8, r.top);
    let left = r.left - W - gap;
    if (left < 8) left = 8; // not enough room: overlap the modal's left edge rather than go off screen
    p.style.left = Math.round(left) + 'px'; p.style.top = Math.round(top) + 'px';
    p.style.maxHeight = Math.round(window.innerHeight - top - 8) + 'px';
  }
  window.addEventListener('resize', place);
  function inject() {
    const inp = el(ID.name); if (!inp || el('cbpdf-panel')) return;
    addCss();
    const p = document.createElement('div');
    p.id = 'cbpdf-panel';
    const inner = '<div class="cbpdf" role="group" aria-labelledby="cbpdf-title">' +
      '<div class="cbpdf-head"><span class="cbpdf-title" id="cbpdf-title"><b id="cbpdf-kind">Quote</b> PDF</span><span class="cbpdf-chip" id="cbpdf-chip" role="status"></span></div>' +
      '<div class="cbpdf-row"><span class="cbpdf-file" id="cbpdf-orig"></span>' +
      '<button type="button" class="cbpdf-btn sec sm" id="cbpdf-remove">Remove</button><button type="button" class="cbpdf-btn sec sm" id="cbpdf-restore" hidden>Restore original</button></div>' +
      '<div class="cbpdf-row"><div class="cbpdf-field"><label class="cbpdf-lbl" for="cbpdf-suffix">Number suffix</label>' +
      '<input class="cbpdf-in" id="cbpdf-suffix" maxlength="15" placeholder="e.g. A, B, -2, REV1" autocomplete="off"><div class="cbpdf-preview" id="cbpdf-newno" aria-live="polite"></div></div></div>' +
      '<label class="cbpdf-check" id="cbpdf-whiterow"><input type="checkbox" id="cbpdf-white" checked><span>White design<small>Used automatically when this window opens. Untick, then Update PDF, for CoreBridge\'s layout.</small></span></label>' +
      '<label class="cbpdf-check"><input type="checkbox" id="cbpdf-disc" checked><span>Discount badge<small>Shows the discount and saving on each discounted item. Also hides CoreBridge\'s grey discount line.</small></span></label>' +
      '<div class="cbpdf-row"><button type="button" class="cbpdf-btn" id="cbpdf-make">Edit &amp; re-attach PDF</button><button type="button" class="cbpdf-btn sec" id="cbpdf-preview" hidden>Preview</button></div>' +
      '<div class="cbpdf-msg" id="cbpdf-msg" role="status" aria-live="polite"></div></div>';
    p.innerHTML = inner;
    p.className = 'cbpdf-dock';
    document.body.appendChild(p); // docked beside the modal (see place()), so it takes no room inside it
    place();
    p.querySelector('#cbpdf-make').onclick = (e) => { e.preventDefault(); makeAndAttach(); };
    p.querySelector('#cbpdf-suffix').addEventListener('input', render);
    p.querySelector('#cbpdf-suffix').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); makeAndAttach(); } });
    p.querySelector('#cbpdf-remove').onclick = (e) => { e.preventDefault(); removeOriginal(); syncSend(); setMsg('Removed. Send stays greyed out until a PDF is attached.', true); };
    p.querySelector('#cbpdf-restore').onclick = (e) => { e.preventDefault(); restoreOriginal(); syncSend(); };
    p.querySelector('#cbpdf-preview').onclick = (e) => { e.preventDefault(); if (!S.file) return; const { file, bytes } = S, tab = openTab(); if (tab) tab.show({ bytes, name: file.name, title: file.name.replace(/\.pdf$/i, ''), msg: file.name + ', as attached to the email' }); };
    render();
  }

  let wasOpen = false;
  setInterval(() => {
    const m = el(ID.modal); const open = !!(m && $ && $(m).is(':visible') && (el(ID.name) || el('cbpdf-attach-placeholder')));
    if (open && !wasOpen) { S = fresh(); S.grouped = groupedClick; document.querySelectorAll('#' + ID.list + ' [data-cbpdf]').forEach((o) => detachFile(o.id.replace('docsObjId_', ''))); // ours, left from last time
      const old = el('cbpdf-panel'); if (old) old.remove(); }
    if (!open && wasOpen) { putInputBack(); S = null; groupedClick = false; const old = el('cbpdf-panel'); if (old) old.remove(); }
    if (!open && el('cbpdf-attach-placeholder')) putInputBack();
    wasOpen = open;
    ensureWrap();
    wrapPackingSlip();
    if (open) {
      inject();
      place();
      // If the user removes our attachment with its ×, forget it.
      if (S.docN && !el('docsObjId_' + S.docN)) { S.docN = null; render(); if (S.removed) setMsg('Edited PDF removed. Send stays greyed out until a PDF is attached.', true); }
      autoStart();
      syncSend();
    }
  }, 700);
  window.CBEmailPdf = { core, state: () => S };
})();
