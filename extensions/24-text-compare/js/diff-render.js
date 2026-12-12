/* Editgoo Text Compare – renders EGTextDiff results into the DOM (popup and full page) and exports them as
   self-contained HTML. Text is always inserted as text nodes, never parsed as HTML. */
(() => {
  'use strict';
  const T = () => globalThis.EGTextDiff;
  const COLLAPSE_MIN = 9; // runs of unchanged lines longer than this are folded
  const CONTEXT = 3;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  /** Inline word ops of a changed line → fragment for the old side ('old') or the new side ('new'). */
  function wordFragment(ops, side) {
    const frag = document.createDocumentFragment();
    for (const op of ops) {
      if (op.type === 'equal') frag.append(document.createTextNode((side === 'old' ? op.old : op.new).join('')));
      else if (op.type === 'delete' && side === 'old') frag.append(el('span', op.ignored ? '' : 'dv-del-word', op.old.join('')));
      else if (op.type === 'insert' && side === 'new') frag.append(el('span', op.ignored ? '' : 'dv-ins-word', op.new.join('')));
    }
    return frag;
  }

  function codeCell(row, side) {
    const td = el('td', 'dv-code');
    const text = side === 'old' ? row.oldText : row.newText;
    if (text === undefined) return td;
    if (row.kind === 'change' && row.inline) td.append(wordFragment(row.inline, side));
    else td.textContent = text;
    if (!text.length) td.append(document.createTextNode('​')); // keep empty lines visible
    return td;
  }

  /** Folds long runs of unchanged rows; returns a list of rows and {fold, rows} placeholders. */
  function foldRows(rows, collapse) {
    if (!collapse) return rows;
    const out = [];
    let i = 0;
    while (i < rows.length) {
      if (rows[i].kind !== 'equal') { out.push(rows[i++]); continue; }
      let j = i;
      while (j < rows.length && rows[j].kind === 'equal') j++;
      const run = rows.slice(i, j);
      const keepStart = i === 0 ? 0 : CONTEXT;
      const keepEnd = j === rows.length ? 0 : CONTEXT;
      if (run.length > COLLAPSE_MIN && run.length > keepStart + keepEnd + 2) {
        out.push(...run.slice(0, keepStart), { fold: true, rows: run.slice(keepStart, run.length - keepEnd) }, ...run.slice(run.length - keepEnd));
      } else out.push(...run);
      i = j;
    }
    return out;
  }

  function foldRow(item, colspan, renderRow) {
    const tr = el('tr', 'dv-fold');
    const td = el('td', '', '');
    td.colSpan = colspan;
    const button = el('button', 'dv-fold-btn', `Show ${item.rows.length} unchanged lines`);
    button.type = 'button';
    button.addEventListener('click', () => {
      const frag = document.createDocumentFragment();
      for (const row of item.rows) frag.append(...renderRow(row));
      tr.replaceWith(frag);
    });
    td.append(button);
    tr.append(td);
    return [tr];
  }

  function noCell(n, compact) {
    if (compact) return null;
    return el('td', 'dv-no', n === undefined ? '' : String(n));
  }

  /** Column widths for fixed table layout (needed when the first row is a folded row). */
  function colgroup(table, kinds) {
    const group = el('colgroup');
    for (const kind of kinds) group.append(el('col', `dv-col-${kind}`));
    table.append(group);
  }

  function splitLines(result, opts) {
    const table = el('table', 'dv-table dv-split');
    colgroup(table, opts.compact ? ['code', 'code'] : ['no', 'code', 'no', 'code']);
    const tbody = el('tbody');
    const renderRow = (row) => {
      const tr = el('tr', `dv-row dv-${row.kind}`);
      const oldSide = row.oldText !== undefined;
      const newSide = row.newText !== undefined;
      const oldNo = noCell(row.oldNo, opts.compact);
      const oldCode = codeCell(row, 'old');
      const newNo = noCell(row.newNo, opts.compact);
      const newCode = codeCell(row, 'new');
      for (const [cell, has, cls] of [[oldNo, oldSide, 'dv-del'], [oldCode, oldSide, 'dv-del'], [newNo, newSide, 'dv-ins'], [newCode, newSide, 'dv-ins']]) {
        if (!cell) continue;
        if (!has) cell.classList.add('dv-empty');
        else if (row.kind === 'change') cell.classList.add(cls);
        tr.append(cell);
      }
      return [tr];
    };
    const cols = opts.compact ? 2 : 4;
    for (const item of foldRows(T().lineRows(result, opts), opts.collapse)) {
      tbody.append(...(item.fold ? foldRow(item, cols, renderRow) : renderRow(item)));
    }
    table.append(tbody);
    return table;
  }

  function inlineLines(result, opts) {
    const table = el('table', 'dv-table dv-unified');
    colgroup(table, opts.compact ? ['sign', 'code'] : ['no', 'no', 'sign', 'code']);
    const tbody = el('tbody');
    const line = (kind, oldNo, newNo, sign, fill) => {
      const tr = el('tr', `dv-row ${kind}`);
      const cells = [noCell(oldNo, opts.compact), noCell(newNo, opts.compact), el('td', 'dv-sign', sign)];
      const code = el('td', 'dv-code');
      fill(code);
      for (const c of [...cells, code]) {
        if (!c) continue;
        if (kind === 'dv-del' || kind === 'dv-ins') c.classList.add(kind);
        tr.append(c);
      }
      return tr;
    };
    const renderRow = (row) => {
      if (row.kind === 'equal' || row.kind === 'ignored') {
        const text = row.newText !== undefined ? row.newText : row.oldText;
        return [line('', row.oldNo, row.newNo, '', (td) => { td.textContent = text || '​'; })];
      }
      return [row];
    };
    const rows = T().lineRows(result, opts);
    const items = foldRows(rows, opts.collapse);
    // Change rows are shown unified style: all removed lines of a block, then all added lines.
    let block = [];
    const flush = () => {
      for (const row of block) if (row.oldText !== undefined) tbody.append(line('dv-del', row.oldNo, undefined, '−', (td) => { td.append(row.inline ? wordFragment(row.inline, 'old') : document.createTextNode(row.oldText || '​')); }));
      for (const row of block) if (row.newText !== undefined) tbody.append(line('dv-ins', undefined, row.newNo, '+', (td) => { td.append(row.inline ? wordFragment(row.inline, 'new') : document.createTextNode(row.newText || '​')); }));
      block = [];
    };
    const cols = opts.compact ? 2 : 4;
    for (const item of items) {
      if (item.fold) { flush(); tbody.append(...foldRow(item, cols, (row) => renderRow(row))); continue; }
      if (item.kind === 'change') { block.push(item); continue; }
      flush();
      tbody.append(...renderRow(item));
    }
    flush();
    table.append(tbody);
    return table;
  }

  /** Words/characters: flowing text with highlighted pieces. side: 'both' (inline), 'old' or 'new'. */
  function textBlock(result, side) {
    const box = el('div', 'dv-text');
    for (const op of result.ops) {
      if (op.type === 'equal') { box.append(document.createTextNode((side === 'old' ? op.old : op.new).join(''))); continue; }
      if (op.type === 'delete' && side !== 'new') box.append(op.ignored ? document.createTextNode(side === 'old' ? op.old.join('') : '') : el('del', 'dv-del-text', op.old.join('')));
      if (op.type === 'insert' && side !== 'old') box.append(op.ignored ? document.createTextNode(op.new.join('')) : el('ins', 'dv-ins-text', op.new.join('')));
    }
    return box;
  }

  function splitText(result) {
    const wrap = el('div', 'dv-panes');
    for (const [side, title] of [['old', 'Original'], ['new', 'Changed']]) {
      const pane = el('div', 'dv-pane');
      pane.append(el('div', 'dv-pane-title', title), textBlock(result, side));
      wrap.append(pane);
    }
    return wrap;
  }

  /** Render result into container. opts: { view: 'split'|'inline', compact, collapse, ignoreCase, ignoreWhitespace }. */
  function render(container, result, opts = {}) {
    container.replaceChildren();
    const view = opts.view === 'inline' ? 'inline' : 'split';
    let node;
    if (result.mode === 'lines') node = view === 'split' ? splitLines(result, opts) : inlineLines(result, opts);
    else node = view === 'split' ? splitText(result) : textBlock(result, 'both');
    container.append(node);
    return node;
  }

  // Inline styles for exported HTML (so it looks right when pasted into email, docs or a web page).
  const EXPORT_STYLES = {
    'dv-table': 'border-collapse:collapse;width:100%;font:12px/1.55 Consolas,Menlo,monospace;color:#11182e',
    'dv-no': 'color:#8a909e;text-align:right;padding:0 8px;white-space:nowrap;vertical-align:top;width:1%',
    'dv-sign': 'padding:0 4px;vertical-align:top;width:1%;white-space:nowrap',
    'dv-code': 'white-space:pre-wrap;word-break:break-word;padding:0 8px;vertical-align:top',
    'dv-del': 'background:#ffebe9',
    'dv-ins': 'background:#e6ffec',
    'dv-empty': 'background:#f6f7f9',
    'dv-del-word': 'background:#ffb8b5;border-radius:2px',
    'dv-ins-word': 'background:#9be9a8;border-radius:2px',
    'dv-text': 'white-space:pre-wrap;word-break:break-word;font:13px/1.6 Segoe UI,Arial,sans-serif;color:#11182e',
    'dv-del-text': 'background:#ffd7d5;color:#82071e;text-decoration:line-through',
    'dv-ins-text': 'background:#ccffd8;color:#055d20;text-decoration:none',
    'dv-panes': 'display:flex;gap:16px',
    'dv-pane': 'flex:1;min-width:0',
    'dv-pane-title': 'font:700 12px Segoe UI,Arial,sans-serif;color:#586074;margin-bottom:4px',
  };

  /** Self-contained HTML of the full diff (no folding), with inline styles instead of classes. */
  function exportHtml(result, opts = {}) {
    const holder = document.createElement('div');
    render(holder, result, { ...opts, collapse: false, compact: false });
    for (const node of holder.querySelectorAll('*')) {
      const styles = [...node.classList].map((c) => EXPORT_STYLES[c]).filter(Boolean);
      node.removeAttribute('class');
      if (styles.length) node.setAttribute('style', styles.join(';'));
    }
    return `<div style="font-family:Segoe UI,Arial,sans-serif">${holder.innerHTML}</div>`;
  }

  /** "+N added" / "−M removed" badges for a result (or nothing when result is null). */
  function stats(container, result) {
    container.replaceChildren();
    if (!result || !result.ok) return;
    const { added, removed } = result.stats;
    const unit = (n) => T().unitLabel(result.mode, n);
    const badge = (cls, text) => el('span', `eg-badge ${cls}`, text);
    if (result.identical) { container.append(badge('eg-badge-ok', 'Identical')); return; }
    container.append(badge('dv-stat-add', `+${added.toLocaleString()} ${unit(added)}`), badge('dv-stat-del', `−${removed.toLocaleString()} ${unit(removed)}`));
    if (!added && !removed) container.append(badge('eg-badge-muted', 'Only spacing differs'));
  }

  globalThis.EGDiffView = { render, exportHtml, stats };
})();
