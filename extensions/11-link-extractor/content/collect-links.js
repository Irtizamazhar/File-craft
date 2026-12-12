/* Injected on demand (activeTab) to read the links of the current page. Read-only: it changes nothing on the page.
   Everything is inside one expression so it can be injected again without "already declared" errors;
   the value of the last expression is returned to the popup by chrome.scripting.executeScript. */
(() => {
  const MAX_LINKS = 20000;
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const links = [];
  let truncated = false;
  for (const a of document.querySelectorAll('a[href], area[href]')) {
    if (links.length >= MAX_LINKS) { truncated = true; break; }
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw) continue;
    let url;
    try { url = new URL(raw, document.baseURI).href; } catch { continue; }
    const img = a.querySelector && a.querySelector('img[alt]');
    const text = clean(a.textContent) || clean(a.getAttribute('aria-label')) || clean(a.getAttribute('title'))
      || clean(a.getAttribute('alt')) || clean(img && img.getAttribute('alt'));
    links.push({ url, raw: raw.slice(0, 2048), text, rel: clean(a.getAttribute('rel')), frame: window !== window.top });
  }
  return { pageUrl: location.href, title: document.title, isTop: window === window.top, links, truncated };
})();
