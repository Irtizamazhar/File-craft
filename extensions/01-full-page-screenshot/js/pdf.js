/* Editgoo Screenshot – minimal PDF writer: one JPEG image per page (DCTDecode), page size = image size at 96 dpi.
   No library needed. Classic script: self.EGPdf. */
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  const MAX_PT = 14400; // largest page side most PDF readers accept (200 inches)

  /**
   * pages: [{ jpeg: Uint8Array, width, height (pixels), scale (device pixel ratio, default 1) }]. Returns a Blob.
   */
  function build(pages, { title = 'Screenshot' } = {}) {
    const chunks = [];
    const offsets = [];
    let length = 0;
    const push = (data) => { const bytes = typeof data === 'string' ? enc.encode(data) : data; chunks.push(bytes); length += bytes.length; };
    const object = (num, body) => { offsets[num] = length; push(`${num} 0 obj\n`); body(); push('\nendobj\n'); };

    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'.replace(/[\u0080-\u00ff]/g, 'x')); // header + binary marker line
    const pageNums = pages.map((_, i) => 4 + i * 3);
    object(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    object(2, () => push(`<< /Type /Pages /Count ${pages.length} /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] >>`));
    const safeTitle = String(title).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, '?').slice(0, 200);
    object(3, () => push(`<< /Title (${safeTitle}) /Producer (Editgoo Screenshot) >>`));
    pages.forEach((p, i) => {
      const pageNum = pageNums[i];
      const contentNum = pageNum + 1;
      const imageNum = pageNum + 2;
      let w = (p.width / (p.scale || 1)) * 0.75;
      let h = (p.height / (p.scale || 1)) * 0.75;
      const k = Math.min(1, MAX_PT / Math.max(w, h));
      w = +(w * k).toFixed(2);
      h = +(h * k).toFixed(2);
      const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
      object(pageNum, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${imageNum} 0 R >> >> /Contents ${contentNum} 0 R >>`));
      object(contentNum, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
      object(imageNum, () => {
        push(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
        push(p.jpeg);
        push('\nendstream');
      });
    });
    const count = 4 + pages.length * 3;
    const xref = length;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
    push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  root.EGPdf = { build };
})(typeof self !== 'undefined' ? self : globalThis);
