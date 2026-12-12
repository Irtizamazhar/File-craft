/* Editgoo Case Converter – runs in the page (isolated world) after a context-menu click.
   Injected together with js/convert.js. Replaces the selected text in text fields and editable areas;
   for ordinary page text it copies the converted text instead. Nothing leaves the page. */
(() => {
  'use strict';
  if (globalThis.__egCaseApply) return;

  const TEXT_TYPES = new Set(['text', 'search', 'url', 'tel', 'email']);

  /** The focused element, looking inside open shadow roots too. */
  function activeElement() {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    return el;
  }

  const isTextField = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT_TYPES.has(el.type)));

  function editingHost(node) {
    let el = node && (node.nodeType === 1 ? node : node.parentElement);
    while (el && !el.isContentEditable) el = el.parentElement;
    if (!el) return null;
    while (el.parentElement && el.parentElement.isContentEditable) el = el.parentElement;
    return el;
  }

  /** Small notice in the corner of the page (shadow DOM, so page styles cannot break it). */
  function toast(message, copyText) {
    document.getElementById('eg-case-toast')?.remove();
    const host = document.createElement('div');
    host.id = 'eg-case-toast';
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px;';
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      .box{font:600 13px/1.4 'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;color:#fff;background:#11182e;
        border-radius:10px;padding:10px 12px;box-shadow:0 12px 28px rgba(17,24,46,.25);display:flex;gap:10px;align-items:center;max-width:360px}
      .dot{width:8px;height:8px;border-radius:50%;background:#f04457;flex:none}
      button{font:700 12px/1 'Segoe UI',system-ui,sans-serif;border:0;border-radius:7px;padding:7px 10px;background:#f04457;color:#fff;cursor:pointer}
      button:hover{background:#d52e43}`;
    const box = document.createElement('div');
    box.className = 'box';
    box.setAttribute('role', 'status');
    const dot = document.createElement('span');
    dot.className = 'dot';
    const text = document.createElement('span');
    text.textContent = message;
    box.append(dot, text);
    if (copyText !== undefined) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Copy';
      button.addEventListener('click', async () => {
        const ok = await copy(copyText);
        text.textContent = ok ? 'Copied to the clipboard.' : 'Copy failed. Select the text and press Ctrl+C.';
        button.remove();
        setTimeout(() => host.remove(), 1800);
      });
      box.append(button);
    }
    root.append(style, box);
    document.documentElement.append(host);
    setTimeout(() => host.remove(), copyText !== undefined ? 9000 : 2600);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fall back below */ }
    const sel = document.getSelection();
    const saved = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
    document.documentElement.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    if (saved && sel) { sel.removeAllRanges(); sel.addRange(saved); }
    return ok;
  }

  function replaceInField(el, convert) {
    let start = null;
    let end = null;
    try { start = el.selectionStart; end = el.selectionEnd; } catch { /* e.g. type=email has no selection API */ }
    if (start === null || end === null) {
      const next = convert(el.value);
      if (next === el.value) return { status: 'unchanged' };
      el.value = next;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return { status: 'replaced', scope: 'field', text: next };
    }
    if (start === end) { start = 0; end = el.value.length; } // nothing selected: convert the whole field
    const original = el.value.slice(start, end);
    const converted = convert(original);
    if (converted === original) return { status: 'unchanged' };
    el.focus();
    el.setSelectionRange(start, end);
    let ok = false;
    // insertText keeps the browser's undo history (Ctrl+Z) and fires the usual input events.
    try { ok = document.execCommand('insertText', false, converted); } catch { ok = false; }
    if (!ok || el.value.slice(start, start + converted.length) !== converted) {
      el.setRangeText(converted, start, end, 'select');
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: converted }));
    }
    el.setSelectionRange(start, start + converted.length);
    return { status: 'replaced', scope: 'selection', text: converted };
  }

  function replaceInEditable(host, selection, convert) {
    const original = selection.toString();
    const converted = convert(original);
    if (converted === original) return { status: 'unchanged' };
    if (document.activeElement !== host && typeof host.focus === 'function') host.focus({ preventScroll: true });
    let ok = false;
    try { ok = document.execCommand('insertText', false, converted); } catch { ok = false; }
    if (!ok) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(converted);
      range.insertNode(node);
      selection.removeAllRanges();
      const after = document.createRange();
      after.selectNodeContents(node);
      selection.addRange(after);
      host.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: converted }));
    }
    return { status: 'replaced', scope: 'editable', text: converted };
  }

  async function apply(caseId) {
    const C = globalThis.EGCase;
    const convert = (text) => C.convert(caseId, text);
    const label = C.label(caseId);
    const el = activeElement();

    if (el && el.tagName === 'INPUT' && el.type === 'password') {
      toast('Case Converter does not change password fields.');
      return { status: 'skipped' };
    }
    if (isTextField(el)) {
      if (el.readOnly || el.disabled) {
        const text = el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? el.value.length) || el.value;
        const converted = convert(text);
        const ok = await copy(converted);
        toast(ok ? `${label}: copied to the clipboard.` : `${label} is ready.`, ok ? undefined : converted);
        return { status: ok ? 'copied' : 'shown', text: converted };
      }
      return replaceInField(el, convert);
    }

    const selection = document.getSelection();
    const selected = selection && selection.rangeCount ? selection.toString() : '';
    if (!selected) {
      toast('Select some text first, then right-click it.');
      return { status: 'empty' };
    }
    const host = editingHost(selection.getRangeAt(0).commonAncestorContainer);
    if (host) return replaceInEditable(host, selection, convert);

    // Ordinary page text cannot be changed, so the converted text goes to the clipboard.
    const converted = convert(selected);
    const ok = await copy(converted);
    if (ok) toast(`${label}: copied to the clipboard.`);
    else toast(`${label} is ready.`, converted);
    return { status: ok ? 'copied' : 'shown', text: converted };
  }

  globalThis.__egCaseApply = apply;
})();
