/* Editgoo PDF Editor popup: opens the editor, or hands the PDF shown in this tab to it. */
const $ = (id) => document.getElementById(id);
const MAX_BYTES = 60 * 1024 * 1024;
let activeTab = null;

const looksLikePdf = (url) => {
  try {
    const u = new URL(url);
    return /^(https?|file):$/.test(u.protocol) && /\.pdf$/i.test(decodeURIComponent(u.pathname));
  } catch { return false; }
};

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}

// Runs inside the PDF tab (injected with activeTab): reads the PDF again from the same address, same origin.
async function grabPdf(maxBytes) {
  try {
    const res = await fetch(location.href, { credentials: 'include' });
    if (!res.ok) return { ok: false, reason: 'http', status: res.status };
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > maxBytes) return { ok: false, reason: 'too-big', size: buf.length };
    const head = new TextDecoder('latin1').decode(buf.subarray(0, 1024));
    if (!head.includes('%PDF-')) return { ok: false, reason: 'not-pdf' };
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    let name = 'document.pdf';
    try { name = decodeURIComponent(location.pathname.split('/').pop()) || name; } catch { /* keep default */ }
    return { ok: true, name, data: btoa(bin) };
  } catch (err) {
    return { ok: false, reason: 'fetch', message: String(err?.message || err) };
  }
}

const openEditor = async (hash = '') => {
  await chrome.tabs.create({ url: chrome.runtime.getURL(`pages/editor.html${hash}`) });
  window.close();
};

async function openTabPdf() {
  showError('');
  const fallback = 'Chrome did not let the extension read this PDF. Download it, then click “Open PDF editor” and choose the file.';
  if (!activeTab) return;
  if (activeTab.url.startsWith('file:')) {
    showError('This PDF is a file on your computer. Click “Open PDF editor” and choose the same file there.');
    return;
  }
  $('open-tab').disabled = true;
  $('open-tab').classList.add('is-busy');
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, func: grabPdf, args: [MAX_BYTES] });
    const out = res?.result;
    if (!out?.ok) {
      if (out?.reason === 'too-big') showError(`This PDF is ${EG.fmtBytes(out.size)}. Files over 60 MB can't be passed from a tab: download it and open the file in the editor.`);
      else if (out?.reason === 'not-pdf') showError('This address did not return a PDF file. Download the PDF, then open the file in the editor.');
      else showError(fallback);
      return;
    }
    const bin = atob(out.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const key = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await EGHandoff.put(key, { name: out.name, bytes });
    await openEditor(`#handoff=${key}`);
  } catch {
    showError(fallback);
  } finally {
    $('open-tab').disabled = false;
    $('open-tab').classList.remove('is-busy');
  }
}

$('open-editor').addEventListener('click', () => openEditor());
$('open-tab').addEventListener('click', openTabPdf);

(async () => {
  activeTab = await EG.activeTab().catch(() => null);
  if (activeTab?.url && looksLikePdf(activeTab.url)) {
    $('open-tab').disabled = false;
    let name = '';
    try { name = decodeURIComponent(new URL(activeTab.url).pathname.split('/').pop()); } catch { /* ignore */ }
    $('tab-hint').textContent = name ? `This tab shows “${name}”.` : 'This tab shows a PDF.';
  }
})();
