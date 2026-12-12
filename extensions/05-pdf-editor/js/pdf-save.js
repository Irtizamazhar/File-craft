/* Editgoo PDF Editor – builds the edited PDF with pdf-lib (classic script, no DOM use).
 * Model (all coordinates are PDF user-space points, y up, as pdf.js reports them):
 *   source  { id, name, bytes: Uint8Array }
 *   page    { id, src, index, rot (extra rotation 0/90/180/270), annots: [] }
 *   text      { type:'text', x, y (baseline of the first line), angle (deg, counter-clockwise), size, color:'#rrggbb', text }
 *   highlight { type:'highlight', x, y, w, h, color }
 *   ink       { type:'ink', points:[[x,y],…], width, color }
 *   image     { type:'image', x, y (bottom-left corner), w, h, angle, src: 'data:image/png;base64,…' }
 */
(function () {
  const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
  const LINE_HEIGHT = 1.2;
  const ASCENT = 0.95; // top of a 1.2 line box above the baseline (Arial/Helvetica), in font sizes

  const norm = (deg) => ((Math.round(deg / 90) * 90) % 360 + 360) % 360;

  /** Characters the built-in Helvetica font (WinAnsi encoding) cannot write. */
  function unsupportedChars(text) {
    const bad = new Set();
    for (const ch of String(text)) {
      const c = ch.codePointAt(0);
      if (ch === '\n' || ch === '\r' || ch === '\t') continue;
      if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.includes(ch)) continue;
      bad.add(ch);
    }
    return [...bad];
  }

  function hexToRgb(PDFLib, hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')) || [0, '000000'];
    const n = parseInt(m[1], 16);
    return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }

  /** Wrap the page's existing content in q … Q so a graphics state left open by the original cannot move our drawings. */
  function isolateContent(PDFLib, page) {
    page.node.normalize();
    const ctx = page.doc.context;
    const start = ctx.register(page.createContentStream(PDFLib.pushGraphicsState()));
    const end = ctx.register(page.createContentStream(PDFLib.popGraphicsState()));
    page.node.wrapContentStreams(start, end);
  }

  /**
   * Build the output PDF. Returns { bytes: Uint8Array, replaced: [characters written as "?"] }.
   * Pages are copied into a new document, so pages that were deleted are not in the file at all.
   */
  async function build(PDFLib, sources, pages, opts = {}) {
    const { PDFDocument, StandardFonts, degrees, BlendMode } = PDFLib;
    const out = await PDFDocument.create();
    const loaded = new Map();
    for (const s of sources) {
      if (!pages.some((p) => p.src === s.id)) continue;
      loaded.set(s.id, await PDFDocument.load(s.bytes, { updateMetadata: false }));
    }
    const copies = new Map();
    for (const [srcId, doc] of loaded) {
      const list = pages.filter((p) => p.src === srcId);
      const copied = await out.copyPages(doc, list.map((p) => p.index));
      list.forEach((p, i) => copies.set(p.id, copied[i]));
    }
    const first = loaded.get(pages[0]?.src);
    const title = first?.getTitle();
    if (title) out.setTitle(title);
    out.setProducer('Editgoo PDF Editor (pdf-lib)');
    out.setCreator(opts.creator || 'Editgoo PDF Editor');

    let font = null;
    const encodable = new Map();
    const replaced = new Set();
    const images = new Map();
    const canEncode = (ch) => {
      if (!encodable.has(ch)) {
        let ok = true;
        try { font.encodeText(ch); } catch { ok = false; }
        encodable.set(ch, ok);
      }
      return encodable.get(ch);
    };

    for (const p of pages) {
      const page = out.addPage(copies.get(p.id));
      page.setRotation(degrees(norm(page.getRotation().angle + (p.rot || 0))));
      if (!p.annots?.length) continue;
      isolateContent(PDFLib, page);
      for (const a of p.annots) {
        if (a.type === 'highlight') {
          page.drawRectangle({ x: a.x, y: a.y, width: a.w, height: a.h, color: hexToRgb(PDFLib, a.color), opacity: 0.35, blendMode: BlendMode.Multiply });
        } else if (a.type === 'ink' && a.points?.length) {
          const c = hexToRgb(PDFLib, a.color);
          const ops = [PDFLib.pushGraphicsState(), PDFLib.setStrokingRgbColor(c.red, c.green, c.blue), PDFLib.setLineWidth(a.width),
            PDFLib.setLineCap(PDFLib.LineCapStyle.Round), PDFLib.setLineJoin(PDFLib.LineJoinStyle.Round), PDFLib.moveTo(a.points[0][0], a.points[0][1])];
          const pts = a.points.length === 1 ? [a.points[0], a.points[0]] : a.points.slice(1);
          for (const [x, y] of pts) ops.push(PDFLib.lineTo(x, y));
          ops.push(PDFLib.stroke(), PDFLib.popGraphicsState());
          page.pushOperators(...ops);
        } else if (a.type === 'text' && String(a.text).trim()) {
          font ||= await out.embedFont(StandardFonts.Helvetica);
          let text = '';
          for (const ch of String(a.text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ')) {
            if (ch === '\n' || canEncode(ch)) text += ch;
            else { replaced.add(ch); text += '?'; }
          }
          page.drawText(text, { x: a.x, y: a.y, size: a.size, font, color: hexToRgb(PDFLib, a.color), rotate: degrees(a.angle || 0), lineHeight: a.size * LINE_HEIGHT });
        } else if (a.type === 'image' && a.src) {
          if (!images.has(a.src)) images.set(a.src, await out.embedPng(a.src));
          page.drawImage(images.get(a.src), { x: a.x, y: a.y, width: a.w, height: a.h, rotate: degrees(a.angle || 0) });
        }
      }
    }
    const bytes = await out.save();
    return { bytes, replaced: [...replaced] };
  }

  globalThis.EGPdfSave = { build, unsupportedChars, norm, LINE_HEIGHT, ASCENT };
})();
