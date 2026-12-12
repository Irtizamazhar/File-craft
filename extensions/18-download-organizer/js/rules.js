/* Editgoo Download Organizer – sorting and rename logic (no Chrome APIs here, so it is easy to test).
   Used by the service worker (importScripts), the popup and the options page (window.DO / self.DO). */
(() => {
  'use strict';

  const DEFAULT_CATEGORIES = [
    { name: 'Images', exts: 'jpg jpeg png gif webp svg bmp ico tif tiff heic heif avif psd raw cr2 nef' },
    { name: 'Documents', exts: 'pdf doc docx odt rtf txt md xls xlsx ods csv ppt pptx odp epub pages numbers key' },
    { name: 'Archives', exts: 'zip rar 7z tar gz tgz bz2 xz zst cab' },
    { name: 'Audio', exts: 'mp3 wav flac aac m4a ogg oga opus wma aiff mid midi' },
    { name: 'Video', exts: 'mp4 mkv mov avi webm wmv flv m4v mpg mpeg 3gp' },
    { name: 'Programs', exts: 'exe msi msix appx dmg pkg deb rpm apk bat cmd sh appimage jar iso' },
  ];
  const OTHER = 'Other';

  const DEFAULT_SETTINGS = {
    enabled: true,
    baseFolder: 'Editgoo',
    siteFolders: false,
    categories: DEFAULT_CATEGORIES,
    rules: [],
  };

  const MIME_CATEGORY = [
    [/^image\//, 'Images'], [/^audio\//, 'Audio'], [/^video\//, 'Video'],
    [/^application\/(pdf|msword|rtf|vnd\.(ms-|openxmlformats|oasis))|^text\//, 'Documents'],
    [/^application\/(zip|x-zip|x-rar|x-7z|gzip|x-gzip|x-tar|x-bzip)/, 'Archives'],
    [/^application\/(x-msdownload|x-msi|vnd\.android\.package-archive|x-apple-diskimage|java-archive)/, 'Programs'],
  ];

  const parseExts = (text) => String(text || '').toLowerCase().split(/[\s,;]+/).map((e) => e.replace(/^\./, '')).filter(Boolean);

  /** Split "report.final.PDF" into { base: 'report.final', ext: 'pdf' }. */
  function splitName(filename) {
    const name = String(filename || '').split(/[\\/]/).pop() || 'download';
    const dot = name.lastIndexOf('.');
    if (dot <= 0 || dot === name.length - 1) return { base: name, ext: '' };
    return { base: name.slice(0, dot), ext: name.slice(dot + 1).toLowerCase() };
  }

  function categorize(filename, mime, categories = DEFAULT_CATEGORIES) {
    const { ext } = splitName(filename);
    if (ext) {
      for (const cat of categories) if (parseExts(cat.exts).includes(ext)) return cat.name;
    }
    const type = String(mime || '').toLowerCase();
    for (const [re, name] of MIME_CATEGORY) {
      if (re.test(type) && categories.some((c) => c.name === name)) return name;
    }
    return OTHER;
  }

  /** Host of the page the file came from (www. removed). blob: URLs carry their origin; data: URLs have none. */
  function siteOf(item) {
    for (const raw of [item.referrer, item.finalUrl, item.url]) {
      if (!raw) continue;
      let url = String(raw);
      if (url.startsWith('blob:')) url = url.slice(5);
      if (!/^(https?|ftp):/i.test(url)) continue;
      try { return new URL(url).hostname.replace(/^www\./, ''); } catch { /* next */ }
    }
    return '';
  }

  // Windows is the strictest: no <>:"/\|?* or control characters, no trailing dots/spaces, no reserved names.
  const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  function sanitizeSegment(text, fallback = '') {
    let out = String(text ?? '')
      .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .replace(/[. ]+$/, '');
    if (out === '..' || out === '.') out = '';
    if (RESERVED.test(out.split(".")[0])) out = out.replace(/^([^.]+)/, "$1_");
    if (out.length > 120) out = out.slice(0, 120).replace(/[. ]+$/, '');
    return out || fallback;
  }

  const pad = (n) => String(n).padStart(2, '0');
  function tokens(ctx, now) {
    return {
      category: ctx.category,
      site: ctx.site || 'unknown-site',
      name: ctx.base,
      ext: ctx.ext,
      yyyy: String(now.getFullYear()),
      mm: pad(now.getMonth() + 1),
      dd: pad(now.getDate()),
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`,
    };
  }
  const TOKEN_NAMES = ['category', 'site', 'name', 'ext', 'yyyy', 'mm', 'dd', 'date', 'time'];

  function fill(template, vars) {
    return String(template || '').replace(/\{(\w+)\}/g, (all, key) => (key in vars ? vars[key] : all));
  }

  /** Does a rule apply to this download? Returns false for invalid regexes instead of throwing. */
  function ruleMatches(rule, ctx) {
    if (!rule || rule.enabled === false) return false;
    const value = String(rule.matchValue || '').trim();
    if (!value) return false;
    if (rule.matchType === 'extension') return parseExts(value).includes(ctx.ext);
    if (rule.matchType === 'category') return value.toLowerCase() === ctx.category.toLowerCase();
    if (rule.matchType === 'site') {
      const host = value.toLowerCase().replace(/^\*\./, '').replace(/^www\./, '').replace(/\/.*$/, '');
      return !!ctx.site && (ctx.site === host || ctx.site.endsWith(`.${host}`));
    }
    if (rule.matchType === 'regex') {
      try {
        const re = new RegExp(value, 'i');
        return re.test(ctx.filename) || re.test(ctx.url);
      } catch { return false; }
    }
    return false;
  }

  function validateRule(rule) {
    const errors = [];
    if (!['extension', 'site', 'regex', 'category'].includes(rule.matchType)) errors.push('Choose what the rule matches.');
    if (!String(rule.matchValue || '').trim()) errors.push('Enter a value to match.');
    if (rule.matchType === 'regex') {
      try { new RegExp(rule.matchValue); } catch (e) { errors.push(`The regular expression is not valid: ${e.message}`); }
    }
    for (const [label, tpl] of [['Folder', rule.folder], ['File name', rule.name]]) {
      const unknown = [...String(tpl || '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((t) => !TOKEN_NAMES.includes(t));
      if (unknown.length) errors.push(`${label} uses an unknown token: {${unknown[0]}}.`);
    }
    if (!String(rule.name || '').trim()) errors.push('Enter a file name template, for example {name}.{ext}.');
    return errors;
  }

  /**
   * Work out where a download goes. item: chrome.downloads.DownloadItem-like ({ filename, url, finalUrl, referrer, mime }).
   * Returns { filename: 'Editgoo/Images/photo.png', category, site, rule } – filename is relative to Chrome's
   * download folder (Chrome cannot save outside it).
   */
  function buildPath(item, settings = DEFAULT_SETTINGS, now = new Date()) {
    const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
    const original = String(item.filename || '').split(/[\\/]/).pop() || 'download';
    const { base, ext } = splitName(original);
    const ctx = {
      filename: original,
      url: String(item.finalUrl || item.url || ''),
      base,
      ext,
      site: siteOf(item),
      category: categorize(original, item.mime, s.categories && s.categories.length ? s.categories : DEFAULT_CATEGORIES),
    };
    const vars = tokens(ctx, now);
    const rule = (s.rules || []).find((r) => ruleMatches(r, ctx)) || null;

    const folderTpl = rule ? (rule.folder ?? '') : (s.siteFolders ? '{category}/{site}' : '{category}');
    let name = rule ? fill(rule.name || '{name}.{ext}', vars) : original;
    if (rule) {
      name = name.replace(/\.+$/, ''); // "{name}.{ext}" with no extension
      if (rule.lowercase) name = name.toLowerCase();
      if (rule.dashes) name = name.replace(/\s+/g, '-');
    }
    const folders = fill(folderTpl, vars).split(/[\\/]+/).map((seg) => sanitizeSegment(seg)).filter(Boolean);
    const baseFolder = String(s.baseFolder || '').split(/[\\/]+/).map((seg) => sanitizeSegment(seg)).filter(Boolean);
    const fileName = sanitizeSegment(name, sanitizeSegment(original, 'download'));
    return {
      filename: [...baseFolder, ...folders, fileName].join('/'),
      category: ctx.category,
      site: ctx.site,
      rule: rule ? rule.id : null,
    };
  }

  (typeof self !== 'undefined' ? self : window).DO = {
    DEFAULT_CATEGORIES, DEFAULT_SETTINGS, OTHER, TOKEN_NAMES,
    parseExts, splitName, categorize, siteOf, sanitizeSegment, fill, ruleMatches, validateRule, buildPath,
  };
})();
