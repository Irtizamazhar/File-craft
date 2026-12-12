/* Injected on demand (activeTab) to read the SEO tags of the current page. Read-only.
   One expression, so it can be injected again; its value is returned to the popup. */
(() => {
  const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const all = (sel) => Array.from(document.querySelectorAll(sel));
  const contentOf = (el) => (el ? clean(el.getAttribute('content')) : null);
  const metaByName = (name) => all(`meta[name="${name}" i]`);

  const titles = all('head title');
  const descriptions = metaByName('description');
  const canonicals = all('link[rel~="canonical" i][href]');
  const robots = metaByName('robots');
  const botMetas = all('meta[name="googlebot" i], meta[name="bingbot" i], meta[name="googlebot-news" i]')
    .map((m) => ({ name: m.getAttribute('name').toLowerCase(), content: contentOf(m) }));

  const og = all('meta[property^="og:" i], meta[name^="og:" i]')
    .map((m) => ({ key: (m.getAttribute('property') || m.getAttribute('name')).trim(), value: contentOf(m) || '' }));
  const twitter = all('meta[name^="twitter:" i], meta[property^="twitter:" i]')
    .map((m) => ({ key: (m.getAttribute('name') || m.getAttribute('property')).trim(), value: contentOf(m) || '' }));

  const hreflang = all('link[rel~="alternate" i][hreflang]')
    .map((l) => ({ lang: clean(l.getAttribute('hreflang')), href: l.href }));

  const isHidden = (el) => {
    const style = getComputedStyle(el);
    return style.display === 'none' || style.visibility === 'hidden' || (el.offsetParent === null && style.position !== 'fixed');
  };
  const headings = all('h1, h2, h3, h4, h5, h6').map((h) => ({
    level: Number(h.tagName.slice(1)),
    text: clean(h.textContent).slice(0, 300),
    hidden: isHidden(h),
  }));

  const jsonld = all('script[type="application/ld+json" i]').map((s) => {
    const raw = (s.textContent || '').trim();
    try {
      return { ok: true, data: JSON.parse(raw) };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err), raw: raw.slice(0, 2000) };
    }
  });
  const microdata = all('[itemscope][itemtype]').map((el) => ({
    type: clean(el.getAttribute('itemtype')),
    nested: !!(el.parentElement && el.parentElement.closest('[itemscope]')),
  }));

  const text = document.body ? (document.body.innerText || '') : '';
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  const images = Array.from(document.images);

  return {
    url: location.href,
    title: titles.length ? clean(titles[0].textContent) : clean(document.title),
    titleCount: titles.length,
    description: descriptions.length ? contentOf(descriptions[0]) : null,
    descriptionCount: descriptions.length,
    canonical: canonicals.length ? canonicals[0].href : null,
    canonicals: canonicals.map((l) => l.href),
    robots: robots.length ? robots.map(contentOf).join(', ') : null,
    botMetas,
    lang: document.documentElement.getAttribute('lang'),
    charset: document.characterSet,
    viewport: contentOf(metaByName('viewport')[0]),
    hreflang,
    og,
    twitter,
    headings,
    jsonld,
    microdata,
    wordCount: words,
    images: {
      total: images.length,
      missingAlt: images.filter((i) => !i.hasAttribute('alt')).length,
      emptyAlt: images.filter((i) => i.hasAttribute('alt') && !i.getAttribute('alt').trim()).length,
    },
  };
})();
