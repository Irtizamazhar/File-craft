/* Editgoo Read Aloud – page script (isolated world), injected with js/chunker.js when you start reading.
   Collects the selected text or the page's main text, keeps a map from each character back to the DOM, and
   highlights the sentence (and word) being spoken with the CSS Custom Highlight API, so the page itself is never
   modified. Nothing leaves the page except the text chunks handed to Chrome's speech engine. */
(() => {
  'use strict';
  if (globalThis.__egTts) return;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'BUTTON', 'SELECT', 'TEXTAREA', 'INPUT', 'AUDIO', 'VIDEO', 'MATH', 'OPTION']);
  const PAGE_SKIP_SEL = 'nav, aside, footer, form, header nav, [role="navigation"], [role="complementary"], [role="contentinfo"], [aria-hidden="true"], ins.adsbygoogle, [id^="div-gpt-ad"], [class*="cookie"], [class*="ad-slot"], [class~="ad"], [class~="ads"]';
  const SENTENCE = 'eg-tts-sentence';
  const WORD = 'eg-tts-word';

  let model = null; // { flat, nodes, nodeIdx, offsets, chunks }

  const isBlock = (el) => {
    const display = getComputedStyle(el).display;
    return !display.startsWith('inline') && display !== 'contents';
  };

  function blockOf(node) {
    let el = node.parentElement;
    while (el && el !== document.body && !isBlock(el)) el = el.parentElement;
    return el;
  }

  /** Main text container: article/main with most paragraph text, else the parent of most paragraphs, else body. */
  function mainElement() {
    const textOf = (el) => [...el.querySelectorAll('p, li, blockquote, pre, h1, h2, h3')].reduce((n, p) => n + (p.innerText || '').length, 0);
    let best = null;
    let bestLen = 0;
    for (const el of document.querySelectorAll('article, main, [role="main"], [itemprop="articleBody"]')) {
      if (!el.getClientRects().length) continue;
      const n = textOf(el);
      if (n > bestLen) { best = el; bestLen = n; }
    }
    const total = textOf(document.body);
    if (best && bestLen >= total * 0.4) {
      // Prefer a single <article> inside a big <main> when it holds most of the text.
      const inner = [...best.querySelectorAll('article')].map((el) => ({ el, n: textOf(el) })).sort((a, b) => b.n - a.n)[0];
      if (inner && inner.n >= bestLen * 0.6) best = inner.el;
      return best;
    }
    const byParent = new Map();
    for (const p of document.body.querySelectorAll('p')) if (p.parentElement) byParent.set(p.parentElement, (byParent.get(p.parentElement) || 0) + (p.innerText || '').length);
    let top = null;
    for (const [el, n] of byParent) if (!top || n > byParent.get(top)) top = el;
    return top && byParent.get(top) > 300 ? top : document.body;
  }

  /** Build the flat text (whitespace collapsed, a line break between blocks) with a per-character DOM map. */
  function collect(rootEl, range, skipSel) {
    const nodes = [];
    const nodeIdx = [];
    const offsets = [];
    let flat = '';
    let lastBlock = null;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (range && !range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
        for (let el = parent; el && el !== rootEl.parentElement; el = el.parentElement) if (SKIP_TAGS.has(el.tagName)) return NodeFilter.FILTER_REJECT;
        if (skipSel) {
          const skip = parent.closest(skipSel);
          if (skip && skip !== rootEl && rootEl.contains(skip)) return NodeFilter.FILTER_REJECT;
        }
        if (!parent.getClientRects().length) return NodeFilter.FILTER_REJECT; // hidden
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue;
      let from = 0;
      let to = text.length;
      if (range) {
        if (node === range.startContainer) from = range.startOffset;
        if (node === range.endContainer) to = range.endOffset;
      }
      const block = blockOf(node);
      if (lastBlock && block !== lastBlock && flat && !flat.endsWith('\n')) {
        flat += '\n';
        nodeIdx.push(nodes.length - 1);
        offsets.push(Math.max(0, (nodes[nodes.length - 1]?.nodeValue.length || 1) - 1));
      }
      lastBlock = block;
      const index = nodes.length;
      nodes.push(node);
      for (let i = from; i < to; i++) {
        const ch = text[i];
        if (/\s/.test(ch)) {
          if (!flat || /\s$/.test(flat)) continue;
          flat += ' ';
        } else flat += ch;
        nodeIdx.push(index);
        offsets.push(i);
      }
    }
    return { flat, nodes, nodeIdx, offsets };
  }

  function rangeFor(start, end) {
    if (!model || end <= start) return null;
    const range = document.createRange();
    try {
      range.setStart(model.nodes[model.nodeIdx[start]], model.offsets[start]);
      const last = end - 1;
      range.setEnd(model.nodes[model.nodeIdx[last]], model.offsets[last] + 1);
    } catch { return null; }
    return range;
  }

  function ensureStyle() {
    if (document.getElementById('eg-tts-style')) return;
    const style = document.createElement('style');
    style.id = 'eg-tts-style';
    style.textContent = `::highlight(${SENTENCE}){background-color:rgba(240,68,87,.16)}::highlight(${WORD}){background-color:rgba(240,68,87,.42)}`;
    (document.head || document.documentElement).append(style);
  }

  /** mode: 'selection' | 'page'. Returns { ok, chunks: [text], source } or { ok: false, reason }. */
  function prepare(mode) {
    clear();
    let data = null;
    let source = mode;
    const selection = document.getSelection();
    if (mode === 'selection' || (mode === 'auto' && selection && !selection.isCollapsed && selection.toString().trim())) {
      if (!selection || selection.isCollapsed || !selection.toString().trim()) return { ok: false, reason: 'no-selection' };
      const range = selection.getRangeAt(0);
      const container = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
      data = collect(container, range, null);
      source = 'selection';
    } else {
      data = collect(mainElement(), null, PAGE_SKIP_SEL);
      source = 'page';
    }
    if (!data.flat.trim()) return { ok: false, reason: 'no-text' };
    const chunks = globalThis.EGTtsChunker.split(data.flat);
    if (!chunks.length) return { ok: false, reason: 'no-text' };
    model = { ...data, chunks };
    ensureStyle();
    return { ok: true, source, chunks: chunks.map((c) => c.text) };
  }

  function highlight(index, charIndex, length) {
    if (!model || !model.chunks[index] || !window.CSS || !CSS.highlights) return false;
    const chunk = model.chunks[index];
    const sentence = rangeFor(chunk.start, chunk.end);
    if (!sentence) return false;
    CSS.highlights.set(SENTENCE, new Highlight(sentence));
    CSS.highlights.delete(WORD);
    if (charIndex >= 0) {
      let len = length > 0 ? length : 0;
      if (!len) { const m = /^\S+/.exec(chunk.text.slice(charIndex)); len = m ? m[0].length : 0; }
      const word = len ? rangeFor(chunk.start + charIndex, Math.min(chunk.end, chunk.start + charIndex + len)) : null;
      if (word) CSS.highlights.set(WORD, new Highlight(word));
    } else {
      // New sentence: scroll it into view when it is off screen.
      const rect = sentence.getBoundingClientRect();
      if (rect.height && (rect.top < 60 || rect.bottom > innerHeight - 40)) window.scrollBy({ top: rect.top - innerHeight / 3, behavior: 'smooth' });
    }
    return true;
  }

  function clear() {
    if (window.CSS && CSS.highlights) { CSS.highlights.delete(SENTENCE); CSS.highlights.delete(WORD); }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'egtts') return;
    if (msg.action === 'highlight') highlight(msg.index, msg.charIndex ?? -1, msg.length ?? 0);
    else if (msg.action === 'clear') clear();
  });

  globalThis.__egTts = { prepare, highlight, clear };
})();
